"""Strict deterministic, constant-input SBML profile. Requires the sbml extra."""

from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

import grnatlas as ga


def main():
    experiment = ga.preset("toggle")
    with TemporaryDirectory() as folder:
        path = Path(folder) / "toggle.xml"
        experiment.to_sbml(path)
        restored = ga.load_sbml(path)
        np.testing.assert_allclose(restored.run().values, experiment.run().values)
        print(ga.inspect_sbml(path))
    return experiment, experiment.run()


if __name__ == "__main__":
    main()
