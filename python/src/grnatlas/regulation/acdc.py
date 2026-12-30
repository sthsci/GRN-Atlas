"""Convert fixed AC–DC equations into independently enumerated binding states."""

from itertools import product
from math import comb

from .._validation import require


def editable(model):
    require(model.kind in {"acdc", "dual"}, "model", "expected a fixed AC–DC circuit")
    net = model.to_dict()
    p = {k[4:]: 10**v for k, v in net["params"].items()}
    regulation = {}
    for target, regulators in (("x", ["z"]), ("y", ["x"]), ("z", ["x", "y"])):
        induced = target == "x" or (target == "y" and model.kind == "dual")
        upper = target.upper()
        states = []
        for counts in product(range(4), repeat=len(regulators)):
            binding = {r: n for r, n in zip(regulators, counts) if n}
            weight = 1
            for r, n in zip(regulators, counts):
                weight *= comb(3, n) * p[f"K_{upper}_{r.upper()}"] ** n
            states.append({"binding": binding, "weight": weight, "activity": 0})
            if induced:
                states.append(
                    {
                        "binding": {**binding, "S": 1},
                        "weight": weight * p[f"K_{upper}_S"],
                        "activity": 0,
                    }
                )
        states.append({"binding": {}, "weight": p[f"K_{upper}_P"], "activity": 1})
        if induced:
            states.append(
                {
                    "binding": {"S": 1},
                    "weight": p[f"K_{upper}_P"] * p[f"c_{upper}_PS"] * p[f"K_{upper}_S"],
                    "activity": 1,
                }
            )
        regulation[target] = {"type": "occupancy", "states": states}
    net.update(kind="hill", regulation=regulation, params={})
    for gene, decay in zip(net["genes"], (1, p["delta_Y_tilde"], p["delta_Z_tilde"])):
        gene.update(basal=0, rate=1, decay=decay)
    from ..network import Network

    return Network.from_dict(net)
