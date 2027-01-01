import { Atlas, classic, type Config } from './planet'
import { clamp, mix, noiseField, Random, smooth, type Point } from './math'
export const DEFAULT = 7421
export const region = { half: 216, step: 1 }
export interface Terrain {
  height(x: number, z: number): number
  water(x: number, z: number): number
  slope(x: number, z: number): number
  habitable(x: number, z: number): boolean
}
export class Island implements Terrain {
  readonly half: number
  readonly n: number
  readonly heights: Float32Array
  readonly moisture: Float32Array
  readonly slopes: Float32Array
  readonly waters: Float32Array
  readonly zones: Uint8Array
  readonly atlas?: Atlas
  readonly rocks: Point[] = []
  readonly noise
  readonly lake: Point
  readonly phase: number
  constructor(
    readonly seed: number,
    readonly config: Config = classic,
  ) {
    this.half = config.planet ? 360 : region.half
    this.n = this.half * 2 + 1
    this.heights = new Float32Array(this.n ** 2)
    this.slopes = new Float32Array(this.n ** 2)
    this.moisture = new Float32Array(this.n ** 2)
    this.waters = new Float32Array(this.n ** 2)
    this.zones = new Uint8Array(this.n ** 2)
    if (config.planet) this.atlas = new Atlas(seed, config)
    const r = new Random(seed)
    this.noise = noiseField(seed)
    this.phase = r.range(-0.9, 0.9)
    this.lake = this.atlas?.continents[0].lake ?? { x: r.range(-22, 13), z: r.range(-5, 7) }
    const peaks = Array.from({ length: 6 }, (_, i) => ({
      x: -103 + i * 38 + r.range(-10, 10),
      z: r.range(-102, -55),
      w: r.range(38, 64),
      h: r.range(34, 68) + (i === 3 ? 18 : 0),
    }))
    const noise = this.noise
    for (let k = 0; k < this.heights.length; k++) {
      const x = (k % this.n) - this.half,
        z = Math.floor(k / this.n) - this.half
      if (this.atlas) {
        const l = this.atlas.nearest(x, z)
        const d = l.basin(x, z),
          w = l.water(x, z, d)
        const y = l.relief(x, z, noise, d, w)
        this.zones[k] = l.id
        this.heights[k] = y
        this.waters[k] = w
        this.moisture[k] = clamp(
          ([0.54, 0.27, 0.64][l.id] +
            0.26 * noise(x * 0.026, z * 0.026) +
            0.12 * noise(z * 0.06, x * 0.06) +
            0.45 * smooth(37, 0, d) -
            0.005 * y) *
            config.water,
        )
        continue
      }
      const nx = x + noise(x * 0.018, z * 0.018) * 9,
        nz = z + noise(z * 0.015, x * 0.016) * 9
      const fb =
        noise(nx * 0.022, nz * 0.022) +
        0.44 * noise(nx * 0.053, nz * 0.053) +
        0.18 * noise(x * 0.105, z * 0.105) +
        0.055 * noise(x * 0.28, z * 0.28)
      const mask = 1 - Math.hypot(nx / 173, nz / 149) + fb * 0.14 + 0.1 * Math.sin(nx * 0.04 + nz * 0.01)
      let peak = 0
      for (const p of peaks)
        peak = Math.max(peak, p.h * Math.max(0, 1 - Math.hypot(nx - p.x, nz - p.z) / p.w))
      const ridge =
        Math.abs(noise(nx * 0.045, nz * 0.032)) +
        0.5 * Math.abs(noise(x * 0.11, z * 0.096)) +
        0.18 * Math.abs(noise(x * 0.27, z * 0.29))
      peak = peak * (1.25 - 0.38 * ridge)
      let h =
        (10 + fb * 6 + peak) * smooth(-0.05, 0.39, mask) +
        Math.min(mask * 0.5, 0.07) * 30 +
        Math.min(0, mask * 22)
      h += smooth(0, 1, noise(z * 0.022, x * 0.021)) * smooth(0.3, 0.03, Math.abs(mask)) * 11
      // A freshwater basin, an inclined channel and a tidal estuary.
      const d = this.basin(x, z)
      const w = this.water(x, z)
      h = mix(h, w + clamp(d * 0.32, -4, 6), smooth(23, 0, d) * smooth(152, 114, z))
      if (z > 90) h = Math.min(h, Math.max(h * (1 - smooth(90, 155, z)), (d + 3) * 0.46))
      // Southern promontory with a sheltered meadow.
      const point = Math.hypot((x - 34) * 0.82, z - 90)
      h = mix(
        h,
        15 + 0.035 * (x - 34) + 0.08 * (z - 90) + 0.36 * fb,
        smooth(41, 7, point) * smooth(1, 15, d),
      )
      if (z >= 5 && z < 128 && d < 1) h = Math.min(h, w + d * 0.32)
      h = Math.max(h, -18)
      this.heights[k] = h
      this.waters[k] = w
      this.moisture[k] = clamp(
        0.49 + 0.32 * noise(x * 0.032, z * 0.032) + 0.19 * fb + 0.5 * smooth(32, 0, d) - 0.008 * h,
      )
    }
    for (let i = 0; i < this.slopes.length; i++) {
      const x = (i % this.n) - this.half,
        z = Math.floor(i / this.n) - this.half
      this.slopes[i] =
        Math.hypot(
          this.height(x + 1, z) - this.height(x - 1, z),
          this.height(x, z + 1) - this.height(x, z - 1),
        ) / 2
    }
    for (let i = 0; i < (this.atlas ? 940 : 310); i++) {
      const x = this.atlas ? r.range(-330, 330) : r.range(-190, 190),
        z = this.atlas ? r.range(-330, 330) : r.range(-170, 170),
        h = this.height(x, z)
      if (h > -2.8 && h < 40 && (this.slope(x, z) > 0.38 || h < 2) && Math.abs(this.basin(x, z)) > 3)
        this.rocks.push({ x, z })
    }
  }
  river(z: number) {
    return this.lake.x - 9 - 15 * Math.sin(z * 0.055 + this.phase) - 0.13 * z
  }
  basin(x: number, z: number) {
    if (this.atlas) return this.atlas.nearest(x, z).basin(x, z)
    return Math.min(
      Math.hypot(x - this.lake.x, (z - this.lake.z) * 1.32) - 34 + this.noise(x * 0.061, z * 0.061) * 5,
      z >= 5
        ? Math.abs(x - this.river(z)) - 4 - 1.7 * Math.sin(z * 0.13) - Math.max(0, z - 112) * 0.21
        : 200,
    )
  }
  water(_x: number, z: number) {
    if (this.atlas) return this.atlas.nearest(_x, z).water(_x, z)
    return 2.4 * smooth(128, 25, z)
  }
  zone(x: number, z: number) {
    return this.atlas?.nearest(x, z).id ?? 0
  }
  temperature(x: number, z: number) {
    return clamp(
      (this.atlas ? [0.49, 0.86, 0.36][this.zone(x, z)] : 0.58) +
        this.config.climate -
        this.height(x, z) * 0.008 +
        0.08 * Math.sin(x * 0.033),
    )
  }
  fertility(x: number, z: number) {
    return clamp(
      (0.29 +
        this.wet(x, z) * 0.95 -
        this.slope(x, z) * 0.6 -
        Math.abs(this.temperature(x, z) - 0.5) * 0.62) *
        this.config.resources,
    )
  }
  inland(x: number, z: number, limit: number, margin = 116) {
    if (!this.atlas) return z < margin && this.basin(x, z) < limit
    const l = this.atlas.nearest(x, z)
    return z - l.lake.z < 101 && l.basin(x, z) < limit
  }
  fresh(x: number, z: number) {
    if (this.atlas) return this.inland(x, z, 1.8)
    return z < 119 && this.basin(x, z) < 1.8
  }
  query(a: Float32Array, x: number, z: number) {
    const u = clamp(x + this.half, 0, this.n - 1.001),
      v = clamp(z + this.half, 0, this.n - 1.001)
    const i = Math.floor(u) + Math.floor(v) * this.n,
      dx = u % 1,
      dz = v % 1
    // Same diagonal as the triangulated surface.
    return dx + dz <= 1
      ? a[i] + dx * (a[i + 1] - a[i]) + dz * (a[i + this.n] - a[i])
      : a[i + this.n + 1] +
          (1 - dx) * (a[i + this.n] - a[i + this.n + 1]) +
          (1 - dz) * (a[i + 1] - a[i + this.n + 1])
  }
  height(x: number, z: number) {
    return this.query(this.heights, x, z)
  }
  slope(x: number, z: number) {
    return this.query(this.slopes, x, z)
  }
  wet(x: number, z: number) {
    return this.query(this.moisture, x, z)
  }
  habitable(x: number, z: number) {
    const h = this.height(x, z)
    return (
      Math.abs(x) < this.half &&
      Math.abs(z) < this.half &&
      h > this.water(x, z) + 0.08 &&
      h < 38 &&
      this.slope(x, z) < 0.78
    )
  }
  biome(x: number, z: number) {
    const h = this.height(x, z)
    if (h < this.water(x, z)) return this.fresh(x, z) ? 'Freshwater' : 'Ocean'
    if (this.atlas) {
      const t = this.temperature(x, z),
        m = this.wet(x, z)
      if (h > 37) return t < 0.25 ? 'Cold highlands' : 'Alpine'
      if (h < 2.8) return 'Coast'
      if (m > 0.74 && this.inland(x, z, 9)) return 'Wetlands'
      if (m < 0.21) return 'Arid land'
      if (t > 0.59 && m < 0.56) return 'Savannah'
      if (m > 0.51) return t > 0.59 ? 'Tropical forest' : 'Temperate forest'
      return 'Grassland'
    }
    if (h > 36) return 'Highlands'
    if (this.slope(x, z) > 0.65) return 'Rock face'
    if (h < 3) return 'Coast'
    return this.wet(x, z) > 0.52 ? 'Woodland' : 'Grassland'
  }
}
