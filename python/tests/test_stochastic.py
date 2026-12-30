import numpy as np
import pytest

import grnatlas as ga

pytestmark = pytest.mark.slow


def birth_death(rate=1, decay=1, initial=0, scale=20, duration=1):
    net = ga.Network().gene("X", rate=rate, decay=decay, initial=initial)
    return ga.Experiment(net.compile(), duration=duration, dt=duration).with_process(
        "ssa", scale={"X": scale}
    )


def moments(counts, mean, variance):
    n = len(counts)
    assert abs(counts.mean() - mean) <= 5 * np.sqrt(variance / n)
    assert abs(counts.var(ddof=1) - variance) <= 5 * np.sqrt(
        variance / n + 2 * variance**2 / (n - 1)
    )


def test_s1_poisson():
    runs = birth_death().run(replicates=4096, seed=71)
    counts = np.array([r.counts[-1, 0] for r in runs.runs])
    mean = 20 * (1 - np.exp(-1))
    moments(counts, mean, mean)


def test_s2_death_and_narrow_pulse():
    runs = birth_death(rate=0, initial=1, scale=20).run(replicates=2048, seed=51)
    counts = np.array([r.counts[-1, 0] for r in runs.runs])
    p = np.exp(-1)
    moments(counts, 20 * p, 20 * p * (1 - p))
    net = ga.Network().input("S").gene("X", rate=2, decay=0, initial=0).activate("S", "X", n=1)
    exp = ga.Experiment(
        net.compile(),
        duration=3,
        dt=1,
        signal=ga.Protocol(type="pulse", level=1, start=0.63, width=0.04),
    )
    exp = exp.with_process("ssa", scale={"X": 100})
    counts = np.array([r.counts[-1, 0] for r in exp.run(replicates=2048, seed=27).runs])
    moments(counts, 4, 4)
    with pytest.raises(ValueError, match="ramps"):
        exp.with_signal(type="increasing").run()


def test_s5_output_grid_and_resume():
    exp = birth_death(duration=3)
    a = exp.run(retain_events=True)
    b = exp.with_settings(dt=0.07).run(retain_events=True)
    np.testing.assert_array_equal(a.event_times, b.event_times)
    np.testing.assert_array_equal(a.event_counts, b.event_counts)
    full = exp.run(replicates=8)
    resumed = exp.run(replicates=8, run_indices=[7, 2, 1])
    for run in resumed.runs:
        np.testing.assert_array_equal(run.counts, full.runs[run.metadata["run_id"] - 1].counts)
    assert not np.array_equal(exp.run(seed=10).counts, exp.run(seed=11).counts)


def test_s3_cle_failure_and_scale():
    exp = birth_death(initial=1, scale=100)
    with pytest.raises(ga.SimulationError, match="negative CLE"):
        exp.with_parameters({"genes.X.rate": 0, "genes.X.decay": 100}).with_process(
            "cle", scale={"X": 1}, step=1
        ).run(seed=9)
    target = (1 - np.exp(-2)) / 100
    variances = []
    for step in (0.04, 0.02, 0.01):
        result = exp.with_process("cle", scale={"X": 100}, step=step).run(replicates=1024, seed=31)
        endpoints = result.values[:, -1, 0]
        assert abs(endpoints.mean() - 1) < 5 * np.sqrt(target / 1024)
        variance = endpoints.var(ddof=1)
        assert abs(variance - target) < 5 * np.sqrt(2 * target**2 / 1023) + step * target
        variances.append(variance)
    result = exp.with_process("cle", scale={"X": 200}, step=0.01).run(replicates=1024, seed=31)
    assert abs(result.values[:, -1, 0].var(ddof=1) - target / 2) < 0.15 * target


def test_stochastic_json_replay():
    exp = birth_death().with_process("ssa", scale={"X": 20}, initial_counts={"X": 4})
    assert not exp.compatibility("v1")["supported"]
    replay = ga.Experiment.from_json(exp.to_json())
    np.testing.assert_array_equal(exp.run().counts, replay.run().counts)
