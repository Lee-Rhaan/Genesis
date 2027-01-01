import { Vector3 } from 'three'
import type { Structure } from '../sim/society'
import { Shape } from './shape'
import { landmark } from './landmarks'
import { projects } from '../sim/age'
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
export function building(kind: Structure) {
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
  const large = kind === 'Hall' || kind === 'Market',
    store = kind === 'Granary'
  const h = camp ? 0.42 : large ? 2.6 : kind === 'Hut' ? 1.54 : 1.98
  const w = camp ? 1.34 : large ? 1.98 : 1.55
  const count = large ? 8 : 12
  const roof =
    kind === 'House' || large ? 0x9e4326 : kind === 'Workshop' ? 0x523e37 : camp ? 0xd5ab79 : 0xb97738
  s.sweep(
    [
      [0, -0.94, 0, w * 1.11],
      [0, 0.26, 0, w * 1.08],
      [0, 0.36, 0, w],
      [0, h, 0, w * 0.93],
    ],
    camp ? 0xa68466 : 0xeaca90,
    count,
    0.025,
    (i, j, _y, c) => {
      if (i < 2) c.set(0x766459)
      c.multiplyScalar(0.84 + 0.13 * Math.sin(j * 18) + i * 0.05)
    },
  )
  const apex = h + (camp ? 2.07 : large ? 1.96 : 1.5)
  s.sweep(
    [
      [0, h - 0.19, 0, w * 0.94],
      [0, h - 0.25, 0, w + 0.37],
      [0, h - 0.05, 0, w + 0.33],
      [0, h + 0.32, 0, w * 0.83],
      [0, apex - 0.16, 0, 0.24],
      [0, apex, 0, 0.06],
    ],
    roof,
    count * 2,
    0.036,
    (i, j, _y, c) => c.multiplyScalar((i === 0 ? 0.31 : i === 1 ? 0.61 : 1) + 0.16 * Math.cos(j * 2.8)),
  )
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count,
      x = Math.sin(a) * w,
      z = Math.cos(a) * w
    beam(s, [x, -0.31, z], [x, h - 0.13, z], 0.081)
    if (!camp && i % 2 === 0) beam(s, [x * 1.17, h - 0.11, z * 1.17], [0, apex, 0], 0.043, 0x95562e)
  }
  beam(s, [0, apex - 0.19, 0], [0, apex + 0.36, 0], 0.09)
  const door = camp ? 1.31 : 1.48
  s.sweep(
    [
      [0, 0.04, w + 0.02, 0.48, 0.17],
      [0, door - 0.26, w + 0.02, 0.46, 0.19],
      [0, door, w + 0.02, 0.28, 0.16],
      [0, door + 0.07, w + 0.02, 0.02],
    ],
    0x362722,
    9,
  )
  for (const sign of [-1, 1]) {
    beam(s, [sign * 0.44, 0, w + 0.16], [sign * 0.37, door, w + 0.16], 0.068)
    if (!camp) beam(s, [sign * w, 0.78, 0], [sign * w, 1.31, 0], 0.235, 0x402619)
    if (store || kind === 'Market' || kind === 'Workshop')
      s.sweep(
        [
          [sign * 0.86, -0.14, w, 0.29],
          [sign * 0.86, 0.39, w, 0.38],
          [sign * 0.86, 0.83, w, 0.18],
          [sign * 0.86, 0.9, w, 0.01],
        ],
        0xa05837,
      )
  }
  beam(s, [-0.46, door, w + 0.15], [0.46, door, w + 0.15], 0.071)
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
export function settler(variant = 0, age = 0) {
  const s = new Shape(),
    skin = [0xe6a581, 0x9c6549, 0xcf8868, 0xb87f5d][variant]
  for (const side of [-1, 1]) {
    const x = side * 0.124
    s.sweep(
      [
        [x, 0.01, 0.06, 0.094, 0.16],
        [x, 0.065, 0.06, 0.095, 0.159],
        [x, 0.12, 0.018, 0.082],
        [x, 0.25, 0, 0.089],
        [x, 0.37, 0.035, 0.077],
        [x, 0.56, 0.012, 0.104],
        [x, 0.72, 0, 0.099],
      ],
      age >= 2 ? 0x203954 : age ? 0x5b4643 : 0x442d29,
      7,
    )
    s.sweep(
      [
        [side * 0.21, 1.12, 0, 0.084],
        [side * 0.25, 1.05, 0.004, 0.085],
        [side * 0.265, 0.94, -0.01, 0.064],
        [side * 0.27, 0.897, 0.017, 0.066],
        [side * 0.269, 0.81, 0.092, 0.052],
        [side * 0.267, 0.773, 0.107, 0.055],
        [side * 0.27, 0.726, 0.139, 0.031],
      ],
      skin,
      8,
      0,
      (i, _k, _v, c) => {
        if (i < 2 + age) c.set([0xa54c2f, 0x7b5b37, 0x264663, 0x315d82][age])
      },
    )
  }
  s.sweep(
    [
      [0, 0.49, 0, 0.26, 0.2],
      [0, 0.56, 0, 0.263, 0.2],
      [0, 0.76, 0, 0.193, 0.159],
      [0, 0.825, 0, 0.184, 0.155],
      [0, 0.84, 0, 0.17, 0.14],
      [0, 1.08, 0, 0.246, 0.164],
      [0, 1.17, 0, 0.186, 0.144],
      [0, 1.21, 0, 0.09],
    ],
    [0xffe5be, 0xc6b088, 0x537392, 0xe8e6de][age],
    10,
    0,
    (j, _k, _h, c) => {
      if (j === 0 || j === 2 || j === 3) c.set(age >= 2 ? 0x183553 : 0x77452d)
      else if (j === 5 || j === 6) c.set(age >= 2 ? 0x2b4857 : 0xb34d28)
    },
  )
  s.sweep(
    [
      [0, 1.12, 0, 0.09],
      [0, 1.22, 0.044, 0.105],
      [0, 1.31, 0.02, 0.15, 0.152],
      [0, 1.49, 0, 0.164],
      [0, 1.56, 0, 0.07],
    ],
    skin,
    10,
  )
  s.sweep(
    [
      [0, 1.33, -0.083, 0.141, 0.1],
      [0, 1.45, -0.013, 0.18, 0.19],
      [0, 1.55, 0, 0.146],
      [0, 1.6, 0, 0.006],
    ],
    0x281c23,
    11,
  )
  s.sweep(
    [
      [0, 1.51, -0.1, 0.06],
      [0, 1.6, -0.11, 0.093],
      [0, 1.69, -0.1, 0.009],
    ],
    0x32252b,
  )
  s.sweep(
    [
      [0, 1.422, 0, 0.184, 0.191],
      [0, 1.464, 0, 0.181, 0.193],
    ],
    0xab512e,
    12,
  )
  for (const sign of [-1, 1]) {
    beam(s, [sign * 0.039, 1.392, 0.15], [sign * 0.106, 1.409, 0.125], 0.013, 0x311d1a)
    beam(s, [sign * 0.149, 1.33, 0], [sign * 0.159, 1.378, 0.004], 0.032, skin)
  }
  beam(s, [-0.039, 1.275, 0.166], [0.039, 1.275, 0.166], 0.008, 0x5e322c)
  for (const sign of [-1, 1])
    beam(s, [sign * 0.066, 1.358, 0.16], [sign * 0.065, 1.393, 0.16], 0.018, 0x291c1c)
  if (age >= 2) {
    // Fitted coats, buckles and a peaked cap in industrial and electrical districts.
    beam(s, [-0.14, 1.13, 0.11], [0, 0.85, 0.166], 0.017, 0xd8bc74)
    beam(s, [0.14, 1.13, 0.11], [0, 0.85, 0.166], 0.017, 0xd8bc74)
    for (let i = 0; i < 3; i++)
      beam(s, [0, 0.88 + i * 0.078, 0.158], [0, 0.88 + i * 0.078, 0.174], 0.014, 0xffca6d)
    s.sweep(
      [
        [0, 1.45, 0.05, 0.185, 0.226],
        [0, 1.48, 0.05, 0.19, 0.245],
        [0, 1.51, 0, 0.194],
        [0, 1.64, 0, 0.16],
        [0, 1.66, 0, 0.01],
      ],
      variant % 2 ? 0xdd903e : 0x305978,
      10,
    )
  } else if (age === 1) {
    s.sweep(
      [
        [0, 0.63, 0, 0.24],
        [0, 0.78, 0, 0.214],
        [0, 0.82, 0, 0.212],
      ],
      0x6c3923,
    )
    beam(s, [-0.17, 0.71, 0.124], [0.2, 1.14, 0.119], 0.037, 0x905432)
  }
  if (variant === 1 && age < 2)
    s.sweep(
      [
        [0, 1.48, 0, 0.278],
        [0, 1.54, 0, 0.26],
        [0, 1.77, 0, 0.01],
      ],
      0xe2b655,
      14,
    )
  if (variant === 2) {
    s.sweep(
      [
        [0, 1.05, 0, 0.24],
        [0, 1.15, 0, 0.255],
        [0, 1.25, 0, 0.09],
      ],
      0x385968,
    )
    s.sweep(
      [
        [0, 1.19, 0.14, 0.02],
        [0, 1.32, 0.1, 0.117],
      ],
      0x402425,
    )
  }
  if (variant === 3 && age < 2)
    s.sweep(
      [
        [0, 0.42, 0, 0.31],
        [0, 0.89, 0, 0.19],
      ],
      0xa5532b,
    )
  return s.mesh()
}
