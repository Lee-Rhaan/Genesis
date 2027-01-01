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

import { capability, phase, renewal, electrified } from '../src/sim/urban'
import { architecture } from '../src/view/fabric'
import { era } from '../src/ui/civil'
import { streets, activity } from '../src/view/paths'
import { shipment, formation } from '../src/presentation/activity'
import { reconstruction, sampleFrame } from '../src/presentation/replay'
import { deliver, dispatch } from '../src/sim/economy'
import { costs, type Plot, type Structure } from '../src/sim/society'
import type { Island } from '../src/world/island'
const plot = (kind: Structure, x = 0, z = 0): Plot => ({
  kind,
  x,
  z,
  crop: 0,
  visits: 0,
  work: costs[kind][3],
  design: 1,
})
it('gates electricity on generation, implementation and delivered power, and charges for rebuilding', () => {
  const { s, a } = contacts(),
    p = s.age.polities[a.id]
  p.power = 22000
  p.orbit = 1
  p.adopted = ['Steam', 'Electricity', 'Computing']
  expect(electrified(s, a)).toBe(false)
  expect(era(s)).toBe('First journeys')
  a.plots = [plot('Hut'), plot('Factory'), plot('Library')]
  expect(capability(s, a)).toBe(6)
  a.plots.push(plot('Dynamo'))
  a.adults = 120
  expect(capability(s, a)).toBe(8)
  expect(era(s)).toBe('Electric societies')
  a.stock.food = 120
  a.water = 0.7
  expect(renewal(s, a, 5)).toBeUndefined()
  Object.assign(a.stock, { wood: 54, stone: 90, fibre: 15 })
  const house = renewal(s, a, 5)!
  expect(house).toMatchObject({ previous: 1, design: 8, renewals: 1, work: 0 })
  expect(a.stock.stone).toBe(63)
  expect(phase(house)).toBe(0)
  expect(era(s)).toBe('Electric societies')
  p.power = 300
  expect(electrified(s, a)).toBe(false)
})
it('changes topology for construction and skyline rather than scaling the same mesh', () => {
  const count = new Set<number>()
  for (let i = 0; i <= 7; i++) {
    const mesh = architecture('House', 8, 1, i, false)
    count.add(mesh.attributes.position.count)
    expect(mesh.attributes.position.array.every(Number.isFinite)).toBe(true)
    mesh.dispose()
  }
  expect(count.size).toBeGreaterThanOrEqual(7)
  const old = architecture('Hut', 1, 0, 7, false),
    modern = architecture('House', 8, 1, 7, false)
  old.computeBoundingBox()
  modern.computeBoundingBox()
  expect(modern.boundingBox!.max.y).toBeGreaterThan(2 * old.boundingBox!.max.y)
  expect(modern.attributes.pane.array.some((n) => n > 0.52)).toBe(true)
})
it('routes active workers to an unfinished lot on connected dry streets', () => {
  const { a } = contacts()
  a.x = a.z = 0
  a.plots = [plot('Camp'), plot('Granary', 7.4), { ...plot('House', 15), work: 21 }]
  a.tasks = [3, 4, 5, 0]
  const map = { height: () => 0, habitable: () => true } as unknown as Island
  const net = streets(map, a)
  expect(net.blocked).toBe(0)
  expect(net.route(1, 2).length).toBeGreaterThan(1)
  const cycle = Array.from(
    { length: 24 * net.route(1, 2).length + 80 },
    (_, i) => activity(a, net, 0, i * 0.25, 'Builder')!,
  )
  expect(cycle.every((k) => k.job === 'Build' && k.target === 2 && Number.isFinite(k.x + k.z))).toBe(
    true,
  )
  expect(cycle.some((k) => k.work) && cycle.some((k) => k.carry) && cycle.some((k) => k.rest)).toBe(true)
})
it('requires two working stations, moves freight on its path, and conserves cargo', () => {
  const { s, a, b } = contacts()
  for (const g of [a, b]) s.age.polities[g.id].adopted.push('Rail')
  a.plots.push(plot('Station'))
  const path = Array.from({ length: 15 }, (_, i) => ({ x: b.x + i - 14, z: b.z }))
  const stock = b.stock.food
  dispatch(s, a, b, 'food', 1, path)
  expect(s.civic.cargo[0].rail).toBe(false)
  deliver(s, 20)
  b.plots.push(plot('Station'))
  dispatch(s, a, b, 'food', 3, path)
  const c = s.civic.cargo[0]
  expect(c.rail).toBe(true)
  expect(shipment(c, 32).x).toBeGreaterThan(path[0].x)
  deliver(s, 2)
  expect(c.index).toBe(10)
  expect(b.stock.food).toBe(stock + 1)
  deliver(s)
  expect(b.stock.food).toBe(stock + 4)
  expect(s.civic.cargo).toHaveLength(0)
})
it('reconstructs recorded geography without rewriting the active world or inventing a legacy route', () => {
  const { s, a, b, l } = contacts()
  const c = { a: a.id, b: b.id, x: a.x, z: a.z, losses: 7, winner: b.id, start: 30, end: 950 }
  s.age.conflicts.push(c)
  expect(reconstruction(s, 0, 0.2)).toBeUndefined()
  Object.assign(c, { road: l.path, front: 1 })
  const before = JSON.stringify(s)
  expect(reconstruction(s, 0, 0.46)?.where.stage).toBe('Engagement')
  expect(reconstruction(s, 0, 0.91)?.where.stage).toBe('Withdrawal')
  expect(formation(l.path, 1, 90).stage).toBe('Muster')
  expect(JSON.stringify(s)).toBe(before)
  expect(sampleFrame(0, 100000, 0)).toBe(0)
  expect(sampleFrame(0, 100000, 100000)).toBe(32)
})
it('migrates a version three state once and preserves the original export', () => {
  const original = structuredClone(fixture)
  Object.assign(original, { version: 3 })
  const next = validate(original)
  expect(next.version).toBe(5)
  expect(original.version).toBe(3)
  expect(next.age.stats).toEqual(original.age.stats)
  expect(next.serial).toBe(original.serial + 1)
  expect(validate(JSON.parse(JSON.stringify(next)))).toEqual(next)
}, 30000)
