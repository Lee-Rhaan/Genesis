import { observe, evaluate } from './goals'
// Ascension commands run in the simulation worker. Effects own bounded, serialisable state.
// Manual steering itself is a transient input, never a permanent agent override in a save.
import { clamp, dist, type Point } from '../world/math'
import type { Habitat } from './grid'
import { type Person, lookup, remember } from './age'
import { abilities, type Ability, gift, hasGift, scaleOfPerson, talents } from './ascension'
import { ensureKin, killPerson, promote, triggerReturn } from './lives'
import { omen, advanceMyth, answer, artefact, witness } from './myth'
import { mythPose, objects } from './traditions'
import { readAgent } from './minds'
import { type State, seconds } from './model'
import { complete, costs, news, type Society } from './society'

export function actor(s: State, id: number) {
  for (const p of Object.values(s.age.polities)) {
    const c = p.people.find((v) => v.id === id)
    if (c) return c
  }
}
export function locate(s: State, c: Person) {
  const body = c.gift?.body
  if (body)
    return { ...body, activity: body.lift ? 'In flight' : body.moving ? 'Travelling' : 'Standing' }
  const ritual = mythPose(s, c.id)
  if (ritual) return { ...ritual, activity: ritual.job }
  const q = readAgent(c, s.tick)
  if (q) return q
  const home = lookup(s, c.home)!
  return {
    x: home.x + Math.sin(c.id * 2.39) * 0.65,
    z: home.z + Math.cos(c.id * 2.39) * 0.65,
    yaw: c.id * 2.39,
    activity: c.goal,
  }
}
export function milestone(s: State, c: Person, text: string) {
  const journal = s.age.realm.discoveries
  if (!journal.some((x) => x.text === text && x.subject === c.id)) {
    journal.unshift({ tick: s.tick, subject: c.id, text })
    if (journal.length > 96) journal.pop()
  }
}
export type Scope = 'person' | 'family' | 'bloodline' | 'clan' | 'world'
export interface Profile {
  name: string
  hair: number
  shape: number
  vision: number
  courage: number
  empathy: number
  skill: number
  age: number
  ambition: number
  sociability: number
  loyalty: number
  powers: Ability[]
  hidden: boolean
  auto: boolean
  values: Record<keyof typeof talents, number>
}
export function profile(c: Person, inheritance: number): Profile {
  const f = c.gift ?? gift({ ...c })
  return {
    name: c.name,
    hair: c.hair,
    shape: c.shape,
    vision: c.vision,
    courage: c.courage,
    empathy: c.empathy,
    skill: c.skill,
    age: c.life?.age ?? 25,
    ambition: c.life?.ambition ?? 0.5,
    loyalty: c.life?.loyalty ?? 0.5,
    sociability: c.life?.sociability ?? 0.5,
    powers: [...f.powers],
    hidden: f.hidden,
    auto: f.auto,
    values: Object.fromEntries(
      Object.keys(talents).map((key) => [key, f[key as keyof typeof talents] ?? inheritance]),
    ) as Profile['values'],
  }
}
export function validProfile(d: Profile) {
  return (
    !!d &&
    typeof d.name === 'string' &&
    /^[A-Za-z][A-Za-z -]{0,30}$/.test(d.name) &&
    [d.shape, d.vision, d.empathy, d.courage, d.skill, d.ambition, d.sociability, d.loyalty].every(
      (x) => Number.isFinite(x) && x >= 0 && x <= 1,
    ) &&
    Number.isInteger(d.hair) &&
    d.hair >= 0 &&
    d.hair < 4 &&
    Number.isFinite(d.age) &&
    d.age >= 18 &&
    d.age <= 1e12 &&
    typeof d.auto === 'boolean' &&
    typeof d.hidden === 'boolean' &&
    Array.isArray(d.powers) &&
    d.powers.length <= abilities.length &&
    d.powers.every((x) => abilities.includes(x)) &&
    new Set(d.powers).size === d.powers.length &&
    !(d.powers.includes('Miniaturisation') && d.powers.includes('Gigantism')) &&
    !!d.values &&
    Object.entries(talents).every(([k, [lo, hi]]) => {
      const x = d.values[k as keyof typeof talents]
      return Number.isFinite(x) && x >= lo && x <= hi
    })
  )
}
export function imprint(c: Person, d: Profile, personal = true) {
  const v = gift(c)
  if (personal) {
    c.name = d.name
    if (c.life) c.life.age = d.age
  }
  for (const key of ['hair', 'shape', 'vision', 'empathy', 'courage', 'skill'] as const) c[key] = d[key]
  for (const key of Object.keys(talents) as (keyof typeof talents)[]) v[key] = d.values[key]
  if (c.life)
    Object.assign(c.life, {
      health: v.health,
      ambition: d.ambition,
      sociability: d.sociability,
      loyalty: d.loyalty,
    })
  v.powers = [...d.powers]
  v.auto = d.auto
  v.hidden = d.hidden
  if (v.active && !v.powers.includes(v.active.kind)) {
    delete v.active
    delete v.origin
    delete v.body
  }
}
export function targets(s: State, c: Person, scope: Scope) {
  // Worker snapshots replace person objects. A selection may outlive any
  // particular snapshot, including while the editor is paused.
  const living = Object.values(s.age.polities).flatMap((p) => p.people)
  const selected = living.find((x) => x.id === c.id)
  if (!selected) return []
  const family = selected.life
  if (scope === 'bloodline') {
    // Only follow recorded parent edges, never shared surnames or guardians.
    // Include archived intermediates. Children inherit at birth and cannot be
    // overwritten by a bulk adult profile.
    const next = new Map<number, number[]>()
    for (const x of [...living, ...s.age.past]) {
      for (const parent of x.life?.parents ?? []) {
        const ids = next.get(parent) ?? []
        ids.push(x.id)
        next.set(parent, ids)
      }
    }
    const line = new Set([c.id])
    for (const id of line) for (const child of next.get(id) ?? []) line.add(child)
    return living.filter((x) => line.has(x.id))
  }
  return living.filter(
    (x) =>
      x.id === selected.id ||
      scope === 'world' ||
      (scope === 'clan' && x.home === selected.home) ||
      (scope === 'family' &&
        family &&
        (family.partner === x.id ||
          family.parents.includes(x.id) ||
          family.children.includes(x.id) ||
          x.life?.parents.some((id) => family.parents.includes(id)))),
  )
}
function safe(h: Habitat, s: State, p: Point, scale: number) {
  return (
    h.walk(p.x, p.z) &&
    !s.civic.societies.some(
      (g) =>
        dist(g, p) < 140 && g.plots.some((b) => b.kind !== 'Field' && dist(b, p) < 1.85 + scale * 0.36),
    )
  )
}
export function control(
  s: State,
  h: Habitat,
  c: Person,
  dx: number,
  dz: number,
  run: boolean,
  fly: boolean,
) {
  const f = gift(c),
    src = locate(s, c)
  f.body ??= { x: src.x, z: src.z, yaw: src.yaw, lift: 0, moving: false }
  const b = f.body
  const up = fly && hasGift(c, 'Flight')
  const scale = scaleOfPerson(c)
  const length = Math.hypot(dx, dz)
  const step = (run ? 0.43 : 0.23) * f.speed * (hasGift(c, 'Super speed') ? 1.6 : 1) * Math.sqrt(scale)
  if (length > 0.001) b.yaw = Math.atan2(dx, dz)
  b.moving = false
  if (up) b.lift = Math.min(15, b.lift + 0.65)
  else if (safe(h, s, b, scale)) b.lift = Math.max(0, b.lift - 0.7)
  if (length < 0.001) return
  const half = h.map.half - 2
  for (const turn of [0, 0.5, -0.5, 1, -1]) {
    const yaw = b.yaw + turn
    const to = {
      x: clamp(b.x + Math.sin(yaw) * step, -half, half),
      z: clamp(b.z + Math.cos(yaw) * step, -half, half),
    }
    if (b.lift > 2 || safe(h, s, to, scale)) {
      b.x = to.x
      b.z = to.z
      b.moving = true
      break
    }
  }
}
function clone(s: State, g: Society, c: Person) {
  const other = promote(s, g)
  if (!other) return false
  imprint(other, profile(c, s.age.realm.inheritance), false)
  other.tracked = true
  remember(other, 'Received the trait profile of ' + c.name)
  milestone(s, other, 'A shared likeness')
  return true
}
// Both deliberation and execution use the same visible set. An injury beyond
// the caster's reach cannot cause a cast on a healthy bystander.
function patientInReach(s: State, g: Society, c: Person) {
  const at = locate(s, c)
  let patient: Person | undefined
  for (const q of s.age.polities[g.id].people) {
    if (
      q.id === c.id ||
      q.died !== undefined ||
      !q.life ||
      q.life.health >= (patient?.life?.health ?? 1)
    )
      continue
    if (dist(locate(s, q), at) < 24) patient = q
  }
  return patient
}
function heal(c: Person) {
  const f = gift(c)
  f.health = 1
  if (c.life) {
    c.life.health = 1
    c.life.condition = 'Well'
    c.life.hope = clamp(c.life.hope + 0.35)
  }
}
export function cast(
  s: State,
  h: Habitat,
  g: Society,
  c: Person,
  kind: Ability,
  reason: string,
  manual = false,
) {
  const r = s.age.realm
  if (!r.magic || !hasGift(c, kind) || c.died !== undefined || !abilities.includes(kind)) return false
  const f = gift(c),
    p = s.age.polities[g.id],
    at = locate(s, c)
  if (!manual && f.cooldown > s.tick) return false
  const work = g.plots.find((b) => !complete(b))
  const friend = kind === 'Supernatural healing' ? patientInReach(s, g, c) : undefined
  const before = friend?.life?.health
  const grave = p.kin?.graves.find((x) => x.stage === 'Buried')
  const personal = c.life!
  let landing: Point | undefined
  let duration = kind === 'Flight' ? 180 : kind === 'Protective barriers' ? 720 : 140
  switch (kind) {
    case 'Cloning':
      if (!clone(s, g, c)) return false
      break
    case 'Supernatural resurrection':
      if (!grave || !triggerReturn(s, g, grave.id, true)) return false
      break
    case 'Spirit communication': {
      if (!r.spirits || !grave) return false
      const memory = s.age.past.find((v) => v.id === grave.id)?.memories[0]
      if (!memory) return false
      remember(c, grave.name + ' remembered ' + memory.slice(0, 120))
      grave.spirit = true
      break
    }
    case 'Supernatural healing':
      if (!friend) return false
      heal(friend)
      remember(friend, 'Healed by ' + c.name)
      remember(c, 'Healed ' + friend.name + ' · ' + Math.round(before! * 100) + '% to full health')
      if (manual) reason += ' · ' + friend.name
      break
    case 'Regeneration':
      heal(c)
      break
    case 'Protective barriers':
      g.cohesion = clamp(g.cohesion + 0.04)
      break
    case 'Weather manipulation':
      s.rain = 0.97
      s.weatherUntil = seconds(s) + 180
      break
    case 'Elemental manipulation':
    case 'Reality alteration': {
      const k = h.key(at),
        size = kind === 'Reality alteration' ? 4 : 2
      for (let z = -size; z <= size; z++)
        for (let x = -size; x <= size; x++) {
          const i = k + x + h.n * z
          if (h.pass.has(i)) s.food[i] = h.capacity[i]
        }
      break
    }
    case 'Telekinesis':
    case 'Super strength':
    case 'Time manipulation':
      if (work)
        work.work = Math.max(
          work.work,
          Math.min(costs[work.kind][3] - 0.01, work.work + (kind === 'Time manipulation' ? 12 : 5)),
        )
      else if (c.mind) c.mind.energy = 1
      break
    case 'Gravity manipulation':
    case 'Flight':
    case 'Teleportation': {
      const m = c.mind
      const leg = m?.ops[m.step]
      const target = m?.path.at(-1) ?? m?.destination ?? g
      const yaw = dist(target, at) > 2 ? Math.atan2(target.x - at.x, target.z - at.z) : at.yaw
      if (kind === 'Flight' && !manual) {
        if (leg !== 'travel' || !m || f.body || dist(at, target) <= 2) return false
        // The worker can still perform the destination action when this leg
        // ends. Do not discard the plan or award the cargo on takeoff.
        const remaining = m.lengths[m.step] - Math.max(0, s.tick - m.since)
        if (remaining <= 60 || !safe(h, s, target, scaleOfPerson(c))) return false
        duration = Math.max(60, Math.min(180, 60 * Math.floor(remaining / 120)))
        landing = { x: target.x, z: target.z }
        m.since = s.tick
        m.lengths[m.step] = duration
        m.activity = 'Fly to ' + m.location
      }
      const dest = { x: at.x + Math.sin(yaw) * 7, z: at.z + Math.cos(yaw) * 7 }
      if (kind === 'Teleportation' && !safe(h, s, dest, scaleOfPerson(c))) {
        return false
      }
      const pilot = f.body && !f.origin
      const from = { x: at.x, z: at.z }
      if (!pilot) f.origin = from
      f.body = {
        ...(kind === 'Teleportation' ? dest : from),
        lift: kind === 'Teleportation' || landing ? 0 : kind === 'Flight' ? 4.3 : 2,
        yaw,
        moving: kind === 'Flight',
      }
      break
    }
    case 'Enhanced intelligence':
      c.skill = clamp(c.skill + 0.07)
      break
    case 'Exceptional memory':
      if (c.mind) for (const x of c.mind.beliefs) x.seen = s.tick
      break
    case 'Energy projection':
      if (p.power > 0) {
        const gain = Math.min(800, Math.max(0, 15000 - p.stored))
        p.generated += gain
        p.stored += gain
      } else if (c.mind) c.mind.energy = 1
      break
    case 'Dream manipulation':
      for (const q of p.people)
        if (q.life) {
          q.life.hope = clamp(q.life.hope + 0.35)
          q.life.fear *= 0.4
        }
      break
    case 'Supernatural perception':
      if (c.mind)
        for (const v of c.mind.beliefs)
          if (v.key.includes('-')) {
            const i = Number(v.key.split('-').at(-1))
            if (h.pass.has(i)) {
              v.estimate = clamp(s.food[i])
              v.seen = s.tick
            }
          }
      break
    case 'Magical transformation':
    case 'Shapeshifting':
      c.hair = (c.hair + 1) % 4
      c.shape = 1 - c.shape
      f.skin = 1 - f.skin
      break
    case 'Super speed':
      if (c.mind) c.mind.energy = 1
      break
    case 'Invisibility':
      personal.fear *= 0.35
      break
  }
  if (f.origin && !['Gravity manipulation', 'Flight', 'Teleportation'].includes(kind)) {
    delete f.body
    delete f.origin
  }
  f.active = {
    ...(landing ? { landing } : {}),
    ...(friend ? { patient: friend.id, before } : {}),
    kind,
    start: s.tick,
    end: s.tick + duration,
    x: at.x,
    z: at.z,
  }
  f.cooldown = s.tick + Math.floor(800 - 330 * f.control)
  f.uses++
  f.last = reason
  milestone(s, c, (manual ? 'Manifested ' : 'Chose ') + kind)
  if (!f.hidden && kind !== 'Invisibility') witness(s, g, c, at, kind)
  if (f.uses < 4 || manual) news(s, g, 'culture', c.name + ' · ' + kind, reason, c.id)
  return true
}
export function advanceRealm(s: State, h: Habitat, years: number) {
  const r = s.age.realm
  evaluate(s)
  if (!r.magic) return
  advanceMyth(s, h, years)
  for (const g of s.civic.societies)
    for (const c of s.age.polities[g.id]?.people ?? []) {
      const f = c.gift
      if (!f?.powers.length) continue
      if (f.active && f.active.end <= s.tick) {
        if (f.origin) {
          delete f.body
          delete f.origin
        }
        delete f.active
      }
      if (!f.auto || f.cooldown > s.tick || f.body || !c.life || c.life.holdUntil > s.tick) continue
      const p = s.age.polities[g.id],
        candidates: [Ability, number, string][] = []
      function offer(a: Ability, need: number, reason: string) {
        if (need > 0.25 && f?.powers.includes(a)) candidates.push([a, need, reason])
      }
      const injured = f.powers.includes('Supernatural healing') ? patientInReach(s, g, c) : undefined
      if (injured && injured.life!.health < 0.76)
        offer(
          'Supernatural healing',
          0.6 + c.empathy,
          'Responding to ' + injured.name + ' · ' + injured.life?.condition,
        )
      offer('Regeneration', 1 - c.life.health, 'Personal health has fallen')
      if (g.water < 0.55)
        offer('Weather manipulation', 1 - g.water + c.empathy, 'Dry ground and limited freshwater')
      if (s.age.pairs.some((x) => x.war && (x.a === g.id || x.b === g.id)))
        offer('Protective barriers', 1 + c.empathy, 'Defending the settlement during conflict')
      if (g.plots.some((b) => !complete(b)))
        for (const a of ['Telekinesis', 'Super strength', 'Time manipulation'] as const)
          offer(a, 0.35 + c.skill, 'Unfinished community project')
      if (c.mind?.ops[c.mind.step] === 'travel' && c.mind.path.length > 3)
        offer('Flight', 0.45 + c.vision, 'Long journey to ' + c.mind.location)
      if (c.life.grief > 0.5) offer('Dream manipulation', c.life.grief, 'Finding hope after loss')
      if (c.life.grief > 0.38 && r.spirits && p.kin?.graves.some((d) => d.stage === 'Buried'))
        offer('Spirit communication', c.life.grief + c.vision, 'Seeking memories after a bereavement')
      if (g.stock.food < g.adults && g.pressure > 0.24)
        for (const ability of ['Elemental manipulation', 'Reality alteration'] as const)
          offer(ability, g.pressure + c.empathy, 'Food stores are running low')
      if (p.power > 0 && p.stored < 400)
        offer('Energy projection', 0.45 + c.skill, 'Public energy reserve is low')
      if (c.mind?.beliefs.some((v) => s.tick - v.seen > 7000))
        offer('Exceptional memory', 0.37 + c.vision * 0.4, 'Recall earlier field visits')
      if (c.mind?.job === 'Teach' && c.skill < 0.75)
        offer('Enhanced intelligence', 1 - c.skill, 'Prepare for a community lesson')
      if (c.mind?.blocked) offer('Supernatural perception', 0.75, 'Rechecking blocked resources')
      if (c.life.fear > 0.65) offer('Invisibility', c.life.fear, 'Seeking safety')
      if (c.mind && c.mind.energy < 0.4)
        offer('Super speed', 1 - c.mind.energy, 'Tired on a community assignment')
      const best = candidates.sort((a, b) => b[1] - a[1])[0]
      if (best) cast(s, h, g, c, best[0], best[2])
    }
}
export interface Intervention {
  op:
    | 'objective'
    | 'edit'
    | 'promote'
    | 'clone'
    | 'cast'
    | 'death'
    | 'return'
    | 'sign'
    | 'relic'
    | 'answer'
    | 'laws'
    | 'focus'
    | 'possess'
    | 'release'
    | 'talk'
  id: number
  value?: string
  objective?: { kind: number; target: number }
  profile?: Profile
  scope?: Scope
  laws?: Pick<
    State['age']['realm'],
    'magic' | 'undead' | 'spirits' | 'rarity' | 'inheritance' | 'reveal' | 'abundance'
  >
}
export function intervene(s: State, h: Habitat, tx: Intervention) {
  const r = s.age.realm,
    c = actor(s, tx.id)
  if (tx.op === 'objective' && tx.objective)
    return observe(s, tx.objective.kind, tx.objective.target, tx.id)
  const prayer = r.myth.requests.find((q) => q.id === tx.id)
  const group =
    tx.op === 'answer'
      ? prayer?.group
      : tx.op === 'return'
        ? s.civic.societies.find((v) => s.age.polities[v.id].kin?.graves.some((k) => k.id === tx.id))?.id
        : tx.op === 'promote'
          ? tx.id
          : c?.home
  const g = lookup(s, group ?? 0) ?? s.civic.societies[0]
  if (!g) return 'No resident community'
  const p = s.age.polities[g.id]
  ensureKin(s, g)
  let result = ''
  switch (tx.op) {
    case 'laws': {
      const l = tx.laws
      if (
        !l ||
        ![l.magic, l.undead, l.spirits, l.reveal].every((x) => typeof x === 'boolean') ||
        ![l.rarity, l.inheritance].every((x) => x >= 0 && x <= 1) ||
        !(l.abundance >= 0 && l.abundance <= 3)
      )
        return 'Invalid laws'
      if (
        !l.magic &&
        Object.values(s.age.polities).some((p) => p.people.some((q) => q.gift?.powers.length))
      )
        return 'Revoke active gifts before disabling magic'
      Object.assign(r, l)
      if (!r.magic) r.spirits = r.undead = false
      result = 'World laws changed'
      break
    }
    case 'answer':
      if (answer(s, tx.id, tx.value === '1')) result = prayer?.result || 'Petition resolved'
      break
    case 'return': {
      const group = s.civic.societies.find((v) =>
        s.age.polities[v.id].kin?.graves.some((k) => k.id === tx.id),
      )
      if (group && r.magic && triggerReturn(s, group, tx.id, tx.value === '1'))
        result = tx.value === '1' ? 'Life restored' : 'The grave stirs'
      break
    }
    case 'promote': {
      const home = lookup(s, tx.id)
      if (home) {
        const subject = promote(s, home)
        if (subject) {
          r.focus = subject.id
          result = subject.name + ' entered the record'
        }
      }
      break
    }
    default: {
      if (!c) return 'Select a living adult'
      if (tx.op === 'edit' && tx.profile && validProfile(tx.profile)) {
        const d = tx.profile,
          recipients = targets(s, c, tx.scope ?? 'person')
        if (d.powers.length) r.magic = true
        for (const other of recipients) {
          const prior = other.gift?.powers ?? []
          imprint(other, d, other === c)
          const power = d.powers.find((k) => !prior.includes(k))
          if (power)
            cast(s, h, lookup(s, other.home)!, other, power, 'Gift revealed by the observer', true)
        }
        r.focus = c.id
        result = 'Revised ' + recipients.length + ' profile' + (recipients.length > 1 ? 's' : '')
      } else if (tx.op === 'focus') {
        r.focus = c.id
        return 'Selected ' + c.name
      } else if (tx.op === 'clone' && clone(s, g, c)) {
        r.focus = p.people.at(-1)!.id
        result = 'Profile copied to ' + p.people.at(-1)!.name
      } else if (
        tx.op === 'cast' &&
        cast(s, h, g, c, tx.value as Ability, 'Invoked by the observer', true)
      )
        result = c.name + ' · ' + tx.value
      else if (tx.op === 'death' && killPerson(s, g, c, 'End of life by intervention', h))
        result = 'A vigil begins'
      else if (
        tx.op === 'relic' &&
        objects.includes(tx.value as (typeof objects)[number]) &&
        r.magic &&
        artefact(s, g, c, tx.value as (typeof objects)[number])
      )
        result = tx.value + ' entrusted to ' + c.name
      else if (
        tx.op === 'sign' &&
        (tx.value === 'Sky sign' || tx.value === 'Dream') &&
        omen(s, g, c, tx.value)
      )
        result = tx.value + ' · ' + c.name
      else if (tx.op === 'possess') {
        const q = locate(s, c)
        delete gift(c).origin
        gift(c).body = { x: q.x, z: q.z, yaw: q.yaw, lift: 0, moving: false }
        r.focus = c.id
        result = 'Guiding ' + c.name
      } else if (tx.op === 'release') {
        delete gift(c).body
        delete gift(c).origin
        remember(c, 'Returned to independent life')
        return 'Autonomy restored'
      } else if (tx.op === 'talk') {
        const friend = p.people.find((q) => q !== c && dist(locate(s, q), locate(s, c)) < 6)
        if (!friend) return 'Move within six metres of a neighbour'
        remember(friend, 'Met ' + c.name + ' beside ' + g.name)
        if (friend.life) friend.life.hope = clamp(friend.life.hope + 0.14)
        result = 'Spoke with ' + friend.name
      }
    }
  }
  if (!result) return 'Unavailable under current conditions'
  s.interventions++
  news(s, g, 'intervention', result, 'Creator · ' + tx.op, tx.id)
  return result
}
