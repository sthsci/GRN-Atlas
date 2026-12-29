"""Check the local parameter table against an unmodified ACDC_paper checkout."""

import csv
import json
import re
import sys
from pathlib import Path


def read_zoo(cells):
    examples = []
    for cell in cells:
        if cell["cell_type"] != "code":
            continue
        code = "".join(cell["source"])
        name = re.search(r"^(\w+)\s*=\s*dataframes1\.copy\(\)", code, re.M)
        if not name:
            continue
        label = name[1]
        keys = rf"^{label}(?:\.loc)?\['(log_\w+)'\]\s*=\s*([-+.\deE]+)"
        pairs = re.findall(keys, code, re.M)
        grid = re.search(r"^Ss = np\.logspace\(start=([-.\d]+), stop=([-.\d]+),", code, re.M)
        if len(pairs) != 11 or not grid or "make_par_dict_1i(*dfLIST.values, 3)" not in code:
            raise ValueError(f"Unexpected format in {label}")
        examples.append({
            "id": label,
            "start": float(grid[1]),
            "stop": float(grid[2]),
            "params": {key: float(value) for key, value in pairs},
        })
    return examples


def verify(cells, row):
    examples = read_zoo(cells)
    dual = {"log_delta_Y_tilde": 0, "log_delta_Z_tilde": 0}
    dual.update({k: float(v) for k, v in row.items() if k.startswith("log_")})
    table = Path(__file__).resolve().parents[2] / "src" / "acdc" / "parameters.json"
    if len(examples) != 29 or json.loads(table.read_text()) != {"examples": examples, "dual": dual}:
        raise ValueError("AC–DC source and local parameter table differ")
    print("Matched all 29 notebook identifiers, signal ranges and parameter sets, plus the two-inducer record.")


if __name__ == "__main__":
    root = Path(sys.argv[1]) / "PrimaryModel"
    notebook = json.loads((root / "Zoo" / "ZooSearchFullList.ipynb").read_text())
    with (root / "Preprocessed data" / "2i_N1.csv").open(newline="") as csv_file:
        verify(notebook["cells"], next(csv.DictReader(csv_file)))
