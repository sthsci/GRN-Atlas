"""Carry states through full signal holds; a gap alone is not a bifurcation."""

import grnatlas as ga


def main():
    net = ga.Network("Signal-driven feedback").input("S")
    net.gene("X", rate=5, basal=0.05, initial=0)
    net.activate("S", "X", n=1).activate("X", "X", n=3)
    experiment = ga.Experiment(net, duration=30)
    study = ga.sweep(experiment, {"signal.S.level": [0, 0.5, 1, 2, 4]}, reverse=True)
    print(study.counts())
    for row in study.records:
        print(row["direction"], row["parameters"], row["initial"], row["status"])
    print("Repeat with longer holds before interpreting a direction-dependent gap.")
    return experiment, study.records[-1]["result"]


if __name__ == "__main__":
    main()
