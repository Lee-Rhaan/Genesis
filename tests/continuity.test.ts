import { expect, it } from 'vitest'
import { leader, YEAR } from '../src/sim/age'
import { audit, ledger, note, validLedger } from '../src/sim/continuity'
import { industry } from '../src/sim/development'
import { civilStep, deliver, dispatch } from '../src/sim/economy'
import { relation } from '../src/sim/frontiers'
import { proposals } from '../src/sim/projects'
import { abandon, construct, found, relocate, viable } from '../src/sim/settlements'
import { costs, type Society, type Structure } from '../src/sim/society'
import { streets } from '../src/sim/streets'
import { exchange } from '../src/sim/trade'
import { World } from '../src/sim/world'
import { Random } from '../src/world/math'
import { dawn } from '../src/world/planet'

const w = new World(7421, undefined, undefined, dawn)
const copy = () => structuredClone(w.s)
function built(g: Society, ...kinds: Structure[]) {
  for (const kind of kinds)
    g.plots.push({
      x: g.x + g.plots.length * 7,
      z: g.z,
      kind,
      work: costs[kind][3],
      crop: 0,
      visits: 10,
    })
}
it('D values complementary materials, returns embargoed goods and can serve the next buyer', () => {
  const s = copy(),
    [a, b, c] = s.civic.societies
  a.stock.wood = 50
  b.stock.stone = 45
  const before = a.stock.wood
  const path = [
    { x: a.x, z: a.z },
    { x: b.x, z: b.z },
  ]
  const t = relation(s, { a: a.id, b: b.id, path, trades: 0, trust: 0.71, since: 0 })
  const order = exchange(s, a, b, path.length)!
  expect(order.good).toBe('wood')
  expect(exchange(s, b, a, 2)?.good).toBe('stone')
  expect(dispatch(s, a, b, order.good, order.amount, path)).toBe(true)
  t.status = 'Embargo'
  deliver(s, 2)
  expect(exchange(s, a, b, path.length)).toBeUndefined()
  expect(a.stock.wood).toBe(before)
  expect(b.stock.wood).toBe(0)
  expect(ledger(s, a).entries[0].reason).toContain('Embargo')
  const alt = exchange(s, a, c, 8)!
  expect(dispatch(s, a, c, alt.good, alt.amount, [{ x: c.x, z: c.z }])).toBe(true)
  deliver(s)
  expect(a.stock.wood + c.stock.wood).toBe(before)
  expect(c.stock.wood).toBeGreaterThan(0)
})
it('E responds to leadership, local shortages and the actual cost of public works', () => {
  const s = copy(),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  built(g, 'Camp', 'Hut', 'House', 'House', 'House', 'House')
  g.crafts = ['Masonry', 'Agriculture']
  g.stock = { food: 150, wood: 80, stone: 80, fibre: 40, tools: 4 }
  g.adults = 20
  g.soil = 0.8
  g.water = 0.95
  p.adopted = ['Script', 'Defences']
  p.government = 'Republic'
  Object.assign(leader(p)!, { vision: 1, courage: 0, empathy: 0.9 })
  expect(proposals(s, g)[0].kind).toBe('School')
  p.government = 'Dynasty'
  Object.assign(leader(p)!, { vision: 0, courage: 1, empathy: 0 })
  const pair = relation(s, {
    a: g.id,
    b: s.civic.societies[1].id,
    since: 0,
    trust: 0,
    trades: 0,
    path: [g],
  })
  pair.grievance = 0.82
  expect(proposals(s, g)[0].kind).toBe('Bastion')
  pair.grievance = 0
  g.water = 0.15
  expect(proposals(s, g)[0].kind).toBe('Well')
  g.stock.stone = 0
  expect(proposals(s, g)[0].missing).toContain('stone')
  expect(ledger(s, g).selected).not.toBe('Well')
})
it('pays for a site, records its actual workforce and retains the housing decision', () => {
  const s = copy(),
    g = s.civic.societies[0]
  g.stock.wood = g.stock.stone = g.stock.fibre = 20
  g.tasks = [2, 2, 3, 0]
  construct(s, w.h, g, new Random(4), 3)
  expect(ledger(s, g).selected).toBe('Camp')
  expect(g.stock.wood).toBe(17)
  construct(s, w.h, g, new Random(4), 30)
  expect(ledger(s, g).entries[0].title).toContain('completed')
})
it('F separates retained knowledge and past capability from an abandoned town', () => {
  const s = copy(),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  built(g, 'Camp', 'Hut', 'Factory', 'Dynamo', 'Library')
  g.adults = 130
  g.crafts = ['Fire', 'Masonry']
  p.adopted = ['Steam', 'Electricity', 'Computing']
  p.concepts = ['Telemetry']
  p.power = 15000
  audit(s, g)
  const l = ledger(s, g)
  expect(l.peak).toBe(8)
  g.pressure = 0.8
  abandon(s, g)
  audit(s, g)
  expect(l.current).toBe(0)
  expect(l.peak).toBe(8)
  expect(l.known).toEqual(expect.arrayContaining(['Steam', 'Masonry', 'Telemetry']))
  expect(p.adopted).toContain('Electricity')
  expect(s.civic.ruins).toHaveLength(5)
  for (let i = 0; i < 50; i++) note(s, g, 'trade', 'Purchase', 'Surplus', 'Goods delivered')
  expect(l.entries.some((e) => e.title === 'Abandonment')).toBe(true)
  expect(l.entries).toHaveLength(32)
  expect(validLedger(l)).toBe(true)
  expect(validLedger({ ...l, current: 99 })).toBe(false)
  expect(validLedger({ ...l, blocked: '<script>' })).toBe(false)
})
it('transmits craft, adopted knowledge and ongoing practice across a real population split', () => {
  const s = copy(),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  g.adults = 100
  g.crafts = ['Fire']
  p.adopted = ['Fishing']
  p.concepts = ['Fishing']
  p.practice = [19]
  const r = new Random(39)
  for (let i = 0; i < 6 && s.civic.societies.length === 6; i++) found(s, w.h, r, g.zone, g)
  const child = s.civic.societies.at(-1)!,
    q = s.age.polities[child.id]
  expect(q.parent).toBe(g.id)
  expect(q.practice).toEqual([19])
  expect(q.adopted).toEqual(['Fishing'])
  expect(child.crafts).toEqual(['Fire'])
  expect(ledger(s, child).entries[0].kind).toBe('split')
  expect(g.adults + child.adults).toBe(100)
})
it('can maintain industrial power from the same timber flow across a century', () => {
  const run = (parts: number) => {
    const s = copy(),
      g = s.civic.societies[0],
      p = s.age.polities[g.id]
    built(g, 'Factory', 'Dynamo')
    for (let i = 0; i < parts; i++) {
      s.tick += (100 * YEAR) / parts
      industry(s, g, p, 100 / parts, 1400 / parts)
    }
    expect(p.generated).toBeCloseTo(p.used + p.lost + p.stored)
    return p.power
  }
  expect(run(1)).toBeCloseTo(run(100))
})

