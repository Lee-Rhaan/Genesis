import { leader, lookup, powerIndex, YEAR } from '../sim/age'
import { niches, waterHeat } from '../sim/biosphere'
import { ideas } from '../sim/development'
import type { State } from '../sim/model'
import { offWorldBalance } from '../sim/outpost'
import { resolution } from '../sim/passage'
import { dateAt, population, type Society } from '../sim/society'
import { names } from '../world/planet'
import { bar, btn, line } from './html'
import { spaceSettlements } from './outpost'
import { header } from './panels'

const row = (...buttons: string[]) => '<div class="row">' + buttons.join('') + '</div>'
const pct = (x: number) => Math.round(x * 100) + '%'
const stat = (title: string, n: number) => '<div><b>' + n + '</b>' + title + '</div>'
const lineages = (s: State) => s.age.lines.filter((x) => x.count)
export function dash(s: State) {
  const a = s.age
  return (
    '<div class="counters">' +
    stat('Alliances', a.pairs.filter((p) => p.status === 'Alliance').length) +
    stat('Wars', a.pairs.filter((p) => p.war).length) +
    stat('Routes', s.civic.links.filter((l) => l.trades).length) +
    stat('Lineages', lineages(s).length) +
    '</div>' +
    row(btn('relations', 'Relations', 'Waypoints'), btn('leapMenu', 'Jump', 'Clock3')) +
    row(btn('tree', 'Evolution', 'Dna'), btn('cosmos', 'Orbits', 'Orbit')) +
    row(btn('dive', 'Dive', 'Droplets'), btn('records', 'Records', 'History'))
  )
}
export function profile(s: State, g: Society) {
  const p = s.age.polities[g.id],
    chief = leader(p)
  if (!population(g)) return ''
  return (
    row(
      btn('cabinet:' + g.id, chief?.name ?? 'People', 'Users'),
      btn('relations:' + g.id, 'Relations', 'Waypoints'),
    ) +
    row(btn('science:' + g.id, 'Economy', 'Activity'), btn('favour:' + g.id, 'Patron', 'Sparkles')) +
    line('Government', p.government) +
    line('Public support', pct(p.legitimacy)) +
    line('Applying', p.research >= 0 ? ideas[p.research][0] : 'Local crafts') +
    p.colony
      .map((v, i) =>
        btn(
          'outpost:' + g.id + ':' + i,
          v.name + ' · ' + (v.work === 100 ? 'Outpost' : Math.round(v.work) + '% built'),
          'MapPin',
        ),
      )
      .join('')
  )
}
export function ageMenu(s: State, menu: string, id: number, selected: number) {
  const a = s.age,
    g = lookup(s, id),
    p = a.polities[id]
  if (menu === 'leapMenu') {
    const stop = [
      'Permanent settlement',
      'First ship',
      'First alliance',
      'First war',
      'Temple',
      'First flight',
      'First satellite',
      'First lunar mission',
      'First lunar landing',
      'First lunar settlement',
      ...(a.universe.aliens ? ['First radio contact'] : []),
    ].filter((t) => !a.milestones.some((m) => m.title === t))
    return (
      '<div class="summary"><small>Jump through time</small><b>Choose a duration</b>12 simulated days per year</div><div class="spans">' +
      [1, 10, 100, 1000, 10000, 100000, 1000000, 10000000]
        .map((n, i) => btn('span:' + n, ['1 y', '10 y', '100 y', '1k', '10k', '100k', '1m', '10m'][i]))
        .join('') +
      '</div>' +
      '<label>Years<input aria-label="Years" type="number" inputmode="numeric" id="years" min="1" max="10000000" value="1"></label>' +
      '<label>Stop at<select id="stopAt"><option value="">End of jump</option>' +
      stop.map((v) => '<option>' + v + '</option>').join('') +
      '</select></label>' +
      '<label>Visual time-lapse<input type="checkbox" id="film"></label>' +
      '<label>Keep a separate branch<input id="fork" type="checkbox" checked></label><p id="model">' +
      resolution(YEAR) +
      '</p>' +
      btn('leap', 'Advance world', 'Clock3', 'primary') +
      '<p>Five branch slots. Export or delete branches in Load World. Before jump always retains the latest starting point.</p>'
    )
  }
  if (menu === 'tree' || menu === 'line') {
    const l = a.lines.find((v) => v.id === selected)
    if (menu === 'line' && l)
      return (
        '<div class="summary"><small>' +
        niches[l.family] +
        '</small><b>' +
        l.name +
        '</b>' +
        l.count +
        ' in regional population</div>' +
        (l.count
          ? btn('habitat:' + l.id, 'Visit habitat', 'Focus', 'primary')
          : line('Extinction', dateAt(l.extinct! / 10))) +
        line('Generations', Math.floor(l.generation)) +
        bar('Thermal adaptation', l.heat) +
        bar('Local temperature', waterHeat(s, l)) +
        bar('Food', l.food) +
        (l.family === 4 && !l.parent
          ? bar('Reef cover', l.reef ?? 0) +
            btn(
              'power:reserve:' + l.id,
              l.protected ? 'Reopen fishing' : 'Protect reef · suspend fishing',
              'Droplets',
            )
          : '') +
        line('Size / speed', l.size.toFixed(2) + ' / ' + l.speed.toFixed(2)) +
        line('Isolation', l.isolation.toFixed(1) + ' y') +
        (l.parent
          ? btn('line:' + l.parent, 'Ancestor · ' + a.lines.find((x) => x.id === l.parent)?.name, 'Dna')
          : line('Origin', 'Regional founder')) +
        a.lines
          .filter((x) => x.parent === l.id)
          .map((x) => btn('line:' + x.id, 'Descendant · ' + x.name))
          .join('') +
        btn('tree', 'All lineages', 'ArrowLeft')
      )
    return (
      '<p>Regional cohorts · branch after sustained isolation and thermal divergence. Terrestrial founder pedigrees are in Observe.</p>' +
      s.civic.climates
        .map(
          (_, i) =>
            header(s.config.planet ? names[i] : 'Aurelia') +
            a.lines
              .filter((x) => x.zone === i)
              .map((l) =>
                btn(
                  'line:' + l.id,
                  (l.parent ? '↳ ' : '') + l.name + ' · ' + (l.count || 'Extinct'),
                  'Dna',
                ),
              )
              .join(''),
        )
        .join('')
    )
  }
  if (menu === 'cosmos') {
    const u = a.universe,
      all = Object.values(a.polities),
      watts = all.reduce((v, o) => v + o.power, offWorldBalance(s).watts)
    return (
      '<div class="summary"><small>' +
      u.star +
      ' system</small><b>' +
      Math.round(watts).toLocaleString() +
      ' W</b>Modelled power · Sagan K ' +
      (powerIndex(watts)?.toFixed(3) ?? 'unavailable') +
      '</div>' +
      line(
        'Relays',
        all.reduce((v, x) => v + x.orbit, 0),
      ) +
      line('Moon', u.moon) +
      spaceSettlements(s) +
      (u.site
        ? line('Polar basin', u.site.latitude + '° N · ' + u.site.temperature + ' °C') +
          line('Ice deposit', u.site.reserve + ' units') +
          u.site.journeys
            .map((m) =>
              btn(
                'legacy:' + m.owner,
                m.origin +
                  ' · ' +
                  (m.report
                    ? 'Survey received · ' + m.samples + ' samples'
                    : m.arrival
                      ? 'Waiting for signal'
                      : m.launch
                        ? 'Transit ' + Math.min(100, Math.floor((s.tick - m.launch) / 14.4)) + '%'
                        : 'Assembly ' + Math.round(m.work * 100) + '%'),
                'Orbit',
              ),
            )
            .join('') +
          '<details><summary>Lunar survey requirements</summary><p>Two relays, telemetry, computing, a library, a launchpad and 16 kW of delivered power. Communities under pressure defer investment. An uncrewed mission needs 110 funds available, 5 ore, 18 stone, 2 tools and adequate food. Successful analysis supports local research.</p></details>'
        : '') +
      header('Outer world · ' + u.outer) +
      (u.aliens
        ? line('Radio population', u.inhabitants) +
          line(
            'Contact',
            u.contact ? 'Two-way exchange' : u.signals ? 'Signal detected' : 'Awaiting receiver',
          )
        : btn('power:signal', 'Introduce radio population', 'Sparkles')) +
      '<p>Receivers need a powered orbital relay. A launch requires a launchpad, telemetry, ore, tools, stone and 12 kW delivered power. These are fictional model units.</p>' +
      s.civic.societies
        .filter(population)
        .map((g) => btn('science:' + g.id, g.name + ' · ' + Math.round(a.polities[g.id].power) + ' W'))
        .join('')
    )
  }
  if (menu === 'records')
    return (
      line('Largest population observed', a.stats.largest) +
      line('Leadership transfers', a.stats.reigns) +
      line('Sea passages', a.stats.expeditions) +
      line('Cargo flights', a.stats.flights) +
      line('Societies lost', a.archive.length + s.civic.societies.filter((g) => !population(g)).length) +
      header('First recorded') +
      a.milestones
        .map((m) => line(m.title, dateAt(m.tick / 10) + ' · ' + (lookup(s, m.group)?.name ?? m.group)))
        .join('') +
      header('Bookmarked people') +
      Object.values(a.polities)
        .flatMap((x) => x.people)
        .concat(a.past)
        .filter((x) => x.tracked)
        .map((x) => btn('person:' + x.id, x.name, 'Users'))
        .join('') +
      header('Archive') +
      a.archive
        .slice(0, 16)
        .map((x) => line(x.name, dateAt(x.end)))
        .join('')
    )
  if (menu === 'relations') {
    const list = a.pairs.filter((t) => !id || t.a === id || t.b === id)
    return (
      row(btn('layer:17', 'Conflict map', 'Layers'), btn('layer:12', 'Control', 'Globe2')) +
      (g ? btn('relations', 'All contacts', 'ArrowLeft') : '') +
      (list.length
        ? list
            .map(
              (t) =>
                '<details class="treaty"><summary>' +
                lookup(s, t.a)?.name +
                ' × ' +
                lookup(s, t.b)?.name +
                ' · ' +
                t.status +
                '</summary>' +
                bar('Trust from ' + lookup(s, t.a)?.name, t.trustA) +
                bar('Trust from ' + lookup(s, t.b)?.name, t.trustB) +
                bar('Trade dependence', t.dependence) +
                bar('Competition', t.rivalry, true) +
                bar('Grievances', t.grievance, true) +
                line('Previous deliveries', t.lastTrades) +
                (t.war
                  ? btn('front:' + t.a + ':' + t.b, 'Visit conflict · ' + t.rounds + ' rounds', 'Focus')
                  : line('Last losses / transfer', t.losses + ' / ' + t.transfer + ' cells')) +
                row(...[t.a, t.b].map((k) => btn('society:' + k, lookup(s, k)!.name))) +
                t.journal.map((x) => '<p>' + x + '</p>').join('') +
                '</details>',
            )
            .join('')
        : '<p>No known neighbours yet. Scouts and ships must establish contact.</p>') +
      header('Recent conflicts') +
      a.conflicts
        .slice(0, 10)
        .map((c, i) =>
          btn(
            'battle:' + i,
            dateAt(c.start / 10) +
              ' · ' +
              (lookup(s, c.winner)?.name ?? c.winner) +
              ' · ' +
              c.losses +
              ' losses',
            'History',
          ),
        )
        .join('')
    )
  }
  if (menu === 'person') {
    const c = Object.values(a.polities)
      .flatMap((x) => x.people)
      .concat(a.past)
      .find((v) => v.id === selected)
    if (!c) return '<p>Outside retained records.</p>'
    return (
      '<div class="summary"><small>' +
      c.job +
      ' · ' +
      (lookup(s, c.home)?.name ?? 'Former community') +
      '</small><b>' +
      c.name +
      '</b>' +
      (c.died ? 'Tenure ended · ' + dateAt(c.died / 10) : c.goal) +
      '</div>' +
      (!c.died
        ? btn('power:bookmark:' + c.id, c.tracked ? 'Remove bookmark' : 'Bookmark', 'Users')
        : '') +
      line('Age in model years', (c.life?.age ?? ((c.died ?? s.tick) - c.born) / YEAR).toFixed(1)) +
      line('Earnings', c.wealth.toFixed(1)) +
      bar('Skill', c.skill) +
      bar('Courage', c.courage) +
      bar('Curiosity', c.vision) +
      bar('Empathy', c.empathy) +
      (c.parent ? btn('person:' + c.parent, 'Family predecessor #' + c.parent, 'Dna') : '') +
      c.memories.map((m) => '<p>' + m + '</p>').join('') +
      btn('cabinet:' + c.home, 'Community', 'ArrowLeft')
    )
  }
  if (!g || !p) return ''
  if (menu === 'cabinet')
    return (
      header(g.name + ' · ' + p.government) +
      p.people.map((c) => btn('person:' + c.id, c.name + ' · ' + c.job, 'Users')).join('') +
      '<p>Named roles are part of the adult cohort. Other figures illustrate work schedules.</p>' +
      btn('layer:18', 'Scout knowledge', 'Layers') +
      line('Surveys completed', p.reports) +
      line('Mapped cells', p.known.length) +
      line(
        'Shared tradition',
        p.tradition < 0.4 ? 'Oral circles' : p.tradition < 0.7 ? 'Clan houses' : 'Seasonal rites',
      ) +
      header('Previous roles') +
      a.past
        .filter((c) => c.home === id)
        .slice(0, 10)
        .map((c) => btn('person:' + c.id, c.name + ' · ' + c.job))
        .join('') +
      btn('society:' + id, 'Profile', 'ArrowLeft')
    )
  if (menu === 'science')
    return (
      '<div class="summary"><small>' +
      g.name +
      ' · knowledge</small><b>' +
      (p.research >= 0 ? ideas[p.research][0] : 'Local practice') +
      '</b>' +
      (p.research < 0
        ? 'No eligible project'
        : p.concepts.includes(ideas[p.research][0])
          ? 'Practical trials'
          : 'Research') +
      '</div>' +
      line('Ration price index', p.price.toFixed(2)) +
      line('Public funds', p.treasury.toFixed(1)) +
      line('Smelted material', p.ore.toFixed(1)) +
      line('Fish landed', p.fish) +
      line('Power', Math.round(p.power) + ' W') +
      line('Energy stored', Math.round(p.stored) + ' W·y') +
      line('Operational relays', p.orbit) +
      (p.fleet ? btn('harbour:' + g.id, 'Visit sailing vessel', 'Focus') : '') +
      header('In practice') +
      '<p>' +
      [...g.crafts, ...p.adopted].join(' · ') +
      '</p>' +
      header('Not yet adopted') +
      ideas
        .filter((t) => !p.adopted.includes(t[0]))
        .map(
          ([k, prior, , facility, power]) =>
            '<details><summary>' +
            k +
            '</summary><p>' +
            [...prior, facility, power ? power + ' W' : null].filter(Boolean).join(' · ') +
            '</p></details>',
        )
        .join('') +
      btn('society:' + id, 'Profile', 'ArrowLeft')
    )
  if (menu === 'favour')
    return (
      '<div class="summary"><small>Patronage</small><b>' +
      g.name +
      '</b>Actions are logged. Decisions stay local.</div>' +
      ['aid', 'patron', 'survey', 'reservoir', 'peace']
        .filter((k) => k !== 'peace' || a.pairs.some((t) => t.a === id || t.b === id))
        .map((k) =>
          btn(
            'power:' + k + ':' + id,
            (
              {
                aid: 'Supply food and materials',
                patron: 'Invite a teacher',
                survey: 'Fund exploration',
                reservoir: 'Replenish freshwater',
                peace: 'Mediate disputes',
              } as Record<string, string>
            )[k],
            'Sparkles',
          ),
        )
        .join('') +
      btn('society:' + id, 'Profile', 'ArrowLeft')
    )
  return ''
}
