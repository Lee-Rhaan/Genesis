import { Vector3 } from 'three'
import type { Person } from '../sim/age'
import type { State } from '../sim/model'
import { actor, locate } from '../sim/miracles'
import type { Ability } from '../sim/ascension'
import { clamp } from '../world/math'
import { beam } from './architecture'
import type { Fabric } from './fabric'
import { hand, type Motion } from './gesture'
import type { Stagecraft } from './stagecraft'

// These are visual interpretations of a live activation. None cause damage,
// trigger a discovery or decide whether the intervention succeeded.
export const hues: Record<Ability, number> = {
  Immortality: 0xffd37e,
  Invulnerability: 0xfecc7a,
  Regeneration: 0x89fcab,
  Gigantism: 0xe8984c,
  Miniaturisation: 0xb9a7ff,
  'Super strength': 0xff8229,
  'Super speed': 0x62ebfa,
  'Enhanced intelligence': 0x59ebaf,
  'Exceptional memory': 0xf6e65b,
  Flight: 0x7cdfff,
  'Supernatural healing': 0x75ffc9,
  'Protective barriers': 0x55cbff,
  Teleportation: 0xa389ff,
  'Weather manipulation': 0x61bdff,
  Invisibility: 0x4ea4d6,
  'Supernatural perception': 0x8cf9df,
  'Elemental manipulation': 0xff6c31,
  Telekinesis: 0xc06eff,
  'Gravity manipulation': 0xc596ff,
  'Time manipulation': 0xf9cc63,
  'Dream manipulation': 0xcb8aea,
  'Magical transformation': 0xff919f,
  'Energy projection': 0x64caff,
  'Reality alteration': 0xe1bdff,
  Cloning: 0x5adefd,
  'Supernatural resurrection': 0xb2f4ab,
  'Spirit communication': 0x93f3da,
  Shapeshifting: 0xf68d50,
}

