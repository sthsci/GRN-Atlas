# Animate dynamical behaviour

This prototype adds `result.animate` to the Python library. Replay a completed simulation as time traces, a 2D phase plane, a 3D trajectory, or a synchronized pair of panels. Export a GIF directly, open an HTML player with a time slider, or save an MP4 when FFmpeg is available.

The helpers are on the `feature/dynamics-animation` branch; they are not part of the published 0.1.0 wheel. From a prepared source checkout, install the plotting dependencies:

```sh
python -m pip install -e './python[plot]'
```

## A first oscillator animation

```python
import grnatlas as ga

result = ga.preset("repressilator").with_settings(duration=60, dt=0.025).run()
movie = result.animate.dashboard(
    "X", "Y", "Z",
    time_range=(20, 60),  # omit the initial transient
    trail=2,             # highlight the most recent 2 model-time units
    duration=8,          # movie length in seconds
    fps=25,
    title="Repressilator dynamics",
)
movie.save("repressilator.gif")
movie.close()
```

The left panel plots each selected concentration against model time. The right panel puts those concentrations on the X, Y and Z axes. Both panels share exactly the same clock. The initial condition appears as a small point; the larger moving point marks the current state. A faint full trajectory provides context, and the recent trail shows direction of motion. Set `context=False` to hide the future path.

Oscillations can form closed loops in phase space; their shape depends on the model and projection. The helper renders the simulated trajectory, without fitting or forcing it into a circle. Axis limits stay fixed during playback, and equal units use equal spatial scales. The default 3D camera is fixed; set `elev` and `azim` to inspect another view.

## Choose a view

Each call returns a `TrajectoryAnimation`, which owns the figure and its playback timer:

```python
# All states, or select states=["X", "Z"] or states="X".
movie = result.animate.timeseries()

# Concentration Y against concentration X.
movie = result.animate.phase("X", "Y")

# Concentrations X, Y and Z on the three spatial axes.
movie = result.animate.phase3d("X", "Y", "Z")

# Time traces beside either a 2D or 3D phase trajectory.
movie = result.animate.dashboard("X", "Y")
movie = result.animate.dashboard("X", "Y", "Z")
```

These are independent alternatives; close each movie after use. State IDs and unambiguous display names are accepted, as with `result.series()`. Duplicate axes are rejected. Time traces on one axis require matching declared units; phase views label each coordinate with its own unit.

All four factories accept these keyword options:

| Option | Default | Meaning |
| --- | --- | --- |
| `duration` | `8` | Playback seconds; independent of simulation duration |
| `fps` | `30` | Integer playback rate, 1–120; GIF supports up to 100 |
| `time_range` | `None` | `(start, end)` in model time, inside the recorded interval |
| `trail` | `None` | Highlight all elapsed history, or the most recent positive number of model-time units |
| `context` | `True` | Show the complete trajectory faintly, including future points |
| `style` | `"paper"` | `"paper"`, `"dark"`, or `None` to inherit Matplotlib styling |
| `font` | `None` | `STIXGeneral` in built-in themes; inherited with `style=None`. Override with a family such as `"Times New Roman"`, `"serif"`, or an ordered fallback list |
| `font_size` | `None` | Base size in points; scales titles, labels, legend, ticks and clock together |
| `math_fontset` | `None` | Automatic/inherited math lettering, or `"cm"`, `"stix"`, `"stixsans"`, `"dejavuserif"`, `"dejavusans"`, `"custom"` |
| `figsize` | automatic | Figure width and height in inches; 11 × 4.6 for a dashboard, 6.6 × 4.8 otherwise |
| `dpi` | `120` | Raster resolution; can also be overridden for GIF/MP4 export |
| `title` | `None` | Figure title; defaults to “Dynamical replay” |
| `repeat` | `True` | Loop GUI, HTML and GIF playback; MP4 looping depends on the player |
| `elev`, `azim` | `25`, `45` | Fixed 3D camera angles, in degrees |

The frame count is `max(2, round(duration * fps))`, limited to 10,000 frames per movie. The first and last model times are always included. Actual encoded duration is frame count divided by fps; GIF delays are rounded cumulatively to centiseconds so rounding does not systematically speed up a 30 fps animation.

## Play and export

In a Python script with a GUI Matplotlib backend:

```python
movie = result.animate.phase("X", "Y", trail=2)
movie.show()
```

In Jupyter, display the HTML player, then close the separate Matplotlib figure:

```python
from IPython.display import HTML, display

movie = result.animate.dashboard("X", "Y", "Z", trail=2)
display(HTML(movie.to_jshtml()))
movie.close()
```

For files:

