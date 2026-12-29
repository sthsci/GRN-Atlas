import { classify, eigenvalues, simulate } from '../../src/engine'
import { preset } from '../../src/presets'

function run(id: number, duration: number, n?: number, initial?: number[], tolerance = 1e-7) {
  const e = preset(id)
  Object.assign(e.settings, { duration, dt: 0.125, rtol: tolerance, atol: tolerance / 100 })
  if (n) e.net.edges.forEach(edge => { edge.n = n })
  const trace = simulate(e, initial)
  const features = classify(e, trace)
  return { t: trace.t, values: trace.values, label: features.label, period: features.period }
}

const matrices = [3, 5, 8, 16].map(n => Array.from({ length: n }, (_, i) =>
  Array.from({ length: n }, (_, j) => Math.sin(i * j * 5 + j * 8 + i) - (i === j ? 1 : 0))))

export const samples = {
  oscillatory: run(0, 60, 3),
  refined: run(0, 60, 3, undefined, 1e-10),
  longer: run(0, 180, 3),
  damped: run(0, 120, 2),
  left: run(1, 60, 2, [0, 10]),
  right: run(1, 60, 2, [10, 0]),
  constitutive: run(2, 30),
  spectra: matrices.map(a => ({ a, spectrum: eigenvalues(a) })),
}
