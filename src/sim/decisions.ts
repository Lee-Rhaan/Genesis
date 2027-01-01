import { hasGift } from './ascension'
// The learned value is an expected fraction of a productive trip. Each
// estimate belongs to one person, one destination and one moisture regime.
import { clamp, type Point, Random } from '../world/math'
import type { Person } from './age'
export type Job = 'Gather' | 'Fish' | 'Build' | 'Farm' | 'Teach' | 'Rest'
export type Op = 'travel' | 'collect' | 'deliver' | 'return' | 'work' | 'prepare' | 'recover' | 'lesson'
export interface Belief {
  key: string
  label: string
  estimate: number
  visits: number
  failures: number
  seen: number
}

export interface Mind {
  job: Job
  goal: string
  strategy: string
  reason: string
  alternative: string
  location: string
  activity: string
  steps: string[]
  step: number
  destination: Point
  expected: number
  lastReward: number
  mentor: number
  memories: { tick: number; text: string }[]
  beliefs: Belief[]
  delivered: number
  replans: number
  // Physical plan, including the unconsumed yield of an outward journey.
  origin: Point
  path: Point[]
  retreat?: Point[]
  ops: Op[]
  lengths: number[]
  since: number
  key: string
  site: number
  cargo: number
  blocked: boolean
  attempts: number
  technique: boolean
  lessons: number
  contacts: { id: number; trades: number }[]
  // Only cached for active trips. A packed path is unrelated to a camera.
  lotCount: number
  learner: number
  seed: number
  energy: number
}

export function initialMind(origin: Point, id: number, seed: number, tick: number): Mind {
  const q = { x: origin.x, z: origin.z }
  return {
    job: 'Rest',
    goal: 'Assess the settlement',
    strategy: 'Survey',
    reason: 'Arrived in the district',
    alternative: '',
    location: 'Camp',
    activity: 'Surveying',
    steps: [],
    step: 0,
    destination: q,
    expected: 0,
    lastReward: 0,
    mentor: 0,
    memories: [],
    beliefs: [],
    delivered: 0,
    replans: 0,
    origin: q,
    path: [q],
    ops: [],
    lengths: [],
    since: tick,
    key: '',
    site: -1,
    cargo: 0,
    blocked: false,
    attempts: 0,
    technique: false,
    lessons: 0,
    contacts: [],
    lotCount: 0,
    learner: 0,
    seed: (seed ^ Math.imul(id, 0x9e3779b9)) >>> 0,
    energy: 1,
  }
}

export function note(m: Mind, tick: number, text: string) {
  if (m.memories[0]?.text === text) return
  m.memories.unshift({ tick, text })
  if (m.memories.length > 5) m.memories.pop()
}
export function observe(m: Mind, tick: number, reward: number) {
  m.lastReward = clamp(reward)
  m.attempts++
  let b = m.beliefs.find((v) => v.key === m.key)
  if (!b) {
    b = { key: m.key, label: m.location, estimate: 0, visits: 0, failures: 0, seen: tick }
    m.beliefs.push(b)
    if (m.beliefs.length > 14) {
      const oldest = m.beliefs.reduce((p, q) => (q.seen < p.seen ? q : p))
      m.beliefs.splice(m.beliefs.indexOf(oldest), 1)
    }
  }
  // Update from outcomes even when a previously successful site fails.
  b.estimate += (m.lastReward - b.estimate) * (b.visits ? 0.58 : 1)
  b.visits = Math.min(10000, b.visits + 1)
  b.failures = reward < 0.15 ? Math.min(8, b.failures + 1) : 0
  b.seen = tick
}

export interface Option {
  job: Job
  key: string
  label: string
  route: Point[]
  need: number
  why: string
  site: number
  learner?: number
}

// A bounded shortest-plan search over symbolic prerequisites. Toolkits are
// assemblies of materials already paid for by the project's construction budget.
const hub = 1,
  at = 2,
  load = 4,
  tools = 8,
  effect = 16
const actions: { id: Op; jobs: Job[]; require: number; remove: number; add: number; time: number }[] = [
  { id: 'prepare', jobs: ['Build'], require: hub, remove: 0, add: tools, time: 60 },
  {
    id: 'travel',
    jobs: ['Gather', 'Fish', 'Build', 'Farm'],
    require: hub,
    remove: hub,
    add: at,
    time: 0,
  },
  { id: 'collect', jobs: ['Gather', 'Fish'], require: at, remove: 0, add: load, time: 60 },
  { id: 'work', jobs: ['Build'], require: at | tools, remove: tools, add: effect, time: 60 },
  { id: 'work', jobs: ['Farm'], require: at, remove: 0, add: effect, time: 60 },
  {
    id: 'return',
    jobs: ['Gather', 'Fish', 'Build', 'Farm'],
    require: at,
    remove: at,
    add: hub,
    time: 0,
  },
  { id: 'deliver', jobs: ['Gather', 'Fish'], require: hub | load, remove: load, add: effect, time: 60 },
  { id: 'lesson', jobs: ['Teach'], require: hub, remove: 0, add: effect, time: 60 },
  { id: 'recover', jobs: ['Rest'], require: hub, remove: 0, add: effect, time: 120 },
]
const plans = new Map<Job, typeof actions>()
export function compose(job: Job) {
  const cached = plans.get(job)
  if (cached) return cached
  const pending = [{ state: hub, plan: [] as typeof actions }],
    explored = new Set([hub])
  for (let i = 0; i < pending.length && i < 32; i++) {
    const { state, plan } = pending[i]
    if ((state & (hub | effect)) === (hub | effect)) {
      plans.set(job, plan)
      return plan
    }
    for (const op of actions) {
      if (!op.jobs.includes(job) || (state & op.require) !== op.require) continue
      const next = (state & ~op.remove) | op.add
      if (explored.has(next)) continue
      explored.add(next)
      pending.push({ state: next, plan: [...plan, op] })
    }
  }
  throw Error('No valid plan for ' + job)
}

