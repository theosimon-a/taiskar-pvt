/* Enquadramento técnico da oficina. Lê as mesmas malhas/material do jogo, sem tocar no renderizador ou no mapa. */
(function(root){
 'use strict';
 const valid=v=>Number.isFinite(v);
 const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(valid);
 const subtype=k=>typeof k==='string'&&/^pvt_[a-z0-9_]+$/.test(k);
 const v3=o=>[o.x,o.y,o.z], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const unit=v=>{const n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):null;};
 const validPose=p=>p&&[p.x,p.y,p.z,p.yaw].every(valid);
 const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
 const ident=[1,1,1], cGrey=[.078,.112,.112,.0];
 const svgNS='http://www.w3.org/2000/svg';
 const sr=(t,s='',c='')=>{const e=document.createElement(t);if(s)e.textContent=s;if(c)e.className=c;return e;};
 const safeImage=s=>{
  if(typeof s!=='string')return '';
  if(/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]{15,}$/i.test(s))return s;
  try{const p=new URL(s,root.location.href);return p.origin===root.location.origin&&
     /^\/(?:art|characters)\/[a-z0-9_.\-/]+\.(?:png|jpe?g|webp)$/i.test(p.pathname)?p.href:'';}
  catch{return '';}
 };
 const specFor=k=>root.PVT_ASSET_LIBRARY?.get(k)||root.PVT_SPEAKER_CATALOG?.get(k)||null;
 const assetThumb=e=>safeImage(e?.preview)||safeImage(e?.key?'/art/pvt-speakers/previews/'+e.key+'.webp':'');
 function transform(p,pose,s=1){
  const [x,y,z]=p,c=Math.cos(pose.yaw),a=Math.sin(pose.yaw);
  return [pose.x+(x*c+z*a)*s,pose.y+y*s,pose.z+(z*c-x*a)*s];
 }
 function points(bounds,pose,scale){
  if(!bounds?.every(finite3)||!validPose(pose))return [];
  return [0,1].flatMap(ix=>[0,1].flatMap(iy=>[0,1].map(iz=>
    transform([bounds[ix][0],bounds[iy][1],bounds[iz][2]],pose,scale))));
 }
 function frontBasis(b){
  const c=b?.center;
  if(!finite3(c)||!finite3(b.right)||!finite3(b.up)||!finite3(b.forward))return null;
  const r=unit(b.right),u=unit(b.up),f=unit(b.forward);
  if(!r||!u||!f||Math.abs(dot(r,u))>1e-3||Math.abs(dot(r,f))>1e-3||Math.abs(dot(u,f))>1e-3)return null;
  return {c,r,u,f};
 }
 function camera(b,vertices,width,height,view){
  const aspect=Math.max(.24,width/Math.max(height,1));
  const top=view==='top',right=b.r,up=top?b.f.map(v=>-v):b.u,forward=top?b.u:b.f;
  const xy=vertices.map(p=>{const q=sub(p,b.c);return [dot(q,right),dot(q,up),dot(q,forward)];});
  if(!xy.length)xy.push([-6,-2,-6],[6,4,5]);
  const lo=Array.from({length:3},(_,i)=>Math.min(...xy.map(p=>p[i])));
  const hi=Array.from({length:3},(_,i)=>Math.max(...xy.map(p=>p[i])));
  const cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2,cz=(lo[2]+hi[2])/2;
  const hw=Math.max(.3,(hi[0]-lo[0])/2)+1.15,hh=Math.max(.4,(hi[1]-lo[1])/2)+1.06;
  const hy=Math.max(hh,hw/aspect),hx=hy*aspect,dz=Math.max(20,hi[2]-lo[2]+2.0);
  const matrix=new Float32Array([
   right[0]/hx,up[0]/hy,-forward[0]/dz,0,
   right[1]/hx,up[1]/hy,-forward[1]/dz,0,
   right[2]/hx,up[2]/hy,-forward[2]/dz,0,
   (-dot(b.c,right)-cx)/hx,(-dot(b.c,up)-cy)/hy,(dot(b.c,forward)+cz)/dz,1
  ]);
  const project=p=>{const q=sub(p,b.c);return [50+(dot(q,right)-cx)/hx*50,50-(dot(q,up)-cy)/hy*50];};
  return {project,matrix,forward,center:b.c};
 }
 function rect(vertices,project){
  if(!vertices.length)return null;
  const proj=vertices.map(project),get=(i,fn)=>fn(...proj.map(v=>v[i]));
  return {x:get(0,Math.min),y:get(1,Math.min),width:get(0,Math.max)-get(0,Math.min),height:get(1,Math.max)-get(1,Math.min)};
 }
 function fromSpec(s){
  const b=specFor(s.key)?.bounds;
  if(!b?.every(finite3))return [];
  const o=s.origin?s.pose:{...s.pose,y:s.pose.y-b[0][1]*s.scale};
  return points(b,o,s.scale);
 }
 const member=(id,key,pose,scale=1,opts={})=>subtype(key)&&validPose(pose)&&valid(scale)&&scale>0?
  {id:String(id),key,pose,scale,...opts}:null;
 function recordNative(o,id=o?.id){
  return o&&!o.hidden?member(id,o.key,{x:o.x,y:o.y,z:o.z,yaw:o.heading??0},o.scale??1,{origin:true,tint:o.tint}):null;
 }
 function liveGeometry(front,kit,plan,drawingProject){
  const stage=front?.stage;
  const b=frontBasis(front?.basis);
  if(!b||!stage||!subtype(stage.key)||![stage.x,stage.y,stage.z].every(valid))return null;
  const stageRow=member(stage.id||'main-stage',stage.key,{x:stage.x,y:stage.y,z:stage.z,yaw:stage.yaw||0},stage.scale??1,{origin:true});
  if(!stageRow)return null;
  const live=root.PVT_MAPPING?.list?.()||[];
  const rig=kit?.rig;
  const W=root.PVT_RAVE_WORKSHOP?.parts||{};
  const builtins=[];
  const nativeKeys=new Set(['pvt_spk_original_booth_0',W[rig?.top]?.key,W[rig?.bass]?.key,W[rig?.art]?.key].filter(Boolean));
  const ownIds=new Set((front.units||[]).map(u=>u.id));
  for(const o of live){
   if(!o||o.hidden||o.id===stage.id||o.key===stage.key)continue;
   if(ownIds.has(o.id)||typeof o.customName==='string'&&o.customName.startsWith('Oficina/'))continue;
   if(nativeKeys.has(o.key)&&Math.abs(o.x-stage.x)<13&&Math.abs(o.z-stage.z)<9){
    builtins.push(recordNative(o));
   }
  }
  // Some native pieces in this venue are props and not persisted mapping rows.
  if(rig)for(const o of root.PVT_RAVE_PLACE?.props?.(kit.stage,rig)||[])builtins.push(recordNative(o));
  const mounts=(front.slots||[]).filter(s=>s&&s.id&&validPose(s.pose)).map(s=>{
   const old=root.PVT_RAVE_CATALOG?.bv?.get(s.id);
   const w=s.w??s.width??old?.w,d=s.d??s.depth??old?.d,h=s.h??s.height??old?.h;
   return {...s,w,d,h};
  });
  const known=new Map((front.units||[]).map(u=>[u.id,u]));
  const pending=front.preview;
  const indices=new Set();
  const ghosts=[];
  if(drawingProject&&plan){
   for(const p of plan.parts||[]){
    if(p.ownedId)indices.add(p.ownedId);
    const u=member(p.id,p.key,p.pose,p.scale??1,{ghost:true,project:true,selected:plan.activeId===p.id,mirror:pending?.mirrorUnitId===p.id&&Boolean(pending?.mirrorPose)});
    if(u)ghosts.push(u);
   }
  }else if(pending&&validPose(pending.pose)){
   const a=known.get(pending.unitId);
   const mark=member(pending.unitId,a?.key||pending.key,pending.pose,a?.scale??pending.scale??1,{ghost:true,selected:true});
   if(mark){indices.add(mark.id);ghosts.push(mark);}
   const m=known.get(pending.mirrorUnitId);
   const mirror=member(pending.mirrorUnitId,m?.key||pending.key,pending.mirrorPose,m?.scale??pending.mirrorScale??pending.scale??1,{ghost:true,mirror:true});
   if(mirror){indices.add(mirror.id);ghosts.push(mirror);}
  }
  const seen=new Set();
  const units=[];
  for(const u of known.values()){
   if(indices.has(u.id)||(!u.slotId&&!u.installed))continue;
   const mesh=member(u.id,u.key,u.pose,u.scale??1,{energized:!!u.energized,tint:u.tint});
   if(mesh)units.push(mesh);
  }
  const stable=[stageRow,...builtins.filter(Boolean),...units].filter(o=>!seen.has(o.id)&&seen.add(o.id));
  return {b,stage:stageRow,stable,ghosts,mounts,project:drawingProject&&plan?plan:null,known};
 }
 function footprint(s,center){
  const w=s.w,d=s.d,h=s.h;
  return [w,d,h].every(x=>valid(x)&&x>0)?points([[-w/2,0,-d/2],[w/2,h,d/2]],s.pose,1):[v3(s.pose)];
 }
 function framePoints(geometry){
  const base=geometry.stable.flatMap(o=>o===geometry.stage||o.origin?fromSpec(o):[]);
  for(const m of geometry.mounts)base.push(...footprint(m,geometry.b.c));
  return base;
 }
 const at=(s,T)=>{
  if(ArrayBuffer.isView(s))return s instanceof T?s:new T(s);
  if(Array.isArray(s))return new T(s);
  if(typeof s!=='string')return null;
  let bytes=Uint8Array.fromBase64?.(s);
  if(!bytes){const d=atob(s);bytes=new Uint8Array(d.length);for(let i=0;i<d.length;i++)bytes[i]=d.charCodeAt(i);}
  if(bytes.byteLength%T.BYTES_PER_ELEMENT)return null;
  return new T(bytes.buffer,bytes.byteOffset,bytes.byteLength/T.BYTES_PER_ELEMENT);
 };
 async function source(key){
  if(!subtype(key))throw Error('Malha inválida.');
  const l=root.PVT_ASSET_LIBRARY;
  if(l?.get(key))return l.asset(key);
  const r=await root.fetch('/characters/'+key+'.data.js',{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Modelo local indisponível.');
  const s=(await r.text()).trim();
  // This is the repository's literal native mesh wrapper; parse the exact JSON, never execute it.
  const m=/^__TAISKAR_ASSET_READY__\("([^"]+)",\s*(\{[\s\S]*\})\);?$/.exec(s);
  if(!m||m[1]!==key)throw Error('Formato da malha local diferente.');
  return JSON.parse(m[2]);
 }
 function renderer(canvas,repaint){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
  if(!gl)throw Error('WebGL da oficina indisponível.');
  function shader(kind,txt){
   const s=gl.createShader(kind);gl.shaderSource(s,txt);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   return s;
  }
  const program=gl.createProgram();
  for(const [t,src]of [
   [gl.VERTEX_SHADER,'attribute vec3 P;attribute vec3 N;attribute vec2 T;uniform mat4 VP;uniform vec3 O;uniform float angle,scale;varying vec3 norm;varying vec2 tex;void main(){float c=cos(angle),s=sin(angle);vec3 q=P*scale;gl_Position=VP*vec4(O+vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x),1.);norm=vec3(c*N.x+s*N.z,N.y,c*N.z-s*N.x);tex=T;}'],
   [gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D image;uniform vec3 tint,front;uniform float ghost;varying vec3 norm;varying vec2 tex;void main(){vec4 c=texture2D(image,tex);if(c.a<.13)discard;vec3 n=normalize(norm+.00001),L=normalize(front+vec3(.27,1.3,.15));float k=.61+.36*abs(dot(n,L))+.12*max(0.,dot(n,front));vec3 rgb=c.rgb*tint*k;if(ghost>.1)rgb=mix(rgb,ghost>1.5?vec3(.83,.64,1.):vec3(.4,.90,.78),.35);gl_FragColor=vec4(rgb,ghost>.1?c.a*.69:c.a);}']
  ]){const s=shader(t,src);gl.attachShader(program,s);gl.deleteShader(s);}
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const attr=Object.fromEntries(['P','N','T'].map(k=>[k,gl.getAttribLocation(program,k)]));
  const U=Object.fromEntries(['VP','O','angle','scale','image','tint','front','ghost'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const assets=new Map(),textures=new Map();
  let encoderOK=true,contextLost=false;
  canvas.addEventListener('webglcontextlost',ev=>{contextLost=true;ev.preventDefault();repaint();});
  const setup=(src)=>{
   const key=safeImage(src);
   const old=textures.get(key);if(old)return old.texture;
   const texture=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([173,181,168,255]));
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
   const record={texture,p:Promise.resolve(),refs:0};textures.set(key,record);
   if(key)record.p=new Promise(resolve=>{
    const im=new Image();
    im.onload=()=>{if(!contextLost){
       gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
       if(im.width>0&&im.height>0&&!(im.width&(im.width-1))&&!(im.height&(im.height-1))){
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
       }
      }resolve();repaint();};
    im.onerror=()=>resolve();im.src=key;
   });
   return texture;
  };
  function drop(a){
   for(const p of a.primitives||[]){gl.deleteBuffer(p.v);gl.deleteBuffer(p.idx);
    const t=textures.get(p.textureKey);
    if(t&&--t.refs<=0){textures.delete(p.textureKey);gl.deleteTexture(t.texture);}
   }
  }
  function trim(keys){
   if(assets.size<=Math.max(keys.size,23))return;
   for(const [k,a]of assets){
    if(keys.has(k)||!a.done)continue;
    drop(a);assets.delete(k);
    if(assets.size<=Math.max(keys.size,23))break;
   }
  }
  function load(key){
   if(assets.has(key))return assets.get(key);
   const rec={done:false,error:'',primitives:[],bounds:null};
   assets.set(key,rec);
   source(key).then(m=>{
    if(contextLost)return;
    if(!m||!Array.isArray(m.primitives)||m.primitives.length>512)throw Error('Malha inválida para a vista de montagem.');
    rec.bounds=m.bounds||specFor(key)?.bounds;
    let vertices=0;
    for(const [index,p]of m.primitives.entries()){
     const x=at(p.p,Float32Array),n=at(p.n,Float32Array),uv=at(p.uv,Float32Array),ix=at(p.i,Uint16Array);
     if(!x||!n||!uv||!ix||x.length%3||n.length!==x.length||uv.length!==x.length/3*2||ix.length%3)continue;
     vertices+=x.length/3;if(vertices>480000)throw Error('Modelo excede o orçamento de prévia.');
     const buffer=new Float32Array(x.length/3*8);
     for(let i=0,j=0;i<x.length;i+=3,j+=8){
      buffer[j]=x[i];buffer[j+1]=x[i+1];buffer[j+2]=x[i+2];buffer[j+3]=n[i];buffer[j+4]=n[i+1];buffer[j+5]=n[i+2];
      const k=(i/3)*2;buffer[j+6]=uv[k];buffer[j+7]=uv[k+1];
     }
     const v=gl.createBuffer(),idx=gl.createBuffer();
     gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
     const material=root.PVT_SURFACES?.describe?.(key,p,index);
     const paint=p.surface?.albedo||material?.albedo||p.texture;
     const texture=setup(paint),textureKey=safeImage(paint);textures.get(textureKey).refs++;
     rec.primitives.push({v,idx,n:ix.length,texture,textureKey,color:p.color});
    }
    if(!rec.primitives.length)throw Error('Sem geometria estática disponível.');
   }).catch(e=>{rec.error=e.message;}).finally(()=>{rec.done=true;repaint();});
   return rec;
  }
  function draw(geometry,frame,w,h){
   if(contextLost||gl.isContextLost())return {error:'Prévia gráfica indisponível.'};
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   gl.viewport(0,0,w,h);gl.clearColor(...cGrey);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
   gl.useProgram(program);gl.uniformMatrix4fv(U.VP,false,frame.matrix);
   gl.uniform3fv(U.front,frame.forward);gl.uniform1i(U.image,0);gl.activeTexture(gl.TEXTURE0);
   for(const a of Object.values(attr))gl.enableVertexAttribArray(a);
   const shown=[],keys=new Set([...geometry.stable,...geometry.ghosts].map(row=>row.key));
   const stageAsset=load(geometry.stage.key);
   for(const list of [geometry.stable,geometry.ghosts]){
    const ghosts=list===geometry.ghosts;
    if(ghosts){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
    for(const row of list){
     const model=load(row.key);if(!model.done||model.error)continue;
     const lift=row.origin?0:-(model.bounds?.[0]?.[1]||0)*row.scale;
     gl.uniform3f(U.O,row.pose.x,row.pose.y+lift,row.pose.z);gl.uniform1f(U.angle,row.pose.yaw);
     gl.uniform1f(U.scale,row.scale);gl.uniform1f(U.ghost,row.mirror?2:row.ghost?1:0);
     for(const p of model.primitives){
      const color=p.color??ident,t=row.tint??ident;gl.uniform3f(U.tint,color[0]*t[0],color[1]*t[1],color[2]*t[2]);
      gl.bindTexture(gl.TEXTURE_2D,p.texture);gl.bindBuffer(gl.ARRAY_BUFFER,p.v);
      gl.vertexAttribPointer(attr.P,3,gl.FLOAT,false,32,0);
      gl.vertexAttribPointer(attr.N,3,gl.FLOAT,false,32,12);
      gl.vertexAttribPointer(attr.T,2,gl.FLOAT,false,32,24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.idx);gl.drawElements(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0);
     }
     shown.push(row.id);
    }
   }
   gl.depthMask(true);gl.disable(gl.BLEND);
   for(const a of Object.values(attr))gl.disableVertexAttribArray(a);
   trim(keys);
   const error=gl.getError();
   if(error!==gl.NO_ERROR)encoderOK=false;
   return {shown,stageReady:stageAsset.done&&!stageAsset.error,error:stageAsset.error||(!encoderOK?'Falha gráfica na vista frontal.':'')};
  }
  return Object.freeze({draw});
 }


 function makeSvg(name,attrs){
  const e=document.createElementNS(svgNS,name);
  for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);
  return e;
 }
 const sheet=`
 #pvt-rave-ui .rave-frente{display:grid;gap:.48rem;min-width:0;align-content:start}
 #pvt-rave-ui .rave-frente-head{display:flex;justify-content:space-between;align-items:center;gap:.35rem .65rem;flex-wrap:wrap}
 #pvt-rave-ui .rave-frente-head h3{margin:0}
 #pvt-rave-ui .rave-frente .rave-frente-tabs{display:flex;gap:.3rem;flex-wrap:wrap}
 #pvt-rave-ui .rave-frente .rave-frente-tabs button{min-height:2rem;padding:.22rem .5rem;font-size:.78rem}
 #pvt-rave-ui .rave-frente .rave-frente-tabs [aria-pressed=true]{border-color:#caba94;color:#f5d79c;background:#383932}
 #pvt-rave-ui .rave-frente-frame{position:relative;aspect-ratio:16/9;max-height:23rem;min-height:12rem;overflow:hidden;
    border:1px solid #657066;border-radius:6px;isolation:isolate;
    background:radial-gradient(ellipse at 52% 37%,#36514d,#172326 70%)}
 #pvt-rave-ui .rave-frente-frame canvas,#pvt-rave-ui .rave-frente-frame .rave-frente-overlay,
 #pvt-rave-ui .rave-frente .rave-frente-fallback{display:block;width:100%;height:100%;position:absolute;inset:0}
 #pvt-rave-ui .rave-frente .rave-frente-overlay{pointer-events:none;z-index:2}
 #pvt-rave-ui .rave-frente-frame .rave-frente-fallback{object-fit:contain;pointer-events:none}
 #pvt-rave-ui .rave-frente-captions{position:absolute;inset:.4rem .45rem auto;display:flex;justify-content:space-between;
    color:#d2dfd6;font-size:.74rem;font-weight:600;pointer-events:none;text-shadow:0 1px 3px #131413;z-index:3}
 #pvt-rave-ui .rave-frente .rave-frente-marker{position:absolute;z-index:4;transform:translate(-50%,-50%);
    display:flex;align-items:center;justify-content:center;white-space:nowrap;min-width:2.2rem;min-height:2rem;
    background:#142924ed;border:1px solid #93cdb2;color:#dfefde;padding:.24rem .36rem;text-align:center;
    box-shadow:0 2px 8px #0a0b09a0;border-radius:5px;cursor:pointer;font-size:.72rem;font-weight:700}
 #pvt-rave-ui .rave-frente .rave-frente-marker[data-occupied]{border-color:#d8d8a4;background:#3c4431ef;color:#fff1ce}
 #pvt-rave-ui .rave-frente .rave-frente-marker[data-unavailable]{border-style:dashed;border-color:#a5aeaa;background:#1b2427eb;color:#c5cfcd}
 #pvt-rave-ui .rave-frente .rave-frente-marker[data-mirror]{border-color:#dac2ff;background:#3f2956f2;color:#f8ecff;z-index:5}
 #pvt-rave-ui .rave-frente .rave-frente-marker[aria-pressed=true]{border-color:#ffe1a1;background:#e3c99a;color:#202519;z-index:6}
 #pvt-rave-ui .rave-frente figcaption{display:flex;flex-wrap:wrap;align-items:baseline;gap:.18rem .52rem;color:#c6d6cc;font-size:.78rem}
 #pvt-rave-ui .rave-frente .rave-frente-slot-list{display:flex;flex-wrap:wrap;gap:.28rem}
 #pvt-rave-ui .rave-frente .rave-frente-slot-list button{font-size:.73rem;min-height:1.85rem;padding:.23rem .43rem}
 #pvt-rave-ui .rave-frente .rave-frente-slot-list [aria-pressed=true]{background:#39372a;border-color:#ebd5a5;color:#fff3d3}
 #pvt-rave-ui .rave-frente .rave-frente-status{position:absolute;inset:auto .5rem .43rem .5rem;z-index:3;
    width:max-content;max-width:calc(100% - 1rem);padding:.23rem .48rem;background:#111819df;color:#e2e9db;
    font-size:.76rem;pointer-events:none}
 #pvt-rave-ui .rave-frente .rave-frente-status:empty{display:none}
 @media(max-width:720px){#pvt-rave-ui .rave-frente-frame{min-height:12rem} #pvt-rave-ui .rave-frente .rave-frente-marker{min-height:1.7rem;font-size:.67rem}}
 `;
 function css(){
  if(document.getElementById('rave-frente-css'))return;
  const s=sr('style');s.id='rave-frente-css';s.textContent=sheet;document.head.append(s);
 }
 function drawOverlays(svg,geometry,projection,selected,mirror,leaders){
  svg.replaceChildren();
  const zero=projection.project(geometry.b.c);
  svg.append(makeSvg('line',{x1:zero[0],x2:zero[0],y1:1,y2:99,stroke:'#e3cf9d88',
   'stroke-width':1,'stroke-dasharray':'5 6','vector-effect':'non-scaling-stroke'}));
  for(const s of geometry.mounts){
   const box=rect(footprint(s),projection.project);
   if(!box||box.width<.04||box.height<.04)continue;
   const state=s.id===selected?'picked':s.id===mirror?'pair':s.occupantId?'occupied':s.allowed===false?'invalid':'free';
   const ink={picked:'#f0d597',pair:'#d6adff',occupied:'#d9e3b6',invalid:'#b6c3bd',free:'#98e1c9'}[state];
   svg.append(makeSvg('rect',{...box,rx:.4,fill:state==='picked'?'#dfc78422':state==='pair'?'#b274eb22':'none',
    stroke:ink,'stroke-width':state==='picked'||state==='pair'?1.8:1,
    'stroke-dasharray':state==='picked'||state==='occupied'?'none':'4 3','vector-effect':'non-scaling-stroke',
    'data-slot-box':s.id}));
  }
  for(const line of leaders||[])svg.append(makeSvg('line',{x1:line[0][0],y1:line[0][1],x2:line[1][0],y2:line[1][1],
    stroke:'#e1e7cc93','stroke-width':1,'stroke-dasharray':'3 3','vector-effect':'non-scaling-stroke'}));
  for(const a of geometry.ghosts.filter(o=>o.selected||o.mirror)){
   const q=rect(fromSpec(a),projection.project);
   if(q)svg.append(makeSvg('rect',{...q,rx:.25,fill:'none',stroke:a.mirror?'#d6adff':'#dffbc6','stroke-width':1.6,
     'vector-effect':'non-scaling-stroke','data-preview-box':a.id}));
  }
 }
 const pickSign=(s,picked,mirror)=>s.id===mirror?'↔':s.id===picked?'◆':s.occupantId?'●':s.allowed===false?'–':'+';
 const shortName=(s)=>{
  const words=typeof s.side==='string'?s.side.toLowerCase():'';
  const side=/right|^r$|^d$|direita/.test(words)?'D':/left|^l$|^e$|esquerda/.test(words)?'E':'';
  const role=Array.isArray(s.role)?s.role.join(' '):String(s.role||'');
  if(/^baixo/.test(s.id)||/sub/.test(role))return 'Grave '+side;
  if(/^ala/.test(s.id))return 'Ala '+side;
  if(/^booth/.test(s.id)||/monitor|return/.test(role))return 'Retorno';
  if(/^decor/.test(s.id)||/decor/.test(role))return 'Arte';
  return s.label?.length>18?s.label.slice(0,17)+'…':s.label||s.id;
 };
 function create({select}={}){
  css();
  const figure=sr('figure','','rave-frente');figure.id='rave-cat-front';
  const head=sr('div','','rave-frente-head');
  const title=sr('h3','Palco em montagem');
  const toggles=sr('div','','rave-frente-tabs');toggles.setAttribute('aria-label','Ângulo da vista de montagem');
  const btn=(text,on,id='')=>{const b=sr('button',text);b.type='button';if(id)b.id=id;b.onclick=on;return b;};
  const fronts=btn('Frente',()=>switchView('front'),'rave-cat-frontal');
  const tops=btn('De cima',()=>switchView('top'),'rave-cat-topdown');
  toggles.append(fronts,tops);head.append(title,toggles);
  const frame=sr('div','','rave-frente-frame');
  const canvas=sr('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Malha do palco visto da pista');
  const overlay=makeSvg('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true',class:'rave-frente-overlay'});
  const captionRow=sr('div','','rave-frente-captions');
  const l=sr('span','Esquerda da pista'),r=sr('span','Direita da pista');captionRow.append(l,r);
  const fallback=sr('img','','rave-frente-fallback');fallback.alt='Prévia de catálogo do mesmo palco';
  fallback.hidden=true;
  const legend=sr('figcaption');
  const state=sr('p','','rave-frente-status');
  const shortcut=sr('div','','rave-frente-slot-list');shortcut.setAttribute('aria-label','Selecionar o encaixe pelo nome');
  frame.append(canvas,fallback,overlay,captionRow,state);figure.append(head,frame,legend,shortcut);
  let v=null,options=null,view='front',raf=0,gfx=null,failed='',stamp='',kind='',wasDrawn=false;
  const markers=new Map(),buttons=new Map();
  const drawSoon=()=>{if(!raf)raf=root.requestAnimationFrame(run);};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(drawSoon):null;
  if(observer)observer.observe(frame);
  function switchView(next){if(next===view)return;view=next;drawSoon();}
  function update(newView,opts){
   v=newView;options=opts||{};
   const packet=JSON.stringify([v?.front,v?.kit?.rig?.top,v?.kit?.rig?.bass,v?.kit?.rig?.art,opts]);
   if(packet===stamp)return;
   stamp=packet;drawSoon();
  }
  function marker(s,small=false){
   const refs=small?buttons:markers;let item=refs.get(s.id);
   if(!item){
    item=btn('',()=>{const slot=v?.front?.slots?.find(m=>m.id===s.id);if(slot)select?.(slot);});
    item.dataset.slot=s.id;
    (small?shortcut:frame).append(item);
    if(!small)item.classList.add('rave-frente-marker');
    refs.set(s.id,item);
   }
   return item;
  }
  function paintMarkers(geometry,projection,canDraw=true){
   const chosen=options?.slotId||v.front.preview?.slotId;
   const mirrored=v.front.preview?.mirrorPose?v.front.preview?.mirrorSlotId:options?.mirrorSlotId;
   const wanted=new Set(geometry.mounts.map(s=>s.id));
   for(const refs of [buttons,markers])for(const [k,b]of refs)if(!wanted.has(k)){b.remove();refs.delete(k);}
   const leaders=[],reserved=[],width=frame.clientWidth,height=frame.clientHeight;
   const ordered=[...geometry.mounts].sort((a,b)=>Number(b.id===chosen)-Number(a.id===chosen)||
     Number(b.id===mirrored)-Number(a.id===mirrored));
   for(const s of ordered){
    const selected=chosen===s.id,mirror=mirrored===s.id;
    const sign=pickSign(s,chosen,mirrored);
    const occupant=geometry.known.get(s.occupantId);
    const caption=s.occupantId?'Ocupado'+(occupant?.key?' por '+(specFor(occupant.key)?.name||occupant.key):''):
      s.allowed===false?'Indisponível'+(s.reason?': '+s.reason:''):'Livre';
    for(const small of [false,true]){
     const b=marker(s,small);
     const brief=shortName(s);
     const compact=width<365?brief.replace('Retorno','Ret.').replace('Grave','Sub'):brief;
     const txt=sign+' '+(small?s.label||s.id:compact);
     if(b.textContent!==txt)b.textContent=txt;
     b.setAttribute('aria-pressed',String(selected));
     b.setAttribute('aria-label',(s.label||s.id)+' · '+caption+(mirror?' · Espelho ativo':''));
     b.title=b.getAttribute('aria-label');
     b.toggleAttribute('data-occupied',Boolean(s.occupantId));b.toggleAttribute('data-unavailable',s.allowed===false);
     b.toggleAttribute('data-mirror',mirror);
     b.hidden=!small&&!canDraw;
     if(!small&&canDraw){

      const q=projection.project(v3(s.pose)),bounds=rect(footprint(s),projection.project);
      const origin=[q[0]*width/100,q[1]*height/100];
      const desired=s.id==='decor-e'?[origin[0],(bounds?.y??q[1]-8)*height/100-12]:
        s.id==='booth'?[origin[0]-24,origin[1]-12]:[origin[0],origin[1]+(view==='front'?15:0)];
      const m=b.getBoundingClientRect(),w=m.width+4,h=m.height+3;
      let actual=null;
      const tries=[[0,0],[0,-.9*h],[-.76*w,0],[.76*w,0],[-.8*w,-h],[.8*w,-h],[0,-1.65*h],[0,1.4*h]];
      const mk=([dx,dy])=>[clamp(desired[0]+dx,w/2+2,width-w/2-2),clamp(desired[1]+dy,h/2+21,height-h/2-2)];
      for(const d of tries){
       const at=mk(d);
       if(!reserved.some(([x,y,a,h0])=>Math.abs(x-at[0])<(w+a)/2&&Math.abs(y-at[1])<(h+h0)/2)){actual=at;break;}
      }
      actual??=mk(tries.at(-1));reserved.push([...actual,w,h]);
      const pos=[actual[0]/width*100,actual[1]/height*100];
      if(Math.hypot(actual[0]-origin[0],actual[1]-origin[1])>19)leaders.push([q,pos]);
      b.style.left=pos[0]+'%';b.style.top=pos[1]+'%';
     }
    }
   }
   return {chosen,mirrored,leaders};
  }
  function run(){
   raf=0;
   if(!figure.isConnected||!frame.clientWidth||!frame.clientHeight)return;
   const world=liveGeometry(v?.front,v?.kit,v?.plan,options?.project===true);
   figure.dataset.angle=view;
   fronts.setAttribute('aria-pressed',String(view==='front'));tops.setAttribute('aria-pressed',String(view==='top'));
   title.textContent=world?(v.front.stage?.name||specFor(world.stage.key)?.name||'Palco instalado'):'Palco em montagem';
   legend.textContent=' + Livre · ● Ocupado · – Indisponível · ↔ Espelho';
   canvas.setAttribute('aria-label',view==='top'?'Vista superior em escala do palco instalado':'Vista frontal em escala do palco instalado');
   if(!world){state.textContent='A oficina aguarda a montagem atual.';return;}
   figure.dataset.stage=world.stage.key;
   figure.dataset.slotCount=String(world.mounts.length);
   const w=frame.clientWidth,h=frame.clientHeight,ratio=Math.min(root.devicePixelRatio||1,1.25,1060/w);
   const projection=camera(world.b,framePoints(world),w,h,view);
   if(!gfx&&!failed)try{gfx=renderer(canvas,drawSoon);}catch(e){failed=e.message;}
   const result=gfx?.draw(world,projection,Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
   const error=failed||result?.error,canDraw=!error&&!!result;
   const mark=paintMarkers(world,projection,canDraw);
   if(canDraw)drawOverlays(overlay,world,projection,mark.chosen,mark.mirrored,mark.leaders);
   else overlay.replaceChildren();
   if(error){
    const photo=assetThumb(specFor(world.stage.key));
    if(photo&&fallback.src!==photo)fallback.src=photo;
    fallback.hidden=!photo;canvas.hidden=true;
    state.textContent='Só a imagem do catálogo. Use os encaixes abaixo.';
   }else{
    fallback.hidden=true;canvas.hidden=false;
    state.textContent=!result?.stageReady?'Carregando o palco real…':'';
   }
   figure.dataset.rendered=result?.stageReady?'true':'false';
   figure.dataset.meshes=(result?.shown||[]).join('|');
   figure.dataset.mirrorSlot=mark.mirrored||'';
   wasDrawn=Boolean(result?.stageReady);
  }
  function keepFocus(slot){const node=markers.get(slot);if(node&&!node.hidden)node.focus({preventScroll:true});}
  return Object.freeze({figure,update,drawSoon,keepFocus,hasStage:()=>wasDrawn});
 }
 const api=Object.freeze({create,frontBasis,camera,points,transform,rect,liveGeometry});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_FRONTAL=api;
})(globalThis);
