"""Run from outside the checkout with the exact built wheel installed."""

import json
import sys
from importlib.resources import files

import numpy as np

import grnatlas as ga

exp = ga.preset("toggle")
result = exp.run()
assert result.values.shape == (len(result.time), 2)
assert np.isfinite(result.values).all()
np.testing.assert_allclose(
    result.values[-1], [5 + 2 * np.sqrt(6), 5 - 2 * np.sqrt(6)], atol=1e-5, rtol=0
)
assert len(json.loads(files("grnatlas").joinpath("data/acdc.json").read_text())["examples"]) == 29
assert "anywidget" not in sys.modules
assert "matplotlib" not in sys.modules
assert "libsbml" not in sys.modules
print("Installed wheel:", ga.__file__)
print("Toggle endpoint:", result.values[-1])
