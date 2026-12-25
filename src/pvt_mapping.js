/* Taiskar | vegetação autoral em células de um metro. */
(function(root){
'use strict';
const EMPTY=Object.freeze([]),model=()=>root.PVT_MAPPING;
let preview=null,enabled=true;
function validate(a){
 if(a===undefined)return EMPTY;
 if(!Array.isArray(a)||a.length>65536)throw Error('Camada vegetal inválida.');
 let last=-1;
 for(const n of a){
  const k=Math.floor(n%1e9/10201);
  if(!Number.isSafeInteger(n)||k<=last||k>=65536||n<0||n>=101e9||n<1e9&&n%10201===0)throw Error('Célula vegetal inválida.');
  last=k;
 }
 return Object.freeze(a.slice());
}
// R2 integers are unchanged. High digit stores tree coverage at the root.
function unpack(a){
 const m=new Map();
 for(const n of a)m.set(Math.floor(n%1e9/10201),n%1e9%10201+Math.floor(n/1e9)*10201);
 return m;
}
function pack(m){return [...m].map(([k,v])=>k*10201+v%10201+Math.floor(v/10201)*1e9).sort((a,b)=>a%1e9-b%1e9);}
function stamp(m,x,z,r,d,kind){
 if(![x,z,r,d].every(Number.isFinite)||r<=0||r>16||d<0||d>100||(!d&&kind!==2&&kind!==4))return;
 const limit=root.PVT_MAPS?.limit()||125;
 for(let j=Math.max(-limit,Math.floor(z-r));j<Math.min(limit,z+r);j++)
 for(let i=Math.max(-limit,Math.floor(x-r));i<Math.min(limit,x+r);i++){
  if((i+.5-x)**2+(j+.5-z)**2>r*r)continue;
  const k=(j+128)*256+i+128,v=m.get(k)||0;
  if(kind===2)m.delete(k);
  else if(kind===4){if(v%10201)m.set(k,v%10201);else m.delete(k);}
  else if(kind===3)m.set(k,v%10201+d*10201);
  else m.set(k,kind===0?v-v%101+d:v-Math.floor(v/101)%101*101+d*101);
 }
}
function brush({canvas,scene,pick,line,host,enter,notify}){
 const doc=host.ownerDocument,box=doc.createElement('section'),tab=doc.createElement('button');
 tab.type='button';tab.textContent='Vegetação';tab.setAttribute('aria-pressed','false');
 box.hidden=true;
 box.innerHTML='<div style="display:grid;gap:10px;padding:12px 4px"><label>Vegetação <select aria-label="Vegetação"><option>Grama baixa</option><option>Moitas e sub-bosque</option><option>Apagar tudo</option><option>Mata · árvores</option><option>Apagar árvores</option></select></label><label>Raio <output></output><input aria-label="Raio da vegetação" style="width:100%" type="range" min="0" max="16" value="4"></label><label>Densidade <output></output><input aria-label="Densidade da vegetação" style="width:100%" type="range" min="0" max="100" value="75"></label><div style="display:flex;gap:6px;flex-wrap:wrap"><button>Desfazer</button><button>Refazer</button><button>Salvar</button></div><small>Arraste no chão · Shift apaga tudo · Esc sai. Trilhas e palcos têm proteção.</small><output aria-live="polite"></output></div>';
 host.append(box);
 const select=box.querySelector('select'),[radius,density]=box.querySelectorAll('input'),[r,d,status]=box.querySelectorAll('output'),[undo,redo,save]=box.querySelectorAll('button');
 let drag=null,cursor=null;
 function sync(){
  r.textContent=radius.value+' m';d.textContent=density.value+'%';
  density.disabled=[2,4].includes(select.selectedIndex);
  status.textContent=model().vegetation().length+' m² pintados · '+(model().stats().saved?'salvo localmente':'alterações pendentes');
 }
 function end(e){
  if(!drag||e?.pointerId!=null&&drag.id!==e.pointerId)return false;
  const old=drag;drag=null;preview=null;
  if(e?.type==='pointercancel'||old.base!==model().vegetation())cursor=null;
  else if(old.dirty)model().setVegetation(pack(old.map));
  sync();return true;
 }
 const cancel=()=>end({type:'pointercancel'});
 function hide(){cancel();box.hidden=true;tab.setAttribute('aria-pressed','false');cursor=null;}
 tab.onclick=()=>{cancel();enter();box.hidden=false;tab.setAttribute('aria-pressed','true');sync();canvas.focus();};
 select.onchange=radius.oninput=density.oninput=sync;
 undo.onclick=()=>{cancel();model().undo();sync();};
 redo.onclick=()=>{cancel();model().redo();sync();};
 save.onclick=()=>{cancel();try{model().save();sync();}catch(e){notify(e.message);}};
 function move(e){
  if(drag&&drag.id!==e.pointerId)return true;
  if(!drag&&e.buttons){cursor=null;return false;}
  const point=pick(e);cursor=point;
  if(!drag)return false;
  if(!point){drag.last=null;return true;}
  const {last,rad,den,kind,map}=drag;
  const length=last?Math.hypot(point[0]-last[0],point[2]-last[2]):0;
  if(last&&length<.16)return true;
  const steps=last&&length<40?Math.ceil(length/Math.max(.4,rad*.33)):1;
  for(let i=0;i<steps;i++){
   const t=i/steps;
   stamp(map,point[0]+((last||point)[0]-point[0])*t,point[2]+((last||point)[2]-point[2])*t,rad,den,kind);
  }
  drag.last=point;drag.dirty=true;preview={map};return true;
 }
 function down(e){
  if(drag||model().inTransaction())return true;
  const base=model().vegetation();
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,base,map:unpack(base),rad:+radius.value,den:+density.value,kind:e.shiftKey?2:select.selectedIndex};
  return move(e);
 }
 function overlay(geo){
  if(!cursor)return;
  const [x,,z]=cursor,rad=drag?.rad??+radius.value;
  const color=[2,4].includes(drag?.kind??select.selectedIndex)?[1,.36,.18]:[.52,1,.46];
  let prev;
  for(let j=0;j<=64;j++){
   const a=j*Math.PI/32,u=x+rad*Math.cos(a),v=z+rad*Math.sin(a),p=[u,scene.floor(u,v)+.065,v];
   if(prev&&rad)line(geo,prev,p,color,.032);
   prev=p;
  }
 }
 return {tab,hide,down,move,end,overlay,active:()=>!box.hidden,dragging:()=>!!drag,
 key(e){if(e.key==='Escape'){if(drag)cancel();else host.querySelector('.pvt-mapping-tabs button').click();return true;}
 if(e.ctrlKey||e.metaKey){const k=e.key.toLowerCase();if(k==='z'){(e.shiftKey?redo:undo).click();return true;}if(k==='s'){save.click();return true;}if(k==='y'){redo.click();return true;}}
 return false;},leave(){if(!drag)cursor=null;}};
}
function random(k){
 k=Math.imul(k^(k>>>16),0x7feb352d);
 k=Math.imul(k^(k>>>15),0x846ca68b);
 return ((k^(k>>>16))>>>0)/4294967296;
}
const ranges=[10,16,22,28],rates=[.35,.73,.88,1];
function masks(){
 const blocks=[];
 for(const s of root.PVT_STAGES?.list()||[])blocks.push([s.x,s.z,12],[s.soundX,s.soundZ,9]);
 for(const o of model().list()){
  if(o.hidden||!(root.PVT_PALCOS3D_CATALOGO?.get?.(o.key)||/riser|stage|palco|booth|dancefloor|pista/.test(o.key)))continue;
  const radius=o.bounds?Math.max(...o.bounds.map(b=>Math.hypot(b[0],b[2])))*(o.scale||1):8;
  blocks.push([o.x,o.z,Math.max(6,radius+1)]);
 }
 return blocks;
}
const banks=new WeakMap();
// Jittered roots, one candidate per 3 m square, independent of paint order.
function anchor(i,j){
 const s=((j+43)*87+i+43)*13;
 return [3*i+.36+2.28*random(s),3*j+.36+2.28*random(s+1),random(s+2),random(s+3)];
}
const roots=new WeakMap();
function canopy(map,cx,cz,rank,world,blocks){
 const far=[66,85,106,123][rank],near=[20,27,35,42][rank],outer=[],inner=[];
 let cache=roots.get(world);
 if(!cache){cache=new Map();roots.set(world,cache);}
 const left=Math.max(-42,Math.floor((cx-far-4)/3)),right=Math.min(41,Math.floor((cx+far+4)/3));
 for(let j=Math.max(-42,Math.floor((cz-far-4)/3));j<=Math.min(41,Math.floor((cz+far+4)/3));j++)
 for(let i=left;i<=right;i++){
  const id=(j+43)*87+i+43;
  let entry=cache.get(id);
  if(!entry){
   const [x,z,t,r]=anchor(i,j);
   entry={x,z,t,r,k:(Math.floor(z)+128)*256+Math.floor(x)+128};
   cache.set(id,entry);
  }
  const {x,z,t,r,k}=entry,d=(x-cx)**2+(z-cz)**2;
  if(d>(far+3)**2||Math.floor((map.get(k)||0)/10201)<=100*t)continue;
  if(entry.y===undefined)entry.y=world.roadDistance(x,z)<5.5?NaN:world.height(x,z);
  if(!Number.isFinite(entry.y)||blocks.some(([u,v,b])=>(x-u)**2+(z-v)**2<(b+3)**2))continue;
  outer.push(x,entry.y,z,r,far);
  if(d<(near+3)**2)inner.push(x,entry.y,z,r,near);
 }
 return [new Float32Array(outer),new Float32Array(inner)];
}
// Low-poly crown clusters and tapering limbs. tone.x below zero denotes bark.
function tree(extra){
 const out=[];
 function tri(a,b,c,shade){
  for(const p of [a,b,c])out.push(p[0],p[1],p[2],p[3],shade);
 }
 function stem(a,b,r,t,n){
  function ring(p,i,w){
   const angle=6.283185*i/n;
   return [p[0]+w*Math.cos(angle),p[1],p[2]+w*Math.sin(angle),-1];
  }
  for(let i=0;i<n;i++){
   const a0=ring(a,i,r),a1=ring(a,i+1,r),b0=ring(b,i,t),b1=ring(b,i+1,t);
   tri(a0,b0,a1,i/n);tri(a1,b0,b1,i/n);
  }
 }
 if(!extra){
  stem([0,-.46,0],[.11,3.5,-.06],.26,.14,6);
  stem([.11,3.5,-.06],[-.18,7.6,.1],.14,.048,5);
 }
 const count=extra?18:7;
 for(let i=0;i<count;i++){
  const s=i*27+(extra?357:91),a=i*2.39996+(extra?.9:0),q=i/(count-1);
  const u=(extra?1.94:1.21)*(1-q*.78),x=Math.cos(a)*u,z=Math.sin(a)*u;
  const y=(extra?3.5:4.7)+q*(extra?4.6:3.1)+random(s)*.87,r=(extra?.74:1.28)*(.8+.45*random(s+1));
  if(!extra&&i<5)stem([.08,y-2,0],[x,y,z],.105,.045,3);
  const top=[x+.2,y+r*1.18,z,1],bottom=[x,y-r*.86,z,.14],n=extra?4:6,points=[];
  for(let j=0;j<n;j++){
   const theta=a+6.283185*j/n,w=r*(.71+.45*random(s+j+3));
   points.push([x+w*Math.cos(theta),y+r*(random(s+j+10)-.48)*.65,z+w*Math.sin(theta),.5+.24*random(s+j+16)]);
  }
  for(let j=0;j<n;j++){
   const b=points[j],c=points[(j+1)%n];
   tri(top,b,c,random(s+j+8));tri(bottom,c,b,.45*random(s+j+4));
  }
 }
 return new Float32Array(out);
}
function scatter(map,cx,cz,rank,world,blocks){
 let cache=banks.get(world);
 if(!cache){cache=new Map();banks.set(world,cache);}
 const range=ranges[rank],reach=range+4,result=[[],[]];
 for(let j=cz-reach;j<=cz+reach;j++)for(let i=cx-reach;i<=cx+reach;i++){
  if(i< -128||j< -128||i>127||j>127)continue;
  const k=(j+128)*256+i+128,v=(map.get(k)||0)%10201;
  if(!v||(i+.5-cx)**2+(j+.5-cz)**2>(reach-.5)**2)continue;
  if(blocks.length&&blocks.some(([x,z,r])=>(x-i-.5)**2+(z-j-.5)**2<(r+1)**2))continue;
  let cell=cache.get(k);
  if(!cell){
   if(cache.size>=8192)cache.delete(cache.keys().next().value);
   const road=world.roadDistance(i+.5,j+.5),rows=[];
   if(road>=2.65)for(let l=0;l<10;l++){
    const kind=l>=8?1:0,s=k*256+(kind?128+(l-8)*8:l*8)+1;
    const x=i+random(s+1),z=j+random(s+2);
    if(road<5&&world.roadDistance(x,z)<(kind?4:3.4))continue;
    rows.push(kind,random(s),x,world.height(x,z)-.018,z,random(s+4),.62+.38*random(s+3));
   }
   cell=new Float32Array(rows);cache.set(k,cell);
  }
  const grass=v%101*rates[rank]*.01,shrub=Math.floor(v/101)*rates[rank]*.01;
  for(let n=0;n<cell.length;n+=7){
   const kind=cell[n];
   if(cell[n+1]>=(kind?shrub:grass))continue;
   const x=cell[n+2],z=cell[n+4],fade=range*cell[n+6];
   if((x-cx)**2+(z-cz)**2>(fade+3)**2)continue;
   result[kind].push(x,cell[n+3],z,cell[n+5],fade);
  }
 }
 return result.map(a=>new Float32Array(a)).concat(canopy(map,cx,cz,rank,world,blocks));
}
// Local leaf ribbons. Two bent segments, narrow tip, separate sun response.
function leaves(kind){
 if(kind>1)return tree(kind===3);
 const a=[],count=kind?20:9;
 for(let i=0;i<count;i++){
  const t=i*2.39996,c=Math.cos(t),s=Math.sin(t),q=(i+.5)/count;
  const h=(kind? .82:.31)*(1-.48*q)*(.81+.35*random(i+301)),w=(kind? .092:.029)*(.55+.55*random(i+54));
  function point(u,b){
   const r=(kind? .86:.36)*(.03+q*(.19+.82*u*u)),y=h*(u+(kind? .34:.15)*Math.sin(Math.PI*u));
   a.push(r*c-b*w*s,y,r*s+b*w*c,u,random(i+71));
  }
  for(const [u,b] of [[0,-.42],[0,.42],[.58,-1],[0,.42],[.58,1],[.58,-1],[.58,-1],[.58,1],[1,0]])point(u,b);
 }
 return new Float32Array(a);
}
const vertex=`precision highp float;
attribute vec3 blade;
attribute vec2 tone;
attribute vec4 plant;
attribute float rangeEnd;
uniform mat4 vp;
uniform vec3 eye,sun;
uniform float day,kind;
varying mediump vec3 pigment;
void main(){
 float dist=distance(eye,plant.xyz);
 float fade=1.-smoothstep((kind>1.5?.76:.68)*rangeEnd,rangeEnd,dist);
 float a=plant.w*6.283185;
 vec3 local=blade;
 local.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*local.xz;
 if(kind>1.5){
  float high=smoothstep(3.5,10.,plant.y);
  float size=.68+.55*fract(31.*plant.w);
  float young=1.-smoothstep(.14,.34,fract(plant.w*23.));
  float tall=mix(.91,1.28,high)*size*(1.-.58*young);
  float width=mix(1.1,.81,high)*(.7+.51*fract(plant.w*9.))*(1.-.21*young);
  local.x+=local.y*(plant.w-.5)*.17;
  local.xz*=1.+(.4-high*.35)*max(0.,.77-local.y*.11);
  local.xz*=width*fade;
  local.y*=tall;
  if(kind>2.5)local.y=mix(6.*tall,local.y,fade);
  gl_Position=vp*vec4(plant.xyz+local,1.);
  float dry=fract(plant.w*7.);
  vec3 hue=mix(vec3(.14,.296,.166),vec3(.32,.389,.123),dry*dry);
  hue=mix(hue,vec3(.111,.238,.184),high*.78);
  float side=.5+.5*dot(normalize(local.xz+vec2(.001)),sun.xz);
  vec3 leaf=hue*(.38+.65*tone.x)*(.72+.38*tone.y+.19*side);
  vec3 bark=vec3(.225,.15,.104)*(.53+.33*tone.y+.32*side);
  vec3 light=mix(vec3(.195,.255,.39),vec3(.86,1.,.88),clamp(day,0.,1.));
  float rim=max(0.,tone.x)*(.35+.65*side)*(.32+.68*tone.y);
  pigment=(tone.x<0.?bark:leaf)*light+vec3(.025,.047,.081)*rim*(1.-day);
  pigment=mix(pigment,mix(vec3(.036,.048,.074),vec3(.108,.156,.18),day),.74*smoothstep(9.,78.,dist));
  return;
 }
 local*=fade*(.67+.72*fract(plant.w*31.))*(1.+kind*.65*fract(plant.w*7.));
 gl_Position=vp*vec4(plant.xyz+local,1.);
 float dry=fract(plant.w*5.13)*.73+tone.y*.27;
 vec3 green=mix(vec3(.155,.317,.111),vec3(.135,.285,.12),kind);
 vec3 tip=mix(green,vec3(.46,.493,.186),smoothstep(.45,1.,dry)*.83);
 float light=.235+day*(.52+.24*max(0.,sun.y))+.035*dot(sun.xz,local.xz);
 pigment=tip*light*(.38+1.02*tone.x)*(.82+.34*tone.y);
}`;
const fragment=`precision mediump float;
varying mediump vec3 pigment;
void main(){gl_FragColor=vec4(pigment,1.);}`;
const contexts=new WeakMap();
function init(gl){
 const vao=gl.getExtension('OES_vertex_array_object'),inst=gl.getExtension('ANGLE_instanced_arrays');
 if(!vao||!inst)return null;
 const p=gl.createProgram();
 for(const [t,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);
  gl.attachShader(p,sh);gl.deleteShader(sh);
 }
 for(const [i,name] of ['blade','tone','plant','rangeEnd'].entries())gl.bindAttribLocation(p,i,name);
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const loc=Object.fromEntries(['vp','eye','sun','day','kind'].map(k=>[k,gl.getUniformLocation(p,k)]));
 const batches=[0,1,2,3].map(kind=>{
  const v=vao.createVertexArrayOES(),buf=gl.createBuffer(),instances=gl.createBuffer(),a=leaves(kind);
  vao.bindVertexArrayOES(v);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
  for(const [j,n,o] of [[0,3,0],[1,2,12],[2,4,0],[3,1,16]]){
   if(j===2)gl.bindBuffer(gl.ARRAY_BUFFER,instances);
   gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,n,gl.FLOAT,false,20,o);
   inst.vertexAttribDivisorANGLE(j,j>=2?1:0);
  }
  return {v,instances,count:a.length/5};
 });
 gl.canvas?.addEventListener('webglcontextrestored',()=>contexts.delete(gl),{once:true});
 return {p,loc,batches,inst,vao};
}
function draw(gl,opt){
 if(!enabled||!model()||!root.PVT_WORLD_CORE?.roadDistance)return;
 const layer=preview||model().vegetation();
 if((!preview&&!layer.length)||gl.isContextLost())return;
 let ctx=contexts.get(gl);
 if(ctx===null)return;
 const vao=ctx?.vao||gl.getExtension('OES_vertex_array_object');
 if(!vao){contexts.set(gl,null);return;}
 const old=gl.getParameter(vao.VERTEX_ARRAY_BINDING_OES),buf=gl.getParameter(gl.ARRAY_BUFFER_BINDING),program=gl.getParameter(gl.CURRENT_PROGRAM);
 const cull=gl.isEnabled(gl.CULL_FACE),depth=gl.isEnabled(gl.DEPTH_TEST),write=gl.getParameter(gl.DEPTH_WRITEMASK),blend=gl.isEnabled(gl.BLEND);
 try{
  if(!ctx){ctx=init(gl);contexts.set(gl,ctx);if(!ctx)return;}
  const {p,loc,batches,inst}=ctx,rank=root.PVT_GRAPHICS?.profile().rank??2;
  const cx=3*Math.round(opt.eye[0]/3),cz=3*Math.round(opt.eye[2]/3);
  const key=[cx,cz,rank,model().version(),root.PVT_STAGES?.version?.()].join('/');
  if(ctx.layer!==layer||ctx.key!==key){
   if(layer!==ctx.layer)ctx.map=preview?.map||unpack(layer);
   const sets=scatter(ctx.map,cx,cz,rank,root.PVT_WORLD_CORE,masks());
   for(const [j,b] of batches.entries()){
    b.n=sets[j].length/5;
    gl.bindBuffer(gl.ARRAY_BUFFER,b.instances);gl.bufferData(gl.ARRAY_BUFFER,sets[j],gl.DYNAMIC_DRAW);
   }
   ctx.key=key;ctx.layer=layer;
  }
  gl.useProgram(p);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.uniformMatrix4fv(loc.vp,false,opt.vp);gl.uniform3fv(loc.eye,opt.eye);gl.uniform3fv(loc.sun,opt.sun);gl.uniform1f(loc.day,opt.daylight);
  for(const [j,b] of batches.entries())if(b.n){
   vao.bindVertexArrayOES(b.v);gl.uniform1f(loc.kind,j);
   inst.drawArraysInstancedANGLE(gl.TRIANGLES,0,b.count,b.n);
  }
 }catch(e){contexts.set(gl,null);console.warn('Vegetação desativada',e);}
 finally{
  vao.bindVertexArrayOES(old);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.useProgram(program);
  if(cull)gl.enable(gl.CULL_FACE);if(!depth)gl.disable(gl.DEPTH_TEST);if(blend)gl.enable(gl.BLEND);gl.depthMask(write);
 }
}
root.PVT_VEGETATION=Object.freeze({validate,brush,draw,setVisible(value){enabled=!!value;},stamp,pack,unpack,anchor,scatter,leaves,vertex,fragment,masks});
})(globalThis);

