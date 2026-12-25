/* Indexed, absolute-time state reconstruction. The host supplies the media clock. */
(function(root,factory){'use strict';const api=factory(root.PVT_SHOW_PROJECT||(typeof require==='function'?require('./pvt_show_project.js'):null));if(typeof module==='object'&&module.exports)module.exports=api;root.PVT_SHOW_SEQUENCE=api;})(globalThis,function(P){'use strict';
 function upper(array,time,get=x=>x.time){let lo=0,hi=array.length;while(lo<hi){const mid=(lo+hi)>>1;if(get(array[mid])<=time)lo=mid+1;else hi=mid;}return lo;}
 function compile(input,{interpolate=(domain,from,to,p)=>p<1?from:to}={}){
  const project=P.validate(input),tracks=new Map(project.tracks.map((t,i)=>[t.id,{...t,index:i}])),groups=new Map(),pulses=[];
  for(const initial of project.initial)groups.set(P.targetKey(initial.domain,initial.target),{domain:initial.domain,target:initial.target,initial:initial.value,events:[],segments:[]});
  for(const e of project.events){const t=tracks.get(e.trackId);if(e.kind==='pulse'){pulses.push({...e,track:t});continue;}groups.get(P.targetKey(t.domain,t.target)).events.push(e);}
  function sample(node,time,group){if(!node)return{value:group.initial,elapsed:0,eventId:null};const seconds=node.event.transition.seconds,p=seconds?Math.max(0,Math.min(1,(time-node.event.time)/seconds)):1;return{value:p>=1?node.event.value:interpolate(group.domain,node.from,node.event.value,p),elapsed:Math.max(0,time-node.event.time),eventId:node.event.id};}
  let segments=0;
  for(const g of groups.values()){
   const times=[...new Set([0,...g.events.flatMap(e=>e.duration>0?[e.time,e.time+e.duration]:[e.time])])].sort((a,b)=>a-b),stack=[];let index=0;
   // Starts are already sorted by time/order/track/ID. Later starts have priority.
   for(const time of times){while(stack.length&&stack.at(-1).end<=time)stack.pop();while(index<g.events.length&&g.events[index].time===time){const event=g.events[index++],from=sample(stack.at(-1),time,g).value;stack.push({event,from,end:event.duration>0?event.time+event.duration:Infinity});}g.segments.push({time,node:stack.at(-1)||null});segments++;}
  }
  function evaluate(time,{before=false}={}){if(!Number.isFinite(time)||time<0||time>project.duration+1e-6)throw Error('Instante fora do projeto.');time=Math.min(time,project.duration);const entries=[];for(const g of groups.values()){if(g.domain==='camera'&&project.playback.camera==='free')continue;let index=upper(g.segments,time)-1;if(before&&g.segments[index]?.time===time)index--;const segment=g.segments[index],state=sample(segment?.node||null,time,g);entries.push({domain:g.domain,target:g.target,...state});}return entries;}
  function between(from,to,includeStart=false){if(to<from)return[];const start=includeStart?upper(pulses,from-1e-8):upper(pulses,from),end=upper(pulses,to);return pulses.slice(start,end);}
  return Object.freeze({project,evaluate,between,stats:Object.freeze({events:project.events.length,targets:groups.size,segments,pulses:pulses.length})});
 }
 function create(input,{apply=()=>{},pulse=()=>{},interpolate,onState=()=>{}}={}){
  let compiled=compile(input,{interpolate}),lastTime=null,lastRevision=null,lastTrack=null,lastPaused=true,includeStart=false,mode='edit',error='',applies=0;
  function reconstruct(time){const entries=compiled.evaluate(time);apply(entries,time);applies++;lastTime=time;onState({mode,time,error});return entries;}
  function seek(time){includeStart=false;return reconstruct(time);}
  function arm(time=0,snapshot=null){mode='play';error='';lastTime=null;includeStart=time===0;lastRevision=snapshot?.revision??null;lastTrack=snapshot?.trackId??null;lastPaused=snapshot?.paused??true;return reconstruct(time);}
  function tick(snapshot){if(mode!=='play')return null;if(!snapshot||!Number.isFinite(snapshot.time))throw Error('Clock musical indisponível.');if(snapshot.loading||snapshot.seeking)return null;const time=Math.max(0,Math.min(compiled.project.duration,snapshot.time)),discontinuous=lastTime===null||lastTrack===null&&time!==lastTime||lastTrack!==null&&lastTrack!==snapshot.trackId||lastRevision!==null&&lastRevision!==snapshot.revision||lastTime!==null&&time<lastTime;
   const from=lastTime??time;let events=[];if((!snapshot.paused||!lastPaused)&&!discontinuous)events=compiled.between(from,time,includeStart);const entries=reconstruct(time);lastRevision=snapshot.revision;lastTrack=snapshot.trackId;lastPaused=!!snapshot.paused;includeStart=false;for(const event of events)pulse(event);return{entries,events,ended:!!snapshot.ended||time>=compiled.project.duration};}
  function replace(input){const next=compile(input,{interpolate});const time=Math.min(lastTime??0,next.project.duration);const entries=next.evaluate(time);apply(entries,time);compiled=next;lastTime=time;includeStart=false;applies++;return entries;}
  function stop(){mode='edit';lastTime=null;lastRevision=null;lastTrack=null;includeStart=false;onState({mode,time:0,error});}
  return Object.freeze({arm,tick,seek,replace,stop,evaluate:time=>compiled.evaluate(time),project:()=>P.copy(compiled.project),stats:()=>({...compiled.stats,applies}),state:()=>({mode,time:lastTime,error}),fail(message){error=String(message);mode='error';onState({mode,time:lastTime,error});}});
 }
 return Object.freeze({compile,create,upper});
});
