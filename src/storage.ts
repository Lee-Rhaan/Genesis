import { classic } from './world/planet'
import { community } from './sim/regions'
import { costs, crafts, goods, type Plot } from './sim/society'
import { activities, species, traits, type State } from './sim/model'
import { Habitat } from './sim/grid'
import { Island } from './world/island'
export function validate(data: unknown): State {
  const raw = data as State
  const s: State =
    Number(raw?.version) === 1
      ? { ...raw, version: 2, config: { ...classic }, civic: community(raw.seed, 1) }
      : raw
  const require = (ok: boolean) => {
    if (!ok) throw Error('Invalid or incompatible Genesis save')
  }
  const number = (n: number, min = 0, max = 1) => Number.isFinite(n) && n >= min && n <= max
  const id = (n: number) => Number.isSafeInteger(n) && n >= 0
  const cfg = s?.config
  require(
    typeof cfg?.planet === 'boolean' &&
      id(cfg.groups) &&
      cfg.groups <= 8 &&
      id(cfg.wildlife) &&
      cfg.wildlife <= 200 &&
      number(cfg.climate, -0.25, 0.25) &&
      number(cfg.water, 0.6, 1.4) &&
      number(cfg.resources, 0.5, 1.6) &&
      number(cfg.spread, 0.85, 1.2) &&
      id(cfg.islands) &&
      cfg.islands <= 8,
  )
  const half = cfg.planet ? 360 : 216
  const point = (p: { x: number; z: number }) => number(p.x, -half, half) && number(p.z, -half, half)
  require(s?.version === 2 && id(s.seed) && s.seed <= 4294967295 && id(s.rng) && s.rng <= 4294967295)
  require(
    [s.tick, s.nextId, s.serial, s.births, s.deaths, s.introduced, s.generation, s.interventions].every(
      id,
    ) &&
      point(s.herd) &&
      number(s.rain) &&
      number(s.weatherUntil, 0, 1e14) &&
      number(s.lastMigration, 0, 1e14),
  )
  const h = new Habitat(new Island(s.seed, cfg))
  require(
    Array.isArray(s.food) &&
      s.food.length === h.capacity.length &&
      s.food.every((x, i) => number(x, 0, h.capacity[i] + 0.00001)),
  )
  require(
    Array.isArray(s.animals) &&
      s.animals.length <= 5000 &&
      Array.isArray(s.dead) &&
      s.dead.length <= 360 &&
      s.baseline.length === 2 &&
      s.baseline.every(id),
  )
  const ids = new Set<number>()
  for (const a of [...s.animals, ...s.dead.map((d) => d.animal)]) {
    require(
      id(a.id) &&
        a.id > 0 &&
        a.id < s.nextId &&
        !ids.has(a.id) &&
        species.includes(a.kind) &&
        activities.includes(a.action),
    )
    ids.add(a.id)
    require(h.walk(a.x, a.z) && number(a.target.x, -550, 550) && number(a.target.z, -550, 550))
    require(
      traits.every((k) => number(a.genes[k], 0.67, 1.33)) &&
        [a.energy, a.health, a.hunger, a.thirst, a.fear].every((x) => number(x)),
    )
    require(
      [a.speed, a.age, a.heading, a.cool, a.ready, a.chase].every((x) => number(x, -1e12, 1e12)) &&
        [a.children, a.generation, a.other, a.stuck].every(id),
    )
    require(
      Number.isInteger(a.memory) &&
        a.memory >= -1 &&
        a.memory < h.capacity.length &&
        a.parents.length <= 2 &&
        a.parents.every(id) &&
        Array.isArray(a.path) &&
        a.path.length <= 120 &&
        a.path.every((k) => h.pass.has(k)),
    )
    require(typeof a.female === 'boolean' && typeof a.tracked === 'boolean')
  }
  require(s.dead.every((d) => typeof d.cause === 'string' && number(d.time, 0, 1e14)))
  require(
    Array.isArray(s.events) &&
      s.events.length <= 256 &&
      s.events.every(
        (e) =>
          id(e.id) &&
          point(e) &&
          number(e.time, 0, 1e14) &&
          Array.isArray(e.ids) &&
          e.ids.every(id) &&
          [e.text, e.cause, e.category, e.severity].every(
            (x) => typeof x === 'string' && x.length < 400,
          ),
      ),
  )
  require(
    Array.isArray(s.samples) &&
      s.samples.length > 0 &&
      s.samples.length <= 240 &&
      s.samples.every(
        (p) =>
          p.counts.length === 2 &&
          p.counts.every(id) &&
          number(p.food, 0, 1.01) &&
          number(p.time, 0, 1e14) &&
          p.traits.length === 2 &&
          p.traits.every(
            (g) =>
              g.length === traits.length &&
              g.every((x) => number(x.mean, 0, 1.34) && x.bins.length === 5 && x.bins.every(id)),
          ),
      ),
  )
  const c = s.civic
  const ok = (x: number) => number(x, 0, 1e14)
  const list = (xs: unknown[], limit: number) => Array.isArray(xs) && xs.length <= limit
  require(list(c.knownPairs, 120) && c.knownPairs.every(id))
  const plot = (b: Plot) =>
    point(b) && Object.hasOwn(costs, b.kind) && ok(b.work) && ok(b.crop) && ok(b.visits)
  require(
    [c.rng, c.founders, c.contacts, c.migrations, c.abandoned, c.exchanges].every(id) &&
      list(c.societies, 16) &&
      list(c.links, 120) &&
      list(c.cargo, 240) &&
      list(c.ruins, 120) &&
      c.ruins.every(plot) &&
      list(c.chronicle, 180),
  )
  require(
    c.climates.length === (cfg.planet ? 3 : 1) &&
      c.climates.every(
        (v) =>
          number(v.rain) &&
          number(v.water) &&
          number(v.heat, -1, 1) &&
          ['Mild', 'Heatwave', 'Drought', 'Flooding'].includes(v.condition),
      ),
  )
  const group = (n: number) => id(n) && n > 0 && n <= c.societies.length
  for (const [i, g] of c.societies.entries()) {
    require(
      g.id === i + 1 &&
        point(g) &&
        g.zone === h.map.zone(g.x, g.z) &&
        /^[A-Za-z]{2,20}$/.test(g.name) &&
        /^[A-Za-z ]{2,60}$/.test(g.priority) &&
        id(g.color) &&
        g.color <= 0xffffff &&
        typeof g.tracked === 'boolean',
    )
    require(
      [g.children, g.adults, g.elders, g.births, g.deaths].every(id) &&
        [
          g.since,
          g.arrived,
          g.curiosity,
          g.openness,
          g.explored,
          g.produced,
          g.consumed,
          g.spoiled,
          g.harvest,
        ].every(ok) &&
        [g.water, g.cohesion, g.pressure, g.soil].every((v) => number(v)),
    )
    require(
      goods.every((k) => ok(g.stock[k])) &&
        g.tasks.length === 4 &&
        g.tasks.every(id) &&
        list(g.route, 2400) &&
        g.route.every(point) &&
        list(g.plots, 20) &&
        g.plots.every(plot) &&
        list(g.crafts, 7) &&
        g.crafts.every((k) => crafts.includes(k)) &&
        g.learning.length === 7 &&
        g.learning.every(ok),
    )
  }
  for (const l of c.links)
    require(
      group(l.a) &&
        group(l.b) &&
        ok(l.since) &&
        number(l.trust) &&
        id(l.trades) &&
        list(l.path, 2400) &&
        l.path.length > 0 &&
        l.path.every(point),
    )
  for (const t of c.cargo)
    require(
      group(t.from) &&
        group(t.to) &&
        goods.includes(t.good) &&
        ok(t.amount) &&
        list(t.path, 2400) &&
        t.path.every(point) &&
        id(t.index) &&
        t.index < t.path.length,
    )
  for (const f of c.chronicle)
    require(
      ok(f.day) &&
        id(f.births) &&
        id(f.deaths) &&
        [f.people, f.production, f.houses].every((a) => list(a, 16) && a.every(ok)),
    )
  require(s.events.every((e) => !e.groups || (list(e.groups, 2) && e.groups.every(group))))
  return s
}
export interface Slot {
  key: string
  date: number
  state: State
}
export async function storage(action: 'list' | 'put' | 'remove', key = '', state?: State) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('genesis-worlds', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('worlds', { keyPath: 'key' })
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
    req.onblocked = () => reject(Error('Close other Genesis tabs to update storage'))
  })
  return new Promise<Slot[]>((resolve, reject) => {
    const tx = db.transaction('worlds', action === 'list' ? 'readonly' : 'readwrite'),
      store = tx.objectStore('worlds')
    if (action === 'remove') store.delete(key)
    if (action === 'put' && state) {
      const get = store.get(key)
      get.onsuccess = () => {
        if (get.result && key !== 'Recovery') store.put({ ...get.result, key: 'Previous ' + key })
        store.put({ key, date: Date.now(), state })
      }
    }
    const all = action === 'list' ? store.getAll() : null
    tx.oncomplete = () => {
      db.close()
      resolve(all ? all.result.sort((a, b) => b.date - a.date) : [])
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error ?? Error('Could not access storage'))
    }
  })
}
export function download(name: string, data: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 20000)
}
