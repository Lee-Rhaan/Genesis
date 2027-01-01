import { expect, it } from 'vitest'
import { YEAR } from '../src/sim/age'
import { bestow, gift, hasGift } from '../src/sim/ascension'
import {
  ensureKin,
  killPerson,
  lifeScene,
  live,
  promote,
  triggerReturn,
  validKin,
  validLife,
} from '../src/sim/lives'
import { population } from '../src/sim/society'
import { World } from '../src/sim/world'
import { validate } from '../src/storage'
import { familyPanel } from '../src/ui/family'
import { dist, Random } from '../src/world/math'
import { dawn } from '../src/world/planet'

const baseline = new World(7421, undefined, undefined, dawn)
function household() {
  const { h } = baseline,
    s = structuredClone(baseline.s),
    g = s.civic.societies[0],
    p = s.age.polities[g.id],
    k = ensureKin(s, g),
    r = new Random(22)
  g.water = 0.91
  g.pressure = 0
  g.stock.food = 120
  for (const c of p.people) {
    c.empathy = 1
    c.vision = 0.5
    Object.assign(c.life!, { age: 22, sociability: 1, loyalty: 1 })
  }
  const advance = (ticks = 300) => {
    s.tick += ticks
    live(s, h, g, r, ticks / YEAR)
  }
  return { s, g, p, k, h, advance }
}
function firstBirth() {
  const w = household()
  const { s, p, k, advance, g } = w
  s.age.realm.magic = true
  s.age.realm.inheritance = 1
  p.adopted.push('Ritual')
  for (const c of p.people) bestow(c, 'Super strength')
  for (let i = 0; i < 30 && !k.unions; i++) advance()
  expect(k.unions).toBe(1)
  expect(k.ceremony?.activity).toContain('Wedding')
  expect(lifeScene(s, g).filter((m) => m.kind === 'Partner')).toHaveLength(2)
  const before = population(g)
  g.children++
  g.births++
  advance(600)
  expect(population(g)).toBe(before + 1)
  expect(k.children).toHaveLength(1)
  const child = k.children[0],
    mother = p.people.find((c) => c.id === child.life!.parents[0])!,
    partner = p.people.find((c) => c.id === child.life!.parents[1])!
  return { ...w, child, mother, partner }
}
it('promotes existing adults without creating people or losing names when detail decreases', () => {
  const { s, p, g, advance } = household()
  const before = population(g)
  const n = promote(s, g)!
  expect(n.life!.age).toBeGreaterThanOrEqual(18)
  s.age.detail = 1
  advance()
  expect(population(g)).toBe(before)
  expect(p.people).toContain(n)
  expect(s.age.past).toEqual([])
})
it('mutual adult trust forms a household, both parents pass on traits and the child matures within its cohort', () => {
  const { s, g, p, child, mother, partner, k, advance } = firstBirth()
  expect(mother.life!.partner).toBe(partner.id)
  expect(partner.life!.children).toContain(child.id)
  expect(hasGift(child, 'Super strength')).toBe(true)
  expect(validKin(k)).toBe(true)
  const n = population(g)
  expect(lifeScene(s, g).some((m) => m.id === child.id && m.kind === 'Child')).toBe(true)
  expect(familyPanel(s, child.id, 'tree')).toContain(mother.name)
  advance(9 * YEAR)
  expect(child.life!.education).toBeGreaterThan(0)
  expect(child.life!.partner).toBe(0)
  expect(k.children).toContain(child)
  advance(9 * YEAR)
  expect(child.life!.age).toBe(18)
  expect(p.people).toContain(child)
  expect(k.children).not.toContain(child)
  expect(population(g)).toBe(n)
})
it('records the bereaved and inheritance, preserves a burial through loading, then restores the original identity only once', {
  timeout: 30000,
}, () => {
  const { s, g, h, mother, child, k, partner, p, advance } = firstBirth()
  const realm = s.age.realm
  realm.rarity = 0
  realm.spirits = true
  mother.tracked = true
  mother.wealth = 17
  advance(600)
  const n = population(g),
    deaths = g.deaths,
    births = g.births
  expect(killPerson(s, g, mother, 'Test end of life', h)).toBe(true)
  expect(killPerson(s, g, mother, 'Duplicate', h)).toBe(false)
  expect(child.wealth).toBe(17)
  expect(partner.life!.grief).toBeGreaterThan(0)
  expect(partner.life!.partner).toBe(0)
  expect(g.deaths).toBe(deaths + 1)
  expect(population(g)).toBe(n - 1)
  const d = k.graves[0]
  expect(d.id).toBe(mother.id)
  expect(d.stage).toBe('Vigil')
  expect(d.path.length).toBeGreaterThan(1)
  expect(d.visitors).toContain(partner.id)
  expect(triggerReturn(s, g, d.id, true)).toBe(false)
  advance()
  expect(d.stage).toBe('Procession')
  expect(child.life!.guardian).toBe(partner.id)
  const mark = (dt: number) => lifeScene(s, g, s.tick + dt).find((m) => m.kind === 'Mourner')!
  expect(dist(mark(0), mark(200))).toBeGreaterThan(1)
  advance()
  expect(d.stage).toBe('Burial')
  advance()
  expect(d.stage).toBe('Buried')
  expect(lifeScene(s, g).some((m) => m.kind === 'Spirit')).toBe(true)
  expect(familyPanel(s, mother.id, 'grave')).toContain('Test end of life')
  expect(triggerReturn(s, g, d.id, false)).toBe(false)
  realm.undead = true
  expect(triggerReturn(s, g, d.id, false)).toBe(true)
  expect(d.stage).toBe('Stirring')
  advance()
  expect(d.stage).toBe('Rising')
  advance()
  expect(d.stage).toBe('Returned')
  expect(lifeScene(s, g).some((m) => m.kind === 'Undead')).toBe(true)
  const saved = validate(JSON.parse(JSON.stringify(s)))
  expect(saved.age.polities[g.id].kin!.graves[0]).toEqual(d)
  const branch = saved.civic.societies.find((v) => v.id === g.id)!
  expect(triggerReturn(saved, branch, d.id, true)).toBe(true)
  expect(triggerReturn(s, g, d.id, true)).toBe(true)
  expect(triggerReturn(s, g, d.id, true)).toBe(false)
  expect(p.people.filter((c) => c.id === mother.id)).toEqual([mother])
  expect(g.births).toBe(births + 1)
  expect(g.deaths).toBe(deaths + 1)
  expect(population(g)).toBe(n)
  expect(k.restored).toBe(1)
  expect(s.age.past).not.toContain(mother)
  expect(d.returnee).toBeUndefined()
  advance(300)
  saved.tick += 300
  live(saved, h, branch, new Random(22), 300 / YEAR)
  expect(saved.age.polities[g.id]).toEqual(p)
  expect(branch).toEqual(g)
  expect(
    validate(JSON.parse(JSON.stringify(s))).age.polities[g.id].people.some((c) => c.id === mother.id),
  ).toBe(true)
})
it('healing rates react to recovery, medicine and the need for care and leave a memory', () => {
  const trial = (recovery: number) => {
    const { p, advance } = household()
    const c = p.people[0]
    c.life!.condition = 'Dusk haze'
    gift(c).health = 0.39
    gift(c).recovery = recovery
    p.adopted.push('Medicine')
    advance(YEAR)
    return c
  }
  const a = trial(0.25),
    b = trial(4)
  expect(a.life!.health).toBeLessThan(b.life!.health)
  expect(b.life!.condition).toBe('Well')
  expect(b.memories.join(' ')).toContain('Recovered')
})
it('retains an immortal through an epoch and honours ordinary ageing, invulnerability and archived records', () => {
  const { s, g, p, k, advance } = household()
  const [a, b] = p.people
  a.tracked = true
  bestow(a, 'Immortality')
  bestow(b, 'Invulnerability')
  expect(killPerson(s, g, b, 'Injury')).toBe(false)
  advance(YEAR * 1000)
  expect(a.life!.age).toBe(1022)
  expect(p.people).toContain(a)
  expect(s.age.past).toContain(b)
  expect(b.life!.cause).toBe('End of lifespan')
  expect(k.graves.find((d) => d.id === b.id)?.sampled).toBe(true)
  expect(validLife(a.life!)).toBe(true)
  expect(validLife({ ...a.life!, age: Infinity })).toBe(false)
  expect(validKin({ ...k, children: [a] })).toBe(false)
})
