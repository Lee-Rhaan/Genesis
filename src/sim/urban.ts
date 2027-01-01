import type { Island } from '../world/island'
import { dist, type Point } from '../world/math'
import { developed } from './age'
import type { State } from './model'
import { complete, costs, has, type Plot, population, type Society, type Structure } from './society'

export const families = [
  'Shelter',
  'Thatch',
  'Farmstead',
  'Courtyard',
  'Timber frame',
  'Civic masonry',
  'Brick terrace',
  'Electric block',
  'Skyline',
]
export const stages = [
  'Survey',
  'Supplies',
  'Foundation',
  'Frame',
  'Walls',
  'Roof',
  'Fitting out',
  'Occupied',
]
export const homes = (b: Plot) => b.kind === 'Hut' || b.kind === 'House'
export function district(k: Structure) {
  if (k === 'Field' || k === 'Granary') return 'Agricultural'
  if (['Forge', 'Mill', 'Factory', 'Dynamo', 'Workshop'].includes(k)) return 'Industrial'
  if (['Airfield', 'Station', 'Launchpad'].includes(k)) return 'Transport'
  if (['Temple', 'Library', 'School', 'Hall', 'Observatory'].includes(k)) return 'Civic'
  return k === 'Market' ? 'Exchange' : k === 'Hut' || k === 'House' ? 'Housing' : 'Commons'
}
export function electrified(s: State, g: Society) {
  const p = s.age.polities[g.id]
  return (
    !!p &&
    !!population(g) &&
    p.power >= 4000 &&
    p.adopted.includes('Electricity') &&
    has(g, 'Dynamo') &&
    (has(g, 'Factory') || has(g, 'Mill'))
  )
}
export function capability(s: State, g: Society) {
  const learned = (k: string) => developed(s, g, k)
  if (electrified(s, g)) return learned('Computing') && has(g, 'Library') && population(g) >= 120 ? 8 : 7
  if (learned('Steam') && has(g, 'Factory')) return 6
  if (learned('Education') && has(g, 'School') && has(g, 'Hall')) return 5
  if (has(g, 'Workshop') && learned('Smelting') && has(g, 'Forge')) return 4
  if (g.crafts.includes('Masonry') && has(g, 'Hall')) return 3
  if (g.crafts.includes('Agriculture') && has(g, 'Field')) return 2
  return has(g, 'Camp') ? 1 : 0
}
export const phase = (b: Plot) =>
  complete(b) ? 7 : Math.min(6, Math.floor((7 * b.work) / costs[b.kind][3]))
export function style(s: State, g: Society, b: Plot) {
  return b.design ?? capability(s, g)
}
export function renewal(s: State, g: Society, builders: number) {
  const level = capability(s, g),
    n = population(g),
    stock = g.stock
  if (
    level < 2 ||
    !builders ||
    g.pressure > 0.6 ||
    g.water < 0.18 ||
    stock.food < Math.min(n * 0.12, 16)
  )
    return
  // Start with the oldest low-density housing. Re-use the lot and keep its recorded origin.
  const candidate = g.plots
    .filter((b) => homes(b) && complete(b) && (b.design ?? level) < level)
    .sort((a, b) => (a.design ?? 0) - (b.design ?? 0) || dist(g, a) - dist(g, b))[0]
  if (!candidate) return
  const gain = level - (candidate.design ?? 0)
  const crowded = n > g.plots.filter(homes).length * 9
  if (!crowded && gain < 2 && level < 6 && s.age.polities[g.id].treasury < 20) return
  const wood = 5 + level,
    stone = 3 + level * 3,
    fibre = 5
  if (stock.wood < wood || stock.stone < stone || stock.fibre < fibre) return
  stock.wood -= wood
  stock.stone -= stone
  stock.fibre -= fibre
  candidate.previous = candidate.design
  candidate.design = level
  candidate.renewals = (candidate.renewals ?? 0) + 1
  candidate.started = s.tick
  candidate.invested = (candidate.invested ?? 0) + wood + stone + fibre
  candidate.work = 0
  return candidate
}
// Survey the serviceable valley once. The landform is fixed within an Island.
// Occupancy, neighbouring streets and demand still change on every decision.
type Site = Point & { i: number; j: number; radius: number; quality: number; slope: number }
// Retain terrain and the measured occupied positions, never society/state
// pointers. A move, new plot, ruin or incoming community invalidates vacancies.
interface Survey extends Point {
  sites: Site[]
  occupied?: Float64Array
  available?: Site[]
}
const surveys = new WeakMap<Island, Map<number, Survey>>()
function survey(g: Society, map: Island, ok: (p: Point) => boolean, extension: boolean) {
  let all = surveys.get(map)
  if (!all) {
    all = new Map()
    surveys.set(map, all)
  }
  const key = g.id * 2 + Number(extension)
  const cached = all.get(key)
  if (cached && g.x === cached.x && g.z === cached.z) return cached
  const a = (g.id * 2.4 + g.zone * 0.37) % Math.PI,
    c = Math.cos(a),
    d = Math.sin(a)
  const sites: Site[] = []
  const height = map.height(g.x, g.z)
  // Secondary streets are offset by two curb cells. Use the same terrain
  // tolerances and reachability flood as the original district.
  const step = extension ? 0.5 : 1
  for (let i = -16; i <= 16; i += step)
    for (let j = -16; j <= 16; j += step) {
      if (extension && Number.isInteger(i) && Number.isInteger(j)) continue
      const radius = Math.hypot(i, j)
      if (!radius || radius > 16) continue
      const x = g.x + 7.45 * (i * c - j * d),
        z = g.z + 7.45 * (i * d + j * c)
      if (!ok({ x, z })) continue
      sites.push({
        x,
        z,
        i,
        j,
        radius,
        quality: map.fertility(x, z),
        slope: map.slope(x, z) * 4 + Math.abs(map.height(x, z) - height) * 0.17,
      })
    }
  if (all.size >= 96) all.clear()
  const result = { x: g.x, z: g.z, sites }
  all.set(key, result)
  return result
}

