import { memo, useId, useMemo, useRef, useState, useEffect } from 'react'
import { scaleLinear, line, contours } from 'd3'
import type { Experiment, Trace, Equilibrium, Features } from './types'
import { clamp, colour, fmt } from './presets'
import { rhs } from './engine'
import { Icon } from './ui'
import { ZoomIn, ZoomOut, Maximize2, Minimize2, RotateCcw } from 'lucide-react'
export type Runs = { traces: Trace[]; roots: Equilibrium[]; features: Features[] }
const path = line<number[]>()
  .x((p) => p[0])
  .y((p) => p[1])
const high = (series: number[]) => Math.max(1e-10, series.reduce((max, v) => Math.max(v, max), 0) * 1.06)
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, set] = useState(560)
  useEffect(() => {
    const r = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) set(Math.max(245, Math.round(entry.contentRect.width)))
    })
    r.observe(ref.current!)
    return () => r.disconnect()
  }, [])
  return [ref, width] as const
}
function Axes({
  x,
  y,
  xlabel,
  ylabel,
  compact = false,
}: {
  x: ReturnType<typeof scale>
  y: ReturnType<typeof scale>
  xlabel: string
  ylabel: string
  compact?: boolean
}) {
  const [l, r] = x.range(),
    [b, t] = y.range()
  return (
    <g className="axes" fill="var(--muted)" textAnchor="middle" fontSize="11.5">
      {x.ticks(Math.max(3, Math.floor((r - l) / 66))).map((v) => (
        <g key={v}>
          <path d={`M${x(v)} ${t}V${b}`} stroke="var(--grid)" strokeDasharray="3 4" />
          <text x={x(v)} y={b + 17}>
            {fmt(v, 4)}
          </text>
        </g>
      ))}
      {y.ticks(compact ? 4 : 5).map((v) => (
        <g key={v}>
          <path d={`M${l} ${y(v)}H${r}`} stroke="var(--grid)" strokeDasharray="3 4" />
          <text textAnchor="end" x={l - 9} y={y(v) + 4}>
            {fmt(v, 4)}
          </text>
        </g>
      ))}
      <path d={`M${l} ${t}V${b}H${r}`} stroke="var(--muted)" fill="none" />
      <g fill="var(--ink)" fontSize="12.5">
        <text x={(l + r) / 2} y={b + 36}>
          {xlabel}
        </text>
        <text transform={`translate(14,${(b + t) / 2}) rotate(-90)`}>{ylabel}</text>
      </g>
    </g>
  )
}
const scale = (lo: number, hi: number, l: number, r: number) => scaleLinear().domain([lo, hi]).range([l, r])
interface Linked {
  e: Experiment
  runs: Runs
  frame: number
  focus?: string
}
export function TimePlot({
  e,
  runs,
  frame,
  focus,
  hover,
  scrub,
  showSignal,
  expand,
  toggle,
  run = 0,
}: Linked & {
  hover?: (name?: string) => void
  scrub?: (i: number) => void
  showSignal?: boolean
  expand?: boolean
  toggle?: () => void
  run?: number
}) {
  const [ref, w] = useWidth()
  const h = expand ? 450 : Math.round(clamp(w * 0.4, 235, 320))
  const uid = useId().replace(/\W/g, ''),
    [hidden, hide] = useState<string[]>([])
  const [cursor, point] = useState<number | null>(null)
  const [view, change] = useState<[number, number]>([0, 1])
  const start = useRef<number | null>(null)
  const tr = runs.traces[run] ?? runs.traces[0],
    n = tr.t.length - 1,
    t = tr.t[n]
  const last = clamp(frame, 0, n)
  const [lo, hi] = view,
    span = hi - lo
  const zoom = (factor: number) => {
    const mid = cursor === null ? (lo + hi) / 2 : cursor / n
    const delta = clamp(factor * span, Math.min(1, 10 / n), 1)
    const a = clamp(mid - delta / 2, 0, 1 - delta)
    change([a, a + delta])
  }
  const dataMax = useMemo(
    () =>
      high(
        runs.traces.flatMap((a) =>
          a.values.map((row) => Math.max(...row.filter((_, i) => !hidden.includes(e.net.genes[i].id))))
        )
      ),
    [runs, e, hidden]
  )
  const max = showSignal ? Math.max(dataMax, high(tr.signal)) : dataMax
  const x = scale(lo * t, hi * t, max < 0.1 ? 76 : 52, w - 19)
  const y = scale(0, max, h - 43, 12).nice(5)
  const from = Math.max(0, Math.floor(lo * n) - 1),
    to = Math.min(last, Math.ceil(hi * n) + 1)
  const lines = useMemo(
    () =>
      runs.traces.map((a) =>
        e.net.genes.map(
          (_, j) => path(a.values.slice(from, to + 1).map((row, i) => [x(a.t[i + from]), y(row[j])])) ?? ''
        )
      ),
    [runs, e, from, to, lo, hi, max, w, h]
  )
  const index = cursor === null ? last : clamp(cursor, 0, last)
  const position = (ev: React.PointerEvent<SVGSVGElement>) =>
    clamp(
      ((ev.clientX - ev.currentTarget.getBoundingClientRect().left) * w) /
        ev.currentTarget.getBoundingClientRect().width,
      x.range()[0],
      w - 19
    )
  const markerX = x(tr.t[index])
  return (
    <div className="timePlot" ref={ref}>
      <div className="line-tools">
        <div className="legend">
          {e.net.genes.map((g, i) => (
            <button
              key={g.id}
              onPointerEnter={() => hover?.(g.id)}
              onPointerLeave={() => hover?.()}
              className={hidden.includes(g.id) ? 'faint' : ''}
              aria-pressed={!hidden.includes(g.id)}
              onClick={() =>
                hide((prev) => (prev.includes(g.id) ? prev.filter((v) => v !== g.id) : [...prev, g.id]))
              }
            >
              <b style={{ background: colour(i) }} />
              {g.name}
            </button>
          ))}
          {showSignal && <span>┄ S</span>}
        </div>
        <div className="tools">
          {span < 1 && (
            <Icon label="Reset zoom" onClick={() => change([0, 1])}>
              <RotateCcw />
            </Icon>
          )}
          <Icon label="Zoom out" disabled={span >= 1} onClick={() => zoom(2)}>
            <ZoomOut />
          </Icon>
          <Icon label="Zoom in" disabled={span <= 10 / n} onClick={() => zoom(0.5)}>
            <ZoomIn />
          </Icon>
          {toggle && (
            <Icon label={expand ? 'Restore plots' : 'Expand time series'} onClick={toggle}>
              {expand ? <Minimize2 /> : <Maximize2 />}
            </Icon>
          )}
        </div>
      </div>
      <svg
        data-figure="time"
        role="img"
        aria-label="Expression over time"
        viewBox={`0 0 ${w} ${h}`}
        className="data-plot"
        onPointerDown={(ev) => {
          start.current = position(ev)
          ev.currentTarget.setPointerCapture(ev.pointerId)
        }}
        onPointerMove={(ev) => {
          const p = position(ev)
          if (start.current !== null && span < 1) {
            const a = clamp(lo - (x.invert(p) - x.invert(start.current)) / t, 0, 1 - span)
            change([a, a + span])
            start.current = p
          }
          point(clamp(Math.round(x.invert(p) / e.settings.dt), 0, n))
        }}
        onPointerLeave={() => point(null)}
        onPointerCancel={() => (start.current = null)}
        onPointerUp={(ev) => {
          if (span === 1) scrub?.(clamp(Math.round(x.invert(position(ev)) / e.settings.dt), 0, n))
          start.current = null
        }}
      >
        <defs>
          <clipPath id={uid}>
            <rect x={x.range()[0]} y="9" width={w - 18 - x.range()[0]} height={h - 49} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xlabel="Time (t)" ylabel="Expression" />
        <g clipPath={`url(#${uid})`} fill="none" strokeLinejoin="round" strokeLinecap="round">
          {showSignal && (
            <path
              d={path(tr.signal.slice(from, to + 1).map((v, j) => [x(tr.t[j + from]), y(v)])) ?? ''}
              stroke="var(--ochre)"
              data-series="Input S"
              strokeDasharray="5 4"
              strokeWidth="1.7"
            />
          )}
          {lines.map((row, j) =>
            row.map((d, i) => (
              <path
                key={j + '-' + i}
                data-series={
                  j === run && !hidden.includes(e.net.genes[i].id) ? e.net.genes[i].name : undefined
                }
                d={d}
                stroke={colour(i)}
                strokeWidth={focus === e.net.genes[i].id ? 3 : 2.2}
                opacity={
                  hidden.includes(e.net.genes[i].id)
                    ? 0
                    : focus && focus !== e.net.genes[i].id
                      ? 0.22
                      : j === run
                        ? 1
                        : 0.26
                }
                strokeDasharray={j === run ? undefined : '5 3'}
              />
            ))
          )}
        </g>
        {(cursor !== null || last < n) && markerX >= x.range()[0] && markerX <= w - 18 && (
          <g>
            <path d={`M${markerX} 10V${y(0)}`} stroke="var(--muted)" strokeDasharray="4 3" />
            {tr.values[index].map(
              (v, i) =>
                !hidden.includes(e.net.genes[i].id) && (
                  <circle
                    key={i}
                    cx={markerX}
                    cy={y(v)}
                    r="4"
                    fill={colour(i)}
                    stroke="var(--paper)"
                    strokeWidth="1.5"
                  />
                )
            )}
          </g>
        )}
      </svg>
      {cursor !== null && (
        <div className="tooltip" style={{ left: clamp(markerX + 12, 0, w - 138) }}>
          t = {fmt(tr.t[index], 5)}
          {tr.values[index].map((v, i) => (
            <div key={i} style={{ color: colour(i) }}>
              {e.net.genes[i].name} &nbsp; {fmt(v, 5)}
            </div>
          ))}
          {showSignal && <div>S &nbsp;{fmt(tr.signal[index])}</div>}
        </div>
      )}
    </div>
  )
}
type FieldProps = {
  e: Experiment
  x: ReturnType<typeof scale>
  y: ReturnType<typeof scale>
  i: number
  j: number
}
const extent = ({ x, y, i, j }: FieldProps) => [i, j, x.domain(), x.range(), y.domain(), y.range()].join()
const Field = memo(FlowField, (a, b) => a.e === b.e && extent(a) === extent(b))
function FlowField({ e, x, y, i, j }: FieldProps) {
  const f = rhs(e.net),
    n = 140
  const [l, r] = x.range(),
    [b, t] = y.range()
  const at = (a: number, c: number) =>
    f(i === 0 ? [x.invert(a), y.invert(c)] : [y.invert(c), x.invert(a)], e.signal.level)
  const vectors = Array.from({ length: 12 * 8 }, (_, k) => {
    const a = l + (((k % 12) + 0.5) * (r - l)) / 12,
      c = t + ((Math.floor(k / 12) + 0.5) * (b - t)) / 8
    const v = at(a, c)
    const ang = (Math.atan2(y(v[j]) - y(0), x(v[i]) - x(0)) * 180) / Math.PI
    return (
      <path
        key={k}
        transform={`translate(${a} ${c}) rotate(${ang})`}
        d="M-5 0h10m-3 -2L5 0 2 2"
        stroke="var(--muted)"
        opacity=".46"
        strokeWidth=".85"
        fill="none"
      />
    )
  })
  const values = Array.from({ length: n * n }, (_, k) =>
    at(l + ((r - l) * ((k % n) + 0.5)) / n, t + ((b - t) * (Math.floor(k / n) + 0.5)) / n)
  )
  const speed = values.map((v) => Math.log10(Math.hypot(...v) + 1e-12))
  const ranked = [...speed].sort((p, q) => p - q)
  const [slow, fast] = [0.01, 0.99].map((q) => ranked[Math.floor(q * (ranked.length - 1))])
  const speeds = Array.from({ length: 9 }, (_, k) => slow + ((k + 0.5) * (fast - slow)) / 9)
  function level(field: number[], threshold: number) {
    const shape = contours().size([n, n]).thresholds([threshold])(field)[0]
    return shape.coordinates
      .flatMap((poly) =>
        poly.map((ring) => {
          let pen = false
          return ring
            .map(([u, v]) => {
              if (u <= 0 || v <= 0 || u >= n || v >= n) {
                pen = false
                return ''
              }
              const cmd = pen ? 'L' : 'M'
              pen = true
              return cmd + (l + ((r - l) * u) / n).toFixed(1) + ',' + (t + ((b - t) * v) / n).toFixed(1)
            })
            .join('')
        })
      )
      .join('')
  }
  return (
    <g>
      {speeds.map((v) => (
        <path key={v} d={level(speed, v)} fill="none" stroke="var(--blue)" strokeWidth=".9" opacity=".34" />
      ))}
      {vectors}
      {[i, j].map((idx) => (
        <path
          key={idx}
          d={level(
            values.map((v) => v[idx]),
            0
          )}
          fill="none"
          stroke={colour(idx)}
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
      ))}
    </g>
  )
}
export function Phase({
  e,
  runs,
  frame,
  setInitial,
  run = 0,
}: Linked & { setInitial: (i: number, j: number, x: number, y: number) => void; run?: number }) {
  const [ref, w] = useWidth(),
    h = 268
  const [a, chooseA] = useState(0),
    [b, chooseB] = useState(1)
  const genes = e.net.genes
  const i = a < genes.length ? a : 0,
    j = b < genes.length && b !== i ? b : i === 0 ? 1 : 0
  const uid = useId().replace(/\W/g, '')
  const [three, toggle] = useState(false)
  const z = genes.length === 3 && three ? 3 - i - j : -1
  const [angle, rotate] = useState(0.7)
  const field = genes.length === 2 && e.signal.type === 'constant'
  const max = (axis: number) =>
    high([
      ...runs.traces.flatMap((t) => t.values.map((v) => v[axis])),
      ...(field ? runs.roots.map((r) => r.x[axis]) : []),
    ])
  const project = (v: number[]) =>
    z === -1
      ? [v[i], v[j]]
      : [
          v[i] * Math.cos(angle) - v[j] * Math.sin(angle),
          v[z] - 0.32 * (v[i] * Math.sin(angle) + v[j] * Math.cos(angle)),
        ]
  const projected = z === -1 ? [] : runs.traces.flatMap((tr) => tr.values.map(project))
  const bound = (axis: number, sign: number) =>
    projected.reduce((m, v) => Math.max(m, sign * v[axis]), 0) * 1.1
  const left = z === -1 && max(j) < 0.1 ? 75 : 55
  const x = scale(z !== -1 ? -bound(0, -1) : 0, z === -1 ? max(i) : bound(0, 1) || 1, left, w - 18).nice(5)
  const y = scale(z !== -1 ? -bound(1, -1) : 0, z === -1 ? max(j) : bound(1, 1) || 1, h - 43, 9).nice(4)
  const select = (
    axis: number,
    other: number,
    set: (k: number) => void,
    swap: (k: number) => void,
    label: string
  ) => (
    <select
      value={axis}
      aria-label={label}
      onChange={(ev) => {
        const k = +ev.target.value
        if (k === other) swap(axis)
        set(k)
      }}
    >
      {genes.map((g, k) => (
        <option value={k} key={g.id}>
          {g.name}
        </option>
      ))}
    </select>
  )
  return (
    <div ref={ref} className="phase">
      <div className="row">
        <h3>Phase portrait</h3>
        <div className="tools">
          {select(i, j, chooseA, chooseB, 'Horizontal gene')}
          <span>×</span>
          {select(j, i, chooseB, chooseA, 'Vertical gene')}
          {genes.length === 3 && (
            <button className={'tiny ' + (three ? 'active' : '')} onClick={() => toggle(!three)}>
              3D
            </button>
          )}
        </div>
      </div>
      <svg
        className="data-plot"
        viewBox={`0 0 ${w} ${h}`}
        data-figure="phase"
        role="img"
        aria-label="Phase portrait"
        onClick={(ev) => {
          const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
            ev.currentTarget.getScreenCTM()!.inverse()
          )
          if (z === -1 && p.x >= left && p.y <= h - 43 && p.y >= 9 && p.x <= w - 18)
            setInitial(i, j, +x.invert(p.x).toPrecision(4), +y.invert(p.y).toPrecision(4))
        }}
      >
        <defs>
          <marker
            id={uid}
            viewBox="0 0 10 10"
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="5"
            orient="auto"
          >
            <path d="M0 0L10 5 0 10Z" fill="var(--blue)" />
          </marker>
        </defs>
        <Axes
          compact
          x={x}
          y={y}
          xlabel={z === -1 ? genes[i].name : 'Rotated axis 1'}
          ylabel={z === -1 ? genes[j].name : 'Rotated axis 2'}
        />
        {field && <Field e={e} x={x} y={y} i={i} j={j} />}
        {runs.traces.map((tr, k) => {
          const pts = tr.values.slice(0, frame + 1).map((v) => {
            const [a, b] = project(v)
            return [x(a), y(b)]
          })
          const mid = Math.floor(pts.length * 0.38)
          return (
            <g key={k} opacity={k === run ? 1 : 0.35}>
              <path
                d={path(pts) ?? ''}
                stroke="var(--blue)"
                fill="none"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {mid > 0 && (
                <path
                  d={path(pts.slice(mid - 1, mid + 1)) ?? ''}
                  stroke="var(--blue)"
                  strokeWidth="1.8"
                  markerEnd={`url(#${uid})`}
                />
              )}
              <circle
                cx={pts[0][0]}
                cy={pts[0][1]}
                r="3.7"
                fill="var(--paper)"
                stroke="var(--blue)"
                strokeWidth="1.6"
              />
              <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r="4" fill="var(--red)" stroke="var(--paper)" />
            </g>
          )
        })}
        {field &&
          runs.roots.map((r, k) => (
            <circle
              key={k}
              cx={x(r.x[i])}
              cy={y(r.x[j])}
              r="4"
              stroke="var(--ink)"
              strokeWidth="1.7"
              fill={r.stability === 'stable' ? 'var(--ink)' : 'var(--paper)'}
            >
              <title>
                {r.stability} · {r.x.map((v) => fmt(v)).join(', ')}
              </title>
            </circle>
          ))}
      </svg>
      {z !== -1 ? (
        <label>
          Rotate projection
          <input
            type="range"
            aria-label="Azimuth"
            min={0}
            max={6.28}
            step={0.01}
            value={angle}
            onChange={(ev) => rotate(+ev.target.value)}
          />
        </label>
      ) : (
        <p className="hint">
          {field
            ? 'Contours of flow speed (log) · dashed nullclines · filled roots are stable. '
            : genes.length > 2
              ? '2D projection. '
              : ''}
          Click to set initial levels.
        </p>
      )}
    </div>
  )
}
