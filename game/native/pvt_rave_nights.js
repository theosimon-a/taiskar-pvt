/* Campaign design. Schedules use played milliseconds. Cash and durable ownership live in the ledger. */
(function(root,factory) {
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.PVT_RAVE_NIGHTS=api;
})(globalThis,()=>{
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const investments={
    cooler:{kind:'bar-cooler',price:860,night:2,rep:35,label:'Geladeira',watts:400,effect:'Bebida pronta em 5,1 s, no lugar de 6,8 s.'},
    draft:{kind:'bar-draft',price:3450,night:6,rep:92,label:'Linha de serviço',watts:640,requires:'cooler',effect:'Dois pontos de preparo. Pedidos a cada 2,9 s.'},
    check:{kind:'gate-scanner',price:1220,night:3,rep:40,label:'Leitor de pulseiras',effect:'Conferência em 2,4 s por pessoa.'},
    fast:{kind:'gate-fast',price:4270,night:7,rep:100,label:'Catraca óptica',requires:'check',watts:130,effect:'Valida cada pulseira em 1,15 s.'},
    canopy:{kind:'stage-canopy',price:1740,night:4,rep:45,label:'Nave Núcleo',key:'pvt_tendas_nave_nucleo',effect:'Sombra sobre a pista. Diminui a sede nas noites quentes.'},
    economy:{kind:'generator-eco',price:2140,night:6,rep:51,label:'Regulador',effect:'Reduz o consumo de diesel em 24%.'},
    lights:{kind:'stage-lights',price:220,night:1,rep:36,label:'Luz cênica',watts:450,effect:'Quatro refletores acompanham a batida e atraem público.'},
    laser:{kind:'stage-laser',price:680,night:3,rep:45,label:'Par de lasers',watts:350,requires:'lights',effect:'Dois emissores com montagem e direção ajustáveis. Mais interesse no pico.'},
    screen:{kind:'stage-screen',price:930,night:4,rep:50,label:'Painel de LED',watts:250,requires:'lights',effect:'LED na frente da cabine: exibe a marca e deixa a cenografia livre. Libera a contratação do VJ.'},
    vj:{kind:'stage-vj',price:1480,night:5,rep:86,label:'Contratar VJ',watts:140,requires:'screen',effect:'Sequência de fractais, ondas e logo com transições e reação à faixa. O VJ segue nas próximas noites.'},
    fogMachine:Object.freeze({"kind":"stage-fog-machine","price":620,"night":6,"rep":92,"label":"Par de máquinas de fumaça","watts":400,"requires":"vj","effect":"Dois bocais junto à pista. Controle pelo VJ com luz e vídeo ligados. Circuito próprio de 400 W."})
  };
  const bills=[
    ['Primeira Noite','Conheça o público e atravesse a madrugada.','opening',1,1],
    ['Último ônibus','Chegadas em grupo até meia-noite.','bus',1.36,1],
    ['Vento quente','O pico de calor adianta os pedidos de água.','hot',1.04,1.38],
    ['Linha de grave','A pista pede subs ligados durante o pico.','bass',1.1,1.1],
    ['Sereno','O movimento cresce depois das 4h. Reserve diesel.','dawn',.93,.9],
    ['Bar da mata','Mais pedidos de drink e menos tempo na fila.','drink',1.03,.96],
    ['Rede curta','A iluminação da estrada soma 1 kW no pico.','grid',1.14,1],
    ['Comboio','Duas levas na estrada, uma na abertura e outra no pico.','rush',1.2,1.12],
    ['Pista livre','O público procura ingresso de até R$ 25.','local',1.22,1.07]
  ];
  const rank=r=>r>=300?'Circuito internacional':r>=200?'Festival':r>=100?'Referência':r>=85?'Residente':r>=66?'Circuito':r>=48?'Coletivo':r>=30?'Clareira':'Retomada';
  function charter(c) {
    const night=c.night,cycle=Math.floor(Math.max(0,night-2)/8);
    const index=night===1?0:1+((night-2+cycle*3)%8);
    const [title,hint,kind,demand,heat]=bills[index];
    const reputation=c.reputation??35;
    if(!Number.isInteger(reputation)||reputation<0||reputation>100000000)throw Error('Reputação inválida. Perfil preservado.');
    const difficulty=clamp(Math.floor((night-1)/3),0,9);
    const fee=night===1?0:Math.round((130+32*difficulty+Math.min(40,night)*4.8)/10)*10;
    const rotation=(night*11+cycle*7)%5;
    const target=night===1?20:22+difficulty*2+rotation;
    const stars=Math.floor(reputation/100),points=reputation%100;
    // Fame opens markets. Its effect on turnout and ticket tolerance
    // saturates, so a long festival still has to serve the crowd.
    const draw=Math.round(Math.min(124,reputation<=80?reputation:80+44*(1-Math.exp(-(reputation-80)/145))));
    return {title,hint,kind,demand,heat,night,cycle,reputation,stars,points,draw,rank:rank(reputation),difficulty,fee,target};
  }
  const serviceTimes=(kit={})=>({
    gateSeconds:(kit.fast?1.15:kit.check?2.4:4.05)*(kit.gateCrew||1),
    barSeconds:(kit.draft?2.9:kit.cooler?5.1:6.8)*(kit.barCrew??(kit.help?.55:1))
  });
  function rules(c,op,kit={},price=25) {
    const n=charter(c),phase=op.phase.id,peak=phase==='peak',warm=phase==='warmup',late=phase==='dawn';
    const promo=!!kit.promo, lights=!!kit.lights, laser=lights&&!!kit.laser, vj=lights&&!!kit.vj, t=op.elapsedMs/1000;
    const bus=n.kind==='bus'&&warm||n.kind==='rush'&&(warm||t>=228&&t<317);
    const hot=n.kind==='hot'&&peak||t>=184&&t<225;
    const rig=kit.rig||{},aim=clamp(((kit.coverage??75)-75)/100,-.38,.22);
    const art=kit.lit!==false&&(rig.art==='aster'&&warm||rig.art==='vitral'&&peak||rig.art==='obsidian'&&late);
    const headline=rig.stage==='scar'&&peak||rig.stage==='recife'&&late;
    const capacity=kit.capacity??16;
    const scale=Math.max(1,Math.pow(capacity/16,.71));
    const reach=kit.sound??1;
    const demand=(1+aim)*(art?1.17:1)*(headline?1.28:1)*(bus?1.22:1)*n.demand*(n.kind==='dawn'&&late?2.65:1)*(n.kind==='local'&&price>25?.57:1)*
      (promo?1.28:1)*(.86+n.draw*.004)*(kit.subs?1.07:1)*(kit.canopy?1.08:1)*(lights?1.045:1)*(laser?1.04:1)*(vj?1.055:1)*scale*reach;
    const {gateSeconds,barSeconds}=serviceTimes(kit);
    return {...n,promo,demand,capacity,bus,hot,gateSeconds,barSeconds,
      heat:n.heat*(kit.subs&&kit.doubleSubs?1.2:1)*(hot?1.38:1)*(kit.canopy?.84:1)*(lights?1.035:1)*(laser?1.04:1)*(vj?1.02:1),drink:n.kind==='drink',shortPatience:n.kind==='drink'||bus,
      bass:peak&&n.kind==='bass',extraGrid:n.kind==='grid'&&peak,
      waveSize:capacity>80?7:bus?6:promo||peak?4:late?2:3,
      stay:(kit.subs?(kit.doubleSubs?1.22:1.13):1)*(1+aim*.45)*(lights?1.025:1)*(laser?1.015:1)*(vj?1.055:1),
      goal:Math.min(Math.round(capacity*1.55),n.target+Math.floor((capacity-16)*.74)+(promo?7:0))};
  }
  function review(c,op,ledger,stats={},kit={}) {
    const n=rules(c,op,kit,ledger.price);
    const losses=(stats.walkouts||0)+(stats.missed||0);
    // Count completed orders, regardless of basket size or number of counters.
    const receipts=ledger.drinks+(kit.pads?ledger.foodOrders||0:0);
    const objectives=[
      [ledger.sold>=n.goal,ledger.sold+' / '+n.goal+' ingressos'],
      [receipts>=Math.ceil(n.goal*.44),receipts+' / '+Math.ceil(n.goal*.44)+' atendimentos'],
      [op.elapsedMs-op.liveMs<=15000,'Até 15 s sem energia'],
      [losses<=Math.max(4,Math.floor(ledger.sold*.27)),losses+' desistências · limite '+Math.max(4,Math.floor(ledger.sold*.27))]
    ];
    if(n.kind==='bass')objectives.push([(stats.bassMs||0)>=190000,'Subs por 190 s no pico']);
    if(n.kind==='local')objectives.push([(stats.fair||0)>=n.goal,'Ingressos populares · '+(stats.fair||0)+' / '+n.goal]);
    if(n.kind==='dawn')objectives.push([(stats.late||0)>=8,'8 entradas no amanhecer']);
    if(n.kind==='hot')objectives.push([(stats.water||0)>=12,'12 águas servidas']);
    if(n.kind==='drink')objectives.push([(stats.drink||0)>=10,'10 drinks servidos']);
    const met=objectives.filter(x=>x[0]).length;
    const won=op.outcome==='won',success=won&&met===objectives.length;
    // Recover through service milestones. A spoiled event can still lose trust.
    const change=success?2:!won?-5:met<2?-3:losses>ledger.sold*.65?-2:0;
    const next=clamp(n.reputation+change,n.stars*100,100000000);
    return {objectives,met,success,change:next-n.reputation,next,rank:rank(next),losses};
  }
  return Object.freeze({serviceTimes,investments,charter,rules,review,rank});
});

