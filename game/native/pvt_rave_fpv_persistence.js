(function(root){
'use strict';
const Guard=(function(module,require){
'use strict';
// QA only. Host supplies the existing writer lease, new-slot identity and FPV verifier.
const requireOK=(ok,msg)=>{if(!ok)throw Error(msg);};
const parse=raw=>{try{return JSON.parse(raw);}catch{return null;}};
function guard({Storage,storage,key,campaign,verify,originCertified=false,fresh=false}){
  requireOK(Storage?.side==='-previous'&&typeof Storage.inspect==='function'&&
    typeof Storage.bind==='function','Armazenamento íntegro indisponível. Nenhuma gravação.');
  const match=/^pvt-rave-profile-r14-v1-rave-([a-f0-9]{16})$/.exec(key);
  requireOK(match&&typeof campaign==='string'&&campaign&&typeof verify==='function',
    'A proteção FPV exige uma partida nova e identificada.');
  const side=key+Storage.side,opening=key+'-opening',slot='rave:'+match[1];
  const pins=()=>({main:storage.getItem(key),copy:storage.getItem(side),opening:storage.getItem(opening)});
  const eq=(a,b)=>a.main===b.main&&a.copy===b.copy;
  const view=p=>({getItem:k=>k===key?p.main:k===side?p.copy:k===opening?p.opening:null});
  const checked=p=>{
    requireOK(p?.campaign?.id===campaign&&p.run?.film===undefined,'Campanha ou raiz FPV incompatível.');
    const rights=verify(p,{campaign,slot});
    requireOK(Array.isArray(rights?.owned),'O leitor FPV não pôde confirmar a posse.');
    return rights;
  };
  const review=()=>({status:'review',unavailable:true,recoverable:false,at:0,backup:false,degraded:true});
  function inspect(p=pins()){
    const s=Storage.inspect(view(p),key);
    if(s.status==='ok'){
      try{
        const rights=checked(s.profile);
        return {status:'ok',unavailable:false,recoverable:false,at:s.savedAt,kind:s.saveKind,
          backup:!!s.savedAt,degraded:!s.savedAt,rights};
      }catch{return review();}
    }
    if(fresh&&p.main===null&&p.copy===null&&p.opening===null)
      return {status:'new',unavailable:false,recoverable:false,at:0,backup:false,degraded:false};
    const checkpoint=parse(p.opening);
    if(originCertified&&s.recoverable&&!checkpoint?.barrier&&
       checkpoint?.format!=='PVT_FRONTIER_RESCUE_BLOCK/1'&&!checkpoint?.profile?.campaign?.frontier){
      try{
        checked(s.profile);
        return {status:'offer',unavailable:false,recoverable:true,at:s.savedAt,
          backup:false,degraded:true,revision:s.profile.campaign.revision};
      }catch{return review();}
    }
    return review();
  }
  // The menu may keep this token in memory; do not put the actual save bytes in navigation.
  function offer(){
    const p=pins(),status=inspect(p);
    if(!status.recoverable)return status;
    return {...status,confirm:Object.freeze(p)};
  }
  function bind({lease,confirm}){
    requireOK(lease?.key===key&&typeof lease.owns==='function','Trava do slot incorreta.');
    const owns=()=>requireOK(lease.owns()===true,'A trava do slot não está mais ativa.');
    let observed,information,restoring;
    const same=p=>{owns();const now=pins();requireOK(eq(p,now)&&(!restoring||p.opening===now.opening),
      'A partida ou sua cópia mudou; confira novamente.');};
    function read(){
      observed=undefined;
      restoring=false;owns();const p=pins(),status=inspect(p);same(p);
      if(status.recoverable)requireOK(confirm&&eq(confirm,p)&&confirm.opening===p.opening,
        'Confirme novamente a cópia da partida.');
      else requireOK(!confirm&&!status.unavailable,'Gravação precisa de revisão. Nenhuma alteração.');
      restoring=status.recoverable;
      if(restoring) same(p);
      information=status;observed=p;
      return restoring?JSON.stringify(Storage.inspect(view(p),key).profile):p.main;
    }
    function write(profile,kind='auto'){
      requireOK(observed,'Leia a partida sob a trava antes de gravar.');
      same(observed);
      const start=observed,p={...start},before=inspect(start),backup=restoring;
      const raw=JSON.stringify(profile),next=inspect({main:raw,copy:null,opening:start.opening});
      requireOK(next.status==='ok','Perfil ou par de recibo FPV inválido. Nenhuma gravação.');
      if(backup)requireOK(raw===JSON.stringify(Storage.inspect(view(start),key).profile),
        'Primeiro restaure exatamente a cópia confirmada.');
      const fence=JSON.stringify({v:1,key,barrier:true});
      // The same fence also covers the short-lived paid board and consumed exposure.
      const protect=!backup&&raw!==start.main&&!!(before.rights?.owned.length||next.rights.owned.length||
        before.rights?.mediaFence===true||next.rights.mediaFence===true);
      let fenced=false,committed=false;
      function put(k,v){
        same(p);
        requireOK(k===key||k===side,'Gravação fora do slot.');
        storage.setItem(k,v);
        if(k===key){p.main=v;committed=true;}else p.copy=v;
      }
      const journal=Storage.bind({getItem:k=>storage.getItem(k),setItem:put},key,backup);
      journal.read();same(p);
      try{
        if(protect&&p.copy!==fence){put(side,fence);fenced=true;}
        journal.write(profile,kind);
      }catch(error){
        observed=undefined;
        // Restore only our fence, without overwriting a newer copy or acting after losing the lease.
        if(!committed&&fenced&&p.main===start.main&&p.copy===fence){
          try{
            same(p);
            if(start.copy===null)storage.removeItem(side);else storage.setItem(side,start.copy);
          }catch{/* Main stayed unpaid; a surviving fence forces review if it later corrupts. */}
        }
        if(!committed)throw error;
      }
      try{same(p);}catch{
        observed=undefined;
        return information={...review(),committed};
      }
      observed=p;restoring=false;
      information={...inspect(p),committed};
      return information;
    }
    return Object.freeze({read,write,info:()=>information});
  }
  return Object.freeze({offer,bind});
}
const notice=info=>info?.status==='review'?'Gravação precisa de revisão. Não substitua pela cópia antiga.':
  info?.status==='offer'?'Cópia disponível: revisão '+info.revision+'. Confira antes de recuperar.':
  info?.degraded?'Partida salva. Cópia de recuperação não está atualizada.':'';
module.exports=Object.freeze({guard,notice});

return module.exports;
})({exports:{}});
const Rights=(function(module,require){
'use strict';
// Contrato lateral de persistência, sem preço, câmera, marketing ou novo formato de slot.
// A classificação é função do ledger. A autorização e a seleção pertencem ao Film Maker.
const PAIRS=Object.freeze([
  ['office-film','film-maker-v1'],
  ['office-film-coral','film-maker-coral-v1'],
  ['office-film-lua','film-maker-lua-v1']
].map(Object.freeze));
function check(ok,reason){if(!ok)throw Error(reason);}
function verify(Record,scope,book,film,projects){
  check(Record.catalog?.length===PAIRS.length&&PAIRS.every(([kind,id])=>Record.find(id)?.kind===kind),'Catálogo FPV incompatível.');
  const owned=new Set();
  for(const row of book.receipts()){
    if(!/^office-film(?:-|$)/.test(row.kind)&&!/^film-maker-(?:.*-)?v\d+$/.test(row.id))continue;
    const d=Record.find(row.id);
    check(d&&d.kind===row.kind&&row.type==='charge'&&Number.isSafeInteger(row.amount)&&row.amount<0&&
      !owned.has(d.id)&&book.paid(d.kind,-row.amount,d.id),'Direito FPV inválido.');
    owned.add(d.id);
  }
  const selected=Record.read(scope,book,film,projects);
  check((selected===null&&!owned.size)||owned.has(selected?.active),'Seleção FPV inválida.');
  return {film:selected,owned:Object.freeze([...owned]),enabled:owned.size>0};
}
// Operação síncrona no rascunho do escritor, depois de validar o slot e os direitos já possuídos.
// O host confirma o envelope inteiro, na mesma revisão, ou descarta o rascunho sem efeitos.
function prepare(input,api,op){
  const {Record,Archive,Ledger,context}=api;
  check(PAIRS.every(([kind])=>Archive.durable(kind)),'Livro sem os três direitos FPV.');
  check(input?.format==='PVT_RAVE_PROFILE/1'&&input.campaign?.id===context.campaign&&
    Number.isSafeInteger(input.campaign.revision)&&input.campaign.revision>=0&&
    Number.isSafeInteger(input.campaign.revision+1),'Revise a campanha.');
  const draft=JSON.parse(JSON.stringify(input)),book=Ledger.create(draft.ledger),source=draft.campaign.film;
  check(draft.run?.film===undefined,'Use apenas campaign.film.');
  const start=verify(Record,context,book,source,draft.campaign.filmProjects);
  check(['buy','equip'].includes(op?.type),'Ação de propriedade não reconhecida.');
  const action=Record.prepare(context,book,source,op,draft.campaign.filmProjects);
  if(action.unchanged)return {status:'unchanged',profile:input,rights:start};
  const packed=Record.serialize(action.film);
  const result=verify(Record,context,book,packed.film,packed.filmProjects);
  check(result.owned.length===start.owned.length+Number(op.type==='buy'),'Quantidade de direitos inválida.');
  draft.ledger=book.exportProfile();
  if(op.type==='equip')check(JSON.stringify(draft.ledger)===JSON.stringify(input.ledger),'Troca alterou o livro.');
  Object.assign(draft.campaign,packed); // A propriedade continua derivada do livro.
  draft.campaign.revision++;
  return {status:op.type==='buy'?'bought':'equipped',profile:draft,rights:result};
}
// Adaptador adicional do host R30. O ensaio de câmera injeta um contexto preparado em prepare().
function prepareInstalled(input,api,op){
  const {Ledger,Work,Build,context,Archive}=api,book=Ledger.create(input.ledger);
  Archive.totals(input);
  const lot=Work.plot(book.paid),rig=Work.read(input.run.rig,book.paid);
  const build=Build.read(input.run.build,book.paid,rig,lot);
  check(lot.tier>=2&&lot.tier===context.tier&&build?.pads?.office&&context.dock,'Instale a Central no Terraço.');
  return prepare(input,api,op);
}
// Pré-voo de Voltar à abertura. Não exige saldo, local, Central ou cotação atuais.
// O retorno normal de TY já desfaz todas as ações posteriores. Não projetar compras sobre a abertura.
function rewind(opening,current,{Tycoon,Campaign,Ledger,Archive,Record,context}){
  const target=Tycoon.savedOpening(opening,current,Campaign,Ledger);
  check(target.campaign.id===context.campaign&&target.run.film===undefined,'Partida incompatível.');
  Archive.totals(target);
  const rights=verify(Record,context,Ledger.create(target.ledger),target.campaign.film,target.campaign.filmProjects);
  return {profile:target,rights};
}
module.exports=Object.freeze({PAIRS,verify,prepare,prepareInstalled,rewind});

return module.exports;
})({exports:{}});
const Adapter=(function(module,require){
'use strict';
// QA only: one adapter around the existing guard; no copies of its protocol.
const {guard} = require('../r30-terra-fpv-integridade/save-guard.cjs');
const insist=(condition,message)=>{if(!condition)throw Error(message);};

// Called only by the host *inside* its existing ACTIVE Web Lock. For this
// minimal candidate, the primary must already be valid; a reservation alone
// is not evidence of a never-used slot. Recovery is deliberately disabled.
function bindExisting({Storage,storage,key,slot,owns,verify}){
  const match=/^rave:([a-f0-9]{16})$/.exec(slot||'');
  insist(match&&key==='pvt-rave-profile-r14-v1-rave-'+match[1],
    'Slot ou chave não correspondem. Nenhuma gravação.');
  insist(typeof owns==='function'&&owns()===true,'Trava do slot indisponível.');
  insist(Storage?.side==='-previous'&&typeof Storage.inspect==='function'&&
    typeof Storage.bind==='function'&&typeof verify==='function'&&
    typeof storage?.getItem==='function'&&typeof storage?.setItem==='function'&&
    typeof storage?.removeItem==='function','Proteção de gravação indisponível.');
  const checked=Storage.inspect(storage,key);
  insist(owns()===true&&checked.status==='ok'&&typeof checked.raw==='string'&&
    typeof checked.profile?.campaign?.id==='string'&&checked.profile.campaign.id.length>0,
    'Principal indisponível ou sem identidade. Preserve o slot para revisão.');
  const campaign=checked.profile.campaign.id;
  const api=guard({Storage,storage,key,campaign,verify,originCertified:false,fresh:false});
  let usable=true,loaded=false,information;
  const lease={key,owns:()=>usable&&owns()===true};
  const journal=api.bind({lease});
  const assertUsable=()=>insist(lease.owns(),'Partida bloqueada. Reabra o jogo e confira o progresso.');
  function read(){
    assertUsable();
    try { const raw=journal.read();information=journal.info();loaded=true;return raw; }
    catch(error){usable=false;throw error;}
  }
  function activeRaw(){
    assertUsable();insist(loaded,'Leia a partida validada antes de consultar a principal.');
    return storage.getItem(key);
  }
  function write(profile,kind){
    assertUsable();
    let result;
    try{result=journal.write(profile,kind);}
    catch(error){usable=false;throw error;}
    information=result;
    if(result.unavailable){
      usable=false;
      const error=Error('Confirmação incerta. Reabra e confira a principal antes de repetir.');
      error.code='FPV_COMMIT_UNCERTAIN';error.committed=result.committed===true;
      throw error;
    }
    return result;
  }
  return Object.freeze({read,activeRaw,write,info:()=>information,usable:()=>usable&&owns()===true});
}


module.exports=Object.freeze({bindExisting});

return module.exports;
})({exports:{}},name=>{if(name!=='../r30-terra-fpv-integridade/save-guard.cjs')throw Error('Dependência FPV inesperada.');return Guard;});
// Browser glue: existing Rights, Record and Guard are composed from their pinned sources.
  const verifiedAdapters=new WeakSet();
  const SLOT=/^rave:[a-f0-9]{16}$/;
  const operations=new Set(['buy','equip','mode','capture','move','remove','complete',
    'project-create','project-open','project-rename','project-delete']);
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const json=JSON.stringify,clone=x=>JSON.parse(json(x));
  const parse=raw=>{try{return JSON.parse(raw)}catch{return null;}};
  const has=(o,k)=>o!=null&&Object.prototype.hasOwnProperty.call(o,k);
  const wallet=()=>root.PVT_RAVE_LEDGER,archive=()=>root.PVT_RAVE_CAMPAIGN_LEDGER;
  const record=()=>root.PVT_RAVE_FILM_RECORD;
  const hasMedia=p=>has(p?.campaign,'midia')||Array.isArray(p?.ledger?.receipts)&&p.ledger.receipts.some(row=>row?.kind==='office-board');
  const spentMedia=p=>p?.campaign?.midia?.state?.spent===true;
  function traced(p){
    if(hasMedia(p)||has(p?.campaign,'film')||has(p?.campaign,'filmProjects')||has(p?.run,'film'))return true;
    if(!Array.isArray(p?.ledger?.receipts))return false;
    return p.ledger.receipts.some(row=>row&&(
      typeof row.kind==='string'&&/^office-film(?:-|$)/.test(row.kind)||
      typeof row.id==='string'&&/^film-maker-(?:.*-)?v\d+$/.test(row.id)));
  }
function modeScope(profile,s){
    const modes=root.PVT_RAVE_PLAY_MODES,c=profile?.campaign,row=root.PVT_RAVE_STANDARD_WORLDS?.byId(s?.map);
    const play=modes?.of(profile);
    check(profile?.format==='PVT_RAVE_PROFILE/1'&&c?.id===s?.campaign&&SLOT.test(s?.slot)&&
      row&&play&&play.mapId===row.mapId&&(!s.mode||play.mode===s.mode)&&profile.run?.build&&!has(profile.run,'film'),
      'Identidade FPV precisa do slot, modo e mapa oficiais. Nenhum save foi substituído.');
    if(has(c,'frontier')){
      const a=c.frontier;
      check(a?.mapId===row.mapId&&a?.campaignId===c.id&&
        (play.mode!=='sandbox'||a.show===null&&a.ending===null&&a.stayed===false),'O histórico não pertence a esta etapa.');
    }
    return {...record().scope(s),mode:play.mode};
  }
  function creditStamp(profile){
    const book=profile.ledger;
    return json([book.debt,!!book.emergencyUsed,!!book.projectDebt,book.critical??null]);
  }
  function progressGuard(prev,next,scope){
    const a=read(prev,scope),b=read(next,scope),paid=paidRows(next);
    if(spentMedia(prev))check(spentMedia(next),'A gravação perderia a exposição já consumida.');
    check(paidRows(prev).every(row=>paid.some(x=>json(x)===json(row))),
      'O próximo envelope removeria um pagamento de drone. Nada foi gravado.');
    if(a.film){
      check(b.film&&b.film.revision>=a.film.revision&&b.film.seen>=a.film.seen&&
        (b.film.revision!==a.film.revision||(b.film.projectId===a.film.projectId&&
          json(b.film.projects.map(p=>[p.id,p.name,p.points,p.id===b.film.projectId?null:p.completed]))===
          json(a.film.projects.map(p=>[p.id,p.name,p.points,p.id===a.film.projectId?null:p.completed])))),
        'O próximo envelope perderia a filmagem ou sua execução.');
    }
    const credit=prev.ledger.critical,to=next.ledger.critical;
    if(credit)check(to&&to.since===credit.since&&to.last>=credit.last&&to.paid>=credit.paid&&(!credit.ended||to.ended),
      'O próximo envelope perderia o estado do crédito crítico.');
    return b;
  }
  function copyConsistent(primary,copy,key,scope){
    if(!traced(copy?.profile))return;
    check(copy.v===1&&copy.key===key&&!copy.barrier&&traced(primary),
      'A cópia contém direitos ausentes na principal. Preserve ambas para revisão.');
    read(copy.profile,scope);read(primary,scope);
    if(spentMedia(copy.profile))check(spentMedia(primary),'A principal não confirma a exposição já consumida.');
    check(copy.profile.campaign.revision<=primary.campaign.revision&&
      paidRows(copy.profile).every(row=>paidRows(primary).some(a=>json(a)===json(row))),
      'A cópia tem uma revisão ou um pagamento incoerente. Nenhuma gravação.');
  }
  function armStage({profile,copy,key,scope,recordRaw}){
    const saved=copy?.profile,previous=saved?.format==='PVT_RAVE_ROUTE/1'?saved.profile:saved;
    if(!traced(profile)&&!traced(previous)&&!certified(profile,scope))return false;
    check(modeScope(profile,scope).mode==='career'&&typeof recordRaw==='string','Etapa de Carreira sem título autorizado.');
    if(traced(previous)){
      check(saved?.format==='PVT_RAVE_ROUTE/1'&&json(saved.record)===recordRaw,'A cópia pertence a outro título de etapa.');
      copyConsistent(profile,{...copy,profile:previous},key,scope);
    }
    read(profile,scope);
    return true;
  }
  function assertStageOuter(raw,previousRecord,target,scope){
    const outer=parse(raw);
    check(outer?.format==='PVT_RAVE_ROUTE/1'&&Object.keys(outer).length===3&&json(outer.record)===previousRecord&&
      outer.record.destinationId===scope.campaign&&outer.record.entry.mapId===scope.map&&json(outer.profile)===target,
      'O cabeçalho da etapa ou seu perfil não coincidem com o commit.');
    read(outer.profile,scope);
  }

  const scopeFor=(profile,s)=>modeScope(profile,s);
  function read(profile,s){
    const scope=scopeFor(profile,s),Campaign=root.PVT_RAVE_CAMPAIGN;
    Campaign.checkpoint(profile);archive().totals(profile);
    const rights=Rights.verify(record(),scope,wallet().create(profile.ledger),profile.campaign.film,profile.campaign.filmProjects);
    if(!hasMedia(profile))return rights;
    const validate=root.PVT_RAVE_CENTRAL_MEDIA?.validate;
    check(scope.map===root.PVT_RAVE_PLAY_MODES?.ORIGIN&&typeof validate==='function','Estado de divulgação sem leitor canônico. Preserve a partida.');
    const v=validate(profile,{slot:scope.slot,campaign:scope.campaign});
    check(v?.mediaFence===true,'Divulgação sem proteção da cópia.');
    return {...rights,mediaFence:true};
  }
  // Approval is compiled separately by the coordinator; never inferred from an URL,
  // a fresh reservation, the rehearsal prices, or from ownership.
  // Prices apply only to new offers; reading existing rights uses the actual paid receipt.
  const centralConfig=Object.freeze({"decision":{"id":"r30-origem-midia-piloto-01","accepted":true,"fpv":true,"existingOrigin":true,"board":true,"film":true,"pilotEffectsAccepted":true},"prices":{"film-maker-v1":1500,"film-maker-coral-v1":3000,"film-maker-lua-v1":5000},"effects":{"board":0.12,"boardMode":"dawn","boardMs":0,"film":0.08,"filmMs":120000,"max":0.15},"owner":{"droneR":1500,"boardR":350,"cap":0.15,"minTravelMs":60000}});
  const Tuning=(function(module){
/* First-map pilot configuration. Importing this file never authorizes a sale. */
'use strict';
const MAP='map-rave-primeira-noite', ID='r30-origem-midia-piloto-01';
const nat=n=>Number.isSafeInteger(n)&&n>=0, positive=n=>nat(n)&&n>0;
const text=(s,m)=>typeof s==='string'&&m.test(s);
const prices=Object.freeze(centralConfig.prices);
const limits=Object.freeze({id:'central-decisao-2324',boardPriceR:centralConfig.owner.boardR,
  maxArrivalLift:centralConfig.owner.cap,minimumTravelMs:centralConfig.owner.minTravelMs});
// Strength and decay are still pilot inputs, not the approved limits.
const effects=Object.freeze(centralConfig.effects);
const roadside=Object.freeze({id:'primeira-noite-rodovia-01',x:-25.695,z:76.955,
  normal:Object.freeze([.204,-.979]),size:Object.freeze([2.4,1.2,.25]),radius:1.3});
const tuning=Object.freeze({id:ID,map:MAP,status:'provisional-effects',dronePricesR:prices,
  boardPriceR:limits.boardPriceR,limits,effects,roadside});
const empty=Object.freeze({}), noFunding=Object.freeze({safeFuel:false,reserve:null});
const off=Object.freeze({release:null,readApprovedPolicy:()=>null,boardFunding:()=>noFunding,
  boardPose:()=>null});
const centsToReais=cents=>Math.ceil(cents/100);
function reserveFor(packCents,quoteCents,constructionReserve){
  if(!nat(quoteCents)||!nat(constructionReserve))return null;
  const reserve=centsToReais(Math.max(packCents,quoteCents))+constructionReserve;
  return nat(reserve)?reserve:null;
}
// Used only inside the authenticated natural-completion transaction.
// Use the Record's authored route clock, never wall or hover time.
// Stationary / rotation-only legs don't contribute; .00001 is the existing
// Film Maker samePoint tolerance, not a new distance/difficulty lever.
function qualifiesFilm({Record,film,event,elapsedMs}={}){
  if(!nat(elapsedMs)||elapsedMs<limits.minimumTravelMs||event?.type!=='film.completed/1'||
     event.durationMs!==elapsedMs||!film||film.revision!==event.revision||film.seen!==event.revision||
     !Array.isArray(film.points)||event.points!==film.points.length)return false;
  try{
    const points=Record.scene(film.points).points;
    if(points.length!==event.points||points[0]?.time!==0||Math.round(points.at(-1).time*1000)!==elapsedMs)return false;
    let moving=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],ms=Math.round((b.time-a.time)*1000);
      const meters=Math.hypot(...b.position.map((x,j)=>x-a.position[j]));
      if(!positive(ms)||!Number.isFinite(meters))return false;
      if(meters>=.00001)moving+=ms;
    }
    return moving>=limits.minimumTravelMs&&moving<=elapsedMs;
  }catch{return false;}
}

// All flags below are the coordinator's reviewed deployment certificate,
// outside player input. allowOrigin must name authorized origin slots from the
// real menu/session, not a URL parameter or a mere new-slot reservation.
function activate({decision,proof,allowOrigin,Build,Campaign,Operations}={}){
  if(decision?.accepted!==true||decision.id!==ID||proof?.singleWriter!==true||
     proof.recoveryFenced!==true||proof.regionalWriter!==true||
     typeof allowOrigin!=='function'||
     (!decision.fpv&&!decision.film&&!decision.board))return off;
  const spec=Build?.table?.office, amount=Operations?.PACKAGE;
  if(spec?.kind!=='build-office'||!positive(spec.night)||!positive(spec.tier)||!positive(amount))return off;
  let pack;
  try{pack=Campaign.setupQuote({fuelUnits:0,capMl:amount});}catch{return off;}
  if(!positive(pack?.cents)||pack.fuelMl!==amount)return off;
  const mediaPilot=decision.pilotEffectsAccepted===true;
  const board=mediaPilot&&decision.board===true&&proof.mediaFence===true&&proof.placementBound===true;
  const film=mediaPilot&&decision.film===true&&proof.mediaFence===true&&proof.naturalCompletion===true;
  const fpv=decision.fpv===true&&proof.paidRights===true;
  if(!board&&!film&&!fpv)return off;

  function eligible(s){
    if(s?.map!==MAP||!text(s.slot,/^rave:[0-9a-f]{16}$/)||
       !text(s.campaign,/^[a-zA-Z0-9_-]{1,24}$/)||!positive(s.night)||!nat(s.revision))return false;
    try{return allowOrigin(s)===true;}catch{return false;}
  }
  const floor=(quoteCents,constructionReserve)=>reserveFor(pack.cents,quoteCents,constructionReserve);
  // Career offers require the opening window; an active Festival may also
  // quote through the same Central, funding and protected-writer checks.
  function terms(ctx){
    if(!fpv||!eligible(ctx)||(ctx.openingNotStarted!==true&&ctx.festivalActive!==true)||
       ctx.night<spec.night||!nat(ctx.tier)||ctx.tier<spec.tier||
       !Number.isFinite(ctx.fuelMl)||ctx.fuelMl<amount||ctx.cash!==Infinity&&!nat(ctx.cash))return empty;
    const reserve=floor(ctx.setupFuelCents,ctx.constructionReserve);
    if(reserve===null)return empty;
    return Object.freeze(Object.fromEntries(Object.entries(prices).map(([id,price])=>
      [id,Object.freeze({allowed:ctx.cash-price>=reserve,price,reserve})])));
  }
  const release=Object.freeze({v:1,approved:true,singleWriter:true,recoveryFenced:true,
    regionalWriter:true,eligible,terms});
  const policy=board||film?Object.freeze({id:ID+'-'+limits.id,approved:true,
    boardEnabled:board,filmEnabled:film,boardPriceR:board?limits.boardPriceR:null,
    limits,effects,boardMode:effects.boardMode,qualifiesFilm}):null;
  function boardFunding({op,liveFuelQuote,constructionReserve,burnMlPerSec,nightRemaining,paidDelivery}={}){
    if(!board||!liveFuelQuote||!positive(liveFuelQuote.cents)||
       !Number.isFinite(burnMlPerSec)||burnMlPerSec<=0||
       op?.started!==true||op.tripped||op.outcome||!Number.isFinite(op.fuelMl))return noFunding;
    const reserve=floor(liveFuelQuote.cents,constructionReserve);
    if(!positive(nightRemaining)||!positive(liveFuelQuote.leadMs))return noFunding;
    const eta=paidDelivery&&op.pending?.id===paidDelivery.id?paidDelivery.arrivalMs-op.elapsedMs:null;
    if(op.pending&&!nat(eta))return noFunding;
    const nextFuel=nat(eta)?eta:liveFuelQuote.windowClosed||liveFuelQuote.afterClose?nightRemaining:liveFuelQuote.leadMs;
    const requiredMl=Math.ceil(burnMlPerSec*Math.min(nightRemaining,nextFuel)/1000);
    if(reserve===null||!nat(requiredMl))return noFunding;
    return {reserve,safeFuel:op.fuelMl>=requiredMl};
  }
  // Returns the surveyed proposal only after the current scene supplies both
  // static and dynamic clearance. No placement, payment or save here.
  function boardPose({map,floorAt,clearTerrain,clearOccupancy}={}){
    if(!board||map!==MAP||![floorAt,clearTerrain,clearOccupancy].every(f=>typeof f==='function'))return null;
    try{
      const {x,z,radius}=roadside, y=floorAt(x,z), samples=[y];
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        samples.push(floorAt(x+Math.sin(a)*radius,z+Math.cos(a)*radius));
      }
      if(!samples.every(Number.isFinite)||Math.max(...samples)-Math.min(...samples)>.35)return null;
      const p=Object.freeze({...roadside,y});
      return clearTerrain(p)===true&&clearOccupancy(p)===true?p:null;
    }catch{return null;}
  }
  return Object.freeze({release,readApprovedPolicy:()=>policy,boardFunding,boardPose});
}
module.exports=Object.freeze({tuning,activate,reserveFor});

return module.exports;
})({exports:{}});
  const Maths=(function(module){
'use strict';
// Estudo externo. Entradas validadas pelo adaptador e gravação atômica pelo escritor da campanha.
const experimental=Object.freeze({"board":0,"boardMs":0,"film":0,"filmMs":0,"max":0.15});
function withPolicy(values){
const lab=Object.freeze({...values});
const models=Object.freeze([
 Object.freeze({name:'Maré',kind:'office-film',id:'film-maker-v1'}),
 Object.freeze({name:'Coral',kind:'office-film-coral',id:'film-maker-coral-v1'}),
 Object.freeze({name:'Lua',kind:'office-film-lua',id:'film-maker-lua-v1'})
]);
function ownership(rows){
 const ids=[];
 for(const model of models){
  const list=rows.filter(r=>r.kind===model.kind||r.id===model.id);
  if(!list.length)continue;
  if(list.some(r=>r.kind!==model.kind||r.id!==model.id)||list.length!==1)continue;
  const r=list[0];if(r.type==='charge'&&Number.isSafeInteger(r.amount)&&r.amount<0)ids.push(model.id);
 }
 return {ids,right:ids.length>0};
}
function select(rows,id){return ownership(rows).ids.includes(id)?id:null}
function fpvQuote(s,c,id,prices,rows){
 const model=models.find(m=>m.id===id);
 if(!model||rows.some(r=>r.kind===model.kind||r.id===id))return null;
 return quote(s,c,model.kind,prices[id]);
}
function start(id){return {v:1,id,spent:false,film:null,board:null}}
const active=c=>c.tier>=2&&c.central===true&&c.built===true;
const valid=(s,c)=>typeof c.id==='string'&&!!c.id&&s.id===c.id&&s.v===1&&active(c)&&Number.isSafeInteger(c.period)&&c.period>=1&&Number.isSafeInteger(c.t)&&c.t>=0&&Number.isSafeInteger(c.revision)&&c.revision>=0;
function finish(s,c,proof){
 // proof comes only from the trusted, validated completion callback. Never a keyboard event.
 if(!valid(s,c)||s.spent||c.right!==true||!c.writer||c.pendingCommit||!proof||proof.event!=='route-complete'||proof.id!==c.id||
    proof.revision!==c.revision||proof.run!==c.armed||!c.armed||proof.validated!==true||!c.live||c.pause||c.outage||c.returning)return s;
 return {...s,spent:true,film:{at:c.t,period:c.period,revision:c.revision,run:proof.run}};
}
function quote(s,c,kind,cost){
 if(!valid(s,c)||!Number.isSafeInteger(cost)||cost<1||c.cash!==Infinity&&(!Number.isSafeInteger(c.cash)||c.cash<cost)||
    c.writer!==true||c.pendingCommit||c.safeFuel!==true||!Number.isSafeInteger(c.reserve)||c.reserve<0||c.cash-cost<c.reserve)return null;
 const model=models.find(m=>m.kind===kind);
 if(model)return {id:model.id,kind,cost};
 if(kind!=='office-board'||s.board||c.promo||c.siteValidated!==true||!c.live||c.pause||c.interval||c.outage||!Number.isSafeInteger(c.boardWindowMs)||c.boardWindowMs<=0||c.boardWindowMs>c.nightRemaining||
    !Number.isSafeInteger(c.t+c.boardWindowMs)||
   ![c.period,c.capacity,c.occupied,c.queue].every(x=>Number.isSafeInteger(x)&&x>=0)||c.period<1||
   c.occupied>=c.capacity||c.queue>=7)return null;
 return {kind,id:'board-'+c.period,cost,until:c.t+c.boardWindowMs};
}
function commit(s,c,bill){
 if(!bill||bill.kind!=='office-board'||!bill.paid||bill.refunded||bill.revision!==c.revision||bill.campaign!==c.id)return s;
 const q=quote(s,c,bill.kind,bill.cost);
 if(!q||bill.id!==q.id||bill.cost!==c.quotedCost)return s;
 return {...s,board:{id:q.id,period:c.period,at:c.t,cost:q.cost,until:q.until}};
}
function lift(s,c){
 if(!valid(s,c)||!c.live||c.outage||c.pause||c.interval||c.promo||c.queue>=7||c.occupied>=c.capacity)return 0;
 const age=effect=>effect?c.t-effect.at:-1;
 const a=age(s.film),b=age(s.board);
 const film=s.film?.period===c.period&&c.right&&s.spent&&a>=0&&a<lab.filmMs?lab.film:0;
 const paid=s.board?.period===c.period&&b>=0&&Number.isSafeInteger(s.board.until)&&c.t<s.board.until?lab.board:0;
 return Math.min(lab.max,Math.max(film,paid));
}
function next(s,period){
 if(!Number.isSafeInteger(period)||period<1)return s;
 const board=s.board&&period>s.board.period?null:s.board,film=s.film&&period>s.film.period?null:s.film;
 return board===s.board&&film===s.film?s:{...s,board,film}
}
return Object.freeze({lab,models,ownership,select,fpvQuote,start,finish,quote:(s,c,kind,cost)=>kind==='office-board'?quote(s,c,kind,cost):null,commit,lift,next});
}
module.exports=Object.freeze({...withPolicy(experimental),withPolicy});

return module.exports;
})({exports:{}}),RecordMedia=(function(module){
'use strict';
const M=Maths;
function quotes(s,c,prices,book){
 const rows=book.receipts();
 return Object.fromEntries(M.models.map(({id})=>{
  const q=M.fpvQuote(s,{...c,cash:(book.availableCash?.()??book.snapshot().cash)},id,prices,rows);
  return [id,q?{allowed:true,price:q.cost,reserve:c.reserve}:{allowed:false}];
 }))
}
// Call with a trusted Record.prepare result and a lease-bound armed flight.
// Commit the consumed flight, Record.seen and the marketing state together.
function completed(s,c,arm,result,book,math=M){
 const e=result?.event,f=result?.film;
 if(!arm||!e||!f||e.type!=='film.completed/1'||arm.run!==c.armed||arm.period!==c.period||
    arm.expectedCampaignRevision!==c.revision||!arm.ended||arm.returning||!c.armed||
    arm.slot!==c.slot||arm.map!==c.map||arm.campaign!==c.id||
    e.campaign!==c.id||e.slot!==c.slot||e.map!==c.map||e.revision!==arm.routeRevision||
    e.receipt!==arm.receipt||e.receipt!==f.active||f.revision!==e.revision||f.seen!==e.revision||
    f.campaign!==e.campaign||f.map!==e.map||f.slot!==e.slot||e.points!==f.points.length||
    e.points<2||e.durationMs!==(e.points-1)*5000||e.durationMs!==arm.elapsedMs||
    e.key!==[c.map,c.slot,c.id,'film',e.revision].join('/')||!math.select(book.receipts(),e.receipt))return s;
 return math.finish(s,{...c,right:true},{id:c.id,revision:c.revision,run:arm.run,event:'route-complete',validated:true});
}
module.exports={quotes,completed};

return module.exports;
})({exports:{}}),Tempo=(function(module){
'use strict';
// Proposta de relógio no contrato da campanha. O cálculo do efeito pertence à Matemática.
// Cada função trabalha com envelopes já validados por Campanha, Operações e Sessão.
function check(flag){if(!flag)throw Error('Revise o período da Central.');}
const n=x=>Number.isSafeInteger(x)&&x>=0;
const clock=(p,T)=>{
  const c=p.campaign,o=p.run.operations,night=c.night,elapsed=o.elapsedMs;
  const base=c.midia?.baseMs??0;
  check(n(base)&&n(night)&&night>0&&n(elapsed)&&elapsed===p.run.elapsedMs&&
    o.nightMs===(o.festival?T.CYCLE:T.NIGHT)&&(o.festival||elapsed<=T.NIGHT));
  check(c.midia===undefined||c.midia?.v===1&&c.midia.night===night&&n(c.midia.baseMs));
  const t=base+elapsed,period=night+(o.festival?Math.floor(elapsed/T.CYCLE):0);
  check(n(t)&&n(period));
  const within=o.festival?elapsed%T.CYCLE:elapsed, nightStart=t-within, dawn=nightStart+T.NIGHT;
  check(n(nightStart)&&n(dawn));
  return {t,period,baseMs:base,remaining:o.festival?T.CYCLE-within:T.NIGHT-elapsed,
    nightStart,dawn,nightRemaining:Math.max(0,dawn-t)};
};
function current(p,{Maths:M,Tycoon:T,Ledger:L}){
  const now=clock(p,T),c=p.campaign,mark=c.midia;
  const s=mark===undefined?{...M.start(c.id),spent:!!c.film?.seen}:mark.state;
  check(s?.id===c.id&&s.v===1&&typeof s.spent==='boolean');
  for(const effect of [s.film,s.board]){
    if(effect===null)continue;
    check(n(effect?.at)&&effect.at<=now.t&&n(effect.period)&&effect.period>=1&&effect.period<=now.period);
  }
  const state=M.next(s,now.period);
  if(state.film)check(state.spent&&!!c.film?.seen);
  if(state.board){
    const b=state.board;
    check(b.id==='board-'+now.period&&n(b.cost)&&b.cost>0&&L.create(p.ledger).paid('office-board',b.cost,b.id));
    if(b.until!==undefined)check(n(b.until)&&b.at>=now.nightStart&&b.at<b.until&&b.until<=now.dawn);
  }
  return {...now,state};
}
function stamp(p,baseMs,state){
  return {...p,campaign:{...p.campaign,midia:{v:1,night:p.campaign.night,baseMs,state}}};
}
// Adicionar ao MESMO rascunho da virada, uma vez, antes do commit. Pane conta só até parar.
function onClose(source,target,api){
  const {Maths:M}=api,s=current(source,api),a=source.campaign,b=target.campaign;
  check(!source.run.operations.festival&&source.run.operations.outcome&&a.id===b.id&&b.night===a.night+1&&
    b.lastClosed?.elapsedMs===source.run.elapsedMs&&target.run.operations.elapsedMs===0&&target.run.elapsedMs===0);
  return stamp(target,s.t,M.next(s.state,b.night));
}
// Voltar à abertura restaura as compras antigas. Uma exposição já consumida não é um novo direito.
// Receber apenas o resultado de TY.savedOpening já validado. Não requer saldo novo nem acesso à Central.
function onRewind(source,target,M){
  const a=source.campaign,b=target.campaign;
  check(a.id===b.id&&a.night===b.night&&target.run.elapsedMs===0);
  const start=b.midia?.state??M.start(b.id);
  const spent=start.spent||a.midia?.state?.spent===true||!!a.film?.seen||!!b.film?.seen;
  if(!spent)return target;
  return stamp(target,b.midia?.baseMs??0,{...start,film:null,spent:true});
}
// Ao compactar o Festival, manter o comprovante apenas no respectivo ciclo.
// A cobrança é operacional mesmo enquanto a placa está ativa.
const keep=(s,row)=>row.type==='charge'&&row.kind==='office-board'&&s.board?.id===row.id&&row.amount===-s.board.cost;
module.exports=Object.freeze({clock,current,stamp,onClose,onRewind,keep});

return module.exports;
})({exports:{}}),MediaHost=(function(module){
/* Candidate: register temporary Central media through the existing R30 writer. */
'use strict';
const MAP='map-rave-primeira-noite', BOARD='office-board', FORMAT='PVT_RAVE_PROFILE/1';
const json=JSON.stringify, clone=x=>JSON.parse(json(x));
const nat=x=>Number.isSafeInteger(x)&&x>=0, pos=x=>nat(x)&&x>0;
const factor=x=>Number.isFinite(x)&&x>=0;
const same=(a,b)=>json(a)===json(b), fail=reason=>({ok:false,reason});
const check=(ok,code)=>{if(!ok){const e=Error(code);e.code=code;throw e;}};
const selected=id=>typeof id==='string'&&/^rave:[0-9a-f]{16}$/.test(id);
const names=['film','filmMs','board','boardMs','max'];

function create({Maths,RecordMedia,Tempo,Ledger,Tycoon,Campaign,Archive,Build,Work,Rights,Record,
  readApprovedPolicy,session}){
  const base={Maths,Tycoon,Ledger}, blocked=new WeakSet();
  let configMemo, buying=false, flight=null, serial=0;
  function approved(){
    try{
      const c=readApprovedPolicy?.();
      if(c?.approved!==true||typeof c.id!=='string'||!c.id.trim()||typeof Maths?.withPolicy!=='function')return null;
      const limits=c.limits,e=c.effects,usable=(v,ms)=>factor(v)&&v>0&&v<=e?.max&&pos(ms);
      if(limits?.id!=='central-decisao-2324'||!pos(limits.boardPriceR)||!pos(limits.minimumTravelMs)||
         !factor(limits.maxArrivalLift)||!factor(e?.max)||e.max===0||
         e.max>limits.maxArrivalLift||!Number.isFinite(1+e.max))return null;
      const board=c.boardEnabled===true&&c.boardPriceR===limits.boardPriceR&&
        (c.boardMode==='dawn'||c.boardMode==='fixed'&&pos(e.boardMs))&&factor(e.board)&&e.board>0&&e.board<=e.max&&
        Archive?.temporaryCharge?.(BOARD)===true&&Archive.durable(BOARD)===false;
      const film=c.filmEnabled===true&&usable(e.film,e.filmMs)&&typeof c.qualifiesFilm==='function'&&
        typeof RecordMedia?.completed==='function'&&
        typeof Rights?.verify==='function'&&typeof Record?.read==='function'&&
        Rights.PAIRS?.length===3&&Rights.PAIRS.every(([kind])=>Archive?.durable?.(kind)===true);
      if(!board&&!film)return null;
      const rates={max:e.max,board:board?e.board:0,boardMs:board?e.boardMs:0,
        film:film?e.film:0,filmMs:film?e.filmMs:0};
      const key=json([c.id,limits.id,limits.minimumTravelMs,limits.maxArrivalLift,
        board?c.boardPriceR:null,board?c.boardMode:null,film,...names.map(k=>rates[k])]);
      if(configMemo?.key===key)return configMemo;
      return configMemo=Object.freeze({key,board,film,cost:board?c.boardPriceR:null,
        boardMode:c.boardMode,minFilmMs:limits.minimumTravelMs,qualifiesFilm:c.qualifiesFilm,M:Maths.withPolicy(rates)});
    }catch{return null;}
  }
  function liveLease(h){
    const w=h?.writer;
    return h?.mediaGuard===true&&h.map===MAP&&selected(h.slot)&&
      w&&typeof w==='object'&&!blocked.has(w)&&h.current?.()===true&&w.owns?.()===true&&
      typeof w.exclusive==='function'&&typeof w.activeRaw==='function'&&
      typeof w.write==='function'&&typeof w.close==='function'&&
      typeof h.capture==='function'&&typeof h.world==='function'&&
      typeof h.adopt==='function'&&typeof h.quarantine==='function';
  }
  function writerOK(h){
    const i=liveLease(h)&&h.writer.saveInfo?.();
    return i?.status==='ok'&&i.unavailable===false&&i.recoverable===false&&i.recovered!==true;
  }
  function readRights(p,slot,book){
    check(p.run.film===undefined,'invalid-film-root');
    if(typeof Rights?.verify==='function'&&typeof Record?.read==='function')
      return Rights.verify(Record,{campaign:p.campaign.id,slot,map:MAP},book,p.campaign.film,p.campaign.filmProjects);
    check(p.campaign.film===undefined&&!book.receipts().some(r=>
      /^office-film(?:-|$)/.test(r.kind)||/^film-maker-(?:.*-)?v\d+$/.test(r.id||'')),
      'film-reader-required');
    return {owned:[],film:null};
  }
  // Also the existing save guard's verify(profile,{slot,campaign}) callback.
  function validate(profile,{slot,campaign}){
    check(selected(slot)&&typeof campaign==='string'&&profile?.campaign?.id===campaign,
      'marketing-identity');
    Campaign.checkpoint(profile);
    Archive.totals(profile);
    const book=Ledger.create(profile.ledger), rights=readRights(profile,slot,book);
    const mediaFence=profile.campaign.midia!==undefined;
    const rows=book.receipts().filter(row=>row.kind===BOARD);
    if(!mediaFence&&!rows.length)return {...rights,mediaFence:false,now:null};
    check(mediaFence,'board-without-media');
    const now=Tempo.current(profile,base), id='board-'+now.period;
    const receipts=rows.filter(row=>row.id===id);
    const b=now.state.board;
    if(b)check(b.cost===350,'board-price');
    check(b?receipts.length===1&&receipts[0].type==='charge'&&receipts[0].amount===-b.cost:
      receipts.length===0,'board-receipt-mismatch');
    const f=now.state.film;
    if(f)check(rights.owned.length>0&&rights.film?.seen>0&&nat(f.revision)&&
      f.revision<profile.campaign.revision&&typeof f.run==='string'&&!!f.run,'marketing-film-proof');
    return {...rights,mediaFence,now};
  }
  function actionClock(profile){
    const now=Tempo.current(profile,base);
    // Record.seen blocks the SAME route from rewarding again; it does not
    // prove that any marketing was consumed, e.g. a legitimate 40 s flight.
    return profile.campaign.midia===undefined?{...now,state:{...now.state,spent:false}}:now;
  }
  function take(h){
    check(writerOK(h),'writer-unavailable');
    const raw=h.writer.activeRaw(),snap=h.capture(),p=clone(snap.profile),saved=JSON.parse(raw);
    check(typeof raw==='string'&&saved?.format===FORMAT&&p?.format===FORMAT&&
      saved.campaign.id===p.campaign.id&&saved.campaign.night===p.campaign.night&&
      saved.campaign.revision===p.campaign.revision&&same(saved.campaign.midia,p.campaign.midia)&&
      same(saved.campaign.film,p.campaign.film)&&same(snap.book.exportProfile(),p.ledger),
      'marketing-stale');
    const v=validate(p,{slot:h.slot,campaign:p.campaign.id});
    return {raw,p,book:snap.book,now:v.now??actionClock(p),rights:v};
  }
  function marketingContext(h,x,action){
    const {p,now,book}=x,w=h.world({profile:p,clock:now,ledger:book,action});
    check(w&&[w.capacity,w.occupied,w.queue].every(nat)&&w.capacity>0,'marketing-world');
    const spec=Build.table.office,tier=Work.plot(book.paid).tier;
    const office=w.centralOnline===true&&w.officeInstalled===true&&!!p.run.build?.pads?.office&&
      spec.kind==='build-office'&&book.paid(spec.kind,spec.price);
    return {atCentral:w.atCentral===true,id:p.campaign.id,slot:h.slot,map:h.map,t:now.t,period:now.period,
      revision:p.campaign.revision,remaining:now.remaining,tier,central:office,built:office,
      live:w.live===true,pause:w.paused!==false,interval:w.interval!==false,
      outage:w.outage!==false,promo:w.promo!==false,siteValidated:w.siteValidated===true,
      capacity:w.capacity,occupied:w.occupied,queue:w.queue,writer:writerOK(h),
      pendingCommit:w.pendingCommit!==false,safeFuel:w.safeFuel===true,reserve:w.reserve,
      cash:(book.availableCash?.()??book.snapshot().cash)};
  }
  function offer(h,x,p){
    if(x.now.state.board)return fail('already');
    const c=marketingContext(h,x,'board');
    if(!c.atCentral||!c.siteValidated)return fail('board-site');
    c.nightRemaining=x.now.nightRemaining;
    c.boardWindowMs=p.boardMode==='dawn'?c.nightRemaining:p.M.lab.boardMs;
    const q=p.M.quote(x.now.state,c,BOARD,p.cost);
    if(!q)return fail('board-unavailable');
    const request=Object.freeze({slot:c.slot,campaign:c.id,period:c.period,revision:c.revision,
      policy:p.key,id:q.id,cost:q.cost});
    return {ok:true,request,c,q};
  }
  function quoteBoard(){
    const p=approved();
    if(!p?.board)return fail('disabled');
    if(buying)return fail('busy');
    try{
      const h=session(),q=offer(h,take(h),p);
      return q.ok?{ok:true,request:q.request}:q;
    }catch(e){return fail(e.code||'writer-unavailable');}
  }
  const exactRequest=(request,q)=>request&&Object.keys(q).every(k=>request[k]===q[k]);
  function quarantine(h){
    const w=h.writer;blocked.add(w);
    try{h.quarantine?.();}catch{/* Always close the lease. */}
    try{w.close();}catch{/* No more writes through this controller. */}
    flight=null;
  }
  function charge(book,{kind,id,cost}){
    const r=book.charge(kind,cost,id);
    check(r?.ok===true&&r.receipt?.type==='charge'&&r.receipt.kind===kind&&
      r.receipt.id===id&&r.receipt.amount===-cost&&book.paid(kind,cost,id),'board-charge-refused');
  }
  async function buyBoard(request){
    if(buying)return fail('busy');
    if(!approved()?.board)return fail('disabled');
    let h, started=false;
    buying=true;
    try{
      h=session();
      if(!writerOK(h))return fail('writer-unavailable');
      return await h.writer.exclusive(()=>{
        const p=approved();
        if(!p?.board)return fail('disabled');
        const x=take(h),o=offer(h,x,p);
        if(!o.ok||!exactRequest(request,o.request))return o.ok?fail('stale-quote'):o;
        const book=Ledger.create(x.p.ledger);
        charge(book,o.q);
        const state=p.M.commit(x.now.state,{...o.c,quotedCost:o.q.cost},{
          ...o.q,campaign:o.c.id,revision:o.c.revision,paid:book.paid(BOARD,o.q.cost,o.q.id),refunded:false
        }); // Verify reserve against PRE-debit cash; read receipt proof from the draft.
        check(state!==x.now.state&&state.board?.id===o.q.id,'board-charge-unconfirmed');
        const payload=Tempo.stamp(x.p,x.now.baseMs,state);
        check(pos(x.p.campaign.revision+1),'campaign-revision');
        payload.campaign.revision=x.p.campaign.revision+1;
        payload.ledger=book.exportProfile();
        check(payload.ledger.cash===x.p.ledger.cash-o.q.cost,'board-balance-mismatch');
        validate(payload,{slot:h.slot,campaign:o.c.id});
        const bytes=json(payload),final=h.capture(),checkOffer=offer(h,x,p);
        check(writerOK(h)&&h.writer.activeRaw()===x.raw&&final.book===x.book&&
          same(final.profile,x.p)&&approved()?.key===p.key&&checkOffer.ok&&
          exactRequest(o.request,checkOffer.request),'marketing-stale');
        started=true;
        const info=h.writer.write(payload,'auto');
        check(info?.committed===true&&!info.unavailable&&writerOK(h)&&
          h.writer.activeRaw()===bytes,'board-commit-review');
        // Adopt exactly the already-committed receipt in the live object. Route,
        // bar and in-transit visitors keep the original book; there is no 2nd write.
        check(same(x.book.exportProfile(),x.p.ledger),'board-adoption-review');
        charge(x.book,o.q);
        check(same(x.book.exportProfile(),payload.ledger)&&h.adopt(payload)===true,'board-adoption-review');
        const adopted=h.capture();
        check(writerOK(h)&&adopted.book===x.book&&same(adopted.profile,payload),'board-adoption-review');
        return {ok:true,status:'recorded',id:o.q.id,degraded:info.degraded===true};
      });
    }catch(e){
      if(started&&h){quarantine(h);return fail('review');}
      return fail(e.code||'writer-unavailable');
    }finally{buying=false;}
  }

  // Only the actual Film controller's accepted Play-start callback calls this.
  function armFilm(){
    flight=null;
    const p=approved();
    if(!p?.film)return null;
    try{
      const h=session(),x=take(h),f=x.rights.film,c=marketingContext(h,x,'film');
      if(!f||f.seen===f.revision||f.points.length<2||x.now.state.spent||!c.built||c.tier<2||c.pendingCommit)return null;
      const token=Object.freeze({});
      flight={token,writer:h.writer,generation:h.generation,key:p.key,slot:c.slot,map:c.map,
        campaign:c.id,period:c.period,routeRevision:f.revision,receipt:f.active,run:'media-'+(++serial)};
      return token;
    }catch{return null;}
  }
  const releaseFilm=token=>{if(flight?.token===token)flight=null;};
  // Synchronous: inside the Film producer's commit, AFTER Record.prepare and
  // BEFORE persisting its envelope. Only the actual end-of-flight supplies duration.
  function finishFilm({token,source,next,result,elapsedMs}){
    const a=flight,p=approved();
    if(!a||a.token!==token||!p?.film||p.key!==a.key||result?.event?.type!=='film.completed/1')
      return {profile:next,applied:false};
    try{
      const h=session(),x=take(h),c=marketingContext(h,x,'film');
      if(a.writer!==h.writer||a.generation!==h.generation||a.period!==c.period||
         !same(source,x.p)||!pos(elapsedMs)||c.interval||c.promo||x.now.state.spent||
         next?.format!==FORMAT||next.campaign.id!==c.id||next.campaign.night!==source.campaign.night||
         next.campaign.revision!==c.revision+1||!same(next.run,source.run)||!same(next.ledger,source.ledger)||
         !same(next.campaign.midia,source.campaign.midia)||!same(next.campaign.film,result.film))
        return {profile:next,applied:false};
      const omitFilm=p=>Object.fromEntries(Object.entries(p.campaign).filter(([k])=>!['film','filmProjects','revision'].includes(k)));
       const previous=x.rights.film;
       if(!previous||!same(next.campaign.filmProjects,Record.serialize({...previous,projects:previous.projects.map(project=>
         project.id===previous.projectId?{...project,completed:true}:project)}).filmProjects))return {profile:next,applied:false};
      if(!same(omitFilm(source),omitFilm(next))||!same(source.gear,next.gear)||!same(source.subIds,next.subIds))
        return {profile:next,applied:false};
      const r=readRights(next,h.slot,x.book);
      if(!r.owned.includes(a.receipt)||r.film?.active!==a.receipt||
         elapsedMs<p.minFilmMs||p.qualifiesFilm({Record,film:result.film,event:result.event,elapsedMs})!==true)
        return {profile:next,applied:false};
      // Autosaves may advance the profile revision, not the route revision.
      // Rebind the former ONLY to this transaction's witnessed writer revision.
      const proof={...a,expectedCampaignRevision:c.revision,ended:true,returning:false,elapsedMs};
      const state=RecordMedia.completed(x.now.state,{...c,armed:a.run},proof,result,x.book,p.M);
      if(state===x.now.state)return {profile:next,applied:false};
      const payload=Tempo.stamp(next,x.now.baseMs,state);
      validate(payload,{slot:h.slot,campaign:c.id});
      return {profile:payload,applied:true};
    }catch{return {profile:next,applied:false};}
  }

  // Lifecycle remains valid even if marketing is subsequently switched off.
  const onClose=(source,next)=>source.campaign.midia===undefined?next:Tempo.onClose(source,next,base);
  const onRewind=(source,next)=>{
    const consumed=source.campaign.midia?.state?.spent===true||next.campaign.midia?.state?.spent===true;
    return consumed?Tempo.onRewind(source,next,Maths):next;
  };
  function festivalKeeper(profile){
    if(profile.campaign.midia?.state?.board==null)return ()=>false;
    const state=Tempo.current(profile,base).state;
    return row=>Tempo.keep(state,row);
  }
  // ONLY route.tick.conditions: never run the deep save reader per frame.
  function arrival(conditions,{campaign,op,book,tier,officeOnline,open,paused,closed,flow,filmRight,promo,mediaReady}){
    const p=approved(),d=conditions?.demand,mark=campaign?.midia;
    if(!p||!mark||mediaReady!==true||open!==true||paused!==false||closed!==false||officeOnline!==true||
       promo!==false||conditions?.outage||!factor(d)||!pos(conditions.capacity)||
       !nat(flow?.admittedInside)||!nat(flow?.gate))return conditions;
    try{
      const now=Tempo.clock({campaign,run:{elapsedMs:op.elapsedMs,operations:op}},Tycoon);
      const r=p.M.next(mark.state,now.period);
      const board=p.board&&r.board&&book.paid(BOARD,r.board.cost,r.board.id)?r.board:null;
      const film=p.film&&filmRight===true&&campaign.film?.seen>0?r.film:null;
      const bonus=p.M.lift({...r,board,film},{id:campaign.id,revision:campaign.revision,period:now.period,
        t:now.t,tier,central:true,built:true,live:true,pause:false,outage:false,interval:false,promo:false,
        right:!!film,capacity:conditions.capacity,occupied:flow.admittedInside,queue:flow.gate});
      const demand=d*(1+bonus);
      return bonus>0&&bonus<=p.M.lab.max&&Number.isFinite(demand)?{...conditions,demand}:conditions;
    }catch{return conditions;}
  }
  return Object.freeze({quoteBoard,buyBoard,validate,armFilm,releaseFilm,finishFilm,arrival,
    onClose,onRewind,festivalKeeper});
}
module.exports=Object.freeze({create});

return module.exports;
})({exports:{}});
  let bound=false;
  function openCentral(session,placement){
    if(bound||typeof session!=='function')throw Error('Central já conectada.');
    const Build=root.PVT_RAVE_BUILD,Campaign=root.PVT_RAVE_CAMPAIGN,Operations=root.PVT_RAVE_OPERATIONS;
    const Ledger=wallet(),Tycoon=root.PVT_RAVE_TYCOON,Work=root.PVT_RAVE_WORKSHOP,Archive=archive(),Record=record();
    const policy=()=>originPilot.activation({placementBound:typeof placement==='function',
      naturalBound:typeof root.PVT_RAVE_FILM_LIVE?.connect==='function'&&typeof Record?.prepare==='function'});
    const ready=()=>!!policy().release;
    const api=MediaHost.create({Maths,RecordMedia,Tempo,Ledger,Tycoon,Campaign,Archive,Build,Work,Rights,Record,
      readApprovedPolicy:()=>policy().readApprovedPolicy(),session});
    bound=true;
    root.PVT_RAVE_CENTRAL_MEDIA=Object.freeze({validate:api.validate,onRewind:api.onRewind});
    return Object.freeze({...api,ready,features(){
      const p=policy().readApprovedPolicy();
      return {board:p?.boardEnabled===true,film:p?.filmEnabled===true,mode:p?.boardMode,ms:p?.effects?.boardMs,price:Tuning.tuning.boardPriceR};
    },boardFunding:x=>policy().boardFunding(x),boardPose:x=>policy().boardPose(x),clock:Tempo.clock,site:Tuning.tuning.roadside});
  }
  const originPilot=(function(module){
/* FPV opening attestation. No new key, writer, migration or blind recovery. */
'use strict';
const SLOT=/^rave:([a-f0-9]{16})$/, PROFILE='PVT_RAVE_PROFILE/1';
const positive=x=>Number.isSafeInteger(x)&&x>0, nat=x=>Number.isSafeInteger(x)&&x>=0;
const json=JSON.stringify;
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):null;}catch{return null;}};
const deniedBoard=Object.freeze({allowed:false,reason:'board-placement-provider-not-connected'});
function create({root,Tuning,decision,Rights}){
  const id=Tuning.tuning.id,map=Tuning.tuning.map;
  const enabled=decision?.id===id&&decision.accepted===true&&[decision.fpv,decision.film,decision.board].includes(true);
  const candidates=new WeakMap();
  let current=null;
  const modes=()=>root.PVT_RAVE_PLAY_MODES;
  const atOrigin=p=>!!p&&p.mapId===map&&(p.mode==='career'||p.mode==='sandbox');
  // This is added to the EXISTING new-slot metadata inside its ordinary
  // creation transaction. It is neither a save nor evidence of a reopen.
  function reservation(play){
    if(!enabled)return null;
    try{return atOrigin(modes().read(play))?id:null;}catch{return null;}
  }
  function scopeOf(profile,c){
    const play=modes().of(profile);
    if(profile?.format!==PROFILE||!profile.run?.build||!profile.run.operations||
       !atOrigin(play)||play.mode!==c.mode||c.map!==map||profile.campaign.id!==c.campaign||
       !positive(profile.campaign.night)||!nat(profile.campaign.revision))return null;
    root.PVT_RAVE_CAMPAIGN.checkpoint(profile);
    return Object.freeze({map,mode:play.mode,slot:c.slot,campaign:c.campaign,
      night:profile.campaign.night,revision:profile.campaign.revision});
  }
  // Called only from attachToLease under the original ACTIVE lock. This
  // admits a protected reader, it does not authorize a quote.
  function admit({Storage,storage,key,identified,owns,recovery,metadata}){
    const enrollment=metadata?.centralPilot===id||decision.existingOrigin===true&&metadata?.centralPilot===undefined;
    if(!enabled||recovery||metadata?.tycoon!==true||!enrollment||!owns?.())return null;
    try{
      const match=SLOT.exec(identified?.slot||'');
      if(!match||key!=='pvt-rave-profile-r14-v1-rave-'+match[1])return null;
      const play=modes().read(metadata.play);
      if(!atOrigin(play)||play.mode!==identified.mode)return null;
      const raw=storage.getItem(key),s=Storage.inspect(storage,key);
      if(typeof raw!=='string'||s?.raw!==raw||s.status!=='ok'||s.recoverable!==false||
         s.unavailable!==false||json(s.profile)!==raw||!modes().same(modes().of(s.profile),play))return null;
      const scope=scopeOf(s.profile,identified);
      if(!scope||!owns()||storage.getItem(key)!==raw)return null;
      const token=Object.freeze({});
      candidates.set(token,{scope,raw,owns,readPrimary:()=>storage.getItem(key),journal:null,ready:false});
      return token;
    }catch{return null;}
  }
  function verify(c,journal,raw){
    if(!c||!c.owns()||!journal?.usable()||journal.activeRaw()!==raw||c.readPrimary()!==raw)return false;
    const info=journal.info(),p=parse(raw);
    return info?.status==='ok'&&info.unavailable===false&&info.recoverable===false&&
      info.recovered!==true&&!!p&&json(p)===raw;
  }
  function confirm(token,journal,raw){
    if(!token)return;
    const c=candidates.get(token);
    try{
      if(!c||c.raw!==raw||!verify(c,journal,raw)||!scopeOf(parse(raw),c.scope)){
        if(c)c.ready=false;return;
      }
      c.journal=journal;c.ready=true;current=c;
    }catch{if(c)c.ready=false;}
  }
  // A successful confirmed write extends the same attestation; it does not
  // create another. Do not keep offering if post-commit provenance is lost.
  function follow(token,journal,value,info){
    if(!token)return;
    const c=candidates.get(token);
    if(!c?.ready||c!==current||c.journal!==journal)return;
    try{
      const raw=json(value),scope=scopeOf(value,c.scope);
      if(info?.committed!==true||!scope||scope.revision<c.scope.revision||
         (scope.revision===c.scope.revision&&raw!==c.raw)||!verify(c,journal,raw)){
        c.ready=false;return;
      }
      c.raw=raw;c.scope=scope;
    }catch{c.ready=false;}
  }
  function witnessed(scope){
    const c=current;
    if(!c?.ready)return false;
    try{
      if(!verify(c,c.journal,c.raw)){c.ready=false;return false;}
      return !scope||(scope.slot===c.scope.slot&&scope.map===c.scope.map&&scope.campaign===c.scope.campaign&&
        (scope.mode===undefined||scope.mode===c.scope.mode)&&
        scope.night===c.scope.night&&scope.revision===c.scope.revision);
    }catch{c.ready=false;return false;}
  }
  function activation({placementBound=false,naturalBound=false}={}){
    if(!enabled||!witnessed())return Tuning.activate();
    const pairs=Rights.PAIRS,archive=root.PVT_RAVE_CAMPAIGN_LEDGER,record=root.PVT_RAVE_FILM_RECORD;
    const rights=Array.isArray(pairs)&&pairs.length===3&&pairs.every(([kind,code])=>
      archive?.durable?.(kind)===true&&record?.find?.(code)?.kind===kind);
    const canon=witnessed();
    if(!canon)return Tuning.activate();
    return Tuning.activate({
      decision,
      proof:{singleWriter:canon,recoveryFenced:canon,regionalWriter:canon,paidRights:rights,
        mediaFence:canon&&typeof root.PVT_RAVE_CENTRAL_MEDIA?.validate==='function',
        placementBound,naturalCompletion:naturalBound},
      allowOrigin:witnessed,Build:root.PVT_RAVE_BUILD,Campaign:root.PVT_RAVE_CAMPAIGN,
      Operations:root.PVT_RAVE_OPERATIONS
    });
  }
  const release=()=>activation().release;
  return Object.freeze({reservation,admit,confirm,follow,release,activation,boardStatus:()=>deniedBoard});
}
module.exports=Object.freeze({create});

