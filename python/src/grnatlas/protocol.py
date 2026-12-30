"""Right-continuous inputs and explicit integration boundaries."""

from __future__ import annotations

from dataclasses import asdict, dataclass

import numpy as np

from ._validation import number, require


@dataclass(frozen=True)
class Protocol:
    type: str = "constant"
    level: float = 2
    start: float = 5
    width: float = 15
    period: float = 25
    points: tuple[tuple[float, float], ...] = ((0, 0), (5, 1), (20, 0))

    def __post_init__(self):
        require(
            self.type
            in {"constant", "step", "pulse", "periodic", "increasing", "decreasing", "piecewise"},
            "signal.type",
            repr(self.type),
        )
        for key in ("level", "start", "width", "period"):
            number(getattr(self, key), "signal." + key, positive=key in {"width", "period"})
        points = tuple(tuple(p) for p in self.points)
        require(len(points) > 0, "signal.points", "supply at least one [time, level] pair")
        previous = -1
        for pair in points:
            require(len(pair) == 2, "signal.points", "expected [time, level]")
            t, v = pair
            number(t, "signal.points.time")
            number(v, "signal.points.level")
            require(t > previous, "signal.points", "times must strictly increase")
            previous = t
        object.__setattr__(self, "points", points)

    @classmethod
    def from_dict(cls, data):
        require(isinstance(data, dict), "signal", "expected an object")
        require(set(data) <= set(cls.__dataclass_fields__), "signal", "unknown fields")
        return cls(**data)

    def to_dict(self):
        data = asdict(self)
        data["points"] = [list(p) for p in self.points]
        return data

    @property
    def continuous(self):
        return self.type in {"increasing", "decreasing"}

    def value(self, t, duration):
        elapsed = t - self.start
        if self.type == "constant":
            return self.level
        if self.type == "step":
            return self.level if elapsed >= 0 else 0.0
        if self.type == "pulse":
            return self.level if elapsed >= 0 and t < self.start + self.width else 0.0
        if self.type == "periodic":
            eps = 8 * np.finfo(float).eps * max(t, self.period)
            k = np.floor((elapsed + eps) / self.period)
            return (
                self.level if elapsed >= 0 and elapsed + eps < k * self.period + self.width else 0.0
            )
        if self.type == "increasing":
            return self.level * t / duration
        if self.type == "decreasing":
            return self.level * (1 - t / duration)
        index = np.searchsorted([p[0] for p in self.points], t, side="right")
        return self.points[index - 1][1] if index else 0.0

    def cuts(self, duration):
        times = []
        if self.type == "step":
            times = [self.start]
        elif self.type == "pulse":
            times = [self.start, self.start + self.width]
        elif self.type == "piecewise":
            times = [p[0] for p in self.points]
        elif self.type == "periodic":
            require(
                (duration - self.start) / self.period <= 100000,
                "signal.period",
                "too many discontinuities",
            )
            if duration > self.start:
                for t in np.arange(self.start, duration, self.period):
                    times.append(float(t))
                    if self.width < self.period:
                        times.append(float(t + self.width))
        return sorted({t for t in times if 0 < t < duration})


@dataclass(frozen=True)
class Settings:
    duration: float = 60
    dt: float = 0.05
    max_step: float = 0.25
    atol: float = 1e-9
    rtol: float = 1e-6
    method: str = "RK45"
    max_evaluations: int = 2_000_000

    def __post_init__(self):
        for key in ("duration", "dt", "max_step", "atol", "rtol"):
            number(getattr(self, key), "settings." + key, positive=True)
        require(
            self.method in {"RK45", "DOP853", "Radau", "BDF", "LSODA"},
            "settings.method",
            "unsupported solver",
        )
        require(
            isinstance(self.max_evaluations, int) and self.max_evaluations > 0,
            "settings.max_evaluations",
            "expected a positive integer",
        )
        require(self.duration / self.dt <= 250000, "settings.dt", "too many output samples")

    def grid(self, dimension=1):
        count = int(np.ceil(self.duration / self.dt))
        require((count + 1) * dimension <= 3_000_000, "settings.dt", "too many output values")
        # Exclude the endpoint before appending it: floating point multiples may overshoot.
        times = np.arange(count, dtype=float) * self.dt
        return np.append(
            times[times < self.duration * (1 - 4 * np.finfo(float).eps)], self.duration
        )
