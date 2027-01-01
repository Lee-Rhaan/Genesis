import { locate } from '../sim/miracles'
import {scaleOfPerson} from '../sim/ascension'
import { scaleOf } from './fabric'
import { phase, style } from '../sim/urban'
import { Documentary } from '../presentation/documentary'
import { coordinates, groundPoint } from '../world/planet'
import { PerspectiveCamera, Vector3 } from 'three'
import type { Island } from '../world/island'
import { angle, clamp, dist, mix, type Point } from '../world/math'
import type { State } from '../sim/model'
export const bounds = (half: number, x: number, z: number, d: number, tilt: number) => ({
  x: clamp(x, -half, half),
  z: clamp(z, -half, half),
  d: clamp(d, 2.7, 540),
  tilt: clamp(tilt, -0.094, 1.54),
})
export class Lens {
  camera = new PerspectiveCamera(48, 1, 0.065, 1400)
  offsetX = 0
  offsetY = 0
  elevation = 0
  center = new Vector3()
  anchor = { x: 0, z: 0, d: 340, tilt: 0.87, yaw: 0 }
  current = { ...this.anchor }
  dive = false
  space = false
  longitude = -1.19
  latitude = 0.39
  globeScale = 1
  citizen = 0
  watched = 0
  shot = 0
  caption = ''
  lastEvent = 0
  lastGroup = 0
  globe(p: Point = this.center) {
    this.stop()
    this.dive = false
    this.space = true
    this.globeScale = 1
    const a = coordinates(p.x, p.z, this.map.half)
    this.longitude = a.longitude
    this.latitude = a.latitude
  }
  follow = 0
  herd = false
  orbit = false
  interest = 'All'
  documentary = new Documentary()
  director = false
  nextCut = 0
  sensitivity = 1
  reduced = false
  constructor(readonly map: Island) {}
  stop() {
    this.elevation = 0
    this.citizen = 0
    this.watched = 0
    this.follow = 0
    this.documentary.reset()
    this.director = false
    this.herd = false
    this.orbit = false
  }
  focus(p: Point, d = 8, tilt = 0.18, yaw = this.anchor.yaw) {
    this.dive = false
    if (this.space) {
      this.space = false
      this.current = { x: p.x, z: p.z, d: 525, yaw, tilt: 1.42 }
    }
    this.anchor = { x: p.x, z: p.z, d, tilt, yaw }
  }
  // Look in from the open water. A fixed shore-facing boom can surface or
  // clip the shelf. Select an unobstructed line of sight to the real habitat.
  habitat(p: Point & { family: number }) {
    this.elevation = 0
    if (p.family % 2) {
      this.focus(p, p.family === 1 ? 22 : 8, 0.12, 0)
      return
    }
    const bottom = this.map.height(p.x, p.z)
    const target = p.family === 4 ? bottom + 0.94 : Math.max(bottom + 0.8, -3.74)
    let yaw = 0,
      best = -Infinity
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      let clearance = 0
      for (let d = 1; d <= 9; d++) {
        const floor = this.map.height(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)
        const gap = target + d * 0.21 - floor
        clearance += Math.min(2, gap) - Math.max(0, 0.9 - gap) * 18
      }
      if (clearance > best) {
        yaw = a
        best = clearance
      }
    }
    this.focus(p, 7.8, 0.21, yaw)
    this.dive = true
    this.elevation = target - Math.max(-5.4, bottom) - 1
  }
  overview() {
    this.stop()
    if (this.map.atlas) return this.globe()
    this.focus({ x: 0, z: 0 }, Math.min(525, 454 / Math.min(1, this.camera.aspect)), 0.982, 0.1)
  }
  pan(dx: number, dy: number) {
    this.stop()
    if (this.space) {
      this.longitude -= (dx * 2.9) / innerHeight
      this.latitude = clamp(this.latitude + (dy * 2.9) / innerHeight, -1.52, 1.52)
      return
    }
    const a = this.anchor,
      c = Math.cos(a.yaw),
      s = Math.sin(a.yaw),
      rate = (this.sensitivity * a.d) / innerHeight
    a.x -= (dx * c + dy * s) * rate
    a.z -= (dy * c - dx * s) * rate
  }
  rotate(dx: number, dy: number) {
    this.director = false
    this.orbit = false
    if (this.space) {
      this.pan(dx * 160, dy * 160)
      return
    }
    this.anchor.yaw -= dx * this.sensitivity
    this.anchor.tilt += dy * this.sensitivity
  }
  zoom(v: number) {
    this.director = false
    if (this.space) {
      this.globeScale = clamp(this.globeScale * Math.exp(-v), 0.78, 2.2)
      if (this.globeScale > 1.74)
        this.focus(groundPoint(angle(this.longitude), this.latitude, this.map.half), 340, 0.97, 0)
      return
    }
    if (this.map.atlas && this.anchor.d * Math.exp(v) > 540) {
      this.globe()
      return
    }
    this.anchor.d = clamp(this.anchor.d * Math.exp(v * this.sensitivity), 2.7, 540)
  }
  // Score sightlines to the subject, preferring a side profile with a visible worksite.
  frameCitizen(s: State, id: number, p: Point & { yaw: number }, distance = 6.2) {
    const sites = s.civic.societies
      .filter((g) => dist(g, p) < 170)
      .flatMap((g) => g.plots.filter((b) => dist(p, b) < distance + 4 && phase(b) > 1))
    let best = Infinity,
      yaw = p.yaw + 1.28
    for (let i = 0; i < 16; i++) {
      const angle = p.yaw + (i * Math.PI) / 8,
        dx = Math.sin(angle),
        dz = Math.cos(angle)
      let cost = Math.abs(Math.cos(angle - p.yaw) - 0.32) * 1.6
      for (const b of sites) {
        const bx = b.x - p.x,
          bz = b.z - p.z
        const t = clamp(dx * bx + dz * bz, 0, distance)
        const gap = Math.hypot(bx - t * dx, bz - t * dz)
        cost += Math.max(0, (b.kind === 'Field' ? 1.3 : 2.92) - gap) * (t > 0 ? 7 : 0)
      }
      const x = p.x + dx * distance,
        z = p.z + dz * distance
      cost += Math.max(0, this.map.height(x, z) - this.map.height(p.x, p.z) - 1) * 4
      if (cost < best) {
        best = cost
        yaw = angle
      }
    }
    this.focus(p, distance, best > 4 ? 0.48 : 0.23, yaw)
    this.citizen = id
  }
  track(s: State, id: number, herd = false) {
    const a = s.animals.find((a) => a.id === id)
    if (a) {
      this.follow = id
      this.herd = herd
      this.focus(a, herd ? 30 : 6.45, herd ? 0.65 : 0.15, a.heading + 1.24)
    }
  }
  update(s: State, dt: number, t: number, home = false, snap = false) {
    if (home && this.map.atlas) {
      this.dive = false
      this.space = true
      return
    }
    if (home) {
      const wide = clamp(this.camera.aspect, 1, 2.25)
      this.focus(
        { x: -wide * 54, z: 4 },
        367,
        0.365,
        0.38 + (this.reduced ? 0 : Math.sin(t * 0.079) * 0.048),
      )
    } else if (this.director) this.documentary.update(s, this, t)
    if (this.space) {
      if (this.director || this.orbit) this.longitude += dt * 0.084
      return
    }
    if (this.watched) {
      const g = s.civic.societies.find((v) => v.id === this.watched)
      if (g) {
        this.anchor.x = g.x
        this.anchor.z = g.z
      }
    }
    if (this.citizen) {
      const p = Object.values(s.age.polities).find((p) => p.people.some((c) => c.id === this.citizen))
      const c = p?.people.find((c) => c.id === this.citizen)
      const pos = c && locate(s,c)
      if (c && pos) {
        this.elevation=(c.gift?.body?.lift??0)+Math.max(-.6,scaleOfPerson(c)-1)
        this.anchor.x = pos.x
        this.anchor.z = pos.z
        this.caption =
          (this.director ? p?.ledger?.specialism + '  /  ' : '') + c.name + ' · ' + pos.activity
      } else if (!c) { this.citizen = 0;this.elevation=0 }
    }
    if (this.follow) {
      const a = s.animals.find((a) => a.id === this.follow)
      if (a) {
        const group = this.herd ? s.animals.filter((b) => a.kind === b.kind && dist(a, b) < 19) : [a]
        this.anchor.x = group.reduce((sum, b) => sum + b.x, 0) / group.length
        this.anchor.z = group.reduce((sum, b) => sum + b.z, 0) / group.length
      } else this.follow = 0
    }
    if (this.orbit || this.director) this.anchor.yaw += dt * 0.083
    const b = this.anchor,
      c = this.current
    Object.assign(b, bounds(this.map.half, b.x, b.z, b.d, b.tilt))
    const k = snap || this.reduced ? 1 : 1 - Math.exp(-dt * (this.director ? 2 : this.follow ? 7 : 5))
    c.x = mix(c.x, b.x, k)
    c.z = mix(c.z, b.z, k)
    c.d = mix(c.d, b.d, k)
    c.tilt = mix(c.tilt, b.tilt, k)
    c.yaw += angle(b.yaw - c.yaw) * k
    const level = (x: number, z: number) =>
      this.dive
        ? Math.max(-5.4, this.map.height(x, z))
        : Math.max(this.map.height(x, z), this.map.water(x, z))
    this.center.set(c.x, level(c.x, c.z) + this.elevation + (home ? 1.43 : c.d < 14 ? 1 : 1.35), c.z)
    const span = c.d * Math.cos(c.tilt)
    const p = this.camera.position
    p.set(
      c.x + span * Math.sin(c.yaw),
      this.center.y + c.d * Math.sin(c.tilt),
      c.z + span * Math.cos(c.yaw),
    )
    const floor = this.dive ? (x: number, z: number) => this.map.height(x, z) : level
    p.y = Math.max(floor(p.x, p.z) + 0.52, p.y)
    const base = this.center.y - (c.d < 14 && !this.dive ? 0.91 : 0)
    if (c.d < 128)
      for (let j = 1; j <= 8; j++) {
        const u = j / 9
        p.y = Math.max(p.y, base + (floor(mix(c.x, p.x, u), mix(c.z, p.z, u)) + 0.14 - base) / u)
      }
    if (!this.dive && c.d < 85) {
      for (const g of s.civic.societies) {
        if (dist(p, g) > 155) continue
        for (const b of g.plots) {
          const gap = dist(b, p)
          if (gap > 4) continue
          const roof = level(b.x, b.z) + 0.66 + (scaleOf(b.kind, style(s, g, b), 2) * phase(b)) / 7
          p.y = Math.max(p.y, mix(p.y, roof, clamp((4 - gap) / 1.4)))
        }
      }
    }
    if (
      this.camera.projectionMatrix.elements[8] !== this.offsetX ||
      this.camera.projectionMatrix.elements[9] !== this.offsetY
    ) {
      this.camera.projectionMatrix.elements[8] = this.offsetX
      this.camera.projectionMatrix.elements[9] = this.offsetY
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
    }
    this.camera.lookAt(this.center)
    this.camera.updateMatrixWorld()
  }
}
export function controls(
  canvas: HTMLCanvasElement,
  cam: () => Lens,
  tap: (x: number, y: number, focus: boolean, context: boolean) => void,
) {
  const fingers = new Map<number, Point>()
  let start: Point = { x: 0, z: 0 },
    last: Point = start,
    drag = false,
    previous = 0,
    hold = 0
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, z: e.clientY })
    drag = fingers.size > 1
    window.clearTimeout(hold)
    if (!drag) {
      start = { x: e.clientX, z: e.clientY }
      hold = window.setTimeout(() => {
        if (!drag) {
          drag = true
          tap(start.x, start.z, false, true)
        }
      }, 540)
    }
  }
  canvas.onpointermove = (e) => {
    const a = fingers.get(e.pointerId)
    if (!a) return
    const b = { x: e.clientX, z: e.clientY },
      dx = b.x - a.x,
      dy = b.z - a.z
    if (!drag && dist(start, b) < 5) return
    drag = true
    const c = cam()
    if (fingers.size > 1) {
      const other = [...fingers.values()].find((p) => p !== a)!
      c.zoom(Math.log(Math.max(3, dist(a, other)) / Math.max(3, dist(b, other))))
      c.rotate(
        angle(Math.atan2(b.z - other.z, b.x - other.x) - Math.atan2(a.z - other.z, a.x - other.x)),
        dy * 0.003,
      )
    } else if (e.buttons === 2 || e.shiftKey) c.rotate(dx * 0.006, dy * 0.006)
    else c.pan(dx, dy)
    fingers.set(e.pointerId, b)
  }
  canvas.onpointerup = (e) => {
    clearTimeout(hold)
    if (!drag && fingers.has(e.pointerId)) {
      const now = performance.now(),
        double = now - previous < 340 && dist(last, start) < 35
      tap(e.clientX, e.clientY, double, e.button === 2)
      last = start
      previous = now
    }
    fingers.delete(e.pointerId)
  }
  canvas.onpointercancel = (e) => {
    clearTimeout(hold)
    fingers.delete(e.pointerId)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    cam().zoom(clamp(e.deltaY * 0.0014, -0.56, 0.56))
  }
}
