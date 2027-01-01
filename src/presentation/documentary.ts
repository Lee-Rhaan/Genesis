import { scenes, type Scene } from './activity'
import { lookup } from '../sim/age'
import { readAgent } from '../sim/minds'
import { importance, population, stage } from '../sim/society'
import type { State } from '../sim/model'
import type { Lens } from '../view/camera'

// Choose at a shot boundary. A new story opens wide, then visits the activity
// if it is still happening. Never replay an expired action as live footage.
type Shot = {
  owner: number
  key: string
  score: number
  person?: number
  subject?: Scene
  event?: number
}
export class Documentary {
  recent: string[] = []
  next?: Shot
  active = ''
  lastTick = -1
  reset() {
    this.next = undefined
    this.recent = []
    this.active = ''
    this.lastTick = -1
  }
  select(s: State, l: Lens) {
    const all = l.interest === 'All',
      tracked = l.interest === 'Tracked'
    const eligible = (owner: number) => !tracked || lookup(s, owner)?.tracked
    const shots: Shot[] = []
    const rank = (shot: Shot) => {
      if (this.recent.includes(shot.key)) shot.score -= 32
      if (l.lastGroup === shot.owner) shot.score -= 6
      shots.push(shot)
    }
    for (const a of scenes(s)) {
      if (
        !(all || tracked || a.kind === l.interest || (l.interest === 'Space' && a.kind === 'Launch')) ||
        !eligible(a.owner)
      )
        continue
      const score = { Launch: 65, Conflict: 43, Exploration: 30, Construction: 20, Freight: 26 }[a.kind]
      rank({ owner: a.owner, subject: a, key: a.key, score: score + Math.floor(a.progress * 6) })
    }
    if (all || tracked || l.interest === 'People') {
      for (const g of s.civic.societies) {
        if (!population(g)) continue
        const p = s.age.polities[g.id]
        for (const c of p.people) {
          if (!c.mind || !readAgent(c, s.tick) || (!eligible(g.id) && !c.tracked)) continue
          const m = c.mind
          const score =
            (m.job === 'Teach' ? 39 : m.job === 'Build' ? 22 : m.job === 'Rest' ? 3 : 14) +
            (c.tracked ? 14 : 0) +
            (m.cargo > 0 ? 6 : 0)
          rank({ owner: g.id, key: 'resident:' + c.id, person: c.id, score })
        }
        if (!eligible(g.id)) continue
        const news = s.events.find(
          (e) => e.id > l.lastEvent && e.groups?.includes(g.id) && importance(e) >= 2,
        )
        rank({
          owner: g.id,
          key: 'town:' + g.id,
          event: news?.id,
          score: news ? 14 + 4 * importance(news) : 5,
        })
      }
    }
    const winner =
      shots.find((x) => this.next && x.key === this.next.key && x.owner === this.next.owner) ??
      shots.sort((a, b) => b.score - a.score)[0]
    return winner
  }
  cut(s: State, l: Lens, t: number) {
    if (l.shot === 0) this.reset()
    const theme = l.interest,
      followUp = this.next
    const q = this.select(s, l)
    this.next = undefined
    this.active = ''
    l.follow = l.watched = l.citizen = l.elevation = 0
    l.caption = ''
    l.nextCut = t + 12
    const g = q && lookup(s, q.owner)
    const a =
      s.animals.find((a) => a.tracked && theme === 'Tracked') ??
      s.animals.find((a) => a.action === 'Pursue') ??
      s.animals[l.shot % s.animals.length]
    const ocean = s.age.lines.filter((x) => x.family % 2 === 0 && x.count)
    const life = ocean[l.shot % ocean.length]
    const pauseForLife = theme === 'All' && !followUp && q?.score < 30 && l.shot % 6 === 4
    if (theme === 'Space' && !q && l.map.atlas) {
      l.globe(s.civic.societies.find((g) => s.age.polities[g.id]?.orbit) ?? l.map.lake)
      l.caption = Object.values(s.age.polities).reduce((n, p) => n + p.orbit, 0) + ' orbital relays'
    } else if (life && (theme === 'Oceans' || (pauseForLife && l.shot % 12 === 4))) {
      l.focus(life, 8, 0.09, 0.3)
      l.dive = true
      if (life.family === 4) l.elevation = Math.min(0, life.depth + 4.95)
      l.caption = life.name + ' · ' + life.count + ' in regional population'
    } else if (
      a &&
      (theme === 'Wildlife' ||
        pauseForLife ||
        (!q && theme === 'All') ||
        (!q && a.tracked && theme === 'Tracked'))
    ) {
      l.track(s, a.id, a.action === 'Herd')
      l.caption = a.kind + ' · ' + a.action
    } else if (q && g) {
      if (
        (q.subject || q.person) &&
        q.owner !== l.lastGroup &&
        followUp?.key !== q.key &&
        q.subject?.kind !== 'Launch' &&
        theme !== 'Conflict'
      ) {
        this.next = q
        l.watched = g.id
        l.focus(g, Math.min(87, 38 + g.plots.length * 0.56), 0.58, 0.58)
        l.caption =
          g.name +
          ' · ' +
          (s.age.polities[g.id].ledger?.specialism || stage(g)) +
          ' · ' +
          population(g) +
          ' people'
        l.nextCut = t + 4.8
      } else {
        this.recent.unshift(q.key)
        this.recent.length = Math.min(10, this.recent.length)
        if (q.person) {
          const c = s.age.polities[g.id].people.find((c) => c.id === q.person)!
          l.frameCitizen(s, c.id, readAgent(c, s.tick)!, 7.3)
          l.caption = c.name + ' · ' + c.mind!.goal
        } else if (q.subject) {
          this.active = q.key
          this.frame(l, q.subject, true)
          l.nextCut = t + 17
        } else {
          const e = s.events.find((e) => e.id === q.event)
          l.lastEvent = Math.max(l.lastEvent, e?.id ?? 0)
          l.focus(g, 38, 0.5, 0.82)
          l.watched = g.id
          l.caption = e ? 'Recorded · ' + e.text : g.name + ' · ' + g.priority
        }
      }
      l.lastGroup = g.id
    } else {
      l.focus(l.map.atlas?.continents[l.shot % 3]?.lake ?? l.map.lake, 185, 0.61)
      l.caption = theme === 'All' ? 'Regional survey' : 'No current subject · ' + theme
    }
    l.director = true
    l.shot++
  }
  frame(l: Lens, a: Scene, cut = false) {
    if (cut) l.focus(a, a.distance, 0.49, 0.44)
    l.anchor.x = a.x
    l.anchor.z = a.z
    l.anchor.d = a.distance
    l.elevation = a.lift
    l.caption = a.title + ' · ' + a.detail
  }
  update(s: State, l: Lens, t: number) {
    if (t >= l.nextCut) this.cut(s, l, t)
    if (!this.active || this.lastTick === s.tick) return
    this.lastTick = s.tick
    const a = scenes(s).find((q) => q.key === this.active)
    if (a) this.frame(l, a)
    else {
      this.active = ''
      const g = lookup(s, l.lastGroup)
      const record = s.age.polities[l.lastGroup]?.ledger?.entries[0]
      l.caption =
        (g?.name ?? '') +
        ' · ' +
        (record && s.tick - record.tick < 600 ? record.title : 'Activity ended')
      l.nextCut = t + 3
    }
  }
}
