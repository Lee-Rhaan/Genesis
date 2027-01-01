export const tiers = ['Performance', 'Balanced', 'High', 'Ultra']
export function preset(i: number) {
  return {
    resolution: [0.68, 0.84, 1, 1.28][i],
    shadows: i > 0,
    shadowSize: [512, 1024, 2048, 2048][i],
    vegetation: [0.53, 0.73, 0.92, 1][i],
    grass: [0.25, 0.54, 0.88, 1][i],
    water: i > 0,
    range: [0.68, 0.84, 1, 1.26][i],
    detail: [11, 18, 28, 48][i],
  }
}
export const defaults = {
  ...preset(2),
  mode: 'Auto',
  alerts: 'Major',
  autoWatch: 'Off',
  target: 60,
  scale: 1,
  sensitivity: 1,
  reduced: false,
  diagnostics: false,
  awayMode: 'Selected speed',
  awaySpeed: 5,
  awayLimit: 10,
  askAway: true,
  aa: true,
}
export type Settings = typeof defaults
export class Auto {
  next = 0
  frames = 0
  elapsed = 0
  level = 2
  spare = 0
  frame(ms: number, t: number, q: Settings) {
    if (q.mode !== 'Auto' || t < this.next) return
    this.frames++
    this.elapsed += ms
    if (this.elapsed < 3200) return
    const avg = this.elapsed / this.frames
    this.frames = 0
    this.elapsed = 0
    const slow = avg > 1240 / q.target
    this.spare = avg < 1050 / q.target ? this.spare + 1 : 0
    if ((slow && this.level > 0) || (this.spare >= 5 && this.level < 3)) {
      this.level += slow ? -1 : 1
      this.spare = 0
      this.next = t + (slow ? 3 : 24)
      Object.assign(q, preset(this.level))
      return true
    }
  }
}
