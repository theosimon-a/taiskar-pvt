/* Isolated campaign profile and single-writer lease, no audio or game rules. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_CAMPAIGN_RUNTIME=api;
})(globalThis,root=>{
 'use strict';
  const params=new URLSearchParams(root.location?.search||'');
  const SLOT=/^[a-f0-9]{16}$/;
  const ID=/^(rave|festival):(base|[a-f0-9]{16})$/;
  const PREFIX='pvt-rave-profile-r14-v1';
  const INDEX='pvt-rave-festival-r14-index';
  const RESERVE='pvt-rave-r14-slot:';
  const LIMIT=6,RESERVATION_TTL=30*60*1000;
  const mode=params.get('mode')||'';
  const festival=mode==='festival';
  const rawSlot=params.get('festivalRun')||'';
  const menu=params.get('menu')==='1';
  const requested=params.get('raveSlot');
  const match=requested===null?null:ID.exec(requested);
  const explicit=requested!==null;
  const slot=explicit?match?.[2]||'invalid':festival&&SLOT.test(rawSlot)?rawSlot:'base';
  // A malformed URL never aliases the original profile, DB or writer lease.
  const unique=['mode','menu','festivalRun','raveSlot','recuperar'].every(k=>params.getAll(k).length<=1);
  const invalid=!unique||!!(mode&&mode!=='festival'&&mode!=='rave')||
    (params.has('menu')&&!menu)||menu&&(explicit||params.has('mode')||params.has('festivalRun'))||
    (params.has('recuperar')&&(!explicit||params.get('recuperar')!=='1'))||
    (params.has('festivalRun')&&(!festival||!SLOT.test(rawSlot)))||
    explicit&&(!match||match[1]!== (festival?'festival':'rave')||festival&&rawSlot!==(slot==='base'?'':slot));
  const selected=explicit&&!invalid?requested:null;
  const idFor=(m,n)=>m+':'+n;
  const suffixFor=(m,n)=>m==='festival'?'-festival'+(n==='base'?'':'-'+n):(n==='base'?'':'-rave-'+n);
  const suffix=invalid?'-invalid':menu?'-menu':suffixFor(festival?'festival':'rave',slot);
  const ACTIVE=PREFIX+suffix,LEGACY=null,DB='taiskar-rave-campaign-r14-v1'+suffix,TABLE='nightArchive';
  const recognized=value=>value==='base'||typeof value==='string'&&SLOT.test(value);
  function festivalSlots(storage=root.localStorage){
   try{
    const head=storage?.getItem(INDEX),parent=storage?.getItem(INDEX+':'+slot);
    return {current:slot,head:recognized(head)?head:'base',parent:recognized(parent)&&parent!==slot?parent:null};
   }catch(_){return {current:slot,head:'base',parent:null};}
  }
  const keyFor=(m,n)=>PREFIX+suffixFor(m,n);
  const parse=raw=>{try{return JSON.parse(raw)}catch(_){return null;}};
  const freshReservation=raw=>{
   const at=parse(raw)?.at;
   return Number.isSafeInteger(at)&&at>0&&at<=Date.now()&&Date.now()-at<=RESERVATION_TTL;
  };
  const SAVE=root.PVT_RAVE_STORAGE,FPV=root.PVT_RAVE_FPV_PERSISTENCE;
  if(!SAVE||!FPV)throw Error('Proteção de gravação ausente.');
  const recovery=selected&&params.get('recuperar')==='1'&&params.getAll('recuperar').length===1;
  const slotLabel=(n,metadata)=>n==='base'?'Partida original':Number.isSafeInteger(metadata?.number)&&metadata.number>0?
    'Partida '+String(metadata.number).padStart(2,'0'):'Partida '+n.slice(-6).toUpperCase();
  const playModes=root.PVT_RAVE_PLAY_MODES;
  const playOf=p=>{try{return playModes.of(p);}catch{return null;}};
  function listSlots(storage=root.localStorage){
   if(!storage)return [];
   const found=new Set(['rave:base','festival:base']);
   // Enumerate exact profile keys only. Ignore openings, unrelated profiles
   // and pointers to cold starts that have not produced a playable save.
   for(let i=0;i<storage.length;i++){
    const m=/^pvt-rave-profile-r14-v1-(rave|festival)-([a-f0-9]{16})(?:-previous)?$/.exec(storage.key(i)||'');
    if(m)found.add(idFor(m[1],m[2]));
   }
   // A minimal Storage-compatible adapter might not implement enumeration.
   let n=festivalSlots(storage).head;
   while(recognized(n)&&!found.has(idFor('festival',n))){
    found.add(idFor('festival',n));n=storage.getItem(INDEX+':'+n);
   }
   const out=[];
   for(const id of found){
    const [,m,n]=ID.exec(id),key=keyFor(m,n),raw=storage.getItem(key);
    const check=root.PVT_RAVE_STANDARD_HOST?.inspect(storage,key,id)??SAVE?.inspect(storage,key);
    if(raw===null&&!check?.present)continue;
    const p=check?.profile??parse(raw);
    const metadata=parse(storage.getItem(RESERVE+id));
    const unavailable=check?.unavailable??!(p&&p.format==='PVT_RAVE_PROFILE/1'&&p.run&&p.ledger&&
      Array.isArray(p.ledger.receipts)&&Number.isSafeInteger(p.ledger.cash)&&(p.ledger.cash>=0||p.ledger.sandbox===true&&p.campaign?.play?.mode==='sandbox'));
    let night=null,venue=null,cash=null;
    if(!unavailable){
     const period=m==='festival'?root.PVT_RAVE_TYCOON?.PERIOD||960000:root.PVT_RAVE_TYCOON?.CYCLE||1600000;
     const elapsed=p.run.elapsedMs;
     night=m==='festival'?(Number.isSafeInteger(elapsed)&&elapsed>=0?Math.min(1000000,1+Math.floor(elapsed/period)):null):
       (Number.isSafeInteger(p.campaign?.night)&&p.campaign.night>0?p.campaign.night:1);
     if(m==='rave'&&p.run.operations?.festival&&night!==null&&Number.isSafeInteger(elapsed))
       night=Math.min(1000000,night+Math.floor(elapsed/period));
     cash=p.ledger.cash;
     try {
      const ownership=(kind,price)=>p.ledger.receipts.some(r=>r?.kind===kind&&r.type==='charge'&&r.amount===-price&&
       !p.ledger.receipts.some(x=>x?.type==='refund'&&x.kind===kind&&x.id===r.id));
      venue=root.PVT_RAVE_WORKSHOP?.plot(ownership)?.name||'Clareira';
     }catch(_){venue=null;}
    }
    const region=root.PVT_RAVE_STANDARD_WORLDS?.byId(check?.mapId);
    if(region&&!unavailable)venue=region.name+' · '+(venue||'Rave');
    const label=slotLabel(n,metadata);
    out.push({revision:Number.isSafeInteger(p?.campaign?.revision)&&p.campaign.revision>=0?p.campaign.revision:null,
      status:check?.status,recoverable:!!check?.recoverable,savedAt:check?.savedAt||0,saveKind:check?.saveKind,
      id,mode:m,playMode:playOf(p)?.mode??null,mapId:playOf(p)?.mapId??check?.mapId??null,continuous:m==='festival'||!!p?.run?.operations?.festival,day:p?.run?.day&&root.PVT_RAVE_TYCOON?.dayClock?.(p.run.day.ms),night,venue,cash,unavailable,label,tycoon:!!p?.run?.build,legacy:n==='base',createdAt:Number(metadata?.at)||0});
   }
   return out.sort((a,b)=>Number(b.legacy)-Number(a.legacy)||(a.mode===b.mode?b.createdAt-a.createdAt||(b.night||0)-(a.night||0):a.mode==='rave'?-1:1));
  }
  function newSlot(m,{storage=root.localStorage,locks=root.navigator?.locks,crypto=root.crypto,play}={}){
   if(m!=='rave'||!storage||typeof locks?.request!=='function'||
      typeof crypto?.randomUUID!=='function')throw Error('Não foi possível iniciar a nova festa.');
   return locks.request(RESERVE+'create',{mode:'exclusive',ifAvailable:true},lock=>{
    if(!lock)throw Error('Outra janela está criando uma festa. Tente de novo.');
    const selectedPlay=playModes.read(play);
    if(selectedPlay&&(selectedPlay.mode==='career'&&selectedPlay.mapId!==playModes.ORIGIN||
       !root.PVT_RAVE_STANDARD_HOST?.playable(selectedPlay.mapId,storage)))throw Error('Este mapa ainda está indisponível.');
    const usedNumbers=new Set();let count=0;
    const prefix=RESERVE+m+':',known=new Set();
    for(let i=0;i<storage.length;i++){
     const key=storage.key(i)||'';
     // Count reservations and previously imported slots once, even without optional metadata.
     const n=key.startsWith(prefix)?key.slice(prefix.length):
       /^pvt-rave-profile-r14-v1-rave-([a-f0-9]{16})(?:-previous)?$/.exec(key)?.[1];
     if(!n||!SLOT.test(n)||known.has(n))continue;
     known.add(n);
     const raw=storage.getItem(prefix+n),save=storage.getItem(keyFor(m,n));
     if(save===null&&storage.getItem(keyFor(m,n)+'-previous')===null&&!freshReservation(raw))continue;
     // Keep all Classic numbers taken, but let even a full R29 library
     // start its first Tycoon. Pending reservations always take a place.
     const meta=parse(raw),older=save!==null&&!meta?.tycoon?parse(save):null;
     if(older?.format!=='PVT_RAVE_PROFILE/1'||!older.run||older.run.build!==undefined)count++;
     const number=meta?.number;
     if(Number.isSafeInteger(number)&&number>0)usedNumbers.add(number);
    }
    if(count>=LIMIT)throw Error('Limite de '+LIMIT+' partidas Tycoon. Nenhum save foi sobrescrito.');
    let id=null,n=null;
    for(let i=0;i<6;i++){
     n=crypto.randomUUID().replace(/-/g,'').slice(0,16);
     id=idFor(m,n);
     if(SLOT.test(n)&&storage.getItem(RESERVE+id)===null&&storage.getItem(keyFor(m,n))===null&&
        storage.getItem(keyFor(m,n)+'-previous')===null&&
        (m!=='festival'||storage.getItem(INDEX+':'+n)===null))break;
     id=null;
    }
    if(!id)throw Error('Não foi possível criar a partida. Nenhuma partida salva foi substituída.');
    let number=1;while(usedNumbers.has(number))number++;
    const centralPilot=FPV.pilotReservation(selectedPlay);
    storage.setItem(RESERVE+id,JSON.stringify({at:Date.now(),number,tycoon:true,...(selectedPlay?{play:selectedPlay}:{}),
      ...(centralPilot?{centralPilot}:{})}));
    return id;
   });
  }
  function slotUrl(id=null,href=root.location?.href){
   const url=new URL(href);
   for(const k of ['mode','menu','raveSlot','festivalRun','recuperar','encerrado','carregar','videoSeguro'])url.searchParams.delete(k);
   const worlds=root.PVT_RAVE_STANDARD_WORLDS;
   if(worlds){
     let row=worlds.rows[0];
     if(id&&/^rave:[a-f0-9]{16}$/.test(id)){
       const parts=ID.exec(id),key=keyFor(parts[1],parts[2]),storage=root.localStorage;
       const authority=root.PVT_RAVE_STANDARD_HOST;
       const dest=authority?.inspect(storage,key,id);
       if(dest?.ok&&!dest.unavailable)row=worlds.byId(dest.mapId);
       else if(dest)throw Error("O mapa da partida está indisponível. A gravação está preservada.");
       else if(storage.getItem(key)===null){
         const raw=storage.getItem(RESERVE+id),meta=parse(raw);
         if(freshReservation(raw)&&meta?.play!==undefined){
           const play=playModes.read(meta.play);
           if(!authority?.playable(play.mapId,storage))throw Error("O mapa escolhido não está disponível.");
           row=worlds.byId(play.mapId);
         }
       }
     }
     url.searchParams.set("map",row.mapId);url.searchParams.set("template",row.templateId);
   }
   if(id===null){url.searchParams.set('menu','1');return url.href;}
   const m=ID.exec(id);
   if(!m)throw Error('Partida inválida.');
   url.searchParams.set('raveSlot',id);
   if(m[1]==='festival'){
    url.searchParams.set('mode','festival');
    if(m[2]!=='base')url.searchParams.set('festivalRun',m[2]);
   }
   return url.href;
  }
  function memoryWriter(){
   let own=true;
   return Object.freeze({owns:()=>own,loadRaw:()=>null,activeRaw:()=>null,
    write(){throw Error('O menu não pode gravar partidas.');},close(){own=false;}});
  }
  const OPEN=ACTIVE+'-opening';
 function openArchive(indexedDB){
  return new Promise((resolve,reject)=>{
   if(typeof indexedDB?.open!=='function'){reject(Error('Não foi possível acessar o diário da campanha.'));return;}
   let abandoned=false;
   const req=indexedDB.open(DB,1);
   req.onupgradeneeded=()=>{
    if(!req.result.objectStoreNames.contains(TABLE))req.result.createObjectStore(TABLE);
   };
   req.onblocked=()=>{abandoned=true;reject(Error('O diário está aberto em outra janela. Feche-a e tente novamente.'));};
   req.onerror=()=>reject(req.error||Error('Não foi possível abrir o diário local.'));
   req.onsuccess=()=>{
    const db=req.result;
    if(abandoned){db.close();return;}
    db.onversionchange=()=>db.close();
    resolve(db);
   };
  });
 }
 async function acquire({locks=root.navigator?.locks,storage=root.localStorage,indexedDB=root.indexedDB,archive=root.PVT_RAVE_CAMPAIGN_LEDGER}={}){
  if(menu&&!invalid)return memoryWriter();
  if(invalid)throw Error('Endereço de partida inválido. Abra pelo menu.');
  if(typeof locks?.request!=='function'||!storage)throw Error('Feche o jogo e abra pelo iniciador.');
  return new Promise((resolve,reject)=>{
   try{
    locks.request(ACTIVE,{mode:'exclusive',ifAvailable:true},lock=>{
     if(!lock){resolve(null);return;}
     // Selecting a saved slot cannot conjure a fresh profile if its save is
     // missing. Only an explicit reservation made by Novo Jogo can start it.
     if(selected&&!recovery&&storage.getItem(ACTIVE)===null&&
         (slot==='base'||!freshReservation(storage.getItem(RESERVE+selected)))){
      reject(Error('Esta partida não está disponível. Nenhum save foi alterado.'));return;
     }
     let owned=true,db=null,opening=null;
     const host=root.PVT_RAVE_STANDARD_HOST;
     let journal=null,fpv=null,qualifyFreshMedia=null;
     const label=slotLabel(slot,selected?parse(storage.getItem(RESERVE+selected)):null);
     const assertOwner=()=>{if(!owned||fpv&&!fpv.usable())throw Error('Não foi possível salvar. Reabra o jogo.');};
     return new Promise(release=>{
      const close=()=>{if(!owned)return;owned=false;try{db?.close();}finally{release();}};
      const guarded=work=>{try{return work();}catch(e){if(fpv&&!fpv.usable())close();throw e;}};
      const canon=()=>{assertOwner();if(!journal)throw Error('A etapa usa o escritor regional.');return journal;};
      const writer=Object.freeze({
       owns:()=>owned&&(!fpv||fpv.usable()),
       fpvGuarded:()=>!!fpv&&owned&&fpv.usable(),
       loadRaw(){return guarded(()=>canon().read());},
       saveInfo(){const info=journal?.info();return info&&{...info,label};},
       activeRaw(){canon();return fpv?guarded(()=>fpv.activeRaw()):storage.getItem(ACTIVE);},
       readActive(){const raw=this.activeRaw();return raw===null?null:JSON.parse(raw);},
       write(value,kind){return guarded(()=>{
        const info=canon().write(value,kind);
        // A failed ordinary write never reaches the handoff.
        const qualify=qualifyFreshMedia;qualifyFreshMedia=null;
        if(qualify)qualify(value);
        return info;
       });},
       openingRaw(){assertOwner();return storage.getItem(OPEN);},
       loadOpening(){const raw=this.openingRaw();return raw?JSON.parse(raw):null;},
        saveOpening(v){
         assertOwner();
         if(fpv&&(!v?.profile||v.v!==1||v.profile.campaign.id!==v.id||v.profile.campaign.night!==v.night||JSON.stringify(v.profile)!==fpv.activeRaw()))
           throw Error('O ponto de abertura não é o da principal confirmada.');
         storage.setItem(OPEN,JSON.stringify(v));
        },
        forkFestival(next){
         assertOwner();
         if(!festival||!SLOT.test(next)||next===slot||storage.getItem(INDEX+':'+next)!==null||
            storage.getItem('pvt-rave-profile-r14-v1-festival-'+next)!==null||storage.getItem(ACTIVE)===null)
          throw Error('Não foi possível guardar o Festival anterior.');
         // Publish a pointer only. The current slot, its ledger and the map are not overwritten.
         storage.setItem(INDEX+':'+next,slot);
         storage.setItem(INDEX,next);
         return next;
        },
        async exclusive(work){assertOwner();return work();},
       async appendArchive(row){
        assertOwner();
        if(typeof archive?.appendIndexedArchive!=='function')throw Error('Arquivador de campanha indisponível.');
        if(!db){
         opening??=openArchive(indexedDB);
         try{
          const opened=await opening;
          if(!owned){opened.close();assertOwner();}
          db=opened;
         }finally{opening=null;}
        }
        assertOwner();
        try{return await archive.appendIndexedArchive(db,row,TABLE);}
        catch(error){db.close();db=null;throw error;}
       },
       close
      });
      try{
        const rawReservation=selected?storage.getItem(RESERVE+selected):null;
        const reservation=!recovery&&storage.getItem(ACTIVE)===null&&freshReservation(rawReservation)?parse(rawReservation):null;
        const session=host?.bind({storage,key:ACTIVE,id:selected,recovery,base:writer,label,reservation})??writer;
        if(!host?.stage||session.play?.mode==='sandbox'){
          const media={Storage:SAVE,storage,key:ACTIVE,slot:selected,map:session.play?.mapId??host?.here?.mapId,
            mode:session.play?.mode,owns:()=>owned,recovery,metadata:parse(rawReservation)};
          fpv=FPV.attachToLease(media);
          journal=fpv??SAVE.bind(storage,ACTIVE,recovery);
          const marker=reservation&&FPV.pilotReservation(session.play);
          if(!fpv&&typeof marker==='string'&&reservation.centralPilot===marker){
            const ordinary=journal;
            qualifyFreshMedia=value=>{
              // This is the original ACTIVE lease; swapping readers does not write the profile again.
              try{
                if(!owned||fpv||journal!==ordinary||storage.getItem(RESERVE+selected)!==rawReservation)return;
                const raw=JSON.stringify(value);
                if(storage.getItem(ACTIVE)!==raw)return;
                const guarded=FPV.attachToLease(media);
                if(!guarded||guarded.read()!==raw||guarded.activeRaw()!==raw||!guarded.usable()||!owned)return;
                journal=fpv=guarded;
              }catch{/* The ordinary commit succeeded. Keep media closed; reread normally on Continue. */}
            };
          }
        }
        resolve(session);
      }catch(error){writer.close();reject(error);}
     });
    }).catch(reject);
   }catch(error){reject(error);}
  });
 }
 return Object.freeze({ACTIVE,LEGACY,DB,TABLE,menu:menu&&!invalid,selected,invalid,festival,festivalSlots,listSlots,newSlot,slotUrl,acquire});
});
