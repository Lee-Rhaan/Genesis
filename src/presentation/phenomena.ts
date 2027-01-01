import type { State } from '../sim/model'
import { clamp, dist } from '../world/math'
import { lifeScene } from '../sim/lives'
import { locate } from '../sim/miracles'
import { scaleOfPerson } from '../sim/ascension'
import type { Scene } from './activity'

// A camera may only watch a live, rendered action. Expired records stay in history.
export function phenomena(s: State, out: Scene[]) {
  const r = s.age.realm
  for (const g of s.civic.societies) {
    const p = s.age.polities[g.id],
      k = p.kin
    if (k?.ceremony && k.ceremony.until > s.tick) {
      const q = k.ceremony
      out.push({
        ...q.site,
        owner: g.id,
        kind: 'Family',
        key: 'gather:' + g.id + ':' + q.since,
        title: q.activity,
        detail: p.people
          .filter((c) => q.pair.includes(c.id))
          .map((c) => c.name)
          .join(' & '),
        lift: 0,
        distance: 7,
        progress: clamp((s.tick - q.since) / (q.until - q.since)),
      })
    }
    for (const d of k?.graves ?? []) {
      if (!d.duration || d.sampled) continue
      const rising = ['Rising', 'Stirring'].includes(d.stage)
      const here = lifeScene(s, g).find((a) => a.grave === d.id && a.kind === 'Mourner') ?? d
      out.push({
        x: here.x,
        z: here.z,
        owner: g.id,
        kind: rising ? 'Magic' : 'Family',
        key: 'rites:' + d.id + ':' + d.death + ':' + Number(rising),
        title: d.name,
        detail: d.stage + ' · ' + g.name,
        lift: 0,
        distance: rising ? 6 : 10,
        progress: clamp((s.tick - d.since) / d.duration),
      })
    }
    for (const c of p.people) {
      const a = c.gift?.active
      if (!a || a.end <= s.tick || (c.gift?.hidden && !r.reveal)) continue
      const at = locate(s, c)
      const patient = a.patient && p.people.find((q) => q.id === a.patient)
      const other = patient ? locate(s, patient) : at
      out.push({
        x: (at.x + other.x) * 0.5,
        z: (at.z + other.z) * 0.5,
        owner: g.id,
        kind: 'Magic',
        key: 'gift:' + c.id + ':' + a.start,
        title: c.name + ' · ' + a.kind,
        detail:
          patient && a.before !== undefined
            ? patient.name + ' · ' + Math.round(a.before * 100) + '% → 100% health at treatment'
            : (c.gift?.last ?? ''),
        lift: (c.gift?.body?.lift ?? 0) + scaleOfPerson(c) - 1,
        distance: Math.max(6, 6 * scaleOfPerson(c), dist(at, other) * 1.2),
        progress: clamp((s.tick - a.start) / (a.end - a.start)),
      })
    }
  }
  for (const q of r.myth.signs ?? []) {
    if (q.until <= s.tick) continue
    const c = s.age.polities[q.group]?.people.find((c) => c.id === q.actor)
    if (!c) continue
    const sky = q.kind !== 'Dream',
      p = sky ? q : locate(s, c)
    out.push({
      kind: 'Magic',
      key: 'sign:' + q.id,
      owner: q.group,
      x: p.x,
      z: p.z,
      title: q.kind,
      detail: c.name,
      distance: sky ? 21 : 5,
      lift: sky ? 4.9 : (c.gift?.body?.lift ?? 0),
      progress: clamp((s.tick - q.since) / (q.until - q.since)),
    })
  }
  for (const q of r.myth.scenes) {
    if (q.until <= s.tick || !s.age.polities[q.group]) continue
    const actor = s.age.polities[q.group].people.find((c) => c.id === q.actor)
    if (!actor) continue
    const pos = locate(s, actor)
    out.push({
      x: pos.x,
      z: pos.z,
      owner: q.group,
      kind: 'Magic',
      key: 'myth:' + q.id,
      title: actor.name + ' · ' + q.kind,
      detail: r.myth.studies.find((d) => d.person === actor.id)?.discipline ?? actor.goal,
      lift: 0,
      distance: 8,
      progress: clamp((s.tick - q.since) / (q.until - q.since)),
    })
  }
}
