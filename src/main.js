import {reference, estimateOpening, screenSegments} from './alignment.js';
import {initLibrary} from './library.js';
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {projectView,viewpoint,layout,stage} from './projection.js';
import {collections} from './collections.js';
import {shadow} from './objects.js';
import {EyeTracker} from './tracker.js';
const $=q=>document.querySelector(q);
const view=$('#view'),status=$('#status'),cam=$('#camera'),settings=$('#settings'),library=$('#library'),loading=$('#loading');
const prefs={motion:'orbit',mode:'auto',angle:reference.angle,offset:0,elevation:reference.elevation,zoom:100,manualAngle:false,manualView:false};
const tiltButton=$('#tilt'),tiltHint=$('#tiltHint'),tiltHelp=tiltHint.textContent;
let tiltRequest, measuredAngle=null;
const effectiveAngle=()=>options.manualAngle?options.angle:measuredAngle??reference.angle;
function cancelTilt(){
  tiltRequest?.abort();tiltRequest=null;
  tiltButton.disabled=false;tiltButton.textContent='Check tilt';tiltHint.textContent=tiltHelp;
}
let options={...prefs};
try{
  const saved=JSON.parse(localStorage.getItem('hinge-v2'));
  if(saved)Object.assign(options,saved);
  else{
    // First run after the orientation fix. Keep the chosen display mode
    // and zoom. Retire old alignment workarounds without erasing v1 data.
    const old=JSON.parse(localStorage.getItem('hinge-v1'));
    if(old){options.mode=old.mode;options.zoom=old.zoom}
  }
}catch{}
const save=()=>{try{localStorage.setItem('hinge-v2',JSON.stringify(options))}catch{}};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),root=new T.Group();
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas:view,alpha:true,antialias:true,powerPreference:'high-performance'});
}catch(error){
  loading.textContent='3D needs WebGL 2. Try reloading in Safari.';throw error;
}
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=.82;
renderer.autoClear=false;
const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(studio,.04,.1,60,{size:128}).texture;
studio.dispose();pmrem.dispose();scene.environmentIntensity=.81;
function sun(color,strength,x,y,z){
  const l=new T.DirectionalLight(color,strength);l.position.set(x,y,z);scene.add(l);
}
sun(0xffcfb8,1.74,-4,3,4);sun(0xc7beff,2.45,2,4,-3);sun(0xffcea5,1.21,4,-.2,1);
scene.add(root);
let current,selected,model,config,sizing,dirty=true,velocity=0,angle=0,zoom=1,token=0,lastTime=0;
const tracker=new EyeTracker((state,text)=>{
  status.textContent=text;
  const active=['loading','tracking','searching'].includes(state);
  cam.classList.toggle('on',active);cam.textContent=active?'Stop camera':'Start camera';
  $('#axes').hidden=state!=='tracking';
  if(state==='tracking'){
    const q=tracker.eyes?.turns||0;
    $('#turnInfo').textContent=q?'Camera corrected by '+[0,90,180,90][q]+'°':'Camera upright';
  }
  if(!active)dirty=true;
  if(state==='idle'||state==='tracking')hint();
});
function hint(){
  if(tracker.state==='idle')status.innerHTML=model?.hint||'Drag to rotate<br>Pinch to resize';
  if(tracker.state==='tracking')status.innerHTML=model?.tap?'Tracking · '+model.hint.split('<br>')[0].toLowerCase():'Move your head to look around';
}
cam.onclick=()=>tracker.session?tracker.stop():tracker.start();
function recenter(){
  tracker.recenter();angle=model?.yaw||0;velocity=0;zoom=1;dirty=true;
}
$('#center').onclick=recenter;
function resize(){
  const w=view.clientWidth,h=view.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(2,devicePixelRatio,Math.sqrt(2700000/w/h));
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(view.width!==W||view.height!==H)renderer.setSize(W,H,false);
  const last=sizing;
  sizing=layout(w,h,{...options,touch:navigator.maxTouchPoints>0,screenWidth:screen.width},screenSegments(),screen.height,navigator.devicePosture?.type);
  if(last && (last.fold!==sizing.fold || (last.w>last.h)!==(w>h) || Math.abs(last.w-w)>.3*w)){
    cancelTilt();measuredAngle=null;tracker.resetFrame();
  }
  sizing.seam=Math.round(sizing.seam*H/h)*h/H;
  document.body.classList.toggle('fold',sizing.fold);
  document.documentElement.style.setProperty('--seam',sizing.seam+'px');
  $('#current').textContent=sizing.fold?'Duo · '+sizing.source+' · Fold at '+Math.round(sizing.seam/h*100)+'%':'Flat · Single view';
  $('#calibrate').hidden=$('#estimate').hidden=!sizing.fold;
  const angle=effectiveAngle();
  const elevation=options.manualView?options.elevation:sizing.fold?reference.elevation:34;
  $('#angleValue').textContent=angle+'° opening';
  $('#angleSource').textContent=options.manualAngle?'Manual setting':measuredAngle!==null?'Table tilt estimate':'Video estimate';
  for(const [id,value] of Object.entries({angle,elevation})){
    $('#'+id).value=value;
    $('output[for='+id+']').value=value+'°';
  }
  if(model)config=stage(sizing,{...options,angle,elevation},model);
  dirty=true;
}
new ResizeObserver(resize).observe(view);
window.visualViewport?.addEventListener('resize',resize);
navigator.devicePosture?.addEventListener('change',resize);
window.addEventListener('pageshow',resize);
function rotated(){cancelTilt();measuredAngle=null;tracker.resetFrame();resize()}
screen.orientation?.addEventListener?.('change',rotated);
window.addEventListener('orientationchange',rotated);
matchMedia('(vertical-viewport-segments: 2)').addEventListener?.('change',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTilt()});
function frame(now){
  requestAnimationFrame(frame);
  if(!config||document.hidden)return;
  const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;
  if(Math.abs(velocity)>.004){angle+=velocity*dt;velocity*=Math.exp(-dt*4.6);dirty=true}
  if(model.animate?.(dt,now))dirty=true;
  if(!dirty&&tracker.state!=='tracking'&&tracker.state!=='searching')return;
  const sample=tracker.sample();
  if(settings.open && tracker.state==='tracking'){
    const x=T.MathUtils.clamp(sample.x*22,-38,38),y=T.MathUtils.clamp(-sample.y*22,-20,20);
    $('#scope i').style.transform='translate('+x+'px,'+y+'px)';
  }
  const rig=viewpoint(config,sample,options.motion,model.height*config.scale*zoom*options.zoom/100);
  dirty=false;
  const W=view.width,H=view.height,split=Math.round(sizing.seam*H/sizing.h);
  root.rotation.y=angle;root.scale.setScalar(config.scale*zoom*options.zoom/100);
  root.position.z=config.z;
  renderer.setScissorTest(false);renderer.clear();
  renderer.setScissorTest(true);
  for(const panel of config.panels){
    const y=panel.top&&sizing.fold?H-split:0;
    const h=sizing.fold?(panel.top?split:H-split):H;
    renderer.setViewport(0,y,W,h);renderer.setScissor(0,y,W,h);
    projectView(camera,rig,panel);
    renderer.render(scene,camera);
  }
}
view.addEventListener('webglcontextlost',e=>{e.preventDefault();tracker.stop();loading.hidden=false;loading.textContent='Resuming 3D…'});
view.addEventListener('webglcontextrestored',()=>location.reload());
function release(group){
  const resources=new Set();
  group.traverse(m=>{
    if(m.geometry)resources.add(m.geometry);
    for(const mat of [m.material].flat().filter(Boolean)){
      resources.add(mat);
      for(const value of Object.values(mat))if(value?.isTexture)resources.add(value);
    }
    if(m.isInstancedMesh)m.dispose();
  });resources.forEach(r=>r.dispose());
}
const fromHash=initLibrary(collections,()=>selected,select);
async function select(item){
  const serial=++token;
  loading.textContent='Loading '+item.name+'…';loading.hidden=false;
  try{
    const next=await item.make(item.custom);
    if(serial!==token){release(next.group);return}
    model?.dispose?.();release(root);root.clear();
    model=next;selected=item;current=collections.find(c=>c.entries.includes(item))||{entries:[item]};
    $('#byline').textContent=item.author|| (item.file?'Local model':'Hinge Studio');
    $('#share').disabled=false;
    $('#edit').disabled=false;
    $('#edit').title=item.post?'Edit post':'Create a post';
    root.add(model.group,shadow(model.radius));recenter();resize();hint();
    document.querySelector('h1').textContent=item.name;
    document.title=item.name+' · Hinge Studio';
    const nav=$('nav');nav.replaceChildren();
    const page=current.entries.length<=3?current.entries:[current.entries.at(current.entries.indexOf(item)-1),item,current.entries[(current.entries.indexOf(item)+1)%current.entries.length]];
    for(const other of page){
      const button=document.createElement('button');
      button.textContent=other.short;button.dataset.id=other.id;button.setAttribute('aria-pressed',String(other===item));
      button.onclick=()=>other===selected?recenter():select(other);
      nav.append(button);
    }
    if(item.file||item.post){
      nav.replaceChildren();
      for(const [label,action] of [['Gallery','back'],[item.file?'New post':'Edit post','edit'],['Share','share']]){
        const b=document.createElement('button');b.textContent=label;
        b.onclick=()=>$('#'+action).click();nav.append(b);
      }
    }
    history.replaceState(null,'',item.hash??('#'+item.id));loading.hidden=true;
    return true;
  }catch(e){console.error(e);if(serial===token)loading.textContent='Couldn’t load '+item.name+'. Reload or choose another scene.'}
}
$('#options').onclick=()=>{syncSettings();settings.showModal()};

