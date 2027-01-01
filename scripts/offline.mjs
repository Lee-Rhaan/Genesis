import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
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
  mkdirSync('qa', { recursive: true })
  await page.screenshot({ path: 'qa/initial.png' })
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const canvas = document.querySelector('canvas')
        const sample = document.createElement('canvas')
        sample.width = 16
        sample.height = 9
        const context = sample.getContext('2d', { willReadFrequently: true })
        let checks = 0
        function measure() {
          context.drawImage(canvas, 0, 0, 16, 9)
          const data = context.getImageData(0, 0, 16, 9).data
          let visible = 0
          for (let i = 0; i < data.length; i += 4)
            if (data[i] + data[i + 1] + data[i + 2] > 90) visible++
          if (visible > 30) resolve()
          else if (++checks > 20) reject(Error('The island did not draw'))
          else requestAnimationFrame(measure)
        }
        requestAnimationFrame(measure)
      }),
  )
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
