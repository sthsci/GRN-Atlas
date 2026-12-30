# GRN Atlas in Python

The `grnatlas` package runs independently of the website. It shares experiment definitions and examples with the browser while using SciPy for deterministic integration. Its Jupyter editor reuses the website's circuit, plot and 3D components and runs simulations in the live Python kernel.

## Installation

Python 3.11–3.13 is tested. Install `grnatlas` from [PyPI](https://pypi.org/project/grnatlas/) in a project-specific environment. See the [release procedure](releasing.md) for maintainer setup.

For the Jupyter editor and SBML support:

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install 'grnatlas[notebook,sbml]' jupyterlab
.venv/bin/python -m jupyterlab
```

The wheel includes editor assets, fonts, licences and AC–DC parameter data. Installation does not run npm. The `notebook` extra includes static plotting. Use a wheel without extras for headless NumPy/SciPy simulation, or add `plot` or `sbml` separately.

To build from a fresh checkout:

```sh
npm ci
npm run build:widget
python -m pip install './python[dev,plot,notebook,sbml]' jupyterlab ipykernel
python -m build --outdir python/dist python
```

## Draw, run and keep the result

```python
import grnatlas as ga
editor = ga.editor()
editor
```

Add genes and signed interactions, select a gene to tune its parameters, then choose **Run**. Pin a trajectory before changing parameters. The response inspector plots production against a chosen regulator while reporting held levels and sign conflicts. The **Mechanisms** panel supports Hill gates, shifted Hill responses, independent/cooperative/competitive binding and polymerase recruitment. **Modules** adds independent inputs and preset circuit modules, with named connections. **Explore** runs one- or two-parameter grids and replays saved points. **Run settings** makes ODE, SSA and diffusion explicit choices. Stochastic runs require a scale and initial molecule count for each state.

The last accepted model is `editor.experiment`, the full result is `editor.result`, and the last parameter study is `editor.study`. Widget plots use at most 3,000 samples per run; CSV and Python results retain the full output grid. Edits and jobs carry revision IDs. Superseded results cannot replace a newer experiment. **Export** provides JSON, Python, a cleared replay notebook, full CSV, and SBML for supported experiments. Keep JSON or Python for restart; saved widget output is not the scientific record.

## Use the headless API

```python
import grnatlas as ga

experiment = ga.preset("toggle").with_initial([10, 0])
result = experiment.run()
print(result.values[-1])
print(experiment.model.equilibria())
experiment.save("toggle.json")
result.to_csv("toggle.csv")
```

`Network` is a mutable builder. `compile()` and `Experiment` take independent frozen snapshots. `with_initial`, `with_parameters`, `with_settings`, `with_signal` and `with_process` return new experiments. IDs are case-sensitive and independent of display labels; composition uses names such as `clock.x` and `receiver.R`. Protocols must cover exactly the unconnected inputs. Connections through dynamical states are solved together.

Results expose `time[T]`, `values[T,D]`, `inputs[T,U]`, `ids`, `units`, `metadata`, `warnings`, and `status`. `result.series("X")` resolves an unambiguous name or exact ID. Multiple starts or replicas return `Ensemble`; use `.runs`, `.failures`, `.values` and `.quantiles()`. Choose `on_error="record"` to retain structured failed jobs. Seed lineage includes the start and replica indices; `run_indices` can resume a subset without changing those streams.

`model.parameters()` reports stable paths, units, bounds, transforms and whether a parameter is decorative for the chosen mechanism. `paths, values = experiment.parameter_vector()` and `experiment.with_vector(paths, values)` support future inference tools without mutating the experiment. `result.observe({"fluorescence": "x"}, times=[...])` explicitly maps latent states to observations; missingness uses a separate mask. No measurement error or fitting is implied.

## Tutorials

The animation prototype adds time-trace, 2D/3D phase, and synchronized replays with GIF/HTML/MP4 export. See the [animation guide](animations.md) and [runnable example](../../python/examples/08_animations.py). Install from the feature branch to use these helpers; they are not in the published 0.1.0 wheel.

Each substantial notebook has an adjacent runnable `.py` file. Stored notebook outputs and execution counts are empty.

| Tutorial | Contents |
| --- | --- |
| [Draw a circuit](../../python/examples/00_draw_a_circuit.ipynb) | No-code toggle, pinning, export and restart |
| [Toggle](../../python/examples/01_toggle.ipynb) | Two attractors and the unstable symmetric state |
| [Repressilator](../../python/examples/02_repressilator.ipynb) | Explicit ring construction and trajectory classification |
| [Promoter occupancy](../../python/examples/03_occupancy.ipynb) | Local Hill matching and cooperative binding |
| [Coupled circuits](../../python/examples/04_coupled.ipynb) | Oscillator driving a receiver through a named port |
| [Stochastic simulation](../../python/examples/05_stochastic.ipynb) | Explicit counts, seeded SSA/CLE ensembles and quantiles |
| [Signal reversal](../../python/examples/06_reversal.ipynb) | Carried endpoints and repeated upper-level dwell |
| [SBML](../../python/examples/07_sbml.ipynb) | Validated export and strict editable import |

See [model assumptions and sampling](methods.md), [runtime compatibility](compatibility.md), and the [implementation and validation record](implementation-status.md). Published AC–DC values retain their [original attribution](../acdc.md); other example settings are illustrative, not fitted measurements.

## Cite and archive an analysis

GRN Atlas 0.1.0 is archived on [Zenodo](https://zenodo.org/records/25803145), including the tested wheel, source distribution, tagged repository, and checksums. Cite [doi:10.5281/zenodo.25803145](https://doi.org/10.5281/zenodo.25803145) for this version; [CITATION.cff](../../CITATION.cff) provides the citation metadata. Keep your experiment JSON and result files alongside the software version used.
