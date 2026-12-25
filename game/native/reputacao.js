/* One numeric reputation for every gate and price list. Completed hundreds
 * are permanent stars. Performers and closing losses can only use points
 * earned towards the next star. Receipts and live time witness each award. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_REPUTATION=api;
})(globalThis,()=>{
 'use strict';
 const steps=Object.freeze([
  {id:'gate6',name:'6 ingressos pagos',pts:2},
  {id:'bar4',name:'4 clientes no bar',pts:2},
  {id:'floor30',name:'5 pessoas dançando por 30 s com animação 45',pts:2},
  {id:'gate12',name:'12 ingressos pagos',pts:1},
  {id:'bar8',name:'8 clientes no bar',pts:2},
  {id:'peak35',name:'8 pessoas dançando por 35 s no pico com animação 63',pts:3},
  {id:'goal',name:'Meta de ingressos',pts:3},
  {id:'food4',name:'4 pedidos de comida',pts:1},
  {id:'return',name:'6 pedidos de quem voltou ao bar',pts:2}
 ].map(Object.freeze));
 const max=steps.reduce((n,a)=>n+a.pts,0),limit=2**steps.length-1;
 const int=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
 const cap=100000000;
 const rank=n=>({stars:Math.floor(n/100),points:n%100});
 const badge=(n,progress=false)=>{
  const {stars,points}=rank(n);
  return (stars?'★ '+stars+(points||progress?' · ':''):'')+
    (points||!stars||progress?points+(progress?'/100':' pts'):'');
 };
 const title=n=>{
  const {stars,points}=rank(n);
  return [stars?stars+(stars===1?' estrela':' estrelas'):'',points||!stars?points+' pts':''].filter(Boolean).join(' + ');
 };
 const bonus=(mask)=>steps.reduce((n,a,i)=>n+(mask&(1<<i)?a.pts:0),0);
 const score=s=>Math.min(cap,s.base+bonus(s.mask)-s.spent);
 function spend(s,cost){
  const balance=score(s);
  if(!int(cost,1,99)||balance%100<cost)throw Error('Faltam pontos de reputação. As estrelas ficam com você.');
  return {...s,spent:s.spent+cost};
 }
 function begin(c,m,op,s){
  if(s===undefined)return {v:2,night:c.night,base:c.reputation??35,spent:0,soldAt:m.sold,barAt:m.uniqueBar,
    foodAt:m.foodOrders||0,roundsAt:(m.drinks||0)-m.uniqueBar,floor:0,peak:0,mask:0};
  const keys=['v','night','base','spent','soldAt','barAt','foodAt','roundsAt','floor','peak','mask'];
  if(!s||Object.keys(s).length!==keys.length||!keys.every(k=>Object.hasOwn(s,k))||
    s.v!==2||s.night!==c.night||!int(s.base,0,cap)||!int(s.spent,0,s.base%100+max)||
    !int(s.foodAt,0,m.foodOrders||0)||!int(s.roundsAt,0,(m.drinks||0)-m.uniqueBar)||
    Math.floor(score(s)/100)<Math.floor(s.base/100)||!int(s.soldAt,0,m.sold)||!int(s.barAt,0,m.uniqueBar)||
    !int(s.floor,0,Math.min(30000,op?.elapsedMs??600000))||!int(s.peak,0,Math.min(35000,op?.elapsedMs??600000))||
    !int(s.mask,0,limit)||score(s)!==(c.reputation??35)||
    (s.mask&1)&&m.sold-s.soldAt<6||(s.mask&2)&&m.uniqueBar-s.barAt<4||(s.mask&4)&&s.floor!==30000||
    (s.mask&8)&&m.sold-s.soldAt<12||(s.mask&16)&&m.uniqueBar-s.barAt<8||(s.mask&32)&&s.peak!==35000||
    (s.mask&64)&&m.sold-s.soldAt<20||(s.mask&128)&&m.foodOrders-s.foodAt<4||
    (s.mask&256)&&m.drinks-m.uniqueBar-s.roundsAt<6)
    throw Error('Trilha de reputa\u00e7\u00e3o inconsistente; perfil preservado.');
  return {...s};
 }
 // Called with only Operations' real live-time difference, never wall time or page load.
 function advance(s,{m,flow,op,liveDelta,goal}){
  if(!int(liveDelta,1,50))return {state:s,granted:[],points:score(s)};
  const danced=flow.dancing||0, sold=m.sold-s.soldAt,bar=m.uniqueBar-s.barAt;
  const floor=danced>=5&&op.hype>=45?Math.min(30000,s.floor+liveDelta):s.floor;
  const peak=op.phase.id==='peak'&&danced>=8&&op.hype>=63?Math.min(35000,s.peak+liveDelta):s.peak;
  const pass=[sold>=6,bar>=4,floor>=30000,sold>=12,bar>=8,peak>=35000,sold>=Math.max(20,goal||20),
    m.foodOrders-s.foodAt>=4,m.drinks-m.uniqueBar-s.roundsAt>=6];
  const granted=[];let mask=s.mask;
  for(let i=0;i<steps.length;i++)if(pass[i]&&!(mask&(1<<i))){mask|=1<<i;granted.push({...steps[i],pts:steps[i].pts});}
  const next=mask===s.mask&&floor===s.floor&&peak===s.peak?s:{...s,mask,floor,peak};
  return {state:next,granted,points:score(next)};
 }
 function progress(s,m,goal){
  if(!s)return [];
  const values=[m.sold-s.soldAt,m.uniqueBar-s.barAt,Math.floor(s.floor/1000),m.sold-s.soldAt,m.uniqueBar-s.barAt,Math.floor(s.peak/1000),m.sold-s.soldAt,(m.foodOrders||0)-s.foodAt,(m.drinks||0)-m.uniqueBar-s.roundsAt];
  const req=[6,4,30,12,8,35,Math.max(20,goal||20),4,6];
  return steps.map((a,i)=>({...a,pts:steps[i].pts,done:!!(s.mask&(1<<i)),value:Math.min(values[i],req[i]),target:req[i],label:a.name}));
 }
 function need(item,n,cash,qty=1,owned=false){
  const requiredNight=item.night||1, requiredRep=item.rep||0;
  const shortCash=owned?0:Math.max(0,item.price*qty-cash),shortRep=owned?0:Math.max(0,requiredRep-n.reputation);
  const shortNight=owned?0:Math.max(0,requiredNight-n.night);
  const {stars:requiredStars,points:requiredPoints}=rank(requiredRep),{stars:currentStars}=rank(n.reputation);
  const shortStars=owned?0:Math.max(0,requiredStars-currentStars);
  return {ok:!(shortCash||shortRep||shortNight),requiredNight,requiredRep,requiredStars,requiredPoints,shortCash,shortRep,shortStars,shortNight};
 }
 // Project orders apply the same gates to missing pieces only, adding their costs.
 function needSet(items,n,cash){
  const p=items.reduce((a,b)=>({price:a.price+b.price,rep:Math.max(a.rep,b.rep||0),night:Math.max(a.night,b.night||1)}),{price:0,rep:0,night:1});
  return need(p,n,cash,1,items.length===0);
 }
 function missing(x,money=n=>'R$ '+n){
  return [x.shortCash?money(x.shortCash):'',x.shortRep?(x.shortStars?'atingir '+title(x.requiredRep):x.shortRep+' '+(x.shortRep===1?'ponto':'pontos')+' de reputação'):'',
    x.shortNight?'chegar \u00e0 Noite '+x.requiredNight:''].filter(Boolean).join(' e ');
 }
 return Object.freeze({steps,max,rank,badge,title,spend,begin,advance,score,progress,need,needSet,missing});
});
