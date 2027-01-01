import { gift } from './ascension'
import { clamp, dist, type Point, type Random } from '../world/math'
import { leader, lookup, remember, type Person, YEAR } from './age'
import { note } from './continuity'
import type { Habitat } from './grid'
import { triggerReturn } from './lives'
import { readAgent } from './minds'
import { hour, type State } from './model'
import { complete, has, news, population, type Society } from './society'
import {
  gather,
  log,
  mythPose,
  resource,
  site,
  type Account,
  type Faith,
  type Prayer,
} from './traditions'

function position(s: State, g: Society, c: Person) {
  return c.gift?.body ?? mythPose(s, c.id) ?? readAgent(c, s.tick) ?? g
}

// The account records who claims what. It doesn't turn a retelling into a new occurrence.
function interpret(
  s: State,
  g: Society,
  c: Person,
  event: Pick<Account, 'occasion' | 'source' | 'phenomenon'>,
  at: Point,
  prior?: Account,
  privateDream = false,
) {
  const realm = s.age.realm,
    m = realm.myth,
    p = s.age.polities[g.id]
  const kind = privateDream
    ? 'Dream'
    : prior
      ? prior.kind === 'Seen' || prior.kind === 'Dream'
        ? 'Testimony'
        : 'Rumour'
      : 'Seen'
  const life = c.life
  const danger =
    /death|undead|haunt|returnee|curse|attack|strike|rage|battle|damage|firestorm|destroy/i.test(
      event.phenomenon,
    )
  const relief = /healing|grace|save|recover|help|protect|restor|bless|water|heal|rescue/i.test(
    event.phenomenon,
  )
  const bond = life?.bonds.find((v) => v.id === (prior?.witness ?? event.source))
  const trust = bond?.trust ?? g.cohesion * 0.47
  const past = m.accounts.find((v) => v.witness === c.id)
  const education = life?.education ?? c.skill
  const doubt = c.vision * (0.16 + education * 0.25)
  const fear = clamp(
    (danger ? 0.54 : 0.03) + 0.32 * (1 - c.courage) + 0.2 * (life?.fear ?? 0) - trust * 0.14,
  )
  const priorWeight = (past?.belief ?? p.tradition) * 0.21
  const testimony = prior ? (0.28 * trust + 0.34 * prior.belief) * (kind === 'Rumour' ? 0.67 : 1) : 0.47
  const belief = clamp(
    0.08 + testimony + priorWeight + 0.14 * c.empathy + (relief ? 0.13 : 0) - doubt - 0.12 * fear,
  )
  const reaction =
    fear > 0.54
      ? 'Fear'
      : doubt > 0.21 && belief < 0.58
        ? 'Investigation'
        : belief > 0.67
          ? 'Reverence'
          : relief && belief > 0.42
            ? 'Gratitude'
            : belief > 0.46
              ? 'Wonder'
              : 'Doubt'
  const a: Account = {
    ...site(s, g, at),
    witness: c.id,
    source: event.source,
    phenomenon: event.phenomenon,
    occasion: event.occasion,
    parent: prior?.id ?? 0,
    kind,
    reaction,
    belief,
    fear,
  }
  if (!event.source) {
    a.interpretation =
      reaction === 'Reverence'
        ? 'A sign from a creator'
        : reaction === 'Investigation'
          ? 'A phenomenon worth testing'
          : reaction === 'Fear'
            ? 'A warning of danger'
            : kind === 'Dream'
              ? 'A private vision'
              : 'Cause unknown'
  }
  m.accounts.unshift(a)
  if (m.accounts.length > 192) m.accounts.pop()
  remember(c, kind + ' · ' + event.phenomenon + ' · ' + reaction)
  if (life) {
    life.fear = clamp(life.fear * 0.82 + fear * 0.28)
    life.hope = clamp(life.hope + (relief ? 0.08 : -fear * 0.06))
    life.belief = reaction + ' · ' + event.phenomenon
    if (fear > 0.54) life.emotion = 'Fear'
    else if (reaction === 'Gratitude') life.emotion = reaction
  }
  // Investigation contributes to a topic that is actually being researched.
  if (reaction === 'Investigation' && p.research >= 0 && Number.isFinite(p.practice[p.research])) {
    p.practice[p.research] += 0.04 + 0.14 * education
  }
  return a
}

