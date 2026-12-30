"""Exact browser presets and the attributed AC–DC parameter table."""

from __future__ import annotations

import json
from importlib.resources import files

from ._validation import require

NAMES = (
    "Repressilator",
    "Toggle switch",
    "Constitutive expression",
    "Positive autoregulation",
    "Negative autoregulation",
    "Mutual activation",
    "Coherent feed-forward loop",
    "Incoherent feed-forward loop",
    "AC–DC · HHHH",
    "AC–DC · Two inducers",
    "Blank network",
)
KEYS = (
    "repressilator",
    "toggle",
    "constitutive",
    "positive",
    "negative",
    "mutual_activation",
    "coherent",
    "incoherent",
    "acdc",
    "dual",
    "blank",
)


def acdc_data():
    return json.loads(files("grnatlas").joinpath("data/acdc.json").read_text())


def acdc_network(id="HHHH", two=False):
    data = acdc_data()
    entry = next((e for e in data["examples"] if e["id"] == id), None)
    require(entry is not None or two, "preset", f"unknown AC–DC example {id!r}")
    p = data["dual"] if two else entry["params"]

    def node(id, x, y, decay):
        return dict(id=id, name=id.upper(), x=x, y=y, initial=0, basal=0, rate=1, decay=decay)

    pairs = [
        ("S", "x"),
        *(([("S", "y")]) if two else []),
        ("x", "y"),
        ("y", "z"),
        ("z", "x"),
        ("x", "z"),
    ]
    return {
        "name": "AC–DC · " + ("Two inducers" if two else id),
        "kind": "dual" if two else "acdc",
        "logic": "and",
        "inputs": ["S"],
        "genes": [
            node("x", 150, 106, 1),
            node("y", 65, 211, 10 ** p["log_delta_Y_tilde"]),
            node("z", 235, 211, 10 ** p["log_delta_Z_tilde"]),
        ],
        "params": p,
        "edges": [
            {
                "from": a,
                "to": b,
                "sign": 1 if a == "S" else -1,
                "k": 10 ** p[f"log_K_{b.upper()}_{a.upper()}"],
                "n": 1 if a == "S" else 3,
            }
            for a, b in pairs
        ],
    }


def defaults(net):
    published = net["kind"] != "hill"
    return {
        "net": net,
        "signal": {
            "type": "constant",
            "level": 100 if net["kind"] == "dual" else 0.1 if published else 2,
            "start": 5,
            "width": 15,
            "period": 25,
            "points": [[0, 0], [5, 1], [20, 0]],
        },
        "settings": {
            "duration": 200 if published else 60,
            "dt": 0.05,
            "maxStep": 0.25,
            "atol": 1e-11 if published else 1e-9,
            "rtol": 1e-8 if published else 1e-6,
        },
        "seed": 42,
    }


def preset(name="repressilator"):
    from .experiment import Experiment

    if isinstance(name, int):
        require(0 <= name < len(KEYS), "preset", "unknown preset index")
        index = name
    else:
        key = str(name).lower().replace(" ", "_").replace("-", "_")
        aliases = {n.lower().replace(" ", "_").replace("-", "_"): i for i, n in enumerate(NAMES)}
        if key not in KEYS and key not in aliases:
            return Experiment.from_dict(defaults(acdc_network(name)))
        index = KEYS.index(key) if key in KEYS else aliases[key]
    if index in (8, 9):
        return Experiment.from_dict(defaults(acdc_network(two=index == 9)))

    def gene(id, x, y, initial):
        return dict(id=id, name=id.upper(), x=x, y=y, initial=initial, rate=10, basal=0, decay=1)

    x, y, z = gene("x", 150, 51, 2), gene("y", 242, 208, 0.2), gene("z", 58, 208, 0.1)
    net = dict(name=NAMES[index], kind="hill", logic="and", genes=[x, y, z], edges=[], params={})
    e = defaults(net)

    def edge(a, b, sign=-1, n=2):
        return {"from": a, "to": b, "sign": sign, "n": n, "k": 1}

    if index == 0:
        net["edges"] = [edge("x", "y", n=3), edge("y", "z", n=3), edge("z", "x", n=3)]
        e["settings"]["duration"] = 45
    elif index in (1, 5):
        net["genes"] = [x, y]
        x.update(x=70, y=130)
        y.update(x=230, y=130)
        if index == 5:
            x["initial"] = y["initial"] = 0.05
        net["edges"] = [
            edge("x", "y", -1 if index == 1 else 1),
            edge("y", "x", -1 if index == 1 else 1),
        ]
    elif index < 5:
        x.update(x=150, y=138, initial=0.05 if index == 3 else 0)
        net["genes"] = [x]
        net["edges"] = [] if index == 2 else [edge("x", "x", 1 if index == 3 else -1)]
    elif index <= 7:
        x.update(x=150, y=106, initial=0)
        y.update(x=57, initial=0, rate=1, decay=0.4)
        z.update(x=243, initial=0)
        net["edges"] = [
            edge("S", "x", 1),
            edge("x", "y", 1),
            edge("x", "z", 1),
            edge("y", "z", 1 if index == 6 else -1),
        ]
        e["signal"]["type"] = "pulse"
    else:
        net["genes"] = []
    return Experiment.from_dict(e)


def initial_states(net, seed, count):
    """Browser v1 LCG, including the discarded draws for run one."""
    state, result = seed % 2**32, []
    for run in range(count):
        row = []
        for gene in net["genes"]:
            state = (1664525 * state + 1013904223) % 2**32
            upper = (
                (gene["rate"] + gene["basal"]) / max(0.01, gene["decay"])
                if net["kind"] == "hill"
                else 1
            )
            row.append(gene["initial"] if run == 0 else state / 2**32 * upper)
        result.append(row)
    return result
