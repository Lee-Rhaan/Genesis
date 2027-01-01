import { hasGift, scaleOfPerson } from './ascension'
import { clamp, dist, mix, type Point } from '../world/math'
import { remember, type Person, type Polity } from './age'
import type { State } from './model'
import type { Habitat } from './grid'
import { complete, costs, news, population, type Society } from './society'
import { catchFish } from './biosphere'
import { network, type streets } from './streets'
import { commit, initialMind, type Mind, note, observe, type Option } from './decisions'
export type { Mind } from './decisions'

type Network = ReturnType<typeof streets>
const districts = new WeakMap<Habitat, ReturnType<typeof network>>()
const patches = new WeakMap<Network, { path: Point[]; label: string; key: number }[]>()
const headings = [
  'East',
  'South-east',
  'South',
  'South-west',
  'West',
  'North-west',
  'North',
  'North-east',
]

// Agents know the lay of the ground around camp and reports of the coast.
// They do not see current food until a personal visit, even on a known route.
function localMap(g: Society, h: Habitat, net: Network) {
  let found = patches.get(net)
  if (!found) {
    found = []
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      for (const d of [11, 15, 8]) {
        const path = net.approach({ x: g.x + d * Math.cos(angle), z: g.z + d * Math.sin(angle) })
        if (path.length < 3 || path.length > 25) continue
        const key = h.key(path[path.length - 1])
        if (h.capacity[key] <= 0.05 || found.some((p) => p.key === key)) continue
        found.push({ path, label: headings[i] + ' grove', key })
        break
      }
    }
    patches.set(net, found)
  }
  return found
}

// A street node is a meeting place, not a single standing position. Give
// each member a consistent place at its ends, respecting buildings and slopes.
// The cached points are scoped to the immutable graph for this lot layout.
const positions = new WeakMap<Point, Point[]>()
function standing(p: Point, slot: number, g: Society, h: Habitat) {
  if (slot === 0) return p
  let places = positions.get(p)
  if (!places) {
    places = [p]
    for (const radius of [1.1, 1.65]) {
      for (let i = 0; i < 12 && places.length < 6; i++) {
        const angle = (i * 5 * Math.PI) / 6 + g.id
        const q = { x: p.x + radius * Math.sin(angle), z: p.z + radius * Math.cos(angle) }
        if (places.some((v) => dist(v, q) < 1.02) || g.plots.some((b) => dist(b, q) < 2.55)) continue
        if (h.map.habitable(q.x, q.z) && Math.abs(h.map.height(q.x, q.z) - h.map.height(p.x, p.z)) < 0.6)
          places.push(q)
      }
    }
    positions.set(p, places)
  }
  return places[slot % places.length]
}

export function readAgent(c: Person, tick: number) {
  const m = c.mind
  if (!m?.ops.length || c.died !== undefined) return
  const path = m.step === 0 && m.retreat ? m.retreat : m.path
  const op = m.ops[m.step]
  const returning = op === 'return'
  const moving = (op === 'travel' || returning) && path.length > 1
  const elapsed = clamp((tick - m.since) / m.lengths[m.step])
  const count = path.length - 1
  const part = op === 'collect' || op === 'work' ? 1 : moving ? (returning ? 1 - elapsed : elapsed) : 0
  const position = part * count,
    k = Math.min(Math.floor(position), Math.max(0, count - 1)),
    u = position - k
  const a = path[k],
    b = path[k + 1] ?? a
  const next = path[k + 2] ?? b,
    prev = path[k - 1] ?? a
  const dx = (b.x - prev.x) * (1 - u) + (next.x - a.x) * u,
    dz = (b.z - prev.z) * (1 - u) + (next.z - a.z) * u
  const yaw = count ? Math.atan2(dx, dz) + (returning ? Math.PI : 0) : c.id * 2.4
  const lane = (returning ? -0.43 : 0.43) * Math.min(1, position, count - position)
  const yaw0 = yaw - (returning ? Math.PI : 0)
  const x = mix(a.x, b.x, u) + Math.cos(yaw0) * lane,
    z = mix(a.z, b.z, u) - Math.sin(yaw0) * lane
  return {
    x,
    z,
    yaw,
    moving,
    working: !moving,
    carrying: (op === 'travel' && m.job === 'Build') || (returning && m.cargo > 0),
    activity: m.activity,
    job: op === 'prepare' || op === 'deliver' || (moving && m.cargo > 0) ? 'Supply' : m.job,
    blocked: m.blocked,
    destination: returning || op === 'deliver' || op === 'prepare' ? path[0] : m.destination,
  }
}

