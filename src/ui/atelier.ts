import { Scene, PerspectiveCamera, WebGLRenderer, DirectionalLight, HemisphereLight } from 'three'
import type { Person } from '../sim/age'
import { abilities, talents, scaleOfPerson, type Ability } from '../sim/ascension'
import { imprint, profile, type Profile, type Scope, targets } from '../sim/miracles'
import type { State } from '../sim/model'
import { editorFigure } from '../view/portrait'
import { btn, escapeHTML as esc, tool, icon } from './html'

const sections = ['Identity', 'Body', 'Mind', 'Gifts', 'Legacy'] as const
const labels: Record<string, string> = {
  shape: 'Build',
  skin: 'Skin tone',
  cloth: 'Garment',
  ageing: 'Ageing rate',
  lifespan: 'Lifespan',
  empathy: 'Compassion',
  vision: 'Curiosity',
  speed: 'Walking speed',
  memory: 'Recall',
  control: 'Control',
  affinity: 'Affinity',
  inheritance: 'Inheritance',
}
const groups = [
  ['age', 'hair', 'shape', 'skin', 'cloth'],
  ['height', 'width', 'strength', 'speed', 'endurance', 'health', 'recovery'],
  ['vision', 'empathy', 'courage', 'ambition', 'loyalty', 'sociability', 'memory', 'skill'],
  [],
  ['lifespan', 'ageing', 'inheritance', 'affinity', 'sensitivity', 'control'],
]
const show = (k: string, n: number) =>
  ['age', 'hair', 'lifespan', 'groups', 'wildlife', 'islands', 'prologue'].includes(k)
    ? Math.floor(n)
    : Math.round(n * 100) + '%'
export function field(k: string, title: string, value: number, min = 0, max = 1, step = 0.01) {
  return (
    '<label class="slider"><span>' +
    esc(title) +
    '</span><input type="range" data-parameter="' +
    k +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '"><output>' +
    show(k, value) +
    '</output></label>'
  )
}
export function checkBox(k: string, title: string, v: boolean) {
  return (
    '<label class="check">' +
    title +
    '<input type="checkbox" data-parameter="' +
    k +
    '" ' +
    (v ? 'checked' : '') +
    '></label>'
  )
}
export function options(k: string, title: string, v: string, values: readonly string[]) {
  return (
    '<label class="check">' +
    esc(title) +
    '<select data-parameter="' +
    k +
    '">' +
    values.map((x) => '<option ' + (x === v ? 'selected' : '') + '>' + esc(x) + '</option>').join('') +
    '</select></label>'
  )
}
export function tabs(items: string[], action: string, i: number) {
  return (
    '<div class="strips">' +
    items.map((x, j) => btn(action + ':' + j, x, undefined, j === i ? 'on' : '')).join('') +
    '</div>'
  )
}

