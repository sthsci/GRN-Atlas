import { useState } from 'react'

export function Studies({parameters,inputs,data,apply,choose}:{parameters:any[];inputs:string[];data:any;apply:(options:any)=>void;choose:(snapshot:any)=>void}) {
  const options=[...parameters.filter(p=>!p.fixed),...inputs.map(id=>({path:`signal.${id}.level`,value:1}))]
  const [path,setPath]=useState(options[0]?.path ?? '')
  const [second,setSecond]=useState('')
  const [lower,setLower]=useState(1),[upper,setUpper]=useState(10),[count,setCount]=useState(6)
  const [low2,setLow2]=useState(1),[high2,setHigh2]=useState(10)
  const [reverse,setReverse]=useState(false)
  const opts=options.map(p=><option key={p.path}>{p.path}</option>)
  return <section className="fields"><h3>Parameter maps and signal history</h3>
    <p>Each point keeps its exact experiment and incoming state. Labels describe finite observation windows; unresolved points and failures remain in the denominator.</p>
    <label>First parameter<select aria-label="First parameter" value={path} onChange={ev=>setPath(ev.target.value)}>{opts}</select></label>
    <div className="row"><label>Lower bound<input type="number" value={lower} onChange={ev=>setLower(+ev.target.value)}/></label><label>Upper bound<input type="number" value={upper} onChange={ev=>setUpper(+ev.target.value)}/></label></div>
    <label>Second parameter<select aria-label="Second parameter" value={second} onChange={ev=>setSecond(ev.target.value)}><option value="">One-dimensional scan</option>{opts}</select></label>
    {second && <div className="row"><label>Second lower bound<input type="number" value={low2} onChange={ev=>setLow2(+ev.target.value)}/></label><label>Second upper bound<input type="number" value={high2} onChange={ev=>setHigh2(+ev.target.value)}/></label></div>}
    <label>Points per axis<input type="number" min="2" max="16" value={count} onChange={ev=>setCount(+ev.target.value)}/></label>
    <label><input type="checkbox" checked={reverse} disabled={!!second || !path.startsWith('signal.')} onChange={ev=>setReverse(ev.target.checked)}/>Carry endpoints through increasing and decreasing signal holds</label>
    <p>AC–DC paths named log_ use their saved base-10 coordinates. Upper signal levels receive a full hold in each direction.</p>
    <button disabled={!path || path===second} onClick={()=>apply({axes:[{path,lower,upper,count},...(second?[{path:second,lower:low2,upper:high2,count}]:[])],reverse:!second && path.startsWith('signal.') && reverse})}>Run parameter study</button>
    {data.records?.length>0 && <>
      <p>{Object.entries(data.counts).map(([key,value])=>`${key}: ${value}`).join(' · ')}</p>
      <div className="widget-study-map" aria-label="Saved parameter map" style={{gridTemplateColumns:`repeat(${Math.min(8,count)},minmax(0,1fr))`}}>
        {data.records.map((r:any)=><button key={r.index} className={'study-'+r.status} title={r.reason || JSON.stringify(r.initial)} onClick={()=>choose(r.snapshot)}>
          <strong>{r.status==='failed'?'× ':r.status==='unresolved'?'? ':''}{r.status}</strong>
          <span>{Object.values(r.parameters).map((v:any)=>Number(v).toPrecision(3)).join(', ')} · {r.direction}</span>
        </button>)}
      </div><p>Select a saved point, then Run to replay it. Full records are available as <code>editor.study</code>.</p>
    </>}
  </section>
}