// Finish a failed outing from the actual point of failure. Retrace the
// visited segment before departing on the replacement plan.
function turnBack(c: Person, m: Mind, tick: number) {
  const op = m.ops[m.step]
  if (op !== 'travel' && op !== 'collect' && op !== 'work') return
  const here = readAgent(c, tick)
  if (!here || dist(here, m.path[0]) < 0.2) return
  const fraction = op === 'travel' ? clamp((tick - m.since) / m.lengths[m.step]) : 1
  const visited = m.path.slice(0, Math.ceil(fraction * (m.path.length - 1)))
  visited.push({ x: here.x, z: here.z })
  return visited
}

function atBase(c: Person, tick: number, here: Point) {
  const pos = readAgent(c, tick)
  return pos && dist(pos, here) < 2.5
}

function alternatives(
  s: State,
  h: Habitat,
  g: Society,
  p: Polity,
  c: Person,
  m: Mind,
  net: Network,
  avoid: string,
) {
  const list: Option[] = []
  const hub = net.hub ?? { x: g.x, z: g.z }
  const rest = (why: string): Option => ({
    job: 'Rest',
    key: 'rest',
    label: 'Camp',
    route: [hub],
    site: -1,
    need: 1,
    why,
  })
  if (m.energy < 0.18 + (c.life?.grief ?? 0) * 0.32) return [rest('Tired after consecutive shifts')]
  const food = g.stock.food / Math.max(1, population(g))
  const wet = g.water < 0.42 ? 'dry' : 'wet'
  const need = 0.54 + clamp(1.35 - food) * (0.95 + c.empathy * 0.35) + g.pressure * 0.2
  const store = Math.floor(g.stock.food) + ' food for ' + population(g) + ' people'
  function offer(o: Option) {
    if (
      scaleOfPerson(c) > 2 &&
      o.route.some((q) => g.plots.some((b) => b.kind !== 'Field' && dist(b, q) < 3.4))
    )
      return
    if (c.life) {
      o.need *=
        o.job === 'Teach'
          ? 1 + c.life.sociability * 0.35 + c.life.affection * 0.3
          : o.job === 'Build'
            ? 1 + c.life.ambition * 0.3 + c.life.hope * 0.2
            : 1 + c.life.loyalty * 0.13
      o.need /= 1 + c.life.fear * 0.08 * o.route.length
    }
    if (o.key !== avoid && o.route.length && o.route.length <= 96) {
      // Existing demand for the same resource reduces its marginal usefulness.
      const rivals = p.people.filter((v) => v !== c && v.mind?.key === o.key).length
      o.need /= 1 + rivals * 0.46
      list.push(o)
    }
  }
  if (net.hub) {
    for (const f of localMap(g, h, net)) {
      if (h.pass.has(f.key) && !h.obstacles.has(f.key))
        offer({
          job: 'Gather',
          label: f.label,
          key: wet + '-' + f.key,
          route: f.path,
          site: f.key,
          need,
          why: store,
        })
    }
    if (p.coast.length && p.adopted.includes('Fishing')) {
      const endpoint = p.coast.at(-1)!
      const route = net.approach(endpoint)
      if (route.length > 1 && dist(route.at(-1)!, endpoint) < 4.8)
        offer({
          job: 'Fish',
          label: 'Fishing shore',
          key: 'coast-' + wet,
          route,
          site: -1,
          need: need * (c.job === 'Navigator' ? 1.25 : 0.92),
          why: store + ' · surveyed fishing shore',
        })
    }
    const works = g.plots.findIndex((v) => !complete(v))
    if (works >= 0 && g.tasks[2]) {
      const site = g.plots[works]
      offer({
        job: 'Build',
        site: works,
        label: site.kind + ' site',
        key: 'build-' + site.kind,
        route: net.fromHub(works),
        need: (0.52 + Math.min(1, food) * 0.42) * (c.job === 'Builder' ? 1.7 : 1),
        why: site.kind + ' needs ' + Math.ceil(costs[site.kind][3] - site.work) + ' more work',
      })
    }
    if (g.tasks[3] && g.water > 0.06) {
      let fields = 0
      for (const [i, b] of g.plots.entries()) {
        if (b.kind !== 'Field' || !complete(b) || b.crop >= 13.95) continue
        offer({
          job: 'Farm',
          site: i,
          key: 'field-' + i + '-' + wet,
          label: 'Field ' + (i + 1),
          route: net.fromHub(i),
          need: need * (0.52 + g.water * 0.68) * (c.job === 'Farmer' ? 1.54 : 0.94),
          why:
            Math.round(g.water * 100) +
            '% water access · ' +
            Math.round((b.crop / 14) * 100) +
            '% grown',
        })
        if (++fields >= 4) break
      }
    }
    if (m.technique) {
      const pupil = p.people.find(
        (v) => v.id !== c.id && v.mind && !v.mind.technique && atBase(v, s.tick, hub),
      )
      if (pupil)
        offer({
          job: 'Teach',
          site: -1,
          key: 'lesson',
          label: 'Camp',
          learner: pupil.id,
          route: [hub],
          need: 1.08 + 0.6 * c.empathy,
          why: pupil.name + ' is at camp and has not learned selective picking',
        })
    }
  }
  if (!list.length) {
    m.blocked = true
    list.push(rest('No reachable workplace. Recheck routes after resting.'))
  }
  return list
}

