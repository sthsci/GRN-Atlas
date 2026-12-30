# Implementation and validation record

Implementation date: 30 December 2026. Baseline: `36acc005d93bc18fe6e8ffc5035fa3ed9970ded0`. The supplied [implementation plan](implementation-plan.md) is retained for traceability. Version 0.1.0 is published on [PyPI](https://pypi.org/project/grnatlas/0.1.0/) and [Zenodo](https://doi.org/10.5281/zenodo.25803145), from tag `v0.1.0` at commit `d39fa76a07fd58be434b5ccdadc42e9bf094b039`. The [release workflow](https://github.com/sthsci/GRN-Atlas/actions/runs/52806725283) passed all package, notebook, scientific, and website checks, then verified the public PyPI file checksums and a clean installation. All six public Zenodo downloads match the prepared release files. See the [release procedure](releasing.md). Stored scientific reference data has not been replaced.

## Delivered work

| Phase | Implementation | Runnable entry point |
| --- | --- | --- |
| F0 | Installable `python/` package; frozen model/experiment; strict v1 adapter; v2 schema; optional extras; packaged parameters and attribution | `python -c 'import grnatlas as ga; print(ga.preset("toggle").run().values[-1])'` |
| F1 | SciPy deterministic solver, seven input protocols, all browser presets and fixed AC–DC variants | `python python/examples/01_toggle.py` |
| F2 | Matplotlib network/time/phase/distribution plots; safe builder/replay code; cleared notebook and CSV/NPZ exports; website Python download | `ga.preset("toggle").to_python("builder")` |
| F3 | Shared controlled React editor; packaged anywidget assets; revisions, cancellation, full-resolution results, pinning, real 3D, restart/replay | `ga.editor()` or the starter notebook |
| F4 | Per-target Hill, shifted Hill and occupancy; binding recipes; exact editable AC–DC conversion; namespaced modules and input connections | `python python/examples/03_occupancy.py` and `04_coupled.py` |
| F5 | Equilibria/Jacobians, conservative labels, basin grouping, replayable grids/uniform/LHS/Sobol designs, reversal, sensitivities and matched comparisons | `ga.sweep(...)`; notebook **Explore** |
| F6 | Seeded direct SSA, chemical Langevin diffusion, unit-volume reaction networks and explicit promoter switching | `python python/examples/05_stochastic.py` |
| F7 | libSBML-validated deterministic constant-input RateRule profile, inspected imports and conflict-checked editable round trips | `python python/examples/07_sbml.py` |
| F8 | Seven paired tutorials plus no-code starter; compatibility/methods guides; local wheel/sdist; CI definitions; benchmarks and validation | Commands below |

The forward interfaces include parameter registries/vectors, explicit observation mappings and missingness, immutable parameter updates, topology edits on copies, independent per-job random streams, ordered or resumed ensembles, cancellation and structured failures. Fitting, optimisation, ABC-SMC, Bayesian inference and topology discovery remain future work, as requested.

## Initial local validation

The counts below record the initial implementation run. Subsequent API documentation tests and Linux CI checks are described after the table.

| Check | Result |
| --- | --- |
| TypeScript unit suite | 76 passed across 11 files, including all 74 original tests and two native-widget snapshot regressions |
| Static-site build and type check | Passed |
| Website Chrome tests, including Python export and unsupported-v2 retention | 15 passed |
| Full installed-wheel Python suite on Python 3.12 | 102 passed, no skips; includes slow stochastic tests and independent SBML engine |
| Installed-wheel core suite on Python 3.11.15 | 88 passed; notebook/stochastic-extra selection excluded; SBML module skipped because libSBML was intentionally absent |
| Installed-wheel core suite on Python 3.13.7 | 88 passed with the same optional-dependency exclusions |
| Minimal wheel outside the repository | Passed; toggle endpoint `[9.89897949, 0.10102051]`; optional runtimes remain unimported |
| Seven tutorial notebooks executed by nbclient in fresh installed-wheel kernels | All seven passed |
| Live authenticated JupyterLab/Chrome test using the installed wheel | Passed: keyboard gene creation, draw, tune, response curves, run, pin, equilibria, SVG and Python downloads, script execution, multiple widgets, narrow view, 3D, parameter-map replay, coupled occupancy, explicit-promoter SSA, kernel-object checks, restart and replay |
| Notebook kernel unit checks | Revision rejection, superseded jobs, full CSV and native-v2 preservation passed |
| External browser requests blocked during live Jupyter test | Workflow passed using local packaged assets |
| Source archive rebuilt outside checkout | Passed without website source or npm; package payload matches the original wheel |
| Ruff lint/format, wheel/sdist metadata checks | Passed |
| Independent `research/validation/check.py` | Original seven browser bounds and four spectra passed |
| Independent `research/acdc/validate.py --refine` | 30 short trajectories and original/refined reversal checks completed successfully |
| Independent `research/acdc/zoo.py` | All 29 examples completed without replacing stored reference data |

Local scientific reference runtime: Python 3.12.7, NumPy 1.26.4, SciPy 1.14.1. The additional core runs used NumPy 2.4.6 / SciPy 1.17.1 on Python 3.11 and NumPy 2.6.0 / SciPy 1.18.1 on Python 3.13. SBML validation used libSBML 5.22.0; the separate RoadRunner 2.12.0 environment used CVODE, relative tolerance `1e-11`, absolute tolerance `1e-13`. All 30 AC–DC endpoints met the plan's componentwise bound `2e-9 + 1e-6 × abs(reference)`; toggle, oscillator, fractional and steep Hill cases were also checked.

Notebook runtime: anywidget 0.11.0, JupyterLab 4.7.0, ipykernel 7.4.0, Chrome. The disposable test server uses authenticated localhost access and explicit non-virtualised notebook rendering. Switching rendering modes dynamically during the test exposed a JupyterLab content-visibility observer error; configuring the test mode before opening the notebook removed it. Test servers and kernels are cleaned up. The [Python package workflow](https://github.com/sthsci/GRN-Atlas/actions/runs/52776303176) and [website workflow](https://github.com/sthsci/GRN-Atlas/actions/runs/52776302963) passed on Linux at revision `bf855c6`. These runs include installed-wheel tests on Python 3.11–3.13, notebooks and the live editor, independent scientific checks, 19 API example checks, and 21 website browser checks (including six API-page tests).

## Reproduce the checks

```sh
npm test
npm run build
npm run build:widget
python -m pytest python/tests -m 'not slow and not notebook and not sbml'
python -m pytest python/tests -m slow
python -m pytest python/tests -m notebook
python -m ruff check python
python -m ruff format --check python
python -m build --outdir python/dist python
python -m twine check python/dist/*
```

For independent SBML tests, install `libroadrunner==2.12.0` in a separate environment and set `GRNATLAS_ROADRUNNER_PYTHON` to its interpreter before running `python -m pytest python/tests -m sbml`. Without that variable the external-engine test explicitly skips; this record used the real engine.

`npm run test:widget` uses `.venv/bin/python` by default. Set `GRNATLAS_PYTHON` to an installed-wheel environment to test that distribution, and `PLAYWRIGHT_CHANNEL=chromium` to use Playwright's installed Chromium instead of local Chrome. `python python/tests/execute_notebooks.py` runs the tutorials; set `GRNATLAS_KERNEL` if the kernel name differs from `python3`.

The archives are [grnatlas-0.1.0-py3-none-any.whl](../../python/dist/grnatlas-0.1.0-py3-none-any.whl) and [grnatlas-0.1.0.tar.gz](../../python/dist/grnatlas-0.1.0.tar.gz). They are local build outputs and are ignored by Git. The source archive includes compiled notebook assets, examples, schemas, licences and data provenance. Normal wheel installation does not invoke npm.

## Boundaries and remaining refinements

This first implementation supports the profiles in the [compatibility table](compatibility.md). It is not every proposed interaction refinement in the plan:

- The notebook offers independent, mutually exclusive, cooperative and polymerase-recruitment recipes, per-input signal forms, a response inspector and SVG/PNG export. Uncommon binding-state tables use structured JSON. Explicit reaction topology is authored through `ReactionNetwork` in Python; process settings and simulation are available in the notebook. A general third-party mechanism-extension registry remains follow-up work.
- Studies use a bounded serial reference executor. Saved coordinates, job indices and seed lineage support replay/resume, but there is no distributed executor or persistent automatic cache. Full branch continuation remains the independent specialised AC–DC workflow.
- SSA continuous ramps, mixed implicit/explicit kinetic modules, automatic unit conversion and SBML time-varying/stochastic profiles are explicitly rejected. Editable SBML import requires a consistent GRN Atlas source annotation. See [reproducible failures](methods.md#failures-you-can-reproduce).
- The live workflow exercises keyboard activation, editable forms and narrow layouts; it is not a comprehensive accessibility or cross-browser audit. Python 3.14 and Windows have not been validated locally.

No placeholder solver, skipped optional gate or inferred bifurcation is presented as a successful computation. Future extensions should preserve the numerical and installed-wheel gates.

## Performance baseline

One run per workload on macOS 27.3.1 arm64, Python 3.12.7 / NumPy 1.26.4 / SciPy 1.14.1. Each workload ran in a separate process. Wall times measure the workload after initial imports; peak resident memory includes the process and its libraries. These are local measurements, not comparative speed claims.

| Workload | Wall time | Peak RSS |
| --- | ---: | ---: |
| Toggle trajectory | 0.131 s | 68.1 MiB |
| 30 AC–DC short trajectories at S = 0.1 | 0.328 s | 68.7 MiB |
| 25-point toggle parameter grid | 1.290 s | 85.9 MiB |
| 128 SSA birth–death trajectories | 8.493 s | 56.9 MiB |

Reproduce with `python python/tools/benchmark.py`. The analytical/statistical tests separately check work-limit failures, cancellation, integer conservation, shared-channel covariance and seeded order/resume invariance.
