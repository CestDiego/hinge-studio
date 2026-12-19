// A post is plain text. The link and .hinge file use the same versioned
// envelope. No executable markup, remote texture URLs or model URLs.
const invalid='This post is incomplete or unsupported. Ask for the .hinge file.';
const assert = value => { if(!value)throw new Error(invalid); };
const base64 = bytes => btoa(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function decode(s) {
  assert(/^[A-Za-z0-9_-]+$/.test(s));
  return atob(s.replaceAll('-','+').replaceAll('_','/'));
}
function label(text,n){
  assert(typeof text==='string'&&text.trim()&&[...text].length<=n&&!/[<>\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(text));
  return text.trim();
}

export function encodePost(template,title,author,image){
  const labels=JSON.stringify([label(title,60),label(author,40)]);
  const meta=base64(String.fromCharCode(...new TextEncoder().encode(labels)));
  assert(image.startsWith('data:image/jpeg;base64,'));
  return '#v1/'+template+'/'+meta+'/'+base64(atob(image.slice(23)));
}

// Validate SOF dimensions before the browser allocates a texture.
function jpegSize(s) {
  const word=i=>(s.charCodeAt(i)<<8)|s.charCodeAt(i+1);
  assert(word(0)===0xffd8&&word(s.length-2)===0xffd9);
  let p=2,frame=false;
  while(p+4<s.length) {
    assert(s.charCodeAt(p)===255);
    const marker=s.charCodeAt(p+1);
    p+=2;
    const length=word(p);
    assert(length>=2&&p+length<=s.length);
    if(marker===0xda){assert(frame);return}
    if(marker===0xc0||marker===0xc2){
      assert(!frame&&length>=11);
      for(const d of [word(p+3),word(p+5)])assert(d>0&&d<=2048);
      frame=true;
    }else assert([0xdb,0xc4,0xdd,0xe0,0xe1,0xe2,0xed,0xee,0xfe].includes(marker));
    p+=length;
  }
  throw new Error(invalid);
}
export function readPost(text,templates,limit=32000){
  try{
    assert(text.length<=limit&&text.startsWith('#v1/'));
    const parts=text.split('/');
    assert(parts.length===4&&templates.includes(parts[1])&&parts[2].length<900);
    const raw=Uint8Array.from(decode(parts[2]),c=>c.charCodeAt(0));
    const labels=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
    assert(Array.isArray(labels)&&labels.length===2);
    const jpeg=decode(parts[3]);
    assert(jpeg.length<=2*1024*1024);
    jpegSize(jpeg);
    return {template:parts[1],title:label(labels[0],60),author:label(labels[1],40),image:'data:image/jpeg;base64,'+btoa(jpeg)};
  }catch{throw new Error(invalid)}
}

// Re-encode only the visible crop. This removes original file metadata and
// excludes pixels outside the chosen template. Long links trade detail for size.
export function crop(image,wide,compact=false) {
  const ratio=wide?2.5:1;
  const w=Math.min(image.naturalWidth,image.naturalHeight*ratio),h=w/ratio;
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{alpha:false});
  const max=compact?15800:2700000;
  for(const [size,quality] of compact?[[360,.62],[288,.52],[208,.46],[160,.36],[112,.3]]:[[1600,.91],[1440,.8],[1024,.74]]){
    canvas.width=Math.max(1,Math.round(Math.min(w,size)));
    canvas.height=Math.max(1,Math.round(canvas.width/ratio));
    ctx.fillStyle='#16161b';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,(image.naturalWidth-w)/2,(image.naturalHeight-h)/2,w,h,0,0,canvas.width,canvas.height);
    const url=canvas.toDataURL('image/jpeg',quality);
    if(url.length<=max&&url.startsWith('data:image/jpeg;base64,'))return url;
  }
  throw new Error('Choose a smaller image.');
}
