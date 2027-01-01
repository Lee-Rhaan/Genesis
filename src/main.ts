import {Receiver,type Packet} from './sim/updates'
import './ui/style.css'
import './ui/home.css'
import './ui/observation.css'
import './ui/panels.css'
import './ui/responsive.css'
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
const auto = new Auto()
let view: View, gpu: ReturnType<typeof renderer>, worker: Worker, snap: Snapshot
let isHome = true,
  started = false,
  hidden = false,
  busy = false,
  manual = false,
  resizePending = false,
  speed = 1,
  resume = 1,
  seen = 0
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
function setSpeed(n: number) {
  if (n) resume = n
  speed = n
  post({ speed: isHome || document.hidden ? 0 : speed })
  drawHUD()
}
async function start(seed: number, load?: State, change?: Change) {
  busy = true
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
    worker.onerror = (e) => {
      clearTimeout(timeout)
      fail(e.message)
      reject(e.message)
    }
    const receiver=new Receiver()
    worker.onmessage = ({ data }: MessageEvent<Packet>) => {
      clearTimeout(timeout)
      snap = receiver.merge(data)
      post({ ack: true })
      resolve()
    }
    post({ seed, load, change, point: { x: 0, z: 0 } })
  })
  if (!view || view.map.seed !== seed || JSON.stringify(view.map.config)!==JSON.stringify(snap.state.config)) {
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
  view.farPoints.clear()
  view.selected = selected = 0
  view.layer = 0
  view.lastBatch = -1
  view.resize(q)
  seen = 0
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
  overlay.innerHTML = benchmark
    ? `<div class="benchmark"><span>${scenes[benchmark.index] || 'Benchmark'}</span><progress max="${benchmark.duration}" value="${benchmark.elapsed}"></progress>${Math.floor(benchmark.elapsed)} / ${benchmark.duration} s${btn('stop', 'Stop')}</div>`
    : isHome
      ? home(s.seed, started)
      : hud(
          speed,
          hidden,
          menu === 'Layers' || menu === 'History' || menu === 'Intervene' ? menu : 'Observe',
          view.lens.director,
          s.serial > seen,
        )
  updateHUD()
  drawPanel()
}
function updateHUD() {
  const s = snap.state
  if ($('time'))
    $('time').textContent =
      stamp(seconds(s)) +
      (speed > 1 && snap.tps < speed * 9 ? ' · ' + (snap.tps / 10).toFixed(1) + '×' : '')
  if ($('location'))
    $('location').textContent = view.lens.director
      ? 'Director'
      : view.lens.follow
        ? 'Following #' + view.lens.follow
        : view.lens.current.d > 200
          ? 'Island overview'
          : view.map.biome(view.lens.center.x, view.lens.center.z)
  $('status').textContent =
    q.diagnostics && !hidden
      ? `WebGL 2 · ${fps.toFixed(1)} fps · ${gpu.domElement.width}×${gpu.domElement.height}
${view.visible}/${s.animals.length} animals · ${gpu.info.render.calls} draws
${snap.ms.toFixed(2)} ms/tick · ${(snap.tps / 10).toFixed(1)}×`
      : ''
}
function open(name: string) {
  menu = name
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
    if (!old) panel.append(node)
    else if (!old.isEqualNode(node)) {
      if (old instanceof HTMLDetailsElement && node instanceof HTMLDetailsElement) node.open = old.open
      old.replaceWith(node)
    }
  }
}
function drawPanel() {
  panel.hidden = !menu || !!benchmark
  if (panel.hidden) return
  const scroll = panel.scrollTop
  if (menu === 'intelligence') seen = snap.state.serial
  panel.toggleAttribute(
    'data-full',
    isHome ||
      [
        'settings',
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
      ].includes(menu),
  )
  patchPanel(menuContents(menu, { view, q, point, speed, slots, snap, report, selected }))
  panel.scrollTop = scroll
}
async function save(key: string) {
  if (benchmark || busy || !started) return
  await storage('put', key, snap.state)
}
async function replace(seed: number, state?: State, reset = false) {
  if (started) await save('Recovery')
  started = true
  isHome = false
  speed = 1
  await start(seed, state, reset ? 'Reset' : undefined)
  await save('Autosave')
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
  const l = view.lens,
    s = snap.state
  switch (cmd) {
    case 'enter':
      started = true
      isHome = false
      l.overview()
      open('')
      setSpeed(speed)
      break
    case 'home':
      await save('Autosave')
      isHome = true
      l.stop()
      post({ speed: 0 })
      open('')
      break
    case 'close':
      view.selected = 0
      open('')
      break
    case 'pause':
      setSpeed(speed ? 0 : resume)
      break
    case 'speed':
      if (!arg) open('speed')
      else {
        setSpeed(id)
        open('')
      }
      break
    case 'overview':
      l.overview()
      view.selected = 0
      open('')
      break
    case 'director': {
      const enabled = !l.director
      l.stop()
      l.director = enabled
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
      view.layer = id
      view.lastBatch = -1
      drawPanel()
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
        if (event.ids[0]) inspectId(event.ids[0], false)
        else open('')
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
      post({ change: cmd === 'restore' ? 'Restore vegetation' : (arg as Change), point: p })
      open('')
      notify('Intervention recorded')
      break
    }
    case 'reset':
      if (confirm('Reset this world? A Recovery save will be kept.'))
        await replace(s.seed, undefined, true)
      break
    case 'defaultSeed':
    case 'shuffle':
      ;($('seed') as HTMLInputElement).value = String(
        cmd === 'shuffle' ? crypto.getRandomValues(new Uint32Array(1))[0] : DEFAULT,
      )
      break
    case 'new': {
      const seed = ($('seed') as HTMLInputElement).valueAsNumber
      if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
        notify('Enter a whole number from 0 to 4294967295')
        break
      }
      await replace(seed)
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
          const state = validate(JSON.parse(await file.text()))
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
  if (!k) return
  if (k === 'mode') {
    q.mode = input.value
    if (q.mode !== 'Custom') {
      auto.level = q.mode === 'Auto' ? 2 : tiers.indexOf(q.mode)
      Object.assign(q, preset(auto.level))
    }
  } else {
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
    if (benchmark || isHome || busy) return
    view.lens.director = false
    const hit = view.pick(x, y)
    if (hit.id) {
      inspectId(hit.id, focus || context)
      if (focus) view.lens.track(snap.state, hit.id)
    } else if (hit.point) {
      view.selected = 0
      point = { x: hit.point.x, z: hit.point.z }
      if (focus) {
        view.lens.stop()
        view.lens.focus(point, 18, 0.47)
        open('')
      } else open(context ? 'camera' : 'site')
    }
  },
)
function backgroundSave() {
  save('Autosave').catch(() => notify('Autosave unavailable. Export your world.'))
}
setInterval(() => {
  if (!isHome) backgroundSave()
}, 60000)
document.addEventListener('visibilitychange', () => {
  if (!worker || busy) return
  post({ speed: document.hidden || isHome ? 0 : speed })
  if (document.hidden) backgroundSave()
  last = performance.now()
})
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  losses++
  backgroundSave()
  fail('Graphics context lost. Restart to recover.')
})
window.addEventListener('error', (e) => fail(e.message))
function frame(now: number) {
  requestAnimationFrame(frame)
  if (busy || manual || document.hidden || now - last < 1000 / q.target - 1) return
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
  view.draw(snap.state, q, dt, time, isHome ? 0 : speed, isHome, light)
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
      if (
        ['animal', 'History', 'intelligence', 'site', 'Intervene'].includes(menu) &&
        !panel.matches(':active')
      )
        drawPanel()
      if (snap.state.serial > seen)
        overlay.querySelector('[data-do=intelligence]')?.classList.add('ping')
    }
  }
  if (benchmark && benchmark.elapsed >= benchmark.duration) void finish(false).catch(fail)
}
async function boot() {
  gpu = renderer(canvas, q.aa)
  if (q.mode === 'Auto' && gpu.capabilities.maxTextureSize < 4096) {
    auto.level = 1
    Object.assign(q, preset(1))
  }
  document.documentElement.style.setProperty('--size', String(q.scale))
  let state: State | undefined
  try {
    slots = await storage('list')
    for (const slot of slots)
      try {
        state = validate(slot.state)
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
        action,
        open,
        inspectId,
        draw(h?: number) {
          manual = true
          view.draw(snap.state, q, 0.1, time, 1, isHome, h, true)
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
