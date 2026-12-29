import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CircleStop, Download, Pause, Pin, PinOff, Play, RotateCcw } from 'lucide-react'
import type { Experiment } from './types'
import { download, figure, library, version, type Saved } from './io'
import { preset } from './presets'
import {
  direction,
  compatible,
  configure,
  count,
  hasInput,
  validate,
  type Mode,
  type Report,
  type Study,
} from './explore/study'
import { color, Dendrogram, fmt, MapChart, pct, SweepChart } from './explore/Charts'
import { Controls } from './explore/Controls'
import { Inspection } from './explore/Inspection'
import './explore/explore.css'

const titles = {
  map: 'Parameter map',
  sample: 'Random search',
  basin: 'Basins',
  sweep: 'Signal sweep',
  tree: 'Similarity',
}
const captions = {
  map: 'Vary one or two parameters on a regular grid. Each cell summarises the observed behaviour across starts.',
  sample:
    'Sample kinetic parameters independently, by Latin hypercube or along a Sobol sequence. The plot shows the first two dimensions.',
  basin:
    'Vary initial levels on a grid. Colours group endpoints and oscillatory profiles that agree within tolerance.',
  sweep:
    'Carry the final state at each input level into the next, then retrace the signal range from the upper endpoint.',
  tree: 'Compare increasing-signal profiles using standardised means and amplitudes for all genes. Select a circuit in either plot.',
}
type Props = { experiment: Experiment; load: (e: Experiment) => void }
type Status = 'idle' | 'running' | 'paused' | 'done' | 'cancelled' | 'failed'

export default function Explore(props: Props) {
  return <Session key={JSON.stringify(props.experiment)} {...props} />
}

