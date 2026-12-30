"""D1–D7: independent analytical laws and authoritative browser fixtures."""

import json
from pathlib import Path

import numpy as np
import pytest

import grnatlas as ga
from grnatlas.presets import initial_states

ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize("production", [0, 3])
def test_d1_analytic(production):
    net = ga.Network().gene("X", initial=5, rate=production, decay=0.7)
    exp = ga.Experiment(net.compile(), duration=10, dt=0.37, atol=1e-13, rtol=1e-11)
    run = exp.run()
    truth = production / 0.7 + (5 - production / 0.7) * np.exp(-0.7 * run.time)
    assert run.time[-1] == 10 and np.count_nonzero(run.time == 10) == 1
    assert np.max(np.abs(run.series("X") - truth)) < 1e-9


def reporter():
    net = ga.Network().input("S").gene("X", rate=2, decay=0, initial=0)
    net.activate("S", "X", k=1, n=1)
    return ga.Experiment(
        net.compile(),
        duration=3,
        dt=1,
        rtol=1e-11,
        atol=1e-13,
        signal=ga.Protocol(
            level=1, start=0.63, width=0.04, period=0.5, points=((0.41, 1), (0.44, 0), (2, 1))
        ),
    )


@pytest.mark.parametrize(
    "kind,truth",
    [
        ("step", 2.37),
        ("pulse", 0.04),
        ("periodic", 0.20),
        ("piecewise", 1.03),
        ("increasing", 6 * (1 - np.log(2))),
        ("decreasing", 6 * (1 - np.log(2))),
    ],
)
def test_d2_discontinuities(kind, truth):
    run = reporter().with_signal(type=kind).run()
    np.testing.assert_allclose(run.values[-1, 0], truth, atol=1e-10, rtol=0)


@pytest.mark.parametrize("logic,truth", [("and", 0.25), ("or", 1.25), ("mean", 0.75)])
def test_d3_gates(logic, truth):
    net = reporter().network.repress("X", "X", n=1)
    assert net.compile(logic=logic).rhs([3], 1)[0] == truth
    constant = ga.Network().gene("X", rate=2, decay=0).compile(logic=logic)
    assert constant.rhs([0])[0] == 2


def test_d3_steep():
    exp = reporter().with_parameters({"edges.S->X.n": 200})
    assert exp.model.rhs([0], 1e100)[0] == 2


SHORT = json.loads((ROOT / "src/acdc/short.json").read_text())


@pytest.mark.parametrize("id", list(SHORT))
def test_d4_all_acdc(id):
    expected = SHORT[id]
    exp = (
        ga.preset(id)
        .with_signal(level=expected["s"])
        .with_settings(duration=4, dt=0.05, atol=1e-12, rtol=1e-9)
    )
    actual = exp.run().values[-1]
    assert np.all(np.abs(actual - expected["final"]) < 2e-9 + 1e-6 * np.abs(expected["final"]))


@pytest.mark.parametrize("index", range(11))
def test_d5_presets_roundtrip(index):
    exp = ga.preset(index)
    data = exp.to_dict("grn-atlas/1")
    assert ga.Experiment.from_json(exp.to_json()).to_dict() == data
    assert ga.Experiment.from_dict(data["net"]).model.ids == exp.model.ids
    assert (
        ga.Experiment.from_dict({k: v for k, v in data.items() if k != "schema"}).to_dict() == data
    )


def test_d5_starts_and_tampering():
    exp = ga.preset("toggle").with_starts(count=3)
    assert exp.starts[1] == (5.772811982315034, 2.22554265987128)
    assert initial_states(exp.model.to_dict(), 42, 3) == [list(s) for s in exp.starts]
    assert ga.Experiment.from_json(exp.to_json()).starts == exp.starts
    data = exp.to_dict()
    data["starts"][1][0] += 1
    with pytest.raises(ValueError, match="starts"):
        ga.Experiment.from_dict(data)


def test_d5_rejections_and_blank():
    with pytest.raises(ValueError, match="add a gene"):
        ga.preset("blank").run()
    for field, value in [("schema", "grn-atlas/99"), ("seed", 1.5)]:
        data = ga.preset("toggle").to_dict()
        data[field] = value
        with pytest.raises(ValueError):
            ga.Experiment.from_dict(data)
    data = ga.preset("acdc").to_dict()
    data["net"]["edges"].pop()
    with pytest.raises(ValueError, match="topology"):
        ga.Experiment.from_dict(data)
    data = ga.preset("toggle").to_dict()
    data["net"]["genes"][0]["name"] = "a-b"
    with pytest.raises(ValueError, match="name"):
        ga.Experiment.from_dict(data)
    with pytest.raises(ValueError, match="strictly increase"):
        ga.Protocol(type="piecewise", points=((2, 1), (1, 0)))


@pytest.mark.parametrize("id", ["repressilator", "toggle", "constitutive"])
def test_d6_independent_reference(id):
    from scipy.integrate import solve_ivp

    exp = ga.preset(id).with_settings(duration=60, dt=0.125, rtol=1e-10, atol=1e-12)
    run = exp.run()
    if id == "repressilator":

        def field(t, x):
            return 10 / (1 + np.roll(x, 1) ** 3) - x
    elif id == "toggle":

        def field(t, x):
            return 10 / (1 + x[::-1] ** 2) - x
    else:

        def field(t, x):
            return 10 - x

    reference = solve_ivp(
        field, (0, 60), exp.starts[0], t_eval=run.time, method="DOP853", atol=1e-14, rtol=1e-12
    )
    np.testing.assert_allclose(run.values, reference.y.T, atol=5e-8, rtol=0)


def test_d7_fixed_laws():
    for id in ("acdc", "dual"):
        exp = ga.preset(id)
        changed = exp.with_parameters({"edges.z->x.k": 20, "genes.x.rate": 999})
        for s in (0, 0.1, 1):
            for x in ([0, 0, 0], [0.1, 0.2, 0.3], [1, 1, 1]):
                np.testing.assert_array_equal(exp.model.rhs(x, s), changed.model.rhs(x, s))
        assert (exp.model.rhs([0, 0, 0], 1)[1] > exp.model.rhs([0, 0, 0], 0)[1]) == (id == "dual")


def test_snapshot_and_v2():
    net = ga.Network().gene("a-b", name="Long label", initial=3)
    exp = ga.Experiment(net.compile())
    net.gene("Y")
    assert exp.model.ids == ("a-b",)
    assert exp.to_dict()["schema"] == "grn-atlas/2"
    assert ga.Experiment.from_json(exp.to_json()).to_dict() == exp.to_dict()
    assert not exp.compatibility("v1")["supported"]
    with pytest.raises(ValueError, match="schema"):
        exp.to_json("grn-atlas/1")
    assert exp.with_initial({"a-b": 7}).starts[0] == (7,)
    assert exp.starts[0] == (3,)


def test_resource_limits():
    with pytest.raises(ValueError, match="samples"):
        ga.preset("toggle").with_settings(dt=1e-10)
    with pytest.raises(ga.SimulationError, match="budget"):
        ga.preset("toggle").with_settings(max_evaluations=1).run()
    with pytest.raises(ga.CancelledError):
        ga.preset("toggle").run(cancelled=lambda: True)


def test_data_authority():
    from grnatlas.presets import acdc_data

    assert acdc_data() == json.loads((ROOT / "src/acdc/parameters.json").read_text())
