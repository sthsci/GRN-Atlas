"""Safe, explicit reconstruction; imported model text is never executed."""

from dataclasses import asdict
from pathlib import Path

from .._validation import require


def to_python(exp, style="replay"):
    from .. import __version__

    require(style in {"replay", "builder"}, "style", "use replay or builder")
    lines = [
        f"# GRN Atlas {__version__}; requires grnatlas, numpy and scipy.",
        "import grnatlas as ga",
        "",
        "def build_experiment():",
    ]
    net = exp.model.to_dict()
    builder = (
        style == "builder"
        and exp.model.kind == "hill"
        and not net.get("modules")
        and not net.get("connections")
        and "time_unit" not in net
    )
    if builder:
        lines.append(f"    net = ga.Network({net['name']!r})")
        for source in exp.model.inputs:
            units = net.get("input_units", {}).get(source, "dimensionless")
            lines.append(f"    net.input({source!r}, units={units!r})")
        for gene in net["genes"]:
            args = ", ".join(f"{k}={v!r}" for k, v in gene.items() if k != "id")
            lines.append(f"    net.gene({gene['id']!r}, {args})")
        for edge in net["edges"]:
            operation = "activate" if edge["sign"] == 1 else "repress"
            lines.append(
                f"    net.{operation}({edge['from']!r}, {edge['to']!r}, "
                f"k={edge['k']!r}, n={edge['n']!r})"
            )
        for target, law in net.get("regulation", {}).items():
            lines.append(f"    net.regulate({target!r}, {law!r})")
        lines.append(f"    model = net.compile(logic={exp.model.logic!r})")
        args = {
            **asdict(exp.settings),
            "seed": exp.seed,
            "replicates": exp.replicates,
            "starts": exp.starts,
            "protocols": {k: p.to_dict() for k, p in exp.protocols.items()},
            "process": exp.process,
            "metadata": exp.metadata,
        }
        lines.append("    return ga.Experiment(model,")
        lines.extend(f"        {k}={v!r}," for k, v in args.items())
        lines.append("    )")
    else:
        if style == "builder":
            lines.append(
                "    # Exact replay retains fixed mechanisms, module mapping and all controls."
            )
        lines.append(f"    return ga.Experiment.from_json({exp.to_json()!r})")
    lines.extend(
        [
            "",
            "def main():",
            "    exp = build_experiment()",
            "    result = exp.run()",
            "    return exp, result",
            "",
            "if __name__ == '__main__':",
            "    exp, result = main()",
            "    runs = getattr(result, 'runs', (result,))",
            "    for run in runs:",
            "        print(dict(zip(run.ids, run.values[-1])))",
            "",
        ]
    )
    return "\n".join(lines)


def to_notebook(exp, path=None):
    try:
        import nbformat
    except ImportError as exc:
        raise ImportError("Notebook export requires pip install 'grnatlas[notebook]'") from exc
    code = to_python(exp).split("\ndef main():")[0] + "\nexp = build_experiment()"
    cells = [
        nbformat.v4.new_markdown_cell(
            "# " + exp.model.to_dict()["name"] + "\n\nReplays the complete saved experiment."
        ),
        nbformat.v4.new_code_cell(code),
        nbformat.v4.new_code_cell("result = exp.run()\nresult"),
        nbformat.v4.new_code_cell(
            "runs = getattr(result, 'runs', (result,))\nax = None\n"
            "for run in runs:\n    ax = run.plot.timeseries(ax=ax)"
        ),
    ]
    notebook = nbformat.v4.new_notebook(
        cells=cells,
        metadata={
            "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
            "grnatlas": {"schema": exp.to_dict()["schema"]},
        },
    )
    if path is not None:
        nbformat.write(notebook, Path(path))
    return notebook
