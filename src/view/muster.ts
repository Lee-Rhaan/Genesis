import { Vector3 } from 'three'
import type { Fabric } from './fabric'
import { hand, type Motion } from './gesture'
import type { Stagecraft } from './stagecraft'

const rim = 0xd1ac68
function buckler(f: Fabric) {
  f.sweep(
    [
      [0, 0, -0.051, 0.263],
      [0, 0, 0.016, 0.346],
      [0, 0, 0.044, 0.34],
      [0, 0, 0.044, 0.273],
      [0, 0, 0.097, 0.115],
      [0, 0, 0.121, 0.021],
    ],
    rim,
    10,
  )
  for (let j = 0; j < 10; j++) {
    const pt = (i: number) =>
      new Vector3(0.278 * Math.cos((i * Math.PI) / 5), 0.278 * Math.sin((i * Math.PI) / 5), 0.047)
    f.tri(
      pt(j),
      pt(j + 1),
      new Vector3(0, 0, 0.159),
      j % 5 === 0 ? 0xffe696 : j % 2 ? 0x70432c : 0x684130,
    )
  }
}
function badge(f: Fabric) {
  for (let j = 0; j < 4; j++) {
    const a = j * Math.PI * 0.5
    const p = (u: number, d: number, z: number) => new Vector3(Math.cos(u) * d, Math.sin(u) * d, z)
    f.quad(
      p(a, 0.051, 0.171),
      p(a + 0.32, 0.18, 0.138),
      p(a, 0.308, 0.087),
      p(a - 0.32, 0.18, 0.138),
      0xffeddf,
    )
  }
}
function staff(f: Fabric) {
  f.sweep(
    [
      [0, -0.49, 0, 0.019],
      [0, -0.291, 0, 0.044],
      [0, -0.17, 0, 0.029],
      [0, 0.814, 0, 0.028],
      [0, 0.849, 0, 0.045],
      [0, 0.966, 0, 0.011],
    ],
    0x966337,
    6,
  )
  f.sweep(
    [
      [0, 0.803, 0, 0.041],
      [0, 0.924, 0, 0.074],
      [0, 1.014, 0, 0.004],
    ],
    0xdcbc86,
    7,
  )
}
function blade(f: Fabric) {
  f.sweep(
    [
      [0, -0.196, 0, 0.002],
      [0, -0.146, 0, 0.043],
      [0, 0.167, 0, 0.025],
    ],
    0x553723,
    6,
  )
  f.box(0, 0.113, 0, 0.247, 0.052, 0.074, rim)
  f.sweep(
    [
      [0, 0.16, 0, 0.061, 0.025],
      [0, 0.73, 0, 0.044, 0.021],
      [0, 0.843, 0, 0.004, 0.005],
    ],
    0xbfc4be,
    4,
  )
}
// These are representatives of a committed formation. No soldier is an
// additional member of the census and no sparks imply an extra casualty.
export function equip(
  k: Stagecraft,
  m: Motion,
  y: number,
  tint: number,
  forged: boolean,
  engaged: boolean,
) {
  const left = hand(m, y, 1, false, 1, -1),
    right = hand(m, y, 1)
  const a = m.yaw - 0.151
  k.stamp('buckler', buckler, left.x, left.y, left.z, 0xffffff, a)
  k.stamp('badge', badge, left.x, left.y, left.z, tint, a)
  const angle = m.right + m.flex + m.lean
  k.stamp(
    forged ? 'blade' : 'staff',
    forged ? blade : staff,
    right.x,
    right.y,
    right.z,
    0xffffff,
    m.yaw,
    1,
    1,
    1,
    engaged ? 2.4 + angle * 0.648 : 1.02 + angle * 0.43,
    -0.121,
  )
}
