import { Vector3 as V } from 'three'
import type { Structure } from '../sim/society'
import { beam } from './architecture'
import type { Fabric } from './fabric'

const basalt = 0x455359,
  teal = 0x377570,
  wood = 0x8e5735,
  limestone = 0xe3c596,
  copper = 0xc98142,
  iron = 0x303e45,
  brick = 0xaa533e,
  chalk = 0xefe5cc

export const worksHeight = {
  Workshop: 3.76,
  Forge: 5.24,
  Factory: 6.96,
  Dynamo: 5.77,
  Station: 4.3,
  School: 4.8,
  Hall: 6.23,
  Library: 6.46,
}
type Landmark = keyof typeof worksHeight
export function works(k: Structure): k is Landmark {
  return Object.hasOwn(worksHeight, k)
}
// Coordinates identify the actual mouths of stacks. Smoke follows the plot orientation.
export const furnace = {
  Forge: { x: -0.99, z: -0.81, y: 5.24 },
  Factory: { x: 1.12, z: -1.21, y: 6.96 },
}
export const axle = { x: 0, y: 2.29, z: 1.57 }

function stack(s: Fabric, p: typeof furnace.Forge, far: boolean) {
  const { x, y, z } = p
  s.sweep(
    [
      [x, y - 3.62, z, 0.43],
      [x, y - 0.94, z, 0.25],
      [x, y - 0.93, z, 0.274, undefined, chalk],
      [x, y - 0.64, z, 0.274, undefined, chalk],
      [x, y - 0.61, z, 0.27],
      [x, y - 0.18, z, 0.249],
      [x, y - 0.17, z, 0.33, undefined, iron],
      [x, y, z, 0.33, undefined, basalt],
      [x, y, z, 0.14, undefined, iron],
      [x, y - 0.16, z, 0.01, undefined, iron],
    ],
    brick,
    far ? 6 : 11,
  )
}
// Common loading yard with a recessed threshold. The front apron holds
// the equipment for adopted designs, leaving the central door accessible.
function yard(s: Fabric, kind: Landmark, level: number, h: number, far: boolean, glass: number) {
  const timber = kind === 'Workshop' && level < 6
  const wall = timber ? 0xd4b981 : kind === 'Dynamo' ? 0xc9ccc2 : kind === 'Workshop' ? 0xbd8251 : brick
  const frame = timber ? wood : basalt
  s.box(0, -0.95, 0, 4.24, 1.13, 4.04, 0x8b8376)
  s.box(0, 0.18, -0.45, 3.44, h - 0.18, 2.84, wall)
  s.box(0, 0.18, -0.45, 3.55, 0.32, 2.94, basalt)
  s.box(0, h - 0.13, -0.45, 3.63, 0.15, 2.97, frame)
  s.box(0, 0.17, 1.01, 1.29, 1.66, 0.13, iron)
  s.box(0, 0.18, 1.43, 1.2, 0.09, 1.03, 0xad9c85)
  if (far) return
  for (const sign of [-1, 1]) {
    s.box(sign * 0.68, 0.2, 1.01, 0.112, 1.7, 0.19, frame)
    s.box(sign * 1.17, 0.89, 0.98, 0.67, 0.91, 0.045, glass)
    s.box(sign * 1.17, 0.846, 1.056, 0.73, 0.075, 0.165, frame)
    for (const z of [-1.78, -0.49, 0.91]) s.box(sign * 1.696, 0.31, z, 0.172, h - 0.31, 0.161, frame)
    for (const f of [1, 3]) {
      const x = sign * 0.63 + (f === 1 ? 0.45 : -0.45)
      s.facade(f, x, 0.93, 1.737, 1.04, 0.96, glass)
      s.facade(f, x, 0.93, 1.755, 0.053, 0.96, frame)
      if (h > 3) s.facade(f, x, 2.3, 1.737, 1.016, 0.68, glass)
    }
    for (let i = 0; i < 4; i++)
      s.box(sign * (0.077 + i * 0.139), 0.21, 1.082, 0.122, 1.54, 0.038, timber ? wood : 0x587175)
  }
  s.box(0, 1.78, 1.13, 1.52, 0.126, 0.45, frame)
  if (h > 3) {
    s.box(0, 1.984, -0.45, 3.62, 0.16, 3.037, frame)
    s.facade(0, 0, 2.34, 0.986, 3.08, 0.74, glass)
    for (let j = -2; j < 3; j++) s.facade(0, j * 0.52, 2.34, 1.02, 0.078, 0.74, frame)
  }
}

