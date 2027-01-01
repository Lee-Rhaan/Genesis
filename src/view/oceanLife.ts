import { Shape } from './shape'
import {
  Object3D,
  InstancedMesh,
  DoubleSide,
  MeshLambertMaterial,
  Vector3 as V,
  Color,
  type Scene,
} from 'three'
import type { Island } from '../world/island'
import { Random, dist } from '../world/math'
import type { State } from '../sim/model'

// A flexible, fan-shaped mantle sweeps above the bottom. The shared vertex
// program displaces the outer wing tips and trailing filament in motion.
function skate() {
  const s = new Shape()
  s.sweep(
    [
      [0, 0.04, -1.5, 0.005],
      [0, 0, -0.66, 0.038],
      [0, 0, -0.36, 0.14, 0.052],
      [0, 0, 0.12, 0.27, 0.115],
      [0, 0.04, 0.44, 0.14, 0.07],
      [0, 0.05, 0.55, 0.008],
    ],
    0x287b81,
    12,
  )
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const vertex = (k: number, rear: boolean) => {
        const u = k / 12
        return new V(
          sign * (0.04 + 0.95 * u),
          0.025 + 0.075 * Math.sin(u * 3.8),
          rear ? -0.57 + 0.58 * u - 0.07 * Math.sin(6 * u) : 0.5 - 0.49 * u + 0.06 * Math.sin(3.14 * u),
        )
      }
      const a = vertex(i, true),
        b = vertex(i, false),
        c = vertex(i + 1, false),
        d = vertex(i + 1, true)
      const color = i > 9 ? 0xf6c984 : i === 6 ? 0x67edcc : 0x289597
      s.tri(a, b, c, color)
      s.tri(a, c, d, color)
    }
    s.sweep(
      [
        [sign * 0.12, 0.089, 0.19, 0.02],
        [sign * 0.12, 0.11, 0.24, 0.055],
        [sign * 0.12, 0.11, 0.31, 0.002],
      ],
      0x13283f,
      7,
    )
  }
  return s.mesh()
}
function form(kind: number) {
  const s = new Shape(),
    tint = [0x71e4d7, 0xfffcde, 0x6598b3, 0xfbc12c][kind]
  const wing = kind % 2 === 1
  s.sweep(
    [
      [0, 0, -0.59, 0.029],
      [0, 0, -0.23, 0.081, 0.12],
      [0, 0, 0.09, 0.134, 0.185],
      [0, 0, 0.31, 0.094, 0.12],
      [0, 0, 0.45, 0.005],
    ],
    tint,
    10,
    0,
    (i, j, _, c) => {
      if (!wing && j > 4) c.set(j === 8 ? 0xffdb8c : 0x237695)
      if (kind === 3 && i % 2 === 0) c.set(0x2e2435)
    },
  )
  for (const side of [-1, 1]) {
    s.sweep(
      [
        [side * 0.085, 0.02, 0.26, 0.028],
        [side * 0.126, 0.02, 0.26, 0.024],
        [side * 0.129, 0.02, 0.26, 0.001],
      ],
      0x0c1e24,
    )
    if (wing) {
      s.tri(new V(0, 0.06, -0.24), new V(side * 0.64, 0.22, 0.12), new V(0, 0, 0.21), tint)
      s.tri(
        new V(0, 0.06, -0.24),
        new V(side * 0.64, 0.22, 0.12),
        new V(side * 1.18, 0.17, -0.54),
        tint,
        0x324352,
      )
    } else {
      s.tri(
        new V(0, 0, -0.42),
        new V(0, 0.22 * side, -0.84),
        new V(0, 0, -0.67),
        kind === 2 ? 0x203c5b : 0xe3b04f,
      )
      s.tri(
        new V(0, 0, 0.12),
        new V(0, 0, -0.24),
        new V(side * (kind === 2 ? 0.41 : 0.22), -0.07, -0.25),
        tint,
      )
    }
  }
  if (kind === 2) s.tri(new V(0, 0.1, 0), new V(0, 0.43, -0.26), new V(0, 0.1, -0.24), 0x203c5b)
  return s.mesh()
}
function reef() {
  const s = new Shape(),
    r = new Random(549)
  for (let i = 0; i < 7; i++) {
    const x = r.range(-0.8, 0.8),
      z = r.range(-0.6, 0.6),
      y = r.range(0.34, 1.44)
    s.sweep(
      [
        [x, -0.53, z, 0.077],
        [x, 0.28, z, 0.07],
        [x + 0.3, y * 0.68, z, 0.046],
        [x + 0.25, y, z + 0.17, 0.003],
      ],
      i % 2 ? 0xd88b53 : 0x489372,
      5,
    )
    s.sweep(
      [
        [x, 0.24, z, 0.045],
        [x - 0.15, 0.41, z - 0.08, 0.03],
        [x - 0.22, 0.73, z - 0.07, 0.003],
      ],
      0xeca35c,
      5,
    )
  }
  s.sweep(
    [
      [0, -0.71, 0, 0.8],
      [0, 0.02, 0, 1],
      [0, 0.38, 0, 0.68],
      [0, 0.51, 0, 0.01],
    ],
    0x556364,
    8,
    0.29,
  )
  return s.mesh()
}
export function ecosystems(scene: Scene, map: Island) {
  const material = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true })
  const clock = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.vertexShader =
      'uniform float clock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 float phase=clock*5.+instanceMatrix[3].x;
 transformed.x+=.17*sin(phase)*max(0.,-position.z-.22);
 transformed.y+=.39*sin(phase*1.4)*max(0.,abs(position.x)-.4);`,
      )
  }
  const forms = [0, 1, 2, 3, 4, 5].map((i) => {
    const b = new InstancedMesh(
      i === 5 ? reef() : i === 4 ? skate() : form(i),
      i === 5 ? new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }) : material,
      192,
    )
    b.frustumCulled = false
    scene.add(b)
    return b
  })
  const temp = new Object3D(),
    picks = new Map<number, V>(),
    tint = new Color()
  function put(k: number, x: number, y: number, z: number, size: number, heading: number) {
    const b = forms[k]
    if (b.count >= 192) return
    temp.position.set(x, y, z)
    temp.scale.setScalar(size)
    temp.rotation.y = heading
    temp.updateMatrix()
    b.setMatrixAt(b.count++, temp.matrix)
    if (k === 5) b.setColorAt(b.count - 1, tint.setScalar(0.91 + 0.22 * Math.sin(x)))
  }
  return {
    picks,
    draw(s: State, eye: V, t: number) {
      clock.value = t
      picks.clear()
      for (const b of forms) b.count = 0
      for (const l of s.age.lines) {
        if (!l.count || dist(l, eye) > 65) continue
        const k = l.family,
          sub = k % 2 === 0
        if (sub && eye.y > 8) continue
        const r = new Random(811 + l.id)
        const cover =
          s.age.lines.find((v) => v.zone === l.zone && v.family === 4 && !v.parent)?.reef ?? 0.68
        if (sub && eye.y < 0 && k === 0 && !l.parent)
          for (let j = 0; j < 36 + 128 * cover; j++) {
            const x = l.x + r.range(-22, 22),
              z = l.z + r.range(-20, 20),
              h = map.height(x, z)
            if (h < -1.7) put(5, x, h, z, r.range(0.21, 1 + cover), r.range(-3, 3))
          }
        for (let i = 0; i < Math.min(l.count, [29, 8, 2, 16, 6][k]); i++) {
          const a =
              l.speed * t * [0.31, 0.57, 0.23, 0.87, 0.29][k] + i * (k >= 2 ? 2.41 : 0.092) + l.id * 1.9,
            radius = r.range(0.6, [3.95, 10, 6, 2.1, 5.6][k]),
            x = l.x + radius * Math.sin(a),
            z = l.z + radius * Math.cos(a),
            floor = map.height(x, z),
            y =
              k === 4
                ? floor + 0.83 + Math.sin(a * 4) * 0.2
                : sub
                  ? Math.max(floor + 0.59, -3.95 + r.range(-0.72, 1.25) + Math.sin(a * 3) * 0.32)
                  : k === 1
                    ? 7 + Math.sin(a) * 2
                    : floor + 0.8 + Math.sin(a) * 0.37
          if (sub && y > -0.6) continue
          put(
            k,
            x,
            y,
            z,
            l.size * [0.71, 0.7, 2.15, 0.13, 0.94][k] * r.range(0.83, 1.12),
            a + Math.PI * 0.5,
          )
          picks.set(l.id * 100 + i, new V(x, y, z))
        }
      }
      for (const b of forms) {
        b.visible = b.count > 0
        if (b.visible) {
          b.instanceMatrix.needsUpdate = true
          if (b.instanceColor) b.instanceColor.needsUpdate = true
        }
      }
    },
  }
}
