// Manual release test. Pass a legacy export created by an earlier build.
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { preview } from 'vite'
const legacy = JSON.parse(readFileSync(process.argv[2] ?? 'qa/two/year13.json', 'utf8'))
const server = process.env.GENESIS_URL
  ? null
  : await preview({
      build: { outDir: process.env.GENESIS_DIST ?? 'dist' },
      preview: { host: '127.0.0.1', port: 4192, strictPort: true },
    })
const url = process.env.GENESIS_URL || 'http://127.0.0.1:4192/Genesis/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({
  viewport: { width: 844, height: 390 },
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
})
const page = await context.newPage(),
  errors = []
page.setDefaultTimeout(300000)
page.on('dialog', (d) => d.accept())
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(String(e))
})
page.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 220))
})
const button = (k) => page.locator('[data-do="' + k + '"]').first()
const click = (k) => button(k).evaluate((el) => el.click())
const show = (k) => button(k).waitFor({ state: 'visible' })
const slot = (key) =>
  page.evaluate(
    async (key) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('genesis-worlds')
        req.onsuccess = () => {
          const db = req.result,
            get = db.transaction('worlds').objectStore('worlds').get(key)
          get.onsuccess = () => {
            db.close()
            resolve(get.result)
          }
          get.onerror = () => reject(get.error)
        }
      }),
    key,
  )
// Poll committed values from Node. Never treat a pending IDB promise as a match.
async function waitClock(speed, pending = false) {
  const deadline = Date.now() + 120000
  while (Date.now() < deadline) {
    const rec = await slot(pending ? 'Active journey' : 'Autosave')
    if (rec?.clock?.speed === speed && !!rec.clock.pending === pending) return
    await page.waitForTimeout(100)
  }
  throw Error('Timed out waiting for a durable ' + speed + '× checkpoint, pending = ' + pending)
}
const visibility = (hidden, elapsed = 0) =>
  page.evaluate(
    ([hidden, elapsed]) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
      if (elapsed) {
        const saved = Date.now.bind(Date)
        Date.now = () => saved() + elapsed
      }
      document.dispatchEvent(new Event('visibilitychange'))
    },
    [hidden, elapsed],
  )
