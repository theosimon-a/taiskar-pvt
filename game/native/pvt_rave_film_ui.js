/* Fragments owned by the existing R30 office panel and #r9 overlay.
 * Pass a dedicated empty element to mount(). No global shortcuts or audio. */
(function(root){
  'use strict';
  const R=root.PVT_RAVE_FILM_RECORD,T=root.PVT_RAVE_THEME,G=root.PVT_RAVE_FILM_FPV;
  const E=T.safe,officeSelection=new WeakMap();
  const choose=(model,current)=>'<button class="fm-choice" type="button" data-film="choose" data-arg="'+
    E(model.id)+'" aria-pressed="'+(model.id===current)+'"><span>'+E(model.name)+'</span><small>'+E(model.state)+'</small></button>';
  function button(key,label,{disabled=false,on=false,icon='',title='',arg='',strong=false}={}){
    return '<button type="button" data-film="'+E(key)+'" data-arg="'+E(arg)+'"'+
      (title?' title="'+E(title)+'" aria-label="'+E(title)+'"':'')+
      (on?' aria-pressed="true"':'')+(disabled?' disabled':'')+(strong?' class="film-cta"':'')+'>'+
      (icon?T.icon(icon,16):'')+E(label)+'</button>';
  }
  const css=[
    '#r9 .fm{font:14px/1.4 var(--body);color:var(--paper);font-variant-numeric:tabular-nums}',
    '#r9 .fm small{font:12px/1.4 var(--body);color:var(--muted)}',
    '#r9 .fm strong{font:600 17px/1.2 var(--head)}',
    '#r9 .fm .fm-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '#r9 .fm button{min-height:34px;padding:6px 11px;border:1px solid var(--line);border-radius:7px;font-size:13px}',
    '#r9 .fm button[aria-pressed=true]{background:var(--wash);color:var(--accent);border-color:var(--accent)}',
    '#r9 .fm button.film-cta:enabled{background:var(--accent);border-color:var(--accent);color:var(--deep)}',
    '#r9 .fm button.film-cta:enabled:hover{filter:brightness(1.08)}',
    '#r9 .fm .fm-office{display:grid;grid-template-columns:minmax(112px,35%) minmax(0,1fr);gap:14px;align-items:center;border-block:1px solid var(--line)}',
    '#r9 .hud .office-console[data-ops="office"] .rave-film-office .fm-office{padding:12px 0;gap:14px}',
    '#r9 .fm button.fm-choice{display:grid;justify-items:start;justify-content:start;gap:1px;padding:5px 8px}',
    '#r9 .fm .fm-choice small{font-size:10px;white-space:nowrap}',
    '#r9 .fm .fm-choice[aria-pressed=true] small{color:inherit}',
    '@container film-card (max-width:450px){#r9 .fm .fm-office{grid-template-columns:1fr}#r9 .fm .fm-model canvas{max-width:190px}}',
    '#r9 .fm .fm-copy{display:grid;gap:9px;min-width:0}',
    '#r9 .fm .fm-model{margin:0;background:radial-gradient(ellipse at 50% 50%,var(--wash),transparent 72%);text-align:center}',
    '#r9 .fm .fm-model canvas{display:block;width:100%;max-width:360px;margin:auto}',
    '#r9 .fm .fm-model figcaption{color:var(--muted);letter-spacing:.1em;font:600 10px/1.3 var(--head)}',
    '#r9 .fm .fm-strip{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);pointer-events:auto;display:grid;gap:8px;padding:11px 13px;background:color-mix(in srgb,var(--deep) 92%,transparent);border:1px solid var(--line);box-shadow:var(--shadow);border-radius:12px}',
    '#r9 .fm .fm-strip>div{min-width:0}',
    '#r9 .fm .fm-reel{display:flex;align-items:center;gap:4px;width:min(650px,85vw);overflow-x:auto;padding:3px;scrollbar-width:thin}',
    '#r9 .fm .fm-reel button{display:flex;flex-direction:column;align-items:flex-start;min-width:54px;gap:2px;padding:5px 8px}',
    '#r9 .fm .fm-reel button small{font-size:10px}',
    '#r9 .fm .fm-live{font:600 12px/1.3 var(--head);color:var(--teal);margin-left:auto;overflow-wrap:anywhere}',
    '#r9 .fm .fm-projects{width:min(650px,85vw);display:grid;grid-template-columns:minmax(0,1fr);gap:7px}',
    '#r9 .fm .fm-project-list{display:grid;align-content:start;gap:4px;max-height:min(192px,25vh);overflow:auto;scrollbar-width:thin;padding:2px}',
    '#r9 .fm button.fm-project-row{display:flex;align-items:baseline;justify-content:space-between;text-align:left;gap:8px;min-width:0;background:var(--deep)}',
    '#r9 .fm .fm-project-row span{min-width:0;overflow-wrap:anywhere}',
    '#r9 .fm .fm-project-row small{flex:none;font-variant-numeric:tabular-nums}',
    '#r9 .fm .fm-project-name{flex:1;min-width:8em;background:var(--deep);color:var(--paper);border:1px solid var(--line);border-radius:7px;font:inherit;padding:6px 9px;min-height:34px}',
    '#r9 .fm .fm-project-name:focus-visible{outline:2px solid var(--accent);outline-offset:1px}',
    '#r9 .fm .fm-project-count{margin-left:auto}',
    '#r9 .fm .fm-project-title{overflow-wrap:anywhere}',
    '#r9 .fm .fm-library{max-height:none;overflow:visible}',
    '#r9 .fm .fm-clock{font:600 15px/1.3 var(--head);color:var(--accent)}',
    '#r9 .fm .fm-bar{height:2px;background:var(--line);overflow:hidden}',
    '#r9 .fm .fm-bar i{display:block;background:var(--accent);height:100%;transform-origin:left}',
    '#r9 .fm .fm-flight{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
    '@media(max-width:650px){#r9 .fm .fm-projects{width:80vw}#r9 .fm .fm-strip.fm-library{max-height:none;overflow:visible}#r9 .fm .fm-office{grid-template-columns:1fr}#r9 .fm .fm-model canvas{max-width:230px}#r9 .fm .fm-strip{bottom:8px;max-height:58vh;overflow:auto;max-width:calc(100% - 16px)}#r9 .fm button{padding:6px 9px}#r9 .fm .fm-reel{width:80vw}}'
  ].join('\n');
  function unavailable(c,price){
    const o=c.office;
    if(c.frozen||c.busy)return 'Aguarde para comprar ou trocar de drone.';
    if(!o)return 'Use o computador da Produção.';
    const notes=[];
    if(Number.isSafeInteger(price)&&Number.isSafeInteger(o.cash)&&o.cash-price<(o.reserve??0)){
      notes.push(o.reserve>0?'Caixa insuficiente. Além do preço, reserve '+T.money(o.reserve)+' para a operação.':
        'Caixa insuficiente para a compra.');
    }
    if(o.night<o.minNight||c.tier<o.minTier)notes.push('Disponível a partir da noite '+o.minNight+', no terreno nível '+o.minTier+'.');
    else if(o.day&&!o.festival)notes.push('Compre na preparação das 22h, antes de abrir a pista.');
    else if(o.ended||!o.festival&&(!o.beforePlay||o.openingLocked))notes.push('Compre na próxima noite, antes de abrir a pista.');
    if(o.pendingFuel&&!o.ended&&o.beforePlay)notes.push('Aguarde a entrega de diesel.');
    else if(o.fuelMl<o.minFuelMl)notes.push('Mínimo de '+T.dec(o.minFuelMl/1000)+' L de diesel no tanque.');
    if(!o.local)notes.push('Use o computador da Produção.');
    return notes.join(' ')||(o.festival?'A compra não está disponível agora.':'A compra não está disponível agora. Tente novamente antes de abrir a pista.');
  }
  function officeView(c,id){
    if(!c.office&&(!c.dock||c.tier<2||c.closed))return null;
    const options=R.catalog.filter(m=>c.owned.includes(m.id)||c.quote?.[m.id]?.allowed===true||
      Number.isSafeInteger(c.office?.prices?.[m.id]));
    if(!options.length)return null;
    const priceFor=id=>c.quote?.[id]?.price??c.office?.prices?.[id];
    const choices=options.map(m=>({...m,state:c.owned.includes(m.id)?
      (c.film?.active===m.id?'Em uso':'Guardado no depósito'):
      Number.isSafeInteger(priceFor(m.id))?T.money(priceFor(m.id)):'À venda'}));
    const d=choices.find(m=>m.id===id)||choices[0],owned=c.owned.includes(d.id),active=owned&&c.film?.active===d.id,q=c.quote?.[d.id];
    const price=priceFor(d.id);
    const available=!!c.dock&&!c.closed&&c.local&&!c.frozen&&!c.busy&&c.writable;
    const offer=available&&q?.allowed===true;
    const disabled=active||!available||(!owned&&!offer);
    const action=owned?(active?'Em uso':'Equipar '+d.name):
      Number.isSafeInteger(price)?'Comprar · '+T.money(price):'Aguardar oferta';
    const note=owned?(active?(c.closed?'Drone equipado. Pilote na próxima noite.':
        'Feche a Central e clique no drone da Produção para pilotar.'):(available?
        'Equipar mantém os projetos salvos.':'Troque de drone no computador da Produção, fora do período diurno.')):
      offer?'Compra permanente nesta partida. Seu primeiro drone libera o editor.':unavailable(c,price);
    return {d,choices,owned,active,disabled,action,note,quotePrice:offer?q.price:null};
  }
  function officeMarkup(view){
    if(!view)return '';
    const {d,choices,owned,active,disabled,action,note,quotePrice}=view;
    return '<section class="fm-office" aria-label="Film Maker">'+
      '<figure class="fm-model"><canvas width="480" height="300" role="img" aria-label="Drone FPV '+E(d.name+' · '+d.finish)+'"></canvas>'+
      '<figcaption>FILM MAKER&nbsp; / &nbsp;FPV</figcaption></figure><div class="fm-copy"><strong>Film Maker</strong>'+
      '<div class="fm-line" role="group" aria-label="Modelos de drone">'+choices.map(m=>choose(m,d.id)).join('')+'</div>'+
      '<span>'+E(d.finish)+'</span><div class="fm-line">'+button(owned?'equip':'buy',action,
        {strong:!active,disabled,arg:owned?d.id:quotePrice===null?'':d.id+'|'+quotePrice,icon:active?'success':''})+'</div>'+
      '<small>'+E(note)+'</small></div></section>';
  }
  const office=(c,id)=>officeMarkup(officeView(c,id));
  const line=content=>'<div class="fm-line">'+content+'</div>';
  const projectInfo=p=>p.points.length+' '+(p.points.length===1?'ponto':'pontos')+' · '+T.time(Math.max(0,p.points.length-1)*5);
  function projects(focused,f,state){
    const {form,confirm,draft}=state,all=f.projects;
    const list=all.length?'<div class="fm-project-list" role="group" aria-label="Trajetos salvos">'+
      all.map(p=>'<button type="button" class="fm-project-row" data-film="project-pick" data-arg="'+E(p.id)+'" aria-pressed="'+
        (focused?.id===p.id)+'"><span>'+E(p.name)+'</span><small>'+E(projectInfo(p))+'</small></button>').join('')+'</div>':
      '<small>Nenhum trajeto salvo. Crie seu primeiro projeto.</small>';
    let actions;
    if(form){
      const rename=form==='rename';
      actions=line('<input class="fm-project-name" type="text" aria-label="Nome do projeto" maxlength="'+R.MAX_TITLE+
        '" autocomplete="off" spellcheck="false" placeholder="Nome do projeto" value="'+E(draft)+'">'+
        button('project-save',rename?'Salvar nome':'Criar',{strong:true})+button('project-cancel','Cancelar'));
    }else if(confirm&&confirm===focused?.id){
      actions=line('<span>Excluir '+E(focused.name)+'?</span>'+
        button('project-confirm','Excluir projeto',{arg:focused.id,strong:true})+button('project-cancel','Cancelar'));
    }else{
      actions=line(button('project-play','Play',{icon:'play',strong:true,disabled:!focused?.points.length})+
        button('project-new','Novo projeto',{disabled:all.length>=R.MAX_PROJECTS})+
        button('project-rename','Renomear',{disabled:!focused})+button('project-delete','Excluir',{disabled:!focused}));
    }
    return '<div class="fm-projects">'+list+actions+'</div>';
  }
  function strip(c,s,state={}){
    if(!s.owns||c.frozen||!c.film||c.closed)return '';
    const f=c.film,d=R.find(f.active),points=f.points,i=s.selection;
    const playable=['play','hold','takeoff'].includes(s.mode);
    const ready=s.mode==='edit',preview=s.mode==='preview',pilot=f.mode==='mouse';
    const onLibrary=ready&&state.library===true,active=f.projects.find(p=>p.id===f.projectId);
    const chosen=f.projects.find(p=>p.id===state.picked)||active;
    const tip=pilot?'Arraste com o mouse para olhar':'Num 8 olha acima · 5 abaixo · 4 esquerda · 6 direita';
    const title=s.mode==='return'?'Retorno à Central':onLibrary?'Projetos':playable?(s.external?'Visão externa':'Primeira pessoa'):'Trajeto';
    const reel=!points.length?'':'<div class="fm-reel" role="group" aria-label="Pontos do trajeto">'+
      points.map((_,j)=>'<button type="button" data-film="select" data-arg="'+j+'" aria-label="Ver ponto '+(j+1)+'"'+
        (i===j?' aria-pressed="true"':'')+(!ready?' disabled':'')+'><span>'+String(j+1).padStart(2,'0')+
        '</span><small>'+T.time(j*5)+'</small></button>').join('')+'</div>';
    let out='<section class="fm-strip'+(onLibrary?' fm-library':'')+'" aria-label="Film Maker"><div class="fm-flight"><strong>'+E(d.name)+' · '+title+
      '</strong><span class="fm-live" role="status">'+E(s.signal)+'</span></div>';
    if(ready||preview){
      out+=line(button('project-library','Projetos · '+f.projects.length,{on:onLibrary,disabled:!ready})+
        (onLibrary?'':active?'<span class="fm-project-title">'+E(active.name)+'</span>':'<small>Crie um projeto em Projetos.</small>')+
        (onLibrary?'<small class="fm-project-count">'+f.projects.length+' / '+R.MAX_PROJECTS+'</small>':''));
      if(onLibrary){
        out+=projects(chosen,f,state)+line(button('exit','Esc · Encerrar'));
      }else{
        out+=reel;
        if(points.length>0)out+=line(button('earlier','Antecipar',{disabled:!ready||i<1})+
          button('later','Adiar',{disabled:!ready||i<0||i>=points.length-1})+
          button('remove','Remover ponto',{disabled:!ready||i<0}));
        out+=line(button('capture','P · Guardar ponto',{icon:'pin',disabled:!ready||!active||points.length>=96})+
          button('play','Play',{icon:'play',strong:true,disabled:!ready||!points.length})+
          button('mouse','Mouse',{on:pilot,disabled:!ready})+button('numpad','Teclado numérico',{on:!pilot,disabled:!ready})+
          button('exit','Esc · Encerrar'));
        out+='<small>WASD move · Espaço sobe · R desce · Shift acelera · '+tip+'</small>';
      }
    }else if(playable){
      out+=(active?'<span class="fm-project-title">'+E(active.name)+'</span>':'')+
        '<div class="fm-bar"><i></i></div>'+line('<span class="fm-clock"></span>'+
        button('switch',s.external?'V · Primeira pessoa':'V · Ver drone',{icon:'eye'})+
        button('edit','Editar')+button('exit','Esc · Encerrar'));
    }
    return out+'</section>';
  }
  // The menu owns placement, focus and UI sounds. Mount a separate instance
  // for each host. Call update on changed office state or director samples.
  function mount(container,kind,film,context,afterAction=()=>{}){
    const isOffice=kind==='office';
    let selected=(isOffice?officeSelection.get(film):null)||context().film?.active||R.id,previous=null;
    let library=true,picked=null,form=null,confirm=null,draft='',focusName=false;
    const resetForm=()=>{form=confirm=null;draft="";};
    const getName=()=>container.querySelector('.fm-project-name');
    const chosen=f=>f?.projects.find(p=>p.id===picked)||f?.projects.find(p=>p.id===f.projectId);
    function open(play,id=null){
      const f=context().film,p=id===null?chosen(f):f?.projects.find(p=>p.id===id);
      if(!p||!film.openProject(p.id))return false;
      resetForm();library=false;picked=null;
      return play?film.play():true;
    }
    function saveName(){
      const p=chosen(context().film);
      const ok=form==='new'?film.createProject(draft):form==='rename'&&p&&film.renameProject(p.id,draft);
      if(ok){picked=form==='new'?context().film?.projectId:p.id;resetForm();}
      return !!ok;
    }
    container.classList.add('fm');
    function update(){
      const c=context(),s=film.status();
      const view=isOffice?officeView(c,selected):null;
      if(!isOffice&&(!s.owns||s.mode==='return')){library=true;picked=null;resetForm();}
      const signature=isOffice?JSON.stringify([
        view?.d.id,view?.choices.map(d=>[d.id,d.state]),view?.owned,view?.active,view?.disabled,view?.action,view?.note,view?.quotePrice,c.low
      ]):JSON.stringify([s.mode,s.owns,s.selection,s.signal,s.external,c.film?.revision,c.film?.mode,c.frozen,c.closed,library,picked,form,confirm]);
      if(signature!==previous){
        const focus=container.ownerDocument?.activeElement;
        const prior=focus&&container.contains(focus)?focus.dataset:null;
        const prevName=focus&&focus===getName()?[focus.selectionStart,focus.selectionEnd]:null;
        const left=container.querySelector('.fm-reel')?.scrollLeft;
        const top=container.querySelector('.fm-project-list')?.scrollTop;
        previous=signature;container.innerHTML=isOffice?officeMarkup(view):strip(c,s,{library,picked,form,confirm,draft});
        const name=getName();
        if(name&&(focusName||prevName)){
          name.focus({preventScroll:true});
          if(focusName)name.select();else name.setSelectionRange(...prevName);
          focusName=false;
        }else if(prior?.film){
          const buttons=[...container.querySelectorAll('button[data-film]:enabled')];
          const next=buttons.find(b=>b.dataset.film===prior.film&&b.dataset.arg===prior.arg)||
            (isOffice?buttons.find(b=>b.dataset.film==='choose'&&b.dataset.arg===view?.d.id):
              buttons[0]);
          next?.focus({preventScroll:true});
        }
        const canvas=container.querySelector('canvas');
        if(canvas&&view)G.preview(canvas.getContext('2d'),view.d.id,canvas.width,canvas.height,.62,c.low);
        const reel=container.querySelector('.fm-reel'),list=container.querySelector('.fm-project-list');
        if(reel&&Number.isFinite(left))reel.scrollLeft=left;
        if(list&&Number.isFinite(top))list.scrollTop=top;
        const target=container.querySelector('.fm-reel [aria-pressed=true],.fm-project-list [aria-pressed=true]');
        if(target)target.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      if(isOffice||!s.owns)return;
      const clock=container.querySelector('.fm-clock'),bar=container.querySelector('.fm-bar i');
      if(clock&&bar){
        const time=T.time(s.elapsed)+' / '+T.time(s.duration);
        if(clock.textContent!==time)clock.textContent=time;
        bar.style.transform='scaleX('+(s.duration?s.elapsed/s.duration:1)+')';
      }
    }
    function press(e){
      const t=e.target.closest?.('[data-film]');
      if(!t||t.disabled||!container.contains(t)||context().frozen)return;
      e.preventDefault();e.stopPropagation();
      const k=t.dataset.film,z=t.dataset.arg,parts=z?.split('|')||[];
      const actions={choose:()=>{selected=z;if(isOffice)officeSelection.set(film,z);return true;},
        buy:()=>film.buy(+parts[1],parts[0]),equip:()=>film.equip(z),
        capture:film.capture,earlier:()=>film.move(-1),later:()=>film.move(1),remove:film.remove,select:()=>film.select(+z),
        play:film.play,switch:film.switchView,edit:film.resumeEditor,exit:film.exit,mouse:()=>film.option('mouse'),numpad:()=>film.option('numpad'),
        'project-library':()=>{library=true;resetForm();return true;},
        'project-pick':()=>open(false,z),'project-play':()=>open(true),
        'project-new':()=>{
          const all=context().film.projects;let n=1;
          while(all.some(p=>p.name.toLocaleLowerCase('pt-BR')==='projeto '+n))n++;
          resetForm();form='new';draft='Projeto '+n;focusName=true;return true;
        },
        'project-rename':()=>{const p=chosen(context().film);if(!p)return false;
          resetForm();form='rename';draft=p.name;focusName=true;return true;},
        'project-save':saveName,'project-cancel':()=>{resetForm();return true;},
        'project-delete':()=>{confirm=chosen(context().film)?.id;return !!confirm;},
        'project-confirm':()=>{
          if(!confirm||confirm!==z||!film.deleteProject(z))return false;
          picked=null;resetForm();return true;
        }};
      if(!Object.hasOwn(actions,k))return;
      const ok=actions[k]();update();afterAction({ok,key:k,keyboard:e.detail===0});
    }
    function typeName(e){if(e.target===getName())draft=e.target.value;}
    function formKey(e){
      if(!form||e.isComposing||e.target!==getName()||!['Escape','Enter'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape')resetForm();else saveName();
      update();
    }
    container.addEventListener('click',press);
    container.addEventListener('input',typeName);
    container.addEventListener('keydown',formKey);update();
    return {update,dispose(){
      container.removeEventListener('click',press);container.removeEventListener('input',typeName);
      container.removeEventListener('keydown',formKey);container.replaceChildren();container.classList.remove('fm');
    }};
  }
  root.PVT_RAVE_FILM_UI=Object.freeze({mount,css,office,strip});
})(globalThis);
