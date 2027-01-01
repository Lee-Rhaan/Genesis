// Development only. Read the real saves produced by scripts/ages.ts and history.ts.
// Use a fresh qa/two directory for every run. The optional originals are Phase 2 saves.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
const dir = 'qa/v3/after/'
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
p.setDefaultTimeout(180000)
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
await p.addInitScript(() =>
  localStorage.setItem(
    'genesis-settings',
    JSON.stringify({
      aa: false,
      shadows: false,
      range: 0.74,
      vegetation: 0.83,
      resolution: 0.9,
      grass: 0.62,
      mode: 'Custom',
    }),
  ),
)
const server = await createServer({ server: { host: '127.0.0.1', port: 5176, hmr: false } })
try {
  await server.listen()
  await p.goto('http://127.0.0.1:5176/Genesis/')
  await p.waitForFunction(() => window.qa)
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
          await qa.start(s.seed, s)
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
  if (!process.env.EXTRAS) await shot('home')
  await p.evaluate(async () => {
    await qa.action('enter')
    await qa.action('pause')
  })
  await p.waitForTimeout(300)
  if (process.env.PASSAGES) {
    await load('s7421-1001', true)
    await panel('archive', 'archive')
    await p.evaluate(async () => {
      const item = document.querySelector('button[data-do^="replay:"]')
      if (!item) throw Error('No recorded front')
      await qa.action(item.dataset.do)
      qa.play()
    })
    await p.locator('[data-do=returnLive]').waitFor()
    await shot('replay')
    await p.evaluate(async () => {
      await qa.action('returnLive')
      qa.freeze()
    })
    await load('launch')
    await p.evaluate(() => {
      const a = run.scenes(qa.s).find((x) => x.kind === 'Launch')
      look(a, 17, 15, 0.75, 2.8, 2.6)
    })
    await shot('pad')
    await load('engage', true)
    await p.evaluate(async () => {
      const a = run.scenes(qa.s).find((x) => x.kind === 'Conflict')
      await qa.action('trail:' + a.key)
      qa.draw(15)
    })
    await shot('watch')
    await p.evaluate(async () => {
      await qa.action('release')
    })
    await load('s52-100')
    // Controlled rail scenario. Reuse an occupied house lot in a community that has
    // already adopted rail. The neighbouring terminus and corridor are autonomous.
    await p.evaluate(async () => {
      const { dispatch } = await import('/Genesis/src/sim/economy.ts')
      const s = qa.s,
        from = group(3),
        to = group(6),
        link = s.civic.links.find((l) => l.a === 3 && l.b === 6)
      if (!link || link.sea || ![3, 6].every((id) => s.age.polities[id].adopted.includes('Rail')))
        throw Error('Need paired rail practices')
      const site = from.plots.find((b) => b.kind === 'House')
      Object.assign(site, { kind: 'Station', work: 530 })
      if (!dispatch(s, from, to, 'food', 4, link.path) || !s.civic.cargo.at(-1).rail)
        throw Error('Train dispatch refused')
      window.load = qa.s.civic.cargo.at(-1)
      load.index = 13
    })
    for (let k = 0; k < 3; k++) {
      await p.evaluate((k) => {
        const a = run.shipment(load, qa.s.tick + k * 16)
        qa.s.tick += k * 16
        look(a, 10, 15, 0.65, a.yaw - 1.25)
      }, k)
      await shot('rail' + k)
    }
    await load('air52')
    for (let k = 0; k < 4; k++) {
      await p.evaluate((k) => {
        const load = qa.s.civic.cargo.find((c) => c.air)
        if (k === 3) load.index = Math.max(0, load.path.length - 8)
        qa.s.tick += k === 3 ? 20 : k ? 17 : 0
        const a = run.shipment(load, qa.s.tick)
        look(a, 15, 16, k === 0 || k === 3 ? 1.04 : 0.56, a.yaw - 1.43, a.lift)
      }, k)
      await shot('flight' + k)
    }
  } else if (!process.env.EXTRAS) {
    for (const [k, f, id, d] of [
      ['camp', 't720', 3, 21],
      ['farm', 't12600', 3, 36],
      ['battle', 'war7421', 1, 36],
      ['city', 'pre', 1, 64],
    ]) {
      const original = 'qa/v3/original/' + f + '.json'
      const file = existsSync(original)
        ? original
        : k === 'city'
          ? 'qa/v3/pre.json'
          : k === 'battle'
            ? 'qa/two/war7421.json'
            : 'qa/' + f + '.json'
      if (!existsSync(file)) continue
      await load(file)
      await focus(k, id, d)
      if (k === 'city') {
        await p.evaluate(() => qa.draw(21))
        await shot('night')
        await panel('profile', 'society:1')
      }
    }
    for (const y of [1, 5, 13, 50, 100, 1 + 7500000 / 21600, 500, 1000, 1001, 10000]) {
      await load('s7421-' + y)
      const key = Number.isInteger(y) ? 'year' + y : '100kh'
      await focus(key, 1, 69, 15, 0.68, -0.32)
      await focus('east-' + key, 4, 69, 15, 0.68, -0.32)
      if (y === 1001) {
        await focus('lights', 1, 77, 22, 0.66, -0.32)
        await panel('council', 'society:1')
        await panel('science', 'science:1')
        await panel('atlas', 'Layers')
        await panel('powers', 'Intervene')
        await panel('time', 'leapMenu')
      }
    }
  }
  if (!process.env.SERIES && !process.env.PASSAGES) {
    await load('s7421-5')
    await focus('ancient', 1, 39)
    await load('s7421-13')
    await focus('timber', 3, 31)
    await p.evaluate(() => {
      qa.view.lens.globe(group())
      qa.draw(16)
    })
    await shot('orbit')
    await p.evaluate(async () => {
      await qa.action('dive')
      qa.draw(12)
    })
    await shot('underwater')
    await load('temple')
    await p.evaluate(() =>
      look(
        group().plots.find((x) => x.kind === 'Temple'),
        15,
        14,
        0.52,
      ),
    )
    await shot('temple')
    // Controlled progress sampling. Same site, design and costs, only work varies.
    for (const stage of [0, 1, 2, 3, 4, 5, 6, 7]) {
      await p.evaluate((i) => {
        const b = group().plots.find((x) => x.kind === 'Temple')
        b.work = (550 * i) / 7 + 0.001
        qa.draw(14)
      }, stage)
      await shot('build-' + stage)
    }
    for (const [file, kind, name, d, frame] of [
      ['cart', 'Freight', 'Cart', 9, 0],
      ['ship', 'Freight', 'Ship', 13, 0],
      ['engage', 'Conflict', '', 14, 0],
      ['launch', 'Launch', '', 21, 0],
      ['air52', 'Freight', 'Aircraft', 24, 0],
    ]) {
      await load(file)
      if (name === 'Cart' || name === 'Ship')
        await p.evaluate((name) => {
          const c = qa.s.civic.cargo.find((c) => run.shipment(c, qa.s.tick).mode === name)
          c.index = Math.floor(c.path.length * 0.46)
        }, name)
      if (kind === 'Conflict') await panel('live', 'live')
      for (let k = 0; k < 3; k++) {
        await p.evaluate(
          ([kind, name, d, k]) => {
            qa.open('')
            if (k) qa.s.tick += kind === 'Launch' ? 77 : kind === 'Conflict' ? 4 : 16
            qa.view.motion += 0.37
            const a = run.scenes(qa.s).find((x) => x.kind === kind && x.title.startsWith(name))
            if (!a) throw Error('Missing ' + kind + name)
            look(a, d, 15, 0.42, -0.79, a.lift)
          },
          [kind, name, d, k + frame],
        )
        await shot(file + k)
      }
    }
    await load('s52-100')
    await focus('industry', 3, 48)
    await load('s7421-5')
    await p.evaluate(() => {
      look(group(), 38)
      window.door = qa.view.towns.routes(group()).doors[0]
    })
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => {
        qa.view.motion += 0.37
        look(door, 6, 15, 0.23, 1.23)
      }, i)
      await shot('people' + i)
    }
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