export function witness(
  s: State,
  g: Society,
  person: Person | undefined,
  at: Point,
  phenomenon: string,
) {
  const p = s.age.polities[g.id],
    m = s.age.realm.myth
  if (!p || !s.age.realm.magic || person?.gift?.hidden || !population(g) || !phenomenon) return
  if (
    m.accounts.some(
      (a) =>
        a.group === g.id &&
        a.source === (person?.id ?? 0) &&
        a.kind === 'Seen' &&
        a.phenomenon === phenomenon &&
        s.tick - a.since < YEAR * 0.21,
    )
  )
    return
  const local = resource(s, g)
  const light = hour(s) >= 6 && hour(s) <= 18 ? 1 : 0.65
  const range = (23 - 5 * s.rain) * light
  const near = p.people.filter(
    (c) => c.id !== person?.id && dist(position(s, g, c), at) <= range * (0.8 + 0.45 * c.vision),
  )
  if (!near.length) return
  const occurrence = { source: person?.id ?? 0, phenomenon: phenomenon.slice(0, 96), occasion: m.next++ }
  let net = 0
  for (const c of near) {
    const a = interpret(s, g, c, occurrence, at)
    net += a.belief - 0.3 - a.fear * 0.65
  }
  local.encounters++
  local.evidence = clamp(local.evidence * 0.83 + 0.12 + (0.16 * net) / near.length)
  if (person?.life) person.life.reputation = clamp(person.life.reputation + (0.04 * net) / near.length)
  g.cohesion = clamp(g.cohesion + (0.006 * net) / near.length)
}

// Creator interventions affect interpretation through evidence, not command.
export function omen(s: State, g: Society, c: Person, kind: 'Sky sign' | 'Dream'): boolean {
  const realm = s.age.realm,
    m = realm.myth,
    p = s.age.polities[g.id]
  if (
    !realm.magic ||
    !c?.life ||
    c.died !== undefined ||
    !p?.people.includes(c) ||
    !population(g) ||
    !['Sky sign', 'Dream'].includes(kind)
  )
    return false
  const live = (m.signs ?? []).filter((t) => t.until > s.tick)
  if (
    live.length >= 4 ||
    live.some((t) => t.kind === kind && (kind === 'Dream' ? t.actor === c.id : t.group === g.id))
  )
    return false
  const at = position(s, g, c)
  const q = { ...site(s, g, at), actor: c.id, kind, until: s.tick + (kind === 'Dream' ? 195 : 300) }
  m.signs = [q, ...live]
  const occurrence = { source: 0, occasion: q.id, phenomenon: '' }
  if (kind === 'Dream') {
    const grieving = c.life.grief > 0.32
    occurrence.phenomenon = grieving
      ? 'Dream of a lost companion'
      : g.water < 0.5
        ? 'Dream of fresh water'
        : 'Dream beneath a luminous tree'
    const account = interpret(s, g, c, occurrence, at, undefined, true)
    c.life.hope = clamp(c.life.hope + 0.18 * account.belief)
    c.life.grief *= 1 - 0.36 * account.belief
    c.life.fear *= 0.8
    remember(c, account.interpretation ?? 'A private dream')
    return true
  }
  occurrence.phenomenon = 'Sky sign · a crown of stars'
  const reach = 50 - 16 * s.rain
  for (const town of s.civic.societies) {
    const observers = s.age.polities[town.id]?.people
    if (!observers || !population(town)) continue
    let n = 0,
      weight = 0
    for (const observer of observers) {
      if (dist(position(s, town, observer), at) > reach * (0.75 + 0.5 * observer.vision)) continue
      const seen = interpret(s, town, observer, occurrence, at)
      n++
      weight += seen.belief - seen.fear
    }
    if (n) {
      const a = resource(s, town)
      a.encounters++
      a.evidence = clamp(0.83 * a.evidence + 0.1 + (0.15 * weight) / n)
      town.cohesion = clamp(town.cohesion + 0.01 * (weight / n - 0.4))
    }
  }
  return true
}

