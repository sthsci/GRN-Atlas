import type { Experiment, Trace, Features } from '../types'
import { examine, norm, root, type Field } from './stability'

function cycles(trace: Trace, gene: number, start: number) {
  const { t, values } = trace
  let first = -1,
    peak = -1,
    trough = Infinity
  const periods: number[] = [],
    amplitudes: number[] = []
  for (let i = start + 1; i < t.length - 1; i++) {
    const v = values[i][gene]
    if (v > values[i - 1][gene] && v >= values[i + 1][gene]) {
      if (peak >= 0) {
        periods.push(t[i] - t[peak])
        amplitudes.push(values[peak][gene] - trough)
      }
      if (first === -1) first = i
      peak = i
      trough = v
    } else trough = Math.min(trough, v)
  }
  return { periods, amplitudes, first, last: peak }
}

function hasDamping(trace: Trace, gene: number, threshold: number) {
  const amplitudes = cycles(trace, gene, 0).amplitudes.filter((a) => a > threshold)
  if (amplitudes.length < 2) return false
  const first = amplitudes.indexOf(amplitudes.reduce((a, b) => Math.max(a, b), 0))
  const tail = amplitudes.slice(first)
  return (
    tail.length >= 2 &&
    tail.at(-1)! < 0.7 * tail[0] &&
    tail.every((v, i) => i === 0 || v <= 1.02 * tail[i - 1])
  )
}

function sustained(trace: Trace, gene: number, start: number, threshold: number, dt: number) {
  const { periods, amplitudes, first, last } = cycles(trace, gene, start)
  if (periods.length < 4) return null
  const average = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
  const period = average(periods),
    height = average(amplitudes)
  if (height <= threshold || period < 10 * dt) return null
  if (periods.some((v) => Math.abs(v - period) > 0.06 * period + dt)) return null
  if (amplitudes.some((v) => Math.abs(v - height) > 0.04 * height)) return null
  const k = Math.floor(amplitudes.length / 2)
  if (Math.abs(average(amplitudes.slice(0, k)) - average(amplitudes.slice(-k))) > 0.015 * height) return null
  if (amplitudes.at(-1)! < 0.997 * amplitudes[0] && amplitudes.every((a, i) => !i || a < amplitudes[i - 1]))
    return null
  const endTime = trace.t.at(-1)!
  if (period * (periods.length + 2.1) < endTime - trace.t[start]) return null
  return { period, first, last }
}

function repeatable(trace: Trace, start: number, span: number, stats: Features, noise: number[]) {
  const { values } = trace
  for (let gene = 0; gene < noise.length; gene++) {
    if (stats.amplitude[gene] < noise[gene]) continue
    const window = (offset: number) => {
      let min = Infinity,
        max = -Infinity,
        total = 0
      for (let i = offset; i < offset + span; i++) {
        const x = values[i][gene]
        min = Math.min(min, x)
        max = Math.max(max, x)
        total += x
      }
      return { mean: total / span, amplitude: max - min }
    }
    const early = window(start),
      late = window(values.length - span)
    if (Math.abs(early.mean - late.mean) > 0.06 * stats.amplitude[gene] + noise[gene]) return false
    if (Math.abs(early.amplitude - late.amplitude) > 0.12 * stats.amplitude[gene] + noise[gene]) return false
  }
  return true
}

export function characterise(e: Experiment, trace: Trace, f: Field): Features {
  const { values, t } = trace
  const end = values.at(-1) ?? []
  const result: Features = {
    label: 'unresolved',
    mean: [],
    variance: [],
    min: [],
    max: [],
    amplitude: [],
    period: null,
    settling: null,
    residual: 0,
    stability: 'uncertain',
    note: 'Add a gene to simulate.',
  }
  if (!end.length) return result
  const halfway = t.at(-1)! / 2
  const start = t.findIndex((time) => time >= halfway)
  for (let gene = 0; gene < end.length; gene++) {
    let mean = 0,
      m2 = 0,
      min = Infinity,
      max = -Infinity
    for (let i = start; i < t.length; i++) {
      const y = values[i][gene],
        delta = y - mean
      mean += delta / (i - start + 1)
      m2 += delta * (y - mean)
      min = Math.min(min, y)
      max = Math.max(max, y)
    }
    result.mean.push(mean)
    result.variance.push(m2 / (t.length - start))
    result.min.push(min)
    result.max.push(max)
    result.amplitude.push(max - min)
  }
  const derivative = f(end)
  result.residual = norm(derivative)
  const { atol, rtol, dt } = e.settings
  const stiff = trace.steps > 100 * t.length || trace.rejected > Math.max(50, 0.35 * trace.steps)
  const finish = (label: Features['label'], note: string): Features => ({
    ...result,
    label,
    note: note + (stiff ? ' Many internal steps. Check for stiffness.' : ''),
  })
  const driven = e.net.kind !== 'hill' || e.net.edges.some((edge) => edge.from === 'S')
  if (driven && e.signal.type !== 'constant') {
    return finish('unresolved', 'Time-varying input. Hold S fixed to test autonomous dynamics.')
  }
  if (t.length < 5) return finish('unresolved', 'Too few samples. Reduce the output interval.')
  const noise = end.map((_, i) => 30 * (atol + rtol * result.max[i]))
  const small = derivative.every((v, i) => Math.abs(v) <= 1e-6 * (1 + end[i]) + 5 * atol)
  if (small) {
    const fixed = root(f, end)
    if (fixed && fixed.every((v, i) => Math.abs(v - end[i]) <= 1e-5 * (1 + v))) {
      result.stability = examine(f, fixed).stability
      if (result.stability !== 'stable') {
        return finish(
          'unresolved',
          'Endpoint near a non-attracting or marginal root. Perturb the initial state.'
        )
      }
      let settled = t.length
      while (
        settled > 0 &&
        fixed.every((v, i) => Math.abs(values[settled - 1][i] - v) <= 0.01 * Math.abs(v) + 1e-6)
      )
        settled--
      result.settling = t[settled] ?? null
      const damped = end.some((_, i) => hasDamping(trace, i, noise[i]))
      if (damped) return finish('damped', 'Shrinking cycles approach a locally stable equilibrium.')
      return finish('equilibrium', 'Small residual near a locally stable equilibrium for this start.')
    }
  }
  const order = end
    .map((_, i) => i)
    .sort((i, j) => result.amplitude[j] / noise[j] - result.amplitude[i] / noise[i])
  for (const i of order) {
    if (result.amplitude[i] <= noise[i]) continue
    const cycle = sustained(trace, i, start, noise[i], dt)
    if (cycle && repeatable(trace, start, Math.round(cycle.period / dt), result, noise)) {
      const { first, last } = cycle
      result.period = cycle.period
      result.cycleMean = end.map((_, j) => {
        let sum = 0
        for (let k = first; k < last; k++) sum += values[k][j]
        return sum / (last - first)
      })
      return finish('oscillatory', 'Consistent late cycles. Extend the run to check for slow damping.')
    }
  }
  return finish(
    'unresolved',
    'No stable endpoint or persistent cycles confirmed. Extend the run or refine sampling.'
  )
}
