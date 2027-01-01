import { population, has } from './sim/society'
import type { View } from './view/scene'
import type { Snapshot } from './sim/worker'
import type { Settings } from './view/quality'
export const scenes = [
  'Planetary orbit',
  'Continent',
  'Canopy',
  'Coastal water',
  'Wildlife',
  'Settlement growth',
  'People at work',
  'Village after dusk',
  'Historical time',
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
    blockedWorkRoutes: v.towns.blocked,
    inaccessibleEntrances: v.towns.unreachable,
    renderedStreetMetres: Math.round(v.towns.roadLength),
    shipments: s.state.civic.cargo.length,
    regionalLineages: s.state.age.lines.filter((x) => x.count).length,
    conflicts: s.state.age.pairs.filter((x) => x.war).length,
    orbiters: Object.values(s.state.age.polities).reduce((sum, p) => sum + p.orbit, 0),
    drawCalls: info.calls,
    triangles: info.triangles,
    societies: s.state.civic.societies.filter((g) => population(g)).length,
    regionalPopulations: s.state.civic.climates.map((_, i) =>
      s.state.civic.societies.filter((g) => g.zone === i).reduce((a, g) => a + population(g), 0),
    ),
    settlements: s.state.civic.societies.filter((g) => has(g, 'Hut')).length,
    visibleInhabitants: v.towns.people,
    buildings: v.towns.buildings,
    snapshotBytes: s.snapshotBytes,
    civicMsPerTick: s.civicMs,
    otherMsPerTick: Math.max(0, s.ms - s.civicMs),
    daysPerSecond: s.tps / 1800,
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
    const i = Math.floor(Math.min(this.duration - 0.01, this.elapsed) / 8) % scenes.length
    const l = v.lens
    if (this.index !== i) {
      this.index = i
      this.route.push(scenes[i])
      l.stop()
      speed(i === 8 ? 80 : i === 6 ? 1 : i === 7 ? 5 : 20)
      const a = s.state.animals
      const herd = a.find((b) => b.kind === 'Ridgehorn')
      const g = s.state.civic.societies
        .filter((g) => population(g))
        .sort((a, b) => b.plots.length - a.plots.length)[0]
      const land = v.map.atlas?.continents[0]
      if (i === 0) l.globe(land ?? v.map.lake)
      else if (i === 1) l.focus(land ?? v.map.lake, 339, 0.83, 0.11)
      else if (i === 2) l.focus({ x: -103, z: -113 }, 37, 0.4)
      else if (i === 3) l.focus({ x: -234, z: -31 }, 91, 0.34, -0.7)
      else if (i === 4 && herd) l.track(s.state, herd.id, true)
      else if (g) l.focus(g, i === 6 ? 12 : 39, i === 6 ? 0.18 : 0.59, 0.23)
      else l.overview()
      l.orbit = true
    }
    return i === 7 ? 21 : i === 5 ? 17.15 : undefined
  }
}
