export const clamp = (a: number, lo = 0, hi = 1) => Math.max(lo, Math.min(a, hi))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export interface Point {
  x: number
  z: number
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export class Random {
  constructor(public state: number) {}
  next = () => {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let x = this.state
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  range = (a: number, b: number) => mix(a, b, this.next())
}
export function noiseField(seed: number) {
  const random = new Random(seed)
  const t = Float32Array.from({ length: 65536 }, () => random.range(-1, 1))
  const sample = (x: number, z: number) => t[(x & 255) + ((z & 255) << 8)]
  return (x: number, z: number) => {
    const u = Math.floor(x),
      v = Math.floor(z),
      i = smooth(0, 1, x - u),
      j = smooth(0, 1, z - v)
    return mix(mix(sample(u, v), sample(u + 1, v), i), mix(sample(u, v + 1), sample(u + 1, v + 1), i), j)
  }
}