it('keeps the same polity, skills and plot memorials across migration on real terrain', () => {
  const s = copy(),
    r = new Random(39),
    g = s.civic.societies[0],
    p = s.age.polities[g.id]
  g.crafts = ['Fire', 'Toolmaking']
  p.adopted = ['Fishing']
  p.concepts = ['Fishing']
  p.practice = [19]
  g.stock.food = 95
  g.stock.wood = g.stock.stone = g.stock.fibre = 20
  g.pressure = 0.1
  construct(s, w.h, g, r, 30)
  audit(s, g)
  expect(ledger(s, g).peak).toBeGreaterThanOrEqual(1)
  const old = { x: g.x, z: g.z },
    id = g.id
  g.pressure = 0.95
  for (let i = 0; i < 8 && !g.route.length; i++) relocate(s, w.h, g, r)
  const dest = g.route.at(-1)
  expect(dest).toBeDefined()
  expect(s.civic.ruins.some((b) => b.x === old.x && b.z === old.z)).toBe(true)
  expect(ledger(s, g).entries[0].reason).toContain('95%')
  for (let i = 0; i < 2400 && g.route.length; i++) {
    s.tick += 60
    civilStep(s, w.h)
  }
  expect(g.id).toBe(id)
  expect([g.x, g.z]).toEqual([dest!.x, dest!.z])
  expect(s.age.polities[id]).toBe(p)
  expect(g.crafts).toContain('Fire')
  expect(p.adopted).toContain('Fishing')
  expect(p.practice[0]).toBeGreaterThanOrEqual(19)
  expect(ledger(s, g).peak).toBeGreaterThanOrEqual(1)
  expect(ledger(s, g).entries.some((e) => e.title === 'Abandonment')).toBe(true)
}, 30000)

