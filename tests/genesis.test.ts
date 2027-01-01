import { expect, it, describe } from 'vitest'
import { Island, DEFAULT } from '../src/world/island'
import { Random } from '../src/world/math'
import { World } from '../src/sim/world'
import { genome, traits, seconds } from '../src/sim/model'
import { record } from '../src/sim/history'
import { validate } from '../src/storage'
import { Clock } from '../src/sim/clock'
import { bounds } from '../src/view/camera'
import { summarize } from '../src/benchmark'

const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step()
}
describe('Geography', () => {
  const w = new World(DEFAULT),
    m = w.h.map
  it('reproduces heights, water and habitat for a given seed', () => {
    const other = new Island(DEFAULT)
    expect(m.heights.every((v, i) => v === other.heights[i])).toBe(true)
    expect(new Island(113).heights.some((v, i) => v !== m.heights[i])).toBe(true)
  })
  it('samples bounded finite terrain and descending freshwater', () => {
    expect(m.heights.every((x) => Number.isFinite(x) && x >= -18 && x < 150)).toBe(true)
    expect(m.moisture.every((x) => x >= 0 && x <= 1)).toBe(true)
    expect(m.height(0, 0)).toBe(m.heights[(m.n ** 2 - 1) / 2])
    for (let z = 6; z <= 115; z++) {
      expect(m.water(0, z)).toBeLessThanOrEqual(m.water(0, z - 1))
      expect(m.height(m.river(z), z)).toBeLessThan(m.water(0, z))
    }
  })
  it('has routes with traversable cell centres and reachable banks', () => {
    expect(w.h.water.size).toBeGreaterThan(20)
    for (const i of w.h.land.filter((_, j) => j % 94 === 0)) {
      let k = i,
        n = 0
      if (w.h.route[k] < 0) continue
      while (k !== w.h.route[k]) {
        expect(w.h.pass.has(k)).toBe(true)
        expect(w.h.link(k, w.h.route[k])).toBe(true)
        k = w.h.route[k]
        expect(++n).toBeLessThan(200)
      }
      expect(w.h.water.has(k)).toBe(true)
    }
  })
  it('constrains zoom, focus and tilt', () => {
    expect(bounds(216, 450, -600, 1, -10)).toEqual({ x: 216, z: -216, d: 2.7, tilt: -0.094 })
    expect(bounds(216, 0, 0, 800, 10).d).toBe(540)
  })
})
describe('Biology and time', () => {
  it('pauses, advances fixed ticks, and bounds backlog', () => {
    const clock = new Clock()
    let n = 0
    const step = () => {
      n++
    }
    clock.advance(4, 0, step)
    expect(n).toBe(0)
    clock.advance(0.5, 2, step)
    expect(n).toBe(10)
    clock.advance(400, 20, step)
    expect(n).toBe(22)
  })
  it('inherits bounded genes with seeded mutations', () => {
    const r = new Random(313),
      a = genome(r).genes,
      b = genome(r).genes
    let mutated = 0
    for (let i = 0; i < 250; i++) {
      const child = genome(r, a, b)
      mutated += child.mutations
      for (const k of traits) {
        expect(child.genes[k]).toBeGreaterThanOrEqual(0.67)
        expect(child.genes[k]).toBeLessThanOrEqual(1.33)
        if (!child.mutations) expect(child.genes[k]).toBeGreaterThanOrEqual(Math.min(a[k], b[k]))
      }
    }
    expect(mutated).toBeGreaterThan(0)
  })
  it('uses local food, ages, spends energy, and restores food under rain', () => {
    const w = new World(DEFAULT),
      a = w.s.animals[0],
      k = w.h.key(a)
    const age = a.age,
      food = w.s.food[k],
      energy = a.energy
    a.action = 'Graze'
    a.hunger = 0.7
    a.speed = 5
    w.step()
    expect(a.age).toBeGreaterThan(age)
    expect(w.s.food[k]).toBeLessThan(food)
    expect(a.energy).toBeLessThan(energy)
    w.intervene('Rainfall', a)
    w.s.food[k] = 0
    run(w, 9)
    expect(w.s.food[k]).toBeGreaterThan(0)
    expect(w.s.events.some((e) => e.category === 'intervention' && e.time === 0.1)).toBe(true)
  })
  it('records actual births, inheritance, tracked death and population accounting', () => {
    const w = new World(DEFAULT),
      s = w.s
    const a = s.animals[0]
    a.tracked = true
    a.age = 20
    a.health = 0.001
    run(w, 900)
    expect(seconds(s)).toBe(90)
    expect(s.births).toBeGreaterThan(0)
    expect(s.animals.length).toBe(100 + s.births - s.deaths)
    expect(s.dead.some((d) => d.animal.id === a.id && d.cause === 'Old age')).toBe(true)
    expect(s.events.some((e) => e.ids.includes(a.id) && e.text.includes('died'))).toBe(true)
    const id = s.events.find((e) => e.text === 'First birth')!.ids[0]
    const child = [...s.animals, ...s.dead.map((d) => d.animal)].find((a) => a.id === id)!
    expect(child.parents).toHaveLength(2)
    expect(child.generation).toBe(1)
    expect(s.animals.every((a) => w.h.walk(a.x, a.z))).toBe(true)
  }, 30000)
  it('logs climate, introduction and bounded event retention', () => {
    const w = new World(DEFAULT),
      s = w.s
    w.intervene('Dry period', s.herd)
    expect(s.rain).toBe(0)
    w.intervene('Ridgehorn', s.herd)
    expect(s.animals).toHaveLength(104)
    expect(s.interventions).toBe(2)
    for (let i = 0; i < 400; i++) record(s, 'life', 'Observed', 'Test', i)
    expect(s.events).toHaveLength(256)
    expect(s.events[0].id).toBe(s.serial)
  })
})
it('round trips without diverging, including RNG and resource data', () => {
  const w = new World(113)
  run(w, 133)
  const loaded = validate(JSON.parse(JSON.stringify(w.s)))
  const other = new World(113, loaded)
  run(w, 92)
  run(other, 92)
  expect(other.s).toEqual(w.s)
}, 20000)
it('rejects broken data and unsupported versions', () => {
  const w = new World(DEFAULT)
  expect(() => validate({ version: 2 })).toThrow()
  w.s.animals[1].genes.legs = NaN
  expect(() => validate(w.s)).toThrow()
  w.s.animals[1].genes.legs = 1
  w.s.food[0] = -1
  expect(() => validate(w.s)).toThrow()
})
it('reports frame percentiles and the slowest 1% as a rate', () => {
  const s = summarize([...Array(99).fill(16), 100])
  expect(s.low1FPS).toBe(10)
  expect(s.p99).toBe(16)
  expect(s.worst).toBe(100)
})

