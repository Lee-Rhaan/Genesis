import { expect, it } from 'vitest'
import { compare } from '../scripts/learning'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { compose, initialMind } from '../src/sim/decisions'
import { readAgent, think, validMind } from '../src/sim/minds'
import { deliver, dispatch } from '../src/sim/economy'
import { validate } from '../src/storage'
import { dist, Random } from '../src/world/math'
import { decide, validForage } from '../src/sim/behavior'

const w = new World(7421, undefined, undefined, dawn),
  h = w.h
function forager() {
  const s = structuredClone(w.s),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  p.people = p.people.slice(0, 1)
  const c = p.people[0]
  const shift = () => {
    s.tick += 60
    think(s, h, g, 1 / 360)
  }
  shift()
  return { s, g, c, m: c.mind!, shift }
}

it('A/G | adapting to reversed yields beats the same agents without feedback', () => {
  const [learning, baseline] = compare(w, 6)
  for (const [i, phase] of learning.phases.entries()) {
    expect(phase.late).toBeGreaterThan(0.72)
    expect(phase.productiveShare).toBeGreaterThan(baseline.phases[i].productiveShare + 0.15)
    expect(phase.foodPerAgent).toBeGreaterThan(baseline.phases[i].foodPerAgent)
  }
  expect(learning.phases[1].late).toBeGreaterThan(learning.phases[1].early)
})
it('B | an obstructed gathering site invalidates a route and leaves a failure memory', () => {
  const { m, c, s, shift } = forager(),
    site = m.site
  expect(m.job).toBe('Gather')
  expect(dist(readAgent(c, s.tick)!, readAgent(c, s.tick + 30)!)).toBeGreaterThan(0.1)
  h.obstacles.add(site)
  try {
    const interrupted = readAgent(c, s.tick + 60)!
    shift()
    expect(dist(interrupted, readAgent(c, s.tick)!)).toBeLessThan(0.05)
    expect(m.ops[0]).toBe('return')
    expect(m.replans).toBe(1)
    expect(m.reason).toContain('Route blocked')
    expect(m.site).not.toBe(site)
    expect(m.job).toBe('Gather')
    expect(m.beliefs[0]).toMatchObject({ failures: 1, estimate: 0 })
    expect(m.cargo).toBe(0)
  } finally {
    h.obstacles.delete(site)
  }
})
it('C | a trusted delivery transmits picking skill, a dormant link or isolation does not', () => {
  const s = structuredClone(w.s),
    groups = s.civic.societies.slice(0, 3)
  const [mentor, pupil, isolated] = groups.map((g) => {
    const pol = s.age.polities[g.id]
    pol.people = pol.people.slice(0, 1)
    return pol.people[0]
  })
  const [a, b] = groups
  mentor.mind = initialMind(a, mentor.id, s.seed, 0)
  mentor.mind.technique = true
  const link = {
    a: a.id,
    b: b.id,
    since: 0,
    trust: 0.76,
    trades: 0,
    path: [
      { x: a.x, z: a.z },
      { x: b.x, z: b.z },
    ],
  }
  s.civic.links.push(link)
  const visit = () => {
    s.tick += 300
    for (const g of groups) think(s, h, g, 5 / 360)
  }
  visit()
  a.stock.wood = 4
  expect(dispatch(s, a, b, 'wood', 1, link.path)).toBe(true)
  visit()
  expect(pupil.mind!.technique).toBe(false)
  deliver(s, 3)
  expect(link.trades).toBe(1)
  visit()
  expect(pupil.mind!.technique).toBe(true)
  expect(pupil.mind!.mentor).toBe(mentor.id)
  expect(mentor.mind.lessons).toBe(1)
  expect(isolated.mind!.technique).toBe(false)
})
it('stores only the resources carried back, including after a mid-route save', () => {
  const { s, g, c, m, shift } = forager(),
    k = m.site,
    food = s.food[k],
    prior = g.stock.food,
    produced = g.produced
  for (let i = 0; i < 10 && !m.cargo; i++) shift()
  const amount = m.cargo
  expect(amount).toBeGreaterThan(0)
  expect(amount).toBeCloseTo((food - s.food[k]) * 5)
  expect(readAgent(c, s.tick)?.carrying).toBe(true)
  expect(g.stock.food).toBe(prior)
  const restored = validate(JSON.parse(JSON.stringify(s))),
    home = restored.civic.societies[0]
  for (let i = 0; i < 10 && !m.delivered; i++) {
    shift()
    restored.tick += 60
    think(restored, h, home, 1 / 360)
  }
  expect(g.stock.food).toBeCloseTo(prior + amount)
  expect(g.produced).toBeCloseTo(produced + amount)
  expect(home.stock.food).toBe(g.stock.food)
  expect(m).toEqual(restored.age.polities[g.id].people[0].mind)
  expect(validMind(m)).toBe(true)
  expect(validMind({ ...m, cargo: -1 })).toBe(false)
  expect(validMind({ ...m, path: [] })).toBe(false)
  expect(validMind({ ...m, step: m.ops.length })).toBe(false)
  expect(validMind({ ...m, goal: '<script>' })).toBe(false)
}, 30000)
it('plans use job prerequisites, and stationary workers spread out around camp', () => {
  expect(compose('Build').map((op) => op.id)).toEqual(['prepare', 'travel', 'work', 'return'])
  expect(compose('Gather').map((op) => op.id)).toEqual(['travel', 'collect', 'return', 'deliver'])
  const s = structuredClone(w.s),
    g = s.civic.societies[0]
  s.tick += 60
  think(s, h, g, 1 / 360)
  const people = s.age.polities[g.id].people.map((c) => readAgent(c, s.tick)!)
  for (const [i, c] of people.entries())
    for (const b of people.slice(0, i)) expect(dist(b, c)).toBeGreaterThan(0.9)
})

