import { complete, type Society } from '../sim/society'
import { dist, type Point } from '../world/math'
import type { Island } from '../world/island'
const pitch = 7.45 / 4
// Shared curb graph. Detached old settlements can have unreachable lots. Never draw a
// straight shortcut across water or through another building when the search fails.
export function streets(map: Island, g: Society) {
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
  const limit = Math.ceil(g.plots.reduce((max, b) => Math.max(max, dist(b, g)), 5) / pitch) + 9
  const origin = 128 * 256 + 128
  const occupied = new Set<number>()
  const local = ({ x, z }: Point) => [
    ((x - g.x) * c + (z - g.z) * d) / pitch,
    (-(x - g.x) * d + (z - g.z) * c) / pitch,
  ]
  for (const b of g.plots) {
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
    if (best < 0) return best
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
  return {
    edges,
    doors: doors.map((k) => graph.get(k)),
    route,
    blocked: doors.filter((k) => k < 0).length,
  }
}
export function network(map: Island) {
  const cache = new Map<number, { key: string; value: ReturnType<typeof streets> }>()
  return (g: Society) => {
    const key = g.x + '/' + g.z + '/' + g.plots.map((b) => b.x + ',' + b.z).join('/')
    const old = cache.get(g.id)
    if (key === old?.key) return old.value
    if (cache.size > 48) cache.clear()
    const value = streets(map, g)
    cache.set(g.id, { key, value })
    return value
  }
}
export function activity(
  g: Society,
  net: ReturnType<typeof streets>,
  i: number,
  t: number,
  role?: string,
) {
  const sites = g.plots
  const build = sites.findIndex((b) => !complete(b)),
    farm = sites.findIndex((b) => b.kind === 'Field' && complete(b))
  const store = Math.max(
    0,
    sites.findIndex((b) => b.kind === 'Granary' && complete(b)),
  )
  const choice = (i * 17 + g.id * 11) % Math.max(1, g.adults)
  const duty =
    role === 'Speaker'
      ? 'Hall'
      : role === 'Merchant'
        ? 'Market'
        : role === 'Naturalist'
          ? 'School'
          : role === 'Navigator'
            ? 'Observatory'
            : ''
  const office = sites.findIndex((b) => b.kind === duty && complete(b))
  const job =
    office >= 0
      ? role!
      : build >= 0 && g.tasks[2] && (choice < g.tasks[2] || i === 0 || role === 'Builder')
        ? 'Build'
        : farm >= 0 && g.tasks[3] && (choice < g.tasks[2] + g.tasks[3] || i === 1 || role === 'Farmer')
          ? 'Farm'
          : choice % 2
            ? 'Supply'
            : 'Gather'
  const target =
    office >= 0
      ? office
      : job === 'Build'
        ? build
        : job === 'Farm'
          ? farm
          : sites.length > 1
            ? 1 + ((i * 7 + g.id) % (sites.length - 1))
            : 0
  let route = net.route(store, target)
  if (route.length < 2 && sites.length > 1) route = net.route(0, target)
  const waiting = route.length < 2
  const offset = i * 2.399 + g.id,
    speed = 1.33 + 0.17 * Math.sin(i * 54)
  const fallback = net.doors[target] ?? net.doors[0]
  if (!fallback && sites.length) return
  const length = Math.max(0, route.length - 1) * pitch,
    cycle = Math.max(1, 2 * length + 7 + (i % 6))
  const clock = (t * speed + offset * 3.73) % cycle,
    back = clock >= length + 4
  const move = !waiting && (back ? clock < 2 * length + 4 : clock < length)
  const step = Math.max(0, Math.min(back ? 2 * length + 4 - clock : clock, length)) / pitch
  const j = Math.floor(step),
    u = step - j
  const a = route[j] ??
    fallback ?? { x: g.x + Math.cos(offset) * (2 + (i % 5)), z: g.z + Math.sin(offset) * (2 + (i % 5)) }
  const b = route[j + 1] ?? a
  const dir = route[Math.min(route.length - 1, j + 2)] ?? b,
    pre = route[Math.max(0, j - 1)] ?? a
  const site = sites[back ? store : target] ?? g
  const yaw = move
    ? Math.atan2(
        (b.x - pre.x) * (1 - u) + (dir.x - a.x) * u,
        (b.z - pre.z) * (1 - u) + (dir.z - a.z) * u,
      ) + (back ? Math.PI : 0)
    : Math.atan2(site.x - a.x, site.z - a.z)
  const lane = waiting ? 0.56 + (i % 3) * 0.23 : 0.29 + 0.08 * Math.sin(offset)
  const x = a.x + (b.x - a.x) * u + lane * Math.cos(move ? yaw : offset),
    z = a.z + (b.z - a.z) * u - lane * Math.sin(move ? yaw : offset)
  return {
    x,
    z,
    yaw,
    job,
    target,
    rest: !move && back,
    work: !move && !back,
    carry: move && (job === 'Build' || job === 'Supply' ? !back : back),
    stride: move ? Math.sin(clock * 4.7) * 0.56 : 0,
    blocked: !!sites.length && !net.doors[target],
  }
}
