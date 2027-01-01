import type { Watch } from './goals'
import type { Person } from './age'
import type { State } from './model'
import { type Point, Random } from '../world/math'
import { mythology } from './traditions'

export const abilities = [
  'Immortality',
  'Invulnerability',
  'Regeneration',
  'Gigantism',
  'Miniaturisation',
  'Super strength',
  'Super speed',
  'Enhanced intelligence',
  'Exceptional memory',
  'Flight',
  'Supernatural healing',
  'Protective barriers',
  'Teleportation',
  'Weather manipulation',
  'Invisibility',
  'Supernatural perception',
  'Elemental manipulation',
  'Telekinesis',
  'Gravity manipulation',
  'Time manipulation',
  'Dream manipulation',
  'Magical transformation',
  'Energy projection',
  'Reality alteration',
  'Cloning',
  'Supernatural resurrection',
  'Spirit communication',
  'Shapeshifting',
] as const
export type Ability = (typeof abilities)[number]
export interface Gift {
  powers: Ability[]
  height: number
  width: number
  lifespan: number
  ageing: number
  health: number
  skin: number
  cloth: number
  affinity: number
  control: number
  inheritance?: number
  hidden: boolean
  cooldown: number
  strength: number
  speed: number
  endurance: number
  memory: number
  recovery: number
  sensitivity: number
  auto: boolean
  last: string
  origin?: Point
  uses: number
  active?: Point & {
    patient?: number
    before?: number
    landing?: Point
    kind: Ability
    start: number
    end: number
  }
  body?: Point & { yaw: number; lift: number; moving: boolean }
}
export function realm() {
  return {
    magic: false,
    undead: false,
    spirits: false,
    rarity: 0.01,
    inheritance: 0.5,
    abundance: 1,
    reveal: false,
    myth: mythology(),
    goals: [] as Watch[],
    experiment: '',
    focus: 0,
    discoveries: [] as { tick: number; subject: number; text: string }[],
  }
}
export function gift(c: Person): Gift {
  c.gift ??= {
    powers: [],
    height: 1,
    width: 1,
    ageing: 1,
    lifespan: 72,
    health: c.life?.health ?? 1,
    skin: c.shape,
    cloth: (c.id % 7) / 7,
    affinity: c.vision,
    control: c.skill,
    hidden: false,
    strength: 1,
    speed: 1,
    endurance: 1,
    memory: 1,
    recovery: 1,
    sensitivity: c.empathy,
    auto: true,
    last: '',
    cooldown: 0,
    uses: 0,
  }
  return c.gift
}
export function hasGift(c: Person, ability: string) {
  return !!c.gift?.powers.includes(ability as Ability)
}
export function scaleOfPerson(c: Person) {
  return (
    (c.gift?.height ?? 1) * (hasGift(c, 'Gigantism') ? 4.5 : hasGift(c, 'Miniaturisation') ? 0.43 : 1)
  )
}
export function bestow(c: Person, ability: Ability) {
  if (!abilities.includes(ability) || hasGift(c, ability)) return false
  const f = gift(c)
  if (ability === 'Gigantism' || ability === 'Miniaturisation')
    f.powers = f.powers.filter((p) => p !== 'Gigantism' && p !== 'Miniaturisation')
  f.powers.push(ability)
  return true
}
export function inherit(s: State, child: Person, first: Person, second?: Person) {
  const r = new Random(s.seed + child.id * 591)
  for (const parent of [first, second])
    if (parent?.gift) {
      const x = parent.gift
      for (const power of x.powers)
        if (s.age.realm.magic && r.next() < (x.inheritance ?? s.age.realm.inheritance))
          bestow(child, power)
      const f = gift(child)
      f.height = (f.height + x.height) / 2
      f.width = (f.width + x.width) / 2
      f.skin = (f.skin + x.skin) / 2
      f.affinity = (f.affinity + x.affinity) / 2
    }
}
export const talents = {
  height: [0.6, 2],
  width: [0.6, 1.5],
  lifespan: [20, 1000],
  ageing: [0, 4],
  health: [0.05, 1],
  skin: [0, 1],
  cloth: [0, 1],
  affinity: [0, 1],
  control: [0, 1],
  inheritance: [0, 1],
  strength: [0.25, 4],
  speed: [0.5, 3],
  endurance: [0.5, 4],
  memory: [0.25, 5],
  recovery: [0.25, 4],
  sensitivity: [0, 1],
} as const
export function validGift(f: Gift) {
  const point = (p: Point) =>
    p && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.abs(p.x) <= 360 && Math.abs(p.z) <= 360
  return (
    !!f &&
    Object.entries(talents).every(([k, [lo, hi]]) => {
      const x = f[k as keyof typeof talents]
      return (
        (k === 'inheritance' && x === undefined) ||
        (typeof x === 'number' && x >= (k === 'health' ? 0 : lo) && x <= hi)
      )
    }) &&
    typeof f.hidden === 'boolean' &&
    typeof f.auto === 'boolean' &&
    typeof f.last === 'string' &&
    f.last.length <= 180 &&
    !/[<>]/.test(f.last) &&
    [f.cooldown, f.uses].every((x) => Number.isSafeInteger(x) && x >= 0) &&
    Array.isArray(f.powers) &&
    f.powers.length <= abilities.length &&
    new Set(f.powers).size === f.powers.length &&
    f.powers.every((x) => abilities.includes(x)) &&
    (!f.origin || point(f.origin)) &&
    (!f.body ||
      (point(f.body) &&
        typeof f.body.moving === 'boolean' &&
        Number.isFinite(f.body.yaw) &&
        f.body.lift >= 0 &&
        f.body.lift <= 80)) &&
    (!f.active ||
      (point(f.active) &&
        abilities.includes(f.active.kind) &&
        Number.isSafeInteger(f.active.start) &&
        Number.isSafeInteger(f.active.end) &&
        ((f.active.patient === undefined && f.active.before === undefined) ||
          (f.active.kind === 'Supernatural healing' &&
            Number.isSafeInteger(f.active.patient) &&
            f.active.patient! > 0 &&
            Number.isFinite(f.active.before) &&
            f.active.before! >= 0 &&
            f.active.before! < 1)) &&
        (!f.active.landing || (f.active.kind === 'Flight' && point(f.active.landing))) &&
        f.active.end > f.active.start))
  )
}
