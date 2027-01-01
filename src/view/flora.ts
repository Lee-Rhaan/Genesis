import type { Frustum } from 'three'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  RepeatWrapping,
  type Scene,
  Vector3,
} from 'three'
import { cell } from '../sim/grid'
import type { State } from '../sim/model'
import type { Island } from '../world/island'
import { Random } from '../world/math'
import { canopy } from './canopy'
import { type Ring, Shape } from './shape'

// Small, tileable sprays break up the canopy silhouettes at eye level.
// Red is the sunward side of a leaflet. Blue carries clumping at the edge.
function foliage() {
  const paper = document.createElement('canvas')
  paper.width = paper.height = 256
  const p = paper.getContext('2d')!
  const r = new Random(87)
  p.fillStyle = 'rgb(95,0,0)'
  p.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 122; i++) {
    const x = r.next() * 256,
      y = r.next() * 256,
      a = r.next() * Math.PI * 2,
      l = r.range(0.52, 1.42)
    const light = Math.floor(r.range(104, 217))
    for (const u of [-256, 0, 256])
      for (const v of [-256, 0, 256]) {
        const tx = x + u,
          ty = y + v
        if (tx < -46 || ty < -46 || tx > 302 || ty > 302) continue
        p.save()
        p.translate(tx, ty)
        p.rotate(a)
        p.scale(l, l)
        p.strokeStyle = 'rgb(100,0,255)'
        p.lineWidth = 1.6
        p.beginPath()
        p.moveTo(0, -16)
        p.lineTo(0, 21)
        p.stroke()
        for (let j = 0; j < 5; j++) {
          p.save()
          const side = j % 2 ? 1 : -1
          p.translate(0, 15 - j * 6)
          p.rotate(side * (0.95 - j * 0.12))
          for (const half of [-1, 1]) {
            p.fillStyle = 'rgb(' + (light + half * 34) + ',0,255)'
            p.beginPath()
            p.moveTo(0, 0)
            p.quadraticCurveTo(half * 9, -4, 0, -18)
            p.lineTo(0, 0)
            p.fill()
          }
          p.restore()
        }
        p.restore()
      }
  }
  const tex = new CanvasTexture(paper)
  tex.wrapS = tex.wrapT = RepeatWrapping
  return tex
}
const bark = 0x62412b
function plant(kind: string, r: Random, low: boolean) {
  const s = new Shape(),
    rand = r.range
  function crown(x: number, y: number, z: number, w: number, h: number, c: number) {
    s.sweep(
      [
        [x, y - h, z, 0.02],
        [x, y - h * 0.53, z, w * 0.86],
        [x, y, z, w],
        [x + w * 0.09, y + h * 0.56, z, w * 0.76],
        [x, y + h, z, 0.01],
      ],
      c,
      low ? 5 : 9,
      0.23,
      (i, _j, _y, col) => col.multiplyScalar(0.45 + i * 0.23 + rand(-0.08, 0.08)),
    )
  }
  if (kind === 'stone') {
    const h = rand(0.42, 1.04)
    const c = r.next() > 0.42 ? 0x938778 : 0x696864
    s.sweep(
      [
        [0, -0.66, 0, 0.64, 0.59],
        [0, 0.06, 0, 1.18, 0.79],
        [0.19, h * 0.75, 0.07, 0.91, 0.67],
        [0.31, h, 0.12, 0.66, 0.42],
        [0.3, h + 0.02, 0.13, 0.002],
      ],
      c,
      7,
      0.135,
      (i, _j, _y, col) => col.multiplyScalar([0.45, 0.74, 0.89, 1.16, 1.1][i]),
    )
    s.sweep(
      [
        [-0.69, -0.3, 0.17, 0.48],
        [-0.73, 0.27, 0.21, 0.52],
        [-0.69, 0.39, 0.27, 0.31],
        [-0.68, 0.4, 0.28, 0.01],
      ],
      c,
      6,
      0.13,
    )
    if (!low)
      for (const sign of [-1, 1]) {
        const x = sign * 0.63,
          y = sign > 0 ? h * 0.83 : h * 0.47,
          z = sign * 0.44
        s.sweep(
          [
            [x, -0.44, z, 0.58, 0.35],
            [x, 0.12, z, 0.61, 0.47],
            [x + 0.14, y, z + 0.22, 0.44, 0.32],
            [x + 0.12, y + 0.05, z + 0.22, 0.01],
          ],
          sign > 0 ? 0x8d857e : 0x716864,
          5,
          0.082,
          (i, _j, _y, col) => col.multiplyScalar(0.64 + i * 0.18),
        )
      }
  } else if (kind === 'grass' || kind === 'reed' || kind === 'bloom') {
    const reed = kind === 'reed',
      flowers = kind === 'bloom'
    const tip = reed ? 0xc0c868 : r.next() > 0.45 ? 0xd7cf88 : 0xbecd72
    for (let i = 0; i < (flowers ? 5 : 16); i++) {
      const x = rand(-0.45, 0.45),
        z = rand(-0.42, 0.42),
        y = rand(0.13, 0.42) * (reed ? 2.6 : 1),
        v = new Vector3(x * 1.38, y, z * 1.4)
      const width = reed ? 0.042 : 0.019
      const dx = width * Math.cos(i * 2.39),
        dz = width * Math.sin(i * 2.39)
      const a = new Vector3(x - dx, -0.125, z - dz),
        b = new Vector3(x + dx, -0.125, z + dz)
      const u = new Vector3(x * 1.13 - dx * 0.67, y * 0.68, z * 1.07 - dz * 0.67)
      const w = new Vector3(x * 1.13 + dx * 0.67, y * 0.68, z * 1.07 + dz * 0.67)
      s.tri(a, b, w, 0x39592c, 0x8f9c42)
      s.tri(a, w, u, 0x718942, 0x8f9c42)
      s.tri(u, w, v, 0x8f9c42, tip)
      if (flowers || (reed && i % 3 === 0)) {
        const c = reed ? 0x9b6530 : i % 2 ? 0xffbe24 : 0xfff5d8
        s.sweep(
          [
            [v.x, y - 0.04, v.z, 0.008],
            [v.x, y, v.z, reed ? 0.02 : 0.058],
            [v.x, y + (reed ? 0.16 : 0.03), v.z, 0.012],
          ],
          c,
          5,
        )
      }
    }
  } else if (kind === 'branch') {
    s.sweep(
      [
        [-1, 0.03, 0, 0.11],
        [0, 0.12, 0.06, 0.09],
        [0.46, 0.07, -0.04, 0.06],
        [1, 0.07, 0.2, 0.001],
      ],
      bark,
      6,
    )
  } else if (kind === 'bush') {
    for (let i = 0; i < 6; i++)
      crown(
        rand(-0.6, 0.6),
        rand(0.27, 0.7),
        rand(-0.54, 0.54),
        rand(0.34, 0.63),
        0.5,
        i % 2 ? 0x658d26 : 0x42863a,
      )
  } else {
    const pine = kind === 'pine',
      dead = kind === 'dead',
      flat = kind === 'acacia',
      h = pine ? 8 : flat ? 4 : rand(4.1, 6.9)
    const lean = pine ? rand(-0.3, 0.3) : rand(-0.94, 0.94)
    s.sweep(
      [
        [0, -0.69, 0, 0.39],
        [0, 0.3, 0, 0.27],
        [lean * 0.34, h * 0.43, 0, 0.18],
        [lean, h * 0.86, 0.2, 0.09],
        [lean, h, 0, 0.01],
      ],
      bark,
      low ? 4 : 7,
      0.16,
    )
    if (!low && !pine) {
      for (let i = 0; i < 5; i++) {
        const u = Math.cos(i * 2.39 + h),
          v = Math.sin(i * 2.39 + h)
        s.sweep(
          [
            [lean * 0.08, 0.92, 0, 0.17],
            [u * 0.33, 0.049, v * 0.33, 0.112],
            [u * 0.8, -0.184, v * 0.8, 0.03],
          ],
          0x634739,
          5,
          0.09,
        )
      }
    }
    if (kind === 'palm') {
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          u = Math.cos(a),
          v = Math.sin(a),
          height = h + rand(0.32, 1.48)
        const tip = new Vector3(lean + u * 3, height - rand(1, 2.4), v * 3)
        const base = new Vector3(lean, h - 0.4, 0)
        const l = new Vector3(lean + u * 1.66 - v * 0.51, height, v * 1.66 + u * 0.51)
        const m = new Vector3(lean + u * 1.66 + v * 0.51, height, v * 1.66 - u * 0.51)
        s.tri(base, l, m, 0x296245, 0x53833a)
        s.tri(l, m, tip, 0x53833a, 0x9aaf49)
      }
    } else if (pine) {
      const count = low ? 3 : 11
      for (let i = 0; i < count; i++) {
        const y = (i / count) * 5 + 2.1,
          w = (1 - i / count) * rand(1.15, 1.86) + 0.35,
          x = (lean * y) / h
        const path: Ring[] = [
          [x, y + 0.08, 0, 0.05],
          [x, y, 0, w],
          [x, y + 0.88, 0, w * 0.63],
          [x, y + 2.3, 0, 0.008],
        ]
        s.sweep(path, i % 2 ? 0x246345 : 0x1c5941, low ? 6 : 12, 0.32, (j, k, _y, col) =>
          col.multiplyScalar(0.51 + 0.32 * j + (k % 3) * 0.1 + i * 0.036),
        )
      }
    } else {
      for (let i = 0; i < (low ? 4 : 7); i++) {
        const t = i * 2.4 + 0.26 * Math.cos(i * h),
          x = Math.cos(t) * rand(1, flat ? 3.7 : 2.44),
          z = Math.sin(t) * rand(1, flat ? 3.7 : 2.44),
          y = h + (flat ? rand(-0.5, 0.45) : rand(-1.56, 1.03))
        if (!low || dead)
          s.sweep(
            [
              [lean * 0.35, h * 0.4, 0, 0.14],
              [lean + x * 0.76, y - 0.77, z * 0.76, 0.09],
              [lean + x, y + 0.26, z, 0.01],
            ],
            bark,
            5,
          )
        if (dead) continue
        if (!low)
          for (const sign of [-1, 1]) {
            s.sweep(
              [
                [lean + x * 0.58, y - 1.46, z * 0.67, 0.081],
                [lean + x + sign * 0.82, y - 0.45, z - sign * 0.72, 0.047],
                [lean + x + sign * 1.23, y + 0.42, z - sign * 0.87, 0.013],
              ],
              bark,
              5,
            )
          }
        const c = flat ? 0xa1ae55 : [0x648143, 0x889d4f, 0x42755e, 0x49794b][i % 4]
        crown(
          lean + x,
          y,
          z,
          flat ? 2.3 : 1.62 + 0.35 * Math.sin(t * 7),
          flat ? 0.76 : 1.4 + 0.39 * Math.cos(t * h),
          c,
        )
        for (let leaf = 0; leaf < 46; leaf++) {
          const a = r.next() * 6.28,
            d = rand(0.75, flat ? 2.42 : 1.96)
          const lx = lean + x + d * Math.cos(a),
            lz = z + d * Math.sin(a)
          const ly = y + rand(-0.91, 1.32) * (flat ? 0.52 : 1)
          const f = Math.sin(a),
            q = Math.cos(a)
          const tip = new Vector3(lx + q * 0.31, ly + 0.092, lz + f * 0.31)
          const l = new Vector3(lx + f * 0.19, ly + 0.163, lz - q * 0.19)
          const m = new Vector3(lx - f * 0.19, ly - 0.054, lz + q * 0.19)
          const b = new Vector3(lx - q * 0.29, ly - 0.18, lz - f * 0.29)
          s.tri(b, l, m, c)
          s.tri(l, m, tip, c, 0xb8c774)
        }
        if (!low)
          for (let j = 0; j < 3; j++)
            crown(
              lean + x + rand(-1.3, 1.3),
              y + rand(-0.78, 0.94),
              z + rand(-1.4, 1.4),
              rand(0.59, 1.04),
              flat ? 0.49 : 0.9,
              c,
            )
      }
    }
  }
  return s.mesh(kind === 'stone')
}
interface Instance {
  x: number
  y: number
  z: number
  size: number
  rotation: number
  tint: number
  key: number
}
export function flora(
  map: Island,
  scene: Scene,
  t: { value: number },
  shade: (x: number, z: number, r: number) => void,
) {
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  const spray = foliage()
  mat.addEventListener('dispose', () => spray.dispose())
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.spray = { value: spray }
    shader.fragmentShader =
      'uniform sampler2D spray; varying vec3 vSprig;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    if(vSprig.z>.37){
      vec3 spraySample=texture2D(spray,vSprig.xy).rgb;
      if(spraySample.b<.28) discard;
      diffuseColor.rgb*=.47+1.03*spraySample.r;
      diffuseColor.g*=1.08;
    }`,
      )
    shader.uniforms.time = t
    shader.vertexShader =
      'uniform float time; varying vec3 vSprig;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 float wind=time*1.38+instanceMatrix[3].x*.69+instanceMatrix[3].z*.418;
 float height=max(0.,position.y);
 float leaf=step(color.r*.89,color.g);
 vSprig=vec3(.64*(position.xy+vec2(position.z*.615,position.z*.82-position.x*.14)),leaf*step(.55,height)*step(color.b*1.18,color.g));
 transformed.x+=leaf*height*(.018*sin(wind+height)+.009*sin(wind*2.63+position.z*5.));
 transformed.z+=leaf*.009*height*sin(wind*1.33+position.x);
 vColor.rgb*=.86+.19*clamp((position.y+.23)*.31,0.,1.);
 vColor.rgb+=leaf*color.rgb*max(0.,normal.y)*.091;`,
      )
  }
  const r = new Random(map.seed + 32),
    dummy = new Object3D(),
    tint = new Color()
  const groups = new Map<string, Instance[]>()
  function add(name: string, x: number, z: number, size: number) {
    if (['tree', 'acacia', 'pine', 'stone', 'bush'].includes(name))
      shade(x, z, size * (name === 'stone' || name === 'bush' ? 1.45 : 4.85))
    const group = name + ' ' + Math.floor(r.next() * (name === 'grass' ? 1 : 3))
    let data = groups.get(group)
    if (!data) {
      data = []
      groups.set(group, data)
    }
    data.push({
      x,
      y: map.height(x, z),
      z,
      rotation: r.next() * 6.28,
      size,
      tint: r.range(0.69, 1.3),
      key: Math.floor((x + map.half) / cell) + (Math.floor((z + map.half) / cell) * map.half * 2) / cell,
    })
  }
  for (const p of map.rocks) add('stone', p.x, p.z, r.range(0.67, 3.1))
  for (let i = 0; i < (map.atlas ? 142000 : 62000); i++) {
    const x = map.atlas ? r.range(-328, 329) : r.range(-190, 190),
      z = map.atlas ? r.range(-310, 304) : r.range(-175, 175),
      h = map.height(x, z),
      w = map.wet(x, z),
      s = map.slope(x, z),
      level = h - map.water(x, z)
    if (level < -0.35 || h > 47) continue
    if (s > 0.69 || level < 0.66) {
      if (r.next() < 0.16) add('stone', x, z, r.range(0.25, 2.75))
      else if (map.fresh(x, z) && s < 0.53) add('reed', x, z, r.range(0.64, 1.4))
      continue
    }
    const meadow = !map.atlas && Math.hypot(x - 34, z - 90) < 17
    if (
      i < (map.atlas ? 23500 : 11200) &&
      !meadow &&
      h > 3 &&
      w + 0.19 * map.noise(x * 0.058, z * 0.058) + r.range(-0.2, 0.2) > 0.39
    ) {
      add(
        r.next() < 0.044
          ? 'dead'
          : map.temperature(x, z) > 0.6
            ? w > 0.56
              ? 'palm'
              : 'acacia'
            : h > 18 || map.temperature(x, z) < 0.29
              ? 'pine'
              : w < 0.39
                ? 'acacia'
                : 'tree',
        x,
        z,
        r.range(0.48, 1.46),
      )
    } else if (i < (map.atlas ? 33000 : 15100) && w > 0.27 && !meadow)
      add(r.next() < 0.1 ? 'branch' : 'bush', x, z, r.range(0.26, 0.85))
    else if (w > 0.08 && level > 1.4) add(r.next() < 0.09 ? 'bloom' : 'grass', x, z, r.range(0.64, 1.58))
  }
  for (let i = 0; i < (map.atlas ? 0 : 1800); i++)
    add(r.next() < 0.1 ? 'bloom' : 'grass', r.range(24, 44), r.range(79, 102), r.range(0.58, 1.21))
  const batches: {
    near: InstancedMesh
    far: InstancedMesh | null
    data: Instance[]
    tree: boolean
    grass: boolean
    name: string
  }[] = []
  for (const [tag, data] of groups) {
    const name = tag.split(' ')[0],
      grass = ['reed', 'grass', 'bloom'].includes(name),
      tree = ['tree', 'pine', 'acacia', 'palm'].includes(name)
    const near = new InstancedMesh(plant(name, r, false), mat, data.length)
    scene.add(near)
    near.receiveShadow = true
    near.castShadow = !grass
    near.frustumCulled = false
    const card = tree ? canopy(name, Math.floor(r.next() * 2000)) : null
    const far = card ? new InstancedMesh(card.g, card.mat, data.length) : null
    if (far) {
      scene.add(far)
      far.frustumCulled = false
      far.castShadow = false
    }
    batches.push({ data, near, far, grass, tree, name })
  }
  return (
    eye: Vector3,
    focus: Vector3,
    density: number,
    grassDensity: number,
    range: number,
    s: State,
    frustum: Frustum,
  ) => {
    const here = new Vector3()
    // Bucket town footprints, including outer wards. The old 30 m radius missed
    // trees growing through outlying plots after a historical advance.
    type Clearing = { x: number; z: number; kind?: string }
    const grid = new Map<number, Clearing[]>()
    const cell = (x: number, z: number) => Math.floor(x / 12) + Math.floor(z / 12) * 512
    const clear = (b: Clearing) => {
      const k = cell(b.x, b.z)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const n = k + i + j * 512
          if (!grid.has(n)) grid.set(n, [])
          grid.get(n)!.push(b)
        }
    }
    for (const g of s.civic.societies) {
      if (!g.adults && !g.children && !g.elders) continue
      clear(g)
      for (const b of g.plots) clear(b)
      for (const b of s.age.polities[g.id].colony) clear(b)
    }
    for (const b of s.age.realm.myth.monuments) clear(b)
    for (const p of Object.values(s.age.polities)) {
      for (const d of p.kin?.graves ?? [])
        if ((d.x - eye.x) ** 2 + (d.z - eye.z) ** 2 < 148 ** 2) clear(d)
    }
    // Keep track beds and established caravan routes free of boulders.
    for (const link of s.civic.links) {
      if (
        link.sea ||
        (!link.trades && ![link.a, link.b].every((id) => s.age.polities[id]?.adopted.includes('Rail')))
      )
        continue
      for (const q of link.path) {
        if ((q.x - eye.x) ** 2 + (q.z - eye.z) ** 2 < 230 ** 2) clear(q)
      }
    }
    const autumn = Math.max(0, Math.sin((s.tick * Math.PI) / 10800 - Math.PI * 0.7))
    const vx = focus.x - eye.x,
      vz = focus.z - eye.z,
      vy = focus.y - eye.y,
      span = vx * vx + vz * vz
    for (const { near, far, data, tree, grass, name } of batches) {
      near.count = 0
      if (far) far.count = 0
      const limit = data.length * (grass ? grassDensity : tree ? density : name === 'stone' ? 1 : 0.72)
      for (let j = 0; j < limit; j++) {
        const a = data[j],
          ds = (eye.x - a.x) ** 2 + (eye.z - a.z) ** 2 + (eye.y - a.y) ** 2
        if (
          (name === 'stone' && a.y > 9 && ds > (a.size > 2.05 ? 78000 : 7400)) ||
          ds > (grass ? 24 : tree || name === 'stone' ? 860 : 58) ** 2 * range * range ||
          (ds > 5400 && name === 'stone' && a.size < 1.65) ||
          (ds < 1.25 * 1.25 && !grass)
        )
          continue
        here.set(a.x, a.y + (tree ? 4 : 0), a.z)
        if (
          frustum.planes.some(
            (plane) => plane.distanceToPoint(here) < -Math.max(10, Math.sqrt(ds) * 0.24),
          )
        )
          continue
        if (
          grid
            .get(cell(a.x, a.z))
            ?.some(
              (b) =>
                (b.x - a.x) ** 2 + (b.z - a.z) ** 2 <
                (b.kind === 'Airfield' ? 67 : tree ? 34 : grass ? 8 : name === 'stone' ? 24 : 14),
            )
        )
          continue
        if (!grass && ds < 60 ** 2) {
          const f = Math.max(
            0,
            Math.min(0.97, ((a.x - eye.x) * vx + (a.z - eye.z) * vz) / Math.max(0.0001, span)),
          )
          const h = eye.y + vy * f - a.y
          if (
            h > -2 &&
            h < (tree ? 12 : 2) * a.size &&
            Math.hypot(a.x - eye.x - f * vx, a.z - eye.z - f * vz) <
              (tree ? (name === 'acacia' ? 5.8 : 4.6) : 1.22) * a.size + 0.72
          )
            continue
        }
        const mesh = far && ds > (22 * range) ** 2 ? far : near
        dummy.position.set(a.x, a.y - 0.03, a.z)
        dummy.rotation.y = mesh === far ? Math.atan2(eye.x - a.x, eye.z - a.z) : a.rotation
        const k = grass && name !== 'reed' ? Math.min(1, 0.22 + 1.8 * (s.food[a.key] || 0)) : 1
        const crag = name === 'stone' && a.y > 9
        dummy.scale.set(
          a.size * k * (crag ? 1.37 : 1),
          a.size * k * (tree ? 0.74 + 0.42 * a.tint : crag ? 1.41 : 1),
          a.size * k,
        )
        dummy.updateMatrix()
        mesh.setMatrixAt(mesh.count, dummy.matrix)
        const rust = name === 'tree' ? autumn * (0.54 + 0.38 * Math.sin(a.x)) : 0
        mesh.setColorAt(
          mesh.count++,
          tint.setRGB(
            a.tint * (1 + 1.8 * rust + (tree ? 0.19 * Math.cos(a.x * 0.29) : 0)),
            (a.tint * 0.94 + 0.06) * (1 - 0.55 * rust),
            (0.91 * a.tint + 0.09) * (1 - 0.55 * rust),
          ),
        )
      }
      for (const mesh of [near, far])
        if (mesh) {
          mesh.visible = mesh.count > 0
          if (!mesh.visible) continue
          mesh.instanceMatrix.clearUpdateRanges()
          mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        }
    }
  }
}
