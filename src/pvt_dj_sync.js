/* Tempo, observed beat phase and momentary bend are separate. */
(function(root){'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), wrap=x=>x-Math.round(x);
 const rate=p=>Number.isFinite(p.audio.playbackRate)&&p.audio.playbackRate>0?p.audio.playbackRate:1;
 function audibleClock(c,r=1){if(!c)return null;return{...c,bpm:c.bpm?c.bpm*r:null,period:c.period?c.period/r:null,kick:c.kick?{...c.kick,elapsed:Number.isFinite(c.kick.elapsed)?c.kick.elapsed/r:c.kick.elapsed}:c.kick};}
 function reliable(c){return !!c&&Number.isFinite(c.bpm)&&c.bpm>0&&(c.tempoLocked===true||c.analysis==='mix-grid'||c.analysis==='full-precomputed'||c.status==='locked'&&(c.confidence??0)>=.62);}
 function phaseReady(c){return reliable(c)&&(c.phaseReady===true||c.analysis==='mix-grid'&&c.gridReady===true)&&Number.isFinite(c.phase)&&Number.isFinite(c.period)&&c.period>0;}
 function plan(master,slave,masterRate=1){
  if(!reliable(master)||!reliable(slave))return{ready:false,reason:'Aguardando BPM das duas tracks.'};
  const bpm=master.bpm*masterRate,r=bpm/slave.bpm;
  if(r<.5||r>2)return{ready:false,reason:'SINC fora da faixa de 0,5–2×. Confira BPM e MASTER.'};
  const error=phaseReady(master)&&phaseReady(slave)?wrap(master.phase-slave.phase):null;
  return{ready:true,rate:r,bpm,phaseError:error,seekOffset:error===null?0:error*slave.period};
 }
 function create(getPlayers,readClock,onMaster=()=>{}){
  let master=0,enabled=false,elapsed=0,sources=['',''],note='SINC desligado',state='off',phaseOffset=0,phaseError=null;
  let evidence=0,lastTimes=null,lastGrid=null,manualPhase=false,pitchLock=true;
  const bends=[0,0],bases=getPlayers().map(rate);
  const source=p=>p.controller.trackIdentity?.()||p.audio.currentSrc||p.audio.src||'';
  const playing=p=>p.controller.isPlaying?p.controller.isPlaying():!p.audio.paused;
  function apply(i,correction=1){
   const p=getPlayers()[i],bpm=readClock(p)?.bpm,delta=bpm?bends[i]/bpm:0;
   const target=clamp(bases[i]*correction+delta,.5,2);
   p.djBaseRate=bases[i];if(p.audio.preservesPitch!==pitchLock)p.audio.preservesPitch=pitchLock;
   if('webkitPreservesPitch' in p.audio&&p.audio.webkitPreservesPitch!==pitchLock)p.audio.webkitPreservesPitch=pitchLock;
   if(Math.abs(rate(p)-target)>1e-7)p.audio.playbackRate=target;
  }
  function feedback(next,text){state=next;note=text;}
  function resetProof(){evidence=0;lastTimes=null;}
  function requestAlignment(){resetProof();manualPhase=false;phaseOffset=0;elapsed=.1;if(enabled)feedback('aligning','Alinhando · aguardando duas leituras');}
  function select(i){
   if(![0,1].includes(i))return false;
   if(i!==master){const oldFollower=1-master;apply(oldFollower);master=i;requestAlignment();if(!enabled)feedback('off','MASTER · Track '+(master+1));onMaster(master);}
   return true;
  }
  function tick(dt=0,force=false){
   const ps=getPlayers(),sl=1-master,next=ps.map(source);
   if(next.some((s,i)=>s!==sources[i])){
    for(let i=0;i<2;i++)if(next[i]!==sources[i]){bends[i]=0;bases[i]=sources[i]?1:rate(ps[i]);apply(i);}
    sources=next;requestAlignment();
   }
   const mc=readClock(ps[master]),sc=readClock(ps[sl]),p=plan(mc,sc,bases[master]);
   const fresh=(c,a)=>Number.isFinite(c?.sourceTime)&&Number.isFinite(a.currentTime)&&Math.abs(c.sourceTime-a.currentTime)<=.030;
   const timestamped=fresh(mc,ps[master].audio)&&fresh(sc,ps[sl].audio);
   const progressing=ps.every(v=>playing(v)&&!v.audio.seeking);
   phaseError=timestamped&&!ps.some(v=>v.audio.seeking)?p.phaseError??null:null;
   if(!enabled)return;
   if((!timestamped||!progressing||p.phaseError===null)&&(state==='locked'||state==='manual')){
    resetProof();feedback('aligning','Grade sem confirmação · aguardando nova leitura');
   }
   elapsed+=Number.isFinite(dt)?Math.max(0,dt):0;
   if(!force&&elapsed<.099)return;elapsed=0;
   if(!p.ready){apply(sl);resetProof();feedback('waiting',p.reason);return;}
   try{
    bases[sl]=p.rate;
    const bpm=p.bpm.toFixed(2)+' BPM';
    if(p.phaseError===null||!timestamped){apply(sl);resetProof();lastGrid=null;manualPhase=false;phaseOffset=0;feedback('tempo','Só andamento · '+bpm+' · sem grade confiável');return;}
    const grid=[mc.gridSegment,sc.gridSegment].join(':');
    if(lastGrid!==grid){lastGrid=grid;resetProof();manualPhase=false;phaseOffset=0;}
    const times=master===0?[mc.sourceTime,sc.sourceTime]:[sc.sourceTime,mc.sourceTime];
    if(!ps.every(playing)||ps.some(v=>v.audio.seeking)||times.some(t=>!Number.isFinite(t))){
     apply(sl);resetProof();feedback('aligning','Alinhando · aguardando os dois decks avançarem');return;
    }
    if(bends.some(Boolean)){apply(sl);resetProof();feedback('manual','Bend · ajuste manual de fase');return;}
    const error=wrap(p.phaseError-phaseOffset);
    const moved=!!lastTimes&&times.every((t,i)=>t-lastTimes[i]>.0001);
    lastTimes=times;
    const ms=Math.abs(error)*60/p.bpm*1000;
    evidence=moved&&ms<=10?evidence+1:0;
    // Both decks can be audible. Converge continuously; never seek either deck.
    const correction=ms<=3?1:1+clamp(error*.50,-.04,.04);
    apply(sl,correction);
    if(evidence>=2)feedback(manualPhase?'manual':'locked',manualPhase?'Ajuste manual · andamento mantido':'Grade alinhada · '+bpm+(pitchLock?' · tom fixo, fase sonora não confirmada':' · varispeed'));
    else feedback('aligning','Alinhando · '+Math.round(ms)+' ms');
   }catch(e){resetProof();feedback('waiting','Não foi possível ajustar a velocidade nesta track.');}
  }
  function finishBend(){
   if(bends.some(Boolean))return;
   const ps=getPlayers(),mc=readClock(ps[master]),sc=readClock(ps[1-master]);
   if(enabled&&phaseReady(mc)&&phaseReady(sc)&&ps.every(v=>playing(v)&&!v.audio.seeking)&&Number.isFinite(mc.sourceTime)&&Number.isFinite(sc.sourceTime)&&Math.abs(mc.sourceTime-ps[master].audio.currentTime)<=.030&&Math.abs(sc.sourceTime-ps[1-master].audio.currentTime)<=.030){
    lastGrid=[mc.gridSegment,sc.gridSegment].join(':');phaseOffset=wrap(mc.phase-sc.phase);manualPhase=true;
   }
   resetProof();if(enabled)feedback('manual','Bend solto · andamento restaurado');
  }
  return{select,tick,
   toggle(i){if(i===master)return false;enabled=!enabled;requestAlignment();if(enabled)tick(0,true);else{apply(1-master);feedback('off','SINC desligado · andamento mantido');}return enabled;},
   setTempo(i,bpm){const sourceBpm=readClock(getPlayers()[i])?.bpm;if(!Number.isFinite(bpm)||bpm<35||bpm>480||!sourceBpm)throw Error('Informe um BPM válido após analisar a track.');const v=bpm/sourceBpm;if(v<.5||v>2)throw Error('Andamento fora de 0,5–2×.');if(enabled&&i!==master){enabled=false;feedback('off','Andamento manual · SINC desligado neste seguidor.');}else if(enabled)requestAlignment();bases[i]=v;apply(i);return bpm;},
   bend(i,direction,active=true,amount=.5){if(![0,1].includes(i)||active&&!readClock(getPlayers()[i])?.bpm)return false;if(!active&&!bends[i])return false;bends[i]=active?Math.sign(direction)*clamp(amount,.1,8):0;apply(i);if(!active)finishBend();return true;},
   stopBends(){if(!bends.some(Boolean))return;for(let i=0;i<2;i++)if(bends[i]){bends[i]=0;apply(i);}finishBend();},
   requestAlignment,
   setPitchLock(value){if(typeof value!=='boolean')return false;if(pitchLock!==value){pitchLock=value;apply(0);apply(1);requestAlignment();}return pitchLock;},
   reset(){enabled=false;requestAlignment();for(let i=0;i<2;i++){bases[i]=1;bends[i]=0;apply(i);}feedback('off','SINC desligado');},
   snapshot:()=>({master,enabled,pitchLock,needsAlign:state!=='locked'&&state!=='manual',note,state,rates:getPlayers().map(rate),baseRates:bases.slice(),bendBpm:bends.slice(),phaseError,phaseOffset}),
   clock:p=>audibleClock(readClock(p),bases[getPlayers().indexOf(p)]||rate(p))
  };
 }
 root.PVT_DJ_SYNC=Object.freeze({create,plan,audibleClock,reliable});
})(globalThis);
