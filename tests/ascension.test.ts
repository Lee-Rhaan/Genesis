import { it, expect } from 'vitest'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { abilities, bestow, gift, hasGift, scaleOfPerson } from '../src/sim/ascension'
import {
  targets,
  advanceRealm,
  intervene,
  profile,
  validProfile,
  control,
  actor,
  cast,
} from '../src/sim/miracles'
import { begin, initial, stories, validScenario, configOf, airborne } from '../src/sim/scenario'
import { cityMap } from '../src/sim/grid'
import { population } from '../src/sim/society'
import { Publisher, Receiver } from '../src/sim/updates'
import { validate } from '../src/storage'
import { dist } from '../src/world/math'
const source = new World(7421, undefined, undefined, dawn)
function world() {
  const s = structuredClone(source.s),
    h = source.h,
    g = s.civic.societies[0],
    p = s.age.polities[g.id],
    c = p.people[1],
    id = c.id
  return { s, h, g, p, c, id }
}
it('profiles apply to the addressed cohort without changing the census, names or ages of other people', () => {
  const { s, h, p, g, c, id } = world(),
    n = population(g),
    before = structuredClone(p.people[0])
  const v = profile(c, 0.6)
  expect(validProfile(v)).toBe(true)
  v.name = 'Sora'
  v.age = 80
  v.values.height = 1.22
  v.powers = ['Immortality', 'Gigantism']
  expect(intervene(s, h, { op: 'edit', id, profile: v, scope: 'clan' })).toMatch('Revised 3')
  expect(c.name).toBe('Sora')
  expect(c.life?.age).toBe(80)
  expect(scaleOfPerson(c)).toBeCloseTo(5.49)
  expect(p.people[0].name).toBe(before.name)
  expect(p.people[0].life?.age).toBe(before.life?.age)
  expect(hasGift(c, 'Invulnerability')).toBe(false)
  expect(hasGift(p.people[0], 'Immortality')).toBe(true)
  expect(intervene(s, h, { op: 'clone', id })).toContain('Profile copied')
  expect(p.people.at(-1)?.id).not.toBe(id)
  expect(population(g)).toBe(n)
  const restored = validate(JSON.parse(JSON.stringify(s)))
  expect(actor(restored, id)?.gift).toEqual(c.gift)
  expect(intervene(s, h, { op: 'death', id })).toMatch('vigil')
  expect(actor(s, id)).toBeUndefined()
  expect(p.kin?.graves[0].id).toBe(id)
}, 30000)
it('validates experiment exports, rejects unsafe edits and profiles with opposing scales', () => {
  for (const i of stories.keys())
    expect(validScenario(JSON.parse(JSON.stringify(initial(i))))).toBe(true)
  const { s, c, id, h } = world(),
    d = profile(c, 0.5)
  d.powers = ['Gigantism', 'Miniaturisation']
  expect(validProfile(d)).toBe(false)
  d.powers = []
  d.values.height = Infinity
  expect(validProfile(d)).toBe(false)
  expect(intervene(s, h, { op: 'edit', id, profile: d })).toContain('Unavailable')
  expect(s.interventions).toBe(0)
  expect(() => configOf({ ...initial(2), wildlife: 1e12 })).toThrow()
  expect(validScenario({ ...initial(1), powers: ['Not an ability' as never] })).toBe(false)
  const forged = structuredClone(s)
  forged.age.polities[c.home].people[0].id = c.id
  expect(() => validate(forged)).toThrow()
  gift(c).powers = ['Immortality', 'Immortality']
  expect(() => validate(s)).toThrow()
}, 30000)
it('a healer intervenes on observed need, then rests and obeys the autonomy switch', () => {
  const { s, c, p, h } = world()
  const neighbour = p.people[0]
  s.age.realm.magic = true
  bestow(c, 'Supernatural healing')
  neighbour.life!.health = 0.42
  advanceRealm(s, h, 1 / 360)
  expect(neighbour.life?.health).toBe(1)
  expect(gift(c).last).toContain(neighbour.name)
  expect(neighbour.memories.join(' ')).toContain(c.name)
  neighbour.life!.health = 0.48
  advanceRealm(s, h, 1 / 360)
  expect(neighbour.life?.health).toBe(0.48)
  gift(c).auto = false
  s.tick = 1000
  advanceRealm(s, h, 1 / 360)
  expect(neighbour.life?.health).toBe(0.48)
}, 30000)
it('possession steers one real resident, sends pose deltas, and returns autonomy', () => {
  const w = new World(7421, structuredClone(source.s))
  const { s, h } = w,
    c = s.age.polities[1].people[1],
    id = c.id
  s.age.realm.magic = true
  const out = new Publisher(w),
    client = new Receiver()
  const read = (force = false) =>
    client.merge(structuredClone({ ...out.pack(force), ms: 0, tps: 0, civicMs: 0, snapshotBytes: 0 }))
      .state
  expect(intervene(s, h, { op: 'possess', id })).toContain(c.name)
  const old = read(),
    first = structuredClone(gift(c).body!)
  control(s, h, c, 0.2, 1, false, true)
  expect(gift(c).body?.lift).toBe(0)
  bestow(c, 'Flight')
  read(true)
  for (let i = 0; i < 16; i++) control(s, h, c, 1, 0, true, true)
  const next = read()
  expect(dist(first, actor(next, id)!.gift!.body!)).toBeGreaterThan(3)
  expect(actor(next, id)!.gift!.body!.lift).toBeGreaterThan(8)
  expect(actor(old, id)!.gift!.body).toEqual(first)
  expect(intervene(s, h, { op: 'release', id })).toBe('Autonomy restored')
  expect(actor(read(true), id)!.gift!.body).toBeUndefined()
  expect(c.memories.join(' ')).toContain('independent life')
}, 30000)
it('a controlled experiment establishes flight with a changing position and recorded observations', () => {
  const d = initial(11)
  const w = new World(d.seed, undefined, undefined, configOf(d))
  begin(w, d)
  const { s } = w
  const c = actor(s, s.age.realm.focus)!,
    f = gift(c)
  expect(s.age.realm.discoveries.some((q) => q.text.includes('Flight'))).toBe(true)
  s.tick = 90
  airborne(w)
  expect(dist(f.body!, f.origin!)).toBeCloseTo(16)
  expect(f.body!.lift).toBeGreaterThan(8)
  expect(validate(structuredClone(s)).age.realm.focus).toBe(c.id)
  s.tick = 180
  airborne(w)
  advanceRealm(s, w.h, 1 / 360)
  expect(f.body).toBeUndefined()
}, 30000)
it('requires ownership and rejects a supernatural action in a silent world', () => {
  const { s, c, h, g } = world()
  for (const k of abilities) expect(cast(s, h, g, c, k, 'Attempt', true)).toBe(false)
  bestow(c, 'Weather manipulation')
  expect(cast(s, h, g, c, 'Weather manipulation', 'Attempt', true)).toBe(false)
  s.age.realm.magic = true
  expect(cast(s, h, g, c, 'Weather manipulation', 'Rain', true)).toBe(true)
  expect(s.rain).toBe(0.97)
  expect(!!s.weatherUntil).toBe(true)
  expect(cast(s, h, g, c, 'Cloning', 'Attempt', true)).toBe(false)
}, 30000)
it('a wild animal cannot cross a new building, but can escape from a plot raised around it', () => {
  const { s, h, g } = world(),
    b = h.center(h.key(g))
  g.plots.push({ ...b, kind: 'Hut', work: 1 } as (typeof g.plots)[number])
  cityMap(h, s)
  expect(h.wildlifeStep({ x: b.x + 6, z: b.z }, b)).toBe(false)
  expect(h.wildlifeStep({ x: b.x + 1, z: b.z }, b)).toBe(false)
  expect(h.wildlifeStep(b, { x: b.x + 1, z: b.z })).toBe(true)
  cityMap(h, source.s)
}, 30000)

