import type { Experiment } from '../types'
import { zoo } from '../acdc'
import { generator, grid, interpolate, sample, similarity, type Design } from './math'
import { measure, sweep, type SweepPoint } from './sweep'

export type Mode = 'map' | 'sample' | 'basin' | 'sweep' | 'tree'
export type Range = { lo: number; hi: number; log: boolean }
export interface Axis extends Range {
  key: string
  name: string
  domain: 'nonnegative' | 'positive' | 'signed'
}
export interface Study {
  base: Experiment
  mode: Mode
  axes: Axis[]
  n: number
  starts: number
  design: Design
  screen: boolean
  signal: Range
  levels: number
  peers: Experiment[]
}
export interface Direction {
  status: 'candidate' | 'matched' | 'uncertain'
  resolved: number
  pair?: [SweepPoint, SweepPoint]
}
export interface RecordPoint {
  direction?: Direction
  values: number[]
  runs: SweepPoint[]
  label: string
  observed: number
  error?: string
  peer?: number
}
export type Tree = ReturnType<typeof similarity>
export interface Report {
  points: RecordPoint[]
  tree?: Tree
  complete?: boolean
  error?: string
}
export const hasInput = (e: Experiment) =>
  e.net.kind !== 'hill' || e.net.edges.some((edge) => edge.from === 'S')
export const compatible = (peer: Experiment, base: Experiment) =>
  hasInput(peer) &&
  peer.net.kind === base.net.kind &&
  peer.net.genes.length === base.net.genes.length &&
  peer.net.genes.every((gene, i) => gene.name === base.net.genes[i].name)
export function axesFor(e: Experiment, basin = false): Axis[] {
  const { net } = e
  const axes: Axis[] = []
  const add = (key: string, name: string, v: number, domain: Axis['domain'] = 'positive') => {
    const signed = domain === 'signed'
    const zero = domain === 'nonnegative' && v === 0
    const lo = signed ? v - 0.6 : zero ? 0 : v / 4
    const hi = signed ? v + 0.6 : zero ? 1 : 4 * v
    axes.push({ key, name, domain, lo: +lo.toPrecision(5), hi: +hi.toPrecision(5), log: !(signed || zero) })
  }
  if (basin) {
    net.genes.forEach((g, i) => {
      const extent = net.kind === 'hill' ? (g.basal + g.rate) / (g.decay || 1) : 1
      axes.push({
        key: 'initial:' + i,
        name: g.name + ' (0)',
        domain: 'nonnegative',
        lo: 0,
        hi: +Math.max(g.initial, extent, 1).toPrecision(5),
        log: false,
      })
    })
  } else if (net.kind === 'hill') {
    for (const field of ['rate', 'decay', 'basal'] as const) {
      net.genes.forEach((g, i) =>
        add(
          field + ':' + i,
          g.name + ' · ' + { rate: 'production', decay: 'decay', basal: 'basal' }[field],
          g[field],
          'nonnegative'
        )
      )
    }
    const name = (id: string) => net.genes.find((g) => g.id === id)?.name ?? 'S'
    net.edges.forEach((edge, i) => {
      const label = name(edge.from) + (edge.sign === 1 ? ' → ' : ' ⊣ ') + name(edge.to)
      add('k:' + i, label + ' · K', edge.k)
      add('n:' + i, label + ' · n', edge.n)
    })
  } else {
    for (const [key, v] of Object.entries(net.params)) add('param:' + key, key, v, 'signed')
  }
  if (!basin && hasInput(e)) add('signal', 'Signal S', e.signal.level, 'nonnegative')
  return axes
}

export function configure(base: Experiment, mode: Mode): Study {
  const axes = axesFor(base, mode === 'basin')
    .filter((a) => mode !== 'tree' || a.key !== 'signal')
    .slice(0, 2)
  const ac = base.net.kind !== 'hill'
  const example = ac ? zoo.find((entry) => base.net.name.endsWith('· ' + entry.id)) : undefined
  const signal = { lo: example?.min ?? 0.01, hi: example?.max ?? Math.max(10, base.signal.level), log: true }
  const n = { map: ac ? 7 : 11, sample: 32, sweep: 31, tree: 8, basin: 15 }[mode]
  return {
    base,
    mode,
    axes,
    n,
    screen: false,
    starts: mode === 'sample' ? 4 : mode === 'map' ? 3 : 1,
    design: 'lhs',
    signal,
    levels: 11,
    peers: [],
  }
}

