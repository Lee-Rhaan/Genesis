import { population, complete } from '../sim/society'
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
  'Wildlife trails',
  'Temperature',
  'Rainfall',
  'Fertility',
  'Freshwater',
  'People',
  'Territories',
  'Settlements',
  'Trade',
  'Knowledge',
  'Migration',
  'Conflicts',
  'Scouting',
]
export function ground(map: Island, scene: Scene) {
  const n = map.n,
    pos = new Float32Array(n * n * 3),
    colors = new Float32Array(pos.length),
    index = []
  const color = new Color(),
    rock = new Color(),
    sediment = new Color(0xc2b7a2),
    mud = new Color(0x826043),
    r = new Random(map.seed)
  const sand = new Color(0xeac58e),
    snow = new Color(0xf6f5ef),
    dry = new Color(0xcf9453),
    light = new Color(0xb2ba60),
    forest = new Color(0x316446)
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) - map.half,
      z = Math.floor(i / n) - map.half,
      y = map.heights[i],
      s = map.slopes[i],
      wet = map.moisture[i]
    pos.set([x, y, z], i * 3)
    if (i % n && i >= n) index.push(i - n - 1, i - 1, i - n, i - n, i - 1, i)
    const fine = map.noise(0.31 * x, 0.31 * z),
      d = map.noise(0.13 * x, 0.13 * z)
    color
      .copy(dry)
      .lerp(light, smooth(-0.12, 0.34, wet + d * 0.16))
      .lerp(forest, smooth(0.2, 0.92, wet + d * 0.17))
    color.lerp(mud, smooth(0.59, 0.97, wet) * smooth(3, 0, y - map.waters[i]))
    color.lerp(sand, smooth(2.7, 0.18, y - map.waters[i] + d * 0.67) * (map.waters[i] > 0.12 ? 0.24 : 1))
    rock.set(0x484447).lerp(sediment, clamp(0.4 + d * 0.32 + fine * 0.16 + (y % 3) * 0.055))
    color.lerp(rock, Math.max(smooth(0.37, 0.85, s + 0.25 * d + 0.1 * fine), smooth(26, 49, y)))
    color.lerp(snow, smooth(37, 51, y - s * 5 + d * 6 + 10 * (0.5 - map.temperature(x, z))))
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
    pixels.set(
      [
        v,
        clamp(130 + 105 * map.noise(x / 8, z / 8), 0, 255),
        clamp(170 + 58 * map.noise(x / 12, z / 1.5) + r.range(-24, 24), 0, 255),
        255,
      ],
      i,
    )
  }
  const tex = new DataTexture(pixels, 256, 256)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.minFilter = LinearMipMapLinearFilter
  tex.magFilter = LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  const tide = { value: 0 }
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tide = tide
    shader.uniforms.grain = { value: tex }
    shader.vertexShader =
      'varying vec3 terrain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrain=position;',
      )
    shader.fragmentShader =
      'uniform float tide;uniform sampler2D grain; varying vec3 terrain;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>

 vec3 normalGeo=normalize(abs(cross(dFdx(terrain),dFdy(terrain))));
 vec2 p=terrain.xz+terrain.y*vec2(.26,.62);
 float cliff=smoothstep(.13,.52,1.-normalGeo.y);
 vec3 micro=texture2D(grain,p*.27).rgb;
 vec3 grainy=texture2D(grain,p*.066).rgb;
 vec2 face=vec2(dot(terrain.xz,vec2(.83,.53)),terrain.y+.17*terrain.x+.4*grainy.g);
 vec3 seam=texture2D(grain,face*vec2(.033,.021)).rgb;
 float beds=sin((face.y+3.2*seam.b+micro.r*.1)*5.3);
 float strata=1.-smoothstep(.005,.24+fwidth(beds),abs(beds));
 float fracture=(smoothstep(.41,.56,seam.g)*.31+.82)*(1.-.22*strata);
 float soilMix=smoothstep(.32,.76,grainy.g*.69+micro.g*.31);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.17,1.04,.82),soilMix*(1.-cliff));
 float stone=fracture*mix(.64,1.21,seam.b)*(.55+.94*grainy.g);
 float grit=(micro.r-.855)*1.46+(grainy.r-.855)*1.08;
 diffuseColor.rgb*=mix(vec3(1.)+vec3(.22,.115,.01)*(grainy.g-.5),vec3(stone),cliff);
 diffuseColor.rgb*=max(.48,.99+grit);
 if(cameraPosition.y<-.08){
 float ripple=sin(2.36*p.x+sin(3.1*p.y+tide*.53))+sin(2.57*p.y+sin(p.x*4.-tide*.47));
 diffuseColor.rgb=vec3(.14,.38,.41)*grainy.r*(.72+micro.g*.65+pow(max(0.,1.-abs(ripple)),6.)*.46);
 }`,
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
    tide,
    dispose() {
      tex.dispose()
    },
    lod: detail(g, map),
    shade(x: number, z: number, r: number) {
      for (let j = Math.floor(z - r); j <= z + r; j++)
        for (let i = Math.floor(x - r); i <= x + r; i++) {
          const k = ((j + map.half) * n + i + map.half) * 3
          const f = 1 - 0.27 * smooth(r, 0, Math.hypot(i - x, j - z))
          for (let c = 0; c < 3; c++) colors[k + c] *= f
        }
    },
    paint(layer: number, s: State, subject = 0) {
      if (layer === 0 && prev === 0) return
      prev = layer
      if (!layer) {
        attr.array.set(colors)
        attr.needsUpdate = true
        return
      }
      if (layer === 6) for (let i = 0; i < recent.length; i++) recent[i] *= 0.95
      else recent.fill(0)
      if (layer >= 4 && layer <= 6)
        for (const a of s.animals) {
          if (layer === 5 && a.kind !== 'Duskfang') continue
          const j = Math.round(a.x) + map.half + (Math.round(a.z) + map.half) * n,
            m = layer === 6 ? 2 : 12
          for (let z = -m; z <= m; z++)
            for (let x = -m; x <= m; x++)
              recent[j + z * n + x] += Math.max(0, 1 - Math.hypot(x, z) / m) * (layer === 4 ? 0.28 : 1)
        }
      if (layer >= 11) {
        function signal(x: number, z: number, r: number, v: number) {
          const x0 = Math.round(x) + map.half,
            z0 = Math.round(z) + map.half
          for (let dz = -r; dz <= r; dz++)
            for (let dx = -r; dx <= r; dx++) {
              const j = x0 + dx + (z0 + dz) * n
              if (dx * dx + dz * dz > r * r || map.heights[j] < map.waters[j]) continue
              if (layer === 12) recent[j] = v
              else recent[j] = Math.max(recent[j], v * (1 - Math.sqrt(dx * dx + dz * dz) / r))
            }
        }
        for (const g of s.civic.societies) {
          if (!population(g)) continue
          if (layer === 11) signal(g.x, g.z, 35, population(g) / 40)

          if (layer === 13) for (const b of g.plots) if (complete(b)) signal(b.x, b.z, 11, 1)
          if (layer === 15)
            signal(g.x, g.z, 39, (g.crafts.length + s.age.polities[g.id].adopted.length) / 27)
          if (layer === 16) for (const p of g.route) signal(p.x, p.z, 8, 1)
        }
        if (layer === 12 || layer === 18) {
          const side = (map.half * 2) / cell,
            paint = (k: number, c: number) => {
              const j = (k % side) * cell + Math.floor(k / side) * cell * n
              for (let z = 0; z < cell; z++) recent.fill(c, j + z * n, j + z * n + cell)
            }
          if (layer === 12) {
            const colors = new Map(s.civic.societies.map((g) => [g.id, g.color]))
            const a = s.age.claims
            for (let i = 0; i < a.length; i += 2) paint(a[i], colors.get(a[i + 1]) ?? 0)
            for (const k of s.age.borders) paint(k, 0xf19152)
          } else {
            const g = s.age.polities[subject] ?? Object.values(s.age.polities)[0]
            if (g) for (const k of g.known) paint(k, 1)
          }
        }
        if (layer === 17) {
          for (const c of s.age.conflicts) signal(c.x, c.z, 14, 0.6)
          for (const t of s.age.pairs)
            if (t.war) {
              const route = s.civic.links.find((l) => l.a === t.a && l.b === t.b)
              if (route) for (const k of route.path) signal(k.x, k.z, 10, 1)
            }
        }
        if (layer === 14)
          for (const l of s.civic.links) if (l.trades) for (const p of l.path) signal(p.x, p.z, 7, 1)
        if (layer === 16)
          for (const e of s.events) if (e.category === 'migration') signal(e.x, e.z, 12, 0.7)
      }
      const teal = new Color(0x1bd8b7),
        warm = new Color(0xffb836)
      for (let i = 0; i < n * n; i++) {
        const k = Math.floor((i % n) / cell) + (Math.floor(i / n / cell) * (n - 1)) / cell
        const x = (i % n) - map.half,
          z = Math.floor(i / n) - map.half
        const region = s.civic.climates[map.zones[i]]
        if (layer === 12 && recent[i]) {
          color.setHex(recent[i]).toArray(attr.array, i * 3)
          continue
        }
        const val =
          layer === 7
            ? map.temperature(x, z) + region.heat
            : layer === 8
              ? region.rain
              : layer === 9
                ? map.fertility(x, z)
                : layer === 10
                  ? clamp(1 - map.basin(x, z) / 48) * region.water
                  : layer === 1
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
