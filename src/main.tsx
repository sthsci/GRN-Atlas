import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Save,
  FolderOpen,
  Download,
  Upload,
  Undo2,
  Redo2,
  RotateCcw,
  ChevronDown,
  Settings2,
  Play,
  Pause,
  SkipBack,
  Copy,
  Moon,
  Sun,
  Pin,
  BookOpen,
  Check,
  Share2,
  FileText,
  Trash2,
  ArrowRight,
  Layers,
  ChartSpline,
  Activity,
  ArrowUpRight,
} from 'lucide-react'
import thinker from '../docs/assets/grn-atlas.svg?inline'
import type { Experiment } from './types'
import { TimePlot, Phase, type Runs } from './Plots'
import { preset, presets, fmt, clamp, colour, initialStates } from './presets'
import { equations } from './engine'
import {
  parseExperiment,
  share,
  config,
  csv,
  parameters,
  download,
  figure,
  library,
  fromShare,
  type Saved,
} from './io'
import { NetworkPanel, Parameters, Signal, Solver, type Edit, type Selection } from './Editor'
import { pythonScript, pythonReplay } from './python'
import { Icon, Modal } from './ui'
import { Gallery } from './Gallery'
import { Strata } from './ink'
import { Theory } from './Theory'
import '@fontsource-variable/schibsted-grotesk'
import 'katex/dist/katex.min.css'
import './style.css'
const Diagram = lazy(() => import('./diagram/Diagram'))
const Explore = lazy(() => import('./Explore'))
const Atlas = lazy(() => import('./Atlas'))
const Compare = lazy(() => import('./Compare'))
const tabs = ['Simulator', 'Phase diagram', 'Explore', 'Atlas', 'Compare', 'Theory'] as const
type Page = (typeof tabs)[number]
type Dialog =
  | 'Example circuits'
  | 'Solver settings'
  | 'Input signal'
  | 'Experiments'
  | 'Export'
  | 'Numerical diagnostics'
  | 'Save experiment'
  | null
