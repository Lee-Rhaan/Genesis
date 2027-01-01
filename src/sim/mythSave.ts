import type { Point } from '../world/math'
import { costs } from './society'
import { disciplines } from './arcana'
import { objects, type Myth, type Site } from './traditions'

const count = (n: number) => Number.isSafeInteger(n) && n >= 0
const value = (n: number, max = 1e14) => Number.isFinite(n) && n >= 0 && n <= max
const ratio = (v: number) => value(v, 1)
const point = (p: Point) => !!p && value(Math.abs(p.x), 360) && value(Math.abs(p.z), 360)
const text = (v: string) => typeof v === 'string' && v.length < 320 && !/[<>]/.test(v)
const labels = (a: string[]) => Array.isArray(a) && a.length <= 8 && a.every(text)
const ids = (a: number[]) => Array.isArray(a) && a.length <= 12 && a.every(count)
const color = (n: number) => count(n) && n <= 0xffffff
const path = (a: Point[]) => Array.isArray(a) && a.length <= 48 && a.every(point)
const art = (k: string) => typeof k === 'string' && Object.hasOwn(disciplines, k)

// Early saves predate transient sky signs. The runtime model always creates an array.
type SavedMyth = Omit<Myth, 'signs'> & Partial<Pick<Myth, 'signs'>>

