"""Reviewed prose for the API website; signatures are extracted from Python ASTs."""
# ruff: noqa: E501

GROUPS = [
    {
        "id": "core",
        "title": "Networks & experiments",
        "module": "grnatlas",
        "description": "Build a circuit, compile its mechanisms, and define a reproducible experiment.",
    },
    {
        "id": "results",
        "title": "Results & observations",
        "module": "grnatlas · observations",
        "description": "Work with full-resolution trajectories, replicate ensembles, and explicit observation maps.",
    },
    {
        "id": "regulation",
        "title": "Regulatory mechanisms",
        "module": "grnatlas.regulation",
        "description": "Choose phenomenological Hill gates or construct explicit equilibrium binding states.",
    },
    {
        "id": "analysis",
        "title": "Dynamical analysis",
        "module": "grnatlas.analysis",
        "description": "Assess local stability, describe trajectories, and run replayable parameter studies.",
    },
    {
        "id": "reactions",
        "title": "Reaction networks",
        "module": "grnatlas · reactions",
        "description": "Declare species and mass-action channels for deterministic or discrete simulations.",
    },
    {
        "id": "visualization",
        "title": "Plotting & Jupyter",
        "module": "grnatlas.plotting · notebook",
        "description": "Inspect a network, plot or animate its trajectories, or edit experiments in a live notebook.",
    },
    {
        "id": "io",
        "title": "Import & interoperability",
        "module": "grnatlas",
        "description": "Restore saved experiments and inspect or import the supported SBML profile.",
    },
    {
        "id": "errors",
        "title": "Exceptions",
        "module": "grnatlas",
        "description": "Distinguish invalid specifications, simulation failures, and requested cancellation.",
    },
]

COMMON_PARAMETERS = {
    "name": (
        "str",
        "Human-readable name. Stable identifiers are stored separately from display names.",
    ),
    "data": (
        "dict",
        "A specification dictionary. The object takes an independent copy of its contents.",
    ),
    "id": (
        "str",
        "Unique, nonempty identifier used in wiring, parameter paths, and result columns.",
    ),
    "rate": ("float", "Nonnegative regulated production rate, in state units per model time."),
    "basal": ("float", "Nonnegative production independent of regulatory activity."),
    "decay": ("float", "Nonnegative first-order degradation constant, in inverse model time."),
    "initial": (
        "array-like or None",
        "Nonnegative initial state in model.ids order. None uses the network defaults.",
    ),
    "x": ("float", "Horizontal position in the network drawing; does not affect the dynamics."),
    "y": ("float", "Vertical position in the network drawing; does not affect the dynamics."),
    "z": (
        "float",
        "Regulator concentration. Negative values are clipped to zero by this scalar helper.",
    ),
    "units": (
        "str",
        "State-unit label. Unit conversions must be performed explicitly before connecting modules.",
    ),
    "regulation": (
        "dict or None",
        "Per-gene mechanism specification: hill, shifted_hill, or occupancy. None uses the network's Hill logic.",
    ),
    "source": ("str", "Stable ID of the regulating gene or external input."),
    "target": ("str", "Stable ID of the regulated gene."),
    "k": ("float", "Strictly positive half-response threshold, in the regulator's units."),
    "n": ("float", "Strictly positive Hill exponent."),
    "sign": ("int", "1 for activation; −1 for repression."),
    "law": (
        "dict",
        "Explicit regulation specification. Occupancy laws enumerate binding, weight, and activity for each state.",
    ),
    "network": (
        "Network",
        "Circuit to copy into the receiving network. Module IDs receive the supplied namespace.",
    ),
    "port": (
        "str",
        "An existing, undriven external-input ID. Connecting it replaces that input with the dynamic source.",
    ),
    "operation": ("{'add', 'delete', 'flip'}", "Topology edit to apply to a copy of the network."),
    "model": (
        "Model or Network",
        "Compiled model or network builder. A builder is compiled into an independent snapshot.",
    ),
    "logic": (
        "str or None",
        "Combination rule for incoming Hill gates: and, or, or mean. None preserves the current rule.",
    ),
    "ax": (
        "matplotlib.axes.Axes or None",
        "Axes to draw into. None creates a figure; a 3D phase plot needs 3D axes.",
    ),
    "kwargs": (
        "keyword arguments",
        "Additional options forwarded to the corresponding operation; see Notes.",
    ),
    "kind": ("str", "Requested operation or model family; supported choices are listed below."),
    "state": ("array-like", "Finite, nonnegative state vector in model.ids order."),
    "signals": (
        "float, dict, or array-like",
        "External input levels. A scalar applies to every input; a dictionary uses input IDs.",
    ),
    "format": ("{'text', 'latex'}", "Equation representation to generate."),
    "levels": (
        "array-like",
        "Between 2 and 4,096 strictly increasing, finite, nonnegative regulator levels.",
    ),
    "seeds": (
        "array-like or None",
        "Nonnegative initial guesses for root finding. None constructs a bounded default seed set.",
    ),
    "level": ("float", "Nonnegative external input level."),
    "duration": ("float", "Strictly positive simulation end time. Simulations begin at time zero."),
    "dt": (
        "float",
        "Spacing of recorded output samples. This is separate from the adaptive solver's internal step size.",
    ),
    "seed": ("int", "Random seed recorded with the experiment or study for reproducibility."),
    "signal": (
        "Protocol or dict or None",
        "Default schedule applied to external inputs when protocols is omitted. Use protocols for separate named schedules.",
    ),
    "protocols": (
        "dict[str, Protocol or dict] or None",
        "Input schedules keyed by the compiled model's external-input IDs.",
    ),
    "starts": (
        "array-like or None",
        "Explicit initial states, one row per start and one column per model state.",
    ),
    "max_step": ("float", "Strictly positive upper bound on an adaptive integration step."),
    "atol": ("float", "Strictly positive absolute ODE error tolerance."),
    "rtol": ("float", "Strictly positive relative ODE error tolerance."),
    "method": ("str", "ODE solver: RK45, DOP853, Radau, BDF, or LSODA."),
    "max_evaluations": (
        "int",
        "Positive upper bound on right-hand-side evaluations per integration.",
    ),
    "process": (
        "dict or None",
        "Solver process specification. None selects deterministic ODE integration.",
    ),
    "metadata": ("dict", "User or solver metadata stored with the experiment or result."),
    "replicates": (
        "int or None",
        "Replicate count per initial state. None, where accepted, retains the experiment's setting.",
    ),
    "settings": (
        "keyword arguments",
        "Replacement solver settings: duration, dt, max_step, atol, rtol, method, or max_evaluations.",
    ),
    "input": ("str", "Existing external-input ID whose schedule will be replaced."),
    "changes": (
        "keyword arguments",
        "Protocol fields to replace: type, level, start, width, period, or points.",
    ),
    "count": (
        "int or None",
        "Number of starts to generate using the stored seed. The first start preserves the model's initial state.",
    ),
    "values": ("array-like", "Numerical values in the order documented for this operation."),
    "paths": (
        "sequence[str] or None",
        "Stable parameter coordinates from Model.parameters(). None selects all nonfixed entries.",
    ),
    "options": (
        "keyword arguments",
        "Process options, including scale, initial_counts, step, and max_events where applicable.",
    ),
    "text": ("str", "Serialized GRN Atlas experiment JSON."),
    "schema": (
        "str or None",
        "grn-atlas/1 or grn-atlas/2. None chooses a compatible representation automatically.",
    ),
    "path": ("str or pathlib.Path", "Local file path to read or write."),
    "style": (
        "{'replay', 'builder'}",
        "replay embeds a validated snapshot; builder emits readable construction calls.",
    ),
    "type": ("str", "constant, step, pulse, periodic, increasing, decreasing, or piecewise."),
    "start": ("float", "Nonnegative onset time for a step, pulse, or periodic schedule."),
    "width": ("float", "Strictly positive active width of a pulse or periodic schedule."),
    "period": ("float", "Strictly positive repetition interval of a periodic input."),
    "points": (
        "sequence[tuple[float, float]]",
        "Strictly increasing time–level pairs for a right-continuous piecewise-constant schedule.",
    ),
    "t": ("float", "Time at which to evaluate the schedule."),
    "dimension": ("int", "Number of recorded states, used to check the output-memory budget."),
    "experiment": ("Experiment", "Complete experiment snapshot associated with this object."),
    "time": ("ndarray", "One-dimensional array of recorded sample times."),
    "inputs": (
        "ndarray",
        "Input levels with shape (number of samples, number of external inputs).",
    ),
    "warnings": ("tuple[str, ...]", "Numerical or interpretation warnings attached to the record."),
    "status": ("str", "Recorded completion status."),
    "counts": ("ndarray or None", "Integer molecular counts at recorded times for an SSA run."),
    "event_times": (
        "ndarray or None",
        "SSA jump times retained when run(retain_events=True) is requested.",
    ),
    "event_counts": (
        "ndarray or None",
        "Integer state after each retained SSA event, including the initial state.",
    ),
    "mapping": (
        "dict[str, str] or None",
        "Reported observable names mapped to latent state IDs. None selects all states.",
    ),
    "runs": (
        "tuple[Result, ...]",
        "Successful runs, preserving their run, start, and replicate identities.",
    ),
    "failures": (
        "tuple[dict, ...]",
        "Explicit records of failed runs, retained when on_error='record'.",
    ),
    "probabilities": ("sequence[float]", "Requested quantile probabilities between zero and one."),
    "valid": (
        "array-like of bool or None",
        "Validity mask with the same shape as the observation values; missingness is separate from the numerical values.",
    ),
    "ids": ("tuple[str, ...]", "Stable column identifiers, in array order."),
    "latent_ids": ("tuple[str, ...]", "Underlying model state IDs for the reported observations."),
    "interpolation": (
        "str",
        "Description of the sampling convention used to construct the observations.",
    ),
    "result": ("Result", "Completed single-run simulation record."),
    "times": (
        "array-like or None",
        "Strictly increasing observation times inside the simulated interval. None uses the recorded time grid.",
    ),
    "states": (
        "list[dict]",
        "Binding-state table, including an unbound state, positive weights, and activities in [0, 1].",
    ),
    "concentrations": ("dict[str, float]", "Nonnegative concentrations keyed by regulator ID."),
    "a": ("str", "First regulator's stable ID."),
    "b": ("str", "Second regulator's stable ID; must differ from a."),
    "ka": ("float", "Positive dissociation threshold for the first regulator."),
    "kb": ("float", "Positive dissociation threshold for the second regulator."),
    "omega": (
        "float",
        "Positive statistical multiplier for the jointly bound state. Values above one favor joint binding.",
    ),
    "exclusive": (
        "bool",
        "If True, omit the joint state. In this recipe only that state is active, so exclusion removes activity.",
    ),
    "affinities": (
        "dict[str, float]",
        "Regulator IDs mapped to positive dissociation thresholds, in each regulator's units.",
    ),
    "max_states": (
        "int",
        "Enumeration budget, capped at 4,096 states. An exceeded budget raises an error before allocation.",
    ),
    "active": ("sequence[str]", "Regulators whose singly bound states permit transcription."),
    "polymerase_weight": (
        "float",
        "Positive dimensionless baseline statistical weight of polymerase binding, including polymerase concentration.",
    ),
    "recruitment": (
        "dict[str, float]",
        "Positive polymerase-affinity multiplier for every regulator in affinities.",
    ),
    "excluded": ("sequence[str]", "Regulators whose binding prevents polymerase occupancy."),
    "tolerance": (
        "float",
        "Relative-scaled residual threshold for accepting a physical equilibrium.",
    ),
    "field": (
        "callable",
        "Vector field accepting a state vector and returning a derivative of the same shape.",
    ),
    "eigenvalues": ("ndarray", "Eigenvalues of the local Jacobian at the equilibrium."),
    "stability": ("str", "Local assessment: stable, saddle, unstable, or uncertain."),
    "residual": ("float", "Maximum absolute right-hand-side component at the evaluated state."),
    "condition": ("float", "Condition number of the local Jacobian."),
    "note": ("str", "Interpretation of the result and its limitations."),
    "label": (
        "str",
        "Conservative trajectory label: equilibrium, damped, oscillatory, or unresolved.",
    ),
    "mean": ("ndarray", "Per-state mean over the second half of the trajectory."),
    "variance": ("ndarray", "Per-state variance over the second half of the trajectory."),
    "minimum": ("ndarray", "Per-state minimum over the second half of the trajectory."),
    "maximum": ("ndarray", "Per-state maximum over the second half of the trajectory."),
    "amplitude": (
        "ndarray",
        "Per-state peak-to-peak range over the second half of the trajectory.",
    ),
    "settling": (
        "float or None",
        "Estimated time after which the trajectory stays near an accepted stable equilibrium.",
    ),
    "version": ("str", "Feature-schema identifier for downstream consumers."),
    "records": (
        "list[dict]",
        "Study rows with experiment snapshots, parameters, statuses, and numerical summaries.",
    ),
    "design": ("dict or str", "Sampling-design specification, recorded with the study."),
    "index": ("int", "Zero-based index of the study row to replay."),
    "exp": ("Experiment", "Baseline experiment with one explicit initial state."),
    "parameters": (
        "dict[str, sequence[float]]",
        "Stable parameter paths mapped to grid values or [lower, upper] bounds for a sampling design.",
    ),
    "samples": (
        "int",
        "Number of sampled design points. Sobol designs require a positive power of two.",
    ),
    "reverse": (
        "bool",
        "For a single signal.*.level grid, continue through levels forward and backward, carrying endpoints between holds.",
    ),
    "cancelled": ("callable or None", "Callback returning True when work should stop."),
    "progress": ("callable or None", "Callback receiving the completed fraction of the study."),
    "absolute_tolerance": (
        "float",
        "Absolute tolerance for clustering accepted equilibrium endpoints.",
    ),
    "relative_tolerance": (
        "float",
        "Relative tolerance for clustering accepted equilibrium endpoints.",
    ),
    "left": ("Experiment", "First experiment in the matched comparison."),
    "right": (
        "Experiment",
        "Second experiment; output grid, input schedules, and units must match.",
    ),
    "observables": (
        "sequence[str] or None",
        "State IDs or unique names present on both sides. None selects all left-hand states.",
    ),
    "match_initial": (
        "bool",
        "Require identical initial values for the compared observables. False explicitly permits different starts.",
    ),
    "parameter": ("str", "Stable Model.parameters() path with a positive baseline value."),
    "relative_step": (
        "float",
        "Relative perturbation used for central differences, then halved to check refinement.",
    ),
    "reactants": (
        "dict[str, int]",
        "Reactant species IDs mapped to positive integer stoichiometries; {} denotes a source reaction.",
    ),
    "products": (
        "dict[str, int]",
        "Product species IDs mapped to positive integer stoichiometries; {} denotes a sink reaction.",
    ),
    "convention": (
        "{'falling_factorial'}",
        "SSA hazards use falling factorials without an implicit factorial divisor.",
    ),
    "on": ("float", "Nonnegative transition rate from inactive to active promoter."),
    "off": ("float", "Nonnegative transition rate from active to inactive promoter."),
    "production": ("float", "Nonnegative reporter production rate per active promoter."),
    "copies": ("int", "Positive number of promoter copies, initially inactive."),
    "monochrome": (
        "bool",
        "Use monochrome plotting; time series also distinguish states by line style.",
    ),
}


