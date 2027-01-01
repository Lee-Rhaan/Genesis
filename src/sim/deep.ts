import { YEAR } from './age'
import { civilStep } from './economy'
import { weather } from './regions'
import { evolve } from './biosphere'
import { census } from './history'
import { species, seconds, type State } from './model'
import { clamp, Random } from '../world/math'
import { population, has } from './society'
import type { World } from './world'

export function digest(s: State) {
  const c = s.civic
  return {
    tick: s.tick,
    people: c.societies.reduce((v, g) => v + population(g), 0),
    societies: c.societies.filter(population).length,
    towns: c.societies.filter((g) => has(g, 'Hut')).length,
    animals: s.animals.length,
    lines: s.age.lines.filter((l) => l.count).length,
    skills: s.age.stats.adoptions,
    conflicts: s.age.stats.wars,
    alliances: s.age.stats.alliances,
    space: s.age.stats.space,
    structures: c.societies.reduce((v, g) => v + g.plots.length, 0),
    climate: Math.round(s.age.yearClimate * 100),
    serial: s.serial,
  }
}
export type Digest = ReturnType<typeof digest>
export interface Journey {
  visual?: boolean
  before: Digest
  target: number
  stop: string
  kind: string
}
export function journey(s: State, ticks: number, kind: string, stop = ''): Journey {
  if (!Number.isSafeInteger(ticks) || ticks < 1 || ticks > 1e7 * YEAR)
    throw Error('Unsupported duration')
  return { before: digest(s), target: s.tick + ticks, kind, stop }
}
// Keep explicit bodies for current animals. Replace expired generations through
// sampled parent pairs and count the intermediate demographic turnover separately.
function herds(w: World, years: number) {
  const { s, r } = w
  const span = years * 12
  for (const kind of species) {
    const list = s.animals.filter((a) => a.kind === kind)
    if (!list.length) continue
    const cap =
      kind === 'Ridgehorn'
        ? Math.round((s.config.planet ? 195 : 80) * (0.62 + s.rain * 0.51))
        : Math.floor(s.animals.filter((a) => a.kind === 'Ridgehorn').length / 6)
    const n = Math.max(
      0,
      Math.floor(
        list.length +
          clamp(cap - list.length, -list.length, list.length * 0.5) * Math.min(1, span * 0.34) +
          r.next(),
      ),
    )
    const females = list.filter((a) => a.female),
      males = list.filter((a) => !a.female)
    for (const a of list) {
      a.age += span
      a.cool = a.ready = 0
      a.other = 0
      a.action = 'Rest'
      a.speed = 0
      a.path = []
      if (
        a.age >= 7 * a.genes.lifespan ||
        (n < list.length && r.next() < (list.length - n) / list.length)
      )
        w.die(a, 'Demographic turnover')
    }
    s.animals = s.animals.filter((a) => a.health > 0)
    if (!females.length || !males.length) continue
    const births = n - s.animals.filter((a) => a.kind === kind).length
    const select = (parents: typeof list) => {
      const a = parents[Math.floor(r.next() * parents.length)],
        b = parents[Math.floor(r.next() * parents.length)]
      return a.genes.efficiency > a.genes.size * 0.45 + b.genes.efficiency * 0.55 ? a : b
    }
    for (let i = 0; i < births; i++) {
      const mother = select(females),
        father = select(males)
      const a = w.add(kind, w.spawn(mother, 12), mother, father)
      a.age = r.range(0.1, Math.min(4, span + 0.1))
      a.generation += Math.max(0, Math.floor(span / 4) - 1)
      s.generation = Math.max(s.generation, a.generation)
    }
  }
}
export function block(w: World, target: number) {
  const { s, h, r } = w,
    a = s.age,
    left = target - s.tick
  if (left <= 0) return
  if (left < 600) {
    for (let i = 0; i < Math.min(8, left); i++) w.step()
    return
  }
  const max =
    s.tick < 7200
      ? 60
      : s.tick < YEAR * 13
        ? 1800
        : s.tick < YEAR * 100
          ? 5400
          : s.tick < YEAR * 1000
            ? YEAR
            : Math.min(YEAR * 10000, Math.max(YEAR, Math.ceil(left / (YEAR * 95)) * YEAR))
  const dt = Math.min(left, max),
    years = dt / YEAR
  s.tick += dt
  a.cycles++
  a.geology += years / 16400
  a.yearClimate = 0.14 * Math.sin(a.geology) + 0.045 * Math.sin(a.geology * 6.31)
  if (seconds(s) >= s.weatherUntil) w.weather(r.range(0.06, 0.98), r.range(60, 160))
  weather(s, h)
  if (a.cycles % 5 === 0 || years >= 0.25 || s.tick === target) {
    for (const i of h.pass) {
      const water = s.civic.climates[h.regions[i]].water
      s.food[i] = clamp(s.food[i] + h.capacity[i] * (water * 0.37 - 0.055), 0, h.capacity[i])
    }
  }
  civilStep(s, h, years)
  const stream = new Random(a.rng)
  evolve(s, stream, years)
  a.rng = stream.state
  herds(w, years)
  if (a.cycles % 6 === 0 || s.tick === target) census(s, w.total)
  s.rng = r.state
}
export function reached(s: State, j: Journey) {
  return (
    s.tick >= j.target ||
    !!(j.stop && s.age.milestones.some((m) => m.tick > j.before.tick && m.title === j.stop))
  )
}
