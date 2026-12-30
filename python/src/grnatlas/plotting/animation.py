"""Optional, time-faithful Matplotlib animations of completed simulations.

No solver is run here. Continuous trajectories interpolate recorded samples;
SSA trajectories use retained events and right-continuous jumps. Plot styles
are local to figure creation and never persist in global rcParams.
"""

from __future__ import annotations

import math
import re
from io import BytesIO
from pathlib import Path

import numpy as np

from .._validation import finite, integer, number, require
from ..result import readonly

# Okabe–Ito colours, with luminance adjusted for the dark presentation theme.
_PAPER = ("#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9")
_DARK = ("#56B4E9", "#E69F00", "#58C9A3", "#CC79A7", "#F0E442", "#C5D7E8")


def _matplotlib():
    try:
        from matplotlib import animation, pyplot
    except ImportError as exc:
        raise ImportError("Animation requires pip install 'grnatlas[plot]'") from exc
    return pyplot, animation


def _style(name):
    require(name in ("paper", "dark", None), "animation.style", "use 'paper', 'dark', or None")
    if name is None:
        return {}
    dark = name == "dark"
    ink, muted = ("#E9EEF3", "#9BAAB8") if dark else ("#23313E", "#697580")
    background = "#101820" if dark else "white"
    return {
        "font.family": "STIXGeneral",
        "font.size": 10,
        "mathtext.fontset": "cm",
        "text.usetex": False,
        "text.color": ink,
        "axes.labelcolor": ink,
        "axes.edgecolor": muted,
        "axes.titlecolor": ink,
        "axes.titlesize": 11,
        "axes.titleweight": "bold",
        "axes.labelsize": 10,
        "axes.linewidth": 0.7,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "axes.axisbelow": True,
        "axes.facecolor": background,
        "figure.facecolor": background,
        "figure.titlesize": 14,
        "figure.titleweight": "bold",
        "savefig.facecolor": background,
        "savefig.transparent": False,
        "xtick.color": muted,
        "ytick.color": muted,
        "xtick.labelsize": 9,
        "ytick.labelsize": 9,
        "grid.color": "#314250" if dark else "#D9DEE3",
        "grid.alpha": 0.65,
        "grid.linewidth": 0.6,
        "legend.fontsize": 9,
        "legend.frameon": False,
        "lines.solid_capstyle": "round",
    }


def _font_options(font, font_size, math_fontset):
    settings = {}
    if font is not None:
        families = [font] if isinstance(font, str) else font
        require(
            isinstance(families, (list, tuple))
            and len(families) > 0
            and all(isinstance(f, str) and bool(f.strip()) for f in families),
            "animation.font",
            "use a font family name or a nonempty list of family names",
        )
        settings["font.family"] = [f.strip() for f in families]
    if font_size is not None:
        size = number(font_size, "animation.font_size", positive=True)
        settings.update(
            {
                "font.size": size,
                "axes.labelsize": size,
                "axes.titlesize": 1.1 * size,
                "figure.titlesize": 1.4 * size,
                "legend.fontsize": 0.9 * size,
                "xtick.labelsize": 0.9 * size,
                "ytick.labelsize": 0.9 * size,
            }
        )
    if math_fontset is not None:
        require(
            math_fontset in ("dejavuserif", "dejavusans", "cm", "stix", "stixsans", "custom"),
            "animation.math_fontset",
            "use dejavuserif, dejavusans, cm, stix, stixsans, or custom",
        )
        settings["mathtext.fontset"] = math_fontset
    return settings


def _resolve_font(plt, *, explicit, match_math):
    """Resolve generic/fallback families now so later renders retain the choice."""
    from matplotlib import font_manager

    family = None
    for candidate in plt.rcParams["font.family"]:
        try:
            path = font_manager.findfont(
                font_manager.FontProperties(family=[candidate]),
                fallback_to_default=False,
            )
        except ValueError:
            continue
        family = font_manager.FontProperties(fname=path).get_name()
        break
    require(
        family is not None or not explicit,
        "animation.font",
        "no requested font is installed; choose STIXGeneral, DejaVu Serif, or an installed family",
    )
    if family is None:
        return
    plt.rcParams["font.family"] = [family]
    if match_math:
        math_fonts = {
            "STIXGeneral": "stix",
            "STIX Two Text": "stix",
            "Times New Roman": "stix",
            "Times": "stix",
            "DejaVu Serif": "dejavuserif",
            "DejaVu Sans": "dejavusans",
            "cmr10": "cm",
            "CMU Serif": "cm",
            "Latin Modern Roman": "cm",
        }
        if family in math_fonts:
            plt.rcParams["mathtext.fontset"] = math_fonts[family]


