/* Native Mage gestures, session-only visual state. Movement and combat always take priority. */
(function(root){'use strict';
 const entries=()=>root.TAISKAR_EMOTE_CATALOG?.entries||[];
 function create({prepare=async()=>false,isMage=()=>false,mounted=()=>false,blocked=()=>false,alive=()=>true,notify=()=>{},changed=()=>{}}={}){
  let selected=null,active=false,repeat=false,useLoop=false,busy=false,elapsed=0,lastTime=null,lastPose={},serial=0,error='';
  const unsafe=p=>!!(p.moving||p.speed>.05||p.airborne||p.dodge||p.basic||p.skill||p.inCombat||p.knocked||p.frozen||p.meditating||p.cultor||mounted()||!alive()||!isMage());
  const view=()=>({selectedId:selected?.id||null,name:selected?.name||'',active,repeat,busy,elapsed,error,duration:selected?(useLoop?selected.loopDuration:selected.duration):0,clip:selected?(selected.clip+(useLoop?'__loop':'')):null});
  function stop(){serial++;active=false;busy=false;elapsed=0;changed(view());}
  async function play(id){const item=entries().find(e=>e.id===id);if(!item||blocked()||unsafe(lastPose)){error='Pare no chão e desmonte para usar um emote.';notify(error);changed(view());return{ok:false};}const token=++serial;busy=true;active=false;error='';changed(view());
   try{if(!await prepare())throw Error('Não foi possível carregar os emotes. Tente novamente.');if(token!==serial)return{ok:false};if(blocked()||unsafe(lastPose)){busy=false;changed(view());return{ok:false};}selected=item;elapsed=0;lastTime=null;useLoop=repeat;active=true;busy=false;changed(view());return{ok:true};}
   catch(failure){if(token===serial){busy=false;active=false;error=failure.message;notify(error);changed(view());}return{ok:false};}
  }
  function setRepeat(value){repeat=!!value;if(active&&repeat)useLoop=true;if(active&&!repeat&&selected)elapsed%=useLoop?selected.loopDuration:selected.duration;changed(view());if(repeat&&selected&&!active&&!busy)play(selected.id);return repeat;}
  function update(time,pose={}){lastPose=pose;const dt=lastTime===null||time<lastTime?0:Math.max(0,Math.min(.1,time-lastTime));lastTime=time;if(unsafe(pose)){if(active||busy)stop();return null;}if(!active||!selected)return null;if(!blocked())elapsed+=dt;const duration=useLoop?selected.loopDuration:selected.duration;if(!repeat&&elapsed>=duration){active=false;elapsed=duration;changed(view());return null;}const phase=repeat?(elapsed%duration)/duration:Math.min(1,elapsed/duration);return{previewClip:selected.clip+(useLoop?'__loop':''),previewPhase:phase,emote:true};}
  return{play,stop,setRepeat,update,view,reset(){stop();selected=null;repeat=false;useLoop=false;lastTime=null;lastPose={};error='';changed(view());}};
 }
 root.TAISKAR_EMOTES=Object.freeze({create});
})(globalThis);