it('funds a connected street only after ordinary sites run out and both budgets are met', () => {
  const s = copy(),
    g = s.civic.societies[0],
    p = s.age.polities[g.id],
    r = new Random(110)
  g.adults = 4000
  g.water = 0.9
  g.soil = 0.1
  g.stock = { food: 5000, wood: 5000, stone: 5000, fibre: 5000, tools: 15 }
  g.tasks = [300, 500, 200, 0]
  g.crafts = ['Joinery']
  // Accumulate housing through the normal site survey on Selene.
  for (let i = 0; i < 200 && !g.retrySite; i++) construct(s, w.h, g, r, 300)
  expect(g.retrySite).toBeGreaterThan(0)
  expect(g.plots.length).toBeGreaterThan(10)
  const replace = g.plots.filter((b) => b.kind === 'House')
  replace[0].kind = 'Market'
  replace[0].work = costs.Market[3]
  replace[1].kind = 'Hall'
  replace[1].work = costs.Hall[3]
  for (const q of g.plots) q.design = 3
  g.crafts.push('Masonry')
  p.adopted = ['Cartage']
  const l = ledger(s, g),
    count = g.plots.length
  s.tick = g.retrySite!
  construct(s, w.h, g, r, 10)
  expect(g.plots).toHaveLength(count)
  expect(l.blocked).toContain('public funds')
  p.treasury = 1000
  g.stock.tools = 0.1
  s.tick = g.retrySite!
  construct(s, w.h, g, r, 10)
  expect(g.plots).toHaveLength(count)
  expect(l.blocked).toContain('tools')
  g.stock.tools = 3
  const before = { ...g.stock }
  s.tick = g.retrySite!
  construct(s, w.h, g, r, 10)
  const plot = g.plots.at(-1)!
  expect(g.plots).toHaveLength(count + 1)
  expect(before.tools - g.stock.tools).toBe(0.5)
  expect(before.wood - g.stock.wood).toBe(costs[plot.kind][0] + 6)
  expect(before.stone - g.stock.stone).toBe(costs[plot.kind][1] + 2)
  expect(before.fibre - g.stock.fibre).toBe(costs[plot.kind][2] + 3)
  expect(p.treasury).toBeLessThan(1000)
  expect(viable(w.h, plot)).toBe(true)
  expect(streets(w.h.map, g).doors[count]).toBeDefined()
  expect(l.entries[0].title).toContain('infill')
  expect(l.entries[0].event).toBe(s.events[0].id)
}, 30000)

it('distinguishes loss observations from unrelated events in the same block', () => {
  const s = copy(),
    g = s.civic.societies[0]
  const l = ledger(s, g)
  l.census = 80
  note(s, g, 'conflict', 'Truce with a neighbour', 'Terms signed', 'Trade resumed')
  audit(s, g)
  expect(l.entries[0].reason).toContain('At census')
  expect(l.entries[0].reason).not.toContain('Truce')
})
