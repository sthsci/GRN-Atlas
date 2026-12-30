import type { Network, Experiment, Trace, Features, Equilibrium } from './types'
import { acdcRhs, acdcTex } from './acdc'
import { integrate } from './numerical/rk45'
import { root, examine } from './numerical/stability'
import { characterise } from './numerical/features'

export { input } from './numerical/rk45'
export { jacobian, eigenvalues } from './numerical/stability'

function incoming(net: Network) {
  if (!['and', 'or', 'mean'].includes(net.logic)) throw new Error('Unknown regulatory logic')
  const index = new Map(net.genes.map((g, i) => [g.id, i]))
  if (index.has('S') || index.size !== net.genes.length)
    throw new Error('Gene IDs must be unique. S denotes the signal.')
  for (const g of net.genes) {
    if (![g.basal, g.rate, g.decay].every((x) => Number.isFinite(x) && x >= 0)) {
      throw new Error('Expression and decay rates must be finite and non-negative')
    }
  }
  const terms = net.genes.map(() => [] as { source: number; k: number; n: number; sign: number }[])
  for (const { from, to, k, n, sign } of net.edges) {
    const target = index.get(to),
      source = from === 'S' ? -1 : index.get(from)
    if (target === undefined || source === undefined) throw new Error('Unknown interaction endpoint')
    if ((sign !== 1 && sign !== -1) || ![k, n].every((x) => Number.isFinite(x) && x > 0)) {
      throw new Error('Check interaction signs, thresholds and Hill coefficients')
    }
    terms[target].push({ source, k, n, sign })
  }
  return terms
}

export function rhs(net: Network) {
  if (net.kind === 'acdc' || net.kind === 'dual') {
    if (net.genes.length !== 3) throw new Error('AC–DC requires exactly three genes')
    return acdcRhs(net)
  }
  if (net.kind !== 'hill') throw new Error('Unknown model')
  const terms = incoming(net)
  return (x: number[], s: number) =>
    net.genes.map((g, i) => {
      const edges = terms[i]
      let value = net.logic === 'and' ? 1 : 0
      for (const { source, k, n, sign } of edges) {
        const z = source < 0 ? s : x[source]
        const power = z <= k ? (z / k) ** n : (k / z) ** n
        const gate = (z <= k === (sign === 1) ? power : 1) / (1 + power)
        if (net.logic === 'mean') value += gate
        else if (net.logic === 'or') value += (1 - value) * gate
        else value *= gate
      }
      if (edges.length === 0) value = 1
      else if (net.logic === 'mean') value /= edges.length
      return g.basal + g.rate * value - g.decay * x[i]
    })
}

const numberTex = (x: number) => String(x).replace(/e\+?(-?\d+)$/, '\\times 10^{$1}')

export function equations(net: Network): string[] {
  if (net.kind !== 'hill') return acdcTex(net)
  const names = net.genes.map((g, i) => {
    const name = g.name.replace(/[^a-zA-Z0-9_]/g, '').replaceAll('_', '\\_')
    return !name ? 'x_{' + (i + 1) + '}' : name.length === 1 ? name : '\\mathrm{' + name + '}'
  })
  return incoming(net).map((edges, i) => {
    const { basal, rate, decay } = net.genes[i]
    const gates = edges.map(({ source, sign, k, n }) => {
      const v = source < 0 ? 'S' : names[source]
      const power = (base: string) => {
        if (n === 1 || base === '1') return base
        return (base.includes('times') ? '(' + base + ')' : base) + '^{' + numberTex(n) + '}'
      }
      const threshold = power(numberTex(k))
      return '\\frac{' + (sign === 1 ? power(v) : threshold) + '}{' + threshold + '+' + power(v) + '}'
    })
    let control = gates.join('\\,')
    if (gates.length > 1 && net.logic === 'or')
      control = '[1-' + gates.map((g) => '(1-' + g + ')').join('') + ']'
    if (gates.length > 1 && net.logic === 'mean')
      control = '\\frac{' + gates.join('+') + '}{' + gates.length + '}'
    const unit = '\\frac{1}'
    const production =
      gates.length === 1 && control.startsWith(unit)
        ? '\\frac{' + numberTex(rate) + '}' + control.slice(unit.length)
        : (rate === 1 && control ? '' : numberTex(rate)) + control
    const prod = (basal ? numberTex(basal) + '+' : '') + production
    return '\\dot{' + names[i] + '}=' + prod + '-' + (decay === 1 ? '' : numberTex(decay)) + names[i]
  })
}

export function simulate(e: Experiment, initial = e.net.genes.map((g) => g.initial)): Trace {
  if (initial.length !== e.net.genes.length) throw new Error('Specify one initial value per gene')
  if (!initial.length) return { t: [], values: [], signal: [], steps: 0, rejected: 0 }
  return integrate(rhs(e.net), initial, e.signal, e.settings)
}

export function equilibria(net: Network, level: number, seeds: number[][]): Equilibrium[] {
  if (!net.genes.length) return []
  const f = rhs(net)
  const field = (x: number[]) => f(x, level)
  const found: Equilibrium[] = []
  for (const seed of seeds) {
    if (seed.length !== net.genes.length || seed.some((v) => v < 0 || !Number.isFinite(v))) continue
    const x = root(field, seed)
    if (!x || found.some((eq) => eq.x.every((v, i) => Math.abs(v - x[i]) <= 1e-9 + 1e-7 * Math.abs(v))))
      continue
    found.push(examine(field, x))
  }
  return found
}

export function classify(e: Experiment, trace: Trace): Features {
  const f = rhs(e.net)
  return characterise(e, trace, (x) => f(x, trace.signal.at(-1) ?? 0))
}
