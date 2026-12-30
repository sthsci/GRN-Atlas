import { useEffect, useState } from 'react'
import type { Experiment } from '../types'
import type { Selection } from '../Editor'

export function ResponseInspector({e,model,selection,revision}:{e:Experiment;model:any;selection:Selection;revision:number}) {
  const target=selection.gene
  const [source,setSource]=useState('')
  const [maximum,setMaximum]=useState(10)
  const [curve,setCurve]=useState<any>({})
  useEffect(()=>{
    const edge=selection.edge===undefined ? e.net.edges.find(edge=>edge.to===target) : e.net.edges[selection.edge]
    setSource(edge?.from ?? e.net.inputs?.[0] ?? e.net.genes[0]?.id ?? '')
  },[target,selection.edge])
  useEffect(()=>{
    const update=()=>{const value=model.get('inspection'); if(value.revision===revision) setCurve(value)}
    model.on('change:inspection',update)
    if(!source || !target || e.net.reactionModel) return ()=>model.off('change:inspection',update)
    const timer=setTimeout(()=>model.send({action:'inspect',base_revision:revision,request_id:crypto.randomUUID(),options:{target,source,maximum}}),150)
    return ()=>{clearTimeout(timer);model.off('change:inspection',update)}
  },[model,revision,target,source,maximum,e.net.reactionModel])
  if(!target || e.net.reactionModel) return null
  const valid=curve.revision===revision && curve.target===target && curve.source===source && curve.levels?.at(-1)===maximum
  const ymax=valid ? Math.max(...curve.production,1e-12) : 1
  return <section className="widget-response"><h3>Promoter response</h3>
    <div className="row"><label>Varied regulator<select aria-label="Varied regulator" value={source} onChange={ev=>setSource(ev.target.value)}>{[...e.net.genes.map(g=>g.id),...(e.net.inputs ?? ['S'])].map(id=><option key={id}>{id}</option>)}</select></label>
      <label>Response range maximum<input type="number" min="0.001" step="any" value={maximum} onChange={ev=>setMaximum(+ev.target.value)}/></label></div>
    {curve.error && <p role="alert">{curve.error}</p>}
    {valid && <><svg viewBox="0 0 420 180" role="img" aria-label="Promoter dose response" style={{width:'100%',maxHeight:200}}>
      <path d="M45 12V145H405" fill="none" stroke="currentColor"/>
      <path d={curve.levels.map((v:number,i:number)=>`${i?'L':'M'}${45+350*v/maximum},${145-125*curve.production[i]/ymax}`).join(' ')} fill="none" stroke="var(--blue)" strokeWidth="2.5"/>
      <text x="42" y="162">0</text><text x="365" y="162">{maximum}</text><text x="3" y="22">{ymax.toPrecision(3)}</text>
      <text x="140" y="178">{source} → production of {target}</text>
    </svg><p className="mini">Other levels held: {Object.entries(curve.held).filter(([id])=>id!==source).map(([id,value])=>`${id}=${Number(value).toPrecision(3)}`).join(', ') || 'none'}. Production includes basal expression; degradation is excluded.</p>
      {curve.warnings.map((warning:string)=><p role="alert" key={warning}>{warning}</p>)}
    </>}
  </section>
}