/* Audited local scene overlay. Original model data is immutable. */
(function(root){'use strict';const FORMAT='PVT_MAPPING/1',KEY='pvt-mapping-v1',clone=x=>JSON.parse(JSON.stringify(x)),stages={includes:id=>id==='none'||(root.PVT_STAGES?.ids()||['main','secondary']).includes(id)};let vegetation=Object.freeze([]);function setVegetation(value){const a=root.PVT_VEGETATION.validate(value);if(pending||a.length===vegetation.length&&a.every((v,i)=>vegetation[i]===v))return false;begin();vegetation=a;touch();return commit();}let patches={},added=[],version=0,serial=0,historyVersion=0,history=[],future=[],pending=null,saved=true,error='',cache=null,previewCacheIndices=null,previews=new Map(),previewVersion=0;
 const original=[...(root.TAISKAR_PVT_DATA?.instances||[]),...(root.TAISKAR_PVT_RAVE_DATA?.instances||[])],originals=new Map(original.map(o=>[o.id,o]));
 const spec=key=>root.PVT_NPC_CATALOG?.get(key)||root.PVT_SPEAKER_CATALOG?.get(key);const speakerKind=key=>spec(key)?.kind||(key==='pvt_rave_funktion_sub'?'sub':key==='pvt_rave_funktion_top'?'top':key==='pvt_rave_linearray'?'array':null);
 const canMorph=o=>(/pink-|projection-|family-tent-|stall-/.test(o.id)||/flower|bonnet|chord|dna|mandala|tent_|shelter_/.test(o.key))&&!speakerKind(o.key);
 function metadata(o){const kind=speakerKind(o.key),locked=(!o.id.startsWith('rave:')&&!o.id.startsWith('mapping:'))||o.zone==='sky';return{npc:!!spec(o.key)?.npc,stageBindable:!spec(o.key)?.npc&&!!spec(o.key)&&!spec(o.key).kind||['pvt_rave_transcendental','pvt_rave_darkpsy_facade','pvt_rave_riser','pvt_rave_dj','pvt_rave_booth','pvt_rave_main_canopy','pvt_rave_second_canopy','pvt_rave_array_rig'].includes(o.key),kind,locked,reason:locked?'Base nativa com colisão consolidada, céu ou infraestrutura protegida.':'',morph:canMorph(o),stage:spec(o.key)?'none':o.id.includes('secondary')||kind==='array'?'secondary':'main',band:spec(o.key)?.defaultBand||(kind==='sub'?'sub':'both'),category:spec(o.key)?(spec(o.key).kind?'Som · ':'')+spec(o.key).family:kind?'Som':/canopy/.test(o.key)?'Tendas consolidadas':/tent|shelter/.test(o.key)?'Camping e feira':canMorph(o)?'Decoração':'Estruturas'};}
 const templates=new Map();for(const o of [...(root.PVT_MAP_TEMPLATES||original),...(root.PVT_SPEAKER_CATALOG?.templates||[]),...(root.PVT_NPC_CATALOG?.templates||[]),...(root.PVT_ASSET_LIBRARY?.templates?.()||[])]){const m=metadata(o);if(!m.locked&&!templates.has(o.key))templates.set(o.key,{...clone(o),meta:m});}
 const names={"pvt_rave_transcendental": "Palco principal · fachada", "pvt_rave_dj": "Cabine de DJ", "pvt_rave_main_canopy": "Tenda principal · completa", "pvt_rave_riser": "Tablado de palco", "pvt_rave_second_canopy": "Tenda secundária · completa", "pvt_rave_linearray": "Line array · médios e agudos", "pvt_rave_shelter_botanical": "Abrigo botânico", "pvt_rave_diamond_table": "Mesa", "pvt_rave_diamond_chair": "Cadeira", "pvt_rave_shelter_cosmic": "Abrigo cósmico", "pvt_rave_tent_nike": "Barraca Nike", "pvt_rave_tent_oakley": "Barraca Oakley", "pvt_rave_tent_mandala": "Barraca mandala", "pvt_rave_tent_prismatic": "Barraca prismática", "pvt_rave_flower": "Geometria · flor", "pvt_rave_bonnet": "Geometria · dobra", "pvt_rave_chord": "Geometria · cordas", "pvt_rave_dna": "Geometria · hélice DNA", "pvt_rave_carpet": "Mandala de chão", "pvt_rave_booth": "Base da cabine", "pvt_rave_array_rig": "Estrutura de sustentação dos arrays", "pvt_rave_darkpsy_facade": "Palco secundário · fachada darkpsy", "pvt_rave_funktion_sub": "Funktion-One · subwoofer", "pvt_rave_funktion_top": "Funktion-One · médios e tweeter", "pvt_rave_mandala": "Mandala · projeção"};
 function name(key){return spec(key)?.name||names[key]||key;}
 function registerTemplates(rows){let dirty=false;for(const o of rows){if(!spec(o.key)||templates.has(o.key))continue;const m=metadata(o);templates.set(o.key,{...clone(o),meta:m});dirty=true;}if(dirty){version++;cache=null;previewCacheIndices=null;}}
 function catalog(){return [...templates.values()].filter(o=>!!spec(o.key)&&!root.PVT_ASSET_LIBRARY?.isRetired?.(o.key)).map(o=>({key:o.key,name:name(o.key),category:o.meta.category,morph:o.meta.morph,speaker:o.meta.kind,band:o.meta.band,bounds:clone(o.bounds)}));}
 function defaultStereo(o,stage=metadata(o).stage){if(speakerKind(o.key)==='sub')return 'mono';const s=root.PVT_STAGES?.get(stage),side=stage==='main'&&!root.PVT_MAPS?.large()?-(o.z+20):stage==='secondary'&&!root.PVT_MAPS?.large()?o.x-17:s?((o.x-s.soundX)*Math.cos(s.heading)-(o.z-s.soundZ)*Math.sin(s.heading)):0;return Math.abs(side)<.6?'mono':side>0?'left':'right';}
 function initial(o){return{pitch:0,roll:0,enabled:true,level:100,stereo:speakerKind(o.key)?defaultStereo(o):'mono',x:o.x,y:o.y,z:o.z,heading:o.heading||0,scale:o.scale||1,hidden:false,stage:root.PVT_STAGES&&!root.PVT_STAGES.get(metadata(o).stage)?'none':metadata(o).stage,band:metadata(o).band,animation:'original',speed:50,morph:0};}
 function touch(){version++;cache=null;previewCacheIndices=null;saved=false;}
 const runtimeFields=new Set(['x','y','z','heading','pitch','roll','scale','hidden','animation','speed','morph','stage','band','stereo','enabled','level']);
 function effectivePatch(id){const out={...(patches[id]||{})};for(const rows of previews.values()){const patch=rows.get(id);if(patch)Object.assign(out,patch);}return out;}
 function hasEffectivePatch(id){if(patches[id])return true;for(const rows of previews.values())if(rows.has(id))return true;return false;}
 function sameRows(a,b){if(!a||a.size!==b.size)return false;for(const[id,p]of a){const q=b.get(id);if(!q||Object.keys(p).length!==Object.keys(q).length)return false;for(const k of Object.keys(p))if(p[k]!==q[k])return false;}return true;}
 function samePatch(a,b){if(!a||!b)return a===b;const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>a[k]===b[k]);}
 function acousticSignature(id){const o=source(id);if(!o||!speakerKind(o.key))return null;const p={...initial(o),...(patches[id]||{})};for(const rows of previews.values()){const overlay=rows.get(id);if(overlay)Object.assign(p,overlay);}if(p.hidden)return null;if(root.PVT_STAGES?.isDeleted?.(p.stage))p.stage='none';return[o.id,o.key,speakerKind(o.key),p.x,p.y,p.z,p.heading,p.pitch,p.roll,p.scale,p.stage,p.band,p.stereo,p.enabled,p.level];}
 function sameSignature(a,b){if(a===b)return true;if(!a||!b||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
 function updatePreviewCache(ids){if(!cache)return;if(!previewCacheIndices)previewCacheIndices=new Map(cache.map((o,i)=>[o.id,i]));for(const id of ids){const index=previewCacheIndices.get(id);if(index!==undefined)cache[index]=get(id);}}
 function previewState(token,entries){if(token===undefined||token===null||!Array.isArray(entries))throw Error('Prévia de mapping inválida.');const next=new Map();for(const row of entries){if(!row||typeof row.id!=='string'||!row.patch||typeof row.patch!=='object'||Array.isArray(row.patch)||Object.keys(row.patch).some(k=>!runtimeFields.has(k)))throw Error('Alvo de mapping inválido.');const o=source(row.id);if(!o||metadata(o).locked)throw Error('Objeto protegido ou inexistente.');const checked=validPatch(o,row.patch),patch=Object.fromEntries(Object.keys(row.patch).map(k=>[k,checked[k]]));next.set(row.id,{...(next.get(row.id)||{}),...patch});}const old=previews.get(token);if(sameRows(old,next))return false;const affected=new Set([...(old?.keys()||[]),...next.keys()]),beforePatch=new Map([...affected].map(id=>[id,effectivePatch(id)])),beforeAudio=new Map([...affected].map(id=>[id,acousticSignature(id)])),hadAcousticBaseline=acousticSeen===version+':'+previewVersion;if(next.size)previews.set(token,next);else previews.delete(token);let acousticChanged=false,renderChanged=[];for(const id of affected){const afterPatch=effectivePatch(id);if(!samePatch(beforePatch.get(id),afterPatch)){renderRows.delete(id);renderChanged.push(id);}const signature=acousticSignature(id);if(!sameSignature(signature,beforeAudio.get(id)))acousticChanged=true;}previewVersion++;if(acousticChanged)acousticRevision++;if(hadAcousticBaseline)acousticSeen=version+':'+previewVersion;updatePreviewCache(renderChanged);if(!previews.size)previewCacheIndices=null;return true;}
 function state(){return{format:FORMAT,patches:clone(patches),added:clone(added),serial,...(vegetation.length?{vegetation:vegetation.slice()}:{})};}
 let addedLookup=null;
 function restore(s){vegetation=root.PVT_VEGETATION.validate(s.vegetation);patches=clone(s.patches);added=clone(s.added);addedLookup=null;serial=s.serial;touch();}
 function begin(){if(!pending)pending=state();}
 function commit(){if(!pending)return false;const before=pending;pending=null;if(JSON.stringify(before)===JSON.stringify(state()))return false;history.push(before);historyVersion++;if(history.length>100)history.shift();future=[];return true;}
 function cancel(){if(!pending)return false;const old=pending;pending=null;restore(old);return true;}
 function source(id){const native=originals.get(id);if(native)return native;if(!addedLookup)addedLookup=new Map(added.map(o=>[o.id,o]));return addedLookup.get(id);}
 function authoredGet(id){const o=source(id);return o?{...clone(o),...initial(o),...clone(patches[id]||{}),meta:metadata(o),...(root.PVT_STAGES?.isDeleted?.(patches[id]?.stage)?{stage:'none'}:{})}:null;}
 function get(id){if(!previews.size)return authoredGet(id);const o=source(id);if(!o)return null;const patch=effectivePatch(id);return{...clone(o),...initial(o),...patch,meta:metadata(o),...(root.PVT_STAGES?.isDeleted?.(patch.stage)?{stage:'none'}:{})};}
 function list(){if(!cache)cache=[...original,...added].map(o=>get(o.id));return cache;}
 function positionBounds(axis){return axis==='y'?[Math.min(-30,(root.PVT_WORLD_CORE?.heightRange?.[0]??-20)-10),root.PVT_MAPS?.maxY()||120]:[-(root.PVT_MAPS?.limit()||125),root.PVT_MAPS?.limit()||125];}
 function validPatch(o,p,preserveBaseY=true){if(root.PVT_STAGES?.isDeleted?.(p.stage))p={...p,stage:'none'};const base=initial(o),out={};for(const[k,v]of Object.entries(p)){if(['x','y','z','heading','pitch','roll','scale','speed','morph','level'].includes(k)){if(!Number.isFinite(v))throw Error('Coordenada ou intensidade inválida.');const bounds=k==='scale'?[.02,200]:['heading','pitch','roll'].includes(k)?[-Math.PI*100,Math.PI*100]:['speed','morph','level'].includes(k)?[0,100]:positionBounds(k);if((v<bounds[0]||v>bounds[1])&&!(preserveBaseY&&k==='y'&&v===o.y&&Math.abs(v)<=(root.PVT_MAPS?.maxY()||120)))throw Error('Valor fora dos limites do mapa.');if(k==='morph'&&v&&!canMorph(o))throw Error('Morph disponível apenas em objetos decorativos.');out[k]=v;}else if(k==='enabled'&&typeof v==='boolean')out[k]=v;else if(k==='hidden'&&typeof v==='boolean')out[k]=v;else if(k==='stage'&&stages.includes(v)&&(speakerKind(o.key)||metadata(o).stageBindable||canMorph(o)||o.key==='pvt_rave_transcendental'||o.key==='pvt_rave_darkpsy_facade'||v===base.stage))out[k]=v;else if(k==='band'&&(spec(o.key)?spec(o.key).allowedBands.includes(v):speakerKind(o.key)?(speakerKind(o.key)==='sub'?v==='sub':['both','mid','high'].includes(v)):v===base.band))out[k]=v;else if(k==='stereo'&&['left','right','mono'].includes(v)&&(speakerKind(o.key)==='sub'?v==='mono':speakerKind(o.key)||v===base.stereo))out[k]=v;else if(k==='customName'&&typeof v==='string'&&v.trim().length<=60&&!/[\x00-\x1f]/.test(v))out[k]=v.trim();else if(k==='animation'&&['original','off','spin','float'].includes(v)&&(v==='original'||v==='off'||canMorph(o)))out[k]=v;else throw Error('Propriedade não auditada: '+k);}if(!Object.hasOwn(p,'stereo')&&speakerKind(o.key)&&!originals.has(o.id))out.stereo=defaultStereo({...o,...out},out.stage??base.stage);return{...base,...out};}
 function update(id,patch,transaction=true){const o=source(id);if(!o||metadata(o).locked)throw Error('Objeto protegido ou inexistente.');const checked=validPatch(o,{...(patches[id]||{}),...patch});if(transaction)begin();patches[id]=checked;touch();if(transaction)commit();return get(id);}
 function group(ids,operation,transaction=true,original=null){const rows=original||[...new Set(ids)].map(get).filter(Boolean);if(!rows.length||rows.some(o=>o.meta.locked))throw Error('Seleção contém objeto protegido.');if(operation.patch?.hidden===false){const selected=new Set(rows.map(o=>o.id)),sources=[...original,...added].filter(o=>speakerKind(o.key)&&(!patches[o.id]?.hidden||selected.has(o.id)));if(sources.length>128||sourceCost(sources)>256)throw Error('Objetos restaurados excedem o limite de emissores.');}const pivot=operation.pivot||[0,1,2].map(k=>rows.reduce((n,o)=>n+o[['x','y','z'][k]],0)/rows.length),patchesNext=[];for(const o of rows){let patch;if(operation.move){const d=operation.move;patch={x:o.x+d[0],y:o.y+d[1],z:o.z+d[2]};}else if(operation.rotate){if(!root.PVT_TRANSFORM)throw Error('Transformação indisponível.');const {axis,angle}=operation.rotate,r={heading:axis==='y'?angle:0,pitch:axis==='x'?angle:0,roll:axis==='z'?angle:0},v=root.PVT_TRANSFORM.vector(r,[o.x-pivot[0],o.y-pivot[1],o.z-pivot[2]]);patch={x:pivot[0]+v[0],y:pivot[1]+v[1],z:pivot[2]+v[2],...root.PVT_TRANSFORM.rotate(o,axis,angle)};}else if(operation.scale!==undefined){const f=operation.scale;if(!Number.isFinite(f)||f<=0)throw Error('Escala de grupo inválida.');patch={x:pivot[0]+(o.x-pivot[0])*f,y:pivot[1]+(o.y-pivot[1])*f,z:pivot[2]+(o.z-pivot[2])*f,scale:o.scale*f};}else patch=operation.patch||{};validPatch(source(o.id),{...(patches[o.id]||{}),...patch});patchesNext.push([o.id,patch]);}if(transaction)begin();try{for(const[id,patch]of patchesNext)update(id,patch,false);if(transaction)commit();}catch(e){if(transaction)cancel();throw e;}return rows.map(o=>get(o.id));}
 function sourceCost(items){return items.reduce((n,o)=>n+(spec(o.key)?.mouths.length??(speakerKind(o.key)==='array'?10:speakerKind(o.key)==='top'?3:speakerKind(o.key)==='sub'?1:0)),0);}
 function reserveIds(count){if(!Number.isSafeInteger(serial)||!Number.isSafeInteger(serial+count))throw Error('Identificador de objeto fora dos limites.');}
 function add(key,point,finish=true){reserveIds(1);const t=templates.get(key);if(!t)throw Error('Modelo fora do catálogo auditado.');if(added.length>=160)throw Error('Limite de 160 objetos adicionais.');const id='mapping:'+(serial+1),o={...clone(t),id,x:point.x,y:point.y,z:point.z};delete o.meta;const checked=validPatch(o,{x:o.x,y:o.y,z:o.z},false);if(speakerKind(key)&&sourceCost([...speakers(),o])>256)throw Error('Limite de 256 bocas de emissão visual.');if(speakerKind(key)&&speakers().length>=128)throw Error('Limite de 128 caixas de som.');begin();serial++;added.push(o);addedLookup=null;try{patches[id]=checked;touch();if(finish)commit();return get(id);}catch(e){cancel();throw e;}}

 function budget(){return{objects:160-added.length,speakers:128-speakers().length,mouths:256-sourceCost(speakers())};}
 function assemblyInfo(value){if(value===undefined)return undefined;if(!value||typeof value!=='object'||!/^system:[1-9]\d*$/.test(value.id)||!root.PVT_SOUND_SYSTEMS?.get(value.layoutId)||!Number.isInteger(value.index)||value.index<0||value.index>=100)throw Error('Vínculo de sistema inválido.');return{id:value.id,layoutId:value.layoutId,index:value.index};}
 function addAssembly(items,{layoutId}={}){
  if(pending)throw Error('Conclua a edição em curso antes de inserir um sistema.');
  const layout=root.PVT_SOUND_SYSTEMS?.get(layoutId);if(!layout||!Array.isArray(items)||items.length!==layout.objects)throw Error('Sistema incompleto ou inválido.');
  const available=budget();if(items.length>available.objects)throw Error('Limite de objetos adicionais.');
  reserveIds(items.length);const next=[],nextPatches={},assembly='system:'+(serial+1);
  for(let index=0;index<items.length;index++){
   const item=items[index],t=templates.get(item.key);if(!t||item.key!==layout.items[index].key)throw Error('Modelo fora da receita auditada.');
   const o={...clone(t),id:'mapping:'+(serial+index+1),x:item.x,y:item.y,z:item.z,assembly:assemblyInfo({id:assembly,layoutId,index})};delete o.meta;
   const m=metadata(o),patch={x:item.x,y:item.y,z:item.z,heading:item.heading,scale:item.scale};
   if(m.kind||m.stageBindable)patch.stage=item.stage;
   if(m.kind){patch.band=item.band;patch.stereo=item.stereo;}
   nextPatches[o.id]=validPatch(o,patch);next.push(o);
  }
  if(next.filter(o=>speakerKind(o.key)).length>available.speakers)throw Error('Limite de caixas de som.');
  if(sourceCost(next)>available.mouths)throw Error('Limite de bocas acústicas/visuais.');
  begin();try{added.push(...next);addedLookup=null;Object.assign(patches,nextPatches);serial+=next.length;touch();commit();}catch(error){cancel();throw error;}
  return{id:assembly,layoutId,items:next.map(o=>get(o.id))};
 }
 function assemblyMembers(id){const o=source(id),group=o?.assembly?.id;return group?list().filter(v=>v.assembly?.id===group&&!v.hidden):[];}
 function duplicate(id,finish=true){const o=get(id);if(!o||o.meta.locked)throw Error('Seleção protegida.');const owned=!pending;try{const n=add(o.key,{x:Math.max(-(root.PVT_MAPS?.limit()||125),Math.min(root.PVT_MAPS?.limit()||125,o.x+2)),y:o.y,z:o.z},false);update(n.id,{heading:o.heading,pitch:o.pitch,roll:o.roll,scale:o.scale,...(o.meta.kind||o.meta.stageBindable||o.meta.morph||['pvt_rave_transcendental','pvt_rave_darkpsy_facade'].includes(o.key)?{stage:o.stage}:{}),...(o.meta.kind?{band:o.band,stereo:o.stereo,enabled:o.enabled,level:o.level}:{}),...(o.meta.morph||o.meta.npc?{morph:o.morph,speed:o.speed,animation:o.animation}:{})},false);if(finish)commit();return get(n.id);}catch(error){if(owned)cancel();throw error;}}
 function duplicateMany(ids){
  begin();try{const rows=ids.map(id=>duplicate(id,false));commit();return rows;}
  catch(error){cancel();throw error;}
 }
 function copyRows(ids){return ids.map(get).filter(o=>o&&!o.meta.locked&&!o.hidden);}
 function pasteRows(rows,offset){
  if(!rows.length)throw Error('Copie objetos primeiro.');
  begin();try{
   const copies=rows.map(o=>{
    const n=add(o.key,{x:o.x+offset,y:o.y,z:o.z+offset},false),patch={x:n.x,y:n.y,z:n.z};
    for(const key of ['heading','pitch','roll','scale','stage','band','stereo','enabled','level','animation','speed','morph'])if(o[key]!==undefined)patch[key]=o[key];
    return update(n.id,patch,false);
   });
   commit();return copies;
  }catch(error){cancel();throw error;}
 }
 function remove(id){return update(id,{hidden:true});}
 function detachStage(id){let dirty=false;const clean=s=>{for(const p of Object.values(s?.patches||{}))if(p.stage===id){p.stage='none';dirty=true;}};clean({patches});for(const s of [...history,...future])clean(s);clean(pending);if(dirty)touch();return dirty;}
 function undo(){cancel();if(!history.length)return false;historyVersion++;future.push(state());restore(history.pop());return true;}
 function redo(){cancel();if(!future.length)return false;historyVersion++;history.push(state());restore(future.pop());return true;}
 function validate(s){if(!s||s.format!==FORMAT||!s.patches||!Array.isArray(s.added)||s.added.length>160)throw Error('Mapping inválido.');const ids=new Set(original.map(o=>o.id)),extras=s.added.map(a=>{const t=templates.get(a.key);if(!t||typeof a.id!=='string'||!/^mapping:\d+$/.test(a.id)||!Number.isSafeInteger(Number(a.id.slice(8)))||ids.has(a.id))throw Error('Objeto externo, duplicado ou inválido.');ids.add(a.id);for(const k of ['x','y','z']){const[lo,hi]=positionBounds(k),minimum=k==='y'?Math.min(lo,-hi):lo;if(!Number.isFinite(a[k])||a[k]<minimum||a[k]>hi)throw Error('Posição inválida.');}return{...clone(t),meta:undefined,id:a.id,x:a.x,y:a.y,z:a.z,...(a.assembly?{assembly:assemblyInfo(a.assembly)}:{})};});const all=new Map([...original,...extras].map(o=>[o.id,o])),next={};if(Object.keys(s.patches).length>original.length+160)throw Error('Excesso de alterações.');for(const[id,p]of Object.entries(s.patches)){const o=all.get(id);if(!o||metadata(o).locked)throw Error('Alteração de objeto protegido.');next[id]=validPatch(o,p);}if([...all.values()].filter(o=>speakerKind(o.key)&&!next[o.id]?.hidden).length>128)throw Error('Excesso de caixas de som.');if(sourceCost([...all.values()].filter(o=>!next[o.id]?.hidden))>256)throw Error('Excesso de emissores visuais.');const layer=root.PVT_VEGETATION.validate(s.vegetation);const output={...(layer.length?{vegetation:layer}:{}),format:FORMAT,patches:next,added:extras,serial:Math.max(0,...extras.map(o=>Number(o.id.slice(8))))};for(const old of root.PVT_WORLD_CORE?.skyReplacesMapping||[]){const retiredId=/^mapping:[1-9]\d*$/.test(old.id)?Number(old.id.slice(8)):0;if(Number.isSafeInteger(retiredId))output.serial=Math.max(output.serial,retiredId);const at=output.added.findIndex(o=>o.id===old.id&&o.key===old.key);if(at>=0){output.added.splice(at,1);delete output.patches[old.id];}}return output;}
 function importProfile(s){const checked=validate(s);begin();restore(checked);commit();}
 function save(storage=(root.PVT_MAP_STORAGE||root.localStorage)){if(!storage)throw Error('Armazenamento indisponível. Exporte o mapping.');storage.setItem(KEY,JSON.stringify(state()));saved=true;return true;}
 function load(storage=(root.PVT_MAP_STORAGE||root.localStorage)){const raw=storage?.getItem(KEY);if(!raw)return false;const checked=validate(JSON.parse(raw));restore(checked);saved=true;history=[];future=[];return true;}
 let renderRevision=-1,renderStageRevision=-1,renderPreviewRevision=0;const renderRows=new Map();
 function renderSnapshot(id){if(typeof root.PVT_STAGES?.version!=='function')return get(id);const stageRevision=root.PVT_STAGES.version();if(renderRevision!==version||renderStageRevision!==stageRevision){renderRows.clear();renderRevision=version;renderStageRevision=stageRevision;}if(!previews.size&&renderPreviewRevision!==previewVersion){renderRows.clear();renderPreviewRevision=previewVersion;}if(!renderRows.has(id))renderRows.set(id,get(id));return renderRows.get(id);}
 function render(items,time=0,includeAdded=true){const seen=new Set(),out=[];for(const item of items){const o=renderSnapshot(item.id);if(!o||o.hidden)continue;seen.add(o.id);const fx=previews.size?(hasEffectivePatch(o.id)?effectivePatch(o.id):null):patches[o.id],base=source(o.id);let p=fx?{...item,...o}:{...item};if(fx&&o.animation==='original'){const index=root.TAISKAR_PVT_RAVE_DATA.instances.findIndex(v=>v.id===o.id),phase=(index<0?Number(o.id.slice(8))||0:index)*.713,t=time*(o.speed/50);p.heading=o.heading;p.y=o.y;if(base.motion&&base.motion!=='membrane'){p.y+=.35*Math.sin(t*.23+phase);p.heading+=t*(base.motion==='helix'?.11:.035);}}if(o.animation==='spin')p.heading+=time*o.speed/100*.7;if(o.animation==='float')p.y+=Math.sin(time*o.speed/100*2)*.45;p.mappingMorph=o.meta.morph?o.morph/100:0;p.mappingTime=o.animation==='off'?0:time*(o.speed/50);out.push(p);}if(includeAdded)for(const o of list())if(o.id.startsWith('mapping:')&&!seen.has(o.id)&&!o.hidden)out.push(...render([o],time,false));return out;}
 function speakers(stage){return list().filter(o=>o.meta.kind&&!o.hidden&&(!stage||o.stage===stage));}
 // Acoustic consumers depend on effective cabinets, not names or decorative/UI edits.
 let acousticSeen='',acousticStamp='',acousticRevision=0;
 function acousticVersion(){const seen=version+':'+previewVersion;if(acousticSeen!==seen){const next=JSON.stringify(speakers().map(o=>[o.id,o.key,o.meta.kind,o.x,o.y,o.z,o.heading,o.pitch,o.roll,o.scale,o.stage,o.band,o.stereo,o.enabled,o.level]));if(next!==acousticStamp){acousticStamp=next;acousticRevision++;}acousticSeen=seen;}return acousticRevision;}
 function speakerChanged(){if(!previews.size)return added.some(o=>speakerKind(o.key)&&!patches[o.id]?.hidden)||Object.entries(patches).some(([id,p])=>{const o=originals.get(id);if(!o||!speakerKind(o.key))return false;const b=initial(o);return ['x','y','z','heading','pitch','roll','scale','hidden','stage','band'].some(k=>p[k]!==b[k]);});if(added.some(o=>speakerKind(o.key)&&!get(o.id)?.hidden))return true;const ids=new Set([...Object.keys(patches),...[...previews.values()].flatMap(rows=>[...rows.keys()])]);for(const id of ids){const o=originals.get(id);if(!o||!speakerKind(o.key))continue;const base=initial(o),current={...base,...effectivePatch(id)};if(['x','y','z','heading','pitch','roll','scale','hidden','stage','band'].some(k=>current[k]!==base[k]))return true;}return false;}
 function transformPoint(id,point){const b=originals.get(id),o=get(id);if(!b||!o)return point;if(root.PVT_TRANSFORM)return root.PVT_TRANSFORM.point(o,root.PVT_TRANSFORM.local({...b,heading:b.heading||0,scale:b.scale||1},point));const dx=point[0]-b.x,dz=point[2]-b.z,a=o.heading-(b.heading||0),c=Math.cos(a),s=Math.sin(a),scale=o.scale/(b.scale||1);return[o.x+(dx*c+dz*s)*scale,o.y+(point[1]-b.y)*scale,o.z+(dz*c-dx*s)*scale];}
 function poles(){const out=[],base=root.TAISKAR_PVT_RAVE_DATA.poles;for(const [i,p]of base.entries()){if(i<8&&root.PVT_CANOPY_CLEARANCE?.hiddenPole('pvt_rave_main_canopy',i))continue;const id=i<8?'rave:main-canopy':i<14?'rave:secondary-canopy':'rave:array-suspension',o=get(id);if(o?.hidden)continue;const q=transformPoint(id,[p.x,source(id)?.y||0,p.z]);out.push({x:q[0],z:q[2],r:p.r*(o?.scale/(source(id)?.scale||1)||1),owner:id});}for(const o of list().filter(o=>o.id.startsWith('mapping:')&&!o.hidden&&/canopy/.test(o.key))){const main=o.key==='pvt_rave_main_canopy',b=templates.get(o.key);if(!b)continue;for(const [index,p]of (root.PVT_MAP_COLLISION_SEED?.poles||base).slice(main?0:8,main?8:14).entries()){if(root.PVT_CANOPY_CLEARANCE?.hiddenPole(o.key,index))continue;const dx=p.x-b.x,dz=p.z-b.z,a=o.heading-(b.heading||0),c=Math.cos(a),sn=Math.sin(a),scale=o.scale/(b.scale||1);const pos=root.PVT_TRANSFORM?root.PVT_TRANSFORM.point(o,root.PVT_TRANSFORM.local({...b,heading:b.heading||0,scale:b.scale||1},[p.x,b.y||0,p.z])):[o.x+(dx*c+dz*sn)*scale,o.y,o.z+(dz*c-dx*sn)*scale];out.push({x:pos[0],z:pos[2],r:p.r*scale,owner:o.id});}}return out;}
 function collides(x,z,r=.45,feet,height=1.7){if(Number.isFinite(feet)&&root.PVT_WALKABLE)return root.PVT_WALKABLE.blocked(x,z,r,feet,height);for(const p of poles())if(Math.hypot(x-p.x,z-p.z)<p.r+r)return true;
  const solidIds=new Set((root.PVT_MAP_COLLISION_SEED?.solids||root.TAISKAR_PVT_RAVE_DATA.solids).map(o=>o.id));for(const o of list()){if(o.hidden||spec(o.key)?.collision===false||!o.bounds||!solidIds.has(o.id)&&!spec(o.key)&&!(o.id.startsWith('mapping:')&&solidIds.has(templates.get(o.key)?.id)))continue;if(/carpet|pink|projection|canopy|sky/.test(o.key))continue;const c=Math.cos(o.heading),s=Math.sin(o.heading),dx=x-o.x,dz=z-o.z,lx=(dx*c-dz*s)/o.scale,lz=(dx*s+dz*c)/o.scale;if(root.PVT_TRANSFORM&&(o.pitch||o.roll)){const pts=[];for(let i=0;i<8;i++)pts.push(root.PVT_TRANSFORM.point(o,[o.bounds[i&1?1:0][0],o.bounds[i&2?1:0][1],o.bounds[i&4?1:0][2]]));if(x>=Math.min(...pts.map(p=>p[0]))-r&&x<=Math.max(...pts.map(p=>p[0]))+r&&z>=Math.min(...pts.map(p=>p[2]))-r&&z<=Math.max(...pts.map(p=>p[2]))+r)return true;continue;}if(lx>=o.bounds[0][0]-r/o.scale&&lx<=o.bounds[1][0]+r/o.scale&&lz>=o.bounds[0][2]-r/o.scale&&lz<=o.bounds[1][2]+r/o.scale)return true;}return false;}
 function cameraEye(eye,look){
  const solids=new Set((root.PVT_MAP_COLLISION_SEED?.solids||root.TAISKAR_PVT_RAVE_DATA.solids).map(o=>o.id)),items=list();
  const hall=root.PVT_MAPS?.current?.()?.id==='map-scar-rave-oficial-v1'&&items.find(o=>o.id==='mapping:2'&&o.key==='pvt_tendas_cripta_eclipse'&&!o.hidden);
  const hit=hall?root.PVT_WALKABLE?.cameraHit?.(hall,eye,look):null;
  const distance=hit!=null&&hit<1?Math.hypot(...eye.map((v,k)=>v-look[k])):0;
  const precise=distance?Math.max(.05,hit-.20/distance):1;
  const clip=u=>look.map((v,k)=>v+(eye[k]-v)*u);
  for(let i=1;i<=24;i++){
   const t=i/24,q=clip(t);
   for(const o of items){
    if((o===hall&&hit!=null)||o.hidden||spec(o.key)?.collision===false||!o.bounds||!solids.has(o.id)&&!spec(o.key)&&!(o.id.startsWith('mapping:')&&solids.has(templates.get(o.key)?.id))||/carpet|pink|projection|canopy|sky/.test(o.key))continue;
    const c=Math.cos(o.heading),s=Math.sin(o.heading),dx=q[0]-o.x,dz=q[2]-o.z,p=root.PVT_TRANSFORM?root.PVT_TRANSFORM.local(o,q):[(dx*c-dz*s)/o.scale,(q[1]-o.y)/o.scale,(dx*s+dz*c)/o.scale];
    if(p.every((v,k)=>v>o.bounds[0][k]+.02&&v<o.bounds[1][k]-.02))return clip(Math.min(precise,Math.max(.1,t-.07)));
   }
  }
  return precise<1?clip(precise):eye;
 }
 function reset(){begin();vegetation=Object.freeze([]);patches={};added=[];addedLookup=null;touch();commit();}
 root.PVT_MAPPING=Object.freeze({name,catalog,registerTemplates,metadata,list,get,authoredGet,validateRuntimePatch(id,patch){if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!runtimeFields.has(k)))throw Error('Prévia de mapping fora dos campos permitidos.');const o=source(id);if(!o||metadata(o).locked)throw Error('Objeto protegido ou inexistente.');const checked=validPatch(o,patch);return Object.fromEntries(Object.keys(patch).map(k=>[k,checked[k]]));},update,group,add,addAssembly,assemblyMembers,budget,duplicate,duplicateMany,copyRows,pasteRows,remove,detachStage,undo,redo,begin,commit,cancel,preview:previewState,setOverlay:previewState,clearOverlay(token){return previewState(token,[]);},render,speakers,acousticVersion,speakerChanged,transformPoint,poles,collides,cameraEye,inTransaction:()=>!!pending,historyVersion:()=>historyVersion,vegetation:()=>vegetation,setVegetation,exportProfile:state,validateProfile:validate,importProfile,save,load,reset,version:()=>version,effectiveVersion:()=>version+':'+previewVersion,markSaved(expected){if(version===expected){saved=true;return true;}return false;},stats:()=>({version,saved,error,objects:list().length,added:added.length,undo:history.length,redo:future.length,speakers:speakers().length}),storageKey:root.PVT_MAPS?.key(KEY)||KEY});
 try{if(!root.PVT_ASSET_LIBRARY)load();}catch(e){error=e.message;}
})(globalThis);