it('a working flight ends at the assigned patch and preserves the collection plan', async () => {
  const { think, readAgent } = await import('../src/sim/minds')
  const { s, h, g, p } = world(),
    c = p.people[0]
  p.people = [c]
  s.age.realm.magic = true
  s.tick = 60
  think(s, h, g, 1 / 360)
  const m = c.mind!
  expect(m.job).toBe('Gather')
  const dest = m.path.at(-1)!
  const arrival = m.lengths[m.step]
  expect(arrival).toBeGreaterThan(60)
  bestow(c, 'Flight')
  expect(cast(s, h, g, c, 'Flight', 'Travelling to the food patch')).toBe(true)
  const flight = gift(c).active!
  expect(flight.landing).toEqual(dest)
  expect(flight.end - s.tick).toBeLessThan(arrival)
  const site = m.site
  while (s.tick < flight.end) {
    s.tick += 60
    think(s, h, g, 1 / 360)
  }
  expect(m.site).toBe(site)
  expect(m.ops[m.step]).toBe('collect')
  expect(dist(readAgent(c, s.tick)!, dest)).toBeLessThan(0.1)
  expect(m.cargo).toBe(0)
  expect(gift(c).body).toBeUndefined()
}, 30000)
it('prologue advances actual time and retains contrasting siblings without a political outcome', () => {
  const d = initial(12)
  d.prologue = 1
  const w = new World(d.seed, structuredClone(source.s))
  begin(w, d)
  const { s } = w,
    p = s.age.polities[1],
    brother = actor(s, s.age.realm.focus)!
  expect(s.tick).toBe(21600)
  expect(p.people.filter((c) => c.life?.parents.includes(brother.life!.parents[0]))).toHaveLength(2)
  expect(s.civic.societies.some((g) => g.plots.length > 0)).toBe(true)
  expect(validate(structuredClone(s)).age.realm.experiment).toBe('The Rival Brothers')
}, 60000)

