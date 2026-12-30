import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, ChartSpline, Check, RotateCcw } from 'lucide-react'
import type { Experiment, Features, Trace } from './types'
import { reference, zoo } from './acdc'
import { fmt } from './presets'
import { Graph } from './Graph'
import { configure, type Report } from './explore/study'
import type { SweepPoint } from './explore/sweep'
import { browserProfile, challenge, explain, referenceProfile, selectedExperiment } from './atlas/data'
import type { Direction, Entry, Profile } from './atlas/data'
import { ResponsePlot, TimeSeries } from './atlas/Curves'
import { Silhouette, dwell, levels, oscillates } from './atlas/Silhouette'
import './atlas/atlas.css'

type Launch = { load: (e: Experiment) => void }
const benchmarks = challenge.map((id) => referenceProfile(id)!)
const amplitude = (v: number) => (v < 1e-10 ? '< 10⁻¹⁰' : fmt(v, 6))

function Legend({ reverse = true }: { reverse?: boolean }) {
  return (
    <div className="at-legend">
      <span>Increasing S</span>
      {reverse && <span>Decreasing S</span>}
      <span className="at-open">Still settling</span>
    </div>
  )
}

function Prediction({ inspect }: { inspect: (id: string) => void }) {
  const [answers, answer] = useState<Record<string, boolean>>({})
  const [revealed, reveal] = useState(false)
  return (
    <div className="at-prediction">
      <h2>Can you predict what happens when we reverse the signal?</h2>
      <p>
        Both circuits oscillate at S = 0.1 as the signal rises. Start at the high end and lower S to 0.1. Will
        X still oscillate?
      </p>
      <Legend reverse={revealed} />
      <div className="at-pair">
        {benchmarks.map((profile, i) => {
          const id = challenge[i],
            index = profile.up.findIndex((row) => row.s === 0.1)
          const reverse = profile.down[index].amplitude
          const oscillates = reverse > 1e-6
          return (
            <section key={id}>
              <div className="at-row">
                <h3>
                  Circuit {'AB'[i]} {revealed && ' · ' + zoo.find((e) => e.id === id)!.barcode}
                </h3>
                <small>X amplitude</small>
              </div>
              <ResponsePlot profile={profile} index={index} reveal={revealed} />
              <div className="at-readout">
                <span>Forward at 0.1</span>
                <b>{profile.up[index].amplitude.toFixed(6)}</b>
                {revealed && (
                  <>
                    <span>Reverse at 0.1</span>
                    <b>{reverse.toFixed(6)}</b>
                  </>
                )}
              </div>
              {revealed ? (
                <>
                  <p>
                    <strong>{answers[id] === oscillates ? 'Correct. ' : 'Prediction missed. '}</strong>
                    {oscillates
                      ? 'The cycle persists on the way back.'
                      : 'The high-X steady state persists on the way back.'}
                  </p>
                  <button onClick={() => inspect(id)}>
                    Inspect circuit {'AB'[i]} <ArrowRight />
                  </button>
                </>
              ) : (
                <div className="at-actions" role="group" aria-label={'Prediction for circuit ' + 'AB'[i]}>
                  {[true, false].map((value) => (
                    <button
                      key={String(value)}
                      aria-pressed={answers[id] === value}
                      onClick={() => answer({ ...answers, [id]: value })}
                    >
                      {answers[id] === value && <Check />}
                      {value ? 'Still oscillates' : 'Settles'}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
      <div className="at-row">
        {revealed ? (
          <button
            onClick={() => {
              reveal(false)
              answer({})
            }}
          >
            <RotateCcw /> Try again
          </button>
        ) : (
          <button
            className="primary"
            disabled={challenge.some((id) => answers[id] === undefined)}
            onClick={() => reveal(true)}
          >
            Reveal reverse sweeps <ArrowLeft />
          </button>
        )}
        <small>361 levels per direction · SciPy LSODA · final state carried between levels</small>
      </div>
      {revealed && (
        <p role="status">
          In circuit B, the same signal supports different responses depending on which state the system
          reached earlier. A flat reverse trace here means that the sweep stayed on a steady branch.
        </p>
      )}
    </div>
  )
}

function Agreement({ entry }: { entry: Entry }) {
  const [up, down] = entry.barcode.split(' ↔ ')
  const differs = [
    ['increases', oscillates(entry.id, 'up') === (up === '∅')],
    ['decreases', oscillates(entry.id, 'down') === (down === '∅')],
  ].filter(([, mismatch]) => mismatch)
  return (
    <p>
      <strong>Independent sweep</strong>{' '}
      {differs.length
        ? 'The presence of oscillation differs from the published label as S ' +
          differs.map(([when]) => when).join(' and ') +
          '.'
        : 'The presence or absence of oscillation matches the published label in both directions.'}{' '}
      <small>
        SciPy LSODA from zero expression, {levels} levels, {dwell} time units each.
      </small>
    </p>
  )
}

function SelectedTrace({ e }: { e: Experiment }) {
  const [run, setRun] = useState<{ traces: Trace[]; features: Features[] }>()
  const [error, fail] = useState('')
  useEffect(() => {
    const w = new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = ({ data }) => {
      if (data.error) fail(data.error)
      else setRun(data)
    }
    w.onerror = (evt) => fail(evt.message || 'Could not start the trace worker.')
    w.postMessage({ e, count: 1 })
    return () => w.terminate()
  }, [e])
  if (error) return <p role="alert">{error}</p>
  if (!run) return <p role="status">Integrating the selected branch…</p>
  const f = run.features[0]
  return (
    <>
      <TimeSeries trace={run.traces[0]} />
      <div className="at-readout">
        <span>Observed</span>
        <b>{f.label}</b>
        {f.period !== null ? (
          <>
            <span>Period</span>
            <b>{fmt(f.period, 4)}</b>
          </>
        ) : (
          <>
            <span>Residual</span>
            <b>{fmt(f.residual, 3)}</b>
          </>
        )}
      </div>
      <small>{f.note}</small>
    </>
  )
}

function inspectIndex(p: Profile) {
  const match = p.up.findIndex((x) => x.s === 0.1)
  if (match !== -1 && p.up.length === 361) return match
  const scores = p.up.map((v, i) => Math.max(v.amplitude, p.down[i].amplitude))
  const peak = Math.max(...scores)
  return peak > 1e-8 ? scores.indexOf(peak) : Math.floor(p.up.length / 2)
}

function DrillDown({ entry, profile, load }: Launch & { entry: Entry; profile: Profile }) {
  const [index, select] = useState(() => inspectIndex(profile))
  const [direction, follow] = useState<Direction>('up')
  const point = profile[direction][index]
  const e = useMemo(() => selectedExperiment(entry.id, point), [entry.id, point])
  return (
    <>
      <div className="at-row at-selected">
        <div className="at-actions">
          <button onClick={() => follow('up')} aria-pressed={direction === 'up'}>
            Increasing <ArrowRight />
          </button>
          <button onClick={() => follow('down')} aria-pressed={direction === 'down'}>
            <ArrowLeft /> Decreasing
          </button>
        </div>
        <button className="primary" onClick={() => load(e)}>
          Open in simulator <ArrowUpRight />
        </button>
      </div>
      <div className="at-pair">
        <section>
          <div className="at-row">
            <strong>X amplitude</strong>
            <Legend />
          </div>
          <ResponsePlot profile={profile} index={index} direction={direction} select={select} />
          <div className="at-readout">
            <span>S</span>
            <b>{fmt(point.s, 6)}</b>
            <span>ΔX</span>
            <b>{amplitude(point.amplitude)}</b>
          </div>
          <input
            type="range"
            aria-label="Sweep signal level"
            min={0}
            max={profile.up.length - 1}
            value={index}
            style={{ '--fill': (100 * index) / (profile.up.length - 1) + '%' } as React.CSSProperties}
            aria-valuetext={'S = ' + fmt(point.s, 6)}
            onChange={(ev) => select(+ev.target.value)}
          />
          <small>Choose a signal on the plot or move the slider to replay that step.</small>
        </section>
        <section>
          <SelectedTrace key={direction + index} e={e} />
        </section>
      </div>
      <div className="at-notes">
        <p>
          <strong>Published label</strong> {explain(entry, direction)}
        </p>
        <Agreement entry={entry} />
      </div>
      <small>
        {reference[entry.id]
          ? 'SciPy LSODA reference sweep. The selected trace uses browser RK45 with the preceding reference state.'
          : 'Browser RK45 sweep. Each final state feeds into the next level.'}{' '}
        {profile.up.length} levels per direction, {e.settings.duration} time units each. ΔX measures the
        peak-to-trough range in the second half. Long transients can affect it.
      </small>
      <details>
        <summary>Promoter parameters and starting state</summary>
        <p>
          Initial (X, Y, Z) = ({point.initial.map((v) => fmt(v, 7)).join(', ')}). Parameter values are base-10
          logarithms.
        </p>
        <dl>
          {Object.entries(entry.params).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  )
}

function Example({ entry, load }: Launch & { entry: Entry }) {
  const [profile, setProfile] = useState(() => referenceProfile(entry.id))
  const [progress, update] = useState(0)
  const [error, fail] = useState('')
  const levels = 61
  useEffect(() => {
    if (reference[entry.id]) return
    const study = configure(selectedExperiment(entry.id), 'sweep')
    study.signal = { lo: entry.min, hi: entry.max, log: true }
    study.n = levels
    const runs: SweepPoint[] = []
    const w = new Worker(new URL('./explore/worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = ({ data }: MessageEvent<Report>) => {
      if (data.error) return fail(data.error)
      runs.push(...data.points.flatMap((p) => p.runs))
      update(runs.length)
      if (data.complete) {
        if (runs.length !== levels * 2) fail('Incomplete sweep. Reselect the barcode to retry.')
        else setProfile(browserProfile(runs))
        w.terminate()
      }
    }
    w.onerror = (evt) => fail(evt.message || 'Could not start the sweep worker.')
    w.postMessage(study)
    return () => w.terminate()
  }, [entry])
  return (
    <article>
      <div className="at-row">
        <h3>
          S from {fmt(entry.min, 4)} to {fmt(entry.max, 4)}
        </h3>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : profile ? (
        <DrillDown entry={entry} profile={profile} load={load} />
      ) : (
        <div className="at-progress" role="status">
          <p>
            Computing forward and reverse sweeps · {progress} / {2 * levels} levels
          </p>
          <progress max={2 * levels} value={progress} />
        </div>
      )}
    </article>
  )
}

export default function Atlas({ load }: Launch) {
  const [gallery, show] = useState(false)
  const [entry, select] = useState(zoo[0])
  const circuit = useMemo(() => selectedExperiment(entry.id).net, [entry])
  return (
    <div className="atlas">
      <div className="at-row at-head">
        <h1>AC–DC dynamical atlas</h1>
        <div className="at-actions">
          <button aria-pressed={!gallery} onClick={() => show(false)}>
            <ChartSpline /> Predict
          </button>
          <button aria-pressed={gallery} onClick={() => show(true)}>
            <BookOpen /> 29 barcodes
          </button>
        </div>
      </div>
      {gallery ? (
        <div className="at-gallery">
          <p className="at-key">
            Each shape is a computed response. X amplitude rises above the line as S increases and hangs below
            it as S decreases, scaled to its own peak. Hatching marks levels that were still settling.
          </p>
          <select
            className="at-select"
            aria-label="Published barcode"
            value={entry.id}
            onChange={(ev) => select(zoo.find((item) => item.id === ev.target.value)!)}
          >
            {zoo.map((item) => (
              <option key={item.id} value={item.id}>
                {item.barcode}
              </option>
            ))}
          </select>
          <div className="at-codes">
            {zoo.map((item) => (
              <button
                key={item.id}
                title={item.id}
                aria-pressed={entry.id === item.id}
                onClick={() => select(item)}
              >
                <Silhouette entry={item} />
                {item.barcode}
              </button>
            ))}
          </div>
          <div className="at-plate">
            <aside>
              <h2>{entry.barcode}</h2>
              <Graph net={circuit} />
              <p>S activates X. Two feedback loops share the same three genes.</p>
              <small>
                Read the first pair left to right as S rises, then the second pair right to left as S falls.
              </small>
            </aside>
            <Example key={entry.id} entry={entry} load={load} />
          </div>
        </div>
      ) : (
        <Prediction
          inspect={(id) => {
            select(zoo.find((item) => item.id === id)!)
            show(true)
          }}
        />
      )}
      <footer>
        {gallery && (
          <p>
            H · Hopf &nbsp; S · saddle-node on an invariant circle &nbsp; J · saddle-node jump &nbsp; L ·
            saddle-loop &nbsp; ∅ · no oscillatory entry
          </p>
        )}
        <p>
          Barcodes and parameter sets from{' '}
          <a href="https://doi.org/10.1016/j.cels.2026.101715" target="_blank" rel="noreferrer">
            Maretvadakethope et al. (2026), Figure 5
          </a>
          . The plots show numerical sweeps. The paper supplies the bifurcation labels.
        </p>
      </footer>
    </div>
  )
}
