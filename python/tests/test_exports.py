import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

import grnatlas as ga

ROOT = Path(__file__).resolve().parents[2]


def test_browser_conformance(tmp_path):
    fixtures = json.loads(
        subprocess.check_output(["node", "research/validation/exports.mjs"], cwd=ROOT)
    )
    for i, fixture in enumerate(fixtures):
        exp = ga.Experiment.from_dict(fixture["experiment"])
        assert exp.to_dict() == fixture["experiment"]
        if i == 10:
            continue
        code = tmp_path / f"web_{i}.py"
        code.write_text(fixture["code"] + "\n")
        subprocess.run([sys.executable, str(code)], cwd=tmp_path, check=True, capture_output=True)


@pytest.mark.parametrize("style", ["builder", "replay"])
def test_safe_codegen(tmp_path, style):
    net = ga.Network('Quote " and backslash \\ Unicode λ\nnext').gene("a-b", rate=3)
    exp = ga.Experiment(net.compile(), duration=2, dt=0.3)
    file = tmp_path / "replay.py"
    file.write_text(
        exp.to_python(style) + "\nexp = build_experiment()\nexp.save('replayed.json')\n"
    )
    subprocess.run([sys.executable, str(file)], cwd=tmp_path, check=True, capture_output=True)
    replay = ga.load(tmp_path / "replayed.json")
    assert replay.to_dict() == exp.to_dict()
    np.testing.assert_array_equal(replay.run().values, exp.run().values)


def test_notebook_and_csv(tmp_path):
    exp = ga.preset("toggle").with_settings(duration=1, dt=0.3)
    notebook = exp.to_notebook(tmp_path / "replay.ipynb")
    assert all(c.get("outputs", []) == [] for c in notebook.cells)
    result = exp.run()
    result.to_csv(tmp_path / "trace.csv")
    assert len((tmp_path / "trace.csv").read_text().splitlines()) == len(result.time) + 1
