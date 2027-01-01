import { expect, it } from 'vitest'
import { experiment, validExperiment } from '../src/sim/experiments'
import { costs, type Structure } from '../src/sim/society'
import { World } from '../src/sim/world'
import { classic } from '../src/world/planet'

const fixture = new World(7421, undefined, undefined, { ...classic, wildlife: 0, groups: 1 }).s
function industry(kind: Structure = 'Factory') {
  const s = structuredClone(fixture),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  g.crafts = ['Toolmaking']
  g.plots = [{ kind, x: g.x, z: g.z, crop: 0, work: costs[kind][3], visits: 0 }]
  g.tasks = [1, 4, 3, 2]
  p.power = 5000
  p.adopted = ['Steam']
  p.people.forEach((c) => {
    c.skill = 1
  })
  g.stock.tools = 0
  const run = () => {
    s.tick += 21600
    experiment(s, g, p, 1)
  }
  return { s, g, p, run }
}
it('requires expertise, spare materials, a plant, labour, power and a useful product', () => {
  const { g, p, run } = industry()
  p.ore = 59.99
  run()
  p.ore = 60
  p.power = 3999
  run()
  p.power = 5000
  p.adopted = []
  run()
  p.adopted = ['Steam']
  g.plots[0].work = 1
  run()
  g.plots[0].work = costs.Factory[3]
  g.tasks[1] = 0
  run()
  g.tasks[1] = 4
  g.stock.tools = 8
  run()
  expect(p.experiment).toBeUndefined()
  expect(p.ore).toBe(60)
})
it('converts actual ore into tools, repeats a proven process, and resumes after reload', () => {
  const { s, g, p, run } = industry()
  const streams = [s.rng, s.civic.rng, s.age.rng]
  p.ore = 60
  run()
  const design = p.experiment!.designs[0]
  expect(design.name).toBe('Rolled steel cutters')
  expect(design.output).toBeGreaterThan(0)
  expect(g.stock.tools).toBe(design.output)
  expect(p.ore).toBe(59)
  expect(s.events[0].text).toContain(design.name)
  expect(p.ledger!.entries[0].title).toContain(design.name)
  run()
  expect(design.batches).toBe(1)
  p.ore = 60
  const copy = JSON.parse(JSON.stringify(s)),
    other = copy.age.polities[g.id]
  copy.tick += 21600
  experiment(copy, copy.civic.societies[0], other, 1)
  run()
  expect(design.batches).toBe(2)
  expect(p.experiment?.trials).toBe(1)
  expect(g.stock.tools).toBe(design.output)
  expect(other.experiment).toEqual(p.experiment)
  expect(validExperiment(other.experiment)).toBe(true)
  other.experiment.designs[0].output = Infinity
  expect(validExperiment(other.experiment)).toBe(false)
  expect(streams).toEqual([s.rng, s.civic.rng, s.age.rng])
})
it('uses different materials for a building site and a working field as demand changes', () => {
  const { g, p, run } = industry()
  g.stock.tools = 7
  g.stock.fibre = 64
  const lot = { kind: 'Field' as const, x: g.x + 8, z: g.z, crop: 0, work: 2, visits: 0 }
  g.plots.push(lot)
  run()
  expect(p.experiment!.designs[0].purpose).toBe('Scaffolding')
  expect(g.stock.fibre).toBe(63)
  expect(lot.work).toBeGreaterThan(2)
  lot.work = costs.Field[3]
  g.crafts.push('Irrigation')
  g.stock.stone = 80
  g.water = 0.5
  run()
  expect(p.experiment!.designs[1].purpose).toBe('Irrigation')
  expect(lot.crop).toBeGreaterThan(0)
  expect(g.stock.stone).toBe(79)
})
it('a failed trial costs materials and yields no usable design', () => {
  let failed = 0
  for (let seed = 1; seed <= 12; seed++) {
    const { s, g, p, run } = industry('Workshop')
    s.seed = seed
    p.people.forEach((c) => {
      c.skill = 0.2
    })
    g.stock.stone = 80
    run()
    expect(g.stock.stone).toBe(79)
    const x = p.experiment!
    expect(validExperiment(x)).toBe(true)
    if (x.last.quality < x.last.target) {
      failed++
      expect(x.designs).toHaveLength(0)
      expect(g.stock.tools).toBe(0)
      expect(x.last.outcome).toBe('Below specification')
    }
  }
  expect(failed).toBeGreaterThan(0)
  expect(failed).toBeLessThan(12)
})
