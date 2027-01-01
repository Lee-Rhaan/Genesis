import { Color, Float32BufferAttribute, Vector3 as V } from 'three'
import type { Structure } from '../sim/society'
import { beam, building } from './architecture'
import { Shape } from './shape'
import { towers } from './skyline'
import { facility, works, worksHeight } from './works'

const glass = 0x347695,
  trim = 0xf5e8c6,
  charcoal = 0x293847,
  stone = 0x807566,
  bronze = 0xda9b44,
  wood = 0x734331
// Faces are built in local metres. Facade coordinates wrap around four elevations.
export class Fabric extends Shape {
  quad(a: V, b: V, c: V, d: V, color: number) {
    this.tri(a, b, c, color)
    this.tri(c, d, a, color)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    const ring = (Y: number) => [
      new V(x - w / 2, Y, z + d / 2),
      new V(x + w / 2, Y, z + d / 2),
      new V(x + w / 2, Y, z - d / 2),
      new V(x - w / 2, Y, z - d / 2),
    ]
    const bot = ring(y),
      top = ring(y + h)
    for (let i = 0; i < 4; i++) this.quad(bot[i], bot[(i + 1) % 4], top[(i + 1) % 4], top[i], c)
    this.quad(...(top as [V, V, V, V]), c)
    this.quad(bot[3], bot[2], bot[1], bot[0], c)
  }
  facade(face: number, x: number, y: number, z: number, w: number, h: number, c: number) {
    const u = [1, 0, -1, 0][face],
      v = [0, 1, 0, -1][face]
    const at = (X: number, Y: number) => new V(u * X + v * z, Y, u * z - v * X)
    this.quad(at(x - w / 2, y), at(x + w / 2, y), at(x + w / 2, y + h), at(x - w / 2, y + h), c)
  }
  roof(w: number, d: number, y: number, h: number, t: number, c: number) {
    for (const i of [-1, 1]) {
      const a = new V(i * w, y, d),
        b = new V(i * w, y, -d),
        l = new V(0, y + h, -d),
        r = new V(0, y + h, d)
      this.quad(a, b, l, r, c)
      this.tri(new V(-w, y, i * d), new V(w, y, i * d), new V(0, y + h, i * d), t)
      this.box(i * w, y - 0.1, 0, 0.11, 0.14, d * 2, charcoal)
      for (const j of [-1, 1]) beam(this, [j * w, y, i * d], [0, y + h, i * d], 0.064, c)
    }
    this.box(0, y + h - 0.03, 0, 0.16, 0.13, d * 2 + 0.16, c)
  }
}
export const scaleOf = (kind: Structure, level: number, v: number) => {
  if (works(kind)) return worksHeight[kind]
  if (kind === 'Temple') return 8
  if (kind === 'Launchpad') return 7
  if (kind === 'Bastion' || kind === 'Observatory') return 6
  if (kind === 'Mill') return 5
  if (kind === 'Field' || kind === 'Camp' || kind === 'Well' || kind === 'Market') return 2
  return 0.32 + 1.65 * storeys(kind, level, v)
}
const home = (k: Structure) => k === 'House' || k === 'Hut'
export function designVariant(k: Structure, l: number, x: number, z: number, civic: number) {
  const forms = home(k) && l >= 7 ? 6 : 3
  // The same plot retains its detailing across list compaction, sunrise, and distant LOD.
  return Math.abs(Math.round(x * 31 + z * 73 + civic * 17)) % forms
}
function storeys(k: Structure, l: number, v: number) {
  if (home(k) && l >= 7) return (l === 7 ? [3, 6, 5, 4, 5, 4] : [5, 8, 7, 11, 6, 9])[v]
  if (k === 'Station' || k === 'Granary' || k === 'Workshop' || k === 'Airfield') return l >= 6 ? 2 : 1
  if (k === 'Dynamo' || k === 'Factory' || k === 'Forge') return 2
  return Math.max(
    k === 'Hall' || k === 'Library' ? 2 : 1,
    l < 4
      ? 1
      : l === 4
        ? 2
        : l === 5
          ? 2 + (v % 2)
          : l === 6
            ? 2 + (v % 2)
            : l === 7
              ? 3 + v
              : 4 + v * 3,
  )
}
function scaffold(level: number, v: number, k: Structure, step: number) {
  const s = new Fabric(),
    height = scaleOf(k, level, v),
    r = k === 'Temple' ? 2.5 : 1.79
  s.box(0, -0.77, 0, r * 2, 0.83, r * 2, 0x9d805c)
  if (step >= 1)
    for (let j = 0; j < 5; j++) s.box(-1.22, 0.08 + j * 0.094, 0.92, 1.35, 0.085, 0.28, wood)
  if (step >= 2) s.box(0, 0.05, 0, r * 1.8, 0.3, r * 1.8, stone)
  if (step >= 3) {
    const h = height * (step === 3 ? 0.56 : step === 4 ? 0.78 : 1)
    for (const x of [-r, r]) for (const z of [-r, r]) s.box(x, 0.08, z, 0.1, h, 0.1, wood)
    for (let y = 0.58; y < h; y += 1.3) {
      for (const i of [-1, 1]) {
        s.box(0, y, i * r, r * 2, 0.09, 0.31, 0xd39e5e)
        s.box(i * r, y, 0, 0.16, 0.1, r * 2, 0xc48449)
        if (y + 1.3 <= h) {
          beam(s, [-r, y, i * r], [r, y + 1.3, i * r], 0.041)
          beam(s, [r, y, i * r], [-r, y + 1.3, i * r], 0.041)
        }
      }
    }
    if (step === 3)
      for (let y = 0.86; y < h; y += 1.65) {
        s.box(0, y, 0, r * 1.9, 0.13, r * 1.9, level >= 6 ? 0xa4adac : 0xad7242)
        s.box(0.21, 0.3, -0.27, 0.32, y - 0.3, 0.36, charcoal)
      }
    if (step >= 4) {
      s.box(0, 0.35, 0, r * 1.75, h * 0.67, r * 1.75, level >= 6 ? 0x996750 : 0xc9ab7d)
      for (let y = 1; y < h * 0.7; y += 1.6)
        for (let f = 0; f < 4; f++) s.facade(f, 0, y, r * 0.88, 1.7, 0.58, charcoal)
    }
    if (step >= 5) s.box(0, h * 0.73, 0, r * 1.8, 0.26, r * 1.8, charcoal)
    if (step === 6 || height > 7) {
      s.box(r, 0.2, r, 0.18, h + 1.75, 0.18, bronze)
      s.box(0.35, h + 1.72, r, r * 2.8, 0.19, 0.19, bronze)
      s.box(-1, h + 0.52, r, 0.038, 1.25, 0.038, charcoal)
      s.box(-1, h + 0.45, r, 0.5, 0.32, 0.38, stone)
    }
  }
  return s.mesh()
}
export function architecture(kind: Structure, l: number, v: number, step: number, far: boolean) {
  if (step !== 7) return scaffold(l, v, kind, step)
  const s = new Fabric()
  if (home(kind) && l >= 7) {
    towers(s, l, v, storeys(kind, l, v), far, glass)
    return panes(s)
  }
  if (works(kind)) {
    facility(s, kind, l, v, far, glass)
    return panes(s)
  }
  if (kind === 'Camp' && l > 1) {
    s.box(0, -0.71, 0, 4, 0.87, 4, 0xb7ac96)
    s.sweep(
      [
        [0, 0.14, 0, 1.24],
        [0, 0.26, 0, 1.24],
        [0, 0.27, 0, 1.1],
        [0, 0.62, 0, 1.1],
        [0, 0.64, 0, 0.94, undefined, trim],
        [0, 0.54, 0, 0.94, undefined, 0x33999f],
        [0, 0.54, 0, 0.01, undefined, 0x5abacd],
      ],
      stone,
      12,
    )
    s.sweep(
      [
        [0, 0.54, 0, 0.36],
        [0, 1.13, 0, 0.18],
        [0, 1.34, 0, 0.71],
        [0, 1.41, 0, 0.71, undefined, bronze],
        [0, 1.42, 0, 0.16, undefined, 0x439aa1],
        [0, 1.67, 0, 0.088],
        [0, 2, 0, 0.24, undefined, bronze],
        [0, 2.43, 0, 0.02, undefined, bronze],
      ],
      trim,
      12,
    )
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) s.box(i * 1.74, 0.155, j * 0.74, 0.24, 0.34, 0.23, stone)
      s.box(i * 1.74, 0.495, 0, 0.42, 0.116, 1.91, wood)
      s.box(i * 1.87, 0.61, 0, 0.086, 0.19, 1.9, wood)
    }
    return s.mesh()
  }
  if (
    kind === 'Camp' ||
    kind === 'Field' ||
    kind === 'Well' ||
    kind === 'Bastion' ||
    kind === 'Observatory' ||
    kind === 'Launchpad' ||
    kind === 'Mill' ||
    kind === 'Temple' ||
    (kind === 'Hut' && l < 2)
  )
    return building(kind, v, far)
  if (kind === 'Airfield') {
    // The aircraft follows the actual site centreline. The control cabin
    // belongs to the edge of the pad, clear of the departure position.
    s.box(0, -0.79, 0, 5.18, 0.93, 5.48, stone)
    s.box(0, 0.14, 0, 4.94, 0.08, 5.34, charcoal)
    for (let j = -2; j <= 2; j++) s.box(0, 0.22, j, 0.08, 0.014, 0.55, trim)
    for (const d of [-1, 1])
      for (let j = -2; j <= 2; j++) s.box(d * 2.31, 0.22, j, 0.11, 0.094, 0.1, bronze)
    s.box(2.02, 0.16, -1.68, 0.67, 1.77, 0.93, trim)
    s.box(2.02, 1.93, -1.68, 1.05, 0.68, 1.37, glass)
    s.box(2.02, 2.61, -1.68, 1.19, 0.16, 1.55, charcoal)
    s.box(2.02, 2.77, -1.68, 0.05, 1.18, 0.05, bronze)
    return panes(s)
  }
  if (kind === 'Market') {
    s.box(0, -0.68, 0, 3.9, 0.85, 3.8, stone)
    for (const side of [-1, 1]) {
      for (const j of [-1, 1]) s.box(side * 1.6, 0.1, j * 1.46, 0.11, 2.02, 0.11, wood)
      for (let j = 0; j < 8; j++)
        s.box(
          side * 1.13,
          1.93,
          -1.48 + j * 0.427,
          1.5,
          0.13,
          0.43,
          j % 2 ? trim : [0xc8492f, 0x367b87, 0xc27e28][v],
        )
      s.box(side * 1.1, 0.15, 0, 1, 0.7, 3, wood)
      for (let j = 0; j < 5; j++)
        s.box(
          side * 1.1,
          0.85,
          -1.16 + j * 0.56,
          0.74,
          0.25,
          0.42,
          [0xe6b449, 0x839a3e, 0xb45035][j % 3],
        )
    }
    return s.mesh()
  }
  const floors = storeys(kind, l, v),
    w = 1.5 + 0.09 * v,
    d = 1.61,
    h = 0.32 + floors * 1.65
  const modern = l >= 7,
    tower = l === 8 && floors >= 5,
    tiled = l >= 3 && l < 6
  const wall = tower
    ? [0x45829a, 0x376479, 0x365b75][v]
    : modern
      ? [0xe6e6d8, 0xd0c7b3, 0xc5d6d3][v]
      : l === 6
        ? [0xb66245, 0x9b5141, 0xd59968][v]
        : l === 3
          ? 0xe0c495
          : l === 5
            ? 0xd4ba92
            : [0xf1d7a4, 0xeac390, 0xd2af78][v]
  const roof = tiled ? [0xc25333, 0x366967, 0x944631][v] : l < 3 ? 0xaf7135 : 0x46576a
  s.box(0, -0.84, 0, 2 * w + 0.2, 1.17, 2 * d + 0.2, stone)
  s.box(0, 0.32, 0, 2 * w, h - 0.32, 2 * d, wall)
  const bands = modern ? trim : l === 4 || l === 2 ? wood : 0xd6c097
  for (let i = 0; i < floors; i++) {
    const y = 0.36 + 1.65 * i
    if (!far) s.box(0, y, 0, w * 2 + 0.13, 0.105, d * 2 + 0.13, modern && i % 2 ? charcoal : bands)
    for (let a = 0; a < 4; a++) {
      const r = a % 2 ? w : d
      const panes = tower ? 5 : 3
      if (far) {
        s.facade(a, 0, y + 0.52, r + 0.014, 2.63, 0.71, glass)
        continue
      }
      for (let j = 0; j < panes; j++) {
        const x = (j - (panes - 1) / 2) * (tower ? 0.605 : 0.96)
        if (!i && !a && j === Math.floor(panes / 2)) continue
        if (!tower) s.facade(a, x, y + 0.42, r + 0.012, 0.63, 0.93, charcoal)
        s.facade(
          a,
          x,
          y + (tower ? 0.18 : 0.5),
          r + 0.025,
          tower ? 0.53 : 0.49,
          tower ? 1.33 : 0.79,
          glass,
        )
        if (!tower) {
          s.facade(a, x, y + 0.4, r + 0.035, 0.7, 0.082, bands)
          if (!modern) s.facade(a, x, y + 0.45, r + 0.038, 0.04, 0.85, wood)
        }
      }
      if (l === 4 || l === 2) {
        for (const x of [-1.4, -0.48, 0.48, 1.4]) s.facade(a, x, y, r + 0.04, 0.11, 1.66, wood)
      }
    }
    if (i && modern && !tower && !far) {
      s.box(0, y, d + 0.18, 2.89, 0.12, 0.45, trim)
      s.box(0, y + 0.46, d + 0.4, 2.84, 0.08, 0.06, charcoal)
      for (let j = -4; j <= 4; j++) s.box(j * 0.34, y, d + 0.4, 0.035, 0.47, 0.036, charcoal)
    }
  }
  s.box(0, h - 0.13, 0, 2 * w + 0.23, 0.21, 2 * d + 0.22, modern ? trim : charcoal)
  if (!far) {
    s.box(0, 0.12, d + 0.1, 1.32, 0.3, 0.59, stone)
    s.box(0, 0.34, d + 0.04, 0.83, 1.43, 0.11, charcoal)
    s.box(0, 0.36, d + 0.12, 0.66, 1.28, 0.06, modern ? glass : wood)
    s.box(0, 1.72, d + 0.22, 1.26, 0.12, 0.54, roof)
    for (let i = 1; i < 4; i++) s.box(0, 0.12 - 0.09 * i, d + 0.24 + i * 0.13, 1.3, 0.25, 0.37, stone)
  }
  if (tower || modern || l === 5 || l === 3) {
    s.box(0, h + 0.05, 0, w * 1.82, 0.14, 2.98, 0x627377)
    if (tower) {
      s.box(0, h + 0.17, 0, 2.16, 1.31, 2.34, wall)
      s.box(0, h + 1.47, 0, 2.35, 0.14, 2.53, trim)
      s.box(-0.61, h + 1.56, 0, 0.055, 2.18, 0.055, charcoal)
      s.box(-0.61, h + 3.69, 0, 0.12, 0.12, 0.12, 0xf05625)
    } else if (modern) {
      s.box(0.52, h + 0.17, 0, 1.3, 0.52, 1.55, 0xaebfc2)
      s.box(-0.95, h + 0.17, 0.35, 0.56, 0.27, 0.86, charcoal)
    } else for (const x of [-1, 1]) s.box(x * w * 0.87, h + 0.15, 0, 0.23, 0.42, 3.15, wall)
    if (l === 3) {
      for (let i = -1.5; i <= 1.5; i++) s.box(i, 0.28, d + 0.31, 0.15, 1.95, 0.15, trim)
      s.box(0, 2.16, d + 0.18, 3.58, 0.23, 0.82, trim)
      if (!modern) s.tri(new V(-1.77, 2.4, 2.2), new V(1.77, 2.4, 2.2), new V(0, 3.06, 2.2), 0xcb9b5f)
    }
  } else {
    s.roof(w + 0.12, d + 0.15, h, l === 4 ? 1.42 : 0.95, wall, roof)
    s.box(w * 0.58, h + 0.17, -0.5, 0.39, 1.36, 0.55, l === 6 ? 0x8e4c32 : stone)
    if (l === 4 && !far)
      for (const a of [-1, 1]) beam(s, [a * w * 0.86, 2.13, d + 0.063], [0, 3.48, d + 0.063], 0.065)
  }
  if (!far && home(kind) && l >= 2 && l <= 6) {
    const portico = v === 1 ? 0x287270 : v === 2 ? 0xb97642 : 0xbd5238
    for (const side of [-1, 1]) {
      const x = side * 0.96
      s.box(x, 0.721, d + 0.063, 0.75, 0.073, 0.15, stone)
      if (l === 2 || l === 4) {
        for (const d0 of [-1, 1]) s.box(x + d0 * 0.355, 0.812, d + 0.08, 0.13, 0.81, 0.057, portico)
      } else if (l === 6) {
        // Projecting bays and striped awning over street-facing windows.
        s.box(x, 1.56, d + 0.18, 0.77, 0.094, 0.41, portico)
        for (const j of [-1, 1]) s.box(x + j * 0.216, 1.545, d + 0.18, 0.084, 0.105, 0.41, trim)
      }
      if (l < 6) {
        s.box(x, 0.32, d + 0.17, 0.56, 0.26, 0.29, wood)
        s.box(x, 0.576, d + 0.17, 0.53, 0.215, 0.243, 0x5e813b)
      }
    }
    if (l === 5 || l === 3) {
      for (const side of [-1, 1]) {
        const x = side * 1.26
        s.sweep(
          [
            [x, 0.22, d + 0.373, 0.17],
            [x, 0.44, d + 0.373, 0.091],
            [x, 2.16, d + 0.373, 0.082],
          ],
          trim,
          7,
        )
      }
      s.box(-0.61, h + 0.2, -0.43, 1.29, 0.72, 1.73, wall)
      s.box(-0.61, h + 0.92, -0.43, 1.49, 0.116, 1.84, portico)
    }
  }
  return panes(s)
}
function panes(s: Fabric) {
  const geom = s.mesh(),
    color = geom.getAttribute('color'),
    mask = new Float32Array(color.count),
    tint = new Color(glass)
  for (let i = 0; i < mask.length; i++)
    if (Math.abs(color.getX(i) - tint.r) < 0.00001 && Math.abs(color.getZ(i) - tint.b) < 0.00001)
      mask[i] = 1
  geom.setAttribute('pane', new Float32BufferAttribute(mask, 1))
  return geom
}