const tau = Math.PI * 2
function mantle(s: Fabric) {
  // Offset feather vanes bent into an arc. Only active during real flight.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.124 - 0.32,
      u = Math.cos(a),
      v = Math.sin(a)
    const reach = 1.08 + i * 0.087
    const point = (d: number, h: number) =>
      new Vector3(u * d - v * h, v * d + u * h, -d * (0.218 + i * 0.054))
    s.quad(
      point(0.06, 0),
      point(reach * 0.53, -0.045),
      point(reach, 0),
      point(reach * 0.57, 0.062),
      0xa4f6ff,
    )
    s.tri(point(0.6, 0.05), point(reach, 0.0), point(reach * 0.8, 0.077), 0xffffff)
  }
}
function shelter(s: Fabric) {
  s.sweep(
    [
      [0, -1, 0, 0.01],
      [0, -0.8, 0, 0.6],
      [0, -0.42, 0, 0.92],
      [0, 0, 0, 1],
      [0, 0.42, 0, 0.92],
      [0, 0.8, 0, 0.6],
      [0, 1, 0, 0.01],
    ],
    0xc5f4ff,
    20,
  )
}
function stone(s: Fabric) {
  s.sweep(
    [
      [0, -0.75, 0, 0.042],
      [0, -0.3, 0, 0.8],
      [0, 0.45, 0, 0.72],
      [0, 0.79, 0, 0.13],
    ],
    0xa2978d,
    6,
    0.12,
  )
}
function page(s: Fabric) {
  for (const side of [-1, 1]) {
    s.quad(
      new Vector3(0, 0, -0.14),
      new Vector3(0, 0, 0.14),
      new Vector3(0.19 * side, 0.054, 0.14),
      new Vector3(0.19 * side, 0.054, -0.14),
      0xf6dfa9,
    )
    beam(s, [0, -0.01, -0.141], [0.196 * side, 0.047, -0.141], 0.012, 0x873d25)
    beam(s, [0.19 * side, 0.04, -0.13], [0.19 * side, 0.04, 0.14], 0.012, 0x873d25)
  }
}
export function book(kit: Stagecraft, m: Motion, y: number, size: number, width: number) {
  const a = hand(m, y, size, false, width, -1)
  kit.stamp('folio', page, a.x, a.y + 0.051 * size, a.z, 0xffffff, m.yaw, size, size, size, 0.39)
}
export function halo(
  k: Stagecraft,
  x: number,
  y: number,
  z: number,
  color: number,
  scale: number,
  duration: number,
  n = 9,
) {
  for (let i = 0; i < n; i++) {
    const u = (duration + i / n) % 1
    const a = u * tau + i * 2.373
    const r = scale * (0.37 + 0.24 * Math.sin(i) + u * 0.5)
    k.spark(
      x + Math.cos(a) * r,
      y + u * scale * 1.74,
      z + Math.sin(a) * r,
      color,
      0.048 * scale * Math.sin(u * Math.PI),
      2.31,
    )
  }
}
export function abilityFX(
  k: Stagecraft,
  s: State,
  c: Person,
  m: Motion,
  y: number,
  size: number,
  width: number,
) {
  const { x, z, yaw } = m,
    t = k.t
  const cast = c.gift?.active
  const ground = k.height(x, z)
  if (m.float > 0.04) {
    const originX = x - 0.14 * Math.sin(yaw) * size
    const originZ = z - 0.14 * Math.cos(yaw) * size
    for (const d of [-1, 1]) {
      k.stamp(
        'vanes',
        mantle,
        originX,
        y + size * 1.27,
        originZ,
        0x60d6ff,
        yaw,
        d * m.float * size,
        m.float * size,
        m.float * size,
        0,
        d * (0.146 + 0.18 * Math.sin(t * 2.43)),
        2,
      )
      const start = -d * size * 0.25
      k.tracer(
        x + Math.cos(yaw) * start,
        y + 0.14 * size,
        z - Math.sin(yaw) * start,
        x + Math.cos(yaw) * start - size * 0.48 * Math.sin(yaw),
        y - 0.43 * size,
        z - Math.sin(yaw) * start - size * 0.48 * Math.cos(yaw),
        0x75d8e4,
        0.024 * size,
      )
    }
  }
  if (!cast || k.tick < cast.start || k.tick >= cast.end) return
  const pct = clamp((k.tick - cast.start) / Math.max(1, cast.end - cast.start))
  const color = hues[cast.kind]
  const a = t * 0.71
  const h = hand(m, y, size, false, width)
  const patient = cast.patient ? actor(s, cast.patient) : undefined
  if (cast.patient && !patient) return
  const target = patient ? locate(s, patient) : cast
  const tx = target.x,
    tz = target.z
  const floor = Math.max(k.height(tx, tz), k.terrain.water(tx, tz))
  const p = 1 + 0.043 * Math.sin(t * 4.78),
    center = y + size
  if (cast.kind !== 'Invisibility' && cast.kind !== 'Flight')
    k.spark(h.x, h.y, h.z, color, 0.117 * size * p)
  switch (cast.kind) {
    case 'Flight':
    case 'Invisibility':
      break
    case 'Invulnerability':
    case 'Protective barriers': {
      const r = (cast.kind === 'Invulnerability' ? 1.078 : 1.57) * p * size
      k.stamp('veil', shelter, x, center, z, color, -a, r, r * 1.11, r, 0, 0, 2)
      k.band(x, center, z, color, r, t, 0.86)
      k.band(x, center, z, color, r, -a, -0.87)
      k.band(x, y + 0.14 * size, z, color, r * 0.7, -a, 0, 0, true)
      break
    }
    case 'Weather manipulation': {
      for (let i = 0; i < 14; i++) {
        const radius = 2.48 + Math.sin(i * 23)
        const xx = tx + Math.cos(i * 2.4) * radius,
          zz = tz + Math.sin(i * 2.4) * radius
        const q = floor + 1 + ((40 + i * 7.83 - ((t * 4.3) % 8)) % 6)
        k.tracer(xx, q, zz, xx + 0.11, q - 0.65, zz, color, 0.018)
      }
      k.band(tx, floor + 5.6, tz, color, 2.83, -a, 0.095, 0.11, true)
      k.band(tx, floor + 5.19, tz, color, 2.1, a, -0.056)
      break
    }
    case 'Supernatural healing':
    case 'Regeneration':
    case 'Supernatural resurrection': {
      const r = cast.kind === 'Regeneration' ? 0.51 : 1.36
      k.band(tx, floor + 0.108, tz, color, r * p, t, 0, 0, true)
      if (patient) {
        // A moving ribbon leads from the actual palm to the treated
        // resident. Its travelling lights fade with the recorded effect.
        const endY = floor + 1 + (patient.gift?.body?.lift ?? 0)
        const fade = Math.sin(Math.PI * pct)
        let x0 = h.x,
          y0 = h.y,
          z0 = h.z
        for (let i = 1; i <= 12; i++) {
          const u = i / 12
          const bend = Math.sin(Math.PI * u)
          const x1 = h.x + (tx - h.x) * u
          const y1 = h.y + (endY - h.y) * u + 0.45 * bend
          const z1 = h.z + (tz - h.z) * u + 0.18 * bend * Math.sin(8 * u - 3 * t)
          k.tracer(x0, y0, z0, x1, y1, z1, color, 0.018 * fade)
          k.spark(x1, y1, z1, 0xd8fff1, (0.032 + 0.028 * Math.sin(11 * u - 4 * t)) * fade, 2.4)
          x0 = x1
          y0 = y1
          z0 = z1
        }
        k.band(tx, endY - 0.6 + 0.9 * ((pct * 3) % 1), tz, color, 0.43 * fade, a, 0.06, 0.13, true)
      } else k.tracer(h.x, h.y, h.z, tx, floor + 0.58, tz, color, 0.044)
      halo(k, tx, floor + 0.048, tz, color, r, a * 0.68)
      if (cast.kind === 'Supernatural resurrection')
        for (let i = 0; i < 3; i++)
          k.band(tx, floor + 0.09 + ((i * 0.68 + t * 0.83) % 2), tz, color, 0.82, a)
      break
    }
    case 'Teleportation':
    case 'Reality alteration':
    case 'Cloning': {
      const r = size * 0.82
      const copies = cast.kind === 'Cloning' ? 2 : 1
      for (let i = 0; i < copies; i++) {
        const offset = i ? r * 1.66 : 0
        const xx = x + Math.cos(yaw) * offset,
          zz = z - Math.sin(yaw) * offset
        k.band(xx, center, zz, color, r * 1.34, yaw, Math.PI / 2, t, true)
        k.band(
          xx,
          center,
          zz,
          color,
          r * 1.2,
          cast.kind === 'Reality alteration' ? t : yaw + 0.26,
          Math.PI / 2,
        )
        halo(k, xx, y, zz, color, size, t * 0.81)
      }
      break
    }
    case 'Gravity manipulation':
    case 'Telekinesis': {
      const r = cast.kind === 'Telekinesis' ? 1.29 : 2.11
      const n = r > 2 ? 9 : 4
      k.band(tx, floor + 0.073, tz, color, r, t, 0, 0, true)
      for (let i = 0; i < n; i++) {
        const xx = tx + Math.cos((i * tau) / n + a) * r * 0.81,
          zz = tz + Math.sin((i * tau) / n + a) * r * 0.81
        const q = floor + 1.2 + 0.57 * Math.cos(i * 3.97 + t * 1.64)
        k.stamp('fragment', stone, xx, q, zz, 0xffffff, t, 0.17, 0.26, 0.179, t, -a)
        if (i % 2 === 0) k.tracer(h.x, h.y, h.z, xx, q, zz, color, 0.015)
      }
      break
    }
    case 'Energy projection':
    case 'Elemental manipulation': {
      const dx = tx - h.x,
        dz = tz - h.z
      for (let i = 0; i < 12; i++) {
        const u = (i / 12 + t * 0.78) % 1
        const radius = 0.19 * Math.sin(u * Math.PI),
          v = a * 2.19 + i * 2.19
        const xx = h.x + dx * u + Math.cos(v) * radius,
          zz = h.z + dz * u + Math.sin(v) * radius
        const yy =
          h.y +
          u * (floor + 0.34 - h.y) +
          Math.sin(u * Math.PI) * (cast.kind === 'Elemental manipulation' ? 1.15 : 0.14)
        k.spark(xx, yy, zz, color, 0.074 + 0.086 * u, 1.55)
      }
      if (cast.kind === 'Energy projection') k.tracer(h.x, h.y, h.z, tx, floor + 0.34, tz, color, 0.05)
      else halo(k, tx, floor, tz, color, 0.77, t)
      break
    }
    case 'Time manipulation':
    case 'Enhanced intelligence':
    case 'Exceptional memory':
    case 'Supernatural perception': {
      const q = y + size * (cast.kind === 'Time manipulation' ? 1.14 : 1.97)
      const r =
        size *
        (cast.kind === 'Time manipulation'
          ? 1.03
          : cast.kind === 'Supernatural perception'
            ? 0.74
            : 0.38)
      k.band(x, q, z, color, r, a, cast.kind === 'Time manipulation' ? 1.33 : 0.24, 0, true)
      if (cast.kind === 'Time manipulation') {
        k.tracer(x, q, z, x + 0.81 * r * Math.cos(t), q + 0.74 * r * Math.sin(t), z, color, 0.027)
        k.tracer(
          x,
          q,
          z,
          x + 0.52 * r * Math.cos(t * 0.32),
          q + 0.4 * r * Math.sin(t * 0.32),
          z,
          color,
          0.031,
        )
      }
      break
    }
    case 'Spirit communication':
    case 'Dream manipulation':
      for (let i = 0; i < 4; i++) {
        const r = size * (1.04 - i * 0.12)
        k.band(x, center + i * 0.31 * size, z, color, r, a + i, 0.24 * Math.cos(a + i))
      }
      halo(k, x, y, z, color, size, a * 0.32, 11)
      break
    case 'Super speed':
    case 'Super strength':
      if (cast.kind === 'Super speed')
        for (const side of [-1, 1]) {
          k.tracer(
            x + Math.cos(yaw) * 0.29 * side,
            center,
            z - Math.sin(yaw) * 0.29 * side,
            x - 2.17 * Math.sin(yaw),
            center - 0.19,
            z - 2.17 * Math.cos(yaw),
            color,
            0.062,
          )
        }
      else k.band(x, ground + 0.16, z, color, 1.48 * size * p, a)
      break
    default: {
      const r = cast.kind === 'Gigantism' ? 1.42 : cast.kind === 'Miniaturisation' ? 0.62 : 1
      k.band(x, y + (0.08 + 1.67 * pct) * size, z, color, r * size * 0.61, t, 0.14, 0.11, true)
      halo(k, x, y, z, color, size, t * 0.53, 12)
    }
  }
}
