import { clamp, dist, Random } from '../world/math'
import type { Habitat } from './grid'
import { seconds, type State } from './model'
import { trail } from './regions'
import { abandon, construct, found, relocate } from './settlements'
import { crafts, goods, news, has, complete, population, type Society, type Good } from './society'

function discover(s: State, g: Society, r: Random) {
  const knows = (k: (typeof crafts)[number]) => g.crafts.includes(k)
  const b = g.stock
  const practice = [
    b.wood > 1,
    b.stone > 2,
    knows('Toolmaking') && has(g, 'Hut'),
    has(g, 'Hut') && g.soil > 0.38 && g.water > 0.35,
    knows('Fire') && b.food > population(g),
    has(g, 'Field') && knows('Toolmaking'),
    has(g, 'Workshop') && b.stone > 8,
  ]
  for (const [j, k] of crafts.entries()) {
    if (knows(k) || !practice[j]) continue
    g.learning[j] += Math.sqrt(g.adults) * g.curiosity * g.cohesion * r.range(0.16, 1.55)
    if (g.learning[j] > [37, 67, 108, 147, 105, 186, 190][j] && r.next() < 0.16) {
      g.crafts.push(k)
      news(
        s,
        g,
        'discovery',
        k + ' discovered',
        'Local practice · ' + g.adults + ' working adults',
        g.learning[j],
      )
    }
  }
}
function gather(s: State, h: Habitat, g: Society, r: Random, workers: number) {
  const k = h.key(g)
  let need = workers * 0.076
  const max = need
  for (let i = 0; i < 10 && need > 0; i++) {
    const cell = k + Math.floor(r.range(-4, 5)) + Math.floor(r.range(-4, 5)) * h.n
    if (!h.pass.has(cell)) continue
    const amount = Math.min(need, s.food[cell])
    s.food[cell] -= amount
    need -= amount
  }
  return (max - need) * 5 * (0.56 + 0.44 * g.water) * (g.stock.tools > 0 ? 1.12 : 1)
}
function demography(s: State, g: Society, r: Random, deficit: number) {
  const n = population(g)
  const housed = g.plots.filter((p) => complete(p) && ['Hut', 'House'].includes(p.kind)).length * 10 + 12
  if (g.children && r.next() < g.children * 0.011) {
    g.children--
    g.adults++
  }
  if (g.adults && r.next() < g.adults * 0.0017) {
    g.adults--
    g.elders++
  }
  if (
    g.adults > 2 &&
    deficit === 0 &&
    g.stock.food > n * 0.52 &&
    r.next() < g.adults * 0.006 * g.cohesion * clamp(housed / n, 0.2, 1)
  ) {
    g.children++
    g.births++
  }
  if (g.elders && r.next() < g.elders * 0.009) {
    g.elders--
    g.deaths++
  }
  if (
    population(g) &&
    r.next() < deficit * 0.34 + (has(g, 'Camp') ? 0.004 : 0.012) + Math.max(0, n - 64) * 0.002
  ) {
    if (g.elders) g.elders--
    else if (g.children) g.children--
    else g.adults--
    g.deaths++
  }
  if (!population(g)) {
    abandon(s, g)
    news(
      s,
      g,
      'extinction',
      'Society lost',
      'No surviving members · ' + g.deaths + ' recorded deaths',
      0,
    )
  }
}
function work(s: State, h: Habitat, g: Society, r: Random) {
  const n = population(g)
  if (!n) return
  const c = s.civic,
    climate = c.climates[g.zone],
    b = g.stock
  if (g.route.length) {
    const p = g.route.shift()!
    g.x = p.x
    g.z = p.z
    g.priority = 'Migrating'
    if (!g.route.length) {
      g.arrived = seconds(s)
      g.explored = 6
      news(
        s,
        g,
        'migration',
        'Reached new land',
        n + ' arrived · ' + b.food.toFixed(1) + ' food in reserve',
        n,
      )
    }
  }
  const { x, z } = g
  g.soil = h.map.fertility(x, z)
  g.water = clamp(climate.water * 1.27 + 0.24 - h.map.basin(x, z) * 0.011 + (has(g, 'Well') ? 0.22 : 0))
  const flood = climate.condition === 'Flooding' && h.map.basin(x, z) < 13
  const climateCost = (climate.condition === 'Heatwave' ? 0.21 : 0) + (flood ? 0.26 : 0)
  const fields = g.plots.filter((p) => p.kind === 'Field' && complete(p))
  const available = g.adults
  const farm = Math.min(fields.length * 3, Math.floor(available * 0.32))
  const collect = Math.min(
    available - farm,
    Math.ceil(available * (b.food < n ? 0.61 : b.food < n * 1.8 ? 0.4 : 0.24)),
  )
  const build = g.route.length ? 0 : Math.floor((available - collect - farm) * 0.47)
  const supply = available - collect - farm - build
  g.tasks = [collect, supply, build, farm]
  g.priority = b.food < n ? 'Seeking food' : fields.length ? 'Tending fields' : 'Gathering materials'
  let food = gather(s, h, g, r, collect)
  const forest = clamp(h.map.wet(x, z) * 1.5 + 0.19)
  const extraction = supply * 0.39 * s.config.resources
  b.wood = Math.min(86, b.wood + extraction * forest)
  b.stone = Math.min(80, b.stone + extraction * (0.29 + h.map.slope(x + 6, z + 8)))
  b.fibre = Math.min(64, b.fibre + extraction * (0.29 + forest * 0.34))
  if (g.crafts.includes('Toolmaking') && b.tools < 3 && b.wood >= 2 && b.stone >= 2 && supply) {
    b.stone -= 2
    b.wood -= 2
    b.tools += has(g, 'Workshop') ? 3 : 1
  }
  b.tools = Math.max(0, b.tools - available * 0.004)
  for (const p of fields) {
    p.crop +=
      (clamp(g.water + (g.crafts.includes('Irrigation') ? 0.32 : 0.05) - climateCost) * g.soil * farm) /
      (3 * fields.length)
    if (p.crop >= 14) {
      p.crop -= 14
      food += 33
      g.harvest += 33
      if (g.harvest === 33)
        news(s, g, 'economy', 'First harvest', '33 cultivated food added to stores', 33)
    }
  }
  b.food += food
  g.produced += food
  const need = n * 0.092 * (1 + climateCost) * (g.crafts.includes('Fire') ? 0.91 : 1)
  const dinner = Math.min(need, b.food)
  b.food -= dinner
  g.consumed += dinner
  const spoil = Math.max(
    b.food * (g.crafts.includes('Preservation') ? 0.001 : 0.005),
    b.food - (has(g, 'Granary') ? 174 : 62),
  )
  b.food -= spoil
  g.spoiled += spoil
  const deficit = clamp(1 - dinner / need + Math.max(0, 0.33 - g.water) * 2 + (flood ? 0.45 : 0))
  g.pressure = clamp(g.pressure * 0.943 + deficit * 0.094 + Math.max(0, n - 54) * 0.001)
  g.cohesion = clamp(
    g.cohesion + 0.004 + (has(g, 'Hall') ? 0.004 : 0) - 0.027 * deficit - 0.003 * g.pressure,
  )
  demography(s, g, r, deficit)
  if (!population(g) || g.route.length) return
  if (g.pressure > 0.64 && seconds(s) - g.arrived > 110 && r.next() < 0.2) relocate(s, h, g, r)
  if (g.route.length) return
  if (g.pressure > 0.3 && g.adults > 34 && b.food > n && r.next() < 0.02) found(s, h, r, g.zone, g)
  discover(s, g, r)
  construct(s, h, g, r, build)
  g.explored = Math.min(92, g.explored + g.openness * (0.24 + supply * 0.09))
  for (const p of g.plots) {
    const visits = !complete(p)
      ? build
      : p.kind === 'Field'
        ? farm
        : Math.floor((supply + collect) / Math.max(1, g.plots.length))
    p.visits = Math.min(100, p.visits + visits)
  }
}
export function dispatch(
  s: State,
  from: Society,
  to: Society,
  good: Good,
  amount: number,
  path: { x: number; z: number }[],
) {
  if (!path.length || amount <= 0 || amount > from.stock[good]) return false
  from.stock[good] -= amount
  s.civic.cargo.push({ from: from.id, to: to.id, good, amount, path, index: 0 })
  return true
}
export function deliver(s: State) {
  const c = s.civic
  c.cargo = c.cargo.filter((load) => {
    if (++load.index < load.path.length) return true
    const dest = c.societies[load.to - 1],
      source = c.societies[load.from - 1]
    if (population(dest) && dist(dest, load.path.at(-1)!) < 7) {
      dest.stock[load.good] += load.amount
      c.exchanges++
      const link = c.links.find(
        (l) => l.a + l.b === dest.id + source.id && [dest.id, source.id].includes(l.a),
      )
      if (link && ++link.trades === 1)
        news(
          s,
          dest,
          'economy',
          'Trade route to ' + source.name,
          load.amount.toFixed(1) + ' ' + load.good + ' delivered',
          load.amount,
          source,
        )
    } else source.stock[load.good] += load.amount
    return false
  })
}
function contact(s: State, h: Habitat, r: Random) {
  const c = s.civic
  for (const a of c.societies)
    for (const b of c.societies) {
      if (
        a.id >= b.id ||
        a.zone !== b.zone ||
        !population(a) ||
        !population(b) ||
        a.route.length ||
        b.route.length
      )
        continue
      let link = c.links.find((l) => l.a === a.id && l.b === b.id)
      if (!link) {
        if (dist(a, b) > a.explored + b.explored) continue
        const path = trail(h, a, b)
        if (!path.length || path.length * 4 > a.explored + b.explored) continue
        link = {
          a: a.id,
          b: b.id,
          since: seconds(s),
          trust: 0.34 * (a.openness + b.openness),
          trades: 0,
          path,
        }
        c.links.push(link)
        const key = a.id * 32 + b.id
        const first = !c.knownPairs.includes(key)
        if (first) {
          c.contacts++
          c.knownPairs.push(key)
        }
        news(
          s,
          a,
          'diplomacy',
          (first ? 'First contact with ' : 'Contact renewed with ') + b.name,
          'Scouts connected over ' + path.length + ' traversable cells',
          path.length,
          b,
        )
      }
      const pressure = a.pressure + b.pressure
      link.trust = clamp(link.trust + 0.019 - pressure * 0.053 - (dist(a, b) < 48 ? 0.023 : 0))
      if (link.trust < 0.31) {
        a.pressure = clamp(a.pressure + 0.04)
        b.pressure = clamp(b.pressure + 0.04)
        continue
      }
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        const idea = from.crafts.find((k) => !to.crafts.includes(k))
        if (idea && r.next() < link.trust * 0.16) {
          to.crafts.push(idea)
          news(
            s,
            to,
            'discovery',
            idea + ' learned from ' + from.name,
            'Knowledge shared after contact',
            link.trust,
            from,
          )
        }
        if (
          link.trust > 0.64 &&
          from.pressure > 0.55 &&
          from.adults > 4 &&
          to.pressure < 0.18 &&
          r.next() < 0.16
        ) {
          from.adults--
          to.adults++
          news(
            s,
            to,
            'migration',
            'Arrival from ' + from.name,
            'One adult moved from a struggling community',
            1,
            from,
          )
        }
        if (c.cargo.some((t) => t.from === from.id && t.to === to.id)) continue
        const good = goods.find(
          (k) =>
            from.stock[k] > (k === 'food' ? population(from) * 1.3 : k === 'tools' ? 3 : 16) &&
            from.stock[k] > to.stock[k] * 1.32 + 1,
        )
        if (good)
          dispatch(
            s,
            from,
            to,
            good,
            Math.min(has(from, 'Market') ? 12 : 6, from.stock[good] * 0.2),
            from === a ? link.path : [...link.path.slice(0, -1).reverse(), { x: a.x, z: a.z }],
          )
      }
    }
}
export function civilStep(s: State, h: Habitat) {
  const c = s.civic,
    r = new Random(c.rng)
  deliver(s)
  for (const g of c.societies.slice()) work(s, h, g, r)
  if (s.tick % 300 === 0) contact(s, h, r)
  if (s.tick % 600 === 0 || !c.chronicle.length) {
    const groups = c.societies
    c.chronicle.push({
      day: seconds(s) / 180,
      people: groups.map(population),
      houses: groups.map((g) => g.plots.filter(complete).length),
      production: groups.map((g) => g.produced),
      births: groups.reduce((a, g) => a + g.births, 0),
      deaths: groups.reduce((a, g) => a + g.deaths, 0),
    })
    if (c.chronicle.length > 180) c.chronicle.shift()
  }
  c.rng = r.state
}
