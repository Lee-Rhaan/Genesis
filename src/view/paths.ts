import { complete, type Society } from '../sim/society'
import { pitch, type streets } from '../sim/streets'
export { streets, network } from '../sim/streets'
export function activity(
  g: Society,
  net: ReturnType<typeof streets>,
  i: number,
  t: number,
  role?: string,
) {
  const sites = g.plots
  const build = sites.findIndex((b) => !complete(b)),
    farm = sites.findIndex((b) => b.kind === 'Field' && complete(b))
  const store = Math.max(
    0,
    sites.findIndex((b) => b.kind === 'Granary' && complete(b)),
  )
  const choice = (i * 17 + g.id * 11) % Math.max(1, g.adults)
  const duty =
    role === 'Speaker'
      ? 'Hall'
      : role === 'Merchant'
        ? 'Market'
        : role === 'Naturalist'
          ? 'School'
          : role === 'Navigator'
            ? 'Observatory'
            : ''
  const office = sites.findIndex((b) => b.kind === duty && complete(b))
  const job =
    office >= 0
      ? role!
      : build >= 0 && g.tasks[2] && (choice < g.tasks[2] || i === 0 || role === 'Builder')
        ? 'Build'
        : farm >= 0 && g.tasks[3] && (choice < g.tasks[2] + g.tasks[3] || i === 1 || role === 'Farmer')
          ? 'Farm'
          : choice % 2
            ? 'Supply'
            : 'Gather'
  const target =
    office >= 0
      ? office
      : job === 'Build'
        ? build
        : job === 'Farm'
          ? farm
          : sites.length > 1
            ? 1 + ((i * 7 + g.id) % (sites.length - 1))
            : 0
  let route = net.route(store, target)
  if (route.length < 2 && sites.length > 1) route = net.route(0, target)
  const waiting = route.length < 2
  const offset = i * 2.399 + g.id,
    speed = 1.33 + 0.17 * Math.sin(i * 54)
  const fallback = net.doors[target] ?? net.doors[0]
  if (!fallback && sites.length) return
  const length = Math.max(0, route.length - 1) * pitch,
    cycle = Math.max(1, 2 * length + 7 + (i % 6))
  const clock = (t * speed + offset * 3.73) % cycle,
    back = clock >= length + 4
  const move = !waiting && (back ? clock < 2 * length + 4 : clock < length)
  const step = Math.max(0, Math.min(back ? 2 * length + 4 - clock : clock, length)) / pitch
  const j = Math.floor(step),
    u = step - j
  const a = route[j] ??
    fallback ?? { x: g.x + Math.cos(offset) * (2 + (i % 5)), z: g.z + Math.sin(offset) * (2 + (i % 5)) }
  const b = route[j + 1] ?? a
  const dir = route[Math.min(route.length - 1, j + 2)] ?? b,
    pre = route[Math.max(0, j - 1)] ?? a
  const site = sites[back ? store : target] ?? g
  const yaw = move
    ? Math.atan2(
        (b.x - pre.x) * (1 - u) + (dir.x - a.x) * u,
        (b.z - pre.z) * (1 - u) + (dir.z - a.z) * u,
      ) + (back ? Math.PI : 0)
    : Math.atan2(site.x - a.x, site.z - a.z)
  const lane = waiting ? 0.56 + (i % 3) * 0.23 : 0.29 + 0.08 * Math.sin(offset)
  const x = a.x + (b.x - a.x) * u + lane * Math.cos(move ? yaw : offset),
    z = a.z + (b.z - a.z) * u - lane * Math.sin(move ? yaw : offset)
  return {
    x,
    z,
    yaw,
    job,
    target,
    rest: !move && back,
    work: !move && !back,
    carry: move && (job === 'Build' || job === 'Supply' ? !back : back),
    stride: move ? Math.sin(clock * 4.7) * 0.56 : 0,
    blocked: !!sites.length && !net.doors[target],
  }
}