export function validate(study: Study) {
  const { base, mode, axes, n, starts, levels, signal } = study
  if (!base.net.genes.length) throw new Error('Add a gene in the simulator first.')
  if (base.settings.duration / base.settings.dt > 100000)
    throw new Error('Choose fewer than 100,001 samples per trace.')
  if (!(base.signal.level >= 0 && Number.isFinite(base.signal.level)))
    throw new Error('Set a non-negative signal.')
  if (!(base.settings.duration > 0 && Number.isFinite(base.settings.duration)))
    throw new Error('Set a positive duration.')
  if (!Number.isInteger(base.seed) || base.seed < 0 || base.seed > 4294967295)
    throw new Error('Use a 32-bit unsigned integer seed.')
  if (!Number.isInteger(n) || n < 2 || n > limit(mode))
    throw new Error('Choose between 2 and ' + limit(mode) + ' samples.')
  if (!Number.isInteger(starts) || starts < 1 || starts > 24) throw new Error('Choose 1 to 24 starts.')
  if (mode === 'tree' && study.peers.some((e) => !compatible(e, base)))
    throw new Error('Check the gene names, order and model family for each circuit.')
  if (study.screen && (mode !== 'sample' || axes.some((a) => a.key === 'signal')))
    throw new Error('Remove the input from the sample axes before screening signal direction.')
  if (mode === 'sweep' || mode === 'tree' || study.screen) {
    if (!hasInput(base))
      throw new Error('Connect the external signal S to a gene in the simulator to sweep the input.')
    if (!Number.isInteger(levels) || levels < 2 || levels > 101)
      throw new Error('Choose 2 to 101 signal levels.')
    if (signal.lo < 0) throw new Error('Signal levels must be non-negative.')
    grid(signal.lo, signal.hi, levels, signal.log)
  }
  if (mode === 'sweep') return
  if (!axes.length || new Set(axes.map((a) => a.key)).size !== axes.length)
    throw new Error('Choose distinct parameters.')
  axes.forEach((a) => {
    if (a.domain === 'signed' && (10 ** a.lo === 0 || !Number.isFinite(10 ** a.hi)))
      throw new Error('Use finite, representable biochemical parameters.')
    if (a.domain === 'positive' && a.lo <= 0) throw new Error(a.name + ' must be positive.')
    if (a.domain === 'nonnegative' && a.lo < 0) throw new Error(a.name + ' cannot be negative.')
    grid(a.lo, a.hi, 2, a.log)
  })
}

export function varied(base: Experiment, axes: Axis[], values: number[]) {
  const e = structuredClone(base)
  e.signal.type = 'constant'
  values.forEach((v, j) => {
    const [field, key] = axes[j].key.split(':')
    if (field === 'signal') e.signal.level = v
    else if (field === 'param') e.net.params[key] = v
    else if (field === 'k' || field === 'n') e.net.edges[+key][field] = v
    else if (field === 'rate' || field === 'basal' || field === 'initial' || field === 'decay')
      e.net.genes[+key][field] = v
    else throw new Error('Unknown parameter ' + field)
  })
  if (e.net.kind !== 'hill') {
    e.net.genes[1].decay = 10 ** e.net.params.log_delta_Y_tilde
    e.net.genes[2].decay = 10 ** e.net.params.log_delta_Z_tilde
    for (const edge of e.net.edges)
      edge.k = 10 ** e.net.params['log_K_' + edge.to.toUpperCase() + '_' + edge.from.toUpperCase()]
  }
  return e
}

export function restore(study: Study, p: RecordPoint, k = 0) {
  const e =
    p.peer === undefined ? varied(study.base, study.axes, p.values) : structuredClone(study.peers[p.peer])
  const point = p.runs[k]
  e.settings = { ...study.base.settings }
  e.signal = { ...study.base.signal, level: point.signal, type: 'constant' }
  e.net.genes.forEach((g, j) => {
    g.initial = point.initial[j]
  })
  return e
}

export const limit = (mode: Mode) => ({ tree: 32, sample: 512, map: 40, basin: 40, sweep: 401 })[mode]
export const count = (s: Study) =>
  s.mode === 'sweep'
    ? s.n * 2
    : s.mode === 'tree'
      ? s.n + s.peers.length
      : s.mode === 'sample'
        ? s.n
        : s.n ** s.axes.length

export function coordinates(s: Study) {
  if (s.mode === 'tree' || s.mode === 'sample')
    return sample(s.n, s.axes.length, s.base.seed, s.design).map((row) =>
      row.map((u, i) => {
        const a = s.axes[i]
        return interpolate(a.lo, a.hi, u, a.log)
      })
    )
  const [xs, ys] = s.axes.map((a) => grid(a.lo, a.hi, s.n, a.log))
  return ys ? ys.flatMap((y) => xs.map((x) => [x, y])) : xs.map((x) => [x])
}

