import { comparison, lab } from './ui/lab'
import { visited, results } from './ui/finder'
import { findPerson } from './ui/inspector'
import { locate } from './sim/miracles'
import { scaleOfPerson } from './sim/ascension'
import { configOf, type Scenario } from './sim/scenario'
import { Studio } from './ui/studio'
import { reconstruction } from './presentation/replay'
import { claim, checkpoint, protect, returnJob, travel, compare } from './passport'
import { journey, type Journey } from './sim/deep'
import { anchor, type Checkpoint, resolution } from './sim/passage'
import { YEAR } from './sim/age'
import { markers } from './ui/markers'
import { scenes as activities, type Scene } from './presentation/activity'
import { tool } from './ui/html'
import { style } from './sim/urban'
import { scaleOf } from './view/fabric'
import { era, worldName, people, living } from './ui/civil'
import { dateAt, importance, population } from './sim/society'
import { dawn, classic, type Config } from './world/planet'
import { Receiver, type Packet } from './sim/updates'
import './ui/style.css'
import './ui/home.css'
import './ui/observation.css'
import './ui/panels.css'
import './ui/responsive.css'
import './ui/planet.css'
import './ui/visible.css'
import './ui/rebirth.css'
import './ui/ascension.css'
import { DEFAULT } from './world/island'
import type { Point } from './world/math'
import { type Change, seconds, type State, stamp } from './sim/model'
import { menuContents } from './ui/menu'
import type { Command, Snapshot } from './sim/worker'
import InlineWorker from './sim/worker?worker&inline'
import { View, renderer } from './view/scene'
import { controls } from './view/camera'
import { Auto, defaults, preset, tiers, type Settings } from './view/quality'

import { btn, escapeHTML, home, hud } from './ui/html'

import { download, type Slot, storage, validate } from './storage'
import { Benchmark, diagnostics, type Report, scenes, summarize } from './benchmark'

const $ = (id: string) => document.getElementById(id)!
const canvas = $('planet') as HTMLCanvasElement,
  overlay = $('hud'),
  panel = $('panel')
const errors: string[] = []
let losses = 0,
  timer = 0
function notify(text: string) {
  $('toast').textContent = text
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    $('toast').textContent = ''
  }, 3200)
}
function fail(e: unknown) {
  errors.push(String(e))
  if (errors.length > 30) errors.shift()
  $('loading').style.display = 'grid'
  $('stage').innerHTML = '<p>' + escapeHTML(e) + '</p>' + btn('retry', 'Restart engine', 'RotateCcw')
}
function progress(name: string) {
  $('stage').textContent = name
}
const repaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
const q: Settings = { ...defaults, reduced: matchMedia('(prefers-reduced-motion:reduce)').matches }
try {
  Object.assign(q, JSON.parse(localStorage.getItem('genesis-settings') || '{}'))
} catch {}
if (q.mode === 'Low') q.mode = 'Performance'
if (q.mode === 'Medium') q.mode = 'Balanced'
const auto = new Auto()
let suspended: Checkpoint | undefined,
  returning: Checkpoint | undefined,
  summary = '',
  writable = false
let memoryWrite = Promise.resolve()
function persist(key: string, state: State, clock?: Checkpoint, commit = false) {
  if (!writable) return Promise.reject(Error('Local storage unavailable. Export your save.'))
  const next = memoryWrite.then(async () => {
    await storage(commit ? 'commit' : 'put', key, state, clock)
  })
  memoryWrite = next.catch(() => {})
  return next
}
// Acknowledge the worker's authoritative state after every queued intervention and tick.
let sequence = 0
const fences = new Map<number, (s: State) => void>()
function freezeWorld() {
  const fence = ++sequence
  return new Promise<State>((resolve, reject) => {
    const timer = setTimeout(() => {
      fences.delete(fence)
      reject(Error('Could not checkpoint the simulation'))
    }, 15000)
    fences.set(fence, (state) => {
      clearTimeout(timer)
      fences.delete(fence)
      resolve(state)
    })
    post({ speed: 0, fence })
  })
}
async function advance(job: Journey, fork = false, pending = false) {
  if (busy || benchmark) return
  if (!writable) {
    notify('A writable backup is required for advancement. Try a secure browser tab.')
    return
  }
  busy = true
  const shot = checkpointView()
  if (job.visual) {
    overlay.replaceChildren()
    panel.hidden = true
    $('ia').hidden = true
    $('names').replaceChildren()
    $('dispatch').replaceChildren()
    $('loading').classList.add('film')
    view.lens.stop()
    view.lens.offsetX = view.lens.offsetY = 0
  }
  $('loading').style.display = 'grid'
  progress('Saving a recovery copy')
  try {
    const original = await freezeWorld()
    job = anchor(original, job, pending)
    let prior: State | undefined = original
    if (pending && original.tick > job.before.tick) {
      const key = job.kind === 'While you were away' ? 'Before catch-up' : 'Before jump'
      const saved = (await storage('list')).find((slot) => slot.key === key)
      prior = undefined
      if (saved && saved.state.tick === job.before.tick && saved.state.seed === original.seed) {
        try {
          prior = validate(saved.state)
        } catch {
          notify('The earlier view could not be restored')
        }
      }
    }
    if (original.tick >= job.target) {
      $('loading').classList.remove('film')
      await persist('Autosave', original, checkpoint(original, q, speed), true)
      await start(original.seed, original)
      return
    }
    await memoryWrite
    const preview = (s: State) => {
      view.lastPaint = -1
      time += 0.34
      view.draw(s, q, 0.34, time, 5, false, 15, true)
    }
    const result = await travel(original, job, q, speed, $('stage'), fork, preview)
    $('loading').classList.remove('film')
    if (!result.cancelled) summary = compare(result.state, job, result.elapsed, original.tick)
    await persist('Autosave', result.state, checkpoint(result.state, q, speed), true)
    await start(result.state.seed, result.state)
    if (!result.cancelled && job.kind !== 'While you were away') {
      view.subject = shot.subject
      Object.assign(view.lens, shot.position)
      view.draw(result.state, q, 0.01, time, 0, false, undefined, true)
      const largest = [...result.state.civic.societies]
        .sort((a, b) => population(b) - population(a))
        .slice(0, 3)
      summary =
        (prior ? btn('compareView', 'Compare this view', 'ScanEye') : '') +
        btn('archive', 'Battle archive', 'History') +
        summary +
        largest
          .map((g) => btn('society:' + g.id, g.name + ' · ' + g.plots.length + ' plots', 'Building2'))
          .join('')
    }
    if (!result.cancelled) {
      beforeJump = prior
      if (prior) summary = btn('difference', 'What changed?', 'GitBranch', 'primary') + summary
      open('passage')
    } else notify('Advancement cancelled')
  } catch (e) {
    busy = false
    $('loading').style.display = 'none'
    post({ speed: document.hidden ? 0 : speed })
    $('loading').classList.remove('film')
    drawHUD()
    notify('Advancement stopped. ' + String(e))
  }
}
async function recover(c: Checkpoint) {
  const task = returnJob(snap.state, c)
  if (task) await advance(task, false, !!c.pending)
  else {
    post({ speed })
    backgroundSave()
  }
}
let view: View, gpu: ReturnType<typeof renderer>, worker: Worker, snap: Snapshot
let isHome = true,
  started = false,
  hidden = false,
  busy = false,
  manual = false,
  resizePending = false,
  speed = 1,
  resume = 1,
  seen = 0,
  lastSeen = 0,
  filter = 'major'
