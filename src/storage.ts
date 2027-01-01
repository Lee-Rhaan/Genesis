import { activities, species, traits, type State } from './sim/model'
import { Habitat } from './sim/grid'
import { Island } from './world/island'
export function validate(data: unknown): State {
  const s = data as State
  const require = (ok: boolean) => {
    if (!ok) throw Error('Invalid or incompatible Genesis save')
  }
  const number = (n: number, min = 0, max = 1) => Number.isFinite(n) && n >= min && n <= max
  const id = (n: number) => Number.isSafeInteger(n) && n >= 0
  const point = (p: { x: number; z: number }) => number(p.x, -216, 216) && number(p.z, -216, 216)
  require(s?.version === 1 && id(s.seed) && s.seed <= 4294967295 && id(s.rng) && s.rng <= 4294967295)
  require(
    [s.tick, s.nextId, s.serial, s.births, s.deaths, s.introduced, s.generation, s.interventions].every(
      id,
    ) &&
      point(s.herd) &&
      number(s.rain) &&
      number(s.weatherUntil, 0, 1e14) &&
      number(s.lastMigration, 0, 1e14),
  )
  const h = new Habitat(new Island(s.seed))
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
    require(h.walk(a.x, a.z) && number(a.target.x, -350, 350) && number(a.target.z, -350, 350))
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
