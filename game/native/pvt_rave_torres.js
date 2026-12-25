/* Stage-local planning. All inspection is pure. The controller re-quotes
 * against the live book after preload and assigns real IDs only at checkout. */
(function(root,factory){
  if(typeof module==='object'&&module.exports){
    const c=require('./catalogo.js');
    module.exports=factory(c,require('./pvt_rave_oficina.js')(c),require('./pvt_rave_business.js'),require('./pvt_rave_acustica.js'));
  }else root.PVT_RAVE_TORRES=factory(root.PVT_RAVE_CATALOG,root.PVT_RAVE_WORKBENCH,root.PVT_RAVE_BUSINESS,root.PVT_RAVE_ACUSTICA);
})(globalThis,(C,M,B,A)=>{
 'use strict';
 const designs=Object.freeze([
   ['duas','Duas vias',['pulso18','prisma']],
   ['prisma','Três vias',['pulso18','prisma-medio','prisma-agudo']],
   ['rubi','Grave aberto',['horizonte','rubi-medio','rubi-agudo']],
   ['duplo','Graves em par',['vertice','vertice','ion','foton']],
   ['frente','Longo alcance',['pulso2','pulso2','colmeia','anel']],
   ['parede','Parede de som',['malha-duplo','malha-duplo','colmeia','colmeia','anel']],
   ['vale','Seis andares',['asa','asa','carapaca','carapaca','anel','anel']]
 ].map(([id,name,parts])=>Object.freeze({id,name,parts:Object.freeze(parts)})));
 const clone=x=>JSON.parse(JSON.stringify(x));
 const fail=txt=>{throw Error(txt);};
 const rootOf=C.rootOf;
 const at=(m,bay)=>M.mounted(m,bay);
 const side=b=>C.bv.get(b)?.k;
 const occupant=(m,id)=>m.own.find(x=>x.id===id);
 const level=b=>C.bv.get(b)?.level||1;
 const station=(bay)=>C.bv.get(rootOf(bay));
 const member=(m,bay)=>C.chain(bay).map(b=>at(m,b)).filter(Boolean);
 // The group action represents two complete towers, not a linked subset.
 function opposed(model,bay){
   const root=rootOf(bay),peer=M.mirrors[root];
   if(!peer)return null;
   const a=member(model,root),b=member(model,peer);
   if(!a.length||a.length!==b.length||a.some((u,i)=>model.state.links[u.id]!==b[i].id||model.state.links[b[i].id]!==u.id))return null;
   return [...a,...b];
 }
 function describe(model,bay,env){
   const root=rootOf(bay),slots=C.chain(root),units=member(model,root);
   const next=slots[units.length],limit=C.stages[env.space.tier];
   const available=next&&M.active(C.bv.get(next),{...env,model});
   const tip=units.at(-1);
   const top=tip?M.shot(tip,model.state.placed[tip.id],{...env,model}):null;
   return {root,slots,units,next:available?next:null,limit,
     height:top?top.topY-env.floor(top.p.x,top.p.z):0,
     watts:units.reduce((n,u)=>n+u.watts,0),powered:units.filter(o=>model.state.placed[o.id].on).length};
 }
 function requests(m,req,env){
   const {bay,pair=false,sku,id,design,from}=req,slot=C.bv.get(bay),base=station(bay);
   if(!slot||!base||!M.active(slot,{...env,model:m}))fail('Este ponto não está disponível no palco atual.');
   const rows=[],vacate=[],blueprint=design&&designs.find(t=>t.id===design);
   if(design&&!blueprint)fail('Montagem desconhecida.');
   if((id||from)&&pair)fail('Transfira uma via por vez.');
   for(const cell of pair?[bay,M.mirrors[bay]]:[bay]){
     const b=C.bv.get(cell),root=rootOf(cell),chain=C.chain(cell),live=member(m,cell);
     if(!b||!M.active(b,{...env,model:m}))fail('Monte a base no outro lado para espelhar.');
     if(design){
       if(!C.above.has(root))fail('Use um ponto de torre.');
       if(blueprint.parts.length>C.stages[env.space.tier].levels)fail('O palco comporta até '+C.stages[env.space.tier].levels+' caixas por torre.');
       for(let i=0;i<blueprint.parts.length;i++)rows.push({point:chain[i],sku:blueprint.parts[i],pool:live});
       vacate.push(...live);
     }else if(from){
       const a=at(m,from),b=at(m,cell);
       if(!a||!b||rootOf(from)!==root||Math.abs(level(from)-level(cell))!==1)fail('Escolha duas vias consecutivas.');
       rows.push({point:cell,sku:a.sku,unit:a},{point:from,sku:b.sku,unit:b});
     }else{
       let unit=null;
       if(id){
         unit=occupant(m,id);
         const src=m.state.placed[id]?.bay;
         if(!unit||!src||side(src)!==side(cell)||rootOf(src)===root)fail('Selecione uma caixa instalada do mesmo lado.');
         if(C.above.has(src)&&at(m,C.above.get(src).id))fail('A caixa sustenta outra via.');
       }
       const code=unit?.sku||sku;
       if(!C.bySku.has(code))fail('Escolha um modelo.');
       rows.push({point:cell,sku:code,unit});
     }
   }
   return {rows,vacate,blueprint};
 }
 // A transfer never borrows gear elsewhere without explicit selection.
 // An entire design reuses the same tower, then loose inventory, in that order.
 function prepare(model,req,env){
   const {rows,vacate,blueprint}=requests(model,req,env);
   const chosen=new Set(),placed=model.state.placed,virtual={own:model.own.slice(),state:model.state};
   const take=item=>item&&!chosen.has(item.id);
   const list=rows.map(({point,sku,pool,unit},i)=>{
     const current=at(model,point),spec=C.bySku.get(sku);
     const match=o=>take(o)&&o.sku===sku;
     const use=unit||(match(current)?current:null)||pool?.find(match)||model.own.find(o=>match(o)&&!placed[o.id]);
     if(use)chosen.add(use.id);
     if(current)vacate.push(current);
     const item=use||{...spec,id:'draft:'+i,paid:0};
     if(!use)virtual.own.push(item);
     return {point,current,use,item};
   });
   const saved=[...new Set(vacate)].filter(u=>!chosen.has(u.id));
   for(const u of saved)virtual.state=M.drop(virtual,u.id,true);
   const missing=list.filter(r=>!r.use),cost=missing.reduce((n,r)=>n+r.item.price,0);
   const cap=C.size(env.lotTier??env.space.tier);
   const plan={req,list,saved,missing,need:missing.length,cost,cap,blueprint,
     item:list[0].item,newMount:list.some(r=>!r.use||!placed[r.use.id]),
     rep:Math.max(0,...missing.map(r=>r.item.rep)),night:Math.max(0,...missing.map(r=>r.item.night)),
     replaced:saved.length,off:[...new Set(list.filter(r=>model.state.off[r.item.circuit]).map(r=>r.item.circuit))]};
   if(virtual.own.length>cap)plan.overCapacity=true;
   return {plan,virtual};
 }
 function solve(model,req,env,layout,project=true){
   const {plan,virtual}=prepare(model,req,env);
   const {list}=plan;
   const slots=list.map(({point,item,current})=>{
     const old=model.state.placed[current?.id];
     const rec=old&&!req.design?{...old}:M.base(point);
     // Gain and switch state belong to a serialised cabinet, never its bay.
     delete rec.gain;
     return [item.id,rec];
   });
   try{
     // Compute pair offsets against both new supports. The opposite side may
     // previously have been a tripod, or there may have been no tower at all.
     const provisional=clone(virtual.state);
     for(const [uid,r] of slots)provisional.placed[uid]=r;
     const tentative={...env,model:{...virtual,state:provisional}};
     if(req.pair)for(let i=0;i<slots.length/2;i++){
       const j=i+slots.length/2,[l,r]=M.pairRecords(slots[i][1],slots[j][1].bay,tentative);
       slots[i][1]=l;slots[j][1]=r;
     }
     virtual.state=M.mount(virtual,slots,env);
     if(req.pair)for(let i=0;i<slots.length/2;i++){
       const a=slots[i][0],b=slots[i+slots.length/2][0];
       virtual.state.links[a]=b;virtual.state.links[b]=a;
     }
   }catch(e){return {...plan,error:e.message};}
   const delta=C.power(virtual.own,virtual.state)-C.power(model.own,model.state);
   const ids=new Set(slots.map(([id])=>id));
   const later=list.filter(({item:u})=>!virtual.state.placed[u.id].on||virtual.state.off[u.circuit]).reduce((n,r)=>n+r.item.watts,0);
   const result={...plan,model:virtual,delta,later,ids};
   if(project){
     const e={...env,model:virtual};
     const mounts=virtual.own.filter(u=>virtual.state.placed[u.id]).map(u=>{
       const rec=virtual.state.placed[u.id];
       return B.channel(u,rec,e,ids.has(u.id)||rec.on&&!virtual.state.off[u.circuit]);
     });
     result.field=B.fieldFor(mounts,layout);
     result.full=A.pressure(result.field,layout.capacity);
     result.tower=describe(virtual,req.bay,e);
   }
   return result;
 }
 function settle(plan,allocate){
   if(!plan.model||plan.error||plan.overCapacity||plan.reason)fail(plan.reason||plan.error||'Plano indisponível.');
   const state=clone(plan.model.state),ids=new Map();
   for(const {item} of plan.missing){
     const id=allocate(C.bySku.get(item.sku));
     if(!id||state.placed[id]||[...ids.values()].includes(id))fail('A compra não pôde ser registrada.');
     ids.set(item.id,id);
   }
   const real=id=>ids.get(id)||id;
   state.placed=Object.fromEntries(Object.entries(state.placed).map(([id,r])=>[real(id),r]));
   state.links=Object.fromEntries(Object.entries(state.links).map(([a,b])=>[real(a),real(b)]));
   return {state,id:real(plan.item.id)};
 }
 function store(model,bay){
   const units=member(model,bay).reverse();
   if(!units.length)fail('O ponto está livre.');
   const m={...model};
   for(const u of units)m.state=M.drop(m,u.id);
   return m.state;
 }
 function transfer(model,proposals,env,linked){
   const added=[];
   for(const [id,r] of proposals){
     const src=model.state.placed[id]?.bay;
     if(!src||r.bay===src||C.rootOf(src)!==src)continue;
     const group=member(model,src),target=C.chain(r.bay);
     if(group.length<2)continue;
     if(target[0]!==r.bay||target.length<group.length)fail('Mova a torre inteira para uma base livre.');
     for(let i=1;i<group.length;i++){
       const u=group[i],rec=model.state.placed[u.id];
       added.push([u.id,{...rec,bay:target[i]}]);
     }
   }
   const all=[...proposals,...added];
   const state=M.mount(model,all,env);
   const moved=new Set(all.map(([id])=>id));
   for(const [id,r] of all){
     const other=linked&&proposals.some(([i])=>i===id)?linked.find(i=>i!==id):model.state.links[id];
     if(!other||!moved.has(other)||M.mirrors[r.bay]!==state.placed[other]?.bay)continue;
     state.links[id]=other;state.links[other]=id;
   }
   return state;
 }
 return Object.freeze({designs,describe,solve,settle,member,opposed,store,transfer});
});
