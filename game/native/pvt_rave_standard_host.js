/* A campanha compartilha a trava de Sessão. O endereço por si só nunca autoriza uma viagem. */
(function(root){
 'use strict';
 const U=root.PVT_RAVE_STANDARD_WORLDS,web=root.PVT_RAVE_STANDARD,maps=root.PVT_RAVE_STANDARD_MAPS,
   T=root.PVT_RAVE_TYCOON,Q=root.PVT_RAVE_BUSINESS;
 const here=U.active||U.rows[0],ROUTE='PVT_RAVE_ROUTE/1',GUARD='PVT_FRONTIER_RESCUE_BLOCK/1';
 const json=JSON.stringify,parse=JSON.parse;
 const FPV=root.PVT_RAVE_FPV_PERSISTENCE;
 const safeParse=raw=>{try{return parse(raw);}catch{return null;}};
 if(!FPV)throw Error('Carregue a proteção FPV antes do host da Campanha.');
 const check=(ok,reason='Não foi possível conferir esta partida. O progresso foi preservado.')=>{if(!ok)throw Error(reason);};
 const exact=(a,b)=>!!a&&!!b&&Object.keys(a).length===6&&Object.keys(b).length===6&&Object.keys(a).every(k=>a[k]===b[k]);
 const token=/^rave:[a-f0-9]{16}$/;
 function readProfile(v,mapId,id,slot){
   const play=modes.of(v);
   if(play&&(play.mode!=="career"||play.mapId!==mapId))return false;
   if(!U.byId(mapId)||!v?.campaign||v.campaign.id!==id||v.campaign.frontier!==undefined&&
      (v.campaign.frontier?.mapId!==mapId||v.campaign.frontier?.campaignId!==id))return false;
   const r=v.run,o=r?.operations;
   if(!r?.build||!o||!Array.isArray(v.gear)||!Array.isArray(v.subIds)||!Number.isSafeInteger(v.ledger?.cash)||v.ledger.cash<0||v.ledger.sandbox!==undefined)return false;
   const {paid}=root.PVT_RAVE_LEDGER.create(v.ledger),permit=paid(T.permit.kind,T.permit.price,T.permit.id);
   if(permit!==!!o.festival||!Q.generators.some(g=>g.watts===r.generatorWatts)||(o.pending&&!paid('fuel',o.pending.cents/100,o.pending.id)))return false;
   if(r.day&&(!Number.isInteger(r.day.ms)||r.day.ms<0||r.day.ms>=T.DAY||o.started||r.elapsedMs))return false;
   root.PVT_RAVE_OPERATIONS.create({...Q.options,market:true,...(permit?{festival:true,nightMs:T.CYCLE}:{}),
     fuelMl:r.fuelMl,generatorWatts:r.generatorWatts,resume:o});
   if(FPV.traced(v))FPV.read(v,{slot,map:mapId,campaign:id,mode:'career'});
   return true;
 }
 const journalKey=(key,i)=>key+'-standard-v1-'+i;
 function published(storage){
   const ports=new Map(),registry=U.rows.slice(1).map(row=>row.entry);
   for(const row of U.rows.slice(1)){
     ports.set(row.mapId,{probe(e){
       if(!exact(e,row.entry))return null;
       try{
         const stage=maps.prepare(e),model=stage?.model,r=model?.roads;
         return {...row.entry,
           assets:!!model?.rows?.length&&stage.regions().length===model.rows.length,
           terrain:typeof model?.floor==='function'&&typeof stage.terrain==='function',
           spawn:Number.isFinite(model?.spawn?.y)&&Number.isFinite(model?.spawn?.heading),
           routes:!!(r?.inLane?.length&&r.bay?.length&&r.toSite?.length&&r.fromSite?.length&&model.freight?.meters>0),
           runtime:!!(root.PVT_RAVE_MODE&&typeof root.PVT_ACTOR?.create==='function'&&root.PVT_RAVE_TRAFFIC&&root.PVT_RAVE_PLACE&&
             root.PVT_RAVE_SESSION&&root.PVT_RAVE_HUD&&root.PVT_RAVE_LIGHT_CUE&&typeof stage.mount==='function'),
           save:!!(root.PVT_RAVE_CAMPAIGN_RUNTIME?.acquire&&root.navigator?.locks?.request&&storage?.getItem&&storage?.setItem&&root.PVT_RAVE_STORAGE?.bind)};
       }catch(error){console.warn('Pacote indisponível',row.name,error.message);return null;}
     }});
   }
   return {ports,registry};
 }
 const modes=root.PVT_RAVE_PLAY_MODES;
 function playable(mapId,storage=root.localStorage){
   const row=U.byId(mapId);
   if(!row||U.isSuspended(mapId)||!root.PVT_RAVE_MODE||!root.PVT_RAVE_CAMPAIGN_RUNTIME?.acquire||
      !root.navigator?.locks?.request||!storage?.getItem||!storage?.setItem||!root.PVT_RAVE_STORAGE?.bind)return false;
   if(!row.entry)return row.mapId===modes.ORIGIN;
   const {ports,registry}=published(storage),record=registry.find(e=>exact(e,row.entry));
   const proof=record&&ports.get(mapId)?.probe(record);
   return !!proof&&Object.keys(record).every(k=>record[k]===proof[k])&&
     ["assets","terrain","spawn","routes","runtime","save"].every(k=>proof[k]===true);
 }
 function playMaps(){return U.rows.filter(({mapId})=>mapId===modes.ORIGIN).map(({mapId,name,biome})=>({mapId,name,biome,available:playable(mapId)}));}
 const sandboxLocal=(p,play)=>{
   const f=p?.campaign?.frontier;
   return f===undefined||!!f&&f.mapId===play.mapId&&f.campaignId===p.campaign.id&&
     f.show===null&&f.ending===null&&f.stayed===false;
 };
 function sandbox(base,play,initial){
   let owner=initial?.campaign?.id??null;
   function verify(v){
     check(base.owns()&&v?.format==="PVT_RAVE_PROFILE/1"&&v.campaign?.id&&
       (!owner||owner===v.campaign.id)&&modes.same(modes.of(v),play)&&sandboxLocal(v,play));
     return v;
   }
   return Object.freeze({...base,play,
     loadRaw(){const raw=base.loadRaw();if(raw!==null)owner=verify(parse(raw)).campaign.id;return raw;},
     write(v,kind){verify(v);const result=base.write(v,kind);owner=v.campaign.id;return result;},
     loadOpening(){
       const v=base.loadOpening();if(!v)return null;
       try{verify(v.profile);return v;}catch{return null;}
     },
     saveOpening(v){verify(v?.profile);return base.saveOpening(v);}
   });
 }
 function sandboxInspect(storage,key){
   const source=root.PVT_RAVE_STORAGE?.inspect(storage,key);
   if(!source?.profile)return null;
   let play;try{play=modes.of(source.profile);}catch{return null;}
   if(play?.mode!=="sandbox")return null;
   const world=U.byId(play.mapId);
   const unavailable=guarded(storage,key)||source.unavailable||!playable(play.mapId,storage)||
     !!world?.entry&&source.recoverable||!sandboxLocal(source.profile,play);
   return {...source,ok:!unavailable,unavailable,recoverable:!unavailable&&source.recoverable,mapId:play.mapId};
 }
 function connection(storage,key,owner){
   const get=k=>storage.getItem(k),read=()=>get(key),owns=()=>owner?.owns()===true;
   const side=k=>{check(k==='previous'||k==='opening');return key+'-'+k;};
   const journal=tx=>{const dest=U.byId(tx?.split(':')[2]);check(dest?.entry);return journalKey(key,dest.i);};
   const readCheckpoint=tx=>{const item=parse(get(journal(tx)));return item?.tx===tx?item:null;};
   const {ports,registry}=published(storage);
   const port={key,registry,read,owns,readCheckpoint,resolve:id=>ports.get(id),
     unused(id){
       const raw=read(),outer=parse(raw),p=outer?.format===ROUTE?outer.profile:outer;
       if(id===p?.campaign?.id)return false;
       for(const row of U.rows.slice(1)){
         const item=parse(get(journalKey(key,row.i)));
         if(item&&item.source!==raw){
           const r=parse(item.candidate).record;
           if(r.destinationId===id||r.originId===id)return false;
         }
       }
       return true;
     },
     canStore:(was,next)=>owns()&&read()===was&&typeof next==='string'&&!!next,
     readRescue:k=>get(side(k)),
     swapRescue(k,was,next,raw){
       const field=side(k);
       if(!owns()||read()!==raw||get(field)!==was)return false;
       if(next===null){
         if(was===null)return true;
         if(parse(was)?.format!==GUARD)return false;
         storage.removeItem(field);
       }else storage.setItem(field,next);
       return get(field)===next&&read()===raw;
     },
     checkpoint(packet){
       check(owns()&&read()===packet.source);
       const field=journal(packet.tx),record=parse(packet.candidate).record,from=parse(packet.source);
       check(record.tx===packet.tx&&exact(U.byId(record.entry.mapId)?.entry,record.entry));
       // Each step owns one outgoing checkpoint. An incoming witness cannot be replaced by a later step.
       check(record.entry.from===(from.format===ROUTE?from.record.entry.mapId:U.rows[0].mapId));
       const last=readCheckpoint(packet.tx);
       if(last){check(last.source===packet.source&&last.candidate===packet.candidate);return {...last,copies:packet.copies};}
       const value={tx:packet.tx,source:packet.source,candidate:packet.candidate};
       storage.setItem(field,json(value));
       const saved=readCheckpoint(packet.tx);check(owns()&&read()===packet.source&&saved?.candidate===packet.candidate&&saved?.source===packet.source);
       return {...saved,copies:packet.copies};
     },
     swap(was,next,mark){
       if(!owns()||read()!==was)return false;
       const prev=parse(was),candidate=parse(next);
       if(candidate.format!==ROUTE)return false;
       if(mark){
         const fence=parse(mark),proof=readCheckpoint(candidate.record.tx);
         if(fence?.format!==GUARD||fence.key!==key||fence.tx!==candidate.record.tx||!proof||
             proof.source!==was||proof.candidate!==next||get(side('previous'))!==mark||get(side('opening'))!==mark)return false;
       }else if(prev?.format!==ROUTE||json(prev.record)!==json(candidate.record)||
         candidate.profile.campaign.id!==prev.record.destinationId||candidate.profile.campaign.revision<=prev.profile.campaign.revision)return false;
       storage.setItem(key,next);
       return true;
     }
   };
   const scopedSlot=/^pvt-rave-profile-r14-v1-rave-([a-f0-9]{16})$/.exec(key);
   return web.connect({definition:U.definition,port,readProfile:(v,mapId,id)=>readProfile(v,mapId,id,
     scopedSlot?'rave:'+scopedSlot[1]:null)});
 }
 function guarded(storage,key){
   if(storage.getItem(journalKey(key,1))!==null)return true;
   for(const suffix of ['-opening','-previous']){
     try{const row=parse(storage.getItem(key+suffix));if(row?.format===GUARD||row?.profile?.format===ROUTE)return true;}catch{}
   }
   return false;
 }
 function inspect(storage,key,id){
   if(!token.test(id||''))return null;
   const isolated=sandboxInspect(storage,key);if(isolated)return isolated;
   const raw=storage.getItem(key);
   let v;try{v=parse(raw);}catch{}
   if(v?.format==='PVT_RAVE_PROFILE/1'&&(!guarded(storage,key)||v.campaign?.frontier?.mapId===U.rows[0].mapId))return null;
   if(v?.format!==ROUTE&&!guarded(storage,key))return null;
   const blocked={present:true,unavailable:true,recoverable:false,status:'destination',profile:null,savedAt:0};
   if(v?.format!==ROUTE)return blocked;
   const destination=v.record?.entry?.mapId;
   if(U.isSuspended(destination))return {...blocked,mapId:destination,status:'suspended'};
   const info=connection(storage,key,null).inspectRoute();
   if(!info?.ok||info.unavailable)return blocked;
   let copy;try{copy=parse(storage.getItem(key+'-previous'));}catch{}
   const valid=copy?.key===key&&copy?.v===1&&json(copy.profile)===raw&&Number.isSafeInteger(copy.at)&&copy.at>0;
   return {...info,present:true,recoverable:false,savedAt:valid?copy.at:0,saveKind:valid&&copy.kind==='manual'?'manual':'auto'};
 }
 function bind({storage,key,id,recovery,base,label,reservation}){
   const raw=storage.getItem(key),eligible=token.test(id||"");
   let first;try{first=parse(raw);}catch{}
   const rescue=safeParse(storage.getItem(key+'-previous'))?.profile;
   const paidCopy=FPV.traced(rescue?.format===ROUTE?rescue.profile:rescue);
   if((!first&&paidCopy)||recovery&&(paidCopy||FPV.traced(first?.format===ROUTE?first.profile:first)))
     throw Error('Sem principal FPV íntegra; não invente uma identidade nem recupere a cópia.');
   const routed=first?.format===ROUTE, selected=recovery?root.PVT_RAVE_STORAGE.inspect(storage,key).profile:
     routed?first.profile:first;
   const play=selected?modes.of(selected):raw===null&&!recovery?modes.read(reservation?.play):null;
   if(play){
     check(eligible&&play.mapId===here.mapId&&playable(play.mapId,storage),"Mapa ou modo indisponível. Nenhum save foi alterado.");
     if(raw===null&&!recovery)check(storage.getItem(key+"-previous")===null&&storage.getItem(key+"-opening")===null&&!guarded(storage,key));
     if(play.mode==="sandbox"){
       check(!routed&&!guarded(storage,key)&&(!recovery||!U.active)&&(!selected||sandboxLocal(selected,play)));
       return sandbox(base,play,selected);
     }
     check(routed||play.mapId===modes.ORIGIN);
   }
   if(!eligible||recovery){
     check(!U.active);
     if(eligible&&guarded(storage,key))throw Error('Esta campanha já registrou uma passagem. A abertura antiga continua bloqueada.');
     return base;
   }
   const dest=routed;
   if(dest)check(!U.isSuspended(first.record?.entry?.mapId),'Este mapa está temporariamente suspenso. Sua partida foi preservada.');
   if(!play&&!dest&&!first?.campaign?.frontier){check(!U.active);return base;}
   if(!dest){
     check(!U.active,'O mapa não corresponde a esta partida. Abra a campanha pelo menu.');
     if(guarded(storage,key)&&first?.campaign?.frontier?.mapId!==U.rows[0].mapId)throw Error('A gravação principal da etapa está incompleta.');
     if(raw!==null&&!first?.run?.build)return base;
   }
   const api=connection(storage,key,base);
   let envelope=raw,inner=dest?json(first.profile):raw,opened=null,progress=null,notice='',invalid=false;
   const active=()=>storage.getItem(key),owns=()=>!invalid&&base.owns();
   const valid=()=>check(owns()&&active()===envelope,'A campanha mudou. Reabra a partida pelo menu.');
   const open=()=>{
     const value=api.beforeScene();
     check(value?.ok&&value.mapId===here.mapId&&value.templateId===here.templateId&&
       value.status===(dest?'destination':'source'),'Não foi possível conferir a etapa no histórico desta partida.');
     if(dest)check(value.loadScene(root.PVT_RAVE_MESH)===maps.stage.model,'Terreno incompatível com a gravação.');
     valid();opened=value;progress=value.onOpen();check(progress?.ok);
   };
   if(dest)open();
   let info={at:0,kind:'auto',backup:false,recovered:false,label},copyStamp=storage.getItem(key+'-previous');
   if(dest)try{
     const saved=parse(copyStamp);
     if(saved?.key===key&&saved.v===1&&json(saved.profile)===raw&&Number.isSafeInteger(saved.at))
       info={...info,at:saved.at,kind:saved.kind,backup:true};
   }catch{}
   function duplicate(kind){
     const at=Date.now();let backup=false;
     try{
       const data=json({v:1,key,at,kind,profile:parse(envelope)});
       storage.setItem(key+'-previous',data);copyStamp=data;backup=true;
     }catch{}
     info={label,at,kind,backup,recovered:false};
   }
const stageRecord=dest?json(first.record):null;
   const stageScope=dest?{slot:id,map:here.mapId,campaign:first.record.destinationId,mode:'career'}:null;
   const sideKey=key+'-previous';
   const armed=dest&&FPV.armStage({profile:first.profile,copy:safeParse(copyStamp),key,scope:stageScope,recordRaw:stageRecord});
   function uncertainStage(committed){
     invalid=true;base.close();
     const error=Error('Confirmação da etapa incerta. Reabra a principal antes de tentar novamente.');
     error.code='FPV_COMMIT_UNCERTAIN';error.committed=committed===true;return error;
   }
   function writeStageFPV(v,kind,before,target){
     // opened.save is still the only primary commit. Its successful write
     // preserves the opaque route title; this code deals only with the copy.
     FPV.progressGuard(before,v,stageScope);
     const main=envelope,oldCopy=copyStamp,changed=target!==inner;
     const fence=json({v:1,key,barrier:true});
     let fenced=false,committed=false;
     try{
       if(changed&&(FPV.traced(before)||FPV.traced(v))&&copyStamp!==fence){
         valid();check(storage.getItem(sideKey)===copyStamp);
         storage.setItem(sideKey,fence);copyStamp=fence;fenced=true;
         valid();check(storage.getItem(sideKey)===copyStamp);
       }
       if(changed){
         const result=opened.save(v);
         check(result?.ok,result?.message||'Não foi possível guardar a etapa.');
         const stored=active();
         check(owns()&&stored!==main&&storage.getItem(sideKey)===copyStamp);
         FPV.assertStageOuter(stored,stageRecord,target,stageScope);
         envelope=stored;inner=target;committed=true;
       }
       duplicate(kind);
       check(owns()&&active()===envelope&&storage.getItem(sideKey)===copyStamp);
       info={...info,committed:committed||!changed,degraded:!info.backup,at:info.backup?info.at:0};
     }catch(error){
       let untouched=false;
       try{untouched=owns()&&active()===main&&storage.getItem(sideKey)===copyStamp;}catch{}
       if(!untouched||committed)throw uncertainStage(committed);
       if(fenced){
         try{
           if(oldCopy===null)storage.removeItem(sideKey);else storage.setItem(sideKey,oldCopy);
           if(storage.getItem(sideKey)===oldCopy)copyStamp=oldCopy;
         }catch{/* If the principal did not change, a surviving fence is safer than guessing recovery. */}
       }
       throw error;
     }
   }

   function write(v,kind='auto'){
     valid();check(modes.same(modes.of(v),play));
     const target=json(v),was=inner,before=was?parse(was):null;
     if(dest){
       check(v?.campaign?.id===first.record.destinationId&&storage.getItem(key+'-previous')===copyStamp);
       if(armed)writeStageFPV(v,kind,before,target);
       else{
       check(!FPV.traced(v),'A etapa não foi aberta com o guard FPV.');
       if(was!==target){
         const result=opened.save(v);
         if(!result.ok){
           if(active()!==envelope){invalid=true;base.close();}
           throw Error(result.message||'Falha ao salvar a etapa. Confira a partida antes de continuar.');
         }
         envelope=active();inner=target;
       }
       duplicate(kind);
       }
     }else{
       base.write(v,kind);envelope=active();inner=target;
     }
     // A vitória só passa a existir depois de guardar a prova na gravação principal.
     try{
     if(!opened&&v.run.build&&v.run.operations)open();
     else if(opened&&v.campaign.frontier?.ending&&!before?.campaign?.frontier?.ending){
       const state=opened.afterSave();check(state?.ok);progress=state;
       notice=state.campaignWon?(state.announce?state.message:''):U.isSuspended(U.rows[here.i+1]?.mapId)?
         'Etapa vencida! O próximo mapa está suspenso. Sua festa continua aqui.':
         'Etapa vencida! Abra a campanha na pausa para escolher o próximo destino.';
     }
     }catch(error){
       if(armed&&info.committed||!dest&&base.fpvGuarded?.()&&base.saveInfo()?.committed)throw uncertainStage(true);
       throw error;
     }
     return dest?info:base.saveInfo?.();
   }
   const campaign={
     consume(){const s=notice;notice='';return s;},
     state(){return progress;},
     preview(){
       valid();check(opened&&progress?.mapWon&&!progress.campaignWon,'O objetivo desta etapa ainda não foi gravado.');
       if(U.isSuspended(U.rows[here.i+1]?.mapId))return {preview:{ok:false,message:'O próximo mapa está temporariamente suspenso. Sua festa continua aqui.'}};
       const destination=root.crypto.randomUUID().replaceAll('-','').slice(0,20);
       const journey=opened.passage(destination);
       if(!journey.preview?.ok)return {preview:journey.preview};
       const expected=journey.preview;
       return {preview:expected,stay:()=>journey.stay(),async confirm(){
         valid();
         check(!U.isSuspended(expected.mapId),'O próximo mapa está suspenso. Sua festa continua aqui.');
         const result=await journey.confirm(expected.tx,expected.action);
         if(result?.ok&&result.status==='destination'&&result.mapId===expected.mapId){
           invalid=true;base.close();return result;
         }
         if(active()!==envelope){invalid=true;base.close();}
         throw Error(result?.message||'Não foi possível confirmar a viagem. Confira a campanha no menu.');
       }};
     }
   };
   return Object.freeze({...base,owns,play,standard:Object.freeze(campaign),
     fpvGuarded(){return dest?armed&&owns():base.fpvGuarded?.()===true;},
     openingRaw(){valid();return base.openingRaw();},
     fpvPriorOpeningBarrier(raw){
       valid();const mark=safeParse(raw);
       return !!(dest&&armed&&mark?.format===GUARD&&mark.key===key&&mark.tx===first.record.tx&&base.openingRaw()===raw);
     },
     loadRaw(){
       valid();
       if(dest)return inner;
       const value=base.loadRaw();
       if(value!==null&&!opened){
         const current=parse(value);
         if(current?.run?.build&&current.run.operations&&
            (play?.mode==='career'||current.campaign?.frontier))open();
       }
       return value;
     },
     activeRaw(){valid();return inner;},readActive(){valid();return parse(inner);},
     saveInfo(){return dest?{...info}:base.saveInfo?.();},write,
     loadOpening(){
       valid();const v=base.loadOpening();
       if(v?.format===GUARD||dest&&v?.id!==first.record.destinationId)return null;
       return v;
     },
     saveOpening(v){valid();if(dest)check(v.id===first.record.destinationId);
      if(armed)check(v?.v===1&&v.profile.campaign.id===v.id&&v.profile.campaign.night===v.night&&json(v.profile)===inner);
      return base.saveOpening(v);}
   });
 }
 let reserved=null,claimed=false;
 function claim(){check(!claimed&&reserved?.owns());claimed=true;return reserved;}
 if(U.active){
   const native=root.PVT_MAPS;
   root.PVT_MAPS=Object.freeze({...native,async bootstrap(...args){
     try{
       reserved=await root.PVT_RAVE_CAMPAIGN_RUNTIME.acquire();
       check(reserved,'Esta campanha já está aberta em outra janela.');
       root.addEventListener('pagehide',()=>{if(!claimed)reserved.close();},{once:true});
       return await native.bootstrap(...args);
     }catch(error){
       reserved?.close();
       const el=root.document.createElement('main');
       el.style.cssText='position:fixed;inset:0;z-index:2147483646;display:grid;place-content:center;gap:20px;color:#ecf6f4;background:#07131a;font:18px system-ui;padding:25px';
       el.textContent=error.message||'Não foi possível carregar esta etapa.';
       const link=root.document.createElement('a');link.href=root.PVT_RAVE_CAMPAIGN_RUNTIME.slotUrl();link.textContent='Voltar às partidas';link.style.color='#96ead4';
       el.append(link);root.document.body.append(el);throw error;
     }
   }});
 }
 root.PVT_RAVE_STANDARD_HOST=Object.freeze({inspect,bind,claim,here,playable,playMaps,rules:root.PVT_RAVE_FRONTIER,stage:maps.stage});
})(globalThis);
