import type { Edge, Experiment, Features, Network } from '../types'
import { simulate, classify } from '../engine'
import { edgeName, initialStates } from '../presets'
import { cluster } from '../explore/study'
import { generator, grid } from '../explore/math'
import { measure, sweep, type SweepPoint } from '../explore/sweep'

export type Edit = { kind: 'Remove' | 'Flip' | 'Add'; edge: Edge }
export type Pair = [Experiment, Experiment]
export type Job =
  | { mode: 'pair'; pair: Pair }
  | { mode: 'edits'; original: Experiment; edits: Edit[] }
  | { mode: 'sweep'; pair: Pair; lo: number; hi: number; n: number }
  | { mode: 'robust'; pair: Pair; trials: number }

export function neighbours(net: Network): Edit[] {
  if (net.kind !== 'hill') return []
  const edits: Edit[] = []
  for (const edge of net.edges) edits.push({ kind: 'Remove', edge }, { kind: 'Flip', edge })
  const used = new Set(net.edges.map((e) => e.from + ':' + e.to))
  for (const from of net.genes.map((g) => g.id).concat('S')) {
    for (const { id: to } of net.genes) {
      if (used.has(from + ':' + to)) continue
      for (const sign of [1, -1] as const) edits.push({ kind: 'Add', edge: { from, to, sign, k: 1, n: 2 } })
    }
  }
  return edits
}

export function edited(base: Experiment, { kind, edge }: Edit): Experiment {
  const copy = structuredClone(base)
  const { edges } = copy.net
  const i = edges.findIndex((e) => e.from === edge.from && e.to === edge.to)
  if (kind === 'Add') edges.push({ ...edge })
  else if (kind === 'Remove') edges.splice(i, 1)
  else edges[i].sign = edge.sign > 0 ? -1 : 1
  copy.net.name = (base.net.name + ' · ' + kind + ' ' + edgeName(base.net, edge)).slice(0, 80)
  return copy
}

export function traceSummary(e: Experiment, starts: number[][]) {
  const trace = simulate(e)
  const features = classify(e, trace)
  const first: SweepPoint = {
    ...features,
    final: trace.values.at(-1)!,
    initial: trace.values[0],
    signal: e.signal.level,
    steps: trace.steps,
    rejected: trace.rejected,
    reverse: false,
  }
  const runs = [first, ...starts.slice(1).map((x) => measure(e, x))]
  const { observed, label } = cluster(runs)
  const unresolved = runs.filter((r) => r.label === 'unresolved').length
  const stride = Math.ceil(trace.t.length / 1600)
  const series = trace.t.flatMap((t, i) =>
    i % stride === 0 || i === trace.t.length - 1 ? [[t, ...trace.values[i]]] : []
  )
  return { features, observed, label, unresolved, series, starts }
}

export function matchedStarts([a, b]: Pair, count = 6) {
  const left = initialStates(a, count)
  const right = initialStates({ ...b, seed: a.seed }, count)
  for (let j = 0; j < b.net.genes.length; j++) {
    const i = a.net.genes.findIndex((g) => g.name === b.net.genes[j].name)
    if (i >= 0) for (let k = 1; k < count; k++) right[k][j] = left[k][i]
  }
  return [left, right]
}

export function samplePair(pair: Pair, rand: () => number): Pair {
  const variations = new Map<string, number>()
  const scale = (key: string) => {
    if (!variations.has(key)) variations.set(key, 1.25 ** (2 * rand() - 1))
    return variations.get(key)!
  }
  const copies: Pair = [structuredClone(pair[0]), structuredClone(pair[1])]
  for (const { net } of copies) {
    if (net.kind === 'hill') {
      for (const g of net.genes) {
        g.rate *= scale(g.name + ':rate')
        g.decay *= scale(g.name + ':decay')
      }
    } else {
      for (const key of Object.keys(net.params)) {
        if (key.endsWith('_P') || key.startsWith('log_delta_')) net.params[key] += Math.log10(scale(key))
      }
    }
  }
  return copies
}