try {
  await page.addInitScript(() => {
    localStorage.setItem(
      'genesis-settings',
      JSON.stringify({
        aa: false,
        mode: 'Custom',
        resolution: 0.5,
        range: 0.64,
        shadows: false,
        grass: 0.27,
        vegetation: 0.43,
      }),
    )
  })
  await page.route('**/test-seed.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html></html>' }),
  )
  await page.goto(url + 'test-seed.html')
  await page.evaluate(
    (s) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('genesis-worlds', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('worlds', { keyPath: 'key' })
        req.onsuccess = () => {
          const db = req.result,
            tx = db.transaction('worlds', 'readwrite')
          tx.objectStore('worlds').put({ key: 'Autosave', state: s, date: Date.now() })
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
    legacy,
  )
  await page.goto(url)
  await show('enter')
  const key = 'Original Autosave · v' + legacy.version + ' · ' + legacy.seed + ' · ' + legacy.tick
  assert.deepEqual((await slot(key)).state, legacy)
  await click('load')
  const item = page.locator('[data-do^="slot:"]').filter({ hasText: 'Original Autosave' })
  const index = (await item.getAttribute('data-do')).split(':')[1]
  const dl = page.waitForEvent('download')
  await click('original:' + index)
  assert.deepEqual(JSON.parse(readFileSync(await (await dl).path(), 'utf8')), legacy)
  await click('close')
  await click('enter')
  await show('pause')
  await click('pause')
  await waitClock(0)
  const start = (await slot('Autosave')).state
  assert.equal(start.version, 6)
  assert(start.tick >= legacy.tick)
  assert.equal(start.age.stats.wars, legacy.age?.stats.wars ?? 0)
  console.log('v' + legacy.version + ' backup export equal, migrated at', legacy.tick, 'now', start.tick)
  const second = await context.newPage()
  await second.goto(url)
  await second.locator('#stage').filter({ hasText: 'another Genesis tab' }).waitFor({ timeout: 60000 })
  await second.close()
  console.log('Second tab blocked')
  await visibility(true)
  await visibility(false, 60000)
  await page.waitForTimeout(350)
  await page.reload()
  await click('enter')
  await show('pause')
  assert.equal((await button('speed').textContent()).trim(), '0×')
  assert.equal((await slot('Autosave')).state.tick, start.tick)
  console.log('Paused world survived hide and reload')
  await click('pause')
  await waitClock(1)
  await visibility(true)
  await page.waitForTimeout(330)
  const hidden = await slot('Autosave')
  await visibility(false, 3000)
  await page.locator('aside').filter({ hasText: 'While you were away' }).waitFor()
  const resumed = await slot('Autosave')
  assert(resumed.state.tick >= hidden.state.tick + 30)
  await visibility(false)
  await page.waitForTimeout(290)
  assert.equal((await slot('Autosave')).state.tick, resumed.state.tick)
  console.log('Synthetic visibility round trip once', hidden.state.tick, resumed.state.tick)
  await click('close')
  await click('pause')
  await waitClock(0)
  if (!process.argv.includes('--short')) {
    await click('speed')
    await click('leapMenu')
    await click('span:1000')
    // Sample real worker frames to keep even a fast machine interruptible.
    await page.locator('#film').check()
    await click('leap')
    console.log('Waiting for checkpoint')
    await waitClock(0, true)
    const request = (await slot('Active journey')).clock.pending
    assert(request)
    const deadline = Date.now() + 65000
    while ((await slot('Active journey'))?.state.tick === request.before.tick && Date.now() < deadline)
      await page.waitForTimeout(500)
    assert((await slot('Active journey')).state.tick > request.before.tick)
    console.log('Checkpoint advanced', request.before.tick, request.target)
    await page.reload()
    assert((await slot('Active journey'))?.clock.pending)
    await click('enter')
    console.log('Restored home')
    await page.waitForTimeout(500)
    console.log((await page.locator('body').innerText()).slice(0, 270))
    await page
      .locator('#stage button')
      .filter({ hasText: 'Cancel advancement' })
      .waitFor({ timeout: 22000 })
    const cursor = await slot('Active journey')
    assert.equal(cursor.clock.pending.target, request.target)
    assert.equal(cursor.clock.pending.before.tick, request.before.tick)
    assert.equal((await slot('Before jump')).state.tick, request.before.tick)
    await page.locator('#stage button').evaluate((el) => el.click())
    await waitClock(0)
    await page.waitForSelector('#loading', { state: 'hidden' })
    assert.equal(await slot('Active journey'), undefined)
    console.log('Pending jump restored on reload and cancelled')
  }
  await click('speed')
  await click('leapMenu')
  await click('span:1')
  if (process.argv.includes('--film')) {
    await page.locator('#film').check()
    await page.screenshot({ path: 'qa/v5/frames/jump.jpg' })
  }
  await click('leap')
  if (process.argv.includes('--film')) {
    await page.locator('#loading.film progress').waitFor()
    await page.waitForTimeout(2700)
    await page.screenshot({ path: 'qa/v5/frames/lapse.jpg' })
  }
  await page.locator('aside').filter({ hasText: 'Jump through time' }).waitFor()
  await page.waitForSelector('#loading', { state: 'hidden' })
  const before = await slot('Before jump'),
    after = await slot('Autosave')
  assert.equal(after.state.tick - before.state.tick, 21600)
  assert.deepEqual((await slot(key)).state, legacy)
  console.log('Completed one-year worker jump', before.state.tick, after.state.tick)
  if (process.argv.includes('--film')) {
    await click('difference')
    await show('compareTown:1')
    await page.screenshot({ path: 'qa/v5/frames/difference.jpg' })
    await click('previous')
    await click('compareView')
    await show('returnLive')
    await page.screenshot({ path: 'qa/v5/frames/compare.jpg' })
    await click('returnLive')
    assert.equal((await slot('Autosave')).state.tick, after.state.tick)
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(0, 650)),
  )
  throw e
} finally {
  await browser.close()
  server?.httpServer.close()
}
