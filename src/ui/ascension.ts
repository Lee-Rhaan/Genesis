import { observationTypes } from '../sim/goals'
import type { State } from '../sim/model'
import { type Person, lookup } from '../sim/age'
import { abilities } from '../sim/ascension'
import { actor } from '../sim/miracles'
import { stories, type Scenario } from '../sim/scenario'
import { objects } from '../sim/traditions'
import { btn, icon, tool, escapeHTML as esc } from './html'
import { block, entry } from './inspector'
import { header, head } from './panels'
import { checkBox, options, field, tabs } from './atelier'
import { dateAt } from '../sim/society'

export function powers(c: Person) {
  const f = c.gift
  return (
    '<div class="powers">' +
    (f?.powers ?? [])
      .map((a) => btn('cast:' + c.id + ':' + abilities.indexOf(a), a, 'Sparkles', 'charged'))
      .join('') +
    '</div>'
  )
}
const hue = (n: number) => Math.round((n * 137.5 + 254) % 360)
function personCard(c: Person) {
  const f = c.gift
  return (
    '<button class="individual" data-do="person:' +
    c.id +
    '" style="--h:' +
    hue(c.id) +
    '"><i>' +
    icon(f?.powers.length ? 'Sparkles' : 'Users') +
    '</i><span><b>' +
    esc(c.name) +
    '</b><small>' +
    esc(c.life?.family ?? '') +
    '  ·  ' +
    Math.floor(c.life?.age ?? 0) +
    '</small></span><em>' +
    esc(f?.powers[0] ?? c.job) +
    '</em></button>'
  )
}
export function lifePanel(s: State, id: number) {
  const groups = s.civic.societies.filter((g) => s.age.polities[g.id]?.people.length)
  const g = groups.find((g) => g.id === id) ?? groups[0]
  const p = s.age.polities[g?.id]
  return (
    head('Living people') +
    (!g
      ? '<p>No named inhabitants in this world.</p>' + btn('lab', 'Experiment Lab', 'FlaskConical')
      : '<div class="row">' +
        btn('kin', 'Memorials', 'BookOpen') +
        btn('myth:accounts:0', 'Witnesses', 'ScanEye') +
        '</div>' +
        '<div class="strips">' +
        groups.map((x) => btn('life:' + x.id, x.name, undefined, g.id === x.id ? 'on' : '')).join('') +
        '</div>' +
        p.people.map(personCard).join('') +
        (p.people.length + (p.kin?.children.length ?? 0) < 12 && p.people.length < g.adults
          ? btn('promote:' + g.id, 'Name another adult', 'Plus')
          : '') +
        header('Other lives') +
        btn('tree', 'Evolution tree', 'Dna') +
        btn('tracked', 'Favourites', 'Flag'))
  )
}
export function toolkit(s: State, c: Person | undefined, page: number) {
  const r = s.age.realm
  const headbar = head('Creator toolbox') + tabs(['Gifts', 'Society', 'Divine', 'World'], 'shelf', page)
  const subject = c ? personCard(c) : '<p>No named resident here.</p>'
  const missing = btn('life', 'Choose someone', 'Users')
  if (page === 3)
    return (
      headbar +
      btn('laws', 'World laws', 'Orbit') +
      btn('Intervene', 'Terrain and wildlife', 'Mountain') +
      btn('lab', 'Experiment Lab', 'FlaskConical') +
      btn('experiments', 'Compare timelines', 'GitBranch') +
      btn('leapMenu', 'Travel through time', 'History') +
      btn('journal', 'Discovery journal', 'BookOpen')
    )
  if (page === 1)
    return (
      headbar +
      '<div class="tilegrid">' +
      [
        ['myth:accounts:0', 'Witnesses', 'ScanEye'],
        ['myth:studies:0', 'Magic', 'Sparkles'],
        ['myth:orders:0', 'Orders', 'Users'],
        ['myth:faiths:0', 'Beliefs', 'Sun'],
        ['myth:prayers:0', 'Prayers', 'BookOpen'],
        ['myth:relics:0', 'Artefacts', 'Dna'],
        ['myth:monuments:0', 'Monuments', 'Building2'],
        ['kin', 'Memorials', 'History'],
      ]
        .map(([k, title, x]) => btn(k, title, x as Parameters<typeof icon>[0]))
        .join('') +
      '</div>'
    )
  if (page === 2)
    return (
      headbar +
      subject +
      (!c
        ? missing
        : !r.magic
          ? btn('laws', 'Enable magic in world laws', 'Sparkles')
          : '<div class="row">' +
            btn('sign:' + c.id + ':sky', 'Sky sign', 'Sun') +
            btn('sign:' + c.id + ':dream', 'Send dream', 'Sparkles') +
            '</div>' +
            '<div class="row">' +
            btn('myth:accounts:0', 'Witnesses', 'ScanEye') +
            btn('myth:prayers:0', 'Prayers', 'BookOpen') +
            '</div>' +
            header('Entrust an artefact') +
            '<div class="powers">' +
            objects.map((k, i) => btn('relic:' + c.id + ':' + i, k)).join('') +
            '</div>')
    )
  return (
    headbar +
    (c
      ? '<div class="focusbox">' +
        subject +
        '<div class="row">' +
        btn('edit:' + c.id, 'Edit gifts', 'Dna') +
        btn('possess:' + c.id, 'Possess', 'Focus') +
        btn('clone:' + c.id, 'Copy traits', 'Plus') +
        '</div></div>' +
        powers(c) +
        (c.gift?.last ? '<p>' + esc(c.gift.last) + '</p>' : '') +
        '<div class="row">' +
        btn('life:' + c.home, 'Change subject', 'Users') +
        btn('family:' + c.id + ':tree', 'Family', 'GitBranch') +
        '</div>' +
        btn('death:' + c.id, 'End this life…', 'History', 'warn')
      : missing)
  )
}
export function laws(s: State) {
  const r = s.age.realm
  return (
    head('World laws') +
    checkBox('magic', 'Magic', r.magic) +
    checkBox('undead', 'Undead returns', r.undead) +
    checkBox('spirits', 'Ancestral spirits', r.spirits) +
    checkBox('reveal', 'Reveal private orders', r.reveal) +
    field('abundance', 'Magic supply', r.abundance, 0, 3, 0.1) +
    field('rarity', 'Return chance', r.rarity) +
    field('inheritance', 'Default inheritance', r.inheritance) +
    '<p>Changing world laws marks this timeline as influenced. Gifts can override the default inheritance rate.</p>' +
    btn('applyLaws', 'Apply laws', 'Check', 'primary')
  )
}
function choice(kind: number, target: number, optional: boolean) {
  const names = optional ? ['None', ...observationTypes] : observationTypes
  return (
    options('objective', 'Observe', observationTypes[kind] ?? 'None', names) +
    '<label class="check">Target<input data-parameter="target" min="1" max="10000000" type="number" value="' +
    target +
    '"></label>'
  )
}
export function journal(s: State, home: boolean, resident?: Person) {
  const r = s.age.realm,
    m = r.myth
  const dest = (k: string, title: string, n: number) =>
    home
      ? '<div class="line"><span>' + title + '</span><b>' + n + '</b></div>'
      : entry(k, title, n + ' recorded')
  return (
    head('Discovery journal') +
    block(
      r.experiment || 'World record',
      dateAt(s.tick / 10),
      s.interventions ? s.interventions + (s.interventions === 1 ? ' intervention' : ' interventions') : 'Untouched world',
    ) +
    (home
      ? ''
      : '<details><summary>Set an observation goal</summary>' +
        '<p>Measure progress from now. Resident goals use ' +
        esc(resident?.name ?? 'no selection') +
        '. Goals do not intervene in history.</p>' +
        choice(resident?.gift?.powers.includes('Immortality') ? 0 : 1, 10, false) +
        btn('beginGoal:' + (resident?.id ?? 0), 'Track goal', 'Plus', 'primary') +
        '</details>') +
    (r.goals ?? [])
      .map((q, i) => {
        const state =
          q.ended === undefined
            ? 'Watching'
            : (q.failed ? 'Ended' : 'Reached') + ' · ' + dateAt(q.ended / 10)
        const detail =
          (q.name ? esc(q.name) + ' · ' : '') +
          Number(q.value.toFixed(2)).toLocaleString('en') +
          ' / ' +
          q.target.toLocaleString('en')
        return (
          '<details><summary>' +
          observationTypes[q.kind] +
          ' · ' +
          state +
          '</summary><p>' +
          detail +
          '</p>' +
          (home
            ? ''
            : (q.subject && actor(s, q.subject)
                ? btn('person:' + q.subject, 'Find resident', 'Focus')
                : '') + btn('removeGoal:' + i, 'Stop tracking', 'X')) +
          '</details>'
        )
      })
      .join('') +
    r.discoveries
      .slice(0, 12)
      .map((d) => {
        const c = actor(s, d.subject)
        const name = esc(c?.name ?? 'Resident ' + d.subject)
        return home || !c
          ? block(dateAt(d.tick / 10), d.text, name)
          : entry('person:' + c.id, d.text, name + ' · ' + dateAt(d.tick / 10))
      })
      .join('') +
    dest('myth:orders:0', 'Orders', m.orders.filter((v) => r.reveal || v.secrecy <= 0.67).length) +
    dest('myth:faiths:0', 'Faiths', m.faiths.length) +
    dest('myth:monuments:0', 'Statues', m.monuments.filter((x) => x.finished).length) +
    s.age.milestones
      .slice(-16)
      .reverse()
      .map((x) => block(dateAt(x.tick / 10), x.title, lookup(s, x.group)?.name))
      .join('')
  )
}
export function experiments(d: Scenario, page: number) {
  const body =
    page === 0
      ? '<div class="storygrid">' +
        stories
          .map(
            ([title, , symbol], i) =>
              '<button data-do="presetStory:' +
              i +
              '" class="storycard ' +
              (d.preset === i ? 'chosen' : '') +
              '" style="--h:' +
              hue(i) +
              '"><i>' +
              icon(symbol) +
              '</i><b>' +
              title +
              '</b></button>',
          )
          .join('') +
        '</div>'
      : page === 1
        ? '<label class="check">Seed<input type="number" min="0" max="4294967295" data-parameter="seed" value="' +
          d.seed +
          '"></label>' +
          field('groups', 'Societies', d.groups, 1, 8, 1) +
          field('wildlife', 'Wildlife', d.wildlife, 0, 200, 1) +
          field('islands', 'Islands', d.islands, 0, 8, 1) +
          field('resources', 'Resources', d.resources, 0.5, 1.6, 0.05) +
          field('climate', 'Climate offset', d.climate, -0.25, 0.25, 0.01) +
          field('prologue', 'Head start · years', d.prologue ?? 0, 0, 50, 1) +
          field('water', 'Water', d.water, 0.6, 1.4, 0.05) +
          checkBox('aliens', 'Outer world inhabitants', d.aliens) +
          choice(d.objective ?? -1, d.target ?? 1, true)
        : (d.profile ? btn('forgetProfile', 'Remove profile · ' + d.profile.name, 'X') : '') +
          checkBox('magic', 'Magic', d.magic) +
          checkBox('spirits', 'Ancestral spirits', d.spirits) +
          checkBox('undead', 'Undead returns', d.undead) +
          field('abundance', 'Magical supply', d.abundance, 0, 3, 0.1) +
          field('inheritance', 'Power inheritance', d.inheritance) +
          options('starter', 'Founder gift', d.powers[0] ?? 'None', ['None', ...abilities]) +
          '<p>All gifts and supernatural laws require magic. Changing a preset starts a new design.</p>'
  const [title, explain, symbol] = stories[d.preset]
  return (
    head('Experiment Lab') +
    '<div class="workbench"><div class="sheet"><div class="glyph" style="--h:' +
    hue(d.preset) +
    '">' +
    icon(symbol) +
    '</div><div><small>Scenario ' +
    String(d.preset + 1).padStart(2, '0') +
    '</small><h2>' +
    title +
    '</h2><p>' +
    explain +
    '</p></div>' +
    btn('beginStory', 'Begin experiment', 'Play', 'primary') +
    '<div class="row">' +
    btn('saveStory', 'Export', 'Download') +
    btn('readStory', 'Import', 'Upload') +
    '</div></div><section>' +
    tabs(['Library', 'World', 'Laws'], 'storytab', page) +
    '<div class="scroll">' +
    body +
    '</div></section></div>'
  )
}
export function guiding(c: Person, fly: boolean, running: boolean) {
  return (
    '<div class="helm"><div class="pilotbar">' +
    tool('releaseControl', 'Release control', 'ArrowLeft') +
    '<strong>' +
    esc(c.name) +
    '</strong>' +
    btn('releaseControl', 'Release') +
    '</div><div id="stick"><i></i></div><div class="triggers">' +
    btn('stride', running ? 'Walk' : 'Run', 'ChevronsRight', running ? 'on' : '') +
    btn('talk', 'Greet', 'Users') +
    (c.gift?.powers.includes('Flight')
      ? btn('fly', fly ? 'Land' : 'Fly', 'Wind', fly ? 'on' : '')
      : '') +
    (c.gift?.powers.some((k) => k !== 'Flight') ? btn('castMenu', 'Cast', 'Sparkles', 'charged') : '') +
    '</div></div>'
  )
}