const titles: Record<Job, string> = {
  Gather: 'Gather wild food',
  Fish: 'Catch coastal fish',
  Build: 'Assemble materials',
  Farm: 'Cultivate crops',
  Teach: 'Share picking technique',
  Rest: 'Recover energy',
}
const goals: Record<Job, string> = {
  Gather: 'Feed the community',
  Fish: 'Feed the community',
  Build: 'Finish construction',
  Farm: 'Secure the harvest',
  Teach: 'Train another gatherer',
  Rest: 'Rest at camp',
}
export function rank(m: Mind, c: Person, tick: number, options: Option[], learning: boolean) {
  const r = new Random(m.seed)
  const ranked = options
    .map((o) => {
      const b = learning ? m.beliefs.find((v) => v.key === o.key) : undefined
      const fresh = b
        ? Math.exp(
            -Math.max(0, tick - b.seen) /
              (6400 * (c.gift?.memory ?? 1) * (hasGift(c, 'Exceptional memory') ? 8 : 1)),
          )
        : 0
      const prior = o.job === 'Gather' ? 0.44 : 0.64
      const estimate = prior + ((b?.estimate ?? prior) - prior) * fresh
      const visits = (b?.visits ?? 0) * fresh
      const exploration =
        (0.25 + 0.16 * c.vision + (hasGift(c, 'Enhanced intelligence') ? 0.25 : 0)) /
        Math.sqrt(1 + visits)
      const avoidance = b?.failures ? Math.max(0, 1 - (tick - b.seen) / 900) * 0.34 : 0
      const distance = o.route.length - 1
      const score =
        o.need * (0.28 + estimate + exploration - avoidance) -
        distance * 0.012 * (1.4 - c.courage * 0.5) +
        r.next() * 0.085
      return { o, b, score, estimate }
    })
    .sort((x, y) => y.score - x.score)
  // Deliberate probes make it possible to rediscover a replenished patch.
  const probe = ranked.length > 1 && r.next() < 0.04 + c.vision * 0.09
  const pick = probe ? 1 + Math.floor((ranked.length - 1) * r.next()) : 0
  m.seed = r.state
  return { choice: ranked[pick], other: ranked[pick === 0 ? 1 : 0], probe }
}

export function commit(m: Mind, c: Person, options: Option[], tick: number, learning: boolean) {
  const { choice, other, probe } = rank(m, c, tick, options, learning)
  const { o, estimate, b } = choice
  const trip = compose(o.job)
  const last = o.route.at(-1)!
  const travelTime = Math.max(
    60,
    Math.min(
      2400,
      Math.ceil(
        ((o.route.length - 1) * 1.86) /
          (1.26 + c.courage * 0.46) /
          ((c.gift?.speed ?? 1) * (hasGift(c, 'Super speed') ? 3 : 1)) /
          6,
      ) * 60,
    ),
  )
  const action: Record<Op, string> = {
    travel: 'Walk to ' + o.label,
    collect: o.job === 'Fish' ? 'Land the catch' : 'Gather food',
    return: 'Return to stores',
    deliver: 'Store food',
    work: o.job === 'Build' ? 'Build at site' : 'Tend crops',
    prepare: 'Collect supplies',
    lesson: 'Demonstrate selective picking',
    recover: 'Rest at camp',
  }
  m.strategy = titles[o.job]
  m.goal = goals[o.job]
  m.job = o.job
  m.since = tick
  m.site = o.site
  m.learner = o.learner ?? 0
  m.key = o.key
  m.steps = trip.map((v) => action[v.id])
  m.ops = trip.map((v) => v.id)
  m.lengths = trip.map((v) => v.time || travelTime)
  delete m.retreat
  m.path = o.route
  m.step = 0
  m.location = o.label
  m.destination = last
  m.activity = m.steps[0]
  m.expected = estimate
  m.reason =
    (probe ? 'Testing an alternative. ' : '') +
    o.why +
    (b ? ' · ' + Math.round(estimate * 100) + '% expected yield from ' + b.visits + ' visits' : '')
  m.alternative = other
    ? other.o.label +
      ' · ' +
      (probe
        ? 'higher score, testing another site'
        : other.o.route.length > o.route.length
          ? 'longer trip'
          : other.estimate < estimate
            ? 'lower expected return'
            : other.o.need < o.need
              ? 'lower priority'
              : 'lower combined score')
    : ''
  c.goal = m.goal
}
