import { angle, clamp, dist, type Point, type Random } from '../world/math'
import type { Habitat } from './grid'
import { active, type Animal, type State, rules } from './model'

// A Ridgehorn can remember one productive feeding site from the last day.
// It learns by grazing or by watching a nearby herd mate feed. Reports cannot
// propagate without a sighting, and walking back reveals any depletion.
const horizon = rules.day / rules.dt
export function validForage(f: NonNullable<Animal['forage']>, capacity: number, tick: number) {
  return (
    !!f &&
    Number.isSafeInteger(f.cell) &&
    f.cell >= 0 &&
    f.cell < capacity &&
    Number.isSafeInteger(f.seen) &&
    f.seen >= 0 &&
    f.seen <= tick &&
    Number.isFinite(f.expected) &&
    f.expected >= 0 &&
    f.expected <= 1 &&
    Number.isSafeInteger(f.source) &&
    f.source > 0
  )
}

function value(a: Animal, s: State) {
  const f = a.forage
  return f ? f.expected * clamp(1 - (s.tick - f.seen) / horizon) : 0
}

function notice(a: Animal, s: State, h: Habitat, key: number, source: number) {
  if (!h.pass.has(key) || h.obstacles.has(key) || h.urban.has(key)) return
  const amount = s.food[key]
  if (amount < 0.04) {
    if (a.forage?.cell === key) delete a.forage
    return
  }
  // One additional eater at another animal's patch and uncertainty about
  // their success make social information less reliable than direct feeding.
  const observed = source === a.id ? amount : amount * (0.46 + 0.31 * a.genes.social)
  const old = a.forage
  if (old?.cell === key) {
    old.expected = old.expected * 0.32 + observed * 0.68
    old.seen = s.tick
    old.source = source
  } else if (observed > value(a, s)) a.forage = { cell: key, source, seen: s.tick, expected: observed }
}

