"""Full-resolution numerical records with lazy plotting and file export."""

from __future__ import annotations

import csv
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from ._validation import require


def readonly(value, dtype=float):
    result = np.array(value, dtype=dtype, copy=True)
    result.flags.writeable = False
    return result


@dataclass(frozen=True)
class Result:
    experiment: object
    time: np.ndarray
    values: np.ndarray
    inputs: np.ndarray
    metadata: dict = field(default_factory=dict)
    warnings: tuple[str, ...] = ()
    status: str = "success"
    counts: np.ndarray | None = None
    event_times: np.ndarray | None = None
    event_counts: np.ndarray | None = None

    def __post_init__(self):
        for key in ("time", "values", "inputs", "event_times"):
            value = getattr(self, key)
            if value is not None:
                object.__setattr__(self, key, readonly(value))
        for key in ("counts", "event_counts"):
            value = getattr(self, key)
            if value is not None:
                object.__setattr__(self, key, readonly(value, np.int64))

    @property
    def ids(self):
        return self.experiment.model.ids

    @property
    def units(self):
        return self.experiment.model.units

    def series(self, state):
        return self.values[:, self.experiment.model.resolve(state)]

    def observe(self, mapping=None, **kwargs):
        from .observations import observe

        return observe(self, mapping, **kwargs)

    @property
    def plot(self):
        from .plotting import ResultPlot

        return ResultPlot(self)

    @property
    def animate(self):
        """Replay this result as time traces or 2D/3D phase trajectories."""
        from .plotting.animation import ResultAnimation

        return ResultAnimation(self)

    def to_csv(self, path):
        with Path(path).open("w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(
                [
                    "run",
                    "t",
                    *["signal" if s == "S" else "input." + s for s in self.experiment.model.inputs],
                    *[
                        ("gene." + n if n in {"run", "t", "signal"} else n)
                        for n in self.experiment.model.names
                    ],
                ]
            )
            for i, t in enumerate(self.time):
                writer.writerow(
                    [self.metadata.get("run_id", 1), t, *self.inputs[i], *self.values[i]]
                )

    def to_npz(self, path):
        import json

        np.savez_compressed(
            path,
            time=self.time,
            values=self.values,
            inputs=self.inputs,
            ids=self.ids,
            metadata=json.dumps(self.metadata),
            experiment=self.experiment.to_json(),
        )


@dataclass(frozen=True)
class Ensemble:
    runs: tuple[Result, ...]
    failures: tuple[dict, ...] = ()

    @property
    def values(self):
        require(bool(self.runs), "ensemble", "no successful runs")
        require(
            all(np.array_equal(r.time, self.runs[0].time) for r in self.runs),
            "ensemble",
            "time grids are not aligned",
        )
        return np.stack([r.values for r in self.runs])

    def quantiles(self, probabilities=(0.05, 0.5, 0.95)):
        require(
            not self.failures, "ensemble", "failed runs must be resolved before computing quantiles"
        )
        return np.quantile(self.values, probabilities, axis=0)

    def to_csv(self, path):
        require(bool(self.runs), "ensemble", "no successful runs")
        first = self.runs[0]
        with Path(path).open("w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(
                [
                    "run",
                    "start_index",
                    "replicate_index",
                    "t",
                    *["input." + s for s in first.experiment.model.inputs],
                    *first.ids,
                ]
            )
            for result in self.runs:
                for i, t in enumerate(result.time):
                    m = result.metadata
                    writer.writerow(
                        [
                            m["run_id"],
                            m["start_index"],
                            m["replicate_index"],
                            t,
                            *result.inputs[i],
                            *result.values[i],
                        ]
                    )
