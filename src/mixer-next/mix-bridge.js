import {createMixer} from './engine.js';
export function createLease({source,simpleBus,stageMixer,player}){
  if(!source||!simpleBus||!stageMixer||!player?.audio)throw Error('Rota MIX incompleta.');
  let mode='simple',pending=null,disposed=false;
  const original=player.audio;
  function ensureIdle(){
    if(!original.paused||original.seeking)throw Error('Pause o player simples antes de abrir o Mixer.');
  }
  function acquire(){
    if(disposed)throw Error('Rota removida.');if(mode==='next')return;
    if(mode!=='simple')throw Error('A rota precisa ser inspecionada antes de tentar novamente.');
    ensureIdle();
    if(stageMixer.mixer?.decks?.some(d=>!d.audio.paused))throw Error('Pause os decks Next antes de reconectar a rota.');
    // Stage mixer keeps its graph disconnected from the stage bus until attached.
    source.disconnect(simpleBus);
    try{stageMixer.attach();mode='next';}
    catch(error){
      try{stageMixer.detach();source.connect(simpleBus);mode='simple';}
      catch(rollback){mode='fault';throw new AggregateError([error,rollback],'Falha ao abrir MIX e restaurar a rota simples.');}
      throw error;
    }
  }
  function release(){
    if(mode!=='next')return;
    stageMixer.stop();
    try{stageMixer.detach();source.connect(simpleBus);mode='simple';}
    catch(error){
      try{stageMixer.attach();mode='next';}
      catch(rollback){mode='fault';throw new AggregateError([error,rollback],'Falha ao voltar ao player simples e ao restaurar o mixer.');}
      throw error;
    }
  }
  function start(openPanel){
    if(pending)return pending;
    const task=(async()=>{
      acquire();
      try{return await openPanel(stageMixer.mixer,release);}
      catch(error){try{release();}catch(rollback){throw new AggregateError([error,rollback],'Painel MIX falhou e a rota não foi restaurada.');}throw error;}
    })();
    pending=task;
    task.then(()=>{if(pending===task)pending=null;},()=>{if(pending===task)pending=null;});
    return task;
  }
  return {acquire,release,start,mode:()=>mode,mixer:stageMixer.mixer,dispose(){if(disposed)return;release();stageMixer.dispose();disposed=true;}};
}
export function createStageMixer(ctx,simpleBus){
  const stageInput=ctx.createGain(),mixer=createMixer(ctx,stageInput);
  let attached=false;
  return {mixer,attach(){if(!attached){stageInput.connect(simpleBus);attached=true;}},detach(){if(attached){stageInput.disconnect(simpleBus);attached=false;}},stop(){mixer.decks.forEach((d,i)=>{d.stop();mixer.setPFL(i,false);});mixer.connectCue(null);},dispose(){mixer.decks.forEach(d=>d.dispose());stageInput.disconnect();attached=false;}};
}
export function createMixBridge({audio,openPanel,stageMixerFactory=createStageMixer,report=()=>{},legacyBusy=()=>false,onTeardown=()=>{}}){
  const leases=new Map(),creating=new Map(),key=Symbol('next-route'); let legacyBusyCheck=legacyBusy;const transportLocks=new Map();
  const active=id=>leases.get(id)?.lease.mode()==='next';
  const unavailable=id=>{if(active(id)||creating.has(id))throw Error('Mixer ativo; fila/controle MCP legado não opera seus decks.');};
  const gate=fn=>function(id,...args){unavailable(id);return fn.call(this,id,...args);};
  const next=async(station,player,hook,signal)=>{
    if(signal.aborted)return null;
    if(transportLocks.has(station.id)||legacyBusyCheck(station.id))throw Error('Aguarde a operação MCP legada terminar antes de abrir o Mixer.');
    if(!player.audio.paused||player.audio.seeking)throw Error('Pause o player simples antes de abrir o Mixer.');
    let holder=leases.get(station.id);
    if(!holder){
      const record=hook((ctx,source,bus)=>{
        const stage=stageMixerFactory(ctx,bus,station);
        const lease=createLease({source,simpleBus:bus,stageMixer:stage,player});
        return {[key]:true,lease,dispose(){lease.dispose();}};
      });
      if(!record?.[key])throw Error('Rota MIX indisponível ou já reservada. Player simples não foi modificado.');
      leases.set(station.id,holder=record);
    }
    return holder.lease.start(async(mixer,release)=>{
      if(signal.aborted){release();return null;}
      return openPanel({station,mixer,signal,close:()=>stopStation(station.id,'return-simple')});
    });
  };
  function stopStation(id,reason){
    const setup=creating.get(id);
    if(setup){setup.abort();creating.delete(id);}
    try{leases.get(id)?.lease.release();}
    catch(error){if(reason!=='return-simple')onTeardown({stationId:id,reason});throw error;}
    onTeardown({stationId:id,reason});
  }
  function openNormalMix(station,player,hook){
      if(creating.has(station.id))return;
      const setup=new AbortController();creating.set(station.id,setup);
      const begin=Promise.resolve().then(()=>next(station,player,hook,setup.signal));
      const done=()=>{if(creating.get(station.id)===setup)creating.delete(station.id);};begin.then(done,e=>{done();if(!setup.signal.aborted)report(e.message||String(e));});
      return begin;
  }
  function shuffleIcon(button){button.textContent='';button.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h3c5 0 7 14 12 14h3m-3-3 3 3-3 3M3 19h3c2.5 0 4.2-3 6-7m2-4c1.2-2 2.5-3 4-3h3m-3-3 3 3-3 3"/></svg>';}
  const unsupported=()=>{throw Error('A interface antiga do mixer foi desativada. Use MIX no ADM.');};
  const mixerApi={open:openNormalMix,prepare:unsupported,configure:unsupported,shuffleIcon,
    enabled:active,panelOpen:active,tick(){},resume(){},guide(){return null;},
    playing(id){return active(id)&&leases.get(id).lease.mixer.decks.some(d=>!d.audio.paused);},
    frame(id){
      const lease=leases.get(id)?.lease;if(!active(id))return null;
      const bands=()=>({sub:0,mid:0,high:0});
      const c=lease.mixer.frame()?.clock;
      return {entropy:bands(),energy:bands(),features:null,clock:c?{...c,status:'locked',analysis:'dj-mix',confidence:.64,beatIndex:c.beat,period:60/c.bpm,kick:null}:{status:'idle',bpm:null,pulse:false,kick:null}};
    },
    stageSnapshot(id,original){
      const lease=leases.get(id)?.lease;
      if(!active(id))return original;
      const decks=lease.mixer.decks,playing=decks.some(d=>!d.audio.paused);
      return {...original,count:decks.filter(d=>!!d.audio.src).length,status:playing?'playing':'idle',paused:!playing,mix:true};
    },
    getDeck(){return null;},
    snapshot(){return null;},
    removeStage(id){stopStation(id,'remove-stage');leases.get(id)?.lease.dispose();leases.delete(id);},
    setActive(on){if(!on)for(const id of new Set([...creating.keys(),...leases.keys()]))stopStation(id,'deactivate');}
  };
  // Do not call install from this candidate. The host retains normally constructed controller/playlist.
  function holdLegacy(id){
    unavailable(id);
    transportLocks.set(id,(transportLocks.get(id)||0)+1);
    let held=true;
    return ()=>{if(!held)return;held=false;const n=(transportLocks.get(id)||0)-1;if(n>0)transportLocks.set(id,n);else transportLocks.delete(id);};
  }
  function guardedCall(id,fn,args){
    const release=holdLegacy(id);
    try{const value=fn(...args);if(value&&typeof value.then==='function')return Promise.resolve(value).finally(release);release();return value;}
    catch(error){release();throw error;}
  }
  function legacyTransport(id,...args){
    if(active(id)||creating.has(id))return null;
    const raw=audio.transport?.(id,...args);if(!raw)return null;
    const view={...raw};
    for(const name of ['play','pause','seek','stop','restart','loadReferenced']){
      if(typeof raw[name]==='function')view[name]=(...params)=>guardedCall(id,raw[name].bind(raw),params);
    }
    if(typeof raw.claim==='function')view.claim=(...params)=>{
      const unlock=holdLegacy(id);let claim;
      try{claim=raw.claim(...params);}catch(error){unlock();throw error;}
      if(!claim){unlock();return claim;}
      let releasing=null,released=false;
      return Object.freeze({...claim,release(...options){
        if(released)return Promise.resolve(false);
        if(releasing)return releasing;
        releasing=Promise.resolve().then(()=>claim.release(...options)).then(value=>{released=true;unlock();return value;}).finally(()=>{releasing=null;});
        return releasing;
      }});
    };
    return Object.freeze(view);
  }
  const audioApi={...audio,
    transport:legacyTransport,
    audioDeck:gate(audio.audioDeck),
    prepareMixer:unsupported,
  };
  return {openNormalMix,mixerApi,audioApi,active,setLegacyBusyCheck(fn){if(typeof fn!=="function")throw Error("legacyBusy precisa ser função");legacyBusyCheck=fn;},nextBlocksLegacy(id){return active(id)||creating.has(id);}};
}

