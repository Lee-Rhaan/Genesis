import { describe, expect, it } from 'vitest'
import { Scene, type Mesh } from 'three'
import { Signs } from '../src/view/sign'
import { World } from '../src/sim/world'
import { dawn } from '../src/world/planet'
import { dist, Random } from '../src/world/math'
import { ensureKin } from '../src/sim/lives'
import { YEAR } from '../src/sim/age'
import { bestow, gift, hasGift } from '../src/sim/ascension'
import { costs, type Structure } from '../src/sim/society'
import { resource, site } from '../src/sim/traditions'
import { circles } from '../src/sim/circles'
import { deliver } from '../src/sim/economy'
import { intervene } from '../src/sim/miracles'
import { advanceMyth, answer, artefact, mythPose, omen, validMyth, witness } from '../src/sim/myth'
import { relics, monument } from '../src/sim/heirlooms'
import { subject } from '../src/sim/arcana'
import { mythPanel } from '../src/ui/myth'

const w = new World(7421, undefined, undefined, dawn)
const h = w.h
function fixture(kind: Structure = 'Camp') {
  const s = structuredClone(w.s)
  s.age.realm.magic = true
  s.age.realm.abundance = 2
  const g = s.civic.societies[0],
    p = s.age.polities[g.id],
    m = s.age.realm.myth
  ensureKin(s, g)
  g.plots = [{ kind, x: g.x, z: g.z, work: costs[kind][3], crop: 0, visits: 0 }]
  g.tasks = [3, 4, 4, 2]
  g.cohesion = 0.9
  g.pressure = 0.2
  Object.assign(g.stock, { food: 150, fibre: 50, stone: 70, wood: 60, tools: 5 })
  p.tradition = 0.95
  for (const c of p.people) {
    c.empathy = 1
    c.vision = 0.1
    c.courage = 0.9
    Object.assign(c.life!, { education: 0.2, sociability: 0.9, fear: 0 })
  }
  const [hero, student, neighbour] = p.people
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      s.tick += 300
      advanceMyth(s, h, 300 / YEAR)
    }
  }
  return { s, g, p, m, hero, student, neighbour, step }
}
it('accepts a legacy myth without signs but rejects a malformed sign collection', () => {
  const { m } = fixture()
  const legacy = structuredClone(m)
  Reflect.deleteProperty(legacy, 'signs')
  expect(validMyth(legacy)).toBe(true)
  expect(validMyth(Object.assign(legacy, { signs: 'broken' }))).toBe(false)
})

