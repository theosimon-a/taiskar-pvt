/* Primeira Noite – encontro do boi; os relógios e os atores pertencem ao jogo. */
(function(root){
'use strict';
const ids=['maricota','bernunca','boi_de_mamao'],names={scar:'SCAR',maricota:'Maricota',bernunca:'Bernunça',boi_de_mamao:'Boi de Mamão',prefeito:'Prefeito',todos:'Os três'};
const dialogue={
 descoberta:[
 ['scar','O que é isso? Será que eu bebi a água de alguém na festa?'],
 ['maricota','Oxi? Quem é esse amarelo?'],
 ['bernunca','É, quem é você? O que está fazendo aqui?'],
 ['scar','Eu sou o SCAR. Estava só andando. Não queria atrapalhar nada…'],
 ['maricota','Espera, Bernunça. Senti uma energia diferente nele. É que a gente não está acostumado a conversar com humanos.'],
 ['scar','Obrigado por não me mandarem embora. Mas o que vocês estão fazendo? A roda, esses movimentos… nunca vi nada assim.'],
 ['boi_de_mamao','A gente tá fazendo o bumba meu boi, é óbvio! Ninguém mais conhece mesmo…'],
 ['scar','Pior que eu não conheço mesmo. O que é?'],
 ['maricota','É a nossa brincadeira. Nós somos os seres que a gente da cidade costumava imaginar. Faz tempo que não se lembram de nós.'],
 ['scar','Vocês são fantásticos. Como é que alguém esquece uma coisa dessas?'],
 ['bernunca','A gente só existe onde o imaginário tem espaço pra aflorar. Aqui na floresta começou a juntar uma força criativa. Deu roda de novo. Deu boi de mamão.'],
 ['scar','Mas o que será que fez isso acontecer justo aqui?']],
 convite:[
 ['scar','Vocês aqui de novo?'],
 ['maricota','Caramba, que susto! Você de novo? Bem-vindo!'],
 ['boi_de_mamao','Bem-vindo! Vem pro bumba meu boi! Hoje a música tá muito boa!'],
 ['scar','A música tá boa? Que música?'],
 ['maricota','A que toca naquela festa lá embaixo. É ela que tem ajudado a gente a aflorar.'],
 ['scar','Aquela festa lá embaixo que começou faz uns dias?'],
 ['boi_de_mamao','Mas é claro! Lá eles sabem o que é um bumba meu boi!'],
 ['scar','Caramba! É a minha festa! Então eu ajudei a fazer vocês aparecerem?!'],
 ['maricota','Incrível! É você que está por trás disso?'],['scar','Sim!'],
 ['todos','Fantástico! Talvez você consiga fazer com que se lembrem da gente de novo.'],
 ['scar','Claro. O que eu preciso fazer?'],['maricota','Quem sabe você chama a gente pra sua festa?'],
 ['scar','Mas é lógico! Vocês serão muito bem-vindos.']],
 praca:[
 ['maricota','Olha, SCAR. Voltaram a chamar a gente pelo nome. A cidade lembrou.'],
 ['bernunca','Faltava espaço no imaginário. A tua rave abriu esse espaço de novo. Agora a gente faz parte daqui.'],
 ['prefeito','A cidade passou a noite falando do boi. Quero fazer uma festa permanente na praia, por conta da prefeitura. Pra ninguém esquecer vocês outra vez.'],
 ['scar','Uma festa que fica? Então dá pra continuar a roda.'],['maricota','É pra isso mesmo.']],
 alvara:[['prefeito','Ah, então você comprou o alvará. Espero não ter que me incomodar com essas festas que não param nunca.']]
};
const line=([id,text])=>({speaker:names[id],text,assetUrl:id==='todos'?null:id==='scar'?'/__rave-story/scar-dialogo.png':'/__rave-town/'+(id==='prefeito'?'prefeito-retrato':'mito-'+id+'-retrato')+'.png',stillUrl:id==='scar'?'/__rave-story/scar-dialogo-repouso.png':null,...(id==='todos'?{portraits:ids.map(key=>({id:key,name:names[key],assetUrl:'/__rave-town/mito-'+key+'-retrato.png'}))}:{})});
const scripts=Object.fromEntries(Object.entries(dialogue).map(([id,seq])=>[id,seq.map(line)]));
const zero=Object.freeze({v:1,first:0,invited:0,city:false,said:false});
function read(s){if(s==null)return zero;if(s.v!==1||![s.first,s.invited].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000)||s.first>0&&s.first<6||s.invited>0&&(!s.first||s.invited<=s.first)||typeof s.city!=='boolean'||s.city&&!s.invited||typeof s.said!=='boolean'||s.said&&!s.city)throw Error('História do boi inconsistente. Partida preservada.');return s;}
const isWindow=t=>!t.day&&t.n>=6&&t.m>=213&&t.m<360;
function view(raw,t){
 const s=read(raw);if(s.city)return {place:'vila',scene:s.said?null:'praca'};
 if(s.invited){const on=s.invited+1;if(t.n>on||t.n===on&&(t.day||t.m>=420&&t.m<1320)) {
 // In the morning preparation interval the session number already refers to the upcoming evening.
 if(t.day&&t.n===on)return {place:null,scene:null};
 return {place:'vila',scene:'praca'};}
 if(t.n===on&&!t.day&&t.m>=0&&t.m<420)return {place:'rave',scene:null};
 return {place:null,scene:null};}
 if(isWindow(t)&&(!s.first||t.n>s.first))return {place:'mata',scene:s.first?'convite':'descoberta'};
 return {place:null,scene:null};
}
function next(s,t,scene){s=read(s);const a=view(s,t);if(scene==='fixar'&&a.place==='vila'&&!s.city)return {...s,city:true};if(!scene||scene!==a.scene)return s;return scene==='descoberta'?{...s,first:t.n}:scene==='convite'?{...s,invited:t.n}:scene==='praca'?{...s,city:true,said:true}:s;}
const frames={"bernunca":{"aspect":1.3793103448275863,"rects":[[0.50390625,0.00390625,0.1171875,0.2421875],[0.50390625,0.25390625,0.1171875,0.2421875],[0.62890625,0.00390625,0.1171875,0.2421875],[0.62890625,0.25390625,0.1171875,0.2421875],[0.75390625,0.00390625,0.1171875,0.2421875],[0.75390625,0.25390625,0.1171875,0.2421875],[0.87890625,0.00390625,0.1171875,0.2421875],[0.87890625,0.25390625,0.1171875,0.2421875]]},"boi_de_mamao":{"aspect":0.64,"rects":[[0.00390625,0.50390625,0.1171875,0.2421875],[0.00390625,0.75390625,0.1171875,0.2421875],[0.12890625,0.50390625,0.1171875,0.2421875],[0.12890625,0.75390625,0.1171875,0.2421875],[0.25390625,0.50390625,0.1171875,0.2421875],[0.25390625,0.75390625,0.1171875,0.2421875],[0.37890625,0.50390625,0.1171875,0.2421875],[0.37890625,0.75390625,0.1171875,0.2421875]]},"maricota":{"aspect":0.5155746509129968,"rects":[[0.00390625,0.00390625,0.1171875,0.2421875],[0.00390625,0.25390625,0.1171875,0.2421875],[0.12890625,0.00390625,0.1171875,0.2421875],[0.12890625,0.25390625,0.1171875,0.2421875],[0.25390625,0.00390625,0.1171875,0.2421875],[0.25390625,0.25390625,0.1171875,0.2421875],[0.37890625,0.00390625,0.1171875,0.2421875],[0.37890625,0.25390625,0.1171875,0.2421875]]}};
const atlas={name:'mitos-litoral',texture:'/__rave-town/mitos-litoral.png',maxTextureSize:2048,frames};
const ft=[24,-19],ct=[65,63];
function beachAt(region,u=0,v=0){
 const [x,z]=region.beach(20,-8.25);
 return [x+(u+v)*Math.SQRT1_2,z+(-u+v)*Math.SQRT1_2];
}
const beachCrowd=[[-1.43,3.18],[-.22,3.59],[.88,3.04],[1.86,3.67],[-1.95,4.25],[-.72,4.47],
 [1.22,4.15],[2.21,4.78],[-1.28,5.29],[-.17,5.43],[.95,5.3],[.05,4.53]];
const appearance=[
 {height:3.35,width:1.78,foot:489/495},
 {height:4.95,width:4.12,foot:490/495},
 {height:2.30,width:1.47,foot:489/495}
];
const smooth=(a,b,x)=>{const u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u);};
const fadeMs=1600;
const forestSteps=[[1,2.75],[-2,.5],[1,-3]];
function positions(place,time,centre,still=false,anchors=null){
 if(place==='vila')return [[63.2,63.9],[64.9,62],[67.0,63.0],[65.8,65.7]].map(([x,z],i)=>({x,z,h:[1.2,.4,-.6,-2][i],pose:i===3?'stand':'play'}));
 if(!centre)return [];
 const t=still?0:time/1000;
 const turn=t*.23;
 return ids.map((_,i)=>{
   const beat=t*[2.35,1.37,3.25][i]+i*1.31;
   const step=Math.sin(beat),accent=smooth(-.15,.90,step);
   // One common orbit, with a deliberate lurch, a spinning sway and a short feint.
   const a=turn+i*Math.PI*2/3 + [0,.135*Math.sin(beat),.17*Math.sin(beat)][i];
   const r=[2.76+.21*Math.sin(beat*.5),2.71+.21*accent,2.68+.36*accent][i];
   const h=a+[.3+1.5*Math.sin(beat*.42),.21*Math.sin(beat),-.45-.68*accent][i];
   const home=anchors?.[i]??(place==='mata'?forestSteps[i].map((v,j)=>v+centre[j]):null);
   const x=home?home[0]+[.23,.26,.27][i]*step:centre[0]+r*Math.cos(a);
   const z=home?home[1]+.15*Math.cos(beat+.8):centre[1]+r*Math.sin(a);
   return {x,z,h,pose:'play',
     move:{pose:accent>.60?1:0,sway:[.22,.085,.065][i]*step,
       bob:still?0:[.028,-.16,.12][i]*accent}};
 });
}

