import type { Experiment } from '../types'

/** Merge the visual projection without replacing hidden native model state. */
export function widgetSnapshot(view:Experiment, accepted:any, previous:Experiment):any {
  if(!view.net.pythonOnly) return structuredClone(view)
  const snapshot=structuredClone(accepted)
  const {pythonOnly,reactionModel,...net}=view.net
  const before=previous.net.genes
  const changedInitial=JSON.stringify(before.map(g=>[g.id,g.initial]))!==JSON.stringify(net.genes.map(g=>[g.id,g.initial]))
  const genes=net.genes.map(g=>{
    const priorView=before.find(p=>p.id===g.id)
    const priorModel=snapshot.network.genes.find((p:any)=>p.id===g.id)
    return {...g,initial:priorView?.initial===g.initial && priorModel ? priorModel.initial : g.initial}
  })
  snapshot.network={...snapshot.network,...net,genes,kind:reactionModel?'reactions':net.kind}
  if(changedInitial) snapshot.experiment.starts=[net.genes.map(g=>g.initial)]
  snapshot.experiment.seed=view.seed
  const {maxStep,...settings}=view.settings
  snapshot.experiment.settings={...snapshot.experiment.settings,...settings,max_step:maxStep}
  if(snapshot.protocols.S) snapshot.protocols.S=view.signal
  return snapshot
}