function barrel(s: Fabric, h: number, far: boolean, glass: number, vault: boolean) {
  // Translucent-looking clerestory between opaque structural ribs.
  const p = (i: number, z: number) =>
    new V(1.91 * Math.cos((i * Math.PI) / 10), h + 1.18 * Math.sin((i * Math.PI) / 10), z)
  for (let i = 0; i < 10; i++) {
    s.quad(p(i, -1.986), p(i, 1.69), p(i + 1, 1.69), p(i + 1, -1.986), i >= 3 && i < 7 ? glass : teal)
    for (const z of [-1.986, 1.69]) {
      s.tri(new V(0, h, z), p(i, z), p(i + 1, z), vault ? glass : 0xa5b6b0)
      if (!far)
        s.tri(
          new V(0, h, z + 0.012 * Math.sign(z)),
          p(i, z + 0.012 * Math.sign(z)),
          p(i + 0.085, z + 0.012 * Math.sign(z)),
          iron,
        )
    }
  }
  if (!far)
    for (const z of [-1.86, -0.17, 1.57]) {
      for (let i = 0; i < 10; i++) {
        const a = p(i, z),
          b = p(i + 1, z)
        s.quad(
          a,
          b,
          b.clone().add(new V(0.0, 0.064, 0.057)),
          a.clone().add(new V(0, 0.064, 0.057)),
          copper,
        )
      }
    }
}

