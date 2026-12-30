import { readFile } from 'node:fs/promises'
import { expect, test as base, type Page, type TestInfo } from '@playwright/test'

const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('response', (res) => {
      if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
    })
    await page.goto('./')
    await expect(page).toHaveURL(/\/GRN-Atlas\/$/)
    await expect(series(page)).toBeVisible()
    await use(page)
    expect(errors, 'Browser and HTTP errors').toEqual([])
  },
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const numeric = (page: Page, name: string) => page.getByRole('spinbutton', { name, exact: true })
const series = (page: Page) => page.getByRole('img', { name: 'Expression over time', exact: true })
const phase = (page: Page) => page.getByRole('img', { name: 'Phase portrait', exact: true })
const portrait = (page: Page) => page.getByTestId('phase-3d')
const curve = (page: Page) => portrait(page).getByTestId('phase-3d-line')

async function example(page: Page, title: string) {
  await button(page, 'Choose circuit').click()
  await page.getByRole('dialog').getByRole('button').filter({ hasText: title }).click()
  await expect(button(page, 'Choose circuit')).toContainText(title)
}

async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => null))
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'Horizontal document overflow').toBeLessThanOrEqual(1)
  const path = info.outputPath(name + '.png')
  await page.screenshot({ path, fullPage: true, animations: 'disabled' })
  await info.attach(name, { path, contentType: 'image/png' })
}

async function exportExperiment(page: Page) {
  await button(page, 'Export').click()
  const pending = page.waitForEvent('download')
  await button(page, 'Experiment JSON').click()
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/\.json$/)
  const data = await readFile(await file.path())
  await button(page, 'Close').click()
  return data
}

test('loads the subpath build and updates plots, parameters and playback', async ({ page }, info) => {
  await expect(phase(page)).toBeVisible()
  const logo = page.locator('.brand img')
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByRole('link', { name: 'Reference', exact: true })).toHaveAttribute(
    'href',
    'https://doi.org/10.1038/35002125'
  )
  await expect(series(page)).toContainText('Time (model units)')
  await expect(page.locator('.stats')).toContainText('Peak to peak')
  await expect(page.locator('.stats')).toContainText('22.5–45')
  await expect(button(page, 'X represses Y')).toBeVisible()
  await page.locator('[aria-label="Drag connection from X"]').click()
  await expect(page.locator('.modelMeta')).toContainText('3 interactions')
  await expect(page.locator('.equation')).toHaveCount(3)
  await expect(page.locator('.katex-error')).toHaveCount(0)
  await capture(page, info, 'desktop-simulator')
  const line = series(page).locator('g[clip-path] path').first()
  const previous = await line.getAttribute('d')
  expect(previous?.length).toBeGreaterThan(100)
  const rate = numeric(page, 'Production rate')
  await rate.fill('4')
  await rate.press('Enter')
  await expect(rate).toHaveValue('4')
  await expect
    .poll(async () => {
      const updated = await line.getAttribute('d')
      return Boolean(updated && updated !== previous)
    })
    .toBe(true)
  await button(page, 'Undo').click()
  await expect(rate).toHaveValue('10')
  await button(page, 'Redo').click()
  await expect(rate).toHaveValue('4')
  await button(page, 'Zoom in').click()
  await button(page, 'Reset zoom').click()
  await button(page, '3D').click()
  await expect(portrait(page)).toBeVisible()
  const length = () => curve(page).evaluateAll((paths) => paths[0]?.getAttribute('d')?.length ?? 0)
  await expect.poll(length).toBeGreaterThan(100)
  await button(page, 'Restart').click()
  const timeline = page.getByRole('slider', { name: 'Timeline' })
  await expect(timeline).toHaveValue('0')
  await expect.poll(length).toBeLessThan(100)
  await button(page, 'Play').click()
  await expect(timeline).not.toHaveValue('0')
  await expect.poll(length).toBeGreaterThan(100)
  await button(page, 'Pause').click()
  await button(page, 'Dark mode').click()
  await expect(button(page, 'Light mode')).toBeVisible()
  await button(page, 'Publication mode').click()
  await expect(page.locator('.app')).toHaveClass(/clean/)
})