/* ASTRA_QA_FOG_MACHINE_nights */
// QA · two static, passive cases in the same opaque batch as the stage.
// Deck contact surfaces surveyed on the five native meshes, not their bounding boxes.
(function(root){
 'use strict';
 const positions=[
   [1.20,1.23,.8000], [1.83,1.23,.8000], [2.29,1.23,.8000],
   [2.55,2.62,.8601], [2.90,2.79,1.3376]
 ];
 const installed=k=>!!(k?.fogMachine&&k.lights&&k.vj&&k.screen&&(!k.pads||k.pads.stage));
 const frozen=Object.freeze, empty=frozen([]);
 const yaw=8*Math.PI/180, pitch=11*Math.PI/180;
 const ah=Math.cos(pitch), dz=ah*Math.cos(yaw), dy=Math.sin(pitch);
 function pair(space){
   const [span,back,h]=positions[space.tier], z=space.front-back;
   return [-1,1].map(side=>{
     const x=-59+side*span, y=2.3+h, dx=-side*ah*Math.sin(yaw);
     const point=t=>[x+t*dx,y+.405+t*dy,z+.184+t*dz];
     return {x,y,z,dx,point,side};
   });
 }
 let cached,answer;
 function outlets(state,floor){
   const o=state?.space,f=state?.frame;
   if(!installed(state?.owned)||!positions[o?.tier]||!Number.isFinite(o.front))return empty;
   // The stage frame already contains floor(x,z)-2.3. Never resample the terrain at a nozzle.
   if(cached&&cached.tier===o.tier&&cached.front===o.front&&cached.tx===f?.tx&&
     cached.tz===f?.tz&&cached.yaw===f?.yaw&&cached.lift===f?.lift)return answer;
   cached={tier:o.tier,front:o.front,tx:f?.tx,tz:f?.tz,yaw:f?.yaw,lift:f?.lift};
   const c=f?.c??1,s=f?.s??0;
   return answer=frozen(pair(o).map(({dx,point,side})=>{
     const [u,v,w]=point(.139),p=f?f.at(u,w):{x:u,z:w};
     return frozen({id:side<0?'fog-l':'fog-r',x:p.x,y:v+(f?.lift||0),z:p.z,dx:c*dx+s*dz,dy,dz:c*dz-s*dx});
   }));
 }
 // Called inside SET.emit('stage'), so MESH.within applies the same transform as outlets().
 const ids=frozen(['fog-l','fog-r']);
 const modes=frozen({off:'Desligado',manual:'Manual',clock:'Na batida',on:'Contínuo'});
 function setup(raw,legacy){
   const pct=(n,d)=>Number.isInteger(n)&&n>=0&&n<=100?n:d;
   const initial={mode:legacy?.fogMode==='on'?'on':'off',rate:1,amount:pct(legacy?.fogAmount,55)};
   const source=raw?.v===1?raw:null,heads={};
   for(const id of ids){
     const row=source?.heads?.[id];
     heads[id]=row?{
       mode:typeof row.mode==='string'&&Object.hasOwn(modes,row.mode)?row.mode:initial.mode,
       rate:[.5,1,2,4].includes(row.rate)?row.rate:1,
       amount:pct(row.amount,initial.amount)
     }:{...initial};
   }
   return {v:1,heads,spread:pct(source?.spread,pct(legacy?.fogSpread,48)),
     speed:pct(source?.speed,pct(legacy?.fogSpeed,42))};
 }
 const read=raw=>raw?.v===1?setup(raw):undefined;
 // Retain the native deck contacts. The selector looks at the casing and the
 // particle source remains at the physical lip of the nozzle.
 function points(space,frame){
   if(!positions[space?.tier])return empty;
   return pair(space).map(({x,y,z},i)=>{
     const p=frame?frame.at(x,z):{x,z};
     return {...p,y:y+.42+(frame?.lift||0),id:ids[i],name:i?'Direita':'Esquerda'};
   });
 }
 // Timing lives with the rig so opening a UI never starts a second beat loop.
 function controller(){
   const state=ids.map(()=>({until:0,cycle:null,sequence:null,rate:null,armed:false}));
   let online=false;
   function clear(){
     online=false;
     for(const s of state){s.until=0;s.cycle=null;s.sequence=null;s.rate=null;s.armed=false;}
   }
   function fire(id,settings,now){
     const i=ids.indexOf(id);
     if(!online||i<0||settings?.heads[id]?.mode!=='manual'||!settings.heads[id].amount||now<state[i].until+280)return false;
     state[i].until=now+420;return true;
   }
   function sample(enabled,settings,clock,now,outputs){
     if(!enabled||!settings){clear();outputs.fill(0);return;}
     online=true;
     const beats=clock?.status==='locked'&&Number.isFinite(clock.beatIndex)&&
       Number.isFinite(clock.phase)?clock.beatIndex+clock.phase:null;
     for(const [i,id] of ids.entries()){
       const head=settings.heads[id],s=state[i];
       let gain=0;
       if(head.mode==='on')gain=1;
       else if(head.mode==='manual')gain=+(now<s.until);
       if(head.mode!=='manual')s.until=0;
       if(head.mode==='clock'&&beats!==null){
         const phase=beats*head.rate,cycle=Math.floor(phase);
         if(s.sequence!==clock.sequence||s.rate!==head.rate||s.cycle===null||cycle<s.cycle){
           s.sequence=clock.sequence;s.rate=head.rate;s.armed=false;
         }else if(cycle>s.cycle)s.armed=true;
         s.cycle=cycle;
         const t=phase-cycle;
         if(s.armed)gain=t<.42?1-t/.60:0;
       }else{s.cycle=null;s.armed=false;}
       outputs[i]=gain*head.amount/100;
     }
   }
   return {sample,clear,fire};
 }

 function draw(b,state){
   if(!installed(state))return;
   for(const {x,y,z,point,side} of pair(state.layout.space)){
     const box=(a,h,d,w,t,l,col)=>b.box(x+a,y+h,z+d,w,t,l,col,15);
     const tube=(a,c,r,col,r2=r)=>b.rod(point(a),point(c),r,col,15,10,r2);
     // Folded base, enclosed pedestal, rubber isolation strip, chamfered steel casing.
     box(0,0,0,.423,.035,.446,'181f27');
     box(0,.035,0,.329,.188,.332,'344451');
     box(0,.223,0,.391,.024,.397,'101920');
     box(0,.247,0,.412,.274,.414,'25303c');
     box(0,.521,0,.366,.029,.396,'526575');
     // Recessed outlet fascia and retained feet, inside the surveyed shell.
      box(0,.291,.211,.385,.023,.012,'cd9053');
      box(0,.035,.128,.313,.046,.112,'0d151a');
      box(0,.035,-.128,.313,.046,.112,'0d151a');
      box(.123*side,.504,.105,.046,.014,.075,'b9c9c9');
     box(0,.371,-.211,.232,.089,.013,'12191e');
     box(.144*side,.336,.211,.029,.136,.012,'73c5b7');
     for(let i=0;i<4;i++)box(-.14*side,.347+.035*i,.211,.082,.016,.012,'0d151a');
     for(const k of [-1,1])box(.11*k,.55,-.052,.026,.067,.038,'18202a');
     box(0,.617,-.052,.246,.025,.038,'536570');
     tube(0,.073,.09,'121c24',.075);
     tube(.073,.128,.075,'84909a',.052);
     tube(.128,.139,.052,'d6a972');
     tube(.139,.139,.052,'deb479',.037);
     tube(.139,.115,.037,'10151b',0);
   }
 }
 function validate(ledger,items){
   const item=items.fogMachine;
   const rows=ledger.receipts().filter(r=>r.kind===item.kind);
   if(!rows.length)return;
   if(rows.length!==1||rows[0].type!=='charge'||rows[0].amount!==-item.price||
      ![item,items.vj,items.screen,items.lights].every(p=>ledger.paid(p.kind,p.price)))
      throw Error('Máquina de fumaça sem recibo válido ou sem o conjunto de VJ.');
 }
 root.PVT_RAVE_FOG_MACHINE=frozen({outlets,points,draw,installed,validate,ids,modes,setup,read,controller});
})(globalThis);
