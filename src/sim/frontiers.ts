import { clamp, dist, type Point, type Random } from '../world/math'
import { leader, lookup, milestone, type Treaty, YEAR } from './age'
import { note } from './continuity'
import { ideas } from './development'
import type { Habitat } from './grid'
import { type State, seconds } from './model'
import { trail } from './regions'
import { type Contact, costs, has, news, population, type Society } from './society'

const ocean = (h: Habitat, i: number) => {
  if (i < 0 || i >= h.n * h.n) return false
  const p = h.center(i)
  return h.map.height(p.x, p.z) < -0.44 && h.map.water(p.x, p.z) < 0.06
}
function course(h: Habitat, g: Society) {
  const q = [h.key(g)],
    prev = new Map([[q[0], -1]])
  for (let j = 0; j < q.length && j < 4200; j++) {
    const k = q[j]
    for (const d of h.dirs) {
      const v = k + d
      if (prev.has(v)) continue
      if (ocean(h, v)) {
        const path = [h.center(v)]
        for (let t = k; t !== q[0]; t = prev.get(t)!) path.push(h.center(t))
        return path.reverse()
      }
      if (h.pass.has(v) && h.link(k, v)) {
        prev.set(v, k)
        q.push(v)
      }
    }
  }
  return []
}
// A coast pair is immutable for the lifetime of this terrain. Cache failed
// passages as well as successes, so a landlocked bay never floods the grid every step.
const passages = new WeakMap<Habitat, Map<number, Point[]>>()
export function seaRoute(h: Habitat, from: Point, to: Point) {
  let cache = passages.get(h)
  if (!cache) {
    cache = new Map()
    passages.set(h, cache)
  }
  const key = h.key(from) * h.n * h.n + h.key(to)
  let path = cache.get(key)
  if (!path) {
    path = findPassage(h, from, to)
    if (cache.size >= 128) cache.delete(cache.keys().next().value!)
    cache.set(key, path)
  }
  return path.slice()
}
function findPassage(h: Habitat, from: Point, to: Point) {
  const start = h.key(from),
    end = h.key(to)
  if (!ocean(h, start) || !ocean(h, end)) return []
  const q = [start],
    prev = new Int32Array(h.n * h.n).fill(-1)
  prev[start] = start
  for (let j = 0; j < q.length && prev[end] < 0; j++) {
    const k = q[j]
    for (const d of [1, -1, h.n, -h.n]) {
      const v = k + d
      if (prev[v] !== -1 || Math.abs((k % h.n) - (v % h.n)) > 1 || !ocean(h, v)) continue
      const a = h.center(k),
        b = h.center(v)
      if (h.map.height((a.x + b.x) / 2, (a.z + b.z) / 2) >= 0) continue
      prev[v] = k
      q.push(v)
    }
  }
  if (prev[end] < 0) return []
  const path = [h.center(end)]
  for (let k = end; k !== start; k = prev[k]) path.push(h.center(prev[k]))
  return path.reverse()
}
export function survey(s: State, h: Habitat, g: Society, r: Random, years: number) {
  const p = s.age.polities[g.id]
  if (!g.adults || g.route.length) return
  const v = Math.max(1, Math.round(years * 360))
  if (!p.coast.length && (!p.reports || r.next() < 0.015)) p.coast = course(h, g)
  if (p.index < p.scouts.length) {
    p.index = Math.min(p.scouts.length, p.index + v)
    if (p.index === p.scouts.length) {
      p.reports++
      s.age.stats.scouts++
      g.explored = Math.min(155, g.explored + p.scouts.length * 2)
      for (const k of p.scouts.map((q) => h.key(q))) if (!p.known.includes(k)) p.known.push(k)
      p.known = p.known.slice(-150)
      if (p.reports === 1)
        news(
          s,
          g,
          'exploration',
          'Scouts returned',
          p.known.length + ' trail cells mapped',
          p.known.length,
        )
    }
  } else if (g.stock.food > 4 && p.reports < 16 && r.next() < Math.min(1, years * 28)) {
    const u = r.next() * 6.28,
      d = r.range(16, 53)
    const way = trail(h, g, { x: g.x + d * Math.sin(u), z: g.z + d * Math.cos(u) })
    if (way.length) {
      g.stock.food--
      g.consumed++
      p.scouts = [...way, ...way.slice(0, -1).reverse(), { x: g.x, z: g.z }]
      p.index = 0
    }
  }
  if (!p.adopted.includes('Sailing') || !p.coast.length) return
  if (!p.fleet && g.stock.wood >= 24 && g.stock.fibre >= 8) {
    g.stock.wood -= 24
    g.stock.fibre -= 8
    p.fleet = 1
    milestone(s, 'First ship', g.id)
    news(
      s,
      g,
      'exploration',
      'A sailing vessel launched',
      '24 timber and 8 fibre · ' + p.coast.length + ' shore approach cells',
      1,
    )
  }
  if (!p.fleet) return
  p.sailing += years * (28 + g.tasks[1] * 2) * (p.orbit ? 2 : 1)
  if (p.sailing < 30 || g.stock.food < 8) return
  for (const b of s.civic.societies) {
    if (
      !population(b) ||
      b.zone === g.zone ||
      !s.age.polities[b.id].fleet ||
      s.civic.links.some((l) => [l.a, l.b].includes(g.id) && [l.a, l.b].includes(b.id))
    )
      continue
    const port = s.age.polities[b.id].coast.at(-1),
      start = p.coast.at(-1)!
    if (!port || dist(port, start) > p.sailing * 4) continue
    const route = seaRoute(h, start, port)
    if (!route.length || route.length > p.sailing) continue
    const [a, z] = g.id < b.id ? [g, b] : [b, g]
    g.stock.food -= 8
    g.consumed += 8
    p.sailing = 0
    s.civic.links.push({
      a: a.id,
      b: z.id,
      since: seconds(s),
      trust: 0.5,
      trades: 0,
      path: a === g ? route : route.reverse(),
      sea: true,
    })
    const key = a.id * 100000 + z.id
    if (!s.civic.knownPairs.includes(key)) {
      s.civic.contacts++
      s.civic.knownPairs.push(key)
    }
    s.age.stats.expeditions++
    news(
      s,
      g,
      'exploration',
      'Sea passage to ' + b.name,
      route.length + ' navigable cells · 8 rations used',
      route.length,
      b,
    )
    break
  }
}
// Multi-source land flood fill. Per-site travel costs stop at disconnected slopes and water.
// Only the political range changes between censuses. Cache the terrain flood
// by root cell and Habitat, never by camera or society identity.
const routes = new WeakMap<Habitat, Map<number, { cell: number; cost: number }[]>>()
function reach(h: Habitat, root: Point) {
  let cache = routes.get(h)
  if (!cache) {
    cache = new Map()
    routes.set(h, cache)
  }
  const start = h.key(root)
  const saved = cache.get(start)
  if (saved) return saved
  const cells = [{ cell: start, cost: 0 }],
    seen = new Set([start])
  for (let i = 0; i < cells.length && cells.length < 1250; i++) {
    const { cell, cost } = cells[i]
    for (const d of h.dirs) {
      const next = cell + d
      if (seen.has(next) || !h.pass.has(next) || !h.link(cell, next)) continue
      seen.add(next)
      const p = h.center(next)
      cells.push({ cell: next, cost: cost + 1 + 1.4 * h.map.slope(p.x, p.z) })
    }
  }
  if (cache.size >= 160) cache.delete(cache.keys().next().value!)
  cache.set(start, cells)
  return cells
}
export function control(s: State, h: Habitat) {
  const a = s.age,
    hold = new Map<number, number>(),
    force = new Map<number, number>(),
    disputes = new Set<number>()
  for (const g of s.civic.societies) {
    if (!population(g) || g.route.length) continue
    const p = a.polities[g.id]
    for (const root of [g, ...p.colony.filter((v) => v.work >= 100)]) {
      const range =
        4 +
        Math.sqrt(population(g)) * 1.4 +
        (has(g, 'Hall') ? 4 : 0) +
        (p.adopted.includes('Law') ? 2 : 0)
      for (const { cell: k, cost } of reach(h, root)) {
        const v = range - cost
        if (v < 0) continue
        if (hold.has(k) && hold.get(k) !== g.id) disputes.add(k)
        if (v > (force.get(k) ?? -1)) {
          hold.set(k, g.id)
          force.set(k, v)
        }
      }
    }
  }
  for (const l of a.pairs)
    if (l.transfer > 0 && l.winner) {
      const loser = lookup(s, l.winner === l.a ? l.b : l.a)
      if (!loser) continue
      let remaining = l.transfer
      for (const k of disputes)
        if (hold.get(k) === loser.id && remaining > 0) {
          hold.set(k, l.winner)
          remaining--
        }
    }
  a.claims = Array.from(hold).flat()
  a.borders = Array.from(disputes)
}
export function relation(s: State, l: Contact) {
  let pair = s.age.pairs.find((p) => p.a === l.a && p.b === l.b)
  if (!pair) {
    pair = {
      a: l.a,
      b: l.b,
      trustA: l.trust,
      trustB: l.trust,
      grievance: 0,
      rivalry: 0,
      dependence: 0,
      status: 'Contact',
      since: s.tick,
      journal: [],
      war: 0,
      cooldown: 0,
      rounds: 0,
      losses: 0,
      winner: 0,
      transfer: 0,
      aid: 0,
      lastTrades: 0,
    }
    s.age.pairs.push(pair)
  }
  return pair
}
const supports = (s: State, g: Society, enemy: Society) =>
  s.age.pairs.some(
    (t) =>
      t.status === 'Alliance' &&
      [t.a, t.b].includes(g.id) &&
      ![t.a, t.b].includes(enemy.id) &&
      population(lookup(s, t.a === g.id ? t.b : t.a)!),
  )