test('orbits and zooms a three-gene trajectory, exports the view and restores 2D', async ({ page }, info) => {
  const toggle = button(page, '3D')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const view = portrait(page)
  await expect(view).toBeVisible()
  await expect(view).toHaveAttribute('aria-label', '3D phase portrait')
  const svg = view.locator('svg[data-figure="phase"]')
  for (const gene of ['X', 'Y', 'Z']) await expect(svg.getByText(gene, { exact: true })).toBeVisible()
  await expect(curve(page)).toHaveAttribute('d', /M.+L/)
  await capture(page, info, 'desktop-phase-3d')

  await view.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const { x, y, width, height } = (await view.boundingBox())!
  const cx = x + width / 2
  const cy = y + height / 2
  const vertices = async () => {
    const path = await curve(page).getAttribute('d')
    const coords = path?.slice(0, 180).match(/-?[\d.]+(?:e[+-]?\d+)?/gi) ?? []
    return coords.slice(0, 6).map((n) => Number(n).toFixed(1))
  }
  const initial = await vertices()
  expect(initial).toHaveLength(6)
  async function drag(dx: number, dy: number) {
    const before = await vertices()
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + dx, cy + dy, { steps: 5 })
    await page.mouse.up()
    await expect.poll(vertices).not.toEqual(before)
  }
  await drag(width * 0.16, 0)
  await drag(0, height * 0.12)
  const rotated = await vertices()
  await page.mouse.move(cx, cy)
  await page.mouse.wheel(0, -120)
  await expect.poll(vertices).not.toEqual(rotated)

  const zoomed = await curve(page).getAttribute('d')
  await button(page, 'Export').click()
  const download = page.waitForEvent('download')
  await button(page, 'SVG').last().click()
  const exported = await readFile(await (await download).path(), 'utf8')
  expect(exported).toContain('<metadata>')
  expect(zoomed && exported.includes(zoomed)).toBe(true)
  await button(page, 'Close').click()

  await button(page, 'Reset 3D view').click()
  await expect.poll(vertices).toEqual(initial)
  const axis = (name: string) => page.getByRole('combobox', { name: name + ' gene', exact: true })
  await axis('Depth').selectOption({ label: 'X' })
  await expect(axis('Depth').locator('option:checked')).toHaveText('X')
  await expect(axis('Horizontal').locator('option:checked')).toHaveText('Z')
  await expect(axis('Vertical').locator('option:checked')).toHaveText('Y')
  await button(page, 'Expand 3D view').click()
  await expect.poll(async () => (await view.boundingBox())?.width).toBeGreaterThan(width)
  await capture(page, info, 'expanded-phase-3d')
  const time = page.getByRole('slider', { name: '3D timeline' })
  await time.press('Home')
  await expect(time).toHaveValue('0')
  await expect(curve(page)).toHaveAttribute('d', /^M[^L]+$/)
  await time.press('End')
  await expect(curve(page)).toHaveAttribute('d', /M.+L/)
  await button(page, 'Collapse 3D view').click()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(view).toBeHidden()
  await expect(phase(page)).toBeVisible()
})

test('builds a two-gene circuit and round-trips the exported experiment', async ({ page }) => {
  await example(page, 'Blank network')
  await button(page, 'Gene').click()
  await button(page, 'Gene').click()
  for (const [from, to, sign] of [
    ['X', 'Y', 'represses'],
    ['Y', 'X', 'activates'],
  ]) {
    await button(page, 'Interaction').click()
    await page.getByLabel('Regulator', { exact: true }).selectOption({ label: from })
    await page.getByLabel('Target', { exact: true }).selectOption({ label: to })
    await page.getByLabel('Sign', { exact: true }).selectOption({ label: sign })
    await button(page, 'Connect').click()
  }
  await expect(page.locator('.pills button')).toHaveText(['X ⊣ Y', 'Y → X'])
  await expect(page.locator('.equation')).toHaveCount(2)
  await expect(phase(page)).toBeVisible()
  const data = await exportExperiment(page)
  const record = JSON.parse(data.toString())
  expect(record.net.edges).toMatchObject([{ sign: -1 }, { sign: 1 }])
  expect(record.net.genes).toMatchObject([{ name: 'X' }, { name: 'Y' }])
  await example(page, 'Repressilator')
  await button(page, 'Experiments').click()
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'replay.json', mimeType: 'application/json', buffer: data })
  await expect(page.locator('.pills button')).toHaveCount(2)
  await expect(series(page)).toBeVisible()
  const replay = JSON.parse((await exportExperiment(page)).toString())
  expect(replay.net).toEqual(record.net)
  expect(replay.signal).toEqual(record.signal)
  expect(replay.settings).toEqual(record.settings)
  expect(replay.analysis.features).toEqual(record.analysis.features)
  await button(page, 'Save').click()
  await page.getByLabel('Experiment name').fill('My feedback loop')
  await button(page, 'Save locally').click()
  await expect(page.getByText('Experiment saved on this device.')).toBeVisible()
  await button(page, 'Experiments').click()
  await page.getByRole('button', { name: /My feedback loop/ }).click()
  await expect(button(page, 'Choose circuit')).toContainText('My feedback loop')
})

