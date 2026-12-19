import {localModel} from './localModel.js';
import {encodePost,readPost,crop} from './post.js';

const $=selector=>document.querySelector(selector);
const library=$('#library'),editor=$('#artwork'),sharing=$('#sharing');
const repo='https://github.com/CestDiego/hinge-studio';
const fileHint=$('#fileStatus').textContent;
const status=text=>$('#fileStatus').textContent=text;
const feedback=text=>$('#feedback').textContent=text;

function save(file){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);a.download=file.name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}

export function initLibrary(collections,getItem,select){
  const entries=collections.flatMap(c=>c.entries);
  const preset=id=>entries.find(item=>item.id===id);
  const templates=entries.filter(item=>item.art).map(item=>item.id);
  const initial=preset('tokyo');
  let draft,source,editing,uploadId=0;
  function addCollection(c){
    const label=document.createElement('div');label.className='group-title';label.textContent=c.name;
    $('#libraryContent').append(label);
    for(const item of c.entries){
      const b=document.createElement('button');b.className='library-item';
      b.dataset.scene=item.id;b.title=item.hint;
      const image=new Image();image.loading='lazy';image.alt='';
      image.src=item.template?item.art:'./thumbs/'+item.id+'.jpg';
      const name=document.createElement('span');name.textContent=item.short;
      b.append(image,name);
      if(item.author){
        const credit=document.createElement('small');credit.textContent=item.author;b.append(credit);
      }
      b.onclick=()=>{library.close();select(item)};
      $('#libraryContent').append(b);
      if(templates.includes(item.id)){
        $('#template').add(new Option(c.name+' · '+item.name,item.id));
      }
    }
  }
  collections.forEach(addCollection);
  const gallery=fetch('./gallery.json').then(response=>response.json()).then(posts=>{
    const items=[];
    for(const post of posts){
      if(!templates.includes(post.template)||!/^post-[a-z0-9-]+$/.test(post.id))continue;
      const art='./posts/'+post.id.slice(5)+'/artwork.jpg';
      const base=preset(post.template);
      items.push({...base,id:post.id,name:post.title,short:post.title,author:post.author,art,
        template:post.template,hint:post.title,make:()=>base.make(art)});
    }
    if(items.length){
      const community={name:'Community',entries:items};
      collections.push(community);entries.push(...items);addCollection(community);
    }
  }).catch(()=>{status('Community posts are unavailable. Try again later.')});

  function openGallery(){
    for(const b of library.querySelectorAll('[data-scene]'))b.setAttribute('aria-current',String(getItem()?.id===b.dataset.scene));
    $('#resume').hidden=!draft||draft===getItem()||!!draft.file;
    $('#resume').onclick=()=>{library.close();select(draft)};
    if(!library.open)library.showModal();
    library.scrollTop=0;
  }
  $('#back').onclick=()=>{status(fileHint);openGallery()};
  $('#openFile').onclick=()=>$('#modelInput').click();

  async function postItem(data,hash='#'){
    const base=preset(data.template),img=new Image();
    img.src=data.image;await img.decode();
    const compact=encodePost(data.template,data.title,data.author,crop(img,base.kind==='tea',true));
    return {id:'draft',name:data.title,author:data.author,short:data.title,template:data.template,
      art:data.image,post:data,kind:base.kind,link:hash==='#'?compact:hash,hash,make:()=>base.make(data.image)};
  }
  $('#modelInput').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    status('Opening file…');
    try{
      let item;
      if(/\.hinge$/i.test(file.name)){
        if(file.size>2800000)throw new Error('This post is too large.');
        item=await postItem(readPost(await file.text(),templates,2800000));
      }else{
        if(!/\.glb$/i.test(file.name))throw new Error('Choose a .hinge post or a GLB model.');
        const model=await localModel(file);
        item={name:file.name.replace(/\.glb$/i,''),id:'local',hash:'#',short:'My model',file,make:async()=>model};
      }
      if(library.open){library.close();if(await select(item))draft=item}
    }catch{status('Couldn’t open this file. Choose a saved .hinge post or a self-contained, uncompressed GLB up to 40 MB.')}
  };

  function updateTemplate(){
    const base=preset($('#template').value);
    $('#ratio').textContent=base.kind==='tea'?'Wide wrap · Center crop, 5 × 2.':'Square artwork · Cropped to the center.';
    if(!source)$('#artPreview').src='./thumbs/'+base.id+'.jpg';
  }
  $('#template').onchange=updateTemplate;
  function compose(item){
    library.close();sharing.close();editing=item?.post;
    source=editing?.image;
    $('#postTitle').textContent=editing?'Edit post':'New post';
    $('#template').value=item?.template||(item?.art?item.id:'tide');
    $('#name').value=editing?.title||'';
    $('#author').value=editing?.author||'';
    $('#preview').disabled=!editing;
    $('#imageStatus').textContent='Preview stays in this tab until you share it.';
    if(source)$('#artPreview').src=source;
    updateTemplate();editor.showModal();editor.scrollTop=0;
  }
  $('#edit').onclick=()=>compose(getItem());
  $('#create').onclick=$('#remix').onclick=()=>compose();
  $('#replace').onclick=()=>$('#photo').click();
  editor.addEventListener('close',()=>{uploadId++;if(source?.startsWith('blob:'))URL.revokeObjectURL(source);source=null});
  $('#photo').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    const id=++uploadId, url=URL.createObjectURL(file),image=new Image();
    $('#preview').disabled=true;
    try{
      if(file.size>24*1024*1024||!/^image\/(png|jpe?g|webp|avif|heic|heif)$/i.test(file.type))throw new Error();
      image.src=url;await image.decode();
      if(!editor.open||id!==uploadId)return;
      if(source?.startsWith('blob:'))URL.revokeObjectURL(source);
      source=url;$('#artPreview').src=url;
      $('#imageStatus').textContent='Preview stays in this tab until you share it.';
    }catch{$('#imageStatus').textContent='Try a JPEG or PNG up to 24 MB.'}
    finally{
      if(source!==url)URL.revokeObjectURL(url);
      if(id===uploadId)$('#preview').disabled=!source;
    }
  };
  $('#preview').onclick=async()=>{
    const button=$('#preview'),template=$('#template').value;
    button.disabled=true;
    try{
      const img=$('#artPreview');await img.decode();
      const image=editing?.image===source&&template===editing.template?source:crop(img,preset(template).kind==='tea');
      const title=$('#name').value.trim()||'Untitled',author=$('#author').value.trim()||'Anonymous';
      const item=await postItem({title,author,template,image});
      if(editor.open){editor.close();if(await select(item))draft=item}
    }catch{$('#imageStatus').textContent='Try a smaller image and plain text for your title and credit.'}
    finally{button.disabled=false}
  };

  $('#share').onclick=()=>{
    const item=getItem();if(!item)return;
    const {post,file}=item;
    const link=new URL(item.link||'#'+item.id,location.href);
    link.search='';
    const payload=file?{files:[file],title:item.name}:{title:item.name,url:link.href};
    $('#shareName').textContent=item.name;
    $('#shareCredit').textContent=item.author||(file?'Local GLB':'Hinge Studio');
    $('#shareArt').hidden=!!file;
    if(!file)$('#shareArt').src=item.art||'./thumbs/'+item.id+'.jpg';
    $('#shareHelp').textContent=file?'Share the original model file. The recipient can open it from Gallery → Open file.':
      post?'Anyone with this link can see a compressed copy, including the credit. Some apps cut long links short. Save a .hinge file for a sharper copy.':'Anyone with the link can open this interactive post.';
    $('#submit').hidden=!post;$('#remix').hidden=!!post;
    $('#copy').hidden=!!file;$('#selectLink').hidden=true;
    $('#savePost').hidden=!post&&!file;
    $('#savePost').textContent=file?'Save model ↓':'Save .hinge file ↓';
    $('#savePost').onclick=()=>save(file||new File([encodePost(post.template,post.title,post.author,post.image)],'post.hinge',{type:'application/octet-stream'}));
    $('#send').hidden=!navigator.share||(navigator.canShare&&!navigator.canShare(payload))||(file&&!navigator.canShare);
    $('#send').onclick=async()=>{
      try{await navigator.share(payload)}
      catch(e){if(e.name!=='AbortError')feedback('Couldn’t share here. Try another option.')}
    };
    $('#copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(link.href);feedback('Link copied.')}
      catch{
        const input=$('#selectLink');input.value=link.href;input.hidden=false;input.focus();input.select();feedback('Select and copy the link above.');
      }
    };
    if(post){
      $('#download').onclick=()=>{
        const bytes=Uint8Array.from(atob(post.image.slice(23)),c=>c.charCodeAt(0));
        save(new File([bytes],'artwork.jpg',{type:'image/jpeg'}));
      };
      $('#contribute').href=repo+'/issues/new?'+new URLSearchParams({template:'submit.yml',title:'Gallery · '+post.title,post_title:post.title,artist:post.author,scene:post.template});
    }
    feedback('');sharing.showModal();sharing.scrollTop=0;
  };

  async function fromHash(){
    const hash=location.hash;
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    if(hash.startsWith('#post-'))await gallery;
    if(location.hash!==hash)return;
    try{
      if(hash.startsWith('#v1/')){
        const item=await postItem(readPost(hash,templates),hash);
        if(location.hash!==hash)return;
        if(!await select(item))throw new Error();
        draft=item;return;
      }
      if(hash==='#library'||hash==='#gallery'){
        if(!getItem())await select(initial);
        else history.replaceState(null,'',getItem().hash??'#'+getItem().id);
        openGallery();return;
      }
      const item=hash?preset(hash.slice(1)):initial;
      if(!item)throw new Error();
      if(item!==getItem())await select(item);
    }catch{
      await select(initial);status('Couldn’t open that post. Check the link or ask for a .hinge file.');openGallery();
    }
  }
  window.addEventListener('hashchange',fromHash);
  return fromHash;
}