let menu = '',
  slots: Slot[] = [],
  selected = 0,
  point: Point = { x: 0, z: 0 }
let benchmark: Benchmark | undefined,
  report: Report | undefined,
  origin: { s: State; home: boolean; speed: number } | undefined
let time = 0,
  last = 0,
  lastHUD = 0,
  fps = 0,
  frames = 0
const post = (cmd: Command) => worker.postMessage(cmd)
const studio = new Studio(panel, () => ({
  view,
  s: snap.state,
  menu,
  home: isHome,
  speed,
  post,
  open,
  remember,
  notify,
  speedTo: setSpeed,
  enter: async (d) => {
    if (started && !confirm('Begin a new timeline? The current world will be kept in Recovery.'))
      return false
    await replace(d.seed, undefined, false, configOf(d), 1, d)
    return true
  },
}))
function setSpeed(n: number) {
  if (n) resume = n
  speed = n
  post({ speed: isHome || document.hidden ? 0 : speed, commitRate: true })
  drawHUD()
}
async function start(
  seed: number,
  load?: State,
  change?: Change,
  config: Config = dawn,
  scenario?: Scenario,
) {
  studio.reset()
  busy = true
  beforeJump = undefined
  nav.length = 0
  watching = undefined
  announcements.clear()
  banner = undefined
  manual = false
  $('loading').style.display = 'grid'
  worker?.terminate()
  worker =
    import.meta.env.MODE === 'portable'
      ? new InlineWorker()
      : new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' })
  progress('Initialising simulation')
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(Error('Simulation startup timed out. Try reloading.')),
      60000,
    )
    const owner = worker
    worker.onerror = (e) => {
      if (worker !== owner) return
      clearTimeout(timeout)
      fail(e.message)
      reject(e.message)
    }
    const receiver = new Receiver()
    worker.onmessage = ({ data }: MessageEvent<Packet>) => {
      clearTimeout(timeout)
      if (worker !== owner) return
      snap = receiver.merge(data)
      if (data.result) {
        lastStatic = ''
        view.lastPaint = -1
        view.lastBatch = -1
        notify(data.result)
        if (data.result.startsWith('Profile copied') || data.result.endsWith('entered the record'))
          void action('person:' + snap.state.age.realm.focus)
        else studio.refresh()
        if (!busy && started && writable) backgroundSave()
      }
      if (data.fence) fences.get(data.fence)?.(snap.state)
      post({ ack: true })
      // Save the worker's final paused frame, including ticks already in transit.
      if (data.committedRate === speed) backgroundSave()
      resolve()
    }
    post({ seed, load, change, config, scenario, point: { x: 0, z: 0 } })
  })
  if (
    !view ||
    view.map.seed !== seed ||
    JSON.stringify(view.map.config) !== JSON.stringify(snap.state.config)
  ) {
    progress('Generating terrain')
    await repaint()
    view?.dispose()
    view = new View(gpu, snap.state)
    progress('Growing forests and preparing water')
    await repaint()
    view.prepareEnvironment()
    progress('Constructing creatures')
    await repaint()
    view.prepareCreatures()
  } else {
    for (const a of view.actors.values()) a.dispose(view.scene)
    view.actors.clear()
    view.lastPaint = -1
  }
  view.lens.overview()
  view.subject = 0
  view.brush.visible = false
  if (view.map.atlas) {
    const first = snap.state.civic.societies.find((g) => population(g))
    if (isHome) {
      view.lens.longitude = -0.44
      view.lens.latitude = 0.22
    } else if (!benchmark) view.lens.focus(first ?? view.map.lake, first ? 83 : 259, 0.61, 0.27)
  }
  $('names').replaceChildren()
  view.lens.shot = view.lens.lastEvent = 0
  view.farPoints.clear()
  view.selected = selected = 0
  view.layer = 0
  view.lastBatch = -1
  view.resize(q)
  lastSeen = seen = 0
  hidden = false
  menu = ''
  progress('Preparing shaders')
  await repaint()
  view.draw(snap.state, q, 0, time, 0, isHome, undefined, true)
  await gpu.compileAsync(view.scene, view.lens.camera)
  // A compiled program can still have a pending first draw on a slow GPU.
  const gl = gpu.getContext() as WebGL2RenderingContext
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (fence) {
    gl.flush()
    const deadline = performance.now() + 60000
    try {
      while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        if (performance.now() > deadline)
          throw Error('The first frame could not finish. Restart the graphics engine.')
        await repaint()
      }
    } finally {
      gl.deleteSync(fence)
    }
  }
  await repaint()
  post({ speed: isHome || document.hidden ? 0 : speed })
  $('loading').style.display = 'none'
  busy = false
  last = performance.now()
  drawHUD()
}
function drawHUD() {
  if (busy || !view) return
  const s = snap.state
  lastStatic = ''
  overlay.innerHTML = benchmark
    ? `<div class="benchmark"><span>${scenes[benchmark.index] || 'Benchmark'}</span><progress max="${benchmark.duration}" value="${benchmark.elapsed}"></progress>${Math.floor(benchmark.elapsed)} / ${benchmark.duration} s${btn('stop', 'Stop')}</div>`
    : studio.pilot
      ? studio.pilotHud(s)
      : isHome
        ? home(s.seed, started, worldName(s), living(s).length, people(s), dateAt(seconds(s)))
        : hud(
            speed,
            hidden,
            ['life', 'creator', 'lab', 'family', 'myth'].includes(menu)
              ? menu
              : menu === 'civs' || menu === 'Layers' || menu === 'History' || menu === 'Intervene'
                ? menu
                : 'Observe',
            view.lens.director,
            s.events.some((e) => e.id > seen && importance(e) >= 2),
            worldName(s),
          )
  studio.bind()
  updateHUD()
  drawPanel()
}
function updateHUD() {
  const s = snap.state
  if ($('period')) $('period').textContent = era(s)
  if ($('time'))
    $('time').textContent =
      (s.config.groups || s.config.planet
        ? dateAt(seconds(s)) +
          (innerWidth >= (menu ? 990 : 720) ? ' · ' + stamp(seconds(s)).slice(-5) : '')
        : stamp(seconds(s))) +
      (speed > 1 && snap.tps > 0 && snap.tps < speed * 9 && innerWidth > 820 && !menu
        ? ' · ' + (snap.tps / 10).toFixed(1) + '×'
        : '')
  if ($('location'))
    $('location').textContent = view.lens.space
      ? 'Planetary orbit'
      : view.lens.director
        ? 'Director'
        : view.lens.follow
          ? 'Following #' + view.lens.follow
          : view.lens.current.d > 200
            ? s.config.planet
              ? 'Continent'
              : 'Island overview'
            : view.map.biome(view.lens.center.x, view.lens.center.z)
  $('status').textContent =
    q.diagnostics && !hidden
      ? `WebGL 2 · ${fps.toFixed(1)} fps · ${gpu.domElement.width}×${gpu.domElement.height}
${view.visible}/${s.animals.length} animals · ${gpu.info.render.calls} draws
${snap.ms.toFixed(2)} ms/tick · ${(snap.tps / 10).toFixed(1)}×`
      : ''
}
function checkpointView() {
  const { anchor, dive, space, longitude, latitude, globeScale, citizen, elevation, follow, watched } =
    view.lens
  return {
    menu,
    tab: studio.tab,
    subject: view.subject,
    item: view.item,
    layer: view.layer,
    point,
    selected,
    position: {
      anchor: { ...anchor },
      dive,
      space,
      longitude,
      latitude,
      globeScale,
      citizen,
      elevation,
      follow,
      watched,
    },
  }
}
const nav: ReturnType<typeof checkpointView>[] = []
function remember() {
  if (nav.length >= 20) nav.shift()
  nav.push(checkpointView())
}
let findCategory = 0
function refreshResults() {
  if (!$('hits')) return
  $('hits').innerHTML = results(snap.state, ($('query') as HTMLInputElement).value, findCategory)
}
panel.addEventListener('input', (e) => {
  if (e.target === $('query')) refreshResults()
})
function open(name: string) {
  if (name === 'intelligence' && menu !== name) lastSeen = seen
  studio.leave(name)
  menu = name
  view.brush.visible = menu === 'Intervene'
  drawHUD()
  panel.scrollTop = 0
}
// Keep buttons and open disclosures stable while live measurements change.
function patchPanel(markup: string) {
  const template = document.createElement('template')
  template.innerHTML = markup
  const children = Array.from(template.content.children)
  while (panel.childElementCount > children.length) panel.lastElementChild!.remove()
  for (const [i, node] of children.entries()) {
    const old = panel.children[i]
    // Align user-owned state before comparing. Recreating open disclosures
    // on each HUD refresh loses draft inputs, focus and in-progress touch.
    if (old instanceof HTMLDetailsElement && node instanceof HTMLDetailsElement) node.open = old.open
    if (!old) panel.append(node)
    else if (!old.isEqualNode(node)) old.replaceWith(node)
  }
}
function drawPanel() {
  panel.hidden = !menu || !!benchmark
  view.lens.offsetX = view.lens.offsetY = 0
  $('dispatch').hidden = !panel.hidden || isHome || !!benchmark || hidden
  if (panel.hidden) return
  panel.dataset.page = menu
  const scroll = panel.scrollTop
  if (menu === 'intelligence') seen = snap.state.serial
  panel.toggleAttribute(
    'data-full',
    isHome ||
      [
        'life',
        'lab',
        'creator',
        'edit',
        'family',
        'myth',
        'journal',
        'laws',
        'castMenu',
        'prototypes',
        'agenda',
        'legacy',
        'cause',
        'identity',
        'beliefs',
        'event',
        'find',
        'experiments',
        'difference',
        'civs',
        'regions',
        'ledger',
        'plot',
        'tracked',
        'live',
        'settings',
        'tree',
        'line',
        'cabinet',
        'person',
        'cosmos',
        'relations',
        'records',
        'science',
        'leapMenu',
        'favour',
        'passage',
        'benchmark',
        'results',
        'load',
        'create',
        'History',
        'intelligence',
        'animal',
        'lineage',
        'Intervene',
        'Layers',
        'Observe',
        'society',
        'chronicle',
        'settlement',
        'speed',
        'site',
      ].includes(menu),
  )
  const special = studio.render(snap.state, isHome, menu, view)
  if (special && ['edit', 'lab'].includes(menu)) {
    studio.mount()
    return
  }
  patchPanel(
    special ??
      (menu === 'experiments'
        ? lab(snap.state, slots, beforeJump)
        : menu === 'difference' && beforeJump
          ? comparison(beforeJump, snap.state)
          : menu === 'passage'
            ? '<div class="row"><b>Timeline report</b>' + btn('close', 'Close', 'X') + '</div>' + summary
            : menuContents(menu, {
                view,
                q,
                point,
                speed,
                slots,
                snap,
                report,
                selected,
                filter,
                last: lastSeen,
              })),
  )
  if (menu === 'find') refreshResults()
  panel.scrollTop = scroll
  if (!isHome) {
    const rect = panel.getBoundingClientRect()
    if (innerWidth > innerHeight)
      view.lens.offsetX = Math.min(0.52, (innerWidth - rect.left) / innerWidth)
    else view.lens.offsetY = -Math.min(0.58, (innerHeight - rect.top) / innerHeight)
  }
}
async function save(key: string) {
  if (benchmark || busy || !started) return
  await persist(key, snap.state, checkpoint(snap.state, q, isHome ? 0 : speed))
}
async function replace(
  seed: number,
  state?: State,
  reset = false,
  config: Config = state?.config ?? dawn,
  pace = 1,
  scenario?: Scenario,
) {
  if (started && writable) await save('Recovery')
  returning = suspended = undefined
  started = true
  isHome = false
  speed = pace
  await start(seed, state, reset ? 'Reset' : undefined, config, scenario)
  if (writable) await persist('Autosave', snap.state, checkpoint(snap.state, q, speed), true)
}
function inspectId(id: number, focus = true) {
  selected = view.selected = id
  const p =
    snap.state.animals.find((a) => a.id === id) ??
    snap.state.dead.find((d) => d.animal.id === id)?.animal
  if (p && focus) {
    view.lens.stop()
    view.lens.focus(p, 7.2, 0.22, p.heading + 1.29)
  }
  open('animal')
}
async function action(key: string) {
  const [cmd, arg] = key.split(':'),
    id = Number(arg)
  if (cmd === 'retry') {
    location.reload()
    return
  }
  if (busy || (benchmark && cmd !== 'stop')) return
  if (await studio.handle(key)) return
  const l = view.lens,
    s = snap.state
  if (
    [
      'find',
      'prototypes',
      'agenda',
      'legacy',
      'cause',
      'experiments',
      'difference',
      'region',
      'plot',
      'society',
      'relations',
      'chronicle',
      'ledger',
      'cabinet',
      'science',
      'person',
      'line',
      'settlement',
      'favour',
      'site',
      'tracked',
      'civs',
      'regions',
      'live',
      'leapMenu',
      'front',
      'show',
      'trail',
      'visit',
      'followGroup',
      'territory',
      'event',
      'inspect',
      'layer',
      'overview',
      'outpost',
      'harbour',
    ].includes(cmd)
  )
    remember()
  visited(s, key)
  switch (cmd) {
    case 'find':
      findCategory = 0
      open(cmd)
      break
    case 'choose':
      findCategory = id
      refreshResults()
      panel.scrollTop = 0
      break
    case 'prototypes':
    case 'agenda':
    case 'legacy':
    case 'cause': {
      view.subject = id
      if (cmd === 'cause') {
        view.item = Number(key.split(':')[2])
        const e = s.age.polities[id]?.ledger?.entries.find((e) => e.id === view.item)
        if (e) {
          l.stop()
          l.focus(e, 44, 0.5)
        }
      }
      open(cmd)
      break
    }
    case 'experiments':
      slots = await storage('list')
      open(cmd)
      break
    case 'difference':
      if (arg) beforeJump = validate(slots[id].state)
      if (beforeJump) open(cmd)
      break
    case 'compareTown':
    case 'compareView':
    case 'replay': {
      if (cmd !== 'replay' && !beforeJump) break
      if (cmd === 'replay' && !reconstruction(s, id, 0)) break
      stopWatch()
      const shot = checkpointView()
      if (cmd === 'compareTown') {
        const g = s.civic.societies.find((g) => g.id === id)
        if (g) l.focus(g, 78, 0.62, 0.43)
      }
      playback = { index: cmd === 'replay' ? id : -1, elapsed: 0, shot, rate: speed }
      view.lens.stop()
      view.layer = 0
      setSpeed(0)
      open('')
      overlay.replaceChildren()
      break
    }
    case 'returnLive':
      endPlayback()
      break
    case 'previous': {
      const prev = nav.pop()
      if (!prev) {
        open('')
        break
      }
      stopWatch()
      l.stop()
      Object.assign(l, prev.position)
      view.subject = prev.subject
      view.item = prev.item
      view.layer = prev.layer
      selected = view.selected = prev.selected
      point = prev.point
      studio.tab = prev.tab
      open(prev.menu)
      break
    }
    case 'plot': {
      const index = Number(key.split(':')[2]),
        g = s.civic.societies.find((v) => v.id === id),
        b = g?.plots[index]
      if (g && b) {
        view.subject = g.id
        view.item = index
        l.stop()
        const rise = scaleOf(b.kind, style(s, g, b), 2)
        l.focus(b, Math.max(12, 1.5 * rise), 0.44)
        l.elevation = rise * 0.34
        open(cmd)
      }
      break
    }
    case 'dismiss':
      banner = undefined
      $('dispatch').replaceChildren()
      break
    case 'release':
      stopWatch()
      break
    case 'show':
    case 'trail': {
      const a = activities(s).find((a) => a.key === key.slice(cmd.length + 1))
      if (a) watch(a, cmd === 'trail')
      else notify('Activity ended')
      break
    }
    case 'enter':
      if (!started && s.config.groups) speed = 5
      started = true
      isHome = false
      l.overview()
      if (view.map.atlas) {
        const g = s.civic.societies.find((g) => population(g))
        l.focus(g ?? view.map.lake, g ? 83 : 267, 0.61, 0.27)
      }
      open('')
      if (returning) {
        const stamp = returning
        returning = undefined
        speed = stamp.speed
        await recover(stamp)
        drawHUD()
      } else {
        setSpeed(speed)
      }
      break
    case 'home':
      if (writable) await persist('Autosave', s, checkpoint(s, q, 0))
      view.layer = 0
      view.lens.globeScale = 1
      isHome = true
      l.stop()
      post({ speed: 0 })
      open('')
      break
    case 'ledger':
    case 'relations':
    case 'cabinet':
    case 'science':
    case 'favour':
      view.subject = id || 0
      open(cmd)
      break
    case 'identity':
    case 'beliefs':
    case 'followPerson':
    case 'person': {
      const c = findPerson(s, id)
      view.item = id
      if (c && (cmd === 'person' || cmd === 'followPerson')) {
        const pos = c.died === undefined ? locate(s, c) : undefined
        view.subject = c.home
        if (pos) {
          stopWatch()
          l.stop()
          l.frameCitizen(s, c.id, pos, Math.max(3.8, 5.2 * scaleOfPerson(c)))
          view.layer = view.selected = 0
        }
      }
      open(cmd === 'followPerson' ? '' : cmd)
      break
    }
    case 'line':
      view.item = id
      open(cmd)
      break
    case 'battle':
    case 'front':
    case 'outpost':
    case 'harbour': {
      const activity =
        cmd === 'front' &&
        activities(s).find((a) => a.key.startsWith('battle:' + id + ':' + key.split(':')[2] + ':'))
      if (activity) {
        watch(activity, true)
        break
      }
      const route = s.civic.links.find((x) => x.a === id && x.b === Number(key.split(':')[2]))?.path
      const p = s.age.polities[id]
      const v =
        cmd === 'battle'
          ? s.age.conflicts[id]
          : cmd === 'front'
            ? route?.[Math.floor(route.length / 2)]
            : cmd === 'outpost'
              ? p?.colony[Number(key.split(':')[2])]
              : p?.coast.at(-1)
      if (v) {
        l.stop()
        l.focus(v, cmd === 'harbour' ? 12 : 24, 0.43)
        open('')
      }
      break
    }
    case 'dive':
    case 'habitat': {
      const life = s.age.lines.find((x) => x.count && (arg ? x.id === id : x.family === 0))
      if (!life) {
        notify('No living school located')
        break
      }
      view.item = life.id
      l.stop()
      l.habitat(life)
      view.layer = 0
      open('')
      break
    }
    case 'Intervene':
      if (l.space) l.focus(s.civic.societies.find(population) ?? view.map.lake, 105, 0.92)
      l.stop()
      open(cmd)
      break
    case 'interest':
      l.stop()
      l.interest = arg
      l.shot = l.lastGroup = 0
      l.director = true
      l.nextCut = 0
      open('')
      break
    case 'brush':
      view.radius = id
      drawPanel()
      break
    case 'leap': {
      const years = Number(($('years') as HTMLInputElement).value)
      if (!Number.isSafeInteger(years) || years < 1 || years > 10000000) {
        notify('Choose 1 to 10 million whole years')
        break
      }
      const stop = ($('stopAt') as HTMLSelectElement).value
      if (
        confirm(
          'Jump ' +
            years.toLocaleString() +
            ' years? ' +
            resolution(years * YEAR) +
            ' A recovery save will be kept.',
        )
      )
        await advance(
          {
            ...journey(s, years * YEAR, 'Jump through time', stop),
            visual: ($('film') as HTMLInputElement).checked,
          },
          ($('fork') as HTMLInputElement).checked,
        )
      break
    }
    case 'span':
      ;($('years') as HTMLInputElement).value = arg
      $('model').textContent = resolution(id * YEAR)
      break
    case 'fork':
      if (!writable) throw Error('Local storage unavailable')
      slots = await storage('list')
      {
        const available = [1, 2, 3, 4, 5]
          .map((i) => 'Branch ' + i)
          .find((k) => !slots.some((v) => v.key === k))
        if (!available) {
          notify('All five branches are in use. Export and delete one in Load World.')
          break
        }
        const world = await freezeWorld()
        try {
          await persist(available, world)
          beforeJump = world
        } finally {
          post({ speed: document.hidden ? 0 : speed })
        }
        slots = await storage('list')
        open('experiments')
      }
      notify('Separate timeline saved in Load World')
      break
    case 'original':
      download(
        'genesis-v' + slots[id].state.version + '-' + slots[id].state.seed + '.json',
        slots[id].state,
      )
      break
    case 'power': {
      const target = Number(key.split(':')[2]) || 0
      if (
        arg === 'signal' &&
        !confirm('Introduce radio-capable inhabitants on Neris? This changes the untouched status.')
      )
        break
      post({ power: arg, subject: target })
      if (arg !== 'bookmark') notify('Observer action sent')
      break
    }
    case 'close':
      nav.length = 0
      view.selected = 0
      open('')
      break
    case 'pause':
      if (watching) watching.restore = 0
      setSpeed(speed ? 0 : resume)
      break
    case 'speed':
      if (!arg) open('speed')
      else {
        setSpeed(id)
        open('')
      }
      break
    case 'filter':
      filter = arg
      drawPanel()
      break
    case 'region': {
      const region = view.map.atlas?.continents[id]
      l.stop()
      l.focus(region ?? view.map.lake, 322, 0.9, 0.1)
      open('')
      break
    }
    case 'society':
    case 'chronicle':
    case 'settlement':
    case 'watch':
    case 'territory':
    case 'visit':
    case 'followGroup': {
      const g = s.civic.societies.find((v) => v.id === id)
      if (!g) break
      view.subject = id
      if (cmd === 'watch') {
        post({ watch: id })
        break
      }
      if (cmd === 'chronicle' || cmd === 'settlement') {
        open(cmd)
        break
      }
      view.layer = cmd === 'territory' ? 12 : 0
      view.selected = 0
      l.stop()
      l.focus(
        g,
        cmd === 'territory' ? 146 : cmd === 'society' ? 47 : 27,
        cmd === 'territory' ? 1.12 : 0.52,
        0.33,
      )
      if (cmd === 'followGroup') l.watched = id
      open(cmd === 'society' ? cmd : '')
      break
    }
    case 'overview':
      l.overview()
      view.selected = 0
      open('')
      break
    case 'director': {
      stopWatch()
      banner = undefined
      const enabled = !l.director
      l.stop()
      l.director = enabled
      l.shot = l.lastGroup = 0
      l.nextCut = 0
      open('')
      break
    }
    case 'orbit':
      l.director = false
      l.orbit = !l.orbit
      open('')
      break
    case 'herd': {
      const a = s.animals.find((a) => a.kind === 'Ridgehorn')
      if (a) {
        l.stop()
        l.track(s, a.id, true)
        open('')
      } else notify('No living Ridgehorn')
      break
    }
    case 'in':
    case 'out':
      l.zoom(cmd === 'in' ? -0.46 : 0.46)
      break
    case 'layer':
      if (id && l.space)
        l.focus(
          s.civic.societies.find((g) => g.id === view.subject) ?? s.civic.societies[0] ?? view.map.lake,
          282,
          1.25,
        )
      view.layer = id
      view.lastPaint = -1
      view.lastBatch = -1
      if (menu !== 'Layers') open('')
      else drawPanel()
      break
    case 'hide':
      hidden = !hidden
      open('')
      break
    case 'full':
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      break
    case 'inspect':
      inspectId(id)
      break
    case 'event': {
      const event = s.events.find((e) => e.id === id)
      if (event) {
        view.item = id
        open('event')
        l.stop()
        l.focus(event, 40, 0.48)
      }
      break
    }
    case 'follow':
      if (l.follow === selected) l.stop()
      else {
        l.stop()
        l.track(s, selected)
      }
      open('')
      break
    case 'focus':
      inspectId(selected)
      open('')
      break
    case 'back':
      open('animal')
      break
    case 'track':
      post({ track: selected })
      break
    case 'siteFocus':
      l.stop()
      l.focus(point, 17, 0.42)
      open('')
      break
    case 'change':
    case 'restore': {
      const p = cmd === 'restore' ? point : { x: l.center.x, z: l.center.z }
      if (arg === 'Strip forage' && !confirm('Remove forage within ' + view.radius + ' metres?')) break
      post({
        radius: view.radius,
        change: cmd === 'restore' ? 'Restore vegetation' : (arg as Change),
        point: p,
      })
      open('')
      notify('Intervention recorded')
      break
    }
    case 'reset':
      if (confirm('Reset this world? A Recovery save will be kept.'))
        await replace(s.seed, undefined, true, s.config)
      break
    case 'defaultSeed':
      panel.scrollTop = 0
      panel.replaceChildren()
      drawPanel()
      break
    case 'shuffle':
      ;($('seed') as HTMLInputElement).value = String(crypto.getRandomValues(new Uint32Array(1))[0])
      break
    case 'new': {
      const seed = ($('seed') as HTMLInputElement).valueAsNumber
      if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
        notify('Enter a whole number from 0 to 4294967295')
        break
      }
      const value = (key: string) => Number(($(key) as HTMLSelectElement).value)
      const config = {
        ...(value('worldType') ? dawn : classic),
        groups: value('founding') * value('groups'),
        wildlife: value('wildlife'),
        resources: value('resources'),
      }
      if (config.planet)
        Object.assign(config, {
          spread: value('spread'),
          islands: value('islands'),
          climate: value('climate'),
          water: value('water'),
        })
      await replace(seed, undefined, false, config, value('pace'))
      break
    }
    case 'save':
      await save('Manual')
      notify('World saved on this browser')
      break
    case 'load':
      slots = await storage('list')
      open('load')
      break
    case 'slot': {
      await protect(slots[id])
      const state = validate(slots[id].state)
      await replace(state.seed, state)
      break
    }
    case 'delete':
      if (confirm('Delete this save?')) {
        await storage('remove', slots[id].key)
        await action('load')
      }
      break
    case 'export':
      download('genesis-' + s.seed + '.json', s)
      break
    case 'import': {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json,application/json'
      input.onchange = async () => {
        const file = input.files?.[0]
        if (!file) return
        try {
          if (file.size > 12e6) throw Error('Save too large')
          const raw = JSON.parse(await file.text())
          const state = validate(raw)
          if (writable) await protect({ key: 'Import ' + Date.now(), date: 0, state: raw })
          await replace(state.seed, state)
        } catch {
          notify('Save rejected. Check file and version.')
        }
      }
      input.click()
      break
    }
    case 'defaults':
      Object.assign(q, defaults)
      auto.level = 2
      applySettings()
      break
    case 'run':
      origin = { s, home: isHome, speed }
      isHome = false
      speed = 1
      benchmark = new Benchmark(id)
      await start(DEFAULT)
      break
    case 'stop':
      await finish(true)
      break
    case 'exportReport':
      download('genesis-benchmark.json', report)
      break
    case 'copy':
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2))
      notify('Results copied')
      break
    case 'Observe':
      view.layer = 0
      view.lastBatch = -1
      open(cmd)
      break
    default:
      open(cmd)
  }
}
async function finish(stopped: boolean) {
  const b = benchmark
  if (!b || !origin) return
  if (b.frames.length)
    report = {
      ...diagnostics(view, snap, q, losses, errors),
      ...summarize(b.frames),
      duration: b.elapsed,
      route: b.route,
      stopped,
    }
  benchmark = undefined
  speed = origin.speed
  isHome = origin.home
  await start(origin.s.seed, origin.s)
  origin = undefined
  if (b.frames.length) open('results')
  else open('benchmark')
}
function applySettings() {
  document.documentElement.style.setProperty('--size', String(q.scale))
  resizePending = true
  try {
    localStorage.setItem('genesis-settings', JSON.stringify(q))
  } catch {
    notify('Settings could not be saved')
  }
  drawPanel()
}
panel.onchange = (e) => {
  const input = e.target as HTMLInputElement,
    k = input.dataset.setting as keyof Settings
  if (input.id === 'years') $('model').textContent = resolution(Number(input.value) * YEAR)
  if (menu === 'create') {
    if (input.id === 'worldType') {
      ;($('founding') as HTMLSelectElement).value = input.value
      ;($('pace') as HTMLSelectElement).value = input.value === '0' ? '1' : '5'
    }
    for (const id of ['climate', 'spread', 'islands', 'water'])
      ($(id) as HTMLSelectElement).disabled = ($('worldType') as HTMLSelectElement).value === '0'
    const intelligent = ($('founding') as HTMLSelectElement).value === '1'
    ;($('groups') as HTMLSelectElement).disabled = !intelligent
    const planet = ($('worldType') as HTMLSelectElement).value === '1'
    $('configuration').textContent =
      (planet ? 'Selene · 3 regions' : 'Aurelia · 1 island') +
      ' · ' +
      (intelligent ? ($('groups') as HTMLSelectElement).value + ' groups' : 'wildlife only')
  }
  if (!k) return
  if (k === 'mode') {
    q.mode = input.value
    if (q.mode !== 'Custom') {
      auto.level = q.mode === 'Auto' ? 2 : tiers.indexOf(q.mode)
      Object.assign(q, preset(auto.level))
    }
  } else if (k === 'awayMode' || k === 'autoWatch' || k === 'alerts') q[k] = input.value
  else {
    Object.assign(q, { [k]: typeof q[k] === 'number' ? Number(input.value) : input.checked })
    if (k in preset(0)) q.mode = 'Custom'
  }
  applySettings()
}
document.addEventListener('click', (e) => {
  const key = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do
  if (key) action(key).catch((e) => (busy ? fail(e) : notify(String(e))))
})
window.onkeydown = (e) => {
  if (
    isHome ||
    playback ||
    busy ||
    benchmark ||
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement
  )
    return
  const l = view.lens
  if (e.key === 'Escape') open('')
  if (e.key === ' ') {
    e.preventDefault()
    setSpeed(speed ? 0 : resume)
  }
  if (e.key === '/') {
    e.preventDefault()
    void action('find').then(() => $('query')?.focus())
  }
  if (e.key === 'h') void action('hide')
  if (e.key === 'q' || e.key === 'e') l.rotate(e.key === 'q' ? -0.21 : 0.21, 0)
  if (['a', 'd', 's', 'w'].includes(e.key))
    l.pan(e.key === 'a' ? 50 : e.key === 'd' ? -50 : 0, e.key === 'w' ? 50 : e.key === 's' ? -50 : 0)
}
window.onresize = () => {
  resizePending = true
}
controls(
  canvas,
  () => view.lens,
  (x, y, focus, context) => {
    if (benchmark || isHome || busy || playback || studio.pilot || menu === 'edit' || menu === 'lab')
      return
    view.lens.director = false
    if (menu === 'Intervene' && !view.lens.space) {
      const hit = view.pick(x, y)
      if (hit.point) view.lens.focus(hit.point, Math.min(115, view.lens.anchor.d), 0.9)
      return
    }
    const subject = view.nearby(x, y)
    if (subject && !context) {
      void action(subject)
      return
    }
    const hit = view.pick(x, y)
    if (context && hit.point && !view.lens.space) {
      remember()
      point = { x: hit.point.x, z: hit.point.z }
      view.lens.stop()
      view.lens.focus(point, 32, 0.68)
      open('site')
      return
    }
    if (hit.id) {
      inspectId(hit.id, focus || context)
      if (focus) view.lens.track(snap.state, hit.id)
    } else if (hit.point) {
      view.selected = 0
      point = { x: hit.point.x, z: hit.point.z }
      if (view.lens.space) {
        view.lens.stop()
        view.lens.focus(point, 218, 0.82, 0.1)
        open('')
      } else if (
        snap.state.civic.societies.some(
          (g) =>
            population(g) &&
            Math.hypot(point.x - g.x, point.z - g.z) < (view.lens.current.d < 100 ? 15 : 9),
        )
      ) {
        const group = snap.state.civic.societies.find(
          (g) => population(g) && Math.hypot(point.x - g.x, point.z - g.z) < 15,
        )!
        if (focus) {
          view.lens.stop()
          view.lens.focus(point, 7, 0.21)
          open('')
        } else {
          void action('society:' + group.id)
        }
      } else if (focus) {
        view.lens.stop()
        view.lens.focus(point, 18, 0.47)
        open('')
      } else open(context ? 'camera' : 'site')
    }
  },
)
function backgroundSave() {
  if (!writable || busy || isHome || !started || benchmark || suspended) return
  save('Autosave').catch(() => notify('Autosave unavailable. Export your world.'))
}
setInterval(backgroundSave, 30000)
function hiddenPage() {
  if (!worker || busy || isHome || benchmark || suspended || !started) return
  const stamp = checkpoint(snap.state, q, speed)
  suspended = stamp
  // Write immediately in case Android discards the tab, then include any in-flight ticks.
  void freezeWorld()
    .then((state) => {
      if (writable && stamp === suspended && state.tick >= stamp.tick)
        return persist('Autosave', state, { ...stamp, tick: state.tick })
    })
    .catch(() => notify('Last checkpoint retained'))
  if (writable)
    persist('Autosave', snap.state, suspended).catch(() => notify('Could not save on suspend'))
}
function visiblePage() {
  if (document.hidden || !suspended || busy) return
  const stamp = suspended
  suspended = undefined
  last = performance.now()
  if (writable) void recover(stamp).catch(fail)
  else post({ speed })
}
document.addEventListener('visibilitychange', () => (document.hidden ? hiddenPage() : visiblePage()))
document.addEventListener('freeze', hiddenPage)
document.addEventListener('resume', visiblePage)
window.addEventListener('pagehide', hiddenPage)
window.addEventListener('pageshow', visiblePage)
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  losses++
  backgroundSave()
  fail('Graphics context lost. Restart to recover.')
})
window.addEventListener('error', (e) => fail(e.message))
let watching: { key: string; restore: number; track: boolean } | undefined
let banner: Scene | undefined
let nextAlert = 0
const announcements = new Set<string>()
function stopWatch() {
  const restored = watching?.restore
  watching = undefined
  if (view) view.lens.elevation = 0
  $('dispatch').replaceChildren()
  if (restored && speed === 1) setSpeed(restored)
}
function watch(a: Scene, track: boolean) {
  stopWatch()
  banner = undefined
  const l = view.lens
  l.stop()
  view.layer = 0
  view.subject = a.owner
  watching = { key: a.key, restore: speed, track }
  // Look over roofs at a contested site. Near a landing strip a steeper
  // angle keeps the cargo plane in view during the last leg of descent.
  const conflict = a.kind === 'Conflict'
  l.focus(
    a,
    a.distance,
    conflict ? 0.82 : a.kind === 'Freight' ? 0.64 : 0.45,
    conflict ? -0.79 : l.anchor.yaw,
  )
  l.elevation = a.lift
  if (speed > 1) setSpeed(1)
  open('')
  events()
}
function followScene() {
  if (!watching?.track) return
  const a = activities(snap.state).find((x) => x.key === watching?.key)
  if (!a) return
  const l = view.lens
  l.anchor.x = a.x
  l.anchor.z = a.z
  l.elevation = a.lift
  l.anchor.d = a.distance
}
canvas.addEventListener('pointerdown', () => {
  if (watching) stopWatch()
})
function events() {
  const box = $('dispatch')
  if (benchmark || isHome || hidden || busy) {
    box.replaceChildren()
    return
  }
  const list = activities(snap.state)
  if (watching) {
    const a = list.find((a) => a.key === watching?.key)
    if (!a) {
      const war = watching.key.startsWith('battle:')
      const pair = snap.state.age.pairs.find((p) =>
        watching?.key.startsWith('battle:' + p.a + ':' + p.b + ':'),
      )
      stopWatch()
      notify(
        war && pair
          ? pair.status + ' · ' + pair.losses + ' lost · ' + pair.transfer + ' cells transferred'
          : 'Activity ended',
      )
      return
    }
    box.innerHTML =
      '<small>' + a.title + '</small><b>' + a.detail + '</b>' + btn('release', 'End observation', 'X')
    return
  }
  const tracked = (x: Scene) => snap.state.civic.societies.some((g) => g.id === x.owner && g.tracked)
  if (banner && (!list.some((a) => a.key === banner?.key) || time > nextAlert - 9)) banner = undefined
  if (!banner && !menu && time > nextAlert && !view.lens.director) {
    const automatic = (a: Scene) =>
      speed > 0 && (q.autoWatch === a.kind || (q.autoWatch === 'Tracked' && tracked(a)))
    const eligible = list.filter((a) => !announcements.has(a.key))
    banner =
      eligible.find(automatic) ??
      eligible.find(
        (a) =>
          q.alerts === 'All' ||
          (q.alerts === 'Tracked' && tracked(a)) ||
          (q.alerts === 'Major' &&
            (a.kind === 'Conflict' ||
              a.kind === 'Launch' ||
              a.kind === 'Family' ||
              a.key.startsWith('rites:') ||
              a.key.startsWith('gift:') ||
              /Temple|Library|Dynamo|Airfield|Station|Train|Aircraft/.test(a.title))),
      )
    if (banner) {
      if (announcements.size > 200) announcements.delete(announcements.values().next().value!)
      announcements.add(banner.key)
      nextAlert = time + 23
      if (automatic(banner)) {
        watch(banner, true)
        return
      }
    }
  }
  const next = banner
    ? '<small>Live · ' +
      banner.kind +
      '</small><b>' +
      banner.title +
      '</b>' +
      btn('show:' + banner.key, 'Watch', 'Play', 'primary') +
      btn('trail:' + banner.key, 'Follow', 'Focus') +
      tool('dismiss', 'Dismiss', 'X')
    : ''
  if (box.innerHTML !== next) box.innerHTML = next
}
let beforeJump: State | undefined
let playback:
  | { index: number; elapsed: number; shot: ReturnType<typeof checkpointView>; rate: number }
  | undefined
