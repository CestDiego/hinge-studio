// Use face geometry, not screen.orientation or the stream's aspect ratio.
// A landscape buffer can contain an upright face or a quarter-turned one.
// Decide in pixel coordinates and snap to a quarter turn. Normal head tilts
// must never rotate the parallax axes.
export function faceTurns(face, width, height) {
  const a=face?.[33], b=face?.[263], forehead=face?.[10], chin=face?.[152];
  if(!a || !b || !forehead || !chin) return null;
  const ex=(b.x-a.x)*width, ey=(b.y-a.y)*height;
  const vx=(chin.x-forehead.x)*width, vy=(chin.y-forehead.y)*height;
  const across=Math.hypot(ex,ey), down=Math.hypot(vx,vy);
  if(!(across>=15 && down>=24))return null;
  const roll=Math.atan2(ey/across-vx/down,ex/across+vy/down);
  const quarter=Math.round(roll/(Math.PI/2));
  if(!Number.isFinite(roll)||Math.abs(roll-quarter*Math.PI/2)>Math.PI*.21)return null;
  return (quarter+4)%4;
}

// Work in one upright image space before measuring relative eye movements.
// Try alternative rotations if the detector cannot initially see a sideways
// face. Never run more than one inference for a frame.
export class CameraFrame {
  constructor() {
    this.canvas=document.createElement('canvas');
    this.ctx=this.canvas.getContext('2d',{alpha:false});
    this.reset();
  }
  reset(){
    this.turns=0;this.misses=0;this.candidate=null;this.hits=0;
    this.lock=null;this.width=0;this.height=0;
  }
  read(video, detector, now){
    const w=video.videoWidth,h=video.videoHeight;
    if(!w||!h)return null;
    if(this.width!==w || this.height!==h){
      this.reset();
      this.width=w;this.height=h;
    }
    const q=this.turns, canvas=this.canvas, ctx=this.ctx;
    const scale=Math.min(1,720/Math.max(w,h)),sw=Math.round(w*scale),sh=Math.round(h*scale);
    const width=q%2?sh:sw,height=q%2?sw:sh;
    if(canvas.width!==width || canvas.height!==height){
      canvas.width=width;canvas.height=height;
    }
    ctx.setTransform(1,0,0,1,width/2,height/2);
    ctx.rotate(-q*Math.PI/2);
    ctx.drawImage(video,-sw/2,-sh/2,sw,sh);
    const face=detector.detectForVideo(canvas,now).faceLandmarks[0];
    const residual=faceTurns(face,width,height);
    if(residual===null){
      this.hits=0;
      if(++this.misses>=(this.lock===q?10:3)){
        this.turns=(q+1)%4;this.misses=0;
      }
      return null;
    }
    this.misses=0;
    if(residual!==0){
      const correction=(q+residual)%4;
      if(this.candidate!==correction){this.candidate=correction;this.hits=0}
      if(++this.hits>=2){
        this.turns=correction;this.hits=0;
      }
      return null;
    }
    this.candidate=null;this.hits=0;
    this.lock=q;
    return {face,width,height,turns:q};
  }
}

export function measure({face,width,height,turns}) {
  const a=face[468], b=face[473];
  if(!a || !b)return null;
  const span=Math.hypot((b.x-a.x)*width,(b.y-a.y)*height,(b.z-a.z)*width);
  if(!Number.isFinite(span)||span<12)return null;
  // Blend eye corners with iris centers to reduce motion caused by gaze.
  const center=axis=>(a[axis]+b[axis])*.125+
    (face[33][axis]+face[133][axis]+face[362][axis]+face[263][axis])*.1875;
  return {x:center('x')*width,y:center('y')*height,span,width,height,turns};
}
const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x));
const deadZone=(x,threshold)=>Math.sign(x)*Math.max(0,Math.abs(x)-threshold);
export function displacement(eyes,origin){
  // Subtract the neutral *pixel* location first. Normalizing the two
  // absolute positions separately made a scale change look like a pan
  // when the camera sat far from the center of the display.
  const span=(eyes.span+origin.span)*.5;
  const x=(origin.x-eyes.x)/span;
  const y=(origin.y-eyes.y)/span;
  const z=1-origin.span/eyes.span;
  return {
    x:clamp(deadZone(x,.018+Math.min(.04,.06*Math.abs(y))),2.5),
    y:clamp(deadZone(y,.022+Math.min(.08,.085*Math.abs(x))),2),
    z:clamp(deadZone(z,.025),.45),
  };
}
