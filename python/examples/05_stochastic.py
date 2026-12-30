"""Compare distributions at large copy number; paths are not solver-matched."""

import numpy as np

import grnatlas as ga


def main():
    net = ga.Network("Birth and death").gene("X", rate=2, decay=1, initial=2)
    base = ga.Experiment(net, duration=2, dt=0.1, seed=2026)
    options = dict(scale={"X": 100}, initial_counts={"X": 200})
    experiment = base.with_process("ssa", **options).with_settings(replicates=64)
    result = experiment.run()
    diffusion = base.with_process("cle", step=0.002, **options).run(replicates=64)
    for label, runs in (("SSA", result), ("CLE", diffusion)):
        endpoints = runs.values[:, -1, 0]
        print(label, "mean:", np.mean(endpoints), "variance:", np.var(endpoints, ddof=1))
    print("SSA endpoint concentration quantiles:", result.quantiles()[:, -1, 0])
    return experiment, result


if __name__ == "__main__":
    main()