function endPlayback() {
  if (!playback) return
  const { shot, rate } = playback
  playback = undefined
  $('dispatch').replaceChildren()
  Object.assign(view.lens, shot.position)
  view.layer = shot.layer
  view.lastPaint = -1
  setSpeed(rate)
  open(shot.menu)
}
function review(dt: number) {
  if (!playback) return
  playback.elapsed += dt
  const elapsed = playback.elapsed,
    index = playback.index
  const u = Math.min(1, elapsed / 12)
  const clip = index < 0 ? undefined : reconstruction(snap.state, index, u)
  const v = clip?.state ?? (elapsed % 8 < 4 ? beforeJump : snap.state)
  if (elapsed > 16 || !v) {
    endPlayback()
    return
  }
  const l = view.lens
  if (clip)
    l.focus(
      clip.where.center,
      Math.max(17, Math.hypot(clip.where.a.x - clip.where.b.x, clip.where.a.z - clip.where.b.z) * 1.2),
      0.61,
      0.63,
    )
  view.draw(v, q, dt, time, clip ? 1 : 0, false, 15, true)
  $('names').replaceChildren()
  const card = $('dispatch')
  if (!card.querySelector('button'))
    card.innerHTML = '<small></small><b></b>' + btn('returnLive', 'Back to live', 'ArrowLeft')
  card.querySelector('small')!.textContent = clip
    ? 'Route reconstruction · ' + clip.where.stage
    : elapsed % 8 < 4
      ? 'Reference world'
      : 'Current world'
  card.querySelector('b')!.textContent = clip
    ? clip.summary
    : dateAt(seconds(v)) + ' · daylight comparison'
}
let lastStatic = ''
function staticKey() {
  const l = view.lens
  return [
    snap.state.tick,
    snap.state.serial,
    view.layer,
    view.selected,
    view.subject,
    l.offsetX,
    l.offsetY,
    l.elevation,
    l.dive,
    view.brush.visible,
    view.radius,
    hidden,
    menu,
  ].join('/')
}
function frame(now: number) {
  requestAnimationFrame(frame)
  if (busy || manual || document.hidden || now - last < 1000 / q.target - 1) return
  studio.draw(now)
  // Draw only the model until the editor closes. The main camera is paused.
  if (menu === 'edit' && !resizePending) {
    last = now
    return
  }
  // Pausing also freezes water and foliage. Avoid resubmitting an identical
  // static scene, but keep menus responsive and preserve moving camera gestures.
  const l = view.lens,
    a = l.anchor,
    c = l.current
  if (
    !speed &&
    !benchmark &&
    !isHome &&
    !playback &&
    !watching &&
    !resizePending &&
    !l.director &&
    !l.orbit &&
    !l.space &&
    Math.abs(a.x - c.x) +
      Math.abs(a.z - c.z) +
      Math.abs(a.d - c.d) +
      Math.abs(a.tilt - c.tilt) +
      Math.abs(Math.sin((a.yaw - c.yaw) / 2)) <
      0.002 &&
    lastStatic === staticKey() &&
    view.lastPaint === view.layer
  )
    return
  lastStatic = !speed && !playback ? staticKey() : ''
  const ms = now - last,
    dt = Math.min(0.16, ms / 1000)
  last = now
  time += dt
  const light = benchmark?.run(ms, view, snap, setSpeed)
  // setSize clears WebGL's drawing buffer, so apply every resize before submission.
  if (auto.frame(ms, time, q) || resizePending) {
    view.resize(q)
    resizePending = false
  }
  if (playback) {
    review(dt)
    return
  }
  if (watching) followScene()
  view.draw(snap.state, q, dt, time, isHome ? 0 : speed, isHome, light)
  markers(view, snap.state, !hidden && !benchmark && !isHome)
  frames++
  if (now - lastHUD > 680) {
    fps = (frames * 1000) / (now - lastHUD)
    frames = 0
    lastHUD = now
    if (benchmark) {
      const bar = overlay.querySelector('progress')
      if (bar) {
        bar.value = benchmark.elapsed
        bar.previousElementSibling!.textContent = scenes[benchmark.index]
        bar.nextSibling!.textContent = Math.floor(benchmark.elapsed) + ' / ' + benchmark.duration + ' s'
      }
    } else {
      updateHUD()
      events()
      if (
        [
          'life',
          'family',
          'myth',
          'journal',
          'prototypes',
          'agenda',
          'legacy',
          'identity',
          'beliefs',
          'live',
          'civs',
          'ledger',
          'plot',
          'relations',
          'tracked',
          'person',
          'cabinet',
          'science',
          'line',
          'cosmos',
          'animal',
          'History',
          'intelligence',
          'site',
          'Intervene',
          'Observe',
          'society',
          'settlement',
          'chronicle',
          'speed',
        ].includes(menu) &&
        !panel.matches(':active')
      )
        drawPanel()
      if (
        snap.state.events.some(
          (e) =>
            e.id > seen &&
            (importance(e) >= 2 ||
              e.groups?.some((id) => snap.state.civic.societies.find((v) => v.id === id)?.tracked)),
        )
      )
        overlay.querySelector('[data-do=intelligence]')?.classList.add('ping')
    }
  }
  if (benchmark && benchmark.elapsed >= benchmark.duration) void finish(false).catch(fail)
}
async function boot() {
  writable = await claim()
  if (!writable && navigator.locks)
    throw Error(
      'This world is open in another Genesis tab. Close that tab and restart to keep one timeline.',
    )
  gpu = renderer(canvas, q.aa)
  if (q.mode === 'Auto' && gpu.capabilities.maxTextureSize < 4096) {
    auto.level = 1
    Object.assign(q, preset(1))
  }
  document.documentElement.style.setProperty('--size', String(q.scale))
  let state: State | undefined
  try {
    slots = await storage('list')
    // Only an active timeline can own elapsed time or an interrupted journey.
    const priority = (slot: Slot) =>
      slot.key === 'Active journey' ? 2 : slot.key === 'Autosave' ? 1 : 0
    slots.sort((a, b) => priority(b) - priority(a))
    if (writable)
      try {
        for (const slot of slots) await protect(slot)
      } catch {
        writable = false
        notify('Backup failed. Local writes disabled. Export your world.')
      }
    for (const slot of slots)
      try {
        state = validate(slot.state)
        if (writable) returning = slot.clock
        break
      } catch {
        notify('Invalid local save skipped')
      }
  } catch {
    notify('Local saves unavailable. Use export.')
  }
  started = !!state
  await start(state?.seed ?? DEFAULT, state)
  lastHUD = last
  if (import.meta.env.DEV) {
    Object.assign(window, {
      qa: {
        get view() {
          return view
        },
        get s() {
          return snap.state
        },
        q,
        start,
        action,
        open,
        inspectId,
        draw(h?: number) {
          manual = true
          view.draw(snap.state, q, 0.1, time, 1, isHome, h, true)
          markers(view, snap.state, !hidden && !isHome)
          updateHUD()
        },
        freeze() {
          manual = true
        },
        play() {
          last = performance.now()
          manual = false
        },
      },
    })
  }
  requestAnimationFrame(frame)
}
boot().catch(fail)
