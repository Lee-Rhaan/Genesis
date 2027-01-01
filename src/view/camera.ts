import { scaleOf } from './fabric'
import { phase, style } from '../sim/urban'
import { importance, population, stage } from '../sim/society'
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
  director = false
  nextCut = 0
  sensitivity = 1
  reduced = false
  constructor(readonly map: Island) {}
  stop() {
    this.elevation = 0
    this.watched = 0
    this.follow = 0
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
    } else if (this.director && this.nextCut < t) {
      const groups = s.civic.societies.filter((g) => population(g))
      const event = s.events
        .filter((e) => e.id > this.lastEvent && (e.groups || e.category === 'climate'))
        .sort((a, b) => importance(b) - importance(a))[0]
      const a = s.animals.find((a) => a.action === 'Pursue') ?? s.animals[this.shot % s.animals.length]
      const g =
        groups.find((g) => g.id === event?.groups?.[0] && g.id !== this.lastGroup) ??
        groups[this.shot % groups.length]
      this.follow = 0
      this.watched = 0
      this.caption = ''
      const lines = s.age.lines.filter((l) => l.family % 2 === 0 && l.count),
        shoal = lines[this.shot % lines.length]
      const battle = s.age.pairs.find((p) => p.war)
      const route = battle && s.civic.links.find((l) => l.a === battle.a && l.b === battle.b)
      const port = g && s.age.polities[g.id].fleet ? s.age.polities[g.id].coast.at(-1) : undefined
      const all = this.interest === 'All'
      if (this.interest === 'Space' && this.map.atlas) {
        this.globe(groups[this.shot % groups.length] ?? this.map.lake)
        this.director = true
        this.caption = Object.values(s.age.polities).reduce((n, p) => n + p.orbit, 0) + ' orbital relays'
      } else if (this.interest === 'Wildlife' && a) {
        this.track(s, a.id, this.shot % 2 === 0)
        this.caption = a.kind + ' · ' + a.action
      } else if ((this.interest === 'Oceans' || (all && this.shot % 9 === 2)) && shoal) {
        this.focus(shoal, 8, 0.12, 0)
        this.dive = true
        this.caption = shoal.name + ' · ' + shoal.count + ' in local population'
      } else if ((this.interest === 'Conflict' || (all && this.shot % 7 === 1)) && route?.path.length) {
        this.focus(
          route.path[battle?.front ?? Math.floor(route.path.length / 2)] ?? route.path[0],
          19,
          0.45,
        )
        this.caption = 'Disputed route · ' + battle!.rounds + ' rounds'
      } else if (this.shot % 8 === 4 && port) {
        this.focus(port, 15, 0.3)
        this.caption = g.name + ' · sailing vessel'
      } else if (all && this.shot % 7 === 5 && this.map.atlas) {
        this.globe(g ?? this.map.lake)
        this.director = true
      } else if ((all && this.shot % 7 === 3 && a) || (!g && a)) {
        this.track(s, a.id, true)
        this.caption = a.kind + ' · ' + a.action
      } else if (this.shot % 7 === 6 || !g) {
        this.focus(this.map.atlas?.continents[this.shot % 3].lake ?? this.map.lake, 189, 0.56)
        this.caption = 'Regional survey'
      } else if (this.shot % 7 === 4 && s.civic.cargo.length) {
        const load = s.civic.cargo[0]
        this.focus(load.path[load.index], 34, 0.64)
        this.caption = 'Trade · ' + load.good
      } else {
        this.lastGroup = g.id
        this.watched = g.id
        this.focus(g, this.shot % 2 ? 38 : 25, 0.49)
        if (event?.groups?.includes(g.id)) {
          this.caption = event.text
          this.lastEvent = event.id
        } else this.caption = g.name + ' · ' + stage(g) + ' · ' + population(g) + ' people'
      }
      this.shot++
      this.nextCut = t + 16
    }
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
    p.y = Math.max(level(p.x, p.z) + 0.52, p.y)
    const base = this.center.y - (c.d < 14 ? 0.91 : 0)
    if (c.d < 128)
      for (let j = 1; j <= 8; j++) {
        const u = j / 9
        p.y = Math.max(p.y, base + (level(mix(c.x, p.x, u), mix(c.z, p.z, u)) + 0.14 - base) / u)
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