function exchange(s: Fabric, kind: Landmark, v: number, far: boolean, glass: number) {
  const stone = [0xe0cb9e, 0xb59d87, 0xe8d6be][v]
  const roof = [0x42897f, 0x945132, 0x4a6c85][v]
  const library = kind === 'Library',
    school = kind === 'School'
  const h = school ? 2.26 : 3.68
  s.box(0, -0.96, 0, 4.2, 1.22, 4.12, basalt)
  s.box(0, 0.26, -0.269, 3.65, h - 0.26, 3.1, stone)
  s.box(0, h - 0.19, -0.269, 3.86, 0.2, 3.32, chalk)
  for (let a = 0; a < 4; a++) {
    const depth = a === 0 ? 1.29 : 1.835
    if (a === 0) s.facade(a, 0, 0.26, depth, 1.12, 1.79, 0x4f3731)
    const offset = a === 1 ? 0.27 : a === 3 ? -0.27 : 0
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.96 + offset
      if (a !== 0 || i !== 0) s.facade(a, x, 0.91, depth, 0.68, 1.14, glass)
      if (!school) s.facade(a, x, 2.51, depth, 0.68, 0.78, glass)
      if (!far) {
        if (a !== 0 || i !== 0) s.facade(a, x, 0.855, depth + 0.023, 0.83, 0.1, chalk)
        if (!school) s.facade(a, x, 2.438, depth + 0.023, 0.85, 0.083, chalk)
      }
    }
  }
  if (school) {
    s.roof(2, 1.93, h, 0.72, stone, roof)
    // Roof cupola and open bell frame.
    s.box(-0.8, 2.54, -0.63, 0.94, 0.74, 0.92, chalk)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) s.box(-0.8 + i * 0.379, 3.28, -0.63 + j * 0.367, 0.106, 0.94, 0.11, wood)
    s.sweep(
      [
        [-0.8, 3.42, -0.63, 0.272],
        [-0.8, 3.74, -0.63, 0.14],
        [-0.8, 4.23, -0.63, 0.06],
      ],
      copper,
      7,
    )
    s.sweep(
      [
        [-0.8, 4.18, -0.63, 0.81],
        [-0.8, 4.8, -0.63, 0.062],
      ],
      roof,
      4,
    )
  } else {
    const r = library ? 1.59 : 1.25
    s.sweep(
      [
        [0, h, -0.17, r + 0.16],
        [0, 3.88, -0.17, r],
        [0, 4.28, -0.17, r, undefined, chalk],
        [0, 4.35, -0.17, r + 0.07, undefined, basalt],
      ],
      stone,
      12,
    )
    if (library) {
      // Reading gallery under a fitted lantern and segmented glazed dome.
      for (let i = 0; i < 14; i++) {
        const at = (k: number, y: number, w: number) =>
          new V(Math.cos((k * Math.PI) / 7) * w, y, Math.sin((k * Math.PI) / 7) * w - 0.17)
        const rings = [
          [4.35, 1.66],
          [5.18, 1.44],
          [5.84, 0.88],
          [6.15, 0.46],
        ]
        for (let k = 1; k < rings.length; k++) {
          const [a, w] = rings[k - 1],
            [b, t] = rings[k]
          s.quad(at(i, a, w), at(i + 1, a, w), at(i + 1, b, t), at(i, b, t), i % 2 ? roof : glass)
          if (!far)
            s.quad(
              at(i, a, w + 0.028),
              at(i + 0.091, a, w + 0.026),
              at(i + 0.091, b, t + 0.026),
              at(i, b, t + 0.028),
              copper,
            )
        }
      }
      s.sweep(
        [
          [0, 6.14, -0.17, 0.51],
          [0, 6.34, -0.17, 0.43],
          [0, 6.46, -0.17, 0.018],
        ],
        copper,
        10,
      )
    } else {
      s.sweep(
        [
          [0, 4.35, -0.17, 1.71],
          [0, 4.57, -0.17, 1.23],
          [0, 5.54, -0.17, 0.31],
          [0, 5.61, -0.17, 0.013],
        ],
        roof,
        8,
      )
      s.sweep(
        [
          [0, 5.49, -0.17, 0.073],
          [0, 5.77, -0.17, 0.16],
          [0, 6.23, -0.17, 0.01],
        ],
        copper,
        6,
      )
    }
  }
  for (let i = -1.5; i < 2; i++) {
    if (far) s.box(i, 0.28, 1.72, 0.18, 1.86, 0.18, chalk)
    else
      s.sweep(
        [
          [i, 0.26, 1.73, 0.203],
          [i, 0.44, 1.73, 0.192],
          [i, 0.49, 1.73, 0.118],
          [i, 1.93, 1.73, 0.092],
          [i, 2.08, 1.73, 0.183],
          [i, 2.16, 1.73, 0.192],
        ],
        chalk,
        7,
      )
  }
  s.box(0, 2.14, 1.64, 3.54, 0.175, 0.86, library ? roof : chalk)
  if (!far) {
    for (const side of [-1, 1]) {
      s.box(side * 1.73, 0.28, -0.294, 0.198, h - 0.39, 3.234, chalk)
      s.box(side * 1.37, 2.32, 1.325, 0.34, school ? 0.216 : 0.98, 0.058, roof)
    }
    s.box(0, 0.02, 2.06, 1.28, 0.137, 0.57, basalt)
    s.box(0, 0.143, 1.88, 1.28, 0.119, 0.564, chalk)
  }
}

