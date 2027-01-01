import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('qa', { recursive: true })
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const page = await b.newPage({ viewport: { width: 1024, height: 576 }, hasTouch: true })
page.on('console', (m) => console.log(m.text().slice(0, 1100)))
page.on('pageerror', console.error)
page.setDefaultTimeout(150000)
await page.addInitScript(() =>
  localStorage.setItem(
    'genesis-settings',
    JSON.stringify({
      aa: false,
      mode: 'Custom',
      shadows: false,
      range: 0.68,
      vegetation: 0.82,
      resolution: 0.85,
      grass: 0.74,
    }),
  ),
)
await page.goto('http://127.0.0.1:5173/Genesis/')
await page.waitForFunction(() => window.qa)
await page.evaluate(async () => {
  const { classic } = await import('/Genesis/src/world/planet.ts')
  await qa.start(7421, undefined, undefined, classic)
  qa.freeze()
})
const capture = async (name, cb, arg) => {
  if (cb) await page.evaluate(cb, arg)
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'qa/' + name + '.png' })
  console.log(
    name,
    await page.evaluate(() => [qa.view.gpu.info.render.triangles, qa.view.visible, qa.s.tick]),
  )
}
await capture('home')
await capture('overview', () => {
  qa.action('enter')
  qa.action('pause')
  qa.draw()
})
await capture('intel', () => qa.action('intelligence'))
await capture('settings', () => qa.open('settings'))
await capture('moisture', () => {
  qa.open('Layers')
  qa.action('layer:2')
  qa.draw()
})
await capture('herd', () => {
  qa.action('layer:0')
  qa.open('')
  qa.view.lens.focus({ x: 34, z: 90 }, 24, 0.44, 1.6)
  qa.draw()
})
await capture('horn', () => {
  qa.inspectId(1)
  qa.open('')
  qa.draw()
})
await capture('inspect', () => {
  qa.open('animal')
})
await capture('fang', () => {
  qa.inspectId(93)
  qa.open('')
  qa.draw()
})
await capture('forest', () => {
  qa.view.selected = 0
  qa.view.lens.focus({ x: -18, z: 8 }, 145, 0.255, -0.37)
  qa.draw()
})
await capture('beach', () => {
  qa.view.lens.focus({ x: 78, z: 110 }, 42, 0.196, 1.13)
  qa.draw()
})
for (const [name, h, y] of [
  ['sunrise', 6.55, 1.16],
  ['sunset', 17.68, -1.16],
  ['night', 1, -0.42],
])
  await capture(
    name,
    ([h, y]) => {
      qa.view.lens.focus({ x: -22, z: 160 }, 118, 0.098, y)
      qa.draw(h)
    },
    [h, y],
  )
await capture('moving', async () => {
  qa.action('speed:5')
  await new Promise((r) => setTimeout(r, 2600))
  qa.view.lens.track(qa.s, 1, true)
  qa.draw()
})
await capture('moving2', async () => {
  qa.draw()
})
await capture('history', () => qa.open('History'))
await b.close()
