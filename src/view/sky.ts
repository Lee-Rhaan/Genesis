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

const noise = `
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
 vec3 zenith=mix(vec3(.012,.025,.092),vec3(.034,.265,.55),day);
 vec3 c=mix(haze,zenith,smoothstep(-.08,.61,y));
 c+=vec3(1.,.42,.13)*pow(s,5.)*gold*.85;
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
 float mask=smoothstep(.46,.68,f+.06*wet)*smoothstep(.02,.115,y);
 float light=clamp(.36+2.*(f-.52)+2.8*(f-fbm(uv+sun.xz*.22)),0.,1.);
 vec3 cloud=mix(vec3(.033,.054,.12),mix(vec3(.39,.57,.74),vec3(1.,1.,.94),light),day);
 c=mix(c,cloud+gold*vec3(.63,.18,.05),mask*.94);
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
const oceanFragment =
  common +
  noise +
  `
varying float depth;
void main(){
 vec3 eye=cameraPosition-v;
 float dis=length(eye);eye/=dis;
 vec2 p=v.xz;
 float k=t*mix(.68,1.65,wet);
 float f=noise(p*.37+vec2(k*.22,-k*.4));
 float g=noise(p*vec2(.85,2.)+vec2(-k*.34,k*.48));
 float ripples=sin(p.y*6.+k*2.+g*5.+f*4.)*.5+.5;
 float detail=quality>.45?noise(p*vec2(3.,10.)+vec2(k,k*1.8)):g;
 vec3 n=normalize(vec3(.13*(g-.5)+.15*(f-.5),1.,.13*(detail-.5)+.11*(ripples-.5)));
 vec3 reflected=reflect(-eye,n);
 float glint=max(dot(reflected,sun),.0);
 float d=max(.0,depth+.12*(f+g-1.)+.08*sin(k+depth*4.+p.x*.4));
 vec3 lagoon=mix(vec3(.095,.78,.62),vec3(.008,.39,.43),smoothstep(.05,3.,d));
 vec3 c=mix(lagoon,vec3(.005,.065,.156),smoothstep(2.,12.,d));
 c*=.9+.22*g+.08*detail;
 float fres=pow(1.-max(0.,dot(n,eye)),3.);
 c=mix(c,mix(vec3(.14,.47,.7),haze,.57),.07+.71*fres);
 float foam=1.-smoothstep(.01,.39,d+(.5-detail)*.46);
 foam+=smoothstep(.82,1.,sin(d*12.-k*1.9+f*4.))*(1.-smoothstep(.1,1.,d))*detail;
 c=mix(c,vec3(.95,1.,.99),min(1.,foam+.45*smoothstep(.85,.99,detail)*ripples));
 c*=mix(vec3(.15,.21,.36),vec3(1.),day);
 c+=vec3(1.,.86,.61)*day*(2.6*pow(glint,460.)+.24*pow(glint,18.));
 c=mix(c,haze,max(smoothstep(395.,820.,dis)*smoothstep(.45,.085,eye.y),1.-exp(-dis*dis*.000006/(1.+max(0.,cameraPosition.y-28.)*.088))));
 gl_FragColor=vec4(c,clamp(.43+foam+d*.38,.42,1.));
 #include <colorspace_fragment>
}`
export function atmosphere(renderer: WebGLRenderer, scene: Scene, map: Island) {
  const sun = new DirectionalLight(),
    ambient = new HemisphereLight()
  const fog = new FogExp2(0xc1e7ed, 0.0035)
  scene.fog = fog
  scene.add(sun, ambient, sun.target)
  sun.castShadow = true
  sun.shadow.bias = -0.00032
  sun.shadow.normalBias = 0.032
  renderer.shadowMap.type = PCFShadowMap
  const uniforms = {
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
    index = []
  const n = map.n
  for (let j = 0; j < n * n; j++) {
    const x = j % n,
      z = Math.floor(j / n)
    pos.push(
      x === 0 ? -1000 : x === n - 1 ? 1000 : x - map.half,
      map.waters[j],
      z === 0 ? -1000 : z === n - 1 ? 1000 : z - map.half,
    )
    depth.push(map.waters[j] - map.heights[j])
    if (
      x &&
      z &&
      !(x % 3 || z % 3) &&
      Math.max(depth[j], depth[j - 3], depth[j - n * 3], depth[j - n * 3 - 3]) > -2.5
    )
      index.push(j - n * 3 - 3, j - 3, j - n * 3, j - n * 3, j - 3, j)
  }
  geo.setIndex(index)
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('level', new BufferAttribute(new Float32Array(depth), 1))
  scene.add(
    new Mesh(
      geo,
      new ShaderMaterial({
        uniforms,
        transparent: true,
        vertexShader:
          common +
          `
 attribute float level;varying float depth;
 void main(){v=position;v.y+=min(1.,max(0.,level))*.047*(sin(t+v.z*1.4)+cos(v.x+t*.81));depth=level;
 gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
        fragmentShader: oceanFragment,
      }),
    ),
  )
  const vec = uniforms.sun.value
  return {
    uniforms,
    update(hour: number, t: number, rain: number, focus: Vector3, distance: number, resolution: number) {
      const a = ((hour - 6) * Math.PI) / 12,
        elev = Math.sin(a),
        day = smooth(-0.23, 0.19, elev),
        gold = smooth(-0.2, 0.05, elev) * smooth(0.56, 0.04, elev)
      vec.set(-Math.cos(a), elev, -0.44).normalize()
      uniforms.day.value = day
      uniforms.gold.value = gold
      uniforms.t.value = t
      uniforms.wet.value = rain
      fog.color.set(0x49618a).lerp(new Color(0xc5e4ef), day).lerp(new Color(0xffb581), gold)
      fog.density = (0.0031 + gold * 0.0008 + rain * 0.00034) / (1 + Math.max(0, distance - 24) * 0.0095)
      ambient.color.set(0x819edf).lerp(new Color(0xc4dfff), day)
      ambient.groundColor.set(0x7e6966)
      ambient.intensity = 0.86 + day * 1.14
      sun.color
        .set(0xfff0ce)
        .lerp(new Color(0xff9845), gold)
        .lerp(new Color(0x809eff), 1 - day)
      sun.intensity = 0.55 + day * 2.18
      sun.position.copy(focus).addScaledVector(vec, 250)
      sun.position.y = focus.y + Math.max(44, Math.abs(vec.y) * 250)
      sun.target.position.copy(focus)
      const cam = sun.shadow.camera,
        size = distance > 95 ? 186 : distance > 28 ? 78 : 25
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
