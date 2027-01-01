import { clamp, type Random } from '../world/math'
import { type Person, remember, YEAR } from './age'
import { type Ability, bestow, gift, hasGift } from './ascension'
import { witness } from './beliefs'
import { note } from './continuity'
import type { Habitat } from './grid'
import { award } from './lifeSocial'
import type { State } from './model'
import { complete, has, news, type Society } from './society'
import { gather, resource, site, spend, type Study } from './traditions'

// Each curriculum teaches one executable ability. Death and spirit disciplines
// additionally respect their independent world rules.
export const disciplines = {
  Elemental: ['Elemental manipulation', 'Restore wild food', 2],
  Healing: ['Supernatural healing', 'Help the injured', 2],
  Protective: ['Protective barriers', 'Shelter the community', 2],
  Transformation: ['Magical transformation', 'Explore physical change', 3],
  Enchantment: ['Telekinesis', 'Move construction supplies', 2],
  Illusion: ['Dream manipulation', 'Ease grief', 2],
  Summoning: ['Cloning', 'Create an independent double', 5],
  Divination: ['Supernatural perception', 'Survey unseen forage', 2],
  Nature: ['Weather manipulation', 'Relieve dry conditions', 3],
  Spatial: ['Teleportation', 'Bridge distance', 3],
  Temporal: ['Time manipulation', 'Accelerate local work', 4],
  Spirit: ['Spirit communication', 'Preserve a lost voice', 3],
  Forbidden: ['Immortality', 'Study life without ageing', 7],
  Necromancy: ['Supernatural resurrection', 'Seek a return from the grave', 5],
  'Dark arts': ['Invisibility', 'Hide from danger', 3],
} as const satisfies Record<string, readonly [Ability, string, number]>
type Discipline = keyof typeof disciplines
export const subject = (d: string) => disciplines[d as Discipline]
function allowed(s: State, key: string) {
  const r = s.age.realm
  return r.magic && (key !== 'Spirit' || r.spirits) && (key !== 'Necromancy' || r.undead)
}
function preference(s: State, g: Society, c: Person, r: Random) {
  const p = s.age.polities[g.id],
    life = c.life
  const illness = p.people.some((a) => a.life && a.life.health < 0.82)
  const war = s.age.pairs.some((t) => t.war && [t.a, t.b].includes(g.id))
  const options: { d: Discipline; score: number }[] = []
  function consider(d: Discipline, need: number, eligible = true) {
    if (eligible && allowed(s, d) && !hasGift(c, disciplines[d][0]))
      options.push({ d, score: need + r.next() * 0.55 })
  }
  const grief = life?.grief ?? 0,
    compassion = c.empathy,
    ambition = life?.ambition ?? c.courage
  consider('Healing', compassion * (illness ? 1.7 : 0.58))
  consider('Nature', (1 - g.water) * 1.3 + compassion * 0.28)
  consider('Elemental', g.pressure + 0.25 * c.vision)
  consider('Protective', war ? 1 + c.courage : g.pressure + 0.18 * c.courage)
  consider(
    'Enchantment',
    c.job === 'Builder' ? 1 : 0.33 * c.skill,
    g.plots.some((b) => !complete(b)),
  )
  consider('Divination', c.vision * 0.57)
  consider('Illusion', grief + compassion * 0.35)
  consider('Transformation', 0.43 * c.vision, ambition > 0.5)
  consider('Temporal', g.tasks[2] * 0.015 + 0.32 * ambition, p.adopted.includes('Astronomy'))
  consider('Spatial', 0.36 + ambition * 0.31, c.job === 'Navigator' || p.reports > 0)
  consider('Spirit', grief + 0.48 * compassion, !!p.kin?.graves.length)
  consider('Necromancy', grief + ambition * 0.45, !!p.kin?.graves.some((v) => v.stage === 'Buried'))
  consider('Dark arts', life?.fear ?? 0, (life?.fear ?? 0) > 0.4)
  consider('Summoning', ambition * 0.54, ambition > 0.73 && p.adopted.includes('Medicine'))
  consider(
    'Forbidden',
    grief + ambition * 0.32,
    ambition > 0.88 && c.vision > 0.7 && p.adopted.includes('Medicine'),
  )
  return options.sort((a, b) => b.score - a.score)[0]?.d
}

