"""Independent processes report elapsed wall time and peak resident memory."""

import json
import platform
import resource
import subprocess
import sys
import time

import numpy as np
import scipy

import grnatlas as ga

CASES = ("toggle", "acdc-30", "grid-25", "ssa-128")


def measure(case):
    start = time.perf_counter()
    if case == "toggle":
        ga.preset("toggle").run()
    elif case == "acdc-30":
        from grnatlas.presets import acdc_data

        names = [e["id"] for e in acdc_data()["examples"]] + ["dual"]
        for name in names:
            ga.preset(name).with_initial([0, 0, 0]).with_signal(level=0.1).with_settings(
                duration=4
            ).run()
    elif case == "grid-25":
        ga.sweep(
            ga.preset("toggle").with_settings(duration=20),
            {"genes.x.rate": [8, 9, 10, 11, 12], "genes.y.rate": [8, 9, 10, 11, 12]},
        )
    else:
        exp = ga.preset("constitutive").with_initial([1]).with_settings(duration=2, dt=0.1)
        exp.with_process("ssa", scale={"x": 100}, initial_counts={"x": 100}).run(replicates=128)
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return dict(
        case=case,
        wall_seconds=time.perf_counter() - start,
        peak_rss_mib=peak / (1024**2 if sys.platform == "darwin" else 1024),
    )


if __name__ == "__main__":
    if len(sys.argv) > 1:
        print(json.dumps(measure(sys.argv[1])))
    else:
        records = [
            json.loads(subprocess.check_output([sys.executable, __file__, case], text=True))
            for case in CASES
        ]
        print(
            json.dumps(
                dict(
                    machine=platform.platform(),
                    processor=platform.machine(),
                    python=platform.python_version(),
                    numpy=np.__version__,
                    scipy=scipy.__version__,
                    package=ga.__version__,
                    records=records,
                ),
                indent=2,
            )
        )
