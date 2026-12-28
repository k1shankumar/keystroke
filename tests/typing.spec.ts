import { test, expect, type Page } from '@playwright/test'

async function open(page: Page, webgl = false) {
  if (!webgl)
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (id, ...args) {
        return id === 'webgl2' ? null : get.call(this, id, ...args)
      } as typeof get
    })
  await page.goto('/')
  await expect(page.locator('#prompt .word').first()).toBeVisible()
  await expect(page.locator(webgl ? '#machine.ready' : '#machine.fallback')).toBeAttached()
}
async function custom(page: Page, text: string) {
  await page.locator('[data-mode=custom]').click()
  await page.locator('textarea').fill(text)
  await page.locator('#own button').click()
}
test('3D keys accept clicks, and a different finish persists', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page, true)
  await custom(page, 'abc def')
  const canvas = page.locator('canvas')
  const bounds = (await canvas.boundingBox())!
  await canvas.click({ position: { x: bounds.width * 0.256, y: bounds.height * 0.68 } })
  await expect(page.locator('#prompt .right')).toHaveCount(1)
  await page.keyboard.type('bc')
  await expect(page.locator('#prompt .right')).toHaveCount(3)
  await page.locator('#settings').click()
  await page.locator('[data-color=Sage]').click()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('#machine.ready')).toHaveAttribute('data-finish', 'Sage')
  expect(errors).toEqual([])
})
test('early spaces and extras realign, undo, and count towards historical accuracy', async ({
  page,
}) => {
  await open(page)
  await custom(page, 'ab cat dog')
  await page.keyboard.type('a catx')
  await expect(page.locator('.missed')).toHaveText('b')
  await expect(page.locator('.extra')).toHaveText('x')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Control+Backspace')
  await expect(page.locator('.extra')).toHaveCount(0)
  await expect(page.locator('.right')).toHaveCount(1)
  await page.keyboard.type('cat dog')
  await expect(page.locator('#results')).toContainText('1 missed')
  await expect(page.locator('#results')).not.toContainText('100%')
  await page.locator('#repeat').click()
  await page.keyboard.type('ab cat dog')
  await expect(page.locator('#results')).toContainText('100%')
  await page.reload()
  await page.locator('#history').click()
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await page.click('#clear')
  await page.click('#clear')
  await expect(page.locator('dialog')).toContainText('No tests yet')
})
test('15-second test only uses active time and starts with the first letter', async ({ page }) => {
  await page.clock.install()
  await open(page)
  await page.locator('#lengths button').first().click()
  await page.clock.fastForward(5000)
  await expect(page.locator('#progress')).toHaveText('15s')
  const first = await page.locator('.word').first().textContent()
  await page.keyboard.type(first! + ' ')
  await page.clock.fastForward(3100)
  await expect(page.locator('#progress')).toHaveText('12s')
  await page.keyboard.press('Escape')
  await page.clock.fastForward(30000)
  await expect(page.locator('dialog')).toContainText('Test paused')
  await page.click('#resume')
  await page.waitForTimeout(50)
  await page.clock.fastForward(12500)
  await expect(page.locator('#results')).toBeVisible()
  await expect(page.locator('#results')).toContainText('15s')
  await expect(page.locator('#results')).toContainText('100%')
})
test('words, languages, punctuation, numbers and quote mode', async ({ page }) => {
  await open(page)
  await page.locator('[data-mode=words]').click()
  await page.locator('#lengths button').first().click()
  await page.locator('#language').click()
  await page.getByRole('menuitemradio', { name: 'French' }).click()
  await page.click('#numbers')
  await page.click('#punctuation')
  const target = await page.locator('#accessible').textContent()
  expect(target!.split(' ')).toHaveLength(10)
  expect(target).toMatch(/\d/)
  expect(target).toMatch(/[.!?]/)
  await page.keyboard.insertText(target!)
  await expect(page.locator('#results')).toContainText('100%')
  await page.locator('[data-mode=quote]').click()
  await page.locator('#lengths button').last().click()
  await expect(page.locator('#modifiers')).toBeHidden()
  const quote = await page.locator('#accessible').textContent()
  await page.keyboard.insertText(quote!.slice(0, 190))
  const caret = await page.locator('.caret').boundingBox()
  const prompt = await page.locator('#prompt').boundingBox()
  expect(caret!.y).toBeGreaterThanOrEqual(prompt!.y)
  expect(caret!.y).toBeLessThan(prompt!.y + prompt!.height)
  await page.keyboard.insertText(quote!.slice(190))
  await expect(page.locator('#results')).toContainText('100%')
})
test('restart shortcut and persisted appearance and sound controls', async ({ page }) => {
  await open(page)
  await page.keyboard.type('zzzzzz')
  await expect(page.locator('#accuracy')).not.toHaveText('100%')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('#accuracy')).toHaveText('100%')
  await page.click('#theme')
  await page.click('#sound')
  await page.click('#settings')
  await page.click('#showSwitch')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#machine')).toBeHidden()
})
test('compact viewports fit controls and show the fallback without WebGL', async ({ page }) => {
  await open(page)
  for (const [width, height] of [
    [320, 658],
    [390, 844],
    [740, 924],
    [820, 1180],
    [1280, 720],
    [1440, 900],
    [1680, 1050],
  ]) {
    await page.setViewportSize({ width, height })
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      right: document.querySelector('#numbers')!.getBoundingClientRect().right,
      poster: getComputedStyle(document.querySelector('#machine')!).backgroundImage,
      bottom: document.querySelector('#lamps')!.getBoundingClientRect().bottom + 8,
    }))
    expect(layout.width).toBe(width)
    expect(layout.right).toBeLessThan(width)
    expect(layout.poster).toContain('Vermilion.webp')
    if (width > 760) expect(layout.bottom).toBeLessThan(height)
  }
})