function instruction(s: State, teacher: Person, pupil: Person, source: string) {
  const t = teacher.mind,
    m = pupil.mind
  if (!t?.technique || !m || m.technique) return false
  m.technique = true
  m.mentor = teacher.id
  t.lessons++
  const text = 'Learned selective picking from ' + teacher.name + ' · ' + source
  remember(pupil, text)
  note(m, s.tick, text)
  note(t, s.tick, 'Taught selective picking to ' + pupil.name)
  return true
}

// Only a new delivery counts as an opportunity to pass a technique along a link.
// A new resident records existing trade volumes before listening for new arrivals.
function exchange(s: State, g: Society, p: Polity) {
  const pupil = p.people.find((c) => c.mind && !c.mind.technique)
  if (!pupil?.mind) return
  const m = pupil.mind
  for (const link of s.civic.links) {
    if (link.a !== g.id && link.b !== g.id) continue
    const id = link.a === g.id ? link.b : link.a
    const contact = m.contacts.find((v) => v.id === id)
    if (!contact) {
      if (m.contacts.length >= 12) m.contacts.shift()
      m.contacts.push({ id, trades: link.trades })
      continue
    }
    if (contact.trades === link.trades) continue
    const fresh = link.trades > contact.trades
    contact.trades = link.trades
    if (
      !fresh ||
      link.trust < 0.34 ||
      s.age.pairs.some((v) => v.a === link.a && v.b === link.b && v.war)
    )
      continue
    const teacher = s.age.polities[id]?.people.find((c) => c.mind?.technique)
    const other = s.civic.societies.find((v) => v.id === id)
    if (teacher && other && instruction(s, teacher, pupil, other.name + ' trade route')) {
      if (!p.people.some((c) => c !== pupil && c.mind?.technique))
        news(
          s,
          g,
          'culture',
          'Selective picking arrived',
          teacher.name + ' shared training via ' + other.name + ' · ' + link.trades + ' deliveries',
          link.trades,
          other,
        )
      return
    }
  }
}

function deposit(s: State, g: Society, c: Person, m: Mind, learning: boolean) {
  if (!m.cargo) return
  g.stock.food += m.cargo
  g.produced += m.cargo
  m.delivered += m.cargo
  const reward = m.cargo / (m.job === 'Fish' ? 2 : 1.4)
  note(m, s.tick, m.location + ' · stored ' + m.cargo.toFixed(2) + ' food')
  observe(m, s.tick, reward)
  if (learning && m.job === 'Gather' && !m.technique && m.delivered >= 3.6 && reward > 0.72) {
    m.technique = true
    note(m, s.tick, 'Developed selective picking after ' + m.delivered.toFixed(1) + ' food delivered')
    remember(c, 'Learned selective picking through practice')
  }
  m.cargo = 0
}