function Session({ experiment, load }: Props) {
  const [s, setStudy] = useState(() =>
    configure(experiment, experiment.net.kind === 'hill' ? 'map' : 'sweep')
  )
  const [saved, setSaved] = useState<Saved[]>([])
  const [report, setReport] = useState<Report>({ points: [] })
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [gene, setGene] = useState(0)
  const [metric, setMetric] = useState('behaviour')
  const [index, setIndex] = useState(0)
  const [pinned, setPinned] = useState(false)
  const worker = useRef<Worker | null>(null)
  const plot = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const busy = status === 'running' || status === 'paused'
  const { mode, base } = s
  const protocol = mode === 'sweep' || mode === 'tree'
  const missing = protocol && !hasInput(base)
  const { points, tree } = report
  const p = points[index]
  const n = count(s),
    summary = new Map<string, number>()
  const group = (item: Report['points'][number]) =>
    metric === 'direction' && s.screen ? (item.direction?.status ?? 'uncertain') : item.label
  points.forEach((item) => summary.set(group(item), (summary.get(group(item)) ?? 0) + 1))
  const incomplete = points.filter(
    (item) => !!item.error || item.runs.some((v) => v.label === 'unresolved')
  ).length
  const failed = points.filter((item) => !!item.error).length
  const select = (i: number, preview = false) => {
    if (preview && pinned) return
    setPinned(!preview)
    setIndex(i)
  }

  function stop() {
    worker.current?.terminate()
    worker.current = null
  }
  function reset(next: Study) {
    stop()
    if (!next.screen && metric === 'direction') setMetric('behaviour')
    setStudy(next)
    setStatus('idle')
    setReport({ points: [] })
    setError('')
    setIndex(0)
    setPinned(false)
  }
  function runStudy(plan: Study) {
    reset(plan)
    try {
      validate(plan)
      const w = new Worker(new URL('./explore/worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      setStatus('running')
      w.onmessage = ({ data }: MessageEvent<Report>) => {
        if (worker.current !== w) return
        setReport((prev) => ({ ...data, points: [...prev.points, ...data.points] }))
        if (data.complete || data.error) {
          stop()
          setStatus(data.error ? 'failed' : 'done')
          setError(data.error ?? '')
        }
      }
      w.onerror = (ev) => {
        if (worker.current !== w) return
        setStatus('failed')
        setError(ev.message || 'The worker stopped. Try fewer samples or a shorter duration.')
        stop()
      }
      w.postMessage(plan)
    } catch (err) {
      stop()
      setStatus('failed')
      setError(String(err))
    }
  }

  useEffect(() => {
    if (!holder.current || !experiment.net.genes.length) return
    const observer = new IntersectionObserver((items) => {
      if (!items.some((item) => item.isIntersecting)) return
      observer.disconnect()
      if (!worker.current) runStudy(s)
    })
    observer.observe(holder.current)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [])
  useEffect(() => {
    if (mode === 'tree')
      library('list')
        .then((rows) => setSaved(rows.filter(({ e }) => compatible(e, experiment))))
        .catch(() => setSaved([]))
  }, [mode, experiment])

  const onChange = (patch: Partial<Study>) => {
    if (patch.screen === true && !s.screen) setMetric('direction')
    if (patch.screen === false && metric === 'direction') setMetric('behaviour')
    reset({ ...s, ...patch })
  }
  const selectMode = (next: Mode) => {
    if (next === mode) return
    const plan = configure(experiment, next)
    setMetric('behaviour')
    if ((next === 'tree' || next === 'sweep') && !hasInput(experiment)) reset(plan)
    else runStudy(plan)
  }
  const exportPlot = (kind: 'svg' | 'png', i = 0) => {
    const el = plot.current?.querySelectorAll('svg')[i]
    if (el) figure(el, kind, base).catch((err) => setError(String(err)))
  }
  const save = () => {
    download(
      'grn-atlas-' + mode + '.json',
      JSON.stringify({
        schema: 'grn-atlas/exploration/1',
        version,
        status,
        study: s,
        report,
        observable: gene,
        metric,
      }),
      'application/json'
    )
  }
  const blanks = !base.net.genes.length
  const name = base.net.genes[gene]?.name
  const total = points.length
  const isGrid = mode === 'map' || mode === 'basin'
  const mirrored = mode === 'sweep' ? points[2 * s.n - 1 - index]?.runs[0] : undefined
  const complete = report.complete
  const signalGaps =
    mode === 'sweep' && complete
      ? points.slice(0, s.n).map((a, i) => {
          const b = points[2 * s.n - 1 - i].runs[0]
          return Math.abs(a.runs[0].mean[gene] - b.mean[gene])
        })
      : []
  const check = mode === 'sweep' && complete ? direction(points.map((q) => q.runs[0])) : undefined
  const distributions = s.axes.map((a) => (a.log ? 'log' : 'linear'))
  const sampling =
    mode === 'sample'
      ? { lhs: 'Latin hypercube', sobol: 'Shifted Sobol sequence', uniform: 'Independent random' }[s.design] +
        ' · ' +
        [...new Set(distributions)].map((a) => (a === 'log' ? 'log-uniform' : 'uniform')).join(' and ')
      : isGrid
        ? 'Regular grid · ' + [...new Set(distributions)].join(' and ')
        : mode === 'sweep'
          ? 'Increasing and decreasing'
          : 'Forward responses'
  const cancelled = status === 'cancelled'
  if (blanks)
    return (
      <div className="explore">
        <p>Add a gene in the simulator to explore its dynamics.</p>
      </div>
    )

  return (
    <div className="explore" ref={holder}>
      <div className="ex-tabs" role="group" aria-label="Exploration method">
        {(Object.keys(titles) as Mode[]).map((m) => (
          <button type="button" key={m} aria-pressed={m === mode} onClick={() => selectMode(m)}>
            {titles[m]}
          </button>
        ))}
      </div>
      <div className="ex-grid">
        <section className="ex-setup">
          <div className="ex-row">
            <h3>{base.net.name}</h3>
            <button
              type="button"
              title="Reset analysis settings"
              onClick={() => reset(configure(experiment, mode))}
            >
              <RotateCcw size={15} />
            </button>
          </div>
          {missing ? (
            <div className="ex-help">
              <p>Connect S to a gene in the simulator before varying the signal.</p>
              <button type="button" onClick={() => load(preset(6))}>
                Load a feed-forward loop <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <form
              onSubmit={(ev) => {
                ev.preventDefault()
                runStudy(s)
              }}
            >
              <fieldset disabled={busy}>
                <Controls s={s} change={onChange} />
                {mode === 'tree' && (
                  <details>
                    <summary>Saved circuits ({saved.length})</summary>
                    <p>
                      Use the same genes, ordering, units and model family. Each saved circuit follows this
                      sweep with its own initial state.
                    </p>
                    {saved.length ? (
                      saved.map(({ time, e }) => (
                        <label key={time} className="ex-check">
                          <input
                            type="checkbox"
                            checked={s.peers.includes(e)}
                            disabled={s.peers.length >= 16 && !s.peers.includes(e)}
                            onChange={(ev) =>
                              onChange({
                                peers: ev.target.checked
                                  ? [...s.peers, e]
                                  : s.peers.filter((other) => other !== e),
                              })
                            }
                          />
                          {e.net.name} · {new Date(time).toLocaleString()}
                        </label>
                      ))
                    ) : (
                      <small>Save compatible experiments in the simulator to compare them here.</small>
                    )}
                  </details>
                )}
              </fieldset>
              <div className="ex-actions">
                {busy ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        worker.current?.postMessage(status === 'paused' ? 'resume' : 'pause')
                        setStatus(status === 'paused' ? 'running' : 'paused')
                      }}
                    >
                      {status === 'paused' ? <Play size={15} /> : <Pause size={15} />}{' '}
                      {status === 'paused' ? 'Resume' : 'Pause'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stop()
                        setStatus('cancelled')
                      }}
                    >
                      <CircleStop size={15} /> Cancel
                    </button>
                  </>
                ) : (
                  <button type="submit" className="primary">
                    <Play size={15} /> Run exploration
                  </button>
                )}
              </div>
              <small>
                {Number.isSafeInteger(n) && n > 0
                  ? fmt(n * (mode === 'tree' ? s.levels : s.starts + (s.screen ? 2 * s.levels : 0)))
                  : '—'}{' '}
                integrations
                {' · '}Δt {fmt(base.settings.dt)} · rtol {fmt(base.settings.rtol)} · atol{' '}
                {fmt(base.settings.atol)}
              </small>
            </form>
          )}
          {error && (
            <p role="alert" className="ex-error">
              {error}
            </p>
          )}
        </section>
        <section className="ex-figure">
          <div className="ex-row">
            <h2>{titles[mode]}</h2>
            {mode !== 'tree' && (
              <div className="ex-actions">
                {mode !== 'sweep' && (
                  <select aria-label="Colour by" value={metric} onChange={(ev) => setMetric(ev.target.value)}>
                    <option value="behaviour">{mode === 'basin' ? 'Endpoint group' : 'Behaviour'}</option>
                    {s.screen && <option value="direction">Direction dependence</option>}
                    <option value="mean">Mean</option>
                    <option value="amplitude">Amplitude</option>
                    {mode !== 'basin' && <option value="observed">Observed groups</option>}
                  </select>
                )}
                <select aria-label="Observable gene" value={gene} onChange={(e) => setGene(+e.target.value)}>
                  {base.net.genes.map((g, i) => (
                    <option key={g.id} value={i}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <p>{captions[mode]}</p>
          <div className="ex-progress" role="status">
            <span>
              {status === 'idle'
                ? 'Ready'
                : status === 'failed'
                  ? 'Stopped'
                  : cancelled
                    ? 'Cancelled'
                    : complete
                      ? 'Complete'
                      : status === 'paused'
                        ? 'Paused'
                        : 'Running'}
            </span>
            <progress max={Number.isFinite(n) && n > 0 ? n : 1} value={total} />
            <span>
              {total} / {Number.isSafeInteger(n) && n > 0 ? n : '—'}
            </span>
          </div>
          <div className="ex-plot" ref={plot}>
            {tree ? (
              <Dendrogram tree={tree} index={index} select={select} />
            ) : mode === 'tree' ? (
              <p>
                {busy
                  ? 'Computing forward responses…'
                  : 'The similarity analysis needs a complete set of forward sweeps.'}
              </p>
            ) : mode === 'sweep' ? (
              <SweepChart s={s} report={report} gene={gene} index={index} select={select} />
            ) : s.axes.every(
                (a) => Number.isFinite(a.lo) && Number.isFinite(a.hi) && a.lo < a.hi && (!a.log || a.lo > 0)
              ) &&
              Number.isInteger(s.n) &&
              s.n > 1 ? (
              <MapChart s={s} report={report} index={index} gene={gene} select={select} metric={metric} />
            ) : null}
          </div>
          {total > 0 && (
            <div className="ex-bottom">
              {mode !== 'tree' && (
                <>
                  <strong>
                    {sampling} · {total}{' '}
                    {mode === 'basin' ? 'starts' : mode === 'sweep' ? 'levels' : 'parameter sets'}
                  </strong>
                  <div className="ex-summary">
                    {Array.from(summary, ([key, value]) => (
                      <button
                        key={key}
                        type="button"
                        title={'Select first ' + key + ' result'}
                        onClick={() => select(points.findIndex((point) => group(point) === key))}
                      >
                        <i className={/^un/.test(key) ? 'ex-hatch' : ''} style={{ backgroundColor: color(key) }} />
                        {key} <b>{pct(value / total)}</b>
                      </button>
                    ))}
                  </div>
                  {s.screen && (
                    <p>
                      {points.filter((q) => q.direction?.status === 'candidate').length} of {total} sampled
                      sets have candidate hysteresis. Paired sweeps compare stable states and oscillatory
                      versus stationary behaviour. Recheck with longer holds.
                    </p>
                  )}
                  {check && (
                    <p>
                      {check.status === 'candidate'
                        ? 'Candidate hysteresis. '
                        : check.status === 'matched'
                          ? 'Stable endpoints match. '
                          : 'Inconclusive. '}
                      {check.resolved} of {s.n} levels were comparable. Largest difference in mean {name}{' '}
                      between directions is {fmt(Math.max(...signalGaps))}. Repeat with longer holds to
                      distinguish hysteresis from slow relaxation.
                    </p>
                  )}
                  {incomplete > 0 && (
                    <small>
                      {incomplete} of {total} points with unresolved or failed runs · {failed} with
                      integration errors.
                    </small>
                  )}
                  {mode !== 'sweep' && mode !== 'basin' && (
                    <small>
                      The first start uses your initial conditions. Additional starts use seeded independent
                      uniform draws. A single observed state does not establish global stability.
                    </small>
                  )}
                </>
              )}
              {tree && (
                <p>
                  {total} circuits · {base.net.genes.length * 2 * s.levels} features each. Average linkage
                  uses Euclidean distances in standardised response space. Branches describe similarity only.{' '}
                  {tree.fractions[0] === 0 ? 'All responses agree within tolerance.' : ''}
                </p>
              )}
              <div className="ex-actions">
                <button type="button" onClick={save}>
                  <Download size={15} /> Save results
                </button>
                {mode !== 'tree' && (
                  <>
                    <button type="button" onClick={() => exportPlot('svg')}>
                      SVG
                    </button>
                    <button type="button" onClick={() => exportPlot('png')}>
                      PNG
                    </button>
                  </>
                )}
                {tree && (
                  <>
                    <button type="button" onClick={() => exportPlot('svg')}>
                      PCA SVG
                    </button>
                    <button type="button" onClick={() => exportPlot('svg', 1)}>
                      Tree SVG
                    </button>
                  </>
                )}
                {!busy && (
                  <button
                    type="button"
                    onClick={() =>
                      runStudy({
                        ...s,
                        base: {
                          ...base,
                          settings: { ...base.settings, duration: base.settings.duration * 2 },
                        },
                      })
                    }
                  >
                    Double duration
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
        <section className="ex-details">
          <div className="ex-row">
            <h3>
              {mode === 'tree' ? 'Circuit' : 'Selected point'} {p && <span>· {index + 1}</span>}
            </h3>
            {p && (
              <button
                type="button"
                aria-pressed={pinned}
                title={pinned ? 'Follow pointer' : 'Pin this selection'}
                onClick={() => setPinned(!pinned)}
              >
                {pinned ? <PinOff size={14} /> : <Pin size={14} />}
              </button>
            )}
          </div>
          {!p ? (
            <p>
              {busy
                ? 'Waiting for the first result…'
                : 'Run an exploration to inspect individual simulations.'}
            </p>
          ) : (
            <>
              <input
                aria-label="Selected point"
                type="range"
                min={1}
                max={total}
                value={index + 1}
                onChange={(ev) => select(+ev.target.value - 1)}
              />
              <Inspection
                key={index}
                study={s}
                point={p}
                gene={gene}
                setGene={setGene}
                load={load}
                opposite={mirrored ? () => select(2 * s.n - 1 - index) : undefined}
                pin={() => setPinned(true)}
              />
            </>
          )}
          {total > 0 && !protocol && hasInput(base) && (
            <small>All runs hold the signal constant at each selected point.</small>
          )}
        </section>
      </div>
    </div>
  )
}
