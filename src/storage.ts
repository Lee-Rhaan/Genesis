import { validWatches } from './sim/goals'
import { realm, validGift } from './sim/ascension'
import { ensureKin, validLife, validKin } from './sim/lives'
import { validMyth } from './sim/myth'
import { validSatellite } from './sim/lunar'
import { validExperiment } from './sim/experiments'
import { validLedger, initialiseLedger } from './sim/continuity'
import { validForage } from './sim/behavior'
import { validMind } from './sim/minds'
import { capability } from './sim/urban'
import { charter, eraState } from './sim/age'
import { ideas } from './sim/development'
import { record } from './sim/history'
import { seedLife } from './sim/biosphere'
import { classic } from './world/planet'
import { community } from './sim/regions'
import { costs, crafts, goods, type Plot } from './sim/society'
import { activities, species, traits, type State } from './sim/model'
import { Habitat } from './sim/grid'
import { Island } from './world/island'
// The validator only reads geography. Reuse the last survey when comparing or
// importing related branches, without keeping a second permanent world alive.
let survey: { key: string; ref: WeakRef<Habitat> } | undefined
function geography(seed: number, config: State['config']) {
  const key = JSON.stringify([seed, config])
  const cached = survey?.key === key && survey.ref.deref()
  if (cached) return cached
  const terrain = new Habitat(new Island(seed, { ...config }))
  if (typeof WeakRef === 'function') survey = { key, ref: new WeakRef(terrain) }
  return terrain
}