return module.exports;
})({exports:{}}).create({root,Tuning:Tuning,decision:centralConfig.decision,Rights});
  function certificate(){
    const p=originPilot.release();
    return p?.v===1&&p.approved===true&&p.singleWriter===true&&p.recoveryFenced===true&&p.regionalWriter===true&&
      typeof p.eligible==='function'&&typeof p.terms==='function'?p:null;
  }
  function certified(profile,scope){
    const p=certificate();
    if(!p)return null;
    try{
      const s=scopeFor(profile,scope);
      return p.eligible({...s,night:profile.campaign.night,revision:profile.campaign.revision})===true?p:null;
    }catch{return null;}
  }
  function terms(profile,c,{hasOpening=false}={}){
    const festival=c.festivalPurchase===true&&profile.run?.operations?.festival===true&&profile.run.operations.started===true;
    const p=hasOpening&&!festival?null:certified(profile,c);
    const offers=Object.create(null);
    if(!p||!(c.preOpening||festival)||!c.writable||c.closed||c.busy||c.frozen||!c.local||!c.dock)return offers;
    const cash=profile.campaign?.play?.mode==='sandbox'&&profile.ledger.sandbox===true?Infinity:profile.ledger.cash;
    const details=p.terms({slot:c.slot,map:c.map,campaign:c.campaign,revision:profile.campaign.revision,
      night:profile.campaign.night,cash,tier:c.tier,openingNotStarted:c.preOpening===true,festivalActive:festival,
      fuelMl:c.fuelMl,setupFuelCents:c.setupFuelCents,constructionReserve:c.constructionReserve});
    for(const [kind,id] of Rights.PAIRS){
      const q=details?.[id];
      if(record().find(id)?.kind===kind&&q?.allowed===true&&Number.isSafeInteger(q.price)&&q.price>0&&
         Number.isSafeInteger(q.reserve)&&q.reserve>=0&&(cash===Infinity||Number.isSafeInteger(cash)&&cash-q.price>=q.reserve))offers[id]={allowed:true,price:q.price,reserve:q.reserve};
    }
    return offers;
  }
  function attachToLease({Storage,storage,key,slot,map,mode,owns,recovery,metadata}){
    check(Storage?.inspect&&Storage?.bind,'Sessão sem o escritor canônico.');
    const primary=parse(storage.getItem(key)),copy=parse(storage.getItem(key+Storage.side));
    const identified={slot,map,mode,campaign:primary?.campaign?.id};
    const candidate=originPilot.admit({Storage,storage,key,identified,owns,recovery,metadata});
    if(!traced(primary)&&!traced(copy?.profile)&&!candidate&&!certified(primary,identified))return null;
    check(!recovery,'Uma cópia FPV ou de destino não pode substituir a principal.');
    scopeFor(primary,identified);
    copyConsistent(primary,copy,key,identified);
    // This adapter is the only one authorized to pass an FPV envelope to
    // the existing Storage.bind. Do not handle setItem or a second ledger here.
    const scopedStore={
      side:Storage.side,inspect:(...args)=>Storage.inspect(...args),
      bind(input,...args){
        verifiedAdapters.add(input);
        try{return Storage.bind(input,...args);}finally{verifiedAdapters.delete(input);}
      }
    };
    const journal=Adapter.bindExisting({Storage:scopedStore,storage,key,slot,owns,
      verify:(p,s)=>read(p,{...s,map,mode})});
    let last;
    return Object.freeze({...journal,
      read(){const raw=journal.read();last=JSON.parse(raw);originPilot.confirm(candidate,journal,raw);return raw;},
      write(v,kind){
        check(last,"Leia a principal protegida antes de gravar.");
        progressGuard(last,v,identified);
        const info=journal.write(v,kind);last=clone(v);originPilot.follow(candidate,journal,v,info);return info;
      }
    });
  }
  function paidRows(profile){
    const table=new Map(Rights.PAIRS.map(([kind,id])=>[id,kind]));
    return profile.ledger.receipts.filter(r=>table.get(r.id)===r.kind)
      .map(({id,kind,amount})=>({id,kind,amount})).sort((a,b)=>a.id.localeCompare(b.id));
  }
  function economicFingerprint(profile,c){
    const v=read(profile,c);
    return json([paidRows(profile),v.film]);
  }
  function opening(checkpoint,current,c){
    const target=Rights.rewind(checkpoint,current,{Tycoon:root.PVT_RAVE_TYCOON,
      Campaign:root.PVT_RAVE_CAMPAIGN,Ledger:wallet(),Archive:archive(),Record:record(),context:c}).profile;
    check(creditStamp(target)===creditStamp(current),'A abertura não contém o estado atual do crédito.');
    check(economicFingerprint(target,c)===economicFingerprint(current,c),
      'A abertura anterior não contém os drones ou a filmagem atuais. Sua partida salva continua disponível.');
    return root.PVT_RAVE_CENTRAL_MEDIA?.onRewind(current,target)??target;
  }
  function propose(source,c,op){
    check(c.writable&&!c.frozen&&!c.closed&&!c.busy&&operations.has(op?.type),'Film Maker indisponível nesta sessão.');
    const before=read(source,c);
    check(RecordScopeEquals(op,c)&&op.revision===(before.film?.revision??null),'A filmagem mudou. Reabra a oferta ou o controle.');
    const api={Record:record(),Archive:archive(),Ledger:wallet(),Work:root.PVT_RAVE_WORKSHOP,Build:root.PVT_RAVE_BUILD,context:c};
    if(op.type==='buy'||op.type==='equip'){
      if(op.type==='buy'&&c.festivalPurchase===true){
        const offer=terms(source,c)[op.drone],shown=c.quote?.[op.drone];
        check(offer?.allowed===true&&shown?.allowed===true&&offer.price===op.price&&shown.price===offer.price&&shown.reserve===offer.reserve,'Atualize a oferta da Central.');
      }
      check(c.local&&c.grounded,'Use o computador da Central com o drone no chão.');
      return Rights.prepareInstalled(source,api,op);
    }
    check(c.piloting===true&&typeof c.free==='function','Este piloto não controla a filmagem.');
    const profile=clone(source),book=wallet().create(profile.ledger);
    // Hydrating a live ledger may reorder receipt fields without changing any value.
    // Compare the same ledger representation on both sides, without rewriting the saved ledger.
    const ledgerBefore=json(book.exportProfile());
    const rights=Object.freeze({receipts:book.receipts,paid:book.paid});
    const result=record().prepare(c,rights,profile.campaign.film,op,profile.campaign.filmProjects);
    check(json(book.exportProfile())===ledgerBefore,'A edição da filmagem tentou mudar o caixa.');
    if(result.unchanged)return {status:'unchanged',profile:source,rights:before};
    const next=profile.campaign.revision+1;
    check(Number.isSafeInteger(next),'Revisão do perfil excedida.');
    Object.assign(profile.campaign,record().serialize(result.film));profile.campaign.revision=next;
    return {status:'edited',profile,rights:read(profile,c),event:result.event};
  }
  // Public information for the Central catalogue, never a purchase offer.
  function officeCatalog(op,constructionReserve){
    const spec=root.PVT_RAVE_BUILD?.table?.office,minFuelMl=root.PVT_RAVE_OPERATIONS?.PACKAGE;
    if(centralConfig.decision.fpv!==true||!spec||!Number.isSafeInteger(minFuelMl)||minFuelMl<=0)return null;
    const setup=root.PVT_RAVE_CAMPAIGN.setupQuote;
    const pack=setup({fuelUnits:0,capMl:minFuelMl}),quoted=setup(op);
    return {prices:Tuning.tuning.dronePricesR,minFuelMl,minNight:spec.night,minTier:spec.tier,
      reserve:Tuning.reserveFor(pack.cents,quoted.cents,constructionReserve)};
  }
  const RecordScopeEquals=(a,b)=>record().same(a,b);
  root.PVT_RAVE_FPV_PERSISTENCE=Object.freeze({traced,read,terms,attachToLease,opening,propose,officeCatalog,
    openCentral,pilotReservation:originPilot.reservation,boardStatus:originPilot.boardStatus,
    guardedAdapter:value=>verifiedAdapters.has(value),progressGuard,armStage,assertStageOuter,creditStamp});

})(globalThis);
