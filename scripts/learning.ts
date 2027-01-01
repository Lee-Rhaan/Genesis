// Controlled foraging trial, using the actual planner, walking and resource debit.
// Only food availability and the agent's decision stream vary. The rest of the
// economy stays fixed, so alternatives have the same carrying capacity and price.
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { initialMind } from '../src/sim/decisions'
import { think } from '../src/sim/minds'

function record() {
  return { visits: 0, rich: 0, delivered: 0, first: 0, late: 0, earlyVisits: 0, lateVisits: 0 }
}
export function trial(world: World, stream: number, learning: boolean) {
  const { h } = world,
    s = structuredClone(world.s),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  p.people = p.people.slice(0, 1)
  const agent = p.people[0]
  const m = initialMind(g, agent.id, stream, 0)
  m.technique = true
  agent.mind = m
  const cells = Array.from(h.pass).filter((i) => {
    const pt = h.center(i)
    return Math.hypot(g.x - pt.x, g.z - pt.z) < 24
  })
  const sides = [1, -1].map((sign) => {
    const phase = record()
    const rich = (i: number) => (h.center(i).x - g.x) * sign > 3
    const levels = cells.map((k) => Math.min(h.capacity[k], rich(k) ? 0.6 : 0.025))
    for (let i = 0; i < 500; i++) {
      for (const [n, k] of cells.entries()) s.food[k] = levels[n]
      s.tick += 60
      const delivered = m.delivered,
        site = m.site
      think(s, h, g, 1 / 360, learning)
      if (m.delivered > delivered) {
        phase.delivered += m.delivered - delivered
        phase.visits++
        if (rich(site)) phase.rich++
        if (i < 125) {
          phase.earlyVisits++
          if (rich(site)) phase.first++
        }
        if (i >= 375) {
          phase.lateVisits++
          if (rich(site)) phase.late++
        }
      }
    }
    return phase
  })
  return sides
}

export function compare(world: World, streams = 16) {
  return [true, false].map((learning) => {
    const regions = [record(), record()]
    for (let i = 0; i < streams; i++)
      trial(world, 1 + i, learning).forEach((trial, j) => {
        for (const key of Object.keys(trial) as (keyof typeof trial)[]) regions[j][key] += trial[key]
      })
    return {
      learning,
      streams,
      phases: regions.map((p, j) => ({
        richerGround: j === 0 ? 'East' : 'West',
        visits: p.visits,
        foodPerAgent: +(p.delivered / streams).toFixed(2),
        productiveShare: +(p.rich / p.visits).toFixed(3),
        early: +(p.first / p.earlyVisits).toFixed(3),
        late: +(p.late / p.lateVisits).toFixed(3),
      })),
    }
  })
}
if (process.argv[1]?.endsWith('learning.ts'))
  console.log(JSON.stringify(compare(new World(7421, undefined, undefined, dawn)), null, 2))
