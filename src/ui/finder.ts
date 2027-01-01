import type { State } from '../sim/model'
import { lookup } from '../sim/age'
import { complete, dateAt, population } from '../sim/society'
import { names } from '../world/planet'
import { scenes } from '../presentation/activity'
import { btn, icon } from './html'
import { head, header } from './panels'
import { entry, lead } from './inspector'

const categories = ['All', 'People', 'Places', 'Sites', 'Life', 'Ideas', 'Journeys', 'Events']
const storageKey = (s: State) => 'genesis-recent-' + s.seed
function recent(s: State): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey(s)) ?? '[]')
    if (Array.isArray(list)) return list.filter((k) => typeof k === 'string').slice(0, 8)
  } catch {}
  return []
}
export function visited(s: State, cmd: string) {
  if (!/^(person|society|region|line|plot|science|event|inspect|outpost):/.test(cmd)) return
  try {
    localStorage.setItem(
      storageKey(s),
      JSON.stringify([cmd, ...recent(s).filter((k) => k !== cmd)].slice(0, 8)),
    )
  } catch {}
}
export const finderShell = () =>
  head('Find in this world') +
  '<label class="query">' +
  icon('Search') +
  '<input type="search" id="query" maxlength="64" autocapitalize="off" autocomplete="off" placeholder="Search people, places, ideas…" aria-label="Search world"></label><div id="hits"></div>'

export function indexWorld(s: State) {
  const rows: { key: string; title: string; sub: string; kind: number }[] = []
  const add = (kind: number, key: string, title: string, sub: string) => {
    rows.push({ key, title, sub, kind })
  }
  for (const g of s.civic.societies) {
    const p = s.age.polities[g.id]
    if (!p) continue
    add(2, 'society:' + g.id, g.name, p.government + ' · ' + population(g) + ' people')
    for (const c of p.people)
      add(1, 'person:' + c.id, c.name, g.name + ' · ' + c.job + ' · ' + (c.mind?.activity || c.goal))
    p.colony.forEach((o, i) => {
      add(2, 'outpost:' + g.id + ':' + i, o.name, g.name + ' · outpost')
    })
    g.plots.forEach((b, i) => {
      add(
        3,
        'plot:' + g.id + ':' + i,
        b.kind + ' · ' + g.name,
        (complete(b) ? 'Built' : 'Construction') + ' · Site ' + (i + 1),
      )
    })
    for (const d of p.experiment?.designs ?? [])
      add(5, 'prototypes:' + g.id, d.name, g.name + ' · ' + d.purpose)
    for (const k of new Set([...g.crafts, ...p.adopted, ...p.concepts]))
      add(
        5,
        'science:' + g.id,
        k,
        g.name +
          ' · ' +
          (p.adopted.includes(k) || g.crafts.includes(k as (typeof g.crafts)[number])
            ? 'Adopted'
            : 'Concept'),
      )
  }
  for(const p of Object.values(s.age.polities)){
    for(const c of [...p.people,...p.kin?.children??[]])if(c.life)add(1,'family:'+c.id+':tree',c.name+' '+c.life.family,'Kinship · '+c.life.generation+' generation')
    for(const grave of p.kin?.graves??[])add(3,'family:'+grave.id+':grave',grave.name,grave.stage+' · memorial')
  }
  const myth=s.age.realm.myth
  for(const tab of ['faiths','relics','monuments','orders','schools'] as const)for(const x of myth[tab]){
    if (!s.age.realm.reveal && (('secrecy' in x && x.secrecy > 0.67) || ('status' in x && x.status === 'Hidden'))) continue
    const target = 'teacher' in x ? 'studies:' + x.teacher : tab + ':' + x.id
    add(3,'myth:' + target,x.name,tab)
  }
  for (const c of s.age.past)
    add(1, 'person:' + c.id, c.name, (lookup(s, c.home)?.name ?? 'Former community') + ' · Archive')
  s.civic.climates.forEach((c, i) => {
    add(2, 'region:' + i, s.config.planet ? names[i] : 'Aurelia', c.condition)
  })
  for (const a of scenes(s)) add(6, 'trail:' + a.key, a.title, a.kind + ' · ' + a.detail)
  for (const a of s.age.lines)
    add(4, 'line:' + a.id, a.name, a.count ? a.count + ' in population' : 'Extinct')
  for (const a of s.animals) add(4, 'inspect:' + a.id, a.kind + ' #' + a.id, a.action)
  for (const e of s.events) add(7, 'event:' + e.id, e.text, dateAt(e.time) + ' · ' + e.category)
  return rows
}

export function results(s: State, query: string, kind: number) {
  const index = indexWorld(s)
  const chips =
    '<div class="filters">' +
    categories.map((v, i) => btn('choose:' + i, v, undefined, kind === i ? 'on' : '')).join('') +
    '</div>'
  const needle = query.trim().toLowerCase().split(/\s+/)
  const show = (r: (typeof index)[number]) => entry(r.key, r.title, r.sub)
  if (!kind && !query) {
    const items = recent(s)
      .map((k) => index.find((r) => r.key === k))
      .flatMap((r) => (r ? [show(r)] : []))
    return (
      chips +
      '<div class="row">' +
      btn('tracked', 'Favourites', 'Star') +
      btn('tree', 'Lineages', 'Dna') +
      '</div>' +
      lead(s) +
      (items.length
        ? header('Recently viewed') + items.join('')
        : header('Civilisations') +
          index
            .filter((r) => r.key.startsWith('society:'))
            .map(show)
            .join(''))
    )
  }
  const rows = index.filter(
    (r) =>
      (!kind || r.kind === kind) &&
      needle.every((w) => (r.title + ' ' + r.sub).toLowerCase().includes(w)),
  )
  return (
    chips +
    header(rows.length > 40 ? 'First 40 of ' + rows.length : rows.length + ' results') +
    rows.slice(0, 40).map(show).join('')
  )
}
