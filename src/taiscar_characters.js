/* MIR4 Maga modular native rigs plus existing Quaternius CC0 rigs. CPU skinning is cached; indexed textured GPU draw. */
(function(root){'use strict';
 const ID=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),cache=new Map(),loads=new Map();let generation=0;let stats={ready:0,draws:0,triangles:0,skinMs:0};
 function array(s,Type){const raw=atob(s),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);return new Type(b.buffer);}
 function mul(a,b,out=new Float32Array(16)){for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return out;}
 function trs(t,q,s){const[x,y,z,w]=q,x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;return new Float32Array([(1-(yy+zz))*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0,(xy-wz)*s[1],(1-(xx+zz))*s[1],(yz+wx)*s[1],0,(xz+wy)*s[2],(yz-wx)*s[2],(1-(xx+yy))*s[2],0,...t,1]);}
 function qm(a,b){return[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];}
 function prepareRig(r){r.inverse=array(r.inverse,Float32Array);r.parents=Array(r.nodes.length).fill(-1);r.names={};r.nodes.forEach((n,i)=>{r.names[n.name]=i;n.t=n.translation||[0,0,0];n.q=n.rotation||[0,0,0,1];n.s=n.scale||[1,1,1];for(const c of n.children||[])r.parents[c]=i;});return r;}
 // Stage-only option; procedural arts, user imports and physical stage pieces keep the old pulse.
 function authoredStagePulse(spec,motion){
  if(spec?.vjPulse3d!==true||spec?.imported!==true||spec?.stageAsset!==true||!(motion?.[0]>0))return 0;
  const [pulse,,phase,seed]=motion;
  if(!Number.isFinite(pulse)||!Number.isFinite(phase)||!Number.isFinite(seed))return 0;
  const peak=.15+.85*Math.pow(.5+.5*Math.cos(phase+seed*.16),3);
  return Math.min(.05,.10*pulse*peak);
 }
 const discardedTextures=new WeakSet();
 const pvtTextures=new WeakMap();
 function pvtTexture(gl,url,repeat){let pool=pvtTextures.get(gl);if(!pool){pool=new Map();pvtTextures.set(gl,pool);}if(!pool.has(url)){let resolve;const ready=new Promise(r=>resolve=r),tex=imageTexture(gl,url,repeat,resolve);pool.set(url,{tex,ready});}return pool.get(url);}
 const assetRequests=new Map();root.__TAISKAR_ASSET_READY__=(key,value)=>{const q=assetRequests.get(key);if(q){assetRequests.delete(key);if(q.pvtTimer)clearTimeout(q.pvtTimer);q.resolve(value);}};
 function asset(key){if(root.PVT_ASSET_LIBRARY?.get(key))return root.PVT_ASSET_LIBRARY.asset(key);if(root.PVT_WORLD_TERRAIN?.key===key)return Promise.resolve(root.PVT_WORLD_TERRAIN.build());if(assetRequests.has(key))return assetRequests.get(key).promise;let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;}),script=document.createElement('script');assetRequests.set(key,{promise,resolve,reject});if(key.startsWith('pvt_')){const q=assetRequests.get(key);q.pvtTimer=setTimeout(()=>{if(assetRequests.get(key)!==q)return;script.remove();assetRequests.delete(key);reject(Error('Tempo de carregamento de PVT esgotado.'));},20000);}script.src='characters/'+key+'.data.js';script.onload=()=>script.remove();script.onerror=()=>{script.remove();const q=assetRequests.get(key);if(q?.pvtTimer)clearTimeout(q.pvtTimer);assetRequests.delete(key);reject(Error('Recurso local ausente: '+key));};document.head.append(script);return promise;}
 function imageTexture(gl,url,repeat=false,pvtReady=null){const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([230,220,205,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(url){const im=new Image();im.onload=()=>{if(gl.isContextLost()||discardedTextures.has(tex))return;gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);let upload=im;if(url.startsWith('data:image/')){const maximum=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048,(root.PVT_GRAPHICS?.profile().rank??1)===0?1024:(root.PVT_GRAPHICS?.profile().rank??1)===3?4096:2048),target=root.document.createElement('canvas');target.width=Math.min(maximum,2**Math.ceil(Math.log2(im.width)));target.height=Math.min(maximum,2**Math.ceil(Math.log2(im.height)));target.getContext('2d').drawImage(im,0,0,target.width,target.height);upload=target;}if(url.includes('/first-set/')&&((im.width&(im.width-1))||(im.height&(im.height-1)))){const target=root.document.createElement('canvas');target.width=target.height=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048);target.getContext('2d').drawImage(im,0,0,target.width,target.height);upload=target;}gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,upload);if((url.includes('pvt-surfaces-v1/')||url.includes('pvt-operator-v1/')||url.includes('pvt-jetski-v1/')||url.startsWith('data:image/'))&&!(upload.width&(upload.width-1))&&!(upload.height&(upload.height-1))){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const ext=gl.getExtension?.('EXT_texture_filter_anisotropic');if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(root.PVT_GRAPHICS?.profile().anisotropy||4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||1));}if(repeat&&!(upload.width&(upload.width-1))&&!(upload.height&(upload.height-1))){const pvtWrap=url.endsWith('/first-set/fabric.png')?gl.MIRRORED_REPEAT:gl.REPEAT;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,pvtWrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,pvtWrap);}pvtReady?.(true);};if(pvtReady)im.onerror=()=>pvtReady(false);im.src=url;}return tex;}
 async function load(gl,key){if(cache.has(key))return cache.get(key);if(loads.has(key))return loads.get(key);const requestGeneration=generation;const request=(async()=>{try{const m=await asset(key);if(requestGeneration!==generation)return null;if(root.PVT_CANOPY_CLEARANCE&&key===root.PVT_CANOPY_CLEARANCE.key)m.primitives=m.primitives.filter((p,i)=>{if(p.pvtOriginalPrimitive===undefined)p.pvtOriginalPrimitive=i;return !root.PVT_CANOPY_CLEARANCE.hiddenPrimitive(key,p,p.pvtOriginalPrimitive);});if(m.rig)prepareRig(m.rig);m.key=key;m.lastTick=-1;m.lastPose='';m.global=[];m.jointMatrices=[];for(const p of m.primitives){for(const[k,T]of[['p',Float32Array],['n',Float32Array],['uv',Float32Array],['j',Uint8Array],['w',Float32Array],['i',Uint16Array]])if(p[k])p[k]=array(p[k],T);if(p.pieceId){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let j=0;j<p.p.length;j++) {const k=j%3;lo[k]=Math.min(lo[k],p.p[j]);hi[k]=Math.max(hi[k],p.p[j]);}p.vjCenter=lo.map((v,k)=>(v+hi[k])/2);}p.out=new Float32Array(p.count*8);for(let i=0;i<p.count;i++){p.out[i*8+6]=p.uv[i*2];p.out[i*8+7]=p.uv[i*2+1];}p.vb=gl.createBuffer();p.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.i,gl.STATIC_DRAW);if(key.startsWith('pvt_')){for(const f of p.frames||[]){f.p=array(f.p,Float32Array);f.uv=array(f.uv,Float32Array);}p.surface=key.startsWith('pvt_import_')&&p.surface?p.surface:root.PVT_SURFACES?.describe(key,p,m.primitives.indexOf(p));const t=pvtTexture(gl,p.surface?.albedo||p.texture,!!m.repeatTextures||p.surface?.layout===2);if(p.surface?.packed){const material=pvtTexture(gl,p.surface.packed,!!m.repeatTextures||p.surface.layout===2);p.surfaceTex=material.tex;p.surfaceReady=material.ready;if(p.surface.height){if(key==='pvt_world_bosque_aurora'&&p.surface.layout===4&&p.surface.height==='art/pvt-surfaces-v1/worlds/bosque-aurora-detail.png'&&root.PVT_SOLO_V1!==false){
 const ground=pvtTexture(gl,'art/pvt-surfaces-v1/worlds/bosque-solo-v1.png',true);
 p.surfaceHeightTex=ground.tex;
 p.surface=Object.freeze({...p.surface,layout:3});
 p.surfaceHeightReady=ground.ready.then(ok=>{
   if(ok){p.surface=Object.freeze({...p.surface,layout:5});return true;}
   const old=pvtTexture(gl,p.surface.height,false);
   p.surfaceHeightTex=old.tex;
   p.surface=Object.freeze({...p.surface,layout:4});
   return old.ready;
 });
}else{const height=pvtTexture(gl,p.surface.height,false);p.surfaceHeightTex=height.tex;p.surfaceHeightReady=height.ready;}}}p.tex=t.tex;p.pvtReady=t.ready;}else{p.tex=imageTexture(gl,root.TAISKAR_PSYCHEDELIC_ART?.resolve(key,p.texture)||p.texture,!!m.repeatTextures);if(key==='mir4_mage_s023_face')p.nativeAlphaTex=imageTexture(gl,p.texture,false);}}root.PVT_WALKABLE?.register(key,m);cache.set(key,m);stats.ready=cache.size;return m;}catch(e){console.warn('Modelo de personagem indisponível:',key,e.message);return null;}})();loads.set(key,request);return request;}
 function skin(gl,m,time,pose,quality){if(m.nativeBindOnly&&m.nativeBindPrepared&&!pose?.nativeFrame)return;if(pose?.frozen){m.freezeAt??=time;time=m.freezeAt;}else delete m.freezeAt;const hz=m.nativeBindOnly?(quality==='low'?24:quality==='high'?60:45):(quality==='low'?12:24),name='mir4-native',tick=Math.floor(time*hz),key=[pose?.frozen?'frozen':pose?.knocked?'knocked':'normal',name||'locomotion',pose?.airborne?'air':pose?.moving?(pose?.running?'run':'walk'):pose?.idleClip||'idle',Math.round((pose?.progress||0)*48),pose?.classId||'',pose?.weaponTemplate||'',pose?.skill||'',pose?.nativeClip||'',pose?.nativeInstance||''].join(':');if(tick===m.lastTick&&key===m.lastPose)return;const start=performance.now();m.lastTick=tick;m.lastPose=key;const r=m.rig,locals=r.nodes.map(n=>({t:n.t,q:n.q,s:n.s}));
  if(m.nativeBindOnly&&pose?.nativeFrame){for(const [bone,value]of pose.nativeFrame){const i=r.names[bone];if(i===undefined)continue;locals[i].q=qm(r.nodes[i].q,value.q);if((m.nativeTranslations||pose?.nativeRider)&&bone!=='Root'&&value.t){const delta=bone===m.nativeMotionRoot?[0,Math.max(-m.nativeRootVerticalLimit,Math.min(m.nativeRootVerticalLimit,value.t[1])),0]:value.t;locals[i].t=r.nodes[i].t.map((v,k)=>v+delta[k]);}else if(bone==='weapon01'&&value.t)locals[i].t=r.nodes[i].t.map((v,k)=>v+value.t[k]);if(!m.nativeTranslations&&!pose?.nativeRider&&bone==='Pelvis')locals[i].t=[r.nodes[i].t[0],r.nodes[i].t[1]+value.dy,r.nodes[i].t[2]];}}
  const resolved=new Set();function matrix(i){if(resolved.has(i))return m.global[i];const n=r.nodes[i],l=locals[i],local=n.matrix?new Float32Array(n.matrix):trs(l.t,l.q,l.s),parent=r.parents[i];m.global[i]=parent>=0?mul(matrix(parent),local):local;resolved.add(i);return m.global[i];}
  for(let j=0;j<r.joints.length;j++)m.jointMatrices[j]=mul(matrix(r.joints[j]),r.inverse.subarray(j*16,j*16+16));
  for(const p of m.primitives){const inf=p.influences;for(let i=0;i<p.count;i++){const x=p.p[i*3],y=p.p[i*3+1],z=p.p[i*3+2],nx=p.n[i*3],ny=p.n[i*3+1],nz=p.n[i*3+2];let a=0,b=0,c=0,na=0,nb=0,nc=0;for(let k=0;k<inf;k++){const w=p.w[i*inf+k];if(m.nativeBindOnly?w<=0:w<.001)continue;const q=m.jointMatrices[p.j[i*inf+k]];if(!q)continue;a+=(q[0]*x+q[4]*y+q[8]*z+q[12])*w;b+=(q[1]*x+q[5]*y+q[9]*z+q[13])*w;c+=(q[2]*x+q[6]*y+q[10]*z+q[14])*w;na+=(q[0]*nx+q[4]*ny+q[8]*nz)*w;nb+=(q[1]*nx+q[5]*ny+q[9]*nz)*w;nc+=(q[2]*nx+q[6]*ny+q[10]*nz)*w;}const o=i*8;p.out[o]=a;p.out[o+1]=b;p.out[o+2]=c;p.out[o+3]=na;p.out[o+4]=nb;p.out[o+5]=nc;}gl.bindBuffer(gl.ARRAY_BUFFER,p.vb);gl.bufferData(gl.ARRAY_BUFFER,p.out,gl.DYNAMIC_DRAW);}
  if(m.nativeBindOnly)m.nativeBindPrepared=true;stats.skinMs+=performance.now()-start;
 }
 function create(gl,{nativePreview=false}={}){const player25D=!nativePreview&&root.PVT_PLAYER_25D?.create(gl);const mappingKeys=new Set([...(root.PVT_MAPPING?.catalog().map(o=>o.key)||[]),...(root.PVT_MAP_TEMPLATES||[]).map(o=>o.key),...(root.TAISKAR_PVT_DATA?.keys||[]),...(root.TAISKAR_PVT_RAVE_DATA?.keys||[])]);pvtTextures.delete(gl);generation++;cache.clear();loads.clear();stats.ready=0;const lightData=gl.createTexture(),lightGrid=gl.createTexture();let lightRevision=-1;
 function bindLightTexture(tex,unit,width,height,data){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(tex.pvtAllocated)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);else{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,data);tex.pvtAllocated=true;}}
