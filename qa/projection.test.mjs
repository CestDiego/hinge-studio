import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, PerspectiveCamera} from 'three';
import {layout,projectPanel,stage} from '../src/projection.js';
const defaults={mode:'auto',touch:true,offset:0,angle:105,elevation:34,zoom:100};
const dims=layout(669,867,defaults,null,951);
test('Duo portrait compensates for top browser controls',()=>{
  assert.equal(dims.fold,true);
  assert.equal(dims.seam,391.5);
  assert.equal(layout(669,902,defaults,null,951).seam,426.5);
  assert.equal(layout(669,867,defaults,[{top:0},{top:402}],951).seam,402);
  assert.equal(layout(669,867,defaults,null,951,'continuous').fold,false);
  assert.equal(layout(382,580,defaults,null,669).fold,false);
  assert.equal(layout(951,620,defaults,null,669).fold,false);
});
test('the same ray always lands on the same hinge pixel on both panels',()=>{
  const cam=new PerspectiveCamera();
  for(const angle of [85,90,105,115,145])for(const elevation of [18,34,56]){
    const fit=stage(dims,{...defaults,angle,elevation},{height:.97,radius:.356});
    for(const x of [-2,0,2])for(const y of [-1,0,1])for(const z of [-.25,0,.3]){
      const eye=fit.eye({x,y,z});
      for(const [i,p] of fit.panels.entries()){
        projectPanel(cam,eye,p.origin,p.up,1,p.height);
        for(const hinge of [-.5,-.35,0,.15,.5]){
          const screenPoint=new Vector3(hinge,0,0);
          for(const factor of [.7,1,1.3]){
            const hit=eye.clone().lerp(screenPoint,factor).project(cam);
            assert(Math.abs(hit.x-2*hinge)<1e-8);
            assert(Math.abs(hit.y-(i===0?-1:1))<1e-8);
          }
        }
      }
    }
  }
});
test('stationary floor points remain anchored as the viewer moves',()=>{
  const cam=new PerspectiveCamera(),fit=stage(dims,defaults,{height:.97,radius:.356});
  const p=fit.panels[1];
  for(const x of [-1,0,1]){
    projectPanel(cam,fit.eye({x,y:x/2,z:x/10}),p.origin,p.up,1,p.height);
    const uv=new Vector3(.18,0,.3).project(cam);
    assert(Math.abs(uv.x-.36)<1e-8);
    assert(Math.abs(uv.y-(1-.6/p.height))<1e-8);
  }
});
