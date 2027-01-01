import { clamp } from '../world/math'
import { type Person, remember, YEAR } from './age'
import { type Ability, hasGift } from './ascension'
import { note } from './continuity'
import { heal, helpBuilding, helpCargo } from './heirlooms'
import type { State } from './model'
import { complete, dateAt, has, news, type Society } from './society'
import { log, resource, type Order } from './traditions'

interface Project {
  title: string
  reason: string
  score: number
  actor: Person
  partner?: Person
  combination?: string
  perform: (paired: boolean) => string | undefined
}

// Propose work from current needs, individual skills and personal priorities.
// The ability belongs to the practitioner, not automatically to the leader.
export function service(s: State, g: Society, o: Order, people: Person[]) {
  const p = s.age.polities[g.id],
    a = resource(s, g)
  const projects: Project[] = []
  const propose = (
    title: string,
    reason: string,
    need: number,
    trait: 'empathy' | 'courage' | 'skill' | 'vision',
    art: Ability,
    perform: Project['perform'],
    withArt?: Ability,
    combination?: string,
  ) => {
    const actor = people.filter((c) => hasGift(c, art)).sort((x, y) => y[trait] - x[trait])[0]
    if (!actor) return
    const partner =
      withArt &&
      a.stored >= 2.5 &&
      o.resources >= 1.5 &&
      people.find((c) => c.id !== actor.id && hasGift(c, withArt))
    const support = people.reduce((sum, c) => sum + c[trait], 0) / people.length
    projects.push({
      title,
      reason,
      actor,
      score: need + actor[trait] * 0.18 + support * 0.15 + (partner ? 0.09 : 0),
      partner: partner || undefined,
      combination: partner ? combination : undefined,
      perform,
    })
  }
  const pct = (v: number) => Math.round(v * 100) + '%'
  const patient = p.people
    .filter((c) => c.life && c.life.health < 0.84)
    .sort((x, y) => x.life!.health - y.life!.health)[0]
  if (patient) {
    const health = patient.life!.health
    propose(
      'Provide sanctuary care',
      patient.name + ' · ' + pct(health) + ' health',
      1.35 * (1 - health),
      'empathy',
      'Supernatural healing',
      (paired) => {
        if (!heal(patient, (has(g, 'Temple') ? 0.43 : 0.22) + (paired ? 0.16 : 0))) return
        if (p.kin && patient.life!.condition === 'Well') p.kin.treated++
        return patient.name + ' recovered to ' + pct(patient.life!.health) + ' health'
      },
      'Time manipulation',
      'Accelerated healing',
    )
  }
  if (g.cohesion < 0.97 && s.age.pairs.some((t) => t.war && [t.a, t.b].includes(g.id)))
    propose(
      'Raise a defensive ward',
      'At war with ' + pct(g.cohesion) + ' cohesion',
      0.45 + 1 - g.cohesion,
      'courage',
      'Protective barriers',
      () => {
        g.cohesion = clamp(g.cohesion + 0.045)
        return 'Defensive ward · cohesion at ' + pct(g.cohesion)
      },
    )
  const field = g.plots.find((b) => b.kind === 'Field' && complete(b) && b.crop < 12)
  if (field && g.water < 0.7)
    propose(
      'Protect the harvest',
      'A field is growing with ' + pct(g.water) + ' water',
      1 - g.water + g.pressure * 0.7,
      'empathy',
      people.some((c) => hasGift(c, 'Weather manipulation'))
        ? 'Weather manipulation'
        : 'Elemental manipulation',
      (paired) => {
        field.crop += paired ? 3.4 : 1.8
        return 'Growing spell · field growth +' + (paired ? '3.4' : '1.8')
      },
      'Supernatural perception',
      'Targeted irrigation',
    )
  const freight = s.civic.cargo.find((t) => t.from === g.id && t.index + 1 < t.path.length)
  if (freight)
    propose(
      'Assist a shipment',
      freight.amount.toFixed(1) +
        ' ' +
        freight.good +
        ' in transit to ' +
        (s.civic.societies.find((v) => v.id === freight.to)?.name ?? 'another settlement'),
      0.43,
      'skill',
      'Teleportation',
      () => {
        if (helpCargo(s, g)) return 'Freight advanced along an open route'
      },
    )
  const site = g.plots.find((b) => !complete(b))
  if (site)
    propose(
      'Move building supplies',
      site.kind + ' remains under construction',
      0.31 + Math.min(0.3, g.tasks[2] * 0.02),
      'skill',
      people.some((c) => hasGift(c, 'Telekinesis')) ? 'Telekinesis' : 'Time manipulation',
      (paired) => {
        const before = site.work
        if (helpBuilding(g, paired ? 10 : 5))
          return site.kind + ' gained ' + (site.work - before).toFixed(1) + ' work'
      },
      'Super strength',
      'Lift and place',
    )
  if (has(g, 'Dynamo') && p.stored < 3800)
    propose(
      'Charge the dynamo',
      Math.round(p.stored) + ' watt-years stored',
      0.63 - p.stored / 10000,
      'vision',
      'Energy projection',
      () => {
        p.generated += 175
        p.stored += 175
        return 'Dynamo gained 175 watt-years'
      },
    )
  const mourner = p.people.find((c) => c.life && c.life.grief > 0.3)
  if (mourner?.life)
    propose(
      'Ease grief',
      mourner.name + ' · ' + pct(mourner.life.grief) + ' grief',
      mourner.life.grief,
      'empathy',
      'Dream manipulation',
      () => {
        mourner.life!.grief *= 0.7
        return 'Grief eased for ' + mourner.name
      },
    )
  if (p.scouts.length && p.index < p.scouts.length && g.explored < 92)
    propose(
      'Guide the scouts',
      p.scouts.length - p.index + ' legs remain',
      0.31,
      'vision',
      'Supernatural perception',
      () => {
        g.explored = Math.min(92, g.explored + 5)
        return 'Survey extended for the scouts'
      },
    )
  projects.sort((a, b) => b.score - a.score)
  for (const v of projects) {
    const result = v.perform(!!v.partner)
    if (!result) continue
    const alt = projects.find((q) => q !== v)
    const d = {
      tick: s.tick,
      actor: v.actor.id,
      partner: v.partner?.id ?? 0,
      objective: v.title,
      reason: v.reason,
      alternative: alt?.title ?? '',
      result,
    }
    o.decision = d
    const k = v.combination
    if (k && v.partner) {
      o.discoveries ??= []
      if (!o.discoveries.includes(k)) {
        log(o.discoveries, k)
        const title = v.actor.name + ' and ' + v.partner.name + ' developed ' + k
        if (o.secrecy <= 0.67) {
          news(s, g, 'discovery', title, v.reason, o.id)
          note(s, g, 'discovery', title, v.reason, result, s.serial)
        }
        remember(v.actor, title)
        remember(v.partner, title)
      }
      d.result = k + ' · ' + result
    }
    return { actor: v.actor, partner: v.partner, result: d.result }
  }
}

