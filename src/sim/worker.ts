import { World } from './world'
import type { Change, State } from './model'
import type { Point } from '../world/math'
import { Clock } from './clock'
export interface Command {
  seed?: number
  load?: State
  speed?: number
  track?: number
  change?: Change
  point?: Point
  ack?: boolean
}
export interface Snapshot {
  state: State
  ms: number
  tps: number
}
let world: World,
  speed = 0,
  last = 0,
  measure = 0,
  ticks = 0,
  cost = 0,
  ms = 0,
  tps = 0,
  next = 0,
  waiting = false
const clock = new Clock()
function send() {
  postMessage({ state: world.s, ms, tps })
  waiting = true
}
self.onmessage = ({ data: c }: MessageEvent<Command>) => {
  if (c.ack) {
    waiting = false
    return
  }
  if (c.seed !== undefined) {
    world = new World(c.seed, c.load)
    last = measure = performance.now()
    clock.pending = 0
  }
  if (c.speed !== undefined) {
    speed = c.speed
    last = performance.now()
  }
  if (c.track) {
    const a = world.ids.get(c.track)
    if (a) a.tracked = !a.tracked
  }
  if (c.change && c.point) world.intervene(c.change, c.point)
  send()
}
setInterval(() => {
  if (!world) return
  const now = performance.now()
  ticks += clock.advance((now - last) / 1000, speed, () => world.step())
  cost += performance.now() - now
  last = now
  if (now - measure >= 1000) {
    tps = (ticks * 1000) / (now - measure)
    ms = ticks ? cost / ticks : 0
    measure = now
    ticks = cost = 0
  }
  if (speed && !waiting && now >= next) {
    send()
    next = now + 90
  }
}, 25)
