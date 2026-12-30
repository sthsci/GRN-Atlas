import { useState } from 'react'
import type { Experiment } from '../types'
import { presets } from '../presets'
import { Signal } from '../Editor'
type Apply = (options: Record<string, unknown>) => void

export function Composition({e,apply}:{e:Experiment;apply:Apply}) {
  const [id,setId]=useState('drive'), [name,setName]=useState('module1')
  const [example,setExample]=useState(0)
  const [source,setSource]=useState(e.net.genes[0]?.id ?? '')
  const [port,setPort]=useState((e.net.inputs ?? ['S'])[0] ?? '')
  return <section className="fields"><h3>Inputs and circuit modules</h3>
    <label>New input ID<input value={id} onChange={ev=>setId(ev.target.value)} /></label>
    <button onClick={()=>apply({operation:'input',id})}>Add independent input</button>
    <label>Module name<input value={name} onChange={ev=>setName(ev.target.value)} /></label>
    <label>Module circuit<select value={example} onChange={ev=>setExample(+ev.target.value)}>{presets.map(([n],i)=><option key={i} value={i}>{n}</option>)}</select></label>
    <button onClick={()=>apply({operation:'module',name,preset:example})}>Add module</button>
    <label>Driving state<select value={source} onChange={ev=>setSource(ev.target.value)}>{e.net.genes.map(g=><option key={g.id} value={g.id}>{g.id} · {g.name}</option>)}</select></label>
    <label>Input port<select value={port} onChange={ev=>setPort(ev.target.value)}>{(e.net.inputs ?? ['S']).map(s=><option key={s}>{s}</option>)}</select></label>
    <p>Connecting replaces this external input with the live driving state. Both circuits are integrated together. Input schedules remain available for unconnected ports.</p>
    <button disabled={!source || !port} onClick={()=>apply({operation:'connect',source,port})}>Connect port</button>
  </section>
}

