// Development only. Read the real saves produced by scripts/ages.ts and history.ts.
// Use a fresh qa/two directory for every run. The optional originals are Phase 2 saves.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
const dir = 'qa/v5/frames/'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const p = await browser.newPage({
  viewport: { width: 960, height: 440 },
  hasTouch: true,
  isMobile: true,
})
p.setDefaultTimeout(300000)
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    console.error(m.text())
    errors.push(m.text().slice(0, 120))
  }
})
await p.addInitScript(
  (shadows) =>
    localStorage.setItem(
      'genesis-settings',
      JSON.stringify({
        aa: false,
        shadows,
        shadowSize: 1024,
        range: 0.74,
        vegetation: 0.83,
        resolution: 0.9,
        grass: 0.62,
        mode: 'Custom',
      }),
    ),
  !!process.env.SHADOWS,
)
const server = await createServer({ server: { host: '127.0.0.1', port: 5193, hmr: false } })
try {
  await server.listen()
  await p.goto('http://127.0.0.1:5193/Genesis/')
  await p.waitForFunction(() => window.qa || document.querySelector('#stage button'), undefined, {
    timeout: 450000,
  })
  if (!(await p.evaluate(() => !!window.qa))) throw Error(await p.locator('#stage').innerText())
  const shot = async (k) => {
    if (errors.length) throw Error(errors.join('\n'))
    await p.screenshot({ path: dir + k + '.jpg', quality: 92, animations: 'disabled' })
    console.log(
      k,
      await p.evaluate(() => [
        qa.s.tick,
        qa.view.towns.people,
        qa.view.towns.buildings,
        qa.view.towns.unreachable,
      ]),
    )
  }
  await p.evaluate(async () => {
    qa.freeze()
    window.run = await import('/Genesis/src/presentation/activity.ts')
    window.io = await import('/Genesis/src/storage.ts')
    window.look = (b, d, h = 15, tilt = 0.58, yaw = -0.41, elev = 0) => {
      const l = qa.view.lens
      l.stop()
      l.focus(b, d, tilt, yaw)
      l.elevation = elev
      qa.draw(h)
    }
    window.group = (id = 1) => qa.s.civic.societies.find((g) => g.id === id)
  })
  const load = async (file, syncWorker = false) => {
    if (!file.startsWith('qa/')) file = 'qa/two/' + file + '.json'
    const s = JSON.parse(readFileSync(file))
    await p.evaluate(
      async ({ s, syncWorker }) => {
        qa.open('')
        if (qa.s.seed !== s.seed || syncWorker) {
          await qa.start(s.seed, io.validate(s))
          qa.freeze()
        }
        Object.assign(qa.s, s.version < 6 ? io.validate(s) : s)
        qa.view.lens.stop()
        qa.view.layer = 0
        qa.view.motion = 8
        qa.view.actors.forEach((a) => a.dispose(qa.view.scene))
        qa.view.actors.clear()
        qa.view.lastBatch = -1
      },
      { s, syncWorker },
    )
  }
  const focus = async (k, id, d, light = 15, tilt = 0.58, yaw = -0.41) => {
    await p.evaluate((args) => look(group(args[0]), ...args.slice(1)), [id, d, light, tilt, yaw])
    await shot(k)
  }
  const panel = async (k, action) => {
    await p.evaluate(async (a) => {
      qa.open('')
      await qa.action(a)
      qa.draw(15)
    }, action)
    await shot(k)
  }
  await shot('home')
  await p.evaluate(async () => {
    await qa.action('enter')
    await qa.action('pause')
    await qa.action('hide')
    qa.open('')
  })
  // The separate rig script captures households and close studies.
  await p.evaluate(async () => {
    await qa.action('hide')
    qa.open('')
  })
  await load(process.env.MYTH_STATE ?? 'qa/v5/myth-7421-Prayer.json')
  const academy = await p.evaluate(() => qa.s.age.realm.myth.schools[0])
  if (academy) {
    await p.evaluate((x) => look(x, 14, 14, 0.32, -0.56), academy)
    await shot('academy')
  }
  for (const tab of ['orders', 'faiths', 'studies', 'prayers', 'monuments'])
    await panel(tab, 'myth:' + tab + ':0')
  await load('qa/v5/spirit.json')
  await panel('grave', 'family:5:grave')
  for (const y of [5, 13, 50, 1001]) {
    await load('s7421-' + y)
    await focus('progress' + y, 1, 69, 15, 0.68, -0.32)
  }
  await focus('skyline', 1, 103, 16, 0.48, 0.27)
  await focus('lights', 1, 106, 21, 0.47, 0.27)
  await panel('reef', 'habitat:13')
  await load('s7421-1001')
  await panel('ledger', 'legacy:1')
  await panel('society', 'society:1')
  for (const [file, kind] of [
    ['engage', 'Conflict'],
    ['ship', 'Freight'],
    ['air7421', 'Freight'],
    ['rail', 'Freight'],
    ['surveyor', 'Launch'],
    ['temple', 'Construction'],
  ]) {
    if (!existsSync('qa/two/' + file + '.json')) continue
    await load(file)
    const result = await p.evaluate(
      ([file, kind]) => {
        const list = run.scenes(qa.s)
        const a =
          list.find(
            (a) =>
              a.kind === kind &&
              a.title.includes(
                {
                  ship: 'Ship',
                  air7421: 'Aircraft',
                  rail: 'Train',
                  temple: 'Temple',
                  surveyor: 'lander',
                }[file] ?? '',
              ),
          ) ?? list.find((a) => a.kind === kind)
        if (!a) return
        look(a, a.distance, 15, kind === 'Launch' ? 0.19 : 0.54, 0.6, a.lift)
        return a.title + ' / ' + a.detail
      },
      [file, kind],
    )
    if (result) {
      console.log(file, result)
      await shot(file)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
