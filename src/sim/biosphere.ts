import { clamp, Random, type Point } from '../world/math'
import type { Habitat } from './grid'
import type { State } from './model'
import { record } from './history'
import type { Lineage } from './age'

export const families = ['Ribbonfin', 'Glasswing', 'Tidejaw', 'Sunskipper', 'Veilskate']
export const niches = [
  'Plankton grazer',
  'Coastal bird',
  'Marine hunter',
  'Meadow pollinator',
  'Reef grazer',
]
export function shoal(h: Habitat, zone: number) {
  const home = h.map.atlas?.continents[zone] ?? h.map.lake
  let best = Infinity,
    p: Point = { x: 0, z: 0 }
  for (let i = 0; i < h.n * h.n; i += 2) {
    const v = h.center(i)
    if (h.regions[i] !== zone || h.map.height(v.x, v.z) > -5 || h.map.water(v.x, v.z) > 0.1) continue
    const d = (v.x - home.x) ** 2 + (v.z - home.z - 68) ** 2
    if (d < best) {
      p = v
      best = d
    }
  }
  return p
}
export function seedLife(s: State, h: Habitat) {
  const a = s.age,
    r = new Random(s.seed + 76)
  for (const i of s.civic.climates.keys()) {
    const sea = shoal(h, i)
    for (const [family, name] of families.slice(0, 4).entries()) {
      const center = family === 3 ? h.center(h.land.find((k) => h.regions[k] === i) ?? h.land[0]) : sea
      const heat = 0.3 + 0.16 * i + r.range(-0.08, 0.08)
      a.lines.push({
        ...center,
        id: a.nextLine++,
        name,
        family,
        zone: i,
        count: [360, 58, 12, 150][family],
        size: r.range(0.8, 1.14),
        speed: r.range(0.7, 1.3),
        variance: 0.12,
        parent: 0,
        born: s.tick,
        heat,
        base: heat,
        isolation: 0,
        generation: 0,
        depth: h.map.height(sea.x, sea.z),
        food: 0.7,
      })
    }
  }
  // Separate founder stream preserves legacy family IDs and traits.
  for (const school of a.lines.filter((l) => l.family === 0)) {
    a.lines.push({
      ...school,
      id: a.nextLine++,
      family: 4,
      name: families[4],
      count: 67,
      reef: 0.74,
      size: r.range(0.82, 1.1),
      speed: r.range(0.6, 1.05),
      heat: school.heat,
      base: school.heat,
    })
  }
}
export function waterHeat(s: State, l: Lineage) {
  return clamp(0.72 - l.zone * 0.19 + s.civic.climates[l.zone].heat + s.age.yearClimate)
}
export function evolve(s: State, r: Random, years: number) {
  const a = s.age
  for (const l of [...a.lines]) {
    if (!l.count) continue
    const region = s.civic.climates[l.zone],
      opt = waterHeat(s, l)
    const prey = a.lines.find((b) => b.zone === l.zone && b.family === 0 && b.count)
    const pred = a.lines.find((b) => b.zone === l.zone && b.family === 2 && b.count)
    const nutrients = clamp(
      0.46 + region.water * 0.52 - Math.abs(opt - 0.55) * 0.32 + Math.sin(a.geology + l.zone) * 0.11,
    )
    const bottom = a.lines.find((b) => b.zone === l.zone && b.family === 4 && !b.parent)
    const reef = bottom?.reef ?? 0
    const rng = l.family === 4 ? new Random(s.seed ^ Math.imul(l.id, 9991) ^ s.tick) : r
    if (l === bottom) {
      // Benthic biomass recovers in warm clear water. Grazers and thermal stress remove cover.
      const grazers = a.lines.reduce(
        (n, b) => n + (b.zone === l.zone && b.family === 4 ? b.count : 0),
        0,
      )
      const growth = 0.52 * nutrients * (1 - reef) * (l.protected ? 1.34 : 1)
      l.reef = clamp(
        reef + Math.min(1, years) * (growth - reef * (grazers * 0.0024 + Math.max(0, opt - 0.8) * 1.8)),
      )
    }
    l.food =
      l.family === 4
        ? clamp(0.25 * nutrients + 0.83 * reef)
        : l.family === 2 || l.family === 1
          ? clamp(((prey?.count ?? 0) + (l.family === 2 ? (bottom?.count ?? 0) * 0.43 : 0)) / 284)
          : l.family === 3
            ? region.water
            : nutrients
    const cap =
      [850, 138, 31, 340, 148][l.family] *
      (0.05 + l.food) *
      Math.max(0.05, 1 - Math.abs(l.heat - opt) * 1.6)
    const yearsFactor = Math.min(1, years * 1.3)
    const grazing =
      l.family === 4 ? (pred?.count ?? 0) * 0.0028 : l.family === 0 ? (pred?.count ?? 0) * 0.001 : 0
    const target =
      l.count * (1 + yearsFactor * (0.47 * (1 - l.count / cap) - 0.32 * (1 - l.food) - grazing))
    l.count = Math.max(0, Math.floor(target + rng.next()))
    l.heat = clamp(
      l.heat +
        (opt - l.heat) * Math.min(0.64, years * 0.08) +
        rng.range(-1, 1) * l.variance * Math.min(0.2, years * 0.04),
    )
    l.size = clamp(
      l.size + (l.food - 0.53) * 0.045 * yearsFactor + rng.range(-0.013, 0.013) * yearsFactor,
      0.54,
      1.6,
    )
    l.speed = clamp(l.speed + ((1 - l.food) * 0.05 - 0.012) * yearsFactor, 0.48, 1.65)
    l.generation += years * [5, 1, 1, 12, 2][l.family]
    l.variance = clamp(l.variance + yearsFactor * (l.count > 18 ? 0.001 : -0.002), 0.01, 0.22)
    l.isolation += years
    if (!l.count) {
      l.extinct = s.tick
      a.stats.extinctions++
      record(
        s,
        'extinction',
        l.name + ' lost locally',
        'Regional population reached zero · food ' + Math.round(100 * l.food) + '%',
        0,
        l,
        [],
        'warning',
      )
    } else if (
      l.isolation > 32 &&
      Math.abs(l.heat - l.base) > 0.18 &&
      l.count >= 40 &&
      a.lines.length < 48
    ) {
      const n = Math.floor(l.count * 0.29)
      l.count -= n
      l.isolation = 0
      const id = a.nextLine++
      a.lines.push({
        ...l,
        id,
        parent: l.id,
        name: families[l.family] + ' ' + id,
        count: n,
        base: l.heat,
        born: s.tick,
        variance: l.variance * 0.6,
        size: l.size * 0.93,
        generation: 0,
      })
      a.stats.branches++
      record(
        s,
        'evolution',
        l.name + ' branched',
        'Isolation and ' +
          Math.round(Math.abs(l.heat - l.base) * 100) +
          ' points of thermal divergence · ' +
          n +
          ' founders',
        id,
        l,
      )
      l.base = l.heat
    }
  }
}
export function catchFish(s: State, zone: number, wanted: number) {
  if (s.age.lines.some((l) => l.zone === zone && l.family === 4 && l.protected)) return 0
  let n = 0
  for (const l of s.age.lines)
    if (l.zone === zone && l.family === 0 && l.count > 0) {
      const caught = Math.min(wanted - n, l.count)
      n += caught
      l.count -= caught
      if (!l.count) {
        l.extinct = s.tick
        s.age.stats.extinctions++
        record(
          s,
          'extinction',
          l.name + ' lost locally',
          'Final school caught by coastal fisheries',
          caught,
          l,
          [],
          'warning',
        )
      }
    }
  return n
}
