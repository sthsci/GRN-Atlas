"""Replayable designs and matched comparisons, without fitting or optimisation."""

from __future__ import annotations

from dataclasses import dataclass
from itertools import product

import numpy as np
from scipy.stats import qmc

from .._validation import SimulationError, require
from . import analyse


@dataclass
class Study:
    records: list[dict]
    design: dict

    def replay(self, index):
        return self.records[index]["experiment"].run()

    def counts(self):
        counts = {"equilibrium": 0, "oscillatory": 0, "damped": 0, "unresolved": 0, "failed": 0}
        for row in self.records:
            counts[row["status"]] += 1
        return {"total": len(self.records), **counts}

    def save(self, path):
        import json
        from pathlib import Path

        rows = []
        for row in self.records:
            rows.append(
                {
                    k: v.to_dict() if k == "experiment" else v.to_dict() if k == "features" else v
                    for k, v in row.items()
                    if k != "result"
                }
            )
        Path(path).write_text(
            json.dumps(
                {"schema": "grn-atlas-study/1", "design": self.design, "records": rows},
                allow_nan=False,
                indent=2,
            )
        )

    @classmethod
    def load(cls, path):
        from pathlib import Path

        from .._validation import read_json
        from ..experiment import Experiment

        data = read_json(Path(path).read_text())
        require(data.get("schema") == "grn-atlas-study/1", "study", "unknown study schema")
        records = []
        for row in data["records"]:
            records.append({**row, "experiment": Experiment.from_dict(row["experiment"])})
        return cls(records, data["design"])


def update(exp, path, value):
    if path.startswith("signal."):
        input, field = path[7:].rsplit(".", 1)
        return exp.with_signal(input=input, **{field: value})
    return exp.with_parameters({path: value})


def sweep(
    exp,
    parameters,
    *,
    design="grid",
    samples=16,
    seed=42,
    reverse=False,
    cancelled=None,
    progress=None,
):
    """Parameters map stable paths to grid values, or [lower, upper] bounds.

    Log10 AC–DC paths stay in log coordinates. Reversal uses a single input-level
    grid, carrying endpoints forward and dwelling at the upper level twice.
    """
    require(len(exp.starts) == 1, "sweep", "select one explicit starting state")
    paths = list(parameters)
    require(bool(paths), "parameters", "supply at least one parameter")
    if design == "grid":
        rows = list(product(*parameters.values()))
    else:
        require(design in {"uniform", "lhs", "sobol"}, "design", "unknown sampling design")
        bounds = np.asarray(list(parameters.values()), dtype=float)
        require(
            bounds.shape == (len(paths), 2) and np.all(bounds[:, 1] > bounds[:, 0]),
            "bounds",
            "expected increasing pairs",
        )
        if design == "uniform":
            unit = np.random.default_rng(seed).random((samples, len(paths)))
        elif design == "lhs":
            unit = qmc.LatinHypercube(len(paths), seed=seed).random(samples)
        else:
            require(
                samples > 0 and samples & (samples - 1) == 0,
                "samples",
                "Sobol size must be a power of two",
            )
            unit = qmc.Sobol(len(paths), scramble=True, seed=seed).random_base2(
                int(np.log2(samples))
            )
        rows = qmc.scale(unit, bounds[:, 0], bounds[:, 1]).tolist()
    require(len(rows) <= 10000, "sweep", "design exceeds 10000 points")
    if reverse:
        require(
            len(paths) == 1
            and paths[0].startswith("signal.")
            and paths[0].endswith(".level")
            and design == "grid",
            "reverse",
            "use one signal-level grid",
        )
    entries = [("up" if reverse else "independent", row) for row in rows]
    if reverse:
        entries += [("down", row) for row in reversed(rows)]
    records = []
    state = exp.starts[0]
    for i, (direction, row) in enumerate(entries):
        point = exp
        for path, value in zip(paths, row):
            point = update(point, path, value)
        if reverse:
            point = point.with_initial(state)
        record = {
            "index": i,
            "direction": direction,
            "parameters": dict(zip(paths, row)),
            "experiment": point,
            "initial": list(point.starts[0]),
        }
        try:
            result = point.run(cancelled=cancelled)
            features = analyse(result)
            record.update(result=result, features=features, status=features.label)
            quarter = len(result.time) // 4
            early, late = (
                np.ptp(result.values[-2 * quarter : -quarter], axis=0),
                np.ptp(result.values[-quarter:], axis=0),
            )
            record["unsettled"] = bool(
                np.any(
                    (np.maximum(early, late) > 1e-9)
                    & (np.abs(early - late) > 0.1 * np.maximum(early, late))
                )
            )
            state = result.values[-1]
        except SimulationError as exc:
            from .._validation import CancelledError

            if isinstance(exc, CancelledError):
                raise
            record.update(status="failed", reason=str(exc))
            if reverse:
                records.append(record)
                break  # No invented incoming state after a failed dwell.
        records.append(record)
        if progress:
            progress((i + 1) / len(entries))
    if reverse:
        increasing = {
            tuple(row["parameters"].values()): row
            for row in records
            if row["direction"] == "up" and "result" in row
        }
        for row in records:
            other = increasing.get(tuple(row["parameters"].values()))
            if row["direction"] == "down" and "result" in row and other is not None:
                left, right = other["result"].values[-1], row["result"].values[-1]
                gap = np.abs(left - right)
                row["absolute_gap"] = gap.tolist()
                row["relative_gap"] = (
                    gap / np.maximum(1e-12, np.maximum(np.abs(left), np.abs(right)))
                ).tolist()
    return Study(
        records,
        {
            "method": design,
            "seed": seed,
            "parameters": parameters,
            "values": [list(r) for r in rows],
            "reverse": reverse,
            "interpretation": "Finite observations do not identify bifurcations.",
        },
    )


