import {refresh} from './grid.js';

// The host retains the deck across iframe lifetimes. Each load creates a new token.
function bank(d){
 if(!d.performanceBank || d.performanceBank.token!==d.loadToken){
   d.performanceBank={token:d.loadToken,points:Array(4).fill(null),snap:false};
 }
 return d.performanceBank;
}
function targets(d){
 refresh(d);
 const {currentTime:t,duration:end,readyState,error}=d.audio;
 const ready=!d.disposed&&!d.loading&&!error&&readyState>=1&&Number.isFinite(end)&&t>=0&&t<=end;
 const grid=ready&&t<end&&d.valid&&(d.manual||d.segment?.valid);
 const inside=x=>grid&&x>=0&&x<end&&(d.manual||x>=d.segment.start&&x<d.segment.end);
 const beat=60/d.bpm;
 const nearest=d.anchor+Math.round((t-d.anchor)/beat)*beat;
 const valid=x=>inside(x)?x:null;
 return {ready,nearest:valid(nearest),back:valid(t-4*beat),forward:valid(t+4*beat)};
}
export function performanceState(d){
 const {snap,points}=bank(d),{ready,nearest,back,forward}=targets(d);
 return {points:[...points],snap,ready,snapping:snap&&nearest!==null,back,forward};
}
export function perform(d,type,value,cancel){
 const b=bank(d),s=targets(d);
 if(!s.ready)throw Error('Aguarde uma posição válida');
 if(type==='snap'){
   if(typeof value!=='boolean')throw Error('Snap exige ligado/desligado');
   return b.snap=value;
 }
 let target;
 if(type==='beatjump'){
   if(value!==4&&value!==-4)throw Error('Use ±4 batidas');
   target=value===4?s.forward:s.back;
   if(target===null)throw Error('Salto fora do trecho com grade');
 }else{
   if(!Number.isInteger(value)||value<1||value>4)throw Error('Use um ponto de 1 a 4');
   const k=value-1;
   if(type==='removeHotcue')return b.points[k]=null;
   if(type!=='hotcue')throw Error('Ação inválida');
   target=b.points[k];
   if(target===null){
     if(d.audio.currentTime>=d.audio.duration)throw Error("Escolha uma posição antes do fim");
     if(d.audio.seeking)throw Error('Aguarde o fim do salto');
     return b.points[k]=(b.snap?s.nearest:null)??d.audio.currentTime;
   }
 }
 // Same cancellation policy as seek. Never pause or restart playback.
 if(d.audio.seeking)throw Error('Aguarde o fim do salto');
 cancel();
 d.audio.currentTime=target;
 refresh(d);
 return target;
}
