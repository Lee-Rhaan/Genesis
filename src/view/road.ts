import { MeshLambertMaterial } from 'three'

// The centimetre-scale grain follows world coordinates through junctions.
// The cross coordinate is segment-local, so the worn edges follow curved paths.
export function road() {
  const m = new MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec4 street;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      street=vec4((instanceMatrix*vec4(position,1.)).xz,position.x,length(instanceMatrix[0].xyz));`,
      )
    shader.fragmentShader =
      `
      varying vec4 street;
      float rough(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 road=street.xy;
      float w=street.w;
      float d=abs(street.z)*2.;
      float f=length(fwidth(road));
      float grit=(rough(floor(road*37.))-.5)*(1.-smoothstep(.012,.05,f));
      if(w<1.21){
        float soil=rough(floor(road*7.));
        if(d>.87+.13*soil&&f<.13)discard;
        diffuseColor.rgb*=.96+grit*.36+(soil-.5)*.24-.26*smoothstep(.64,.91,d);
      }else if(w<1.6){
        vec2 p=road*vec2(2.74,3.76);
        p.x+=mod(floor(p.y),2.)*.5;
        float mortar=max(abs(fract(p.x)-.5),abs(fract(p.y)-.5));
        float tile=(.76+.27*rough(floor(p)))*(1.-.32*smoothstep(.39,.48,mortar));
        diffuseColor.rgb*=mix(tile,.83,smoothstep(.014,.17,f))+.24*grit;
      }else{
        diffuseColor.rgb*=.86+.35*grit;
        float marking=(1.-smoothstep(.012,.028+f,abs(.836-d)))*(1.-smoothstep(.017,.19,f));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.59,.43),marking*.72);
      }
    `,
      )
  }
  return m
}
