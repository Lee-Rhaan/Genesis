import type { View } from './view/scene'
import type { Snapshot } from './sim/worker'
import type { Settings } from './view/quality'
export const scenes = [
  'Island survey',
  'Forest canopy',
  'Shoreline',
  'Ridgehorn herd',
  'Duskfang',
  'Ground level',
  'Sunset',
  '10× simulation',
]
export function summarize(frames: number[]) {
  const sorted = [...frames].sort((a, b) => a - b)
  const pick = (p: number) => sorted[Math.ceil(p * frames.length) - 1]
  const fps = (x: number[]) => (1000 * x.length) / x.reduce((a, b) => a + b, 0)
  const n = Math.max(1, Math.ceil(frames.length * 0.2))
  return {
    averageFPS: fps(frames),
    low1FPS: fps(sorted.slice(-Math.ceil(0.01 * sorted.length))),
    median: pick(0.5),
    p95: pick(0.95),
    p99: pick(0.99),
    worst: pick(1),
    earlyFPS: fps(frames.slice(0, n)),
    lateFPS: fps(frames.slice(-n)),
    frames: frames.length,
  }
}
export function diagnostics(v: View, s: Snapshot, q: Settings, losses: number, errors: string[]) {
  const { width, height } = v.gpu.domElement
  const info = v.gpu.info.render
  const perf = performance as Performance & { memory?: { usedJSHeapSize: number } }
  return {
    backend: 'WebGL 2',
    resolution: width + ' × ' + height,
    preset: q.mode,
    settings: { ...q },
    seed: s.state.seed,
    animals: s.state.animals.length,
    visible: v.visible,
    drawCalls: info.calls,
    triangles: info.triangles,
    tickMs: s.ms,
    ticksPerSecond: s.tps,
    effectiveSpeed: s.tps / 10,
    heapBytes: perf.memory?.usedJSHeapSize,
    contextLosses: losses,
    exceptions: errors.slice(),
    agent: navigator.userAgent,
  }
}
export type Report = ReturnType<typeof diagnostics> &
  ReturnType<typeof summarize> & { duration: number; stopped: boolean; route: string[] }
export class Benchmark {
  frames: number[] = []
  elapsed = 0
  index = -1
  route: string[] = []
  constructor(readonly duration: number) {}
  run(dt: number, v: View, s: Snapshot, speed: (n: number) => void) {
    this.frames.push(dt)
    this.elapsed += dt / 1000
    const i = Math.floor(Math.min(this.duration - 0.01, this.elapsed) / 9) % 8
    const l = v.lens
    if (this.index !== i) {
      this.index = i
      this.route.push(scenes[i])
      l.stop()
      speed(i === 7 ? 10 : 1)
      const a = s.state.animals
      const herd = a.find((b) => b.kind === 'Ridgehorn')
      const hunter = a.find((b) => b.action === 'Pursue') ?? a.find((b) => b.kind === 'Duskfang')
      if (i === 1) l.focus({ x: 83, z: -28 }, 39, 0.48)
      else if (i === 2) l.focus({ x: -68, z: 123 }, 65, 0.36)
      else if ((i === 3 || i === 5) && herd) l.track(s.state, herd.id, i === 3)
      else if (i === 4 && hunter) l.track(s.state, hunter.id)
      else if (i === 6) l.focus({ x: -22, z: 160 }, 118, 0.098, -1.14)
      else l.overview()
      l.orbit = true
    }
    return i === 6 ? 17.65 : undefined
  }
}
