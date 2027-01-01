import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { offWorldBalance } from '../src/sim/outpost'
import { complete, goods, population, stage } from '../src/sim/society'
import { World } from '../src/sim/world'
import { validate } from '../src/storage'
import { dawn } from '../src/world/planet'

mkdirSync('qa', { recursive: true })
const ticks = Number(process.argv[2] || 12600)
for (const seed of [7421, 113, 1947]) {
  const start = performance.now()
  const w = new World(seed, undefined, undefined, dawn),
    s = w.s,
    c = s.civic
  let established = 0,
    previous = 0,
    maxAnimals = 0
  for (let t = 1; t <= ticks; t++) {
    w.step()
    if (t % 60) continue
    for (const e of s.events)
      if (e.id > previous && e.text.endsWith('Permanent settlement')) established++
    previous = s.serial
    assert(s.events.length <= 256 && c.chronicle.length <= 180 && s.dead.length <= 360)
    assert.equal(s.animals.length, 100 + s.births - s.deaths)
    maxAnimals = Math.max(maxAnimals, s.animals.length)
    assert(s.animals.every((a) => w.h.walk(a.x, a.z)))
    assert(s.food.every((v, i) => v >= 0 && v <= w.h.capacity[i] + 1e-6))
    const sum = (f: (g: (typeof c.societies)[number]) => number) =>
      c.societies.reduce((v, g) => v + f(g), 0)
    assert.equal(
      sum(population) + offWorldBalance(s).net - s.age.retiredBirths + s.age.retiredDeaths,
      c.founders + sum((g) => g.births - g.deaths),
    )
    assert(c.societies.every((g) => goods.every((k) => g.stock[k] >= 0 && Number.isFinite(g.stock[k]))))
    const accounted =
      s.age.retiredFood +
      offWorldBalance(s).food +
      sum((g) => g.stock.food + g.consumed + g.spoiled - g.produced) +
      c.cargo.reduce((a, l) => a + (l.good === 'food' ? l.amount : 0), 0)
    assert(Math.abs(accounted - 36 * dawn.groups) < 0.0001, 'food imbalance')
    if (seed === 7421 && [0, 720, 1800, 5400, 12600].includes(t))
      writeFileSync('qa/t' + t + '.json', JSON.stringify(s))
  }
  const ms = performance.now() - start
  validate(JSON.parse(JSON.stringify(s)))
  const total = (key: 'produced' | 'consumed' | 'births' | 'deaths' | 'harvest') =>
    Math.round(c.societies.reduce((a, g) => a + g[key], 0))
  console.log(
    JSON.stringify({
      seed,
      dawn,
      days: ticks / 1800,
      ms: Math.round(ms),
      civicMs: Math.round(w.civicCost),
      animals: s.animals.length,
      maxAnimals,
      initial: c.founders,
      established,
      living: c.societies.filter(population).length,
      lost: c.societies.filter((g) => !population(g)).length,
      people: c.societies.reduce((a, g) => a + population(g), 0),
      born: total('births'),
      died: total('deaths'),
      produced: total('produced'),
      consumed: total('consumed'),
      cultivated: total('harvest'),
      migrations: c.migrations,
      abandoned: c.abandoned,
      contacts: c.contacts,
      deliveries: c.exchanges,
      groups: c.societies.map((g) => [
        g.name,
        stage(g),
        population(g),
        g.plots.filter(complete).length,
        g.crafts.length,
      ]),
    }),
  )
}
