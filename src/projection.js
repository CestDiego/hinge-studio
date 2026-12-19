import {Matrix4,Vector3,MathUtils,Quaternion} from 'three';
const {clamp,degToRad:radians}=MathUtils;
const right=new Vector3(1,0,0);
// Each half of the display is a physical window, seen from the SAME eye.
// All positions are measured in units of the viewport's physical width.
export function projectPanel(camera,eye,origin,up,width,height) {
  const normal=new Vector3().crossVectors(right,up);
  const rel=new Vector3().subVectors(origin,eye);
  const d=-rel.dot(normal);
  const near=.04, far=32, k=near/d;
  const l=rel.x*k,b=rel.dot(up)*k;
  camera.position.copy(eye);
  camera.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right,up,normal));
  camera.near=near; camera.far=far;
  camera.projectionMatrix.makePerspective(l,l+width*k,b+height*k,b,near,far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}
export function layout(w,h,settings,segments,screenHeight,posture) {
  const pair=segments?.length===2 && Math.abs(segments[0].top-segments[1].top)>h*.2;
  const rawHeight=screenHeight||0;
  const shortSide=Math.min(settings.screenWidth||0,rawHeight);
  const longSide=Math.max(settings.screenWidth||0,rawHeight);
  // A zoomed page can have a different CSS width than the hardware screen.
  const knownDisplay=Math.abs(shortSide-669)<=2 && Math.abs(longSide-951)<=3;
  const duo=(w>=560 && w<=760 && h/w>1.1 && h/w<1.53 && (settings.touch || Math.abs(w-669)<=2))
    || (knownDisplay && settings.touch && h/w>1.08 && h/w<1.56);
  const auto=pair || (duo && posture!=='continuous');
  const fold=settings.mode==='fold'||(settings.mode==='auto'&&auto);
  // The fold lies halfway through the physical screen, not halfway through
  // the visible Safari page. In inner portrait the toolbar is at the top.
  const panelHeight=knownDisplay?w*longSide/shortSide/2:
    rawHeight/w>1.38 && rawHeight/w<1.55?rawHeight/2:w*2670/1878/2;
  let guess=duo?h-panelHeight:h/2;
  if(pair){
    const [upper,lower]=[...segments].sort((a,b)=>a.top-b.top);
    const end=upper.bottom??(upper.top+upper.height);
    guess=Number.isFinite(end)&&Math.abs(end-lower.top)<.16*h?(end+lower.top)/2:lower.top;
  }
  const seam=clamp(guess+h*(settings.offset||0)/100,.25*h,.75*h);
  return {fold,seam,w,h,source:settings.offset?'Manual':pair?'Screen segments':duo?'Screen dimensions':'Midpoint'};
}
export function stage({fold,seam,w,h},settings,object){
  const a=radians(settings.angle),e=radians(settings.elevation);
  const sin=Math.sin(a),cos=Math.cos(a),sy=Math.sin(e),cz=Math.cos(e);
  const clearance=w<480?124:142,topInset=w<480?64:80;
  const ratio=h/w, eyeDistance=3.25;
  const size=object.height, radius=object.radius/size;
  let scale,z;
  if(fold){
    const front=(h-seam-clearance)/w;
    const ceiling=(seam-topInset)/w;
    // Fit the model at its neutral pose. Never refit during tracking or
    // touch rotation, which would break the illusion of a stationary base.
    const eyeY=eyeDistance*sy,eyeZ=eyeDistance*cz;
    const d=eyeZ*sin-eyeY*cos;
    const reach=(y,z)=> (eyeZ*y-eyeY*z)/(d+cos*y-sin*z);
    let lo=.025,hi=Math.min(.79, .87/(2*radius),Math.max(.08,(front+.08)/(radius*2)));
    for(let i=0;i<15;i++){
      const test=(lo+hi)/2;
      const rear=front-2*radius*test;
      if(reach(test,rear)>ceiling)hi=test; else lo=test;
    }
    scale=lo/size;
    z=front-lo*radius;
  }else{
    scale=Math.min((ratio-(topInset+clearance)/w)*.89/(size*cz+object.radius*sy*1.5), .78/(2*object.radius));
    z=0;
  }
  scale=Math.max(.03,scale);
  const center=new Vector3(0,fold?0:scale*size*.5-(clearance-topInset)/w*.45,0);
  const view=new Vector3(0,sy,cz);
  const flatUp=new Vector3(0,cz,-sy);
  const upper=new Vector3(0,sin,cos);
  const panels=fold?[
    {origin:new Vector3(-.5,0,0),up:upper,height:seam/w,top:true},
    {origin:new Vector3(-.5,0,(h-seam)/w),up:new Vector3(0,0,-1),height:(h-seam)/w,top:false}
  ]:[{origin:center.clone().addScaledVector(flatUp,-ratio/2).addScaledVector(right,-.5),up:flatUp,height:ratio,top:true}];
  return {panels,z,scale,eye(sample){
    return center.clone().addScaledVector(view,eyeDistance*(1-clamp(sample.z,-.27,.3)))
      .addScaledVector(right,clamp(sample.x*.57,-1.05,1.05))
      .addScaledVector(flatUp,clamp(sample.y*.57,-.59,.59));
  }};
}

// Transform the eye and BOTH panel bases with one rigid camera rig. The
// off-axis frusta remain intact, so a ray crossing the hinge is continuous.
// "window" is the unamplified, fixed-screen view. "orbit" trades physical
// scale for a larger sweep of the real, depth-tested scene.
export function viewpoint(config, sample, mode, height) {
  if (mode !== 'orbit') return {eye:config.eye(sample)};
  const response = v => Math.sign(v)*Math.pow(Math.abs(v),1.25);
  const yaw = radians(148 * Math.tanh(.4 * response(sample.x)));
  const lift = radians(22 * Math.tanh(.85 * response(sample.y)));
  const eye = config.eye({x:.32*sample.x,y:.36*sample.y,z:sample.z});
  const pivot = new Vector3(0, height*.45, config.z);
  const elevation = Math.atan2(eye.y-pivot.y, eye.z-pivot.z);
  // Keep the virtual lens above the floor even on low-angle displays.
  const pitch = clamp(lift,Math.min(0,radians(5)-elevation),Math.max(0,radians(78)-elevation));
  const rotation = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationX(-pitch));
  return {eye,pivot,rotation};
}

export function projectView(camera,rig,panel) {
  projectPanel(camera,rig.eye,panel.origin,panel.up,1,panel.height);
  if (!rig.rotation) return;
  camera.position.sub(rig.pivot).applyMatrix4(rig.rotation).add(rig.pivot);
  camera.quaternion.premultiply(new Quaternion().setFromRotationMatrix(rig.rotation));
  camera.updateMatrixWorld(true);
}