// The radius encloses the full three-actor choreography, including Bernunça's
// billboarding silhouette. The extra clearance leaves a walking gap.
const danceBodyRadius=5.1,dancePassage=.35,danceProbeRadius=.63;
const danceRadius=danceBodyRadius+dancePassage,danceHeight=3.35;
const compactRadii=[1.50,2.62,1.26],compactHeights=[3.35,2.2,2.30],compactProbeRadius=.51;
function danceFootprint(radius,step){
  const points=[[0,0]],n=Math.ceil(radius/step);
  for(let x=-n;x<=n;x++)for(let z=-n;z<=n;z++){
    if(!x&&!z)continue;
    const dx=x*step,dz=z*step,d=Math.hypot(dx,dz);
    if(d>radius+step*Math.SQRT1_2)continue;
    const k=Math.min(1,radius/d);
    points.push([dx*k,dz*k]);
  }
  return points;
}
const danceProbes=danceFootprint(danceRadius,.8),compactProbes=compactRadii.map(r=>danceFootprint(r,.63));
function danceBlocks(layout){
  const {site,blocks,seatPoints}=layout;
  const frame=site.frames.stage,rows=new Map();
  const obstacles=blocks.concat(site.items.filter(m=>m.id!=='canopy').flatMap(m=>m.mass));
  const keepLane=(a,b,pad=.75)=>{
    if(a&&b)obstacles.push([(a.x+b.x)*.5,(a.z+b.z)*.5,Math.abs(a.x-b.x)+2*pad,Math.abs(a.z-b.z)+2*pad]);
  };
  for(const i of layout.spots){
    const p=seatPoints[i];
    if(!p?.rowPoint)continue;
    keepLane(p,p.rowPoint,.4);
    if(!rows.has(p.row)){
      rows.set(p.row,true);
      keepLane(p.enter,p.leave,.48);
    }
  }
  for(const counters of Object.values(site.services))for(const q of counters){
    keepLane(q.slot(0),q.entry,.78);
    keepLane(q.slot(0),q.pickup,.72);
  }
  if(site.frames.gate){
    keepLane(site.land.gate,site.frames.gate.at(-63.12,12.4),.78);
    keepLane(site.land.outbound[0],site.land.outbound[1],.78);
  }
  if(site.grove)for(let i=0;i<24;i++)keepLane(site.grove.spot(i),site.grove.spot(i),.55);
  return {frame,obstacles,lot:layout.lot};
}
function danceSiteClear(center,layout,scene,plan,index=null){
  const [x,z]=center,{lot,obstacles}=plan;
  const r=index===null?danceRadius:compactRadii[index];
  const height=index===null?danceHeight:compactHeights[index];
  const probeRadius=index===null?danceProbeRadius:compactProbeRadius;
  const probes=index===null?danceProbes:compactProbes[index];
  if(x-r<lot.left||x+r>lot.right||z-r<lot.back||z+r>lot.front)return false;
  for(const [a,b,w,d] of obstacles){
    const dx=Math.max(0,Math.abs(x-a)-w*.5),dz=Math.max(0,Math.abs(z-b)-d*.5);
    if(dx*dx+dz*dz<r*r)return false;
  }
  if(layout.nav&&!layout.nav.publicStep(x,z))return false;
  const y=scene.floor(x,z);
  if(!Number.isFinite(y))return false;
  // Small overlapping circles respect the world's pedestrian collision API
  // and sample the native meshes, mounted PA and overhead parts of the canopy.
  for(const [dx,dz] of probes){
    const a=x+dx,b=z+dz,ground=scene.floor(a,b);
    if(!Number.isFinite(ground)||Math.abs(ground-y)>.95||
      scene.collides(a,b,probeRadius,ground+.025,height+.10))return false;
  }
  return true;
}
function danceSafe(center,layout,scene){
  return !!center&&!!layout?.site?.frames?.stage&&danceSiteClear(center,layout,scene,danceBlocks(layout));
}
function* danceCandidates(layout,plan,r){
  const {frame,lot}=plan,{front,width}=layout.space;
  const wing=width+7.2,preferred=frame.at(-59+wing,front+7.8),opposite=frame.at(-59-wing,front+7.8);
  yield [preferred.x,preferred.z];
  yield [opposite.x,opposite.z];
  const options=[];
  for(let x=Math.ceil((lot.left+r)*2)/2;x<=lot.right-r;x+=.5){
    for(let z=Math.ceil((lot.back+r)*2)/2;z<=lot.front-r;z+=.5){
      const dx=x-preferred.x,dz=z-preferred.z,local=frame.local(x,z);
      const behind=Math.max(0,front-local.z);
      options.push([x,z,dx*dx+dz*dz+8*behind*behind]);
    }
  }
  options.sort((a,b)=>a[2]-b[2]);
  for(const [x,z] of options)yield [x,z];
}
function pickDance(layout,scene){
  if(!layout?.site?.frames?.stage)return null;
  const plan=danceBlocks(layout);
  for(const p of danceCandidates(layout,plan,danceRadius))if(danceSiteClear(p,layout,scene,plan))return p;
  return null;
}
const danceSeparation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function compactDanceSafe(points,layout,scene){
  if(!points||!layout?.site?.frames?.stage)return false;
  const plan=danceBlocks(layout);
  return points.length===3&&points.every((p,i)=>danceSiteClear(p,layout,scene,plan,i)&&
    points.slice(0,i).every((q,j)=>danceSeparation(p,q)>=compactRadii[i]+compactRadii[j]));
}
// Compact grounds can fit three short individual steps even when a broad
// common orbit would cross a service lane or a row of reserved audience spots.
function pickCompactDance(layout,scene){
  if(!layout?.site?.frames?.stage)return null;
  const plan=danceBlocks(layout),points=danceCandidates(layout,plan,compactRadii[1]);
  for(const b of points){
    if(!danceSiteClear(b,layout,scene,plan,1))continue;
    const partners=[[],[]];
    for(const distance of [4.15,4.65,5.15])for(let i=0;i<18;i++){
      const a=i*Math.PI/9+plan.frame.yaw;
      const p=[b[0]+distance*Math.cos(a),b[1]+distance*Math.sin(a)];
      if(danceSiteClear(p,layout,scene,plan,0))partners[0].push(p);
      if(danceSiteClear(p,layout,scene,plan,2))partners[1].push(p);
    }
    for(const a of partners[0])for(const c of partners[1]){
      const separation=danceSeparation(a,c);
      if(separation<compactRadii[0]+compactRadii[2]||separation>7.4)continue;
      const trio=[a,b,c],center=[0,1].map(i=>(a[i]+b[i]+c[i])/3);
      if(trio.every((p,i)=>danceSeparation(p,center)+compactRadii[i]<=danceRadius))return trio;
    }
  }
  return null;
}

