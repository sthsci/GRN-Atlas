import data from './reference.json'

export interface Entry {
  id: string
  name: string
  kind: 'class' | 'function' | 'method' | 'property'
  parent: string | null
  group: string
  summary: string
  description: string
  signature: string
  parameters: {
    name: string
    type: string
    description: string
    default: string | null
    required: boolean
  }[]
  returns: string
  notes: string[]
  examples: { title: string; code: string }[]
  attributes: [string, string, string][]
  seeAlso: string[]
  extra: string | null
  docstring: string
  source: { path: string; line: number; code: string }
}

export interface Group {
  id: string
  title: string
  module: string
  description: string
}
export const reference = data as unknown as {
  version: string
  python: string
  groups: Group[]
  entries: Entry[]
}
export const entries = reference.entries
export const byId = new Map(entries.map((entry) => [entry.id, entry]))
export const topLevel = reference.groups.flatMap((group) =>
  entries.filter((e) => e.group === group.id && !e.parent),
)
export const shortName = (entry: Entry) =>
  entry.parent ? `${entry.parent.split('.').at(-1)}.${entry.name}` : entry.name
export const symbolUrl = (id: string) => `?symbol=${encodeURIComponent(id)}`

export function searchEntries(query: string): Entry[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length)
    return [
      'grnatlas.Network',
      'grnatlas.Experiment',
      'grnatlas.Experiment.run',
      'grnatlas.editor',
      'grnatlas.sweep',
      'grnatlas.Result',
    ].map((id) => byId.get(id)!)
  return entries
    .map((entry) => {
      const name = entry.id.toLowerCase()
      const prose =
        `${entry.summary} ${entry.description} ${entry.notes.join(' ')} ${entry.parameters.map((p) => `${p.name} ${p.description}`).join(' ')}`.toLowerCase()
      if (!terms.every((term) => name.includes(term) || prose.includes(term)))
        return { entry, score: -1 }
      const exact = entry.name.toLowerCase() === query.trim().toLowerCase()
      const score =
        (exact ? 100 : 0) +
        terms.reduce(
          (n, term) => n + (name.endsWith(term) ? 30 : name.includes(term) ? 20 : 1),
          0,
        ) +
        (entry.parent ? 0 : 3)
      return { entry, score }
    })
    .filter((row) => row.score >= 0)
    .sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
    .map((row) => row.entry)
}
