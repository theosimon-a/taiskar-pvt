import {refresh,canMatch} from './grid.js';
export const wrap=x=>x-Math.round(x);
export const gain=(x,i)=>i?Math.sin(x*Math.PI/2):Math.cos(x*Math.PI/2);
export function phaseStep(a,b,now){
  if(!a.valid||!b.valid||!a.playing||!b.playing||!a.signal||!b.signal)return {state:'sem sinal ou grade',delta:null};
  const ae=a.bpm*a.rate,be=b.bpm*b.rate;
  if(Math.abs(ae-be)>.08)return {state:'acerte o tempo',delta:null};
  const d=wrap((a.pos-a.anchor)*a.bpm/60-(b.pos-b.anchor)*b.bpm/60);
  const ms=d*60000/ae;
  return {state:Math.abs(ms)<=10?'fase estimada':'fora de fase',delta:ms,correction:Math.max(-.035,Math.min(.035,d*.6)),now};
}
export function createMixer(ctx,bus=ctx.destination,inputs=[]){

  function stereo(node){
    const splitter=ctx.createChannelSplitter(2);
    const pair=ctx.createGain();pair.channelCount=2;pair.channelCountMode='explicit';
    node.connect(pair);pair.connect(splitter);
    const readers=[0,1].map(i=>{
      const meter=ctx.createAnalyser();meter.fftSize=4096;splitter.connect(meter,i);
      const data=new Float32Array(meter.fftSize);
      return ()=>{meter.getFloatTimeDomainData(data);let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v));return peak};
    });
    return ()=>readers.map(read=>read());
  }
  const sum=ctx.createGain(),main=stereo(sum);sum.connect(bus);
  let cross=0,guide=0,cueDestination=null;const cueBus=ctx.createGain(),cueMeter=ctx.createAnalyser(),cueData=new Float32Array(512);cueMeter.fftSize=512;cueBus.connect(cueMeter);
  const decks=[0,1].map(i=>{
    const audio=inputs[i]?.audio||new Audio();audio.preload='metadata';
    const src=inputs[i]?.source||ctx.createMediaElementSource(audio), tone=['lowshelf','peaking','highshelf'].map((type,j)=>{
      const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=[120,950,6800][j];return n;
    });
    const cueSend=ctx.createGain();cueSend.gain.value=0;const split=ctx.createBiquadFilter(), hip=ctx.createBiquadFilter(), level=ctx.createGain(), tap=ctx.createAnalyser(), xf=ctx.createGain();
    tap.fftSize=512;const samples=new Float32Array(512);
    let lastSignal=-Infinity;audio.preservesPitch=false;
    const input=ctx.createGain(),pre=ctx.createGain(),dry=ctx.createGain(),lp=ctx.createGain(),hp=ctx.createGain();lp.gain.value=hp.gain.value=0;pre.connect(cueSend);cueSend.connect(cueBus);split.type='lowpass';split.frequency.value=22000;hip.type='highpass';hip.frequency.value=10;
    [src,input,...tone,dry,pre,level,xf,sum].reduce((a,b)=>(a.connect(b),b));
    tone[2].connect(split);split.connect(lp);lp.connect(pre);
    tone[2].connect(hip);hip.connect(hp);hp.connect(pre);pre.connect(tap);
    const d={input,inputGain:.5,dry,lp,hp,peaks:stereo(pre),audio,source:src,tap,tone,split,hip,level,xf,cueSend,pfl:false,loading:false,loadToken:null,transportGeneration:0,wantPlay:false,disposed:false,bpm:0,anchor:0,valid:false,cue:0,pitch:0,autoPitch:false,nudge:0,trim:0,job:0,peak:[],fader:1,eqLow:.75,eqMid:.75,eqHigh:.75,filter:.5,
      rate(){audio.playbackRate=Math.min(1.25,Math.max(.75,1+d.pitch+d.nudge+d.trim));},
      cancel(){stopSync(i);d.job++;d.trim=0;d.nudge=0;d.rate();},
      load(url){if(d.disposed)throw Error("Deck removido.");if(d.autoPitch){d.pitch=0;d.autoPitch=false;}d.stop();Object.assign(d,{manual:false,rows:null,segment:undefined,tempoOK:false,reason:"Sem análise"});d.bpm=0;d.anchor=0;d.valid=false;d.peak=[];d.cue=0;lastSignal=-Infinity;d.loadToken?.abort();const token=new AbortController();d.loadToken=token;d.loading=true;const expected=new URL(url,globalThis.location?.href||"http://127.0.0.1/").href;audio.addEventListener("loadedmetadata",()=>{if(d.loadToken===token&&audio.currentSrc===expected&&audio.readyState>=1)d.loading=false;},{signal:token.signal});audio.addEventListener("error",()=>{if(d.loadToken===token&&(!audio.currentSrc||audio.currentSrc===expected))d.loading=false;},{signal:token.signal});audio.src=url;},
      async play(){
        if(d.disposed)throw Error("Deck removido.");
        if(d.loading||audio.readyState<1)throw Error("Aguarde a faixa carregar.");
        const ticket=++d.transportGeneration;d.pending=ticket;d.wantPlay=true;
        try {
          await ctx.resume();
          if(ticket!==d.transportGeneration||!d.wantPlay||d.disposed)return false;
          await audio.play();
        } catch(error) {
          if(ticket!==d.transportGeneration)return false;
          d.wantPlay=false;throw error;
        }
        if(ticket!==d.transportGeneration){
          if(!d.wantPlay)audio.pause(); // Never pause a newer authorized play.
          return false;
        }
        d.pending=null;if(audio.ended)d.stop();return !audio.paused;
      },
      stop(){d.transportGeneration++;d.wantPlay=false;d.cancel();audio.pause();}, dispose(){if(d.disposed)return;d.disposed=true;d.stop();if(d.track?.file)URL.revokeObjectURL(d.track.src);d.loadToken?.abort();},
      jump(time){if(d.loading)throw Error("Aguarde a faixa carregar.");if(!audio.paused)throw Error('Pause o deck antes de mover a faixa.');if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,time));},
      grid(bpm,anchor,valid){ d.bpm=bpm;d.anchor=anchor;d.valid=!!valid&&bpm>=45&&bpm<=220&&Number.isFinite(anchor)&&anchor>=0&&anchor<audio.duration; },
      state(){refresh(d);tap.getFloatTimeDomainData(samples);let power=0;for(const v of samples)power+=v*v;
        const rms=Math.sqrt(power/samples.length);if(rms>.002)lastSignal=ctx.currentTime;
        return {pos:audio.currentTime,bpm:d.bpm,anchor:d.anchor,valid:d.valid,playing:!audio.paused&&!audio.seeking&&audio.readyState>=3,signal:ctx.currentTime-lastSignal<.18,rate:audio.playbackRate,rms};}
    };audio.addEventListener('ended',()=>{if(audio.ended&&d.pending!==d.transportGeneration)d.stop()});return d;
  });
  let follow=null;
  function stopSync(i,why='desligado'){
    if(follow?.i!==i)return;
    clearInterval(follow.timer);follow=null;
    const d=decks[i];d.trim=0;d.rate();d.syncView={on:false,state:why,delta:null};
  }
  function syncStatus(i){return decks[i].syncView||{on:false,state:'desligado',delta:null};}
  function setSync(i,on){
    if(!decks[i])throw Error('Deck inválido');
    if(!on){stopSync(i);return syncStatus(i);}
    if(follow?.i===i)return syncStatus(i);
    const d=decks[i],r=decks[1-i];
    refresh(d);refresh(r);
    if(i===guide)throw Error('SYNC no outro deck ou troque o MASTER');
    for(const x of [r,d])if(!x.valid)throw Error('Sem fase '+ 'AB'[decks.indexOf(x)]+' · '+x.reason);
    tempo(i); if(follow)stopSync(follow.i);
    const s={i,prev:null,freshSince:null,timer:null};follow=s;
    function update(){
      if(follow!==s)return;
      const now=performance.now(),a=r.state(),b=d.state();
      const target=r.bpm*(1+r.pitch)/d.bpm-1;if(!a.valid||!b.valid||!Number.isFinite(target)||Math.abs(target)>.16||Math.abs(target-d.pitch)>.001)return stopSync(i,'Grade ou tempo mudou · SYNC suspenso'); if(Math.abs(target-d.pitch)>.00002){d.pitch=target;d.trim=0;d.rate();s.freshSince=null;s.prev=null;} const p=phaseStep({...a,rate:1+r.pitch},{...b,rate:1+d.pitch},now);
      const moving=s.prev&&a.pos>s.prev.a&&b.pos>s.prev.b;
      const gap=s.prev?now-s.prev.t:Infinity;
      s.prev={t:now,a:a.pos,b:b.pos};
      if(p.delta==null||!moving||gap>250){
        s.freshSince=null;d.trim=0;d.rate();
        d.syncView={on:true,state:'só tempo · '+(p.delta==null?p.state:'aguardando leituras frescas'),delta:null};return;
      }
      const inBand=Math.abs(p.delta)<=10;
      if(inBand)s.freshSince??=now;else s.freshSince=null;
      d.trim=Math.max(-.025,Math.min(.025,p.correction));d.rate();
      d.syncView={on:true,state:inBand&&now-s.freshSince>=650?'fase estimada acompanhando':'aproximando fase',delta:p.delta};
    }
    d.syncView={on:true,state:'tempo ajustado · aguardando sinal',delta:null};
    update();s.timer=setInterval(update,45);return syncStatus(i);
  }

  function setCross(x){cross=x;decks.forEach((d,i)=>d.xf.gain.setTargetAtTime(gain(x,i),ctx.currentTime,.012));}
  function tempo(i){const d=decks[i],r=decks[1-i];if(d.loading||r.loading)throw Error("Aguarde as duas faixas carregarem.");refresh(d);refresh(r);if(i===guide)throw Error('Iguale o outro deck ao MASTER');for(const x of [r,d])if(!canMatch(x))throw Error('Tempo '+ 'AB'[decks.indexOf(x)]+' · '+x.reason+' · use TAP');const p=r.bpm*(1+r.pitch)/d.bpm-1;if(Math.abs(p)>.16)throw Error('Diferença maior que 16%.');d.cancel();d.pitch=p;d.autoPitch=true;d.rate();}
  async function phase(i){
    const d=decks[i],r=decks[1-i];if(d.loading||r.loading)throw Error("Aguarde as duas faixas carregarem.");d.cancel();const token=d.job,start=ctx.currentTime,deadline=performance.now()+10000;let inBandSince=null;
    while(d.job===token){
      const a=r.state(),b=d.state(),p=phaseStep(a,{...b,rate:1+d.pitch},ctx.currentTime);
      if(p.delta===null||performance.now()>deadline){d.trim=0;d.rate();return p.delta===null?p:{...p,state:'prazo esgotado, sem fase estável'};}
      if(Math.abs(p.delta)<=8){inBandSince??=ctx.currentTime;d.trim=0;if(ctx.currentTime-inBandSince>=.5){d.rate();return {...p,state:'fase estimada em faixa por 500 ms'};}}else{inBandSince=null;d.trim=p.correction;}
      d.rate();await new Promise(resolve=>setTimeout(resolve,40));
    }return {state:'cancelado'};
  }
  function frame(){const d=decks[guide],s=d.state();if(!s.valid||!s.playing||!s.signal||gain(cross,guide)*d.fader<.001)return null;const beat=(s.pos-s.anchor)*s.bpm/60,phase=beat-Math.floor(beat);return {clock:{status:'estimated',bpm:s.bpm*s.rate,beat:Math.floor(beat),phase,pulse:phase<.12},features:null};}
  function setPFL(i,on){const d=decks[i];if(!d||typeof on!=="boolean")throw Error("PFL exige deck e estado.");d.pfl=on;const n=Math.max(1,decks.filter(x=>x.pfl).length);for(const x of decks)x.cueSend.gain.setTargetAtTime(x.pfl?1/n:0,ctx.currentTime,.012);return d.pfl;} function connectCue(node){if(node===bus||node===ctx.destination)throw Error("PFL não pode usar a saída Master.");if(cueDestination)cueBus.disconnect(cueDestination);cueDestination=node||null;if(cueDestination)cueBus.connect(cueDestination);}function cueState(){cueMeter.getFloatTimeDomainData(cueData);return {rms:Math.sqrt(cueData.reduce((sum,x)=>sum+x*x,0)/cueData.length),connected:!!cueDestination,decks:decks.map(d=>d.pfl)};}setCross(0);return {flowVersion:1,main,get cross(){return cross},get guide(){return guide},ctx,decks,setCross,tempo,phase,setSync,syncStatus,setPFL,connectCue,cueState,frame,setGuide:i=>{if(guide!==i)decks.forEach(d=>d.cancel());guide=i;}};
}


