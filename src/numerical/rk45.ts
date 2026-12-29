import type { Protocol, Settings, Trace } from '../types'

type Ode = (x: number[], s: number) => number[]
const stages = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1]
const weights = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
]
const error = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40]

export function input(p: Protocol, t: number, duration: number) {
  const elapsed = t - p.start
  switch (p.type) {
    case 'constant':
      return p.level
    case 'step':
      return elapsed < 0 ? 0 : p.level
    case 'pulse':
      return elapsed >= 0 && t < p.start + p.width ? p.level : 0
    case 'periodic': {
      if (elapsed < 0) return 0
      const epsilon = 8 * Number.EPSILON * Math.max(t, p.period)
      const k = Math.floor((elapsed + epsilon) / p.period)
      return elapsed + epsilon < k * p.period + p.width ? p.level : 0
    }
    case 'increasing':
      return p.level * (t / duration)
    case 'decreasing':
      return p.level * (1 - t / duration)
    case 'piecewise': {
      let lo = 0,
        hi = p.points.length
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (p.points[mid][0] > t) hi = mid
        else lo = mid + 1
      }
      return lo === 0 ? 0 : p.points[lo - 1][1]
    }
    default:
      throw new Error('Unknown input protocol')
  }
}

function cuts(p: Protocol, duration: number): number[] {
  const valid = (v: number) => Number.isFinite(v) && v >= 0
  if (![p.level, p.start, p.width].every(valid)) throw new Error('Use finite, non-negative signal settings')
  const times: number[] = []
  if (p.type === 'step') times.push(p.start)
  if (p.type === 'pulse') times.push(p.start, p.start + p.width)
  if (p.type === 'periodic') {
    if (!(p.period > 0 && Number.isFinite(p.period))) throw new Error('Period must be positive')
    if ((duration - p.start) / p.period > 100000) throw new Error('Too many pulses. Increase the period.')
    for (let i = 0; p.start + i * p.period < duration; i++) {
      const t = p.start + i * p.period
      times.push(t)
      if (p.width < p.period && p.width > 0) times.push(t + p.width)
    }
  }
  if (p.type === 'piecewise') {
    if (!p.points.length) throw new Error('Supply at least one [time, level] pair')
    for (const [t, level] of p.points) {
      if (!valid(t) || !valid(level) || t <= (times.at(-1) ?? -1)) {
        throw new Error('Signal times must increase and all entries must be finite and non-negative')
      }
      times.push(t)
    }
  }
  return times.filter((t) => t > 0 && t < duration)
}

export function integrate(f: Ode, x0: number[], signal: Protocol, settings: Settings): Trace {
  const { duration, dt, maxStep, atol, rtol } = settings
  if (![duration, dt, maxStep, atol, rtol].every((v) => Number.isFinite(v) && v > 0)) {
    throw new Error('Use positive, finite solver settings')
  }
  if (x0.some((v) => !Number.isFinite(v) || v < 0)) throw new Error('Invalid initial expression')
  const count = Math.max(1, Math.ceil(duration / dt))
  if (count > 250000 || count * x0.length > 3000000) {
    throw new Error('Too many output samples. Increase the output interval.')
  }
  const events = cuts(signal, duration)
  const ramp = signal.type === 'increasing' || signal.type === 'decreasing'
  const result: Trace = {
    t: [0],
    values: [x0.slice()],
    signal: [input(signal, 0, duration)],
    steps: 0,
    rejected: 0,
  }
  const k: number[][] = []
  const stage = x0.slice()
  let y = x0.slice(),
    time = 0,
    step = Math.min(dt, maxStep),
    event = 0
  let first: number[] | undefined
  for (let index = 1; index <= count; index++) {
    const output =
      index === count || index * dt >= duration * (1 - 4 * Number.EPSILON) ? duration : index * dt
    while (time < output) {
      if (result.steps + result.rejected >= 1500000)
        throw new Error('Step limit reached. Check for stiffness or shorten the simulation.')
      const end = Math.min(output, events[event] ?? duration)
      const h = Math.min(step, end - time)
      if (time + h === time) throw new Error('Step underflow. Check for stiffness or relax tolerances.')
      // Inside a discontinuous protocol the last RK stage uses the old level.
      const level = input(signal, time + h / 2, duration)
      k[0] = first ?? f(y, ramp ? input(signal, time, duration) : level)
      let ratio = 0
      for (let j = 1; j < 7; j++) {
        const row = weights[j]
        for (let i = 0; i < y.length; i++) {
          let slope = 0
          for (let l = 0; l < j; l++) slope += row[l] * k[l][i]
          const value = y[i] + h * slope
          if (j === 6 && value < 0) ratio = Math.max(ratio, -value / atol)
          stage[i] = Math.max(0, value)
        }
        k[j] = f(stage, ramp ? input(signal, Math.min(end, time + stages[j] * h), duration) : level)
      }
      for (let i = 0; i < y.length; i++) {
        let estimate = 0
        for (let j = 0; j < 7; j++) estimate += error[j] * k[j][i]
        ratio = Math.max(ratio, Math.abs(h * estimate) / (atol + rtol * Math.max(stage[i], y[i])))
      }
      if (!Number.isFinite(ratio) || !stage.every(Number.isFinite))
        throw new Error('Non-finite integration result. Check the parameters.')
      const candidate = h * Math.max(0.1, Math.min(5, 0.9 * ratio ** -0.2))
      if (ratio <= 1) {
        y = stage.slice()
        time = end - (time + h) <= 4 * Number.EPSILON * end ? end : time + h
        result.steps++
        first = k[6]
        if (time === events[event]) {
          event++
          first = undefined
        }
        step = Math.min(maxStep, candidate)
      } else {
        result.rejected++
        first = k[0]
        step = candidate
      }
    }
    result.t.push(output)
    result.values.push(y)
    result.signal.push(input(signal, output, duration))
    if (output === duration) break
  }
  return result
}