it('keeps a refreshed editor target and finds descendants through archived parents only', () => {
  const { s, p, c } = world()
  const archived = structuredClone(p.people[0])
  archived.id = 90000
  archived.life!.parents = [c.id]
  s.age.past.push(archived)
  p.people[2].life!.parents = [archived.id]
  c.life!.partner = p.people[0].id
  const old = structuredClone(c)
  expect(targets(s, old, 'person')).toEqual([c])
  expect(targets(s, old, 'bloodline').map((q) => q.id)).toEqual([c.id, p.people[2].id])
  expect(targets(s, old, 'family').map((q) => q.id)).toContain(p.people[0].id)
  p.people.splice(1, 1)
  expect(targets(s, old, 'world')).toEqual([])
})

it('historical experiments preserve the census and require real circumstances', () => {
  for (const index of [16, 17, 18, 19]) {
    const scenario = initial(index, 7421)
    const w = new World(scenario.seed, undefined, undefined, configOf(scenario))
    const s = w.s,
      g = s.civic.societies[0],
      p = s.age.polities[g.id],
      seat = p.seat,
      r = s.age.realm
    const before = population(g)
    if (index === 18) scenario.prologue = 0
    begin(w, scenario)
    if (index === 16) {
      expect(p.kin?.graves.find((q) => q.id === seat)?.stage).toBe('Restored')
      expect(actor(s, seat)?.life?.achievements.some((x) => x.includes('Held office'))).toBe(true)
    } else if (index === 17) {
      expect(population(g)).toBe(1)
      expect(g.deaths).toBe(before - 1)
      expect(p.kin?.deaths).toBe(g.deaths)
      expect(hasGift(p.people[0], 'Immortality')).toBe(true)
    } else if (index === 18) {
      expect(r.myth.faiths).toHaveLength(0)
      expect(s.age.past).toHaveLength(0)
    } else {
      expect(r.myth.signs[0].kind).toBe('Neris visitor')
      expect(r.myth.accounts.length).toBeGreaterThan(0)
      expect(r.myth.relics[0].owner).toBe(r.focus)
      expect(s.age.universe.inhabitants).toBeGreaterThan(0)
    }
    validate(JSON.parse(JSON.stringify(s)))
  }
}, 60000)

import { formation } from '../src/presentation/activity'
it('frames opposing lines on open ground when a granary occupies the disputed trail', () => {
  const { g } = world()
  const path = [
    { x: 38, z: 210 },
    { x: 38, z: 206 },
    { x: 38, z: 202 },
  ]
  g.plots = [{ x: 39.3, z: 207.2, kind: 'Granary', work: 1 } as (typeof g.plots)[number]]
  const f = formation(path, 1, 600, false, [g])
  expect(f.center.x).toBeLessThan(38)
  expect(dist(f.center, g.plots[0])).toBeGreaterThan(6)
  expect(dist(f.a, f.b)).toBeCloseTo(1.34)
  expect(f.a.z).toBeGreaterThan(f.b.z)
  expect(formation(path, 1, 120, false, [g]).a.x).toBe(38)
  expect(path[1].x).toBe(38)
})
it('keeps optional watch goals separate from interventions, rejects corrupted records and freezes the first outcome', () => {
  const { s, h, c, id } = world()
  const watch = (kind: number, target = 2) =>
    intervene(s, h, { op: 'objective', id, objective: { kind, target } })
  expect(watch(0)).toContain('immortality')
  expect(watch(1)).toContain('Added')
  expect(s.interventions).toBe(0)
  expect(watch(2, Infinity)).toContain('whole')
  s.age.realm.magic = true
  bestow(c, 'Immortality')
  expect(watch(0, 10)).toContain('Added')
  s.tick = 21600 * 2
  advanceRealm(s, h, 0)
  const [peace, life] = s.age.realm.goals
  expect(peace.ended).toBe(s.tick)
  expect(life.ended).toBeUndefined()
  c.gift!.powers = []
  s.tick++
  advanceRealm(s, h, 0)
  expect(life.failed).toBe(true)
  expect(peace.ended).toBe(s.tick - 1)
  const save = JSON.parse(JSON.stringify(s))
  expect(validate(save).age.realm.goals).toEqual(s.age.realm.goals)
  save.age.realm.goals[0].target = -3
  expect(() => validate(save)).toThrow()
  expect(validScenario({ ...initial(3), target: 1e12 })).toBe(false)
}, 30000)
it('finds connected habitat outside the city for an aggregate generation without moving live actors', () => {
  const { s, h, g } = world()
  const a = s.animals[0]
  g.plots = [{ x: a.x, z: a.z, kind: 'Granary', work: 1 } as (typeof g.plots)[number]]
  cityMap(h, s)
  const safe = h.refuge(a)
  expect(h.urban.has(h.key(a))).toBe(true)
  expect(h.urban.has(h.key(safe))).toBe(false)
  expect(h.walk(safe.x, safe.z)).toBe(true)
  expect(h.refuge(safe)).toBe(safe)
  cityMap(h, source.s)
})

