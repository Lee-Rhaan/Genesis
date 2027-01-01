import type { Grave, Household } from '../sim/lives'
import type { Society } from '../sim/society'
import { clamp, mix } from '../world/math'
import { beam } from './architecture'
import type { Fabric } from './fabric'
import type { Stagecraft } from './stagecraft'

const brass = 0xd8ad57
function petals(f: Fabric, x: number, y: number, z: number, c: number) {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4
    f.sweep(
      [
        [x, y, z, 0.009],
        [x + 0.065 * Math.sin(a), y + 0.037, z + 0.065 * Math.cos(a), 0.043],
        [x + 0.08 * Math.sin(a), y + 0.05, z + 0.08 * Math.cos(a), 0.001],
      ],
      i === 4 ? brass : c,
      4,
    )
  }
}
function wreath(f: Fabric) {
  for (let i = 0; i < 7; i++) {
    const x = Math.sin((6.28 * i) / 7),
      z = Math.cos((6.28 * i) / 7)
    beam(f, [x * 0.12, 0, z * 0.055], [x * 0.22, 0.19 + 0.05 * z, z * 0.07], 0.021, 0x545a2e)
    petals(f, 0.22 * x, 0.19 + 0.05 * z, z * 0.07, i % 2 === 1 ? 0xe59272 : 0xffecc9)
  }
}
function mound(f: Fabric) {
  f.sweep(
    [
      [0, -0.25, 0, 0.43, 0.79],
      [0, 0.069, 0, 0.372, 0.68],
      [0, 0.127, 0, 0.26, 0.56],
      [0, 0.154, 0, 0.02, 0.03],
    ],
    0x846147,
    8,
    0.12,
  )
}
function marker(f: Fabric, kind: number) {
  f.box(0, -0.27, 0, 0.64, 0.52, 0.36, 0x807465)
  f.box(0, 0.22, 0, 0.71, 0.091, 0.43, 0xada18e)
  if (kind === 0) {
    f.sweep(
      [
        [0, 0.28, 0, 0.27, 0.13],
        [0, 0.74, 0, 0.248, 0.118],
        [0, 0.86, 0, 0.18, 0.109],
        [0, 0.958, 0, 0.012, 0.053],
      ],
      0xbaad95,
      8,
      0.045,
    )
  } else {
    f.sweep(
      [
        [0, 0.28, 0, 0.27],
        [0, 0.92, 0, 0.176],
        [0, 0.958, 0, 0.247],
        [0, 1.014, 0, 0.206],
        [0, 1.28, 0, 0.001],
      ],
      kind === 1 ? 0x8d9794 : 0xc1af87,
      kind === 1 ? 6 : 4,
    )
    f.box(0, 0.83, 0, 0.384, 0.061, 0.37, brass)
  }
  f.box(0, 0.447, 0.133, 0.213, 0.214, 0.036, 0x625347)
  f.box(0, 0.541, 0.159, 0.146, 0.036, 0.02, brass)
  f.box(0, 0.487, 0.159, 0.094, 0.025, 0.02, brass)
}
function bier(f: Fabric) {
  for (const sign of [-1, 1]) beam(f, [sign * 0.288, 0, -1.13], [sign * 0.288, 0, 1.13], 0.04, 0x7f4e34)
  f.box(0, -0.014, 0, 0.596, 0.075, 1.68, 0x442c28)
  f.sweep(
    [
      [0, 0.051, 0, 0.37, 0.9],
      [0, 0.19, 0, 0.286, 0.84],
      [0, 0.32, 0, 0.11, 0.56],
      [0, 0.344, 0, 0.01, 0.02],
    ],
    0xefe0bc,
    8,
  )
  f.box(0, 0.06, 0, 0.29, 0.29, 0.038, brass)
  f.box(0, 0.092, 0, 0.14, 0.261, 1.34, 0xa65537)
  petals(f, 0, 0.356, 0.14, 0xffcf53)
  petals(f, 0.081, 0.351, 0.022, 0xfffcf1)
}
function candle(f: Fabric) {
  f.box(0, -0.19, 0, 0.135, 0.32, 0.13, 0x675147)
  f.box(0, 0.132, 0, 0.086, 0.128, 0.081, 0xffdd9d)
}
// The bearer follows the lead mourner's stored path, even if an earlier
// destination has been abandoned since the funeral began.
function funeral(k: Stagecraft, g: Society, d: Grave) {
  const p = clamp((k.tick - d.since) / Math.max(1, d.duration))
  const vigil = d.stage === 'Vigil',
    burial = d.stage === 'Burial'
  const path = d.path.length ? d.path : [g, d]
  const u = clamp(vigil ? 0 : burial ? 1 : p * 1.3) * (path.length - 1)
  const i = Math.max(0, Math.min(path.length - 2, Math.floor(u)))
  const a = path[i],
    b = path[i + 1] ?? a
  const x = mix(a.x, b.x, u - i),
    z = mix(a.z, b.z, u - i)
  const yaw = Math.atan2(b.x - a.x, b.z - a.z)
  const floor = k.height(x, z)
  if (!k.visible(x, floor + 1, z, 113)) return
  const h = burial ? 0.95 - 1.43 * p : vigil ? 0.31 : 1.03 + 0.026 * Math.cos(4 * k.t)
  k.label('grave' + d.id, x, floor + Math.max(0.37, h), z)
  if (h > -0.365) k.stamp('bier', bier, x, floor + h, z, 0xffffff, yaw)
  if (vigil || burial) {
    for (const side of [-1, 1]) {
      const xx = x + Math.cos(yaw) * side * 0.46 + Math.sin(yaw) * 0.91,
        zz = z - Math.sin(yaw) * side * 0.46 + Math.cos(yaw) * 0.91
      const y = k.height(xx, zz)
      k.stamp('wax', candle, xx, y, zz, 0xffffff)
      k.spark(xx, y + 0.304, zz, 0xffb042, 0.074, 1.18 + 0.22 * Math.cos(k.t * 4.7 + side))
    }
  }
}
function headstone(k: Stagecraft, d: Grave) {
  const { x, z } = d,
    y = k.height(x, z)
  if (!k.visible(x, y + 0.65, z, 117)) return
  const phase = clamp((k.tick - d.since) / Math.max(1, d.duration))
  const progress = d.stage === 'Burial' ? clamp((phase - 0.56) * 2.4) : 1
  const kind = d.custom === 'Civic memorial' ? 2 : d.custom === 'Stone vigil' ? 1 : 0
  if (!progress) return
  const disturb = d.stage === 'Stirring' || d.stage === 'Rising'
  const open = d.stage === 'Returned' || d.stage === 'Rising'
  const yaw = 0.172 * Math.sin(d.id)
  k.label('grave' + d.id, x, y + 0.54, z)
  k.stamp(
    'mound',
    mound,
    x,
    y,
    z,
    open ? 0x55453d : d.stage === 'Restored' ? 0x8eac65 : 0xffffff,
    yaw,
    1,
    progress,
    1,
  )
  const x0 = x - 0.5 * Math.sin(yaw),
    z0 = z - 0.5 * Math.cos(yaw)
  k.stamp(
    'memorial' + kind,
    (f) => marker(f, kind),
    x0,
    k.height(x0, z0) - 0.67 * (1 - progress),
    z0,
    open ? 0x999a97 : 0xffffff,
    yaw,
    1,
    1,
    1,
    open ? -0.32 : 0,
  )
  if (d.visits > 0 || d.stage === 'Restored')
    k.stamp('wreath', wreath, x, y + 0.14, z, d.stage === 'Restored' ? 0xb6f197 : 0xffffff, yaw)
  if (disturb) {
    k.band(x, y + 0.21, z, 0x72dea1, 0.78, k.t * 0.6, 0, 0, true)
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4,
        v = (k.t * 0.65 + j * 0.3819) % 1
      k.spark(
        x + 0.31 * Math.sin(a),
        y + 0.21 + Math.sin(v * Math.PI) * 0.585,
        z + 0.48 * Math.cos(a),
        0xa0ffd1,
        0.028,
        1.8,
      )
    }
  }
}
function bower(f: Fabric) {
  for (const sign of [-1, 1]) {
    f.sweep(
      [
        [1.31 * sign, -0.4, -0.49, 0.11],
        [1.27 * sign, 1.98, -0.49, 0.083],
        [0.95 * sign, 2.38, -0.49, 0.067],
        [0, 2.68, -0.49, 0.052],
      ],
      0x805938,
      6,
    )
    for (let i = 0; i < 7; i++) {
      const x = sign * (i < 2 ? 1.29 : 1.16 - (i - 2) * 0.247),
        y = i < 2 ? 1.74 + 0.26 * i : 2.703 - Math.abs(x) * 0.362
      f.sweep(
        [
          [x, y - 0.108, -0.47, 0.035],
          [x, y, -0.47, 0.165],
          [x, y + 0.173, -0.47, 0.006],
        ],
        0x638441,
        7,
      )
      petals(f, x, y, -0.37, i % 2 ? 0xf4896a : 0xffedb5)
    }
  }
}
export function familyScenes(k: Stagecraft, g: Society, kin: Household) {
  for (const d of kin.graves) {
    if (d.stage === 'Vigil' || d.stage === 'Procession' || d.stage === 'Burial') {
      funeral(k, g, d)
      if (d.stage !== 'Burial') continue
    }
    headstone(k, d)
  }
  const ceremony = kin.ceremony
  if (!ceremony || k.tick < ceremony.since || k.tick >= ceremony.until) return
  const { x, z } = ceremony.site,
    y = k.height(x, z)
  if (!k.visible(x, y + 1, z, 80)) return
  if (ceremony.activity.startsWith('Wedding')) {
    k.stamp('bower', bower, x, y, z, 0xffffff)
    for (let j = 0; j < 15; j++) {
      const v = (k.t * 0.196 + j * 0.461) % 1
      k.stamp(
        'petal',
        (f) => f.box(0, -0.006, 0, 0.052, 0.018, 0.072, 0xffdab6),
        x + 1.21 * Math.sin(4 * j + v),
        y + 2.37 * (1 - v) + 0.034,
        z + 0.28 * Math.sin(5 * j + v * 2),
        j % 2 ? 0xff9c8c : 0xffffff,
        k.t + j,
        1,
        1,
        1,
        6 * v,
        3 * v,
      )
    }
  } else k.stamp('wreath', wreath, x, y, z, 0xffffff)
}
