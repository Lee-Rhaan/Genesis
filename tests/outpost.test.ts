import { expect, it } from 'vitest'
import { scenes } from '../src/presentation/activity'
import { YEAR } from '../src/sim/age'
import { digest } from '../src/sim/deep'
import { expedition, validSatellite } from '../src/sim/lunar'
import { crossing, offWorldBalance, waiting } from '../src/sim/outpost'
import { costs, population } from '../src/sim/society'
import { World } from '../src/sim/world'
import { validate } from '../src/storage'
import { spaceSettlements } from '../src/ui/outpost'
import { classic } from '../src/world/planet'

const core = new World(7421, undefined, undefined, { ...classic, groups: 1, wildlife: 0 }).s
function landingSite() {
  const s = structuredClone(core)
  const g = s.civic.societies[0]
  const p = s.age.polities[g.id]
  g.adults = 180
  g.route = []
  g.pressure = 0
  g.plots = (['Library', 'Launchpad', 'Factory'] as const).map((kind, i) => ({
    x: g.x + 7 * i,
    z: g.z,
    kind,
    crop: 0,
    work: costs[kind][3],
    visits: 0,
  }))
  g.stock = { food: 280, wood: 40, stone: 99, fibre: 16, tools: 10 }
  Object.assign(p, {
    treasury: 1000,
    ore: 40,
    power: 18000,
    orbit: 2,
    adopted: ['Telemetry', 'Computing', 'Rocketry'],
  })
  const advance = (ticks: number) => {
    s.tick += ticks
    expedition(s, ticks / YEAR)
  }
  advance(YEAR)
  advance(YEAR)
  advance(crossing)
  const site = s.age.universe.site!
  const m = site.journeys[0]
  expect(m.samples).toBe(2)
  expect(m.report).toBe(s.tick)
  return { s, site, g, m, p, advance }
}
function dispatch() {
  const w = landingSite(),
    { s, m, g, p, advance } = w
  const before = population(g)
  const funds = p.treasury
  g.crafts.push('Agriculture')
  advance(300)
  const b = m.base!
  expect(b.funding).toBe(100)
  advance(YEAR)
  expect(b.work).toBe(1)
  advance(300)
  expect(population(g)).toBe(before - 6)
  expect(b.flight?.crew).toBe(6)
  expect(digest(s).people).toBe(before)
  expect(p.treasury).toBe(funds - 220)
  expect(g.stock.food).toBe(238)
  return { ...w, b, before }
}
it('requires operating sites, expertise and actual launch funds before committing an adult cohort', () => {
  const { s, g, p, m, advance } = landingSite()
  advance(YEAR)
  expect(waiting(s, m)).toContain('cultivation')
  expect(m.base).toBeUndefined()
  g.crafts.push('Agriculture')
  p.treasury = 219
  advance(YEAR)
  expect(waiting(s, m)).toContain('220')
  expect(m.base).toBeUndefined()
  p.treasury = 220
  advance(YEAR)
  expect(m.base?.funding).toBe(100)
  p.power = 0
  advance(YEAR)
  expect(m.base?.work).toBe(0)
  p.power = 18000
  advance(YEAR)
  g.stock.food = 30
  const before = population(g)
  advance(YEAR)
  expect(m.base?.flight).toBeUndefined()
  expect(population(g)).toBe(before)
  expect(waiting(s, m)).toContain('provisions')
})
it('accounts for travellers, sends supplies, establishes a working food system and retains settlement through isolation and reload', {
  timeout: 30000,
}, () => {
  const { s, site, g, p, m, advance, b, before } = dispatch()
  const ids = p.people.map((c) => c.id)
  const mentors = p.mentors
  expect(scenes(s).some((x) => x.key === 'crew:' + g.id + ':' + s.tick)).toBe(true)
  const travelling = validate(JSON.parse(JSON.stringify(s)))
  const snapshot = structuredClone(m.base)
  expedition(s, 1)
  expect(b).toEqual(snapshot)
  advance(crossing - 1)
  expect(b.people).toBe(0)
  expect(offWorldBalance(s).transport).toBe(6)
  advance(1)
  travelling.tick += crossing
  expedition(travelling, crossing / YEAR)
  expect(travelling.age.universe.site?.journeys[0].base).toEqual(b)
  expect(offWorldBalance(travelling)).toEqual(offWorldBalance(s))
  expect(b.people).toBe(6)
  expect(b.modules).toBe(1)
  expect(b.flight?.crew).toBe(2)
  expect(s.age.milestones.some((m) => m.title === 'First lunar settlement')).toBe(true)
  advance(crossing)
  expect(b.modules).toBe(2)
  expect(b.people).toBe(8)
  expect(b.flight?.crew).toBe(0)
  expect(p.mentors).toBe(mentors + 1)
  advance(crossing)
  expect(b.flight).toBeUndefined()
  expect(b.modules).toBe(3)
  expect(b.deliveries).toBe(3)
  expect(spaceSettlements(s)).toContain('Shelter, farm, recycler')
  expect(p.people.map((c) => c.id)).toEqual(ids)
  p.power = 0
  advance(3 * YEAR)
  expect(b.isolated).toBe(3)
  expect(b.selfRule).toBe(s.tick)
  expect(spaceSettlements(s)).toContain('Local council')
  advance(YEAR * 1000)
  expect(b.births).toBeGreaterThan(0)
  expect(b.people).toBeGreaterThan(0)
  expect(offWorldBalance(s).watts).toBe(b.people * 300)
  expect(offWorldBalance(s).food + g.stock.food).toBeCloseTo(280, 6)
  expect(offWorldBalance(s).net + population(g)).toBe(before)
  expect(validSatellite(site, s)).toBe(true)
  const copy = validate(JSON.parse(JSON.stringify(s)))
  expect(offWorldBalance(copy)).toEqual(offWorldBalance(s))
  b.people++
  expect(validSatellite(site, s)).toBe(false)
})
it('does not replenish an isolated shelter for free and records losses without losing emigrant identity in accounting', () => {
  const { s, g, p, b, advance, before } = dispatch()
  p.power = 0
  advance(crossing)
  expect(b.modules).toBe(1)
  expect(b.flight).toBeUndefined()
  advance(20 * YEAR)
  expect(b.people).toBe(0)
  expect(b.deaths).toBe(6)
  expect(b.food).toBe(0)
  expect(b.power).toBe(0)
  expect(offWorldBalance(s).net + population(g)).toBe(before)
  expect(s.events.some((e) => e.text.includes('abandoned'))).toBe(true)
})
