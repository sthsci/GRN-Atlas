import { describe, expect, it } from 'vitest'
import { reference, zoo } from '../src/acdc'
import { referenceProfile } from '../src/atlas/data'
import { levels, oscillates, silhouettes } from '../src/atlas/Silhouette'
import { cutPaper, strata } from '../src/ink'

describe('published circuit silhouettes', () => {
  it('covers both sweep directions of all 29 circuits', () => {
    expect(Object.keys(silhouettes).sort()).toEqual(zoo.map((e) => e.id).sort())
    for (const row of Object.values(silhouettes)) {
      for (const amplitudes of [row.up, row.down]) {
        expect(amplitudes).toHaveLength(levels)
        expect(amplitudes.every((v) => Number.isFinite(v) && v >= 0)).toBe(true)
      }
    }
  })

  it('agrees with the published presence of oscillation except on one reverse branch', () => {
    const differs = zoo.flatMap((entry) => {
      const [up, down] = entry.barcode.split(' ↔ ')
      return [
        ...(oscillates(entry.id, 'up') === (up === '∅') ? [entry.barcode + ' up'] : []),
        ...(oscillates(entry.id, 'down') === (down === '∅') ? [entry.barcode + ' down'] : []),
      ]
    })
    expect(differs).toEqual(['∅ ↔ HJ down'])
  })

  it('flags the isolated reverse spike of HHHH as unsettled and keeps the S = 0.1 benchmark', () => {
    const { up, down } = referenceProfile('HHHH')!
    const spike = down.filter((v) => v.s > 0.5).reduce((a, b) => (a.amplitude > b.amplitude ? a : b))
    expect(spike.amplitude).toBeGreaterThan(0.002)
    expect(spike.settled).toBe(false)
    for (const branch of [up, down]) expect(branch.find((v) => v.s === 0.1)!.settled).toBe(true)
    expect(reference.HHNoEntry.some((r) => r.downSettling)).toBe(false)
  })
})

describe('drawing primitives', () => {
  it('cuts the same outline for the same gene and stays close to the requested radius', () => {
    expect(cutPaper(2, 30)).toBe(cutPaper(2, 30))
    expect(cutPaper(2, 30)).not.toBe(cutPaper(3, 30))
    const points = [...cutPaper(2, 30).matchAll(/(-?[\d.]+),(-?[\d.]+)(?=C|Z|$)/g)].map((m) => Math.hypot(+m[1], +m[2]))
    expect(Math.min(...points)).toBeGreaterThan(26)
    expect(Math.max(...points)).toBeLessThan(33)
  })

  it('stacks each expression level in proportion', () => {
    const [top, bottom] = strata([
      [1, 3],
      [1, 3],
    ])
    expect(top).toMatch(/^M0,10L1000,10L1000,100L0,100Z$/)
    expect(bottom).toMatch(/^M0,32.5L1000,32.5/)
  })
})
