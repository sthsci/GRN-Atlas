import { useId, useRef, useState } from 'react'
import type { Network } from './types'
import { clamp, colour, edgeName } from './presets'
import { cutPaper, tone } from './ink'
type Point = { x: number; y: number }
interface GraphProps {
  net: Network
  selected?: string
  highlighted?: string
  activeEdge?: number
  onGene?: (id: string) => void
  onEdge?: (index: number) => void
  onMove?: (id: string, p: Point) => void
  onHover?: (id?: string) => void
  onConnect?: (from: string, to: string) => void
}
function route(a: Point, b: Point, r: number, bend: number, loop: boolean) {
  if (loop) {
    const theta = Math.atan2(130 - a.y, 150 - a.x),
      offset = Math.PI / 4
    const point = (len: number, d: number) =>
      [a.x + Math.cos(theta + d) * len, a.y + Math.sin(theta + d) * len].join(' ')
    return `M ${point(r, offset)} C ${point(r * 3.6, 0.82)} ${point(r * 3.6, -0.82)} ${point(r + 8, -offset)}`
  }
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1
  const cx = (a.x + b.x) / 2 + (dy * bend) / len,
    cy = (a.y + b.y) / 2 - (dx * bend) / len
  const offset = (p: Point, radius: number) => {
    const k = radius / (Math.hypot(cx - p.x, cy - p.y) || 1)
    return [p.x + k * (cx - p.x), p.y + k * (cy - p.y)].join(' ')
  }
  return `M ${offset(a, r + 3)} Q ${cx} ${cy} ${offset(b, r + 10)}`
}
export function Graph({
  net,
  selected,
  activeEdge,
  highlighted,
  onGene,
  onEdge,
  onMove,
  onHover,
  onConnect,
}: GraphProps) {
  const id = useId().replace(/\W/g, '')
  const drag = useRef<{ id: string; x: number; y: number } | null>(null)
  const [moving, move] = useState<(Point & { id: string }) | null>(null)
  const connecting = useRef<string | null>(null)
  const [connection, setConnection] = useState<Point | null>(null)
  const nodes = net.genes.map((g) => (moving?.id === g.id ? { ...g, ...moving } : g))
  const inputs = [...new Set(net.edges.filter(e => !net.genes.some(g => g.id === e.from)).map(e => e.from))]
  inputs.forEach((id, i) => nodes.push({ id, x: 150 + 50 * (i - (inputs.length-1)/2), y: 30, name: id, initial: 0, basal: 0, rate: 0, decay: 0 }))
  const r = Math.min(30, Math.max(11, 104 / nodes.length))
  const ink = (g: Point & { id: string }, i: number) => (g.id === 'S' ? 'var(--ochre)' : colour(i))
  const action = (fn: () => void) => (ev: React.KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault()
      fn()
    }
  }
  return (
    <svg
      className="network"
      viewBox="0 0 300 260"
      aria-label={net.name + ' network'}
      role={onGene ? 'group' : 'img'}
      onPointerMove={ev => {
        if (!connecting.current) return
        const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ev.currentTarget.getScreenCTM()!.inverse())
        setConnection({x:p.x,y:p.y})
      }}
      onPointerUp={ev => {
        if (!connecting.current) return
        const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ev.currentTarget.getScreenCTM()!.inverse())
        const target = nodes.find(g => !inputs.includes(g.id) && Math.hypot(g.x-p.x,g.y-p.y) < r+12)
        if (target) onConnect?.(connecting.current, target.id)
        connecting.current = null; setConnection(null)
      }}
      onPointerCancel={() => {connecting.current = null; setConnection(null)}}
    >
      <defs>
        {['var(--ink)', 'var(--blue)'].map((c, i) => (
          <g key={i}>
            <marker
              id={id + 'a' + i}
              viewBox="0 0 12 14"
              markerUnits="userSpaceOnUse"
              refX="10"
              refY="7"
              markerWidth="13"
              markerHeight="14"
              orient="auto"
            >
              <path d="M0,1 L11,7 L0,13 L3,7 Z" fill={c} />
            </marker>
            <marker
              id={id + 'r' + i}
              viewBox="0 0 6 24"
              markerUnits="userSpaceOnUse"
              refX="3"
              refY="12"
              markerWidth="6"
              markerHeight="24"
              orient="auto"
            >
              <path d="M3,2V22" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
            </marker>
          </g>
        ))}
      </defs>
      <g className="engraving">
        {nodes.map((g, i) => (
          <path
            key={g.id}
            d={cutPaper(i, r)}
            transform={`translate(${g.x + r * 0.3} ${g.y + r * 0.2}) scale(1.02 .96)`}
            style={{ fill: tone(32, ink(g, i)) }}
          />
        ))}
      </g>
      {connection && connecting.current && <path d={`M ${nodes.find(g=>g.id===connecting.current)!.x} ${nodes.find(g=>g.id===connecting.current)!.y} L ${connection.x} ${connection.y}`} stroke="var(--blue)" strokeDasharray="4 3" fill="none" pointerEvents="none" />}
      {net.edges.map((edge, i) => {
        const a = nodes.find((g) => g.id === edge.from)!,
          b = nodes.find((g) => g.id === edge.to)!
        const other = net.edges.some((e) => e.to === edge.from && e.from === edge.to)
        const bend = other ? 58 : net.genes.length === 3 && nodes.length === 3 ? 48 : 0
        const path = route(a, b, r, bend, a === b),
          active = i === activeEdge
        const label = edgeName(net, edge)
        return (
          <g
            key={label}
            className={onEdge ? 'graph-target' : ''}
            aria-label={label}
            role={onEdge ? 'button' : undefined}
            tabIndex={onEdge ? 0 : undefined}
            onClick={() => onEdge?.(i)}
            onKeyDown={action(() => onEdge?.(i))}
          >
            <title>{label}</title>
            <path d={path} stroke="transparent" fill="none" strokeWidth="20" />
            <path
              d={path}
              stroke={active ? 'var(--blue)' : 'var(--ink)'}
              fill="none"
              strokeWidth={active ? 3 : 2.4}
              markerEnd={`url(#${id}${edge.sign === 1 ? 'a' : 'r'}${active ? 1 : 0})`}
            />
          </g>
        )
      })}
      {nodes.map((g, i) => {
        const c = ink(g, i)
        const picked = g.id === selected || highlighted === g.id
        const interactive = onGene && (g.id !== 'S' || net.kind === 'hill')
        const select = () => onGene?.(g.id)
        return (
          <g
            key={g.id}
            transform={`translate(${g.x} ${g.y})`}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={'Select ' + g.name}
            className={interactive ? 'graph-target gene-node' : ''}
            onKeyDown={action(select)}
            onClick={select}
            onPointerEnter={() => onHover?.(g.id)}
            onPointerLeave={() => onHover?.()}
            onPointerDown={(ev) => {
              if (!onMove || inputs.includes(g.id)) return
              const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
                ev.currentTarget.getScreenCTM()!.inverse()
              )
              drag.current = { id: g.id, x: p.x, y: p.y }
              ev.currentTarget.setPointerCapture(ev.pointerId)
            }}
            onPointerMove={(ev) => {
              if (!drag.current || g.id !== drag.current.id) return
              const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
                ev.currentTarget.ownerSVGElement!.getScreenCTM()!.inverse()
              )
              move({
                id: g.id,
                x: clamp(p.x - drag.current.x, r + 7, 293 - r),
                y: clamp(p.y - drag.current.y, r + 6, 252 - r),
              })
            }}
            onPointerUp={() => {
              if (moving && onMove) onMove(moving.id, moving)
              drag.current = null
              move(null)
            }}
            onPointerCancel={() => {
              drag.current = null
              move(null)
            }}
          >
            {picked && <path d={cutPaper(i, r + 5)} fill="none" stroke={c} strokeWidth="1.4" />}
            <path className="cut" d={cutPaper(i, r)} fill={c} />
            {onConnect && <circle cx={r+3} cy={0} r={6} fill="var(--paper)" stroke={c} strokeWidth={2}
              aria-label={'Drag connection from '+g.name}
              onPointerDown={ev => { ev.stopPropagation(); connecting.current=g.id; ev.currentTarget.setPointerCapture(ev.pointerId) }}
              onClick={ev=>ev.stopPropagation()} />}
            <text
              fill="var(--paper)"
              textAnchor="middle"
              y={r * 0.35}
              fontStyle="italic"
              fontFamily="var(--math)"
              fontSize={Math.min(r * 1.12, (2.9 * r) / g.name.length)}
            >
              {g.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
