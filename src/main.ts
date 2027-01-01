import './ui/style.css'
import {DEFAULT} from './world/island'
import type {Point} from './world/math'
import {type Change,seconds,type State,stamp} from './sim/model'
import {cell} from './sim/grid'
import type {Command,Snapshot} from './sim/worker'
import {View,renderer} from './view/scene'
import {controls} from './view/camera'
import {Auto,defaults,preset,tiers,type Settings} from './view/quality'
import {layers} from './view/ground'
import {btn,escapeHTML,home,hud,line,speedRow,tool} from './ui/html'
import {header,head,history,inspect,intelligence,results,settings} from './ui/panels'
import {download,type Slot,storage,validate} from './storage'
import {Benchmark,diagnostics,type Report,scenes,summarize} from './benchmark'

const $=(id:string)=>document.getElementById(id)!
const canvas=$('planet') as HTMLCanvasElement,overlay=$('hud'),panel=$('panel')
const errors:string[]=[]
let losses=0,timer=0
function notify(text:string){
 $('toast').textContent=text
 clearTimeout(timer)
 timer=window.setTimeout(()=>{$('toast').textContent=''},3200)
}
function fail(e:unknown){
 errors.push(String(e));if(errors.length>30)errors.shift()
 $('loading').style.display='grid'
 $('stage').innerHTML='<p>'+escapeHTML(e)+'</p>'+btn('retry','Restart engine','RotateCcw')
}
function progress(name:string){$('stage').textContent=name}
const repaint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
const q:Settings={...defaults,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches}
try{Object.assign(q,JSON.parse(localStorage.getItem('genesis-settings')||'{}'))}catch{}
const auto=new Auto()
let view:View,gpu:ReturnType<typeof renderer>,worker:Worker,snap:Snapshot
let isHome=true,started=false,hidden=false,busy=false,manual=false,speed=1,resume=1,seen=0
let menu='',slots:Slot[]=[],selected=0,point:Point={x:0,z:0}
let benchmark:Benchmark|undefined,report:Report|undefined,origin:{s:State;home:boolean;speed:number}|undefined
let time=0,last=0,lastHUD=0,fps=0,frames=0
const post=(cmd:Command)=>worker.postMessage(cmd)
function setSpeed(n:number){
 if(n)resume=n
 speed=n;post({speed:isHome||document.hidden?0:speed})
 drawHUD()
}
async function start(seed:number,load?:State,change?:Change){
 busy=true;manual=false
 $('loading').style.display='grid'
 worker?.terminate()
 worker=new Worker(new URL('./sim/worker.ts',import.meta.url),{type:'module'})
 progress('Initialising simulation')
 await new Promise<void>((resolve,reject)=>{
 const timeout=setTimeout(()=>reject(Error('Simulation startup timed out. Try reloading.')),60000)
 worker.onerror=e=>{clearTimeout(timeout);fail(e.message);reject(e.message)}
 worker.onmessage=({data}:MessageEvent<Snapshot>)=>{clearTimeout(timeout);snap=data;post({ack:true});resolve()}
 post({seed,load,change,point:{x:0,z:0}})
 })
 if(!view||view.map.seed!==seed){
 progress('Generating terrain')
 await repaint()
 view?.dispose()
 view=new View(gpu,snap.state,progress)
 }else{
 for(const a of view.actors.values())a.dispose(view.scene)
 view.actors.clear()
 view.lastPaint=-1
 }
 view.lens.overview();view.selected=selected=0;view.layer=0;view.lastBatch=-1
 view.resize(q);seen=0;hidden=false;menu=''
 progress('Preparing shaders')
 await repaint()
 view.draw(snap.state,q,0,time,0,isHome,undefined,true)
 await gpu.compileAsync(view.scene,view.lens.camera)
 post({speed:isHome||document.hidden?0:speed})
 $('loading').style.display='none';busy=false;last=performance.now()
 drawHUD()
}
function drawHUD(){
 if(busy||!view)return
 const s=snap.state
 overlay.innerHTML=benchmark?`<div class="benchmark"><span>${scenes[benchmark.index]||'Benchmark'}</span><progress max="${benchmark.duration}" value="${benchmark.elapsed}"></progress>${Math.floor(benchmark.elapsed)} / ${benchmark.duration} s${btn('stop','Stop')}</div>`:isHome?home(s.seed,started):hud(speed,hidden,menu==='Layers'||menu==='History'||menu==='Intervene'?menu:'Observe',view.lens.director,s.serial>seen)
 updateHUD()
 drawPanel()
}
function updateHUD(){
 const s=snap.state
 if($('time'))$('time').textContent=stamp(seconds(s))+(speed>1&&snap.tps<speed*9?' · '+(snap.tps/10).toFixed(1)+'×':'')
 if($('location'))$('location').textContent=view.lens.director?'Director':view.lens.follow?'Following #'+view.lens.follow:view.lens.current.d>200?'Island overview':view.map.biome(view.lens.center.x,view.lens.center.z)
 $('status').textContent=q.diagnostics&&!hidden?`WebGL 2 · ${fps.toFixed(1)} fps · ${gpu.domElement.width}×${gpu.domElement.height}
${view.visible}/${s.animals.length} animals · ${gpu.info.render.calls} draws
${snap.ms.toFixed(2)} ms/tick · ${(snap.tps/10).toFixed(1)}×`:''
}
function open(name:string){
 menu=name;drawHUD();panel.scrollTop=0
}
function drawPanel(){
 panel.hidden=!menu||!!benchmark
 if(panel.hidden)return
 const s=snap.state,l=view.lens,scroll=panel.scrollTop
 let title=menu,body=''
 const a=s.animals.find(v=>v.id===selected)??s.dead.find(d=>d.animal.id===selected)?.animal
 switch(menu){
 case 'world':
 title='Worlds'
 body=line('Seed',s.seed)+line('Status',s.interventions?s.interventions+' interventions':'Untouched World')+
 btn('save','Save World','Save','primary')+btn('load','Load World','FolderOpen')+btn('export','Export save','Download')+btn('create','Create World','Plus')+btn('home','Main menu','ArrowLeft')
 break
 case 'load':
 title='Load World'
 body=(slots.length?slots.map((slot,i)=>'<div class="row">'+btn('slot:'+i,escapeHTML(slot.key)+' · '+slot.state.seed+'<br>'+stamp(seconds(slot.state)),'Globe2')+tool('delete:'+i,'Delete save','Trash2')+'</div>').join(''):'<p>No saved worlds on this browser yet.</p>')+btn('import','Import save','Upload')+'<p>Browser storage can be cleared. Export important worlds to keep a portable copy.</p>'
 break
 case 'create':
 title='Create World'
 body=header('Island seed')+'<div class="row"><input type="number" inputmode="numeric" id="seed" aria-label="World seed" value="'+DEFAULT+'">'+tool('shuffle','Random seed','Shuffle')+'</div>'+btn('defaultSeed','Aurelia · Curated seed','Mountain')+'<p>New worlds begin with 88 Ridgehorn and 12 Duskfang. Your current world will be kept in Recovery.</p>'+btn('new','Create World','Plus','primary')
 break
 case 'Observe':
 title='Observe'
 body=btn('director',l.director?'End Director Mode':'Director Mode','Video')+btn('orbit',l.orbit?'End orbit':'Cinematic orbit','Orbit')+
 header('Wildlife')+(['Ridgehorn','Duskfang'] as const).map(kind=>{
 const group=s.animals.filter(a=>a.kind===kind)
 return group.length?btn('inspect:'+group[0].id,kind+' · '+group.length,kind==='Ridgehorn'?'Rabbit':'PawPrint'):line(kind,'Extinct')
 }).join('')+btn('herd','Follow herd','Users')+s.animals.filter(a=>a.tracked).map(a=>btn('inspect:'+a.id,a.kind+' #'+a.id,'MapPin')).join('')+
 '<p>Tap an animal or the land to inspect. Double tap to focus. Drag to pan, pinch to zoom and twist or slide two fingers to orbit or tilt.</p>'
 break
 case 'Layers':
 body=layers.map((name,i)=>btn('layer:'+i,name,i===view.layer?'Check':'Layers',view.layer===i?'on':'')).join('')+
 (view.layer?'<p>Low to high</p><div style="height:7px;background:linear-gradient(90deg,#162951,#1bd8b7,#ffb836)"></div>':'')
 break
 case 'History':body=history(s);break
 case 'Intervene':
 body=line('World',s.interventions?'Altered':'Untouched World')+btn('change:Rainfall','Trigger rainfall','CloudRain')+btn('change:Dry period','Start dry period','Sun')+btn('change:Restore vegetation','Restore vegetation here','TreePine')+
 header('Introduce near camera centre')+btn('change:Ridgehorn','4 Ridgehorn','Plus')+btn('change:Duskfang','4 Duskfang','Plus')+header('Time control')+speedRow(speed)+btn('reset','Reset world','RotateCcw','warn')
 break
 case 'site':{
 const {x,z}=point,h=view.map.height(x,z),fresh=view.map.fresh(x,z)
 title=view.map.biome(x,z)
 const k=Math.floor((x+view.map.half)/cell)+Math.floor((z+view.map.half)/cell)*view.map.half*2/cell
 body=line('East / south',Math.round(x)+' / '+Math.round(z)+' m')+line('Elevation',h.toFixed(1)+' m')+line('Soil moisture',Math.round(view.map.wet(x,z)*100)+'%')+line('Forage',(s.food[k]??0).toFixed(2))+line('Water',fresh?'Fresh':h<view.map.water(x,z)?'Salt':'Land')+btn('siteFocus','Focus here','Focus')+btn('restore','Restore local vegetation','TreePine')
 break}
 case 'animal':case 'lineage':
 title=a?a.kind+' #'+a.id:'Individual'
 body=a?inspect(s,a,l.follow===a.id,menu==='lineage'):'Record no longer available'
 break
 case 'camera':
 title='Camera'
 body='<div class="row">'+btn('in','Zoom in','Plus')+btn('out','Zoom out','Minus')+'</div>'+btn('overview','Reset camera','Globe2')+btn('orbit',l.orbit?'Stop orbit':'Cinematic orbit','Orbit')+btn('hide','Hide interface','EyeOff')+'<p>Drag to pan. Right drag to rotate and tilt. Use WASD to move, Q/E to rotate, Space to pause and H to hide the interface.</p>'
 break
 case 'speed':title='Simulation speed';body=speedRow(speed)+'<p>At 1×, one day lasts three minutes. Effective speed '+(snap.tps/10).toFixed(1)+'×.</p>';break
 case 'intelligence':title='World Intelligence';seen=s.serial;body=intelligence(s);break
 case 'settings':title='Settings';body=settings(q);break
 case 'benchmark':
 title='Benchmark';body='<p>Run a repeatable camera route on a separate copy of Aurelia. Keep this tab in the foreground. Your world is paused during the run.</p>'+btn('run:72','Quick · 72 seconds','Gauge','primary')+btn('run:1800','Stability · 30 minutes','Clock3')+(report?btn('results','Last results','Activity'):'')
 break
 case 'results':title='Benchmark results';body=results(report!);break
 }
 panel.toggleAttribute('data-full',isHome||['settings','benchmark','results','load','create','History','intelligence','animal','lineage','Intervene','Layers','Observe'].includes(menu))
 panel.innerHTML=head(title)+body;panel.scrollTop=scroll
}
async function save(key:string){
 if(benchmark||busy||!started)return
 await storage('put',key,snap.state)
}
async function replace(seed:number,state?:State,reset=false){
 if(started)await save('Recovery')
 started=true;isHome=false;speed=1
 await start(seed,state,reset?'Reset':undefined)
 await save('Autosave')
}
function inspectId(id:number,focus=true){
 selected=view.selected=id
 const p=snap.state.animals.find(a=>a.id===id)??snap.state.dead.find(d=>d.animal.id===id)?.animal
 if(p&&focus){view.lens.stop();view.lens.focus(p,6,.16,p.heading+1.29)}
 open('animal')
}
async function action(key:string){
 const [cmd,arg]=key.split(':'),id=Number(arg)
 if(cmd==='retry'){location.reload();return}
 if(busy||benchmark&&cmd!=='stop')return
 const l=view.lens,s=snap.state
 switch(cmd){
 case 'enter':started=true;isHome=false;l.overview();open('');setSpeed(speed);break
 case 'home':await save('Autosave');isHome=true;l.stop();post({speed:0});open('');break
 case 'close':view.selected=0;open('');break
 case 'pause':setSpeed(speed?0:resume);break
 case 'speed':if(!arg)open('speed');else{setSpeed(id);open('')}break
 case 'overview':l.overview();view.selected=0;open('');break
 case 'director':{const enabled=!l.director;l.stop();l.director=enabled;l.nextCut=0;open('');break}
 case 'orbit':l.director=false;l.orbit=!l.orbit;open('');break
 case 'herd':{const a=s.animals.find(a=>a.kind==='Ridgehorn');if(a){l.stop();l.track(s,a.id,true);open('')}else notify('No living Ridgehorn');break}
 case 'in':case 'out':l.zoom(cmd==='in'?-.46:.46);break
 case 'layer':view.layer=id;view.lastBatch=-1;drawPanel();break
 case 'hide':hidden=!hidden;open('');break
 case 'full':if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();break
 case 'inspect':inspectId(id);break
 case 'event':{
 const event=s.events.find(e=>e.id===id)
 if(event){
 if(event.ids[0])inspectId(event.ids[0],false)
 else open('')
 l.stop();l.focus(event,40,.48)
 }
 break}
 case 'follow':if(l.follow===selected)l.stop();else{l.stop();l.track(s,selected)}open('');break
 case 'focus':inspectId(selected);open('');break
 case 'back':open('animal');break
 case 'track':post({track:selected});break
 case 'siteFocus':l.stop();l.focus(point,17,.42);open('');break
 case 'change':case 'restore':{
 const p=cmd==='restore'?point:{x:l.center.x,z:l.center.z}
 post({change:cmd==='restore'?'Restore vegetation':arg as Change,point:p})
 open('');notify('Intervention recorded');break}
 case 'reset':if(confirm('Reset this world? A Recovery save will be kept.'))await replace(s.seed,undefined,true);break
 case 'defaultSeed':case 'shuffle':($('seed') as HTMLInputElement).value=String(cmd==='shuffle'?crypto.getRandomValues(new Uint32Array(1))[0]:DEFAULT);break
 case 'new':{
 const seed=($('seed') as HTMLInputElement).valueAsNumber
 if(!Number.isInteger(seed)||seed<0||seed>4294967295){notify('Enter a whole number from 0 to 4294967295');break}
 await replace(seed);break}
 case 'save':await save('Manual');notify('World saved on this browser');break
 case 'load':slots=await storage('list');open('load');break
 case 'slot':{const state=validate(slots[id].state);await replace(state.seed,state);break}
 case 'delete':if(confirm('Delete this save?')){await storage('remove',slots[id].key);await action('load')}break
 case 'export':download('genesis-'+s.seed+'.json',s);break
 case 'import':{
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json'
 input.onchange=async()=>{
 const file=input.files?.[0];if(!file)return
 try{if(file.size>12e6)throw Error('Save too large')
 const state=validate(JSON.parse(await file.text()));await replace(state.seed,state)}
 catch{notify('Save rejected. Check file and version.')}
 }
 input.click();break}
 case 'defaults':Object.assign(q,defaults);auto.level=2;applySettings();break
 case 'run':
 origin={s,home:isHome,speed};isHome=false;speed=1;benchmark=new Benchmark(id)
 await start(DEFAULT);break
 case 'stop':await finish(true);break
 case 'exportReport':download('genesis-benchmark.json',report);break
 case 'copy':await navigator.clipboard.writeText(JSON.stringify(report,null,2));notify('Results copied');break
 case 'Observe':view.layer=0;view.lastBatch=-1;open(cmd);break
 default:open(cmd)
 }
}
async function finish(stopped:boolean){
 const b=benchmark
 if(!b||!origin)return
 report={...diagnostics(view,snap,q,losses,errors),...summarize(b.frames.length?b.frames:[performance.now()-last]),duration:b.elapsed,route:b.route,stopped}
 benchmark=undefined;speed=origin.speed;isHome=origin.home
 await start(origin.s.seed,origin.s);origin=undefined
 open('results')
}
function applySettings(){
 document.documentElement.style.setProperty('--size',String(q.scale))
 view.resize(q)
 try{localStorage.setItem('genesis-settings',JSON.stringify(q))}catch{notify('Settings could not be saved')}
 drawPanel()
}
panel.onchange=e=>{
 const input=e.target as HTMLInputElement,k=input.dataset.setting as keyof Settings
 if(!k)return
 if(k==='mode'){
 q.mode=input.value
 if(q.mode!=='Custom'){auto.level=q.mode==='Auto'?2:tiers.indexOf(q.mode);Object.assign(q,preset(auto.level))}
 }else{
 Object.assign(q,{[k]:typeof q[k]==='number'?Number(input.value):input.checked})
 if(k in preset(0))q.mode='Custom'
 }
 applySettings()
}
document.addEventListener('click',e=>{
 const key=(e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do
 if(key)action(key).catch(e=>busy?fail(e):notify(String(e)))
})
window.onkeydown=e=>{
 if(isHome||busy||benchmark||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
 const l=view.lens
 if(e.key==='Escape')open('')
 if(e.key===' '){e.preventDefault();setSpeed(speed?0:resume)}
 if(e.key==='h')void action('hide')
 if(e.key==='q'||e.key==='e')l.rotate(e.key==='q'?-.21:.21,0)
 if(['a','d','s','w'].includes(e.key))l.pan(e.key==='a'?50:e.key==='d'?-50:0,e.key==='w'?50:e.key==='s'?-50:0)
}
window.onresize=()=>view?.resize(q)
controls(canvas,()=>view.lens,(x,y,focus,context)=>{
 if(benchmark||isHome||busy)return
 view.lens.director=false
 const hit=view.pick(x,y)
 if(hit.id){inspectId(hit.id,focus||context);if(focus)view.lens.track(snap.state,hit.id)}
 else if(hit.point){
 view.selected=0;point={x:hit.point.x,z:hit.point.z}
 if(focus){view.lens.stop();view.lens.focus(point,18,.47);open('')}
 else open(context?'camera':'site')
 }
})
function backgroundSave(){save('Autosave').catch(()=>notify('Autosave unavailable. Export your world.'))}
setInterval(()=>{if(!isHome)backgroundSave()},60000)
document.addEventListener('visibilitychange',()=>{
 if(!worker||busy)return
 post({speed:document.hidden||isHome?0:speed})
 if(document.hidden)backgroundSave()
 last=performance.now()
})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();losses++;backgroundSave();fail('Graphics context lost. Restart to recover.')})
window.addEventListener('error',e=>fail(e.message))
function frame(now:number){
 requestAnimationFrame(frame)
 if(busy||manual||document.hidden||now-last<1000/q.target-1)return
 const ms=now-last,dt=Math.min(.16,ms/1000)
 last=now;time+=dt
 const light=benchmark?.run(ms,view,snap,setSpeed)
 view.draw(snap.state,q,dt,time,isHome?0:speed,isHome,light)
 if(auto.frame(ms,time,q))view.resize(q)
 frames++
 if(now-lastHUD>680){
 fps=frames*1000/(now-lastHUD);frames=0;lastHUD=now
 if(benchmark)drawHUD()
 else{
 updateHUD()
 if(['animal','History','intelligence','site','Intervene'].includes(menu)&&!panel.matches(':active'))drawPanel()
 if(snap.state.serial>seen)overlay.querySelector('[data-do=intelligence]')?.classList.add('ping')
 }
 }
 if(benchmark&&benchmark.elapsed>=benchmark.duration)void finish(false).catch(fail)
}
async function boot(){
 gpu=renderer(canvas,q.aa)
 document.documentElement.style.setProperty('--size',String(q.scale))
 let state:State|undefined
 try{
 slots=await storage('list')
 for(const slot of slots)try{state=validate(slot.state);break}catch{notify('Invalid local save skipped')}
 }catch{notify('Local saves unavailable. Use export.')}
 started=!!state
 await start(state?.seed??DEFAULT,state)
 lastHUD=last
 if(import.meta.env.DEV){
 Object.assign(window,{qa:{get view(){return view},get s(){return snap.state},q,action,open,inspectId,draw(h?:number){manual=true;view.draw(snap.state,q,.1,time,1,isHome,h,true);updateHUD()},freeze(){manual=true},play(){last=performance.now();manual=false}}})
 }
 requestAnimationFrame(frame)
}
boot().catch(fail)
