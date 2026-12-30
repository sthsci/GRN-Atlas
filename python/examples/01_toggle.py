"""Two attractors and a saddle. Parameters are illustrative dimensionless values."""

import grnatlas as ga


def main():
    experiment = ga.preset("toggle").with_initial([10, 0])
    result = experiment.run()
    for root in experiment.model.equilibria():
        print(root.x, root.stability)
    print("Opposite start:", experiment.with_initial([0, 10]).run().values[-1])
    return experiment, result


if __name__ == "__main__":
    main()
