import type { Point } from '../world/math'
import { jobs } from './age'
import type { Grave, Household, Life } from './lives'

const list = (x: unknown, n: number) => Array.isArray(x) && x.length <= n
const id = (x: number) => Number.isSafeInteger(x) && x >= 0
const measure = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1e14
const rate = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1
const text = (x: string) => typeof x === 'string' && x.length < 512 && !/[<>]/.test(x)
const point = (q: Point) => !!q && [q.x, q.z].every((x) => Number.isFinite(x) && Math.abs(x) <= 1024)
const ids = (xs: number[], n: number) => list(xs, n) && xs.every(id)
export function validLife(l: Life): boolean {
  return (
    !!l &&
    measure(l.age) &&
    l.age <= 1e12 &&
    point(l.birthplace) &&
    point(l.residence) &&
    [l.holdUntil, l.joined, l.generation, l.guardian, l.partner, l.heir].every(id) &&
    [
      l.ambition,
      l.affection,
      l.hope,
      l.health,
      l.reputation,
      l.sociability,
      l.loyalty,
      l.education,
      l.fear,
      l.grief,
    ].every(rate) &&
    [l.family, l.hold, l.cause, l.belief, l.ambitionGoal, l.condition, l.emotion].every(text) &&
    (l.diedAt === undefined || point(l.diedAt)) &&
    ids(l.parents, 2) &&
    ids(l.children, 24) &&
    list(l.bonds, 8) &&
    l.bonds.every((b) => !!b && id(b.id) && id(b.visits) && rate(b.trust)) &&
    list(l.achievements, 6) &&
    l.achievements.every(text)
  )
}
function validGrave(d: Grave) {
  const v = d?.returnee
  return (
    !!d &&
    point(d) &&
    point(d.location) &&
    [d.tracked, d.spirit, d.recorded, d.sampled].every((x) => typeof x === 'boolean') &&
    [d.death, d.id, d.heir, d.since, d.duration, d.visits, d.lastVisit].every(id) &&
    [d.estate, d.age].every(measure) &&
    [d.cause, d.custom, d.name].every(text) &&
    ['Vigil', 'Procession', 'Burial', 'Buried', 'Stirring', 'Rising', 'Returned', 'Restored'].includes(
      d.stage,
    ) &&
    ids(d.witnesses, 12) &&
    ids(d.visitors, 4) &&
    list(d.path, 2402) &&
    d.path.every(point) &&
    (v === undefined ||
      (point(v) &&
        point(v.target) &&
        text(v.objective) &&
        id(v.started) &&
        measure(v.duration) &&
        v.duration > 0))
  )
}
export function validKin(k: Household): boolean {
  const c = k?.ceremony
  return (
    !!k &&
    [k.births, k.deaths, k.restored, k.treated, k.unions, k.seed, k.caregiver].every(id) &&
    Number.isSafeInteger(k.lastBirth) &&
    k.lastBirth >= -21600 &&
    list(k.children, 3) &&
    k.children.every(
      (q) =>
        !!q &&
        q.life &&
        validLife(q.life) &&
        q.life.age < 18 &&
        id(q.id) &&
        id(q.home) &&
        id(q.parent) &&
        id(q.born) &&
        q.died === undefined &&
        typeof q.tracked === 'boolean' &&
        list(q.memories, 6) &&
        q.memories.every(text) &&
        text(q.goal) &&
        text(q.name) &&
        jobs.includes(q.job) &&
        [q.vision, q.empathy, q.shape, q.courage, q.skill].every(rate) &&
        measure(q.wealth) &&
        id(q.hair) &&
        q.hair < 4,
    ) &&
    list(k.graves, 16) &&
    k.graves.every(validGrave) &&
    (k.cemetery === undefined || point(k.cemetery)) &&
    (c === undefined ||
      (!!c &&
        ids(c.pair, 2) &&
        point(c.site) &&
        text(c.activity) &&
        id(c.since) &&
        id(c.until) &&
        c.until > c.since))
  )
}