function recruit(s: State, g: Society, years: number, r: Random, local: Study[]) {
  const realm = s.age.realm,
    m = realm.myth,
    p = s.age.polities[g.id]
  const academy = m.schools.find((x) => x.group === g.id)
  if (local.length >= (academy ? 5 : 3) || m.studies.length >= 160 || g.pressure > 0.86) return
  const interested = p.people.filter((c) => !local.some((v) => v.person === c.id) && !c.gift?.body)
  let best: { person: Person; priority: number; origin: string } | undefined
  for (const c of interested) {
    const life = c.life
    const experience = m.accounts.find((x) => x.witness === c.id && s.tick - x.since < 2 * YEAR)
    const relic = m.relics.find((x) => x.owner === c.id && x.charges)
    const origin = relic
      ? 'Examined ' + relic.name
      : experience
        ? experience.kind + ' · ' + experience.phenomenon
        : academy?.teacher
          ? 'Instruction at ' + academy.name
          : c.gift?.powers.length
            ? 'Personal gift'
            : 'Independent inquiry'
    const interest =
      (c.gift?.affinity ?? c.vision) * 0.24 +
      c.vision * 0.22 +
      (life?.ambition ?? c.courage) * 0.14 +
      (life?.grief ?? 0) * 0.3 +
      c.empathy * g.pressure * 0.24 +
      (life?.education ?? c.skill) * 0.13 -
      (life?.fear ?? 0) * (1 - c.courage) * 0.3
    // Interest competes with an existing vocation. A rumour is much
    // weaker evidence than a witnessed event or examining an object.
    const signal = experience
      ? (0.035 + 0.15 * experience.belief - 0.07 * experience.fear) *
        (experience.kind === 'Seen' ? 1 : experience.kind === 'Testimony' ? 0.55 : 0.25)
      : 0
    const opportunity = Math.max(
      relic ? 0.34 : 0,
      signal,
      academy?.teacher ? 0.09 : 0,
      c.gift?.powers.length ? 0.17 : 0,
    )
    const vocation =
      (c.job === 'Builder' && g.tasks[2]) || (c.job === 'Farmer' && g.tasks[3]) ? 0.055 : 0
    const priority = interest + opportunity + 0.13 * (g.curiosity - 1) - vocation + 0.03 * r.next()
    if (priority > 0.46 && (!best || priority > best.priority)) best = { person: c, priority, origin }
  }
  if (!best || r.next() >= 1 - Math.exp(-years * (best.priority - 0.35) * (1 + realm.abundance * 4)))
    return
  const c = best.person
  const instructor = academy?.teacher && p.people.find((v) => v.id === academy.teacher)
  const own = preference(s, g, c, r)
  const shares =
    academy &&
    instructor &&
    instructor !== c &&
    allowed(s, academy.discipline) &&
    !hasGift(c, subject(academy.discipline)[0]) &&
    r.next() < 0.25 + (c.life?.sociability ?? 0.4) * 0.56
  const discipline = shares ? academy.discipline : own
  if (!discipline) return
  const study: Study = {
    group: g.id,
    person: c.id,
    discipline,
    practice: 0,
    mastery: 0,
    mentor: shares ? academy.teacher : 0,
    goal: subject(discipline)[1],
    trials: 0,
    failed: 0,
    origin: best.origin,
    lesson: 'Looking for materials',
  }
  m.studies.push(study)
  local.push(study)
  remember(c, discipline + ' · ' + best.origin)
}

function training(s: State, h: Habitat, g: Society, years: number, local: Study[]) {
  const m = s.age.realm.myth,
    p = s.age.polities[g.id]
  const mentors = local.filter(
    (t) =>
      t.mastery >= 0.5 &&
      p.people.some((c) => c.id === t.person && !c.gift?.hidden && hasGift(c, subject(t.discipline)[0])),
  )
  const master = mentors[0]
  let school = m.schools.find((q) => q.group === g.id)
  const base =
    g.plots.find((b) => complete(b) && b.kind === 'Library') ??
    g.plots.find((b) => complete(b) && ['School', 'Temple', 'Observatory'].includes(b.kind))
  if (!base) {
    if (school) {
      school.teacher = 0
      school.pupils = []
    }
    return
  }
  if (!school) {
    if (!master || g.stock.wood < 4 || g.stock.fibre < 2 || m.schools.length >= 64) return
    g.stock.wood -= 4
    g.stock.fibre -= 2
    school = {
      ...site(s, g, base),
      color: g.color,
      site: base.kind,
      name: g.name + ' Academy',
      discipline: master.discipline,
      teacher: master.person,
      pupils: [],
      graduates: 0,
      credit: 0,
      exchanges: 0,
    }
    m.schools.push(school)
    news(
      s,
      g,
      'culture',
      school.name + ' founded',
      master.discipline + ' instruction · 4 timber and 2 fibre invested',
      school.id,
    )
  }
  school.x = base.x
  school.z = base.z
  school.site = base.kind
  const teacher = mentors.find((v) => v.discipline === school!.discipline) ?? master
  school.teacher = teacher?.person ?? 0
  if (teacher) school.discipline = teacher.discipline
  const students = local.filter(
    (t) =>
      t.mastery < 1 &&
      t.person !== school!.teacher &&
      !p.people.find((c) => c.id === t.person)?.gift?.hidden,
  )
  school.pupils = students.map((t) => t.person)
  if (!students.length) return
  // Written records survive a vacant chair. Only an actual teacher can mentor.
  const tutor = p.people.find((c) => c.id === school!.teacher)
  if (!tutor && base.kind !== 'Library') return
  school.credit = Math.min(1, school.credit + years * (tutor ? 8 : 2))
  if (school.credit < 1 || g.stock.fibre < 0.5) return
  const apprentice = students[school.exchanges % students.length],
    user = p.people.find((c) => c.id === apprentice.person)
  if (!user) return
  g.stock.fibre -= 0.5
  school.credit = 0
  school.exchanges++
  const match = school.discipline === apprentice.discipline
  apprentice.practice = clamp(apprentice.practice + (match ? 0.28 : 0.11))
  if (user.life) user.life.education = clamp(user.life.education + 0.015)
  if (tutor) {
    if (apprentice.mentor !== tutor.id)
      remember(user, 'Learned at ' + school.name + ' with ' + tutor.name)
    apprentice.mentor = tutor.id
    if (years < 0.1) gather(s, h, g, base, 'Teaching', tutor, user)
  } else if (years < 0.1) gather(s, h, g, base, 'Study', user)
}

