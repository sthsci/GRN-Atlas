"""Frozen experiments, lossless adapters and explicit parameter changes."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, replace
from pathlib import Path

import numpy as np

from ._validation import canonical, integer, read_json, require
from .model import Model
from .protocol import Protocol, Settings


@dataclass(frozen=True, init=False)
class Experiment:
    model: Model
    settings: Settings
    seed: int
    replicates: int
    _protocols: tuple
    starts: tuple
    _process: str
    _metadata: str

    def __init__(
        self,
        model,
        *,
        duration=60,
        dt=0.05,
        seed=42,
        signal=None,
        protocols=None,
        initial=None,
        starts=None,
        max_step=0.25,
        atol=1e-9,
        rtol=1e-6,
        method="RK45",
        max_evaluations=2_000_000,
        process=None,
        metadata=None,
        replicates=1,
    ):
        if not isinstance(model, Model):
            model = model.compile()
        settings = Settings(duration, dt, max_step, atol, rtol, method, max_evaluations)
        integer(seed, "seed", -(2**53 - 1))
        integer(replicates, "replicates", 1, 100000)
        schedules = (
            protocols
            if protocols is not None
            else {id: signal or Protocol() for id in model.inputs}
        )
        require(
            set(schedules) == set(model.inputs),
            "protocols",
            "supply exactly one protocol per unconnected input",
        )
        schedules = tuple(
            (id, p if isinstance(p, Protocol) else Protocol.from_dict(p))
            for id, p in schedules.items()
        )
        states = starts if starts is not None else [model.initial if initial is None else initial]
        states = tuple(tuple(float(v) for v in row) for row in states)
        require(len(states) > 0, "starts", "supply at least one state")
        for state in states:
            require(
                len(state) == len(model.ids)
                and np.isfinite(state).all()
                and all(v >= 0 for v in state),
                "initial",
                "wrong dimension, negative or nonfinite state",
            )
        proc = process or {"kind": "ode"}
        require(proc.get("kind") in {"ode", "ssa", "cle"}, "process.kind", "unknown process")
        for key, value in {
            "model": model,
            "settings": settings,
            "seed": seed,
            "replicates": replicates,
            "_protocols": schedules,
            "starts": states,
            "_process": canonical(proc),
            "_metadata": canonical(metadata or {}),
        }.items():
            object.__setattr__(self, key, value)
        from .solvers.stochastic import validate_process

        validate_process(self, proc)

    @property
    def network(self):
        return self.model.network

    @property
    def protocols(self):
        return dict(self._protocols)

    @property
    def signal(self):
        return self.protocols.get("S", Protocol(level=0))

    @property
    def process(self):
        return json.loads(self._process)

    @property
    def metadata(self):
        return json.loads(self._metadata)

    def _copy(self, **changes):
        metadata = self.metadata
        metadata.pop("analysis", None)
        metadata.pop("original_solver", None)
        args = {
            **asdict(self.settings),
            "seed": self.seed,
            "replicates": self.replicates,
            "protocols": self.protocols,
            "starts": self.starts,
            "process": self.process,
            "metadata": metadata,
        }
        model = changes.pop("model", self.model)
        args.update(changes)
        return Experiment(model, **args)

    def with_initial(self, initial):
        if isinstance(initial, dict):
            state = list(self.starts[0])
            for key, value in initial.items():
                state[self.model.resolve(key)] = value
        else:
            state = initial
        process = self.process
        if "initial_counts" in process:
            counts = np.asarray(state) * [process["scale"][id] for id in self.model.ids]
            require(
                np.all(np.isfinite(counts)) and np.all(counts == np.floor(counts)),
                "initial",
                "new concentrations must correspond to integer counts; "
                "use with_process for explicit counts",
            )
            process["initial_counts"] = dict(zip(self.model.ids, map(int, counts)))
        return self._copy(starts=[state], process=process)

    def with_settings(self, **settings):
        return self._copy(**settings)

    def with_signal(self, signal=None, *, input="S", **changes):
        require(input in self.model.inputs, "protocols", f"unknown input {input!r}")
        schedules = self.protocols
        schedules[input] = signal or replace(schedules[input], **changes)
        return self._copy(protocols=schedules)

    def with_starts(self, starts=None, *, count=None):
        from .presets import initial_states

        if count is not None:
            integer(count, "count", 1, 10000)
            starts = initial_states(self.model.to_dict(), self.seed, count)
        return self._copy(starts=starts)

    def with_parameters(self, values):
        net = self.model.to_dict()
        registry = {p["path"]: p for p in self.model.parameters()}
        for path, value in values.items():
            if path in registry and "location" in registry[path]:
                location = registry[path]["location"]
                node = net
                for key in location[:-1]:
                    node = node[key]
                node[location[-1]] = value
            elif path.startswith("genes."):
                id, key = path[6:].rsplit(".", 1)
                require(
                    key in {"initial", "rate", "basal", "decay"}, path, "unknown gene parameter"
                )
                gene = next((g for g in net["genes"] if g["id"] == id), None)
                require(gene is not None, path, "unknown gene")
                gene[key] = value
            elif path.startswith("edges."):
                pair, key = path[6:].rsplit(".", 1)
                require(key in {"k", "n", "sign"}, path, "unknown edge parameter")
                edge = next((e for e in net["edges"] if e["from"] + "->" + e["to"] == pair), None)
                require(edge is not None, path, "unknown edge")
                edge[key] = value
            elif path.startswith("params.") and path[7:] in net["params"]:
                net["params"][path[7:]] = value
            else:
                raise ValueError(f"{path}: unknown parameter path")
        model = Model(net)
        starts = [list(s) for s in self.starts]
        for path, value in values.items():
            if path.startswith("genes.") and path.endswith(".initial"):
                starts[0][model.ids.index(path[6:-8])] = value
        return self._copy(model=model, starts=starts)

    def parameter_vector(self, paths=None):
        """Ordered parameter coordinates; AC–DC values remain in log10 coordinates."""
        registry = {p["path"]: p for p in self.model.parameters()}
        paths = tuple(paths or [p for p, record in registry.items() if not record["fixed"]])
        require(all(p in registry for p in paths), "parameters", "unknown parameter path")
        return paths, np.array([registry[p]["value"] for p in paths], dtype=float)

    def with_vector(self, paths, values):
        require(len(paths) == len(values), "parameters", "path and vector sizes differ")
        require(len(set(paths)) == len(paths), "parameters", "duplicate paths")
        return self.with_parameters(dict(zip(paths, values)))

    def with_process(self, kind, **options):
        process = {"kind": kind, **options}
        changes = {"process": process, "replicates": 1 if kind == "ode" else self.replicates}
        if "initial_counts" in options:
            require(
                isinstance(options.get("scale"), dict)
                and isinstance(options["initial_counts"], dict)
                and set(options["scale"]) == set(options["initial_counts"]) == set(self.model.ids)
                and all(isinstance(v, (int, float)) and v > 0 for v in options["scale"].values()),
                "process",
                "supply a positive scale and initial count for every state",
            )
            changes["starts"] = [
                [options["initial_counts"][id] / options["scale"][id] for id in self.model.ids]
            ]
        return self._copy(**changes)

    @classmethod
    def from_json(cls, text):
        return cls.from_dict(read_json(text))

    @classmethod
    def from_dict(cls, data):
        require(isinstance(data, dict), "experiment", "expected a dictionary")
        if data.get("schema") == "grn-atlas/2":
            require(
                {"network", "protocols", "experiment", "process"} <= set(data),
                "experiment",
                "missing required v2 fields",
            )
            require(
                set(data)
                <= {"schema", "network", "protocols", "experiment", "process", "provenance"},
                "experiment",
                "unknown required v2 fields",
            )
            e = data["experiment"]
            require(
                isinstance(e, dict) and {"starts", "seed", "settings"} <= set(e),
                "experiment",
                "missing starts, seed or settings",
            )
            return cls(
                Model(data["network"]),
                protocols=data["protocols"],
                starts=e["starts"],
                seed=e["seed"],
                replicates=e.get("replicates", 1),
                **e["settings"],
                process=data["process"],
                metadata=data.get("provenance", {}),
            )
        from .io.legacy import validate_v1

        data = validate_v1(data)
        metadata = {
            k: v
            for k, v in data.items()
            if k not in {"schema", "net", "signal", "settings", "seed", "starts", "solver"}
        }
        if "solver" in data:
            metadata["original_solver"] = data["solver"]
        return cls(
            Model(data["net"]),
            signal=Protocol.from_dict(data["signal"]),
            **{("max_step" if k == "maxStep" else k): v for k, v in data["settings"].items()},
            seed=data["seed"],
            starts=data.get("starts"),
            metadata=metadata,
        )

    def compatibility(self, target="v1"):
        reasons = []
        if target in {"v1", "browser", "grn-atlas/1"}:
            from .io.legacy import strip_network, validate_v1

            net = self.model.to_dict()
            if self.model.kind == "reactions":
                reasons.append("explicit reaction networks require v2")
            if self.process["kind"] != "ode":
                reasons.append("v1 replays deterministic ODEs only")
            if self.replicates != 1:
                reasons.append("v1 cannot retain stochastic replica counts")
            if self.model.inputs != ("S",):
                reasons.append("v1 requires the single external input S, including when unlinked")
            if net.get("regulation") or net.get("modules") or net.get("connections"):
                reasons.append("per-gene mechanisms and module metadata require v2")
            if any(u != "dimensionless" for u in self.model.units):
                reasons.append("v1 cannot retain declared units")
            if net.get("input_units") or net.get("time_unit", "model_time") != "model_time":
                reasons.append("v1 cannot retain input or time unit declarations")
            if self.settings.method != "RK45" or self.settings.max_evaluations != 2_000_000:
                reasons.append("v1 cannot retain the requested Python solver controls")
            try:
                validate_v1(self._v1_payload(strip_network(net)))
            except ValueError as exc:
                reasons.append(str(exc))
        elif target == "sbml":
            net = self.model.to_dict()
            if (
                any(u != "dimensionless" for u in self.model.units)
                or any(u != "dimensionless" for u in net.get("input_units", {}).values())
                or net.get("time_unit", "model_time") != "model_time"
            ):
                reasons.append("SBML profile 1 currently supports dimensionless models only")
            if self.model.kind == "reactions":
                reasons.append("explicit reactions are outside deterministic RateRule profile 1")
            if self.process["kind"] != "ode":
                reasons.append("SBML profile 1 supports deterministic ODEs")
            if len(self.starts) != 1:
                reasons.append("select a single initial state")
            if any(p.type != "constant" for p in self.protocols.values()):
                reasons.append("SBML profile 1 requires constant inputs")
        else:
            require(target in {"python", "v2", "grn-atlas/2"}, "compatibility", "unknown target")
        return {"target": target, "supported": not reasons, "reasons": reasons}

    def _v1_payload(self, net):
        for gene, initial in zip(net["genes"], self.starts[0]):
            gene["initial"] = initial
        result = {
            "schema": "grn-atlas/1",
            "version": "0.1.0",
            "solver": "Dormand–Prince 5(4)",
            "net": net,
            "signal": self.signal.to_dict(),
            "seed": self.seed,
            "settings": {
                ("maxStep" if k == "max_step" else k): v
                for k, v in asdict(self.settings).items()
                if k not in {"method", "max_evaluations"}
            },
        }
        if len(self.starts) > 1:
            result["starts"] = [list(s) for s in self.starts]
        result.update(
            {
                k: v
                for k, v in self.metadata.items()
                if k not in set(result) | {"version", "original_solver"}
            }
        )
        return result

    def to_dict(self, schema=None):
        if schema is None:
            schema = "grn-atlas/1" if self.compatibility("v1")["supported"] else "grn-atlas/2"
        if schema == "grn-atlas/1":
            report = self.compatibility("v1")
            require(report["supported"], "schema", "; ".join(report["reasons"]))
            from .io.legacy import strip_network

            return self._v1_payload(strip_network(self.model.to_dict()))
        require(schema == "grn-atlas/2", "schema", "unsupported format")
        return {
            "schema": schema,
            "network": self.model.to_dict(),
            "protocols": {id: p.to_dict() for id, p in self._protocols},
            "experiment": {
                "settings": asdict(self.settings),
                "seed": self.seed,
                "replicates": self.replicates,
                "starts": [list(s) for s in self.starts],
            },
            "process": self.process,
            "provenance": self.metadata,
        }

    def to_json(self, schema=None):
        return (
            json.dumps(self.to_dict(schema), ensure_ascii=False, allow_nan=False, indent=2) + "\n"
        )

    def save(self, path, schema=None):
        Path(path).write_text(self.to_json(schema), encoding="utf-8")

    def run(self, *, replicates=None, seed=None, **kwargs):
        from .solvers import run

        return run(
            self,
            replicates=self.replicates if replicates is None else replicates,
            seed=seed,
            **kwargs,
        )

    def to_python(self, style="replay"):
        from .io.codegen import to_python

        return to_python(self, style)

    def to_notebook(self, path=None):
        from .io.codegen import to_notebook

        return to_notebook(self, path)

    def to_sbml(self, path=None):
        from .io.sbml import to_sbml

        return to_sbml(self, path)


def load(path):
    return Experiment.from_json(Path(path).read_text(encoding="utf-8"))
