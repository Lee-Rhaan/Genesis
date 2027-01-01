import type { State } from '../sim/model'
import { lookup } from '../sim/age'
import { formation } from './activity'
import { clamp } from '../world/math'

// Read-only reconstruction. No historical population size, building or individual is inferred.
// Route and end result come from the bounded ledger, terrain and symbols are contemporary.
export function reconstruction(s: State, index: number, u: number) {
  const c = s.age.conflicts[index]
  if (!c?.road?.length || c.front === undefined || !lookup(s, c.a) || !lookup(s, c.b)) return
  const pair = s.age.pairs.find((p) => p.a === c.a && p.b === c.b)
  if (!pair) return
  const depart = Math.max(1, c.start)
  const t = clamp(u) * (c.end - depart + 600)
  const tick = Math.floor(depart + t)
  const retreat = tick >= c.end
  const where = formation(c.road, c.front, retreat ? tick - c.end : t, retreat)
  const status = retreat ? 'Truce' : 'War'
  const treaty = {
    ...pair,
    front: c.front,
    war: retreat ? 0 : depart,
    since: retreat ? c.end : depart,
    status,
    losses: retreat ? c.losses : 0,
    transfer: c.taken ?? 0,
    winner: c.winner,
  }
  const state: State = {
    ...s,
    tick,
    age: { ...s.age, pairs: [treaty] },
    civic: {
      ...s.civic,
      cargo: [],
      links: [{ a: c.a, b: c.b, path: c.road, since: 0, trades: 0, trust: 0 }],
    },
  }
  const summary =
    lookup(s, c.winner)?.name +
    ' held the field · ' +
    c.losses +
    ' lost · ' +
    (c.taken ?? 0) +
    ' cells transferred'
  return { state, where, summary }
}
export function sampleFrame(start: number, end: number, tick: number) {
  // Exposure is denser near the start when urban turnover is high.
  return Math.floor((32 * Math.log1p((tick - start) / 1800)) / Math.log1p((end - start) / 1800))
}
