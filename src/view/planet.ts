import {
  DataTexture,
  LinearFilter,
  RedFormat,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  type BufferAttribute,
  type WebGLRenderer,
} from 'three'
import { complete } from '../sim/society'
import { electrified } from '../sim/urban'
import { coordinates, groundPoint } from '../world/planet'
import type { Island } from '../world/island'
import { clamp, type Point } from '../world/math'
import { noise } from './sky'
import type { State } from '../sim/model'
import type { Lens } from './camera'

// Orthographic ray/sphere intersection, with the same inverse used for tap travel.
const fragment =
  noise +
  `
varying vec2 coord;
uniform sampler2D atlas, lights;
uniform float radius, aspect, time, grid, offset,relays;
uniform vec2 angle;
uniform vec2 survey;
void main(){
 vec2 p=(coord-vec2(offset,.5))*vec2(aspect,1.)/radius;
 float r=length(p);
 vec3 sun=normalize(vec3(-.78,.55,.28));
 float facing=.58+.42*dot(normalize(p+vec2(.0001)),normalize(sun.xy));
 vec2 stars=coord*vec2(aspect,1.)*360.;
 float bright=hash(floor(stars));
 float a=1.-smoothstep(.0,.49,length(fract(stars)-.5));
 vec3 sky=vec3(.0019,.005,.013)+vec3(.012,.036,.057)*exp(-r*r*.69)+vec3(.53,.79,1.)*a*step(.994,bright)*(.17+.66*hash(floor(stars)*3.));
 sky+=vec3(.014,.032,.041)*smoothstep(.34,.86,fbm(p*1.9))*facing;
 sky+=vec3(.16,.55,.95)*facing*(.4*exp(-abs(r-1.)*55.)+.21*exp(-abs(r-1.)*10.));
 vec3 col=sky;
 if(r<1.){
  vec3 n=vec3(p,sqrt(1.-r*r));
  float z=n.z*cos(angle.y)-n.y*sin(angle.y);
  float latitude=asin(clamp(n.y*cos(angle.y)+n.z*sin(angle.y),-1.,1.));
  float lon=atan(n.x,z)+angle.x;
  vec2 uv=vec2(fract(.5+lon/6.283185),.5-latitude/3.14159265);
  vec4 b=texture2D(atlas,uv);
  float lambert=dot(n,sun);
  float diffuse=smoothstep(-.18,.74,lambert);
  float land=step(.48,b.a);
  vec3 ocean=mix(vec3(.005,.052,.133),vec3(.026,.34,.39),pow(b.a*2.,4.));
  // Latitude bands and curled fronts on the sphere. The longitude seam is periodic.
  vec2 sea=vec2(cos(lon),sin(lon))*cos(latitude);
  vec2 wind=vec2(sin(lon+time*.002)*cos(latitude),latitude)*vec2(3.,4.6);
  wind.x+=sin(wind.y*1.1)*.36+.28*cos(lon);
  float curl=fbm(wind+vec2(0.,time*.0015));
  vec2 air=wind*1.4+vec2(curl*.88,.58*sin(curl*4.+latitude));
  float high=fbm(air*4.7);
  float cover=fbm(air)*.76+high*.24;
  float cloud=smoothstep(.54,.76,cover);
  float edge=smoothstep(.48,.68,cover+.15*(high-.5));
  vec3 surface=mix(ocean,b.rgb,land);
  surface*=1.+(fbm(sea*79.+latitude*82.)-.5)*(.16+land*.56)*(1.-grid);
  surface*=1.-edge*.46*(1.-grid);
  surface+=.36*vec3(1.,.84,.62)*pow(max(0.,dot(reflect(vec3(0,0,-1),n),sun)),38.)*(1.-land);
  surface=mix(surface,vec3(.97,.985,1.),(.76*cloud+.13*edge)*(1.-grid));
  col=surface*(.047+diffuse*1.35);
  float twilight=exp(-abs(lambert-.02)*8.);
  col+=vec3(.52,.157,.042)*twilight*(.16+.65*cloud)*(1.-grid);
  col+=vec3(.19,.5,.74)*pow(1.-n.z,1.9)*diffuse*.55;
  col+=vec3(1.,.58,.19)*(1.-diffuse)*texture2D(lights,uv).r*1.2;
  col+=vec3(.013,.107,.265)*(1.-n.z)*(.46+diffuse);
  col+=vec3(.22,.61,1.)*pow(1.-n.z,3.7)*(.25+1.6*facing);
  col=mix(col,sky,smoothstep(.995,1.,r));
 }
 if(r>1.01&&relays>0.){
 float theta=atan(p.y,p.x);
 float a=floor(relays+.5);
 float orbit=abs(r-1.077);
 float gap=sin((theta+time*.052)*.5*a)/a;
 col+=vec3(.36,.94,.82)*(.17*exp(-orbit*290.)+exp(-length(vec2(orbit,2.*gap))*112.));
 }
 // Orbital view uses schematic distances. A lander moves only while in flight.
 if (survey.x>=0.) {
   vec2 ia=vec2(1.36,.33);
   vec2 q=(p-ia)/.112;
   float gap=length(q);
   if(gap<1.){
     vec3 normal=vec3(q,sqrt(1.-dot(q,q)));
     float relief=fbm(q*4.)*.68+.32*fbm(q*17.);
     col=mix(vec3(.1,.15,.21),vec3(.9,.8,.64),relief)*(.09+1.16*max(0.,dot(normal,sun)));
     col+=vec3(.4,.91,1.)*smoothstep(.72,1.,q.y)*survey.y;
   }
   if(survey.x>0. && survey.x<1.){
     vec2 d=normalize(ia);
     float u=clamp((dot(d,p)-1.03)/.26,0.,1.);
     vec2 pt=d*(1.03+u*.26);
     col+=vec3(.12,.63,.58)*.54*exp(-length(pt-p)*250.);
     col+=vec3(.7,1.,.95)*exp(-length(p-d*(1.03+.26*survey.x))*100.);
   }
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`
export function planet(map: Island) {
  const n = map.n,
    data = new Uint8Array(n * n * 4)
  const texture = new DataTexture(data, n, n)
  texture.magFilter = texture.minFilter = LinearFilter
  const glow = new Uint8Array(n * n),
    lights = new DataTexture(glow, n, n, RedFormat)
  lights.magFilter = lights.minFilter = LinearFilter
  const uniforms = {
    lights: { value: lights },
    radius: { value: 0.43 },
    aspect: { value: 1 },
    relays: { value: 0 },
    time: { value: 0 },
    grid: { value: 0 },
    offset: { value: 0.5 },
    angle: { value: new Vector2() },
    survey: { value: new Vector2(-1, 0) },
    atlas: { value: texture },
  }
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position,1.);}',
      fragmentShader: fragment,
    }),
  )
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  camera.position.z = 1
  scene.add(mesh)
  let updated = -1
  function paint(attr: BufferAttribute) {
    const h = map.heights
    for (let i = 0; i < h.length; i++) {
      const land = h[i] >= map.waters[i],
        shade = clamp(0.92 + 0.39 * (h[i + 1] - h[i + n]), 0.47, 1.37)
      for (let j = 0; j < 3; j++) data[4 * i + j] = clamp(attr.array[i * 3 + j] * shade) * 255
      data[4 * i + 3] = land ? 255 : clamp(1 + (h[i] - map.waters[i]) * 0.11) * 115
    }
    texture.needsUpdate = true
  }
  return {
    draw(
      gpu: WebGLRenderer,
      l: Lens,
      attr: BufferAttribute,
      t: number,
      home: boolean,
      layer: number,
      s: State,
    ) {
      const wide = l.camera.aspect
      const polities = Object.values(s.age.polities)
      uniforms.relays.value = polities.reduce((v, p) => v + p.orbit, 0)
      const powered = polities.filter((p) =>
        s.civic.societies.some((g) => g.id === p.id && electrified(s, g)),
      )
      const revision = powered.reduce(
        (v, p) =>
          Math.imul(v, 31) +
          p.id * 257 +
          (s.civic.societies.find((g) => g.id === p.id)?.plots.filter(complete).length ?? 0),
        attr.version,
      )
      if (updated !== revision) {
        paint(attr)
        glow.fill(0)
        for (const p of powered)
          for (const b of s.civic.societies.find((g) => g.id === p.id)?.plots ?? []) {
            if (!complete(b) || b.kind === 'Field') continue
            const j = Math.round(b.x) + map.half + n * (Math.round(b.z) + map.half)
            for (let dz = -1; dz <= 1; dz++)
              for (let dx = -1; dx <= 1; dx++) {
                const i = (j + dz * n + dx) * 4 + 3
                if (data[i] > 145) glow[(i - 3) / 4] = dx || dz ? 120 : 255
              }
          }
        lights.needsUpdate = true
        updated = revision
      }
      uniforms.radius.value =
        (home ? (wide > 1 ? 0.45 : 0.476) : 0.411) * Math.min(1, wide) * l.globeScale
      uniforms.offset.value = home && wide > 1 ? 0.694 : 0.5
      uniforms.aspect.value = wide
      uniforms.time.value = t
      const journeys = s.age.universe.site?.journeys
      const m = journeys?.find((x) => x.launch !== undefined && !x.arrival)
      const visible = !home && wide > 1.35 && l.globeScale < 1.11
      uniforms.survey.value.set(
        visible ? (m?.launch !== undefined ? clamp((s.tick - m.launch) / 1440) : 0) : -1,
        journeys?.some((m) => m.arrival) ? 1 : 0,
      )
      uniforms.grid.value = layer ? 1 : 0
      uniforms.angle.value.set(l.longitude + (home && !l.reduced ? t * 0.022 : 0), l.latitude)
      gpu.render(scene, camera)
    },
    project(p: Point) {
      const { longitude, latitude } = coordinates(p.x, p.z, map.half)
      const a = longitude - uniforms.angle.value.x,
        b = uniforms.angle.value.y
      const z = Math.cos(latitude) * Math.cos(a),
        y = Math.sin(latitude)
      if (z * Math.cos(b) + y * Math.sin(b) < 0.08) return
      const scale = uniforms.radius.value * innerHeight
      return {
        x: uniforms.offset.value * innerWidth + scale * Math.cos(latitude) * Math.sin(a),
        y: innerHeight * 0.5 - scale * (y * Math.cos(b) - z * Math.sin(b)),
      }
    },
    pick(x: number, y: number) {
      const radius = innerHeight * uniforms.radius.value
      const u = (x - innerWidth * uniforms.offset.value) / radius,
        v = (innerHeight * 0.5 - y) / radius
      const w = Math.sqrt(1 - u * u - v * v)
      if (!Number.isFinite(w)) return
      const b = uniforms.angle.value.y
      const lon = Math.atan2(u, w * Math.cos(b) - v * Math.sin(b)) + uniforms.angle.value.x
      return groundPoint(
        Math.atan2(Math.sin(lon), Math.cos(lon)),
        Math.asin(v * Math.cos(b) + w * Math.sin(b)),
        map.half,
      )
    },
    dispose() {
      lights.dispose()
      texture.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    },
  }
}
