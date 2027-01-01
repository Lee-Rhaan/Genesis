import { observationTypes } from '../sim/goals'
import { abilities, scaleOfPerson } from '../sim/ascension'
import { lookup } from '../sim/age'
import { objects } from '../sim/traditions'
import { actor, locate, targets, type Intervention, validProfile } from '../sim/miracles'
import type { State } from '../sim/model'
import { initial, validScenario, type Scenario } from '../sim/scenario'
import { capability } from '../sim/urban'
import type { View } from '../view/scene'
import type { Command } from '../sim/worker'
import { download } from '../storage'
import { Atelier } from './atelier'
import { experiments, guiding, journal, laws, lifePanel, powers, toolkit } from './ascension'
import { mythPanel } from './myth'
import { familyPanel } from './family'
import { head } from './panels'
import { btn } from './html'

interface Client {
  view: View
  s: State
  menu: string
  home: boolean
  speed: number
  post: (cmd: Command) => void
  open: (menu: string) => void
  enter: (d: Scenario) => Promise<boolean>
  remember: () => void
  notify: (text: string) => void
  speedTo: (n: number) => void
}
export class Studio {
  private editor?: Atelier
  private savedRate = 0
  private shelf = 0
  private story = initial(0)
  private page = 0
  private flying = false
  private running = false
  private position = { x: 0, z: 0 }
  private tick = 0
  private last = 0
  pilot = 0
  tab = ''
  private control?: ReturnType<typeof setInterval>
  private keys = new Set<string>()
  constructor(
    private panel: HTMLElement,
    private client: () => Client,
  ) {
    panel.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement,
        key = el.dataset.parameter
      if (!key) return
      const { menu } = this.client()
      const x =
        el.type === 'range' || el.type === 'number'
          ? el.valueAsNumber
          : el.type === 'checkbox'
            ? el.checked
            : el.value
      if (el.type === 'range')
        el.parentElement!.querySelector('output')!.textContent =
          el.step === '1' ? String(x) : Math.round(Number(x) * 100) + '%'
      if (menu === 'edit' && this.editor) {
        this.editor.input(key, x)
        if (key === 'scope') this.mount()
      }
      if (menu === 'lab') {
        if (key === 'objective')
          this.story.objective = (observationTypes as readonly string[]).indexOf(String(x))
        else if (key === 'starter') this.story.powers = abilities.filter((a) => a === x)
        else Object.assign(this.story, { [key]: x })
      }
    })
    const key = (e: KeyboardEvent) => {
      if (!this.pilot || !['w', 'a', 's', 'd'].includes(e.key)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.type === 'keydown') this.keys.add(e.key)
      else this.keys.delete(e.key)
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('keyup', key, true)
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.position = { x: 0, z: 0 }
    })
  }
  reset() {
    this.editor?.dispose()
    this.editor = undefined
    this.pilot = 0
    clearInterval(this.control)
    this.keys.clear()
    this.position = { x: 0, z: 0 }
  }
  leave(name: string) {
    if (this.editor && name !== 'edit') {
      this.editor.dispose()
      this.editor = undefined
      if (this.savedRate) this.client().speedTo(this.savedRate)
    }
  }
  pilotHud(s: State) {
    const c = actor(s, this.pilot)
    return c ? guiding(c, this.flying, this.running) : ''
  }
  mount() {
    const { s, home, menu, view } = this.client()
    const markup = this.render(s, home, menu, view)
    if (!markup) return
    this.panel.innerHTML = markup
    if (menu === 'edit') this.editor?.mount()
  }
  draw(ms: number) {
    this.editor?.draw(ms)
    if (this.pilot && ms - this.last > 360) {
      const { s, open } = this.client()
      if (!actor(s, this.pilot)) {
        this.reset()
        open('')
      }
      this.last = ms
    }
  }
  render(s: State, home: boolean, menu: string, v: View) {
    const c =
      actor(s, v.item) ||
      actor(s, s.age.realm.focus) ||
      s.age.polities[v.subject]?.people[0] ||
      Object.values(s.age.polities).flatMap((p) => p.people)[0]
    switch (menu) {
      case 'edit':
        return this.editor?.render(s)
      case 'life':
        return lifePanel(s, v.subject)
      case 'creator':
        return toolkit(s, c, this.shelf)
      case 'journal':
        return journal(s, home, c)
      case 'lab':
        return experiments(this.story, this.page)
      case 'laws':
        return laws(s)
      case 'family':
        return familyPanel(s, v.item, this.tab)
      case 'myth':
        return head('The unseen') + mythPanel(s, this.tab, v.item)
      case 'castMenu':
        return head('Invoke a gift') + (c ? powers(c) : '') + btn('close', 'Return')
    }
  }
  private steer() {
    const stick = document.getElementById('stick')
    if (!stick) return
    const read = (e: PointerEvent) => {
      const b = stick.getBoundingClientRect(),
        x = e.clientX - b.x - b.width / 2,
        z = e.clientY - b.y - b.height / 2
      const den = Math.max(30, Math.hypot(x, z))
      this.position = { x: x / den, z: z / den }
      stick.querySelector('i')!.style.transform =
        'translate(' + (30 * x) / den + 'px,' + (30 * z) / den + 'px)'
    }
    stick.onpointerdown = (e) => {
      stick.setPointerCapture(e.pointerId)
      read(e)
    }
    stick.onpointermove = (e) => {
      if (stick.hasPointerCapture(e.pointerId)) read(e)
    }
    stick.onlostpointercapture = () => {
      this.position = { x: 0, z: 0 }
      stick.querySelector('i')!.style.transform = ''
    }
  }
  bind() {
    if (this.pilot) this.steer()
  }
  private guide() {
    clearInterval(this.control)
    this.control = setInterval(() => {
      if (document.hidden || !this.pilot) return
      const { view, post, menu, s } = this.client()
      if (menu) return
      const l = view.lens,
        yaw = l.anchor.yaw
      const x = this.position.x + Number(this.keys.has('d')) - Number(this.keys.has('a'))
      const z = this.position.z + Number(this.keys.has('s')) - Number(this.keys.has('w'))
      const c = actor(s, this.pilot),
        b = c?.gift?.body
      if (!c) return
      l.citizen = c.id
      if (!x && !z && !b?.moving && (!b || (this.flying && b.lift >= 15) || (!this.flying && !b.lift)))
        return
      if (performance.now() - this.tick < 45) return
      this.tick = performance.now()
      post({
        steer: {
          id: this.pilot,
          x: x * Math.cos(yaw) + z * Math.sin(yaw),
          z: z * Math.cos(yaw) - x * Math.sin(yaw),
          run: this.running,
          fly: this.flying,
        },
      })
    }, 55)
  }
  private focus(id: number) {
    const { s, view } = this.client()
    const c = actor(s, id)
    if (!c) return
    view.subject = c.home
    view.item = c.id
    view.lens.stop()
    view.lens.frameCitizen(s, id, locate(s, c), Math.max(3.2, 4.1 * scaleOfPerson(c)))
    view.layer = view.selected = 0
  }
  refresh() {
    const { view, menu, open, s } = this.client()
    if (menu === 'person') open(menu)
    if (
      menu === 'creator' ||
      menu === 'journal' ||
      menu === 'family' ||
      menu === 'myth' ||
      menu === 'life'
    )
      this.mount()
    if (view.lens.citizen && actor(s, view.lens.citizen) && !this.pilot) this.focus(view.lens.citizen)
    if (this.pilot && menu === 'castMenu') open('')
  }
  async handle(key: string) {
    const [cmd, a, b] = key.split(':'),
      id = Number(a)
    const { s, post, open, remember, notify, speedTo, speed, view, enter, menu } = this.client()
    const c = actor(s, id)
    const send = (op: Intervention['op'], value?: string) => post({ act: { op, id, value } })
    if (cmd === 'visit' && a?.trim() && b?.trim() && Number.isFinite(id) && Number.isFinite(Number(b))) {
      remember()
      view.lens.stop()
      view.lens.focus({ x: id, z: Number(b) }, 10, 0.43)
      open('')
      return true
    }
    switch (cmd) {
      case 'life':
      case 'creator':
      case 'lab':
      case 'journal':
      case 'laws':
      case 'castMenu':
        if (menu !== cmd) remember()
        if (cmd === 'life' && id) view.subject = id
        if (cmd === 'creator' && c) view.item = id
        if (cmd === 'lab') this.page = 0
        open(cmd)
        break
      case 'kin':
      case 'family':
      case 'myth': {
        if (menu !== 'family' && menu !== 'myth') remember()
        this.tab = cmd === 'myth' ? a : cmd === 'kin' ? 'kin' : b
        view.item = cmd === 'myth' ? Number(b) || 0 : id || 0
        if (this.tab === 'grave') {
          const grave = Object.values(s.age.polities)
            .flatMap((g) => g.kin?.graves ?? [])
            .find((d) => d.id === id)
          if (grave) {
            view.lens.stop()
            view.lens.focus(grave, 8, 0.4)
          }
        }
        open(cmd === 'myth' ? 'myth' : 'family')
        break
      }
      case 'edit': {
        if (!c) {
          notify('Choose a living adult')
          break
        }
        remember()
        const level = capability(s, lookup(s, c.home)!)
        this.savedRate = speed
        speedTo(0)
        this.editor = new Atelier(
          c,
          s.age.realm.inheritance,
          level >= 7 ? 3 : level >= 6 ? 2 : level >= 3 ? 1 : 0,
        )
        open('edit')
        break
      }
      case 'closer':
      case 'further':
        this.editor?.zoomBy(cmd === 'closer' ? 1 : -1)
        break
      case 'edittab':
        if (this.editor) {
          this.editor.tab = id
          this.mount()
        }
        break
      case 'bodyset':
        if (this.editor) {
          this.editor.capability(id)
          this.mount()
        }
        break
      case 'gift':
        if (this.editor) {
          const scroll = this.panel.querySelector('.scroll')!.scrollTop
          this.editor.toggle(abilities[id])
          this.mount()
          this.panel.querySelector('.scroll')!.scrollTop = scroll
        }
        break
      case 'applyEdit': {
        const editor = this.editor
        if (!editor || !validProfile(editor.data)) {
          notify('Check age and use letters, spaces or hyphens in names')
          break
        }
        const n = targets(s, editor.source, editor.scope).length
        if (
          n > 1 &&
          !confirm(
            'Replace traits and powers for ' +
              n +
              ' named adults? Only the selected resident can change name and age.',
          )
        )
          break
        post({ act: { id: editor.source.id, op: 'edit', profile: editor.data, scope: editor.scope } })
        this.shelf = 0
        this.focus(editor.source.id)
        open('creator')
        break
      }
      case 'applyLaws': {
        const laws = { ...s.age.realm }
        for (const el of this.panel.querySelectorAll<HTMLInputElement>('[data-parameter]'))
          Object.assign(laws, {
            [el.dataset.parameter!]: el.type === 'checkbox' ? el.checked : el.valueAsNumber,
          })
        const { magic, undead, spirits, inheritance, rarity, reveal, abundance } = laws
        post({
          act: {
            op: 'laws',
            id: 0,
            laws: { magic, undead, spirits, inheritance, rarity, reveal, abundance },
          },
        })
        open('creator')
        break
      }
      case 'beginGoal':
      case 'removeGoal': {
        const selector = this.panel.querySelector<HTMLSelectElement>('[data-parameter="objective"]')
        const amount = this.panel.querySelector<HTMLInputElement>('[data-parameter="target"]')
        const kind =
          cmd === 'removeGoal'
            ? -1
            : (observationTypes as readonly string[]).indexOf(selector?.value ?? '')
        if (cmd === 'beginGoal' && kind === -1) break
        post({ act: { op: 'objective', id, objective: { kind, target: amount?.valueAsNumber ?? 1 } } })
        break
      }
      case 'shelf':
        this.shelf = id
        this.panel.scrollTop = 0
        this.mount()
        break
      case 'sign':
        send('sign', b === 'sky' ? 'Sky sign' : 'Dream')
        if (c) {
          view.lens.stop()
          view.lens.focus(locate(s, c), b === 'sky' ? 21 : 5, 0.16)
          view.lens.elevation = b === 'sky' ? 4.9 : (c.gift?.body?.lift ?? 0)
        }
        break
      case 'cast':
        send('cast', abilities[Number(b)])
        if (!this.pilot) this.focus(id)
        break
      case 'death':
        if (c && confirm('End ' + c.name + '’s life and begin mourning?')) {
          send('death')
          this.tab = 'grave'
          view.item = id
          view.lens.stop()
          open('family')
        }
        break
      case 'return':
        send('return', b)
        break
      case 'reply':
        send('answer', b)
        break
      case 'clone':
      case 'promote':
        send(cmd)
        break
      case 'relic':
        send('relic', objects[Number(b)])
        break
      case 'possess':
        if (c) {
          this.pilot = id
          this.flying = this.running = false
          send('possess')
          this.focus(id)
          speedTo(1)
          open('')
          this.guide()
        }
        break
      case 'fly':
        this.flying = !this.flying
        open('')
        break
      case 'stride':
        this.running = !this.running
        open('')
        break
      case 'talk':
        post({ act: { id: this.pilot, op: 'talk' } })
        break
      case 'releaseControl': {
        const person = this.pilot
        if (!person) return false
        this.reset()
        post({ act: { op: 'release', id: person } })
        open('person')
        break
      }
      case 'presetStory':
        this.story = initial(id, this.story.seed)
        this.mount()
        break
      case 'storytab':
        this.page = id
        this.mount()
        break
      case 'beginStory':
        if (!validScenario(this.story)) {
          notify('Check the experiment values and seed')
          break
        }
        if (!(await enter(this.story))) break
        this.focus(this.client().s.age.realm.focus)
        Object.assign(this.client().view.lens.current, this.client().view.lens.anchor)
        open(this.story.preset === 2 || !this.client().s.age.realm.focus ? 'life' : 'person')
        break
      case 'experimentProfile': {
        if (!this.editor || !validProfile(this.editor.data)) {
          notify('Check the profile values')
          break
        }
        const template = structuredClone(this.editor.data)
        this.story = { ...initial(15, s.seed), magic: !!template.powers.length, profile: template }
        this.page = 2
        open('lab')
        break
      }
      case 'forgetProfile':
        delete this.story.profile
        this.mount()
        break
      case 'saveStory':
        if (validScenario(this.story)) download('Genesis-experiment.json', this.story)
        else notify('Invalid experiment settings')
        break
      case 'readStory': {
        const read = document.createElement('input')
        read.type = 'file'
        read.accept = '.json'
        read.onchange = async () => {
          try {
            const file = read.files?.[0]
            if (!file || file.size > 32768) throw Error()
            const story = JSON.parse(await file.text())
            if (!validScenario(story)) throw Error()
            this.story = story
            this.mount()
          } catch {
            notify('Invalid experiment file')
          }
        }
        read.click()
        break
      }
      default:
        return false
    }
    return true
  }
}
