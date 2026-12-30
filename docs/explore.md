# Exploring a circuit

Open a circuit in **Simulator**, then choose **Explore**. A default study starts when the page becomes visible. Switching methods starts a new study on the current circuit. Editing the ranges or run settings clears the previous results. Save any results you want to keep first.

## Phase diagram

Choose **Phase diagram** to map the current circuit. The default repressilator varies the Hill exponent for repression of Y by X and the production rate of Y. Click or drag anywhere on the map to simulate that combination. Use the arrow keys for small steps or hold Shift for larger steps. You can also enter both values directly.

Each tile shows a simulation at its centre. The pin runs a separate simulation at the exact selection, so the two can differ near a boundary. The time series shows how expression changes over time. The phase portrait traces one gene against another. Click in the 2D portrait to change their initial levels. Choose **Open in simulator** to inspect or export the selected run.

Under **Ranges and sampling**, set linear or logarithmic scales, change the grid resolution or try **Three starts** to look for coexisting outcomes. When an axis specifies an initial level, the diagram uses one start per point. Any input signal stays constant throughout each run. Hatching marks uncertain outcomes or failed integrations. Treat the coloured boundaries as estimates from finite simulations. Check a transition by narrowing the ranges and increasing the simulation duration.

## 3D phase portrait

Select **3D** for any circuit with at least three genes. Choose three distinct genes with the selectors. At each sampled time, the three coordinates are the expression levels of those genes. Each axis has its own scale. All starting states share the same scales, which stay fixed during playback. Moving the parameter pin recalculates the trajectories and scales while preserving the viewing angle.

Drag to orbit, Shift-drag to pan, and scroll or pinch to zoom. Hover or tap on the selected trajectory to read the time and expression levels. Teal and red markers indicate the start and current frame. Expand the portrait to scrub through the simulation. With the plot focused, use the arrow keys to orbit, + and − to zoom, and Home to reset the view. Double-clicking also resets the camera.

The simulator exports the current view as a static SVG or PNG. On devices without WebGL 2, the same perspective camera and controls drive a vector rendering. Very long traces use up to 16,384 segments per trajectory for display. The simulation and exported CSV keep all samples.

## A first experiment

1. Load the **Toggle switch** preset and open **Basins**.
2. Set **Steps per axis** to 3 and keep both initial levels between 0 and 10 on a linear scale.
3. Run the exploration. Three starts above the diagonal and three below it reach opposite stable states. The three starts exactly on the symmetry line approach a saddle and remain unresolved.
4. Click a grid cell to pin it or use the **Selected point** slider and arrow keys. **Open in simulator** restores the chosen initial condition and kinetic parameters.
5. Return to **Parameter map** for the same circuit. Set **Steps per axis** to 3 and **Starts per point** to 5 with seed 42. The centre cell has both production rates equal to 10. The default log-spaced axes span 2.5 to 40. The two observed stable endpoints agree with the analytical switch solutions.

These examples are regression tests in `tests/explore.test.ts`. Run them from the repository root with `npm test -- tests/explore.test.ts`.

## Sampling

| Method | Sampling design | Meaning of a plotted point |
| --- | --- | --- |
| Parameter map | Regular one- or two-dimensional grid including both bounds | One parameter set and its sampled starts |
| Random search | Independent uniform draws, a randomised Latin hypercube or a shifted Sobol sequence in up to eight coordinates | One parameter set, projected onto the first two axes |
| Basins | Regular grid of initial levels for one or two genes | One initial state with all remaining coordinates fixed |
| Signal sweep | Increasing levels followed by the same levels in reverse | One finite hold of the input |
| Similarity | Random or Latin hypercube parameter samples plus any selected compatible saved circuits | One circuit and parameter vector at a common increasing-signal protocol |

To use a single axis, remove the second parameter. The **Log** scale spaces or samples values uniformly in log space and requires positive endpoints. The **Linear** scale uses raw values. Published AC–DC coordinates beginning with `log_` already represent base-10 logarithms, so sampling them linearly gives log-uniform biochemical parameters. In random search the Latin hypercube places one uniformly jittered point in each equally sized stratum per dimension. Each dimension uses a fresh shuffle from the same seeded Mulberry32 random stream. The Sobol option uses the Joe–Kuo direction numbers and applies one seeded digital shift per dimension. A sample count that is a power of two keeps the sequence balanced. The unshifted points match SciPy 1.15.3 in the unit tests.

Each map or search point starts once at the supplied initial state. Additional starts use the same seeded unit-cube sample across all parameter sets, scaled independently for each gene. For a Hill gene the upper bound is the maximum of 1, its initial expression, and its maximum total production divided by its decay rate. For zero decay the scaling convention uses a denominator of 1. For the AC–DC model the upper bound is the larger of 1 and its initial expression. Additional starts use a separate random stream with the seed XORed with `0x9e3779b9`. The signal is held fixed for these independent trajectories.

