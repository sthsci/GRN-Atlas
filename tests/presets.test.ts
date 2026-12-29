import { describe, expect, it } from 'vitest'
import { classify, equilibria, simulate } from '../src/engine'
import { preset, presets } from '../src/presets'
import type { Experiment } from '../src/types'

const seeds = (e: Experiment) => {
  const levels = [0, 0.05, 0.5, 2, 5, 10]
  return levels.flatMap((a) => levels.map((b) => e.net.genes.map((_, i) => (i % 2 ? b : a))))
}
const stable = (e: Experiment) =>
  equilibria(e.net, e.signal.level, seeds(e)).filter((r) => r.stability === 'stable')
const index = (title: string) => presets.findIndex(([name]) => name === title)
const rise = (e: Experiment, gene: number) => {
  const { t, values } = simulate(e)
  const peak = Math.max(...values.map((v) => v[gene]))
  return t[values.findIndex((v) => v[gene] >= peak / 2)]
}

describe('labels on the example circuits', () => {
  it.each(presets.filter((p) => p[3] === 'Sustained oscillation').map((p) => p[0]))('%s oscillates', (title) => {
    const e = preset(index(title))
    expect(classify(e, simulate(e)).label).toBe('oscillatory')
  })

  it.each(presets.filter((p) => p[3] === 'Two stable states').map((p) => p[0]))('%s is bistable', (title) => {
    expect(stable(preset(index(title)))).toHaveLength(2)
  })

  it.each(presets.filter((p) => p[3] === 'One steady state').map((p) => p[0]))('%s settles', (title) => {
    const e = preset(index(title))
    expect(stable(e)).toHaveLength(1)
    expect(classify(e, simulate(e)).label).toBe('equilibrium')
  })

  it('delays induction through the indirect path of the coherent loop', () => {
    const e = preset(index('Coherent feed-forward loop'))
    const direct = structuredClone(e)
    direct.net.edges = direct.net.edges.filter((a) => a.from !== 'y')
    expect(rise(e, 2)).toBeGreaterThan(rise(direct, 2) + 0.2)
  })

  it('ends the incoherent pulse while the input is still on', () => {
    const e = preset(index('Incoherent feed-forward loop'))
    const { t, values } = simulate(e)
    const during = values.filter((_, i) => t[i] >= e.signal.start && t[i] < e.signal.start + e.signal.width)
    const peak = Math.max(...during.map((v) => v[2]))
    expect(during.at(-1)![2]).toBeLessThan(0.6 * peak)
  })

  it('gives every circuit a tested label', () => {
    const tested = ['Sustained oscillation', 'Two stable states', 'One steady state']
    const others = presets.filter((p) => !tested.includes(p[3])).map((p) => [p[0], p[3]])
    expect(others).toEqual([
      ['Coherent feed-forward loop', 'Delayed response'],
      ['Incoherent feed-forward loop', 'Transient pulse'],
      ['Blank network', 'Empty'],
    ])
  })
})
