/* TAISKAR PVT · Operação
 * View data only. The existing planner and HUD own every action and camera.
 * Requires PVT_RAVE_THEME and PVT_RAVE_PANELS. Load once after panels.
 */
(function(root){
  'use strict';
  const {icon:I,money:R,kw,dec,time,safe:E}=root.PVT_RAVE_THEME;
  const P=root.PVT_RAVE_PANELS;
  const fmt=n=>Number.isFinite(n)?n.toLocaleString('pt-BR'):'—';
  const cash=n=>n===Infinity?'\u221e':Number.isFinite(n)?(n<0?'− ':'')+R(Math.abs(n)):'—';
  const safeQueue=n=>Number.isFinite(n)?n?n+' na fila':'Sem fila':'';
  function reading(v,k){
    const id=root.PVT_RAVE_BUILD.group(k.id),unit=v.flow.services?.byUnit?.[k.id],o=v.op,d=v.depot;
    const say=(text,bad=false)=>({text,bad});
    switch(id){
      case 'stage':return say(fmt(v.flow.dancing)+' na pista');
      case 'gate':return say(v.intermission?'Intervalo':v.flow.gate?safeQueue(v.flow.gate):R(v.money.price)+' / ingresso');
      case 'generator':return o.tripped?say('Disjuntor aberto',true):say(!o.fuelMl?'Sem diesel':dec(o.fuelMl/1000)+' L · '+kw(o.demandWatts),!o.fuelMl||v.reserve<100);
      case 'wc':return say(v.services?.toilet?.available===false?v.services.toilet.status||'Fechado':safeQueue(unit?.waiting??v.services?.toilet?.queue),v.services?.toilet?.available===false);
      case 'bar':case 'food':{
        const service=v.services?.[id],out=service?.items?.filter(p=>p.stock===0).length||0;
        const q=unit?.waiting??service?.queue;
        if(service?.available===false)return say('Circuito desligado',true);
        return say(out?(q?q+' na fila · ':'')+out+(out===1?' esgotado':' esgotados'):safeQueue(q),out>0);
      }
      case 'depot':return say(d?d.orders?.length?d.orders.length+' a caminho':d.free+' un. livres':'Entregas');
      case 'office':return say(v.production?.officeLocal?'Operar':v.permit?.own?'Festival':'Consultar');
      case 'canopy':return say(Math.round(v.kit.shade*100)+'% da pista');
      case 'circus':return say(v.production?.current?.some(c=>c.status==='live')?'Em cena':'Programação');
      case 'bosque':return say(v.bosque?.playing?'No ar':'Pausado');
      default:return say('No mapa');
    }
  }
  function installed(v,k){
    const r=reading(v,k);
    return (k.id==='canopy'?k.label+' · ':'')+(r.text||'No terreno');
  }
  function roster(v,cards){
    if(!cards.length)return '<p class="ops-empty">'+I('empty',16)+' Terreno vazio. Comece pelos essenciais.</p>';
    const sectors=[['Pista e entrada',['stage','gate','canopy','bosque','circus']],['Atendimento',['bar','food','wc']],['Infraestrutura',['generator','depot','office']]];
    const groups=sectors.map(([name,ids])=>[name,ids.flatMap(id=>cards.filter(k=>root.PVT_RAVE_BUILD.group(k.id)===id))]);
    const extra=cards.filter(k=>!groups.some(([,rows])=>rows.includes(k)));
    if(extra.length)groups.push(['Outras estruturas',extra]);
    return '<div class="tp-list ops-roster">'+groups.filter(([,rows])=>rows.length).map(([name,rows])=>
      '<div class="ops-section">'+name+'</div>'+rows.map(k=>{
        const r=reading(v,k),name=(k.id==='canopy'?'Tenda · ':'')+k.label;
        return P.button('plot-pick',I(k.icon,17)+'<span>'+E(name)+'</span><small>'+E(r.text)+'</small>'+I('arrow',14),
          'ops-post'+(r.bad?' needs-care':''),true,k.id);
      }).join('')).join('')+'</div>';
  }
  // Group consecutive equal circuit descriptions once. Keep each equipment
  // entry and its own wattage, including duplicate loudspeakers.
  function loads(items,art){
    const groups=[];
    for(const item of items){
      let group=groups.at(-1);
      if(!group||group.art!==item.art||group.detail!==item.detail){
        group={art:item.art,detail:item.detail,rows:[]};groups.push(group);
      }
      group.rows.push(item);
    }
    return groups.map(g=>'<div class="ops-run">'+art(g.art)+'<div>'+
      (g.detail?'<div class="ops-circuit">'+E(g.detail)+'</div>':'')+
      g.rows.map(l=>'<article class="en-load"><span>'+E(l.label)+'</span><strong class="num">'+kw(l.on?l.watts:0)+'</strong></article>').join('')+
      '</div></div>').join('');
  }
  function kitLine(v){
    return '<div class="ops-setup" aria-label="Estruturas para abrir">'+root.PVT_RAVE_BUILD.core.map(id=>{
      const done=!!v.construction.pads[id];
      return '<span class="'+(done?'fitted':'')+'">'+(done?I('check',13):'')+'<span class="rave-sr">'+(done?'Instalado ':'Falta ')+
        '</span>'+E(id==='stage'?'Palco':root.PVT_RAVE_BUILD.table[id].label)+'</span>';
    }).join('')+'</div>';
  }
  function value(label,text,tone=''){
    return '<div class="ops-reading '+tone+'"><span>'+E(label)+'</span><strong>'+E(text)+'</strong></div>';
  }
  function accounts(v){
    const s=v.statement,t=v.totals;
    return '<div class="ops-cash" role="group" aria-label="Movimento do período">'+
      value('Caixa',cash(v.money.cash))+value('Vendas',cash(s?.trading??t.incomeR))+
      value(s?'Custo operacional':'Saídas',cash(s?.expenses??t.spentR))+
      value(s?'Resultado oper.':'Variação',cash(s?.operating??t.netR),(s?.operating??t.netR)<0?'hot':'ok')+'</div>';
  }
  function overview(v,stock,finance){
    const f=v.flow,t=v.totals,o=v.op,a=v.audience||{};
    const stations=[
      ['Portaria','gate',f.gate,null,t.entryR,'gate'],
      ...Object.values(v.services?.byUnit||{}).map(s=>[s.label,s.type,s.queue,null,undefined,s.id,true]),
      ['Bares · total','bar',null,'bar',t.barR,'bar'],
      ['Food Trucks · total','food',null,'food',t.foodR,'food'],
      ['Banheiros · total','wc',null,'wc'],
      ...(v.camping?.own?[['Camping '+(f.camping?.tents||0)+'/'+v.camping.capacity,'people',null,null,t.campR||0,'permit']]:[]),
      ['Som','audio',null,'sound']
    ];
    const rows=stations.map(([title,icon,q,m,sale,to,unit])=>{
      const sample=a[m],n=Number.isFinite(sample?.value)?Math.max(0,Math.min(100,Math.round(sample.value))):null;
      const detail=n==null?'—':n+'%';
      const meter=m?'<span class="ops-grade" title="'+E(sample?.reason||(n==null?'Ainda sem observações.':'Satisfação estimada.'))+'">'+
        (n==null?'<span class="rave-sr">Sem dados</span>':P.meter(n/100,n<50?'hot':''))+detail+'</span>':'—';
      const arrow=to?P.button(unit?'jump':'office-tab',I('arrow',15),'oc-arrow',true,to,'Abrir '+title):'';
      return '<tr><th scope="row">'+P.serviceIcon(icon,16)+E(title)+'</th><td>'+fmt(q)+'</td><td>'+meter+'</td><td>'+(sale>0?'<i data-stream="'+to+'"></i>':'')+cash(sale)+'</td><td>'+arrow+'</td></tr>';
    }).join('');
    const ratio=o.generatorWatts?o.demandWatts/o.generatorWatts:0;
    const reason=o.tripped?'Disjuntor aberto':!o.fuelMl?'Sem diesel':ratio>.9?'Carga próxima do limite. Confira o quadro antes de ligar outro circuito.':'';
    const current='<div class="ops-house">'+I('people',16)+'<strong>'+fmt(f.admittedInside)+' / '+fmt(v.n.capacity)+'</strong> no recinto'+
      '<span>'+fmt(f.dancing)+' na pista</span><time>'+E(o.phase?.clock||'—')+'</time></div>';
    return '<div class="ops-board">'+current+accounts(v)+
      (v.camping&&!v.camping.own?P.button('office-tab','Onde o público vai descansar? Ver área de camping','action',true,'permit'):'')+
      '<table class="ops-queue" aria-label="Operação por posto"><thead><tr><th>Posto</th><th>Fila</th><th>Satisfação</th><th>Vendas</th><th><span class="rave-sr">Abrir</span></th></tr></thead><tbody>'+
      rows+'</tbody></table><div class="ops-sales"><div class="oc-chart" aria-hidden="true">'+
      [['gate',t.entryR],['bar',t.barR],['food',t.foodR],['permit',t.campR]].map(([id,n])=>n>0?'<i data-stream="'+id+'" style="flex-grow:'+Number(n)+'"></i>':'').join('')+
      '</div>'+finance+'</div><div class="ops-events"><section><h3>'+I('depot',16)+' Estoque dos postos</h3>'+stock+'</section>'+
      '<section><h3>'+I('bolt',16)+' Energia</h3>'+(reason?'<strong class="hot">'+E(reason)+'</strong>':'')+
      P.row('Demanda',kw(o.demandWatts)+' / '+kw(o.generatorWatts))+P.meter(ratio,ratio>.9?'hot':'')+
      P.row('Diesel',dec(o.fuelMl/1000)+' L')+P.row('Autonomia',Number.isFinite(v.reserve)?time(v.reserve):'—',v.reserve<100?'hot':'')+
      '</section></div></div>';
  }

  // The browser draws the pointer. No element is injected above the scene.
  // The tip and CSS hotspot coincide at (4, 3) in a 32 CSS px viewport.
  // Fog takes its blue from the existing preview (#aad0ed) and HUD (#6fbacf).
  function pointer(engaged){
    const shape=engaged?'M4 3 L23 15 L15 16 L20 25 L15 27 L10 18 L4 24 Z':'M4 3 L21 16 L14.4 16.6 L19 25.1 L14.7 27 L10.1 18.4 L4.5 23.5 Z';
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">'+
      '<defs><radialGradient id="h"><stop stop-color="#aad0ed" stop-opacity=".88"/><stop offset=".47" stop-color="#6fbacf" stop-opacity="'+(engaged?'.72':'.48')+'"/><stop offset="1" stop-color="#6fbacf" stop-opacity="0"/></radialGradient></defs>'+
      '<ellipse cx="15" cy="17" rx="15" ry="15" fill="url(#h)"/><path d="'+shape+'" stroke-linejoin="round" stroke="#fff" stroke-width="1.65" fill="#000"/></svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") 4 3';
  }
  const arrow=pointer(false),interactive=pointer(true);
  const pointerCSS='@media (any-pointer:fine) and (forced-colors:none){'+
    '#r9{--ops-point:'+arrow+',auto;--ops-link:'+interactive+',pointer}'+
    ':where(body:has(#r9 .hud:not([hidden])) canvas#scene){cursor:'+arrow+',auto}'+
    '#r9 .hud,#r9 .hud .tp-dock,#r9 .hud .panel,#r9 .splash,#r9 .mixer{cursor:var(--ops-point)}'+
    '#r9 button:enabled:not(.handle):not(.mounted),#r9 .mixer summary{cursor:var(--ops-link)}'+
    '#r9 .hud button:disabled{cursor:not-allowed}'+
    '#r9 .stage-view:not(.dragging){cursor:'+arrow+',grab}'+
    '#r9.tp-edit .stage-view:not(.dragging){cursor:crosshair}'+
    '#r9 .stage-view.dragging,#r9 .stage-view.dragging *{cursor:grabbing}'+
    '#r9 .hud input[type=number],#r9 input[type=text]{cursor:text}'+
    '#r9 .hud .ops-over:not(.dragging){cursor:var(--ops-link)}'+
    '}';
  // Observe native gestures. No key interception, pointer capture or synthetic clicks.
  // Retain the origin only for keyboard activation. A live stock repaint must not
  // steal focus from an input or a separate pause/saves layer.
  const owned=b=>!!(b?.closest?.('.tp-ui')||b?.closest?.('.panel[data-ops]')||(b?.dataset?.do==='info'&&b.dataset.value==='report'));
  function connect(box){
    const doc=root.document,hud=box.querySelector('.hud');
    let fromButton='',lastPlot='',remembered=null,focusBefore=null,entering='';
    function active(){return !hud.hidden&&!hud.inert&&!doc.hidden&&!root.PVT_RAVE_SESSION?.frozen?.();}
    function remember(button){
      if(!button||!hud.contains(button)||!active())return;
      const {do:id,value}=button.dataset;
      entering=['plot-directory','plot-toggle','plot-close','info'].includes(id)?id:'';
      if(id==='plot-directory'||id==='plot-toggle')lastPlot='';
      if(id==='plot-pick'){lastPlot=value;fromButton=button.closest('.ops-roster')?'plot-directory':'plot-toggle';}
      else if(id==='plot-directory'||id==='plot-toggle'||id==='plot-category')fromButton=id;
      if(id==='info'||id==='plot-manage'||id==='plot-pick'||id==='plot-directory'||id==='plot-toggle'||id==='plot-move')remembered=button;
      focusBefore=button;
    }
    // Browsers deliver detail = 0 for a native keyboard activation.
    hud.addEventListener('click',e=>{
      const button=e.target.closest?.('button');
      if(e.detail===0&&owned(button))remember(button);
      else {entering='';focusBefore=null;remembered=null;lastPlot='';fromButton='';}
    },true);
    function visible(el){return !!el&&!el.disabled&&el.isConnected&&!el.closest('[hidden]')&&!el.closest('[inert]')&&el.getClientRects().length;}
    function after(){
      if(!focusBefore||!active())return;
      const prior=focusBefore,origin=entering;entering='';
      if(doc.activeElement!==doc.body&&doc.activeElement!==prior&&visible(doc.activeElement)){focusBefore=null;return;}
      const dock=hud.querySelector('.tp-dock'),panel=hud.querySelector('.panel[data-ops]');
      if(visible(prior)&&doc.activeElement===prior&&!(origin&&(visible(dock)||visible(panel)))&&
         (!prior.classList.contains('tp-dock')||box.classList.contains('tp-edit')))return;
      const find=(parent,id,v)=>[...parent.querySelectorAll('[data-do="'+id+'"]')].find(n=>(!v||n.dataset.value===v)&&visible(n));
      let pick;
      if(visible(dock)){
        pick=lastPlot&&find(dock,'plot-pick',lastPlot);
        if(!pick&&box.classList.contains('tp-edit')){
          // Leave Enter available for the planner. Never auto-focus Buy.
          pick=dock;
        }
        if(!pick)pick=find(dock,'plot-unarm')||find(dock,'plot-manage')||find(dock,'plot-pick')||find(dock,'plot-close');
      }else if(visible(panel)){
        pick=find(panel,'permit-back')||find(panel,'permit-review')||find(panel,'back');
      }else if(visible(remembered))pick=remembered;
      else pick=find(hud,fromButton==='plot-directory'?'plot-directory':'plot-toggle');
      focusBefore=null;
      if(visible(pick)){
        pick.focus({preventScroll:true});
        if(pick!==dock)pick.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    }
    // Keep the origin through Esc, even though this module never consumes Esc.
    hud.addEventListener('focusin',e=>{
      const b=e.target;
      if(b.classList.contains('tp-dock')||owned(b)&&b.dataset.do&&b.matches(':focus-visible'))focusBefore=b;
      else {focusBefore=null;entering='';}
    });
    return after;
  }

  const css=pointerCSS+`
/* Shared Sol 1.0 colors, metrics, icons and motion come from the HUD. */
#r9 .hud{--ops-choice:#173843;--ops-line:#8bdde07d;--ops-gap:12px;--ops-top:calc(var(--rail) + 55px)}
#r9 .hud :is(.tp-dock,.panel[data-ops],.watch,.deck){font-variant-numeric:tabular-nums}
#r9 .hud .tp-ui{--dock:clamp(310px,23.5vw,356px);--bg:var(--panel);--tx:var(--muted);--edge:var(--ui-edge);--mint:var(--accent);--ink:#08151d}
#r9 .hud :is(.tp-dock,.panel[data-ops]){background:var(--panel);border:1px solid var(--ui-edge);border-radius:9px;box-shadow:var(--shadow);scrollbar-color:var(--muted) var(--panel);overflow-wrap:anywhere}
#r9 .hud .tp-dock{top:var(--ops-top);max-height:calc(100% - var(--ops-top) - var(--rail));overscroll-behavior:contain}
#r9 .hud .tp-dock>*{flex:none}
#r9 .hud :is(.tp-dock>header,.panel[data-ops]>.p-head){padding:10px var(--ops-gap);display:flex;align-items:center;gap:10px;min-height:58px;background:var(--deep);border-bottom:1px solid var(--ui-edge)}
#r9 .hud :is(.tp-dock>header,.panel[data-ops]>.p-head) h2{font:600 21px/1.1 var(--head);letter-spacing:0;margin:2px 0 0}
#r9 .hud :is(.tp-dock .tp-kicker,.panel[data-ops]>.p-head .micro){font:600 12px/1.15 var(--body);color:var(--ui-cyan);letter-spacing:0;text-transform:none;margin:0}
#r9 .hud :is(.tp-dock>header,.panel[data-ops]>.p-head) button{margin-left:auto;align-self:center;border-radius:5px;color:var(--paper);height:34px;width:34px}
#r9 .hud .panel[data-ops]>.p-head>svg{width:24px;height:24px}
#r9 .hud :is(.tp-ui,.panel[data-ops]) button:focus-visible{outline:2px solid var(--ui-cyan);outline-offset:2px;position:relative;z-index:2}
#r9 .hud :is(.tp-dock,.panel[data-ops]) :is(button,input){scroll-margin:6px}
#r9 .hud .tp-dock:focus-visible{outline:2px solid var(--ui-cyan);outline-offset:2px}
#r9 .hud :is(.tp-rail,.tp-nav,.tp-help){border-radius:6px;background:var(--ui-fill);gap:3px}
#r9 .hud .tp-nav .tp-primary{border-radius:5px}
#r9 .hud .tp-nav:has(.tp-on) .tp-primary{color:var(--paper);background:none;font-weight:500}
#r9 .hud .tp-nav:has(.tp-on) .tp-primary:hover:enabled{background:var(--wash)}
#r9 .hud .tp-nav .tp-on{background:var(--ops-choice);color:var(--paper);box-shadow:inset 0 -2px var(--ui-cyan)}
#r9 .hud .tp-ui .tp-tabs{padding:5px 7px;margin:0;border-radius:0;background:var(--deep);border-bottom:1px solid var(--line);gap:1px 3px}
#r9 .hud .tp-tabs button{padding:6px;min-height:32px;font-size:13px;justify-content:flex-start;border-radius:3px}
#r9 .hud :is(.tp-ui .tp-tabs .tp-on,.oc-navbtn[aria-current],.en-tabs .en-tab[aria-pressed=true],.depot-item[aria-pressed=true],.depot-packs button[aria-pressed=true]){background:var(--ops-choice);color:var(--paper);box-shadow:inset 0 -2px var(--ui-cyan);border-color:transparent}
#r9 .hud .ops-setup{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:6px var(--ops-gap) 8px;background:var(--deep)}
#r9 .hud .ops-setup>span{display:flex;align-items:center;justify-content:center;gap:2px;color:var(--muted);border-bottom:2px solid var(--ui-edge);padding:2px 0 5px;font:500 12px/1.25 var(--body)}
#r9 .hud .ops-setup .fitted{color:var(--ui-mint);border-color:currentColor}
#r9 .hud .tp-cards{display:block;padding:0 6px 3px}
#r9 .hud .tp-cards .tp-card{margin:0;padding:9px 7px;min-height:52px;grid-template-columns:22px minmax(0,1fr) auto;gap:3px 9px;background:transparent;border:0;border-bottom:1px solid var(--line);border-radius:0}
#r9 .hud .tp-card:last-child{border:0}
#r9 .hud .tp-cards .tp-card:hover:enabled,#r9 .hud .tp-ui .tp-list button:hover:enabled{background:var(--wash);color:var(--ui-cyan)}
#r9 .hud .tp-card .tp-pic{display:grid;background:none;border:0;height:22px;align-self:start;grid-row:1/3;color:var(--ui-cyan)}
#r9 .hud .tp-card b{color:var(--paper);font:600 15px/1.2 var(--head)}
#r9 .hud .tp-card em{color:var(--ui-mint);font:600 15px/1.2 var(--head)}
#r9 .hud .tp-card small{color:var(--muted);font:400 12px/1.32 var(--body);grid-column:2/-1}
#r9 .hud .tp-card:disabled :is(b,em,.tp-pic){color:var(--muted)}
#r9 .hud .tp-card:disabled small{color:var(--ui-warm)}
#r9 .hud .tp-installed em{font:500 12px/1.1 var(--body)}
#r9 .hud .tp-dock .tp-bottom{padding:9px var(--ops-gap);gap:7px}
#r9 .hud .tp-dock>p{margin:8px var(--ops-gap);font-size:13px}
#r9 .hud .tp-ui .tp-note{padding:4px 0;color:var(--ui-cyan);background:none;border-radius:0;font-size:13px}
#r9 .hud .tp-ui .tp-note.tp-bad{color:var(--ui-warm);border-left:2px solid currentColor;padding-left:8px}
#r9 .hud .tp-ui .tp-numbers{color:var(--muted);line-height:1.2}
#r9 .hud .tp-ui .tp-numbers b{font-size:14px;text-align:right;white-space:normal}
#r9 .hud .tp-ui .tp-commit{display:grid;grid-template-columns:minmax(0,1fr) auto;bottom:0;z-index:3;background:var(--deep);border-color:var(--ui-edge);gap:8px 6px}
#r9 .hud .tp-commit :is(.tp-numbers,.tp-note){grid-column:1/-1}
#r9 .hud .tp-commit>button{padding:8px;min-height:39px;border-radius:5px;justify-content:center;white-space:normal}
#r9 .hud .tp-commit .tp-primary{font-size:14px}
/* A pending/invalid purchase must never linger in its enabled colors. */
#r9 .hud .tp-commit .tp-primary,#r9 .hud .panel[data-ops] .action.primary{transition-property:transform,border-color,box-shadow}
#r9 .hud .tp-commit [data-do="plot-close"]{font-size:12px;max-width:86px}
#r9 .hud .tp-ui .tp-list{padding:3px 6px 6px;gap:0}
#r9 .hud .tp-ui .tp-list button{border-radius:0;min-height:37px;padding:7px;background:none;border-bottom:1px solid var(--line);gap:8px}
#r9 .hud .ops-roster .ops-section{color:var(--muted);padding:7px 7px 3px;font:600 12px/1.2 var(--body)}
#r9 .hud .tp-ui .tp-list .ops-post{display:grid;grid-template-columns:18px minmax(0,1fr) auto 14px;min-height:35px;padding:6px 7px;line-height:1.2}
#r9 .hud .ops-post small{font-size:12px;text-align:right;max-width:121px}
#r9 .hud .ops-post.needs-care small{color:var(--ui-warm)}
#r9 .hud .tp-ui .tp-list .ops-post:focus-visible,#r9 .hud .tp-cards .tp-card:focus-visible{outline-offset:-2px}
#r9 .hud .ops-empty{display:flex;align-items:center;gap:6px}
#r9 .hud .panel[data-ops]{top:var(--ops-top);bottom:auto;max-height:calc(100% - var(--ops-top) - var(--rail));height:max-content;display:flex;flex-direction:column}
#r9 .hud .panel[data-ops] .p-body{min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--muted) var(--panel)}
#r9 .hud .panel[data-ops] .p-body section,#r9 .hud .panel[data-ops] .p-foot:not(:empty){padding:10px var(--ops-gap);gap:7px}
#r9 .hud .panel[data-ops] .p-foot:not(:empty){box-shadow:none;background:var(--deep)}
#r9 .hud .panel[data-ops] .p-body .micro{font:600 14px/1.25 var(--head);letter-spacing:0;text-transform:none;color:var(--ui-cyan)}
#r9 .hud .panel[data-ops] .p-body .split{gap:8px}
#r9 .hud .panel[data-ops] .split>.num{font-size:15px;text-align:right;white-space:normal;min-width:0}
#r9 .hud .panel[data-ops=wc] .split>.num{max-width:64%;font:600 13px/1.28 var(--body)}
#r9 .hud .panel[data-ops] .p-body .sub{line-height:1.32}
#r9 .hud .panel[data-ops] .service-catalog{display:block;border-top:1px solid var(--line)}
#r9 .hud .panel[data-ops] .service-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(114px,34%);background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:7px 0;gap:2px 5px}
#r9 .hud .service-card .service-product{gap:8px}
#r9 .hud .service-card .service-product h3{font-size:15px;margin-bottom:3px}
#r9 .hud .service-card .service-product :is(.hot,.sub){font-size:12px}
#r9 .hud .service-card .service-sell{grid-column:2;grid-row:1/3;text-align:center;align-self:center}
#r9 .hud .service-card .service-price{grid-template-columns:32px minmax(0,1fr) 32px}
#r9 .hud .service-card .service-price button.icon{width:32px;height:32px;border-radius:5px}
#r9 .hud .service-card .service-price .num{font-size:14px}
#r9 .hud .panel[data-ops] .service-card .split{grid-column:1;justify-content:flex-start;padding-left:40px;line-height:1.25;font-size:12px;color:var(--muted)}
#r9 .hud .panel[data-ops] .service-card .split>.num{font-size:12px;white-space:nowrap}
#r9 .hud .panel[data-ops] .service-art{background:none;border:0}
/* The Central is a live venue board, not a second desktop. */
#r9 .hud .panel.office-console[data-ops]{width:min(696px,max(568px,50vw));height:calc(100% - var(--ops-top) - var(--rail))}
#r9 .hud .office-console[data-ops] .p-body{display:flex;overflow:hidden}
#r9 .hud .oc-shell{display:flex;flex-direction:column;min-height:0;flex:1}
#r9 .hud .oc-nav{display:grid;grid-template-columns:1fr auto;grid-template-areas:"brand state" "list list";flex:none;align-items:center;gap:3px 10px;padding:6px 9px 5px;border-right:0;border-bottom:1px solid var(--ui-edge);background:var(--deep);overflow:visible;max-height:none}
#r9 .hud .oc-brand{grid-area:brand;display:block;padding:1px 4px;font:600 11px/1.15 var(--head);letter-spacing:.12em;color:var(--muted)}
#r9 .hud .oc-deskstatus{display:flex;grid-area:state;padding:0 4px;margin:0;font-size:12px;color:var(--paper)}
#r9 .hud .oc-deskstatus .live{box-shadow:none}
#r9 .hud .oc-navlist{grid-area:list;display:flex;align-items:stretch;justify-content:space-between;flex-wrap:wrap;gap:2px;overflow:visible}
#r9 .hud .oc-navbtn{flex:1 1 auto;display:flex;align-items:center;justify-content:center;flex-direction:column;padding:5px 4px;gap:4px;border:0;border-radius:3px;min-height:44px;width:auto}
#r9 .hud .oc-navbtn strong{font:600 12px/1.2 var(--body);white-space:nowrap}
#r9 .hud .oc-navbtn svg{width:16px;height:16px;color:var(--ui-cyan)}
#r9 .hud .oc-navbtn small{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
#r9 .hud .oc-main{flex:1;min-height:0;padding:9px 12px 12px;overflow:auto}
#r9 .hud .oc-main .oc-intro{padding:2px 0 9px}
#r9 .hud .oc-main .oc-intro h3{font:600 18px/1.2 var(--head);margin-bottom:3px;letter-spacing:0}
#r9 .hud .oc-readonly{display:flex;align-items:center;font-size:12px;padding:4px 0;margin:0 0 6px;line-height:1.28;color:var(--ui-warm);background:none;border:0;border-radius:0}
#r9 .hud .oc-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
#r9 .hud .oc-kpis.oc-headline-kpis{gap:0;padding:7px 0;margin-bottom:8px;border-block:1px solid var(--line)}
#r9 .hud .oc-kpi{padding:3px 9px;background:none;border:0;border-radius:0;gap:2px}
#r9 .hud .oc-kpi+.oc-kpi{border-left:1px solid var(--line)}
#r9 .hud .oc-kpi strong{font:600 17px/1.1 var(--head);letter-spacing:0}
#r9 .hud .oc-kpi :is(small,span),#r9 .hud .oc-note{font-size:12px}
#r9 .hud .oc-card{padding:9px 0 0;border:0;border-top:1px solid var(--ui-edge);border-radius:0;background:none;gap:9px}
#r9 .hud .oc-main .oc-card>section{padding:6px 0}
#r9 .hud .oc-main .oc-arrow{width:31px;height:29px;border-radius:4px}
#r9 .hud .ops-house{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted);padding:2px 0 7px}
#r9 .hud .ops-house strong,#r9 .hud .ops-house time{font:600 17px/1 var(--head);color:var(--paper)}
#r9 .hud .ops-house span{padding-left:9px;margin-left:4px;border-left:1px solid var(--ui-edge)}
#r9 .hud .ops-house time{margin-left:auto;color:var(--ui-cyan)}
#r9 .hud .ops-cash{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:8px 0;border-block:1px solid var(--ui-edge);margin:0 0 6px}
#r9 .hud .ops-reading{display:grid;gap:3px;min-width:0;align-content:start;padding:1px 9px}
#r9 .hud .ops-reading:first-child{padding-left:0}
#r9 .hud .ops-reading+.ops-reading{border-left:1px solid var(--ui-edge)}
#r9 .hud .ops-reading span{color:var(--muted);font-size:12px}
#r9 .hud .ops-reading strong{font:600 18px/1.12 var(--head)}
#r9 .hud .ops-queue{width:100%;border-collapse:collapse;font:500 13px/1.2 var(--body);table-layout:fixed}
#r9 .hud .ops-queue :is(th,td){font-weight:500;text-align:right;border-bottom:1px solid var(--line);padding:2px 4px;height:33px}
#r9 .hud .ops-queue th:first-child{text-align:left;padding-left:0;width:30%}
#r9 .hud .ops-queue th:nth-child(2){width:12%}
#r9 .hud .ops-queue th:nth-child(3){width:28%}
#r9 .hud .ops-queue th:last-child{width:38px}
#r9 .hud .ops-queue th svg{color:var(--ui-cyan);margin-right:7px}
#r9 .hud .ops-queue thead th{font-size:12px;height:25px;color:var(--muted);font-weight:600}
#r9 .hud .ops-grade{display:flex;align-items:center;justify-content:flex-end;gap:8px}
#r9 .hud .ops-grade .meter{flex:1;max-width:86px;height:4px;border-radius:1px}
#r9 .hud .ops-sales{display:flex;align-items:center;gap:15px;justify-content:flex-end}
#r9 .hud .ops-sales .oc-chart:empty{display:none}
#r9 .hud .ops-queue i[data-stream]{width:6px;height:6px;display:inline-block;vertical-align:middle;margin-right:5px}
#r9 .hud .ops-sales .oc-chart{flex:1;height:5px;border-radius:1px}
#r9 .hud .ops-sales .oc-link{min-height:32px;padding:4px}
#r9 .hud .ops-events{display:grid;grid-template-columns:1.05fr 1fr;gap:14px}
#r9 .hud .panel[data-ops] .ops-events section{padding:7px 0 0;border-top:1px solid var(--ui-edge);gap:6px}
#r9 .hud .ops-events h3{font:600 15px/1.2 var(--head);display:flex;gap:7px;align-items:center}
#r9 .hud .ops-events h3 svg{color:var(--ui-cyan)}
#r9 .hud .ops-events .oc-warnings{display:grid;gap:0}
#r9 .hud .ops-events .oc-warning{padding:2px 0;gap:6px;min-height:32px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none}
#r9 .hud .ops-events .oc-warning>span:nth-child(2){display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1px 5px}
#r9 .hud .ops-events .oc-warning small{font-size:12px}
#r9 .hud .ops-events .oc-warning:hover{background:var(--wash)}
#r9 .hud .panel.energy-console[data-ops],#r9 .hud .panel.depot-console[data-ops]{width:min(640px,max(560px,48vw))}
#r9 .hud .energy-console .en-tabs{padding:5px 8px;background:var(--deep);gap:2px;z-index:3;justify-content:space-between;overflow:visible;flex-wrap:wrap}
#r9 .hud .energy-console .en-tabs .en-tab{flex:1 1 auto;font:600 13px/1.2 var(--body);padding:6px;min-height:35px;gap:6px;border-radius:3px}
#r9 .hud .energy-console .p-body{background:var(--panel);scroll-padding-top:52px}
#r9 .hud .energy-console .en-body{gap:9px;padding:8px var(--ops-gap) 10px}
#r9 .hud .energy-console .en-hero,#r9 .hud .energy-console .en-crew{grid-template-columns:90px minmax(0,1fr);gap:11px;padding:0;border-radius:0;background:none;border:0}
#r9 .hud .energy-console .en-art{min-height:0;background:none;border-radius:0}
#r9 .hud .energy-console .en-art svg{max-height:64px}
#r9 .hud .energy-console .en-body h3{font:600 16px/1.2 var(--head);letter-spacing:0;margin:0}
#r9 .hud .energy-console .en-body .sub{margin:2px 0;font-size:12px}
#r9 .hud .energy-console .en-body :is(.en-metric,.en-section,.en-load,.en-circuit,.en-product){background:none;border:0;border-radius:0}
#r9 .hud .energy-console .en-metrics{grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:0;padding:8px 0;border-block:1px solid var(--line)}
#r9 .hud .energy-console .en-metric{padding:3px 8px;gap:1px}
#r9 .hud .energy-console .en-metric+.en-metric{border-left:1px solid var(--ui-edge)}
#r9 .hud .energy-console .en-body .en-section{padding:1px 0;gap:5px}
#r9 .hud .energy-console .en-flag{padding:1px 0 3px;display:inline-flex;gap:4px;align-items:center;background:none;color:var(--muted);font-size:12px}
#r9 .hud .energy-console .en-flag.ok{color:var(--ui-mint)}
#r9 .hud .energy-console .en-flag.warn{color:var(--ui-warm)}
#r9 .hud .energy-console :is(.en-loads,.en-circuits,.en-options){gap:0}
#r9 .hud .energy-console :is(.en-load,.en-circuit,.en-option){border-top:1px solid var(--line);padding:6px 0;gap:8px}
#r9 .hud .energy-console .en-load,#r9 .hud .energy-console .en-circuit{grid-template-columns:43px minmax(0,1fr) auto}
#r9 .hud .energy-console :is(.en-load,.en-circuit) .en-art svg{max-height:35px}
#r9 .hud .energy-console .en-body .en-loads{display:block;columns:2 244px;column-gap:24px;column-rule:1px solid var(--line)}
#r9 .hud .energy-console .ops-run{display:grid;grid-template-columns:35px minmax(0,1fr);gap:6px;align-items:start;padding:5px 0;break-inside:avoid;border-top:1px solid var(--line)}
#r9 .hud .energy-console .ops-run .en-art svg{max-height:29px}
#r9 .hud .energy-console .ops-circuit{font-size:12px;color:var(--muted);margin-bottom:2px}
#r9 .hud .energy-console .ops-run .en-load{display:flex;justify-content:space-between;min-height:23px;gap:3px;padding:2px 0;font-size:13px;line-height:1.25}
#r9 .hud .energy-console .ops-run .num{font-size:13px;white-space:nowrap;color:var(--ui-cyan);margin-left:4px}
#r9 .hud .panel.energy-console[data-ops] .p-body .en-body .en-section{padding:3px 0;gap:4px}
#r9 .hud .energy-console .en-catalog{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 15px}
#r9 .hud .energy-console .en-body .en-product{border-top:1px solid var(--line);padding:6px 0}
#r9 .hud .energy-console .en-product-copy{padding:5px 0}
#r9 .hud .energy-console .en-actions{flex-wrap:wrap}
/* Keep the selected lot and all four quotes in the same field of view. */
#r9 .hud .panel[data-ops] .ops-shelf{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:5px 12px;background:var(--deep);border-bottom:1px solid var(--ui-edge)}
#r9 .hud .ops-shelf .depot-legend{grid-column:1/-1;font-size:12px;justify-content:space-between;margin:0}
#r9 .hud .ops-shelf .depot-usage{height:8px;border-radius:2px}
#r9 .hud .depot-columns{display:grid;grid-template-columns:minmax(0,.94fr) minmax(0,1.06fr)}
#r9 .hud .depot-columns>div+div{border-left:1px solid var(--ui-edge)}
#r9 .hud .depot-items{display:grid;grid-template-columns:minmax(0,1fr);gap:0}
#r9 .hud .depot-items button.depot-item{padding:5px;min-height:44px;grid-template-columns:25px minmax(0,1fr);border-radius:0;border:0;border-top:1px solid var(--line);background:transparent;font-size:13px;gap:7px}
#r9 .hud .depot-item .service-art{width:24px;height:24px}
#r9 .hud .depot-item>svg,#r9 .hud .depot-item .service-art svg{width:21px;height:21px}
#r9 .hud .depot-shell :is(.depot-item,.depot-packs>button)[aria-pressed=true]{background:var(--ops-choice);border-color:var(--ops-line);color:var(--paper)}
#r9 .hud .depot-items button.depot-item[aria-pressed=true]{box-shadow:inset 2px 0 var(--ui-cyan)}
#r9 .hud .depot-shell :is(.depot-item,.depot-packs button):hover:enabled{background:var(--wash)}
#r9 .hud .depot-shell :is(.depot-item,.depot-packs,.depot-vendor,.depot-delivery-list) small{font-size:12px;margin-top:2px;color:var(--muted)}
#r9 .hud .depot-packs{padding-top:2px;gap:3px;margin:0}
#r9 .hud .depot-packs>button{display:block;padding:6px 3px;font-size:13px;text-align:center;min-height:40px;border-radius:4px}
#r9 .hud .depot-vendors{gap:0}
#r9 .hud .depot-vendor{grid-template-columns:minmax(0,1fr) minmax(80px,40%);padding:6px 0;border-radius:0;border-left:none;border-top:1px solid var(--line);background:none;font-size:13px}
#r9 .hud .depot-vendor strong{font-weight:600}
#r9 .hud .depot-vendor .depot-buy{display:flex;flex-direction:column;align-items:flex-end;text-align:right;gap:1px;min-width:0;min-height:40px;border-radius:4px;padding:5px 7px;background:var(--ops-choice);border-color:var(--ops-line)}
#r9 .hud .depot-vendor .depot-buy small{font-size:12px;font-weight:500;line-height:1.2;color:var(--ui-cyan)}
#r9 .hud .depot-buy:hover:enabled{border-color:var(--accent)}
#r9 .hud .depot-buy[disabled]{opacity:1;color:var(--muted);background:transparent;border-color:var(--line)}
#r9 .hud .depot-buy[disabled] small{color:var(--ui-warm)}
#r9 .hud .depot-shell .ops-deliveries{border-top:1px solid var(--ui-edge)}
#r9 .hud .ops-cash-slip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#r9 .hud .panel[data-ops=report] .split{min-height:20px}
#r9 .hud .panel[data-ops=report] .p-body section{gap:6px}
#r9 .hud .panel[data-ops=report] .ops-cash{grid-template-columns:repeat(2,minmax(0,1fr));padding:8px var(--ops-gap);margin:0;gap:8px 0;background:var(--deep)}
#r9 .hud .panel[data-ops=report] .ops-reading:nth-child(odd){padding-left:0;border-left:none}
#r9 .hud .panel[data-ops=report] .ops-reading strong{font-size:16px}
#r9 .hud .oc-table thead{display:table-header-group}
#r9 .hud .oc-table tbody{display:table-row-group}
#r9 .hud .oc-table tr{display:table-row;border:0}
#r9 .hud .oc-table td[data-col]::before{content:none}
#r9 .hud .oc-table thead th{font:600 12px/1.25 var(--body);letter-spacing:0;text-transform:none;padding:5px 2px;color:var(--muted)}
#r9 .hud .oc-table tbody :is(th,td){border-top:1px solid var(--line);padding:6px 2px}
#r9 .hud .oc-table :is(th,td):last-child{text-align:right}
#r9 .hud .oc-merch{gap:6px}
#r9 .hud .oc-merch .service-art,#r9 .hud .oc-merch .service-art svg{width:23px;height:23px}
#r9 .hud .oc-merch small{font-size:12px;color:var(--muted)}
#r9 .hud .oc-stock{font-size:13px}
@media(min-width:900px){
 #r9 .hud .oc-navbtn{flex-direction:row;min-height:36px;gap:4px;padding-inline:3px}
}
@media(min-width:761px) and (max-height:810px){
 #r9 .hud .oc-main{padding-block:6px}
 #r9 .hud .energy-console .en-body{gap:5px;padding-block:5px}
 #r9 .hud .energy-console .en-metrics{padding-block:4px}
 #r9 .hud .energy-console .ops-run{padding-block:4px}
 #r9 .hud .ops-events .oc-warning{min-height:30px}
 #r9 .hud .ops-cash{padding-block:6px}
 #r9 .hud .panel.depot-console[data-ops] .p-body section{padding-block:8px;gap:6px}
}
@media(max-width:1030px){
 #r9 .hud .tp-ui{--dock:296px}
 #r9 .hud .oc-navbtn{padding:5px 3px}
 #r9 .hud .panel.office-console[data-ops],#r9 .hud .panel.depot-console[data-ops],#r9 .hud .panel.energy-console[data-ops]{width:min(568px,calc(100% - var(--rail)*2))}
}
@media(max-width:850px){
 #r9 .hud{--ops-top:calc(var(--rail) + 92px);--ops-gap:10px}
 #r9 .hud .panel.office-console[data-ops],#r9 .hud .panel.depot-console[data-ops],#r9 .hud .panel.energy-console[data-ops]{width:min(535px,calc(100% - var(--rail)*2))}
 #r9 .hud .energy-console .en-tabs .en-tab{font-size:12px;gap:3px;padding:5px}
 #r9 .hud .ops-events{gap:10px}
 #r9 .hud .depot-vendor .depot-buy{padding:5px 4px}
 #r9 .hud .panel[data-ops] .service-card .split{padding-left:0}
 #r9 .hud .oc-grid{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:760px){
 #r9 .hud .tp-ui{--dock:min(300px,49vw)}
 #r9 .hud .tp-card b{font-size:14px}
 #r9 .hud .tp-cards .tp-card{gap:3px 6px;padding:7px}
 #r9 .hud .tp-ui .tp-list .ops-post{gap:5px;grid-template-columns:17px minmax(0,1fr) auto 14px}
}
@media(max-width:590px){
 #r9 .hud{--ops-top:calc(var(--rail) + 108px)}
 #r9 .hud .tp-ui{--dock:calc(100vw - 2 * var(--rail))}
 #r9 .hud .tp-dock{top:auto;bottom:calc(var(--rail) + 53px);max-height:min(47vh,400px)}
 #r9 .hud :is(.tp-dock>header,.panel[data-ops]>.p-head){min-height:49px;padding:6px var(--ops-gap);gap:7px}
 #r9 .hud :is(.tp-dock>header,.panel[data-ops]>.p-head) h2{font-size:18px}
 #r9 .hud .tp-ui .tp-tabs{grid-template-columns:repeat(4,minmax(0,1fr));gap:2px;padding:5px}
 #r9 .hud .tp-ui .tp-tabs button{flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12px;padding:3px 1px;min-height:40px}
 #r9 .hud .tp-ui .tp-dock .tp-bottom{padding:7px 10px;gap:6px}
 #r9 .hud .tp-ui .tp-card{padding:6px 5px;min-height:43px}
 #r9 .hud .ops-setup{padding:2px 10px 6px}
 #r9 .hud .tp-card small{font-size:12px}
 #r9 .hud .tp-dock .tp-numbers b{font-size:13px}
 #r9 .hud .panel[data-ops],#r9 .hud .panel.local[data-ops],#r9 .hud .panel.office-console[data-ops],#r9 .hud .panel.energy-console[data-ops],#r9 .hud .panel.depot-console[data-ops]{top:auto;bottom:var(--rail);width:calc(100% - 2 * var(--rail));max-height:min(66vh,calc(100% - var(--ops-top) - var(--rail)))}
 #r9 .hud .panel[data-ops] .p-body section{gap:6px;padding:8px 10px}
 #r9 .hud .panel[data-ops] .p-head .micro{font-size:11px}
 #r9 .hud .oc-nav{padding:5px 7px;gap:3px}
 #r9 .hud .oc-navlist{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px}
 #r9 .hud .oc-navbtn{min-height:32px;font-size:12px;flex-direction:row;gap:4px;padding:4px 1px}
 #r9 .hud .oc-navbtn svg{width:14px;height:14px}
 #r9 .hud .oc-navbtn strong{font-size:11px}
 #r9 .hud .oc-main{padding:6px 9px 10px}
 #r9 .hud .oc-main .oc-intro h3{font-size:16px}
 #r9 .hud .oc-kpis.oc-headline-kpis{grid-template-columns:repeat(auto-fit,minmax(97px,1fr))}
 #r9 .hud .oc-kpi{padding-inline:5px}
 #r9 .hud .oc-kpi strong{font-size:15px}
 #r9 .hud .ops-house{font-size:12px;gap:4px}
 #r9 .hud .ops-house strong,#r9 .hud .ops-house time{font-size:15px}
 #r9 .hud .ops-cash{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 0}
 #r9 .hud .ops-reading:nth-child(odd){border-left:none;padding-left:0}
 #r9 .hud .ops-reading strong{font-size:15px}
 #r9 .hud .ops-queue{font-size:12px}
 #r9 .hud .ops-queue th:first-child{width:31%}
 #r9 .hud .ops-queue th:nth-child(3){width:24%}
 #r9 .hud .ops-queue :is(th,td){padding-inline:2px}
 #r9 .hud .ops-queue th svg{width:14px;height:14px;margin-right:3px}
 #r9 .hud .ops-events{grid-template-columns:1fr}
 #r9 .hud .ops-events .oc-warnings{gap:1px}
 #r9 .hud .energy-console .en-tabs{gap:2px;flex-wrap:wrap}
 #r9 .hud .energy-console .p-body{scroll-padding-top:92px}
 #r9 .hud .energy-console .en-metrics{grid-template-columns:repeat(auto-fit,minmax(94px,1fr))}
 #r9 .hud .energy-console .en-metric{padding:3px}
 #r9 .hud .energy-console .en-metric>strong{font-size:16px}
 #r9 .hud .energy-console .en-catalog{grid-template-columns:1fr}
 #r9 .hud .energy-console .en-hero,#r9 .hud .energy-console .en-crew{grid-template-columns:69px minmax(0,1fr)}
 #r9 .hud .depot-columns{display:block}
 #r9 .hud .depot-columns>div+div{border-left:0;border-top:1px solid var(--ui-edge)}
 #r9 .hud .depot-items{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:5px}
 #r9 .hud .depot-items button.depot-item{padding:5px 3px;gap:3px;font-size:12px}
 #r9 .hud .depot-vendor .depot-buy{display:flex;flex-direction:row;gap:7px;align-items:center;justify-content:space-between}
 #r9 .hud .depot-shell .depot-item small{font-size:11px}
 #r9 .hud .ops-shelf .depot-legend{font-size:11px;gap:3px 5px}
}
@media(min-width:591px) and (max-height:650px){
 #r9 .hud .tp-ui .tp-list .ops-post{min-height:31px;padding-block:4px}
}
@media(max-width:590px) and (max-height:720px){
 #r9 .hud .panel[data-ops]:is([data-ops=wc],[data-ops=gate]){max-height:min(74vh,calc(100% - var(--ops-top) - var(--rail)))}
 #r9 .hud .panel[data-ops] .p-body section{padding-block:6px;gap:5px}
}
@media(max-width:370px){
 #r9 .hud .oc-navbtn{flex-direction:column;gap:2px;min-height:38px}
 #r9 .hud .oc-kpi{padding-inline:2px}
 #r9 .hud .ops-queue th:first-child{width:29%}
}
@media(max-height:520px){
 #r9 .hud .oc-nav{padding:3px}
 #r9 .hud .oc-navbtn{min-height:30px;flex-direction:row}
 #r9 .hud .panel[data-ops]>.p-head{padding:5px 9px;min-height:43px}
 #r9 .hud .panel[data-ops] .p-foot:not(:empty){padding:6px;max-height:30vh;overflow:auto}
 #r9 .hud .tp-dock .tp-commit{position:static}
}
`;
  root.PVT_RAVE_MENUS=Object.freeze({css,connect,owned,loads,overview,roster,installed,kitLine,accounts});
})(globalThis);
