import { useMemo, useState } from 'react'
import { line, scaleLinear, scaleLog } from 'd3'
import { fmt, clamp } from '../presets'
import type { Profile, Direction, Sample } from './data'
import type { Trace } from '../types'

const width = 470,
  left = 70,
  right = width - 24,
  top = 21,
  bottom = 174
const ink = { up: 'var(--blue)', down: 'var(--red)' }
const compact = (x: number) =>
  x === 0 ? '0' : x < 0.001 || x >= 1e4 ? x.toExponential(1).replace('.0e', 'e') : fmt(x, 3)

function Axes({
  x,
  y,
  label,
}: {
  x: ReturnType<typeof scaleLinear<number, number>> | ReturnType<typeof scaleLog<number, number>>
  y: ReturnType<typeof scaleLinear<number, number>>
  label: string
}) {
  const ticks =
    'base' in x ? Array.from({ length: 5 }, (_, i) => x.invert(left + (i * (right - left)) / 4)) : x.ticks(5)
  return (
    <g fontSize="12" fill="var(--muted)">
      {y.ticks(4).map((v) => (
        <g key={v}>
          <path d={'M' + left + ' ' + y(v) + 'H' + right} stroke="var(--line)" strokeDasharray="3 4" />
          <text x={left - 9} y={y(v) + 4} textAnchor="end">
            {compact(v)}
          </text>
        </g>
      ))}
      <path d={'M' + left + ' ' + top + 'V' + bottom + 'H' + right} stroke="currentColor" fill="none" />
      {ticks.map((v) => (
        <text key={v} textAnchor="middle" x={x(v)} y={bottom + 19}>
          {compact(v)}
        </text>
      ))}
      <text textAnchor="middle" x={(left + right) / 2} y={bottom + 40} fill="var(--ink)">
        {label}
      </text>
    </g>
  )
}

export function ResponsePlot({
  profile,
  index,
  direction = 'up',
  reveal = true,
  select,
}: {
  profile: Profile
  index: number
  direction?: Direction
  reveal?: boolean
  select?: (i: number) => void
}) {
  const { up } = profile
  const domain = [up[0].s, up.at(-1)!.s]
  const x = scaleLog().domain(domain).range([left, right])
  const series: Direction[] = reveal ? ['up', 'down'] : ['up']
  const peak = Math.max(1e-10, ...series.flatMap((d) => profile[d].map((v) => v.amplitude)))
  const y = scaleLinear()
    .domain([0, peak * 1.08])
    .nice(4)
    .range([bottom, top])
  const curve = line<Sample>()
    .x((d) => x(d.s))
    .y((d) => y(d.amplitude))
  const settled = line<Sample>()
    .defined((d) => d.settled)
    .x((d) => x(d.s))
    .y((d) => y(d.amplitude))
  const selected = profile[direction][index]
  return (
    <svg
      viewBox="0 0 470 224"
      className={'at-plot' + (select ? ' at-interactive' : '')}
      role="img"
      aria-label={
        reveal ? 'X amplitude on increasing and decreasing sweeps' : 'X amplitude on increasing sweep'
      }
      onClick={(ev) => {
        if (!select) return
        const r = ev.currentTarget.getBoundingClientRect()
        const location = (((ev.clientX - r.left) * width) / r.width - left) / (right - left)
        select(Math.round(clamp(location, 0, 1) * (up.length - 1)))
      }}
    >
      <Axes x={x} y={y} label="Inducer S · log scale" />
      {series.map((d) => (
        <g key={d} stroke={ink[d]} fill="none">
          <path d={curve(profile[d]) ?? ''} strokeWidth="0.9" strokeDasharray="1.5 2.5" />
          <path
            d={settled(profile[d]) ?? ''}
            strokeWidth="2.3"
            strokeDasharray={d === 'down' ? '5 4' : undefined}
          />
          {profile[d].map(
            (v, i) =>
              !v.settled &&
              v.amplitude > 0.03 * peak && (
                <circle key={i} cx={x(v.s)} cy={y(v.amplitude)} r="3" fill="var(--paper)" strokeWidth="1.2" />
              )
          )}
        </g>
      ))}
      <path d={'M' + x(selected.s) + ' ' + top + 'V' + bottom} stroke="var(--muted)" strokeDasharray="2 4" />
      {series.map((d) => (
        <circle
          key={d}
          cx={x(selected.s)}
          cy={y(profile[d][index].amplitude)}
          r={direction === d ? 4 : 2.5}
          fill={ink[d]}
          stroke="var(--paper)"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  )
}

export function TimeSeries({ trace }: { trace: Trace }) {
  const [gene, setGene] = useState(0)
  const [cursor, setCursor] = useState<number>()
  const { x, y, data, path } = useMemo(() => {
    const x = scaleLinear()
      .domain([0, trace.t.at(-1)!])
      .range([left, right])
    const data = trace.values.map((v) => v[gene])
    const hi = Math.max(...data)
    const y = scaleLinear()
      .domain([0, Math.max(1e-11, hi * 1.075)])
      .range([bottom, top])
      .nice(4)
    const path = line<number>()
      .x((_, i) => x(trace.t[i]))
      .y((v) => y(v))(data)
    return { x, y, data, path }
  }, [trace, gene])
  return (
    <>
      <div className="at-row">
        <strong>Expression over time</strong>
        <div className="at-actions">
          {['X', 'Y', 'Z'].map((g, i) => (
            <button key={g} aria-pressed={gene === i} onClick={() => setGene(i)}>
              {g}
            </button>
          ))}
        </div>
      </div>
      <svg
        className="at-plot"
        viewBox="0 0 470 224"
        role="img"
        aria-label={'XYZ'[gene] + ' expression over time'}
        onPointerMove={(ev) => {
          const r = ev.currentTarget.getBoundingClientRect()
          const fraction = (((ev.clientX - r.left) * width) / r.width - left) / (right - left)
          setCursor(Math.round(clamp(fraction, 0, 1) * (data.length - 1)))
        }}
        onPointerLeave={() => setCursor(undefined)}
      >
        <Axes x={x} y={y} label="Time (t)" />
        <path d={path ?? ''} stroke="var(--teal)" fill="none" strokeWidth="1.7" />
        {cursor !== undefined && cursor < data.length && (
          <g>
            <circle cx={x(trace.t[cursor])} cy={y(data[cursor])} r="4" fill="var(--teal)" />
            <text x={left} y="12" fontSize="12" fill="var(--ink)">
              t = {fmt(trace.t[cursor], 5)} · {'XYZ'[gene]} = {fmt(data[cursor], 6)}
            </text>
          </g>
        )}
      </svg>
    </>
  )
}
