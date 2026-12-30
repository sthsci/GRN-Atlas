"""Local stability and the browser's conservative trajectory classification."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from itertools import product

import numpy as np
from scipy.optimize import root

from .._validation import require


def jacobian(field, state):
    state = np.array(state, dtype=float)
    base = field(state)
    matrix = np.empty((len(state), len(state)))
    for j, value in enumerate(state):
        h = np.cbrt(np.finfo(float).eps) * max(0.001, abs(value))
        shift = np.zeros(len(state))
        shift[j] = h
        if value >= h:
            matrix[:, j] = (field(state + shift) - field(state - shift)) / (2 * h)
        else:
            matrix[:, j] = (4 * field(state + shift) - 3 * base - field(state + 2 * shift)) / (
                2 * h
            )
    return matrix


@dataclass(frozen=True)
class Equilibrium:
    x: np.ndarray
    eigenvalues: np.ndarray
    stability: str
    residual: float
    condition: float
    seed: tuple
    note: str = "Local assessment; a finite seed search may miss other roots."


def examine(field, state, seed=()):
    matrix = jacobian(field, state)
    eig = np.linalg.eigvals(matrix)
    margin = 1e-7 * max(1, np.max(np.abs(eig)))
    has_positive = np.any(eig.real > margin)
    stability = (
        "stable"
        if np.all(eig.real < -margin)
        else "saddle"
        if has_positive and np.any(eig.real < -margin)
        else "unstable"
        if has_positive
        else "uncertain"
    )
    return Equilibrium(
        np.asarray(state),
        eig,
        stability,
        float(np.max(np.abs(field(state)))),
        float(np.linalg.cond(matrix)),
        tuple(seed),
    )


def equilibria(model, seeds=None, level=0, tolerance=1e-9):
    require(bool(model.ids), "equilibria", "add a gene")
    rates = model.evaluator()

    def field(x):
        p, d = rates(x, level)
        return p - d

    if seeds is None:
        upper = [max(1, (b + r) / max(d, 0.01)) for b, r, d in model._genes]
        if len(model.ids) <= 3:
            seeds = [
                [fraction * u for fraction, u in zip(row, upper)]
                for row in product((0, 0.05, 0.2, 0.5, 1), repeat=len(upper))
            ]
        else:
            seeds = np.random.default_rng(0).random((64, len(model.ids))) * upper
    found = []
    for seed in seeds:
        seed = np.asarray(seed, dtype=float)
        require(
            seed.shape == (len(model.ids),) and np.isfinite(seed).all() and np.all(seed >= 0),
            "equilibria.seeds",
            "invalid physical seed",
        )
        solved = root(field, seed, jac=lambda x: jacobian(field, np.maximum(x, 0)), tol=1e-11)
        x = np.maximum(solved.x, 0)
        if not np.isfinite(x).all() or np.any(solved.x < -tolerance):
            continue
        if np.max(np.abs(field(x))) > tolerance * (1 + np.max(x)):
            continue
        if any(np.allclose(x, eq.x, atol=1e-9, rtol=1e-7) for eq in found):
            continue
        found.append(examine(field, x, seed))
    return found


@dataclass
class Features:
    label: str
    mean: np.ndarray
    variance: np.ndarray
    minimum: np.ndarray
    maximum: np.ndarray
    amplitude: np.ndarray
    residual: float
    note: str
    period: float | None = None
    settling: float | None = None
    stability: str = "uncertain"
    version: str = "grnatlas-features/1"

    def to_dict(self):
        return {k: v.tolist() if isinstance(v, np.ndarray) else v for k, v in asdict(self).items()}

    def vector(self):
        values = np.r_[
            self.mean,
            self.variance,
            self.amplitude,
            np.nan if self.period is None else self.period,
            self.residual,
        ]
        return {
            "version": self.version,
            "values": values,
            "valid": np.isfinite(values),
            "label": self.label,
            "reason": self.note,
        }


def cycles(result, gene, start):
    peaks, amplitudes, intervals = [], [], []
    trough = np.inf
    values, times = result.values[:, gene], result.time
    for i in range(start + 1, len(times) - 1):
        value = values[i]
        if value > values[i - 1] and value >= values[i + 1]:
            if peaks:
                intervals.append(times[i] - times[peaks[-1]])
                amplitudes.append(values[peaks[-1]] - trough)
            peaks.append(i)
            trough = value
        else:
            trough = min(trough, value)
    return np.array(intervals), np.array(amplitudes), peaks


def analyse(result):
    e, values, times = result.experiment, result.values, result.time
    start = np.searchsorted(times, times[-1] / 2)
    tail = values[start:]
    end = values[-1]
    level = dict(zip(e.model.inputs, result.inputs[-1]))
    derivative = e.model.rhs(end, level)
    f = Features(
        "unresolved",
        tail.mean(axis=0),
        tail.var(axis=0),
        tail.min(axis=0),
        tail.max(axis=0),
        np.ptp(tail, axis=0),
        float(np.max(np.abs(derivative))),
        "No stable endpoint or persistent cycles confirmed. Extend the run or refine sampling.",
    )
    if e.process["kind"] != "ode":
        f.note = "Stochastic trajectory; deterministic attractor labels do not apply."
        return f
    driven = e.model.kind != "hill" or any(
        edge["from"] in e.model.inputs for edge in e.model.to_dict()["edges"]
    )
    if e.model.to_dict().get("regulation"):
        driven = bool(e.model.inputs)
    if driven and any(p.type != "constant" for p in e.protocols.values()):
        f.note = "Time-varying input. Hold inputs fixed to test autonomous dynamics."
        return f
    if len(times) < 5:
        f.note = "Too few samples. Reduce the output interval."
        return f
    cfg = e.settings
    noise = 30 * (cfg.atol + cfg.rtol * f.maximum)
    if np.all(np.abs(derivative) <= 1e-6 * (1 + end) + 5 * cfg.atol):
        roots = equilibria(e.model, [end], level=level)
        if roots and np.all(np.abs(roots[0].x - end) <= 1e-5 * (1 + roots[0].x)):
            eq = roots[0]
            f.stability = eq.stability
            if eq.stability != "stable":
                f.note = (
                    "Endpoint near a non-attracting or marginal root. Perturb the initial state."
                )
                return f
            settled = np.all(np.abs(values - eq.x) <= 0.01 * np.abs(eq.x) + 1e-6, axis=1)
            last_outside = np.flatnonzero(~settled)
            idx = last_outside[-1] + 1 if len(last_outside) else 0
            f.settling = float(times[idx]) if idx < len(times) else None
            damped = False
            for i in range(len(end)):
                heights = cycles(result, i, 0)[1]
                heights = heights[heights > noise[i]]
                if len(heights) >= 2:
                    heights = heights[np.argmax(heights) :]
                    damped |= (
                        len(heights) >= 2
                        and heights[-1] < 0.7 * heights[0]
                        and np.all(heights[1:] <= 1.02 * heights[:-1])
                    )
            f.label = "damped" if damped else "equilibrium"
            f.note = (
                "Shrinking cycles approach a locally stable equilibrium."
                if damped
                else "Small residual near a locally stable equilibrium for this start."
            )
            return f
    for i in np.argsort(-f.amplitude / noise):
        if f.amplitude[i] <= noise[i]:
            continue
        intervals, heights, peaks = cycles(result, i, start)
        if len(intervals) < 4:
            continue
        period, height = intervals.mean(), heights.mean()
        if height <= noise[i] or period < 10 * cfg.dt:
            continue
        if np.any(np.abs(intervals - period) > 0.06 * period + cfg.dt) or np.any(
            np.abs(heights - height) > 0.04 * height
        ):
            continue
        k = len(heights) // 2
        if abs(heights[:k].mean() - heights[-k:].mean()) > 0.015 * height:
            continue
        if heights[-1] < 0.997 * heights[0] and np.all(np.diff(heights) < 0):
            continue
        if period * (len(intervals) + 2.1) < times[-1] - times[start]:
            continue
        span = round(period / cfg.dt)
        early, late = values[start : start + span], values[-span:]
        active = f.amplitude >= noise
        if np.any(
            np.abs(early.mean(axis=0) - late.mean(axis=0))[active]
            > (0.06 * f.amplitude + noise)[active]
        ):
            continue
        if np.any(
            np.abs(np.ptp(early, axis=0) - np.ptp(late, axis=0))[active]
            > (0.12 * f.amplitude + noise)[active]
        ):
            continue
        f.label, f.period = "oscillatory", float(period)
        f.note = "Consistent late cycles. Extend the run to check for slow damping."
        return f
    return f
