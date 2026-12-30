import numpy as np

import grnatlas as ga
from grnatlas.reactions import reaction_channels, telegraph


def test_s4_promoter_fraction_dwell_and_conservation():
    net = telegraph(on=2, off=3, production=0)
    exp = ga.Experiment(net.compile(), duration=2000, dt=1)
    exp = exp.with_process("ssa", scale={id: 1 for id in exp.model.ids})
    result = exp.run(seed=31, retain_events=True)
    np.testing.assert_array_equal(result.counts[:, 0] + result.counts[:, 1], 1)
    dwell = np.diff(result.event_times)
    active = result.event_counts[:-1, 1] == 1
    fraction = dwell[active].sum() / dwell.sum()
    assert abs(fraction - 0.4) < 0.025
    assert abs(dwell[active].mean() - 1 / 3) < 0.03
    assert abs(dwell[~active].mean() - 1 / 2) < 0.04
    replay = ga.Experiment.from_json(exp.to_json())
    np.testing.assert_array_equal(replay.run(seed=31).counts, result.counts)


def test_shared_covariance_and_repeated_reactants():
    net = ga.ReactionNetwork().species("A", initial=900).species("B", initial=100)
    net.reaction("convert", {"A": 1}, {"B": 1}, rate=0.2)
    exp = ga.Experiment(net.compile(), duration=0.5, dt=0.1)
    continuous = exp.run()
    np.testing.assert_allclose(continuous.values.sum(axis=1), 1000)
    for kind in ("ssa", "cle"):
        options = {"step": 0.01} if kind == "cle" else {}
        results = exp.with_process(kind, scale={"A": 1, "B": 1}, **options).run(replicates=32)
        np.testing.assert_allclose(results.values.sum(axis=2), 1000, atol=1e-9)
        assert np.cov(results.values[:, -1, :].T)[0, 1] < 0
    net = ga.ReactionNetwork().species("A", initial=3).species("B")
    net.reaction("dimerise", {"A": 2}, {"B": 1}, rate=2)
    assert reaction_channels(net.compile(), [3, 0])[1][0] == 12
    assert reaction_channels(net.compile(), [3, 0], discrete=False)[1][0] == 18


def test_switching_speed_changes_noise_at_equal_occupancy():
    variances = []
    for speed in (0.2, 20):
        net = telegraph(on=speed, off=speed, production=10, decay=1)
        exp = ga.Experiment(net.compile(), duration=2000, dt=1)
        result = exp.with_process("ssa", scale={id: 1 for id in exp.model.ids}).run(seed=58)
        tail = result.values[500:, 2]
        assert abs(tail.mean() - 5) < 0.8
        variances.append(tail.var())
    assert variances[0] > 2 * variances[1]
