import json
from pathlib import Path

import numpy as np
import pytest
from jsonschema import validate

import grnatlas as ga
from grnatlas.analysis.study import local_hill_match, sensitivity


def test_shared_schemas():
    root = Path(__file__).resolve().parents[2]
    for i in range(11):
        data = ga.preset(i).to_dict()
        validate(data, json.loads((root / "schemas/grn-atlas-1.schema.json").read_text()))
    advanced = ga.Experiment(ga.preset("acdc").model.editable().compile()).to_dict()
    validate(advanced, json.loads((root / "schemas/grn-atlas-2.schema.json").read_text()))


@pytest.mark.parametrize("method,samples", [("uniform", 8), ("lhs", 8), ("sobol", 8)])
def test_replayable_designs(method, samples):
    exp = ga.preset("constitutive").with_settings(duration=2)
    study = ga.sweep(exp, {"genes.x.rate": [1, 2]}, design=method, samples=samples)
    assert len(study.records) == 8
    np.testing.assert_array_equal(study.replay(2).values, study.records[2]["result"].values)


def test_basins_comparison_and_refinement():
    exp = ga.preset("toggle")
    study = ga.basins(exp, [[10, 0], [0, 10], [2, 2]])
    assert study.counts()["equilibrium"] == 2
    assert study.counts()["unresolved"] == 1
    with pytest.raises(ValueError, match="initial states must match"):
        ga.compare(exp, exp.with_initial([0, 10]))
    result = ga.compare(exp, exp.with_initial([0, 10]), match_initial=False)
    assert result["rms"].shape == (2,)
    assert not result["matched_initial"]
    assert len(study.design["representatives"]) == 2
    derivative = sensitivity(ga.preset("constitutive"), "genes.x.rate")
    assert derivative["refinement_gap"] < 1e-6
    for id, peak, k, n in [
        ("HHHH", 0.02815375, 0.06388691, 1.242825),
        ("HHNoEntry", 0.99984152, 0.00174798, 2.838111),
    ]:
        match = local_hill_match(ga.preset(id))
        np.testing.assert_allclose([match["peak"], match["k"], match["n"]], [peak, k, n], atol=1e-6)
