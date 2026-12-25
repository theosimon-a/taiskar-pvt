/* The order is chosen before the queue. Only handing it over can consume a unit. */
(function(root){
  'use strict';
  function create({pressure:P,ledger,operations,live,onSale=()=>{},heatWave=false,serviceAllowance=false}) {
    const phase=()=>operations.snapshot().phase.id;
    const hot=()=>heatWave&&Math.floor(operations.snapshot().elapsedMs/20000)===10;
    function menu(){
      const {stock,water}=ledger.snapshot();
      return {water:{stock:water,cents:500},drink:{stock:stock-water,cents:1400}};
    }
    function label(){
      const {water,drink}=menu();
      return 'Água '+water.stock+' · Drink '+drink.stock;
    }
    function step(v,state,dtMs,policy={},finishing=false) {
      const phaseId=phase(),queued=state==='waitBar'||state==='service';
      const dancing=state==='dance'||state==='linger';
      let visitor=P.updateVisitor(v,{dtMs,phaseId,dancing,queued:queued&&!finishing});
      const rate=policy.heat??(hot()?1.4:1);
      // Arrival thirst rises first. Later rounds need a real dance interval.
      if(dancing||v.servings>0){
        const exposure=dancing?rate:queued?.52:.2;
        const pace=v.servings===0?1:Math.min(3.35,Math.sqrt(policy.duration||1));
        const speed=v.servings===0?.011:.008;
        visitor.thirst=Math.min(1,v.thirst+exposure*dtMs*.001*speed*v.heatSensitivity/pace);
      }
      if(queued&&!finishing){
        if(policy.shortPatience)visitor.waitedMs+=dtMs*.15;
        const result=P.abandoned(visitor,{phaseId});
        if(result.abandoned)operations.barHype(result.hypeDelta);
        return result;
      }
      return {visitor};
    }
    function choice(v,policy={}) {
      // Availability at the counter is intentionally independent of what a guest wants.
      if(v.servings>=36)return null;
      const adjusted={...v,drinkBias:v.drinkBias+(policy.drink?.41:.14)-(v.servings%2?.08:0)};
      const requested=P.choose(adjusted,{phaseId:phase(),menu:{
        water:{stock:1,cents:500},drink:{stock:1,cents:1400}},allowRepeat:true});
      return requested?.id||null;
    }
    function checkout(v,product,commit) {
      if(!live()||v.waitedMs>=P.patience(v,phase()))return false;
      const item=menu()[product];
      if(!item?.stock||item.cents>v.budgetCents||v.restedMs>0)return false;
      const sale=ledger.serve(v.id,true,product,v.servings+1);
      if(!sale.ok)return false;
      const result=P.served(v,{id:product,cents:item.cents});
      commit(result.visitor);
      operations.barHype(result.hypeDelta);
      onSale(sale.receipt);
      return true;
    }
    return {label,menu,step,choice,checkout,enter(id,price=25,policy={}){
      const v=P.createVisitor({id});
      v.thirst+=.085;
      const allowance=Math.sqrt(policy.duration||1)*1.67;
      v.budgetCents=Math.max(500,Math.round(v.budgetCents*allowance-Math.max(0,price-25)*68));
      if(serviceAllowance)v.budgetCents=Math.round(v.budgetCents*1.92)+900;
      v.patienceMs+=4500;
      return v;
    }};
  }
  const api=Object.freeze({create});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_BAR=api;
})(globalThis);
