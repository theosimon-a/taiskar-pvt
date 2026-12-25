import {createMixBridge} from './mix-bridge.js?v=single-1';
const r=globalThis,audio=r.TAISKAR_PVT_AUDIO;
let current=null,panel=null,frame=null,status=null,panelCleanup=null,statusTimer=null;
function report(message){if(statusTimer!==null){clearTimeout(statusTimer);statusTimer=null;}
  if(!status){status=document.createElement('output');status.setAttribute('role','status');status.style.cssText='position:fixed;bottom:16px;right:16px;z-index:10000;background:#152436;color:white;padding:8px 14px;border-radius:6px';document.body.append(status);}
  status.textContent=message;status.hidden=!message;if(message==='Pause o player simples antes de abrir o Mixer.')statusTimer=setTimeout(()=>report(''),5500);
}
function hide(id){
  if(!current||current.station.id!==id)return;
  current=null;
  const cleanup=panelCleanup;panelCleanup=null;
  try{cleanup?.();}catch(error){report(error.message);}
  if(panel.open)panel.close();
  frame.removeAttribute('src');
  panel.remove();panel=frame=null;
}
function close(){if(!current)return;try{current.close();}catch(error){report(error.message);}}
const bridge=createMixBridge({audio,report,
 legacyBusy:id=>r.PVT_MCP_RUNTIME?.legacyAudioBusy(id)===true,
 onTeardown:({stationId})=>hide(stationId),
 openPanel(next){
  if(next.signal?.aborted)return;
  if(current&&current.station.id!==next.station.id)throw Error('Volte ao player simples antes de trocar de estação.');
  if(current)return;
  report('');
  panel=document.createElement('dialog');panel.setAttribute('aria-label','Mixer · '+next.station.name);
  panel.style.cssText='width:min(96vw,1300px);height:95vh;max-height:none;box-sizing:border-box;padding:0;overflow:hidden;display:grid;grid-template-rows:32px minmax(0,1fr);background:#101721;color:white;border:1px solid #607790;max-width:none';
  const back=document.createElement('button');back.type='button';back.textContent='Voltar ao player simples';back.onclick=close;back.style.cssText='justify-self:start;height:32px;box-sizing:border-box;margin:0'
  frame=document.createElement('iframe');frame.title='Mixer';frame.style.cssText='display:block;border:0;width:100%;height:100%;min-height:0';
  panel.append(back,frame);panel.oncancel=e=>{e.preventDefault();close();};
  current=next;
  try{document.body.append(panel);frame.src='/mixer-next/index.html';panel.showModal();}
  catch(error){hide(next.station.id);throw error;}
 }});
r.PVT_MIX_NEXT_PROMOTION=bridge;
r.PVT_DJ_MIXER=Object.freeze(bridge.mixerApi);
r.TAISKAR_PVT_AUDIO=Object.freeze(bridge.audioApi);
r.MIXER_NEXT_PANEL=Object.freeze({connect(requester){return current&&frame?.contentWindow===requester?{mixer:current.mixer,onClose(fn){if(current&&frame?.contentWindow===requester&&typeof fn==='function')panelCleanup=fn;}}:null;}});

