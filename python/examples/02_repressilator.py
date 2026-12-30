"""Draw this three-repressor ring in the starter notebook, or build it here."""

import grnatlas as ga


def main():
    net = ga.Network("Three-gene ring")
    for id, initial in zip(("X", "Y", "Z"), (1, 2, 3)):
        net.gene(id, rate=10, initial=initial)
    net.repress("X", "Y", n=3).repress("Y", "Z", n=3).repress("Z", "X", n=3).layout()
    experiment = ga.Experiment(net, duration=100, dt=0.05)
    result = experiment.run()
    print(ga.analyse(result).label)
    return experiment, result


if __name__ == "__main__":
    main()
