import { clamp, dist, mix, type Point } from '../world/math'
import type { Person } from './age'
import type { Habitat } from './grid'
import { readAgent } from './minds'
import type { State } from './model'
import type { Society, Structure } from './society'
import { network } from './streets'

export interface Site extends Point {
  id: number
  group: number
  since: number
}
interface House extends Site {
  name: string
  color: number
  site: Structure
}
export interface Order extends House {
  charter?: 'Independent' | 'Opposed' | 'Sponsored'
  discoveries?: string[]
  parent?: number
  decision?: {
    tick: number
    actor: number
    partner: number
    objective: string
    reason: string
    result: string
    alternative: string
  }
  symbol: string
  founder: number
  members: number[]
  leader: number
  purpose: string
  discipline: string
  reputation: number
  resources: number
  secrecy: number
  history: string[]
  last: number
  meetings: number
  active: boolean
}
export interface School extends House {
  teacher: number
  pupils: number[]
  graduates: number
  discipline: string
  credit: number
  exchanges: number
  correspondence?: number
  received?: number
}
export interface Faith extends House {
  founder: number
  leader: number
  followers: number
  saint: number
  symbol: string
  stories: string[]
  history: string[]
  festivals: number
  last: number
}
export interface Account extends Site {
  witness: number
  source: number
  occasion: number
  phenomenon: string
  kind: 'Seen' | 'Testimony' | 'Rumour' | 'Dream'
  interpretation?: string
  reaction: string
  belief: number
  fear: number
  parent: number
}
export interface Prayer extends Site {
  petitioner: number
  kind: string
  reason: string
  target: number
  status: 'Open' | 'Answered' | 'Ignored' | 'Expired'
  result: string
}
export const objects = [
  'Crown',
  'Enchanted book',
  'Healing crystal',
  'Alien device',
  'Ring',
  'Blueprint',
  'Cursed statue',
  'Portal key',
  'Relic',
] as const
export interface Relic extends Site {
  name: string
  kind: (typeof objects)[number]
  color: number
  creator: number
  owner: number
  ability: string
  status: 'Carried' | 'Displayed' | 'Lost' | 'Hidden' | 'Destroyed'
  charges: number
  history: string[]
  used: number
}
export interface Monument extends Site {
  name: string
  subject: number
  subjectName: string
  shape: number
  hair: number
  skin: number
  cloth: number
  height: number
  width: number
  color: number
  work: number
  finished?: number
  purpose: string
  builders: number
  invested: number
}
export interface Study {
  group: number
  person: number
  discipline: string
  goal: string
  practice: number
  mastery: number
  mentor: number
  trials: number
  failed: number
  lesson: string
  origin: string
}
export interface Energy {
  group: number
  stored: number
  capacity: number
  spent: number
  last: number
  evidence: number
  encounters: number
  delivery: number
  lastRite: number
}
export interface Ceremony extends Site {
  kind: 'Study' | 'Ritual' | 'Prayer' | 'Meeting' | 'Pilgrimage' | 'Teaching' | 'Build' | 'Discovery'
  actor: number
  participant: number
  until: number
  color: number
  approach: Point[]
  partner: Point[]
}
export interface Sign extends Site {
  actor: number
  until: number
  kind: 'Dream' | 'Sky sign' | 'Neris visitor'
}
export interface Myth {
  signs: Sign[]
  next: number
  seed: number
  last: number
  orders: Order[]
  schools: School[]
  faiths: Faith[]
  accounts: Account[]
  requests: Prayer[]
  relics: Relic[]
  monuments: Monument[]
  studies: Study[]
  energy: Energy[]
  scenes: Ceremony[]
}
export function mythology(): Myth {
  return {
    signs: [],
    next: 1,
    seed: 0,
    last: 0,
    orders: [],
    schools: [],
    faiths: [],
    accounts: [],
    requests: [],
    relics: [],
    monuments: [],
    studies: [],
    energy: [],
    scenes: [],
  }
}

export function site(s: State, g: Society, p: Point): Site {
  return { id: s.age.realm.myth.next++, group: g.id, since: s.tick, x: p.x, z: p.z }
}