def example(title, code):
    return {"title": title, "code": code}


PRESET = 'import grnatlas as ga\n\nexperiment = ga.preset("repressilator")\nresult = experiment.run()\nprint(result.ids)\nprint(result.values.shape)'
BUILD = 'import grnatlas as ga\n\nnetwork = ga.Network("Toggle switch")\nnetwork.gene("a", rate=10, initial=2)\nnetwork.gene("b", rate=10, initial=0.1)\nnetwork.repress("a", "b", k=1, n=2)\nnetwork.repress("b", "a", k=1, n=2)\n\nmodel = network.compile()\nexperiment = ga.Experiment(model, duration=60)\nresult = experiment.run()'
SSA = 'import grnatlas as ga\n\nexperiment = ga.preset("constitutive").with_process(\n    "ssa", scale={"x": 20}\n)\nresult = experiment.run(seed=42, retain_events=True)\nprint(result.counts[-1])'

CLASSES = {
    "grnatlas.Network": {
        "source": ("network", "Network"),
        "group": "core",
        "summary": "A mutable builder for gene regulatory circuits.",
        "description": "Add genes, external inputs, regulatory edges, and mechanistic laws through a chainable API. Compile the completed circuit to validate it and capture an independent model snapshot.",
        "returns": "Network — an editable circuit builder.",
        "examples": [example("Build and simulate a toggle switch", BUILD)],
        "notes": [
            "Builder operations modify the receiving network and return it, except copy() and edit_edge(), which return independent builders.",
            "Compiling a model does not freeze the original builder. Later edits do not change already compiled models.",
        ],
        "seeAlso": ["grnatlas.Model", "grnatlas.Experiment", "grnatlas.ReactionNetwork"],
    },
    "grnatlas.Model": {
        "source": ("model", "Model"),
        "group": "core",
        "summary": "An immutable, validated snapshot of network dynamics.",
        "description": "Separates the scientific model from integration settings and presentation. Usually created with Network.compile(); the direct constructor accepts the shared network specification.",
        "returns": "Model — validated dynamics in a fixed state order.",
        "attributes": [
            ("ids", "tuple[str, ...]", "Stable dynamical-state IDs in numerical column order."),
            ("names", "tuple[str, ...]", "Display names in the same order as ids."),
            (
                "inputs",
                "tuple[str, ...]",
                "External-input IDs; these are not dynamical state columns.",
            ),
            ("kind", "str", "hill, acdc, dual, or reactions."),
            ("logic", "str", "Default Hill-gate combination rule."),
        ],
        "examples": [
            example(
                "Inspect the compiled equations",
                'import grnatlas as ga\n\nmodel = ga.preset("toggle").model\nprint(model.ids)\nfor equation in model.equations():\n    print(equation)',
            )
        ],
        "seeAlso": ["grnatlas.Network.compile", "grnatlas.Experiment", "grnatlas.Model.parameters"],
    },
    "grnatlas.Experiment": {
        "source": ("experiment", "Experiment"),
        "group": "core",
        "summary": "A complete, reproducible specification of a simulation.",
        "description": "Binds a compiled model to initial states, input protocols, numerical settings, and a process. Transformation methods return new experiments so the original configuration remains available for comparison and replay.",
        "returns": "Experiment — an immutable simulation specification.",
        "attributes": [
            ("model", "Model", "Compiled network snapshot."),
            ("settings", "Settings", "Validated solver and output settings."),
            ("starts", "tuple", "Explicit starting states in model order."),
            ("seed", "int", "Stored seed for reproducible random streams."),
            ("replicates", "int", "Number of realizations per initial state."),
        ],
        "examples": [
            example("Construct an experiment", BUILD),
            example(
                "Change numerical settings",
                'import grnatlas as ga\n\noriginal = ga.preset("repressilator")\nrefined = original.with_settings(dt=0.02, rtol=1e-8)\nresult = refined.run()',
            ),
        ],
        "notes": [
            "dt specifies recorded output spacing, while max_step limits adaptive solver steps. Input discontinuities are explicit integration boundaries.",
            "Stochastic simulations require an explicit count scale for every state. Use with_process() to select SSA or the chemical Langevin approximation.",
        ],
        "seeAlso": [
            "grnatlas.preset",
            "grnatlas.Experiment.run",
            "grnatlas.Protocol",
            "grnatlas.Settings",
        ],
    },
    "grnatlas.Protocol": {
        "source": ("protocol", "Protocol"),
        "group": "core",
        "summary": "A validated, right-continuous external-input schedule.",
        "description": "Represents constant levels, steps, pulses, periodic forcing, linear ramps, and piecewise-constant schedules. Protocols are evaluated independently of the solver's internal step size.",
        "returns": "Protocol — an immutable input schedule.",
        "examples": [
            example(
                "Apply a finite pulse",
                'import grnatlas as ga\n\npulse = ga.Protocol(type="pulse", level=2, start=5, width=15)\nexperiment = ga.preset("coherent").with_signal(pulse)\nresult = experiment.run()',
            )
        ],
        "notes": [
            "At a jump time, the new level applies. The pulse ends at start + width.",
            "Increasing and decreasing ramps span the full experiment duration. Direct SSA supports piecewise-constant inputs, not these continuous ramps.",
        ],
        "seeAlso": ["grnatlas.Experiment.with_signal", "grnatlas.Settings"],
    },
    "grnatlas.Settings": {
        "source": ("protocol", "Settings"),
        "group": "core",
        "summary": "Validated integration tolerances and output-grid settings.",
        "description": "The recorded grid includes zero and the exact final time. All times and tolerances must be positive; explicit output and evaluation budgets guard against accidental unbounded work.",
        "returns": "Settings — immutable numerical configuration.",
        "notes": [
            "The output grid allows at most 250,000 intervals and three million state values per run. A finer output grid does not itself tighten the ODE error tolerances."
        ],
        "seeAlso": ["grnatlas.Experiment", "grnatlas.Experiment.with_settings"],
    },
    "grnatlas.Result": {
        "source": ("result", "Result"),
        "group": "results",
        "summary": "A full-resolution record of one simulated trajectory.",
        "description": "Returned by Experiment.run() for one initial state and one replicate. Numerical arrays are copied into read-only storage; metadata retains the experiment and solver context. Usually you consume this object rather than construct it directly.",
        "parameters": {
            "values": (
                "ndarray",
                "State values with shape (number of samples, number of model states).",
            )
        },
        "returns": "Result — a single trajectory with provenance.",
        "examples": [
            example(
                "Select a state and sample observations",
                'import grnatlas as ga\n\nresult = ga.preset("repressilator").run()\nx = result.series("x")\nobserved = result.observe({"reporter": "x"})\nprint(observed.values.shape)',
            )
        ],
        "attributes": [
            ("time", "ndarray, shape (n_time,)", "Recorded sample times."),
            (
                "values",
                "ndarray, shape (n_time, n_state)",
                "Read-only state trajectories in model.ids order.",
            ),
            (
                "inputs",
                "ndarray, shape (n_time, n_input)",
                "External-input levels at every recorded time.",
            ),
            ("experiment", "Experiment", "The specification that produced the run."),
            ("metadata", "dict", "Process, run identity, and numerical diagnostics."),
            ("counts", "ndarray or None", "SSA molecule counts, before conversion to model units."),
        ],
        "seeAlso": [
            "grnatlas.Experiment.run",
            "grnatlas.Ensemble",
            "grnatlas.observations.Observation",
        ],
    },
    "grnatlas.Ensemble": {
        "source": ("result", "Ensemble"),
        "group": "results",
        "summary": "Aligned trajectories from multiple starts or replicates.",
        "description": "Keeps successful results and explicit failure records together. Each run retains its start and replicate identity; failures are not silently dropped from uncertainty summaries.",
        "returns": "Ensemble — successful runs and any recorded failures.",
        "notes": [
            "quantiles() refuses to summarize an ensemble containing unresolved failed runs. Resolve those failures before reporting quantiles."
        ],
        "examples": [
            example(
                "Run stochastic replicates",
                'import grnatlas as ga\n\nexperiment = ga.preset("constitutive").with_process(\n    "ssa", scale={"x": 20}\n)\nensemble = experiment.run(replicates=8, seed=42)\nlow, median, high = ensemble.quantiles()',
            )
        ],
        "seeAlso": ["grnatlas.Result", "grnatlas.Experiment.with_starts"],
    },
    "grnatlas.observations.Observation": {
        "source": ("observations", "Observation"),
        "group": "results",
        "summary": "Observed latent states with an explicit validity mask.",
        "description": "Stores sampled values, reported names, source state IDs, units, and the interpolation convention. Does not add a measurement-noise model.",
        "returns": "Observation — read-only numerical observations and their provenance.",
        "parameters": {
            "values": (
                "ndarray",
                "Sampled values with shape (number of observation times, number of observables).",
            ),
            "units": ("tuple[str, ...]", "Unit labels for the reported columns."),
        },
        "seeAlso": ["grnatlas.observations.observe", "grnatlas.Result.observe"],
    },
    "grnatlas.analysis.Equilibrium": {
        "source": ("analysis", "Equilibrium"),
        "group": "analysis",
        "summary": "A physical root with its local stability assessment.",
        "parameters": {
            "x": ("ndarray", "Nonnegative equilibrium state in model order."),
            "seed": ("tuple", "Initial guess that converged to this root."),
        },
        "returns": "Equilibrium — root, Jacobian eigenvalues, residual, and search provenance.",
        "notes": [
            "A finite seed search can miss other roots. Local stability does not establish global attraction."
        ],
        "seeAlso": ["grnatlas.analysis.equilibria", "grnatlas.analysis.jacobian"],
    },
    "grnatlas.analysis.Features": {
        "source": ("analysis", "Features"),
        "group": "analysis",
        "summary": "Conservative trajectory descriptors and classification.",
        "description": "Combines late-window statistics with an interpretable label and a reason. Use the validity mask from vector() when a period or other descriptor is not available.",
        "parameters": {
            "period": (
                "float or None",
                "Estimated period when enough consistent late cycles have been observed.",
            )
        },
        "returns": "Features — descriptive statistics and a qualified dynamical assessment.",
        "seeAlso": ["grnatlas.analyse", "grnatlas.analysis.Features.vector"],
    },
    "grnatlas.analysis.study.Study": {
        "source": ("analysis.study", "Study"),
        "group": "analysis",
        "summary": "A replayable collection of sweep or basin results.",
        "description": "Records the design, exact experiment at every point, classification, failures, and summaries. Saving a study preserves replayable experiments and summaries without embedding full trajectory arrays.",
        "returns": "Study — ordered experiment records and design metadata.",
        "seeAlso": ["grnatlas.sweep", "grnatlas.basins"],
    },
    "grnatlas.ReactionNetwork": {
        "source": ("reactions", "ReactionNetwork"),
        "group": "reactions",
        "summary": "An explicit species-and-reaction circuit builder.",
        "description": "Declares every production, loss, and switching channel explicitly. Inherits Network.compile() and the shared experiment pipeline. The initial implementation uses count units, unit volume, and count scales of one.",
        "returns": "ReactionNetwork — a mutable explicit-reaction builder.",
        "notes": [
            "Do not combine implicit gene production, graph gates, or external schedules with this reaction profile.",
            "Discrete propensities use falling factorials with no hidden factorial divisor; deterministic mass action uses powers.",
        ],
        "examples": [
            example(
                "Simulate a birth–death process",
                'import grnatlas as ga\n\nnetwork = ga.ReactionNetwork("Birth–death")\nnetwork.species("x", initial=10)\nnetwork.reaction("birth", {}, {"x": 1}, rate=5)\nnetwork.reaction("death", {"x": 1}, {}, rate=1)\nexperiment = ga.Experiment(network, duration=10).with_process(\n    "ssa", scale={"x": 1}\n)\nresult = experiment.run(seed=42)',
            )
        ],
        "seeAlso": [
            "grnatlas.reactions.telegraph",
            "grnatlas.Experiment.with_process",
            "grnatlas.Network.compile",
        ],
    },
    "grnatlas.plotting.ResultPlot": {
        "source": ("plotting", "ResultPlot"),
        "group": "visualization",
        "summary": "Matplotlib views of a simulation result.",
        "description": "Access these methods through result.plot. Each returns Matplotlib axes for further customization and export; plotting does not change global style settings.",
        "extra": "plot",
        "returns": "ResultPlot — plotting methods bound to a single result.",
        "examples": [
            example(
                "Plot a three-state trajectory",
                'import grnatlas as ga\n\nresult = ga.preset("repressilator").run()\nax = result.plot.phase3d("x", "y", "z")\nax.set_title("Repressilator trajectory")',
            )
        ],
        "notes": [
            "phase3d() creates a static Matplotlib projection. Use result.animate for animated replay/export, or the Jupyter editor for the interactive 3D viewer."
        ],
        "seeAlso": ["grnatlas.Result.plot", "grnatlas.Result.animate", "grnatlas.editor"],
    },
    "grnatlas.notebook.Editor": {
        "source": ("notebook", "Editor"),
        "group": "visualization",
        "summary": "The live Jupyter circuit editor.",
        "description": "Draw a circuit, tune its parameters, simulate, and inspect trajectories in a notebook backed by a live Python kernel. Usually created with ga.editor(). The current experiment is available through the experiment property.",
        "extra": "notebook",
        "returns": "Editor — a displayable AnyWidget instance.",
        "attributes": [
            (
                "result",
                "Result or Ensemble or None",
                "Most recent accepted simulation result, at full numerical resolution.",
            ),
            ("study", "Study or None", "Most recent accepted parameter study."),
        ],
        "examples": [
            example(
                "Open the editor in a notebook",
                'import grnatlas as ga\n\neditor = ga.editor(ga.preset("repressilator"))\neditor',
            )
        ],
        "notes": [
            "Requires a running Jupyter kernel and widget support. A static notebook preview cannot run simulations.",
            "close() requests cancellation and releases the widget's executor.",
        ],
        "seeAlso": ["grnatlas.editor", "grnatlas.Experiment.to_notebook"],
    },
    "grnatlas.ValidationError": {
        "source": ("_validation", "ValidationError"),
        "group": "errors",
        "summary": "A specification violates a model or input constraint.",
        "description": "A ValueError subclass. Messages include the relevant specification path so callers can identify the invalid field.",
        "seeAlso": ["grnatlas.SimulationError"],
    },
    "grnatlas.SimulationError": {
        "source": ("_validation", "SimulationError"),
        "group": "errors",
        "summary": "A simulation cannot complete within its numerical constraints.",
        "description": "A RuntimeError subclass for integration failures or exhausted numerical budgets.",
        "seeAlso": ["grnatlas.CancelledError", "grnatlas.Experiment.run"],
    },
    "grnatlas.CancelledError": {
        "source": ("_validation", "CancelledError"),
        "group": "errors",
        "summary": "A simulation was stopped by a cancellation request.",
        "description": "A SimulationError subclass. Distinguishes intentional cancellation from a numerical failure.",
        "seeAlso": ["grnatlas.SimulationError"],
    },
}