def _limits(values):
    lo, hi = float(np.min(values)), float(np.max(values))
    padding = (hi - lo) * 0.08 if hi > lo else max(abs(lo) * 0.08, 0.1)
    return lo - padding, hi + padding


def _gif_writer(fps, repeat):
    """Use public writer hooks and Pillow, with centisecond timing and loop control."""
    from PIL import Image

    _, mpl_animation = _matplotlib()
    require(fps <= 100, "animation.fps", "GIF supports at most 100 fps; use HTML or MP4")

    class GifWriter(mpl_animation.AbstractMovieWriter):
        def setup(self, fig, outfile, dpi=None):
            super().setup(fig, outfile, dpi=dpi)
            self.images = []

        def grab_frame(self, **savefig_kwargs):
            with BytesIO() as buffer:
                self.fig.savefig(buffer, format="rgba", dpi=self.dpi, **savefig_kwargs)
                self.images.append(
                    Image.frombytes("RGBA", self.frame_size, buffer.getvalue()).convert("RGB")
                )

        def finish(self):
            # Distribute rounding over the movie: 30 fps must not become 33.3 fps.
            ticks = [round(i * 100 / fps) for i in range(len(self.images) + 1)]
            delays = [10 * (b - a) for a, b in zip(ticks, ticks[1:])]
            self.images[0].save(
                self.outfile,
                save_all=True,
                append_images=self.images[1:],
                duration=delays,
                **({"loop": 0} if repeat else {}),
            )

    return GifWriter(fps=fps)


class _Trajectory:
    def __init__(self, result, columns):
        self.step = result.experiment.process["kind"] == "ssa"
        time, values = result.time, result.values
        require(
            time.ndim == 1
            and len(time) >= 2
            and np.isfinite(time).all()
            and np.all(np.diff(time) > 0),
            "animation.time",
            "need at least two finite, strictly increasing sample times",
        )
        require(
            values.shape == (len(time), len(result.ids)) and np.isfinite(values).all(),
            "animation.values",
            "expected finite time-by-state samples",
        )
        self.bounds = (float(time[0]), float(time[-1]))
        if self.step:
            require(
                result.event_times is not None and result.event_counts is not None,
                "animation.ssa",
                "run(retain_events=True) to replay jumps at their actual times",
            )
            time = result.event_times
            scale = [result.experiment.process["scale"][id] for id in result.ids]
            values = result.event_counts / np.asarray(scale)
            require(
                time.ndim == 1
                and len(time) > 0
                and np.isfinite(time).all()
                and np.all(np.diff(time) > 0)
                and time[0] <= self.bounds[0]
                and time[-1] <= self.bounds[1]
                and values.shape == (len(time), len(result.ids))
                and np.isfinite(values).all(),
                "animation.events",
                "invalid retained event history",
            )
        self.time, self.values = time, values[:, columns]

    def at(self, time):
        if self.step:
            return self.values[np.searchsorted(self.time, time, side="right") - 1]
        return np.array([np.interp(time, self.time, v) for v in self.values.T])

    def segment(self, start, end):
        if start == end:
            return np.array([end]), self.at(end)[None, :]
        left, right = np.searchsorted(self.time, (start, end), side="right")
        # Keep original samples between frames so thin loops and extrema survive.
        times = self.time[left:right]
        values = self.values[left:right]
        if len(times) and times[-1] == end:
            return np.r_[start, times], np.vstack((self.at(start), values))
        return np.r_[start, times, end], np.vstack((self.at(start), values, self.at(end)))


