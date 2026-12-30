import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Entry } from '../../src/api/reference'

const reference = JSON.parse(readFileSync('src/api/reference.json', 'utf8')) as { entries: Entry[] }

test('opens the reference from the simulator and follows a class into a method', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Python API documentation' }).click()
  await expect(
    page.getByRole('heading', { name: 'Python API reference', exact: true }),
  ).toBeVisible()
  await page
    .locator('.api-row')
    .filter({ hasText: 'A complete, reproducible specification' })
    .click()
  await expect(page.getByRole('heading', { name: 'Experiment', exact: true })).toBeVisible()
  const modelRow = page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'model required', exact: true }) })
  await expect(modelRow).toContainText('Model or Network')
  await expect(page.locator('.signature')).toContainText('max_evaluations=2000000')
  await page
    .locator('.member-table .api-row')
    .filter({ has: page.getByText('run()', { exact: true }) })
    .click()
  await expect(page.getByRole('heading', { name: 'Experiment.run', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/symbol=grnatlas.Experiment.run$/)
  await page
    .getByRole('navigation', { name: 'On this page' })
    .getByRole('link', { name: 'Notes', exact: true })
    .click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeInViewport()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Experiment.run', exact: true })).toBeVisible()
})

test('searches methods and parameters with keyboard shortcuts and handles an empty search', async ({
  page,
}) => {
  await page.goto('api/')
  await page.keyboard.press('Control+k')
  const input = page.getByRole('combobox', { name: 'Search the Python API' })
  await expect(input).toBeFocused()
  await input.fill('run retain_events')
  await expect(page.getByRole('option').first()).toContainText('Experiment.run')
  await input.press('Enter')
  await expect(page.getByRole('heading', { name: 'Experiment.run', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Control+k')
  await input.fill('cooperative_pair')
  await expect(page.getByRole('option').first()).toContainText('cooperative_pair')
  await input.press('Enter')
  await expect(page.getByRole('heading', { name: 'cooperative_pair', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Search documentation' }).click()
  await input.fill('no-such-grnatlas-symbol')
  await expect(page.getByRole('heading', { name: 'No API entries found' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Search documentation' })).toBeFocused()
})

test('filters the catalog, switches examples, and copies complete runnable code', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('api/')
  await page.getByRole('tab', { name: 'Build a circuit' }).click()
  const panel = page.getByRole('tabpanel')
  await expect(panel).toContainText('Negative feedback')
  await panel.getByRole('button', { name: 'Copy code' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('network.repress("x", "x", k=1, n=2)')
  expect(copied).toContain('\nresult = experiment.run()')
  await expect(panel.getByRole('button', { name: 'Copy code' })).toContainText('Copied')
  await page.getByRole('tab', { name: 'Build a circuit' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Open the editor' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  const filter = page.getByRole('searchbox', { name: 'Filter API index' })
  await filter.fill('cooperative_pair')
  await expect(page.locator('.api-category .api-row')).toHaveCount(1)
  await expect(page.locator('.api-category .api-row')).toContainText('cooperative_pair()')
  await page
    .getByRole('navigation', { name: 'API topics' })
    .getByRole('link', { name: /Networks & experiments/ })
    .click()
  await expect(filter).toHaveValue('')
  await expect(
    page.getByRole('heading', { name: 'Networks & experiments', exact: true }),
  ).toBeInViewport()
  await filter.fill('missing-function-123')
  await expect(
    page.getByRole('heading', { name: 'No entries match “missing-function-123”' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Show the complete index' }).click()
  await expect(page.locator('.api-category .api-row')).toHaveCount(
    reference.entries.filter((e) => !e.parent).length,
  )
})

test('shows real source, persists theme, and renders unknown direct links safely', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('api/?symbol=grnatlas.regulation.cooperative_pair')
  await page.locator('.source-details summary').click()
  await expect(page.locator('.source-details pre')).toContainText(
    'def cooperative_pair(a, b, *, ka=1, kb=1, omega=1, exclusive=False):',
  )
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: info.outputPath('api-dark.png'), fullPage: true })
  await page.goto('api/?symbol=grnatlas.missing')
  await expect(page.getByRole('heading', { name: 'Entry not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Browse the API reference' }).click()
  await expect(
    page.getByRole('heading', { name: 'Python API reference', exact: true }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('provides mobile navigation, focus containment, and readable narrow reference pages', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('api/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  const navigation = page.getByRole('dialog', { name: 'Documentation navigation' })
  await expect(navigation).toBeVisible()
  await navigation.getByRole('button', { name: 'Close navigation', exact: true }).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(navigation.getByRole('link', { name: /Web simulator/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    navigation.getByRole('button', { name: 'Close navigation', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await navigation.getByRole('link', { name: 'Installation', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Installation', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('#notebook-install')).toContainText('Jupyter editor')
  await page.goto('api/?symbol=grnatlas.Experiment')
  await expect(page.getByRole('heading', { name: 'Experiment', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('api-mobile-detail.png'), fullPage: true })
  await page.goto('api/')
  await page.screenshot({ path: info.outputPath('api-mobile.png'), fullPage: true })
  await page.getByRole('button', { name: 'Search documentation' }).click()
  await page.getByRole('combobox').fill('with_process')
  await page.getByRole('option').first().click()
  await expect(
    page.getByRole('heading', { name: 'Experiment.with_process', exact: true }),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('all documented symbols and guide anchors resolve under the Pages base path', async ({
  page,
}, info) => {
  await page.goto('api/')
  await page.screenshot({ path: info.outputPath('api-desktop.png'), fullPage: true })
  // Navigate the built SPA's public links without reloading the entire bundle for each symbol.
  for (const entry of reference.entries) {
    await page.evaluate((id) => {
      history.pushState({}, '', `?symbol=${encodeURIComponent(id)}`)
      dispatchEvent(new PopStateEvent('popstate'))
    }, entry.id)
    await expect(page.locator('h1')).toHaveText(
      entry.parent ? `${entry.parent.split('.').at(-1)}.${entry.name}` : entry.name,
    )
    await expect(page.locator('.signature')).toContainText(entry.signature)
  }
  for (const guide of ['installation', 'quickstart', 'examples']) {
    await page.goto(`api/?page=${guide}`)
    const anchors = await page
      .getByRole('navigation', { name: 'On this page' })
      .locator('a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')!.slice(1)))
    for (const id of anchors) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1)
  }
})
