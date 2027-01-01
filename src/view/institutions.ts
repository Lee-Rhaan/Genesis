import { Vector3 } from 'three'
import type { Plot } from '../sim/society'
import type { Myth, Relic } from '../sim/traditions'
import { beam } from './architecture'
import type { Fabric } from './fabric'
import { hand, type Motion } from './gesture'
import { halo } from './manifestations'
import type { Stagecraft } from './stagecraft'

const gilt = 0xf2bd5b,
  ink = 0x20374a,
  marble = 0xe9d4a9,
  copper = 0x397876
function cupola(f: Fabric) {
  f.sweep(
    [
      [0, -0.49, 0, 0.805],
      [0, 0.53, 0, 0.785],
      [0, 0.54, 0, 0.636],
      [0, 3.84, 0, 0.568],
      [0, 3.89, 0, 0.828],
      [0, 4.03, 0, 0.899, undefined, gilt],
      [0, 4.24, 0, 0.793, undefined, marble],
      [0, 4.33, 0, 0.648],
      [0, 5.55, 0, 0.645, undefined, ink],
      [0, 5.61, 0, 0.817, undefined, gilt],
      [0, 5.72, 0, 0.98],
      [0, 6.14, 0, 0.636, undefined, copper],
      [0, 6.92, 0, 0.386],
      [0, 7.89, 0, 0.108],
      [0, 8.41, 0, 0.031, undefined, gilt],
    ],
    marble,
    8,
  )
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4,
      x = Math.sin(a),
      z = Math.cos(a)
    beam(f, [0.674 * x, 4.26, 0.674 * z], [0.635 * x, 5.58, 0.635 * z], 0.071, marble)
    beam(f, [0.972 * x, 5.687, 0.972 * z], [0.623 * x, 6.133, 0.623 * z], 0.042, gilt)
    beam(f, [0.623 * x, 6.133, 0.623 * z], [0.096 * x, 7.884, 0.096 * z], 0.042, gilt)
    for (let i = 0; i < 2; i++) {
      const y = 1.23 + i * 1.26
      beam(f, [0.594 * x, y, 0.594 * z], [0.575 * x, y + 0.512, 0.575 * z], 0.075, ink)
    }
  }
}
function prism(f: Fabric) {
  f.sweep(
    [
      [0, -0.695, 0, 0.008],
      [0, -0.203, 0, 0.418],
      [0, 0.294, 0, 0.418],
      [0, 0.793, 0, 0.008],
    ],
    0xffffff,
    6,
  )
}
function gate(f: Fabric) {
  for (const i of [-1, 1]) {
    const x = i * 0.79
    f.box(x, -0.4, 0, 0.282, 0.833, 0.397, 0xb9ab91)
    f.box(x, 0.39, 0, 0.147, 2.047, 0.21, copper)
    f.box(x, 0.51, 0.127, 0.118, 0.74, 0.063, gilt)
    f.sweep(
      [
        [x, 2.249, 0, 0.172],
        [x, 2.61, 0, 0.132],
        [x, 2.864, 0, 0.018],
      ],
      gilt,
      5,
    )
    beam(f, [x, 1.79, 0], [x * 0.33, 2.425, 0], 0.066, gilt)
    beam(f, [0, 2.43, 0], [i * 0.98, 2.542, 0], 0.072, copper)
    beam(f, [0, 2.69, 0], [i * 1.096, 2.58, 0], 0.089, gilt)
  }
  f.sweep(
    [
      [0, 2.013, 0, 0.015],
      [0, 2.227, 0, 0.185],
      [0, 2.45, 0, 0.014],
    ],
    gilt,
    6,
  )
}
function banner(f: Fabric) {
  beam(f, [-0.415, 0, 0], [0.415, 0, 0], 0.044, 0xe4d8a6)
  f.quad(
    new Vector3(-0.324, -0.81, 0),
    new Vector3(0.324, -0.81, 0),
    new Vector3(0.324, 0, 0),
    new Vector3(-0.324, 0, 0),
    0xffffff,
  )
  f.tri(
    new Vector3(0.324, -0.81, 0),
    new Vector3(-0.324, -0.81, 0),
    new Vector3(0, -1.091, 0.032),
    0xffeee5,
  )
  f.facade(0, 0, -0.705, 0.009, 0.34, 0.42, ink)
  f.facade(0, 0, -0.625, 0.013, 0.052, 0.32, 0xffffff)
  f.facade(0, 0, -0.621, 0.013, 0.173, 0.047, 0xffffff)
}
function plinth(f: Fabric) {
  f.box(0, -0.17, 0, 0.53, 0.386, 0.53, 0xa19079)
  f.box(0, 0.206, 0, 0.36, 0.66, 0.36, ink)
  f.box(0, 0.851, 0, 0.47, 0.107, 0.47, gilt)
  f.box(0, 0.94, 0, 0.63, 0.089, 0.63, marble)
}
function object(f: Fabric, kind: Relic['kind']) {
  switch (kind) {
    case 'Ring':
    case 'Crown':
    case 'Portal key': {
      const crown = kind === 'Crown'
      for (let j = 0; j < 12; j++) {
        const point = (q: number) =>
          crown
            ? [0.125 * Math.cos(q), 0, 0.125 * Math.sin(q)]
            : [0.13 * Math.cos(q), 0.13 * Math.sin(q), 0]
        const a = (j * Math.PI) / 6,
          p = point(a)
        beam(f, p, point(a + Math.PI / 6), crown ? 0.046 : 0.025, gilt)
        if (crown && j % 2 === 0) beam(f, p, [p[0] * 1.18, 0.12, p[2] * 1.18], 0.024, marble)
      }
      if (kind === 'Portal key') {
        f.box(0, -0.391, 0, 0.047, 0.277, 0.058, gilt)
        f.box(0.032, -0.377, 0, 0.089, 0.048, 0.061, gilt)
      }
      break
    }
    case 'Enchanted book':
    case 'Blueprint':
      for (const side of [-1, 1])
        f.box(0, 0.053 * side, 0, 0.314, 0.027, 0.274, kind === 'Blueprint' ? 0x3591ac : 0x773834)
      f.box(0, -0.046, 0, 0.296, 0.087, 0.237, marble)
      f.box(0, 0.067, 0, 0.193, 0.014, 0.05, gilt)
      break
    case 'Cursed statue':
      f.sweep(
        [
          [0, -0.2, 0, 0.145],
          [0, 0.019, 0, 0.067],
          [0, 0.113, 0, 0.128],
          [0, 0.203, 0, 0.052],
          [0, 0.306, 0, 0.102],
          [0, 0.415, 0, 0.008],
        ],
        0x735686,
        6,
      )
      break
    case 'Healing crystal':
    case 'Alien device':
    case 'Relic':
      f.sweep(
        [
          [0, -0.166, 0, 0.01],
          [0, -0.03, 0, 0.133],
          [0, 0.143, 0, 0.063],
          [0, 0.221, 0, 0.001],
        ],
        kind === 'Alien device' ? 0xc791ee : kind === 'Healing crystal' ? 0x80e4df : gilt,
        6,
      )
      for (const side of [-1, 1]) beam(f, [0, -0.131, 0], [side * 0.173, 0.053, 0], 0.023, gilt)
  }
}
function artefact(k: Stagecraft, r: Relic, x: number, y: number, z: number, yaw: number, scale: number) {
  k.label('relic' + r.id, x, y, z)
  k.stamp('relic' + r.kind, (f) => object(f, r.kind), x, y, z, 0xffffff, yaw, scale)
  if (r.charges) k.spark(x, y + 0.148 * scale, z, r.color, 0.055 * scale, 1.47)
}
export function lost(k: Stagecraft, m: Myth) {
  for (const r of m.relics) {
    if (r.status !== 'Lost') continue
    const y = k.height(r.x, r.z)
    if (k.visible(r.x, y, r.z, 67)) artefact(k, r, r.x, y + 0.206, r.z, r.id, 1)
  }
}
export function institution(
  k: Stagecraft,
  m: Myth,
  b: Plot,
  group: number,
  y: number,
  yaw: number,
  developed: boolean,
  reveal: boolean,
) {
  const location = (u: number, v: number) => [
    b.x + Math.cos(yaw) * u + Math.sin(yaw) * v,
    b.z - Math.sin(yaw) * u + Math.cos(yaw) * v,
  ]
  const match = (a: { x: number; z: number; group: number }) =>
    a.group === group && a.x === b.x && a.z === b.z
  const school = m.schools.find((q) => q.teacher && match(q))
  if (school) {
    const [x, z] = location(1.21, -1.27)
    const scale = b.kind === 'Temple' ? 1.16 : 1
    k.stamp('cupola', cupola, x, y, z, 0xffffff, yaw, 1, scale, 1)
    k.label('myth:studies:' + school.teacher, x, y + 4.15 * scale, z)
    for (let j = 0; j < 4; j++) {
      const a = yaw + Math.PI * (0.125 + 0.5 * j)
      k.stamp(
        'prism',
        prism,
        x + 0.66 * Math.sin(a),
        y + 4.904 * scale,
        z + 0.66 * Math.cos(a),
        school.color,
        a,
        0.206,
        0.632,
        0.12,
        0,
        0,
        1,
      )
    }
    k.spark(x, y + 8.32 * scale, z, school.color, 0.174, 2)
  }
  const faith = m.faiths.find((q) => q.followers && match(q))
  if (faith) {
    const [x, z] = location(0, b.kind === 'Temple' ? 2.45 : 1.94)
    const base = y + (b.kind === 'Temple' ? 0.81 : 0)
    const scale = developed ? 1.09 : 0.85
    k.stamp('arch', gate, x, base, z, 0xffffff, yaw, scale)
    k.label('myth:faiths:' + faith.id, x, base + 2.2 * scale, z)
  }
  const order = m.orders.find((q) => q.active && (q.secrecy <= 0.67 || reveal) && match(q))
  if (order) {
    const [x, z] = location(-1.543, 1.457)
    const h = order.secrecy > 0.52 ? 1.6 : 2.82
    k.stamp('pole', (f) => f.box(0, -0.48, 0, 0.071, 1.48, 0.071, ink), x, y, z, 0xffffff, yaw, 1, h, 1)
    k.stamp('banner', banner, x, y + h, z, order.color, yaw, order.secrecy > 0.52 ? 0.47 : 1)
    k.label('myth:orders:' + order.id, x, y + h - 0.59, z)
  }
  if (b.kind !== 'Library') return
  let i = 0
  for (const q of m.relics) {
    if (q.status !== 'Displayed' || !match(q)) continue
    const [x, z] = location(0.92 + i++ * 0.688, 1.969)
    k.stamp('reliquary', plinth, x, y, z, 0xffffff, yaw)
    artefact(k, q, x, y + 1.311, z, yaw, 1.35)
  }
}
export function rites(
  k: Stagecraft,
  myth: Myth,
  id: number,
  m: Motion,
  y: number,
  size: number,
  width: number,
  job: string,
  working: boolean,
) {
  const { x, z, yaw } = m
  let slot = 0
  for (const q of myth.relics) {
    if (q.owner !== id || q.status !== 'Carried') continue
    const h = hand(m, y, size, false, width, -1)
    if (q.kind === 'Crown') {
      artefact(
        k,
        q,
        x + Math.sin(yaw) * 0.055 * size,
        y + size * (1.764 + m.drop),
        z + Math.cos(yaw) * 0.055 * size,
        yaw,
        size * 1.02,
      )
    } else {
      const d = 0.175 + slot++ * 0.18
      const x0 = x - (Math.cos(yaw) * d * width + 0.136 * Math.sin(yaw)) * size
      const z0 = z + (Math.sin(yaw) * d * width - 0.136 * Math.cos(yaw)) * size
      const finger = q.kind === 'Ring'
      artefact(
        k,
        q,
        finger ? h.x : x0,
        finger ? h.y : y + (0.939 + m.drop) * size,
        finger ? h.z : z0,
        yaw,
        size * (finger ? 0.46 : 0.674),
      )
    }
  }
  if (!working || !['Study', 'Ritual', 'Discovery', 'Teaching', 'Prayer', 'Meeting'].includes(job))
    return
  const scene = myth.scenes.find(
    (q) =>
      q.kind === job &&
      (q.actor === id || q.participant === id) &&
      q.since <= k.tick &&
      q.until > k.tick,
  )
  if (!scene) return
  const h = hand(m, y, size, false, width)
  const { color } = scene
  const progress = (k.tick - scene.since) / (scene.until - scene.since)
  const actual = job === 'Ritual' || job === 'Discovery'
  if (actual) {
    k.band(x, y + 0.105, z, color, 0.904 * size, k.t * 0.39, 0, 0, true)
    k.band(x, y + 0.145, z, color, 0.594 * size, k.t * -0.222, 0.18, 0.061)
    halo(k, x, y + 0.4, z, color, size, progress * 3, 11)
  }
  if (job === 'Prayer' || job === 'Meeting') {
    if (job === 'Prayer') k.spark(h.x, h.y + 0.097 * size, h.z, 0xffce94, 0.073 * size, 1.45)
    return
  }
  const focus = actual ? 0.199 : 0.106
  k.spark(h.x, h.y + 0.236 * size, h.z, color, focus * size, 1.32)
  k.band(h.x, h.y + 0.236 * size, h.z, color, 0.216 * size, k.t, 0.94)
}
