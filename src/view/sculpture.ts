import type { BufferGeometry } from 'three'
import type { Monument } from '../sim/traditions'
import { clamp } from '../world/math'
import { beam } from './architecture'
import type { Fabric } from './fabric'
import { form } from './portrait'
import type { Stagecraft } from './stagecraft'

const gold = 0xebbe62
const jade = 0x355e60
const rock = 0xc6b08c
const pedestalTop = 2.28
function stairs(f: Fabric) {
  f.sweep(
    [
      [0, -0.61, 0, 2.72],
      [0, 0.16, 0, 2.71],
      [0, 0.168, 0, 2.31, undefined, rock],
      [0, 0.33, 0, 2.3],
      [0, 0.335, 0, 1.93, undefined, 0xe3cca4],
      [0, 0.485, 0, 1.93],
      [0, 0.49, 0, 0.001],
    ],
    0x97826a,
    12,
  )
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6
    for (let i = 0; i < 3; i++) {
      const r = 2.46 - i * 0.37
      beam(
        f,
        [Math.sin(a) * (r - 0.115), 0.167 + i * 0.163, Math.cos(a) * (r - 0.115)],
        [Math.sin(a) * (r + 0.115), 0.17 + i * 0.163, Math.cos(a) * (r + 0.115)],
        0.021,
        gold,
      )
    }
  }
}
function pedestal(f: Fabric) {
  f.box(0, 0.47, 0, 2.33, 0.18, 2.33, rock)
  f.box(0, 0.58, 0, 2.16, 0.275, 2.16, 0xe0c6a2)
  f.box(0, 0.85, 0, 1.84, 1.03, 1.84, jade)
  f.box(0, 1.83, 0, 2, 0.21, 2, 0xd4c09e)
  f.box(0, 2.017, 0, 2.14, 0.068, 2.14, gold)
  f.box(0, 2.078, 0, 2.21, 0.122, 2.21, rock)
  f.box(0, 2.19, 0, 1.76, pedestalTop - 2.19, 1.76, jade)
  for (let i = 0; i < 4; i++) {
    f.facade(i, 0, 1.076, 0.935, 1.21, 0.58, 0x272e31)
    for (let j = 0; j < 4; j++)
      f.facade(i, 0, 1.17 + j * 0.113, 0.94, 0.91 - 0.15 * Math.cos(4 * j), 0.037, gold)
    for (const r of [-1, 1]) {
      f.facade(i, r * 0.71, 0.86, 0.931, 0.064, 0.98, gold)
      f.facade(i, r * 0.78, 0.86, 0.931, 0.024, 0.98, 0xffffff)
    }
  }
  for (const z of [-0.91, 0.91])
    for (const x of [-0.91, 0.91]) {
      f.sweep(
        [
          [x, 0.85, z, 0.182],
          [x, 1.021, z, 0.097],
          [x, 1.74, z, 0.14],
          [x, 1.826, z, 0.182],
        ],
        gold,
        7,
      )
    }
}
function wings(f: Fabric) {
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = (1.22 + j * 0.29) * side,
        z = -1.215 + j * 0.26,
        y = 3.59 - j * 0.535
      f.sweep(
        [
          [x, 0.34, z, 0.249],
          [x, y - 0.64, z, 0.24],
          [x, y - 0.58, z, 0.275, undefined, gold],
          [x, y - 0.46, z, 0.267],
          [x, y - 0.4, z, 0.197, undefined, 0xffedde],
          [x, y, z, 0.015],
        ],
        0x4f7b79,
        6,
      )
    }
  }
}
function halo(f: Fabric) {
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16,
      b = a + Math.PI / 16
    const p = (u: number, r: number) => [Math.cos(u) * r, Math.sin(u) * r, 0]
    beam(f, p(a, 1.064), p(b, 1.064), 0.042, gold)
    if (i % 2 === 0) beam(f, p(a, 0.932), p(a, i % 4 ? 0.98 : 1.27), 0.064, 0xffd878)
  }
  for (const side of [-1, 1]) beam(f, [0.725 * side, -0.782, 0], [0.722 * side, -2.9, 0], 0.05, gold)
}
function frame(f: Fabric) {
  for (const j of [-1, 1]) {
    const x = j * 1.57
    for (const z of [-1.32, 1.4]) {
      beam(f, [x, 0.4, z], [x, 6.22, z], 0.077, 0x956847)
      beam(f, [x, 5.56, z], [x, 6.2, 0], 0.043)
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.82 + i * 1.64
      f.box(x, y, 0, 0.61, 0.12, 2.98, 0x906044)
      beam(f, [x, y, -1.36], [x, y + 1.69, 1.34])
      beam(f, [x, y + 1.69, -1.36], [x, y, 1.34])
    }
    beam(f, [x, 6.18, -1.5], [x, 6.18, 1.5], 0.076)
  }
  beam(f, [-1.94, 6.2, 0], [1.94, 6.2, 0], 0.103)
  for (let i = 0; i < 8; i++)
    beam(f, [1.29, 0.61 + i * 0.41, 1.437], [1.86, 0.61 + i * 0.41, 1.437], 0.042, 0xaa8256)
  for (const x of [1.28, 1.85]) beam(f, [x, 0.28, 1.452], [x, 4.12, 1.452], 0.052)
}
function block(f: Fabric) {
  f.sweep(
    [
      [0, 0, 0, 0.813, 0.45],
      [0, 1.17, 0, 0.74, 0.48],
      [0, 2.05, 0, 0.82, 0.5],
      [0, 2.56, 0, 0.726, 0.42],
      [0, 2.67, 0, 0.021, 0.011],
    ],
    0x8b8070,
    7,
    0.13,
  )
  for (const x of [-0.44, 0.44]) beam(f, [x, 1.2, 0.313], [x * 0.81, 3.92, 0], 0.023, 0x705832)
}
function stoneStock(f: Fabric) {
  for (let j = 0; j < 3; j++) f.box(0, 0.49 + j * 0.21, 1.328, 0.96 - j * 0.131, 0.19, 0.564, 0xae9781)
  f.box(-0.329, 1.12, 1.4, 0.55, 0.038, 0.06, 0x633f32)
  f.box(-0.52, 1.12, 1.4, 0.173, 0.13, 0.33, 0x424b51)
}
export function effigy(geo: BufferGeometry, i: number, b: Monument) {
  // A casting uses the subject's stored proportions, face profile, complexion,
  // hair mesh and cloak. Its pose is fixed even after the original dies.
  geo.getAttribute('legs').setXYZW(i, 0, 0, -0.241, 0.421)
  geo.getAttribute('arms').setXYZW(i, -0.216, -1.91, -1.736, -0.665)
  geo.getAttribute('spine').setXYZW(i, -0.058, 0.244, -0.013, 0.021)
  geo.getAttribute('gestureAngles').setXYZW(i, 0.118, 0.371, -0.185, 0)
  geo.getAttribute('figure').setXYZW(i, b.skin, 32, form.monument, b.shape - 0.5)
}
export function sculpture(
  k: Stagecraft,
  b: Monument,
  place: (b: Monument, y: number, size: number, yaw: number) => void,
) {
  const { x, z } = b,
    y = k.height(x, z)
  if (!k.visible(x, y + 2.88, z, 311, 5.5)) return
  const finished = b.finished !== undefined
  const yaw = Math.cos(b.id) * 0.315
  const scale = 1.96 * clamp(0.54 + 0.46 * b.height, 0.858, 1.23)
  k.label('monument' + b.id, x, y + (finished ? 3.7 : 1 + 2 * b.work), z)
  k.stamp('stairs', stairs, x, y, z, 0xffffff, yaw)
  if (b.work >= 0.18 || finished) k.stamp('pedestal', pedestal, x, y, z, 0xffffff, yaw)
  if (!finished) {
    k.stamp('stoneStock', stoneStock, x, y, z, 0xffffff, yaw)
    if (b.work > 0.112) k.stamp('sculptureFrame', frame, x, y, z, 0xffffff, yaw)
    if (b.work > 0.27 && b.work < 0.79)
      k.stamp('sculptureBlock', block, x, y + pedestalTop, z, 0xffffff, yaw)
  }
  if (finished || b.work >= 0.79) {
    place(b, y + pedestalTop, scale, yaw)
    if (finished) {
      k.stamp('wings', wings, x, y, z, 0xffffff, yaw)
      const dy = 1.46 * scale
      k.stamp(
        'corona',
        halo,
        x - 0.539 * Math.sin(yaw),
        y + pedestalTop + dy,
        z - 0.539 * Math.cos(yaw),
        0xffffff,
        yaw,
        1,
        dy / 2.89,
        1,
      )
    }
  }
}
