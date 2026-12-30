import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { NetworkPanel, Parameters, Signal, Solver, type Edit, type Selection } from '../Editor'
import { editSnapshot, scientificKey } from '../editor/operations'
import { TimePlot, Phase, type Runs } from '../Plots'
import { preset, presets } from '../presets'
import type { Experiment } from '../types'
import baseStyles from '../style.css?inline'
import portraitStyles from '../portrait/portrait.css?inline'
import mathStyles from 'katex/dist/katex.min.css?inline'
import fontStyles from '@fontsource-variable/schibsted-grotesk/index.css?inline'
import widgetStyles from './widget.css?inline'
import { Composition, Mechanisms, ProcessOptions, ProtocolOptions } from './mechanisms'
import { Studies } from './studies'
import { ResponseInspector } from './response'
import { figure } from '../io'
import { widgetSnapshot } from './snapshot'

type Model = {
  get: (key: string) => any
  set: (key: string, value: any) => void
  save_changes: () => void
  send: (message: unknown) => void
  on: (event: string, callback: () => void) => void
  off: (event: string, callback: () => void) => void
}

function save(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function App({ model }: { model: Model }) {
  const [e, setExperiment] = useState<Experiment>(() => structuredClone(model.get('view')))
  const [revision, setRevision] = useState<number>(model.get('revision'))
  const [selection, select] = useState<Selection>({ gene: e.net.genes[0]?.id ?? '' })
  const [focus, hover] = useState<string>()
  const [panel, setPanel] = useState('Draw')
  const [status, setStatus] = useState('Ready')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [code, setCode] = useState<string>(model.get('python_code'))
  const [runs, setRuns] = useState<Runs>()
  const [resultExperiment, setResultExperiment] = useState<Experiment>()
  const [resultSnapshot,setResultSnapshot]=useState<any>()
  const container=useRef<HTMLDivElement>(null)
  const [pinned, pin] = useState<{runs:Runs; experiment:Experiment; snapshot:any}>()
  const [progress, setProgress] = useState(0)
  const [frame, scrub] = useState(0)
  const [spatial, setSpatial] = useState(false)
  const [count, setCount] = useState(1)
  const [replicates, setReplicates] = useState<number>(model.get('snapshot').experiment?.replicates ?? 1)
  const undo = useRef<Experiment[]>([])
  const redo = useRef<Experiment[]>([])
  const latest = useRef('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const current = useRef(e)
  current.current = e

  useEffect(() => {
    const refresh = () => {
      const response = model.get('response')
      if (response?.request_id && latest.current && response.request_id !== latest.current) return
      const accepted = model.get('view')
      setRevision(model.get('revision'))
      setReplicates(model.get('snapshot').experiment?.replicates ?? 1)
      setExperiment(structuredClone(accepted))
      setCode(model.get('python_code'))
      setStatus(response?.status ?? 'Ready')
      setBusy(response?.status === 'Running')
      setProgress(response?.progress ?? 0)
      setPending(false)
      setError(response?.error ?? '')
      clearTimeout(timer.current)
      const display = model.get('display')
      if (display?.revision === model.get('revision') && display.traces?.length) {
        setRuns(display)
        setResultExperiment(structuredClone(accepted))
        setResultSnapshot(structuredClone(model.get('snapshot')))
        scrub(display.traces[0].t.length - 1)
      }
    }
    model.on('change:response', refresh)
    return () => { model.off('change:response', refresh); clearTimeout(timer.current) }
  }, [model])

  function request(action: string, view = e, options?: Record<string, unknown>) {
    const request_id = crypto.randomUUID()
    latest.current = request_id
    setPending(true)
    setError('')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { setPending(false); setError('No response from the kernel. Reconnect or restart the kernel, then reload the saved experiment.') }, 15000)
    const snapshot=widgetSnapshot(view,model.get('snapshot'),model.get('view'))
    model.send({ action, request_id, base_revision: revision, snapshot, count, options, replicates })
  }

  const edit: Edit = (operation) => {
    try {
      const next = editSnapshot(current.current, operation)
      undo.current.push(current.current)
      redo.current = []
      setExperiment(next)
      request('edit', next)
    } catch (err) { setError(String(err)) }
  }
  function history(back: boolean) {
    const source = back ? undo.current : redo.current
    const target = back ? redo.current : undo.current
    const next = source.pop()
    if (next) { target.push(e); setExperiment(next); request('edit', next) }
  }
  const props = { e, edit, sel: selection, select, focus, hover, onSignal: () => setPanel('Input') }
  const stale = !!runs && (!model.get('display')?.traces?.length || (resultExperiment && scientificKey(resultExperiment) !== scientificKey(e)))
  const pinCompatible = pinned && resultExperiment && JSON.stringify(pinned.experiment.net.genes.map(g=>g.id)) === JSON.stringify(resultExperiment.net.genes.map(g=>g.id))
    && pinned.experiment.settings.duration === resultExperiment.settings.duration && pinned.experiment.settings.dt === resultExperiment.settings.dt
  const shown = runs && pinned && pinCompatible
    ? { ...runs, traces: [...pinned.runs.traces, ...runs.traces] } : runs
  const displayExperiment = resultExperiment ?? e
  const exportFigure=(which:string,kind:'svg'|'png')=>{
    const svg=container.current?.querySelector<SVGSVGElement>(which)
    if(svg) void figure(svg,kind,displayExperiment,1,{schema:'grnatlas-figure/1',experiment:resultSnapshot,pinned:pinCompatible?pinned?.snapshot:undefined}).catch(err=>setError(String(err)))
  }
  return <div ref={container} className="app atlas-widget" onKeyDown={ev => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'z' && !(ev.target instanceof HTMLInputElement)) {
      ev.preventDefault(); if (!pending) history(!ev.shiftKey)
    }
  }}>
    <header className="widget-head"><div><strong>GRN ATLAS</strong><span>Circuit notebook</span></div>
      <div className="tools">
        <button disabled={pending || !undo.current.length} onClick={() => history(true)}>Undo</button>
        <button disabled={pending || !redo.current.length} onClick={() => history(false)}>Redo</button>
        <button className="primary" disabled={pending || busy || !e.net.genes.length} onClick={() => request('run')}>Run</button>
        {busy && <button onClick={() => request('cancel')}>Cancel</button>}
      </div>
    </header>
    <div className="widget-toolbar">
      <select aria-label="Example circuit" disabled={pending} value="" onChange={ev => {
        const next = preset(+ev.target.value)
        undo.current.push(e); setExperiment(next); select({ gene: next.net.genes[0]?.id ?? '' }); request('edit', next)
      }}><option value="" disabled>Choose an example</option>{presets.map(([name], i) => <option key={i} value={i}>{name}</option>)}</select>
      <input aria-label="Circuit title" value={e.net.name} disabled={pending} onChange={ev => setExperiment({ ...e, net: { ...e.net, name: ev.target.value } })} onBlur={() => request('edit')} />
      <span className="mini">Dimensionless expression · time in model units</span>
      <span className="mini">Saved starts: {(model.get('snapshot').experiment?.starts ?? model.get('snapshot').starts ?? [0]).length}</span>
    </div>
    <nav className="widget-tabs" aria-label="Circuit notebook sections">{['Draw', 'Mechanisms', 'Modules', 'Input', 'Run settings', 'Explore', 'Export'].map(name =>
      <button key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>{name}</button>)}</nav>
    <div role="status" className="widget-status">{status}{stale ? ' · Previous result: the circuit has changed.' : ''}</div>
    {busy && <progress aria-label="Simulation progress" value={progress} max="1" />}
    {error && <div role="alert" className="widget-error">{error}<button onClick={() => {
      setExperiment(structuredClone(model.get('view'))); setRevision(model.get('revision')); setError(''); setPending(false)
    }}>Reload accepted circuit</button></div>}
    {panel === 'Draw' && <fieldset className="widget-editor" disabled={pending}>
      <NetworkPanel {...props} /><Parameters {...props} reset={() => request('edit', preset(0))} />
    </fieldset>}
    {panel === 'Draw' && <ResponseInspector e={e} model={model} selection={selection} revision={revision} />}
    {panel === 'Mechanisms' && <fieldset disabled={pending}><Mechanisms e={e} snapshot={model.get('snapshot')} apply={options => request('mechanism', e, options)} /></fieldset>}
    {panel === 'Modules' && <fieldset disabled={pending}><Composition e={e} apply={options => request('compose',e,options)} /></fieldset>}
    {panel === 'Explore' && <fieldset disabled={pending || busy}><Studies parameters={model.get('parameter_data')} inputs={e.net.inputs ?? ['S']} data={model.get('study_data')}
      apply={options=>request('study',e,options)} choose={snapshot=>request('select',e,{snapshot})} /></fieldset>}
    {panel === 'Input' && <fieldset disabled={pending}>{e.net.pythonOnly
      ? <ProtocolOptions e={e} snapshot={model.get('snapshot')} apply={options => request('protocol', e, options)} />
      : <Signal {...props} />}</fieldset>}
    {panel === 'Run settings' && <fieldset disabled={pending}><Solver e={e} edit={edit} count={count} setCount={setCount} />
      <ProcessOptions e={e} snapshot={model.get('snapshot')} replicates={replicates} setReplicates={setReplicates} apply={options => request('process', e, options)} /></fieldset>}
    {e.net.pythonOnly && panel === 'Draw' && <details><summary>Model equations</summary><pre className="widget-equations">{model.get('equations').join('\n')}</pre></details>}
    {panel === 'Export' && <section className="widget-export">
      <div className="tools">
        <button onClick={() => save('experiment.json', JSON.stringify(model.get('snapshot'), null, 2), 'application/json')}>Save experiment</button>
        <button onClick={() => setCode(model.get('python_code'))}>Show Python</button>
        <button onClick={() => navigator.clipboard.writeText(code).catch(() => setError('Copy unavailable. Select the code or download it.'))}>Copy</button>
        <button onClick={() => save('experiment.py', code, 'text/x-python')}>Download script</button>
        <button onClick={() => save('experiment.ipynb', model.get('notebook_json'), 'application/x-ipynb+json')}>Download notebook</button>
        <button disabled={!model.get('csv_data') || !!stale} onClick={() => save('trajectories.csv', model.get('csv_data'), 'text/csv')}>Export results</button>
        <button disabled={!runs || !!stale} onClick={()=>exportFigure('svg[aria-label="Expression over time"]','svg')}>Time series SVG</button>
        <button disabled={!runs || !!stale} onClick={()=>exportFigure('svg[aria-label="Expression over time"]','png')}>Time series PNG</button>
        <button disabled={!runs || !!stale || e.net.genes.length<2} onClick={()=>exportFigure('svg[data-figure="phase"]','svg')}>Phase portrait SVG</button>
        <button disabled={pending} onClick={() => request('sbml')}>Prepare SBML</button>
        {model.get('sbml_text') && <button onClick={() => save('model.xml', model.get('sbml_text'), 'application/sbml+xml')}>Download SBML</button>}
      </div>
      <textarea aria-label="Generated Python" readOnly value={code} rows={12} spellCheck={false} />
    </section>}
    {shown && <section className="widget-plots">
      <div className="row"><h3>Time series</h3><div className="tools">
        <button disabled={!!stale} onClick={() => runs && resultExperiment && pin({runs,experiment:resultExperiment,snapshot:resultSnapshot})}>Pin result</button>
        {pinned && <button onClick={() => pin(undefined)}>Clear pinned result</button>}
        <button disabled={pending || busy} onClick={() => request('equilibria')}>Find equilibria</button>
      </div></div>
      {pinned && !pinCompatible && <p>Pinned result retained. Restore its state IDs and observation grid to overlay it.</p>}
      <TimePlot e={displayExperiment} runs={shown} frame={frame} focus={focus} hover={hover} scrub={scrub} run={0} />
      {e.net.genes.length > 1 && <Phase e={displayExperiment} runs={shown} frame={frame} focus={focus} run={0}
        mode={{ spatial, setSpatial }} scrub={scrub} setInitial={(i, j, x, y) => edit(d => { d.net.genes[i].initial = x; d.net.genes[j].initial = y })} />}
      <label className="widget-scrub">Time<input type="range" aria-label="Trajectory time" min={0} max={shown.traces[0].t.length - 1} value={frame} onChange={ev => scrub(+ev.target.value)} /></label>
      {shown.roots.length > 0 && <ul aria-label="Equilibria">{shown.roots.map((r, i) => <li key={i}>{r.stability}: ({r.x.map(x => x.toPrecision(6)).join(', ')})</li>)}</ul>}
    </section>}
  </div>
}

export function render({ model, el }: { model: Model; el: HTMLElement }) {
  const shadow = el.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = [baseStyles, portraitStyles, mathStyles, fontStyles, widgetStyles].join('\n')
  const container = document.createElement('div')
  shadow.append(style, container)
  const root = createRoot(container)
  root.render(<App model={model} />)
  return () => { root.unmount(); shadow.replaceChildren() }
}
export default { render }
