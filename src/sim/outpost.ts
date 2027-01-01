import { lookup, milestone, type Polity, YEAR } from './age'
import { note } from './continuity'
import type { Mission } from './lunar'
import type { State } from './model'
import { has, news, population, type Society } from './society'

// A transport belongs to a funded and surveyed polar basin. Flight cargo and
// emigrants leave the surface census at dispatch, not when the craft lands.
export const crossing = 1440
export interface Transfer {
  launch: number
  crew: number
  provisions: number
  module: boolean
}
export interface Outpost {
  commissioned: number
  work: number
  updated: number
  firstLanding?: number
  lastDelivery?: number
  flight?: Transfer
  migrants: number
  deliveries: number
  funding: number
  modules: number
  people: number
  births: number
  deaths: number
  turnover: number
  growth: number
  shortage: number
  food: number
  harvested: number
  consumed: number
  loaded: number
  power: number
  isolated: number
  selfRule?: number
  shared: boolean
}
const number = (x: number) => Number.isFinite(x) && x >= 0
const integer = (x: number) => number(x) && Number.isSafeInteger(x)
const unit = (x: number) => number(x) && x <= 1
export function validOutpost(s: State, m: Mission) {
  const b = m.base
  if (b === undefined) return true
  if (!b || m.report === undefined || !m.samples) return false
  const f = b.flight
  const launches = b.deliveries + Number(!!f)
  const expectedFunding = 100 + 40 * b.work + (launches ? 80 + 44 * (launches - 1) : 0)
  return (
    [
      b.updated,
      b.commissioned,
      b.people,
      b.births,
      b.deaths,
      b.migrants,
      b.modules,
      b.deliveries,
      b.loaded,
    ].every(integer) &&
    b.commissioned >= m.report &&
    b.commissioned <= b.updated &&
    b.updated <= s.tick &&
    b.modules <= 3 &&
    b.people <= 6 * b.modules &&
    b.migrants === (launches === 0 ? 0 : launches === 1 ? 6 : 8) &&
    b.loaded === (launches ? 42 + 24 * (launches - 1) : 0) &&
    b.modules === Math.min(3, b.deliveries) &&
    b.power === b.people * 300 &&
    Math.abs(expectedFunding - b.funding) < 1e-5 &&
    [b.food, b.harvested, b.consumed, b.power, b.funding, b.isolated].every(number) &&
    [b.work, b.turnover, b.growth, b.shortage].every(unit) &&
    typeof b.shared === 'boolean' &&
    (b.firstLanding === undefined
      ? !b.modules && !b.people && !b.deliveries && !b.lastDelivery
      : integer(b.firstLanding) &&
        b.firstLanding >= b.commissioned + crossing &&
        b.modules >= 1 &&
        b.work === 1 &&
        b.lastDelivery !== undefined &&
        integer(b.lastDelivery) &&
        b.lastDelivery >= b.firstLanding &&
        b.lastDelivery <= b.updated &&
        b.deliveries >= b.modules) &&
    (b.selfRule === undefined ||
      (b.firstLanding !== undefined &&
        integer(b.selfRule) &&
        b.selfRule >= b.firstLanding &&
        b.selfRule <= s.tick)) &&
    (f === undefined ||
      (!!f &&
        integer(f.launch) &&
        f.launch >= b.commissioned &&
        f.launch <= b.updated &&
        f.launch + crossing > b.updated &&
        b.work === 1 &&
        [0, 2, 6].includes(f.crew) &&
        [24, 42].includes(f.provisions) &&
        typeof f.module === 'boolean' &&
        f.crew === (b.firstLanding === undefined ? 6 : b.modules === 1 ? 2 : 0) &&
        f.provisions === (b.firstLanding === undefined ? 42 : 24) &&
        f.module === Boolean(b.modules < 3))) &&
    b.people + (f?.crew ?? 0) + b.deaths === b.migrants + b.births &&
    Math.abs(b.food + (f?.provisions ?? 0) + b.consumed - b.harvested - b.loaded) < 0.0001
  )
}
export function offWorldBalance(s: State) {
  let people = 0,
    transport = 0,
    births = 0,
    deaths = 0,
    food = 0,
    watts = 0
  for (const m of s.age.universe.site?.journeys ?? []) {
    const b = m.base
    if (!b) continue
    people += b.people
    transport += b.flight?.crew ?? 0
    births += b.births
    deaths += b.deaths
    watts += b.power
    food += b.food + (b.flight?.provisions ?? 0) + b.consumed - b.harvested
  }
  return { people, transport, births, deaths, food, watts, net: people + transport + deaths - births }
}
function record(s: State, m: Mission, title: string, explain: string) {
  const g = lookup(s, m.owner)
  if (!g) return
  news(s, g, 'space', s.age.universe.moon + ' · ' + title, explain, m.base?.people ?? 0)
  note(s, g, 'project', title, explain, (m.base?.people ?? 0) + ' off-world residents', s.serial)
}
function plan(s: State, m: Mission, g: Society, p: Polity) {
  // A second cargo has two further volunteers. Only unnamed adults may opt
  // into an aggregate journey so named lives, jobs and family IDs survive.
  const b = m.base
  const first = !b?.firstLanding
  const module = (b?.modules ?? 0) < 3
  const crew = first ? 6 : b.modules === 1 ? 2 : 0
  const food = first ? 42 : 24
  const funds = first ? 80 : 44
  const stone = first ? 26 : module ? 14 : 5
  const ore = first ? 9 : module ? 4 : 2
  const tools = first ? 2 : 1
  function blocker() {
    if (!m.samples || m.report === undefined) return 'Needs a survey with polar ice'
    if (!has(g, 'Launchpad') || !has(g, 'Factory') || !has(g, 'Library') || g.route.length)
      return 'Needs an active spaceport, factory and library'
    if (!['Computing', 'Telemetry', 'Rocketry'].every((t) => p.adopted.includes(t)))
      return 'Needs computing, telemetry and rocketry'
    if (!g.crafts.includes('Agriculture')) return 'Needs cultivation expertise'
    if (p.orbit < 2 || p.power < 16000) return 'Needs two relays and 16 kW'
    if (g.pressure > 0.3) return 'Home community under pressure'
    if (!b && p.treasury < 220) return 'Needs 220 funds to start'
    if (b && b.work < 1) return p.treasury > 0 ? '' : 'Needs assembly wages'
    if (p.treasury < funds) return 'Needs ' + funds + ' launch funds'
    if (g.adults - p.people.length < crew + 10) return 'Too few available adults'
    if (g.stock.food < population(g) * 0.5 + food)
      return 'Needs ' + food + ' provisions above the home reserve'
    if (g.stock.tools < tools || p.ore < ore || g.stock.stone < stone)
      return 'Needs ' + ore + ' ore, ' + stone + ' stone and ' + tools + ' tools'
    if (
      (p.launched !== undefined && s.tick - p.launched < 360) ||
      (m.launch !== undefined && s.tick - m.launch < 360)
    )
      return 'Launchpad occupied'
    return ''
  }
  const reason = blocker()
  return { reason, food, funds, ore, stone, tools, crew, module }
}
export function waiting(s: State, m: Mission) {
  const g = lookup(s, m.owner)
  return !g || !population(g) ? 'Home link lost' : plan(s, m, g, s.age.polities[g.id]).reason
}
const enough = (b: Outpost) => b.modules === 3 && b.food >= Math.min(18, b.people * 2)
function survive(s: State, m: Mission, until: number, linked: boolean) {
  const b = m.base!
  const span = (until - b.updated) / YEAR
  if (span <= 0) return
  b.updated = until
  if (!b.people) return
  // A pressurised shelter, lighted farm and water recycler arrive separately.
  // Local photovoltaic capacity supports at most six residents per module.
  const watts = 1800 * b.modules
  b.power = Math.min(watts, b.people * 300)
  const crop = [0, 0.48, 0.78, 1.08][b.modules]
  const demand = 4 * b.people * span
  const harvest = Math.max(0, Math.min(demand * crop, demand + 72 - b.food))
  const used = Math.min(b.food + harvest, demand)
  b.food = Math.max(0, b.food + harvest - used)
  b.consumed += used
  b.harvested += harvest
  const deficit = Math.max(0, demand - used)
  if (deficit > 0) {
    b.shortage += deficit / 4
    const lost = Math.min(b.people, Math.floor(b.shortage))
    b.shortage -= Math.floor(b.shortage)
    b.people -= lost
    b.deaths += lost
    if (lost)
      record(
        s,
        m,
        b.people ? 'Supply crisis' : 'Habitat abandoned',
        lost + ' lost after a deficit of ' + deficit.toFixed(1) + ' rations in the sampled interval',
      )
    if (!b.people) {
      b.power = 0
      return
    }
  } else b.shortage = Math.max(0, b.shortage - span)
  b.isolated = linked ? 0 : b.isolated + span
  // Turnover is internal. Only a fed and fully fitted habitat replaces its
  // retiring cohort and supports additional residents within housing limits.
  b.turnover += (b.people * span) / 68
  const retires = Math.floor(b.turnover)
  b.turnover -= retires
  if (enough(b)) {
    b.deaths += retires
    b.births += retires
    b.growth += Math.min(1, span * 0.025) * Math.max(0, 6 * b.modules - b.people)
    const born = Math.min(Math.floor(b.growth), 6 * b.modules - b.people)
    b.growth -= born
    b.people += born
    b.births += born
    if (b.selfRule === undefined && (b.isolated >= 2 || b.births >= 8)) {
      b.selfRule = until
      record(
        s,
        m,
        'Local council formed',
        b.isolated >= 2
          ? 'Two or more years without a signal · local food production sustained the habitat'
          : 'Eight local births or more · residents took charge of supplies',
      )
    }
  } else {
    const lost = Math.min(b.people, retires)
    b.people -= lost
    b.deaths += lost
    if (lost && !b.people)
      record(s, m, 'Habitat abandoned', 'The last cohort retired without a sustainable greenhouse')
  }
  b.power = b.people * 300
}
function receive(s: State, m: Mission, linked: boolean) {
  const b = m.base!,
    f = b.flight
  if (f && f.launch + crossing <= s.tick) {
    const arrival = f.launch + crossing
    survive(s, m, arrival, linked)
    b.people += f.crew
    b.food += f.provisions
    b.power = b.people * 300
    if (f.module) b.modules++
    b.deliveries++
    b.lastDelivery = arrival
    delete b.flight
    if (b.firstLanding === undefined) {
      b.firstLanding = arrival
      milestone(s, 'First lunar settlement', m.owner)
      record(
        s,
        m,
        'First habitat occupied',
        f.crew + ' settlers · ' + f.provisions + ' rations · pressure shelter deployed',
      )
    } else
      record(
        s,
        m,
        'Supply craft arrived',
        f.provisions +
          ' rations' +
          (f.crew ? ' · ' + f.crew + ' newcomers' : '') +
          (f.module ? ' · ' + (b.modules === 2 ? 'farm installed' : 'recycler installed') : ''),
      )
  }
  survive(s, m, s.tick, linked)
}
export function advanceOutposts(s: State, years: number) {
  for (const m of s.age.universe.site?.journeys ?? []) {
    if (!m.samples || m.report === undefined || m.report >= s.tick) continue
    const g = lookup(s, m.owner)
    const p = s.age.polities[m.owner]
    const linked = !!g && !!population(g) && p?.power >= 6500 && p.orbit > 0
    const b = m.base
    if (b?.updated === s.tick) continue
    if (b) {
      receive(s, m, linked)
      if (!b.shared && linked && b.people && b.modules >= 2) {
        b.shared = true
        p.mentors++
        record(
          s,
          m,
          'Greenhouse results received',
          'A working lunar farm and a live relay add a research mentor at home',
        )
      }
      if (
        b.flight ||
        (b.firstLanding !== undefined && (!b.people || b.selfRule !== undefined || enough(b)))
      )
        continue
    }
    if (!g || !p || !population(g)) continue
    const order = plan(s, m, g, p)
    if (order.reason) continue
    if (!b) {
      p.treasury -= 100
      m.base = {
        commissioned: s.tick,
        updated: s.tick,
        work: 0,
        funding: 100,
        migrants: 0,
        deliveries: 0,
        modules: 0,
        people: 0,
        births: 0,
        deaths: 0,
        turnover: 0,
        growth: 0,
        shortage: 0,
        food: 0,
        harvested: 0,
        consumed: 0,
        loaded: 0,
        power: 0,
        isolated: 0,
        shared: false,
      }
      record(s, m, 'Crew programme funded', '100 public funds committed after ice survey')
      continue
    }
    if (b.work < 1) {
      const work = Math.min(1 - b.work, years * Math.min(1, g.adults / 150), p.treasury / 40)
      b.work += work
      p.treasury -= work * 40
      b.funding += work * 40
      continue
    }
    p.treasury -= order.funds
    p.ore -= order.ore
    g.stock.food -= order.food
    g.stock.tools -= order.tools
    g.stock.stone -= order.stone
    g.adults -= order.crew
    b.loaded += order.food
    b.funding += order.funds
    b.migrants += order.crew
    b.flight = { launch: s.tick, crew: order.crew, provisions: order.food, module: order.module }
    record(
      s,
      m,
      b.firstLanding === undefined ? 'Crew departed' : 'Resupply launched',
      order.crew + ' adults · ' + order.food + ' provisions · ' + order.funds + ' public funds',
    )
  }
}