export function study(s: State, h: Habitat, g: Society, years: number, r: Random) {
  const realm = s.age.realm,
    m = realm.myth,
    p = s.age.polities[g.id],
    a = resource(s, g)
  const library = has(g, 'Library')
  a.capacity = 8 + (has(g, 'Temple') ? 7 : 0) + (library ? 5 : 0)
  const regeneration =
    (0.85 + 1.5 * g.soil + 1.8 * g.water + 2 * p.tradition + (library ? 4 : 0)) * realm.abundance
  a.stored = Math.min(a.capacity, a.stored + years * regeneration)
  if (!realm.abundance) return
  const local = m.studies.filter((v) => v.group === g.id)
  recruit(s, g, years, r, local)
  if (!local.length) return
  training(s, h, g, years, local)
  // Rotate priority when scarce reserves would otherwise always go to one learner.
  const offset = Math.floor(s.tick / 300) % local.length
  for (let i = 0; i < local.length; i++) {
    const t = local[(i + offset) % local.length],
      c = p.people.find((v) => v.id === t.person)
    if (
      !c ||
      t.mastery >= 1 ||
      !allowed(s, t.discipline) ||
      c.gift?.body ||
      (c.life?.holdUntil ?? 0) > s.tick
    )
      continue
    const info = subject(t.discipline),
      energy = info[2]
    const learned = c.gift?.affinity ?? c.vision,
      ability = c.life?.education ?? c.skill
    const rate = (0.8 + learned + c.vision + ability) * (1 + realm.abundance * 0.23)
    const previous = t.practice
    t.practice = clamp(t.practice + years * rate)
    const at = g.plots.find(
      (b) => complete(b) && ['Workshop', 'School', 'Temple', 'Library'].includes(b.kind),
    )
    if (t.practice < 1) {
      if (previous < 0.42 && t.practice >= 0.42 && at && years < 0.1) gather(s, h, g, at, 'Study', c)
      continue
    }
    if (g.stock.fibre < 1 || a.stored < energy) {
      t.lesson = g.stock.fibre < 1 ? 'Needs one fibre' : 'Needs ' + energy + ' energy'
      continue
    }
    spend(a, energy)
    g.stock.fibre--
    t.trials++
    t.practice = 0
    const chance = clamp(
      0.26 +
        0.32 * learned +
        0.23 * ability +
        (t.mentor ? 0.12 : 0) +
        Math.min(4, t.failed) * 0.06 -
        0.018 * energy,
      0.12,
      0.95,
    )
    if (r.next() >= chance) {
      t.failed++
      t.lesson = 'Trial failed · ' + energy + ' energy and one fibre spent'
      remember(c, t.discipline + ' · ' + t.lesson)
      continue
    }
    const before = t.mastery
    t.mastery = clamp(t.mastery + 0.5)
    t.lesson = info[0] + ' · ' + energy + ' energy and one fibre spent'
    const first = bestow(c, info[0])
    const school = m.schools.find((q) => q.group === g.id)
    if (before < 1 && t.mastery >= 1) {
      gift(c).control = clamp(gift(c).control + 0.12)
      if (c.life) award(c, 'Mastered ' + t.discipline)
      if (school && t.mentor) school.graduates++
    }
    const description =
      c.name +
      (first
        ? ' learned ' + info[0]
        : t.mastery === 1
          ? ' mastered ' + t.discipline
          : ' practised ' + t.discipline)
    const reason = t.origin + ' · ' + t.trials + ' trials · ' + t.failed + ' failures'
    if (!c.gift?.hidden) {
      news(s, g, 'discovery', description, reason, c.id)
      note(s, g, 'discovery', description, reason, t.lesson, s.serial)
      const here = at ?? g
      if (years < 0.1) gather(s, h, g, here, 'Discovery', c)
      witness(s, g, c, here, t.discipline + ' discovery')
    }
  }
}
