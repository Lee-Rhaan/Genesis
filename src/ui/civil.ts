import { electrified } from '../sim/urban'
import type { State } from '../sim/model'
import { seconds } from '../sim/model'
import {
  complete,
  costs,
  dateAt,
  goods,
  has,
  importance,
  population,
  radius,
  stage,
  type Society,
} from '../sim/society'
import { names } from '../world/planet'
import { btn, bar, line, icon, escapeHTML } from './html'
import { header, number } from './panels'

export const hex = (g: Society) => '#' + g.color.toString(16).padStart(6, '0')
export function emblem(g: Society) {
  const n = (g.id % 6) + 3
  let path = ''
  for (let k = 0; k < n * 2; k++) {
    const a = (k * Math.PI) / n,
      r = k % 2 ? 5 : 10
    path += (k ? 'L' : 'M') + (12 + Math.sin(a) * r) + ' ' + (12 - Math.cos(a) * r)
  }
  return (
    '<svg viewBox="0 0 24 24" style="color:' +
    hex(g) +
    '"><path d="' +
    path +
    'Z"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>'
  )
}
export const living = (s: State) => s.civic.societies.filter((g) => population(g))
export const people = (s: State) => living(s).reduce((a, g) => a + population(g), 0)
export const worldName = (s: State) => (s.config.planet ? 'Selene' : 'Aurelia')
import { dash, profile } from './age'
export const era = (s: State) =>
  living(s).some((g) => s.age.polities[g.id].orbit && electrified(s, g) && has(g, 'Launchpad'))
    ? 'Orbital networks'
    : living(s).some((g) => electrified(s, g))
      ? 'Electric societies'
      : living(s).some((g) => has(g, 'Factory') && s.age.polities[g.id].adopted.includes('Steam'))
        ? 'Industrial towns'
        : living(s).some((g) => s.age.polities[g.id].fleet)
          ? 'Age of sail'
          : living(s).some((g) => has(g, 'Hall'))
            ? 'Town societies'
            : living(s).some((g) => has(g, 'Field'))
              ? 'Cultivation'
              : living(s).some((g) => has(g, 'Hut'))
                ? 'Settled life'
                : living(s).length
                  ? 'First journeys'
                  : 'Wild ecology'