test.describe('Touch input', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('tap to type, erase, pause and complete a custom passage', async ({ page }) => {
    await open(page)
    await custom(page, 'hello there')
    await page.locator('#typing').tap()
    await expect(page.locator('#entry')).toBeFocused()
    await page.keyboard.insertText('helz')
    await expect(page.locator('.wrong')).toHaveCount(1)
    await page.locator('#entry').evaluate((el) => {
      el.dispatchEvent(
        new InputEvent('beforeinput', {
          inputType: 'deleteContentBackward',
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    await expect(page.locator('.wrong')).toHaveCount(0)
    await page.locator('.remaining').tap()
    await expect(page.locator('dialog')).toContainText('Test paused')
    await page.locator('#resume').tap()
    await page.locator('#typing').tap()
    await page.keyboard.insertText('lo there')
    await expect(page.locator('#results')).toContainText('11 correct')
    await expect(page.locator('#results')).toContainText('92%')
  })
})

test('desk controls stay legible and the lamp and finishes persist across themes', async ({ page }) => {
  await open(page)
  for (const width of [320, 390, 1366, 1470]) {
    await page.setViewportSize({ width, height: 850 })
    for (const [selector, pseudo] of [
      ['.tools', null],
      ['#lamps', '::before'],
    ] as const) {
      const panel = page.locator(selector)
      const background = await panel.evaluate(
        (el, pseudo) => getComputedStyle(el, pseudo).backgroundColor,
        pseudo,
      )
      expect(background).toEqual('rgb(255, 248, 234)')
      const bounds = (await panel.boundingBox())!
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
      expect(bounds.y + bounds.height + 8).toBeLessThanOrEqual(850)
    }
  }
  const intensity = page.getByRole('slider', { name: 'Intensity' })
  await intensity.press('End')
  await expect(intensity).toHaveAttribute('aria-valuetext', '100%')
  await page.getByRole('slider', { name: 'Spread' }).press('Home')
  await page.getByRole('slider', { name: 'Warmth' }).press('Home')
  await page.click('#lamp-toggle')
  await expect(page.locator('#lamp-toggle')).toHaveAttribute('aria-pressed', 'false')
  await page.click('#theme')
  await expect(page.locator('#machine')).toHaveAttribute('data-finish', 'Onyx')
  await page.reload()
  await expect(page.locator('#lamp-toggle')).toHaveAttribute('aria-pressed', 'false')
  await page.click('#lamp-toggle')
  await expect(intensity).toHaveValue('100')
  await expect(page.locator('#spread')).toHaveValue('50')
  await expect(page.locator('#warmth')).toHaveValue('0')
  await page.click('#theme')
  await expect(page.locator('#machine')).toHaveAttribute('data-finish', 'Vermilion')
})
