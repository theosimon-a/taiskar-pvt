/* Pure optional operating rules for the native Taiskar rave. Units: cents, ml, ms, W. */
(function(root,factory){
 const api=factory(typeof module==="object"&&module.exports?require("./pvt_rave_tycoon.js"):root.PVT_RAVE_TYCOON);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_OPERATIONS=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(TY){
 'use strict';
 const NIGHT=360000, CAP=60000, PACKAGE=10000;
 const SAVE_VERSION=1;
 const TERMINAL=new Set(['won','closed-empty','failed-hype','failed-insolvent']);
 const DEFAULT_WATTS=Object.freeze({base:2300,bar:950,sub:1900,array:1300,stage:1700});
 const PHASES=Object.freeze([
  Object.freeze({id:'warmup',label:'Aquecimento',fromHour:22,toHour:0,demand:.75,centsPerL:600}),
  Object.freeze({id:'peak',label:'Pico',fromHour:0,toHour:4,demand:1.25,centsPerL:800}),
  Object.freeze({id:'dawn',label:'Amanhecer',fromHour:4,toHour:7,demand:.55,centsPerL:1400})
 ]);
 const guard=(v,lo,hi,name)=>{if(!Number.isSafeInteger(v)||v<lo||v>hi)throw new RangeError(name);return v;};
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 const flag=(v,name)=>{if(typeof v!=='boolean')throw new TypeError(name);return v;};
 const deliveryId=v=>{if(typeof v!=='string'||!/^[-A-Za-z0-9:_]{1,80}$/.test(v))throw new TypeError('delivery id');return v;};
 const phaseAt=(elapsedMs,nightMs=NIGHT)=>{
  guard(nightMs,9000,86400000,'night duration'); guard(elapsedMs,0,86400000,'elapsed time');
  const minutes=Math.min(540,Math.floor(elapsedMs*540/nightMs));
  const hour=(22+Math.floor(minutes/60))%24, minute=minutes%60;
  const clock=String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
  return {...PHASES[minutes<120?0:minutes<360?1:2],clock,closed:elapsedMs>=nightMs};
 };
 function loadWatts(keys,watts=DEFAULT_WATTS){
  const unique=new Set(['base',...keys]);
  let sum=0;
  for(const k of unique){
   if(!Object.prototype.hasOwnProperty.call(watts,k))throw new RangeError('unknown load: '+k);
   sum+=guard(watts[k],0,50000,'asset watts');
  }
  return sum;
 }
 function quoteDelivery(packages,elapsedMs,{nightMs=NIGHT,seed=1,minEtaMs=9000,maxEtaMs=15000,festival=false,market=false}={}){
  guard(packages,1,6,'packages');guard(minEtaMs,1000,60000,'minimum ETA');guard(maxEtaMs,minEtaMs,60000,'maximum ETA');
  guard(seed,0,4294967295,'delivery seed');
  const phase=festival?TY.phase(elapsedMs,nightMs):phaseAt(elapsedMs,nightMs);
   const price=market?TY.price(phase.centsPerL,elapsedMs,seed,festival,nightMs):phase.centsPerL;
  const mix=Math.imul((seed^elapsedMs^Math.imul(packages,374761393))>>>0,2654435761)>>>0;
  const etaMs=minEtaMs+(mix%(maxEtaMs-minEtaMs+1));
  const arrivalMs=elapsedMs+etaMs;
  return {fuelMl:packages*PACKAGE,cents:packages*(PACKAGE/1000)*price,etaMs,arrivalMs,afterClose:!festival&&arrivalMs>nightMs,phase:phase.id,...(market?{market:true}:{})};
 }
 // Preserve block-order byte semantics for legacy quotes. A fill records exact
 // thousandths of a millilitre; standard orders still restore without this field.
 function quoteFill(fillUnits,elapsedMs,opts){
  guard(fillUnits,0,CAP*1000,'fill units');
  const packages=Math.max(1,Math.ceil(fillUnits/(PACKAGE*1000)));
  const q=quoteDelivery(packages,elapsedMs,opts),price=q.cents/(packages*PACKAGE/1000);
  return {...q,fuelMl:fillUnits/1000,cents:Math.ceil(fillUnits*price/100000000)*100,fillUnits};
 }
 const unitsFor=q=>q.fillUnits??q.fuelMl*1000;
 const burnMlPerSec=(watts)=>23+Math.round(guard(watts,0,500000,'watts')/100);
 function arrivalSeconds({ticketMs=2700,phaseDemand=.75,hype=35}={}){
  guard(ticketMs,100,60000,'arrival ticket interval');
  if(!Number.isFinite(phaseDemand)||phaseDemand<=0||!Number.isFinite(hype))throw new RangeError('arrival demand');
  return clamp(12*(ticketMs/2700)*(.75/phaseDemand)*Math.pow(35/clamp(hype,15,100),.35),4.8,48);
 }
 function create(options={}){
  let nightMs=guard(options.nightMs??NIGHT,9000,86400000,'night duration');
  const capMl=guard(options.capMl??CAP,PACKAGE,CAP,'tank capacity');
  const watts={...DEFAULT_WATTS,...options.watts};
  const outageGraceMs=guard(options.outageGraceMs??10000,0,60000,'outage grace');
  const minHype=guard(options.initialHype??35,1,100,'initial hype');
  const market=options.market===true;
  let festival=options.festival===true,limit=festival?TY.MAX-1000:nightMs;
   const deliveryOptions={nightMs,seed:options.seed??1,minEtaMs:options.minEtaMs,maxEtaMs:options.maxEtaMs,festival,market};
   const phaseNow=elapsed=>{
    const phase=festival?TY.phase(elapsed,nightMs):phaseAt(elapsed,nightMs);
    return market?{...phase,centsPerL:TY.price(phase.centsPerL,elapsed,deliveryOptions.seed,festival,nightMs)}:phase;
   };
  let fuelUnits=guard(options.fuelMl??18000,0,capMl,'tank level')*1000;
  let elapsedMs=guard(options.elapsedMs??0,0,limit,'elapsed time');
  let generatorWatts=guard(options.generatorWatts??6500,1,50000,'generator watts');
  let efficiency=false,keys=new Set(), demandWatts=loadWatts(keys,watts), tripped=demandWatts>generatorWatts;
  let hype=minHype, outageMs=0, liveMs=0, started=!!elapsedMs, servedCrowd=false;
  let pending=null,outcome=elapsedMs===limit?'closed-empty':null;
  if(options.resume!==undefined){
   const saved=options.resume;
   if(!saved||typeof saved!=='object'||Array.isArray(saved)||saved.version!==SAVE_VERSION)throw new TypeError('operations profile');
   if(saved.nightMs!==nightMs||!!saved.festival!==festival)throw new RangeError('night duration changed');
   fuelUnits=guard(saved.fuelUnits,0,capMl*1000,'saved tank level');
   elapsedMs=guard(saved.elapsedMs,0,limit,'saved elapsed time');
   generatorWatts=guard(saved.generatorWatts,1,50000,'saved generator watts');
   started=flag(saved.started,'saved started');
   tripped=flag(saved.tripped,'saved breaker')||demandWatts>generatorWatts;
   servedCrowd=flag(saved.servedCrowd,'saved crowd');
   if(!Number.isFinite(saved.hype)||saved.hype<0||saved.hype>100)throw new RangeError('saved hype');
   hype=saved.hype;
   liveMs=guard(saved.liveMs,0,elapsedMs,'saved live time');
   outageMs=guard(saved.outageMs,0,elapsedMs-liveMs,'saved outage time');
   outcome=saved.outcome;
   if((outcome!==null&&!TERMINAL.has(outcome))||(!started&&(elapsedMs||outcome!==null))||
      (servedCrowd&&!liveMs)||(elapsedMs===limit&&outcome===null)||
      (['won','closed-empty'].includes(outcome)&&elapsedMs!==limit)||
      (outcome==='won'&&(!liveMs||!servedCrowd)))throw new RangeError('saved night outcome');
   if(saved.pending!==null){
    const p=saved.pending;
    if(!p||typeof p!=='object'||Array.isArray(p))throw new TypeError('saved delivery');
    const placed=guard(p.arrivalMs-guard(p.etaMs,1000,60000,'saved delivery ETA'),0,elapsedMs,'saved delivery time');
    const optics={...deliveryOptions,market:p.market===true&&market};
    const quote=p.fillUnits===undefined
      ?quoteDelivery(guard(p.fuelMl,PACKAGE,CAP,'saved delivery fuel')/PACKAGE,placed,optics)
      :quoteFill(guard(p.fillUnits,1,capMl*1000,'saved fill units'),placed,optics);
    if(p.fuelMl!==quote.fuelMl)throw new RangeError('saved delivery mismatch');
    if(quote.afterClose||quote.arrivalMs<=elapsedMs||p.arrivalMs!==quote.arrivalMs||
       p.cents!==quote.cents||p.phase!==quote.phase||p.etaMs!==quote.etaMs||
       fuelUnits+unitsFor(quote)>capMl*1000)throw new RangeError('saved delivery mismatch');
    pending={...quote,...(p.id!==undefined?{id:deliveryId(p.id)}:{})};
   }
  }
  const snapshot=()=>({
   started,elapsedMs,nightMs,phase:phaseNow(elapsedMs),festival,fuelMl:fuelUnits/1000,capMl,generatorWatts,
   demandWatts,tripped,hype:Math.round(hype*10)/10,outageMs,liveMs,servedCrowd,
   pending:pending?{...pending}:null,outcome
  });
  const exportState=()=>({
   version:SAVE_VERSION,nightMs,...(festival?{festival:true}:{}),fuelUnits,elapsedMs,generatorWatts,started,tripped,hype,outageMs,liveMs,servedCrowd,
   pending:pending?{...pending}:null,outcome
  });
  function setLoad(assetKeys){
   const next=new Set(assetKeys); const nextW=loadWatts(next,watts);
   // Load shedding automatically clears the latch only if dropping to a safe level.
   const shed=nextW<demandWatts;
   keys=next;demandWatts=nextW;
   if(demandWatts>generatorWatts)tripped=true;
   else if(shed&&!options.stickyBreaker)tripped=false;
   return snapshot();
  }
  function setGenerator(v){
   generatorWatts=guard(v,1,50000,'generator watts');
   if(demandWatts>generatorWatts)tripped=true;
   return snapshot();
  }
  function resetBreaker(){
   tripped=demandWatts>generatorWatts;
   return !tripped;
  }
   function fuelQuote(packages=1){
    const quote=packages==='fill'?quoteFill(capMl*1000-fuelUnits,elapsedMs,deliveryOptions)
      :quoteDelivery(packages,elapsedMs,deliveryOptions);
    // A stable order window is needed because ETA varies with the dispatch time.
    const lead=deliveryOptions.maxEtaMs??15000;
    return {...quote,windowClosed:!festival&&elapsedMs>nightMs-lead,leadMs:lead,
      room:unitsFor(quote)>0&&fuelUnits+unitsFor(quote)<=capMl*1000,centsPerL:phaseNow(elapsedMs).centsPerL};
   }
   // Forecast from the same deterministic price rule as billing. The window
   // spans this campaign night or the current 24h slice of a festival.
   let marketDay=-1,marketChanges=[],marketLow=0,marketHigh=0;
   function extendFestival(){
    if(festival||outcome||pending||nightMs!==TY.NIGHT)return false;
    // Alter only the horizon. Queue identity, latched breaker, live time,
    // fractional diesel, current shift and the position of the sun survive.
    festival=true;nightMs=TY.CYCLE;limit=TY.MAX-1000;
    Object.assign(deliveryOptions,{festival,nightMs});marketDay=-1;
    return true;
   }
   function fuelMarket(){
    const day=festival?Math.floor(elapsedMs/nightMs):0;
    if(day!==marketDay){
      marketDay=day;
      const start=day*nightMs,end=Math.min(limit,start+nightMs);
      const changes=new Set([start]);const add=x=>{if(x>=start&&x<end)changes.add(x);};
      const n=festival?1440:540;
      for(const m of festival?[120,360,540,1080]:[120,360])add(start+Math.ceil(m*nightMs/n));
      if(market){
        add(25000);
        // TY.price() reprices every 75s and resets its price buckets each period.
        const pricePeriod=festival?nightMs:TY.NIGHT;
        for(let d=Math.floor(start/pricePeriod);d*pricePeriod<end;d++)
          for(let x=d*pricePeriod;x<Math.min(end,(d+1)*pricePeriod);x+=75000)add(x);
        const span=festival?120000:90000;
        for(let x=Math.max(span,Math.floor(start/span)*span);x<end;x+=span){add(x);add(x+34001);}
      }
      marketChanges=[...changes].sort((a,b)=>a-b).map(at=>({at,c:phaseNow(at).centsPerL}));
      marketLow=Math.min(...marketChanges.map(x=>x.c));marketHigh=Math.max(...marketChanges.map(x=>x.c));
    }
    const centsPerL=phaseNow(elapsedMs).centsPerL,span=marketHigh-marketLow;
    const band=!span?'mid':centsPerL<=marketLow+span/3?'low':centsPerL>=marketHigh-span/3?'high':'mid';
    const next=marketChanges.find(q=>q.at>elapsedMs&&q.c!==centsPerL);
    return {centsPerL,lowCentsPerL:marketLow,highCentsPerL:marketHigh,band,
      trend:next?next.c>centsPerL?'up':'down':'steady',nextCentsPerL:next?.c??null,nextInMs:next?next.at-elapsedMs:null};
   }
   function orderFuel(packages,spend,id){
   if(outcome||elapsedMs>=limit)return {ok:false,reason:'closed'};
   if(pending)return {ok:false,reason:'delivery-pending'};
    const {windowClosed,leadMs,room,centsPerL,...q}=fuelQuote(packages);
    if(id!==undefined)deliveryId(id);
    if(windowClosed||q.afterClose)return {ok:false,reason:'delivery-after-close'};
   if(!room)return {ok:false,reason:'tank-capacity'};
   if(typeof spend!=='function'||spend(q.cents)!==true)return {ok:false,reason:'cash'};
   pending={...q,...(id!==undefined?{id}:{})};
   return {ok:true,delivery:{...pending}};
  }
  function cancelFuel(id){
   if(typeof id!=='string'||pending?.id!==id)return false;
   pending=null;return true;
  }
  function advance(dtMs,{requestedPlay=false,alternatePlay=false,alternateOutage=false,activeCrowd=0,cashCents=Infinity,loanAvailable=false,backupAvailable=false,fuelCreditAvailable}={}){
   guard(dtMs,0,1000,'time step');
   guard(activeCrowd,0,100000,'active crowd');
   if(!started&&(requestedPlay||alternatePlay))started=true;
   if(!started||outcome)return {playedMs:0,powered:false,deliveredMl:0,...snapshot()};
   let remaining=Math.min(dtMs,limit-elapsedMs),playedMs=0,deliveredMl=0;
   const nextDeliveryAffordable=()=>{
    const q=fuelQuote();
    return !q.windowClosed&&!q.afterClose&&(cashCents>=q.cents||fuelCreditAvailable?.(snapshot(),q)===true);
   };
   while(remaining>0&&outcome===null){
    if(pending&&pending.arrivalMs<=elapsedMs){
     const next=Math.min(capMl*1000,fuelUnits+unitsFor(pending));
     deliveredMl+=(next-fuelUnits)/1000;fuelUnits=next;pending=null;
    }
    const hasPower=!tripped&&fuelUnits>0;
    const burning=hasPower&&requestedPlay;
    // Silence with power (pause, reopened profile, Full preparation) is not a
    // blackout. Stop the event clock here, including a normal pending order.
    // A real dry/tripped supply still advances until recovered or terminal.
    if(hasPower&&!requestedPlay&&!alternatePlay&&!alternateOutage)break;
     if(festival&&!hasPower&&!pending&&!alternatePlay&&outageMs>=TY.PARK)break;
    const rate=Math.round(burnMlPerSec(demandWatts)*(efficiency===true?.76:typeof efficiency==='number'?efficiency:1));
    const tillDry=burning?Math.ceil(fuelUnits/rate):Infinity;
    const tillDelivery=pending?pending.arrivalMs-elapsedMs:Infinity;
    // Stop exactly at the 120 s outage boundary, regardless of frame size.
    const tillPark=festival&&!hasPower&&!pending&&!alternatePlay?TY.PARK-outageMs:Infinity;
    const step=Math.min(remaining,tillDry,tillDelivery,tillPark);
    if(burning||alternatePlay){
     if(burning)fuelUnits=Math.max(0,fuelUnits-step*rate);
     playedMs+=step;liveMs+=step;outageMs=0;
     if(activeCrowd){servedCrowd=true;hype=clamp(hype+step*(.0009+Math.min(24,activeCrowd)*.000075),0,100);}
    }else{
     const oldLate=Math.max(0,outageMs-outageGraceMs);
     outageMs+=step;
     const extra=Math.max(0,outageMs-outageGraceMs)-oldLate;
     // Keep a bounded grace interval for track swaps and low-power recovery.
     hype=clamp(hype-extra*(options.longRecovery?.0011:.0024),0,100);
    }
    elapsedMs+=step;remaining-=step;
    if(pending&&pending.arrivalMs<=elapsedMs){
     const next=Math.min(capMl*1000,fuelUnits+unitsFor(pending));
     deliveredMl+=(next-fuelUnits)/1000;fuelUnits=next;pending=null;
    }
    if(!festival&&hype<=0&&outageMs>=outageGraceMs&&!pending)outcome='failed-hype';
    else if(elapsedMs>=limit)outcome=liveMs>0&&servedCrowd?'won':'closed-empty';
    else if(!festival&&!fuelUnits&&!pending&&!loanAvailable&&!backupAvailable&&!alternatePlay&&!nextDeliveryAffordable())outcome='failed-insolvent';
   }
   return {playedMs,powered:!outcome&&!tripped&&fuelUnits>0,deliveredMl,...snapshot()};
  }
  function barHype(delta){
   if(!outcome&&Number.isFinite(delta))hype=clamp(hype+clamp(delta,-1,1),0,100);
  }
  return Object.freeze({extendFestival,setEfficiency:on=>{efficiency=on===true||typeof on==='number'&&on>=.60&&on<=1?on:false;},barHype,snapshot,exportState,setLoad,setGenerator,resetBreaker,fuelQuote,fuelMarket,orderFuel,cancelFuel,advance});
 }
 return Object.freeze({create,phaseAt,loadWatts,quoteDelivery,burnMlPerSec,arrivalSeconds,DEFAULT_WATTS,NIGHT,PACKAGE});
});

