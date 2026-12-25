/* Terrain heatmap and world-space ray painting. A bounded sampler keeps audio/UI work responsive. */
(function(root){'use strict';const N=128,HALF=root.PVT_MAPS?.half()||128,STEP=HALF/64,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),norm=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function ray(e,canvas,eye,focus){const r=canvas.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width*2-1,ny=1-(e.clientY-r.top)/r.height*2,f=norm(focus.map((v,i)=>v-eye[i])),right=norm(cross(f,[0,1,0])),up=cross(right,f),k=Math.tan(.48);return{origin:eye.slice(),direction:norm(f.map((v,i)=>v+right[i]*nx*k*r.width/r.height+up[i]*ny*k))};}
 function hit(r,floor){if(!r)return null;let lo=0;for(let t=.25;t<=(root.PVT_MAPS?.large()?2100:650);t+=.5){const p=r.origin.map((v,i)=>v+r.direction[i]*t);if(Math.abs(p[0])<=HALF&&Math.abs(p[2])<=HALF&&p[1]<=floor(p[0],p[2])){let hi=t;for(let k=0;k<16;k++){const m=(lo+hi)/2,q=r.origin.map((v,i)=>v+r.direction[i]*m);if(q[1]>floor(q[0],q[2]))lo=m;else hi=m;}const q=r.origin.map((v,i)=>v+r.direction[i]*hi);return{x:q[0],y:q[1],z:q[2]};}lo=t;}return null;}
 function tint(main,secondary){const total=Math.max(0,main)+Math.max(0,secondary);if(!total)return[0,0,0,0];const balance=main/total,blend=1-Math.abs(balance*2-1);return[45+balance*135+blend*45,55+(1-balance)*125+blend*35,85+balance*115,Math.round(255*Math.min(1,total*4))];}
 let activeLayer=null;
 function create({gl,canvas,scene,audio=root.TAISKAR_PVT_AUDIO}){
  let selectedStage='all',palette={},paletteVersion=0;let fieldKey='',weights=null,weightReady=null,weightCount=0,lastFloor=null;let band='all',opacity=.40,visible=true,key='',cell=0,generation=0,completed=0,uploads=0,order=null,head=0,slot=0,pending=false,disposed=false;
  let blending=false,lastBlend=0,lastUpload=-Infinity;const target=new Uint8Array(N*N*4),display=new Float32Array(N*N*4);
  const bytes=new Uint8Array(N*N*4),front=new Uint8Array(bytes.length),inFlight=[],texture=gl.createTexture(),state={texture,half:HALF,opacity};
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,front);
  let cursor=null,view=null;
  function upload(){uploads++;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,N,gl.RGBA,gl.UNSIGNED_BYTE,front);}
  function versions(amounts){const field=[root.PVT_MAPS?.current?.()?.id,(root.PVT_MAPPING?.acousticVersion?.()??root.PVT_MAPPING?.version()),root.TAISKAR_ADM_PVT_ACOUSTICS.version(),...audio.stations.map(s=>[s.id,s.soundX,s.soundZ,s.heading,amounts[s.id]||0].join(',')),band,(root.PVT_STAGES?.acousticVersion?.()??root.PVT_STAGES?.version()),root.PVT_TERRAIN_ACOUSTICS?.epoch?.()].join(':');const paint=JSON.stringify([selectedStage,paletteVersion,audio.stations.map(s=>palette[s.id]||root.PVT_STAGES?.get(s.id)?.color||'#c499ff')]);return{field,key:field+'|'+paint};}
  function begin(next){
   if(next.field!==fieldKey||lastFloor!==scene.floor){fieldKey=next.field;lastFloor=scene.floor;weightCount=audio.stations.length;weights=new Float64Array(N*N*weightCount);weightReady=new Uint8Array(N*N);}
   key=next.key;cell=0;head=0;slot=0;generation++;pending=true;inFlight.length=0;bytes.fill(0);
   const center=cursor||{x:view?.focus[0]||0,z:view?.focus[2]||0},tiles=[];
   for(let z=0;z<16;z++)for(let x=0;x<16;x++)tiles.push({x,z,d:Math.hypot(x*8*STEP-HALF+4*STEP-center.x,z*8*STEP-HALF+4*STEP-center.z)});
   tiles.sort((a,b)=>a.d-b.d);order=new Uint16Array(N*N);let at=0;
   for(const tile of tiles)for(let z=0;z<8;z++)for(let x=0;x<8;x++)order[at++]=(tile.z*8+z)*N+tile.x*8+x;
  }
  function tick(budget=1.6,force=false){
   if(disposed||!visible&&!force)return;
   const now=root.performance.now();if(blending&&now-lastUpload>=1000/30){const dt=Math.max(0,Math.min(.10,(now-lastBlend)/1000)),a=1-Math.exp(-dt/.22);let moving=false;for(let i=0;i<front.length;i++){const d=target[i]-display[i];display[i]=Math.abs(d)<.35?target[i]:display[i]+d*a;front[i]=Math.round(display[i]);if(Math.abs(target[i]-display[i])>=.35)moving=true;}blending=moving;lastBlend=now;lastUpload=now;upload();}
   const amounts=(audio.spatialState?.()??audio.snapshot()).boost.amounts,next=versions(amounts);if(next.key!==key||lastFloor!==scene.floor)begin(next);if(cell===N*N)return;
   const start=root.performance.now(),playing=Object.fromEntries(audio.stations.map(s=>[s.id,true]));let attempts=0,count=0;
   while(cell<N*N&&attempts<128){
    if(attempts&&root.performance.now()-start>=budget)break;
    while(inFlight.length<64&&head<N*N)inFlight.push(order[head++]);if(!inFlight.length)break;if(slot>=inFlight.length)slot=0;
    const pixel=inFlight[slot],x=pixel%N,z=Math.floor(pixel/N),offset=pixel*weightCount;
    attempts++;if(!weightReady[pixel]){const q={x:x*STEP-HALF+STEP/2,z:z*STEP-HALF+STEP/2};q.y=scene.floor(q.x,q.z)+1.6;const values=audio.stations.map(s=>root.PVT_MAPPING_AUDIO.probe(s,q,amounts[s.id]||0,playing,{terrain:'strict'}));if(values.some(v=>v.terrainPending)){slot++;continue;}const gain=v=>Math.max(0,band==='all'?v.gain:band==='both'?Math.hypot(v.bands.mid||0,v.bands.high||0)*Math.SQRT1_2:v.bands[band]||0);for(let i=0;i<weightCount;i++)weights[offset+i]=gain(values[i]);weightReady[pixel]=1;}
    let color;
    {let total=0;color=[0,0,0,0];audio.stations.forEach((s,i)=>{const id=s.id,weight=selectedStage==='all'||selectedStage===id?weights[offset+i]:0,hex=palette[id]||root.PVT_STAGES?.get(id)?.color||'#c499ff';total+=weight;for(let k=0;k<3;k++)color[k]+=parseInt(hex.slice(1+k*2,3+k*2),16)*weight;});for(let k=0;k<3;k++)color[k]=total?color[k]/total:0;color[3]=Math.round(255*Math.min(1,total*4));}
    bytes.set(color,pixel*4);inFlight.splice(slot,1);cell++;count++;
   }
   pending=cell<N*N;if(!pending){completed=generation;target.set(bytes);blending=true;lastBlend=root.performance.now();}
  }
  // The terrain shader composites this texture on its own vertices. No second ground mesh.
  function draw(){}

 function ring(geo,x,z,r,color,alpha=.9){const width=.09;for(let i=0;i<64;i++){const a=i*Math.PI/32,b=(i+1)*Math.PI/32,point=(a,r)=>{const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;return[px,scene.floor(px,pz)+.20,pz];};geo.quad(point(a,r-width),point(a,r+width),point(b,r+width),point(b,r-width),color,alpha);}}
 function stageColor(id){const color=root.PVT_STAGES?.get(id)?.color;return color?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255):id==='main'?[.82,.52,1]:[.35,.94,.84];}function overlay(geo,brush){if(!visible)return;for(const s of root.PVT_MAPPING.speakers()){ring(geo,s.x,s.z,.65,stageColor(s.stage),.9);}cursor=brush?.cursor;if(cursor){const color=brush.type==='blend'?[1,.8,.45]:brush.type==='erase'?[1,1,1]:stageColor(brush.type.includes('|')?brush.type.split('|')[1]:brush.type.startsWith('main')?'main':'secondary');ring(geo,cursor.x,cursor.z,brush.radius,color);if(brush.feather)ring(geo,cursor.x,cursor.z,brush.radius+brush.feather,color,.40);}}
 const api={tick,draw,overlay,view:(eye,focus)=>view={eye,focus},pick:e=>view?hit(ray(e,canvas,view.eye,view.focus),(x,z)=>scene.floor(x,z)):null,configure(options){if(typeof options.stage==='string')selectedStage=options.stage;if(options.colors&&typeof options.colors==='object'){palette=Object.fromEntries(Object.entries(options.colors).filter(([id,color])=>/^#[0-9a-f]{6}$/i.test(color)));paletteVersion++;}if(['all','both','sub','mid','high'].includes(options.band))band=options.band;if(Number.isFinite(options.opacity))opacity=clamp(options.opacity,0,.8);if(options.visible!==undefined)visible=!!options.visible;state.opacity=opacity;},copyPixels:target=>target.set(front),renderState:()=>!disposed&&visible&&uploads?state:null,stats:()=>({generation,completed,uploads,row:Math.floor(cell/N),progress:cell/(N*N),pending,blending,stage:selectedStage,resolution:STEP,band,visible,inFlight:inFlight.length}),sampleAt(x,z){const i=clamp(Math.floor((x+HALF)/STEP),0,127),j=clamp(Math.floor((z+HALF)/STEP),0,127);return Array.from(front.slice((j*N+i)*4,(j*N+i)*4+4));},dispose(){disposed=true;inFlight.length=0;weights=null;weightReady=null;gl.deleteTexture(texture);if(activeLayer===api)activeLayer=null;}};activeLayer=api;return api;
 }root.PVT_SOUND_GROUND=Object.freeze({create,ray,hit,tint,layer:()=>activeLayer?.renderState()||null});})(globalThis);
