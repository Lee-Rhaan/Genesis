import { Signs } from './sign'
import { planet } from './planet'
import { ecosystems } from './oceanLife'
import { villages } from './village'
import type { Point } from '../world/math'
import { Contact } from './contact'
import { Distant } from './distant'
import {
  BufferAttribute,
  BufferGeometry,
  LineLoop,
  LineBasicMaterial,
  DoubleSide,
  Frustum,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { Island } from '../world/island'
import type { State } from '../sim/model'
import { hour } from '../sim/model'
import { Lens } from './camera'
import { ground } from './ground'
import { atmosphere } from './sky'
import { flora } from './flora'
import { Creature } from './animal'
import type { Settings } from './quality'
export function renderer(canvas: HTMLCanvasElement, aa: boolean) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: aa,
    powerPreference: 'high-performance',
  })
  if (!context)
    throw Error('WebGL 2 is unavailable. Enable graphics acceleration or try a different browser.')
  return new WebGLRenderer({ canvas, context, antialias: aa })
}
export class View {
  scene = new Scene()
  signs = new Signs(this.scene)
  contact = new Contact(this.scene)
  distant!: Distant
  farPoints = new Map<number, Vector3>()
  actors = new Map<number, Creature>()
  terrain
  globe
  towns
  oceanLife
  subject = 0
  item = 0
  motion = 0
  sky!: ReturnType<typeof atmosphere>
  plants!: ReturnType<typeof flora>
  lens
  map
  radius = 22
  brush = new LineLoop(
    new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(192), 3)),
    new LineBasicMaterial({ color: 0x9fffea, transparent: true, opacity: 0.94, depthTest: false }),
  )
  ring = new Mesh(
    new RingGeometry(0.98, 1.02, 64),
    new MeshBasicMaterial({ color: 0x83f5cc, side: DoubleSide }),
  )
  visible = 0
  selected = 0
  layer = 0
  frame = 0
  lastBatch = -1
  lastPaint = -1
  lastTime = -1
  frustum = new Frustum()
  private projection = new Matrix4()
  constructor(
    readonly gpu: WebGLRenderer,
    s: State,
  ) {
    this.map = new Island(s.seed, s.config)
    this.lens = new Lens(this.map)
    this.globe = this.map.atlas ? planet(this.map) : undefined
    this.oceanLife = ecosystems(this.scene, this.map)
    this.towns = villages(this.scene, this.map, this.contact)
    this.terrain = ground(this.map, this.scene)
  }
  prepareEnvironment() {
    const gpu = this.gpu
    this.sky = atmosphere(gpu, this.scene, this.map)
    this.plants = flora(this.map, this.scene, this.sky.uniforms.t, this.terrain.shade)
  }
  prepareCreatures() {
    this.distant = new Distant(this.scene, this.map)
    this.ring.rotation.x = -Math.PI / 2
    this.scene.add(this.ring, this.brush)
    this.brush.visible = false
    this.brush.frustumCulled = false
  }
  resize(q: Settings) {
    const { camera } = this.lens
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    this.gpu.setPixelRatio(Math.min(1.6, devicePixelRatio ** 0.5) * q.resolution)
    this.gpu.setSize(innerWidth, innerHeight, false)
    this.lastBatch = -1
  }
  draw(
    s: State,
    q: Settings,
    dt: number,
    t: number,
    speed: number,
    home: boolean,
    light = hour(s),
    snap = false,
  ) {
    const { gpu, lens, scene } = this,
      { camera } = lens
    lens.sensitivity = q.sensitivity
    lens.reduced = q.reduced
    lens.update(s, dt, t, home, snap || this.frame === 0)
    if (this.lastPaint !== this.layer || (this.layer > 2 && this.lastTime !== Math.floor(t))) {
      this.terrain.paint(this.layer, s, this.subject)
      this.lastPaint = this.layer
      this.lastTime = Math.floor(t)
    }
    if (this.globe && lens.space) {
      this.lastBatch = -1
      this.visible = this.towns.people = this.towns.buildings = 0
      this.globe.draw(
        gpu,
        lens,
        this.terrain.mesh.geometry.getAttribute('color') as BufferAttribute,
        t,
        home,
        this.layer,
        s,
      )
      return
    }
    const eye = camera.position
    this.sky.uniforms.quality.value = Number(q.water)
    this.terrain.tide.value = t
    this.sky.update(light, t, s.rain, lens.center, lens.current.d, q.shadowSize, -eye.y)
    if (q.shadows !== gpu.shadowMap.enabled) {
      gpu.shadowMap.enabled = q.shadows
      scene.traverse((o) => {
        if (o instanceof Mesh) o.material.needsUpdate = true
      })
    }
    this.frustum.setFromProjectionMatrix(
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    this.terrain.lod(lens.current.d, lens.center, this.frustum, q.shadows, eye.y < 0)
    gpu.shadowMap.autoUpdate = false
    gpu.shadowMap.needsUpdate = q.shadows && (snap || this.frame % 2 === 0 || lens.current.d < 25)
    if (t - this.lastBatch > 0.31 || snap) {
      this.plants(
        eye,
        lens.center,
        this.layer ? 0.13 : q.vegetation,
        this.layer ? 0 : q.grass,
        q.range,
        s,
        this.frustum,
      )
      this.lastBatch = t
    }
    if (speed) this.motion += dt * Math.min(2, Math.sqrt(speed))
    this.oceanLife.draw(s, eye, this.motion)
    this.signs.update(s, s.tick, this.motion, (x, z) => this.map.height(x, z))
    this.contact.reset()
    this.towns.draw(s, eye, this.frustum, this.motion, this.sky.uniforms.day.value, this.layer)
    this.visible = 0
    this.frame++
    this.ring.visible = false
    if (this.brush.visible) {
      const attr = this.brush.geometry.getAttribute('position')
      for (let j = 0; j < 64; j++) {
        const x = lens.center.x + this.radius * Math.sin((Math.PI * j) / 32),
          z = lens.center.z + this.radius * Math.cos((Math.PI * j) / 32)
        attr.setXYZ(j, x, Math.max(this.map.height(x, z), this.map.water(x, z)) + 0.2, z)
      }
      attr.needsUpdate = true
    }
    this.distant.reset()

    const p = new Vector3()
    const living = new Set<number>()
    for (const a of s.animals) {
      living.add(a.id)
      p.set(a.x, this.map.height(a.x, a.z) + 1, a.z)
      const distance = p.distanceTo(eye),
        fine = distance < q.detail || this.selected === a.id
      let actor = this.actors.get(a.id)
      const seen = this.frustum.containsPoint(p)
      if (!fine && distance > (q.range < 0.8 ? 46 : 70)) {
        if (actor) {
          actor.dispose(scene)
          this.actors.delete(a.id)
        }
        if (seen) {
          this.distant.add(a)
          this.visible++
          let cached = this.farPoints.get(a.id)
          if (!cached) {
            cached = new Vector3()
            this.farPoints.set(a.id, cached)
          }
          cached.copy(p).project(camera)
        } else this.farPoints.delete(a.id)
        continue
      }
      this.farPoints.delete(a.id)
      if (!actor || actor.fine !== fine) {
        actor?.dispose(scene)
        actor = new Creature(a, fine, scene)
        this.actors.set(a.id, actor)
      }
      actor.a = a
      actor.mesh.visible = seen
      if (!seen) continue
      this.visible++
      if (fine || this.frame % 4 === a.id % 4 || actor.mesh.position.y === 0)
        actor.animate(this.map, dt * (fine ? 1 : 4), t, speed, home)
      this.contact.add(this.map, actor)
      if (this.selected === a.id) {
        this.ring.visible = true
        this.ring.position.copy(actor.mesh.position)
        this.ring.position.y += 0.09
        this.ring.scale.setScalar(Math.max(1.32, distance * 0.012))
        this.ring.rotation.order = 'YXZ'
        this.ring.rotation.y = actor.mesh.rotation.y
        this.ring.rotation.x = actor.mesh.rotation.x - Math.PI / 2
      }
    }
    for (const id of this.farPoints.keys()) if (!living.has(id)) this.farPoints.delete(id)
    for (const [id, actor] of this.actors) {
      if (living.has(id)) continue
      actor.a.health = 0
      actor.animate(this.map, dt, t, 1, false)
      if (actor.roll > 0.985) {
        actor.dispose(scene)
        this.actors.delete(id)
      }
    }
    gpu.render(scene, camera)
  }
  project(p: Point) {
    if (this.lens.space) return this.globe?.project(p)
    const v = new Vector3(p.x, this.map.height(p.x, p.z) + 3.5, p.z)
    if (!this.frustum.containsPoint(v)) return
    v.project(this.lens.camera)
    return { x: (0.5 + 0.5 * v.x) * innerWidth, y: (0.5 - 0.5 * v.y) * innerHeight }
  }
  nearby(x: number, y: number) {
    if (this.lens.space || this.lens.current.d > 56) return ''
    let best = 22,
      action = ''
    for (const targets of [this.towns.picks, this.oceanLife.picks]) {
      for (const [id, point] of targets) {
        const p = point.clone().project(this.lens.camera)
        if (p.z > 1 || p.z < 0) continue
        const d = Math.hypot((p.x + 1) * innerWidth * 0.5 - x, (1 - p.y) * innerHeight * 0.5 - y)
        if (d < best) {
          best = d
          action = targets === this.towns.picks ? 'person:' + id : 'line:' + Math.floor(id / 100)
        }
      }
    }
    for (const [id, point] of this.towns.objects) {
      const p = point.clone().project(this.lens.camera)
      if (p.z > 1 || p.z < 0) continue
      const d = Math.hypot((p.x + 1) * innerWidth * 0.5 - x, (1 - p.y) * innerHeight * 0.5 - y)
      if (d < best) {
        best = d
        action = id.startsWith('named')
          ? 'person:' + id.slice(5)
          : id.startsWith('grave')
            ? 'family:' + id.slice(5) + ':grave'
            : id.startsWith('monument')
              ? 'myth:monuments:' + id.slice(8)
              : id.startsWith('relic')
                ? 'myth:relics:' + id.slice(5)
                : id.startsWith('plot:') || id.startsWith('myth:') || id.startsWith('family:')
                  ? id
                  : 'show:' + id
      }
    }
    return action
  }
  pick(x: number, y: number) {
    if (this.lens.space) return { id: 0, point: this.globe?.pick(x, y) }
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.lens.camera)
    let best = 22,
      id = 0
    for (const [k, p] of this.farPoints) {
      const d = Math.hypot((p.x + 1) * innerWidth * 0.5 - x, (1 - p.y) * innerHeight * 0.5 - y)
      if (d < best) {
        best = d
        id = k
      }
    }
    for (const [k, actor] of this.actors) {
      if (!actor.mesh.visible) continue
      const p = actor.mesh.position.clone()
      p.y += 0.92
      p.project(this.lens.camera)
      const d = Math.hypot((p.x + 1) * innerWidth * 0.5 - x, (1 - p.y) * innerHeight * 0.5 - y)
      if (d < best) {
        best = d
        id = k
      }
    }
    const direct = ray.intersectObjects(
      [...this.actors.values()].filter((a) => a.mesh.visible).map((a) => a.mesh),
      false,
    )[0]
    return {
      id: direct?.object.userData.id ?? id,
      point: ray.intersectObject(this.terrain.mesh)[0]?.point,
    }
  }
  dispose() {
    const materials = new Set<Material>()
    this.scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose()
        materials.add(o.material)
        if ('isInstancedMesh' in o) (o as import('three').InstancedMesh).dispose()
      }
      if ('shadow' in o) (o as import('three').DirectionalLight).shadow.dispose()
    })
    this.brush.geometry.dispose()
    this.brush.material.dispose()
    this.signs.dispose()
    this.towns.dispose()
    this.globe?.dispose()
    this.terrain.dispose()
    for (const m of materials) {
      if ('map' in m) (m as MeshBasicMaterial).map?.dispose()
      m.dispose()
    }
    this.scene.clear()
  }
}
