import assert from 'node:assert/strict'
import { offWorldBalance } from '../src/sim/outpost'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { YEAR } from '../src/sim/age'
import { block } from '../src/sim/deep'
import { ensureKin, validKin, validLife } from '../src/sim/lives'
import { bestow } from '../src/sim/ascension'
import { population } from '../src/sim/society'
import { validate } from '../src/storage'
const w = new World(7421, undefined, undefined, dawn)
const s = w.s,
  g = s.civic.societies[0],
  p = s.age.polities[g.id]
s.age.realm.magic = true
ensureKin(s, g)
const c = p.people[0]
c.tracked = true
bestow(c, 'Immortality')
const start = Date.now()
for (const target of [1, 13, 100, 500, 1000]) {
  while (s.tick < target * YEAR) block(w, target * YEAR)
  assert.ok(p.people.includes(c) && !c.life!.cause && s.tick === target * YEAR)
  console.log({
    year: s.tick / YEAR,
    person: c.id,
    name: c.name,
    present: p.people.includes(c),
    cause: c.life!.cause,
    age: c.life!.age,
    health: c.life!.health,
    pop: population(g),
    alive: s.civic.societies.reduce((n, x) => n + population(x), 0),
    kinOK: Object.values(s.age.polities).every((p) => !p.kin || validKin(p.kin)),
    livesOK: s.age.past.every((c) => !c.life || validLife(c.life)),
    elapsed: Date.now() - start,
  })
}
const net =
  s.civic.societies.reduce((sum, g) => sum + population(g) - g.births + g.deaths, 0) -
  s.age.retiredBirths +
  s.age.retiredDeaths +
  offWorldBalance(s).net
assert.equal(net, s.civic.founders)
console.log({ net, founders: s.civic.founders })
validate(JSON.parse(JSON.stringify(s)))
console.log('Save valid')