function freeLots(plan: Survey, taken: Point[]) {
  const old = plan.occupied
  if (
    plan.available &&
    old &&
    old.length === taken.length * 2 &&
    taken.every((p, j) => p.x === old[j * 2] && p.z === old[j * 2 + 1])
  )
    return plan.available
  const mask = new Float64Array(taken.length * 2)
  const inside: Point[] = []
  for (let j = 0; j < taken.length; j++) {
    const p = taken[j]
    mask[j * 2] = p.x
    mask[j * 2 + 1] = p.z
    // Radius 16, pitch 7.45 and exclusion distance sqrt(43).
    if (Math.abs(p.x - plan.x) <= 126 && Math.abs(p.z - plan.z) <= 126) inside.push(p)
  }
  plan.occupied = mask
  plan.available = plan.sites.filter(
    ({ x, z }) => !inside.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 43),
  )
  return plan.available
}

function roadEnd(g: Society, p: Site, map: Island) {
  // Require a short passable connection to an occupied lot. Check the median
  // between both door aprons, including slope and other building footprints.
  for (const b of g.plots) {
    const dx = p.x - b.x,
      dz = p.z - b.z
    if (dx * dx + dz * dz > 13 * 13 || !complete(b)) continue
    let valid = true
    for (const t of [0.4, 0.5, 0.6]) {
      const x = b.x + t * dx,
        z = b.z + t * dz
      if (
        !map.habitable(x, z) ||
        map.slope(x, z) > 0.31 ||
        g.plots.some((other) => other !== b && (other.x - x) ** 2 + (other.z - z) ** 2 < 7.03)
      ) {
        valid = false
        break
      }
    }
    if (valid) return true
  }
  return false
}

export function lot(
  g: Society,
  k: Structure,
  map: Island,
  taken: Point[],
  ok: (v: Point) => boolean,
  extension = false,
) {
  if (k === 'Camp') return ok(g) && !taken.some((b) => dist(b, g) < 5.6) ? { x: g.x, z: g.z } : undefined
  const type = district(k)
  const sector = type === 'Agricultural' ? -1 : type === 'Industrial' || type === 'Transport' ? 1 : 0
  let best: Point | undefined,
    score = Infinity
  for (const site of freeLots(survey(g, map, ok, extension), taken)) {
    const { x, z, i, j, radius, quality, slope } = site
    if (k === 'Field' && quality < 0.36) continue
    const cost = sector
      ? Math.abs(i - sector * (type === 'Transport' ? 4 : 3)) + Math.abs(j) * 0.58 + radius * 0.3
      : radius + (i > 0 && type === 'Housing' ? 1 : 0)
    if (cost + slope > score) continue
    const near = g.plots.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 121)
    const rank = cost + slope + (near ? 0 : 2) + (k === 'Field' ? 1 - quality : 0)
    if (rank < score && (!extension || roadEnd(g, site, map))) {
      score = rank
      best = { x, z }
    }
  }
  return best
}