// A report can cross a border only on the matching, successful freight delivery.
function transmit(s: State, g: Society, originGroup = g.id) {
  const m = s.age.realm.myth,
    p = s.age.polities[g.id]
  for (const a of m.accounts) {
    if (s.tick - a.since > YEAR * 2) break
    if (a.kind === 'Rumour') continue
    if (a.group !== originGroup) continue
    const speaker = s.age.polities[a.group]?.people.find((c) => c.id === a.witness)
    if (!speaker) continue
    const origin = a.group === g.id ? position(s, g, speaker) : g
    const listener = p.people.find(
      (c) =>
        c.id !== speaker.id &&
        dist(position(s, g, c), origin) < 12 &&
        !m.accounts.some((b) => b.occasion === a.occasion && b.witness === c.id),
    )
    if (listener) {
      interpret(s, g, listener, a, origin, a)
      if (originGroup !== g.id) resource(s, g).delivery++
      return
    }
  }
}

// Trust permits a visiting trader to carry a story. An academic letter
// additionally requires materials, an instructor and a receptive student.
export function exchangeReports(s: State, source: Society, dest: Society, trust: number) {
  const realm = s.age.realm,
    m = realm.myth
  if (!realm.magic || trust <= 0.42 || source.route.length || dest.route.length) return
  if (m.accounts.length) transmit(s, dest, source.id)
  if (trust <= 0.65 || !realm.abundance || source.stock.fibre < 1 || !m.schools.length) return
  const from = m.schools.find((q) => q.group === source.id && q.teacher)
  const to = m.schools.find((q) => q.group === dest.id && q.pupils.length)
  if (
    !from ||
    !to ||
    (to.received !== undefined && s.tick - to.received < YEAR * 0.23) ||
    !has(source, from.site) ||
    !has(dest, to.site)
  )
    return
  const mentor = s.age.polities[source.id].people.find((c) => c.id === from.teacher)
  if (!mentor || mentor.gift?.hidden) return
  const t = m.studies.find(
    (t) =>
      t.group === dest.id &&
      t.discipline === from.discipline &&
      to.pupils.includes(t.person) &&
      t.mastery < 1 &&
      t.practice < 0.85,
  )
  const apprentice = s.age.polities[dest.id].people.find((c) => c.id === t?.person)
  if (!t || !apprentice) return
  t.practice = clamp(t.practice + 0.15)
  t.lesson = from.discipline + ' notes from ' + mentor.name + ' at ' + from.name
  to.received = s.tick
  to.correspondence = (to.correspondence ?? 0) + 1
  source.stock.fibre--
  remember(apprentice, t.lesson)
  remember(mentor, 'Sent ' + from.discipline + ' notes to ' + apprentice.name + ' at ' + to.name)
}

