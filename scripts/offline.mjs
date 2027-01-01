import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4182, strictPort: true } })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  })
  page.on('pageerror', console.error)
  page.on('console', (m) => console.log(m.text().slice(0, 250)))
  page.setDefaultTimeout(180000)
  const url = 'http://127.0.0.1:4182/Genesis/Genesis.html'
  const requests = []
  await page.route('**/*', (r) => {
    if (r.request().url() === url) return r.continue()
    requests.push(r.request().url().slice(0, 120))
    return r.abort()
  })
  await page.goto(url)
  await page.waitForSelector('[data-do=enter]')
  await page.context().setOffline(true)
  await page.screenshot({ path: 'qa/portable.png' })
  await page.locator('[data-do=enter]').first().click()
  await page.waitForSelector('[data-do=Observe]')
  console.log('Offline landscape active', await page.locator('#time').textContent())
  console.log(
    'WebGPU adapter offered:',
    await page.evaluate(async () => !!(await navigator.gpu?.requestAdapter())),
  )
  assert.deepEqual(requests, [])
} finally {
  await browser.close()
  server.httpServer.close()
}
