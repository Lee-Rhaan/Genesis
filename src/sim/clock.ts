import { rules } from './model'
export class Clock {
  pending = 0
  advance(elapsed: number, speed: number, step: () => void, now = () => performance.now()) {
    if (!speed) {
      this.pending = 0
      return 0
    }
    this.pending = Math.min(1.2, this.pending + elapsed * speed)
    const start = now()
    let ticks = 0
    while (this.pending >= rules.dt - 1e-9 && ticks < 12 && now() - start < 12) {
      step()
      ticks++
      this.pending -= rules.dt
    }
    return ticks
  }
}
