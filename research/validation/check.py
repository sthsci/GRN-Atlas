"""Compare the browser engine with independent DOP853 solutions and NumPy spectra."""

import json
import subprocess
from pathlib import Path

import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.optimize import linear_sum_assignment


def ring(n):
    def derivative(t, x):
        return 10 / (1 + np.roll(x, 1) ** n) - x
    return derivative


def toggle(t, x):
    return 10 / (1 + x[::-1] ** 2) - x


def reference(f, x0, t):
    sol = solve_ivp(f, (0, t[-1]), x0, t_eval=t, method="DOP853", rtol=1e-12, atol=1e-14)
    if not sol.success:
        raise RuntimeError(sol.message)
    return sol.y.T


def main():
    repo = Path(__file__).resolve().parents[2]
    samples = json.loads(subprocess.check_output(["node", "research/validation/sample.mjs"], cwd=repo))
    print(f"NumPy {np.__version__}, SciPy {scipy.__version__}")
    ring_start = [2, 0.2, 0.1]
    cases = {
        "oscillatory": (ring(3), ring_start, "oscillatory", 2e-5),
        "refined": (ring(3), ring_start, "oscillatory", 5e-8),
        "longer": (ring(3), ring_start, "oscillatory", 6e-5),
        "damped": (ring(2), ring_start, "damped", 2e-6),
        "left": (toggle, [0, 10], "equilibrium", 2e-6),
        "right": (toggle, [10, 0], "equilibrium", 2e-6),
        "constitutive": (None, [0], "equilibrium", 1e-6),
    }
    for name, (field, x0, label, tolerance) in cases.items():
        result = samples[name]
        times = np.array(result["t"])
        actual = np.array(result["values"])
        expected = reference(field, x0, times) if field else 10 * (1 - np.exp(-times[:, None]))
        error = np.max(np.abs(expected - actual))
        print(f"{name:14}  max |Δx| = {error:.3g}   {result['label']}")
        np.testing.assert_allclose(actual, expected, rtol=0, atol=tolerance)
        if result["label"] != label:
            raise AssertionError(f"{name}: expected {label}")
    for entry in samples["spectra"]:
        expected = np.linalg.eigvals(entry["a"])
        actual = np.array([complex(z["re"], z["im"]) for z in entry["spectrum"]])
        if expected.size != actual.size:
            raise AssertionError("Incomplete spectrum")
        distances = np.abs(actual[:, None] - expected)
        errors = distances[linear_sum_assignment(distances)]
        print(f"{expected.size:2} eigenvalues    max |Δλ| = {errors.max():.3g}")
        np.testing.assert_allclose(errors, 0, atol=1e-9)


if __name__ == "__main__":
    main()
