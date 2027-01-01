import { readFileSync, existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('qa/two/after', { recursive: true })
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
const { createServer } = await import('vite')
const server = await createServer({
  cacheDir: 'qa/two/deps',
  server: { host: '127.0.0.1', port: 5175, hmr: false },
})
await server.listen()
await page.goto('http://127.0.0.1:5175/Genesis/')
await page.waitForFunction(() => window.qa)
await page.evaluate(() => qa.freeze())
const capture = async (name, cb, arg) => {
  if (cb) await page.evaluate(cb, arg)
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'qa/two/after/' + name + '.png' })
  console.log(
    name,
    await page.evaluate(() => [qa.view.gpu.info.render.triangles, qa.view.visible, qa.s.tick]),
  )
}
const history = (n) => JSON.parse(readFileSync('qa/two/' + n + '.json'))
const early = (n) => JSON.parse(readFileSync('qa/t' + n + '.json'))
try {
  await capture('home')
  await capture('orbit', async () => {
    await qa.action('enter')
    await qa.action('pause')
    qa.view.lens.globe(qa.s.civic.societies[0])
    qa.draw()
  })
  await capture('continent', () => {
    qa.view.lens.focus(qa.view.map.lake, 310, 0.84, 0.19)
    qa.draw(9)
  })
  await capture('mountains', () => {
    qa.view.lens.focus({ x: -164, z: -160 }, 116, 0.32, -0.36)
    qa.draw(8)
  })
  await capture('coast', () => {
    qa.view.lens.focus({ x: -237, z: -36 }, 86, 0.3, -0.56)
    qa.draw(11)
  })
  await capture('river', () => {
    const l = qa.view.map.atlas.continents[0]
    const z = l.lake.z + 50
    qa.view.lens.focus({ x: l.channel(z), z }, 27, 0.85, -0.32)
    qa.draw(11)
  })
  await capture('wood', () => {
    qa.view.lens.focus({ x: 42, z: 187 }, 17, 0.16, 1.12)
    qa.draw(8.46)
  })
  await capture('grass', () => {
    qa.view.lens.focus({ x: 197, z: -86 }, 15, 0.175, 1.14)
    qa.draw(10.5)
  })
  await capture('founders', () => {
    qa.view.lens.focus(qa.s.civic.societies[0], 17, 0.31, 0.48)
    qa.draw(10)
  })
  await capture('person', () => {
    const person = qa.view.towns.picks.values().next().value
    qa.view.lens.focus(person ?? qa.s.civic.societies[0], 4.1, 0.12, 1.33)
    qa.draw(10)
  })
  await capture('step', () => {
    qa.view.motion += 0.65
    qa.draw(10)
  })
  await capture('sea', async () => {
    await qa.action('dive')
    qa.draw(12)
  })
  await capture('reef', () => {
    qa.view.motion += 1.2
    qa.draw(12)
  })
  await capture('line', () => qa.action('line:1'))
  await page.evaluate(() => qa.open(''))
  for (const [name, n, d] of [
    ['camp', 720, 22],
    ['village', 1800, 28],
    ['farm', 12600, 35],
  ]) {
    await capture(
      name,
      ([s, d]) => {
        Object.assign(qa.s, s)
        qa.view.lens.focus(s.civic.societies[2], d, 0.55, 0.38)
        qa.draw(14)
      },
      [n === 12600 && existsSync('qa/two/converted.json') ? history('converted') : early(n), d],
    )
  }
  await capture(
    'war',
    async (s) => {
      Object.assign(qa.s, s)
      const p = s.age.pairs.find((x) => x.war)
      await qa.action('front:' + p.a + ':' + p.b)
      qa.view.lens.anchor.d = 14
      qa.draw(12)
    },
    history('war7421'),
  )
  await capture('relations', async () => {
    await qa.action('relations')
    document.querySelector('details').open = true
  })
  await capture(
    'temple',
    (s) => {
      qa.open('')
      Object.assign(qa.s, s)
      qa.view.lens.focus(
        s.civic.societies[0].plots.find((x) => x.kind === 'Temple'),
        17,
        0.36,
        0.6,
      )
      qa.draw(9)
    },
    history('temple'),
  )
  await capture(
    'territory',
    async (s) => {
      Object.assign(qa.s, s)
      await qa.action('territory:1')
      qa.draw(13)
    },
    history('s7421-13'),
  )
  await capture('ship', async () => {
    await qa.action('layer:0')
    await qa.action('harbour:1')
    qa.view.lens.anchor.yaw = 1.83
    qa.draw(13)
  })
  await capture(
    'advanced',
    (s) => {
      Object.assign(qa.s, s)
      qa.open('')
      qa.view.lens.focus(s.civic.societies[0], 52, 0.65, -0.28)
      qa.draw(14)
    },
    history('s7421-100'),
  )
  await capture('city-night', () => qa.draw(21))
  await capture('relay', () => {
    qa.view.lens.globe(qa.s.civic.societies[0])
    qa.draw(14)
  })
  await page.evaluate(() => {
    qa.view.lens.focus(qa.s.civic.societies[0], 54, 0.43, 0.38)
    qa.draw(9)
  })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => {
    qa.view.resize(qa.q)
    qa.draw(10)
  })
  for (const key of [
    'Observe',
    'society:1',
    'cabinet:1',
    'science:1',
    'Intervene',
    'favour:1',
    'cosmos',
    'tree',
    'intelligence',
    'History',
    'leapMenu',
    'settings',
  ])
    await capture(
      key.replace(':', '-'),
      (k) => {
        qa.action(k)
        qa.draw(10)
      },
      key,
    )
  await capture('citizen', () => {
    const p = qa.s.age.polities[1].people[0]
    qa.action('person:' + p.id)
  })
  await capture('brush', () => {
    qa.action('Intervene')
    qa.action('brush:9')
    qa.draw(10)
  })
  await capture('scouts', () => {
    qa.action('cabinet:1')
    qa.action('layer:18')
    qa.draw(10)
  })
} finally {
  await b.close()
  await server.close()
}
