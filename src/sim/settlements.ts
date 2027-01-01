import { charter, compact, projects, developed, milestone } from './age'
import { clamp, dist, type Point, type Random } from '../world/math'
import type { Habitat } from './grid'
import { seconds, type State } from './model'
import { trail } from './regions'
import {
  complete,
  costs,
  crafts,
  goods,
  has,
  news,
  population,
  type Society,
  type Structure,
} from './society'

export function viable(h: Habitat, p: Point) {
  const { x, z } = p,
    y = h.map.height(x, z)
  if (!h.walk(x, z) || h.map.slope(x, z) > 0.31) return false
  for (const dx of [-2, 0, 2])
    for (const dz of [-2, 0, 2]) {
      if (!h.walk(x + dx, z + dz) || Math.abs(h.map.height(x + dx, z + dz) - y) > 0.63) return false
    }
  return true
}
function choose(s: State, h: Habitat, r: Random, zone: number, away?: Society) {
  let best: Point | undefined,
    score = -Infinity
  const { map } = h
  const origin = map.atlas?.continents[zone].lake ?? map.lake
  for (let i = 0; i < 190; i++) {
    const a = r.range(0, 6.283),
      d = r.range(28, 84)
    const p = h.center(
      h.key({ x: origin.x + d * Math.sin(a), z: origin.z + d * Math.cos(a) + r.range(0, 36) }),
    )
    const { x, z } = p
    if (!viable(h, p) || map.zone(x, z) !== zone || !h.shoreline(p) || (away && dist(away, p) < 32))
      continue
    let separation = 120
    for (const g of s.civic.societies) if (population(g)) separation = Math.min(separation, dist(g, p))
    if (separation < 34 || s.civic.ruins.some((b) => dist(b, p) < 13)) continue
    const water = map.basin(x, z),
      c = s.civic.climates[zone]
    // Prefer connected valleys over isolated shelves.
    const corridor = s.civic.societies.some(
      (g) => g.zone === zone && population(g) && trail(h, g, p).length,
    )
    const scoreHere =
      (corridor ? 0.62 : 0) +
      map.fertility(x, z) +
      s.food[h.key(p)] * 0.4 +
      clamp(separation / 76) * 0.43 +
      map.wet(x, z) * 0.27 +
      0.26 * map.slope(x + 7, z + 6) -
      map.slope(x, z) * 1.6 -
      Math.abs(water - 11) * 0.018 -
      (water < 7 ? c.water * 0.58 : 0) -
      Math.abs(map.temperature(x, z) + c.heat - 0.53) * 0.4 +
      r.range(0, 0.24)
    if (scoreHere > score) {
      best = p
      score = scoreHere
    }
  }
  return best
}
export function found(s: State, h: Habitat, r: Random, zone: number, parent?: Society) {
  const c = s.civic
  compact(s)
  if (c.societies.filter(population).length >= 32 || c.societies.length >= 64) return
  const p = choose(s, h, r, zone, parent)
  if (!p) return
  const path = parent ? trail(h, parent, p) : []
  if (parent && !path.length) return
  const id = s.age.next
  const syllables = [
    'Am',
    'Ka',
    'Va',
    'Lor',
    'Se',
    'Osh',
    'Nim',
    'Ha',
    'Tal',
    'Aru',
    'Ir',
    'Yu',
    'Or',
    'Kyr',
    'Ma',
    'Sha',
  ]
  const name =
    syllables[(id + s.seed) % 16] +
    ['iri', 'eth', 'ora', 'eni', 'aru', 'ala', 'ori', 'esh'][Math.floor(r.next() * 8)]
  const start = parent ?? p
  const g: Society = {
    id,
    name,
    color: [
      0x62ebc2, 0xffb75b, 0xbcacff, 0xff8883, 0x6bcaff, 0xe8da7b, 0x8be586, 0xf99ece, 0x59dfed, 0xd8a275,
      0x9baeff, 0xc5e697, 0xedadcc, 0x88c8bc, 0xcf9eff, 0xefa58a,
    ][(id - 1) % 16],
    since: seconds(s),
    x: start.x,
    z: start.z,
    zone,
    children: parent ? 0 : 5,
    adults: parent ? 12 : Math.floor(r.range(15, 24)),
    elders: parent ? 0 : 2,
    births: 0,
    deaths: 0,
    water: c.climates[zone].water,
    soil: h.map.fertility(p.x, p.z),
    stock: { food: 36, wood: 0, stone: 0, fibre: 0, tools: 1 },
    curiosity: r.range(0.68, 1.38),
    openness: r.range(0.55, 1.23),
    explored: 5,
    cohesion: r.range(0.66, 0.94),
    pressure: 0,
    plots: [],
    route: path,
    tasks: [0, 0, 0, 0],
    priority: 'Surveying land',
    crafts: parent ? [...parent.crafts] : [],
    learning: crafts.map(() => 0),
    tracked: false,
    produced: 0,
    consumed: 0,
    spoiled: 0,
    harvest: 0,
    arrived: seconds(s),
  }
  if (parent) {
    parent.adults -= g.adults
    for (const k of goods) {
      g.stock[k] = parent.stock[k] * 0.24
      parent.stock[k] -= g.stock[k]
    }
  } else c.founders += population(g)
  c.societies.push(g)
  charter(s, g, parent)
  news(
    s,
    g,
    'civilisation',
    parent ? 'Separated from ' + parent.name : 'Founder band',
    population(g) + ' people · ' + (parent ? 'crowding and surplus' : 'seeking freshwater and shelter'),
    population(g),
    parent,
  )
}
export function abandon(s: State, g: Society) {
  if (g.plots.length) {
    s.civic.ruins.push(...g.plots.filter(complete))
    s.civic.ruins = s.civic.ruins.slice(-120)
    s.civic.abandoned++
    news(
      s,
      g,
      'settlement',
      'Site abandoned',
      g.plots.filter(complete).length + ' structures left · ' + population(g) + ' survivors',
      g.plots.length,
    )
    g.plots = []
  }
  const pol = s.age.polities[g.id]
  pol.colony = []
  pol.fleet = 0
  pol.coast = []
  pol.scouts = []
  pol.index = 0
  for (const l of s.age.pairs)
    if (l.a === g.id || l.b === g.id) {
      l.war = 0
      l.status = 'Separated'
    }
  s.civic.links = s.civic.links.filter((l) => l.a !== g.id && l.b !== g.id)
}
export function relocate(s: State, h: Habitat, g: Society, r: Random) {
  const target = choose(s, h, r, g.zone, g)
  if (!target) return
  const path = trail(h, g, target)
  if (!path.length) return
  abandon(s, g)
  g.route = path
  g.pressure = 0.18
  s.civic.migrations++
  news(
    s,
    g,
    'migration',
    'Seeking a new basin',
    'Sustained pressure · stores ' +
      g.stock.food.toFixed(1) +
      ' · water ' +
      Math.round(g.water * 100) +
      '%',
    path.length,
  )
}
function plan(s: State, h: Habitat, g: Society, r: Random) {
  const n = population(g)
  const knows = (c: (typeof crafts)[number]) => g.crafts.includes(c)
  const count = (k: Structure) => g.plots.filter((p) => p.kind === k).length
  if (g.plots.length >= 56 || g.water < 0.14 || g.pressure > 0.62) return
  let kind: Structure
  if (!has(g, 'Camp')) kind = 'Camp'
  else if (!has(g, 'Hut')) kind = 'Hut'
  else if (knows('Agriculture') && g.soil > 0.39 && count('Field') < Math.min(4, Math.ceil(n / 28)))
    kind = 'Field'
  else if (knows('Joinery') && !has(g, 'Granary')) kind = 'Granary'
  else if (knows('Toolmaking') && !has(g, 'Workshop')) kind = 'Workshop'
  else if (knows('Masonry') && !has(g, 'Well') && g.soil > 0.35) kind = 'Well'
  else if (knows('Masonry') && n >= 32 && !has(g, 'Hall')) kind = 'Hall'
  else if (
    has(g, 'Hall') &&
    s.civic.links.some((l) => (l.a === g.id || l.b === g.id) && l.trades > 0) &&
    !has(g, 'Market')
  )
    kind = 'Market'
  else if (count('Hut') + count('House') < Math.min(3, Math.ceil(n / 8)))
    kind = knows('Joinery') ? 'House' : 'Hut'
  else {
    const project = (Object.keys(projects) as Structure[]).find(
      (k) => developed(s, g, projects[k]!) && !has(g, k),
    )
    if (project) kind = project
    else if (count('House') < Math.min(11, Math.floor(n / 12))) kind = 'House'
    else return
  }
  const [wood, stone, fibre] = costs[kind],
    stock = g.stock
  if (stock.wood < wood || stock.stone < stone || stock.fibre < fibre) return
  const taken = [...s.civic.ruins, ...s.civic.societies.flatMap((g) => g.plots)]
  for (let i = 0; i < 52; i++) {
    const a = r.next() * 6.283,
      d =
        kind === 'Camp'
          ? 0
          : r.range(kind === 'Field' ? 9 : 5, 13 + i * 0.46 + Math.max(0, g.plots.length - 10) * 0.47)
    const p = { x: g.x + Math.cos(a) * d, z: g.z + Math.sin(a) * d }
    if (
      !viable(h, p) ||
      taken.some((b) => dist(p, b) < 5.6) ||
      (kind === 'Field' && h.map.fertility(p.x, p.z) < 0.36)
    )
      continue
    stock.wood -= wood
    stock.stone -= stone
    stock.fibre -= fibre
    const plot = { ...p, work: 0, kind, crop: 0, visits: 0 }
    g.plots.push(plot)
    return plot
  }
}
export function construct(s: State, h: Habitat, g: Society, r: Random, builders: number) {
  if (!builders) return
  const plot = g.plots.find((p) => !complete(p)) ?? plan(s, h, g, r)
  if (!plot) return
  g.priority = 'Building ' + plot.kind.toLowerCase()
  plot.work += builders * (g.stock.tools > 0 ? 1.3 : 1)
  if (complete(plot)) {
    s.age.stats.construction++
    if (['Temple', 'Library', 'Observatory'].includes(plot.kind)) {
      milestone(s, plot.kind, g.id)
      news(
        s,
        g,
        'culture',
        plot.kind + ' completed',
        builders + ' builders · ' + costs[plot.kind][1] + ' stone · ' + costs[plot.kind][3] + ' work',
        plot.work,
      )
    }
    if (plot.kind === 'Hut') milestone(s, 'Permanent settlement', g.id)
  }
  if (
    complete(plot) &&
    !['Temple', 'Library', 'Observatory'].includes(plot.kind) &&
    g.plots.filter((p) => p.kind === plot.kind).length === 1
  )
    news(
      s,
      g,
      'settlement',
      plot.kind === 'Hut' ? 'Permanent settlement' : plot.kind + ' established',
      population(g) + ' inhabitants · ' + costs[plot.kind][3] + ' construction work',
      g.plots.length,
    )
}
