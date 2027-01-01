import type { State } from '../sim/model'
import { offWorldBalance } from '../sim/outpost'
import { population } from '../sim/society'
import { layers } from '../view/ground'
import type { View } from '../view/scene'
import { emblem, hex } from './civil'

export function markers(view: View, s: State, visible: boolean) {
  const parent = document.getElementById('names')!
  const l = view.lens
  const story = document.getElementById('story')!
  const caption = visible
    ? l.director || l.citizen
      ? l.caption
      : view.layer
        ? layers[view.layer]
        : ''
    : ''
  if (story.textContent !== caption) story.textContent = caption
  const moon = document.getElementById('ia')!
  const show = visible && l.space && innerWidth / innerHeight > 1.35 && l.globeScale < 1.11
  if (show) {
    moon.style.left = innerWidth * 0.5 + 1.36 * 0.411 * innerHeight * l.globeScale + 'px'
    moon.style.top = innerHeight * (0.5 - 0.33 * 0.411 * l.globeScale) + 'px'
    const world = offWorldBalance(s)
    const name =
      s.age.universe.moon +
      (world.people ? ' · ' + world.people : '') +
      (s.age.universe.site?.journeys.some((m) => m.base?.flight) ? ' · Transfer' : '') +
      (s.age.universe.site?.journeys.some((m) => m.launch && !m.arrival) ? ' · In flight' : '')
    if (moon.textContent !== name) moon.textContent = name
  }
  moon.hidden = !show
  if (!visible || (!l.space && (l.citizen || l.current.d < 48))) {
    if (parent.childElementCount) parent.replaceChildren()
    return
  }
  const used: { x: number; y: number }[] = []
  for (const g of s.civic.societies) {
    const p = view.project(g)
    if (
      !population(g) ||
      !p ||
      p.y < 98 ||
      p.y > innerHeight - 52 ||
      p.x < 44 ||
      p.x > innerWidth - 44 ||
      used.some((a) => Math.abs(a.x - p.x) < 105 && Math.abs(a.y - p.y) < 42)
    )
      continue
    let b = parent.children[used.length] as HTMLButtonElement
    if (!b) {
      b = document.createElement('button')
      parent.append(b)
    }
    const key = 'society:' + g.id
    if (b.dataset.do !== key || b.dataset.count !== String(population(g))) {
      b.dataset.do = key
      b.dataset.count = String(population(g))
      b.style.color = hex(g)
      b.innerHTML = emblem(g) + g.name + ' <b>' + population(g) + '</b>'
    }
    b.style.left = p.x + 'px'
    b.style.top = p.y - 13 + 'px'
    used.push(p)
  }
  while (parent.childElementCount > used.length) parent.lastElementChild!.remove()
}