## Interpreting the colours

For the underlying integration, residual, local stability and cycle checks, see [numerical validation](numerics.md). Each trajectory supplies late-time statistics and a numerical classification. A damped trajectory can reach a stable equilibrium. A saddle or marginal root remains unresolved.

The explorer groups stable endpoints component by component. A coordinate pair agrees when its absolute difference is at most 10⁻⁶ plus 10⁻⁴ times the larger absolute value. Oscillatory profiles use the same absolute floor and a 5% relative tolerance on means, amplitudes and period. For grouping, cycle means use complete periods between the first and last detected peaks in the late window. This keeps a partial cycle at either end from biasing the comparison between starts. The plots and signal response vectors still use the full late window. Similar oscillations may merge, and coarse sampling can split equivalent orbits. The group representative is the first encountered profile.

**Multistable** requires two or more distinct stable endpoints. **Coexisting** indicates both a stable endpoint and a sustained oscillatory profile. Otherwise the map reports oscillatory behaviour, a damped approach, an equilibrium or an unresolved result, in that order. Hatched marks are unresolved. A point may have both resolved and unresolved starts. The incomplete count records these, and the details panel shows each successful trajectory and any integration failures. The observed group fractions use every requested start in their denominator. For a basin grid the colour percentages measure the share of sampled initial states in each group, including unresolved points. For a parameter map or random sample the percentages refer to the displayed design. They depend on the limits, transformations, duration and initial-state sampling.

Selecting **Mean** or **Amplitude** colours by the first available run and selected gene. **Observed groups** uses all successful starts. A single observed equilibrium cannot establish global monostability. Increase the number of starts and use **Double duration** to test sensitivity.

## Reversing the signal

Choose a circuit with an input edge, such as a feed-forward loop or AC–DC. Increasing holds begin at the supplied initial state and pass the final state to the next level. Decreasing holds start from the last increasing state, repeat the upper level and return to the lower endpoint. The two holds at the turning point each last the full configured duration.

The curves show late-time means and the shaded areas show sampled minima and maxima. Select **Opposite** to compare the paired hold. The small time course shows a subsample of the original time series. **Open in simulator** reruns that hold from its exact incoming state. The plotted mean difference can arise from a long transient.

In **Random search**, enable **Screen for hysteresis** to run an additional paired protocol for each sampled parameter set. This option is available when the signal is connected and is not itself a sampled coordinate. The screen compares opposite holds at each signal. Distinct stable endpoints or a sustained oscillatory trajectory paired with a stable endpoint flag a candidate. A pair of oscillations, an unresolved endpoint or a failed integration leaves that comparison inconclusive. The result is **matched** only when every pair converges to the same stable endpoint in both directions. The first differing pair can be opened directly from the details panel. Refine the levels and increase hold duration before interpreting a candidate. These sweeps do not identify a bifurcation mechanism.

## Comparing response shapes

For each leaf, the similarity method concatenates the late mean and peak-to-trough amplitude of every gene at each increasing signal level. Three genes and 11 signal levels therefore yield 66 features. Saved experiments must have matching model families, gene names and gene order, with connected signal inputs. Check that their units and observable definitions match. The reference experiment supplies the solver settings and all signal levels. Each circuit retains its own initial state.

Each feature is centred and divided by its sample standard deviation. A column with standard deviation at most 10⁻¹⁰ times the larger of 1 and the absolute mean is set to zero. The two principal components are computed using a Jacobi eigendecomposition of the sample Gram matrix. The tree uses average linkage on Euclidean distances in the full standardised feature space. The circuit topology and parameter values stay out of that distance. Click either plot or move the slider to inspect the corresponding circuit and signal level.

These are finite-time response similarities. Tree junctions carry no claim of physical bifurcation or common ancestry. The analysis is descriptive and does not implement a probabilistic tree or predictive training.

## Files and progress

**Pause** stops scheduling further batches once the current batch finishes. **Resume** continues from that point. **Cancel** terminates the worker and retains received results. **Save results** downloads a JSON snapshot, including the software version, study configuration, sampling choices, seed, solver settings, run summaries and completion status. A partial snapshot records only completed points. To reproduce it, rerun the saved design with the same seed. The simulator imports individual experiment files, while a study snapshot is intended for analysis. Save the selected experiment from **Simulator** for later reimport.

SVG and PNG exports capture the current visualisation. Keep the JSON snapshot with the figure for its sampling design. For long searches, first test a coarse grid and a small number of starts to establish the time needed per point.
