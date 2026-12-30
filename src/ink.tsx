import { area, curveCatmullRomClosed, lineRadial } from 'd3'
import { memo } from 'react'

export const tone = (percent: number, ink = 'var(--blue)') =>
  `color-mix(in srgb, ${ink} ${percent}%, var(--paper))`

export function cutPaper(seed: number, r: number) {
  const points = 22
  let state = Math.imul(seed + 7, 2654435761) >>> 0
  const random = () => {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 2654435769) >>> 0
    return state / 2 ** 32
  }
  const [a, b] = [random() * 2 * Math.PI, random() * 2 * Math.PI]
  const outline = Array.from({ length: points }, (_, i): [number, number] => {
    const angle = (2 * Math.PI * i) / points
    const wobble = 0.045 * Math.sin(2 * angle + a) + 0.03 * Math.sin(3 * angle + b)
    return [angle, r * (0.985 + wobble + 0.044 * (random() - 0.5))]
  })
  return lineRadial().curve(curveCatmullRomClosed)(outline) ?? ''
}

export function Hatch({ id, ink = 'var(--muted)', gap = 4 }: { id: string; ink?: string; gap?: number }) {
  return (
    <pattern id={id} width={gap} height={gap} patternTransform="rotate(38)" patternUnits="userSpaceOnUse">
      <path d={`M0 0V${gap}`} stroke={ink} strokeWidth="1.3" />
    </pattern>
  )
}

export const layerTone = (i: number, n: number) => 90 - ((n - 1 - i) * 75) / Math.max(n - 1, 2.5)

export function strata(values: number[][], samples = 600) {
  const step = Math.max(1, Math.ceil(values.length / samples))
  const rows = values.filter((_, i) => i % step === 0 || i === values.length - 1)
  const total = (row: number[]) => row.reduce((sum, v) => sum + v, 0)
  const peak = rows.reduce((max, row) => Math.max(max, total(row)), 0) || 1
  const x = (i: number) => (1000 * i) / Math.max(1, rows.length - 1)
  const y = (v: number) => 100 - (90 * v) / peak
  return (values[0] ?? []).map((_, gene) =>
    area<number[]>()
      .x((_, i) => x(i))
      .y0(100)
      .y1((row) => y(total(row.slice(gene))))(rows)
  )
}

export const Strata = memo(function Strata({ values }: { values: number[][] }) {
  const layers = strata(values)
  return (
    <svg className="strata" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      {layers.map((d, i) => (
        <path key={i} d={d ?? ''} style={{ fill: tone(layerTone(i, layers.length)) }} />
      ))}
    </svg>
  )
})