METHODS = {}


def member(parent, name, summary, returns="", **details):
    METHODS[parent + "." + name] = {"summary": summary, "returns": returns, **details}


for name, summary, returns in [
    (
        "from_dict",
        "Construct a builder from an independent copy of a network specification.",
        "Network — a mutable builder; call compile() to validate the complete specification.",
    ),
    (
        "to_dict",
        "Copy the current network into a serializable dictionary.",
        "dict — a deep copy, safe to edit independently.",
    ),
    (
        "input",
        "Declare an external input that can drive regulatory edges.",
        "Network — this builder, for chaining.",
    ),
    (
        "activate",
        "Add a Hill activation edge between existing nodes.",
        "Network — this builder, for chaining.",
    ),
    (
        "repress",
        "Add a Hill repression edge between existing nodes.",
        "Network — this builder, for chaining.",
    ),
    (
        "regulate",
        "Assign an explicit regulatory law to a target gene.",
        "Network — this builder, for chaining.",
    ),
    (
        "add_module",
        "Copy a network into a named namespace.",
        "Network — this builder, with namespaced node and input IDs.",
    ),
    (
        "connect",
        "Drive an external-input port with a dynamical gene.",
        "Network — this builder, with the input replaced by the source state.",
    ),
    (
        "copy",
        "Create an independent editable copy of the network.",
        "Network — a deep copy of the circuit.",
    ),
    (
        "edit_edge",
        "Return a copy after one explicit Hill-edge edit.",
        "Network — validated edited copy, preserving every node ID.",
    ),
]:
    member("grnatlas.Network", name, summary, returns)
