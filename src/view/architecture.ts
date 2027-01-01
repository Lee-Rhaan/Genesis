import { Vector3 } from 'three'
import { projects } from '../sim/age'
import type { Structure } from '../sim/society'
import { landmark } from './landmarks'
import { Shape } from './shape'

const timber = 0x76452d
export function beam(s: Shape, a: number[], b: number[], w = 0.06, c = timber) {
  s.sweep(
    [
      [a[0], a[1], a[2], w],
      [b[0], b[1], b[2], w * 0.83],
      [b[0], b[1] + 0.004, b[2], 0.001],
    ],
    c,
    6,
  )
}
export function building(kind: Structure, variant = 0, far = false) {
  if (projects[kind]) return landmark(kind)
  const s = new Shape()
  const camp = kind === 'Camp',
    field = kind === 'Field'
  if (field) {
    s.sweep(
      [
        [0, -0.85, 0, 3.08],
        [0, 0.19, 0, 3],
        [0, 0.2, 0, 0.001],
      ],
      0x64422b,
      4,
    )
    for (const d of [-1, 1])
      for (let k = -2; k < 3; k++) {
        beam(s, [k, -0.28, d * 2], [k, 0.78, d * 2], 0.067)
        if (k < 2) beam(s, [k, 0.6, d * 2], [k + 1, 0.56, d * 2])
      }
    return s.mesh(true).rotateY(Math.PI / 4)
  }
  if (kind === 'Well') {
    s.sweep(
      [
        [0, -0.75, 0, 1],
        [0, 0.8, 0, 1],
        [0, 0.8, 0, 0.8],
        [0, 0.3, 0, 0.78],
        [0, 0.29, 0, 0.01],
      ],
      0x8a8072,
      12,
      0.04,
    )
    for (const d of [-1, 1]) beam(s, [d, 0, 0], [d, 2.4, 0], 0.09)
    beam(s, [-1, 2.3, 0], [1, 2.3, 0], 0.09)
    return s.mesh(true)
  }
  const h = camp ? 1.13 : 1.78
  const accent = [0xa24832, 0x265e62, 0x964425][variant]
  const cloth = [0xe1cf9f, 0xe3b668, 0xf2d5a8][variant]
  const w = camp ? 1.41 : 1.56
  const n = camp ? 12 : 16
  const peak = h + (camp ? 1.13 : 1.36 + 0.16 * variant)
  s.sweep(
    [
      [0, -0.84, 0, w * 1.09, undefined, 0x665447],
      [0, 0.17, 0, w * 1.08, undefined, 0x836956],
      [0, 0.23, 0, w, undefined, 0x725541],
      [0, 0.29, 0, w, undefined, accent],
      [0, 0.38, 0, w, undefined, accent],
      [0, 0.41, 0, w],
      [0, h - 0.23, 0, w * 0.96],
      [0, h, 0, w * 0.96, undefined, 0x67422e],
    ],
    cloth,
    n,
    0.013,
  )
  const shade = camp ? cloth : [0xb57d3f, 0xbb924d, 0xad683b][variant]
  s.sweep(
    [
      [0, h - 0.11, 0, w * 0.95, undefined, 0x644835],
      [0, h - 0.19, 0, w + 0.32, undefined, 0x68432a],
      [0, h - 0.028, 0, w + 0.34, undefined, accent],
      [0, h + 0.012, 0, w + 0.34],
      [0, h + 0.31, 0, w * 0.84],
      [0, peak - 0.19, 0, 0.33],
      [0, peak - 0.15, 0, 0.34, undefined, accent],
      [0, peak, 0, 0.19, undefined, accent],
      [0, peak, 0, 0.05, undefined, 0x422817],
    ],
    shade,
    far ? n : 2 * n,
    0.024,
    (i, k, _y, col) => col.multiplyScalar((i === 0 ? 0.6 : 1) + 0.17 * Math.cos(k * 2.42)),
  )
  if (!far) {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        x = Math.sin(a),
        z = Math.cos(a)
      if (i === 0) continue
      beam(s, [x * w, -0.24, z * w], [x * w * 0.97, h + 0.06, z * w * 0.97], 0.056)
      if (camp || i % 2 === 0) {
        beam(
          s,
          [x * (w + 0.27), h - 0.037, z * (w + 0.27)],
          [x * w * 0.82, h + 0.37, z * w * 0.82],
          0.021,
          0xd8b372,
        )
        beam(s, [x * w * 0.82, h + 0.37, z * w * 0.82], [0, peak + 0.12, 0], 0.026, 0xcbac6d)
      }
      if (camp && i % 3 === 0) {
        beam(s, [x * (w + 0.24), h - 0.05, z * (w + 0.24)], [x * 2.12, 0.031, z * 2.12], 0.018, 0xbda177)
        beam(s, [x * 2.12, -0.21, z * 2.12], [x * 2.12, 0.2, z * 2.12], 0.064)
      }
    }
    for (const side of [-1, 1]) {
      const x = side * 1.21
      s.sweep(
        [
          [x, -0.05, 1.17, 0.18],
          [x, 0.22, 1.17, 0.245],
          [x, 0.43, 1.17, 0.13],
          [x, 0.51, 1.17, 0.1],
          [x, 0.52, 1.17, 0.026, undefined, 0x372922],
        ],
        side > 0 ? 0xa45532 : 0x966a3b,
        7,
      )
    }
  }
  beam(s, [0, peak - 0.17, 0], [0, peak + 0.22, 0], 0.067)
  if (!far && !camp) {
    for (const sign of [-1, 1]) {
      s.sweep(
        [
          [sign * w, 0.81, 0, 0.24],
          [sign * w, 1.2, 0, 0.21],
          [sign * w, 1.34, 0, 0.01],
        ],
        0x493527,
        8,
      )
    }
  }
  // Split drapery and awning extend from the frame to the approach path.
  const V = (x: number, y: number, z: number) => new Vector3(x, y, z + w)
  const door = camp ? 1.45 : 1.63
  for (const side of [-1, 1]) {
    const a = V(side * 0.52, 0.015, 0.12),
      b = V(0, 0.015, 0.13),
      c = V(0, door, 0.13),
      d = V(side * 0.5, door, 0.12)
    s.tri(a, b, c, 0x372624)
    s.tri(d, a, c, 0x372624)
    s.tri(V(side * 0.39, 0.02, 0.16), V(side * 0.55, 0.92, 0.18), V(0, door, 0.17), accent)
    s.tri(V(side * 0.54, 0.9, 0.18), d, V(0, door, 0.17), accent)
    beam(s, [side * 0.49, -0.18, w + 0.13], [side * 0.5, door + 0.06, w + 0.11], 0.055)
    s.tri(
      V(side * 0.61, door - 0.18, 0.39),
      V(side * 0.57, door + 0.23, -0.69),
      V(0, door + 0.28, 0.15),
      shade,
    )
    s.tri(V(side * 0.61, door - 0.18, 0.39), V(0, door - 0.18, 0.39), V(0, door + 0.28, 0.15), shade)
  }
  beam(s, [-0.61, door - 0.17, w + 0.39], [0.61, door - 0.17, w + 0.39], 0.052)
  if (camp && !far) {
    for (let i = 0; i < 9; i++) {
      const a = (i * 2 * Math.PI) / 9,
        x = 0.39 * Math.cos(a),
        z = 2.18 + 0.39 * Math.sin(a)
      s.sweep(
        [
          [x, -0.08, z, 0.15],
          [x, 0.13, z, 0.131],
          [x, 0.17, z, 0.025],
        ],
        0x665953,
        5,
        0.16,
      )
    }
    for (const d of [-1, 1])
      beam(s, [0.21, 0.06, 2.18 + 0.21 * d], [-0.21, 0.17, 2.18 - 0.21 * d], 0.069, 0x573326)
  }
  return s.mesh(true)
}
export function grain() {
  const s = new Shape()
  for (let i = -3; i <= 3; i++)
    for (let j = -6; j <= 6; j++) {
      const x = i * 0.53,
        z = j * 0.26,
        h = 0.64 + Math.sin(i * 7 + j) * 0.14
      s.tri(
        new Vector3(x - 0.21, -0.02, z),
        new Vector3(x + 0.21, -0.02, z),
        new Vector3(x + 0.06, h, z + 0.12),
        0x698137,
        0xe7ba55,
      )
      s.tri(
        new Vector3(x, -0.02, z - 0.15),
        new Vector3(x, -0.02, z + 0.15),
        new Vector3(x - 0.13, h * 0.82, z),
        0x719035,
        0xffda63,
      )
    }
  return s.mesh().rotateY(Math.PI / 4)
}