it('clamps work under sustained overload and only restores quality after spare windows', async () => {
  const { Auto, defaults } = await import('../src/view/quality')
  const q = { ...defaults },
    control = new Auto()
  for (let i = 0; i < 80; i++) control.frame(40, i * 0.04, q)
  expect(q.resolution).toBeLessThan(defaults.resolution)
  const reduced = q.resolution
  control.frame(10, 7, q)
  expect(q.resolution).toBe(reduced)
  for (let i = 0; i < 1700; i++) control.frame(10, 8 + i * 0.01, q)
  expect(q.resolution).toBe(defaults.resolution)
})
it('keeps the seeded simulation identical when copies advance independently', () => {
  const a = new World(1947),
    b = new World(1947)
  run(a, 40)
  run(b, 40)
  expect(a.s).toEqual(b.s)
  b.intervene('Dry period', b.s.herd)
  expect(a.s.rain).not.toBe(b.s.rain)
}, 20000)
it('records extinction when a population really disappears', () => {
  const w = new World(113)
  for (const a of w.s.animals) if (a.kind === 'Duskfang') w.die(a, 'Test mortality')
  run(w, 150)
  expect(w.s.animals.every((a) => a.kind !== 'Duskfang')).toBe(true)
  expect(w.s.events.find((e) => e.text === 'Duskfang extinct')?.value).toBe(0)
}, 15000)
