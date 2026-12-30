"""One joint state vector for an oscillator driving a receiver."""

import grnatlas as ga


def main():
    receiver = ga.Network("Receiver").input("drive")
    receiver.gene("R", rate=4, initial=0).activate("drive", "R", k=1, n=2)
    system = ga.Network("Driven receiver")
    system.add_module("clock", ga.preset("repressilator").network)
    system.add_module("receiver", receiver).connect("clock.x", "receiver.drive").layout()
    experiment = ga.Experiment(system, duration=60)
    result = experiment.run()
    print("States:", result.ids, "unconnected inputs:", experiment.model.inputs)
    return experiment, result


if __name__ == "__main__":
    main()
