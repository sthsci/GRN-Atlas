import { describe, expect, it } from 'vitest'
import { acdc, acdcRhs, acdcTex, reference, zoo } from '../src/acdc'
import sciPy from '../src/acdc/short.json'
import { integrate } from '../src/numerical/rk45'

const protocol = (level: number) => ({
  type: 'constant' as const,
  level,
  start: 0,
  period: 1,
  width: 1,
  points: [],
})
const solver = { duration: 4, dt: 0.05, maxStep: 0.25, rtol: 1e-9, atol: 1e-12 }

describe('AC–DC promoter occupancy', () => {
  it('retains every distinct notebook example and its own valid signal interval', () => {
    expect(zoo).toHaveLength(29)
    expect(new Set(zoo.map((x) => x.barcode)).size).toBe(29)
    expect(zoo.find((x) => x.id === 'HHNoEntry')?.barcode).toBe('HH ↔ ∅')
    for (const { min, max, params } of zoo) {
      expect(min).toBeGreaterThan(0)
      expect(max).toBeGreaterThan(min)
      expect(Object.keys(params)).toHaveLength(11)
      expect(Object.values(params).every(Number.isFinite)).toBe(true)
    }
  })

  it('induction of Y is exclusive to the two-inducer variant', () => {
    for (const dual of [false, true]) {
      const net = acdc(undefined, dual)
      const f = acdcRhs(net)
      const x = [0, 0, 0]
      expect(f(x, 1)[1] > f(x, 0)[1]).toBe(dual)
      expect(acdcTex(net)[1].includes('K_{YS}')).toBe(dual)
      expect(net.edges.some((e) => e.from === 'S' && e.to === 'y')).toBe(dual)
    }
  })

  it('matches SciPy LSODA at t = 4 for all 29 barcodes and the dual circuit', () => {
    expect(Object.keys(sciPy)).toHaveLength(30)
    for (const [id, { s, final }] of Object.entries(sciPy)) {
      const f = acdcRhs(acdc(id, id === 'dual'))
      const trace = integrate(f, [0, 0, 0], protocol(s), solver)
      const state = trace.values.at(-1)!
      final.forEach((value, i) => {
        expect(Math.abs(state[i] - value), id + ' component ' + i).toBeLessThan(2e-9 + 1e-6 * value)
      })
    }
  })

  it.each([
    { id: 'HHHH', up: 0.003362, down: 0.003362, duration: 200 },
    { id: 'HHNoEntry', up: 0.007011, down: 0, duration: 300 },
  ])('recovers the reference amplitudes for $id in both directions', ({ id, up, down, duration }) => {
    const f = acdcRhs(acdc(id))
    const rows = reference[id]
    expect(rows).toHaveLength(361)
    const target = rows.findIndex((row) => row.s === 0.1)
    for (const direction of ['up', 'down'] as const) {
      const expected = direction === 'up' ? up : down
      const previous = rows[target + (direction === 'up' ? -1 : 1)][direction]
      const trace = integrate(f, previous, protocol(0.1), { ...solver, duration, dt: 0.01 })
      const tail = trace.values.slice(Math.floor(trace.values.length / 2)).map((x) => x[0])
      const amplitude = Math.max(...tail) - Math.min(...tail)
      expect(Math.abs(amplitude - expected)).toBeLessThan(1e-6)
      expect(Math.abs(amplitude - rows[target][`${direction}Amplitude`])).toBeLessThan(1e-6)
    }
  })
})

it('reproduces both reversal experiments with independent RK45 sweeps from zero', () => {
  for (const id of ['HHHH', 'HHNoEntry']) {
    const rhs = acdcRhs(acdc(id))
    const rows = reference[id]
    const duration = id === 'HHHH' ? 200 : 300
    let state = [0, 0, 0]
    for (const down of [false, true]) {
      for (const row of down ? [...rows].reverse() : rows) {
        const check = row.s === 0.1
        const trace = integrate(rhs, state, protocol(row.s), {
          duration,
          dt: check ? 0.01 : 0.5,
          maxStep: 1,
          rtol: 1e-8,
          atol: 1e-11,
        })
        state = trace.values.at(-1)!
        if (check) {
          const xs = trace.values.slice(Math.floor(trace.values.length / 2)).map((v) => v[0])
          const amplitude = Math.max(...xs) - Math.min(...xs)
          const referenceValue = down ? row.downAmplitude : row.upAmplitude
          expect(Math.abs(amplitude - referenceValue)).toBeLessThan(1e-6)
        }
      }
    }
  }
}, 90000)
