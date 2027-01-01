import { type Ability, abilities, bestow, gift } from './ascension'
import { actor, cast, milestone, imprint, type Profile, validProfile } from './miracles'
import { artefact } from './myth'
import { killPerson } from './lives'
import { power } from './powers'
import { news } from './society'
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
  profile?: Profile
}
export function initial(preset: number, seed = 7421): Scenario {
  const magic = [0, 1, 2, 3, 4, 5, 7, 11].includes(preset)
  return {
    schema: 1,
    preset,
    seed,
    groups: [6, 7].includes(preset) ? 2 : 6,
    wildlife: 100,
    resources: preset === 10 ? 1.6 : 1,
    climate: 0,
    water: preset === 10 || preset === 8 ? 1.4 : 1,
    islands: preset === 8 ? 8 : dawn.islands,
    magic,
    undead: preset === 2,
    spirits: preset === 2,
    aliens: false,
    inheritance: preset === 4 ? 1 : 0.5,
    abundance: preset === 1 ? 3 : 1,
    powers:
      preset === 0
        ? ['Immortality']
        : preset === 3
          ? ['Gigantism']
          : preset === 4
            ? ['Regeneration']
            : preset === 11
              ? ['Flight', 'Supernatural healing']
              : [],
  }
}
export function validScenario(d: Scenario) {
  return (
    d?.schema === 1 &&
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
    if (d.preset === 1 || d.preset === 7) {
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
  if (d.preset === 7) {
    const q = s.age.polities[s.civic.societies[1]?.id]
    if (q)
      for (const x of q.people) {
        x.skill = 0.95
        x.vision = 0.96
      }
  }
  c.tracked = true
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
      const d = 16 * Math.sin(Math.PI * t),
        half = h.map.half - 2
      b.x = Math.max(-half, Math.min(half, f.origin.x + Math.sin(b.yaw) * d))
      b.z = Math.max(-half, Math.min(half, f.origin.z + Math.cos(b.yaw) * d))
      b.lift = 4.3 + Math.sin(t * Math.PI) * 5
    }
}
export function releaseOnLoad(w: World) {
  const c = actor(w.s, w.s.age.realm.focus)
  if (c?.gift?.body && !c.gift.origin) delete c.gift.body
}
