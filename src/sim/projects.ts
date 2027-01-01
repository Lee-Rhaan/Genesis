import { clamp } from '../world/math'
import { developed, leader, projects } from './age'
import { ledger, type Proposal } from './continuity'
import type { State } from './model'
import { complete, costs, has, population, type Society, type Structure } from './society'

// A dwelling under refurbishment retains its old capacity until the work completes.
export function housing(g: Society) {
  return g.plots.reduce((total, b) => {
    if (b.kind !== 'Hut' && b.kind !== 'House') return total
    const level = complete(b) ? (b.design ?? 1) : b.previous
    return total + (level === undefined ? 0 : 9 + Math.max(0, level - 3) * 4)
  }, 12)
}

export function proposals(s: State, g: Society): Proposal[] {
  const p = s.age.polities[g.id],
    l = ledger(s, g),
    n = population(g),
    head = leader(p)
  const supported = clamp(p.legitimacy),
    ingenuity = (head?.vision ?? 0.5) * g.curiosity
  const care = (head?.empathy ?? 0.5) + (p.government === 'Republic' ? 0.32 : 0)
  const security = (head?.courage ?? 0.5) + (p.government === 'Dynasty' ? 0.28 : 0)
  const food = clamp(1 - g.stock.food / Math.max(1, n)),
    deficit = clamp(1 - g.water)
  const trade = s.civic.links.filter((k) => k.a === g.id || k.b === g.id)
  const disputed = s.age.pairs.some(
    (k) => (k.a === g.id || k.b === g.id) && (k.war || k.grievance > 0.5),
  )
  const count = (k: Structure) => g.plots.filter((b) => b.kind === k).length
  const faith = s.age.realm.myth.faiths.find((f) => f.group === g.id)
  const learners = s.age.realm.myth.studies.filter((t) => t.group === g.id).length
  const options: Proposal[] = []
  function offer(kind: Structure, score: number, reason: string) {
    const [wood, stone, fibre, labour] = costs[kind]
    const missing = [
      ['wood', wood],
      ['stone', stone],
      ['fibre', fibre],
    ] as const
    const work = labour / Math.max(1, g.tasks[2])
    const cost = Math.log1p(work) * 0.24 + (wood + stone + fibre) * 0.008
    const support = clamp(p.treasury / 20) * supported
    const value = score - cost * (1 - 0.45 * support)
    options.push({
      kind,
      score: Math.round(value * 100) / 100,
      reason,
      missing: missing
        .filter(([k, x]) => g.stock[k] < x)
        .map(([k, x]) => Math.ceil(x - g.stock[k]) + ' ' + k)
        .join(' · '),
    })
  }
  if (!has(g, 'Camp')) offer('Camp', 14, 'A safe base for the travelling group')
  else if (!has(g, 'Hut')) offer('Hut', 13, 'Permanent housing for ' + n + ' residents')
  else {
    const beds = housing(g)
    if (n + 2 > 0.95 * beds)
      offer(
        g.crafts.includes('Joinery') ? 'House' : 'Hut',
        3.6 + care + Math.min(5, (n / beds) * 1.8),
        n + ' residents · ' + beds + ' housing places',
      )
    if (g.crafts.includes('Agriculture') && g.soil > 0.38 && count('Field') < Math.ceil(n / 19))
      offer(
        'Field',
        3.2 + food * 4 + care + g.soil + (l.specialism === 'Cultivation' ? 1.6 : 0),
        'Soil fertility ' +
          Math.round(g.soil * 100) +
          '% · food for ' +
          (g.stock.food / (n * 0.09)).toFixed(1) +
          ' meals',
      )
    if (g.crafts.includes('Joinery') && count('Granary') < Math.ceil(n / 95))
      offer(
        'Granary',
        3.6 + care + food + Math.min(1, g.spoiled / 100),
        'Storage for ' + n + ' residents',
      )
    // A logistical hub can support additional manufacturing only through
    // established trade. Losing the traffic stops new investment.
    const deliveries = trade.reduce((sum, l) => sum + l.trades, 0)
    const industrial = has(g, 'Factory') && has(g, 'Market') && has(g, 'Station')
    const contracts = industrial ? Math.min(6, Math.floor(Math.sqrt(deliveries / 90))) : 0
    const local = Math.ceil(n / 150)
    if (g.crafts.includes('Toolmaking') && count('Workshop') < local + contracts)
      offer(
        'Workshop',
        4 + ingenuity + (g.stock.tools < 2 ? 2 : 0) + (contracts ? 1 : 0),
        count('Workshop') >= local
          ? deliveries + ' deliveries · connected factory and station'
          : 'Tool stock ' + g.stock.tools.toFixed(1) + ' · ' + g.adults + ' adults',
      )
    if (g.crafts.includes('Masonry') && !has(g, 'Well') && g.soil > 0.35)
      offer('Well', 3 + deficit * 6 + care, 'Freshwater at ' + Math.round(100 * g.water) + '%')
    if (g.crafts.includes('Masonry') && n >= 28 && !has(g, 'Hall'))
      offer(
        'Hall',
        4 + 2 * (1 - supported) + p.tradition,
        'Local support ' + Math.round(100 * supported) + '% · ' + p.government,
      )
    if (has(g, 'Hall') && trade.some((k) => k.trades) && count('Market') < Math.ceil(n / 180))
      offer(
        'Market',
        4 + g.openness + trade.length * 0.3,
        trade.length + ' connections · local price ' + p.price.toFixed(2),
      )
    for (const k of Object.keys(projects) as Structure[]) {
      const method = projects[k]!
      if (!developed(s, g, method) || count(k)) continue
      const rationale = method + ' adopted · '
      if (k === 'Bastion')
        offer(
          k,
          2 + security * 2 + (disputed ? 5 : 0),
          rationale + (disputed ? 'disputed border' : 'defensive investment'),
        )
      else if (k === 'Temple')
        offer(
          k,
          3 +
            p.tradition * 3 +
            (1 - g.cohesion) * 4 +
            (faith?.followers ? 1.8 + faith.followers / n : 0),
          rationale +
            (faith?.followers
              ? faith.followers + ' followers of ' + faith.name
              : 'cohesion ' + Math.round(g.cohesion * 100) + '%'),
        )
      else if (['School', 'Library', 'Observatory'].includes(k))
        offer(
          k,
          5.8 + ingenuity * 2 + care + learners * 0.25,
          rationale +
            'research and instruction' +
            (learners ? ' · ' + learners + ' arcane scholars' : ''),
        )
      else if (['Airfield', 'Station'].includes(k))
        offer(k, 3 + trade.length + g.openness, rationale + trade.length + ' connected communities')
      else if (['Factory', 'Mill', 'Dynamo'].includes(k))
        offer(
          k,
          4.5 + ingenuity + (p.power < 4000 ? 2 : 0),
          rationale + Math.round(p.power) + ' W delivered',
        )
      else offer(k, 4 + ingenuity + security, rationale + l.specialism.toLowerCase())
    }
  }
  options.sort((a, b) => b.score - a.score)
  l.proposals = options.slice(0, 6)
  const selected = options.find((o) => !o.missing)
  if (selected && !l.proposals.includes(selected)) l.proposals[5] = selected
  l.selected = selected?.kind ?? ''
  l.blocked = options[0]?.missing ? options[0].kind + ' needs ' + options[0].missing : ''
  return options
}