def basins(exp, starts, *, absolute_tolerance=1e-5, relative_tolerance=1e-4):
    records = []
    for i, state in enumerate(starts):
        point = exp.with_initial(state)
        try:
            result = point.run()
            f = analyse(result)
            records.append(
                {
                    "index": i,
                    "experiment": point,
                    "initial": list(state),
                    "result": result,
                    "features": f,
                    "status": f.label,
                }
            )
        except SimulationError as exc:
            records.append(
                {
                    "index": i,
                    "experiment": point,
                    "initial": list(state),
                    "status": "failed",
                    "reason": str(exc),
                }
            )
    representatives = []
    for row in records:
        if row["status"] != "equilibrium":
            row["attractor"] = None
            continue
        endpoint = row["result"].values[-1]
        group = next(
            (
                i
                for i, root in enumerate(representatives)
                if np.allclose(endpoint, root, rtol=relative_tolerance, atol=absolute_tolerance)
            ),
            None,
        )
        if group is None:
            group = len(representatives)
            representatives.append(endpoint)
        row["attractor"] = group
    return Study(
        records,
        {
            "method": "explicit starts",
            "denominator": len(records),
            "grouping": "componentwise endpoint agreement for equilibrium labels only",
            "absolute_tolerance": absolute_tolerance,
            "relative_tolerance": relative_tolerance,
            "representatives": [r.tolist() for r in representatives],
            "interpretation": "Observed attractors; finite starts cannot establish uniqueness.",
        },
    )


def compare(left, right, observables=None, *, match_initial=True):
    require(
        left.settings.duration == right.settings.duration and left.settings.dt == right.settings.dt,
        "compare",
        "observation grids must match",
    )
    require(left.protocols == right.protocols, "compare", "input schedules must match")
    require(len(left.starts) == len(right.starts) == 1, "compare", "select one start on each side")
    require(left.model.units == right.model.units, "compare", "units must match")
    ids = list(observables or left.model.ids)
    li, ri = [left.model.resolve(k) for k in ids], [right.model.resolve(k) for k in ids]
    initial_matches = np.array_equal(
        np.asarray(left.starts[0])[li], np.asarray(right.starts[0])[ri]
    )
    require(
        not match_initial or initial_matches,
        "compare",
        "observable initial states must match; "
        "use match_initial=False to compare different starts explicitly",
    )
    a, b = left.run(), right.run()
    difference = a.values[:, li] - b.values[:, ri]
    return {
        "observables": ids,
        "rms": np.sqrt(np.mean(difference**2, axis=0)),
        "maximum_absolute_gap": np.max(np.abs(difference), axis=0),
        "left": a,
        "right": b,
        "features": [analyse(a), analyse(b)],
        "initial_states": [left.starts[0], right.starts[0]],
        "matched_initial": bool(initial_matches),
        "eligible": 1,
        "metric": "phase-sensitive RMS on matched time samples",
    }


def sensitivity(exp, parameter, relative_step=1e-3):
    entry = next((p for p in exp.model.parameters() if p["path"] == parameter), None)
    require(entry is not None, "parameter", "unknown parameter")
    value = entry["value"]
    require(value > 0, "parameter", "central sensitivity requires a positive baseline")
    estimates = []
    for h in (relative_step * value, relative_step * value / 2):
        high = exp.with_parameters({parameter: value + h}).run()
        low = exp.with_parameters({parameter: value - h}).run()
        estimates.append((high.values - low.values) / (2 * h))
    return {
        "parameter": parameter,
        "derivative": estimates[-1],
        "refinement_gap": np.max(np.abs(estimates[1] - estimates[0])),
        "relative_step": relative_step,
    }


def local_hill_match(exp, signal=0.1):
    require(exp.model.kind in {"acdc", "dual"}, "match", "expected an AC–DC example")
    p = dict(exp.model._params)
    w = p["K_X_P"] * (1 + p["c_X_PS"] * p["K_X_S"] * signal) / (1 + p["K_X_S"] * signal)
    a = np.cbrt(w + 2)
    return {
        "peak": w / (w + 1),
        "k": (a - 1) / p["K_X_Z"],
        "n": 3 * a * a / (a * a + a + 1),
        "signal": signal,
        "criterion": "peak, half maximum and midpoint log slope",
    }
