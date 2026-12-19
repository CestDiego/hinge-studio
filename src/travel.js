// Miniature travel sets. Each stationary sculpture is batched by finish so
// hundreds of tiny windows, leaves or stones cost just a few draws per view.
import * as T from 'three';
import {place} from './objects.js';

const {PI, sin, cos} = Math, turn=PI*2;
const dyes = new Map();
function rgb(hex) {
  if (!dyes.has(hex)) dyes.set(hex, new T.Color(hex).toArray());
  return dyes.get(hex);
}
function seed(n) {
  return () => (n=n*16807%2147483647)/2147483647;
}
const unit = new T.IcosahedronGeometry(1,0).getAttribute('position');
class Sculpture {
  constructor(parent) {
    this.group=new T.Group(); parent.add(this.group);
    this.layers={};
  }
  tri(a,b,c,color,finish='paint'){
    const layer=this.layers[finish]??={p:[],c:[]};
    const tint=rgb(color);
    layer.p.push(...a,...b,...c); layer.c.push(...tint,...tint,...tint);
  }
  quad(a,b,c,d,color,finish){
    this.tri(a,b,c,color,finish); this.tri(a,c,d,color,finish);
  }
  join(r,s,color,finish) {
    for(let i=0;i<r.length;i++){
      const next=(i+1)%r.length;
      this.quad(r[i],s[i],s[next],r[next],color,finish);
    }
  }
  // Extrude a clockwise footprint in X/Z. All footprints here are convex.
  prism(points,y,h,color,finish,top=color){
    const a=points.map(([x,z])=>[x,y,z]),b=points.map(([x,z])=>[x,y+h,z]);
    this.join(a,b,color,finish);
    for(let i=2;i<a.length;i++){
      this.tri(a[0],a[i-1],a[i],color,finish);
      this.tri(b[0],b[i],b[i-1],top,finish);
    }
  }
  block(x,y,z,w,h,d,color,finish,rotation=0){
    const a=w/2,b=d/2,s=sin(rotation),c=cos(rotation);
    const shape=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([i,j])=>[x+i*c+j*s,z+j*c-i*s]);
    this.prism(shape,y-h/2,h,color,finish);
  }
  pool(x,y,z,a,b,color){
    const p=t=>[x+a*cos(t*turn),y,z+b*sin(t*turn)];
    for(let i=0;i<24;i++)this.tri([x,y,z],p((i+1)/24),p(i/24),color,'lit');
  }
  gem(x,y,z,a,b,c,color,finish){
    const point=i=>[x+a*unit.getX(i),y+b*unit.getY(i),z+c*unit.getZ(i)];
    for(let i=0;i<unit.count;i+=3)this.tri(point(i),point(i+1),point(i+2),color,finish);
  }
  rod(a,b,width,color,finish){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a));
    if(axis.lengthSq()<1e-12)return;
    axis.normalize();
    const normal=Math.abs(axis.y)>.95?new T.Vector3(0,0,1):new T.Vector3(0,1,0);
    const across=normal.clone().cross(axis).normalize().multiplyScalar(width*.5);
    const up=axis.clone().cross(across);
    const offsets=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>across.clone().multiplyScalar(x).addScaledVector(up,y));
    const ends=p=>offsets.map(off=>off.clone().add(new T.Vector3(...p)).toArray());
    const r=ends(a),s=ends(b);
    this.join(r,s,color,finish);
    this.quad(...r,color,finish);this.quad(...s,color,finish);
  }
  build(){
    for(const [finish,{p,c}] of Object.entries(this.layers)){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
      const options={side:T.DoubleSide,vertexColors:true};
      const mat=finish==='lit'?new T.MeshBasicMaterial({...options,toneMapped:false}):
        new T.MeshStandardMaterial({...options,metalness:finish==='metal'?.62:.045,roughness:finish==='metal'?.29:.68});
      geo.computeVertexNormals();
      place(this.group,geo,mat);
    }
    this.layers={};
    return this.group;
  }
}

