# GRN Atlas

**Build, simulate, and reproduce gene regulatory networks in Python.**

GRN Atlas combines a headless scientific API with an optional interactive Jupyter circuit editor. Construct a network, choose its regulatory mechanisms, simulate its dynamics, and keep the complete experiment alongside the results.

[Documentation](https://sthsci.github.io/GRN-Atlas/api/) · [API reference](https://sthsci.github.io/GRN-Atlas/api/?page=reference) · [Web simulator](https://sthsci.github.io/GRN-Atlas/) · [Zenodo archive](https://doi.org/10.5281/zenodo.25803144)

## Installation

Requires Python 3.11 or later; Python 3.11–3.13 is tested.

```sh
python -m pip install grnatlas
```

The core depends on NumPy and SciPy. Choose optional integrations as needed:

```sh
python -m pip install 'grnatlas[plot]'                # Matplotlib figures
python -m pip install 'grnatlas[notebook]' jupyterlab # Editor and plotting
python -m pip install 'grnatlas[sbml]'                # SBML interoperability
```

The wheel includes the editor's JavaScript, styles, fonts, licenses, and reference data. Installing it does not require Node.js or npm.

## Quickstart

```python
import grnatlas as ga

experiment = ga.preset("toggle").with_initial([10, 0])
result = experiment.run()

print(result.ids)
print(result.values[-1])

experiment.save("toggle.json")
result.to_csv("toggle.csv")
```

`result.values` is a time-by-state array. `result.ids` identifies its columns, and `result.inputs` records the external inputs. Experiments preserve their model, initial conditions, protocols, and numerical settings; methods such as `with_parameters()` return a new experiment.

With the `plot` extra installed:

```python
result.plot.phase("X", "Y")
```

## Animate trajectories

On the animation prototype branch, replay time traces beside a 2D or 3D phase trajectory and export a GIF:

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

The default typography uses STIXGeneral text and Computer Modern math, matching SciencePlots' no-LaTeX font choices. Choose any installed family with `font="Times New Roman"`, or use an ordered fallback list such as `font=["Times New Roman", "STIXGeneral"]`. `font_size` scales every label and the time readout together; `math_fontset` controls mathematical expressions. Exports retain the selected typography.

`result.animate.timeseries()`, `.phase("X", "Y")`, and `.phase3d("X", "Y", "Z")` create individual views. Use `style="dark"` for a dark background or `style=None` inside a SciencePlots context to inherit its style. Export `.gif`, `.html` for an offline player, or `.mp4` with FFmpeg installed; `movie.snapshot(time).savefig("frame.pdf")` produces a vector still.

These helpers replay completed simulations. See `docs/python/animations.md` and `python/examples/08_animations.py` in the source repository for sampling details and customization. Install from the `feature/dynamics-animation` source branch to use this prototype; it is not in the published 0.1.0 wheel.

## Interactive Jupyter editor

Install the `notebook` extra, start JupyterLab, and run:

```python
import grnatlas as ga

editor = ga.editor()
editor
```

Draw genes and interactions, tune parameters, select a regulatory mechanism, and run the simulation in the Python kernel. Pin trajectories, explore parameter maps and interactive 3D plots, then export JSON, Python, a replay notebook, or full-resolution CSV.

Use `editor.experiment`, `editor.result`, and `editor.study` to continue in Python. Keep an experiment export as the reproducible record; saved widget output alone is insufficient.

## Capabilities

| Area | Features |
| --- | --- |
| Regulatory models | Hill and shifted Hill responses, thermodynamic occupancy, binding recipes, and AC–DC promoter models |
| Network construction | Validated network builders, frozen compiled models, named inputs, and coupled modules |
| Simulation | Adaptive ODE integration, direct Gillespie SSA, chemical Langevin diffusion, and explicit reaction kinetics |
| Analysis | Equilibria and local stability, parameter sweeps, basins, trajectory summaries, reversal, and sensitivities |
| Reproducibility | Seeded ensembles, experiment JSON, generated Python, notebooks, CSV/NPZ, and supported SBML round trips |

## Scientific scope

This release supports forward modelling and exploration. Attractor summaries are numerical diagnostics, not proofs of global stability or bifurcation structure. Stochastic simulation requires explicit molecule counts and scales. SBML interoperability is restricted to the documented deterministic, constant-input profile. Parameter inference and topology discovery are future work.

The validation suite includes analytical and statistical checks, installed-wheel tests on Python 3.11–3.13, a live Jupyter workflow, 30 AC–DC reference endpoints, and comparison with an independent SBML engine. The [API reference](https://sthsci.github.io/GRN-Atlas/api/?page=reference) documents individual methods and their assumptions.

## Citation and license

Cite version 0.1.0 as:

> Sung, E. (2026). *GRN Atlas: modelling and simulation of gene regulatory networks* (Version 0.1.0) [Computer software]. Zenodo. [https://doi.org/10.5281/zenodo.25803145](https://doi.org/10.5281/zenodo.25803145)

Citation metadata is included in `grnatlas/data/CITATION.cff`. Record the package version used for an analysis. For the published AC–DC examples, also cite [Maretvadakethope et al. (2026), *Cell Systems*](https://doi.org/10.1016/j.cels.2026.101715); data provenance is bundled in `grnatlas/data/provenance.md`.

Original software is MIT licensed. Bundled dependencies retain their own licenses.
