"""Mutable circuit construction; compile() takes an independent snapshot."""

from __future__ import annotations

from copy import deepcopy

from ._validation import require


class Network:
    def __init__(self, name="Untitled network"):
        self._data = {
            "name": name,
            "kind": "hill",
            "logic": "and",
            "genes": [],
            "edges": [],
            "params": {},
            "inputs": [],
            "regulation": {},
            "modules": {},
            "connections": {},
        }

    @classmethod
    def from_dict(cls, data):
        result = cls()
        result._data.update(deepcopy(data))
        return result

    def to_dict(self):
        return deepcopy(self._data)

    def gene(
        self,
        id,
        *,
        name=None,
        rate=10,
        basal=0,
        decay=1,
        initial=0.1,
        x=150,
        y=130,
        units="dimensionless",
        regulation=None,
    ):
        require(
            id not in [g["id"] for g in self._data["genes"]] + self._data["inputs"],
            "gene.id",
            f"duplicate ID {id!r}",
        )
        self._data["genes"].append(
            dict(
                id=id,
                name=id if name is None else name,
                rate=rate,
                basal=basal,
                decay=decay,
                initial=initial,
                x=x,
                y=y,
                units=units,
            )
        )
        if regulation is not None:
            self._data["regulation"][id] = deepcopy(regulation)
        return self

    def input(self, id="S", *, units="dimensionless"):
        require(
            id not in self._data["inputs"] + [g["id"] for g in self._data["genes"]],
            "input.id",
            f"duplicate ID {id!r}",
        )
        self._data["inputs"].append(id)
        if units != "dimensionless":
            self._data.setdefault("input_units", {})[id] = units
        return self

    def _edge(self, source, target, sign, k, n):
        genes = [g["id"] for g in self._data["genes"]]
        require(source in genes + self._data["inputs"], "edge.from", f"unknown ID {source!r}")
        require(target in genes, "edge.to", f"unknown gene {target!r}")
        require(
            not any(e["from"] == source and e["to"] == target for e in self._data["edges"]),
            "edge",
            f"duplicate {source!r} → {target!r}",
        )
        self._data["edges"].append({"from": source, "to": target, "sign": sign, "k": k, "n": n})
        return self

    def activate(self, source, target, *, k=1, n=2):
        return self._edge(source, target, 1, k, n)

    def repress(self, source, target, *, k=1, n=2):
        return self._edge(source, target, -1, k, n)

    def regulate(self, target, law):
        require(target in [g["id"] for g in self._data["genes"]], "regulation", "unknown target")
        self._data["regulation"][target] = deepcopy(law)
        return self

    def add_module(self, name, network):
        require(
            name and "." not in name and name not in self._data["modules"],
            "module.name",
            "expected a unique name without dots",
        )
        data = network.to_dict()
        require(
            data["kind"] == "hill",
            "module.kind",
            "convert a fixed AC–DC model to editable occupancy before composition",
        )
        mapping = {g["id"]: name + "." + g["id"] for g in data["genes"]}
        mapping.update({i: name + "." + i for i in data.get("inputs", [])})
        occupied = set(self._data["inputs"]) | {g["id"] for g in self._data["genes"]}
        require(
            not (set(mapping.values()) & occupied), "module.ids", "namespaced IDs already exist"
        )
        require(
            data.get("time_unit", "model_time") == self._data.get("time_unit", "model_time"),
            "module.time_unit",
            "time conventions differ; rescale explicitly before composition",
        )
        self._data["modules"][name] = mapping
        for gene in data["genes"]:
            gene["id"] = mapping[gene["id"]]
            self._data["genes"].append(gene)
        self._data["inputs"].extend(mapping[i] for i in data.get("inputs", []))
        if data.get("input_units"):
            self._data.setdefault("input_units", {}).update(
                {mapping[k]: v for k, v in data["input_units"].items()}
            )
        for edge in data["edges"]:
            edge["from"], edge["to"] = mapping[edge["from"]], mapping[edge["to"]]
            self._data["edges"].append(edge)
        for gene in data["genes"]:
            old = next(k for k, v in mapping.items() if v == gene["id"])
            law = data.get("regulation", {}).get(old, {"type": "hill", "logic": data["logic"]})
            from .regulation import remap

            self._data["regulation"][gene["id"]] = remap(law, mapping)
        return self

    def connect(self, source, port):
        require(
            source in [g["id"] for g in self._data["genes"]],
            "connection.source",
            "source must be a dynamical gene",
        )
        require(port in self._data["inputs"], "connection.port", "missing or already driven input")
        source_units = next(
            g.get("units", "dimensionless") for g in self._data["genes"] if g["id"] == source
        )
        require(
            source_units == self._data.get("input_units", {}).get(port, "dimensionless"),
            "connection.units",
            "source and input units differ; an explicit conversion is required",
        )
        for edge in self._data["edges"]:
            if edge["from"] == port:
                edge["from"] = source
        from .regulation import remap

        self._data["regulation"] = {
            g: remap(law, {port: source}) for g, law in self._data["regulation"].items()
        }
        self._data["inputs"].remove(port)
        self._data.get("input_units", {}).pop(port, None)
        self._data["connections"][port] = source
        return self

    def copy(self):
        return Network.from_dict(self.to_dict())

    def edit_edge(self, source, target, *, operation="flip", sign=1, k=1, n=2):
        """Return a copy after one explicit Hill edge edit; retain every node ID."""
        require(self._data["kind"] == "hill", "edge", "fixed models need an editable duplicate")
        require(
            self._data["regulation"].get(target, {}).get("type", "hill") == "hill",
            "edge",
            "an occupancy edit requires explicit new binding assumptions",
        )
        require(operation in {"add", "delete", "flip"}, "edge.operation", "unknown operation")
        result = self.copy()
        edges = result._data["edges"]
        edge = next((e for e in edges if e["from"] == source and e["to"] == target), None)
        if operation == "add":
            result._edge(source, target, sign, k, n)
        else:
            require(edge is not None, "edge", "edge does not exist")
            if operation == "delete":
                edges.remove(edge)
            else:
                edge["sign"] *= -1
        result.compile()
        return result

    def compile(self, model=None, logic=None):
        from .model import Model

        data = self.to_dict()
        if model is not None:
            require(model in {"hill", "acdc", "dual"}, "model", "unknown family")
            data["kind"] = model
        if logic is not None:
            data["logic"] = logic
        return Model(data)

    def plot(self, ax=None, **kwargs):
        from .plotting import topology

        return topology(self.compile(), ax=ax, **kwargs)

    def layout(self, kind="circular"):
        import math

        require(kind in {"circular", "layered"}, "layout", "use circular or layered")
        n = len(self._data["genes"])
        for i, gene in enumerate(self._data["genes"]):
            if kind == "circular":
                a = 2 * math.pi * i / max(n, 1) - math.pi / 2
                gene.update(x=150 + 96 * math.cos(a), y=130 + 80 * math.sin(a))
            else:
                gene.update(x=30 + 240 * (i % 4) / 3, y=35 + 65 * (i // 4))
        return self
