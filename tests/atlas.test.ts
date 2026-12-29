import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import Atlas from '../src/Atlas'
import { reference, zoo } from '../src/acdc'
import { classify, simulate } from '../src/engine'
import { browserProfile, explain, referenceProfile, selectedExperiment } from '../src/atlas/data'
import { grid, sweep } from '../src/explore/sweep'

describe('AC–DC atlas', () => {
  it('presents both forward reference sweeps without displaying the reverse answer', () => {
    const html = renderToStaticMarkup(createElement(Atlas, { load: () => {} }))
    expect(html).toContain('0.003362')
    expect(html).toContain('0.007011')
    expect(html).toContain('Reveal reverse sweeps')
    expect(html).not.toContain('Decreasing S')
    expect(html).not.toContain('HH ↔ ∅')
  })

  it('reads the decreasing barcode from right to left', () => {
    for (const entry of zoo) {
      expect(explain(entry, 'up')).not.toContain('undefined')
      expect(explain(entry, 'down')).not.toContain('undefined')
    }
    const item = zoo.find((e) => e.id === 'HLHJ')!
    expect(explain(item, 'down')).toMatch(/jump.*Hopf/)
    expect(explain(item, 'up')).toMatch(/Hopf.*saddle-loop/)
  })

  it.each(['HHHH', 'HHNoEntry'])('replays the carried states for %s at S = 0.1', (id) => {
    const p = referenceProfile(id)!
    expect(p.up[0].initial).toEqual([0, 0, 0])
    expect(p.down.at(-1)!.initial).toEqual(reference[id].at(-1)!.up)
    for (const direction of ['up', 'down'] as const) {
      const sample = p[direction].find((v) => v.s === 0.1)!
      const e = selectedExperiment(id, sample)
      const trace = simulate(e)
      expect(trace.values[0]).toEqual(sample.initial)
      const summary = classify(e, trace)
      expect(summary.amplitude[0]).toBeCloseTo(sample.amplitude, 6)
      expect(summary.label).toBe(id === 'HHNoEntry' && direction === 'down' ? 'equilibrium' : 'oscillatory')
    }
  })

  it('retains both initial states at each signal after ordering the reverse branch', () => {
    const entry = zoo[1]
    const e = selectedExperiment(entry.id)
    e.settings.duration = 4
    const runs = [...sweep(e, grid(entry.min, entry.max, 7, true))]
    const profile = browserProfile(runs)
    expect(profile.up.map((v) => v.s)).toEqual(profile.down.map((v) => v.s))
    expect(profile.down[0].initial).toEqual(runs.at(-2)!.final)
    expect(profile.down[6].initial).toEqual(runs[6].final)
  })
})
