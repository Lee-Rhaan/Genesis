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
  airborne?: boolean
  vow?: number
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
  openLeft: number
  openRight: number
  nod: number
  breath: number
  float: number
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
    openLeft: 0,
    openRight: 0,
    nod: 0,
    breath: 0,
    float: 0,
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
  const cycle = Math.sin(t * (2.08 + 0.23 * Math.sin(seed * 3.812)) + seed * 2.181)
  let openLeft = 0.044,
    openRight = 0.044,
    nod = 0.052 * cycle
  m.breath = 0.009 * cycle
  m.float += ((a.airborne ? 1 : 0) - m.float) * rate
  if (a.airborne) {
    // The flight posture opens at the shoulders, with trailing feet.
    drop = 0
    openLeft = 1.29 + 0.12 * cycle
    openRight = 1.27 - 0.095 * cycle
    lean = a.moving ? 0.62 : 0.16
    right = left = a.moving ? 0.15 : 0.012
    curl = flex = -0.19
    nod = -lean * 0.83
  } else if (a.job === 'Undead' || a.job === 'Rise') {
    const up = a.job === 'Rise'
    lean = 0.296 + 0.051 * cycle
    openLeft = 0.15 + 0.071 * wave
    openRight = 0.088
    right = (up ? -2.42 : -1.285) + 0.13 * wave
    left = (up ? -1.84 : -0.721) + 0.18 * cycle
    flex = -0.36
    nod = 0.18 + 0.19 * cycle
  } else if (a.job === 'Guard' && a.moving) {
    lean = 0.174
    left = -0.44 + 0.19 * forward
    right = -0.31 - 0.143 * forward
    curl = -0.721
    flex = -0.956
    openRight = 0.118
    nod = -0.15
  } else if (a.job === 'Mourner' && a.moving) {
    left = right = -0.348
    curl = flex = -0.821
    nod = 0.22
    squeeze = 0.026
    lean = 0.073
  } else if (a.carrying) {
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
      case 'Mourner':
      case 'Visitor':
      case 'Prayer':
        lean = a.job === 'Prayer' ? 0.12 + 0.09 * cycle : 0.181
        nod = 0.336 + 0.07 * cycle
        right = left = -0.46
        curl = flex = -1.94
        squeeze = 0.201
        drop -= a.job === 'Prayer' ? 0.19 : 0.04
        break
      case 'Burial':
        lean = 0.48 + 0.23 * cycle
        right = left = -0.72 + 0.22 * cycle
        curl = flex = -0.21
        nod = 0.19
        drop -= 0.27
        break
      case 'Teacher':
      case 'Teaching':
        left = -0.26
        curl = -1.69
        openRight = 0.26 + 0.19 * cycle
        right = -0.76 + 0.45 * wave
        flex = -1.29 + 0.34 * wave
        break
      case 'Study':
      case 'Discovery':
        left = -0.37
        right = -0.43 + 0.14 * cycle
        curl = -1.28
        flex = -1.26 + 0.36 * wave
        squeeze = 0.11
        lean = 0.129
        nod = 0.28 + 0.042 * wave
        break
      case 'Vows': {
        // One exchange, timed by the recorded ceremony. The two adults
        // answer one another, then reach forward together and celebrate.
        const phase = a.vow ?? 0
        const bow = Math.sin(Math.PI * clamp((phase - (a.yaw > 0 ? 0.03 : 0.19)) / 0.21))
        const reach = Math.sin(Math.PI * clamp((phase - 0.34) / 0.44))
        const cheer = Math.sin(Math.PI * clamp((phase - 0.72) / 0.28))
        lean = 0.31 * bow + 0.071 * reach
        nod = 0.28 * bow - 0.11 * cheer + 0.035 * cycle
        right = left = -0.42 - 0.86 * reach - 0.38 * cheer
        curl = flex = -1.55 + 1.26 * reach
        openLeft = openRight = 0.061 + 1.29 * cheer
        squeeze = 0.175 * (1 - reach) * (1 - cheer)
        break
      }
      case 'Partner':
      case 'Celebrate':
        nod = -0.116
        openLeft = 0.92 + cycle * 0.18
        openRight = 1.21 - wave * 0.16
        right = -0.83
        left = -0.57
        curl = -1.22 + wave * 0.21
        flex = -1.09 - cycle * 0.17
        break
      case 'Child':
      case 'Play':
        lean = 0.087 * cycle
        openLeft = 0.34 - 0.13 * cycle
        openRight = 0.41 + 0.12 * cycle
        left = 0.31 * wave
        right = -0.21 * wave
        curl = -0.94
        flex = -1.25
        nod = -0.227
        drop -= 0.061 + 0.055 * wave
        break
      case 'Care':
        lean = 0.39
        nod = 0.34
        left = -0.79 + 0.29 * cycle
        right = -0.69 - 0.135 * wave
        flex = -0.548
        curl = -0.41
        squeeze = 0.114
        drop -= 0.226
        break
      case 'Cast':
      case 'Ritual':
        openLeft = 0.69 + 0.12 * cycle
        openRight = 0.25 + 0.17 * cycle
        lean = 0.084 * wave
        nod = -0.13 + 0.06 * cycle
        left = -0.84 + 0.14 * wave
        right = -1.59 + 0.29 * cycle
        curl = -1.31 + 0.19 * wave
        flex = -0.64 - 0.34 * cycle
        break
      case 'Guard':
        lean = 0.14
        left = -0.753
        curl = -0.97
        right = -0.21
        flex = -1.66 + 0.134 * cycle
        drop -= 0.072
        break
      case 'Fight':
        right = -1.04 + 0.62 * wave
        flex = -0.697 + 0.39 * wave
        left = -0.7
        curl = -0.81
        drop -= 0.09
        openRight = 0.149 + 0.068 * wave
        nod = -0.193 + 0.092 * cycle
        lean = 0.23 + 0.16 * wave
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
  m.openLeft += (openLeft - m.openLeft) * rate
  m.openRight += (openRight - m.openRight) * rate
  m.nod += (nod - m.nod) * rate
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
  map: Pick<Island, 'height'>,
  y: number,
  size: number,
  seed: number,
) {
  const l = foot(m, -1, map, y, size),
    r = foot(m, 1, map, y, size)
  const ground = 1 - m.float
  geo
    .getAttribute('legs')
    .setXYZW(
      i,
      l[0] * ground + 0.24 * m.float,
      l[1] * ground + 0.38 * m.float,
      r[0] * ground + 0.06 * m.float,
      r[1] * ground + 0.16 * m.float,
    )
  geo.getAttribute('gestureAngles').setXYZW(i, m.openLeft, m.openRight, m.nod, m.breath)
  geo.getAttribute('arms').setXYZW(i, m.left, m.curl, m.right, m.flex)
  geo.getAttribute('spine').setXYZW(i, m.lean, 0.18 * Math.sin(m.t * 1.25 + seed), m.drop, m.squeeze)
}
// Forward kinematics follow exactly the same joint transforms as the shader.
export function hand(m: Motion, y: number, size: number, center = false, width = 1, side = 1) {
  const a = side < 0 ? m.left : m.right,
    b = a + (side < 0 ? m.curl : m.flex)
  const opening = side < 0 ? m.openLeft : m.openRight
  const reach = (elbow - shoulder) * Math.sin(a) + (palm - elbow) * Math.sin(b)
  const dy = (elbow - shoulder) * Math.cos(a) + (palm - elbow) * Math.cos(b)
  const h = shoulder - 1 + 0.031 * Math.sin(opening) + dy * Math.cos(opening)
  const x = center
    ? 0
    : side * (0.221 + 0.031 * Math.cos(opening) - dy * Math.sin(opening) - m.squeeze) * size * width
  const z = (reach * Math.cos(m.lean) + h * Math.sin(m.lean)) * size
  return {
    x: m.x + x * Math.cos(m.yaw) + z * Math.sin(m.yaw),
    y: y + (1 + h * Math.cos(m.lean) - reach * Math.sin(m.lean) + m.drop) * size,
    z: m.z + z * Math.cos(m.yaw) - x * Math.sin(m.yaw),
  }
}