member(
    "grnatlas.Network",
    "gene",
    "Add a dynamical gene with production and first-order degradation.",
    "Network — this builder, for chaining.",
    parameters={
        "initial": ("float", "Nonnegative initial gene expression in the declared state units.")
    },
    notes=[
        "Production is basal + rate × regulatory activity. A gene without incoming gates has activity one by default."
    ],
    seeAlso=["grnatlas.Network.regulate", "grnatlas.Network.compile"],
)
member(
    "grnatlas.Network",
    "compile",
    "Validate the circuit and capture an immutable model.",
    "Model — a snapshot independent of subsequent builder edits.",
    parameters={
        "model": (
            "{'hill', 'acdc', 'dual'} or None",
            "Optional explicit family override. None preserves the builder's model family, including explicit reactions.",
        )
    },
    seeAlso=["grnatlas.Model", "grnatlas.Experiment"],
)
member(
    "grnatlas.Network",
    "plot",
    "Draw the network topology with Matplotlib.",
    "matplotlib.axes.Axes — the drawn network.",
    extra="plot",
    notes=[
        "Additional keyword arguments are forwarded to plotting.topology(); monochrome is supported."
    ],
    seeAlso=["grnatlas.plotting.topology"],
)
member(
    "grnatlas.Network",
    "layout",
    "Arrange nodes for a readable circuit drawing.",
    "Network — this builder, with updated drawing coordinates.",
    parameters={
        "kind": ("{'circular', 'layered'}", "Layout algorithm; affects drawing coordinates only.")
    },
)

for name, summary, returns in [
    (
        "to_dict",
        "Copy the validated network specification.",
        "dict — an independent network specification.",
    ),
    (
        "network",
        "Create an editable builder from this compiled snapshot.",
        "Network — an independent mutable copy.",
    ),
    (
        "initial",
        "Read the network's default initial state.",
        "ndarray — values in model.ids order.",
    ),
    (
        "units",
        "Read state-unit labels in numerical column order.",
        "tuple[str, ...] — one unit label per state.",
    ),
    (
        "resolve",
        "Resolve a stable state ID or an unambiguous display name.",
        "int — zero-based state-column index.",
    ),
    (
        "evaluator",
        "Compile a reusable production-and-loss evaluator.",
        "callable(state, signals=0) — returns (production, loss) arrays.",
    ),
    (
        "rates",
        "Evaluate production and loss at a physical state.",
        "tuple[ndarray, ndarray] — production and loss in model order.",
    ),
    (
        "rhs",
        "Evaluate the deterministic vector field.",
        "ndarray — production minus loss in model order.",
    ),
    (
        "equations",
        "Generate the equations of the selected mechanisms.",
        "list[str] — one text or LaTeX equation per state.",
    ),
    (
        "dose_response",
        "Evaluate target production while varying one held regulator.",
        "dict — levels, production, held state, source, target, and interpretation warnings.",
    ),
    (
        "parameters",
        "List stable parameter coordinates and physical bounds.",
        "list[dict] — paths, values, units, bounds, fixed flags, transforms, and dependencies.",
    ),
    (
        "editable",
        "Convert a fixed AC–DC model to editable occupancy laws.",
        "Network — an equivalent editable network at the current parameters.",
    ),
]:
    member("grnatlas.Model", name, summary, returns)
METHODS["grnatlas.Model.parameters"]["notes"] = [
    "AC–DC parameter coordinates already contain base-10 logarithms. Do not apply a second logarithm.",
    "fixed marks decorative parameters unused by the selected mechanism. lower_open distinguishes a strictly positive lower bound from an inclusive zero.",
]
METHODS["grnatlas.Model.dose_response"]["notes"] = [
    "This is a held-state production curve, not a steady-state continuation or a simulation of the whole network."
]
METHODS["grnatlas.Model.dose_response"]["parameters"] = {
    "signals": (
        "dict or None",
        "Other held external-input levels keyed by input ID; unspecified inputs are zero.",
    )
}
member(
    "grnatlas.Model",
    "equilibria",
    "Search for physical equilibria at constant input levels.",
    "list[Equilibrium] — distinct accepted roots with local stability.",
    notes=[
        "Additional keyword arguments are forwarded to analysis.equilibria(); tolerance controls residual acceptance."
    ],
    seeAlso=["grnatlas.analysis.equilibria"],
)

