import { acdc } from './acdc'
import { experiment, initialStates } from './presets'
import type { Experiment, Network, Trace } from './types'
export const version = '0.1.0'
export const config = (e: Experiment) => ({
  schema: 'grn-atlas/1',
  version,
  solver: 'Dormand–Prince 5(4)',
  ...e,
})
export function parseExperiment(json: string): Experiment {
  const data = JSON.parse(json)
  if (data.schema && data.schema !== 'grn-atlas/1') throw Error('This experiment requires the Python package. Its mechanisms or process are not supported by this browser runtime.')
  const e: Experiment = data.net ? data : experiment(data)
  const { net: n, settings: p, signal: s } = e
  const check = (ok: unknown, item: string) => {
    if (!ok) throw new Error('Invalid ' + item + '.')
  }
  const num = (v: number, positive = false) => Number.isFinite(v) && (positive ? v > 0 : v >= 0)
  check(
    ['hill', 'acdc', 'dual'].includes(n.kind) &&
      ['and', 'or', 'mean'].includes(n.logic) &&
      typeof n.name === 'string' &&
      n.name.length <= 80,
    'model'
  )
  check(
    Array.isArray(n.genes) && Array.isArray(n.edges) && n.genes.length <= 32 && n.edges.length <= 1056,
    'network size'
  )
  check(n.params && typeof n.params === 'object' && !Array.isArray(n.params), 'model parameters')
  check(
    Object.entries(n.params).every(([key, value]) => /^log_[a-zA-Z_]+$/.test(key) && Number.isFinite(value)),
    'parameter table'
  )
  const ids = new Set<string>(),
    names = new Set<string>()
  for (const g of n.genes) {
    check(
      typeof g.id === 'string' &&
        typeof g.name === 'string' &&
        /^[a-zA-Z][\w-]{0,40}$/.test(g.id) &&
        g.id !== 'S' &&
        !ids.has(g.id),
      'gene ID'
    )
    check(/^[a-zA-Z]\w{0,15}$/.test(g.name) && g.name !== 'S' && !names.has(g.name), 'gene name')
    check(
      [g.basal, g.rate, g.initial, g.x, g.y].every((v) => num(v)) && num(g.decay) && g.x <= 300 && g.y <= 260,
      'gene parameters'
    )
    ids.add(g.id)
    names.add(g.name)
  }
  const edges = new Set<string>()
  for (const edge of n.edges) {
    const key = edge.from + '>' + edge.to
    check(
      (ids.has(edge.from) || edge.from === 'S') &&
        ids.has(edge.to) &&
        [1, -1].includes(edge.sign) &&
        num(edge.n, true) &&
        num(edge.k, true) &&
        !edges.has(key),
      'interaction'
    )
    edges.add(key)
  }
  if (n.kind !== 'hill') {
    const model = acdc(undefined, n.kind === 'dual')
    check(
      n.genes.map((g) => g.id).join() === model.genes.map((g) => g.id).join() &&
        n.genes.every((g, i) => g.name === model.genes[i].name) &&
        n.edges.length === model.edges.length &&
        model.edges.every((a) =>
          n.edges.some((b) => a.from === b.from && a.to === b.to && a.sign === b.sign)
        ),
      'AC–DC topology'
    )
    check(
      Object.keys(model.params).length === Object.keys(n.params).length &&
        Object.keys(model.params).every((k) => Number.isFinite(n.params[k])),
      'AC–DC parameters'
    )
  }
  check(
    [p.duration, p.dt, p.atol, p.rtol, p.maxStep].every((v) => num(v, true)) && p.duration / p.dt <= 100000,
    'integration settings'
  )
  check(
    ['constant', 'step', 'pulse', 'periodic', 'increasing', 'decreasing', 'piecewise'].includes(s.type) &&
      num(s.level) &&
      num(s.start) &&
      num(s.width, true) &&
      num(s.period, true),
    'protocol'
  )
  check(
    Array.isArray(s.points) &&
      s.points.length > 0 &&
      s.points.every(([t, v], i) => num(t) && num(v) && (!i || t > s.points[i - 1][0])),
    'protocol points'
  )
  check(Number.isSafeInteger(e.seed), 'seed')
  if (data.starts !== undefined) {
    check(Array.isArray(data.starts) && data.starts.length >= 1 && data.starts.length <= 24, 'start count')
    check(
      JSON.stringify(data.starts) === JSON.stringify(initialStates(e, data.starts.length)),
      'initial states. These must agree with the gene levels and seed'
    )
  }
  return { net: n, settings: p, signal: s, seed: e.seed }
}
export function download(name: string, content: string | Blob, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type }) : content)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function parameters(n: Network) {
  const names = new Map(n.genes.map((g) => [g.id, g.name]))
  names.set('S', 'S')
  return [
    'entity,parameter,value',
    ...n.genes.flatMap((g) =>
      (n.kind === 'hill' ? (['initial', 'basal', 'rate', 'decay'] as const) : (['initial'] as const)).map(
        (k) => [g.name, k, g[k]].join(',')
      )
    ),
    ...n.edges.flatMap((e) =>
      n.kind === 'hill'
        ? (['k', 'n', 'sign'] as const).map((k) =>
            [names.get(e.from) + '->' + names.get(e.to), k, e[k]].join(',')
          )
        : []
    ),
    ...Object.entries(n.params).map(([k, v]) => ['model', k, v].join(',')),
  ].join('\n')
}
export function csv(e: Experiment, traces: Trace[]) {
  return [
    [
      'run',
      't',
      'signal',
      ...e.net.genes.map(({ name }) => (['run', 't', 'signal'].includes(name) ? 'gene.' + name : name)),
    ].join(','),
    ...traces.flatMap((tr, i) => tr.t.map((t, j) => [i + 1, t, tr.signal[j], ...tr.values[j]].join(','))),
  ].join('\n')
}
function appendKey(root: SVGSVGElement, width: number, height: number, ink: string) {
  const labels = new Set<string>()
  const ns = 'http://www.w3.org/2000/svg'
  let x = 16,
    y = height
  for (const mark of root.querySelectorAll<SVGElement>('[data-series]')) {
    const label = mark.dataset.series
    if (!label || labels.has(label)) continue
    labels.add(label)
    const length = 42 + label.length * 8
    if (x === 16 || x + length > width) {
      x = 16
      y += 22
    }
    const line = document.createElementNS(ns, 'path')
    line.setAttribute('d', 'M' + x + ' ' + (y - 4) + 'h19')
    line.style.stroke = (mark.style.stroke === 'none' ? mark.style.fill : mark.style.stroke) || '#63656c'
    line.style.strokeWidth = '3'
    line.style.strokeDasharray = mark.style.strokeDasharray
    const text = document.createElementNS(ns, 'text')
    text.setAttribute('x', String(x + 24))
    text.setAttribute('y', String(y))
    text.style.font = '12px sans-serif'
    text.style.fill = ink
    text.textContent = label
    root.append(line, text)
    x += length
  }
  return labels.size ? y + 12 : height
}
export async function figure(source: SVGSVGElement, kind: 'svg' | 'png', meta: Experiment, count = 1, snapshot?: unknown) {
  const root = source.cloneNode(true) as SVGSVGElement
  const box = source.viewBox.baseVal
  const width = box.width
  const nodes = Array.from(source.querySelectorAll('*'))
  root.querySelectorAll('*').forEach((copy, i) => {
    const style = getComputedStyle(nodes[i])
    for (const key of [
      'color',
      'stroke',
      'stroke-width',
      'stroke-dasharray',
      'fill',
      'font-size',
      'font-family',
      'font-weight',
      'opacity',
      'text-anchor',
      'visibility',
    ]) {
      const value = style.getPropertyValue(key)
      if (!value.includes('url(')) (copy as SVGElement).style.setProperty(key, value)
    }
  })
  const description = document.createElementNS('http://www.w3.org/2000/svg', 'metadata')
  const height = appendKey(root, width, box.height, getComputedStyle(source).color)
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  root.setAttribute('viewBox', [box.x, box.y, width, height].join(' '))
  description.textContent = JSON.stringify(snapshot ?? { ...config(meta), starts: initialStates(meta, count) })
  root.prepend(description)
  const xml = new XMLSerializer().serializeToString(root)
  if (kind === 'svg') return download('grn-atlas.svg', xml, 'image/svg+xml')
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width * 4
  canvas.height = height * 4
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = getComputedStyle(source).getPropertyValue('--paper')
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  canvas.toBlob((blob) => {
    if (blob) download('grn-atlas.png', blob)
  })
}
async function compressed(data: Uint8Array<ArrayBuffer>, decode = false) {
  const stream = new Blob([data])
    .stream()
    .pipeThrough(decode ? new DecompressionStream('gzip') : new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
export async function share(e: Experiment, count = 1) {
  const bytes = await compressed(new TextEncoder().encode(JSON.stringify({ ...config(e), count })))
  return location.href.split('#')[0] + '#model=' + btoa(String.fromCharCode(...bytes))
}
export async function fromShare(hash: string) {
  const bytes = Uint8Array.from(atob(hash.slice(7)), (c) => c.charCodeAt(0))
  const json = new TextDecoder().decode(await compressed(bytes, true))
  const count = JSON.parse(json).count
  return { e: parseExperiment(json), count: Number.isInteger(count) && count > 0 && count <= 24 ? count : 1 }
}
export type Saved = { time: number; e: Experiment; count?: number }
export async function library(action: 'save' | 'list' | 'remove', record?: Saved): Promise<Saved[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('grn-atlas-library', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('experiments', { keyPath: 'time' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return new Promise((resolve, reject) => {
    const tx = db.transaction('experiments', 'readwrite'),
      store = tx.objectStore('experiments')
    if (action === 'save' && record) store.put(record)
    if (action === 'remove' && record) store.delete(record.time)
    const read = store.getAll()
    tx.oncomplete = () => {
      db.close()
      resolve(read.result.reverse())
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error)
    }
  })
}
