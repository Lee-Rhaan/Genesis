import { clamp, mix, smooth, type Point, Random } from './math'
export interface Config {
  planet: boolean
  groups: number
  wildlife: number
  climate: number
  water: number
  resources: number
  spread: number
  islands: number
}
export const dawn: Config = {
  planet: true,
  groups: 6,
  wildlife: 100,
  climate: 0,
  water: 1,
  resources: 1,
  spread: 1,
  islands: 3,
}
export const classic: Config = { ...dawn, planet: false, groups: 0 }
export const names = ['Veyra', 'Oranth', 'Kestrel']
export function coordinates(x: number, z: number, half: number) {
  return { longitude: (x * Math.PI) / half, latitude: (-z * Math.PI) / (2 * half) }
}
export function groundPoint(longitude: number, latitude: number, half: number) {
  return { x: (longitude * half) / Math.PI, z: (-latitude * half * 2) / Math.PI }
}
export class Continent {
  readonly lake: Point
  readonly phase: number
  readonly islets: Point[] = []
  readonly ridge: number
  constructor(
    readonly id: number,
    readonly x: number,
    readonly z: number,
    r: Random,
    readonly config: Config,
  ) {
    this.lake = { x: x + r.range(-18, 18), z: z + r.range(-9, 3) }
    this.phase = r.range(-1.1, 1.1)
    this.ridge = r.range(-0.24, 0.24)
    for (let i = 0; i < config.islands; i++) {
      const a = r.range(0, Math.PI * 2)
      this.islets.push({ x: Math.cos(a) * 163, z: Math.sin(a) * 144 })
    }
  }
  channel(z: number) {
    const v = z - this.lake.z
    return this.lake.x + Math.sin(v * 0.073 + this.phase) * 11 + this.ridge * v + 4 * Math.sin(v * 0.121)
  }
  basin(x: number, z: number) {
    const v = z - this.lake.z
    const mouth = smooth(78, 116, v)
    const branch = Math.abs(x - this.channel(z))
    return Math.min(
      Math.hypot(x - this.lake.x, v * 1.27) - 23 * this.config.water + 2 * Math.cos(x * 0.21 + z * 0.17),
      v < 0
        ? 200
        : Math.min(branch, Math.abs(x - this.channel(z) - mouth * 24)) -
            (4 + 0.96 * Math.sin(v * 0.15) + mouth * 9) * this.config.water,
    )
  }
  water(x: number, z: number, d = this.basin(x, z)) {
    return 4.4 * smooth(111, 20, z - this.lake.z) * smooth(32, 5, d)
  }
  relief(X: number, Z: number, noise: (x: number, z: number) => number, d: number, w: number) {
    const x = X - this.x,
      z = Z - this.z
    const u = x + 16 * noise(0.02 * X, 0.018 * Z),
      v = z + 15 * noise(0.021 * Z, 0.019 * X)
    const a = noise(0.028 * u, 0.022 * v),
      b = noise(0.071 * X, 0.063 * Z),
      c = noise(0.173 * X, 0.17 * Z)
    const shelf =
      1 -
      Math.hypot(u / (134 + this.id * 6), v / (121 + this.id * 2)) +
      0.16 * a +
      0.045 * b +
      0.015 * c +
      0.095 * Math.sin(u * 0.045 + this.phase + v * 0.018)
    // Warped fold belt, smaller parallel spurs and weathered saddles.
    const axis = v + 56 + u * this.ridge + 11 * Math.sin(u * 0.042 + this.phase)
    const erosion = Math.abs(0.76 * a + 0.32 * b + 0.13 * c)
    const fold =
      Math.exp(-((axis / 28) ** 2)) +
      0.46 * Math.exp(-(((axis + 25 * Math.sin(u * 0.051) + 18) / 23) ** 2))
    const spine =
      fold * (31 + 10 * noise(X * 0.039, Z * 0.014) + 8 * (1 - erosion)) * (1 - 0.33 * erosion)
    const cliff = smooth(0.05, 0.72, noise(0.02 * Z, 0.014 * X)) * smooth(0.36, 0.01, Math.abs(shelf))
    const plateau = 5 * smooth(-0.03, 0.3, a) * smooth(35, 76, Math.abs(x))
    let h =
      26 * Math.min(0, shelf) +
      (11 + 3.6 * a + 1.4 * b + 0.38 * c + spine + plateau) * smooth(-0.02, 0.38, shelf) +
      cliff * 11 * smooth(-0.05, 0.072, shelf)
    for (const p of this.islets) h = Math.max(h, 11 - 0.65 * Math.hypot(x - p.x, z - p.z) + 3 * b)
    const bank = w + clamp(d * 0.31, -4, 6) + smooth(0, 18, d) * (0.59 * b + 0.22 * c)
    h = mix(h, bank, smooth(24, 0, d) * smooth(133, 96, z))
    if (z > 80 && d < 9) h = Math.min(h, w + 0.34 * d)
    return clamp(Math.min(h, 340 - Math.max(Math.abs(X), Math.abs(Z))), -24, 78)
  }
}
export class Atlas {
  continents: Continent[]
  constructor(seed: number, c: Config) {
    const r = new Random(seed + 721)
    this.continents = [
      [-150, -113],
      [156, -112],
      [0, 153],
    ].map(
      ([x, z], i) =>
        new Continent(i, x * c.spread + r.range(-12, 12), z * c.spread + r.range(-10, 10), r, c),
    )
  }
  nearest(x: number, z: number) {
    let best = Infinity,
      idx = 0
    for (const l of this.continents) {
      const d = (x - l.x) ** 2 + (z - l.z) ** 2
      if (d < best) {
        best = d
        idx = l.id
      }
    }
    return this.continents[idx]
  }
}
