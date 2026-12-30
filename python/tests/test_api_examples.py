"""Execute the published reference examples against the installed package."""

import json
from pathlib import Path

import pytest

REFERENCE = Path(__file__).resolve().parents[2] / "src/api/reference.json"


def examples():
    seen = set()
    for entry in json.loads(REFERENCE.read_text())["entries"]:
        for example in entry["examples"]:
            if example["code"] in seen:
                continue
            seen.add(example["code"])
            marks = [pytest.mark.notebook] if entry["extra"] == "notebook" else []
            yield pytest.param(
                example["code"],
                entry["extra"],
                marks=marks,
                id=entry["id"] + ": " + example["title"],
            )


@pytest.mark.parametrize("code,extra", list(examples()))
def test_reference_example(code, extra, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("MPLCONFIGDIR", str(tmp_path / "matplotlib"))
    if extra == "notebook":
        pytest.importorskip("anywidget")
    if extra == "plot":
        matplotlib = pytest.importorskip("matplotlib")
        matplotlib.use("Agg")
    namespace = {}
    try:
        exec(compile(code, "<API reference example>", "exec"), namespace)
    finally:
        if "editor" in namespace:
            namespace["editor"].close()
        if extra == "plot":
            from matplotlib import pyplot as plt

            plt.close("all")
