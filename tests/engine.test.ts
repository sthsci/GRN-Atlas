import { describe, expect, it } from 'vitest'
import { renderToString } from 'katex'
import { classify, eigenvalues, equilibria, equations, input, jacobian, rhs, simulate } from '../src/engine'
import { preset } from '../src/presets'

function reporter() {
  const e = preset(2)
  e.net.genes[0].initial = 0
  e.net.genes[0].rate = 2
  e.net.genes[0].decay = 0
  e.net.edges = [{ from: 'S', to: 'x', sign: 1, k: 1, n: 1 }]
  Object.assign(e.settings, { dt: 1, duration: 3, maxStep: 2 })
  Object.assign(e.signal, { level: 1, start: 0.63, width: 0.04, period: 0.5 })
  return e
}

describe('Hill equations', () => {
  it('evaluates opposing activators and repressors under all three logics', () => {
    const e = reporter()
    e.net.edges.push({ from: 'x', to: 'x', sign: -1, k: 1, n: 1 })
    for (const logic of ['and', 'or', 'mean'] as const) {
      e.net.logic = logic
      expect(rhs(e.net)([3], 1)[0]).toBeCloseTo({ and: 0.25, or: 1.25, mean: 0.75 }[logic], 13)
      expect(equations(e.net)[0]).toContain('S')
    }
  })

  it('keeps unregulated production constant and avoids overflow for steep regulation', () => {
    const e = reporter()
    e.net.edges[0].n = 200
    expect(rhs(e.net)([0], 1e100)[0]).toBe(2)
    e.net.edges = []
    for (const logic of ['and', 'or', 'mean'] as const) {
      e.net.logic = logic
      expect(rhs(e.net)([0], 0)[0]).toBe(2)
    }
  })

  it('emits valid TeX for every preset and updates it after structural edits', () => {
    for (let i = 0; i < 11; i++) {
      const { net } = preset(i)
      const tex = equations(net)
      expect(tex).toHaveLength(net.genes.length)
      for (const formula of tex) expect(renderToString(formula)).toContain('katex')
    }
    const { net } = preset(1)
    const original = equations(net)
    net.edges[0].sign = 1
    expect(equations(net)).not.toEqual(original)
  })
})

describe('adaptive integration', () => {
  it('matches exponential decay and constitutive expression across all sampled times', () => {
    const e = preset(2)
    Object.assign(e.settings, { duration: 10, dt: 0.37, rtol: 1e-10, atol: 1e-12 })
    for (const rate of [0, 3]) {
      Object.assign(e.net.genes[0], { basal: 0, rate, decay: 0.7, initial: 5 })
      const trace = simulate(e)
      expect(trace.t.at(-1)).toBe(10)
      expect(trace.rejected).toBeGreaterThan(0)
      trace.t.forEach((t, i) => {
        const truth = rate / 0.7 + (5 - rate / 0.7) * Math.exp(-0.7 * t)
        expect(Math.abs(trace.values[i][0] - truth)).toBeLessThan(1e-9)
      })
    }
  })

  it('integrates off-grid switches and pulses narrower than one output interval', () => {
    const e = reporter()
    for (const type of ['step', 'pulse', 'periodic', 'piecewise'] as const) {
      e.signal.type = type
      e.signal.points = [
        [0.41, 1],
        [0.44, 0],
        [2, 1],
      ]
      const trace = simulate(e)
      expect(trace.values.at(-1)![0]).toBeCloseTo(
        { step: 2.37, pulse: 0.04, periodic: 0.2, piecewise: 1.03 }[type],
        12
      )
    }
    expect(input(e.signal, 0.44, 3)).toBe(0)
    expect(input(e.signal, 2, 3)).toBe(1)
    expect(classify(e, simulate(e)).label).toBe('unresolved')
  })

  it('uses stage-specific input on ramps', () => {
    const e = reporter()
    e.settings.atol = 1e-12
    e.settings.rtol = 1e-10
    for (const type of ['increasing', 'decreasing'] as const) {
      e.signal.type = type
      expect(simulate(e).values.at(-1)![0]).toBeCloseTo(6 * (1 - Math.log(2)), 8)
    }
  })

  it('fails explicitly on invalid data and prevents accidental oversized simulations', () => {
    const e = reporter()
    expect(() => simulate(e, [-1])).toThrow()
    expect(() => simulate(e, [])).toThrow()
    e.signal.type = 'periodic'
    e.signal.period = 0
    expect(() => simulate(e)).toThrow()
    e.signal.type = 'constant'
    e.net.genes[0].decay = Infinity
    expect(() => simulate(e)).toThrow()
    e.net.genes[0].decay = Number.MAX_VALUE
    expect(() => simulate(e, [10])).toThrow(/finite/)
    e.settings.dt = 1e-10
    expect(() => simulate(e)).toThrow(/samples/)
  })
})

