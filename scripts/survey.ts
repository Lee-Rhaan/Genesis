import { traits } from '../src/sim/model'
import { validate } from '../src/storage'
import { World } from '../src/sim/world'
for (const seed of [7421, 113, 1947, 53278]) {
  const start = performance.now(),
    w = new World(seed),
    s = w.s
  console.log(seed, w.h.map.lake, w.h.water.size, w.h.land.length)
  for (let t = 1; t <= Number(process.argv[2] || 7200); t++) {
    w.step()
    if (t % 900 === 0) {
      const bad = s.animals.filter(
        (a) =>
          !w.h.walk(a.x, a.z) ||
          !Number.isFinite(a.health) ||
          !traits.every((k) => a.genes[k] >= 0.67 && a.genes[k] <= 1.33),
      ).length
      const causes: Record<string, number> = {}
      for (const d of s.dead) {
        const key = d.cause.split(' ')[0]
        causes[key] = (causes[key] ?? 0) + 1
      }
      console.log(
        t,
        s.samples.at(-1)?.counts,
        s.births,
        causes,
        'food',
        s.samples.at(-1)?.food.toFixed(2),
        'gen',
        s.generation,
        'stuck',
        s.animals.filter((a) => a.stuck >= 10).length,
        'invalid',
        bad,
      )
      if (
        bad ||
        s.food.some((v) => v < 0 || !Number.isFinite(v)) ||
        s.events.length > 256 ||
        s.animals.length !== 100 + s.births - s.deaths ||
        s.animals.length > 1200
      )
        throw Error('invalid')
    }
  }
  console.log('ms', performance.now() - start)
  validate(JSON.parse(JSON.stringify(s)))
  for (const kind of ['Ridgehorn', 'Duskfang']) {
    const everyone = [...s.animals, ...s.dead.map((d) => d.animal)]
    const child = everyone.find(
      (a) =>
        a.kind === kind &&
        a.parents.length === 2 &&
        a.parents.every((id) => everyone.some((b) => b.id === id)),
    )
    if (child)
      console.log(
        'Inheritance',
        kind,
        child.id,
        child.genes.size,
        child.parents.map((id) => [id, everyone.find((b) => b.id === id)!.genes.size]),
      )
  }
}
