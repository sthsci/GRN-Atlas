import { expect, it } from 'vitest'
import { config, parseExperiment, parameters, csv } from '../src/io'
import { presets, preset, initialStates } from '../src/presets'
import { simulate, equations } from '../src/engine'
import katex from 'katex'

it('replays each preset from JSON with identical trajectories', () => {
  presets.forEach((_, i) => {
    const e = preset(i),
      restored = parseExperiment(JSON.stringify(config(e)))
    expect(restored).toEqual(e)
    expect(simulate(restored).values.at(-1)).toEqual(simulate(e).values.at(-1))
    expect(parseExperiment(JSON.stringify(e.net)).net).toEqual(e.net)
    for (const equation of equations(e.net)) expect(() => katex.renderToString(equation)).not.toThrow()
    expect(initialStates(restored, 3)).toEqual(initialStates(e, 3))
  })
})
it('keeps CSV columns aligned with the node order', () => {
  const e = preset(1),
    t = simulate(e)
  const lines = csv(e, [t, t]).split('\n')
  expect(lines[0]).toBe('run,t,signal,X,Y')
  expect(lines).toHaveLength(1 + 2 * t.t.length)
  expect(parameters(e.net)).toContain('X->Y,sign,-1')
  e.net.genes[0].name = 't'
  expect(parameters(e.net)).toContain('t->Y,sign,-1')
  expect(csv(e, [t]).split('\n')[0]).toBe('run,t,signal,gene.t,Y')
})
it('checks seeded initial states and the names of fixed promoter model variables', () => {
  const e = preset(8)
  const starts = initialStates(e, 3)
  const read = () => parseExperiment(JSON.stringify({ ...config(e), starts }))
  expect(read()).toEqual(e)
  starts[1][0] += 1
  expect(read).toThrow(/initial states/)
  e.net.genes[0].name = 'Y1'
  expect(read).toThrow(/topology/)
})
it('rejects invalid edges, malformed names and unsupported versions', () => {
  const e = preset()
  e.net.edges[1].to = 'absent'
  expect(() => parseExperiment(JSON.stringify(e))).toThrow()
  expect(() => parseExperiment('{"schema":"unregistered"}')).toThrow()
  expect(() =>
    parseExperiment(
      JSON.stringify({ ...e, net: { ...e.net, edges: [], genes: [{ ...e.net.genes[0], name: '<script>' }] } })
    )
  ).toThrow()
})

it('retains the model and ensemble size in a shared link', async () => {
  const { share, fromShare } = await import('../src/io')
  const { vi } = await import('vitest')
  vi.stubGlobal('location', { href: 'https://example.com/GRN-Atlas/' })
  try {
    const e = preset(8)
    expect(await fromShare(new URL(await share(e, 7)).hash)).toEqual({ e, count: 7 })
  } finally {
    vi.unstubAllGlobals()
  }
})
