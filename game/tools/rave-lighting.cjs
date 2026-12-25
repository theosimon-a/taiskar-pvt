'use strict';
/* Private to the Rave server. The pinned PVT sources stay intact on disk. */
function adapt(name,source,edits){
 for(const [from,to] of edits){
  if(source.split(from).length!==2)throw Error('Rever luz de '+name+': '+from.slice(0,55));
  source=source.replace(from,()=>to);
 }
 return source;
}
function surfaces(source){
 return adapt('materiais',source,[
  ["const hasDerivatives=!!gl.getExtension", "const illumination=root.PVT_RAVE_IRRADIANCE.context(gl);const hasDerivatives=!!gl.getExtension"],
  ["gl.shaderSource(s,source);gl.compileShader(s);","illumination.compile(s,type,source,'surface');"],
  ["drawProps(opt,instances){","drawProps(opt,instances){\n    illumination.begin(opt,instances,cache,program);"],
  ["if(opt.firstPerson&&p.firstPersonHidden)continue;","if(opt.firstPerson&&p.firstPersonHidden)continue;\n  if(illumination.active&&illumination.hidden(p,key,opt))continue;"],
  ["for(const item of instances)if(root.PVT_MAPPING_NPCS?.isNpc(item.key))continue;else if(cache.has(item.key))","for(const item of instances)if(root.PVT_MAPPING_NPCS?.isNpc(item.key)||illumination.active&&illumination.behind(item))continue;else if(cache.has(item.key))"]
 ]);
}
function crowd(source){
 return adapt('público',source,[
  ["uniform sampler2D s0;uniform float shadow;","uniform sampler2D s0;uniform mediump float shadow;"],
  ["uniform mat4 vp;varying vec2 texUV;","uniform mat4 vp;uniform mediump float shadow;varying vec2 texUV;"],
  ["texUV=r0.xy+uv*r0.zw;localUV=uv;","float q=shadow>1.5?r3.w:1.;texUV=(r0.xy+uv*r0.zw)*q;localUV=shadow>1.5?vec2(q,uv.y*q):uv;"],
  ["  const vertex=`attribute vec3 pos;", "  const illumination=root.PVT_RAVE_IRRADIANCE.context(gl),nearby=[],casters=[],placeholder={pose:0,t:0},ink=[0,0,0];let shadowStats={contact:0,projection:0,hero:0,tileDraws:0,uploadBytes:0};\n  const vertex=`attribute vec3 pos;"],
  ["void main(){if(shadow>.5){float d=",`float actorReceiver(vec3 p,float source,float fallback){return fallback;}
   void main(){if(shadow>1.5){
     float q=max(.001,localUV.x);
     float mask=sampleAtlas(texUV/q).a;
     float a=smoothstep(.13,.52,mask)*lit.a;
     if(lit.b>.001)a*=smoothstep(0.,lit.b,localUV.y/q);
     if(a<.008)discard;
     a*=actorReceiver(world,lit.r,lit.g);
     if(a<.008)discard;
     gl_FragColor=vec4(0.,0.,0.,a);return;
   }if(shadow>.5){float d=`],
  ["gl.shaderSource(s,source);gl.compileShader(s);","illumination.compile(s,type,source,'crowd');"],
  ["shadowStamp='',preparePromise", "preparePromise"],
  ["populationCache.clear();shadowStamp='';", "populationCache.clear();"],
  ["visible=rows.length;if(!visible)return;","visible=rows.length;const hero=illumination.hero(opt);if(!visible&&!hero){shadowStats={contact:0,projection:0,hero:0,tileDraws:0,uploadBytes:0};return;}"],
  ["const stamp=rows.map(n=>n.id).sort().join('|'),needsShadow=shadowStamp!==stamp,beams=","const beams="],
  ["let offset=0,shadowOffset=0;const batches=[];", "let offset=0,shadowOffset=0;const batches=[];nearby.length=casters.length=0;"],
  ["    if(needsShadow){for(let i=0;i<6;i++){const u=(layout[i][0]-.5)*.9,v=(layout[i][1]-.5)*.65,p=i*3;positions[p]=n.x+u;positions[p+1]=n.y+.015;positions[p+2]=n.z+v;}shadowOffset=fill(shadowData,shadowOffset,n,positions,frames,view,m,black,n.shadow===false?0:1);}",
   "    if(!n.aquatic&&n.distance<40&&illumination.actorVisible(n,opt))nearby.push(n);"],
  ["   gl.useProgram(program);field.bind();gl.uniformMatrix4fv",`   // Capture the world silhouette before any texture unit is changed. Same buffers and shadow pass.
   // A crowded dancefloor is bounded independently of the number of visual sprites or shops.
   const maxSkin=[16,42,56,72][rank],maxContact=[40,96,120,144][rank],reach=[17,31,35,40][rank];
   if(hero)nearby.push(hero);
   nearby.sort((a,b)=>a.distance-b.distance||(a.order||0)-(b.order||0));
   const contactCount=Math.min(maxContact,nearby.length);
   const skinCount=Math.min(maxSkin,contactCount);
   const edge=Math.min(reach,(nearby[skinCount]?.distance??Infinity)+1.1);
   for(let i=0;i<contactCount;i++){
    const n=nearby[i],sprite=n.hero?null:(n.frameSet==null?atlases[n.atlas]:atlases[n.atlas].frames[n.frameSet]);
    const width=n.hero?.64:n.mythWidth??n.height*sprite.aspect;
    const a=illumination.actorContact(n,width,positions);
    if(a)shadowOffset=fill(shadowData,shadowOffset,n,positions,frames,placeholder,placeholder,ink,a);
   }
   const contacts=shadowOffset/STRIDE;
   // Group masks by the existing sprite atlases, including the one texture already loaded for SCAR.
   nearby.length=skinCount;nearby.sort((a,b)=>a.atlas-b.atlas);
   let projectionCount=0,heroMask=0;
   for(const n of nearby){
    const fade=1.-smooth(clamp((n.distance-edge+6)/6,0,1));
    if(fade<=.002||!illumination.actorSource(n))continue;
    let texture=textures[n.atlas],width,pivot=.5,m,rect;
    if(n.hero){
     const pick=n.silhouette(illumination.shadowEye);if(!pick)continue;
     texture=pick.texture;width=pick.frame.width;pivot=pick.frame.pivot??.5;
     m=n.motion;m.height=pick.frame.height;
     rect=pick.frame.rect;
    }else{
     const atlas=atlases[n.atlas],sprite=n.frameSet==null?atlas:atlas.frames[n.frameSet];
     const view=facing(n.heading,illumination.shadowEye,n.x,n.z);
     m=n.mythMotion??n.motion;width=n.mythWidth??sprite.aspect*n.height;
     rect=sprite.rects[(view.t<.5?view.a:view.b)*2+(m.pose<.5?0:1)];
    }
    if(!texture||!rect||!illumination.project(n,m,width,positions,pivot))continue;
    let caster=casters.at(-1);
    if(!caster||caster.texture!==texture){caster={texture,start:shadowOffset/STRIDE,count:0};casters.push(caster);}
    caster.count+=6;projectionCount++;
    if(n.hero)heroMask=1;
    frames[0].set(rect);
    frames[0][1]+=rect[3]*illumination.shadowClip;
    frames[0][3]*=1.-illumination.shadowClip;
    const start=shadowOffset;
    shadowOffset=fill(shadowData,shadowOffset,n,positions,frames,placeholder,placeholder,illumination.shadowLight,fade*illumination.alpha);
    // r3.w is unused by the crowd/laser attributes. Six writes; no new attribute, buffer or draw.
    for(let i=0;i<6;i++)shadowData[start+i*STRIDE+20]=illumination.shadowW[i];
   }
   shadowStats={contact:contacts/6,projection:projectionCount,hero:heroMask,tileDraws:casters.length,uploadBytes:shadowOffset*4};
   gl.useProgram(program);field.bind();illumination.bind(program);gl.uniformMatrix4fv`],
  ["gl.uniform1f(shadowUniform,1);bind(shadowBuffer);if(needsShadow){gl.bufferSubData(gl.ARRAY_BUFFER,0,shadowData.subarray(0,shadowOffset));shadowStamp=stamp;}gl.drawArrays(gl.TRIANGLES,0,visible*6);gl.depthMask(true);",`if(shadowOffset){
    bind(shadowBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,shadowData.subarray(0,shadowOffset));
    if(casters.length){
     gl.uniform1f(shadowUniform,2);
     for(const part of casters){gl.bindTexture(gl.TEXTURE_2D,part.texture);gl.drawArrays(gl.TRIANGLES,part.start,part.count);}
     draws+=casters.length;
    }
    if(contacts){gl.uniform1f(shadowUniform,1);gl.drawArrays(gl.TRIANGLES,0,contacts);}
   }
   if(!contacts)draws--;
   gl.depthMask(true);`],
  ["maximumDrawsPerView:1+atlases.length","maximumDrawsPerView:2+2*atlases.length,characterShadows:{...shadowStats}"]
 ]);
}
function hero(source){
 return adapt('jogador',source,[
  ["  const fp=root.PVT_PLAYER_FP?.create(gl);","  const illumination=root.PVT_RAVE_IRRADIANCE.context(gl),castView={x:0,y:0,z:0,heading:0,eye:[0,0,0],pose:null};\n  const fp=root.PVT_PLAYER_FP?.create(gl);"],
  ["  function draw(opt){",`  let castAvatar=null;
  const picked={texture:null,frame:null};
  function silhouette(lamp){
   const eye=castView.eye;
   // Horizontal gaze from the light. Elevated camera poses never leak into the mask.
   eye[0]=lamp[0];eye[1]=castView.y+.90;eye[2]=lamp[2];
   const sel=V.select(castAvatar,castView),ready=textures.has(sel.atlas),fallback=D.atlases.idle;
   const frame=ready?D.atlases[sel.atlas]?.frames[sel.index]:fallback.frames[direction(castView.heading,eye,castView.x,castView.z)];
   if(!frame)return null;
   picked.texture=textures.get(ready?sel.atlas:'idle');picked.frame=frame;return picked;
  }
  function draw(opt){`],
  ["ride=opt.mountPreview;",`ride=opt.mountPreview;
   const casts=!ride&&textures.has('idle')&&illumination.setHero(opt,avatar,silhouette);
   if(casts){
    castView.x=opt.x;castView.y=opt.y;castView.z=opt.z;castView.heading=opt.heading||0;
    castView.pose=opt.pose;castAvatar=avatar;
   }
`],
  ["if(textures.has(name)){if(!opt.pose?.airborne){","if(textures.has(name)){if(!casts&&!opt.pose?.airborne){"]
 ]);
}
// Effect geometry used by the local camera. Keep the original 6 x 10 sphere,
// winding and blend order. Reuse one packed stream instead of spreading every vertex.
function stream(source){
 const lo=source.indexOf('let dynamic=[];'),hi=source.indexOf('prism:(x,y,z,w,d,h,rgb)=>',lo);
 const prev=source.slice(lo,hi);
 const sha=require('node:crypto').createHash('sha256').update(prev.replaceAll('\r','')).digest('hex');
 if(sha!=='a1044d66232f659597fbd24041b1dbb2baad9d276fb6d53d13332ef47dcd0795')throw Error('Rever fluxo de geometria dinâmica.');
 const next=`let geometryUpload=new Float32Array(16384),streamLength=0;
 function allocateFloats(count){
  const end=streamLength+count;
  if(end<=geometryUpload.length)return;
  let n=geometryUpload.length*2;
  while(n<end)n*=2;
  const next=new Float32Array(n);next.set(geometryUpload);geometryUpload=next;
 }
 function vertex(x,y,z,rgb,alpha){
  const k=streamLength,v=geometryUpload;
  v[k]=x;v[k+1]=y;v[k+2]=z;
  v[k+3]=rgb[0];v[k+4]=rgb[1];v[k+5]=rgb[2];v[k+6]=alpha;
  streamLength=k+7;
 }
 function corner(p,rgb,alpha){vertex(p[0],p[1],p[2],rgb,alpha);}
 function quad(a,b,c,d,rgb,alpha=1){
  allocateFloats(42);
  corner(a,rgb,alpha);corner(b,rgb,alpha);corner(c,rgb,alpha);
  corner(a,rgb,alpha);corner(c,rgb,alpha);corner(d,rgb,alpha);
 }
 const sphere=(()=>{
  const shape=[];
  function point(lat,lon){shape.push(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon));}
  for(let i=0;i<6;i++)for(let j=0;j<10;j++){
   const a=-Math.PI/2+i*Math.PI/6,b=a+Math.PI/6,u=j*Math.PI/5,v=u+Math.PI/5;
   point(a,u);point(a,v);point(b,v);point(a,u);point(b,v);point(b,u);
  }
  return new Float64Array(shape);
 })();
 function orb(x,y,z,rx,ry,rz,rgb,alpha=1){
  allocateFloats(2520);
  for(let i=0;i<sphere.length;i+=3)vertex(x+sphere[i]*rx,y+sphere[i+1]*ry,z+sphere[i+2]*rz,rgb,alpha);
 }
 const geometry={quad,orb,`;
 return adapt('fluxo Rave',source,[
  [prev,next],
  ['dynamic=[];scene.draw(geometry,viewer','streamLength=0;scene.draw(geometry,viewer'],
  ['dynamic=[];videoMaker.overlay','streamLength=0;videoMaker.overlay'],
  ['let geometryUpload=new Float32Array(0);',''],
  ['function flushGeometry(vp){if(!dynamic.length)return;', 'function flushGeometry(vp){if(!streamLength)return;'],
  ['if(geometryUpload.length<dynamic.length){let size=Math.max(1024,geometryUpload.length);while(size<dynamic.length)size*=2;geometryUpload=new Float32Array(size);}geometryUpload.set(dynamic);gl.bufferData(gl.ARRAY_BUFFER,geometryUpload.subarray(0,dynamic.length),gl.DYNAMIC_DRAW);',
    'gl.bufferData(gl.ARRAY_BUFFER,geometryUpload.subarray(0,streamLength),gl.DYNAMIC_DRAW);'],
  ['gl.drawArrays(gl.TRIANGLES,0,dynamic.length/7);','gl.drawArrays(gl.TRIANGLES,0,streamLength/7);']
 ]);
}
module.exports=Object.freeze({surfaces,crowd,hero,stream});
