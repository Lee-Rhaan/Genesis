// Manual historical integrity gate. Keep multi-century comparisons outside CI.
import assert from 'node:assert/strict'
import { YEAR } from '../src/sim/age'
import { Clock } from '../src/sim/clock'
import { ledger, validLedger } from '../src/sim/continuity'
import { block, digest } from '../src/sim/deep'
import { rules } from '../src/sim/model'
import { offWorldBalance } from '../src/sim/outpost'
import { due } from '../src/sim/passage'
import { complete, goods, population } from '../src/sim/society'
import { World } from '../src/sim/world'
import { validate } from '../src/storage'
import { dawn } from '../src/world/planet'

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [7421, 113, 1947]
for (const seed of seeds) {
  const begin = performance.now()
  const w = new World(seed, undefined, undefined, dawn)
  for (let i = 0; i < 123; i++) w.step()
  const start = validate(JSON.parse(JSON.stringify(w.s)))
  const restore = () => new World(seed, structuredClone(start))
  const fast = restore(),
    pending = restore()
  const clock = new Clock()
  for (let i = 0; i < 600; i++) w.step()
  for (let i = 0; i < 60; i++)
    clock.advance(
      rules.dt,
      10,
      () => fast.step(),
      () => 0,
    )
  assert.deepEqual(JSON.parse(JSON.stringify(fast.s)), JSON.parse(JSON.stringify(w.s)))
  const c = { tick: start.tick, wall: 100, speed: 10, cap: 1000, rate: 10, ask: false }
  const advance = (engine: World, target: number) => {
    while (engine.s.tick < target) block(engine, target)
    assert.equal(engine.s.tick, target)
  }
  const restoreAt = 100 + (100 * YEAR * 100) / c.rate
  const target = start.tick + due(c, restoreAt, start.tick)
  assert.equal(target, start.tick + 100 * YEAR)
  const direct = restore()
  // Observe the first 100 years without making any intermediate jump requests.
  // The remaining 900 years use the same request horizon.
  const final = start.tick + 1000 * YEAR
  const identities = new Set(start.civic.societies.map((g) => g.id))
  const maxes = new Map<number, number>()
  let dropped = 0,
    audited = 0
  while (direct.s.tick < final) {
    const s = direct.s
    const prior = s.civic.societies.map((g) => {
      const l = ledger(s, g),
        p = s.age.polities[g.id]
      return {
        id: g.id,
        tech: [...p.adopted],
        craft: [...g.crafts],
        plots: g.plots.filter(complete).length,
        serial: l.serial,
        current: l.current,
      }
    })
    block(direct, final)
    for (const old of prior) {
      const g = s.civic.societies.find((g) => g.id === old.id)
      if (!g) {
        assert(s.age.archive.some((a) => a.id === old.id))
        continue
      }
      const p = s.age.polities[g.id],
        l = ledger(s, g)
      assert(old.tech.every((k) => p.adopted.includes(k)))
      assert(old.craft.every((k) => g.crafts.includes(k)))
      assert(l.peak >= (maxes.get(old.id) ?? 0))
      maxes.set(old.id, l.peak)
      if (l.current < old.current || g.plots.filter(complete).length < old.plots) {
        dropped++
        assert(
          l.entries.some((e) => e.id > old.serial && (e.kind === 'decline' || e.kind === 'renewal')),
          'Unrecorded structural change in ' + g.name,
        )
      }
      audited++
      assert(goods.every((k) => Number.isFinite(g.stock[k]) && g.stock[k] >= 0))
    }
    if (s.tick === target) {
      const alt = restore()
      for (let j = 0; j < 10; j++) advance(alt, alt.s.tick + 10 * YEAR)
      advance(pending, target)
      assert.equal(due(c, restoreAt, pending.s.tick), 0)
      assert.deepEqual(alt.s, s)
      assert.deepEqual(pending.s, s)
      console.log(JSON.stringify({ seed, year: 100, splitAndBackgroundEqual: true, ...digest(s) }))
    }
  }
  // Logical catch-up covered the first 100-year request from this checkpoint.
  // Continue with nine more requests to exercise the same serialized timeline.
  assert.equal(pending.s.tick, target)
  const split = pending
  for (let j = 1; j < 10; j++) advance(split, split.s.tick + 100 * YEAR)
  const s = direct.s
  assert.deepEqual(split.s, s)
  validate(JSON.parse(JSON.stringify(s)))
  for (const id of identities)
    assert(s.age.archive.some((g) => g.id === id) || s.civic.societies.some((g) => g.id === id))
  const total =
    s.civic.societies.reduce((x, g) => x + population(g) - g.births + g.deaths, 0) -
    s.age.retiredBirths +
    s.age.retiredDeaths
  assert.equal(total + offWorldBalance(s).net, s.civic.founders)
  console.log(
    JSON.stringify({
      seed,
      year: 1000,
      splitEqual: true,
      acceleratedEqual: true,
      elapsedMs: Math.round(performance.now() - begin),
      audited,
      dropped,
      ...digest(s),
      exchange: s.civic.exchanges,
      relocation: s.civic.migrations,
      records: s.civic.societies.map((g) => {
        const l = ledger(s, g)
        assert(validLedger(l))
        return {
          id: g.id,
          name: g.name,
          population: population(g),
          peak: l.peak,
          current: l.current,
          plots: g.plots.length,
          government: s.age.polities[g.id].government,
          expertise: l.specialism,
          known: l.known.length,
          challenge: l.blocked,
        }
      }),
    }),
  )
}
