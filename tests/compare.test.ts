import { describe, expect, it } from 'vitest'
import { preset } from '../src/presets'
import {
  analyse,
  differences,
  edited,
  matchedStarts,
  neighbours,
  profile,
  rms,
  samplePair,
} from '../src/compare/analysis'
import { generator } from '../src/explore/math'
import { sweep } from '../src/explore/sweep'

describe('Paired circuit comparison', () => {
  it('changes exactly one interaction while preserving the original and remaining parameters', () => {
    const e = preset(0)
    const edits = neighbours(e.net)
    expect(edits).toHaveLength(24)
    const signatures = new Set<string>()
    for (const edit of edits) {
      const b = edited(e, edit)
      expect(b.net.genes).toEqual(e.net.genes)
      expect(b.settings).toEqual(e.settings)
      expect(b.signal).toEqual(e.signal)
      for (const edge of e.net.edges) {
        if (edge !== edit.edge) expect(b.net.edges).toContainEqual(edge)
      }
      signatures.add(JSON.stringify(b.net.edges))
    }
    expect(signatures.size).toEqual(edits.length)
    expect(e).toEqual(preset(0))
    expect(neighbours(preset(8).net)).toHaveLength(0)
  })

  it('matches rates and additional starts by gene name despite reordered genes', () => {
    const a = preset(0),
      b = structuredClone(a)
    b.net.genes.reverse()
    b.net.genes[0].initial = 9
    const [xs, ys] = matchedStarts([a, b])
    expect(ys[0][0]).toBe(9)
    expect(xs[3]).toEqual([...ys[3]].reverse())
    const [x, y] = samplePair([a, b], generator(1))
    expect(x.net.genes[0].rate).toBe(y.net.genes[2].rate)
    expect(x.net.genes[0].rate).not.toBe(a.net.genes[0].rate)
  })

  it('groups phase-shifted starts on the same repressilator cycle', () => {
    const a = preset(0)
    const r = analyse({ mode: 'pair', pair: [a, a] }, () => {})
    if (r.mode !== 'pair') throw Error('Wrong comparison result')
    expect(r.models[0].label).toBe('oscillatory')
    expect(r.models[0].observed).toBe(1)
  })

  it('resolves the two point attractors seen in the toggle switch', () => {
    const a = preset(1)
    const r = analyse({ mode: 'pair', pair: [a, a] }, () => {})
    if (r.mode !== 'pair') throw Error('Wrong comparison result')
    expect(r.models[0].observed).toBe(2)
    expect(r.models[0]).toEqual(r.models[1])
  })

  it('repeats the same seeded perturbations for both circuits', () => {
    const a = preset(2)
    const r = analyse({ mode: 'robust', pair: [a, a], trials: 6 }, () => {})
    if (r.mode !== 'robust') throw Error('Missing perturbations')
    expect(r.results).toHaveLength(6)
    expect(r.results.every((p) => p.before === p.after && p.before === 'equilibrium')).toBe(true)
  })

  it('isolates each deletion and reports its first-start response', () => {
    const original = preset(0)
    const edits = neighbours(original.net).filter((v) => v.kind === 'Remove')
    const r = analyse({ mode: 'edits', original, edits }, () => {})
    if (r.mode !== 'edits') throw Error('Missing scan')
    expect(r.results).toHaveLength(3)
    expect(r.results.every((p) => p.label === 'equilibrium')).toBe(true)
    for (const edit of edits) {
      expect(differences([original, edited(original, edit)])).toHaveLength(1)
    }
  })

  it('compares identical AC–DC sweeps with a common signal grid', () => {
    const a = preset(8)
    const r = analyse({ mode: 'sweep', pair: [a, a], lo: 0.01, hi: 10, n: 7 }, () => {})
    if (r.mode !== 'sweep') throw Error('Missing sweeps')
    expect(r.results[0]).toHaveLength(14)
    expect(r.results[0]).toEqual(r.results[1])
    expect(r.results[0][7].initial).toEqual(r.results[0][6].final)
  })

  it('aligns forward and reverse samples by level', () => {
    const baseline = preset(6)
    const rows = [...sweep(baseline, [0.1, 1, 10])]
    const response = profile(rows, 2)
    expect(response.values).toHaveLength(12)
    expect(response.gap).toBeLessThan(1e-5)
    expect(rms(response.values, response.values)).toBe(0)
  })
})
