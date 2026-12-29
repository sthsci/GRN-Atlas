# AC–DC circuit

The circuit combines two feedback loops. X represses Y, Y represses Z and Z represses X. X also represses Z directly. A change in signal can therefore have different consequences depending on the state the circuit reached earlier.

## Model and parameter units

The model follows the primary promoter occupancy formulation of [Maretvadakethope et al. (2026), *Cell Systems* 17, 101715](https://doi.org/10.1016/j.cels.2026.101715). Time is measured in units of the X degradation time. Expression of each gene is scaled by its maximal synthesis rate divided by the X degradation rate. The model fixes polymerase concentration at one and the number of repressor binding sites at three.

For each gene, the transcription probability equals the weight of states with polymerase bound divided by the combined weight of all states. Define

$$
W_i(S)=K_{iP}\frac{1+c_{iPS}K_{iS}S}{1+K_{iS}S}.
$$

The dimensionless equations are

$$
\begin{aligned}
\dot X &= \frac{W_X}{W_X+(1+K_{XZ}Z)^3}-X,\\
\dot Y &= \frac{W_Y}{W_Y+(1+K_{YX}X)^3}-\tilde\delta_Y Y,\\
\dot Z &= \frac{K_{ZP}}{K_{ZP}+(1+K_{ZX}X)^3(1+K_{ZY}Y)^3}-\tilde\delta_Z Z.
\end{aligned}
$$

The one-inducer model has $W_Y=K_{YP}$. In the two-inducer model, the same signal S acts on both promoters. Each stored parameter prefixed with `log_` denotes a base-10 logarithm. A value of −2 corresponds to 0.01. Relative degradation rates are $\tilde\delta_i=\delta_i/\delta_X$. In the thermodynamic model, `net.params` supplies the kinetics. The diagram shows the fixed topology. Changing an initial value changes the trajectory without changing the underlying barcode definition.

## Reading the atlas

The first pair of letters describes the increasing sweep. Read the second pair **from right to left** to follow the decreasing sweep. H denotes Hopf, S denotes saddle-node on an invariant circle, J denotes a jump at a saddle-node and L denotes a saddle-loop. The empty set denotes no entry into oscillation in that direction. For example, HL ↔ HJ describes a forward Hopf entry and saddle-loop exit, then a reverse jump into oscillation followed by a Hopf exit.

These labels come from Figure 5. They describe selected examples, so their relative frequencies cannot estimate how often a random circuit displays each behaviour. Finite-duration sweeps can miss slowly emerging oscillations or remain near a branch after its stability changes. The app reports numerical observations separately.

## Data provenance

The [authors’ source repository](https://github.com/MathSMaret/ACDC_paper/tree/f718ecdd6512439fc73bfd4796c7a268d55c2cd9) contains the [Figure 5 notebook](https://github.com/MathSMaret/ACDC_paper/blob/f718ecdd6512439fc73bfd4796c7a268d55c2cd9/PrimaryModel/Zoo/ZooSearchFullList.ipynb) and [two-inducer data](https://github.com/MathSMaret/ACDC_paper/blob/f718ecdd6512439fc73bfd4796c7a268d55c2cd9/PrimaryModel/Preprocessed%20data/2i_N1.csv). The article identifies the [archived code](https://doi.org/10.5281/zenodo.19555341).

The parameter table contains each of the 29 active notebook examples, its 11 parameter values and the endpoints of its log-signal grid. The additional two-inducer example uses the first data row of `2i_N1.csv` with both relative degradation rates set to one, consistent with the authors’ two-inducer sampling script. The upstream GitHub snapshot had no explicit licence file. The implementation and validation code here are independent. The numerical facts and labels are attributed to the authors. No upstream program, figure or notebook is bundled. The project licence does not grant rights to upstream material.

To check the values against a separate checkout of the authors’ repository, run the following command from the project root. The script reads assignments as text and never executes notebook cells.

```sh
python3 research/acdc/check_source.py /path/to/ACDC_paper
```

## Reproducing the signal reversal

Run these commands in an environment with NumPy and SciPy installed. The original validation used NumPy 2.2.6 and SciPy 1.15.3.

```sh
python3 research/acdc/validate.py --refine
npm test -- tests/acdc.test.ts
```

The SciPy script uses LSODA and a separate evaluation of bound and unbound state weights. It starts at zero expression. Each final state seeds the next level, including at the reversal. The reference sweep uses 361 logarithmically spaced levels per direction, 200 time units per level for HHHH and 300 for HHNoEntry. The respective signal intervals are 0.01 to 10 and 0.00001 to 10,000. Relative and absolute tolerances are $10^{-8}$ and $10^{-11}$. X amplitude is the peak-to-trough span over the final half of each dwell, sampled every 0.01 time units. Refinement doubles the number of intervals and the dwell, halves the output spacing and tightens both tolerances tenfold.

| Example | Levels | X amplitude at S = 0.1, increasing | Decreasing |
| --- | ---: | ---: | ---: |
| HHHH | 361 | 0.00336192032 | 0.00336221659 |
| HHNoEntry | 361 | 0.00701073336 | 3.01 × 10⁻¹⁴ |
| HHHH | 721 | 0.00336222063 | 0.00336227490 |
| HHNoEntry | 721 | 0.00701073270 | 0 |

These are independent simulation results. The high-X state in HHNoEntry persists on the way down. Its reverse amplitude is at the numerical noise floor.

Use `--write` to refresh the compact 361-level reference data and 30 short trajectory fixtures. The browser solver tests compare all three concentrations at time 4 against SciPy for each example, using its geometric midpoint in S and S = 100 for the two-inducer case. They also reintegrate the S = 0.1 dwell in both directions from the preceding stored levels. A separate RK45 test runs both 361-level bidirectional sweeps from zero, sampling every 0.01 time units at S = 0.1 and 0.5 elsewhere with an adaptive internal step capped at one. This checks the model and representative trajectories. Reproducing every published global bifurcation would require further analysis.

## Equilibrium continuation

For one inducer, the equilibria of Y and Z can be calculated directly given X. Define $q = X(1+K_{XZ}Z)^3/[(1-X)K_{XP}]$. The X equilibrium condition gives

$$
S(X)=\frac{q-1}{K_{XS}(c_{XPS}-q)}.
$$

This lets the calculation follow an equilibrium through a turn in signal, including unstable portions that forward simulation usually misses.

```sh
mkdir -p research/acdc/results
python3 research/acdc/continuation.py HHHH > research/acdc/results/HHHH.csv
```

The script evaluates 20,000 trial X values on a logit grid by default and retains points in the example’s signal interval. Plot S horizontally and X vertically, preserving the table order. If a curve leaves the signal interval, avoid drawing a line across that gap. The output includes analytic Jacobian eigenvalues, stability, residuals and local candidates. For a characteristic polynomial $\lambda^3+a\lambda^2+b\lambda+c$, the script refines sign changes of $c$ and $ab-c$ using Brent’s method. A non-real eigenvalue pair is required for a Hopf candidate. These local tests cannot establish nondegeneracy or distinguish global cycle mechanisms. Narrow segments can be missed. Increase `--samples` to check resolution.