test('finds two stable toggle equilibria, explores parameters and restores a run', async ({ page }, info) => {
  await example(page, 'Toggle switch')
  await button(page, 'Diagnostics').click()
  const panel = page.getByRole('dialog')
  await expect(panel.getByText('stable', { exact: true })).toHaveCount(2)
  await expect(panel.getByText('saddle', { exact: true })).toHaveCount(1)
  await expect(panel).toContainText('(2, 2)')
  await expect(panel).toContainText('9.899')
  await expect(panel).toContainText('0.10102')
  await button(page, 'Close').click()
  await button(page, 'Explore').click()
  await expect(page.locator('.ex-progress')).toContainText('Complete')
  await numeric(page, 'Steps per axis').fill('4')
  await button(page, 'Run exploration').click()
  await expect(page.locator('.ex-progress')).toContainText('Complete')
  await expect(page.locator('.ex-progress')).toContainText('16 / 16')
  await capture(page, info, 'parameter-map')
  await button(page, 'Random search').click()
  await numeric(page, 'Samples').fill('8')
  await page.getByLabel('Sampling').selectOption('sobol')
  await button(page, 'Run exploration').click()
  await expect(page.locator('.ex-progress')).toContainText('Complete')
  await expect(page.locator('.ex-progress')).toContainText('8 / 8')
  await expect(page.locator('.ex-bottom')).toContainText('Shifted Sobol sequence')
  await page.getByRole('slider', { name: 'Selected point' }).press('End')
  await button(page, 'Open in simulator').click()
  await expect(series(page)).toBeVisible()
  await expect(button(page, 'Choose circuit')).toContainText('Toggle switch')
})

test('checks both AC–DC reversals and replays the high-X reverse state', async ({ page }, info) => {
  await button(page, 'Atlas').click()
  const reveal = button(page, 'Reveal reverse sweeps')
  await expect(reveal).toBeDisabled()
  await page.getByRole('group', { name: 'Prediction for circuit A' }).getByText('Still oscillates').click()
  await page.getByRole('group', { name: 'Prediction for circuit B' }).getByText('Settles').click()
  await reveal.click()
  await expect(page.locator('.at-prediction .at-readout b')).toHaveText([
    '0.003362',
    '0.003362',
    '0.007011',
    '0.000000',
  ])
  await capture(page, info, 'signal-reversal')
  await button(page, 'Inspect circuit B').click()
  await expect(page.locator('.at-codes .at-silhouette')).toHaveCount(29)
  await button(page, '∅ ↔ HJ').click()
  await expect(page.locator('.at-notes')).toContainText('differs from the published label as S decreases')
  await capture(page, info, 'barcode-gallery')
  await button(page, 'HH ↔ ∅').click()
  await expect(page.locator('.at-notes')).toContainText('matches the published label in both directions')
  await button(page, 'Decreasing').click()
  await expect(page.locator('.at-gallery article')).toContainText('equilibrium')
  await button(page, 'Open in simulator').click()
  await expect(button(page, 'Choose circuit')).toContainText('HHNoEntry')
  await expect(page.locator('.stats')).toContainText('0.9998')
})

