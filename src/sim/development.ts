import { experiment } from './experiments'
import { clamp, dist, type Random } from '../world/math'
import { leader, milestone, notable, type Polity, remember, YEAR } from './age'
import { catchFish } from './biosphere'
import { ledger, note } from './continuity'
import type { Habitat } from './grid'
import { type State, seconds } from './model'
import { trail } from './regions'
import { viable } from './settlements'
import { has, news, population, type Society, type Structure } from './society'

type Idea = [string, string[], number, Structure?, number?]
// Practice, working facility and minimum delivered power are separate gates.
export const ideas: Idea[] = [
  ['Fishing', ['Toolmaking'], 8],
  ['Ritual', ['Fire', 'Joinery'], 12],
  ['Script', ['Preservation'], 15, 'Hut'],
  ['Defences', ['Masonry'], 16],
  ['Cartage', ['Joinery'], 16, 'Workshop'],
  ['Smelting', ['Masonry', 'Fire'], 20, 'Workshop'],
  ['Sailing', ['Fishing', 'Joinery'], 20],
  ['Wind power', ['Cartage'], 23],
  ['Medicine', ['Script'], 26, 'School'],
  ['Education', ['Script'], 32, 'School'],
  ['Law', ['Script', 'Ritual'], 34, 'Hall'],
  ['Print', ['Education', 'Cartage'], 42, 'Library'],
  ['Steam', ['Smelting', 'Wind power'], 48, 'Forge'],
  ['Astronomy', ['Education'], 48, 'Library'],
  ['Rail', ['Steam', 'Cartage'], 64, 'Factory'],
  ['Electricity', ['Steam', 'Print'], 72, 'Factory'],
  ['Flight', ['Astronomy', 'Steam'], 84, 'Observatory', 4000],
  ['Computing', ['Electricity', 'Education'], 90, 'Dynamo', 5000],
  ['Rocketry', ['Flight', 'Computing'], 112, 'Airfield', 12000],
  ['Telemetry', ['Astronomy', 'Computing'], 125, 'Observatory', 9000],
]
export function manage(s: State, g: Society, r: Random, years: number) {
  const a = s.age,
    p = a.polities[g.id],
    n = Math.min(a.detail, g.adults)
  const old = leader(p)
  for (const c of [...p.people].reverse()) {
    if ((s.tick - c.born) / YEAR > 2.3 + c.empathy || p.people.length > n) {
      c.died = s.tick
      if (!c.tracked) delete c.mind
      a.past.unshift(c)
      p.people.splice(p.people.indexOf(c), 1)
      if (a.past.length > 240)
        a.past.splice(
          a.past.findLastIndex((x) => !x.tracked),
          1,
        )
    }
  }
  while (p.people.length < n) p.people.push(notable(s, g, r, old))
  p.legitimacy = clamp(
    0.62 * g.cohesion +
      0.25 * (1 - g.pressure) +
      0.13 * Math.min(1, g.stock.food / (population(g) || 1)),
  )
  if (!n) {
    p.seat = 0
    return
  }
  const regime =
    p.adopted.includes('Law') && has(g, 'Hall')
      ? g.openness > 0.89
        ? 'Republic'
        : 'Dynasty'
      : has(g, 'Hall')
        ? 'Council'
        : g.cohesion < 0.65
          ? 'Chiefdom'
          : 'Elders'
  if (regime !== p.government) {
    news(
      s,
      g,
      'leadership',
      regime + ' formed',
      p.government + ' · cohesion ' + Math.round(g.cohesion * 100) + '%',
      p.legitimacy,
    )
    note(
      s,
      g,
      'leadership',
      regime + ' formed',
      p.government + ' · cohesion ' + Math.round(100 * g.cohesion) + '%',
      Math.round(100 * p.legitimacy) + '% legitimacy',
      s.serial,
    )
    p.government = regime
  }
  if (!leader(p) || (p.legitimacy < 0.32 && p.people.length > 1 && r.next() < years)) {
    const score = (c: (typeof p.people)[number]) =>
      c.skill +
      c.vision +
      (regime === 'Republic' ? c.empathy : c.courage) +
      (regime === 'Dynasty' && c.parent === old?.id ? 3 : 0)
    const next = p.people.filter((c) => c !== old).sort((x, y) => score(y) - score(x))[0] ?? p.people[0]
    if (old) old.job = 'Naturalist'
    p.seat = next.id
    next.job = 'Speaker'
    a.stats.reigns++
    const reason = old ? (old.died ? 'End of tenure' : 'Low legitimacy') : 'Adult cohort restored'
    remember(next, reason + ' · chosen by ' + regime)
    news(
      s,
      g,
      'leadership',
      next.name + ' took office',
      reason + ' · ' + regime + ' · ' + Math.round(p.legitimacy * 100) + '% support',
      next.id,
    )
    note(
      s,
      g,
      'leadership',
      next.name + ' took office',
      reason + ' · ' + regime,
      Math.round(100 * p.legitimacy) + '% support · ' + next.job,
      s.serial,
    )
  }
  for (const c of p.people) {
    c.goal =
      c.job === 'Speaker'
        ? g.pressure > 0.4
          ? 'Secure food'
          : 'Coordinate labour'
        : c.job === 'Merchant'
          ? 'Find buyers'
          : c.job === 'Builder'
            ? g.priority
            : c.job === 'Farmer'
              ? 'Tend crops'
              : c.job === 'Navigator'
                ? 'Survey a route'
                : 'Teach a skill'
    c.skill = clamp(c.skill + years * 0.27 * g.cohesion)
    const wage = Math.min(p.treasury, years * (1 + c.skill))
    p.treasury -= wage
    c.wealth += wage
  }
}
function learn(s: State, g: Society, p: Polity, r: Random, years: number) {
  const a = s.age,
    chief = leader(p)
  if (!chief || g.adults < 3 || g.pressure > 0.82) return
  const known = (k: string) => p.adopted.includes(k) || g.crafts.some((c) => c === k)
  while (p.practice.length < ideas.length) p.practice.push(0)
  const eligible = (t: Idea) =>
    !known(t[0]) && t[1].every(known) && (!t[3] || has(g, t[3])) && p.power >= (t[4] ?? 0)
  if (p.research < 0 || !eligible(ideas[p.research])) {
    const choices = ideas
      .map((t, i) => ({
        i,
        v: eligible(t)
          ? r.next() +
            p.practice[i] / t[2] +
            (i === 0 && g.water > 0.42 ? 0.7 : 0) +
            (i === 3 && g.pressure > 0.15 ? 0.7 : 0)
          : -1,
      }))
      .sort((x, y) => y.v - x.v)
    p.research = choices[0].v >= 0 ? choices[0].i : -1
  }
  const i = p.research
  if (i < 0) return
  const [k, , cost] = ideas[i],
    b = g.stock
  const education =
    (has(g, 'School') ? 1.22 : 1) *
    (has(g, 'Library') ? 1.24 : 1) *
    (known('Print') ? 1.3 : 1) *
    (known('Computing') ? 1.45 : 1)
  p.practice[i] +=
    years *
    (0.6 + chief.vision + chief.skill + g.curiosity + p.mentors * 0.5) *
    Math.sqrt(g.adults) *
    g.cohesion *
    education *
    (0.4 + 0.6 * r.next())
  if (p.practice[i] >= cost && !p.concepts.includes(k)) {
    p.concepts.push(k)
    a.stats.discoveries++
    remember(chief, 'Sponsored ' + k)
    news(
      s,
      g,
      'technology',
      k + ' understood',
      chief.name + ' · ' + g.adults + ' adults · trials require tools and timber',
      p.practice[i],
    )
    return
  }
  if (p.concepts.includes(k) && p.practice[i] >= cost * 1.3 && b.wood >= 4 && b.tools >= 0.5) {
    b.wood -= 4
    b.tools -= 0.5
    p.adopted.push(k)
    p.research = -1
    a.stats.adoptions++
    news(
      s,
      g,
      'technology',
      k + ' adopted',
      'Trials complete · 4 timber and half a tool unit invested',
      cost,
    )
    note(
      s,
      g,
      'adoption',
      k + ' adopted',
      chief.name + ' led trials · ' + Math.round(p.practice[i]) + ' practice',
      '4 timber and half a tool unit invested',
      s.serial,
    )
  }
}
function developFrontier(s: State, g: Society, p: Polity, h: Habitat, r: Random, years: number) {
  if (g.route.length || !p.adopted.includes('Cartage') || !has(g, 'Hut')) return
  const project = p.colony.find((q) => q.work < 100)
  if (project) {
    project.work = Math.min(100, project.work + years * g.tasks[2] * 28)
    if (project.work >= 100)
      news(
        s,
        g,
        'settlement',
        project.name + ' outpost built',
        'A separate supply village · ' + project.road.length + ' connected trail cells',
        project.road.length,
      )
  } else if (
    population(g) > 35 + 17 * p.colony.length &&
    p.colony.length < 4 &&
    g.stock.wood >= 38 &&
    g.stock.stone >= 24 &&
    r.next() < years * 2
  ) {
    for (let i = 0; i < 26; i++) {
      const v = r.next() * 6.28,
        d = r.range(32, 73),
        q = h.center(h.key({ x: g.x + d * Math.cos(v), z: g.z + d * Math.sin(v) }))
      if (
        !viable(h, q) ||
        h.map.fertility(q.x, q.z) < 0.34 ||
        s.civic.societies.some(
          (o) =>
            dist(o, q) < 27 ||
            o.plots.some((b) => dist(b, q) < 9) ||
            s.age.polities[o.id].colony.some((b) => dist(b, q) < 24),
        )
      )
        continue
      const road = trail(h, g, q)
      if (!road.length) continue
      p.colony.push({
        ...q,
        road,
        work: 0,
        since: seconds(s),
        name: g.name + ' ' + (p.colony.length + 2),
      })
      g.stock.wood -= 38
      g.stock.stone -= 24
      break
    }
  }
}
export function industry(s: State, g: Society, p: Polity, years: number, allocated = 0) {
  const a = s.age,
    n = population(g),
    b = g.stock
  const wind = has(g, 'Mill') ? 2400 * (0.75 + s.rain * 0.4) : 0
  const fuel = has(g, 'Factory') ? Math.min(allocated + b.wood, years * 14) : 0
  b.wood = Math.max(0, b.wood - Math.max(0, fuel - allocated))
  const watts = g.adults * 72 + wind + (fuel * 1340) / years
  const supply = watts * years,
    loss = supply * (has(g, 'Dynamo') ? 0.1 : 0.26),
    capacity = has(g, 'Dynamo') ? 4000 : 80
  const used = Math.min(
    p.stored + supply - loss,
    years * (n * 72 + g.plots.length * 132 + (has(g, 'Factory') ? 14800 : 0)),
  )
  const rest = p.stored + supply - loss - used
  p.generated += supply
  p.used += used
  p.stored = clamp(rest, 0, capacity)
  p.lost += loss + Math.max(0, rest - capacity)
  p.power = used / years
  if (
    has(g, 'Launchpad') &&
    p.adopted.includes('Telemetry') &&
    p.power >= 12000 &&
    b.stone >= 25 &&
    b.tools >= 1 &&
    p.orbit < 3 &&
    (p.launched === undefined || s.tick - p.launched > 360) &&
    p.ore >= 7
  ) {
    p.ore -= 7
    b.stone -= 25
    b.tools--
    p.orbit++
    p.launched = s.tick
    a.stats.space++
    milestone(s, 'First satellite', g.id)
    news(
      s,
      g,
      'space',
      'Relay launched around Selene',
      '25 stone · 7 ore · ' + Math.round(p.power) + ' W sustained',
      p.orbit,
    )
  }
  const u = a.universe
  if (p.orbit && p.power > 6500) {
    u.relay += years * p.orbit
    if (u.aliens && u.inhabitants && u.relay >= 1 && !u.signals) {
      u.signals = s.tick
      news(
        s,
        g,
        'space',
        'Signal from ' + u.outer,
        'Orbital receivers integrated a carrier from the outer population',
        u.relay,
      )
    } else if (u.signals && !u.contact && u.aliens && u.relay > 4) {
      u.contact = s.tick
      milestone(s, 'First radio contact', g.id)
      p.mentors += 1
      news(
        s,
        g,
        'space',
        'Reply received from ' + u.outer,
        'Two-way radio contact adds a research mentor',
        u.inhabitants,
      )
    }
  }
}
export function develop(s: State, h: Habitat, g: Society, r: Random, years: number, allocated = 0) {
  const a = s.age,
    p = a.polities[g.id],
    n = population(g)
  manage(s, g, r, years)
  if (!n || g.route.length) return
  const b = g.stock
  a.stats.largest = Math.max(a.stats.largest, n)
  if (b.food < n * 0.32) {
    if (!p.shortage) a.stats.shortages++
    p.shortage += years
  } else p.shortage = 0
  p.price = clamp((n + 4) / (b.food + 2), 0.2, 8)
  if (has(g, 'Market')) p.treasury += Math.min(n, b.food) * years * 0.11
  p.folklore += g.cohesion * years * (has(g, 'Temple') ? 2 : 1)
  if (has(g, 'Temple')) g.cohesion = clamp(g.cohesion + 0.065 * years)
  if (has(g, 'Forge')) {
    const mined = Math.min(b.stone, Math.max(0, 60 - p.ore), years * g.tasks[1] * 0.9)
    p.ore = Math.min(60, p.ore + mined)
    b.stone -= mined
    if (p.ore >= 2 && b.tools < 2) {
      p.ore -= 2
      b.tools += 3
    }
  }
  if (p.adopted.includes('Fishing') && p.coast.length && g.tasks[0]) {
    // A scarce school is harder to locate. At epoch scale, settle a representative
    // season of catch, like other discrete expeditions. Never guarantee a survivor.
    const biomass = a.lines.reduce(
      (sum, l) => sum + (l.family === 0 && l.zone === g.zone ? l.count : 0),
      0,
    )
    const effort =
      Math.min(years, 1) *
      g.tasks[0] *
      (ledger(s, g).specialism === 'Fishing' ? 1.25 : 1) *
      (b.food < n * 0.6 ? 1.4 : 0.41)
    const catchSize = catchFish(s, g.zone, Math.floor(effort * clamp(biomass / 540) + r.next()))
    p.fish += catchSize
    b.food += catchSize * 2
    g.produced += catchSize * 2
  }
  industry(s, g, p, years, allocated)
  experiment(s, g, p, years)
  learn(s, g, p, r, years)
  developFrontier(s, g, p, h, r, years)
}
