"""Explicit unit-volume mass-action networks, including promoter switching.

Rate constants use falling factorial count propensities (no hidden factorial
division). Bound and free regulators are separate species when binding consumes
them. This profile uses count units, a unit volume and count scales of one.
"""

from __future__ import annotations

from math import prod

import numpy as np

from ._validation import integer, number, require
from .network import Network


class ReactionNetwork(Network):
    def __init__(self, name="Reaction network"):
        super().__init__(name)
        self._data.update(kind="reactions", reactions=[])

    def species(self, id, *, initial=0, name=None, x=150, y=130):
        return self.gene(
            id, name=name, rate=0, basal=0, decay=0, initial=initial, x=x, y=y, units="counts"
        )

    def reaction(self, id, reactants, products, *, rate, convention="falling_factorial"):
        self._data["reactions"].append(
            {
                "id": id,
                "reactants": dict(reactants),
                "products": dict(products),
                "rate": rate,
                "convention": convention,
            }
        )
        return self


def validate_reactions(data):
    ids = {g["id"] for g in data["genes"]}
    require(
        not data["edges"] and not data.get("inputs") and not data.get("regulation"),
        "reactions",
        "explicit reactions own all kinetics; graph gates and external schedules are unsupported",
    )
    require(
        all(g["rate"] == g["basal"] == g["decay"] == 0 for g in data["genes"]),
        "reactions",
        "species must have zero implicit production and decay",
    )
    reactions = data.get("reactions")
    require(
        isinstance(reactions, list) and len(reactions) <= 10000,
        "reactions",
        "expected a bounded reaction table",
    )
    seen = set()
    for r in reactions:
        require(
            isinstance(r.get("id"), str) and r["id"] not in seen,
            "reaction.id",
            "unique reaction ID required",
        )
        seen.add(r["id"])
        number(r.get("rate"), "reaction.rate")
        require(
            r.get("convention") == "falling_factorial",
            "reaction.convention",
            "declare falling_factorial rates",
        )
        for side in ("reactants", "products"):
            require(isinstance(r.get(side), dict), "reaction." + side, "expected stoichiometry")
            for id, count in r[side].items():
                require(id in ids, "reaction." + side, f"unknown species {id!r}")
                integer(count, "reaction.stoichiometry", 1, 100)
        require(
            r["reactants"] != r["products"], "reaction", "zero-change reactions are not allowed"
        )


def reaction_channels(model, state, discrete=True):
    reactions = model.to_dict()["reactions"]
    index = {id: i for i, id in enumerate(model.ids)}
    changes = np.zeros((len(state), len(reactions)), dtype=np.int64)
    hazards = np.empty(len(reactions))
    for j, reaction in enumerate(reactions):
        hazard = reaction["rate"]
        for id, count in reaction["reactants"].items():
            value = max(0, state[index[id]])
            hazard *= prod(max(0, value - k) for k in range(count)) if discrete else value**count
            changes[index[id], j] -= count
        for id, count in reaction["products"].items():
            changes[index[id], j] += count
        hazards[j] = hazard
    return changes, hazards


def telegraph(*, on=1, off=1, production=10, decay=1, copies=1):
    """Two-state promoter. Constant switching rates must be supplied explicitly."""
    integer(copies, "promoter.copies", 1)
    net = ReactionNetwork("Two-state promoter")
    net.species("off", initial=copies, x=60, y=50).species("on", x=240, y=50).species(
        "reporter", x=150, y=190
    )
    net.reaction("activate", {"off": 1}, {"on": 1}, rate=on)
    net.reaction("deactivate", {"on": 1}, {"off": 1}, rate=off)
    net.reaction("produce", {"on": 1}, {"on": 1, "reporter": 1}, rate=production)
    net.reaction("decay", {"reporter": 1}, {}, rate=decay)
    return net
