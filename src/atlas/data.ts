import { acdc, reference, zoo } from '../acdc'
import { experiment } from '../presets'
import type { SweepPoint } from '../explore/sweep'

export type Direction = 'up' | 'down'
export type Sample = { s: number; initial: number[]; amplitude: number; settled: boolean }
export type Profile = Record<Direction, Sample[]>
export type Entry = (typeof zoo)[number]
export const challenge = ['HHHH', 'HHNoEntry']

export function referenceProfile(id: string): Profile | null {
  const rows = reference[id]
  if (!rows) return null
  return {
    up: rows.map((r, i) => ({
      s: r.s,
      initial: rows[i - 1]?.up ?? [0, 0, 0],
      amplitude: r.upAmplitude,
      settled: !r.upSettling,
    })),
    down: rows.map((r, i) => ({
      s: r.s,
      initial: rows[i + 1]?.down ?? r.up,
      amplitude: r.downAmplitude,
      settled: !r.downSettling,
    })),
  }
}

export function browserProfile(runs: SweepPoint[]): Profile {
  const project = (r: SweepPoint) => ({
    s: r.signal,
    initial: r.initial,
    amplitude: r.amplitude[0],
    settled: r.label !== 'unresolved',
  })
  return {
    up: runs.filter((r) => !r.reverse).map(project),
    down: runs
      .filter((r) => r.reverse)
      .reverse()
      .map(project),
  }
}

export function selectedExperiment(id: string, sample?: Sample) {
  const e = experiment(acdc(id))
  if (reference[id]) {
    e.settings.duration = id === 'HHHH' ? 200 : 300
    e.settings.dt = 0.01
    e.settings.atol = 1e-12
    e.settings.rtol = 1e-9
  }
  if (sample) {
    e.signal.level = sample.s
    e.net.genes.forEach((g, i) => {
      g.initial = sample.initial[i]
    })
  }
  return e
}

const mechanism: Record<string, string> = {
  H: 'a Hopf bifurcation',
  S: 'a saddle-node on an invariant circle',
  J: 'a jump from a saddle-node to an existing cycle',
  L: 'a saddle-loop bifurcation',
}

export function explain(entry: Entry, direction: Direction) {
  const [up, down] = entry.barcode.split(' ↔ ')
  const pair = direction === 'up' ? up : [...down].reverse().join('')
  const when = direction === 'up' ? 'increases' : 'decreases'
  if (pair === '∅')
    return (
      'The published sweep reaches no oscillatory regime as S ' +
      when +
      '. Other starting states may still oscillate.'
    )
  return (
    'As S ' +
    when +
    ', the published branch enters oscillation through ' +
    mechanism[pair[0]] +
    ' and leaves through ' +
    mechanism[pair[1]] +
    '.'
  )
}
