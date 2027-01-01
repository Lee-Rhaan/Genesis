import { clamp, dist, Random } from '../world/math'
import { notable, type Person, remember, YEAR } from './age'
import { gift, hasGift, inherit } from './ascension'
import type { Habitat } from './grid'
import type { Household, Life } from './lives'
import { readAgent } from './minds'
import type { State } from './model'
import { complete, has, news, population, type Society } from './society'

const roots = ['Ael', 'Ve', 'Ish', 'Ona', 'Ra', 'Liv', 'Sye', 'Num', 'Tor', 'Ami', 'Zel', 'Ula']
const ends = ['en', 'an', 'eth', 'ara', 'orn', 'esh', 'elle', 'ur', 'uri', 'uel']
export function identity(s: State, g: Society, c: Person, parents: Person[] = []) {
  const r = new Random(s.seed ^ Math.imul(c.id, 3219327)),
    x = g.x,
    z = g.z
  const first = parents[0]
  const mix = (read: (l: Life) => number) =>
    parents.length
      ? clamp(parents.reduce((n, p) => n + read(p.life!), 0) / parents.length + r.range(-0.17, 0.17))
      : r.next()
  const l: Life = {
    // Founders and promoted adults have an observed age at first census.
    // Legacy appointment/tenure dates are not invented birth certificates.
    age: first ? 0 : r.range(18, 44),
    joined: s.tick,
    holdUntil: 0,
    hold: '',
    birthplace: { x, z },
    residence: { x, z },
    family:
      first?.life?.family ??
      roots[Math.floor(r.next() * roots.length)] + ends[Math.floor(r.next() * ends.length)],
    generation: first ? Math.max(...parents.map((p) => p.life!.generation)) + 1 : 1,
    parents: parents.map((p) => p.id),
    children: [],
    bonds: [],
    partner: 0,
    guardian: first?.id ?? 0,
    health: c.gift?.health ?? 1,
    condition: 'Well',
    emotion: 'Hopeful',
    grief: 0,
    hope: 0.6,
    fear: 0,
    affection: 0,
    reputation: 0,
    education: first ? 0 : c.skill,
    ambition: mix((q) => q.ambition),
    sociability: mix((q) => q.sociability),
    loyalty: mix((q) => q.loyalty),
    belief: first?.life?.belief ?? 'Undecided',
    ambitionGoal: first
      ? 'Learn from caregivers'
      : c.vision > c.empathy
        ? 'Develop a craft'
        : 'Support the community',
    achievements: [],
    heir: 0,
    cause: '',
  }
  c.life = l
  gift(c)
  return l
}
export function award(c: Person, text: string) {
  const l = c.life!
  if (l.achievements.includes(text)) return
  l.achievements.unshift(text)
  l.achievements.length = Math.min(6, l.achievements.length)
  l.reputation = clamp(l.reputation + 0.12)
  remember(c, text)
}
export function hold(c: Person, text: string, end: number) {
  const l = c.life!
  if (l.holdUntil > end) return
  l.holdUntil = end
  l.hold = text
  c.goal = text
}
export function care(s: State, g: Society, r: Random, years: number) {
  const p = s.age.polities[g.id],
    k = p.kin!
  const medicine = p.adopted.includes('Medicine')
  const candidates = p.people.filter((c) => c.life!.health > 0.45)
  const caregiver = candidates.sort((a, b) => b.empathy + b.skill - a.empathy - a.skill)[0]
  k.caregiver = caregiver?.id ?? 0
  const nutrition = clamp(g.stock.food / Math.max(1, population(g) * 0.6))
  const stress = g.pressure * 0.5 + (1 - nutrition) * 0.28 + (1 - g.water) * 0.22
  const clinic = has(g, 'Well')
  for (const c of [...p.people, ...k.children]) {
    const l = c.life!,
      v = gift(c)
    l.health = clamp(v.health)
    const frailty = l.age < 5 || l.age > 60 ? 1.4 : 1
    const exposure = Math.min(0.3, years * frailty * (stress + 0.04) * (clinic ? 0.36 : 0.7))
    const protectedBody = hasGift(c, 'Invulnerability')
    const old = l.condition
    if (!protectedBody && old === 'Well' && r.next() < exposure) {
      l.condition =
        p.defense && c.courage > 0.6
          ? 'Injury'
          : (c.mind?.energy ?? 1) < 0.2
            ? 'Exhaustion'
            : 'Dusk haze'
      l.health = clamp(l.health - 0.17 - 0.25 * stress)
      remember(c, l.condition + ' in ' + g.name)
    }
    if (l.health < 1 && l.health > 0) {
      const help = caregiver && caregiver !== c && caregiver.life!.holdUntil <= s.tick
      const amount = Math.min(1, years)
      const rest = nutrition * 0.14 + (clinic ? 0.06 : 0) + (medicine ? 0.14 : 0)
      const magic = hasGift(c, 'Regeneration')
        ? 0.9
        : help && hasGift(caregiver, 'Supernatural healing')
          ? 0.75
          : 0
      const risk = stress > 0.62 && !protectedBody ? (stress - 0.62) * 0.8 : 0
      l.health = clamp(l.health + amount * (rest * v.recovery + magic - risk + (help ? 0.12 : 0)))
      if (help && l.health < 0.8) {
        const cost = Math.min(p.treasury, amount * 0.5)
        p.treasury -= cost
        caregiver.wealth += cost
        caregiver.skill = clamp(caregiver.skill + amount * 0.03)
        hold(caregiver, 'Care for ' + c.name, s.tick + 180)
        hold(c, 'Receive care from ' + caregiver.name, s.tick + 180)
      }
      if (old !== 'Well' && l.health > 0.91) {
        l.condition = 'Well'
        remember(c, 'Recovered from ' + old)
        if (help) {
          k.treated++
          award(caregiver, 'Helped ' + c.name + ' recover')
          remember(c, 'Grateful to ' + caregiver.name + ' for care')
        }
      }
    }
    if (l.health >= 1) l.condition = 'Well'
    if (l.health < 0.45 && l.health > 0) hold(c, 'Rest and recover', s.tick + 300)
    v.health = l.health
    l.grief *= Math.exp(-years * 1.7)
    l.fear = clamp(
      l.fear * Math.exp(-years * 4) + Math.min(1, years) * (0.6 * stress + 0.4 * Number(!!p.defense)),
    )
    l.hope = clamp(l.hope + (nutrition * g.cohesion - l.hope) * Math.min(1, years))
    l.emotion =
      l.grief > 0.18
        ? 'Grieving'
        : l.fear > 0.35
          ? 'Afraid'
          : l.health < 0.6
            ? 'Worried'
            : l.affection > 0.65
              ? 'Affectionate'
              : l.hope > 0.7
                ? 'Hopeful'
                : l.sociability > 0.7 && !l.bonds.length
                  ? 'Lonely'
                  : 'Calm'
    l.ambitionGoal =
      l.grief > 0.32
        ? 'Seek family support'
        : l.health < 0.6
          ? 'Recover'
          : l.children.length && nutrition < 0.6
            ? 'Provide food'
            : l.ambition > 0.68
              ? 'Become a master of my craft'
              : l.sociability > 0.5
                ? 'Help neighbours'
                : 'Learn independently'
    if (c.mind?.technique) award(c, 'Learned selective picking')
    if ((c.mind?.lessons ?? 0) > 0) award(c, 'Shared practical knowledge')
  }
}

