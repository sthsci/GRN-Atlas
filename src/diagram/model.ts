import { interpolate } from '../explore/math'
import { axesFor, cluster, varied, type Axis } from '../explore/study'
import { measure } from '../explore/sweep'
import { clamp, initialStates } from '../presets'
import type { Experiment } from '../types'

export type { Axis }
export type Pair = [Axis, Axis]
export type Coords = [number, number]
export type FieldRequest = { base: Experiment; axes: Pair; n: number; starts: number }
export type FieldCell = { i: number; j: number; label: string; partial?: boolean; error?: string }

export function defaultAxes(base: Experiment): Pair {
  const axes = axesFor(base)
  if (axes.length < 2) throw new Error('Add a gene before choosing the two parameters.')
  const get = (key: string) => axes.find((a) => a.key === key)!
  const { net } = base
  if (net.kind !== 'hill') return [get('signal'), get('param:log_K_X_Z')]
  const edge = net.edges.findIndex((e) => e.from !== 'S')
  if (net.genes.length >= 3 && edge >= 0) {
    const target = net.genes.findIndex((gene) => gene.id === net.edges[edge].to)
    const hill = get('n:' + edge)
    const rate = get('rate:' + target)
    const n = net.edges[edge].n
    return [
      { ...hill, lo: Math.min(n, 0.5), hi: Math.max(n, 6), log: false },
      { ...rate, lo: Math.min(rate.lo, 0.25) },
    ]
  }
  return [axes[0], axes[1]]
}

export function readPoint(base: Experiment, axes: Pair): Coords {
  const read = ({ key }: Axis) => {
    const [field, id] = key.split(':')
    if (field === 'signal') return base.signal.level
    if (field === 'param') return base.net.params[id]
    if (field === 'k' || field === 'n') return base.net.edges[+id][field]
    if (field === 'rate' || field === 'decay' || field === 'basal' || field === 'initial')
      return base.net.genes[+id][field]
    throw new Error('Unknown parameter ' + key)
  }
  return [read(axes[0]), read(axes[1])]
}

export function valuesAt(axes: Pair, uv: Coords): Coords {
  const value = ({ lo, hi, log }: Axis, u: number) => interpolate(lo, hi, clamp(u, 0, 1), log)
  return [value(axes[0], uv[0]), value(axes[1], uv[1])]
}

export function positionOf(axes: Pair, values: Coords): Coords {
  const position = ({ lo, hi, log }: Axis, v: number) => {
    if (v <= lo) return 0
    if (v >= hi) return 1
    return log ? (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : (v - lo) / (hi - lo)
  }
  return [position(axes[0], values[0]), position(axes[1], values[1])]
}

export function validateAxes([x, y]: Pair): string {
  if (x.key === y.key) return 'Choose two different parameters.'
  for (const a of [x, y]) {
    if (!Number.isFinite(a.lo) || !Number.isFinite(a.hi) || a.lo >= a.hi)
      return 'Enter finite, increasing limits for ' + a.name + '.'
    if (a.log && a.lo <= 0) return 'A logarithmic axis needs positive limits.'
    if (a.domain === 'positive' && a.lo <= 0) return a.name + ' must be positive.'
    if (a.domain === 'nonnegative' && a.lo < 0) return a.name + ' cannot be negative.'
    if (a.domain === 'signed' && (10 ** a.lo === 0 || !Number.isFinite(10 ** a.hi)))
      return 'The binding or decay parameter is outside the numerical range.'
  }
  return ''
}

/** Each location holds S constant, including when the original protocol varies in time. */
export function atPoint(base: Experiment, axes: Pair, values: Coords): Experiment {
  return varied(base, axes, values)
}

export function sampleCell({ base, axes, n, starts }: FieldRequest, i: number, j: number): FieldCell {
  try {
    const values = valuesAt(axes, [(i + 0.5) / n, (j + 0.5) / n])
    const e = atPoint(base, axes, values)
    const runs = initialStates(e, starts).map((x) => measure(e, x))
    const { label, ids } = cluster(runs)
    const cell: FieldCell = { i, j, label }
    if (label !== 'unresolved' && ids.includes(-1)) cell.partial = true
    return cell
  } catch (err) {
    return { i, j, label: 'unresolved', error: err instanceof Error ? err.message : String(err) }
  }
}
