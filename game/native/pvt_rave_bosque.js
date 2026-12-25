/* Bosque: secondary stage; one venue clock and ledger, independent physical supply. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.PVT_RAVE_BOSQUE=api;
})(globalThis,root=>{
 'use strict';
 const id='stage2', TAG='bosque-palco-', unlock=Object.freeze({kind:'bosque-stage',label:'Abrir Palco do Bosque',price:2450});
 const pa=Object.freeze({kind:'bosque-pa',label:'Par de reforços',price:820});
 const grid=Object.freeze({kind:'bosque-grid',label:'Gerador 2,1 kW',price:570});
 const fuelKind='bosque-fuel', cap=12000, pack=4000, eta=11000;
 const paStation='bosque-pa', gridStation='bosque-generator';
 const deliveryLane=3.93,unloadMs=850;
 function deliveryPose(ms){
  if(!Number.isFinite(ms))return null;
  const seconds=Math.max(0,Math.min(eta,ms))/1000;
  const fraction=Math.max(0,Math.min(1,(ms-unloadMs)/(eta-unloadMs)));
  return {x:gen.x,z:gen.z+1.53+fraction*deliveryLane,travel:(1-fraction)*deliveryLane,left:seconds};
 }
 // Secondary upgrade approved after the 2.1 kW step.
 const ceilingGrid=Object.freeze({kind:'bosque-grid-large',label:'Gerador 5,5 kW',watts:5500,price:1500});
 const BASE_WATTS=740,SUB_PAIR_WATTS=1480-BASE_WATTS,BASE_GEN=1050,UP_GEN=2100;
 const crewKind='crew-shift', purchasePrefix='bosque-unit-', maxUnits=14;
 const pointy=(x,z)=>({x,z});
 const CAT=()=>root.PVT_RAVE_CATALOG||(typeof module==='object'?require('./catalogo.js'):null);
 const tycoon=()=>root.PVT_RAVE_TYCOON||(typeof module==='object'?require('./pvt_rave_tycoon.js'):null);
 const tech=()=>tycoon().crew.generator;
 const fuelRules=Object.freeze({min:500,max:3000,autoMs:50000});
 const crewBase=Object.freeze({v:1,renew:false,floor:80,auto:false,ceiling:fuelRules.max});
 const validCeiling=n=>Number.isSafeInteger(n)&&n>=fuelRules.min&&n<=fuelRules.max&&n%100===0;
 const library=()=>root.PVT_SPEAKER_CATALOG;
 const at=Object.freeze({id:'bosque',label:'Palco do Bosque',x:-33.5,z:-20.7,radius:3.3});
 const sound=Object.freeze({x:-33.5,z:-24.6}), gen=Object.freeze({x:-29.8,z:-25.1});
 const blocks=[[sound.x,sound.z,5.8,3.1,3.2],[gen.x,gen.z,1.42,1.04,1.4]];
 const isStation=n=>n===id||n==='bosque'||n===paStation||n===gridStation;
 // Both side racks rest on the real wings. Keep outside posts and the central stair clear.
 const sides=Object.freeze(['e','d']),sideLabel=Object.freeze({e:'Esquerda',d:'Direita'});
 const AREA=Object.freeze({halfX:.56,halfZ:.455,baseY:.578,topY:2.62,x:2.12,z:.92,scale:.56});
 const slots=Object.freeze(sides.flatMap((side,s)=>[0,1,2].map(level=>Object.freeze({id:side+level,side,level,
  label:sideLabel[side]+' · '+(level===0?'Base':level===1?'2ª via':'3ª via'),x:sound.x+(s?1:-1)*AREA.x,z:sound.z+AREA.z}))));
 const slotMap=new Map(slots.map(v=>[v.id,v]));
 const world=(frame,p)=>frame?frame.at(p.x,p.z):p;
 const anchors=frame=>({
  stage:{...world(frame,at),radius:3.3,label:'Palco do Bosque',id:'bosque'},
  pa:{...world(frame,pointy(sound.x,sound.z+2.7)),radius:2.65,label:'PA do Bosque',id:paStation},
  generator:{...world(frame,pointy(gen.x,gen.z+.9)),radius:1.9,label:'Gerador Secundário',id:gridStation}
 });
 const aimParts=Object.freeze({
  stage:[[sound.x,sound.z-.305,5.78,.54,2.47,0],[sound.x,sound.z-.46,2.06,.85,.70,.54],
   [sound.x,sound.z+1.08,1.86,.36,.30,0],[sound.x,sound.z+1.38,1.86,.18,.30,0],
   ...[-1,1].flatMap(l=>[[sound.x+l*1.91,sound.z+1.23,1.95,.54,.60,0],
    ...[-1.35,.16].map(d=>[sound.x+l*2.75,sound.z+d,.19,2.46,.19,.54])])],
  generator:[[gen.x,gen.z,1.4,.92,1,0]]
 });
 const approach=[{x:-52.84,z:12.65},{x:-43.5,z:12.65},{x:-38.8,z:8.85},{x:-35.55,z:7.65},{x:-35.55,z:-15.1},{x:-37.55,z:-15.1}];
 const spot=i=>({x:at.x+(i%6-2.5)*.96,z:-19.5+Math.floor(i/6)*1.83});
 const ingress=-37.55,egress=-29.32;
 const departing=[{x:egress,z:9.5},{x:egress,z:14.6},{x:-57.5,z:14.6},{x:-61.25,z:13.3},{x:-65.42,z:13.3}];
 function arrivingSeat(i){
  const s=spot(i);
  return [{x:ingress,z:s.z-.81},{x:s.x,z:s.z-.81},s];
 }
 function leavingSeat(i){
  const s=spot(i);
  return [{x:s.x,z:s.z+.81},{x:egress,z:s.z+.81},...departing];
 }
 const valid=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const purchases=[unlock,pa,grid];
 const owned=(book,item)=>item.price>0&&book.paid(item.kind,item.price)===true;
 const initial=()=>({v:1,units:6400000,breaker:false,pending:null});
 const circuits=Object.freeze({grave:'Graves',medio:'Médios',agudo:'Agudos',tops:'Caixas de frente'});
 const voice=Object.freeze({sub:0,mid:1,top:1,array:1,high:2});
 const circuit=role=>role==='sub'?'grave':role==='mid'?'medio':role==='high'?'agudo':'tops';
 const choices=()=>CAT().items.filter(x=>Object.prototype.hasOwnProperty.call(voice,x.role));
 const design=()=>({v:1,placed:{},off:{}});
 const fixtureId=(type,side)=>'incluido-'+type+'-'+side;
 const extraKind=kind=>typeof kind==='string'&&kind.startsWith(purchasePrefix)&&choices().some(x=>x.sku===kind.slice(purchasePrefix.length));
 const tiny=1e-6,rad=Math.PI/180, pieceId=/^bpa:[a-z0-9-]+:[a-z0-9]{8,28}$/;
 const owns=(book,boost)=>{
  const cat=CAT(),all=sides.flatMap(side=>[[fixtureId('top',side),'prisma',cat.bySku.get('prisma').watts,.56],
   ...(boost?[[fixtureId('sub',side),'pulso18',SUB_PAIR_WATTS/2,.48]]:[])])
   .map(([id,sku,watts,scale])=>({...cat.bySku.get(sku),id,watts,scale,bundled:true}));
  const rows=book.receipts();
  const refunded=new Set(rows.filter(x=>x.type==='refund'&&extraKind(x.kind)).map(x=>x.kind+'/'+x.id));
  const opts=choices(),byKind=new Map(opts.map(x=>[purchasePrefix+x.sku,x])),seen=new Set(all.map(x=>x.id));
  for(const row of rows){
   const item=byKind.get(row.kind);
   if(row.type!=='charge'||!item||refunded.has(row.kind+'/'+row.id))continue;
   if(row.amount!==-item.price||!pieceId.test(row.id)||!row.id.startsWith('bpa:'+item.sku+':')||seen.has(row.id))
    throw Error('Recibo do PA do Bosque inválido.');
   all.push({...item,id:row.id,scale:AREA.scale,bundled:false});seen.add(row.id);
  }
  if(all.filter(p=>!p.bundled).length>maxUnits)throw Error('Depósito do Bosque excedeu o limite.');
  return all;
 };
 function factoryArray(boost){
  const a=design();
  for(const side of sides){
   if(boost)a.placed[side+'0']={piece:fixtureId('sub',side),x:0,z:0,yaw:0,on:true};
   a.placed[side+(boost?1:0)]={piece:fixtureId('top',side),x:0,z:0,yaw:0,on:true};
  }
  return a;
 }
 function dimensions(u,lib=library()){
  const b=lib?.get(u.key)?.bounds,scale=u.scale||AREA.scale;
  if(!Array.isArray(b)||b.length!==2||!b[0]?.every(Number.isFinite)||!b[1]?.every(Number.isFinite))return null;
  const [w,h,d]=b[0].map((v,i)=>(b[1][i]-v)*scale);
  if(!(w>.015&&h>.015&&d>.015))return null;
  return {w,h,d,scale,bounds:b,cx:(b[0][0]+b[1][0])*.5*scale,cy:b[0][1]*scale,cz:(b[0][2]+b[1][2])*.5*scale};
 }
 function spins(x,z,h){return {x:x*Math.cos(h)+z*Math.sin(h),z:z*Math.cos(h)-x*Math.sin(h)};}
 const points=p=>[-1,1].flatMap(a=>[-1,1].map(b=>{const c=spins(p.w*.5*a,p.d*.5*b,p.heading);return {x:p.x+c.x,z:p.z+c.z};}));
 const inside=(p,origin,w,d,slack=0)=>{
   const a=spins(p.x-origin.x,p.z-origin.z,-(origin.heading??0));
   return Math.abs(a.x)<=w/2+slack+tiny&&Math.abs(a.z)<=d/2+slack+tiny;
 };
 function planArray(data,units,lib=library()){
  if(data?.v!==1||!data.placed||Array.isArray(data.placed)||typeof data.placed!=='object'||!data.off||Array.isArray(data.off)||typeof data.off!=='object')throw Error('Configuração do PA do Bosque inválida.');
  const result=design(),used=new Set(),owned=new Map(units.map(x=>[x.id,x])),rows=[], previous={};
  for(const [key,on] of Object.entries(data.off)){
   if(!Object.hasOwn(circuits,key)||on!==true)throw Error('Circuito do Bosque inválido.');
   result.off[key]=true;
  }
  if(Object.keys(data.placed).some(x=>!slotMap.has(x)))throw Error('Encaixe do Bosque inválido.');
  for(const sl of slots){
   if(!Object.hasOwn(data.placed,sl.id))continue;
   const cfg=data.placed[sl.id],u=owned.get(cfg?.piece),rank=u?voice[u.role]:undefined,d=u&&dimensions(u,lib),parent=previous[sl.side];
   if(!u||!d||used.has(u.id)||!valid(cfg.x,-55,55)||!valid(cfg.z,-45,45)||!valid(cfg.yaw,-180,180)||typeof cfg.on!=='boolean')
    throw Error('Identificação ou ajuste da caixa inválido.');
   if(sl.level===2&&u.role!=='high')throw Error('A terceira via é para agudos, abaixo da tenda.');
   if(sl.level>0&&(!parent||parent.level!==sl.level-1||rank===0||rank<voice[parent.role]))
    throw Error('A via precisa de apoio contínuo. Deixe os graves na base e os agudos acima.');
   const basis=parent||sl,up=parent?parent.bottom+parent.h:AREA.baseY;
   const x=basis.x+cfg.x/100,z=basis.z+cfg.z/100,heading=cfg.yaw*rad,shaft=circuit(u.role);
   const r={...u,...d,side:sl.side,level:sl.level,slot:sl.id,x,z,bottom:up,heading,circuit:shaft,switchOn:cfg.on,energized:cfg.on&&!result.off[shaft]};
   if(r.bottom+r.h>AREA.topY+tiny)throw Error('A caixa ultrapassa a altura útil abaixo da cobertura.');
   if(!points(r).every(p=>inside(p,sl,2*AREA.halfX,2*AREA.halfZ)))throw Error('A caixa sairia do piso reservado à torre.');
   if(parent&&(!inside(r,parent,parent.w,parent.d,-Math.min(.065,Math.min(parent.w,parent.d)*.18))||
      !points(r).every(p=>inside(p,parent,parent.w,parent.d,.052))))
    throw Error('A caixa ficaria sem apoio nessa posição ou ângulo.');
   used.add(u.id);result.placed[sl.id]={piece:u.id,x:cfg.x,z:cfg.z,yaw:cfg.yaw,on:cfg.on};previous[sl.side]=r;rows.push(r);
  }
  // Coarse combined centre of mass check across each contact, not just the individual boxes.
  for(const [i,r] of rows.entries()){
   if(r.level===0)continue;
   const above=rows.slice(i).filter(x=>x.side===r.side),lower=rows[i-1];
   let total=0,x=0,z=0;
   for(const a of above){
    const wt=a.w*a.d*a.h*(a.role==='sub'?1.5:1);total+=wt;x+=a.x*wt;z+=a.z*wt;
   }
   if(!inside({x:x/total,z:z/total},lower,lower.w,lower.d,-Math.min(.045,Math.min(lower.w,lower.d)*.14)))
    throw Error('O conjunto ficaria desequilibrado sobre a caixa de baixo.');
  }
  return {array:result,rows};
 }
 function legacyFits(all,boost){
  const result=[];
  for(const [i,side] of sides.entries()){
   const sign=i?1:-1;
   for(const type of boost?['sub','top']:['top']){
    const u=all.find(q=>q.id===fixtureId(type,side)),d=dimensions(u);
    if(!d)continue;
    const sub=type==='sub',y=sub?.54:1.03;
    result.push({...u,...d,side,slot:side+(boost&&!sub?1:0),level:boost&&!sub?1:0,
     x:sound.x+sign*(sub?2.74:2.66),z:sound.z+(sub?1.13:.62),oldY:y,bottom:y+d.cy,heading:0,
     circuit:circuit(u.role),switchOn:true,energized:true});
   }
  }
  return result;
 }
 function kit(book,s=null){
  const bought=owned(book,unlock),upgraded=bought&&owned(book,pa),gridUp=bought&&owned(book,grid),
    gridLarge=gridUp&&owned(book,ceilingGrid),aux=BASE_WATTS-2*CAT().bySku.get('prisma').watts;
  if(!gridUp&&owned(book,ceilingGrid))throw Error('Falta o gerador de 2,1 kW antes do grupo de 5,5 kW do Bosque.');
  const max=gridLarge?ceilingGrid.watts:gridUp?UP_GEN:BASE_GEN;
  const all=bought?owns(book,upgraded):[],legacy=!s?.array;
  const active=bought?(legacy?{array:factoryArray(upgraded),rows:legacyFits(all,upgraded)}:planArray(s.array,all)): {array:design(),rows:[]};
  const sameLegacyBoost=legacy&&upgraded;
  const watts=!bought?0:legacy?BASE_WATTS+(sameLegacyBoost?SUB_PAIR_WATTS:0):aux+active.rows.reduce((s,u)=>s+(u.energized?u.watts:0),0);
  const connected=!bought?0:legacy?watts:aux+active.rows.reduce((s,u)=>s+u.watts,0);
  return {bought,upgraded,gridUp,gridLarge,watts,max,capacity:bought?(upgraded?24:12):0,legacy,connected,aux,
   rows:active.rows,array:active.array,owned:all,hasSignal:bought&&(legacy||active.rows.some(u=>u.energized))};
 }
 function editArray(k,edit,{draft,lib=library()}={}){
  const {slot,kind,value}=edit||{},current=k.array.placed[slot],
    a={v:1,placed:Object.fromEntries(Object.entries(k.array.placed).map(([q,u])=>[q,{...u}])),off:{...k.array.off}};
  if(!k.bought)throw Error('Instale o Palco do Bosque primeiro.');
  if(kind==='circuit'){
   if(!Object.hasOwn(circuits,value))throw Error('Circuito inexistente.');
   if(a.off[value])delete a.off[value];else a.off[value]=true;
  }else{
   if(!slotMap.has(slot))throw Error('Ponto de montagem inexistente.');
   if(kind==='put'){
    if(!k.owned.some(u=>u.id===value)&&draft?.id!==value)throw Error('A caixa não está no depósito do Bosque.');
    if(Object.entries(a.placed).some(([p,c])=>p!==slot&&c.piece===value))throw Error('Guarde a caixa no outro ponto antes de instalar aqui.');
    a.placed[slot]={x:current?.x??0,z:current?.z??0,yaw:current?.yaw??0,on:current?.on??true,piece:value};
   }else{
    if(!current)throw Error('Selecione uma caixa instalada.');
    if(kind==='store')delete a.placed[slot];
    else if(kind==='rotate'&&[5,-5,15,-15].includes(value))a.placed[slot].yaw=((current.yaw+value+540)%360)-180;
    else if(['x','z'].includes(kind)&&[5,-5,10,-10].includes(value))a.placed[slot][kind]+=value;
    else if(kind==='offset'&&Array.isArray(value)&&value.length===2&&valid(value[0],-55,55)&&valid(value[1],-45,45))
      Object.assign(a.placed[slot],{x:value[0],z:value[1]});
    else if(kind==='reset')Object.assign(a.placed[slot],{yaw:0,x:0,z:0});
    else if(kind==='switch')a.placed[slot].on=!current.on;
    else throw Error('Ajuste inexistente.');
   }
  }
  return planArray(a,draft?[...k.owned,draft]:k.owned,lib);
 }
 function offer(sku,k,slot,lib=library()){
  const found=choices().find(x=>x.sku===sku);
  if(!found)return {error:'Caixa indisponível.'};
  if(k.owned.filter(x=>!x.bundled).length>=maxUnits)return {error:'O depósito do Bosque está cheio.'};
  const draft={...found,id:'minuta:'+sku,scale:AREA.scale};
  try{return {draft,plan:editArray(k,{slot,kind:'put',value:draft.id},{draft,lib})};}
  catch(error){return {error:error.message};}
 }
 function restore(record,book,now=0){
  if(record==null)return null;
  const p=record.pending;
  if(record.v!==1||!valid(record.units,0,cap*1000)||typeof record.breaker!=='boolean'||p===undefined)
   throw Error('Estado operacional do Bosque inválido.');
  const k=kit(book,record);
  if(!k.bought)throw Error('Estado operacional do Bosque sem recibo de instalação.');
  if(p!==null&&(!p||typeof p.id!=='string'||!/^bosque-fuel:[a-z0-9:-]+$/.test(p.id)||
     !valid(p.arrival,now+1,now+eta)||!valid(p.price,1,9999)||record.units>(cap-pack)*1000||
     !book.paid(fuelKind,p.price,p.id)))
   throw Error('Entrega do Bosque sem recibo válido.');
  return {v:1,units:record.units,pending:p&&{...p},breaker:record.breaker||k.watts>k.max,
   ...(record.array?{array:k.array}:{}),crew:readCrew(record.crew,book,now),...(record.crewPlan===undefined?{}:{crewPlan:readCrewPlan(record.crewPlan)})};
 }
 function readCrewPlan(p){
  if(!p||p.v!==1||typeof p.renew!=='boolean'||!tycoon().moneyFloor.includes(p.floor)||
     p.auto!==undefined&&typeof p.auto!=='boolean'||p.ceiling!==undefined&&!validCeiling(p.ceiling))
   throw Error('Preferência de turno do Bosque inválida.');
  return {...crewBase,renew:p.renew,floor:p.floor,auto:p.auto??crewBase.auto,ceiling:p.ceiling??crewBase.ceiling};
 }
 function changeCrew(s,field,step){
  if(!s||!s.crew&&!s.crewPlan)throw Error('Contrate o turno primeiro.');
  const crewPlan={...crewBase,...s.crewPlan},m=tycoon().moneyFloor;
  if(field==='renew'||field==='auto')crewPlan[field]=!crewPlan[field];
  else if(field==='floor')crewPlan.floor=m[(m.indexOf(crewPlan.floor)+1)%m.length];
  else if(field==='ceiling'&&(step===1||step===-1))
   crewPlan.ceiling=Math.min(fuelRules.max,Math.max(fuelRules.min,crewPlan.ceiling+step*100));
  else throw Error('Ajuste inexistente.');
  return {...s,crewPlan};
 }
 function renewalDue(s,ops,cash){
  const c=crewAt(s,ops.elapsedMs);
  return !!s&&ops.started&&!ops.outcome&&(ops.festival||ops.elapsedMs+c.duration<=ops.nightMs)&&
   c.renew&&!c.active&&cash>=c.cost+c.floor;
 }
 function crewAt(s,t,spec=tech()){
  const c=s?.crew;
  return {...spec,...crewBase,...s?.crewPlan,configured:!!c||!!s?.crewPlan,active:!!c&&c.from<=t&&c.until>t,id:c?.id,remaining:Math.max(0,(c?.until||0)-t)};
 }
 function readCrew(c,book,t,spec=tech()){
  if(c==null)return null;
  if(!c||!Number.isSafeInteger(c.from)||!Number.isSafeInteger(c.until)||c.from<0||c.from>t||c.until!==c.from+spec.duration||
    typeof c.id!=='string'||!/^bosque-staff:[0-9]+:[0-9a-z_-]{1,30}$/.test(c.id))
   throw Error('Turno da energia do Bosque inválido.');
  if(c.until<=t)return null;
  if(!book.paid(crewKind,spec.cost,c.id))throw Error('Equipe do Bosque sem recibo.');
  return {id:c.id,from:c.from,until:c.until};
 }
 function hire(s,ops,book,receipt,spec=tech()){
  const now=ops.elapsedMs;
  if(!s||!ops.started||ops.outcome||!ops.festival&&now+spec.duration>ops.nightMs)throw Error('Turno indisponível a esta hora.');
  if(crewAt(s,now,spec).active)throw Error('A técnica do Bosque ainda está no turno.');
  if(!book.charge(crewKind,spec.cost,receipt).ok)throw Error('Caixa insuficiente para o turno.');
  return {...s,crew:{id:receipt,from:now,until:now+spec.duration},crewPlan:s.crewPlan||crewBase};
 }
 const burnRate=k=>16+Math.round(k.watts/100);
 function playingWindow(s,k,now){
  return !s?.units||s.breaker||!k.bought||k.watts>k.max?0:tankWindow(s,k,now);
 }
 function tankWindow(s,k,now){
  if(!s?.units)return 0;
  const raw=burnRate(k),crew=crewAt(s,now),help=crew.active?Math.round(raw*crew.mult):raw;
  const assisted=crew.active?crew.remaining:0,savedWindow=assisted*help;
  return s.units<=savedWindow?Math.ceil(s.units/help):assisted+Math.ceil((s.units-savedWindow)/raw);
 }
 function tick(s,k,before,after,playing){
  if(!s||!k.bought||after<=before)return s;
  let units=s.units,pending=s.pending;
  const burn=s.breaker||!playing||k.watts>k.max?0:burnRate(k);
  const spec=tech(),staffBurn=Math.round(burn*spec.mult),crew=s.crew;
  const expense=(a,b)=>{
   const assisted=crew?Math.max(0,Math.min(b,crew.until)-Math.max(a,crew.from)):0;
   return (b-a-assisted)*burn+assisted*staffBurn;
  };
  if(pending&&pending.arrival<=after) {
   const when=Math.max(before,pending.arrival);
   units=Math.max(0,units-expense(before,when));
   units=Math.min(cap*1000,units+pack*1000);units=Math.max(0,units-expense(when,after));pending=null;
  }else units=Math.max(0,units-expense(before,after));
  return units!==s.units||pending!==s.pending||crew&&crew.until<=after?
    {...s,units,pending,...(crew&&crew.until<=after?{crew:null}:{})}:s;
 }
 function fuelQuote(s,op,centsPerL,cash=Infinity){
  if(!valid(centsPerL,1,9999))throw Error('Cotação de diesel indisponível.');
  const cents=centsPerL*(pack/1000),price=Math.ceil(cents/100);
  const reason=!s?'Instale o Gerador Secundário.':s.pending?'Já há um carrinho em rota.':
   op.outcome||!op.festival&&op.elapsedMs+eta>=op.nightMs?'A entrega não cabe antes do encerramento.':
   s.units>(cap-pack)*1000?'Não cabem 4 L no tanque.':cash<price?'Caixa insuficiente para o diesel.':'';
  return {centsPerL,cents,price,available:!reason,reason};
 }
 function fuelAutomation(s,k,op,quote,cash){
  const c=crewAt(s,op.elapsedMs),autonomyMs=k?.bought?tankWindow(s,k,op.elapsedMs):0;
  const reason=!s||!k?.bought?'Instale o Gerador Secundário.':!c.active?'A técnica precisa estar em turno.':
   !c.auto?'Reposição automática desligada.':!op.started?'Disponível após abrir a pista.':
   s.pending?'Carrinho de diesel em rota.':quote.centsPerL>c.ceiling?'Diesel acima do teto definido.':
   !quote.available?quote.reason:cash-quote.price<c.floor?'Protegendo a reserva do Bosque.':
   autonomyMs>=fuelRules.autoMs?'Autonomia suficiente.':'';
  return {nextEligible:!reason,reason,autonomy:Math.floor(autonomyMs/1000)};
 }
 function request(s,now,centsPerL,op,book,receipt,automaticKit=null){
  const timing={...op,elapsedMs:now},cash=book.availableCash?.()??book.snapshot().cash,quote=fuelQuote(s,timing,centsPerL,cash);
  if(!quote.available)throw Error(quote.reason);
  if(automaticKit){
   const policy=fuelAutomation(s,automaticKit,timing,quote,cash);
   if(!policy.nextEligible)throw Error(policy.reason);
  }
  if(!book.charge(fuelKind,quote.price,receipt).ok)throw Error('O caixa não confirmou o pedido de diesel.');
  return {...s,pending:{id:receipt,price:quote.price,arrival:now+eta}};
 }
 function register(){
  const stages=root.PVT_STAGES;
  if(!stages?.exportProfile||stages.get(id))return;
  const profile=stages.exportProfile();
  profile.stages.push({id,name:'Palco do Bosque',x:at.x,z:at.z,soundX:sound.x,soundZ:sound.z,heading:0,face:'south',color:'#b3d9b3'});
  stages.importProfile(profile);
 }
 function shelfFloor(side,floor){
  const sign=side==='e'?-1:1;
  const a=floor(sound.x,sound.z-.305),b=floor(sound.x+sign*1.91,sound.z+1.23);
  return {lower:Math.min(a,b),upper:Math.max(a,b)};
 }
 function physical(row,frame,floor){
  const p=world(frame,{x:row.x,z:row.z});
  // The model origin is not always the centre of its footprint.
  const centre=spins(row.cx,row.cz,row.heading);
  const v=world(frame,{x:row.x-centre.x,z:row.z-centre.z});
  const plane=world(frame,{x:row.x,z:row.z}),ground=floor(plane.x,plane.z);
  const legacy=row.oldY!==undefined;
  const y=legacy?ground+row.oldY:shelfFloor(row.side,(x,z)=>{const a=world(frame,{x,z});return floor(a.x,a.z);}).upper+row.bottom-row.cy;
  return {x:legacy?p.x:v.x,y,z:legacy?p.z:v.z,heading:(frame?.yaw||0)+(legacy?0:row.heading),scale:row.scale};
 }
 function rackPins(installed,frame,floor){
  const rows=new Map(installed.map(u=>[u.slot,u]));
  const localFloor=(x,z)=>{const p=world(frame,{x,z});return floor(p.x,p.z);};
  return slots.map(sl=>{
   const u=rows.get(sl.id),support=sl.level?rows.get(sl.side+(sl.level-1)):null,hit=u||support;
   let p=world(frame,sl),y=shelfFloor(sl.side,localFloor).upper+AREA.baseY+.06;
   if(hit){
    const pose=hit.pose||physical(hit,frame,floor),centre=spins(hit.cx,hit.cz,pose.heading);
    p={x:pose.x+centre.x,z:pose.z+centre.z};
    // Filled pins point at the cabinet; empty upper slots sit on the last installed cabinet.
    y=pose.y+hit.bounds[1][1]*pose.scale+(u?-hit.h*.35:.06);
   }
   return {...sl,...p,y,slot:sl.id,occupied:!!u,supported:sl.level===0||!!support};
  });
 }
 const mark=u=>TAG+u.id;
 function syncMapping(map,k,floor,on=true,frame=null){
  if(!map?.exportProfile||!map?.importProfile)return;
  const profile=map.exportProfile(),before=JSON.stringify(profile),expected=new Map();
  let max=profile.serial;
  const known=new Map(profile.added.flatMap(r=>{
   const tag=profile.patches?.[r.id]?.customName;
   return tag?.startsWith(TAG)?[[tag,r]]:[];
  }));
  if(k.bought){
   register();
   for(const u of k.rows){
    const tag=mark(u),legacy=TAG+(u.role==='sub'?'sub':'top')+(u.side==='e'?-1:1);
    let row=known.get(tag)||(u.bundled?known.get(legacy):null);
    if(!row){row={id:'mapping:'+(++max),key:u.key};profile.added.push(row);}
    const p=physical(u,frame,floor);
    Object.assign(row,{key:u.key,x:p.x,y:p.y,z:p.z});
    profile.patches[row.id]={heading:p.heading,scale:p.scale,stage:id,band:library()?.get(u.key)?.defaultBand,
     enabled:on&&u.energized,hidden:false,customName:tag};
    expected.set(row.id,tag);
   }
  }
  const remove=new Set(profile.added.filter(r=>profile.patches[r.id]?.customName?.startsWith(TAG)&&!expected.has(r.id)).map(r=>r.id));
  if(remove.size){profile.added=profile.added.filter(r=>!remove.has(r.id));for(const key of remove)delete profile.patches[key];}
  profile.serial=max;
  if(JSON.stringify(profile)!==before){
   map.importProfile(profile);
   if(typeof map.get==='function')for(const [prop,tag] of expected){
    const actual=map.get(prop);
    if(!actual||actual.customName!==tag||actual.stage!==id)throw Error('O motor não confirmou as caixas do Bosque.');
   }
  }
 }
 function build(b,floor,v){
  if(!v?.available)return;
  const B=(x,z,y,w,h,d,c,m=15)=>b.box(x,floor(x,z)+y,z,w,h,d,c,m);
  const C=(x,z,y)=>[x,floor(x,z)+y,z];
  const R=(a,c,r,col,n=0)=>b.rod(a,c,r,col,n,12);
  const charcoal='273338',cedar='8a6449',dark='19242a',silver='8e9c91';
  if(!v.bought){
   for(const s of [-1,1])B(at.x+s*.67,at.z-.8,.47,.12,.94,.12,cedar);
   B(at.x,at.z-.8,.88,1.7,.58,.19,charcoal);return;
  }
  // box uses the bottom face as its origin. Deck, returns, both PA options and generator
  // stay inside the existing 5.8 x 3.1 x 3.2 and 1.42 x 1.04 exclusions.
  const {x,z}=sound, brass='c29259',jade='589c8d',ink='152437';
  B(x,z-.305,0,5.78,.46,2.47,charcoal);
  B(x,z-.305,.46,5.78,.08,2.47,cedar,4);
  B(x,z+1.08,0,1.86,.36,.30,cedar,4);
  B(x,z+1.38,0,1.86,.18,.30,cedar,4);
  for(const s of [-1,1]){
   B(x+s*1.91,z+1.23,0,1.95,.46,.60,charcoal);
   B(x+s*1.91,z+1.23,.46,1.95,.08,.60,cedar,4);
   B(x+s*1.91,z+1.535,.42,1.95,.026,.018,brass,8);
   if(v.legacy!==false){
    B(x+s*2.62,z+.62,.54,.55,.41,.40,dark);
    B(x+s*2.62,z+.62,.95,.55,.063,.40,cedar,4);
   }else{
    const sx=x+s*AREA.x,sz=z+AREA.z,deck=shelfFloor(s<0?'e':'d',floor);
    b.box(sx,deck.lower+.525,sz,AREA.halfX*2,deck.upper-deck.lower+(AREA.baseY-.525),AREA.halfZ*2,dark,15);
    for(const t of [-1,1])b.box(sx+t*.52,deck.upper+AREA.baseY,sz,.023,.002,AREA.halfZ*2,brass,8);
   }
  }
  B(x,z-.46,.54,1.94,.78,.62,dark);
  B(x,z-.46,1.32,2.06,.07,.70,cedar,4);
  b.panel(x,floor(x,z)+.58,z-.142,1.78,.69,'silk',0,1,'b8edd8');
  b.panel(x,floor(x,z)+.76,z-.135,1.49,.37,'signature');
  for(const s of [-1,1]){
   B(x+s*.93,z-.144,.54,.052,.78,.034,brass);
   B(x+s*.55,z-.46,1.39,.55,.07,.46,ink);
   b.rod(C(x+s*.55,z-.46,1.46),C(x+s*.55,z-.46,1.48),.17,silver,15,12);
   b.rod(C(x+s*.55,z-.46,1.48),C(x+s*.55,z-.46,1.481),.16,dark,0,12,0);
  }
  // Folded fabric moth, cut-out scallops, pleats and nested eye spots.
  // Pigment only. No animated material or dependency on the main deck's bass.
  for(const s of [-1,1]){
   const p=(u,y,d=0)=>C(x+s*u,z-1.43+.105*u+d,y);
   const tips=[[.08,2.26],[.65,2.65],[1.29,2.68],[2.56,2.91],[2.39,2.53],
    [2.49,2.24],[2.25,2.03],[2.26,1.82],[1.75,1.66],[2.14,1.41],
    [1.95,1.29],[1.83,.83],[1.33,1.14],[1.05,1.03],[.62,1.53],[.08,1.64]];
   const hub=p(.1,1.87,.16),mix=(a,c,t)=>a.map((v,j)=>v+(c[j]-v)*t);
   const edge=tips.map(([u,y],i)=>p(u,y,i%2?.08:0));
   for(let i=1;i<edge.length;i++){
    const a=edge[i-1],c=edge[i],fan=[0,.44,.67,.81,.87,.96,1];
    const colors=i%2?['164552','277c78','214764','cf8e54','21344c','69b9a2']:
     ['292e51','245b68','192e4b','f2bc73','322954','c38d58'];
    for(let j=0;j<6;j++){
     const u=fan[j],v=fan[j+1];
     b.face(mix(hub,a,u),mix(hub,a,v),mix(hub,c,v),mix(hub,c,u),colors[j],8);
    }
    b.rod(hub,c,.011,'96dfbe',8,4,.004);
   }
   for(const [u,y,r] of [[1.63,2.22,.37],[1.33,1.46,.19]]){
    const ring=(t,k)=>p(u+r*Math.cos(t)*k,y+r*Math.sin(t)*k*.82,.12+.11*(1-k));
    const colors=[ink,'6ad7c3','255276','111e38','ffa853','ffe8a1'];
    for(let i=0;i<20;i++){
     const a=i*Math.PI/10,c=(i+1)*Math.PI/10;
     for(let j=0;j<6;j++){
      const k=1-j/6,l=1-(j+1)/6;
      b.face(ring(a,k),ring(c,k),ring(c,l),ring(a,l),colors[j],8);
     }
    }
   }
   for(const i of [3,11])R(edge[i],C(x+s*2.75,z-1.35,i===3?2.94:.81),.014,brass,8);
   R(p(0,2.23,.19),p(.48,2.86,.15),.014,brass,8);
   b.face(p(0,1.44,.18),p(.18,1.94,.16),p(0,2.44,.18),p(0,1.94,.32),s<0?'e69553':'ffe5a9',8);
   const xx=x+s*2.75;
   for(const dz of [-1.35,.16]){
    B(xx,z+dz,.54,.16,2.46,.16,cedar,4);
    for(const y of [.56,2.65])B(xx,z+dz,y,.19,.13,.19,brass);
   }
   R(C(xx,z-1.35,2.94),C(xx,z+1.24,2.94),.058,silver,15);
   R(C(xx,z+.16,2.09),C(xx,z+1.18,2.94),.045,cedar,4);
   R(C(xx,z-1.35,1.03),C(xx,z+.16,2.92),.032,jade);
  }
  // Pitched fly with pinched eaves. Copper seams visible from above.
  for(const dz of [-1.36,1.24])R(C(x-2.75,z+dz,2.94),C(x+2.75,z+dz,2.94),.048,cedar,4);
  const peak=(u,d,y)=>C(x+u,z+d,y);
  for(const s of [-1,1]){
   const ridge=[peak(0,-1.44,3.16),peak(0,1.37,3.16)],rim=[peak(s*2.85,-1.44,3.04),peak(s*2.85,1.37,3.14)];
   const fold=[peak(s*1.57,-1.33,2.98),peak(s*1.57,.84,2.99)];
   for(const side of [ridge,rim]){
    b.face(side[0],side[1],fold[1],fold[0],'8bbbad',1,1,'jacquard');
    R(side[1],fold[1],.022,brass,8);
   }
   for(const [a,c] of [[rim[0],rim[1]],[fold[0],fold[1]]])R(a,c,.021,jade,8);
  }
  R(peak(0,-1.44,3.16),peak(0,1.37,3.16),.024,brass,8);
  B(gen.x,gen.z,0,1.28,.13,.94,charcoal);
  B(gen.x,gen.z,.13,1.4,.79,1,v.gridLarge?'476f79':v.gridUp?'697f63':'5b716e');
  for(let i=0;i<7;i++)B(gen.x-.48+i*.11,gen.z+.508,.28,.044,.43,.022,charcoal);
  B(gen.x+.39,gen.z+.508,.55,.28,.19,.022,dark);
  B(gen.x+.39,gen.z+.519,.63,.18,.04,.002,'96b8a3',8);
  // Dedicated exhaust outlet on top of the housing, inside the existing envelope.
  const ox=gen.x-.39,oz=gen.z-.23;
  R(C(ox,oz,.88),C(ox,oz,1.18),.055,charcoal,15);
  R(C(ox,oz,1.165),C(ox,oz,1.195),.069,silver,15);
  R(C(ox,oz,1.195),C(ox,oz,1.197),.046,dark);
 }
 return Object.freeze({id,at,sound,gen,approach,spot,arrivingSeat,leavingSeat,blocks,unlock,pa,grid,purchases,fuelKind,cap,pack,eta,fuelRules,fuelQuote,fuelAutomation,
  paStation,gridStation,isStation,anchors,aimParts,slotMap,slots,sides,sideLabel,circuits,AREA,extraKind,purchasePrefix,maxUnits,
  initial,kit,restore,tick,request,register,syncMapping,build,crewAt,hire,ceilingGrid,choices,offer,editArray,factoryArray,planArray,
  physical,rackPins,mark,dimensions,shelfFloor,playingWindow,deliveryPose,changeCrew,renewalDue});
});
