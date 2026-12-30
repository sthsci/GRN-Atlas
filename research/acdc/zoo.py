"""Response silhouettes for the 29 published AC–DC examples, computed with SciPy LSODA."""

import argparse
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from validate import DATA, FLOOR, FOLDER, integrate

def sweep(entry, levels, duration):
    signals = np.logspace(entry["start"], entry["stop"], levels)
    rows = {}
    state = np.zeros(3)
    for direction, order in (("up", range(levels)), ("down", reversed(range(levels)))):
        amplitude, unsettled = np.zeros(levels), []
        for i in order:
            state, amplitude[i], settling = integrate(
                entry["params"], signals[i], state, duration, 1e-8, 1e-11, 0.02
            )
            if settling:
                unsettled.append(i)
        rows[direction] = [float(f"{a:.3g}") if a > FLOOR else 0 for a in amplitude]
        rows[direction + "Settling"] = sorted(unsettled)
    return entry["id"], rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--levels", type=int, default=121)
    parser.add_argument("--dwell", type=float, default=1000)
    parser.add_argument("--write", action="store_true", help="Refresh src/acdc/silhouettes.json")
    args = parser.parse_args()
    examples = DATA["examples"]
    with ProcessPoolExecutor() as pool:
        jobs = [pool.submit(sweep, e, args.levels, args.dwell) for e in examples]
        results = dict(job.result() for job in jobs)
    for name, row in results.items():
        print(
            f"{name:12} up {max(row['up']):.3g} down {max(row['down']):.3g} "
            f"unsettled {len(row['upSettling'])}/{len(row['downSettling'])}"
        )
    if args.write:
        output = {"levels": args.levels, "dwell": args.dwell, "examples": results}
        (FOLDER / "silhouettes.json").write_text(json.dumps(output, separators=(",", ":")) + "\n")
