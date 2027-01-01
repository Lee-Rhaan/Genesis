// Pass genuine exports. Never open or mutate a user's browser profile.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validate } from '../src/storage'
import { World } from '../src/sim/world'
import { digest } from '../src/sim/deep'

const files = process.argv.slice(2)
if (!files.length) throw Error('Pass one or more original exports')
for (const filename of files) {
  const data = JSON.parse(readFileSync(filename, 'utf8'))
  const copy = structuredClone(data)
  const s = validate(data)
  assert.equal(s.version, 6)
  assert.equal(s.seed, copy.seed)
  assert.equal(s.tick, copy.tick)
  assert.deepEqual(data, copy)
  const serial = JSON.stringify(s)
  const reload = () => validate(JSON.parse(serial))
  assert.equal(JSON.stringify(reload()), serial)
  if (copy.age)
    for (const g of s.civic.societies) {
      const p = s.age.polities[g.id]
      assert.deepEqual(p.adopted, copy.age.polities[g.id].adopted)
      assert.deepEqual(
        g.plots.map((b) => b.kind),
        copy.civic.societies
          .find((v: { id: number }) => v.id === g.id)
          .plots.map((b: { kind: string }) => b.kind),
      )
    }
  const run = () => {
    const w = new World(s.seed, reload())
    for (let i = 0; i < 61; i++) w.step()
    return validate(JSON.parse(JSON.stringify(w.s)))
  }
  assert.deepEqual(run(), run())
  console.log(JSON.stringify({ from: copy.version, seed: s.seed, ...digest(s), bytes: serial.length }))
}
