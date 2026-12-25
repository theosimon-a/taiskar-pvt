/* Exact night archive: service contribution and cash flow are distinct. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./pvt_rave_campaign.js'),require('./catalogo.js'),require('./pvt_rave_workshop.js'),()=>require('./pvt_rave_build.js'));
 else root.PVT_RAVE_CAMPAIGN_LEDGER=factory(root.PVT_RAVE_CAMPAIGN,root.PVT_RAVE_CATALOG,root.PVT_RAVE_WORKSHOP,()=>root.PVT_RAVE_BUILD);
})(globalThis,(C,Catalog,W,getBuild)=>{
 'use strict';
 const REV=1;
 const pins=new Set(['psy-1','psy-2','psy-3','depot-unload','depot-speed','bosque-stage','bosque-pa','bosque-grid','bosque-grid-large','land-1','land-2','land-3','land-4','venue-stage','generator-upgrade','bar-cooler','gate-scanner','stage-canopy','stage-canopy-fluxo','stage-canopy-ion','stage-canopy-eclipse','stage-canopy-prisma','generator-eco',
  'office-film','office-film-coral','office-film-lua',
  'stage-lights','stage-laser','stage-vj','stage-fog-machine','food-upgrade','wc-expansion',...W.laserPoints.map(p=>p.kind),
  'generator-tour','generator-grid','generator-twin','generator-plant','bar-draft','gate-fast','stage-screen','art-aster','art-vitral','art-obsidiana','stage-templo','stage-cicatriz','stage-recife',
  ...['2','3'].flatMap(n=>['bar-cooler-bar'+n,'bar-draft-bar'+n,'food-upgrade-food'+n,'wc-expansion-wc'+n])]);
 const D=globalThis.PVT_RAVE_DEPOT;
 const maxDeliveries=D?.maxPending||8;
 const unitKinds=new Set(Catalog.items.flatMap(i=>['sub','mid','high','top','array'].includes(i.role)?[i.kind,'bosque-unit-'+i.sku]:[i.kind]));
 const temporaryKinds=new Set(['fuel','bosque-fuel','crew-shift','cleaning-shift','night-promo','office-board','circus-act','depot-order']);
 const temporaryCharge=kind=>temporaryKinds.has(kind);
 // Paid furnishings retain their unique installed or stored slot in the next period.
 // Resolve Build lazily: campaign ledger loads earlier than the construction catalogue.
 const decoration=kind=>typeof kind==='string'&&kind.startsWith('decor-')&&getBuild()?.table[kind]?.decor!==undefined;
 const durable=kind=>kind==='camping-land'||kind==='festival-permit'||/^build-(?:gate|stage|generator|office|circus|depot|(?:wc|food|bar)[23]?)$/.test(kind)||pins.has(kind)||unitKinds.has(kind)||kind==='depot-expand'||decoration(kind);
 const carryable=kind=>durable(kind)||kind==='depot-order';
 const durableId=row=>unitKinds.has(row.kind)||row.kind==='depot-order'||row.kind==='depot-expand'?indexKey(row):row.kind;
 const safe=(v,name)=>{if(!Number.isSafeInteger(v))throw Error(name);return v;};
 const copy=x=>JSON.parse(JSON.stringify(x));
 const indexKey=r=>r.kind+':'+r.id;
 const json=JSON.stringify;
 const original=Object.freeze(['receipts','tickets','barSales','water','drinks','entryR','barR','incomeR','spentR','netR']);
 const serviceKeys=Object.freeze(['barUnits','waterUnits','drinkUnits','isotonicUnits','barCostR',
  'foodSales','foodUnits','mealUnits','veggieUnits','foodR','foodCostR','supplierR']);
 const statsKeys=[...original,...serviceKeys,'campR','campSales','campCents','campPairs','campDiscount'];
 const totals0=()=>Object.fromEntries(statsKeys.map(k=>[k,0]));
 const add=(a,b)=>Object.fromEntries(statsKeys.map(k=>[k,safe(a[k]+b[k],k)]));
 function normalize(t){
  if(!t||original.some(k=>!Number.isSafeInteger(t[k])||k!=='netR'&&t[k]<0)||
     t.netR!==t.incomeR-t.spentR||t.barSales!==t.water+t.drinks)throw Error('invalid-campaign-totals');
  const row=Object.fromEntries(original.map(k=>[k,t[k]]));
  for(const key of ['campR','campSales','campCents','campPairs','campDiscount']){
    row[key]=t[key]===undefined?0:safe(t[key],key);
    if(row[key]<0)throw Error('invalid-camping-totals');
  }
  if(row.campSales>row.tickets||row.campPairs*2>row.campSales||
     row.campDiscount<row.campPairs*24||row.campDiscount>row.campPairs*240||row.campDiscount%6||
     (row.campCents+row.campDiscount)%200||
     row.campCents+row.campDiscount<400*row.campSales||row.campCents+row.campDiscount>4000*row.campSales||
     Math.abs(row.campR*100-row.campCents)>99*row.campPairs||
     row.campR+row.barR+row.entryR>row.incomeR)throw Error('invalid-camping-totals');
  if(!serviceKeys.some(k=>Object.prototype.hasOwnProperty.call(t,k))){
   return {...totals0(),...row,barUnits:t.barSales,waterUnits:t.water,drinkUnits:t.drinks,
    barCostR:safe(t.water*2+t.drinks*6,'legacy bar cost')};
  }
  if(serviceKeys.some(k=>!Number.isSafeInteger(t[k])||t[k]<0)||
     t.barUnits!==t.waterUnits+t.drinkUnits+t.isotonicUnits||t.barUnits<t.barSales||
     t.foodUnits!==t.mealUnits+t.veggieUnits||t.foodUnits<t.foodSales||
     t.barCostR!==t.waterUnits*2+t.drinkUnits*6+t.isotonicUnits*5||
     t.foodCostR!==t.mealUnits*10+t.veggieUnits*9||
     t.barCostR>t.barR||t.foodCostR>t.foodR||t.entryR+t.barR+t.foodR+row.campR>t.incomeR||
     t.supplierR>t.spentR)throw Error('invalid-service-totals');
  return {...row,...Object.fromEntries(serviceKeys.map(k=>[k,t[k]]))};
 }
 const combine=(a,b)=>add(normalize(a),normalize(b));
 function contributions(t){
  const n=normalize(t),bar=n.barR-n.barCostR,food=n.foodR-n.foodCostR;
  return {entry:n.entryR,bar,food,services:bar+food,...(n.campR?{camping:n.campR}:{}),total:n.entryR+bar+food+n.campR};
 }
 function tally(rows){
  const t=totals0();
  for(const r of rows){
   t.receipts++;
   if(r.kind==='entry'){t.tickets++;t.entryR+=r.amount;}
   if(r.kind==='camping'){
    t.campSales++;t.campR+=r.amount;t.campCents+=r.netCents;t.campDiscount+=r.discount;
    if(r.sharedWith)t.campPairs++;
   }
   if(r.kind==='bar'){
    t.barSales++;t.barR+=r.amount;
    const water=r.items?r.items.water||0:Number(r.product==='water');
    const drink=r.items?r.items.drink||0:Number(r.product!=='water');
    const isotonic=r.items?.isotonic||0;
    t[water&&!drink&&!isotonic?'water':'drinks']++;
    t.barUnits+=water+drink+isotonic;t.waterUnits+=water;t.drinkUnits+=drink;t.isotonicUnits+=isotonic;
    t.barCostR+=water*2+drink*6+isotonic*5;
   }
   if(r.kind==='food'){
    const meal=r.items?.meal||0,veggie=r.items?.veggie||0;
    t.foodSales++;t.foodR+=r.amount;t.foodUnits+=meal+veggie;t.mealUnits+=meal;t.veggieUnits+=veggie;
    t.foodCostR+=meal*10+veggie*9;
   }
   if(r.kind==='restock-sku'||r.kind==='depot-order')t.supplierR-=r.amount;
   if(r.amount>0)t.incomeR+=r.amount;
   else t.spentR-=r.amount;
   t.netR+=r.amount;
  }
  return add(t,totals0());
 }
 // Measure the actual cash generated by operating the venue. Stock is
 // charged when ordered. Do not also subtract the menu's indicative margin.
 const financeKinds=new Set(['loan','project-loan','emergency-loan','repayment','critical-loan','critical-payment']);
 function statement(totals,rows,priorCredit=0){
  let investment=0,credit=safe(priorCredit,'credit-balance');
  for(const r of rows){
   if(durable(r.kind))investment+=r.amount;
   else if(financeKinds.has(r.kind))credit+=r.amount;
  }
  const trading=safe(totals.entryR+totals.barR+totals.foodR+(totals.campR||0),'turnover');
  const operating=safe(totals.netR-investment-credit,'operating-cash');
  return {trading,operating,expenses:trading-operating,investment,credit};
 }
 const matching=(a,b)=>statsKeys.every(k=>a?.[k]===b?.[k]);
 function history(profile){
  const h=profile.campaign.history;
  if(h===undefined)return {version:REV,throughNight:0,lastArchiveKey:null,openingCash:null,totals:totals0(),carry:[]};
  if(h?.version!==REV||!Number.isSafeInteger(h.throughNight)||h.throughNight<1||
     h.throughNight>=profile.campaign.night||typeof h.lastArchiveKey!=='string'||
     !Number.isSafeInteger(h.openingCash)||h.openingCash<0||!Array.isArray(h.carry)||
     h.carry.length>pins.size+Catalog.MAX+(globalThis.PVT_RAVE_BOSQUE?.maxUnits??14)+4+maxDeliveries+16+(getBuild()?.decorIds.length??0))
   throw Error('invalid-campaign-history');
  return {...h,totals:normalize(h.totals)};
 }
 function liveRows(profile,h){
  const rows=profile.ledger.receipts;
  if(!Array.isArray(rows)||rows.length<h.carry.length)throw Error('campaign-carry-missing');
  for(let i=0;i<h.carry.length;i++){
   const a=rows[i],b=h.carry[i];
   if(a.type!=='charge'||!carryable(a.kind)||a.kind!==b.kind||a.id!==b.id||a.amount!==b.amount)
    throw Error('campaign-carry-mismatch');
  }
  return rows.slice(h.carry.length);
 }
 function totals(profile){
  C.checkpoint(profile);
  const h=history(profile),live=tally(liveRows(profile,h));
  return {all:add(h.totals,live),archived:{...h.totals},current:live};
 }
 function compactNight(source,opts){
  const next=C.advanceNight(source,opts);
  const h=history(source), fresh=liveRows(source,h);
  const delta=tally(fresh), agg=add(h.totals,delta);
  const cash=source.ledger.cash;
  const openingCash=h.openingCash??safe(cash-delta.netR,'opening-cash');
  const beforeNight=safe(openingCash+h.totals.netR,'opening-night-cash');
  if(openingCash<0||beforeNight+delta.netR!==cash)throw Error('closing-cash-mismatch');
  const rows=source.ledger.receipts;
  const refunds=new Set(rows.filter(r=>r.type==='refund').map(indexKey));
  const pendingDepot=new Set((source.run.depot?.orders||[]).map(row=>row.id));
  const foundPins=new Set();
  const keep=[];
  for(const row of rows){
   if(row.type!=='charge')continue;
   if(!temporaryCharge(row.kind)&&!durable(row.kind))throw Error('unclassified-external-charge');
   if(!(durable(row.kind)||row.kind==='depot-order'&&pendingDepot.has(row.id))||refunds.has(indexKey(row)))continue;
   const unit=durableId(row);
   if(foundPins.has(unit))throw Error('duplicate-durable-purchase');
   foundPins.add(unit);
   keep.push({...row,seq:keep.length+1});
  }
  const key=next.from.nightId+':r'+next.from.revision;
  const archive={
   version:REV,key,previousKey:h.lastArchiveKey,
   firstNight:h.throughNight+1,lastNight:source.campaign.night,
   firstGlobalSeq:h.totals.receipts+1,
   openingCash:beforeNight,closingCash:cash,totals:delta,receipts:copy(fresh)
  };
  next.profile.ledger={...next.profile.ledger,visitors:[],receipts:keep};
  next.profile.campaign.history={version:REV,throughNight:source.campaign.night,lastArchiveKey:key,
   openingCash,totals:agg,carry:keep.map(({kind,id,amount})=>({kind,id,amount}))};
  const ledger=opts.Ledger.create(next.profile.ledger);
  if(ledger.snapshot().cash!==cash)throw Error('compacted-cash-mismatch');
  return {...next,ledger,archive,sourceEnvelope:json(source)};
 }
 function auditChain(profile,readArchive){
  const h=history(profile), used=new Set();
  let key=h.lastArchiveKey, n=h.throughNight, nextGlobal=h.totals.receipts+1,
   cash=safe((h.openingCash??0)+h.totals.netR,'archive-balance'), sum=totals0();
  while(key!==null){
   if(used.has(key))throw Error('archive-cycle');
   used.add(key);
   const a=readArchive(key);
   if(!a||a.version!==REV||a.key!==key||a.lastNight!==n||a.closingCash!==cash||
      !Number.isSafeInteger(a.firstNight)||a.firstNight<1||a.firstNight>a.lastNight||
      !Array.isArray(a.receipts))throw Error('archive-chain');
   const current=tally(a.receipts);
   if(!matching(current,normalize(a.totals))||a.openingCash+current.netR!==cash||
      a.firstGlobalSeq+current.receipts!==nextGlobal)throw Error('archive-totals');
   sum=add(sum,current);
   cash=a.openingCash;n=a.firstNight-1;nextGlobal=a.firstGlobalSeq;key=a.previousKey;
  }
  if(n!==0||nextGlobal!==1||!matching(sum,h.totals)||cash!==(h.openingCash??0))
   throw Error('archive-summary');
  return {records:used.size,totals:sum};
 }
 // An archive is provisional until the current active envelope references its
 // key. Existing localStorage remains authoritative; never double-count a
 // dangling archive following a quota error or crash.
 async function commitCompactedNight(plan,{exclusive,readProfile,writeProfile,appendArchive}){
  if([exclusive,readProfile,writeProfile,appendArchive].some(x=>typeof x!=='function'))
   throw Error('campaign-writer-dependencies');
  const stillCurrent=()=>{
   const profile=readProfile();
   C.assertCurrent(profile,plan.from);
   if(json(profile)!==plan.sourceEnvelope)throw Error('campaign-source-changed');
  };
  return exclusive(async ()=>{
   stillCurrent();
   await appendArchive(copy(plan.archive)); // durable immutable insert-or-match
   stillCurrent();
   await writeProfile(copy(plan.profile)); // one envelope; only then bind new state
   return plan.to;
  });
 }
 // Optional IndexedDB implementation of the archive append contract. Caller
 // creates 'nightArchive' as an out-of-line-key store; this never opens a DB.
 function sameArchive(a,b){
  try {
   const {totals:aTot,...aOther}=a,{totals:bTot,...bOther}=b;
   return json(aOther)===json(bOther)&&matching(normalize(aTot),normalize(bTot));
  }catch(_){return false;}
 }
 function appendIndexedArchive(db,row,store='nightArchive'){
  return new Promise((resolve,reject)=>{
   let tx, failure;
   try{tx=db.transaction([store],'readwrite');}
   catch(error){reject(error);return;}
   tx.oncomplete=()=>resolve(row.key);
   tx.onabort=()=>reject(failure||tx.error||Error('archive-aborted'));
   try{
    const table=tx.objectStore(store),req=table.get(row.key);
    req.onsuccess=()=>{
     try{
      if(req.result===undefined)table.add(row,row.key);
      else if(!sameArchive(req.result,row))throw Error('archive-key-conflict');
     }catch(error){failure=error;tx.abort();}
    };
   }catch(error){failure=error;tx.abort();}
  });
 }
 return Object.freeze({durable,temporaryCharge,statement,tally,totals,compactNight,auditChain,commitCompactedNight,appendIndexedArchive,metrics:Object.freeze({normalize,combine,zero:totals0,contributions})});
});

/* ASTRA_QA_FOG_MACHINE_campaign_ledger */
