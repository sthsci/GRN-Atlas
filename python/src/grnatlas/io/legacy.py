"""Strict adapter for the browser's grn-atlas/1 boundary."""

from __future__ import annotations

import re
from copy import deepcopy

from .._validation import finite, integer, number, require
from ..model import Model
from ..presets import defaults, initial_states
from ..protocol import Protocol, Settings


def validate_v1(value):
    require(isinstance(value, dict), "experiment", "expected an object")
    data = deepcopy(value)
    require(data.get("schema", "grn-atlas/1") == "grn-atlas/1", "schema", "unsupported version")
    if "net" not in data:
        data = defaults(data)
    net = data.get("net")
    require(isinstance(net, dict), "net", "expected a network")
    require(
        isinstance(net.get("name"), str) and len(net["name"]) <= 80,
        "net.name",
        "maximum 80 characters",
    )
    require(
        isinstance(net.get("genes"), list) and len(net["genes"]) <= 32,
        "net.genes",
        "maximum 32 genes",
    )
    require(
        isinstance(net.get("edges"), list) and len(net["edges"]) <= 1056,
        "net.edges",
        "maximum 1056 edges",
    )
    names = set()
    for i, gene in enumerate(net["genes"]):
        p = f"net.genes[{i}]"
        require(
            isinstance(gene.get("id"), str)
            and re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]{0,40}", gene["id"])
            and gene["id"] != "S",
            p + ".id",
            "invalid or reserved v1 gene ID",
        )
        name = gene.get("name")
        require(
            isinstance(name, str)
            and re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,15}", name)
            and name != "S"
            and name not in names,
            p + ".name",
            "invalid or duplicate v1 gene name",
        )
        names.add(name)
        for key, upper in (("x", 300), ("y", 260)):
            require(
                number(gene.get(key), p + "." + key) <= upper,
                p + "." + key,
                f"must be at most {upper}",
            )
    require(isinstance(net.get("params"), dict), "net.params", "expected a parameter table")
    for key, v in net["params"].items():
        require(re.fullmatch(r"log_[a-zA-Z_]+", key), "net.params", f"invalid name {key!r}")
        finite(v, "net.params." + key)
    require(
        not net.get("regulation") and not net.get("modules") and not net.get("connections"),
        "net",
        "extended mechanisms require grn-atlas/2",
    )
    require(set(net.get("inputs", [])) <= {"S"}, "net.inputs", "v1 supports only S")
    # An unlinked S still has a schedule in the legacy format.
    net["inputs"] = ["S"]
    model = Model(net)
    signal = data.get("signal")
    require(
        isinstance(signal, dict) and set(Protocol.__dataclass_fields__) <= set(signal),
        "signal",
        "missing protocol fields",
    )
    Protocol.from_dict(signal)
    settings = data.get("settings")
    require(
        isinstance(settings, dict)
        and {"duration", "dt", "maxStep", "atol", "rtol"} <= set(settings),
        "settings",
        "missing integration controls",
    )
    require(
        set(settings) == {"duration", "dt", "maxStep", "atol", "rtol"},
        "settings",
        "extended solver settings require v2",
    )
    Settings(**{("max_step" if k == "maxStep" else k): v for k, v in settings.items()})
    require(
        settings["duration"] / settings["dt"] <= 100000, "settings.dt", "v1 allows 100000 intervals"
    )
    integer(data.get("seed"), "seed", -(2**53 - 1))
    if "starts" in data:
        starts = data["starts"]
        require(
            isinstance(starts, list) and 1 <= len(starts) <= 24, "starts", "v1 requires 1–24 starts"
        )
        require(
            starts == initial_states(net, data["seed"], len(starts)),
            "starts",
            "does not match the v1 seed and gene levels",
        )
    data["net"] = model.to_dict()
    return data


def strip_network(net):
    net = deepcopy(net)
    for key in ("inputs", "regulation", "modules", "connections"):
        net.pop(key, None)
    for gene in net["genes"]:
        gene.pop("units", None)
    return net
