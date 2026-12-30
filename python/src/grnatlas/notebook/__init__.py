"""Optional anywidget bridge with acknowledged revisions and cancellable jobs."""

from __future__ import annotations

import asyncio
import io
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

try:
    import anywidget
    import nbformat
    import traitlets
except ImportError as exc:
    raise ImportError("The editor requires pip install 'grnatlas[notebook]'") from exc

from ..experiment import Experiment
from ..result import Ensemble


class Editor(anywidget.AnyWidget):
    _esm = Path(__file__).parent / "assets/widget.js"
    snapshot = traitlets.Dict().tag(sync=True)
    view = traitlets.Dict().tag(sync=True)
    equations = traitlets.List().tag(sync=True)
    sbml_text = traitlets.Unicode().tag(sync=True)
    revision = traitlets.Int(0).tag(sync=True)
    response = traitlets.Dict().tag(sync=True)
    display = traitlets.Dict().tag(sync=True)
    python_code = traitlets.Unicode().tag(sync=True)
    notebook_json = traitlets.Unicode().tag(sync=True)
    csv_data = traitlets.Unicode().tag(sync=True)
    study_data = traitlets.Dict().tag(sync=True)
    parameter_data = traitlets.List().tag(sync=True)
    inspection = traitlets.Dict().tag(sync=True)

    def __init__(self, experiment):
        if not (Path(__file__).parent / "assets/widget.js").is_file():
            raise RuntimeError(
                "Widget assets are missing. Run npm run build:widget before packaging."
            )
        self._experiment = experiment
        self.result = None
        self.study = None
        self._cancel = threading.Event()
        self._pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="grnatlas")
        self._job = None
        super().__init__()
        self._refresh()
        self.on_msg(self._message)

    @property
    def experiment(self):
        return self._experiment

    @experiment.setter
    def experiment(self, value):
        value.to_dict()
        self._cancel.set()
        self._experiment = value
        self.result = None
        with self.hold_sync():
            self.revision += 1
            self.display = {}
            self.csv_data = ""
            self._refresh()
            self.response = {"status": "Ready"}

    def _refresh(self):
        exp = self.experiment
        self.sbml_text = ""
        self.snapshot = exp.to_dict()
        self.equations = exp.model.equations()
        self.parameter_data = exp.model.parameters()
        if self.snapshot["schema"] == "grn-atlas/1":
            self.view = self.snapshot
        else:
            net = exp.model.to_dict()
            net["pythonOnly"] = True
            net["reactionModel"] = net["kind"] == "reactions"
            if net["reactionModel"]:
                net["kind"] = "hill"
            for g, value in zip(net["genes"], exp.starts[0]):
                g["initial"] = value
            self.view = {
                "net": net,
                "signal": exp.signal.to_dict(),
                "seed": exp.seed,
                "settings": {
                    "duration": exp.settings.duration,
                    "dt": exp.settings.dt,
                    "maxStep": exp.settings.max_step,
                    "atol": exp.settings.atol,
                    "rtol": exp.settings.rtol,
                },
            }
        self.python_code = self.experiment.to_python("builder")
        self.notebook_json = nbformat.writes(self.experiment.to_notebook())

    def to_python(self, style="builder"):
        return self.experiment.to_python(style)

    def _message(self, _, message, buffers):
        request_id = message.get("request_id")
        if message.get("action") == "inspect":
            try:
                if message.get("base_revision") != self.revision:
                    return
                options = message["options"]
                self.inspection = {
                    **self.experiment.model.dose_response(
                        options["target"],
                        options["source"],
                        np.linspace(0, options["maximum"], 65),
                        state=self.experiment.starts[0],
                        signals={
                            id: p.value(0, self.experiment.settings.duration)
                            for id, p in self.experiment.protocols.items()
                        },
                    ),
                    "revision": self.revision,
                }
            except Exception as exc:
                self.inspection = {"revision": self.revision, "error": str(exc)}
            return
        try:
            if message.get("base_revision") != self.revision:
                raise ValueError("Stale edit. Reload the accepted circuit and retry.")
            action = message.get("action")
            if action == "cancel":
                self._cancel.set()
                self.response = {"request_id": request_id, "status": "Cancelled"}
                return
            if action == "sbml":
                self.sbml_text = self.experiment.to_sbml()
                self.response = {"request_id": request_id, "status": "SBML ready"}
                return
            if action not in {
                "edit",
                "run",
                "equilibria",
                "mechanism",
                "process",
                "protocol",
                "compose",
                "study",
                "select",
            }:
                raise ValueError("Unknown editor action")
            exp = Experiment.from_dict(message["snapshot"])
            if action == "select":
                exp = Experiment.from_dict(message["options"]["snapshot"])
            if action in {"run", "equilibria"} and message.get("count", 1) > 1:
                exp = exp.with_starts(count=message["count"])
            if action == "mechanism":
                from ..model import Model
                from ..regulation import (
                    cooperative_pair,
                    independent_sites,
                    mutually_exclusive,
                    polymerase_recruitment,
                )

                net = exp.model.to_dict()
                options = message["options"]
                target = options["target"]
                if options["type"] == "editable_acdc":
                    net = exp.model.editable().to_dict()
                else:
                    if net["kind"] != "hill":
                        raise ValueError(
                            "Duplicate a fixed model as editable before changing a promoter"
                        )
                    if options["type"] == "cooperative":
                        law = cooperative_pair(
                            options["a"],
                            options["b"],
                            ka=options["ka"],
                            kb=options["kb"],
                            omega=options["omega"],
                            exclusive=options.get("exclusive", False),
                        )
                    elif options["type"] in {"independent", "exclusive", "polymerase"}:
                        if options["a"] == options["b"]:
                            raise ValueError("Choose distinct regulators")
                        affinities = {options["a"]: options["ka"], options["b"]: options["kb"]}
                        if options["type"] == "independent":
                            law = independent_sites(affinities, logic=options["logic"])
                        elif options["type"] == "exclusive":
                            law = mutually_exclusive(affinities, active=options["active"])
                        else:
                            law = polymerase_recruitment(
                                affinities,
                                polymerase_weight=options["polymerase_weight"],
                                recruitment={
                                    options["a"]: options["recruit_a"],
                                    options["b"]: options["recruit_b"],
                                },
                                excluded=options["excluded"],
                            )
                    elif options["type"] == "hill":
                        law = {"type": "hill", "logic": options["logic"]}
                    elif options["type"] == "shifted_hill":
                        law = {k: options[k] for k in ("type", "source", "k", "n", "fold")}
                        law["scaling"] = "rate"
                    elif options["type"] == "occupancy":
                        law = {"type": "occupancy", "states": options["states"]}
                    else:
                        raise ValueError("Unknown promoter mechanism")
                    net.setdefault("regulation", {})[target] = law
                exp = exp._copy(model=Model(net))
            if action == "process":
                options = dict(message["options"])
                exp = exp.with_process(options.pop("kind"), **options)
                exp = exp.with_settings(
                    replicates=1
                    if exp.process["kind"] == "ode"
                    else message.get("replicates", exp.replicates)
                )
            if action == "protocol":
                from ..protocol import Protocol

                options = message["options"]
                exp = exp.with_signal(
                    Protocol.from_dict(options["protocol"]), input=options["input"]
                )
            if action == "compose":
                from ..presets import preset
                from ..protocol import Protocol

                if exp.process["kind"] != "ode":
                    raise ValueError(
                        "Switch explicitly to ODE before adding states; "
                        "then declare new count scales."
                    )
                options = message["options"]
                net = exp.network
                if net.to_dict()["kind"] != "hill":
                    raise ValueError("Duplicate fixed promoters as editable before composition")
                if options["operation"] == "input":
                    net.input(options["id"], units=options.get("units", "dimensionless"))
                elif options["operation"] == "module":
                    donor = preset(options["preset"]).network
                    if donor.to_dict()["kind"] != "hill":
                        donor = donor.compile().editable()
                    net.add_module(options["name"], donor)
                elif options["operation"] == "connect":
                    net.connect(options["source"], options["port"])
                else:
                    raise ValueError("Unknown composition operation")
                model = net.layout().compile()
                initial = dict(zip(exp.model.ids, exp.starts[0]))
                exp = exp._copy(
                    model=model,
                    starts=[
                        [initial.get(id, value) for id, value in zip(model.ids, model.initial)]
                    ],
                    protocols={id: exp.protocols.get(id, Protocol(level=0)) for id in model.inputs},
                )
            if action in {"edit", "mechanism", "process", "protocol", "compose", "select"}:
                old = self.experiment.to_dict("grn-atlas/2")
                new = exp.to_dict("grn-atlas/2")
                for data in (old, new):
                    for gene in data["network"]["genes"]:
                        gene.pop("x", None)
                        gene.pop("y", None)
                scientific_change = old != new
                self._cancel.set()
                with self.hold_sync():
                    self._experiment = exp
                    self.revision += 1
                    if scientific_change:
                        self.result = None
                        self.display = {}
                        self.csv_data = ""
                    elif self.display:
                        self.display = {**self.display, "revision": self.revision}
                    self._refresh()
                    self.response = {"request_id": request_id, "status": "Ready"}
                return
            self._cancel.set()
            self._cancel = cancel = threading.Event()
            exp = exp.with_settings(replicates=message.get("replicates", 1))
            self._experiment = exp
            self.result = None
            self.display = {}
            self.csv_data = ""
            self.revision += 1
            revision = self.revision
            self._refresh()
            self.response = {"request_id": request_id, "status": "Running"}
            loop = asyncio.get_event_loop()

            def progress(fraction):
                def publish():
                    if not cancel.is_set() and revision == self.revision:
                        self.response = {
                            "request_id": request_id,
                            "status": "Running",
                            "progress": fraction,
                        }

                loop.call_soon_threadsafe(publish)

            def compute():
                if action == "study":
                    from ..analysis.study import sweep

                    options = message["options"]
                    parameters = {}
                    total = 1
                    for axis in options["axes"]:
                        count = axis["count"]
                        if type(count) is not int or not 2 <= count <= 32:
                            raise ValueError("Use 2–32 points on each axis")
                        total *= count
                        parameters[axis["path"]] = np.linspace(
                            axis["lower"], axis["upper"], count
                        ).tolist()
                    if not 1 <= len(parameters) <= 2 or total > 256:
                        raise ValueError(
                            "Notebook maps support one or two axes and at most 256 points"
                        )
                    return sweep(
                        exp,
                        parameters,
                        reverse=options.get("reverse", False),
                        progress=progress,
                        cancelled=cancel.is_set,
                    ), []
                result = exp.run(
                    cancelled=cancel.is_set,
                    replicates=message.get("replicates", 1),
                    progress=progress,
                )
                roots = (
                    exp.model.equilibria(level={id: p.level for id, p in exp.protocols.items()})
                    if action == "equilibria"
                    and exp.process["kind"] == "ode"
                    and all(p.type == "constant" for p in exp.protocols.values())
                    else []
                )
                return result, roots

            self._job = future = self._pool.submit(compute)

            def finish():
                if cancel.is_set() or revision != self.revision or future is not self._job:
                    return
                try:
                    result, roots = future.result()
                    if action == "study":
                        self.study = result
                        self.study_data = {
                            "design": result.design,
                            "counts": result.counts(),
                            "records": [
                                {
                                    "index": row["index"],
                                    "parameters": row["parameters"],
                                    "status": row["status"],
                                    "direction": row["direction"],
                                    "initial": row["initial"],
                                    "reason": row.get("reason", ""),
                                    "snapshot": row["experiment"].to_dict(),
                                }
                                for row in result.records
                            ],
                        }
                        self.response = {"request_id": request_id, "status": "Complete"}
                        return
                    self.result = result
                    runs = result.runs if isinstance(result, Ensemble) else (result,)
                    traces = []
                    for run in runs:
                        index = np.unique(
                            np.linspace(0, len(run.time) - 1, min(3000, len(run.time))).astype(int)
                        )
                        traces.append(
                            {
                                "t": run.time[index].tolist(),
                                "values": run.values[index].tolist(),
                                "signal": run.inputs[index, 0].tolist()
                                if run.inputs.shape[1]
                                else [0] * len(index),
                                "steps": run.metadata.get("steps", 0),
                                "rejected": 0,
                            }
                        )
                    import csv

                    stream = io.StringIO()
                    writer = csv.writer(stream)
                    writer.writerow(["run", "t", *exp.model.inputs, *exp.model.names])
                    for j, run in enumerate(runs):
                        for i, t in enumerate(run.time):
                            writer.writerow([j + 1, t, *run.inputs[i], *run.values[i]])
                    with self.hold_sync():
                        self.display = {
                            "revision": revision,
                            "traces": traces,
                            "features": [],
                            "roots": [
                                {
                                    "x": r.x.tolist(),
                                    "stability": r.stability,
                                    "eigenvalues": [
                                        {"re": float(z.real), "im": float(z.imag)}
                                        for z in r.eigenvalues
                                    ],
                                }
                                for r in roots
                            ],
                        }
                        self.csv_data = stream.getvalue()
                        self.response = {"request_id": request_id, "status": "Complete"}
                except Exception as exc:
                    self.response = {
                        "request_id": request_id,
                        "status": "Failed",
                        "error": str(exc),
                    }

            future.add_done_callback(lambda _: loop.call_soon_threadsafe(finish))
        except Exception as exc:
            self.response = {"request_id": request_id, "status": "Rejected", "error": str(exc)}

    def close(self):
        if hasattr(self, "_cancel"):
            self._cancel.set()
            self._pool.shutdown(wait=False, cancel_futures=True)
        super().close()

    def _repr_html_(self):
        import html

        return (
            "<pre>GRN Atlas — enable Jupyter widgets for the editor.\n"
            + html.escape(self.to_python())
            + "</pre>"
        )