describe('Study and social evidence', () => {
  it('respects world rules, local visibility, independent occasions and retellings', () => {
    const { s, g, m, hero, step } = fixture()
    s.age.realm.magic = false
    expect(artefact(s, g, hero, 'Enchanted book')).toBe(false)
    step(10)
    expect(m.last).toBe(0)
    s.age.realm.magic = true
    witness(s, g, hero, { x: g.x + 60, z: g.z }, 'Healing grace')
    expect(m.accounts).toHaveLength(0)
    witness(s, g, hero, g, 'Healing grace')
    witness(s, g, hero, g, 'Healing grace')
    expect(m.accounts.filter((q) => q.kind === 'Seen')).toHaveLength(2)
    step()
    expect(m.accounts.filter((q) => q.kind === 'Testimony')).toHaveLength(1)
    expect(m.faiths).toHaveLength(0)
    const climate = s.civic.climates[g.zone]
    climate.water = 0.12
    witness(s, g, hero, g, 'Shelter blessing')
    step()
    expect(m.faiths[0].saint).toBe(hero.id)
    const prayer = m.requests[0]
    expect(prayer.kind).toBe('Drought')
    expect(mythPanel(s, 'prayers', prayer.id)).toContain('reply:' + prayer.id + ':1')
    const alternate = structuredClone(s)
    expect(answer(alternate, prayer.id, false)).toBe(true)
    expect(alternate.civic.climates[g.zone].water).toBe(0.12)
    expect(alternate.age.realm.myth.requests[0].status).toBe('Ignored')
    const before = s.interventions
    intervene(s, h, { op: 'answer', id: prayer.id, value: '1' })
    expect(s.interventions).toBe(before + 1)
    expect(s.events[0].groups).toContain(g.id)
    expect(s.events[0].text).toContain('Freshwater restored')
    expect(answer(s, prayer.id, true)).toBe(false)
    expect(climate.water).toBeCloseTo(0.6)
    expect(validMyth(m)).toBe(true)
  })
  it('different interpretations of one observation can coexist', () => {
    const { s, g, m, hero, student } = fixture()
    student.vision = 1
    student.life!.education = 1
    student.empathy = 0
    witness(s, g, hero, g, 'A shimmer')
    expect(new Set(m.accounts.map((q) => q.reaction))).toEqual(new Set(['Investigation', 'Reverence']))
    expect(new Set(m.accounts.map((q) => q.occasion)).size).toBe(1)
  })
  it('trials consume both fuel and material, even on failure, and grant executable powers', () => {
    const { s, g, m, p, hero, step } = fixture()
    p.people.forEach((c) => {
      gift(c).affinity = 0
      c.vision = 0
      c.life!.ambition = 0
    })
    gift(hero).affinity = 1
    hero.vision = hero.life!.education = hero.life!.ambition = 1
    g.curiosity = 1
    g.stock.fibre = 0
    step(120)
    const learner = m.studies.find((t) => t.person === hero.id)!
    expect(learner.trials).toBe(0)
    expect(learner.lesson).toBe('Needs one fibre')
    expect(resource(s, g).spent).toBe(0)
    g.stock.fibre = 36
    step(140)
    expect(learner.mastery).toBe(1)
    expect(learner.trials - learner.failed).toBe(2)
    expect(hasGift(hero, subject(learner.discipline)[0])).toBe(true)
    expect(resource(s, g).spent).toBeGreaterThanOrEqual(subject(learner.discipline)[2] * learner.trials)
    expect(g.stock.fibre).toBeLessThanOrEqual(36 - learner.trials)
    expect(validMyth(JSON.parse(JSON.stringify(m)))).toBe(true)
    learner.discipline = 'fictional'
    expect(validMyth(m)).toBe(false)
  })
  it('a school needs a practitioner and investment, and order treatments need resources', () => {
    const { s, g, p, m, hero, neighbour, step } = fixture('School')
    p.people.forEach((c) => {
      c.vision = 0.9
    })
    bestow(hero, 'Supernatural healing')
    m.studies.push({
      person: hero.id,
      group: g.id,
      discipline: 'Healing',
      goal: 'Help the injured',
      origin: 'Independent inquiry',
      practice: 0,
      mastery: 1,
      trials: 2,
      failed: 0,
      mentor: 0,
      lesson: 'Mastered',
    })
    const energy = resource(s, g)
    energy.stored = 6
    energy.capacity = 8
    step()
    expect(m.schools[0].teacher).toBe(hero.id)
    expect(g.stock.wood).toBe(56)
    expect(g.stock.fibre).toBe(44)
    expect(m.orders[0].members).toContain(hero.id)
    neighbour.life!.health = gift(neighbour).health = 0.4
    s.tick += 5400
    step()
    expect(neighbour.life!.health).toBeCloseTo(0.62)
    expect(gift(neighbour).health).toBeCloseTo(0.62)
    expect(energy.spent).toBe(1.5)
    expect(m.orders[0].resources).toBe(3)
    expect(m.orders[0].history[0]).toContain(neighbour.name)
    expect(validMyth(m)).toBe(true)
  })
  it('heirloom custody survives death and concealment suppresses use', () => {
    const { s, g, p, m, hero, student, neighbour } = fixture()
    expect(artefact(s, g, hero, 'Healing crystal')).toBe(true)
    hero.life!.fear = 0.9
    neighbour.life!.health = gift(neighbour).health = 0.4
    const rng = new Random(3)
    const q = m.relics[0]
    s.tick = YEAR
    relics(s, 0.2, rng)
    expect(q.status).toBe('Hidden')
    expect(q.charges).toBe(6)
    hero.life!.fear = 0
    relics(s, 0.2, rng)
    expect(q.charges).toBe(5)
    expect(neighbour.life!.health).toBeCloseTo(0.68)
    hero.died = s.tick
    hero.life!.heir = student.id
    p.people.shift()
    s.age.past.push(hero)
    relics(s, 0.2, rng)
    expect(q.owner).toBe(student.id)
    expect(q.history[0]).toContain('Inherited')
    expect(validMyth(m)).toBe(true)
    q.charges = -1
    expect(validMyth(m)).toBe(false)
  })
  it('funds one portrait only, stages construction and retains appearance at the site', () => {
    const { s, g, m, hero } = fixture('Temple')
    hero.life!.reputation = 0.83
    hero.life!.achievements = ['Founded the academy']
    const person = gift(hero)
    s.tick = YEAR
    monument(s, h, g, 0.02)
    const b = m.monuments[0]
    expect(b.work).toBe(0)
    expect(b.subject).toBe(hero.id)
    expect(b.hair).toBe(hero.hair)
    expect(dist(g, b)).toBeGreaterThan(5.8)
    expect(h.map.habitable(b.x, b.z)).toBe(true)
    expect(b.skin).toBe(person.skin)
    const skin = b.skin
    person.skin = 1 - person.skin
    s.tick += 300
    monument(s, h, g, 0.05)
    expect(b.work).toBeCloseTo(0.3)
    const q = m.scenes.find((v) => v.kind === 'Build')!
    expect(mythPose(s, q.actor, (q.since + q.until) / 2)).toMatchObject({
      working: true,
      carrying: false,
    })
    for (let i = 0; i < 5; i++) {
      s.tick += 300
      monument(s, h, g, 0.05)
    }
    expect(b.work).toBe(1)
    expect(b.finished).toBeGreaterThan(YEAR)
    expect(m.monuments).toHaveLength(1)
    expect([g.stock.stone, g.stock.wood, g.stock.tools]).toEqual([46, 51, 4])
    g.plots = []
    expect(m.monuments[0].skin).toBe(skin)
    expect(validMyth(m)).toBe(true)
  })
  it('allows cross-border accounts and a paid lesson only after trusted cargo arrives', () => {
    const { s, g, m, hero } = fixture('School')
    const dest = s.civic.societies[1]
    ensureKin(s, dest)
    const [teacher, learner] = s.age.polities[dest.id].people
    dest.plots = [{ ...g.plots[0], x: dest.x, z: dest.z }]
    bestow(hero, 'Supernatural healing')
    for (const [group, t, pupils] of [
      [g, hero, []],
      [dest, teacher, [learner.id]],
    ] as const) {
      m.schools.push({
        ...site(s, group, group),
        color: group.color,
        site: 'School',
        name: group.name + ' Academy',
        teacher: t.id,
        pupils: [...pupils],
        discipline: 'Healing',
        graduates: 0,
        credit: 0,
        exchanges: 0,
      })
    }
    m.studies.push({
      person: learner.id,
      group: dest.id,
      discipline: 'Healing',
      goal: 'Help the injured',
      origin: 'Independent inquiry',
      practice: 0,
      mastery: 0,
      trials: 0,
      failed: 0,
      mentor: 0,
      lesson: 'Looking for materials',
    })
    witness(s, g, hero, g, 'Healing grace')
    const route = [
      { x: g.x, z: g.z },
      { x: dest.x, z: dest.z },
    ]
    const link = { a: g.id, b: dest.id, since: s.tick, trust: 0.8, trades: 0, path: route }
    s.civic.links.push(link)
    const cargo = { from: g.id, to: dest.id, index: 0, path: route, amount: 1, good: 'food' as const }
    g.stock.food--
    s.civic.cargo.push({ ...cargo })
    deliver(s)
    expect(m.accounts.some((a) => a.group === dest.id)).toBe(false)
    expect(m.studies[0].practice).toBe(0)
    deliver(s)
    const report = m.accounts.find((a) => a.group === dest.id)!
    expect(report.kind).toBe('Testimony')
    expect(m.accounts.find((a) => a.id === report.parent)?.group).toBe(g.id)
    expect(m.studies[0].practice).toBeCloseTo(0.15)
    expect(m.schools[1].correspondence).toBe(1)
    expect(g.stock.fibre).toBe(49)
    g.stock.food--
    s.civic.cargo.push({ ...cargo })
    deliver(s, 2)
    expect(m.schools[1].correspondence).toBe(1)
    expect(g.stock.fibre).toBe(49)
    expect(validMyth(m)).toBe(true)
  })
  it('combines complementary powers, compares real projects and pays the cooperation premium', () => {
    const { s, g, m, p, hero, student, neighbour } = fixture('School')
    for (const c of p.people) c.vision = 1
    bestow(hero, 'Supernatural healing')
    bestow(student, 'Time manipulation')
    m.studies.push({
      person: hero.id,
      group: g.id,
      discipline: 'Healing',
      goal: 'Help the injured',
      origin: 'Independent inquiry',
      practice: 0,
      mastery: 1,
      trials: 2,
      failed: 0,
      mentor: 0,
      lesson: 'Mastered',
    })
    const a = resource(s, g)
    a.stored = 6
    a.capacity = 8
    const rng = new Random(3)
    circles(s, h, g, 0.03, rng)
    const o = m.orders[0]
    expect(o.members).toContain(student.id)
    g.plots.push({ kind: 'Hall', x: g.x + 10, z: g.z, work: 0, crop: 0, visits: 0 })
    neighbour.life!.health = gift(neighbour).health = 0.2
    s.tick = YEAR
    circles(s, h, g, 0.03, rng)
    expect(o.decision?.alternative).toBe('Move building supplies')
    expect(o.decision?.partner).toBe(student.id)
    expect(o.discoveries).toEqual(['Accelerated healing'])
    expect(neighbour.life!.health).toBeCloseTo(0.58)
    expect(a.spent).toBe(2.5)
    expect(o.resources).toBe(2.5)
    expect(mythPanel(s, 'orders', o.id)).toContain('Accelerated healing')
    expect(validMyth(m)).toBe(true)
  })
  it('a breakaway needs dissent, a trusted ally, expertise, another site and real investment', () => {
    const { s, g, m, p, hero, student, neighbour } = fixture('School')
    for (const c of p.people) c.vision = 1
    bestow(hero, 'Supernatural healing')
    bestow(student, 'Weather manipulation')
    const study = {
      person: hero.id,
      group: g.id,
      discipline: 'Healing',
      goal: 'Help the injured',
      origin: 'Independent inquiry',
      practice: 0,
      mastery: 1,
      trials: 2,
      failed: 0,
      mentor: 0,
      lesson: 'Mastered',
    }
    m.studies.push(study, {
      ...study,
      person: student.id,
      discipline: 'Nature',
      goal: 'Relieve dry conditions',
    })
    const rng = new Random(3)
    circles(s, h, g, 0.03, rng)
    const o = m.orders[0]
    o.meetings = 1
    o.members = p.people.map((c) => c.id)
    student.life!.ambition = 1
    student.life!.bonds = [{ id: hero.id, trust: 0.12, visits: 2 }]
    neighbour.life!.bonds = [{ id: student.id, trust: 0.92, visits: 9 }]
    s.tick = YEAR
    circles(s, h, g, 0.03, rng)
    expect(m.orders).toHaveLength(1)
    g.plots.push({ kind: 'Workshop', x: g.x + 10, z: g.z, work: costs.Workshop[3], crop: 0, visits: 0 })
    const before = g.stock.fibre
    s.tick += YEAR
    circles(s, h, g, 0.03, rng)
    expect(m.orders).toHaveLength(2)
    expect(g.stock.fibre).toBe(before - 4)
    expect(m.orders[1].parent).toBe(o.id)
    expect(m.orders[1].members).toEqual([student.id, neighbour.id])
    expect(o.members).toEqual([hero.id])
    expect(validMyth(m)).toBe(true)
    g.adults = g.children = g.elders = 0
    s.tick += 300
    advanceMyth(s, h, 300 / YEAR)
    expect(m.orders.every((q) => !q.active && !q.members.length)).toBe(true)
    expect(validMyth(m)).toBe(true)
  })
})

