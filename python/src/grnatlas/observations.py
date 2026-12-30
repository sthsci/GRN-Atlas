"""Explicit observations of latent simulation states, without measurement noise."""

from dataclasses import dataclass

import numpy as np

from ._validation import require
from .result import readonly


@dataclass(frozen=True)
class Observation:
    time: np.ndarray
    values: np.ndarray
    valid: np.ndarray
    ids: tuple[str, ...]
    latent_ids: tuple[str, ...]
    units: tuple[str, ...]
    interpolation: str

    def __post_init__(self):
        for name in ("time", "values", "valid"):
            object.__setattr__(
                self, name, readonly(getattr(self, name), bool if name == "valid" else float)
            )


def observe(result, mapping=None, *, times=None, valid=None):
    """Select/rename states and sample them. Missing entries use a separate mask.

    Continuous output uses linear interpolation of stored samples, not solver
    dense output. SSA uses retained events or exact recorded sample times.
    """
    mapping = mapping or {id: id for id in result.ids}
    ids = tuple(mapping)
    columns = [result.experiment.model.resolve(id) for id in mapping.values()]
    time = result.time if times is None else np.asarray(times, dtype=float)
    require(
        time.ndim == 1
        and len(time) > 0
        and np.isfinite(time).all()
        and np.all(np.diff(time) > 0)
        and time[0] >= result.time[0]
        and time[-1] <= result.time[-1],
        "observations.time",
        "expected increasing times inside the simulated interval",
    )
    method = "linear interpolation of output samples"
    if result.experiment.process["kind"] == "ssa":
        method = "right-continuous jumps"
        if result.event_times is not None:
            index = np.searchsorted(result.event_times, time, side="right") - 1
            scale = [result.experiment.process["scale"][id] for id in result.ids]
            values = (result.event_counts[index] / scale)[:, columns]
        else:
            index = np.searchsorted(result.time, time)
            require(
                np.array_equal(result.time[index], time),
                "observations.time",
                "SSA needs exact output times or run(retain_events=True)",
            )
            values = result.values[index][:, columns]
    else:
        values = np.column_stack(
            [np.interp(time, result.time, result.values[:, i]) for i in columns]
        )
    mask = np.ones_like(values, dtype=bool) if valid is None else np.asarray(valid, dtype=bool)
    require(mask.shape == values.shape, "observations.valid", "mask shape differs from values")
    return Observation(
        time,
        values,
        mask,
        ids,
        tuple(result.ids[i] for i in columns),
        tuple(result.units[i] for i in columns),
        method,
    )
