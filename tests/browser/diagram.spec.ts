import { expect, test as base, type Page, type TestInfo } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const numeric = (page: Page, name: string) => page.getByRole('spinbutton', { name, exact: true })
const series = (page: Page) => page.getByRole('img', { name: 'Expression over time', exact: true })
const map = (page: Page) => page.getByTestId('phase-map')
const pin = (page: Page) => map(page).getByTestId('phase-pin')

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
    await button(page, 'Phase diagram').click()
    await expect(pin(page)).toBeVisible()
    await expect(page.getByTestId('phase-result')).toContainText(/oscillatory/i)
    await expect(series(page)).toBeVisible()
    await expect.poll(async () => (await trajectory(page)).length).toBeGreaterThan(100)
    await use(page)
    expect(errors, 'Browser and HTTP errors').toEqual([])
  },
})

async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => null))
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'Horizontal document overflow').toBeLessThanOrEqual(1)
  const path = info.outputPath(name + '.png')
  await page.screenshot({ path, fullPage: true, animations: 'disabled' })
  await info.attach(name, { path, contentType: 'image/png' })
}

async function values(page: Page) {
  return {
    x: Number(await numeric(page, 'Horizontal value').inputValue()),
    y: Number(await numeric(page, 'Vertical value').inputValue()),
  }
}

async function trajectory(page: Page) {
  return series(page)
    .locator('g[clip-path] path')
    .evaluateAll((paths) =>
      paths
        .map((p) => p.getAttribute('d') ?? '')
        .filter((d) => d.length > 100)
        .join('|')
    )
}

async function expectNewTrajectory(page: Page, before: string) {
  expect(before.length).toBeGreaterThan(100)
  await expect
    .poll(async () => {
      const after = await trajectory(page)
      return after.length > 100 && after !== before
    })
    .toBe(true)
}

async function expectPin(page: Page, x: number, y: number) {
  await expect
    .poll(
      async () => {
        const field = await map(page).boundingBox()
        const point = await pin(page).boundingBox()
        if (!field || !point) return Infinity
        const dx = (point.x + point.width / 2 - field.x) / field.width - x
        const dy = (point.y + point.height / 2 - field.y) / field.height - y
        return Math.hypot(dx, dy)
      },
      { message: 'Pin follows the selected point on the phase map' }
    )
    .toBeLessThan(0.03)
}

test('dragging and keyboard navigation move the pin and recompute expression', async ({ page }, info) => {
  await expect(page.getByTestId('field-status')).toContainText('Complete', { timeout: 40_000 })
  await capture(page, info, 'desktop-phase-diagram')
  const initial = await values(page)
  const before = await trajectory(page)
  await map(page).scrollIntoViewIfNeeded()
  const field = (await map(page).boundingBox())!
  const point = (await pin(page).boundingBox())!
  await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2)
  await page.mouse.down()
  await page.mouse.move(field.x + field.width * 0.71, field.y + field.height * 0.36, { steps: 8 })
  await page.mouse.up()
  await expectPin(page, 0.71, 0.36)
  await expectNewTrajectory(page, before)
  const dragged = await values(page)
  expect(dragged.x).not.toBe(initial.x)
  expect(dragged.y).not.toBe(initial.y)

  const afterDrag = await trajectory(page)
  await map(page).focus()
  await map(page).press('ArrowRight')
  await expect.poll(async () => (await values(page)).x).toBeGreaterThan(dragged.x)
  const right = await values(page)
  expect(right.y).toBe(dragged.y)
  await map(page).press('ArrowUp')
  await expect.poll(async () => (await values(page)).y).toBeGreaterThan(right.y)
  expect((await values(page)).x).toBe(right.x)
  await expectNewTrajectory(page, afterDrag)
})

test('changing both axes transfers the selected X kinetics to the simulator', async ({ page }) => {
  const horizontal = page.getByRole('combobox', { name: 'Horizontal parameter', exact: true })
  const vertical = page.getByRole('combobox', { name: 'Vertical parameter', exact: true })
  await horizontal.selectOption('rate:0')
  await vertical.selectOption('decay:0')
  await expect(horizontal).toHaveValue('rate:0')
  await expect(vertical).toHaveValue('decay:0')
  const field = (await map(page).boundingBox())!
  await map(page).click({ position: { x: field.width * 0.31, y: field.height * 0.66 } })
  await expectPin(page, 0.31, 0.66)
  const selected = await values(page)
  expect(selected.x).not.toBe(10)
  expect(selected.y).not.toBe(1)
  await button(page, 'Open in simulator').click()
  await expect(map(page)).toBeHidden()
  await expect(series(page)).toBeVisible()
  await expect
    .poll(async () => Number(await numeric(page, 'Production rate').inputValue()))
    .toBeCloseTo(selected.x, 4)
  await expect
    .poll(async () => Number(await numeric(page, 'Degradation rate').inputValue()))
    .toBeCloseTo(selected.y, 4)
})

test('a direct link opens the diagram and the legend selects a representative run', async ({ page }) => {
  await page.goto('./#phase')
  await page.reload()
  await expect(page.getByTestId('field-status')).toContainText('Complete', { timeout: 40_000 })
  await button(page, 'Equilibrium').click()
  await expect(page.getByTestId('phase-result')).toContainText(/equilibrium/i)
  await button(page, 'Reset').click()
  await expect(page.getByTestId('phase-result')).toContainText(/oscillatory/i)
  await button(page, 'Simulator').click()
  await expect(page).toHaveURL(/\/GRN-Atlas\/$/)
})

test.describe('mobile phase diagram', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('a tap moves the pin and updates the time course', async ({ page }, info) => {
    const before = await trajectory(page)
    const field = (await map(page).boundingBox())!
    await map(page).tap({ position: { x: field.width * 0.24, y: field.height * 0.7 } })
    await expectPin(page, 0.24, 0.7)
    await expectNewTrajectory(page, before)
    await expect(page.getByTestId('field-status')).toContainText('Complete', { timeout: 40_000 })
    await capture(page, info, 'mobile-phase-diagram')
    await button(page, '3D').tap()
    const view = page.getByTestId('phase-3d')
    const curve = view.getByTestId('phase-3d-line')
    await expect(view).toBeVisible()
    await expect(curve).toHaveAttribute('d', /M.+L/)
    const previous = await curve.getAttribute('d')
    await button(page, 'Oscillation').tap()
    await expect(page.getByTestId('phase-result')).toContainText(/oscillatory/i)
    await expect.poll(async () => (await curve.getAttribute('d')) !== previous).toBe(true)
    await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true')
    await capture(page, info, 'mobile-phase-3d')
  })
})
