import type { Point } from '../world/math'
import type { State, Entry } from './model'
import { record } from './history'
export const crafts = [
  'Fire',
  'Toolmaking',
  'Joinery',
  'Agriculture',
  'Preservation',
  'Irrigation',
  'Masonry',
] as const
export type Craft = (typeof crafts)[number]
export const costs = {
  Camp: [3, 1, 4, 18],
  Hut: [9, 2, 6, 60],
  Granary: [12, 6, 9, 96],
  Workshop: [14, 11, 5, 120],
  Field: [4, 1, 5, 56],
  Well: [4, 20, 3, 135],
  House: [16, 12, 8, 164],
  Hall: [30, 28, 10, 290],
  Market: [24, 14, 10, 192],
  School: [28, 18, 12, 260],
  Temple: [12, 56, 16, 550],
  Bastion: [28, 40, 6, 310],
  Mill: [38, 22, 18, 340],
  Forge: [14, 39, 6, 355],
  Library: [42, 53, 31, 580],
  Factory: [38, 64, 27, 680],
  Observatory: [21, 67, 9, 760],
  Dynamo: [28, 65, 13, 760],
  Station: [46, 44, 16, 530],
  Airfield: [66, 55, 32, 960],
  Launchpad: [58, 78, 38, 1420],
} as const
export type Structure = keyof typeof costs
export interface Plot extends Point {
  kind: Structure
  work: number
  crop: number
  visits: number
  design?: number
  previous?: number
  renewals?: number
  started?: number
  finished?: number
  invested?: number
  abandoned?: number
  damage?: number
}
export const goods = ['food', 'wood', 'stone', 'fibre', 'tools'] as const
export type Good = (typeof goods)[number]
export type Stocks = Record<Good, number>
export type Route = Point[]
export interface Contact {
  a: number
  b: number
  since: number
  trust: number
  trades: number
  path: Route
  sea?: boolean
}
export interface Cargo {
  departed?: number
  rail?: boolean
  cart?: boolean
  from: number
  to: number
  good: Good
  amount: number
  path: Route
  index: number
  air?: boolean
  sea?: boolean
}
export interface Society extends Point {
  id: number
  name: string
  color: number
  since: number
  zone: number
  children: number
  adults: number
  elders: number
  births: number
  deaths: number
  stock: Stocks
  water: number
  soil: number
  cohesion: number
  pressure: number
  curiosity: number
  openness: number
  explored: number
  tasks: number[]
  priority: string
  crafts: Craft[]
  learning: number[]
  plots: Plot[]
  retrySite?: number
  route: Route
  tracked: boolean
  produced: number
  consumed: number
  spoiled: number
  harvest: number
  arrived: number
}
export interface Climate {
  rain: number
  water: number
  heat: number
  condition: string
}
export interface Chronicle {
  day: number
  ids?: number[]
  people: number[]
  houses: number[]
  production: number[]
  births: number
  deaths: number
}
export interface Community {
  rng: number
  societies: Society[]
  links: Contact[]
  cargo: Cargo[]
  ruins: Plot[]
  climates: Climate[]
  chronicle: Chronicle[]
  founders: number
  contacts: number
  knownPairs: number[]
  migrations: number
  abandoned: number
  exchanges: number
}
export const population = (g: Society) => g.children + g.adults + g.elders
export const complete = (p: Plot) => p.work >= costs[p.kind][3]
export const has = (g: Society, k: Structure) => g.plots.some((p) => p.kind === k && complete(p))
export const stage = (g: Society) =>
  !population(g)
    ? 'Lost'
    : g.route.length
      ? 'Migrating'
      : has(g, 'Hall')
        ? 'Town'
        : has(g, 'House') || has(g, 'Field')
          ? 'Village'
          : has(g, 'Hut')
            ? 'Hamlet'
            : has(g, 'Camp')
              ? 'Camp'
              : 'Nomadic'
export const radius = (g: Society) => Math.min(48, 7 + Math.sqrt(population(g)) * 2.5 + g.plots.length)
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
export const dayAt = (time: number) => Math.floor(time / 180 + 0.375)
export const dateAt = (time: number) => {
  const day = dayAt(time)
  return (
    'Y' + (1 + Math.floor(day / 12)) + ' · ' + seasons[Math.floor(day / 3) % 4] + ' ' + ((day % 3) + 1)
  )
}
export function news(
  s: State,
  g: Society,
  category: Entry['category'],
  text: string,
  cause: string,
  value: number,
  other?: Society,
) {
  record(
    s,
    category,
    g.name + ' · ' + text,
    cause,
    value,
    g,
    [],
    category === 'extinction' ? 'critical' : category === 'migration' ? 'warning' : 'info',
  )
  const e = s.events[0]
  e.groups = other ? [g.id, other.id] : [g.id]
}
export const importance = (e: Entry) =>
  e.category === 'conflict' || e.category === 'space' || e.category === 'evolution'
    ? 7
    : e.category === 'leadership' && e.text.includes('took office')
      ? 2
      : e.category === 'climate'
        ? 1
        : e.category === 'technology' || e.category === 'leadership' || e.category === 'culture'
          ? 5
          : e.severity === 'critical'
            ? 6
            : e.category === 'diplomacy' || e.category === 'civilisation'
              ? 5
              : e.groups || e.category === 'intervention'
                ? 4
                : e.severity === 'warning'
                  ? 3
                  : 1
