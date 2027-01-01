import {Color,DoubleSide,Mesh,MeshLambertMaterial,type Scene} from 'three'
import {angle,clamp,mix,smooth} from '../world/math'
import type {Island} from '../world/island'
import type {Animal} from '../sim/model'
import {Shape,type Ring} from './shape'
const coal=0x261b21,cream=0xffe3b3,hoof=0x362830
const coat=(a:Animal)=>new Color(a.kind==='Ridgehorn'?0xc67834:0x434051).multiplyScalar(a.genes.coat**2).getHex()
const skin=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
function anatomy(a:Animal,fine:boolean){
 const g=a.genes,stag=a.kind==='Ridgehorn',s=new Shape(),c=coat(a),n=fine?16:7
 const dark=stag?0x62352a:0x211e2a,pale=stag?cream:0x998884
 const marks:number[]=[]
 const mark=()=>marks.push(s.points.length/3)
 const y=stag?1.24:.94
 const ring=(z:number,dy:number,w:number,h:number):Ring=>[0,y+dy,z,w,h]
 s.sweep([ring(-1,0,.036,.09),ring(-.91,.01,.24,.29),ring(-.73,.045,.346,.385),ring(-.51,.02,.39,.41),ring(-.21,.014,.368,.387),ring(.08,0,.378,.45),ring(.36,0,.4,.483),ring(.61,.027,.372,.467),ring(.79,.039,.283,.35),ring(.88,.04,.10,.21),ring(.91,.05,.01,.01)],c,n,0,(i,j,h,col)=>{
 if(h<y-.26||i===1&&h>y)col.set(pale)
 else if(h>y+.365)col.set(dark)
 else if(!stag&&i%2===0&&h>y-.06)col.set(0x292637)
 else col.multiplyScalar(1+(h-y)*.45)
 if(j%n===0)col.multiplyScalar(.96)
 })
 if(fine)for(const sign of [-1,1]){
 for(let i=0;i<4;i++){
 const z=-.69+i*.18,w=sign*(.352+.02*Math.sin(i))
 s.sweep([[w*.83,y+.26,z,.012],[w,y+.12,z+.033,.042],[w*1.03,y-.01,z+.11,.003]],stag?0xf4ce8a:0x171828,5)
 }
 }
 mark()
 const h=y+(stag?.78:.32)
 s.sweep([[0,y-.14,.49,.34,.32],[0,y+.19,.65,.34,.385],[0,y+(stag?.48:.27),.81,.253,.28],[0,h,.95,.166,.186],[0,h+.03,1.03,.11,.12]],c,n,0,(_i,_j,_y,col)=>col.multiplyScalar(.91))
 // Neck ridge and throat blaze
 s.sweep([[0,y+.32,.29,.069],[0,y+.46,.49,.095],[0,h+.18,.82,.083],[0,h+.16,1,.01]],dark,7)
 s.sweep([[0,y-.13,.874,.055],[0,y+.22,1,.135],[0,h,1.14,.07]],pale,8)
 const face=(z:number,dy:number,w:number,r:number,col=c):Ring=>[0,h+dy,z,w,r,col]
 s.sweep([face(.82,.038,.05,.09),face(.94,.052,.18,.225),face(1.08,.04,.218,.24),face(1.21,.01,.191,.19),face(1.32,-.057,.14,.125,pale),face(stag?1.53:1.44,-.115,.131,.113,pale),face(stag?1.575:1.49,-.11,.119,.084,coal),face(stag?1.6:1.5,-.10,.001,.001,coal)],c,n,0,(_i,_j,v,col)=>{if(v<h-.135)col.set(pale)})
 for(const side of [-1,1]){
 const x=side*.19
 if(fine){
 s.sweep([[x*.9,h+.063,1.114,.003],[x*1.075,h+.059,1.17,.06,.055],[x*.91,h+.052,1.265,.004]],coal,9)
 s.sweep([[x*1.21,h+.067,1.158,.003],[x*1.22,h+.068,1.189,.022],[x*1.17,h+.07,1.21,.004]],0xfbb453,7)
 s.sweep([[x*1.32,h+.074,1.18,.009],[x*1.32,h+.074,1.195,.01]],0xfffbed,5)
 s.sweep([[x,h+.12,1.07,.01],[x*1.09,h+.127,1.146,.028],[x*.86,h+.09,1.31,.008]],pale,6)
 }
 if(stag){
 const l=g.ornament*(a.female?.69:1)
 const horn:Ring[]=[]
 for(let j=0;j<=n;j++){
 const t=j/n
 horn.push([side*(.128+l*(.24*Math.sin(t*2.5)+.055*t)),h+.18+l*(t*.79+.06*Math.sin(t*6)),1.023-l*(.48*t+.095*Math.sin(5*t)),.09*(1-t*.99)*(j%2?.9:1),undefined,t>.6?0xf1ce89:j%2?0x563627:0x966338])
 }
 s.sweep(horn,dark,fine?9:5)
 }
 }
 mark()
 for(const side of [-1,1]){
 s.sweep([[side*.125,h+.135,.949,.038],[side*.23,h+.237,.91,.091,.062],[side*(stag?.45:.288),h+(stag?.35:.441),.825,.004]],dark,8)
 s.sweep([[side*.16,h+.16,1,.023],[side*.234,h+.243,.98,.058,.029],[side*(stag?.41:.278),h+(stag?.332:.4),.86,.003]],0xe8ae88,7)
 }
 mark()
 const l=g.ornament
 s.sweep([[0,y+.25,-.76,.088],[0,y+.15,-1,.092],[0,y-.02,-1.14,.078],[0,y-.32,-1.24,.049],[0,y-.49,-1.26-(stag?.02:.51)*l,.065,undefined,dark],[0,y-(stag?.57:.34),-1.28-(stag?.01:.77)*l,.039,undefined,pale],[0,y-(stag?.62:.29),-1.29-(stag?.01:.78)*l,.004]],c,fine?9:5)
 mark()
 for(const dir of [1,-1])for(const side of [-1,1]){
 const x=side*.245,z=dir*.565,w=stag?.072:.095
 const limb=(v:number,offset:number,r:number,col=c):Ring=>[x*(v>.78?.84:1),y*v,z+offset,r,r*1.17,col]
 s.sweep([limb(1.22,0,.067),limb(1,.01,.2),limb(.79,dir===1?-.075:.082,.176),limb(.59,dir===1?-.09:.14,.115),limb(.36,dir===1?.038:-.131,w*1.14,dark),limb(.16,dir===1?-.012:-.084,w*.76,dark),limb(.102,0,w*.89,pale),limb(.074,.024,w,hoof),limb(.036,.061,w*1.24,hoof),limb(0,.056,w*1.22,hoof),limb(0,.054,.002,hoof)],c,fine?10:5)
 mark()
 }
 const geo=s.mesh(),base=new Float32Array(s.points)
 const length=(g.legs-1)*.65
 for(let i=1;i<base.length;i+=3)base[i]+=length*clamp(base[i]/y)
 return {geo,base,marks,y:y+length}
}
export class Creature{
 model:ReturnType<typeof anatomy>
 mesh:Mesh
 phase:number
 bend=0
 rest=0
 roll=0
 constructor(public a:Animal,public fine:boolean,scene:Scene){
 this.model=anatomy(a,fine)
 this.mesh=new Mesh(this.model.geo,skin)
 this.mesh.castShadow=true;this.mesh.receiveShadow=true
 this.mesh.rotation.order='YXZ'
 this.mesh.position.set(a.x,0,a.z);this.mesh.rotation.y=a.heading
 this.mesh.userData.id=a.id
 scene.add(this.mesh);this.phase=a.id*2.39
 }
 animate(map:Island,dt:number,t:number,speed:number,staged:boolean){
 const {mesh:m,model:{base,geo,marks,y},a}=this
 const action=a.action,moving=a.speed>0&&!staged,low=action==='Drink'||action==='Graze'
 const blend=1-Math.exp(-dt*10)
 m.position.x=mix(m.position.x,a.x,blend);m.position.z=mix(m.position.z,a.z,blend)
 m.rotation.y+=angle(a.heading-m.rotation.y)*blend
 const size=a.genes.size*mix(.54,1,smooth(0,.94,a.age)),x=m.position.x,z=m.position.z,dx=Math.sin(m.rotation.y),dz=Math.cos(m.rotation.y)
 const front=map.height(x+dx*size*.57,z+dz*size*.57),back=map.height(x-dx*size*.57,z-dz*size*.57)
 const floor=(front+back)*.5
 m.position.y=floor
 m.rotation.x=-Math.atan2(front-back,1.14*size)
 m.scale.setScalar(size)
 if(!this.fine&&speed===0)return
 const u=t+a.id*23.53,run=clamp((a.speed-1.6)/4)
 this.phase+=dt*Math.min(speed,2)*a.speed/(1.12+run*1.5)/size*Math.PI*2
 const phase=this.phase
 this.bend=mix(this.bend,low?1:0,blend*.48)
 this.rest=mix(this.rest,action==='Rest'?.66:action==='Stalk'?.16:0,blend*.45)
 this.roll=mix(this.roll,a.health<=0?1:0,blend*.35)
 m.rotation.z=this.roll*1.51
 const bob=(moving?.044*Math.sin(phase*2):.017*Math.sin(u*2))-this.rest+this.roll*.29
 const dip=this.bend*(a.kind==='Ridgehorn'?1.54:1.09)+.05*Math.cos(u*1.52)
 const twist=.154*Math.sin(u*.975)*(moving?.2:1)
 const cos=Math.cos(dip),sin=Math.sin(dip),attr=geo.attributes.position
 const feet=[]
 for(let j=0;j<4;j++){
 const stride=phase+[0,Math.PI,Math.PI+.25,.25][j]+run*(j%2?1.48:0)
 const fx=j%2?.245:-.245,fz=(j<2?.565:-.565)+(moving?Math.sin(stride)*(.284+.33*run):0)
 const elevation=map.height(x+size*(dz*fx+dx*fz),z+size*(-dx*fx+dz*fz))
 feet.push([fz-(j<2?.565:-.565),(elevation-floor)/size+Math.sin(m.rotation.x)*fz+(moving?Math.max(0,Math.cos(stride))*(.22+.12*run):0)])
 }
 for(let i=0;i<attr.count;i++){
 let x=base[3*i],h=base[3*i+1],z=base[3*i+2]
 if(i>=marks[3]){
 const [stride,lift]=feet[i<marks[4]?0:i<marks[5]?1:i<marks[6]?2:3],k=clamp(h/y)
 z+=stride*(1-k)+this.rest*Math.sin(k*Math.PI)*.33
 h+=lift*(1-k)+bob*k
 }else{
 if(i>=marks[0]&&i<marks[2]){
 const weight=smooth(.26,.88,z)
 const dy=h-y,dz=z-.58
 h+=((cos-1)*dy-sin*dz)*weight
 z+=((cos-1)*dz+sin*dy)*weight
 x+=twist*weight*(z-.52)
 if(i>=marks[1])z+=.062*Math.sin(u*4)*Math.max(0,Math.sin(u*1.3))
 }else if(i>=marks[2]){
 x+=Math.sin(u*3.51)*Math.max(0,-z-.85)*.36
 }else if(a.kind==='Duskfang'&&moving)x+=.058*Math.sin(z*2+phase)
 h+=bob
 }
 attr.setXYZ(i,x,h,z)
 }
 attr.needsUpdate=true
 }
 dispose(scene:Scene){scene.remove(this.mesh);this.mesh.geometry.dispose()}
}
