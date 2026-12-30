import { describe, expect, it, vi } from 'vitest'
import {
  atPoint,
  defaultAxes,
  positionOf,
  readPoint,
  sampleCell,
  validateAxes,
  valuesAt,
  type FieldCell,
  type FieldRequest,
  type Pair,
} from '../src/diagram/model'
import { axesFor, cluster } from '../src/explore/study'
import { measure } from '../src/explore/sweep'
import { initialStates, preset } from '../src/presets'

describe('Continuous diagram coordinates', () => {
  it('recovers the current point on all nonempty presets and across log and linear scales', () => {
    for (let i = 0; i < 10; i++) {
      const base = preset(i)
      const axes = defaultAxes(base)
      expect(validateAxes(axes)).toBe('')
      const values = readPoint(base, axes)
      const restored = valuesAt(axes, positionOf(axes, values))
      values.forEach((v, k) => expect(restored[k]).toBeCloseTo(v, 10))
    }
    expect(() => defaultAxes(preset(10))).toThrow(/gene/)
  })

  it('clamps pointer coordinates and retains zero production and decay', () => {
    const base = preset(2)
    base.net.genes[0].rate = base.net.genes[0].decay = 0
    const axes = defaultAxes(base)
    expect(axes.map((a) => a.key)).toEqual(['rate:0', 'decay:0'])
    expect(positionOf(axes, [0, 0])).toEqual([0, 0])
    expect(valuesAt(axes, [-1, 2])).toEqual([0, 1])
    expect(positionOf(axes, [-1, 2])).toEqual([0, 1])
  })

  it('rejects duplicate, unordered, non-finite and physically invalid limits', () => {
    const [hill, rate] = defaultAxes(preset(0))
    expect(validateAxes([hill, hill])).toBeTruthy()
    for (const change of [{ lo: 0 }, { hi: Infinity }, { lo: 7 }, { hi: NaN }])
      expect(validateAxes([{ ...hill, ...change }, rate])).toBeTruthy()
    expect(validateAxes([hill, { ...rate, lo: 0 }])).toBeTruthy()
    expect(validateAxes([hill, { ...rate, lo: -1, log: false }])).toBeTruthy()
    const [s, binding] = defaultAxes(preset(8))
    expect(validateAxes([s, { ...binding, lo: -400 }])).toBeTruthy()
  })

  it('uses an exact unsnapped point and constant input without changing the source experiment', () => {
    const base = preset(6)
    const original = structuredClone(base)
    const options = axesFor(base)
    const axes: Pair = [options.find((a) => a.key === 'signal')!, options.find((a) => a.key === 'k:0')!]
    const point = atPoint(base, axes, [1.2456789, 0.65])
    expect(point.signal.type).toBe('constant')
    expect(readPoint(point, axes)).toEqual([1.2456789, 0.65])
    expect(point.settings).toEqual(original.settings)
    expect(base).toEqual(original)
  })

  it('preserves AC–DC log parameters while updating the displayed affinity', () => {
    const base = preset(8)
    const axes = defaultAxes(base)
    expect(axes.map((a) => a.key)).toEqual(['signal', 'param:log_K_X_Z'])
    const [s, k] = readPoint(base, axes)
    const e = atPoint(base, axes, [s, k + 0.2])
    const edge = e.net.edges.find(({ from, to }) => from === 'z' && to === 'x')!
    expect(edge.k).toBeCloseTo(10 ** (k + 0.2), 10)
    expect(readPoint(e, axes)).toEqual([s, k + 0.2])
  })
})

describe('Numerical field', () => {
  it('resolves several repressilator regimes and keeps the original pin in an oscillatory cell', () => {
    const base = preset(0)
    const axes = defaultAxes(base)
    const n = 9
    const request = { base, axes, n, starts: 1 }
    const [u, v] = positionOf(axes, readPoint(base, axes))
    expect(sampleCell(request, Math.floor(u * n), Math.floor(v * n)).label).toBe('oscillatory')
    const labels = new Set(
      Array.from({ length: n * n }, (_, k) => sampleCell(request, k % n, Math.floor(k / n)).label)
    )
    expect(labels).toEqual(new Set(['oscillatory', 'equilibrium', 'damped', 'unresolved']))
  })

  it('agrees with seeded simulator starts at each toggle cell centre', () => {
    const base = preset(1)
    const axes = defaultAxes(base)
    const n = 5
    const labels = new Set<string>()
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const e = atPoint(base, axes, valuesAt(axes, [(i + 0.5) / n, (j + 0.5) / n]))
        const starts = initialStates(e, 3)
        expect(starts[0]).toEqual(base.net.genes.map((g) => g.initial))
        const { label, ids } = cluster(starts.map((x) => measure(e, x)))
        const cell = sampleCell({ base, axes, n, starts: 3 }, i, j)
        expect(cell).toMatchObject({ i, j, label })
        expect(!!cell.partial).toBe(label !== 'unresolved' && ids.includes(-1))
        labels.add(label)
      }
    }
    expect(labels.has('multistable')).toBe(true)
  })

  it('flags a tile when only some initial states have reached an identifiable outcome', () => {
    const base = preset(1)
    const cell = sampleCell({ base, axes: defaultAxes(base), n: 24, starts: 3 }, 0, 1)
    expect(cell).toMatchObject({ label: 'equilibrium', partial: true })
  })

  it('returns a diagnostic on solver failure', () => {
    const base = preset(0)
    base.settings.dt = 0
    expect(sampleCell({ base, axes: defaultAxes(base), n: 3, starts: 1 }, 2, 1)).toMatchObject({
      i: 2,
      j: 1,
      label: 'unresolved',
      error: expect.any(String),
    })
  })

  it('streams each cell exactly once and cancels a superseded grid', async () => {
    const worker = { onmessage: (_: { data: FieldRequest }) => {} }
    const batches: { cells: FieldCell[]; complete: boolean; error?: string }[] = []
    vi.useFakeTimers()
    vi.stubGlobal('self', worker)
    vi.stubGlobal('postMessage', (data: (typeof batches)[number]) => batches.push(data))
    try {
      await import('../src/diagram/field.worker')
      const base = preset(2)
      base.settings.duration = 1
      const request = { base, axes: defaultAxes(base), n: 7, starts: 1 }
      worker.onmessage({ data: { ...request, n: 20 } })
      batches.length = 0
      worker.onmessage({ data: request })
      vi.runAllTimers()
      const cells = batches.flatMap((b) => b.cells)
      expect(cells).toHaveLength(49)
      expect(new Set(cells.map((cell) => cell.j * 7 + cell.i)).size).toBe(49)
      expect(batches.length).toBeGreaterThan(1)
      expect(batches.filter((b) => b.complete)).toEqual([batches.at(-1)])
    } finally {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })
})
