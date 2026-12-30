import type { Experiment, Network, Edge, Gene } from './types'
import { acdc } from './acdc'

export const clamp = (x: number, l: number, h: number) => Math.min(h, Math.max(l, x))
export const fmt = (x: number, d = 3) => (Number.isFinite(x) ? Number(x.toPrecision(d)).toString() : '—')
export const colour = (i: number) =>
  ['var(--blue)', 'var(--red)', 'var(--teal)', 'var(--ochre)', '#925893', '#77832e', '#547593'][i] ??
  `hsl(${(i * 137.5) % 360} 60% 43%)`
export function gene(id: string, name: string, x: number, y: number, initial = 0.1): Gene {
  return { id, name, x, y, initial, rate: 10, basal: 0, decay: 1 }
}
export function link(from: string, to: string, sign: 1 | -1 = -1, n = 2): Edge {
  return { from, to, sign, k: 1, n }
}
export const presets = [
  [
    'Repressilator',
    'Three genes repress one another in a ring. Reduce the Hill coefficients and watch the oscillations decay.',
    '10.1038/35002125',
    'Sustained oscillation',
  ],
  [
    'Toggle switch',
    'Mutual repression gives two stable states. Swap the initial levels to select the other state.',
    '10.1038/35002131',
    'Two stable states',
  ],
  [
    'Constitutive expression',
    'A constant source balances decay. Double the degradation rate and compare the plateau.',
    '10.1016/s0022-2836(02)00994-4',
    'One steady state',
  ],
  [
    'Positive autoregulation',
    'A gene activates itself. Raise the starting level above the unstable threshold to switch it on.',
    '10.1093/emboj/20.10.2528',
    'Two stable states',
  ],
  [
    'Negative autoregulation',
    'Self-repression limits expression. Increase the threshold to raise the steady state.',
    '10.1038/35014651',
    'One steady state',
  ],
  [
    'Mutual activation',
    'Each gene promotes the other. Increase both starting levels to reach the high state.',
    '10.1016/s0955-0674(02)00314-9',
    'Two stable states',
  ],
  [
    'Coherent feed-forward loop',
    'Two activating paths delay induction. Shorten the pulse to test the effect of the indirect path.',
    '10.1073/pnas.2133841100',
    'Delayed response',
  ],
  [
    'Incoherent feed-forward loop',
    'A direct input and a delayed repressor generate a pulse. Slow down the repressor to widen the pulse.',
    '10.1073/pnas.2133841100',
    'Transient pulse',
  ],
  [
    'AC–DC · HHHH',
    'A thermodynamic promoter model with a single inducer. Sweep the signal in both directions.',
    '10.1016/j.cels.2026.101715',
    'Sustained oscillation',
  ],
  [
    'AC–DC · Two inducers',
    'The same input acts at both X and Y promoters. Compare their binding parameters.',
    '10.1016/j.cels.2026.101715',
    'Sustained oscillation',
  ],
  [
    'Blank network',
    'Build a circuit by adding genes and connecting their regulators.',
    '',
    'Empty',
  ],
] as const
export function experiment(net: Network): Experiment {
  const published = net.kind !== 'hill'
  return {
    net,
    signal: {
      type: 'constant',
      level: net.kind === 'dual' ? 100 : published ? 0.1 : 2,
      start: 5,
      width: 15,
      period: 25,
      points: [
        [0, 0],
        [5, 1],
        [20, 0],
      ],
    },
    settings: {
      duration: published ? 200 : 60,
      dt: 0.05,
      maxStep: 0.25,
      atol: published ? 1e-11 : 1e-9,
      rtol: published ? 1e-8 : 1e-6,
    },
    seed: 42,
  }
}
export function preset(i = 0): Experiment {
  if (i === 8 || i === 9) return experiment(acdc('HHHH', i === 9))
  const x = gene('x', 'X', 150, 51, 2),
    y = gene('y', 'Y', 242, 208, 0.2),
    z = gene('z', 'Z', 58, 208, 0.1)
  const net: Network = {
    name: presets[i][0],
    kind: 'hill',
    logic: 'and',
    genes: [x, y, z],
    edges: [],
    params: {},
  }
  const e = experiment(net)
  if (i === 0) {
    net.edges = [link('x', 'y', -1, 3), link('y', 'z', -1, 3), link('z', 'x', -1, 3)]
    e.settings.duration = 45
  } else if (i === 1 || i === 5) {
    net.genes = [x, y]
    x.x = 70
    y.x = 230
    x.y = y.y = 130
    const sign = i === 1 ? -1 : 1
    if (i === 5) x.initial = y.initial = 0.05
    net.edges = [link('x', 'y', sign), link('y', 'x', sign)]
  } else if (i < 5) {
    x.x = 150
    x.y = 138
    x.initial = i === 3 ? 0.05 : 0
    net.genes = [x]
    if (i !== 2) net.edges = [link('x', 'x', i === 3 ? 1 : -1)]
  } else if (i <= 7) {
    x.x = 150
    x.y = 106
    y.x = 57
    z.x = 243
    x.initial = y.initial = z.initial = 0
    y.decay = 0.4
    y.rate = 1
    net.edges = [link('S', 'x', 1), link('x', 'y', 1), link('x', 'z', 1), link('y', 'z', i === 6 ? 1 : -1)]
    e.signal.type = 'pulse'
  } else net.genes = []
  return e
}
export function layout(net: Network) {
  const withSignal = net.edges.some((e) => e.from === 'S')
  const n = net.genes.length
  net.genes.forEach((g, i) => {
    const a = (2 * Math.PI * i) / n - (n === 2 ? Math.PI : Math.PI / 2)
    g.x = n === 1 ? 150 : 150 + 96 * Math.cos(a)
    g.y = (withSignal ? 157 : 130) + (n === 1 ? 0 : withSignal ? 56 : 80) * Math.sin(a)
  })
}
export const edgeName = (net: Network, e: Edge) => {
  const name = (id: string) => net.genes.find((g) => g.id === id)?.name ?? 'S'
  return name(e.from) + (e.sign === 1 ? ' → ' : ' ⊣ ') + name(e.to)
}
export function initialStates(e: Experiment, count: number) {
  let seed = e.seed >>> 0
  return Array.from({ length: count }, (_, j) =>
    e.net.genes.map((g) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return j === 0
        ? g.initial
        : (seed / 2 ** 32) * (e.net.kind === 'hill' ? (g.rate + g.basal) / Math.max(0.01, g.decay) : 1)
    })
  )
}
