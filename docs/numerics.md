# Numerical methods and validation

## Models

In the Hill model, expression and time are dimensionless. The reaction law for gene $i$ is

$$\dot{x}_i=b_i+\alpha_i F_i-\delta_i x_i.$$

The basal rate $b_i$ sets production with the regulated term off. The inducible rate $\alpha_i$ sets the extra production at saturation. Expression is lost at rate $\delta_i x_i$. Each incoming edge contributes a factor $h$ depending on the regulator level $z$, threshold $K>0$ and Hill coefficient $n>0$.

| Edge | Factor |
| --- | --- |
| Activation | $z^n/(K^n+z^n)$ |
| Repression | $K^n/(K^n+z^n)$ |

For AND gates, $F_i=\prod_j h_j$. OR uses $1-\prod_j(1-h_j)$. Mean regulation uses the arithmetic mean of the factors. A gene without incoming edges has $F_i=1$ under every rule. The two AC–DC variants use a separate promoter occupancy model, described in [AC–DC](acdc.md).

## Integration

The browser implements [Dormand–Prince 5(4)](https://doi.org/10.1016/0771-050X(80)90013-3). The state advances with the fifth-order estimate. The largest componentwise difference between estimates, divided by the corresponding absolute plus relative tolerance, controls step acceptance. The relative term scales with the larger magnitude at either end of the step. Tolerances control local errors. Cumulative phase drift can exceed them.

The solver lands on requested sample times, the final time and input discontinuities. Steps and pulses switch from zero to the configured level. Periodic pulses repeat after the configured period. Piecewise pairs hold each level until the next pair, with zero before the first pair. Increasing and decreasing inputs linearly traverse zero and the configured level over the run. Signal readouts at jumps use the new value. A step ending at a jump integrates the preceding level throughout.

Trial stages use non-negative expression. Steps with undershoots beyond the absolute tolerance are rejected, with smaller undershoots clipped to zero. Invalid values, exhausted step budgets and machine precision failures stop integration. Excessive internal work prompts a possible stiffness warning. This is an explicit solver. Refine tolerances and compare with an implicit solver for stiff systems.

## Interpreting a trace

The last half of the recorded samples supplies the mean, population variance, extrema and peak-to-trough amplitude. The residual is the largest absolute component of the final derivative. A changing input coupled to the model leaves the autonomous classification unresolved.

- **Equilibrium** requires a small residual and proximity to a locally stable non-negative root. Newton iterations use a finite-difference Jacobian, pivoted linear solves and backtracking. A real double-shift QR iteration estimates the eigenvalues. Eigenvalues with real parts within a relative margin of zero lead to an uncertain stability assessment unless an unstable direction is clear. The settling time is the first sample after which every coordinate stays within 1% of its root value plus $10^{-6}$.
- **Damped** means that detectable cycles shrink before the trajectory settles at a locally stable root.
- **Oscillatory** requires four complete late peak intervals, at least ten samples per mean period, consistent spacing and amplitudes, and comparable cycle means and ranges across the state vector. Frequency is the reciprocal of the estimated period. An observed periodic signal can still be a long transient.
- **Unresolved** covers insufficient sampling, continued drift and trajectories trapped on unstable or marginal roots. Extend the run, reduce the sampling interval and perturb initial conditions to test these cases.

A single converged trajectory establishes neither global stability nor the total number of attractors. A finite sweep can show history dependence without identifying a bifurcation. Report sweep resolution, dwell time, sampling distribution and initial conditions with any estimated fractions. See [Datseris, Rossi and Wagemakers (2023)](https://doi.org/10.1063/5.0159675) for background on basin-based analysis.

## Reproduce the checks

Run these commands from the repository root in an environment with Node.js and Python 3.10 or newer.

```sh
npm ci
npm test
python -m pip install numpy scipy
python research/validation/check.py
```

The Python check builds the TypeScript engine in memory using Vite and compares every sampled state with an independent implementation of the equations integrated by SciPy DOP853. The reference uses relative tolerance $10^{-12}$ and absolute tolerance $10^{-14}$. Constitutive expression has an exact analytic reference. The following results used NumPy 2.2.6 and SciPy 1.15.3, with output spacing 0.125 and browser absolute tolerance equal to 1% of its relative tolerance.

| Test | Duration | Browser relative tolerance | Largest absolute error |
| --- | ---: | ---: | ---: |
| Three-gene oscillator | 60 | 1e-7 | 1.56e-5 |
| Same oscillator, tighter tolerances | 60 | 1e-10 | 7.29e-9 |
| Same oscillator, longer observation | 180 | 1e-7 | 4.91e-5 |
| Damped ring | 120 | 1e-7 | 2.93e-7 |
| Toggle from either asymmetric start | 60 | 1e-7 | 9.96e-10 |
| Constitutive expression | 30 | 1e-7 | 2.67e-8 |

The symmetric toggle has two stable roots $(5+2\sqrt{6},5-2\sqrt{6})$ and its reflection, plus a saddle at $(2,2)$ with eigenvalues $0.6$ and $-2.6$. Tests verify all three. On four deterministic dense matrices of sizes 3, 5, 8 and 16, the largest matched eigenvalue discrepancy against NumPy was 1.54e-14. These checks cover selected cases. Near-degenerate spectra, tiny concentrations, unresolved narrow peaks and very slow transients need separate refinement.
