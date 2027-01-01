import { detail } from './detail'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  DataTexture,
  LinearFilter,
  LinearMipMapLinearFilter,
  type Scene,
} from 'three'
import { clamp, Random, smooth } from '../world/math'
import type { Island } from '../world/island'
import type { State } from '../sim/model'
import { cell } from '../sim/grid'
export const layers = [
  'Natural',
  'Elevation',
  'Moisture',
  'Forage',
  'Population',
  'Predators',
  'Movement',
]
export function ground(map: Island, scene: Scene) {
  const n = map.n,
    pos = new Float32Array(n * n * 3),
    colors = new Float32Array(pos.length),
    index = []
  const color = new Color(),
    rock = new Color(),
    r = new Random(map.seed)
  const sand = new Color(0xf9dc98),
    snow = new Color(0xf6f5ef),
    dry = new Color(0xd5ac48),
    light = new Color(0xaac54b),
    forest = new Color(0x327342)
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) - map.half,
      z = Math.floor(i / n) - map.half,
      y = map.heights[i],
      s = map.slopes[i],
      wet = map.moisture[i]
    pos.set([x, y, z], i * 3)
    if (i % n && i >= n && y > -5) index.push(i - n - 1, i - 1, i - n, i - n, i - 1, i)
    const fine = map.noise(0.31 * x, 0.31 * z),
      d = map.noise(0.13 * x, 0.13 * z)
    color
      .copy(dry)
      .lerp(light, smooth(-0.12, 0.34, wet + d * 0.16))
      .lerp(forest, smooth(0.2, 0.92, wet + d * 0.17))
    color.lerp(sand, smooth(2.4, 0.28, y - map.waters[i] + d * 0.67))
    rock.set(0x605651).lerp(new Color(0xb2a79a), clamp(0.4 + d * 0.32 + fine * 0.16 + (y % 3) * 0.055))
    color.lerp(rock, Math.max(smooth(0.41, 1.08, s + 0.25 * d + 0.1 * fine), smooth(26, 49, y)))
    color.lerp(snow, smooth(39, 61, y - s * 2.6 + d * 5))
    color.multiplyScalar(0.97 + 0.17 * fine + r.range(-0.066, 0.066) + 0.09 * d)
    color.toArray(colors, i * 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  const attr = new BufferAttribute(colors.slice(), 3)
  g.setAttribute('color', attr)
  g.setIndex(index)
  g.computeVertexNormals()
  const pixels = new Uint8Array(256 ** 2 * 4)
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4) % 256,
      z = Math.floor(i / 1024)
    const v = clamp(
      218 + map.noise(x / 12, z / 12) * 14 + map.noise(x / 3, z / 3) * 21 + r.range(-26, 26),
      0,
      255,
    )
    pixels.set([v, v, v, 255], i)
  }
  const tex = new DataTexture(pixels, 256, 256)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.minFilter = LinearMipMapLinearFilter
  tex.magFilter = LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: tex }
    shader.vertexShader =
      'varying vec3 terrain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrain=position;',
      )
    shader.fragmentShader =
      'uniform sampler2D grain; varying vec3 terrain;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 p=terrain.xz+terrain.y*vec2(.26,.62);
 float cliff=smoothstep(18.,42.,terrain.y);
 vec2 face=terrain.xz*vec2(.023,.017)+terrain.y*vec2(.002,.004);
 float crack=texture2D(grain,face).r-.84;
 float vein=texture2D(grain,face*vec2(2.,.33)).r-.84;
 diffuseColor.rgb*=1.+cliff*clamp(crack*3.+vein*2.6,-.53,.85);
 diffuseColor.rgb+=vec3(.26,.25,.215)*smoothstep(42.,67.,terrain.y+vein*54.);
 
 diffuseColor.rgb*=texture2D(grain,p*.083).r*texture2D(grain,p*.42).r*1.33;`,
      )
  }
  const mesh = new Mesh(g, mat)
  mesh.receiveShadow = true
  mesh.castShadow = true
  scene.add(mesh)
  const recent = new Float32Array(n * n)
  let prev = -1
  return {
    mesh,
    dispose() {
      tex.dispose()
    },
    lod: detail(g, map),
    shade(x: number, z: number, r: number) {
      for (let j = Math.floor(z - r); j <= z + r; j++)
        for (let i = Math.floor(x - r); i <= x + r; i++) {
          const k = ((j + map.half) * n + i + map.half) * 3
          const f = 1 - 0.59 * smooth(r, 0, Math.hypot(i - x, j - z))
          for (let c = 0; c < 3; c++) colors[k + c] *= f
        }
    },
    paint(layer: number, s: State) {
      if (layer === 0 && prev === 0) return
      prev = layer
      if (!layer) {
        attr.array.set(colors)
        attr.needsUpdate = true
        return
      }
      if (layer === 6) for (let i = 0; i < recent.length; i++) recent[i] *= 0.95
      else recent.fill(0)
      if (layer >= 4)
        for (const a of s.animals) {
          if (layer === 5 && a.kind !== 'Duskfang') continue
          const j = Math.round(a.x) + map.half + (Math.round(a.z) + map.half) * n,
            m = layer === 6 ? 2 : 12
          for (let z = -m; z <= m; z++)
            for (let x = -m; x <= m; x++)
              recent[j + z * n + x] += Math.max(0, 1 - Math.hypot(x, z) / m) * (layer === 4 ? 0.28 : 1)
        }
      const teal = new Color(0x1bd8b7),
        warm = new Color(0xffb836)
      for (let i = 0; i < n * n; i++) {
        const k = Math.floor((i % n) / cell) + (Math.floor(i / n / cell) * (n - 1)) / cell
        const val =
          layer === 1
            ? clamp(map.heights[i] / 58)
            : layer === 2
              ? map.moisture[i]
              : layer === 3
                ? s.food[k] || 0
                : recent[i]
        color
          .set(0x162951)
          .lerp(teal, clamp(val * 2))
          .lerp(warm, clamp(val * 2 - 1))
          .toArray(attr.array, i * 3)
      }
      attr.needsUpdate = true
    },
  }
}
