import { type BufferGeometry, Color, InstancedMesh, Matrix4 } from 'three'
import type { Person } from '../sim/age'
import { scaleOfPerson } from '../sim/ascension'
import { clamp } from '../world/math'
import { gesture, motion, move } from './gesture'
import { channels, citizens, resident } from './resident'

export type Appearance = Pick<Person, 'id' | 'shape' | 'hair' | 'life' | 'gift'>
export const form = { living: 0, spirit: 1, undead: 2, monument: 3, invisible: 4 } as const
export type Form = (typeof form)[keyof typeof form]

export function growth(age: number) {
  if (age < 2) return 0.346 + 0.083 * age
  if (age < 13) return 0.512 + (age - 2) * 0.025
  return 0.787 + 0.213 * clamp((age - 13) / 5)
}
export function stature(c: Person) {
  return scaleOfPerson(c) * growth(c.life?.age ?? 30)
}
export function breadth(c?: Appearance) {
  return (c?.gift?.width ?? 1) * (0.875 + 0.25 * (c?.shape ?? 0.5))
}

// Geometry is shared between the world and editor. Four instance values control
// tone, biological maturation, supernatural form and the inherited face profile.
// The remaining variation is picked from the named resident's stored traits.
const fabric = new Color()
export function dress(
  geo: BufferGeometry,
  i: number,
  kind: Form,
  seed: number,
  tint: Color,
  c?: Appearance,
) {
  const age = c?.life?.age ?? 30
  const f = c?.gift
  const shape = c?.shape ?? 0.5 + 0.4 * Math.sin(seed * 13)
  const tone = clamp(f?.skin ?? 0.11 + 0.77 * shape)
  geo.getAttribute('figure').setXYZW(i, tone, age, kind, shape - 0.5)
  if (f) tint.lerp(fabric.setHSL(f.cloth, 0.57, 0.51), 0.86)
  return tint
}
const floor = { height: () => 0 }
export function editorFigure(c: Person, wardrobe = 0) {
  const geo = resident(c.hair, wardrobe, 1)
  const mat = citizens()
  const mesh = new InstancedMesh(geo, mat, 1)
  const bind = new Matrix4(),
    tint = new Color()
  mesh.frustumCulled = false
  const idle = { x: 0, z: 0, yaw: 0, moving: false, carrying: false, working: false, job: 'Pose' }
  const m = motion(idle, 0, c.id)
  function pose(seconds: number) {
    move(m, idle, seconds, c.id, 1)
    m.openLeft = 0.17 + 0.032 * Math.sin(seconds * 1.13)
    m.openRight = 0.15 - 0.028 * Math.sin(seconds * 1.19)
    gesture(geo, 0, m, floor, 0, 1, c.id)
    // The editor normalises the body for inspection. Size powers use the world
    // scale readout and are rendered at their actual physical size in a village.
    const scale = stature(c)
    const h = clamp(0.895 + 0.184 * Math.log2(scale), 0.42, 1.06)
    const w = h * breadth(c)
    bind.makeScale(w, h, h)
    bind.setPosition(0, (1 - h) * 0.76, 0)
    mesh.setMatrixAt(0, bind)
    mesh.setColorAt(0, dress(geo, 0, form.living, c.id, tint.setHex(0xd6ad7a), c))
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    for (const channel of channels) geo.getAttribute(channel).needsUpdate = true
  }
  pose(0)
  return {
    mesh,
    pose,
    dispose() {
      mesh.removeFromParent()
      mesh.dispose()
      geo.dispose()
      mat.dispose()
    },
  }
}
