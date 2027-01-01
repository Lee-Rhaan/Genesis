import type { Prototype } from '../sim/experiments'
import type { Structure } from '../sim/society'
import { beam } from './architecture'
import { Fabric } from './fabric'

const paint = { wood: 0xb56d32, stone: 0xbda78d, fibre: 0xe3b354, ore: 0x658490 }
const base = 0x613c27
// Each assembly occupies a separate bay of a works yard. It persists as
// equipment after a funded batch and disappears when the lot is abandoned.
export function fitted(kind: Structure, step: number, d: Prototype, tick: number) {
  return step === 7 && kind === d.site && d.adopted <= tick && d.batches > 0 && d.output > 0
}

export function fixture(spec: Pick<Prototype, 'material' | 'purpose'>) {
  const s = new Fabric()
  const finish = paint[spec.material],
    steel = spec.material === 'ore',
    fibre = spec.material === 'fibre'
  const stock = steel ? 0x364659 : base
  if (spec.purpose === 'Tools') {
    // Sharpening stone, axle, steady and tool rack on the left side.
    const x = -1.137,
      z = 1.5
    s.box(x, 0.18, z, 0.77, 0.21, 0.71, stock)
    for (const d of [-1, 1]) s.box(x, 0.37, z + d * 0.18, 0.108, 0.52, 0.095, stock)
    s.sweep(
      [
        [x, 0.82, z - 0.104, 0.012],
        [x, 0.82, z - 0.101, 0.374],
        [x, 0.82, z + 0.101, 0.374],
        [x, 0.82, z + 0.104, 0.016],
      ],
      0x9c9480,
      13,
    )
    beam(s, [x, 0.82, z - 0.26], [x, 0.82, z + 0.29], 0.067, finish)
    beam(s, [x, 0.82, z + 0.27], [x - 0.125, 1.015, z + 0.27], 0.043, stock)
    s.box(x, 1.245, z - 0.32, 0.877, 0.093, 0.129, stock)
    for (const d of [-1, 1]) {
      s.box(x + d * 0.301, 0.31, z - 0.32, 0.076, 1.06, 0.076, stock)
      s.box(x + d * 0.194, 1.11, z - 0.232, 0.042, 0.435, 0.041, base)
      s.box(x + d * 0.194, 1.439, z - 0.232, steel ? 0.16 : 0.127, 0.196, steel ? 0.055 : 0.112, finish)
    }
  } else if (spec.purpose === 'Irrigation') {
    // Gate, receiving cistern and spout on the right side.
    const x = 1.135,
      z = 1.53
    s.sweep(
      [
        [x, 0.184, z, 0.342],
        [x, 0.86, z, 0.412],
        [x, 0.895, z, 0.33],
        [x, 0.75, z, 0.33],
        [x, 0.744, z, 0.019, undefined, 0x31575a],
      ],
      finish,
      steel ? 14 : 8,
    )
    for (const y of [0.25, 0.66])
      s.sweep(
        [
          [x, y, z, 0.359 + y * 0.092],
          [x, y + 0.061, z, 0.366 + y * 0.092],
        ],
        stock,
        steel ? 14 : 8,
      )
    s.sweep(
      [
        [x, 1.2, 1.025, 0.106],
        [x, 1.2, 1.45, 0.107],
        [x, 1.075, 1.54, 0.105],
      ],
      finish,
      7,
    )
    for (const d of [-1, 1]) s.box(x + d * 0.23, 0.64, z - 0.12, 0.07, 0.86, 0.074, stock)
    s.box(x, 1.42, z - 0.12, 0.61, 0.068, 0.092, stock)
    s.box(x, 1.15, z - 0.245, 0.421, 0.29, 0.051, finish)
  } else {
    // Trussed braces and their material on a full-size trestle outside the workshop.
    for (const d of [-1, 1]) {
      s.box(1.983, 0.15, -0.37 + d * 1.119, 0.102, 2.72, 0.11, stock)
      for (let j = 0; j < 2; j++) {
        const y = 0.42 + 1.11 * j
        beam(
          s,
          [2.044, y, -0.37 + d * 1.119],
          [2.044, y + 1.09, -0.37 - d * 1.119],
          fibre ? 0.033 : steel ? 0.054 : 0.085,
          finish,
        )
      }
    }
    for (const y of [0.36, 1.48, 2.59]) s.box(2, y, -0.37, 0.31, 0.095, 2.486, finish)
    if (fibre)
      for (const d of [-1, 1])
        for (let i = 0; i < 3; i++)
          s.box(2, 2.68 + 0.044 * i, -0.37 + d * 1.119, 0.156, 0.031, 0.157, finish)
  }
  return s.mesh()
}
