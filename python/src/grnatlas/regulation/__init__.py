"""Validated Hill and equilibrium binding-state laws."""

from __future__ import annotations

from copy import deepcopy
from math import log

import numpy as np
from scipy.special import logsumexp

from .._validation import finite, integer, number, require


def hill(z, k, n, sign=1):
    z = max(0.0, float(z))
    ratio = (z / k) ** n if z <= k else (k / z) ** n
    return (ratio if (z <= k) == (sign == 1) else 1.0) / (1 + ratio)


def validate(law, ids, path):
    require(isinstance(law, dict), path, "expected a mechanism object")
    kind = law.get("type")
    require(kind in {"hill", "shifted_hill", "occupancy"}, path + ".type", "unknown mechanism")
    if kind == "hill":
        require(law.get("logic", "and") in {"and", "or", "mean"}, path, "invalid logic")
    elif kind == "shifted_hill":
        require(law.get("source") in ids, path + ".source", "unknown regulator")
        number(law.get("k"), path + ".k", positive=True)
        number(law.get("n"), path + ".n", positive=True)
        number(law.get("fold"), path + ".fold")
        require(
            law.get("scaling") == "rate",
            path + ".scaling",
            "explicitly set scaling='rate': production = basal + rate * H",
        )
    else:
        states = law.get("states")
        require(
            isinstance(states, list) and 1 <= len(states) <= 4096,
            path + ".states",
            "supply 1–4096 states; no silent truncation",
        )
        empty = False
        for i, state in enumerate(states):
            p = f"{path}.states[{i}]"
            weight = number(state.get("weight", 1), p + ".weight", positive=True)
            finite(log(weight), p + ".log_weight")
            activity = number(state.get("activity"), p + ".activity")
            require(activity <= 1, p + ".activity", "activity must be in [0,1]")
            binding = state.get("binding", {})
            require(isinstance(binding, dict), p + ".binding", "expected regulator multiplicities")
            empty |= not binding
            for source, count in binding.items():
                require(source in ids, p + ".binding", f"unknown regulator {source!r}")
                integer(count, p + ".binding." + source, 1, 1000)
        require(empty, path, "an unbound state is required to define zero-input activity")


def occupancy(states, concentrations):
    weights = []
    for state in states:
        w = log(state.get("weight", 1))
        for source, count in state.get("binding", {}).items():
            value = concentrations[source]
            if value <= 0:
                w = -np.inf
                break
            w += count * log(value)
        weights.append(w)
    normal = logsumexp(weights)
    return float(np.dot(np.exp(np.array(weights) - normal), [s["activity"] for s in states]))


def cooperative_pair(a, b, *, ka=1, kb=1, omega=1, exclusive=False):
    """Two one-site activators. Only the joint state is active."""
    require(a != b, "binding", "two distinct regulator IDs are required")
    for value in (ka, kb, omega):
        number(value, "binding parameter", positive=True)
    states = [
        {"binding": {}, "weight": 1, "activity": 0},
        {"binding": {a: 1}, "weight": 1 / ka, "activity": 0},
        {"binding": {b: 1}, "weight": 1 / kb, "activity": 0},
    ]
    if not exclusive:
        states.append({"binding": {a: 1, b: 1}, "weight": omega / ka / kb, "activity": 1})
    return {"type": "occupancy", "states": states}


def remap(law, mapping):
    result = deepcopy(law)
    if "source" in result:
        result["source"] = mapping.get(result["source"], result["source"])
    for state in result.get("states", []):
        binding = {}
        for k, v in state.get("binding", {}).items():
            key = mapping.get(k, k)
            binding[key] = binding.get(key, 0) + v
        state["binding"] = binding
    return result


def independent_sites(affinities, *, logic="and", max_states=4096):
    """One independent site per regulator; active when all/any sites are bound.

    Affinities map each regulator ID to a dissociation threshold in its units.
    Enumerate exactly 2**N configurations, checking the budget before allocation.
    """
    from itertools import combinations
    from math import prod

    require(logic in {"and", "or"}, "binding.logic", "use and or or")
    require(bool(affinities), "binding", "declare at least one site")
    require(
        2 ** len(affinities) <= min(max_states, 4096),
        "binding.states",
        "state budget exceeded; use factorised Hill gates for independent one-site binding",
    )
    for value in affinities.values():
        number(value, "binding.k", positive=True)
    states = []
    for size in range(len(affinities) + 1):
        for bound in combinations(affinities, size):
            states.append(
                dict(
                    binding={id: 1 for id in bound},
                    weight=prod(1 / affinities[id] for id in bound),
                    activity=int(size == len(affinities) if logic == "and" else size > 0),
                )
            )
    return dict(type="occupancy", states=states)


def mutually_exclusive(affinities, *, active=()):
    """Competition for one site; no simultaneous binding configurations."""
    require(set(active) <= set(affinities), "binding.active", "unknown regulator")
    states = [dict(binding={}, weight=1, activity=0)]
    for id, k in affinities.items():
        number(k, "binding.k", positive=True)
        states.append(dict(binding={id: 1}, weight=1 / k, activity=int(id in active)))
    return dict(type="occupancy", states=states)


def polymerase_recruitment(
    affinities, *, polymerase_weight, recruitment, excluded=(), max_states=4096
):
    """Independent regulator sites and an explicit polymerase-bound configuration.

    ``recruitment[id]`` multiplies polymerase affinity when that site is bound.
    ``excluded`` forbids polymerase binding with any listed regulator.
    Polymerase concentration is included in its dimensionless baseline weight.
    """
    from math import prod

    number(polymerase_weight, "polymerase_weight", positive=True)
    require(
        set(recruitment) == set(affinities) and set(excluded) <= set(affinities),
        "binding",
        "declare recruitment for every regulator and valid exclusions",
    )
    for value in recruitment.values():
        number(value, "recruitment", positive=True)
    require(
        2 ** (len(affinities) + 1) <= min(max_states, 4096),
        "binding.states",
        "state budget exceeded before enumeration",
    )
    states = independent_sites(affinities)["states"] if affinities else [dict(binding={}, weight=1)]
    configurations = []
    for state in states:
        configurations.append({**state, "activity": 0})
        if not (set(state["binding"]) & set(excluded)):
            configurations.append(
                {
                    **state,
                    "activity": 1,
                    "weight": state["weight"]
                    * polymerase_weight
                    * prod(recruitment[id] for id in state["binding"]),
                }
            )
    return dict(type="occupancy", states=configurations)