test('compares matched edits, scans deletions and loads the edited network', async ({ page }, info) => {
  await button(page, 'Pin for comparison').click()
  await button(page, 'Compare').click()
  await button(page, 'Scan 3 edits').click()
  await expect(page.locator('.cp-graph button')).toHaveCount(3)
  await expect(page.locator('.cp-graph button').first()).toContainText('equilibrium')
  await page.locator('.cp-graph button').first().click()
  await expect(page.locator('.cp-changes')).toContainText('1 difference')
  await expect(page.locator('.cp-figure')).toHaveCount(2)
  await capture(page, info, 'single-deletion')
  await numeric(page, 'Pairs').fill('4')
  await button(page, 'Test robustness').click()
  await expect(page.locator('.compare [role=status]')).toContainText('out of 4 total')
  await button(page, 'Open circuit B in simulator').click()
  await expect(page.locator('.pills button')).toHaveCount(2)
})

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('displays both plots and allows circuit editing without horizontal overflow', async ({
    page,
  }, info) => {
    await expect(phase(page)).toBeVisible()
    await expect(series(page)).toBeInViewport({ ratio: 0.8 })
    await expect(page.locator('.connections')).toBeVisible()
    await expect(series(page).getByText('10', { exact: true })).toBeVisible()
    await expect(button(page, 'Experiments')).toBeVisible()
    await capture(page, info, 'mobile-simulator')
    await example(page, 'Toggle switch')
    await expect(phase(page)).toBeVisible()
    await button(page, 'Gene').click()
    await expect(page.locator('.equation')).toHaveCount(3)
    await expect(series(page)).toBeVisible()
    await capture(page, info, 'mobile-edited')
  })
})

test('compares matched signal sweeps and opens the response similarity tree', async ({ page }, info) => {
  await button(page, 'Theory').click()
  await button(page, 'Try an input pulse').click()
  await expect(series(page)).toBeVisible()
  await page.getByLabel('Show input S').check()
  await expect(series(page).locator('g[clip-path] path')).toHaveCount(4)
  await button(page, 'Pin for comparison').click()
  const rate = numeric(page, 'Production rate')
  await rate.fill('6')
  await rate.press('Enter')
  await expect(rate).toHaveValue('6')
  await button(page, 'Compare').click()
  await numeric(page, 'Levels').fill('7')
  await button(page, 'Compare sweeps').click()
  await expect(page.getByText(/Response profile RMS difference/)).toBeVisible()
  await expect(page.locator('.compare .cp-chart')).toHaveCount(4)
  await button(page, 'Explore').click()
  await button(page, 'Similarity').click()
  await expect(page.locator('.ex-progress')).toContainText('Complete')
  await expect(page.getByRole('img', { name: 'Average linkage dendrogram' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Principal component scores' })).toBeVisible()
  await capture(page, info, 'response-tree')
})

test('exports labelled vector and raster plots and restores a seeded ensemble', async ({ page }) => {
  await button(page, 'Solver settings').click()
  const count = numeric(page, 'Initial conditions')
  await count.fill('3')
  await count.press('Enter')
  await button(page, 'Close').click()
  const starts = page.getByLabel('Selected start').locator('option')
  await expect(starts).toHaveCount(3)
  await button(page, 'Export').click()
  for (const format of ['SVG', 'PNG']) {
    const wait = page.waitForEvent('download')
    await button(page, format).first().click()
    const bytes = await readFile(await (await wait).path())
    if (format === 'SVG') {
      const text = bytes.toString()
      expect(text).toContain('<metadata>')
      for (const name of ['X', 'Y', 'Z']) expect(text).toContain('>' + name + '</text>')
    } else {
      expect(bytes.subarray(1, 4).toString()).toBe('PNG')
      expect(bytes.readUInt32BE(16)).toBeGreaterThan(1800)
    }
  }
  await button(page, 'Close').click()
  const data = await exportExperiment(page)
  expect(JSON.parse(data.toString()).starts).toHaveLength(3)
  await example(page, 'Toggle switch')
  await expect(starts).toHaveCount(0)
  await button(page, 'Experiments').click()
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'ensemble.json', mimeType: 'application/json', buffer: data })
  await expect(starts).toHaveCount(3)
  await expect(series(page).locator('g[clip-path] path')).toHaveCount(9)
})