for name, summary, returns in [
    (
        "network",
        "Read an independent editable copy of the experiment's network.",
        "Network — a builder independent of this experiment.",
    ),
    (
        "protocols",
        "Read all named external-input schedules.",
        "dict[str, Protocol] — an independent schedule mapping.",
    ),
    (
        "signal",
        "Read the conventional S-input schedule.",
        "Protocol — the S schedule, or a zero constant when S is absent.",
    ),
    (
        "process",
        "Read the selected solver-process specification.",
        "dict — a copy of the process configuration.",
    ),
    (
        "metadata",
        "Read user metadata associated with the experiment.",
        "dict — an independent metadata copy.",
    ),
    (
        "with_initial",
        "Return an experiment with a new initial state.",
        "Experiment — a copy with one explicitly specified start.",
    ),
    (
        "with_settings",
        "Return an experiment with updated numerical settings.",
        "Experiment — a validated copy.",
    ),
    (
        "with_signal",
        "Replace or update one external-input schedule.",
        "Experiment — a copy with the updated protocol.",
    ),
    (
        "with_starts",
        "Set explicit initial states or generate seeded starts.",
        "Experiment — a copy with the requested initial-state ensemble.",
    ),
    (
        "parameter_vector",
        "Read ordered parameter coordinates for external workflows.",
        "tuple[tuple[str, ...], ndarray] — stable paths and their numerical values.",
    ),
    (
        "with_vector",
        "Replace model parameters from ordered coordinates.",
        "Experiment — a validated copy with the supplied parameter vector.",
    ),
    (
        "from_json",
        "Restore an experiment from validated JSON text.",
        "Experiment — a complete replayable specification.",
    ),
    (
        "from_dict",
        "Restore an experiment from a supported shared schema.",
        "Experiment — a complete replayable specification.",
    ),
    (
        "to_dict",
        "Serialize the experiment to a compatible shared schema.",
        "dict — a complete experiment payload.",
    ),
    (
        "to_json",
        "Serialize a complete replayable experiment as JSON.",
        "str — formatted JSON with finite numerical values.",
    ),
    (
        "save",
        "Write a complete experiment specification to a JSON file.",
        "None — the payload is written to path.",
    ),
    (
        "to_python",
        "Generate a standalone Python replay or builder script.",
        "str — runnable Python source for the exact experiment.",
    ),
]:
    member("grnatlas.Experiment", name, summary, returns)
member(
    "grnatlas.Experiment",
    "with_parameters",
    "Replace parameters by their stable model coordinates.",
    "Experiment — an independently validated copy.",
    parameters={
        "values": ("dict[str, float]", "Stable Model.parameters() paths mapped to new values.")
    },
    examples=[
        example(
            "Change a production rate",
            'import grnatlas as ga\n\nexperiment = ga.preset("constitutive")\nchanged = experiment.with_parameters({"genes.x.rate": 5})\nresult = changed.run()',
        )
    ],
    seeAlso=["grnatlas.Model.parameters", "grnatlas.Experiment.with_vector"],
)
member(
    "grnatlas.Experiment",
    "with_process",
    "Choose deterministic, discrete, or diffusion dynamics.",
    "Experiment — a copy configured for the selected process.",
    parameters={
        "kind": (
            "{'ode', 'ssa', 'cle'}",
            "ODE integration, Gillespie direct SSA, or the chemical Langevin approximation.",
        )
    },
    notes=[
        "SSA and CLE require scale={state_id: counts_per_model_unit} for every state. Explicit reaction models require scales of one.",
        "Optional initial_counts supplies exact integer counts. SSA accepts max_events; CLE accepts a positive step. Selecting ode resets the replicate count to one.",
        "CLE is a diffusion approximation, not an exact jump process. Boundary corrections are reported in result metadata.",
    ],
    examples=[example("Select a discrete process", SSA)],
    seeAlso=["grnatlas.ReactionNetwork", "grnatlas.Experiment.run"],
)
member(
    "grnatlas.Experiment",
    "compatibility",
    "Check whether a target representation preserves this experiment.",
    "dict — supported flag and explicit reasons for incompatibility.",
    parameters={"target": ("str", "v1, browser, grn-atlas/1, v2, python, grn-atlas/2, or sbml.")},
    notes=[
        "Check compatibility before requesting an export to an older or narrower representation."
    ],
    seeAlso=["grnatlas.Experiment.to_sbml", "grnatlas.Experiment.to_json"],
)
member(
    "grnatlas.Experiment",
    "run",
    "Simulate the experiment with its recorded model and settings.",
    "Result for one run; Ensemble for multiple starts or replicates.",
    description="Each realization receives a reproducible identity and random stream. Input discontinuities are treated explicitly, and complete numerical trajectories remain available independently of any plotted view.",
    parameters={
        "seed": (
            "int or None",
            "Override the stored random seed for this run. None uses the experiment's seed.",
        )
    },
    notes=[
        "Keyword options: cancelled (callable), progress (callable), retain_events (bool), on_error ('raise' or 'record'), and run_indices (selected flattened run indices).",
        "retain_events=True stores the exact SSA jump history for observation at arbitrary times. Event histories consume memory in proportion to the number of jumps.",
        "ODE runs use adaptive integration; SSA uses integer counts; CLE uses a discretized diffusion approximation.",
    ],
    examples=[example("Simulate a preset", PRESET), example("Retain an SSA event history", SSA)],
    seeAlso=["grnatlas.Result", "grnatlas.Ensemble", "grnatlas.Experiment.with_process"],
)
member(
    "grnatlas.Experiment",
    "to_notebook",
    "Generate a notebook that rebuilds and runs this experiment.",
    "nbformat.NotebookNode — also saved when path is supplied.",
    extra="notebook",
    parameters={"path": ("str or pathlib.Path or None", "Optional destination .ipynb file.")},
)
member(
    "grnatlas.Experiment",
    "to_sbml",
    "Export the supported deterministic SBML RateRule profile.",
    "str — SBML Level 3 Version 2 XML, also saved when path is supplied.",
    extra="sbml",
    parameters={"path": ("str or pathlib.Path or None", "Optional destination .xml file.")},
    notes=[
        "Profile 1 requires deterministic dynamics, constant inputs, one initial state, and dimensionless units. Unsupported semantics raise a validation error.",
        "The file carries an Atlas source annotation. Editable import checks that this annotation still agrees with the serialized mathematics.",
    ],
    seeAlso=["grnatlas.inspect_sbml", "grnatlas.load_sbml"],
)

for name, summary, returns in [
    (
        "from_dict",
        "Construct a protocol from a validated field dictionary.",
        "Protocol — an immutable schedule.",
    ),
    (
        "to_dict",
        "Copy protocol fields into a serializable dictionary.",
        "dict — points are represented as lists.",
    ),
    (
        "continuous",
        "Check whether the schedule is a continuous linear ramp.",
        "bool — True for increasing and decreasing schedules.",
    ),
    (
        "value",
        "Evaluate the right-continuous input level at a time.",
        "float — input level in the protocol's units.",
    ),
    (
        "cuts",
        "List schedule discontinuities strictly inside a simulation interval.",
        "list[float] — sorted, unique interior boundaries.",
    ),
]:
    member("grnatlas.Protocol", name, summary, returns)
member(
    "grnatlas.Settings",
    "grid",
    "Construct the bounded output grid, including the exact final time.",
    "ndarray — increasing times from zero through duration.",
)
for name, summary, returns in [
    (
        "ids",
        "Read stable state IDs in trajectory column order.",
        "tuple[str, ...] — model state identifiers.",
    ),
    (
        "units",
        "Read unit labels for the trajectory columns.",
        "tuple[str, ...] — model state units.",
    ),
    (
        "to_csv",
        "Export the full sampled trajectory with inputs and run identity.",
        "None — writes a CSV file.",
    ),
    (
        "to_npz",
        "Save numerical arrays and replay metadata in a compressed archive.",
        "None — writes a NumPy .npz archive.",
    ),
]:
    member("grnatlas.Result", name, summary, returns)
