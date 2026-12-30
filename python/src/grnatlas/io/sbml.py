"""Validated SBML L3V2 Core RateRule profile, with conservative editable import."""

from __future__ import annotations

import base64
import json
from pathlib import Path
from xml.etree import ElementTree as ET

from .._validation import ValidationError, require
from ..experiment import Experiment
from .equations import expressions

NAMESPACE = "urn:grn-atlas:source:1"


def library():
    try:
        import libsbml
    except ImportError as exc:
        raise ImportError("SBML requires pip install 'grnatlas[sbml]'") from exc
    return libsbml


def check(document):
    lib = library()
    document.checkConsistency()
    warnings, errors = [], []
    for i in range(document.getNumErrors()):
        error = document.getError(i)
        (errors if error.getSeverity() >= lib.LIBSBML_SEV_ERROR else warnings).append(
            error.getMessage().strip()
        )
    require(not errors, "sbml", "; ".join(errors))
    return warnings


def build(exp):
    lib = library()
    report = exp.compatibility("sbml")
    require(report["supported"], "sbml.profile", "; ".join(report["reasons"]))
    require(
        all(u == "dimensionless" for u in exp.model.units),
        "sbml.units",
        "profile 1 currently exports dimensionless models only",
    )
    doc = lib.SBMLDocument(3, 2)
    model = doc.createModel()
    model.setId("grnatlas_model")
    model.setName(exp.model.to_dict()["name"])
    model.setTimeUnits("dimensionless")
    model.setSubstanceUnits("dimensionless")
    model.setExtentUnits("dimensionless")
    compartment = model.createCompartment()
    compartment.setId("cell")
    compartment.setSize(1)
    compartment.setSpatialDimensions(0)
    compartment.setUnits("dimensionless")
    compartment.setConstant(True)
    symbols = {id: "state_" + str(i) for i, id in enumerate(exp.model.ids)}
    symbols.update({id: "input_" + str(i) for i, id in enumerate(exp.model.inputs)})
    for i, id in enumerate(exp.model.ids):
        species = model.createSpecies()
        species.setId(symbols[id])
        species.setName(exp.model.names[i])
        species.setCompartment("cell")
        species.setSubstanceUnits("dimensionless")
        species.setInitialAmount(exp.starts[0][i])
        species.setHasOnlySubstanceUnits(True)
        species.setBoundaryCondition(False)
        species.setConstant(False)
    formulas, parameters = expressions(exp.model, symbols)
    parameters.update({symbols[id]: p.level for id, p in exp.protocols.items()})
    for id, value in parameters.items():
        parameter = model.createParameter()
        parameter.setId(id)
        parameter.setValue(value)
        parameter.setUnits("dimensionless")
        parameter.setConstant(True)
    for id, formula in zip(exp.model.ids, formulas):
        math = lib.parseL3Formula(formula)
        require(math is not None, "sbml.math", "unable to translate a validated expression")
        rule = model.createRateRule()
        rule.setVariable(symbols[id])
        require(rule.setMath(math) == lib.LIBSBML_OPERATION_SUCCESS, "sbml.rule", "invalid math")
    payload = base64.b64encode(
        json.dumps(
            {
                "profile": "grn-atlas-sbml/1",
                "ids": symbols,
                "experiment": exp.to_dict("grn-atlas/2"),
            },
            allow_nan=False,
        ).encode()
    ).decode()
    model.setAnnotation(f'<atlas:source xmlns:atlas="{NAMESPACE}">{payload}</atlas:source>')
    check(doc)
    return doc


def to_sbml(exp, path=None):
    lib = library()
    text = lib.writeSBMLToString(build(exp))
    # Validate the actual serialized file, not only the in-memory object.
    check(lib.readSBMLFromString(text))
    if path is not None:
        Path(path).write_text(text, encoding="utf-8")
    return text


def read(path):
    path = Path(path)
    require(path.stat().st_size <= 16_000_000, "sbml", "file exceeds 16 MB")
    text = path.read_text(encoding="utf-8")
    require(
        "<!DOCTYPE" not in text.upper() and "<!ENTITY" not in text.upper(),
        "sbml",
        "external entities and document types are unsupported",
    )
    doc = library().readSBMLFromString(text)
    require(doc.getModel() is not None, "sbml", "missing model")
    return doc


def inspect_sbml(path):
    doc = read(path)
    try:
        warnings = check(doc)
        valid, reason = True, None
    except ValidationError as exc:
        warnings, valid, reason = [], False, str(exc)
    model = doc.getModel()
    return {
        "valid": valid,
        "reason": reason,
        "level": doc.getLevel(),
        "version": doc.getVersion(),
        "species": [s.getId() for s in model.getListOfSpecies()],
        "rules": model.getNumRules(),
        "reactions": model.getNumReactions(),
        "events": model.getNumEvents(),
        "warnings": warnings,
        "editable_profile": NAMESPACE in model.getAnnotationString(),
        "note": "Inspection does not infer editable wiring from arbitrary MathML.",
    }


def semantic_xml(doc):
    doc = doc.clone()
    doc.getModel().unsetAnnotation()
    doc.getModel().unsetNotes()
    root = ET.fromstring(library().writeSBMLToString(doc))
    return ET.canonicalize(ET.tostring(root, encoding="unicode"), strip_text=True)


def load_sbml(path):
    doc = read(path)
    check(doc)
    model = doc.getModel()
    require(
        doc.getLevel() == 3
        and doc.getVersion() == 2
        and model.getNumEvents() == 0
        and model.getNumConstraints() == 0
        and model.getNumReactions() == 0,
        "sbml.profile",
        "unsupported semantics; use inspect_sbml for a report",
    )
    try:
        annotation = ET.fromstring(model.getAnnotationString())
        source = annotation.find(f"{{{NAMESPACE}}}source")
        require(source is not None and source.text, "sbml.annotation", "missing Atlas source")
        payload = json.loads(base64.b64decode(source.text, validate=True))
        require(payload["profile"] == "grn-atlas-sbml/1", "sbml.profile", "unknown profile")
        exp = Experiment.from_dict(payload["experiment"])
    except (ET.ParseError, KeyError, ValueError) as exc:
        raise ValidationError(f"sbml.annotation: invalid editable source: {exc}") from exc
    expected = build(exp)
    require(
        semantic_xml(doc) == semantic_xml(expected),
        "sbml.conflict",
        "the mathematics, parameters, initial conditions or units differ from the Atlas annotation",
    )
    expected_ids = {id: "state_" + str(i) for i, id in enumerate(exp.model.ids)}
    expected_ids.update({id: "input_" + str(i) for i, id in enumerate(exp.model.inputs)})
    require(payload["ids"] == expected_ids, "sbml.annotation", "ID map is inconsistent")
    return exp