const palettes={
  guilin:[0x123935,0xe6be74,0x224f43],
  cusco:[0x563342,0xe7b56c,0x717228],
  tokyo:[0x121e43,0xa4c7eb,0x101137],
};
function pedestal(s,id,map){
  const [body,trim,floor]=palettes[id];
  // Rounded front edge and flush back edge meet the print's brass reveal.
  function layer(y,h,offset,color,finish){
    const shape=[[-.496+offset,-.331+offset],[.496-offset,-.331+offset]];
    for(let side=0;side<2;side++)for(let i=0;i<=12;i++){
      const theta=(side+i/12)*PI/2;
      shape.push([(.278-offset)*(side?-1:1)+.218*cos(theta),.173-offset+.218*sin(theta)]);
    }
    s.prism(shape,y,h,color,finish);
  }
  layer(0,.017,.011,body,'metal');
  layer(.017,.005,.002,trim,'metal');
  layer(.022,.04,0,body,'metal');
  layer(.062,.005,0,trim,'metal');
  layer(.067,.008,.006,floor);
  const back=-.311;
  s.block(0,.562,back,.99,.99,.036,body,'metal');
  for(const x of [-1,1]){
    s.block(x*.485,.562,back+.019,.006,.979,.004,trim,'metal');
    s.block(0,.562+x*.485,back+.019,.976,.006,.004,trim,'metal');
    s.block(x*.49,.562,back,.006,.982,.038,trim,'metal');
  }
  // A slim compass inlay on the reverse keeps the set finished at 180°.
  for(let i=0;i<16;i++){
    const a=turn*i/16,b=turn*(i+1)/16;
    const point=(r,t)=>[r*cos(t),.562+r*sin(t),back-.019];
    const peak=point(i%4===0?.243:i%2===0?.155:.096,a);
    s.tri(peak,point(.048,a-.196),point(0,0),trim,'metal');
    s.tri(peak,point(.048,a+.196),point(0,0),floor,'metal');
    s.rod(point(.205,a),point(.205,b),.0023,trim,'metal');
  }
  map.anisotropy=4;
  const art=new T.MeshBasicMaterial({map,toneMapped:false});
  place(s.group,new T.PlaneGeometry(.966,.966),art,0,.562,back+.0185);
}
function cloud(parent,x,y,z,scale,color){
  const s=new Sculpture(parent);
  for(const [u,v,w,h] of [[0,.005,.131,.012],[-.05,.014,.038,.017],[-.006,.02,.04,.031],[.038,.012,.036,.019]])
    s.gem(u,v,0,w,h,h*.87,color);
  const g=s.build();g.position.set(x,y,z);g.scale.setScalar(scale);
  return t=>{g.position.x=x+.043*sin(t*.26+y*9);g.position.y=y+.005*cos(t*.41+x*7)};
}

