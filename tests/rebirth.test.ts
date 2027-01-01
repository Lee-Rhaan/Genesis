import { it, expect } from 'vitest'
import { World } from '../src/sim/world'
import { classic } from '../src/world/planet'
import { costs } from '../src/sim/society'
import { expedition, validSatellite } from '../src/sim/lunar'
import { scenes } from '../src/presentation/activity'
import { power } from '../src/sim/powers'
import { catchFish, evolve } from '../src/sim/biosphere'
import { Random } from '../src/world/math'
import { validate } from '../src/storage'
import { indexWorld } from '../src/ui/finder'
import { inspector } from '../src/ui/inspector'
import { related } from '../src/ui/lab'
import { Lens } from '../src/view/camera'
import { readAgent } from '../src/sim/minds'
import { satellite } from '../src/sim/lunar'
import { initialiseLedger } from '../src/sim/continuity'

import { anchor } from '../src/sim/passage'
import { journey } from '../src/sim/deep'

const source = new World(7421, undefined, undefined, { ...classic, groups: 2, wildlife: 0 })

it('pays for a lunar lander and waits for the physical trip and a powered receiver', () => {
  const s = structuredClone(source.s),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  g.pressure = 0
  g.route = []
  g.adults = 180
  g.plots = (['Library', 'Launchpad'] as const).map((kind) => ({
    kind,
    x: g.x,
    z: g.z,
    visits: 0,
    crop: 0,
    work: costs[kind][3],
  }))
  p.adopted = ['Telemetry', 'Computing']
  Object.assign(g.stock, { tools: 2, stone: 18, food: 1000 })
  Object.assign(p, { orbit: 2, ore: 5, power: 18000, treasury: 108 })
  expedition(s, 1)
  const site = s.age.universe.site!
  expect(site.journeys).toHaveLength(0)
  p.treasury = 110
  expedition(s, 1)
  expect(p.ore + g.stock.stone + g.stock.tools).toBe(0)
  expect(p.treasury).toBe(30)
  const [m] = site.journeys
  s.tick = 300
  p.power = 0
  expedition(s, 1)
  expect(m.work).toBe(0)
  p.power = 18000
  expedition(s, 1)
  expect(p.treasury).toBe(6)
  expect(scenes(s).some((a) => a.key.startsWith('lunar:'))).toBe(true)
  s.tick += 1439
  expedition(s, 0.1)
  expect(m.arrival).toBeUndefined()
  p.power = 0
  s.tick++
  expedition(s, 0.1)
  expect(m.report).toBeUndefined()
  expect(m.samples).toBe(2)
  p.power = 16000
  const mentors = p.mentors
  expedition(s, 0.1)
  expedition(s, 0.1)
  expect(p.mentors).toBe(mentors + 1)
  expect(site.reserve).toBe(satellite(s.seed).reserve - 2)
  expect(validSatellite(site, s)).toBe(true)
  site.reserve++
  expect(validSatellite(site, s)).toBe(false)
})
it('protects a live reef, changes recovery and bars commercial harvesting until reopened', () => {
  const a = structuredClone(source.s),
    b = structuredClone(a)
  const ray = a.age.lines.find((l) => l.family === 4)!
  power(a, 'reserve', ray.id)
  expect(a.interventions).toBe(1)
  expect(catchFish(a, ray.zone, 5)).toBe(0)
  evolve(a, new Random(1), 0.8)
  evolve(b, new Random(1), 0.8)
  expect(ray.reef!).toBeGreaterThan(b.age.lines.find((l) => l.id === ray.id)!.reef!)
  power(a, 'reserve', ray.id)
  expect(catchFish(a, ray.zone, 5)).toBe(5)
})
it('keeps the inspector and documentary on real individuals without mutating the chosen history', () => {
  const w = new World(source.s.seed, structuredClone(source.s))
  for (let i = 0; i < 720; i++) w.step()
  const s = w.s,
    prior = JSON.stringify(s)
  const c = Object.values(s.age.polities)
    .flatMap((p) => p.people)
    .find((c) => readAgent(c, s.tick))!
  const agent = readAgent(c, s.tick)!
  expect(indexWorld(s).some((r) => r.key === 'person:' + c.id && r.title === c.name)).toBe(true)
  expect(inspector('person', s, c.home, c.id)).toContain(c.mind!.goal)
  const l = new Lens(w.h.map)
  l.frameCitizen(s, c.id, agent)
  l.update(s, 0.1, 0, false, true)
  expect(l.anchor.x).toEqual(agent.x)
  l.stop()
  l.director = true
  l.interest = 'People'
  l.update(s, 0.2, 22)
  expect(l.caption).toBeTruthy()
  l.update(s, 0.2, 42)
  expect(l.citizen || l.watched).toBeTruthy()
  expect(JSON.stringify(s)).toBe(prior)
  expect(related(s, source.s)).toBe(true)
  expect(related(s, { ...source.s, seed: 415 })).toBe(false)
})
it('imports a version 4 settlement without rewriting its only copy or inventing earlier entries', () => {
  const raw = JSON.parse(JSON.stringify(source.s))
  raw.version = 4
  for (const p of Object.values(raw.age.polities) as { ledger?: unknown }[]) delete p.ledger
  const before = JSON.stringify(raw)
  const s = validate(raw)
  expect(JSON.stringify(raw)).toBe(before)
  const g = s.civic.societies[0],
    p = s.age.polities[g.id]
  expect(s.version).toBe(5)
  expect(p.ledger?.entries).toEqual([])
  expect(s.events[0].category).toBe('rules')
  initialiseLedger(s, g)
  p.ledger!.peak = -1
  expect(() => validate(s)).toThrow()
})
it('keeps absolute jump cursors on reload while fencing fresh relative jumps', () => {
  const s = source.s
  const job = { ...journey(s, 21600000, 'Jump through time', 'war'), visual: true }
  const later = { ...s, tick: s.tick + 28080 }
  expect(anchor(later, job, true)).toEqual(job)
  expect(anchor(later, job, false)).toEqual({
    ...job,
    target: later.tick + 21600000,
    before: { ...job.before, tick: later.tick },
  })
  const away = journey(s, 40000, 'While you were away')
  expect(anchor(later, away, false)).toEqual(away)
})

it('frames shelf grazers below the water and above real ground at three reef sites', async () => {
  const { dawn } = await import('../src/world/planet')
  const w = new World(7421, undefined, undefined, dawn)
  const lens = new Lens(w.h.map)
  const sites = w.s.age.lines.filter((line) => line.family === 4)
  expect(sites).toHaveLength(3)
  for (const line of sites) {
    lens.habitat(line)
    lens.update(w.s, 0.1, 0, false, true)
    const { x, y, z } = lens.camera.position
    expect(lens.center.y).toBeCloseTo(w.h.map.height(line.x, line.z) + 0.94)
    expect(y).toBeLessThan(0)
    expect(y).toBeGreaterThan(w.h.map.height(x, z))
  }
})
