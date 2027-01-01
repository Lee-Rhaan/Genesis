import { lookup, type Person } from '../sim/age'
import { readAgent } from '../sim/minds'
import type { State } from '../sim/model'
import { dateAt, population, complete } from '../sim/society'
import { families } from '../sim/urban'
import { ageMenu } from './age'
import { btn, line, tool, escapeHTML as esc, icon, bar } from './html'
import { head, header } from './panels'

export function findPerson(s: State, id: number): Person | undefined {
  for (const p of Object.values(s.age.polities)) {
    const c = p.people.find((c) => c.id === id)
    if (c) return c
    const child=p.kin?.children.find(v=>v.id===id)
    if(child)return child
  }
  return s.age.past.find((c) => c.id === id)
}
export const pct = (x: number) => Math.round(x * 100) + '%'
const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
export const block = (label: string, title: string, explain = '') =>
  '<div class="brief"><small>' +
  esc(label) +
  '</small><b>' +
  esc(title) +
  '</b>' +
  (explain ? '<p>' + esc(explain) + '</p>' : '') +
  '</div>'
export function entry(command: string, title: string, sub: string, style = '') {
  return (
    '<button class="entry ' +
    style +
    '" data-do="' +
    esc(command) +
    '"><span><b>' +
    esc(title) +
    '</b><small>' +
    esc(sub) +
    '</small></span>' +
    icon('ChevronRight') +
    '</button>'
  )
}

export function lead(s: State, group = 0) {
  const people = Object.values(s.age.polities)
    .filter((p) => !group || p.id === group)
    .flatMap((p) => p.people)
    .filter((c) => readAgent(c, s.tick))
  const score = (c: Person) =>
    (c.tracked ? 24 : 0) +
    (c.mind?.job === 'Teach' ? 14 : c.mind?.job === 'Build' ? 10 : c.mind?.job === 'Rest' ? -10 : 0) +
    (c.mind?.cargo ? 6 : 0)
  const c = people.sort((a, b) => score(b) - score(a))[0]
  return c?.mind
    ? entry(
        'person:' + c.id,
        c.name + '  ·  ' + c.mind.activity,
        c.mind.goal + '  /  ' + (lookup(s, c.home)?.name ?? c.job),
        'spot',
      )
    : ''
}
function inspectMind(s: State, menu: string, id: number) {
  const c = findPerson(s, id)
  if (!c) return head('Person') + '<p>Outside the retained record.</p>'
  const m = c.mind,
    pos = readAgent(c, s.tick)
  const top =
    head(esc(c.name)) +
    '<div class="row quicklife">'+
    (c.died===undefined&&(c.life?.age??18)>=18?btn('edit:'+id,'Modify','Dna')+btn('possess:'+id,'Possess','Focus'):'')+
    btn('family:'+id+':tree','Family','GitBranch')+'</div>'+
    (c.gift?.powers.length&&c.died===undefined?btn('creator:'+id,c.gift.powers.slice(0,2).join(' + '),'Sparkles','charged'):'')+
    '<div class="switcher">' +
    ['person', 'beliefs', 'identity']
      .map((key, i) =>
        btn(key + ':' + id, ['Plan', 'Learning', 'Life'][i], undefined, menu === key ? 'on' : ''),
      )
      .join('') +
    '</div>'
  if (menu === 'identity')
    return (
      top +
      ageMenu(s, 'person', c.home, id) +
      Object.values(s.age.polities)
        .flatMap((p) => p.people)
        .filter((q) => q.parent === id)
        .map((q) => entry('person:' + q.id, q.name, 'Successor'))
        .join('')
    )
  if (!m || c.died !== undefined)
    return (
      top +
      (c.died !== undefined
        ? block('Archive', 'Tenure ended', dateAt(c.died / 10))
        : block('Assignment', c.goal, 'Individual plans resume during detailed observation.')) +
      btn('identity:' + id, 'Life story', 'BookOpen')
    )
  if (menu === 'beliefs') {
    const contact = (n: number) => findPerson(s, n)?.name ?? 'Former contact #' + n
    return (
      top +
      row(line('Trips scored', m.attempts), line('Replans', m.replans)) +
      (m.attempts ? line('Last outcome', pct(m.lastReward)) : '') +
      (m.technique
        ? block(
            'Technique',
            'Selective picking',
            m.mentor ? 'Learned from ' + contact(m.mentor) : 'Acquired through practice',
          )
        : '') +
      (m.mentor ? btn('person:' + m.mentor, esc(contact(m.mentor)), 'Users') : '') +
      header('Return estimates') +
      (m.beliefs.length
        ? [...m.beliefs]
            .sort((a, b) => b.seen - a.seen)
            .map((b) => bar(esc(b.label) + ' · ' + b.visits + ' trials', b.estimate))
            .join('')
        : '<p>No completed trials yet.</p>') +
      header('Recent experience') +
      m.memories
        .map((x) => '<p class="memo">' + dateAt(x.tick / 10) + ' · ' + esc(x.text) + '</p>')
        .join('') +
      m.contacts
        .map((q) =>
          entry(
            'society:' + q.id,
            lookup(s, q.id)?.name ?? 'Former society #' + q.id,
            q.trades + ' route deliveries',
          ),
        )
        .join('')
    )
  }
  const home = lookup(s, c.home)
  return (
    top +
    block((home?.name ?? '') + '  /  ' + c.job, m.goal, m.reason) +
    row(
      pos ? btn('followPerson:' + id, 'Follow', 'ScanEye', 'primary') : '',
      btn('agenda:' + c.home, 'Council', 'Building2'),
      tool('power:bookmark:' + id, c.tracked ? 'Untrack' : 'Track', 'Star', c.tracked ? 'on' : ''),
    ) +
    (pos
      ? '<ol class="steps">' +
        m.steps
          .map(
            (x, i) =>
              '<li class="' +
              (i === m.step ? 'now' : i < m.step ? 'done' : '') +
              '"><i>' +
              (i < m.step ? '✓' : i + 1) +
              '</i>' +
              esc(x) +
              '</li>',
          )
          .join('') +
        '</ol>'
      : block('Between plans', m.activity)) +
    line(
      'Destination',
      ['return', 'deliver', 'recover'].includes(m.ops[m.step]) ? 'Camp' : esc(m.location),
    ) +
    line('Energy', pct(m.energy)) +
    (m.cargo ? line('Carrying', m.cargo.toFixed(2) + ' food') : '') +
    (m.alternative ? block('Also considered', m.alternative) : '') +
    (m.memories[0] ? entry('beliefs:' + id, m.memories[0].text, 'Review experience') : '')
  )
}