function guilin(group,s){
  const random=seed(39);
  const jade=[0x214e43,0x426448,0x497349,0x80a95f,0x376650];
  const stone=[0x276055,0x1a524e,0x428779,0x538272,0x587968,0x234b48];
  const choose=arr=>arr[Math.floor(random()*arr.length)];
  // Craggy karst silhouettes are lofted from irregular contour rings.
  function karst(x,z,r,h,lean){
    const count=12, ridges=Array.from({length:count},()=>.78+.32*random());
    let previous;
    for(const [fraction,width] of [[0,1.12],[.22,.94],[.47,.78],[.68,.79],[.87,.6],[.98,.36],[1,.05]]){
      const ring=ridges.map((ridge,i)=>{
        const a=turn*i/count;
        const size=r*width*ridge*(.83+.3*random());
        return [x+size*cos(a)+lean*fraction, .074+h*fraction*(.966+.056*random()),z+.78*size*sin(a)];
      });
      if(previous) for(let i=0;i<count;i++){
        const j=(i+1)%count,colors=fraction>.87?jade:stone;
        s.tri(previous[i],ring[i],ring[j],choose(colors));
        s.tri(previous[i],ring[j],previous[j],choose(colors));
      }
      previous=ring;
    }
    s.gem(x+lean,.075+h,z,r*.29,r*.14,r*.24,choose(jade));
    for(let i=0;i<16;i++){
      const a=turn*random(),f=.6+random()*.34;
      const size=r*(1.26-f)*1.05,bush=r*(.09+.13*random());
      s.gem(x+lean*f+size*cos(a),.078+h*f,z+.8*size*sin(a),bush,bush*1.2,bush,choose(jade));
    }
    for(let i=0;i<11;i++){
      const a=PI*random(),size=r*(.16+.19*random());
      s.gem(x+r*.94*cos(a),.082,z+r*.8*sin(a),size,size*.81,size*.92,choose(stone));
    }
  }
  karst(-.326,-.132,.126,.417,.019);
  karst(-.216,-.171,.095,.281,.026);
  karst(.364,-.163,.091,.313,-.018);
  karst(.309,-.055,.118,.22,-.04);
  karst(-.385,.079,.073,.174,.024);
  karst(.36,.136,.071,.105,-.024);
  // Waterline shadows and a trail of reflected sunlight.
  for(const [x,z,w,d] of [[-.31,-.125,.18,.15],[.329,-.075,.148,.14],[-.384,.083,.095,.079],[.36,.134,.098,.073]]){
    s.pool(x,.0756,z,w,d,0x2d5145);
  }
  // Golden ripples lighten towards the track of the tiny boat.
  for(let i=0;i<225;i++){
    const x=(random()-.5)*.88,z=-.266+random()*.614;
    if(z>.281 && Math.abs(x)>.35)continue;
    const mid=Math.abs(x+.104)<.042+random()*.081;
    const tone=choose(mid?[0xe9c46c,0xe8df9b,0x7dc4a0]:[0x23483d,0x538759,0x8db579,0x36745f]);
    s.gem(x,.076,z,.007+random()*.049,.0015,.001+random()*.005,tone,'lit');
  }
  // A flared bamboo hull with battened orange sails, seen broadside.
  const boat=new Sculpture(group);
  const wood=0x5a3020,reed=0xf1bb71;
  for(let i=-3;i<=3;i++)boat.rod([-.13,.008,i*.012],[.13,.008,i*.012],.011,i%2===0?reed:0x996032);
  for(const end of [-1,1]){
    boat.rod([end*.128,.008,0],[end*.155,.031,0],.027,wood);
    boat.block(0,.021,end*.039,.264,.013,.009,wood);
  }
  boat.block(-.072,.047,0,.061,.048,.065,0x99462b);
  boat.block(-.072,.074,0,.083,.008,.079,wood);
  for(const x of [-.091,-.073,-.055])boat.block(x,.05,.033,.013,.018,.003,0xffdda1,'lit');
  const pole=[.023,.023,0];
  boat.rod(pole,[.023,.288,0],.009,wood);
  const ribs=[
    [[-.046,.089,.011],[.121,.064,.008]],
    [[-.053,.122,.012],[.131,.113,.012]],
    [[-.049,.157,.011],[.128,.159,.013]],
    [[-.037,.191,.012],[.11,.202,.013]],
    [[-.015,.225,.011],[.076,.239,.01]],
    [[.022,.259,.011],[.034,.267,.01]]
  ];
  ribs.forEach(([a,b],i)=>{
    if(i)boat.quad(ribs[i-1][0],ribs[i-1][1],b,a,[0,0xb43419,0xe2521d,0xf46d20,0xff8732,0xffb342][i]);
    boat.rod(a,b,.0045,0x79331a);
  });
  boat.tri([.023,.285,0],[-.036,.275,0],[.023,.262,0],0xffc05c);
  const craft=boat.build();
  const wake=new Sculpture(group);
  wake.pool(0,0,0,.158,.06,0x24483b);
  for(const side of [-1,1])for(let i=0;i<5;i++)
    wake.gem(-.114+.049*i,.002,side*(.057+.007*sin(i)),.029,.001,.004,i%2?0x819b62:0xb6be80,'lit');
  const ripples=wake.build();
  const mist=cloud(group,-.249,.24,.016,.82,0xc5d9c5);
  const drift=cloud(group,.282,.177,.092,.72,0xb8d4c9);
  return t=>{
    mist(t);drift(t);
    craft.position.set(.136*sin(t*.36),.078+.003*sin(t*2.2),.152+.048*cos(t*.36));
    craft.rotation.set(.018*cos(t*2),-.17+.235*sin(t*.36),.021*sin(t*1.73));
    ripples.position.set(craft.position.x,.077,craft.position.z);
    ripples.rotation.y=craft.rotation.y;
  };
}

