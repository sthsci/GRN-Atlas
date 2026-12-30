"""Execute cleared tutorials in a fresh installed-wheel kernel and temporary cwd."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from nbclient import NotebookClient

root = Path(__file__).resolve().parents[1]
for path in sorted((root / "examples").glob("*.ipynb")):
    if path.name.startswith("00_"):
        continue  # The no-code drawing workflow is exercised in a live browser.
    notebook = nbformat.read(path, as_version=4)
    with TemporaryDirectory() as folder:
        NotebookClient(
            notebook,
            timeout=120,
            kernel_name=os.environ.get("GRNATLAS_KERNEL", "python3"),
            resources={"metadata": {"path": folder}},
        ).execute()
    print("Executed:", path.name)
