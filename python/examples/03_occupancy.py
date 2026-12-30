"""Match a local response, then compare independent and cooperative binding."""

import grnatlas as ga
from grnatlas.analysis.study import local_hill_match
from grnatlas.regulation import cooperative_pair


def main():
    for name in ("HHHH", "HHNoEntry"):
        print(name, local_hill_match(ga.preset(name), signal=0.1))
    net = ga.Network("Cooperative promoter")
    net.input("A").input("B").gene("R", rate=1, initial=0)
    net.activate("A", "R", n=1).activate("B", "R", n=1)
    net.regulate("R", cooperative_pair("A", "B", omega=9))
    experiment = ga.Experiment(
        net, duration=10, protocols={"A": ga.Protocol(level=1), "B": ga.Protocol(level=1)}
    )
    result = experiment.run()
    print("Joint binding activity at unit input: 0.75; endpoint:", result.values[-1])
    return experiment, result


if __name__ == "__main__":
    main()
