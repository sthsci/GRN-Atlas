import { useId, type ReactNode } from 'react'
import type { Axis, RecordPoint, Report, Study, Tree } from './study'
import type { Branch } from './math'
import { interpolate } from './math'
import { Hatch } from '../ink'

export const fmt = (x: number) => (Number.isFinite(x) ? Number(x.toPrecision(4)).toString() : '—')
export const pct = (x: number) => +(100 * x).toFixed(1) + '%'
export const colors: Record<string, string> = {
  candidate: 'var(--red)',
  matched: 'var(--blue)',
  uncertain: 'var(--muted)',
  equilibrium: 'var(--blue)',
  damped: 'var(--teal)',
  multistable: 'var(--ochre)',
  coexisting: '#8552ad',
  oscillatory: 'var(--red)',
  unresolved: 'var(--muted)',
  profile: 'var(--blue)',
}
const palette = ['var(--blue)', 'var(--red)', 'var(--teal)', 'var(--ochre)', '#8650ab', '#5294ce', '#c4608b']
export function color(label: string) {
  const i = Number(label.split(' ')[1]) - 1
  return colors[label] ?? palette[i % palette.length] ?? 'var(--muted)'
}

const L = 94,
  T = 25,
  W = 552,
  H = 286
function tickLabel(value: number) {
  if (value && (Math.abs(value) < 0.01 || Math.abs(value) > 10000))
    return value.toExponential(1).replace('+', '')
  return Number(value.toPrecision(3)).toString()
}
const mid = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)
function position(a: Axis, x: number) {
  return a.log
    ? (Math.log(x) - Math.log(a.lo)) / (Math.log(a.hi) - Math.log(a.lo))
    : (x - a.lo) / (a.hi - a.lo)
}

function Frame({
  xTicks,
  yTicks,
  xName,
  yName,
  h = H,
  children,
}: {
  xTicks: [number, number][]
  yTicks: [number, number][]
  xName: string
  yName: string
  h?: number
  children: ReactNode
}) {
  return (
    <svg viewBox={'0 0 688 ' + (h + 104)} aria-label={yName ? yName + ' versus ' + xName : xName} role="img">
      {xTicks.map(([u, v], i) => (
        <g key={'x' + i} transform={'translate(' + (L + u * W) + ' 0)'}>
          <line y1={T} y2={T + h + 5} stroke="var(--line)" />
          <text y={T + h + 26} textAnchor="middle">
            {tickLabel(v)}
          </text>
        </g>
      ))}
      {yTicks.map(([u, v], i) => (
        <g key={'y' + i} transform={'translate(0 ' + (T + (1 - u) * h) + ')'}>
          <line x1={L - 5} x2={L + W} stroke="var(--line)" />
          <text x={L - 9} textAnchor="end" dy={5}>
            {tickLabel(v)}
          </text>
        </g>
      ))}
      <text textAnchor="middle" x={L + W / 2} y={h + 86} className="ex-axis">
        {xName}
      </text>
      <text
        textAnchor="middle"
        transform={'translate(16 ' + (T + h / 2) + ') rotate(-90)'}
        className="ex-axis"
      >
        {yName}
      </text>
      {children}
      <path d={'M' + L + ' ' + T + 'v' + h + 'h' + W} stroke="var(--ink)" strokeWidth=".8" fill="none" />
    </svg>
  )
}

