/* Top-down map captures share the live renderer and scene; no second app or audio graph. */
(function(root){'use strict';
 const MAX_SIDE=1024,MAX_CACHE=4,MAX_PENDING=16,EPSILON=.0001;
 function copy(value){return ArrayBuffer.isView(value)?Array.from(value):Array.isArray(value)?value.slice():value;}
 function normalizeBounds(value){
  let minX,maxX,minZ,maxZ;
  if(Array.isArray(value)&&value.length===2&&Array.isArray(value[0])&&Array.isArray(value[1])){const zi=value[0].length>=3?2:1;minX=Number(value[0][0]);maxX=Number(value[1][0]);minZ=Number(value[0][zi]);maxZ=Number(value[1][zi]);}
  else if(Array.isArray(value)&&value.length>=4){minX=Number(value[0]);minZ=Number(value[1]);maxX=Number(value[2]);maxZ=Number(value[3]);}
  else if(value&&Array.isArray(value.min)&&Array.isArray(value.max)){const zi=value.min.length>=3?2:1;minX=Number(value.min[0]);maxX=Number(value.max[0]);minZ=Number(value.min[zi]);maxZ=Number(value.max[zi]);}
  else if(value&&['minX','maxX','minZ','maxZ'].every(k=>Number.isFinite(Number(value[k])))){minX=Number(value.minX);maxX=Number(value.maxX);minZ=Number(value.minZ);maxZ=Number(value.maxZ);}
  else if(value&&['left','right','top','bottom'].every(k=>Number.isFinite(Number(value[k])))){minX=Number(value.left);maxX=Number(value.right);minZ=Number(value.top);maxZ=Number(value.bottom);}
  else if(value&&['x','z','width','height'].every(k=>Number.isFinite(Number(value[k])))){const x=Number(value.x),z=Number(value.z),w=Number(value.width),h=Number(value.height);minX=x-w/2;maxX=x+w/2;minZ=z-h/2;maxZ=z+h/2;}
  else throw Error('Limites de captura inválidos.');
  if(![minX,maxX,minZ,maxZ].every(Number.isFinite))throw Error('Limites de captura inválidos.');
  if(minX>maxX)[minX,maxX]=[maxX,minX];if(minZ>maxZ)[minZ,maxZ]=[maxZ,minZ];
  if(maxX-minX<EPSILON){minX-=.5;maxX+=.5;}if(maxZ-minZ<EPSILON){minZ-=.5;maxZ+=.5;}
  return{minX,maxX,minZ,maxZ};
 }
 function isSky(item){if(!item)return false;const fields=[item.id,item.key,item.zone,item.kind,item.type,item.category,item.name];return fields.some(value=>typeof value==='string'&&/(?:^|[._:/\-\s])sky(?:$|[._:/\-\s])|skybox|skydome/i.test(value));}
 function dimensions(bounds,resolution){const requested=Number(resolution??512);if(!Number.isFinite(requested))throw Error('Resolução de captura inválida.');const side=Math.max(8,Math.min(MAX_SIDE,Math.round(requested))),w=bounds.maxX-bounds.minX,h=bounds.maxZ-bounds.minZ,span=Math.max(w,h);return{width:Math.max(1,Math.round(side*w/span)),height:Math.max(1,Math.round(side*h/span))};}
 function multiply(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out;}
 function topDownMatrix(bounds,width,height,mapHeight){
  const cx=(bounds.minX+bounds.maxX)/2,cz=(bounds.minZ+bounds.maxZ)/2,span=Math.max(bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ),altitude=Math.max(256,(Number(mapHeight)||120)+span*.25,span*1.5),far=altitude+(Number(mapHeight)||120)+Math.max(64,span*.5),near=.1;
  const view=new Float32Array([1,0,0,0,0,0,1,0,0,-1,0,0,-cx,cz,-altitude,1]);
  const halfX=(bounds.maxX-bounds.minX)/2,halfZ=(bounds.maxZ-bounds.minZ)/2;
  const projection=new Float32Array([1/halfX,0,0,0,0,1/halfZ,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1]);
  return{vp:multiply(projection,view),eye:[cx,altitude,cz],center:[cx,cz],width,height,altitude};
 }
 function vaoAccess(gl){
  if(gl.createVertexArray&&gl.bindVertexArray&&gl.VERTEX_ARRAY_BINDING!==undefined)return{binding:gl.VERTEX_ARRAY_BINDING,get:()=>gl.getParameter(gl.VERTEX_ARRAY_BINDING),create:()=>gl.createVertexArray(),bind:v=>gl.bindVertexArray(v),remove:v=>gl.deleteVertexArray?.(v)};
  const ext=gl.getExtension?.('OES_vertex_array_object');if(ext?.createVertexArrayOES&&ext?.bindVertexArrayOES)return{binding:ext.VERTEX_ARRAY_BINDING_OES,get:()=>gl.getParameter(ext.VERTEX_ARRAY_BINDING_OES),create:()=>ext.createVertexArrayOES(),bind:v=>ext.bindVertexArrayOES(v),remove:v=>ext.deleteVertexArrayOES(v)};
  return null;
 }
 function stateSnapshot(gl){
  const get=name=>gl[name]===undefined?undefined:copy(gl.getParameter(gl[name])),active=get('ACTIVE_TEXTURE'),maxUnits=Math.max(1,Number(get('MAX_COMBINED_TEXTURE_IMAGE_UNITS')||8)),textures=[];
  for(let i=0;i<maxUnits;i++){gl.activeTexture(gl.TEXTURE0+i);textures.push(copy(gl.getParameter(gl.TEXTURE_BINDING_2D)));}if(active!==undefined)gl.activeTexture(active);
  const vao=vaoAccess(gl),attributes=[],maxAttribs=Math.max(0,Number(get('MAX_VERTEX_ATTRIBS')||0));
  for(let i=0;i<maxAttribs;i++){const q=name=>gl[name]===undefined?undefined:copy(gl.getVertexAttrib(i,gl[name]));attributes.push({index:i,enabled:q('VERTEX_ATTRIB_ARRAY_ENABLED'),buffer:q('VERTEX_ATTRIB_ARRAY_BUFFER_BINDING'),size:q('VERTEX_ATTRIB_ARRAY_SIZE'),type:q('VERTEX_ATTRIB_ARRAY_TYPE'),normalized:q('VERTEX_ATTRIB_ARRAY_NORMALIZED'),stride:q('VERTEX_ATTRIB_ARRAY_STRIDE'),offset:gl.VERTEX_ATTRIB_ARRAY_POINTER===undefined?0:gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER),current:q('CURRENT_VERTEX_ATTRIB')});}
  const caps=['BLEND','DEPTH_TEST','CULL_FACE','SCISSOR_TEST','STENCIL_TEST'],enabled={};for(const name of caps)if(gl[name]!==undefined)enabled[name]=gl.isEnabled(gl[name]);
  return{vao,vaoBinding:vao?.get?.(),attributes,active,textures,enabled,framebuffer:get('FRAMEBUFFER_BINDING'),readFramebuffer:get('READ_FRAMEBUFFER_BINDING'),drawFramebuffer:get('DRAW_FRAMEBUFFER_BINDING'),renderbuffer:get('RENDERBUFFER_BINDING'),viewport:get('VIEWPORT'),clearColor:get('COLOR_CLEAR_VALUE'),clearDepth:get('DEPTH_CLEAR_VALUE'),depthMask:get('DEPTH_WRITEMASK'),colorMask:get('COLOR_WRITEMASK'),depthFunc:get('DEPTH_FUNC'),arrayBuffer:get('ARRAY_BUFFER_BINDING'),elementBuffer:get('ELEMENT_ARRAY_BUFFER_BINDING'),program:get('CURRENT_PROGRAM'),blendSrcRGB:get('BLEND_SRC_RGB'),blendDstRGB:get('BLEND_DST_RGB'),blendSrcAlpha:get('BLEND_SRC_ALPHA'),blendDstAlpha:get('BLEND_DST_ALPHA'),blendEquationRGB:get('BLEND_EQUATION_RGB'),blendEquationAlpha:get('BLEND_EQUATION_ALPHA'),blendColor:get('BLEND_COLOR'),scissorBox:get('SCISSOR_BOX'),unpackFlipY:get('UNPACK_FLIP_Y_WEBGL')===undefined?undefined:gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL)};
 }
 function restoreState(gl,s,scratchVao){
  let error=null;const run=fn=>{try{fn();}catch(e){error||=e;}};
  if(s.readFramebuffer!==undefined&&s.drawFramebuffer!==undefined&&gl.READ_FRAMEBUFFER!==undefined&&gl.DRAW_FRAMEBUFFER!==undefined){run(()=>gl.bindFramebuffer(gl.READ_FRAMEBUFFER,s.readFramebuffer));run(()=>gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,s.drawFramebuffer));}else run(()=>gl.bindFramebuffer(gl.FRAMEBUFFER,s.framebuffer));run(()=>gl.bindRenderbuffer(gl.RENDERBUFFER,s.renderbuffer));
  if(s.viewport)run(()=>gl.viewport(...s.viewport));if(s.clearColor)run(()=>gl.clearColor(...s.clearColor));if(s.clearDepth!==undefined)run(()=>gl.clearDepth(s.clearDepth));if(s.colorMask)run(()=>gl.colorMask(...s.colorMask));if(s.depthMask!==undefined)run(()=>gl.depthMask(s.depthMask));if(s.depthFunc!==undefined)run(()=>gl.depthFunc(s.depthFunc));
  if(s.vao&&scratchVao){run(()=>s.vao.bind(s.vaoBinding));}
  else for(const a of s.attributes){if(a.buffer){run(()=>gl.bindBuffer(gl.ARRAY_BUFFER,a.buffer));run(()=>gl.vertexAttribPointer(a.index,a.size,a.type,a.normalized,a.stride,a.offset));}if(a.enabled)run(()=>gl.enableVertexAttribArray(a.index));else run(()=>gl.disableVertexAttribArray(a.index));if(a.current&&gl.vertexAttrib4fv)run(()=>gl.vertexAttrib4fv(a.index,a.current));}
  if(s.arrayBuffer!==undefined)run(()=>gl.bindBuffer(gl.ARRAY_BUFFER,s.arrayBuffer));if(s.elementBuffer!==undefined)run(()=>gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.elementBuffer));
  if(s.blendSrcRGB!==undefined&&s.blendDstRGB!==undefined){if(gl.blendFuncSeparate&&s.blendSrcAlpha!==undefined&&s.blendDstAlpha!==undefined)run(()=>gl.blendFuncSeparate(s.blendSrcRGB,s.blendDstRGB,s.blendSrcAlpha,s.blendDstAlpha));else run(()=>gl.blendFunc(s.blendSrcRGB,s.blendDstRGB));}
  if(s.blendEquationRGB!==undefined&&s.blendEquationAlpha!==undefined){if(gl.blendEquationSeparate)run(()=>gl.blendEquationSeparate(s.blendEquationRGB,s.blendEquationAlpha));else run(()=>gl.blendEquation(s.blendEquationRGB));}if(s.blendColor)run(()=>gl.blendColor(...s.blendColor));if(s.scissorBox)run(()=>gl.scissor(...s.scissorBox));
  for(const name of Object.keys(s.enabled))run(()=>s.enabled[name]?gl.enable(gl[name]):gl.disable(gl[name]));if(s.unpackFlipY!==undefined)run(()=>gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,s.unpackFlipY));
  for(let i=0;i<s.textures.length;i++){run(()=>gl.activeTexture(gl.TEXTURE0+i));run(()=>gl.bindTexture(gl.TEXTURE_2D,s.textures[i]));}if(s.active!==undefined)run(()=>gl.activeTexture(s.active));run(()=>gl.useProgram(s.program));
  if(scratchVao)run(()=>s.vao.remove(scratchVao));if(error)throw error;
 }
 function versionKey(){
  const map=root.PVT_MAPS?.current?.()||{},mapVersion=root.PVT_MAPS?.version?.()??map.updatedAt??0,mappingVersion=root.PVT_MAPPING?.version?.()??0,stageVersion=root.PVT_STAGES?.version?.()??0,partApi=root.TAISKAR_PVT_STAGE_PARTS,parts=[];
  if(partApi?.parts){for(const stage of root.PVT_STAGES?.list?.()||[]){const key=partApi.catalog?.[stage.id]?.key||stage.id;parts.push([stage.id,(partApi.parts(stage.id)||[]).map(part=>[part.id,partApi.tint?.(key,part.id)||null])]);}}
  return JSON.stringify([map.id||'',map.template||'',mapVersion,mappingVersion,stageVersion,parts]);
 }
 function create({gl,canvas,scene,renderer}){
  if(!gl||!canvas||!scene||!renderer?.drawProps)throw Error('Contexto de captura incompleto.');
  let disposed=false,processing=false,activeJob=null,lastVersion=null,framebuffer=null,colorTexture=null,depthBuffer=null,targetWidth=0,targetHeight=0,scratch=null,scratchContext=null;
  const cache=new Map(),pending=new Map(),queue=[];let preparedVersion=null;const preparedKeys=new Set();
  function finishJob(job,error,result){if(job.settled)return;job.settled=true;const i=queue.indexOf(job);if(i>=0)queue.splice(i,1);if(pending.get(job.key)===job)pending.delete(job.key);if(error)job.reject(error);else job.resolve(result);}
  function settleStale(version){
   if(lastVersion===version)return;lastVersion=version;for(const[key,entry]of cache)if(entry.version!==version)cache.delete(key);preparedVersion=version;preparedKeys.clear();
   const error=Error('Captura cancelada: o mapa mudou antes do desenho.');for(const job of [...queue])if(job.version!==version)finishJob(job,error);if(activeJob&&activeJob.version!==version){pending.delete(activeJob.key);activeJob.cancelled=true;finishJob(activeJob,error);}
  }
  function prepare(job){
   if(job.prepareState==='ready')return true;if(job.prepareState==='preparing')return false;if(job.prepareState==='failed')return false;
   if(preparedVersion!==job.version){preparedVersion=job.version;preparedKeys.clear();}
   let props;try{props=scene.props?.()||[];}catch(error){job.prepareState='failed';finishJob(job,error);return false;}
   const keys=Array.from(new Set(props.filter(item=>item&&!isSky(item)).map(item=>String(item.key||'')).filter(key=>/^pvt_[a-z0-9_]+$/.test(key)))),missing=keys.filter(key=>!preparedKeys.has(key));
   if(!missing.length||typeof renderer.preparePvt!=='function'){job.prepareState='ready';return true;}
   job.prepareState='preparing';const version=job.version,boundsKey=JSON.stringify(job.bounds);job.boundsKey=boundsKey;
   let work;try{work=renderer.preparePvt(missing);}catch(error){job.prepareState='failed';finishJob(job,error);return false;}
   Promise.resolve(work).then(ready=>{
    if(job.settled)return;if(disposed){finishJob(job,Error('Captura encerrada.'));return;}
    if(versionKey()!==version||JSON.stringify(job.bounds)!==boundsKey){job.prepareState='failed';finishJob(job,Error('Captura cancelada: mapa ou limites mudaram durante o preparo.'));return;}
    if(ready!==true){job.prepareState='failed';finishJob(job,Error('Não foi possível preparar os objetos do mapa para a captura.'));return;}
    for(const key of missing)preparedKeys.add(key);job.prepareState='ready';
   },error=>{job.prepareState='failed';finishJob(job,error instanceof Error?error:Error(String(error)));});
   return false;
  }
  function getScratch(width,height){if(!scratch){const doc=canvas.ownerDocument||root.document;if(doc?.createElement)scratch=doc.createElement('canvas');else if(root.OffscreenCanvas)scratch=new root.OffscreenCanvas(width,height);else throw Error('Canvas 2D indisponível para exportar a captura.');}if(scratch.width!==width)scratch.width=width;if(scratch.height!==height)scratch.height=height;scratchContext=scratch.getContext('2d');if(!scratchContext?.createImageData||!scratch.toDataURL)throw Error('Canvas 2D indisponível para exportar a captura.');return scratchContext;}
  function ensureTarget(width,height){
   if(!framebuffer||!colorTexture||!depthBuffer){if(framebuffer||colorTexture||depthBuffer)releaseResources();let fb=null,texture=null,depth=null;try{fb=gl.createFramebuffer();texture=gl.createTexture();depth=gl.createRenderbuffer();if(!fb||!texture||!depth)throw Error('Não foi possível criar a área de captura.');framebuffer=fb;colorTexture=texture;depthBuffer=depth;}catch(error){framebuffer=fb;colorTexture=texture;depthBuffer=depth;releaseResources();throw error;}}
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.bindTexture(gl.TEXTURE_2D,colorTexture);const resize=width!==targetWidth||height!==targetHeight;targetWidth=targetHeight=0;if(resize){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);}
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colorTexture,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('A área de captura não ficou completa.');targetWidth=width;targetHeight=height;
  }
  function render(job,opt){
   if(gl.isContextLost?.())throw Error('Contexto WebGL indisponível.');
   const {width,height}=job.dimensions,b=job.bounds,state=stateSnapshot(gl);let scratchVao=null,pixels=new Uint8Array(width*height*4),versionAfter;
   try{
    if(state.vao){scratchVao=state.vao.create();if(scratchVao)state.vao.bind(scratchVao);}
    ensureTarget(width,height);gl.viewport(0,0,width,height);gl.clearColor(.035,.05,.065,1);gl.clearDepth(1);gl.colorMask(true,true,true,true);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.CULL_FACE);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const matrix=topDownMatrix(b,width,height,root.PVT_MAPS?.maxY?.()),props=(scene.props?.()||[]).filter(item=>item&&!isSky(item)),drawOptions={...(opt||{}),vp:matrix.vp,eye:matrix.eye,x:matrix.center[0],y:0,z:matrix.center[1],heading:0,quality:'low',portrait:false,capture:true};
    renderer.drawProps(drawOptions,props);
    versionAfter=versionKey();if(versionAfter!==job.version)throw Error('Captura cancelada: o mapa mudou durante o desenho.');
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   }finally{try{restoreState(gl,state,scratchVao);}finally{renderer.invalidateTextureBindings?.();}}
   const ctx=getScratch(width,height),image=ctx.createImageData(width,height),rowBytes=width*4;for(let y=0;y<height;y++){const from=(height-1-y)*rowBytes,to=y*rowBytes;image.data.set(pixels.subarray(from,from+rowBytes),to);}ctx.putImageData(image,0,0);return scratch.toDataURL('image/png');
  }
  function putCache(key,entry){cache.delete(key);cache.set(key,entry);while(cache.size>MAX_CACHE)cache.delete(cache.keys().next().value);}
  function request(bounds,options={}){
   if(disposed)return Promise.reject(Error('Captura encerrada.'));
   const requestOptions=options||{};let b,dims;try{b=normalizeBounds(bounds);dims=dimensions(b,requestOptions.resolution);}catch(error){return Promise.reject(error);}
   const version=versionKey();settleStale(version);const key=JSON.stringify([b.minX,b.maxX,b.minZ,b.maxZ,dims.width,dims.height,version]),cached=cache.get(key);
   if(cached&&requestOptions.force!==true){cache.delete(key);cache.set(key,cached);return Promise.resolve({url:cached.url,bounds:{...cached.bounds},version:cached.version});}
   const already=pending.get(key);if(already)return already.promise;if(pending.size>=MAX_PENDING)return Promise.reject(Error('Há muitas capturas aguardando o próximo frame.'));
   let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;}),job={key,bounds:b,dimensions:dims,version,resolve,reject,promise};pending.set(key,job);queue.push(job);return promise;
  }
  function flush(opt){
   if(disposed||processing)return false;settleStale(versionKey());const job=queue[0];if(!job)return false;if(!prepare(job))return false;if(job.settled||queue[0]!==job)return false;queue.shift();processing=true;activeJob=job;try{const url=render(job,opt);if(job.cancelled||disposed)throw Error('Captura cancelada.');const result={url,bounds:{...job.bounds},version:job.version};putCache(job.key,result);finishJob(job,null,result);}catch(error){finishJob(job,error);}finally{processing=false;activeJob=null;if(disposed)releaseResources();}return true;
  }
  function releaseResources(){if(gl.isContextLost?.()){framebuffer=colorTexture=depthBuffer=null;targetWidth=targetHeight=0;return;}
   const state=stateSnapshot(gl);let error=null;const release=fn=>{try{fn();}catch(e){error||=e;}};try{release(()=>{if(framebuffer){gl.deleteFramebuffer(framebuffer);framebuffer=null;}});release(()=>{if(colorTexture){gl.deleteTexture(colorTexture);colorTexture=null;}});release(()=>{if(depthBuffer){gl.deleteRenderbuffer(depthBuffer);depthBuffer=null;}});}finally{targetWidth=targetHeight=0;release(()=>restoreState(gl,state,null));}if(error)throw error;
  }
  function dispose(){if(disposed){if(!processing&&(framebuffer||colorTexture||depthBuffer))releaseResources();return;}disposed=true;const error=Error('Captura encerrada.');for(const job of [...queue])finishJob(job,error);queue.length=0;if(activeJob){activeJob.cancelled=true;finishJob(activeJob,error);}pending.clear();cache.clear();if(processing)return;releaseResources();
  }
  return Object.freeze({request,flush,dispose});
 }
 root.PVT_MAP_CAPTURE=Object.freeze({create,normalizeBounds,topDownMatrix,isSky});
})(globalThis);
