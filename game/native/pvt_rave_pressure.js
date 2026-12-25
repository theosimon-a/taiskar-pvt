/* Optional native Rave pressure helpers. Policy only: no ledger, routing, DOM or storage. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_PRESSURE=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const NIGHT_MS=600000;
 const PHASE=Object.freeze({
   warmup:Object.freeze({arrival:.78,heat:.95,waterBias:.06,fuelCost:.75}),
   peak:Object.freeze({arrival:1.27,heat:1.36,waterBias:.18,fuelCost:1}),
   dawn:Object.freeze({arrival:.62,heat:.83,waterBias:.12,fuelCost:1.75}),
   day:Object.freeze({arrival:.57,heat:1.18,waterBias:.25,fuelCost:.9}),
   afternoon:Object.freeze({arrival:.91,heat:1.02,waterBias:.14,fuelCost:.8125})
 });
 const MENU=Object.freeze({
   water:Object.freeze({referenceCents:500,relief:.68,hype:.32}),
   drink:Object.freeze({referenceCents:1400,relief:.38,hype:.55})
 });
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
 const valid=(v,min,max,name)=>{if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(name);return v;};
 const integer=(v,min,max,name)=>{if(!Number.isSafeInteger(v))throw new RangeError(name);return valid(v,min,max,name);};
 const phase=(k)=>{if(!Object.prototype.hasOwnProperty.call(PHASE,k))throw new RangeError('phase');return PHASE[k];};
 function hash(seed,id,salt){
  let h=(2166136261^seed^salt)>>>0;
  for(const c of id)h=Math.imul(h^c.codePointAt(0),16777619);
  h=Math.imul(h^(h>>>16),0x21f0aaad);
  h=Math.imul(h^(h>>>15),0x735a2d97);
  return ((h^(h>>>15))>>>0)/4294967296;
 }
 function createVisitor({id,seed=0}={}){
  if(typeof id!=='string'||id.length<1||id.length>80)throw new TypeError('visitor id');
  integer(seed,0,4294967295,'seed');
  return {id,thirst:.16+hash(seed,id,1)*.16,heatSensitivity:.81+hash(seed,id,2)*.39,
   drinkBias:hash(seed,id,3)*.55,
   patienceMs:17000+Math.floor(hash(seed,id,4)*14000),
   budgetCents:1000+Math.floor(hash(seed,id,5)*2100),
   restedMs:0,waitedMs:0,servings:0};
 }
 function updateVisitor(v,{dtMs,phaseId,soundTier=0,dancing=false,queued=false}){
  integer(dtMs,0,1000,'time step');integer(soundTier,0,4,'sound tier');
  const climate=phase(phaseId);
  // Short native dance cycle. Heat accelerates thirst only, never queue time.
  const heat=climate.heat*v.heatSensitivity*(dancing?(1+.07*soundTier):.62);
  const n=.000021*dtMs*heat;
  return {...v,thirst:clamp(v.thirst+n,0,1),restedMs:Math.max(0,v.restedMs-dtMs),
   waitedMs:queued?v.waitedMs+dtMs:0};
 }
 function patience(v,phaseId){
  const heat=phase(phaseId).heat;
  return Math.round(v.patienceMs*(1-v.thirst*.25)/(1+(heat-1)*.22));
 }
 function choose(v,{phaseId,menu,allowRepeat=true}){
  const climate=phase(phaseId);
  if(v.thirst<.48||v.restedMs>0||(!allowRepeat&&v.servings>0))return null;
  const choices=[];
  for(const id of ['water','drink']){
   const item=menu?.[id];
   if(!item||!Number.isSafeInteger(item.stock)||item.stock<=0||
      !Number.isSafeInteger(item.cents)||item.cents<0||item.cents>v.budgetCents)continue;
   const info=MENU[id],pricePressure=.46*item.cents/info.referenceCents;
   const score=(id==='water'?v.thirst*.77+climate.waterBias+(v.thirst>.72?.14:0):
                         v.drinkBias+v.thirst*.36+.16)-pricePressure;
   if(score>=-.08) choices.push({id,cents:item.cents,score});
  }
  return choices.sort((a,b)=>b.score-a.score)[0]??null;
 }
 // ONLY apply after the real ledger accepts this exact sale receipt for this visitor.
 function served(v,{id,cents}){
  if(!Object.prototype.hasOwnProperty.call(MENU,id))throw new RangeError('item');
  integer(cents,0,v.budgetCents,'sale cents');
  const item=MENU[id];
  return {visitor:{...v,thirst:Math.max(0,v.thirst-item.relief),budgetCents:v.budgetCents-cents,
    restedMs:12000,waitedMs:0,servings:v.servings+1},
    hypeDelta:item.hype+(v.thirst>=.82&&id==='water'?.22:0)};
 }
 function abandoned(v,{phaseId}){
  if(v.waitedMs<patience(v,phaseId))return {visitor:v,abandoned:false,hypeDelta:0};
  // Reset timer is required so callers cannot repeatedly penalize the same queue exit.
  return {visitor:{...v,restedMs:7000,waitedMs:0},abandoned:true,hypeDelta:-(.28+v.thirst*.31)};
 }
 function fuelForecast({fuelMl,burnMlPerSec,requestLeadMs=15000,pendingEtaMs=null}){
  valid(fuelMl,0,1000000,'fuel'); valid(burnMlPerSec,0,10000,'burn');
  integer(requestLeadMs,1000,120000,'lead');
  if(pendingEtaMs!==null)integer(pendingEtaMs,0,120000,'ETA');
  const remainingMs=burnMlPerSec>0?Math.floor(fuelMl/burnMlPerSec*1000):Infinity;
  const recommendedMs=requestLeadMs+Math.max(5000,Math.round(requestLeadMs*.33));
  const gapMs=pendingEtaMs===null?0:Math.max(0,pendingEtaMs-remainingMs);
  return {remainingMs,recommendedMs,gapMs,level:remainingMs===0?'dry':gapMs>0?'delivery-late':remainingMs<recommendedMs?'order-now':'stable'};
 }
 return Object.freeze({NIGHT_MS,PHASE,MENU,phase,createVisitor,updateVisitor,patience,choose,served,abandoned,fuelForecast});
});
