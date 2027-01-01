import { finderShell } from './finder'
import { inspector } from './inspector'
import { reconstruction } from '../presentation/replay'
import { desk } from './desk'
import { hex, creation, feed, journal, overview } from './civil'
import type { Slot } from '../storage'
import type { View } from '../view/scene'
import type { Settings } from '../view/quality'
import type { Report } from '../benchmark'
import type { Snapshot } from '../sim/worker'
import { stamp, seconds } from '../sim/model'
import { cell } from '../sim/grid'
import type { Point } from '../world/math'

import { layers } from '../view/ground'
import { btn, line, speedRow, tool, escapeHTML } from './html'
import { header, head, history, inspect, results, settings } from './panels'

import { ageMenu } from './age'
interface Context {
  view: View
  q: Settings
  point: Point
  speed: number
  slots: Slot[]
  snap: Snapshot
  report?: Report
  selected: number
  filter: string
  last: number
}
export function menuContents(
  menu: string,
  { view, q, point, speed, slots, snap, report, selected, filter, last }: Context,
) {
  const s = snap.state,
    l = view.lens
  if (menu === 'find') return finderShell()
  const sheet = inspector(menu, s, view.subject, view.item) ?? desk(menu, s, view)
  if (sheet !== undefined) return sheet
  let title = menu,
    body = ''
  const a =
    s.animals.find((v) => v.id === selected) ?? s.dead.find((d) => d.animal.id === selected)?.animal
  const titles: Record<string, string> = {
    relations: 'Diplomacy',
    cabinet: 'Clan & council',
    science: 'Industry & ideas',
    favour: 'Patron',
    person: 'Life story',
    leapMenu: 'Time',
    line: 'Lineage',
    tree: 'Evolution',
    cosmos: 'Space observation',
    records: 'World records',
  }
  if (Object.hasOwn(titles, menu)) {
    title = titles[menu]
    body = ageMenu(s, menu, view.subject, view.item)
  } else
    switch (menu) {
      case 'world':
        title = 'Worlds · V'
        body =
          line('Seed', s.seed) +
          line('Status', s.interventions ? s.interventions + (s.interventions === 1 ? ' intervention' : ' interventions') : 'Untouched World') +
          btn('journal','Discovery journal','BookOpen') + btn('lab','Experiment Lab','FlaskConical') +btn('experiments', 'Compare timelines', 'GitBranch') +
          btn('save', 'Save World', 'Save', 'primary') +
          btn('load', 'Load World', 'FolderOpen') +
          btn('export', 'Export save', 'Download') +
          btn('create', 'Create World', 'Plus') +
          btn('home', 'Main menu', 'ArrowLeft')
        break
      case 'load':
        title = 'Load World'
        body =
          (slots.length
            ? slots
                .map(
                  (slot, i) =>
                    '<div class="row">' +
                    btn(
                      'slot:' + i,
                      escapeHTML(slot.key) +
                        ' · ' +
                        (slot.state.config?.planet ? 'Selene' : 'Aurelia') +
                        ' · ' +
                        slot.state.seed +
                        '<br>' +
                        stamp(seconds(slot.state)),
                      'Globe2',
                    ) +
                    tool('original:' + i, 'Export this version', 'Download') +
                    tool('delete:' + i, 'Delete save', 'Trash2') +
                    '</div>',
                )
                .join('')
            : '<p>No saved worlds on this browser yet.</p>') +
          btn('import', 'Import save', 'Upload') +
          '<p>Browser storage can be cleared. Export important worlds to keep a portable copy.</p>'
        break
      case 'create':
        title = 'Create World'
        body = creation()
        break
      case 'regions':
        title = 'Regions'
        body = overview(s, l.space ? -1 : view.map.zone(l.center.x, l.center.z))
        break
      case 'Layers':
        title = 'Atlas'
        body =
          '<div class="tiles">' +
          layers
            .map((name, i) =>
              btn(
                'layer:' + i,
                name,
                i === view.layer ? 'Check' : 'Layers',
                view.layer === i ? 'on' : '',
              ),
            )
            .join('') +
          '</div>' +
          (view.layer === 12
            ? '<p>Amber marks contested ground</p>' +
              s.civic.societies
                .map((g) => '<span style="color:' + hex(g) + '"> ● ' + g.name + ' </span>')
                .join('')
            : view.layer
              ? '<p>Low to high</p><div style="height:7px;background:linear-gradient(90deg,#162951,#1bd8b7,#ffb836)"></div>'
              : '') +
          (view.layer === 18
            ? '<p>Surveys by ' +
              (s.civic.societies.find((g) => g.id === view.subject) ?? s.civic.societies[0])?.name +
              '</p>'
            : view.layer === 17
              ? '<p>Active routes and previous battle sites</p>'
              : '')
        break
      case 'History':
        body =
          '<div class="row">' +
          btn('leapMenu', 'Jump', 'Clock3') +
          btn('records', 'Records', 'History') +
          '</div>' +
          btn('archive', 'Recorded conflicts', 'Video') +
          journal(s) +
          btn('intelligence', 'Global timeline', 'Activity') +
          header('Wildlife') +
          history(s)
        break
      case 'archive':
        title = 'Battle archive'
        body =
          '<p>Approximate formations on present terrain. Older records retain summaries only.</p>' +
          s.age.conflicts
            .slice(0, 24)
            .map((c, i) => {
              const clip = reconstruction(s, i, 0)
              const names = [c.a, c.b]
                .map((n) => s.civic.societies.find((g) => g.id === n)?.name ?? '#' + n)
                .join(' × ')
              return (
                '<div class="treaty">' +
                line(names, 'Y' + (1 + Math.floor(c.start / 21600))) +
                line('Losses', c.losses) +
                (clip
                  ? btn('replay:' + i, 'Replay route', 'Play')
                  : btn('battle:' + i, 'Location', 'MapPin')) +
                '</div>'
              )
            })
            .join('')
        break
      case 'Intervene':
        title = 'Powers'
        body =
          '<div class="row">'+btn('creator','Personal gifts','Sparkles')+btn('laws','World laws','Orbit')+'</div><div class="tiles">' +
          btn('change:Rainfall', 'Rainfall', 'CloudRain') +
          btn('change:Dry period', 'Dry season', 'Sun') +
          btn('change:Cooling', 'Cool', 'Wind') +
          btn('change:Warming', 'Warm', 'Sun') +
          '</div>' +
          line('Global thermal offset', (s.age.climateBias ?? 0).toFixed(2)) +
          '<details class="treaty"><summary>Societies & knowledge</summary>' +
          header('Patron · choose a community') +
          '<div class="clans">' +
          s.civic.societies
            .filter((g) => g.adults + g.children > 0)
            .map((g) => btn('favour:' + g.id, g.name))
            .join('') +
          '</div>' +
          btn('power:detail', 'Citizen detail · ' + s.age.detail + ' roles', 'Users') +
          '</details><details class="treaty"><summary>Resources & wildlife</summary>' +
          header('Reef reserves') +
          s.age.lines
            .filter((l) => l.family === 4 && !l.parent)
            .map((l) =>
              btn(
                'line:' + l.id,
                'Veilskate · ' +
                  (l.protected ? 'protected' : 'open') +
                  ' · ' +
                  Math.round((l.reef ?? 0) * 100) +
                  '% cover',
                'Droplets',
              ),
            )
            .join('') +
          header('Brush at camera centre') +
          '<div class="row">' +
          [9, 22, 48]
            .map((r) => btn('brush:' + r, r + ' m', undefined, r === view.radius ? 'on' : ''))
            .join('') +
          '</div>' +
          btn('change:Restore vegetation', 'Restore vegetation here', 'TreePine') +
          btn('change:Strip forage', 'Remove local forage', 'Minus') +
          header('Introduce near camera centre') +
          btn('change:Ridgehorn', '4 Ridgehorn', 'Plus') +
          btn('change:Duskfang', '4 Duskfang', 'Plus') +
          '</details><details class="treaty"><summary>Time & experiments</summary>' +
          btn('experiments', 'Timeline lab', 'GitBranch') +
          btn('leapMenu', 'Jump through time', 'Clock3') +
          speedRow(speed) +
          btn('reset', 'Reset world', 'RotateCcw', 'warn') +
          '</details>'
        break
      case 'site': {
        const { x, z } = point,
          h = view.map.height(x, z),
          fresh = view.map.fresh(x, z)
        title = view.map.biome(x, z)
        const k =
          Math.floor((x + view.map.half) / cell) +
          (Math.floor((z + view.map.half) / cell) * view.map.half * 2) / cell
        body =
          (h < 0 && !fresh
            ? btn('dive', 'Dive', 'Droplets') + btn('live', 'Maritime traffic', 'Radio')
            : btn('layer:12', 'Ownership', 'Layers')) +
          line('East / south', Math.round(x) + ' / ' + Math.round(z) + ' m') +
          line('Elevation', h.toFixed(1) + ' m') +
          line('Soil fertility', Math.round(view.map.fertility(x, z) * 100) + '%') +
          line('Climate', s.civic.climates[view.map.zone(x, z)].condition) +
          line('Soil moisture', Math.round(view.map.wet(x, z) * 100) + '%') +
          line('Forage', (s.food[k] ?? 0).toFixed(2)) +
          line('Water', fresh ? 'Fresh' : h < view.map.water(x, z) ? 'Salt' : 'Land') +
          btn('Intervene', 'Powers here', 'Sparkles') +
          btn('siteFocus', 'Focus here', 'Focus') +
          btn('restore', 'Restore local vegetation', 'TreePine')
        break
      }
      case 'animal':
      case 'lineage':
        title = a ? a.kind + ' #' + a.id : 'Individual'
        body = a ? inspect(s, a, l.follow === a.id, menu === 'lineage') : 'Record no longer available'
        break
      case 'camera':
        title = 'Camera'
        body =
          '<div class="row">' +
          btn('in', 'Zoom in', 'Plus') +
          btn('out', 'Zoom out', 'Minus') +
          '</div>' +
          btn('overview', 'Reset camera', 'Globe2') +
          btn('orbit', l.orbit ? 'Stop orbit' : 'Cinematic orbit', 'Orbit') +
          btn('hide', 'Hide interface', 'EyeOff') +
          btn('dive', 'Dive to a school', 'Droplets') +
          header('Documentary subjects') +
          '<div class="clans">' +
          [
            'All',
            'Oceans',
            'People',
            'Wildlife',
            'Conflict',
            'Space',
            'Freight',
      'Family','Magic',
            'Construction',
            'Tracked',
          ]
            .map((v) => btn('interest:' + v, v, undefined, l.interest === v ? 'on' : ''))
            .join('') +
          '</div>' +
          '<p>Drag to pan. Right drag to rotate and tilt. Use WASD to move, Q/E to rotate, Space to pause and H to hide the interface.</p>'
        break
      case 'speed':
        title = 'Simulation speed'
        body =
          btn('leapMenu', 'Jump through time', 'Clock3', 'primary') +
          speedRow(speed) +
          btn('speed:240', '240× · Demographic steps') +
          '<p>12 days per year. At 1× a day lasts three minutes. Seasonal 20× · Historical 50× · Detailed limit 80×. 240× uses sampled wildlife and aggregate production. Effective speed ' +
          (snap.tps / 10).toFixed(1) +
          '×.</p>'
        break
      case 'intelligence':
        title = 'World Intelligence'

        body = feed(s, filter, last)
        break
      case 'settings':
        title = 'Settings'
        body = settings(q)
        break
      case 'benchmark':
        title = 'Benchmark'
        body =
          '<p>Run a repeatable camera route on a separate copy of Living Planet. Keep this tab in the foreground. Your world is paused during the run.</p>' +
          btn('run:72', 'Quick · 72 seconds', 'Gauge', 'primary') +
          btn('run:1800', 'Stability · 30 minutes', 'Clock3') +
          (report ? btn('results', 'Last results', 'Activity') : '')
        break
      case 'results':
        title = 'Benchmark results'
        body = results(report!)
        break
    }
  return head(title) + body
}
