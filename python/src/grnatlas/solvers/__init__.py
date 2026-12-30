"""Serial reference execution with reproducible run identities."""

from __future__ import annotations

from dataclasses import replace

import numpy as np
import scipy

from .._validation import CancelledError, SimulationError, integer, require
from ..result import Ensemble


def run(
    experiment,
    *,
    replicates=1,
    seed=None,
    cancelled=None,
    progress=None,
    retain_events=False,
    on_error="raise",
    run_indices=None,
):
    from .. import __version__

    require(bool(experiment.model.ids), "network", "add a gene before running")
    integer(replicates, "replicates", 1, 100000)
    require(on_error in {"raise", "record"}, "on_error", "use raise or record")
    root_seed = experiment.seed if seed is None else integer(seed, "seed", -(2**53 - 1))
    if root_seed != experiment.seed or replicates != experiment.replicates:
        experiment = experiment._copy(seed=root_seed, replicates=replicates)
    kind = experiment.process["kind"]
    if kind == "ode":
        require(replicates == 1, "replicates", "ODE replicas are identical; use explicit starts")
    total = len(experiment.starts) * replicates
    require(
        total * (len(experiment.settings.grid()) * len(experiment.model.ids)) <= 30_000_000,
        "ensemble",
        "memory budget exceeded; split the study into batches",
    )
    indices = list(range(total)) if run_indices is None else list(run_indices)
    require(
        len(set(indices)) == len(indices)
        and all(isinstance(i, int) and 0 <= i < total for i in indices),
        "run_indices",
        "invalid run IDs",
    )
    results, failures = [], []
    for position, index in enumerate(indices):
        start, replica = divmod(index, replicates)
        lineage = [root_seed % 2**64, start, replica, {"ode": 0, "ssa": 1, "cle": 2}[kind]]
        try:
            if cancelled and cancelled():
                raise CancelledError("run cancelled")
            if kind == "ode":
                from .deterministic import simulate

                result = simulate(experiment, experiment.starts[start], cancelled=cancelled)
            else:
                from .stochastic import simulate

                result = simulate(
                    experiment,
                    experiment.starts[start],
                    rng=np.random.default_rng(np.random.SeedSequence(lineage)),
                    cancelled=cancelled,
                    retain_events=retain_events,
                )
            result = replace(
                result,
                metadata={
                    **result.metadata,
                    "run_id": index + 1,
                    "start_index": start,
                    "replicate_index": replica,
                    "seed_lineage": lineage,
                    "package_version": __version__,
                    "numpy_version": np.__version__,
                    "scipy_version": scipy.__version__,
                    "experiment": experiment.to_dict(),
                },
            )
            results.append(result)
        except CancelledError:
            raise
        except SimulationError as exc:
            if on_error == "raise":
                raise
            failures.append(
                {
                    "run_id": index + 1,
                    "start_index": start,
                    "replicate_index": replica,
                    "reason": str(exc),
                    "seed_lineage": lineage,
                }
            )
        if progress:
            progress((position + 1) / len(indices))
    if total == 1 and len(results) == 1 and run_indices is None:
        return results[0]
    return Ensemble(tuple(results), tuple(failures))