import { readFileSync } from 'node:fs'
it('keeps the possession commands disjoint from time, live-event and benchmark routing', () => {
  const routes = (path: string) =>
    Array.from(readFileSync(path, 'utf8').matchAll(/case '([^']+)'\s*:/g), (m) => m[1])
  const globals = new Set(routes('src/main.ts'))
  const local = routes('src/ui/studio.ts')
  expect(globals.has('run')).toBe(true)
  expect(local).toContain('stride')
  expect(local.filter((x) => globals.has(x))).toEqual([])
})

it('chooses a real flight, takes off from ground level, lands and banks only the food actually brought home', () => {
  const w = new World(7421, structuredClone(source.s))
  const { s } = w,
    c = s.age.polities[1].people[0]
  s.age.realm.magic = true
  bestow(c, 'Flight')
  while (s.tick < 60) w.step()
  const a = c.gift!.active!
  expect(a.landing).toBeDefined()
  expect(c.gift!.body!.lift).toBe(0)
  const halfway = (a.start + a.end) / 2
  while (s.tick < halfway) w.step()
  expect(c.gift!.body!.lift).toBeCloseTo(7.5)
  const restored = new World(s.seed, validate(JSON.parse(JSON.stringify(s))))
  const resident = actor(restored.s, c.id)!
  while (restored.s.tick < a.end) restored.step()
  expect(resident.gift!.body).toBeUndefined()
  expect(resident.mind!.cargo).toBe(0)
  expect(resident.mind!.ops[resident.mind!.step]).toBe('collect')
  while (restored.s.tick < a.end + 60) restored.step()
  const cargo = resident.mind!.cargo
  expect(cargo).toBeGreaterThan(0)
  while (restored.s.tick < 420 && !resident.mind!.delivered) restored.step()
  expect(resident.mind!.delivered).toBe(cargo)
  expect(resident.mind!.cargo).toBe(0)
}, 30000)

it('limits care decisions to nearby patients and connects the actual recipient to the watched event', async () => {
  const { scenes } = await import('../src/presentation/activity')
  const { s, h, c, p, g } = world()
  const [far, , near] = p.people
  s.age.realm.magic = true
  bestow(c, 'Supernatural healing')
  gift(far).body = { x: g.x + 42, z: g.z, yaw: 0, lift: 0, moving: false }
  far.life!.health = 0.2
  advanceRealm(s, h, 1 / 360)
  expect(c.gift!.uses).toBe(0)
  near.life!.health = 0.44
  near.life!.condition = 'Dusk haze'
  advanceRealm(s, h, 1 / 360)
  expect(c.gift!.last).toContain(near.name)
  expect(c.gift!.active?.patient).toEqual(near.id)
  expect(near.life!.health).toEqual(1)
  expect(far.life!.health).toBe(0.2)
  const event = scenes(s).find((a) => a.key.startsWith('gift:' + c.id + ':'))
  expect(event?.detail).toContain(near.name + ' · 44%')
  const saved = JSON.parse(JSON.stringify(s))
  expect(validate(saved).age.polities[g.id].people[1].gift!.active).toEqual(c.gift!.active)
  saved.age.polities[g.id].people[1].gift.active.patient = -1
  expect(() => validate(saved)).toThrow()
}, 30000)
