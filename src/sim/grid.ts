import type { State } from './model'
export function cityMap(h: Habitat, s: State) {
  h.urban.clear()
  h.boundaries.clear()
  for (const g of s.civic.societies)
    for (const b of g.plots)
      if (b.kind !== 'Field') {
        const k = h.key(b)
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const i = k + dx + h.n * dz
            if (dist(h.center(i), b) < 4.25) h.urban.add(i)
            const lots = h.boundaries.get(i) ?? []
            lots.push(b)
            h.boundaries.set(i, lots)
          }
      }
}
import type { Island } from '../world/island'
import { clamp, dist, type Point } from '../world/math'
import type { Animal } from './model'
export const cell = 4
export class Habitat {
  readonly n: number
  readonly regions: number[] = []
  readonly capacity: number[] = []
  readonly water = new Set<number>()
  readonly pass = new Set<number>()
  readonly land: number[] = []
  readonly route: Int32Array
  readonly bank: Int32Array
  readonly bins: Animal[][] = []
  readonly used: Animal[][] = []
  // Spatially indexed walls. A building can be founded around a resting animal.
  readonly boundaries = new Map<number, Point[]>()
  wildlifeStep(from: Point, to: Point) {
    const next = this.key(to)
    if (this.urban.has(next) && !this.urban.has(this.key(from))) return false
    for (const b of this.boundaries.get(next) ?? []) {
      const d = dist(to, b)
      if (d < 2.19 && d <= dist(from, b)) return false
    }
    return true
  }
  // Aggregate generations can outlast entire neighbourhoods. Choose a
  // reachable, unoccupied patch without consuming any new random draws.
  refuge(origin: Point) {
    const start = this.key(origin)
    if (!this.urban.has(start)) return origin
    const cells = new Set([start])
    for (const k of cells) {
      if (cells.size > 256) break
      for (const delta of this.dirs) {
        const i = k + delta
        if (cells.has(i) || !this.pass.has(i) || !this.link(k, i)) continue
        const p = this.center(i)
        if (!this.urban.has(i) && !this.obstacles.has(i) && this.shoreline(p)) return p
        cells.add(i)
      }
    }
    return origin
  }
  readonly urban = new Set<number>()
  readonly obstacles = new Set<number>()
  readonly dirs: number[]
  constructor(readonly map: Island) {
    const width = map.n
    this.bank = new Int32Array(width ** 2).fill(-1)
    const edge: number[] = []
    const valid = new Uint8Array(width ** 2)
    for (let i = 0; i < valid.length; i++) {
      const { x, z } = this.pixel(i)
      if (!this.walk(x, z)) continue
      valid[i] = 1
      if (map.inland(x, z, 1.75)) {
        this.bank[i] = i
        edge.push(i)
      }
    }
    const steps = [1, -1, width, -width, width - 1, width + 1, -width + 1, -width - 1]
    for (let j = 0; j < edge.length; j++) {
      const k = edge[j]
      for (const d of steps)
        if (valid[k + d] && this.bank[k + d] === -1) {
          this.bank[k + d] = k
          edge.push(k + d)
        }
    }
    this.n = (map.half * 2) / cell
    const n = this.n
    this.dirs = [1, -1, n, -n, n - 1, n + 1, -n + 1, -n - 1]
    for (const rock of map.rocks) this.obstacles.add(this.key(rock))
    for (let i = 0; i < n * n; i++) {
      const { x, z } = this.center(i)
      this.regions[i] = map.zone(x, z)
      const ok = this.walk(x, z)
      this.capacity[i] = ok
        ? clamp((0.09 + map.wet(x, z) * 1.32 - map.slope(x, z) * 0.36) * map.config.resources, 0.05, 1)
        : 0
      if (!ok) continue
      this.pass.add(i)
      if (this.capacity[i] > 0.24) this.land.push(i)
      if (map.inland(x, z, 4.4, 115)) this.water.add(i)
    }
    this.route = new Int32Array(n * n).fill(-1)
    const queue = [...this.water]
    for (const i of queue) this.route[i] = i
    for (let j = 0; j < queue.length; j++) {
      const i = queue[j]
      for (const d of this.dirs)
        if (this.route[i + d] === -1 && this.pass.has(i + d) && this.link(i, i + d)) {
          this.route[i + d] = i
          queue.push(i + d)
        }
    }
  }
  pixel(i: number) {
    return { x: (i % this.map.n) - this.map.half, z: Math.floor(i / this.map.n) - this.map.half }
  }
  drink(p: Point) {
    return this.map.inland(p.x, p.z, 2.1, 117)
  }
  shoreline(p: Point) {
    const n = this.map.n,
      i = Math.round(p.x) + this.map.half + (Math.round(p.z) + this.map.half) * n
    let j = this.bank[i]
    if (j < 0)
      for (const d of [1, -1, n, -n, 1 + n, 1 - n, -1 + n, -1 - n])
        if (this.bank[i + d] >= 0) {
          j = i + d
          break
        }
    if (j < 0) return
    return this.pixel(this.bank[j])
  }
  link(i: number, j: number) {
    const a = this.center(i),
      b = this.center(j)
    return this.walk((a.x + b.x) / 2, (a.z + b.z) / 2)
  }
  key(p: Point) {
    return Math.floor((p.x + this.map.half) / cell) + this.n * Math.floor((p.z + this.map.half) / cell)
  }
  center(i: number) {
    return {
      x: ((i % this.n) + 0.5) * cell - this.map.half,
      z: (Math.floor(i / this.n) + 0.5) * cell - this.map.half,
    }
  }
  walk(x: number, z: number) {
    return this.map.habitable(x, z) && !this.obstacles.has(this.key({ x, z }))
  }
  insert(a: Animal) {
    const k = this.key(a)
    let list = this.bins[k]
    if (!list) {
      list = []
      this.bins[k] = list
    }
    if (!list.length) this.used.push(list)
    list.push(a)
  }
  rebuild(animals: Animal[]) {
    for (const list of this.used) list.length = 0
    this.used.length = 0
    for (const a of animals) this.insert(a)
  }
  near(p: Point, r: number, fn: (a: Animal, d: number) => void) {
    const k = this.key(p),
      m = Math.ceil(r / cell)
    for (let y = -m; y <= m; y++)
      for (let x = -m; x <= m; x++) {
        const list = this.bins[k + y * this.n + x]
        if (list)
          for (const a of list) {
            if (a === p || a.health <= 0) continue
            const d = dist(a, p)
            if (d < r) fn(a, d)
          }
      }
  }
  // Bounded local search for detours around disconnected slopes.
  path(a: Point, b: Point) {
    const start = this.key(a),
      end = this.key(b),
      prev = new Map([[start, -1]]),
      q = [start]
    let best = start,
      score = dist(a, b)
    for (let j = 0; j < q.length && j < 120 && best !== end; j++) {
      const k = q[j]
      for (const d of this.dirs) {
        const l = k + d
        if (!prev.has(l) && !this.urban.has(l) && this.pass.has(l) && this.link(k, l)) {
          q.push(l)
          prev.set(l, k)
          const cost = dist(this.center(l), b)
          if (cost < score) {
            best = l
            score = cost
          }
        }
      }
    }
    const path = []
    while (best !== start) {
      path.push(best)
      best = prev.get(best)!
    }
    return path
  }
}
