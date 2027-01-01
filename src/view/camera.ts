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
  center = new Vector3()
  anchor = { x: 0, z: 0, d: 340, tilt: 0.87, yaw: 0 }
  current = { ...this.anchor }
  follow = 0
  herd = false
  orbit = false
  director = false
  nextCut = 0
  sensitivity = 1
  reduced = false
  constructor(readonly map: Island) {}
  stop() {
    this.follow = 0
    this.director = false
    this.herd = false
    this.orbit = false
  }
  focus(p: Point, d = 8, tilt = 0.18, yaw = this.anchor.yaw) {
    this.anchor = { x: p.x, z: p.z, d, tilt, yaw }
  }
  overview() {
    this.stop()
    this.focus({ x: 0, z: 0 }, Math.min(525, 454 / Math.min(1, this.camera.aspect)), 0.982, 0.1)
  }
  pan(dx: number, dy: number) {
    this.stop()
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
    this.anchor.yaw -= dx * this.sensitivity
    this.anchor.tilt += dy * this.sensitivity
  }
  zoom(v: number) {
    this.director = false
    this.anchor.d = clamp(this.anchor.d * Math.exp(v * this.sensitivity), 2.7, 540)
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
    if (home) {
      const wide = clamp(this.camera.aspect, 1, 2.25)
      this.focus(
        { x: -wide * 54, z: 4 },
        367,
        0.365,
        0.38 + (this.reduced ? 0 : Math.sin(t * 0.079) * 0.048),
      )
    } else if (this.director && this.nextCut < t) {
      const event = s.events.find((e) => e.time > s.tick * 0.1 - 14 && e.ids.length)
      const target =
        s.animals.find((a) => a.action === 'Pursue') ??
        s.animals.find((a) => a.id === event?.ids[0]) ??
        s.animals[Math.floor(t * 7) % s.animals.length]
      if (target)
        this.track(
          s,
          target.id,
          target.action === 'Herd' || (target.kind === 'Ridgehorn' && t % 30 > 15),
        )
      else this.focus(this.map.lake, 125, 0.57)
      this.nextCut = t + 16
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
    const level = (x: number, z: number) => Math.max(this.map.height(x, z), this.map.water(x, z))
    this.center.set(c.x, level(c.x, c.z) + (home ? 1.43 : c.d < 14 ? 1 : 1.35), c.z)
    const span = c.d * Math.cos(c.tilt)
    const p = this.camera.position
    p.set(
      c.x + span * Math.sin(c.yaw),
      this.center.y + c.d * Math.sin(c.tilt),
      c.z + span * Math.cos(c.yaw),
    )
    p.y = Math.max(level(p.x, p.z) + 0.52, p.y)
    const base = this.center.y - (c.d < 14 ? 0.91 : 0)
    if (c.d < 128)
      for (let j = 1; j <= 8; j++) {
        const u = j / 9
        p.y = Math.max(p.y, base + (level(mix(c.x, p.x, u), mix(c.z, p.z, u)) + 0.14 - base) / u)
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
