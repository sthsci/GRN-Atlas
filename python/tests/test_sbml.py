import json
import os
import subprocess
from pathlib import Path

import numpy as np
import pytest

import grnatlas as ga

pytestmark = pytest.mark.sbml
lib = pytest.importorskip("libsbml")


@pytest.mark.parametrize("name", ["toggle", "repressilator", "acdc", "dual"])
def test_roundtrip(tmp_path, name):
    exp = ga.preset(name)
    file = tmp_path / "model.xml"
    exp.to_sbml(file)
    assert ga.inspect_sbml(file)["valid"]
    assert ga.load_sbml(file).to_dict() == exp.to_dict()
    doc = lib.readSBML(str(file))
    doc.getModel().getParameter(0).setValue(2)
    lib.writeSBMLToFile(doc, str(file))
    with pytest.raises(ValueError, match="conflict"):
        ga.load_sbml(file)


def test_unsupported_and_collision(tmp_path):
    with pytest.raises(ValueError, match="constant"):
        ga.preset("coherent").to_sbml()
    with pytest.raises(ValueError, match="single"):
        ga.preset("toggle").with_starts(count=2).to_sbml()
    net = ga.Network().gene("a-b").gene("a_b")
    file = tmp_path / "ids.xml"
    ga.Experiment(net.compile()).to_sbml(file)
    assert ga.load_sbml(file).model.ids == ("a-b", "a_b")
    doc = lib.readSBML(str(file))
    doc.getModel().unsetAnnotation()
    lib.writeSBMLToFile(doc, str(file))
    with pytest.raises(ValueError, match="annotation"):
        ga.load_sbml(file)


def test_x2_external_engine(tmp_path):
    engine = os.environ.get("GRNATLAS_ROADRUNNER_PYTHON")
    if not engine:
        pytest.skip("Set GRNATLAS_ROADRUNNER_PYTHON to the independent engine interpreter")
    root = Path(__file__).resolve().parents[2]
    fixtures = json.loads((root / "src/acdc/short.json").read_text())
    cases = [
        (id, ga.preset(id).with_signal(level=data["s"]).with_settings(duration=4), data["final"])
        for id, data in fixtures.items()
    ]
    for name in ("toggle", "repressilator"):
        exp = ga.preset(name).with_settings(duration=10, dt=0.05, rtol=1e-10, atol=1e-12)
        cases.append((name, exp, exp.run().values[-1]))
    for n in (0.5, 200):
        net = ga.Network().input("S").gene("X", initial=0).activate("S", "X", n=n)
        exp = ga.Experiment(
            net.compile(), duration=4, signal=ga.Protocol(level=1e100), rtol=1e-10, atol=1e-12
        )
        cases.append(("steep" + str(n), exp, exp.run().values[-1]))
    jobs = []
    for i, (name, exp, truth) in enumerate(cases):
        file = tmp_path / f"case_{i}.xml"
        exp.to_sbml(file)
        jobs.append(
            {
                "path": str(file),
                "duration": exp.settings.duration,
                "ids": [f"state_{j}" for j in range(len(exp.model.ids))],
            }
        )
    script = """
import json, sys, roadrunner
jobs=json.load(sys.stdin)
output=[]
for job in jobs:
    r=roadrunner.RoadRunner(job['path'])
    r.integrator.relative_tolerance=1e-11
    r.integrator.absolute_tolerance=1e-13
    r.timeCourseSelections=['time']+job['ids']
    result=r.simulate(0,job['duration'],81)
    output.append(result[-1,1:].tolist())
print(json.dumps(output))
"""
    output = json.loads(
        subprocess.check_output([engine, "-c", script], input=json.dumps(jobs).encode())
    )
    for (name, exp, truth), actual in zip(cases, output):
        assert np.all(np.abs(np.array(actual) - truth) < 2e-9 + 1e-6 * np.abs(truth)), name