function rites(s: State, h: Habitat, g: Society, years: number, r: Random) {
  const m = s.age.realm.myth,
    p = s.age.polities[g.id],
    local = resource(s, g)
  const temple = g.plots.find((b) => b.kind === 'Temple' && complete(b))
  const base = temple ?? g.plots.find((b) => b.kind === 'Camp' && complete(b)) ?? g.plots.find(complete)
  const current = m.accounts.filter((a) => a.group === g.id && s.tick - a.since < 2 * YEAR)
  const supporting = current.filter((a) => a.belief > 0.5 && a.fear < 0.48)
  const priest = p.people
    .filter((c) => supporting.some((a) => a.witness === c.id))
    .sort((a, b) => b.empathy - a.empathy)[0]
  let faith = m.faiths.find((f) => f.group === g.id)
  if (!faith) {
    // Repeated independent accounts must also find a receptive culture.
    // Formal inquiry and dissent compete with a sacred interpretation.
    const inquiry =
      p.people.reduce((sum, c) => sum + c.vision * (c.life?.education ?? c.skill), 0) /
      Math.max(1, p.people.length)
    const receptive = p.tradition + 0.44 * local.evidence + 0.15 * g.pressure - 0.32 * inquiry
    if (receptive < 0.64) return
    // Many witnesses of a single occasion cannot satisfy the repeated evidence gate.
    if (
      !base ||
      !priest ||
      new Set(supporting.map((a) => a.occasion)).size < 2 ||
      new Set(supporting.map((a) => a.witness)).size < 2 ||
      !supporting.some((a) => a.parent) ||
      !supporting.some((a) => a.kind === 'Seen') ||
      m.faiths.length >= 64
    )
      return
    const saint =
      supporting.find(
        (a) => a.source && supporting.some((b) => b.source === a.source && b.occasion !== a.occasion),
      )?.source ?? 0
    const words = ['River', 'Lantern', 'Sky', 'Snow', 'Grove', 'Watch']
    const symbol = words[(priest.id + s.seed) % words.length]
    const name = symbol + ' of ' + g.name
    const stories = Array.from(new Set(supporting.map((a) => a.phenomenon))).slice(0, 4)
    const reason =
      new Set(supporting.map((a) => a.occasion)).size + ' occasions · direct accounts and retellings'
    faith = {
      ...site(s, g, base),
      name,
      site: base.kind,
      founder: priest.id,
      leader: priest.id,
      saint,
      symbol,
      color: g.color,
      followers: Math.min(population(g), new Set(supporting.map((a) => a.witness)).size),
      stories,
      history: [reason],
      festivals: 0,
      last: s.tick,
    }
    m.faiths.push(faith)
    remember(priest, 'Founded ' + name)
    news(s, g, 'culture', name + ' formed', reason, faith.followers)
    note(s, g, 'culture', name + ' formed', reason, priest.name + ' leads gatherings', s.serial)
  }
  if (base) {
    faith.x = base.x
    faith.z = base.z
    faith.site = base.kind
  }
  const successor = priest ?? leader(p) ?? p.people[0]
  if (!p.people.some((c) => c.id === faith!.leader) && successor) {
    faith.leader = successor.id
    log(faith.history, successor.name + ' took responsibility for the stories')
  }
  if (supporting.length) {
    faith.last = s.tick
    log(faith.stories, supporting[0].phenomenon)
  }
  const sceptics = current.filter((a) => a.reaction === 'Doubt' || a.reaction === 'Investigation').length
  const acceptance = (supporting.length - sceptics * 0.5) / Math.max(1, current.length)
  const n = population(g)
  const confidence = clamp(
    0.65 * acceptance + 0.23 * p.tradition + (temple ? 0.18 : 0) + (has(g, 'Library') ? -0.045 : 0),
  )
  const change = (confidence * n - faith.followers) * (1 - Math.exp(-years * 0.33))
  const movement = Math.sign(change) * Math.floor(Math.abs(change) + r.next())
  faith.followers = clamp(faith.followers + movement, 0, n)
  if (!faith.followers || !successor || !base) return
  if (s.tick - local.lastRite < YEAR * 0.42 || g.stock.food < n * 0.75 || g.stock.fibre < 1) return
  if (s.tick - faith.last > 4 * YEAR && !temple) return
  local.lastRite = s.tick
  g.stock.fibre--
  faith.festivals++
  g.cohesion = clamp(g.cohesion + (0.025 * faith.followers) / n)
  if (sceptics > supporting.length) {
    const event = 'Open inquiry after ' + sceptics + ' dissenting accounts'
    log(faith.history, event)
    p.tradition = clamp(p.tradition - 0.02)
  } else log(faith.history, faith.name + ' gathering · ' + faith.followers + ' followers')
  if (years < 0.1)
    gather(
      s,
      h,
      g,
      base,
      temple ? 'Pilgrimage' : 'Ritual',
      successor,
      p.people.find((c) => c !== successor),
    )
}

