import asyncio

import pytest

import grnatlas as ga

pytestmark = pytest.mark.notebook


def test_revisions_and_python_replacement():
    widget = ga.editor(ga.preset("toggle"))
    try:
        original = widget.experiment
        snapshot = original.to_dict()
        snapshot["net"]["genes"][0]["rate"] = 20
        widget._message(
            None,
            {"action": "edit", "request_id": "edit1", "base_revision": 0, "snapshot": snapshot},
            [],
        )
        assert widget.revision == 1
        widget._message(
            None,
            {
                "action": "edit",
                "request_id": "old",
                "base_revision": 0,
                "snapshot": original.to_dict(),
            },
            [],
        )
        assert widget.response["status"] == "Rejected"
        assert widget.experiment.model.to_dict()["genes"][0]["rate"] == 20
        widget.experiment = original
        assert widget.revision == 2
        assert widget.result is None
    finally:
        widget.close()


def test_superseded_run_cannot_overwrite_and_full_resolution():
    async def scenario():
        w = ga.editor(ga.preset("toggle").with_settings(duration=1, dt=0.0001))
        try:
            w._message(
                None,
                {"action": "run", "request_id": "run1", "base_revision": 0, "snapshot": w.snapshot},
                [],
            )
            first = w._job
            w.experiment = ga.preset("constitutive").with_settings(duration=1)
            try:
                await asyncio.wrap_future(first)
            except ga.CancelledError:
                pass  # Superseding a task may cancel it before its result is ready.
            await asyncio.sleep(0.02)
            assert w.result is None
            w._message(
                None,
                {
                    "action": "run",
                    "request_id": "run2",
                    "base_revision": w.revision,
                    "snapshot": w.snapshot,
                },
                [],
            )
            await asyncio.wrap_future(w._job)
            await asyncio.sleep(0.02)
            assert w.result.ids == ("x",)
            assert len(w.csv_data.splitlines()) == len(w.result.time) + 1
        finally:
            w.close()

    asyncio.run(scenario())


def test_general_and_reaction_models_open_without_downgrade():
    from grnatlas.reactions import telegraph

    for model in [ga.preset("acdc").model.editable().compile(), telegraph().compile()]:
        exp = ga.Experiment(model, duration=1)
        widget = ga.editor(exp)
        try:
            assert widget.snapshot["schema"] == "grn-atlas/2"
            assert widget.view["net"]["pythonOnly"]
            assert widget.experiment.to_json() == exp.to_json()
        finally:
            widget.close()

    widget = ga.editor(ga.preset("constitutive").with_initial([0]))
    try:
        widget._message(
            None,
            {
                "action": "process",
                "request_id": "process1",
                "base_revision": 0,
                "snapshot": widget.snapshot,
                "replicates": 7,
                "options": {"kind": "ssa", "scale": {"x": 100}, "initial_counts": {"x": 0}},
            },
            [],
        )
        assert widget.experiment.replicates == 7
        assert widget.snapshot["experiment"]["replicates"] == 7
        assert widget.experiment.with_process("ode").replicates == 1
    finally:
        widget.close()
