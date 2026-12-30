export interface Gene {
  id: string
  name: string
  x: number
  y: number
  basal: number
  rate: number
  decay: number
  initial: number
}
export interface Edge {
  from: string
  to: string
  sign: 1 | -1
  k: number
  n: number
}
export interface Network {
  name: string
  genes: Gene[]
  edges: Edge[]
  logic: 'and' | 'or' | 'mean'
  kind: 'hill' | 'acdc' | 'dual'
  params: Record<string, number>
  inputs?: string[]
  pythonOnly?: boolean
  reactionModel?: boolean
}
export interface Protocol {
  type: 'constant' | 'step' | 'pulse' | 'periodic' | 'increasing' | 'decreasing' | 'piecewise'
  level: number
  start: number
  width: number
  period: number
  points: [number, number][]
}
export interface Settings {
  duration: number
  dt: number
  maxStep: number
  atol: number
  rtol: number
}
export interface Experiment {
  net: Network
  signal: Protocol
  settings: Settings
  seed: number
}
export interface Trace {
  t: number[]
  values: number[][]
  signal: number[]
  steps: number
  rejected: number
}
export interface Features {
  label: 'equilibrium' | 'oscillatory' | 'damped' | 'unresolved'
  mean: number[]
  cycleMean?: number[]
  variance: number[]
  min: number[]
  max: number[]
  amplitude: number[]
  period: number | null
  settling: number | null
  residual: number
  stability: 'stable' | 'unstable' | 'saddle' | 'uncertain'
  note: string
}
export interface Equilibrium {
  x: number[]
  stability: Features['stability']
  eigenvalues: { re: number; im: number }[]
}
