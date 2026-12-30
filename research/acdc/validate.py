"""Independent SciPy checks and compact reference data for the AC–DC circuit."""

import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.integrate import solve_ivp

FOLDER = Path(__file__).resolve().parents[2] / "src" / "acdc"
DATA = json.loads((FOLDER / "parameters.json").read_text())
FLOOR = 1e-9
BENCHMARKS = {"HHHH": (0.003362, 0.003362), "HHNoEntry": (0.007011, 0.0)}


def system(params, signal):
    p = {key[4:]: 10.0 ** exponent for key, exponent in params.items()}
    x_bound = p["K_X_S"] * signal
    y_bound = p.get("K_Y_S", 0) * signal
    ax = p["K_X_P"] * (1 + p["c_X_PS"] * x_bound)
    ay = p["K_Y_P"] * (1 + p.get("c_Y_PS", 0) * y_bound)
    az = p["K_Z_P"]

    def rhs(_, state):
        x, y, z = state
        ix = (1 + x_bound) * (1 + p["K_X_Z"] * z) ** 3
        iy = (1 + y_bound) * (1 + p["K_Y_X"] * x) ** 3
        iz = (1 + p["K_Z_Y"] * y) ** 3 * (1 + p["K_Z_X"] * x) ** 3
        return (
            ax / (ax + ix) - x,
            ay / (ay + iy) - p["delta_Y_tilde"] * y,
            az / (az + iz) - p["delta_Z_tilde"] * z,
        )

    return rhs


def settling(x):
    """True if the range in the third quarter of a dwell differs from the last by over 10%."""
    half = len(x) // 2
    early, late = np.ptp(x[: half + 1]), np.ptp(x[half:])
    return bool(max(early, late) > FLOOR and abs(early - late) > 0.1 * max(early, late))


def integrate(params, signal, initial, duration, rtol, atol, step):
    output = np.linspace(duration / 2, duration, int(np.ceil(duration / (2 * step))) + 1)
    result = solve_ivp(
        system(params, signal), (0, duration), initial, method="LSODA",
        rtol=rtol, atol=atol, t_eval=output,
    )
    if not result.success or not np.isfinite(result.y).all():
        raise RuntimeError(f"Integration failed at S={signal}: {result.message}")
    return result.y[:, -1].copy(), float(np.ptp(result.y[0])), settling(result.y[0])


def sweep(entry, levels, dwell, rtol, atol, step):
    signals = np.logspace(entry["start"], entry["stop"], levels)
    rows = [{"s": float(f"{s:.12g}")} for s in signals]
    state = np.zeros(3)
    for direction, indices in (("up", range(levels)), ("down", reversed(range(levels)))):
        for i in indices:
            state, amplitude, unsettled = integrate(entry["params"], signals[i], state, dwell, rtol, atol, step)
            rows[i][direction] = [float(f"{x:.11g}") for x in state]
            rows[i][direction + "Amplitude"] = float(f"{amplitude:.9g}")
            if unsettled:
                rows[i][direction + "Settling"] = True
    return rows


def submit(pool, levels=361, duration_factor=1.0, rtol=1e-8, atol=1e-11, step=0.01):
    if levels < 10 or (levels - 1) % 9:
        raise ValueError("Use a multiple of 9 plus 1 levels so S=0.1 occurs on both grids")
    return {
        e["id"]: pool.submit(
            sweep, e, levels, (200 if e["id"] == "HHHH" else 300) * duration_factor, rtol, atol, step
        )
        for e in DATA["examples"]
        if e["id"] in BENCHMARKS
    }


def validate(jobs):
    results = {}
    for name, job in jobs.items():
        rows = job.result()
        target = next(row for row in rows if row["s"] == 0.1)
        observed = [target["upAmplitude"], target["downAmplitude"]]
        print(name, target, flush=True)
        np.testing.assert_allclose(observed, BENCHMARKS[name], atol=1e-6, rtol=0)
        results[name] = rows
    return results


def short_runs():
    examples = [(e["id"], e["params"], 10 ** ((e["start"] + e["stop"]) / 2)) for e in DATA["examples"]]
    examples.append(("dual", DATA["dual"], 100))
    results = {}
    for name, params, signal in examples:
        state, *_ = integrate(params, signal, np.zeros(3), 4, 1e-11, 1e-14, 0.05)
        results[name] = {"s": signal, "final": state.tolist()}
    return results


def save(name, values):
    (FOLDER / name).write_text(json.dumps(values, separators=(",", ":"), allow_nan=False) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Refresh the checked-in SciPy fixtures")
    parser.add_argument("--refine", action="store_true", help="Double signal density and dwell, tighten tolerances")
    args = parser.parse_args()
    traces = short_runs()
    print("Finite 4-unit trajectories:", len(traces), flush=True)
    if args.write:
        save("short.json", traces)
    with ProcessPoolExecutor(4) as pool:
        jobs = submit(pool)
        refined = submit(pool, 721, 2, 1e-9, 1e-12, 0.005) if args.refine else {}
        reference = validate(jobs)
        if args.write:
            save("reference.json", reference)
        validate(refined)