export function facility(s: Fabric, kind: Landmark, l: number, v: number, far: boolean, glass: number) {
  if (kind === 'Hall' || kind === 'Library' || kind === 'School') {
    exchange(s, kind, v, far, glass)
    return
  }
  if (kind === 'Station') {
    s.box(0, -0.95, 0, 4.36, 1.17, 4.12, basalt)
    s.box(0, 0.22, -0.93, 3.74, 2.93, 1.89, 0xbb6a4d)
    s.facade(0, 0, 0.89, 0.034, 3.21, 1.56, glass)
    s.facade(2, 0, 0.89, 1.89, 3.21, 1.56, glass)
    for (const d of [-1, 1]) {
      s.box(1.81 * d, 0.22, 1.64, 0.183, 2.93, 0.17, basalt)
      s.box(1.81 * d, 2.99, 0.74, 0.21, 0.16, 2.16, basalt)
      if (!far)
        for (const x of [-1, 1])
          beam(s, [1.81 * d, 2.33, 1.64], [1.81 * d + x * 0.72, 3.18, 1.64], 0.061, iron)
    }
    barrel(s, 3.12, far, glass, true)
    return
  }
  if (kind === 'Workshop' || kind === 'Forge') {
    const forge = kind === 'Forge'
    const h = forge ? 2.55 : 2.39
    yard(s, kind, l, h, far, glass)
    s.roof(
      1.89,
      1.935,
      h,
      forge ? 0.81 : 1.18,
      forge ? 0x964932 : limestone,
      forge ? basalt : [0x8e462e, 0x977336, 0x8d5844][v],
    )
    for (const sign of [-1, 1]) {
      s.box(sign * 1.66, 0.18, 1.76, 0.114, h - 0.18, 0.118, wood)
      if (!far) beam(s, [sign * 1.66, 1.62, 1.76], [sign * 1.06, h, 1.76], 0.063, wood)
    }
    if (forge) {
      stack(s, furnace.Forge, far)
      if (!far) {
        s.box(0.94, h + 0.18, -0.38, 0.3, 0.51, 1.26, basalt)
        for (let j = -1; j < 2; j++) s.box(0.94, h + 0.68, -0.38 + 0.316 * j, 0.39, 0.073, 0.27, copper)
      }
    } else if (!far)
      for (let x = -1; x <= 1; x++)
        s.box(x * 0.59, h + 0.019, 1.953, 0.091, 1.022 - Math.abs(x) * 0.34, 0.084, wood)
    return
  }
  if (kind === 'Factory') {
    const h = 3.72
    yard(s, kind, l, h, far, glass)
    // Sawtooth northlights over the production floor and a kiln stack.
    for (let i = 0; i < 3; i++) {
      const z = 0.97 - i * 0.99
      const p = (x: number, y: number, u: number) => new V(x, h + y, z + u)
      s.quad(p(-1.83, 0, 0), p(1.83, 0, 0), p(1.83, 0.78, -0.79), p(-1.83, 0.78, -0.79), teal)
      s.quad(p(-1.83, 0.78, -0.79), p(1.83, 0.78, -0.79), p(1.83, 0, -0.99), p(-1.83, 0, -0.99), glass)
      for (const sign of [-1, 1]) {
        const x = sign * 1.83
        s.tri(p(x, 0, 0), p(x, 0.78, -0.79), p(x, 0, -0.99), brick)
      }
      if (!far)
        for (const j of [-1, 0, 1])
          beam(s, [j * 1.19, h, z], [j * 1.19, h + 0.815, z - 0.79], 0.032, iron)
    }
    stack(s, furnace.Factory, far)
    if (!far) {
      s.sweep(
        [
          [-1.89, 0.22, -1.14, 0.12],
          [-1.89, 3.08, -1.14, 0.12],
          [-1.78, 3.44, -1.14, 0.12],
          [-0.73, 3.44, -1.14, 0.11],
        ],
        copper,
        7,
      )
      s.sweep(
        [
          [-1.1, 3.75, -0.18, 0.21],
          [-1.1, 4.92, -0.18, 0.195],
          [-1.1, 4.97, -0.18, 0.018],
        ],
        basalt,
        6,
      )
    }
    return
  }
  yard(s, kind, l, 3.18, far, glass)
  barrel(s, 3.13, far, glass, false)
  // Transformer bushings tied to the service beam at the turbine house.
  for (const sign of [-1, 1]) {
    s.box(sign * 1.61, 0.18, 1.43, 0.28, 3.01, 0.27, basalt)
    s.box(sign * 1.61, 3.15, 1.43, 0.31, 2.36, 0.27, iron)
    const x = sign * 1.61
    if (!far) for (let j = 0; j < 5; j++) s.box(x, 4.52 + j * 0.148, 1.43, 0.402, 0.073, 0.396, teal)
    s.box(x, 5.42, 1.43, 0.211, 0.35, 0.21, copper)
  }
  s.box(0, 5.32, 1.43, 3.91, 0.16, 0.164, basalt)
  s.sweep(
    [
      [0, 2.29, 1.045, 0.867],
      [0, 2.29, 1.392, 0.829],
      [0, 2.29, 1.393, 0.025],
    ],
    iron,
    14,
  )
}