export function validate(data: unknown): State {
  const raw = data as State
  const v = Number(raw?.version)
  const s: State =
    v === 1 || v === 2
      ? { ...structuredClone(raw), version: 6, age: eraState(raw.seed) }
      : v === 3 || v === 4 || v === 5
        ? { ...structuredClone(raw), version: 6 }
        : raw
  if (v === 1) {
    s.config = { ...classic }
    s.civic = community(s.seed, 1)
  }
  if (v === 2) s.civic.knownPairs = s.civic.knownPairs.map((k) => Math.floor(k / 32) * 100000 + (k % 32))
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
  require(s?.version === 6 && id(s.seed) && s.seed <= 4294967295 && id(s.rng) && s.rng <= 4294967295)
  require(
    [s.tick, s.nextId, s.serial, s.births, s.deaths, s.introduced, s.generation, s.interventions].every(
      id,
    ) &&
      point(s.herd) &&
      number(s.rain) &&
      number(s.weatherUntil, 0, 1e14) &&
      number(s.lastMigration, 0, 1e14),
  )
  const h = geography(s.seed, cfg)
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
      (a.forage === undefined || validForage(a.forage, h.capacity.length, s.tick)) &&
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
  require(list(c.knownPairs, 2048) && c.knownPairs.every(id))
  const plot = (b: Plot) =>
    point(b) &&
    Object.hasOwn(costs, b.kind) &&
    ok(b.work) &&
    ok(b.crop) &&
    ok(b.visits) &&
    [b.design, b.previous].every((k) => k === undefined || (id(k) && k <= 8)) &&
    [b.started, b.finished, b.renewals, b.invested, b.damage, b.abandoned].every(
      (k) => k === undefined || ok(k),
    )
  require(
    [c.rng, c.founders, c.contacts, c.migrations, c.abandoned, c.exchanges].every(id) &&
      list(c.societies, 64) &&
      list(c.links, 512) &&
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
  const group = (n: number) => id(n) && n > 0 && c.societies.some((g) => g.id === n)
  for (const [i, g] of c.societies.entries()) {
    require(
      id(g.id) &&
        g.id > (c.societies[i - 1]?.id ?? 0) &&
        g.id < 100000 &&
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
        list(g.plots, 256) &&
        (g.retrySite === undefined || id(g.retrySite)) &&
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
      (t.departed === undefined || id(t.departed)) &&
        [t.cart, t.rail].every((v) => v === undefined || typeof v === 'boolean') &&
        (t.air === undefined || typeof t.air === 'boolean') &&
        (t.sea === undefined || typeof t.sea === 'boolean') &&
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
        [f.people, f.production, f.houses].every((a) => list(a, 64) && a.every(ok)),
    )
  if (v < 3) {
    seedLife(s, h)
    for (const g of c.societies) charter(s, g)
    record(
      s,
      'rules',
      'Age of Intelligence introduced',
      'Migrated v' + v + ' at this date · new ecology and institutions start here',
      v,
    )
  }
  const a = s.age
  require(
    id(a.next) &&
      a.next > (c.societies.at(-1)?.id ?? 0) &&
      id(a.rng) &&
      id(a.nextPerson) &&
      list(a.archive, 128) &&
      list(a.past, 240) &&
      list(a.lines, 48) &&
      list(a.pairs, 2048) &&
      list(a.milestones, 96) &&
      list(a.conflicts, 96) &&
      list(a.claims, 2 * h.capacity.length) &&
      a.claims.every(id) &&
      a.claims.length % 2 === 0 &&
      a.borders.every(id) &&
      list(a.borders, h.capacity.length),
  )
  require(
    s.events.every(
      (e) => !e.groups || (list(e.groups, 2) && e.groups.every((n) => id(n) && n < a.next)),
    ),
  )
  for (const g of c.societies) {
    const p = a.polities[g.id]
    require(
      (p.experiment === undefined || validExperiment(p.experiment)) &&
        (p.ledger === undefined || validLedger(p.ledger)) &&
        (p.launched === undefined || id(p.launched)) &&
        p.id === g.id &&
        list(p.people, 12) &&
        list(p.colony, 4) &&
        p.colony.every((v) => point(v) && list(v.road, 2400) && v.road.every(point) && ok(v.work)) &&
        [
          p.treasury,
          p.price,
          p.ore,
          p.power,
          p.generated,
          p.used,
          p.stored,
          p.lost,
          p.legitimacy,
          p.sailing,
          p.fish,
          p.fleet,
          p.orbit,
          p.tradition,
          p.mentors,
        ].every(ok) &&
        [p.scouts, p.coast].every((q) => list(q, 4800) && q.every(point)) &&
        list(p.known, 150) &&
        p.known.every(id) &&
        id(p.index) &&
        p.index <= p.scouts.length &&
        id(p.seat) &&
        id(p.reports) &&
        number(p.tradition) &&
        ok(p.folklore) &&
        ok(p.shortage) &&
        ok(p.defense) &&
        list(p.practice, ideas.length) &&
        p.practice.every(ok) &&
        [p.adopted, p.concepts].every(
          (q) => list(q, ideas.length) && q.every((k) => ideas.some((t) => t[0] === k)),
        ) &&
        Number.isInteger(p.research) &&
        p.research >= -1 &&
        p.research < ideas.length,
    )
    for (const person of [...p.people])
      require(
        (person.mind === undefined || validMind(person.mind)) &&
          id(person.id) &&
          id(person.hair) &&
          person.hair < 4 &&
          id(person.home) &&
          id(person.parent) &&
          number(person.empathy) &&
          number(person.shape) &&
          number(person.skill) &&
          typeof person.name === 'string' &&
          typeof person.goal === 'string' &&
          number(person.born, -1e6, 1e14) &&
          [person.vision, person.courage, person.shape, person.skill, person.wealth].every(ok) &&
          list(person.memories, 6),
      )
  }
  for (const l of a.lines)
    require(
      point(l) &&
        id(l.count) &&
        id(l.id) &&
        id(l.family) &&
        l.family < 5 &&
        (l.reef === undefined || number(l.reef)) &&
        (l.protected === undefined || typeof l.protected === 'boolean') &&
        id(l.zone) &&
        l.zone < c.climates.length &&
        [l.heat, l.size, l.speed, l.food, l.generation, l.isolation].every(ok),
    )
  require(
    a.pairs.every(
      (t) =>
        group(t.a) &&
        group(t.b) &&
        (t.front === undefined || id(t.front)) &&
        (t.fatigue === undefined || ok(t.fatigue)) &&
        list(t.journal, 8) &&
        [t.trustA, t.trustB, t.grievance, t.rivalry].every((n) => number(n)),
    ),
  )
  require(
    !!a.stats &&
      !!a.universe &&
      id(a.detail) &&
      a.detail <= 6 &&
      ok(a.cycles) &&
      (a.historicalEpoch === undefined || (id(a.historicalEpoch) && a.historicalEpoch <= s.tick)) &&
      ok(a.geology),
  )
  function safe(value: unknown, depth: number): boolean {
    if (depth > 12) return false
    if (typeof value === 'string') return value.length < 512 && !/[<>]/.test(value)
    if (typeof value === 'number') return Number.isFinite(value)
    if (value && typeof value === 'object') return Object.values(value).every((v) => safe(v, depth + 1))
    return true
  }
  require(safe(a, 0))
  if (a.universe.site !== undefined) require(validSatellite(a.universe.site, s))
  const template = eraState(s.seed)
  a.climateBias ??= 0
  require(number(a.climateBias, -0.32, 0.32))
  require(
    Object.keys(a.polities).length === c.societies.length &&
      id(a.nextLine) &&
      ok(a.retiredBirths) &&
      ok(a.retiredDeaths) &&
      Number.isFinite(a.retiredFood) &&
      number(a.yearClimate, -1, 1),
  )
  for (const k of Object.keys(template.stats) as (keyof typeof a.stats)[]) require(id(a.stats[k]))
  for (const entry of a.past)
    require(
      (entry.mind === undefined || validMind(entry.mind)) &&
        id(entry.id) &&
        id(entry.home) &&
        list(entry.memories, 6),
    )
  for (const item of a.conflicts)
    require(
      point(item) &&
        id(item.start) &&
        id(item.end) &&
        (item.road === undefined || (list(item.road, 256) && item.road.every(point))) &&
        (item.front === undefined || id(item.front)),
    )
  for (const t of a.pairs)
    require(
      [
        t.dependence,
        t.war,
        t.losses,
        t.rounds,
        t.lastTrades,
        t.cooldown,
        t.since,
        t.aid,
        t.transfer,
      ].every(ok),
    )
  for (const life of a.lines)
    require(number(life.variance) && number(life.base) && id(life.parent) && id(life.born))
  require([a.universe.inhabitants, a.universe.contact, a.universe.signals, a.universe.relay].every(ok))
  if (v < 4) {
    for (const g of c.societies) for (const p of g.plots) p.design = capability(s, g)
    if (v === 3)
      record(
        s,
        'rules',
        'Visible World introduced',
        'Existing architecture inferred from working facilities. Historic build dates unknown.',
        v,
      )
  }
  if (v < 5) {
    for (const g of c.societies) initialiseLedger(s, g)
    if (v === 4)
      record(
        s,
        'rules',
        'Rebirth introduced',
        'History begins with the surviving buildings, residents and knowledge in this save. New plans start here.',
        v,
      )
  }
  if (v < 6) {
    a.realm = realm()
    for (const g of c.societies) ensureKin(s, g)
    if (v === 5)
      record(
        s,
        'rules',
        'Ascension introduced',
        'Family and witness records start at migration. Historical dates are preserved. Magic is off.',
        v,
      )
  }
  const r = a.realm
  require(
    !!r &&
      [r.magic, r.undead, r.spirits, r.reveal].every((x) => typeof x === 'boolean') &&
      number(r.rarity) &&
      number(r.inheritance) &&
      number(r.abundance, 0, 3) &&
      id(r.focus) &&
      typeof r.experiment === 'string' &&
      r.experiment.length < 64 &&
      !/[<>]/.test(r.experiment) &&
      list(r.discoveries, 96) &&
      r.discoveries.every(
        (q) =>
          id(q.tick) &&
          id(q.subject) &&
          typeof q.text === 'string' &&
          q.text.length < 250 &&
          !/[<>]/.test(q.text),
      ) &&
      validWatches(r.goals, s.tick) &&
      validMyth(r.myth),
  )
  const people = new Set<number>()
  for (const pol of Object.values(a.polities)) {
    require(!pol.kin || validKin(pol.kin))
    for (const q of [...pol.people, ...(pol.kin?.children ?? [])]) {
      require(
        id(q.id) &&
          q.id > 0 &&
          q.id < a.nextPerson &&
          !people.has(q.id) &&
          (!q.gift || validGift(q.gift)) &&
          (!q.life || validLife(q.life)) &&
          typeof q.name === 'string' &&
          /^[a-zA-Z -]{1,32}$/.test(q.name),
      )
      people.add(q.id)
    }
  }
  for (const q of a.past) require((!q.gift || validGift(q.gift)) && (!q.life || validLife(q.life)))
  return s
}
import type { Checkpoint } from './sim/passage'
export interface Slot {
  clock?: Checkpoint
  key: string
  date: number
  state: State
}
export async function storage(
  action: 'list' | 'put' | 'remove' | 'protect' | 'commit',
  key = '',
  state?: State,
  clock?: Checkpoint,
) {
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
    if (action === 'protect' && state) {
      const check = store.get(key)
      check.onsuccess = () => {
        if (!check.result) store.add({ key, date: 0, state })
      }
    }
    // A stale lifecycle write cannot discard an interrupted journey.
    if (action === 'commit') store.delete('Active journey')
    if ((action === 'put' || action === 'commit') && state) {
      const get = store.get(key)
      get.onsuccess = () => {
        if (get.result && ['Manual', 'Autosave'].includes(key) && !get.result.clock?.pending)
          store.put({ ...get.result, key: 'Previous ' + key })
        store.put({ key, date: Date.now(), state, clock })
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
