/* Native venue geometry plan for the isolated First Night map. */
(function(root,make){
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_VENUE_UPGRADE=api;
})(globalThis,()=>{
 'use strict';
 const MAP='map-rave-primeira-noite',STAGE='stage1';
 const TOP='pvt_spk_top_duas_vias',SUB='pvt_spk_sub_reflex_18',OLD_DECK='pvt_spk_original_deck_1';
 const PORTICO=Object.freeze({id:'stage-duplo-portico',key:'pvt_spk_scar_layout_1',name:'Duplo Portico',cost:420,x:-59,y:2.3,z:-3.75,baseZ:-3,heading:0,stage:STAGE,oldDeck:'mapping:3',fixtureWatts:1200});
 const GENERATOR=Object.freeze({id:'generator-8500w',name:'Quadro 8,5 kW',cost:340,watts:8500,x:-70,z:-5,radius:3.3});
 const TOP_X=Object.freeze({'mapping:1':-64.6,'mapping:2':-53.4});
 const BASE_X=Object.freeze({'mapping:1':-62.6,'mapping:2':-55.4});
 const SUB_LIFT=.884,BASE_Y=2.3,PA_Z=-1.54,STAND=.694;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<.011;
 function planStage(profile,{mapId,stageId=STAGE,subIds=[],subCircuitEnabled=true}={}){
  if(mapId!==MAP||stageId!==STAGE)throw Error('Upgrade exclusivo da Primeira Noite.');
  if(profile?.format!=='PVT_MAPPING/1'||!Array.isArray(profile.added)||!profile.patches||Array.isArray(profile.patches))throw Error('Mapping nativo invalido.');
  if(!Array.isArray(subIds)||![0,2].includes(subIds.length)||new Set(subIds).size!==subIds.length)throw Error('O par de subs deve ser completo e sem duplicatas.');
  const next=copy(profile),added=next.added,patch=next.patches,byId=new Map(added.map(o=>[o.id,o]));
  const get=id=>{const row=byId.get(id);return row?{...row,...patch[id],key:row.key,id:row.id}:null;};
  const set=(id,value)=>{patch[id]={...patch[id],...value};};
  if(byId.size!==added.length)throw Error('IDs de mapping repetidos.');
  const deck=get(PORTICO.oldDeck);
  if(deck?.key!==OLD_DECK||!near(deck.x,PORTICO.x)||!near(deck.y,PORTICO.y)||!near(deck.z,PORTICO.baseZ))throw Error('Nao reconheci o tablado inicial da clareira.');
  const previous=added.filter(o=>o.key===PORTICO.key&&!get(o.id).hidden);
  const paired=subIds.map(get);
  if(added.some(o=>o.key===SUB&&!get(o.id).hidden&&!subIds.includes(o.id)))throw Error('Informe os dois subs comprados antes de ampliar o palco.');
  if(previous.length){
   if(previous.length!==1||!deck.hidden||get(previous[0].id).stage!==STAGE||!near(get(previous[0].id).x,PORTICO.x)||!near(get(previous[0].id).y,PORTICO.y)||!near(get(previous[0].id).z,PORTICO.z)||Object.keys(TOP_X).some(id=>get(id)?.key!==TOP||!near(get(id).x,TOP_X[id]))||paired.some(o=>o?.key!==SUB||o.stage!==STAGE||(!near(o.x,TOP_X['mapping:1'])&&!near(o.x,TOP_X['mapping:2']))))throw Error('A montagem ficou incompleta. Nao cobrei novamente.');
   return {changed:false,id:previous[0].id,profile:next,moved:[]};
  }
  if(deck.hidden)throw Error('Tablado inicial ja esta oculto sem substituto.');
  for(const id of Object.keys(TOP_X)){
   const top=get(id);
   if(top?.key!==TOP||top.stage!==STAGE||top.hidden||!near(top.x,BASE_X[id])||!near(top.z,PA_Z)&&!near(top.z,-5)||!near(top.heading??0,0))throw Error('O PA inicial foi alterado; nao movi as caixas.');
  }
  const boundSubIds=new Set();
  for(const row of paired){
   const counterpart=Object.keys(BASE_X).find(id=>near(row?.x,BASE_X[id])&&near(row?.z,get(id).z));
   if(!counterpart||boundSubIds.has(counterpart)||row?.key!==SUB||row.hidden||!['none',STAGE].includes(row.stage??'none'))throw Error('O PA comprado nao bate com a dupla inicial.');
   boundSubIds.add(counterpart);
   set(row.id,{x:TOP_X[counterpart],stage:STAGE,band:'sub',stereo:'mono',level:100,enabled:subCircuitEnabled});
  }
  const current=Object.keys(TOP_X);
  for(const id of current)set(id,{x:TOP_X[id]});
  set(deck.id,{hidden:true});
  const serial=Math.max(Number.isSafeInteger(next.serial)?next.serial:0,...added.map(o=>Number(/^mapping:(\d+)$/.exec(o.id)?.[1]??0)))+1;
  if(!Number.isSafeInteger(serial)||added.length>=160)throw Error('Limite de montagem.');
  const id='mapping:'+serial;
  added.push({id,key:PORTICO.key,x:PORTICO.x,y:PORTICO.y,z:PORTICO.z});
  set(id,{heading:PORTICO.heading,stage:STAGE,customName:PORTICO.name});
  next.serial=serial;
  return {changed:true,id,profile:next,moved:[...current,...subIds]};
 }
 function planSubs(profile,{mapId,stageId=STAGE,subCircuitEnabled=true}={}){
  if(mapId!==MAP||stageId!==STAGE)throw Error('Upgrade exclusivo da Primeira Noite.');
  if(profile?.format!=='PVT_MAPPING/1'||!Array.isArray(profile.added)||!profile.patches||Array.isArray(profile.patches))throw Error('Mapping nativo invalido.');
  const next=copy(profile),rows=next.added,patch=next.patches,byId=new Map(rows.map(o=>[o.id,o]));
  if(byId.size!==rows.length)throw Error('IDs de mapping repetidos.');
  const get=id=>{const row=byId.get(id);return row?{...row,...patch[id],id:row.id,key:row.key}:null;};
  const present=key=>rows.filter(o=>o.key===key&&!get(o.id).hidden).map(o=>get(o.id));
  const set=(id,value)=>{patch[id]={...patch[id],...value};};
  const porticos=present(PORTICO.key),subs=present(SUB),deck=get(PORTICO.oldDeck);
  if(porticos.length>1||deck?.key!==OLD_DECK||!!deck.hidden!==(porticos.length===1)||
     (porticos.length===1&&!near(porticos[0].x,PORTICO.x)))throw Error('O palco nao corresponde a Clareira.');
  if(![0,2].includes(subs.length))throw Error('O par de subs incompleto nao foi duplicado.');
  const positions=porticos.length?TOP_X:BASE_X,expectedY=BASE_Y+(subs.length?SUB_LIFT:0);
  const pairs=Object.entries(positions).map(([id,x])=>{
   const top=get(id);
   if(top?.key!==TOP||top.stage!==STAGE||top.hidden||!near(top.x,x)||(!near(top.y,expectedY)&&!(subs.length===0&&near(top.y,BASE_Y+STAND)))||
      !near(top.z,PA_Z)&&!near(top.z,-5)||!near(top.heading??0,0))throw Error('Caixa inicial alterada; nao montei o par.');
   return {id,x,z:top.z};
  });
  const fields={stage:STAGE,band:'sub',stereo:'mono',level:100,enabled:subCircuitEnabled};
  if(subs.length){
   let changed=false;
   const ids=pairs.map(p=>{
    const match=subs.filter(s=>near(s.x,p.x)&&near(s.y,BASE_Y)&&near(s.z,p.z));
    if(match.length!==1)throw Error('O par de subs nao corresponde as caixas.');
    if(Object.entries(fields).some(([k,v])=>match[0][k]!==v)){set(match[0].id,fields);changed=true;}
    return match[0].id;
   });
   return {changed,ids,profile:next};
  }
  if(rows.length+2>160)throw Error('Limite de montagem.');
  let serial=Math.max(Number.isSafeInteger(next.serial)?next.serial:0,...rows.map(o=>Number(/^mapping:(\d+)$/.exec(o.id)?.[1]??0)));
  if(!Number.isSafeInteger(serial+2))throw Error('Limite de montagem.');
  const ids=pairs.map(({id,x,z})=>{
   const sub='mapping:'+(++serial);
   set(id,{y:BASE_Y+SUB_LIFT});
   rows.push({id:sub,key:SUB,x,y:BASE_Y,z});
   set(sub,{heading:0,...fields});
   return sub;
  });
  next.serial=serial;
  return {changed:true,ids,profile:next};
 }
 function planPaidVenue(profile,{mapId,withStage=false,withSubs=false,subCircuitEnabled=true}={}){
  if(mapId!==MAP||typeof withStage!=='boolean'||typeof withSubs!=='boolean')throw Error('Perfil de compras da Clareira invalido.');
  if(profile?.format!=='PVT_MAPPING/1'||!Array.isArray(profile.added)||!profile.patches||Array.isArray(profile.patches))throw Error('Mapping nativo invalido.');
  const visible=(key)=>profile.added.filter(o=>o.key===key&&!profile.patches[o.id]?.hidden);
  const presentStage=visible(PORTICO.key),presentSubs=visible(SUB);
  if((!withStage&&presentStage.length)||(!withSubs&&presentSubs.length))throw Error('O mapping local inclui uma instalacao sem recibo. Reabra com o mapa inicial.');
  // Upgrade only known coordinates of the old five-object base. IDs and paid parts survive.
  let next=copy(profile),changed=false,stageId=null,subIds=[];
  for(const row of next.added){
   const o={...row,...next.patches[row.id]};
   let change=null;
   if(row.id==='mapping:5'&&row.key==='pvt_spk_original_booth_0'&&!o.hidden)
    change={hidden:true};
   if((row.key===TOP&&BASE_X[row.id]||row.key===SUB)&&(near(o.z,-5)||near(o.z,PA_Z))){
    const y=row.key===TOP?BASE_Y+(presentSubs.length?SUB_LIFT:STAND):BASE_Y;
    if(near(o.y,BASE_Y)||near(o.y,BASE_Y+SUB_LIFT)||near(o.y,BASE_Y+STAND)){
     if(!near(o.z,PA_Z)||!near(o.y,y))change={z:PA_Z,y};
    }
   }
   if(change){next.patches[row.id]={...next.patches[row.id],...change};changed=true;}
  }
  if(withStage){
   const stagePlan=planStage(next,{mapId,subIds:presentSubs.map(s=>s.id),subCircuitEnabled});
   next=stagePlan.profile;stageId=stagePlan.id;changed||=stagePlan.changed;
  }
  if(withSubs){
   const subPlan=planSubs(next,{mapId,subCircuitEnabled});
   next=subPlan.profile;subIds=subPlan.ids;changed||=subPlan.changed;
  }
  return {changed,profile:next,stageId,subIds};
 }
 function drawGeneratorBeacon(api,ground,{upgraded=false,tripped=false,fuelMl=1}={}){
  if(typeof api?.quad!=='function'||typeof ground!=='function')return;
  const x=GENERATOR.x,z=GENERATOR.z,r=upgraded?1.15:.88;
  const rgb=tripped||!(fuelMl>0)?[.88,.24,.16]:upgraded?[.25,.82,.62]:[.88,.60,.22];
  const p=(a,d)=>{const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;return[px,ground(px,pz)+.04,pz];};
  function ring(rad,thin,alpha){for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+.83)*Math.PI/6;api.quad(p(a,rad),p(b,rad),p(b,rad+thin),p(a,rad+thin),rgb,alpha);}}
  ring(r,.06,.72);if(upgraded)ring(r+.24,.034,.42);
 }
 return Object.freeze({map:MAP,stage:STAGE,PORTICO,GENERATOR,TOP_X,planStage,planSubs,planPaidVenue,drawGeneratorBeacon});
});
