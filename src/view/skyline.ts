import { Vector3 as V } from 'three'
import type { Fabric } from './fabric'

// Modern dwellings keep the recorded lot. Two mixed mid-rise families,
// two slimmer towers and two offset blocks share a street-level podium.
export function towers(s: Fabric, l: number, v: number, floors: number, far: boolean, glass: number) {
  const chalk = 0xf1e9d5,
    basalt = 0x354352,
    metal = 0x7b8b8b,
    gold = 0xc18e54
  const shell = [0xdad5bd, 0x538290, 0xc9d6d0, 0x344452, 0xb86744, 0xb7c7ce][v]
  const trim = [chalk, chalk, basalt, gold, chalk, basalt][v]
  const crown = l >= 8
  const h = 0.32 + floors * 1.65
  const podium = 2.23
  const apron = 2.04
  s.box(0, -0.94, 0, 4.38, 1.21, 4.38, 0x887f76)
  s.box(0, 0.27, 0, 3.77, 1.91, 3.7, basalt)
  s.box(0, 2.04, 0, 4.09, 0.19, 4.02, trim)
  if (!far) {
    for (let a = 0; a < 4; a++) {
      const r = a % 2 ? 1.907 : 1.875
      s.facade(a, 0, 0.38, r, 3.39, 1.51, glass)
      for (const x of [-1.48, -0.58, 0.58, 1.48]) s.facade(a, x, 0.34, r + 0.008, 0.082, 1.7, metal)
    }
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) s.box(i * 1.864, 0.26, j * 1.87, 0.23, 1.78, 0.23, trim)
      s.box(i * 0.57, 0.25, 1.928, 0.07, 1.62, 0.13, bronze(v))
      s.box(i * 1.48, 0.22, 1.996, 0.84, 0.38, 0.3, 0x71695b)
      s.box(i * 1.48, 0.61, 1.996, 0.8, 0.21, 0.32, 0x66804b)
    }
    s.box(0, 0.08, apron, 0.99, 0.2, 0.56, metal)
    s.box(0, 1.91, 2.076, 1.68, 0.075, 0.58, bronze(v))
  }
  // A chamfered wall can taper or lean; crown and fins share its exact profile.
  function ring(x: number, z: number, w: number, d: number, top: number, b = 0.17) {
    return [
      [-w + b, d],
      [w - b, d],
      [w, d - b],
      [w, -d + b],
      [w - b, -d],
      [-w + b, -d],
      [-w, -d + b],
      [-w, d - b],
    ].map(([i, j]) => new V(i + x, top, j + z))
  }
  function sleeve(a: V[], b: V[], skin: number, edges: number) {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      s.quad(a[i], a[j], b[j], b[i], i % 2 ? edges : skin)
    }
  }
  function cap(a: V[], color: number) {
    for (let i = 2; i < a.length; i++) s.tri(a[0], a[i - 1], a[i], color)
  }
  if (v === 1 || v === 3) {
    // A split crown or stepped shoulder. Broad continuous curtain walls are
    // subdivided in the material in local metres, avoiding tiny distant faces.
    const y = Math.max(podium + 1, (h - podium) * 0.7 + podium)
    const foot = ring(0, 0, 1.91, 1.79, podium, 0.39)
    const waist = ring(0.08, -0.05, 1.68, 1.58, y, 0.29)
    const summit = ring(v === 1 ? 0.34 : -0.13, -0.05, 1.29, 1.3, h, 0.32)
    sleeve(foot, waist, glass, shell)
    sleeve(waist, summit, glass, shell)
    cap(summit, metal)
    for (const i of [0, 2, 4, 6]) {
      const a = foot[i],
        b = waist[i],
        c = summit[i]
      const off = new V(i === 2 || i === 6 ? 0 : 0.108, 0, i === 0 || i === 4 ? 0 : 0.108)
      if (i === 2 || i === 4) off.multiplyScalar(-1)
      const edge = (p: V, q: V) => {
        const u = new V(p.x * 1.012, p.y, p.z * 1.012),
          w = new V(q.x * 1.012, q.y, q.z * 1.012)
        s.quad(u, u.clone().add(off), w.clone().add(off), w, trim)
      }
      edge(a, b)
      edge(b, c)
    }
    if (!far) {
      for (let i = 2; i < floors; i += v === 1 ? 2 : 3) {
        const k = 0.32 + i * 1.65,
          u = k <= y ? foot : waist,
          w = k <= y ? waist : summit
        const base = u.map((p, j) => p.clone().lerp(w[j], (k - p.y) / (w[j].y - p.y)))
        for (const p of base) {
          p.x *= 1.03
          p.z *= 1.03
        }
        sleeve(
          base,
          base.map((p) => new V(p.x, p.y + 0.115, p.z)),
          trim,
          trim,
        )
      }
    }
    const r = ring(summit[0].x + 0.97, -0.05, 1.33, 1.34, h + 0.34, 0.32)
    sleeve(summit, r, trim, shell)
    cap(r, basalt)
    s.box(0.21, h + 0.34, -0.24, 1.16, crown ? 1.06 : 0.54, 1.67, shell)
    if (crown) {
      s.sweep(
        [
          [0.21, h + 1, -0.24, 0.22],
          [0.21, h + 1.6, -0.24, 0.085],
          [0.21, h + 3.2, -0.24, 0.027],
        ],
        trim,
        6,
      )
    }
  } else if (v === 5 || v === 2) {
    // Two offset volumes enclosing a glimmering, narrow stair hall.
    const split = h - (crown ? 2 : 1) * 1.65
    s.box(0, podium, 0, 0.64, h - podium - 0.25, 2.84, glass)
    for (const side of [-1, 1]) {
      const top = side < 0 ? h : split,
        x = side * 0.976,
        z = side * 0.31
      const foot = ring(x, z, 0.876, 1.5, podium)
      const head = ring(x, z, 0.876, 1.5, top)
      sleeve(foot, head, glass, shell)
      cap(head, basalt)
      s.box(x - 0.69 * side, podium, z, 0.24, top - podium + 0.47, 3.1, trim)
      s.box(x + 0.68 * side, podium, z, 0.32, top - podium + 0.19, 2.98, shell)
      s.box(x, top, z, 1.89, 0.18, 3.16, trim)
      if (!far)
        for (let i = 2; i < floors; i++) {
          const k = 0.32 + i * 1.65
          if (k >= top - 0.2) break
          s.box(x, k, z + 1.52, 1.42, 0.14, 0.39, shell)
          s.box(x, k + 0.37, z + 1.698, 1.42, 0.063, 0.064, trim)
          s.box(x + 0.86 * side, k, z, 0.09, 0.12, 2.6, trim)
        }
      s.box(x, top + 0.18, z, 0.86, 0.46, 1.64, metal)
    }
  } else {
    // Recessed planted terraces and alternating cantilevered balconies.
    const base = ring(0, 0, 1.61, 1.6, podium)
    const head = ring(0, 0, 1.61, 1.6, h)
    sleeve(base, head, glass, shell)
    cap(head, basalt)
    for (const side of [-1, 1]) {
      s.box(side * 1.57, podium, 0, 0.196, h - podium + 0.25, 2.91, shell)
      s.box(side * 1.56, podium, 0, 0.25, h - podium + 0.25, 0.72, glass)
    }
    for (let j = 2; j <= floors; j += far ? 2 : 1) {
      const y = 0.32 + j * 1.65
      const x = j % 2 ? 0.21 : -0.21
      s.box(x, y, 0, 3.66, 0.14, 3.88, trim)
      if (!far && j < floors) {
        for (const side of [-1, 1]) {
          s.box(x, y + 0.43, 1.896 * side, 3.42, 0.072, 0.047, basalt)
          s.box(x - 0.99 * Math.sign(x), y + 0.137, 1.84 * side, 0.97, 0.25, 0.27, 0x8c8578)
          s.box(x - 0.99 * Math.sign(x), y + 0.386, 1.84 * side, 0.93, 0.19, 0.26, 0x6a8440)
          for (const d of [-1, 1])
            s.box(x + 1.68 * d, y + 0.14, 1.887 * side, 0.055, 0.31, 0.056, basalt)
        }
      }
    }
    s.box(0.48, h + 0.12, -0.49, 1.92, 0.84, 1.54, shell)
    s.box(0.48, h + 0.96, -0.49, 2.16, 0.075, 1.75, trim)
    if (!far) for (const x of [-1.15, -0.4, 0.35, 1.1]) s.box(x, h + 0.16, 1, 0.68, 0.15, 0.97, 0x23546b)
  }
}
function bronze(v: number) {
  return v % 2 ? 0xe1a453 : 0xeedcb6
}
