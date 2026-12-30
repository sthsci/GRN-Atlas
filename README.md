<img src="public/mark.svg" align="right" width="64" height="64" alt="GRN Atlas logo">

# GRN Atlas

**Build gene regulatory networks. Explore their dynamics. Reproduce the experiment.**

[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-233BAC)](python/pyproject.toml)
[![PyPI](https://img.shields.io/pypi/v/grnatlas?color=233BAC)](https://pypi.org/project/grnatlas/)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25803144.svg)](https://doi.org/10.5281/zenodo.25803144)
[![License: MIT](https://img.shields.io/badge/License-MIT-233BAC)](LICENSE)

GRN Atlas is a Python package and interactive web application for modelling gene regulatory networks. Start with a circuit diagram or a few lines of Python, choose a regulatory mechanism, and follow the response to changing parameters, initial conditions, and input signals.

**[Web simulator](https://sthsci.github.io/GRN-Atlas/)** · **[API reference](https://sthsci.github.io/GRN-Atlas/api/?page=reference)** · **[PyPI](https://pypi.org/project/grnatlas/)** · **[Zenodo](https://doi.org/10.5281/zenodo.25803144)** · **[Python guide](docs/python/README.md)** · **[Tutorials](python/examples)**

## What you can do

| Capability | Included |
| --- | --- |
| **Construct models** | Hill and shifted Hill regulation, thermodynamic promoter occupancy, explicit reaction networks, and connected circuit modules |
| **Simulate dynamics** | Adaptive deterministic integration, Gillespie SSA, and chemical Langevin diffusion with explicit stochastic settings |
| **Explore behaviour** | Equilibria and local stability, trajectory summaries, parameter sweeps, basins of attraction, signal reversal, and sensitivities |
| **Work interactively** | A Jupyter circuit editor with parameter controls, pinned runs, response curves, and interactive 3D trajectories |
| **Keep a reproducible record** | Experiment JSON, generated Python, replay notebooks, full-resolution CSV, and a documented SBML profile |
| **Learn from examples** | Toggle switches, repressilators, coupled circuits, promoter switching, and 29 published AC–DC examples with provenance |

The Python package uses NumPy and SciPy for its core calculations. Plotting, Jupyter, and SBML support are optional. The browser application has its own numerical engine and shares supported experiment definitions with Python.

## Installation

Python **3.11–3.13** is tested. A prebuilt wheel includes the Jupyter editor and requires no Node.js installation.

Install from [PyPI](https://pypi.org/project/grnatlas/) in your Python environment:

```sh
# Core simulation and analysis
python -m pip install grnatlas

# Add the interactive editor and JupyterLab
python -m pip install 'grnatlas[notebook]' jupyterlab
```

Use the `plot` extra for Matplotlib, `notebook` for the editor and plotting, or `sbml` for SBML interoperability. See the [installation guide](docs/python/README.md) for isolated environments and source builds.

Version 0.1.0 is an alpha release. The public API may change before version 1.0.

## A first experiment

```python
import grnatlas as ga

experiment = ga.preset("toggle").with_initial([10, 0])
result = experiment.run()

print(result.ids)
print(result.values[-1])

# Keep the model and the full trajectory together.
experiment.save("toggle.json")
result.to_csv("toggle.csv")
```

An `Experiment` records the model, initial conditions, input protocols, and solver settings. Methods such as `with_initial()` and `with_parameters()` create new experiments, so comparisons retain their original conditions.

With the `plot` extra installed:

```python
result.plot.phase("X", "Y")
```

### Animate trajectories

Replay time traces and 2D/3D phase trajectories together, then export a GIF:

```python
import grnatlas as ga

result = ga.preset("repressilator").run()
movie = result.animate.dashboard(
    "X", "Y", "Z",
    time_range=(20, 60),
    trail=2, duration=8, fps=25,
    font="STIXGeneral", font_size=11, math_fontset="cm",
)
movie.save("repressilator.gif")
movie.close()
```

The default typography uses STIXGeneral text and Computer Modern math, matching SciencePlots' no-LaTeX font choices. Set `font="Times New Roman"` or another installed family, or provide a fallback list such as `font=["Times New Roman", "STIXGeneral"]`. `font_size` scales titles, labels, ticks, legends and the time readout together. Font choices are preserved in exports.

Use `result.animate.timeseries()`, `.phase("X", "Y")`, or `.phase3d("X", "Y", "Z")` for individual views. Choose `style="dark"` for a dark background, or `style=None` inside an existing SciencePlots context to inherit its style. Save `.html` for an offline player with a time slider, or `.mp4` with FFmpeg installed. These helpers replay completed simulations.

See the [animation guide](docs/python/animations.md) and [runnable example](python/examples/08_animations.py) for notebook playback, font options and publication stills. Install from the `feature/dynamics-animation` source branch to use this prototype; it is not in the published 0.1.0 wheel.

### Draw a circuit in Jupyter

Start JupyterLab with `python -m jupyterlab`, then run:

```python
import grnatlas as ga

editor = ga.editor()
editor
```

Add genes and interactions, choose a mechanism, tune parameters, and select **Run**. Inspect the accepted experiment as `editor.experiment` and the full result as `editor.result`. Export JSON or generated Python to reproduce a run outside the editor.

## Documentation and examples

| Start here | Learn about |
| --- | --- |
| [API reference](https://sthsci.github.io/GRN-Atlas/api/?page=reference) | Searchable public classes, functions, signatures, and examples |
| [Python guide](docs/python/README.md) | Installation, notebooks, headless use, and experiment structure |
| [Tutorial notebooks](python/examples) | Eight notebooks, including seven paired Python scripts |
| [Animation guide](docs/python/animations.md) | Time and phase replays, scientific fonts, GIF/HTML/MP4 export and stills |
| [Scientific methods](docs/python/methods.md) | Model assumptions, stochastic units, analysis, and reproducible failures |
| [Compatibility](docs/python/compatibility.md) | Supported runtimes, JSON interchange, and SBML boundaries |
| [Validation record](docs/python/implementation-status.md) | Numerical checks, independent references, and current limitations |
| [AC–DC provenance](docs/acdc.md) | Published parameter values, attribution, and reversal benchmarks |

## Explore in the browser

The [web simulator](https://sthsci.github.io/GRN-Atlas/) needs no Python installation. Draw a circuit, compare time series and phase portraits, explore a parameter map, or replay the published AC–DC examples. The **API** link opens the Python documentation.

To run the website locally with Node.js 24:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. For a portable record, export an experiment as JSON and keep it with the trajectory CSV. Browser-local saves alone are not a reproducible archive.

## Scientific scope

GRN Atlas implements forward simulation and dynamical exploration. A stable endpoint from one initial condition does not establish global stability; a long-lived oscillation may be a transient. Repeat uncertain results with longer runs, additional initial conditions, and tighter numerical tolerances. A difference between sweep directions alone does not identify a bifurcation.

SSA and diffusion require explicit molecule-count and scale settings. SBML support is restricted to the documented deterministic, constant-input profile. Parameter inference, ABC-SMC, Bayesian optimisation, and topology discovery are future work. See the [methods](docs/python/methods.md) and [compatibility table](docs/python/compatibility.md) for precise boundaries.

## Development and validation

The test suites cover numerical regression, installed distributions, Python 3.11–3.13, exported examples, the live Jupyter editor, and independent AC–DC and SBML checks.

```sh
npm ci
npm run build:widget
npm test
npm run build
python -m pip install './python[dev,plot,notebook,sbml]'
python -m pytest python/tests -m 'not slow and not notebook and not sbml'
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the complete workflow, [the validation record](docs/python/implementation-status.md) for scientific checks, and [release instructions](docs/python/releasing.md) for distribution builds. Changes and release boundaries are recorded in [CHANGELOG.md](CHANGELOG.md).

## Citation

If you use GRN Atlas in your research, cite the software release and record the version used in your analysis:

> Sung, E. (2026). *GRN Atlas: modelling and simulation of gene regulatory networks* (Version 0.1.0) [Computer software]. Zenodo. [https://doi.org/10.5281/zenodo.25803145](https://doi.org/10.5281/zenodo.25803145)

[CITATION.cff](CITATION.cff) provides machine-readable citation metadata. The [Zenodo archive](https://zenodo.org/records/25803145) preserves the tested Python distributions, tagged source, documentation, and checksums. The [all-versions DOI](https://doi.org/10.5281/zenodo.25803144) identifies the software across releases.

For the AC–DC models and published parameters, also cite [Maretvadakethope et al. (2026), *Cell Systems*](https://doi.org/10.1016/j.cels.2026.101715). The source paper's archive identifiers refer to that work, not to a GRN Atlas software release.

## License

Original GRN Atlas software is released under the [MIT license](LICENSE). Third-party components retain their own licenses, bundled with the Python distribution. Published AC–DC parameters retain their [attribution and provenance](docs/acdc.md#data-provenance).