export function resource(s: State, g: Society) {
  const m = s.age.realm.myth
  let a = m.energy.find((q) => q.group === g.id)
  if (!a) {
    a = {
      group: g.id,
      stored: 0,
      capacity: 0,
      spent: 0,
      last: 0,
      evidence: 0,
      encounters: 0,
      delivery: 0,
      lastRite: 0,
    }
    m.energy.push(a)
  }
  return a
}

export function spend(a: Energy, cost: number) {
  if (a.stored < cost) return false
  a.stored -= cost
  a.spent += cost
  return true
}
export function log(history: string[], line: string) {
  if (history[0] === line) return
  history.unshift(line)
  // Preserve the founding entry alongside the most recent changes.
  if (history.length > 8) history.splice(7, 1)
}

const neighbourhoods = new WeakMap<Habitat, ReturnType<typeof network>>()
export function gather(
  s: State,
  h: Habitat,
  g: Society,
  destination: Point,
  kind: Ceremony['kind'],
  actor: Person,
  companion?: Person,
  color = g.color,
) {
  const m = s.age.realm.myth
  const busy = (c: Person) => !!c.gift?.body || (c.life?.holdUntil ?? 0) > s.tick || !!c.mind?.cargo
  if (busy(actor) || (companion && busy(companion))) return
  if (
    g.route.length ||
    m.scenes.length >= 32 ||
    m.scenes.some((q) => q.group === g.id && q.until > s.tick)
  )
    return
  let local = neighbourhoods.get(h)
  if (!local) {
    local = network(h.map, true)
    neighbourhoods.set(h, local)
  }
  const net = local(g)
  const finish = net.approach(destination)
  if (!finish.length || dist(finish.at(-1)!, destination) > 5) return
  const route = (c: Person) => {
    const start = readAgent(c, s.tick) ?? net.hub ?? g
    const back = net.approach(start)
    if (!back.length || dist(back.at(-1)!, start) > 2.3) return []
    // Join paths at the last common junction to avoid retracing shared edges.
    let i = 0
    while (i + 1 < back.length && back[i + 1] === finish[i + 1]) i++
    const path = back
      .slice(i)
      .reverse()
      .concat(finish.slice(i + 1))
    path[0] = { x: start.x, z: start.z }
    return path.length <= 48 ? path : []
  }
  const approach = route(actor)
  if (!approach.length) return
  const partner = companion && companion.id !== actor.id ? route(companion) : []
  if (companion && !partner.length) return
  const duration = 132 + Math.max(approach.length, partner.length) * 26
  m.scenes.push({
    ...site(s, g, destination),
    actor: actor.id,
    participant: companion?.id ?? 0,
    kind,
    color,
    until: s.tick + duration,
    approach,
    partner,
  })
}

export function mythPose(s: State, id: number, tick = s.tick) {
  if (!id) return
  const q = s.age.realm?.myth.scenes.find(
    (x) => (x.actor === id || x.participant === id) && x.since <= tick && x.until > tick,
  )
  if (!q) return
  const lead = q.actor === id
  const path = lead ? q.approach : q.partner
  const stage = (tick - q.since) / (q.until - q.since)
  const p = clamp(Math.min(stage, 1 - stage) / 0.36) * (path.length - 1)
  const index = Math.floor(p),
    a = path[index],
    b = path[index + 1] ?? a
  const moving = index + 1 < path.length
  const x = mix(a.x, b.x, p - index),
    z = mix(a.z, b.z, p - index)
  const yaw = moving
    ? Math.atan2(b.x - a.x, b.z - a.z) + (stage > 0.5 ? Math.PI : 0)
    : Math.atan2(q.x - x, q.z - z)
  const separation = (lead ? -0.46 : 0.46) * Math.min(1, stage * 12, (1 - stage) * 12)
  return {
    x: x + Math.cos(yaw) * separation,
    z: z - Math.sin(yaw) * separation,
    yaw,
    moving,
    working: !moving,
    carrying: moving && stage < 0.5 && q.kind === 'Build',
    job: q.kind,
  }
}
