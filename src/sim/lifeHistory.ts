import { clamp, dist, mix, type Point, type Random } from '../world/math'
import { type Person, remember, YEAR } from './age'
import { gift } from './ascension'
import type { Habitat } from './grid'
import { hold } from './lifeSocial'
import type { Grave, LifeMark } from './lives'
import { readAgent } from './minds'
import type { State } from './model'
import { news, population, type Society } from './society'
import { streets } from './streets'

const position = (p: Point) => ({ x: p.x, z: p.z })
function deathNews(s: State, g: Society, d: Grave, title: string, reason: string) {
  news(s, g, 'culture', title, reason, d.id)
  const e = s.events[0]
  e.x = d.x
  e.z = d.z
}

function freeArchive(s: State) {
  const a = s.age
  if (a.past.length <= 240) return
  const protectedIds = new Set(
    Object.values(a.polities).flatMap(
      (p) =>
        p.kin?.graves
          .filter((d) => d.tracked || !['Buried', 'Restored'].includes(d.stage))
          .map((d) => d.id) ?? [],
    ),
  )
  const i = a.past.findLastIndex((c) => !c.tracked && !protectedIds.has(c.id))
  a.past.splice(i < 0 ? a.past.findLastIndex((c) => !c.tracked) : i, 1)
}

// A sampled loss can already be part of the current demographic balance.
// Direct injuries and interventions instead retire a counted resident here.
export function bury(
  s: State,
  g: Society,
  c: Person,
  reason: string,
  accounted: boolean,
  sampled: boolean,
  h?: Habitat,
) {
  const p = s.age.polities[g.id],
    k = p.kin!,
    l = c.life!,
    where = c.gift?.body ?? readAgent(c, s.tick) ?? l.residence
  const young = k.children.includes(c)
  const roster = young ? k.children : p.people
  if (!roster.includes(c)) return
  if (!accounted) {
    if (young && g.children) g.children--
    else if (g.adults) g.adults--
    else if (g.elders) g.elders--
    else if (g.children) g.children--
    else return
    g.deaths++
    k.deaths++
  }
  roster.splice(roster.indexOf(c), 1)
  const living = [...p.people, ...k.children]
  const heirs = [...l.children, l.partner, ...l.parents]
  const heir = heirs.map((id) => living.find((other) => other.id === id)).find(Boolean)
  const nearby = living.filter(
    (other) => dist(readAgent(other, s.tick) ?? other.life!.residence, where) < 10,
  )
  const attendees: Person[] = []
  for (const other of living) {
    const bond = other.life!
    if (
      !heirs.includes(other.id) &&
      !bond.parents.some((id) => l.parents.includes(id)) &&
      !bond.bonds.some((q) => q.id === c.id && q.trust > 0.56) &&
      !nearby.includes(other)
    )
      continue
    const close = heirs.includes(other.id)
    bond.grief = clamp(bond.grief + (close ? 0.42 : 0.15) + other.empathy * 0.37)
    bond.emotion = 'Grieving'
    if (bond.partner === c.id) {
      bond.partner = 0
      bond.affection = 0
    }
    if (bond.guardian === c.id) bond.guardian = 0
    remember(other, 'Lost ' + c.name + ' · ' + reason)
    if (!sampled && other.life!.age >= 18 && attendees.length < 4 && bond.holdUntil <= s.tick) {
      attendees.push(other)
      hold(other, 'Mourn ' + c.name, s.tick + 900)
    }
  }
  const estate = c.wealth
  c.wealth = 0
  if (heir) {
    heir.wealth += estate
    l.heir = heir.id
    remember(heir, 'Inherited ' + estate.toFixed(1) + ' from ' + c.name)
  } else p.treasury += estate
  c.died = s.tick
  l.cause = reason
  l.diedAt = position(where)
  l.health = gift(c).health = 0
  l.holdUntil = 0
  if (c.gift) {
    delete c.gift.active
    delete c.gift.body
  }
  if (!c.tracked) delete c.mind
  if (s.age.realm.focus === c.id) s.age.realm.focus = 0
  if (p.seat === c.id)
    c.life!.achievements = [...new Set(['Held office in ' + g.name, ...c.life!.achievements])].slice(
      0,
      6,
    )
  c.goal = 'Life ended'
  const d: Grave = {
    ...position(k.cemetery ?? g),
    location: position(where),
    id: c.id,
    name: c.name,
    age: l.age,
    cause: reason,
    death: s.tick,
    stage: sampled ? 'Buried' : 'Vigil',
    since: s.tick,
    duration: sampled ? 0 : 300,
    witnesses: sampled ? [] : nearby.map((q) => q.id),
    visitors: attendees.map((q) => q.id),
    path: [],
    lastVisit: s.tick,
    visits: 0,
    heir: l.heir,
    estate,
    tracked: c.tracked,
    spirit: false,
    recorded: false,
    sampled,
    custom:
      p.seat === c.id
        ? 'Civic memorial'
        : p.adopted.includes('Ritual')
          ? 'Stone vigil'
          : 'Family burial',
  }
  k.graves = k.graves.filter((old) => old.id !== c.id)
  k.graves.unshift(d)
  if (h) ground(s, h, g, d)
  if (k.graves.length > 16)
    k.graves.splice(
      k.graves.findLastIndex((q) => !q.tracked && !q.returnee),
      1,
    )
  s.age.past.unshift(c)
  freeArchive(s)
  if (k.ceremony?.pair.includes(c.id)) delete k.ceremony
  if (!sampled || c.tracked || p.seat === c.id)
    deathNews(
      s,
      g,
      d,
      'Farewell to ' + c.name,
      reason + ' · age ' + Math.floor(l.age) + (sampled ? ' · epoch sample' : ''),
    )
}

