import { clamp, type Point } from '../world/math'
import { names } from '../world/planet'
import { record } from './history'
import { seconds, type State } from './model'
import { type Community, dayAt } from './society'
import type { Habitat } from './grid'

export function community(seed: number, count: number): Community {
  return {
    rng: (seed ^ 0x1aeae) >>> 0,
    societies: [],
    links: [],
    cargo: [],
    ruins: [],
    chronicle: [],
    founders: 0,
    contacts: 0,
    knownPairs: [],
    migrations: 0,
    abandoned: 0,
    exchanges: 0,
    climates: Array.from({ length: count }, () => ({
      rain: 0.55,
      water: 0.78,
      heat: 0,
      condition: 'Mild',
    })),
  }
}
export function weather(s: State, h: Habitat) {
  const t = seconds(s)
  for (const [i, c] of s.civic.climates.entries()) {
    const l = h.map.atlas?.continents[i]
    const phase = (dayAt(t) * Math.PI) / 6 + i * 2.1
    c.heat =
      s.age.yearClimate +
      (s.age.climateBias ?? 0) +
      0.13 * Math.sin(phase) +
      0.15 * Math.max(0, 0.4 - s.rain)
    c.rain = clamp(s.rain + 0.145 * Math.cos(phase) + [0, -0.16, 0.08][i])
    c.water = clamp(
      c.water * 0.92 + c.rain * 0.118 * s.config.water - 0.009 - Math.max(0, c.heat) * 0.027,
    )
    const condition =
      c.water < 0.22
        ? 'Drought'
        : c.water > 0.92 && c.rain > 0.83
          ? 'Flooding'
          : c.heat > 0.146
            ? 'Heatwave'
            : 'Mild'
    if (condition !== c.condition && (condition !== 'Mild' || c.condition === 'Drought')) {
      record(
        s,
        'climate',
        (l ? names[i] : 'Aurelia') + ' · ' + (condition === 'Mild' ? 'Water recovering' : condition),
        'Freshwater ' + Math.round(c.water * 100) + '% · rainfall ' + Math.round(c.rain * 100) + '%',
        c.water,
        l?.lake ?? h.map.lake,
        [],
        condition === 'Mild' ? 'info' : 'warning',
      )
    }
    c.condition = condition
  }
}
// Paths use the same four-metre passability graph as wildlife. Only return complete routes.
export function trail(h: Habitat, p: Point, q: Point) {
  const start = h.key(p),
    end = h.key(q)
  const queue = [start],
    prev = new Map<number, number>([[start, -1]])
  for (let j = 0; j < queue.length && j < 2400 && !prev.has(end); j++) {
    const k = queue[j]
    for (const d of h.dirs) {
      const b = k + d
      if (!prev.has(b) && h.pass.has(b) && h.link(k, b)) {
        prev.set(b, k)
        queue.push(b)
      }
    }
  }
  const result: Point[] = []
  if (prev.has(end)) {
    for (let k = end; k !== start; k = prev.get(k)!) result.push(h.center(k))
    result.reverse()
  }
  return result
}
