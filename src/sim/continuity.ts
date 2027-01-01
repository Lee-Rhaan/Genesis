import type { State } from './model'
import { complete, costs, population, type Society, type Structure } from './society'
import { capability, families } from './urban'

export interface Proposal {
  kind: Structure
  score: number
  reason: string
  missing: string
}

export interface Decision {
  id: number
  tick: number
  x: number
  z: number
  kind: string
  title: string
  reason: string
  result: string
  previous: number
  event?: number
}
export interface Ledger {
  peak: number
  current: number
  peakPopulation: number
  peakBuildings: number
  known: string[]
  specialism: string
  selected: string
  blocked: string
  proposals: Proposal[]
  entries: Decision[]
  serial: number
  census: number
}

const text = (x: unknown) => typeof x === 'string' && x.length < 512 && !/[<>]/.test(x)
const index = (x: number) => Number.isSafeInteger(x) && x >= 0
export function validLedger(l: Ledger): boolean {
  return (
    !!l &&
    [l.peak, l.current, l.peakPopulation, l.peakBuildings, l.serial, l.census].every(index) &&
    l.current <= l.peak &&
    l.peak < families.length &&
    [l.specialism, l.selected, l.blocked].every(text) &&
    Array.isArray(l.known) &&
    l.known.length <= 64 &&
    l.known.every(text) &&
    Array.isArray(l.proposals) &&
    l.proposals.length <= 6 &&
    l.proposals.every(
      (p) =>
        !!p &&
        Object.hasOwn(costs, p.kind) &&
        Number.isFinite(p.score) &&
        text(p.reason) &&
        text(p.missing),
    ) &&
    Array.isArray(l.entries) &&
    l.entries.length <= 32 &&
    l.entries.every(
      (e, i) =>
        !!e &&
        index(e.id) &&
        e.id > 0 &&
        e.id <= (i ? l.entries[i - 1].id - 1 : l.serial) &&
        index(e.tick) &&
        index(e.previous) &&
        e.previous < e.id &&
        (e.event === undefined || index(e.event)) &&
        Number.isFinite(e.x) &&
        Number.isFinite(e.z) &&
        [e.kind, e.title, e.reason, e.result].every(text),
    )
  )
}

// Migration can establish only what the surviving record demonstrates.
export function initialiseLedger(s: State, g: Society): void {
  const p = s.age.polities[g.id]
  if (p.ledger) return
  const current = capability(s, g),
    n = population(g)
  p.ledger = {
    current,
    peak: g.plots.reduce(
      (best, q) => Math.max(best, complete(q) ? (q.design ?? 0) : (q.previous ?? 0)),
      current,
    ),
    peakPopulation: n,
    peakBuildings: g.plots.filter(complete).length,
    census: n,
    known: [...new Set([...g.crafts, ...p.concepts, ...p.adopted])],
    specialism: 'Mixed gathering',
    selected: '',
    blocked: '',
    proposals: [],
    entries: [],
    serial: 0,
  }
}

export function ledger(s: State, g: Society): Ledger {
  initialiseLedger(s, g)
  return s.age.polities[g.id].ledger!
}

// IDs are local to a society. Previous means chronology, not a causal claim.
// Reserve space for the last eight reversals even in busy commercial networks.
export function note(
  s: State,
  g: Society,
  kind: string,
  title: string,
  reason: string,
  result: string,
  event?: number,
) {
  const l = ledger(s, g)
  l.entries.unshift({
    id: ++l.serial,
    tick: s.tick,
    x: g.x,
    z: g.z,
    kind,
    title,
    reason,
    result,
    event,
    previous: l.entries[0]?.id ?? 0,
  })
  if (l.entries.length > 32) {
    const drops = l.entries.filter((e) => e.kind === 'decline')
    const i = drops.length <= 8 ? l.entries.findLastIndex((e) => e.kind !== 'decline') : 32
    l.entries.splice(i, 1)
  }
}

export function audit(s: State, g: Society) {
  const p = s.age.polities[g.id],
    l = ledger(s, g)
  const n = population(g)
  for (const list of [g.crafts, p.concepts, p.adopted])
    for (const k of list) if (!l.known.includes(k)) l.known.push(k)
  const built = g.plots.filter(complete).length,
    current = n ? capability(s, g) : 0
  if (current < l.current) {
    // A damaged house does not explain a loss of industrial power.
    // Check the same predicates used by urban.capability.
    const relocation = l.entries.find((e) => e.tick === s.tick && e.title === 'Abandonment')
    const cause = !n
      ? 'No surviving population'
      : relocation || g.route.length
        ? 'Settlement relocation'
        : l.current >= 7 && p.power < 4000
          ? 'Delivered power ' +
            Math.round(p.power) +
            ' W below grid minimum · ' +
            g.stock.wood.toFixed(1) +
            ' timber remaining'
          : l.current === 8 && n < 120
            ? 'Population below the 120-person centre threshold'
            : 'Operational facilities changed · ' +
              built +
              ' completed structures · ' +
              Math.round(p.power) +
              ' W'
    note(
      s,
      g,
      'decline',
      families[l.current] + ' to ' + families[current],
      cause,
      built + ' occupied structures · ' + l.known.length + ' techniques retained',
    )
  } else if (current > l.peak) {
    note(
      s,
      g,
      'growth',
      families[current] + ' capability',
      built + ' completed structures · ' + Math.round(p.power) + ' W delivered',
      'New designs available for construction and renewal',
    )
  }
  if (n < l.census * 0.78 && l.census >= 8) {
    // A same-tick truce or damaged structure is not evidence of the
    // cause of a cumulative demographic drop. Keep only measured factors.
    const loss = l.entries.find(
      (e) => (e.kind === 'split' || e.title.startsWith('Cohort contraction')) && e.tick === s.tick,
    )
    const context = loss
      ? 'Same interval · ' + loss.title + ' · ' + loss.reason
      : 'At census · water ' +
        Math.round(g.water * 100) +
        '% · food reserves ' +
        g.stock.food.toFixed(1) +
        ' · pressure ' +
        Math.round(g.pressure * 100) +
        '%'
    note(
      s,
      g,
      'decline',
      'Population fell from ' + l.census + ' to ' + n,
      context,
      'Recorded births ' + g.births + ' · deaths ' + g.deaths,
    )
    l.census = n
  }
  l.current = current
  l.peak = Math.max(current, l.peak)
  l.census = Math.max(l.census, n)
  l.peakPopulation = Math.max(n, l.peakPopulation)
  l.peakBuildings = Math.max(l.peakBuildings, built)
}
