import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import type { Design } from './math'
import { axesFor, hasInput, limit, type Axis, type Range, type Study } from './study'

type Change = (patch: Partial<Study>) => void

function NumberBox({
  label,
  value,
  onChange,
  min,
  max,
  integer,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  integer?: boolean
}) {
  const [raw, setRaw] = useState<string>()
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={integer ? 1 : 'any'}
        value={raw ?? (Number.isFinite(value) ? value : '')}
        onChange={(ev) => {
          setRaw(ev.target.value)
          onChange(ev.target.valueAsNumber)
        }}
        onBlur={() => setRaw(undefined)}
      />
    </label>
  )
}

function Bounds({
  range,
  change,
  domain,
}: {
  range: Range
  change: (v: Range) => void
  domain: Axis['domain']
}) {
  return (
    <div className="ex-range">
      <NumberBox
        label="From"
        value={range.lo}
        min={domain === 'signed' ? undefined : 0}
        onChange={(lo) => change({ ...range, lo })}
      />
      <NumberBox
        label="To"
        value={range.hi}
        min={domain === 'signed' ? undefined : 0}
        onChange={(hi) => change({ ...range, hi })}
      />
      {domain !== 'signed' && (
        <label>
          Scale
          <select
            aria-label="Scale"
            value={range.log ? 'log' : 'linear'}
            onChange={(ev) => change({ ...range, log: ev.target.value === 'log' })}
          >
            <option value="linear">Linear</option>
            <option value="log">Log</option>
          </select>
        </label>
      )}
    </div>
  )
}

function Parameters({ s, change }: { s: Study; change: Change }) {
  const { mode, axes, base } = s
  const choices = axesFor(base, mode === 'basin').filter((a) => mode !== 'tree' || a.key !== 'signal')
  const next = choices.find((a) => !axes.some((other) => other.key === a.key))
  const max = mode === 'sample' || mode === 'tree' ? 8 : 2
  function edit(i: number, axis: Axis) {
    change({ axes: axes.map((a, j) => (j === i ? axis : a)), screen: s.screen && axis.key !== 'signal' })
  }
  return (
    <>
      {axes.map((a, i) => (
        <div key={a.key} className="ex-dim">
          <div className="ex-head">
            <label>
              {i < 2 ? ['Horizontal axis', 'Vertical axis'][i] : 'Parameter ' + (i + 1)}
              <select
                value={a.key}
                onChange={(ev) =>
                  edit(
                    i,
                    choices.find((k) => k.key === ev.target.value)!
                  )
                }
              >
                {choices.map((option) => (
                  <option
                    key={option.key}
                    value={option.key}
                    disabled={axes.some((ax, j) => ax.key === option.key && i !== j)}
                  >
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
            {axes.length > 1 && (
              <button
                type="button"
                title={'Remove ' + a.name}
                onClick={() => change({ axes: axes.filter((_, j) => j !== i) })}
              >
                <Minus size={15} />
              </button>
            )}
          </div>
          <Bounds range={a} change={(v) => edit(i, { ...a, ...v })} domain={a.domain} />
        </div>
      ))}
      {next && axes.length < max && (
        <button
          type="button"
          onClick={() => change({ axes: [...axes, next], screen: s.screen && next.key !== 'signal' })}
        >
          <Plus size={14} /> Add parameter
        </button>
      )}
      {base.net.kind !== 'hill' && mode !== 'basin' && (
        <small>Parameters prefixed with log are already in base 10.</small>
      )}
    </>
  )
}

export function Controls({ s, change }: { s: Study; change: Change }) {
  const { mode, base } = s
  const samples = mode === 'sample' || mode === 'tree'
  const protocol = mode === 'sweep' || mode === 'tree'
  const multiple = mode === 'sample' || mode === 'map'
  return (
    <>
      {mode !== 'sweep' && <Parameters s={s} change={change} />}
      {mode === 'sample' && hasInput(base) && !s.axes.some((a) => a.key === 'signal') && (
        <label className="ex-check">
          <input
            type="checkbox"
            checked={s.screen}
            onChange={(ev) => change({ screen: ev.target.checked })}
          />
          Screen for hysteresis
        </label>
      )}
      {(protocol || s.screen) && (
        <div className="ex-dim">
          <strong>Signal S</strong>
          <Bounds range={s.signal} domain="nonnegative" change={(signal) => change({ signal })} />
        </div>
      )}
      {samples && (
        <div className="ex-controls-row">
          <label>
            Sampling
            <select
              value={s.design}
              onChange={(e) => change({ design: e.target.value as Design })}
            >
              <option value="lhs">Latin hypercube</option>
              <option value="sobol">Sobol</option>
              <option value="uniform">Random</option>
            </select>
          </label>
        </div>
      )}
      <div className="ex-controls-row">
        <NumberBox
          label={mode === 'sweep' ? 'Levels each way' : samples ? 'Samples' : 'Steps per axis'}
          value={s.n}
          min={2}
          max={limit(mode)}
          integer
          onChange={(n) => change({ n })}
        />
        {multiple && (
          <NumberBox
            label="Starts per point"
            value={s.starts}
            min={1}
            max={24}
            integer
            onChange={(starts) => change({ starts })}
          />
        )}
        {(mode === 'tree' || s.screen) && (
          <NumberBox
            label="Signal levels"
            value={s.levels}
            min={2}
            max={101}
            integer
            onChange={(levels) => change({ levels })}
          />
        )}
      </div>
      <div className="ex-controls-row">
        <NumberBox
          label={protocol ? 'Time per level' : 'Duration'}
          value={base.settings.duration}
          min={0}
          onChange={(duration) => change({ base: { ...base, settings: { ...base.settings, duration } } })}
        />
        {(multiple || samples) && (
          <NumberBox
            label="Seed"
            value={base.seed}
            integer
            min={0}
            max={4294967295}
            onChange={(seed) => change({ base: { ...base, seed } })}
          />
        )}
      </div>
      {!protocol && !s.axes.some((a) => a.key === 'signal') && base.net.edges.some((a) => a.from === 'S') && (
        <NumberBox
          label="Fixed input S"
          min={0}
          value={base.signal.level}
          onChange={(level) => change({ base: { ...base, signal: { ...base.signal, level } } })}
        />
      )}
    </>
  )
}
