import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, PerspectiveCamera} from 'three';
import {layout, projectPanel, stage} from '../src/projection.js';

// Moving the viewer parallel to the hinge cannot change the projected height
// of a fixed point. This isolates display math from camera orientation.
test('pure horizontal viewer motion produces zero vertical parallax in either panel', () => {
  const settings={mode:'fold',touch:true,offset:0,angle:105,elevation:34,zoom:100};
  const dims=layout(669,867,settings,null,951);
  const camera=new PerspectiveCamera();
  const right=new Vector3(1,0,0);
  for(const angle of [85,90,105,120,145]) {
    const fit=stage(dims,{...settings,angle},{height:.97,radius:.356});
    for(const panel of fit.panels){
      const {origin,up,height}=panel;
      const normal=new Vector3().crossVectors(right,up);
      const point=origin.clone().addScaledVector(right,.5)
        .addScaledVector(up,height*.5).addScaledVector(normal,.08);
      const project=x=>{
        projectPanel(camera,fit.eye({x,y:0,z:0}),origin,up,1,height);
        return point.clone().project(camera);
      };
      const center=project(0);
      for(const x of [-1,1]){
        const moved=project(x);
        assert(Math.abs(moved.y-center.y)<1e-8);
        assert((moved.x-center.x)*x<0);
      }
    }
  }
});