function bond(c: Person, other: Person, amount: number) {
  const l = c.life!
  let b = l.bonds.find((x) => x.id === other.id)
  if (!b) {
    b = { id: other.id, trust: 0.24, visits: 0 }
    if (l.bonds.length >= 8) l.bonds.sort((a, b) => a.trust - b.trust).shift()
    l.bonds.push(b)
  }
  b.trust = clamp(b.trust + amount)
  b.visits = Math.min(100000, b.visits + 1)
  return b
}
function compatible(a: Person, b: Person) {
  const x = a.life!,
    y = b.life!
  if (x.age < 18 || y.age < 18 || x.partner || y.partner || x.guardian || y.guardian) return false
  return (
    !x.parents.includes(b.id) &&
    !y.parents.includes(a.id) &&
    !x.children.includes(b.id) &&
    !y.children.includes(a.id) &&
    !x.parents.some((id) => y.parents.includes(id)) &&
    x.family !== y.family
  )
}
function gathering(s: State, k: Household, g: Society, pair: Person[], activity: string) {
  const end = s.tick + 600
  k.ceremony = {
    pair: pair.map((c) => c.id),
    since: s.tick,
    until: end,
    activity,
    site: { x: g.x, z: g.z + 3.4 },
  }
  for (const c of pair) hold(c, activity, end)
}
function encounter(s: State, g: Society, a: Person, b: Person, r: Random, years: number) {
  const p = s.age.polities[g.id],
    k = p.kin!,
    x = a.life!,
    y = b.life!
  if (x.holdUntil > s.tick || y.holdUntil > s.tick) return
  const here = readAgent(a, s.tick) ?? x.residence,
    there = readAgent(b, s.tick) ?? y.residence
  if (years < 0.25 && dist(here, there) > 8) return
  const shared = a.job === b.job || a.mind?.mentor === b.id || b.mind?.mentor === a.id
  const friction = g.pressure * (1 - x.loyalty * y.loyalty) + Math.abs(a.vision - b.vision) * 0.25
  const common = 0.045 + (shared ? 0.09 : 0) + 0.05 * (a.empathy + b.empathy) - friction * 0.38
  const first = bond(a, b, common + 0.055 * x.sociability)
  const second = bond(b, a, common + 0.055 * y.sociability)
  if (x.grief > 0.2 && b.empathy > 0.55 && second.trust > 0.4) {
    x.grief = clamp(x.grief - 0.04)
    remember(a, b.name + ' offered comfort')
  }
  if (x.partner === b.id) {
    if (Math.min(first.trust, second.trust) < 0.14 && g.pressure > 0.45) {
      x.partner = y.partner = 0
      x.affection = y.affection = 0.2
      remember(a, 'Separated from ' + b.name)
      remember(b, 'Separated from ' + a.name)
      news(
        s,
        g,
        'culture',
        'Household separated',
        a.name + ' and ' + b.name + ' · low trust under pressure',
        g.pressure,
      )
    }
    return
  }
  if (!compatible(a, b) || k.ceremony || first.visits < 3 || second.visits < 3) return
  // Both adults must independently accept. Neither age nor a player command
  // can force an existing bond to change.
  const accept = (l: Life, t: number) =>
    t > 0.6 && l.health > 0.55 && l.grief < 0.3 && r.next() < 0.36 + 0.4 * l.sociability
  if (!accept(x, first.trust) || !accept(y, second.trust)) return
  x.partner = b.id
  y.partner = a.id
  x.affection = y.affection = Math.min(first.trust, second.trust)
  remember(a, 'Formed a household with ' + b.name)
  remember(b, 'Formed a household with ' + a.name)
  k.unions++
  const ritual = p.adopted.includes('Ritual')
  gathering(s, k, g, [a, b], ritual ? 'Wedding gathering' : 'Household gathering')
  news(
    s,
    g,
    'culture',
    a.name + ' and ' + b.name + (ritual ? ' married' : ' formed a household'),
    first.visits + ' local encounters · mutual trust ' + Math.round(100 * x.affection) + '%',
    x.affection,
  )
}
function raise(s: State, g: Society, a: Person, b: Person, r: Random) {
  const p = s.age.polities[g.id],
    k = p.kin!
  const c = notable(s, g, r, a)
  c.born = s.tick
  c.skill = 0
  c.goal = 'Rest with family'
  const inherited = (x: number, y: number) => clamp((x + y) / 2 + r.range(-0.1, 0.1))
  c.shape = inherited(a.shape, b.shape)
  c.courage = inherited(a.courage, b.courage)
  c.empathy = inherited(a.empathy, b.empathy)
  c.vision = inherited(a.vision, b.vision)
  c.hair = r.next() < 0.5 ? a.hair : b.hair
  const l = identity(s, g, c, [a, b])
  inherit(s, c, a, b)
  k.children.push(c)
  for (const parent of [a, b]) {
    const family = parent.life!
    family.children.push(c.id)
    if (family.children.length > 24) family.children.shift()
    remember(parent, 'Welcomed ' + c.name + ' ' + l.family)
  }
  k.lastBirth = s.tick
  gathering(s, k, g, [a, b], 'Welcome ' + c.name)
  news(
    s,
    g,
    'life',
    c.name + ' ' + l.family + ' was born',
    'Child of ' + a.name + ' and ' + b.name + ' · generation ' + l.generation,
    c.id,
  )
}

