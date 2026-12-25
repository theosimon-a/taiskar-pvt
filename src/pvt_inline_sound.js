/* One scene, one listener, one acoustic engine. No navigation or iframe. */
(function(root){'use strict';
 let open=false,ready=false,loading=null,installing=null,wrapper=null,content=null,status=null,launcher=null,tools=null,ground=null,desk=null,options=null,inlineTools=null;
 let toolObserver=null,panelObserver=null,disposed=false,life=0,ignoreNextToolsHide=false,pointerTarget=null,pointerId=null;
 const pointerBindings=[],scripts=new Map();
 const styleId='pvt-inline-sound-style',panelId='pvt-inline-sound-window',launcherId='pvt-inline-sound-launcher';
 const isMinimized=()=>!!wrapper?.classList.contains('pvt-window-minimized');
 const active=()=>open&&ready&&!!wrapper&&!wrapper.hidden&&!isMinimized();
 function updateLauncher(){if(!launcher)return;launcher.textContent=open?'Fechar editor de som':'Editor de som';launcher.setAttribute('aria-expanded',String(open));launcher.setAttribute('aria-pressed',String(open));}
 function listen(target,name,fn,capture=false){if(!target?.addEventListener)return;target.addEventListener(name,fn,capture);pointerBindings.push(()=>target.removeEventListener(name,fn,capture));}
 function clearPointer(){const target=pointerTarget,id=pointerId;pointerTarget=null;pointerId=null;try{if(id!==null&&target?.hasPointerCapture?.(id))target.releasePointerCapture(id);}catch(_){} }
 function clearDeskCursor(){desk?.leave?.();desk?.move?.({},null);}
 function cancelGesture(){desk?.cancel?.();clearDeskCursor();clearPointer();}
 function suspend(){open=false;cancelGesture();ground?.configure?.({visible:false});updateLauncher();}
 function setStatus(text,error=false){if(!status)return;status.hidden=!text;status.textContent=text;status.classList.toggle('pe-error',!!error);}
 function showError(error){if(!open||!wrapper||wrapper.hidden)return;setStatus('Não foi possível abrir: '+(error?.message||String(error)),true);let retry=content?.querySelector('.pvt-inline-sound-retry');if(!retry){retry=root.document.createElement('button');retry.type='button';retry.className='pvt-inline-sound-retry';retry.textContent='Tentar novamente';retry.onclick=()=>{if(open)startLoading();};status?.after(retry);} }
 function heatVisible(){return !!content?.querySelector('#pe-heat-visible')?.checked;}
 function resume(){if(!active())return;ground?.configure?.({visible:heatVisible()});setStatus('');content?.querySelector('.pvt-inline-sound-retry')?.remove();}
 function attachStyles(doc){if(doc.getElementById(styleId))return;const link=doc.createElement('link');link.id=styleId;link.rel='stylesheet';link.href='pvt_inline_sound.css';doc.head.append(link);}
 function makePanel(doc){
  wrapper=doc.getElementById(panelId)||doc.createElement('section');wrapper.id=panelId;wrapper.classList.add('pvt-inline-sound-panel','pvt-mapping-panel');wrapper.hidden=true;wrapper.setAttribute('role','dialog');wrapper.setAttribute('aria-modal','false');wrapper.setAttribute('aria-labelledby','pvt-inline-sound-title');
  const header=doc.createElement('header');header.className='pvt-inline-sound-header';const title=doc.createElement('h2');title.id='pvt-inline-sound-title';title.textContent='Editor de som';const close=doc.createElement('button');close.type='button';close.className='pvt-inline-sound-close';close.setAttribute('aria-label','Fechar editor de som');close.title='Fechar editor de som';close.textContent='×';close.onclick=()=>closePanel();header.append(title,close);
  content=doc.createElement('div');content.className='pvt-inline-sound-content';status=doc.createElement('p');status.id='pvt-inline-sound-status';status.className='pvt-inline-sound-status';status.setAttribute('role','status');status.textContent='Abra o editor para carregar os controles.';content.append(status);wrapper.replaceChildren(header,content);wrapper._pvtBeforeMinimize=()=>suspend();panelObserver?.disconnect();panelObserver=new root.MutationObserver(()=>{if(!wrapper)return;if(wrapper.hidden||isMinimized()){if(open)suspend();return;}if(!open)activateFromManager();});panelObserver.observe(wrapper,{attributes:true,attributeFilter:['hidden','class']});
 }
 function ensureLauncher(doc,flight){
  launcher=doc.getElementById(launcherId);if(!launcher){const row=doc.createElement('section');row.className='pvt-inline-sound-launcher-row';launcher=doc.createElement('button');launcher.id=launcherId;launcher.type='button';launcher.className='pvt-inline-sound-launcher';launcher.setAttribute('aria-controls',panelId);launcher.setAttribute('aria-expanded','false');launcher.setAttribute('aria-pressed','false');row.append(launcher);flight.after(row);}
  launcher.onclick=()=>open?closePanel():openPanel();updateLauncher();
  for(const link of doc.querySelectorAll('a[href*="adm_pvt_editor.html"]'))link.remove();
 }
 function bindPointerTarget(target){if(!target)return;const down=e=>{if(active()&&e.button===0){pointerTarget=e.currentTarget;pointerId=e.pointerId;}};const end=e=>{if(pointerId!==e.pointerId)return;if(e.type==='pointercancel'||e.type==='lostpointercapture'){desk?.cancel?.();clearDeskCursor();}pointerTarget=null;pointerId=null;};listen(target,'pointerdown',down,true);listen(target,'pointerup',end,true);listen(target,'pointercancel',end,true);listen(target,'lostpointercapture',end,true);}
 function setWindowOpen(){
  if(!wrapper)return;const doc=root.document;if(!wrapper.isConnected)doc.body.append(wrapper);wrapper.hidden=false;
  const windows=root.PVT_WINDOWS;
  if(windows){const willRegister=!wrapper.classList.contains('pvt-managed-window'),wasToolsVisible=!!tools&&!tools.hidden;if(willRegister&&wasToolsVisible)ignoreNextToolsHide=true;windows.reveal(wrapper);if(!tools||!tools.hidden)ignoreNextToolsHide=false;}
  else wrapper.classList.remove('pvt-window-minimized');
 }
 function openPanel(){if(disposed||!wrapper)return;if(!open)options?.beforeOpen?.();open=true;setWindowOpen();updateLauncher();if(ready)resume();else startLoading();}
 function closePanel(){if(!wrapper)return;suspend();wrapper.hidden=true;setStatus('Abra o editor para carregar os controles.');content?.querySelector('.pvt-inline-sound-retry')?.remove();}
 function activateFromManager(){if(disposed||!wrapper||wrapper.hidden||isMinimized())return;if(open)return;options?.beforeOpen?.();open=true;updateLauncher();if(ready)resume();else startLoading();}
 function watchTools(doc){if(!tools||toolObserver)return;toolObserver=new root.MutationObserver(()=>{if(!tools.hidden)return;if(ignoreNextToolsHide){ignoreNextToolsHide=false;return;}closePanel();});toolObserver.observe(tools,{attributes:true,attributeFilter:['hidden']});}
 async function ensureMarkup(doc){
  if(inlineTools)return inlineTools;
  const response=await root.fetch('adm_pvt_editor.html');if(!response.ok)throw Error('Interface ausente');const parsed=new root.DOMParser().parseFromString(await response.text(),'text/html'),source=parsed.getElementById('pe-tools');if(!source)throw Error('Controles do editor ausentes');
  inlineTools=doc.importNode(source,true);inlineTools.id='pe-inline-tools';inlineTools.querySelector('#pe-flight')?.setAttribute('hidden','');
  for(const id of ['pe-back','pause','pvt-boost-settings'])if(!doc.getElementById(id)){const button=doc.createElement('button');button.id=id;button.type='button';button.hidden=true;button.setAttribute('aria-hidden','true');inlineTools.append(button);}
  content.replaceChildren(status,inlineTools);bindPointerTarget(inlineTools.querySelector('#pe-map'));return inlineTools;
 }
 function loadScriptOnce(doc,file,readyTest){if(readyTest())return Promise.resolve();if(scripts.has(file))return scripts.get(file);const promise=new Promise((resolve,reject)=>{const s=doc.createElement('script');s.src=file;s.dataset.pvtInlineSound='true';s.onload=()=>readyTest()?resolve():reject(Error('Módulo não inicializado: '+file));s.onerror=()=>{s.remove();reject(Error(file));};doc.head.append(s);}).catch(error=>{scripts.delete(file);throw error;});scripts.set(file,promise);return promise;}
 async function prepare(){
  const doc=root.document,token=life;await ensureMarkup(doc);root.PVT_INLINE_SOUND=true;
  await loadScriptOnce(doc,'pvt_sound_ground.js',()=>!!root.PVT_SOUND_GROUND);await loadScriptOnce(doc,'adm_pvt_editor.js',()=>!!root.TAISKAR_ADM_PVT_EDITOR_DESK);
  if(disposed||token!==life)throw Error('Abertura cancelada');if(ready)return true;
  const nextGround=root.PVT_SOUND_GROUND.create(options);try{
   const heat=doc.createElement('canvas');heat.width=heat.height=128;let heatDone=-1;
   const bridge={floor:(x,z)=>options.scene.floor(x,z),configureHeat:v=>nextGround.configure(v),heatStats:()=>nextGround.stats(),heatVersion:()=>nextGround.stats().uploads+':'+root.PVT_MAPPING.version(),heatmap(){if(heatDone!==nextGround.stats().uploads){const ctx=heat.getContext('2d'),im=ctx.createImageData(128,128);nextGround.copyPixels(im.data);ctx.putImageData(im,0,0);heatDone=nextGround.stats().uploads;}return heat;},player:options.player,view:options.view,listen:options.listen,togglePause:()=>false};
   ground=nextGround;desk=root.TAISKAR_ADM_PVT_EDITOR_DESK;desk.mount(bridge);const back=inlineTools.querySelector('#pe-back');if(back)back.onclick=closePanel;const closeAction=inlineTools.querySelector('#pe-close-inline');if(closeAction){closeAction.hidden=false;closeAction.onclick=closePanel;}ready=true;ground.configure({visible:false});setStatus('');if(active())resume();return true;
  }catch(error){nextGround.dispose?.();ground=null;throw error;}
 }
 function startLoading(){if(ready){resume();return Promise.resolve(true);}setStatus('Carregando controles do editor…');if(loading)return loading;loading=prepare().then(value=>{loading=null;if(active())resume();else ground?.configure?.({visible:false});return value;},error=>{loading=null;showError(error);throw error;});loading.catch(()=>{});return loading;}
 function install(o){options=o||options;if(installing)return installing;installing=Promise.resolve().then(()=>{if(disposed||!root.document)return false;const doc=root.document;tools=doc.getElementById('tools');const flight=tools?.querySelector('.pvt-flight-controls');if(!tools||!flight)return false;attachStyles(doc);makePanel(doc);ensureLauncher(doc,flight);bindPointerTarget(options?.canvas);watchTools(doc);doc.defaultView?.addEventListener('pagehide',event=>{if(event.persisted)closePanel();else dispose();});return true;}).catch(error=>{installing=null;throw error;});return installing;}
 function dispose(){if(disposed)return;disposed=true;life++;suspend();toolObserver?.disconnect();panelObserver?.disconnect();pointerBindings.splice(0).forEach(remove=>remove());ground?.dispose?.();ground=null;ready=false;wrapper?.remove();launcher?.closest('.pvt-inline-sound-launcher-row')?.remove();}
 const api=Object.freeze({install,active,view(eye,focus){if(!disposed&&ready&&(active()||desk?.mapVisible?.())){ground.view(eye,focus);if(heatVisible())ground.tick(1.6,true);}},draw(vp,geometry){if(active()){ground.overlay(geometry,desk.brush());ground.draw(vp);}},down(e){if(!active()||e.button!==0)return false;desk.down(e,ground.pick(e));return true;},move(e){if(active())desk.move(e,ground.pick(e));},up(e){if(active())desk.up(e);},cancel:cancelGesture,leave(){if(active())desk?.leave?.();},dragging:()=>active()&&!!desk?.dragging(),close:closePanel,dispose});root.PVT_INLINE_SOUND_DESK=api;
})(globalThis);
