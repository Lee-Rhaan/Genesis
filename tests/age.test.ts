import { it, expect } from 'vitest'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { Random } from '../src/world/math'
import { validate } from '../src/storage'
import { YEAR, powerIndex, compact } from '../src/sim/age'
import { council, relation } from '../src/sim/frontiers'
import { block, journey, reached } from '../src/sim/deep'
import { due } from '../src/sim/passage'
import { industry } from '../src/sim/development'
import { power } from '../src/sim/powers'
import { evolve, catchFish } from '../src/sim/biosphere'
import { news, population } from '../src/sim/society'

const fixture = new World(7421, undefined, undefined, dawn).s
function contacts() {
  const s = structuredClone(fixture),
    [a, b] = s.civic.societies
  const l = {
    a: a.id,
    b: b.id,
    since: 0,
    trades: 0,
    path: [
      { x: a.x, z: a.z },
      { x: b.x, z: b.z },
    ],
    trust: 0.48,
  }
  s.civic.links.push(l)
  const p = relation(s, l),
    r = new Random(74)
  return { s, a, b, l, p, r }
}
it('cooperative distant partners with trade can ally and exchange practice without a war', () => {
  const { s, a, b, l, p, r } = contacts()
  a.pressure = b.pressure = 0
  p.trustA = p.trustB = 0.95
  l.trades = 10
  const x = s.age.polities[a.id],
    y = s.age.polities[b.id]
  x.adopted.push('Fishing')
  y.practice = [0]
  council(s, l, r, 0.1)
  expect(p.status).toBe('Alliance')
  expect(y.practice[0]).toBeGreaterThan(0)
  expect(s.age.stats.wars).toBe(0)
})
it('competition and grievances cause armed losses, truce, displacement and finite supply costs', () => {
  const { s, a, b, l, p, r } = contacts()
  const j = journey(s, YEAR, 'test', 'First war')
  a.pressure = b.pressure = 1
  p.trustA = p.trustB = 0.1
  p.grievance = 0.91
  const total = population(a) + population(b),
    food = a.stock.food + b.stock.food
  s.tick = 300
  council(s, l, r, 0.08)
  expect(p.status).toBe('War')
  expect(reached(s, j)).toBe(true)
  s.tick += 300
  council(s, l, r, 0.08)
  expect(p.rounds).toBe(0)
  for (let i = 0; i < 6; i++) {
    s.tick += 300
    council(s, l, r, 0.08)
  }
  expect(p.status).toBe('Truce')
  expect(a.stock.food + b.stock.food).toBeLessThan(food)
  expect(s.age.conflicts[0].losses).toBe(total - population(a) - population(b))
  expect(p.journal.some((x) => x.includes('Embargo'))).toBe(true)
})
it('applies an absolute background target once across resume, partial work, suspension and bad dates', () => {
  const c = { wall: 1000, tick: 600, speed: 5, rate: 5, cap: 1, ask: true }
  expect(due(c, 11000, 600)).toBe(500)
  expect(due(c, 11000, 900)).toBe(200)
  expect(due(c, 11000, 1100)).toBe(0)
  expect(due(c, 11000, 1700)).toBe(0)
  expect(due({ ...c, speed: 0 }, 11000, 600)).toBe(0)
  expect(due({ ...c, rate: 0 }, 11000, 600)).toBe(0)
  expect(due(c, 1000000, 600)).toBe(YEAR)
  for (const n of [NaN, 99, Infinity, 86400000000]) expect(due(c, n, 600)).toBe(0)
})
it('migrates a legacy civic world without inventing history or mutating the source', () => {
  const s = structuredClone(fixture)
  s.tick = 12 * YEAR
  const old = { ...s, version: 2, age: undefined }
  const v = validate(old)
  expect(old.events).toHaveLength(fixture.events.length)
  expect(v.events.slice(1)).toEqual(old.events)
  expect(v.events[0]).toMatchObject({ category: 'rules', time: s.tick / 10 })
  expect(v.age.stats.wars).toBe(0)
  expect(v.age).toEqual(validate(old).age)
  v.age.polities[1].people[0].hair = 99
  expect(() => validate(v)).toThrow()
}, 30000)
it('resumes a historical job exactly across a JSON checkpoint', () => {
  const w = new World(7421, structuredClone(fixture))
  w.s.tick = 123
  const j = journey(w.s, 9240, 'test')
  while (w.s.tick < 3363) block(w, j.target)
  const copy = new World(7421, validate(JSON.parse(JSON.stringify(w.s))))
  for (const engine of [w, copy]) while (!reached(engine.s, j)) block(engine, j.target)
  expect(w.s.tick).toBe(9363)
  expect(w.s.rng).toEqual(copy.s.rng)
  expect(w.s.age).toEqual(copy.s.age)
  expect(w.s.civic).toEqual(copy.s.civic)
  expect(w.s.animals).toEqual(copy.s.animals)
}, 30000)
it('keeps nominal power separate from accumulated energy and gates extraterrestrial contact', () => {
  const { s, a } = contacts(),
    p = s.age.polities[a.id]
  expect(powerIndex(1e16)).toBe(1)
  expect(powerIndex(1e36)).toBe(3)
  expect(powerIndex(0)).toBeNull()
  industry(s, a, p, 2)
  expect(p.orbit).toBe(0)
  expect(s.age.universe.signals).toBe(0)
  a.adults = 280
  a.stock.stone = 90
  a.stock.tools = 2
  a.plots.push({ kind: 'Launchpad', work: 1420, x: a.x, z: a.z, crop: 0, visits: 0 })
  p.adopted.push('Telemetry')
  p.ore = 7
  s.tick = YEAR
  industry(s, a, p, 1)
  expect(p.orbit).toBe(1)
  expect(p.ore).toBe(0)
  expect(s.age.universe.signals).toBe(0)
  power(s, 'signal', 0)
  s.tick += YEAR
  industry(s, a, p, 1)
  expect(s.age.universe.signals).toBe(s.tick)
  s.tick += YEAR * 4
  industry(s, a, p, 4)
  expect(s.age.universe.contact).toBe(s.tick)
  expect(p.lost + p.stored + p.used).toBeCloseTo(p.generated)
})
it('requires thermal divergence and isolation for branching, limits catch to stock', () => {
  const { s, r } = contacts(),
    l = s.age.lines[0]
  l.isolation = 35
  l.heat = 0.99
  l.base = 0.3
  evolve(s, r, 0.01)
  expect(s.age.lines.some((x) => x.parent === l.id)).toBe(true)
  const count = s.age.lines
    .filter((x) => x.zone === l.zone && x.family === 0)
    .reduce((v, y) => v + y.count, 0)
  expect(catchFish(s, l.zone, count + 10)).toBe(count)
  expect(catchFish(s, l.zone, 1)).toBe(0)
})
it('preserves newly attributed news in a saturated feed and recycles dead registry entries', () => {
  const { s, a } = contacts()
  for (let i = 0; i < 430; i++) news(s, a, 'technology', 'Trial ' + i, 'local learning', i)
  expect(s.events).toHaveLength(256)
  expect(s.events[0].value).toBe(429)
  while (s.civic.societies.length < 24) s.civic.societies.push({ ...a, id: s.age.next++ })
  a.children = a.adults = a.elders = 0
  compact(s)
  expect(s.age.archive[0].id).toBe(a.id)
  expect(s.civic.links).toHaveLength(0)
})
it('records aid and mediation but keeps observer bookmarks neutral', () => {
  const { s, a, p } = contacts(),
    stock = a.stock.food
  power(s, 'bookmark', s.age.polities[a.id].people[0].id)
  expect(s.interventions).toBe(0)
  power(s, 'aid', a.id)
  power(s, 'peace', a.id)
  expect(s.interventions).toBe(2)
  expect(p.trustA).toBeGreaterThan(0.48)
  expect(a.stock.food).toBe(stock + 45)
})

it('edits only forage within the brush and persists the thermal intervention', () => {
  const w = new World(7421, structuredClone(fixture))
  const h = w.h,
    a = h.center(h.land[0])
  const far = h.land.find((k) => Math.hypot(a.x - h.center(k).x, a.z - h.center(k).z) > 30)!
  const before = w.s.food[far]
  w.intervene('Strip forage', a, 9)
  expect(w.s.food[h.key(a)]).toBe(0)
  expect(w.s.food[far]).toBe(before)
  w.intervene('Warming', a)
  expect(w.s.age.climateBias).toBe(0.08)
  expect(w.s.interventions).toBe(2)
}, 30000)
