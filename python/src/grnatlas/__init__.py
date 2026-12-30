"""GRN Atlas: headless forward models and an optional notebook editor."""

from importlib.metadata import PackageNotFoundError, version

try:
    __version__ = version("grnatlas")
except PackageNotFoundError:
    __version__ = "0+uninstalled"

from ._validation import CancelledError, SimulationError, ValidationError
from .experiment import Experiment, load
from .model import Model
from .network import Network
from .presets import preset
from .protocol import Protocol, Settings
from .reactions import ReactionNetwork
from .result import Ensemble, Result


def editor(experiment=None):
    from .notebook import Editor

    return Editor(experiment or preset("blank"))


def analyse(result):
    from .analysis import analyse as operation

    return operation(result)


def compare(*args, **kwargs):
    from .analysis.study import compare as operation

    return operation(*args, **kwargs)


def sweep(*args, **kwargs):
    from .analysis.study import sweep as operation

    return operation(*args, **kwargs)


def basins(*args, **kwargs):
    from .analysis.study import basins as operation

    return operation(*args, **kwargs)


def inspect_sbml(path):
    from .io.sbml import inspect_sbml as operation

    return operation(path)


def load_sbml(path):
    from .io.sbml import load_sbml as operation

    return operation(path)


__all__ = [
    "Experiment",
    "Network",
    "ReactionNetwork",
    "Model",
    "Protocol",
    "Settings",
    "Result",
    "Ensemble",
    "ValidationError",
    "SimulationError",
    "CancelledError",
    "preset",
    "load",
    "editor",
    "analyse",
    "compare",
    "sweep",
    "basins",
    "inspect_sbml",
    "load_sbml",
]
