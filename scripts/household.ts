import { World } from '../src/sim/world'
import { initial, configOf, begin } from '../src/sim/scenario'
import { intervene } from '../src/sim/miracles'
import { lifeScene } from '../src/sim/lives'
import { validate } from '../src/storage'
import { writeFileSync } from 'node:fs'
const d = initial(4, 7421)
d.spirits = d.undead = true
const w = new World(d.seed, undefined, undefined, configOf(d))
begin(w, d)
const { s, h } = w
s.age.realm.rarity = 0
function advance(t: number) {
  while (s.tick < t) w.step()
}
const summary: Record<string, unknown> = {}
function save(stem: string, id: number) {
  const g = s.civic.societies.find((g) => g.id === id)!
  const p = s.age.polities[id]
  const str = JSON.stringify(s)
  validate(JSON.parse(str))
  writeFileSync('qa/v5/' + stem + '.json', str)
  const marks = lifeScene(s, g)
  const k = p.kin!
  const d = k.graves[0]
  const note = {
    tick: s.tick,
    group: id,
    activity: k.ceremony?.activity,
    people: k.ceremony?.pair,
    child: k.children[0]?.id,
    grave: d?.id,
    stage: d?.stage,
    x: d?.x ?? marks[0]?.x,
    z: d?.z ?? marks[0]?.z,
    marks: marks.map((m) => [m.id, m.kind, m.x.toFixed(2), m.z.toFixed(2)]),
  }
  summary[stem] = note
  console.log(stem, note)
  writeFileSync('qa/v5/household.json', JSON.stringify(summary, null, 2))
}
let id = 0
for (let step = 0; step < 240; step++) {
  advance(s.tick + 300)
  const p = Object.values(s.age.polities).find(
    (p) =>
      p.kin?.ceremony?.activity.endsWith('gathering') &&
      p.kin.children.length === 0 &&
      p.people.length >= 3,
  )
  if (p) {
    id = p.id
    save('marriage', id)
    break
  }
}
if (!id) throw Error('No household gathering')
const p = s.age.polities[id]
for (let step = 0; step < 240 && !p.kin!.children.length; step++) advance(s.tick + 300)
if (!p.kin!.children.length) throw Error('No recorded birth')
const child = p.kin!.children[0]
save('parenting', id)
const adult = p.people.find((q) => q.id === child.life!.parents[0])!
adult.tracked = true
advance(s.tick + 900)
console.log(intervene(s, h, { op: 'death', id: adult.id }))
save('vigil', id)
advance(s.tick + 380)
save('funeral', id)
advance(s.tick + 300)
save('burial', id)
advance(s.tick + 220)
save('spirit', id)
console.log(intervene(s, h, { op: 'return', id: adult.id, value: '0' }))
advance(s.tick + 425)
save('rising', id)
advance(s.tick + 288)
save('undead', id)
console.log(intervene(s, h, { op: 'return', id: adult.id, value: '1' }))
save('restored', id)
