import { develop } from './development'
import { survey, control, council, relation } from './frontiers'
import { developed, milestone } from './age'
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
  if (g.elders && r.next() < g.elders * (developed(s, g, 'Medicine') ? 0.007 : 0.009)) {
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
  const extraction = supply * 0.39 * s.config.resources * (has(g, 'Mill') ? 1.17 : 1)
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
  g.pressure = clamp(
    g.pressure * 0.943 +
      deficit * 0.094 +
      Math.max(0, n - 54 - g.plots.filter((q) => ['House', 'Hut'].includes(q.kind)).length * 10) * 0.001,
  )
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
  if (s.civic.cargo.length >= 240 || !path.length || amount <= 0 || amount > from.stock[good])
    return false
  from.stock[good] -= amount
  const sea = s.civic.links.find((l) => [l.a, l.b].includes(from.id) && [l.a, l.b].includes(to.id))?.sea
  const runway = (g: Society) =>
    has(g, 'Airfield') && developed(s, g, 'Flight') && s.age.polities[g.id].power >= 4000
  const air =
    path.length > 32 && runway(from) && runway(to) && from.stock.wood >= 3 && from.stock.tools >= 0.1
  if (air) {
    from.stock.wood -= 3
    from.stock.tools -= 0.1
    const dest = to.plots.find((b) => b.kind === 'Airfield' && complete(b))!
    const origin = from.plots.find((b) => b.kind === 'Airfield' && complete(b))!
    const steps = Math.ceil(dist(origin, dest) / 6)
    path = Array.from({ length: steps + 1 }, (_, i) => ({
      x: origin.x + ((dest.x - origin.x) * i) / steps,
      z: origin.z + ((dest.z - origin.z) * i) / steps,
    }))
    s.age.stats.flights++
    if (s.age.stats.flights === 1) {
      milestone(s, 'First flight', from.id)
      news(
        s,
        from,
        'technology',
        'First cargo flight to ' + to.name,
        amount.toFixed(1) + ' ' + good + ' · two powered airfields',
        amount,
        to,
      )
    }
  }
  const rail = !air && !sea && [from, to].every((g) => has(g, 'Station') && developed(s, g, 'Rail'))
  const cart = !air && !sea && !rail && developed(s, from, 'Cartage')
  s.civic.cargo.push({
    departed: s.tick,
    rail,
    cart,
    air,
    sea,
    from: from.id,
    to: to.id,
    good,
    amount,
    path,
    index: 0,
  })
  return true
}
export function deliver(s: State, steps = 1) {
  const c = s.civic
  c.cargo = c.cargo.filter((load) => {
    load.index += steps * (load.air ? 8 : load.sea ? 3 : load.rail ? 5 : load.cart ? 2 : 1)
    if (load.index < load.path.length) return true
    const dest = c.societies.find((g) => g.id === load.to)!,
      source = c.societies.find((g) => g.id === load.from)!
    if (
      population(dest) &&
      (load.air
        ? has(dest, 'Airfield') && dist(dest, load.path.at(-1)!) < 68
        : load.sea
          ? !!s.age.polities[dest.id].fleet
          : dist(dest, load.path.at(-1)!) < 7)
    ) {
      dest.stock[load.good] += load.amount
      c.exchanges++
      const buyer = s.age.polities[dest.id],
        seller = s.age.polities[source.id]
      if (has(dest, 'Market') && has(source, 'Market')) {
        const price = Math.min(buyer.treasury, buyer.price * load.amount)
        buyer.treasury -= price
        seller.treasury += price
      }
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
function contact(s: State, h: Habitat, r: Random, years: number) {
  const c = s.civic
  for (const a of c.societies)
    for (const b of c.societies) {
      if (a.id >= b.id || !population(a) || !population(b) || a.route.length || b.route.length) continue
      let link = c.links.find((l) => l.a === a.id && l.b === b.id)
      if (!link) {
        if (a.zone !== b.zone || !s.age.polities[a.id].reports || dist(a, b) > a.explored + b.explored)
          continue
        const path = trail(h, a, b)
        if (s.civic.cargo.length >= 240 || !path.length || path.length * 4 > a.explored + b.explored)
          continue
        link = {
          a: a.id,
          b: b.id,
          since: seconds(s),
          trust: 0.34 * (a.openness + b.openness),
          trades: 0,
          path,
        }
        c.links.push(link)
        const key = a.id * 100000 + b.id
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
      council(s, link, r, years)
      if (link.trust < 0.31 || ['War', 'Embargo'].includes(relation(s, link).status)) {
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
            from === a
              ? link.path
              : link.sea
                ? [...link.path].reverse()
                : [...link.path.slice(0, -1).reverse(), { x: a.x, z: a.z }],
          )
      }
    }
}
export function civilStep(s: State, h: Habitat, years = 1 / 360) {
  const c = s.civic,
    r = new Random(c.rng)
  deliver(s, Math.max(1, Math.floor(years * 360)))
  const detailed = years <= 1 / 360,
    due = Math.floor(s.tick / 300) !== Math.floor((s.tick - years * 21600) / 300)
  for (const g of c.societies.slice()) {
    if (detailed) work(s, h, g, r)
    else aggregateWork(s, h, g, r, years)
    if (detailed && !due) continue
    const interval = detailed ? 5 / 360 : years
    survey(s, h, g, r, interval)
    develop(s, h, g, r, interval)
  }
  if (!detailed || due) contact(s, h, r, detailed ? 5 / 360 : years)
  if (
    !s.age.claims.length ||
    (Math.floor(s.tick / 3600) !== Math.floor((s.tick - years * 21600) / 3600) &&
      (s.tick < 300000 || s.age.cycles % 16 === 0))
  )
    control(s, h)
  if (!detailed || s.tick % 600 === 0 || !c.chronicle.length) {
    const groups = c.societies
    c.chronicle.push({
      day: seconds(s) / 180,
      ids: groups.map((g) => g.id),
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

// Settle a block of seasons without scheduling individual meals or animation.
// The first interval still executes the same construction, migration and discovery rules.
function aggregateWork(s: State, h: Habitat, g: Society, r: Random, years: number) {
  const p = s.age.polities[g.id],
    b = g.stock
  if (!population(g)) return
  if (g.route.length > 1) {
    const i = Math.min(g.route.length - 1, Math.floor(years * 360))
    const v = g.route[i - 1]
    if (v) {
      g.x = v.x
      g.z = v.z
      g.route.splice(0, i)
    }
  }
  work(s, h, g, r)
  const n = population(g)
  if (!n || g.route.length) return
  const periods = Math.max(0, years * 360 - 1)
  const capacity =
    18 +
    Math.min(
      170 + g.soil * 235,
      g.plots.reduce(
        (v, q) =>
          v +
          ((complete(q) || q.previous !== undefined) && ['House', 'Hut'].includes(q.kind)
            ? 9 + Math.max(0, (q.design ?? 1) - 4) * 1.2
            : 0),
        0,
      ),
    ) +
    p.colony.filter((q) => q.work >= 100).length * 18
  const water = clamp(g.water + (g.crafts.includes('Irrigation') ? 0.14 : 0))
  const crops = g.plots.filter((q) => q.kind === 'Field' && complete(q)).length
  const harvest =
    crops * Math.min(1, g.tasks[3] / Math.max(1, crops * 3)) * water * g.soil * 2.35 * periods
  const forage = Math.min(capacity, n * 0.77) * (0.071 + 0.052 * water) * periods * (0.7 + 0.3 * g.soil)
  const output = harvest + forage
  const demand = n * periods * (g.crafts.includes('Fire') ? 0.082 : 0.093)
  const eaten = Math.min(demand, b.food + output),
    stock = b.food + output - eaten
  const spoil = Math.max(
    0,
    stock - (has(g, 'Granary') ? 174 : 62),
    stock * Math.min(0.68, periods * 0.001),
  )
  g.produced += output
  g.harvest += harvest
  g.consumed += eaten
  g.spoiled += spoil
  b.food = stock - spoil
  const short = clamp(1 - eaten / Math.max(0.01, demand))
  g.pressure = clamp(
    g.pressure * 0.48 + 0.45 * short + 0.35 * clamp((n - capacity) / capacity) + 0.21 * (1 - water),
  )
  g.cohesion = clamp(g.cohesion + 0.13 * (0.61 - g.pressure) - short * 0.08, 0.08, 1)
  const target = capacity * (0.54 + 0.32 * water + 0.26 * g.soil) * (1 - 0.61 * short)
  const growth = clamp((target - n) / Math.max(target, 1), -0.8, 0.75) * (1 - Math.exp(-years * 0.57))
  const next = Math.max(0, Math.floor(n * (1 + growth) + r.next()))
  const turnover = Math.floor(
    Math.min(next, n) * years * (developed(s, g, 'Medicine') ? 0.22 : 0.28) + r.next(),
  )
  g.births += turnover + Math.max(0, next - n)
  g.deaths += turnover + Math.max(0, n - next)
  g.children = Math.floor(next * 0.23)
  g.elders = Math.floor(next * 0.13)
  g.adults = next - g.children - g.elders
  if (!next) {
    abandon(s, g)
    news(
      s,
      g,
      'extinction',
      'Society lost',
      'No remaining cohort · food deficit ' + Math.round(short * 100) + '%',
      0,
    )
    return
  }
  b.wood = Math.min(86, b.wood + g.tasks[1] * periods * 0.12)
  b.stone = Math.min(80, b.stone + g.tasks[1] * periods * 0.085)
  b.fibre = Math.min(64, b.fibre + g.tasks[1] * periods * 0.075)
  const build = Math.floor(g.adults * 0.18)
  g.tasks = [
    Math.floor(g.adults * 0.35),
    g.adults - build - Math.floor(g.adults * 0.35) - Math.floor(g.adults * 0.23),
    build,
    Math.floor(g.adults * 0.23),
  ]
  if (build) construct(s, h, g, r, Math.min(680, build * periods * 0.37))
  if (g.pressure > 0.47 && g.adults > 34 && b.food > n * 0.55 && r.next() < Math.min(0.24, years * 0.1))
    found(s, h, r, g.zone, g)
}
