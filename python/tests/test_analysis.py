import json
from pathlib import Path

import numpy as np
import pytest

import grnatlas as ga
from grnatlas.regulation import cooperative_pair


def test_d8_toggle():
    exp = ga.preset("toggle")
    roots = exp.model.equilibria(seeds=[[1, 1], [10, 0], [0, 10], [8, 0]])
    assert len(roots) == 3
    assert [r.stability for r in roots] == ["saddle", "stable", "stable"]
    np.testing.assert_allclose(roots[0].x, [2, 2], atol=1e-6)
    np.testing.assert_allclose(sorted(roots[0].eigenvalues), [-2.6, 0.6], atol=1e-6)
    np.testing.assert_allclose(roots[1].x, [5 + 2 * np.sqrt(6), 5 - 2 * np.sqrt(6)], atol=1e-6)
    assert ga.analyse(exp.with_initial([2, 2]).run()).label == "unresolved"
    assert ga.analyse(exp.run()).label == "equilibrium"


def test_d9_classification():
    exp = ga.preset("repressilator")
    feature = ga.analyse(exp.run())
    assert feature.label == "oscillatory"
    assert abs(feature.period - 4.96) < 0.05
    for exponent, duration, label in [
        (2, 150, "damped"),
        (2.25, 45, "unresolved"),
        (3, 8, "unresolved"),
    ]:
        test = exp.with_parameters(
            {f"edges.{a}->{b}.n": exponent for a, b in [("x", "y"), ("y", "z"), ("z", "x")]}
        )
        assert ga.analyse(test.with_settings(duration=duration).run()).label == label


@pytest.mark.parametrize(
    "id,duration,expected", [("HHHH", 200, (0.003362, 0.003362)), ("HHNoEntry", 300, (0.007011, 0))]
)
def test_d10_reversal_predecessors(id, duration, expected):
    path = Path(__file__).resolve().parents[2] / "src/acdc/reference.json"
    rows = json.loads(path.read_text())[id]
    index = next(i for i, r in enumerate(rows) if r["s"] == 0.1)
    for direction, step, truth in zip(("up", "down"), (-1, 1), expected):
        exp = ga.preset(id).with_initial(rows[index + step][direction]).with_signal(level=0.1)
        result = exp.with_settings(duration=duration, dt=0.01).run()
        assert abs(np.ptp(result.values[len(result.time) // 2 :, 0]) - truth) < 1e-6


def test_d11_cooperativity_and_exclusion():
    def model(omega, exclusive=False):
        return (
            ga.Network()
            .input("A")
            .input("B")
            .gene("X", rate=1, decay=0)
            .regulate("X", cooperative_pair("A", "B", omega=omega, exclusive=exclusive))
            .compile()
        )

    assert model(1).rhs([0], {"A": 1, "B": 1})[0] == 0.25
    np.testing.assert_allclose(model(9).rhs([0], {"A": 1, "B": 1}), [0.75])
    assert model(9, True).rhs([0], {"A": 1, "B": 1})[0] == 0
    for a, b in [(0, 0), (0.1, 2), (5, 3), (1e100, 1e100)]:
        np.testing.assert_allclose(model(1).rhs([0], {"A": a, "B": b}), [a / (1 + a) * b / (1 + b)])


def test_d11_general_acdc():
    path = Path(__file__).resolve().parents[2] / "src/acdc/short.json"
    for id, data in json.loads(path.read_text()).items():
        exp = ga.preset(id)
        model = exp.model.editable().compile()
        for state in ([0, 0, 0], [0.1, 0.2, 0.3], [1, 1, 1]):
            for signal in (0, 0.1, 1):
                np.testing.assert_allclose(
                    model.rhs(state, signal), exp.model.rhs(state, signal), rtol=1e-12, atol=1e-14
                )
        run = ga.Experiment(
            model, duration=4, signal=ga.Protocol(level=data["s"]), rtol=1e-9, atol=1e-12
        ).run()
        assert np.all(np.abs(run.values[-1] - data["final"]) < 2e-9 + 1e-6 * np.abs(data["final"]))


def test_d11_composition():
    clock = ga.preset("repressilator").network
    receiver = ga.Network("Receiver").input("drive").gene("R", rate=4, initial=0)
    receiver.activate("drive", "R", k=1, n=2)
    net = ga.Network().add_module("clock", clock).add_module("receiver", receiver)
    net.connect("clock.x", "receiver.drive")
    model = net.compile()
    state = [2, 0.2, 0.1, 0.7]
    expected = [
        10 / (1 + 0.1**3) - 2,
        10 / (1 + 2**3) - 0.2,
        10 / (1 + 0.2**3) - 0.1,
        4 * 4 / 5 - 0.7,
    ]
    np.testing.assert_allclose(model.rhs(state), expected)
    exp = ga.Experiment(model, duration=1)
    replay = ga.Experiment.from_json(exp.to_json())
    np.testing.assert_array_equal(replay.run().values, exp.run().values)


def test_shifted_hill_is_not_probability():
    net = ga.Network().input("S").gene("X", rate=2, decay=0)
    net.regulate(
        "X", {"type": "shifted_hill", "source": "S", "k": 1, "n": 2, "fold": 5, "scaling": "rate"}
    )
    np.testing.assert_allclose(net.compile().rhs([0], 1), [6])