export function Mechanisms({ e, snapshot, apply }: { e: Experiment; snapshot: any; apply: Apply }) {
  const [target, setTarget] = useState(e.net.genes[0]?.id ?? '')
  const [kind, setKind] = useState('hill')
  const [logic, setLogic] = useState('and')
  const [a, setA] = useState(e.net.genes[0]?.id ?? '')
  const [b, setB] = useState(e.net.genes[1]?.id ?? '')
  const [ka, setKa] = useState(1), [kb, setKb] = useState(1), [omega, setOmega] = useState(1)
  const [n, setN] = useState(2), [fold, setFold] = useState(2)
  const [exclusive, setExclusive] = useState(false)
  const [active,setActive]=useState('a')
  const [weight,setWeight]=useState(1),[recruitA,setRecruitA]=useState(1),[recruitB,setRecruitB]=useState(1)
  const [excludeA,setExcludeA]=useState(false),[excludeB,setExcludeB]=useState(false)
  const [states, setStates] = useState('[{"binding":{},"weight":1,"activity":0}]')
  const [error, setError] = useState('')
  const regulators = [...e.net.genes.map(g => ({ id:g.id,name:g.name })), ...(e.net.inputs ?? ['S']).map(id => ({id,name:id+' (input)'}))]
  const options = regulators.map(g => <option key={g.id} value={g.id}>{g.name}</option>)
  if (!e.net.genes.length) return <p>Add a gene before choosing its promoter.</p>
  if (e.net.kind !== 'hill') return <><p>The published AC–DC example has a fixed promoter model. Duplicating it expands the exact binding configurations for editing.</p>
    <button onClick={() => apply({type:'editable_acdc',target})}>Duplicate as editable model</button></>
  if (e.net.reactionModel) return <p>Explicit reaction channels define this model. Use the ReactionNetwork Python API to change stoichiometry and switching rates.</p>
  return <section className="fields">
    <h3>Promoter mechanism</h3>
    <p>Choose the target and declare its binding assumptions. Wiring alone does not determine promoter occupancy.</p>
    <label>Target gene<select value={target} onChange={ev => setTarget(ev.target.value)}>{e.net.genes.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
    <label>Regulatory mechanism<select value={kind} onChange={ev => setKind(ev.target.value)}>
      <option value="hill">Hill gates</option><option value="shifted_hill">Shifted Hill fold change</option>
      <option value="cooperative">Two binding sites</option><option value="occupancy">Explicit equilibrium states</option>
      <option value="independent">Independent activator sites</option><option value="exclusive">Mutually exclusive binding</option><option value="polymerase">Polymerase recruitment</option>
    </select></label>
    {kind === 'hill' && <label>Target logic<select value={logic} onChange={ev => setLogic(ev.target.value)}>{['and','or','mean'].map(v => <option key={v}>{v}</option>)}</select></label>}
    {kind === 'independent' && <label>Active configuration<select aria-label="Active configuration" value={logic} onChange={ev=>setLogic(ev.target.value)}><option value="and">Both sites bound</option><option value="or">At least one site bound</option></select></label>}
    {['cooperative','shifted_hill','independent','exclusive','polymerase'].includes(kind) && <>
      <label>Regulator A<select value={a} onChange={ev => setA(ev.target.value)}>{options}</select></label>
      <label>Dissociation threshold A<input type="number" min="1e-12" step="any" value={ka} onChange={ev => setKa(+ev.target.value)} /></label>
    </>}
    {['cooperative','independent','exclusive','polymerase'].includes(kind) && <>
      <label>Regulator B<select value={b} onChange={ev => setB(ev.target.value)}>{options}</select></label>
      <label>Dissociation threshold B<input type="number" min="1e-12" step="any" value={kb} onChange={ev => setKb(+ev.target.value)} /></label>
    </>}
    {kind === 'cooperative' && <>
      <label>Binding interaction ω<input type="number" min="1e-12" step="any" value={omega} onChange={ev => setOmega(+ev.target.value)} /></label>
      <label><input type="checkbox" checked={exclusive} onChange={ev => setExclusive(ev.target.checked)} />Exclude simultaneous binding</label>
      <p>Four configurations have weights 1, A/Kₐ, B/Kᵦ and ω(A/Kₐ)(B/Kᵦ). Only the joint state is active. Excluding it gives zero regulated activity.</p>
    </>}
    {kind==='exclusive' && <label>Active bound state<select aria-label="Active bound state" value={active} onChange={ev=>setActive(ev.target.value)}><option value="a">Regulator A</option><option value="b">Regulator B</option><option value="both">Either bound state</option><option value="none">Neither bound state</option></select></label>}
    {kind==='polymerase' && <>
      <label>Unassisted polymerase weight<input type="number" min="1e-12" step="any" value={weight} onChange={ev=>setWeight(+ev.target.value)}/></label>
      <label>Recruitment factor A<input type="number" min="1e-12" step="any" value={recruitA} onChange={ev=>setRecruitA(+ev.target.value)}/></label>
      <label>Recruitment factor B<input type="number" min="1e-12" step="any" value={recruitB} onChange={ev=>setRecruitB(+ev.target.value)}/></label>
      <label><input type="checkbox" checked={excludeA} onChange={ev=>setExcludeA(ev.target.checked)}/>A excludes polymerase</label>
      <label><input type="checkbox" checked={excludeB} onChange={ev=>setExcludeB(ev.target.checked)}/>B excludes polymerase</label>
      <p>Each regulator has one site. Polymerase-bound configurations are active. Recruitment factors multiply its binding weight; exclusions remove forbidden configurations.</p>
    </>}
    {kind === 'shifted_hill' && <>
      <label>Hill exponent<input type="number" min="0.01" step="any" value={n} onChange={ev => setN(+ev.target.value)} /></label>
      <label>Saturating fold change<input type="number" min="0" step="any" value={fold} onChange={ev => setFold(+ev.target.value)} /></label>
      <p>Production = basal + rate × [1 + (fold − 1) × activation]. This response can exceed one.</p>
    </>}
    {kind === 'occupancy' && <label>Allowed states (binding multiplicities, weight and activity)<textarea rows={8} value={states} onChange={ev => setStates(ev.target.value)} /></label>}
    <button onClick={() => {
      try { if (['cooperative','independent','exclusive','polymerase'].includes(kind) && a === b) throw Error('Choose two distinct regulators.')
        apply({type:kind,target,logic,a,b,ka,kb,omega,exclusive,source:a,k:ka,n,fold,active:active==='both'?[a,b]:active==='none'?[]:[active==='a'?a:b],polymerase_weight:weight,recruit_a:recruitA,recruit_b:recruitB,excluded:[...(excludeA?[a]:[]),...(excludeB?[b]:[])],...(kind === 'occupancy' ? {states:JSON.parse(states)} : {})}); setError('')
      } catch (err) {setError(String(err))}
    }}>Apply promoter</button>
    {error && <p role="alert">{error}</p>}
    {snapshot.network?.regulation?.[target] && <details><summary>Current allowed states and parameters</summary><pre>{JSON.stringify(snapshot.network.regulation[target], null, 2)}</pre></details>}
  </section>
}

export function ProcessOptions({e,snapshot,replicates,setReplicates,apply}:{e:Experiment;snapshot:any;replicates:number;setReplicates:(n:number)=>void;apply:Apply}) {
  const [kind,setKind]=useState(snapshot.process?.kind ?? 'ode')
  const [scale,setScale]=useState<Record<string,number>>(() => snapshot.process?.scale ?? {})
  const [counts,setCounts]=useState<Record<string,number>>(() => snapshot.process?.initial_counts ?? {})
  const [step,setStep]=useState(0.002)
  return <section className="fields"><h3>Mathematical process</h3>
    <label>Process<select aria-label="Process" value={kind} onChange={ev=>setKind(ev.target.value)}><option value="ode">Deterministic ODE</option><option value="ssa">Integer birth–death SSA</option><option value="cle">Chemical Langevin diffusion</option></select></label>
    {kind !== 'ode' && <><p>Enter count scales and realised initial counts explicitly. These are modelling assumptions. Low counts can invalidate the diffusion approximation.</p>
      {e.net.genes.map(g=><div className="row" key={g.id}><strong>{g.name}</strong>
        <label>Count scale<input aria-label={'Count scale '+g.name} type="number" min="1e-12" value={scale[g.id] ?? ''} onChange={ev=>setScale({...scale,[g.id]:+ev.target.value})}/></label>
        <label>Initial counts<input aria-label={'Initial counts '+g.name} type="number" min="0" step="1" value={counts[g.id] ?? ''} onChange={ev=>setCounts({...counts,[g.id]:+ev.target.value})}/></label>
      </div>)}
      {kind === 'cle' && <label>Internal diffusion step<input type="number" min="1e-8" step="any" value={step} onChange={ev=>setStep(+ev.target.value)} /></label>}
      <label>Independent replicas<input type="number" min="1" max="10000" value={replicates} onChange={ev=>setReplicates(+ev.target.value)}/></label>
    </>}
    <button onClick={()=>{ if(kind==='ode') setReplicates(1); apply({kind,...(kind==='ode'?{}:{scale,initial_counts:counts,...(kind==='cle'?{step}:{})})}) }}>Apply process</button>
  </section>
}

export function ProtocolOptions({e,snapshot,apply}:{e:Experiment;snapshot:any;apply:Apply}) {
  const protocols=snapshot.protocols ?? {}
  const [id,setId]=useState(Object.keys(protocols)[0] ?? '')
  if(!Object.keys(protocols).length) return <p>No independent external inputs. Connected ports are driven by their source genes.</p>
  const active=protocols[id]?id:Object.keys(protocols)[0]
  return <section className="fields"><label>Independent input<select aria-label="Independent input" value={active} onChange={ev=>setId(ev.target.value)}>{Object.keys(protocols).map(s=><option key={s}>{s}</option>)}</select></label>
    <Signal e={{...e,signal:protocols[active]}} edit={operation=>{
      const next=structuredClone({...e,signal:protocols[active]})
      operation(next); apply({input:active,protocol:next.signal})
    }} />
  </section>
}
