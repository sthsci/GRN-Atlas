import { useEffect, useRef, useState } from 'react'
import { Phase, TimePlot, type Runs, type PhaseMode } from '../Plots'
import { fmt } from '../presets'
import { cluster } from '../explore/study'
import type { Experiment } from '../types'

type Job = { e: Experiment; count: number }
type Reply = { job: Job; runs?: Runs; error?: string }

function useLiveRun(e: Experiment, count: number) {
  const [reply, receive] = useState<Reply>()
  const dispatch = useRef<(job: Job) => void>(() => {})
  useEffect(() => {
    let active: Job | undefined
    let queued: Job | undefined
    let worker: Worker
    let timer: number
    function start() {
      worker = new Worker(new URL('../simulation.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => finish(data.error ? { error: data.error } : { runs: data })
      worker.onerror = () => finish({ error: 'The solver worker stopped. Choose another point.' })
    }
    function finish(result: Omit<Reply, 'job'>) {
      clearTimeout(timer)
      if (active && !queued) receive({ job: active, ...result })
      active = undefined
      if (queued) send(queued)
    }
    function send(job: Job) {
      if (active) {
        if (!queued)
          timer = window.setTimeout(() => {
            worker.terminate()
            start()
            finish({})
          }, 120)
        queued = job
        return
      }
      queued = undefined
      active = job
      worker.postMessage({ ...job, diagnostics: false })
    }
    start()
    dispatch.current = send
    return () => {
      clearTimeout(timer)
      worker.terminate()
    }
  }, [])
  useEffect(() => {
    dispatch.current({ e, count })
  }, [e, count])
  return { reply, pending: reply?.job.e !== e || reply.job.count !== count }
}

type Props = {
  mode: PhaseMode
  model: Experiment
  starts: number
  onInitial: (i: number, j: number, x: number, y: number) => void
}

export function Live({ model, starts, onInitial, mode }: Props) {
  const { reply, pending } = useLiveRun(model, starts)
  const [selected, pick] = useState(0)
  const [gene, observe] = useState(0)
  const [frame, scrub] = useState<number>()
  const [focus, hover] = useState<string>()
  const e = reply?.job.e ?? model
  const runs = reply?.runs
  const run = selected < (runs?.traces.length ?? 0) ? selected : 0
  const info = runs?.features[run]
  const tr = runs?.traces[run]
  const last = (tr?.t.length ?? 1) - 1
  const index = frame === undefined || pending ? last : Math.min(frame, last)
  useEffect(() => {
    scrub(undefined)
  }, [model, starts])
  const observed =
    runs && runs.traces.length > 1
      ? cluster(
          runs.features.map((f, i) => {
            const t = runs.traces[i]
            return {
              ...f,
              final: t.values.at(-1)!,
              initial: t.values[0],
              signal: e.signal.level,
              steps: t.steps,
              rejected: t.rejected,
              reverse: false,
            }
          })
        )
      : undefined
  return (
    <section className="pd-live" aria-label="Dynamics at pin" aria-busy={pending}>
      <div className="row pd-section">
        <h2>Dynamics at the pin</h2>
        <strong data-testid="phase-result" role="status" className="pd-label">
          {pending ? 'Solving…' : reply?.error ? 'Failed' : (observed?.label ?? info?.label)}
        </strong>
      </div>
      {reply?.error && !pending && <p role="alert">{reply.error}</p>}
      {runs && info && tr ? (
        <div className={pending ? 'pd-updating' : ''}>
          <TimePlot e={e} runs={runs} frame={index} run={run} hover={hover} focus={focus} scrub={scrub} />
          {frame !== undefined && (
            <button className="textAction" onClick={() => scrub(undefined)}>
              t = {fmt(tr.t[index], 5)} · Show full run
            </button>
          )}
          <div className="pd-bottom">
            {e.net.genes.length > 1 && (
              <Phase
                mode={mode}
                scrub={scrub}
                e={e}
                runs={runs}
                frame={index}
                run={run}
                setInitial={(i, j, x, y) => {
                  pick(0)
                  onInitial(i, j, x, y)
                }}
              />
            )}
            <div className="pd-stats">
              <div className="row">
                <h3>Readout</h3>
                <select aria-label="Measured gene" value={gene} onChange={(ev) => observe(+ev.target.value)}>
                  {e.net.genes.map((g, i) => (
                    <option key={g.id} value={i}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              {observed && (
                <select
                  className="full"
                  aria-label="Inspect start"
                  value={run}
                  onChange={(ev) => pick(+ev.target.value)}
                >
                  {runs.features.map((f, i) => (
                    <option value={i} key={i}>
                      Start {i + 1} · {f.label}
                    </option>
                  ))}
                </select>
              )}
              <dl>
                <div>
                  <dt>Run period</dt>
                  <dd>{info.period === null ? '—' : fmt(info.period, 4)}</dd>
                </div>
                <div>
                  <dt>Peak to peak</dt>
                  <dd>{fmt(info.amplitude[gene], 4)}</dd>
                </div>
                <div>
                  <dt>Mean</dt>
                  <dd>{fmt(info.mean[gene], 4)}</dd>
                </div>
                <div>
                  <dt>Final level</dt>
                  <dd>{fmt(tr.values.at(-1)![gene], 4)}</dd>
                </div>
              </dl>
              <p className="hint">
                {observed &&
                  observed.ids.filter((id) => id >= 0).length +
                    ' of ' +
                    runs.traces.length +
                    ' starts resolved. '}
                {info.note}
              </p>
            </div>
          </div>
        </div>
      ) : (
        pending && <div className="pd-wait">Computing trajectory…</div>
      )}
    </section>
  )
}
