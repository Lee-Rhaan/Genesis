import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:5185/Genesis/',
  dir = 'qa/v5/play/'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5185, strictPort: true } })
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
  await tap('lab')
  await tap('presetStory:0')
  await tap('storytab:1')
  const prologue = p.locator('[data-parameter="prologue"]')
  await prologue.focus()
  await p.keyboard.press('ArrowRight')
  assert.equal(await prologue.inputValue(), '1')
  await p
    .locator('[data-parameter=objective]')
    .selectOption({ label: 'Survive with immortality · years' })
  await p.locator('[data-parameter=target]').scrollIntoViewIfNeeded()
  await shot('target')
  await tap('beginStory')
  await get('edit:2').waitFor()
  await shot('ordinary')
  await tap('close')
  await tap('creator')
  await tap('shelf:3')
  await tap('journal')
  const reached = p.locator('summary').filter({ hasText: 'Reached' })
  await reached.first().tap()
  await get('removeGoal:0').scrollIntoViewIfNeeded()
  await shot('journal')
  assert.match(await p.locator('#panel').innerText(), /1 \/ 1/)
  await tap('removeGoal:0')
  await reached.first().waitFor({ state: 'detached' })
  const toggle = p.locator('summary').filter({ hasText: 'Set an observation goal' })
  await toggle.tap()
  const draft = p.locator('#panel [data-parameter=target]')
  await draft.fill('321')
  await p.waitForTimeout(2350)
  assert.equal(await draft.inputValue(), '321')
  assert.ok(await draft.isVisible())
  assert.deepEqual(errors, [])
  console.log('Custom target reached and removed')
} finally {
  await shot('goals-last')
  await browser.close()
  await server.close()
}
