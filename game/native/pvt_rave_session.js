/* Rave session controls. One keyboard owner above the existing HUD and deck.
 * The game owns persistence, rules and pause state. This module owns focus and presentation. */
(function(root){
  'use strict';
  const doc=root.document,G=root.PVT_RAVE_GRAPHICS;
  let current=null,clearInput=()=>{},gpuFault=null,picker=false,leaving=false;
  const held=new Set(),ignore=new Set();
  const block=e=>{e.preventDefault();e.stopImmediatePropagation();};
  // The launcher opens a dedicated game document. Leave the editor's RMB
  // handlers alone; only its browser context menu is unwanted.
  const raveDocument=root.location?.hostname==='127.0.0.1'&&root.location.pathname==='/adm.html';
  const targetOf=e=>e.composedPath?.()[0]||e.target;
  const editable=el=>el?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
  const sideButton=e=>e.button===3||e.button===4;
  const browserKey=e=>
    ['BrowserBack','BrowserForward'].includes(e.key)||['BrowserBack','BrowserForward'].includes(e.code)||
    e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key)&&!editable(targetOf(e));
  if(raveDocument){
    root.addEventListener('contextmenu',e=>{
      if(e.button!==2)return; // Assistive/keyboard context requests stay native.
      const el=targetOf(e);
      if(editable(el)||el?.closest?.('a[href]'))return;
      e.preventDefault();
    },{capture:true,passive:false});
    for(const name of ['pointerdown','pointerup','mousedown','mouseup','auxclick','click'])
      root.addEventListener(name,e=>{if(sideButton(e))block(e);},{capture:true,passive:false});
  }
  const frozen=()=>leaving||!!current?.active()||gpuFault!==null;
  root.addEventListener('pagehide',()=>{leaving=true;root.PVT_RAVE_FILM_LIVE?.dispose();});
  root.addEventListener('pageshow',()=>{leaving=false;});
  const flush=()=>{for(const key of held)ignore.add(key);clearInput();root.PVT_RAVE_FILM_LIVE?.blur();};
  root.addEventListener('keydown',e=>{
    if(raveDocument&&browserKey(e)){block(e);return;}
    if(!e.repeat)ignore.delete(e.code);
    held.add(e.code);
    if(ignore.has(e.code)){block(e);return;}
    if(current?.active()){current.key(e);return;}
    if(root.PVT_RAVE_FILM_LIVE?.key(e,true))block(e);
  },true);
  root.addEventListener('keyup',e=>{held.delete(e.code);ignore.delete(e.code);root.PVT_RAVE_FILM_LIVE?.key(e,false);},true);
  for(const name of ['pointerdown','pointerup','pointermove','pointercancel','lostpointercapture','click','wheel']){
    root.addEventListener(name,e=>{
      if(current?.active()&&!current.contains(e.target)){block(e);return;}
      if(!frozen()&&root.PVT_RAVE_FILM_LIVE?.pointer(name,e)){block(e);return;}
      if(name==='click'&&(e.target?.id==='rave-file'||e.target?.id==='rave-bosque-file'))picker=true;
    },{capture:true,passive:false});
  }
  // A native MP3/WAV chooser temporarily moves focus out of the app.
  for(const name of ['change','cancel'])doc.addEventListener(name,e=>{
    if(e.target?.id==='rave-file'||e.target?.id==='rave-bosque-file')picker=false;
  },true);
  root.addEventListener('focus',()=>{picker=false;});
  root.addEventListener('blur',()=>{
    // The native Windows app keeps an already-playing deck on focus loss.
    if(!picker&&typeof root.PVT_RAVE_DESKTOP?.finishExit!=='function')current?.background();
    flush();held.clear();
  });
  const css=`
#r9 .slots-mode .save-splash p{text-shadow:0 2px 4px #06111b,0 0 9px #06111b}
/* The home wordmark and both button rows form one column. */
#r9 .splash.slots-mode[data-screen="root"] .intro{
 --entry-measure:608px;
 padding-block:clamp(13px,3vh,38px) clamp(13px,2.4vh,29px)}
#r9 .splash.slots-mode[data-screen="root"] h1.rave-brand,#r9 .splash.slots-mode[data-screen="root"] .save-splash{
 width:min(100%,var(--entry-measure));max-width:none}
#r9 .splash.slots-mode[data-screen="root"] h1.rave-brand{margin:0 0 clamp(14px,2.55vh,25px)}
#r9 .splash.slots-mode[data-screen="root"] h1.rave-brand img{width:50%;height:auto;margin-inline:auto}
@media(max-height:730px){
 #r9 .splash.slots-mode[data-screen="root"] .intro{
  --entry-measure:clamp(234px,calc((100vh - 217px) * 1.33945),608px)}
}
@media(max-width:520px) and (max-height:600px){
 #r9 .splash.slots-mode[data-screen="root"] .intro{
  --entry-measure:clamp(218px,calc((100vh - 266px) * 1.33945),608px)}
}
@media(max-width:540px){#r9 .splash.slots-mode{background-image:linear-gradient(90deg,#06111bed,#06111b98 80%,#06111b45)}}
#r9 .session-mask{position:absolute;inset:0;z-index:75;display:grid;place-items:center;overflow:auto;
  overscroll-behavior:contain;background:#040c14a6;pointer-events:auto;padding:var(--rail)}
#r9 .session-box{background:linear-gradient(135deg,#182c38,var(--panel) 50%);border:1px solid var(--ui-edge);
  border-radius:9px;box-shadow:var(--shadow);width:min(100%,490px);max-height:100%;overflow:auto;overscroll-behavior:contain}
#r9 .session-box[data-page="video"]{width:min(100%,570px)}
#r9 .session-box[data-page="dawn"]{width:min(100%,560px)}
#r9 .session-box[data-page="dawn"] .stats.results{grid-template-columns:repeat(3,minmax(0,1fr))}
#r9 .session-box .session-heading{display:flex;align-items:center;gap:11px;border-bottom:1px solid var(--line);padding:13px 16px}
#r9 .session-heading>svg{color:var(--ui-cyan)}
#r9 .session-heading h2{flex:1;font:600 23px/1.2 var(--head)}
#r9 .session-body{padding:16px;display:grid;gap:13px}
#r9 .session-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
#r9 .session-actions .wide{grid-column:1/-1}
#r9 .session-actions .action{justify-content:start;min-height:39px}
#r9 .session-box .radio .chosen{background:#173843;color:var(--paper);border:1px solid #8bdde07d;box-shadow:inset 0 -2px var(--accent)}
#r9 .session-box .radio{margin-top:6px}
#r9 .session-box .radio button{min-height:35px}
#r9 .session-box select{display:block;max-width:100%;width:100%;padding:8px 9px;background:var(--deep);
  color:var(--paper);font:14px var(--body);border:1px solid var(--ui-edge);border-radius:5px;margin-top:5px}
#r9 .session-box label,#r9 .session-option{font:600 14px/1.24 var(--body);min-width:0}
#r9 .session-text,#r9 .session-state{font:13px/1.45 var(--body);color:#bfd3db;overflow-wrap:anywhere}
#r9 .session-state:empty{display:none}
#r9 .session-state[data-tone="error"]{color:var(--ui-critical)}
#r9 .session-state[data-tone="success"]{color:var(--ui-mint)}
#r9 .session-state[data-tone="alert"]{color:var(--ui-warm)}
#r9 .session-note{padding:10px 12px;background:#0b1924a8;border:1px solid var(--ui-edge);border-radius:6px;display:grid;gap:4px}
#r9 .session-note b{font:600 16px/1.34 var(--head)}
#r9 .session-menu{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
#r9 .session-menu button{min-height:39px;padding:8px 11px;border-radius:5px;background:var(--ui-fill);border:1px solid var(--ui-edge)}
#r9 .session-menu button{min-width:0;justify-content:center}
#r9 .slots-mode .save-extra{font:12px/1.35 var(--body);color:#bad3db}
#r9 .slots-mode .save-choice:disabled{background:var(--ui-fill);color:var(--muted);border-color:var(--line)}
#r9 .hud>.top{right:calc(var(--rail) + 94px)}
#r9 .session-toggle{position:absolute;right:calc(var(--rail) + 47px);top:var(--rail);pointer-events:auto;z-index:12;
  width:40px;height:41px;border-radius:6px;background:var(--ui-fill);border:1px solid var(--ui-edge)}
#r9 .session-box .session-screen{margin-top:auto;font-size:13px;padding:7px}
#r9 .session-box .session-screen[aria-pressed="true"]{color:var(--accent)}
@media(max-width:850px){
  #r9 .hud>.top{right:calc(var(--rail) + 47px)}
  #r9 .session-toggle{top:calc(var(--rail) + 40px);right:var(--rail);height:33px;width:35px}
}
@media(max-width:470px){
  #r9 .session-body{padding:12px;gap:10px}
  #r9 .session-menu{gap:6px}#r9 .session-menu button{padding:7px 4px;font-size:13px}
  #r9 .session-actions .action{padding:9px;font-size:13px}
}
@media(max-width:350px){#r9 .session-menu button{gap:4px;padding:6px 2px;font-size:12px}#r9 .session-actions{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){#r9 .session-box *{transition:none;animation:none;scroll-behavior:auto}}
`;
  const dates=at=>at?new Date(at).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
  function mount({box,mixer,getView,release,actions,openSave}){
    const {icon:I,safe:E,money:R}=root.PVT_RAVE_THEME,{button:B}=root.PVT_RAVE_PANELS;
    const io=actions.sessionIO,mask=doc.createElement('section'),style=doc.createElement('style');
    style.textContent=css;doc.head.append(style);
    mask.className='session-mask';mask.hidden=true;
    mask.innerHTML='<article class="session-box" role="dialog" aria-modal="true" aria-labelledby="session-title"></article>';
    box.append(mask);
    const panel=mask.querySelector('article');
    let page='',backTo='',draft=null,returnFocus=null,lastAction=null,confirmId='',busy=false,contextMessage='';
    let travelPrompt=null,dawnCard=null;
    const active=()=>!!page;
    const button=(id,icon,label,cls='',enabled=true,value='')=>
      B('session-'+id,I(icon,18)+E(label),'action '+cls,enabled,value);
    const note=(title,description)=>'<div class="session-note"><b>'+E(title)+'</b><p class="session-text">'+E(description)+'</p></div>';
    const row=content=>'<div class="session-actions">'+content+'</div>';
    const text=content=>'<p class="session-text">'+E(content)+'</p>';
    const actionsForMenu=()=>'<div class="session-menu">'+
      button('load','list','Carregar')+button('video','circuits','Opções')+button('exit','power','Sair')+'</div>';
    function announce(message,tone='info'){
      const el=panel.querySelector('.session-state');if(!el)return;
      el.dataset.tone=tone;el.innerHTML=message?I(tone,16)+' '+E(message):'';
    }
    function focusButton(id,value=''){
      const el=panel.querySelector((id==='back'?'.session-actions ':'')+'[data-do="session-'+id+'"]'+(value?'[data-value="'+value+'"]':''));
      (el&&!el.disabled?el:panel.querySelector('h2'))?.focus?.({preventScroll:true});
    }
    function releaseFocus(){
      page='';mask.hidden=true;panel.innerHTML='';
      for(const el of box.children)if(el!==mask)el.inert=false;
      const previous=returnFocus;returnFocus=null;
      try{root.PVT_RAVE_SOUND?.pauseUI?.(false);}catch(error){console.warn('Falha ao reativar os sons da interface:',error);}
      try{flush();if(previous?.isConnected&&previous.getClientRects?.().length)previous.focus?.({preventScroll:true});}
      catch(error){console.warn('Falha ao restaurar o foco após a pausa:',error);}
    }
    const full=()=>!!doc.fullscreenElement;
    const videoDescription={
      low:'Menos reflexos e detalhes na madeira, nas nuvens e na água.',
      medium:'Equilíbrio entre nitidez, luzes e custo de renderização.',
      high:'Mais luzes, texturas nítidas em ângulo e reflexo do céu na água.',
      ultra:'Ondas e relevo mais detalhados. Usa mais memória e exige mais da placa gráfica.'
    };
    function select(key,title,options){
      return '<label>'+E(title)+'<select data-display="'+key+'">'+
        Object.entries(options).sort(([a],[b])=>a==='auto'?-1:b==='auto'?1:0).map(([value,label])=>
          '<option value="'+value+'"'+(value===draft[key]?' selected':'')+'>'+E(label)+'</option>').join('')+'</select></label>';
    }
    function video(){
      const chosen=G.levels[draft.quality],screen=full();
      const view=G.target(root.innerWidth,root.innerHeight,draft);
      const isChanged=!G.status().storageOK||JSON.stringify(draft)!==JSON.stringify(G.settings());
      return '<div><div class="session-option" id="session-profile">Qualidade gráfica</div>'+
        '<div class="radio" role="group" aria-labelledby="session-profile">'+Object.entries(G.levels).map(([id,l])=>
          B('session-level',l.label,id===draft.quality?'chosen':'',true,id,'',id===draft.quality)).join('')+'</div></div>'+
        note(chosen.label+' · escala de '+Math.round(view.scale*100)+'% · até '+chosen.lights+' luzes por área',videoDescription[draft.quality])+
        row(select('resolution','Resolução do jogo',G.resolutions)+select('scale','Escala 3D',G.scales)+
          select('aa','Suavização de bordas',G.antialias)+select('exposure','Exposição',G.exposure)+
          select('bloom','Brilho das fontes',G.bloom)+select('motion','Transição de câmera',G.motion)+
          B('session-screen',I('overview',18)+(screen?'Sair da tela cheia':'Tela cheia'),
            'action session-screen wide',screen||!!(doc.fullscreenEnabled&&doc.documentElement?.requestFullscreen),'','',screen))+
        text('A escala muda só o 3D e preserva a proporção da janela. '+
          (root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'Movimento reduzido pelo sistema.':
           draft.quality==='low'?'O Leve mantém a câmera sem desfoque.':'Brilho difuso disponível em Alto e Ultra.'))+
        '<div class="session-note session-text" data-output></div>'+
        row(button('default','reset','Padrão')+button('apply','check','Aplicar','primary',isChanged));
    }
    function refreshOutput(){
      if(page!=='video')return;
      const out=panel.querySelector('[data-output]'),s=G.status();
      const want=G.target(root.innerWidth,root.innerHeight,draft);
      out.textContent='Janela '+root.innerWidth+' × '+root.innerHeight+' · cena atual '+s.width+' × '+s.height+
        ' · '+s.activeAA+'. '+(s.failedAA?'Filtros indisponíveis nesta GPU. ':s.meterUnavailable?'Exposição fixa nesta GPU. ':'')+
        'Após aplicar, '+want.width+' × '+want.height+(want.limited?' (limite seguro do dispositivo).':'.');
    }
    function draw(next,focus='',value=''){
      if(!page){
        root.PVT_RAVE_SOUND?.pauseUI?.(true);
        returnFocus=doc.activeElement;mixer.open=false;release();
        for(const el of box.children)if(el!==mask)el.inert=true;
        mask.hidden=false;flush();
      }
      page=next;panel.dataset.page=page;
      const v=getView(),playing=!!v?.started;
      let title,icon,body,message='',tone='info',canClose=true;
      if(page==='pause'){
        const status=io.status(),slot=v.saveId?String(v.saveId).split(':').pop():'base';
        const tag=status.info?.label||(slot==='base'?'Partida original':'Partida '+slot.slice(-6).toUpperCase());
        title='Jogo pausado';icon='pause';focus||='resume';
        body=note((v.daytime?'Montagem':v.festival?'Festival':'Noite '+v.n.night)+' · '+v.op.phase.clock+' · '+R(v.money.cash),
          v.kit.lot.name+' · '+(v.construction?'Tycoon':'Clássico')+' · '+tag)+
          text((status.pending?'Há mudanças sem salvar. ':status.info?.at?(status.info.kind==='manual'?'Salva em ':'Salva automaticamente em ')+dates(status.info.at)+'. ':'')+
            'Ao carregar, escolha a música de novo.')+
          (status.music?text('A música que estava tocando volta ao retomar o jogo.'):'')+
          row(button('resume','play','Retomar jogo','wide primary')+button('video','circuits','Opções')+
            button('save','check','Salvar partida')+button('list','list','Carregar partida')+
            button('menu','back','Menu inicial')+(io.campaignView?.()?button('campaign','map',io.campaignView().heading):'')+
            button('exit','power','Sair do jogo','wide warn'));
        if(status.error){message=status.error;tone='error';}
        else if(status.waiting)message='Finalizando uma operação. Aguarde antes de salvar.';
        else if(status.info?.degraded||status.info?.at&&!status.info.backup){message='Partida salva. A cópia de recuperação não foi atualizada.';tone='alert';}
        else if(status.info?.recovered){message='Partida recuperada neste espaço.';tone='success';}
      }else if(page==='dawn'&&dawnCard){
        title='Balanço da noite '+dawnCard.number;icon='report';focus='back';
        body=root.PVT_RAVE_PANELS.closingReport(v.dayReport)+text('07:00 · A próxima noite abre às 22h.')+
          (v.dawnSkipReason?text(v.dawnSkipReason+' Continue organizando para a entrega chegar.'):'')+
          row(button('dawn-advance','arrow','Avançar para a próxima noite','wide primary',io.dawnAllowsAdvance(dawnCard))+
            button('back','back','Continuar organizando a festa','wide'));
      }else if(page==='campaign'){
        const c=io.campaignView();title=c.heading;icon='map';focus='back';
        body=note(c.place,c.city)+text(c.status)+text(c.score)+
          row(button('back','back',c.travel?'Ficar aqui':'Voltar')+
            (c.travel?button('travel','arrow','Ir a '+c.next,'primary'):''));
      }else if(page==='travel'){
        const route=io.campaignView();title='Partir para '+route.next+'?';icon='map';focus='back';
        body=note(route.place,route.city)+text(travelPrompt.warning)+
          row(button('back','back','Ficar aqui')+button('depart','arrow',travelPrompt.action,'wide warn'));
      }else if(page==='video'){
        title='Opções de vídeo';icon='circuits';body=video();
        if(!focus){focus='level';value=draft.quality;}
        if(!G.status().storageOK){message='Preferências indisponíveis ou inválidas. Os ajustes continuam disponíveis nesta sessão.';tone='alert';}
      }else if(page==='lost'){
        title='Vídeo interrompido';icon='alert';canClose=false;focus='restore';
        body=text(contextMessage)+text('Reabra em modo Leve para recriar o cenário. Escolha a música outra vez ao voltar.')+
          row(button('restore','reset',playing?'Salvar e reabrir':'Reabrir em modo Leve','wide primary'));
      }else if(page==='ended'){
        title='Sessão encerrada';icon='power';focus='back';
        body=text('Feche a janela ou volte ao menu.')+button('back','back','Voltar ao menu','primary');
      }else if(page==='recover'){
        title='Recuperar partida';icon='alert';focus='back';
        const copy=actions.slots().find(x=>x.id===confirmId&&x.recoverable);
        const ref=copy?copy.label+(Number.isSafeInteger(copy.revision)?' · revisão '+copy.revision:'')+
          (copy.savedAt?' · '+dates(copy.savedAt):''):'Cópia indisponível';
        body=note(ref,'A gravação está incompleta. A cópia vai substituí-la e você perderá o progresso posterior a ela.')+
          row(button('back','back','Cancelar')+button('confirm','check','Recuperar','primary'));
      }else{
        title=page==='exit'?'Sair do jogo?':page==='menu'?'Voltar ao menu?':'Carregar outra partida?';
        icon=page==='exit'?'power':page==='list'?'list':'back';focus='back';
        body=text(playing?(io.status().pending?'Há mudanças sem salvar. ':'')+
          'A partida será salva antes de sair. As prévias sem confirmação e a seleção de música ficam nesta sessão.':
          'Suas partidas salvas serão mantidas.')+(page==='exit'?text('Se a janela não fechar, feche-a manualmente.'):'')+
          row(button('back','back','Cancelar')+button('confirm',icon,playing?(page==='exit'?'Salvar e sair':'Salvar e voltar'):'Sair',page==='exit'?'warn':'primary'));
      }
      panel.innerHTML='<header class="session-heading">'+I(icon,24)+'<h2 id="session-title" tabindex="-1">'+E(title)+'</h2>'+
        (canClose?B('session-back',I('close',18),'icon',true,'','Voltar · Esc'):'')+'</header>'+
        '<div class="session-body">'+body+'<div class="session-state" role="status" aria-live="polite"></div></div>';
      if(message)announce(message,tone);
      if(page==='video'){refreshOutput();root.requestAnimationFrame(()=>root.requestAnimationFrame(refreshOutput));}
      focusButton(focus,value);
    }

    function dawn(data){
      const v=getView();
      if(page||busy||!v?.started||!v.daytime||!v.dayReport?.totals||v.dayReport.number!==data?.number||
         v.critical?.phase||v.festivalDead||!io.pause(false))return false;
      dawnCard=data;
      try{draw('dawn');return true;}
      catch(error){
        dawnCard=null;io.resume();releaseFocus();
        console.warn('O balanço automático não pôde ser aberto.',error);return false;
      }
    }
    function finishDawn(advance=false){
      if(page!=='dawn'||!dawnCard)return;
      if(advance&&!io.dawnAllowsAdvance(dawnCard)){announce(io.dawnSkipReason?.()||'A próxima noite ainda não pode ser aberta.','alert');return;}
      if(!io.resume()){announce('Aguarde para retomar a montagem.','alert');return;}
      dawnCard=null;releaseFocus();
      if(advance)actions['skip-day']();
    }
    function pause(background=false){
      if(page||busy||!getView()?.started||!io.pause(background))return false;
      draw('pause');return true;
    }
    function back(){
      if(busy||page==='lost')return;
      if(page==='dawn'){finishDawn();return;}
      if(page==='travel'){io.stayTravel();travelPrompt=null;draw('campaign');return;}
      if(page==='exit'&&backTo==='lost'){draw('lost','restore');return;}
      if(page==='pause'){
        if(!io.resume(true)){announce(io.resumeIssue(true),'alert');return;}
        releaseFocus();io.afterPauseMenu();return;
      }
      if(backTo==='pause'&&getView()?.started){draw('pause',lastAction||'resume');return;}
      releaseFocus();
    }
    function finishExit(){
      const closeWindow=()=>{
        if(root.PVT_RAVE_DESKTOP?.finishExit){root.PVT_RAVE_DESKTOP.finishExit();return true;}
        // Only this game window, and only when the browser permits it.
        if(root.opener||root.history?.length===1||root.matchMedia?.('(display-mode: standalone)')?.matches){
          try{root.close?.();}catch{}
        }
      };
      if(getView()?.started)io.finish('exit',closeWindow);
      else{closeWindow();draw('ended');}
    }
    async function act(id,value=''){
      if(busy)return;
      if(id==='pause'){pause();return;}
      if(id==='load'){openSave('continue');return;}
      if(id==='back'||id==='resume'){back();return;}
      if(page==='dawn'){if(id==='dawn-advance')finishDawn(true);return;}
      if(['video','exit','menu','list','recover','campaign'].includes(id)){
        backTo=page==='pause'?'pause':page==='lost'?'lost':'entry';lastAction=id;
        if(id==='video')draft=G.settings();
        if(id==='recover')confirmId=value;
        draw(id);return;
      }
      if(!active())return;
      busy=true;
      try{
        if(id==='travel'&&page==='campaign'){
          travelPrompt=io.previewTravel();
          if(!travelPrompt?.ok)announce(travelPrompt?.message||'Próximo mapa indisponível. Sua festa continua aqui.','alert');
          else draw('travel');
        }else if(id==='depart'&&page==='travel'&&travelPrompt?.ok){
          announce('Guardando a conquista e abrindo o próximo mapa…');await io.commitTravel();
        }else if(id==='save'){
          const saved=io.save();draw('pause','save');
          announce(saved?.backup===false?'Partida salva. Não foi possível atualizar a cópia de recuperação.':
            'Partida salva'+(saved?.at?' · '+dates(saved.at):''),saved?.backup===false?'alert':'success');
        }else if(id==='level'&&Object.hasOwn(G.levels,value)){
          draft.quality=value;draw('video','level',value);
        }else if(id==='default'){
          draft={...G.defaults};draw('video','default');
        }else if(id==='apply'){
          const ok=G.apply(draft);draft=G.settings();draw('video');
          announce(ok?'Vídeo atualizado.':'Os ajustes valem só para esta sessão.',ok?'success':'alert');
        }else if(id==='screen'){
          if(full())await doc.exitFullscreen();else await doc.documentElement.requestFullscreen();
          if(page==='video')draw('video','screen');
        }else if(id==='confirm'){
          if(page==='recover'){
            releaseFocus();await actions['save-open'](confirmId,true);
          }else if(page==='exit')finishExit();
          else if(page==='menu'||page==='list')io.finish(page);
        }else if(id==='restore'&&page==='lost'){
          G.apply(G.safe);io.finish('restore');
        }
      }catch(error){
        if(id==='depart'){io.stayTravel();travelPrompt=null;if(page==='travel')draw('campaign');}
        if(page==='lost'&&id!=='restore')return;
        announce(id==='screen'?'Não foi possível mudar o modo de tela.':error.message||'Não foi possível concluir.','error');
      }finally{busy=false;}
    }
    panel.addEventListener('change',e=>{
      const control=e.target?.dataset?.display;
      if(page!=='video'||!['resolution','scale','aa','motion','bloom','exposure'].includes(control))return;
      draft[control]=e.target.value;draw('video');
      panel.querySelector('[data-display="'+control+'"]')?.focus?.();
    });
    function key(e){
      if(!active())return;
      e.stopImmediatePropagation();
      if(e.code==='Escape'){e.preventDefault();if(!e.repeat)back();return;}
      if(e.code==='Tab'){
        e.preventDefault();
        const controls=Array.from(panel.querySelectorAll('button,select,input')).filter(x=>!x.disabled&&!x.hidden);
        const pos=controls.indexOf(doc.activeElement);
        controls[(pos+(e.shiftKey?(pos<0?0:-1):1)+controls.length)%controls.length]?.focus?.();
        return;
      }
      if(!panel.contains(e.target)||e.repeat&&['Space','Enter','NumpadEnter'].includes(e.code))e.preventDefault();
    }
    function graphicsFailure(restored){
      dawnCard=null;
      if(!active()&&getView()?.started)io.pause(true);
      contextMessage=restored?'Imagem restabelecida.':'Falha de vídeo. O jogo está pausado.';
      draw('lost');
    }
    function desktopClose(){
      if(!root.PVT_RAVE_DESKTOP?.finishExit)return false;
      if(page==='exit')return true;
      if(busy||page&&page!=='pause'&&page!=='lost'){announce('Conclua esta tela para sair do jogo.','alert');return true;}
      if(!page&&getView()?.started&&!pause())return false;
      void act('exit');return true;
    }
    current={active,contains:t=>mask.contains(t),key,act,pause,dawn,actionsForMenu,desktopClose,
      background:()=>pause(true),graphicsFailure};
    root.addEventListener('resize',()=>root.requestAnimationFrame(refreshOutput));
    doc.addEventListener('fullscreenchange',()=>{if(page==='video')draw('video','screen');});
    return current;
  }
  function unavailable(){
    if(doc.getElementById('rave-video-error'))return;
    gpuFault=false;
    const panel=doc.createElement('dialog'),title='Não foi possível abrir o vídeo';
    panel.id='rave-video-error';panel.setAttribute('aria-label',title);
    panel.style.cssText='max-width:min(460px,90vw);border:1px solid #53818d;border-radius:10px;color:#e8f6fb;background:#10212d;padding:22px;font:16px/1.5 system-ui,sans-serif';
    panel.innerHTML='<h2 style="margin:0">'+title+'</h2><p>Falha de vídeo. Tente em modo Leve. Suas partidas foram preservadas.</p>'+
      '<button autofocus style="padding:12px 16px;border:none;border-radius:5px;background:#a6e1e4;color:#10222a;font:600 16px system-ui,sans-serif">Tentar em modo Leve</button>';
    doc.body.append(panel);
    panel.addEventListener('cancel',event=>event.preventDefault());
    panel.querySelector('button').addEventListener('click',()=>{
      if(G.apply(G.safe))root.location.reload();
      else {
        const next=new URL(root.location.href);next.searchParams.set('videoSeguro','1');root.location.replace(next.href);
      }
    });
    if(panel.showModal)panel.showModal();else panel.setAttribute('open','');
  }
  root.PVT_RAVE_SESSION=Object.freeze({mount,frozen,dates,unavailable,desktopClose:()=>current?.desktopClose()===true,flushInput:flush,bindInput(fn){clearInput=fn;},
    graphicsFailure(restored){
      gpuFault=!!restored;
      if(current)current.graphicsFailure(restored);
      else {
        unavailable();
      }
    }});
})(globalThis);
