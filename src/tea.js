import * as T from 'three';
import {drum,place,material} from './objects.js';
const series={
  matcha:[0x103b29,0xcba565,0x789136,0x89983b,0x657d2f],
  oolong:[0x0a214c,0xb68d55,0x342019,0x6b4732,0x190f0b],
  hibiscus:[0x551027,0xd99162,0x841328,0xc0354d,0x470b24]
};
export async function tea(id,map){
  const [ink,metal,leaf,bright,shade]=series[id];
  const gold=material(metal,.88,.24),paint=material(ink,.52,.31),dark=material(0x1d1417,.26,.55);
  const group=new T.Group(),lid=new T.Group();group.add(lid);
  const ring=(parent,r,t,y,mat)=>{const rim=place(parent,new T.TorusGeometry(r,t,10,100),mat,0,y,0);rim.rotation.x=-Math.PI/2;return rim};
  drum(group,paint,.374,.049,0,.03,0);
  ring(group,.37,.011,.019,gold);ring(group,.37,.006,.048,gold);
  const surface=new T.MeshStandardMaterial({map,roughness:.53,metalness:.08});
  place(group,new T.CylinderGeometry(.374,.374,.91,128,1,true,Math.PI),surface,0,.504,0);
  ring(group,.369,.007,.956,gold);ring(group,.353,.012,.995,gold);
  place(group,new T.CylinderGeometry(.355,.355,.103,96,1,true),gold,0,.945,0).material.side=T.DoubleSide;
  drum(group,dark,.359,.002,0,.902,0);
  // A gently undulating tea surface with loose leaves. Batches keep the
  // hundreds of individual fragments in a single draw call.
  let seed=745;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const powder=id==='matcha';
  const ingredients=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material(0xffffff,.02,.9),powder?1450:850);
  const bit=new T.Object3D();
  const tones=[new T.Color(leaf),new T.Color(bright),new T.Color(shade)];
  drum(group,material(leaf,0,.93),.349,.016,0,.919,0);
  for(let i=0;i<ingredients.count;i++){
    const a=random()*Math.PI*2,r=Math.sqrt(random())*.33;
    bit.position.set(Math.sin(a)*r,.93+.011*Math.cos(r*25)+random()*.008,Math.cos(a)*r);
    if(powder)bit.scale.set(.007+random()*.009,.003,.009);
    else bit.scale.set(.012+random()*.02,.006,.008+random()*.007);
    bit.rotation.set(random(),random()*Math.PI,random()*.65);
    bit.updateMatrix();ingredients.setMatrixAt(i,bit.matrix);
    ingredients.setColorAt(i,tones[Math.floor(random()*3)]);
  }
  group.add(ingredients);
  drum(lid,paint,.384,.1,0,.05,0);
  ring(lid,.378,.008,.008,gold);ring(lid,.378,.007,.097,gold);
  drum(lid,gold,.365,.006,0,.101,0);drum(lid,paint,.351,.007,0,.104,0);
  ring(lid,.317,.002,.108,gold);ring(lid,.306,.002,.108,gold);
  const flower=new T.Group();lid.add(flower);
  for(let k=0;k<12;k++){
    const bud=ring(flower,.085,.0035,.111,gold),a=k*Math.PI/6;
    bud.scale.x=.38;bud.position.set(.102*Math.sin(a),.112,.102*Math.cos(a));
    bud.rotateZ(a);
  }
  drum(lid,gold,.035,.01,0,.112,0);
  let open=false,t=0;
  function pose(){
    const f=t*t*(3-2*t);
    lid.position.set(-.21*f,.965+.322*f,-.083*f);lid.rotation.set(-.18*f,.54*f,.19*f);
  }
  pose();
  return {group,height:1.32,radius:.395,yaw:-.11,hint:'Tap to open<br>Drag to rotate',
    tap(){open=!open;this.hint=(open?'Tap to close':'Tap to open')+'<br>Drag to rotate'},
    animate(dt){
      if(t===Number(open))return false;
      t=T.MathUtils.clamp(t+(open?1:-1)*dt*1.65,0,1);pose();return true;
    }};
}
