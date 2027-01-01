import { Random } from '../world/math'
import { YEAR } from './age'
import { study } from './arcana'
import { beliefStep } from './beliefs'
import { circles } from './circles'
import type { Habitat } from './grid'
import { monument, relics } from './heirlooms'
import type { State } from './model'
import { population } from './society'
import { log } from './traditions'
export { answer, omen, witness } from './beliefs'
export { artefact } from './heirlooms'
export { mythology, mythPose, type Myth } from './traditions'
export { validMyth } from './mythSave'

export function advanceMyth(s: State, h: Habitat, years: number) {
  const realm = s.age.realm,
    m = realm.myth
  if (!realm.magic || !years || s.tick - m.last < 300) return
  const elapsed = Math.min(s.tick - m.last, Math.max(300, Math.round(years * YEAR))) / YEAR
  m.last = s.tick
  if (m.signs?.length) m.signs = m.signs.filter((q) => q.until > s.tick)
  const rng = new Random(m.seed || (s.seed ^ 0x48c95b41) >>> 0)
  const groups = s.civic.societies.filter(population)
  const present = new Map(groups.map((g) => [g.id, s.age.polities[g.id].people]))
  m.studies = m.studies.filter((t) => present.get(t.group)?.some((c) => c.id === t.person))
  m.scenes = m.scenes.filter(
    (q) =>
      q.until > s.tick &&
      present.get(q.group)?.some((c) => c.id === q.actor) &&
      (!q.participant || present.get(q.group)?.some((c) => c.id === q.participant)),
  )
  m.energy = m.energy.filter((q) => present.has(q.group))
  // Keep the accounts, portraits, founding records and archives after a collapse,
  // without retaining the vanished population in office.
  for (const o of m.orders)
    if (o.active && !present.has(o.group)) {
      o.active = false
      o.members = []
      o.leader = 0
      log(o.history, 'Disbanded with the settlement')
    }
  for (const q of m.schools) {
    const people = present.get(q.group)
    if (!people?.some((c) => c.id === q.teacher)) q.teacher = 0
    q.pupils = q.pupils.filter((id) => people?.some((c) => c.id === id))
  }
  for (const q of m.faiths)
    if (!present.has(q.group)) {
      q.leader = 0
      q.followers = 0
    }
  for (const q of m.requests)
    if (q.status === 'Open' && (!present.has(q.group) || s.tick - q.since > 2 * YEAR)) {
      q.status = 'Expired'
      q.result = 'The occasion passed'
    }
  relics(s, elapsed, rng)
  for (const g of groups) {
    if (g.route.length) continue
    study(s, h, g, elapsed, rng)
    circles(s, h, g, elapsed, rng)
    beliefStep(s, h, g, elapsed, rng)
    monument(s, h, g, elapsed)
  }
  m.seed = rng.state
}
