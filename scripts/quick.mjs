// Run alone for comparable software-rendered route timings.
import { strict as assert } from 'node:assert'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
const dir = process.env.GENESIS_BENCH_DIR || 'qa/v4/final/'
mkdirSync(dir, { recursive: true })
const server = await preview({
  build: { outDir: process.env.GENESIS_DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 4177, strictPort: true },
})
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    acceptDownloads: true,
  })
  p.setDefaultTimeout(180000)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() =>
    localStorage.setItem(
      'genesis-settings',
      JSON.stringify({
        aa: false,
        mode: 'Custom',
        shadows: false,
        resolution: 0.53,
        range: 0.62,
        grass: 0.28,
        vegetation: 0.53,
        diagnostics: true,
      }),
    ),
  )
  const button = (key) => p.locator('[data-do="' + key + '"]').first()
  await p.goto('http://127.0.0.1:4177/Genesis/')
  await button('enter').waitFor()
  console.log('Ready', new Date())
  await button('benchmark').tap()
  await button('run:72').tap()
  await button('stop').waitFor()
  console.log('Route started', new Date())
  await button('exportReport').waitFor({ timeout: 240000 })
  await p.screenshot({ path: dir + 'results.jpg' })
  const file = p.waitForEvent('download')
  await button('exportReport').tap()
  await (await file).saveAs(dir + 'quick.json')
  const report = JSON.parse(readFileSync(dir + 'quick.json'))
  assert(report.duration >= 72 && !report.stopped)
  assert.equal(report.contextLosses, 0)
  assert.deepEqual([...errors, ...report.exceptions], [])
  console.log('Quick results', report.averageFPS, report.frames, report.route)
} finally {
  await b.close()
  server.httpServer.close()
}
