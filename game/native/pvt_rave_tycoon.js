
/* Simulator economy: experienced popularity, staffed cash envelopes, continuous festival and venue hours. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_TYCOON=api;
})(globalThis,root=>{
 'use strict';
 // One second is 54 seconds in the world. A festival licence keeps the same
 // clock across dawn. PERIOD remains the clock for old standalone profiles.
 const NIGHT=600000,CYCLE=NIGHT*24/9,DAY=CYCLE-NIGHT;
 const permit=Object.freeze({kind:'festival-permit',id:'licenca-terraco',price:19000,tier:2,block:3});
 const dayClock=t=>{
  const x=Math.min(22*60,7*60+Math.floor(t*900/DAY));
  return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');
 };
 const PERIOD=960000, MAX=Number.MAX_SAFE_INTEGER-86400000, SAMPLE=15000, PARK=120000, moneyFloor=[80,160,300];
 const crew=Object.freeze({
   gatepro:Object.freeze({label:'Chefia de acesso',duration:260000,cost:240,mult:.42}),
   barpro:Object.freeze({label:'Liderança de bar',duration:260000,cost:285,mult:.44}),
   gate:Object.freeze({label:'Recepção',duration:150000,cost:45,mult:.62}),
   bar:Object.freeze({label:'Balconista',duration:150000,cost:55,mult:.55}),
   generator:Object.freeze({label:'Técnica de energia',duration:180000,cost:38,mult:.80})
 });
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const phases=Object.freeze([
 ['warmup','Abertura',.75,600,120],['peak','Pico',1.25,800,360],['dawn','Amanhecer',.58,1400,540],
 ['day','Luz do dia',.57,720,1080],['afternoon','Entardecer',.91,650,1440]
 ]);
 const envModes=['campanha','festival'];
 function hash(text){let n=2166136261;for(const c of String(text||'')){n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;}return n;}
 function phase(elapsed,period=PERIOD){
  if(!integer(elapsed,0,MAX)||!integer(period,10000,86400000))throw Error('Relógio do Festival inválido.');
  const m=Math.floor((elapsed%period)*1440/period),h=(22+Math.floor(m/60))%24;
  const [id,label,demand,centsPerL]=phases.find(p=>m<p[4]);
  return {id,label,demand,centsPerL,closed:false,day:1+Math.floor(elapsed/period),
   daylight:m>=540&&m<1080,clock:String(h).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
 }
 function event(elapsed,seed,festival=false){
  const span=festival?120000:90000,index=Math.floor(elapsed/span);
  if(elapsed<span||elapsed%span>34000)return null;
  const events=[{id:'breeze',text:'Chegou uma leva da estrada',demand:1.15},
   {id:'heat',text:'Ar abafado: água sai mais depressa',heat:1.24},
   {id:'fuel',text:'Frete curto de diesel',fuel:1.16},
   {id:'quiet',text:'A estrada deu uma trégua',demand:.91}];
  return events[hash(seed+':event:'+index)%events.length];
 }
 function price(base,elapsed,seed,festival=false,cycle=PERIOD){
  if(elapsed<25000)return base;
  const period=festival?cycle:NIGHT,ix=Math.floor(elapsed%period/75000),jitter=(hash(seed+':'+Math.floor(elapsed/period)+':'+ix)%5-2)*.025;
  return Math.round(base*(1+jitter)*(event(elapsed,seed,festival)?.fuel||1)/10)*10;
 }
 const metrics=()=>root.PVT_RAVE_CAMPAIGN_LEDGER?.metrics||
  (typeof module==='object'&&module.exports?require('./pvt_rave_campaign_ledger.js').metrics:null);
 const zero=()=>metrics().zero();
 const sum=(a,b)=>metrics().combine(a,b);
 const tally=(f,m)=>({denied:(f?.stats?.declined||0)+(f?.stats?.gateWalkouts||0),lost:(f?.stats?.walkouts||0)+(f?.stats?.missed||0),
  paid:m?.sold||0,served:m?.drinks||0});
 function read(raw,elapsed=0,ledger=null){
  if(raw===undefined)return {v:1,pop:500,sampled:elapsed,last:null,staff:{},board:zero(),lastDay:0};
  if(!raw||raw.v!==1||!integer(raw.boardCredit??0,-MAX,MAX)||!integer(raw.pop,0,1000)||!integer(raw.sampled,0,elapsed)||!integer(raw.lastDay,0,MAX)||
     !raw.staff||Array.isArray(raw.staff)||Object.keys(raw.staff).some(x=>!crew[x])||
     raw.last&&(['denied','lost','paid','served','live'].some(k=>!integer(raw.last[k],0,MAX))))throw Error('Histórico da operação indisponível; perfil preservado.');
  for(const [role,r] of Object.entries(raw.staff)){
   if(!r||!integer(r.from,0,MAX)||r.until!==r.from+crew[role].duration||
      !/^staff:[a-z]+:[0-9]+:[0-9a-z_-]{1,30}$/.test(r.id)||
      typeof r.renew!=='boolean'||typeof r.auto!=='boolean'||!moneyFloor.includes(r.floor))
      throw Error('Turno da equipe inválido.');
   if(ledger&&r.until>elapsed&&(!ledger.receipts().some(x=>x.kind==='crew-shift'&&x.type==='charge'&&x.id===r.id&&x.amount===-crew[role].cost)||
      ledger.receipts().some(x=>x.kind==='crew-shift'&&x.type==='refund'&&x.id===r.id)))
      throw Error('Turno sem recibo correspondente.');
  }
  const board=metrics().normalize(raw.board);
  return JSON.parse(JSON.stringify({...raw,board}));
 }
 function observe(b,op,f,m,coverage){
  if(op.elapsedMs-b.sampled<SAMPLE)return b;
  const cur={...tally(f,m),live:op.liveMs},old=b.last;
  if(!old)return {...b,sampled:op.elapsedMs,last:cur};
  const gain=Math.max(0,cur.paid-old.paid),sales=Math.max(0,cur.served-old.served);
  const lost=Math.max(0,cur.lost-old.lost),denied=Math.max(0,cur.denied-old.denied);
  const hasPeople=(f?.admittedInside||0)>0, dancing=(f?.dancing||0)/Math.max(1,f?.admittedInside||0);
  const outage=op.tripped||op.fuelMl<=0;
  let target=48+(hasPeople?17*dancing+12*(coverage||0)/100:0)+Math.min(9,gain*2)+Math.min(10,sales*3)-
    Math.min(20,lost*6+denied)-Math.min(10,Math.floor((f?.barWait||0)/7))-Math.min(4,Math.max(0,(f?.gate||0)-4))-
    (outage?34:0);
  if(hasPeople&&!outage&&op.hype>=60)target+=6;
  if(!gain&&!sales&&!hasPeople&&!outage)target=47;
  const from=b.pop;
  return {...b,sampled:op.elapsedMs,last:cur,pop:Math.round(clamp(from*.76+clamp(target,17,96)*2.4,170,960))};
 }
 function pop(b){return Math.round((b?.pop??500)/10);}
 const demand=b=>.86+pop(b)*.00275;
 const staffAt=(b,t)=>Object.fromEntries(Object.entries(crew).map(([k,v])=>{
  const r=b?.staff?.[k];return [k,{...v,...(r||{renew:false,auto:false,floor:80,until:0}),active:!!r&&r.until>t,remaining:Math.max(0,(r?.until||0)-t)}];
 }));
 function opening(b,elapsed=0){
  return {...b,sampled:elapsed,last:null,staff:{},board:zero(),boardCredit:0,lastDay:0};
 }
 function shift(b,role,t,n,prepared={},renewing=false,id){
  const spec=crew[role];if(!spec||!integer(t,0,MAX))throw Error('Turno inválido.');
  if(!prepared.started||prepared.outcome||(!prepared.festival&&t+spec.duration>prepared.period))throw Error('Turno indisponível a esta hora.');
  const other=({gate:'gatepro',gatepro:'gate',bar:'barpro',barpro:'bar'})[role];
  if(other&&b.staff[other]?.until>t)throw Error('Já há outro turno ativo neste posto.');
  const old=b.staff[role];if(old?.until>t)throw Error('Este profissional ainda está no turno.');
  const reserve=old?.floor??80;
  if(n.cash<spec.cost+(renewing?reserve:0))throw Error('Falta caixa para o turno e a reserva.');
  return {role,from:t,until:t+spec.duration,id,floor:reserve,renew:old?.renew??false,auto:old?.auto??false};
 }
 function savedOpening(raw,source,C,L){
  const cp=C.checkpoint(source);
  if(!raw||raw.v!==1||raw.id!==source.campaign.id||raw.night!==source.campaign.night||
     raw.profile?.run?.elapsedMs!==0||raw.profile?.campaign?.id!==raw.id||
     raw.profile?.campaign?.night!==raw.night||C.checkpoint(raw.profile).revision>cp.revision||
     raw.profile?.run?.operations?.started||raw.profile?.run?.operations?.outcome)
    throw Error('Sem ponto confiável de abertura para esta noite.');
  L.create(raw.profile.ledger);
  const plan=JSON.parse(JSON.stringify(raw.profile));
  plan.campaign.revision=cp.revision+1;
  return plan;
 }
 function stranded(op,fuelOffer,credit){
  return op?.festival===true&&!op.outcome&&op.fuelMl===0&&!op.pending&&op.outageMs>=PARK&&
   fuelOffer?.available===false&&(credit?.kind!=='new'&&credit?.kind!=='emergency');
 }
 const checkpoint=p=>({v:1,id:p.campaign.id,night:p.campaign.night,profile:JSON.parse(JSON.stringify(p))});
 return Object.freeze({CYCLE,DAY,NIGHT,dayClock,permit,PERIOD,MAX,PARK,stranded,crew,moneyFloor,phase,price,event,hash,read,observe,pop,demand,staffAt,opening,shift,savedOpening,checkpoint,sum,zero,envModes});
});
