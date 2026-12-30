import { lazy, Suspense, memo, useId, useMemo, useRef, useState, useEffect } from 'react'
import { bisectCenter, scaleLinear, line, contours, curveStepAfter } from 'd3'
import type { Experiment, Trace, Equilibrium, Features } from './types'
import { clamp, colour, fmt } from './presets'
import { rhs } from './engine'
import { Icon } from './ui'
import { ZoomIn, ZoomOut, Maximize2, Minimize2, RotateCcw } from 'lucide-react'
const Portrait3D = lazy(() => import('./portrait/Portrait3D'))
export type Runs = { traces: Trace[]; roots: Equilibrium[]; features: Features[] }
const path = line<number[]>()
  .x((p) => p[0])
  .y((p) => p[1])
const stepPath = line<number[]>().curve(curveStepAfter)
const high = (series: number[]) => Math.max(1e-10, series.reduce((max, v) => Math.max(v, max), 0) * 1.06)
const scale = (lo: number, hi: number, l: number, r: number) => scaleLinear().domain([lo, hi]).range([l, r])
type Axis = ReturnType<typeof scale>

function ticks(axis: Axis, count: number) {
  const magnitude = Math.max(...axis.domain().map(Math.abs))
  const format = axis.tickFormat(count, magnitude < 0.001 || magnitude >= 1e5 ? '~g' : '~f')
  return axis.ticks(count).map((v) => ({ pos: axis(v), label: format(v).replace('e+', 'e') }))
}

function leftMargin(y: Axis, count: number) {
  const digits = Math.max(2, ...ticks(y, count).map(({ label }) => label.length))
  return 34 + digits * 7
}

function usePlotSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, set] = useState(560)
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const screen = window.matchMedia('(min-width: 1011px) and (max-height: 925px)')
    const resize = () => setCompact(screen.matches)
    resize()
    screen.addEventListener('change', resize)
    const r = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) set(Math.max(245, Math.round(entry.contentRect.width)))
    })
    r.observe(ref.current!)
    return () => {
      screen.removeEventListener('change', resize)
      r.disconnect()
    }
  }, [])
  return [ref, width, compact] as const
}
function Axes({
  x,
  y,
  xlabel,
  ylabel,
  compact = false,
}: {
  x: Axis
  y: Axis
  xlabel: string
  ylabel: string
  compact?: boolean
}) {
  const [l, r] = x.range(),
    [b, t] = y.range()
  const xs = ticks(x, Math.max(3, Math.floor((r - l) / 62)))
  const ys = ticks(y, compact ? 4 : 5)
  const labelWidth = Math.max(...xs.map(({ label }) => label.length * 7))
  const spacing = xs.length > 1 ? xs[1].pos - xs[0].pos : r - l
  const stride = Math.max(1, Math.ceil((labelWidth + 10) / spacing))
  return (
    <g
      className="axes"
      fill="var(--muted)"
      textAnchor="middle"
      fontSize="11.5"
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {xs.filter((_, i) => i % stride === 0).map(({ pos, label }) => (
        <g key={pos}>
          <path d={`M${pos} ${t}V${b}`} stroke="var(--grid)" strokeWidth=".8" opacity=".54" />
          <path d={`M${pos} ${b}v4`} stroke="var(--muted)" />
          <text x={Math.min(pos, r + 16 - label.length * 3.5)} y={b + 18}>
            {label}
          </text>
        </g>
      ))}
      {ys.map(({ pos, label }) => (
        <g key={pos}>
          <path d={`M${l} ${pos}H${r}`} stroke="var(--grid)" strokeWidth=".9" />
          <path d={`M${l} ${pos}h-4`} stroke="var(--muted)" />
          <text textAnchor="end" x={l - 9} y={pos + 4}>
            {label}
          </text>
        </g>
      ))}
      <path d={`M${l} ${t}V${b}H${r}`} stroke="var(--muted)" strokeWidth=".95" fill="none" />
      <g fill="var(--ink)" fontSize={compact ? 14 : 12.5} fontWeight="500">
        <text x={(l + r) / 2} y={b + 37}>
          {xlabel}
        </text>
        <text transform={`translate(14,${(b + t) / 2}) rotate(-90)`}>{ylabel}</text>
      </g>
    </g>
  )
}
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
  const [ref, w, compact] = usePlotSize()
  const h = expand ? 450 : compact ? 218 : Math.round(clamp(w * 0.4, 235, 320))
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
    const mid = cursor === null ? (lo + hi) / 2 : tr.t[Math.min(cursor, n)] / t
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
  const y = scale(0, max, h - 45, 12).nice(5)
  const x = scale(lo * t, hi * t, leftMargin(y, 5), w - 19)
  const sample = (pixel: number) => bisectCenter(tr.t, x.invert(pixel))
  const from = Math.max(0, bisectCenter(tr.t, lo * t) - 1),
    to = Math.min(last, bisectCenter(tr.t, hi * t) + 1)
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
  const visible = markerX >= x.range()[0] && markerX <= w - 18
  const signalPath = e.signal.type === 'increasing' || e.signal.type === 'decreasing' ? path : stepPath
  const timeLabel = e.net.kind === 'hill' ? 'Time (model units)' : 'Time (units of 1/δₓ)'
  return (
    <div className="timePlot" ref={ref}>
      <div className="line-tools">
        <div className="legend">
          {e.net.genes.map((g, i) => (
            <button
              key={g.id}
              title={`${hidden.includes(g.id) ? 'Show' : 'Hide'} ${g.name}`}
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
          {showSignal && (
            <span title="Sampled input on the same scale as expression" style={{ color: 'var(--ochre)' }}>
              <svg width="19" height="12" aria-hidden="true">
                <path d="M0 6H19" stroke="currentColor" strokeWidth="2" strokeDasharray="5 3" />
              </svg>{' '}
              S
            </span>
          )}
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
          point(sample(p))
        }}
        onPointerLeave={() => point(null)}
        onPointerCancel={() => (start.current = null)}
        onPointerUp={(ev) => {
          if (span === 1) scrub?.(sample(position(ev)))
          start.current = null
        }}
      >
        <defs>
          <clipPath id={uid}>
            <rect x={x.range()[0]} y="9" width={w - 18 - x.range()[0]} height={h - 51} />
          </clipPath>
        </defs>
        <Axes x={x} y={y} xlabel={timeLabel} ylabel={showSignal ? 'Expression and input S' : 'Expression'} />
        <g clipPath={`url(#${uid})`} fill="none" strokeLinejoin="round" strokeLinecap="round">
          {showSignal && (
            <path
              d={signalPath(tr.signal.slice(from, to + 1).map((v, j) => [x(tr.t[j + from]), y(v)])) ?? ''}
              stroke="var(--ochre)"
              data-series="Sampled input S"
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
        {(cursor !== null || last < n) && visible && (
          <g>
            <path d={`M${markerX} 12V${y(0)}`} stroke="var(--muted)" strokeDasharray="4 3" />
            {showSignal && (
              <circle cx={markerX} cy={y(tr.signal[index])} r="3.5" fill="var(--ochre)" stroke="var(--panel)" />
            )}
            {tr.values[index].map(
              (v, i) =>
                !hidden.includes(e.net.genes[i].id) && (
                  <circle
                    key={i}
                    cx={markerX}
                    cy={y(v)}
                    r="4"
                    fill={colour(i)}
                    stroke="var(--panel)"
                    strokeWidth="1.5"
                  />
                )
            )}
          </g>
        )}
      </svg>
      {cursor !== null && visible && (
        <div
          className="tooltip"
          style={markerX > w / 2 ? { right: w - markerX + 12 } : { left: markerX + 12 }}
        >
          <strong>t = {fmt(tr.t[index], 7)}</strong>
          {tr.values[index].map((v, i) =>
            !hidden.includes(e.net.genes[i].id) && (
              <div className="row" key={i} style={{ color: colour(i) }}>
                <span>{e.net.genes[i].name}</span>
                <span>{fmt(v, 5)}</span>
              </div>
            )
          )}
          {showSignal && (
            <div className="row" style={{ color: 'var(--ochre)' }}>
              <span>S</span>
              <span>{fmt(tr.signal[index], 5)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
type FieldProps = {
  e: Experiment
  x: Axis
  y: Axis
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
    if (v[i] === 0 && v[j] === 0) return null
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
  const speeds = fast > slow
    ? Array.from({ length: 7 }, (_, k) => slow + ((k + 0.5) * (fast - slow)) / 7)
    : []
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
      {speeds.map((v, k) => (
        <path key={k} d={level(speed, v)} fill="none" stroke="var(--blue)" strokeWidth=".85" opacity=".23" />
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
          data-series={e.net.genes[idx].name + ' nullcline'}
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
      ))}
    </g>
  )
}
export type PhaseMode = { spatial: boolean; setSpatial: (on: boolean) => void }
type PhaseProps = Linked & {
  run: number
  setInitial: (i: number, j: number, x: number, y: number) => void
  mode: PhaseMode
  scrub: (frame: number) => void
}
type Axes3 = [number, number, number]
const selectors = ['Horizontal gene', 'Vertical gene', 'Depth gene']

export function Phase(props: PhaseProps) {
  const {
    e,
    mode: { spatial, setSpatial },
  } = props
  const genes = e.net.genes
  const [axes, setAxes] = useState<Axes3>([0, 1, 2])
  const three = spatial && genes.length >= 3
  function choose(axis: number, gene: number) {
    const next: Axes3 = [...axes]
    const other = axes.indexOf(gene)
    if (other !== -1) next[other] = axes[axis]
    next[axis] = gene
    setAxes(next)
  }
  return (
    <div className="phase">
      <div className="row">
        <h3>Phase portrait</h3>
        <div className="tools phase-select">
          {axes.slice(0, three ? 3 : 2).map((value, k) => (
            <select
              aria-label={selectors[k]}
              key={k}
              value={value}
              onChange={(ev) => choose(k, +ev.target.value)}
            >
              {genes.map((g, i) => (
                <option value={i} key={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          ))}
          {genes.length >= 3 && (
            <button
              type="button"
              aria-pressed={three}
              className={'tiny ' + (three ? 'active' : '')}
              title={three ? 'Return to 2D' : 'Orbit three genes in 3D'}
              onClick={() => setSpatial(!three)}
            >
              3D
            </button>
          )}
        </div>
      </div>
      {three ? (
        <Suspense fallback={<p className="hint">Preparing 3D view…</p>}>
          <Portrait3D
            traces={props.runs.traces}
            genes={genes}
            axes={axes}
            frame={props.frame}
            scrub={props.scrub}
            run={props.run}
          />
        </Suspense>
      ) : (
        <PhasePlane {...props} i={axes[0]} j={axes[1]} />
      )}
    </div>
  )
}

function PhasePlane({ e, runs, frame, run, setInitial, i, j }: PhaseProps & { i: number; j: number }) {
  const [ref, w, compact] = usePlotSize()
  const h = compact ? 208 : 268
  const genes = e.net.genes
  const uid = useId().replace(/\W/g, '')
  const field = genes.length === 2 && e.signal.type === 'constant' && !e.net.pythonOnly
  const max = (axis: number) =>
    high([
      ...runs.traces.flatMap((t) => t.values.map((v) => v[axis])),
      ...(field ? runs.roots.map((r) => r.x[axis]) : []),
    ])
  const y = scale(0, max(j), h - 45, 10).nice(4)
  const left = leftMargin(y, 4)
  const x = scale(0, max(i), left, w - 18).nice(5)
  return (
    <div ref={ref}>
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
          if (p.x >= left && p.y <= y.range()[0] && p.y >= y.range()[1] && p.x <= w - 18)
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
        <Axes compact x={x} y={y} xlabel={genes[i].name} ylabel={genes[j].name} />
        {field && <Field e={e} x={x} y={y} i={i} j={j} />}
        {runs.traces.map((tr, k) => {
          const pts = tr.values.slice(0, frame + 1).map((v) => [x(v[i]), y(v[j])])
          const last = pts.length - 1
          const coordinates = (p: number) =>
            `${genes[i].name} = ${fmt(tr.values[p][i], 5)}, ${genes[j].name} = ${fmt(tr.values[p][j], 5)}`
          const mid = Math.floor(pts.length * 0.38)
          return (
            <g key={k} opacity={k === run ? 1 : 0.35}>
              <path
                d={path(pts) ?? ''}
                stroke="var(--blue)"
                fill="none"
                strokeWidth={k === run ? 2.2 : 1.5}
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
                r="4"
                fill="var(--panel)"
                stroke="var(--teal)"
                strokeWidth="2"
              >
                <title>{`Initial state · ${coordinates(0)}`}</title>
              </circle>
              <circle
                cx={pts[last][0]}
                cy={pts[last][1]}
                r="4.5"
                fill="var(--red)"
                stroke="var(--panel)"
                strokeWidth="1.5"
              >
                <title>{`t = ${fmt(tr.t[last], 5)} · ${coordinates(last)}`}</title>
              </circle>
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
              fill={r.stability === 'stable' ? 'var(--ink)' : 'var(--panel)'}
            >
              <title>{`${r.stability} · ${r.x.map((v) => fmt(v)).join(', ')}`}</title>
            </circle>
          ))}
      </svg>
      <p className="hint">
        {field
          ? 'Contours of flow speed (log) · dashed nullclines · filled roots are stable. '
          : genes.length > 2
            ? '2D projection. '
            : ''}
        Click to set initial levels.
      </p>
    </div>
  )
}