function ticks(a: Axis, n: number, discrete: boolean): [number, number][] {
  if (!discrete) return mid(4).map((u) => [u, interpolate(a.lo, a.hi, u, a.log)])
  return mid(Math.min(n - 1, 4)).map((u) => {
    const i = Math.round(u * (n - 1))
    return [(i + 0.5) / n, interpolate(a.lo, a.hi, i / (n - 1), a.log)]
  })
}
function mark(i: number, select: (i: number, preview?: boolean) => void) {
  return { onClick: () => select(i), onMouseEnter: () => select(i, true), className: 'ex-mark' }
}
function valueOf(p: RecordPoint, metric: string, gene: number) {
  const f = p.runs[0]
  if (!f) return NaN
  if (metric === 'mean') return f.mean[gene]
  if (metric === 'amplitude') return f.amplitude[gene]
  return p.observed
}
type Props = {
  s: Study
  report: Report
  index: number
  gene: number
  select: (i: number, preview?: boolean) => void
}
export function MapChart({ s, report: { points }, index, gene, select, metric }: Props & { metric: string }) {
  const hatch = useId().replace(/\W/g, '')
  const [x, y] = s.axes
  const scatter = s.mode === 'sample'
  const h = y ? H : 64
  const n = s.n
  const dx = W / n,
    dy = y ? h / n : h
  const scalar = metric !== 'behaviour' && metric !== 'direction'
  const data = points.map((p) => valueOf(p, metric, gene))
  const available = data.filter(Number.isFinite)
  const lo = available.length ? Math.min(...available) : 0,
    hi = available.length ? Math.max(...available) : 1
  const getX = (i: number, p: RecordPoint) =>
    L + (scatter ? W * position(x, p.values[0]) : ((i % n) + 0.5) * dx)
  const getY = (i: number, p: RecordPoint) =>
    T + h - (scatter ? (y ? h * position(y, p.values[1]) : h / 2) : (Math.floor(i / n) + 0.5) * dy)
  const chosen = points[index]
  const active = chosen && (
    <g pointerEvents="none" transform={'translate(' + getX(index, chosen) + ' ' + getY(index, chosen) + ')'}>
      {['var(--paper)', 'var(--ink)'].map((stroke, i) =>
        scatter ? (
          <circle key={i} r="9" fill="none" stroke={stroke} strokeWidth={4 - 2 * i} />
        ) : (
          <rect
            key={i}
            x={-dx / 2}
            y={-dy / 2}
            width={dx}
            height={dy}
            fill="none"
            stroke={stroke}
            strokeWidth={4 - 2 * i}
          />
        )
      )}
    </g>
  )
  const title = (a: Axis) => a.name + (a.log ? ' · log scale' : '')
  return (
    <>
      <Frame
        xName={title(x)}
        yName={y ? title(y) : ''}
        h={h}
        xTicks={ticks(x, n, !scatter)}
        yTicks={y ? ticks(y, n, !scatter) : []}
      >
        <defs>
          <Hatch id={hatch} gap={5} />
        </defs>
        {points.map((p, i) => {
          const v = data[i]
          const key = metric === 'direction' ? (p.direction?.status ?? 'uncertain') : p.label
          const open = scalar ? !Number.isFinite(v) : key === 'unresolved' || key === 'uncertain'
          const fill = open ? `url(#${hatch})` : scalar ? 'var(--blue)' : color(key)
          const opacity =
            scalar && Number.isFinite(v) ? 0.15 + 0.85 * (hi === lo ? 1 : (v - lo) / (hi - lo)) : 1
          return (
            <g
              key={i}
              transform={'translate(' + getX(i, p) + ' ' + getY(i, p) + ')'}
              fill={fill}
              data-series={scalar ? (i === 0 ? metric + ' · ' + fmt(lo) + ' to ' + fmt(hi) : undefined) : key}
              {...mark(i, select)}
            >
              <title>
                {p.values.map(fmt).join(', ')} · {scalar ? fmt(v) : key}
              </title>
              {scatter ? (
                <circle r="5.8" fillOpacity={opacity} stroke={open ? 'var(--muted)' : 'var(--paper)'} />
              ) : (
                <rect
                  x={-dx / 2}
                  y={-dy / 2}
                  width={dx}
                  height={dy}
                  fillOpacity={opacity}
                  stroke="var(--paper)"
                  strokeWidth="1.2"
                />
              )}
            </g>
          )
        })}
        {active}
      </Frame>
      {scalar && (
        <div className="ex-key">
          {fmt(lo)}
          <i />
          {fmt(hi)} · {metric}
          {metric === 'observed' ? ' groups' : ' for first start'}
        </div>
      )}
    </>
  )
}

