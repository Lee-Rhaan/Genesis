import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  type Scene,
} from 'three'
import type { State } from '../sim/model'
import { readAgent } from '../sim/minds'
import { mythPose, type Sign } from '../sim/traditions'

// A single indexed, colour-faded surface for each apparition. A luminous
// crown over the gathering and a smaller winding pair of dream ribbons.
function apparition(dream: boolean) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const add = (x: number, y: number, z: number, hex: number, alpha: number) => {
    const c = new Color(hex)
    colors.push(c.r, c.g, c.b, alpha)
    positions.push(x, y, z)
  }
  const quad = (i: number) => indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  const tau = Math.PI * 2
  const steps = dream ? 40 : 88
  function arc(radius: number, thickness: number, drop: number, layer: number, glow = false) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        theta = t * tau + layer * Math.PI
      const crease = dream ? Math.sin(Math.PI * t) : 1
      const a = Math.cos(theta),
        b = Math.sin(theta)
      const height = dream
        ? t * 1.94 - 1 + 0.1 * Math.sin(2 * theta)
        : layer === 0
          ? 0.28 + 0.92 * (0.5 + 0.5 * Math.cos(theta * 8)) ** 2
          : -0.28 + 0.2 * Math.sin(theta * 3)
      const r = dream ? radius * (0.38 + 0.76 * crease) : radius + 0.15 * Math.sin(theta * 5)
      const n = positions.length / 3
      const cold = dream ? 0xc1adff : 0x78f5e6,
        warm = dream ? 0x91f5ff : 0xffda95
      add(a * r, height, b * r, layer ? warm : cold, crease * (glow ? 0.4 : 0.98))
      add(
        a * (r + thickness),
        height - drop,
        b * (r + thickness),
        layer ? cold : warm,
        glow ? 0 : crease * 0.77,
      )
      if (i < steps) quad(n)
    }
  }
  for (const k of [0, 1]) {
    arc(dream ? 0.97 : k ? 4.76 : 5.5, dream ? 0.035 : 0.12, dream ? 0.079 : 0.17, k)
    arc(dream ? 0.97 : k ? 4.76 : 5.5, dream ? -0.15 : -0.56, dream ? 0.35 : 3.65, k, true)
  }
  // Double pyramids keep a diamond silhouette from low and high angles.
  const n = dream ? 7 : 16
  for (let i = 0; i < n; i++) {
    const theta = (i * tau) / n,
      r = dream ? 0.85 : i % 2 ? 4.4 : 5.48
    const x = r * Math.cos(theta),
      z = r * Math.sin(theta),
      y = dream ? 0.21 * i - 0.7 : i % 2 ? 0.44 : 2.1
    const w = dream ? 0.065 : i % 2 ? 0.16 : 0.27,
      k = positions.length / 3
    const c = dream ? 0xaffaff : 0xffffd6
    add(x, y + 3.1 * w, z, c, 1)
    add(x, y - 2.7 * w, z, c, 1)
    for (let j = 0; j < 4; j++)
      add(x + w * Math.cos(j * Math.PI * 0.5), y, z + w * Math.sin(j * Math.PI * 0.5), c, 0.96)
    for (let j = 0; j < 4; j++) {
      const a = k + 2 + j,
        b = k + 2 + ((j + 1) % 4)
      indices.push(k, a, b, k + 1, b, a)
    }
  }
  if (!dream) {
    // Narrow illuminated falloff guides the eye from the sign to the subject.
    for (let i = 0; i <= 24; i++) {
      const t = (i * tau) / 24,
        x = Math.cos(t),
        z = Math.sin(t),
        k = positions.length / 3
      add(x * 2.3, -0.27, z * 2.3, 0xffffcc, 0.27)
      add(x * 0.72, -8.2, z * 0.72, 0x8aeedf, 0.03)
      if (i < 24) quad(k)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4))
  geo.setIndex(indices)
  return geo
}