class TrajectoryAnimation:
    """A replay with its Matplotlib figure, axes, frame clock, and export helpers.

    Created by ``result.animate`` methods. Keep the object alive during GUI
    playback. ``animation`` is the underlying Matplotlib FuncAnimation;
    ``figure`` and ``axes`` are available for labels and other customization.
    """

    def __init__(self, figure, axes, frame_times, update, *, fps, repeat):
        plt, mpl_animation = _matplotlib()
        self.figure, self.axes = figure, tuple(axes)
        self.frame_times = readonly(frame_times)
        self.fps, self.repeat = fps, repeat
        self._update = update
        self._font_settings = {
            key: list(value) if isinstance(value, list) else value
            for key, value in plt.rcParams.items()
            if key.startswith(("font.", "mathtext.", "text.")) or key == "axes.unicode_minus"
        }
        self.animation = mpl_animation.FuncAnimation(
            figure,
            update,
            frames=self.frame_times,
            init_func=lambda: update(self.frame_times[0]),
            interval=1000 / fps,
            repeat=repeat,
            blit=False,
            cache_frame_data=False,
        )
        # Initialize a useful first frame, including in noninteractive backends.
        self.figure.canvas.draw()

    def save(self, path, *, dpi=None):
        """Write .gif (Pillow), .html (embedded player), or .mp4 (FFmpeg).

        GIF and HTML need no external encoder. GIF timing is quantized to
        centiseconds. HTML embeds every frame; large movies can be large files.
        The parent directory must exist. Returns the output Path.
        """
        plt, mpl_animation = _matplotlib()
        path = Path(path)
        suffix = path.suffix.lower()
        require(suffix in (".gif", ".html", ".mp4"), "animation.path", "use .gif, .html, or .mp4")
        if dpi is not None:
            number(dpi, "animation.dpi", positive=True)
        if suffix == ".html":
            require(dpi is None, "animation.dpi", "set dpi when creating an HTML animation")
            path.write_text(
                '<!doctype html><html><head><meta charset="utf-8">'
                "<title>GRN Atlas animation</title></head><body>"
                + self.to_jshtml()
                + "</body></html>\n",
                encoding="utf-8",
            )
        else:
            if suffix == ".mp4":
                if not mpl_animation.writers.is_available("ffmpeg"):
                    raise RuntimeError("MP4 export requires FFmpeg on PATH; GIF and HTML do not.")
                writer = mpl_animation.FFMpegWriter(fps=self.fps, codec="h264")
            else:
                writer = _gif_writer(self.fps, self.repeat)
            # An inherited tight bounding box would change dimensions per frame.
            with plt.rc_context(
                {
                    **self._font_settings,
                    "savefig.bbox": None,
                    "savefig.transparent": False,
                }
            ):
                self.animation.save(
                    str(path),
                    writer=writer,
                    dpi=dpi or self.figure.dpi,
                    savefig_kwargs={"facecolor": self.figure.get_facecolor()},
                )
        return path

    def to_jshtml(self):
        """Return an embedded player for IPython.display.HTML or an HTML file."""
        plt, _ = _matplotlib()
        # Avoid Matplotlib's default embed limit silently dropping later frames.
        with plt.rc_context(
            {
                **self._font_settings,
                "animation.embed_limit": float("inf"),
                "savefig.bbox": None,
                "savefig.facecolor": self.figure.get_facecolor(),
                "savefig.transparent": False,
            }
        ):
            html = self.animation.to_jshtml(
                fps=self.fps,
                embed_frames=True,
                default_mode="loop" if self.repeat else "once",
            )
        # Matplotlib's player references a remote icon font. Replace it so the
        # exported controls also work offline, including in a saved notebook.
        html = re.sub(r"<link\b[^>]*font-awesome[^>]*>", "", html)
        icons = {
            "minus": "−",
            "plus": "+",
            "fast-backward": "|◀",
            "step-backward": "‹",
            "play fa-flip-horizontal": "◀",
            "pause": "Ⅱ",
            "play": "▶",
            "step-forward": "›",
            "fast-forward": "▶|",
        }
        for name, symbol in icons.items():
            html = html.replace(
                f'<i class="fa fa-{name}"></i>',
                f'<span aria-hidden="true">{symbol}</span>',
            )
        return html

    def snapshot(self, time=None):
        """Draw a chosen model time (default: final frame) and return the figure.

        Use figure.savefig() for PDF/SVG/PNG stills. Playback and exports always
        restart at the selected interval's beginning.
        """
        time = self.frame_times[-1] if time is None else finite(time, "animation.time")
        require(
            self.frame_times[0] <= time <= self.frame_times[-1],
            "animation.time",
            "choose a time inside the animated interval",
        )
        if self.animation.event_source is not None:
            self.animation.pause()
        self._update(time)
        plt, _ = _matplotlib()
        with plt.rc_context(self._font_settings):
            self.figure.canvas.draw()
        return self.figure

    def show(self):
        """Play in a Matplotlib GUI window; a GUI backend is required."""
        plt, _ = _matplotlib()
        self.animation.frame_seq = self.animation.new_frame_seq()
        self._update(self.frame_times[0])
        if self.animation.event_source is not None:
            self.animation.resume()
        with plt.rc_context(self._font_settings):
            plt.show()

    def close(self):
        """Stop playback and release the pyplot figure after exporting."""
        plt, _ = _matplotlib()
        if self.animation.event_source is not None:
            self.animation.pause()
        plt.close(self.figure)


