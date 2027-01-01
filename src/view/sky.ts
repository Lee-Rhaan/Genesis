import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  type Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type WebGLRenderer,
} from 'three'
import type { Island } from '../world/island'
import { smooth } from '../world/math'
import { shoals } from './surfaces'

export const noise = `
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 return noise(p)*.52+noise(p*2.05)*.26+noise(p*4.2)*.135+noise(p*8.3)*.065+noise(p*16.4)*.035;
}
`
const common = `
uniform float t,day,gold,quality,wet;
uniform vec3 sun,haze;
varying vec3 v;
`
const skyFragment =
  common +
  noise +
  `
void main(){
 vec3 d=normalize(v);
 float y=max(d.y,.001),s=max(0.,dot(d,sun));
 vec3 zenith=mix(vec3(.009,.017,.062),vec3(.028,.19,.416),day);
 vec3 c=mix(haze,zenith,smoothstep(-.08,.61,y));
 float veil=exp(-y*8.);
 c=mix(c,vec3(.986,.443,.211),gold*veil*(.22+.36*s));
 c+=vec3(1.,.42,.13)*pow(s,5.)*gold*.85;
 c+=vec3(.24,.17,.093)*pow(s,8.)*day*.49;
 if(day<.7){
 vec2 p=d.xz/(y+.55)*380.;float star=step(.996,hash(floor(p)))*(1.-smoothstep(.08,.38,length(fract(p)-.5)));
 c+=star*(1.-day)*smoothstep(.0,.25,y);
 float moon=distance(d,normalize(vec3(.42,.46,-.8)));
 c+=vec3(.76,.9,1.)*(1.-day)*(1.-smoothstep(.029,.030,moon)+.12*exp(-moon*9.));
 }
 c+=vec3(1.,.84,.54)*(pow(s,15.)*.46+pow(s,140.)*.52+smoothstep(.99954,.99964,s)*2.5)*day;
 if(y>.018){
 vec2 uv=d.xz/(y+.045)*1.35+t*vec2(.016,-.006);
 float f=quality>.4?fbm(uv):noise(uv)*.69;
 vec2 high=vec2(uv.x*.36+uv.y*.18,uv.y*1.41)+t*vec2(-.019,.016);
 float cirrus=quality>.4?noise(high):.12;
 c=mix(c,vec3(.92,.893,.861),day*smoothstep(.52,.92,cirrus)*smoothstep(.11,.46,y)*.21);
 float mask=smoothstep(.46,.68,f+.06*wet)*smoothstep(.02,.115,y);
 float shadow=quality>.4?fbm(uv+sun.xz*.22):noise(uv+sun.xz*.22)*.69;
 float light=clamp(.45+1.36*(f-.52)+2.8*(f-shadow),0.,1.);
 vec3 cloud=mix(vec3(.033,.054,.12),mix(vec3(.36,.51,.69),vec3(1.,1.,.94),light),day);
 float silver=smoothstep(.45,.56,f)*(1.-smoothstep(.56,.66,f))*smoothstep(.03,.19,y);
 c=mix(c,cloud+gold*vec3(.63,.22,.075),mask*.88);
 c+=vec3(1.,.78,.53)*silver*day*(.056+.22*pow(s,4.));
 }
 if(cameraPosition.y<-.08){
 float beam=sin(d.x*14.+sin(d.z*23.+t*.72)+t*.29);
 c=mix(vec3(.003,.055,.096),vec3(.085,.52,.56),smoothstep(-.3,.98,y))*(.76+.14*beam)*(.35+.65*day);
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
const oceanFragment =
  common +
  noise +
  `