// A single depth-tested curtain and its ring. No emitters or shared PA state.
const auraHeight=84, auraSides=24;
let auraFrame=null;
const auraGPU=new WeakMap();
const setAura=frame=>{auraFrame=frame;};
function auraMesh([x,z],floor){
 const base=floor(x,z),data=[];
 const bands=[
   [4.85,0,-1],[5.30,0,-.54],[5.64,0,-.11],[5.95,0,-1],
   [5.64,0,0],[5.88,.032,0],[5.21,.14,0],[5.86,.34,0],
   [4.82,.58,0],[3.85,.79,0],[2.9,1,0]
 ];
 function vertex(i,[r,height,ring]){
   const u=i/auraSides,a=u*2*Math.PI,dx=r*Math.cos(a),dz=r*Math.sin(a);
   const terrain=(1-smooth(0,.14,height))*(floor(x+dx,z+dz)-base);
   data.push(dx,base+.085+height*auraHeight+terrain,dz,u,height,ring);
 }
 for(let b=0;b<bands.length-1;b++){
   if(b===3)continue;
   for(let i=0;i<auraSides;i++){
     const low=bands[b],high=bands[b+1];
     vertex(i,low);vertex(i+1,low);vertex(i+1,high);
     vertex(i,low);vertex(i+1,high);vertex(i,high);
   }
 }
 return new Float32Array(data);
}
function auraProgram(gl){
 const vs=`
   attribute vec3 p;
   attribute vec3 band;
   uniform mat4 vp;
   uniform vec4 drift;
   uniform vec2 eyeXZ;
   varying vec3 v;
   varying float depth;
   varying float incidence;
   void main(){
     float h=band.y;
     float wave=sin(band.x*18.84956+h*9.0-drift.w*.60);
     vec3 world=p+vec3(drift.x,0.,drift.y);
     world.xz+=drift.z*vec2(wave*.7,sin(h*7.0+drift.w*.44)*.85)*smoothstep(0.,.27,h);
     gl_Position=vp*vec4(world,1.);
     depth=gl_Position.w;
     incidence=dot(normalize(p.xz),normalize(eyeXZ-world.xz+vec2(.0001)));
     v=band;
   }`;
 const fs=`
   #ifdef GL_FRAGMENT_PRECISION_HIGH
   precision highp float;
   #else
   precision mediump float;
   #endif
   uniform vec2 intensity;
   varying vec3 v;
   varying float depth;
   varying float incidence;
   void main(){
     float t=intensity.y;
     float strand=v.x*6.283185;
     float h=v.y;
     float phi=strand+h*6.9-t*.43;
     float fold=sin(strand*9.0+sin(strand*3.0+h*8.0)*1.5+h*18.0-t*.85);
     float wisps=.53+.47*fold;
     vec3 violet=vec3(.62,.19,.96),blue=vec3(.18,.42,1.),green=vec3(.16,1.,.64);
     vec3 color=mix(violet,blue,.5+.5*sin(phi));
     color=mix(color,green,smoothstep(.08,.96,sin(phi+2.4))*.88);
     float sky=1.-smoothstep(.09,.76+.15*sin(strand*3.0),h);
     float veil=(.026+.29*wisps*wisps)*sky*smoothstep(.34,5.5,depth);
     veil*=(.70+.30*sin(strand*4.0+h*15.0-t*.7))*smoothstep(.06,.49,abs(incidence));
     float ring=(1.-abs(v.z+.47)*1.88);
     float base=ring*ring*(.29+.44*wisps)*smoothstep(.13,1.5,depth);
     float isRing=step(.001,-v.z);
     float a=mix(veil,base,isRing)*intensity.x;
     gl_FragColor=vec4(color*a,0.);
   }`;
 const shader=(type,src)=>{
   const s=gl.createShader(type);
   gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
     const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(error);
   }
   return s;
 };
 const vert=shader(gl.VERTEX_SHADER,vs);
 let frag,program;
 try{
   frag=shader(gl.FRAGMENT_SHADER,fs);program=gl.createProgram();
   gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 }catch(error){if(program)gl.deleteProgram(program);throw error;}
 finally{gl.deleteShader(vert);if(frag)gl.deleteShader(frag);}
 const uniforms=['vp','drift','intensity','eyeXZ'].map(key=>gl.getUniformLocation(program,key));
 const attributes=['p','band'].map(key=>gl.getAttribLocation(program,key));
 return {program,buffer:gl.createBuffer(),uniforms,attributes,mesh:null};
}
function drawAura(gl,opt){
 const frame=auraFrame;
 if(!frame||frame.alpha<=0||gl.isContextLost())return;
 const [x,z]=frame.center;
 // Invisible well before the 1200 m short far plane, even at the crown.
 const distance=Math.hypot(opt.eye[0]-x,opt.eye[1]-frame.ground,opt.eye[2]-z);
 const alpha=frame.alpha*(1-smooth(660,1020,distance));
 if(alpha<=0)return;
 // Clip the conservative whole-volume sphere, never a dancer or ground point.
 const m=opt.vp,y=frame.ground+auraHeight*.5,reach=50;
 for(let i=0;i<3;i++)for(const sign of [-1,1]){
   const a=m[3]+sign*m[i],b=m[7]+sign*m[i+4],c=m[11]+sign*m[i+8],d=m[15]+sign*m[i+12];
   if(a*x+b*y+c*z+d < -reach*Math.hypot(a,b,c))return;
 }
 let state=auraGPU.get(gl);
 if(state===undefined){
   try{state=auraProgram(gl);}
   catch(error){console.warn('Aura da roda indisponível:',error);state=null;}
   auraGPU.set(gl,state);
   gl.canvas.addEventListener('webglcontextrestored',()=>auraGPU.delete(gl),{once:true});
 }
 if(!state)return;
 // The late world pass hands off to the editor or the next camera. The next
 // pass binds its own program, buffer and attributes. Restore depth writes.
 gl.useProgram(state.program);gl.bindBuffer(gl.ARRAY_BUFFER,state.buffer);
 if(state.mesh!==frame.mesh){
   gl.bufferData(gl.ARRAY_BUFFER,frame.mesh,gl.STATIC_DRAW);state.mesh=frame.mesh;
 }
 const [matrix,drift,intensity,eyeXZ]=state.uniforms;
 gl.uniformMatrix4fv(matrix,false,m);
 gl.uniform4f(drift,x+frame.dx,z+frame.dz,frame.still?0:1,frame.time);
 gl.uniform2f(intensity,alpha,frame.time);
 gl.uniform2f(eyeXZ,opt.eye[0],opt.eye[2]);
 state.attributes.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,i*12);});
 gl.depthMask(false);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 gl.drawArrays(gl.TRIANGLES,0,state.mesh.length/6);
 gl.disable(gl.BLEND);gl.depthMask(true);
 state.attributes.forEach(a=>gl.disableVertexAttribArray(a));
}
function beachKit(b,ground,region){
 const x=0,z=0,floor=(u,v)=>ground(...beachAt(region,u,v)),y=floor(x,z);
 const map=([u,h,v])=>{const [px,pz]=beachAt(region,u,v);return [px,h,pz];};
 const face=(p,q,r,s,...c)=>b.face(map(p),map(q),map(r),map(s),...c);
 const rod=(p,q,...c)=>b.rod(map(p),map(q),...c);
 const box=(u,h,v,w,H,d,...c)=>{
   const p=[u-w/2,h,v+d/2],q=[u+w/2,h,v+d/2],r=[u+w/2,h,v-d/2],s=[u-w/2,h,v-d/2];
   const top=([a,Y,z])=>[a,Y+H,z];
   for(const [a,b] of [[p,q],[q,r],[r,s],[s,p]])face(a,b,top(b),top(a),...c);
   face(top(p),top(q),top(r),top(s),...c);
 };
 const wood='855c45',trim='40878a',canvas='deb871',iron='3e4e51';
 // A compact municipal dance stand: planted feet, a low timber floor and a four-corner pitched canopy.
 for(const a of [-1,1])for(const c of [-1,1]){const X=x+2.55*a,Z=z+1.66*c,Y=floor(X,Z);
 rod([X,Y-.04,Z],[X,y+2.88,Z],.078,wood,15,8);box(X,Y,Z,.29,.10,.29,'85847a',15);}
 for(let i=0;i<13;i++)box(x-2.47+.412*i,y+.14,z,.401,.105,3.43,i%3===0?'9e7856':wood,15);
 const roof=(a,c)=>[x+a*2.8,y+2.83,z+c*1.92];
 const A=roof(-1,-1),B=roof(1,-1),C=roof(1,1),D=roof(-1,1),K=[x,y+3.55,z];
 for(const [p,q,col] of [[A,B,canvas],[B,C,trim],[C,D,canvas],[D,A,trim]]){face(p,q,K,K,col,15);face(q,p,K,K,col,15);rod(p,q,.046,iron,15,8);}
 for(const d of [-1,1]){const X=x+2.06*d,Z=z+.68;box(X,y+.25,Z,.58,1.04,.47,'333e40',15);for(const h of [.51,.96])rod([X,y+h,Z+.239],[X,y+h,Z+.255],h<.6?.19:.11,'202729',15,16);}
 box(x,y+.25,z-.75,1.79,.78,.62,trim,15);box(x,y+1.03,z-.75,1.95,.08,.74,canvas,15);
}
root.PVT_RAVE_MITOS=Object.freeze({ids,scripts,read,view,next,atlas,mayorAtlas:{"name":"mitos-prefeito","texture":"/__rave-town/prefeito.png","maxTextureSize":2048,"width":1280,"height":1280,"aspect":0.5767790262172284,"worldHeight":1.74,"poses":2,"directions":["front","profile-right","back","profile-left"],"rects":[[0.0046875,0.07109375,0.240625,0.4171875],[0.0046875,0.57109375,0.240625,0.4171875],[0.2546875,0.07109375,0.240625,0.4171875],[0.2546875,0.57109375,0.240625,0.4171875],[0.5046875,0.07109375,0.240625,0.4171875],[0.5046875,0.57109375,0.240625,0.4171875],[0.7546875,0.07109375,0.240625,0.4171875],[0.7546875,0.57109375,0.240625,0.4171875]]},positions,appearance,danceSafe,pickDance,compactDanceSafe,pickCompactDance,auraMesh,setAura,drawAura,smooth,fadeMs,ft,ct,beachAt,beachCrowd,beachKit});
})(globalThis);