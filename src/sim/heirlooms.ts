import { clamp, dist, type Random } from '../world/math'
import { leader, lookup, remember, type Person, YEAR } from './age'
import { gift } from './ascension'
import { witness } from './beliefs'
import { note } from './continuity'
import type { Habitat } from './grid'
import { readAgent } from './minds'
import type { State } from './model'
import { complete, costs, dateAt, has, news, population, type Society } from './society'
import { gather, log, mythPose, objects, type Relic, resource, site } from './traditions'

const effects: Record<Relic['kind'], string> = {
  'Healing crystal': 'Restore health',
  'Enchanted book': 'Accelerate study',
  'Alien device': 'Focus research',
  'Portal key': 'Assist freight',
  'Cursed statue': 'Spread unease',
  Crown: 'Support legitimacy',
  Ring: 'Improve control',
  Blueprint: 'Aid construction',
  Relic: 'Unite a gathering',
}
const magical = (k: Relic['kind']) => !['Crown', 'Blueprint', 'Alien device'].includes(k)
const stamp = (s: State, line: string) => dateAt(s.tick / 10) + ' · ' + line

export function artefact(s: State, g: Society, owner: Person, kind: string): boolean {
  const realm = s.age.realm,
    m = realm.myth
  const k = objects.find((v) => v === kind)
  if (
    !k ||
    !s.age.polities[g.id]?.people.includes(owner) ||
    owner.died !== undefined ||
    (magical(k) && !realm.magic) ||
    m.relics.length >= 64
  )
    return false
  const base = site(s, g, readAgent(owner, s.tick) ?? g)
  const words = ['Dawn', 'Silence', 'Embers', 'Tides', 'Glass', 'Ash', 'Winds', 'Rain']
  const name = k + ' of ' + words[(s.seed + base.id) % words.length]
  const item: Relic = {
    ...base,
    name,
    kind: k,
    creator: owner.id,
    owner: owner.id,
    ability: effects[k],
    status: 'Carried',
    color: (g.color ^ (base.id * 0x398b)) & 0xffffff,
    charges: 6,
    used: 0,
    history: [stamp(s, owner.name + ' · first keeper in ' + g.name)],
  }
  m.relics.unshift(item)
  remember(owner, 'Received ' + name)
  news(s, g, 'culture', name, owner.name + ' · ' + item.ability, item.id)
  if (magical(k)) witness(s, g, owner, item, name + ' appeared')
  return true
}

export function heal(c: Person, dose: number) {
  const life = c.life
  if (!life || life.health >= 1) return false
  life.health = clamp(life.health + dose)
  gift(c).health = life.health
  if (life.health >= 0.92) life.condition = 'Well'
  return true
}

export function helpBuilding(g: Society, units: number) {
  const b = g.plots.find((q) => !complete(q))
  if (!b) return false
  // Completion, availability and recording still belong to construct().
  const gain = Math.min(units, costs[b.kind][3] - b.work - 0.01)
  if (gain <= 0) return false
  b.work += gain
  return true
}