class ResultAnimation:
    """Animation factories bound to one completed result via result.animate.

    All methods accept: fps=30, duration=8 (playback seconds), trail=None
    (all history, otherwise model-time units), time_range=None (full result),
    style='paper' ('dark' or None to inherit the caller's Matplotlib style),
    font=None (STIXGeneral in built-in themes, inherited with style=None,
    or override with a font name/fallback list),
    font_size=None (base size in points), math_fontset=None (automatic/inherited),
    figsize=None (inches), dpi=120, title=None, repeat=True, context=True
    (faint full trajectory), elev=25 and azim=45 (fixed 3D view in degrees).

    Playback uses uniformly spaced model times, including both endpoints.
    The frame count is round(duration * fps), with a minimum of two frames.
    Duration is independent of the solver's sample spacing and model time.
    """

    def __init__(self, result):
        self.result = result

    def timeseries(self, states=None, **kwargs):
        """Animate selected states against time; None selects every state.

        Accepts the shared options documented on ResultAnimation.
        """
        states = self.result.ids if states is None else states
        if isinstance(states, str):
            states = (states,)
        return self._build("timeseries", states, **kwargs)

    def phase(self, x, y, **kwargs):
        """Animate a two-state phase plane, with state IDs or unique names."""
        return self._build("phase", (x, y), **kwargs)

    def phase3d(self, x, y, z, **kwargs):
        """Animate a three-state phase trajectory with a fixed camera."""
        return self._build("phase", (x, y, z), **kwargs)

    def dashboard(self, x, y, z=None, **kwargs):
        """Synchronize time traces and a 2D or 3D phase trajectory."""
        return self._build("dashboard", (x, y) if z is None else (x, y, z), **kwargs)

    def _build(
        self,
        kind,
        states,
        *,
        fps=30,
        duration=8,
        trail=None,
        time_range=None,
        style="paper",
        font=None,
        font_size=None,
        math_fontset=None,
        figsize=None,
        dpi=120,
        title=None,
        repeat=True,
        context=True,
        elev=25,
        azim=45,
    ):
        fps = integer(fps, "animation.fps", 1, 120)
        duration = number(duration, "animation.duration", positive=True)
        require(math.isfinite(duration * fps), "animation.duration", "too many frames")
        count = max(2, round(duration * fps))
        require(count <= 10_000, "animation.duration", "limit playback to 10,000 frames")
        number(dpi, "animation.dpi", positive=True)
        if trail is not None:
            trail = number(trail, "animation.trail", positive=True)
        for name, value in (("repeat", repeat), ("context", context)):
            require(isinstance(value, bool), "animation." + name, "expected a boolean")
        finite(elev, "animation.elev")
        finite(azim, "animation.azim")
        settings = _style(style)
        settings.update(_font_options(font, font_size, math_fontset))
        model = self.result.experiment.model
        columns = [model.resolve(state) for state in states]
        require(bool(columns), "animation.states", "select at least one state")
        require(len(columns) == len(set(columns)), "animation.states", "choose distinct states")
        data = _Trajectory(self.result, columns)
        start, end = data.bounds
        if time_range is not None:
            require(
                isinstance(time_range, (tuple, list, np.ndarray)) and len(time_range) == 2,
                "animation.time_range",
                "expected (start, end)",
            )
            start, end = [finite(t, "animation.time_range") for t in time_range]
            require(
                data.bounds[0] <= start < end <= data.bounds[1],
                "animation.time_range",
                "choose an increasing interval inside the result",
            )
        if figsize is None:
            figsize = (11, 4.6) if kind == "dashboard" else (6.6, 4.8)
        require(
            isinstance(figsize, (tuple, list)) and len(figsize) == 2,
            "animation.figsize",
            "expected (width, height) in inches",
        )
        for size in figsize:
            number(size, "animation.figsize", positive=True)
        plt, _ = _matplotlib()
        palette = _DARK if style == "dark" else _PAPER
        colours = [palette[i % len(palette)] for i in columns]
        times, values = data.segment(start, end)
        labels = [model.names[i] for i in columns]
        units = [self.result.units[i] for i in columns]
        if kind in ("timeseries", "dashboard"):
            require(
                len(set(units)) == 1, "animation.units", "time traces need matching state units"
            )

        def label(i):
            return labels[i] + " (" + units[i] + ")"

        with plt.rc_context(settings):
            _resolve_font(
                plt,
                explicit=font is not None,
                match_math=math_fontset is None and font is not None,
            )
            fig = plt.figure(figsize=figsize, dpi=dpi, layout="constrained")
            try:
                grid = fig.add_gridspec(1, 2 if kind == "dashboard" else 1)
                axes, updates = [], []
                if kind in ("timeseries", "dashboard"):
                    ax = fig.add_subplot(grid[0, 0])
                    axes.append(ax)
                    ax.set(
                        xlim=(start, end),
                        ylim=_limits(values),
                        xlabel="Time (model units)",
                        ylabel="Expression (" + units[0] + ")",
                        title="Time traces",
                    )
                    lines = []
                    for i, colour in enumerate(colours):
                        options = {
                            "color": colour,
                            "drawstyle": "steps-post" if data.step else "default",
                        }
                        if context:
                            ax.plot(times, values[:, i], alpha=0.13, lw=1, **options)
                        (history,) = ax.plot([], [], alpha=0.3, lw=1.2, **options)
                        (recent,) = ax.plot([], [], lw=2, label=labels[i], **options)
                        (head,) = ax.plot(
                            [], [], "o", color=colour, ms=6, mec=fig.get_facecolor(), mew=1
                        )
                        lines.append((history, recent, head))
                    cursor = ax.axvline(
                        start, color=plt.rcParams["text.color"], alpha=0.25, lw=0.8, ls="--"
                    )
                    ax.legend(loc="upper right", ncol=min(4, len(columns)))

                    def update_time(history_t, history_v, recent_t, recent_v):
                        for i, (history, recent, head) in enumerate(lines):
                            history.set_data(history_t, history_v[:, i])
                            recent.set_data(recent_t, recent_v[:, i])
                            head.set_data([history_t[-1]], [history_v[-1, i]])
                        cursor.set_xdata([history_t[-1], history_t[-1]])

                    updates.append(update_time)
                if kind in ("phase", "dashboard"):
                    three = len(columns) == 3
                    ax = fig.add_subplot(grid[0, -1], projection="3d" if three else None)
                    axes.append(ax)
                    ax.set(xlabel=label(0), ylabel=label(1), title="Phase trajectory")
                    ax.set_xlim(*_limits(values[:, 0]))
                    ax.set_ylim(*_limits(values[:, 1]))
                    if three:
                        ax.set(zlabel=label(2), zlim=_limits(values[:, 2]))
                        ax.view_init(elev=elev, azim=azim)
                        ax.set_proj_type("ortho")
                        # Equal display scale per unit when the three axes share units.
                        spans = [np.ptp(_limits(values[:, i])) for i in range(3)]
                        ax.set_box_aspect(spans if len(set(units)) == 1 else (1, 1, 1))
                        for axis in (ax.xaxis, ax.yaxis, ax.zaxis):
                            axis.pane.fill = False
                            axis.set_major_locator(plt.MaxNLocator(4))
                    elif len(set(units)) == 1:
                        ax.set_aspect("equal", adjustable="box")
                    colour = colours[0]
                    if context:
                        ax.plot(*values.T, color=colour, alpha=0.13, lw=1)
                    empty = ([], [], []) if three else ([], [])
                    (history,) = ax.plot(*empty, color=colour, alpha=0.3, lw=1.2)
                    (recent,) = ax.plot(*empty, color=colour, lw=2.4)
                    (head,) = ax.plot(
                        *empty, "o", color=colour, ms=7, mec=fig.get_facecolor(), mew=1.2
                    )
                    (origin,) = ax.plot(*values[:1].T, "o", color=colour, ms=4, alpha=0.5)

                    def update_phase(history_t, history_v, recent_t, recent_v):
                        for artist, v in (
                            (history, history_v),
                            (recent, recent_v),
                            (head, history_v[-1:]),
                        ):
                            if three:
                                artist.set_data_3d(*v.T)
                            else:
                                artist.set_data(*v.T)

                    updates.append(update_phase)
                heading = title if title is not None else "Dynamical replay"
                fig.suptitle(heading, x=0.02, ha="left")
                clock = fig.text(
                    0.98,
                    0.97,
                    "",
                    ha="right",
                    va="top",
                    fontsize=plt.rcParams["xtick.labelsize"],
                )

                def update(time):
                    history_t, history_v = data.segment(start, time)
                    recent_t, recent_v = data.segment(
                        start if trail is None else max(start, time - trail),
                        time,
                    )
                    for operation in updates:
                        operation(history_t, history_v, recent_t, recent_v)
                    clock.set_text(f"t = {time:.2f} / {end:g}")
                    return ()

                return TrajectoryAnimation(
                    fig,
                    axes,
                    np.linspace(start, end, count),
                    update,
                    fps=fps,
                    repeat=repeat,
                )
            except Exception:
                plt.close(fig)
                raise
