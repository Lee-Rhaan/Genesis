import { airborne } from './scenario'
import { ensureKin } from './lives'
import { seedLife, evolve } from './biosphere'
import { eraState } from './age'
import { classic, type Config } from '../world/planet'
import { community, weather } from './regions'
import { found } from './settlements'
import { civilStep } from './economy'
import { Island } from '../world/island'
import { clamp, dist, type Point, Random } from '../world/math'
import { decide, move } from './behavior'
import { Habitat, cityMap } from './grid'
import { census, record } from './history'
import {
  type Animal,
  type Change,
  type Species,
  type State,
  active,
  genome,
  rules,
  seconds,
  species,
} from './model'
export class World {
  readonly h: Habitat
  readonly s: State
  readonly r: Random
  readonly ids = new Map<number, Animal>()
  civicCost = 0
  readonly total: number
  constructor(
    seed: number,
    saved?: State,
    founders = rules.founders,
    config: Config = saved?.config ?? classic,
  ) {
    if (!saved && config.wildlife !== 100)
      founders = {
        Duskfang: Math.round(config.wildlife * 0.12),
        Ridgehorn: config.wildlife - Math.round(config.wildlife * 0.12),
      }
    this.h = new Habitat(new Island(seed, config))
    this.total = this.h.capacity.reduce((a, b) => a + b, 0)
    this.r = new Random(saved?.rng ?? seed + 47)
    this.s = saved ?? {
      version: 6,
      age: eraState(seed),
      config,
      civic: community(seed, config.planet ? 3 : 1),
      seed,
      tick: 0,
      nextId: 1,
      rng: 0,
      animals: [],
      food: this.h.capacity.slice(),
      rain: 0.55,
      weatherUntil: 75,
      births: 0,
      deaths: 0,
      introduced: 0,
      generation: 0,
      events: [],
      serial: 0,
      interventions: 0,
      samples: [],
      dead: [],
      mutation: false,
      scarce: false,
      baseline: Object.values(founders),
      herd: { x: 34, z: 90 },
      lastMigration: 0,
    }
    if (!saved) seedLife(this.s, this.h)
    if (saved) {
      cityMap(this.h, saved)
      for (const a of saved.animals) this.ids.set(a.id, a)
      return
    }
    for (const kind of species) {
      let p = config.planet ? this.spawn() : { x: 34, z: 90 }
      for (let i = 0; i < founders[kind]; i++) {
        if ((i % 15 === 0 && i > 0) || (kind === 'Duskfang' && i % 2 === 0)) p = this.spawn()
        const a = this.add(kind, this.spawn(p, 13))
        if (!config.planet && i === 0 && kind === 'Ridgehorn') {
          a.x = 34
          a.z = 90
          a.heading = -1.95
          a.age = 2.5
          a.genes.size = 1.15
          a.female = false
        }
      }
    }
    const c = this.s.civic,
      r = new Random(c.rng)
    for (let i = 0; i < config.groups; i++) found(this.s, this.h, r, i % c.climates.length)
    for (const g of c.societies) ensureKin(this.s, g)
    c.rng = r.state
    if (config.planet && this.s.animals.length)
      this.s.herd = { x: this.s.animals[0].x, z: this.s.animals[0].z }
    this.s.rng = this.r.state
    record(
      this.s,
      'life',
      'Founders established',
      founders.Ridgehorn + ' Ridgehorn and ' + founders.Duskfang + ' Duskfang',
      this.s.animals.length,
      this.s.herd,
      [1],
    )
    census(this.s, this.total)
  }
  spawn(p?: Point, radius = 16): Point {
    const h = this.h,
      r = this.r
    for (let i = 0; i < 90; i++) {
      const q = p
        ? { x: p.x + r.range(-radius, radius), z: p.z + r.range(-radius, radius) }
        : h.center(h.land[Math.floor(r.next() * h.land.length)])
      if (h.walk(q.x, q.z) && h.shoreline(q)) return q
    }
    if (p) return this.spawn()
    return h.center([...h.water][0])
  }
  add(kind: Species, p: Point, mother?: Animal, father?: Animal) {
    p = this.h.refuge(p)
    const s = this.s,
      r = this.r,
      { genes, mutations } = genome(r, mother?.genes, father?.genes)
    const generation = mother && father ? Math.max(mother.generation, father.generation) + 1 : 0
    const a: Animal = {
      id: s.nextId++,
      kind,
      x: p.x,
      z: p.z,
      female: r.next() < 0.53,
      age: mother ? 0 : r.range(0.7, 3.5),
      generation,
      parents: mother && father ? [mother.id, father.id] : [],
      children: 0,
      genes,
      speed: 0,
      heading: r.range(-3, 3),
      health: 1,
      hunger: r.range(0.05, 0.43),
      thirst: r.range(0.05, 0.46),
      energy: r.range(0.54, 1),
      fear: 0,
      action: 'Explore',
      target: { x: p.x, z: p.z },
      other: 0,
      memory: -1,
      ready: r.range(4, 95),
      cool: 0,
      stuck: 0,
      path: [],
      chase: 0,
      tracked: false,
    }
    s.animals.push(a)
    this.ids.set(a.id, a)
    if (mother && father) {
      mother.children++
      father.children++
      mother.ready = (kind === 'Ridgehorn' ? 128 : 282) * mother.genes.maturity
      father.ready = 30
      mother.energy = clamp(mother.energy - 0.23)
      mother.hunger = clamp(mother.hunger + 0.19)
      s.births++
      if (s.births === 1 || generation > s.generation) {
        record(
          s,
          'life',
          s.births === 1 ? 'First birth' : 'Generation ' + generation,
          kind + ' #' + a.id + ' born to #' + mother.id + ' and #' + father.id,
          generation,
          a,
          [a.id, ...a.parents],
        )
        s.generation = Math.max(generation, s.generation)
      }
      if (!s.mutation && mutations) {
        s.mutation = true
        record(
          s,
          'genetics',
          'First observed mutation',
          mutations + ' inherited trait(s) varied during reproduction',
          mutations,
          a,
          [a.id, ...a.parents],
        )
      }
    }
    return a
  }
  die(a: Animal, cause: string) {
    if (!this.ids.delete(a.id)) return
    const s = this.s
    a.health = 0
    s.deaths++
    s.dead.unshift({ animal: a, time: seconds(s), cause })
    if (s.dead.length > 360)
      s.dead.splice(
        s.dead.findLastIndex((d) => !d.animal.tracked),
        1,
      )
    if (a.tracked || s.deaths === 1 || s.deaths % 15 === 0)
      record(
        s,
        'life',
        a.kind + ' #' + a.id + ' died',
        cause,
        s.deaths,
        a,
        [a.id],
        a.tracked ? 'warning' : 'info',
      )
  }
  weather(amount: number, duration: number) {
    const s = this.s,
      was = s.rain
    s.rain = amount
    s.weatherUntil = seconds(s) + duration
    if (amount < 0.16 || was < 0.16 || amount > 0.8)
      record(
        s,
        'climate',
        amount < 0.16 ? 'Dry season' : was < 0.16 ? 'Drought lifted' : 'Rainfall',
        Math.round(amount * 100) + '% rainfall index changes forage recovery',
        amount,
        undefined,
        [],
        amount < 0.16 ? 'warning' : 'info',
      )
  }
  intervene(change: Change, p: Point, radius = 22) {
    const s = this.s
    s.interventions++
    let n = 0
    if (change === 'Rainfall' || change === 'Dry period') this.weather(change === 'Rainfall' ? 1 : 0, 95)
    else if (change === 'Warming' || change === 'Cooling') {
      n = s.age.climateBias = clamp(
        (s.age.climateBias ?? 0) + (change === 'Warming' ? 0.08 : -0.08),
        -0.32,
        0.32,
      )
      weather(s, this.h)
    } else if (change === 'Restore vegetation' || change === 'Strip forage') {
      for (const i of this.h.pass)
        if (dist(p, this.h.center(i)) < clamp(radius, 4, 64)) {
          const target = change === 'Strip forage' ? 0 : this.h.capacity[i]
          n += Math.abs(target - s.food[i])
          s.food[i] = target
        }
    } else if (change !== 'Reset') {
      for (let i = 0; i < 4; i++) {
        this.add(change, this.spawn(p, 9))
        s.introduced++
        n++
      }
    }
    record(
      s,
      'intervention',
      change + (n && species.some((k) => k === change) ? ' introduced' : ''),
      change === 'Restore vegetation' || change === 'Strip forage'
        ? radius + ' m radius · ' + n.toFixed(1) + ' food changed'
        : 'Observer intervention',
      n,
      p,
    )
    s.rng = this.r.state
  }
  step() {
    const { s, h, r } = this,
      dt = rules.dt
    s.tick++
    airborne(this)
    if (seconds(s) >= s.weatherUntil) this.weather(r.next(), r.range(65, 145))
    if (s.tick % 60 === 0) {
      if (s.config.planet || s.config.groups) weather(s, h)
      if (s.tick % 600 === 0) {
        const stream = new Random(s.age.rng)
        evolve(s, stream, 1 / 36)
        s.age.rng = stream.state
      }
      if (s.civic.societies.length) {
        const start = performance.now()
        civilStep(s, h)
        this.civicCost += performance.now() - start
      }
    }
    if (s.tick % 10 === 0) {
      for (const i of h.pass) {
        const cap = h.capacity[i]
        const climate = s.config.planet ? s.civic.climates[h.regions[i]] : undefined
        const rain = climate ? climate.rain * (0.46 + climate.water * 0.6) : s.rain
        s.food[i] = clamp(s.food[i] + cap * (rain * 0.021 - 0.0021), 0, cap)
      }
    }
    h.rebuild(s.animals)
    const count = s.animals.length
    for (let i = 0; i < count; i++) {
      const a = s.animals[i]
      if (a.health <= 0) continue
      const g = a.genes,
        pred = a.kind === 'Duskfang'
      a.age += dt / rules.day
      a.ready -= dt
      a.cool -= dt
      a.fear = Math.max(0, a.fear - 0.024)
      a.hunger = clamp(
        a.hunger + (dt * (pred ? 0.0037 : 0.0057) * (1 + a.speed * 0.105) * g.size) / g.efficiency,
      )
      a.thirst = clamp(a.thirst + dt * (0.0065 + 0.002 * (1 - s.rain) + a.speed * 0.0007))
      a.energy = clamp(
        a.energy +
          dt *
            (a.action === 'Rest' || a.action === 'Recover'
              ? 0.064
              : (0.003 - 0.0015 * a.speed * a.speed) / g.stamina),
      )
      const cause =
        a.age > 7 * g.lifespan
          ? 'Old age'
          : a.thirst >= 1
            ? 'Dehydration'
            : a.hunger >= 1
              ? 'Starvation'
              : ''
      a.health = clamp(a.health + dt * (cause ? -0.032 : 0.004))
      if (a.health <= 0) {
        this.die(a, cause)
        continue
      }
      if ((s.tick + a.id) % 5 === 0) decide(a, s, h, r)
      const b = this.ids.get(a.other)
      if (b && (a.action === 'Pursue' || a.action === 'Court')) {
        a.target.x = b.x
        a.target.z = b.z
        if (a.action === 'Pursue') {
          a.chase += dt
          if (dist(a, b) < 1.65 && r.next() < 0.19 * g.aggression) {
            this.die(b, 'Hunted by Duskfang #' + a.id)
            a.hunger = 0
            a.cool = 7
            a.action = 'Feed'
            a.chase = 0
          }
        } else if (a.female && active(a) && active(b) && dist(a, b) < 2.4)
          this.add(a.kind, { x: a.x, z: a.z }, a, b)
      }
      const k = h.key(a)
      if (a.action === 'Graze') {
        const eaten = Math.min(s.food[k], dt * 0.096)
        s.food[k] -= eaten
        a.hunger = Math.max(0, a.hunger - eaten)
      }
      if (a.action === 'Drink' && h.drink(a))
        a.thirst = Math.max(
          0,
          a.thirst - dt * 0.23 * (s.config.planet ? 0.23 + s.civic.climates[h.regions[k]].water : 1),
        )
      move(a, h, r)
    }
    if (this.ids.size !== s.animals.length) s.animals = s.animals.filter((a) => a.health > 0)
    if (s.tick % 150 === 0) census(s, this.total)
    s.rng = r.state
  }
}