export function helpCargo(s: State, g: Society) {
  const freight = s.civic.cargo.find((t) => t.from === g.id && t.index + 1 < t.path.length)
  if (!freight) return false
  freight.index = Math.min(freight.path.length - 1, freight.index + 2)
  return true
}
function apply(s: State, g: Society, c: Person, q: Relic) {
  const m = s.age.realm.myth,
    p = s.age.polities[g.id]
  switch (q.kind) {
    case 'Healing crystal': {
      const patient = p.people.find((v) => v.life && v.life.health < 0.8)
      return patient && heal(patient, 0.28)
    }
    case 'Crown':
      if (c.id !== p.seat || p.legitimacy > 0.94) return false
      g.cohesion = clamp(g.cohesion + 0.04)
      return true
    case 'Enchanted book': {
      const student = m.studies.find((v) => v.person === c.id && v.mastery < 1 && v.practice < 0.9)
      if (!student) return false
      student.practice = clamp(student.practice + 0.32)
      return true
    }
    case 'Ring':
      if (gift(c).control >= 1) return false
      gift(c).control = clamp(gift(c).control + 0.08)
      return true
    case 'Alien device':
      if (p.research < 0 || !Number.isFinite(p.practice[p.research])) return false
      p.practice[p.research] += 1.5
      return true
    case 'Portal key':
      return helpCargo(s, g)
    case 'Blueprint':
      return helpBuilding(g, 3)
    case 'Cursed statue':
      if (!c.life) return false
      c.life.fear = clamp(c.life.fear + 0.21)
      c.life.emotion = 'Fear'
      return true
    case 'Relic':
      if (!m.faiths.some((f) => f.group === g.id && f.followers) || g.cohesion >= 1) return false
      g.cohesion = clamp(g.cohesion + 0.05)
      return true
  }
}
function transfer(s: State, q: Relic, c: Person, g: Society, cause: string) {
  q.owner = c.id
  q.group = g.id
  q.status = 'Carried'
  const pos = mythPose(s, c.id) ?? readAgent(c, s.tick) ?? g
  q.x = pos.x
  q.z = pos.z
  log(q.history, stamp(s, cause + ' · ' + c.name + ' of ' + g.name))
  remember(c, cause + ' · ' + q.name)
  news(s, g, 'culture', q.name + ' · ' + cause, c.name + ' took custody', q.id)
}

export function relics(s: State, years: number, r: Random) {
  const m = s.age.realm.myth
  for (const q of m.relics) {
    if (q.status === 'Destroyed') continue
    const g = lookup(s, q.group),
      p = s.age.polities[q.group]
    const keeper = p?.people.find((c) => c.id === q.owner)
    const display = g?.plots.find((b) => b.kind === 'Library' && complete(b) && dist(q, b) < 0.5)
    if (q.status === 'Displayed' && display) continue
    if (q.status === 'Lost') {
      const finder = s.civic.societies.find((v) => population(v) && dist(v, q) < 11)
      if (finder) {
        const finderPerson = leader(s.age.polities[finder.id])
        if (finderPerson) transfer(s, q, finderPerson, finder, 'Rediscovered')
      }
      continue
    }
    if (!g || !population(g) || !keeper) {
      const old = s.age.past.find((c) => c.id === q.owner)
      const next = p?.people.find((c) => c.id === old?.life?.heir || c.life?.parents.includes(q.owner))
      if (next && g && population(g)) transfer(s, q, next, g, 'Inherited')
      else {
        q.owner = 0
        q.status = 'Lost'
        log(q.history, stamp(s, 'Keeper lost'))
      }
      continue
    }
    const pos = mythPose(s, keeper.id) ?? readAgent(keeper, s.tick) ?? g
    q.x = pos.x
    q.z = pos.z
    if ((keeper.life?.fear ?? 0) > 0.72 && q.kind !== 'Cursed statue') {
      if (q.status !== 'Hidden') log(q.history, stamp(s, keeper.name + ' concealed the object'))
      q.status = 'Hidden'
      continue
    }
    q.status = 'Carried'
    if (!q.charges) {
      const archive = g.plots.find((b) => b.kind === 'Library' && complete(b))
      if (archive) {
        q.status = 'Displayed'
        q.x = archive.x
        q.z = archive.z
        log(q.history, stamp(s, 'Displayed in ' + g.name + ' library'))
      } else if (q.kind === 'Cursed statue') {
        q.status = 'Destroyed'
        q.owner = 0
        log(q.history, stamp(s, 'Broken by ' + keeper.name))
      }
      continue
    }
    if ((magical(q.kind) && !s.age.realm.magic) || s.tick - q.used < YEAR * 0.15) continue
    if (apply(s, g, keeper, q)) {
      q.charges--
      q.used = s.tick
      log(q.history, stamp(s, keeper.name + ' · ' + q.ability))
      if (magical(q.kind)) witness(s, g, keeper, pos, q.name + ' · ' + q.ability)
    } else if (keeper.wealth < 1 && r.next() < Math.min(0.25, years * 0.5)) {
      const sale = s.civic.links.find((l) => l.trust > 0.65 && l.trades && [l.a, l.b].includes(g.id))
      const town = sale && lookup(s, sale.a === g.id ? sale.b : sale.a)
      const buyer = town && s.age.polities[town.id].people.find((v) => v.wealth > 3)
      if (town && buyer && population(town)) {
        buyer.wealth -= 2
        keeper.wealth += 2
        transfer(s, q, buyer, town, 'Exchanged for two coins')
      }
    }
  }
}

