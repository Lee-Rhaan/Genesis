import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipMapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  type Scene,
} from 'three'
import { cell } from '../sim/grid'
import type { State } from '../sim/model'
import { complete, population } from '../sim/society'
import type { Island } from '../world/island'
import { clamp, Random, smooth } from '../world/math'
import { detail } from './detail'
import { groundCover } from './surfaces'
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
    sediment = new Color(0xe1c8ab),
    mud = new Color(0x826043),
    r = new Random(map.seed)
  const sand = new Color(0xeac58e),
    snow = new Color(0xf6f5ef),
    dry = new Color(0xc99b62),
    light = new Color(0xa4b264),
    forest = new Color(0x3c7348)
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
    rock.set(0x384252).lerp(sediment, clamp(0.27 + d * 0.43 + fine * 0.14 + (y % 5) * 0.049))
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
        clamp(255 - Math.abs(map.noise(x / 24, z / 14) + 0.33 * map.noise(x / 9, z / 8)) * 422, 0, 255),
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
  const litter = groundCover(map.seed),
    natural = { value: 1 }
  const tide = { value: 0 }
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tide = tide
    shader.uniforms.natural = natural
    shader.uniforms.coverMap = { value: litter }
    shader.uniforms.grain = { value: tex }
    shader.vertexShader =
      'varying vec3 terrain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrain=position;',
      )
    shader.fragmentShader =
      'uniform float tide,natural;uniform sampler2D grain,coverMap; varying vec3 terrain;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>


 vec3 originalColor=diffuseColor.rgb;
 vec3 slopeN=normalize(abs(cross(dFdx(terrain),dFdy(terrain))));
 float nearEye=1.-smoothstep(18.,77.,length(vViewPosition));
 vec2 p=terrain.xz+terrain.y*vec2(.26,.62);
 float cliff=smoothstep(.08,.42,1.-slopeN.y);
 vec3 micro=texture2D(grain,p*.24).rgb;
 vec4 grainy=texture2D(grain,p*.044);
 // Horizontal erosion seams cut across a separate vertical fracture field.
 // Project both faces and blend on slopes to avoid stretched texture streaks.
 float level=terrain.y+.079*terrain.x+.136*terrain.z + grainy.g*1.145 +
   1.21*sin(terrain.z*.119+terrain.x*.023);
 vec2 layer=vec2(.026,.039);
 vec4 ridgeX=texture2D(grain,vec2(terrain.z,level)*layer);
 vec4 ridgeZ=texture2D(grain,vec2(terrain.x,level)*layer);
 vec4 rock=mix(ridgeX,ridgeZ,smoothstep(-.44,.44,slopeN.z-slopeN.x));
 float bands=level*.821+rock.b*.567+grainy.r*2.5;
 float sand=(1.-cliff)*(1.-smoothstep(.24,2.45,terrain.y));
 vec2 fleck=texture2D(coverMap,p*.252).rg;
 vec2 grain2=texture2D(coverMap,vec2(.63*terrain.x+.58*terrain.z,.58*terrain.x-.63*terrain.z)*.51).rg;
 float gravel=(fleck.g-.49)*.77+(grain2.g-.49)*.41;
 float blades=(fleck.r-.47)*1.19+(grain2.r-.47)*.78;
 float fissure=abs(fract(bands*.46)-.5);
 float blend=clamp(.5*fwidth(bands),.008,.32);
 float shelf=smoothstep(.03,.082+blend,fissure);
 float edge=(1.-smoothstep(.032,.133+blend,abs(fissure-.127)))*(1.-blend*3.);
 float escarpment=.62+.28*rock.g+.27*grainy.g+.22*rock.b;
 float fracture=(1.-.32*smoothstep(.45,.97,rock.a))*(1.-.29*smoothstep(.6,.98,grainy.a));
 float bedrock=fracture*escarpment*(.61+.45*shelf+.23*edge);
 vec3 deposit=mix(vec3(.68,.84,.95),vec3(1.36,1.12,.96),smoothstep(.21,.82,rock.g*.72+grainy.g*.28));
 float soilMix=smoothstep(.29,.69,grainy.g*.69+micro.g*.31);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.01,.72),soilMix*(1.-cliff));
 float grit=(micro.r-.855)*1.59+(grainy.r-.855)*1.12;
 diffuseColor.rgb*=mix(vec3(1.)+vec3(.34,.19,.10)*(grainy.g-.5),vec3(bedrock)*deposit,cliff);
 diffuseColor.rgb*=max(.51,1.025+grit);
 float relief=nearEye*mix((blades*.014+gravel*.021),.078*(bedrock+.17*rock.g),cliff);
 float waterline=1.-smoothstep(-.04,.517,terrain.y+(.5-micro.g)*.234);
 vec3 beach=mix(vec3(1.),vec3(.72,.64,.59),waterline*.695);
 vec3 grass=mix(vec3(.8,1.015,.91),vec3(1.131,1.039,.88),smoothstep(.195,.765,grainy.g));
 float detailWeight=nearEye*mix(blades,gravel,clamp(cliff+sand,.0,1.));
 diffuseColor.rgb*=mix(grass,beach,sand)*(1.+detailWeight*.72);
 diffuseColor.rgb*=1.+nearEye*gravel*.25;
 float skyShadow=texture2D(grain,terrain.xz*.0036+tide*vec2(.0011,.00035)).g;
 diffuseColor.rgb*=.883+.215*smoothstep(.21,.67,skyShadow);
 diffuseColor.rgb=mix(originalColor,diffuseColor.rgb,natural);
 if(cameraPosition.y<-.08){
 float ripple=sin(2.36*p.x+sin(3.1*p.y+tide*.53))+sin(2.57*p.y+sin(p.x*4.-tide*.47));
 float glimmer=pow(max(0.,1.-abs(ripple)),5.)*.54*exp(.12*min(0.,terrain.y));
 vec3 bed=mix(vec3(.024,.132,.161),vec3(.31,.509,.418),smoothstep(.21,.743,grainy.g));
 float caustic=(1.-smoothstep(.02,.204+fwidth(ripple),abs(ripple)))*.286/(1.+8.*fwidth(ripple));
 vec3 aquatic=bed*grainy.r*(.76+micro.g*.54+glimmer+caustic)*(.98+gravel*.44);
 diffuseColor.rgb=mix(originalColor,aquatic,natural);
 }
 `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
 // Differentiate relief on the actual projected terrain. Fade both bump
 // and albedo with distance and discard grazing, unstable derivatives.
 vec3 along=-dFdx(vViewPosition),across=-dFdy(vViewPosition);
 float area=dot(normal,cross(along,across));
 vec3 incline=dFdx(relief)*cross(across,normal)+dFdy(relief)*cross(normal,along);
 vec3 bend=incline*(sign(area)/max(abs(area),0.0000001));
 normal=normalize(normal-natural*bend/(1.+length(bend)*1.93));`,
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
      litter.dispose()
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
      natural.value = layer === 0 ? 1 : 0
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
