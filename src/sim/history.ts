import type { Point } from '../world/math'
import { dist } from '../world/math'
import { type Entry, type State, seconds, species, traits } from './model'
export function record(
  s: State,
  category: Entry['category'],
  text: string,
  cause: string,
  value: number,
  p: Point = { x: 0, z: 0 },
  ids: number[] = [],
  severity: Entry['severity'] = 'info',
) {
  if (category === 'climate' && s.events.some((e) => e.text === text && seconds(s) - e.time < 2160))
    return
  if (category === 'life' && text.endsWith(' died') && severity === 'info' && s.deaths > 1) return
  s.events.unshift({
    id: ++s.serial,
    time: seconds(s),
    category,
    severity,
    text,
    cause,
    value,
    ids,
    x: p.x,
    z: p.z,
  })
  if (s.events.length > 256) {
    const i = s.events.findLastIndex(
      (e) =>
        (e.severity === 'info' || e.category === 'climate') &&
        !e.groups &&
        e.category !== 'intervention' &&
        !e.text.startsWith('First'),
    )
    s.events.splice(
      i > 0
        ? i
        : s.events.findLastIndex(
            (e, j) => j > 0 && e.category !== 'intervention' && e.severity === 'info',
          ),
      1,
    )
  }
}
export function census(s: State, total: number) {
  const groups = species.map((k) => s.animals.filter((a) => a.kind === k))
  const counts = groups.map((g) => g.length),
    food = s.food.reduce((a, b) => a + b, 0) / total
  const time = seconds(s)
  const stats = groups.map((g) =>
    traits.map((key) => {
      const bins = [0, 0, 0, 0, 0]
      let sum = 0
      for (const a of g) {
        const v = a.genes[key]
        sum += v
        bins[Math.min(4, Math.floor((v - 0.67) / 0.132))]++
      }
      return { mean: sum / (g.length || 1), bins }
    }),
  )
  const prev = s.samples.at(-6)
  s.samples.push({ time, counts, food, traits: stats })
  if (s.samples.length > 240) s.samples.shift()
  if (!s.scarce && food < 0.55) {
    s.scarce = true
    record(
      s,
      'ecology',
      'Forage depleted',
      'Consumption and drying exceeded regrowth',
      food,
      undefined,
      [],
      'warning',
    )
  }
  if (food > 0.72) s.scarce = false
  for (let i = 0; i < groups.length; i++) {
    const n = counts[i],
      was = s.baseline[i],
      g = groups[i]
    if (was && n === 0)
      record(
        s,
        'life',
        species[i] + ' extinct',
        'No living individuals remain',
        0,
        undefined,
        [],
        'critical',
      )
    else if (n && Math.abs(n - was) >= Math.max(2, 0.22 * was)) {
      record(
        s,
        'ecology',
        species[i] + (n > was ? ' growth' : ' decline'),
        was + ' → ' + n + ' living individuals',
        n,
        g[0],
        [g[0].id],
        n < was ? 'warning' : 'info',
      )
    } else continue
    s.baseline[i] = n
  }
  if (
    prev &&
    counts[0] > 5 &&
    prev.counts[0] > 5 &&
    Math.abs(stats[0][0].mean - prev.traits[0][0].mean) > 0.045
  )
    record(
      s,
      'genetics',
      'Ridgehorn size shifted',
      'A change in the living population mean',
      stats[0][0].mean,
      groups[0][0],
    )
  const herd = groups[0].filter((a) => a.id <= 20)
  if (herd.length >= 5) {
    const p = herd.reduce((p, a) => ({ x: p.x + a.x / herd.length, z: p.z + a.z / herd.length }), {
      x: 0,
      z: 0,
    })
    if (time - s.lastMigration > 65 && dist(s.herd, p) > 23) {
      record(
        s,
        'ecology',
        'Herd range shifted',
        'Founding herd centre moved ' + Math.round(dist(s.herd, p)) + ' m',
        herd.length,
        p,
        herd.map((a) => a.id),
      )
      s.herd = p
      s.lastMigration = time
    }
  }
}
