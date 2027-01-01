// Offline frame capture, 1 actual sim tick per frame. Does not measure FPS.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const server = await createServer({
  server: { host: '127.0.0.1', port: 5191, strictPort: true, hmr: false },
})
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  await server.listen()
  const p = await b.newPage({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })
  p.setDefaultTimeout(180000)
  p.on('pageerror', (e) => console.log(e))
  await p.addInitScript(() =>
    localStorage.setItem(
      'genesis-settings',
      JSON.stringify({
        aa: false,
        mode: 'Custom',
        range: 0.6,
        grass: 0.28,
        resolution: 0.8,
        vegetation: 0.55,
        shadows: false,
      }),
    ),
  )
  await p.goto('http://127.0.0.1:5191/Genesis/')
  await p.waitForFunction(() => !!window.qa)
  await p.evaluate(
    async (s) => {
      qa.freeze()
      await qa.action('enter')
      await qa.action('pause')
      const { World } = await import('/Genesis/src/sim/world.ts')
      window.w = new World(s.seed, s)
      const g = w.s.civic.societies[0]
      const target = qa.view.towns.routes(g).doors[0] ?? g
      qa.view.lens.stop()
      qa.view.lens.focus(target, 9, 0.32, 1.23)
      qa.view.motion = 8
      qa.view.lastBatch = -1
    },
    JSON.parse(readFileSync('qa/two/s7421-5.json')),
  )
  mkdirSync('qa/v3/sequence', { recursive: true })
  for (let i = 0; i < 45; i++) {
    const { jpg, tick, n } = await p.evaluate((i) => {
      w.step()
      const v = qa.view
      v.draw(w.s, qa.q, 0.1, 8 + i / 10, 1, false, undefined, i === 0)
      return {
        jpg: document.querySelector('canvas').toDataURL('image/jpeg', 0.94),
        tick: w.s.tick,
        n: v.towns.people,
      }
    }, i)
    writeFileSync('qa/v3/sequence/' + i + '.jpg', Buffer.from(jpg.split(',')[1], 'base64'))
    if (i % 5 === 0) console.log(i, tick, n)
  }
} finally {
  await b.close()
  await server.close()
}
