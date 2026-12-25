/* SPDX-License-Identifier: MIT · Original authored first-person sprite compositor. */
/* Strictly 2.5D: photographic pose cards, never a body mesh, skeleton or extruded limb. */
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,wrap=t=>((t%1)+1)%1;
const sequence=[['base',1],['walk',2],['walk',3],['walk',0],['base',2],['walk',0],['walk',1],['walk',2]];
function select(opt,avatar,reach=0){
 const p=opt.pose||{},down=-(Number.isFinite(opt.viewPitch)?opt.viewPitch:(opt.avatarAim?.pitch||0)),yaw=opt.avatarAim?.yaw||0,phase=wrap((p.forward??1)<-.35?1-(p.gaitPhase||0):(p.gaitPhase||0)),ride=opt.mountPreview;let atlas='base',frame=0,state='idle',composition='body';
 if(ride){atlas='cockpit';state='riding';composition='cockpit';frame=Math.abs(yaw)>.5?(yaw>0?2:3):down>1.30?4:0;if(Math.abs(yaw)<=.5&&down<=1.30){const photos=root.PVT_PLAYER_FP_DATA?.atlases.cockpit?.frames,target=-.46+.84*down;for(const i of[0,5,1]){const f=photos?.[i];if(!f)continue;const h=2.04*(opt.aspect||1.6)/f.aspect,capacity=-1.06+h*(f.rootCutY-f.consoleY);frame=i;if(target<=capacity+.002)break;}}
  if(ride.phase==='boarding'||ride.phase==='leaving'){atlas='cockpit-board';frame=clamp(Math.floor((ride.progress||0)*4),0,3);state=ride.phase+'-'+frame;}
  else if(Math.abs(yaw)<.5&&down<.55){if(Math.abs(p.turnRate||0)>.35){atlas='cockpit-steer';frame=(p.turnRate||0)>0?0:1;state=frame?'ride-turn-right':'ride-turn-left';}else if((p.acceleration||0)>1.2){atlas='cockpit-steer';frame=2;state='ride-accelerate';}else if((p.acceleration||0)<-1.2){atlas='cockpit-steer';frame=3;state='ride-brake';}}
 }
 else if(reach>.08){atlas=down>.7?'feel':'feel-forward';state=reach<.55?'feel-extend':'feel-hold';composition='gesture';frame=(down>.7?2:0)+(reach>.55?1:0);}
 else if(avatar.state?.startsWith('pvt.')){const id=avatar.state.slice(4);atlas='emote-'+id;frame=(down>.7?2:0)+(Math.sin((avatar.emotePhase||0)*Math.PI*2*(id==='wave'?3:id==='applaud'?4:2))>0?0:1);state=avatar.state;composition='gesture';}
 else if(p.airborne){atlas='air';state=(p.verticalSpeed||0)>5?'takeoff':(p.verticalSpeed||0)>0?'rising':'falling';frame=state==='takeoff'?0:state==='rising'?1:2;}
 else if((p.landBlend||0)>.18){atlas='air';frame=3;state='landing';}
 else if((p.landBlend||0)>.035){atlas='base';frame=3;state='landing-recover';}
 else if(Math.abs(yaw)>.50){atlas='views';frame=Math.abs(yaw)>1.32?(yaw>0?2:3):yaw>0?0:1;state=p.moving?'look-move':'look-idle';}
 else if(p.moving&&Math.abs(p.side||0)>.65){atlas='strafe';frame=((p.side||0)>0?0:2)+Math.floor(phase*2);state=(p.side||0)>0?'strafe-left':'strafe-right';}
 else if(p.moving){if(p.running||(p.runBlend||0)>.5){atlas='run';frame=[0,1,2,3][Math.floor(phase*4)];state=(p.forward??1)<-.35?'run-backward':'running';}else{[atlas,frame]=sequence[Math.floor(phase*sequence.length)];state=(p.forward??1)<-.35?'walk-backward':'walking';}}
 else if((p.moveBlend||0)>.12){atlas='walk';frame=phase<.5?0:2;state='settling';}
 return{atlas,frame,state,composition,down,yaw,phase};
}
function layout(s,opt){
 const source=root.PVT_PLAYER_FP_DATA?.atlases[s.atlas],photo=source?.frames[s.frame],aspect=opt.aspect||1.6,verticalFov=(opt.fov||66)*Math.PI/180,sourceAspect=photo?.aspect||source?.aspect||1,shift=clamp(Math.sin(s.yaw)*.22,-.25,.25);let top,bottom,width;
 if(s.composition==='cockpit'&&photo?.panorama){
  width=2.04;const height=width*aspect/sourceAspect;let target=-.46+.84*s.down;
  if(photo.consoleY!==null&&photo.consoleY!==undefined){target=Math.min(target,-1.06+height*(photo.rootCutY-photo.consoleY));top=target+height*photo.consoleY;bottom=top-height;}
  else{bottom=-1.14+clamp((s.down-(s.frame===4?1.48:.55))*.55,-.3,.05);top=bottom+height;}
  const left=-width/2;let move=0;const rootY=top-height*photo.rootCutY;if(rootY>-1.04)move=Math.min(move,-1.04-rootY);for(let k=0;k<2;k++){const x=left+(photo.cutX?.[k]??k)*width,y=top-height*(photo.cutEdges?.[k]??1);if((photo.cutEdges?.[k]??1)<1&&x>-.999&&x<.999&&y>-1.04)move=Math.min(move,-1.04-y);}top+=move;bottom+=move;
  return{left,right:left+width,top,bottom,visible:top>-.99};
 }
 if(s.composition==='cockpit'){throw Error('Cockpit panorama metadata missing');}
 else if(s.composition==='gesture'&&s.down<=.7){top=.86;bottom=-1.20;width=(top-bottom)*sourceAspect/aspect;}
 else{const footAngle=78*Math.PI/180;top=clamp(Math.tan(clamp(s.down-footAngle,-1.2,.4))/Math.tan(verticalFov/2)+.20,-2.9,.75);bottom=top-1.85;width=(top-bottom)*sourceAspect/aspect;}
 let left=s.atlas==='feel-forward'?.08:-width*.5+shift;
 // Fit the photographed cut boundaries below/outside the actual viewport, not by stretching limbs.
 for(let n=0;n<4&&photo;n++){
  let height=top-bottom,required=height;
  if(photo.rootCutY>0)required=Math.max(required,(top+1.04)/photo.rootCutY);
  for(let k=0;k<2;k++){const y=photo.cutEdges?.[k]??1,x=left+(photo.cutX?.[k]??k)*width;if(y<1&&y>0&&x>-.999&&x<.999)required=Math.max(required,(top+1.04)/y);}
  if(required<=height+.00001)break;bottom=top-required;width=required*sourceAspect/aspect;left=s.atlas==='feel-forward'?.08:-width*.5+shift;
 }
 return{left,right:left+width,top,bottom,visible:top>-.99};
}
function create(gl){
 const D=root.PVT_PLAYER_FP_DATA,textures=new Map(),loads=new Map(),vertices=new Float32Array(30),buffer=gl.createBuffer();let dead=false,ready=false,bytes=0,last=null;const stats={representation:'authored-first-person-2.5D',draws:0,vertices:6,ready:false,state:'idle'};
 function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const vs=shader(gl.VERTEX_SHADER,'attribute vec3 position;attribute vec2 uv;varying vec2 tc;varying vec2 screen;void main(){tc=uv;screen=position.xy;gl_Position=vec4(position,1.);}');
 const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D image;uniform vec3 light;uniform float ultraviolet;uniform vec4 beam;uniform float beamWidth;uniform vec3 beamColor;varying vec2 tc;varying vec2 screen;void main(){vec4 c=texture2D(image,tc);if(c.a<.35)discard;float dye=smoothstep(.025,.16,min(c.g,c.b)-c.r)+smoothstep(.02,.13,min(c.r,c.b)-c.g)*.6;float stripe=exp(-pow((dot(screen,beam.xy)-beam.z)/max(.012,beamWidth),2.))*beam.w;gl_FragColor=vec4(c.rgb*(light+dye*ultraviolet*.8)+beamColor*stripe,1.);}');
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const aPos=gl.getAttribLocation(program,'position'),aUV=gl.getAttribLocation(program,'uv'),U={};for(const n of['image','light','ultraviolet','beam','beamWidth','beamColor'])U[n]=gl.getUniformLocation(program,n);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
 async function loadImage(name,descriptor){if(dead)return false;if(textures.has(name))return true;if(loads.has(name))return loads.get(name);const a=descriptor||D?.atlases[name];if(!a)return false;const job=new Promise(resolve=>{const im=new root.Image();im.onload=()=>{if(dead||gl.isContextLost?.())return resolve(false);let made=null;try{let upload=im;const cap=(root.PVT_GRAPHICS?.profile?.().rank??2)===0?512:1024;if(im.width>cap){const canvas=root.document.createElement('canvas');canvas.width=cap;canvas.height=cap;canvas.getContext('2d').drawImage(im,0,0,cap,cap);upload=canvas;}const tex=made=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,upload);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);textures.set(name,tex);bytes+=upload.width*upload.height*4;resolve(true);}catch(e){if(made)gl.deleteTexture(made);console.warn(e);resolve(false);}};im.onerror=()=>{loads.delete(name);resolve(false);};im.src=a.texture;});loads.set(name,job);const ok=await job;if(!ok)loads.delete(name);return ok;}
 async function load(name){const a=D?.atlases[name];if(!a)return false;if(a.multiTexture){for(let i=0;i<a.frames.length;i++)if(!await loadImage(name+'@'+i,a.frames[i]))return false;return !dead;}return loadImage(name,a);}
 async function group(names){for(const name of names)if(!await load(name))return false;return!dead;}
 async function prepare(){ready=await group(['base','walk','run','air','views','feel','feel-forward','strafe']);stats.ready=ready;return ready;}
 async function prepareEmotes(){return group(['dance','sway','applaud','wave','celebrate','bow','stretch','talk'].map(n=>'emote-'+n));}
 async function prepareMount(){return group(['cockpit','cockpit-steer','cockpit-board']);}
 function draw(opt,avatar,reach=0){if(!ready||dead||gl.isContextLost?.())return false;const s=select(opt,avatar,reach),a=D.atlases[s.atlas],frame=a?.frames[s.frame],tex=textures.get(frame?.texture?s.atlas+'@'+s.frame:s.atlas);if(!a||!frame||!tex)return false;const box=layout(s,opt);stats.state=s.state;stats.atlas=s.atlas;stats.frame=s.frame;stats.layout=box;last=s;if(!box.visible)return true;
  const o=frame.opaqueRect||[0,0,1,1],w=box.right-box.left,h=box.top-box.bottom,left=box.left+w*o[0],right=left+w*o[2],top=box.top-h*o[1],bottom=top-h*o[3],positions=[[left,bottom],[right,bottom],[left,top],[left,top],[right,bottom],[right,top]],uv=[[0,1],[1,1],[0,0],[0,0],[1,1],[1,0]],fr=frame.rect,r=[fr[0]+o[0]*fr[2],fr[1]+o[1]*fr[3],fr[2]*o[2],fr[3]*o[3]];for(let i=0;i<6;i++){const j=i*5;vertices[j]=positions[i][0];vertices[j+1]=positions[i][1];vertices[j+2]=-.90;vertices[j+3]=r[0]+uv[i][0]*r[2];vertices[j+4]=r[1]+uv[i][1]*r[3];}
  const rgb=[.33+(opt.daylight??.1)*.4,.34+(opt.daylight??.1)*.4,.38+(opt.daylight??.1)*.4];let ultraviolet=0;for(const l of root.TAISKAR_PVT_LIGHTS?.records?.()||[]){const d=Math.hypot(opt.x-l.position[0],opt.y+1-l.position[1],opt.z-l.position[2]),t=Math.max(0,1-d/l.radius);if(t){for(let k=0;k<3;k++)rgb[k]+=l.color[k]*l.power*t*t*.44;if(l.uv)ultraviolet+=l.power*t*.25;}}
  gl.useProgram(program);gl.uniform1i(U.image,0);gl.uniform3fv(U.light,rgb.map(v=>clamp(v,.08,1.65)));gl.uniform1f(U.ultraviolet,clamp(ultraviolet,0,1.5));const ray=root.PVT_CROWD?.closestBeam?.({x:opt.x,y:opt.y,height:1.82,z:opt.z},root.TAISKAR_PVT_LIGHTS?.beams?.()||[]),M=opt.vp;let projected=false;if(ray&&M){const project=p=>{const w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];return w>.001?[(M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w,(M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w]:null;},a=project(ray.start),b=project(ray.end);if(a&&b){const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len>.0001){const nx=-dy/len,ny=dx/len;gl.uniform4fv(U.beam,[nx,ny,nx*a[0]+ny*a[1],ray.power??1]);gl.uniform3fv(U.beamColor,ray.color||[0,0,0]);projected=true;}}}if(!projected){gl.uniform4fv(U.beam,[0,0,0,0]);gl.uniform3fv(U.beamColor,[0,0,0]);}gl.uniform1f(U.beamWidth,.018);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);for(const[a,n,o]of[[aPos,3,0],[aUV,2,12]])if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,20,o);}gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,6);for(const a of[aPos,aUV])if(a>=0)gl.disableVertexAttribArray(a);stats.draws++;return true;
 }
 function dispose(){if(dead)return;dead=true;for(const t of textures.values())gl.deleteTexture(t);textures.clear();bytes=0;ready=stats.ready=false;gl.deleteBuffer(buffer);gl.deleteProgram(program);}
 return{prepare,prepareEmotes,prepareMount,draw,dispose,stats:()=>({...stats,baseTextureBytes:bytes,disposed:dead,selection:last})};
}
root.PVT_PLAYER_FP=Object.freeze({create,select,layout,original:true,sprite25D:true});
})(globalThis);
