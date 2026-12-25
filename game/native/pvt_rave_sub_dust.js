/* Taiskar Rave | transient dust from the subwoofer diaphragm. No audio nodes or saved state. */
(function(root){
 'use strict';
 // Keep the module registered so Sonic does not fall back to legacy dust.
 const ENABLED=true;
 const groups=new Map(),devices=new WeakMap(),reducedMedia=root.matchMedia?.('(prefers-reduced-motion: reduce)');
 const limits=[12,18,28,40],MAX=40,channels=10;
 let total=0,lastRender={visible:0,draws:0},failure='';
 const clamp=x=>Math.min(1,Math.max(0,x));
 const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const finite=(x,d=0)=>Number.isFinite(x)?x:d;
 function keyOf(id){
  let h=2166136261;
  for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);
  return h>>>0;
 }
 function rng(seed){
  let x=seed||93671;
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)*2.3283064365386963e-10;};
 }
 function state(id){
  let s=groups.get(id);
  if(!s){
   s={id,live:[],sources:[],serial:0,bursts:0,emitted:0,prev:-1,volume:0,lastSeq:null,armed:true,pending:false,
    generation:null,media:null,event:null,sourceRef:null,visible:0,enabled:false,seen:0};
   groups.set(id,s);
  }
  return s;
 }
 function clear(id){
  if(id==null){groups.clear();total=0;lastRender.visible=lastRender.draws=0;return;}
  const s=groups.get(id);if(s){total-=s.live.length;groups.delete(id);}
 }
 function age(s,dt,limit){
  const list=s.live;
  let i=0;
  while(i<list.length){
   const p=list[i];p.age+=dt;
   if(p.age<p.life&&list.length<=limit){i++;continue;}
   s.free.push(p);list[i]=list[list.length-1];list.pop();total--;
  }
 }
 // Each stage uses a separate reusable set. No particles retained by a removed stage.
 // Use the existing fines/veil texture, emitted only just above the actual floor.
 function launch(s,source,power,n,limited,seed){
  const p=root.PVT_SPEAKER_FIT?.fit(source)||source;
  const floor=root.PVT_SCENE?.floor?.(p.x,p.z);
  if(!Number.isFinite(floor))return;
  const fl=Math.hypot(p.front[0],p.front[2]),rl=Math.hypot(p.right[0],p.right[2]);
  if(fl<.001||rl<.001)return;
  const front=[p.front[0]/fl,p.front[2]/fl],side=[p.right[0]/rl,p.right[2]/rl];
  const random=rng((seed*0x9e3779b1)^(typeof p.id==='string'?keyOf(p.id):1));
  const ground=floor+.035,amp=limited?.54:1;
  for(let i=0;i<n;i++){
   const q=s.free.pop()||{},veil=i===0,u=(random()-.5)*Math.min(.5,(p.width||.65)*.7),forward=.12+random()*.12;
   q.x=p.x+u*side[0]+forward*front[0];q.y=ground;q.z=p.z+u*side[1]+forward*front[1];
   const push=amp*(.18+.22*random())*(.5+.5*power),spread=amp*(random()-.5)*.18;
   q.vx=front[0]*push+side[0]*spread;q.vy=amp*(.06+.12*random());q.vz=front[1]*push+side[1]*spread;
   q.wobble=amp*(.008+random()*.018);q.ground=ground;q.phase=random()*6.2831853;
   q.age=0;q.life=(.30+random()*.20)*(limited?.67:1);
   q.diameter=veil?.20+random()*.06:.0055+random()**2*.018;
   q.scale=.6+.4*random();q.veil=veil;
   q.gain=(veil?.25+random()*.05:.18+random()*.07)*(.37+.63*power)*(limited?.52:1);
   s.live.push(q);s.emitted++;total++;
  }
 }
 function isSub(s){return s?.enabled!==false&&s.level!==0&&(s.sub===true||s.sub==null&&s.band==='sub')&&
   (!s.audioBands||s.audioBands.includes('sub'))&&s.front&&s.up&&s.right&&Number.isFinite(s.x+s.y+s.z);}
 function tick(system,dt,atmosphere,clock){
  if(!ENABLED||!system||!Number.isFinite(dt))return;
  const s=state(system.id),k=system.kick||{},gfx=root.PVT_RAVE_GRAPHICS,quality=Math.max(0,Math.min(3,gfx?.profile?.()?.rank??1));
  const reduced=gfx?.settings?.().motion==='still'||reducedMedia?.matches;
  const limit=Math.floor((limits[quality]||88)*(reduced?.5:1));
  if(!s.free)s.free=[];
  if(s.sourceRef!==system.sources){
   s.sourceRef=system.sources;
   const cabinets=new Map();for(const p of system.sources.filter(isSub)){
    const id=p.cabinet||p.id,prior=cabinets.get(id);if(!prior||p.y<prior.y)cabinets.set(id,p);
   }
   s.sources=[...cabinets.values()];s.cursor=0;
   // A removal or remap must not leave an emitter tied to a stale cabinet.
   if(s.live.length){for(const p of s.live)s.free.push(p);total-=s.live.length;s.live.length=0;}
  }
  const volume=clamp(finite(system.visualAmount,1))*clamp(finite(atmosphere?.pressureAmount,.65));
  const mix=root.PVT_DJ_MIXER?.frame?.(system.id);
  const subGain=clamp(finite(mix?.energy?.sub,1));
  const seq=Number.isFinite(k.sequence)?k.sequence:null;
  const env=clamp(finite(k.envelope));
  const media=finite(clock?.sourceTime,null),generation=finite(clock?.sequence,null);
  const seek=s.media!==null&&media!==null&&(media<s.media-.01||media-s.media>.60||generation!==s.generation);
  s.generation=generation;s.media=media;
  s.enabled=!!system.audible&&s.sources.length>0&&volume>.001&&subGain>.001;
  if(!s.enabled||seek){
   for(const p of s.live)s.free.push(p);
   total-=s.live.length;s.live.length=0;s.pending=false;s.prev=env;s.armed=env<.07;
   s.lastSeq=seq;
   if(!s.enabled)return;
  }
  const paused=!!root.document?.hidden||!!root.PVT_RAVE_SESSION?.frozen?.();
  if(dt<=0||paused){
   if(paused&&s.live.length){for(const p of s.live)s.free.push(p);total-=s.live.length;s.live.length=0;}
   if(seq!==s.lastSeq){s.lastSeq=seq;s.pending=false;s.armed=env<.055;}
   return;
  }
  age(s,Math.min(.10,dt),limit);
  s.seen++;s.volume=volume;
  // Consume the exact object used for the sub aura. A detector event may precede
  // the visible attack by one sample. A held note never repeats on a metronome.
  const elapsed=finite(k.elapsed,null);
  const attack=env-Math.max(0,s.prev),rise=s.armed&&env>.075&&attack>0&&(elapsed===null||elapsed<=.125);
  let hit=false;
  if(seq!==null){
   if(seq!==s.lastSeq)s.pending=seq>0&&(elapsed===null||elapsed<=.125);
   if(elapsed!==null&&elapsed>.125)s.pending=false;
   hit=s.pending&&env>.034;
  }else hit=rise;
  s.lastSeq=seq;
  if(env<.055)s.armed=true;
  s.prev=env;
  if(!hit)return;
  s.pending=false;s.armed=false;
  const strength=clamp(Math.max(env,finite(k.strength)*.66)*1.17)*Math.sqrt(volume*subGain);
  if(strength<.03)return;
  const sourceCount=s.sources.length;
  // Reserve a small front for very fast rolls, even if the previous tails
  // filled the budget. Recycle the most faded particles first.
  const ports=Math.min(sourceCount,limit);
  const budget=Math.max(1,Math.ceil([2,3,4,5][quality]*(.3+.7*strength)*(reduced?.42:1)));
  const reserve=ports*Math.min(budget,Math.max(1,Math.floor(limit/(5*ports))));
  if(limit-s.live.length<reserve){
   s.live.sort((a,b)=>a.age/a.life-b.age/b.life);
   while(s.live.length>limit-reserve){s.free.push(s.live.pop());total--;}
  }
  const perPort=Math.min(budget,Math.floor((limit-s.live.length)/ports));
  const serial=++s.serial,seed=seq??serial;
  let before=s.emitted;
  for(let i=0;i<ports;i++){
   const p=s.sources[(s.cursor+i)%sourceCount];
   launch(s,p,strength*clamp(finite(p.level,1)),perPort,reduced,seed);
  }
  s.cursor=(s.cursor+ports)%sourceCount;
  s.event={serial,sequence:seq,media,elapsed,envelope:env,at:s.seen,emitted:s.emitted-before,subPorts:ports,installed:sourceCount};
  s.bursts++;
 }
 const vertex=`precision highp float;
 attribute vec4 xyzD;
 attribute vec4 tint;
 attribute vec2 seed;
 uniform mat4 vp;
 uniform vec2 scale;
 varying vec4 colour;
 varying vec2 detail;
 void main(){
  vec4 p=vp*vec4(xyzD.xyz,1.);
  gl_Position=p;colour=tint;detail=seed;
  gl_PointSize=clamp(scale.x*xyzD.w/max(.12,p.w),1.02,scale.y);
 }`;
 const fragment=`precision mediump float;
 varying vec4 colour;
 varying vec2 detail;
 uniform sampler2D noiseTex;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float rr=dot(q,q);
  if(rr>1.)discard;
  float alpha=colour.a;
  if(detail.x<0.){
   // Low-contrast suspended fines, with a slowly rotating two-octave field.
   vec2 d=vec2(cos(detail.y),sin(detail.y));
   vec2 uv=vec2(dot(q,d),dot(q,d.yx*vec2(-1.,1.)));
   vec2 phase=vec2(-detail.x,detail.y*.14);
   float s=texture2D(noiseTex,phase+uv*.047).r;
   float t=texture2D(noiseTex,phase.yx+uv*.167+(s-.5)*.033).r;
   float edge=max(0.,1.-rr);
   alpha*=edge*(.6+.4*edge)*(.16+1.11*smoothstep(.22,.83,.61*s+.39*t));
  }else{
   vec2 n=vec2(cos(detail.y),sin(detail.y));
   float fray=dot(q,n);
   float grain=1.-smoothstep(.03,.96,rr+fray*fray*1.3);
   alpha*=grain;
  }
  if(alpha<.004)discard;
  gl_FragColor=vec4(colour.rgb,min(.88,alpha));
 }`;
 function device(gl){
  let d=devices.get(gl);if(d)return d;
  const pr=gl.createProgram(),buf=gl.createBuffer(),tex=gl.createTexture();
  try{
   for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(type);
    try{
     gl.shaderSource(sh,src);gl.compileShader(sh);
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
     gl.attachShader(pr,sh);
    }finally{gl.deleteShader(sh);}
   }
   gl.linkProgram(pr);
   if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
   const data=new Float32Array(MAX*channels*2);
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
   const pixels=new Uint8Array(4096),random=rng(3985);
   for(let i=0;i<pixels.length;i++)pixels[i]=Math.floor(256*random());
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,64,64,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);
   d={pr,tex,buf,data,cap:Math.min(127,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]),
    vp:gl.getUniformLocation(pr,'vp'),scale:gl.getUniformLocation(pr,'scale'),noise:gl.getUniformLocation(pr,'noiseTex'),
    p:gl.getAttribLocation(pr,'xyzD'),c:gl.getAttribLocation(pr,'tint'),a:gl.getAttribLocation(pr,'seed')};
   devices.set(gl,d);
   gl.canvas?.addEventListener?.('webglcontextlost',()=>devices.delete(gl),{once:true});
   return d;
  }catch(e){gl.deleteProgram(pr);gl.deleteBuffer(buf);gl.deleteTexture(tex);throw e;}
 }
 const colour=new Float32Array(3);
 function drawGL(gl,opt){
  lastRender.visible=lastRender.draws=0;
  if(!ENABLED||!total||failure||gl.isContextLost?.()||opt.capture||opt.portrait)return;
  let d;
  try{d=device(gl);}catch(e){failure=String(e.message);console.warn('Partículas de grave:',failure);return;}
  const data=d.data,ir=root.PVT_RAVE_IRRADIANCE?.context(gl),eye=opt.eye,vp=opt.vp;
  let k=0;
  for(const s of groups.values()){
   s.visible=0;
   for(const q of s.live){
    if(k+channels>data.length)break;
    const t=q.age,u=t/q.life,drag=q.veil?2.94:2.32,travel=(1-Math.exp(-drag*t))/drag;
    const swirl=q.wobble*Math.sin(q.phase+t*5.4)*u;
    const x=q.x+q.vx*travel+swirl,z=q.z+q.vz*travel+q.wobble*u*Math.cos(q.phase+t*4.7);
    const y=Math.max(q.ground,q.y+q.vy*travel+t*(q.veil?.12:.10)-t*t*(q.veil?.15:.25));
    const r=(eye[0]-x)**2+(eye[1]-y)**2+(eye[2]-z)**2;
    if(r>57*57||r<.065)continue;
    const w=x*vp[3]+y*vp[7]+z*vp[11]+vp[15];
    if(w<=.075||Math.abs(x*vp[0]+y*vp[4]+z*vp[8]+vp[12])>w+.45||
      Math.abs(x*vp[1]+y*vp[5]+z*vp[9]+vp[13])>w+.45)continue;
    const opacity=q.gain*(1-smooth((u-.08)/.92))*smooth((t+.019)/.047)*smooth((r-.06)/.32)*(1-smooth((r-529)/2720));
    if(opacity<.009)continue;
    if(ir?.active)ir.sample(x,y,z,colour);
    else{colour[0]=.42+.45*opt.daylight;colour[1]=.45+.41*opt.daylight;colour[2]=.52+.33*opt.daylight;}
    data[k++]=x;data[k++]=y;data[k++]=z;
    data[k++]=q.veil?q.diameter+Math.sqrt(u)*q.scale*.13:q.diameter*(1.1-.32*u);
    const rim=q.veil?.29:.41;
    data[k++]=Math.min(.96,rim+.82*colour[0]);data[k++]=Math.min(.97,rim*.88+.73*colour[1]);
    data[k++]=Math.min(.98,rim*.67+.61*colour[2]);
    data[k++]=opacity;data[k++]=q.veil?-q.scale:q.scale;data[k++]=q.phase+.89*u;s.visible++;
   }
  }
  if(!k)return;
  const height=opt.raveFrameHeight||gl.drawingBufferHeight;
  gl.useProgram(d.pr);gl.bindBuffer(gl.ARRAY_BUFFER,d.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,k));
  gl.enableVertexAttribArray(d.p);gl.enableVertexAttribArray(d.c);gl.enableVertexAttribArray(d.a);
  gl.vertexAttribPointer(d.p,4,gl.FLOAT,false,40,0);gl.vertexAttribPointer(d.c,4,gl.FLOAT,false,40,16);
  gl.vertexAttribPointer(d.a,2,gl.FLOAT,false,40,32);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,d.tex);gl.uniform1i(d.noise,0);
  gl.uniformMatrix4fv(d.vp,false,vp);
  gl.uniform2f(d.scale,height/(2*Math.tan((opt.fov||66)*Math.PI/360)),d.cap);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.POINTS,0,k/channels);
  gl.depthMask(true);gl.disable(gl.BLEND);
  gl.disableVertexAttribArray(d.p);gl.disableVertexAttribArray(d.c);gl.disableVertexAttribArray(d.a);
  lastRender.visible=k/channels;lastRender.draws=1;
 }
 function snapshot(){
  return {failure,count:total,...lastRender,stages:[...groups.values()].map(s=>({
   id:s.id,enabled:s.enabled,bursts:s.bursts,count:s.live.length,visible:s.visible,event:s.event,emitted:s.emitted,
   mouths:s.sources.map(p=>({id:p.id,cabinet:p.cabinet,band:p.band,point:[p.x,p.y,p.z],front:p.front})),
   sample:s.live.slice(0,2).map(p=>({age:p.age,xyz:[p.x,p.y,p.z],velocity:[p.vx,p.vy,p.vz]}))
  }))};
 }
 // Rave replaces only the old floor dust orbs; keep contact shadows and other effects.
 const groundAtmosphere=root.PVT_GROUND_ATMOSPHERE;
 if(groundAtmosphere){groundAtmosphere.clear();root.PVT_GROUND_ATMOSPHERE=Object.freeze({...groundAtmosphere,draw(){}});}
 root.PVT_RAVE_SUB_DUST=Object.freeze({tick,drawGL,clear,snapshot,count:()=>total});
})(globalThis);
