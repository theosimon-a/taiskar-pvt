/* Staging-only native rave campaign transition. No DOM, audio or storage I/O. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_CAMPAIGN=api;
})(globalThis,()=>{
 'use strict';
 const FORMAT='PVT_RAVE_PROFILE/1';
 const VERSION=1, MAX_NIGHT=1000000;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,24}$/.test(x);
 function fail(code){
  const e=Error(code);
  e.code=code;
  throw e;
 }
 function base(profile){
  if(!object(profile)||profile.format!==FORMAT||!object(profile.ledger)||
     !Array.isArray(profile.gear)||!Array.isArray(profile.subIds)||!object(profile.run))
   fail('campaign-profile');
  if(profile.ledger.sandbox!==undefined&&(profile.ledger.sandbox!==true||profile.campaign!==undefined&&profile.campaign.play?.mode!=='sandbox'))fail('sandbox-ledger-mode');
 }
 function stamp(profile){
  base(profile);
  const c=profile.campaign;
  if(!object(c)||c.version!==VERSION||!token(c.id)||
     !Number.isSafeInteger(c.night)||c.night<1||c.night>MAX_NIGHT||
     !Number.isSafeInteger(c.revision)||c.revision<0)
   fail('campaign-stamp');
  return c;
 }
 const id=c=>c.id+':'+c.night;
 function checkpoint(profile){
  const c=stamp(profile);
  return Object.freeze({nightId:id(c),revision:c.revision});
 }
 function initialize(profile,campaignId){
  base(profile);
  if(profile.campaign!==undefined){
   stamp(profile);
   return clone(profile);
  }
  if(!token(campaignId))fail('campaign-id');
  return {...clone(profile),campaign:{version:VERSION,id:campaignId,night:1,revision:0}};
 }
 function assertCurrent(profile,expected){
  const current=checkpoint(profile);
  if(!object(expected)||current.nightId!==expected.nightId||current.revision!==expected.revision)
   fail('stale-campaign');
  return current;
 }
 function routeSession(profile,writerEpoch){
  if(!token(writerEpoch))fail('writer-epoch');
  // New epoch on cold open; new stable night identity after an explicit advance.
  return 'r:'+checkpoint(profile).nightId+':'+writerEpoch;
 }
 function acceptsVisitor(profile,writerEpoch,visitorId){
  const prefix=routeSession(profile,writerEpoch)+':';
  return typeof visitorId==='string'&&visitorId.startsWith(prefix)&&
   /^[1-9][0-9]{0,9}$/.test(visitorId.slice(prefix.length));
 }
 function advanceNight(profile,{expected,Operations,Ledger,operationOptions={},loadKeys=[],allowRecovery=false}={}){
  const from=assertCurrent(profile,expected), oldCampaign=stamp(profile), previousRun=profile.run;
  if(oldCampaign.night>=MAX_NIGHT||oldCampaign.revision===Number.MAX_SAFE_INTEGER)fail('campaign-limit');
  if(typeof Operations?.create!=='function'||typeof Ledger?.create!=='function'||
     !object(operationOptions)||!Array.isArray(loadKeys))
   fail('campaign-dependencies');
  const resume=previousRun.operations;
  const recovery=allowRecovery&&['failed-hype','closed-empty','failed-insolvent'].includes(resume?.outcome);
  if(!object(resume)||!recovery&&resume.outcome!=='won')fail('night-not-won');
  if(resume.pending!==null||previousRun.preflightFuel!=null)fail('unsettled-fuel');
  if(resume.elapsedMs!==previousRun.elapsedMs||!recovery&&resume.elapsedMs!==resume.nightMs||
     Math.floor(resume.fuelUnits/1000)!==previousRun.fuelMl||
     resume.generatorWatts!==previousRun.generatorWatts)
   fail('closing-state-mismatch');
  // Verify the terminal witness and every V2 transaction before cloning the
  // authoritative envelope. The helper never auto-refunds or replays a debit.
  Ledger.create(profile.ledger);
  const settings={...operationOptions,nightMs:operationOptions.nightMs??resume.nightMs,
   fuelMl:previousRun.fuelMl,elapsedMs:0,generatorWatts:previousRun.generatorWatts};
  delete settings.resume;
  const previous=Operations.create({...settings,resume}).exportState();
  if(previous.started!==true||!recovery&&(previous.servedCrowd!==true||
     previous.liveMs<=0||previous.outcome!=='won'))fail('night-not-won');
  const initial=Operations.create(settings).exportState();
  // Keep the millilitre fraction and sticky breaker latch. Hype, phase,
  // audience, and delivery event clocks are per-night and start clean.
  const operations=Operations.create({...settings,
   resume:{...initial,fuelUnits:previous.fuelUnits,tripped:previous.tripped}});
  operations.setLoad(loadKeys);
  if(previous.tripped&&!operations.snapshot().tripped)fail('closing-breaker-mismatch');
  const next=clone(profile);
  next.campaign={...oldCampaign,night:oldCampaign.night+1,revision:oldCampaign.revision+1,
   lastClosed:{nightId:from.nightId,outcome:previous.outcome,elapsedMs:previous.elapsedMs}};
  next.run={...next.run,elapsedMs:0,
   fuelMl:Math.floor(previous.fuelUnits/1000),generatorWatts:previous.generatorWatts,
   operations:operations.exportState()};
  delete next.run.flow;
  delete next.run.reputationRoad;
  delete next.run.crewUntil;
  return {from,to:checkpoint(next),profile:next,operations,autoplay:false,
   requiresPreflightFuel:previous.fuelUnits===0};
 }
 // Mounting-window price: R$5/L, rounded up to whole in-game reais.
 function setupQuote(op,choice="pack"){
  const units=op.fuelUnits??Math.round(op.fuelMl*1000), free=Math.max(0,op.capMl*1000-units);
  const fill=choice==="fill";
  const packs=choice==='pack'?1:choice;
  if(!fill&&![1,2,3].includes(packs))fail('opening-invalid-order');
  const fuelUnits=fill?free:10000000*packs, room=fuelUnits>0&&fuelUnits<=free;
  return {setup:true,ready:true,room,cents:Math.ceil(fuelUnits/200000)*100,centsPerL:500,
    fuelMl:fuelUnits/1000,fuelUnits,etaMs:fill?Math.min(15000,9000+Math.ceil(fuelUnits/10000000)*1000):9000+(packs-1)*1000};
 }
 function openingFuel(profile,opts={},elapsedMs){
  const {expected,Operations,Ledger,operationOptions={},loadKeys=[]}=opts;
  const from=assertCurrent(profile,expected), old=stamp(profile);
  if(old.revision===Number.MAX_SAFE_INTEGER)fail('campaign-limit');
  const resume=profile.run.operations,source=profile.run.preflightFuel;
  const overlap=opts.startConcurrent===true,tagged=source?.playOpeningUnits!==undefined;
  if(!resume||resume.outcome||resume.pending!==null||
     (resume.started||resume.elapsedMs!==0)&&!(tagged&&resume.started&&elapsedMs!==undefined)||
     overlap&&(!source||tagged||resume.started||elapsedMs===undefined)||
     Math.floor(resume.fuelUnits/1000)!==profile.run.fuelMl||
     resume.generatorWatts!==profile.run.generatorWatts)fail('opening-tank-not-dry');
  const settings={...operationOptions,nightMs:operationOptions.nightMs??resume.nightMs,
   fuelMl:profile.run.fuelMl,elapsedMs:0,generatorWatts:resume.generatorWatts,resume};
  let operations=Operations.create(settings);
  operations.setLoad(loadKeys);
  const ledger=Ledger.create(profile.ledger);
  const choice=source?.choice??opts.purchase, legacy=choice===undefined;
  if(!legacy&&!["fill","pack",1,2,3].includes(choice))fail("opening-invalid-order");
  const cap=operations.snapshot().capMl;
  const openingUnits=tagged?source.playOpeningUnits:resume.fuelUnits;
  if(!Number.isSafeInteger(openingUnits)||openingUnits<resume.fuelUnits||openingUnits>cap*1000||
     !resume.started&&openingUnits!==resume.fuelUnits)fail('opening-tank-capacity');
  const quote=legacy?Operations.quoteDelivery(1,0,settings):setupQuote({fuelUnits:openingUnits,capMl:cap},choice);
  if(legacy&&openingUnits!==0||!legacy&&!quote.room||
     resume.fuelUnits+(legacy?quote.fuelMl*1000:quote.fuelUnits)>cap*1000)fail('opening-tank-capacity');
  const revision=source?.orderedAt??old.revision;
  if(!legacy&&(!Number.isSafeInteger(revision)||revision<0||source&&revision>=old.revision))fail("opening-fuel-not-paid");
  const id="opening-fuel:"+from.nightId+(legacy?"":":"+revision);
  let delivered=false, pending;
  if(elapsedMs===undefined){
   if(source!=null)fail('opening-fuel-ordered');
   if(!ledger.charge('fuel',quote.cents/100,id).ok)fail('opening-fuel-cash');
   pending={version:VERSION,id,cents:quote.cents,fuelMl:quote.fuelMl,remainingMs:quote.etaMs,...(legacy?{}:{choice,orderedAt:revision,fuelUnits:quote.fuelUnits})};
  }else{
   if(!Number.isSafeInteger(elapsedMs)||elapsedMs<(overlap?0:1)||elapsedMs>1000)fail('opening-fuel-time-step');
   const rows=ledger.receipts(), paid=rows.some(r=>r.type==='charge'&&r.kind==='fuel'&&r.id===id&&r.amount===-quote.cents/100)&&
    !rows.some(r=>r.type==='refund'&&r.kind==='fuel'&&r.id===id);
   if(!source||source.version!==VERSION||source.id!==id||source.cents!==quote.cents||
      source.fuelMl!==quote.fuelMl||!legacy&&source.fuelUnits!==quote.fuelUnits||!Number.isSafeInteger(source.remainingMs)||
      source.remainingMs<1||source.remainingMs>quote.etaMs||!paid)fail('opening-fuel-not-paid');
   const remainingMs=Math.max(0,source.remainingMs-elapsedMs);
   if(remainingMs)pending={...source,remainingMs,...(overlap?{playOpeningUnits:openingUnits}:{})};
   else{
    operations=Operations.create({...settings,resume:{...resume,fuelUnits:resume.fuelUnits+(legacy?quote.fuelMl*1000:quote.fuelUnits)}});
    operations.setLoad(loadKeys);
    delivered=true;
   }
  }
  const next=clone(profile);
  next.campaign.revision++;
  next.ledger=ledger.exportProfile();
  next.run.operations=operations.exportState();
  next.run.fuelMl=Math.floor(next.run.operations.fuelUnits/1000);
  if(pending)next.run.preflightFuel=pending;
  else delete next.run.preflightFuel;
  return {profile:next,from,to:checkpoint(next),ledger,operations,delivered,autoplay:false};
 }
 // Undefined elapsedMs: explicit prepurchase. Bounded elapsedMs: countdown only, never burn or Play.
 // startConcurrent can pin the tank before the first real Play; it revalidates the same escrow.
 return Object.freeze({VERSION,initialize,checkpoint,assertCurrent,routeSession,acceptsVisitor,advanceNight,openingFuel,setupQuote});
});
