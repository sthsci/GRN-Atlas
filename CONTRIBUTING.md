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

For changes to the equations, integrator or numerical classification, compare against an independent reference. In a Python 3.12 virtual environment, run

```sh
python -m pip install numpy==2.2.6 scipy==1.15.3
python research/validation/check.py
```

For changes to the AC–DC model, also run `python research/acdc/validate.py --refine` and `python research/acdc/zoo.py`. The [AC–DC guide](docs/acdc.md) gives the signal grids, dwell times, reference values and source checks. Regenerate fixtures only when their provenance or numerical method changes, and explain the difference.

## Describe the evidence

Include the smallest reproducible example with a change or bug report. Record the circuit, parameter values, initial conditions, input protocol, solver tolerances, sampling interval and seed where relevant. Report the expected and observed outcomes, with a numerical tolerance for comparisons. For a change in classification, include an ambiguous case as well as a resolved case.

Identify the source and reuse terms of new data. Avoid including private experiment files in an issue or pull request. [Publication](docs/publishing.md) is a separate manual step.