member(
    "grnatlas.Result",
    "series",
    "Select one trajectory by stable ID or unique display name.",
    "ndarray — read-only values with shape (n_time,).",
    parameters={"state": ("str", "State ID or unambiguous display name.")},
)
member(
    "grnatlas.Result",
    "observe",
    "Select, rename, and sample latent state trajectories.",
    "Observation — values, validity mask, units, and latent-state mapping.",
    notes=[
        "Keyword options times and valid are forwarded to observations.observe(). Continuous trajectories use linear interpolation of stored samples. SSA uses right-continuous retained events or exact output times."
    ],
    seeAlso=["grnatlas.observations.observe"],
)
member(
    "grnatlas.Result",
    "plot",
    "Access plotting methods bound to this result.",
    "ResultPlot — lazy Matplotlib plotting facade.",
    extra="plot",
    seeAlso=["grnatlas.plotting.ResultPlot"],
)
member(
    "grnatlas.Ensemble",
    "values",
    "Stack successful runs on an aligned time grid.",
    "ndarray — shape (n_run, n_time, n_state).",
)
member(
    "grnatlas.Ensemble",
    "quantiles",
    "Compute per-time, per-state quantiles across successful runs.",
    "ndarray — shape (n_probability, n_time, n_state).",
    notes=[
        "Raises ValidationError if failures remain or successful runs do not share a time grid."
    ],
)
member(
    "grnatlas.Ensemble",
    "to_csv",
    "Export all successful trajectories with start and replicate identity.",
    "None — writes a CSV file.",
)
member(
    "grnatlas.analysis.Features",
    "to_dict",
    "Convert features to a serializable dictionary.",
    "dict — NumPy arrays become lists.",
)
member(
    "grnatlas.analysis.Features",
    "vector",
    "Build versioned numerical descriptors with a validity mask.",
    "dict — version, values, valid, label, and reason.",
    notes=[
        "The vector concatenates mean, variance, amplitude, period, and residual. An unavailable period is NaN and has a false validity entry."
    ],
)
for name, summary, returns in [
    (
        "replay",
        "Run the exact experiment recorded at a study point.",
        "Result or Ensemble — a fresh simulation.",
    ),
    (
        "counts",
        "Count every classification, including failed and unresolved points.",
        "dict[str, int] — total and counts by status.",
    ),
    (
        "save",
        "Save the sampling design, summaries, and replayable experiments.",
        "None — writes grn-atlas-study/1 JSON without full trajectory arrays.",
    ),
    (
        "load",
        "Restore saved study summaries and experiment specifications.",
        "Study — records that can be replayed to regenerate trajectories.",
    ),
]:
    member("grnatlas.analysis.study.Study", name, summary, returns)
member(
    "grnatlas.ReactionNetwork",
    "species",
    "Declare a species with explicit count units.",
    "ReactionNetwork — this builder, for chaining.",
    parameters={
        "initial": (
            "float",
            "Nonnegative initial amount; discrete simulation requires exact integer counts.",
        )
    },
)
member(
    "grnatlas.ReactionNetwork",
    "reaction",
    "Add an explicit mass-action reaction channel.",
    "ReactionNetwork — this builder, for chaining.",
    parameters={
        "rate": (
            "float",
            "Nonnegative rate constant under the declared falling-factorial, unit-volume convention.",
        )
    },
)
member(
    "grnatlas.plotting.ResultPlot",
    "timeseries",
    "Plot every state against time.",
    "matplotlib.axes.Axes — the time-series plot.",
    extra="plot",
)
for name, summary in [
    ("phase", "Plot a trajectory in a two-state phase plane."),
    ("phase3d", "Plot a static trajectory in three-state phase space."),
]:
    member(
        "grnatlas.plotting.ResultPlot",
        name,
        summary,
        "matplotlib.axes.Axes — the phase plot.",
        extra="plot",
        parameters={
            axis: (
                "str",
                "State ID or unique display name; each axis must select a different state.",
            )
            for axis in ("x", "y", "z")
        },
    )
member(
    "grnatlas.plotting.ResultPlot",
    "distributions",
    "Plot histograms of late trajectory samples.",
    "matplotlib.axes.Axes — overlaid state histograms.",
    extra="plot",
    notes=[
        "Samples come from the second half of one trajectory and are temporally correlated. These are not distributions over independent replicates."
    ],
)
member(
    "grnatlas.notebook.Editor",
    "experiment",
    "Read or replace the editor's complete experiment.",
    "Experiment — the current snapshot.",
    notes=[
        "Assign an Experiment to load a new circuit and refresh the widget. Assignment clears previous displayed results."
    ],
)
member(
    "grnatlas.notebook.Editor",
    "to_python",
    "Generate Python source from the current editor state.",
    "str — runnable replay or builder code.",
)
member(
    "grnatlas.notebook.Editor",
    "close",
    "Cancel outstanding work and release the widget executor.",
    "None.",
)

