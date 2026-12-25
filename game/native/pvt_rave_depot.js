/* R20 depot: bounded, pure stock, procurement and delivery timing. */
(function(root,factory){
 const ledger=typeof module==='object'&&module.exports?
   (()=>{try{return require('./pvt_rave_ledger.js');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;return require('../../../native/pvt_rave_ledger.js');}})():root.PVT_RAVE_LEDGER;
 const api=factory(root,ledger.products);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_DEPOT=api;
})(globalThis,function(root,products){
 'use strict';
 const keys=Object.freeze(Object.keys(products)), own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
 const n=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
 const MAX_PENDING=8, MAX_SEQ=0x7fffffff, VERSION=1;
 const tiers=Object.freeze([
  ['Casinha de estoque',60,0],['Depósito coberto',120,420],['Galpão de insumos',220,1200],
  ['Centro de abastecimento',360,3400],['Armazém regional',560,8200]
 ].map(([label,capacity,cost],tier)=>Object.freeze({label,capacity,cost,tier})));
 const vendors=Object.freeze(Object.fromEntries([
  ['express','Expresso da Serra',10000,135,'ffbd68'],['direct','Rota Direta',22000,117,'e4896e'],
  ['regional','Cooperativa da Mata',38000,104,'6fc2a0'],['economy','Carga Econômica',60000,92,'7799c9']
 ].map(([id,label,travelMs,rate,color])=>[id,Object.freeze({id,label,travelMs,rate,color})])));
 const cityRoute="litoral-cidade-v1";
 const vendorTier=Object.freeze({economy:0,regional:1,direct:2,express:3});
 const psyCosts=Object.freeze([0,35000,75000,100000]);
 const upgradeCosts=Object.freeze({unload:2500,speed:4000});
 const bonuses=state=>({unload:!!state.upgrades?.unload||(state.psy?.level||0)>=2,speed:!!state.upgrades?.speed||(state.psy?.level||0)>=3});
 const returnMs=22000;
 const modes=Object.freeze({express:[8.5,7.5],direct:[5.4,5],regional:[3.8,7],economy:[2.7,9]});
 function cityTerms(id){
  const site=root.PVT_RAVE_SITE||(typeof module==="object"?require("./pvt_rave_site.js"):null);
  const region=root.PVT_RAVE_LITORAL||(typeof module==="object"?require("./pvt_rave_litoral.js"):null);
  const trip=root.PVT_RAVE_STANDARD_MAPS?.stage?.model.freight??site?.depotSupply(region);
  if(!trip||!modes[id])stateError("city route");
  const air=id==="express",[speed,service]=modes[id];
  const driveMs=Math.ceil((air?trip.airMeters:trip.meters)/speed*1000);
  const travelMs=Math.ceil((driveMs/1000+service))*1000;
  return {driveMs,travelMs,air,trip};
 }
 const codes=Object.freeze({water:'66d4ff',drink:'ff8cca',isotonic:'b8ef64',meal:'ffca59',veggie:'65e1aa'});
 const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
 const copy=(state,parts={})=>({...state,...parts});
 const fail=reason=>({ok:false,reason});
 const skuExists=sku=>typeof sku==='string'&&own(products,sku);
 const vendorExists=id=>typeof id==='string'&&own(vendors,id);
 const bySeq=seq=>'depot:'+seq;
 function metrics(state){
  const used=keys.reduce((s,k)=>s+state.stock[k],0),reserved=state.orders.reduce((s,o)=>s+o.qty,0);
  const capacity=tiers[state.tier].capacity;
  return {used,reserved,capacity,free:capacity-used-reserved};
 }
 function stateError(label){throw new RangeError('depot '+label);}
 function create(raw,receipts){
  if(raw===undefined||raw===null)return {v:VERSION,tier:0,seq:0,stock:zero(),orders:[]};
  if(!obj(raw)||raw.v!==VERSION||!n(raw.tier,0,tiers.length-1)||!n(raw.seq,0,MAX_SEQ)||
     !obj(raw.stock)||!Array.isArray(raw.orders)||raw.orders.length>MAX_PENDING||
     Object.keys(raw.stock).length!==keys.length)stateError('shape');
  const stock=zero(), orders=[],seen=new Set(),capacity=tiers[raw.tier].capacity;
  for(const key of keys){
   if(!own(raw.stock,key)||!n(raw.stock[key],0,capacity))stateError('stock');
   stock[key]=raw.stock[key];
  }
  const batches=new Map();
  const ledger=receipts===undefined?null:new Map(receipts.filter(r=>r?.kind==='depot-order'&&r.type==='charge').map(r=>[r.id,r.amount]));
  const refunded=receipts===undefined?null:new Set(receipts.filter(r=>r?.kind==='depot-order'&&r.type==='refund').map(r=>r.id));
  if(receipts!==undefined){
   const expansions=new Map(receipts.filter(r=>r?.kind==='depot-expand'&&r.type==='charge').map(r=>[r.id,r.amount]));
   const reversed=new Set(receipts.filter(r=>r?.kind==='depot-expand'&&r.type==='refund').map(r=>r.id));
   for(let i=1;i<=raw.tier;i++){
    const id='depot-tier:'+i;
    if(expansions.get(id)!==-tiers[i].cost||reversed.has(id))stateError('expansion receipt');
   }
  }
  for(const row of raw.orders){
   if(!obj(row)||!skuExists(row.sku)||!vendorExists(row.vendor)||!n(row.packs,1,Math.floor(capacity/products[row.sku].pack)))
     stateError('order shape');
   const seq=typeof row.id==='string'?Number(row.id.slice(6)):0;
   if(!n(seq,1,raw.seq)||row.id!==bySeq(seq)||seen.has(row.id))stateError('order id');
   if(row.route!==undefined&&row.route!==cityRoute)stateError("order route");
   const q=baseQuote(row.sku,row.vendor,row.packs,row.route);
   if(q.qty!==row.qty||q.cost!==row.cost||q.travelMs!==row.travelMs||!n(row.etaMs,1,q.travelMs))stateError('order terms');
   if(ledger&&(ledger.get(row.id)!==-row.cost||refunded.has(row.id)))stateError('order receipt');
   const order={id:row.id,...q,etaMs:row.etaMs};
   if(row.bayWaitMs!==undefined){
    if(row.etaMs!==1||row.route===cityRoute&&row.vendor==='express'||!n(row.bayWaitMs,1,Number.MAX_SAFE_INTEGER-row.travelMs))stateError('bay wait');
    order.bayWaitMs=row.bayWaitMs;
   }
   if(row.freight!==undefined){
    const f=row.freight;
    if(!obj(f)||!n(f.moveMs,0,q.travelMs)||!n(f.queue,0,raw.seq)||!n(f.serviceMs,0,q.travelMs)||
       !f.queue&&f.serviceMs||f.streetMs!==undefined&&!n(f.streetMs,-1800,800))stateError('freight progress');
    if((f.pace===undefined)!==(f.carry===undefined)||
       f.pace!==undefined&&(!n(f.pace,-900,1001)||!n(f.carry,0,1999)))stateError('freight pace');
    if(f.speedResidue!==undefined&&!n(f.speedResidue,0,9)||f.serviceResidue!==undefined&&!n(f.serviceResidue,0,6))stateError('freight residue');
    if(f.airLane!==undefined&&(f.airLane!==1||row.route!==cityRoute||row.vendor!=='express'))stateError('air lane');
    if(f.roof!==undefined&&(f.roof!==1||f.airLane!==1))stateError('roof berth');
    order.freight={moveMs:f.moveMs,queue:f.queue,serviceMs:f.serviceMs,streetMs:f.streetMs??0,
      ...(f.pace!==undefined?{pace:f.pace,carry:f.carry}:{}),
      ...(f.speedResidue?{speedResidue:f.speedResidue}:{}),...(f.serviceResidue?{serviceResidue:f.serviceResidue}:{}),
      ...(f.airLane===1?{airLane:1}:{}),...(f.roof===1?{roof:1}:{})};
   }
   if(row.shipmentId!==undefined){
    const first=typeof row.shipmentId==='string'?Number(row.shipmentId.slice(6)):0;
    if(!n(first,1,seq)||row.shipmentId!==bySeq(first))stateError('shipment id');
    order.shipmentId=row.shipmentId;
    if(!batches.has(order.shipmentId))batches.set(order.shipmentId,[]);
    batches.get(order.shipmentId).push(order);
   }
   seen.add(row.id);orders.push(order);
  }
  for(const [id,lines] of batches){
   lines.sort((a,b)=>Number(a.id.slice(6))-Number(b.id.slice(6)));
   const a=lines[0],first=Number(id.slice(6));
   if(lines.length<2||new Set(lines.map(x=>x.sku)).size!==lines.length||
      lines.some((x,i)=>x.id!==bySeq(first+i)||x.vendor!==a.vendor||x.route!==a.route||x.packs!==a.packs||
        x.etaMs!==a.etaMs||x.travelMs!==a.travelMs||x.bayWaitMs!==a.bayWaitMs||
        x.freight?.moveMs!==a.freight?.moveMs||x.freight?.queue!==a.freight?.queue||x.freight?.serviceMs!==a.freight?.serviceMs||
        x.freight?.streetMs!==a.freight?.streetMs||x.freight?.pace!==a.freight?.pace||x.freight?.carry!==a.freight?.carry||
        (x.freight?.speedResidue||0)!==(a.freight?.speedResidue||0)||(x.freight?.serviceResidue||0)!==(a.freight?.serviceResidue||0)||
        x.freight?.airLane!==a.freight?.airLane||x.freight?.roof!==a.freight?.roof))stateError('shipment lines');
  }
  const queued=shipments(orders).filter(row=>row.freight?.queue);
  if(new Set(queued.map(row=>row.freight.queue)).size!==queued.length)stateError('freight queue');
  const result={v:VERSION,tier:raw.tier,seq:raw.seq,stock,orders};
  if(raw.returns!==undefined){
   if(!Array.isArray(raw.returns)||raw.returns.length>MAX_PENDING)stateError('returns');
   const returns=raw.returns.map(row=>{
    const seq=typeof row?.id==='string'?Number(row.id.slice(6)):0;
    if(!n(seq,1,raw.seq)||row.id!==bySeq(seq)||seen.has(row.id)||!n(row.ms,0,returnMs-1))stateError('return');
    if(row.speedResidue!==undefined&&!n(row.speedResidue,0,9))stateError('return residue');
    seen.add(row.id);return {id:row.id,ms:row.ms,...(row.speedResidue?{speedResidue:row.speedResidue}:{})};
   });
   if(returns.length)result.returns=returns;
  }
  if(raw.psy!==undefined)result.psy=readPsy(raw.psy,raw.tier,receipts);
  else if(receipts?.some(r=>/^psy-[123]$/.test(r?.kind)&&r.type==='charge'))stateError('psy missing');
  const legacy={unload:(result.psy?.level||0)>=2,speed:(result.psy?.level||0)>=3};
  if(raw.upgrades!==undefined&&(!obj(raw.upgrades)||typeof raw.upgrades.unload!=='boolean'||typeof raw.upgrades.speed!=='boolean'))stateError('upgrade shape');
  const upgrades=raw.upgrades??legacy;
  for(const key of ['unload','speed']){
   if(legacy[key]&&!upgrades[key])stateError('legacy upgrade');
   if(receipts!==undefined){
    const rows=receipts.filter(r=>r?.kind==='depot-'+key&&r.id==='depot:'+key);
    const paid=rows.filter(r=>r.type==='charge'&&r.amount===-upgradeCosts[key]).length===1&&!rows.some(r=>r.type==='refund');
    if(rows.length&&!paid||upgrades[key]&&!legacy[key]&&!paid||paid&&!upgrades[key])stateError('upgrade receipt');
   }
  }
  result.upgrades={unload:upgrades.unload,speed:upgrades.speed};
  if(metrics(result).free<0)stateError('capacity');
  return result;
 }
 function baseQuote(sku,vendor,packs,route){
  const p=products[sku],v=vendors[vendor];
  const travelMs=route===cityRoute?cityTerms(vendor).travelMs:v.travelMs;
  return {sku,vendor,packs,qty:p.pack*packs,cost:Math.ceil(p.packCost*packs*v.rate/100),etaMs:travelMs,travelMs,...(route===cityRoute?{route}: {})};
 }
 function quote(state,sku,vendor,packs,route){
  if(!skuExists(sku))return fail('sku');
  if(!vendorExists(vendor))return fail('vendor');
  if(state.tier<vendorTier[vendor])return fail('vendor-locked');
  if(!n(packs,1,tiers.at(-1).capacity))return fail('quantity');
  if(route!==undefined&&route!==cityRoute)return fail("route");
  const q=baseQuote(sku,vendor,packs,route);
  if(q.qty>metrics(state).free)return fail('capacity');
  if(state.orders.length>=MAX_PENDING)return fail('dispatch');
  return {ok:true,...q};
 }
 // Counter levels include all outlets. Do not reorder products being
 // delivered or already held in the storeroom.
 function low(state,catalog,pads){
  return keys.filter(k=>pads?.[products[k].station]&&catalog[k]?.stock<=Math.max(2,Math.floor(products[k].pack/2))
    &&!state.stock[k]&&!state.orders.some(o=>o.sku===k));
 }
 function basket(state,items,vendor,packs,route){
  if(!Array.isArray(items)||!items.length||items.length>keys.length||new Set(items).size!==items.length)return fail('items');
  let cost=0,qty=0,etaMs=0;
  for(const key of items){
   const q=quote(state,key,vendor,packs,route);
   if(!q.ok)return q;
   cost+=q.cost;qty+=q.qty;etaMs=q.etaMs;
  }
  const reason=qty>metrics(state).free?'capacity':state.orders.length+items.length>MAX_PENDING?'dispatch':'';
  return {ok:!reason,reason,cost,qty,etaMs,token:[vendor,packs,state.seq,items.join(','),cost].join(':')};
 }
 // One confirmation owns a shipment. Per-SKU IDs stay authoritative in the
 // ledger, storage and old saves; coincident standalone purchases never merge.
 function orderBasket(state,{items,vendor,packs,token,started=false,cash=0,route}={}){
  if(started)return fail('started');
  const q=basket(state,items,vendor,packs,route);
  if(!q.ok)return q;
  if(q.token!==token)return fail('stale');
  if(cash!==Infinity&&!n(cash,q.cost,Number.MAX_SAFE_INTEGER))return fail('cash');
  if(state.seq+items.length>MAX_SEQ)return fail('sequence');
  const id=bySeq(state.seq+1),lines=[],charges=[];
  let next=state,left=cash;
  for(const sku of items){
   const p=order(next,{sku,vendor,packs,cash:left,route});
   if(!p.ok)return p;
   charges.push(p.charge);left-=p.charge.cost;next=p.state;
   lines.push(items.length>1?{...p.order,shipmentId:id}:p.order);
  }
  return {ok:true,state:copy(next,{orders:[...state.orders,...lines]}),charges,id,qty:q.qty,cost:q.cost,etaMs:q.etaMs};
 }
 function shipments(rows){
  const groups=new Map();
  for(const row of rows||[]){
   const key=row.shipmentId??row.id;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  return Array.from(groups,([id,lines])=>{
   if(lines.length===1)return lines[0];
   const first=lines.find(x=>x.id===id)||lines[0];
   return {...first,id,qty:lines.reduce((s,o)=>s+o.qty,0),cost:lines.reduce((s,o)=>s+o.cost,0),cargo:lines.map(({sku,qty})=>({sku,qty}))};
  });
 }
 function order(state,{sku,vendor,packs,started=false,cash=0,route}={}){
  if(started)return fail('started');
  const q=quote(state,sku,vendor,packs,route);
  if(!q.ok)return q;
  if(cash!==Infinity&&!n(cash,q.cost,Number.MAX_SAFE_INTEGER))return fail('cash');
  if(state.seq>=MAX_SEQ)return fail('sequence');
  const {ok,...terms}=q,seq=state.seq+1,id=bySeq(seq);
  const placed={id,...terms};
  return {ok:true,state:copy(state,{seq,orders:[...state.orders,placed]}),charge:{kind:'depot-order',id,cost:q.cost},order:placed};
 }
 function expand(state,{cash=0}={}){
  const next=tiers[state.tier+1];
  if(!next)return fail('max-tier');
  if(cash!==Infinity&&!n(cash,next.cost,Number.MAX_SAFE_INTEGER))return fail('cash');
  return {ok:true,state:copy(state,{tier:next.tier}),charge:{kind:'depot-expand',id:'depot-tier:'+next.tier,cost:next.cost}};
 }
 // Psy saves contain the player's physical allocation and an independently
 // calculated total-stock threshold. Incoming order lines are already reserved.
 const PSY_RESERVE_MAX=100000000;
 function readPsy(raw,tier,receipts){
  if(!obj(raw)||![1,2].includes(raw.v)||!n(raw.level,1,3)||tier<3||typeof raw.enabled!=='boolean'||
     !n(raw.rev,0,MAX_SEQ))stateError('psy shape');
  if(raw.v===2&&(raw.reserve!==null&&!n(raw.reserve,0,PSY_RESERVE_MAX)||raw.enabled!==(raw.reserve!==null)))stateError('psy reserve');
  if(raw.v===1&&(!n(raw.turn,0,MAX_SEQ)||!obj(raw.items)||Object.keys(raw.items).length!==keys.length))stateError('psy shape');
  if(receipts!==undefined){
   for(let i=1;i<=raw.level;i++){
    const rows=receipts.filter(r=>r?.kind==='psy-'+i&&r.id==='psy:'+i);
    if(rows.filter(r=>r.type==='charge'&&(r.amount===-psyCosts[i]||(i===1&&r.amount===-50000))).length!==1||rows.some(r=>r.type==='refund'))stateError('psy receipt');
   }
  }
  if(raw.v===2)return {v:2,level:raw.level,enabled:raw.enabled,rev:raw.rev,reserve:raw.reserve};
  let total=0;const items={};
  for(const k of keys){
   const a=raw.items[k];
   if(!obj(a)||!n(a.quota,0,tiers[tier].capacity)||!n(a.target,0,a.quota+products[k].capacity)||
      !n(a.low,0,a.target)||!vendorExists(a.vendor)||vendorTier[a.vendor]>tier||!n(a.packs,1,3)||
      typeof a.cycle!=='boolean'||a.review!==undefined&&typeof a.review!=='boolean'||!n(a.ticket,0,raw.turn)||a.cycle&&!a.ticket||!a.cycle&&a.ticket)stateError('psy item');
   total+=a.quota;items[k]={quota:a.quota,low:a.low,target:a.target,vendor:'express',packs:a.packs,cycle:a.cycle,ticket:a.ticket,review:a.review===true||a.vendor!=='express'};
  }
  if(total>tiers[tier].capacity)stateError('psy allocation');
  const active=keys.filter(k=>items[k].cycle).map(k=>items[k].ticket);
  if(new Set(active).size!==active.length)stateError('psy fairness');
  // Legacy configuration never authorized a global reserve. Hold only new
  // automatic purchases until the owner confirms it. Paid orders, receipts and
  // inherited upgrades remain untouched.
  return {v:2,level:raw.level,enabled:false,rev:raw.rev,reserve:null};
 }
 function psyBuy(state,{cash=0,bosque=false,pista=false}={}){
  if(state.psy)return fail('max-level');
  if(state.tier<3)return fail('psy-locked');
  if(bosque!==true||pista!==true)return fail('psy-bosque');
  const level=1,cost=psyCosts[1];
  if(!cost)return fail('max-level');
  if(cash!==Infinity&&!n(cash,cost,Number.MAX_SAFE_INTEGER))return fail('cash');
  const psy={v:2,level,enabled:false,rev:0,reserve:null};
  return {ok:true,state:copy(state,{psy}),charge:{kind:'psy-'+level,id:'psy:'+level,cost}};
 }
 function upgradeBuy(state,key,{cash=0}={}){
  if(!own(upgradeCosts,key))return fail('upgrade');
  const current=bonuses(state),cost=upgradeCosts[key];
  if(current[key])return fail('max-level');
  if(cash!==Infinity&&!n(cash,cost,Number.MAX_SAFE_INTEGER))return fail('cash');
  return {ok:true,state:copy(state,{upgrades:{...current,[key]:true}}),
   charge:{kind:'depot-'+key,id:'depot:'+key,cost}};
 }
 function psyConfigure(state,draft,rev){
  const old=state.psy;
  if(!old||rev!==old.rev||!obj(draft))return fail('stale');
  if(old.rev>=MAX_SEQ)return fail('sequence');
  if(!n(draft.reserve,0,PSY_RESERVE_MAX))return fail('config');
  return {ok:true,state:copy(state,{psy:{v:2,level:old.level,enabled:true,rev:old.rev+1,reserve:draft.reserve}})};
 }
 // The existing menu shelf is shared by service units. Size the safety stock
 // by installed units and available depot capacity, with whole lots only.
 // Orders already paid reserve physical space and count towards the target.
 function psyStatus(state,catalog,stations=null){
  if(!state.psy)return {};
  const count=k=>stations===null?1:(stations[products[k].station]===true?1:
    n(stations[products[k].station],1,3)?stations[products[k].station]:0);
  const weight=k=>products[k].capacity*count(k);
  const sum=keys.reduce((n,k)=>n+weight(k),0);
  return Object.fromEntries(keys.map(k=>{
   const p=products[k],units=count(k),incoming=state.orders.filter(o=>o.sku===k).reduce((s,o)=>s+o.qty,0);
   const physical=state.stock[k],shelf=catalog[k]?.stock||0,total=physical+shelf+incoming;
   const quota=units&&sum?Math.floor(tiers[state.tier].capacity*weight(k)/sum/p.pack)*p.pack:0;
   const buffer=Math.min(quota,Math.ceil(p.capacity*units/p.pack)*p.pack);
   return [k,{physical,shelf,incoming,total,units,target:units?p.capacity+buffer:0,buffer,
     freeQuota:Math.max(0,buffer-physical-incoming)}];
  }));
 }
 function psyStep(state,{catalog={},cash=0,ready={},stations=null,route=cityRoute}={}){
  const p=state.psy;
  if(!p?.enabled||!n(p.reserve,0,PSY_RESERVE_MAX)||cash!==Infinity&&(!n(cash,0,PSY_RESERVE_MAX)||cash<=p.reserve)||ready.express!==true)
   return {state,changed:false};
  const available=cash-p.reserve,free=metrics(state).free;
  if(!free||state.orders.length>=MAX_PENDING)return {state,changed:false};
  const status=psyStatus(state,catalog,stations);
  // The most depleted product without incoming supplies comes first;
  // otherwise prioritize the lowest coverage. Stable ties rotate with seq.
  const urgency=k=>{const a=status[k];return a.physical+a.shelf<=products[k].pack&&a.incoming===0?1:0;};
  const rank=k=>(keys.indexOf(k)-state.seq%keys.length+keys.length)%keys.length;
  const eligible=keys.filter(k=>status[k].units&&status[k].target-status[k].total>=products[k].pack&&status[k].freeQuota>=products[k].pack)
    .sort((a,b)=>urgency(b)-urgency(a)||status[a].total/status[a].target-status[b].total/status[b].target||
      (status[a].physical+status[a].shelf)/products[a].capacity-(status[b].physical+status[b].shelf)/products[b].capacity||rank(a)-rank(b));
  for(const k of eligible){
   const st=status[k],pack=products[k].pack;
   const max=Math.min(3,Math.floor((st.target-st.total)/pack),Math.floor(st.freeQuota/pack),Math.floor(free/pack));
   for(let packs=max;packs>=1;packs--){
    const plan=order(state,{sku:k,vendor:'express',packs,cash:available,route});
    if(plan.ok)return {...plan,changed:true};
   }
  }
  return {state,changed:false};
 }
 function advance(state,ms,waiting){
  if(!n(ms,0,Number.MAX_SAFE_INTEGER))stateError('clock');
  if(!ms||!state.orders.length)return {state,arrivals:[]};
  let stock=state.stock;
  const arrivals=[],orders=[];
  for(const row of state.orders){
   if(row.etaMs>ms){orders.push({...row,etaMs:row.etaMs-ms});continue;}
   // Pending stock remains reserved until this blocked shipment can unload.
   // Keep positive ETA for v1 saves and progress the separate waiting clock.
   if(waiting?.has(row.shipmentId??row.id)&&!(row.route===cityRoute&&row.vendor==='express')){
    const bayWaitMs=Math.min(Number.MAX_SAFE_INTEGER-row.travelMs,(row.bayWaitMs||0)+ms-row.etaMs+1);
    orders.push({...row,etaMs:1,bayWaitMs});continue;
   }
   if(stock===state.stock)stock={...stock};
   stock[row.sku]+=row.qty;arrivals.push({...row,etaMs:0});
  }
  arrivals.sort((a,b)=>state.orders.find(x=>x.id===a.id).etaMs-state.orders.find(x=>x.id===b.id).etaMs||
                            Number(a.id.slice(6))-Number(b.id.slice(6)));
  return {state:copy(state,{stock,orders}),arrivals};
 }
 // The physical simulation supplies completed shipment IDs in service order.
 function advanceFreight(state,ms,progress,completed){
  if(!n(ms,0,Number.MAX_SAFE_INTEGER))stateError('clock');
  if(!ms||!state.orders.length)return {state,arrivals:[]};
  const arrivals=[],orders=[],total={...state.stock},delivered=new Set(completed),lines=new Map();
  for(const row of state.orders){
   const id=row.shipmentId??row.id;
   if(delivered.has(id)){
    if(!lines.has(id))lines.set(id,[]);
    lines.get(id).push({...row,etaMs:0});
    total[row.sku]+=row.qty;
   }else{
    const {bayWaitMs,...terms}=row;
    orders.push({...terms,etaMs:Math.max(1,row.etaMs-ms),freight:progress.get(id)});
   }
  }
  for(const id of completed)arrivals.push(...lines.get(id));
  return {state:copy(state,{orders,stock:arrivals.length?total:state.stock}),arrivals};
 }
 function take(state,sku,maxQty){
  if(!skuExists(sku)||!n(maxQty,0,Number.MAX_SAFE_INTEGER))return {state,qty:0};
  const qty=Math.min(maxQty,state.stock[sku]);
  if(!qty)return {state,qty};
  return {state:copy(state,{stock:{...state.stock,[sku]:state.stock[sku]-qty}}),qty};
 }
 function view(state,route){
  return {tier:state.tier,...metrics(state),stock:{...state.stock},orders:state.orders.map(x=>({...x})),vendors:route===cityRoute?Object.fromEntries(Object.entries(vendors).map(([id,v])=>[id,{...v,travelMs:cityTerms(id).travelMs}])):vendors,
   psy:state.psy,upgrades:bonuses(state),upgradeCosts,shipments:shipments(state.orders).map(row=>row.freight&&row.etaMs===1?{...row,bayWaitMs:1}:row),seq:state.seq,next:tiers[state.tier+1]||null,codes,maxPending:MAX_PENDING,label:tiers[state.tier].label};
 }
 return Object.freeze({VERSION,cityRoute,cityTerms,returnMs,psyCosts,upgradeCosts,bonuses,upgradeBuy,vendorTier,psyBuy,psyConfigure,psyStatus,psyStep,create,quote,low,basket,orderBasket,shipments,order,expand,advance,advanceFreight,take,view,vendors,tiers,codes,products,maxPending:MAX_PENDING});
});

