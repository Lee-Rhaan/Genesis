// A controlled early culture with established ritual practice. All initial
// residents are single. Standard encounters and mutual acceptance determine
// if and when anyone marries. No imposed pair, probability or date.
import { strict as assert } from 'node:assert'
import { mkdirSync, writeFileSync } from 'node:fs'
import { scenes } from '../src/presentation/activity'
import { ideas } from '../src/sim/development'
import { lifeScene } from '../src/sim/lives'
import { World } from '../src/sim/world'
import { validate } from '../src/storage'
import { dawn } from '../src/world/planet'
const w = new World(7421, undefined, undefined, dawn)
const { s } = w
mkdirSync('qa/v5', { recursive: true })
for (const g of s.civic.societies) {
  const p = s.age.polities[g.id]
  assert.ok(p.people.every((c) => !c.life?.partner))
  for (const skill of ['Fire', 'Joinery'] as const) if (!g.crafts.includes(skill)) g.crafts.push(skill)
  const i = ideas.findIndex(([k]) => k === 'Ritual')
  while (p.practice.length <= i) p.practice.push(0)
  p.practice[i] = ideas[i][2] * 1.3
  p.concepts.push('Ritual')
  p.adopted.push('Ritual')
}
validate(JSON.parse(JSON.stringify(s)))
let seen = false
for (let i = 0; i < 60 && !seen; i++) {
  for (let j = 0; j < 300; j++) w.step()
  const meeting = scenes(s).find((q) => q.title === 'Wedding gathering')
  if (!meeting) continue
  const g = s.civic.societies.find((q) => q.id === meeting.owner)!
  const p = s.age.polities[g.id]
  const pair = p.people.filter((c) => p.kin!.ceremony!.pair.includes(c.id))
  assert.equal(pair.length, 2)
  assert.ok(pair.every((c, j) => c.life!.age >= 18 && c.life!.partner === pair[1 - j].id))
  const saved = JSON.stringify(s)
  const loaded = validate(JSON.parse(saved))
  const match = scenes(loaded).find((q) => q.key === meeting.key)
  assert.deepEqual(match, meeting)
  assert.equal(lifeScene(s, g).filter((q) => q.kind === 'Partner').length, 2)
  writeFileSync('qa/v5/wedding.json', saved)
  console.log(
    JSON.stringify(
      {
        tick: s.tick,
        group: g.id,
        meeting,
        pair: pair.map((c) => ({
          id: c.id,
          name: c.name,
          partner: c.life!.partner,
          age: c.life!.age,
          visits: c.life!.bonds.find((b) => b.id === c.life!.partner)?.visits,
        })),
      },
      null,
      2,
    ),
  )
  seen = true
}
assert.ok(seen, 'No wedding during observation')
