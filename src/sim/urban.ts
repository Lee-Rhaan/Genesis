import { complete, costs, has, population, type Plot, type Society, type Structure } from './society'
import type { State } from './model'
import { developed } from './age'
import { dist, type Point } from '../world/math'
import type { Island } from '../world/island'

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
// Fit streets to the local valley on a rotated grid. Keep a clear service lane between lots.
export function lot(g: Society, k: Structure, map: Island, taken: Point[], ok: (v: Point) => boolean) {
  if (k === 'Camp') return ok(g) && !taken.some((b) => dist(b, g) < 5.6) ? { x: g.x, z: g.z } : undefined
  const a = (g.id * 2.4 + g.zone * 0.37) % Math.PI,
    c = Math.cos(a),
    d = Math.sin(a)
  const type = district(k)
  const sector = type === 'Agricultural' ? -1 : type === 'Industrial' || type === 'Transport' ? 1 : 0
  let best: Point | undefined,
    score = Infinity
  const span = Math.min(12, 7 + Math.floor(g.plots.length / 7))
  for (let i = -span; i <= span; i++)
    for (let j = -span; j <= span; j++) {
      if (!i && !j) continue
      const x = g.x + 7.45 * (i * c - j * d),
        z = g.z + 7.45 * (i * d + j * c)
      const radius = Math.hypot(i, j)
      const cost = sector
        ? Math.abs(i - sector * (type === 'Transport' ? 4 : 3)) + Math.abs(j) * 0.58 + radius * 0.3
        : radius + (i > 0 && type === 'Housing' ? 1 : 0)
      if (
        radius > span ||
        cost > score ||
        taken.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 43) ||
        !ok({ x, z })
      )
        continue
      const quality = map.fertility(x, z)
      if (k === 'Field' && quality < 0.36) continue
      const near = g.plots.some((p) => Math.hypot(x - p.x, z - p.z) < 11)
      const rank =
        cost +
        map.slope(x, z) * 4 +
        Math.abs(map.height(x, z) - map.height(g.x, g.z)) * 0.17 +
        (near ? 0 : 2) +
        (k === 'Field' ? 1 - quality : 0)
      if (rank < score) {
        score = rank
        best = { x, z }
      }
    }
  return best
}
