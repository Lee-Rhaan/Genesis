import { observe, validObjective } from './goals'
import { type Ability, abilities, bestow, gift } from './ascension'
import { actor, cast, milestone, imprint, type Profile, validProfile } from './miracles'
import { artefact, witness } from './myth'
import { site } from './traditions'
import { YEAR, remember } from './age'
import { block } from './deep'
import { killPerson, triggerReturn } from './lives'
import { power } from './powers'
import { news, population } from './society'
import type { World } from './world'
import { dawn } from '../world/planet'
export const stories = [
  ['The Immortal', 'Give one resident endless years. Accidents can still end their life.', 'Orbit'],
  [
    'The Dark Academy',
    'Three inquisitive readers encounter a forbidden volume. Will they share what they learn?',
    'BookOpen',
  ],
  ['The First Undead', 'One resident has died. Watch the burial, then disturb the grave.', 'Sparkles'],
  ['The Giant', 'An unusually tall adult joins a settlement. Which routes remain open?', 'Mountain'],
  [
    'The Magical Bloodline',
    'Two adults carry different gifts with a high chance of inheritance.',
    'Dna',
  ],
  ['The Lost Technology', 'A founding community possesses a device of unknown origin.', 'Lightbulb'],
  ['The Two Continents', 'Two groups begin on separate landmasses.', 'Globe2'],
  [
    'The Scientist and the Sorcerer',
    'One founder group has skilled researchers, another has a magical book.',
    'FlaskConical',
  ],
  ['The Ocean World', 'Scattered islands, abundant water and coastal life.', 'Anchor'],
  ['The Silent World', 'No magic, spirits or gifts. Observe human choices alone.', 'Wind'],
  ['The Perfect Civilisation', 'Abundant resources and fresh water. Will prosperity last?', 'TreePine'],
  [
    'The Winged Courier',
    'Start in the air with flight and healing. Take control or watch.',
    'Waypoints',
  ],
  [
    'The Rival Brothers',
    'Two adult siblings share a parent. One values influence, the other research.',
    'GitBranch',
  ],
  ['The Space Race', 'Simulate a head start. Which societies can fund a flight to Ia?', 'Orbit'],
  [
    'The Fallen Empire',
    'Simulate a head start, then exhaust the most populous community’s stores and treasury.',
    'Building2',
  ],
  ['Custom life', 'Use a profile from the character editor or start with an ordinary resident.', 'Dna'],
  [
    'The Reborn King',
    'A founding ruler dies. After the head start, try to restore that same person to a changed society.',
    'History',
  ],
  [
    'The Last Survivor',
    'One immortal adult remains after a local catastrophe. The other societies survive.',
    'Orbit',
  ],
  [
    'The Forgotten God',
    'A gifted household seeks followers. If a revered person emerges, they vanish at the end of the head start.',
    'Sun',
  ],
  [
    'The Ancient Visitor',
    'A vessel from inhabited Neris approaches the founding group and leaves a device. How will witnesses interpret it?',
    'Sparkles',
  ],
] as const
export interface Scenario {
  schema: 1
  preset: number
  seed: number
  groups: number
  wildlife: number
  resources: number
  water: number
  climate: number
  islands: number
  magic: boolean
  undead: boolean
  spirits: boolean
  aliens: boolean
  inheritance: number
  abundance: number
  powers: Ability[]
  objective?: number
  target?: number
  prologue?: number
  profile?: Profile
}
export function initial(preset: number, seed = 7421): Scenario {
  const magic = [0, 1, 2, 3, 4, 5, 7, 11, 16, 17, 18, 19].includes(preset)
  return {
    schema: 1,
    preset,
    seed,
    prologue: preset === 13 ? 25 : preset === 14 ? 36 : preset === 16 ? 1 : preset === 18 ? 8 : 0,
    groups: [6, 7].includes(preset) ? 2 : 6,
    wildlife: 100,
    resources: preset === 10 ? 1.6 : 1,
    climate: 0,
    water: preset === 10 || preset === 8 ? 1.4 : 1,
    islands: preset === 8 ? 8 : dawn.islands,
    magic,
    undead: preset === 2,
    spirits: [2, 16, 18].includes(preset),
    aliens: preset === 19,
    inheritance: preset === 4 ? 1 : 0.5,
    abundance: [1, 18].includes(preset) ? 3 : 1,
    powers: [0, 17].includes(preset)
      ? ['Immortality']
      : preset === 3
        ? ['Gigantism']
        : preset === 4
          ? ['Regeneration']
          : preset === 11
            ? ['Flight', 'Supernatural healing']
            : preset === 18
              ? ['Supernatural healing', 'Weather manipulation']
              : [],
  }
}
export function validScenario(d: Scenario) {
  return (
    d?.schema === 1 &&
    (d.objective === undefined || d.objective === -1 || validObjective(d.objective, d.target ?? 1)) &&
    (d.target === undefined || validObjective(0, d.target)) &&
    (d.prologue === undefined ||
      (Number.isInteger(d.prologue) && d.prologue >= 0 && d.prologue <= 50)) &&
    Number.isInteger(d.preset) &&
    !!stories[d.preset] &&
    [d.seed, d.groups, d.wildlife, d.islands].every((x) => Number.isInteger(x) && x >= 0) &&
    d.seed <= 4294967295 &&
    d.groups >= 1 &&
    d.groups <= 8 &&
    d.wildlife <= 200 &&
    d.islands <= 8 &&
    [d.resources, d.climate, d.water, d.abundance, d.inheritance].every(Number.isFinite) &&
    d.resources >= 0.5 &&
    d.resources <= 1.6 &&
    Math.abs(d.climate) <= 0.25 &&
    d.water >= 0.6 &&
    d.water <= 1.4 &&
    d.abundance >= 0 &&
    d.abundance <= 3 &&
    d.inheritance >= 0 &&
    d.inheritance <= 1 &&
    [d.magic, d.undead, d.spirits, d.aliens].every((x) => typeof x === 'boolean') &&
    Array.isArray(d.powers) &&
    d.powers.length <= abilities.length &&
    new Set(d.powers).size === d.powers.length &&
    !(d.powers.includes('Gigantism') && d.powers.includes('Miniaturisation')) &&
    d.powers.every((k) => abilities.includes(k)) &&
    (!d.profile || validProfile(d.profile))
  )
}
export function configOf(d: Scenario) {
  if (!validScenario(d)) throw Error('Invalid experiment file')
  const { wildlife, groups, climate, water, resources, islands } = d
  return {
    ...dawn,
    wildlife,
    groups,
    climate,
    water,
    resources,
    islands,
    spread: d.preset === 8 ? 1.19 : dawn.spread,
  }
}
export function begin(w: World, d: Scenario) {
  if (!validScenario(d) || w.s.seed !== d.seed || w.s.tick !== 0)
    throw Error('An experiment needs a fresh world')
  const { s, h } = w,
    r = s.age.realm,
    g = s.civic.societies[0]
  if (!g) return
  const p = s.age.polities[g.id],
    c = p.people[1] ?? p.people[0]
  Object.assign(r, {
    experiment: stories[d.preset][0],
    focus: c.id,
    magic: d.magic,
    undead: d.magic && d.undead,
    spirits: d.magic && d.spirits,
    abundance: d.abundance,
    inheritance: d.inheritance,
  })
  if (d.aliens) power(s, 'signal', 0)
  if (d.profile) imprint(c, { ...d.profile, powers: d.magic ? d.profile.powers : [] })
  if (d.magic) {
    for (const k of d.powers) bestow(c, k)
    if ([1, 7, 18].includes(d.preset)) {
      for (const q of p.people) {
        q.vision = 0.97
        gift(q).affinity = 0.92
        gift(q).sensitivity = 0.9
      }
      artefact(s, g, c, 'Enchanted book')
    }
    if (d.preset === 5) artefact(s, g, c, 'Alien device')
    if (d.preset === 4) bestow(p.people[0], 'Exceptional memory')
    if (d.powers[0]) cast(s, h, g, c, d.powers[0], 'Experiment starting conditions', true)
    if (d.preset === 2 && d.undead)
      killPerson(s, g, p.people[2] ?? p.people[0], 'End of life at the start of the experiment', h)
  }
  const founder = p.people.find((person) => person.id === p.seat)
  if (d.preset === 16 && founder && r.magic) {
    founder.tracked = true
    p.government = 'Monarchy'
    killPerson(s, g, founder, 'The founding ruler died before the succession', h)
  }
  if (d.preset === 17) {
    const before = population(g)
    for (const other of [...p.people])
      if (other !== c) killPerson(s, g, other, 'The founding catastrophe', h)
    // The unsampled people belong to the census too. Record their loss once,
    // and do not let the next cohort reconciliation debit this survivor.
    const losses = population(g) - p.people.length
    g.deaths += losses
    p.kin!.deaths = g.deaths
    g.adults = p.people.length
    g.children = g.elders = 0
    p.seat = c.id
    c.life!.grief = 0.85
    c.life!.emotion = 'Grieving'
    remember(c, 'Survived the loss of ' + (before - population(g)) + ' neighbours')
    news(
      s,
      g,
      'intervention',
      'A sole survivor',
      'The experiment began after a local catastrophe',
      before - population(g),
    )
  }
  if (d.preset === 18 && r.magic) {
    p.tradition = 0.97
    for (const other of p.people) {
      bestow(other, 'Regeneration')
      gift(other).auto = true
    }
  }
  if (d.preset === 7) {
    const q = s.age.polities[s.civic.societies[1]?.id]
    if (q)
      for (const x of q.people) {
        x.skill = 0.95
        x.vision = 0.96
      }
  }
  if (d.preset === 12 && p.people.length >= 3) {
    const [parent, a, b] = p.people
    parent.life!.age = 54
    parent.life!.children = [a.id, b.id]
    for (const subject of [a, b]) {
      const l = subject.life!
      l.parents = [parent.id]
      l.age = subject === a ? 25 : 22
      l.generation = 2
      l.family = parent.life!.family
      subject.parent = parent.id
      subject.tracked = true
      l.ambition = subject === a ? 0.97 : 0.32
      l.sociability = subject === a ? 0.87 : 0.43
      subject.vision = subject === a ? 0.31 : 0.98
      subject.skill = subject === a ? 0.58 : 0.86
      l.bonds = [{ id: subject === a ? b.id : a.id, trust: 0.23, visits: 3 }]
      remember(subject, 'A rivalry with ' + (subject === a ? b.name : a.name) + ' since childhood')
    }
  }
  c.tracked = true
  if (d.objective !== undefined && d.objective >= 0) observe(s, d.objective, d.target ?? 1, c.id)
  milestone(s, c, r.experiment)
  news(
    s,
    g,
    'intervention',
    r.experiment,
    'Experiment starting conditions · ' + p.people.length + ' named adults',
    c.id,
  )
  s.interventions++
  // Run actual bounded history in the existing worker. A head start can end
  // without rocketry or even a functioning community. No guaranteed winner.
  if (d.prologue) {
    const target = d.prologue * YEAR
    while (s.tick < target) block(w, target)
  }
  if (d.preset === 16 && founder && r.magic) {
    if (triggerReturn(s, g, founder.id, true)) {
      r.focus = founder.id
      milestone(s, founder, 'Returned after the succession')
    } else
      news(
        s,
        g,
        'intervention',
        'The ruler remains absent',
        'Return requires a completed burial and space in the community',
        founder.id,
      )
  }
  if (d.preset === 18 && r.magic) {
    // The normal belief system must actually have chosen a subject after
    // multiple direct accounts and retellings. A run may produce no faith.
    const saint = r.myth.faiths.map((f) => actor(s, f.saint)).find((x) => x?.gift?.powers.length)
    const home = saint && s.civic.societies.find((v) => v.id === saint.home)
    if (home && saint) {
      saint.tracked = true
      killPerson(s, home, saint, 'The revered resident vanished in the experiment', h)
    }
  }
  if (d.preset === 19 && r.magic && s.age.universe.inhabitants && p.people.length) {
    const observer = p.people.find((q) => q.id === c.id) ?? p.people[0]
    const landing = site(s, g, g)
    r.myth.signs.push({ ...landing, kind: 'Neris visitor', actor: observer.id, until: s.tick + 650 })
    witness(s, g, undefined, g, 'A visiting vessel from Neris')
    artefact(s, g, observer, 'Alien device')
    remember(observer, 'Received a device from the vessel above ' + g.name)
    news(
      s,
      g,
      'intervention',
      'Contact above ' + g.name,
      'A visiting vessel delivered a device to ' + observer.name,
      observer.id,
    )
    milestone(s, observer, 'Received a visitor from Neris')
    r.focus = observer.id
  }
  const ranked = s.civic.societies
    .filter((x) => x.adults && s.age.polities[x.id]?.people.length)
    .sort((x, y) => y.adults - x.adults || x.id - y.id)
  if (d.preset === 14 && ranked.length) {
    const city = ranked[0],
      office = s.age.polities[city.id]
    const lost = city.stock.food
    city.stock.food = 0
    city.stock.wood = 0
    office.legitimacy *= 0.17
    office.treasury = 0
    city.cohesion *= 0.33
    r.focus = office.people[0].id
    news(
      s,
      city,
      'intervention',
      'The stores are empty',
      'Experiment removed food, timber and public funds and reduced legitimacy',
      lost,
    )
  }
  if (!actor(s, r.focus)) r.focus = ranked.length ? s.age.polities[ranked[0].id].people[0].id : 0
}
export function airborne(w: World) {
  const { s, h } = w
  if (!s.age.realm.magic) return
  for (const p of Object.values(s.age.polities))
    for (const c of p.people) {
      const f = c.gift,
        a = f?.active,
        b = f?.body
      if (!a || !f?.origin || !b || a.kind !== 'Flight') continue
      const t = Math.min(1, (s.tick - a.start) / (a.end - a.start))
      if (a.landing) {
        // Ease into the journey from ground height and settle at the job site.
        const u = t * t * (3 - 2 * t)
        b.x = f.origin.x + (a.landing.x - f.origin.x) * u
        b.z = f.origin.z + (a.landing.z - f.origin.z) * u
        b.lift = 7.5 * Math.sin(Math.PI * t) ** 2
        continue
      }
      const d = 16 * Math.sin(Math.PI * t),
        half = h.map.half - 2
      b.x = Math.max(-half, Math.min(half, f.origin.x + Math.sin(b.yaw) * d))
      b.z = Math.max(-half, Math.min(half, f.origin.z + Math.cos(b.yaw) * d))
      b.lift = 4.3 + Math.sin(t * Math.PI) * 5
    }
}
export function releaseOnLoad(w: World) {
  for (const p of Object.values(w.s.age.polities))
    for (const c of p.people) if (c.gift?.body && !c.gift.origin) delete c.gift.body
}