// Plot burials around a persistent cemetery. Find a connected patch only
// when a new plot is required, and leave earlier markers where they were.
function ground(s: State, h: Habitat, g: Society, d: Grave) {
  const k = s.age.polities[g.id].kin!
  const origin = k.cemetery && dist(k.cemetery, g) < 55 ? k.cemetery : g
  const streetsToPlot = d.sampled ? undefined : streets(h.map, g, true)
  let spot: Point | undefined
  for (let i = 0; i < 42; i++) {
    const angle = 2.39996 * (i + g.id)
    const radius = origin === g ? 9 + i * 0.56 : 1.9 * Math.sqrt(i + 1)
    const q = { x: origin.x + Math.cos(angle) * radius, z: origin.z + Math.sin(angle) * radius }
    if (
      !h.walk(q.x, q.z) ||
      h.map.slope(q.x, q.z) > 0.4 ||
      s.civic.societies.some((group) => group.plots.some((b) => dist(q, b) < 3.5)) ||
      k.graves.some((other) => other.recorded && dist(other, q) < 1.55)
    )
      continue
    if (streetsToPlot) {
      const way = streetsToPlot.approach(q)
      if (!way.length || dist(way.at(-1)!, q) > 2.8) continue
      d.path = [...way, position(q)]
    }
    spot = q
    break
  }
  d.recorded = true
  if (!spot) {
    spot = position(streetsToPlot?.hub ?? d.location)
    d.path = [position(spot), position(spot)]
    d.custom = 'Place of remembrance'
  } else if (origin === g) k.cemetery = position(spot)
  d.x = spot.x
  d.z = spot.z
  if (d.sampled && s.age.realm.spirits) d.spirit = d.tracked
}

