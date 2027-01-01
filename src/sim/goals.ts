import { YEAR } from './age'
import type { State } from './model'

// A watch records a first observed threshold. It cannot change decisions,
// confer bonuses or manufacture a result for an unseen interval.
export const observationTypes = [
  'Survive with immortality · years',
  'Peace between societies · years',
  'Surface power · kW',
  'Faiths with followers',
  'Academies with graduates',
  'Completed portraits',
  'Residents on Ia',
  'Living descendant depth',
  'Magic-using societies with satellites',
] as const
export interface Watch {
  kind: number
  start: number
  target: number
  subject: number
  name: string
  value: number
  since: number
  ended?: number
  failed?: boolean
}
export const validObjective = (kind: number, n: number) =>
  Number.isInteger(kind) &&
  kind >= 0 &&
  kind < observationTypes.length &&
  Number.isInteger(n) &&
  n > 0 &&
  n <= 10000000
export function validWatches(list: Watch[] | undefined, tick: number) {
  const time = (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= tick
  return (
    list === undefined ||
    (Array.isArray(list) &&
      list.length <= 8 &&
      list.every(
        (q) =>
          q &&
          validObjective(q.kind, q.target) &&
          time(q.start) &&
          time(q.since) &&
          q.since >= q.start &&
          Number.isSafeInteger(q.subject) &&
          q.subject >= 0 &&
          typeof q.name === 'string' &&
          q.name.length <= 64 &&
          !/[<>]/.test(q.name) &&
          Number.isFinite(q.value) &&
          q.value >= 0 &&
          (q.ended === undefined || (time(q.ended) && q.ended >= q.start)) &&
          (q.failed === undefined || (q.ended !== undefined && typeof q.failed === 'boolean')),
      ))
  )
}
export function observe(s: State, kind: number, target: number, id: number) {
  const r = s.age.realm
  r.goals ??= []
  const list = r.goals
  if (kind === -1) {
    if (!Number.isInteger(id) || !list[id]) return 'No matching observation'
    list.splice(id, 1)
    return 'Observation removed'
  }
  if (list.length >= 8 || !validObjective(kind, target))
    return 'Choose a whole target and keep at most eight observations'
  const c =
    kind === 0 || kind === 7
      ? Object.values(s.age.polities)
          .flatMap((p) => p.people)
          .find((q) => q.id === id)
      : undefined
  if ((kind === 0 || kind === 7) && !c) return 'Choose a named adult first'
  if (kind === 0 && !c?.gift?.powers.includes('Immortality'))
    return 'Choose a bearer of immortality first'
  if (
    list.some(
      (q) =>
        q.kind === kind && q.ended === undefined && q.target === target && q.subject === (c?.id ?? 0),
    )
  )
    return 'Already observing this goal'
  list.push({
    start: s.tick,
    since: s.tick,
    subject: c?.id ?? 0,
    name: c?.name ?? '',
    kind,
    target,
    value: 0,
  })
  evaluate(s)
  return 'Added to the discovery journal'
}
export function evaluate(s: State) {
  const r = s.age.realm
  if (!r.goals?.length) return
  const polities = Object.values(s.age.polities)
  for (const q of r.goals) {
    if (q.ended !== undefined) continue
    switch (q.kind) {
      case 0:
        if (
          !polities.some((p) =>
            p.people.some((c) => c.id === q.subject && c.gift?.powers.includes('Immortality')),
          )
        ) {
          q.failed = true
          q.ended = s.tick
          continue
        }
        q.value = (s.tick - q.start) / YEAR
        break
      case 1:
        if (s.civic.societies.filter((g) => g.adults).length < 2 || s.age.pairs.some((v) => v.war))
          q.since = s.tick
        q.value = (s.tick - q.since) / YEAR
        break
      case 2:
        q.value = polities.reduce((n, p) => n + p.power, 0) / 1000
        break
      case 3:
        q.value = r.myth.faiths.filter((f) => f.followers > 0).length
        break
      case 4:
        q.value = r.myth.schools.filter((f) => f.graduates > 0).length
        break
      case 5:
        q.value = r.myth.monuments.filter((f) => f.finished !== undefined).length
        break
      case 6:
        q.value = s.age.universe.site?.journeys.reduce((n, q) => n + (q.base?.people ?? 0), 0) ?? 0
        break
      case 7: {
        const living = polities.flatMap((p) => [...p.people, ...(p.kin?.children ?? [])])
        const all = [...living, ...s.age.past].sort(
          (a, b) => (a.life?.generation ?? 0) - (b.life?.generation ?? 0),
        )
        const line = new Map([[q.subject, 1]])
        for (const c of all) {
          const depth = Math.max(0, ...(c.life?.parents.map((id) => line.get(id) ?? 0) ?? []))
          if (depth) line.set(c.id, depth + 1)
        }
        q.value = Math.max(0, ...living.map((c) => line.get(c.id) ?? 0))
        break
      }
      case 8:
        q.value = polities.filter((p) => p.orbit && p.people.some((c) => c.gift?.uses)).length
        break
    }
    if (q.value >= q.target) q.ended = s.tick
  }
}
