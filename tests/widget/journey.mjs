import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium, expect } from '@playwright/test'
const directory = process.env.GRNATLAS_JUPYTER_DIR
if (!directory) throw Error('Run npm run test:widget to start the isolated test server.')
const runtime = directory+'/runtime'
const server = JSON.parse(fs.readFileSync(runtime+'/'+fs.readdirSync(runtime).find(p => /^jpserver-.*\.json$/.test(p))))
const notebook = { nbformat:4, nbformat_minor:5, metadata:{kernelspec:{name:'grnatlas',display_name:'GRN Atlas',language:'python'}}, cells:[
  'import grnatlas as ga\neditor = ga.editor(ga.preset("blank"))\neditor',
  'assert len(editor.experiment.model.ids) == 2\nassert editor.result is not None\neditor.experiment.save("drawn-toggle.json")\nprint("KERNEL SNAPSHOT SAVED", editor.result.values.shape)',
  'editor2 = ga.editor(ga.preset("repressilator"))\neditor2',
  'import grnatlas as ga\nreplay = ga.load("drawn-toggle.json")\nprint("RESTART REPLAY", replay.run().values[-1])',
  'receiver = ga.Network("Receiver").input("drive").gene("R", rate=4, initial=0)\nreceiver.activate("drive", "R")\neditor3 = ga.editor(ga.Experiment(receiver, duration=6))\neditor3',
  'from grnatlas.reactions import telegraph\neditor4 = ga.editor(ga.Experiment(telegraph(), duration=2))\neditor4',
  'assert len(editor3.experiment.model.ids) == 4\nassert editor3.experiment.model.to_dict()["connections"]["drive"] == "clock.x"\nassert editor3.experiment.model.to_dict()["regulation"]["R"]["type"] == "occupancy"\nassert editor4.experiment.process["kind"] == "ssa"\nassert len(editor4.result.runs) == 3\nassert len(editor.study.records) == 2\nprint("ADVANCED KERNEL CHECKS PASSED")',
].map((source, i) => ({id:'c'+i,cell_type:'code',metadata:{},source,outputs:[],execution_count:null})) }
const name = 'Journey-'+Date.now()+'.ipynb'
fs.writeFileSync(directory+'/notebooks/'+name, JSON.stringify(notebook))
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', headless:true })
const page = await browser.newPage({viewport:{width:1440,height:1000}, acceptDownloads:true})
await page.route('**/*', route => {
  const url=new URL(route.request().url())
  return ['http:','https:'].includes(url.protocol) && url.hostname!=='127.0.0.1' ? route.abort() : route.continue()
})
const errors=[]
page.on('pageerror', e => errors.push(e.stack ?? e.message))
try {
  await page.goto(server.url+'lab/tree/'+name+'?token='+server.token)
  const tab=page.getByRole('tabpanel',{name,exact:true})
  const cells=tab.locator('.jp-Notebook .jp-CodeCell')
  await cells.first().waitFor({timeout:60000})
  await page.waitForFunction(() => window.jupyterapp?.shell.currentWidget?.sessionContext?.isReady === true, {timeout:60000})
  await page.evaluate(() => window.jupyterapp.shell.currentWidget.sessionContext.ready)
  await cells.first().locator('.jp-InputArea-editor').click()
  await tab.getByRole('button',{name:'Run this cell and advance (⇧ ⏎)',exact:true}).click()
  const w = tab.locator('.atlas-widget').first()
  await w.waitFor({timeout:60000})
  async function ready() { await expect(w.getByRole('button',{name:'Gene',exact:true})).toBeEnabled({timeout:15000}) }
  for (let i=0;i<2;i++) { await w.getByRole('button',{name:'Gene',exact:true}).focus(); await page.keyboard.press('Enter'); await ready() }
  for (const [from,to] of [['X','Y'],['Y','X']]) {
    await w.getByRole('button',{name:'Interaction',exact:true}).click()
    await w.getByRole('combobox',{name:'Regulator',exact:true}).selectOption({label:from})
    await w.getByRole('combobox',{name:'Target',exact:true}).selectOption({label:to})
    await w.getByRole('combobox',{name:'Sign',exact:true}).selectOption('-1')
    await w.getByRole('button',{name:'Connect',exact:true}).click()
    await ready()
  }
  async function initial(name,value) {
    await w.getByRole('button',{name:'Select '+name,exact:true}).click()
    await w.getByRole('spinbutton',{name:'Initial level',exact:true}).fill(String(value))
    await w.getByRole('spinbutton',{name:'Initial level',exact:true}).press('Enter')
    await ready()
  }
  await initial('X',10); await initial('Y',0)
  await expect(w.getByRole('img',{name:'Promoter dose response'})).toBeVisible()
  await w.getByRole('button',{name:'Run',exact:true}).click()
  await expect(w.locator('.widget-status')).toHaveText('Complete',{timeout:30000})
  await w.getByRole('button',{name:'Pin result',exact:true}).click()
  await initial('X',0); await initial('Y',10)
  await w.getByRole('button',{name:'Run',exact:true}).click()
  await expect(w.locator('.widget-status')).toHaveText('Complete',{timeout:30000})
  await w.getByRole('button',{name:'Find equilibria',exact:true}).click()
  await expect(w.getByRole('list',{name:'Equilibria'}).getByRole('listitem')).toHaveCount(3,{timeout:30000})
  await w.getByRole('button',{name:'Export',exact:true}).click()
  const svgWait=page.waitForEvent('download')
  await w.getByRole('button',{name:'Time series SVG',exact:true}).click()
  const svg=await svgWait
  await svg.saveAs(directory+'/timeseries.svg')
  expect(fs.readFileSync(directory+'/timeseries.svg','utf8')).toContain('grnatlas-figure/1')
  const downloadWait=page.waitForEvent('download')
  await w.getByRole('button',{name:'Download script',exact:true}).click()
  const download=await downloadWait
  const script=directory+'/downloaded.py'
  await download.saveAs(script)
  const output=execFileSync(process.env.GRNATLAS_PYTHON,[script],{cwd:directory,encoding:'utf8'})
  console.log('Downloaded script replay:',output.trim())
  await cells.nth(1).locator('.jp-InputArea-editor').click()
  await page.keyboard.press('Shift+Enter')
  await expect(cells.nth(1)).toContainText('KERNEL SNAPSHOT SAVED',{timeout:30000})
  await cells.nth(2).locator('.jp-InputArea-editor').click()
  await page.keyboard.press('Shift+Enter')
  await expect(tab.locator('.atlas-widget')).toHaveCount(2,{timeout:30000})
  const w2=tab.locator('.atlas-widget').nth(1)
  await w2.getByRole('button',{name:'Run',exact:true}).click()
  await expect(w2.locator('.widget-status')).toHaveText('Complete',{timeout:30000})
  await w2.getByRole('button',{name:'3D',exact:true}).click()
  await expect(w2.getByRole('application',{name:'3D phase portrait',exact:true})).toBeVisible()
  await page.screenshot({path:directory+'/journey.png',fullPage:true})
  await page.setViewportSize({width:620,height:1000})
  await page.screenshot({path:directory+'/narrow.png',fullPage:true})
  await page.setViewportSize({width:1440,height:1000})
  await w.getByRole('button',{name:'Explore',exact:true}).click()
  const parameter=w.getByLabel('First parameter',{exact:true})
  await expect(parameter.locator('option').first()).toBeAttached()
  const rate=(await parameter.locator('option').allTextContents()).find(x=>x.endsWith('.rate'))
  await parameter.selectOption(rate)
  await w.getByLabel('Lower bound',{exact:true}).fill('8')
  await w.getByLabel('Upper bound',{exact:true}).fill('10')
  await w.getByLabel('Points per axis',{exact:true}).fill('2')
  await w.getByRole('button',{name:'Run parameter study',exact:true}).click()
  await expect(w.getByLabel('Saved parameter map').getByRole('button')).toHaveCount(2,{timeout:30000})
  await w.getByLabel('Saved parameter map').getByRole('button').first().click()
  await expect(w.getByRole('button',{name:'Run',exact:true})).toBeEnabled()
  for (const index of [4,5]) {
    await cells.nth(index).locator('.jp-InputArea-editor').click()
    await page.keyboard.press('Shift+Enter')
    await expect(tab.locator('.atlas-widget')).toHaveCount(index-1,{timeout:30000})
  }
  const w3=tab.locator('.atlas-widget').nth(2), w4=tab.locator('.atlas-widget').nth(3)
  await w3.getByRole('button',{name:'Modules',exact:true}).click()
  await w3.getByLabel('Module name',{exact:true}).fill('clock')
  await w3.getByRole('button',{name:'Add module',exact:true}).click()
  await expect(w3.getByLabel('Driving state').locator('option')).toHaveCount(4,{timeout:15000})
  await w3.getByLabel('Driving state').selectOption('clock.x')
  await w3.getByLabel('Input port').selectOption('drive')
  await w3.getByRole('button',{name:'Connect port',exact:true}).click()
  await expect(w3.getByLabel('Input port').locator('option')).toHaveCount(1,{timeout:15000})
  await w3.getByRole('button',{name:'Mechanisms',exact:true}).click()
  await w3.getByLabel('Target gene').selectOption('R')
  await w3.getByLabel('Regulatory mechanism').selectOption('cooperative')
  await w3.getByLabel('Regulator A').selectOption('clock.x')
  await w3.getByLabel('Regulator B').selectOption('clock.y')
  await w3.getByLabel('Binding interaction ω').fill('9')
  await w3.getByRole('button',{name:'Apply promoter',exact:true}).click()
  await expect(w3.getByRole('button',{name:'Run',exact:true})).toBeEnabled()
  await w3.getByRole('button',{name:'Run',exact:true}).click()
  await expect(w3.locator('.widget-status')).toHaveText('Complete',{timeout:30000})
  await w4.getByRole('button',{name:'Run settings',exact:true}).click()
  await w4.getByLabel('Process',{exact:true}).selectOption('ssa')
  for(const [name,count] of [['off',1],['on',0],['reporter',0]]) {
    await w4.getByLabel('Count scale '+name,{exact:true}).fill('1')
    await w4.getByLabel('Initial counts '+name,{exact:true}).fill(String(count))
  }
  await w4.getByLabel('Independent replicas').fill('3')
  await w4.getByRole('button',{name:'Apply process',exact:true}).click()
  await expect(w4.getByRole('button',{name:'Run',exact:true})).toBeEnabled()
  await w4.getByRole('button',{name:'Run',exact:true}).click()
  await expect(w4.locator('.widget-status')).toHaveText('Complete',{timeout:30000})
  await cells.nth(6).locator('.jp-InputArea-editor').click()
  await page.keyboard.press('Shift+Enter')
  await expect(cells.nth(6)).toContainText('ADVANCED KERNEL CHECKS PASSED',{timeout:30000})
  await tab.getByRole('button',{name:'Restart the kernel',exact:true}).click()
  await page.locator('.jp-Dialog').getByText('Restart',{exact:true}).click()
  await page.waitForFunction(() => window.jupyterapp?.shell.currentWidget?.sessionContext?.session?.kernel?.status === 'idle', {timeout:60000})
  await cells.nth(3).locator('.jp-InputArea-editor').click()
  await page.keyboard.press('Shift+Enter')
  await expect(cells.nth(3)).toContainText('RESTART REPLAY',{timeout:60000})
  expect(errors).toEqual([])
  console.log('Live Jupyter draw → tune → run → pin → export → two widgets → 3D → parameter map → coupled occupancy → SSA → restart → replay passed.')
} catch(e) {
  console.log('Notebook output:',(await page.locator('.jp-Notebook').allInnerTexts()).join('\n').slice(-7000))
  console.log('Page errors:',errors)
  await page.screenshot({path:directory+'/failure.png',fullPage:true})
  throw e
} finally {
  await browser.close()
  const sessions = await fetch(server.url+'api/sessions', {headers:{Authorization:'token '+server.token}}).then(r=>r.json())
  for (const session of sessions.filter(s=>s.path===name)) await fetch(server.url+'api/sessions/'+session.id,{method:'DELETE',headers:{Authorization:'token '+server.token}})
}