function plea(s: State, g: Society, f: Faith): Pick<Prayer, 'kind' | 'reason' | 'target'> | undefined {
  const p = s.age.polities[g.id],
    climate = s.civic.climates[g.zone],
    graves = p.kin?.graves ?? []
  const disturbed = graves.find((x) => x.stage === 'Returned')
  if (disturbed)
    return { kind: 'Disturbance', reason: disturbed.name + ' has returned', target: disturbed.id }
  const sick = p.people.find((c) => c.life && c.life.health < 0.47)
  if (sick)
    return {
      kind: 'Healing',
      reason: sick.name + ' · ' + Math.round(sick.life!.health * 100) + '% health',
      target: sick.id,
    }
  if (climate.water < 0.3)
    return {
      kind: 'Drought',
      reason: Math.round(climate.water * 100) + '% freshwater remaining',
      target: 0,
    }
  if (s.age.pairs.some((t) => t.war && [t.a, t.b].includes(g.id)))
    return { kind: 'Protection', reason: 'Community mobilised during an active conflict', target: 0 }
  const lost = graves.find((x) => x.stage === 'Buried' && (x.id === f.saint || x.tracked))
  if (lost && s.age.realm.undead)
    return {
      kind: 'Restoration',
      reason: 'The grave of ' + lost.name + ' is being tended',
      target: lost.id,
    }
  if (p.scouts.length && p.index < p.scouts.length && g.stock.food < population(g))
    return { kind: 'Expedition', reason: 'Scouts travelling with low local reserves', target: 0 }
}

function petitions(s: State, h: Habitat, g: Society, years: number) {
  const m = s.age.realm.myth,
    p = s.age.polities[g.id],
    f = m.faiths.find((q) => q.group === g.id && q.followers)
  if (!f) return
  const last = m.requests.find((q) => q.group === g.id)
  if (last && (last.status === 'Open' || s.tick - last.since < YEAR)) return
  const petitioner = p.people.find((c) => c.id === f.leader)
  const need = plea(s, g, f)
  if (!need || !petitioner) return
  const request: Prayer = {
    ...site(s, g, f),
    ...need,
    petitioner: petitioner.id,
    status: 'Open',
    result: '',
  }
  m.requests.unshift(request)
  if (m.requests.length > 64) m.requests.pop()
  news(s, g, 'culture', need.kind + ' prayer', need.reason, request.id)
  if (years < 0.1) gather(s, h, g, f, 'Prayer', petitioner)
}

export function answer(s: State, id: number, accept: boolean): boolean {
  const m = s.age.realm.myth,
    q = m.requests.find((v) => v.id === id && v.status === 'Open')
  if (!q || !s.age.realm.magic || s.tick - q.since > 2 * YEAR) return false
  const g = lookup(s, q.group),
    p = s.age.polities[q.group]
  if (!g || !p || !population(g)) return false
  const petitioner = p.people.find((c) => c.id === q.petitioner)
  if (accept) {
    if (q.kind === 'Healing') {
      const patient = p.people.find((c) => c.id === q.target)
      if (!patient?.life || patient.life.health >= 1) return false
      patient.life.health = gift(patient).health = 1
      patient.life.condition = 'Well'
      q.result = patient.name + ' regained full health'
    } else if (q.kind === 'Drought') {
      const climate = s.civic.climates[g.zone]
      if (climate.water >= 1) return false
      climate.water = clamp(climate.water + 0.48)
      q.result = 'Freshwater restored to ' + Math.round(climate.water * 100) + '%'
    } else if (q.kind === 'Restoration' || q.kind === 'Disturbance') {
      if (!triggerReturn(s, g, q.target, true)) return false
      q.result = 'Restoration at the grave'
    } else {
      g.stock.food += 15
      g.produced += 15
      if (q.kind === 'Protection') g.stock.tools += 2
      else g.explored = Math.min(92, g.explored + 12)
      q.result =
        q.kind === 'Protection'
          ? '15 rations and two tools supplied'
          : '15 rations supplied to the expedition'
    }
    q.status = 'Answered'
    witness(s, g, undefined, q, q.result)
  } else {
    q.status = 'Ignored'
    q.result = 'The petition was set aside'
    if (petitioner?.life) petitioner.life.hope = clamp(petitioner.life.hope - 0.04)
  }
  if (petitioner) remember(petitioner, q.result)
  return true
}

export function beliefStep(s: State, h: Habitat, g: Society, years: number, r: Random) {
  const m = s.age.realm.myth
  if (m.accounts.length) transmit(s, g)
  if (m.accounts.length || m.faiths.length) rites(s, h, g, years, r)
  if (m.faiths.length) petitions(s, h, g, years)
}
