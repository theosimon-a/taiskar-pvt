/* Two independent sound-pressure visualizers. Bounded analytic particles; no gameplay RNG or persistence. */
(function(root){'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),fract=v=>v-Math.floor(v),hash=v=>fract(Math.sin(v*127.1+31.7)*43758.5453);
 const systems=new Map(),gpu=new WeakMap();let active=false,serial=0,packets=[],dust=[],fog=[],lastError='';
 function emitters(stage){if(root.PVT_MAPPING_AUDIO)return root.PVT_MAPPING_AUDIO.ports(stage).filter(s=>s.enabled!==false&&s.level!==0);
  const sources=[],main=stage==='main',selected=(root.TAISKAR_PVT_RAVE_DATA?.instances||[]).filter(p=>main?p.id.startsWith('rave:funktion-horn-')||p.id.startsWith('rave:funktion-sub-'):p.id.startsWith('rave:secondary-f1-sub-')||p.key==='pvt_rave_linearray');
  for(const p of selected){const array=p.key==='pvt_rave_linearray',sub=p.key==='pvt_rave_funktion_sub',c=Math.cos(p.heading),sn=Math.sin(p.heading);
   // Line-array speaker bodies occupy local Y 0..4.2353; Y 4.24..6.18 is rigging.
   const arrayFront=[-.017380,-.25,-.338235,-.426471,-.485294,-.544118,-.573529,-.602941,-.632353,-.661765];
   const mouths=array?arrayFront.map((z,i)=>({y:.25+i*7/17,z:z-(i===0?.09:.045),w:.88,h:.35,band:'high',tilt:i===0?-.45:i===1?-.28:i<4?-.20:-.071})):sub?[{y:.698474,z:.50152+.045,w:.90,h:1.26,band:'sub'}]:[{y:.4675,z:.3965+.045,w:.87,h:.81,band:'mid'},{y:1.309,z:.3965+.045,w:.87,h:.59,band:'mid'},{y:1.844,z:.3965+.045,w:.87,h:.25,band:'high'}];
   for(let cell=0;cell<mouths.length;cell++){const m=mouths[cell],localFront=array?-1:1,theta=Math.atan(m.tilt||0),co=Math.cos(theta),si=Math.sin(theta),front=[sn*localFront*co,-si*localFront,c*localFront*co],up=[sn*si,co,c*si],right=[c,0,-sn],width=m.w*p.scale,height=m.h*p.scale,radius=Math.min(width,height)*.44;
    sources.push({id:p.id+':'+cell,cabinet:p.id,x:p.x+sn*m.z*p.scale,y:p.y+m.y*p.scale,z:p.z+c*m.z*p.scale,front,up,right,array,sub,high:!sub,horn:!array&&!sub,band:m.band,width,height,radiusX:width*.49,radiusY:height*.49});
   }
  }
  return sources;
 }
 function setActive(value){active=!!value;if(!active){systems.clear();packets=[];dust=[];fog=[];serial=0;}else for(const id of (root.PVT_STAGES?.ids()||['main','secondary']))if(!systems.has(id))systems.set(id,{id,clock:root.TAISKAR_PVT_CLOCK?.createVisualClock(),sources:emitters(id),flow:0,beat:0,visualAmount:0,rate:1,fogFlow:0,visualTime:0,playing:false,vomitFlow:0,phase:0,audible:false,kick:null,highExcitation:0,midExcitation:0,noiseTime:0});}
 function particle(system,source,packet){const seed=++serial,id=system.id,vomit=!!root.TAISKAR_PVT_VJ?.lighting(id)?.vomit;return{stage:id,source,seed,age:0,life:packet?1.25+hash(seed)*.55:.48+hash(seed)*.6,angle:hash(seed+8)*Math.PI*2,speed:packet?(id==='main'?8:6)*(vomit?1.65:1):4+hash(seed+9)*6,power:1,kind:packet?1:0};}
 function burst(s){const settings=root.TAISKAR_PVT_VJ?.lighting(s.id),vomit=!!settings?.vomit,qty=Math.ceil((s.id==='main'?8:5)*(vomit?2:1)*(settings?.packetAmount??1));let free=(vomit?(s.id==='main'?96:64):(s.id==='main'?32:24))-packets.filter(p=>p.stage===s.id).length;for(let k=0;k<qty&&free-->0;k++){const source=s.sources[(s.beat*7+k*3)%s.sources.length];if(source)packets.push(particle(s,source,true));}s.beat++;}
 function tick(dt){if(!active||!Number.isFinite(dt))return;setActive(true);dt=clamp(dt,0,.10);for(const list of [packets,dust,fog])for(const p of list)p.age+=dt*(systems.get(p.stage)?.rate||1);packets=packets.filter(p=>p.age<p.life);dust=dust.filter(p=>p.age<p.life);fog=fog.filter(p=>p.age<p.life);const audio=root.TAISKAR_PVT_AUDIO?.playbackState?.()??root.TAISKAR_PVT_AUDIO?.snapshot();
  for(const s of systems.values()){if(root.PVT_MAPPING&&s.mappingVersion!==(root.PVT_MAPPING.acousticVersion?.()??root.PVT_MAPPING.version())){const fresh=emitters(s.id),byId=new Map(s.sources.map(p=>[p.id,p]));s.sources=fresh.map(p=>{const old=byId.get(p.id);if(old){Object.assign(old,p);return old;}return p;});const live=new Set(s.sources.map(p=>p.id));for(const list of [packets,dust,fog])for(let i=list.length-1;i>=0;i--)if(list[i].stage===s.id&&!live.has(list[i].source.id))list.splice(i,1);s.mappingVersion=(root.PVT_MAPPING.acousticVersion?.()??root.PVT_MAPPING.version());}const track=audio?.tracks?.find(t=>t.id===s.id),playing=!!track?.count&&(track.status==='playing'&&!track.paused||track.status==='loading'),b=clamp(root.TAISKAR_PVT_VJ?.lighting(s.id)?.speakerAmount??1);s.visualAmount=b;let free=(s.id==='main'?208:112)-dust.filter(p=>p.stage===s.id).length;const rhythm=s.clock?.tick(dt,root.TAISKAR_PVT_AUDIO?.clock(s.id),playing);s.rate=(rhythm?.bpm||120)/120;s.playing=playing&&!!rhythm?.ready;s.phase=rhythm?.phase||0;s.audible=!!track?.count&&track.status==='playing'&&!track.paused;s.kick=root.TAISKAR_PVT_AUDIO?.clock(s.id)?.kick||null;const features=root.TAISKAR_PVT_AUDIO?.features(s.id),highTarget=s.audible?Math.max(features?.noiseLevel||0,(features?.hat||0)*.65):0;s.midExcitation+=((s.audible?(features?.mids||0):0)-s.midExcitation)*(1-Math.exp(-dt/.05));s.highExcitation+=(highTarget-s.highExcitation)*(1-Math.exp(-dt/(highTarget>s.highExcitation?.025:.12)));s.noiseTime=(s.noiseTime+dt*s.highExcitation*(6+18*s.highExcitation))%(Math.PI*2);if(s.playing)s.visualTime+=dt*s.rate;const atmosphere=root.TAISKAR_PVT_VJ?.lighting(s.id);if(!root.PVT_SHOW_RIG?.hasFog(s.id)&&rhythm?.ready&&playing&&s.sources.length&&(atmosphere?.fog||0)>0){s.fogFlow+=dt*12*atmosphere.fog;let n=Math.min(3,Math.floor(s.fogFlow)),slots=40-fog.filter(p=>p.stage===s.id).length;s.fogFlow-=n;while(n--&&slots-->0){const mouth=s.sources[(serial*7)%s.sources.length],source={...mouth,y:Math.max(.8,Math.min(mouth.y,1.6))},p=particle(s,source,false);p.kind=2;p.life=5.2;p.speed=1.1;p.power=1;fog.push(p);}}else s.fogFlow=0;if(!rhythm?.ready||!playing||!s.sources.length||b===0){s.flow=0;continue;}
   // All speaker visuals are driven exclusively by VJ dimmers; audio BOOST is independent.
   if(rhythm.beat&&(atmosphere?.packetAmount??1)>0)burst(s);if(atmosphere?.vomit){s.vomitFlow+=dt*(rhythm.bpm/60)*2;if(s.vomitFlow>=1){s.vomitFlow%=1;burst(s);}}else s.vomitFlow=0;s.flow+=dt*(rhythm.bpm/120)*(s.id==='main'?90:56)*b*b*(atmosphere?.pressureAmount??.65)*(.35+.65*Math.exp(-rhythm.phase*9));let count=Math.min(18,Math.floor(s.flow));s.flow-=count;while(count--&&free-->0){const source=s.sources[(serial*11+s.beat*3)%s.sources.length];dust.push(particle(s,source,false));}
  }
 }
 const vertex=`attribute vec3 p;
attribute vec2 uv;
attribute vec4 info;
uniform mat4 vp;
varying PVT_PRECISION vec2 tex;
varying PVT_PRECISION vec4 fx;
#ifndef PVT_DERIVATIVES
attribute vec4 footprint;
attribute vec2 reciprocalSlope;
varying PVT_PRECISION vec4 uvSlope;
varying PVT_PRECISION vec2 inverseSlope;
#endif
void main(){
 tex=uv;fx=info;gl_Position=vp*vec4(p,1.);
 #ifndef PVT_DERIVATIVES
 uvSlope=footprint;inverseSlope=reciprocalSlope;
 #endif
}`;
 const fragment=`precision PVT_PRECISION float;
varying PVT_PRECISION vec2 tex;varying PVT_PRECISION vec4 fx;
#ifndef PVT_DERIVATIVES
varying PVT_PRECISION vec4 uvSlope;
varying PVT_PRECISION vec2 inverseSlope;
#endif
uniform sampler2D artwork;uniform vec4 mainFX;uniform vec4 secondFX;
uniform vec4 subAura;uniform vec4 highAura;uniform vec4 subAuraColor;uniform vec4 highAuraColor;
float square(float value){return value*value;}
float ridges(float v,float sharp){return pow(.5+.5*cos(v),sharp);}
// Exact Fourier coefficients of ((1+cos(phase))/2)^sharp, filtered over a pixel.
// The constant term preserves mean light; unresolved lines do not turn into bright dots.
float auraRidges(float phase,float sharp,float variance){
 if(variance<.0004)return ridges(phase,sharp);
 float mean=sharp<10.?.1854705810546875:.1611802577972412;
 if(variance>400.)return mean;
 float coefficient=mean,result=mean,c=cos(phase),previous=1.,current=c;
 float attenuation=exp(-variance/24.),step=attenuation,ratio=attenuation*attenuation;
 for(int i=1;i<=12;i++){
  float n=float(i);coefficient*=(sharp-n+1.)/(sharp+n);
  result+=2.*coefficient*step*current;
  float next=2.*c*current-previous;previous=current;current=next;
  attenuation*=ratio;step*=attenuation;
 }
 return max(0.,result);
}
float auraEdge(float value,float width,float variance){
 float filtered=sqrt(width*width+variance/6.);
 return width/filtered*exp(-square(value/filtered));
}
// x = warped radius, y = the original continuous phase. No clock/morph changes.
vec2 auraField(vec2 q,float t,float morph,float excitement,float upper){
 float r=pow(pow(abs(q.x),4.)+pow(abs(q.y),4.),.25),a=atan(q.y,q.x+.00001);
 vec4 custom=upper>.5?highAura:subAura;
 if(custom.x>.5){
  float radius=r,shape=custom.y,type=custom.z,strength=custom.w*excitement;
  if(shape>.5&&shape<1.5)radius=length(q);
  else if(shape<2.5&&shape>1.5)radius=length(q*vec2(1.,1.45));
  else if(shape<3.5&&shape>2.5)radius=abs(q.x)+abs(q.y);
  else if(shape>3.5)radius=length(q)*(1.+.17*cos(a*6.));
  float warp=radius,phase=radius*(upper>.5?150.:84.)-t*(upper>.5?13.:5.);
  if(type>.5&&type<1.5){
   if(upper>.5)warp+=strength*(.012*sin(a*7.+t*2.)+.025*sin(a*13.-radius*21.+t));
   else warp+=(.012+.055*custom.w)*custom.w*(sin(a*3.)+.45*sin(a*7.+excitement*2.)+.23*sin(a*13.+radius*9.+excitement*4.))*excitement;
   phase=upper>.5?warp*150.-t*13.:warp*(84.+12.*sin(a*3.+excitement)*custom.w)-t*5.+sin(a*6.-radius*11.)*custom.w*2.;
  }else if(type>1.5&&type<2.5){warp+=.10*strength*sin(radius*18.-t*3.+sin(a*5.));phase=warp*(upper>.5?150.:84.)-t*5.;}
  else if(type>2.5&&type<3.5){warp+=.12*strength*sin(a*4.+radius*14.-t*2.);phase=warp*(upper>.5?150.:84.)+strength*sin(a*8.-radius*19.)*4.-t*5.;}
  else if(type>3.5){float fold=abs(cos(a*6.+radius*4.));warp+=.13*strength*(fold-.5)*sin(radius*12.-t*2.);phase=warp*(upper>.5?150.:84.)+strength*fold*7.-t*5.;}
  return vec2(warp,phase);
 }

 if(upper>.5){
  float warp=r+.012*sin(a*7.+t*2.)*morph+.025*sin(a*13.-r*21.+t)*morph;
  return vec2(warp,warp*150.-t*13.);
 }
 float fold=sin(a*3.)+.45*sin(a*7.+excitement*2.)+.23*sin(a*13.+r*9.+excitement*4.);
 float wave=r+(.012+.055*morph)*fold*excitement;
 float density=84.+12.*sin(a*3.+excitement)*morph;
 return vec2(wave,wave*density-t*5.+sin(a*6.-r*11.)*morph*2.);
}
vec2 auraVariance(vec2 field,vec2 q,float t,float morph,float excitement,float upper){
 #ifdef PVT_DERIVATIVES
 vec2 dx=dFdx(field),dy=dFdy(field);
 #else
 // Exact perspective UV gradients; finite phase samples stay in a safe mediump domain.
 vec2 qx=(uvSlope.xy-q*inverseSlope.x)/max(.000001,gl_FragCoord.w);
 vec2 qy=(uvSlope.zw-q*inverseSlope.y)/max(.000001,gl_FragCoord.w);
 float extent=max(max(abs(qx.x),abs(qx.y)),max(abs(qy.x),abs(qy.y)));
 if(extent>1.)return vec2(4.,512.);
 float sx=max(1.,length(qx)*4.),sy=max(1.,length(qy)*4.);
 vec2 dx=(auraField(q+qx/sx*.5,t,morph,excitement,upper)-auraField(q-qx/sx*.5,t,morph,excitement,upper))*sx;
 vec2 dy=(auraField(q+qy/sy*.5,t,morph,excitement,upper)-auraField(q-qy/sy*.5,t,morph,excitement,upper))*sy;
 #endif
 dx=clamp(dx,vec2(-32.),vec2(32.));dy=clamp(dy,vec2(-32.),vec2(32.));
 return dx*dx+dy*dy;
}

float motif(vec2 q,float r,float a,float t,float mode,float morph){
 float warp=r+(.025+.09*morph)*sin(a*(3.+mod(mode,5.))+t*4.+sin(r*15.-t*3.));
 float flower=exp(-square((warp-.51-.18*cos(a*(5.+mod(mode,4.))+t))/.028));
 float ripple=ridges(warp*65.-t*12.,12.)*exp(-square((r-.46)/.31));
 float braid=exp(-square((q.x-.30*sin(q.y*13.+t*5.))/.025))+exp(-square((q.x+.30*sin(q.y*13.+t*5.))/.025));
 float lattice=ridges((q.x+sin(q.y*6.+t)*.12)*36.,16.)*ridges((q.y+sin(q.x*7.-t)*.12)*32.,10.);
 float spiral=ridges(a*(3.+mod(mode,4.))+warp*29.-t*6.,18.)*smoothstep(.08,.25,r);
 float star=ridges(a*(8.+mod(mode,5.))+sin(r*12.-t)*morph*3.,20.)*exp(-square((warp-.54)/.18));
 if(mode<.5)return flower+.30*ripple;if(mode<1.5)return ripple+.25*spiral;if(mode<2.5)return braid*.6+flower*.3;if(mode<3.5)return lattice*.9+star*.3;if(mode<4.5)return spiral+.35*flower;if(mode<5.5)return star+.3*ripple;if(mode<6.5)return flower*.6+spiral*.6;return ripple*.5+braid*.4+lattice*.35;
}
void main(){vec2 q=tex*2.-1.;float r=length(q),a=atan(q.y,q.x+.00001),life=fx.x,kind=fx.y,seed=mod(fx.z,1000.);vec4 settings=fx.z>999.?secondFX:mainFX;vec3 palette=.5+.5*cos(seed*.71+life*5.+vec3(0.,2.05,4.18));float alpha;
 if(kind>4.5){float excitement=clamp(fx.w,0.,1.),morph=settings.w*excitement,t=life;r=pow(pow(abs(q.x),4.)+pow(abs(q.y),4.),.25);vec2 field=auraField(q,t,morph,excitement,1.),variance=auraVariance(field,q,t,morph,excitement,1.);float bands=auraRidges(field.y,12.,variance.y);float edge=auraEdge(field.x-.78,.025,variance.x)*.22;alpha=(bands*.7+edge)*smoothstep(.04,.18,r)*(1.-smoothstep(.94,.995,r))*fx.w;palette=mix(vec3(.35,.83,1.),vec3(.8,.68,1.),.5+.5*sin(a*3.+excitement*4.));}
 else if(kind>3.5){r=pow(pow(abs(q.x),4.)+pow(abs(q.y),4.),.25);float excitement=clamp(fx.w,0.,1.),morph=settings.y*excitement,t=life;vec2 field=auraField(q,t,morph,excitement,0.),variance=auraVariance(field,q,t,morph,excitement,0.);float bands=auraRidges(field.y,9.,variance.y);float envelope=smoothstep(.06,.20,r)*(1.-smoothstep(.94,.995,r));float edge=auraEdge(field.x-.80,.022,variance.x)*.5;alpha=(bands*.8+edge)*envelope*fx.w;palette=vec3(.63,.81,1.);}
 else if(kind>2.5){float beamCore=exp(-q.x*q.x*14.);gl_FragColor=vec4(fx.x,fx.z,fx.w,beamCore*.32);return;}
 else if(kind>1.5){float cloud=sin(q.x*7.+sin(q.y*6.+seed)+life*3.)*.25+sin(q.y*9.-life*2.)*.18+.57;alpha=exp(-r*r*2.1)*cloud*.90;palette=mix(vec3(.62,.68,.78),palette,.16);alpha*=smoothstep(0.,.12,life)*(1.-smoothstep(.48,1.,life))*fx.w;}
 else if(kind>.5){float variety=settings.z,mode=floor(mod(seed,8.)*variety),morph=settings.x;float angle=a+sin(life*4.+r*6.+seed)*morph*.25;float p=motif(q,r,angle,life*2.+seed*.07,mode,morph),next=motif(q,r,angle,life*2.+seed*.07,mod(mode+1.,8.),morph);p=mix(p,next,morph*(.5-.5*cos(life*5.+seed)));float fold=abs(fract(angle/(6.2831853/(3.+mod(mode,6.)))+.5)*2.-1.);vec2 uv=vec2(.5)+vec2(cos(fold*3.14159265),sin(fold*3.14159265))*clamp(r*(.42+.07*sin(life*4.)),0.,.49);vec3 art=texture2D(artwork,uv).rgb;float ink=max(art.r,max(art.g,art.b));alpha=(p*.72+ink*.24)*(1.-smoothstep(.78,1.,r));palette=mix(palette,art,.45);alpha*=pow(max(0.,1.-life),1.3)*smoothstep(0.,.08,life)*fx.w;}
 else{float core=exp(-r*r*19.),halo=exp(-square((r-.46)/.12))*.18;alpha=(core+halo)*pow(max(0.,1.-life),1.65)*smoothstep(0.,.08,life)*fx.w;}
 if(kind>3.5){vec4 customColor=kind>4.5?highAuraColor:subAuraColor;vec4 custom=kind>4.5?highAura:subAura;if(custom.x>.5&&customColor.w>.5)palette=customColor.w>1.5?.5+.5*cos(life*2.+r*3.+vec3(0.,2.05,4.18)):customColor.rgb;}
 alpha=clamp(alpha,0.,.85);if(alpha<.003)discard;gl_FragColor=vec4(palette,alpha);
}
`;
 function prepare(gl){if(gpu.has(gl))return gpu.get(gl);let program,buffer,footprintBuffer;try{const derivatives=!!gl.getExtension?.('OES_standard_derivatives'),precision=gl.getShaderPrecisionFormat?.(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump',defines='#define PVT_PRECISION '+precision+'\n'+(derivatives?'#define PVT_DERIVATIVES\n':'');const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(error);}return s;};const vs=shader(gl.VERTEX_SHADER,defines+vertex),fs=shader(gl.FRAGMENT_SHADER,(derivatives?'#extension GL_OES_standard_derivatives : enable\n':'')+defines+fragment);program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));buffer=gl.createBuffer();const state={program,buffer,vp:gl.getUniformLocation(program,'vp'),attrs:(derivatives?['p','uv','info']:['p','uv','info','footprint','reciprocalSlope']).map(k=>gl.getAttribLocation(program,k)),artwork:gl.getUniformLocation(program,'artwork'),mainFX:gl.getUniformLocation(program,'mainFX'),secondFX:gl.getUniformLocation(program,'secondFX'),auraUniforms:['subAura','highAura','subAuraColor','highAuraColor'].map(k=>gl.getUniformLocation(program,k)),texture:gl.createTexture(),capacity:0,derivatives};if(!derivatives&&state.attrs[3]>=0)state.footprintBuffer=footprintBuffer=gl.createBuffer();const activeUnit=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0);const oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.bindTexture(gl.TEXTURE_2D,state.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.activeTexture(activeUnit);const image=new Image();image.onload=()=>{if(gl.isContextLost())return;const unit=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0);const old=gl.getParameter(gl.TEXTURE_BINDING_2D),flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),premul=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);try{gl.bindTexture(gl.TEXTURE_2D,state.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premul);gl.bindTexture(gl.TEXTURE_2D,old);gl.activeTexture(unit);}};image.onerror=()=>{lastError='Arte da mandala indisponível; formas procedurais mantidas.';};image.src='art/pvt-rave/canopy_b.png';gpu.set(gl,state);return state;}catch(e){if(program)gl.deleteProgram(program);if(buffer)gl.deleteBuffer(buffer);if(footprintBuffer)gl.deleteBuffer(footprintBuffer);lastError=String(e.message);gpu.set(gl,null);return null;}}
 // Only used without OES_standard_derivatives. Geometry/UV and the nine-float buffer stay intact.
 function auraFootprints(values,vp,width,height,target=null){
  const count=values.length/9*6,out=target?target.subarray(0,count):new Float32Array(count);if(target)out.fill(0);const w=Math.max(1,width||1),h=Math.max(1,height||1);
  for(let i=0;i<values.length;i+=27){
   if(values[i+6]<4)continue;
   const points=[];
   for(let j=0;j<3;j++){
    const o=i+j*9,x=values[o],y=values[o+1],z=values[o+2];
    const cw=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
    const cx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],cy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13];
    points.push([cx/Math.max(.00001,cw)*w*.5,cy/Math.max(.00001,cw)*h*.5,cw,values[o+3]*2-1,values[o+4]*2-1]);
   }
   const [a,b,c]=points,dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=c[0]-a[0],dy2=c[1]-a[1],det=dx1*dy2-dx2*dy1;
   let slope=[2,0,0,2,0,0]; // Clipped/degenerate triangles conservatively converge to mean light.
   if(points.every(p=>p.every(Number.isFinite)&&p[2]>.00001)&&Math.abs(det)>1e-8){
    const ia=1/a[2],ib=1/b[2],ic=1/c[2],u1=b[3]*ib-a[3]*ia,u2=c[3]*ic-a[3]*ia,v1=b[4]*ib-a[4]*ia,v2=c[4]*ic-a[4]*ia,d1=ib-ia,d2=ic-ia;
    slope=[(u1*dy2-u2*dy1)/det,(v1*dy2-v2*dy1)/det,(u2*dx1-u1*dx2)/det,(v2*dx1-v1*dx2)/det,(d1*dy2-d2*dy1)/det,(d2*dx1-d1*dx2)/det];
   }
   for(let j=0;j<3;j++)out.set(slope,(i/9+j)*6);
  }
  return out;
 }

 function drawGL(gl,opt){const beams=root.TAISKAR_PVT_LIGHTS?.beams()||[];if(!active||!packets.length&&!dust.length&&!fog.length&&!beams.length&&![...systems.values()].some(s=>s.audible&&s.visualAmount>0)||gl.isContextLost())return;const state=prepare(gl);if(!state)return;const values=[];const eye=opt.eye||[0,2,0],frames=Object.fromEntries((root.PVT_STAGES?.ids()||['main','secondary']).map(id=>{const f=root.TAISKAR_PVT_VJ?.lighting(id)||{},mix=root.PVT_DJ_MIXER?.frame(id);return[id,mix?{...f,auraMorph:Math.min(3,(f.auraMorph??.85)*(1+2*mix.entropy.sub)),highAuraMorph:Math.min(3,(f.highAuraMorph??.75)*(1+2*Math.max(mix.entropy.mid,mix.entropy.high)))}:f];})),auras=[];for(const s of systems.values())if(s.audible&&s.visualAmount>0)for(const source of s.sources){if(source.auraAvailable===false)continue;const high=source.high&&!source.sub,amount=high?(frames[s.id].highAuraAmount??.8):(frames[s.id].auraAmount??1),excitation=high?(root.PVT_MAPPING_AUDIO?root.PVT_MAPPING_AUDIO.excitation(source,s.midExcitation,s.highExcitation):source.band==='mid'?Math.max(s.midExcitation*.72,s.highExcitation*.55):s.highExcitation):(s.kick?.envelope||0);if((!source.sub&&!high)||amount<=0||excitation<.005)continue;auras.push({stage:s.id,source:root.PVT_SPEAKER_FIT?.fit(source)||source,seed:high?13:7,age:0,life:1,angle:0,speed:0,power:Math.pow(s.visualAmount,.65)*excitation*(frames[s.id].vomit?1.25:1),kind:high?5:4,time:high?s.noiseTime:(s.kick.elapsed||0)*10,depth:Math.min(high?.035:.28,Math.min(source.width,source.height)*(high?.065:.20))*excitation,excitation});}
  const ranges=[];let currentRange=null;const order=root.PVT_STAGES?.ids()||['main','secondary'],begin=stage=>{if(currentRange?.stage!==stage){currentRange={stage,start:values.length/9};ranges.push(currentRange);}};for(const p of [...packets,...dust,...fog,...auras].sort((a,b)=>order.indexOf(a.stage)-order.indexOf(b.stage))){begin(p.stage);const f=frames[p.stage],s=p.source,bandFrame=root.PVT_DJ_MIXER?.frame(p.stage),bandPower=bandFrame?Math.min(1,Math.max(...(s.audioBands||[s.sub?'sub':s.band==='mid'?'mid':'high']).map(b=>bandFrame.energy[b]||0))):1,u=clamp(p.age/p.life),travel=p.speed*p.age*(p.kind===2?.25+(f.fogSpeed??.5)*1.75:1),lateral=Math.sin(p.angle+p.age*2.2)*(.04+u*.42)*(p.kind===2?.3+(f.fogSpread??.5)*3:1),main=p.stage==='main',rise=Math.cos(p.angle*.7+p.age*3.)*.13*u,x=s.x+s.front[0]*travel+(main?0:lateral),y=s.y+rise+u*u*(p.kind===2?1.2+(f.fogSpread??.5)*4:.35),z=s.z+s.front[2]*travel+(main?lateral:0);if(Math.hypot(x-(opt.x||0),z-(opt.z||0))>105)continue;
   if(p.kind>=4){const right=s.right,up=s.up,rx=s.radiusX,ry=s.radiusY,level=clamp(p.power,0,1),alpha=p.power*(p.kind===5?(f.highAuraAmount??.8):(f.auraAmount??1))*.9,point=(radial,angle)=>{const fitted=root.PVT_SPEAKER_FIT?.point?.(s,radial,angle,p.depth);if(fitted)return[...fitted.slice(0,3),(fitted[3]+1)*.5,(fitted[4]+1)*.5,p.time%(Math.PI*2),p.kind,p.seed+(p.stage==='secondary'?1000:0),alpha];const ca=Math.cos(angle),sa=Math.sin(angle),u=(Math.sign(ca)*Math.sqrt(Math.abs(ca)))*radial,v=(Math.sign(sa)*Math.sqrt(Math.abs(sa)))*radial,bow=root.PVT_SPEAKER_FIT?root.PVT_SPEAKER_FIT.displacement(radial,p.depth,s):0;return[x+right[0]*u*rx+up[0]*v*ry+s.front[0]*bow,y+(right[1]||0)*u*rx+up[1]*v*ry+s.front[1]*bow,z+right[2]*u*rx+up[2]*v*ry+s.front[2]*bow,(u+1)*.5,(v+1)*.5,p.time%(Math.PI*2),p.kind,p.seed+(p.stage==='secondary'?1000:0),alpha];};if(alpha<.003)continue;const rings=p.kind===5?2:4,sectors=p.kind===5?20:24;for(let ring=0;ring<rings;ring++)for(let k=0;k<sectors;k++){const a=k*Math.PI*2/sectors,b=(k+1)*Math.PI*2/sectors,r0=ring/rings,r1=(ring+1)/rings,A=point(r0,a),B=point(r1,a),C=point(r1,b),D=point(r0,b);values.push(...A,...B,...C);if(ring>0)values.push(...A,...C,...D);}continue;}
   const radius=p.kind===4?p.radius*(1+.05*Math.sin(p.time*5.)):p.kind===2?.65+(.8+(f.fogSpread??.5)*6.4)*u:p.kind?(.12+Math.pow(u,.7)*(main?1.9:1.45))*(.75+.25*p.power):(p.mouth ? .22+.24*u : .025+.10*u)*(.55+.45*p.power),dx=eye[0]-x,dz=eye[2]-z,n=Math.hypot(dx,dz)||1,right=p.kind===1||p.kind===4?(main?[0,0,1]:[1,0,0]):[dz/n,0,-dx/n],up=[0,1,0],angle=p.kind===4?0:p.angle+p.age*(p.kind===1 ? .55 : .2),c=Math.cos(angle),si=Math.sin(angle),alpha=p.power*(p.kind===2?1:bandPower)*(p.kind===2?1:(f.speakerAmount??1))*(p.kind===4?(f.auraAmount??1)*.85:p.kind===2?(f.fog??0)*.95:p.kind===1?(f.packetAmount??1)*.70:(f.pressureAmount??.65)*.65);
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const rx=(a*c-b*si)*radius,ry=(a*si+b*c)*radius;return[x+right[0]*rx,y+ry,z+right[2]*rx];});for(const k of [0,1,2,0,2,3])values.push(...corners[k],k===0||k===3?0:1,k<2?0:1,p.kind===4?p.time:u,p.kind,p.seed%100+(p.stage==='secondary'?1000:0),alpha);
  }begin(null);for(const beam of beams){const a=beam.start,b=beam.end,d=b.map((v,k)=>v-a[k]),view=eye.map((v,k)=>v-(a[k]+b[k])*.5),cross=[d[1]*view[2]-d[2]*view[1],d[2]*view[0]-d[0]*view[2],d[0]*view[1]-d[1]*view[0]],length=Math.hypot(...cross)||1;for(const[width,gain]of(beam.style==='sheet'?[[.045,1],[.24,.18]]:beam.style==='tunnel'?[[.025,1],[.12,.30]]:[[.035,1],[.16,.24]])){const side=cross.map(v=>v/length*width),points=[a.map((v,k)=>v-side[k]),a.map((v,k)=>v+side[k]),b.map((v,k)=>v+side[k]),b.map((v,k)=>v-side[k])];for(const k of [0,1,2,0,2,3])values.push(...points[k],k===0||k===3?0:1,k<2?0:1,beam.color[0]*gain*(beam.power??1),3,beam.color[1]*gain*(beam.power??1),beam.color[2]*gain*(beam.power??1));}}if(!values.length)return;
  const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0);const textureBinding=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.activeTexture(activeTexture);const previous={program:gl.getParameter(gl.CURRENT_PROGRAM),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),blend:gl.isEnabled(gl.BLEND),depth:gl.getParameter(gl.DEPTH_WRITEMASK),cull:gl.isEnabled(gl.CULL_FACE),sr:gl.getParameter(gl.BLEND_SRC_RGB),dr:gl.getParameter(gl.BLEND_DST_RGB),sa:gl.getParameter(gl.BLEND_SRC_ALPHA),da:gl.getParameter(gl.BLEND_DST_ALPHA),er:gl.getParameter(gl.BLEND_EQUATION_RGB),ea:gl.getParameter(gl.BLEND_EQUATION_ALPHA)},attributes=state.attrs.filter(a=>a>=0).map(a=>({a,on:gl.getVertexAttrib(a,gl.VERTEX_ATTRIB_ARRAY_ENABLED),buffer:gl.getVertexAttrib(a,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),size:gl.getVertexAttrib(a,gl.VERTEX_ATTRIB_ARRAY_SIZE),type:gl.getVertexAttrib(a,gl.VERTEX_ATTRIB_ARRAY_TYPE),normalized:gl.getVertexAttrib(a,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),stride:gl.getVertexAttrib(a,gl.VERTEX_ATTRIB_ARRAY_STRIDE),offset:gl.getVertexAttribOffset(a,gl.VERTEX_ATTRIB_ARRAY_POINTER)}));
  try{gl.useProgram(state.program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,state.texture);gl.uniform1i(state.artwork,0);gl.uniformMatrix4fv(state.vp,false,opt.vp);gl.bindBuffer(gl.ARRAY_BUFFER,state.buffer);if(values.length>state.capacity){let size=Math.max(1024,state.capacity||0);while(size<values.length)size*=2;state.data=new Float32Array(size);state.capacity=size;}state.data.set(values);const data=state.data.subarray(0,values.length);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);for(const[a,size,offset]of[[state.attrs[0],3,0],[state.attrs[1],2,12],[state.attrs[2],4,20]]){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,36,offset);}if(state.footprintBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,state.footprintBuffer);const count=values.length/9*6;if(!state.footprints||state.footprints.length<count){let size=Math.max(1024,state.footprints?.length||0);while(size<count)size*=2;state.footprints=new Float32Array(size);}const viewport=gl.getParameter(gl.VIEWPORT);gl.bufferData(gl.ARRAY_BUFFER,auraFootprints(values,opt.vp,viewport?.[2]||gl.drawingBufferWidth||gl.canvas?.width,viewport?.[3]||gl.drawingBufferHeight||gl.canvas?.height,state.footprints),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(state.attrs[3]);gl.vertexAttribPointer(state.attrs[3],4,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(state.attrs[4]);gl.vertexAttribPointer(state.attrs[4],2,gl.FLOAT,false,24,16);}gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);for(let i=0;i<ranges.length;i++){const range=ranges[i],end=ranges[i+1]?.start??values.length/9;if(end<=range.start)continue;const f=frames[range.stage]||{};const config=f.aura;for(let band=0;band<2;band++){const v=config?.[band?'high':'sub'],shape=['standard','circle','ellipse','diamond','petals'].indexOf(v?.shape),type=['none','sonar','ripple','twist','fold'].indexOf(v?.distortion);gl.uniform4fv(state.auraUniforms[band],config?.enabled?[1,Math.max(0,shape),Math.max(0,type),(v?.amount??0)/100]:[0,0,0,0]);const color=v?.color||'#ffffff';gl.uniform4fv(state.auraUniforms[band+2],[parseInt(color.slice(1,3),16)/255,parseInt(color.slice(3,5),16)/255,parseInt(color.slice(5,7),16)/255,v?.colorMode==='fixed'?1:v?.colorMode==='cycle'?2:0]);}for(const uniform of[state.mainFX,state.secondFX])gl.uniform4fv(uniform,[f.packetMorph??.75,f.auraMorph??.85,f.packetVariety??1,f.highAuraMorph??.75]);gl.drawArrays(gl.TRIANGLES,range.start,end-range.start);}}finally{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,textureBinding);gl.activeTexture(activeTexture);for(const a of attributes){gl.bindBuffer(gl.ARRAY_BUFFER,a.buffer);if(a.buffer)gl.vertexAttribPointer(a.a,a.size,a.type,a.normalized,a.stride,a.offset);a.on?gl.enableVertexAttribArray(a.a):gl.disableVertexAttribArray(a.a);}gl.bindBuffer(gl.ARRAY_BUFFER,previous.buffer);gl.blendFuncSeparate(previous.sr,previous.dr,previous.sa,previous.da);gl.blendEquationSeparate(previous.er,previous.ea);previous.blend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);previous.cull?gl.enable(gl.CULL_FACE):gl.disable(gl.CULL_FACE);gl.depthMask(previous.depth);gl.useProgram(previous.program);}
 }
 root.TAISKAR_PVT_SONIC=Object.freeze({removeStage(id){systems.delete(id);packets=packets.filter(p=>p.stage!==id);dust=dust.filter(p=>p.stage!==id);fog=fog.filter(p=>p.stage!==id);},setActive,tick,drawGL,clock:id=>systems.get(id)?.clock?.snapshot()||null,snapshot:()=>({active,pressure:[...systems.values()].map(s=>({id:s.id,sub:s.kick?.envelope||0,bass:s.kick?.bass||0,kick:s.kick?.impact??s.kick?.envelope??0,high:s.highExcitation,mid:s.midExcitation,sources:s.sources.length})),packets:packets.length,dust:dust.length,fog:fog.length,error:lastError,clocks:Object.fromEntries([...systems].map(([id,s])=>[id,s.clock?.snapshot()]))})});
})(globalThis);