export function SweepChart({ s, report: { points }, index, gene, select }: Props) {
  const series = points.map((p) => p.runs[0])
  const axis: Axis = { ...s.signal, name: 'Signal', key: 'signal', domain: 'nonnegative' }
  const top = Math.max(1e-12, ...series.map((p) => p.max[gene])) * 1.06
  const y = (val: number) => T + H * (1 - val / top)
  const x = (i: number) => L + W * position(axis, series[i].signal)
  const selected = series[index]
  const name = s.base.net.genes[gene].name
  return (
    <>
      <Frame
        xName={'Signal S' + (axis.log ? ' · log scale' : '')}
        yName={name + ' expression'}
        xTicks={ticks(axis, s.n, false)}
        yTicks={mid(4).map((u) => [u, u * top])}
      >
        {[false, true].map((down, j) => {
          const ids = series.map((_, i) => i).filter((i) => series[i].reverse === down)
          const line = (order: number[], metric: 'min' | 'max' | 'mean') =>
            order.map((i) => x(i) + ',' + y(series[i][metric][gene])).join(' ')
          const ink = down ? 'var(--red)' : 'var(--blue)'
          return (
            <g key={j} stroke={ink} fill={ink}>
              <polygon
                points={line(ids, 'min') + ' ' + line([...ids].reverse(), 'max')}
                fillOpacity=".14"
                strokeOpacity=".55"
              />
              <polyline
                data-series={down ? 'Decreasing' : 'Increasing'}
                points={line(ids, 'mean')}
                fill="none"
                strokeWidth="2.2"
                strokeDasharray={down ? '6 4' : undefined}
              />
              {ids.map((i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(series[i].mean[gene])}
                  r={i === index ? 5 : 2.4}
                  stroke="transparent"
                  strokeWidth={10}
                  {...mark(i, select)}
                >
                  <title>
                    {fmt(series[i].signal)} · {fmt(series[i].mean[gene])}
                  </title>
                </circle>
              ))}
            </g>
          )
        })}
        {selected && (
          <line
            x1={x(index)}
            x2={x(index)}
            y1={T}
            y2={T + H}
            stroke="var(--ink)"
            strokeDasharray="3 3"
            pointerEvents="none"
          />
        )}
      </Frame>
      <div className="ex-key">
        <span style={{ color: 'var(--blue)' }}>
          <b />
          Increasing
        </span>
        <span style={{ color: 'var(--red)' }}>
          <b style={{ borderTopStyle: 'dashed' }} />
          Decreasing
        </span>
        Mean and late-time range
      </div>
    </>
  )
}

export function Dendrogram({
  tree,
  index,
  select,
}: {
  tree: Tree
  index: number
  select: (i: number, preview?: boolean) => void
}) {
  const root = tree.tree
  const h = Math.max(240, root.members.length * 21 + 40)
  const y = (i: number) => 18 + ((root.members.indexOf(i) + 0.5) * (h - 36)) / root.members.length
  const x = (b: Branch) => 284 - (245 * b.height) / (root.height || 1)
  function center(b: Branch): number {
    return b.children ? (center(b.children[0]) + center(b.children[1])) / 2 : y(b.members[0])
  }
  function branch(b: Branch): ReactNode {
    const id = b.members[0]
    if (!b.children)
      return (
        <g {...mark(id, select)} transform={'translate(284 ' + y(id) + ')'}>
          <rect x={-6} y={-10} width={52} height={20} fill="transparent" />
          <circle r={id === index ? 5 : 3} fill={id === index ? 'var(--red)' : 'var(--blue)'} />
          <text x={10} dy={5}>
            {id + 1}
          </text>
        </g>
      )
    const [left, right] = b.children
    return (
      <g>
        <path
          d={'M' + x(left) + ' ' + center(left) + 'H' + x(b) + 'V' + center(right) + 'H' + x(right)}
          stroke="var(--blue)"
          fill="none"
          strokeWidth="1.3"
        />
        {branch(left)}
        {branch(right)}
      </g>
    )
  }
  const [xs, ys] = [0, 1].map((i) => Math.max(1e-12, ...tree.scores.map((row) => Math.abs(row[i]))))
  return (
    <div className="ex-sim">
      <svg viewBox="0 0 332 325" role="img" aria-label="Principal component scores">
        <path d="M40 151H315M178 17V285" stroke="var(--line)" />
        <text x="178" y="312" textAnchor="middle">
          PC1 · {pct(tree.fractions[0])}
        </text>
        <text transform="translate(18 151) rotate(-90)" textAnchor="middle">
          PC2 · {pct(tree.fractions[1])}
        </text>
        {tree.scores.map(([a, b], i) => (
          <g
            key={i}
            {...mark(i, select)}
            transform={'translate(' + (178 + (118 * a) / xs) + ' ' + (151 - (118 * b) / ys) + ')'}
          >
            <circle r={i === index ? 6 : 4} fill={i === index ? 'var(--red)' : 'var(--blue)'} />
            <text x={6} dy={-4}>
              {i + 1}
            </text>
            <title>
              {fmt(a)}, {fmt(b)}
            </title>
          </g>
        ))}
      </svg>
      <svg viewBox={'0 0 332 ' + h} role="img" aria-label="Average linkage dendrogram">
        <text x={30} y={14}>
          Distance {fmt(root.height)}
        </text>
        {branch(root)}
      </svg>
    </div>
  )
}
