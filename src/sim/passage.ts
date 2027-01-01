import { YEAR } from './age'
import type { Journey } from './deep'

export interface Checkpoint {
  wall: number
  tick: number
  speed: number
  rate: number
  cap: number
  ask: boolean
  pending?: Journey
}
export function due(c: Checkpoint, now: number, tick: number) {
  if (
    !Number.isFinite(now) ||
    !Number.isFinite(c.wall) ||
    now < c.wall ||
    now - c.wall > 366 * 86400000 ||
    c.speed <= 0 ||
    c.rate <= 0 ||
    tick < c.tick
  )
    return 0
  const target = c.tick + Math.min(Math.floor(((now - c.wall) * c.rate) / 100), c.cap * YEAR)
  return Number.isSafeInteger(target) ? Math.max(0, target - tick) : 0
}
export function resolution(ticks: number) {
  return ticks < 600
    ? 'Detailed wildlife and community updates'
    : ticks > YEAR * 1000
      ? 'Evolutionary epochs up to 10,000 years. Climate and regional populations are estimated. Individual histories are sampled.'
      : 'Demographic and historical steps. Wildlife generations, meals, travel and citizen lifetimes are sampled.'
}
