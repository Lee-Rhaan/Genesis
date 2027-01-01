import {
  AdditiveBlending,
  type BufferGeometry,
  Color,
  DoubleSide,
  type Frustum,
  type InstancedMesh,
  MeshBasicMaterial,
  type MeshLambertMaterial,
  Object3D,
  Vector3,
} from 'three'
import type { Island } from '../world/island'
import { Fabric } from './fabric'

export type Maker = (f: Fabric) => void
type Batch = (
  name: string,
  geo: () => BufferGeometry,
  m?: MeshBasicMaterial | MeshLambertMaterial,
  max?: number,
) => InstancedMesh

// World-space instances. Effects are pooled by geometry with a fixed per-part
// budget. No lifecycle, simulation position or decision belongs to this class.
export class Stagecraft {
  private dummy = new Object3D()
  private tint = new Color()
  private light = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    side: DoubleSide,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  private veil = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.24,
    side: DoubleSide,
    depthWrite: false,
  })
  private front = new Vector3()
  private eye = new Vector3()
  private frustum!: Frustum
  t = 0
  tick = 0
  constructor(
    readonly terrain: Island,
    private batch: Batch,
    readonly picks: Map<string, Vector3>,
  ) {}
  update(eye: Vector3, frustum: Frustum, t: number, tick: number) {
    this.eye.copy(eye)
    this.frustum = frustum
    this.t = t
    this.tick = tick
  }
  dispose() {
    this.light.dispose()
    this.veil.dispose()
  }
  height(x: number, z: number) {
    return this.terrain.height(x, z)
  }
  visible(x: number, y: number, z: number, range = 90, r = 3) {
    this.front.set(x, y, z)
    return (
      this.front.distanceToSquared(this.eye) <= range * range &&
      this.frustum.planes.every((a) => a.distanceToPoint(this.front) > -r)
    )
  }
  label(key: string, x: number, y: number, z: number) {
    this.picks.set(key, new Vector3(x, y, z))
  }
  // Angles are in yaw, pitch, roll order. Height is uniform unless a part
  // needs explicit lengths such as a streak between two moving characters.
  stamp(
    key: string,
    create: Maker,
    x: number,
    y: number,
    z: number,
    tint: number,
    yaw = 0,
    w = 1,
    h = w,
    d = w,
    pitch = 0,
    roll = 0,
    pass: 0 | 1 | 2 = 0,
  ) {
    const b = this.batch(
      'kit' + pass + key,
      () => {
        const f = new Fabric()
        create(f)
        return f.mesh()
      },
      pass === 1 ? this.light : pass === 2 ? this.veil : undefined,
      pass === 1 ? 512 : 160,
    )
    if (b.count >= b.instanceMatrix.count) return
    if (pass || key === 'petal') b.castShadow = b.receiveShadow = false
    const o = this.dummy
    o.position.set(x, y, z)
    o.rotation.set(pitch, yaw, roll, 'YXZ')
    o.scale.set(w, h, d)
    o.updateMatrix()
    b.setMatrixAt(b.count, o.matrix)
    b.setColorAt(b.count++, this.tint.setHex(tint))
  }
  // Versatile jewel and energy tracer, local +Z axis.
  tracer(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
    color: number,
    width: number,
  ) {
    const dx = u - x,
      dy = v - y,
      dz = w - z
    const l = Math.hypot(dx, dy, dz)
    if (l < 0.001) return
    this.stamp('ray', ray, x, y, z, color, Math.atan2(dx, dz), width, width, l, -Math.asin(dy / l), 0, 1)
  }
  band(
    x: number,
    y: number,
    z: number,
    c: number,
    r: number,
    spin = 0,
    tilt = 0,
    roll = 0,
    ornate = false,
  ) {
    this.stamp(ornate ? 'seal' : 'loop', ornate ? seal : loop, x, y, z, c, spin, r, r, r, tilt, roll, 1)
  }
  spark(x: number, y: number, z: number, c: number, r: number, elongate = 1) {
    this.stamp('spark', crystal, x, y, z, c, this.t, r, r * elongate, r, 0, 0, 1)
  }
}
export function crystal(f: Fabric) {
  f.sweep(
    [
      [0, -1, 0, 0.001],
      [0, 0.22, 0, 0.57],
      [0, 0.72, 0, 0.39],
      [0, 1, 0, 0.001],
    ],
    0xffffff,
    5,
  )
}
function ray(f: Fabric) {
  f.sweep(
    [
      [0, 0, 0, 0.47],
      [0, 0, 0.17, 1],
      [0, 0, 0.91, 0.57],
      [0, 0, 1, 0.08],
    ],
    0xffffff,
    5,
  )
}
function circle(f: Fabric, r: number, width: number, parts: number, skip = 0) {
  const p = (i: number, d: number) =>
    new Vector3(Math.cos((i * Math.PI * 2) / parts) * d, 0, Math.sin((i * Math.PI * 2) / parts) * d)
  for (let i = 0; i < parts; i++) {
    if (skip && i % skip === 0) continue
    f.quad(p(i, r - width), p(i + 1, r - width), p(i + 1, r), p(i, r), 0xffffff)
  }
}
function loop(f: Fabric) {
  circle(f, 1, 0.038, 32)
}
function seal(f: Fabric) {
  circle(f, 1, 0.024, 48)
  circle(f, 0.874, 0.057, 48, 4)
  circle(f, 0.614, 0.027, 6)
  for (let j = 0; j < 6; j++) {
    const u = (j * Math.PI) / 3
    const tip = (r: number, t = 0) => new Vector3(r * Math.sin(u + t), 0, r * Math.cos(u + t))
    f.quad(tip(0.38), tip(0.73, 0.083), tip(1.125), tip(0.73, -0.083), 0xffffff)
  }
}
