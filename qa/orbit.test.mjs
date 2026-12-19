import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,BoxGeometry,PerspectiveCamera,Vector3,Raycaster} from 'three';
import {stage,projectView,viewpoint} from '../src/projection.js';

for(const fold of [true,false]){
  const fit=stage({fold,w:669,h:867,seam:391.5},{angle:104,elevation:42},{height:1,radius:.4});
  const camera=new PerspectiveCamera();
  const look=(x,y=0,mode='orbit')=>{
    const rig=viewpoint(fit,{x,y,z:0},mode,fit.scale);
    projectView(camera,rig,fit.panels[0]);return camera.position.clone();
  };
  test((fold?'Fold':'Flat')+' reveals hidden geometry and then the reverse side',()=>{
    const middle=new Vector3(0,.45*fit.scale,fit.z);
    const box=new Mesh(new BoxGeometry(.22,.28,.14));
    box.position.copy(middle);box.updateMatrixWorld();
    const behind=middle.clone().lerp(look(0),-.08);
    const visible=x=>{
      const eye=look(x);
      const ray=new Raycaster(eye,behind.clone().sub(eye).normalize(),0,eye.distanceTo(behind));
      return ray.intersectObject(box).length===0;
    };
    assert(!visible(0));assert(visible(1));assert(visible(-1));
    assert(look(1).x>0 && look(-1).x<0);
    assert(look(2).z<fit.z && look(-2).z<fit.z);
    assert(look(0,1).y>look(0).y);
    assert(look(0).distanceTo(look(0,0,'window'))<1e-9);
    assert(look(2,0,'window').z>fit.z);
  });
  if(fold)test('Orbit keeps both panes on the same ray, including rear views',()=>{
    for(const x of [-2.5,-1,0,1,2.5])for(const y of [-1,0,1]){
      const rig=viewpoint(fit,{x,y,z:.11},'orbit',fit.scale);
      for(const u of [-1,0,.73,1]){
        const points=fit.panels.map(p=>{
          projectView(camera,rig,p);
          return new Vector3(u,p.top?-1:1,0).unproject(camera).sub(camera.position).normalize();
        });
        assert(points[0].distanceTo(points[1])<1e-10);
      }
    }
  });
}