uniform sampler2D coastMap;
uniform float latticeWidth;
varying vec2 current;
varying float depth,freshLevel;
void main(){
 vec3 eye=cameraPosition-v;
 float dis=max(.0001,length(eye));eye/=dis;
 vec2 p=v.xz;
 float k=t*mix(.68,1.65,wet);

 float river=smoothstep(.05,.64,freshLevel);
 // Rivers are advected by local downhill gradients. Cross-fading the
 // two short phases prevents the variable flow from stretching forever.
 float turn=fract(k*.36),turnB=fract(turn+.5);
 vec2 riverSlide=current*river;
 vec2 phaseA=p-riverSlide*(turn*2.74);
 vec2 phaseB=p-riverSlide*(turnB*2.74);
 float fade=abs(turn-.5)*2.;
 float fineDepth=texture2D(coastMap,p/latticeWidth+.5).r*12.-1.;
 float seabed=mix(fineDepth,depth,smoothstep(6.,11.,max(0.,depth)));
 float shallow=1.-smoothstep(.2,4.6,seabed);
 float atten=1.-smoothstep(38.,210.,dis);
 float f=noise(p*vec2(.141,.25)+vec2(k*.12,-k*.31));
 float g=noise(p*vec2(.58,1.04)+vec2(-k*.29,k*.24));
 float wave=sin(p.x*.46+p.y*1.2+k*1.24+f*4.)*(.22+.78*atten);
 float small=quality>.45?noise(p*vec2(1.4,4.)+vec2(k,k*1.8)):g;
 float flowNoise=g;
 if(river>.002&&quality>.45){
  vec2 drift=vec2(.13*k,.032*k);
  flowNoise=mix(noise(phaseA*vec2(1.83,.722)+drift),noise(phaseB*vec2(1.83,.722)+drift),fade);
  small=mix(small,flowNoise,river*.72);
 }
 float detail=mix(.5,small,atten);
 vec3 n=normalize(vec3(.09*(f-.5)+atten*.11*(g-.5),1.,.13*(detail-.5)+.04*wave)*vec3(1.-.52*river,1.,1.-.52*river));
 float glint=max(dot(reflect(-eye,n),sun),.0);
 float d=max(.0,seabed+.081*(f+g-1.)+shallow*.092*sin(k+seabed*2.5+p.x*.4+g));
 vec3 deep=mix(vec3(.006,.097,.154),vec3(.002,.027,.073),smoothstep(5.,28.,d));
 vec3 shelf=mix(vec3(.086,.493,.409),vec3(.007,.214,.279),smoothstep(.08,3.17,d));
 vec3 c=mix(deep,shelf,exp(-.429*d));
 c=mix(c,mix(vec3(.09,.34,.26),vec3(.017,.162,.19),smoothstep(.0,1.9,d)),river);
 c*=.91+.15*f+.11*detail;
 float fres=pow(clamp(1.-dot(n,eye),.0,1.),3.);
 vec3 mirror=reflect(-eye,n);
 float streak=sin(1.58*p.x+.7*p.y+wave*.68+g*2.+k*.8)*.5+.5;
 vec3 sky=mix(haze,vec3(.046,.27,.53),smoothstep(.08,.72,mirror.y));
 // A cheap reflection of the same cloud palette, without a scene pass.
 float cloudMask=smoothstep(.59,.84,.36*f+.64*g);
 sky=mix(sky,vec3(.71,.838,.926),.18*cloudMask*atten);
 sky+=vec3(.545,.239,.084)*gold*pow(glint,4.);
 c=mix(c,sky,clamp(.065+.63*fres+.056*atten*streak,.0,.76));
 c+=vec3(.099,.188,.164)*atten*max(0.,.87-d)*smoothstep(.68,.97,streak);
 float foam=(1.-smoothstep(.02,.31+fwidth(d),d+(.5-detail)*.29+.063*wave))*(1.-river*.88);
 float breaker=sin(d*8.4-k*1.82+f*3.8+g*1.573);
 float ripple=smoothstep(.762,.979,breaker)*(1.-smoothstep(.1,1.26,d))*atten;
 foam+=.339*ripple*(.51+detail*.81)/(1.+5.2*fwidth(d));
 foam+=river*smoothstep(.54,.87,flowNoise)*smoothstep(.15,.76,length(current))*.312*atten;
 foam=clamp(foam*(.64+.41*detail),.0,.91);
 c=mix(c,vec3(.87,.97,1.),foam*.75);
 c*=mix(vec3(.14,.22,.38),vec3(1.),day);
 c+=vec3(1.,.8,.55)*day*((.037+.31*atten)*pow(glint,48.+81.*atten)/(1.+14.*fwidth(glint))+.085*pow(glint,14.));
 c=mix(c,haze,max(smoothstep(395.,820.,dis)*(1.-smoothstep(.085,.45,eye.y)),1.-exp(-dis*dis*.000004/(1.+max(0.,cameraPosition.y-28.)*.088))));
 gl_FragColor=vec4(c,clamp(.385+foam+d*.374,.38,1.));
 #include <colorspace_fragment>
}`
export function atmosphere(renderer: WebGLRenderer, scene: Scene, map: Island) {
  const sun = new DirectionalLight(),
    ambient = new HemisphereLight()
  const fog = new FogExp2(0xc1e7ed, 0.0035)
  scene.fog = fog
  scene.add(sun, ambient, sun.target)
  sun.castShadow = true
  sun.shadow.bias = -0.00015
  sun.shadow.normalBias = 0.024
  renderer.shadowMap.type = PCFShadowMap
  const coast = shoals(map)
  const uniforms = {
    coastMap: { value: coast },
    latticeWidth: { value: map.n },
    sun: { value: new Vector3() },
    haze: { value: fog.color },
    t: { value: 0 },
    day: { value: 1 },
    gold: { value: 0 },
    quality: { value: 1 },
    wet: { value: 0 },
  }
  const sky = new Mesh(
    new SphereGeometry(950, 32, 18),
    new ShaderMaterial({
      uniforms,
      side: BackSide,
      depthWrite: false,
      vertexShader:
        common +
        `void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: skyFragment,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 10
  scene.add(sky)
  const geo = new BufferGeometry(),
    pos = [],
    depth = [],
    fresh: number[] = [],
    drift: number[] = [],
    index = []
  // Store only the samples used by the three-metre water lattice.
  const n = (map.n - 1) / 3 + 1
  for (let j = 0; j < n * n; j++) {
    const x = j % n,
      z = Math.floor(j / n),
      k = (x + z * map.n) * 3
    const edge = !x || !z || x === n - 1 || z === n - 1
    const level = edge
      ? 0
      : map.atlas
        ? map.waters[k]
        : map.waters[k] * smooth(30, 7, map.basin(x * 3 - map.half, z * 3 - map.half))
    pos.push(
      !x ? -1000 : x === n - 1 ? 1000 : x * 3 - map.half,
      edge ? 0 : map.waters[k],
      !z ? -1000 : z === n - 1 ? 1000 : z * 3 - map.half,
    )
    fresh.push(level)
    if (edge || level < 0.004) drift.push(0, 0)
    else {
      const dx = (map.waters[k - 1] - map.waters[k + 1]) * 0.5,
        dz = (map.waters[k - map.n] - map.waters[k + map.n]) * 0.5
      const damping = 1 / Math.max(0.061, Math.hypot(dx, dz))
      drift.push(dx * damping, dz * damping)
    }
    depth.push(edge ? 24 : map.waters[k] - map.heights[k])
    if (x && z && Math.max(depth[j], depth[j - 1], depth[j - n], depth[j - n - 1]) > -2.5)
      index.push(j - n - 1, j - 1, j - n, j - n, j - 1, j)
  }
  geo.setIndex(index)
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('flowDirection', new BufferAttribute(new Float32Array(drift), 2))
  geo.setAttribute('flow', new BufferAttribute(new Float32Array(fresh), 1))
  geo.setAttribute('level', new BufferAttribute(new Float32Array(depth), 1))
  const ocean = new ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader:
      common +
      `
 attribute float level,flow; attribute vec2 flowDirection; varying vec2 current;varying float depth,freshLevel;
 void main(){v=position;freshLevel=flow;current=flowDirection;v.y+=min(1.,max(0.,level))*.047*(sin(t+v.z*1.4)+cos(v.x+t*.81));depth=level;
 gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader: oceanFragment,
  })
  ocean.addEventListener('dispose', () => coast.dispose())
  scene.add(new Mesh(geo, ocean))
  const blueHaze = new Color(0xbcdaea),
    duskHaze = new Color(0xfdb37d)
  const overhead = new Color(0xdceeff),
    warm = new Color(0xff9647),
    moonlight = new Color(0x91acff)
  const vec = uniforms.sun.value
  return {
    uniforms,
    update(
      hour: number,
      t: number,
      rain: number,
      focus: Vector3,
      distance: number,
      resolution: number,
      depth = 0,
    ) {
      const a = ((hour - 6) * Math.PI) / 12,
        elev = Math.sin(a),
        day = smooth(-0.23, 0.19, elev),
        gold = smooth(-0.2, 0.05, elev) * smooth(0.56, 0.04, elev)
      vec.set(-Math.cos(a), elev, -0.44).normalize()
      uniforms.day.value = day
      uniforms.gold.value = gold
      uniforms.t.value = t
      uniforms.wet.value = rain
      fog.color.set(0x49618a).lerp(blueHaze, day).lerp(duskHaze, gold)
      fog.density = (0.0056 + gold * 0.0008 + rain * 0.00034) / (1 + Math.max(0, distance - 24) * 0.0088)
      ambient.color.set(0x819edf).lerp(overhead, day)
      ambient.groundColor.set(0xb19e80)
      if (depth > 0.08) {
        fog.color.set(0x13536b)
        fog.density = 0.051 + Math.min(0.065, depth * 0.004)
        ambient.color.set(0x7ed7f4)
        ambient.groundColor.set(0x368191)
      }
      ambient.intensity = 0.91 + day * 0.73
      sun.color
        .set(0xfff0ce)
        .lerp(warm, gold)
        .lerp(moonlight, 1 - day)
      sun.intensity = 0.55 + day * 2.52
      sun.position.copy(focus).addScaledVector(vec, 250)
      sun.position.y = focus.y + Math.max(44, Math.abs(vec.y) * 250)
      sun.target.position.copy(focus)
      const cam = sun.shadow.camera,
        size = distance > 95 ? 165 : distance > 38 ? 74 : distance > 16 ? 36 : 15
      if (cam.top !== size || sun.shadow.mapSize.x !== resolution) {
        cam.top = cam.right = size
        cam.left = cam.bottom = -size
        cam.far = 640
        cam.updateProjectionMatrix()
        if (sun.shadow.mapSize.x !== resolution) {
          sun.shadow.mapSize.setScalar(resolution)
          sun.shadow.map?.dispose()
          sun.shadow.map = null
        }
      }
    },
  }
}
