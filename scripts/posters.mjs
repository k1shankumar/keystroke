// Render the same model and lens for browsers without WebGL 2.
// Run while Vite is serving the project.
import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage()
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    const posters = await page.evaluate(async (theme) => {
      const { createMachine, finishes } = await import('/src/machine.ts')
      document.documentElement.dataset.theme = theme
      const result = {}
      for (const color of Object.keys(finishes)) {
        const host = document.createElement('div')
        host.style.cssText = 'position:absolute;width:960px;height:500px'
        document.body.append(host)
        createMachine(host, color, () => {})
        result[color] = host.querySelector('canvas').toDataURL('image/webp', 0.92).split(',')[1]
        host.remove()
      }
      return result
    }, theme)
    await page.close()
    for (const [name, data] of Object.entries(posters)) {
      await writeFile(
        'public/' + (theme === 'dark' ? 'night-' : '') + name + '.webp',
        Buffer.from(data, 'base64'),
      )
    }
  }
} finally {
  await browser.close()
}
