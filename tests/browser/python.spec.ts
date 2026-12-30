import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

test('downloads a replayable Python experiment from the static website', async ({page}, info) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Python script', exact: true }).click()
  const download = await pending
  const path = info.outputPath('web-experiment.py')
  await download.saveAs(path)
  const source = await readFile(path, 'utf8')
  expect(source).toContain('def build_experiment():')
  expect(source).not.toContain('/Users/')
  const python = process.env.GRNATLAS_PYTHON || resolve('.venv/bin/python')
  const output = execFileSync(python, [path], { encoding: 'utf8', cwd: info.outputDir })
  expect(output).toContain('x')
})

test('retains Python-only v2 experiments and offers exact replay', async ({page}) => {
  await page.goto('./')
  await page.getByRole('button',{name:'Experiments',exact:true}).click()
  await page.locator('input[type=file]').setInputFiles({name:'advanced.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'grn-atlas/2',network:{name:'Preserved model'},process:{kind:'ssa'}}))})
  await expect(page.getByRole('alert')).toContainText('requires Python')
  const pending=page.waitForEvent('download')
  await page.getByRole('button',{name:'Keep original JSON',exact:true}).click()
  const file=await pending
  expect(JSON.parse(await readFile((await file.path())!,'utf8')).process.kind).toBe('ssa')
})
