import * as T from 'three';
import {collection} from './objects.js';
import {tea} from './tea.js';
import {travel} from './travel.js';
import {vinyl} from './vinyl.js';
const loader=new T.TextureLoader();
function set(name,kind,build,items){
  return {name,kind,entries:items.map(([id,short,title,hint])=>({
    id,short,name:title,hint,kind,art:'./art/'+id+'.webp',
    async make(custom){
      const map=await loader.loadAsync(custom||this.art);
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;
      if(custom){
        const ratio=map.image.width/map.image.height/(kind==='tea'?2.5:1);
        if(ratio>1){map.repeat.x=1/ratio;map.offset.x=(1-1/ratio)/2}
        else{map.repeat.y=ratio;map.offset.y=(1-ratio)/2}
      }
      return build(id,map);
    }
  }))};
}
export const collections=[
  set('Travel miniatures','travel',travel,[
    ['guilin','Guilin','Guilin','A river journey'],
    ['cusco','Cusco','Cusco','Andean terraces'],
    ['tokyo','Tokyo','Tokyo','After dark']
  ]),
  set('Record sleeves','vinyl',vinyl,[
    ['tide','Tide','Blue Tide','Cobalt'],
    ['flare','Flare','Solar Flare','Vermilion'],
    ['echo','Echo','Echo','Chartreuse']
  ]),
  set('Tea packaging','tea',tea,[
    ['matcha','Mori','Mori · Matcha','Green tea'],
    ['oolong','Lune','Lune · Oolong','Oolong tea'],
    ['hibiscus','Rosa','Rosa · Hibiscus','Hibiscus tea']
  ]),collection
];
