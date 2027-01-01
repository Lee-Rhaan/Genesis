import {
  Color,
  DoubleSide,
  InstancedMesh,
  MeshLambertMaterial,
  MeshBasicMaterial,
  Object3D,
  type Frustum,
  type BufferGeometry,
  type Scene,
  Vector3,
  PlaneGeometry,
  SpriteMaterial,
  Sprite,
  CanvasTexture,
} from 'three'
import {
  population,
  costs,
  complete,
  has,
  type Society,
  type Plot,
  type Structure,
} from '../sim/society'
import type { State } from '../sim/model'
import type { Island } from '../world/island'
import { dist, clamp, type Point } from '../world/math'
import { building, grain, settler } from './architecture'
import { Shape } from './shape'

function citizens() {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  // Per-instance gait is stored in the otherwise unused homogeneous row.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    float stride=instanceMatrix[0].w, lean=instanceMatrix[1].w;
    float side=sign(position.x);
    if(position.y<.47){
      transformed.z+=side*stride*(.54-position.y);
      transformed.y+=max(0.,side*stride)*.10;
    }
    if(position.y>.65) transformed.z+=(position.y-.65)*lean;
    if(abs(position.x)>.23&&position.y>.7){
      transformed.z+=(1.23-position.y)*(lean-.61*side*stride);
      transformed.y+=lean*.24;
    }`,
      )
      .replace(
        '#include <project_vertex>',
        `
    vec4 mvPosition=vec4((instanceMatrix*vec4(transformed,1.)).xyz,1.);
    mvPosition=modelViewMatrix*mvPosition;
    gl_Position=projectionMatrix*mvPosition;`,
      )
  }
  return material
}
function firelight() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#fff4a6')
  gradient.addColorStop(0.14, '#ffae41')
  gradient.addColorStop(0.42, '#ff822153')
  gradient.addColorStop(1, '#ff771000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false })
}
export function villages(scene: Scene, map: Island) {
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  const batches = new Map<string, InstancedMesh>()
  const light = firelight(),
    lights: Sprite[] = []
  const dummy = new Object3D(),
    color = new Color(),
    p = new Vector3()
  const api = {
    buildings: 0,
    people: 0,
    draw,
    dispose() {
      light.map?.dispose()
      light.dispose()
      for (const v of lights) scene.remove(v)
    },
  }
  function batch(
    k: string,
    geo: () => BufferGeometry,
    m: MeshBasicMaterial | MeshLambertMaterial = mat,
    max = 512,
  ) {
    const old = batches.get(k)
    if (old) return old
    const mesh = new InstancedMesh(geo(), m, max)
    mesh.count = 0
    mesh.castShadow = k !== 'trail' && k !== 'smoke' && k !== 'person'
    mesh.receiveShadow = k !== 'person'
    mesh.frustumCulled = false
    mesh.userData.groups = []
    batches.set(k, mesh)
    scene.add(mesh)
    return mesh
  }
  const people = batch('person', settler, citizens())
  const trail = batch(
    'trail',
    () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: 0x947445, polygonOffset: true, polygonOffsetFactor: -2 }),
    4800,
  )
  const sack = batch('pack', () =>
    new Shape()
      .sweep(
        [
          [0, -0.22, 0, 0.128],
          [0, 0.1, 0, 0.18],
          [0, 0.22, 0, 0.065],
        ],
        0xac7338,
      )
      .mesh(),
  )
  const smoke = batch(
    'smoke',
    () =>
      new Shape()
        .sweep(
          [
            [0, -0.6, 0, 0.1],
            [0, 0, 0, 0.65],
            [0, 0.64, 0, 0.01],
          ],
          0xffffff,
          6,
          0.18,
        )
        .mesh(),
    new MeshBasicMaterial({ color: 0xf7ebdf, transparent: true, opacity: 0.135, depthWrite: false }),
  )
  function put(b: InstancedMesh, x: number, y: number, z: number, yaw = 0, w = 1, h = w, d = w, id = 0) {
    if (b.count >= b.instanceMatrix.count) return
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, yaw, 0)
    if (b === trail) {
      const dx = Math.sin(yaw) * 0.5,
        dz = Math.cos(yaw) * 0.5
      dummy.rotation.order = 'YXZ'
      dummy.rotation.x = -Math.atan(map.height(x + dx, z + dz) - map.height(x - dx, z - dz))
      dummy.rotation.z = Math.atan(map.height(x + dz, z - dx) - map.height(x - dz, z + dx))
    }
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    b.userData.groups[b.count] = id
    b.setMatrixAt(b.count++, dummy.matrix)
  }
  let lightIndex = 0
  function sprite(x: number, y: number, z: number, size: number) {
    const l = lights[lightIndex] ?? new Sprite(light)
    if (!lights[lightIndex]) {
      scene.add(l)
      lights.push(l)
    }
    lightIndex++
    l.visible = true
    l.position.set(x, y, z)
    l.scale.setScalar(size)
  }
  function path(a: Point, b: Point, width: number) {
    const n = Math.ceil(dist(a, b) / 1.15),
      yaw = Math.atan2(b.x - a.x, b.z - a.z)
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n,
        x = a.x + (b.x - a.x) * u,
        z = a.z + (b.z - a.z) * u
      if (map.habitable(x, z)) put(trail, x, map.height(x, z) + 0.041, z, yaw, width, 1, 1.35)
    }
  }
  function draw(s: State, eye: Vector3, frustum: Frustum, t: number, day: number, layer: number) {
    for (const b of batches.values()) b.count = 0
    for (const l of lights) l.visible = false
    lightIndex = api.buildings = api.people = 0
    const terrain = (a: Point) => map.height(a.x, a.z)
    const structure = (b: Plot, g?: Society) => {
      const y = terrain(b)
      if (!frustum.containsPoint(p.set(b.x, y + 1, b.z)) || eye.distanceTo(p) > 410) return
      const progress = g ? clamp(b.work / costs[b.kind][3], 0.11, 1) : 0.23
      const yaw = g ? Math.atan2(g.x - b.x, g.z - b.z) : 0
      const mesh = batch(b.kind, () => building(b.kind as Structure))
      put(mesh, b.x, y, b.z, yaw, 1, progress, 1, g?.id)
      mesh.setColorAt(
        mesh.count - 1,
        color.set(g ? 0xffffff : 0x776c5f).multiplyScalar(0.91 + 0.14 * Math.cos(b.x)),
      )
      api.buildings++
      if (!g || !complete(b)) return
      if (b.kind === 'Field') {
        put(batch('grain', grain), b.x, y + 0.21, b.z, yaw, 1, 0.19 + b.crop * 0.078, 1, g.id)
      } else if (b.kind === 'Camp' && has(g, 'Camp')) {
        const flame = has(g, 'Camp') && g.crafts.includes('Fire')
        if (flame) {
          sprite(b.x, y + 0.83, b.z + 2.35, 1.46 + 0.3 * Math.sin(t * 6))
          for (let j = 0; j < 6; j++) {
            const dy = (t + j * 0.71) % 4.26
            put(smoke, b.x + 0.072 * dy * dy, y + 1.09 + dy, b.z + 2.35, dy, 0.21 + dy * 0.16)
          }
        }
      } else if (day < 0.77 && g.crafts.includes('Fire') && b.kind !== 'Well') {
        sprite(b.x + Math.sin(yaw) * 1.85, y + 0.94, b.z + Math.cos(yaw) * 1.85, 1.95 * (1 - day))
      }
    }
    for (const b of s.civic.ruins) structure(b)
    for (const g of s.civic.societies) {
      const n = population(g),
        d = eye.distanceTo(p.set(g.x, terrain(g), g.z))
      if (!n || d > 430) continue
      for (const b of g.plots) {
        structure(b, g)
        if (b.visits > 3 && d < 105) path(g, b, 0.32 + (0.54 * b.visits) / 100)
      }
      if (d > 112) continue
      const count = Math.min(n, d < 43 ? 24 : 10)
      for (let j = 0; j < count; j++) {
        const a = 2.4 * j + g.id,
          phase = t * 0.34 + j * 1.81
        const target = g.plots[j % g.plots.length]
        const span = target ? Math.atan2(target.x - g.x, target.z - g.z) : a
        const resting = j % 5 === 0
        const speed = resting ? 0 : Math.cos(phase)
        const step = resting ? 0.17 : 0.5 + 0.5 * Math.sin(phase)
        const reach = target && dist(g, target) > 4 ? dist(g, target) - 2.35 : 4 + (j % 4)
        const r = 2.61 + step * (reach - 2.61)
        const yaw = reach < 5.1 ? a : span + 0.12 * Math.sin(a)
        const x = g.x + Math.sin(yaw) * r,
          z = g.z + Math.cos(yaw) * r
        if (!map.habitable(x, z) || g.plots.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < 4.25)) continue
        const y = map.height(x, z)
        if (!frustum.containsPoint(p.set(x, y + 0.8, z))) continue
        const size = j % 7 === 6 ? 0.75 : 0.96 + 0.05 * Math.sin(a)
        put(
          people,
          x,
          y,
          z,
          resting ? yaw + Math.PI : speed < 0 ? yaw + Math.PI : yaw,
          size,
          resting ? size * 0.83 : size,
          size,
          g.id,
        )
        const i = people.count - 1,
          m = people.instanceMatrix.array
        const working =
          step > 0.76 &&
          (!target || target.kind === 'Field' || !complete(target) || target.kind === 'Workshop')
        m[i * 16 + 3] = Math.sin(t * 5.5 + j) * 0.39 * Math.abs(speed)
        m[i * 16 + 7] = working
          ? 0.39 + 0.19 * Math.sin(t * 4)
          : j % 5 === 0
            ? 0.14 * Math.sin(t * 2)
            : 0.04
        people.setColorAt(i, color.set(g.color).lerp(new Color(0xffe9d3), 0.35 + 0.32 * Math.cos(a)))
        if (j % 4 === 1)
          put(
            sack,
            x - Math.sin(yaw) * 0.23 * Math.sign(speed),
            y + size,
            z - Math.cos(yaw) * 0.23 * Math.sign(speed),
          )
        api.people++
      }
    }
    for (const link of s.civic.links) {
      if (link.trades || layer === 14) {
        let previous: Point = s.civic.societies.find(v=>v.id===link.a)!
        for (const q of link.path) {
          path(previous, q, layer === 14 ? 2 : 0.79)
          previous = q
        }
      }
    }
    for (const c of s.civic.cargo) {
      const q = c.path[c.index]
      put(sack, q.x, terrain(q) + 0.52, q.z, 0, 2)
    }
    for (const b of batches.values()) {
      b.visible = b.count > 0
      if (!b.visible) continue
      b.instanceMatrix.needsUpdate = true
      b.boundingSphere = null
      if (b.instanceColor) b.instanceColor.needsUpdate = true
    }
  }
  return api
}
