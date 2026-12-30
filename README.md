# GRN Atlas

GRN Atlas is a browser application for exploring the dynamics of gene regulatory networks. Draw a circuit, inspect its equations and follow gene expression as you change the parameters or the input signal. Simulations run in the browser without a backend.

[Open the phase diagram](https://sthsci.github.io/GRN-Atlas/#phase) and drag the pin to change two parameters together. Watch the oscillations grow or die away in the time series. Select a colour in the legend to jump to an example.

**Can a circuit oscillate as a signal rises, yet settle at the same signal level on the way down?** Open **Atlas** to try this prediction on two AC–DC circuits with identical wiring and different binding parameters.

[Open the 3D phase portrait](https://sthsci.github.io/GRN-Atlas/#phase-3d) to follow the expression of three genes together. Drag to orbit, scroll or pinch to zoom and hover over the curve to inspect a time point. Expand the plot to move through time. In **Simulator** or **Phase diagram**, choose **3D** to switch views.

## Run locally

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The simulator starts with a three-gene repressilator. This repository is under private development. The [GitHub Pages workflow](docs/publishing.md) requires a manual deployment.

## Try a circuit

1. Click the circuit name in **Simulator** and choose **Toggle switch**. Each gene represses the other.
2. Click on opposite sides of the diagonal in the phase portrait. A small initial advantage can change which gene ends up highly expressed.
3. Open **Diagnostics** to inspect the two stable equilibria and the saddle at $(2,2)$.
4. Choose **Explore → Basins** to map the outcomes across initial conditions. Select a point and choose **Open in simulator** to inspect its trajectory.

To build a circuit, choose **Blank network**, add genes, then use **Interaction** to select a regulator, sign and target. Choose **S (input)** as a regulator to connect an external signal. Select a gene or edge to edit its parameters.

## Methods and examples

| Workspace | What to try | Details |
| --- | --- | --- |
| Simulator | Edit a Hill network or run a fixed AC–DC promoter occupancy model. Inspect the time series and phase portrait. | [Equations and solver](docs/numerics.md) |
| Phase diagram | Move a pin across a parameter map and simulate the selected values. | [Using the pin](docs/explore.md#phase-diagram) |
| Explore | Sample parameters, reverse the signal or group circuits by the shapes of their responses. | [Sampling and similarity](docs/explore.md) |
| Atlas | Browse the 29 published AC–DC examples by the shape of their computed response, then replay any signal level. | [Model, data and reversal benchmarks](docs/acdc.md) |
| Compare | Pin a circuit, change one interaction and measure how the trajectories differ under matched perturbations. | [Comparison methods](docs/compare.md) |
| Theory | Examine the assumptions behind each model and open worked examples. | [Reading and examples](src/Theory.tsx) |

The browser uses adaptive Dormand–Prince integration. A stable endpoint from one starting state can coexist with other attractors. Persistent cycles can also be slow transients. Repeat uncertain runs with more starting states, longer observation times and finer sampling. A difference between sweep directions alone cannot identify a bifurcation. The published AC–DC barcodes describe selected examples, so their frequencies cannot estimate how often a random circuit shows each behaviour.

## Reproduce a result

**Save** stores an experiment in this browser. For a portable record, choose **Export → Experiment JSON** and keep it alongside the trajectory CSV or figure. Restore the model with **Experiments → Import JSON**. For a study with several starts, retain the start count and seed. **Explore → Save results** exports the sampling design and computed summaries as a separate analysis file.

Run `npm test` for numerical regression tests and `npm run build` for type checking and the static build. The [contributor guide](CONTRIBUTING.md) covers browser tests and independent SciPy checks.

## Citation and licensing

Use [CITATION.cff](CITATION.cff) and record the Git commit used for the analysis. For the AC–DC examples, also cite [Maretvadakethope et al. (2026), *Cell Systems*](https://doi.org/10.1016/j.cels.2026.101715).

The [MIT licence](LICENSE) covers the original GRN Atlas software. The 3D view uses [Three.js](public/three-licence.txt). The interface uses [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) under the SIL Open Font License 1.1, bundled from Fontsource. See [data provenance](docs/acdc.md#data-provenance) for the source of the published parameter values and labels.
