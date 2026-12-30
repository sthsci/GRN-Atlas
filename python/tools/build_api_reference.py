"""Generate the website's reference manifest from Python source and editorial notes.

Uses the standard library only; it never imports optional package dependencies.
Run with --check in CI to detect stale signatures or missing public symbols.
"""

from __future__ import annotations

import argparse
import ast
import copy
import json
import tomllib
from pathlib import Path

from api_reference_content import CLASSES, COMMON_PARAMETERS, FUNCTIONS, GROUPS, METHODS

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = ROOT / "python/src/grnatlas"
OUTPUT = ROOT / "src/api/reference.json"


def read_source(module):
    file = PACKAGE / (module.replace(".", "/") + ".py")
    if not file.is_file():
        file = PACKAGE / module.replace(".", "/") / "__init__.py"
    text = file.read_text()
    return file, text, ast.parse(text)


def function_parameters(node):
    args = copy.deepcopy(node.args)
    if args.args and args.args[0].arg in {"self", "cls"}:
        args.args.pop(0)
    positional = args.posonlyargs + args.args
    values = [None] * (len(positional) - len(args.defaults)) + args.defaults
    specs = [(p, default, "") for p, default in zip(positional, values)]
    if args.vararg:
        specs.append((args.vararg, None, "*"))
    specs += [(p, default, "") for p, default in zip(args.kwonlyargs, args.kw_defaults)]
    if args.kwarg:
        specs.append((args.kwarg, None, "**"))
    return ast.unparse(args), specs


def display_default(node):
    if node is None:
        return None
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "field":
        if any(keyword.arg == "default_factory" for keyword in node.keywords):
            return "<factory>"
    return ast.unparse(node)


def enrich(key, module, node, editorial, *, parent=None, kind="function"):
    file, source, _ = read_source(module)
    params = []
    if isinstance(node, ast.ClassDef):
        init = next(
            (n for n in node.body if isinstance(n, ast.FunctionDef) and n.name == "__init__"), None
        )
        if init:
            arguments, raw = function_parameters(init)
        else:
            raw = []
            for member in node.body:
                if (
                    isinstance(member, ast.AnnAssign)
                    and isinstance(member.target, ast.Name)
                    and not member.target.id.startswith("_")
                ):
                    raw.append(
                        (
                            ast.arg(arg=member.target.id, annotation=member.annotation),
                            member.value,
                            "",
                        )
                    )
            arguments = ", ".join(
                p.arg + ("=" + display_default(d) if d is not None else "") for p, d, _ in raw
            )
            if not raw:
                arguments = "*args"
    elif kind == "property":
        arguments, raw = "", []
    else:
        arguments, raw = function_parameters(node)
    overrides = editorial.get("parameters", {})
    for arg, default, prefix in raw:
        detail = overrides.get(arg.arg, COMMON_PARAMETERS.get(arg.arg))
        if detail is None:
            raise ValueError(f"Missing parameter documentation: {key}.{arg.arg}")
        annotation = ast.unparse(arg.annotation) if arg.annotation else detail[0]
        params.append(
            {
                "name": prefix + arg.arg,
                "type": annotation,
                "description": detail[1],
                "default": display_default(default),
                "required": default is None and not prefix,
            }
        )
    docstring = ast.get_docstring(node) or ""
    signature = key + ("(" + arguments + ")" if kind != "property" else "")
    return {
        "id": key,
        "name": key.split(".")[-1],
        "kind": kind,
        "parent": parent,
        "group": editorial["group"],
        "summary": editorial["summary"],
        "description": editorial.get("description", ""),
        "signature": signature,
        "parameters": params,
        "returns": editorial.get("returns", ""),
        "notes": editorial.get("notes", []),
        "examples": editorial.get("examples", []),
        "attributes": editorial.get("attributes", []),
        "seeAlso": editorial.get("seeAlso", []),
        "extra": editorial.get("extra"),
        "docstring": docstring,
        "source": {
            "path": str(file.relative_to(ROOT)),
            "line": node.lineno,
            "code": ast.get_source_segment(source, node),
        },
    }


def build():
    records = []
    for key, detail in CLASSES.items():
        module, name = detail["source"]
        _, _, tree = read_source(module)
        node = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == name)
        records.append(enrich(key, module, node, detail, kind="class"))
        for member in node.body:
            if not isinstance(member, ast.FunctionDef) or member.name.startswith("_"):
                continue
            if any(
                isinstance(d, ast.Attribute) and d.attr in {"setter", "deleter"}
                for d in member.decorator_list
            ):
                continue
            method_key = key + "." + member.name
            if method_key not in METHODS:
                raise ValueError(f"Undocumented public member: {method_key}")
            editorial = {"group": detail["group"], **METHODS[method_key]}
            kind = (
                "property"
                if any(
                    isinstance(d, ast.Name) and d.id == "property" for d in member.decorator_list
                )
                else "method"
            )
            records.append(enrich(method_key, module, member, editorial, parent=key, kind=kind))
    for key, detail in FUNCTIONS.items():
        module, name = detail["source"]
        _, _, tree = read_source(module)
        node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
        records.append(enrich(key, module, node, detail))
    index = {r["id"] for r in records}
    for record in records:
        if set(record["seeAlso"]) - index:
            raise ValueError("Broken related API link: " + record["id"])
    exports = next(
        n.value
        for n in read_source("__init__")[2].body
        if isinstance(n, ast.Assign)
        and any(isinstance(t, ast.Name) and t.id == "__all__" for t in n.targets)
    )
    missing = {"grnatlas." + n for n in ast.literal_eval(exports)} - index
    if missing:
        raise ValueError(f"Missing top-level exports: {missing}")
    metadata = tomllib.loads((ROOT / "python/pyproject.toml").read_text())["project"]
    return {
        "version": metadata["version"],
        "python": metadata["requires-python"],
        "groups": GROUPS,
        "entries": records,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = json.dumps(build(), ensure_ascii=False, indent=2) + "\n"
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_text() != data:
            raise SystemExit(
                "API reference is stale. Run python python/tools/build_api_reference.py"
            )
        print("API reference signatures, public symbols and related links are current.")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(data)
        print(f"Wrote {len(json.loads(data)['entries'])} documented API entries.")
