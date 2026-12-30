<h1 align="center"><img src="docs/assets/grn-atlas.svg" width="108" height="108" align="middle" alt="">&nbsp; GRN Atlas</h1>

<p align="center">Model and simulate gene regulatory networks in the browser, in Python or in Jupyter.</p>

<p align="center"><strong><a href="https://sthsci.github.io/GRN-Atlas/">Simulator</a></strong> &nbsp;·&nbsp; <a href="docs/python/README.md">Python guide</a> &nbsp;·&nbsp; <a href="https://sthsci.github.io/GRN-Atlas/api/?page=reference">API</a> &nbsp;·&nbsp; <a href="python/examples">Tutorials</a></p>

## Quick start

**Browser** · Open the [simulator](https://sthsci.github.io/GRN-Atlas/), select **Repressilator** and press **Play** to follow the three genes through each cycle.

**Python** · Install [grnatlas](https://pypi.org/project/grnatlas/) from PyPI with Python 3.11 or later.

```sh
python -m pip install grnatlas
```

### A three-gene repressilator

X represses Y, Y represses Z, and Z represses X. This ring of repression produces sustained oscillations with the default settings.

```python
import grnatlas as ga

result = ga.preset("repressilator").run()
dynamics = ga.analyse(result)
print(dynamics.label, round(dynamics.period, 2))
```

![Repressilator animation. X, Z and Y peak in turn over two cycles. A white point follows the same trajectory in three-dimensional expression space.](docs/assets/repressilator.gif)

The peaks follow **X → Z → Y → X**. The estimated period is **4.95 model time units**. The white point on the right shows the three expression levels at the time marked on the left.

The [animation guide](docs/python/animations.md) shows how to export a GIF from source. The PyPI 0.1.0 release supports the simulation above but lacks `result.animate`.

### Edit the circuit in Jupyter

```sh
python -m pip install 'grnatlas[notebook]' jupyterlab
python -m jupyterlab
```

Open a notebook and run the following cell.

```python
import grnatlas as ga

editor = ga.editor(ga.preset("repressilator"))
editor
```

Choose **Run** to simulate the repressilator, then save the experiment and the trajectory.

```python
editor.experiment.save("circuit.json")
editor.result.to_csv("trajectory.csv")
```

To [draw a new circuit](python/examples/00_draw_a_circuit.ipynb), start with `ga.editor()` instead. The wheel includes the editor. For plotting alone, install `grnatlas[plot]`. For SBML import and export, install `grnatlas[sbml]`. See the [installation guide](docs/python/README.md#installation) for source builds and isolated environments.

## Models and examples

Build circuits with Hill functions, shifted Hill responses or promoter occupancy models. Inspect phase portraits, scan parameters and compare deterministic simulations with stochastic trajectories.

| Explore | What you can do |
| --- | --- |
| [Oscillators](python/examples/02_repressilator.ipynb) | Build a three-gene repressilator and classify its dynamics. |
| [Toggle switch](python/examples/01_toggle.ipynb) | Find two stable states and the saddle point between them. |
| [Regulatory mechanisms](python/examples/03_occupancy.ipynb) | Compare independent and cooperative binding and match a local Hill response. |
| [Coupled circuits](python/examples/04_coupled.ipynb) | Connect an oscillator to a second circuit through a named input. |
| [Stochastic dynamics](python/examples/05_stochastic.ipynb) | Compare Gillespie simulations with chemical Langevin trajectories across replicates. |
| [Signal reversal](python/examples/06_reversal.ipynb) | Sweep an input in both directions, carrying the final state from one step to the next. |
| [AC–DC circuits](docs/acdc.md) | Reproduce 29 published examples and inspect their parameter values and provenance. |
| [SBML](python/examples/07_sbml.ipynb) | Export a deterministic model, import it again and compare the trajectories. |

## Scientific scope

GRN Atlas simulates specified networks. It does not infer network topology or fit parameters to data. The Python package uses NumPy and SciPy. The browser uses an independent numerical engine and shares experiment definitions with Python.

Check apparent steady states and oscillations across multiple initial conditions, longer runs and tighter solver tolerances. A difference between forward and reverse sweeps alone cannot establish a bifurcation. Stochastic simulations require explicit molecule counts and a scale. SBML support covers deterministic models with constant inputs.

[Model equations and assumptions](docs/python/methods.md) · [Compatibility](docs/python/compatibility.md) · [Numerical validation](docs/python/implementation-status.md)

## Development

To run the web application locally with Node.js 24, use the following commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To build the Jupyter editor and run the core tests, use a separate terminal.

```sh
npm run build:widget
npm test
npm run build
python -m pip install './python[dev,plot,notebook,sbml]'
python -m pytest python/tests -m 'not slow and not notebook and not sbml'
```

Version 0.1.0 is an alpha release. The public API may change before 1.0. The test suite covers Python 3.11–3.13.

[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Release guide](docs/python/releasing.md)

## Citation

If you use GRN Atlas in your research, cite the version you used.

> Sung, E. (2026). *GRN Atlas: modelling and simulation of gene regulatory networks* (Version 0.1.0) [Computer software]. Zenodo. [doi:10.5281/zenodo.25803145](https://doi.org/10.5281/zenodo.25803145)

[Citation metadata](CITATION.cff) · [Release archive](https://zenodo.org/records/25803145) · [All versions](https://doi.org/10.5281/zenodo.25803144)

For the AC–DC models and published parameters, also cite [Maretvadakethope et al. (2026), *Cell Systems*](https://doi.org/10.1016/j.cels.2026.101715).

## License

GRN Atlas is released under the [MIT license](LICENSE). Third-party components retain their own licenses. The [AC–DC data provenance](docs/acdc.md#data-provenance) documents the sources and attribution for the published parameters.
