import { Vector3 as V } from 'three'
import { Shape } from './shape'
import type { Structure } from '../sim/society'

const chalk = 0xe4d0aa,
  gold = 0xe19c39,
  slate = 0x3d5154,
  copper = 0x439085,
  basalt = 0x697783
export function landmark(kind: Structure) {
  const s = new Shape()
  function tower(y: number, h: number, w: number, t: number, c: number, x = 0, z = 0, n = 8) {
    s.sweep(
      [
        [x, y, z, w],
        [x, y + h, z, t],
        [x, y + h + 0.002, z, 0.001],
      ],
      c,
      n,
    )
  }
  tower(-1, 1.29, 2.12, 1.91, basalt)
  if (kind === 'Temple') {
    for (let i = 0; i < 6; i++) {
      const w = 2.56 - 0.245 * i
      tower(0.28 + i * 0.53, 0.5, w, w - 0.11, i % 2 ? 0xc5975c : chalk, 0, 0, 4)
      tower(0.76 + i * 0.53, 0.07, w - 0.1, w - 0.09, slate, 0, 0, 4)
    }
    for (let i = 0; i < 10; i++) tower(0.31 + i * 0.3, 0.31, 0.43, 0.43, chalk, 0, 2.29 - 0.144 * i, 4)
    for (const x of [-0.53, 0.53])
      for (const z of [-0.53, 0.53]) tower(3.45, 1, 0.14, 0.11, 0x9c5431, x, z)
    tower(4.42, 0.9, 1.39, 0.18, copper, 0, 0, 4)
    tower(5.24, 0.91, 0.18, 0.01, gold)
  } else if (kind === 'Launchpad') {
    tower(0.23, 0.38, 2, 1.94, slate)
    tower(0.26, 6.68, 0.33, 0.21, basalt, -1.32, 0, 4)
    for (let j = 0; j < 7; j++) tower(0.74 + j, 0.12, 0.51, 0.51, 0xb75336, -1.32, 0, 4)
  } else {
    const industry = ['Forge', 'Factory', 'Dynamo'].includes(kind)
    const h =
      kind === 'Library'
        ? 4.2
        : kind === 'Mill'
          ? 4.4
          : kind === 'Bastion'
            ? 4
            : kind === 'Observatory'
              ? 3.7
              : 2.56
    tower(0.27, h, 1.84, kind === 'Mill' ? 1.25 : 1.77, industry ? 0xb86e4f : chalk)
    tower(0.29, 0.38, 1.91, 1.91, slate)
    tower(h + 0.1, 0.2, 1.9, 1.88, slate)
    for (let j = 0; j < 12; j++) {
      const angle = (j * Math.PI) / 6,
        x = Math.sin(angle),
        z = Math.cos(angle)
      if (kind !== 'Mill')
        for (let k = 0; k < (h >= 4 ? 2 : 1); k++)
          tower(1.42 + k * 1.32, 0.64, 0.18, 0.18, 0x394b52, 1.73 * x, 1.73 * z, 6)
      if (kind === 'Bastion') tower(4.24, 0.54, 0.27, 0.27, slate, 1.56 * x, 1.56 * z, 4)
    }
    tower(0.32, 1.4, 0.38, 0.33, 0x553329, 0, 1.65, 6)
    if (kind === 'Observatory') {
      s.sweep(
        [
          [0, 4, 0, 1.67],
          [0, 4.88, 0, 1.42],
          [0, 5.48, 0, 0.83],
          [0, 5.76, 0, 0.01],
        ],
        copper,
        14,
      )
      s.sweep(
        [
          [0, 4.4, 0, 0.32],
          [0, 6.02, 2, 0.31],
          [0, 6.18, 2.25, 0.42],
        ],
        slate,
      )
    } else if (industry) {
      for (const x of [-0.85, 0.85]) {
        const top = x > 0 ? 5.5 : 6.6
        tower(2.8, top - 2.8, 0.44, 0.29, basalt, x)
        for (let j = 0; j < 2; j++) tower(top - 0.25 - j * 0.66, 0.25, 0.35, 0.35, 0xf3ccb5, x)
      }
    } else if (kind !== 'Bastion') {
      tower(
        h + 0.29,
        kind === 'Mill' ? 1.3 : 0.84,
        kind === 'Mill' ? 1.64 : 2.14,
        0.28,
        kind === 'School' ? 0x9b4425 : copper,
      )
      if (kind === 'Library') tower(h + 1, 1.8, 0.57, 0.01, gold)
    }
  }
  return s.mesh(true)
}

