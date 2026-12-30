import type { Experiment } from '../types'
import { parseExperiment } from '../io'

export function editSnapshot(e: Experiment, edit: (draft: Experiment) => void): Experiment {
  const next = structuredClone(e)
  edit(next)
  return next.net.pythonOnly ? next : parseExperiment(JSON.stringify(next))
}

export function scientificKey(e: Experiment) {
  return JSON.stringify({ ...e, net: { ...e.net, genes: e.net.genes.map(({ x, y, ...gene }) => gene) } })
}