function execute(s: State, h: Habitat, g: Society, p: Polity, c: Person, m: Mind, learning: boolean) {
  const op = m.ops[m.step]
  if (op === 'recover') m.energy = 1
  if (op === 'collect') {
    if (m.job === 'Fish') {
      const caught = catchFish(s, g.zone, 1)
      if (!caught) return 'No fish in the local shoals'
      p.fish += caught
      m.cargo = caught * 2
    } else {
      const k = h.key(m.destination)
      if (k !== m.site || !h.pass.has(k) || h.obstacles.has(k)) return 'Gathering ground inaccessible'
      const picked = Math.min(0.25, s.food[k])
      if (picked < 0.01) return 'Grove depleted'
      s.food[k] -= picked
      m.cargo = picked * (m.technique ? 5.6 : 5)
    }
  }
  if (op === 'work') {
    const b = g.plots[m.site]
    if (!b || dist(b, m.destination) > 6) return 'Site moved'
    if (m.job === 'Build') {
      // Leave the last fraction for construct(), which owns completion events.
      const value = Math.min(
        costs[b.kind][3] - b.work - 0.01,
        (1 + c.skill * 1.6) * (c.gift?.strength ?? 1) * (hasGift(c, 'Super strength') ? 3 : 1),
      )
      if (value <= 0) return 'Project already finished'
      b.work += value
      observe(m, s.tick, value / 2.6)
      note(m, s.tick, b.kind + ' · contributed ' + value.toFixed(1) + ' work')
    } else {
      if (b.kind !== 'Field' || !complete(b) || g.water <= 0.06) return 'Field unavailable'
      const extra = Math.min(13.99 - b.crop, g.water * (0.45 + 0.56 * c.skill))
      if (extra <= 0) return 'Crop ready for harvest'
      b.crop += extra
      observe(m, s.tick, extra)
      note(m, s.tick, 'Field tending · ' + extra.toFixed(2) + ' growth')
    }
    b.visits = Math.min(100, b.visits + 1)
  }
  if (op === 'lesson') {
    const pupil = p.people.find((v) => v.id === m.learner)
    if (!pupil || !atBase(pupil, s.tick, m.destination) || !instruction(s, c, pupil, 'at camp'))
      return 'Learner unavailable'
    observe(m, s.tick, 1)
  }
  if (op === 'deliver') deposit(s, g, c, m, learning)
  return ''
}

function interruption(h: Habitat, g: Society, m: Mind) {
  if (m.ops[m.step] === 'return' || m.ops[m.step] === 'deliver' || m.job === 'Rest') return ''
  if (m.job === 'Gather' && (!h.pass.has(m.site) || h.obstacles.has(m.site))) return 'Route blocked'
  if (m.job === 'Build' && (!g.plots[m.site] || complete(g.plots[m.site])))
    return 'Project already finished'
  if (m.lotCount !== g.plots.length) {
    for (const p of g.plots.slice(m.lotCount))
      if (m.path.some((q) => dist(q, p) < 2.65)) return 'New construction on route'
    m.lotCount = g.plots.length
  }
  return ''
}

export function think(s: State, h: Habitat, g: Society, years: number, learning = true) {
  const p = s.age.polities[g.id]
  if (!p || !g.adults || !p.people.length) return
  let info = districts.get(h)
  if (!info) {
    info = network(h.map, true)
    districts.set(h, info)
  }
  let net: Network | undefined
  for (const c of p.people) {
    c.mind ??= initialMind(g, c.id, s.seed, s.tick)
    const m = c.mind
    const ritual = s.age.realm.myth.scenes.find(
      (x) => x.until > s.tick && (x.actor === c.id || x.participant === c.id),
    )
    if (c.gift?.active?.landing && c.gift.body) {
      if (s.tick < c.gift.active.end) continue
      delete c.gift.body
      delete c.gift.origin
    }
    const reserved = c.gift?.body
      ? 'Journey'
      : (ritual?.kind ?? ((c.life?.holdUntil ?? 0) > s.tick ? c.life?.hold : undefined))
    if (reserved) {
      if (m.cargo) deposit(s, g, c, m, learning)
      delete m.retreat
      m.step = 0
      m.lengths = []
      m.ops = []
      m.steps = []
      m.path = [m.origin]
      c.goal = m.goal = m.activity = reserved
      continue
    }
    if (g.route.length || dist(g, m.origin) > 0.1) {
      if (m.path.length && m.ops.length) note(m, s.tick, 'Left workplace during migration')
      delete m.retreat
      m.ops = []
      m.steps = []
      m.step = 0
      m.lengths = []
      m.cargo = 0
      m.origin = { x: g.x, z: g.z }
      m.path = [m.origin]
      m.activity = 'Moving with community'
      c.goal = m.goal = 'Find a new home'
      if (g.route.length) continue
    }

    let failed = m.ops.length ? interruption(h, g, m) : ''
    // Only one representative assignment per epoch. Detailed execution accounts
    // for every 60-tick civic interval and never runs in the renderer.
    while (!failed && m.step < m.ops.length && s.tick - m.since >= m.lengths[m.step]) {
      failed = execute(s, h, g, p, c, m, learning)
      if (failed) break
      m.since += m.lengths[m.step]
      m.step++
    }
    if (!failed && m.step < m.ops.length) {
      c.goal = m.goal
      m.activity = m.steps[m.step]
      continue
    }
    const retreat = failed ? turnBack(c, m, s.tick) : undefined
    if (failed) {
      m.replans++
      note(m, s.tick, failed + ' · ' + m.location)
      observe(m, s.tick, 0)
    }
    if (m.ops.length && m.job !== 'Rest')
      m.energy = clamp(m.energy - (0.125 + 0.008 * m.path.length) / (c.gift?.endurance ?? 1))
    m.blocked = false
    net ??= info(g)
    const options = alternatives(s, h, g, p, c, m, net, failed ? m.key : '')
    commit(m, c, options, s.tick, learning)
    const slot = p.people.indexOf(c)
    if (slot > 0) {
      m.path = m.path.slice()
      m.path[0] = standing(m.path[0], slot, g, h)
      const end = m.path.length - 1
      if (end > 0) m.path[end] = standing(m.path[end], slot, g, h)
    }
    if (retreat) {
      m.retreat = retreat
      m.ops.unshift('return')
      m.activity = 'Return to camp to change plans'
      m.steps.unshift(m.activity)
      m.lengths.unshift(60 * Math.ceil((retreat.length - 1) / 4))
    }
    if (failed) m.reason = failed + '. ' + m.reason
    m.lotCount = g.plots.length
    // Stagger the departure of colleagues who chose the same route.
    if (!m.attempts && m.ops[0] === 'travel') m.lengths[0] += 60 * (c.id % 2)
  }
  if (learning && (years > 1 / 360 || s.tick % 300 === 0)) exchange(s, g, p)
}