describe('local stability and observed dynamics', () => {
  it('locates both stable toggle states and the symmetric saddle', () => {
    const e = preset(1)
    const roots = equilibria(e.net, 0, [
      [1, 1],
      [10, 0],
      [0, 10],
      [8, 0],
    ])
    const low = 5 - 2 * Math.sqrt(6),
      high = 5 + 2 * Math.sqrt(6)
    expect(roots).toHaveLength(3)
    expect(roots.map((r) => r.stability)).toEqual(['saddle', 'stable', 'stable'])
    expect(roots[0].x[0]).toBeCloseTo(2, 9)
    expect(roots[0].eigenvalues.map((v) => v.re)).toEqual([expect.closeTo(0.6, 6), expect.closeTo(-2.6, 6)])
    for (const [i, point] of [
      [high, low],
      [low, high],
    ].entries()) {
      point.forEach((v, j) => expect(roots[i + 1].x[j]).toBeCloseTo(v, 9))
      const trace = simulate(
        e,
        point.map((v) => Math.round(v))
      )
      expect(classify(e, trace).label).toBe('equilibrium')
      point.forEach((v, j) => expect(trace.values.at(-1)![j]).toBeCloseTo(v, 9))
    }
    expect(classify(e, simulate(e, [2, 2]))).toMatchObject({ label: 'unresolved', stability: 'saddle' })
  })

  it('estimates derivatives on a boundary and resolves complex cyclic spectra', () => {
    const J = jacobian(([x, y]) => [x * x + 2 * y, 3 * x - y], [0, 1])
    expect(J[1][0]).toBeCloseTo(3, 6)
    expect(J[0][1]).toBeCloseTo(2, 6)
    for (const n of [3, 4, 7, 13]) {
      const ring = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => (i === j ? -1 : i === (j + 1) % n ? 2 : 0))
      )
      const spectrum = eigenvalues(ring)
      expect(spectrum).toHaveLength(n)
      for (let k = 0; k < n; k++) {
        const angle = (2 * Math.PI * k) / n
        expect(
          spectrum.some((z) => Math.hypot(z.re + 1 - 2 * Math.cos(angle), z.im - 2 * Math.sin(angle)) < 1e-8)
        ).toBe(true)
      }
    }
  })

  it('separates sustained oscillations, damped transients and unresolved short runs', () => {
    const e = preset(0)
    const f = classify(e, simulate(e))
    expect(f.label).toBe('oscillatory')
    expect(f.period).toBeCloseTo(4.96, 1)
    e.settings.duration = 150
    e.settings.atol /= 100
    e.settings.rtol /= 100
    const refined = classify(e, simulate(e))
    expect(refined.period).toBeCloseTo(f.period!, 1)
    expect(refined.amplitude[0]).toBeCloseTo(f.amplitude[0], 2)
    e.net.edges.forEach((edge) => {
      edge.n = 2
    })
    expect(classify(e, simulate(e))).toMatchObject({ label: 'damped', stability: 'stable' })
    e.net.edges.forEach((edge) => {
      edge.n = 2.25
    })
    e.settings.duration = 45
    expect(classify(e, simulate(e)).label).toBe('unresolved')
    e.settings.duration = 8
    expect(classify(e, simulate(e)).label).toBe('unresolved')
  })
})
