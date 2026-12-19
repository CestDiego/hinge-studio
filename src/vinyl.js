import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box, drum, material, place} from './objects.js';

const tint={tide:0x35dafa,flare:0xff602d,echo:0xb4ff29};
const tau=2*Math.PI;
const print=opts=>new T.MeshBasicMaterial({...opts,toneMapped:false});

// A circular brushed surface reflects the studio lights as two tapered fans.
// Resolve the groove pitch smoothly as the disc recedes to avoid flicker.
function lacquer(color){
  return new T.ShaderMaterial({
    uniforms:{accent:{value:new T.Color(color)}},
    vertexShader:`
      varying vec2 face, eye;
      void main(){
        vec2 radial=mat2(modelMatrix[0].xz,modelMatrix[1].xz)*(uv*2.-1.);
        face=radial*vec2(1.,-1.)/length(modelMatrix[0].xyz);
        vec3 origin=modelMatrix[3].xyz;
        eye=(cameraPosition-origin).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 face, eye;
      uniform vec3 accent;
      void main(){
        float r=max(length(face),.001);
        vec2 v=normalize(eye+vec2(.0001));
        vec2 a=face/r;
        // The grain runs around the groove. The light stays fixed as the LP spins.
        vec2 key=normalize(vec2(-.77,.56)+vec2(-v.y,v.x)*.35);
        vec2 fill=vec2(-key.y,key.x);
        float s=abs(dot(a,key)), t=abs(dot(a,fill));
        float glint=.29*pow(s,20.)+.32*pow(s,128.)+.17*pow(t,42.);
        float band=abs(fract((r-.405)*8.65+.5)-.5);
        float tracks=smoothstep(.36,.416,r)*(1.-smoothstep(.95,.98,r));
        float groove=.5+.5*cos(r*452.39);
        float fine=1.-smoothstep(.003,.012,fwidth(r));
        float ink=.79+.21*fine*groove;
        ink*=1.-.45*(1.-smoothstep(.01,.043,band));
        vec3 base=vec3(.008,.009,.014)+accent*.012;
        vec3 shine=mix(vec3(.68,.72,.78),accent,.24);
        vec3 col=base+shine*glint*mix(.23,ink,tracks);
        col+=tracks*vec3(.032,.035,.044)*ink;
        col+=vec3(.065)*(1.-smoothstep(.0,.006,abs(r-.985)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Each subassembly moves as a unit. Combine its repeated parts by finish.
function batch(parent){
  const batches=new Map();
  for(const child of [...parent.children]){
    if(!child.isMesh)continue;
    const key=child.material;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(child);
  }
  for(const [finish,meshes] of batches){
    if(meshes.length===1)continue;
    const parts=meshes.map(m=>{
      m.updateMatrix();
      const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
      geo.applyMatrix4(m.matrix);
      parent.remove(m);
      return geo;
    });
    place(parent,mergeGeometries(parts),finish);
  }
}

export async function vinyl(id,map){
  const group=new T.Group(),deck=new T.Group(),disc=new T.Group(),arm=new T.Group();
  group.name='Turntable'; deck.name='Plinth';disc.name='Record';arm.name='Tonearm';
  const color=tint[id]??tint.tide;
  const black=material(0x16171b,.22,.32),rubber=material(0x101116,.03,.64),
    alloy=material(0xc8beb0,.78,.27),chrome=material(0xe4e4ea,.86,.19),
    brushed=material(0x898989,.66,.36),ivory=material(0xe4ded0,.12,.4),
    graphite=material(0x35353c,.65,.26),accent=print({color}),art=print({map});
  // Soft contact shadows on the brushed deck, without a shadow-map pass.
  const ao=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){
      v=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;void main(){
      gl_FragColor=vec4(0.,0.,0.,.52*(1.-smoothstep(.61,1.,length(v))));
    }`
  });
  const pin=(p,m,r,h,x,y,z)=>place(p,new T.CylinderGeometry(r,r,h,24),m,x,y,z);
  const flat=(p,m,r,x,y,z,inner=0)=>{
    const g=inner?new T.RingGeometry(inner,r,100):new T.CircleGeometry(r,100);
    const mesh=place(p,g,m,x,y,z);
    mesh.rotation.x=-Math.PI/2;
    return mesh;
  };
  group.add(deck,disc,arm);
  // Feet, isolating layer, machined top plate and the thin seam at its edge.
  for(const x of [-.407,.407])for(const z of [-.34,.34]){
    pin(deck,rubber,.057,.04,x,.02,z);
    pin(deck,chrome,.059,.008,x,.034,z);
  }
  box(deck,black,1.032,.097,.873,0,.085,0,.018);
  box(deck,alloy,1.033,.006,.874,0,.125,0);
  box(deck,graphite,1.047,.04,.888,0,.148,0,.012);
  box(deck,brushed,1.043,.01,.884,0,.166,0,.005);
  // Printed jacket held between two lips at the rear of the deck.
  box(deck,black,.755,.042,.063,0,.189,-.393,.006);
  const sleeve=new T.Group();
  sleeve.name='Sleeve';
  sleeve.position.set(0,.197,-.393);sleeve.rotation.x=-.102;
  group.add(sleeve);
  box(sleeve,ivory,.889,.889,.016,0,.4445,0,.003);
  place(sleeve,new T.PlaneGeometry(.887,.887),art,0,.4445,.0082);
  place(sleeve,new T.PlaneGeometry(.887,.887),art,0,.4445,-.0082).rotation.y=Math.PI;
  for(const x of [-.34,.34])box(deck,alloy,.048,.052,.023,x,.197,-.372,.004);
  // The platter, rubber mat and label are concentric with the spindle.
  const cx=-.07,cz=.039;
  for(const [x,z,r] of [[cx,cz,.403],[.365,-.172,.107],[-.445,-.277,.059],[.365,.213,.028]])
    flat(deck,ao,r,x,.1714,z);
  drum(deck,rubber,.376,.009,cx,.175,cz);
  drum(deck,alloy,.372,.027,cx,.191,cz,.368);
  drum(deck,black,.369,.004,cx,.192,cz);
  drum(deck,chrome,.368,.004,cx,.205,cz);
  drum(deck,rubber,.361,.009,cx,.211,cz);
  disc.position.set(cx,.216,cz);
  drum(disc,black,.356,.005,0,.0025,0);
  flat(disc,lacquer(color),.356,0,.0052,0);
  // Two foil index marks on the rotating rim.
  for(const theta of [.25,.31]){
    box(disc,ivory,.009,.0004,.008,Math.sin(theta)*.35,.0055,Math.cos(theta)*.35).rotation.y=theta;
  }
  flat(disc,accent,.125,0,.0055,0);
  flat(disc,art,.118,0,.0058,0);
  flat(disc,ivory,.023,0,.006,0);
  // Off-axis cue mark makes rotation visible even on a symmetric print.
  box(disc,ivory,.031,.0006,.014,0,.0066,.098);
  pin(deck,chrome,.009,.025,cx,.229,cz);
  // Contrasting speed selector, stop/start key, pitch fader and status lamp.
  pin(deck,black,.047,.012,-.445,.176,-.277);
  pin(deck,chrome,.039,.017,-.445,.188,-.277);
  box(deck,black,.004,.002,.025,-.445,.197,-.299);
  box(deck,rubber,.112,.012,.086,-.431,.176,.359);
  box(deck,alloy,.099,.012,.071,-.431,.187,.359);
  const lamp=print({color:0x894c23});
  box(deck,lamp,.068,.003,.009,-.431,.194,.377);
  box(deck,black,.014,.003,.263,.463,.173,.186);
  box(deck,chrome,.041,.014,.023,.463,.183,.192);
  for(let i=-6;i<=6;i++)
    box(deck,ivory,i%3===0?.015:.009,.001,.002,.438,.172,.186+i*.021);
  for(let i=0;i<4;i++)box(deck,i===2?accent:black,.027,.009,.034,.298+i*.043,.177,.373);
  for(const x of [-.46,.46])for(const z of [-.407,.407])pin(deck,black,.007,.004,x,.172,z);
  // Tonearm pivots about its bearing. The stylus lifts before the head swings.
  const px=.365,pz=-.172;
  pin(deck,black,.078,.018,px,.18,pz);
  pin(deck,alloy,.065,.031,px,.202,pz);
  pin(deck,graphite,.046,.055,px,.241,pz);
  pin(deck,chrome,.017,.095,px,.219,.213);
  box(deck,black,.036,.026,.018,px,.264,.213);
  arm.position.set(px,.282,pz);
  pin(arm,chrome,.042,.043,0,0,0);
  pin(arm,black,.029,.006,0,.023,0);
  pin(arm,alloy,.011,.006,0,.027,0);
  for(const [m,r,len,z] of [[black,.016,.125,-.073],[brushed,.044,.065,-.092],[chrome,.045,.006,-.069],[black,.039,.012,-.13],[chrome,.012,.431,.213],[graphite,.017,.051,.399]]){
    pin(arm,m,r,len,0,0,z).rotation.x=Math.PI/2;
  }
  box(arm,black,.048,.029,.083,-.009,-.007,.456,.005).rotation.y=-.28;
  box(arm,chrome,.054,.005,.009,.03,0,.464);
  box(arm,accent,.033,.018,.039,-.015,-.03,.471);
  pin(arm,chrome,.002,.021,-.016,-.05,.476);
  batch(deck);batch(arm);batch(disc);

  let playing=false,phase=0;
  const smooth=(from,to)=>T.MathUtils.smoothstep(phase,from,to);
  function pose(){
    const sweep=smooth(.08,.84),lift=smooth(0,.16)-smooth(.82,1);
    arm.rotation.y=-.408*sweep;
    arm.rotation.x=-.045*lift-.021*(1-sweep);
  }
  pose();
  return {
    group,height:1.082,radius:.588,yaw:-.115,hint:'Tap to spin<br>Drag to rotate',
    tap(){playing=!playing;this.hint=(playing?"Tap to stop":"Tap to spin")+"<br>Drag to rotate";lamp.color.setHex(playing?color:0x894c23);},
    animate(dt){
      if(!playing&&phase===0)return false;
      phase=T.MathUtils.clamp(phase+(playing?1:-1)*dt*1.4,0,1);
      pose();
      // A 33 1/3 rpm LP, clockwise from above.
      disc.rotation.y=(disc.rotation.y-dt*tau*(5/9)*smooth(0,.85))%tau;
      return true;
    }
  };
}