```python
movie = result.animate.phase3d("X", "Y", "Z", trail=2)
movie.save("orbit.gif")           # Pillow; no external encoder
movie.save("orbit.html")          # embedded frames, controls, and slider; works offline
movie.save("orbit.mp4", dpi=150)  # requires FFmpeg with an H.264 encoder
movie.snapshot(40).savefig("orbit.pdf")
movie.snapshot(40).savefig("orbit.png", dpi=300)
movie.close()
```

The destination directory must already exist. GIF and HTML retain rendered frames in memory; a long, high-resolution movie can be expensive. MP4 streams frames to FFmpeg. HTML embeds every frame rather than silently truncating at Matplotlib's usual embedding limit. For larger exports, use a shorter interval, lower fps/DPI, or MP4. MP4 files have no audio track.

`movie.figure`, `movie.axes` (a tuple), and the underlying `movie.animation` (`matplotlib.animation.FuncAnimation`) remain available for customization. `movie.frame_times` is the read-only playback clock in model units. `snapshot(time)` pauses on any time inside the selected interval and returns the figure, so publication stills can be exported as PDF, SVG or PNG. Call `close()` when finished. Create a fresh movie if you change styling after generating HTML: Matplotlib caches the embedded representation.

## Scientific styling

Both paper and dark styles default to STIXGeneral serif text and Computer Modern math, the font choices used by SciencePlots' `no-latex` style. They include a colourblind-friendly palette, restrained grids, explicit units and fixed limits. Font choice is independent of the colour theme. Settings are local and do not change global Matplotlib defaults. The built-in styles do not require LaTeX.

Choose the font directly on any animation factory:

```python
movie = result.animate.dashboard(
    "X", "Y", "Z",
    font="STIXGeneral", font_size=11,
    trail=2, duration=8, fps=25,
)
movie.save("oscillator-stix.gif")
movie.close()
```

`STIXGeneral` and `DejaVu Serif` ship with Matplotlib. Named system fonts, such as `Times New Roman`, must be installed. An ordered list such as `font=["Times New Roman", "STIXGeneral"]` uses the first available family. If none is available, an actionable error is raised. Use `font="serif"` to select your configured `font.serif` family. To see available families:

```python
from matplotlib import font_manager
print(sorted(font_manager.fontManager.get_font_names()))
```

Titles, labels, ticks, legends and the time readout all use the selected font. Common serif families automatically receive matching math lettering: STIX/Times use `stix`, DejaVu Serif uses `dejavuserif`, and installed Computer Modern families use `cm`. Override this with `math_fontset="cm"`, for example. Other named fonts retain the theme's or caller's math setting unless explicitly overridden. The math fontset controls expressions such as `$x(t)$`; it does not install or select a font for ordinary text.

SciencePlots uses a configurable serif family, rather than one mandatory font; see its [font guidance](https://github.com/garrettj403/SciencePlots/wiki/FAQ#using-different-fonts). To inherit a complete SciencePlots style, install SciencePlots separately and set `style=None`:

```python
import matplotlib.pyplot as plt
import scienceplots  # registers the optional style sheets

with plt.style.context(["science", "no-latex"]):
    movie = result.animate.phase(
        "X", "Y", style=None, font="STIXGeneral", font_size=11, figsize=(4, 4),
    )
movie.save("orbit.gif")
movie.close()
```

Omit `font`, `font_size`, and `math_fontset` to preserve the caller's typography. Font selection and math settings are retained during GIF/HTML/MP4 export after leaving the style context. If your SciencePlots setup uses external LaTeX, keep that TeX installation available when rendering. The example script also accepts `--font`, `--font-size`, and `--math-fontset`.

## Sampling and scope

This is playback of an already computed result. It does not integrate while displaying, stream unfinished solver output, or add animation controls to the web simulator. Change parameters, run a new simulation, and build a new movie to inspect changed dynamics.

Continuous ODE/CLE states are linearly interpolated **between recorded samples**, not evaluated from solver dense output. Frame times are uniformly spaced in model time, even when the saved samples are irregular. Original sample points remain in the drawn paths, so reducing fps does not replace an entire curved orbit with a few chords. Coarse simulation sampling can still miss dynamics; refine `dt` to resolve them. Slower playback or higher fps can reduce visual aliasing of rapid oscillations.

SSA animation requires `experiment.run(retain_events=True)`. Markers follow the recorded event times using right-continuous jumps; time traces use step lines. A phase line connects successive states, while its marker jumps directly between them. Missing event history is rejected instead of inventing intermediate molecule counts.

Saved results and experiments are unchanged. Keep the experiment JSON and result CSV/NPZ alongside the movie for reproducibility. An apparent closed orbit remains a visualization of the simulated interval, not a stability proof.

The runnable [animation example](../../python/examples/08_animations.py) exports all four views, an HTML player, publication stills, and the underlying experiment and samples to `outputs/animations/`. The implementation uses Matplotlib's [animation and movie-writer APIs](https://matplotlib.org/stable/api/animation_api.html).
