'use strict';
// Scoped to Rave's already adapted copy of the canonical Sonic source.
// The original audio, kick detector, aura, beams and cue definitions stay intact.
// Keep exactly the current triangles, vertices, UVs, gain, clipping and PA geometry.
// Scope the grid to one source and one instant. The depth varies with the kick.
function prepareStream(source){
 const change=(a,b)=>{
  if(source.split(a).length!==2)throw Error('Rever fluxo de efeitos '+a.slice(0,72));
  source=source.replace(a,()=>b);
 };
 change('const values=[];const eye=opt.eye||',`
  const precise=!!state.footprintBuffer;
  let values=state.stream||(state.stream=precise?new Float64Array(8192):new Float32Array(8192)),used=0;
  function reserve(n){
   if(used+n<=values.length)return;
   let capacity=values.length*2;while(capacity<used+n)capacity*=2;
   const next=precise?new Float64Array(capacity):new Float32Array(capacity);
   next.set(values);state.stream=values=next;
  }
  function vertex(p,u,v,r,g,b,a){
   const i=used;
   values[i]=p[0];values[i+1]=p[1];values[i+2]=p[2];
   values[i+3]=u;values[i+4]=v;values[i+5]=r;
   values[i+6]=g;values[i+7]=b;values[i+8]=a;
   used+=9;
  }
  function fitted(p){vertex(p,p[3],p[4],p[5],p[6],p[7],p[8]);}
  const eye=opt.eye||`);
 change('start:values.length/9','start:used/9');
 change('sectors=p.kind===5?20:24;for(let ring=',`sectors=p.kind===5?20:24;
  const stride=sectors+1,grid=state.grid||(state.grid=new Array(125));
  grid.fill(null,0,stride*(rings+1));
  reserve((2*rings-1)*sectors*27);
  for(let ring=`);
 change('A=point(r0,a),B=point(r1,a),C=point(r1,b),D=point(r0,b);values.push(...A,...B,...C);if(ring>0)values.push(...A,...C,...D);',
   `q=ring*stride+k,A=grid[q]??(grid[q]=point(r0,a)),
    B=grid[q+stride]??(grid[q+stride]=point(r1,a)),C=grid[q+stride+1]??(grid[q+stride+1]=point(r1,b));
    fitted(A);fitted(B);fitted(C);
    if(ring>0){fitted(A);fitted(C);fitted(grid[q+1]??(grid[q+1]=point(r0,b)));}`);
 for(const name of ['corners','points'])change('for(const k of [0,1,2,0,2,3])values.push(...'+name+'[k],','reserve(54);for(const k of [0,1,2,0,2,3])vertex('+name+'[k],');
 change('if(!values.length)return;','if(!used)return;values=values.subarray(0,used);');
 change('if(values.length>state.capacity){let size=Math.max(1024,state.capacity||0);while(size<values.length)size*=2;state.data=new Float32Array(size);state.capacity=size;}state.data.set(values);const data=state.data.subarray(0,values.length);',
 `let data=values;
   if(precise){
    if(!state.data||values.length>state.data.length)state.data=new Float32Array(state.stream.length);
    data=state.data.subarray(0,values.length);data.set(values);
   }`);
 return source;
}
function sonic(source){
 source=prepareStream(source);
 function replace(a,b){
  if(source.split(a).length!==2)throw Error('Rever partículas do PA em '+a.slice(0,48));
  source=source.replace(a,()=>b);
 }
 replace('if(!active){systems.clear();','if(!active){root.PVT_RAVE_SUB_DUST?.clear();systems.clear();');
 replace('removeStage(id){systems.delete(id);','removeStage(id){root.PVT_RAVE_SUB_DUST?.clear(id);systems.delete(id);');
 replace('s.kick=root.TAISKAR_PVT_AUDIO?.clock(s.id)?.kick||null;',
  'const pulseClock=root.TAISKAR_PVT_AUDIO?.clock(s.id);s.kick=pulseClock?.kick||null;');
 replace('const atmosphere=root.TAISKAR_PVT_VJ?.lighting(s.id);',
  'const atmosphere=root.TAISKAR_PVT_VJ?.lighting(s.id);root.PVT_RAVE_SUB_DUST?.tick(s,dt,atmosphere,pulseClock);');
 // Preserve the existing deterministic order for the other effects.
 replace('dust.push(particle(s,source,false));','if(root.PVT_RAVE_SUB_DUST)serial++;else dust.push(particle(s,source,false));');
 replace('dust:dust.length,fog:fog.length','dust:root.PVT_RAVE_SUB_DUST?.count()??dust.length,fog:fog.length');
 replace('varying PVT_PRECISION vec2 tex;\nvarying PVT_PRECISION vec4 fx;','varying PVT_PRECISION vec2 tex;\nvarying PVT_PRECISION vec4 fx; varying PVT_PRECISION vec3 dawnWorld;');
 replace('tex=uv;fx=info;gl_Position=','tex=uv;fx=info;dawnWorld=p;gl_Position=');
 replace("const vs=shader(gl.VERTEX_SHADER,defines+vertex),fs=shader(gl.FRAGMENT_SHADER,(derivatives?","const fsFor=(prefix)=>{const weather=root.PVT_RAVE_DAWN?.shader(fragment,'sonic');if(weather)try{return shader(gl.FRAGMENT_SHADER,prefix+weather);}catch(e){root.PVT_RAVE_DAWN.warn('sonic',e.message);}return shader(gl.FRAGMENT_SHADER,prefix+fragment);};const vs=shader(gl.VERTEX_SHADER,defines+vertex),fs=fsFor((derivatives?");
 replace("defines+fragment);program=gl.createProgram();","defines);program=gl.createProgram();");
 replace('try{gl.useProgram(state.program);gl.activeTexture','try{gl.useProgram(state.program);root.PVT_RAVE_DAWN?.bind(gl,state.program,opt);gl.activeTexture');
 replace('},setActive,tick,drawGL,clock:id=>','},setActive,tick,drawGL(gl,opt){drawGL(gl,opt);root.PVT_RAVE_SUB_DUST?.drawGL(gl,opt);root.PVT_RAVE_FOG?.drawGL(gl,opt);},clock:id=>');
 new (require('node:vm').Script)(source,{filename:'taiscar_pvt_sonic.js:rave'});
 return source;
}
module.exports=Object.freeze({sonic,prepareStream});