export type Summary = ReturnType<typeof traceSummary>
export type Checks = Array<{ before: Features['label']; after: Features['label'] }>
export type Result =
  | { mode: 'pair'; models: Summary[] }
  | { mode: 'edits'; results: Features[] }
  | { mode: 'robust'; results: Checks }
  | { mode: 'sweep'; results: SweepPoint[][] }

export function analyse(job: Job, progress: (i: number, n: number) => void): Result {
  if (job.mode === 'edits') {
    const results = job.edits.map((edit, i) => {
      const e = edited(job.original, edit)
      const features = classify(e, simulate(e))
      progress(i + 1, job.edits.length)
      return features
    })
    return { mode: job.mode, results }
  }
  const [a, b] = job.pair
  const pair: Pair = [a, { ...b, settings: a.settings }]
  if (!a.net.genes.length || !b.net.genes.length) throw Error('Add a gene to both networks first.')
  if (job.mode === 'pair') {
    const starts = matchedStarts(pair)
    return { mode: job.mode, models: pair.map((e, i) => traceSummary(e, starts[i])) }
  }
  if (job.mode === 'sweep') {
    if (job.n > 101) throw Error('Use up to 101 levels.')
    const levels = grid(job.lo, job.hi, job.n, true)
    let i = 0
    const results = pair.map((e) => {
      const rows = []
      for (const point of sweep(e, levels)) {
        rows.push(point)
        progress(++i, 4 * levels.length)
      }
      return rows
    })
    return { mode: job.mode, results }
  }
  if (!Number.isInteger(job.trials) || job.trials < 1 || job.trials > 256) throw Error('Use 1 to 256 pairs.')
  const rand = generator(a.seed)
  const results: Checks = []
  for (let i = 0; i < job.trials; i++) {
    const [before, after] = samplePair(pair, rand).map((e) => classify(e, simulate(e)).label)
    results.push({ before, after })
    progress(i + 1, job.trials)
  }
  return { mode: job.mode, results }
}

export function rms(a: number[], b: number[]) {
  if (!a.length || a.length !== b.length) throw Error('Select equal length response profiles.')
  return Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length)
}

export function profile(rows: SweepPoint[], gene: number) {
  const half = rows.length / 2
  const up = rows.slice(0, half).map((p) => p.mean[gene])
  const down = rows
    .slice(half)
    .reverse()
    .map((p) => p.mean[gene])
  return { gap: rms(up, down), values: rows.flatMap((p) => [p.mean[gene], p.amplitude[gene]]) }
}

export function differences([a, b]: Pair) {
  const fields = (e: Experiment) => {
    const values = new Map<string, string | number>()
    const { net, signal } = e
    values.set('Model', net.kind)
    const name = (id: string) => net.genes.find((g) => g.id === id)?.name ?? 'S'
    for (const g of net.genes) {
      values.set(g.name + ' initial', g.initial)
      if (net.kind === 'hill') {
        values.set(g.name + ' production', g.rate)
        values.set(g.name + ' basal', g.basal)
        values.set(g.name + ' decay', g.decay)
      }
    }
    if (net.kind === 'hill') {
      values.set('Regulation', net.logic)
      for (const e of net.edges) {
        const label = name(e.from) + ' to ' + name(e.to)
        values.set(label, (e.sign === 1 ? 'Activate' : 'Repress') + ' · K ' + e.k + ' · n ' + e.n)
      }
    } else {
      for (const [key, value] of Object.entries(net.params)) values.set(key, value)
    }
    if (net.kind !== 'hill' || net.edges.some((e) => e.from === 'S')) {
      values.set('Input', signal.type)
      if (signal.type === 'piecewise') values.set('Signal points', JSON.stringify(signal.points))
      else values.set('Signal level', signal.level)
      if (['step', 'pulse', 'periodic'].includes(signal.type)) values.set('Start time', signal.start)
      if (['pulse', 'periodic'].includes(signal.type)) values.set('Width', signal.width)
      if (signal.type === 'periodic') values.set('Period', signal.period)
    }
    return values
  }
  const left = fields(a),
    right = fields(b)
  return [...new Set([...left.keys(), ...right.keys()])].flatMap((key) =>
    left.get(key) === right.get(key) ? [] : [{ key, a: left.get(key) ?? '—', b: right.get(key) ?? '—' }]
  )
}
