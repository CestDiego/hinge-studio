import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const material=(color,metalness=.18,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness});
export function place(parent,geo,mat,x=0,y=0,z=0){
  const mesh=new T.Mesh(geo,mat);
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
export const box=(parent,mat,w,h,d,x,y,z,r=0)=>place(parent,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),mat,x,y,z);
export const drum=(parent,mat,r,h,x,y,z,top=r)=>place(parent,new T.CylinderGeometry(top,r,h,80),mat,x,y,z);
function tower(){
  const group=new T.Group(),silver=material(0x967750,.84,.27),gold=material(0xeac489,.72,.26),
    glass=material(0x233442,.55,.2),base=material(0x27212a,.65,.3),
    lamp=new T.MeshBasicMaterial({color:0xffdfa5});
  const facade=document.createElement('canvas'); facade.width=256;facade.height=512;
  const ctx=facade.getContext('2d');
  ctx.fillStyle='#0e1925';ctx.fillRect(0,0,256,512);
  let n=32;
  for(let y=0;y<32;y++)for(let x=0;x<12;x++){
    n=n*16807%2147483647;ctx.fillStyle=n%7<2?'#ffd28c':n%7<3?'#98786a':'#27465c';
    ctx.fillRect(x*21.33+3,y*16+3,16,10);
  }
  const map=new T.CanvasTexture(facade);map.colorSpace=T.SRGBColorSpace;
  const windows=material(0xffffff,.4,.28);windows.map=map;windows.emissiveMap=map;windows.emissive.setHex(0xffebc9);windows.emissiveIntensity=.75;
  drum(group,base,.295,.035,0,.0175,0);drum(group,silver,.29,.008,0,.037,0);
  drum(group,glass,.282,.01,0,.045,0);
  for(let k=0;k<3;k++)box(group,k===2?gold:base,.374-k*.025,.017,.374-k*.025,0,.057+k*.017,0,.004);
  let y=.098;
  const bars=[];
  for(const [w,h,count] of [[.287,.117,8],[.247,.105,6],[.201,.396,6],[.17,.084,5],[.128,.061,4],[.083,.06,3]]){
    box(group,windows,w,h,w,0,y+h/2,0);
    for(let i=0;i<=count;i++)for(let j of [-1,1]){
      const v=w*(i/count-.5), s=(i===0||i===count)?.011:.004;
      bars.push([s,h,.009,v,y+h/2,j*w/2],[.009,h,s,j*w/2,y+h/2,v]);
    }
    y+=h;
    box(group,silver,w+.01,.009,w+.01,0,y,0);
    box(group,gold,w+.003,.004,w+.003,0,y-.009,0);
  }
  const inst=new T.InstancedMesh(new T.BoxGeometry(),gold,bars.length);
  bars.forEach(([w,h,d,x,y,z],i)=>inst.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)));
  group.add(inst);
  drum(group,gold,.052,.095,0,y+.045,0,.021);
  drum(group,lamp,.021,.04,0,y+.107,0,.013);
  drum(group,silver,.012,.108,0,y+.17,0,.002);
  place(group,new T.SphereGeometry(.005,12,8),lamp,0,y+.225);
  return {group,height:y+.23,radius:.295,yaw:-.55};
}
export const collection={name:'Objects',entries:[
  {id:'tower',short:'Tower',name:'Tower',hint:'An Art Deco miniature',make:tower}
]};
export function shadow(radius){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(128,128,0,128,128,128);
  gradient.addColorStop(0,'#000d');gradient.addColorStop(.55,'#0007');gradient.addColorStop(1,'#0000');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);
  const m=new T.Mesh(new T.PlaneGeometry(radius*2.95,radius*2.95),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(c),depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.y=-.002;m.renderOrder=-1;return m;
}
