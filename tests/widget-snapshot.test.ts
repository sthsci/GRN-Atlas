import { expect, test } from 'vitest'
import { preset } from '../src/presets'
import { widgetSnapshot } from '../src/widget/snapshot'

function native() {
  const view=preset(1)
  view.net.pythonOnly=true
  const saved={schema:'grn-atlas/2',network:structuredClone(view.net),protocols:{S:view.signal},
    experiment:{starts:[[7,3],[3,7]],seed:42,settings:{method:'RK45'}},process:{kind:'ode'}}
  delete saved.network.pythonOnly
  view.net.genes[0].initial=7
  view.net.genes[1].initial=3
  return {view,saved}
}

test('moving a native node preserves model defaults, actual starts and hidden controls',()=>{
  const {view,saved}=native()
  const edited=structuredClone(view)
  edited.net.genes[0].x+=15
  const result=widgetSnapshot(edited,saved,view)
  expect(result.experiment.starts).toEqual(saved.experiment.starts)
  expect(result.network.genes[0].initial).toBe(saved.network.genes[0].initial)
  expect(result.experiment.settings.method).toBe('RK45')
  expect(result.network.genes[0].x).toBe(edited.net.genes[0].x)
  expect(saved.network.genes[0].x).not.toBe(edited.net.genes[0].x)
})

test('an explicit initial-state edit replaces starts and preserves the native process',()=>{
  const {view,saved}=native()
  const edited=structuredClone(view)
  edited.net.genes[0].initial=9
  const result=widgetSnapshot(edited,saved,view)
  expect(result.experiment.starts).toEqual([[9,3]])
  expect(result.process).toEqual(saved.process)
  expect(result.schema).toBe('grn-atlas/2')
})
