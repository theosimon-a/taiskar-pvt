/* SCAR runtime: true PVT Show Rig/VJ, scoped to the independently served rave map. */
(function nativeShow(root){
 'use strict';
 const MAP=root.PVT_RAVE_STANDARD_WORLDS?.active?.mapId??'map-rave-primeira-noite', STAGE='stage1';
 const W=root.PVT_RAVE_WORKSHOP,solo=MAP==='map-rave-primeira-noite';
 let controller=null,last=Object.freeze({state:'off',fixtures:0,lasers:0,panel:false,error:''});
 const safeFloor=(floor,x,z)=>{const y=floor(x,z);if(!Number.isFinite(y))throw Error('Piso do rig indisponível.');return y;};

 const laserMountNames=Object.freeze({air:'Treliça alta',side:'Pórtico lateral',deck:'Borda do palco'});
 const laserPresetNames=Object.freeze({auto:'Automático',floor:'Pista',manual:'Manual'});
 const laserHeads=Object.freeze(['l','r']);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 const isBase=id=>laserHeads.includes(id);
 const side=id=>id==='l'||id.endsWith('-l')?-1:id==='r'||id.endsWith('-r')?1:0;
 const peer=id=>id==='l'?'r':id==='r'?'l':id.endsWith('-l')?id.slice(0,-1)+'r':id.endsWith('-r')?id.slice(0,-1)+'l':null;
 const defaults=id=>({mount:isBase(id)?'air':'fixed',preset:'auto',yaw:0,pitch:12});
 function laserSettings(raw){
  if(!raw||typeof raw!=='object')raw={};
  const out={};
  for(const id of [...laserHeads,...W.laserPoints.filter(p=>own(raw,p.id)).map(p=>p.id)]){
   const f=raw[id]||{};
   const mount=isBase(id)?own(laserMountNames,f.mount)?f.mount:'air':'fixed';
   const preset=own(laserPresetNames,f.preset)?f.preset:'auto';
   const clean=(n,lo,hi,d)=>Number.isFinite(n)?limit(Math.round(n),lo,hi):d;
   out[id]={mount,preset,yaw:clean(f.yaw,-180,180,0),pitch:clean(f.pitch,-45,85,12)};
  }
  return out;
 }
 function laserAngles(row,k,id){
  if(row.preset==='manual')return [row.yaw,row.pitch];
  if(solo&&(row.preset==='floor'||(row.preset==='auto'&&k===-1&&(!id||isBase(id))))){
   const low=row.mount==='deck'||id?.startsWith('lip-');
   return [-k*(id?.startsWith('wing-')?30:id?.startsWith('crown-')?11:id?.startsWith('lip-')?16:18),low?-10:row.mount==='side'?-18:-24];
  }
  if(id&&!isBase(id)){
   // Travessa central: abrir a pista sob a lona. Manual e Pista já foram resolvidos acima.
   if(id==='bridge')return [0,solo?-29:row.preset==='floor'?-22:16];
   if(id.startsWith('wing-'))return [-k*(row.preset==='floor'?30:42),row.preset==='floor'?-15:8];
   if(id.startsWith('lip-'))return [-k*(row.preset==='floor'?16:21),row.preset==='floor'?3:22];
   return [-k*(row.preset==='floor'?11:24),row.preset==='floor'?-10:21];
  }
  if(row.preset==='floor')return [-k*18,row.mount==='air'?-12:row.mount==='side'?-4:10];
  // Keep the original aerial sky fan when an existing pair has not been edited.
  return row.mount==='air'?[180+k*11,68]:[k*(row.mount==='side'?22:14),row.mount==='side'?29:32];
 }
 const visibleLaserPoints=(space,owned=[])=>W.laserPoints.filter(p=>p.tier<=space.tier&&owned.includes(p.id));
 function laserPointFixture(space,floor,id,raw){
  const point=W.laserPoint(id);
  if(!point||point.tier>space.tier)return null;
  const rig=W.rigging(space),k=side(id),row=laserSettings(raw)[id]||defaults(id);
  let x=-59,y=rig.y-.18,z=rig.z+.21,supportY=rig.y+.022,key='air';
  // No Duplo Pórtico a travessa cruza o eixo da lente. Desça o aparelho no suporte original.
  if(solo&&id==='bridge'&&space.tier===1)y-=.10;
  if(id.startsWith('wing-')){
   x+=k*rig.half; y=rig.y-.83; z=rig.z+.32; supportY=y-.12; key='side';
  }else if(id.startsWith('lip-')){
   x+=k*rig.half*.56; z=space.front-.38;
   supportY=Math.max(2.3+space.deckY,safeFloor(floor,x,z));y=supportY+.42;key='deck';
  }else if(id.startsWith('crown-')){
   x+=k*rig.half*.37;y=rig.y-.34;z=rig.z-.078;
  }
  const [yaw,pitch]=laserAngles(row,k,id);
  return {id,k,x,y,z,yaw,pitch,supportY,key,preset:row.preset,mount:key==='deck'?'ground':'air',
   label:'Laser · '+point.label,color:point.color,rigId:point.rigId};
 }
 function laserFixtures(space,floor,raw,owned){
  const setup=laserSettings(raw),rig=W.rigging(space);
  const base=rig.laser.map(f=>{
   const k=f.k,id=k<0?'l':'r',row=setup[id];
   let {x,y,z}=f,supportY=rig.y+.021;
   if(row.mount==='side'){
    x=-59+k*rig.half;
    z=rig.z+.18;
    y=Math.max(2.3+space.deckY+1.11,rig.y-1.55);
    supportY=y-.25;
   }else if(row.mount==='deck'){
    // Outside the central ramp, but inside the existing deck footprint.
    x=-59+k*Math.min(space.width*.79,rig.half*.91);
    z=space.front-.46;
    supportY=Math.max(2.3+space.deckY,safeFloor(floor,x,z));
    y=supportY+.64;
   }
   const [yaw,pitch]=laserAngles(row,k);
   return {id,k,x,y,z,yaw,pitch,supportY,key:row.mount,preset:row.preset,mount:row.mount==='deck'?'ground':'air',
    label:k<0?'Laser esquerdo':'Laser direito',color:k<0?'#55d4c8':'#c68ce9',rigId:k<0?'rig-9104':'rig-9105'};
  });
  return base.concat(visibleLaserPoints(space,owned).map(p=>laserPointFixture(space,floor,p.id,setup)));
 }
 const laserSignature=raw=>JSON.stringify(laserSettings(raw));
 function laserEdit(raw,command){
  if(typeof command!=='string')throw Error('Ajuste de laser inválido.');
  const [id,op,value,extra]=command.split(':'),out=laserSettings(raw);
  if(extra!==undefined||(!isBase(id)&&!W.laserPoint(id)))throw Error('Emissor inválido.');
  const f=out[id]||(out[id]=defaults(id)),k=side(id);
  if(op==='mount'&&isBase(id)&&own(laserMountNames,value))f.mount=value;
  else if(op==='preset'&&(value==='auto'||value==='floor'))f.preset=value;
  else if((op==='yaw'||op==='pitch')&&(value==='5'||value==='-5')){
   const [yaw,pitch]=laserAngles(f,k,id);
   const angle=((yaw+180)%360+360)%360-180;
   f.yaw=limit(angle+(op==='yaw'?Number(value):0),-180,180);
   f.pitch=limit(pitch+(op==='pitch'?Number(value):0),-45,85);
   f.preset='manual';
  }else if(op==='mirror'&&value===undefined&&peer(id)){
   out[peer(id)]={...f,yaw:f.yaw===0?0:-f.yaw};
  }else throw Error('Ajuste de laser inválido.');
  return out;
 }
 function atFrame(row,a){
  if(!a)return row;
  const yaw=((row.yaw+90*a.r+540)%360)-180;
  return {...a.point(row),yaw,...(Number.isFinite(row.y)?{y:row.y+a.lift,supportY:row.supportY+a.lift}:{})};
 }
 function worldFixtures(space,floor,raw,owned,frame){
  return laserFixtures(space,frame?frame.ground(floor):floor,raw,owned).map(row=>atFrame(row,frame));
 }
 function mounts(owned,stage,h,floor,space,laserSetup,frame){
  if(!owned.lights&&!owned.laser)return [];
  if(frame)floor=frame.ground(floor);
  if(!Number.isFinite(h)||h<3||h>11)throw Error('Altura da treliça inválida.');
  space=space||W.stages[stage?'stage':'deck'];
  const layout=W.rigging(space),w=[], color=side=>side<0?'#55d4c8':'#c68ce9';
  if(owned.lights)for(const {k,j,x,y,z} of layout.wash){
   w.push({id:'rig-'+(9100+w.length),kind:'light',mount:'air',enabled:false,name:'Wash da cabine '+(w.length+1),
    color:color(k),x,z,height:y-safeFloor(floor,x,z),yaw:-k*13+j*7,pitch:-27,amount:56,
    range:11+space.tier*2.1,spread:26,speed:50,pattern:'fan',lightMode:'inherit'});
  }
  if(owned.laser)for(const f of laserFixtures(space,floor,laserSetup,owned.laserPoints)){
   const {id,x,y,z,key,mount,yaw,pitch}=f;
   w.push({id:f.rigId,kind:'laser',mount,enabled:false,name:f.label+' · '+laserMountNames[key],
    color:f.color,x,z,height:y-safeFloor(floor,x,z),yaw,pitch,
    amount:isBase(id)?38:32,range:14+space.tier*1.6,spread:isBase(id)||solo&&id==='bridge'?12:9,density:0,speed:35,pattern:'fan',lightMode:'steady'});
  }
  return frame?w.map(row=>atFrame(row,frame)):w;
 }

 // The laser inhabits the currently owned rave deed. Sky continuation is
 // render-only; visitors and impact lights stop at the actual fence.
 function plotLot(lot){
  if(!lot||![lot.left,lot.right,lot.back,lot.front].every(Number.isFinite)||lot.left>=lot.right||lot.back>=lot.front)return null;
  const {left,right,back,front}=lot;
  return {left,right,back,front,fade:Math.min(7,Math.min(right-left,front-back)*.18)};
 }
 function lotMargin(lot,x,z){
  return Math.min(x-lot.left,lot.right-x,z-lot.back,lot.front-z);
 }
 const inLot=(lot,x,z)=>lotMargin(lot,x,z)>=0;
 function fadeGain(q){const a=Math.max(0,Math.min(1,q));return 1-a*a*(3-2*a);}
 function nearestGround(start,d,stop,floor){
  if(stop<=0)return null;
  const world=root.PVT_WORLD_CORE,range=world?.heightRange,
   above=t=>start[1]+d[1]*t-floor(start[0]+d[0]*t,start[2]+d[2]*t);
  if(Number.isFinite(range?.[1])&&Math.min(start[1],start[1]+d[1]*stop)>range[1]+.005)return null;
  let a=0,pa=above(0);
  if(pa<=0)return 0;
  const edge=world?.visualHalf,n=world?.N;
  if(Number.isFinite(edge)&&edge>0&&Number.isInteger(n)&&n>1){
   // x, z and x+z grid lines are the breaks of the native triangular field.
   // The signed height gap is linear between consecutive crossings.
   const cell=2*edge/(n-1),x=(start[0]+edge)/cell,z=(start[2]+edge)/cell;
   const cursor=(q,v)=>{
    if(Math.abs(v)<1e-10)return {at:Infinity,period:Infinity};
    const k=v>0?Math.floor(q+1e-9)+1:Math.ceil(q-1e-9)-1;
    return {at:(k-q)/v,period:Math.abs(1/v)};
   };
   const cx=cursor(x,d[0]/cell),cz=cursor(z,d[2]/cell),cd=cursor(x+z,(d[0]+d[2])/cell);
   while(a<stop){
    const b=Math.min(stop,cx.at,cz.at,cd.at),pb=above(b);
    if(pb<=0)return a+(b-a)*pa/(pa-pb);
    if(b===stop)break;
    if(cx.at<=b+1e-9)cx.at+=cx.period;
    if(cz.at<=b+1e-9)cz.at+=cz.period;
    if(cd.at<=b+1e-9)cd.at+=cd.period;
    a=b;pa=pb;
   }
   return null;
  }
  // Other terrain providers: retain sub-metre accuracy; vertical takes one step.
  const steps=Math.max(1,Math.ceil(Math.hypot(d[0],d[2])*stop/.22));
  for(let i=1;i<=steps;i++){
   const b=i*stop/steps;
   if(above(b)<=0){
    let lo=a,hi=b;
    for(let j=0;j<10;j++){const mid=(lo+hi)*.5;if(above(mid)>0)lo=mid;else hi=mid;}
    return hi;
   }
   a=b;
  }
  return null;
 }
 function traceVenueLaser(f,start,d,at,lot,floor){
  if(!inLot(lot,start[0],start[2]))return {hit:false,end:start,point:start,lot,fade:[1,1]};
  let leave=Infinity;
  if(d[0])leave=(d[0]>0?lot.right-start[0]:lot.left-start[0])/d[0];
  if(d[2])leave=Math.min(leave,(d[2]>0?lot.front-start[2]:lot.back-start[2])/d[2]);
  // The fixture and the ray must point up. A ray from a wide spread
  // that still points below the horizon keeps the perimeter fade.
  const sky=f.pitch>0&&d[1]>1e-5;
  const farView=root.PVT_MAPS?.large?.()?3000:1200;
  const skyReach=farView*3;
  const span=Math.min(leave,skyReach);
  if(span<.001)return {hit:false,end:start,point:start,lot,fade:sky?[0,0]:[1,1],
   ...(sky?{visualEnd:at(skyReach)}:{})};
  const terrain=nearestGround(start,d,span,floor);
  let stop=terrain??span,hit=terrain!=null&&terrain<span-1e-6,soil=hit,normal=null;
  const exact=root.PVT_RAVE_LASER_SURFACE;
  let solid=exact?.first(start,d,stop,f.id)||null;
  if(solid){stop=solid.distance;hit=true;soil=false;normal=solid.normal;}
  // Legacy hosted renderer only. Never double-test camera colliders over
  // the authoritative drawn mesh (it would close open truss apertures).
  const far=at(stop),tested=stop;
  if(!exact?.active())for(const o of objects){
   if(root.PVT_RAVE_TENDAS?.clearBelow?.(o,far,start))continue;
   const surface=root.PVT_WALKABLE?.cameraSurface?.(o,far,start),t=surface?.fraction;
   if(Number.isFinite(t)&&t>=0&&t<1&&t*tested<stop-1e-6){
    stop=t*tested;hit=true;soil=false;normal=surface.normal;
   }
  }
  const body=root.PVT_RAVE_LASER_NPC?.first(start,d,stop,lot);
  if(body){stop=body.distance;soil=false;normal=null;solid=null;hit=true;}
  const width=Math.min(lot.fade,leave),begin=leave-width;
  const fade=!sky&&width>0&&Number.isFinite(leave)?[-begin/width,(stop-begin)/width]:[0,0];
  // A decal is offset from its surface, never a second ray search or a fake
  // glow at the far edge. The strip's UV interpolates the actual attenuation.
  if(body){
   const end=at(stop);
   return {hit:true,end,point:end,soil:false,body,lot,fade,spotRadius:0,spotGain:fadeGain(fade[1]),plane:null};
  }
  const end=at(stop),point=soil?[end[0],end[1]+.13,end[2]]:solid?end:at(Math.max(0,stop-.12));
  let spotRadius=0,spotGain=0;
  if(hit){
   // The spatial texture rounds metres to bytes. Snap radius down so even the
   // quantized light sphere remains on the owned side of the venue.
   const safe=lotMargin(lot,point[0],point[2])-.014;
   spotRadius=Math.max(0,Math.floor(Math.min(solid ? .58 : .86,safe)*255/64)*64/255);
   spotGain=fadeGain(fade[1]);
  }
  return {hit,end,point,soil,lot,fade,spotRadius,spotGain,
   ...(sky&&!hit?{visualEnd:at(skyReach)}:{}),...(solid?{surface:solid.receiver}:{}),plane:normal?{normal,point:end}:null};
 }
 function beamSubject(beam,x,y,z){
  const contact=beam.contact;
  if(contact?.body||contact?.surface)return null;
  if(!contact?.lot||!contact.fade||contact.fade[1]<=0)return beam;
  const a=beam.start,b=beam.end,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],sq=dx*dx+dy*dy+dz*dz;
  if(sq<1e-8)return null;
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/sq));
  const fade=fadeGain(contact.fade[0]+(contact.fade[1]-contact.fade[0])*t);
  return fade>=1?beam:fade>0?{...beam,power:(beam.power??1)*fade}:null;
 }

 // The rig already supplies the rotated world vector and VJ envelope.
 let version,objects=[];
 function trace(stage,f,start,delta){
  if(!solo||stage!==STAGE||!controller?.owns()||!/^rig-91(?:0[0-5]|1[0-6])$/.test(f.id))return null;
  const mapping=root.PVT_MAPPING,v=mapping?.version?.();
  if(v===undefined||v!==version){
   version=v;
   objects=(mapping?.list?.()||[]).filter(o=>!o.hidden&&!o.motion&&o.key&&!o.key.startsWith('pvt_world_'));
  }
  const length=Math.hypot(...delta),d=delta.map(x=>x/length),at=t=>start.map((x,k)=>x+d[k]*t);
  const bound=root.PVT_MAPS?.half?.()||128;
  if(!(length>1e-8))return {hit:false,end:start,point:start};
  const lot=controller.plot();
  if(f.kind==='laser'&&lot)return traceVenueLaser(f,start,d,at,lot,controller.ground);
  let stop=Math.min(length,f.range),hit=false,normal=null;
  for(const k of [0,2])if(d[k])stop=Math.min(stop,Math.max(0,(Math.sign(d[k])*bound-start[k])/d[k]));
  const span=stop,far=at(span);
  for(const o of objects){
   if(root.PVT_RAVE_TENDAS?.clearBelow?.(o,far,start))continue;
   const surface=root.PVT_WALKABLE?.cameraSurface?.(o,far,start),t=surface?.fraction;
   if(t>=0&&t<1&&Number.isFinite(t)){
    const distance=t*span;
    if(distance<stop){stop=distance;hit=true;normal=surface.normal;}
   }
  }
  const floor=controller.ground;
  const below=t=>start[1]+d[1]*t<=floor(start[0]+d[0]*t,start[2]+d[2]*t);
  const steps=Math.ceil(stop/.22);
  for(let i=1;i<=steps;i++){
   let hi=i*stop/steps;
   if(!below(hi))continue;
   let lo=(i-1)*stop/steps;
   for(let j=0;j<10;j++){const m=(hi+lo)/2;if(below(m))hi=m;else lo=m;}
   return {hit:true,end:at(lo),point:at(lo).map((x,k)=>k===1?x+.13:x),soil:true};
  }
  const end=at(stop);
  return {hit,end,point:at(Math.max(0,stop-.12)),plane:normal?{normal,point:end}:null};
 }
 function wash(stage,f,delta,p,color,out){
  if(!solo||!controller?.owns()||stage!==STAGE||!/^rig-910[0-3]$/.test(f.id))return false;
  p*=controller.washGain();
  if(p<=0)return true;
  const a=[f.x,controller.ground(f.x,f.z)+f.height,f.z],b=trace(stage,f,a,delta);
  if(!b)return false;
  for(const t of [0,.5,1]){
   const last=t===1;
   if(last&&!b.hit)continue;
   const position=last?b.point.slice():a.map((v,i)=>v+(b.end[i]-v)*t);
   if(last&&b.soil)position[1]+=.4;
   out.push({fixtureId:f.id,origin:t===0,position,color,clip:b.plane,power:p*(last?2.15:3),radius:last?Math.min(3.6,f.range*.25):Math.max(2,f.range*(.08+f.spread/500)*(.4+t)),wash:last});
  }
  return true;
 }
 const clamp=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
 function install({isActive,readState,floor}={}){
  if(controller?.owns())return controller;
  if(typeof isActive!=='function'||typeof readState!=='function'||typeof floor!=='function'||
     !isActive()||root.PVT_MAPS?.current?.()?.id!==MAP)return null;
  const rig=root.PVT_SHOW_RIG,vj=root.TAISKAR_PVT_VJ,lights=root.TAISKAR_PVT_LIGHTS;
  if(!rig?.setOverlay||!rig?.replace||!rig?.authoredList||!vj?.setOverlay||!vj?.exportConfig||!lights?.snapshot)return null;
  const token=Symbol('SCAR rave show circuit');
  const original=rig.authoredList(STAGE);
  const initialVj=vj.exportConfig(STAGE);
  const {rig:ignored,...base}=initialVj;
  let washGain=1,current=JSON.stringify(original),modeSig='',ownedSig='',live=true,handles=false,reportError='',laserPrograms=null,lotInput=null,opticalLot=null;
  function owns(){return live&&controller===api;}
  let fogRows=null,fogControls=null;
  const F=root.PVT_RAVE_FOG_MACHINE,fogClock=F.controller(),fogGains=[0,0];
  const output={outputs:fogGains,spread:.48,speed:.42};
  let fogSetup,fogLive=false,fogBeat=false;
  function syncFog(s,live,controls,sample){
   const fog=root.PVT_RAVE_FOG;
   if(!fog)return;
   const rows=live?F.outlets(s,floor):null,clock=sample?.clock;
   fogLive=!!rows?.length;
   fogBeat=fogLive&&clock?.status==='locked'&&Number.isFinite(clock.beatIndex);
   fogSetup=s?.fogSetup;
   if(!fogLive){
    fogClock.clear();
    if(fogRows){fog.clear();fogRows=null;fogControls=null;}
    return;
   }
   if(!fogSetup){
    fogClock.clear();
    if(rows===fogRows&&controls===fogControls)return;
    fogRows=rows;fogControls=controls;
    if(controls)fog.setStage(rows,floor,controls);else fog.clear();
    return;
   }
   fogRows=rows;fogControls=null;
   fogClock.sample(true,fogSetup,clock,performance.now(),fogGains);
   output.spread=fogSetup.spread/100;output.speed=fogSetup.speed/100;
   fog.setStage(rows,floor,output);
  }
  function unmount(){
   syncFog(null,false,null);
   laserPrograms=null;
   if(handles)lights.beginBeams();
   if(handles){rig.clearOverlay(token);vj.clearOverlay(token);handles=false;}
   if(ownedSig&&JSON.stringify(rig.authoredList(STAGE))===current){
    rig.replace(STAGE,original);current=JSON.stringify(original);ownedSig='';
   }
   modeSig='';
  }
  function snapshot(s){
   const a=last;
   const deck=s?.deck, q=s?.playing?deck?.analysisAt?.():null;
   const valid=(a.fixtures>0||a.panel)&&q?.clock?.analysis==='full-precomputed'&&q?.features?.ready===true;
   return {...a,sourceTime:valid?q.clock.sourceTime:null,
    kick:valid?.74*clamp(q.clock.kick?.envelope)+.26*clamp(q.features.bass):0,
    air:valid?.65*clamp(q.features.mids)+.35*clamp(q.features.highs):0};
  }
  function sync(){
   if(!owns())return false;
   if(!isActive()||root.PVT_MAPS?.current?.()?.id!==MAP){dispose();return false;}
   const s=readState()||{}, power=s.power||{}, owned=s.owned||{}, online=s.online||{};
   if(s.lot!==lotInput){lotInput=s.lot;opticalLot=plotLot(s.lot);}
   if(!owned.lights&&!owned.laser){unmount();last={state:'unowned',fixtures:0,lasers:0,panel:false,error:''};reportError='';return true;}
   const space=s.space||W.stages[s.stage?'stage':'deck'];
   const active=owned.laser?visibleLaserPoints(space,owned.laserPoints):[];
   const count=owned.laser?2+active.length:0;
   const specSig=[s.frame?.x,s.frame?.z,s.frame?.r,+!!owned.lights,+!!owned.laser,s.stage,s.height,space.tier,owned.laser?laserSignature(s.laserSetup):'',...active.map(p=>p.id)].join('|');
   try{
    if(original.length||JSON.stringify(rig.authoredList(STAGE))!==current)throw Error('A pista já tem um rig externo. Não sobrescrevi as peças.');
    const allowed=!!s.playing&&Number.isFinite(power.fuelMl)&&power.fuelMl>0&&!power.tripped&&!power.outcome&&
     power.demandWatts<=power.generatorWatts;
    const ws=allowed&&owned.lights&&!!online.lights, ls=allowed&&owned.laser&&!!online.laser, panel=allowed&&!!online.vj;
    const stats=lights.snapshot(), required=(ws?12:0)+(ls?count*6:0)+(stats.uvFixtures||0)+8;
    if(allowed&&stats.shaderLights<required)throw Error('O orçamento de luz desta sessão não comporta o rig.');
    // Saved look or live draft. Ownership, power and the authored rig stay unchanged.
    const editor=root.PVT_RAVE_PANELS?.vj;
    const vjCue=editor?.cue?.(editor.read(MAP,STAGE,owned,s.vjLook));
    const delta=vjCue?.lighting??null;
    // Uma leitura Full por sincronização para as quatro cabeças. Não reconstruir o rig por batida.
    const musical=solo&&ws&&!['steady','strobe'].includes(delta?.mode);
    const sample=musical||panel&&online.fogMachine&&s.fogSetup?s.deck?.analysisAt?.():null;
    washGain=1;
    if(musical&&sample?.clock?.analysis==='full-precomputed'&&sample.features?.ready===true){
     const energy=.74*clamp(sample.clock.kick?.envelope)+.26*clamp(sample.features.bass);
     washGain=.28+.72*energy;
    }
    const preview=ls?s.aimPreview:null;
    const signature=[specSig,ws,ls,panel,vjCue?.signature??'',preview?laserSignature(preview):''].join('|');
    if(signature!==modeSig){
     lights.beginBeams();
     const nativeRows=mounts(owned,s.stage,s.height,floor,s.space,s.laserSetup,s.frame);
     if(specSig!==ownedSig){rig.check(STAGE,nativeRows);rig.replace(STAGE,nativeRows);current=JSON.stringify(rig.authoredList(STAGE));ownedSig=specSig;}
     const aim=preview?mounts(owned,s.stage,s.height,floor,s.space,preview,s.frame):null;
     const effective=nativeRows.map((f,i)=>({...((aim&&f.kind==='laser')?aim[i]:f),mount:f.mount,enabled:f.kind==='laser'?ls:ws}));
     // Unpowered authored fixtures remain physically installed, but no overlay survives a cut, pause or cold boot.
     if(ws||ls||panel){
      // Clear on *any* failure, including the second overlay call; never leave half a rig live.
      handles=true;
      const config={...base,lightProgram:{mode:'wave',sync:'clock',rate:solo?.5:.25,hz:3,duty:40},
       extras:{...base.extras,lights:ws,lasers:ls,fog:false,vomit:false},
       mode:'random',pulse:panel?50:0,morph:panel?46:0,color:panel?82:0,
       lightAmount:ws?61:0,laserAmount:ls?57:0,fogAmount:0};
      const look=delta?editor.mix(delta,effective,config):{rows:effective,config};
      rig.setOverlay(token,STAGE,look.rows);
      vj.setOverlay(token,STAGE,look.config);
      laserPrograms=look.laserPrograms??null;
     }else if(handles){
      laserPrograms=null;
      rig.clearOverlay(token);vj.clearOverlay(token);handles=false;
     }
     modeSig=signature;
    }
    syncFog(s,panel&&online.lights&&online.fogMachine,vjCue?.fog??null,sample);
    last={state:allowed?(ws||ls||panel?'full':'aux-off'):'standby',fixtures:ws?4:0,lasers:ls?count:0,panel,error:''};
    reportError='';
    return true;
   }catch(error){
    unmount();reportError=error.message||'O rig nativo não pôde ser instalado.';
    last={state:'blocked',fixtures:0,lasers:0,panel:false,error:reportError};
    return false;
   }
  }
  function ready(id){
   if(!owns()||!sync()||reportError)return false;
   if(id==='vj')return !!readState()?.owned?.vj&&!!readState()?.owned?.screen;
   if(id.startsWith('laser:')){const point=W.laserPoint(id.slice(6));return !!point&&rig.authoredList(STAGE).some(f=>f.kind==='laser'&&f.id===point.rigId);}
   const want=id==='lights'?'light':'laser';
   return rig.authoredList(STAGE).some(f=>f.kind===want&&/^rig-910[0-5]$/.test(f.id));
  }
  function dispose(){
   if(!live)return;
   live=false;
   unmount();
   if(controller===api){controller=null;last={state:'off',fixtures:0,lasers:0,panel:false,error:''};}
  }
  const api=Object.freeze({owns,ground:floor,plot:()=>opticalLot,washGain:()=>washGain,laserProgram:id=>owns()?laserPrograms?.[id]??null:null,
   sync,dispose,ready,snapshot:()=>snapshot(readState()),
   fogStatus:()=>({active:fogLive,beat:fogBeat}),
   fogFire:id=>sync()&&fogLive&&fogClock.fire(id,fogSetup,performance.now())});
  controller=api;root.addEventListener?.('pagehide',dispose,{once:true});sync();
  return api;
 }

 // Byte grid in the same world units and order as taiscar_characters.
 function packClip(data,index,light){
  // 1..4 identify the original stage lights. Keep bit 6 for the existing face clip and byte 255 for UV.
  const wash=/^rig-910[0-3]$/.test(light.fixtureId||'')&&!light.uv?Number(light.fixtureId.slice(-1))+1:0;
  if(wash)data[index*12+11]=wash;
  const p=light.clip,n=p?.normal,q=p?.point,o=light.position;
  if(!n||!q||!n.every(Number.isFinite)||!q.every(Number.isFinite))return;
  const l=Math.abs(n[0])+Math.abs(n[1])+Math.abs(n[2]);
  if(l<1e-8)return;
  let x=n[0]/l,y=n[1]/l;
  if(n[2]<0){const a=x;x=(1-Math.abs(y))*(a<0?-1:1);y=(1-Math.abs(a))*(y<0?-1:1);}
  // Gap is signed so samples on an oblique cone are safe on either side.
  const gap=(o[0]-q[0])*n[0]+(o[1]-q[1])*n[1]+(o[2]-q[2])*n[2];
  const g=Math.round((Math.max(-24,Math.min(24,gap))+24)*65535/48),i=(720+index)*4;
  data[i]=Math.round((x*.5+.5)*255);data[i+1]=Math.round((y*.5+.5)*255);
  const target=light.surface;
  if(Number.isInteger(target)&&target>0&&target<1024){
   data[i+2]=target&255;data[i+3]=target>>>8;data[index*12+11]=96;
   return;
  }
  data[i+2]=g&255;data[i+3]=g>>>8;
  data[index*12+11]=64+wash;
 }
 const clipGLSL=`
 bool raveIsSurface(float flag){return abs(flag-.376470588)<.0011;}
 vec3 raveOpticalNormal(vec2 packedNormal){
  vec2 oct=packedNormal*2.0-1.0;
  vec3 n=vec3(oct,1.0-abs(oct.x)-abs(oct.y));
  n.xy+=vec2(n.x<0.0?1.0:-1.0,n.y<0.0?1.0:-1.0)*max(-n.z,0.0);
  return normalize(n);
 }
 float raveOpticalContact(sampler2D data,float id,float receiver,vec3 delta,float radius){
  if(receiver<.5)return 0.;
  vec4 hit=texture2D(data,vec2((720.5+id)/1024.0,.5));
  float target=floor(hit.b*255.+.5)+256.*floor(hit.a*255.+.5);
  if(abs(target-receiver)>.4)return 0.;
  vec3 normal=raveOpticalNormal(hit.rg);
  float depth=dot(delta,normal);
  float plane=1.-smoothstep(.024,.068,abs(depth));
  float radial=max(0.,dot(delta,delta)-depth*depth)/(radius*radius);
  return plane*(1.-smoothstep(.61,1.,radial))*(.46*exp(-18.*radial)+.20*exp(-4.*radial));
 }
 float raveFaceMask(sampler2D fieldData, float id, float flag, vec3 point, vec3 emitter){
  if(raveIsSurface(flag))return 0.;
  if(flag<.2||flag>.3)return 1.0;
  vec4 s=texture2D(fieldData,vec2((720.5+id)/1024.0,.5));
  vec3 n=raveOpticalNormal(s.rg);
  float gap=(s.b*.00389105058+s.a*.99610894942)*48.0-24.0;
  float front=dot(point-emitter,normalize(n))+gap;
  return smoothstep(-.052,-.012,front);
 }
 `;
  const fieldGLSL=`
 ${clipGLSL}
 uniform sampler2D raveGrid,raveData;
 uniform vec3 raveSpace;
#ifdef RAVE_PROCEDURAL_PHOTON
 vec3 raveSurfaceCoat=vec3(0.);
#endif
 vec3 raveField(vec3 point){
  vec2 cell=floor((point.xz+raveSpace.x)/raveSpace.y);
  if(raveSpace.z<.5||min(cell.x,cell.y)<0.||max(cell.x,cell.y)>=32.)return vec3(0.);
  float row=(cell.y*32.+cell.x+.5)/1024.;
  float count=min(raveSpace.z,floor(texture2D(raveGrid,vec2(.5/61.,row)).r*255.+.5));
  vec3 total=vec3(0.);
  for(int i=0;i<96;i++){
   float slot=float(i);
   if(slot>=count)break;
   vec4 ids=texture2D(raveGrid,vec2((floor(slot/4.)+1.5)/61.,row));
   float c=mod(slot,4.);
   float id=floor((c<.5?ids.r:c<1.5?ids.g:c<2.5?ids.b:ids.a)*255.+.5)-1.;
   vec4 a=texture2D(raveData,vec2((id*3.+.5)/1024.,.5));
   vec4 b=texture2D(raveData,vec2((id*3.+1.5)/1024.,.5));
   vec3 origin=(vec3(a.r,a.b,b.r)*.00389105058+vec3(a.g,a.a,b.g)*.99610894942)*(2.*raveSpace.x)-raveSpace.x;
   float fall=max(0.,1.-distance(origin,point)/max(.01,b.b*64.));
   if(fall>0.){
    vec4 c=texture2D(raveData,vec2((id*3.+2.5)/1024.,.5));
    if(raveIsSurface(c.a)){
#ifdef RAVE_PROCEDURAL_PHOTON
     raveSurfaceCoat+=c.rgb*min(1.4,16.*b.a)*raveOpticalContact(raveData,id,1.,point-origin,b.b*64.);
#endif
    }else total+=c.rgb*(16.*b.a*fall*fall*raveFaceMask(raveData,id,c.a,point,origin));
   }
  }
  return total;
 }
 `;
 const fields=new WeakMap();
 function field(gl,program){
  let pair=fields.get(gl);
  if(!pair){pair={tex:[gl.createTexture(),gl.createTexture()],users:0,rev:-1};fields.set(gl,pair);}
  pair.users++;
  const [data,grid,space]=['raveData','raveGrid','raveSpace'].map(k=>gl.getUniformLocation(program,k));
  function bind(){
   const p=root.TAISKAR_PVT_LIGHTS.texturePack(),upload=pair.rev!==p.revision;
   gl.uniform3f(space,p.bound,p.cellSize,p.active&&p.count?root.PVT_GRAPHICS.profile().lights:0);
   gl.uniform1i(data,4);gl.uniform1i(grid,5);
   if(upload){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);}
   for(let i=0;i<2;i++){
    gl.activeTexture(gl.TEXTURE0+4+i);gl.bindTexture(gl.TEXTURE_2D,pair.tex[i]);
    if(!upload)continue;
    const w=i?p.gridWidth:p.dataWidth,h=i?p.gridHeight:1,bytes=i?p.grid:p.data;
    if(pair.rev<0){
     for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
     for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   }
   pair.rev=p.revision;gl.activeTexture(gl.TEXTURE0);
  }
  return {bind,dispose(){if(--pair.users===0){for(const t of pair.tex)gl.deleteTexture(t);fields.delete(gl);}}};
 }
 root.PVT_RAVE_LIGHT_CUE=Object.freeze({field,fieldGLSL,clipGLSL,packClip,install,trace,wash,inLot,beamSubject,opticalPlot:()=>controller?.plot()??null,
  laserProgram:(stage,f)=>stage===STAGE&&f.kind==='laser'&&f.lightMode==='strobe'?controller?.laserProgram(f.id)??null:null,
  mounts,laser:Object.freeze({settings:laserSettings,worldFixtures,fixtures:laserFixtures,angles:laserAngles,signature:laserSignature,edit:laserEdit,pointFixture:laserPointFixture,worldPoint:(space,floor,id,frame)=>{
   const q=laserPointFixture(space,frame?frame.ground(floor):floor,id);
   return q&&atFrame(q,frame);
  },visiblePoints:visibleLaserPoints,defaults,side,peer,isBase,mountNames:laserMountNames,presetNames:laserPresetNames}),snapshot:()=>controller?.snapshot()||{...last}});
})(globalThis);

/* SOL_MAX_FOG_QA */