for(const d of document.querySelectorAll('dialog')){
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d){
    const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
  }};
}
for(const button of document.querySelectorAll('[data-motion]'))button.onclick=()=>{
  options.motion=button.dataset.motion;syncSettings();
};
function syncSettings(){
  for(const button of document.querySelectorAll('[data-motion]'))button.setAttribute('aria-pressed',String(button.dataset.motion===options.motion));
  $('#motionHelp').textContent=options.motion==='orbit'?'Lean right to see the right side. Lean farther to look behind.':'A smaller shift keeps the object anchored to the display.';

  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===options.mode));
  for(const i of document.querySelectorAll('input[type=range]')){
    i.value=options[i.id];$('output[for='+i.id+']').value=i.value+(['angle','elevation'].includes(i.id)?'°':'%');
  }
  save();resize();
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{options.mode=b.dataset.mode;syncSettings()};
for(const i of document.querySelectorAll('input[type=range]'))i.oninput=()=>{
  if(i.id==='angle'){cancelTilt();options.manualAngle=true;measuredAngle=null}
  if(i.id==='elevation')options.manualView=true;
  options[i.id]=Number(i.value);syncSettings();
};
tiltButton.onclick=async()=>{
  cancelTilt();const request=tiltRequest=new AbortController();
  tiltButton.disabled=true;tiltButton.textContent='Checking…';
  tiltHint.textContent='Keep the base flat and still for a moment.';
  const estimate=await estimateOpening(request.signal);
  if(request.signal.aborted || request!==tiltRequest)return;
  cancelTilt();
  if(estimate===null){
    tiltHint.textContent='No reliable upper-screen reading. The current angle is unchanged.';
    return;
  }
  measuredAngle=estimate;options.manualAngle=false;syncSettings();
  tiltHint.textContent='Estimated from tilt for this session. Check again if you move the hinge.';
};
settings.addEventListener('close',cancelTilt);
$('#reset').onclick=()=>{cancelTilt();measuredAngle=null;options={...prefs};recenter();syncSettings()};
$('#offset').onpointerdown=()=>{settings.classList.add('adjusting');$('#guide').hidden=false};
function finishAdjust(){settings.classList.remove('adjusting');$('#guide').hidden=true}
for(const event of ['pointerup','pointercancel','close'])settings.addEventListener(event,finishAdjust);
const touches=new Map();
let last,baseZoom,initialDist,tapStart;
function interact(){
  model?.tap?.();hint();dirty=true;
}
view.onpointerup=e=>{
  if(tapStart&&e.timeStamp-tapStart.time<480&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<8){last=null;interact()}
  tapStart=null;
};
view.onpointercancel=()=>{tapStart=null;velocity=0};
const distance=()=>{const [a,b]=[...touches.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
view.onpointerdown=e=>{
  view.setPointerCapture(e.pointerId);velocity=0;
  const point={x:e.clientX,y:e.clientY,time:e.timeStamp};
  touches.set(e.pointerId,point);last=point;tapStart=touches.size===1?point:null;
  if(touches.size===2){initialDist=Math.max(1,distance());baseZoom=zoom;}
};
view.onpointermove=e=>{
  if(!touches.has(e.pointerId)||!model)return;
  const point={x:e.clientX,y:e.clientY,time:e.timeStamp};
  touches.set(e.pointerId,point);
  if(tapStart&&Math.hypot(point.x-tapStart.x,point.y-tapStart.y)>8)tapStart=null;
  if(touches.size===1){
    const delta=(point.x-last.x)/Math.min(sizing.w,850)*Math.PI*1.9;
    const elapsed=Math.max(8,point.time-last.time);
    angle+=delta;point.speed=delta*1000/elapsed;last=point;
  }else zoom=T.MathUtils.clamp(baseZoom*distance()/initialDist,.55,1.75);
  dirty=true;
};
view.onlostpointercapture=e=>{
  touches.delete(e.pointerId);
  if(touches.size)last=[...touches.values()][0];
  else if(last?.speed&&e.timeStamp-last.time<65&&!matchMedia('(prefers-reduced-motion: reduce)').matches)velocity=T.MathUtils.clamp(last.speed,-8,8);
};
view.ondblclick=()=>{if(!model?.tap)recenter()};
view.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.002),.55,1.75);dirty=true};
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='ArrowLeft')angle-=.2;else if(e.key==='ArrowRight')angle+=.2;
  else if(e.key==='+'||e.key==='=')zoom=Math.min(1.75,zoom+.1);
  else if(e.key==='-')zoom=Math.max(.55,zoom-.1);
  else if(e.key==='0')recenter();else if(e.key===' '&&e.target===view){interact();e.preventDefault()}else return;
  dirty=true;
});
resize();fromHash();requestAnimationFrame(frame);