export function validMind(m: Mind): boolean {
  const finite = (x: number, max = 1e14) => Number.isFinite(x) && x >= 0 && x <= max
  const nat = (x: number, max?: number) => Number.isSafeInteger(x) && finite(x, max)
  const point = (p: Point) => !!p && finite(Math.abs(p.x), 360) && finite(Math.abs(p.z), 360)
  const text = (v: string) => typeof v === 'string' && v.length <= 250 && !/[<>]/.test(v)
  const list = <T>(xs: T[], n: number, ok: (x: T) => boolean) =>
    Array.isArray(xs) && xs.length <= n && xs.every(ok)
  return (
    !!m &&
    ['Build', 'Teach', 'Gather', 'Fish', 'Farm', 'Rest'].includes(m.job) &&
    [m.goal, m.strategy, m.reason, m.key, m.location, m.activity, m.alternative].every(text) &&
    [m.expected, m.lastReward, m.energy].every((v) => finite(v, 1)) &&
    [m.step, m.mentor, m.since, m.learner, m.attempts, m.replans, m.lotCount, m.lessons].every((v) =>
      nat(v),
    ) &&
    nat(m.seed, 4294967295) &&
    Number.isInteger(m.site) &&
    m.site >= -1 &&
    m.site < 32400 &&
    finite(m.cargo, 2) &&
    finite(m.delivered) &&
    typeof m.technique === 'boolean' &&
    typeof m.blocked === 'boolean' &&
    point(m.destination) &&
    point(m.origin) &&
    list(m.path, 96, point) &&
    m.path.length > 0 &&
    (m.retreat === undefined ||
      (list(m.retreat, 96, point) && m.retreat.length > 1 && m.ops?.[0] === 'return')) &&
    list(m.ops, 6, (v) =>
      ['travel', 'collect', 'deliver', 'return', 'work', 'prepare', 'recover', 'lesson'].includes(v),
    ) &&
    list(m.steps, 6, text) &&
    list(m.lengths, 6, (v) => nat(v, 2400) && v > 0) &&
    m.ops.length === m.lengths.length &&
    m.ops.length === m.steps.length &&
    m.step < Math.max(1, m.ops.length) &&
    list(
      m.beliefs,
      14,
      (v) =>
        !!v &&
        text(v.key) &&
        text(v.label) &&
        nat(v.seen) &&
        finite(v.estimate, 1) &&
        nat(v.visits, 10000) &&
        nat(v.failures, 8),
    ) &&
    list(m.memories, 5, (v) => !!v && nat(v.tick) && text(v.text)) &&
    list(m.contacts, 12, (v) => !!v && nat(v.id) && nat(v.trades))
  )
}
