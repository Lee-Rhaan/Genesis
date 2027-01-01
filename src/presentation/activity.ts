import { phenomena } from './phenomena'
import { lookup } from '../sim/age'
import type { State } from '../sim/model'
import { complete, costs, type Cargo, type Society } from '../sim/society'
import { phase, stages } from '../sim/urban'
import { clamp, type Point, mix } from '../world/math'

export type SceneKind =
  'Magic' | 'Family' | 'Conflict' | 'Freight' | 'Construction' | 'Launch' | 'Exploration'
export type Scene = Point & {
  key: string
  kind: SceneKind
  title: string
  detail: string
  owner: number
  distance: number
  progress: number
  lift: number
}
export const freightId = (c: Cargo) => ['load', c.from, c.to, c.departed ?? 0].join(':')
export const siteId = (g: Society, i: number) => 'plot:' + g.id + ':' + i
export function at(path: Point[], u: number) {
  const end = path.length - 1,
    t = clamp(u) * end,
    k = Math.max(0, Math.min(end - 1, Math.floor(t)))
  const a = path[k],
    b = path[k + 1] ?? a
  return { x: mix(a.x, b.x, t - k), z: mix(a.z, b.z, t - k), yaw: Math.atan2(b.x - a.x, b.z - a.z) }
}
export function shipment(c: Cargo, tick: number) {
  const rate = c.air ? 8 : c.sea ? 3 : c.rail ? 5 : c.cart ? 2 : 1
  const u = clamp((c.index + rate * ((tick % 60) / 60)) / Math.max(1, c.path.length))
  const t = clamp((u - 0.04) / 0.92)
  const mode = c.air ? 'Aircraft' : c.sea ? 'Ship' : c.rail ? 'Train' : c.cart ? 'Cart' : 'Porter'
  return {
    ...at(c.path, t),
    mode,
    progress: u,
    lift: c.air ? Math.sin(t * Math.PI) * 55 : 0,
    arrival: Math.ceil((c.path.length - c.index) / rate) * 6 - (tick % 60) / 10,
  }
}
// A trade trail can predate buildings on its contested cell. Align both
// front rows with a shared free strip rather than staging them inside a store.
// Only presentation uses this offset. Control and losses use the original cell.
export function battlefield(point: Point & { yaw: number }, blocks: Point[]) {
  const dx = Math.cos(point.yaw),
    dz = -Math.sin(point.yaw)
  let best = point,
    score = -Infinity
  for (const side of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -7, 7]) {
    const x = point.x + dx * side,
      z = point.z + dz * side
    let space = 6.3
    for (const p of blocks) space = Math.min(space, Math.hypot(p.x - x, p.z - z))
    if (space - 0.16 * Math.abs(side) > score) {
      best = { x, z, yaw: point.yaw }
      score = space - 0.16 * Math.abs(side)
    }
    if (space >= 6.3) break
  }
  return best
}
export function formation(
  path: Point[],
  front: number,
  elapsed: number,
  retreat = false,
  groups?: Society[],
) {
  const u = clamp((elapsed - 120) / 480)
  const f = front / Math.max(1, path.length - 1),
    gap = Math.min(0.14, 0.38 / path.length)
  const progress = retreat ? 1 - u : u
  const place = (left: boolean) => at(path, left ? (f - gap) * progress : 1 - (1 - f - gap) * progress)
  const a = place(true),
    b = place(false)
  let center = at(path, f)
  const blocked: Point[] = []
  if (groups && progress > 0.78) {
    for (const g of groups)
      for (const lot of g.plots) {
        if (lot.kind !== 'Field' && Math.abs(lot.x - center.x) < 15 && Math.abs(lot.z - center.z) < 15)
          blocked.push(lot)
      }
    center = battlefield(center, blocked)
    const blend = clamp((progress - 0.78) / 0.22)
    for (const [rank, side] of [
      [a, -1],
      [b, 1],
    ] as const) {
      rank.x = mix(rank.x, center.x + side * Math.sin(center.yaw) * 0.67, blend)
      rank.z = mix(rank.z, center.z + side * Math.cos(center.yaw) * 0.67, blend)
      rank.yaw = center.yaw
    }
  }
  return {
    a,
    b,
    center,
    blocked,
    progress,
    stage: retreat ? 'Withdrawal' : elapsed < 120 ? 'Muster' : u < 1 ? 'Approach' : 'Engagement',
  }
}
export function scenes(s: State) {
  const out: Scene[] = []
  phenomena(s, out)
  for (const p of s.age.pairs) {
    const retreat = !p.war && p.status === 'Truce' && s.tick - p.since < 600
    if (!p.war && !retreat) continue
    const path = s.civic.links.find((l) => l.a === p.a && l.b === p.b)?.path
    if (!path?.length) continue
    const place = formation(
      path,
      p.front ?? Math.floor(path.length / 2),
      s.tick - (p.war || p.since),
      retreat,
      s.civic.societies,
    )
    const a = lookup(s, p.a)!,
      b = lookup(s, p.b)!
    out.push({
      ...place.center,
      key: 'battle:' + p.a + ':' + p.b + ':' + (p.war || p.since),
      owner: p.a,
      kind: 'Conflict',
      title: a.name + ' × ' + b.name,
      detail:
        place.stage +
        ' · ' +
        p.losses +
        ' lost · ' +
        (retreat
          ? p.transfer + ' cells ceded to ' + lookup(s, p.winner)?.name
          : Math.round(p.rivalry * 100) + '% competition for land'),
      progress: place.progress,
      lift: 0,
      distance: Math.max(16, Math.hypot(place.b.x - place.a.x, place.b.z - place.a.z) * 1.42),
    })
  }
  for (const g of s.civic.societies) {
    const p = s.age.polities[g.id]
    if (!p) continue
    const pad = g.plots.find((b) => b.kind === 'Launchpad')
    const m = s.age.universe.site?.journeys.find((x) => x.owner === g.id)
    const flight = m?.base?.flight
    if (flight && pad && s.tick - flight.launch < 360) {
      const v = clamp((s.tick - flight.launch) / 360)
      out.unshift({
        ...pad,
        key: 'crew:' + g.id + ':' + flight.launch,
        kind: 'Launch',
        title: g.name + ' · ' + (flight.crew ? 'Crew launch' : 'Supply launch'),
        owner: g.id,
        progress: v,
        lift: 5 + v * v * 156,
        distance: 26 + v * 35,
        detail: flight.crew + ' aboard · ' + flight.provisions + ' rations for ' + s.age.universe.moon,
      })
    }
    if (m && pad && m.launch !== undefined && s.tick - m.launch < 360) {
      const progress = clamp((s.tick - m.launch) / 360)
      out.unshift({
        ...pad,
        key: 'lunar:' + g.id + ':' + m.launch,
        kind: 'Launch',
        title: g.name + ' · ' + s.age.universe.moon + ' polar lander',
        owner: g.id,
        progress,
        lift: 5 + progress * progress * 156,
        distance: 26 + progress * 35,
        detail: 'Polar survey · lifting off from ' + g.name,
      })
    }
    if (pad && p.launched !== undefined && s.tick - p.launched < 360) {
      const u = clamp((s.tick - p.launched) / 360)
      out.unshift({
        ...pad,
        key: 'rocket:' + g.id + ':' + p.launched,
        kind: 'Launch',
        title: g.name + ' · Relay ' + p.orbit,
        owner: g.id,
        progress: u,
        lift: 5 + u * u * 156,
        distance: 27 + u * 35,
        detail: 'Launch visualisation · orbital relay commissioned',
      })
    }
    const i = g.plots.findIndex((b) => !complete(b))
    if (i >= 0) {
      const b = g.plots[i]
      out.push({
        ...b,
        key: siteId(g, i),
        kind: 'Construction',
        owner: g.id,
        title: g.name + ' · ' + b.kind,
        detail: stages[phase(b)] + ' · ' + g.tasks[2] + ' builders',
        progress: b.work / costs[b.kind][3],
        lift: 1,
        distance: 14,
      })
    }
    const scout = p.scouts[Math.floor(p.index)]
    if (scout)
      out.push({
        ...scout,
        key: 'scout:' + g.id,
        kind: 'Exploration',
        owner: g.id,
        title: g.name + ' survey',
        detail: 'Survey party · ' + p.known.length + ' known cells',
        distance: 12,
        lift: 0,
        progress: p.index / p.scouts.length,
      })
  }
  for (const c of s.civic.cargo) {
    const travel = shipment(c, s.tick)
    out.push({
      ...travel,
      key: freightId(c),
      owner: c.from,
      kind: 'Freight',
      title: travel.mode + ' · ' + lookup(s, c.from)?.name + ' → ' + lookup(s, c.to)?.name,
      detail:
        c.amount.toFixed(1) +
        ' ' +
        c.good +
        ' · ' +
        (travel.progress < 0.04
          ? 'Loading'
          : travel.progress > 0.96
            ? 'Unloading'
            : 'ETA ' + Math.ceil(travel.arrival) + ' sim s'),
      distance: c.air ? 20 : 12,
    })
  }
  return out
}
