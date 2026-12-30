import { useId, useRef, useState } from 'react'
import type { Network } from './types'
import { clamp, colour } from './presets'

type Point = { x: number; y: number }
type Node = Point & { id: string; name: string }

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

function route(a: Node, b: Node, r: number, bend: number, input: boolean) {
  if (a === b) {
    const theta = Math.atan2(130 - a.y, 150 - a.x),
      offset = Math.PI / 4
    const point = (len: number, d: number) =>
      [a.x + Math.cos(theta + d) * len, a.y + Math.sin(theta + d) * len].join(' ')
    return `M ${point(r + 2, offset)} C ${point(r * 3.6, 0.82)} ${point(r * 3.6, -0.82)} ${point(r + 10, -offset)}`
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
  return `M ${offset(a, input ? r * 0.74 : r + 2)} Q ${cx} ${cy} ${offset(b, r + 10)}`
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
  const connecting = useRef<(Point & { id: string }) | null>(null)
  const [connection, setConnection] = useState<Point | null>(null)
  const nodes: Node[] = net.genes.map((g) => (moving?.id === g.id ? { ...g, ...moving } : g))
  const inputs = new Set(net.edges.map((e) => e.from))
  for (const gene of net.genes) inputs.delete(gene.id)
  const r = Math.min(30, Math.max(11, 104 / (nodes.length + inputs.size)))
  const spacing = Math.min(2 * r + 14, 288 / Math.max(1, inputs.size))
  Array.from(inputs).forEach((id, i) => {
    nodes.push({ id, name: id, x: 150 + spacing * (i - (inputs.size - 1) / 2), y: 30 })
  })
  const source = connection && nodes.find((g) => g.id === connecting.current?.id)
  const pointer = (ev: React.PointerEvent<SVGSVGElement>) =>
    new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ev.currentTarget.getScreenCTM()!.inverse())
  const endConnection = () => {
    connecting.current = null
    setConnection(null)
  }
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
      onPointerMove={(ev) => {
        if (connecting.current) setConnection(pointer(ev))
      }}
      onPointerUp={(ev) => {
        const start = connecting.current
        if (!start) return
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return endConnection()
        const p = pointer(ev)
        const target = nodes.find((g) => !inputs.has(g.id) && Math.hypot(g.x - p.x, g.y - p.y) < r + 12)
        if (target) onConnect?.(start.id, target.id)
        endConnection()
      }}
      onPointerCancel={endConnection}
    >
      <defs>
        {['var(--ink)', 'var(--blue)'].map((c, i) => (
          <g key={i}>
            <marker
              id={id + 'a' + i}
              viewBox="0 0 14 14"
              markerUnits="userSpaceOnUse"
              refX="13"
              refY="7"
              markerWidth="14"
              markerHeight="14"
              orient="auto"
            >
              <path d="M1 1 13 7 1 13Z" fill={c} />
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
              <path d="M3 2V22" stroke={c} strokeWidth="3.5" />
            </marker>
          </g>
        ))}
      </defs>
      {connection && source && (
        <path
          d={`M ${source.x} ${source.y} L ${connection.x} ${connection.y}`}
          stroke="var(--blue)"
          strokeDasharray="4 3"
          strokeWidth="2"
          fill="none"
          pointerEvents="none"
        />
      )}
      {net.edges.map((edge, i) => {
        const a = nodes.find((g) => g.id === edge.from)!,
          b = nodes.find((g) => g.id === edge.to)!
        const other = net.edges.some((e) => e.to === edge.from && e.from === edge.to)
        const input = inputs.has(a.id)
        const bend = input
          ? clamp(b.x - a.x, -46, 46)
          : other ? 58 : net.genes.length === 3 && nodes.length === 3 ? 48 : 0
        const path = route(a, b, r, bend, input)
        const active = i === activeEdge
        const label = a.name + (edge.sign === 1 ? ' activates ' : ' represses ') + b.name
        return (
          <g
            key={label}
            className={onEdge ? 'graph-target' : ''}
            aria-label={label}
            role={onEdge ? 'button' : undefined}
            aria-pressed={onEdge ? active : undefined}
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
        const input = inputs.has(g.id)
        const c = input ? 'var(--ochre)' : colour(i)
        const picked = !input && g.id === selected
        const interactive = onGene && (!input || net.kind === 'hill')
        const select = () => onGene?.(g.id)
        return (
          <g
            key={g.id}
            transform={`translate(${g.x} ${g.y})`}
            role={interactive ? 'button' : undefined}
            aria-pressed={interactive && !input ? picked : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={'Select ' + g.name}
            className={interactive ? 'graph-target gene-node' : ''}
            onKeyDown={action(select)}
            onClick={select}
            onPointerEnter={() => onHover?.(g.id)}
            onPointerLeave={() => onHover?.()}
            onPointerDown={(ev) => {
              if (!onMove || input) return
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
            {input ? (
              <rect
                x={-r}
                y={-r * 0.74}
                width={2 * r}
                height={1.48 * r}
                rx={r * 0.23}
                fill="var(--panel)"
                stroke={c}
                strokeWidth="2.5"
              />
            ) : (
              <>
                {(picked || highlighted === g.id) && (
                  <circle r={r + 5} fill="none" stroke={c} strokeWidth="3" strokeOpacity=".32" />
                )}
                <circle r={r} stroke={c} strokeWidth="2.5" fill={picked ? c : 'var(--panel)'} />
              </>
            )}
            {onConnect && (
              <circle
                cx={r + 2}
                r={5.5}
                fill="var(--panel)"
                stroke={c}
                strokeWidth="2"
                cursor="crosshair"
                aria-label={'Drag connection from ' + g.name}
                onPointerDown={(ev) => {
                  ev.stopPropagation()
                  connecting.current = { id: g.id, x: ev.clientX, y: ev.clientY }
                  ev.currentTarget.setPointerCapture(ev.pointerId)
                }}
                onClick={(ev) => ev.stopPropagation()}
              >
                <title>Drag to a gene to add repression</title>
              </circle>
            )}
            <text
              fill={picked ? 'var(--panel)' : c}
              textAnchor="middle"
              y={r * 0.35}
              fontStyle="italic"
              fontFamily="var(--math)"
              fontSize={Math.min(r * 1.08, (2.6 * r) / g.name.length)}
              pointerEvents="none"
            >
              {g.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
