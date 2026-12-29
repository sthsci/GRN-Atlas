import type { Network } from './types'
import data from './acdc/parameters.json'
import sweeps from './acdc/reference.json'

interface ZooEntry {
  id: string
  barcode: string
  min: number
  max: number
  params: Record<string, number>
}

export interface ReferenceLevel {
  s: number
  up: number[]
  down: number[]
  upAmplitude: number
  downAmplitude: number
  upSettling?: boolean
  downSettling?: boolean
}

export const reference: Record<string, ReferenceLevel[]> = sweeps

export const zoo: ZooEntry[] = data.examples.map(({ id, start, stop, params }) => ({
  id,
  barcode: id.replace(/NoEntry/g, '∅').replace(/^(∅|..)/, '$1 ↔ '),
  min: 10 ** start,
  max: 10 ** stop,
  params,
}))

export function acdc(id = 'HHHH', two = false): Network {
  const entry = zoo.find((e) => e.id === id)
  if (!entry && !two) throw new Error('Unknown AC–DC example')
  const params: Record<string, number> = { ...(two ? data.dual : entry!.params) }
  const node = (id: string, x: number, y: number, decay: number) => ({
    id,
    name: id.toUpperCase(),
    x,
    y,
    initial: 0,
    basal: 0,
    rate: 1,
    decay,
  })
  const link = (from: string, to: string) => ({
    from,
    to,
    sign: from === 'S' ? (1 as const) : (-1 as const),
    k: 10 ** params['log_K_' + to.toUpperCase() + '_' + from.toUpperCase()],
    n: from === 'S' ? 1 : 3,
  })
  return {
    name: 'AC–DC · ' + (two ? 'Two inducers' : id),
    kind: two ? 'dual' : 'acdc',
    logic: 'and',
    genes: [
      node('x', 150, 106, 1),
      node('y', 65, 211, 10 ** params.log_delta_Y_tilde),
      node('z', 235, 211, 10 ** params.log_delta_Z_tilde),
    ],
    edges: [
      link('S', 'x'),
      ...(two ? [link('S', 'y')] : []),
      link('x', 'y'),
      link('y', 'z'),
      link('z', 'x'),
      link('x', 'z'),
    ],
    params,
  }
}

export function acdcRhs(net: Network) {
  const p = (key: string) => {
    const value = 10 ** net.params['log_' + key]
    if (!Number.isFinite(value) || value <= 0) throw new Error('Invalid AC–DC parameter ' + key)
    return value
  }
  const dy = p('delta_Y_tilde'),
    dz = p('delta_Z_tilde')
  const xp = p('K_X_P'),
    yp = p('K_Y_P'),
    zp = p('K_Z_P')
  const xz = p('K_X_Z'),
    yx = p('K_Y_X'),
    zx = p('K_Z_X'),
    zy = p('K_Z_Y')
  const xs = p('K_X_S'),
    cx = p('c_X_PS')
  const ys = net.kind === 'dual' ? p('K_Y_S') : 0
  const cy = net.kind === 'dual' ? p('c_Y_PS') : 0
  return ([x, y, z]: number[], s: number) => {
    const wx = (xp * (1 + cx * xs * s)) / (1 + xs * s)
    const wy = (yp * (1 + cy * ys * s)) / (1 + ys * s)
    return [
      wx / (wx + (1 + xz * z) ** 3) - x,
      wy / (wy + (1 + yx * x) ** 3) - dy * y,
      zp / (zp + ((1 + zx * x) * (1 + zy * y)) ** 3) - dz * z,
    ]
  }
}

export function acdcTex(net: Network): string[] {
  const eq = (gene: string, inactive: string, induced: boolean, decay: string) => {
    const signal = 'K_{' + gene + 'S}S'
    const active = 'K_{' + gene + 'P}' + (induced ? '(1+c_{' + gene + 'PS}' + signal + ')' : '')
    const other = (induced ? '(1+' + signal + ')' : '') + inactive
    return '\\dot{' + gene + '}=\\frac{' + active + '}{' + active + '+' + other + '}-' + decay + gene
  }
  return [
    eq('X', '(1+K_{XZ}Z)^3', true, ''),
    eq('Y', '(1+K_{YX}X)^3', net.kind === 'dual', '\\tilde{\\delta}_Y '),
    eq('Z', '(1+K_{ZX}X)^3(1+K_{ZY}Y)^3', false, '\\tilde{\\delta}_Z '),
  ]
}
