"""Check the replay clock, scientific sampling, and actual encoded output."""

import builtins
import os
import subprocess
import sys
from dataclasses import replace

import numpy as np
import pytest

import grnatlas as ga

matplotlib = pytest.importorskip("matplotlib")
matplotlib.use("Agg")
from matplotlib import pyplot as plt  # noqa: E402
from PIL import Image  # noqa: E402


@pytest.fixture
def result():
    return ga.preset("repressilator").with_settings(duration=4, dt=0.1).run()


@pytest.fixture(autouse=True)
def close_figures():
    yield
    plt.close("all")


def test_animation_access_keeps_matplotlib_optional():
    code = """
import sys
import grnatlas as ga
result = ga.preset('constitutive').with_settings(duration=1).run()
assert result.animate.result is result
assert 'matplotlib' not in sys.modules
"""
    subprocess.run([sys.executable, "-c", code], check=True, env=os.environ.copy())


def test_missing_plot_dependency_is_actionable(result, monkeypatch):
    original = builtins.__import__

    def blocked(name, *args, **kwargs):
        if name == "matplotlib":
            raise ImportError("blocked")
        return original(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", blocked)
    with pytest.raises(ImportError, match=r"grnatlas\[plot\]"):
        result.animate.timeseries()


def test_irregular_samples_use_model_time_and_keep_path_geometry(result):
    times = np.array([0.0, 0.2, 2.0, 4.0])
    values = np.column_stack((times, times**2, 4 - times))
    result = replace(result, time=times, values=values)
    before = result.values.copy()
    movie = result.animate.phase("X", "Y", fps=2, duration=2, context=False, trail=0.5)
    np.testing.assert_allclose(movie.frame_times, np.linspace(0, 4, 4))
    assert not movie.frame_times.flags.writeable
    movie.snapshot(1)
    history, recent, head, _ = movie.axes[0].lines
    np.testing.assert_allclose(head.get_data(), [[1], [1.8]])
    np.testing.assert_allclose(history.get_xdata(), [0, 0.2, 1])
    np.testing.assert_allclose(recent.get_xdata(), [0.5, 1])
    movie.snapshot()
    np.testing.assert_allclose(history.get_xdata(), times)
    np.testing.assert_array_equal(result.values, before)
    assert not result.values.flags.writeable
    movie.close()


@pytest.mark.parametrize("z", [None, "Z"])
def test_dashboard_synchronizes_panels_and_preserves_limits(result, z):
    movie = result.animate.dashboard("X", "Y", z, fps=2, duration=1, context=False)
    trace, phase = movie.axes
    limits = (trace.get_xlim(), trace.get_ylim(), phase.get_xlim(), phase.get_ylim())
    for time in (0, 1.25, 4, 0):
        movie.snapshot(time)
        expected = [np.interp(time, result.time, result.series(s)) for s in ("X", "Y", "Z")]
        heads = [line for line in trace.lines if line.get_marker() == "o"]
        for i, head in enumerate(heads):
            np.testing.assert_allclose(head.get_data(), [[time], [expected[i]]])
        head = phase.lines[2]
        np.testing.assert_allclose(
            np.asarray(head.get_data_3d() if z else head.get_data()).ravel(),
            expected if z else expected[:2],
        )
        assert limits == (trace.get_xlim(), trace.get_ylim(), phase.get_xlim(), phase.get_ylim())
    assert "dimensionless" in phase.get_xlabel()
    movie.close()


def test_ssa_uses_retained_events_without_fractional_states():
    exp = ga.preset("constitutive").with_settings(duration=1, dt=0.5)
    exp = exp.with_process("ssa", scale={"x": 10}, initial_counts={"x": 0})
    result = exp.run(seed=4)
    with pytest.raises(ga.ValidationError, match="retain_events=True"):
        result.animate.timeseries()
    # Explicit events between recorded samples expose accidental linear interpolation.
    result = replace(
        result, event_times=np.array([0, 0.15, 0.4]), event_counts=np.array([[0], [1], [2]])
    )
    movie = result.animate.timeseries(context=False, fps=4, duration=1)
    history, _, head, _ = movie.axes[0].lines
    for time, expected in [(0.149, 0), (0.15, 0.1), (0.399, 0.1), (0.4, 0.2), (1, 0.2)]:
        movie.snapshot(time)
        assert head.get_ydata()[0] == expected
    assert history.get_drawstyle() == "steps-post"
    np.testing.assert_allclose(history.get_xdata(), [0, 0.15, 0.4, 1])
    movie.close()


def test_style_is_local_and_external_styles_can_be_inherited(result):
    with plt.rc_context({"axes.facecolor": "pink", "font.size": 13, "savefig.bbox": "tight"}):
        before = dict(plt.rcParams)
        movie = result.animate.phase3d("X", "Y", "Z", style="dark", fps=2, duration=1)
        assert dict(plt.rcParams) == before
        assert movie.figure.get_facecolor()[:3] != (1, 1, 1)
        assert movie.axes[0].xaxis.label.get_fontproperties().get_name() == "STIXGeneral"
        assert movie.axes[0].xaxis.label.get_math_fontfamily() == "cm"
        movie.close()
        inherited = result.animate.timeseries("X", style=None, fps=2, duration=1)
        assert inherited.axes[0].get_facecolor() == matplotlib.colors.to_rgba("pink")
        assert dict(plt.rcParams) == before
        inherited.close()


@pytest.mark.parametrize("style", ["paper", "dark"])
def test_selected_font_applies_to_every_label_and_export(result, tmp_path, style):
    from matplotlib.text import Text

    before = dict(plt.rcParams)
    movie = result.animate.dashboard(
        "X",
        "Y",
        "Z",
        style=style,
        font=["Unavailable test font", "STIXGeneral"],
        font_size=12,
        fps=2,
        duration=1,
        title=r"Oscillator $x(t)$",
    )
    assert dict(plt.rcParams) == before
    for text in movie.figure.findobj(Text):
        if text.get_text():
            assert text.get_fontproperties().get_name() == "STIXGeneral"
            assert text.get_math_fontfamily() == "stix"
    assert movie.axes[0].xaxis.label.get_fontsize() == 12
    assert movie.axes[0].title.get_fontsize() == pytest.approx(13.2)
    assert movie.figure.texts[0].get_fontsize() == pytest.approx(16.8)
    movie.save(tmp_path / "stix.gif")
    movie.snapshot(2).savefig(tmp_path / "stix.pdf")
    assert dict(plt.rcParams) == before
    movie.close()


def test_scienceplots_typography_context_survives_export(result, tmp_path):
    # The same rc interface used by SciencePlots, without requiring the optional package.
    with plt.rc_context(
        {
            "font.family": "serif",
            "font.serif": ["STIXGeneral"],
            "font.size": 13,
            "mathtext.fontset": "cm",
            "text.usetex": False,
        }
    ):
        movie = result.animate.phase(
            "X",
            "Y",
            style=None,
            title=r"Oscillator $x(t)$",
            fps=2,
            duration=1,
        )
    before = dict(plt.rcParams)
    movie.save(tmp_path / "inherited.html")
    movie.snapshot(2)
    assert movie.axes[0].xaxis.label.get_fontsize() == 13
    assert movie.figure.texts[0].get_fontproperties().get_name() == "STIXGeneral"
    assert movie.figure.texts[0].get_math_fontfamily() == "cm"
    assert dict(plt.rcParams) == before
    movie.close()


def test_generic_serif_respects_configured_family_and_math_override(result):
    with plt.rc_context({"font.serif": ["STIXGeneral"]}):
        movie = result.animate.timeseries("X", font="serif", math_fontset="cm", fps=2, duration=1)
    assert movie.axes[0].xaxis.label.get_fontproperties().get_name() == "STIXGeneral"
    assert movie.axes[0].xaxis.label.get_math_fontfamily() == "cm"
    movie.close()


@pytest.mark.parametrize("view", ["timeseries", "phase", "phase3d", "dashboard"])
def test_gif_encodes_moving_frames_and_endpoint(result, tmp_path, view):
    args = {
        "timeseries": (),
        "phase": ("X", "Y"),
        "phase3d": ("X", "Y", "Z"),
        "dashboard": ("X", "Y", "Z"),
    }[view]
    movie = getattr(result.animate, view)(*args, fps=4, duration=1, figsize=(5, 3.5), dpi=60)
    with plt.rc_context({"savefig.bbox": "tight", "savefig.transparent": True}):
        path = movie.save(tmp_path / (view + ".gif"))
    with Image.open(path) as gif:
        assert gif.n_frames == 4
        assert gif.size == (300, 210)
        assert gif.info["duration"] == 250
        first = np.asarray(gif.convert("RGB"))
        gif.seek(3)
        assert not np.array_equal(first, np.asarray(gif.convert("RGB")))
    assert movie.figure.texts[-1].get_text() == "t = 4.00 / 4"
    movie.close()


def test_html_and_vector_still_exports(result, tmp_path):
    movie = result.animate.phase("X", "Y", fps=2, duration=1, repeat=False)
    with plt.rc_context({"animation.embed_limit": 0.001}):
        path = movie.save(tmp_path / "player.html")
    html = path.read_text()
    assert html.count("data:image/png;base64,") == 2
    assert "Animation" in html and "<!doctype html>" in html
    assert '<link rel="stylesheet"' not in html
    assert '<i class="fa ' not in html
    assert '<span aria-hidden="true">▶</span>' in html
    movie.snapshot(2).savefig(tmp_path / "still.pdf")
    assert (tmp_path / "still.pdf").read_bytes().startswith(b"%PDF")
    movie.close()


def test_gif_respects_once_mode_and_total_playback_duration(result, tmp_path):
    movie = result.animate.timeseries(
        fps=30,
        duration=1,
        repeat=False,
        figsize=(4, 3),
        dpi=40,
    )
    path = movie.save(tmp_path / "once.gif")
    with Image.open(path) as gif:
        assert "loop" not in gif.info
        durations = []
        for i in range(gif.n_frames):
            gif.seek(i)
            durations.append(gif.info["duration"])
        assert sum(durations) == 1000
        assert set(durations) == {30, 40}
    movie.close()
    movie.close()


def test_missing_ffmpeg_and_invalid_exports_fail_before_writing(result, tmp_path, monkeypatch):
    from matplotlib import animation

    movie = result.animate.timeseries(fps=2, duration=1)
    monkeypatch.setattr(animation.writers, "is_available", lambda name: False)
    with pytest.raises(RuntimeError, match="FFmpeg"):
        movie.save(tmp_path / "movie.mp4")
    with pytest.raises(ga.ValidationError, match="animation.path"):
        movie.save(tmp_path / "movie.avi")
    with pytest.raises(ga.ValidationError, match="animation.dpi"):
        movie.save(tmp_path / "movie.html", dpi=72)
    assert not list(tmp_path.iterdir())
    movie.close()


@pytest.mark.parametrize(
    "kwargs",
    [
        {"fps": 0},
        {"fps": True},
        {"duration": float("nan")},
        {"duration": -1},
        {"duration": 10001},
        {"trail": 0},
        {"dpi": -2},
        {"style": "invalid"},
        {"time_range": (2, 1)},
        {"time_range": (-1, 2)},
        {"time_range": (0, 5)},
        {"time_range": (0,)},
        {"figsize": (0, 3)},
        {"context": "yes"},
        {"repeat": 1},
        {"elev": float("inf")},
        {"font": ""},
        {"font": []},
        {"font": ["STIXGeneral", None]},
        {"font": "Unavailable test font"},
        {"font_size": 0},
        {"font_size": float("nan")},
        {"math_fontset": "invalid"},
    ],
)
def test_invalid_options_do_not_leak_figures(result, kwargs):
    before = plt.get_fignums()
    with pytest.raises(ga.ValidationError):
        result.animate.timeseries(**kwargs)
    assert plt.get_fignums() == before


def test_selection_cropping_and_degenerate_values(result):
    with pytest.raises(ga.ValidationError, match="distinct"):
        result.animate.phase("x", "X")
    with pytest.raises(ga.ValidationError, match="at least one"):
        result.animate.timeseries([])
    with pytest.raises(ga.ValidationError, match="unknown"):
        result.animate.phase("X", "missing")
    constant = replace(result, values=np.zeros_like(result.values))
    movie = constant.animate.phase3d("X", "Y", "Z", time_range=(0.15, 3.85), fps=2, duration=1)
    np.testing.assert_allclose(movie.frame_times, [0.15, 3.85])
    assert all(np.ptp(getattr(movie.axes[0], f"get_{axis}lim")()) > 0 for axis in "xyz")
    with pytest.raises(ga.ValidationError, match="inside"):
        movie.snapshot(4)
    movie.close()


def test_units_are_not_silently_combined():
    net = ga.Network().gene("A", units="nM").gene("B", units="mM")
    result = ga.Experiment(net, duration=1).run()
    with pytest.raises(ga.ValidationError, match="matching state units"):
        result.animate.timeseries()
    movie = result.animate.phase("A", "B", fps=2, duration=1)
    assert movie.axes[0].get_xlabel() == "A (nM)"
    assert movie.axes[0].get_ylabel() == "B (mM)"
    movie.close()