it('a Ridgehorn remembers a witnessed feeding site until a visit disproves it', () => {
  const s = structuredClone(w.s)
  const [observer, herdMate] = s.animals.filter((v) => v.kind === 'Ridgehorn')
  const site = h.land.find(
    (i) =>
      h.capacity[i] > 0.67 && !h.obstacles.has(i) && [1, 2, 3, 4, 5].every((n) => h.pass.has(i - n)),
  )!
  expect(site).toBeDefined()
  s.food.fill(0)
  s.food[site] = 0.66
  Object.assign(herdMate, h.center(site), { action: 'Graze' })
  Object.assign(observer, h.center(site - 2), {
    action: 'Rest',
    energy: 0.45,
    hunger: 0.1,
    thirst: 0,
    cool: 0,
    ready: 10,
  })
  observer.genes.senses = 1.2
  const r = new Random(9)
  h.rebuild([observer, herdMate])
  try {
    decide(observer, s, h, r)
    expect(observer.forage).toMatchObject({ cell: site, source: herdMate.id })
    expect(validForage(observer.forage!, s.food.length, s.tick)).toBe(true)
    expect(validForage({ ...observer.forage!, seen: s.tick + 1 }, s.food.length, s.tick)).toBe(false)
    // The herd mate has left. The rich site lies beyond the random local scan.
    s.tick += 30
    Object.assign(observer, h.center(site - 5), { action: 'Explore', energy: 0.95, hunger: 0.84 })
    s.food[site] = 0
    h.rebuild([observer])
    const before = new Random(r.state)
    decide(observer, s, h, r)
    expect(observer.action).toBe('Seek food')
    expect(h.key(observer.target)).toBe(site)
    for (let i = 0; i < 32; i++) before.next()
    expect(r.state).toBe(before.state)
    Object.assign(observer, h.center(site))
    h.rebuild([observer])
    decide(observer, s, h, r)
    expect(observer.forage).toBeUndefined()
    expect(observer.action).not.toBe('Seek food')
  } finally {
    h.rebuild(w.s.animals)
  }
})

it('a worker can finish a construction shift and switch to tending a cultivated plot', () => {
  const s = structuredClone(w.s),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  p.people = p.people.slice(0, 1)
  const actor = p.people[0]
  g.stock.food = 80
  g.water = 0.86
  g.tasks = [1, 1, 2, 2]
  g.plots = [{ kind: 'Field', x: g.x, z: g.z, work: 30, crop: 0, visits: 0 }]
  const field = g.plots[0]
  actor.job = 'Builder'
  const shift = () => {
    s.tick += 60
    think(s, h, g, 1 / 360)
  }
  for (let i = 0; i < 30 && !field.visits; i++) shift()
  expect(field.work).toBeGreaterThan(30)
  expect(field.crop).toBe(0)
  expect(actor.mind!.beliefs.some((b) => b.key === 'build-Field' && b.estimate > 0)).toBe(true)
  field.work = 56
  actor.job = 'Farmer'
  for (let i = 0; i < 30 && !field.crop; i++) shift()
  expect(field.crop).toBeGreaterThan(0)
  expect(actor.mind!.memories.some((v) => v.text.includes('Field tending'))).toBe(true)
})
