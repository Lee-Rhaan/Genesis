import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:5182/Genesis/',
  dir = 'qa/v5/play/'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5182, strictPort: true } })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const p = await browser.newPage({
  viewport: { width: 915, height: 412 },
  hasTouch: true,
  isMobile: true,
})
const errors = []
p.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    console.error(m.text())
    errors.push(m.text())
  }
})
p.on('worker', (w) => console.log('Worker', w.url()))
p.setDefaultTimeout(300000)
await p.addInitScript(() =>
  localStorage.setItem(
    'genesis-settings',
    JSON.stringify({
      aa: false,
      shadows: false,
      mode: 'Custom',
      resolution: 0.58,
      range: 0.68,
      grass: 0.5,
      vegetation: 0.66,
    }),
  ),
)
const get = (key) => p.locator('[data-do="' + key + '"]').first()
const tap = async (k) => {
  console.log(k)
  await get(k).tap()
}
const shot = async (k) => {
  await p.screenshot({ path: dir + k + '.jpg', quality: 92, animations: 'disabled' })
  console.log('Frame', k)
}
try {
  await p.goto(url)
  await get('enter').waitFor()
  await shot('home')
  await tap('lab')
  await shot('lab')
  await tap('presetStory:3')
  await tap('storytab:1')
  await shot('design')
  await tap('beginStory')
  await get('edit:2').waitFor()
  await p.waitForTimeout(2400)
  await shot('giant')
  await tap('edit:2')
  await p.locator('#portrait canvas').waitFor()
  await shot('editor')
  const portrait = await p.locator('#portrait canvas').boundingBox()
  await p.mouse.move(portrait.x + 100, portrait.y + 100)
  await p.mouse.down()
  await p.mouse.move(portrait.x + 147, portrait.y + 100)
  await p.mouse.up()
  await tap('closer')
  await shot('zoom')
  await tap('further')
  await tap('edittab:3')
  await tap('gift:0')
  await tap('gift:9')
  await shot('gifts')
  assert.match(await get('applyEdit').innerText(), /1$/)
  await tap('applyEdit')
  await get('cast:2:9').waitFor()
  await shot('toolbox')
  await tap('cast:2:9')
  await tap('close')
  await p.waitForTimeout(2000)
  await shot('flight')
  await tap('life')
  await tap('person:2')
  await tap('possess:2')
  await p.locator('#stick').waitFor()
  await tap('stride')
  assert.equal(await get('stride').innerText(), 'Walk')
  await tap('fly')
  const b = await p.locator('#stick').boundingBox()
  await p.mouse.move(b.x + 57, b.y + 57)
  await p.mouse.down()
  await p.mouse.move(b.x + 40, b.y + 17)
  await p.waitForTimeout(1200)
  await shot('guide')
  await p.mouse.up()
  await tap('releaseControl')
  await tap('family:2:tree')
  await shot('family')
  await tap('close')
  await tap('creator')
  await tap('shelf:2')
  await tap('sign:2:sky')
  await shot('divine')
  await tap('myth:accounts:0')
  await shot('accounts')
  await tap('close')
  for (const [width, height] of [
    [800, 360],
    [900, 420],
    [915, 412],
    [960, 440],
    [1024, 480],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await tap('life')
    await get('person:2').waitFor()
    await tap('person:2')
    await tap('edit:2')
    await tap('edittab:1')
    assert.match(await get('applyEdit').innerText(), /1$/)
    const a = await get('applyEdit').boundingBox()
    assert(a && a.y >= 0 && a.y + a.height <= height + 1 && a.x >= 0 && a.x + a.width <= width + 1)
    await shot('edit' + width)
    await tap('close')
    await shot('dock' + width)
  }
  assert.deepEqual(errors, [])
  console.log('Passed')
} finally {
  await shot('last')
  await browser.close()
  await server.close()
}