function cusco(group,s){
  const random=seed(335);
  const rocks=[0x522b30,0x6e4036,0x8f5429,0x9f5e31,0x633539,0x79452c,0xa76c44];
  const stone=()=>rocks[Math.floor(random()*rocks.length)];
  // Inset curved terraces, each with two staggered courses of masonry.
  function terrace(x,z,y,a,b,h,green){
    function rim(t,r=1){
      const angle=t*turn;
      return [x+a*r*cos(angle),z+b*r*sin(angle)];
    }
    const outline=Array.from({length:40},(_,i)=>rim(i/40,.974));
    s.prism(outline,y,h,0x442528);
    const shadow=Array.from({length:40},(_,i)=>rim(i/40,1.055));
    s.prism(shadow,y+.004,.001,0x563722);
    for(let row=0;row<2;row++){
      const count=Math.max(10,Math.floor((a+b)*63));
      for(let j=0;j<count;j++){
        const t=(j+row*.48)/count,u=t+.962/count;
        const start=y+row*h*.5;
        s.prism([rim(t),rim(u),rim(u,.935),rim(t,.935)],start,h*.46,stone());
      }
    }
    s.prism(outline,y+h-.004,.008,0x65823d,'paint',green);
    for(let j=0;j<13;j++){
      const [xx,zz]=rim(.028+.442*random(),.89);
      const d=.009+.014*random();
      s.gem(xx,y+h+.006,zz,d,d*.45,d*.65,j%2?0x9a7117:0xcb8c1b);
    }
  }
  const greens=[0x806426,0xa77e1b,0x8b7621,0xb18529,0xcc8d29];
  for(let j=0;j<5;j++){
    terrace(-.126,-.034-j*.018,.075+j*.056,.348-j*.044,.216-j*.028,.056,greens[j]);
  }
  for(let j=0;j<3;j++)terrace(.307,-.081-j*.028,.075+j*.059,.17-j*.033,.192-.031*j,.059,greens[3-j]);
  // Stone stair following the near slope.
  for(let i=0;i<16;i++){
    const z=.205-i*.015,top=.087+(i+1)*.017;
    s.block(-.193,top-.032,z,.065,.063,.019,stone());
    for(const x of [-.233,-.154])s.block(x,top-.023,z,.013,.07,.017,stone());
  }
  function ruin(x,y,z,k,thatch){
    // Door jambs, projecting lintels and alternating granite courses.
    const part=(a,b,c,w,h,d,paint=stone())=>s.block(x+a*k,y+b*k,z+c*k,w*k,h*k,d*k,paint);
    for(let row=0;row<4;row++){
      const top=.015+row*.03;
      for(const side of [-1,1]){
        part(side*.066,top,0,.02,.029,.102);
        part(side*.042,top,.05,.044,.029,.018);
      }
      part(0,top,-.05,.143,.029,.018);
    }
    part(0,.116,.05,.096,.022,.022);
    part(0,.056,.032,.043,.094,.008,0x392827);
    for(const zdir of [-1,1]){
      const point=(a,b,c)=>[x+a*k,y+b*k,z+c*k];
      s.tri(point(-.075,.12,.05*zdir),point(.075,.12,.05*zdir),point(0,.199,.05*zdir),stone());
      if(thatch){
        const height=.208;
        for(let i=0;i<12;i++){
          const zz=(i-5.5)*.013;
          s.rod(point(0,height,zz),point(zdir*.097,.108,zz),.014*k,i%3?0x935023:0xb36620);
        }
      }
    }
  }
  ruin(-.154,.359,-.105,.92,true);
  ruin(-.051,.359,-.103,.55,false);
  ruin(.306,.256,-.136,.74,true);
  for(const [x,z,scale] of [[-.357,.172,1],[.404,.141,1.1],[.339,.207,.69],[-.299,.23,.61],[-.422,.096,.7]]){
    s.rod([x,.075,z],[x,.156*scale+.02,z],.013,0x5a452a);
    s.gem(x,.075+.079*scale,z,.041*scale,.083*scale,.037*scale,0x345b38);
    s.gem(x-.014,.075+.051*scale,z,.036*scale,.046*scale,.031*scale,0x739443);
  }
  for(let i=0;i<86;i++){
    const x=random()*.802-.401,z=random()*.117+.221;
    if(Math.abs(x)>.33&&z>.294)continue;
    const h=random()*.013+.006;
    s.gem(x,.079,z,.015,h,.008,i%7===0?0xffcc50:i%5===0?0xe87e2c:0x877a21);
  }

  s.pool(.12,.076,.266,.099,.052,0x79602e);
  // Small llama with an ochre and cochineal woven mantle.
  const animal=new Sculpture(group),wool=0xffefce,brown=0x49332a;
  const neck=new Sculpture(animal.group);
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=.042*end,z=.021*side;
    animal.rod([x,.095,z],[x+.005*end,.008,z],.016,wool);
    animal.block(x+.008*end,.007,z,.022,.013,.017,brown);
  }
  animal.gem(0,.104,0,.089,.052,.049,wool);
  animal.gem(-.078,.136,0,.021,.027,.022,wool);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++)
      animal.block(0,.078+i*.011,.045*side,.088,.012,.009,[0xc52b25,0xffbf2c,0xad263e,0x218989,0xffc641,0x9e203c][i]);
    for(const x of [-.036,-.013,.013,.036])animal.gem(x,.067,.045*side,.008,.011,.008,0xff8420);
  }
  animal.block(0,.142,0,.088,.018,.089,0xc53b2d);
  animal.block(0,.154,0,.024,.009,.085,0xf4ca55);
  neck.rod([0,0,0],[.014,.098,0],.036,wool);
  neck.gem(.017,.106,0,.039,.038,.034,wool);
  neck.gem(.047,.098,0,.035,.019,.025,0xdfb98d);
  neck.gem(.077,.098,0,.009,.009,.018,brown);
  for(const side of [-1,1]){
    neck.gem(.038,.113,.025*side,.007,.007,.007,0x1d1615);
    neck.rod([.003,.122,.018*side],[.001,.165,.028*side],.013,wool);
    neck.gem(.005,.133,.036*side,.01,.012,.01,side===1?0xef4921:0xffd557);
  }
  const head=neck.build();head.position.set(.052,.111,0);
  const llama=animal.build();llama.position.set(.121,.076,.258);llama.rotation.y=-.41;
  const breeze=cloud(group,-.313,.444,-.096,.78,0xffecd6);
  const mist=cloud(group,.205,.491,-.028,1.02,0xffdccc);
  return t=>{
    breeze(t);mist(t);
    head.rotation.y=-.48+.27*sin(t*1.17);
    head.rotation.z=-.12+.12*cos(t*1.31)-.52*Math.pow(.5+.5*sin(t*.85),8);
  };
}