it('distinguishes private dreams and public sky signs, their witness effects and visual lifetimes', () => {
  const { s, g, p, m, hero, student } = fixture()
  hero.life!.grief = 0.72
  hero.life!.hope = 0.32
  hero.life!.fear = 0.43
  student.vision = 1
  student.life!.education = 1
  student.empathy = 0
  const scene = new Scene(),
    signs = new Signs(scene)
  const height = (x: number, z: number) => h.map.height(x, z)
  s.age.realm.magic = false
  expect(omen(s, g, hero, 'Dream')).toBe(false)
  s.age.realm.magic = true
  expect(omen(s, g, hero, 'Dream')).toBe(true)
  expect(omen(s, g, hero, 'Dream')).toBe(false)
  expect(m.accounts).toHaveLength(1)
  expect(m.accounts[0]).toMatchObject({ witness: hero.id, kind: 'Dream', source: 0 })
  expect(hero.life!.hope).toBeGreaterThan(0.32)
  expect(hero.life!.grief).toBeLessThan(0.72)
  signs.update(s, s.tick, 0, height)
  expect(scene.children.filter((x) => x.visible)).toHaveLength(1)
  expect(omen(s, g, hero, 'Sky sign')).toBe(true)
  expect(m.accounts.filter((q) => q.kind === 'Seen' && q.group === g.id)).toHaveLength(p.people.length)
  expect(m.accounts.some((q) => q.interpretation === 'A sign from a creator')).toBe(true)
  expect(m.accounts.some((q) => q.interpretation === 'A phenomenon worth testing')).toBe(true)
  expect(validMyth(JSON.parse(JSON.stringify(m)))).toBe(true)
  signs.update(s, s.tick, 1, height)
  expect(scene.children.filter((x) => x.visible)).toHaveLength(2)
  const sky = scene.children[0] as Mesh
  const rotation = sky.rotation.y
  expect(sky.geometry.getAttribute('position').count).toBeGreaterThan(200)
  expect(sky.position.y - height(sky.position.x, sky.position.z)).toBeGreaterThan(8)
  signs.update(s, s.tick + 201, 2, height)
  expect(sky.rotation.y).not.toBe(rotation)
  expect(scene.children.filter((x) => x.visible)).toHaveLength(1)
  signs.update(s, s.tick + 320, 3, height)
  expect(scene.children.some((x) => x.visible)).toBe(false)
  signs.dispose()
  expect(scene.children).toHaveLength(0)
  m.signs[0].until = 0
  expect(validMyth(m)).toBe(false)
})