function stateKey(p: SweepPoint) {
  if (p.label === 'unresolved') return null
  if (p.label === 'oscillatory')
    return { cycle: true, features: [...(p.cycleMean ?? p.mean), ...p.amplitude, p.period ?? 0] }
  if (p.stability !== 'stable') return null
  return { cycle: false, features: p.final }
}
export function cluster(runs: SweepPoint[], centers: NonNullable<ReturnType<typeof stateKey>>[] = []) {
  const ids = runs.map((p) => {
    const key = stateKey(p)
    if (!key) return -1
    const id = centers.findIndex(
      (c) =>
        c.cycle === key.cycle &&
        c.features.every(
          (x, i) =>
            Math.abs(x - key.features[i]) <=
            1e-6 + (c.cycle ? 0.05 : 1e-4) * Math.max(Math.abs(x), Math.abs(key.features[i]))
        )
    )
    return id === -1 ? centers.push(key) - 1 : id
  })
  const stable = centers.filter((c) => !c.cycle).length
  const oscillatory = centers.length - stable
  const label =
    oscillatory && stable
      ? 'coexisting'
      : stable > 1
        ? 'multistable'
        : oscillatory
          ? 'oscillatory'
          : !stable
            ? 'unresolved'
            : runs.some((p) => p.label === 'damped')
              ? 'damped'
              : 'equilibrium'
  return { label, ids, observed: centers.length, centers }
}

export function direction(points: SweepPoint[]): Direction {
  if (!points.length || points.length % 2) throw new Error('Supply complete up and down sweeps.')
  const result: Direction = { status: 'uncertain', resolved: 0 }
  for (let i = 0; i < points.length / 2; i++) {
    const up = points[i],
      down = points[points.length - 1 - i]
    if (up.reverse || !down.reverse || up.signal !== down.signal)
      throw new Error('Sweep levels do not match.')
    const a = stateKey(up),
      b = stateKey(down)
    if (!a || !b || (a.cycle && b.cycle)) continue
    result.resolved++
    if (!result.pair && (a.cycle !== b.cycle || cluster([up, down]).observed > 1)) result.pair = [up, down]
  }
  if (result.pair) result.status = 'candidate'
  else if (result.resolved === points.length / 2) result.status = 'matched'
  return result
}

export function* explore(study: Study): Generator<RecordPoint, Tree | undefined> {
  validate(study)
  const { base, mode, n, signal, levels, starts, axes } = study
  if (mode === 'sweep') {
    for (const p of sweep(base, grid(signal.lo, signal.hi, n, signal.log), true, true)) {
      yield { values: [], runs: [p], label: p.label, observed: stateKey(p) ? 1 : 0 }
    }
    return
  }
  const coords = coordinates(study)
  if (mode === 'tree') {
    const profiles: number[][] = []
    const protocol = grid(signal.lo, signal.hi, levels, signal.log)
    for (let i = 0; i < count(study); i++) {
      const peer = i >= n ? i - n : undefined
      const e = peer === undefined ? varied(base, axes, coords[i]) : study.peers[peer]
      const runs = [...sweep({ ...e, settings: base.settings }, protocol, false)]
      profiles.push(runs.flatMap((p) => [...p.mean, ...p.amplitude]))
      yield { peer, values: coords[i] ?? [], runs, observed: 0, label: 'profile' }
    }
    return similarity(profiles)
  }
  const rand = generator(base.seed ^ 0x9e3779b9)
  const units = Array.from({ length: starts - 1 }, () => base.net.genes.map(() => rand()))
  const known: NonNullable<ReturnType<typeof stateKey>>[] = []
  for (const values of coords) {
    const e = varied(base, axes, values)
    const initial = e.net.genes.map((g) => g.initial)
    const runs: SweepPoint[] = []
    const errors = new Set<string>()
    for (const x0 of [
      initial,
      ...units.map((row) =>
        e.net.genes.map(
          (g, i) =>
            row[i] * Math.max(g.initial, e.net.kind === 'hill' ? (g.basal + g.rate) / (g.decay || 1) : 1, 1)
        )
      ),
    ]) {
      try {
        runs.push(measure(e, x0))
      } catch (err) {
        errors.add(String(err))
      }
    }
    let { label, observed } = cluster(runs)
    if (mode === 'basin' && observed) {
      const id = cluster(runs, known).ids[0]
      label = (runs[0].label === 'oscillatory' ? 'Cycle ' : 'State ') + (id + 1)
    }
    let check: Direction | undefined
    if (study.screen) {
      try {
        check = direction([...sweep(e, grid(signal.lo, signal.hi, levels, signal.log))])
      } catch (err) {
        errors.add(String(err))
        check = { status: 'uncertain', resolved: 0 }
      }
    }
    yield {
      values,
      runs,
      label,
      observed,
      direction: check,
      error: errors.size ? [...errors].join(' ') : undefined,
    }
  }
}
