import type { State } from './model'
import type { World } from './world'
export interface Metrics {
  ms: number
  tps: number
  snapshotBytes: number
  civicMs: number
}
export interface Packet extends Metrics {
  bodies?: { group: number; id: number; body?: import('./ascension').Gift['body'] }[]
  result?: string
  fence?: number
  committedRate?: number
  state: Partial<State>
  cells?: Uint32Array
  stock?: Float64Array
  newDeaths?: State['dead']
  retained?: number[]
}
export interface Snapshot extends Metrics {
  state: State
}
// Web Workers guarantee order on this channel. A new worker always begins with a complete frame.
export class Publisher {
  cells: Uint32Array
  last = -1
  serial = 0
  deaths = 0
  active = new Set<number>()
  constructor(private world: World) {
    this.cells = Uint32Array.from(world.h.pass)
  }
  pack(force = false) {
    const s = this.world.s
    const { food, events, samples, civic, age, dead, ...hot } = s
    const initial = this.last < 0
    const advance = (period: number) => Math.floor(s.tick / period) !== Math.floor(this.last / period)
    const frame: Omit<Packet, keyof Metrics> = { state: hot }
    if (initial) {
      frame.cells = this.cells
      frame.state.food = food
      frame.state.dead = dead
    } else {
      if (force || advance(1)) frame.stock = Float64Array.from(this.cells, (k) => food[k])
      if (this.deaths !== s.deaths) {
        frame.retained = dead.map((d) => d.animal.id)
        frame.newDeaths = dead.slice(0, s.deaths - this.deaths)
      }
    }
    if (initial || this.serial !== s.serial) frame.state.events = events
    if (force || advance(150)) frame.state.samples = samples
    // Smooth possession and flights need a pose, not the complete history and economy at 18 Hz.
    if (force || advance(60)) {
      this.active.clear()
      for (const p of Object.values(age.polities))
        for (const c of p.people) if (c.gift?.body) this.active.add(c.id)

      frame.state.civic = civic
      frame.state.age = age
    } else if (age.realm.magic || this.active.size) {
      for (const p of Object.values(age.polities))
        for (const c of p.people) {
          const body = c.gift?.body
          if (!body && !this.active.has(c.id)) continue
          if (body) this.active.add(c.id)
          else this.active.delete(c.id)
          frame.bodies ??= []
          frame.bodies.push({ group: c.home, id: c.id, body })
        }
    }
    this.last = s.tick
    this.serial = s.serial
    this.deaths = s.deaths
    return frame
  }
}
export class Receiver {
  cells!: Uint32Array
  previous?: State
  merge(p: Packet): Snapshot {
    if (p.cells) this.cells = p.cells
    const state = { ...this.previous, ...p.state } as State
    if (p.bodies?.length) {
      const polities = { ...state.age.polities }
      state.age = { ...state.age, polities }
      for (const { group, id, body } of p.bodies) {
        const prev = polities[group]
        if (!prev) continue
        polities[group] = {
          ...prev,
          people: prev.people.map((c) =>
            c.id === id && c.gift ? { ...c, gift: { ...c.gift, body } } : c,
          ),
        }
      }
    }
    if (p.stock) {
      state.food = state.food.slice()
      for (let i = 0; i < this.cells.length; i++) state.food[this.cells[i]] = p.stock[i]
    }
    if (p.retained && p.newDeaths) {
      const items = new Map([...state.dead, ...p.newDeaths].map((d) => [d.animal.id, d]))
      state.dead = p.retained.map((id) => items.get(id)!)
    }
    this.previous = state
    return { state, ms: p.ms, tps: p.tps, civicMs: p.civicMs, snapshotBytes: p.snapshotBytes }
  }
}
