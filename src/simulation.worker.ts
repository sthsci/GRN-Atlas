import { classify, equilibria, simulate } from './engine'
import type { Experiment } from './types'
import { initialStates } from './presets'
self.onmessage = ({ data }: { data: { e: Experiment; count: number; diagnostics?: boolean } }) => {
  const { e, count, diagnostics = true } = data
  try {
    const starts = initialStates(e, count)
    const traces = starts.map((x) => simulate(e, x))
    const features = traces.map((t) => classify(e, t))
    const seeds = [...starts, ...traces.map((t) => t.values.at(-1)!)]
    if (diagnostics && e.net.genes.length === 2 && e.net.kind === 'hill') {
      for (const a of [0, 0.2, 0.5, 1])
        for (const b of [0, 0.2, 0.5, 1])
          seeds.push(e.net.genes.map((g, i) => ((g.basal + g.rate) / Math.max(0.001, g.decay)) * (i ? b : a)))
    }
    const roots =
      diagnostics && e.signal.type === 'constant' && e.net.genes.length <= 8
        ? equilibria(e.net, e.signal.level, seeds)
        : []
    self.postMessage({ traces, features, roots })
  } catch (err) {
    self.postMessage({ error: String(err) })
  }
}
