# GRN Atlas for Python

Build, simulate and reproduce gene regulatory networks without a browser.
The package lives alongside the independent static GRN Atlas application.

Install this checkout with Python 3.12:

```sh
python -m pip install './python[plot,notebook]'
python -m pip install jupyterlab
```

```python
import grnatlas as ga

exp = ga.preset("toggle")
result = exp.run()
print(result.values[-1])
result.plot.phase("X", "Y")
```

In a notebook, run `ga.editor(ga.preset("blank"))`. See the repository's
`docs/python/` directory for the tested compatibility matrix, scientific
assumptions and validation report. This is a local development distribution;
no public package name or ownership is claimed.

Original software is MIT licensed. Published AC–DC numerical parameters retain
their attribution and provenance in `grnatlas/data/provenance.md`.
