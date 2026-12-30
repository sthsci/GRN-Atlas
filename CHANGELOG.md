# Changelog

## Unreleased

- Replay simulated gene expression and 2D or 3D phase trajectories in sync with [`result.animate`](docs/python/animations.md). Export GIF, HTML or MP4 files and save individual frames.

## 0.1.0 — 2026-12-30

First Python distribution of GRN Atlas, alongside the interactive web application.

### Included

- Headless NumPy/SciPy API with validated builders, immutable models and experiments, input protocols, presets, and seeded ensembles.
- Hill, shifted Hill, thermodynamic occupancy, published AC–DC models, named circuit modules, and explicit reaction networks.
- Deterministic ODE simulation, Gillespie SSA, and chemical Langevin diffusion with explicit count/scale settings.
- Equilibria, local stability, trajectory summaries, parameter sweeps, basins, reversal, sensitivities, and matched comparisons.
- Bundled Jupyter editor with circuit drawing, mechanism controls, response curves, pinned trajectories, interactive 3D, parameter maps, and reproducible exports.
- JSON interchange, generated Python and replay notebooks, full-resolution CSV/NPZ, Matplotlib figures, and a documented deterministic SBML profile.
- Searchable API documentation, eight tutorial notebooks, and scientific validation against analytical cases, AC–DC references, and an independent SBML engine.

### Release boundaries

- This is an alpha release. The public API may change before version 1.0.
- Python 3.11–3.13 is tested. Python 3.14 and Windows have not been validated.
- Stochastic solvers require explicit molecule counts and scales; unsupported continuous-input SSA and mixed implicit/explicit kinetic models are rejected.
- SBML supports deterministic constant-input experiments; editable import requires consistent GRN Atlas annotations.
- Attractor labels are conservative numerical summaries. General bifurcation continuation, distributed studies, parameter inference, and topology discovery are not included.

See the [compatibility table](docs/python/compatibility.md) and [validation record](docs/python/implementation-status.md) for details.
