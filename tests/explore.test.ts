import { expect, it } from 'vitest'
import { preset } from '../src/presets'
import { classify, simulate } from '../src/engine'
import { grid, sample, similarity, sobol } from '../src/explore/math'
import { sweep } from '../src/explore/sweep'
import {
  configure,
  count,
  coordinates,
  direction,
  explore,
  restore,
  validate,
  varied,
} from '../src/explore/study'

it('samples each Latin-hypercube stratum exactly once for every parameter', () => {
  const rows = sample(12, 4, 42, 'lhs')
  expect(rows).toEqual(sample(12, 4, 42, 'lhs'))
  expect(rows).not.toEqual(sample(12, 4, 7, 'lhs'))
  for (let i = 0; i < 4; i++) expect(new Set(rows.map((r) => Math.floor(12 * r[i]))).size).toBe(12)
  expect(sample(12, 4, 42, 'uniform')).not.toEqual(rows)
  expect(grid(0.01, 100, 5, true)[2]).toBeCloseTo(1)
  expect(grid(0, 10, 3, false)).toEqual([0, 5, 10])
  expect(() => grid(0, 1, 10, true)).toThrow()
})

it('matches the SciPy Sobol sequence and keeps its balance after a seeded shift', () => {
  const points = sobol(128, 8)
  const scaled = (i: number) => points[i].map((u) => u * 128)
  expect(scaled(1)).toEqual(Array(8).fill(64))
  expect(scaled(5)).toEqual([112, 112, 16, 48, 112, 80, 112, 48])
  expect(scaled(77)).toEqual([107, 107, 1, 99, 107, 65, 29, 83])
  expect(scaled(127)).toEqual([1, 85, 71, 81, 61, 43, 31, 9])
  const shifted = sample(128, 8, 42, 'sobol')
  expect(shifted).toEqual(sample(128, 8, 42, 'sobol'))
  expect(shifted).not.toEqual(sample(128, 8, 7, 'sobol'))
  for (let j = 0; j < 8; j++) expect(new Set(shifted.map((r) => Math.floor(128 * r[j]))).size).toBe(128)
  expect(() => sobol(4, 9)).toThrow()
})

it('carries forward endpoints through the upper turning point and back', () => {
  const e = preset(6)
  const levels = grid(0.1, 10, 5, true)
  const results = [...sweep(e, levels, true, true)]
  expect(results.map((p) => p.signal)).toEqual([...levels, ...levels.reverse()])
  expect(results.map((p) => p.reverse)).toEqual([...Array(5).fill(false), ...Array(5).fill(true)])
  for (let i = 1; i < results.length; i++) expect(results[i].initial).toEqual(results[i - 1].final)
  expect(results[0].samples?.at(-1)?.[0]).toEqual(e.settings.duration)
  expect(e.signal.type).toBe('pulse')
})

it('separates the two toggle basins and leaves the symmetric saddle unresolved', () => {
  const study = configure(preset(1), 'basin')
  study.n = 3
  const cells = [...explore(study)]
  expect(cells.length).toBe(9)
  expect(cells.map((p) => p.label)).toEqual([
    'unresolved',
    'State 1',
    'State 1',
    'State 2',
    'unresolved',
    'State 1',
    'State 2',
    'State 2',
    'unresolved',
  ])
  expect(cells[1].runs[0].final[0]).toBeCloseTo(5 + 2 * Math.sqrt(6), 5)
  expect(cells[3].runs[0].final[0]).toBeCloseTo(5 - 2 * Math.sqrt(6), 5)
})

it('detects stable endpoint multiplicity across starts and exactly reproduces a selected trajectory', () => {
  const s = configure(preset(1), 'map')
  s.n = 3
  s.starts = 5
  const cells = [...explore(s)]
  expect(cells.length).toBe(count(s))
  expect(cells[4].label).toBe('multistable')
  expect(cells[4].observed).toBe(2)
  const replay = restore(s, cells[1], 2)
  expect(classify(replay, simulate(replay)).mean).toEqual(cells[1].runs[2].mean)
  expect(replay.net.genes[1].rate).toBeCloseTo(2.5)
  expect(s.base.net.genes[1].rate).toBe(10)
})

it('can run a one-dimensional map, check ranges and sample a log-transformed AC–DC coordinate', () => {
  const s = configure(preset(2), 'map')
  s.axes = s.axes.slice(0, 1)
  expect(coordinates(s).length).toBe(s.n)
  s.axes[0].lo = -1
  expect(() => validate(s)).toThrow()
  const ac = configure(preset(8), 'sample')
  expect(ac.axes[0].log).toBe(false)
  const e = varied(ac.base, ac.axes, [-1, -2])
  expect(e.net.genes.map((g) => g.decay)).toEqual([1, 0.1, 0.01])
})

it('preserves standardised distances on a rank-two projection and groups duplicate profiles', () => {
  const result = similarity([
    [0, 1, 1],
    [1, 0, 1],
    [1, 0, 1],
    [2, 1, 1],
  ])
  expect(result.fractions[0] + result.fractions[1]).toBeCloseTo(1, 12)
  const [a, b, c, d] = result.scores
  expect(b[0]).toBeCloseTo(c[0], 12)
  expect(b[1]).toBeCloseTo(c[1], 12)
  expect(Math.hypot(a[0] - d[0], a[1] - d[1])).toBeCloseTo(Math.sqrt(6), 12)
  expect(result.tree.members.slice().sort()).toEqual([0, 1, 2, 3])
  expect(similarity([[1], [1]]).fractions).toEqual([0, 0])
})

it('builds similarity from compatible forward responses, including a second circuit', () => {
  const s = configure(preset(6), 'tree')
  s.n = 2
  s.levels = 3
  s.peers = [preset(7)]
  const items = explore(s)
  const rows = []
  let next = items.next()
  while (!next.done) {
    rows.push(next.value)
    next = items.next()
  }
  expect(next.value?.scores.length).toBe(3)
  expect(rows[2].runs).toHaveLength(3)
  expect(restore(s, rows[2], 1).net.name).toBe(preset(7).net.name)
  s.peers = [preset(1)]
  expect(() => validate(s)).toThrow()
  expect(() => validate(configure(preset(0), 'sweep'))).toThrow()
})

it('checks both directions at matched signals and avoids calling transients hysteretic', () => {
  const s = configure(preset(6), 'sample')
  s.n = 2
  s.levels = 4
  s.screen = true
  s.base.settings.duration = 120
  expect([...explore(s)].map((item) => item.direction?.status)).toEqual(['matched', 'matched'])
  s.base.settings.duration = 0.1
  expect([...explore(s)].map((item) => item.direction?.status)).toEqual(['uncertain', 'uncertain'])
})

it('reports opposite stable branches of a driven toggle as candidate hysteresis', () => {
  const e = preset(1)
  e.net.genes[0].initial = 0.1
  e.net.genes[1].initial = 9
  e.net.edges.push({ from: 'S', to: 'y', sign: -1, k: 1, n: 2 })
  const result = direction([...sweep(e, grid(0.1, 10, 9, true))])
  expect(result.status).toBe('candidate')
  expect(result.pair?.[0].signal).toBe(result.pair?.[1].signal)
  expect(result.pair?.[0].final[0]).toBeLessThan(1)
  expect(result.pair?.[1].final[0]).toBeGreaterThan(9)
})