function clearSite(s: State, h: Habitat, g: Society) {
  // Statue plots sit between city blocks. Never borrow an existing house footprint.
  const m = s.age.realm.myth
  for (let i = 0; i < 54; i++) {
    const angle = (i + g.id) * 2.39996,
      radius = 7 + Math.floor(i / 9) * 2.7
    const x = g.x + radius * Math.sin(angle),
      z = g.z + radius * Math.cos(angle),
      q = { x, z }
    if (!h.map.habitable(x, z) || h.map.slope(x, z) > 0.19 || h.obstacles.has(h.key(q))) continue
    if (m.monuments.some((b) => dist(b, q) < 6) || s.civic.ruins.some((b) => dist(b, q) < 6)) continue
    if (
      s.civic.societies.some(
        (v) =>
          v.plots.some((b) => dist(b, q) < 5.8) ||
          s.age.polities[v.id].kin?.graves.some((b) => dist(b, q) < 3),
      )
    )
      continue
    if (
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].every(([dx, dz]) => h.map.habitable(x + dx * 2, z + dz * 2))
    )
      return q
  }
}

export function monument(s: State, h: Habitat, g: Society, years: number) {
  const m = s.age.realm.myth,
    p = s.age.polities[g.id],
    builders = g.tasks[2]
  const b = m.monuments.find((q) => q.group === g.id)
  if (b) {
    if (b.work >= 1 || !builders || dist(g, b) > 28) return
    b.builders = builders
    b.work = clamp(b.work + Math.min(0.32, years * builders * 1.5))
    if (b.work >= 1) {
      b.finished = s.tick
      news(
        s,
        g,
        'culture',
        b.name + ' unveiled',
        b.purpose + ' · ' + b.invested + ' materials',
        b.subject,
      )
      note(
        s,
        g,
        'culture',
        b.name + ' unveiled',
        b.purpose,
        'Site retained · ' + b.invested + ' materials',
        s.serial,
      )
    } else if (years < 0.1) {
      const worker = p.people.find((c) => c.job === 'Builder') ?? p.people[0]
      if (worker) gather(s, h, g, b, 'Build', worker)
    }
    return
  }
  if (
    m.monuments.length >= 96 ||
    !builders ||
    !has(g, 'Temple') ||
    g.stock.stone < 24 ||
    g.stock.wood < 9 ||
    g.stock.tools < 1 ||
    g.pressure > 0.6
  )
    return
  const a = resource(s, g)
  if (s.tick - a.last < YEAR * 0.2) return
  a.last = s.tick
  const f = m.faiths.find((t) => t.group === g.id && t.followers > 2)
  const hero =
    p.people.find((c) => c.id === f?.saint) ??
    p.people.find((c) => c.id === f?.founder) ??
    p.people.find((c) => c.life && c.life.reputation > 0.45 && c.life.achievements.length)
  if (!hero) return
  const at = clearSite(s, h, g)
  if (!at) return
  const purpose =
    f && [f.founder, f.saint].includes(hero.id) ? 'Remember ' + f.name : hero.life!.achievements[0]
  const skin = hero.gift
  const name = hero.name + ' of ' + g.name
  g.stock.stone -= 24
  g.stock.wood -= 9
  g.stock.tools--
  m.monuments.push({
    ...site(s, g, at),
    subject: hero.id,
    subjectName: hero.name,
    shape: hero.shape,
    hair: hero.hair,
    height: skin?.height ?? 1,
    width: skin?.width ?? 1,
    skin: skin?.skin ?? hero.shape,
    cloth: skin?.cloth ?? 0,
    color: g.color,
    name,
    builders,
    work: 0,
    invested: 34,
    purpose,
  })
  news(s, g, 'culture', name + ' commissioned', purpose + ' · 24 stone, 9 timber and one tool', hero.id)
}
