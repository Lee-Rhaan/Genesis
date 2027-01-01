import { ledger } from './continuity'
import type { State } from './model'
import { costs, type Good, goods, has, population, type Society } from './society'

function reserve(s: State, g: Society, k: Good) {
  if (k === 'food') return Math.max(8, population(g) * 1.25)
  if (k === 'tools') return 2.5
  const plan = ledger(s, g).proposals[0]
  const materials = plan ? costs[plan.kind][k === 'wood' ? 0 : k === 'stone' ? 1 : 2] : 0
  return Math.max(12, materials)
}

// Quote only transferable surplus. Committed supplies cannot be sold out from
// under a higher-priority construction project. Demand includes goods in transit.
export function exchange(s: State, from: Society, to: Society, distance: number) {
  if (
    s.age.pairs.some(
      (p) =>
        p.a === Math.min(from.id, to.id) &&
        p.b === Math.max(from.id, to.id) &&
        ['War', 'Embargo'].includes(p.status),
    )
  )
    return
  const industrial = has(from, 'Station') && has(to, 'Station')
  const volume = industrial ? 22 : has(from, 'Market') ? 12 : 6
  const cost = distance * (industrial ? 0.0003 : 0.001)
  let best: { good: Good; amount: number; value: number } | undefined
  for (const good of goods) {
    const surplus = from.stock[good] - reserve(s, from, good)
    if (surplus <= 0.05) continue
    const incoming = s.civic.cargo.reduce(
      (v, t) => v + (t.good === good && t.to === to.id ? t.amount : 0),
      0,
    )
    const held = to.stock[good] + incoming
    const demand = reserve(s, to, good)
    const shortage = demand - held
    // A buyer may also secure a modest buffer against rationing or delayed deliveries.
    const wanted = Math.max(
      shortage,
      Math.min(demand * 1.75 - held, (from.stock[good] - held * 1.32 - 1) * 0.45),
    )
    const amount = Math.min(wanted, surplus, volume)
    if (amount <= 0.05) continue
    const price = good === 'food' ? s.age.polities[to.id].price : 1
    const value = (amount * (1 + shortage / demand) * price) / demand - cost
    if (value > 0 && (!best || value > best.value)) best = { good, amount, value }
  }
  return best
}