function tokyo(group,s){
  const random=seed(92);
  const light=[0xffc58a,0xffddab,0x64e4ff,0x77b5fd,0xff6eaa,0x9c93ff];
  const blue=[0x15244e,0x292454,0x173351,0x372754,0x214260];
  const lamp=0xffc765;
  // The miniature city rests on a street grid and a dark inset harbor.
  for(const offset of [-.08,.112]){
    s.block(0,.076,offset,.671,.002,.013,0x342256,'lit');
    for(let i=0;i<19;i++)s.block(-.311+i*.035,.077,offset,.019,.001,.002,0xff9e6c,'lit');
  }
  for(const x of [-.246,.089,.243])s.block(x,.076,0,.012,.002,.4,0x352358,'lit');
  for(let i=0;i<64;i++){
    const x=random()*.725-.362,z=.241+random()*.136;
    if(Math.abs(x)>.28&&z>.336)continue;
    s.gem(x,.076,z,.008+random()*.021,.002,.0017,light[i%6],'lit');
  }
  // Each building carries its own window rhythm, rooftop plant and signage.
  function city(x,z,w,d,h,i){
    const color=blue[i%blue.length];
    s.block(x,.075+h/2,z,w,h,d,color);
    s.block(x,.075+h,z,w+.005,.007,d+.005,0x475281,'metal');
    s.block(x-w*.13,.084+h,z,w*.45,.015,d*.47,0x273357);
    if(i%3===1){
      s.rod([x,h+.08,z],[x,h+.144,z],.0025,0x5474a3);
      s.gem(x,h+.144,z,.005,.005,.005,0xff344a,'lit');
    }
    const glow=light[(i*5)%light.length],rows=Math.max(1,Math.floor(h/.021));
    for(let j=0;j<rows;j++){
      const y=.089+j*.021;
      for(const side of [-1,1]){
        for(let k=0;k<4;k++)if(random()<.68)
          s.block(x+w*(k-1.5)*.213,y,z+side*(d/2+.001),w*.138,.008,.002,random()<.7?glow:lamp,'lit');
        for(let k=0;k<3;k++)if(random()<.6)
          s.block(x+side*(w/2+.001),y,z+d*(k-1)*.28,.002,.008,d*.166,glow,'lit');
      }
    }
    if(i%2===0)s.block(x+w*.39,.075+h*.72,z+d*.5+.003,.008,h*.45,.004,light[(i+2)%light.length],'lit');
  }
  const blocks=[
    [-.31,-.052,.081,.06,.278],[-.208,-.124,.091,.08,.174],[-.026,-.18,.11,.062,.138],
    [.104,-.154,.116,.096,.21],[.234,-.111,.089,.083,.297],[.318,-.028,.073,.079,.2],
    [.186,-.014,.101,.101,.164],[.294,.064,.099,.114,.098],[.155,.12,.079,.092,.137],
    [-.272,.048,.077,.117,.114],[-.35,.074,.052,.089,.215],[-.244,.172,.078,.072,.088],
    [.018,.197,.112,.068,.063],[.224,.176,.078,.074,.078]
  ];
  blocks.forEach((args,i)=>city(...args,i));
  // Four tapered trussed legs and two glazed observatories.
  const ox=-.065,oz=.027,orange=0xff5922,hot=0xff8d3d,ivory=0xffe7cd;
  const levels=[[.075,.127],[.147,.089],[.208,.065],[.277,.048],[.323,.044],[.374,.037],[.427,.032],[.481,.027],[.534,.021],[.595,.018],[.665,.014]];
  function corner(i,n){
    const [y,r]=levels[i];
    return [ox+r*[-1,1,1,-1][n%4],y,oz+r*[-1,-1,1,1][n%4]];
  }
  for(let i=0;i<levels.length-1;i++){
    const paint=i===4||i===7?ivory:orange;
    for(let n=0;n<4;n++){
      const a=corner(i,n),b=corner(i,n+1),c=corner(i+1,n),d=corner(i+1,n+1);
      s.rod(a,c,i<3?.014:.0075,paint,'lit');
      s.rod(a,b,.005,hot,'lit');
      if(i>0){s.rod(a,d,.004,paint,'lit');s.rod(b,c,.004,paint,'lit')}
    }
  }
  for(let n=0;n<4;n++){
    const foot=corner(0,n);
    s.block(foot[0],.086,foot[2],.042,.022,.042,0x461f37);
    s.block(foot[0],.099,foot[2],.037,.005,.037,hot,'lit');
    const span=t=>{
      const left=corner(0,n),right=corner(0,n+1);
      const a=.127-.038*sin(t*PI);
      return [ox+(left[0]*(1-t)+right[0]*t-ox)*a/.127,.084+.062*sin(t*PI),oz+(left[2]*(1-t)+right[2]*t-oz)*a/.127];
    };
    for(let i=0;i<10;i++)s.rod(span(i/10),span((i+1)/10),.006,hot,'lit');
  }
  for(const [y,w] of [[.332,.147],[.595,.079]]){
    s.block(ox,y,oz,w,.035,w,0x382838,'metal');
    for(const h of [-.018,.018])s.block(ox,y+h,oz,w+.005,.008,w+.005,h>0?hot:orange,'lit');
    for(const side of [-1,1])for(let i=-4;i<=4;i++){
      s.block(ox+w*.103*i,y,oz+w*.502*side,w*.077,.019,.004,ivory,'lit');
      s.block(ox+w*.502*side,y,oz+w*.103*i,.004,.019,w*.077,ivory,'lit');
    }
  }
  for(let i=0;i<9;i++){
    const w=.022-.0019*i;
    s.block(ox,.673+i*.018,oz,w,.018,w,i%2?ivory:orange,'lit');
  }
  const lampTop=new Sculpture(group);
  lampTop.gem(0,0,0,.011,.011,.011,0xff343d,'lit');
  const beacon=lampTop.build();beacon.position.set(ox,.83,oz);
  // Elliptical viaduct. Arc lengths determine car spacing and train speed.
  const route=(a,offset=0,y=.173)=>[(.434+offset)*sin(a),y,.042+(.302+offset)*cos(a)];
  const arc=[0],steps=100;
  for(let i=0;i<steps;i++){
    const a=turn*i/steps,b=turn*(i+1)/steps;
    const [x,y,z]=route(a),end=route(b);
    arc.push(arc[i]+Math.hypot(x-end[0],z-end[2]));
    if(i%5===0)s.block(x,.122,z,.024,.096,.024,0x536587,'metal');
    s.quad(route(a,-.029),route(b,-.029),route(b,.029),route(a,.029),0x314262);
    for(const side of [-1,1]){
      s.rod(route(a,.022*side),route(b,.022*side),.016,0x526382,'metal');
      s.rod(route(a,.026*side,.18),route(b,.026*side,.18),.003,0x4cceff,'lit');
    }
  }
  const loop=arc.at(-1);
  function phase(distance){
    const d=(distance+loop)%loop;
    let i=1;
    while(i<steps && arc[i]<d)i++;
    return turn*(i-1+(d-arc[i-1])/(arc[i]-arc[i-1]))/steps;
  }
  const cars=[];
  for(let i=0;i<4;i++){
    const car=new Sculpture(group);
    car.block(0,0,0,.104,.043,.044,0xdfe9ff,'metal');
    car.block(0,.023,0,.097,.005,.04,0xdbe4ec);
    car.block(0,-.012,0,.105,.007,.046,0xff406c,'lit');
    for(const side of [-1,1])for(let j=-2;j<=2;j++){
      car.block(j*.019,.006,.022*side,.015,.016,.002,0x25386e);
      car.block(j*.019,.006,.023*side,.012,.011,.002,i%2?0xffdd9c:0xffeec0,'lit');
    }
    if(i===0){
      car.block(.052,.005,0,.003,.02,.038,0x123869);
      for(const side of [-1,1])car.gem(.054,-.009,.013*side,.005,.005,.005,0xffefa3,'lit');
    }
    cars.push(car.build());
  }
  return t=>{
    const d=t*.188+.16;
    cars.forEach((car,i)=>{
      const a=phase(d-i*.113);
      car.position.set(...route(a,0,.205));
      car.rotation.y=Math.atan2(.302*sin(a),.434*cos(a));
    });
    beacon.scale.setScalar(.5+.65*Math.pow(.5+.5*cos(t*4),6));
  };
}

export async function travel(id,map) {
  const group=new T.Group(),scene=new Sculpture(group);
  pedestal(scene,id,map);
  const move={guilin,cusco,tokyo}[id](group,scene);
  scene.build();
  let t=0,paused=false;
  move(0);
  return {
    group,height:1.06,radius:.596,yaw:-.13,
    hint:'Tap to pause<br>Drag to rotate',
    animate(dt){if(paused)return false; t+=dt;move(t);return true},
    tap(){paused=!paused;this.hint=paused?'Tap to play<br>Drag to rotate':'Tap to pause<br>Drag to rotate'}
  };
}