let renderer: WebGLRenderer | undefined
export class Atelier {
  preview: Person
  data: Profile
  scope: Scope = 'person'
  tab = 0
  yaw = -0.23
  zoom = 1
  private rig?: ReturnType<typeof editorFigure>
  private scene = new Scene()
  private camera = new PerspectiveCamera(34, 1, 0.01, 10)
  private previous = 0
  private hair = -1
  constructor(
    readonly source: Person,
    inheritance: number,
    private wardrobe: number,
  ) {
    this.data = profile(source, inheritance)
    this.preview = structuredClone(source)
    const key = new DirectionalLight(0xffeed9, 2.1),
      rim = new DirectionalLight(0xa9ddff, 2.8)
    key.position.set(-2, 3, 3)
    rim.position.set(1, 3, -2)
    this.scene.add(new HemisphereLight(0xf1f8ff, 0x9a7378, 1.55), key, rim)
  }
  private read(k: string) {
    return k in talents
      ? this.data.values[k as keyof typeof talents]
      : Number(this.data[k as keyof Profile])
  }
  input(k: string, v: number | string | boolean) {
    if (k in talents) Object.assign(this.data.values, { [k]: v })
    else if (k === 'scope') this.scope = v as Scope
    else if (['name', 'auto', 'hidden', ...groups.flat()].includes(k))
      Object.assign(this.data, { [k]: v })
    this.update()
  }
  capability(index: number) {
    const factor = [1, 1.5, 2.4, 4][index]
    if (!factor) return
    for (const key of ['strength', 'speed', 'endurance', 'recovery'] as const)
      this.data.values[key] = Math.min(talents[key][1], factor)
    this.update()
  }
  toggle(a: Ability) {
    const d = this.data
    if (d.powers.includes(a)) d.powers = d.powers.filter((k) => k !== a)
    else {
      if (['Miniaturisation', 'Gigantism'].includes(a))
        d.powers = d.powers.filter((k) => !['Miniaturisation', 'Gigantism'].includes(k))
      d.powers.push(a)
    }
  }
  private update() {
    imprint(this.preview, this.data)
    const badge = document.querySelector('#lifescale')
    if (badge)
      badge.textContent =
        (scaleOfPerson(this.preview) * 1.84).toFixed(2) +
        ' m · ' +
        this.data.powers.length +
        (this.data.powers.length === 1 ? ' gift' : ' gifts')
  }
  render(s: State) {
    const d = this.data,
      n = targets(s, this.source, this.scope).length
    return (
      '<div class="atelier"><section class="model"><div id="portrait"></div><span class="turn">' +
      icon('Orbit') +
      ' Drag to turn</span><div class="zoom">' +
      tool('closer', 'Zoom in', 'Plus') +
      tool('further', 'Zoom out', 'Minus') +
      '</div><b id="lifescale"></b></section><section class="genes"><header><h2>Shape a life</h2>' +
      tool('close', 'Close', 'X') +
      '</header>' +
      tabs([...sections], 'edittab', this.tab) +
      '<div class="scroll">' +
      (this.tab === 0
        ? '<label class="check">Name<input data-parameter="name" maxlength="31" value="' +
          esc(d.name) +
          '"></label>'
        : '') +
      (this.tab === 3
        ? checkBox('auto', 'Use gifts independently', d.auto) +
          checkBox('hidden', 'Conceal from witnesses', d.hidden) +
          '<div class="powers">' +
          abilities
            .map((k, i) =>
              btn(
                'gift:' + i,
                k,
                d.powers.includes(k) ? 'Check' : 'Plus',
                d.powers.includes(k) ? 'charged' : '',
              ),
            )
            .join('') +
          '</div><p>Granting gifts enables magic. The first new gift manifests if its conditions are met.</p>'
        : '') +
      (this.tab === 1
        ? '<div class="row">' +
          ['Normal', 'Enhanced', 'Extreme', 'Supernatural']
            .map((v, i) => btn('bodyset:' + i, v))
            .join('') +
          '</div><p>Adjust strength, walking speed, endurance and recovery together. Gifts are separate.</p>'
        : '') +
      groups[this.tab]
        .map((k) => {
          const [min, max] =
            k === 'age'
              ? [18, Math.max(120, Math.ceil(this.read(k)))]
              : k === 'hair'
                ? [0, 3]
                : (talents[k as keyof typeof talents] ?? [0, 1])
          return field(
            k,
            labels[k] ?? k[0].toUpperCase() + k.slice(1),
            this.read(k),
            min,
            max,
            ['age', 'lifespan', 'hair'].includes(k) ? 1 : 0.01,
          )
        })
        .join('') +
      (this.tab === 4
        ? '<p>Immortality stops age-related death. Invulnerability protects against harm. Inheritance is rolled separately for each gift.</p>' +
          btn('experimentProfile', 'Use in Experiment Lab', 'FlaskConical')
        : '') +
      '</div><div class="commit">' +
      options('scope', 'Apply to', this.scope, ['person', 'family', 'bloodline', 'clan', 'world']) +
      btn('applyEdit', 'Apply · ' + n, 'Check', 'primary') +
      '</div></section></div>'
    )
  }
  mount() {
    const box = document.getElementById('portrait')
    if (!box) return
    renderer ??= new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    box.append(renderer.domElement)
    const start = { x: 0, yaw: this.yaw }
    box.onpointerdown = (e) => {
      box.setPointerCapture(e.pointerId)
      start.x = e.clientX
      start.yaw = this.yaw
    }
    box.onpointermove = (e) => {
      if (box.hasPointerCapture(e.pointerId)) this.yaw = start.yaw + (e.clientX - start.x) * 0.022
    }
    box.onwheel = (e) => {
      e.preventDefault()
      this.zoomBy(e.deltaY < 0 ? 1 : -1)
    }
    this.update()
    this.draw(performance.now(), true)
  }
  zoomBy(n: number) {
    this.zoom = Math.min(2.9, Math.max(0.8, this.zoom + n * 0.36))
  }
  draw(ms: number, force = false) {
    const box = document.getElementById('portrait')
    if (!renderer || !box || (!force && ms - this.previous < 40)) return
    const w = box.clientWidth,
      h = box.clientHeight
    if (!w || !h) return
    this.previous = ms
    if (!this.rig || this.hair !== this.preview.hair) {
      this.rig?.dispose()
      this.hair = this.preview.hair
      this.rig = editorFigure(this.preview, this.wardrobe)
      this.scene.add(this.rig.mesh)
    }
    const r = renderer.domElement
    const density = Math.min(1.65, devicePixelRatio)
    if (r.width !== Math.floor(w * density) || r.height !== Math.floor(h * density))
      renderer.setSize(w * density, h * density, false)
    this.camera.aspect = w / h
    this.camera.position.set(0, 1.14 + Math.min(0.48, (this.zoom - 1) * 0.36), 3.85 / this.zoom)
    this.camera.lookAt(0, 0.94 + Math.min(0.62, (this.zoom - 1) * 0.48), 0)
    this.camera.updateProjectionMatrix()
    this.rig.mesh.rotation.y = this.yaw
    this.rig.pose(ms / 1000)
    renderer.render(this.scene, this.camera)
  }
  dispose() {
    this.rig?.dispose()
    this.rig = undefined
    renderer?.domElement.remove()
  }
}
