# Releasing GRN Atlas

The Python distribution is `grnatlas`; the repository and scientific software are GRN Atlas. The initial version is **0.1.0**, an alpha release. PyPI and Zenodo publication are separate operations. A successful Git push or build does not mean either service has published the release.

## Current preparation

- Package metadata, the PyPI description, citation metadata, and `.zenodo.json` describe the same software and version.
- `release.yml` publishes through PyPI Trusted Publishing, after the Python and website workflows pass on the selected version tag.
- The release workflow downloads the exact tested distribution artifact. It then verifies PyPI checksums and installs the public package outside the checkout.
- The PyPI pending publisher is configured. Publication runs from a matching version tag. A GRN Atlas DOI will be recorded when the Zenodo software archive is created.

## One-time PyPI setup

Sign in to the intended maintainer account at [PyPI → Publishing](https://pypi.org/manage/account/publishing/). Add a pending GitHub publisher with these exact values:

| Field | Value |
| --- | --- |
| PyPI project name | `grnatlas` |
| Owner | `sthsci` |
| Repository | `GRN-Atlas` |
| Workflow filename | `release.yml` |
| Environment | `pypi` |

This grants that repository workflow authority to publish the package. It does not require a long-lived API token in GitHub secrets. A pending publisher does not reserve the package name; recheck it immediately before the first upload. See [PyPI's pending-publisher documentation](https://docs.pypi.org/trusted-publishers/creating-a-project-through-oidc/) and [publishing workflow guidance](https://docs.pypi.org/trusted-publishers/using-a-publisher/).

## Prepare the version

1. Set the version in `python/pyproject.toml`, `CITATION.cff`, and `.zenodo.json`. Update the versioned filenames in `python.yml` for a new version.
2. Update `CHANGELOG.md`, supported-profile documentation, and README installation instructions. Mark a release as published only after verifying the external services.
3. Create a new software draft in [Zenodo](https://zenodo.org/me/uploads), or a new version of the existing software record for subsequent releases. Use `.zenodo.json` for the title, description, creator, license, and related identifiers.
4. Reserve the version DOI in that draft. Add the actual reserved DOI to `CITATION.cff`, the package URLs, and the release notes before the final build. Add `date-released` when finalising the release date. Do not use the AC–DC source paper's DOI as the GRN Atlas software DOI.
5. Keep the GitHub repository visibility unchanged. A manual Zenodo upload can archive the release even when the source repository is private.

## Build and inspect

From the repository root:

```sh
npm ci
npm run build:widget
python -m pip install build twine 'readme-renderer[md]'
python -m build --outdir python/dist python
python -m twine check --strict python/dist/*
```

Use an empty output directory when preparing a later version, so old distributions cannot be uploaded accidentally. Inspect the wheel and source archive for editor assets, schemas, citation metadata, data provenance, and licenses. Neither archive should contain credentials, private experiments, local output data, or virtual environments.

Install the exact wheel in a fresh environment, run `python/tests/wheel_smoke.py` from outside the repository, execute the README examples, and rebuild the source archive outside the checkout. The `Python package` workflow also tests Python 3.11–3.13, notebooks, the live editor, stochastic cases, and independent SBML/AC–DC checks. The website workflow checks the generated API catalog, numerical regressions, build, and browser interactions.

## Publish the Python package

After the release metadata and checks are complete:

```sh
git tag -a v0.1.0 -m 'GRN Atlas 0.1.0'
git push origin v0.1.0
gh workflow run release.yml --ref v0.1.0
```

The workflow refuses a branch or a tag that does not match the package version. It does not run automatically on every push. Monitor all jobs, including `verify-publication`; a publication can succeed even if a later verification job fails, so inspect PyPI before retrying. Existing PyPI files cannot be replaced under the same version and filename.

Download the `python-distributions` artifact from the successful release run for archival. These are the exact files tested and uploaded by the workflow; do not substitute a later local rebuild.

## Archive on Zenodo

Upload to the prepared software draft:

- the exact PyPI wheel and source distribution;
- the tagged repository archive, containing the web application, Python sources, tutorials, documentation, and validation code;
- a checksum manifest and the release commit/version information.

The repository archive can be produced with `git archive --format=zip --prefix=GRN-Atlas-0.1.0/ --output=GRN-Atlas-0.1.0-source.zip v0.1.0`. Review its file list before uploading. Git-ignored build output and local experiments are excluded.

Verify the creator, version, MIT license, description, files, and reserved DOI before publishing the draft. For later versions, use Zenodo's new-version operation to keep the software in the same record family. See [Zenodo's deposit documentation](https://developers.zenodo.org/#depositions).

## After publication

1. Confirm that `https://pypi.org/project/grnatlas/0.1.0/` lists the expected files and version.
2. Confirm that the Zenodo DOI resolves to the published software record and that its files match the release artifact.
3. Replace pending-release notices with verified PyPI and Zenodo links in the root README, Python guide, and API installation page. Use the version DOI for the release citation and the concept DOI, if provided by Zenodo, for a badge that follows all versions.
4. Publish the API documentation through the [Pages workflow](../publishing.md), and check the public installation and reference pages.
5. Record the release date in the changelog and create the corresponding GitHub release if desired. Keep the final release notes with the archived files.
