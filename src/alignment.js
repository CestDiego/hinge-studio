// Starting pose estimated from the two screen rectangles in the reference clip.
export const reference = Object.freeze({angle:104, elevation:42});

// DeviceOrientation exposes one attitude. This approximation only works if
// it describes the raised screen and the lower panel sits on a level table.
export function openingFromTilt({beta,gamma}) {
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
  const r=Math.PI/180;
  const nz=Math.cos(beta*r)*Math.cos(gamma*r);
  const angle=180-Math.acos(Math.max(-1,Math.min(1,nz)))/r;
  // An attitude close to horizontal usually means Safari sees the base.
  return angle>=85 && angle<=145 ? angle : null;
}

// User-initiated, short measurement. Never bind a noisy continuous signal
// to the view. Discard unstable samples or an attitude from the flat base.
export function estimateOpening(signal) {
  const sensor=window.DeviceOrientationEvent;
  if(!sensor)return Promise.resolve(null);
  return new Promise(resolve=>{
    let finished=false, samples=[];
    let timer;
    function end(value=null){
      if(finished)return;
      finished=true;
      clearTimeout(timer);
      window.removeEventListener('deviceorientation',read);
      signal.removeEventListener('abort',cancel);
      resolve(value);
    }
    function cancel(){end()}
    function read(event){
      const angle=openingFromTilt(event);
      if(angle===null){samples=[];return}
      const time=performance.now();
      if(samples.length && (Math.abs(samples[0].angle-angle)>1.6 || time-samples.at(-1).time>300))samples=[];
      samples.push({angle,time});
      if(samples.length>=6 && time-samples[0].time>=450){
        const values=samples.map(v=>v.angle).sort((x,y)=>x-y);
        end(Math.round(values[Math.floor(values.length/2)]));
      }
    }
    if(signal.aborted)return end();
    signal.addEventListener('abort',cancel,{once:true});
    function begin(permission){
      if(finished)return;
      if(permission!=='granted')return end();
      timer=setTimeout(cancel,2800);
      window.addEventListener('deviceorientation',read);
    }
    try{
      if(typeof sensor.requestPermission==='function')sensor.requestPermission().then(begin,cancel);
      else begin('granted');
    }catch{cancel()}
  });
}

// Safari's CSS environment variables can be available even when its JS
// segments array isn't populated yet. Their coordinates are in CSS pixels.
export function screenSegments() {
  const segments=window.viewport?.segments;
  if(segments?.length===2)return segments;
  if(!matchMedia('(vertical-viewport-segments: 2)').matches)return null;
  const probe=document.createElement('div');
  probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;top:env(viewport-segment-bottom 0 0, -1px);left:env(viewport-segment-top 0 1, -1px)';
  document.body.append(probe);
  const style=getComputedStyle(probe);
  const end=parseFloat(style.top),start=parseFloat(style.left);
  probe.remove();
  return end>0 && start>=end?[{top:0,bottom:end},{top:start}]:null;
}