FUNCTIONS = {
    "grnatlas.preset": {
        "source": ("presets", "preset"),
        "group": "core",
        "summary": "Load a ready-to-run circuit or published AC–DC parameter set.",
        "parameters": {
            "name": (
                "str or int",
                "Preset key, display name, zero-based index (0–10), or an AC–DC reference ID such as HHHH.",
            )
        },
        "returns": "Experiment — a complete preset with model, protocol, initial state, and numerical settings.",
        "notes": [
            "Keys: repressilator, toggle, constitutive, positive, negative, mutual_activation, coherent, incoherent, acdc, dual, and blank.",
            "The blank preset has no genes; add a circuit before simulation.",
        ],
        "examples": [example("Run your first experiment", PRESET)],
        "seeAlso": ["grnatlas.Experiment", "grnatlas.editor"],
    },
    "grnatlas.editor": {
        "source": ("__init__", "editor"),
        "group": "visualization",
        "summary": "Open an interactive circuit editor in Jupyter.",
        "description": "Draw and connect genes, choose regulatory mechanisms, tune parameters, simulate, and explore trajectories. Export the resulting experiment as executable Python for further analysis.",
        "parameters": {
            "experiment": (
                "Experiment or None",
                "Experiment to open. None starts with a blank circuit.",
            )
        },
        "returns": "Editor — display it as the last expression of a notebook cell.",
        "extra": "notebook",
        "examples": [
            example("Start a new circuit", "import grnatlas as ga\n\neditor = ga.editor()\neditor"),
            example(
                "Explore an existing experiment",
                'import grnatlas as ga\n\neditor = ga.editor(ga.preset("repressilator"))\neditor',
            ),
        ],
        "notes": [
            "Requires the notebook extra and a running Jupyter kernel. The current experiment is available as editor.experiment; accepted simulation data are available as editor.result."
        ],
        "seeAlso": ["grnatlas.notebook.Editor", "grnatlas.Experiment.to_python"],
    },
    "grnatlas.analyse": {
        "source": ("analysis", "analyse"),
        "group": "analysis",
        "summary": "Describe a trajectory and conservatively classify its dynamics.",
        "description": "Computes late-window statistics and tests for an attracting equilibrium, damped approach, or persistent cycles. A reason accompanies every label, including unresolved outcomes.",
        "returns": "Features — statistics, label, period when available, and interpretation.",
        "notes": [
            "Oscillatory labels require at least four consistent late-cycle intervals and adequate sampling; they do not prove an asymptotic limit cycle.",
            "Stochastic trajectories and time-varying driven systems retain descriptive statistics but are not assigned deterministic autonomous-attractor labels.",
        ],
        "examples": [
            example(
                "Read the classification and its evidence",
                'import grnatlas as ga\n\nresult = ga.preset("constitutive").run()\nfeatures = ga.analyse(result)\nprint(features.label)\nprint(features.note)',
            )
        ],
        "seeAlso": ["grnatlas.analysis.Features", "grnatlas.analysis.equilibria"],
    },
    "grnatlas.sweep": {
        "source": ("analysis.study", "sweep"),
        "group": "analysis",
        "summary": "Run a replayable grid or sampled parameter study.",
        "parameters": {
            "design": (
                "{'grid', 'uniform', 'lhs', 'sobol'}",
                "Cartesian grid, uniform random sampling, Latin hypercube, or scrambled Sobol sampling.",
            )
        },
        "returns": "Study — design, exact experiments, outcomes, and failure records.",
        "notes": [
            "Use stable Model.parameters() paths, or signal.<input ID>.level for a constant input. AC–DC paths stay in their existing log10 coordinates.",
            "Studies run serially and are limited to 10,000 points. Use one explicit starting state. A reverse input sweep carries each endpoint forward and holds the upper level twice.",
        ],
        "examples": [
            example(
                "Sweep a production rate",
                'import grnatlas as ga\n\nstudy = ga.sweep(\n    ga.preset("constitutive"),\n    {"genes.x.rate": [2, 5, 10]},\n)\nprint(study.counts())',
            )
        ],
        "seeAlso": [
            "grnatlas.analysis.study.Study",
            "grnatlas.Model.parameters",
            "grnatlas.basins",
        ],
    },
    "grnatlas.basins": {
        "source": ("analysis.study", "basins"),
        "group": "analysis",
        "summary": "Explore endpoint basins from explicitly supplied initial states.",
        "returns": "Study — outcomes and clustered equilibrium representatives.",
        "notes": [
            "The result describes observed attraction from finite starts. It cannot establish that all attractors have been found. Failed and unresolved runs remain part of the recorded design."
        ],
        "examples": [
            example(
                "Probe both sides of a toggle",
                'import grnatlas as ga\n\nstudy = ga.basins(\n    ga.preset("toggle"),\n    starts=[[0.1, 5], [5, 0.1], [1, 1]],\n)\nprint(study.counts())',
            )
        ],
        "seeAlso": ["grnatlas.analysis.study.Study", "grnatlas.analysis.equilibria"],
    },
    "grnatlas.compare": {
        "source": ("analysis.study", "compare"),
        "group": "analysis",
        "summary": "Compare trajectories under explicitly matched conditions.",
        "returns": "dict — per-state RMS, maximum absolute gap, both results, features, and matching metadata.",
        "notes": [
            "Output grids, protocols, and units must match. Initial observable states must also match unless match_initial=False is explicitly supplied.",
            "RMS is phase-sensitive on matched time samples; it is not a phase-invariant distance between oscillators.",
        ],
        "examples": [
            example(
                "Compare a changed production rate",
                'import grnatlas as ga\n\nleft = ga.preset("constitutive")\nright = left.with_parameters({"genes.x.rate": 5})\ncomparison = ga.compare(left, right)\nprint(comparison["rms"])',
            )
        ],
        "seeAlso": ["grnatlas.Experiment.with_parameters", "grnatlas.analyse"],
    },
    "grnatlas.analysis.equilibria": {
        "source": ("analysis", "equilibria"),
        "group": "analysis",
        "summary": "Find nonnegative roots and assess their local stability.",
        "parameters": {
            "level": (
                "float or dict",
                "Constant external-input level, or a mapping from input IDs to levels.",
            )
        },
        "returns": "list[Equilibrium] — deduplicated roots passing the physical-state and residual checks.",
        "notes": [
            "Default seeds form a small grid up to three states and a seeded sample in higher dimensions. Supply explicit seeds to investigate additional regions."
        ],
        "examples": [
            example(
                "Find stable and unstable toggle equilibria",
                'import grnatlas as ga\n\nroots = ga.preset("toggle").model.equilibria()\nfor root in roots:\n    print(root.x, root.stability)',
            )
        ],
        "seeAlso": ["grnatlas.analysis.Equilibrium", "grnatlas.Model.equilibria"],
    },
    "grnatlas.analysis.jacobian": {
        "source": ("analysis", "jacobian"),
        "group": "analysis",
        "summary": "Estimate a vector-field Jacobian by finite differences.",
        "returns": "ndarray — square derivative matrix in state order.",
        "notes": [
            "Uses centered differences away from zero and a one-sided stencil near the nonnegative-state boundary."
        ],
        "seeAlso": ["grnatlas.analysis.equilibria"],
    },
    "grnatlas.analysis.study.sensitivity": {
        "source": ("analysis.study", "sensitivity"),
        "group": "analysis",
        "summary": "Estimate local trajectory sensitivity with a refinement check.",
        "returns": "dict — parameter, derivative array, refinement_gap, and relative_step.",
        "notes": [
            "Uses central differences at two step sizes. The baseline parameter must be positive, and perturbations must stay inside its physical bounds."
        ],
        "seeAlso": ["grnatlas.Model.parameters", "grnatlas.sweep"],
    },
    "grnatlas.analysis.study.local_hill_match": {
        "source": ("analysis.study", "local_hill_match"),
        "group": "analysis",
        "summary": "Match a local Hill response to an AC–DC production curve.",
        "parameters": {
            "signal": (
                "float",
                "Constant inducer level at which to match the X production response.",
            )
        },
        "returns": "dict — peak, k, n, signal, and the matching criterion.",
        "notes": [
            "Matches peak, half maximum, and midpoint log slope. This is a local response approximation, not a global equivalence of the dynamical systems."
        ],
        "seeAlso": ["grnatlas.Model.dose_response", "grnatlas.compare"],
    },
    "grnatlas.observations.observe": {
        "source": ("observations", "observe"),
        "group": "results",
        "summary": "Map latent trajectories to named, sampled observations.",
        "returns": "Observation — sampled values, validity, source IDs, and units.",
        "notes": [
            "Continuous trajectories are linearly interpolated from stored samples, not from solver dense output.",
            "SSA observations use right-continuous retained events. Without event retention, requested times must exactly match recorded sample times.",
        ],
        "seeAlso": ["grnatlas.Result.observe", "grnatlas.observations.Observation"],
    },
    "grnatlas.regulation.hill": {
        "source": ("regulation", "hill"),
        "group": "regulation",
        "summary": "Evaluate a scalar Hill activation or repression gate.",
        "returns": "float — regulatory activity between zero and one.",
        "notes": [
            "Activation is zⁿ / (kⁿ + zⁿ); repression is its complement. Supply positive k and n."
        ],
        "seeAlso": ["grnatlas.Network.activate", "grnatlas.Network.repress"],
    },
    "grnatlas.regulation.occupancy": {
        "source": ("regulation", "occupancy"),
        "group": "regulation",
        "summary": "Evaluate the activity-weighted equilibrium binding partition.",
        "returns": "float — normalized promoter activity.",
        "notes": [
            "State weights are normalized in log space. Use a validated state table with a positive unbound-state weight so zero-input activity is defined."
        ],
        "seeAlso": [
            "grnatlas.regulation.cooperative_pair",
            "grnatlas.regulation.independent_sites",
        ],
    },
    "grnatlas.regulation.cooperative_pair": {
        "source": ("regulation", "cooperative_pair"),
        "group": "regulation",
        "summary": "Construct a two-activator cooperative occupancy model.",
        "returns": "dict — an occupancy law accepted by Network.regulate().",
        "notes": [
            "Only the jointly bound state is active. At ka=kb=1, omega=9, and both concentrations equal to one, the activity is 9/(1+1+1+9)=0.75."
        ],
        "examples": [
            example(
                "Define a cooperative promoter",
                'import grnatlas as ga\nfrom grnatlas.regulation import cooperative_pair\n\nnetwork = ga.Network("Cooperative promoter")\nnetwork.input("a").input("b").gene("reporter")\nnetwork.regulate("reporter", cooperative_pair("a", "b", omega=9))\nexperiment = ga.Experiment(network, protocols={\n    "a": ga.Protocol(level=1),\n    "b": ga.Protocol(level=1),\n})\nresult = experiment.run()',
            )
        ],
        "seeAlso": ["grnatlas.Network.regulate", "grnatlas.regulation.occupancy"],
    },
    "grnatlas.regulation.independent_sites": {
        "source": ("regulation", "independent_sites"),
        "group": "regulation",
        "summary": "Enumerate independent one-site binding configurations.",
        "parameters": {
            "logic": (
                "{'and', 'or'}",
                "Activity requires all sites to be occupied (and) or at least one site (or).",
            )
        },
        "returns": "dict — a complete occupancy law with 2**N binding configurations.",
        "notes": [
            "State enumeration is exact and bounded. No configurations are silently truncated."
        ],
        "seeAlso": [
            "grnatlas.regulation.cooperative_pair",
            "grnatlas.regulation.mutually_exclusive",
        ],
    },
    "grnatlas.regulation.mutually_exclusive": {
        "source": ("regulation", "mutually_exclusive"),
        "group": "regulation",
        "summary": "Construct competition for a single binding site.",
        "returns": "dict — an occupancy law with no simultaneously bound regulators.",
        "seeAlso": ["grnatlas.regulation.independent_sites"],
    },
    "grnatlas.regulation.polymerase_recruitment": {
        "source": ("regulation", "polymerase_recruitment"),
        "group": "regulation",
        "summary": "Enumerate regulator binding with explicit polymerase recruitment.",
        "returns": "dict — an occupancy recipe with polymerase-bound active states.",
        "notes": [
            "A bound regulator changes polymerase affinity by its recruitment factor. Excluded regulators forbid the polymerase-bound configuration."
        ],
        "seeAlso": ["grnatlas.regulation.occupancy", "grnatlas.Network.regulate"],
    },
    "grnatlas.reactions.telegraph": {
        "source": ("reactions", "telegraph"),
        "group": "reactions",
        "summary": "Build an explicit two-state promoter with reporter production.",
        "returns": "ReactionNetwork — off, on, and reporter species with switching, production, and decay channels.",
        "notes": [
            "Switching rates are constant and supplied explicitly; promoter-copy number is conserved by the switching channels."
        ],
        "seeAlso": ["grnatlas.ReactionNetwork", "grnatlas.Experiment.with_process"],
    },
    "grnatlas.plotting.topology": {
        "source": ("plotting", "topology"),
        "group": "visualization",
        "summary": "Draw a compiled network's genes, inputs, and regulatory edges.",
        "returns": "matplotlib.axes.Axes — the topology drawing.",
        "extra": "plot",
        "seeAlso": ["grnatlas.Network.plot", "grnatlas.plotting.ResultPlot"],
    },
    "grnatlas.load": {
        "source": ("experiment", "load"),
        "group": "io",
        "summary": "Restore a complete experiment from a saved JSON file.",
        "returns": "Experiment — validated model, protocols, starts, settings, and process.",
        "seeAlso": ["grnatlas.Experiment.save", "grnatlas.Experiment.from_json"],
    },
    "grnatlas.inspect_sbml": {
        "source": ("io.sbml", "inspect_sbml"),
        "group": "io",
        "summary": "Inspect an SBML document without inferring editable wiring.",
        "returns": "dict — validity, level/version, species, counts of rules/reactions/events, warnings, and annotation presence.",
        "extra": "sbml",
        "notes": [
            "editable_profile reports the presence of the Atlas annotation. load_sbml() performs the stronger mathematical-consistency check required for editable import."
        ],
        "seeAlso": ["grnatlas.load_sbml", "grnatlas.Experiment.to_sbml"],
    },
    "grnatlas.load_sbml": {
        "source": ("io.sbml", "load_sbml"),
        "group": "io",
        "summary": "Restore an editable experiment from a consistent Atlas SBML export.",
        "returns": "Experiment — reconstructed from a verified Atlas source annotation.",
        "extra": "sbml",
        "notes": [
            "Imports the supported Level 3 Version 2 RateRule profile. Arbitrary MathML is not reverse-engineered into a regulatory graph.",
            "Rejects files whose mathematics, parameters, initial conditions, units, or ID map conflict with the embedded source.",
        ],
        "seeAlso": ["grnatlas.inspect_sbml", "grnatlas.Experiment.to_sbml"],
    },
}

