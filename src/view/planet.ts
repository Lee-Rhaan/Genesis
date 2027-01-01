import {
  DataTexture,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  type BufferAttribute,
  type WebGLRenderer,
} from 'three'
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
uniform sampler2D atlas;
uniform float radius, aspect, time, grid, offset,relays;
uniform vec2 angle;
void main(){
 vec2 p=(coord-vec2(offset,.5))*vec2(aspect,1.)/radius;
 float r=length(p);
 vec3 sun=normalize(vec3(-.74,.62,.46));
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
  float diffuse=smoothstep(-.25,.84,lambert);
  float land=step(.48,b.a);
  vec3 ocean=mix(vec3(.005,.052,.133),vec3(.026,.34,.39),pow(b.a*2.,4.));
  float cloud=smoothstep(.544,.79,fbm(uv*vec2(12.,19.)+vec2(time*.003,0.)+.86*fbm(uv*11.)));
  vec3 surface=mix(ocean,b.rgb,land);
  surface+=.36*vec3(1.,.84,.62)*pow(max(0.,dot(reflect(vec3(0,0,-1),n),sun)),38.)*(1.-land);
  surface=mix(surface,vec3(.97,.985,1.),cloud*.53*(1.-grid));
  col=surface*(.078+diffuse*1.39);
  col+=vec3(1.,.52,.12)*(1.-diffuse)*land*max(0.,(1.-b.a)*3.4);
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
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`
export function planet(map: Island) {
  const n = map.n,
    data = new Uint8Array(n * n * 4)
  const texture = new DataTexture(data, n, n)
  texture.magFilter = texture.minFilter = LinearFilter
  const uniforms = {
    radius: { value: 0.43 },
    aspect: { value: 1 },
    relays: { value: 0 },
    time: { value: 0 },
    grid: { value: 0 },
    offset: { value: 0.5 },
    angle: { value: new Vector2() },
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
      const revision = attr.version * 10000 + powered.reduce((v, p) => v + p.id, 0)
      if (updated !== revision) {
        paint(attr)
        for (const p of powered)
          for (const b of s.civic.societies.find((g) => g.id === p.id)?.plots ?? []) {
            const j = Math.round(b.x) + map.half + n * (Math.round(b.z) + map.half)
            for (let dz = -1; dz <= 1; dz++)
              for (let dx = -1; dx <= 1; dx++) {
                const i = (j + dz * n + dx) * 4 + 3
                if (data[i] > 145) data[i] = 154 + Math.abs(dx + dz) * 30
              }
          }
        updated = revision
      }
      uniforms.radius.value = (home ? 0.485 : 0.411) * Math.min(1, wide) * l.globeScale
      uniforms.offset.value = home && wide > 1 ? 0.68 : 0.5
      uniforms.aspect.value = wide
      uniforms.time.value = t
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
      texture.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    },
  }
}
