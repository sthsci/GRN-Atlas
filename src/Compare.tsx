import { useEffect, useMemo, useRef, useState } from 'react'
import type { Experiment } from './types'
import { Graph } from './Graph'
import { config, download } from './io'
import { colour, edgeName, fmt } from './presets'
import { hasInput } from './explore/study'
import {
  differences,
  edited,
  neighbours,
  profile,
  rms,
  type Job,
  type Pair,
  type Result,
  type Summary,
} from './compare/analysis'
import './compare/compare.css'

interface Props {
  original: Experiment
  experiment: Experiment
  load: (e: Experiment) => void
}

type Status = { job: Job; result?: Result; progress?: number; error?: string }
function useCalculation(job: Job | null): Partial<Status> {
  const [status, setStatus] = useState<Status>()
  useEffect(() => {
    if (!job) return
    const worker = new Worker(new URL('./compare/worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      setStatus({ job, ...data })
      if (data.result || data.error) worker.terminate()
    }
    worker.onerror = (event) => setStatus({ job, error: event.message || 'Calculation failed.' })
    worker.postMessage(job)
    return () => worker.terminate()
  }, [job])
  if (!job) return {}
  return status?.job === job ? status : { progress: 0 }
}

function Plot({
  sets,
  ceiling,
  ticks,
  title,
  ink,
}: {
  sets: number[][][]
  ceiling: number
  ticks: number[]
  title: string
  ink: string
}) {
  const y = (v: number) => 147 - (v / ceiling) * 130
  const tickLabel = (v: number) =>
    v && (v < 0.001 || v > 1e4) ? v.toExponential(1).replace('e+', 'e') : fmt(v)
  return (
    <svg className="cp-chart" viewBox="0 0 420 200" role="img" aria-label={title}>
      {[0, 0.5, 1].map((u) => (
        <g key={u}>
          <line x1="63" x2="394" y1={y(u * ceiling)} y2={y(u * ceiling)} stroke="var(--line)" />
          <text x="56" y={y(u * ceiling) + 4} textAnchor="end">
            {tickLabel(u * ceiling)}
          </text>
        </g>
      ))}
      {ticks.map((tick, i) => (
        <text key={i} x={63 + (331 * i) / (ticks.length - 1)} y="166" textAnchor="middle">
          {tickLabel(tick)}
        </text>
      ))}
      <path d="M63 17V147H394" stroke="var(--ink)" strokeWidth=".9" fill="none" />
      <text x="228" y="190" textAnchor="middle">
        {title}
      </text>
      {sets.map((series, i) => (
        <polyline
          key={i}
          points={series.map(([u, v]) => (63 + 331 * u).toFixed(2) + ',' + y(v).toFixed(2)).join(' ')}
          fill="none"
          stroke={i ? 'var(--red)' : ink}
          strokeWidth="1.8"
          strokeDasharray={i ? '5 4' : undefined}
        />
      ))}
    </svg>
  )
}

function Readout({ model, gene }: { model: Summary; gene: number }) {
  const f = model.features
  return (
    <>
      <dl className="cp-stats">
        <div>
          <dt>Late mean</dt>
          <dd>{fmt(f.mean[gene], 4)}</dd>
        </div>
        <div>
          <dt>Amplitude</dt>
          <dd>{fmt(f.amplitude[gene], 4)}</dd>
        </div>
        <div>
          <dt>Period</dt>
          <dd>{f.period ? fmt(f.period) : '—'}</dd>
        </div>
        <div>
          <dt>Observed groups</dt>
          <dd>{model.observed || '—'}</dd>
        </div>
      </dl>
      <p>
        <strong>{f.label}</strong> · {f.note}
      </p>
      <p>
        Across {model.starts.length} starts · {model.label} · {model.unresolved} unresolved
      </p>
    </>
  )
}

export default function Compare({ original, experiment, load }: Props) {
  const top = useRef<HTMLHeadingElement>(null)
  const [filter, setFilter] = useState('Remove')
  const [page, setPage] = useState(0)
  const [chosen, setChosen] = useState(-1)
  const [observable, setObservable] = useState('')
  const [trials, setTrials] = useState(24)
  const [lo, setLo] = useState(0.01)
  const [hi, setHi] = useState(10)
  const [levels, setLevels] = useState(19)
  const [job, setJob] = useState<Job | null>(null)
  const [scanJob, setScanJob] = useState<Job | null>(null)
  const variants = useMemo(() => neighbours(original.net), [original])
  const indices = variants.flatMap((edit, i) => (edit.kind === filter ? [i] : []))
  const pageIds = indices.slice(page * 7, page * 7 + 7)
  const pair = useMemo<Pair>(
    () => [
      original,
      chosen < 0 ? { ...experiment, settings: original.settings } : edited(original, variants[chosen]),
    ],
    [chosen, original, experiment, variants]
  )
  const changes = useMemo(() => differences(pair), [pair])
  const pairJob = useMemo<Job>(() => ({ mode: 'pair', pair }), [pair])
  const pairState = useCalculation(pairJob)
  const extra = useCalculation(job)
  const scan = useCalculation(scanJob)
  const summary = pairState.result?.mode === 'pair' ? pairState.result.models : null
  const scanResults = scan.result?.mode === 'edits' ? scan.result.results : null
  const checks = extra.result?.mode === 'robust' ? extra.result.results : null
  const sweeps = extra.result?.mode === 'sweep' ? extra.result.results : null
  const busy = extra.progress !== undefined
  const shared = original.net.genes
    .map((g) => g.name)
    .filter((name) => pair[1].net.genes.some((g) => g.name === name))
  const name = shared.includes(observable) ? observable : shared[0]
  const genes = pair.map((e) =>
    Math.max(
      0,
      e.net.genes.findIndex((g) => g.name === name)
    )
  )
  const time = original.settings.duration
  const traces = summary?.map((m, i) => m.series.map((row) => [row[0] / time, row[genes[i] + 1]]))
  const ceiling = Math.max(1e-10, ...(traces?.flatMap((s) => s.map((row) => row[1])) ?? [])) * 1.05
  const profiles = sweeps?.map((s, i) => profile(s, genes[i]))
  const target = summary?.[0].features.label
  const eligible = checks?.filter((r) => r.before === target && r.after !== 'unresolved') ?? []
  const retained = eligible.filter((r) => r.after === target).length
  const select = (i: number) => {
    setChosen(i)
    setJob(null)
    if (i >= 0) {
      top.current?.focus({ preventScroll: true })
      top.current?.scrollIntoView({ block: 'start' })
    }
  }
  const report = () =>
    download(
      'comparison.json',
      JSON.stringify(
        {
          pair: pair.map(config),
          summary,
          observable: name,
          analysis: job,
          result: extra.result,
          edits: scanJob,
          scan: scan.result,
        },
        null,
        2
      ),
      'application/json'
    )

  return (
    <div className="compare">
      <header className="cp-row">
        <div>
          <h1 ref={top} tabIndex={-1}>
            Compare circuits
          </h1>
          <p>
            Both runs use the pinned solver settings. The first start uses each circuit’s own initial values.
            Five more starts match genes by name.
          </p>
        </div>
        {summary && <button onClick={report}>Export comparison</button>}
      </header>
      <div className="cp-row cp-tools">
        <label>
          Observable{' '}
          {shared.length ? (
            <select value={name} onChange={(e) => setObservable(e.target.value)}>
              {shared.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          ) : (
            'No shared gene names'
          )}
        </label>
        {chosen >= 0 && <button onClick={() => select(-1)}>Compare with current circuit</button>}
        <span>
          Time 0–{fmt(time)} · Seed {original.seed}
        </span>
      </div>
      {changes.length ? (
        <details className="cp-changes">
          <summary>
            {changes.length} {changes.length === 1 ? 'difference' : 'differences'} between A and B
          </summary>
          <div>
            <table>
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th>A</th>
                  <th>B</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((c) => (
                  <tr key={c.key}>
                    <th>{c.key}</th>
                    <td>{c.a}</td>
                    <td>{c.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : (
        <p>
          Both models have the same parameters and input.{' '}
          {variants.length
            ? 'Select an edit below to test a change.'
            : 'Edit one in the simulator to test a change.'}
        </p>
      )}
      {pairState.error && <p role="alert">{pairState.error}</p>}
      {pairState.progress !== undefined && <p role="status">Simulating both circuits…</p>}
      <div className="cp-pair">
        {pair.map((e, i) => (
          <section key={i}>
            <div className="cp-row">
              <span className="cp-index">
                {i ? (chosen < 0 ? 'B · Current' : 'B · Single edit') : 'A · Pinned'}
              </span>
              <button
                disabled={!e.net.genes.length}
                aria-label={'Open circuit ' + (i ? 'B' : 'A') + ' in simulator'}
                onClick={() => load(structuredClone(e))}
              >
                Open in simulator
              </button>
            </div>
            <h2>{e.net.name}</h2>
            <p>
              {e.net.genes.length} genes · {e.net.edges.length} interactions ·{' '}
              {hasInput(e)
                ? e.signal.type +
                  ' signal' +
                  (e.signal.type === 'piecewise' ? '' : ', S = ' + fmt(e.signal.level))
                : 'No external input'}
            </p>
            {traces && summary && (
              <>
                <div className="cp-figure">
                  <div className="cp-diagram">
                    <Graph net={e.net} />
                  </div>
                  <Plot
                    sets={[traces[i]]}
                    ceiling={ceiling}
                    ink={colour(genes[i])}
                    ticks={[0, time / 4, time / 2, time * 0.75, time]}
                    title={e.net.genes[genes[i]].name + ' expression over time'}
                  />
                </div>
                <Readout model={summary[i]} gene={genes[i]} />
              </>
            )}
          </section>
        ))}
      </div>
      {traces && name && (
        <p className="cp-caption">
          Trajectory RMS difference for {name} ·{' '}
          <strong>
            {fmt(
              rms(
                traces[0].map((r) => r[1]),
                traces[1].map((r) => r[1])
              ),
              4
            )}
          </strong>{' '}
          on {traces[0].length} displayed samples. Phase shifts can increase this distance.
        </p>
      )}
      {summary && (
        <section className="cp-block">
          <h2>Matched perturbations</h2>
          {target !== 'unresolved' && (pair[0].net.kind === 'hill') === (pair[1].net.kind === 'hill') ? (
            <>
              <p>
                How often does B retain A’s {target} response? Each pair shares log-uniform factors from 0.8
                to 1.25 for corresponding production and degradation rates, or polymerase affinities and
                relative degradation rates for AC–DC. Uses the first start.
              </p>
              <div className="cp-row">
                <label>
                  Pairs{' '}
                  <input
                    type="number"
                    min={1}
                    max={256}
                    value={trials}
                    onChange={(e) => {
                      setTrials(e.target.valueAsNumber || 0)
                      if (job?.mode === 'robust') setJob(null)
                    }}
                  />
                </label>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => setJob({ mode: 'robust', pair, trials })}
                >
                  Test robustness
                </button>
              </div>
            </>
          ) : (
            <p>
              For paired robustness, use models from the same family and resolve the pinned response with a
              sufficiently long constant-input run.
            </p>
          )}
          {checks && (
            <p role="status">
              <strong>
                {eligible.length
                  ? fmt((100 * retained) / eligible.length) + '% retained'
                  : 'No eligible pairs'}
              </strong>{' '}
              · {retained} of {eligible.length} pairs where A retained its response and B resolved, out of{' '}
              {checks.length} total.{' '}
              {checks.filter((c) => c.before === 'unresolved' || c.after === 'unresolved').length} unresolved
              pairs.
            </p>
          )}
          {name && pair.every(hasInput) ? (
            <>
              <h3>Signal response</h3>
              <p>
                Run the same logarithmic signal grid in both directions, carrying each endpoint forward. Each
                level lasts {fmt(time)} time units.
              </p>
              <div className="cp-row">
                {(['Minimum S', 'Maximum S', 'Levels'] as const).map((label, i) => (
                  <label key={label}>
                    {label}{' '}
                    <input
                      type="number"
                      step={i === 2 ? 1 : 'any'}
                      value={[lo, hi, levels][i]}
                      onChange={(e) => {
                        ;[setLo, setHi, setLevels][i](e.target.valueAsNumber || 0)
                        if (job?.mode === 'sweep') setJob(null)
                      }}
                    />
                  </label>
                ))}
                <button disabled={busy} onClick={() => setJob({ mode: 'sweep', pair, lo, hi, n: levels })}>
                  Compare sweeps
                </button>
              </div>
            </>
          ) : (
            <p>Connect S in both networks and use a common gene name to compare signal sweeps.</p>
          )}
          {busy && (
            <div className="cp-row">
              <progress aria-label="Analysis progress" value={extra.progress} />
              <button onClick={() => setJob(null)}>Cancel analysis</button>
            </div>
          )}
          {extra.error && <p role="alert">{extra.error}</p>}
          {sweeps && profiles && job?.mode === 'sweep' && (
            <>
              <div className="cp-pair">
                {sweeps.map((rows, i) => (
                  <div key={i}>
                    <Plot
                      sets={[false, true].map((reverse) =>
                        rows
                          .filter((r) => r.reverse === reverse)
                          .map((r) => [
                            Math.log(r.signal / job.lo) / Math.log(job.hi / job.lo),
                            r.mean[genes[i]],
                          ])
                      )}
                      ceiling={
                        Math.max(1e-10, ...sweeps.flatMap((rs, k) => rs.map((r) => r.mean[genes[k]]))) * 1.05
                      }
                      ticks={[job.lo, Math.sqrt(job.lo * job.hi), job.hi]}
                      title={'Late mean of ' + name + ' vs S (log)'}
                      ink="var(--blue)"
                    />
                    <p>
                      {i ? 'B' : 'A'} · Directional RMS gap {fmt(profiles[i].gap)} ·{' '}
                      {rows.filter((r) => r.label === 'unresolved').length} unresolved levels
                    </p>
                  </div>
                ))}
              </div>
              <p>
                Solid blue increases S. Dashed red decreases S. Response profile RMS difference ·{' '}
                <strong>{fmt(rms(profiles[0].values, profiles[1].values))}</strong> across means and
                amplitudes. A directional gap can reflect transients or hysteresis.
              </p>
            </>
          )}
        </section>
      )}
      {variants.length > 0 ? (
        <section className="cp-block">
          <h2>Single-edge edit graph</h2>
          <p>
            Each neighbour differs from A by one interaction. New edges use K = 1 and n = 2. Scan the selected
            group from the pinned initial state, then select a neighbour to compare it above.
          </p>
          <div className="cp-row">
            <label>
              Edit{' '}
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value)
                  setPage(0)
                  setScanJob(null)
                }}
              >
                {['Remove', 'Flip', 'Add'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {scan.progress !== undefined ? (
              <>
                <progress value={scan.progress} aria-label="Edit scan" />
                <button onClick={() => setScanJob(null)}>Cancel scan</button>
              </>
            ) : (
              <button
                className="primary"
                disabled={!indices.length}
                onClick={() =>
                  setScanJob({ mode: 'edits', original, edits: indices.map((i) => variants[i]) })
                }
              >
                Scan {indices.length} edits
              </button>
            )}
            {indices.length > 7 && (
              <>
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <span>
                  {page + 1} / {Math.ceil(indices.length / 7)}
                </span>
                <button disabled={(page + 1) * 7 >= indices.length} onClick={() => setPage(page + 1)}>
                  Next
                </button>
              </>
            )}
          </div>
          {scan.error && <p role="alert">{scan.error}</p>}
          {!indices.length ? (
            <p>No eligible interactions. Select a different edit.</p>
          ) : (
            <div className="cp-graph">
              <div className="cp-root">A</div>
              <svg preserveAspectRatio="none" viewBox={'0 0 100 ' + pageIds.length * 40} aria-hidden="true">
                {pageIds.map((id, i) => (
                  <path
                    key={id}
                    d={
                      'M0 ' +
                      pageIds.length * 20 +
                      ' C50 ' +
                      pageIds.length * 20 +
                      ' 50 ' +
                      (i * 40 + 20) +
                      ' 100 ' +
                      (i * 40 + 20)
                    }
                    fill="none"
                    stroke={chosen === id ? 'var(--blue)' : 'var(--line)'}
                    strokeWidth={chosen === id ? 2 : 1.2}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
              <div>
                {pageIds.map((id, i) => {
                  const edit = variants[id],
                    result = scanResults?.[page * 7 + i]
                  return (
                    <button
                      key={id}
                      title={
                        edit.kind +
                        ' ' +
                        edgeName(original.net, edit.edge) +
                        (result ? ' · ' + result.label : '')
                      }
                      aria-pressed={chosen === id}
                      onClick={() => select(id)}
                    >
                      <span>
                        {edit.kind} {edgeName(original.net, edit.edge)}
                      </span>
                      <span>
                        {result?.label ?? 'Compare'}
                        {result && name ? ' · Δ' + name + ' ' + fmt(result.amplitude[genes[0]]) : ''}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {scanResults && (
            <p>
              Δ denotes late peak-to-trough amplitude. Each result describes this start and these parameters
              only.
            </p>
          )}
        </section>
      ) : (
        <p>AC–DC has a fixed promoter topology. Pin a Hill circuit to scan structural changes.</p>
      )}
    </div>
  )
}
