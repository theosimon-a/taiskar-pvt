/* SPDX-License-Identifier: MIT · Copyright (c) 2026 Taiskar PVT contributors. */
/* Original directional cutout player and vehicle. No skeleton, motion capture or previous mount mesh. */
(function(root){'use strict';
 const D=root.PVT_PLAYER_25D_DATA,V=root.PVT_PLAYER_VIEW;if(!D)return;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>(a%(Math.PI*2)+Math.PI*2)%(Math.PI*2),mix=(a,b,t)=>a+(b-a)*t;
 const entries=Object.freeze([['dance','Dançar',8],['sway','Balançar',8],['applaud','Aplaudir',3],['wave','Acenar',3],['celebrate','Celebrar',4],['bow','Reverência',3],['stretch','Alongar',5],['talk','Conversar',4]].map(([id,name,duration])=>Object.freeze({id:'pvt-'+id,name,clip:'pvt.'+id,duration,loopDuration:duration,original:true})));
 function direction(heading,eye,x,z){if(Math.hypot(eye[0]-x,eye[2]-z)<.0001)return 0;return Math.round(wrap(heading-Math.atan2(eye[0]-x,eye[2]-z))/(Math.PI/2))%4;}
 function resolve(time,p={},view={}){
  time=Number.isFinite(time)?time:0;let atlas='idle',row=Math.floor(time*.55)%2,state='idle',sway=0;
  const phase=wrap((p.gaitPhase||0)*Math.PI*2)/(Math.PI*2),clip=String(p.previewClip||'').replace(/__loop$/,'');
  if(p.seated){state='riding';atlas='mount';row=0;}
  else if(p.airborne){atlas='air';row=(p.verticalSpeed??-1)>5?0:(p.verticalSpeed??-1)>0?1:2;state=row===0?'takeoff':row===1?'rising':'falling';}
  else if((p.landBlend||0)>.18){atlas='air';row=3;state='landing';}
  else if(p.moving){atlas=p.running?'run':'walk';row=p.running?Math.floor(phase*2):[0,1,2,1][Math.floor(phase*4)%4];state=p.running?'running':'walking';}
  else if(clip){const u=clamp(p.previewPhase||0,0,1),pulse=Math.sin(u*Math.PI*2*4),alt=pulse>0?0:1;state=clip;switch(clip){
   case'pvt.dance':atlas='dance';row=alt;sway=pulse*.018;break;
   case'pvt.sway':atlas='dance';row=2+alt;sway=pulse*.024;break;
   case'pvt.applaud':atlas='gesture';row=alt;break;
   case'pvt.wave':atlas=alt?'complement':'gesture';row=alt?0:2;sway=pulse*.012;break;
   case'pvt.celebrate':atlas='celebrate';row=alt;break;
   case'pvt.bow':atlas='celebrate';row=Math.sin(u*Math.PI)>.65?3:2;break;
   case'pvt.stretch':atlas=u>.5?'complement':'social';row=u>.5?1:0;sway=Math.sin(u*Math.PI*2)*.015;break;
   case'pvt.talk':atlas=alt?'complement':'social';row=alt?2:1;sway=pulse*.006;break;
   default:state='idle';
  }}
  const bob=p.moving&&!p.airborne?Math.cos(phase*Math.PI*4)*.012*clamp(p.moveBlend??1,0,1):Math.sin(time*1.65)*.002;
  const result={original:true,sprite25D:true,atlas,row,state,phase,sway,emotePhase:clamp(p.previewPhase||0,0,1),eye:[0,1.662+bob-(p.landBlend||0)*.035,.078],view};return V?V.motion(p,result):result;
 }
 root.PVT_AVATAR=Object.freeze({key:'pvt-player-25d-v1',height:D.height,resolve,entries,original:true,sprite25D:true});
 root.TAISKAR_EMOTE_CATALOG=Object.freeze({entries});
 // Keep persistent vehicle ID/control semantics; replace its active visual descriptor, not personal saves.
 const vehicle=root.PVT_VEHICLE,model=Object.freeze({id:'PVT_JS25D01',key:'pvt-jetski-25d-v1',name:'Jet ski · Oacley Obsidiana 2.5D',family:'Jet skis',bounds:{min:[-.83,0,-1.5],max:[.83,1.9,1.5]},placement:{scale:1,groundOffset:0,headingOffset:0},directions:4,visualRows:2,sprite25D:true,original:true});
 const entry=Object.freeze({id:vehicle?.id||'pvt-jetski-01',name:'Jet ski · Oacley Obsidiana 2.5D',modelId:model.id,original:true});
 root.PVT_VEHICLE=Object.freeze({...vehicle,model});
 root.TAISKAR_MOUNT_CATALOG=Object.freeze({entries:[entry],models:[model],get:id=>String(id)===entry.id?entry:null,getModel:id=>id===model.id?model:null});
 function create(gl){
  const fp=root.PVT_PLAYER_FP?.create(gl);let disposed=false,ready=false,emotesReady=false,mountReady=false,feeling=false,reach=0,lastTime=null,loads=new Map();const textures=new Map(),vertices=new Float32Array(30),buffer=gl.createBuffer();
  const stats={representation:'directional-2.5D',ready:false,draws:0,loaded:0,baseTextureBytes:0,state:'idle',feeling:false};
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Personagem 2.5D: '+gl.getShaderInfoLog(s));return s;}
  const vertex=shader(gl.VERTEX_SHADER,'attribute vec3 position;attribute vec2 uv;uniform mat4 vp;varying vec2 texUV;varying vec3 world;void main(){texUV=uv;world=position;gl_Position=vp*vec4(position,1.);}');
  const fragment=shader(gl.FRAGMENT_SHADER,'#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D image;uniform vec3 light;uniform float ultraviolet;uniform float shadow;uniform vec4 rayStart;uniform vec4 rayEnd;uniform vec3 rayColor;varying vec2 texUV;varying vec3 world;void main(){if(shadow>.5){float d=length((texUV-.5)*2.);float a=(1.-smoothstep(.1,1.,d))*.23;if(a<.005)discard;gl_FragColor=vec4(0.,0.,0.,a);return;}vec4 c=texture2D(image,texUV);if(c.a<.24)discard;float dye=smoothstep(.025,.16,min(c.g,c.b)-c.r)+smoothstep(.02,.13,min(c.r,c.b)-c.g)*.6;vec3 ray=rayEnd.xyz-rayStart.xyz;float t=clamp(dot(world-rayStart.xyz,ray)/max(dot(ray,ray),.001),0.,1.);float dist=length(world-rayStart.xyz-ray*t);float stripe=exp(-dist*dist/max(rayEnd.w*rayEnd.w,.0001))*rayStart.w;gl_FragColor=vec4(c.rgb*(light+dye*ultraviolet*.9)+rayColor*stripe,1.);}');
  const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Programa do personagem 2.5D indisponível.');
  const aPos=gl.getAttribLocation(program,'position'),aUV=gl.getAttribLocation(program,'uv'),U={};for(const name of['vp','image','light','ultraviolet','shadow','rayStart','rayEnd','rayColor'])U[name]=gl.getUniformLocation(program,name);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
  async function load(name){if(disposed)return false;if(textures.has(name))return true;if(loads.has(name))return loads.get(name);const atlas=D.atlases[name];if(!atlas)return false;
   const promise=new Promise((resolve,reject)=>{const image=new root.Image();image.onload=()=>{if(disposed||gl.isContextLost?.()){resolve(false);return;}let tex;try{const size=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048,(root.PVT_GRAPHICS?.profile?.().rank??2)===0?1024:2048);let upload=image;if(image.width>size||image.height>size){const canvas=root.document.createElement('canvas'),factor=Math.min(size/image.width,size/image.height);canvas.width=Math.max(1,Math.round(image.width*factor));canvas.height=Math.max(1,Math.round(image.height*factor));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Preparação de atlas indisponível.');ctx.drawImage(image,0,0,canvas.width,canvas.height);upload=canvas;}tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,upload);stats.baseTextureBytes+=upload.width*upload.height*4;gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);textures.set(name,tex);stats.loaded=textures.size;resolve(true);}catch(error){if(tex)gl.deleteTexture(tex);reject(error);}};image.onerror=()=>reject(Error('Não foi possível carregar '+atlas.texture));image.src=atlas.texture;});
   loads.set(name,promise);try{const ok=await promise;if(loads.get(name)===promise)loads.delete(name);return ok;}catch(error){if(loads.get(name)===promise)loads.delete(name);console.warn(error.message);return false;}
  }
  async function group(names){for(const name of names)if(!await load(name))return false;return !disposed;}
  async function prepare(){if(!V||!D.views)return false;ready=!!fp&&await fp.prepare()&&await group(['idle','walk','run','air',...V.required.filter(n=>n!=='v2-hands')]);stats.ready=ready;return ready;}
  async function prepareEmotes(){emotesReady=await fp.prepareEmotes()&&await group(['dance','gesture','celebrate','social','complement',...(V?.gestures||[])]);return emotesReady;}
  async function prepareMount(){mountReady=await fp.prepareMount()&&await group(['mount','mount-board','cockpit']);return mountReady&&!disposed;}
  function lighting(opt){const rgb=[.29+(opt.daylight??.1)*.4,.3+(opt.daylight??.1)*.4,.34+(opt.daylight??.1)*.4];let uv=0;for(const l of root.TAISKAR_PVT_LIGHTS?.records?.()||[]){const d=Math.hypot(opt.x-l.position[0],opt.y+.95-l.position[1],opt.z-l.position[2]),a=Math.max(0,1-d/l.radius);if(a){for(let k=0;k<3;k++)rgb[k]+=l.color[k]*l.power*a*a*.44;if(l.uv)uv+=a*l.power*.25;}}
   gl.uniform3fv(U.light,rgb.map(v=>clamp(v,.08,1.65)));gl.uniform1f(U.ultraviolet,clamp(uv,0,1.5));const ray=root.PVT_CROWD?.closestBeam?.({x:opt.x,y:opt.y,height:1.82,z:opt.z},root.TAISKAR_PVT_LIGHTS?.beams?.()||[]);gl.uniform4fv(U.rayStart,ray?[...ray.start,ray.power??1]:[0,0,0,0]);gl.uniform4fv(U.rayEnd,ray?[...ray.end,.065]:[0,0,0,.065]);gl.uniform3fv(U.rayColor,ray?.color||[0,0,0]);
  }
  const layout=[[0,1],[1,1],[1,0],[0,1],[1,0],[0,0]];
  function quad(corners,rect){let n=0;for(const [u,v]of layout){const p=corners[(v?0:2)+(u?1:0)];vertices[n++]=p[0];vertices[n++]=p[1];vertices[n++]=p[2];vertices[n++]=rect[0]+u*rect[2];vertices[n++]=rect[1]+v*rect[3];}gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);gl.drawArrays(gl.TRIANGLES,0,6);stats.draws++;}
  function card(opt,frame,sway=0){const dx=opt.eye[0]-opt.x,dz=opt.eye[2]-opt.z,len=Math.hypot(dx,dz),rx=len>.0001?dz/len:Math.cos(opt.heading||0),rz=len>.0001?-dx/len:-Math.sin(opt.heading||0),pivot=frame.pivot??.5,w=frame.width,h=frame.height;quad([[-pivot*w,0],[(1-pivot)*w,0],[-pivot*w+sway,h],[(1-pivot)*w+sway,h]].map(([x,y])=>[opt.x+rx*x,opt.y+y,opt.z+rz*x]),frame.rect);}
  function multiCard(opt,frame,selection,sway){
   if(selection.tier==='ground'){card(opt,frame,sway);return;}
   if(selection.atlas.startsWith('v2-overhead')){const b=V.basis(opt.heading||0);plane([opt.x,opt.y+.94,opt.z+.04],b.right.map(x=>-x),b.forward.map(x=>-x),frame.width,frame.height,frame.rect);return;}
   const dx=opt.eye[0]-opt.x,dz=opt.eye[2]-opt.z,len=Math.hypot(dx,dz)||1,rx=dz/len,rz=-dx/len,se=Math.sin(selection.elevation),ce=Math.cos(selection.elevation),up=[-dx/len*se,ce,-dz/len*se];
   const h=V.projectedHeight(selection.elevation,frame),w=frame.width,pivot=frame.pivot??.5;quad([[-pivot*w,0],[(1-pivot)*w,0],[-pivot*w,h],[(1-pivot)*w,h]].map(([x,y])=>[opt.x+rx*x+up[0]*y,opt.y+up[1]*y,opt.z+rz*x+up[2]*y]),frame.rect);
  }
  function plane(center,right,up,w,h,rect){quad([[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].map(([u,v])=>center.map((x,k)=>x+right[k]*u*w+up[k]*v*h)),rect);}
  function draw(opt){if(!ready||disposed||gl.isContextLost?.())return false;const now=Number.isFinite(opt.time)?opt.time:0;if(lastTime!==now){const dt=lastTime===null?0:clamp(now-lastTime,0,.05);reach=mix(reach,feeling?1:0,1-Math.exp(-dt*12));lastTime=now;}const avatar=opt.avatar||resolve(now,opt.pose||{},opt.avatarAim||{}),ride=opt.mountPreview;
   gl.useProgram(program);gl.uniformMatrix4fv(U.vp,false,opt.vp);gl.uniform1i(U.image,0);gl.activeTexture(gl.TEXTURE0);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [a,size,offset]of[[aPos,3,0],[aUV,2,12]]){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,20,offset);}gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform1f(U.shadow,0);lighting(opt);
   const dir=direction(opt.heading||0,opt.eye,opt.x,opt.z);stats.state=ride?'mount-'+ride.phase:avatar.state;stats.feeling=!!feeling;stats.mode=opt.firstPerson?'first-person':'third-person';stats.eye=avatar.eye;
   if(opt.firstPerson){
    const drawn=fp?.draw(opt,avatar,reach);if(drawn)stats.draws++;stats.view={tier:'first-person',volumetric:true};
   }else{
    const transition=ride&&ride.phase!=='riding'&&(ride.progress||0)<.88,selection=ride?null:V.select(avatar,opt),name=ride&&mountReady?(transition?'mount-board':'mount'):selection.atlas,atlas=D.atlases[name],row=ride?(transition?((ride.progress||0)<.45?0:1):(ride.moving?1:0)):avatar.row,frame=atlas.frames[ride?clamp(row,0,atlas.rows-1)*4+dir:selection.index];stats.view=selection?{direction:selection.direction,elevation:selection.elevation,tier:selection.tier,atlas:name,index:selection.index}:null;gl.bindTexture(gl.TEXTURE_2D,textures.get(name)||textures.get('idle'));
    if(textures.has(name)){if(!opt.pose?.airborne){gl.uniform1f(U.shadow,1);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);plane([opt.x,opt.y+.012,opt.z],[1,0,0],[0,0,1],ride?1.3:.65,ride?2.3:.48,[0,0,1,1]);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(U.shadow,0);}if(ride)card(opt,frame,avatar.sway||0);else multiCard(opt,frame,selection,avatar.sway||0);}
   }
   gl.disableVertexAttribArray(aPos);gl.disableVertexAttribArray(aUV);return true;
  }
  function setFeeling(value){feeling=!!value;if(!feeling&&root.document?.hidden)reach=0;}
  function dispose(){if(disposed)return;disposed=true;feeling=false;fp?.dispose();for(const tex of textures.values())gl.deleteTexture(tex);textures.clear();ready=emotesReady=mountReady=false;stats.ready=false;stats.baseTextureBytes=0;stats.loaded=0;gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  return{prepare,prepareEmotes,prepareMount,draw,setFeeling,dispose,ready:()=>ready,mountReady:()=>mountReady,stats:()=>({...stats,baseTextureBytes:stats.baseTextureBytes+(fp?.stats().baseTextureBytes||0),viewBody:fp?.stats(),reach,disposed})};
 }
 root.PVT_PLAYER_25D=Object.freeze({create,resolve,direction,entries});
})(globalThis);
