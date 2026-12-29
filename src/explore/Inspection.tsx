import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Experiment } from '../types'
import { cluster, restore, type Study, type RecordPoint } from './study'
import { color, fmt, pct } from './Charts'

type Props = {
  study: Study
  point: RecordPoint
  gene: number
  setGene: (i: number) => void
  load: (e: Experiment) => void
  opposite?: () => void
  pin: () => void
}

export function Inspection({ study: s, point: p, gene, setGene, load, opposite, pin }: Props) {
  const [start, setStart] = useState(0)
  const { base, mode } = s
  const name = base.net.genes[gene].name
  const run = p.runs[start]
  const observed = cluster(p.runs)
  const previewMax = run?.samples ? Math.max(1e-12, ...run.samples.map(([, v]) => v[gene])) : 1
  return (
    <>
      {p.peer !== undefined && <strong>{s.peers[p.peer].net.name}</strong>}
      {p.values.map((v, i) => (
        <div className="ex-stat" key={i}>
          <span>{s.axes[i].name}</span>
          <b>{fmt(v)}</b>
        </div>
      ))}
      {p.direction && (
        <>
          <strong>Direction dependence · {p.direction.status}</strong>
          <small>
            {p.direction.resolved} / {s.levels} comparable levels
            {p.direction.pair ? ' · First difference at S = ' + fmt(p.direction.pair[0].signal) : ''}
          </small>
          {p.direction.pair && (
            <div className="ex-actions">
              {p.direction.pair.map((r) => (
                <button
                  type="button"
                  key={String(r.reverse)}
                  onClick={() => load(restore(s, { ...p, runs: [r] }))}
                >
                  {r.reverse ? 'Reverse' : 'Forward'} <ArrowRight size={14} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {p.error && <p className="ex-error">{p.error}</p>}
      {p.runs.length > 1 && (
        <label>
          {mode === 'tree' ? 'Signal level' : 'Initial condition'}
          <select
            value={start}
            onChange={(ev) => {
              setStart(+ev.target.value)
              pin()
            }}
          >
            {p.runs.map((r, i) => (
              <option key={i} value={i}>
                {mode === 'tree' ? 'S = ' + fmt(r.signal) : 'Start ' + (i + 1)} · {r.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {s.starts > 1 && (
        <small>
          {observed.observed} observed groups across {s.starts} starts ·{' '}
          {pct(observed.ids.filter((id) => id >= 0).length / s.starts)} resolved
          {observed.centers.map((center, i) => (
            <span key={i}>
              {' '}
              · {center.cycle ? 'Cycle' : 'State'} {i + 1}{' '}
              {pct(observed.ids.filter((k) => k === i).length / s.starts)}
            </span>
          ))}
        </small>
      )}
      {run && (
        <>
          {mode === 'sweep' && (
            <div className="ex-row">
              <b>
                {run.reverse ? 'Decreasing' : 'Increasing'} · S = {fmt(run.signal)}
              </b>
              {opposite && (
                <button type="button" onClick={opposite}>
                  Opposite
                </button>
              )}
            </div>
          )}
          <strong className="ex-kind" style={{ color: color(run.label) }}>
            {run.label}
          </strong>
          {run.samples && (
            <div className="ex-preview">
              <svg viewBox="0 0 240 95" role="img" aria-label={'Time course of ' + name}>
                <polyline
                  fill="none"
                  stroke={run.reverse ? 'var(--red)' : 'var(--blue)'}
                  strokeWidth="1.6"
                  points={run.samples
                    .map(
                      ([t, x]) =>
                        (t * 238) / base.settings.duration + 1 + ',' + (93 - (x[gene] * 90) / previewMax)
                    )
                    .join(' ')}
                />
              </svg>
              <small>
                {name} over time · 0 to {fmt(base.settings.duration)} · 0 to {fmt(previewMax)} vertically ·
                subsampled
              </small>
            </div>
          )}
          <p>{run.note}</p>
          {mode === 'tree' && (
            <label>
              Observable
              <select value={gene} onChange={(ev) => setGene(+ev.target.value)}>
                {base.net.genes.map((g, i) => (
                  <option key={g.id} value={i}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <dl>
            {Object.entries({
              [name + ' mean']: run.mean[gene],
              Variance: run.variance[gene],
              Amplitude: run.amplitude[gene],
              Period: run.period,
              Frequency: run.period ? 1 / run.period : null,
              'Settling time': run.settling,
              Residual: run.residual,
              'Accepted steps': run.steps,
              'Rejected steps': run.rejected,
            }).map(([key, v]) => (
              <div className="ex-stat" key={key}>
                <dt>{key}</dt>
                <dd>{v == null ? '—' : fmt(v)}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className="ex-open" onClick={() => load(restore(s, p, start))}>
            Open in simulator <ArrowRight size={15} />
          </button>
        </>
      )}
    </>
  )
}
