import { useMemo, useState } from 'react'
import { ArrowRight, ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { axesFor, hasInput } from '../explore/study'
import { clamp, fmt } from '../presets'
import { Numeric } from '../ui'
import type { PhaseMode } from '../Plots'
import type { Experiment } from '../types'
import { atPoint, defaultAxes, readPoint, validateAxes, type Pair, type Coords } from './model'
import { Live } from './Live'
import { Plane } from './Plane'
import './diagram.css'

interface Props {
  mode: PhaseMode
  experiment: Experiment
  choose: () => void
  load: (e: Experiment, starts: number) => void
}
const directions = ['Horizontal', 'Vertical']
function displayValue(value: number, { lo, hi }: Pair[number]) {
  const digits = 4 + Math.ceil(Math.log10(Math.abs(value) / (hi - lo)))
  return clamp(Number(value.toPrecision(clamp(digits, 8, 16))), lo, hi)
}

function limits(axes: Pair, values: Coords): Coords {
  return [clamp(values[0], axes[0].lo, axes[0].hi), clamp(values[1], axes[1].lo, axes[1].hi)]
}

export default function Diagram({ experiment, choose, load, mode }: Props) {
  const [base, update] = useState(experiment)
  const choices = useMemo(() => [...axesFor(base), ...axesFor(base, true)], [base])
  const [axes, setAxes] = useState(() => defaultAxes(base))
  const [point, move] = useState(() => readPoint(base, axes))
  const [n, grid] = useState(base.net.kind === 'hill' ? 24 : 12)
  const [count, sample] = useState(1)
  const [warning, warn] = useState('')
  const starts = axes.some((a) => a.key.startsWith('initial:')) ? 1 : count
  const request = useMemo(() => ({ base, axes, n, starts }), [base, axes, n, starts])
  const model = useMemo(() => atPoint(base, axes, point), [base, axes, point])
  const samples = base.settings.duration / base.settings.dt
  const tooLarge = samples > 100000 || samples * starts * base.net.genes.length > 2500000
  function selectAxis(i: number, key: string) {
    const next: Pair = [...axes]
    next[i] = choices.find((a) => a.key === key)!
    const values: Coords = [...point]
    values[i] = readPoint(base, next)[i]
    setAxes(next)
    move(limits(next, values))
    warn('')
  }
  function enter(i: number, value: number) {
    const values: Coords = [...point]
    values[i] = value
    move(values)
  }
  function setPoint(values: Coords) {
    move((prev) => {
      const next = limits(axes, values)
      return next.every((v, i) => v === prev[i]) ? prev : next
    })
  }
  function initial(i: number, j: number, x: number, y: number) {
    const next = structuredClone(base)
    next.net.genes[i].initial = x
    next.net.genes[j].initial = y
    update(next)
    move(
      limits(
        axes,
        axes.map((a, k) => (a.key === 'initial:' + i ? x : a.key === 'initial:' + j ? y : point[k])) as Coords
      )
    )
  }
  function reset() {
    const original = defaultAxes(experiment)
    update(experiment)
    setAxes(original)
    move(readPoint(experiment, original))
    grid(experiment.net.kind === 'hill' ? 24 : 12)
    sample(1)
    warn('')
  }
  return (
    <div className="pd">
      <header className="pd-top">
        <div>
          <button type="button" className="circuitName" aria-label="Choose circuit" onClick={choose}>
            <h1>{base.net.name}</h1>
            <ChevronDown />
          </button>
          <p id="pd-instructions">
            Drag the pin or use the arrow keys. Select a colour to try that behaviour.
          </p>
        </div>
        <div className="tools">
          <button onClick={reset}>
            <RotateCcw /> Reset
          </button>
          <button className="primary" disabled={tooLarge} onClick={() => load(model, starts)}>
            Open in simulator <ArrowRight />
          </button>
        </div>
      </header>
      <div className="pd-layout">
        <section className="pd-field" aria-label="Parameter phase diagram">
          <div className="row pd-section">
            <h2>Phase diagram</h2>
            <small>
              {hasInput(model) ? 'Constant S = ' + fmt(model.signal.level, 5) : 'Autonomous system'}
            </small>
          </div>
          <div className="pd-axes">
            {axes.map((axis, i) => (
              <div key={i} className="pd-axis">
                <span aria-hidden="true">{i === 0 ? '↔' : '↕'}</span>
                <select
                  aria-label={directions[i] + ' parameter'}
                  value={axis.key}
                  onChange={(ev) => selectAxis(i, ev.target.value)}
                >
                  {choices.map((a) => (
                    <option key={a.key} disabled={a.key === axes[1 - i].key} value={a.key}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <Numeric
                  key={axis.key}
                  label={directions[i] + ' value'}
                  value={displayValue(point[i], axis)}
                  min={axis.lo}
                  max={axis.hi}
                  set={(value) => enter(i, value)}
                />
              </div>
            ))}
          </div>
          {tooLarge ? (
            <p role="alert">
              Increase the sampling interval in the simulator or reduce the number of starts.
            </p>
          ) : (
            <Plane request={request} point={point} setPoint={setPoint} />
          )}
          <details className="pd-settings">
            <summary>
              <SlidersHorizontal /> Ranges and sampling
            </summary>
            <form
              key={JSON.stringify([axes, n, starts])}
              onSubmit={(ev) => {
                ev.preventDefault()
                const values = new FormData(ev.currentTarget)
                const next = axes.map((a, i) => ({
                  ...a,
                  lo: Number(values.get('lo' + i)),
                  hi: Number(values.get('hi' + i)),
                  log: values.get('scale' + i) === 'log',
                })) as Pair
                const problem = validateAxes(next)
                warn(problem)
                if (problem) return
                setAxes(next)
                move(limits(next, point))
                grid(Number(values.get('grid')))
                sample(Number(values.get('starts') ?? 1))
              }}
            >
              {axes.map((a, i) => (
                <div className="pd-range" key={a.key}>
                  <strong>{a.name}</strong>
                  <label>
                    Min
                    <input
                      aria-label={directions[i] + ' minimum'}
                      type="number"
                      name={'lo' + i}
                      step="any"
                      defaultValue={a.lo}
                      required
                    />
                  </label>
                  <label>
                    Max
                    <input
                      aria-label={directions[i] + ' maximum'}
                      type="number"
                      name={'hi' + i}
                      step="any"
                      defaultValue={a.hi}
                      required
                    />
                  </label>
                  <label>
                    Scale
                    <select
                      aria-label={directions[i] + ' scale'}
                      name={'scale' + i}
                      defaultValue={a.log ? 'log' : 'linear'}
                    >
                      <option value="linear">Linear</option>
                      <option value="log" disabled={a.domain === 'signed'}>
                        Log
                      </option>
                    </select>
                  </label>
                </div>
              ))}
              <div className="pd-settings-row">
                <label>
                  Grid
                  <select name="grid" defaultValue={n}>
                    {[12, 24, 40].map((k) => (
                      <option key={k} value={k}>
                        {k} × {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Initial states
                  <select
                    name="starts"
                    defaultValue={starts}
                    disabled={axes.some((a) => a.key.startsWith('initial:'))}
                  >
                    <option value="1">Current</option>
                    <option value="3">Three starts</option>
                  </select>
                </label>
                <button type="submit">Apply</button>
              </div>
              {warning && <p role="alert">{warning}</p>}
            </form>
          </details>
        </section>
        {!tooLarge && <Live mode={mode} model={model} starts={starts} onInitial={initial} />}
      </div>
      <p className="pd-note">
        Each tile samples its centre. The pin runs a separate simulation at the selected values. Hatching
        marks tiles with at least one unresolved start. Boundaries depend on grid spacing, initial conditions
        and run time.
        {hasInput(model) && base.signal.type !== 'constant'
          ? ' This diagram holds the input constant, including when opened in the simulator.'
          : ''}
      </p>
    </div>
  )
}