function fight(s: State, p: Treaty, g: Society, o: Society, r: Random) {
  const b = g.stock,
    v = s.age.polities[g.id],
    troops = Math.min(Math.floor(g.adults * 0.32), Math.ceil(b.food / 2), Math.ceil(3 + b.tools * 2))
  const food = Math.min(b.food, troops * 0.65)
  b.food -= food
  g.consumed += food
  b.tools = Math.max(0, b.tools - troops * 0.065)
  v.defense = troops
  const ally = supports(s, g, o)
  if (ally) p.aid++
  return (
    (troops + Number(has(g, 'Bastion')) * 3) *
    (g.cohesion + 0.22) *
    (ally ? 1.36 : 1) *
    (v.people.some(c=>c.gift?.active?.kind==='Protective barriers'&&c.gift.active.end>=s.tick)?1.29:1) *
    r.range(0.59, 1.47)
  )
}
export function council(s: State, l: Contact, r: Random, years: number) {
  const a = lookup(s, l.a)!,
    b = lookup(s, l.b)!,
    p = relation(s, l),
    ra = s.age.polities[a.id],
    rb = s.age.polities[b.id]
  if (!population(a) || !population(b)) return
  const set = (status: string, reason: string) => {
    if (p.status === status) return
    p.status = status
    p.since = s.tick
    p.journal.unshift('Y' + (1 + Math.floor(s.tick / YEAR)) + ' · ' + status + ' · ' + reason)
    p.journal.length = Math.min(p.journal.length, 8)
    news(
      s,
      a,
      status === 'War' || status === 'Truce' ? 'conflict' : 'diplomacy',
      status + ' with ' + b.name,
      reason,
      p.rivalry,
      b,
    )
    if (['Alliance', 'Truce', 'War', 'Embargo'].includes(status)) {
      for (const [actor, other] of [
        [a, b],
        [b, a],
      ])
        note(
          s,
          actor,
          'conflict',
          status + ' with ' + other.name,
          reason,
          status === 'Truce'
            ? p.transfer + ' contested claims transferred'
            : status === 'War'
              ? 'Labour mobilised and trade suspended'
              : status === 'Embargo'
                ? 'Trade suspended'
                : 'Mutual defence and research exchange',
          s.serial,
        )
    }
  }
  const rivalry = clamp(
    (a.pressure + b.pressure) * 0.6 +
      (l.sea ? 0 : clamp((100 - dist(a, b)) / 95) * 0.62) +
      (ra.price + rb.price > 7 ? 0.24 : 0),
  )
  p.rivalry = rivalry
  p.dependence = clamp(p.dependence * Math.exp(-years) + 0.09 * Math.max(0, l.trades - p.lastTrades))
  p.lastTrades = l.trades
  const factor = Math.min(1, years * 9)
  const affinity = 1 - Math.abs(ra.tradition - rb.tradition)
  p.grievance = clamp(p.grievance + factor * (rivalry * 0.44 - 0.155 - p.dependence * 0.1))
  const attitude = (v: typeof ra, o: number) =>
    clamp(
      o +
        factor *
          (0.12 +
            affinity * 0.09 +
            p.dependence * 0.2 +
            (leader(v)?.empathy ?? 0) * 0.15 -
            rivalry * 0.53 -
            p.grievance * 0.28),
    )
  p.trustA = attitude(ra, p.trustA)
  p.trustB = attitude(rb, p.trustB)
  const trust = Math.min(p.trustA, p.trustB)
  l.trust = trust
  if (p.war) {
    // A normal observer sees the muster and the approach before the first loss.
    if (s.tick - p.war < 600) return
    const left = fight(s, p, a, b, r),
      right = fight(s, p, b, a, r)
    const winner = left > right ? a : b,
      loser = winner === a ? b : a
    p.rounds++
    if (loser.adults > 2 && r.next() < 0.69) {
      loser.adults--
      loser.deaths++
      p.losses++
    }
    loser.cohesion = clamp(loser.cohesion - 0.06)
    winner.cohesion = clamp(winner.cohesion - 0.012 * p.rounds)
    const damaged = loser.plots.find((q) => q.kind === 'Bastion' || q.kind === 'House')
    if (damaged) {
      const before = Math.min(costs[damaged.kind][3], damaged.work)
      damaged.work = Math.max(0, before - 18)
      damaged.damage = (damaged.damage ?? 0) + before - damaged.work
      if (before === costs[damaged.kind][3])
        note(
          s,
          loser,
          'decline',
          damaged.kind + ' damaged',
          'Conflict with ' + winner.name + ' · round ' + p.rounds,
          '18 work lost · repairs required',
        )
    }
    if (p.rounds >= 6 || Math.min(left, right) < 1 || Math.min(a.cohesion, b.cohesion) < 0.32) {
      p.winner = winner.id
      p.transfer = 0
      for (let i = 0; i < s.age.claims.length && p.transfer < 32; i += 2)
        if (s.age.claims[i + 1] === loser.id && s.age.borders.includes(s.age.claims[i])) {
          p.transfer++
          s.age.claims[i + 1] = winner.id
        }
      s.age.stats.borders += p.transfer
      const migrants = Math.max(0, Math.min(2, loser.adults - 2))
      loser.adults -= migrants
      winner.adults += migrants
      set(
        'Truce',
        winner.name +
          ' held the field · ' +
          p.losses +
          ' deaths · ' +
          migrants +
          ' displaced · ' +
          p.rounds +
          ' rounds',
      )
      s.age.conflicts.unshift({
        x: l.path[p.front ?? 0]?.x ?? loser.x,
        z: l.path[p.front ?? 0]?.z ?? loser.z,
        front: p.front,
        taken: p.transfer,
        road: l.path.length <= 256 ? l.path.map(({ x, z }) => ({ x, z })) : undefined,
        a: a.id,
        b: b.id,
        start: p.war,
        end: s.tick,
        losses: p.losses,
        winner: winner.id,
      })
      s.age.conflicts = s.age.conflicts.slice(0, 96)
      p.war = 0
      // Reconstruction ties up the same people and stores needed for renewed attacks.
      p.fatigue = Math.min(
        48,
        (p.fatigue ?? 0) * 0.65 +
          3 +
          p.losses * 2 +
          (6 - Math.min(6, p.rounds)) * 0.6 +
          p.transfer * 0.14,
      )
      p.cooldown = s.tick + Math.ceil(YEAR * (p.fatigue + 4 + 6 * (2 - a.cohesion - b.cohesion)))
      p.grievance *= 0.35
      p.trustA = p.trustB = l.trust = 0.34
      ra.defense = rb.defense = 0
    }
    return
  }
  if (s.tick < p.cooldown) {
    p.grievance = Math.max(0, p.grievance - factor * 0.23)
    return
  }
  if (p.fatigue) p.fatigue *= Math.exp(-years * 0.025)
  if (trust > 0.8 && rivalry < 0.36 && l.trades > 0) {
    if (p.status !== 'Alliance') {
      s.age.stats.alliances++
      milestone(s, 'First alliance', a.id)
    }
    set('Alliance', l.trades + ' deliveries · ' + Math.round(trust * 100) + '% mutual trust')
    const shift = (ra.tradition - rb.tradition) * 0.01
    ra.tradition -= shift
    rb.tradition += shift
    for (const [from, to] of [
      [ra, rb],
      [rb, ra],
    ]) {
      const k = from.adopted.find((k) => !to.concepts.includes(k)),
        i = ideas.findIndex((t) => t[0] === k)
      if (i >= 0 && to.practice.length)
        to.practice[i] = Math.min(ideas[i][2], to.practice[i] + 0.7 * factor)
    }
  } else if (trust < 0.24) {
    set(
      'Embargo',
      'Competition ' +
        Math.round(100 * rivalry) +
        '% · grievances ' +
        Math.round(100 * p.grievance) +
        '%',
    )
    if (
      !l.sea &&
      p.grievance > 0.58 &&
      rivalry > 0.49 + (p.fatigue ?? 0) * 0.007 &&
      (p.status !== 'Embargo' ||
        !p.fatigue ||
        (Math.min(a.cohesion, b.cohesion) > 0.49 && Math.min(a.stock.food, b.stock.food) > 3)) &&
      Math.min(a.adults, b.adults) >= 5 &&
      Math.max(a.stock.food, b.stock.food) > 4 &&
      Math.max(leader(ra)?.courage ?? 0, leader(rb)?.courage ?? 0) + rivalry > 0.95
    ) {
      p.war = Math.max(1, s.tick)
      const strength = (g: Society) => Math.sqrt(Math.max(1, g.adults)) * g.cohesion + 1
      p.front = Math.floor(
        Math.max(0, l.path.length - 1) * clamp(strength(a) / (strength(a) + strength(b)), 0.29, 0.71),
      )
      p.rounds = p.losses = p.aid = 0
      s.age.stats.wars++
      milestone(s, 'First war', a.id)
      set(
        'War',
        'Embargo failed · rivalry ' +
          Math.round(rivalry * 100) +
          '% · trust ' +
          Math.round(trust * 100) +
          '%',
      )
    }
  } else if (trust > 0.52 && p.status !== 'Alliance')
    set('Trade pact', 'Mutual trust ' + Math.round(trust * 100) + '%')
  else if (trust < 0.42 && p.status === 'Alliance')
    set('Rivalry', 'Trust fell to ' + Math.round(trust * 100) + '%')
}
