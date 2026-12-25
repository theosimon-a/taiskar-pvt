/* Read-only inspection + one recoverable snapshot for the R14 writer.
 * The canonical, single-key localStorage commit remains readable by R30.
 * No migration on listing, no ledger writes, no new campaign schema. */
(function(root){
  'use strict';
  const side='-previous',format='PVT_RAVE_PROFILE/1',FPV=()=>root.PVT_RAVE_FPV_PERSISTENCE;
  const parse=raw=>{try{return JSON.parse(raw);}catch{return null;}};
  const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  function classify(p,deep=false){
    if(!object(p))return 'damaged';
    if(p.format==='PVT_RAVE_ROUTE/1')return 'destination';
    if(p.format!==format||p.campaign&&p.campaign.version!==1||
      p.run?.build!=null&&p.run.build.v!==1||p.ledger?.version>2)return 'incompatible';
    if(!object(p.run)||!object(p.ledger)||!Array.isArray(p.gear)||!Array.isArray(p.subIds)||
       !Array.isArray(p.ledger.receipts)||!Number.isSafeInteger(p.ledger.cash)||(p.ledger.cash<0&&!(p.ledger.sandbox===true&&p.campaign?.play?.mode==='sandbox'))||
       (p.ledger.sandbox!==undefined&&(p.ledger.sandbox!==true||p.campaign?.play?.mode!=='sandbox'))||
       !Number.isSafeInteger(p.run.fuelMl)||p.run.fuelMl<0||p.run.fuelMl>60000||
       !Number.isSafeInteger(p.run.elapsedMs)||p.run.elapsedMs<0)return 'damaged';
    try{root.PVT_RAVE_PLAY_MODES?.of(p);}catch{return "incompatible";}
    if(deep)try{
      if(p.campaign!==undefined)root.PVT_RAVE_CAMPAIGN?.checkpoint(p);
      root.PVT_RAVE_LEDGER?.create(p.ledger);
      if(p.campaign)root.PVT_RAVE_CAMPAIGN_LEDGER?.totals(p);
    }catch{return 'damaged';}
    return 'ok';
  }
  function inspect(storage,key){
    const raw=storage.getItem(key),copyRaw=storage.getItem(key+side),p=parse(raw),copy=parse(copyRaw);
    const present=raw!==null||copyRaw!==null;
    const status=classify(p,true),backup=copy?.v===1&&copy.key===key&&copy.barrier!==true?copy.profile:null;
    // Never downgrade an unknown version, nor offer a different campaign as recovery.
    const trace=x=>FPV().traced(x?.format==='PVT_RAVE_ROUTE/1'?x.profile:x);
    const fpvCopyOnly=!trace(p)&&trace(backup),fpvProtected=trace(p)||fpvCopyOnly;
    const recoverable=status==='damaged'&&!fpvProtected&&!p?.campaign?.frontier&&!!backup&&!backup.campaign?.frontier&&classify(backup,true)==='ok'&&
      (!p?.campaign?.id||p.campaign.id===backup.campaign?.id)&&
      (root.PVT_RAVE_PLAY_MODES?.matchesBackup(p,backup)??true);
    const profile=recoverable?backup:p;
    const same=!!backup&&!!profile?.campaign&&profile.campaign.id===backup.campaign?.id&&
      profile.campaign.night===backup.campaign.night&&profile.campaign.revision===backup.campaign.revision&&
      (recoverable||raw===JSON.stringify(backup));
    const savedAt=same&&Number.isSafeInteger(copy.at)&&copy.at>0&&copy.at<=Date.now()+60000?copy.at:0;
    return {raw,present,profile,recoverable,status,fpvProtected,unavailable:fpvCopyOnly||status!=='ok'&&!recoverable,
      savedAt,saveKind:savedAt&&copy.kind==='manual'?'manual':'auto'};
  }
  function bind(storage,key,recovery=false){
    const allowed=FPV().guardedAdapter(storage);
    let last=null,observed,loaded=false,stale=false,copySeen;
    function read(){
      loaded=false;
      if(stale)throw Error('A partida mudou. Reabra pelo menu.');
      const check=inspect(storage,key);
      if(check.fpvProtected&&!allowed)throw Error('Este perfil exige a gravação protegida do FPV.');
      if(recovery&&!check.recoverable)throw Error('A gravação mudou. Confira as partidas no menu.');
      if(!recovery&&check.recoverable)throw Error('Há uma cópia recuperável. Confirme a recuperação no menu.');
      if(check.status==='destination')throw Error('Este espaço pertence ao mapa de destino. Reabra com o pacote compatível.');
      if((check.present||storage.getItem(key+'-opening')!==null)&&check.unavailable)throw Error(check.status==='incompatible'?
        'Versão incompatível. A partida foi preservada.':'Gravação incompleta. A partida foi preservada.');
      observed=check.raw;copySeen=recovery?storage.getItem(key+side):undefined;loaded=true;
      last={at:check.savedAt,kind:check.saveKind,backup:!!check.savedAt,recovered:check.recoverable};
      return check.recoverable?JSON.stringify(check.profile):check.raw;
    }
    function write(profile,kind='auto'){
      if(!loaded)throw Error('Leia a partida sob a trava antes de gravar.');
      const current=storage.getItem(key);
      if(current!==observed||copySeen!==undefined&&storage.getItem(key+side)!==copySeen){
        stale=true;loaded=false;
        throw Error('A partida mudou em outra janela. Confira o menu antes de continuar.');
      }
      if(!allowed&&(FPV().traced(profile)||inspect(storage,key).fpvProtected))
        throw Error('O escritor desprotegido não pode gravar FPV.');
      const raw=JSON.stringify(profile);
      if(classify(profile,true)!=='ok')throw Error('Dados incompletos. A gravação anterior foi preservada.');
      // setItem is the commit point. Never expose an uncommitted purchase via the copy.
      // An extension with a destination cannot inherit a playable copy of its origin.
      // Before the first such commit, replace any pre-extension copy with a non-playable fence.
      if(profile.campaign?.frontier&&!parse(current)?.campaign?.frontier)
        storage.setItem(key+side,JSON.stringify({v:1,key,barrier:true}));
      storage.setItem(key,raw);
      observed=raw;copySeen=undefined;
      const at=Date.now();
      let backup=false;
      try{
        storage.setItem(key+side,JSON.stringify({v:1,key,at,kind,profile}));
        backup=true;
      }catch{/* A quota error after commit must never roll back a paid transaction. */}
      last={at,kind,backup,recovered:last?.recovered===true};
      return last;
    }
    return Object.freeze({read,write,info:()=>last&&{...last}});
  }
  root.PVT_RAVE_STORAGE=Object.freeze({side,inspect,bind});
})(globalThis);
