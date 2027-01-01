import { clamp, dist, type Point, type Random } from '../world/math'
import { charter, compact, milestone } from './age'
import { ledger, note } from './continuity'
import type { Habitat } from './grid'
import { type State, seconds } from './model'
import { housing, proposals } from './projects'
import { trail } from './regions'
import { complete, costs, crafts, goods, has, news, population, type Society } from './society'
import { capability, homes, lot, renewal } from './urban'

export function viable(h: Habitat, p: Point, tolerance = 0.75) {
  const { x, z } = p,
    y = h.map.height(x, z)
  if (!h.walk(x, z) || h.map.slope(x, z) > 0.31) return false
  for (const dx of [-2, 0, 2])
    for (const dz of [-2, 0, 2]) {
      if (!h.walk(x + dx, z + dz) || Math.abs(h.map.height(x + dx, z + dz) - y) > tolerance) return false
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
    if (
      !viable(h, p, 0.63) ||
      map.zone(x, z) !== zone ||
      !h.shoreline(p) ||
      (away && dist(away, p) < 32)
    )
      continue
    let separation = 120
    for (const g of s.civic.societies) if (population(g)) separation = Math.min(separation, dist(g, p))
    if (separation < 34 || s.civic.ruins.some((b) => dist(b, p) < 13)) continue
    // Mature districts can extend well beyond their centre. A camp on an
    // occupied peripheral lot could never place its first structure.
    if (
      s.civic.societies.some((other) => {
        const incoming = other.route.at(-1)
        return (
          (incoming && dist(incoming, p) < 13) ||
          other.plots.some((b) => dist(b, p) < 9) ||
          s.age.polities[other.id]?.colony.some((b) => dist(b, p) < 9)
        )
      })
    )
      continue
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
  const l = ledger(s, g)
  news(
    s,
    g,
    'civilisation',
    parent ? 'Separated from ' + parent.name : 'Founder band',
    population(g) + ' people · ' + (parent ? 'crowding and surplus' : 'seeking freshwater and shelter'),
    population(g),
    parent,
  )
  if (parent) {
    note(
      s,
      parent,
      'split',
      'Separated from ' + g.name,
      'Pressure ' +
        Math.round(parent.pressure * 100) +
        '% · ' +
        parent.plots.length +
        ' occupied or reserved plots',
      g.adults + ' adults and 24% of reserves departed',
      s.serial,
    )
    note(
      s,
      g,
      'split',
      'New community from ' + parent.name,
      g.adults + ' settlers inherited ' + l.known.length + ' techniques',
      'No infrastructure moved · ' + g.stock.food.toFixed(1) + ' food carried',
      s.serial,
    )
  }
}
export function abandon(s: State, g: Society) {
  const l = ledger(s, g),
    pol = s.age.polities[g.id]
  const loss =
    g.plots.filter(complete).length +
    ' occupied sites · ' +
    pol.colony.length +
    ' outposts · ' +
    pol.fleet +
    ' ships'
  const reason = population(g)
    ? 'Relocation · pressure ' +
      Math.round(g.pressure * 100) +
      '% · water ' +
      Math.round(g.water * 100) +
      '% · ' +
      g.stock.food.toFixed(1) +
      ' food'
    : 'No surviving members · ' + g.deaths + ' deaths'
  l.blocked = l.selected = ''
  l.proposals = []
  g.retrySite = 0
  const event = s.serial
  if (g.plots.length) {
    s.civic.ruins.push(...g.plots.filter(complete).map((p) => ({ ...p, abandoned: s.tick })))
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
  note(
    s,
    g,
    'decline',
    'Abandonment',
    reason,
    loss + ' left behind · ' + l.known.length + ' techniques recorded',
    s.serial > event ? s.serial : undefined,
  )
  pol.colony = []
  pol.power = 0
  pol.defense = 0
  pol.fleet = 0
  pol.coast = []
  pol.scouts = []
  pol.index = 0
  for (const l of s.age.pairs)
    if (l.a === g.id || l.b === g.id) {
      l.war = 0
      l.transfer = 0
      l.status = 'Separated'
      l.journal.unshift('Site abandoned · contact lost at tick ' + s.tick)
      l.journal.length = Math.min(8, l.journal.length)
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
// The terrain and obstacle grid live as long as this habitat. A site search
// visits many lots. Share one bounded land flood across all candidate buildings.
const basins = new WeakMap<Habitat, Map<number, Set<number>>>()
function reachable(h: Habitat, g: Society) {
  const k = h.key(g)
  if (!basins.has(h)) basins.set(h, new Map())
  const index = basins.get(h)!
  const cached = index.get(k)
  if (cached) return cached
  const seen = new Set([k])
  for (const cell of seen) {
    if (seen.size >= 4200) break
    for (const d of h.dirs) {
      const q = cell + d
      if (!seen.has(q) && h.pass.has(q) && h.link(cell, q)) seen.add(q)
    }
  }
  if (index.size >= 48) index.clear()
  index.set(k, seen)
  return seen
}
function plan(s: State, h: Habitat, g: Society) {
  const l = ledger(s, g)
  l.selected = ''
  if (g.water < 0.14 || g.pressure > 0.62) {
    l.blocked =
      'Unsafe to expand · water ' +
      Math.round(g.water * 100) +
      '% · pressure ' +
      Math.round(g.pressure * 100) +
      '%'
    return
  }
  if (g.plots.length >= 256) {
    l.blocked = 'District capacity reached'
    return
  }
  if ((g.retrySite ?? 0) > s.tick) return
  const candidates = proposals(s, g)
  const choice = candidates.find((q) => !q.missing)
  if (!choice) return
  let { kind } = choice

  const taken: Point[] = [...s.civic.ruins, ...(s.age.realm?.myth.monuments ?? [])]
  for (const other of s.civic.societies) {
    const district = s.age.polities[other.id]
    taken.push(
      ...other.plots,
      ...district.colony,
      ...(district.kin?.graves.filter((d) => d.recorded) ?? []),
    )
    const arrived = other.route.at(-1)
    if (arrived) taken.push(arrived)
    else if (other !== g && !other.plots.length && population(other)) taken.push(other)
  }
  const fit = (p: Point) => reachable(h, g).has(h.key(p)) && viable(h, p)
  let site = lot(g, kind, h.map, taken, fit)
  if (!site && kind === 'Field') {
    const backup = candidates.find((q) => !q.missing && q.kind !== 'Field')
    if (backup) {
      l.blocked = 'Field needs a fertile site'
      kind = backup.kind
      site = lot(g, kind, h.map, taken, fit)
    }
  }
  // When the original district fills, a council can fund smaller staggered
  // parcels. New streets require labour, construction supplies and a viable
  // approach. Building up the public reserve competes with trade and wages.
  const pol = s.age.polities[g.id]
  let works = 0,
    labourTools = 0,
    streetCost = 0,
    recourse = ''
  if (!site && g.crafts.includes('Masonry') && pol.adopted.includes('Cartage') && has(g, 'Hut')) {
    const communal = !has(g, 'Market')
    const tools = communal ? 1.5 : 0.5
    const viablePlans = candidates.filter((q) => !q.missing)
    // Try the highest-ranked affordable project, then a non-field
    // alternative where soil fertility alone prevented cultivation.
    for (const proposal of viablePlans) {
      const [wood, stone, fibre] = costs[proposal.kind]
      const needs =
        wood + 6 > g.stock.wood ||
        stone + 2 > g.stock.stone ||
        fibre + 3 > g.stock.fibre ||
        g.stock.tools < tools
      if (needs) {
        if (!recourse)
          recourse =
            proposal.kind +
            ' infill needs ' +
            (wood + 6) +
            ' timber, ' +
            (stone + 2) +
            ' stone, ' +
            (fibre + 3) +
            ' fibre and ' +
            tools +
            ' tools'
        continue
      }
      const candidate = lot(g, proposal.kind, h.map, taken, fit, true)
      if (!candidate) {
        if (proposal.kind === 'Field') continue
        break
      }
      const price = communal ? 0 : Math.ceil(25 + dist(g, candidate) * 2.4 + g.plots.length * 1.35)
      if (pol.treasury < price) {
        recourse =
          proposal.kind +
          ' street needs ' +
          price +
          ' public funds · ' +
          Math.floor(pol.treasury) +
          ' held'
        break
      }
      streetCost = price
      works = 11
      labourTools = tools
      kind = proposal.kind
      site = candidate
      break
    }
  }
  let replace = -1
  if (!site) {
    // Landlocked towns can invest in infill when existing homes and serviced
    // outposts can rehouse the occupants. Never consume a monument or the first hut.
    const expansion = candidates.find(
      (q) =>
        !q.missing &&
        !['House', 'Hut', 'Field', 'Granary', 'Camp'].includes(q.kind) &&
        !g.plots.some((b) => b.kind === q.kind),
    )
    const index = g.plots.findIndex((b) => b.kind === 'House' && complete(b))
    const beds = housing(g) + 18 * s.age.polities[g.id].colony.filter((q) => q.work >= 100).length
    const displaced = 9 + Math.max(0, (g.plots[index]?.design ?? 1) - 3) * 4
    if (index >= 0 && expansion && beds - displaced >= population(g)) {
      const old = g.plots[index]
      replace = index
      kind = expansion.kind
      site = { x: old.x, z: old.z }
      note(
        s,
        g,
        'renewal',
        'House converted to ' + kind,
        'No vacant serviced sites · ' + beds + ' housing places',
        displaced + ' places retired · ' + population(g) + ' residents rehoused locally',
      )
    } else if (expansion && g.crafts.includes('Masonry')) {
      // Concentrate production on the remaining serviced sites. Retain a
      // working example of every essential service. Retiring duplicates
      // lowers storage or productive capacity in the same economic model.
      const duplicate = g.plots.findIndex(
        (b) =>
          ['Workshop', 'Market'].includes(b.kind) &&
          g.plots.filter((q) => q.kind === b.kind && complete(q)).length >= 2,
      )
      if (duplicate >= 0) {
        replace = duplicate
        const old = g.plots[replace]
        site = { x: old.x, z: old.z }
        kind = expansion.kind
        note(
          s,
          g,
          'renewal',
          old.kind + ' converted to ' + kind,
          'No vacant serviced sites',
          'Trade and production concentrated at remaining sites',
        )
      }
    }
  }
  if (!site) {
    l.blocked = recourse || kind + ' needs viable land with street access'
    l.selected = ''
    g.retrySite = s.tick + 21600 * 3
    return
  }
  const [wood, stone, fibre] = costs[kind],
    stock = g.stock
  l.selected = kind
  if (works) {
    stock.wood -= 6
    stock.stone -= 2
    stock.fibre -= 3
    stock.tools -= labourTools
    pol.treasury -= streetCost
  }
  stock.wood -= wood
  stock.stone -= stone
  stock.fibre -= fibre
  const plot: import('./society').Plot = {
    ...site,
    kind,
    work: 0,
    crop: 0,
    visits: 0,
    design: capability(s, g),
    started: s.tick,
    invested: wood + stone + fibre + works,
  }
  const investment = Math.min(pol.treasury, pol.legitimacy * plot.invested! * 0.08)
  pol.treasury -= investment
  plot.work = Math.min(costs[kind][3] * 0.12, investment * 2)
  note(
    s,
    g,
    'project',
    kind + (works ? ' infill commissioned' : ' commissioned'),
    (works ? 'District full · ' : '') + candidates.find((q) => q.kind === kind)!.reason,
    plot.invested +
      ' materials · ' +
      (streetCost + investment).toFixed(1) +
      ' public funds · ' +
      (works ? labourTools + ' tools · ' : '') +
      g.tasks[2] +
      ' builders',
  )
  if (works) {
    news(
      s,
      g,
      'settlement',
      'New street for ' + kind,
      'No vacant primary sites · 11 materials and ' + labourTools + ' tools invested in access',
      streetCost,
    )
    l.entries[0].event = s.serial
  }
  if (replace >= 0) g.plots[replace] = plot
  else g.plots.push(plot)
  return plot
}
export function construct(s: State, h: Habitat, g: Society, _r: Random, builders: number) {
  if (!builders) return
  const unfinished = g.plots.find((p) => !complete(p))
  const target = capability(s, g)
  const urban = target >= 6 && g.plots.some((p) => homes(p) && (p.design ?? target) < target - 1)
  const plot =
    unfinished ??
    (urban ? renewal(s, g, builders) : undefined) ??
    plan(s, h, g) ??
    renewal(s, g, builders)
  if (!plot) return
  const l = ledger(s, g)
  l.selected = plot.kind
  if (!unfinished && plot.previous !== undefined) {
    l.selected = 'Renew ' + plot.kind
    l.blocked = ''
    note(
      s,
      g,
      'renewal',
      plot.kind + ' renewal',
      'Existing design ' + plot.previous + ' · capability ' + target,
      'Lot retained · ' + plot.invested + ' lifetime materials',
    )
  }
  g.priority = 'Building ' + plot.kind.toLowerCase()
  plot.work += builders * (g.stock.tools > 0 ? 1.3 : 1)
  const before = s.serial
  if (complete(plot)) {
    l.selected = ''
    const repair = !!plot.damage
    note(
      s,
      g,
      'completion',
      plot.kind + (repair ? ' repaired' : ' completed'),
      costs[plot.kind][3] + ' work · ' + g.tasks[2] + ' builders',
      g.plots.filter(complete).length + ' completed structures',
    )
    plot.work = costs[plot.kind][3]
    s.age.stats.construction++
    plot.finished = s.tick
    if (plot.damage) plot.damage = 0
    if (
      plot.previous !== undefined &&
      !g.plots.some((b) => b !== plot && b.design === plot.design && b.renewals)
    )
      news(
        s,
        g,
        'settlement',
        'Homes rebuilt',
        'Redevelopment · ' + plot.invested + ' material units committed',
        plot.design ?? 0,
      )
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
  if (s.serial > before && l.entries[0]?.kind === 'completion' && l.entries[0].tick === s.tick)
    l.entries[0].event = s.serial
}
