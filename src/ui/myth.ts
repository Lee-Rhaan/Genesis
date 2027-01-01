import { lookup } from '../sim/age'
import { hasGift } from '../sim/ascension'
import { subject } from '../sim/arcana'
import type { State } from '../sim/model'
import { dateAt } from '../sim/society'
import type { Site } from '../sim/traditions'
import { bar, btn, escapeHTML as esc, line } from './html'
import { block, entry, findPerson, pct } from './inspector'
import { header } from './panels'

const tabs = {
  studies: 'Study',
  orders: 'Orders',
  faiths: 'Faiths',
  prayers: 'Prayers',
  accounts: 'Witnesses',
  relics: 'Artefacts',
  monuments: 'Statues',
}
const when = (tick: number) => dateAt(tick / 10)
const log = (entries: string[]) => entries.map((v) => '<p class="memo">' + esc(v) + '</p>').join('')
const visit = (q: Site, title = 'Visit') =>
  btn('visit:' + q.x.toFixed(2) + ':' + q.z.toFixed(2), title, 'Focus', 'primary')
const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'

export function mythPanel(s: State, tab: string, id: number): string {
  const realm = s.age.realm,
    m = realm.myth
  const action = (key: string, n = 0) => 'myth:' + key + ':' + n
  const top =
    '<div class="strips">' +
    Object.entries(tabs)
      .map(([key, label]) => btn(action(key), label, undefined, tab === key ? 'on' : ''))
      .join('') +
    '</div>'
  const person = (n: number) => findPerson(s, n)
  const name = (n: number) => person(n)?.name ?? 'Resident #' + n
  const home = (n: number) =>
    lookup(s, n)?.name ?? s.age.archive.find((v) => v.id === n)?.name ?? 'Lost settlement'
  const link = (n: number, label: string) =>
    n ? (person(n) ? entry('person:' + n, name(n), label) : line(label, 'Record #' + n)) : ''
  const revealed = (o: { secrecy: number }) => o.secrecy <= 0.67 || realm.reveal
  const related = (n: number) => {
    const order = m.orders.find((o) => o.active && o.members.includes(n) && revealed(o))
    const object = m.relics.find((q) => q.owner === n && (q.status !== 'Hidden' || realm.reveal))
    return (
      (order ? entry(action('orders', order.id), order.name, order.purpose) : '') +
      (object ? entry(action('relics', object.id), object.name, object.ability) : '')
    )
  }
  const previous =
    id > 0 ? btn(action(tab), 'All ' + tabs[tab as keyof typeof tabs]?.toLowerCase(), 'ArrowLeft') : ''
  const pending = (message: string) =>
    '<p>' + esc(message) + '</p>' + (!realm.magic ? btn('laws', 'World laws', 'Orbit') : '')
  const page = <T>(items: T[], format: (t: T) => string, empty: string) => {
    if (!items.length) return pending(empty)
    const index = Math.min(Math.floor((items.length - 1) / 6), Math.max(0, -id))
    const offset = index * 6
    const nav =
      items.length <= 6
        ? ''
        : row(
            index ? btn(action(tab, 1 - index), 'Newer', 'ArrowLeft') : '',
            line('Page', 1 + index + ' / ' + Math.ceil(items.length / 6)),
            offset + 6 < items.length ? btn(action(tab, -index - 1), 'More', 'ArrowRight') : '',
          )
    return (
      items
        .slice(offset, offset + 6)
        .map(format)
        .join('') + nav
    )
  }
  const item = (key: number, title: string, detail: string) => entry(action(tab, key), title, detail)
  const story = (site: Site, title: string, sub: string) =>
    block(home(site.group) + ' · ' + when(site.since), title, sub)
  const gone = previous + pending('This record is outside the retained history.')
  const render = () => {
    if (tab === 'studies') {
      const learners = m.studies.filter((v) => realm.reveal || !person(v.person)?.gift?.hidden)
      const t = learners.find((v) => v.person === id)
      if (!t)
        return page(
          learners.reverse(),
          (v) =>
            item(
              v.person,
              name(v.person) + ' · ' + v.discipline,
              home(v.group) + ' · ' + (v.mastery === 1 ? 'Mastery' : v.lesson),
            ),
          realm.magic
            ? 'No one is studying yet. Curiosity, exposure and a supply of magic drive voluntary trials.'
            : 'Magical study is disabled in this world.',
        )
      const pool = m.energy.find((a) => a.group === t.group),
        school = m.schools.find((a) => a.group === t.group)
      const [, goal, cost] = subject(t.discipline)
      return (
        block(t.discipline, goal, t.lesson) +
        row(
          btn('person:' + t.person, esc(name(t.person)), 'Users', 'primary'),
          school ? visit(school, 'Academy') : '',
        ) +
        bar('Mastery', t.mastery) +
        (t.mastery < 1 ? bar('Practice', t.practice) : '') +
        (t.mastery > 0 && person(t.person) && !hasGift(person(t.person)!, subject(t.discipline)[0])
          ? '<p>Study retained. This ability is currently unavailable.</p>'
          : '') +
        line('Trials', t.trials + ' · ' + t.failed + ' failed') +
        line('Trial cost', cost + ' energy · 1 fibre') +
        (pool ? line('Local energy', pool.stored.toFixed(1) + ' / ' + pool.capacity) : '') +
        block('Started through', t.origin, subject(t.discipline)[0]) +
        link(t.mentor, 'Mentor') +
        related(t.person) +
        (school
          ? header(esc(school.name)) +
            line('Programme', esc(school.discipline)) +
            line('Graduates', school.graduates) +
            line('Lessons', school.exchanges) +
            (school.correspondence ? line('Letters received', school.correspondence) : '') +
            link(school.teacher, 'Teacher') +
            school.pupils.map((n) => entry(action('studies', n), name(n), 'Pupil')).join('')
          : '') +
        previous
      )
    }
    if (tab === 'orders') {
      const known = m.orders.filter(revealed)
      const o = known.find((v) => v.id === id)
      if (!o)
        return page(
          [...known].reverse(),
          (v) =>
            item(
              v.id,
              v.name,
              home(v.group) + ' · ' + (v.active ? (v.decision?.result ?? v.purpose) : 'Disbanded'),
            ),
          'No known circles. A practitioner needs a willing companion, meeting place and materials.',
        )
      const task = o.decision,
        pool = m.energy.find((q) => q.group === o.group)
      const shortage =
        o.resources < 1
          ? 'Waiting for fibre'
          : (pool?.stored ?? 0) < 1.5
            ? 'Waiting for local energy'
            : o.members.length < 2
              ? 'Seeking another member'
              : ''
      const rival = known.find((v) => v.id === o.parent || v.parent === o.id)
      const scene = m.scenes.find((t) => t.until > s.tick && o.members.includes(t.actor))
      return (
        story(o, o.name, o.active ? o.purpose : 'Disbanded') +
        row(visit(scene ?? o, scene ? 'Watch ' + scene.kind : o.site), previous) +
        (task
          ? block('Last project · ' + when(task.tick), task.objective, task.reason) +
            block(
              'Outcome',
              task.result,
              task.alternative ? 'Also considered · ' + task.alternative : '',
            ) +
            link(task.actor, 'Practitioner') +
            link(task.partner, 'Joint research')
          : '') +
        (shortage && o.active ? block('Constraint', shortage) : '') +
        (rival
          ? entry(
              action('orders', rival.id),
              rival.name,
              rival.id === o.parent ? 'Former order' : 'Breakaway order',
            )
          : '') +
        (o.discoveries?.length ? header('Joint techniques') + log(o.discoveries) : '') +
        line('Standing', o.charter ?? 'Independent') +
        line('Symbol', esc(o.symbol)) +
        line('Focus', esc(o.discipline)) +
        line('Materials', o.resources.toFixed(1) + ' fibre') +
        (pool ? line('Shared energy', pool.stored.toFixed(1) + ' / ' + pool.capacity) : '') +
        line('Meetings', o.meetings) +
        bar('Reputation', o.reputation) +
        bar('Secrecy', o.secrecy) +
        link(o.founder, o.founder === o.leader ? 'Founder and leader' : 'Founder') +
        o.members
          .filter((n) => n !== o.founder)
          .map((n) => link(n, n === o.leader ? 'Leader' : 'Member'))
          .join('') +
        header('Order history') +
        log(o.history)
      )
    }
    if (tab === 'faiths') {
      const f = m.faiths.find((v) => v.id === id)
      if (!f)
        return page(
          [...m.faiths].reverse(),
          (v) => item(v.id, v.name, home(v.group) + ' · ' + v.followers + ' followers'),
          'A shared tradition needs repeated observations, testimony and people willing to believe.',
        )
      const accounts = m.accounts.filter((a) => a.group === f.group && f.stories.includes(a.phenomenon))
      const petition = m.requests.find((v) => v.group === f.group && v.status === 'Open')
      return (
        story(f, f.name, f.symbol + ' · ' + f.followers + ' followers') +
        row(
          visit(f, f.site),
          btn(action('prayers', petition?.id), petition ? 'Open petition' : 'Prayers', 'BookOpen'),
        ) +
        line('Gatherings', f.festivals) +
        link(f.leader, 'Leads gatherings') +
        (f.founder !== f.leader ? link(f.founder, 'Founder') : '') +
        link(f.saint, 'Remembered in stories') +
        header('Sacred accounts') +
        f.stories
          .map((story) => {
            const a =
              accounts.find((q) => q.phenomenon === story && q.kind === 'Seen') ??
              accounts.find((q) => q.phenomenon === story)
            return a
              ? entry(action('accounts', a.id), story, name(a.witness) + ' · ' + a.reaction)
              : log([story])
          })
          .join('') +
        header('History') +
        log(f.history) +
        previous
      )
    }
    if (tab === 'prayers') {
      const q = m.requests.find((v) => v.id === id)
      if (!q)
        return page(
          [...m.requests].sort((a, b) => Number(b.status === 'Open') - Number(a.status === 'Open')),
          (v) => item(v.id, v.kind + ' · ' + v.status, home(v.group) + ' · ' + v.reason),
          'No petitions. A faith may ask for help when a community is under strain.',
        )
      return (
        story(q, q.kind + ' · ' + q.status, q.reason) +
        (q.status === 'Open' && realm.magic
          ? row(
              btn('reply:' + q.id + ':1', 'Answer', 'Check', 'primary'),
              btn('reply:' + q.id + ':0', 'Ignore', 'X'),
            ) + '<p>A response is recorded as an intervention.</p>'
          : block('Outcome', q.result)) +
        row(visit(q), previous) +
        (q.status === 'Open' ? btn('society:' + q.group, 'Inspect conditions', 'Building2') : '') +
        link(q.petitioner, 'Petitioner') +
        link(q.target, 'Subject')
      )
    }
    if (tab === 'accounts') {
      const a = m.accounts.find((v) => v.id === id)
      if (!a)
        return page(
          m.accounts,
          (v) => item(v.id, v.phenomenon, name(v.witness) + ' · ' + v.kind + ' · ' + v.reaction),
          'Only nearby witnesses or those who hear a report can describe an encounter.',
        )
      const prev = m.accounts.find((v) => v.id === a.parent)
      const others = m.accounts.filter(
        (v) => v.occasion === a.occasion && v.id !== a.id && v.id !== a.parent,
      )
      return (
        story(a, a.phenomenon, a.kind + ' · ' + a.reaction) +
        row(visit(a, 'Location'), previous) +
        (a.interpretation
          ? block(
              'Personal interpretation',
              a.interpretation,
              a.kind === 'Dream' ? 'Only the dreamer experienced this directly.' : '',
            )
          : '') +
        bar('Belief', a.belief) +
        bar('Fear', a.fear, true) +
        link(a.witness, 'Witness or listener') +
        link(a.source, 'Subject') +
        (a.source !== 0 &&
        m.studies.some((t) => t.person === a.source) &&
        (realm.reveal || !person(a.source)?.gift?.hidden)
          ? entry(action('studies', a.source), name(a.source), 'Review study')
          : '') +
        (prev
          ? item(prev.id, prev.phenomenon, 'Heard from ' + name(prev.witness))
          : a.parent
            ? '<p>Earlier report no longer retained.</p>'
            : '') +
        (others.length
          ? header('Same occurrence') +
            others
              .slice(0, 5)
              .map((v) =>
                item(v.id, name(v.witness), v.kind + ' · ' + v.reaction + ' · ' + pct(v.belief)),
              )
              .join('')
          : '')
      )
    }
    if (tab === 'relics') {
      const known = m.relics.filter((v) => v.status !== 'Hidden' || realm.reveal)
      const q = known.find((v) => v.id === id)
      if (!q)
        return page(
          known,
          (v) => item(v.id, v.name, v.status + ' · ' + home(v.group)),
          'No visible artefacts. An order can craft one using materials, energy and expertise.',
        )
      return (
        story(q, q.name, q.status + ' · ' + q.ability) +
        row(visit(q, q.status === 'Destroyed' ? 'Last site' : 'Locate'), previous) +
        line('Charges left', q.charges) +
        line('Object', q.id) +
        link(q.creator, 'First keeper') +
        (q.owner !== q.creator ? link(q.owner, 'Current keeper') : '') +
        header('Custody and use') +
        log(q.history)
      )
    }
    if (tab === 'monuments') {
      const b = m.monuments.find((v) => v.id === id)
      if (!b)
        return page(
          [...m.monuments].reverse(),
          (v) =>
            item(
              v.id,
              v.name,
              home(v.group) + ' · ' + (v.finished ? 'Unveiled' : pct(v.work) + ' built'),
            ),
          'Statues need a recognised figure, a temple, suitable land, builders and materials.',
        )
      return (
        story(b, b.name, b.purpose) +
        row(visit(b, 'Visit statue'), previous) +
        bar('Construction', b.work) +
        line('Builders', b.builders) +
        line('Materials', b.invested) +
        (b.finished === undefined ? '' : line('Unveiled', when(b.finished))) +
        link(b.subject, 'Subject · ' + b.subjectName)
      )
    }
    return gone
  }
  return top + render()
}
