import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// User-selected data never leaves this tab. Only permit self-contained GLBs.
export async function localModel(file){
  if(file.size>40*1024*1024)throw new Error('Choose a GLB under 40 MB.');
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>{
    if(!/^(blob:|data:)/.test(url))throw new Error('External resources are unsupported.');
    return url;
  });
  const {scene}=await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(),'');
  const geometry=new T.Box3().setFromObject(scene,true);
  const size=geometry.getSize(new T.Vector3()),c=geometry.getCenter(new T.Vector3());
  if(!Number.isFinite(size.length())||size.length()<1e-6)throw new Error('No geometry found in this file.');
  const group=new T.Group();
  scene.position.sub(new T.Vector3(c.x,geometry.min.y,c.z));
  scene.traverse(node=>{if(node.isLight)node.visible=false});
  group.add(scene);
  const longest=Math.max(size.x,size.y,size.z);
  group.scale.setScalar(1/longest);
  return {group,height:Math.max(.1,size.y/longest),radius:Math.max(.1,Math.hypot(size.x,size.z)/(2*longest)),yaw:-.42};
}
