import { clamp, type Point, Random } from '../world/math'
import { notable, type Person, remember } from './age'
import { gift, hasGift } from './ascension'
import { bury, memorials, returnFromGrave } from './lifeHistory'
import { care, identity, social } from './lifeSocial'
import { abandon } from './settlements'
import { news, population } from './society'

export { lifeScene } from './lifeHistory'
export { validKin, validLife } from './lifeSave'

import type { Habitat } from './grid'
import type { State } from './model'
import type { Society } from './society'

export interface Life {
  age: number
  holdUntil: number
  hold: string
  joined: number
  generation: number
  family: string
  birthplace: Point
  residence: Point
  parents: number[]
  children: number[]
  partner: number
  guardian: number
  bonds: { id: number; trust: number; visits: number }[]
  health: number
  condition: string
  emotion: string
  grief: number
  hope: number
  fear: number
  affection: number
  reputation: number
  education: number
  ambition: number
  sociability: number
  loyalty: number
  belief: string
  ambitionGoal: string
  achievements: string[]
  heir: number
  cause: string
  diedAt?: Point
}

export interface Grave extends Point {
  id: number
  name: string
  cause: string
  age: number
  death: number
  stage: 'Vigil' | 'Procession' | 'Burial' | 'Buried' | 'Stirring' | 'Rising' | 'Returned' | 'Restored'
  since: number
  duration: number
  witnesses: number[]
  visitors: number[]
  path: Point[]
  heir: number
  estate: number
  visits: number
  tracked: boolean
  spirit: boolean
  recorded: boolean
  lastVisit: number
  custom: string
  location: Point
  sampled: boolean
  returnee?: Point & { target: Point; objective: string; started: number; duration: number }
}

export interface Household {
  children: Person[]
  graves: Grave[]
  births: number
  deaths: number
  restored: number
  treated: number
  unions: number
  caregiver: number
  lastBirth: number
  ceremony?: { pair: number[]; since: number; until: number; activity: string; site: Point }
  cemetery?: Point
  seed: number
}

export interface LifeMark extends Point {
  id: number
  kind: 'Child' | 'Mourner' | 'Undead' | 'Spirit' | 'Visitor' | 'Partner'
  action: string
  heading: number
  moving: boolean
  progress: number
  grave: number
}
// A name is an identity within a census, never a second person in the totals.
// A persisted independent stream prevents rendering or UI reads from rolling
// another set of traits.
export const maxNamed = 12
export function ensureKin(s: State, g: Society): Household {
  const p = s.age.polities[g.id]
  p.kin ??= {
    children: [],
    graves: [],
    births: g.births,
    deaths: g.deaths,
    restored: 0,
    treated: 0,
    unions: 0,
    caregiver: 0,
    lastBirth: -21600,
    seed: (s.seed ^ Math.imul(g.id, 2727919)) >>> 0,
  }
  for (const c of p.people) {
    if (!c.life) identity(s, g, c)
  }
  return p.kin
}

export function promote(s: State, g: Society): Person | undefined {
  const k = ensureKin(s, g),
    p = s.age.polities[g.id]
  if (p.people.length >= g.adults || p.people.length + k.children.length >= maxNamed) return
  const r = new Random(k.seed)
  const c = notable(s, g, r)
  k.seed = r.state
  identity(s, g, c)
  p.people.push(c)
  remember(c, 'Joined the named record in ' + g.name)
  return c
}

export function killPerson(s: State, g: Society, c: Person, reason: string, h?: Habitat): boolean {
  const k = ensureKin(s, g),
    p = s.age.polities[g.id]
  if (c.died !== undefined || (!p.people.includes(c) && !k.children.includes(c))) return false
  if (hasGift(c, 'Invulnerability')) return false
  if (!population(g)) return false
  bury(s, g, c, reason, false, false, h)
  if (!population(g)) {
    abandon(s, g)
    news(s, g, 'extinction', 'Last resident died', reason, c.id)
  }
  return true
}
export function triggerReturn(s: State, g: Society, id: number, restore: boolean): boolean {
  return returnFromGrave(s, g, id, restore)
}

export function live(s: State, h: Habitat, g: Society, _r: Random, years: number) {
  const p = s.age.polities[g.id],
    k = ensureKin(s, g),
    random = new Random(k.seed)
  const before = population(g)
  const historical = years >= 1
  const birthCount = Math.max(0, g.births - k.births)
  let unassigned = Math.max(0, g.deaths - k.deaths)
  k.births = g.births
  k.deaths = g.deaths
  memorials(s, h, g, random, years)
  care(s, g, random, years)
  for (const c of [...p.people, ...k.children]) {
    const l = c.life!,
      traits = gift(c)
    const naturalEnd = traits.lifespan
    const ageFree = hasGift(c, 'Immortality')
    l.age = Math.min(1e12, l.age + years * traits.ageing)
    const senescence = l.age >= naturalEnd && !ageFree
    const failure = l.health <= 0 && !hasGift(c, 'Invulnerability')
    if (senescence || failure) {
      if (senescence) l.age = naturalEnd
      const cause = senescence
        ? 'End of lifespan'
        : l.condition === 'Well'
          ? 'Health failure'
          : l.condition
      bury(s, g, c, cause, unassigned > 0, historical, h)
      if (unassigned > 0) unassigned--
      continue
    }
    if (k.children.includes(c) && l.age >= 18) {
      k.children.splice(k.children.indexOf(c), 1)
      if (g.children > 0) {
        g.children--
        g.adults++
      }
      c.goal = 'Begin independent work'
      l.guardian = 0
      l.achievements.push('Reached adulthood in ' + g.name)
      p.people.push(c)
      remember(c, 'Joined the working community')
    }
  }
  // Shrink named cohorts only for a real demographic loss. Before attributing
  // deaths, reconcile the sampled age mix with surviving named residents.
  const rebalance = () => {
    const kMissing = Math.max(0, k.children.length - g.children)
    const aMissing = Math.max(0, p.people.length - g.adults)
    const toYoung = Math.min(kMissing, Math.max(0, g.adults - p.people.length))
    const toAdult = Math.min(aMissing, Math.max(0, g.children - k.children.length))
    g.adults += toAdult - toYoung
    g.children += toYoung - toAdult
    const adultElders = Math.min(g.elders, Math.max(0, p.people.length - g.adults))
    g.elders -= adultElders
    g.adults += adultElders
    const childElders = Math.min(g.elders, Math.max(0, k.children.length - g.children))
    g.elders -= childElders
    g.children += childElders
  }
  rebalance()
  while (g.adults < p.people.length || g.children < k.children.length) {
    const group = g.adults < p.people.length ? p.people : k.children
    const c = group.find((q) => !q.tracked && !hasGift(q, 'Immortality')) ?? group.at(-1)!
    bury(s, g, c, 'Recorded population loss', true, historical, h)
  }
  k.seed = random.state
  while (p.people.length < Math.min(g.adults, s.age.detail)) if (!promote(s, g)) break
  random.state = k.seed
  if (population(g)) social(s, h, g, random, years, birthCount)
  else if (before) {
    abandon(s, g)
    news(
      s,
      g,
      'extinction',
      'Last resident died',
      k.graves[0]?.cause ?? 'No remaining members',
      g.deaths,
    )
  }
  k.seed = random.state
  k.deaths = g.deaths
  for (const c of p.people) {
    const l = c.life!
    l.reputation = clamp(Math.max(l.reputation, c.skill * 0.4 + (p.seat === c.id ? 0.24 : 0)))
  }
}
