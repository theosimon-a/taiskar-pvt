/* Native Taiskar economy. Whole R$, no DOM/media/time/fuel/persistence IO. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_LEDGER=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const VERSION=2, VISITORS=2048, RECEIPTS=8192, CASH=100000000, STOCK=100000, DEBT=1000000;
 const issue=(reason)=>({ok:false,reason});
 // Menu prices and procurement USD-free: all amounts use whole Brazilian reais.
 const sku=(id,station,label,price,pack,unitCost,minPrice,maxPrice,capacity,starter)=>Object.freeze({
   id,station,label,price,pack,packCost:pack*unitCost,unitCost,minPrice,maxPrice,capacity,starter
 });
 const products=Object.freeze({
   water:sku('water','bar','Água mineral',6,8,2,4,10,48,6),
   drink:sku('drink','bar','Drink da casa',18,6,6,13,27,36,6),
   isotonic:sku('isotonic','bar','Isotônico',12,6,5,8,19,24,4),
   meal:sku('meal','food','Sanduíche na chapa',24,5,10,17,35,15,3),
   veggie:sku('veggie','food','Wrap da mata',22,5,9,16,32,15,3)
 });
 const catalog=Object.values(products), extra=catalog.slice(2), product=id=>
   typeof id==='string'&&Object.prototype.hasOwnProperty.call(products,id)?products[id]:null;
 const roundCap=Object.freeze({bar:36,food:18});
 const unitCap=Object.freeze({bar:4,food:2});
 const has=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
 const record=obj=>obj&&typeof obj==='object'&&!Array.isArray(obj);
 function checkKeys(value,expected,name){
   if(!record(value)||Object.keys(value).length!==expected.length||!expected.every(k=>has(value,k)))throw Error(name);
 }
 function inspectItems(station,items,prices){
   if(!has(unitCap,station)||!record(items)||!record(prices))throw Error('order-shape');
   const ids=Object.keys(items);
   if(!ids.length||ids.length>catalog.length)throw Error('order-empty');
   checkKeys(prices,ids,'order-price-keys');
   let amount=0,costR=0,units=0;
   const counts={},quotes={};
   for(const id of ids){
     const p=product(id);
     if(!p||p.station!==station)throw Error('order-product');
     const qty=integer(items[id],'order quantity',1,unitCap[station]);
     const price=integer(prices[id],'order price',p.minPrice,p.maxPrice);
     units+=qty;amount+=qty*price;costR+=qty*p.unitCost;
     counts[id]=qty;quotes[id]=price;
   }
   if(units>unitCap[station])throw Error('order-size');
   return {amount,costR,items:Object.freeze(counts),prices:Object.freeze(quotes)};
 }

 function integer(v,name,min,max){
  if(!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError(name);return v;
 }
 function flag(v,name){if(typeof v!=='boolean')throw new TypeError(name);return v;}
 function token(v,name='id'){
  if(typeof v!=='string'||!/^[a-zA-Z0-9:_-]{1,80}$/.test(v))throw new TypeError(name);
  return v;
 }
 const CAMP=globalThis.PVT_RAVE_CAMPING||(typeof module==='object'&&module.exports?require('./pvt_rave_camping.js'):null);
 const internalKinds=new Set(['entry','camping','bar','food','restock','restock-sku','loan','emergency-loan','project-loan','repayment','critical-loan','critical-payment']);
 const knownTypes={entry:'income',camping:'income',bar:'income',food:'income',restock:'cost','restock-sku':'cost',loan:'income','project-loan':'income','emergency-loan':'income',repayment:'cost','critical-loan':'income','critical-payment':'cost'};
 const keyFor=(kind,id)=>JSON.stringify([kind,id]);
 const externalKind=(kind)=>{
  token(kind,'transaction kind');
  if(internalKinds.has(kind)||kind==='charge'||kind==='refund')throw new RangeError('reserved transaction kind');
  return kind;
 };
 const admissionIntervalMs=(price,stage=false)=>
  Math.round(2700*Math.pow(integer(price,'ticket price',10,60)/25,1.45)/(stage?1.14:1));
 // Last resort is independent from the production office and survives receipt compaction.
 const criticalTerms=Object.freeze({cash:180,fee:90,count:4,grace:2});
 function criticalState(c){
  checkKeys(c,['v','since','last','paid','ended'],'critical-shape');
  if(c.v!==1)throw Error('critical-version');
  const since=integer(c.since,'critical-start',1,Number.MAX_SAFE_INTEGER);
  const last=integer(c.last,'critical-period',since,Number.MAX_SAFE_INTEGER);
  const paid=integer(c.paid,'critical-instalments',0,Math.min(criticalTerms.count,Math.max(0,last-since-criticalTerms.grace)));
  return Object.freeze({v:1,since,last,paid,ended:flag(c.ended,'critical-final')});
 }
 function create(initial={}){
  if(!initial||typeof initial!=='object'||Array.isArray(initial))throw new TypeError('ledger profile');
  const restoring=Object.prototype.hasOwnProperty.call(initial,'version');
  const unlimited=initial.sandbox===true;
  if(initial.sandbox!==undefined&&!unlimited)throw new TypeError('sandbox-ledger');
  if(restoring&&initial.version!==VERSION)throw new RangeError('ledger version');
  const val=(field,d)=>restoring?initial[field]:(initial[field]??d);
  const state={
   cash:integer(val('cash',0),'cash',unlimited?-Number.MAX_SAFE_INTEGER:0,unlimited?Number.MAX_SAFE_INTEGER:CASH),
   ...(unlimited?{sandbox:true}:{}),
   stock:integer(val('stock',12),'stock',0,STOCK),
   debt:integer(val('debt',0),'debt',0,DEBT),
   price:integer(val('price',25),'ticket price',10,60),
   emergencyUsed:flag(val('emergencyUsed',false),'emergency-used')
  };
  if(initial.critical!==undefined)state.critical=criticalState(initial.critical);
  if(initial.campChange!==undefined)state.campChange=integer(initial.campChange,'camping change',0,99);
  if(initial.projectDebt!==undefined){
   if(!flag(initial.projectDebt,'project-debt')||!state.debt)throw RangeError('project-debt');
   state.projectDebt=true;
  }
  // Legacy stock is a total. Split it once without changing its value.
  state.water=integer(initial.water===undefined?Math.floor(state.stock/2):initial.water,'water',0,state.stock);
  const suppliers={stock:{},prices:{}};
  let menuCache=null;
  if(initial.services!==undefined){
   checkKeys(initial.services,['v','stock','prices'],'service-ledger-shape');
   if(initial.services.v!==1)throw Error('service-ledger-version');
   checkKeys(initial.services.stock,extra.map(p=>p.id),'service-stock-keys');
   checkKeys(initial.services.prices,catalog.map(p=>p.id),'service-price-keys');
  }
  for(const p of extra)suppliers.stock[p.id]=integer(initial.services===undefined?p.starter:initial.services.stock[p.id],'product stock',0,STOCK);
  for(const p of catalog)suppliers.prices[p.id]=integer(initial.services===undefined?p.price:initial.services.prices[p.id],'product price',p.minPrice,p.maxPrice);
  const unitsOf=id=>id==='water'?state.water:id==='drink'?state.stock-state.water:suppliers.stock[id];
  function inventory(id,delta){
   if(id==='water'){state.stock+=delta;state.water+=delta;}
   else if(id==='drink')state.stock+=delta;
   else suppliers.stock[id]+=delta;
  }
  const visitors=new Map(), receipts=[], charges=new Map(), refunds=new Map();
  // The catalogue is refreshed many times per second. Income receipts never
  // affect kit ownership. Rebuild this derived index only after cash outlays.
  let ownership=null;
  function paid(kind,price,id){
    if(id!==undefined){
      const key=keyFor(kind,id),row=charges.get(key);
      return !!row&&row.id===id&&row.kind===kind&&row.amount===-price&&!refunds.has(key);
    }
    if(!ownership){
      ownership=new Map();
      for(const [key,row] of charges){
        if(refunds.has(key))continue;
        if(!ownership.has(row.kind))ownership.set(row.kind,new Set());
        ownership.get(row.kind).add(-row.amount);
      }
    }
    return ownership.get(kind)?.has(+price)===true;
  }
  let admissions=0,drinks=0,uniqueBar=0,foodOrders=0;
   let offset=['sold','bar','unique','food'].map(k=>integer(initial.offset?.[k]??0,'registry offset',0,Number.MAX_SAFE_INTEGER-8192));
   if(offset[2]>offset[1]||offset[2]>offset[0])throw RangeError('invalid registry totals');
  if(restoring){
   if(!Array.isArray(initial.visitors)||initial.visitors.length>VISITORS||
      !Array.isArray(initial.receipts)||initial.receipts.length>RECEIPTS)throw new RangeError('ledger record bounds');
   for(const row of initial.visitors){
    if(!row||typeof row!=='object')throw new TypeError('visitor profile');
    const id=token(row.id);
    if(visitors.has(id))throw new RangeError('duplicate visitor');
    const quoted=integer(row.quoted,'ticket quote',10,60);
    const paid=flag(row.paid,'paid'),served=flag(row.served,'served');
    if(served&&!paid)throw new RangeError('unpaid bar sale');
    const rounds=integer(row.rounds??(served?1:0),'bar rounds',0,36);
    if(served!==(rounds>0))throw new RangeError('bar servings');
    const foodRounds=integer(row.foodRounds??0,'food rounds',0,roundCap.food);
    if(foodRounds&&!paid)throw new RangeError('unpaid food sale');
    const value={quoted,paid,served,rounds,foodRounds};
    if(row.campFee!==undefined){
     if(!paid||!CAMP.validFee(row.campFee))throw Error('camping visitor');
     value.campFee=row.campFee;
    }
    visitors.set(id,value);
   }
   let criticalIssues=0,criticalPayments=0;
  const paidSet=new Set(),roundsById=new Map(),foodById=new Map();
   for(const src of initial.receipts){
    if(!src||typeof src!=='object')throw new TypeError('receipt profile');
    const type=token(src.type,'receipt type'),kind=token(src.kind,'receipt kind');
    const amount=integer(src.amount,'receipt amount',-CASH,CASH);
    const seq=integer(src.seq,'receipt sequence',1,RECEIPTS);
    if(seq!==receipts.length+1||amount===0)throw new RangeError('invalid receipt');
    const row={seq,type,kind,amount};
    if(type==='charge'||type==='refund'){
     const id=token(src.id);
     externalKind(kind);
     row.id=id;
     const key=keyFor(kind,id);
     if(type==='charge'){
      if(amount>0||charges.has(key))throw new RangeError('charge duplicate/invalid');
      charges.set(key,row);
     }else{
      if(!charges.has(key)||refunds.has(key)||amount!==-charges.get(key).amount)throw new RangeError('refund duplicate/invalid');
      refunds.set(key,row);
     }
    }else{
     if(!Object.prototype.hasOwnProperty.call(knownTypes,kind)||knownTypes[kind]!==type||
        ((type==='income')!==(amount>0)))throw new RangeError('unknown receipt');
     if(kind==='critical-loan'&&(!state.critical||++criticalIssues>1||amount!==criticalTerms.cash))throw Error('critical-loan-receipt');
     if(kind==='critical-payment'&&(!state.critical||++criticalPayments>state.critical.paid||amount!==-criticalTerms.fee))throw Error('critical-payment-receipt');
     if(kind==='project-loan'&&(amount<140||amount>7500||amount%10))throw RangeError('project-loan-amount');
     if(kind==='restock'&&src.product!==undefined){
      if(!['water','drink','both'].includes(src.product)||amount!==-({water:16,drink:36,both:48})[src.product])
       throw new RangeError('restock receipt');
      row.product=src.product;
     }
     if(kind==='restock-sku'){
      const p=product(src.product);
      if(!p||src.units!==p.pack||amount!==-p.packCost)throw Error('product restock receipt');
      row.product=p.id;row.units=p.pack;
     }
     if(kind==='camping'){
      const id=token(src.id),v=visitors.get(id),fee=src.campFee,bay=src.campPitch;
      const share=src.sharedWith===undefined?null:token(src.sharedWith),mate=share&&visitors.get(share);
      const before=integer(src.changeBefore,'camping change',0,99);
      if(!v||!paidSet.has(id)||!paid(CAMP.deed.kind,CAMP.deed.price,CAMP.deed.id)||
         !CAMP.validFee(fee)||!CAMP.tents[bay]||!Number.isSafeInteger(bay)||v.campFee!==fee||
         v.campBalance!==undefined||src.round!==undefined||src.product!==undefined||
         share&&(id===share||!mate||mate.campPitch!==bay||mate.campShared||mate.campBalance===undefined))
        throw Error('camping receipt');
      const bill=CAMP.bill(fee,mate?.campFee,before);
      if(bill.posted!==amount||src.netCents!==bill.netCents||src.discount!==bill.discount||
         src.debit!==bill.debit||src.rebate!==bill.rebate)throw Error('camping settlement');
      const budget=integer(src.budgetBefore,'camping wallet',fee*100,CASH);
      Object.assign(row,{id,budgetBefore:budget,campPitch:bay,campFee:fee,changeBefore:before,
        netCents:bill.netCents,discount:bill.discount,debit:bill.debit,rebate:bill.rebate});
      v.campBalance=budget-bill.debit;v.campPitch=bay;
      if(share){
        row.sharedWith=share;mate.campBalance+=bill.rebate;
        v.campShared=share;mate.campShared=id;
      }
     }
     if(kind==='entry'||kind==='bar'||kind==='food'){
      const id=token(src.id);row.id=id;
      const v=visitors.get(id);
      if(!v)throw new RangeError('missing visitor');
      if(kind==='entry'){
       if(!v.paid||paidSet.has(id)||amount!==v.quoted)throw new RangeError('entry duplicate/invalid');
       paidSet.add(id);admissions++;
      }else{
       const counts=kind==='food'?foodById:roundsById;
       const round=integer(src.round??1,'receipt round',1,roundCap[kind]);
       if(round!==(counts.get(id)||0)+1||round>(kind==='food'?v.foodRounds:v.rounds)||!paidSet.has(id))throw Error('duplicate/invalid service receipt');
       if(src.items!==undefined){
        if(src.product!==undefined||!initial.services)throw Error('mixed service versions');
        const bill=inspectItems(kind,src.items,src.prices);
        if(bill.amount!==amount||src.costR!==bill.costR)throw Error('sale receipt total');
        row.items=bill.items;row.prices=bill.prices;row.costR=bill.costR;
       }else{
        if(kind!=='bar'||src.prices!==undefined||src.costR!==undefined||
         amount!==(src.product==='water'?5:14)||(src.product!==undefined&&!['drink','water'].includes(src.product)))throw Error('legacy bar receipt');
        if(src.product!==undefined)row.product=src.product;
       }
       if(round>1)row.round=round;
       if(v.campBalance!==undefined)v.campBalance=integer(v.campBalance-amount*100,'camping balance',0,CASH);
       counts.set(id,round);
       if(kind==='food')foodOrders++;else{drinks++;if(round===1)uniqueBar++;}
      }
     }
    }
    receipts.push(Object.freeze(row));
   }
   for(const [id,v] of visitors)
    if((v.campFee!==undefined)!==(v.campBalance!==undefined)||v.paid!==paidSet.has(id)||v.rounds!==(roundsById.get(id)||0)||v.foodRounds!==(foodById.get(id)||0))throw new RangeError('visitor/receipt mismatch');
   for(const raw of initial.visitors){
    const v=visitors.get(raw.id);
    if(raw.campBalance!==v.campBalance||raw.campPitch!==v.campPitch||raw.campShared!==v.campShared)
      throw Error('camping proof');
   }
  }
  const availableCash=()=>unlimited?Infinity:state.cash;
   const snapshot=()=>({...state,sold:admissions+offset[0],drinks:drinks+offset[1],uniqueBar:uniqueBar+offset[2],foodOrders:foodOrders+offset[3],bookedCount:visitors.size,receiptCount:receipts.length});
  const exportProfile=()=>({version:VERSION,...state,services:{v:1,stock:{...suppliers.stock},prices:{...suppliers.prices}},
   ...(offset.some(Boolean)?{offset:{sold:offset[0],bar:offset[1],unique:offset[2],food:offset[3]}}:{}),
   receipts:receipts.map(r=>({...r,...(r.items?{items:{...r.items},prices:{...r.prices}}:{})})),
   visitors:[...visitors].map(([id,v])=>({id,...v}))});
  function post(type,kind,amount,id,product,round=1,detail=null){
   if(receipts.length>=RECEIPTS)return issue('receipt-limit');
   const balance=state.cash+amount;
   if(unlimited?!Number.isSafeInteger(balance):balance<0||balance>CASH)return issue('cash');
   const receipt=Object.freeze({...(round>1?{round}:{}),...(product?{product}:{}),seq:receipts.length+1,type,kind,amount,...(id===undefined?{}:{id}),...(detail||{})});
   state.cash=balance;receipts.push(receipt);menuCache=null;
   return {ok:true,receipt};
  }
  function charge(kind,amount,id){
   externalKind(kind);token(id);integer(amount,'charge amount',1,CASH);
   const key=keyFor(kind,id);
   if(charges.has(key))return {...issue('duplicate'),receipt:charges.get(key)};
   const result=post('charge',kind,-amount,id);
   if(result.ok){ownership=null;charges.set(key,result.receipt);}
   return result;
  }
  function refund(kind,id){
   if(kind===CAMP.deed.kind)return issue('permanent');
   externalKind(kind);token(id);
   const key=keyFor(kind,id),original=charges.get(key);
   if(!original)return issue('charge-not-found');
   if(refunds.has(key))return {...issue('duplicate'),receipt:refunds.get(key)};
   const result=post('refund',kind,-original.amount,id);
   if(result.ok){ownership=null;refunds.set(key,result.receipt);}
   return result;
  }
  const setPrice=(v)=>state.price=integer(v,'ticket price',10,60);
  function offer(v){
   const id=token(v);
   if(visitors.has(id))return issue('duplicate');
   if(visitors.size>=VISITORS)return issue('visitor-limit');
   visitors.set(id,{quoted:state.price,paid:false,served:false,rounds:0,foodRounds:0});
   return {ok:true,quoted:state.price};
  }
  function admit(v,live){
   const id=token(v),r=visitors.get(id);
   if(live!==true)return issue('not-live');
   if(!r||r.paid)return issue('no-unpaid-offer');
   const result=post('income','entry',r.quoted,id);
   if(result.ok){r.paid=true;admissions++;}
   return result;
  }
  // Book only whole reais in the standard ledger. Preserve the exact change.
  // The second paid arrival settles both discounts atomically on this receipt.
  function camp(v,live,fee,budgetBefore,bay,share=null){
    const id=token(v),r=visitors.get(id),mate=share===null?null:visitors.get(share);
    if(live!==true||!r?.paid||r.campFee!==undefined||!CAMP.validFee(fee)||
       !paid(CAMP.deed.kind,CAMP.deed.price,CAMP.deed.id)||!Number.isSafeInteger(bay)||!CAMP.tents[bay]||
       share!==null&&(share===id||!mate?.paid||mate.campPitch!==bay||mate.campShared||mate.campBalance===undefined)||
       !Number.isSafeInteger(budgetBefore)||budgetBefore<fee*100||budgetBefore>CASH)return issue('camping');
    const changeBefore=state.campChange||0,bill=CAMP.bill(fee,mate?.campFee,changeBefore);
    const {netCents,discount,debit,rebate}=bill;
    const sale=post('income','camping',bill.posted,id,undefined,1,{budgetBefore,campPitch:bay,campFee:fee,
      changeBefore,netCents,discount,debit,rebate,...(mate?{sharedWith:share}:{})});
    if(sale.ok){
      r.campFee=fee;r.campBalance=budgetBefore-debit;r.campPitch=bay;
      if(mate){r.campShared=share;mate.campShared=id;mate.campBalance+=rebate;}
      state.campChange=bill.change;
    }
    return sale;
  }
  function serve(v,live,product='drink',round=1){
   const id=token(v),r=visitors.get(id);
   if(live!==true)return issue('not-live');
   // Callers holding an old order token cannot collect twice, even after reopening.
   if(!r?.paid||!Number.isSafeInteger(round)||round!==r.rounds+1||round>36)return issue('no-unserved-ticket');
   if(!['drink','water'].includes(product))return issue('product');
   const water=product==='water';
   if(!(water?state.water:state.stock-state.water))return issue('stock');
   if(r.campBalance!==undefined&&r.campBalance<(water?500:1400))return issue('budget');
   const result=post('income','bar',water?5:14,id,product,round);
   if(result.ok&&r.campBalance!==undefined)r.campBalance-=result.receipt.amount*100;
   if(result.ok){r.served=true;r.rounds=round;state.stock--;if(water)state.water--;drinks++;if(round===1)uniqueBar++;}
   return result;
  }
  const capacityFor=p=>p.capacity;
  function menu(){
    if(menuCache)return menuCache;
    return menuCache=Object.freeze(Object.fromEntries(catalog.map(p=>[p.id,Object.freeze({
     id:p.id,station:p.station,label:p.label,price:suppliers.prices[p.id],stock:unitsOf(p.id),
     pack:p.pack,packCost:p.packCost,minPrice:p.minPrice,maxPrice:p.maxPrice,
     capacity:capacityFor(p),unitCost:p.unitCost,referencePrice:p.price
    })])));
  }
  function setProductPrice(id,price){
   const p=product(id);
   if(!p||!Number.isSafeInteger(price)||price<p.minPrice||price>p.maxPrice)return issue('price');
   suppliers.prices[id]=price;menuCache=null;
   return {ok:true,price};
  }
  // A depot transfer moves already-paid stock. A transaction commits both sides.
  function receiveDepot(id,qty){
   const p=product(id);
   if(!p||!Number.isSafeInteger(qty)||qty<1)return issue('product');
   if(unitsOf(id)+qty>p.capacity||(id==='water'||id==='drink')&&state.stock+qty>STOCK)return issue('stock-capacity');
   inventory(id,qty);menuCache=null;return {ok:true,qty};
  }
  function restockSku(id){
   const p=product(id);
   if(!p)return issue('product');
   if(unitsOf(id)+p.pack>capacityFor(p)||
      (id==='water'||id==='drink')&&state.stock+p.pack>STOCK)return issue('stock-capacity');
   const result=post('cost','restock-sku',-p.packCost,undefined,id,1,{units:p.pack});
   if(result.ok)inventory(id,p.pack);
   return result;
  }
  function serveOrder(v,live,station,items,round,quote){
   if(live!==true)return issue('not-live');
   const id=token(v),r=visitors.get(id);
   if(!has(roundCap,station))return issue('station');
   const counter=station==='food'?'foodRounds':'rounds';
   if(!r?.paid||!Number.isSafeInteger(round)||round!==r[counter]+1||round>roundCap[station])return issue('no-unserved-ticket');
   let bill;
   try{
    const prices=quote??Object.fromEntries(Object.keys(items??{}).map(k=>[k,suppliers.prices[k]]));
    bill=inspectItems(station,items,prices);
   }catch(_){return issue('order');}
   if(Object.keys(bill.items).some(k=>unitsOf(k)<bill.items[k]))return issue('stock');
   const {amount,...detail}=bill;
   if(r.campBalance!==undefined&&r.campBalance<amount*100)return issue('budget');
   const result=post('income',station,amount,id,undefined,round,detail);
   if(!result.ok)return result;
   for(const [k,qty] of Object.entries(bill.items))inventory(k,-qty);
   if(r.campBalance!==undefined)r.campBalance-=amount*100;
   r[counter]=round;
   if(station==='bar'){r.served=true;drinks++;if(round===1)uniqueBar++;}else foodOrders++;
   return result;
  }
  function restock(product='both'){
   const box={water:[8,8,16],drink:[6,0,36],both:[12,6,48]}[product];
   if(!Array.isArray(box))return issue('product');
   const [units,waters,cost]=box;
   if(state.stock+units>STOCK)return issue('stock-capacity');
   const result=post('cost','restock',-cost,undefined,product);
   if(result.ok){state.stock+=units;state.water+=waters;}
   return result;
  }
  function visitor(id){const v=visitors.get(id);return v?{...v}:null;}
  function canIssue({dry=false}={}){
   if(unlimited||receipts.length>=RECEIPTS||state.cash+150>CASH)return false;
   return state.debt===0||dry===true&&state.cash<90&&!state.emergencyUsed&&state.debt+180<=DEBT;
  }
  const projectDebtFor=amount=>Math.ceil(amount*1.25);
  const projectFee=debt=>Math.min(DEBT-debt,Math.ceil(debt*.08));
  function creditOffer(opts={}){
   if(opts.unlocked===false)return null;
   if(state.debt&&availableCash()>=state.debt)return {kind:"repay",amount:state.debt};
   if(unlimited)return null;
    const amount=opts.projectAmount;
   if(!state.debt&&Number.isSafeInteger(amount)&&amount>=140&&amount<=7500&&amount%10===0&&
      receipts.length<RECEIPTS&&state.cash+amount<=CASH){
    const principal=projectDebtFor(amount);
    return {kind:"project",amount,principal,nextFee:projectFee(principal)};
   }
   // Isolated old profiles/API keep their original flat-loan behaviour. In the
   // game, a free-form advance now exists only as a genuine fuel rescue.
   if(opts.managed&&!(opts.dry&&opts.cannotFuel))return null;
   if(!canIssue(opts))return null;
   return {kind:opts.managed||state.debt?"emergency":"new",amount:150,principal:180};
  }
  function loan(opts={}){
   const action=creditOffer(opts);
   if(!action)return issue("loan-already-open");
   if(action.kind==="repay"){
    const result=post("cost","repayment",-state.debt);
    if(result.ok){state.debt=0;delete state.projectDebt;}
    return result;
   }
   const project=action.kind==="project",emergency=action.kind==="emergency";
   const result=post("income",project?"project-loan":emergency?"emergency-loan":"loan",action.amount);
   if(result.ok){
    state.debt+=action.principal;
    if(project)state.projectDebt=true;
    if(emergency&&state.debt>action.principal)state.emergencyUsed=true;
   }
   return result;
  }
     function compactFestival(active,keepCharge=()=>false){
    const keep=new Set(active);
    // Preserve both admission histories until the last partner has left.
    for(const id of active){const peer=visitors.get(id)?.campShared;if(peer)keep.add(peer);}
    const selected=new Set(receipts.filter(r=>r.type==='charge'&&keepCharge(r)).map(r=>keyFor(r.kind,r.id)));
    const saved=[],gone=[];
    for(const r of receipts){
     const preserve=r.kind==='entry'||r.kind==='camping'||r.kind==='bar'||r.kind==='food'?keep.has(r.id):selected.has(keyFor(r.kind,r.id));
     (preserve?saved:gone).push(r);
    }
    const extra=[0,0,0,0];
    for(const r of gone){if(r.kind==='entry')extra[0]++;if(r.kind==='bar'){extra[1]++;if(!r.round)extra[2]++;}if(r.kind==='food')extra[3]++;}
    offset=offset.map((x,i)=>integer(x+extra[i],'registry offset',0,Number.MAX_SAFE_INTEGER-8192));
    admissions-=extra[0];drinks-=extra[1];uniqueBar-=extra[2];foodOrders-=extra[3];menuCache=null;
    for(const id of visitors.keys())if(!keep.has(id))visitors.delete(id);
    receipts.length=0;charges.clear();refunds.clear();ownership=null;
    for(const r of saved){
     const row=Object.freeze({...r,seq:receipts.length+1});receipts.push(row);
     if(row.type==='charge')charges.set(keyFor(row.kind,row.id),row);
     if(row.type==='refund')refunds.set(keyFor(row.kind,row.id),row);
    }
    return gone;
   }
   function takeCritical(period){
    if(unlimited||state.critical)return issue('critical-already-used');
    const next=criticalState({v:1,since:period,last:period,paid:0,ended:false});
    const result=post('income','critical-loan',criticalTerms.cash);
    if(result.ok)state.critical=next;
    return result;
   }
   function settleCritical(period,reserve){
    const c=state.critical,t=criticalTerms;
    if(!c||c.ended||c.paid===t.count||period<=c.last)return 0;
    integer(reserve,'critical-reserve',0,CASH);
    const due=Math.min(t.count,Math.max(0,period-c.since-t.grace));
    const pay=c.paid<due&&availableCash()>=t.fee+reserve;
    const next=criticalState({...c,last:period,paid:c.paid+Number(pay)});
    if(pay&&!post('cost','critical-payment',-t.fee).ok)throw Error('Não consegui guardar a parcela.');
    state.critical=next;
    return pay?t.fee:0;
   }
   function endCritical(){
    if(!state.critical)throw Error('Empréstimo crítico ausente.');
    state.critical=criticalState({...state.critical,ended:true});
   }
   function settleDebt(days=1){
    integer(days,'daily debt days',1,1);
    const fee=state.debt?(state.projectDebt?projectFee(state.debt):Math.min(DEBT-state.debt,12,Math.ceil(.06*state.debt))):0;
    state.debt+=fee;return fee;
   }
   return Object.freeze({unlimited,availableCash,compactFestival,settleDebt,takeCritical,settleCritical,endCritical,snapshot,exportProfile,paid,receipts:()=>receipts.slice(),setPrice,offer,admit,camp,serve,
   visitor,restock,charge,refund,loan,creditOffer,menu,serveOrder,restockSku,receiveDepot,setProductPrice,loanAvailable:canIssue});
 }
 return Object.freeze({VERSION,criticalTerms,create,admissionIntervalMs,products,unitCap,roundCap});
});