METHODS["grnatlas.Experiment.with_initial"]["parameters"] = {
    "initial": (
        "array-like or dict",
        "Nonnegative state in model order, or a mapping from state IDs or unique names to values.",
    )
}

METHODS["grnatlas.Model.resolve"]["parameters"] = {
    "name": (
        "str",
        "Stable state ID or an unambiguous display name. Ambiguous names raise ValidationError.",
    )
}
METHODS["grnatlas.Network.add_module"]["parameters"] = {
    "name": (
        "str",
        "Unique module namespace without dots. Copied IDs take the form namespace.original_id.",
    )
}
METHODS["grnatlas.Network.gene"]["parameters"]["name"] = (
    "str or None",
    "Display name. None uses the stable gene ID.",
)
METHODS["grnatlas.Model.equilibria"]["parameters"] = {
    "level": (
        "float or dict",
        "Constant input level, or a mapping from external-input IDs to levels.",
    )
}

# Factory options are shared by all four animation views.
CLASSES.update(
    {
        "grnatlas.plotting.animation.ResultAnimation": {
            "source": ("plotting.animation", "ResultAnimation"),
            "group": "visualization",
            "summary": "Animated time traces and 2D/3D phase trajectories.",
            "description": "Access through result.animate. Replay a completed simulation with a uniform model-time clock, moving markers, optional recent trails, and fixed axes. A dashboard synchronizes time traces and a phase view. Requires a source install from main with the plot extra. The 0.1.0 wheel does not include animation.",
            "extra": "plot",
            "returns": "ResultAnimation — animation factories bound to a single result.",
            "examples": [
                example(
                    "Export a short oscillator replay",
                    'import grnatlas as ga\n\nresult = ga.preset("repressilator").run()\nmovie = result.animate.dashboard("X", "Y", "Z", duration=1, fps=4, trail=2, font="STIXGeneral", font_size=11)\nmovie.save("oscillator.gif")\nmovie.close()',
                )
            ],
            "notes": [
                "Playback does not stream the solver. Continuous states interpolate stored samples; paths retain original samples between frames. SSA requires run(retain_events=True) and uses right-continuous jumps.",
                "The paper and dark styles default to STIXGeneral serif text and Computer Modern math, as in SciencePlots' no-latex typography. They do not change global Matplotlib settings. Choose an installed family such as 'Times New Roman', with font_size in points. An ordered fallback list selects the first installed font. Use style=None to inherit an external style such as SciencePlots.",
                "Common font families automatically match math lettering. Set math_fontset explicitly to override it. Fonts persist when exporting after leaving a style context; omit all font options to preserve the caller's typography with style=None.",
            ],
            "seeAlso": [
                "grnatlas.Result.animate",
                "grnatlas.plotting.animation.TrajectoryAnimation",
            ],
        },
        "grnatlas.plotting.animation.TrajectoryAnimation": {
            "source": ("plotting.animation", "TrajectoryAnimation"),
            "group": "visualization",
            "summary": "A scientific replay with display, export, and still-frame helpers.",
            "description": "Created by result.animate methods. Keep this object alive during GUI playback. Use save() for GIF/HTML/MP4, to_jshtml() for a notebook player, snapshot() for a publication still, and close() when finished.",
            "extra": "plot",
            "parameters": {
                "figure": ("matplotlib.figure.Figure", "Figure created by the animation factory."),
                "axes": ("sequence of Axes", "One axis, or synchronized time and phase axes."),
                "frame_times": ("ndarray", "Uniformly spaced model-time values for playback."),
                "update": (
                    "callable",
                    "Factory-provided function that draws the requested model time.",
                ),
                "fps": ("int", "Playback frames per second."),
                "repeat": ("bool", "Whether GUI, HTML and GIF playback should loop."),
            },
            "attributes": [
                (
                    "figure",
                    "matplotlib.figure.Figure",
                    "Customize labels or save publication stills.",
                ),
                ("axes", "tuple of Axes", "Time axis first, phase axis second in a dashboard."),
                (
                    "animation",
                    "matplotlib.animation.FuncAnimation",
                    "Underlying Matplotlib animation.",
                ),
                ("frame_times", "ndarray", "Read-only playback times in model units."),
                ("fps", "int", "Playback frame rate."),
                ("repeat", "bool", "Loop setting for GUI, HTML and GIF playback."),
            ],
            "seeAlso": ["grnatlas.plotting.animation.ResultAnimation"],
        },
    }
)
member(
    "grnatlas.Result",
    "animate",
    "Access time-trace, 2D/3D phase, and synchronized animation factories.",
    "ResultAnimation — lazy animation facade; rendering requires the plot extra.",
    extra="plot",
    seeAlso=["grnatlas.plotting.animation.ResultAnimation"],
)
_ANIMATION_OPTIONS = (
    "Shared keyword options: fps=30 (integer 1–120; GIF at most 100), duration=8 (playback seconds), "
    "time_range=None (full result, or start/end model times), trail=None (all history, or positive model-time duration), "
    "context=True (faint complete trajectory, including future points), style='paper' ('dark' or None), "
    "font=None (STIXGeneral in built-in themes; inherited with style=None), or a font name/fallback list, "
    "font_size=None (positive base size in points), math_fontset=None (automatic/inherited, or cm/stix/stixsans/dejavuserif/dejavusans/custom), "
    "figsize=None (inches; 11 × 4.6 dashboard, 6.6 × 4.8 otherwise), dpi=120, title=None, repeat=True, elev=25, azim=45. "
    "Frame count is max(2, round(duration * fps)), limited to 10,000. Endpoints are included. "
    "Time traces require matching state units; phase axes carry their own units."
)
for name, summary in [
    ("timeseries", "Animate selected states against model time."),
    ("phase", "Animate a two-state phase trajectory."),
    ("phase3d", "Animate a three-state phase trajectory with a fixed camera."),
    ("dashboard", "Synchronize time traces with a 2D or 3D phase view."),
]:
    member(
        "grnatlas.plotting.animation.ResultAnimation",
        name,
        summary,
        "TrajectoryAnimation — figure, frame clock, player, and export helpers.",
        extra="plot",
        parameters={
            "states": (
                "str, sequence of str, or None",
                "State IDs or unique display names; None selects every state.",
            ),
            "kwargs": ("keyword arguments", _ANIMATION_OPTIONS),
            **{
                axis: (
                    "str or None" if axis == "z" and name == "dashboard" else "str",
                    "Distinct state ID or unique display name. Omit dashboard z for a 2D phase view.",
                )
                for axis in ("x", "y", "z")
            },
        },
        notes=[_ANIMATION_OPTIONS],
        seeAlso=[
            "grnatlas.plotting.animation.ResultAnimation",
            "grnatlas.plotting.animation.TrajectoryAnimation",
        ],
    )
member(
    "grnatlas.plotting.animation.TrajectoryAnimation",
    "save",
    "Export a GIF, embedded HTML player, or MP4.",
    "pathlib.Path — the written file.",
    extra="plot",
    parameters={
        "path": (
            "str or Path",
            "Destination ending in .gif, .html, or .mp4; parent directory must exist.",
        ),
        "dpi": (
            "float or None",
            "Positive raster resolution for GIF/MP4; None uses the figure's DPI. Set HTML DPI at construction.",
        ),
    },
    notes=[
        "GIF uses Pillow and cumulative centisecond rounding. HTML embeds every frame and offline playback controls. MP4 requires FFmpeg with H.264; no external encoder is required for GIF/HTML.",
        "GIF and HTML retain rendered frames in memory. Use shorter duration, lower fps/DPI, or streaming MP4 for large movies. HTML never silently truncates at the default Matplotlib embedding limit.",
    ],
)
member(
    "grnatlas.plotting.animation.TrajectoryAnimation",
    "to_jshtml",
    "Create an embedded notebook player with a time slider.",
    "str — HTML suitable for IPython.display.HTML.",
    extra="plot",
    notes=[
        "Display with display(HTML(movie.to_jshtml())), then movie.close() to release the separate Matplotlib figure. Matplotlib caches HTML; create a fresh movie after style changes."
    ],
)
member(
    "grnatlas.plotting.animation.TrajectoryAnimation",
    "snapshot",
    "Pause on a selected model time and return the figure for still export.",
    "matplotlib.figure.Figure — save as PDF, SVG, or PNG with savefig().",
    extra="plot",
    parameters={
        "time": (
            "float or None",
            "Model time inside the animated interval; None selects its endpoint.",
        )
    },
)
member(
    "grnatlas.plotting.animation.TrajectoryAnimation",
    "show",
    "Play from the beginning in a Matplotlib GUI window.",
    extra="plot",
    notes=["Requires an interactive GUI backend. In Jupyter, use the HTML player instead."],
)
member(
    "grnatlas.plotting.animation.TrajectoryAnimation",
    "close",
    "Stop playback and release the Matplotlib figure.",
    extra="plot",
)