export function returnFromGrave(s: State, g: Society, id: number, restore: boolean): boolean {
  const p = s.age.polities[g.id],
    k = p?.kin,
    d = k?.graves.find((d) => d.id === id)
  const c = s.age.past.find((v) => v.id === id)
  if (!s.age.realm.magic || !d || !k || !c?.life || c.home !== g.id || !population(g)) return false
  const l = c.life
  if (!restore) {
    if (
      !s.age.realm.undead ||
      d.stage !== 'Buried' ||
      k.graves.filter((q) => ['Returned', 'Stirring', 'Rising'].includes(q.stage)).length >= 2
    )
      return false
    d.stage = 'Stirring'
    d.since = s.tick
    d.duration = 300
    d.spirit = false
    deathNews(s, g, d, d.name + ' · the marker stirs', 'An enchanted grave changed')
    return true
  }
  if (
    !['Buried', 'Stirring', 'Rising', 'Returned'].includes(d.stage) ||
    p.people.length + k.children.length >= 12 ||
    (l.age < 18 && k.children.length >= 3)
  )
    return false
  s.age.past.splice(s.age.past.indexOf(c), 1)
  d.stage = 'Restored'
  d.since = s.tick
  d.duration = 0
  d.spirit = false
  delete d.returnee
  delete c.died
  delete c.mind
  l.health = gift(c).health = 0.78
  l.condition = 'Well'
  l.age = Math.min(l.age, Math.max(0, gift(c).lifespan - 1))
  l.holdUntil = 0
  l.partner = 0
  l.heir = 0
  l.cause = ''
  delete l.diedAt
  if (l.age >= 18) {
    g.adults++
    p.people.push(c)
  } else {
    g.children++
    k.children.push(c)
  }
  // Restorations enter the census as identified additions without erasing
  // their original death or duplicating any living person.
  g.births++
  k.births++
  k.restored++
  remember(c, 'Returned to life in ' + g.name)
  c.goal = 'Rejoin the household'
  deathNews(s, g, d, c.name + ' returned to life', 'One restored resident · original identity retained')
  return true
}

export function memorials(s: State, h: Habitat, g: Society, r: Random, years: number) {
  const p = s.age.polities[g.id],
    k = p.kin!,
    realm = s.age.realm
  for (const d of k.graves) {
    if (!d.recorded) ground(s, h, g, d)
    if (!realm.undead && ['Stirring', 'Rising', 'Returned'].includes(d.stage)) {
      d.stage = 'Buried'
      d.duration = 0
      delete d.returnee
    }
    if (!realm.spirits) d.spirit = false
    // A journey can cross multiple rite boundaries in one pass.
    while (d.duration > 0 && s.tick >= d.since + d.duration) {
      d.since += d.duration
      if (d.stage === 'Vigil') d.stage = 'Procession'
      else if (d.stage === 'Procession') d.stage = 'Burial'
      else if (d.stage === 'Burial') {
        d.stage = 'Buried'
        d.duration = 0
        d.spirit = realm.spirits && (d.tracked || r.next() < 0.24)
        if (years < 1)
          deathNews(
            s,
            g,
            d,
            d.name + ' laid to rest',
            d.custom + ' · ' + d.visitors.length + ' mourners',
          )
        if (realm.undead && r.next() < realm.rarity) returnFromGrave(s, g, d.id, false)
      } else if (d.stage === 'Stirring') d.stage = 'Rising'
      else if (d.stage === 'Rising') {
        d.stage = 'Returned'
        d.duration = 0
        const kin = p.people.find((q) => q.id === d.heir)
        const home = kin?.life?.residence ?? g
        d.returnee = {
          x: d.x,
          z: d.z,
          target: position(home),
          started: d.since,
          duration: Math.max(300, Math.round(dist(home, d) * 36)),
          objective: kin ? 'Seek ' + kin.name : 'Seek the former settlement',
        }
        for (const c of p.people) {
          if (dist(c.life!.residence, d) > 22) continue
          c.life!.fear = clamp(c.life!.fear + 0.54 * (1 - c.courage))
          remember(c, 'Saw ' + d.name + ' arise')
          hold(c, c.courage > 0.58 ? 'Investigate the grave' : 'Seek shelter', s.tick + 220)
        }
        g.cohesion = clamp(g.cohesion - 0.03)
        deathNews(s, g, d, d.name + ' rose from the grave', d.returnee.objective)
      } else d.duration = 0
    }
    if (d.stage === 'Buried' && s.tick - d.lastVisit >= YEAR && !d.sampled && years < 1) {
      d.lastVisit = s.tick
      const visitor = p.people.find(
        (c) =>
          c.life!.holdUntil <= s.tick &&
          (c.id === d.heir || c.life!.parents.includes(d.id)) &&
          dist(c.life!.residence, d) < 48,
      )
      if (visitor) {
        d.visitors = [visitor.id]
        d.visits++
        hold(visitor, 'Remember ' + d.name, s.tick + 360)
        visitor.life!.grief = clamp(visitor.life!.grief - 0.18)
        remember(
          visitor,
          d.spirit ? 'Felt the presence of ' + d.name : 'Visited ' + d.name + ' at the memorial',
        )
        if (d.spirit) visitor.life!.hope = clamp(visitor.life!.hope + 0.12)
      }
    }
    if (
      d.returnee &&
      s.tick >= d.returnee.started + d.returnee.duration &&
      d.returnee.objective.startsWith('Seek')
    ) {
      const heir = p.people.find((c) => c.id === d.heir)
      if (heir) {
        remember(heir, d.name + ' recognised me')
        heir.life!.fear *= 0.5
      }
      d.returnee.objective = heir ? 'Stay with ' + heir.name : 'Wander near home'
    }
  }
}

