import { useId } from 'react'
import { area } from 'd3'
import data from '../acdc/silhouettes.json'
import { Hatch } from '../ink'
import type { Direction, Entry } from './data'

export const threshold = 1e-6
export const { levels, dwell } = data
type Row = Record<Direction, number[]> & { upSettling: number[]; downSettling: number[] }
export const silhouettes: Record<string, Row> = data.examples

export function oscillates(id: string, direction: Direction) {
  const row = silhouettes[id]
  const unsettled = direction === 'up' ? row.upSettling : row.downSettling
  return row[direction].some((v, i) => v > threshold && !unsettled.includes(i))
}

const width = 120,
  base = 40,
  reach = 36

export function Silhouette({ entry }: { entry: Entry }) {
  const id = useId().replace(/\W/g, '')
  const row = silhouettes[entry.id]
  const peak = Math.max(threshold, ...row.up, ...row.down)
  const shape = (direction: Direction, settledOnly: boolean) => {
    const unsettled = direction === 'up' ? row.upSettling : row.downSettling
    const side = direction === 'up' ? -1 : 1
    return (
      area<number>()
        .defined((_, i) => !settledOnly || !unsettled.includes(i))
        .x((_, i) => (width * i) / (levels - 1))
        .y0(base)
        .y1((v) => base + (side * reach * (v > threshold ? v : 0)) / peak)(row[direction]) ?? ''
    )
  }
  return (
    <svg className="at-silhouette" viewBox="0 0 120 78" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <Hatch id={id} ink="currentColor" gap={3} />
      </defs>
      {(['up', 'down'] as const).map((direction) => (
        <g key={direction} className={'at-' + direction}>
          <path d={shape(direction, false)} fill={`url(#${id})`} />
          <path d={shape(direction, true)} fill="currentColor" />
        </g>
      ))}
      <path d={`M0 ${base}H${width}`} stroke="currentColor" strokeWidth="0.8" />
    </svg>
  )
}
