// Local diagnostic. First run node --import tsx scripts/household.ts and
// node --import tsx scripts/myth.ts. Pass a subset by name or use "sequence"
// for forty successive samples of the real Winged Courier preset.
// Optional engage and duel use qa/two/engage.json from scripts/ages.ts.
// Example: node scripts/rigcheck.mjs parenting encounter engage duel

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const dir = 'qa/v5/rig/'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const page = await browser.newPage({
  viewport: { width: 960, height: 440 },
  hasTouch: true,
  isMobile: true,
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const server = await createServer({
  server: { host: '127.0.0.1', port: 5195, strictPort: true, hmr: false },
})
try {
  await server.listen()
  await page.goto('http://127.0.0.1:5195/Genesis/scripts/rig.html')
  await page.waitForFunction(() => window.capture !== undefined, undefined, { timeout: 300000 })
  const list = process.argv.slice(2)
  if (!list.length)
    list.push(
      'flight',
      'giant',
      'marriage',
      'parenting',
      'funeral',
      'burial',
      'spirit',
      'rising',
      'undead',
      'myth-7421-Statue',
      'myth-7421-Sculpting',
      'myth-7421-Build',
      'myth-7421-Study',
      'myth-7421-Ritual',
    )
  for (const key of list) {
    if (!/^[\w-]+$/.test(key)) throw Error('Unknown subject')
    const frames =
      key === 'wedding' || key === 'treatment'
        ? 4
        : key === 'duel'
          ? 30
          : ['sequence', 'procession', 'eclipse'].includes(key)
            ? 40
            : 1
    const preset = { flight: 11, sequence: 11, giant: 3, encounter: 19 }[key]
    const battle = key === 'engage' || key === 'duel'
    const saved = key === 'procession' ? 'funeral' : key === 'eclipse' ? 'spirit' : key
    const path = battle ? 'qa/two/engage.json' : 'qa/v5/' + saved + '.json'
    const state = preset ?? JSON.parse(readFileSync(path, 'utf8'))
    const household =
      key === 'wedding'
        ? Object.values(state.age.polities).find(
            (p) => p.kin?.ceremony?.activity === 'Wedding gathering',
          ).id
        : !preset && !battle && !key.startsWith('myth-')
          ? JSON.parse(readFileSync('qa/v5/household.json', 'utf8'))[saved]?.group
          : 0
    await page.evaluate((s) => window.start(s), state)
    for (let i = 0; i < frames; i++) {
      const { data, ...metrics } = await page.evaluate(
        ([k, n, i]) => window.capture(k, n, i),
        [key, household, i],
      )
      const name = frames > 1 ? key + i : key
      if (errors.length) throw Error(errors.join('\n'))
      if (!metrics.triangles || !data.startsWith('data:image/jpeg;base64,'))
        throw Error('No rendering at ' + name + JSON.stringify(metrics) + data.slice(0, 32))
      writeFileSync(dir + name + '.jpg', Buffer.from(data.split(',')[1], 'base64'))
      console.log(name, metrics)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
