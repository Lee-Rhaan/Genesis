// Controlled starting condition only. A single named resident knows Flight.
// Observe the unmodified worker selecting a destination, acting and depositing.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const out = 'qa/v5/jobs/'
mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5197, strictPort: true, hmr: false },
})
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  await server.listen()
  const page = await browser.newPage({
    viewport: { width: 960, height: 440 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(300000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.goto('http://127.0.0.1:5197/Genesis/scripts/rig.html')
  await page.waitForFunction(() => !!window.framePacket)
  const report = await page.evaluate(async () => {
    const { World } = await import('/Genesis/src/sim/world.ts')
    const { dawn } = await import('/Genesis/src/world/planet.ts')
    const { Receiver } = await import('/Genesis/src/sim/updates.ts')
    const { bestow } = await import('/Genesis/src/sim/ascension.ts')
    const { locate } = await import('/Genesis/src/sim/miracles.ts')
    const w = new World(7421, undefined, undefined, dawn)
    const person = w.s.age.polities[1].people[0]
    bestow(person, 'Flight')
    w.s.age.realm.magic = true
    const id = person.id
    window.jobFrames = {}
    return new Promise((resolve, reject) => {
      const worker = new Worker('/Genesis/src/sim/worker.ts', { type: 'module' })
      const rx = new Receiver()
      const record = []
      let job = null
      function finish(error) {
        clearTimeout(t)
        worker.terminate()
        if (error) reject(Error(error))
        else resolve(record)
      }
      const t = setTimeout(() => finish('Worker failed to finish the assignment'), 180000)
      worker.onerror = (e) => finish(e.message)
      worker.onmessage = ({ data }) => {
        const state = rx.merge(data).state
        const c = state.age.polities[1].people.find((c) => c.id === id)
        const m = c.mind,
          f = c.gift
        const op = m?.ops[m?.step]
        const pos = locate(state, c)
        let phase
        if (f?.active?.landing && f.body?.lift > 5) {
          job ??= { ...f.active.landing, site: m.site }
          phase = 'fly'
        } else if (job && m?.site === job.site && op === 'collect') phase = 'collect'
        else if (job && op === 'return' && m.cargo > 0 && state.tick - m.since > 30) phase = 'carry'
        else if (job && m.delivered > 0 && op === 'travel') phase = 'next'
        if (phase && !window.jobFrames[phase]) {
          window.jobFrames[phase] = structuredClone(state)
          record.push({
            phase,
            tick: state.tick,
            id,
            name: c.name,
            job: m.job,
            op,
            site: m.site,
            flightTo: job,
            x: pos.x,
            z: pos.z,
            lift: pos.lift ?? 0,
            reason: f.last,
            location: m.location,
            cargo: m.cargo,
            delivered: m.delivered,
            milestones: state.age.realm.discoveries.filter((q) => q.subject === id).map((q) => q.text),
          })
        }
        if (phase === 'next' || state.tick >= 960) return finish()
        worker.postMessage({ ack: true })
      }
      worker.postMessage({ seed: w.s.seed, load: w.s, speed: 4 })
    })
  })
  console.log(report)
  writeFileSync(out + 'flight.json', JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(
    report.map((q) => q.phase),
    ['fly', 'collect', 'carry', 'next'],
  )
  const [air, field, cargo, next] = report
  assert.ok(air.milestones.includes('Chose Flight') && air.lift > 0)
  assert.ok(Math.hypot(field.x - air.flightTo.x, field.z - air.flightTo.z) < 0.1)
  assert.equal(field.lift, 0)
  assert.equal(field.cargo, 0)
  assert.ok(cargo.cargo > 0)
  assert.equal(next.delivered, cargo.cargo)
  assert.equal(next.cargo, 0)
  for (const row of report) {
    const m = await page.evaluate((r) => window.framePacket(window.jobFrames[r.phase], r.id), row)
    assert.equal(m.tick, row.tick)
    assert.ok(m.triangles > 0)
    writeFileSync(out + 'job-' + row.phase + '.jpg', Buffer.from(m.data.split(',')[1], 'base64'))
  }
  assert.deepEqual(errors, [])
  console.log('Worker chose flight, collected, deposited and departed again')
} finally {
  await browser.close()
  await server.close()
}
