import { lead, entry } from './inspector'
import type { State } from '../sim/model'
import {
  has,
  population,
  complete,
  dateAt,
  costs,
  goods,
  type Society,
  type Structure,
} from '../sim/society'
import { lookup, leader, projects } from '../sim/age'
import { ideas } from '../sim/development'
import { phase, stages, families, style, capability, electrified, district, homes } from '../sim/urban'
import { btn, line, bar, tool, type Icon } from './html'
import { emblem, era, hex, groupRow, journal, feed, living, people } from './civil'
import { header, head } from './panels'
import { ageMenu, dash } from './age'
import { scenes, type Scene } from '../presentation/activity'
import type { View } from '../view/scene'

const compact = new Intl.NumberFormat('en', { maximumFractionDigits: 1, notation: 'compact' })
const fmt = (n: number) => compact.format(n)
const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
const tiles = (...items: string[]) => '<div class="tiles">' + items.join('') + '</div>'
const tabs: [string, string, Icon][] = [
  ['society', 'Overview', 'Globe2'],
  ['cabinet', 'People', 'Users'],
  ['ledger', 'Economy', 'ChartNoAxesCombined'],
  ['science', 'Technology', 'Lightbulb'],
  ['relations', 'Diplomacy', 'Waypoints'],
  ['settlement', 'Infrastructure', 'Building2'],
  ['chronicle', 'History', 'History'],
]
const effects: Record<string, string> = {
  Fishing: 'Coastal fishing adds rations',
  Ritual: 'Collective temple sites',
  Script: 'Schools and recorded knowledge',
  Defences: 'Bastions protect the settlement',
  Cartage: 'Faster overland cargo',
  Smelting: 'Ore processing at the forge',
  Sailing: 'Shipbuilding and sea links',
  'Wind power': 'Rotating mills and mechanical power',
  Medicine: 'Reduced demographic turnover',
  Education: 'Libraries and advanced study',
  Law: 'Civic institutions and larger claims',
  Print: 'Printed knowledge supports electrical research',
  Steam: 'Industrial workshops and steam power',
  Astronomy: 'Observatories and flight research',
  Rail: 'Freight between paired stations',
  Electricity: 'Dynamo, illuminated windows and streets',
  Flight: 'Air freight between powered airfields',
  Computing: 'High density building designs',
  Rocketry: 'Orbital launch facilities',
  Telemetry: 'Orbital relay communication',
}
function plan(g: Society) {
  const scale = 45 / Math.max(16, ...g.plots.map((p) => Math.hypot(p.x - g.x, p.z - g.z)))
  const lots = g.plots.map(
    (b) =>
      '<rect x="' +
      (47 + (b.x - g.x) * scale) +
      '" y="' +
      (47 + (b.z - g.z) * scale) +
      '" rx=".8" width="5" height="5" fill="' +
      (!complete(b) ? '#ffb95a' : homes(b) ? hex(g) : b.kind === 'Field' ? '#9fc75d' : '#e6f0ec') +
      '"/>',
  )
  return (
    '<svg class="townPlan" viewBox="0 0 100 100" aria-label="Settlement footprint"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="26"/>' +
    lots.join('') +
    '</svg>'
  )
}
export function sceneRow(a: Scene) {
  return (
    '<div class="watchrow"><div><small>' +
    a.kind +
    '</small><b>' +
    a.title +
    '</b><span>' +
    a.detail +
    '</span></div>' +
    tool('show:' + a.key, 'Watch', 'Play') +
    tool('trail:' + a.key, 'Follow', 'Focus') +
    '</div>'
  )
}
export function desk(menu: string, s: State, v: View) {
  const id = v.subject,
    g = lookup(s, id),
    p = s.age.polities[id]
  if (menu === 'live') {
    const list = scenes(s)
    return (
      head('Live world') +
      (list.length
        ? list.map(sceneRow).join('')
        : '<p>No expeditions, projects or battles in progress.</p>') +
      lead(s) +
      btn('intelligence', 'Past events', 'History')
    )
  }
  if (menu === 'tracked')
    return (
      head('Following') +
      Object.values(s.age.polities)
        .flatMap((p) => p.people)
        .concat(s.age.past)
        .filter((c) => c.tracked)
        .map((c) => entry('person:' + c.id, c.name, c.died ? 'Archive' : (c.mind?.activity ?? c.job)))
        .join('') +
      living(s)
        .filter((g) => g.tracked)
        .map(groupRow)
        .join('') +
      s.animals
        .filter((a) => a.tracked)
        .map((a) => btn('inspect:' + a.id, a.kind + ' #' + a.id, 'PawPrint'))
        .join('') +
      '<p>Track a society or animal from its profile.</p>' +
      btn('civs', 'Civilisations', 'Users')
    )
  if (menu === 'civs') {
    const groups = living(s).sort((a, b) => population(b) - population(a))
    return (
      head('Civilisations') +
      line(era(s), fmt(people(s)) + ' people') +
      row(btn('relations', 'Diplomacy', 'Waypoints'), btn('layer:12', 'Borders', 'Layers')) +
      (groups.map(groupRow).join('') || '<p>No living societies</p>') +
      btn('records', 'World records', 'History')
    )
  }
  if (menu === 'Observe') {
    const groups = living(s)
    return (
      head('Explore') +
      lead(s) +
      row(btn('find', 'Search', 'Search'), btn('tracked', 'Favourites', 'Star')) +
      row(
        btn('live', 'Live events', 'Radio', 'primary'),
        btn('director', v.lens.director ? 'Stop film' : 'Director', 'Video'),
      ) +
      tiles(
        btn('overview', 'Overview', 'Globe2'),
        btn('orbit', 'Orbit', 'Orbit'),
        btn('herd', 'Herd', 'Users'),
        btn('regions', 'Regions', 'Mountain'),
      ) +
      dash(s) +
      header('Wildlife') +
      tiles(
        ...(['Ridgehorn', 'Duskfang'] as const).map((k) => {
          const a = s.animals.filter((x) => x.kind === k)
          return a.length
            ? btn('inspect:' + a[0].id, k + ' · ' + a.length, k === 'Ridgehorn' ? 'Rabbit' : 'PawPrint')
            : line(k, 'Extinct')
        }),
      ) +
      header('Societies') +
      groups.map(groupRow).join('')
    )
  }
  if (!g || !p) return
  if (menu === 'plot') {
    const b = g.plots[v.item]
    if (!b) return head('Former site') + btn('society:' + g.id, g.name, 'Users')
    return (
      head(b.kind) +
      line(g.name, district(b.kind)) +
      line('Design', homes(b) ? families[style(s, g, b)] : b.kind) +
      bar(stages[phase(b)], Math.min(1, b.work / costs[b.kind][3])) +
      (complete(b)
        ? b.finished !== undefined
          ? line('Completed', dateAt(b.finished / 10))
          : ''
        : line('Builders', g.tasks[2])) +
      (b.invested ? line('Material investment', fmt(b.invested)) : '') +
      (b.renewals ? line('Rebuilds', b.renewals) : '') +
      (b.damage ? line('Damage incurred', b.damage + ' work') : '') +
      line('Activity', fmt(b.visits) + ' visits') +
      row(btn('society:' + id, 'Society', 'Users'), btn('settlement:' + id, 'Sites', 'Building2'))
    )
  }
  if (!tabs.some(([k]) => k === menu)) return
  const first =
    head(emblem(g) + g.name) +
    '<div class="sections">' +
    tabs.map(([k, t, i]) => tool(k + ':' + id, t, i, k === menu ? 'on' : '')).join('') +
    '</div>'
  if (menu === 'society') {
    const active = g.plots.findIndex((b) => !complete(b)),
      chief = leader(p)
    return (
      first +
      '<div class="citycard">' +
      plan(g) +
      '<small>' +
      p.government +
      ' · ' +
      families[capability(s, g)] +
      '</small><button data-do="cabinet:' +
      id +
      '">' +
      population(g) +
      ' people</button><span>' +
      g.priority +
      '</span></div>' +
      row(
        btn('visit:' + id, 'Focus', 'Focus', 'primary'),
        btn('followGroup:' + id, 'Follow', 'ScanEye'),
        tool('watch:' + id, g.tracked ? 'Untrack' : 'Track', 'Star', g.tracked ? 'on' : ''),
      ) +
      row(btn('agenda:' + id, 'Council', 'Brain'), btn('legacy:' + id, 'Continuity', 'History')) +
      lead(s, id) +
      (g.pressure > 0.38 ? bar('Pressure', g.pressure, true) : '') +
      (active >= 0
        ? btn(
            'plot:' + id + ':' + active,
            stages[phase(g.plots[active])] + ' · ' + g.plots[active].kind,
            'Hammer',
          )
        : '') +
      row(
        btn('settlement:' + id, g.plots.length + ' sites', 'Building2'),
        btn('territory:' + id, 'Territory', 'Layers'),
      ) +
      (chief ? btn('person:' + chief.id, chief.name + ' · ' + chief.job, 'Users') : '') +
      btn('favour:' + id, 'Patron powers', 'Sparkles')
    )
  }
  const title = header(tabs.find(([k]) => k === menu)![1])
  if (menu === 'ledger')
    return (
      first +
      title +
      line('Ration price', fmt(p.price)) +
      line('Public funds', fmt(p.treasury)) +
      line('Power delivered', fmt(p.power) + ' W') +
      line('Grid', electrified(s, g) ? 'Online' : 'Offline') +
      line('Stored', fmt(p.stored) + ' W·y') +
      line('Ore / fish', fmt(p.ore) + ' / ' + fmt(p.fish)) +
      goods.map((k) => line(k, fmt(g.stock[k]))).join('') +
      line('Food produced', fmt(g.produced)) +
      line('Consumed', fmt(g.consumed)) +
      btn('live', 'Freight in transit', 'Truck')
    )
  if (menu === 'settlement')
    return (
      first +
      title +
      line(g.plots.filter(complete).length + ' complete', g.plots.length + ' plots') +
      row(btn('followGroup:' + id, 'Tour', 'Video'), btn('live', 'Activity', 'Radio')) +
      (p.fleet ? btn('harbour:' + id, 'Vessel', 'Anchor') : '') +
      tiles(
        ...g.plots.map((b, i) =>
          btn(
            'plot:' + id + ':' + i,
            (homes(b) ? families[style(s, g, b)] : b.kind) +
              (complete(b) ? '' : ' · ' + Math.floor((b.work / costs[b.kind][3]) * 100) + '%'),
            complete(b) ? 'Building2' : 'Hammer',
          ),
        ),
      )
    )
  if (menu === 'science')
    return (
      first +
      title +
      line('Trials', ideas[p.research]?.[0] ?? 'None') +
      line('Relays', p.orbit) +
      btn('prototypes:' + g.id, 'Local inventions', 'FlaskConical') +
      btn('cosmos', 'Orbital projects', 'Orbit') +
      '<p>' +
      g.crafts.join(' · ') +
      '</p>' +
      ideas
        .map(([k, prior, , facility, power]) => {
          const adopted = p.adopted.includes(k),
            needed = prior.filter((a) => !p.adopted.includes(a) && !g.crafts.some((x) => x === a))
          if (facility && !has(g, facility)) needed.push(facility)
          if (power && p.power < power) needed.push(fmt(power) + ' W')
          const kind = Object.keys(projects).find((b) => projects[b as Structure] === k)
          const i = g.plots.findIndex((b) => b.kind === kind)
          return (
            '<details class="treaty"><summary>' +
            k +
            ' · ' +
            (adopted ? 'Adopted' : p.concepts.includes(k) ? 'Testing' : 'Research') +
            '</summary><p>' +
            effects[k] +
            '</p>' +
            (needed.length ? line('Needs', needed.join(' · ')) : '') +
            (i >= 0
              ? btn('plot:' + id + ':' + i, 'See ' + kind, 'Focus')
              : kind
                ? line('Unbuilt', kind)
                : '') +
            '</details>'
          )
        })
        .join('')
    )
  if (menu === 'chronicle') return first + journal(s, g) + feed(s, 'all', 0, id)
  return (
    first +
    (menu === 'cabinet'
      ? line('Young / adults / elders', g.children + ' / ' + g.adults + ' / ' + g.elders)
      : title) +
    ageMenu(s, menu, id, v.item)
  )
}
