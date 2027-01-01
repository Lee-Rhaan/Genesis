import type { Society } from './society'
import { dist, type Point } from '../world/math'
import type { Island } from '../world/island'
export const pitch = 7.45 / 4
// Shared curb graph. Detached old settlements can have unreachable lots. Never draw a
// straight shortcut across water or through another building when the search fails.
// Named workers have a neighbourhood range. Distant contracts remain with
// the demographic cohorts. The visual network still connects all districts.
const radius = 11
const nearby = (g: Society, b: Point) => dist(b, g) < (radius * 1.42 + 3) * pitch
export function streets(map: Island, g: Society, localOnly = false) {
  const a = (g.id * 2.4 + g.zone * 0.37) % Math.PI,
    c = Math.cos(a),
    d = Math.sin(a)
  const at = (i: number, j: number) => ({
    x: g.x + pitch * (i * c - j * d),
    z: g.z + pitch * (i * d + j * c),
  })
  const graph = new Map<number, Point>(),
    prev = new Map<number, number>(),
    rows = new Map<number, number[]>()
  const limit = localOnly
    ? radius
    : Math.ceil(g.plots.reduce((max, b) => Math.max(max, dist(b, g)), 5) / pitch) + 9
  const origin = 128 * 256 + 128
  const occupied = new Set<number>()
  const local = ({ x, z }: Point) => [
    ((x - g.x) * c + (z - g.z) * d) / pitch,
    (-(x - g.x) * d + (z - g.z) * c) / pitch,
  ]
  for (const b of g.plots) {
    if (localOnly && !nearby(g, b)) continue
    const [u, v] = local(b)
    for (let i = Math.round(u) - 2; i <= Math.round(u) + 2; i++)
      for (let j = Math.round(v) - 2; j <= Math.round(v) + 2; j++) {
        if (Math.hypot(u - i, v - j) * pitch < 2.65) occupied.add(origin + i + j * 256)
      }
  }
  for (let i = -limit; i <= limit; i++)
    for (let j = -limit; j <= limit; j++) {
      const k = origin + i + j * 256
      if (occupied.has(k)) continue
      const p = at(i, j)
      if (map.habitable(p.x, p.z)) graph.set(k, p)
    }
  const queue: number[] = []
  for (const i of [512, -512, 2, -2, 0, 513, 514])
    if (graph.has(origin + i)) {
      queue.push(origin + i)
      prev.set(origin + i, -1)
      break
    }
  // Keep orthogonal city blocks where possible. A second pass can cross
  // diagonal gaps between two valleys when the grade and clearances permit it.
  const direct = [1, -1, 256, -256]
  const diagonal = [...direct, 255, -255, 257, -257]
  for (const steps of [direct, diagonal])
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i],
        a = graph.get(k)!
      for (const off of steps) {
        const n = k + off,
          b = graph.get(n)
        const cross = Math.abs(off) === 255 || Math.abs(off) === 257
        if (
          cross &&
          (occupied.has(k + Math.sign(off) * 256) || occupied.has(k + off - Math.sign(off) * 256))
        )
          continue
        if (
          !b ||
          prev.has(n) ||
          Math.abs(map.height(a.x, a.z) - map.height(b.x, b.z)) > (cross ? 1.08 : 0.78) ||
          !map.habitable((a.x + b.x) / 2, (a.z + b.z) / 2)
        )
          continue
        prev.set(n, k)
        queue.push(n)
      }
    }
  const edges: [Point, Point][] = [],
    seen = new Set<number>()
  function connect(i: number, j: number) {
    const key = Math.min(i, j) * 65536 + Math.max(i, j)
    if (seen.has(key)) return
    seen.add(key)
    edges.push([graph.get(i)!, graph.get(j)!])
    for (const [x, y] of [
      [i, j],
      [j, i],
    ]) {
      if (!rows.has(x)) rows.set(x, [])
      rows.get(x)!.push(y)
    }
  }
  const doors = g.plots.map((b) => {
    if (localOnly && !nearby(g, b)) return -1
    const [u, v] = local(b)
    let best = -1,
      score = Infinity
    for (let i = Math.round(u) - 2; i <= Math.round(u) + 2; i++)
      for (let j = Math.round(v) - 2; j <= Math.round(v) + 2; j++) {
        const k = origin + i + j * 256
        if (!prev.has(k)) continue
        const value = Math.hypot(u - i, v - j) + (rows.has(k) ? -0.44 : 0)
        if (value < score) {
          score = value
          best = k
        }
      }
    if (best < 0 || localOnly) return best
    for (let n = best; prev.get(n)! >= 0; n = prev.get(n)!) connect(n, prev.get(n)!)
    return best
  })
  // Cross streets join nearby branches at actual intersections.
  for (const k of rows.keys())
    for (const off of [1, 256]) {
      const a = graph.get(k)!,
        b = graph.get(k + off)
      if (
        rows.has(k + off) &&
        b &&
        map.habitable((a.x + b.x) / 2, (a.z + b.z) / 2) &&
        Math.abs(map.height(a.x, a.z) - map.height(b.x, b.z)) < 0.55
      )
        connect(k, k + off)
    }
  const cache = new Map<number, Point[]>()
  function route(from: number, to: number) {
    const start = doors[from],
      end = doors[to]
    if (start === undefined || end === undefined || start < 0 || end < 0) return []
    const key = from * 512 + to
    const old = cache.get(key)
    if (old) return old
    const q = [start],
      path = new Map([[start, -1]])
    for (let i = 0; i < q.length && !path.has(end); i++)
      for (const j of rows.get(q[i]) ?? [])
        if (!path.has(j)) {
          path.set(j, q[i])
          q.push(j)
        }
    const points: Point[] = []
    if (path.has(end)) for (let k = end; k !== -1; k = path.get(k)!) points.push(graph.get(k)!)
    if (cache.size >= 256) cache.clear()
    cache.set(key, points.reverse())
    return points
  }
  // A route can end at an unbuilt foraging cell as well as a road entrance.
  // The hub is also used by the agent simulation. No network cache is persisted.
  const trace = (end: number) => {
    const points: Point[] = []
    if (prev.has(end)) for (let k = end; k !== -1; k = prev.get(k)!) points.push(graph.get(k)!)
    return points.reverse()
  }
  const approach = (target: Point) => {
    const [u, v] = local(target)
    let best = -1,
      error = 2.6
    for (let i = Math.round(u) - 2; i <= Math.round(u) + 2; i++)
      for (let j = Math.round(v) - 2; j <= Math.round(v) + 2; j++) {
        const k = origin + i + j * 256
        if (!prev.has(k)) continue
        const delta = Math.hypot(u - i, v - j)
        if (delta < error) {
          error = delta
          best = k
        }
      }
    return trace(best)
  }
  return {
    approach,
    fromHub: (site: number) => trace(doors[site]),
    hub: graph.get(queue[0]),
    edges,
    doors: doors.map((k) => graph.get(k)),
    route,
    blocked: doors.filter((k) => k < 0).length,
  }
}
export function network(map: Island, localOnly = false) {
  const cache = new Map<number, { key: string; value: ReturnType<typeof streets> }>()
  return (g: Society) => {
    let key = g.zone + '/' + g.x + '/' + g.z
    // Distant additions cannot disturb a local path. Include plot indices
    // since compacting ruins can move an existing door to a different slot.
    for (let i = 0; i < g.plots.length; i++) {
      const b = g.plots[i]
      if (!localOnly || nearby(g, b)) key += '/' + i + ',' + b.x + ',' + b.z
    }
    const old = cache.get(g.id)
    if (key === old?.key) return old.value
    if (cache.size > 48) cache.clear()
    const value = streets(map, g, localOnly)
    cache.set(g.id, { key, value })
    return value
  }
}
