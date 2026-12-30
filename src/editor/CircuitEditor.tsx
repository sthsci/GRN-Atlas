import { useState } from 'react'
import {
  ArrowRight,
  Plus,
  Network as Organize,
  Trash2,
  Pencil,
  SlidersHorizontal,
  RotateCcw,
  X,
  Activity,
  ChevronDown,
  ChevronUp,
  Link2,
} from 'lucide-react'
import { Graph } from '../Graph'
import { colour, layout, edgeName, gene, link } from '../presets'
import type { Experiment, Network, Edge, Gene } from '../types'
import { Icon, MathText, Numeric, Slider } from '../ui'
import { equations } from '../engine'
export type Edit = (fn: (draft: Experiment) => void) => void
export type Selection = { gene: string; edge?: number }
interface Props {
  e: Experiment
  edit: Edit
  sel: Selection
  select: (selection: Selection) => void
  hover: (id?: string) => void
  focus?: string
  onSignal: () => void
}
function LinkForm({
  net,
  save,
  cancel,
  initial,
}: {
  net: Network
  save: (e: Edge) => void
  cancel: () => void
  initial: string
}) {
  const [from, source] = useState(initial || net.genes[0].id)
  const [to, target] = useState(
    net.genes.find((g) => g.id !== from && !net.edges.some((e) => e.from === from && e.to === g.id))?.id ??
      net.genes[0].id
  )
  const [sign, setSign] = useState<1 | -1>(1)
  const options = net.genes.map((g) => (
    <option key={g.id} value={g.id}>
      {g.name}
    </option>
  ))
  const exists = net.edges.some((e) => e.from === from && e.to === to)
  return (
    <div className="linkForm">
      <div className="row">
        <strong>New interaction</strong>
        <Icon label="Cancel interaction" onClick={cancel}>
          <X />
        </Icon>
      </div>
      <div className="row">
        <select aria-label="Regulator" value={from} onChange={(ev) => source(ev.target.value)}>
          {options}
          {(net.inputs ?? ['S']).map(id => <option key={id} value={id}>{id} (input)</option>)}
        </select>
        <select aria-label="Sign" value={sign} onChange={(ev) => setSign(+ev.target.value as 1 | -1)}>
          <option value={1}>activates</option>
          <option value={-1}>represses</option>
        </select>
        <select aria-label="Target" value={to} onChange={(ev) => target(ev.target.value)}>
          {options}
        </select>
      </div>
      <button className="primary full" disabled={exists} onClick={() => save(link(from, to, sign))}>
        {exists ? 'Interaction already exists' : 'Connect'}
      </button>
    </div>
  )
}
export function NetworkPanel({ e, edit, sel, select, hover, focus, onSignal }: Props) {
  const { net } = e,
    { genes, edges } = net
  const [adding, add] = useState(false)
  const hill = net.kind === 'hill'
  function addGene() {
    const name = ['X', 'Y', 'Z', ...Array.from({ length: 33 }, (_, i) => 'G' + (i + 1))].find((v) =>
      genes.every((g) => g.name !== v)
    )!
    const id = 'g' + crypto.randomUUID().slice(0, 8)
    edit((d) => {
      d.net.genes.push(gene(id, name, 150, 130))
      layout(d.net)
    })
    select({ gene: id })
    add(false)
  }
  const [folded, fold] = useState(false)
  return (
    <aside className="circuit panel">
      <div className="networkMain">
        <div className="row section-head">
          <h3>Network</h3>
          <div className="tools">
            {hill && (
              <Icon
                label="Arrange nodes"
                disabled={genes.length === 0}
                onClick={() => edit((d) => layout(d.net))}
              >
                <Organize />
              </Icon>
            )}
            <Icon label={folded ? 'Expand network' : 'Collapse network'} onClick={() => fold(!folded)}>
              {folded ? <ChevronDown /> : <ChevronUp />}
            </Icon>
          </div>
        </div>
        {!folded && (
          <>
            <div className="plotter">
              {genes.length ? (
                <Graph
                  net={net}
                  selected={sel.edge == null ? sel.gene : undefined}
                  highlighted={focus}
                  activeEdge={sel.edge}
                  onGene={(id) => (!genes.some(g => g.id === id) ? onSignal() : select({ gene: id }))}
                  onEdge={(i) => select({ gene: edges[i].to, edge: i })}
                  onHover={hover}
                  onConnect={hill && !net.reactionModel ? (from, to) => {
                    if (!edges.some(e => e.from === from && e.to === to)) edit(d => d.net.edges.push(link(from, to, -1)))
                  } : undefined}
                  onMove={
                    hill
                      ? (id, p) =>
                          edit((d) => {
                            Object.assign(
                              d.net.genes.find((g) => g.id === id)!,
                              { x: p.x, y: p.y }
                            )
                          })
                      : undefined
                  }
                />
              ) : (
                <div className="empty">
                  <strong>Start with a gene</strong>
                  <p>Connect genes to create feedback.</p>
                </div>
              )}
            </div>
            <div className="connections">
              <span>
                <ArrowRight />
                Activation
              </span>
              <span>
                <svg viewBox="0 0 24 20">
                  <path d="M2 10h18m0-7v14" stroke="currentColor" strokeWidth="2" />
                </svg>
                Repression
              </span>
            </div>
            {hill && (
              <div className="edits">
                <button onClick={addGene} disabled={genes.length >= 32}>
                  <Plus />
                  Gene
                </button>
                <button disabled={!genes.length} onClick={() => add(!adding)}>
                  <Link2 />
                  Interaction
                </button>
              </div>
            )}
            {hill && !net.reactionModel && genes.length > 0 && (
              <p className="hint">Drag a connector to repress a gene. Choose Interaction for either sign.</p>
            )}
            {hill && adding && genes.length > 0 && (
              <LinkForm
                key={sel.gene}
                net={net}
                initial={sel.gene}
                cancel={() => add(false)}
                save={(edge) => {
                  edit((d) => {
                    d.net.edges.push(edge)
                    if (edge.from === 'S' && !edges.some((a) => a.from === 'S')) layout(d.net)
                  })
                  add(false)
                  select({ gene: edge.to, edge: edges.length })
                }}
              />
            )}
          </>
        )}
      </div>
      <div className="block">
        <div className="row">
          <h3>Model</h3>
          <span className="mini">{net.pythonOnly ? 'Per-gene mechanisms' : hill ? 'Hill regulation' : 'Promoter occupancy'}</span>
        </div>
        {hill && !net.pythonOnly ? (
          <label className="stack">
            Regulatory logic
            <select
              value={net.logic}
              onChange={(ev) => edit((d) => (d.net.logic = ev.target.value as Network['logic']))}
            >
              <option value="and">Multiplicative (AND)</option>
              <option value="or">Probabilistic OR</option>
              <option value="mean">Additive mean</option>
            </select>
          </label>
        ) : (
          <p className="hint">
            {net.pythonOnly ? 'Inspect and edit the promoter law under Mechanisms.' : `Fixed ${net.kind === 'dual' ? 'two-inducer' : 'one-inducer'} AC–DC topology. Adjust binding parameters on a log₁₀ scale.`}
          </p>
        )}
        <button className="full signal" onClick={onSignal}>
          <Activity />
          Input signal <span>{edges.some((a) => a.from === 'S') ? e.signal.type : 'Unlinked'}</span>
        </button>
      </div>
      {genes.length > 0 && !net.pythonOnly && (
        <div className="block eqs">
          <h3>Equations</h3>
          {equations(net).map((tex, i) => (
            <button
              className={'equation ' + (focus === genes[i].id ? 'highlight' : '')}
              onPointerEnter={() => hover(genes[i].id)}
              onPointerLeave={() => hover()}
              key={genes[i].id}
              onClick={() => select({ gene: genes[i].id })}
            >
              <span style={{ background: colour(i) }} />
              <MathText tex={tex} />
            </button>
          ))}
        </div>
      )}
    </aside>
  )
}
export function Parameters({
  e,
  edit,
  sel,
  select,
  hover,
  focus,
  onSignal,
  reset,
}: Props & { reset: () => void }) {
  const { net } = e,
    { genes, edges } = net
  const idx = genes.findIndex((g) => g.id === sel.gene)
  const g = genes[idx],
    edge = sel.edge == null ? undefined : edges[sel.edge]
  const hill = net.kind === 'hill'
  const [rename, setRename] = useState(false),
    [folded, fold] = useState(false)
  if (!g)
    return (
      <aside className="panel controls">
        <h3>Parameters</h3>
        <p className="hint">Add a gene to set its production and decay rates.</p>
      </aside>
    )
  const update = (k: keyof Pick<Gene, 'rate' | 'basal' | 'decay' | 'initial'>) => (v: number) =>
    edit((d) => (d.net.genes[idx][k] = v))
  const updateLink = (k: 'n' | 'k') => (v: number) => edit((d) => (d.net.edges[sel.edge!][k] = v))
  const selectedEdge = (i: number) => select({ gene: edges[i].to, edge: i })
  const removeGene = () => {
    edit((d) => {
      d.net.genes.splice(idx, 1)
      d.net.edges = d.net.edges.filter((a) => a.from !== g.id && a.to !== g.id)
    })
    select({ gene: genes.find((a) => a.id !== g.id)?.id ?? '' })
  }
  return (
    <aside className="panel controls">
      <div className="row section-head">
        <h3>Parameters</h3>
        <div className="tools">
          <Icon label="Reset parameters" onClick={reset}>
            <RotateCcw />
          </Icon>
          <Icon label={folded ? 'Expand parameters' : 'Collapse parameters'} onClick={() => fold(!folded)}>
            {folded ? <ChevronDown /> : <ChevronUp />}
          </Icon>
        </div>
      </div>
      {!folded && (
        <>
          <div className="geneTabs">
            {genes.map((a, i) => (
              <button
                key={a.id}
                style={{ '--gene': colour(i) } as React.CSSProperties}
                aria-pressed={idx === i && !edge}
                className={focus === a.id ? 'highlight' : ''}
                onClick={() => {
                  select({ gene: a.id })
                  setRename(false)
                }}
                onPointerEnter={() => hover(a.id)}
                onPointerLeave={() => hover()}
              >
                <b />
                {a.name}
              </button>
            ))}
          </div>
          {(!edge || !hill) && (
            <>
              <div className="row minor">
                <strong>Gene {g.name}</strong>
                {hill && (
                  <div className="tools">
                    <Icon label="Rename gene" onClick={() => setRename(!rename)}>
                      <Pencil />
                    </Icon>
                    <Icon label="Remove gene" onClick={removeGene}>
                      <Trash2 />
                    </Icon>
                  </div>
                )}
              </div>
              {rename && hill && (
                <form
                  className="row rename"
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    const name = String(new FormData(ev.currentTarget).get('name'))
                    if (name === 'S' || genes.some((v, i) => i !== idx && v.name === name)) {
                      ev.currentTarget
                        .querySelector('input')!
                        .setCustomValidity('Choose a unique gene name other than S.')
                      ev.currentTarget.reportValidity()
                      return
                    }
                    edit((d) => (d.net.genes[idx].name = name))
                    setRename(false)
                  }}
                >
                  <input
                    key={g.id}
                    required
                    name="name"
                    aria-label="Gene name"
                    defaultValue={g.name}
                    pattern="[A-Za-z][A-Za-z0-9_]{0,15}"
                    onInput={(ev) => ev.currentTarget.setCustomValidity('')}
                  />
                  <button>Rename</button>
                </form>
              )}
              <div className="sliders" style={{ '--accent': colour(idx) } as React.CSSProperties}>
                {hill && (
                  <>
                    <Slider
                      label="Production rate"
                      symbol="α"
                      value={g.rate}
                      set={update('rate')}
                      min={0.01}
                      max={100}
                      lower={0}
                      log
                    />
                    <Slider
                      label="Basal expression"
                      symbol="b"
                      value={g.basal}
                      set={update('basal')}
                      max={2}
                    />
                    <Slider
                      label="Degradation rate"
                      symbol="δ"
                      value={g.decay}
                      set={update('decay')}
                      min={0.01}
                      max={10}
                      lower={0}
                      log
                    />
                  </>
                )}
                <Slider
                  label="Initial level"
                  symbol={g.name + '₀'}
                  value={g.initial}
                  set={update('initial')}
                  max={hill ? 20 : 1}
                />
              </div>
            </>
          )}
          {hill && edges.length > 0 && (
            <div className="block">
              <div className="row">
                <h3>Interactions</h3>
                <small>{edges.length} total</small>
              </div>
              <div className="pills">
                {edges.map((a, i) => (
                  <button key={i} className={sel.edge === i ? 'active' : ''} onClick={() => selectedEdge(i)}>
                    {edgeName(net, a)}
                  </button>
                ))}
              </div>
              {edge ? (
                <div className="sliders">
                  <div className="row">
                    <select
                      aria-label="Interaction sign"
                      value={edge.sign}
                      onChange={(ev) =>
                        edit((d) => (d.net.edges[sel.edge!].sign = +ev.target.value as 1 | -1))
                      }
                    >
                      <option value={1}>Activation</option>
                      <option value={-1}>Repression</option>
                    </select>
                    <Icon
                      label="Delete interaction"
                      onClick={() => {
                        edit((d) => d.net.edges.splice(sel.edge!, 1))
                        select({ gene: g.id })
                      }}
                    >
                      <Trash2 />
                    </Icon>
                  </div>
                  <Slider
                    label="Threshold"
                    symbol="K"
                    value={edge.k}
                    min={0.01}
                    max={100}
                    lower={1e-12}
                    set={updateLink('k')}
                    log
                  />
                  <Slider
                    label="Hill coefficient"
                    symbol="n"
                    value={edge.n}
                    min={0.1}
                    max={8}
                    lower={1e-6}
                    set={updateLink('n')}
                  />
                  <button className="full" onClick={() => select({ gene: g.id })}>
                    Back to gene {g.name}
                  </button>
                </div>
              ) : (
                <p className="hint">
                  Select a link to edit its sign, threshold K and Hill coefficient n.
                </p>
              )}
            </div>
          )}
          {!hill && (
            <div className="block">
              <h3>Binding &amp; decay</h3>
              <p className="hint">Base-10 logarithms · n = 3</p>
              <div className="sliders">
                {Object.entries(net.params).map(([k, v]) => (
                  <Slider
                    key={k}
                    label={k
                      .replace('log_', '')
                      .replace('delta_', 'δ ')
                      .replace('_tilde', '')
                      .replaceAll('_', ' ')}
                    min={k.startsWith('log_c_') ? 0.0001 : -12}
                    max={12}
                    value={v}
                    set={(val) =>
                      edit((d) => {
                        d.net.params[k] = val
                      })
                    }
                  />
                ))}
              </div>
              <button className="full" onClick={onSignal}>
                <SlidersHorizontal />
                Change signal
              </button>
            </div>
          )}
        </>
      )}
    </aside>
  )
}
export function Solver({
  e,
  edit,
  count,
  setCount,
}: {
  e: Experiment
  edit: Edit
  count: number
  setCount: (n: number) => void
}) {
  return (
    <div className="fields">
      {(
        [
          ['duration', 'Duration'],
          ['dt', 'Sample interval'],
          ['maxStep', 'Maximum step'],
          ['atol', 'Absolute tolerance'],
          ['rtol', 'Relative tolerance'],
        ] as const
      ).map(([k, label]) => (
        <label key={k}>
          {label}
          <Numeric
            label={label}
            value={e.settings[k]}
            min={1e-15}
            set={(v) => edit((d) => (d.settings[k] = v))}
          />
        </label>
      ))}
      <label>
        Initial conditions
        <Numeric
          label="Initial conditions"
          value={count}
          set={(v) => setCount(Math.round(v))}
          min={1}
          max={24}
          step={1}
        />
      </label>
      <label>
        Random seed
        <Numeric
          label="Random seed"
          value={e.seed}
          set={(v) => edit((d) => (d.seed = Math.floor(v)))}
          max={4294967295}
          step={1}
        />
      </label>
      <p>
        Run 1 uses the specified levels. Extra starts use independent uniform draws from zero to the
        unregulated steady state (unit upper bound for AC–DC, minimum decay 0.01 for sampling).
      </p>
    </div>
  )
}
export function Signal({ e, edit }: { e: Experiment; edit: Edit }) {
  const { signal: s, net } = e
  const [target, setTarget] = useState(net.genes[0]?.id)
  const [points, setPoints] = useState(JSON.stringify(s.points)),
    [invalid, warn] = useState(false)
  return (
    <div className="fields">
      <label>
        Protocol
        <select
          aria-label="Protocol"
          value={s.type}
          onChange={(ev) => edit((d) => (d.signal.type = ev.target.value as typeof s.type))}
        >
          {['constant', 'step', 'pulse', 'periodic', 'increasing', 'decreasing', 'piecewise'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {s.type === 'piecewise' ? (
        <div>
          <label>
            Steps [time, level]
            <textarea rows={3} value={points} onChange={(ev) => setPoints(ev.target.value)} />
          </label>
          <button
            onClick={() => {
              try {
                const p = JSON.parse(points)
                if (
                  !Array.isArray(p) ||
                  !p.length ||
                  !p.every(
                    (pair, i) =>
                      Array.isArray(pair) &&
                      pair.length === 2 &&
                      pair.every((v) => Number.isFinite(v) && v >= 0) &&
                      (!i || pair[0] > p[i - 1][0])
                  )
                )
                  throw Error()
                edit((d) => (d.signal.points = p))
                warn(false)
              } catch {
                warn(true)
              }
            }}
          >
            Apply steps
          </button>
          {invalid && <p role="alert">Use nonnegative values with strictly increasing times.</p>}
        </div>
      ) : (
        <label>
          Signal level
          <Numeric label="Signal level" value={s.level} set={(v) => edit((d) => (d.signal.level = v))} />
        </label>
      )}
      {['step', 'pulse', 'periodic'].includes(s.type) && (
        <label>
          Start
          <Numeric label="Start" value={s.start} set={(v) => edit((d) => (d.signal.start = v))} />
        </label>
      )}
      {['pulse', 'periodic'].includes(s.type) && (
        <label>
          Width
          <Numeric label="Width" min={1e-8} value={s.width} set={(v) => edit((d) => (d.signal.width = v))} />
        </label>
      )}
      {s.type === 'periodic' && (
        <label>
          Period
          <Numeric
            label="Period"
            min={1e-8}
            value={s.period}
            set={(v) => edit((d) => (d.signal.period = v))}
          />
        </label>
      )}
      <p>
        Linked targets ·{' '}
        {net.edges
          .filter((a) => a.from === 'S')
          .map((a) => edgeName(net, a))
          .join(', ') || 'none'}
      </p>
      {net.kind === 'hill' && net.genes.length > 0 && (
        <div className="row">
          <select aria-label="Signal target" value={target} onChange={(ev) => setTarget(ev.target.value)}>
            {net.genes.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <button
            disabled={net.edges.some((a) => a.from === 'S' && a.to === target)}
            onClick={() =>
              edit((d) => {
                d.net.edges.push(link('S', target, 1))
                layout(d.net)
              })
            }
          >
            Connect S
          </button>
        </div>
      )}
    </div>
  )
}
