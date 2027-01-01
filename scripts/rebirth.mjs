// Development only. Read the real saves produced by scripts/ages.ts and history.ts.
// Use a fresh qa/two directory for every run. The optional originals are Phase 2 saves.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
const dir = 'qa/v4/after/'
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
          await qa.start(s.seed, io.validate(s))
          qa.freeze()
        }
        Object.assign(qa.s, s.version < 5 ? io.validate(s) : s)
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
  if (!process.env.EXTRAS && !process.env.REEF && !process.env.CITY) await shot('home')
  await p.evaluate(async () => {
    await qa.action('enter')
    await qa.action('pause')
  })
  if (process.env.CITY) {
    mkdirSync('qa/v4/growth', { recursive: true })
    await load('s7421-1')
    await p.evaluate(async () => {
      const { World } = await import('/Genesis/src/sim/world.ts')
      window.w = new World(qa.s.seed, structuredClone(qa.s))
      window.timeline = await import('/Genesis/src/sim/deep.ts')
      await qa.action('hide')
      qa.open('')
    })
    // Year boundaries conform to the historical scheduler. Only the camera and
    // exposure are controlled, with no edits to demographics or construction.
    for (let i = 0; i < 30; i++) {
      const [data, tick, plots] = await p.evaluate((i) => {
        const target = i * 21600
        while (w.s.tick < target) timeline.block(w, target)
        Object.assign(qa.s, w.s)
        look(group(1), 94, 15, 0.52, -0.41)
        return [
          document.querySelector('canvas').toDataURL('image/jpeg', 0.94),
          qa.s.tick,
          group(1).plots.length,
        ]
      }, i)
      if (errors.length) throw Error(errors.join(' '))
      console.log('growth', i, tick, plots)
      writeFileSync('qa/v4/growth/' + i + '.jpg', Buffer.from(data.split(',')[1], 'base64'))
    }
    await p.evaluate(async () => {
      await qa.action('hide')
    })
    await load('s7421-1001')
    const key = await p.evaluate(
      () =>
        Object.values(qa.s.age.polities).flatMap((p) =>
          p.ledger.entries
            .filter((e) => e.kind === 'decline' && e.title.includes('damaged'))
            .map((e) => 'cause:' + p.id + ':' + e.id),
        )[0],
    )
    if (key) await panel('decline', key)
  } else if (process.env.REEF) {
    await load('s7421-1001')
    const decline = await p.evaluate(
      () =>
        Object.values(qa.s.age.polities).flatMap((p) =>
          p.ledger.entries
            .filter((e) => e.kind === 'decline' && e.title.includes('damaged'))
            .map((e) => 'cause:' + p.id + ':' + e.id),
        )[0],
    )
    if (decline) await panel('decline', decline)
    for (const id of [13, 14, 15]) {
      await panel(id === 13 ? 'reef' : 'reef' + id, 'habitat:' + id)
      const view = await p.evaluate(() => [qa.view.lens.camera.position.y, qa.view.oceanLife.picks.size])
      console.log('dive', id, view)
      if (view[0] >= 0 || !view[1]) throw Error('Missed submerged habitat')
      if (id === 13) await panel('lineage', 'line:13')
    }
    process.exitCode = 0
  } else {
    await p.waitForTimeout(300)
    await p.evaluate(async () => {
      const { World } = await import('/Genesis/src/sim/world.ts')
      window.m = await import('/Genesis/src/sim/minds.ts')
      window.w = new World(7421, undefined, undefined, qa.s.config)
      window.forward = (n) => {
        for (let j = 0; j < n; j++) w.step()
        Object.assign(qa.s, w.s)
      }
      forward(760)
      qa.view.lens.overview()
      qa.draw(15)
    })
    await shot('orbit')
    await focus('early', 1, 37)
    await panel('agent', 'person:1')
    if (process.env.MOTION) {
      mkdirSync('qa/v4/sequence', { recursive: true })
      await p.evaluate(async () => {
        const c =
          Object.values(w.s.age.polities)
            .flatMap((p) => p.people)
            .find((c) => m.readAgent(c, w.s.tick)?.moving && c.mind.job === 'Build') ??
          w.s.age.polities[1].people[0]
        await qa.action('followPerson:' + c.id)
        window.subject = c
      })
      for (let frame = 0; frame < 45; frame++) {
        const [jpg, id, activity] = await p.evaluate((i) => {
          w.step()
          qa.view.draw(w.s, qa.q, 0.1, 8 + i / 10, 1, false, 15, i === 0)
          return [
            document.querySelector('canvas').toDataURL('image/jpeg', 0.93),
            subject.id,
            subject.mind.activity,
          ]
        }, frame)
        writeFileSync('qa/v4/sequence/' + frame + '.jpg', Buffer.from(jpg.split(',')[1], 'base64'))
        if (frame % 5 === 0) console.log('Captured', frame, id, activity)
      }
      await p.evaluate(() => Object.assign(qa.s, w.s))
    }
    await panel('watch', 'followPerson:2')
    await panel('agent3', 'person:3')
    await panel('council', 'agenda:1')
    await panel('ui', 'society:1')
    await panel('find', 'find')
    await p.locator('#query').fill('farmer')
    await shot('search')
    await p.evaluate(async () => {
      qa.open('')
      forward(3960)
      window.agent = Object.values(qa.s.age.polities)
        .flatMap((p) => p.people)
        .sort((a, b) => (b.mind?.attempts ?? 0) - (a.mind?.attempts ?? 0))[0]
      await qa.action('person:' + agent.id)
      qa.draw(15)
    })
    await shot('plan')
    await panel('learn', 'beliefs:' + (await p.evaluate(() => agent.id)))
    await p.evaluate(async () => {
      qa.open('')
      await qa.action('hide')
    })
    await focus('camp', 1, 40)
    if (process.env.BASELINE) await load(process.env.BASELINE)
    else await load('s7421-1001')

    await focus('newCity', 1, 64)
    await focus('newCity2', 1, 98, 15, 0.44, -0.41)
    await focus('newCity3', 1, 86, 21, 0.49, -0.41)
    await focus('newCity4', 1, 42, 9, 0.22, 1.91)
    if (!process.env.MOTION) {
      await p.evaluate(async () => {
        await qa.action('hide')
        qa.open('')
      })
      await load('s7421-1001')
      for (const y of [5, 13, 50, 1001]) {
        await load('s7421-' + y)
        await focus('progress' + y, 1, 69, 15, 0.68, -0.32)
      }
      await focus('skyline', 1, 103, 16, 0.48, 0.27)
      await focus('lights', 1, 106, 21, 0.47, 0.27)
      await panel('ledger', 'legacy:1')
      const decline = await p.evaluate(
        () =>
          Object.values(qa.s.age.polities).flatMap((p) =>
            p.ledger.entries
              .filter((e) => e.kind === 'decline' && e.title.includes('damaged'))
              .map((e) => 'cause:' + p.id + ':' + e.id),
          )[0],
      )
      if (decline) await panel('decline', decline)
      await panel('prototype', 'prototypes:1')
      await panel('space', 'cosmos')
      await panel('reef', 'habitat:13')
      await panel('lineage', 'line:13')
      await load('s7421-13')
      await p.evaluate(async () => {
        const g = group()
        look(g, 46)
        await qa.action('interest:People')
        qa.draw(15)
      })
      await shot('film')
      await p.evaluate(() => {
        qa.view.lens.nextCut = 0
        qa.draw(15)
      })
      await shot('film2')
      await panel('politics', 'cabinet:1')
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
    }
  }
} finally {
  await browser.close()
  await server.close()
}
