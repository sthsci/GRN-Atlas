"""Regenerate cleared tutorials from their script equivalents."""

from pathlib import Path

import nbformat as nb

root = Path(__file__).resolve().parents[1]
metadata = {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}}
for path in sorted((root / "examples").glob("[0-9][0-9]_*.py")):
    source = path.read_text().split('if __name__ == "__main__":')[0]
    cells = [
        nb.v4.new_markdown_cell(
            "# "
            + path.stem[3:].replace("_", " ").title()
            + "\n\nRun the cells in order. The adjacent `.py` file is the script equivalent. "
            "Settings are illustrative unless explicitly identified as published AC–DC parameters."
        ),
        nb.v4.new_code_cell(source.rstrip()),
        nb.v4.new_code_cell("experiment, result = main()"),
        nb.v4.new_code_cell(
            "runs = getattr(result, 'runs', (result,))\n"
            "ax = None\nfor run in runs[:8]:\n    ax = run.plot.timeseries(ax=ax)"
        ),
        nb.v4.new_markdown_cell(
            "Optional interactive view: run the next cell, edit the circuit, then choose **Run**. "
            "Use **Export** to save the exact experiment, code and results."
        ),
        nb.v4.new_code_cell("editor = ga.editor(experiment)\neditor"),
    ]
    nb.write(nb.v4.new_notebook(cells=cells, metadata=metadata), path.with_suffix(".ipynb"))

starter = nb.v4.new_notebook(
    metadata=metadata,
    cells=[
        nb.v4.new_markdown_cell(
            "# Draw a circuit\n\nRun the next cell. Choose **Gene** twice, then use "
            "connector handles or **Interaction** to draw two repressors. Set initial "
            "levels to 10 and 0, then **Run**. **Pin result**, swap the initial levels "
            "and run again. **Find equilibria** reports two stable roots and a saddle. "
            "**Export** provides JSON, a Python script, a notebook and full trajectory CSV. "
            "No cell editing is needed."
        ),
        nb.v4.new_code_cell("import grnatlas as ga\neditor = ga.editor()\neditor"),
        nb.v4.new_markdown_cell(
            "## Read the accepted experiment in Python\nRun this after drawing and simulating."
        ),
        nb.v4.new_code_cell(
            "experiment = editor.experiment\nresult = editor.result\nprint(experiment.model.ids)\n"
            "print(result.status if result is not None else 'Choose Run in the editor first.')"
        ),
        nb.v4.new_markdown_cell(
            "## Save and replay\nThe next cell writes `drawn-circuit.json` beside this notebook. "
            "After restarting the kernel, run the final cell to restore it."
        ),
        nb.v4.new_code_cell('editor.experiment.save("drawn-circuit.json")'),
        nb.v4.new_code_cell(
            'import grnatlas as ga\nreplayed = ga.load("drawn-circuit.json").run()\n'
            "replayed.plot.timeseries()"
        ),
    ],
)
nb.write(starter, root / "examples/00_draw_a_circuit.ipynb")