export function inspector(menu: string, s: State, group: number, item: number) {
  if (['person', 'identity', 'beliefs'].includes(menu)) return inspectMind(s, menu, item)
  if (menu === 'event') {
    const e = s.events.find((e) => e.id === item)
    if (!e) return head('Event') + '<p>Outside the recent news archive.</p>'
    const links = (e.groups ?? [])
      .map((id) => {
        const g = lookup(s, id),
          note = s.age.polities[id]?.ledger?.entries.find((n) => n.event === e.id)
        return g
          ? row(
              btn('society:' + id, esc(g.name), 'Building2'),
              note
                ? btn('cause:' + id + ':' + note.id, 'Evidence', 'BookOpen')
                : btn('legacy:' + id, 'Record', 'History'),
            )
          : ''
      })
      .join('')
    return (
      head('Why did this happen?') +
      block(dateAt(e.time) + ' · ' + e.category, e.text) +
      header('Recorded circumstances') +
      '<p>' +
      esc(e.cause || 'No further cause recorded.') +
      '</p>' +
      links +
      e.ids.map((n) => btn('inspect:' + n, 'Animal #' + n, 'PawPrint')).join('') +
      btn('close', 'View location', 'MapPin')
    )
  }
  if (!['prototypes', 'agenda', 'legacy', 'cause'].includes(menu)) return
  const g = lookup(s, group),
    p = s.age.polities[group],
    l = p?.ledger
  if (!g || !p) return head('Archive') + '<p>This community has left the active register.</p>'
  const top =
    head(esc(g.name)) +
    '<div class="switcher">' +
    btn('agenda:' + group, 'Council', undefined, menu === 'agenda' ? 'on' : '') +
    btn('legacy:' + group, 'Continuity', undefined, menu !== 'agenda' ? 'on' : '') +
    btn('society:' + group, 'Profile') +
    '</div>'
  if (!l)
    return (
      top +
      block('Current priority', g.priority, 'The first council assessment is pending.') +
      lead(s, g.id)
    )
  if (menu === 'prototypes') {
    const x = p.experiment
    if (!x)
      return (
        top +
        block(
          'Experiments',
          'No trial yet',
          'A workshop needs a surplus of materials and a local production need.',
        )
      )
    const last = x.last
    return (
      top +
      block('Trial ' + x.trials + ' · ' + dateAt(last.tick / 10), last.name, last.reason) +
      line('Quality / threshold', pct(last.quality) + ' / ' + pct(last.target)) +
      line('Result', esc(last.outcome)) +
      header('Retained designs') +
      (x.designs
        .map((d) => {
          const i = g.plots.findIndex((b) => b.kind === d.site && complete(b))
          const desc = { Tools: 'tools', Irrigation: 'crop growth', Scaffolding: 'construction work' }[
            d.purpose
          ]
          return (
            block(
              d.site + ' · ' + dateAt(d.adopted / 10),
              d.name,
              d.batches + ' batches · ' + d.output.toFixed(2) + ' ' + desc,
            ) +
            (i >= 0 ? btn('plot:' + g.id + ':' + i, 'Visit ' + d.site, 'Focus') : line('Needs', d.site))
          )
        })
        .join('') || '<p>No design has passed testing.</p>')
    )
  }
  if (menu === 'agenda') {
    const i = g.plots.findIndex((x) => !complete(x))
    return (
      top +
      block(
        l.specialism,
        l.selected || g.priority,
        l.blocked || l.proposals.find((q) => q.kind === l.selected)?.reason,
      ) +
      (i >= 0
        ? entry(
            'plot:' + group + ':' + i,
            g.plots[i].kind + ' · ' + g.tasks[2] + ' builders',
            'Go to worksite',
            'spot',
          )
        : '') +
      lead(s, g.id) +
      (p.experiment
        ? entry(
            'prototypes:' + group,
            p.experiment.last.name,
            'Local invention · ' + p.experiment.last.outcome,
          )
        : '') +
      header('Project bids') +
      (l.proposals
        .map(
          (q) =>
            '<div class="bid">' +
            line(esc(q.kind), q.score.toFixed(1)) +
            '<p>' +
            esc(q.reason) +
            '</p>' +
            (q.missing ? '<em>' + esc(q.missing) + '</em>' : '') +
            '</div>',
        )
        .join('') || '<p>No competing projects this cycle.</p>') +
      btn('ledger:' + group, 'Production & stores', 'ChartNoAxesCombined')
    )
  }
  const link = (id: number) => {
    const n = l.entries.find((n) => n.id === id)
    return n
      ? entry(
          'cause:' + group + ':' + id,
          n.title,
          dateAt(n.tick / 10) + ' · ' + n.kind,
          n.kind === 'decline' ? 'loss' : '',
        )
      : ''
  }
  if (menu === 'cause') {
    const n = l.entries.find((q) => q.id === item)
    return (
      top +
      (n
        ? block(dateAt(n.tick / 10) + ' / ' + n.kind, n.title, n.reason) +
          header('Result') +
          '<p>' +
          esc(n.result) +
          '</p>' +
          btn('close', 'View location', 'Focus') +
          (link(n.previous) ? header('Previous entry') + link(n.previous) : '')
        : '<p>Entry no longer retained.</p>')
    )
  }
  return (
    top +
    block(
      'Today  /  highest recorded',
      families[l.current] + '  /  ' + families[l.peak],
      l.known.length + ' recorded discoveries · ' + p.adopted.length + ' adopted practices',
    ) +
    line('Population / peak', population(g) + ' / ' + l.peakPopulation) +
    line('Buildings / peak', g.plots.filter(complete).length + ' / ' + l.peakBuildings) +
    '<details><summary>Retained knowledge</summary><p>' +
    esc(l.known.join(' · ') || 'None recorded') +
    '</p></details>' +
    header('Turning points') +
    (l.entries.map((e) => link(e.id)).join('') ||
      '<p>Monitoring this community from this save forward.</p>')
  )
}
