import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { YEAR } from '../src/sim/age'
import { block, digest } from '../src/sim/deep'
import { goods, population, complete } from '../src/sim/society'
import { validate } from '../src/storage'
mkdirSync('qa/two', { recursive: true })
for (const seed of process.argv.length > 2
  ? process.argv.slice(2).map(Number)
  : [7421, 113, 1947, 52, 32177]) {
  const now = performance.now()
  const w = new World(seed, undefined, undefined, dawn),
    s = w.s,
    c = s.civic,
    a = s.age
  let war = false,
    temple = false,
    air = false
  for (const year of [1, 5, 13, 50, 100, 500, 1000, ...(seed === 7421 ? [1000001] : [])]) {
    const target = (year - 1) * YEAR
    while (s.tick < target) {
      block(w, target)
      const delta = c.societies.reduce((v, g) => v + population(g) - g.births + g.deaths, 0)
      assert.equal(delta - a.retiredBirths + a.retiredDeaths, c.founders)
      assert.equal(s.animals.length, 100 + s.births - s.deaths)
      const ledger =
        c.societies.reduce(
          (v, g) => v + g.stock.food + g.consumed + g.spoiled - g.produced,
          a.retiredFood,
        ) + c.cargo.reduce((v, t) => v + (t.good === 'food' ? t.amount : 0), 0)
      assert(Math.abs(ledger - 216) < 0.005, 'food imbalance ' + ledger)
      for (const g of c.societies) {
        assert(goods.every((k) => Number.isFinite(g.stock[k]) && g.stock[k] >= -1e-7))
        const p = a.polities[g.id]
        assert(Math.abs(p.generated - p.lost - p.used - p.stored) < 0.1)
      }
      if (
        seed === 7421 &&
        !temple &&
        c.societies[0].plots.some((v) => v.kind === 'Temple' && v.work > 110)
      ) {
        writeFileSync('qa/two/temple.json', JSON.stringify(s))
        temple = true
      }
      if (!air && c.cargo.some((l) => l.air)) {
        writeFileSync('qa/two/air' + seed + '.json', JSON.stringify(s))
        air = true
      }
      if (!war && a.pairs.some((l) => l.war)) {
        writeFileSync('qa/two/war' + seed + '.json', JSON.stringify(s))
        war = true
      }
    }
    assert.equal(s.tick, target)
    const result = {
      seed,
      year,
      ...digest(s),
      lost: c.societies.filter((g) => !population(g)).length + a.archive.length,
      ...a.stats,
      ships: c.societies.filter((g) => a.polities[g.id].fleet).length,
      cities: c.societies.map((g) => [
        g.name,
        population(g),
        g.plots.filter(complete).length,
        a.polities[g.id].adopted.length,
      ]),
      moves: c.migrations,
      abandonments: c.abandoned,
      foodUsed: Math.round(c.societies.reduce((v, g) => v + g.consumed, 0)),
      fish: a.lines.filter((l) => l.family === 0).reduce((v, l) => v + l.count, 0),
      deliveries: c.exchanges,
      contacts: c.contacts,
      food: Math.round(c.societies.reduce((v, g) => v + g.produced, 0)),
      categories: new Set(s.events.map((e) => e.category)).size,
      climateEvents: s.events.filter((e) => e.category === 'climate').length,
      records: s.events.length,
      bytes: JSON.stringify(s).length,
      ms: Math.round(performance.now() - now),
    }
    console.log(JSON.stringify(result))
    if (seed === 7421 || year === 100)
      writeFileSync('qa/two/s' + seed + '-' + year + '.json', JSON.stringify(s))
    if (year >= 1000 || year === 13) validate(JSON.parse(JSON.stringify(s)))
  }
}
