/* Original PVT bounded sequence transport; one camera, no media or second clock. MIT. */
(function(root,factory){'use strict';const api=factory();root.PVT_VIDEO_SEQUENCE=api;if(typeof module==='object'&&module.exports)module.exports=api;})(globalThis,function(){'use strict';
 function create(core,initial){const engine=core.player(initial);let list=null,index=0,elapsed=0,duration=0;
  const clear=()=>{list=null;index=0;elapsed=0;duration=0;};
  function start(scenes){if(!Array.isArray(scenes)||!scenes.length||scenes.length>64)throw Error('Sequência de câmera inválida.');const checked=scenes.map(core.scene);if(checked.some(s=>s.loop||s.points.at(-1).time<=0))throw Error('Use takes com duração positiva, sem loop, na sequência.');list=checked;index=0;elapsed=0;duration=checked.reduce((n,s)=>n+s.points.at(-1).time+(s.transition==='cut'?0:s.transitionSeconds),0);engine.play(list[0]);return view();}
  function tick(delta){if(!list)return engine.tick(delta);if(!Number.isFinite(delta)||delta<=0||engine.view().paused)return engine.pose();let left=Math.min(delta,1),steps=0;
   while(left>1e-9&&steps++<65){const v=engine.view();if(v.status==='hold'){if(index>=list.length-1)break;engine.play(list[++index]);continue;}const s=list[index],transition=v.transition===null?0:s.transitionSeconds*(1-v.transition),remaining=transition+Math.max(0,v.duration-v.time),used=Math.min(left,remaining);engine.tick(used);elapsed=Math.min(duration,elapsed+used);left-=used;if(used<1e-9)break;}
   // Select the following take on the boundary itself, so its first frame equals the last.
   if(engine.view().status==='hold'&&index<list.length-1)engine.play(list[++index]);return engine.pose();
  }
  function view(){const v=engine.view();return list?{...v,program:{index:index+1,count:list.length,time:elapsed,duration,complete:index===list.length-1&&v.status==='hold'}}:v;}
  return Object.freeze({play(s){clear();return engine.play(s);},playSequence:start,tick,view,pose:engine.pose,pause:engine.pause,resume:engine.resume,hold(p){clear();engine.hold(p);},seek(t){clear();engine.seek(t);},restart(){if(list)return start(list);return engine.restart();}});
 }
 return Object.freeze({create});
});
