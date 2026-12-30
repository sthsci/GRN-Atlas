"""Immutable compiled model, independent of solver and presentation state."""

from __future__ import annotations

import json
from dataclasses import dataclass, field

import numpy as np

from ._validation import canonical, finite, number, require
from .regulation import hill, occupancy, validate


@dataclass(frozen=True, init=False)
class Model:
    _json: str
    ids: tuple[str, ...]
    names: tuple[str, ...]
    inputs: tuple[str, ...]
    _terms: tuple = field(repr=False)
    _genes: tuple = field(repr=False)
    _laws: tuple = field(repr=False)
    _params: tuple = field(repr=False)
    kind: str
    logic: str

    def __init__(self, data):
        data = json.loads(canonical(data))
        require(isinstance(data.get("name"), str), "network.name", "expected text")
        require(
            data.get("kind") in {"hill", "acdc", "dual", "reactions"},
            "network.kind",
            "unknown model",
        )
        require(data.get("logic") in {"and", "or", "mean"}, "network.logic", "unknown logic")
        genes, edges = data.get("genes"), data.get("edges")
        require(
            isinstance(genes, list) and isinstance(edges, list), "network", "missing genes/edges"
        )
        inputs = data.setdefault(
            "inputs", ["S"] if any(e.get("from") == "S" for e in edges) else []
        )
        ids = [g.get("id") for g in genes]
        require(
            all(isinstance(s, str) and 0 < len(s) <= 200 for s in ids + inputs),
            "network.ids",
            "IDs must be nonempty strings of at most 200 characters",
        )
        require(
            len(set(ids + inputs)) == len(ids + inputs), "network.ids", "duplicate node or input"
        )
        require(
            isinstance(data.get("time_unit", "model_time"), str),
            "network.time_unit",
            "expected a unit label",
        )
        input_units = data.get("input_units", {})
        require(
            isinstance(input_units, dict)
            and set(input_units) <= set(inputs)
            and all(isinstance(u, str) and bool(u) for u in input_units.values()),
            "network.input_units",
            "supply unit labels for declared inputs",
        )
        for i, gene in enumerate(genes):
            require(
                isinstance(gene.get("units", "dimensionless"), str)
                and gene.get("units", "dimensionless"),
                f"genes[{i}].units",
                "expected a nonempty unit label",
            )
            require(
                isinstance(gene.get("name"), str) and gene["name"],
                f"genes[{i}].name",
                "missing name",
            )
            for key in ("initial", "basal", "rate", "decay"):
                number(gene.get(key), f"genes[{i}].{key}")
            for key in ("x", "y"):
                finite(gene.get(key), f"genes[{i}].{key}")
        index = {id: i for i, id in enumerate(ids + inputs)}
        seen = set()
        terms = [[] for _ in genes]
        for i, edge in enumerate(edges):
            pair = (edge.get("from"), edge.get("to"))
            require(pair[0] in index and pair[1] in ids, f"edges[{i}]", "unknown endpoint")
            require(pair not in seen, f"edges[{i}]", "duplicate edge")
            seen.add(pair)
            require(
                type(edge.get("sign")) is int and edge["sign"] in {-1, 1},
                f"edges[{i}].sign",
                "expected -1 or 1",
            )
            for key in ("k", "n"):
                number(edge.get(key), f"edges[{i}].{key}", positive=True)
            terms[index[pair[1]]].append((index[pair[0]], edge["k"], edge["n"], edge["sign"]))
        laws = data.setdefault("regulation", {})
        require(set(laws) <= set(ids), "regulation", "unknown target")
        for target, law in laws.items():
            validate(law, ids + inputs, f"regulation.{target}")
        params = data.setdefault("params", {})
        if data["kind"] == "reactions":
            from .reactions import validate_reactions

            validate_reactions(data)
        if data["kind"] in {"acdc", "dual"}:
            from .presets import acdc_data

            expected = (
                acdc_data()["dual"]
                if data["kind"] == "dual"
                else acdc_data()["examples"][0]["params"]
            )
            require(set(params) == set(expected), "network.params", "invalid AC–DC parameter table")
            require(
                ids == ["x", "y", "z"] and [g["name"] for g in genes] == ["X", "Y", "Z"],
                "network.genes",
                "AC–DC requires ordered x/X, y/Y, z/Z",
            )
            topology = {
                ("S", "x", 1),
                ("x", "y", -1),
                ("y", "z", -1),
                ("z", "x", -1),
                ("x", "z", -1),
            }
            if data["kind"] == "dual":
                topology.add(("S", "y", 1))
            require(
                {(e["from"], e["to"], e["sign"]) for e in edges} == topology,
                "network.edges",
                "invalid fixed AC–DC topology",
            )
            require(
                inputs == ["S"] and not laws,
                "network.regulation",
                "fixed AC–DC law cannot be edited",
            )
        transformed = {}
        for key, value in params.items():
            finite(value, "params." + key)
            if data["kind"] in {"acdc", "dual"}:
                require(
                    -300 <= value <= 300, "params." + key, "base-10 transform exceeds numeric range"
                )
                transformed[key[4:]] = 10.0**value
        for key, value in {
            "_json": canonical(data),
            "ids": tuple(ids),
            "names": tuple(g["name"] for g in genes),
            "inputs": tuple(inputs),
            "_terms": tuple(tuple(t) for t in terms),
            "_genes": tuple((g["basal"], g["rate"], g["decay"]) for g in genes),
            "_laws": tuple(
                canonical(laws.get(id, {"type": "hill", "logic": data["logic"]})) for id in ids
            ),
            "_params": tuple(transformed.items()),
            "kind": data["kind"],
            "logic": data["logic"],
        }.items():
            object.__setattr__(self, key, value)

    def to_dict(self):
        return json.loads(self._json)

    @property
    def network(self):
        from .network import Network

        return Network.from_dict(self.to_dict())

    @property
    def initial(self):
        return np.array([g["initial"] for g in self.to_dict()["genes"]])

    @property
    def units(self):
        return tuple(g.get("units", "dimensionless") for g in self.to_dict()["genes"])

    def resolve(self, name):
        if name in self.ids:
            return self.ids.index(name)
        matches = [i for i, label in enumerate(self.names) if name == label]
        require(len(matches) == 1, "state", f"unknown or ambiguous state {name!r}; use its ID")
        return matches[0]

    def evaluator(self):
        if self.kind == "reactions":
            from .reactions import reaction_channels

            def rates(state, signals=0):
                changes, hazards = reaction_channels(self, state, discrete=False)
                return np.maximum(changes, 0) @ hazards, np.maximum(-changes, 0) @ hazards

            return rates
        laws = tuple(json.loads(law) for law in self._laws)
        p = dict(self._params)
        ids = self.ids + self.inputs

        def rates(state, signals=0):
            x = np.maximum(np.asarray(state, dtype=float), 0)
            if isinstance(signals, dict):
                signal = [signals.get(id, 0) for id in self.inputs]
            elif np.isscalar(signals):
                signal = [signals] * len(self.inputs)
            else:
                signal = signals
            z = np.concatenate((x, np.asarray(signal)))
            if self.kind != "hill":
                s = signal[0]
                wx = p["K_X_P"] * (1 + p["c_X_PS"] * p["K_X_S"] * s) / (1 + p["K_X_S"] * s)
                wy = p["K_Y_P"]
                if self.kind == "dual":
                    wy *= (1 + p["c_Y_PS"] * p["K_Y_S"] * s) / (1 + p["K_Y_S"] * s)
                production = [
                    wx / (wx + (1 + p["K_X_Z"] * x[2]) ** 3),
                    wy / (wy + (1 + p["K_Y_X"] * x[0]) ** 3),
                    p["K_Z_P"]
                    / (p["K_Z_P"] + ((1 + p["K_Z_X"] * x[0]) * (1 + p["K_Z_Y"] * x[1])) ** 3),
                ]
                loss = x * np.array([1, p["delta_Y_tilde"], p["delta_Z_tilde"]])
            else:
                production, loss = [], []
                concentrations = dict(zip(ids, z))
                for i, ((basal, rate, decay), terms, law) in enumerate(
                    zip(self._genes, self._terms, laws)
                ):
                    if law["type"] == "occupancy":
                        control = occupancy(law["states"], concentrations)
                    elif law["type"] == "shifted_hill":
                        control = 1 + (law["fold"] - 1) * hill(
                            concentrations[law["source"]], law["k"], law["n"]
                        )
                    else:
                        gates = [hill(z[source], k, n, sign) for source, k, n, sign in terms]
                        logic = law.get("logic", self.logic)
                        control = (
                            1
                            if not gates
                            else np.prod(gates)
                            if logic == "and"
                            else 1 - np.prod(1 - np.array(gates))
                            if logic == "or"
                            else np.mean(gates)
                        )
                    production.append(basal + rate * control)
                    loss.append(decay * x[i])
            return np.asarray(production), np.asarray(loss)

        return rates

    def rates(self, state, signals=0):
        require(np.asarray(state).shape == (len(self.ids),), "state", "wrong dimension")
        require(
            np.isfinite(state).all() and np.min(state, initial=0) >= 0,
            "state",
            "use finite non-negative expression",
        )
        return self.evaluator()(state, signals)

    def rhs(self, state, signals=0):
        p, d = self.rates(state, signals)
        return p - d

    def equations(self, format="text"):
        from .io.equations import equations

        return equations(self, format=format)

    def dose_response(self, target, source, levels, *, state=None, signals=None):
        """Target production with the named regulator varied and all others held."""
        target_index = self.resolve(target)
        require(source in self.ids + self.inputs, "response.source", "unknown regulator ID")
        require(self.kind != "reactions", "response", "inspect explicit reaction channels instead")
        levels = np.asarray(levels, dtype=float)
        require(
            levels.ndim == 1
            and 2 <= len(levels) <= 4096
            and np.isfinite(levels).all()
            and np.all(levels >= 0)
            and np.all(np.diff(levels) > 0),
            "response.levels",
            "supply 2–4096 increasing nonnegative levels",
        )
        held = np.asarray(self.initial if state is None else state, dtype=float)
        require(
            held.shape == (len(self.ids),) and np.isfinite(held).all() and np.all(held >= 0),
            "response.state",
            "invalid held state",
        )
        inputs = {id: (signals or {}).get(id, 0) for id in self.inputs}
        values, rates = [], self.evaluator()
        for level in levels:
            x, u = held.copy(), dict(inputs)
            if source in self.ids:
                x[self.ids.index(source)] = level
            else:
                u[source] = level
            values.append(float(rates(x, u)[0][target_index]))
        require(np.isfinite(values).all(), "response", "nonfinite production")
        edge = next(
            (
                e
                for e in self.to_dict()["edges"]
                if e["from"] == source and e["to"] == self.ids[target_index]
            ),
            None,
        )
        warnings = []
        if edge and np.any(edge["sign"] * np.diff(values) < -1e-10 * max(1, max(values))):
            warnings.append(
                "The declared edge sign conflicts with production on this range at the held levels."
            )
        return {
            "source": source,
            "target": self.ids[target_index],
            "levels": levels.tolist(),
            "production": values,
            "held": {**dict(zip(self.ids, map(float, held))), **inputs},
            "warnings": warnings,
        }

    def equilibria(self, seeds=None, level=0, **kwargs):
        from .analysis import equilibria

        return equilibria(self, seeds=seeds, level=level, **kwargs)

    def parameters(self):
        """Stable coordinates and physical bounds, including promoter/reaction rates.

        ``fixed`` marks decorative parameters unused by the selected mechanism.
        A positive bound of zero is open; finite upper bounds are inclusive.
        AC–DC coordinates are already log10 values, never transformed twice.
        """
        entries = []
        net = self.to_dict()
        units = dict(zip(self.ids, self.units))
        units.update(
            {id: net.get("input_units", {}).get(id, "dimensionless") for id in self.inputs}
        )

        def add(
            path,
            value,
            location,
            *,
            unit="dimensionless",
            lower=0,
            upper=None,
            positive=False,
            fixed=False,
            category="kinetic",
            dependencies=(),
            transform="identity",
        ):
            entries.append(
                dict(
                    path=path,
                    id=path,
                    value=value,
                    location=location,
                    units=unit,
                    bounds=[lower, upper],
                    lower_open=positive,
                    fixed=fixed,
                    category=category,
                    dependencies=list(dependencies),
                    transform=transform,
                )
            )

        for i, gene in enumerate(net["genes"]):
            for key in ("rate", "basal", "decay", "initial"):
                unit = units[gene["id"]]
                if key == "decay":
                    unit = "1/model_time"
                elif key != "initial":
                    unit += "/model_time"
                add(
                    f"genes.{gene['id']}.{key}",
                    gene[key],
                    ["genes", i, key],
                    unit=unit,
                    category="initial" if key == "initial" else "kinetic",
                    dependencies=[gene["id"]],
                    fixed=self.kind != "hill" and key != "initial",
                )
        for i, edge in enumerate(net["edges"]):
            for key in ("k", "n"):
                add(
                    f"edges.{edge['from']}->{edge['to']}.{key}",
                    edge[key],
                    ["edges", i, key],
                    unit=units[edge["from"]] if key == "k" else "dimensionless",
                    positive=True,
                    dependencies=[edge["to"]],
                    category="regulation",
                    fixed=self.kind != "hill"
                    or net["regulation"].get(edge["to"], {}).get("type", "hill") != "hill",
                )
        for k, v in net["params"].items():
            add("params." + k, v, ["params", k], lower=-300, upper=300, transform="log10")
        for target, law in net["regulation"].items():
            if law["type"] == "shifted_hill":
                for key in ("k", "n", "fold"):
                    add(
                        f"regulation.{target}.{key}",
                        law[key],
                        ["regulation", target, key],
                        positive=key != "fold",
                        category="regulation",
                        dependencies=[target],
                        unit=units[law["source"]] if key == "k" else "dimensionless",
                    )
            for i, state in enumerate(law.get("states", [])):
                for key in ("weight", "activity"):
                    add(
                        f"regulation.{target}.states.{i}.{key}",
                        state.get(key, 1),
                        ["regulation", target, "states", i, key],
                        positive=key == "weight",
                        upper=1 if key == "activity" else None,
                        category="regulation",
                        dependencies=[target],
                    )
        for i, reaction in enumerate(net.get("reactions", [])):
            add(
                f"reactions.{reaction['id']}.rate",
                reaction["rate"],
                ["reactions", i, "rate"],
                unit="count^(1-order)/model_time",
                dependencies=set(reaction["reactants"]) | set(reaction["products"]),
            )
        return entries

    def editable(self):
        """Duplicate a fixed occupancy preset with explicit promoter configurations."""
        from .regulation.acdc import editable

        return editable(self)
