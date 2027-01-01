import { Color, DoubleSide, InstancedMesh, MeshLambertMaterial, Object3D, type Scene } from 'three'
import type { Animal, Species } from '../sim/model'
import { smooth } from '../world/math'
import type { Island } from '../world/island'
import { Shape } from './shape'

// Beyond individual inspection range, one indexed silhouette is reused per species.
function outline(kind: Species) {
  const s = new Shape(),
    stag = kind === 'Ridgehorn',
    c = stag ? 0xcd8244 : 0x514f65,
    d = stag ? 0x5b3324 : 0x191621
  const y = stag ? 1.26 : 0.93,
    h = y + (stag ? 0.75 : 0.28)
  s.sweep(
    [
      [0, y, -1, 0.13],
      [0, y, -0.61, 0.39],
      [0, y, 0, 0.39, 0.425],
      [0, y, 0.59, 0.4, 0.46],
      [0, y, 0.85, 0.12],
    ],
    c,
    6,
  )
  s.sweep(
    [
      [0, y, 0.58, 0.31],
      [0, h, 0.96, 0.22],
      [0, h, 1.19, 0.21],
      [0, h - 0.1, 1.52, 0.091],
    ],
    c,
    5,
  )
  for (const side of [-1, 1]) {
    for (const z of [-0.58, 0.58]) {
      const x = side * 0.26
      s.sweep(
        [
          [x, y, z, 0.165],
          [x, y * 0.54, z - 0.07, 0.093],
          [x, 0, z, 0.063, undefined, d],
        ],
        c,
        4,
      )
    }
    s.sweep(
      [
        [side * 0.15, h + 0.1, 1, 0.08],
        [side * 0.29, h + (stag ? 0.68 : 0.34), 0.81, 0.002],
      ],
      d,
      3,
    )
  }
  s.sweep(
    [
      [0, y, -0.9, 0.085],
      [0, y - 0.48, stag ? -1.2 : -1.91, 0.047],
    ],
    d,
    4,
  )
  return s.mesh()
}
export class Distant {
  dummy = new Object3D()
  tint = new Color()
  materials = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  geometries = { Ridgehorn: outline('Ridgehorn'), Duskfang: outline('Duskfang') }
  batches = new Map<Species, InstancedMesh>()
  constructor(
    readonly scene: Scene,
    readonly map: Island,
  ) {}
  reset() {
    for (const batch of this.batches.values()) batch.count = 0
  }
  add(a: Animal) {
    let batch = this.batches.get(a.kind)
    if (!batch || batch.count >= batch.instanceMatrix.count) {
      const old = batch
      batch = new InstancedMesh(this.geometries[a.kind], this.materials, old ? old.count * 2 : 128)
      batch.count = old?.count || 0
      batch.frustumCulled = false
      if (old) {
        batch.instanceMatrix.array.set(old.instanceMatrix.array)
        batch.setColorAt(0, this.tint)
        batch.instanceColor!.array.set(old.instanceColor!.array)
        this.scene.remove(old)
        old.dispose()
      }
      this.batches.set(a.kind, batch)
      this.scene.add(batch)
    }
    const o = this.dummy
    o.position.set(a.x, this.map.height(a.x, a.z), a.z)
    o.rotation.y = a.heading
    o.scale.setScalar(a.genes.size * (0.56 + 0.44 * smooth(0, 0.94, a.age)))
    o.updateMatrix()
    batch.setMatrixAt(batch.count, o.matrix)
    batch.setColorAt(batch.count++, this.tint.setScalar(a.genes.coat))
    batch.instanceMatrix.needsUpdate = true
    batch.instanceColor!.needsUpdate = true
  }
}