export function rotor(s: Fabric) {
  const loop = (t: number, x: number) => new V(Math.cos(t) * x, Math.sin(t) * x, 0)
  for (let i = 0; i < 18; i++) {
    const t = (i * Math.PI) / 9
    s.quad(loop(t, 0.664), loop(t + 0.35, 0.664), loop(t + 0.35, 0.821), loop(t, 0.821), copper)
    if (i % 3 === 0)
      s.quad(
        loop(t + 0.115, 0.052),
        loop(t + 0.5, 0.141),
        loop(t + 0.26, 0.692),
        loop(t - 0.138, 0.692),
        chalk,
      )
  }
  s.sweep(
    [
      [0, 0, -0.23, 0.176],
      [0, 0, 0.18, 0.137],
      [0, 0, 0.231, 0.01],
    ],
    copper,
    7,
  )
  return s.mesh()
}

// The same hall keeps its architecture through regime changes. The standard
// is a separate low-cost instance attached to the tip of its central spire.
export function heraldry(government: string) {
  switch (government) {
    case 'Council':
      return 'triad'
    case 'Republic':
      return 'fork'
    case 'Dynasty':
      return 'long'
    default:
      return 'pennon'
  }
}
export function insignia(s: Fabric, pattern: ReturnType<typeof heraldry>) {
  s.box(0, 5.97, 0, 0.057, 1.72, 0.057, chalk)
  s.sweep(
    [
      [0, 7.64, 0, 0.066],
      [0, 7.76, 0, 0.103],
      [0, 7.9, 0, 0.012],
    ],
    chalk,
    7,
  )
  const length = pattern === 'long' ? 1.04 : 1.47
  const columns = pattern === 'triad' ? 3 : 1
  const point = (u: number, y: number) =>
    new V(0.029 + u * length, y - 0.11 * Math.sin(u * 2.4), 0.144 * Math.sin(u * 6.28))
  for (let i = 0; i < columns; i++) {
    const y = 7.59 - i * 0.309
    for (let j = 0; j < 6; j++) {
      const a = j / 6,
        b = (j + 1) / 6
      const lower = (u: number) =>
        point(
          u,
          y -
            (pattern === 'triad'
              ? 0.26 * (1 - u * 0.88)
              : pattern === 'long'
                ? 1.09
                : pattern === 'pennon'
                  ? 0.81 * (1 - u)
                  : 0.85),
        )
      const cloth = j === 0 ? 0xb1afa8 : 0xffffff
      if (pattern === 'fork' && j > 3) {
        s.quad(
          point(a, y),
          point(b, y),
          point(b, y - 0.43 + 0.41 * (b - 0.67) * 3),
          point(a, y - 0.43 + 0.41 * (a - 0.67) * 3),
          cloth,
        )
        s.quad(
          lower(a),
          lower(b),
          point(b, y - 0.43 - 0.39 * (b - 0.67) * 3),
          point(a, y - 0.43 - 0.39 * (a - 0.67) * 3),
          cloth,
        )
      } else s.quad(point(a, y), point(b, y), lower(b), lower(a), cloth)
    }
  }
  return s.mesh()
}
