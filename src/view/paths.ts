import type { Society } from '../sim/society'
import { dist, type Point, clamp } from '../world/math'
import type { Island } from '../world/island'

// Cache a short walkable route to a workplace entrance per representative. No demographic state here.
export function walking(map: Island) {
  const cache = new Map<number, { key: string; paths: Point[][] }>()
  function path(g: Society, i: number) {
    const angle = 2.4 * i + g.id,
      site = g.plots[i % g.plots.length]
    const start = { x: g.x + Math.sin(angle) * 3.35, z: g.z + Math.cos(angle) * 3.35 }
    const to =
      site && dist(site, g) > 4 ? site : { x: g.x + Math.sin(angle) * 10, z: g.z + Math.cos(angle) * 10 }
    const ok = (p: Point) =>
      map.habitable(p.x, p.z) &&
      g.plots.every((b) => (b.x - p.x) ** 2 + (b.z - p.z) ** 2 > (b.kind === 'Field' ? 8 : 5.15))
    const q = [start],
      prev = [-1],
      seen = new Set<number>()
    let best = -1,
      score = Infinity
    for (let j = 0; j < q.length && j < 520; j++) {
      const a = q[j],
        d = dist(a, to)
      if (ok(a) && d < score) {
        score = d
        best = j
        if (d < 3.24) break
      }
      for (const k of [1, 2, 3, 4]) {
        const p = {
          x: a.x + (k === 1 ? 1 : k === 2 ? -1 : 0),
          z: a.z + (k === 3 ? 1 : k === 4 ? -1 : 0),
        }
        const key = Math.round(p.x) * 4096 + Math.round(p.z)
        if (seen.has(key)) continue
        seen.add(key)
        if ((!ok(p) && j > 2) || Math.abs(map.height(p.x, p.z) - map.height(a.x, a.z)) > 0.55) continue
        q.push(p)
        prev.push(j)
      }
    }
    const route = []
    while (best >= 0 && ok(q[best])) {
      route.push(q[best])
      best = prev[best]
    }
    return route.reverse()
  }
  return (g: Society, i: number, t: number) => {
    const key = [g.x, g.z, g.plots.length, g.plots.at(-1)?.x].join('/')
    if (cache.size > 48) cache.clear()
    let set = cache.get(g.id)
    if (!set || set.key !== key) {
      set = { key, paths: [] }
      cache.set(g.id, set)
    }
    set.paths[i] ??= path(g, i)
    const route = set.paths[i]
    if (!route.length) return
    const length = route.length - 1,
      cycle = length * 2 + 7 + (i % 4),
      u = (t * (1.04 + 0.09 * (i % 6)) + i * 3.23) % cycle
    const back = u >= length + 4,
      walking = length && (back ? u < length * 2 + 4 : u < length)
    const step = clamp(back ? 2 * length + 4 - u : u, 0, length)
    const j = Math.floor(step),
      a = route[j],
      b = route[j + 1] ?? a
    const c = route[Math.max(j - 1, 0)],
      e = route[Math.min(j + 2, length)]
    const v = step - j
    return {
      x: a.x + (b.x - a.x) * v,
      z: a.z + (b.z - a.z) * v,
      yaw:
        Math.atan2((b.x - c.x) * (1 - v) + (e.x - a.x) * v, (b.z - c.z) * (1 - v) + (e.z - a.z) * v) +
        (back ? Math.PI : 0),
      rest: !walking && back,
      work: !walking && !back,
      stride: walking ? Math.sin(u * 5.8) * 0.48 : 0,
      blocked: length === 0,
    }
  }
}
