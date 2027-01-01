import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('qa/v4/after', { recursive: true })
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const url = process.env.GENESIS_URL || 'https://lee-rhaan.github.io/Genesis/'
try {
  const p = await b.newPage({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true })
  p.on('dialog', (d) => d.accept())
  p.setDefaultTimeout(180000)
  const errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push([r.url(), r.status()])
  })
  const workers = []
  p.on('worker', (w) => {
    workers.push(w.url())
    console.log('Worker', w.url())
  })
  await p.addInitScript(() =>
    localStorage.setItem(
      'genesis-settings',
      JSON.stringify({
        aa: false,
        mode: 'Custom',
        range: 0.62,
        resolution: 0.55,
        shadows: false,
        vegetation: 0.53,
        grass: 0.28,
        alerts: 'Off',
      }),
    ),
  )
  const check = (k) => p.locator('[data-do="' + k + '"]').first()
  async function tap(k) {
    await check(k).tap()
    console.log('Tap', k)
  }
  const shot = async (name) => p.screenshot({ path: 'qa/v4/after/' + name + '.jpg', quality: 89 })
  const response = await p.goto(url)
  assert(response.ok())
  console.log(
    'Production HTML',
    response.status(),
    (await response.text()).match(/assets\/index-[^"]+\.js/)?.[0],
  )
  await check('enter').waitFor()
  assert.match(await p.locator('.identity .tag').first().innerText(), /ASCENSION.*V/i)
  assert(await p.evaluate(() => !!document.querySelector('canvas').getContext('webgl2')))
  assert.equal(
    await p.evaluate(() =>
      performance.getEntriesByType('resource').some((x) => /\/(review|rebirth)\//.test(x.name)),
    ),
    false,
  )
  await shot('published')
  await tap('enter')
  await tap('pause')
  await tap('find')
  await p.locator('#query').fill('Maesh')
  await p.locator('#hits [data-do="society:1"]').tap()
  await check('agenda:1').waitFor()
  await tap('close')
  await tap('world')
  await tap('create')
  await p.locator('#seed').fill('113')
  await tap('new')
  await p.waitForSelector('aside', { state: 'hidden' })
  await check('Observe').waitFor()
  await tap('world')
  await p.getByText('113', { exact: true }).waitFor()
  await tap('load')
  const picking = p.waitForEvent('filechooser')
  await tap('import')
  await (await picking).setFiles(process.env.GENESIS_LEGACY || 'qa/v4/original.json')
  await p.waitForSelector('aside', { state: 'hidden' })
  await p.locator('#time').filter({ hasText: '1001' }).waitFor()
  await tap('pause')
  await tap('civs')
  await tap('society:1')
  await check('visit:1').waitFor()
  await shot('published-city')
  console.log('Migrated', (await p.locator('aside').innerText()).slice(0, 170))
  await tap('agenda:1')
  await check('legacy:1').waitFor()
  await tap('legacy:1')
  await shot('published-ledger')
  await tap('previous')
  await tap('previous')
  await tap('settlement:1')
  await tap('previous')
  await tap('close')
  await tap('leapMenu')
  await tap('span:1')
  await tap('leap')
  await p.locator('aside').filter({ hasText: 'Jump through time' }).waitFor()
  await check('compareView').waitFor()
  console.log('Jump reached', await p.locator('#time').innerText())
  assert.match(await p.locator('#time').innerText(), /1002/)
  assert(workers.some((w) => w.includes('/Genesis/assets/jump.worker-')))
  assert(workers.some((w) => w.includes('/Genesis/assets/worker-')))
  await shot('published-jump')
  const gallery = await p.goto(url + 'rebirth/')
  assert(gallery.ok())
  const count = await p.locator('img').count()
  assert(count >= 18)
  await p.evaluate(async () => {
    await Promise.all(
      [...document.images].map((i) => {
        i.loading = 'eager'
        return i.decode()
      }),
    )
  })
  await p.evaluate(async () => {
    const clips = [...document.querySelectorAll('video')]
    if (clips.length !== 2) throw Error('Review clips are missing')
    await Promise.all(
      clips.map(
        (clip) =>
          new Promise((resolve, reject) => {
            clip.onloadedmetadata = () =>
              clip.duration > 3 ? resolve(true) : reject(Error('Short clip'))
            clip.onerror = () => reject(Error('Clip unavailable'))
            clip.load()
          }),
      ),
    )
  })
  await shot('published-review')
  console.log(count, 'gallery frames decoded', errors)
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await b.contexts()[0].pages()[0].locator('body').innerText()).slice(0, 350))
  throw e
} finally {
  await b.close()
}
