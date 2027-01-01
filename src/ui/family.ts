import { lookup, type Person } from '../sim/age'
import type { State } from '../sim/model'
import { dateAt, population } from '../sim/society'
import { bar, btn, escapeHTML as esc, line } from './html'
import { block, entry, pct } from './inspector'
import { head, header } from './panels'

const visit = (p: { x: number; z: number }, title: string) =>
  btn('visit:' + p.x + ':' + p.z, title, 'MapPin')
const showDate = (tick: number) => dateAt(tick / 10)
const years = (n: number) => Math.floor(n).toLocaleString('en') + ' yr'
const phase = (n: number) =>
  n < 3 ? 'Infant' : n < 12 ? 'Child' : n < 18 ? 'Adolescent' : n < 60 ? 'Adult' : 'Elder'
const name = (c: Person) => c.name + (c.life ? ' ' + c.life.family : '')
const part = (c: Person) => (c.life && c.life.age < 18 ? phase(c.life.age) : c.job)

export function familyPanel(s: State, id: number, tab: string) {
  const records = Object.values(s.age.polities)
  const all = records.flatMap((p) => [...p.people, ...(p.kin?.children ?? [])]).concat(s.age.past)
  const find = (id: number) => all.find((c) => c.id === id)
  const c = find(id)
  const l = c?.life
  const cemeteries = records.flatMap((p) => p.kin?.graves ?? []).sort((a, b) => b.death - a.death)
  const d = cemeteries.find((d) => d.id === id)
  const open = (who: number, tab: string) => 'family:' + who + ':' + tab
  const link = (who: number, relation: string) => {
    const q = find(who)
    if (q)
      return entry(
        open(who, q.died === undefined ? 'life' : 'grave'),
        name(q),
        [relation, part(q), q.died !== undefined ? 'Remembered' : q.life ? years(q.life.age) : '']
          .filter(Boolean)
          .join(' · '),
      )
    const b = cemeteries.find((x) => x.id === who)
    return b
      ? entry(open(who, 'grave'), b.name, relation + ' · ' + showDate(b.death))
      : line(relation, '#' + who + ' · archived')
  }
  if (tab === 'kin') {
    return (
      head('Memorials') +
      '<div class="row">' +
      btn('life:' + (c?.home ?? 0), 'Living people', 'Users') +
      btn('laws', 'World laws', 'Orbit') +
      '</div>' +
      (cemeteries.length
        ? cemeteries
            .map((d) =>
              entry(
                open(d.id, 'grave'),
                d.name + ' · ' + d.stage,
                showDate(d.death) + ' · ' + d.cause + (d.spirit ? ' · Spirit' : ''),
              ),
            )
            .join('')
        : '<p>Individual memorials will appear here after a named resident dies.</p>')
    )
  }
  const title = head(c ? esc(name(c)) : d ? esc(d.name) : 'Family record')
  const tabs =
    '<div class="strips">' +
    [
      ['life', 'Story'],
      ['tree', 'Family'],
      ['health', 'Health'],
      ...(d ? [['grave', 'Memorial']] : []),
      ['kin', 'All memorials'],
    ]
      .map(([key, label]) => btn(open(id, key), label, undefined, key === tab ? 'on' : ''))
      .join('') +
    '</div>'
  if (d && tab === 'grave') {
    const group = c && lookup(s, c.home)
    const p = group && s.age.polities[group.id]
    const k = p?.kin
    const allowed =
      !!group &&
      !!c?.life &&
      !!k &&
      !!population(group) &&
      ['Buried', 'Stirring', 'Rising', 'Returned'].includes(d.stage)
    const space =
      !!k && !!p && k.children.length + p.people.length < 12 && (d.age >= 18 || k.children.length < 3)
    const restored = d.stage === 'Restored'
    return (
      title +
      tabs +
      block(
        showDate(d.death) + ' · ' + years(d.age),
        d.cause,
        d.custom + ' · ' + d.stage + (d.sampled ? ' · historical sample' : ''),
      ) +
      (d.returnee
        ? block('Returned', d.returnee.objective)
        : d.spirit
          ? block('Ancestral spirit', 'Watching over the memorial')
          : '') +
      '<div class="row">' +
      visit(d, d.recorded ? 'Find memorial' : 'Visit gathering') +
      visit(d.location, 'Last location') +
      '</div>' +
      (allowed
        ? s.age.realm.magic
          ? '<div class="row">' +
            (space
              ? btn('return:' + id + ':1', 'Restore life', 'Sparkles', 'primary')
              : '<p>Household record full</p>') +
            (s.age.realm.undead &&
            d.stage === 'Buried' &&
            k &&
            k.graves.filter((x) => ['Returned', 'Rising', 'Stirring'].includes(x.stage)).length < 2
              ? btn('return:' + id + ':0', 'Disturb grave', 'Orbit')
              : '') +
            '</div>'
          : btn('laws', 'Review afterlife settings', 'Orbit')
        : '') +
      (restored ? block('Restoration', 'Rejoined the living', showDate(d.since)) : '') +
      line('Remembrance visits', d.visits) +
      line('Inheritance', d.estate.toFixed(1)) +
      (d.heir ? link(d.heir, 'Heir') : line('Estate', 'Community treasury')) +
      (d.witnesses.length
        ? header('Witnesses') + d.witnesses.map((q) => link(q, 'Nearby at death')).join('')
        : '') +
      (d.visitors.length
        ? header(d.visits ? 'Latest visitor' : 'Mourners') +
          d.visitors.map((q) => link(q, d.visits ? 'Remembered' : 'Attended')).join('')
        : '')
    )
  }
  if (!l || !c) return title + tabs + '<p>Detailed family records are unavailable for this life.</p>'
  const g = lookup(s, c.home)
  const k = s.age.polities[c.home]?.kin
  const living = c.died === undefined
  const badge = block(
    (g?.name ?? 'Community ' + c.home) + ' · ' + years(l.age),
    living ? c.goal : l.cause,
    part(c) + ' · ' + (living ? l.emotion : 'Remembered ' + showDate(c.died!)),
  )
  if (tab === 'tree') {
    const siblings = all.filter((x) => x.id !== id && x.life?.parents.some((n) => l.parents.includes(n)))
    return (
      title +
      tabs +
      block(
        'Generation ' + l.generation,
        l.family + ' family',
        c.died === undefined ? l.ambitionGoal : l.cause,
      ) +
      (l.parents.length
        ? header('Parents') + l.parents.map((q) => link(q, 'Parent')).join('')
        : line('Lineage', 'First recorded generation')) +
      (l.guardian ? link(l.guardian, 'Guardian') : '') +
      (l.partner ? header('Household') + link(l.partner, 'Partner') : '') +
      (siblings.length ? header('Siblings') + siblings.map((q) => link(q.id, 'Sibling')).join('') : '') +
      (l.children.length
        ? header('Children') + l.children.map((q) => link(q, 'Child')).join('')
        : line('Children recorded', 0)) +
      (l.bonds.length
        ? header('Personal bonds') +
          l.bonds
            .map((b) =>
              link(
                b.id,
                (b.trust > 0.6 ? 'Friend' : b.trust < 0.15 ? 'Strained' : 'Acquaintance') +
                  ' · ' +
                  pct(b.trust) +
                  ' trust',
              ),
            )
            .join('')
        : '')
    )
  }
  if (tab === 'health') {
    return (
      title +
      tabs +
      badge +
      bar(living ? esc(l.condition) : 'End of life', l.health) +
      (living
        ? bar('Hope', l.hope) +
          bar('Grief', l.grief, true) +
          bar('Fear', l.fear, true) +
          bar('Affection', l.affection)
        : '') +
      line('Life stage', phase(l.age)) +
      line(
        'Lifespan',
        c.gift?.powers.includes('Immortality') ? 'No age limit' : years(c.gift?.lifespan ?? 72),
      ) +
      line('Ageing rate', (c.gift?.ageing ?? 1).toFixed(2) + '×') +
      (living && k?.caregiver ? link(k.caregiver, 'Local caregiver') : '')
    )
  }
  return (
    title +
    tabs +
    badge +
    (living
      ? '<div class="row">' +
        visit(l.residence, 'Home') +
        (l.age >= 18
          ? btn('person:' + id, 'Inspect', 'Users') +
            btn('edit:' + id, 'Edit', 'Dna') +
            btn('possess:' + id, 'Guide', 'Focus')
          : '') +
        '</div>'
      : '') +
    visit(l.birthplace, l.parents.length ? 'Birthplace' : 'First known home') +
    line('Entered record', showDate(l.joined)) +
    line('Belief', esc(l.belief)) +
    line('Reputation', pct(l.reputation)) +
    line('Education', pct(l.education)) +
    line('Craft', pct(c.skill)) +
    line('Wealth', c.wealth.toFixed(1)) +
    (c.gift?.powers.length ? block('Inherited or bestowed', c.gift.powers.join(' · ')) : '') +
    (l.achievements.length
      ? header('Achievements') + l.achievements.map((x) => '<p>' + esc(x) + '</p>').join('')
      : '') +
    (c.memories.length
      ? header('Memories') + c.memories.map((x) => '<p>' + esc(x) + '</p>').join('')
      : '')
  )
}
