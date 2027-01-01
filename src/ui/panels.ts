import { type Animal, seconds, species, stamp, type State, traits } from '../sim/model'
import type { Report } from '../benchmark'
import { type Settings, tiers } from '../view/quality'
import { bar, btn, escapeHTML, line, tool } from './html'
export const head = (name: string) =>
  `<header>${tool('previous', 'Back', 'ArrowLeft')}<h2>${name}</h2>${tool('close', 'Close', 'X')}</header>`
export const header = (name: string) => '<h3>' + name + '</h3>'
export const number = (n: number) => n.toFixed(2)
export function inspect(s: State, a: Animal, following: boolean, lineage = false) {
  const grave = s.dead.find((d) => d.animal.id === a.id)
  const family = [...s.animals, ...s.dead.map((d) => d.animal)].filter((b) => b.parents.includes(a.id))
  const ids = (numbers: number[]) => numbers.map((id) => btn('inspect:' + id, '#' + id)).join(' ')
  const objective = {
    Explore: 'Find resources and companions',
    Graze: 'Replenish food',
    Drink: 'Rehydrate',
    'Seek food': 'Reach a grazing patch',
    'Seek water': 'Reach a freshwater bank',
    Rest: 'Restore stamina',
    Feed: 'Recover after a kill',
    Recover: 'Regain stamina',
    Pursue: 'Catch prey',
    Stalk: 'Approach prey quietly',
    Herd: 'Stay with the group',
    Court: 'Reach a mate',
    Flee: 'Escape a predator',
  }[a.action]
  const intro = `<div class="sub">${a.female ? 'Female' : 'Male'} · ${number(a.age)} days · Gen ${a.generation}</div>`
  if (lineage)
    return (
      intro +
      header('Parents') +
      (ids(a.parents) || 'Founder') +
      header('Offspring · ' + a.children) +
      (ids(family.map((a) => a.id)) || 'No recorded descendants') +
      btn('back', 'Individual', 'ArrowLeft')
    )
  return (
    intro +
    (grave
      ? line('Died', stamp(grave.time)) + '<p>' + escapeHTML(grave.cause) + '</p>'
      : '<div class="row">' +
        btn('follow', following ? 'Release' : 'Follow', 'ScanEye', following ? 'on' : '') +
        btn('focus', 'Focus', 'Focus') +
        btn('track', a.tracked ? 'Tracked' : 'Track', 'MapPin', a.tracked ? 'on' : '') +
        '</div>') +
    line('Behaviour', grave ? 'Deceased' : a.action) +
    line('Objective', grave ? '—' : objective + (a.other ? ' #' + a.other : '')) +
    line(
      'Pressure',
      a.fear > 0.2
        ? 'Threat detected'
        : a.thirst > 0.6
          ? 'Dehydration'
          : a.hunger > 0.6
            ? 'Hungry'
            : s.rain < 0.16
              ? 'Dry season'
              : 'Low',
    ) +
    (a.forage && !grave && s.tick - a.forage.seen < 1800
      ? line(
          'Forage memory',
          a.forage.source === a.id ? 'Grazed here' : 'Observed Ridgehorn #' + a.forage.source,
        )
      : '') +
    bar('Health', a.health) +
    bar('Energy', a.energy) +
    bar('Hunger', a.hunger, true) +
    bar('Thirst', a.thirst, true) +
    btn('lineage', 'View lineage · ' + a.children + ' offspring', 'Waypoints') +
    header('Genome') +
    traits.map((k) => line(k, number(a.genes[k]))).join('')
  )
}
export function history(s: State) {
  const counts = species.map((k) => s.animals.filter((a) => a.kind === k).length)
  const samples = [...s.samples, { time: seconds(s), counts }],
    max = Math.max(1, ...samples.flatMap((p) => p.counts))
  const plot = species
    .map(
      (_, i) =>
        `<polyline stroke="${i ? '#ffbe55' : '#83f5cc'}" points="${samples.map((p, j) => [(j * 280) / (samples.length - 1), 95 - (90 * p.counts[i]) / max].join(',')).join(' ')}"/>`,
    )
    .join('')
  const last = s.samples.at(-1)!,
    first = s.samples[0]
  return (
    line('Wildlife population', s.animals.length) +
    `<svg class="plot" viewBox="0 0 280 100">${plot}</svg><div class="line dates">${stamp(first.time)}<span>${stamp(seconds(s))}</span></div>` +
    line('<i>●</i> Ridgehorn', counts[0]) +
    line('<em>●</em> Duskfang', counts[1]) +
    line('Births / deaths', s.births + ' / ' + s.deaths) +
    line('Highest generation', s.generation) +
    line('Introduced', s.introduced) +
    btn('intelligence', 'Event timeline', 'Activity') +
    header('Trait means · first to latest sample') +
    species
      .map(
        (k, i) =>
          '<details><summary>' +
          k +
          '</summary>' +
          traits
            .map(
              (key, j) =>
                line(key, number(first.traits[i][j].mean) + ' → ' + number(last.traits[i][j].mean)) +
                '<small>Distribution &nbsp; ' +
                last.traits[i][j].bins.join(' · ') +
                '</small>',
            )
            .join('') +
          '</details>',
      )
      .join('') +
    header('Recent deaths') +
    s.dead
      .slice(0, 8)
      .map((d) =>
        btn('inspect:' + d.animal.id, d.animal.kind + ' #' + d.animal.id + ' · ' + escapeHTML(d.cause)),
      )
      .join('')
  )
}
export function settings(q: Settings) {
  function select(k: keyof Settings, title: string, opts: (number | string)[]) {
    return `<label>${title}<select data-setting="${k}">${opts.map((x) => '<option ' + (x === q[k] ? 'selected' : '') + '>' + x + '</option>').join('')}</select></label>`
  }
  function toggle(k: keyof Settings, title: string) {
    return `<label>${title}<input type="checkbox" data-setting="${k}" ${q[k] ? 'checked' : ''}></label>`
  }
  function slider(k: keyof Settings, title: string, min: number, max: number, step = 0.05) {
    return `<label>${title}<input data-setting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${q[k]}"></label>`
  }
  return (
    btn('benchmark', 'Benchmark', 'Gauge') +
    '<details class="treaty"><summary>Live events</summary>' +
    select('alerts', 'Alerts', ['Major', 'All', 'Tracked', 'Off']) +
    select('autoWatch', 'Auto follow at 1×', [
      'Off',
      'Conflict',
      'Launch',
      'Exploration',
      'Construction',
      'Freight',
      'Family','Magic',
      'Tracked',
    ]) +
    '</details><details class="treaty" open><summary>Rendering · WebGL 2</summary>' +
    select('mode', 'Quality', ['Auto', ...tiers, 'Custom']) +
    select('target', 'Target FPS', [30, 45, 60]) +
    slider('resolution', 'Resolution scale', 0.5, 1.5) +
    toggle('shadows', 'Sun shadows') +
    select('shadowSize', 'Shadow resolution', [512, 1024, 2048]) +
    slider('vegetation', 'Tree density', 0.25, 1) +
    slider('grass', 'Grass density', 0, 1) +
    toggle('water', 'Detailed water & sky') +
    slider('range', 'Detail distance', 0.55, 1.5) +
    slider('detail', 'Animal detail', 6, 60, 1) +
    toggle('aa', 'Anti-aliasing on next launch') +
    '</details><details class="treaty"><summary>While away</summary>' +
    select('awayMode', 'Progress', ['Selected speed', 'Separate speed', 'Pause']) +
    select('awaySpeed', 'Separate rate', [1, 5, 20, 80]) +
    select('awayLimit', 'Limit in years', [1, 10, 100, 1000]) +
    toggle('askAway', 'Confirm over 1 year') +
    '</details><details class="treaty"><summary>Controls & diagnostics</summary>' +
    slider('sensitivity', 'Sensitivity', 0.4, 2) +
    slider('scale', 'Interface scale', 0.8, 1.2) +
    toggle('reduced', 'Reduce camera motion') +
    toggle('diagnostics', 'Live diagnostics') +
    (document.fullscreenEnabled ? btn('full', 'Toggle fullscreen', 'Maximize') : '') +
    '</details>' +
    btn('defaults', 'Restore defaults', 'RotateCcw')
  )
}
export function results(r: Report) {
  const n = number
  return (
    header((r.stopped ? 'Stopped · ' : 'Completed · ') + n(r.duration) + ' seconds') +
    line('Renderer', r.backend) +
    line(r.preset, r.resolution) +
    line('Average FPS', n(r.averageFPS)) +
    line('1% low FPS', n(r.low1FPS)) +
    line('Median frame', n(r.median) + ' ms') +
    line('P95 / P99', n(r.p95) + ' / ' + n(r.p99) + ' ms') +
    line('Worst frame', n(r.worst) + ' ms') +
    line('Early / late FPS', n(r.earlyFPS) + ' / ' + n(r.lateFPS)) +
    '<div class="row">' +
    btn('exportReport', 'Export JSON', 'Download') +
    btn('copy', 'Copy results', 'Clipboard') +
    '</div>' +
    line('Visible / alive', r.visible + ' / ' + r.animals) +
    line('Societies / settlements', r.societies + ' / ' + r.settlements) +
    line('Visible people / buildings', r.visibleInhabitants + ' / ' + r.buildings) +
    line('Civic work per tick', r.civicMsPerTick.toFixed(3) + ' ms') +
    line('Snapshot sample', number(r.snapshotBytes / 1024) + ' KiB') +
    line('Days per second', r.daysPerSecond.toFixed(3)) +
    line('Draw calls', r.drawCalls) +
    line('Triangles', r.triangles) +
    line('Simulation tick', n(r.tickMs) + ' ms') +
    line('Ticks per second', n(r.ticksPerSecond)) +
    line('Acceleration', n(r.effectiveSpeed) + '×') +
    line('Context losses', r.contextLosses) +
    line('Exceptions', r.exceptions.length) +
    (r.heapBytes ? line('JS heap', n(r.heapBytes / 1048576) + ' MiB') : '')
  )
}
