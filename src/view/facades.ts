import { DoubleSide, MeshLambertMaterial } from 'three'

// Local metre coordinates stay stable as cameras pan or LOD changes. Glass only
// contributes artificial light on the powered material. Coarse material detail
// fades to mean values when the projected spacing is smaller than a pixel.
export function facades(darkness: { value: number }) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = darkness
    shader.vertexShader =
      `
      attribute float pane;
      varying vec4 courses;
      varying vec2 wall;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      courses=vec4(position.x,position.y,position.z,pane);
      wall=vec2(abs(normal.y),fract(dot(instanceMatrix[3].xz,vec2(.117,.137))));
    `,
      )
    shader.fragmentShader =
      `
      uniform float dusk;
      varying vec4 courses;
      varying vec2 wall;
      float seed(vec2 uv){
        vec3 q=fract(uv.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float seams(vec2 p,vec2 d){
        vec2 q=abs(fract(p)-.5);
        vec2 edge=1.-smoothstep(.46-d,.46+d,q);
        return edge.x*edge.y;
      }
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float side=courses.x+courses.z;
      vec2 face=vec2(side,courses.y-.32);
      vec2 uv=mix(face,courses.xz,step(.91,wall.x));
      vec2 fw=fwidth(uv)+.001;
      float coarse=smoothstep(.33,1.24,max(fw.x,fw.y));
      if(courses.w>.5){
        vec2 p=vec2(uv.x*1.61,uv.y/1.65);
        vec2 cell=floor(p);
        vec2 fp=vec2(fw.x*1.61,fw.y/1.65);
        float lit=seed(cell+wall.y*101.);
        float lights=step(.56,lit);
        float edge=seams(p,fp);
        edge*=smoothstep(.06-fp.y,.2+fp.y,fract(p.y));
        float glass=mix(edge,.72,coarse);
        vec3 sky=mix(vec3(.018,.054,.079),vec3(.31,.51,.61),smoothstep(-.7,.88,normal.y-normal.z*.28+sin(side)*.17+courses.y*.055));
        float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight=mix(outgoingLight,sky*(1.-.87*dusk),.22+.56*fresnel);
        float horizon=smoothstep(1.,16.,courses.y);
        outgoingLight+=horizon*vec3(.073,.108,.115)*(1.-dusk);
        outgoingLight*=mix(.31,1.25,glass)*mix(.65+lit*.59,1.,coarse);
        vec3 windowTint=mix(vec3(1.,.55,.19),vec3(.82,.93,1.),.71*smoothstep(.58,1.,wall.y));
        outgoingLight+=windowTint*dusk*glass*mix(lights*(.42+lit*.94),.24,coarse);
      }else{
        vec2 p=uv*vec2(2.9,6.7);
        p.x+=.5*mod(floor(p.y),2.);
        float grain=seed(floor(p)+wall.y*5.);
        float amount=mix(.63,1.,seams(p,fw*vec2(2.9,6.7)));
        float coursing=mix(amount*(.88+.23*grain),1.,smoothstep(.009,.102,max(fw.x,fw.y)));
        outgoingLight*=mix(1.,coursing,.74);
      }
      outgoingLight*=.73+.27*smoothstep(.0,1.55,courses.y);
      #include <opaque_fragment>`,
      )
  }
  return m
}
