import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('qa/after', { recursive: true })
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
await page.goto('http://127.0.0.1:5173/Genesis/')
await page.waitForFunction(() => window.qa)
await page.evaluate(() => qa.freeze())
const capture = async (name, cb, arg) => {
  if (cb) await page.evaluate(cb, arg)
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'qa/after/' + name + '.png' })
  console.log(
    name,
    await page.evaluate(() => [qa.view.gpu.info.render.triangles, qa.view.visible, qa.s.tick]),
  )
}
const history = (n) => JSON.parse(readFileSync('qa/t' + n + '.json'))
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
    const people = qa.view.scene.children.find(
      (o) =>
        o.isInstancedMesh && o.userData.groups?.length > 3 && o.material.vertexColors && o.count > 3,
    )
    const m = people.instanceMatrix.array
    qa.view.lens.focus({ x: m[12], z: m[14] }, 4.3, 0.15, 1.33)
    qa.draw(10)
  })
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
      [history(n), d],
    )
  }
  await capture('evening', () => {
    qa.view.lens.focus(qa.s.civic.societies[2], 35, 0.35, 0.64)
    qa.draw(17.57)
  })
  await capture('village-night', () => qa.draw(22))
  await capture('territory', () => {
    qa.action('territory:3')
    qa.draw(10)
  })
  await capture('culture', () => {
    qa.action('society:3')
    qa.draw(14)
  })
  await capture('chronicle', () => {
    qa.action('chronicle:3')
  })
  await capture('intelligence', () => qa.action('intelligence'))
  await capture('timeline', () => qa.action('History'))
  await capture('observe', () => qa.action('Observe'))
  await capture('creation', () => qa.action('create'))
  await page.setViewportSize({ width: 844, height: 390 })
  await capture('landscape', () => {
    qa.open('')
    qa.view.resize(qa.q)
    qa.view.lens.focus(qa.s.civic.societies[2], 68, 0.61, 0.43)
    qa.draw(13)
  })
  await capture('compact', () => {
    qa.action('society:3')
    qa.draw(15)
  })
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.evaluate(async () => {
    await qa.action('close')
    const { classic } = await import('/Genesis/src/world/planet.ts')
    await qa.start(7421, undefined, undefined, classic)
    qa.freeze()
  })
  await capture('overview', () => {
    qa.view.lens.overview()
    qa.draw(9)
  })
  await capture('forest', () => {
    qa.view.lens.focus({ x: -18, z: 8 }, 145, 0.255, -0.37)
    qa.draw(9)
  })
  await capture('beach', () => {
    qa.view.lens.focus({ x: 78, z: 110 }, 42, 0.196, 1.13)
    qa.draw(9)
  })
  await capture('horn', () => {
    qa.inspectId(1)
    qa.open('')
    qa.draw(9)
  })
  await capture('fang', () => {
    qa.inspectId(93)
    qa.open('')
    qa.draw(9)
  })
  await capture('sunset', () => {
    qa.view.lens.focus({ x: -22, z: 160 }, 118, 0.098, -1.16)
    qa.draw(17.68)
  })
} finally {
  await b.close()
}
