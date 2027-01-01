import { it, expect } from 'vitest'
import { DEFAULT, Island } from '../src/world/island'
import { coordinates, groundPoint, dawn } from '../src/world/planet'
import { dist, Random } from '../src/world/math'
import { World } from '../src/sim/world'
import { civilStep, dispatch, deliver } from '../src/sim/economy'
import { population, complete, dateAt } from '../src/sim/society'
import { weather } from '../src/sim/regions'
import { construct, viable } from '../src/sim/settlements'
import { validate } from '../src/storage'
import { Publisher, Receiver } from '../src/sim/updates'
const w = new World(DEFAULT, undefined, undefined, dawn),
  h = w.h
const clone = () => structuredClone(w.s)
it('maps the regional grid to the globe and reproduces climate and watershed samples', () => {
  const m = h.map,
    other = new Island(DEFAULT, dawn)
  const zones = new Set()
  for (const l of m.atlas!.continents) {
    const { longitude, latitude } = coordinates(l.x, l.z, m.half)
    expect(dist(groundPoint(longitude, latitude, m.half), l)).toBeLessThan(0.000001)
    zones.add(m.zone(l.x, l.z))
    expect(m.height(l.lake.x, l.lake.z)).toBeLessThan(m.water(l.lake.x, l.lake.z))
    for (let z = l.lake.z; z < l.lake.z + 96; z += 3) {
      const x = l.channel(z)
      expect(l.water(x, z)).toBeGreaterThanOrEqual(l.water(l.channel(z + 1), z + 1))
      expect(m.height(x, z)).toBe(other.height(x, z))
      expect(Math.abs(m.height(x, z) - m.height(x + 0.001, z))).toBeLessThan(0.1)
    }
  }
  expect(zones.size).toBe(3)
  expect(
    new Set(
      h.land.map((i) => {
        const p = h.center(i)
        return m.biome(p.x, p.z)
      }),
    ).size,
  ).toBeGreaterThan(4)
}, 30000)
it('preserves v1 Aurelia without adding societies or changing ecology', () => {
  const old = new World(DEFAULT)
  const raw = JSON.parse(JSON.stringify(old.s))
  raw.version = 1
  delete raw.civic
  delete raw.config
  const saved = validate(raw)
  expect(saved.version).toBe(6)
  expect(saved.events[0].category).toBe('rules')
  old.s.events = saved.events.slice()
  old.s.serial = saved.serial
  expect(saved).toEqual(old.s)
  expect(saved.civic.societies).toHaveLength(0)
  const loaded = new World(DEFAULT, saved)
  for (let i = 0; i < 66; i++) {
    old.step()
    loaded.step()
  }
  expect(loaded.s).toEqual(old.s)
}, 30000)
it('cannot construct without labour and materials, or on a lake', () => {
  const s = clone(),
    g = s.civic.societies[0],
    r = new Random(1)
  construct(s, h, g, r, 40)
  expect(g.plots).toHaveLength(0)
  g.stock.wood = g.stock.fibre = g.stock.stone = 20
  construct(s, h, g, r, 0)
  expect(g.plots).toHaveLength(0)
  construct(s, h, g, r, 1)
  expect(g.stock.wood).toBe(17)
  expect(complete(g.plots[0])).toBe(false)
  expect(viable(h, h.map.lake)).toBe(false)
  construct(s, h, g, r, 21)
  expect(complete(g.plots[0])).toBe(true)
  expect(s.events[0].category).toBe('settlement')
})
it('moves cargo exactly once after a journey and rejects overdrafts', () => {
  const s = clone(),
    [a, b] = s.civic.societies
  expect(dispatch(s, a, b, 'food', 40, [a, b])).toBe(false)
  expect(dispatch(s, a, b, 'food', 7, [a, b])).toBe(true)
  deliver(s)
  expect([a.stock.food, b.stock.food]).toEqual([29, 36])
  deliver(s)
  deliver(s)
  expect([a.stock.food, b.stock.food]).toEqual([29, 43])
})
it('records resource pressure, drought and recovery from the actual reservoirs', () => {
  const dry = clone()
  dry.rain = 0
  for (let i = 0; i < 45; i++) weather(dry, h)
  expect(dry.civic.climates[0].water).toBeLessThan(0.22)
  expect(dry.events.some((e) => e.text.includes('Drought'))).toBe(true)
  dry.rain = 1
  for (let i = 0; i < 45; i++) weather(dry, h)
  expect(dry.civic.climates[0].water).toBeGreaterThan(0.8)
  expect(dry.events.some((e) => e.text.includes('recovering'))).toBe(true)
})
it('exercises the isolated civic clock through planting, contact, pressure and migration', () => {
  const s = clone(),
    c = s.civic
  for (let j = 1; j <= 240; j++) {
    s.tick = 60 * j
    s.rain = j > 141 && j < 205 ? 0 : 0.62
    weather(s, h)
    civilStep(s, h)
    const n = c.societies.reduce((a, g) => a + population(g) - g.births + g.deaths, 0)
    expect(n).toBe(c.founders)
    for (const g of c.societies) {
      expect(g.tasks.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(population(g) + 2)
      expect(g.stock.food).toBeGreaterThanOrEqual(0)
      expect(g.plots.every((p) => viable(h, p))).toBe(true)
      expect(g.plots.every((p, i) => g.plots.slice(i + 1).every((q) => dist(p, q) >= 5.59))).toBe(true)
    }
    // Independent fixture restores the environment between economic passes.
    for (const k of h.pass) s.food[k] = h.capacity[k]
  }
  expect(c.societies.some((g) => g.crafts.includes('Agriculture') && g.harvest > 0)).toBe(true)
  expect(c.contacts).toBeGreaterThan(0)
  expect(c.migrations).toBeGreaterThan(0)
  expect(s.events.some((e) => e.category === 'discovery' && e.groups?.length)).toBe(true)
  expect(dateAt(2160)).toContain('Y2')
}, 30000)
it('reconstructs exact snapshots after sparse frames, mortality and intervention', () => {
  const wi = new World(DEFAULT, clone())
  const pub = new Publisher(wi),
    receiver = new Receiver()
  for (let i = 0; i < 192; i++) {
    if (i === 3) wi.intervene('Rainfall', wi.s.herd)
    if (i === 6) wi.s.animals[0].age = 27
    if (i % 33 === 0 || i === 3 || i === 191) {
      const frame = structuredClone(pub.pack(i === 3))
      if (i === 33) expect(frame.state.samples).toBeUndefined()
      const result = receiver.merge({ ...frame, tps: 0, ms: 0, snapshotBytes: 0, civicMs: 0 })
      expect(result.state).toEqual(wi.s)
    }
    wi.step()
  }
  const restored = new World(DEFAULT, validate(JSON.parse(JSON.stringify(wi.s))))
  for (let i = 0; i < 96; i++) {
    wi.step()
    restored.step()
  }
  expect(restored.s).toEqual(wi.s)
}, 60000)
it('rejects invalid civil records and keeps primordial mode free of progress', () => {
  const s = clone()
  s.civic.societies[0].stock.wood = -4
  expect(() => validate(s)).toThrow()
  const raw = new World(113, undefined, undefined, { ...dawn, groups: 0 })
  for (let i = 0; i < 65; i++) raw.step()
  expect(raw.s.civic.societies).toHaveLength(0)
  expect(raw.s.events.some((e) => e.groups)).toBe(false)
}, 30000)
