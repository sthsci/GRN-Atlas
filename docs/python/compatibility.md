# Runtime and format compatibility

| Capability | Static website | Python / live Jupyter | Portable representation |
| --- | --- | --- | --- |
| Existing Hill and 30 fixed AC–DC examples | Yes | Yes | v1 JSON; Python; profile-1 SBML |
| Seven existing signal kinds | Deterministic | Deterministic and CLE | v1 where otherwise compatible; v2 |
| General occupancy / shifted Hill / per-gene logic | Retains unsupported file for export | Yes | v2 JSON; exact Python; constant-input SBML |
| Coupled modules and multiple independent inputs | Retains unsupported file for export | Yes | v2 JSON; exact Python |
| Integer SSA | No | Constant and piecewise-constant input | v2 JSON; seeded Python |
| Chemical Langevin diffusion | No | Explicit scale and integration step | v2 JSON; seeded Python |
| Explicit reaction/promoter channels | No | Unit-volume counts profile | v2 JSON; exact Python |
| Parameter grids, roots, basins, comparisons | Existing web studies | Python records; notebook grids and roots | Study JSON and experiment snapshots |
| Static figures | SVG / browser exports | Matplotlib axes, SVG/PNG/PDF | Files from `ax.figure.savefig(...)` |
| Interactive 3D | Yes | Jupyter with live kernel and WebGL | Static Matplotlib 3D available without WebGL |
| Inference / topology discovery | No | Forward interfaces only | No fitted posterior or optimiser in this release |

The v1 adapter preserves the single named input `S`, exact node ordering, original seeded start generator, controls and layouts. Python chooses v2 when v1 would lose a declared capability. `experiment.compatibility("browser")`, `"v1"`, `"v2"` and `"sbml"` report reasons. The website retains the original unsupported JSON and offers exact Python export, without changing its mechanisms or process.

SBML profile 1 uses L3V2 rate rules for deterministic models with one starting state and constant inputs. libSBML validates the document. A package annotation retains the complete editable experiment and ID mapping; import checks the executable SBML against that annotation and rejects conflicts. Unannotated third-party models can be inspected, but cannot be imported as an editable GRN Atlas graph. Time-varying events, stochastic semantics and explicit reaction export are outside profile 1.

The base package imports NumPy/SciPy only. Plotting, widgets, notebook export and libSBML are lazy optional dependencies. Reproducible stochastic paths depend on the recorded NumPy/runtime version; distributions, not bitwise paths, are the interoperability criterion across different solvers.

Python metadata permits 3.11 and later; CI covers 3.11, 3.12 and 3.13. The [validation record](implementation-status.md) distinguishes locally executed versions from configured CI jobs. JupyterLab, ipykernel and a supported browser must be installed separately to run the editor. Wheel installation requires no JavaScript toolchain; source-checkout widget development does.
