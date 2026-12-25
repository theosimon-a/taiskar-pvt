import {perform,performanceState} from './performance.js';
const unit=v=>{if(!Number.isFinite(v))throw Error('Controle inválido');return Math.max(0,Math.min(1,v));};
export function controlSurface(m){
const holds=new Map();const phases=[null,null];
function cancel(i){if(holds.get(i)?.kind==='phase')phases[i]='cancelado';holds.delete(i);m.decks[i].cancel();}
function cancelInput(source){for(const [i,h] of holds){if(source===undefined||h.source===source)cancel(i);}if(source===undefined)m.decks.forEach(d=>d.cancel());}
async function send({deck:i,type,value,source='ui'}){
if(type==='cross'){m.setCross(unit(value));return;}
if(type==='guide'&&(i===0||i===1)){m.setGuide(i);return;}
const d=m.decks[i];if(!d)throw Error('Deck inválido');
switch(type){
case 'snap':case 'beatjump':case 'hotcue':case 'removeHotcue': return perform(d,type,value,()=>cancel(i));
case 'toggle':{if(!d.audio.paused||!m.syncStatus(i).on)cancel(i);if(d.audio.paused)return d.play();return d.stop();}
case 'seek': cancel(i);if(!Number.isFinite(d.audio.duration))throw Error('Duração indisponível.');return d.jump(unit(value)*d.audio.duration);
case 'markCue': d.cue=d.audio.currentTime;return d.cue;
case 'cueDown': cancel(i);d.stop();d.jump(d.cue);holds.set(i,{kind:'cue',source});return;
case 'cueUp': if(holds.get(i)?.kind==='cue'&&holds.get(i)?.source===source)holds.delete(i);return;
case 'pfl': if(typeof value!=='boolean')throw Error('PFL requer ligado/desligado.');return m.setPFL(i,value);
case 'sync': if(typeof value!=='boolean')throw Error('SINC requer ligado/desligado.');return m.setSync(i,value);
case 'tempo': cancel(i);return m.tempo(i);
case 'phase': {cancel(i);const token={kind:'phase',source};holds.set(i,token);phases[i]='aproximando';const result=await m.phase(i);if(holds.get(i)===token){holds.delete(i);phases[i]=result.state;}return result;}
case 'cancel': return cancel(i);
case 'pitch': cancel(i);d.autoPitch=false;d.pitch=(unit(value)-.5)*.32;return d.rate();
case 'fader': d.level.gain.setTargetAtTime(d.fader=unit(value),m.ctx.currentTime,.012);return;
case 'inputGain':d.input.gain.setTargetAtTime(10**(((d.inputGain=unit(value))-.5)*24/20),m.ctx.currentTime,.012);return;
case 'filter':{const v=d.filter=unit(value);const wet=Math.min(1,Math.abs(v-.5)*16);
for(const [node,g] of [[d.dry,1-wet],[d.lp,v<.5?wet:0],[d.hp,v>.5?wet:0]])node.gain.setTargetAtTime(g,m.ctx.currentTime,.009);
d.split.frequency.setTargetAtTime(v<.5?90*Math.pow(22000/90,v*2):22000,m.ctx.currentTime,.018);d.hip.frequency.setTargetAtTime(v>.5?10*Math.pow(9500/10,(v-.5)*2):10,m.ctx.currentTime,.018);return;}
case 'key':d.audio.preservesPitch=!!value;return;
case 'eqLow':case 'eqMid':case 'eqHigh':d.tone[['eqLow','eqMid','eqHigh'].indexOf(type)].gain.setTargetAtTime((d[type]=unit(value))*32-24,m.ctx.currentTime,.018);return;
case 'nudgeDown': cancel(i);holds.set(i,{kind:value>=0?'plus':'minus',source});d.nudge=value>=0?.03:-.03;return d.rate();
case 'nudgeUp': if(holds.get(i)?.kind===(value>=0?'plus':'minus')&&holds.get(i)?.source===source){holds.delete(i);d.nudge=0;d.rate();}return;
default: throw Error('Controle não mapeado');
}}
function observe(){return {main:m.main(),cross:m.cross,guide:m.guide,phases:[...phases],cue:m.cueState?.()??null,decks:m.decks.map((d,i)=>({...d.state(),performance:performanceState(d),inputGain:d.inputGain,peak:Math.max(...d.peaks()),cue:d.cue,hold:holds.get(i)?.kind||null,pitch:d.pitch,duration:d.audio.duration||0,eqLow:d.eqLow,eqMid:d.eqMid,eqHigh:d.eqHigh,filter:d.filter,fader:d.fader,sync:m.syncStatus?.(i)??null})),clock:m.frame()?.clock||null};}
return {send,cancelInput,observe};
}


