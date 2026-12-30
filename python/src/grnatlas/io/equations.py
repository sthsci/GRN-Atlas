"""Readable equations derived from the compiled snapshot."""

import json

from .._validation import require


def expressions(model, symbols=None, parameters=None):
    """Return mathematical expressions (not Python source) and a parameter table."""
    net = model.to_dict()
    symbols = symbols or {id: id for id in model.ids + model.inputs}
    table = {} if parameters is None else parameters

    def parameter(name, value):
        table[name] = value
        return name

    def hill(z, k, n, sign):
        # piecewise keeps both branches in their safe ratio domain.
        low, high = f"({z}/{k})^{n}", f"({k}/{z})^{n}"
        a, b = (low, "1") if sign == 1 else ("1", high)
        return f"piecewise({a}/(1+{low}), {z}<={k}, {b}/(1+{high}))"

    if model.kind == "reactions":
        terms = {id: [] for id in model.ids}
        for i, reaction in enumerate(net["reactions"]):
            flux = parameter(f"r{i}", reaction["rate"])
            flux += "".join(f"*({symbols[id]})^{n}" for id, n in reaction["reactants"].items())
            for id in model.ids:
                change = reaction["products"].get(id, 0) - reaction["reactants"].get(id, 0)
                if change:
                    terms[id].append(f"({change})*({flux})")
        return ["+".join(terms[id]) or "0" for id in model.ids], table
    if model.kind != "hill":
        p = {
            k[4:]: parameter("p" + str(i), 10**v) for i, (k, v) in enumerate(net["params"].items())
        }
        x, y, z = [symbols[id] for id in model.ids]
        s = symbols["S"]
        wx = f"({p['K_X_P']}*(1+{p['c_X_PS']}*{p['K_X_S']}*{s})/(1+{p['K_X_S']}*{s}))"
        wy = p["K_Y_P"]
        if model.kind == "dual":
            wy = f"({wy}*(1+{p['c_Y_PS']}*{p['K_Y_S']}*{s})/(1+{p['K_Y_S']}*{s}))"
        return [
            f"{wx}/({wx}+(1+{p['K_X_Z']}*{z})^3)-{x}",
            f"{wy}/({wy}+(1+{p['K_Y_X']}*{x})^3)-{p['delta_Y_tilde']}*{y}",
            f"{p['K_Z_P']}/({p['K_Z_P']}+((1+{p['K_Z_X']}*{x})*(1+{p['K_Z_Y']}*{y}))^3)-{p['delta_Z_tilde']}*{z}",
        ], table
    result = []
    for i, gene in enumerate(net["genes"]):
        terms = []
        law = json.loads(model._laws[i])
        if law["type"] == "occupancy":
            weights, active = [], []
            for j, state in enumerate(law["states"]):
                w = parameter(f"w{i}_{j}", state.get("weight", 1))
                w += "".join(f"*({symbols[k]})^{v}" for k, v in state.get("binding", {}).items())
                weights.append(w)
                active.append(f"{parameter(f'a{i}_{j}', state['activity'])}*({w})")
            control = "(" + "+".join(active) + ")/(" + "+".join(weights) + ")"
        elif law["type"] == "shifted_hill":
            k, n, fold = [parameter(f"{key}{i}", law[key]) for key in ("k", "n", "fold")]
            control = f"(1+({fold}-1)*{hill(symbols[law['source']], k, n, 1)})"
        else:
            for j, edge in enumerate(net["edges"]):
                if edge["to"] == gene["id"]:
                    k = parameter(f"k{j}", edge["k"])
                    n = parameter(f"n{j}", edge["n"])
                    terms.append(hill(symbols[edge["from"]], k, n, edge["sign"]))
            logic = law.get("logic", model.logic)
            control = "1" if not terms else "*".join(f"({t})" for t in terms)
            if terms and logic == "or":
                control = "1-" + "*".join(f"(1-({t}))" for t in terms)
            elif terms and logic == "mean":
                control = "(" + "+".join(terms) + f")/{len(terms)}"
        b, r, d = [parameter(f"{key}{i}", gene[key]) for key in ("basal", "rate", "decay")]
        result.append(f"{b}+{r}*({control})-{d}*{symbols[gene['id']]}")
    return result, table


def equations(model, format="text"):
    require(format in {"text", "latex"}, "format", "use text or latex")
    symbols = {id: f"observable{i}" for i, id in enumerate(model.ids + model.inputs)}
    formulas, params = expressions(model, symbols=symbols)
    import re

    formulas = [
        re.sub(
            r"\b[A-Za-z][A-Za-z0-9_]*\b", lambda m: str(params[m[0]]) if m[0] in params else m[0], f
        )
        for f in formulas
    ]
    import json as _json

    names = {value: f"[{_json.dumps(key, ensure_ascii=False)}]" for key, value in symbols.items()}
    formulas = [re.sub(r"\bobservable\d+\b", lambda m: names[m[0]], f) for f in formulas]
    if format == "text":
        return [f"d[{id}]/dt = {f}" for id, f in zip(model.ids, formulas)]

    # A literal mathematical display preserves unusual IDs without interpreting them as TeX.
    def escape(text):
        for a, b in (
            ("\\", r"\backslash "),
            ("_", r"\_"),
            ("{", r"\{"),
            ("}", r"\}"),
            ("%", r"\%"),
            ("&", r"\&"),
            ("#", r"\#"),
        ):
            text = text.replace(a, b)
        return text

    return [
        r"\frac{d\mathrm{"
        + escape(id)
        + r"}}{dt}=\mathtt{"
        + escape(f).replace("^", r"\char94 ")
        + "}"
        for id, f in zip(model.ids, formulas)
    ]
