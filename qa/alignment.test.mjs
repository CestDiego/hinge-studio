import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openingFromTilt} from '../src/alignment.js';
import {layout} from '../src/projection.js';
import {faceTurns,displacement} from '../src/camera-frame.js';
test('tilt is independent of in-plane orientation and rejects a flat base',()=>{
  for(const [beta,gamma] of [[76,0],[0,-76],[-76,0],[0,76]])assert.equal(Math.round(openingFromTilt({beta,gamma})),104);
  for(const beta of [null,undefined,1,178,NaN,19])assert.equal(openingFromTilt({beta,gamma:0}),null);
});
test('Duo seam follows the center of a fold gap or zoomed screen dimensions',()=>{
  const options={touch:true,screenWidth:669,mode:'auto'};
  const gap=[{top:412,bottom:867},{top:0,bottom:396}];
  assert.equal(layout(669,867,options,gap,951).seam,404);
  assert.equal(layout(892,1156,options,undefined,951).seam,522);
  assert.equal(layout(892,1156,options,undefined,951).fold,true);
  assert.equal(layout(669,867,{...options,offset:1},gap,951).seam,412.67);
  assert.equal(layout(951,585,options,null,951).fold,false);
});
test('face orientation accounts for non-square rasters and small head rolls',()=>{
  for(const q of [0,1,2,3])for(const roll of [-.32,0,.32]){
    const t=q*Math.PI/2+roll;
    const point=(x,y)=>({x:(320+x*Math.cos(t)-y*Math.sin(t))/640,y:(190+x*Math.sin(t)+y*Math.cos(t))/480});
    assert.equal(faceTurns({33:point(-40,0),263:point(40,0),10:point(0,-80),152:point(0,100)},640,480),q);
  }
});
test('off-axis camera scale variations do not produce false up/down motion',()=>{
  const start={x:410,y:160,span:60};
  const right=displacement({x:350,y:160,span:64},start);
  assert(right.x>.9 && Math.abs(right.y)<1e-6);
  const closer=displacement({...start,span:75},start);
  assert(closer.z>.1 && Math.abs(closer.y)<1e-6 && Math.abs(closer.x)<1e-6);
});
