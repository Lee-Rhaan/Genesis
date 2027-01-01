import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { preview } from 'vite'
import { checkPublication } from './publication.mjs'

const server = process.env.GENESIS_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
const url = process.env.GENESIS_URL || 'http://127.0.0.1:4173/Genesis/'
const expanded = process.argv.includes('--full')
const b = await chromium.launch({
  executablePath: process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync),
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const errors = []
try {
  if (server) await checkPublication(b)
  const page = await b.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    acceptDownloads: true,
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.url() + ' : ' + r.status())
  })
  page.setDefaultTimeout(150000)
  await page.addInitScript(() =>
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
      }),
    ),
  )
  const click = async (key) => {
    console.log(key)
    if (expanded && key !== 'enter' && key !== 'close') {
      await page
        .locator('[data-do="' + key + '"]')
        .first()
        .evaluate((el) => el.click())
      return
    }
    await page
      .locator('[data-do="' + key + '"]')
      .first()
      .click()
  }
  const check = async (key) =>
    page
      .locator('[data-do="' + key + '"]')
      .first()
      .waitFor({ state: 'visible' })
  await page.goto(url)
  await check('enter')
  assert.match(await page.locator('.identity .tag').first().innerText(), /ASCENSION.*V/i)
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => /\/(?:review|ascension)\//.test(r.name)),
    ),
    false,
  )
  if (process.env.GENESIS_URL) {
    mkdirSync('qa/v4', { recursive: true })
    await page.screenshot({ path: 'qa/v4/published.jpg' })
  }
  assert(await page.evaluate(() => !!document.querySelector('canvas').getContext('webgl2')))
  console.log(
    'Home loaded via',
    url,
    await page.evaluate(() => [navigator.userAgent, 'gpu' in navigator]),
  )
  await click('enter')
  await check('Observe')
  await click('pause')
  await click('world')
  await click('create')
  const type = page.locator('select#worldType')
  assert.equal(await type.inputValue(), '1')
  await type.selectOption('0')
  assert.equal(await page.locator('#founding').inputValue(), '0')
  await type.selectOption('1')
  assert.equal(await page.locator('#founding').inputValue(), '1')
  await click('close')
  await click('Observe')
  await click('society:1')
  await check('chronicle:1')
  await click('chronicle:1')
  await click('previous')
  await check('visit:1')
  await click('settlement:1')
  await click('previous')
  await click('close')
  await click('Observe')
  await click('inspect:1')
  await check('follow')
  await click('close')
  console.log('Animal selected')
  await click('Layers')
  await click('layer:2')
  await click('close')
  await click('History')
  await click('close')
  await click('Intervene')
  await click('change:Rainfall')
  await click('world')
  await click('save')
  await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('saved'))
  await click('close')
  await click('settings')
  await check('benchmark')
  if (expanded) {
    mkdirSync('qa', { recursive: true })
    await click('close')
    await page.mouse.move(410, 172)
    await page.mouse.down()
    await page.mouse.move(358, 163, { steps: 3 })
    await page.mouse.up()
    await page.mouse.wheel(0, -120)
    const c = await page.context().newCDPSession(page)
    const touch = async (type, coords) =>
      c.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: coords.map(([x, y], id) => ({ x, y, id })),
      })
    await touch('touchStart', [
      [320, 181],
      [470, 181],
    ])
    await touch('touchMove', [
      [230, 164],
      [506, 208],
    ])
    await touch('touchEnd', [])
    await page.touchscreen.tap(420, 181)
    await page
      .locator(
        'aside [data-do="siteFocus"],aside [data-do="follow"],aside [data-do^="society:"],aside [data-do^="cabinet:"],aside [data-do^="habitat:"]',
      )
      .first()
      .waitFor()
    await click('close')
    await click('world')
    await click('load')
    await click('slot:0')
    await page.waitForSelector('aside', { state: 'hidden' })
    await check('Observe')
    await click('world')
    await click('create')
    await click('shuffle')
    await page.locator('#seed').fill('113')
    await click('new')
    await page.waitForSelector('aside', { state: 'hidden' })
    await check('Observe')
    await click('world')
    await page.getByText('113', { exact: true }).waitFor()
    assert.equal(await page.locator('.brand strong').textContent(), 'Selene')
    await click('close')
    console.log('Touch, world creation and IDB restore passed')
    for (const [width, height] of [
      [740, 360],
      [800, 360],
      [900, 420],
      [960, 440],
      [1024, 480],
      [915, 412],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      await page.screenshot({ path: 'qa/viewport-' + width + '.png' })
      assert(
        await page.evaluate(() =>
          Array.from(document.querySelectorAll('#hud button')).every((b) => {
            const { x, y, right, bottom } = b.getBoundingClientRect()
            return x >= 0 && y >= 0 && right <= innerWidth && bottom <= innerHeight
          }),
        ),
      )
    }
    await page.setViewportSize({ width: 844, height: 390 })
    await click('settings')
    await page.getByText('Controls & diagnostics', { exact: true }).click()
    await page.locator('[data-setting="diagnostics"]').check()
  }
  await click('benchmark')
  await check('run:72')
  console.log('World, panels and benchmark controls passed')
  if (expanded) {
    await click('run:72')
    await check('stop')
    await page.locator('[data-do=exportReport]').waitFor({ state: 'visible', timeout: 240000 })
    await page.waitForTimeout(550)
    await page.screenshot({ path: 'qa/results.png' })
    const dl = page.waitForEvent('download')
    await click('exportReport')
    await (await dl).saveAs('qa/report.json')
    await click('close')
    await click('world')
    await page.getByText('113', { exact: true }).waitFor()
    assert.equal(await page.locator('.brand strong').textContent(), 'Selene')
    console.log('Quick route completed, exported and restored')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
  server?.httpServer.close()
}
