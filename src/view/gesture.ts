import type { BufferGeometry } from 'three'
import type { Island } from '../world/island'
import { clamp } from '../world/math'
import { ankle, elbow, hip, knee, palm, shoulder } from './resident'

export interface Intent {
  x: number
  z: number
  yaw: number
  moving: boolean
  carrying: boolean
  working: boolean
  job: string
}
export interface Motion {
  t: number
  x: number
  z: number
  yaw: number
  gait: number
  stride: number
  lean: number
  left: number
  right: number
  curl: number
  flex: number
  squeeze: number
  drop: number
}
export function motion(a: Intent, t: number, seed: number): Motion {
  return {
    x: a.x,
    z: a.z,
    t: t - 0.28,
    yaw: a.yaw,
    gait: Math.abs(seed * 0.61803) % 1,
    stride: 0,
    lean: 0,
    left: 0,
    right: 0,
    curl: -0.13,
    flex: -0.13,
    squeeze: 0,
    drop: -0.015,
  }
}
// Advance the stance by distance travelled, including when simulation speed changes.
// The animation clock drives only blends, clearances and work gestures.
export function move(m: Motion, a: Intent, t: number, seed: number, size: number) {
  const dt = Math.max(0, t - m.t)
  const travel = Math.hypot(a.x - m.x, a.z - m.z)
  const turn = Math.atan2(Math.sin(a.yaw - m.yaw), Math.cos(a.yaw - m.yaw))
  const reset = travel > 3 || dt > 0.8
  const rate = reset ? 1 : 1 - Math.exp(-14 * dt)
  m.yaw += turn * (reset ? 1 : 1 - Math.exp(-10 * dt))
  m.x = a.x
  m.z = a.z
  m.t = t
  if (a.moving) m.gait = (m.gait + travel / size) % 1
  m.stride += ((a.moving ? 1 : 0) - m.stride) * rate
  const forward = Math.cos(m.gait * 2 * Math.PI) * m.stride
  const wave = Math.sin(t * (3.78 + 0.57 * Math.sin(seed)) + seed * 1.623)
  let left = 0.39 * forward,
    right = -left,
    curl = -0.18,
    flex = -0.18,
    lean = 0.074 * m.stride,
    squeeze = 0
  let drop = -0.022 - 0.052 * forward * forward
  if (a.carrying) {
    left = right = -0.34
    curl = flex = -1.27
    squeeze = 0.1
    lean = -0.072
  } else if (a.working) {
    switch (a.job) {
      case 'Farm':
      case 'Supply':
      case 'Gather':
        lean = 0.51 + 0.22 * wave
        drop -= 0.095 + 0.05 * wave
        right = -0.62 + 0.24 * wave
        left = -0.4
        flex = -0.3 + 0.11 * wave
        break
      case 'Build':
      case 'Repair':
        right = -1.04 + 0.68 * wave
        flex = -0.57 + 0.38 * wave
        left = -0.57
        lean = 0.31 + 0.21 * wave
        break
      case 'Fish':
        right = -0.65 - 0.2 * wave
        lean = 0.095
        flex = -0.44
        left = -0.32
        curl = -1.14
        break
      case 'Fight':
        right = -1.17 + 0.37 * wave
        flex = -0.49 + 0.27 * wave
        left = -0.7
        curl = -0.81
        drop -= 0.09
        lean = 0.28 + 0.08 * wave
        break
      case 'Rest':
        drop -= 0.29
        lean = 0.21
        left = right = -0.92
        break
      default: // Open hand, addressing a group or a learner.
        right = -0.55 + 0.34 * wave
        flex = -1.21 - 0.56 * wave
        left = -0.33
        curl = -0.37
        lean = 0.08 - 0.049 * wave
    }
  }
  m.left += (left - m.left) * rate
  m.right += (right - m.right) * rate
  m.curl += (curl - m.curl) * rate
  m.flex += (flex - m.flex) * rate
  m.squeeze += (squeeze - m.squeeze) * rate
  m.lean += (lean - m.lean) * rate
  m.drop += (drop - m.drop) * rate
}
// Planar 2-bone inverse kinematics. Each sole samples terrain independently.
export function foot(m: Motion, side: number, map: Pick<Island, 'height'>, base: number, size: number) {
  const u = (m.gait + (side === 1 ? 0.5 : 0)) % 1
  const w = (u - 0.5) * 2
  const z = (w > 0 ? w * w * (3 - 2 * w) * 0.5 - 0.25 : 0.25 - u) * m.stride
  const x = 0.107 * side
  const c = Math.cos(m.yaw),
    s = Math.sin(m.yaw)
  const floor = map.height(m.x + (x * c + z * s) * size, m.z + (z * c - x * s) * size)
  const lift = w > 0 ? 0.14 * Math.sin(w * Math.PI) ** 2 * m.stride : 0
  const dy = hip + m.drop - ankle - lift - clamp((floor - base) / size, -0.135, 0.135)
  const bend = Math.acos(clamp(Math.hypot(dy, z) / ((hip - knee) * 2)))
  return [Math.atan2(-z, dy) - bend, 2 * bend]
}
export function gesture(
  geo: BufferGeometry,
  i: number,
  m: Motion,
  map: Island,
  y: number,
  size: number,
  seed: number,
) {
  const l = foot(m, -1, map, y, size),
    r = foot(m, 1, map, y, size)
  geo.getAttribute('legs').setXYZW(i, l[0], l[1], r[0], r[1])
  geo.getAttribute('arms').setXYZW(i, m.left, m.curl, m.right, m.flex)
  geo.getAttribute('spine').setXYZW(i, m.lean, 0.18 * Math.sin(m.t * 1.25 + seed), m.drop, m.squeeze)
}
// Forward kinematics follow exactly the same joint transforms as the shader.
export function hand(m: Motion, y: number, size: number, center = false) {
  const a = m.right,
    b = a + m.flex
  const reach = (elbow - shoulder) * Math.sin(a) + (palm - elbow) * Math.sin(b)
  const h = shoulder - 1 + (elbow - shoulder) * Math.cos(a) + (palm - elbow) * Math.cos(b)
  const x = center ? 0 : (0.252 - m.squeeze) * size
  const z = (reach * Math.cos(m.lean) + h * Math.sin(m.lean)) * size
  return {
    x: m.x + x * Math.cos(m.yaw) + z * Math.sin(m.yaw),
    y: y + (1 + h * Math.cos(m.lean) - reach * Math.sin(m.lean) + m.drop) * size,
    z: m.z + z * Math.cos(m.yaw) - x * Math.sin(m.yaw),
  }
}
