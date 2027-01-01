// Deliberately give one neighbour an invented game ailment and another
// a healing ability. No call to cast or injection of an activity.
import { strict as assert } from 'node:assert'
import { writeFileSync, mkdirSync } from 'node:fs'
import { scenes } from '../src/presentation/activity'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { validate } from '../src/storage'
import { bestow, gift } from '../src/sim/ascension'
const w = new World(7421, undefined, undefined, dawn)
const { s } = w,
  [patient, healer] = s.age.polities[1].people
patient.life!.condition = 'Dusk haze'
gift(patient).health = patient.life!.health = 0.42
s.age.realm.magic = true
bestow(healer, 'Supernatural healing')
const initial = patient.life!.condition
for (let n = 0; n < 600 && !healer.gift?.active; n++) w.step()
const effect = healer.gift!.active!
assert.equal(effect?.patient, patient.id)
assert.ok(effect.before! < 0.76)
assert.equal(patient.life!.health, 1)
assert.equal(patient.life!.condition, 'Well')
assert.equal(gift(healer).uses, 1)
const match = scenes(s).find((q) => q.key === 'gift:' + healer.id + ':' + effect.start)!
assert.ok(match.detail.includes(patient.name))
const save = JSON.stringify(s)
const resumed = validate(JSON.parse(save))
assert.deepEqual(
  scenes(resumed).find((q) => q.key === match.key),
  match,
)
mkdirSync('qa/v5', { recursive: true })
writeFileSync('qa/v5/treatment.json', save)
console.log(
  JSON.stringify(
    {
      initial,
      match,
      effect,
      reason: healer.gift!.last,
      health: patient.life!.health,
      memories: patient.memories,
      healer: healer.id,
    },
    null,
    2,
  ),
)
