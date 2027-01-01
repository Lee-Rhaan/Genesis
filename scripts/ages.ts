import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { YEAR } from '../src/sim/age'
import { block, digest } from '../src/sim/deep'
import { offWorldBalance } from '../src/sim/outpost'
import { complete, goods, population } from '../src/sim/society'
import { capability, electrified, families } from '../src/sim/urban'
import { World } from '../src/sim/world'
import { validate } from '../src/storage'
import { activity, streets } from '../src/view/paths'
import { dist } from '../src/world/math'
import { dawn } from '../src/world/planet'

mkdirSync('qa/two', { recursive: true })
for (const seed of process.argv.length > 2
  ? process.argv.slice(2).map(Number)
  : [7421, 113, 1947, 52, 32177]) {
  const now = performance.now()
  const w = new World(seed, undefined, undefined, dawn),
    s = w.s,
    c = s.civic,
    a = s.age
  const seen = new Set<string>()
  let war = false,
    temple = false,
    air = false
  for (const year of [
    1,
    5,
    13,
    50,
    100,
    1 + 7500000 / YEAR,
    500,
    1000,
    1001,
    10000,
    ...(seed === 7421 ? [1000001] : []),
  ]) {
    const target = (year - 1) * YEAR
    while (s.tick < target) {
      block(w, target)
      const delta = c.societies.reduce((v, g) => v + population(g) - g.births + g.deaths, 0)
      assert.equal(delta - a.retiredBirths + a.retiredDeaths + offWorldBalance(s).net, c.founders)
      assert.equal(s.animals.length, 100 + s.births - s.deaths)
      const ledger =
        c.societies.reduce(
          (v, g) => v + g.stock.food + g.consumed + g.spoiled - g.produced,
          a.retiredFood + offWorldBalance(s).food,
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
      if (seed === 7421) {
        const ship = c.cargo.find((t) => t.sea && !t.air),
          rail = c.cargo.find((t) => t.rail)
        for (const [label, value] of Object.entries({
          ship,
          rail,
          cart: c.cargo.some((t) => t.cart),
          outpost: a.universe.site?.journeys.some((m) => m.base?.people),
          lunarFlight: a.universe.site?.journeys.some((m) => m.base?.flight),
          outpostCouncil: a.universe.site?.journeys.some((m) => m.base?.selfRule),
          surveyor: a.universe.site?.journeys.some((m) => m.launch === s.tick),
          prototype: c.societies.some((g) =>
            a.polities[g.id].experiment?.designs.some((d) => d.batches),
          ),
          launch: c.societies.some((g) => a.polities[g.id].launched === s.tick),
          engage: a.pairs.some((p) => p.war && p.rounds > 0),
        })) {
          if (value && !seen.has(label)) {
            writeFileSync('qa/two/' + label + '.json', JSON.stringify(s))
            seen.add(label)
          }
        }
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
      transit: c.cargo.map((t) =>
        t.air ? 'flight' : t.sea ? 'ship' : t.rail ? 'train' : t.cart ? 'cart' : 'porter',
      ),
      districts: c.societies
        .filter((g) => g.plots.length > 0)
        .map((g) => {
          const net = streets(w.h.map, g),
            homes = g.plots.filter((b) => b.kind === 'House' || b.kind === 'Hut')
          const tasks = Array.from(
            { length: Math.min(24, population(g)) },
            (_, i) => activity(g, net, i, s.tick / 10)?.job ?? 'Blocked',
          )
          const count = (names: string[]) =>
            Object.fromEntries([...new Set(names)].map((k) => [k, names.filter((n) => n === k).length]))
          return {
            id: g.id,
            name: g.name,
            x: g.x,
            z: g.z,
            people: population(g),
            level: families[capability(s, g)],
            grid: electrified(s, g),
            housing: count(homes.map((b) => families[b.design ?? 0])),
            completed: count(g.plots.filter(complete).map((b) => b.kind)),
            active: g.plots.filter((b) => !complete(b)).map((b) => b.kind),
            workers: count(tasks),
            road: Math.round(net.edges.reduce((n, [x, y]) => n + dist(x, y), 0)),
            blocked: net.blocked,
            density: +(
              (g.plots.length * 10000) /
              (Math.PI * Math.max(...g.plots.map((b) => dist(b, g) + 3)) ** 2)
            ).toFixed(2),
          }
        }),
      cities: c.societies.map((g) => [
        g.name,
        population(g),
        g.plots.filter(complete).length,
        a.polities[g.id].adopted.length,
      ]),
      offWorld: offWorldBalance(s),
      lunar: a.universe.site?.journeys.map((m) => [m.origin, m.start, m.launch, m.arrival, m.samples]),
      inventions: c.societies.map((g) =>
        a.polities[g.id].experiment?.designs.map((d) => [d.name, d.batches, Math.round(d.output)]),
      ),
      plans: c.societies.map((g) => a.polities[g.id].people.map((c) => c.mind?.job)),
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
