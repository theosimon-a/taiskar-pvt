/* Correio da etapa. A única F é a da Campanha já instalada. */
(function(root){
"use strict";
let bound=null,api=null;
function source(map){
  const F=root.PVT_RAVE_FRONTIER;
  if(!F||!Object.isFrozen(F)||F.MAP!==map||!root.PVT_RAVE_STANDARD_WORLDS?.byId(map)||!Array.isArray(F.F)||
    ["context","read","augment","collect","units"].some(k=>typeof F[k]!=="function"))return null;
  if(bound)return bound===F?api:null;
  const out={exports:{}};
  (function(module,require){
'use strict';
// Fronteira → Oficina. Contrato em memória. Não é uma nova chave de gravação.
// Só aceitar o envelope da campanha R30 local já conferido pelo leitor do host.
const F=require('./fronteira.cjs');
const CONTRACT='PVT_FRONTIER_GRANTS/1';
const check=(v,message='Acervo da campanha inconsistente')=>{if(!v)throw Error(message);};
const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const freezeList=list=>Object.freeze(list.map(x=>Object.freeze({...x})));
const deny=reason=>({ok:false,reason});
const validEvent=id=>F.F.some(e=>e.id===id);
const series=/^unit:[a-z0-9-]+:fronteira1/;
function checked(profile,api){
  check(profile?.format==='PVT_RAVE_PROFILE/1'&&api.mapId===F.MAP&&api.legacy===false&&
    api.verified(profile)===true,'Origem indisponível');
  const {campaign:c,run:r}=profile,{Campaign,Ledger,Work,Build,Catalog}=api;
  Campaign.checkpoint(profile);
  const book=Ledger.create(profile.ledger),paid=book.paid,lot=Work.plot(paid),rig=Work.read(r.rig,paid);
  const b=Build.read(r.build,paid,rig,lot),op=r.operations;
  const festival=paid('festival-permit',19000,'licenca-terraco');
  check((op?.festival===true)===festival&&op.elapsedMs===r.elapsedMs&&op.nightMs===(festival?F.CYCLE:F.NIGHT));
  if(r.day!==undefined)check(!op.started&&r.day&&Number.isSafeInteger(r.day.ms)&&r.day.ms<F.DAY);
  const facts=F.context({campaignId:c.id,mapId:F.MAP,night:c.night,rep:c.reputation??35,elapsedMs:r.elapsedMs,
    tier:lot.tier,stage:rig.stage,installed:!!b.pads.stage,ready:Build.ready(b),started:op.started,
    dayMs:r.day?.ms??null,verified:true,legacy:false,festival,paid});
  const state=F.read(c.frontier,facts);
  // purchasesOnly = só duas Prisma e compras válidas, sem estado de montagem nem concessões.
  const receipts=book.receipts(),cap=Catalog.size(lot.tier);
  const purchases=receipts.filter(r=>r.type==='charge'&&Catalog.byKind.has(r.kind)&&paid(r.kind,-r.amount,r.id));
  const base=api.purchasesOnly(book.receipts());
  check(Array.isArray(base)&&base.length===2+purchases.length,'A lista de compras não corresponde ao livro');
  check(base.length<=cap&&new Set(base.map(u=>u.id)).size===base.length);
  for(const [i,u] of base.entries()){
    const def=Catalog.bySku.get(u.sku);
    check(def&&!series.test(u.id)&&u.source!=='forest'&&Object.keys(def).every(k=>u[k]===def[k]));
    if(i<2)check(u.id==='unit:prisma:original'+(i?'d':'e')&&u.sku==='prisma'&&u.paid===0&&u.starter===true);
    else check(!u.starter&&u.paid===def.price&&purchases[i-2].id===u.id&&purchases[i-2].kind===def.kind&&paid(def.kind,def.price,u.id));
  }
  const joined=F.augment(state,facts,base,Catalog.bySku);
  check(joined.length<=cap&&new Set(joined.map(u=>u.id)).size===joined.length);
  const granted=F.units(state);
  check(joined.length===base.length+granted.length);
  for(const [i,u] of granted.entries()){
    check(series.test(u.id)&&u.source==='forest'&&u.paid===0&&u.resalable===false&&
      u.id===joined[i+base.length].id&&u.sku===joined[i+base.length].sku);
  }
  const stamp=Object.freeze({contract:CONTRACT,mapId:F.MAP,campaignId:c.id,revision:c.revision,
    capacity:cap,baseCount:base.length,grants:freezeList(granted)});
  return {stamp,state,facts,own:freezeList(joined)};
}
// Usar a mesma função durante abertura, planejamento e salvamento, antes de validar placed e links.
// O resultado congelado só serve para a revisão corrente. A Oficina pode copiar as linhas para um rascunho.
function forOffice(profile,api){
  const {stamp,own}=checked(profile,api);
  return Object.freeze({stamp,own});
}
// O pedido aponta para uma escolha feita no encontro. O cliente nunca escolhe SKU, quantidade, valor ou série.
function request(stamp,event){
  check(stamp?.contract===CONTRACT&&validEvent(event));
  return Object.freeze({contract:CONTRACT,campaignId:stamp.campaignId,revision:stamp.revision,event});
}
// Invocar sob a mesma trava do envelope da partida depois de esvaziar qualquer ação de compra/montagem.
// A validação de encaixe é da Oficina. Uma mudança de estado só se publica após a releitura do commit.
function withdraw(host,req){
  if(!req||req.contract!==CONTRACT||!validEvent(req.event)||!Number.isSafeInteger(req.revision)||req.revision<0||
    !equal(Object.keys(req).sort(),['campaignId','contract','event','revision']))return deny('request');
  let raw,next;
  try{
    if(host.owns()!==true)return deny('locked');
    raw=host.read();const p=JSON.parse(raw);
    const {stamp,state,facts,own}=checked(p,host.api),g=state.forest[req.event].grant;
    if(stamp.campaignId!==req.campaignId||req.revision>stamp.revision)return deny('stale');
    if(!g)return deny('unearned');
    if(g.delivery==='inventory')return {ok:true,status:'already',stamp};
    if(stamp.revision!==req.revision||stamp.revision===Number.MAX_SAFE_INTEGER)return deny('stale');
    const candidate=F.collect(state,facts,req.event,{baseCount:stamp.baseCount,
      supports:(sku,qty)=>host.supports?.(sku,qty,own,p.run.catalog)===true});
    if(candidate===state)return {ok:true,status:'mail',stamp};
    // Não permitir que o mecanismo de compatibilidade altere o envelope em elaboração.
    if(!equal(p,JSON.parse(raw)))return deny('invalid');
    p.campaign={...p.campaign,frontier:candidate,revision:p.campaign.revision+1};
    next=JSON.stringify(p);
    const reopened=forOffice(JSON.parse(next),host.api);
    if(host.validateMount?.(JSON.parse(next),reopened)!==true)return deny('mount');
    if(host.owns()!==true||host.read()!==raw)return deny('stale');
    try{host.swap(raw,next);}catch{/* O recibo de sucesso pode ser perdido. A chave ativa decide. */}
    const result=host.read();
    if(result===raw)return deny('storage');
    if(result!==next)return deny('review');
    return {ok:true,status:'inventory',stamp:forOffice(JSON.parse(result),host.api).stamp};
  }catch{return deny(next?'review':'invalid');}
}
module.exports=Object.freeze({CONTRACT,forOffice,request,withdraw});
  })(out,name=>{if(name!=="./fronteira.cjs")throw Error("Dependência do acervo inválida.");return F;});
  if(out.exports?.CONTRACT!=="PVT_FRONTIER_GRANTS/1")return null;
  bound=F;api=out.exports;return api;
}
if(root.PVT_RAVE_OFFICE_GRANTS!==undefined)throw Error("Leitor do acervo duplicado.");
root.PVT_RAVE_OFFICE_GRANTS=Object.freeze({source});
})(globalThis);
/* Candidata do correio da Oficina. Não cria perfil, prêmio, trava nem escritor. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_OFFICE_MAIL=api;
})(globalThis,()=>{
  'use strict';
  const no=reason=>({ok:false,reason});
  const json=JSON.stringify;
  const labels=Object.freeze({
    office:'Retire o presente no computador da Produção.',
    pause:'Pause a música nos dois palcos antes de retirar.',
    busy:'Conclua a operação aberta antes de retirar.',
    unsaved:'Aguarde o save automático ou use Salvar no menu de pausa; depois volte ao correio.',
    stale:'A partida mudou. Confira a Caixa de Correio e tente novamente.',
    locked:'Esta sessão não tem autorização para gravar.',
    storage:'Não foi possível salvar. O presente permaneceu no correio.',
    mount:'A Oficina não confirmou o acervo. Nada foi entregue.',
    compatibility:'Esta peça ainda não tem encaixe compatível na Oficina.',
    review:'Resultado do correio incerto. Reabra a partida antes de gravar novamente.',
    request:'Pedido inválido. Atualize a Caixa de Correio.',
    unearned:'Este presente ainda não está no correio.',
    invalid:'Não foi possível confirmar o presente nesta partida.'
  });
  const withText=r=>({...r,message:r.ok?
    (r.status==='inventory'?'Presente entregue ao acervo. As peças continuam guardadas e desligadas.':
     r.status==='already'?'Este presente já está no acervo.':'O presente ficou no correio.'):
    labels[r.reason]||labels.invalid});
  function grantOnly(before,next,request){
    const c=before?.campaign,f=c?.frontier,event=request?.event,row=f?.forest?.[event];
    if(!Number.isSafeInteger(c?.revision)||c.revision>=Number.MAX_SAFE_INTEGER||row?.grant?.delivery!=='mail')return false;
    const letter={...row,grant:{...row.grant,delivery:'inventory'}};
    const frontier={...f,forest:{...f.forest,[event]:letter}};
    const expected={...before,campaign:{...c,frontier,revision:c.revision+1}};
    // Includes ledger/critical credit, career progress, previous FPV receipts and film, play, run and inventory.
    return json(expected)===json(next);
  }
  function create({G,session,describe}){
    if(typeof G?.forOffice!=='function'||typeof G?.withdraw!=='function'||typeof G?.request!=='function'||
       typeof session!=='function'||typeof describe!=='function')throw Error('Contrato de correio incompleto.');
    let memo=null,busy=false;
    function rows(ctx,raw){
      if(memo?.lease===ctx.lease&&memo.raw===raw)return memo.value;
      const p=raw&&JSON.parse(raw);
      if(p?.format!=='PVT_RAVE_PROFILE/1'||p.campaign?.frontier===undefined)return null;
      const projection=G.forOffice(p,ctx.api(false)),cap=projection.stamp.capacity,free=cap-projection.own.length;
      const data=Object.entries(p.campaign.frontier.forest).flatMap(([event,x])=>{
        if(!x.grant)return [];
        const item=x.offers[x.grant.choice],label=describe(item.sku),delivered=x.grant.delivery==='inventory';
        const request=delivered?'':json(G.request(projection.stamp,event));
        return [{label,qty:item.qty,delivered,request,need:delivered?0:Math.max(0,item.qty-free)}];
      });
      const value=data.length?{rows:data,used:cap-free,capacity:cap}:null;
      memo={lease:ctx.lease,raw,value};
      return value;
    }
    function view(){
      try{
        const ctx=session();
        if(!ctx?.owns())return null;
        const value=rows(ctx,ctx.lease.activeRaw());
        if(!value)return null;
        const why=busy?'busy':ctx.blocked();
        return {...value,ready:!why,message:why?labels[why]||labels.busy:''};
      }catch{return null;}
    }
    async function claim(encoded){
      if(busy)return withText(no('busy'));
      if(typeof encoded!=='string'||encoded.length>256)return withText(no('request'));
      let request;
      try{request=JSON.parse(encoded);}catch{return withText(no('request'));}
      let ctx;
      try{ctx=session();}catch{return withText(no('locked'));}
      if(!ctx?.owns())return withText(no('locked'));
      let attempted=false;
      busy=true;
      try{
        const r=await ctx.lease.exclusive(()=>{ // The writer already holds the slot's Web Lock.
          const was=ctx.lease.activeRaw(),blocked=ctx.blocked();
          if(blocked)return no(blocked);
          if(was!==ctx.snapshotBytes())return no('unsaved');
          const p=JSON.parse(was);
          if(p?.format!=='PVT_RAVE_PROFILE/1'||p.campaign?.frontier===undefined)return no('unearned');
          let nextBytes=null,incompatible=false;
          const result=G.withdraw({
            api:ctx.api(true),
            owns:()=>ctx.owns()&&!ctx.blocked(),
            read:()=>ctx.lease.activeRaw(),
            supports(sku,n){
              const allowed=ctx.supports(sku,n);
              if(!allowed)incompatible=true;
              return allowed===true;
            },
            validateMount(q,issued){
              if(!grantOnly(p,q,request))return false;
              return ctx.validate(q,issued)===true;
            },
            swap(from,to){
              if(!ctx.owns()||ctx.blocked()||from!==was||ctx.lease.activeRaw()!==from)return false;
              if(!grantOnly(p,JSON.parse(to),request))return false;
              attempted=true;nextBytes=to;
              // G supplied the one revision increment. Do not call storeEnvelope here.
              ctx.lease.write(JSON.parse(to),'auto');
              return true;
            }
          },request);
          if(result.ok&&result.status==='inventory'){
            if(!nextBytes||!ctx.owns()||ctx.lease.activeRaw()!==nextBytes){
              ctx.quarantine();return no('review');
            }
            ctx.publish(JSON.parse(nextBytes));
          }else if(result.reason==='review')ctx.quarantine();
          if(result.ok&&result.status==='mail'&&incompatible)return no('compatibility');
          return result;
        });
        return withText(r);
      }catch{
        if(attempted){ctx.quarantine();return withText(no('review'));}
        return withText(no('locked'));
      }finally{memo=null;busy=false;}
    }
    return Object.freeze({view,claim});
  }
  return Object.freeze({create});
});
