import type { Person } from '../sim/age'
import type { LifeMark } from '../sim/lives'
import { locate } from '../sim/miracles'
import { readAgent } from '../sim/minds'
import type { State } from '../sim/model'
import type { Society } from '../sim/society'
import { mythPose } from '../sim/traditions'
import type { Intent } from './gesture'
import { type Form, form } from './portrait'

export interface Character {
  member: number
  human?: Person
  mode: Form
}
export function activeForm(c: Person, tick: number): Form {
  const active = c.gift?.active
  return active && active.start <= tick && tick < active.end && active.kind === 'Invisibility'
    ? form.invisible
    : form.living
}
export function kinPose(mark: LifeMark, burial = false): Intent {
  const { moving } = mark
  if (mark.kind === 'Partner' && mark.action === 'Wedding gathering')
    return {
      x: mark.x,
      z: mark.z,
      yaw: mark.heading,
      moving: false,
      working: true,
      carrying: false,
      job: 'Vows',
      vow: mark.progress,
    }
  const job =
    mark.kind === 'Partner' && (mark.action.startsWith('Welcome ') || mark.action.includes('care'))
      ? 'Care'
      : mark.kind === 'Mourner' && burial
        ? 'Burial'
        : mark.kind === 'Undead' && mark.action.toLowerCase().includes('ris')
          ? 'Rise'
          : mark.kind
  return { x: mark.x, z: mark.z, yaw: mark.heading, moving, working: !moving, carrying: false, job }
}
// Exactly one pose per named subject, in precedence order. Replaying a mark
// never creates another labourer or applies a second outcome.
export function assignment(
  s: State,
  g: Society,
  c: Person,
  tick: number,
  mark?: LifeMark,
): Intent & { blocked?: boolean } {
  const body = c.gift?.body
  const effect = c.gift?.active
  const casting = !!effect && effect.start <= s.tick && effect.end > s.tick
  if (body) {
    const airborne = body.lift > 0.09
    return {
      ...body,
      airborne,
      carrying: false,
      working: casting && !body.moving,
      job: airborne ? 'Fly' : casting ? 'Cast' : 'Possessed',
    }
  }
  if (mark)
    return kinPose(
      mark,
      mark.kind === 'Mourner' &&
        s.age.polities[g.id].kin?.graves.find((b) => b.id === mark.grave)?.stage === 'Burial',
    )
  const social = mythPose(s, c.id, tick)
  if (social) return social
  const a = readAgent(c, tick)
  if (casting && effect?.patient && !a?.carrying) {
    const patient = s.age.polities[g.id].people.find((p) => p.id === effect.patient)
    if (patient) {
      const to = locate(s, patient)
      const at = a ?? locate(s, c)
      return {
        x: at.x,
        z: at.z,
        moving: !!a?.moving,
        carrying: false,
        working: true,
        yaw: a?.moving ? a.yaw : Math.atan2(to.x - at.x, to.z - at.z),
        job: 'Cast',
      }
    }
  }
  if (a) {
    if (casting && !a.moving && !a.carrying) return { ...a, working: true, job: 'Cast' }
    return a
  }
  const yaw = c.id * 2.39
  return {
    x: g.x + Math.sin(yaw) * 0.65,
    z: g.z + Math.cos(yaw) * 0.65,
    yaw,
    moving: false,
    carrying: false,
    working: casting,
    job: casting ? 'Cast' : 'Rest',
  }
}
