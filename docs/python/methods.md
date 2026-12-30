# Models, sampling and interpretation

## Regulatory mechanisms

Hill activation is `z^n / (K^n + z^n)` and repression is its complement. A target combines gates using AND (product), OR (one minus the product of complements), or mean. No incoming gates gives full constitutive production. Each continuous gene follows `dx/dt = basal + rate × response − decay × x`. The implementation evaluates bounded ratios to avoid overflow for large concentrations or exponents.

Shifted Hill uses `1 + (fold − 1) × activation`. Its declared scaling is `rate`, so response is a fold change rather than a probability. It cannot be silently combined using probability-based OR.

Occupancy takes the activity-weighted mean of allowed binding configurations. Each state declares regulator multiplicities, a positive weight and activity between zero and one. Computation uses log weights and log-sum-exp; an unbound configuration ensures a defined zero-input limit. `cooperative_pair`, `independent_sites`, `mutually_exclusive` and `polymerase_recruitment` construct explicit state tables. Identical-site degeneracies in the published AC–DC conversion are included once. Enumeration refuses more than 4,096 configurations. Independent one-site binding can instead use factorised Hill gates with exponent one.

The fixed AC–DC presets retain their published equations. Their displayed wiring thresholds are decorative. `model.editable()` expands the exact occupancy configurations for general editing, including polymerase exclusion and the three independent repressor sites. It preserves the fixed model's derivatives and reference endpoints. A promoter's site count is not automatically its effective Hill exponent; see the local match in the occupancy tutorial.

Unit labels travel with states and inputs. Rate units use the declared state unit per model time; decay has inverse-time units. Connecting a module input requires equal unit labels and equal time conventions. Automatic unit conversion is outside this version. Fixed published examples are dimensionless.

## Time, events and solvers

`dt` is the observation interval, while `max_step`, `rtol` and `atol` control continuous integration. The final sample is exactly the requested duration. The deterministic solver splits at every step, pulse, periodic and piecewise discontinuity, including pulses narrower than the output grid. Input values are right-continuous; the preceding interval uses the previous input up to its endpoint. Continuous ramps are evaluated continuously.

Small negative ODE roundoff is recorded and clipped; material negative states fail. Invalid rates, too many output values, excessive evaluations and cancellation produce explicit errors. Limits are 250,000 reporting times, 3 million single-run values and 30 million ensemble values. Set solver controls for the model's timescale and refine them before interpreting phase drift.

Direct SSA requires positive expression-to-count scales for every state. Integer initial counts must be declared or follow exactly from concentration × scale; there is no implicit rounding. Birth and death hazards use these scales. Changing only `dt` leaves the generated event sequence unchanged. External piecewise-constant boundaries reset hazards, even during a zero-hazard interval. SSA rejects continuous ramps in this version.

Chemical Langevin simulation uses an explicit Itô Euler–Maruyama step, shared reaction noise, and linearly interpolated internal states at reporting times. A negative trial fails instead of reflecting or silently clipping the path. Low-copy regimes may fail or yield a poor approximation; use SSA there. Compare distributions and step refinements, not individual paths across solvers.

`ReactionNetwork` declares reactants, products and rate constants. Its explicit profile uses unit volume and count scales of one. Propensities use falling factorials **without** a hidden factorial divisor; the corresponding deterministic rate uses concentration powers. Promoter states are ordinary separately named species. An affinity does not supply binding/unbinding timescales. External protocols and mixed implicit Hill production are rejected for this reaction profile.

## Reading dynamical labels

| Label | Evidence and limitation |
| --- | --- |
| equilibrium | Small late variation and derivative residual, with compatible local stability. One start does not establish uniqueness. |
| damped | A transient whose amplitude decreases; refine the duration before calling its endpoint settled. |
| oscillatory | At least four complete late peak intervals, adequate sampling and consistent recurrence of the full state. It is finite-window evidence, not a proof of a limit cycle. |
| unresolved | Insufficient cycles, conflicting diagnostics, marginal behaviour or inadequate sampling. The reason remains attached to the record. |
| failed | No scientifically eligible trajectory. It stays separate from unresolved and from successful comparisons. |

The classifier uses the second half of the run and versioned features with validity masks. A nonconstant input is identified as forcing. The symmetric toggle state `(2,2)` is a saddle even though a trajectory started exactly there is constant. Root finding reports residuals, eigenvalues, conditioning and tolerance; a finite multistart search can miss other roots.

Sweeps store actual parameter values and starting states, including carried endpoints for increasing/decreasing holds. Reversal repeats the upper input for a full descending dwell. A direction-dependent gap alone does not identify a fold or Hopf bifurcation. Compare longer dwells and finer grids. General branch continuation is not included; the independent AC–DC continuation scripts remain the specialised reference.

Uniform, Latin-hypercube and Sobol designs are reproducible from saved coordinates. Sobol sample counts must be powers of two. AC–DC parameters named `log_...` are already base-10 coordinates. A perturbation design describes the chosen sampling distribution, not the prevalence of biological circuits. Comparisons require matching time grids, protocols, units and observed initial states, and report explicit observable IDs and a phase-sensitive RMS gap. Comparing different initial states requires the explicit `match_initial=False` option and is labelled in the returned record.

## Failures you can reproduce

```python
import grnatlas as ga

# No hidden count scale or rounding:
ga.preset("toggle").with_process("ssa")  # ValidationError: supply a count scale

# Unsupported stochastic input:
exp = ga.preset("constitutive").with_initial([0]).with_signal(type="increasing")
exp.with_process("ssa", scale={"x": 100})  # ValidationError: continuous ramps

# Unsupported SBML profile:
ga.preset("coherent").to_sbml()  # ValidationError: constant inputs required

# Missing occupancy assumptions:
net = ga.preset("acdc").model.editable()
net.edit_edge("z", "x")  # ValidationError: supply explicit binding assumptions

# Deliberate work limit:
ga.preset("toggle").with_settings(max_evaluations=1).run()  # SimulationError
```

These examples deliberately fail independently; run one at a time. `ga.ValidationError`, `ga.SimulationError` and `ga.CancelledError` allow callers to handle them without silently accepting partial results.
