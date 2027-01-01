import type { Mission } from '../sim/lunar'
import type { State } from '../sim/model'
import { crossing, type Outpost, offWorldBalance, waiting } from '../sim/outpost'
import { dateAt } from '../sim/society'
import { clamp } from '../world/math'
import { bar, btn, escapeHTML as esc, line } from './html'
import { header } from './panels'

// An inset is a schematic of built modules and the current transfer, not a
// separately simulated lunar city. All locations use the same polar survey.
function diagram(b: Outpost, tick: number) {
  const light = b.people ? '#ffcf93' : '#3e5066'
  const module = (i: number, x: number, y: number, w: number, colour: string) =>
    b.modules < i
      ? ''
      : '<g transform="translate(' +
        x +
        ' ' +
        y +
        ') scale(' +
        w +
        ')">' +
        '<path d="M-20 0q1-36 40 0v7h-40Z" fill="' +
        colour +
        '" stroke="#deecf8"/>' +
        '<path d="M-20 0q3-39 40 0M-12 0q3-37 24 0M-20 0h40" fill="none" stroke="#456078"/>' +
        '<rect x="-19" y="1" width="38" height="5" rx="1" fill="#243447"/>' +
        [-14, -8, -2, 4, 10]
          .map((i) => '<rect x="' + i + '" y="2" width="4" height="3" fill="' + light + '"/>')
          .join('') +
        '</g>'
  const flight = b.flight,
    travel = flight ? clamp((tick - flight.launch) / crossing) : 0
  const craft = flight
    ? '<g transform="translate(' +
      (29 + 128 * travel) +
      ' ' +
      (33 - 11 * Math.sin(Math.PI * travel) + 26 * travel) +
      ')"><path d="M-5-2L-8-5V5L-5 2Z" fill="#6af0d1"/><path d="M-4-3H0L6 0L0 3H-4Z" fill="#f3efe4"/></g>'
    : ''
  return (
    '<svg viewBox="0 0 260 94" style="display:block;width:100%;height:auto;max-height:112px;stroke:none;stroke-width:1" role="img" aria-label="Habitat diagram · ' +
    b.modules +
    ' modules">' +
    '<rect width="260" height="94" rx="11" fill="#0a1827"/>' +
    '<path d="M14 23h1m43-10h1m13 29h1m63-27h1m-10 31h1m39-18h1m67-11h1m12 21h1" stroke="#cce7ff" stroke-width="2"/>' +
    '<circle cx="23" cy="33" r="10" fill="#548ec0"/><path d="M14 30l6-4 3 3 6-3 3 9-8-2-4 7-5-4" fill="#59b19a"/>' +
    '<path d="M0 69l31-16 14 8 16-13 27 14 16-8 9 2 18-15 47 19 22-13 19 5 18-15 23 21v36H0Z" fill="#46566d"/>' +
    '<path d="M0 73Q81 61 260 72V94H0Z" fill="#73869b"/>' +
    '<path d="M18 78h16m32 4h9m44-6h32m28 5h23m30-6h14" stroke="#596d82" stroke-width="2"/>' +
    (flight
      ? '<path d="M32 32Q109 12 157 59" stroke="#70ddc5" stroke-dasharray="3 5" fill="none"/>'
      : '') +
    (b.modules
      ? '<path d="M53 70V56m10 14V56m135 12V49" stroke="#d5eef5" stroke-width="2"/><path d="M42 55h30l5 9H47Z" fill="#296299" stroke="#8bb5cf"/><path d="M190 44q2 20 17 9Z" fill="#deebf4"/>'
      : '') +
    module(2, 101, 62, 0.81, '#82b7a2') +
    module(3, 170, 60, 0.65, '#bc99a2') +
    module(1, 135, 66, 1, '#bdcdd7') +
    craft +
    '</svg>'
  )
}
function panel(s: State, m: Mission) {
  const b = m.base
  if (!b)
    return m.samples && m.report
      ? '<p>' + esc(m.origin) + ' · ' + esc(waiting(s, m) || 'Ready for a crew proposal') + '</p>'
      : ''
  const f = b.flight
  const live = f && s.tick - f.launch < 360
  const pct = f ? clamp((s.tick - f.launch) / crossing) : 0
  const settled = b.firstLanding !== undefined
  const missing = waiting(s, m)
  return (
    header(
      esc(m.origin) +
        ' · ' +
        (b.selfRule
          ? 'Local council'
          : !settled
            ? 'Crew programme'
            : b.people
              ? 'Polar habitat'
              : 'Abandoned site'),
    ) +
    diagram(b, s.tick) +
    (f
      ? bar(f.crew ? 'Transporting ' + f.crew + ' people' : 'Supply flight', pct) +
        line('Food in transit', f.provisions) +
        (live ? btn('show:crew:' + m.owner + ':' + f.launch, 'Watch launch', 'Play') : '')
      : !settled
        ? bar('Assembly', b.work)
        : '') +
    (settled
      ? line('Residents', b.people + ' / ' + b.modules * 6) +
        line(
          'Deployed',
          b.modules === 3
            ? 'Shelter, farm, recycler'
            : b.modules === 2
              ? 'Shelter and farm'
              : 'Pressure shelter',
        ) +
        line('Food remaining', b.food.toFixed(1) + ' rations') +
        line(
          'Surface link',
          b.isolated ? b.isolated.toFixed(1) + ' yr isolated' : b.people ? 'Connected' : 'Offline',
        ) +
        line('Photovoltaic use', b.power.toLocaleString('en') + ' W') +
        line('Births · losses', b.births + ' · ' + b.deaths)
      : '') +
    (!f && missing && (!settled || (b.people && b.modules < 3)) ? '<p>' + esc(missing) + '</p>' : '') +
    '<details><summary>Mission record</summary>' +
    line('Authorised', dateAt(b.commissioned / 10)) +
    (b.firstLanding === undefined ? '' : line('First occupied', dateAt(b.firstLanding / 10))) +
    (b.selfRule ? line('Self-government', dateAt(b.selfRule / 10)) : '') +
    line('Migrants including transit', b.migrants) +
    line('Deliveries', b.deliveries) +
    line('Funding', b.funding.toFixed(1)) +
    line(
      'Food sent · grown · eaten',
      [b.loaded, b.harvested, b.consumed].map((x) => Math.round(x)).join(' · '),
    ) +
    (b.shared ? '<p>Farm data reached the research team at home.</p>' : '') +
    btn('legacy:' + m.owner, 'Origin · ' + esc(m.origin), 'History') +
    '</details>'
  )
}
export function spaceSettlements(s: State) {
  const d = offWorldBalance(s),
    journeys = s.age.universe.site?.journeys ?? []
  const weight = (m: Mission) =>
    m.base?.flight ? 4 : m.base?.selfRule ? 3 : m.base?.people ? 2 : m.base ? 1 : 0
  const occupied = journeys
    .filter((m) => m.base || (m.report && m.samples))
    .sort((a, b) => weight(b) - weight(a))
  return (
    (occupied.length
      ? line(s.age.universe.moon + ' · residents / transit', d.people + ' / ' + d.transport)
      : '') +
    (occupied[0] ? panel(s, occupied[0]) : '') +
    btn('overview', 'View in orbit', 'Globe2') +
    occupied
      .slice(1)
      .map(
        (m) =>
          '<details><summary>' +
          esc(m.origin) +
          ' · ' +
          (m.base ? m.base.people + ' residents' : 'Crew requirements') +
          '</summary>' +
          panel(s, m) +
          '</details>',
      )
      .join('')
  )
}
