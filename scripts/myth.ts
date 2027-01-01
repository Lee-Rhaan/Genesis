import { closeSync, constants, openSync, writeFileSync } from 'node:fs'
import { prepareMythOutput } from './mythOutput'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { block } from '../src/sim/deep'
import { validMyth } from '../src/sim/myth'
import { validate } from '../src/storage'
import { YEAR } from '../src/sim/age'
const directory = prepareMythOutput(process.argv[3])
const seed = Number(process.argv[2] ?? 7421)
const w = new World(seed, undefined, undefined, dawn),
  s = w.s
s.age.realm.magic = true
s.age.realm.abundance = 2
const m = s.age.realm.myth,
  saved = new Set<string>()
function save(name: string, who: number, at: { x: number; z: number }, subject: number) {
  if (saved.has(name)) return
  saved.add(name)
  const filename = directory + '/myth-' + seed + '-' + name + '.json'
  const file = openSync(
    filename,
    constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW,
  )
  try {
    writeFileSync(file, JSON.stringify(s))
  } finally {
    closeSync(file)
  }
  console.log(name, 'tick', s.tick, 'group', who, 'subject', subject, 'x', at.x, 'z', at.z)
}
for (const y of [0.07, 0.2, 0.4, 0.7, 1, 2, 5, 13]) {
  while (s.tick < y * YEAR) {
    block(w, Math.ceil(y * YEAR))
    if (!validMyth(m)) throw Error('Invalid culture at ' + s.tick)
    for (const q of m.scenes) {
      if (q.until <= s.tick || q.since !== s.tick) continue
      save(q.kind, q.group, q, q.actor)
    }
    for (const b of m.monuments)
      if (b.work > 0) save(b.finished ? 'Statue' : 'Sculpting', b.group, b, b.subject)
    for (const q of m.requests) if (q.status === 'Open') save('Petition', q.group, q, q.petitioner)
  }
  console.log(
    y,
    JSON.stringify({
      people: Object.values(s.age.polities).flatMap((p) => p.people).length,
      studies: m.studies.length,
      masters: m.studies.filter((t) => t.mastery >= 1).length,
      accounts: m.accounts.length,
      faiths: m.faiths.length,
      orders: m.orders.filter((o) => o.active).length,
      schools: m.schools.length,
      requests: m.requests.length,
      relics: m.relics.length,
      monuments: m.monuments.map((q) => q.work),
      disciplines: m.studies.map((x) => x.discipline),
      mythBytes: Buffer.byteLength(JSON.stringify(m)),
    }),
  )
}
console.log('Loaded', validate(JSON.parse(JSON.stringify(s))).age.realm.myth.next)
