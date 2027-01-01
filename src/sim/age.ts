import { type Gift, realm } from './ascension'
import type { Life, Household } from './lives'
import type { Experiment } from './experiments'
import type { Mind } from './minds'
import type { Ledger } from './continuity'
import { Random, type Point, clamp } from '../world/math'
import { seconds, type State } from './model'
import { population, type Society, type Structure } from './society'

export const YEAR = 21600
export const jobs = ['Speaker', 'Builder', 'Naturalist', 'Merchant', 'Navigator', 'Farmer'] as const
export interface Person {
  gift?: Gift
  life?: Life
  mind?: Mind
  id: number
  name: string
  parent: number
  home: number
  born: number
  died?: number
  tracked: boolean
  job: (typeof jobs)[number]
  vision: number
  courage: number
  empathy: number
  skill: number
  shape: number
  hair: number
  wealth: number
  memories: string[]
  goal: string
}
export interface Province extends Point {
  road: Point[]
  work: number
  name: string
  since: number
}
export interface Polity {
  kin?: Household
  experiment?: Experiment
  ledger?: Ledger
  launched?: number
  id: number
  parent: number
  people: Person[]
  seat: number
  government: string
  legitimacy: number
  practice: number[]
  concepts: string[]
  adopted: string[]
  research: number
  treasury: number
  price: number
  ore: number
  power: number
  generated: number
  stored: number
  used: number
  lost: number
  colony: Province[]
  tradition: number
  folklore: number
  scouts: Point[]
  index: number
  reports: number
  known: number[]
  coast: Point[]
  sailing: number
  fleet: number
  fish: number
  orbit: number
  mentors: number
  shortage: number
  defense: number
}
export interface Treaty {
  front?: number
  fatigue?: number
  a: number
  b: number
  trustA: number
  trustB: number
  grievance: number
  rivalry: number
  dependence: number
  status: string
  since: number
  journal: string[]
  war: number
  cooldown: number
  rounds: number
  losses: number
  transfer: number
  winner: number
  aid: number
  lastTrades: number
}
export interface Lineage extends Point {
  id: number
  name: string
  parent: number
  family: number
  zone: number
  size: number
  speed: number
  heat: number
  variance: number
  born: number
  extinct?: number
  isolation: number
  base: number
  food: number
  count: number
  generation: number
  depth: number
  reef?: number
  protected?: boolean
}
export type Milestone = { title: string; tick: number; group: number; value: number }
export type Age = ReturnType<typeof eraState>
export function eraState(seed: number) {
  const rng = new Random(seed ^ 0x3027)
  return {
    rng: rng.state,
    realm: realm(),
    next: 1,
    nextPerson: 1,
    polities: {} as Record<number, Polity>,
    archive: [] as {
      id: number
      name: string
      since: number
      end: number
      peak?: number
      knowledge?: string[]
      people?: number
    }[],
    retiredBirths: 0,
    retiredDeaths: 0,
    retiredFood: 0,
    past: [] as Person[],
    pairs: [] as Treaty[],
    lines: [] as Lineage[],
    nextLine: 1,
    milestones: [] as Milestone[],
    claims: [] as number[],
    borders: [] as number[],
    conflicts: [] as (Point & {
      a: number
      b: number
      start: number
      end: number
      losses: number
      road?: Point[]
      front?: number
      taken?: number
      winner: number
    })[],
    yearClimate: 0,
    climateBias: 0,
    geology: 0,
    cycles: 0,
    historicalEpoch: undefined as number | undefined,
    detail: 3,
    universe: {
      star: 'Eidon',
      moon: 'Ia',
      site: undefined as ReturnType<typeof import('./lunar').satellite> | undefined,
      outer: 'Neris',
      aliens: false,
      inhabitants: 0,
      signals: 0,
      contact: 0,
      relay: 0,
    },
    stats: {
      wars: 0,
      alliances: 0,
      reigns: 0,
      discoveries: 0,
      adoptions: 0,
      expeditions: 0,
      construction: 0,
      borders: 0,
      shortages: 0,
      extinctions: 0,
      branches: 0,
      space: 0,
      largest: 0,
      scouts: 0,
      flights: 0,
    },
  }
}
export const lookup = (s: State, id: number) => s.civic.societies.find((g) => g.id === id)
export const leader = (p: Polity) => p.people.find((c) => c.id === p.seat)
export function remember(p: Person, story: string) {
  p.memories.unshift(story)
  p.memories.length = Math.min(p.memories.length, 6)
}
export function milestone(s: State, title: string, group = 0, value = 1) {
  if (!s.age.milestones.some((m) => m.title === title) && s.age.milestones.length < 96)
    s.age.milestones.push({ title, tick: s.tick, group, value })
}
export function notable(s: State, g: Society, r: Random, parent?: Person): Person {
  const id = s.age.nextPerson++
  const style = parent?.shape ?? ((g.id * 37 + s.seed) % 91) / 100
  return {
    id,
    name:
      ['Tiri', 'Vei', 'Lura', 'Pira', 'Ner', 'Asha', 'Oru', 'Dari', 'Sio', 'Rua', 'Hal', 'Mira'][
        Math.floor(r.next() * 12)
      ] + ['en', 'al', 'in', 'on', 'eth', 'ai', 'ul'][id % 7],
    parent: parent?.id ?? 0,
    home: g.id,
    born: s.tick - r.range(0.26, 0.94) * YEAR,
    tracked: false,
    job: jobs[1 + (id % 5)],
    vision: r.next(),
    courage: r.next(),
    empathy: r.next(),
    skill: r.range(0.1, 0.4),
    shape: clamp(style + r.range(-0.2, 0.2)),
    hair: Math.floor(r.next() * 4),
    wealth: 0,
    memories: [],
    goal: 'Learning a trade',
  }
}
export function charter(s: State, g: Society, parent?: Society) {
  const a = s.age,
    r = new Random(a.rng + g.id),
    origin = parent ? a.polities[parent.id] : undefined
  const p: Polity = {
    id: g.id,
    parent: parent?.id ?? 0,
    people: [],
    seat: 0,
    government: 'Elders',
    legitimacy: g.cohesion,
    practice: origin ? [...origin.practice] : [],
    concepts: origin ? [...origin.concepts] : [],
    adopted: origin ? [...origin.adopted] : [],
    research: -1,
    treasury: 0,
    price: 1,
    ore: 0,
    power: 0,
    generated: 0,
    stored: 0,
    used: 0,
    lost: 0,
    colony: [],
    tradition: origin ? clamp(origin.tradition + r.range(-0.12, 0.12)) : r.next(),
    folklore: 0,
    scouts: [],
    index: 0,
    reports: 0,
    known: [],
    coast: [],
    sailing: 0,
    fleet: 0,
    fish: 0,
    orbit: 0,
    mentors: 0,
    shortage: 0,
    defense: 0,
  }
  for (let j = 0; j < Math.min(a.detail, g.adults); j++) p.people.push(notable(s, g, r))
  if (p.people.length) {
    p.seat = p.people[0].id
    p.people[0].job = 'Speaker'
    p.people[0].goal = 'Coordinate the community'
  }
  a.polities[g.id] = p
  a.next = Math.max(a.next, g.id + 1)
  a.rng = r.state
}
export function compact(s: State) {
  const c = s.civic,
    a = s.age
  if (c.societies.length < 24) return
  const i = c.societies.findIndex(
    (g) =>
      !population(g) &&
      !g.tracked &&
      !a.polities[g.id]?.people.some((person) => person.tracked) &&
      !c.cargo.some((t) => t.from === g.id || t.to === g.id),
  )
  if (i < 0) return
  const [g] = c.societies.splice(i, 1)
  const retired = a.polities[g.id]
  a.archive.unshift({
    id: g.id,
    name: g.name,
    since: g.since,
    end: seconds(s),
    peak: retired.ledger?.peak,
    knowledge: retired.ledger?.known ?? [...g.crafts, ...retired.adopted],
    people: retired.ledger?.peakPopulation,
  })
  a.archive.length = Math.min(a.archive.length, 128)
  a.retiredBirths += g.births
  a.retiredDeaths += g.deaths
  a.retiredFood += g.stock.food + g.consumed + g.spoiled - g.produced
  c.links = c.links.filter((l) => l.a !== g.id && l.b !== g.id)
  delete a.polities[g.id]
  a.pairs = a.pairs.filter((l) => l.a !== g.id && l.b !== g.id)
  c.knownPairs = c.knownPairs.filter((k) => Math.floor(k / 100000) !== g.id && k % 100000 !== g.id)
}
export const developed = (s: State, g: Society, k: string) =>
  s.age.polities[g.id]?.adopted.includes(k) ?? false
export const projects: Partial<Record<Structure, string>> = {
  School: 'Script',
  Temple: 'Ritual',
  Bastion: 'Defences',
  Mill: 'Wind power',
  Forge: 'Smelting',
  Library: 'Education',
  Factory: 'Steam',
  Observatory: 'Astronomy',
  Dynamo: 'Electricity',
  Station: 'Rail',
  Airfield: 'Flight',
  Launchpad: 'Rocketry',
}
export const level = (p: Polity) => p.adopted.length
export const powerIndex = (watts: number) => (watts > 0 ? (Math.log10(watts) - 6) / 10 : null)
