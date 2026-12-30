"""Small, shared validators. Imported data is never executable code."""

from __future__ import annotations

import json
import math
from numbers import Real


class ValidationError(ValueError):
    """An invalid model or experiment, with a field path in its message."""


class SimulationError(RuntimeError):
    """The requested numerical process did not produce a valid trajectory."""


class CancelledError(SimulationError):
    """The caller cancelled the run."""


def require(condition, path, message):
    if not condition:
        raise ValidationError(f"{path}: {message}")


def number(value, path, *, positive=False):
    require(
        isinstance(value, Real)
        and not isinstance(value, bool)
        and math.isfinite(value)
        and (value > 0 if positive else value >= 0),
        path,
        f"expected a finite {'positive' if positive else 'non-negative'} number; got {value!r}",
    )
    return float(value)


def finite(value, path):
    require(
        isinstance(value, Real) and not isinstance(value, bool) and math.isfinite(value),
        path,
        f"expected a finite number; got {value!r}",
    )
    return float(value)


def integer(value, path, minimum=0, maximum=2**53 - 1):
    require(
        isinstance(value, int) and not isinstance(value, bool) and minimum <= value <= maximum,
        path,
        f"invalid integer {value!r}",
    )
    return value


def canonical(data):
    return json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def read_json(text):
    require(isinstance(text, str), "json", "expected JSON text; use load(path) for files")
    require(len(text.encode()) <= 16_000_000, "json", "file exceeds 16 MB")
    try:

        def pairs(items):
            result = {}
            for key, value in items:
                require(key not in result, key, "duplicate JSON key")
                result[key] = value
            return result

        return json.loads(text, object_pairs_hook=pairs)
    except (TypeError, json.JSONDecodeError) as exc:
        raise ValidationError(f"json: {exc}") from exc