export function validMyth(m: SavedMyth): boolean {
  const seen = new Set<number>()
  const site = (x: Site) => {
    if (
      !point(x) ||
      !count(x.id) ||
      x.id === 0 ||
      x.id >= m.next ||
      seen.has(x.id) ||
      !count(x.group) ||
      !count(x.since)
    )
      return false
    seen.add(x.id)
    return true
  }
  return (
    !!m &&
    count(m.next) &&
    m.next > 0 &&
    count(m.seed) &&
    m.seed <= 0xffffffff &&
    count(m.last) &&
    (m.signs === undefined ||
      (Array.isArray(m.signs) &&
        m.signs.length <= 4 &&
        m.signs.every(
          (q) =>
            site(q) &&
            count(q.actor) &&
            count(q.until) &&
            q.until > q.since &&
            ['Dream', 'Sky sign', 'Neris visitor'].includes(q.kind),
        ))) &&
    Array.isArray(m.accounts) &&
    m.accounts.length <= 192 &&
    m.accounts.every(
      (a) =>
        site(a) &&
        [a.witness, a.source, a.occasion, a.parent].every(count) &&
        text(a.phenomenon) &&
        text(a.reaction) &&
        ['Seen', 'Testimony', 'Rumour', 'Dream'].includes(a.kind) &&
        (a.interpretation === undefined || text(a.interpretation)) &&
        ratio(a.belief) &&
        ratio(a.fear) &&
        a.parent < a.id,
    ) &&
    Array.isArray(m.studies) &&
    m.studies.length <= 160 &&
    m.studies.every(
      (t) =>
        !!t &&
        [t.group, t.person, t.mentor, t.trials, t.failed].every(count) &&
        t.failed <= t.trials &&
        art(t.discipline) &&
        [t.goal, t.origin, t.lesson].every(text) &&
        ratio(t.mastery) &&
        ratio(t.practice),
    ) &&
    Array.isArray(m.energy) &&
    m.energy.length <= 64 &&
    m.energy.every(
      (v) =>
        !!v &&
        [v.group, v.last, v.lastRite, v.encounters, v.delivery].every(count) &&
        value(v.capacity, 20) &&
        value(v.stored, v.capacity) &&
        value(v.spent) &&
        ratio(v.evidence),
    ) &&
    Array.isArray(m.orders) &&
    m.orders.length <= 64 &&
    m.orders.every(
      (o) =>
        site(o) &&
        color(o.color) &&
        Object.hasOwn(costs, o.site) &&
        (o.charter === undefined || ['Independent', 'Opposed', 'Sponsored'].includes(o.charter)) &&
        (o.discoveries === undefined || labels(o.discoveries)) &&
        (o.parent === undefined || (count(o.parent) && o.parent < o.id)) &&
        (o.decision === undefined ||
          (!!o.decision &&
            [o.decision.tick, o.decision.actor, o.decision.partner].every(count) &&
            [o.decision.objective, o.decision.reason, o.decision.result, o.decision.alternative].every(
              text,
            ))) &&
        typeof o.active === 'boolean' &&
        [o.founder, o.leader, o.meetings, o.last].every(count) &&
        ids(o.members) &&
        art(o.discipline) &&
        [o.name, o.symbol, o.purpose].every(text) &&
        labels(o.history) &&
        ratio(o.reputation) &&
        ratio(o.secrecy) &&
        value(o.resources),
    ) &&
    Array.isArray(m.schools) &&
    m.schools.length <= 64 &&
    m.schools.every(
      (o) =>
        site(o) &&
        color(o.color) &&
        Object.hasOwn(costs, o.site) &&
        [o.teacher, o.exchanges, o.graduates].every(count) &&
        (o.received === undefined || count(o.received)) &&
        (o.correspondence === undefined || count(o.correspondence)) &&
        ids(o.pupils) &&
        ratio(o.credit) &&
        art(o.discipline) &&
        text(o.name),
    ) &&
    Array.isArray(m.faiths) &&
    m.faiths.length <= 64 &&
    m.faiths.every(
      (f) =>
        site(f) &&
        color(f.color) &&
        Object.hasOwn(costs, f.site) &&
        [f.saint, f.leader, f.founder, f.last, f.followers, f.festivals].every(count) &&
        [f.name, f.symbol].every(text) &&
        labels(f.history) &&
        labels(f.stories),
    ) &&
    Array.isArray(m.requests) &&
    m.requests.length <= 64 &&
    m.requests.every(
      (q) =>
        site(q) &&
        count(q.petitioner) &&
        count(q.target) &&
        ['Drought', 'Expedition', 'Protection', 'Healing', 'Disturbance', 'Restoration'].includes(
          q.kind,
        ) &&
        ['Open', 'Ignored', 'Answered', 'Expired'].includes(q.status) &&
        text(q.reason) &&
        text(q.result),
    ) &&
    Array.isArray(m.relics) &&
    m.relics.length <= 64 &&
    m.relics.every(
      (q) =>
        site(q) &&
        objects.includes(q.kind) &&
        [q.owner, q.creator, q.used, q.charges].every(count) &&
        q.charges <= 6 &&
        ['Carried', 'Lost', 'Displayed', 'Hidden', 'Destroyed'].includes(q.status) &&
        text(q.ability) &&
        text(q.name) &&
        color(q.color) &&
        labels(q.history),
    ) &&
    Array.isArray(m.monuments) &&
    m.monuments.length <= 96 &&
    m.monuments.every(
      (b) =>
        site(b) &&
        [b.subject, b.hair, b.builders, b.invested].every(count) &&
        [b.name, b.subjectName, b.purpose].every(text) &&
        color(b.color) &&
        [b.skin, b.cloth, b.shape, b.work].every(ratio) &&
        value(b.height, 2) &&
        value(b.width, 1.5) &&
        (b.finished === undefined || (b.work === 1 && count(b.finished))),
    ) &&
    Array.isArray(m.scenes) &&
    m.scenes.length <= 32 &&
    m.scenes.every(
      (q) =>
        site(q) &&
        color(q.color) &&
        [q.actor, q.participant, q.until].every(count) &&
        q.until > q.since &&
        [
          'Study',
          'Teaching',
          'Ritual',
          'Prayer',
          'Meeting',
          'Pilgrimage',
          'Build',
          'Discovery',
        ].includes(q.kind) &&
        path(q.approach) &&
        q.approach.length > 0 &&
        path(q.partner) &&
        (!q.participant || q.partner.length > 0),
    )
  )
}
