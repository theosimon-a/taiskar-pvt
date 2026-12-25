/* Shop-floor policy. No storage, DOM or asynchronous timers.
 * Ledger owns all money and stock; the operation clock owns toilet downtime. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_SERVICES=api;
})(globalThis,()=>{
  'use strict';
  const CREW=45, CLEAN_MS=23000, CREW_MS=12500, DIRT=13, MIN_CLEAN=31;
  const upgrades=Object.freeze({
    food:Object.freeze({id:'food-upgrade',label:'Segunda chapa',cost:460,detail:'Preparo de pedidos em 3,0 s em vez de 5,8 s. O estoque fica no Depósito.'}),
    wc:Object.freeze({id:'wc-expansion',label:'Segunda cabine',cost:330,detail:'Dois atendimentos em paralelo e limpeza menos frequente.'})
  });
  const data=Object.freeze({
    water:{ref:6,thirst:.55,food:0,bladder:.19},drink:{ref:18,thirst:.27,food:0,bladder:.23},
    isotonic:{ref:12,thirst:.48,food:0,bladder:.17},meal:{ref:24,thirst:-.035,food:.78,bladder:.045},
    veggie:{ref:22,thirst:-.015,food:.67,bladder:.035}
  });
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  // Read-only audience meter, driven by operational time; no save schema changes.
  const audienceKeys=['sound','bar','food','wc'];
  const audienceLabels={
    sound:{quiet:'Pouco som onde o público está',power:'Pista sem som',good:'Cobertura da pista'},
    bar:{queue:'Espera longa no bar',empty:'Pedido sem estoque',closed:'Bar indisponível',failed:'Desistências no bar',good:'Bebidas atendidas'},
    food:{queue:'Espera longa no food truck',empty:'Pedido sem estoque',closed:'Cozinha indisponível',failed:'Desistências na comida',good:'Pedidos atendidos'},
    wc:{queue:'Espera longa pelo banheiro',closed:'Banheiro fechado para limpeza',failed:'Desistências no banheiro',good:'Banheiro atendendo'}
  };
  // Until the guest reaches the counter, an empty shelf is not known to them.
  // The planned basket is stored with the usual physical service route.
  function wantedOrder(v,p,policy,menu){
    if(!Object.values(menu).some(i=>i.station===p.station&&i.stock===0))return choose(v,p,policy,menu);
    const assumed=Object.fromEntries(Object.entries(menu).map(([id,i])=>[id,i.station===p.station&&i.stock===0?{...i,stock:p.station==='bar'?3:2}:i]));
    return choose(v,p,policy,assumed);
  }
  // Pure counter quote, used only once the first guest physically reaches
  // service. Revalidate prices, stock and station before choosing a substitute.
  function counterOrder(v,p,policy,menu,basket){
    const entries=Object.entries(basket||{}), none={items:null,missing:[]};
    if(!entries.length||entries.some(([id,q])=>!Number.isSafeInteger(q)||q<1||menu[id]?.station!==p.station))return none;
    if(entries.reduce((sum,[id,q])=>sum+menu[id].price*q*100,0)>v.budgetCents)return none;
    const missing=entries.filter(([id])=>menu[id].stock===0).map(([id])=>id);
    const blocked=entries.some(([id,q])=>menu[id].stock<q);
    return {items:blocked?choose(v,p,policy,menu):basket,missing,stockShort:blocked};
  }
  function createAudience(){
    const recent=new Map(), missing=new Map(), meters={};
    let at=null;
    function service(station,id,ok,now){
      if(station!=='sound'&&audienceKeys.includes(station)){
        let m=recent.get(station);if(!m)recent.set(station,m=new Map());
        m.set(id,{value:ok?.97:.12,time:now,why:ok?'good':'failed'});
      }
    }
    function stock(sku,id,now){
      let m=missing.get(sku);if(!m)missing.set(sku,m=new Map());
      m.set(id,now);
    }
    function shortages(now,menu){
      const rows=[];
      for(const [sku,m] of missing){
        const i=menu[sku];
        if(!i||i.stock>0){missing.delete(sku);continue;}
        for(const [id,t] of m)if(now-t>22)m.delete(id);
        if(m.size)rows.push({sku,label:i.label,station:i.station,count:m.size});
        else missing.delete(sku);
      }
      return rows.sort((a,b)=>b.count-a.count||a.sku.localeCompare(b.sku));
    }
    function step(now,subjects,env){
      if(at!==null&&now-at<.6)return;
      const dt=at===null?1:Math.min(3,Math.max(.01,now-at));at=now;
      const active=new Set(subjects.map(p=>p.id)), absent={};
      const gap=shortages(now,env.menu);
      for(const i of gap){
        absent[i.station]??=new Map();
        for(const [id,t] of missing.get(i.sku))if(active.has(id))absent[i.station].set(id,Math.max(t,absent[i.station].get(id)??-1));
      }
      for(const key of audienceKeys){
        let votes=0,sum=0,n=0,why={};
        const history=recent.get(key);
        if(history)for(const [id,e] of history)if(!active.has(id)||now-e.time>30)history.delete(id);
        const add=(value,weight,reason)=>{
          n++;votes+=weight;sum+=weight*clamp(value);
          if(reason!=='good')why[reason]=(why[reason]||0)+(1-clamp(value))*weight;
        };
        for(const p of subjects){
          if(key==='sound'){
            if(!p.floor)continue;
            if(p.outage){add(.06,1,'power');continue;}
            if(!p.field||!['sub','mid','high'].every(k=>Number.isFinite(p.field[k])))continue;
            const signal=clamp(acoustic(p.field,env.crowd)*(1+.19*clamp(p.groove||0,-1,1)));
            add(.18+.80*(1-Math.exp(-signal*3.8)),1,signal<.23?'quiet':'good');
            continue;
          }
          const d=p.station===key, e=history?.get(p.id), missingAt=absent[key]?.get(p.id);
          const waits=d&&(p.queued===true||(p.queued==null&&p.wait>0));
          const completed=e?.why==='good'&&(missingAt==null||e.time>=missingAt);
          const threshold={bar:.75,food:.8,wc:.77}[key];
          // Demand isn't a service failure. Do not score thirsty people who
          // haven't ordered anything. A closed service only matters to those
          // trying to use it, or currently in urgent need with no alternative.
          if(d&&p.servingWC){
            add(.96,1,'good');
          }else if((env[key]===false||key==='wc'&&d&&env.wcOpen?.(p.unit)===false)&&(d||p[key]>=threshold)){
            add(.26,1,'closed');
          }else if(missingAt!=null&&!completed){
            add(.38,1,'empty');
          }else if(waits){
            const nominal=Math.max(3,Number(env.unitSeconds?.(key,p.unit)??env.serviceSeconds?.[key])||7),grace=nominal+2.5;
            const patience=Math.max(grace+7,Number(p.patience)||21);
            const delay=clamp((Math.max(0,p.wait)-grace)/(patience-grace));
            add(.97-.71*delay,1,delay>.08?'queue':'good');
          }else if(e){
            add(e.value,1-.57*(now-e.time)/30,e.why);
          }
        }
        const m=meters[key]||null;
        const reason=Object.keys(why).sort((a,b)=>why[b]-why[a])[0]||'good';
        if(!votes){meters[key]={value:null,smoothed:null,sample:0,reason:'Sem atendimento para avaliar'};continue;}
        const target=sum/votes;
        const smoothed=m?.smoothed==null?target:m.smoothed+(target-m.smoothed)*(1-Math.exp(-dt/3.6));
        meters[key]={value:Math.round(100*smoothed),smoothed,sample:n,reason:audienceLabels[key][reason]};
      }
    }
    function view(now,menu){
      const result={};
      for(const k of audienceKeys){
        const m=meters[k];
        result[k]=m?{value:m.value,sample:m.sample,reason:m.reason}:{value:null,sample:0,reason:'Sem atendimento para avaliar'};
      }
      return {...result,shortages:shortages(now,menu)};
    }
    return Object.freeze({service,stock,step,view});
  }

  function roll(id,round,salt){
    let x=2166136261^Math.imul(round,0x9e3779b1)^salt;
    for(let i=0;i<id.length;i++)x=Math.imul(x^id.charCodeAt(i),16777619);
    x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);
    return ((x^(x>>>15))>>>0)/4294967296;
  }
  // Native probe coefficients, intentionally not electrical watts or calibrated dB.
  // All bands need reach; making one very loud cannot cover for dead mid/high.
  function acoustic(field,crowd=16){
    if(!field||!['sub','mid','high'].every(k=>Number.isFinite(field[k])&&field[k]>=0))return 0;
    const n=Math.max(1,Math.min(132,Number(crowd)||16)),d=1+.47*Math.sqrt((n-1)/131);
    const [sub,mid,high]=['sub','mid','high'].map(k=>1-Math.exp(-field[k]*1.1/d));
    const blend=.43*mid+.29*high+.28*sub, balance=Math.min(mid,high)*.21+Math.min(sub,mid)*.13;
    return clamp(blend*.66+balance-.22*Math.max(0,sub-mid-.26));
  }
  function choose(v,p,policy,menu){
    const {station,round,queue=0}=p;
    const need=station==='food'?p.hunger:v.thirst;
    // A well covered dance floor makes larger orders more likely. No credit,
    // allowance or free product is created here or in the acoustic model.
    const groove=station==='bar'?clamp(p.groove||0,-1,1):0;
    const sound=station==='bar'?clamp(acoustic(p.acoustic,p.crowd)+.18*groove):0;
    if(!Number.isFinite(need)||need<(station==='food'?.45:.43-sound*.035)||v.restedMs>0||round>36)return null;
    // Prices change willingness, not just spend. Deliberate de-correlation
    // from queue slot keeps tastes stable while walking or reopening.
    const intent=roll(v.id,round,station==='food'?71:17),party=roll(v.id,0,15),
      heat=clamp((policy?.heat||1)-1,0,.6);
    const maxUnits=station==='food'?(party>.86&&p.hunger>.64?2:1):
      need>.72&&intent+sound*.11+groove*.065>.56?3:intent+sound*.13+groove*.105>.38?2:1;
    let budget=v.budgetCents, relief=0;
    const selected={};
    function score(item,i){
      const d=data[item.id], mood=clamp(p.stress||0);
      const pricePenalty=.49*(item.price/d.ref-1);
      const bias=roll(v.id,0,31+Object.keys(data).indexOf(item.id)*171)-.5;
      const care=roll(v.id,round,105+i*73);
      const taste=item.id==='drink'?.14+groove*.095+v.drinkBias*.79+(party-.52)*.37:
        item.id==='water'?.10+need*.40+heat*.31:
        item.id==='isotonic'?.19+heat*.24+need*.22:
        item.id==='meal'?.31+need*.28:.32+need*.24;
      const repeat=(selected[item.id]||0)*(item.id==='water'?.09:.28);
      return taste+bias*.60-pricePenalty-repeat-mood*.11-queue*.012+care*.13+sound*(item.id==='drink'?.16:.075);
    }
    for(let n=0;n<maxUnits;n++){
      let best=null,bestScore=-Infinity;
      for(const [i,item] of Object.values(menu).entries()){
        if(!data[item.id]||item.station!==station||item.stock<=(selected[item.id]||0)||item.price*100>budget)continue;
        const s=score(item,i)-n*.075;
        if(s>bestScore){best=item;bestScore=s;}
      }
      if(!best||bestScore<(need>.78?.02:.17))break;
      selected[best.id]=(selected[best.id]||0)+1;
      const d=data[best.id];
      budget-=best.price*100;relief+=station==='food'?d.food:d.thirst;
      if(n===0&&intent<.39-groove*.09&&relief>need*.84)break;
      // A shareable extra is possible, but won't make one NPC permanently full.
      if(relief>need*1.38&&intent<.84-groove*.12)break;
    }
    return Object.keys(selected).length?selected:null;
  }
  function effects(items,amount){
    let hydration=0, food=0, bladder=0, primary=null;
    for(const [id,n] of Object.entries(items)){
      const d=data[id]; if(!d)continue;
      if(!primary)primary=id;
      hydration+=d.thirst*Math.sqrt(n);food+=d.food*Math.sqrt(n);bladder+=d.bladder*n;
    }
    return {ok:true,paid:amount*100,hydration:clamp(hydration,-.10,.81),food:clamp(food,0,.89),
      bladder:clamp(bladder,0,.64),primary};
  }
  const group=id=>/^(bar|food|wc)[23]?$/.exec(id)?.[1]||null;
  const numberOf=id=>/[23]$/.test(id)?id.slice(-1):'1';
  const unitLabel=id=>({bar:'Bar',food:'Food Truck',wc:'Banheiro'})[group(id)]+' '+numberOf(id);
  const unitKind=(kind,id)=>id===group(id)?kind:kind+'-'+id;
  // An absent flag is the legacy/open default. Keep it with the owned ID even while stored.
  const manualClosed=(s,id)=>s?.closedUnits?.includes(id)===true;
  function setManualClosed(s,id,closed){
    if(!group(id)||typeof closed!=='boolean')throw Error('Posto de atendimento inválido.');
    const {closedUnits=[],...rest}=s||reserveState;
    const next=closed?Array.from(new Set([...closedUnits,id])).sort():closedUnits.filter(q=>q!==id);
    return next.length?{...rest,closedUnits:next}:rest;
  }
  const reserveState=Object.freeze({cleanliness:100,cleanUntil:0,crewUntil:0,crewId:null});
  const toilets=['wc','wc2','wc3'];
  const crewFloors=(globalThis.PVT_RAVE_TYCOON||
    (typeof module==='object'&&module.exports?require('./pvt_rave_tycoon.js'):null))?.moneyFloor||Object.freeze([80,160,300]);
  const defaultPlan=Object.freeze({renew:false,floor:crewFloors[0],due:null});
  const crewPlan=(s,id)=>s?.crewPlans?.[id]||defaultPlan;
  const planValid=p=>p&&typeof p.renew==='boolean'&&crewFloors.includes(p.floor)&&
    (p.due===null||p.renew&&Number.isSafeInteger(p.due)&&p.due>=0);
  function setCrewPlan(s,id,plan){
    if(!toilets.includes(id)||!planValid(plan))throw Error('Preferência de limpeza inválida.');
    const {crewPlans={},...rest}=s||reserveState,all={...crewPlans};
    if(plan.renew||plan.floor!==defaultPlan.floor)all[id]={renew:plan.renew,floor:plan.floor,due:plan.due};else delete all[id];
    return Object.keys(all).length?{...rest,crewPlans:all}:rest;
  }
  function crewDues(s,now){
    return toilets.filter(id=>{const p=crewPlan(s,id);return p.renew&&p.due!==null&&p.due<=now&&at(s,id).crewUntil<=now;});
  }
  function nextCleaningTurn(s){
    let out=mapUnits(s,u=>initial(u.cleanUntil?100:u.cleanliness));
    // In a non-festival night, 07h is followed by a quiet day. The next reservation
    // only gets its charge when the next night actually starts, not at the review.
    for(const id of toilets){const p=crewPlan(out,id);if(p.renew&&p.due!==null)out=setCrewPlan(out,id,{...p,due:0});}
    return out;
  }
  const at=(s,id='wc')=>(id==='wc'?s:s?.byUnit?.[id])||reserveState;
  function withUnit(s,id,next){
    if(id==='wc')return {...next,...(s?.byUnit?{byUnit:s.byUnit}:{}),...(s?.closedUnits?.length?{closedUnits:s.closedUnits}:{}),
      ...(s?.crewPlans?{crewPlans:s.crewPlans}:{})};
    return {...at(s),byUnit:{...s?.byUnit,[id]:next}};
  }
  function mapUnits(s,fn){
    let out=s||reserveState;
    for(const id of ['wc','wc2','wc3']){
      const prior=at(s,id);if(id!=='wc'&&!s?.byUnit?.[id])continue;
      const row=fn(prior,id);if(prior!==row)out=withUnit(out,id,row);
    }
    return out;
  }
  function initial(cleanliness=100){return {cleanliness,cleanUntil:0,crewUntil:0,crewId:null};}
  function restoreOne(src, elapsed, rows, id){
    if(src==null)return initial();
    const {cleanliness,cleanUntil,crewUntil,crewId}=src;
    if(!Number.isInteger(cleanliness)||cleanliness<0||cleanliness>100||
      !Number.isSafeInteger(cleanUntil)||cleanUntil<0||cleanUntil>elapsed+CLEAN_MS||
      !Number.isSafeInteger(crewUntil)||crewUntil<0||
      (crewUntil>elapsed&&(typeof crewId!=='string'||!rows.some(r=>r.kind==='cleaning-shift'&&r.type==='charge'&&r.id===crewId&&r.amount===-CREW)||
        rows.some(r=>r.kind==='cleaning-shift'&&r.type==='refund'&&r.id===crewId)||
        (id==='wc'? /^cleaning-shift-wc[23]:/.test(crewId) : !crewId.startsWith('cleaning-shift-'+id+':')))))
      throw Error('Estado dos banheiros inválido. Progresso preservado.');
    return step({cleanliness,cleanUntil,crewUntil,crewId},elapsed,{automatic:false});
  }
  function restore(src,elapsed,rows){
    const base=restoreOne(src,elapsed,rows,'wc'),closedUnits=src?.closedUnits;
    if(closedUnits!==undefined){
      if(!Array.isArray(closedUnits)||closedUnits.length>9||closedUnits.some(id=>typeof id!=='string'||!group(id))||
          new Set(closedUnits).size!==closedUnits.length)throw Error('Estado dos postos fechado ou aberto inválido. Progresso preservado.');
      if(closedUnits.length)base.closedUnits=closedUnits.slice().sort();
    }
    if(src?.crewPlans!==undefined){
      const p=src.crewPlans;
      if(!p||Array.isArray(p)||typeof p!=='object'||Object.entries(p).some(([id,val])=>!toilets.includes(id)||!planValid(val)))
        throw Error('Preferência de renovação da limpeza inválida. Progresso preservado.');
      if(Object.keys(p).length)base.crewPlans=Object.fromEntries(Object.entries(p).map(([id,val])=>[id,{renew:val.renew,floor:val.floor,due:val.due}]));
    }
    const extra=src?.byUnit;
    if(extra===undefined)return base;
    if(!extra||Array.isArray(extra)||typeof extra!=='object'||Object.keys(extra).some(id=>!['wc2','wc3'].includes(id)||!extra[id]))
      throw Error('Estado por unidade dos banheiros inválido. Progresso preservado.');
    return {...base,byUnit:Object.fromEntries(Object.entries(extra).map(([id,s])=>[id,restoreOne(s,elapsed,rows,id)]))};
  }
  // One alert describes one physical line; the food truck has only three queue slots.
  function queueAlert(units,hiddenUnit=null){
    return Object.values(units||{}).filter(v=>v.id!==hiddenUnit&&v.waitSeconds>9&&v.queue>=(v.type==='food'?3:4))
      .sort((a,b)=>b.waitSeconds-a.waitSeconds||b.queue-a.queue||a.id.localeCompare(b.id))[0]||null;
  }
  function stateView(s,now){
    const cleaning=s.cleanUntil>now, crewHired=s.crewUntil>now;
    return {cleaning,crewHired,cleanSeconds:Math.ceil(Math.max(0,s.cleanUntil-now)/1000),open:!cleaning&&s.cleanliness>=MIN_CLEAN};
  }
  function step(s,now,opt={}){
    let t=s;
    if(t.cleanUntil&&t.cleanUntil<=now)t={...t,cleanUntil:0,cleanliness:100};
    if(t.crewUntil&&t.crewUntil<=now)t={...t,crewUntil:0,crewId:null};
    if(opt.automatic!==false&&t.crewUntil>now&&!t.cleanUntil&&t.cleanliness<=42&&!opt.occupied)
      t={...t,cleanUntil:now+CREW_MS};
    return t;
  }
  function use(s,now,units=1){
    const q=stateView(s,now);
    if(!q.open)return null;
    return {...s,cleanliness:Math.max(0,s.cleanliness-Math.ceil(DIRT/units))};
  }
  function clean(s,now,occupied=false){
    const q=stateView(s,now);
    if(occupied||q.cleaning||s.cleanliness===100)return null;
    return {...s,cleanUntil:now+(q.crewHired?CREW_MS:CLEAN_MS)};
  }
  return Object.freeze({CREW,CLEAN_MS,upgrades,choose,wantedOrder,counterOrder,createAudience,effects,roll,acoustic,group,unitLabel,unitKind,manualClosed,setManualClosed,crewFloor:crewFloors,crewPlan,setCrewPlan,crewDues,nextCleaningTurn,queueAlert,at,withUnit,mapUnits,initial,restore,stateView,step,use,clean});
});
