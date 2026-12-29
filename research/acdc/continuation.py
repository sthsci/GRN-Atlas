"""Follow one-inducer equilibria through folds by using X as the curve parameter."""

import argparse
import csv
import sys

import numpy as np
from scipy.optimize import brentq

from validate import DATA, system


def continuation(example, samples):
    p = {name[4:]: 10.0 ** log for name, log in example["params"].items()}
    lo, hi = 10.0 ** example["start"], 10.0 ** example["stop"]
    dy, dz = p["delta_Y_tilde"], p["delta_Z_tilde"]

    def curve(x):
        y = p["K_Y_P"] / (p["K_Y_P"] + (1 + p["K_Y_X"] * x) ** 3) / dy
        blocker = (1 + p["K_Z_Y"] * y) * (1 + p["K_Z_X"] * x)
        z = p["K_Z_P"] / (p["K_Z_P"] + blocker ** 3) / dz
        q = x * (1 + p["K_X_Z"] * z) ** 3 / ((1 - x) * p["K_X_P"])
        with np.errstate(divide="ignore"):
            signal = (q - 1) / (p["K_X_S"] * (p["c_X_PS"] - q))
        return signal, y, z

    def slope(occupancy, affinity, concentration):
        return -3 * occupancy * (1 - occupancy) * affinity / (1 + affinity * concentration)

    def jacobian(x, y, z):
        xz = slope(x, p["K_X_Z"], z)
        yx = slope(dy * y, p["K_Y_X"], x)
        zx = slope(dz * z, p["K_Z_X"], x)
        zy = slope(dz * z, p["K_Z_Y"], y)
        return np.array([[-1, 0, xz], [yx, -dy, 0], [zx, zy, -dz]])

    def criteria(x):
        _, y, z = curve(x)
        j = jacobian(x, y, z)
        a = -np.trace(j)
        b = 0.5 * (a**2 - np.trace(j @ j))
        c = -np.linalg.det(j)
        return c, a*b - c

    def record(x, candidate=""):
        s, y, z = curve(x)
        eig = np.linalg.eigvals(jacobian(x, y, z))
        residual = np.max(np.abs(system(example["params"], s)(0, [x, y, z])))
        if not np.isfinite(residual) or residual > 1e-8:
            raise ArithmeticError(f"Equilibrium residual {residual:g} at S={s:g}")
        positive = np.count_nonzero(eig.real > 0)
        stability = ("marginal" if min(abs(eig.real)) < 1e-8 else
                     "stable" if not positive else "unstable" if positive == 3 else "saddle")
        if candidate == "Hopf" and max(abs(eig.imag)) < 1e-8:
            return
        yield [s, x, y, z, stability, candidate, residual, *eig.real, *eig.imag]

    xs = 1 / (1 + np.exp(np.linspace(37, -32, samples)))
    signals = curve(xs)[0]
    indices = np.flatnonzero((signals >= lo) & (signals <= hi))
    previous = None
    for i in indices:
        value = criteria(xs[i])
        if previous is not None and i == previous + 1:
            crossings = []
            for col, name in enumerate(("zero eigenvalue", "Hopf")):
                if value[col] * last[col] < 0:
                    root = brentq(lambda x: criteria(x)[col], xs[previous], xs[i], xtol=1e-24)
                    crossings.append((root, name))
            for root, name in sorted(crossings):
                yield from record(root, name)
        yield from record(xs[i])
        previous, last = i, value


if __name__ == "__main__":
    cases = {item["id"]: item for item in DATA["examples"]}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("example", choices=list(cases))
    parser.add_argument("--samples", type=int, default=20000)
    args = parser.parse_args()
    if args.samples < 100:
        parser.error("Use at least 100 trial points in X.")
    writer = csv.writer(sys.stdout)
    writer.writerow(["S", "X", "Y", "Z", "stability", "candidate", "residual",
                     "real1", "real2", "real3", "imag1", "imag2", "imag3"])
    writer.writerows(continuation(cases[args.example], args.samples))