// The Neris skiff has a fluted upper carapace and a luminous skirt.
// Rings form a continuous surface with two contrast bands.
function vessel() {
  const p: number[] = [],
    c: number[] = [],
    ix: number[] = []
  const rings = [
    [0, -3, 0x7fffff, 0],
    [1, -0.8, 0x62fccc, 0.35],
    [1.6, -0.47, 0x233d58, 1],
    [4.4, -0.21, 0x618bad, 1],
    [4.5, 0, 0xfaf4af, 1],
    [4.48, 0.09, 0x8affff, 1],
    [2.6, 0.44, 0x142740, 1],
    [1.6, 0.55, 0x34637f, 1],
    [1.45, 0.99, 0x7fffff, 1],
    [1.39, 1.14, 0xafdfe9, 1],
    [0, 1.7, 0x285775, 1],
  ]
  for (const [j, [r, y, color, alpha]] of rings.entries()) {
    for (let i = 0; i < 72; i++) {
      const angle = (i * Math.PI) / 36,
        radius = r * (1 + 0.137 * Math.cos(3 * angle)),
        tone = new Color(color).multiplyScalar(i % 6 === 0 ? 0.65 : 1)
      p.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      c.push(tone.r, tone.g, tone.b, alpha)
      if (j) {
        const a = j * 72 + i,
          b = j * 72 + ((i + 1) % 72)
        ix.push(a - 72, b - 72, a, a, b - 72, b)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(c), 4))
  geo.setIndex(ix)
  return geo
}
export class Signs {
  private shapes = new Map<string, BufferGeometry>()
  private pool: Mesh<BufferGeometry, MeshBasicMaterial>[] = []
  constructor(private scene: Scene) {}
  private shape(kind: Sign['kind']) {
    let geometry = this.shapes.get(kind)
    if (!geometry) {
      geometry = kind === 'Neris visitor' ? vessel() : apparition(kind === 'Dream')
      this.shapes.set(kind, geometry)
    }
    return geometry
  }
  update(s: State, tick: number, seconds: number, height: (x: number, z: number) => number) {
    for (const mesh of this.pool) mesh.visible = false
    const realm = s.age.realm
    if (!realm?.magic || !realm.myth.signs?.length) return
    let count = 0
    for (const sign of realm.myth.signs) {
      if (sign.until <= tick || sign.since > tick || count >= 4) continue
      const dream = sign.kind === 'Dream'
      const geometry = this.shape(sign.kind)
      let mesh = this.pool[count]
      if (!mesh) {
        const mat = new MeshBasicMaterial({
          transparent: true,
          vertexColors: true,
          depthWrite: false,
          side: DoubleSide,
          toneMapped: false,
        })
        mat.forceSinglePass = true
        mesh = new Mesh(geometry, mat)
        mesh.renderOrder = 5
        this.scene.add(mesh)
        this.pool.push(mesh)
      }
      count++
      mesh.geometry = geometry
      const resident = dream
        ? s.age.polities[sign.group]?.people.find((c) => c.id === sign.actor)
        : undefined
      const at =
        resident?.gift?.body ??
        (resident && (mythPose(s, resident.id, tick) ?? readAgent(resident, tick))) ??
        sign
      const phase = seconds * (dream ? 0.7 : 0.26) + sign.id
      const fade = Math.min(1, (sign.until - tick) / 28)
      const y = height(at.x, at.z) + (dream ? 1.64 + (resident?.gift?.body?.lift ?? 0) : 8.85)
      mesh.position.set(at.x, y + Math.sin(phase * 2.6) * (dream ? 0.15 : 0.34), at.z)
      if (sign.kind === 'Neris visitor') {
        const u = (tick - sign.since) / (sign.until - sign.since)
        mesh.position.y += 35 * Math.max(0, 1 - u * 5, 1 - (1 - u) * 5) ** 2
      }
      mesh.rotation.set(Math.cos(phase) * (dream ? 0.21 : 0.085), phase, Math.sin(phase) * 0.08)
      mesh.scale.setScalar((0.88 + 0.12 * fade) * (1 + 0.045 * Math.sin(phase * 2)))
      mesh.material.opacity = fade * (0.88 + 0.1 * Math.cos(phase * 2.8))
      mesh.visible = true
    }
  }
  dispose() {
    for (const mesh of this.pool) {
      this.scene.remove(mesh)
      mesh.material.dispose()
    }
    for (const shape of this.shapes.values()) shape.dispose()
    this.shapes.clear()
    this.pool.length = 0
  }
}
