import type { Experiment } from './types'
import { config, parseExperiment } from './io'
import { initialStates } from './presets'

/** JSON is a valid Python string literal when it is itself quoted as JSON.
 * Escape JS line separators as well; labels are data, never identifiers. */
export function pythonScript(e: Experiment, count = 1): string {
  const snapshot = { ...config(e), starts: initialStates(e, count) }
  parseExperiment(JSON.stringify(snapshot))
  return pythonReplay(JSON.stringify(snapshot))
}

export function pythonReplay(source: string): string {
  JSON.parse(source)
  const literal = JSON.stringify(source).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')
  return `# GRN Atlas 0.1.0; requires grnatlas, numpy and scipy.
import grnatlas as ga

def build_experiment():
    return ga.Experiment.from_json(${literal})

def main():
    exp = build_experiment()
    return exp, exp.run()

if __name__ == '__main__':
    exp, result = main()
    for run in getattr(result, 'runs', (result,)):
        print(dict(zip(run.ids, run.values[-1])))
`
}
