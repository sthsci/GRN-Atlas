"""Copy authoritative repository data for both wheel and sdist builds.

An extracted sdist already contains these files and does not need the checkout.
"""

from pathlib import Path
from shutil import copyfile

from setuptools import setup

here = Path(__file__).parent
root = here.parent
for source, target in [
    (root / "src/acdc/parameters.json", here / "src/grnatlas/data/acdc.json"),
    (root / "LICENSE", here / "LICENSE"),
    (root / "CITATION.cff", here / "CITATION.cff"),
    (root / "CITATION.cff", here / "src/grnatlas/data/CITATION.cff"),
    (root / "docs/acdc.md", here / "src/grnatlas/data/provenance.md"),
    (root / "public/three-licence.txt", here / "src/grnatlas/data/three-LICENSE.txt"),
    (
        root / "public/schibsted-grotesk-licence.txt",
        here / "src/grnatlas/data/schibsted-LICENSE.txt",
    ),
    (root / "node_modules/katex/LICENSE", here / "src/grnatlas/data/katex-LICENSE.txt"),
    (root / "node_modules/react/LICENSE", here / "src/grnatlas/data/react-LICENSE.txt"),
    (root / "node_modules/react-dom/LICENSE", here / "src/grnatlas/data/react-dom-LICENSE.txt"),
]:
    if source.is_file():
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)
for source in (root / "schemas").glob("*.schema.json"):
    copyfile(source, here / "src/grnatlas/data" / source.name)
for pattern in (
    "d3*/LICENSE*",
    "internmap/LICENSE*",
    "delaunator/LICENSE*",
    "robust-predicates/LICENSE*",
    "lucide-react/LICENSE*",
    "scheduler/LICENSE*",
):
    for source in (root / "node_modules").glob(pattern):
        if source.is_file():
            copyfile(source, here / "src/grnatlas/data" / (source.parent.name + "-LICENSE.txt"))
setup()