export function vessel() {
  const s = new Shape()
  s.sweep(
    [
      [0, 0, -2.4, 0.02],
      [0, 0.04, -1.7, 0.79, 0.5],
      [0, 0.05, 0.32, 0.93, 0.54],
      [0, 0.24, 1.67, 0.59, 0.44],
      [0, 0.4, 2.52, 0.02],
    ],
    0x82412a,
    10,
  )
  s.sweep(
    [
      [0, 0.19, 0, 0.09],
      [0, 4.59, 0, 0.04],
    ],
    0x643b21,
  )
  for (let j = 0; j < 6; j++) {
    const p = (k: number, i: number) =>
      new V(
        -0.45 * k * (1 - i / 7),
        0.77 + i * 0.59,
        0.46 * Math.sin((i * Math.PI) / 6) - k * (1 - i / 7),
      )
    const c = j === 4 ? 0xb84c32 : 0xfaf1c8
    s.tri(p(0, j), p(1, j), p(1, j + 1), c)
    s.tri(p(0, j), p(1, j + 1), p(0, j + 1), c)
  }
  s.tri(new V(0.1, 1, 0.15), new V(0.2, 0.84, 2.18), new V(0.06, 3.71, 0.1), 0xfbe1ad)
  s.tri(new V(0, 4.6, 0), new V(0, 4.16, 0), new V(0.18, 4.3, -1.21), 0xcd5332)
  return s.mesh()
}
export function plane() {
  const s = new Shape()
  s.sweep(
    [
      [0, 0, -2.6, 0.05],
      [0, 0, -0.2, 0.38],
      [0, 0.04, 1.45, 0.4],
      [0, 0, 2.25, 0.04],
    ],
    0xd9e6ea,
    9,
  )
  s.sweep(
    [
      [-3.6, 0, -0.5, 0.04],
      [-0.2, 0.07, 0.12, 0.14, 0.65],
      [0.2, 0.07, 0.12, 0.14, 0.65],
      [3.6, 0, -0.5, 0.04],
    ],
    0x78a0b0,
  )
  for (const sign of [-1, 1]) {
    s.sweep(
      [
        [sign * 1.31, -0.19, -0.67, 0.16],
        [sign * 1.31, -0.19, 0.55, 0.23],
        [sign * 1.31, -0.19, 0.7, 0.15],
      ],
      0xe99e43,
      9,
    )
    s.sweep(
      [
        [sign * 1.31, -0.19, 0.7, 0.15],
        [sign * 1.31, -0.19, 0.72, 0.11],
        [sign * 1.31, -0.19, 0.73, 0.01],
      ],
      0x213448,
      8,
    )
    s.tri(new V(0, 0, -2.47), new V(sign * 1.38, 0.02, -2.54), new V(0, 0.13, -1.46), 0xfea446)
    s.tri(
      new V(sign * 3.6, 0, -0.48),
      new V(sign * 3.6, 0.41, -0.74),
      new V(sign * 3.3, 0, -0.26),
      0xeb733a,
    )
  }
  s.sweep(
    [
      [0, 0.29, 0.84, 0.104],
      [0, 0.28, 1.14, 0.271],
      [0, 0.24, 1.62, 0.15],
    ],
    0x264968,
    10,
  )
  s.tri(new V(0, 0, -2.45), new V(0, 0.98, -2.6), new V(0, 0, -1.35), 0xd84e2f)
  return s.mesh()
}
