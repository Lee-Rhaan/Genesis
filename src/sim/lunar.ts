import { milestone, type Polity } from './age'
import { note } from './continuity'
import type { State } from './model'
import { advanceOutposts, type Outpost, validOutpost } from './outpost'
import { has, news, population } from './society'

export interface Mission {
  owner: number
  origin: string
  start: number
  work: number
  launch?: number
  arrival?: number
  report?: number
  samples: number
  base?: Outpost
}
export function satellite(seed: number) {
  return {
    latitude: 60 + (seed % 29),
    reserve: 12 + (seed % 32),
    temperature: -146 + (seed % 45),
    journeys: [] as Mission[],
  }
}
const valid = (x: number) => Number.isSafeInteger(x) && x >= 0
export function validSatellite(d: ReturnType<typeof satellite>, s: State) {
  return (
    d &&
    valid(d.reserve) &&
    d.reserve <= 43 &&
    valid(d.latitude) &&
    d.latitude < 90 &&
    Number.isFinite(d.temperature) &&
    Array.isArray(d.journeys) &&
    d.journeys.length <= 24 &&
    new Set(d.journeys.map((x) => x.owner)).size === d.journeys.length &&
    d.journeys.every(
      (x) =>
        valid(x.owner) &&
        typeof x.origin === 'string' &&
        valid(x.start) &&
        x.start <= s.tick &&
        Number.isFinite(x.work) &&
        x.work >= 0 &&
        x.work <= 1 &&
        (x.launch === undefined ||
          (valid(x.launch) && x.launch >= x.start && x.launch <= s.tick && x.work === 1)) &&
        (x.arrival === undefined ||
          (x.launch !== undefined &&
            valid(x.arrival) &&
            x.arrival >= x.launch + 1440 &&
            x.arrival <= s.tick)) &&
        (x.report === undefined ||
          (x.arrival !== undefined && valid(x.report) && x.report >= x.arrival && x.report <= s.tick)) &&
        valid(x.samples) &&
        x.samples <= 2 &&
        validOutpost(s, x),
    ) &&
    d.reserve + d.journeys.reduce((n, x) => n + x.samples, 0) === satellite(s.seed).reserve
  )
}
const ready = (p: Polity) =>
  p.orbit >= 2 && p.power >= 16000 && p.adopted.includes('Telemetry') && p.adopted.includes('Computing')
// Autonomous robotic surveys share a single finite polar deposit. No samples or
// people teleport home. Only telemetry, when received, changes research on Selene.
export function expedition(s: State, years: number) {
  const u = s.age.universe
  u.site ??= satellite(s.seed)
  const site = u.site
  for (const m of site.journeys) {
    if (m.launch === undefined || m.arrival !== undefined || s.tick < m.launch + 1440) continue
    m.arrival = s.tick
    m.samples = Math.min(2, site.reserve)
    site.reserve -= m.samples
    milestone(s, 'First lunar landing', m.owner)
  }
  for (const g of s.civic.societies) {
    const p = s.age.polities[g.id]
    if (!p?.orbit || !population(g)) continue
    const m = site.journeys.find((m) => m.owner === g.id)
    if (m?.arrival !== undefined && m.report === undefined && p.power > 6500) {
      m.report = s.tick
      if (m.samples) p.mentors++
      news(
        s,
        g,
        'space',
        'First survey from ' + u.moon,
        m.samples +
          ' ice samples analysed remotely · ' +
          (m.samples ? 'research support increased' : 'deposit exhausted'),
        m.samples,
      )
      note(
        s,
        g,
        'research',
        'Telemetry from ' + u.moon,
        'Polar lander arrived · ' + m.samples + ' ice samples',
        'Survey data received via orbital relay',
        s.serial,
      )
      continue
    }
    if (
      !ready(p) ||
      !has(g, 'Launchpad') ||
      !has(g, 'Library') ||
      g.route.length ||
      g.pressure > 0.3 ||
      g.stock.food < population(g) * 0.65
    )
      continue
    if (
      !m &&
      site.journeys.length < 24 &&
      p.treasury >= 110 &&
      p.ore >= 5 &&
      g.stock.stone >= 18 &&
      g.stock.tools >= 2 &&
      site.reserve > 0
    ) {
      p.treasury -= 80
      p.ore -= 5
      g.stock.stone -= 18
      g.stock.tools -= 2
      site.journeys.push({ owner: g.id, origin: g.name, work: 0, start: s.tick, samples: 0 })
      news(
        s,
        g,
        'space',
        'Building a lunar surveyor',
        '80 public funds · 5 ore · 18 stone · 2 tools',
        80,
      )
      note(
        s,
        g,
        'project',
        'Lunar survey',
        'Two working relays and a powered launch site',
        '80 public funds committed to ice prospecting',
        s.serial,
      )
    } else if (m && m.launch === undefined) {
      const budget = Math.min(1 - m.work, years * Math.min(1, g.adults / 180), p.treasury / 24)
      if (budget < 0) continue
      p.treasury -= 24 * budget
      m.work = Math.min(1, m.work + budget)
      if (m.work >= 1 && (p.launched === undefined || s.tick - p.launched >= 360)) {
        m.launch = s.tick
        news(
          s,
          g,
          'space',
          'Lander departed for ' + u.moon,
          'Vehicle complete · 24 assembly wages · relay connection',
          p.orbit,
        )
        milestone(s, 'First lunar mission', g.id)
      }
    }
  }
  advanceOutposts(s, years)
}