export function decide(a: Animal, s: State, h: Habitat, r: Random) {
  const g = a.genes,
    pred = a.kind === 'Duskfang',
    key = h.key(a)
  if (a.forage && (value(a, s) <= 0 || (a.forage.cell === key && s.food[key] < 0.04))) delete a.forage
  if (!pred && a.action === 'Graze') notice(a, s, h, key, a.id)
  let danger: Animal | undefined, prey: Animal | undefined, mate: Animal | undefined
  let allies = 0,
    x = 0,
    z = 0
  h.near(a, (pred ? 29 : 18) * g.senses, (b, d) => {
    if (a.kind === b.kind) {
      if (
        !pred &&
        b.action === 'Graze' &&
        d < 11 * g.senses &&
        h.key(b) !== key &&
        h.walk((a.x + b.x) / 2, (a.z + b.z) / 2)
      )
        notice(a, s, h, h.key(b), b.id)
      if (d < 14) {
        x += b.x + Math.sin(b.heading) * 3
        z += b.z + Math.cos(b.heading) * 3
        allies++
      }
      if (
        b.female !== a.female &&
        active(b) &&
        (!mate || dist(a, mate) > d) &&
        !b.parents.includes(a.id) &&
        !a.parents.includes(b.id)
      )
        mate = b
    } else if (pred) {
      if (!prey || dist(a, prey) > d) prey = b
    } else if (b.action === 'Pursue' || d < (b.action === 'Stalk' ? 6 : 11) * g.fear) {
      if (!danger || dist(a, danger) > d) danger = b
    }
  })
  const go = (action: Animal['action'], p: Point, id = 0) => {
    if (a.action !== action) {
      a.path = []
      a.stuck = 0
    }
    a.action = action
    a.target = { x: p.x, z: p.z }
    a.other = id
  }
  // Avoid a busy centre before contact. Ignore this preference for acute thirst or pursuit.
  if (!danger && a.thirst < 0.8 && a.hunger < 0.86)
    for (const town of s.civic.societies) {
      if (!town.adults || town.plots.length < 2) continue
      const limit = Math.min(38, 7 + Math.sqrt(town.plots.length) * 3)
      const d = dist(town, a)
      if (d >= limit) continue
      const yaw = d < 0.1 ? a.id : Math.atan2(a.x - town.x, a.z - town.z)
      a.path = []
      return go('Explore', {
        x: town.x + Math.sin(yaw) * (limit + 4),
        z: town.z + Math.cos(yaw) * (limit + 4),
      })
    }
  if (h.drink(a)) a.memory = key
  if (danger) {
    a.fear = 1
    return go('Flee', { x: a.x + (a.x - danger.x) * 2, z: a.z + (a.z - danger.z) * 2 }, danger.id)
  }
  if (a.cool > 0) return go(pred && a.action === 'Feed' ? 'Feed' : 'Recover', a)
  if (a.chase > 12 || a.energy < 0.09) {
    a.cool = 6
    a.chase = 0
    return go('Recover', a)
  }
  if (a.thirst > 0.49 || (a.action === 'Drink' && a.thirst > 0.03) || (a.thirst > 0.28 && h.drink(a))) {
    if (h.drink(a)) return go('Drink', a)
    const bank = h.shoreline(a)
    if (bank) return go('Seek water', bank)
    let i = key
    if (h.route[i] === -1) i = h.dirs.map((d) => key + d).find((k) => h.route[k] >= 0) ?? key
    if (h.route[i] >= 0) {
      const next = h.center(h.route[i])
      return go(
        'Seek water',
        a.memory >= 0 && dist(h.center(a.memory), a) < 10 ? h.center(a.memory) : next,
      )
    }
  }
  if (pred && prey && a.hunger > 0.51 / g.aggression && a.energy > 0.19) {
    return go(dist(prey, a) > 8 && a.action !== 'Pursue' ? 'Stalk' : 'Pursue', prey, prey.id)
  }
  a.chase = 0
  if (a.energy < 0.24 || (a.action === 'Rest' && a.energy < 0.83)) return go('Rest', a)
  if (!pred && (a.hunger > 0.39 || (a.action === 'Graze' && a.hunger > 0.06))) {
    if (s.food[key] > 0.03) return go('Graze', a)
    let best = key
    for (let j = 0; j < 16; j++) {
      const candidate = key + Math.round(r.range(-3, 3)) + h.n * Math.round(r.range(-3, 3))
      if (s.food[candidate] > s.food[best]) best = candidate
    }
    // Keep the same random search budget even with a remembered alternative.
    // Do not query remote food here. An outdated belief can still cost a trip.
    const patch = a.forage
    if (patch && patch.cell !== key && !h.obstacles.has(patch.cell) && !h.urban.has(patch.cell)) {
      const travel = dist(a, h.center(patch.cell))
      if (travel < 24 * g.senses && value(a, s) > s.food[best] + 0.009 * travel) best = patch.cell
    }
    if (best !== key) {
      if (a.path.length && h.key(a.target) !== best) a.path = []
      return go('Seek food', h.center(best))
    }
  }
  if (
    s.config.planet &&
    a.hunger < 0.28 &&
    a.thirst < 0.4 &&
    a.energy > 0.48 &&
    (a.action === 'Rest' ? a.energy < 0.98 : r.next() < 0.09)
  )
    return go('Rest', a)
  if (mate && active(a) && (pred || allies < 32) && (!pred || allies < 4))
    return go('Court', mate, mate.id)
  if (
    allies &&
    (!pred || a.hunger < 0.35) &&
    Math.hypot(a.x - x / allies, a.z - z / allies) > 5 / g.social
  )
    return go('Herd', { x: x / allies, z: z / allies })
  if (a.action !== 'Explore' || dist(a, a.target) < 1 || r.next() < 0.08) {
    const turn = a.heading + r.range(-1.75, 1.75)
    go('Explore', { x: a.x + Math.sin(turn) * 10, z: a.z + Math.cos(turn) * 10 })
  }
}
export function move(a: Animal, h: Habitat, r: Random) {
  const p = a.path.length ? h.center(a.path.at(-1)!) : a.target
  const dx = p.x - a.x,
    dz = p.z - a.z,
    d = Math.hypot(dx, dz)
  if (a.path.length && d < 1) a.path.pop()
  const sprint = a.action === 'Flee' || a.action === 'Pursue'
  let velocity = 0
  if (!['Graze', 'Drink', 'Rest', 'Feed', 'Recover'].includes(a.action) && d > 0.32) {
    let x = dx / d,
      z = dz / d
    h.near(a, 1.65, (b, sep) => {
      if (b.id === a.other || a.action === 'Seek water') return
      x += (a.x - b.x) * (1.65 - sep)
      z += (a.z - b.z) * (1.65 - sep)
    })
    const turn = angle(Math.atan2(x, z) - a.heading)
    a.heading += clamp(turn, -0.49, 0.49)
    velocity =
      (sprint
        ? a.action === 'Flee'
          ? 5.6
          : 6.45
        : a.action === 'Stalk'
          ? 1.85
          : a.action === 'Explore'
            ? 1.04
            : a.action === 'Herd'
              ? 1.22
              : 2.15) *
      a.genes.speed *
      Math.max(0, Math.cos(turn * 0.65))
  }
  a.speed += clamp(velocity - a.speed, -0.94, 0.72)
  if (a.speed < 0.01) return
  for (const offset of [0, 0.46, -0.46, 0.92, -0.92]) {
    const t = a.heading + offset,
      x = a.x + Math.sin(t) * a.speed * rules.dt,
      z = a.z + Math.cos(t) * a.speed * rules.dt
    if (
      (!h.urban.size || h.wildlifeStep(a, { x, z })) &&
      h.walk(x, z) &&
      (!h.shoreline(a) || h.shoreline({ x, z }))
    ) {
      a.x = x
      a.z = z
      a.heading = t
      a.stuck = Math.max(0, a.stuck - 1)
      return
    }
  }
  a.speed = 0
  a.stuck++
  if (a.stuck % 4 === 0) {
    a.path = h.path(a, a.action === 'Seek water' && a.memory >= 0 ? h.center(a.memory) : a.target)
    if (!a.path.length || a.stuck > 20) {
      if (a.action === 'Seek food' && a.forage?.cell === h.key(a.target)) delete a.forage
      a.heading += r.range(1, 4)
      a.stuck = 0
      a.action = 'Explore'
      a.memory = -1
      a.target = { x: a.x + Math.sin(a.heading) * 7, z: a.z + Math.cos(a.heading) * 7 }
    }
  }
}
