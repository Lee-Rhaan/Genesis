import { type Intervention, intervene, control, actor } from './miracles'
import { begin, releaseOnLoad, type Scenario } from './scenario'
import { power } from './powers'
import { Publisher } from './updates'
export type { Snapshot } from './updates'
import { dawn, type Config } from '../world/planet'
import { World } from './world'
import type { Change, State } from './model'
import type { Point } from '../world/math'
import { Clock } from './clock'
export interface Command {
  act?: Intervention
  scenario?: Scenario
  steer?: { id: number; x: number; z: number; run: boolean; fly: boolean }
  seed?: number
  load?: State
  config?: Config
  watch?: number
  speed?: number
  fence?: number
  commitRate?: boolean
  track?: number
  change?: Change
  radius?: number
  point?: Point
  ack?: boolean
  power?: string
  subject?: number
}
let publisher: Publisher,
  snapshotBytes = 0,
  civicMs = 0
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
import { block } from './deep'
let credit = 0
const clock = new Clock()
function send(force = false, committedRate?: number, fence?: number, result?: string) {
  const frame = publisher.pack(force)
  // Sample the JSON-equivalent payload once per timing window, plus transferred binary.
  if (!snapshotBytes) {
    const { stock, cells, ...rest } = frame
    snapshotBytes =
      new TextEncoder().encode(JSON.stringify(rest)).length +
      (stock?.byteLength ?? 0) +
      (cells?.byteLength ?? 0)
  }
  postMessage(
    { ...frame, result, committedRate, fence, ms, tps, snapshotBytes, civicMs },
    { transfer: frame.stock ? [frame.stock.buffer] : [] },
  )
  waiting = true
}
self.onmessage = ({ data: c }: MessageEvent<Command>) => {
  if (c.ack) {
    waiting = false
    return
  }
  if (c.seed !== undefined) {
    world = new World(c.seed, c.load, undefined, c.load?.config ?? c.config ?? dawn)
    if (c.scenario) begin(world, c.scenario)
    if (c.load) releaseOnLoad(world)
    publisher = new Publisher(world)
    last = measure = performance.now()
    clock.pending = 0
  }
  if (c.speed !== undefined) {
    credit = clock.pending = 0
    speed = c.speed
    last = performance.now()
  }
  const result = c.act ? intervene(world.s, world.h, c.act) : undefined
  if (c.steer) {
    const v = c.steer
    const subject = actor(world.s, v.id)
    if (subject?.gift?.body) control(world.s, world.h, subject, v.x, v.z, v.run, v.fly)
    if (waiting) return
  }
  if (c.power) power(world.s, c.power, c.subject ?? 0)
  if (c.watch) {
    const g = world.s.civic.societies.find((g) => g.id === c.watch)
    if (g) g.tracked = !g.tracked
  }
  if (c.track) {
    const a = world.ids.get(c.track)
    if (a) a.tracked = !a.tracked
  }
  if (c.change && c.point) world.intervene(c.change, c.point, c.radius)
  send(
    !!c.act || !!c.change || !!c.watch || !!c.power || c.speed === 0 || !!c.commitRate || !!c.fence,
    c.commitRate ? speed : undefined,
    c.fence,
    result,
  )
}
setInterval(() => {
  if (!world) return
  const now = performance.now()
  if (speed > 80) {
    credit = Math.min(2400, credit + ((now - last) * speed) / 100)
    const start = world.s.tick,
      target = start + Math.floor(credit / 600) * 600
    while (target - world.s.tick >= 600 && performance.now() - now < 12) block(world, target)
    credit -= world.s.tick - start
    ticks += world.s.tick - start
  } else ticks += clock.advance((now - last) / 1000, speed, () => world.step())
  cost += performance.now() - now
  last = now
  if (now - measure >= 1000) {
    tps = (ticks * 1000) / (now - measure)
    ms = ticks ? cost / ticks : 0
    civicMs = ticks ? world.civicCost / ticks : 0
    world.civicCost = snapshotBytes = 0
    measure = now
    ticks = cost = 0
  }
  if (speed && !waiting && now >= next) {
    send()
    next = now + 90
  }
}, 14)