const fresh = preset()
const first = (e: Experiment) => ({ gene: e.net.genes[0]?.id ?? '' })
const err = (ex: unknown) => (ex instanceof Error ? ex.message : String(ex))
const filename = (e: Experiment) => e.net.name.replace(/[^\w-]+/g, '-')
function App() {
  const [unsupported, retainUnsupported] = useState('')
  const [page, changePage] = useState<Page>('Simulator'),
    [dialog, open] = useState<Dialog>(null)
  const [e, set] = useState(fresh),
    [base, setBase] = useState(fresh),
    [pin, pinTo] = useState(fresh)
  const [sel, select] = useState<Selection>(first(e)),
    [focus, hover] = useState<string>()
  const [spatial, setSpatial] = useState(false)
  const phaseMode = (workspace: Page) => ({ spatial: spatial && page === workspace, setSpatial })
  const [dark, night] = useState(false),
    [clean, publish] = useState(false)
  const [results, receive] = useState<{ model: Experiment; data: Runs } | null>(null)
  const [error, fail] = useState(''),
    [toast, tell] = useState(''),
    [link, setLink] = useState('')
  const [count, setCount] = useState(1),
    [run, pick] = useState(0),
    [expanded, expand] = useState(false)
  const [pos, scrub] = useState(1),
    [playing, play] = useState(false),
    [speed, rate] = useState(1)
  const [records, list] = useState<Saved[]>([]),
    [past, store] = useState<Experiment[]>([]),
    [future, redo] = useState<Experiment[]>([])
  const [diagram, mapCircuit] = useState<Experiment>()
  const [exploring, remember] = useState<Experiment>()
  const history = useRef(0)
  const runs = results?.model === e ? results.data : undefined
  const tr = runs?.traces[run],
    info = runs?.features[run]
  const n = (tr?.t.length ?? 1) - 1,
    frame = clamp(Math.round(n * pos), 0, n)
  const { net } = e
  const idx = Math.max(
    0,
    net.genes.findIndex((g) => g.id === sel.gene)
  )
  const name = net.genes[idx]?.name
  const linked = net.edges.some((a) => a.from === 'S')
  const [overlay, show] = useState(false)
  const active = net.genes.length > 0
  function navigate(p: Page) {
    changePage(p)
    tell('')
    play(false)
    hover(undefined)
    open(null)
    if (p === 'Explore') remember(e)
    if (p === 'Phase diagram' && page !== p) mapCircuit(e)
    if (p !== 'Phase diagram' && ['#phase', '#phase-3d'].includes(location.hash))
      window.history.replaceState(null, '', location.pathname + location.search)
    window.scrollTo(0, 0)
  }
  function replace(next: Experiment, starts = 1) {
    history.current = 0
    redo([])
    store([])
    set(next)
    setBase(next)
    pick(0)
    select(first(next))
    setCount(starts)
    expand(false)
    show(false)
    navigate('Simulator')
  }
  const edit: Edit = (fn) => {
    const next = structuredClone(e)
    fn(next)
    const recent = document.activeElement?.matches('input[type=range]') && Date.now() - history.current < 350
    if (!recent) store((old) => [...old.slice(-59), e])
    history.current = Date.now()
    redo([])
    set(next)
  }
  function undo(forward = false) {
    const next = (forward ? future : past).at(-1)
    if (!next) return
    if (forward) {
      store([...past, e])
      redo(future.slice(0, -1))
    } else {
      redo([...future, e])
      store(past.slice(0, -1))
    }
    set(next)
    select(first(next))
    history.current = 0
    hover(undefined)
  }
  useEffect(() => {
    const openHash = () => {
      if (['#phase', '#phase-3d'].includes(location.hash)) {
        setSpatial(location.hash === '#phase-3d')
        navigate('Phase diagram')
      }
      if (location.hash.startsWith('#model='))
        fromShare(location.hash)
          .then((next) => replace(next.e, next.count))
          .catch(() => tell('This link does not contain a valid experiment.'))
    }
    openHash()
    window.addEventListener('hashchange', openHash)
    return () => window.removeEventListener('hashchange', openHash)
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => tell(''), 3800)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (
        dialog ||
        page !== 'Simulator' ||
        !(ev.metaKey || ev.ctrlKey) ||
        ev.key.toLowerCase() !== 'z' ||
        (ev.target as Element)?.matches('input,textarea')
      )
        return
      ev.preventDefault()
      undo(ev.shiftKey)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    play(false)
    scrub(1)
    pick(0)
    fail('')
    receive(null)
    if (!active) return
    if (
      e.settings.duration / e.settings.dt > 100000 ||
      (e.settings.duration / e.settings.dt) * count * net.genes.length > 2500000
    ) {
      fail('Too many samples. Increase the sample interval or reduce the number of starts.')
      return
    }
    const worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => (data.error ? fail(data.error) : receive({ model: e, data }))
    worker.onerror = (event) => fail(event.message || 'The solver worker could not start.')
    const timer = setTimeout(() => worker.postMessage({ e, count }), 45)
    return () => {
      clearTimeout(timer)
      worker.terminate()
    }
  }, [e, count])
  useEffect(() => {
    if (!playing || !n) return
    const t0 = performance.now(),
      origin = pos === 1 ? 0 : pos
    let id: number
    const tick = (t: number) => {
      const p = origin + ((t - t0) * speed) / 13000
      scrub(Math.min(1, p))
      if (p >= 1) play(false)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, speed, n])
  async function showLibrary() {
    open('Experiments')
    try {
      list(await library('list'))
    } catch {
      tell('Browser storage is unavailable. Use JSON export to save.')
    }
  }
  async function save(title: string) {
    try {
      const obj = { ...e, net: { ...net, name: title.trim() || net.name } }
      await library('save', { time: Date.now(), e: obj, count })
      open(null)
      tell('Experiment saved on this device.')
    } catch {
      tell('Storage unavailable. Use JSON export instead.')
    }
  }
  const props = {
    e,
    edit,
    sel: net.genes.some((g) => g.id === sel.gene) ? sel : first(e),
    select,
    hover,
    focus,
    onSignal: () => open('Input signal'),
  }
  const opts = presets.find(([title], i) => {
    if (title !== net.name) return false
    const template = preset(i).net
    return (
      template.genes.length === net.genes.length &&
      template.edges.length === net.edges.length &&
      template.edges.every((a) =>
        net.edges.some((b) => a.from === b.from && a.to === b.to && a.sign === b.sign)
      )
    )
  })
  const jump = (i: number) => {
    play(false)
    scrub(i / Math.max(1, n))
  }
  const saveFigure = (type: string, kind: 'svg' | 'png') => {
    const svg = document.querySelector<SVGSVGElement>(`[data-figure="${type}"]`)
    if (svg) figure(svg, kind, e, count).catch(() => tell('The figure could not be exported.'))
  }
  return (
    <div className={'app' + (dark ? ' dark' : '') + (clean ? ' clean' : '')}>
      <div className="navBar">
        <div className="navInner">
          <button className="brand" onClick={() => navigate('Simulator')}>
            <img src={thinker} width="54" height="54" alt="" />
            <span>GRN Atlas</span>
          </button>
          <nav aria-label="Workspace">
            {tabs.map((t) => (
              <button
                key={t}
                aria-label={t}
                aria-current={page === t ? 'page' : undefined}
                onClick={() => navigate(t)}
              >
                {t === 'Phase diagram' ? (
                  <>
                    Phase<span className="navDiagram"> diagram</span>
                  </>
                ) : (
                  t
                )}
              </button>
            ))}
          </nav>
          <div className="tools global">
            <a className="apiDocsLink" href="./api/" aria-label="Python API documentation" title="Python API documentation">
              <BookOpen size={17} />
              <span>API</span>
            </a>
            <button className="openBtn" aria-label="Experiments" onClick={showLibrary}>
              <FolderOpen />
              <span>Experiments</span>
            </button>
            <Icon
              label="Publication mode"
              active={clean}
              onClick={() => {
                publish(!clean)
                if (!clean) night(false)
              }}
            >
              <FileText />
            </Icon>
            <Icon
              label={dark ? 'Light mode' : 'Dark mode'}
              onClick={() => {
                night(!dark)
                publish(false)
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </Icon>
          </div>
        </div>
      </div>
      <main>
        <section className="simulator" hidden={page !== 'Simulator'}>
          <div className="top">
            <div className="title">
              <button
                aria-label="Choose circuit"
                className="circuitName"
                onClick={() => open('Example circuits')}
              >
                <h1>{net.name}</h1>
                <ChevronDown />
              </button>
              <div className="modelMeta">
                <span>{net.genes.length} {net.genes.length === 1 ? 'gene' : 'genes'}</span>
                <span>{net.edges.length} {net.edges.length === 1 ? 'interaction' : 'interactions'}</span>
                {opts?.[2] && (
                  <a
                    href={'https://doi.org/' + opts[2]}
                    target="_blank"
                    rel="noreferrer"
                    title={'Reference for ' + opts[0] + ' · ' + opts[2]}
                  >
                    Reference <ArrowUpRight size={14} />
                  </a>
                )}
              </div>
            </div>
            <div className="tools commands">
              <Icon label="Undo" onClick={() => undo()} disabled={!past.length}>
                <Undo2 />
              </Icon>
              <Icon label="Redo" onClick={() => undo(true)} disabled={!future.length}>
                <Redo2 />
              </Icon>
              <Icon label="Reset circuit" onClick={() => replace(base)}>
                <RotateCcw />
              </Icon>
              <em />
              <Icon
                label="Duplicate circuit"
                onClick={() => {
                  pinTo(e)
                  replace({ ...e, net: { ...net, name: net.name.slice(0, 72) + ' copy' } }, count)
                  tell('Original pinned. Edit the copy and open Compare.')
                }}
              >
                <Copy />
              </Icon>
              <Icon
                label="Pin for comparison"
                disabled={!active}
                onClick={() => {
                  pinTo(e)
                  tell('Pinned ' + net.name + '. Edit the circuit, then open Compare.')
                }}
              >
                <Pin />
              </Icon>
              <button onClick={() => open('Save experiment')}>
                <Save />
                Save
              </button>
              <button
                className="primary"
                onClick={() => {
                  setLink('')
                  open('Export')
                }}
              >
                <Download />
                Export
              </button>
            </div>
          </div>
          <div className="bench">
            <NetworkPanel key={base.net.name} {...props} />
            <section className="charts panel">
              <div className="row section-head">
                <h3>Time series</h3>
                {info && (
                  <button
                    className={'behaviour ' + info.label}
                    onClick={() => open('Numerical diagnostics')}
                    title={info.note}
                    aria-label={'Observed dynamics: ' + info.label + '. View numerical diagnostics'}
                  >
                    <Activity aria-hidden="true" />
                    {info.label}
                  </button>
                )}
              </div>
              {!active ? (
                <div className="empty">
                  <ChartSpline size={36} />
                  <h2>Draw a circuit to begin</h2>
                  <p>Choose a preset or add your first gene.</p>
                  <button onClick={() => open('Example circuits')}>Browse examples</button>
                </div>
              ) : error ? (
                <div className="empty" role="alert">
                  <p>{error}</p>
                  <button onClick={() => open('Solver settings')}>Solver settings</button>
                </div>
              ) : runs && tr && info ? (
                <>
                  <TimePlot
                    e={e}
                    runs={runs}
                    frame={frame}
                    focus={focus}
                    hover={hover}
                    scrub={jump}
                    run={run}
                    showSignal={linked && overlay}
                    expand={expanded}
                    toggle={() => expand(!expanded)}
                  />
                  {(linked || count > 1) && (
                    <div className="row extras">
                      {linked && (
                        <label>
                          <input
                            type="checkbox"
                            checked={overlay}
                            onChange={(ev) => show(ev.target.checked)}
                          />{' '}
                          Show input S
                        </label>
                      )}
                      {count > 1 && (
                        <label>
                          Selected start{' '}
                          <select value={run} onChange={(ev) => pick(+ev.target.value)}>
                            {runs.traces.map((_, j) => (
                              <option key={j} value={j}>
                                {j + 1}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                  {!expanded && (
                    <div className="bottomPlot">
                      {net.genes.length > 1 && (
                        <Phase
                          mode={phaseMode('Simulator')}
                          scrub={jump}
                          key={net.genes.length}
                          e={e}
                          runs={runs}
                          frame={frame}
                          run={run}
                          setInitial={(i, j, x, y) => {
                            pick(0)
                            edit((d) => {
                              d.net.genes[i].initial = x
                              d.net.genes[j].initial = y
                            })
                          }}
                        />
                      )}
                      <div className="stats">
                        <div className="row">
                          <h3>Statistics</h3>
                          <span className="selectedName" style={{ color: colour(idx) }}>
                            {name}
                          </span>
                        </div>
                        <dl>
                          {[
                            ['Peak to peak', fmt(info.amplitude[idx], 4)],
                            ['Mean', fmt(info.mean[idx], 4)],
                            ['Variance', fmt(info.variance[idx], 4)],
                            ['Run period', info.period == null ? '—' : fmt(info.period, 4)],
                          ].map(([k, v]) => (
                            <div key={k}>
                              <dt>{k}</dt>
                              <dd>{v}</dd>
                            </div>
                          ))}
                        </dl>
                        <p className="hint">
                          Last half · <i>t</i> = {fmt(tr.t[n] / 2, 4)}–{fmt(tr.t[n], 4)}
                        </p>
                        <button className="textAction" onClick={() => open('Numerical diagnostics')}>
                          Diagnostics <ArrowRight />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="empty" role="status">
                  Integrating…
                </div>
              )}
            </section>
            <Parameters
              {...props}
              reset={() => {
                if (base.net.genes.map((g) => g.id).join() !== net.genes.map((g) => g.id).join()) {
                  tell('Use Reset circuit to restore the starting network.')
                  return
                }
                edit((d) => {
                  d.net.params = structuredClone(base.net.params)
                  d.net.genes.forEach((g, i) => {
                    const { rate, initial, basal, decay } = base.net.genes[i]
                    Object.assign(g, { rate, initial, basal, decay })
                  })
                  for (const a of d.net.edges) {
                    const b = base.net.edges.find((b) => b.from === a.from && b.to === a.to)
                    a.k = b?.k ?? 1
                    a.n = b?.n ?? 2
                  }
                })
              }}
            />
            <div className="transport">
              <div className="tools">
                <Icon label="Restart" disabled={!tr} onClick={() => jump(0)}>
                  <SkipBack />
                </Icon>
                <button
                  className="primary play"
                  disabled={!tr}
                  aria-label={playing ? 'Pause' : 'Play'}
                  onClick={() => play(!playing)}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <select aria-label="Playback speed" value={speed} onChange={(ev) => rate(+ev.target.value)}>
                  {[0.25, 0.5, 1, 2, 4].map((v) => (
                    <option key={v} value={v}>
                      {v}×
                    </option>
                  ))}
                </select>
              </div>
              <span className="clock">
                t = {fmt(tr?.t[frame] ?? 0, 4)} <small>of {e.settings.duration}</small>
              </span>
              <div className="timeline" title="Stacked expression over time. Drag to inspect a sample.">
                {tr && (
                  <>
                    <Strata values={tr.values} />
                    <i style={{ left: (n ? frame / n : 0) * 100 + '%' }} />
                  </>
                )}
                <input
                  type="range"
                  aria-label="Timeline"
                  aria-valuetext={tr ? 'Time ' + tr.t[frame] : undefined}
                  min={0}
                  max={n}
                  value={frame}
                  disabled={!tr}
                  onChange={(ev) => jump(+ev.target.value)}
                />
              </div>
              {tr && (
                <span className="instant" title="Selected gene at the playback time">
                  <i style={{ color: colour(idx) }}>{name}</i> {fmt(tr.values[frame][idx], 4)}
                </span>
              )}
              <button className="solver" aria-label="Solver settings" onClick={() => open('Solver settings')}>
                <Settings2 /> RK45 <span>·</span> Settings
              </button>
            </div>
          </div>
          <div className="footnote">
            <span>{opts?.[1] ?? 'Select a gene or interaction to edit its parameters.'}</span>
            {tr && <span>Δt = {e.settings.dt} · {tr.t.length} samples · {tr.steps} accepted · {tr.rejected} rejected</span>}
          </div>
        </section>
        <Suspense fallback={<p>Loading…</p>}>
          {diagram && (
            <div hidden={page !== 'Phase diagram'}>
              {diagram.net.genes.length ? (
                <Diagram
                  key={JSON.stringify(diagram)}
                  experiment={diagram}
                  mode={phaseMode('Phase diagram')}
                  load={replace}
                  choose={() => open('Example circuits')}
                />
              ) : (
                <div className="empty">
                  <h2>Start with a circuit</h2>
                  <p>Choose a circuit or add a gene in the simulator to map two parameters.</p>
                  <button onClick={() => open('Example circuits')}>Browse examples</button>
                </div>
              )}
            </div>
          )}
          {exploring && (
            <div hidden={page !== 'Explore'}>
              <Explore experiment={exploring} load={replace} />
            </div>
          )}
          {page === 'Atlas' && <Atlas load={replace} />}
          {page === 'Compare' && (
            <>
              <div className="comparisonTools">
                Pinned · {pin.net.name}
                <button disabled={!active} onClick={() => pinTo(e)}>
                  <Pin />
                  Pin current
                </button>
              </div>
              {active && pin.net.genes.length ? (
                <Compare key={JSON.stringify(pin)} original={pin} experiment={e} load={replace} />
              ) : (
                <p>Add genes before comparing circuits.</p>
              )}
            </>
          )}
          {page === 'Theory' && <Theory load={replace} />}
        </Suspense>
      </main>
      {dialog && (
        <Modal title={dialog} wide={dialog === 'Example circuits'} close={() => open(null)}>
          {dialog === 'Example circuits' && (
            <Gallery
              load={(next) => {
                if (page === 'Phase diagram' && next.net.genes.length) {
                  open(null)
                  mapCircuit(next)
                } else replace(next)
              }}
            />
          )}
          {dialog === 'Solver settings' && <Solver e={e} edit={edit} count={count} setCount={setCount} />}
          {dialog === 'Input signal' && <Signal e={e} edit={edit} />}
          {dialog === 'Save experiment' && (
            <form
              className="stack"
              onSubmit={(ev) => {
                ev.preventDefault()
                save(String(new FormData(ev.currentTarget).get('title')))
              }}
            >
              <label>
                Experiment name
                <input autoFocus name="title" defaultValue={net.name} maxLength={80} />
              </label>
              <p>Stored in this browser. Export JSON to keep a portable copy.</p>
              <button className="primary">
                <Check />
                Save locally
              </button>
            </form>
          )}
          {dialog === 'Experiments' && (
            <>
              <div className="row">
                <button onClick={() => open('Example circuits')}>
                  <Layers />
                  Examples
                </button>
                <label className="upload">
                  <Upload />
                  Import JSON
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={async (ev) => {
                      const f = ev.target.files?.[0]
                      if (!f) return
                      try {
                        if (f.size > 2e6) throw Error('Select a JSON file under 2 MB.')
                        const raw = await f.text()
                        if (JSON.parse(raw).schema === 'grn-atlas/2') {
                          retainUnsupported(raw)
                          return
                        }
                        const parsed = parseExperiment(raw)
                        const starts = JSON.parse(raw).starts
                        replace(parsed, Array.isArray(starts) ? clamp(starts.length, 1, 24) : 1)
                      } catch (ex) {
                        open(null)
                        tell(err(ex))
                      }
                    }}
                  />
                </label>
              </div>
              {unsupported && <div role="alert">
                <p>This v2 experiment requires Python. The complete file is retained below.</p>
                <button onClick={() => download('experiment.json', unsupported, 'application/json')}>Keep original JSON</button>
                <button onClick={() => download('experiment.py', pythonReplay(unsupported), 'text/x-python')}>Export Python replay</button>
              </div>}
              <h3 className="block">Saved on this device</h3>
              {!records.length && <p>Use Save to keep a copy of a circuit here.</p>}
              {records.map((r) => (
                <div className="row record" key={r.time}>
                  <button onClick={() => replace(r.e, r.count)}>
                    {r.e.net.name}
                    <small>{new Date(r.time).toLocaleString()}</small>
                  </button>
                  <Icon label="Remove saved experiment" onClick={() => library('remove', r).then(list)}>
                    <Trash2 />
                  </Icon>
                </div>
              ))}
            </>
          )}
          {dialog === 'Export' && (
            <div className="exports">
              <button onClick={() => download(filename(e) + '.py', pythonScript(e, count), 'text/x-python')}>
                Python script
              </button>
              <button
                onClick={() =>
                  download(
                    filename(e) + '.json',
                    JSON.stringify(
                      {
                        ...config(e),
                        starts: initialStates(e, count),
                        analysis: { window: 'last half', features: runs?.features },
                      },
                      null,
                      2
                    ),
                    'application/json'
                  )
                }
              >
                Experiment JSON
              </button>
              <button
                onClick={() => download('network.json', JSON.stringify(net, null, 2), 'application/json')}
              >
                Network JSON
              </button>
              <button onClick={() => download('parameters.csv', parameters(net), 'text/csv')}>
                Parameters CSV
              </button>
              <button
                disabled={!runs}
                onClick={() => runs && download('trajectories.csv', csv(e, runs.traces), 'text/csv')}
              >
                Trajectories CSV
              </button>
              <button
                onClick={() =>
                  download(
                    'equations.tex',
                    equations(net)
                      .map((eq) => '\\[' + eq + '\\]')
                      .join('\n')
                  )
                }
              >
                Equations LaTeX
              </button>
              <button
                onClick={async () => {
                  try {
                    const url = await share(e, count)
                    setLink(url)
                    await navigator.clipboard.writeText(url)
                  } catch {
                    setLink((old) => old || 'Sharing unavailable in this browser.')
                  }
                }}
              >
                <Share2 />
                Copy model URL
              </button>
              {link && (
                <input
                  aria-label="Shareable URL"
                  readOnly
                  onFocus={(ev) => ev.target.select()}
                  value={link}
                />
              )}
              {(['time', 'phase'] as const).map(
                (t) =>
                  (t === 'time' || (net.genes.length > 1 && !expanded)) && (
                    <div key={t} className="row">
                      <strong>{t === 'time' ? 'Time series' : 'Phase portrait'}</strong>
                      <div className="tools">
                        {(['svg', 'png'] as const).map((k) => (
                          <button key={k} disabled={!runs} onClick={() => saveFigure(t, k)}>
                            {k.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
              )}
              <p>
                Export the experiment with the data to retain initial values, protocol, seed and solver
                settings.
              </p>
            </div>
          )}
          {dialog === 'Numerical diagnostics' && info && tr && runs && (
            <div className="diagnostics">
              <h3>{info.label}</h3>
              <p>{info.note}</p>
              <p>
                Gene statistics use samples from the last half of the trajectory. Peak to peak is the
                maximum minus the minimum. The period estimates the time between successive peaks in
                a repeating trajectory and applies to the run as a whole.
              </p>
              <p>
                Residual ‖f‖∞ = {fmt(info.residual, 5)} · {tr.steps} accepted · {tr.rejected} rejected
              </p>
              <p>
                Settling time {info.settling === null ? '—' : fmt(info.settling)} · Frequency{' '}
                {info.period ? fmt(1 / info.period) : '—'}
              </p>
              <button
                onClick={() => {
                  edit((d) => (d.settings.duration *= 2))
                  open(null)
                }}
              >
                Double duration
              </button>
              <h3 className="block">Equilibrium search</h3>
              {runs.roots.length === 0 ? (
                <p>No roots recorded. Search runs for a constant input and up to eight genes.</p>
              ) : (
                runs.roots.map((r, i) => (
                  <div key={i}>
                    <strong>{r.stability}</strong> ({r.x.map((v) => fmt(v, 5)).join(', ')})
                    <p>
                      λ ={' '}
                      {r.eigenvalues
                        .map((v) => fmt(v.re) + (v.im ? (v.im > 0 ? '+' : '') + fmt(v.im) + 'i' : ''))
                        .join(', ')}
                    </p>
                  </div>
                ))
              )}
              <p>Searches from finitely many starts can miss attractors.</p>
              <button onClick={() => navigate('Theory')}>
                <BookOpen />
                Read methods
              </button>
            </div>
          )}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
