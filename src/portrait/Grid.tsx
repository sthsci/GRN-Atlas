import { memo } from 'react'
import { Vector3 } from 'three'
import { clamp, fmt, colour } from '../presets'
import type { Gene } from '../types'
import { projector, type Axes, type Point, type View } from './space'

type Props = { view: View; genes: Gene[]; axes: Axes; limits: number[] }

type Position = Pick<Point, 'x' | 'y'>
function line(a: Position, b: Position) {
  return 'M' + a.x + ',' + a.y + 'L' + b.x + ',' + b.y
}

export const Grid = memo(function Grid({ view, genes, axes, limits }: Props) {
  const project = projector(view)
  const pos = view.camera.position
  const near = [pos.x, pos.y, pos.z].map((v) => (v < 0 ? -0.5 : 0.5))
  const [x, y, z] = near
  const left = project(new Vector3(-x, y, 0)).x < project(new Vector3(x, -y, 0)).x
  const edges = [new Vector3(0, y, -z), new Vector3(x, 0, -z), new Vector3(left ? -x : x, left ? y : -y, 0)]
  const centre = project(new Vector3())
  const small = Math.min(view.width, view.height) < 405
  const steps = [0, 0.25, 0.5, 0.75, 1]
  const occupied: (Position & { radius: number })[] = []
  return (
    <g>
      {near.map((side, i) => {
        const u = (i + 1) % 3,
          v = (i + 2) % 3
        const at = (a: number, b: number) =>
          project(
            new Vector3()
              .setComponent(i, -side)
              .setComponent(u, a - 0.5)
              .setComponent(v, b - 0.5)
          )
        const corners = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]
        return (
          <g key={i}>
            <polygon
              points={corners.map((p) => p.x + ',' + p.y).join(' ')}
              fill="var(--soft)"
              fillOpacity={[0.36, 0.12, 0.69][i]}
              stroke="var(--line)"
              strokeWidth=".85"
            />
            <path
              d={steps
                .slice(1, -1)
                .map((s) => line(at(s, 0), at(s, 1)) + line(at(0, s), at(1, s)))
                .join('')}
              fill="none"
              stroke="var(--line)"
              strokeWidth=".85"
              strokeDasharray="2 3"
            />
          </g>
        )
      })}
      {edges.map((edge, i) => {
        const at = (s: number) => project(edge.clone().setComponent(i, s - 0.5))
        const start = at(0),
          end = at(1),
          mid = at(0.5)
        const dx = end.x - start.x,
          dy = end.y - start.y
        const length = Math.max(1, Math.hypot(dx, dy))
        const sign = (mid.x - centre.x) * dy - (mid.y - centre.y) * dx > 0 ? 1 : -1
        const nx = (sign * dy) / length,
          ny = (-sign * dx) / length
        const offset = (p: Point, amount: number) => ({ x: p.x + nx * amount, y: p.y + ny * amount })
        const gene = genes[axes[i]].name
        const ink = colour(axes[i])
        const tickWidth = Math.max(...steps.map((s) => fmt(limits[i] * s, 3).length)) * (small ? 5.8 : 6.4)
        const offsetTick = 9 + (Math.abs(nx) * tickWidth) / 2 + Math.abs(ny) * 4
        const label = offset(mid, offsetTick * 2 + 6)
        const labelX = clamp(label.x, 10, view.width - 10)
        const labelY = clamp(label.y, 10, view.height - 10)
        const angle = gene.length > 1 ? (Math.atan2(dy, dx) * 180) / Math.PI + (dx < 0 ? 180 : 0) : 0
        return (
          <g key={i} textAnchor="middle">
            <path d={line(start, end)} stroke={ink} strokeWidth="1.35" />
            {steps.map((s, index) => {
              if (length < 36 || ((length < 165 || small) && index % 2)) return null
              const p = at(s)
              const tick = offset(p, offsetTick)
              const radius = fmt(limits[i] * s, 3).length * 3.2
              if (
                occupied.some(
                  (a) => Math.abs(a.x - tick.x) < a.radius + radius + 6 && Math.abs(a.y - tick.y) < 13
                )
              )
                return null
              occupied.push({ ...tick, radius })
              return (
                <g key={s}>
                  <path d={line(p, offset(p, 4))} stroke={ink} />
                  <text x={tick.x} y={tick.y + 3.5} fontSize={small ? 10 : 11} fill="var(--muted)">
                    {fmt(limits[i] * s, 3)}
                  </text>
                </g>
              )
            })}
            <text
              transform={'translate(' + labelX + ' ' + labelY + ') rotate(' + angle + ')'}
              y={5}
              fill={ink}
              fontWeight="650"
              fontSize={small ? 13 : 15}
            >
              {gene}
            </text>
          </g>
        )
      })}
    </g>
  )
})
