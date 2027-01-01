import { layers } from '../view/ground'
import type { View } from '../view/scene'
import type { State } from '../sim/model'
import { population } from '../sim/society'
import { emblem, hex } from './civil'

export function markers(view: View, s: State, visible: boolean) {
  const parent = document.getElementById('names')!
  const l = view.lens
  const story = document.getElementById('story')!
  const caption = visible ? (l.director ? l.caption : view.layer ? layers[view.layer] : '') : ''
  if (story.textContent !== caption) story.textContent = caption
  if (!visible || (!l.space && l.current.d < 48)) {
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
