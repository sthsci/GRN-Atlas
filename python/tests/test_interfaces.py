import numpy as np
import pytest

import grnatlas as ga
from grnatlas.regulation import (
    independent_sites,
    mutually_exclusive,
    occupancy,
    polymerase_recruitment,
)


def test_parameter_coordinates_include_general_laws_and_preserve_original():
    exp = ga.Experiment(ga.preset("acdc").model.editable().compile(), duration=1)
    paths, vector = exp.parameter_vector()
    same = exp.with_vector(paths, vector)
    assert same.to_dict() == exp.to_dict()
    path = "regulation.x.states.0.weight"
    entry = next(p for p in exp.model.parameters() if p["path"] == path)
    changed = exp.with_parameters({path: entry["value"] * 2})
    assert changed.model.to_dict() != exp.model.to_dict()
    assert all(
        {"bounds", "units", "transform", "fixed", "category", "dependencies"} <= set(p)
        for p in exp.model.parameters()
    )
    from grnatlas.reactions import telegraph

    rates = ga.Experiment(telegraph()).with_parameters({"reactions.activate.rate": 3})
    assert rates.model.to_dict()["reactions"][0]["rate"] == 3


def test_unit_mismatch_and_topology_copy():
    a = ga.Network().gene("A", units="nM")
    a.input("drive", units="nM").activate("drive", "A")
    b = ga.Network().gene("B")
    system = ga.Network().add_module("a", a).add_module("b", b)
    with pytest.raises(ValueError, match="units differ"):
        system.connect("b.B", "a.drive")
    original = ga.preset("toggle").network
    changed = original.edit_edge("x", "y")
    assert changed.to_dict()["edges"][0]["sign"] != original.to_dict()["edges"][0]["sign"]


def test_observations_and_count_edits():
    exp = ga.preset("constitutive").with_initial([0]).with_settings(duration=1)
    process = exp.with_process("ssa", scale={"x": 10}, initial_counts={"x": 3})
    assert process.with_initial([0.5]).process["initial_counts"] == {"x": 5}
    with pytest.raises(ValueError, match="integer counts"):
        process.with_initial([0.15])
    result = process.run(retain_events=True)
    obs = result.observe({"fluorescence": "x"}, times=[0.123, 0.887], valid=[[True], [False]])
    assert obs.ids == ("fluorescence",) and obs.latent_ids == ("x",)
    assert obs.valid[:, 0].tolist() == [True, False]
    np.testing.assert_allclose(obs.values * 10, np.round(obs.values * 10))
    with pytest.raises(ValueError, match="exact output times"):
        process.run().observe(times=[0.123])
    payload = process.to_dict()
    payload["experiment"]["starts"] = [[4]]
    with pytest.raises(ValueError, match="disagree"):
        ga.Experiment.from_dict(payload)


def test_binding_recipes_and_budget():
    affinities = {"A": 1, "B": 1}
    independent = independent_sites(affinities)
    assert occupancy(independent["states"], {"A": 1, "B": 1}) == 0.25
    competition = mutually_exclusive(affinities, active=["A"])
    assert occupancy(competition["states"], {"A": 1, "B": 1}) == pytest.approx(1 / 3)
    recruitment = polymerase_recruitment({"A": 1}, polymerase_weight=2, recruitment={"A": 5})
    assert occupancy(recruitment["states"], {"A": 1}) == pytest.approx(12 / 14)
    with pytest.raises(ValueError, match="budget"):
        independent_sites({str(i): 1 for i in range(32)})


def test_native_units_builder_and_validation():
    exp = ga.Experiment(ga.Network().input("dose", units="nM").gene("A").activate("dose", "A"))
    namespace = {"__name__": "test"}
    exec(exp.to_python("builder"), namespace)
    assert namespace["build_experiment"]().to_json() == exp.to_json()
    with pytest.raises(ValueError, match="missing"):
        ga.Experiment.from_dict({"schema": "grn-atlas/2"})


def test_dose_curve_and_declared_sign_conflict():
    net = ga.Network().input("S").gene("R", rate=2, basal=0.1)
    net.activate("S", "R", n=1)
    response = net.compile().dose_response("R", "S", [0, 1, 10])
    np.testing.assert_allclose(response["production"], [0.1, 1.1, 0.1 + 20 / 11])
    net.regulate(
        "R", {"type": "shifted_hill", "source": "S", "k": 1, "n": 1, "fold": 0.1, "scaling": "rate"}
    )
    assert net.compile().dose_response("R", "S", [0, 1, 10])["warnings"]
