import { clamp } from '../world/math'
import { lookup, remember, leader } from './age'
import { news, population } from './society'
import { record } from './history'
import type { State } from './model'

export function power(s: State, kind: string, id: number) {
  const a = s.age
  if (kind === 'signal') {
    const u = a.universe
    if (u.aliens) return
    u.aliens = true
    u.inhabitants = 1200 + (s.seed % 300)
    record(
      s,
      'intervention',
      'Neris inhabited',
      'Observer introduced an independent radio population on the outer world',
      u.inhabitants,
    )
  } else if (kind === 'reserve') {
    const l = a.lines.find((l) => l.id === id && l.family === 4 && !l.parent)
    if (!l) return
    l.protected = !l.protected
    record(
      s,
      'intervention',
      l.protected ? 'Reef protected' : 'Fishing reopened',
      l.protected
        ? 'Local fishing suspended and reef recovery assisted'
        : 'Fisheries regain access to the regional school',
      l.zone,
      l,
    )
  } else if (kind === 'detail') {
    a.detail = a.detail === 3 ? 5 : 3
    record(s, 'intervention', 'Citizen detail changed', 'Named roles per community', a.detail)
  } else if (kind === 'bookmark') {
    const person = Object.values(a.polities)
      .flatMap((p) => p.people)
      .find((c) => c.id === id)
    if (person) person.tracked = !person.tracked
    return
  } else {
    const g = lookup(s, id),
      p = a.polities[id]
    if (!g || !p || !population(g)) return
    let text = '',
      value = 0
    if (kind === 'aid') {
      value = 45
      g.stock.food += value
      g.produced += value
      g.stock.wood += 12
      g.stock.stone += 10
      text = '45 rations, 12 timber and 10 stone supplied'
    } else if (kind === 'patron') {
      p.mentors++
      value = p.mentors
      text = 'Visiting teacher supports local research'
      const chief = leader(p)
      if (chief) remember(chief, 'Welcomed a visiting teacher')
    } else if (kind === 'peace') {
      for (const t of a.pairs)
        if (t.a === id || t.b === id) {
          t.trustA = clamp(t.trustA + 0.28)
          t.trustB = clamp(t.trustB + 0.28)
          t.grievance *= 0.5
          value++
        }
      if (!value) return
      text = 'Mediation in ' + value + ' relationships'
    } else if (kind === 'survey') {
      p.sailing += 36
      g.explored += 26
      value = g.explored
      text = 'Exploration provisions extended scouting reach'
    } else if (kind === 'reservoir') {
      const climate = s.civic.climates[g.zone]
      climate.water = clamp(climate.water + 0.4)
      value = climate.water
      text = 'Regional freshwater replenished'
    } else return
    news(s, g, 'intervention', text, 'Observer patronage', value)
  }
  s.interventions++
}
