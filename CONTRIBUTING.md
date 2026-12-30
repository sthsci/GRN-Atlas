# Contributing to GRN Atlas

Start with the [local setup](README.md#run-locally). Keep each change small enough to test against a specific circuit or interaction.

## Where to work

| Location | Responsibility |
| --- | --- |
| [Engine](src/engine.ts) and [numerical routines](src/numerical/) | Hill equations, integration, root finding, stability and trajectory classification |
| [AC–DC model](src/acdc.ts) and [reference data](src/acdc/) | Promoter occupancy, published parameters and numerical fixtures |
| [Simulator](src/main.tsx) and [experiment files](src/io.ts) | Editor state, plots, browser storage, import and export |
| [Explore](src/explore/), [Atlas](src/atlas/) and [Compare](src/compare/) | Parameter sampling, signal reversal and perturbation analysis |
| [Research checks](research/) and [tests](tests/) | Independent Python calculations and TypeScript regression tests |
| [Python core](python/src/grnatlas/) and [Python tests](python/tests/) | Frozen forward models, solvers, protocols, analysis and portable exports |
| [Shared circuit editor](src/editor/) and [notebook host](src/widget/) | Website/Jupyter controls, revision-aware kernel communication and local assets |
| [API documentation](src/api/) and [reference generator](python/tools/build_api_reference.py) | Searchable Python reference, installation guide and examples at `/api/` |

For package development, build the notebook assets with `npm run build:widget`, then install `./python[dev,plot,notebook,sbml]` in an isolated environment. The [Python validation record](docs/python/implementation-status.md) lists numerical, installed-wheel, live Jupyter and SBML checks. Keep the existing independent research implementations and numerical fixtures unchanged when testing package parity. Widget changes need a fresh asset build before packaging; extracted source distributions must rebuild without npm or website sources.

Keep the equations independent of React. Run expensive analyses in a worker and discard obsolete calculations when a model changes. Use simulated values for all data marks. Keep generated datasets, local experiments and test artefacts out of version control.

## Check a change

From the repository root, install the locked dependencies with `npm ci`. Then run

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Playwright starts the built application under `/GRN-Atlas/` on port 4173. Leave this port free. If Chrome is already installed, you can skip the Chromium download and run `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` on macOS or Linux. For interface changes, inspect both desktop and mobile layouts and exercise the affected controls with a keyboard.

## Update the API documentation

The API website is a separate Vite entry at `api/index.html`. It uses the package's actual Python source for signatures, defaults, and source excerpts. Edit explanatory text and examples in `python/tools/api_reference_content.py`, then regenerate the checked-in manifest with Python 3.11 or newer:

```sh
python python/tools/build_api_reference.py
python python/tools/build_api_reference.py --check
npm run build
PLAYWRIGHT_CHANNEL=chrome npx playwright test tests/browser/api.spec.ts
```

The generator requires only the standard library and never imports optional package dependencies. It checks top-level export coverage, public members of documented classes, parameter documentation, and related links. CI rejects a stale manifest. Verify changed examples in an installed Python environment; the browser checks cover search, direct links, copy controls, mobile navigation, and theme persistence. Use relative links so the documentation also works under the `/GRN-Atlas/` Pages path. Publishing remains a separate manual step.

For changes to the equations, integrator or numerical classification, compare against an independent reference. In a Python 3.12 virtual environment, run

```sh
python -m pip install numpy==2.2.6 scipy==1.15.3
python research/validation/check.py
```

For changes to the AC–DC model, also run `python research/acdc/validate.py --refine` and `python research/acdc/zoo.py`. The [AC–DC guide](docs/acdc.md) gives the signal grids, dwell times, reference values and source checks. Regenerate fixtures only when their provenance or numerical method changes, and explain the difference.

## Describe the evidence

Include the smallest reproducible example with a change or bug report. Record the circuit, parameter values, initial conditions, input protocol, solver tolerances, sampling interval and seed where relevant. Report the expected and observed outcomes, with a numerical tolerance for comparisons. For a change in classification, include an ambiguous case as well as a resolved case.

Identify the source and reuse terms of new data. Avoid including private experiment files in an issue or pull request. [Publication](docs/publishing.md) is a separate manual step.
