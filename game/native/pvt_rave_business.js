/* Pure operating rules shared by the Tycoon controls, night sim and QA.
 * Power is always a projection of installed, switched equipment. */
(function(root,factory){
  const api=typeof module==='object'&&module.exports
    ?factory(require('./pvt_rave_site.js'),require('./pvt_rave_workshop.js'),require('./pvt_rave_nights.js'),
      require('./catalogo.js'),require('./pvt_rave_oficina.js')(require('./catalogo.js')),require('./pvt_rave_operations.js'),require('./pvt_rave_acustica.js'),require('./pvt_rave_services.js'))
    :factory(root.PVT_RAVE_SITE,root.PVT_RAVE_WORKSHOP,root.PVT_RAVE_NIGHTS,root.PVT_RAVE_CATALOG,
      root.PVT_RAVE_WORKBENCH,root.PVT_RAVE_OPERATIONS,root.PVT_RAVE_ACUSTICA,root.PVT_RAVE_SERVICES);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_BUSINESS=api;
})(globalThis,(S,W,N,C,M,O,A,SV)=>{
  'use strict';
  const generators=[
    {kind:'base',watts:4200,price:0,night:1,rep:0,label:'Portátil'},
    {kind:'generator-upgrade',watts:8500,price:340,night:1,rep:0,label:'Quadro de 8,5 kW'},
    {kind:'generator-tour',watts:12700,price:5750,night:6,rep:95,label:'Grupo de 12,7 kW'},
    {kind:'generator-grid',watts:18200,price:16200,night:14,rep:210,label:'Banco de 18,2 kW'},
    {kind:'generator-twin',watts:24600,price:26800,night:19,rep:300,label:'Dupla em paralelo · 24,6 kW'},
    {kind:'generator-plant',watts:32600,price:41900,night:25,rep:425,label:'Central trifásica · 32,6 kW'}
  ].map(Object.freeze);
  const refrigerationKeys=['cooler','draft'];
  const powerKey=(key,id)=>id==='bar'?key:key+':'+id;
  const extraWatts=Object.fromEntries(['bar2','bar3'].flatMap(id=>refrigerationKeys.map(k=>[powerKey(k,id),N.investments[k].watts])));
  const watts=Object.freeze({base:900,bar:300,bar2:300,bar3:300,food:180,food2:180,food3:180,office:100,circus:130,stage:600,road:1000,...C.watts,
    ...Object.fromEntries(W.all.filter(p=>p.watts).map(p=>['rig-'+p.id,p.watts])),
    ...Object.fromEntries(Object.entries(N.investments).filter(([,p])=>p.watts).map(([id,p])=>[id,p.watts])),
    ...extraWatts,...Object.fromEntries(W.laserPoints.map(p=>[p.kind,p.watts]))});
  const options=Object.freeze({nightMs:600000,capMl:60000,seed:122617,outageGraceMs:32000,longRecovery:true,stickyBreaker:true,watts});
  function generator(paid){
    let index=0;
    for(let i=1;i<generators.length;i++)if(W.owned(generators[i],paid)){
      if(index!==i-1)throw Error('Falta uma compra na linha do gerador.');
      index=i;
    }
    return {index,active:generators[index],next:generators[index+1]||null};
  }
  function channel(u,rec,env,enabled){
    const b=C.bv.get(rec.bay),p=M.pose(rec,env,u),bounds=env.lib?.get?.(u.key)?.bounds;
    const h=bounds?(bounds[1][1]-bounds[0][1])*.5:0;
    const frame=M.isHorn(u)&&bounds?{w:bounds[1][0]-bounds[0][0],d:bounds[1][2]-bounds[0][2],
      cx:(bounds[1][0]+bounds[0][0])*.5,cz:(bounds[1][2]+bounds[0][2])*.5,
      loaded:!!M.mounted(env.model,C.above.get(b.id)?.id)}:null;
    return {...p,frame,plate:b.parent?M.flange(M.support(b,env),u):null,level:b.level||1,root:C.rootOf(b.id),output:u.output,gain:rec.gain??(u.role==='monitor'?48:92),
      h:h*2,depth:bounds?bounds[1][2]-bounds[0][2]:.8,height:p.y-env.floor(p.x,p.z)+h,bay:rec.bay,role:u.role,sku:u.sku,enabled,
      zone:b.zone,stand:!!b.lift&&!['decor','booth'].includes(b.zone)&&!M.grounded(b,env)};
  }
  function reach(mounts,spots){return A.measure(mounts,spots.map(i=>S.spots[i])).coverage;}
  function fieldFor(mounts,layout){
    return A.measure(mounts,layout.spots.map(i=>(layout.seatPoints||S.spots)[i]),layout.space.tier,layout.site?.frames?.stage);
  }
  function build(rig,model,env,paid,campaign){
    const layout=env.layout||S.fixed(W.layout(rig,W.plot(paid))),lot=layout.lot;
    const pads=layout.build?.pads;
    const extras=Object.fromEntries(Object.entries(N.investments).map(([key,p])=>[key,W.owned(p,paid)]));
    const serviceUnits={};
    for(const id of pads?Object.keys(pads):['bar','food','wc']){
      const type=SV.group(id);if(!type)continue;
      if(type==='bar'){
        const own=key=>{const i=N.investments[key];return paid(SV.unitKind(i.kind,id),i.price);};
        const cooler=own('cooler');serviceUnits[id]={cooler,draft:cooler&&own('draft')};
      }else{
        const u=SV.upgrades[type],up=paid(SV.unitKind(u.id,id),u.cost);
        serviceUnits[id]=type==='wc'?{units:up?2:1}:{tier:up?2:1};
      }
    }
    const mounts=[];
    if(!pads||pads.stage)for(const u of model.own){
      const rec=model.state.placed[u.id];if(!rec)continue;
      const b=C.bv.get(rec.bay);
      const enabled=rec.on&&!model.state.off[u.circuit]&&u.watts>0;
      const display=env.lib?.get?.(u.key)?.name||u.sku;
      mounts.push({...channel(u,rec,{...env,model},enabled),id:u.id,key:u.key,name:display,
        circuit:u.circuit,select:!['decor','booth'].includes(b.zone)});
    }
    const subs=mounts.filter(u=>u.circuit==='grave'&&u.enabled);
    layout.mounts=mounts;
    // Occupy the footprint below a raised speaker too. Native collision starts
    // at the cabinet and otherwise lets a walking player enter a tripod.
    for(const m of mounts)if(m.stand)layout.blocks.push([m.x,m.z,.77,.77,1.15]);
    if(pads){
      // Native cabinets can start above the ground. Block their physical base in
      // pedestrian routing, too, especially the far fills and stacked towers.
      for(const m of mounts)if(!m.stand&&m.select&&m.level===1)layout.blocks.push([m.x,m.z,.93,.93,1.22]);
      if(!pads.bar){extras.cooler=false;extras.draft=false;}
      if(!pads.gate){extras.check=false;extras.fast=false;}
      if(!pads.stage)for(const k of ['lights','laser','screen','vj','fogMachine','canopy'])extras[k]=false;
      globalThis.PVT_RAVE_BUILD?.finish(layout);
    }
    const field=fieldFor(mounts,layout),coverage=field.coverage;
    const kit={...extras,serviceUnits,...(pads?{pads}:{}),laserPoints:W.laserPoints.filter(p=>W.owned(p,paid)).map(p=>p.id),stage:rig.stage!=='deck',rig,owned:W.catalog(paid),
      promo:paid('night-promo',N.charter(campaign).fee),lot,room:layout.capacity-16,
      capacity:layout.capacity,power:generator(paid),coverage,field,
      sound:field.mid>.01?1:0,
      subs:subs.length>0,doubleSubs:subs.some(b=>b.output>=34)};
    return {layout,kit};
  }
  const energyCircuits=Object.freeze({
    refrigeration:Object.freeze({label:'Refrigeração',detail:'Geladeira e linha de serviço; o balcão básico fica aberto.',art:'refrigeration',keys:['cooler','draft']}),
    lighting:Object.freeze({label:'Luz de palco',detail:'Refletores e painéis de iluminação, sem cortar os lasers.',art:'lighting',keys:['lights']}),
    laser:Object.freeze({label:'Lasers',detail:'Emissores do palco em circuito separado.',art:'laser',keys:['laser']}),
    video:Object.freeze({label:'LED e VJ',detail:'Painel frontal e programação de vídeo.',art:'screen',keys:['screen','vj']}),
    fog:Object.freeze({label:'Fumaça',detail:'Par de máquinas. Requer Luz de palco e LED e VJ.',art:'lighting',keys:['fogMachine']}),
    scenery:Object.freeze({label:'Cenografia',detail:'Alimentação da arte instalada; preserva a peça física.',art:'scenery',keys:['lit']})
  });
  function energyOff(value,legacy=false){
    if(value===undefined)return legacy?Object.fromEntries(Object.keys(energyCircuits).map(k=>[k,true])):{};
    if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).some(k=>!Object.hasOwn(energyCircuits,k)||value[k]!==true))
      throw Error('Circuitos auxiliares inválidos; o save foi preservado.');
    return {...value};
  }
  function online(kit,run,op){
    const off=run.energyOff||energyOff(undefined,run.auxiliaryOff),allow=k=>!off[k];
    const screen=allow('video')&&kit.screen;
    const cooled=allow('refrigeration'),serviceUnits=kit.serviceUnits;
    const operating=cooled||!serviceUnits?serviceUnits:Object.fromEntries(Object.entries(serviceUnits).map(([id,v])=>[id,SV.group(id)==='bar'?{cooler:false,draft:false}:v]));
    return {...kit,serviceUnits:operating,lit:allow('scenery'),cooler:cooled&&kit.cooler,draft:cooled&&kit.draft,
      lights:allow('lighting')&&kit.lights,laser:allow('laser')&&kit.laser,screen,vj:screen&&kit.vj,fogMachine:!!(allow('fog')&&allow('lighting')&&screen&&kit.vj&&kit.lights&&kit.fogMachine),help:!!(run.crewUntil>op.elapsedMs)};
  }
  function loads(kit,model,rig,extraRoad=false){
    const parts=[rig.stage,kit.lit&&rig.art].filter(id=>W.parts[id]?.watts).map(id=>'rig-'+id);
    const points=kit.laser?W.laserPoints.filter(p=>p.tier<=W.stages[rig.stage].tier&&kit.laserPoints?.includes(p.id)).map(p=>p.kind):[];
    const pads=kit.pads;
    const service=pads?Object.keys(pads).filter(id=>watts[id]&&id!=='stage'):['bar'];
    const liveStage=!pads||pads.stage;
    const otherBars=Object.entries(kit.serviceUnits||{}).flatMap(([id,u])=>id!=='bar'&&SV.group(id)==='bar'
      ?refrigerationKeys.filter(k=>u[k]).map(k=>powerKey(k,id)):[]);
    return [...service,...(liveStage?['stage',...parts,...points,...C.keys(model.own,model.state)]:[]),...Object.keys(N.investments).filter(id=>kit[id]&&watts[id]),...otherBars,
      ...(extraRoad?['road']:[])];
  }
  const load=(...args)=>O.loadWatts(loads(...args),watts);
  // These are actual purchase options. Their existing date/reputation/ownership
  // gates are checked by the caller before pre-qualifying the cash shortfall.
  const projectCaps=Object.freeze({2:1300,3:3500,4:7500});
  function projectCredit({tier,cash,reserve=60,earned=0,options=[]}){
    const cap=projectCaps[tier];
    if(!cap||!Number.isSafeInteger(cash)||cash<0||earned<1)return null;
    const keep=Math.max(60,Math.ceil(reserve));
    const quotes=[];
    for(const project of options){
      const {price}=project;
      if(!Number.isSafeInteger(price)||price<=cash||cash<Math.ceil(price*.74))continue;
      const shortfall=price-cash, raw=shortfall+keep;
      const amount=10*Math.ceil(raw/10);
      if(amount<140||amount>cap||amount>Math.ceil(price*.29))continue;
      quotes.push({...project,amount,shortfall,buffer:cash+amount-price});
    }
    return quotes.sort((a,b)=>(b.priority||0)-(a.priority||0)||a.shortfall/a.price-b.shortfall/b.price||a.id.localeCompare(b.id))[0]||null;
  }
  return Object.freeze({energyCircuits,energyOff,watts,powerKey,generators,generator,options,build,reach,channel,fieldFor,online,loads,load,projectCredit});
});

/* ASTRA_QA_FOG_MACHINE_business */
