# GRN Atlas | Python package and interactive simulator

**Implementation brief for Codex · 30 December 2026**

**Project** [sthsci/GRN-Atlas](https://github.com/sthsci/GRN-Atlas) · **Reviewed revision** `36acc005d93bc18fe6e8ffc5035fa3ed9970ded0`

**Proposed import** `import grnatlas as ga` · **First delivery** Forward simulation · **Later research programme** Inverse problems

## Start here

Give Codex this entire file in the existing GRN-Atlas checkout. All paths below are relative to its root. All Python interfaces below are proposed contracts, with the exception of the existing research scripts. The package name is a working choice. Check distribution-name availability and ownership before any release.

### Copy into Codex

> Implement the forward simulator described in the attached GRN Atlas plan in this checkout. Review the current tree and local instructions, preserve unrelated edits and keep the existing static site working. Start at the first incomplete milestone. Build the package under `python/`, run real tests and deliver an installed-wheel example before touching the editor. Work through F0–F8 in dependency order. Give the drawing-to-Python workflow priority immediately after numerical parity. Use the acceptance cases and deliverables in this plan. Keep each change independently reviewable. Carry on through passing milestones without asking for routine approvals.
>
> Reuse the current web editor and preserve independent scientific reference calculations. Preserve old experiments, URLs, the 29 AC–DC examples, the dual variant and real 3D interaction. Share the editor and file contract across the website and notebook. Avoid a server dependency for the public site. Treat unsupported model combinations explicitly. Do not infer binding parameters, molecule counts or stochastic mechanisms from a diagram.
>
> Keep this work local. Do not publish packages, push to GitHub, deploy Pages, alter visibility, replace reference data or commit generated experiments. The inverse section is a future design brief. Provide the forward interfaces it will need and stop short of fitting or optimisation. At each milestone record changed files, a runnable example, test commands and outcomes, unresolved limitations and the next task. If blocked on one optional dependency, continue independent work and clearly report any gates that remain unverified. Never mark a placeholder or a skipped test as complete.

For a single focused Codex session, append **“Complete F0 and F1 only, including the clean-wheel smoke test. Leave a short resumption note for F2.”** For the next session, point Codex to the same plan and the last completed gate.

**Reading guide**

- Sections 1–4 cover the user experience, existing code, milestones and Python API.
- Sections 5–8 specify the first usable package and the notebook editor.
- Sections 9–12 cover coupled networks, promoter models, dynamics, stochastic simulation and SBML.
- Section 13 defines the numerical tests, CI jobs and installation checks for each stage.
- Sections 14–16 cover future inference, technical sources and the completion report.

## 1. Product goal

A researcher draws a network once. They can inspect its equations, tune it, simulate it, compare the outcomes and recover the exact Python needed to reproduce the experiment. A modeller can do the same work from a script without opening a browser. The website remains usable without installing Python.

The central scientific question is **which behaviours survive a change in regulatory assumptions when the circuit wiring is held fixed?** Give users a way to ask this with a toggle, a repressilator, a coupled circuit or their own network.

| User | First useful action | What they can take away |
|---|---|---|
| Student on the website | Open a toggle, move its starting point and change a repression threshold | Editable experiment, figure, Python script |
| Researcher in Jupyter | Run one prepared cell, draw a circuit, select a promoter and press Run | Python experiment object, full numerical results, reusable notebook |
| Python user | Build or load a network, run an ensemble, inspect model assumptions | Arrays, summaries, plots and a reproducible run record |
| Systems biologist | Export an eligible model and simulate it independently | Validated SBML with an explicit description of what was preserved |
| Computational researcher | Sample parameters and evaluate many circuits without rendering | Batch records, failure reasons and features suitable for later inference |

### The first complete demonstration

1. Open a prepared notebook with a blank editor. Add X and Y, draw both inhibitory edges and set both production rates to 10, decay rates to 1, thresholds to 1 and Hill exponents to 2. Set both basal rates to zero.
2. Start at (10, 0), press **Run**, and inspect the equations, two time traces and a phase portrait. Swap the initial values. Both runs stay visible on common axes.
3. Choose **Find equilibria**. Show the two stable equilibria and the saddle. Starting exactly at (2, 2) must not turn the saddle into a stable state.
4. Select **Show Python**. The visible script reconstructs the circuit, settings and chosen starts. Export the script and experiment. Restart the kernel and run the script without the original widget.
5. Open the saved experiment on the site. Confirm the edges, rate values, coordinates and trajectories. Export the same model to SBML from Python. Compare its trace with a second engine.
6. Extend the example by changing just one promoter or adding an upstream module. Record the new assumptions. Keep the first experiment unchanged so both outcomes can be compared.

Add the Find equilibria action when the numerical analysis in F5 is available. The first interactive gate is drawing, running, overlaying, exporting and replaying. Complete the remaining steps as their supporting milestones land. A no-code starter notebook must include prewritten cells, short labels and an export button. Nobody should have to learn Python syntax to draw or run the example.

## 2. What already works

| Existing files | Reuse and protect |
|---|---|
| `src/types.ts`, `src/io.ts`, `src/presets.ts` | Experiment fields, export and import, multi-start replay, named examples, sampling defaults |
| `src/engine.ts`, `src/numerical/rk45.ts`, `src/numerical/features.ts`, `src/numerical/stability.ts` | Hill laws, input timing, numerical diagnostics, stability and classification conventions |
| `src/acdc.ts`, `src/acdc/parameters.json`, `short.json` and `reference.json` in that folder | Fixed promoter models, all 29 one-inducer examples, one dual example and independently computed checks |
| `src/Graph.tsx`, `src/Editor.tsx`, `src/main.tsx`, `src/ui.tsx`, `src/style.css` | SVG graph, existing edge form, controls, undo/redo, selection, typography and visual identity |
| `src/simulation.worker.ts`, `src/explore/`, `src/compare/`, `src/diagram/` | Browser workers, sample designs, reversal, single-edge edits, parameter maps and selectable runs |
| `src/portrait/`, `src/Plots.tsx` | Actual 3D rotation, picking, camera persistence, shared scales and time scrubber, plus 2D plots |
| `research/validation/`, `research/acdc/`, `tests/`, `docs/` | Independent numerical checks, exact fixture provenance, browser tests and methodological caveats |
| `.github/workflows/checks.yml`, `pages.yml` | Existing checks and deliberately separate manual publication |

**Baseline checked on the reviewed revision.** All 74 Vitest tests in 10 files passed. The independent Python validation passed seven time-course cases and four eigenvalue checks. Recomputing the 30 short LSODA endpoints gave a maximum absolute difference of zero from the stored data in the local Python 3.12.7, NumPy 1.26.4, SciPy 1.14.1 environment. CI uses different pinned scientific versions. Use numerical tolerances across environments. These results apply to the existing site and reference scripts only.

The current browser supports flexible Hill wiring with a single network-wide logic setting. The AC–DC circuits have fixed wiring and dedicated occupancy equations. There is no general promoter designer or installable Python package in this baseline. Retain the independent SciPy scripts as independent checks. Importing the new package into those reference calculations would make the comparison circular.

## 3. Architecture and build order

Separate what is connected, how each promoter regulates expression, which mathematical process evolves it, and how that process is solved. A graph with two inhibitory edges says nothing about whether both repressors can bind simultaneously. Ask for that information where it matters.

| Layer | Owns | Deliberately excluded |
|---|---|---|
| Network | Stable node IDs, names, signed edges, inputs, named modules and links | Solver settings and random numbers |
| Regulation | Per-target promoter law, binding states, production, decay and units | Graph coordinates |
| Compiled model | Ordered state and parameter tables, evaluable laws, equations, supported operations, optional reaction channels | UI state or file access |
| Experiment | Frozen model, initial states, input protocols, process, controls, seeds and observables | Mutable widgets and cached conclusions |
| Result | Typed samples, event records, actual solver, diagnostics and provenance | Automatic changes to the source model |
| Study | Repeated experiments, sampled designs, comparisons, estimates and unresolved counts | Assumed posterior distributions |

The Python core runs in a normal interpreter. The notebook uses that core through the live kernel. The static website keeps its TypeScript engine and workers. Share the validated **experiment definition**, exact examples and conformance tests. Keep the numerical implementations independent where they already exist. A notebook can run an option supported only by Python. A browser opening such an experiment must explain the limitation and offer a Python export.

| Stage | Deliverable | Requires | Completion gate |
|---|---|---|---|
| F0 | Package skeleton and compatibility fixtures | Current checkout | Installed distribution imports outside the repo |
| F1 | Hill and legacy AC–DC ODEs, all seven inputs, JSON | F0 | Browser and independent reference cases pass |
| F2 | Graph rendering, readable Python and website export | F1 | Exported code runs in a fresh interpreter |
| F3 | Shared visual editor in a real Jupyter notebook | F2 | Draw, run, edit, export and replay without editing code |
| F4 | General promoter laws, module composition and v2 | F1, F2 | Coupled and flattened models agree, legacy AC–DC reproduced |
| F5 | Dynamics, parameter studies and model comparisons | F1, F3, F4 | Toggle, oscillation, sweep and uncertainty gates pass |
| F6 | Discrete reactions, stochastic diffusion and ensembles | F1, F4 | Analytical distribution and convergence tests pass |
| F7 | SBML exchange and independent replay | F1, F4 | External engine agrees, unsupported cases fail clearly |
| F8 | Integrated docs, reproducibility, CI and release candidate | F0–F7 | Fresh installation and full user journeys pass |

A second contributor can start constant-input SBML or deterministic analysis after F1. Merge against the same model contract. First deliver F0–F3 as a usable package even while advanced work is ongoing.

## 4. Target Python experience

The following snippets specify behaviour for the future package. Turn each supported snippet into an executable documentation test. Prefer one obvious method for each task. The beginner path uses a preset. Advanced callers can inspect every inferred default.

### Run a preset and see its trajectory

```python
import grnatlas as ga

exp = ga.preset("repressilator")
result = exp.run()
result.plot.timeseries()
```

### Build and tune an arbitrary network

```python
import grnatlas as ga

net = ga.Network("Toggle switch")
net.gene("X", rate=10, basal=0, decay=1, initial=10)
net.gene("Y", rate=10, basal=0, decay=1, initial=0)
net.repress("X", "Y", k=1, n=2)
net.repress("Y", "X", k=1, n=2)

model = net.compile(model="hill", logic="and")
exp = ga.Experiment(model, duration=60, dt=0.05, seed=42)
result = exp.run()
net.plot()
result.plot.phase("X", "Y")
print(model.equations())
print(result.series("X")[-1])

other = exp.with_initial({"X": 0, "Y": 10})
comparison = ga.compare(exp, other)
exp.save("toggle.json")
```

Support explicit IDs and display names for imported projects. A single string in this example supplies both. Avoid implicitly creating a gene when a user mistypes an endpoint. Make `net.input("S")` explicit for signals. Preserve names, ID case and state order in round trips. Parameter updates return new frozen experiments. An edit to the original builder must never change a previous result.

### A notebook with no code to write

```python
import grnatlas as ga

editor = ga.editor(ga.preset("blank"))
editor
```

After drawing and clicking **Run**, an optional second cell exposes the same objects to anyone who wants to script further work.

```python
exp = editor.experiment
result = editor.result
print(editor.to_python())
```

Expose **Save experiment**, **Show Python**, **Download script**, **Download notebook** and **Export results** in the widget. An exported notebook must contain a replayable model even if the original widget no longer exists.

### Read an existing web experiment

```python
import grnatlas as ga

exp = ga.load("experiment.json")
result = exp.run()
result.to_csv("trajectories.csv")
exp.save("replay.json", schema="grn-atlas/1")
```

`ga.load` accepts paths. `ga.Experiment.from_json` takes JSON text. Use explicit constructors for dictionaries. Avoid guessing whether text is a path. Keep file writes opt-in.

### Result contract

- A single `Result` exposes `time[T]`, `values[T,D]`, `inputs[T,U]`, ordered IDs, units, a state lookup, metadata, warnings and status. Here T is sample count, D is state dimension and U is input count. Hidden promoter states must have distinct IDs and labels.
- Return an `Ensemble` for multiple starts or replicas. Provide explicit run records with `start_index`, `replicate_index` and run ID. Provide stacked arrays only on aligned grids, with axes `[run,time,state]`. Preserve integer counts independently of normalised expression.
- Expose raw event times and post-event states for jump processes when requested. Separate event lists from regularly sampled traces. Provide CSV and NumPy access without requiring a dataframe library.
- Record package version, schema, canonical experiment, actual algorithm, tolerances or stochastic step, seed lineage, requested and realised time grid, model assumptions and failure reason. Record the original solver label separately on import.
- Keep full-resolution data in Python. Thin only what the widget renders. Never compute a statistic from a downsampled display. Distinguish an invalid model, an integration failure, cancellation and an inconclusive scientific classification.

## 5. F0 | Establish the package and shared contract

**Work in the same repository.** Keep the Node application at the root and give Python its own build directory. All paths in this plan describe proposed or existing project files. Add modules as their features arrive. Avoid an empty hierarchy of future adapters.

| Path | Responsibility |
|---|---|
| `python/pyproject.toml`, `python/README.md`, `python/src/grnatlas/__init__.py` | Build configuration, concise public API and installation instructions |
| `python/src/grnatlas/network.py`, `model.py`, `experiment.py`, `result.py` | Mutable builder, frozen model, run specification and output |
| `python/src/grnatlas/regulation/`, `solvers/`, `analysis/` | Pure functions for mathematical behaviour |
| `python/src/grnatlas/io/`, `plotting/`, `notebook/` | Versioned formats, code generation, graphics and optional widget bridge |
| `python/tests/`, `python/examples/` | Tests and small, cleared, executable tutorials |
| `schemas/`, `fixtures/` | Versioned JSON schemas, deliberately small shared examples, invalid cases and expected values |
| `src/editor/`, `src/widget/`, `vite.widget.config.ts` | Reusable editor, widget entry point and independent ES module build |
| `docs/python/` | User guides, numerical assumptions, compatibility table and migration notes |

### Tasks

- [ ] Check `git status --short --branch` and `git rev-parse HEAD`. Review `CONTRIBUTING.md`, `LICENSE`, `CITATION.cff`, `docs/numerics.md` and `docs/acdc.md`. Reconcile any changes since this brief. Do not reset the working tree.
- [ ] Use a standard `src` layout, a PEP 517 build backend such as Hatchling, a `py.typed` marker and a single package version in metadata. Use Python 3.12 as the reference environment. Test 3.11–3.13 before claiming support. Test newer versions as optional wheels allow. The website and file format have independent version numbers.
- [ ] Keep NumPy and SciPy as the numerical base. Use standard-library dataclasses and explicit validation or one justified validation dependency. Add optional extras `plot` for Matplotlib, `notebook` for anywidget, traitlets, nbformat and plotting, `sbml` for python-libsbml and `dev` for testing and builds. Document a JupyterLab installation alongside the notebook extra. Keep RoadRunner in an independent test environment when dependencies conflict.
- [ ] Produce wheel and source distribution with the licence, citations and required data. For AC–DC parameters, retain one authoritative file. One option is to move it with provenance into Python package data and change the TypeScript JSON import and research paths together, preserving independent calculations. A lower-risk first step is a deterministic build-time copy from `src/acdc/parameters.json` with equality checks for the source, installed wheel and rebuilt source archive. Never make installed code reach back into a Git checkout.
- [ ] Generate small test fixtures from actual browser exports using the current serializer and planned negative cases. Test both runtimes against them. Exclude local experiments, generated trajectories, wheels, caches, HTML reports and environment folders from version control. Keep Python build products away from public `dist/`.
- [ ] Document namespace and distribution-name checks. Do not install a similarly named public package as a proxy for the checkout. Test the exact wheel path in a clean environment.

### Compatibility rules for `grn-atlas/1`

1. Decode full experiments, untagged legacy experiment objects and bare network exports accepted by `parseExperiment`. Use `experiment(net)` defaults for a bare network. Require an explicit schema for new formats. Give field-specific errors for unknown versions, invalid references, duplicate edges, unsafe numbers and malformed schedules.
2. Match `src/io.ts` on the v1 boundary. Gene IDs and labels have different restrictions. Preserve the reserved input `S`, valid self-regulation, distinct source–target pairs, accepted ranges, layout in the 300 × 260 view box, up to 32 genes, 1,056 edges, positive thresholds and exponents, and at most 100,000 output intervals on import. Python-native models may be larger. Explain why a large model cannot be saved as v1.
3. Retain `net`, `signal`, `settings` and `seed`. Understand `version`, `solver`, optional `starts` and the exported `analysis` block. Treat cached analysis as historical, recompute features on a new run and drop stale caches after edits. Keep study reports distinct from experiments.
4. Preserve all 1–24 validated explicit browser starts. The current app validates them in `src/io.ts` and restores their count separately in `src/main.tsx`. A share link stores `count`. The first run uses the specified initial values, while its random draws still advance the generator.
5. Reproduce the v1 generator precisely. Begin with the seed modulo $2^{32}$. For each gene in each run advance $s=(1664525s+1013904223)\bmod 2^{32}$. After the first run, scale $s/2^{32}$ by $(\mathrm{rate}+\mathrm{basal})/\max(0.01,\mathrm{decay})$ for Hill genes or by one for AC–DC. Do not substitute the Explore sampler or the stochastic process generator. For the default toggle and seed 42, the second state is `[5.772811982315034, 2.22554265987128]`.
6. On export, prefer v1 when exactly representable. A v1 file describes how the browser will replay the deterministic experiment. Store Python execution diagnostics with the result. Refuse to discard additional inputs, arbitrary starts, stochastic settings, custom kinetics or modules silently. Use v2 for new capabilities and provide a precise compatibility report. Changing only a graph position should leave numerical results unchanged.
7. Keep the blank preset loadable and editable. Disable Run on a blank network with an actionable message. Test missing inputs, conflicting data, negative levels, unknown versions, malformed AC–DC parameter tables, and names crossing the ID/display-name boundary.

**Pass when** all 11 preset entries, including the blank state, survive both JSON directions. An old link and a saved browser experiment still load. The installed distribution imports with no browser, Node, widget, display server or project data directory.

## 6. F1 | Forward simulation for existing models

### Implement one deterministic path first

- [ ] Provide `Network.gene`, `input`, `activate`, `repress`, `compile`, `ga.preset`, `ga.load`, `Experiment.run`, `with_initial`, parameter replacement by stable path and JSON save. Return errors with both field and offending value. Support arbitrary valid signed graphs, including feedback and disconnected nodes.
- [ ] Compile incoming edges to ordered indices once. Keep pure evaluators for production, loss and the right-hand side. Separate production and loss now so later reaction channels have enough information. Derive displayed formulas from the same validated model objects. No executable formulas in imported data.
- [ ] For each gene use $\dot x_i=b_i+\alpha_iF_i-\delta_i x_i$. For an activator use $z^n/(K^n+z^n)$ and for a repressor $K^n/(K^n+z^n)$. Prevent overflow using the ratio that is at most one. Handle zero and fractional exponents. Reproduce AND as the product, OR as one minus the product of complements, and mean as the arithmetic mean. With zero incoming edges, $F_i=1$ for every rule.
- [ ] Reproduce `acdc` and `dual` from `src/acdc.ts` exactly. Use base-10 parameter transforms once and validate finite positive results. The displayed edges and ordinary gene rates are descriptive in these presets. The dual variant applies the same input to both X and Y. It has one external signal.
- [ ] Use SciPy `solve_ivp` with RK45 as the default, DOP853 as a high-accuracy option, and Radau or BDF for stiff models. Record which was used. Keep `dt` as the sampling interval, `max_step` as an internal bound and `atol` and `rtol` as error controls. Map `maxStep` at the compatibility boundary.
- [ ] Implement constant, step, pulse, periodic pulse, increasing, decreasing and piecewise protocols. Restart integration across each discontinuity. On a step ending at a jump use the old value for the dynamics and report the new input at the jump. Evaluate continuous ramps at the solver's internal times. Include time zero and the exact final time once, even for a short last interval.
- [ ] Bound requested samples and work. Check solver success, finite states, valid domain and resource limits before reporting success. Preserve the documented handling of tiny round-off errors. Reject material negative values or retry with a documented policy. Never hide an unstable run by clipping the returned trajectory.
- [ ] For results save CSV with run, time, signals and ordered genes. Retain the browser's reserved-name escaping for v1. Supply `model.equations(format="latex")` and a plain-text option.

**Pass when** deterministic checks D1–D7 in section 13 pass, the basic example runs from a fresh installed wheel, JSON reloads on the existing site, and the Python package can run without the JavaScript source. Do not require different integrators to take identical internal steps.

## 7. F2 | Topology visualisation and Python export

### Static and interactive views

Preserve the current hand-drawn visual identity. Pair colour with shape. Activation ends with an arrowhead and repression with a bar. Show the direction of reciprocal edges, self-loops and an external signal without ambiguity. Retain manual coordinates. Offer repeatable circular and layered layouts, a reset action and an optional seeded force layout. Prevent label overlap on small examples. For large networks support pan, zoom, selection and locating a node by name.

- [ ] Give `net.plot()` and `result.plot.timeseries()` normal Matplotlib axes. Accept user axes and avoid changing global plotting settings. Return objects that can be edited and saved to SVG, PNG and PDF. Match gene colours across topology, trajectory and phase plots. Provide labels, unit metadata and optional monochrome styling.
- [ ] Add `result.plot.phase("X", "Y")` and `result.plot.phase3d("X", "Y", "Z")`. Check distinct axes and missing observables. The widget needs orbit, zoom, point inspection, time scrubbing and reset, with the existing Three.js implementation as the reference. Mark a static export as a projection. Keep visual subsampling independent of the numerical data.
- [ ] Separate layout changes from model edits in application state. Dragging a node must never resample the model, alter its seed or change a result.

### Generate readable, safe Python

Use the validated snapshot as input to deterministic code generation. Offer a readable builder script for ordinary circuits and an exact replay script for every supported model. Prefer the readable view where lossless. Preserve all non-default settings, layout, ordering, parameter transformations, inputs, starts, solver selection and stochastic settings. A preset name alone is insufficient once the user has made edits.

1. Start with a self-contained replay script using `ga.Experiment.from_json(...)` with a safely escaped JSON string, then `exp.run()`. The static site can construct it entirely client-side. Add `Export → Python script` next to Experiment JSON. Include the expected package version and dependencies in a short header. Use a standard quoted string literal with correct escaping, including quotes, backslashes, newlines and Unicode. Never insert labels as Python identifiers.
2. In Python add `exp.to_python(style="builder")` and `style="replay"`. Emit public API calls with typed literals. For complex model features without a readable emitter, show “Exact replay” and generate the full snapshot. Explain what the fallback contains. The Python and site emitters must pass the same semantic tests. Include a script entry point that returns the experiment and result for clean replay tests. When a user runs the script directly, display the requested outputs or print a concise numerical summary.
3. Show generated code as read-only text with **Copy** and **Download**. Generate a clean, versioned notebook with nbformat. Include a model cell, run cell, plots and provenance. Keep outputs empty. A replay notebook must work after a kernel restart without any widget state.
4. Never execute user-provided strings to parse models. Never inject a cell into a live kernel or automatically execute generated source. Test code produced from controlled fixtures in isolated subprocesses and test kernels. Users deliberately choose whether to run their download.
5. Reconstructing the experiment from generated code must preserve its scientific fields and layout. Compare deterministic traces to a tolerance. Compare seeded stochastic replay in a pinned runtime. Exercise an edited preset, multiple starts, a name like `a-b` as an ID, a model title containing quotes and an invalid payload.

**Pass when** a Playwright test downloads a script from the built website, a clean interpreter runs it with the wheel installed, and the resulting experiment and sampled states agree with the intended model. The browser remains a static application. Confirm that no site or notebook export references the developer's home directory.

## 8. F3 | One editor for the website and Jupyter

### Interaction design

Use a ready-to-run starter notebook with a single editor cell. Give it **Draw**, **Parameters**, **Run** and **Export** controls. On a wide cell place the graph beside the selected item and the plots below. In a narrow cell stack sections and collapse advanced fields. Keep Run visible, show the current units, and provide numerical entry alongside sliders. Retain undo/redo, duplicate, reset, a blank network and examples.

- **Draw.** Click or tap to add a gene. Drag a node to move it. Drag from a distinct connector handle to link two nodes. Offer the signed interaction form as a keyboard-accessible alternative. Include renaming, delete with undo, sign changes, self-loops, input creation and module grouping.
- **Inspect.** Selecting a gene highlights its incoming edges and corresponding equation. Selecting an edge shows its parameters and a live dose–response curve. Where other inputs matter, show their held values. Changing a model family opens a short review of required assumptions and missing values.
- **Run.** A small deterministic preview may refresh after a debounce. Large studies and random ensembles require an explicit action. Show progress, cancellation, the seed, run status and whether the visible result belongs to a previous edit. A redraw must not reroll a stochastic path.
- **Explore.** Pin a result and compare with a changed circuit. Reuse the real 3D view for three observed coordinates, with a legible fallback and a static export. A parameter-map selection should restore the precise experiment, including incoming state for a reversal.
- **Export.** Offer the editable experiment, generated Python, reproducible notebook, CSV and figures. Enable SBML for valid profiles once F7 lands. Explain any disabled action in plain language.

### Engineering tasks

- [ ] Extract a controlled `CircuitEditor` and pure edit operations from `src/Editor.tsx`, `src/Graph.tsx` and `src/main.tsx`. Keep navigation, local storage, hash decoding, document-level shortcuts and Pages-specific downloads in the web host. Preserve the existing form and test it before adding drag-to-connect.
- [ ] Package the same React components using anywidget and a separate Vite library build. Export the front-end module in ESM form. Include the entry, styles, local fonts and required licences in the wheel and source archive. Keep the main website build unchanged. Avoid external CDNs, assumptions about public asset paths or a running Vite server.
- [ ] Use scoped styles, stable per-view IDs and local keyboard listeners. Release React roots, subscriptions, WebGL resources and jobs on unmount. Test two widgets in one notebook. Do not give a notebook cell global page shortcuts or a full-window minimum height.
- [ ] Send validated snapshots through the widget communication channel. During a drag update the local preview, then commit on release. Each request contains `action`, `request_id`, `base_revision` and `snapshot`. The kernel revalidates it, commits a new revision atomically and returns the accepted snapshot or a field-specific error. Reject stale edits with a visible reload/retry choice.
- [ ] Run from the acknowledged snapshot. Tie every run, progress update and result to its revision and request ID. An older job finishing late cannot overwrite a newer display. Keep full data in `editor.result` and synchronise only summaries and display samples. A stale result must be marked or invalidated before reuse.
- [ ] Store the last validated snapshot in `editor.experiment`. Support Python-to-widget replacement and `editor.to_python()`. Show a disconnect message when the kernel is gone. Make saved JSON and code authoritative for restart. Provide a static plot and script if no widget renderer is available.
- [ ] Test the installed wheel with nbclient for kernel execution and Playwright against a real local JupyterLab session for interactions. Keep the server local and authenticated. Use temporary notebooks and clean up the test server. Test Chrome, keyboard navigation, a narrow cell, two widget instances, rapid edits, a late result, disconnect and restart. Confirm that no asset requires external network access.

**Pass when** a prepared notebook can run the drawing, overlay, export and replay parts of the section 1 demonstration without a user editing a cell. Record a browser test that reads the resulting Python object in a following cell, saves it, restarts and reconstructs it. A static screenshot or a successful widget import alone does not meet this gate.

## 9. F4 | General promoter models and coupled networks

### Per-gene regulation and a versioned experiment

Implement `grn-atlas/2` when the first new capability requires it. Keep the v1 reader and writer as tested adapters. Define JSON Schema plus semantic validation, generate or maintain typed bindings, and use the same positive and negative fixtures in TypeScript and Python. Decouple stable IDs from labels and coordinates.

| v2 record | Required content |
|---|---|
| `network` | Ordered nodes, signed edges, inputs, module instances, ports, source-to-flat ID map |
| `regulation` | Target ID, tagged law type, regulator references, typed parameters, units, optional promoter states or explicit reactions |
| `protocols` | One validated schedule per independent input, initial levels and discontinuity policy |
| `experiment` | Initial states, duration, observation grid, selected outputs, units, seed and start-generation method |
| `process` and `solver` | Deterministic, jump or diffusion model, count scales, channels, replicate count, method and controls |
| `layout` | Positions, grouping, colours, view defaults and any manual adjustments |
| `provenance` | Version, source preset and edits, assumptions and parameter conversion record |

Use explicit promotion from v1 with no loss in the computed right-hand side. Provide `exp.compatibility(target=...)` for browser, Python, v1 and SBML. Preserve unknown optional metadata. Reject unknown required mechanisms. A newer editor should retain a complete unsupported snapshot safely for download. Never let a fallback turn a stochastic run into a deterministic run without an explicit user action.

### Regulatory laws

1. **Hill and shifted Hill.** Support per-target AND, OR and mean. Expose separate shifted Hill response $H(z)=1+(\lambda-1)z^n/(K^n+z^n)$ with defined basal scaling. A fold change can exceed one. Do not treat this as a probability or feed it into a probability-based OR without a normalisation rule.
2. **Equilibrium promoter occupancy.** Each target has allowed configurations, regulator multiplicities, positive association factors, optional interaction factors, exclusions and an activity in $[0,1]$ per state. With dimensionless weights $w_s$ and activity $a_s$, use $\Phi=\sum_s a_s w_s/\sum_s w_s$. In plain language, average the activity of all permitted binding configurations according to how often they occur at equilibrium. Choosing activity 1 for polymerase-bound states and 0 elsewhere gives the AC–DC convention.
3. **Explicit kinetics.** Allow finite binding and unbinding rates, promoter transitions and production from a specified state. Each reaction defines its stoichiometric change and rate convention. Release with F6, including promoter-conservation tests. A binding affinity alone cannot determine the switching timescale.
4. **Extensions after the core.** A logistic rule can use $\sigma(b+\sum_j w_j x_j)$. Boolean rules require their own domain, update scheme and time semantics. Keep them outside the initial ODE/SDE/SSA release. Provide a model extension interface with validation, evaluation, equation display, parameter schema and capability flags. Python callables can be local-only. Serialized models should contain data and registered identifiers only.

The promoter editor should begin with named recipes for independent sites, mutually exclusive regulators, cooperative pairs and polymerase recruitment. Show the allowed states, their weights and the resulting equation. Require the user to specify multiplicities, affinities, exclusions and interactions. A signed graph is insufficient to recover them. Where a declared sign conflicts with the mechanism, warn and plot the response over the specified input range.

Evaluate weights safely with log sums and explicit treatment of zero concentration, zero occupancy and forbidden states. Include at least one allowed state of nonzero weight for every permitted input. Count identical-site degeneracies exactly once. Prefer analytical factorisation for independent sites. Estimate the number of states before enumeration. Show the estimate and fail early on a configured budget, offering a factorised representation. Never silently truncate states.

**Required analytic example.** Two activators have dimensionless inputs $u=A/K_A$ and $v=B/K_B$. Only the doubly bound promoter is active. With weights $1,u,v,\omega uv$, the activity is

$$
\Phi=\frac{\omega uv}{1+u+v+\omega uv}.
$$

At $\omega=1$ this equals the product of two Hill activators with exponent one. At $u=v=1$ it changes from $1/4$ to $3/4$ as $\omega$ goes from 1 to 9. Keep the same graph for both. The editor should explain that the binding interaction has changed. Test competition by excluding the joint state. Check for zero activity if that was the sole active state.

**Generalisation gate.** Encode the published one- and two-inducer occupancy rules using the general representation, including the three independent repressor sites per relevant input, exclusion with polymerase, and signal-dependent recruitment. Test equivalence to the dedicated functions at many states and all 30 endpoints. Keep the specific functions as reference checks until parity is demonstrated. Preserve the original fixed presets and provide **Duplicate as editable model** for experimentation.

### Coupling networks

Support composition of finite modules through named input and output ports. Begin with direct regulation and replacement of an existing external input by a live state from another module.

```python
import grnatlas as ga

clock = ga.preset("repressilator").network
receiver = ga.Network("Receiver")
receiver.input("drive")
receiver.gene("R", rate=4, basal=0, decay=1, initial=0)
receiver.activate("drive", "R", k=1, n=2)

system = ga.Network("Driven receiver")
system.add_module("clock", clock)
system.add_module("receiver", receiver)
system.connect("clock.x", "receiver.drive")
model = system.compile(model="hill")
result = ga.Experiment(model, duration=60, dt=0.05).run()
```

Here `clock.x` uses the existing lowercase preset ID. `receiver.drive` is an input. The source replaces the external signal at that port and the receiver's existing transfer function operates once. Separately allow a direct signed edge between two module gene IDs with its own parameters.

- [ ] Use stable namespaced IDs internally. Allow the same module twice with independent parameter values. Retain the flattened mapping for plots, parameter paths, equations and export. Preserve each target's own law when composing mixed families.
- [ ] Check signal units, orientation, missing ports, duplicate bindings, multiple drivers, time conventions and unintended algebraic cycles. Require an explicit combination or conversion for conflicting inputs. Keep an unconnected input's protocol visible. Reject a simultaneous external schedule and connected source unless disambiguated.
- [ ] Connect feedback through dynamical variables in one joint state vector. Evaluate all rates against the same state at each solver evaluation. Simulating one module to completion before another changes feedback dynamics.
- [ ] Test an upstream driver, a reciprocal two-module feedback loop, identical local gene names, an unlinked pair and unsupported instantaneous algebraic loops. Compare trajectories with hand-flattened reference equations. Validate that changing display names does not break connections.

**Pass when** both the standalone and coupled examples work from Python and the notebook, survive JSON and code export, and produce equations with unambiguous node identities. The website must support the new deterministic laws it advertises and explicitly report any Python-only capabilities.

## 10. F5 | Dynamical analysis and model comparison

### Questions the interface should answer

| Question | Analysis and evidence |
|---|---|
| Where does the trajectory go? | Late mean, variance, extrema, amplitude, period, settling time, derivative residual and an explanatory label |
| Can the same circuit end elsewhere? | Multiple initial conditions, deduplicated equilibria, local stability, empirical basin maps and uncertain cases |
| Which parameters matter? | One- and two-dimensional scans, finite-difference sensitivities with step refinement, matched perturbations and single-edge edits |
| Does signal history matter? | Up/down holds, direction-specific starting states, matched signal comparisons, dwell-time refinement |
| Are oscillations persistent? | Late peak intervals, amplitudes, repeatability across all states, duration and sampling refinement |
| What changes under a different promoter model? | Matched observables, conditions, calibrated dose–response curves, trajectory distances and behaviour retention |
| How variable are stochastic runs? | Ensemble quantiles, event distributions, switching times with censoring, threshold and persistence definitions, uncertainty |

### Tasks

- [ ] Add `ga.analyse(result)`, `model.equilibria(...)`, `ga.sweep(...)`, `ga.basins(...)` and `ga.compare(...)`. Return typed records independent of plotting. Offer a reusable subset of each record as a versioned feature vector.
- [ ] For continuous autonomous dynamics use multistart root finding with physical-domain and residual checks, deduplicate roots, evaluate a Jacobian and its spectrum. Use a one-sided derivative where necessary. Flag nonsmooth boundaries, marginal spectra and poorly conditioned roots. Record seeds and tolerances. State that a finite search may miss roots.
- [ ] Port the existing classification logic first. Use the second half of the time window, population variance, four complete late peak intervals, sufficient time resolution and full-state consistency. Preserve `equilibrium`, `damped`, `oscillatory` and `unresolved` plus reasons. Distinguish dynamics forced by varying inputs. Keep failed runs separate. Version changes to the classifier.
- [ ] Treat multistability as evidence across starts. Never infer its absence from one run. Keep candidate cycles, stable equilibria, unresolved starts and failures visible. Grouping criteria and denominators must travel with every map.
- [ ] Implement regular grids, uniform draws, Latin hypercube and Sobol designs. Store sampled values and the exact starts so Python and browser can replay a design even if random generators differ. Respect logarithmic parameter conventions. The web Explore sampler differs from the v1 experiment generator. Preserve that distinction.
- [ ] Reuse the pin interaction. Hover to inspect the sampled location, select to run the exact coordinates, and open the selected record without resampling. Mark unresolved cells and failed integrations separately using shape or hatching. Keep the real 3D scene's camera on updates.
- [ ] For signal reversal carry each endpoint forward, repeat the upper level for a full dwell and initialise the descending sweep from the last increasing endpoint. Report both absolute and relative gaps plus unsettled flags. Compare longer holds and finer grids. A sweep gap alone cannot identify a bifurcation.
- [ ] Retain the existing AC–DC continuation calculation as a specialised benchmark. For a later general continuation module require branch tracking through folds, eigenvalue checks, residuals and refinement. Label candidate folds and Hopf transitions cautiously. Global bifurcations require additional evidence.
- [ ] Use matched starts, input schedules, time units and observables for explicit mechanistic comparisons. Allow phase-sensitive RMS distance and phase-insensitive features. Report how many comparisons were eligible. Distinguish a perturbation distribution from a probability over natural circuits.

### Worked example for matching Hill and occupancy responses

Use the existing Z-to-X repression at a fixed signal. In the repository's units let $W=K_{XP}(1+c_{XPS}K_{XS}S)/(1+K_{XS}S)$ and $K=K_{XZ}$. The promoter response and its local Hill approximation are

$$
f(z)=\frac{W}{W+(1+Kz)^3},
\qquad
h(z)=\frac{A}{1+(z/K_H)^{n_{\mathrm{eff}}}}.
$$

Match the peak, half-maximum and slope against log input at the midpoint. With $a=(W+2)^{1/3}$ this gives

$$
A=\frac{W}{W+1},\qquad K_H=\frac{a-1}{K},\qquad
n_{\mathrm{eff}}=\frac{3a^2}{a^2+a+1}.
$$

| Existing preset at S = 0.1 | Peak A | Half-maximal input | Effective Hill exponent |
|---|---:|---:|---:|
| HHHH | 0.02815375 | 0.06388691 | 1.242825 |
| HHNoEntry | 0.99984152 | 0.00174798 | 2.838111 |

These values were calculated directly from `src/acdc/parameters.json` and checked by finite differences. Both promoters have three repressor sites. At this signal their response steepness differs substantially. This is why the editor should never copy the site count into the Hill exponent as a conversion rule.

Use this calculation as a regression test and teaching example. Compare the two curves away from the midpoint, including a held-out concentration range. Show the residual. Repeat at another signal to reveal the limits of a local fit. Keep the matching criterion and background values in the saved comparison. For multi-input promoters fit or compare a response surface. Local agreement cannot guarantee equal network dynamics.

## 11. F6 | Discrete reaction simulation and stochastic differential equations

### Make the process a separate choice

| Process | State | Initial implementation | Required user information |
|---|---|---|---|
| ODE | Continuous expression | Adaptive SciPy integration | Regulation, rates, initial expression and inputs |
| Reduced jump process | Integer copy numbers | Gillespie direct SSA | Nonnegative birth and death rates, count scales, initial counts |
| Chemical Langevin equation | Continuous approximation of reaction noise | Itô Euler–Maruyama | Reaction channels, count scales, integration step and boundary policy |
| Explicit promoter kinetics | Promoter states, transcripts and/or proteins | Joint reaction network with SSA and deterministic mass-action counterpart where defined | Allowed transitions, binding/unbinding rates, copy numbers and rate conventions |

Expose the first three as distinct choices. “Stochastic” alone is ambiguous. Keep extrinsic environmental noise, additive noise and burst processes as separate extensions with documented assumptions. Do not add a generic noise slider that changes the model without naming the process.

```python
import grnatlas as ga

exp = ga.preset("toggle")
counts = {"x": 2000, "y": 200}
scale = {"x": 1000, "y": 1000}
jump = exp.with_process("ssa", scale=scale, initial_counts=counts)
diffusion = exp.with_process("cle", scale=scale, step=0.002)
events = jump.run(replicates=64, seed=71)
paths = diffusion.run(replicates=64, seed=71)
```

The illustrative scale maps the existing initial values (2, 0.2) to the requested counts. It is a modelling assumption. Do not present it as a measured property. The numerical step is an example to refine. Do not assume the two methods share random paths.

### Reduced stochastic model

For gene $i$ define $p_i=b_i+\alpha_i\Phi_i$, $x_i=N_i/\Omega_i$ and a positive count scale $\Omega_i$. Use separate reaction channels with changes $+1$ and $-1$ and propensities

$$
a_i^+=\Omega_i p_i(x,S),\qquad a_i^-=\delta_i N_i.
$$

This construction has the intended infinitesimal drift in expression units. It need not reproduce the mean trajectory of a nonlinear stochastic network. The scale can differ between genes, especially for the normalised AC–DC states. Expose it in the UI and save it. Resolve initial counts explicitly. Require integer counts, or an explicitly chosen conversion policy with the realised counts recorded. An externally imposed signal stays in its declared units.

The corresponding high-copy diffusion approximation for independent unit births and deaths is

$$
dx_i=(p_i-\delta_i x_i)\,dt
+\sqrt{\frac{p_i+\delta_i x_i}{\Omega_i}}\,dW_i.
$$

In plain language, production and loss can cancel on average while both contribute fluctuations. For shared reactions use the complete stoichiometric covariance. With $D=\mathrm{diag}(\Omega_i)$ and count-change matrix $V$, the diffusion factor is $D^{-1}V\mathrm{diag}(\sqrt{a})$. Use independent Wiener increments per reaction channel. Never take a square root of the net drift.

### Implementation order

1. Implement a validated channel table with integer changes and nonnegative finite propensities. Track the source assumption for each channel. Verify the drift against the ODE on a panel of states for the reduced model.
2. Implement the direct SSA for constant and piecewise-constant hazards between jumps. Draw the next event time and select a channel proportional to its propensity. If an external change arrives first, advance to the boundary, update the signal and draw again. A zero total propensity can last until a later pulse. A reporting time must never reset a waiting time or consume a random draw. Use right-continuous event sampling. Reject continuous ramps until an integrated-hazard or validated thinning method exists.
3. Implement the chemical Langevin method with a separate internal step and output grid. Split steps at input boundaries. Document the chosen sampling convention. Start with explicit failure on a negative trial state and report the component, time and recommended alternatives. If alternative boundary handling is added, make it opt-in and quantify its bias. Avoid silently deleting failed paths from ensemble summaries.
4. Implement explicit promoter state changes as a separate mechanism. Start with an unbound/bound two-state example and a reporter with distinct production rates. Validate conservation of promoter copies and dwell times. Require explicit transition rates and allowed reactions. State how repeated reactants, combinatorial factors, volume and free versus bound regulator counts are handled. A reduced Hill propensity does not encode promoter switching noise.
5. Give each run an independent stream derived from a root seed and stable identifiers for study point, start, replicate and process. Record the generator and versions. Ensure serial, parallel and resumed runs agree within a fixed environment. Keep signal design, initial-state sampling and process noise in separate streams.
6. Add streaming summaries, bounded memory, optional event retention, cancellation, progress and resumable batches. Choose a reference serial implementation before optimising. Profile before adding JIT or GPU dependencies. Keep a working CPU path suitable for a headless machine.
7. Show individual paths, ensemble median, clearly named quantile bands, count distributions and switching statistics. Distinguish a spread of simulated paths from uncertainty in an estimated average. Avoid labelling a noisy trajectory as a deterministic attractor. Report low-count warnings and every failure.

**Pass when** the stochastic gates in section 13 pass, the exported script reproduces the ensemble from recorded inputs, and changing only the output sampling of the direct SSA preserves its event sequence. For the diffusion solver demonstrate step refinement in the stated regime.

## 12. F7 | SBML support with a documented boundary

Use native JSON for complete editable experiments. Use [SBML Level 3 Version 2 Core](https://sbml.org/documents/specifications/level-3/version-2/core/) for mathematical exchange. Integrate [python-libsbml](https://sbml.org/software/libsbml/) as an optional dependency. A model can be mathematically valid SBML even when its original interactive topology is ambiguous.

### Profile 1 — deterministic, one start, constant input

- [ ] Add `exp.to_sbml(path)`, `exp.compatibility(target="sbml")`, `ga.inspect_sbml(path)` and `ga.load_sbml(path)` with different roles for inspection and editable import. Expose the tested profile and skipped metadata. Require selection of one initial state when there are several.
- [ ] Use a fixed unit-size compartment, one nonconstant species per gene and one RateRule per species, with explicit amount and time conventions. Encode dimensionless models consistently and validate the unit report. Keep the constant input and kinetic parameters addressable. Avoid a second reaction-driven derivative for a species already controlled by a rate rule.
- [ ] Generate collision-free SBML identifiers independently of labels. Test `a-b` and `a_b`. Retain a complete reversible map to original IDs, display labels and namespaces. Translate validated expression objects into mathematical syntax trees, preserving sign, grouping, stable Hill evaluation, zero-input limits and the base-10 AC–DC transformation exactly once.
- [ ] Include a versioned Atlas annotation or companion JSON with the editable source and ID map. Make the mathematical model runnable without those annotations. Re-read every export, inspect parse errors and run libSBML consistency checks. Fail on errors or fatals and surface relevant warnings.
- [ ] Independently simulate supported files with libRoadRunner or Tellurium. Compare sampled values and derivatives with the source model. Include both an oscillator and a non-oscillatory example. Never promise stochastic equivalence for a deterministic RateRule export.
- [ ] For editable reimport, accept the documented Atlas profile only after validating its data and checking regenerated structure, parameters, initial conditions, rules, units and mathematics against the actual SBML. Raise a conflict if another application edited the math or introduced additional semantics. Reject an unsupported required package, unrecognised rules, events or constraints. Offer a readable report for third-party documents. Never reconstruct wiring solely from arbitrary MathML or silently trust stale annotations.
- [ ] Enforce bounded file sizes and avoid resolving external resources during import. Test malformed files, missing or stale annotations, changed parameters, extra rules and a valid third-party document outside the profile.

### Later profiles

| Profile | Add only after | Expected behaviour |
|---|---|---|
| Time-varying signals | Discontinuity and ramp comparisons in an independent tool | Use validated time expressions or events. Reject unsupported signals rather than freezing them |
| Reaction-based export | Stoichiometry, count and volume conventions independently checked | Export explicit reactions and their kinetic laws. State whether the target stochastic interpretation is supported |
| SED-ML and COMBINE archive | Replaying supported model and recording grid in another tool | Package model, simulation task, observables, experiment JSON and provenance. Verify a clean replay |
| Broader third-party import | A written compatibility matrix and independent examples | Add documented subsets progressively. Preserve unsupported original files and report loss before any conversion |

Use a uniform SED-ML course only when its grid represents the requested times exactly. A final shortened interval needs a supported alternative or an explicit limitation. Keep arbitrary studies, random seeds, classifier versions and graphical edits in native records unless verified to travel through the standard.

An initial notebook SBML button may call Python. For the static website, offer an export script that runs the same Python library, clearly labelled **Generate SBML with Python**. Add direct browser SBML download only with a validated local implementation that passes the same conformance tests. Do not route private circuits to a hosted conversion service.

## 13. F8 | Acceptance suite and a local release candidate

Test each gate when its milestone lands. F8 combines them from a clean checkout and an installed wheel. Use the following numbers as specified examples and tolerances. Label any new proposed thresholds as such in test documentation.

### Deterministic checks

| ID | Case | Pass criterion |
|---|---|---|
| D1 | One gene, initial 5, production 0 or 3, decay 0.7, duration 10, output interval 0.37 | Compare each sample with $p/0.7+(5-p/0.7)e^{-0.7t}$. Use tight integration controls and maximum absolute error below $10^{-9}$. End exactly at 10 |
| D2 | Reporter in `tests/engine.test.ts`, signal 1, initial 0, production scale 2, decay 0, activation K = n = 1, start 0.63, width 0.04, period 0.5, duration 3, output interval 1 | Step, pulse and periodic final values 2.37, 0.04 and 0.20. The separate points (0.41,1), (0.44,0), (2,1) give 1.03. Each ramp gives $6(1-\ln 2)$. Proposed absolute tolerances $10^{-10}$ for holds and $10^{-8}$ for ramps with refined solver settings |
| D3 | Reporter with additional self-repression at expression 3 and signal 1 | AND, OR and mean derivatives 0.25, 1.25 and 0.75. No edges gives full constitutive rate. Test input $10^{100}$ and exponent 200 without overflow |
| D4 | All 29 AC–DC examples and the dual case | At each stored signal start from zero and run to time 4. Every component must satisfy absolute error below $2\times10^{-9}+10^{-6}\lvert x_{\mathrm{ref}}\rvert$ against `src/acdc/short.json` |
| D5 | Legacy experiment round trip | Exact gene order, layouts, seed-42 starts, all seven signal kinds, valid parameters, rejection of tampered starts, unsupported versions and invalid fixed topologies |
| D6 | Independent DOP853/analytic cases in `research/validation/check.py` | Retain all seven existing browser bounds and the four spectrum cases. Compare the new Python solver separately against independent reference values. Tighten tolerances and verify convergence, especially phase drift |
| D7 | Original fixed AC–DC laws | At S = 0, 0.1 and 1 compare derivatives at zero and multiple positive states. Only dual changes Y directly with S. Changing decorative edge thresholds must not change the fixed model |
| D8 | Toggle with matched parameters | Roots $(5+2\sqrt{6},5-2\sqrt{6})$ and the reverse are stable. The saddle is $(2,2)$ with eigenvalues 0.6 and −2.6. Use absolute tolerance $10^{-6}$ for roots and eigenvalues. A start at the saddle is unresolved |
| D9 | Repressilator | Default sustained period approximately 4.96 within 0.05. With exponent 2 and duration 150 the run damps. Exponent 2.25 at 45 time units and a run of only 8 units stay unresolved under the browser criteria |
| D10 | Directional sweeps at S = 0.1 | HHHH amplitudes 0.003362 in both directions. HHNoEntry amplitudes 0.007011 and 0. Absolute tolerance $10^{-6}$. Use the stored predecessor for fast CI and full 361-level sweeps in the slow suite |
| D11 | General promoter and composition | Reproduce both analytic occupancy examples, all fixed AC–DC laws, independently flattened coupled circuits and the two local Hill slopes in section 10 |

D8–D11 include work from later milestones. Keep the existing caveat in `docs/acdc.md` about the unresolved published reverse branch. Agreement on whether oscillations appear is different from identifying the corresponding bifurcation.

### Stochastic and interoperability checks

- **S1.** For constant production $p$ and degradation $\delta>0$, start at zero. At time $t$, counts follow a Poisson law with mean and variance $\lambda=\Omega p(1-e^{-\delta t})/\delta$. Suggested fast test uses $\Omega=20$, $p=1$, $\delta=1$, $t=1$ and 4,096 independent replicates. For the sample mean use a five-standard-error bound $5\sqrt{\lambda/R}$. For the unbiased variance use $5\sqrt{\lambda/R+2\lambda^2/(R-1)}$ with $R$ replicates. Fix seeds before evaluating. Document the false-alarm risk.
- **S2.** Pure death with $N_0$ molecules must give $\mathrm{Binomial}(N_0,e^{-\delta t})$. With zero hazards before a narrow reporter pulse, $N(3)$ follows $\mathrm{Poisson}(0.04\Omega)$. Check nonnegative integer counts, zero-hazard intervals, absorbing states, conservation, a pulse missed by the reporting grid and a rejected ramp.
- **S3.** For CLE test high counts away from zero against linear birth–death moments. Halve the step at least twice, separating Monte Carlo uncertainty from discretisation error. At fixed concentration, doubling the count scale halves the theoretical concentration variance in this example. Include a negative-state failure case and a shared reaction with nonzero covariance.
- **S4.** For an explicit two-state promoter with constant switching rates $k_{\mathrm{on}}$ and $k_{\mathrm{off}}$, the long-run active fraction is $k_{\mathrm{on}}/(k_{\mathrm{on}}+k_{\mathrm{off}})$. Verify empirical dwell means and conservation. Vary switching speed at equal occupancy to demonstrate the effect on noise.
- **S5.** Reproduce a seeded ensemble in different worker orders and after resume. Changing the root seed should change paths. Never compare individual stochastic paths across unrelated solvers as evidence of model equivalence.
- **X1.** Round-trip native JSON and generated Python for each supported family, composed model, edited preset and stochastic configuration. Run from an installed wheel without repository imports.
- **X2.** Run an independently parsed SBML toggle, steep and fractional Hill responses and all 30 short AC–DC cases against independent values. Use the D4 tolerance on those endpoints. Record the numerical method, convergence and libSBML diagnostics. Confirm unsupported or mutated files report their limitations.
- **X3.** Complete the live Jupyter journey and a corresponding browser journey. Test a slow job being superseded, two editors, keyboard-only use, a mobile layout, 3D camera retention, code download and restart. Check exported CSV row counts against full samples.

### Build and verification commands

Run commands from the repository root in a fresh, project-specific Python environment. Adapt environment creation to the available Python 3.12 interpreter. The first block describes existing checks. The second and third are target commands Codex should make work as the corresponding milestones land. Keep a separately pinned environment for the existing reference scripts if installation changes their dependencies.

```sh
npm ci
npm test
python research/validation/check.py
npm run build
npm run test:browser
```

Install Playwright Chromium if missing. Use `python research/acdc/validate.py --refine` and `python research/acdc/zoo.py` for the slow release checks, without `--write`. Match the documented dependency pins for the independent reference job. For work on Python alone, run the relevant subset locally and all applicable tests before claiming completion.

```sh
python -m pip install -e './python[dev,plot]'
python -m pytest python/tests -m 'not slow and not notebook and not sbml'
python -m ruff check python
python -m ruff format --check python
python -m build --outdir python/dist python
python -m twine check python/dist/*
```

```sh
npm run build:widget
python -m pip install -e './python[dev,plot,notebook,sbml]'
python -m pytest python/tests -m 'not slow'
python -m pytest python/tests -m slow
npm run test:widget
python -m build --outdir python/dist python
python -m twine check python/dist/*
```

Define test markers and optional-dependency jobs explicitly. Once the widget exists, build its assets before packaging and verify that the source distribution can rebuild the wheel without website sources. A normal wheel install must not invoke npm. Keep the base import free of optional runtime imports. Test one wheel with no extras and again with the supported extras.

For an isolated smoke test choose one newly built wheel by exact path. In a fresh temporary environment, install that wheel, change directory outside the project, and run the following.

```python
import grnatlas as ga
import numpy as np

experiment = ga.preset("toggle")
run = experiment.run()
assert run.values.shape == (len(run.time), 2)
assert np.isfinite(run.values).all()
np.testing.assert_allclose(
    run.values[-1],
    [5 + 2 * np.sqrt(6), 5 - 2 * np.sqrt(6)],
    atol=1e-5,
    rtol=0,
)
```

### Documentation, CI and completion

- [ ] Ship runnable tutorials for a first toggle, a hand-drawn repressilator, matched Hill and occupancy responses, coupled circuits, seeded SSA/CLE comparisons, signal reversal and SBML exchange. Keep a script equivalent for each substantial notebook example. Avoid large stored outputs and execution counts.
- [ ] Include a compatibility table by runtime, model, input, solver, export format and tested Python version. Include equations, units, failure modes, a sampling guide and a one-page guide to interpreting labels. Clearly distinguish fitted parameters, illustrative settings and published examples.
- [ ] Keep the landing README concise. Give equal prominence to **Open the web simulator** and **Use Python** when both are ready. Provide local installation commands before release. Describe public installation only after a real package exists. Credit existing authors and data sources. Preserve licensing and the provenance notes in `docs/acdc.md`.
- [ ] Extend CI with a minimal-install job, supported Python matrix, conformance job, installed-wheel test, optional widget and SBML jobs and a slower numerical suite. Keep publication separate. Never put package archives, notebooks with private outputs or local study data in the Pages artifact.
- [ ] Measure wall time and peak memory for one toggle, the full AC–DC short suite, a modest parameter grid and an ensemble. Record machine and versions to establish a baseline. Check cancellation and a deliberate resource-limit failure. Avoid performance claims based on a single machine.
- [ ] Write a completion note listing changed files, supported operations, tests actually run, skipped gates, known discrepancies and small commands the user can run. Include a reproducible example of every unsupported or ambiguous case encountered. Provide the wheel and source archive paths locally. External releases are a separate decision.

## 14. Future inverse problems | Prepare the interface now

**This phase is outside the forward implementation.** Keep it in the roadmap so the package does not need to change its scientific model every time an inference method changes.

### Two different scientific questions

| Goal | Input | Method to start with | Meaning of output |
|---|---|---|---|
| Forward prediction | Graph, mechanisms, parameters, initial states and inputs | ODE, SSA or diffusion | Possible trajectories, distributions and uncertainty under stated assumptions |
| Behaviour search | Desired properties and bounds | Random or space-filling baseline, then differential evolution or Bayesian optimisation | Candidate parameter sets or structures that satisfy the target |
| Bayesian parameter inference | Observations, measurement assumptions and priors | Tractable likelihood where available, otherwise rejection ABC followed by ABC-SMC | A posterior or approximate posterior conditional on the specified data, priors and discrepancy |
| Topology comparison | Candidate graphs, complexity assumptions, data and interventions | Enumerate small graph sets first, then investigate discrete search or principled model selection | Ranked candidates or model probabilities only when the inference procedure justifies them |

If a user draws a desired oscillation, the default task is to search for circuits that produce it. An ABC study can instead condition a prior on an explicit acceptance region around a target. Label that distribution clearly. A collection of successful optimisation runs is not a Bayesian posterior. Multiple networks can share the observed behaviour.

### Interfaces the forward work must leave behind

1. **Parameter registry.** Stable parameter IDs and paths, value, units, bounds, transform, category, shared dependencies and fixed/free status. Log-transformed AC–DC parameters already have log coordinates. Provide round-trip mapping between named parameters and numerical vectors without altering the original experiment.
2. **Repeatable simulation.** A pure call from a frozen experiment, parameter overrides, start, process seed and requested observables to a result or structured failure. No plotting, files, callbacks or global state required. Allow batching, stable job IDs, checkpointing and cancellation.
3. **Observation model.** Keep latent states distinct from reported quantities. Provide an explicit mapping, sample times, units and missingness before introducing measurement error. Never conflate process noise, observation noise and a search distribution over parameters.
4. **Features and distances.** Version feature definitions, burn-in, scaling, windows, thresholds and uncertainty. Return masks and reasons for missing values or unresolved trajectories. A failed simulation must not score as a perfect match. Use the same feature code in plots and inverse work.
5. **Topology operations.** Enumerate, add, delete and flip a single edge on a copy. Define forbidden edits and required inputs. Keep an identity map across edits. Adding an edge to an occupancy promoter requires new binding assumptions. Do not sample a hidden default mechanism.
6. **Reproducible studies.** Store complete candidate definitions, experimental conditions, observation summaries, objective components, seeds, costs and failure rates. Use independent validation starts and seeds. Cache by scientific settings, excluding layout. Make replay possible from any result row.

### First inverse demonstration once forward validation is complete

Use a synthetic three-gene ring to separate search from inference. Define a target period of 4.8–5.2 time units under a constant input, require at least four complete late cycles and specify an amplitude criterion for the chosen observable. Record initial-state coverage and exclude ambiguous cycles from the success count while reporting them separately.

1. **Search.** Sample a documented parameter box and establish the random-search success rate per simulation budget. Optimise period and amplitude discrepancies. Re-evaluate shortlisted candidates with finer sampling, longer duration and held-out starts. Display a family of solutions.
2. **Inference.** Simulate synthetic observations from known parameters with an explicit measurement model. Check the prior predictive distribution. Start with one or two free parameters. Compare full-trace likelihood inference where possible with ABC based on period, amplitude and other informative summaries. Record scales, tolerances, acceptance, effective sample size, cost and posterior predictive checks. Use repeated synthetic datasets to assess recovery and coverage.
3. **Topology.** Compare a small, declared family of signed graphs. Repeat with alternate priors, known input protocols and held-out data. Report ambiguity. ABC model selection needs information that discriminates between models. Matching a handful of shared summaries may provide weak or misleading evidence.
4. **Machine learning.** Only after baselines, consider surrogate models or simulation-based inference. Separate training and test simulations by parameter draw and, where relevant, topology. Verify suggested solutions with the original simulator and report extrapolation failures and calibration.

## 15. Design precedents and technical references

These are options to evaluate or standards to implement. They are not all dependencies.

| Resource | Reason to consult |
|---|---|
| [BioCRNpyler promoters](https://biocrnpyler.readthedocs.io/en/stable/examples/1.%20Combinatorial%20Promoters.html) and [Hill activation](https://biocrnpyler.readthedocs.io/en/stable/generated/biocrnpyler.components.dna.ActivatablePromoter.html) | Existing abstractions for transcription and explicit binding reactions |
| [GRiNS](https://moltenecdysone09.github.io/GRiNS/) and [GRNLab](https://pypi.org/project/grnlab/) | Topology-driven model families, shifted Hill functions and synthetic data |
| [tCal](https://bioinformatics.cau.edu.cn/tCal/) and [SynBioWeaver](https://pmc.ncbi.nlm.nih.gov/articles/PMC6296438/) | Historical work on promoter-state calculations and circuit-to-equation generation |
| [Maretvadakethope et al., Cell Systems, 2026](https://doi.org/10.1016/j.cels.2026.101715) and [archived code](https://doi.org/10.5281/zenodo.19555341) | AC–DC model assumptions and parameter provenance |
| [Thermodynamic State Ensemble Models of cis-Regulation](https://doi.org/10.1371/journal.pcbi.1002407) | Why Hill simplifications require specific binding assumptions |
| [SciPy integration](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html) and [NumPy independent streams](https://numpy.org/doc/stable/reference/random/parallel.html) | Solver selection, tolerances and reproducible replication |
| [Gillespie, 2007](https://doi.org/10.1146/annurev.physchem.58.032806.104637) and [stochastic promoter reductions](https://pmc.ncbi.nlm.nih.gov/articles/PMC6818172/) | Exact jump simulation, approximations and promoter noise |
| [anywidget front-end modules](https://anywidget.dev/en/afm/), [bundling](https://anywidget.dev/en/bundling/) and [Vite library mode](https://vite.dev/guide/build.html#library-mode) | Local widget assets, lifecycle and host communication |
| [nbformat](https://nbformat.readthedocs.io/en/latest/api.html), [nbclient](https://nbclient.readthedocs.io/en/latest/client.html) and [PyPA packaging](https://packaging.python.org/en/latest/tutorials/packaging-projects/) | Notebook generation, clean execution and release artifacts |
| [SBML Core](https://sbml.org/documents/specifications/level-3/version-2/core/), [RateRule](https://sbml.org/libsbml/class_rate_rule.html), [libSBML](https://sbml.org/software/libsbml/) and [Tellurium](https://tellurium.readthedocs.io/en/latest/appendix.html) | Interoperable equations, validation and an independent simulation engine |
| [SED-ML](https://sed-ml.org/) and [COMBINE archive](https://co.mbine.org/documents/archive/) | Later experiment and archive exchange |
| [SciPy differential evolution](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.differential_evolution.html) and [pyABC](https://pyabc.readthedocs.io/en/latest/) | Future optimisation and approximate Bayesian computation |

## 16. What to report at each handoff

- **Working now** — demonstrate one reproducible user workflow and identify the installed revision.
- **Scientific checks** — give actual errors, distributions and denominators, plus the test commands used.
- **Compatibility** — identify model families, processes and file profiles actually supported on each surface.
- **Still open** — list failed checks, incomplete features, assumptions and the next smallest executable task.
- **Working tree** — list intentional edits and confirm that unrelated changes, local research data and external services were left alone.

The forward package is ready for review when a scientist can create, exchange, run and reproduce a circuit from either a notebook or Python, compare alternative regulatory assumptions and see exactly which conclusions the data support.
