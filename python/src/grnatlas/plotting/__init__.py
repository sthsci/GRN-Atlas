"""Optional Matplotlib views; never modifies global plotting settings."""

from .._validation import require

COLOURS = ("#315f9e", "#b34c49", "#27796d", "#9b792c", "#925893", "#77832e")


def axes(ax=None, projection=None):
    try:
        import matplotlib.pyplot as plt
    except ImportError as exc:
        raise ImportError("Plotting requires pip install 'grnatlas[plot]'") from exc
    return ax if ax is not None else plt.figure(figsize=(6.4, 4)).add_subplot(projection=projection)


def topology(model, ax=None, monochrome=False):
    from matplotlib.patches import FancyArrowPatch

    ax = axes(ax)
    net = model.to_dict()
    pos = {g["id"]: (g["x"], -g["y"]) for g in net["genes"]}
    pos.update({id: (30 + i * 45, -20) for i, id in enumerate(model.inputs)})
    for edge in net["edges"]:
        a, b = pos[edge["from"]], pos[edge["to"]]
        if a == b:
            a, b = (a[0] - 9, a[1] + 10), (b[0] + 9, b[1] + 10)
            curve = -2.8
        else:
            curve = (
                0.25
                if any(e["from"] == edge["to"] and e["to"] == edge["from"] for e in net["edges"])
                else 0.05
            )
        ax.add_patch(
            FancyArrowPatch(
                a,
                b,
                connectionstyle=f"arc3,rad={curve}",
                arrowstyle="-|>" if edge["sign"] == 1 else "-[",
                shrinkA=16,
                shrinkB=17,
                mutation_scale=12,
                color="#444c55",
            )
        )
    for i, gene in enumerate(net["genes"]):
        x, y = pos[gene["id"]]
        ax.scatter(
            [x], [y], s=850, color="#444c55" if monochrome else COLOURS[i % len(COLOURS)], zorder=3
        )
        ax.text(x, y, gene["name"], ha="center", va="center", color="white", zorder=4)
    for id in model.inputs:
        ax.scatter(*pos[id], s=500, marker="s", color="#9b792c", zorder=3)
        ax.text(*pos[id], id, ha="center", va="center", color="white", zorder=4)
    ax.set(xlim=(-10, 310), ylim=(-280, 20), aspect="equal", title=net["name"])
    ax.axis("off")
    return ax


class ResultPlot:
    def __init__(self, result):
        self.result = result

    def timeseries(self, ax=None, monochrome=False):
        ax = axes(ax)
        for i, name in enumerate(self.result.experiment.model.names):
            ax.plot(
                self.result.time,
                self.result.values[:, i],
                label=name,
                color="#333333" if monochrome else COLOURS[i % len(COLOURS)],
                linestyle=("-", "--", ":")[i % 3] if monochrome else "-",
            )
        ax.set(xlabel="Time", ylabel="Expression (model units)")
        ax.legend()
        return ax

    def phase(self, x, y, ax=None):
        model = self.result.experiment.model
        require(model.resolve(x) != model.resolve(y), "phase", "choose distinct axes")
        ax = axes(ax)
        ax.plot(self.result.series(x), self.result.series(y), color=COLOURS[0])
        ax.scatter(self.result.series(x)[0], self.result.series(y)[0], marker="o", color=COLOURS[0])
        ax.set(xlabel=x, ylabel=y)
        return ax

    def phase3d(self, x, y, z, ax=None):
        require(
            len({self.result.experiment.model.resolve(v) for v in (x, y, z)}) == 3,
            "phase3d",
            "choose three distinct axes",
        )
        ax = axes(ax, "3d")
        ax.plot(*(self.result.series(v) for v in (x, y, z)), color=COLOURS[0])
        ax.set(xlabel=x, ylabel=y, zlabel=z, title="Trajectory · static projection")
        return ax

    def distributions(self, ax=None):
        ax = axes(ax)
        for i, id in enumerate(self.result.ids):
            ax.hist(
                self.result.values[len(self.result.time) // 2 :, i], bins=30, alpha=0.5, label=id
            )
        ax.legend()
        ax.set(xlabel="Expression", ylabel="Late samples (temporally correlated)")
        return ax