function at(path: Point[], u: number): Point & { heading: number } {
  const v = clamp(u) * (path.length - 1)
  const j = Math.max(0, Math.min(Math.floor(v), path.length - 2))
  const a = path[j],
    b = path[j + 1] ?? a
  return { x: mix(a.x, b.x, v - j), z: mix(a.z, b.z, v - j), heading: Math.atan2(b.x - a.x, b.z - a.z) }
}
export function lifeScene(s: State, g: Society, tick = s.tick): LifeMark[] {
  const k = s.age.polities[g.id]?.kin
  const marks: LifeMark[] = []
  if (!k) return marks
  const add = (m: LifeMark) => {
    if (!marks.some((q) => q.id === m.id)) marks.push(m)
  }
  for (const d of k.graves) {
    const progress = clamp((tick - d.since) / Math.max(1, d.duration))
    const visit = d.stage === 'Buried' && d.visits > 0 && tick - d.lastVisit < 360
    if (visit || ['Vigil', 'Procession', 'Burial'].includes(d.stage)) {
      for (const [i, id] of d.visitors.entries()) {
        const march = d.stage === 'Procession'
        const u = visit
          ? clamp((tick - d.lastVisit) / 220)
          : march
            ? clamp(progress * 1.3 - i * 0.135)
            : d.stage === 'Burial'
              ? 1
              : 0
        const lane = (i % 2 ? 1 : -1) * (0.53 + 0.37 * Math.floor(i / 2))
        const q = at(d.path.length ? d.path : [g, d], u)
        add({
          id,
          kind: visit ? 'Visitor' : 'Mourner',
          action: visit ? 'Remember' : d.stage,
          x: q.x + lane * Math.cos(q.heading),
          z: q.z - lane * Math.sin(q.heading),
          heading: q.heading,
          moving: u > 0 && u < 1,
          progress,
          grave: d.id,
        })
      }
    }
    if (d.spirit && s.age.realm.spirits)
      add({
        id: d.id,
        kind: 'Spirit',
        action: 'Watch over the memorial',
        ...position(d),
        heading: 0,
        moving: false,
        progress,
        grave: d.id,
      })
    if (s.age.realm.undead && (d.returnee || d.stage === 'Rising')) {
      const u = d.returnee ? clamp((tick - d.returnee.started) / d.returnee.duration) : 0
      const Target = d.returnee?.target
      const q =
        d.path.length && Target ? at([...d.path].reverse().concat([Target]), u) : at([d, Target ?? d], u)
      add({
        id: d.id,
        kind: 'Undead',
        action: d.returnee?.objective ?? 'Rising',
        ...q,
        moving: u > 0 && u < 1,
        progress,
        grave: d.id,
      })
    }
  }
  const a = k.ceremony
  if (a && tick < a.until)
    for (const [j, id] of a.pair.entries()) {
      add({
        id,
        kind: 'Partner',
        action: a.activity,
        x: a.site.x + (j ? 0.65 : -0.65),
        z: a.site.z,
        heading: j ? -Math.PI / 2 : Math.PI / 2,
        moving: false,
        progress: clamp((tick - a.since) / (a.until - a.since)),
        grave: 0,
      })
    }
  for (const [j, c] of k.children.entries())
    if (c.life) {
      const home = c.life.residence
      add({
        id: c.id,
        kind: 'Child',
        action: c.goal,
        x: home.x + [0, 0.85, -0.85][j],
        z: home.z + 0.72,
        heading: j,
        moving: false,
        progress: 0,
        grave: 0,
      })
    }
  return marks
}
