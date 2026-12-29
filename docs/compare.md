# Comparing two circuits

Pin a circuit in the simulator, change an interaction or parameter, then open Compare. The pinned model is A. B starts from your current model. Open either side in the simulator to inspect or edit it.

Both sides use A’s duration, sampling interval and integration tolerances. Each circuit keeps its own input protocol and first initial condition. The next five initial states are reproducible draws using A’s seed. Genes with equal names share the same initial values at these starts. Only compare an observable when the names, units and biological meanings agree.

The plots display the first trajectory on common axes. Long series are subsampled for display. The trajectory distance is the root mean square difference between the displayed values at the same times. Two traces with the same oscillation amplitude but different phases can therefore be far apart. The late mean, amplitude and period use the full simulation. The observed attractor count clusters stable states and candidate cycles from all six starts. Other attractors may remain undetected.

## Single-edge edits

Select Remove, Flip or Add in the edit graph. Each neighbour changes exactly one interaction from A. Flipping a sign preserves the interaction threshold and exponent. New interactions start with K = 1 and n = 2. The scan uses the pinned starting state and leaves every shared kinetic parameter unchanged. Select an edit for the full comparison. These edits are available for Hill circuits. The published AC–DC promoter model has fixed regulatory logic.

A loss of oscillation in one deletion experiment identifies a dependency under those conditions. It cannot establish that the interaction is required for all parameter values.

## Matched perturbations

Each sampled pair uses independent log-uniform factors between 0.8 and 1.25, with identical factors for corresponding parameters. Hill circuits vary production and degradation. AC–DC circuits vary polymerase affinities and relative degradation rates. Basal expression, initial concentrations and edges stay fixed. The random sequence starts from the pinned seed.

For a resolved starting behaviour, the retention fraction estimates how often B shows that behaviour among pairs where A still exhibits it and B also resolves. The report includes the eligible count and the number of unresolved pairs. This describes the specified sampling distribution and starting state. It does not estimate a universal probability for that topology.

## Matched signal sweeps

If both circuits receive S, choose a common observable and a positive log-spaced signal interval. Each simulation runs at constant S for A’s chosen duration. Each endpoint seeds the next level. The directional gap compares late means for the increasing and decreasing branches at equal signal levels. A large gap can indicate dependence on signal history. Extend the dwell to check for slow transients.

The response profile includes late mean and peak-to-trough amplitude for each level and direction. The displayed distance is the root mean square of component differences in expression units, with equal weight for every level and both features. Unresolved levels still contribute finite-time measurements. The counts beside each plot show how many levels were unresolved.

Export comparison saves both model configurations, the sampled starts and summary traces, the current perturbation or sweep results, and the latest edit scan. Save each analysis before replacing it with another.
