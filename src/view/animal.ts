import { Color, DoubleSide, Mesh, MeshLambertMaterial, type Scene } from 'three'
import { angle, clamp, mix, smooth } from '../world/math'
import type { Island } from '../world/island'
import type { Animal } from '../sim/model'
import { Shape, type Ring } from './shape'
const coal = 0x261b21,
  cream = 0xffe3b3,
  hoof = 0x362830
const coat = (a: Animal) =>
  new Color(a.kind === 'Ridgehorn' ? 0xc67834 : 0x434051).multiplyScalar(a.genes.coat ** 2).getHex()
const skin = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
function anatomy(a: Animal, fine: boolean) {
  const g = a.genes,
    stag = a.kind === 'Ridgehorn',
    s = new Shape(),
    c = coat(a),
    n = fine ? 16 : 7
  const dark = stag ? 0x62352a : 0x211e2a,
    pale = stag ? cream : 0x998884
  const marks: number[] = []
  const mark = () => marks.push(s.points.length / 3)
  const y = stag ? 1.24 : 0.94
  const ring = (z: number, dy: number, w: number, h: number): Ring => [0, y + dy, z, w, h]
  s.sweep(
    [
      ring(-1, 0, 0.036, 0.09),
      ring(-0.91, 0.01, 0.24, 0.29),
      ring(-0.73, 0.045, 0.346, 0.385),
      ring(-0.51, 0.02, 0.39, 0.41),
      ring(-0.21, 0.014, 0.368, 0.387),
      ring(0.08, 0, 0.378, 0.45),
      ring(0.36, 0, 0.4, 0.483),
      ring(0.61, 0.027, 0.372, 0.467),
      ring(0.79, 0.039, 0.283, 0.35),
      ring(0.88, 0.04, 0.1, 0.21),
      ring(0.91, 0.05, 0.01, 0.01),
    ],
    c,
    n,
    0,
    (i, j, h, col) => {
      if (h < y - 0.26 || (i === 1 && h > y)) col.set(pale)
      else if (h > y + 0.365) col.set(dark)
      else if (!stag && i % 2 === 0 && h > y - 0.06) col.set(0x292637)
      else col.multiplyScalar(1 + (h - y) * 0.45)
      if (j % n === 0) col.multiplyScalar(0.96)
    },
  )
  if (fine)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = -0.69 + i * 0.18,
          w = sign * (0.352 + 0.02 * Math.sin(i))
        s.sweep(
          [
            [w * 0.83, y + 0.26, z, 0.012],
            [w, y + 0.12, z + 0.033, 0.042],
            [w * 1.03, y - 0.01, z + 0.11, 0.003],
          ],
          stag ? 0xf4ce8a : 0x171828,
          5,
        )
      }
    }
  mark()
  const h = y + (stag ? 0.78 : 0.32)
  s.sweep(
    [
      [0, y - 0.14, 0.49, 0.34, 0.32],
      [0, y + 0.19, 0.65, 0.34, 0.385],
      [0, y + (stag ? 0.48 : 0.27), 0.81, 0.253, 0.28],
      [0, h, 0.95, 0.166, 0.186],
      [0, h + 0.03, 1.03, 0.11, 0.12],
    ],
    c,
    n,
    0,
    (_i, _j, _y, col) => col.multiplyScalar(0.91),
  )
  if (fine) {
    for (let j = 0; j < 13; j++) {
      const f = j / 13,
        z = 0.34 + f * 0.49,
        top = y + 0.371 + f * (stag ? 0.54 : 0.13)
      const w = 0.041 - 0.015 * f
      s.sweep(
        [
          [0, top - 0.115, z, w * 1.3],
          [0, top + 0.029, z - 0.02, w],
          [0, top + 0.09 + 0.043 * Math.sin(j * 8.4), z - 0.064, 0.002],
        ],
        j % 3 ? dark : 0x5b3928,
        5,
      )
    }
  }
  // Neck ridge and throat blaze
  s.sweep(
    [
      [0, y + 0.32, 0.29, 0.069],
      [0, y + 0.46, 0.49, 0.095],
      [0, h + 0.18, 0.82, 0.083],
      [0, h + 0.16, 1, 0.01],
    ],
    dark,
    7,
  )
  s.sweep(
    [
      [0, y - 0.13, 0.874, 0.055],
      [0, y + 0.22, 1, 0.135],
      [0, h, 1.14, 0.07],
    ],
    pale,
    8,
  )
  const face = (z: number, dy: number, w: number, r: number, col = c): Ring => [0, h + dy, z, w, r, col]
  s.sweep(
    [
      face(0.82, 0.038, 0.05, 0.09),
      face(0.94, 0.052, 0.18, 0.225),
      face(1.08, 0.04, 0.218, 0.24),
      face(1.21, 0.01, 0.191, 0.19),
      face(1.32, -0.057, 0.14, 0.125, pale),
      face(stag ? 1.53 : 1.44, -0.115, 0.131, 0.113, pale),
      face(stag ? 1.575 : 1.49, -0.11, 0.119, 0.084, coal),
      face(stag ? 1.6 : 1.5, -0.1, 0.001, 0.001, coal),
    ],
    c,
    n,
    0,
    (_i, _j, v, col) => {
      if (v < h - 0.135) col.set(pale)
      if (v > h + 0.172) col.lerp(new Color(pale), 0.44)
      if (v < h - 0.07 && _i > 2 && _i < 5) col.multiplyScalar(0.81)
    },
  )
  for (const side of [-1, 1]) {
    const x = side * 0.19
    if (fine) {
      s.sweep(
        [
          [x * 0.9, h + 0.063, 1.114, 0.003],
          [x * 1.075, h + 0.059, 1.17, 0.06, 0.055],
          [x * 0.91, h + 0.052, 1.265, 0.004],
        ],
        coal,
        9,
      )
      s.sweep(
        [
          [x * 1.21, h + 0.067, 1.158, 0.003],
          [x * 1.22, h + 0.068, 1.189, 0.022],
          [x * 1.17, h + 0.07, 1.21, 0.004],
        ],
        0xfbb453,
        7,
      )
      s.sweep(
        [
          [x * 1.32, h + 0.074, 1.18, 0.009],
          [x * 1.32, h + 0.074, 1.195, 0.01],
        ],
        0xfffbed,
        5,
      )
      s.sweep(
        [
          [x, h + 0.12, 1.07, 0.01],
          [x * 1.09, h + 0.127, 1.146, 0.028],
          [x * 0.86, h + 0.09, 1.31, 0.008],
        ],
        pale,
        6,
      )
    }
    if (stag) {
      const l = g.ornament * (a.female ? 0.69 : 1)
      const horn: Ring[] = []
      for (let j = 0; j <= n; j++) {
        const t = j / n
        horn.push([
          side * (0.128 + l * (0.24 * Math.sin(t * 2.5) + 0.055 * t)),
          h + 0.18 + l * (t * 0.79 + 0.06 * Math.sin(t * 6)),
          1.023 - l * (0.48 * t + 0.095 * Math.sin(5 * t)),
          0.09 * (1 - t * 0.99) * (j % 2 ? 0.9 : 1),
          undefined,
          t > 0.6 ? 0xf1ce89 : j % 2 ? 0x563627 : 0x966338,
        ])
      }
      s.sweep(horn, dark, fine ? 9 : 5)
    }
  }
  mark()
  for (const side of [-1, 1]) {
    s.sweep(
      [
        [side * 0.125, h + 0.135, 0.949, 0.038],
        [side * 0.23, h + 0.237, 0.91, 0.091, 0.062],
        [side * (stag ? 0.45 : 0.288), h + (stag ? 0.35 : 0.441), 0.825, 0.004],
      ],
      dark,
      8,
    )
    s.sweep(
      [
        [side * 0.16, h + 0.16, 1, 0.023],
        [side * 0.234, h + 0.243, 0.98, 0.058, 0.029],
        [side * (stag ? 0.41 : 0.278), h + (stag ? 0.332 : 0.4), 0.86, 0.003],
      ],
      0xe8ae88,
      7,
    )
  }
  mark()
  const l = g.ornament
  s.sweep(
    [
      [0, y + 0.25, -0.76, 0.088],
      [0, y + 0.15, -1, 0.092],
      [0, y - 0.02, -1.14, 0.078],
      [0, y - 0.32, -1.24, 0.049],
      [0, y - 0.49, -1.26 - (stag ? 0.02 : 0.51) * l, 0.065, undefined, dark],
      [0, y - (stag ? 0.57 : 0.34), -1.28 - (stag ? 0.01 : 0.77) * l, 0.039, undefined, pale],
      [0, y - (stag ? 0.62 : 0.29), -1.29 - (stag ? 0.01 : 0.78) * l, 0.004],
    ],
    c,
    fine ? 9 : 5,
  )
  mark()
  for (const dir of [1, -1])
    for (const side of [-1, 1]) {
      const x = side * 0.245,
        z = dir * 0.565,
        w = stag ? 0.072 : 0.095
      const limb = (v: number, offset: number, r: number, col = c): Ring => [
        x * (v > 0.78 ? 0.84 : 1),
        y * v,
        z + offset,
        r,
        r * 1.17,
        col,
      ]
      s.sweep(
        [
          limb(1.22, 0, 0.067),
          limb(1, 0.01, 0.2),
          limb(0.79, dir === 1 ? -0.075 : 0.082, 0.176),
          limb(0.59, dir === 1 ? -0.09 : 0.14, 0.115),
          limb(0.36, dir === 1 ? 0.038 : -0.131, w * 1.14, dark),
          limb(0.16, dir === 1 ? -0.012 : -0.084, w * 0.76, dark),
          limb(0.102, 0, w * 0.89, pale),
          limb(0.074, 0.024, w, hoof),
          limb(0.036, 0.061, w * 1.24, hoof),
          limb(0, 0.056, w * 1.22, hoof),
          limb(0, 0.054, 0.002, hoof),
        ],
        c,
        fine ? 10 : 5,
      )
      mark()
    }
  const geo = s.mesh(),
    base = new Float32Array(s.points)
  const length = (g.legs - 1) * 0.65
  for (let i = 1; i < base.length; i += 3) base[i] += length * clamp(base[i] / y)
  return { geo, base, marks, y: y + length }
}
export class Creature {
  model: ReturnType<typeof anatomy>
  mesh: Mesh
  phase: number
  bend = 0
  rest = 0
  roll = 0
  constructor(
    public a: Animal,
    public fine: boolean,
    scene: Scene,
  ) {
    this.model = anatomy(a, fine)
    this.mesh = new Mesh(this.model.geo, skin)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.rotation.order = 'YXZ'
    this.mesh.position.set(a.x, 0, a.z)
    this.mesh.rotation.y = a.heading
    this.mesh.userData.id = a.id
    scene.add(this.mesh)
    this.phase = a.id * 2.39
  }
  animate(map: Island, dt: number, t: number, speed: number, staged: boolean) {
    const {
      mesh: m,
      model: { base, geo, marks, y },
      a,
    } = this
    const action = a.action,
      moving = a.speed > 0 && !staged,
      low = action === 'Drink' || action === 'Graze'
    const blend = 1 - Math.exp(-dt * 10)
    m.position.x = mix(m.position.x, a.x, blend)
    m.position.z = mix(m.position.z, a.z, blend)
    m.rotation.y += angle(a.heading - m.rotation.y) * blend
    const size = a.genes.size * mix(0.54, 1, smooth(0, 0.94, a.age)),
      x = m.position.x,
      z = m.position.z,
      dx = Math.sin(m.rotation.y),
      dz = Math.cos(m.rotation.y)
    const front = map.height(x + dx * size * 0.57, z + dz * size * 0.57),
      back = map.height(x - dx * size * 0.57, z - dz * size * 0.57)
    const floor = (front + back) * 0.5
    m.position.y = floor
    m.rotation.x = -Math.atan2(front - back, 1.14 * size)
    m.scale.setScalar(size)
    if (!this.fine && speed === 0) return
    const u = t + a.id * 23.53,
      run = clamp((a.speed - 1.6) / 4)
    this.phase += ((dt * Math.min(speed, 2) * a.speed) / (1.12 + run * 1.5) / size) * Math.PI * 2
    const phase = this.phase
    this.bend = mix(this.bend, low ? 1 : 0, blend * 0.48)
    this.rest = mix(this.rest, action === 'Rest' ? 0.66 : action === 'Stalk' ? 0.16 : 0, blend * 0.45)
    this.roll = mix(this.roll, a.health <= 0 ? 1 : 0, blend * 0.35)
    m.rotation.z = this.roll * 1.51
    const bob =
      (moving ? 0.044 * Math.sin(phase * 2) : 0.017 * Math.sin(u * 2)) - this.rest + this.roll * 0.29
    const dip = this.bend * (a.kind === 'Ridgehorn' ? 1.54 : 1.09) + 0.05 * Math.cos(u * 1.52)
    const twist = 0.154 * Math.sin(u * 0.975) * (moving ? 0.2 : 1)
    const cos = Math.cos(dip),
      sin = Math.sin(dip),
      attr = geo.attributes.position
    const feet = []
    for (let j = 0; j < 4; j++) {
      const stride = phase + [0, Math.PI, Math.PI + 0.25, 0.25][j] + run * (j % 2 ? 1.48 : 0)
      const fx = j % 2 ? 0.245 : -0.245,
        fz = (j < 2 ? 0.565 : -0.565) + (moving ? Math.sin(stride) * (0.284 + 0.33 * run) : 0)
      const elevation = map.height(x + size * (dz * fx + dx * fz), z + size * (-dx * fx + dz * fz))
      feet.push([
        fz - (j < 2 ? 0.565 : -0.565),
        (elevation - floor) / size +
          Math.sin(m.rotation.x) * fz +
          (moving ? Math.max(0, Math.cos(stride)) * (0.22 + 0.12 * run) : 0),
      ])
    }
    for (let i = 0; i < attr.count; i++) {
      let x = base[3 * i],
        h = base[3 * i + 1],
        z = base[3 * i + 2]
      if (i >= marks[3]) {
        const [stride, lift] = feet[i < marks[4] ? 0 : i < marks[5] ? 1 : i < marks[6] ? 2 : 3],
          k = clamp(h / y)
        z += stride * (1 - k) + this.rest * Math.sin(k * Math.PI) * 0.33
        h += lift * (1 - k) + bob * k
      } else {
        if (i >= marks[0] && i < marks[2]) {
          const weight = smooth(0.26, 0.88, z)
          const dy = h - y,
            dz = z - 0.58
          h += ((cos - 1) * dy - sin * dz) * weight
          z += ((cos - 1) * dz + sin * dy) * weight
          x += twist * weight * (z - 0.52)
          if (i >= marks[1]) z += 0.062 * Math.sin(u * 4) * Math.max(0, Math.sin(u * 1.3))
        } else if (i >= marks[2]) {
          x += Math.sin(u * 3.51) * Math.max(0, -z - 0.85) * 0.36
        } else if (a.kind === 'Duskfang' && moving) x += 0.058 * Math.sin(z * 2 + phase)
        h += bob
      }
      attr.setXYZ(i, x, h, z)
    }
    attr.needsUpdate = true
  }
  dispose(scene: Scene) {
    scene.remove(this.mesh)
    this.mesh.geometry.dispose()
  }
}