const hasDerivatives=!!gl.getExtension?.('OES_standard_derivatives');let program;function shader(type,source){if(type===gl.FRAGMENT_SHADER)source=(hasDerivatives?"#extension GL_OES_standard_derivatives : enable\n#define PVT_DERIVATIVES 1\n":"")+"#define PVT_SCALE "+(root.PVT_MAPS?.scale()||1).toFixed(1)+"\n"+source;const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`precision highp float;attribute vec3 p;attribute vec3 normal;attribute vec2 uv;uniform mat4 vp;uniform vec3 vjCenter;uniform vec4 vjMotion;uniform float vjPulse3d;uniform vec4 vjSpin;uniform vec3 vjSpinPivot;uniform vec3 mappingTilt;uniform vec3 speakerPiston;uniform float mappingMorph;uniform vec3 mappingSize;uniform vec3 origin;uniform float angle;uniform float scale;uniform mediump float effectTime;uniform mediump float materialMode;uniform mediump float raveVisual;varying mediump vec3 worldP;varying mediump vec3 N;varying mediump vec3 localP;varying mediump vec3 localNormal;varying mediump vec2 tex;varying mediump float dist;uniform vec3 eye;vec3 spinRotate(vec3 v,vec3 axis,float cs,float sn){return v*cs+cross(axis,v)*sn+axis*dot(axis,v)*(1.-cs);}void main(){float c=cos(angle),s=sin(angle);vec3 q=p+speakerPiston;vec3 stageNormal=normal;if(raveVisual>.5&&materialMode>5.5&&materialMode<7.5){float amp=materialMode<6.5?.016:.10;q+=normal*amp*sin(p.x*3.+effectTime*.55)*cos(p.y*2.+p.z*2.+effectTime*.38);}if(raveVisual>.5&&materialMode>9.5&&materialMode<10.5){float rr=length(p.xy),aa=atan(p.y,p.x+.00001),edge=1.-smoothstep(.40,.5,rr);q.z+=.035*edge*sin(rr*36.+effectTime*1.3+.7*sin(aa*6.+effectTime*.2));q.xy*=1.+.025*edge*sin(rr*20.-effectTime*.7);}if(vjMotion.x>0.0001||vjMotion.y>0.0001){float ph=vjMotion.z,se=vjMotion.w,mo=vjMotion.y,pu=vjMotion.x;vec3 r=q-vjCenter;float twist=mo*.14*sin(ph*.5+se+r.y*8.);float ct=cos(twist),st=sin(twist);q=vjCenter+vec3(r.x*ct-r.y*st,r.x*st+r.y*ct,r.z);stageNormal.xy=vec2(stageNormal.x*ct-stageNormal.y*st,stageNormal.x*st+stageNormal.y*ct);q.x+=mo*.007*sin(p.y*19.+ph*.5+se)+pu*.0015*sin(se);q.z+=mo*.011*sin(p.x*21.+ph+se)+pu*.006*pow(.5+.5*cos(ph+se*.16),3.);q.y=clamp(q.y+mo*.0015*cos(p.x*17.+ph*.5),max(0.,p.y-.0035),p.y+.0045);}if(mappingMorph>0.){vec3 u=p/max(mappingSize,vec3(.001));q+=normal*min(mappingSize.x,min(mappingSize.y,mappingSize.z))*.08*mappingMorph*sin(u.x*9.+u.y*7.+effectTime)*cos(u.z*8.-effectTime*.7);}if(vjPulse3d>0.){q=vjCenter+(q-vjCenter)*(1.+vjPulse3d);}if(abs(vjSpin.w)>0.00001){float spinCos=cos(vjSpin.w),spinSin=sin(vjSpin.w);q=vjSpinPivot+spinRotate(q-vjSpinPivot,vjSpin.xyz,spinCos,spinSin);stageNormal=spinRotate(stageNormal,vjSpin.xyz,spinCos,spinSin);}float rc=cos(mappingTilt.z),rs=sin(mappingTilt.z),pc=cos(mappingTilt.x),ps=sin(mappingTilt.x);q.xy=vec2(q.x*rc-q.y*rs,q.x*rs+q.y*rc);q.yz=vec2(q.y*pc-q.z*ps,q.y*ps+q.z*pc);stageNormal.xy=vec2(stageNormal.x*rc-stageNormal.y*rs,stageNormal.x*rs+stageNormal.y*rc);stageNormal.yz=vec2(stageNormal.y*pc-stageNormal.z*ps,stageNormal.y*ps+stageNormal.z*pc);vec3 w=vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s)*scale+origin;worldP=w;N=vec3(stageNormal.x*c+stageNormal.z*s,stageNormal.y,stageNormal.z*c-stageNormal.x*s);tex=uv;localP=p;localNormal=normal;dist=length(w-eye);gl_Position=vp*vec4(w,1.);}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float scarFloorMaterial;
uniform vec3 astraNight;
uniform vec4 astraRoof0;
uniform vec4 astraRoof1;
uniform vec4 vjColor;uniform vec4 vjSignal;uniform float pvtLightActive;uniform float garmentUv;uniform float surfaceEmission;uniform sampler2D pvtLightData;uniform sampler2D pvtLightGrid;uniform vec2 pvtLightSpace;uniform sampler2D diffuse;uniform sampler2D nativeAlpha;uniform float nativeAlphaActive;uniform mediump float raveVisual;varying mediump vec3 worldP;uniform mediump float materialMode;uniform vec4 sceneFog;uniform float mapCapture;uniform sampler2D soundHeat;uniform vec3 soundHeatParams;uniform mediump float effectTime;uniform vec3 costumeTint;uniform vec3 tint;uniform vec3 sun;uniform float daylight;uniform float storm;varying mediump vec3 N;varying mediump vec3 localP;varying mediump vec2 tex;varying mediump float dist;// Original PVT surface response. GGX analytic model; no third-party shader code.
uniform sampler2D surfaceMap;
uniform sampler2D surfaceHeight;
uniform vec4 surfaceParams;
uniform vec4 graphicsParams;
uniform float surfaceLayout;
uniform vec3 eye;
varying mediump vec3 localNormal;
const float PVT_PI=3.14159265;
float astraCover(vec4 roof){
 vec2 offset=(worldP.xz-roof.xy)*roof.z;
 return (1.-smoothstep(.22,1.,dot(offset,offset)))*step(.001,roof.z)
        *(1.-smoothstep(1.,4.,abs(worldP.y-roof.w)));
}
vec3 pvtView(){return normalize(eye-worldP+vec3(.000001));}
vec3 pvtBrdf(vec3 albedo,vec3 normal,vec3 viewDir,vec3 lightDir,float rough,float metal){
 float nl=max(0.,dot(normal,lightDir)),nv=max(.05,dot(normal,viewDir));
 vec3 halfway=normalize(lightDir+viewDir+vec3(.00001));float nh=max(0.,dot(normal,halfway)),vh=max(0.,dot(viewDir,halfway));
 float r=max(.23,rough),a=r*r,aa=a*a,den=nh*nh*(aa-1.)+1.,distribution=aa/(PVT_PI*den*den+.0001),k=(r+1.)*(r+1.)*.125;
 float visibility=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
 vec3 f0=mix(vec3(.04),albedo,metal),fresnel=f0+(1.-f0)*pow(1.-vh,5.);
 vec3 specular=distribution*visibility*fresnel/max(.05,4.*nv*max(.001,nl));
 return ((1.-fresnel)*(1.-metal)*albedo/PVT_PI+min(vec3(3.),specular))*nl;
}
vec2 pvtSurfaceUV(){if(surfaceLayout>1.5&&surfaceLayout<2.5){vec3 n=abs(localNormal);return (n.x>n.y&&n.x>n.z?localP.zy:n.y>n.z?localP.xz:localP.xy)*.8;}return tex;}
vec3 pvtSurfaceNormal(vec3 n,vec2 uv,vec2 packedXY,float fade){
#ifdef PVT_DERIVATIVES
 vec3 dx=dFdx(worldP),dy=dFdy(worldP);vec2 sx=dFdx(uv),sy=dFdy(uv);float determinant=sx.x*sy.y-sx.y*sy.x;
 if(determinant==0.||abs(determinant)<.00000001)return n;
 vec3 tangent=(dx*sy.y-dy*sx.y)/determinant,bitangent=(-dx*sy.x+dy*sx.x)/determinant;
 tangent=normalize(tangent-n*dot(n,tangent));bitangent=normalize(bitangent-n*dot(n,bitangent));
 vec2 xy=(packedXY*2.-1.)*fade;float z=sqrt(max(.01,1.-dot(xy,xy)));return normalize(tangent*xy.x+bitangent*xy.y+n*z);
#else
 return n;
#endif
}

void main(){bool finalArtwork=(raveVisual>.5&&((materialMode>8.5&&materialMode<9.5)||(materialMode>9.5&&materialMode<10.5)))||(materialMode>10.5&&materialMode<11.5);vec2 surfaceUV=pvtSurfaceUV();float roughness=surfaceParams.x,metallic=surfaceParams.y,occlusion=surfaceParams.z;vec3 surfaceN=normalize(N);if(!gl_FrontFacing&&graphicsParams.w<.5)surfaceN=-surfaceN;float detail=graphicsParams.x*(1.-smoothstep(12.,34.,dist));
#ifdef PVT_DERIVATIVES
 if(surfaceLayout>.5){vec2 footprint=fwidth(surfaceUV)*(surfaceLayout<1.5?vec2(1024.,512.):surfaceLayout>2.5?vec2(2048.):vec2(256.));detail*=1.-smoothstep(1.,4.,max(footprint.x,footprint.y));}
#endif
 if(surfaceLayout>.5){vec4 surfaceSample=texture2D(surfaceMap,surfaceUV);roughness=max(.23,surfaceSample.b+(.08*(1.-detail)));occlusion=surfaceSample.a;if(surfaceLayout<1.5){float tile=floor(tex.x*4.)+floor(tex.y*2.)*4.;metallic=tile==2.?1.:tile==6.?.85:tile==3.?.5:tile==7.?.3:0.;}
#ifdef PVT_DERIVATIVES
 if(graphicsParams.y>.5&&surfaceLayout<1.5){vec3 dx=dFdx(worldP),dy=dFdy(worldP);vec2 ux=dFdx(surfaceUV),uy=dFdy(surfaceUV);float determinant=ux.x*uy.y-ux.y*uy.x;vec2 direction=vec2(0.);if(determinant!=0.&&abs(determinant)>.00000001){vec3 t=(dx*uy.y-dy*ux.y)/determinant,b=(-dx*uy.x+dy*ux.x)/determinant;direction=vec2(dot(pvtView(),normalize(t)),dot(pvtView(),normalize(b)));}float height=texture2D(surfaceHeight,surfaceUV).r-.5;vec2 tile=floor(tex*vec2(4.,2.));surfaceUV=clamp(surfaceUV+direction*height*.002*detail,(tile+.015)/vec2(4.,2.),(tile+.985)/vec2(4.,2.));surfaceSample=texture2D(surfaceMap,surfaceUV);}
#endif
 surfaceN=pvtSurfaceNormal(surfaceN,surfaceUV,surfaceSample.rg,detail);
 }vec4 base=texture2D(diffuse,surfaceLayout>.5?surfaceUV:tex);if(materialMode>.5&&materialMode<3.5){vec3 weights=pow(abs(normalize(N)),vec3(4.));weights/=max(.001,weights.x+weights.y+weights.z);vec3 t=texture2D(diffuse,fract(localP.zy*3.)).rgb*weights.x+texture2D(diffuse,fract(localP.xz*3.)).rgb*weights.y+texture2D(diffuse,fract(localP.xy*3.)).rgb*weights.z;if(materialMode<1.5)t=mix(vec3(dot(t,vec3(.3,.59,.11))),t,.15);base=vec4(mix(vec3(.72),t,materialMode<1.5?.35:.60),1.);}if(surfaceLayout>4.5&&graphicsParams.x>.01){
 // Continuous authored UVs, hardware repeat, no fract seams.
 vec2 soilP=(tex-.5)*320.;
 vec2 axis=vec2(.819152,.573576);
 mat2 turn=mat2(axis,vec2(-axis.y,axis.x));
 vec3 fine=texture2D(surfaceHeight,soilP*.245).rgb-.5;
 vec3 broad=texture2D(surfaceHeight,turn*soilP*.047).rgb-.5;
 float closeWeight=1.-smoothstep(5.,27.,dist/PVT_SCALE);
 float midWeight=1.-smoothstep(18.,76.,dist/PVT_SCALE);
 float strength=min(1.,2.*graphicsParams.x);
 float grass=smoothstep(.004,.078,base.g-base.r+.085*broad.b+.055*fine.b*closeWeight);
 float slope=smoothstep(.025,.33,1.-abs(normalize(N).y));
 float grit=fine.b*closeWeight*(1.25+.48*grass);
 float patchTone=broad.b*midWeight;
 vec3 hue=mix(vec3(1.13,1.035,.94),vec3(.99,1.105,.93),grass);
 hue=mix(hue,vec3(1.12,1.04,1.),slope*.65);
 base.rgb*=mix(vec3(1.),hue*clamp(1.+grit+.88*patchTone,.55,1.54),strength);
 vec2 tilt=fine.rg*closeWeight+vec2(dot(axis,broad.rg),dot(turn[1],broad.rg))*.42*midWeight;
 surfaceN=normalize(surfaceN+vec3(tilt.x,0.,tilt.y)*strength*(.68+.35*grass));
 roughness=clamp(roughness+strength*(.065*grass+.18*patchTone-.05*slope),.72,1.);
}else if(surfaceLayout>3.5&&graphicsParams.x>.01){vec3 groundDetail=texture2D(surfaceHeight,fract(worldP.xz*.19)).rgb;base.rgb*=mix(vec3(1.),groundDetail*2.,.65*graphicsParams.x*(1.-smoothstep(8.,38.,dist)));}if(scarFloorMaterial>.5){
 vec2 q=localP.xz;
 float fade=1.-smoothstep(7.,29.,dist/PVT_SCALE);
 float vein=sin(q.x*5.2+sin(q.y*1.27)*.7)*cos(q.y*3.4+q.x*.82);
 float grit=sin(q.x*47.+q.y*17.)*sin(q.y*61.-q.x*13.);
 float plates=.56*cos(q.x*.74-q.y*1.17)+.44*sin(q.x*1.93+q.y*.58);
 float copper=smoothstep(.035,.24,tint.r-tint.b)*smoothstep(.13,.42,tint.r);
 float plum=smoothstep(.005,.12,tint.b-tint.g);
 vec3 finish=mix(vec3(.95,1.015,1.04),vec3(1.04,.89,.69),copper*.62);
 finish=mix(finish,vec3(1.025,.95,1.08),plum*.68);
 base.rgb*=finish*(1.+.105*plates+fade*(.15*vein+.065*grit));
 roughness=clamp(mix(.86,.68,copper)+vein*.055*fade,.6,.94);
 metallic=mix(.025,.37,copper);
 surfaceN=normalize(surfaceN+vec3(.033*grit,0.,.038*vein)*fade);
}
if(nativeAlphaActive>.5)base.a*=texture2D(nativeAlpha,tex).a;if(base.a<.35)discard;vec3 n=normalize(N);float light=.36+daylight*(.28+.60*max(0.,dot(n,sun)))*(1.-storm*.15);vec3 fabric=base.rgb;float greenCloth=step(base.r*1.04,base.g)*step(base.b*1.08,base.g)*step(.01,dot(costumeTint,costumeTint));if(greenCloth>.5)fabric=mix(base.rgb,vec3(dot(base.rgb,vec3(.3,.59,.11)))*costumeTint*1.8,.88);vec3 color=fabric*tint*light;if(materialMode>.5&&materialMode<1.5)color+=vec3(.22,.24,.27)*pow(max(0.,dot(n,normalize(sun+vec3(0.,.35,1.)))),28.)*daylight;if(materialMode>2.5)color+=base.rgb*tint*.18;if(materialMode>3.5&&materialMode<4.5){vec2 flow=tex+vec2(sin(tex.y*6.283185+effectTime*.6)*.035,-effectTime*.035);float a=texture2D(diffuse,fract(flow)).r;float b=texture2D(diffuse,fract(tex*2.+vec2(-effectTime*.016,effectTime*.022))).r;float heat=smoothstep(.13,.76,a*.8+b*.2);vec3 molten=mix(vec3(.85,.08,.008),vec3(1.,.78,.18),pow(heat,2.));color=mix(vec3(.045,.015,.012),molten,heat)*(.9+.1*sin(effectTime*1.8+tex.y*6.283185));}if(materialMode>4.5&&materialMode<5.5)color=base.rgb*tint;if(materialMode>11.5&&materialMode<12.5){float ripple=.5+.5*sin(worldP.x*.45+effectTime*.6+sin(worldP.z*.32-effectTime*.4));float sheen=pow(max(0.,dot(normalize(N),pvtView())),4.);color=color*(.91+.12*ripple)+vec3(.025,.045,.055)*sheen;}if(materialMode>12.5&&materialMode<13.5){vec3 stream=texture2D(diffuse,vec2(tex.x,fract(tex.y-effectTime*.33))).rgb;float ribbon=.8+.2*sin(tex.x*28.+effectTime*2.4);color=stream*tint*ribbon*(.55+.25*daylight);}if(raveVisual>.5){
 float pulse=.86+.14*sin(effectTime*1.35);vec3 nn=gl_FrontFacing?n:-n;
 float wash=exp(-length((worldP.xz-vec2(-20.,-20.))/vec2(54.,25.)));
 float second=exp(-length((worldP.xz-vec2(17.,17.))/vec2(24.,24.)));
 vec3 uvLight=vec3(.16,.08,.27)+wash*vec3(.39,.10,.54)*pulse+second*vec3(.06,.35,.41);
 float bands=pow(.5+.5*sin(worldP.x*.18+worldP.z*.31+effectTime*.38),8.);
 if(materialMode<4.5)color=base.rgb*tint*(uvLight+vec3(.20+.18*max(0.,dot(nn,vec3(.3,.8,.4)))))+base.rgb*bands*wash*vec3(.14,.05,.22);
 if(materialMode>5.5&&materialMode<6.5){vec2 st=tex-.5;float swirl=sin(length(st)*28.-effectTime*.65+sin(atan(st.y,st.x)*6.+effectTime*.18)*2.);vec3 spectrum=.5+.5*cos(effectTime*.19+worldP.y*.06+localP.x*3.+vec3(0.,2.1,4.2));color=base.rgb*tint*mix(vec3(.5,.18,.95),spectrum,.8)*(1.1+.18*swirl);}
 if(materialMode>6.5&&materialMode<7.5)color=base.rgb*tint*(.72+.20*sin(effectTime*.40+tex.x*4.-tex.y*3.));
 if(materialMode>7.5&&materialMode<8.5){float mould=.23+.77*max(0.,dot(nn,normalize(vec3(.3,.65,.8))));color=base.rgb*tint*(vec3(.85,.80,.94)*mould+wash*vec3(.13,.06,.18)*pulse);}
}if(surfaceParams.w>.5&&!finalArtwork){vec3 pigment=pow(max(vec3(0.),fabric*tint),vec3(2.2));vec3 viewDir=pvtView();float hemi=.065+.10*max(0.,surfaceN.y);vec3 ambient=vec3(.65,.72,.92)*hemi*(1.-metallic*.65)*pigment*occlusion;
 vec3 key=pvtBrdf(pigment,surfaceN,viewDir,normalize(sun),roughness,metallic)*(.20+daylight*1.8);// Astra: reserved response 2 for opaque static props only.
 if(surfaceParams.w>1.5){
  float sky=.5+.5*surfaceN.y;
  float edge=1.-clamp(dot(surfaceN,viewDir),0.,1.);
  float cavity=clamp(occlusion,0.,1.);
  float side=dot(surfaceN,vec3(.86,0.,-.50));
  float bounce=mix(.84,1.13,sky)+side*(.46-.30*sky);
  vec3 horizon=mix(vec3(1.07,.92,.83),vec3(.91,1.,1.11),sky);
  ambient*=horizon*bounce*(.66+.34*cavity);
  // Broad cool reflection, pigment weighted to keep black at zero.
  ambient+=pigment*vec3(.062,.125,.235)*edge*edge*(.48+.52*sky)*cavity
           *(.62+.38*metallic)*(1.-.64*roughness);
  // Astra R2: dyed canopy panels only. No additional fixture loop.
  if(surfaceParams.w>2.5){
   float back=clamp(-dot(surfaceN,normalize(sun)),0.,1.);
   float through=(.12+.88*back)*(.014+.049*clamp(daylight,0.,1.));
   float nap=edge*(.35+.65*edge)*(.70+.30*side);
   float thread=1.;
#ifdef PVT_DERIVATIVES
   vec2 stitch=tex*vec2(56.,43.);
   vec2 width=fwidth(stitch);
   float band=1.-smoothstep(.16,.46,max(width.x,width.y));
   vec2 phase=abs(fract(stitch)-.5)-.25;
   thread+=band*(phase.x-phase.y)*.62;
#endif
   vec3 fiber=sqrt(max(pigment,vec3(0.)))*vec3(.009,.011,.014);
   float dye=dot(pigment,vec3(.27,.54,.19));
   float relief=.12+1.36*smoothstep(.012,.12,dye);
   ambient=(ambient+(pigment*through*vec3(1.,.94,.91)+fiber*nap)*relief)*thread;
  }
  key*=mix(vec3(.86,.91,1.),vec3(1.07,1.,.88),clamp(daylight,0.,1.))
       *(.73+.27*cavity);
 }
 // Only sky and directional light. Local fixtures, emission and VJ follow.
 if(astraNight.x>0. && materialMode<.5 && surfaceEmission<=0. && mapCapture<.5){
  float skyOpen=.36+.64*max(0.,surfaceN.y);
  float cover=max(astraCover(astraRoof0),astraCover(astraRoof1));
  float foot=astraNight.z*(1.-smoothstep(.015,.46,worldP.y-astraNight.y));
  float visibility=(1.-.54*foot)*(1.-.48*cover);
  float air=1.-.73*smoothstep(12.,84.,dist/PVT_SCALE);
  vec3 skyTint=vec3(.125,.178,.355)*(.64+.36*skyOpen);
  vec3 moonTint=vec3(.075,.105,.218);
  ambient*=mix(vec3(1.),skyTint*visibility*air,astraNight.x);
  key*=mix(vec3(1.),moonTint*air*(1.-.88*cover)*(1.-.36*foot),astraNight.x);
 }
 color=pow(max(vec3(0.),ambient+key),vec3(.454545));}
 if(!finalArtwork&&(pvtLightActive>.5||surfaceParams.w>.5)){vec3 illumination=vec3(0.);float garmentExposure=0.;vec3 linearAlbedo=pow(max(vec3(0.),base.rgb*tint),vec3(2.2)),viewDir=pvtView();float garmentInk=smoothstep(.018,.14,min(base.b-base.r*.85,base.b-base.g*.72))*smoothstep(.08,.30,base.b);vec2 cell=floor((worldP.xz+pvtLightSpace.x)/pvtLightSpace.y);if(pvtLightActive>.5&&cell.x>=0.&&cell.y>=0.&&cell.x<32.&&cell.y<32.){
 float row=(cell.y*32.+cell.x+.5)/1024.;float count=floor(texture2D(pvtLightGrid,vec2(.5/61.,row)).r*255.+.5);
 for(int li=0;li<240;li++){if(float(li)>=count||float(li)>=graphicsParams.z)break;
 vec4 ids=texture2D(pvtLightGrid,vec2((floor(float(li)/4.)+1.5)/61.,row));float channel=mod(float(li),4.);
 float id=floor((channel<.5?ids.r:channel<1.5?ids.g:channel<2.5?ids.b:ids.a)*255.+.5)-1.;
 vec4 a=texture2D(pvtLightData,vec2((id*3.+.5)/1024.,.5)),b=texture2D(pvtLightData,vec2((id*3.+1.5)/1024.,.5));
 vec3 encoded=vec3(a.r,a.b,b.r)*.00389105058+vec3(a.g,a.a,b.g)*.99610894942;
 vec4 lp=vec4(encoded*(2.*pvtLightSpace.x)-pvtLightSpace.x,b.b*64.);vec4 fixtureColor=texture2D(pvtLightData,vec2((id*3.+2.5)/1024.,.5));vec4 lc=vec4(fixtureColor.rgb,b.a*16.);
 vec3 delta=lp.xyz-worldP;float distanceToLight=length(delta),atten=max(0.,1.-distanceToLight/max(.01,lp.w));atten=atten*atten;if(atten<=0.||lc.a<=0.)continue;float diffuseLight=.18+.82*max(0.,dot(normalize(N),delta/max(.01,distanceToLight)));vec3 pigment=base.rgb*tint;float uvLight=step(.5,fixtureColor.a);vec3 fluorescence=vec3(.10,.015,.32)*dot(pigment,vec3(.3,.59,.11))*uvLight;if(surfaceParams.w>.5){vec3 response=pvtBrdf(linearAlbedo,surfaceN,viewDir,delta/max(.01,distanceToLight),roughness,metallic);illumination+=(response*lc.rgb*3.0+fluorescence*.35)*lc.a*atten;}else illumination+=(pigment*lc.rgb+fluorescence)*lc.a*atten*diffuseLight;float uvSource=fixtureColor.a;garmentExposure+=uvSource*lc.a*atten*(.35+.65*diffuseLight);}}if(surfaceParams.w>.5){vec3 radiance=pow(max(color,vec3(0.)),vec3(2.2))+illumination;vec3 mapped=radiance/(vec3(1.)+radiance);color=pow(max(vec3(0.),mapped),vec3(.454545));}else color=color*.62+illumination;if(garmentUv>.5){float garmentGlow=(1.-exp(-garmentExposure*.85))*garmentInk;color+=vec3(.33,.13,1.25)*garmentGlow;}}color+=base.rgb*tint*surfaceEmission;float fog=1.-exp(-pow(max(0.,dist-28.*PVT_SCALE)/(125.*PVT_SCALE),1.42));fog*=1.-mapCapture;if(raveVisual<.5)color=mix(color,mix(mix(vec3(.032,.052,.091),vec3(.13,.20,.25),daylight),sceneFog.rgb,sceneFog.a),fog*.78);else color=mix(color,vec3(.035,.018,.07),fog*.42);if(materialMode>11.5&&materialMode<12.5)color=mix(color,vec3(.035,.018,.07),(1.-mapCapture)*smoothstep(180.*PVT_SCALE,900.*PVT_SCALE,dist));if(raveVisual>.5&&materialMode>8.5&&materialMode<9.5){float mist=.5+.5*sin(tex.x*12.+sin(tex.y*9.));float star=pow(max(0.,sin(tex.x*3500.)*sin(tex.y*2400.)),95.);color=mix(vec3(.006,.004,.019),vec3(.025,.012,.055),mist)+vec3(.48,.54,.75)*star;}if(raveVisual>.5&&materialMode>9.5&&materialMode<10.5){vec2 st=tex-.5;float r=max(.025,length(st)),a=atan(st.y,st.x+.00001)+effectTime*.18,sector=1.04719755,fold=abs(mod(a+sector*.5,sector)-sector*.5);float tunnel=fract(log(r)*.38+effectTime*.065);vec2 sampleUV=.5+(.06+.40*tunnel)*vec2(cos(fold),sin(fold));vec3 pattern=texture2D(diffuse,sampleUV).rgb,palette=.65+.35*cos(effectTime*.25+log(r)*1.7+vec3(0.,2.1,4.2));color=pow(pattern,vec3(.72))*palette*1.25+vec3(.05,.025,.10)*pow(.5+.5*cos(log(r)*18.+effectTime*1.3),12.);}if(materialMode>10.5&&materialMode<11.5){vec3 sn=normalize(N),keyLight=normalize(vec3(.28,.62,-.74)),fillLight=normalize(vec3(-.65,.25,-.40));float carving=.36+.47*abs(dot(sn,keyLight))+.15*abs(dot(sn,fillLight));float facet=pow(abs(dot(sn,normalize(vec3(.35,.45,-1.)))),26.);float vivid=max(base.r,max(base.g,base.b));color=base.rgb*tint*carving+vec3(.16,.20,.22)*facet*(.15+.55*vivid);color+=base.rgb*tint*.09*smoothstep(.46,.92,vivid);float dfog=(1.-mapCapture)*(1.-exp(-pow(max(0.,dist-45.)/150.,1.4)));color=mix(color,vec3(.025,.012,.045),dfog*.35);}if(vjColor.a>.0001){vec3 mapped;if(vjSignal.x>.5){vec3 axis=normalize(vec3(1.));float hc=cos(vjSignal.y),hs=sin(vjSignal.y);mapped=max(vec3(0.),color*hc+cross(axis,color)*hs+axis*dot(axis,color)*(1.-hc));}else{float l=dot(color,vec3(.30,.59,.11));mapped=vjColor.rgb*(.12+l*1.45);}color=mix(color,mapped,clamp(vjColor.a,0.,1.));}if(vjSignal.z>0.)color+=max(color,vec3(.07,.04,.10))*vjSignal.z;if(soundHeatParams.z>.5){vec2 heatUV=(worldP.xz+soundHeatParams.x)/(2.*soundHeatParams.x);if(heatUV.x>=0.&&heatUV.x<=1.&&heatUV.y>=0.&&heatUV.y<=1.){vec4 coverage=texture2D(soundHeat,heatUV);color=mix(color,coverage.rgb,clamp(coverage.a*soundHeatParams.y,0.,.8));}}gl_FragColor=vec4(color,1.);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const u={},a={};for(const key of['scarFloorMaterial','astraNight','astraRoof0','astraRoof1','surfaceMap','surfaceHeight','surfaceParams','surfaceLayout','graphicsParams','nativeAlpha','nativeAlphaActive','garmentUv','surfaceEmission','speakerPiston','mappingTilt','mappingMorph','mappingSize','vp','vjCenter','vjMotion','vjPulse3d','vjSpin','vjSpinPivot','vjColor','vjSignal','pvtLightActive','pvtLightData','pvtLightGrid','pvtLightSpace','origin','angle','scale','eye','diffuse','materialMode','raveVisual','sceneFog','mapCapture','soundHeat','soundHeatParams','effectTime','costumeTint','tint','sun','daylight','storm'])u[key]=gl.getUniformLocation(program,key);for(const key of['p','normal','uv'])a[key]=gl.getAttribLocation(program,key);
  function astraVenue(opt){
    return root.PVT_ASTRA_NIGHT!==false&&opt.daylight<=.45&&!opt.capture&&!opt.portrait&&
      root.PVT_MAPS?.current?.()?.id==='map-scar-rave-oficial-v1'&&
      root.TAISKAR_PVT_RAVE?.isActive()&&!root.PVT_PRESENTATION_SITE?.active?.();
  }
  function astraRoofs(items){
    const roofs=[];
    for(const item of items){
      if(!item.key?.startsWith('pvt_tendas_')||item.hidden||item.enabled===false)continue;
      const b=item.bounds;
      if(!b?.[0]||!b[1])continue;
      const r=.48*Math.min(b[1][0]-b[0][0],b[1][2]-b[0][2])*(item.scale||1);
      if(r>.1)roofs.push([item.x,item.z,1/r,item.y]);
      if(roofs.length===2)break;
    }
    return roofs;
  }
  function astraOpaque(key,opt,m){
    return opt.astraNight&&m.static&&!opt.cameraCentered&&key.startsWith('pvt_')&&
      !/npc|player|sprite|avatar|mount|mage|sky|laser|emiss|glow|screen|light|water|mandala|vj/.test(key);
  }
  let nativeAlphaBound=null,spinBound=false,pulse3dBound=0;function model(key,opt){const m=cache.get(key);if(!m)return false;if(key.startsWith('pvt_'))for(const p of m.primitives)if(p.frames?.length){const frame=Math.floor((opt.time||0)*(m.frameRate||50))%p.frames.length;if(frame!==p.frame){p.frame=frame;p.p=p.frames[frame].p;p.uv=p.frames[frame].uv;for(let i=0;i<p.count;i++)p.out.set(p.uv.subarray(i*2,i*2+2),i*8+6);p.uploaded=false;}}if(m.static){for(const p of m.primitives)if(!p.uploaded){for(let i=0;i<p.count;i++){p.out.set(p.p.subarray(i*3,i*3+3),i*8);p.out.set(p.n.subarray(i*3,i*3+3),i*8+3);}gl.bindBuffer(gl.ARRAY_BUFFER,p.vb);gl.bufferData(gl.ARRAY_BUFFER,p.out,gl.STATIC_DRAW);p.uploaded=true;}}else skin(gl,m,opt.time,opt.pose,opt.quality);gl.useProgram(program);const appearanceTint=root.TAISKAR_PSYCHEDELIC_ART?.tint?.(key);const anisotropy=root.PVT_GRAPHICS?.profile().anisotropy||4;if(model.lastAnisotropy!==anisotropy){const ext=gl.getExtension?.('EXT_texture_filter_anisotropic');if(ext){const seen=new Set();for(const asset of cache.values())for(const prim of asset.primitives)if(prim.surfaceTex)for(const texture of [prim.tex,prim.surfaceTex,prim.surfaceHeightTex].filter(Boolean))if(!seen.has(texture)){seen.add(texture);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(anisotropy,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||1));}}model.lastAnisotropy=anisotropy;}const pvtLights=root.TAISKAR_PVT_LIGHTS?.texturePack();gl.uniform1f(u.pvtLightActive,!opt.portrait?(pvtLights?.active||0):0);
 if(pvtLights){gl.uniform2f(u.pvtLightSpace,pvtLights.bound,pvtLights.cellSize);if(lightRevision!==pvtLights.revision){bindLightTexture(lightData,4,pvtLights.dataWidth,1,pvtLights.data);bindLightTexture(lightGrid,5,pvtLights.gridWidth,pvtLights.gridHeight,pvtLights.grid);lightRevision=pvtLights.revision;}
 gl.activeTexture(gl.TEXTURE0+4);gl.bindTexture(gl.TEXTURE_2D,lightData);gl.activeTexture(gl.TEXTURE0+5);gl.bindTexture(gl.TEXTURE_2D,lightGrid);gl.uniform1i(u.pvtLightData,4);gl.uniform1i(u.pvtLightGrid,5);}
 gl.uniformMatrix4fv(u.vp,false,opt.vp);gl.uniform3fv(u.eye,opt.eye);gl.uniform3fv(u.origin,[opt.x,opt.y,opt.z]);gl.uniform1f(u.angle,opt.heading||0);gl.uniform1f(u.raveVisual,key.startsWith('pvt_')&&root.TAISKAR_PVT_RAVE?.isActive()?1:0);gl.uniform1f(u.scale,opt.scale||1.17);gl.uniform3fv(u.sun,opt.sun);gl.uniform1f(u.daylight,opt.daylight);
 const night=astraOpaque(key,opt,m);
 const foot=night&&/^(pvt_spk_|pvt_tendas_|pvt_stage_)/.test(key);
 gl.uniform1f(u.scarFloorMaterial,key==='pvt_import_83c9c777aaca722ac26ae328615debdbf3fc60af0a417b6bd5793a386e402b0e'&&root.PVT_MAPS?.current?.()?.id==='map-scar-rave-oficial-v1'?1:0);
  gl.uniform3f(u.astraNight,night?1:0,opt.y+(opt.bounds?.[0]?.[1]||0)*(opt.scale||1),foot?1:0);
 gl.uniform1f(u.storm,opt.storm||0);gl.uniform1i(u.diffuse,6);gl.uniform1i(u.nativeAlpha,7);const stageSpec=m.static?root.PVT_PALCOS3D_CATALOGO?.get(key):null;for(const p of m.primitives){if(opt.firstPerson&&p.firstPersonHidden)continue;const heat=root.PVT_SOUND_GROUND?.layer?.(),onHeat=!opt.capture&&(key==='pvt_terrain'||key===root.PVT_WORLD_TERRAIN?.key)&&!!heat;gl.activeTexture(gl.TEXTURE0+1);gl.bindTexture(gl.TEXTURE_2D,heat?.texture||p.tex);gl.uniform1i(u.soundHeat,1);gl.uniform3fv(u.soundHeatParams,onHeat?[heat.half,heat.opacity,1]:[128,0,0]);const surface=p.surface||root.PVT_SURFACES?.describe(key,p,m.primitives.indexOf(p)),profile=root.PVT_GRAPHICS?.profile()||{bump:1,parallax:0,lights:48};gl.uniform4fv(u.surfaceParams,surface?[surface.roughness,surface.metallic,surface.ao,m.static&&surface.response===1&&key.startsWith('pvt_')&&key!==root.PVT_WORLD_TERRAIN?.key&&!/terrain|ground|floor|heightmap|sky|water|sprite|player|npc|mage|mount|avatar|laser|screen|vj|light|glow|emiss|world_|import_/.test(key)&&!p.emissive&&!p.frames&&!p.materialMode&&surface.layout!==4?(root.PVT_ASTRA_CLOTH!==false&&key.startsWith('pvt_tendas_')&&surface.layout===0&&surface.metallic===0&&surface.roughness>=.80&&surface.roughness<=.92?3:2):surface.response]:[.8,0,1,0]);gl.uniform4fv(u.graphicsParams,[hasDerivatives?profile.bump*(surface?.bump??0):0,hasDerivatives?profile.parallax:0,profile.lights,surface?.preserveNormal?1:0]);gl.uniform1f(u.surfaceLayout,surface?.layout||0);gl.activeTexture(gl.TEXTURE0+2);gl.bindTexture(gl.TEXTURE_2D,p.surfaceTex||p.tex);gl.uniform1i(u.surfaceMap,2);gl.activeTexture(gl.TEXTURE0+3);gl.bindTexture(gl.TEXTURE_2D,p.surfaceHeightTex||p.surfaceTex||p.tex);gl.uniform1i(u.surfaceHeight,3);const vj=p.pieceId?root.TAISKAR_PVT_VJ?.part(key,p.pieceId,opt.stage):null;gl.uniform3fv(u.vjCenter,p.vjCenter||[0,0,0]);gl.uniform4fv(u.vjMotion,vj?.motion||[0,0,0,0]);const stagePulse=authoredStagePulse(stageSpec,vj?.motion);if(stagePulse!==pulse3dBound){gl.uniform1f(u.vjPulse3d,stagePulse);pulse3dBound=stagePulse;}const spin=p.pieceId?root.TAISKAR_PVT_VJ?.pieceSpin?.(key,p.pieceId,opt.stage,opt.id):null;if(spin){gl.uniform3fv(u.vjSpinPivot,spin.pivot);gl.uniform4fv(u.vjSpin,spin.rotation);spinBound=true;}else if(spinBound){gl.uniform4f(u.vjSpin,0,0,0,0);spinBound=false;}gl.uniform4fv(u.vjColor,vj?.color||[0,0,0,0]);gl.uniform4fv(u.vjSignal,vj?.signal||[0,0,0,0]);gl.uniform1f(u.garmentUv,(p.uvReactive||root.TAISKAR_PSYCHEDELIC_ART?.uvReactive?.(key))?1:0);gl.uniform1f(u.surfaceEmission,p.emissive||0);gl.uniform1f(u.materialMode,p.materialMode||0);gl.uniform1f(u.mapCapture,opt.capture?1:0);gl.uniform4fv(u.sceneFog,opt.fogColor?[...opt.fogColor,.85]:[0,0,0,0]);gl.uniform1f(u.effectTime,opt.mappingTime??opt.time??0);gl.uniform3fv(u.speakerPiston,p.speakerMotion?(root.PVT_SPEAKER_MOTION?.offset(opt,p.speakerMotion,opt.time)||[0,0,0]):[0,0,0]);gl.uniform3fv(u.mappingTilt,[opt.pitch||0,0,opt.roll||0]);gl.uniform1f(u.mappingMorph,opt.mappingMorph||0);gl.uniform3fv(u.mappingSize,opt.bounds?opt.bounds[1].map((v,k)=>Math.max(.01,v-opt.bounds[0][k])):[1,1,1]);gl.uniform3fv(u.costumeTint,opt.costumeTint||[0,0,0]);gl.uniform3fv(u.tint,(opt.tint||[1,1,1]).map((c,k)=>c*(surface?.tint?.[k]??p.color?.[k]??1)*(appearanceTint?.[k]??1)*(p.pieceId?(root.TAISKAR_PVT_STAGE_PARTS?.tint(key,p.pieceId)?.[k]??1):1)));gl.uniform1f(u.nativeAlphaActive,p.nativeAlphaTex?1:0);if(p.nativeAlphaTex||!nativeAlphaBound){const alpha=p.nativeAlphaTex||p.tex;if(nativeAlphaBound!==alpha){gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,alpha);nativeAlphaBound=alpha;}}gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,p.tex);gl.bindBuffer(gl.ARRAY_BUFFER,p.vb);for(const[key,size,offset]of[['p',3,0],['normal',3,12],['uv',2,24]]){gl.enableVertexAttribArray(a[key]);gl.vertexAttribPointer(a[key],size,gl.FLOAT,false,32,offset);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ib);gl.disable(gl.CULL_FACE);gl.drawElements(gl.TRIANGLES,p.i.length,gl.UNSIGNED_SHORT,0);stats.draws++;stats.triangles+=p.i.length/3;}for(const key of Object.keys(a))gl.disableVertexAttribArray(a[key]);return true;}
  const nativeMotion=root.TAISKAR_MAGE_MOTION?.create(),portraitMotion=root.TAISKAR_MAGE_MOTION?.create();let nativeMotionLoad=null,nativeMotionError='';let baseMageClips=null,emoteLoad=null;
  function loadNativeMotion(){if(!nativeMotion||nativeMotionLoad)return;nativeMotionLoad=asset('mir4_mage_motion').then(data=>{if(requestedGeneration!==generation)return;const clips=root.TAISKAR_MAGE_MOTION.prepare(data);baseMageClips=clips;nativeMotion.setClips(clips);portraitMotion.setClips(clips);}).catch(error=>{nativeMotionError=error.message;console.warn('Animações nativas da Maga:',error.message);});}const requestedGeneration=generation;
  async function prepareNativeEmotes(){if(player25D)return player25D.prepareEmotes();if(root.PVT_AVATAR)return !!cache.get(root.PVT_AVATAR.key);loadNativeMotion();await nativeMotionLoad;if(!baseMageClips)return false;if(!emoteLoad)emoteLoad=asset('mir4_mage_emotes').then(data=>{if(requestedGeneration!==generation)throw Error('Emotes interrompidos');const extra=root.TAISKAR_MAGE_MOTION.prepare(data);nativeMotion.setClips(new Map([...baseMageClips,...extra]));return true;}).catch(error=>{emoteLoad=null;console.warn('Emotes da Maga:',error.message);return false;});return emoteLoad;}

  const mountBundles=new Map();let riderClips=null,riderLoad=null,mountUse=0;
  function releaseMount(id){const b=mountBundles.get(id);if(!b?.ready)return;const mesh=cache.get(b.descriptor.key);if(mesh)for(const p of mesh.primitives){gl.deleteBuffer(p.vb);gl.deleteBuffer(p.ib);discardedTextures.add(p.tex);gl.deleteTexture(p.tex);}cache.delete(b.descriptor.key);loads.delete(b.descriptor.key);mountBundles.delete(id);}
  async function prepareNativeMount(id,skinId){if(player25D)return !!root.TAISKAR_MOUNT_CATALOG?.get(id)&&await player25D.prepareMount();
   const entry=root.TAISKAR_MOUNT_CATALOG?.get(id);if(!entry)return false;const d=root.TAISKAR_MOUNT_CATALOG.getModel(entry.modelId);let bundle=mountBundles.get(d.id);
   if(bundle?.error&&performance.now()>=bundle.retryAt){mountBundles.delete(d.id);if(!cache.has(d.key))loads.delete(d.key);bundle=null;}
   const mageReady=()=>Promise.all((root.PVT_AVATAR?[root.PVT_AVATAR.key]:mageKeys(skinId)).map(key=>load(gl,key))).then(parts=>parts.every(Boolean));
   if(bundle){bundle.used=++mountUse;return !!await bundle.promise&&await mageReady();}
   bundle={descriptor:d,ready:false,used:++mountUse};mountBundles.set(d.id,bundle);
   if(!riderLoad)riderLoad=root.PVT_AVATAR?Promise.resolve(true):asset(root.TAISKAR_MOUNT_CATALOG.riderMotionKey).then(data=>{if(requestedGeneration!==generation)throw Error('Cavaleira interrompida');riderClips=root.TAISKAR_MAGE_MOTION.prepare(data);return true;}).catch(error=>{riderLoad=null;throw error;});
   bundle.promise=(async()=>{try{const[mesh,motion,,hero]=await Promise.all([load(gl,d.key),asset(d.motionKey),riderLoad,mageReady()]);if(!mesh||!hero||requestedGeneration!==generation)throw Error('Montaria interrompida');bundle.clips=(root.PVT_CLIP_CODEC||root.TAISKAR_MAGE_MOTION).prepare(motion);bundle.ready=true;const older=Array.from(mountBundles).filter(([key,b])=>key!==d.id&&b.ready).sort((a,b)=>b[1].used-a[1].used);for(const[key]of older.slice(1))releaseMount(key);return true;}catch(error){bundle.error=error.message;bundle.retryAt=performance.now()+5000;return false;}})();return bundle.promise;
  }
  function mountReady(id){if(player25D)return !!root.TAISKAR_MOUNT_CATALOG?.get(id)&&player25D.mountReady();const entry=root.TAISKAR_MOUNT_CATALOG?.get(id);if(!entry)return false;const b=mountBundles.get(entry.modelId);if(!b||b.error&&performance.now()>=b.retryAt){prepareNativeMount(id);return false;}b.used=++mountUse;return b.ready&&(!!root.PVT_AVATAR||!!riderClips);}
  function drawMountedMage(opt,keys,ride){
   const entry=root.TAISKAR_MOUNT_CATALOG?.get(ride.id);if(!entry||!mountReady(ride.id)||!keys.every(key=>cache.has(key)))return false;
   const d=root.TAISKAR_MOUNT_CATALOG.getModel(entry.modelId),bundle=mountBundles.get(d.id),mesh=cache.get(d.key),duration=c=>Math.max(.01,c.duration),sample=(c,u)=>(root.PVT_CLIP_CODEC||root.PVT_RIG_SAMPLE).sample(c,Math.max(0,Math.min(1,u)));
   const transition=ride.phase!=='riding',u=Math.max(0,Math.min(1,ride.progress)),elapsed=ride.elapsed||0;
   const action=transition?'Início / montar':ride.moving?(ride.running?'Corrida rápida':'Corrida'):'Repouso';
   const mountName=(d.states[action]||d.states['Corrida']||d.states.Repouso)[0],mountClip=bundle.clips.get(mountName),mountPhase=transition?u:elapsed%duration(mountClip)/duration(mountClip);
   const heading=opt.heading||0,c=Math.cos(heading),s=Math.sin(heading),mountY=opt.y+d.placement.groundOffset;
   model(d.key,{...opt,y:mountY,heading,scale:1,tint:[1,1,1],costumeTint:[0,0,0],pose:{nativeFrame:sample(mountClip,mountPhase),nativeClip:mountName+':'+mountPhase,nativeInstance:'mount:'+d.id}});
   const saddle=mesh.global[mesh.rig.names[d.seatBone]];if(!saddle)return false;
   const seat=[opt.x+saddle[12]*c+saddle[14]*s,mountY+saddle[13],opt.z+saddle[14]*c-saddle[12]*s];
   if(root.PVT_AVATAR){const scale=1,weight=transition?u*u*(3-2*u):1,avatar=root.PVT_AVATAR.resolve(opt.time,{seated:weight},opt.avatarAim||{}),origin=[opt.x*(1-weight)+seat[0]*weight,opt.y*(1-weight)+(seat[1]-.95)*weight,opt.z*(1-weight)+seat[2]*weight];model(root.PVT_AVATAR.key,{...opt,x:origin[0],y:origin[1],z:origin[2],scale,heading,firstPerson:!!opt.firstPerson,pose:{nativeFrame:avatar.frame,nativeClip:'pvt.riding',nativeInstance:'pvt-original-rider'}});stats.avatar={original:true,mode:'riding',eye:avatar.eye,seatWorld:seat,firstPerson:!!opt.firstPerson};stats.nativeMage={mode:'original-rider',mountId:entry.id,modelId:d.id,seatWorld:seat};return true;}const riderName=transition?entry.rider.start:ride.moving?(ride.running?entry.rider.fastrun:entry.rider.run):entry.rider.std;
   const riderClip=riderClips.get(riderName),riderPhase=transition?u:elapsed%duration(riderClip)/duration(riderClip),frame=sample(riderClip,riderPhase),reference=riderClips.get(entry.rider.std),body=cache.get(keys[0]);
   skin(gl,body,opt.time,{nativeFrame:sample(reference,0),nativeClip:'mount-seat-reference:'+reference.name,nativeRider:true},opt.quality);
   const pelvis=body.global[body.rig.names.Pelvis],scale=body.nativePlacement.scale,anchor=[pelvis[12],pelvis[13],pelvis[14]],target=[seat[0]-(anchor[0]*c+anchor[2]*s)*scale,seat[1]-anchor[1]*scale,seat[2]-(anchor[2]*c-anchor[0]*s)*scale];
   const weight=transition?u*u*(3-2*u):1,foot=[opt.x,opt.y+body.nativePlacement.groundOffset,opt.z],origin=target.map((v,i)=>foot[i]*(1-weight)+v*weight);
   for(const key of keys){const part=cache.get(key);model(key,{...opt,x:origin[0],y:origin[1],z:origin[2],heading,scale:part.nativePlacement.scale,tint:[1,1,1],costumeTint:[0,0,0],pose:{nativeFrame:frame,nativeClip:riderName+':'+riderPhase,nativeRider:true,nativeInstance:'rider:'+key}});}
   stats.nativeMage={mode:'mounted',mountId:entry.id,modelId:d.id,phase:ride.phase,progress:u,riderClip:riderName,mountClip:mountName,seatBone:d.seatBone,seatWorld:seat,riderOrigin:origin,riderScale:scale,rootMotion:false,attachment:'position from animated Saddle; no IK',riderMeshes:keys.length};
   return true;
  }
  const defaultMageBody='mir4_mage_s023_body';
  function mageKeys(id){const skin=root.TAISKAR_MAGE_COSMETICS?.find(id||root.TAISKAR_MAGE_COSMETICS?.selected()),body=skin?.key||defaultMageBody;return[body,'mir4_mage_s023_face','mir4_mage_s023_hair'];}
  const mappingNpcs=root.PVT_MAPPING_NPCS?.create(gl);
  async function preparePvt(keys){if(keys.includes('pvt_terrain')&&root.TAISKAR_PVT_RAVE_DATA)keys=[...new Set([...keys,...root.TAISKAR_PVT_RAVE_DATA.keys])];for(const key of keys){if(root.PVT_MAPPING_NPCS?.isNpc(key)){if(!await mappingNpcs?.prepare(key))return false;continue;}if(!/^pvt_[a-z0-9_]+$/.test(key))return false;const m=await load(gl,key);if(!m){loads.delete(key);return false;}let timer;const ready=await Promise.race([Promise.all(m.primitives.flatMap(p=>[p.pvtReady,p.surfaceReady,p.surfaceHeightReady].filter(Boolean))),new Promise(resolve=>{timer=setTimeout(()=>resolve([false]),20000);})]);clearTimeout(timer);if(requestedGeneration!==generation||ready.some(v=>v!==true)){cache.delete(key);loads.delete(key);pvtTextures.delete(gl);return false;}}return true;}


  function pick(ray,instances){if(!ray)return[];const hits=[];for(const item of instances){if(item.key==='pvt_terrain'||item.key===root.PVT_WORLD_TERRAIN?.key||!item.bounds)continue;const npc=root.PVT_MAPPING_NPCS?.isNpc(item.key),m=cache.get(item.key);if(!npc&&!m?.static)continue;const c=Math.cos(item.heading||0),s=Math.sin(item.heading||0),scale=item.scale||1,local=p=>{if(root.PVT_TRANSFORM)return root.PVT_TRANSFORM.local(item,p);const dx=p[0]-item.x,dz=p[2]-item.z;return[(dx*c-dz*s)/scale,(p[1]-item.y)/scale,(dx*s+dz*c)/scale];},o=local(ray.origin),end=local(ray.origin.map((v,k)=>v+ray.direction[k])),d=end.map((v,k)=>v-o[k]);let near=0,far=1000;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-10){if(o[k]<item.bounds[0][k]||o[k]>item.bounds[1][k])far=-1;}else{const a=(item.bounds[0][k]-o[k])/d[k],b=(item.bounds[1][k]-o[k])/d[k];near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}}if(far<near)continue;if(npc){hits.push({id:item.id,distance:near,point:ray.origin.map((v,k)=>v+ray.direction[k]*near)});continue;}let best=Infinity;for(const p of m.primitives)for(let n=0;n<p.i.length;n+=3){const ia=p.i[n]*3,ib=p.i[n+1]*3,ic=p.i[n+2]*3,a=[p.p[ia],p.p[ia+1],p.p[ia+2]],u=[p.p[ib]-a[0],p.p[ib+1]-a[1],p.p[ib+2]-a[2]],v=[p.p[ic]-a[0],p.p[ic+1]-a[1],p.p[ic+2]-a[2]],h=[d[1]*v[2]-d[2]*v[1],d[2]*v[0]-d[0]*v[2],d[0]*v[1]-d[1]*v[0]],det=u[0]*h[0]+u[1]*h[1]+u[2]*h[2];if(Math.abs(det)<1e-9)continue;const inv=1/det,t=o.map((x,k)=>x-a[k]),bary=(t[0]*h[0]+t[1]*h[1]+t[2]*h[2])*inv;if(bary<0||bary>1)continue;const q=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]],other=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(other<0||bary+other>1)continue;const at=(v[0]*q[0]+v[1]*q[1]+v[2]*q[2])*inv;if(at>0&&at<best)best=at;}if(Number.isFinite(best))hits.push({id:item.id,distance:best,point:ray.origin.map((v,k)=>v+ray.direction[k]*best)});}return hits.sort((a,b)=>a.distance-b.distance);}
  function cameraEye(eye,look,instances){let hit=1;for(const item of instances){if(!/^pvt_(warpgate|a1_|b1_0|c1_|env_((cave|rock_[abc]|arch)_|aldeia_(?!grove)))/.test(item.key))continue;const npc=root.PVT_MAPPING_NPCS?.isNpc(item.key),m=cache.get(item.key);if(!npc&&!m?.static)continue;const c=Math.cos(item.heading||0),sn=Math.sin(item.heading||0),scale=item.scale||1,local=p=>{const dx=p[0]-item.x,dz=p[2]-item.z;return[(dx*c-dz*sn)/scale,(p[1]-item.y)/scale,(dx*sn+dz*c)/scale];},o=local(look),e=local(eye),d=e.map((v,k)=>v-o[k]),bounds=item.bounds;let near=0,far=hit;if(bounds){for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-10){if(o[k]<bounds[0][k]||o[k]>bounds[1][k])far=-1;continue;}const a=(bounds[0][k]-o[k])/d[k],b=(bounds[1][k]-o[k])/d[k];near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}if(far<near)continue;}for(const p of m.primitives)for(let n=0;n<p.i.length;n+=3){const ia=p.i[n]*3,ib=p.i[n+1]*3,ic=p.i[n+2]*3,a=[p.p[ia],p.p[ia+1],p.p[ia+2]],u=[p.p[ib]-a[0],p.p[ib+1]-a[1],p.p[ib+2]-a[2]],v=[p.p[ic]-a[0],p.p[ic+1]-a[1],p.p[ic+2]-a[2]],h=[d[1]*v[2]-d[2]*v[1],d[2]*v[0]-d[0]*v[2],d[0]*v[1]-d[1]*v[0]],det=u[0]*h[0]+u[1]*h[1]+u[2]*h[2];if(Math.abs(det)<1e-10)continue;const inv=1/det,t=o.map((x,k)=>x-a[k]),bary=(t[0]*h[0]+t[1]*h[1]+t[2]*h[2])*inv;if(bary<0||bary>1)continue;const q=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]],other=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(other<0||bary+other>1)continue;const at=(v[0]*q[0]+v[1]*q[1]+v[2]*q[2])*inv;if(at>.02&&at<hit)hit=at;}}if(hit>=1)return eye;const distance=Math.hypot(...eye.map((v,k)=>v-look[k])),t=Math.max(.05,hit-.20/Math.max(.01,distance));return look.map((v,k)=>v+(eye[k]-v)*t);}
  return{pick,cameraEye,preparePvt,prepareNativeEmotes,prepareNativeMount,mountReady,invalidateTextureBindings(){nativeAlphaBound=null;},
   async prepareHero(){if(player25D)return player25D.prepare();if(root.PVT_AVATAR)return !!await load(gl,root.PVT_AVATAR.key);for(const key of mageKeys('S023'))if(!await load(gl,key))return false;loadNativeMotion();await nativeMotionLoad;return !!baseMageClips;},
   heroReady:()=>player25D?player25D.ready():root.PVT_AVATAR?!!cache.get(root.PVT_AVATAR.key):mageKeys('S023').every(key=>cache.has(key))&&!!baseMageClips,
   avatarPose(time,pose,view={}){if(!root.PVT_AVATAR)return null;const emote=root.PVT_EMOTE_CONTROLLER?.update(time,pose||{});return root.PVT_AVATAR.resolve(time,{...pose,...emote},view);},
   drawProps(opt,instances){
    const astraNight=!!astraVenue(opt);
    if(astraNight){
      const roofs=astraRoofs(instances);
      gl.useProgram(program);
      gl.uniform4fv(u.astraRoof0,roofs[0]||[0,0,0,0]);
      gl.uniform4fv(u.astraRoof1,roofs[1]||[0,0,0,0]);
    }
    for(const item of instances)if(root.PVT_MAPPING_NPCS?.isNpc(item.key))continue;else if(cache.has(item.key))model(item.key,{...opt,...item,astraNight,...(item.cameraCentered?{x:opt.eye[0]+(item.celestialOffset?.[0]||0),y:opt.eye[1]+(item.celestialOffset?.[1]||0),z:opt.eye[2]+(item.celestialOffset?.[2]||0)}:{}),pose:{},tint:item.tint||[1,1,1]});else if(mappingKeys.has(item.key)||root.PVT_SPEAKER_CATALOG?.get(item.key))load(gl,item.key);if(!opt.capture)mappingNpcs?.draw(opt);if(!opt.capture&&!opt.deferEffects)root.TAISKAR_PVT_SONIC?.drawGL(gl,opt);},
   draw(opt){if(player25D)return player25D.draw(opt);if(root.PVT_AVATAR){const key=root.PVT_AVATAR.key;if(!cache.has(key))return false;stats.skinMs=0;if(opt.mountPreview&&drawMountedMage(opt,[key],opt.mountPreview))return true;const avatar=opt.avatar||this.avatarPose(opt.time,opt.pose||{},opt.avatarAim||{});model(key,{...opt,scale:1,heading:opt.heading||0,tint:[1,1,1],costumeTint:[0,0,0],pose:{...opt.pose,nativeFrame:avatar.frame,nativeClip:avatar.state,nativeInstance:'pvt-original:'+String(opt.avatarAim?.yaw||0)+':'+String(opt.avatarAim?.pitch||0)}});stats.avatar={original:true,mode:opt.firstPerson?'first-person':'third-person',state:avatar.state,eye:avatar.eye,visiblePrimitives:cache.get(key).primitives.filter(p=>!opt.firstPerson||!p.firstPersonHidden).length};return true;}const keys=mageKeys('S023');stats.skinMs=0;if(!keys.every(key=>cache.has(key)))return false;const emote=root.PVT_EMOTE_CONTROLLER?.update(opt.time,opt.pose||{});if(emote)opt={...opt,pose:{...opt.pose,...emote}};if(opt.mountPreview&&drawMountedMage(opt,keys,opt.mountPreview))return true;const frame=nativeMotion.resolve(opt.time,opt.pose||{});for(const key of keys){const m=cache.get(key),p=m.nativePlacement;model(key,{...opt,y:opt.y+p.groundOffset,scale:p.scale,heading:(opt.heading||0)+p.headingOffset,tint:[1,1,1],costumeTint:[0,0,0],pose:{...opt.pose,nativeFrame:frame,nativeClip:nativeMotion.stats().clip}});}stats.nativeMage={set:'S023',mode:'native-animation',clip:nativeMotion.stats().clip};return true;},setFeeling(value){player25D?.setFeeling(value);},disposePlayer(){mappingNpcs?.dispose();player25D?.dispose();},stats:()=>({...stats,avatar:player25D?player25D.stats():stats.avatar})};
 }
 root.TAISKAR_CHARACTERS={create};
})(globalThis);