import type { Experiment, Features } from '../types'
import { simulate, classify } from '../engine'

export { grid } from './math'

export interface SweepPoint extends Features {
  samples?: [number, number[]][]
  signal: number
  reverse: boolean
  initial: number[]
  final: number[]
  steps: number
  rejected: number
}

export function measure(e: Experiment, initial: number[], reverse = false, retain = false): SweepPoint {
  const trace = simulate(e, [...initial])
  const final = trace.values[trace.values.length - 1]
  if (!final?.length) throw new Error('Add a gene to start an exploration.')
  return {
    ...classify(e, trace),
    initial: [...initial],
    final: [...final],
    signal: e.signal.level,
    samples: retain
      ? trace.t.flatMap((t, i) =>
          i % Math.ceil(trace.t.length / 180) && i !== trace.t.length - 1
            ? []
            : [[t, trace.values[i]] as [number, number[]]]
        )
      : undefined,
    steps: trace.steps,
    rejected: trace.rejected,
    reverse,
  }
}

export function* sweep(
  e: Experiment,
  levels: number[],
  reverse = true,
  retain = false
): Generator<SweepPoint> {
  let initial = e.net.genes.map((g) => g.initial)
  for (const down of reverse ? [false, true] : [false]) {
    for (const level of down ? [...levels].reverse() : levels) {
      const point = measure({ ...e, signal: { ...e.signal, type: 'constant', level } }, initial, down, retain)
      initial = [...point.final]
      yield point
    }
  }
}
