import { Fabric } from './fabric'
import { beam } from './architecture'

const iron = 0x283643,
  ivory = 0xf7e2b6,
  wood = 0x85513e,
  blue = 0x376980,
  ochre = 0xdd8040
export function track() {
  const s = new Fabric()
  s.box(0, -0.12, 0, 1.48, 0.14, 1.02, 0x746b63)
  for (const i of [-1, 1]) {
    s.box(0, 0.02, i * 0.245, 1.34, 0.069, 0.16, wood)
    s.box(i * 0.456, 0.079, 0, 0.077, 0.079, 1.03, iron)
  }
  return s.mesh()
}
export function wagon(engine: boolean) {
  const s = new Fabric(),
    length = engine ? 2.88 : 1.65
  s.box(0, 0.34, 0, 1.2, 0.2, length, engine ? iron : wood)
  for (const side of [-1, 1]) {
    for (const k of [-1, 1]) {
      beam(s, [side * 0.54, 0.35, k * length * 0.33], [side * 0.71, 0.35, k * length * 0.33], 0.33, iron)
      beam(
        s,
        [side * 0.71, 0.35, k * length * 0.33],
        [side * 0.74, 0.35, k * length * 0.33],
        0.13,
        ochre,
      )
    }
    if (!engine) {
      s.box(side * 0.554, 0.44, 0, 0.07, 0.45, length, wood)
      s.box(side * 0.466, 0.59, 1.29, 0.08, 0.075, 1.42, wood)
    }
  }
  if (engine) {
    s.box(0, 0.54, 0, 1.24, 0.69, length, 0xb54b37)
    s.box(0, 1.19, 0.6, 1.18, 0.86, 1.53, ivory)
    s.box(0, 1.41, 0.61, 1.22, 0.49, 1.55, blue)
    s.box(0, 2.05, 0.61, 1.34, 0.09, 1.74, iron)
    s.box(0, 0.66, 1.441, 0.9, 0.17, 0.07, ivory)
    for (let j = -6; j <= -2; j++) s.box(0, 1.23, j * 0.21, 1, 0.07, 0.12, iron)
  } else {
    for (let i = -1; i <= 1; i++) s.box(0, 0.54, 0.48 * i, 0.99, 0.52, 0.415, i ? ochre : ivory)
  }
  return s.mesh()
}
export function rocket() {
  const s = new Fabric()
  s.sweep(
    [
      [0, 0, 0, 0.41],
      [0, 0.27, 0, 0.51],
      [0, 4.2, 0, 0.42],
      [0, 4.42, 0, 0.42],
      [0, 5.7, 0, 0.395],
      [0, 7.1, 0, 0.01],
    ],
    ivory,
    14,
    0,
    (i, _k, _r, c) => {
      if (i === 3 || i === 0) c.set(iron)
      if (i === 5) c.set(ochre)
    },
  )
  for (const x of [-0.57, 0.57])
    s.sweep(
      [
        [x, 0, 0, 0.24],
        [x, 2.26, 0, 0.24],
        [x, 2.88, 0, 0.018],
      ],
      ochre,
    )
  return s.mesh()
}
export function standard() {
  const f = new Fabric()
  f.box(0, 0, 0, 0.03, 2.88, 0.03, 0xc3ab84)
  f.box(0.52, 2.13, 0, 1.04, 0.7, 0.04, 0xffffff)
  f.box(0.5, 2.21, 0.026, 0.12, 0.53, 0.013, 0x1a2534)
  return f.mesh()
}