export function charter(s: State, g: Society, o: Order) {
  const p = s.age.polities[g.id],
    m = s.age.realm.myth
  const leader = p.people.find((c) => c.id === p.seat)
  if (!leader || o.secrecy > 0.67 || o.meetings < 2 || !has(g, 'Hall')) return
  const views = m.accounts.filter(
    (a) => a.group === g.id && s.tick - a.since < YEAR && o.members.includes(a.source),
  )
  const fear = views.length ? views.reduce((v, q) => v + q.fear, 0) / views.length : 0
  const trust = clamp(
    o.reputation * 0.48 + g.openness * 0.24 + leader.empathy * 0.17 + p.legitimacy * 0.11 - fear * 0.54,
  )
  const proposed = trust > 0.68 ? 'Sponsored' : trust < 0.34 ? 'Opposed' : 'Independent'
  const status = o.charter ?? 'Independent'
  if (status === proposed) return
  o.charter = proposed
  const message = leader.name + ' · ' + proposed + ' · ' + Math.round(trust * 100) + '% support'
  log(o.history, dateAt(s.tick / 10) + ' · ' + message)
  remember(leader, message + ' for ' + o.name)
  if (proposed === 'Opposed') {
    o.secrecy = clamp(o.secrecy + 0.35)
    o.reputation = clamp(o.reputation - 0.06)
    p.legitimacy = clamp(p.legitimacy - 0.014)
  }
  if (proposed === 'Sponsored') p.legitimacy = clamp(p.legitimacy + 0.012)
  news(s, g, 'culture', o.name + ' · ' + proposed, message, o.id)
}