export function social(s: State, h: Habitat, g: Society, r: Random, years: number, births: number) {
  const p = s.age.polities[g.id],
    k = p.kin!
  if (k.ceremony && s.tick >= k.ceremony.until) delete k.ceremony
  if (g.route.length) {
    for (const c of [...p.people, ...k.children]) c.life!.residence = { x: g.x, z: g.z }
    return
  }
  const homes = g.plots.filter((b) => (b.kind === 'Hut' || b.kind === 'House') && complete(b))
  const school = has(g, 'School')
  for (const c of p.people) {
    const l = c.life!
    const home = homes[(Math.min(c.id, l.partner || c.id) - 1) % Math.max(1, homes.length)] ?? g
    // An apron at the edge of a real dwelling, never inside its footprint.
    for (const [dx, dz] of [
      [0, 3.3],
      [3.3, 0],
      [0, -3.3],
      [-3.3, 0],
    ]) {
      const x = home.x + dx,
        z = home.z + dz
      if (h.walk(x, z) && !g.plots.some((b) => b !== home && Math.hypot(x - b.x, z - b.z) < 3.15)) {
        l.residence = { x, z }
        break
      }
    }
  }
  for (let i = 0; i < p.people.length; i++)
    for (let j = i + 1; j < p.people.length; j++) encounter(s, g, p.people[i], p.people[j], r, years)
  const pair = p.people.find(
    (c) =>
      c.life!.partner &&
      c.life!.health > 0.55 &&
      c.life!.age < 62 &&
      c.life!.grief < 0.32 &&
      c.life!.holdUntil <= s.tick,
  )
  const second = pair && p.people.find((q) => q.id === pair.life!.partner)
  // A named birth claims a real, newly counted member of the child cohort.
  if (
    births > 0 &&
    pair &&
    second &&
    second.life!.age >= 18 &&
    second.life!.age < 62 &&
    second.life!.health > 0.55 &&
    !k.ceremony &&
    k.children.length < Math.min(g.children, 3) &&
    k.children.length + p.people.length < 12 &&
    g.stock.food > 1 &&
    s.tick - k.lastBirth > YEAR * 0.7 &&
    g.pressure < 0.65
  ) {
    raise(s, g, pair, second, r)
  }
  for (const c of k.children) {
    const l = c.life!
    let guardian = p.people.find((q) => q.id === l.guardian)
    if (!guardian) {
      guardian = p.people.find((q) => l.parents.includes(q.id)) ?? p.people.find((q) => q.empathy > 0.46)
      if (guardian) {
        l.guardian = guardian.id
        remember(c, guardian.name + ' became my guardian')
        remember(guardian, 'Took responsibility for ' + c.name)
      }
    }
    l.residence = guardian ? { ...guardian.life!.residence } : { x: g.x, z: g.z + 3.3 }
    if (l.age >= 3) {
      const tuition = school ? 0.12 : (guardian?.skill ?? 0)
      l.education = clamp(l.education + years * (0.02 + tuition * 0.12 + (school ? 0.04 : 0)))
      c.skill = clamp(c.skill + years * 0.046 * l.education)
      if (guardian && guardian.life!.belief !== 'Undecided' && l.belief === 'Undecided')
        l.belief = guardian.life!.belief
    }
    c.goal =
      l.age < 3
        ? 'Rest with family'
        : l.age < 12
          ? school
            ? 'Attend school'
            : 'Learn from a caregiver'
          : 'Practise a craft'
  }
  if (k.ceremony) {
    const a = p.people.find((c) => c.id === k.ceremony!.pair[0])
    if (a) k.ceremony.site = { ...a.life!.residence }
  }
}
