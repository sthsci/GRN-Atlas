"""Independent SciPy integration, split at every input discontinuity."""

from __future__ import annotations

import numpy as np
from scipy.integrate import solve_ivp

from .._validation import CancelledError, SimulationError
from ..result import Result


def simulate(experiment, initial, *, cancelled=None, progress=None, **_):
    e, cfg = experiment, experiment.settings
    grid = cfg.grid(len(e.model.ids))
    schedules = e.protocols
    cuts = sorted(
        {0.0, cfg.duration, *[t for p in schedules.values() for t in p.cuts(cfg.duration)]}
    )
    rates = e.model.evaluator()
    values = np.empty((len(grid), len(initial)))
    values[0] = state = np.array(initial, dtype=float)
    calls, steps = 0, 0

    for left, right in zip(cuts, cuts[1:]):
        held = {id: p.value((left + right) / 2, cfg.duration) for id, p in schedules.items()}

        def rhs(t, x):
            nonlocal calls
            calls += 1
            if cancelled and cancelled():
                raise CancelledError("run cancelled")
            if calls > cfg.max_evaluations:
                raise SimulationError(
                    "RHS evaluation budget exceeded; check stiffness or shorten the run"
                )
            signals = {
                id: p.value(t, cfg.duration) if p.continuous else held[id]
                for id, p in schedules.items()
            }
            with np.errstate(over="raise", invalid="raise", divide="raise"):
                try:
                    production, loss = rates(x, signals)
                    dx = production - loss
                except FloatingPointError as exc:
                    raise SimulationError(f"non-finite rates at t={t}") from exc
            if not np.isfinite(dx).all():
                raise SimulationError(f"non-finite derivative at t={t}")
            return dx

        solution = solve_ivp(
            rhs,
            (left, right),
            state,
            method=cfg.method,
            rtol=cfg.rtol,
            atol=cfg.atol,
            max_step=cfg.max_step,
            dense_output=True,
        )
        if not solution.success:
            raise SimulationError(solution.message)
        steps += len(solution.t) - 1
        if not np.isfinite(solution.y).all() or np.min(solution.y) < -10 * cfg.atol:
            raise SimulationError(
                "invalid domain: material negative expression; refine solver controls"
            )
        indices = np.flatnonzero((grid > left) & (grid <= right))
        if len(indices):
            values[indices] = solution.sol(grid[indices]).T
        state = np.maximum(solution.y[:, -1], 0)
        if progress:
            progress(right / cfg.duration)
    if not np.isfinite(values).all() or np.min(values) < -10 * cfg.atol:
        raise SimulationError("invalid interpolated state; refine solver controls")
    clipped = int(np.count_nonzero(values < 0))
    values = np.maximum(values, 0)
    inputs = np.array(
        [[p.value(t, cfg.duration) for p in schedules.values()] for t in grid]
    ).reshape(len(grid), -1)
    warnings = (
        (f"Clipped {clipped} values within 10 absolute tolerances of zero.",) if clipped else ()
    )
    return Result(
        e,
        grid,
        values,
        inputs,
        {
            "algorithm": "SciPy " + cfg.method,
            "evaluations": calls,
            "steps": steps,
            "requested_dt": cfg.dt,
            "atol": cfg.atol,
            "rtol": cfg.rtol,
        },
        warnings,
    )
