import type { Config } from '../world/planet'
import type { Community } from './society'
import { clamp, type Point, type Random } from '../world/math'
export const species = ['Ridgehorn', 'Duskfang'] as const
export type Species = (typeof species)[number]
export const rules = { founders: { Ridgehorn: 88, Duskfang: 12 }, dt: 0.1, day: 180, mutation: 0.08 }
export const traits = [
  'size',
  'legs',
  'speed',
  'stamina',
  'efficiency',
  'senses',
  'fear',
  'social',
  'aggression',
  'maturity',
  'lifespan',
  'coat',
  'ornament',
] as const
export type Genes = Record<(typeof traits)[number], number>
export function genome(random: Random, a?: Genes, b?: Genes) {
  const genes = {} as Genes
  let mutations = 0
  for (const key of traits) {
    let value = random.range(0.78, 1.22)
    if (a && b) {
      const t = random.next()
      value = t * a[key] + (1 - t) * b[key]
      if (random.next() < rules.mutation) {
        mutations++
        value += random.range(-0.088, 0.088)
      }
    }
    genes[key] = clamp(value, 0.67, 1.33)
  }
  return { genes, mutations }
}
export const activities = [
  'Explore',
  'Graze',
  'Seek food',
  'Drink',
  'Seek water',
  'Rest',
  'Flee',
  'Herd',
  'Stalk',
  'Pursue',
  'Court',
  'Feed',
  'Recover',
] as const
export interface Animal extends Point {
  id: number
  kind: Species
  female: boolean
  age: number
  generation: number
  parents: number[]
  children: number
  genes: Genes
  speed: number
  heading: number
  health: number
  hunger: number
  thirst: number
  energy: number
  fear: number
  action: (typeof activities)[number]
  target: Point
  other: number
  memory: number
  forage?: { cell: number; seen: number; expected: number; source: number }
  ready: number
  cool: number
  stuck: number
  path: number[]
  chase: number
  tracked: boolean
}
export interface Entry extends Point {
  id: number
  time: number
  category:
    | 'ecology'
    | 'life'
    | 'climate'
    | 'intervention'
    | 'genetics'
    | 'diplomacy'
    | 'settlement'
    | 'civilisation'
    | 'migration'
    | 'discovery'
    | 'economy'
    | 'extinction'
    | 'leadership'
    | 'conflict'
    | 'culture'
    | 'space'
    | 'exploration'
    | 'evolution'
    | 'rules'
    | 'technology'
  groups?: number[]
  severity: 'info' | 'warning' | 'critical'
  ids: number[]
  text: string
  cause: string
  value: number
}
export interface Sample {
  time: number
  counts: number[]
  food: number
  traits: { mean: number; bins: number[] }[][]
}
export interface Remains {
  animal: Animal
  time: number
  cause: string
}
export interface State {
  version: 6
  age: import('./age').Age
  config: Config
  civic: Community
  seed: number
  tick: number
  nextId: number
  rng: number
  animals: Animal[]
  food: number[]
  rain: number
  weatherUntil: number
  births: number
  deaths: number
  introduced: number
  generation: number
  events: Entry[]
  serial: number
  interventions: number
  samples: Sample[]
  dead: Remains[]
  mutation: boolean
  scarce: boolean
  baseline: number[]
  herd: Point
  lastMigration: number
}
export type Change =
  | 'Rainfall'
  | 'Dry period'
  | 'Restore vegetation'
  | 'Strip forage'
  | 'Warming'
  | 'Cooling'
  | Species
  | 'Reset'
export const seconds = (s: State) => s.tick * rules.dt
export const hour = (s: State) => (9 + (seconds(s) * 24) / rules.day) % 24
export const stamp = (s: number) =>
  'Day ' +
  (1 + Math.floor((s + (rules.day * 9) / 24) / rules.day)) +
  ' · ' +
  new Date((((s / rules.day) * 24 + 9) % 24) * 3600000).toISOString().slice(11, 16)
export const active = (a: Animal) =>
  a.age > 0.85 * a.genes.maturity &&
  a.ready <= 0 &&
  a.energy > 0.39 &&
  a.hunger < 0.61 &&
  a.thirst < 0.64 &&
  a.health > 0.65