const pct = (x: number) => Math.round(100 * x) + '%'
export function groupRow(g: Society) {
  return (
    '<button data-do="society:' +
    g.id +
    '" class="society">' +
    emblem(g) +
    '<b>' +
    g.name +
    '</b><span>' +
    stage(g) +
    ' · ' +
    population(g) +
    '</span></button>'
  )
}
export function overview(s: State, region: number) {
  const groups = living(s)
  return (
    '<div class="summary"><small>' +
    worldName(s) +
    ' · ' +
    era(s) +
    '</small><b>' +
    people(s) +
    ' people</b>' +
    groups.length +
    ' societies &nbsp; · &nbsp; ' +
    groups.filter((g) => has(g, 'Hut')).length +
    ' settlements</div>' +
    line(
      dateAt(seconds(s)),
      s.animals.length + ' land animals · ' + new Set(s.animals.map((a) => a.kind)).size + ' species',
    ) +
    dash(s) +
    header('Civilisations') +
    (groups.map(groupRow).join('') || '<p>No intelligent populations present.</p>') +
    header('Regions') +
    s.civic.climates
      .map((c, i) =>
        btn(
          'region:' + i,
          (s.config.planet ? names[i] : 'Aurelia') +
            ' · ' +
            c.condition +
            ' · ' +
            pct(c.water) +
            ' water',
          i === region ? 'MapPin' : 'Mountain',
        ),
      )
      .join('') +
    btn('overview', 'World overview', 'Globe2') +
    btn('intelligence', 'Significant events', 'Activity')
  )
}
function plot(values: number[], color: string) {
  const max = Math.max(1, ...values)
  return (
    '<svg class="plot" viewBox="0 0 280 65"><polyline stroke="' +
    color +
    '" points="' +
    values
      .map((n, i) => [(i * 280) / Math.max(1, values.length - 1), 62 - (59 * n) / max].join(','))
      .join(' ') +
    '"/></svg>'
  )
}
export function journal(s: State, g?: Society) {
  const c = s.civic
  const values = c.chronicle.map((d) =>
    g ? (d.people[d.ids?.indexOf(g.id) ?? g.id - 1] ?? 0) : d.people.reduce((a, b) => a + b, 0),
  )
  const sum = (k: 'births' | 'deaths' | 'produced') =>
    g ? g[k] : c.societies.reduce((a, b) => a + b[k], 0)
  const latest = c.chronicle.at(-1)
  return (
    header(g ? g.name + ' chronicle' : era(s) + ' · ' + dateAt(seconds(s))) +
    line('Population', g ? population(g) : people(s)) +
    (values.length > 1
      ? plot(values, g ? hex(g) : '#83f5cc') +
        line('Days sampled', number(c.chronicle[0].day) + ' – ' + number(latest!.day))
      : '') +
    line('Births / deaths', sum('births') + ' / ' + sum('deaths')) +
    line('Cumulative food produced', number(sum('produced'))) +
    (g
      ? ''
      : line('Contacts / deliveries', c.contacts + ' / ' + c.exchanges) +
        line('Migrations / abandoned sites', c.migrations + ' / ' + c.abandoned) +
        c.societies.map(groupRow).join('')) +
    (values.length > 1
      ? '<details><summary>Settlement growth & food records</summary>' +
        c.chronicle
          .slice(-16)
          .reverse()
          .map((d) => {
            const amount = (v: number[]) =>
              g ? (v[d.ids?.indexOf(g.id) ?? g.id - 1] ?? 0) : v.reduce((a, b) => a + b, 0)
            return line(
              'Day ' + number(d.day),
              amount(d.houses) + ' built · ' + Math.round(amount(d.production)) + ' food',
            )
          })
          .join('') +
        '</details>'
      : '')
  )
}
export function feed(s: State, filter: string, last = 0, group = 0) {
  const matches = s.events.filter((e) =>
    group
      ? e.groups?.includes(group)
      : filter === 'all' ||
        (filter === 'wild'
          ? importance(e) < 2 || e.ids.length
          : s.config.groups === 0 || importance(e) >= 2),
  )
  const represented = new Set<string>()
  const chosen =
    group || filter !== 'major'
      ? matches
      : matches.filter((e) => {
          const key =
            e.category === 'leadership' && e.text.includes('took office')
              ? 'succession'
              : e.category === 'diplomacy' || e.category === 'conflict'
                ? e.category + ':' + e.groups?.join('/')
                : e.category === 'settlement' || e.category === 'climate'
                  ? e.text
                  : ''
          if (!key) return true
          if (represented.has(key)) return false
          represented.add(key)
          return true
        })
  const fresh = chosen.filter((e) => e.id > last)
  const highlights = fresh
    .filter((e) => importance(e) >= 5)
    .sort((a, b) => importance(b) - importance(a))
  const events = chosen.map(
    (e) =>
      '<button class="event" data-do="event:' +
      e.id +
      '">' +
      icon(
        e.category === 'discovery'
          ? 'Sparkles'
          : e.category === 'climate'
            ? 'CloudRain'
            : e.category === 'economy'
              ? 'Waypoints'
              : e.groups
                ? 'Users'
                : 'Activity',
      ) +
      '<span><small>' +
      dateAt(e.time) +
      ' · ' +
      escapeHTML(e.category) +
      '</small><b>' +
      escapeHTML(e.text) +
      '</b>' +
      'Why did this happen? ›' +
      '</span></button>',
  )
  return (
    (group
      ? ''
      : '<div class="row">' +
        ['major', 'wild', 'all']
          .map((v, i) =>
            btn('filter:' + v, ['World', 'Wildlife', 'All'][i], undefined, filter === v ? 'on' : ''),
          )
          .join('') +
        '</div>' +
        line(
          last ? 'Since last view' : 'Recorded',
          fresh.length + ' events · ' + highlights.length + ' major',
        )) +
    (!group && highlights[0]
      ? '<div class="summary"><small>Historical milestone</small><b>' +
        escapeHTML(highlights[0].text) +
        '</b>' +
        escapeHTML(highlights[0].cause) +
        '</div>'
      : '') +
    (chosen.length < matches.length
      ? '<p>' +
        (matches.length - chosen.length) +
        ' routine updates grouped. Open All for every retained event.</p>'
      : '') +
    (events.length
      ? events.slice(0, 60).join('') +
        (chosen.length < matches.length
          ? '<p>' +
            (matches.length - chosen.length) +
            ' routine updates grouped. Open All for every retained event.</p>'
          : '') +
        (events.length > 60
          ? '<details><summary>Earlier events</summary>' + events.slice(60).join('') + '</details>'
          : '')
      : '<p>No matching records yet.</p>')
  )
}
export function inspectSociety(s: State, g: Society) {
  const c = s.civic
  const past =
    c.chronicle.at(-4)?.people[c.chronicle.at(-4)?.ids?.indexOf(g.id) ?? g.id - 1] ?? population(g)
  return (
    '<div class="summary">' +
    emblem(g) +
    ' ' +
    stage(g) +
    ' · ' +
    (s.config.planet ? names[g.zone] : 'Aurelia') +
    '<b>' +
    population(g) +
    ' people</b>' +
    g.children +
    ' young · ' +
    g.adults +
    ' adults · ' +
    g.elders +
    ' elders</div>' +
    '<div class="row">' +
    btn('visit:' + g.id, 'Focus', 'Focus', 'primary') +
    btn('watch:' + g.id, g.tracked ? 'Tracked' : 'Track', 'MapPin', g.tracked ? 'on' : '') +
    '</div>' +
    '<div class="row">' +
    btn('followGroup:' + g.id, 'Follow', 'ScanEye') +
    btn('territory:' + g.id, 'Territory', 'Layers') +
    '</div>' +
    profile(s, g) +
    line('Founded', dateAt(g.since)) +
    line('Recent change', population(g) - past) +
    line('Priority', population(g) ? escapeHTML(g.priority) : 'Lost') +
    line('Reach', Math.round(radius(g)) + ' m') +
    line('Conditions', c.climates[g.zone].condition) +
    bar('Freshwater', g.water) +
    bar('Cohesion', g.cohesion) +
    bar('Migration pressure', g.pressure, true) +
    btn('chronicle:' + g.id, 'Chronicle', 'History') +
    btn('settlement:' + g.id, 'Settlement & labour', 'Users') +
    header('Resources') +
    goods.map((k) => line(k, number(g.stock[k]))).join('') +
    line('Harvests', g.harvest) +
    line('Food consumed', number(g.consumed)) +
    header('Knowledge') +
    '<p>' +
    (g.crafts.join(' · ') || 'Gathering and basic tools') +
    '</p>' +
    header('Relationships') +
    (c.links
      .filter((l) => l.a === g.id || l.b === g.id)
      .map(
        (l) =>
          groupRow(c.societies.find((x) => x.id === (l.a === g.id ? l.b : l.a))!) +
          line('Trust ' + pct(l.trust), l.trades + ' deliveries'),
      )
      .join('') || '<p>No current contacts</p>')
  )
}
export function settlement(g: Society) {
  return (
    btn('visit:' + g.id, 'Visit ' + g.name, 'Focus', 'primary') +
    line('Local soil', pct(g.soil)) +
    header('Last labour allocation') +
    g.tasks.map((n, i) => line(['Gathering', 'Materials', 'Building', 'Farming'][i], n)).join('') +
    '<p>Named inhabitants belong to these cohorts. Other figures illustrate their work.</p>' +
    header('Structures') +
    g.plots
      .map((b) =>
        line(
          b.kind,
          complete(b)
            ? b.kind === 'Field'
              ? pct(b.crop / 14) + ' growth'
              : 'Built'
            : pct(b.work / costs[b.kind][3]) + ' construction',
        ),
      )
      .join('') +
    btn('society:' + g.id, 'Civilisation', 'ArrowLeft')
  )
}
export function creation() {
  const select = (id: string, title: string, choices: string[], values: number[]) =>
    '<label>' +
    title +
    '<select id="' +
    id +
    '">' +
    choices.map((x, i) => '<option value="' + values[i] + '">' + x + '</option>').join('') +
    '</select></label>'
  return (
    '<div class="summary"><small>Starting world</small><b id="configuration">Selene · 3 regions · 6 groups</b></div>' +
    select('worldType', 'World', ['Living Planet', 'Classic Aurelia'], [1, 0]) +
    select('founding', 'Start', ['Dawn of Intelligence', 'Primordial ecosystem'], [1, 0]) +
    '<div class="row"><input type="number" inputmode="numeric" id="seed" aria-label="World seed" value="7421">' +
    btn('shuffle', 'Random', 'Shuffle') +
    '</div>' +
    select(
      'pace',
      'Speed',
      ['5× · accelerated', '1× · observe', '20× · seasonal', '50× · historical'],
      [5, 1, 20, 50],
    ) +
    btn('new', 'Create World', 'Plus', 'primary') +
    '<details><summary>World parameters</summary>' +
    select('spread', 'Landmasses', ['Standard', 'Closer', 'Dispersed'], [1, 0.9, 1.11]) +
    select('islands', 'Islets', ['Occasional', 'Sparse', 'Frequent'], [3, 1, 7]) +
    select('climate', 'Climate', ['Temperate', 'Warm', 'Cool'], [0, 0.16, -0.16]) +
    select('water', 'Water', ['Seasonal', 'Dry', 'Wet'], [1, 0.74, 1.24]) +
    select('resources', 'Resources', ['Standard', 'Sparse', 'Rich'], [1, 0.72, 1.35]) +
    select('wildlife', 'Wildlife', ['100', '50', '150'], [100, 50, 150]) +
    select('groups', 'Founders', ['6', '4', '8'], [6, 4, 8]) +
    '</details>' +
    '<p>Primordial starts without intelligent groups. New worlds keep the current world in Recovery.</p>' +
    btn('defaultSeed', 'Restore recommended preset', 'RotateCcw')
  )
}
