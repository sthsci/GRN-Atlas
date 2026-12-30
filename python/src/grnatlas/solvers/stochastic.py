"""Reference direct SSA and Itô chemical Langevin solvers.

The reduced model requires an explicit expression-to-count scale. Sampling does
not change SSA events. CLE samples linearly interpolate the internal mesh and
fail on negative trials rather than silently biasing the distribution.
"""

from __future__ import annotations

import math

import numpy as np

from .._validation import CancelledError, SimulationError, integer, number, require
from ..result import Result


def validate_process(exp, process):
    kind = process.get("kind")
    require(kind in {"ode", "ssa", "cle"}, "process.kind", "unknown process")
    if kind == "ode":
        require(set(process) == {"kind"}, "process", "ODE has no stochastic controls")
        return
    require(
        set(process) <= {"kind", "scale", "initial_counts", "step", "max_events"},
        "process",
        "unknown stochastic controls",
    )
    scale = process.get("scale")
    require(
        isinstance(scale, dict) and set(scale) == set(exp.model.ids),
        "process.scale",
        "supply a positive count scale for every state",
    )
    for id, value in scale.items():
        number(value, "process.scale." + id, positive=True)
    if exp.model.kind == "reactions":
        require(
            all(v == 1 for v in scale.values()),
            "process.scale",
            "explicit unit-volume reaction models require count scales of one",
        )
    counts = process.get("initial_counts")
    if counts is not None:
        require(len(exp.starts) == 1, "process.initial_counts", "explicit counts require one start")
        require(
            isinstance(counts, dict) and set(counts) == set(scale),
            "process.initial_counts",
            "supply every state",
        )
        for id, value in counts.items():
            integer(value, "process.initial_counts." + id, 0, 2**52)
        require(
            np.allclose(
                exp.starts[0], [counts[id] / scale[id] for id in exp.model.ids], rtol=1e-14, atol=0
            ),
            "process.initial_counts",
            "counts and concentration starts disagree",
        )
    if kind == "ssa":
        require(
            not any(p.continuous for p in exp.protocols.values()),
            "process.ssa",
            "continuous ramps need an integrated-hazard solver; use step or piecewise inputs",
        )
        if counts is None:
            for state in exp.starts:
                values = np.asarray(state) * [scale[id] for id in exp.model.ids]
                require(
                    np.isfinite(values).all()
                    and np.all(values <= 2**52)
                    and np.all(values == np.floor(values)),
                    "process.initial_counts",
                    "supply integer counts explicitly; no implicit rounding",
                )
    if kind == "cle":
        number(process.get("step"), "process.step", positive=True)
    integer(process.get("max_events", 1_000_000), "process.max_events", 1, 100_000_000)


def channels(exp, state, signals, scale):
    """Return count-change columns V and count hazards a."""
    if exp.model.kind == "reactions":
        from ..reactions import reaction_channels

        return reaction_channels(exp.model, state * scale, discrete=exp.process["kind"] == "ssa")
    production, loss = exp.model.evaluator()(state, signals)
    identity = np.eye(len(state), dtype=int)
    return np.concatenate((identity, -identity), axis=1), np.r_[scale * production, scale * loss]


def simulate(exp, initial, *, rng, cancelled=None, retain_events=False):
    process, cfg = exp.process, exp.settings
    validate_process(exp, process)
    scale = np.array([process["scale"][id] for id in exp.model.ids], dtype=float)
    grid = cfg.grid(len(scale))
    schedules = exp.protocols
    boundaries = sorted(
        {cfg.duration, *[t for p in schedules.values() for t in p.cuts(cfg.duration)]}
    )

    def signals_at(t):
        return {id: p.value(t, cfg.duration) for id, p in schedules.items()}

    inputs = np.array([list(signals_at(t).values()) for t in grid]).reshape(len(grid), -1)
    counts = (
        np.array([process["initial_counts"][id] for id in exp.model.ids], dtype=np.int64)
        if "initial_counts" in process
        else np.asarray(initial) * scale
    )
    state = counts / scale
    realised_initial_counts = counts.copy()
    values = np.empty((len(grid), len(scale)))
    values[0] = state
    index, time, boundary, steps = 1, 0.0, 0, 0
    event_times, event_counts = [0.0], [counts.copy()]
    retained_counts = np.empty_like(values, dtype=np.int64) if process["kind"] == "ssa" else None
    if retained_counts is not None:
        counts = counts.astype(np.int64)
        retained_counts[0] = counts
    while time < cfg.duration:
        if cancelled and cancelled():
            raise CancelledError("run cancelled")
        if steps >= process.get("max_events", 1_000_000):
            raise SimulationError("stochastic work budget exceeded")
        V, hazards = channels(exp, state, signals_at(time), scale)
        if np.any(hazards < 0) or not np.isfinite(hazards).all():
            raise SimulationError(f"invalid propensity at t={time}")
        if process["kind"] == "ssa":
            total = float(hazards.sum())
            if not math.isfinite(total):
                raise SimulationError("total propensity is not finite")
            event = time + rng.exponential(1 / total) if total > 0 else math.inf
            end = min(event, boundaries[boundary])
            if end <= time:
                raise SimulationError("SSA waiting time underflow")
            while index < len(grid) and grid[index] < end:
                values[index] = state
                retained_counts[index] = counts
                index += 1
            if event < boundaries[boundary]:
                choice = min(
                    int(np.searchsorted(np.cumsum(hazards), rng.random() * total, side="right")),
                    len(hazards) - 1,
                )
                counts = counts + V[:, choice]
                if np.any(counts < 0) or np.any(counts > 2**52):
                    raise SimulationError("reaction left the supported integer count domain")
                state = counts / scale
                steps += 1
                if retain_events:
                    event_times.append(end)
                    event_counts.append(counts.copy())
            else:
                boundary += 1
            time = end
            while index < len(grid) and grid[index] <= time:
                values[index] = state
                retained_counts[index] = counts
                index += 1
        else:
            h = min(process["step"], boundaries[boundary] - time)
            if time + h <= time:
                raise SimulationError("CLE step underflow")
            increments = hazards * h + np.sqrt(hazards * h) * rng.standard_normal(len(hazards))
            trial = state + (V @ increments) / scale
            if not np.isfinite(trial).all() or np.any(trial < 0):
                bad = exp.model.ids[int(np.argmin(trial))]
                raise SimulationError(
                    f"negative CLE trial for {bad} at t={time + h}; use SSA or refine the step"
                )
            end = min(time + h, boundaries[boundary])
            while index < len(grid) and grid[index] <= end:
                weight = (grid[index] - time) / h
                values[index] = state + weight * (trial - state)
                index += 1
            state, time = trial, end
            if time == boundaries[boundary]:
                boundary += 1
            steps += 1
    warnings = ("Reduced birth–death model; count scales are modelling assumptions.",)
    return Result(
        exp,
        grid,
        values,
        inputs,
        {
            "algorithm": "Gillespie direct SSA"
            if process["kind"] == "ssa"
            else "Itô Euler–Maruyama",
            "steps": steps,
            "generator": "PCG64",
            "count_scales": scale.tolist(),
            "sampling": "right-continuous"
            if process["kind"] == "ssa"
            else "linear interpolation on internal mesh",
            "initial_counts": realised_initial_counts.tolist(),
        },
        warnings,
        counts=retained_counts,
        event_times=np.array(event_times) if retain_events else None,
        event_counts=np.array(event_counts) if retain_events and process["kind"] == "ssa" else None,
    )
