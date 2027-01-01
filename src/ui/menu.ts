import { hex, creation, feed, inspectSociety, journal, overview, settlement } from './civil'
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
        title = 'Worlds'
        body =
          line('Seed', s.seed) +
          line('Status', s.interventions ? s.interventions + ' interventions' : 'Untouched World') +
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
      case 'society':
      case 'settlement':
      case 'chronicle': {
        const g = s.civic.societies.find((v) => v.id === view.subject)
        if (!g) break
        title = g.name
        body =
          menu === 'chronicle'
            ? journal(s, g) + feed(s, 'all', 0, g.id)
            : menu === 'settlement'
              ? settlement(g)
              : inspectSociety(s, g)
        break
      }
      case 'Observe':
        title = 'Observe'
        body =
          overview(s, l.space ? -1 : view.map.zone(l.center.x, l.center.z)) +
          btn('director', l.director ? 'End Director Mode' : 'Director Mode', 'Video') +
          btn('orbit', l.orbit ? 'End orbit' : 'Cinematic orbit', 'Orbit') +
          header('Ecosystem · wildlife') +
          (['Ridgehorn', 'Duskfang'] as const)
            .map((kind) => {
              const group = s.animals.filter((a) => a.kind === kind)
              return group.length
                ? btn(
                    'inspect:' + group[0].id,
                    kind + ' · ' + group.length,
                    kind === 'Ridgehorn' ? 'Rabbit' : 'PawPrint',
                  )
                : line(kind, 'Extinct')
            })
            .join('') +
          btn('herd', 'Follow herd', 'Users') +
          s.animals
            .filter((a) => a.tracked)
            .map((a) => btn('inspect:' + a.id, a.kind + ' #' + a.id, 'MapPin'))
            .join('') +
          '<p>Tap an animal or the land to inspect. Double tap to focus. Drag to pan, pinch to zoom and twist or slide two fingers to orbit or tilt.</p>'
        break
      case 'Layers':
        body =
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
          journal(s) +
          btn('intelligence', 'Global timeline', 'Activity') +
          header('Wildlife') +
          history(s)
        break
      case 'Intervene':
        title = 'Powers'
        body =
          btn('fork', 'Branch this timeline', 'Save') +
          header('Patron · choose a community') +
          '<div class="clans">' +
          s.civic.societies
            .filter((g) => g.adults + g.children > 0)
            .map((g) => btn('favour:' + g.id, g.name))
            .join('') +
          '</div>' +
          btn('power:detail', 'Citizen detail · ' + s.age.detail + ' roles', 'Users') +
          header('Environment') +
          line('World', s.interventions ? 'Altered' : 'Untouched World') +
          btn('change:Rainfall', 'Trigger rainfall', 'CloudRain') +
          btn('change:Dry period', 'Start dry period', 'Sun') +
          line('Global thermal offset', (s.age.climateBias ?? 0).toFixed(2)) +
          '<div class="row">' +
          btn('change:Cooling', 'Cool') +
          btn('change:Warming', 'Warm') +
          '</div>' +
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
          header('Time control') +
          speedRow(speed) +
          btn('reset', 'Reset world', 'RotateCcw', 'warn')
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
          ['All', 'Oceans', 'People', 'Wildlife', 'Conflict', 'Space']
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
