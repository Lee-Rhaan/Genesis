import { Vector3 as V } from 'three'
import type { Plot } from '../sim/society'
import type { Island } from '../world/island'
import { beam } from './architecture'
import { Fabric } from './fabric'
import type { Stagecraft } from './stagecraft'

// Local building traditions describe how to realise an available design, never
// granting extra floor area, stoneworking or a newer technology.
type Tradition = 'Clay' | 'Reed' | 'Cedar' | 'Ridge' | 'Wattle'
export function tradition(map: Island, b: Plot, group: number): Tradition {
  const { x, z } = b
  const h = map.height(x, z),
    wet = map.wet(x, z)
  if (h > 14 || map.temperature(x, z) < 0.265) return 'Ridge'
  if (h < 3.75 || map.fresh(x, z) || wet > 0.773) return 'Reed'
  if (wet < 0.312) return 'Clay'
  if (wet > 0.531 || group % 3 === 0) return 'Cedar'
  return 'Wattle'
}
const oak = 0x603928,
  ash = 0x996242,
  basalt = 0x786452,
  sand = 0xddb985,
  straw = 0xc39956,
  chalk = 0xf2d099
function clay(f: Fabric, v: number, far: boolean) {
  const c = [0xe2ad7c, 0xc4865c, 0xd6a57c][v]
  f.box(0, -0.58, 0, 3.46, 0.9, 3.14, basalt)
  f.box(0, 0.26, 0, 3.28, 1.92, 2.96, c)
  f.box(0, 2.13, 0, 3.43, 0.13, 3.02, 0xaa6243)
  f.box(0, 2.251, 0, 3.35, 0.074, 2.97, sand)
  for (let j = 0; j < 4; j++) {
    const r = j % 2 ? 1.662 : 1.497
    f.facade(j, 0, 0.37, r, 3, 0.151, 0xa95d41)
    for (const i of [-1, 1]) f.facade(j, i * 1.06, 1.114, r, 0.424, 0.497, 0x523020)
  }
  for (const side of [-1, 1]) {
    f.box(side * 1.474, 1.977, -0.191, 0.269, 0.511, 2.63, c)
    f.box(side * 1.474, 2.452, -0.191, 0.311, 0.125, 2.77, chalk)
    if (!far) {
      for (let j = 0; j < 6; j++) {
        const z = j * 0.448 - 1.139
        beam(f, [side * 1.606, 2.061, z], [side * 1.817, 2.061, z], 0.068, oak)
      }
      f.box(side * 1.07, 1.007, 1.524, 0.524, 0.072, 0.127, sand)
      f.box(side * 1.07, 1.625, 1.524, 0.524, 0.085, 0.127, ash)
      f.box(side * 1.07, 1.088, 1.518, 0.041, 0.568, 0.069, oak)
    }
  }
  const x = v === 1 ? -0.783 : 0.729
  f.sweep(
    [
      [x, 2.21, -0.479, 0.734],
      [x, 2.51, -0.479, 0.632],
      [x, 2.94, -0.479, 0.32],
      [x, 3.067, -0.479, 0.047],
    ],
    chalk,
    9,
  )
}
function gabled(f: Fabric, t: Tradition, v: number, far: boolean) {
  const ridge = t === 'Ridge',
    dock = t === 'Reed'
  const y = dock ? 0.578 : 0.268
  const wall = dock ? straw : ridge ? 0xc3a281 : 0xe5bf83
  const roof = ridge ? 0x524a45 : dock ? 0x917845 : v === 0 ? 0x78442f : 0x8f572f
  const height = y + 1.717,
    peak = height + (ridge ? 1.26 : 0.872)
  if (!dock) f.box(0, -0.64, 0, 3.32, y + 0.65, 3.293, basalt)
  for (const j of [-1, 1])
    for (const i of [-1, 1]) {
      f.box(i * 1.48, -0.62, j * 1.488, 0.201, height + 0.713, 0.201, oak)
      if (!far) {
        f.box(i * 1.49, 0.391, j * 1.489, 0.257, 0.133, 0.257, ash)
        f.box(i * 1.49, height - 0.18, j * 1.482, 0.31, 0.117, 0.317, ash)
      }
    }
  f.box(0, y - 0.137, 0, 3.246, 0.169, 3.227, ash)
  f.box(0, y, 0, 3.017, 1.72, 2.941, wall)
  f.roof(1.858, 1.878, height, peak - height, wall, roof)
  for (const i of [-1, 1]) {
    f.box(0, height - 0.06, i * 1.496, 3.42, 0.122, 0.145, oak)
    f.box(i * 1.524, height - 0.068, 0, 0.141, 0.149, 3.367, oak)
    f.box(0, height - 0.02, i * 1.517, 0.093, peak - height + 0.04, 0.146, oak)
    f.box(i * 1.032, y + 0.65, 1.501, 0.464, 0.588, 0.094, 0x452c22)
    f.box(i * 1.529, y + 0.719, 0.057, 0.09, 0.552, 0.935, 0x4c3426)
    if (far) continue
    for (let j = 0; j < 5; j++) {
      const z = j * 0.722 - 1.487
      beam(f, [i * 1.907, height - 0.061, z], [0, peak + 0.022, z], 0.042, v % 2 ? 0xb1783b : 0x5b3f2c)
    }
    for (let j = 0; j < 5; j++) {
      const u = j * 0.174 + 0.127
      f.box(
        i * u * 1.85,
        height + (peak - height) * (1 - u) - 0.035,
        0,
        0.184,
        0.082,
        3.812,
        j % 2 ? roof : 0x764226,
      )
    }
    beam(f, [i * 0.61, y + 0.16, 1.496], [i * 1.404, height - 0.141, 1.496], 0.048, ash)
    f.box(i * 1.032, y + 0.637, 1.564, 0.58, 0.066, 0.137, oak)
    f.box(i * 1.032, y + 1.226, 1.564, 0.58, 0.066, 0.137, oak)
    f.box(i * 1.032, y + 0.653, 1.553, 0.051, 0.596, 0.057, ash)
    for (const z of [-1.04, -0.36, 0.364, 1.05]) f.box(i * 1.564, y, z, 0.137, 1.748, 0.073, oak)
  }
  if (ridge) {
    f.box(1.074, y, -0.974, 0.554, 3.11, 0.494, basalt)
    f.box(1.074, y + 3.031, -0.974, 0.65, 0.171, 0.603, 0x98765b)
  } else if (!far) {
    for (const i of [-1, 1])
      beam(f, [i * 0.24, peak - 0.054, 1.622], [-i * 0.268, peak + 0.335, 1.85], 0.057, oak)
  }
}
export function cottage(t: Tradition, v: number, far: boolean) {
  const f = new Fabric()
  const dock = t === 'Reed'
  const y = dock ? 0.578 : 0.268
  if (t === 'Clay') clay(f, v, far)
  else gabled(f, t, v, far)
  const cloth = [0xa04f38, 0x3f7b74, 0xb27b33][v]
  f.box(0, y, 1.509, 0.861, 1.525, 0.061, 0x3b271d)
  f.box(0, y + 1.497, 1.568, 1.094, 0.127, 0.134, ash)
  for (const sign of [-1, 1]) {
    f.box(sign * 0.438, y, 1.562, 0.092, 1.511, 0.082, oak)
    f.tri(
      new V(sign * 0.44, y + 0.067, 1.584),
      new V(sign * 0.421, y + 1.495, 1.584),
      new V(sign * 0.043, y + 1.482, 1.598),
      cloth,
    )
    f.box(sign * 0.664, -0.369, 2.066, 0.074, 1.756 + y, 0.094, oak)
    beam(f, [sign * 0.675, y + 1.353, 2.062], [sign * 0.67, y + 1.601, 1.528], 0.047, ash)
  }
  for (let j = 0; j < 5; j++) {
    const x = j * 0.299 - 0.759
    f.quad(
      new V(x, y + 1.67, 1.454),
      new V(x + 0.301, y + 1.67, 1.454),
      new V(x + 0.301, y + 1.418, 2.12),
      new V(x, y + 1.418, 2.12),
      j % 2 ? chalk : cloth,
    )
  }
  for (let j = 0; j < (dock ? 4 : 2); j++)
    f.box(0, -0.45, 1.663 + j * 0.173, 1.186, 0.465 + y - j * 0.149, 0.24, j % 2 ? ash : oak)
  return f.mesh()
}
// One bounded accessory kit per building period. These are details of occupied
// buildings, separate from the society's stored condition and project phase.
function shade(f: Fabric) {
  for (const x of [-1.236, 1.236]) {
    f.box(x, -0.143, 0, 0.116, 1.927, 0.115, oak)
    f.box(x, 0.034, 0, 0.192, 0.535, 0.189, basalt)
    f.box(x, 1.633, 0, 0.2, 0.158, 0.163, ash)
    beam(f, [x, 1.388, 0], [x * 0.66, 1.768, 0], 0.069, oak)
    beam(f, [x, 1.716, 0], [x, 2.237, -1.33], 0.056, oak)
  }
  f.box(0, 1.728, 0, 2.858, 0.1, 0.092, oak)
  for (let j = 0; j < 9; j++) {
    const x = j * 0.316 - 1.431
    f.quad(
      new V(x, 1.829, 0.074),
      new V(x + 0.323, 1.829, 0.074),
      new V(x + 0.323, 2.261, -1.34),
      new V(x, 2.261, -1.34),
      j % 2 ? 0xffedbb : 0xbbb8ac,
    )
    f.tri(
      new V(x, 1.83, 0.077),
      new V(x + 0.318, 1.83, 0.077),
      new V(x + 0.149, 1.723, 0.134),
      j % 2 ? 0xffedbb : 0x966e42,
    )
  }
}
function arcade(f: Fabric) {
  for (const side of [-1, 1]) {
    const x = side * 1.187
    f.sweep(
      [
        [x, 0.047, 0, 0.197],
        [x, 0.525, 0, 0.166],
        [x, 0.557, 0, 0.106],
        [x, 2.078, 0, 0.089],
        [x, 2.109, 0, 0.212],
        [x, 2.208, 0, 0.21],
      ],
      0xe5cca3,
      8,
    )
    beam(f, [x, 0.61, -0.124], [x, 0.66, -0.42], 0.073, basalt)
  }
  f.box(0, 2.153, -0.18, 2.85, 0.149, 0.719, 0xc4985f)
  f.box(0, 2.29, -0.18, 2.977, 0.073, 0.842, 0xf8e0a9)
  f.tri(new V(-1.25, 2.358, 0.123), new V(0, 2.73, 0.123), new V(1.25, 2.358, 0.123), 0x8b483a)
  for (const side of [-1, 1]) beam(f, [side * 1.371, 2.352, 0.141], [0, 2.743, 0.141], 0.054, 0xead6a9)
}
function veranda(f: Fabric) {
  f.box(0, 0, 0, 2.47, 0.135, 0.674, basalt)
  for (const z of [-0.27, 0.277]) f.box(0, 0.685, z, 2.41, 0.064, 0.046, 0x384541)
  for (let j = 0; j < 12; j++) f.box(-1.19 + j * 0.217, 0.129, 0.272, 0.043, 0.59, 0.057, 0x324b51)
  for (const x of [-1.074, 1.074]) {
    beam(f, [x, -0.51, -0.236], [x, 0.044, 0.213], 0.056, 0x53453d)
    f.box(x, 0.14, 0, 0.082, 0.769, 0.068, 0x374a54)
  }
}
function ruins(f: Fabric, phase: number) {
  const old = phase === 2
  const masonry = phase === 0 ? 0x684d3d : 0x827866
  f.box(0, -0.826, 0, 3.272, 0.976, 3.277, 0x72665b)
  for (let i = 0; i < 6; i++) {
    const h = old ? 0.181 : 0.35 + (0.86 + 0.74 * Math.cos(4.27 * i))
    const x = i * 0.528 - 1.354
    f.box(x, 0.14, -1.437, 0.515, h, 0.312, masonry)
    f.box(1.491, 0.14, x, 0.302, Math.max(0.17, h * 0.71), 0.496, masonry)
    if (i < 3 || i === 5) f.box(x, 0.145, 1.447, 0.517, h * 0.317, 0.31, masonry)
    f.sweep(
      [
        [x, 0.081, Math.cos(i) * 0.81, 0.41],
        [x + 0.1, 0.283, Math.cos(i) * 0.85, 0.289],
        [x, 0.476, Math.cos(i) * 0.85, 0.038],
      ],
      0x978b79,
      5,
      0.16,
    )
  }
  if (!old) {
    beam(f, [-1.46, 0.15, -1.32], [-1.47, 1.38, -1.23], 0.098, masonry)
    beam(f, [-1.46, 1.36, -1.31], [-1.44, 0.32, 0.721], 0.11, 0x554136)
  }
  if (phase > 0)
    for (let j = 0; j < 9; j++) {
      const z = Math.sin(j * 3.248) * 1.3
      const x = Math.cos(j * 2.71) * 1.35
      f.sweep(
        [
          [x, 0.135, z, 0.206],
          [x, 0.296, z, 0.361],
          [x, 0.544, z, 0.058],
        ],
        j % 2 ? 0x627c3a : 0x648452,
        5,
        0.12,
      )
    }
}
export function remnant(k: Stagecraft, p: Plot, y: number) {
  const age = (k.tick - (p.abandoned ?? k.tick)) / 21600
  const step = age >= 45 ? 2 : age >= 4 ? 1 : 0
  k.stamp('ruin' + step, (f) => ruins(f, step), p.x, y, p.z, 0xffffff, Math.sin(p.x + p.z) * 2.628)
}
export function surround(
  k: Stagecraft,
  p: Plot,
  y: number,
  yaw: number,
  level: number,
  v: number,
  tint: number,
) {
  const { x, z } = p
  const a = Math.sin(yaw),
    b = Math.cos(yaw)
  if (level <= 1 && p.kind === 'Hut' && v === 0)
    k.stamp('shade', shade, x + 2.112 * a, y, z + 2.112 * b, tint, yaw, 0.758, 0.868, 0.623)
  if (p.kind !== 'House' && p.kind !== 'Hut') return
  if (level === 2 && v !== 1)
    k.stamp('shade', shade, x + 2.114 * a, y, z + 2.114 * b, tint, yaw, 0.975, 0.931, 0.664)
  if (level === 3 && v !== 0)
    k.stamp('arcade', arcade, x + 1.993 * a, y, z + 1.993 * b, 0xffffff, yaw, 0.826, 0.818, 0.918)
  if (level >= 4 && level <= 6 && v !== 2)
    k.stamp('veranda', veranda, x + 1.816 * a, y + 1.893, z + 1.816 * b, 0xffffff, yaw)
}
