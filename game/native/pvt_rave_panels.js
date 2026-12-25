/* The same inspector is used at the physical station and on the overhead map.
 * It receives snapshots only. Buttons dispatch to the transaction layer. */
(function(root){
  'use strict';
  const {icon:I,money:R,kw,dec,time,safe:E}=root.PVT_RAVE_THEME;
  const C=root.PVT_RAVE_CATALOG,W=root.PVT_RAVE_WORKSHOP,N=root.PVT_RAVE_NIGHTS;
  const M=root.PVT_RAVE_WORKBENCH,Rep=root.PVT_RAVE_REPUTATION;
  const title={bar:'Bar',food:'Food Truck',wc:'Banheiros',gate:'Portaria',generator:'Gerador',audio:'Sistema de som',stage:'Palco',office:'Central de comando',circus:'Circo',depot:'Depósito',
    show:'Luz e arte',canopy:'Tenda',land:'Terreno',report:'Balanço',music:'Seleção musical'};
  const serviceIcon=I;
  const circuit={tops:'Caixas de frente',grave:'Subgraves',monitor:'Retorno'};
  const role={top:'Caixa',sub:'Subgrave',mid:'Médio',high:'Agudo',monitor:'Monitor',array:'Line array',decor:'Escultura'};
  const catalogName=key=>root.PVT_SPEAKER_CATALOG.get(key)?.name||root.PVT_ASSET_LIBRARY.get(key)?.name||key;
  const variants={pulso18:'Pulso 18″',pulso2:'Pulso duplo',abismounico:'Abismo simples',abismoduplo:'Abismo duplo',
    'vertice-duplo':'Vértice duplo',vertice:'Vértice',monolito:'Sub Órbita',erosao:'Monólito',
    'prisma-medio':'Prisma M','prisma-agudo':'Prisma A','rubi-medio':'Rubi M','rubi-grande':'Rubi XL','rubi-agudo':'Rubi A',
    aresta1:'Aresta · 1 módulo',aresta6:'Aresta · 6 módulos'};
  const short=u=>variants[u.sku]||catalogName(u.key).split(' · ')[0].replace(/^Top /,'').replace(/^Sub /,'');
  const qty=n=>n===1?'1 pessoa':n+' pessoas';
  const reputation=(n,progress=false)=>E(Rep.badge(n,progress)).replace('★ ',I('star',14)+'<span class="rave-sr">Estrelas </span>');
  const sub=(s,c='')=>s?'<p class="sub '+c+'">'+s+'</p>':'';
  const head=t=>'<div class="micro">'+t+'</div>';
  const section=(s,cls='')=>s?'<section class="'+cls+'">'+s+'</section>':'';
  const row=(a,b,c='')=>'<div class="split '+c+'"><span>'+a+'</span><span class="num">'+b+'</span></div>';
  const badge=(s,c)=>'<span class="badge '+c+'">'+s+'</span>';
  const bank=s=>'<div class="bank">'+s+'</div>';
  const meter=(f,c='')=>'<div class="meter '+c+'"><i style="width:'+Math.min(100,Math.max(0,100*f))+'%"></i></div>';
  const stat=(label,n)=>'<div class="statbox"><span class="sub">'+label+'</span><span class="num">'+n+'</span></div>';
  const stats=(a,b,c,d)=>'<div class="stats">'+stat(a,b)+stat(c,d)+'</div>';
  function button(id,content,cls='action',enabled=true,value='',hint='',pressed=null){
    return '<button type="button" data-do="'+id+'"'+(value!==''?' data-value="'+E(value)+'"':'')+
      (hint?' aria-label="'+E(hint)+'" title="'+E(hint)+'"':'')+' class="'+cls+'"'+
      (pressed===null?'':' aria-pressed="'+pressed+'"')+(enabled?'':' disabled')+'>'+content+'</button>';
  }
  const main=(id,txt,enabled=true,value='',danger=false)=>button(id,txt,'action '+(danger?'warn':'primary'),enabled,value);
  const buttons=s=>'<div class="choices">'+s+'</div>';
  const stack=(a,b)=>'<span class="stack"><span>'+a+'</span>'+(b?'<span class="sub">'+b+'</span>':'')+'</span>';
  const offer=(id,label,price,yes=true,detail='',value='')=>button(id,stack(label,detail)+'<span class="num">'+price+'</span>','offer',yes,value);
  const toggle=(id,on,label,detail='',value='',ok=true)=>button(id,stack(label,detail)+'<span class="switch '+(on?'on':'')+'" aria-hidden="true"></span>','toggle',ok,value,'',on);
  function photo(key,glyph){
    const canopy=glyph==='canopy'&&root.PVT_RAVE_TENDAS?.thumbnail?.(key);
    if(canopy)return '<span class="preview"><img alt="" src="'+canopy+'" draggable="false"></span>';
    const item=key&&root.PVT_ASSET_LIBRARY.get(key);
    const url=key?.startsWith('pvt_spk_')?'/art/pvt-speakers/previews/'+key+'.webp':item?.preview||root.PVT_SPEAKER_CATALOG.get(key)?.preview;
    const good=typeof url==='string'&&/^(?:\.\/|\/)?art\/[a-z0-9_.\/-]+\.(webp|png|jpg)$/i.test(url);
    return '<span class="preview">'+(good?'<img alt="" src="'+E(url)+'" draggable="false">':I(glyph,24))+'</span>';
  }
  const meta=(v,item,own=false)=>{
    const rated=item.rep||0,watts=item.watts||0;
    return '<span class="badges">'+(watts?'<span title="Consumo">'+I('bolt',13)+(watts>=1000?kw(watts):watts+' W')+'</span>':'')+
      (rated&&!own?'<span title="'+E('Requer '+Rep.title(rated))+'" class="'+(v.n.reputation<rated?'hot':'')+'">'+reputation(rated)+'</span>':!own?'<span class="ok">Livre</span>':'')+
      (!own&&v.n.night<item.night?'<span>'+(v.festival?'Dia ':'Noite ')+item.night+'</span>':'')+'</span>';
  };
  const needs=(v,item,qty=1,own=false)=>{
    if(own)return '';
    if(item.slot==='stage'&&item.tier>v.kit.lot.tier)return 'Requer '+W.plots[item.tier].name;
    if(item.requires&&!v.kit[item.requires])return 'Requer '+N.investments[item.requires].label.toLocaleLowerCase('pt-BR');
    const n=Rep.need(item,v.n,v.money.cash,qty,own);
    const blocks=[n.shortRep?'Requer '+Rep.title(n.requiredRep):'',n.shortNight?'A partir '+(v.festival?'do dia ':'da noite ')+n.requiredNight:''];
    if(n.shortCash)blocks.push('Faltam '+R(n.shortCash));
    return blocks.filter(Boolean).join(' · ');
  };
  const note=(t,glyph='alert')=>t?'<p class="note" data-tone="'+glyph+'">'+I(glyph,14)+' '+t+'</p>':'';
  const label=(v,price,why,own)=>own?badge('Seu','ok'):why?I('lock',14)+' '+R(price):R(price);
  const wattsAfter=(v,target,label='Carga após instalar')=>row(label,kw(target)+' / '+kw(v.op.generatorWatts),target>v.op.generatorWatts?'hot':'sub');
  const inventory=v=>row('Acervo',v.model.own.length+' / '+C.size(v.kit.lot.tier)+' unidades');
  function stockRoom(v,item,a){
    const stock=[1,2].map(n=>a.stockPlan(item.sku,n));
    const notices=stock.every(r=>r.reason&&r.reason===stock[0].reason)?sub(E(stock[0].reason),'hot'):
      stock.map(r=>r.reason?sub(r.count+'×: '+E(r.reason),'hot'):'').join('');
    return head('Comprar para o depósito · '+E(short(item)))+buttons(stock.map(r=>button('buy-stock-'+r.count,
      r.count+'× · '+R(r.cost),'action',!r.reason&&!v.busy,item.sku,
      'Comprar '+r.count+'× para o depósito · '+R(r.cost)+(r.reason?' · '+r.reason:''))).join(''))+notices;
  }
  const poses=[['x','X','Posição X em metros',.05],['y','Y','Posição Y em metros',.02],
    ['z','Z','Posição Z em metros',.05],['yaw','Ângulo','Ângulo em graus',1]];
  function poseNumber(p,axis){
    const n=p?.pose?.[axis];
    return Number.isFinite(n)?Number((axis==='yaw'?n*180/Math.PI:n).toFixed(axis==='yaw'?1:3)):null;
  }
  function poseEditor(p){
    if(!p)return '';
    const fields=poses.map(([axis,label,aria,step])=>{
      const fixed=axis!=='yaw'&&p.limits[axis][0]===p.limits[axis][1];
      const n=poseNumber(p,axis);
      return '<label><span>'+label+(axis==='yaw'?' · °':' · m')+'</span><input type="number" inputmode="decimal" aria-label="'+aria+
        '" data-pose-axis="'+axis+'" data-pose-unit="'+E(p.unitId)+'" step="'+step+'" value="'+n+'"'+
        (axis==='yaw'?' min="-180" max="180"':'')+(fixed?' readonly title="Altura fixa neste encaixe"':'')+'></label>';
    }).join('');
    return '<fieldset class="pose-fields"><legend>Posição na pista</legend><div>'+fields+'</div></fieldset>';
  }
  function upgrade(v,id){
    const item=N.investments[id],why=needs(v,item),have=v.kit[id];
    if(have)return '';
    return offer(id,item.label,R(item.price),!why&&!v.busy,(item.watts?kw(item.watts)+' · ':'')+
      (why?I('lock',13)+why:item.effect));
  }
  function team(v,role,titled=true){
    const s=v.staff[role],o=v.op;
    const paired=({gate:'gatepro',gatepro:'gate',bar:'barpro',barpro:'bar'})[role];
    const blocked=!!v.staff[paired]?.active;
    const able=v.writable&&!v.busy&&o.started&&!o.outcome&&!blocked&&(v.festival||o.elapsedMs+s.duration<=o.nightMs);
    const isGate=role.startsWith("gate"),isBar=role.startsWith("bar"),kind=isGate?"gateSeconds":"barSeconds";
    const clean={...v.kit,gateCrew:1,barCrew:1,help:false};
    const basic=N.serviceTimes(clean), hired=N.serviceTimes({...clean,gateCrew:isGate?s.mult:1,barCrew:isBar?s.mult:1});
    const detail=(isGate||isBar?dec(basic[kind],2)+" → "+dec(hired[kind],2)+" s por "+(isGate?"ingresso":"pedido")+".":
      "Consome "+Math.round((1-s.mult)*100)+"% menos diesel. Não aumenta a potência.")+" Turno de "+time(s.duration/1000)+".";
    const note=isGate?(v.flow.admittedInside>=v.n.capacity?"Recinto lotado: agilizar a conferência não cria vagas.":v.flow.gate>=3?"Fila agora: "+v.flow.gate+" pessoas.":"Fila curta: o reforço rende mais nas levas."):
      isBar?(v.services?.bar?.available===false?"Balcão sem energia: equipe não libera o serviço.":v.services?.bar?.queue>=3?v.services.bar.label+' · '+v.services.bar.queue+' pessoas na fila.':"Mais útil com fila; o estoque continua necessário."):"Ajuda com consumo e evita chegar ao tanque vazio se o pedido automático estiver ligado.";
    const lock=blocked?"Aguarde o turno atual terminar.":!o.started?"Disponível depois de abrir a pista.":
      o.outcome||!v.festival&&o.elapsedMs+s.duration>o.nightMs?"Não cabe um turno inteiro no tempo restante.":
      v.money.cash<s.cost?"Faltam "+R(s.cost-v.money.cash)+" no caixa.":"Turno indisponível por agora.";
    const contents=(s.active?row(E(s.label),time(s.remaining/1000),"ok")+sub(detail):
      offer("crew-hire",E(s.label),R(s.cost),able&&v.money.cash>=s.cost,detail+(able&&v.money.cash>=s.cost?"":" "+lock),role))+sub(note)+
      (s.id?toggle("crew-renew",s.renew,"Renovar turno","Debita "+R(s.cost)+" se houver reserva.",role)+
        (isGate||isBar?"":toggle("crew-auto",s.auto,"Pedir 10 L com antecedência","Pede combustível quando restam cerca de 50 s.",role))+
        offer("crew-reserve","Reserva que a equipe não gasta",R(s.floor),true,"Alterna entre R$ 80, R$ 160 e R$ 300.",role):"");
    return section((titled?head('Equipe do posto'):'')+bank(contents));
  }
  function gate(v){
    const {money:m,flow:f,n,kit}=v,amount=m.price;
    const ups=upgrade(v,'check')+(kit.check?upgrade(v,'fast'):'');
    const alert=v.intermission?'Intervalo · saída do público':f.alert==='lotado'?'Lotação atingida. A fila anda quando alguém sair.':
      f.jamTime>1?'Libere a passagem do público.':
      f.doorReady?'Conferindo ingresso de '+R(f.quote):f.gate?'Aguardando a próxima pulseira':f.road?'Próximo grupo a caminho':'Sem fila';
    return section(stats('Na fila',f.gate,'Na estrada',f.road)+row('Ingressos pagos',m.sold)+
      meter(f.gateProgress)+sub(alert,f.alert==='lotado'?'hot':'')+
      (!v.managing&&f.doorReady?main('assist-gate',f.doorRush?'Conferindo…':'Ajudar na entrada',!f.doorRush&&v.playing):''))+
    section(head('Próximo ingresso')+'<div class="stepper">'+
      button('price-minus',I('minus'),'icon',amount>10,'','Baixar R$ 5')+
      '<span class="total">'+R(amount)+'</span>'+button('price-plus',I('plus'),'icon',amount<60,'','Subir R$ 5')+'</div>'+
      sub((amount>35?'Preço alto. Parte do público pode desistir.':amount<25?'Preço popular. Espere mais gente na fila.':'Quem já está a caminho mantém o preço anterior.')))+
    (v.festival&&v.construction&&v.op.started?section(head('Obras no recinto')+
      (v.intermission?
        row('Pessoas a caminho da saída',f.present+f.inTransit)+
        sub(v.playing||v.bosque?.playing?'A música pausa quando o recinto estiver livre.':'Use Play para o público continuar saindo.')+
        main('interval','Cancelar intervalo',v.writable&&!v.busy):
        sub(f.present+f.inTransit?'Suspenda as entradas e libere a pista para obras. A música toca durante a saída e pausa com o recinto vazio.':
          'Recinto livre. Pause e use B para mover as estruturas. Play reabre a portaria.')+
        (f.present+f.inTransit?main('interval','Fazer intervalo de montagem',v.writable&&!v.busy):''))):'')+
    section(row(kit.fast?'Catraca óptica':kit.check?'Leitor de pulseiras':'Conferência manual',dec(n.gateSeconds,2)+' s','sub')+
      bank(ups+(!v.festival&&!v.op.started&&n.night>=2&&!kit.promo?offer('promo','Divulgar a noite',R(n.fee),m.cash>=n.fee,'Mais chegadas e uma meta maior.'):'')+
      (kit.promo?sub('Divulgação contratada.','ok'):'')))+team(v,'gate');
  }
  const products=new Set(['water','drink','isotonic','meal','veggie']);
  const fig=id=>'<span class="service-art" data-product="'+E(id)+'">'+I(products.has(id)?id:'box',24)+'</span>';
  const present=(n)=>Number.isFinite(n);
  const depotUnits=n=>Math.max(0,Number.isFinite(n)?Math.floor(n):0);
  const depotEta=ms=>{const s=Math.max(0,Math.ceil((Number.isFinite(ms)?ms:0)/1000));return s<60?s+' s':Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s';};
  function psyPanel(v,nav){
    const d=v.depot,p=d.psy,ready=!v.busy&&v.writable!==false&&d.local,level=p?.level||0;
    if(d.tier<3)return head('Psy')+sub('Disponível a partir do depósito nível 4.');
    const cost=d.psyCosts?.[1],upgrade=!p?
      button('psy-buy','<strong>Comprar Psy</strong><small>'+R(cost)+'</small>','depot-buy psy-hire',!!(ready&&d.psyBosque&&v.money.cash>=cost),'',d.psyBosque?'Comprar Psy':'Adquira o Bosque e instale a segunda pista'):'';
    if(!p)return '<style>#r9 .psy-section{container-type:inline-size;container-name:depot-psy}#r9 .psy-intro{display:grid;grid-template-columns:62px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px;border:1px solid #85d4d536;border-radius:7px;background:#101f28}#r9 .psy-portrait{width:62px;height:82px;display:grid;place-items:center;overflow:hidden;border:1px solid #85d4d533;border-radius:6px;background:radial-gradient(circle,#173843,#0b141b 72%)}#r9 .psy-portrait i{display:block;width:50px;height:73.33px;background-image:url(/__rave-town/psy.png);background-size:400% 300%;background-position:0 0;background-repeat:no-repeat}#r9 .psy-copy{min-width:0}#r9 .psy-copy .micro{margin:0 0 4px}#r9 .psy-copy p{margin:3px 0}#r9 .psy-hire{min-width:102px;text-align:center}#r9 .psy-hire small{display:block;font-size:10px}#r9 .psy-hire:disabled{background:#101f28;border-color:#85d4d54d;color:#e4f2f7;opacity:.72}@container depot-psy (max-width:440px){#r9 .psy-intro{grid-template-columns:54px minmax(0,1fr)}#r9 .psy-portrait{width:54px;height:76px}#r9 .psy-hire{grid-column:2;justify-self:start}}</style><div class="psy-intro"><span class="psy-portrait" aria-hidden="true"><i></i></span><div class="psy-copy">'+head('Psy · Agente de Inteligência Artificial')+
      sub('Administra as compras do depósito.')+(!d.psyBosque?sub('Requer Bosque adquirido e segunda pista instalada.'):v.money.cash<cost?sub('Caixa insuficiente.'): '')+'</div>'+upgrade+'</div>';
    const ids=Object.keys(d.catalog||{}).filter(k=>products.has(k)),items=d.psyStatus||{};
    const raw=nav.psyDraft??(p.reserve===null?'':String(p.reserve)),reserve=Number(raw),
      valid=/^[0-9]+$/.test(String(raw))&&Number.isSafeInteger(reserve)&&reserve>=0&&reserve<=100000000,
      current=nav.psyRevision==null||nav.psyRevision===p.rev||valid&&reserve===p.reserve,
      changed=p.reserve===null||reserve!==p.reserve,
      available=p.reserve===null?0:Math.max(0,v.money.cash-p.reserve);
    const eligible=ids.filter(k=>items[k]?.units&&items[k].target-items[k].total>=d.catalog[k].pack&&items[k].freeQuota>=d.catalog[k].pack);
    const affordable=eligible.some(k=>Math.floor(available)>=Math.ceil(d.catalog[k].packCost*(d.vendors.express?.rate||0)/100));
    const status=p.reserve===null?'Aguardando confirmação da reserva':v.money.cash<=p.reserve?'Pausado · reserva de caixa':
      d.psyClock===false?(d.festival?'Em espera · música pausada':'Em espera · festa pausada'):
      !ids.some(k=>items[k]?.units)?'Em espera · nenhum posto instalado':
      !eligible.length?'Monitorando o estoque':
      !affordable?'Em espera · caixa acima da reserva insuficiente':
      d.free<=0||d.orders.length>=d.maxPending?'Em espera · depósito ou fila cheios':
      d.departures?.express===false?'Em espera · saída do drone ocupada':'Monitorando e repondo o estoque';
    return '<div class="psy-top"><div><strong>Psy</strong><small>'+E(status)+'</small></div></div>'+
      '<div class="psy-config"><p class="psy-note">Controla o abastecimento sozinho. Compra pelo Expresso da Serra de acordo com estoque, demanda dos postos e entregas já pagas.</p>'+
      '<div class="psy-overview"><span>Caixa '+R(v.money.cash)+'</span><span>Disponível para Psy '+R(available)+'</span></div>'+
      '<div class="psy-fields" style="grid-template-columns:minmax(0,1fr) auto;align-items:end"><label for="psy-reserve-input">Parar automação abaixo de (R$)'+
      '<input id="psy-reserve-input" type="number" data-psy="reserve" inputmode="numeric" min="0" max="100000000" step="1" value="'+E(raw)+'" '+(ready?'':'disabled')+'></label>'+
      button('psy-save','Confirmar','action psy-primary',ready&&valid&&current&&changed)+'</div>'+
      '<p class="psy-note">Não faz compras que reduzam o caixa abaixo da reserva. Retoma automaticamente quando houver saldo. Pedidos já pagos não são cancelados.</p>'+
      (!valid&&raw!==''?'<p class="psy-warning">Informe um valor inteiro entre R$ 0 e R$ 100.000.000.</p>':'')+
      (!current?'<p class="psy-warning">A reserva mudou. Edite novamente o valor.</p>':'')+
      '<div class="psy-summary">'+ids.map(k=>{
        const prod=d.catalog[k],st=items[k]||{};return '<div>'+fig(k)+'<span><strong>'+E(prod.label)+'</strong><small>'+
          (st.units?(st.physical||0)+' no depósito · '+(st.shelf||0)+' nos postos · '+(st.incoming||0)+' a caminho':'Posto não instalado')+'</small></span></div>';
      }).join('')+'</div></div>';
  }
  function depot(v,nav){
    const d=v.depot,menu=d.catalog||{},orders=Array.isArray(d.orders)?d.orders:[],vendors=Array.isArray(d.vendors)?d.vendors:Object.values(d.vendors||{}),
      shipments=[...(Array.isArray(d.shipments)?d.shipments:orders)].sort((a,b)=>
        (a.position||Infinity)-(b.position||Infinity)||a.etaMs-b.etaMs);
    const low=d.low||[],bundle=!!v.construction&&nav.depotSku==='low';
    const ids=Object.keys(menu).filter(id=>products.has(id)),id=bundle?'low':ids.includes(nav.depotSku)?nav.depotSku:ids[0],
      item=bundle?{pack:low.reduce((n,k)=>n+menu[k].pack,0),label:'reposição'}:menu[id],packs=nav.depotPacks||1,m=v.money,ready=!v.busy&&v.writable!==false;
    const stored=depotUnits(d.used),reserved=depotUnits(d.reserved),capacity=depotUnits(d.capacity),free=depotUnits(d.free);
    const current=head('Estoque real + reservas · expansão '+(depotUnits(d.tier)+1))+
      '<div class="depot-usage" role="meter" aria-label="Ocupação do depósito" aria-valuemin="0" aria-valuemax="'+capacity+
      '" aria-valuenow="'+(stored+reserved)+'"><i style="width:'+(capacity?Math.min(100,100*stored/capacity):0)+'%"></i><i style="width:'+
      (capacity?Math.min(100,100*reserved/capacity):0)+'%"></i></div>'+
      '<div class="depot-legend"><span><i></i>'+stored+' guardadas</span><span><i></i>'+reserved+' a caminho</span><span>'+free+' livres / '+capacity+' un.</span></div>';
    const deliveryList=(rows,title)=>rows.length?head(title)+'<ul class="depot-delivery-list">'+rows.map(o=>{
      const buyer=vendors.find(x=>x.id===o.vendor),cargo=o.cargo;
      const label=cargo?depotUnits(o.qty)+' un. · Reposição em grupo':depotUnits(o.qty)+' × '+(menu[o.sku]?.label||o.sku);
      const content=cargo?'<small>'+cargo.map(k=>depotUnits(k.qty)+' × '+E(menu[k.sku]?.label||k.sku)).join(' · ')+'</small>':'';
      return '<li>'+(cargo?serviceIcon('depot',24):fig(o.sku))+'<span><strong>'+E(label)+'</strong>'+content+'<small>'+E(buyer?.label||o.vendor)+(o.route?' · '+(o.vendor==='express'?'Voo direto':'Da cidade'):'')+'</small></span>'+
        '<time>'+(o.atBay?'Descarregando':o.position>1?'Na fila · '+o.position+'º':o.position===1?'Aproximando':o.etaMs<=1||d.upgrades?.unload?'A caminho':depotEta(o.etaMs))+'</time></li>';
    }).join('')+'</ul>':'';
    const arrivals=shipments.length?
      deliveryList(shipments.filter(o=>o.lane!=='air'),'Entregas terrestres')+
      deliveryList(shipments.filter(o=>o.lane==='air'),'Entregas na cobertura'):
      head('Entregas')+sub(I('empty',15)+' Nenhuma carga a caminho.');
    const selector=head('O que comprar')+'<div class="depot-items" role="group" aria-label="Produtos">'+ids.map(key=>{
      const o=menu[key],on=key===id||bundle&&low.includes(key),stock=depotUnits(d.stock?.[key]),incoming=orders.filter(x=>x.sku===key).reduce((n,x)=>n+depotUnits(x.qty),0);
      return '<button type="button" data-do="depot-sku" data-value="'+E(key)+'" aria-pressed="'+on+'" class="depot-item">'+fig(key)+
        '<span><strong>'+E(o.label)+'</strong><small>'+stock+' guardadas'+(incoming?' · +'+incoming:'')+
          (v.construction?' · '+depotUnits(o.stock)+' no posto':'')+'</small></span></button>';
    }).join('')+(v.construction?'<button type="button" data-do="depot-sku" data-value="low" aria-pressed="'+bundle+'" class="depot-item"'+(low.length?'':' disabled')+'>'+
      serviceIcon('depot',24)+'<span><strong>Repor em grupo</strong><small>'+(low.length===1?'1 item em baixa':low.length?low.length+' itens em baixa':'Sem faltas')+'</small></span></button>':'')+'</div>';
    const packButtons=item?.pack?'<div class="depot-packs" role="group" aria-label="Quantidade de lotes">'+[1,2,3].map(n=>
      '<button type="button" data-do="depot-packs" data-value="'+n+'" aria-pressed="'+(n===packs)+'">'+
      n+(n===1?' lote':' lotes')+'<small>'+depotUnits(item.pack)*n+' un.</small></button>').join('')+'</div>':'';
    const closedHint=!d.canOrder?'Vá até a casinha para encomendar. Lotes em trânsito já têm espaço reservado.':
      bundle?(low.length?(packs===1?'1 lote de cada':packs+' lotes de cada')+' · '+low.map(k=>menu[k].label).join(', ')+'.':
      'Todos os itens estão abastecidos ou a caminho.'):'Escolha o prazo e o preço do mesmo lote. O espaço fica reservado no pedido.';
    const supplierRows=bundle&&!low.length?'':vendors.map((seller,i)=>{
      const q=d.prices?.[id]?.[seller.id]?.[packs-1],
        label=E(seller.label),price=Number.isFinite(q?.cost)?R(q.cost):'—',name=['Drone · voo direto','Esportivo · rodovia','Utilitário · rodovia','Carrinho · rodovia'][i]||'Fornecedor',
        spawnReady=d.departures?.[seller.id]!==false,wait=seller.id==='express'?'Aguarde a decolagem':'Aguarde a saída terrestre',
        room=Number.isFinite(q?.qty)&&q.qty<=free, cash=Number.isFinite(q?.cost)&&m.cash>=q.cost,
        detail=!d.canOrder?'Compre na casinha':q?.reason==='vendor-locked'?'Fornecedor bloqueado nesta expansão':!spawnReady?wait:q?.reason==='dispatch'||orders.length>=d.maxPending?'Aguarde uma entrega':!room?'Sem espaço para este lote':!cash?'Faltam '+R(Math.max(0,(q?.cost||0)-m.cash)):q?.ok?'Comprar':'Indisponível',
        eta=depotEta(q?.etaMs??q?.travelMs??seller.travelMs)+(d.upgrades?.unload?' (prazo base)':'');
      return '<div class="depot-vendor" data-priority="'+i+'"><span><strong>'+label+'</strong><small>'+name+' · '+eta+'</small>'+
        (d.canOrder&&q?.ok&&cash&&room?'<small>Saldo '+R(m.cash-q.cost)+'</small>':'')+'</span>'+
        button(bundle?'depot-basket':'depot-buy','<strong>'+price+'</strong><small>'+detail+'</small>','depot-buy',!!(ready&&d.canOrder&&spawnReady&&q?.ok&&room&&cash),
          bundle?q?.token||'':id+':'+seller.id+':'+packs+':'+(d.seq??0),!spawnReady?wait:'Comprar '+(q?.qty||0)+' unidades de '+(item?.label||'')+' de '+seller.label+' por '+price+' · '+eta)+'</div>';
    }).join('');
    const next=d.next;
    const expansion=head('Estrutura')+(next?bank(offer('depot-expand','Expandir para '+depotUnits(next.capacity)+' un.',R(next.cost),
      ready&&d.local&&m.cash>=next.cost&&next.locked!==true&&next.ok!==false,E(next.reason||next.label||'Mais espaço para encomendas e estoque.'))):
      sub('O depósito já está na capacidade máxima.','ok'));
    // Local presentation only: keep the existing dispatch, price and eligibility checks.
    const upgradeArt=key=>key==='speed'?
      '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="depot-flame" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#128cdd"/><stop offset=".58" stop-color="#5ddaff"/><stop offset="1" stop-color="#e2ffff"/></linearGradient></defs><path d="M31 57C13 56 12 43 21 34c4-4 5-9 5-14 6 3 7 8 7 11 8-7 8-15 6-22 13 12 19 23 14 35-3 8-11 13-22 13z" fill="url(#depot-flame)" opacity=".82"/><path d="M32 53c-8 0-11-6-7-12 3-4 4-7 4-11 7 5 10 10 9 14 3-2 4-4 4-7 5 9 1 16-10 16z" fill="#d4faff"/></svg>':
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13 3-8 11h6l-1 7 9-11h-6z" fill="#42bdff" stroke="#d3f9ff" stroke-width="1.4" stroke-linejoin="round"/><path d="m12.6 6-4.5 6.5h4.2l-.8 4.6 4.6-5.7h-4z" fill="#c1f6ff" opacity=".8"/></svg>';
    const improvements=head('Melhorias do depósito')+'<style>#r9 .depot-upgrades{container-type:inline-size;container-name:depot-upgrades;display:grid;gap:7px;margin-top:8px}#r9 .depot-upgrade-card{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:center;gap:10px;padding:8px;border:1px solid #85d4d536;border-radius:7px;background:#101f28}#r9 .depot-upgrade-preview{width:52px;height:52px;display:grid;place-items:center;border:1px solid #85d4d533;border-radius:6px;background:radial-gradient(circle,#173843,#0b141b 70%)}#r9 .depot-upgrade-preview svg{width:39px;height:39px;filter:drop-shadow(0 0 5px #38bfff88)}#r9 .depot-upgrade-copy{min-width:0}#r9 .depot-upgrade-copy strong,#r9 .depot-upgrade-copy small{display:block}#r9 .depot-upgrade-copy strong{font-size:13px;color:#e4f2f7}#r9 .depot-upgrade-copy small{font-size:11px;line-height:1.3;color:#a8eaf0;margin-top:3px}#r9 .depot-upgrade-action{min-width:92px;text-align:center}#r9 .depot-upgrade-action small{display:block;font-size:10px}#r9 .depot-upgrade-state{font-size:11px;color:#8ce3bb;text-align:center}#r9 .depot-upgrade-state small{display:block;color:#a8eaf0;margin-top:3px}@container depot-upgrades (max-width:440px){#r9 .depot-upgrade-card{grid-template-columns:44px minmax(0,1fr);gap:8px}#r9 .depot-upgrade-preview{width:44px;height:44px}#r9 .depot-upgrade-preview svg{width:34px;height:34px}#r9 .depot-upgrade-action,#r9 .depot-upgrade-state{grid-column:2;justify-self:start}}</style><div class="depot-upgrades">'+[['unload','Descarga elétrica','−30% no tempo de descarga'],['speed','Logística turbinada','+30% na velocidade dos veículos']].map(([key,label,detail])=>{
      const owned=d.upgrades?.[key],cost=d.upgradeCosts?.[key]??(key==='unload'?2500:4000),enabled=!!(ready&&d.local&&m.cash>=cost);
      const reason=m.cash<cost?'Caixa insuficiente':!ready||!d.local?'Indisponível agora':'Comprar '+label;
      const action=owned?'<span class="depot-upgrade-state">Adquirida<small>'+R(cost)+'</small></span>':
        button('depot-upgrade','<strong>Comprar</strong><small>'+R(cost)+'</small>','depot-buy depot-upgrade-action',enabled,key,reason);
      return '<div class="depot-upgrade-card"><span class="depot-upgrade-preview">'+upgradeArt(key)+'</span><span class="depot-upgrade-copy"><strong>'+label+'</strong><small>'+detail+'</small>'+(!owned&&!enabled?'<small>'+reason+'</small>':'')+'</span>'+action+'</div>';
    }).join('')+'</div>';
    const orderTitle=bundle?'Reposição em grupo':E(item?.label||'Produto');
    const mode=nav.depotMode==='psy'?'psy':'buy';
    const modeBar='<div class="depot-mode" role="group" aria-label="Áreas do depósito">'+
      button('depot-mode','Compras','depot-mode-button',true,'buy','Compras do depósito',mode==='buy')+
      button('depot-mode','Psy','depot-mode-button',true,'psy','Gestão Psy',mode==='psy')+'</div>';
    const content=mode==='psy'?section(psyPanel(v,nav),'psy-section'):
      '<div class="depot-columns"><div>'+section(selector+packButtons+sub('O Depósito abastece os balcões automaticamente.'))+
      '</div><div>'+section(head(orderTitle+' · '+packs+(packs===1?' lote':' lotes'))+sub(closedHint,d.canOrder?'':'hot')+
      '<div class="depot-vendors">'+supplierRows+'</div>')+'</div></div>'+section(arrivals,'ops-deliveries')+section(expansion+improvements);
    return '<div class="depot-shell">'+section(current,'ops-shelf')+modeBar+content+'</div>';
  }
  function serviceToggle(v,s,action='service-toggle'){
    if(!s?.manualControl)return '';
    const open=s.manualState==='open',draining=s.manualState==='closing';
    const state=open?'Atendimento aberto':draining?'Encerrando atendimento':'Atendimento fechado';
    const note=draining?'Quem já está no atendimento termina.':'';
    const enable=v.writable!==false&&!v.busy&&!v.op?.outcome;
    return (action==='plot-service-toggle'?row('Atendimento',state,open?'ok':'sub'):'')+
      (note?sub(note):'')+button(action,I(open?'pause':'play',15)+' '+(open?'Fechar atendimento':'Abrir atendimento'),
        'action',enable,s.id+(open?':close':':open'),(open?'Fechar ':'Abrir ')+s.label);
  }
  function switchService(v,s){
    const units=Object.values(v.services?.byUnit||{}).filter(u=>u.type===s.type);
    if(!v.managing||units.length<2)return '';
    return section(head('Unidades')+buttons(units.map(u=>button('jump',E(u.label),'action'+(u.id===s.id?' chosen':''),u.id!==s.id,u.id)).join('')));
  }
  function catalogService(v,station){
    const s=v.services[station],m=v.money,n=station==='bar'?'bar':'truck',ready=!v.busy&&v.writable!==false;
    const cards=(s.items||[]).map(o=>{
      const val=station+':'+o.id,label=E(o.label),low=o.stock===0,
        depotStock=depotUnits(o.depotStock),
        stock=o.stock+' / '+o.cap+' un. para venda';
      return '<article class="service-card"><div class="service-product">'+fig(o.id)+
        '<div><h3>'+label+'</h3><span class="'+(low?'hot':'sub')+'">'+(low?'Esgotado · ':'')+stock+'</span></div></div>'+
        '<div class="service-sell"><span class="sub">Venda</span><div class="service-price">'+
        button('service-price',I('minus',15),'icon',ready&&o.price>o.minPrice,val+':-1','Baixar preço de '+o.label)+
        '<span class="num">'+R(o.price)+'</span>'+
        button('service-price',I('plus',15),'icon',ready&&o.price<o.maxPrice,val+':+1','Subir preço de '+o.label)+'</div></div>'+
        row('Depósito',depotStock+' un.')+'</article>';
    }).join('');
    const up=s.upgrade,missing=up&&m.cash<up.cost;
    const extras=up?bank(offer('service-upgrade',E(up.label),R(up.cost),ready&&!missing&&!up.locked,
      up.locked?E(up.detail||'Ainda bloqueado.'):missing?'Faltam '+R(up.cost-m.cash):E(up.detail||''),s.id||station)):'';
    const waiting=Number(s.queue)||0;
    const statName=present(s.margin)?'Margem do conjunto':'Vendas do conjunto';
    const statValue=present(s.margin)?s.margin:s.revenue;
    const serviceStatus=s.status||(s.available===false?'Balcão desligado':
      waiting?waiting===1?'1 pessoa aguardando':waiting+' pessoas aguardando':'Sem fila');
    return switchService(v,s)+section('<div class="service-status">'+serviceIcon(n==='bar'?'bar':'food',21)+
      '<div><strong>'+E(serviceStatus)+'</strong>'+(present(s.waitSeconds)&&waiting>0?
      '<div class="sub">Maior espera: '+Math.ceil(s.waitSeconds)+' s</div>':'')+'</div></div>'+serviceToggle(v,s)+
      (present(s.margin)&&present(s.revenue)?row('Vendas do conjunto',R(s.revenue)):'')+
      (present(statValue)?row(statName,R(statValue),statValue<0?'hot':''):'')+
      (present(s.progress)?meter(s.progress):'')+
       (s.equipment?.length?row('Instalado nesta unidade',E(s.equipment.join(' · '))):'')+
      (station==='bar'&&!v.managing&&s.serving&&s.available!==false?main('assist-bar',s.rush?'Servindo…':'Ajudar a servir',ready&&v.playing&&!s.rush):''))+
      section(head('Cardápio e estoque')+sub('Cardápio, preços e estoque compartilhados; o Depósito repõe sem nova cobrança.')+
      '<div class="service-catalog">'+cards+'</div>'+button('jump',serviceIcon('depot',16)+' Ver Depósito','action',true,'depot'))+
      (extras?section(head('Melhorias de atendimento')+extras):'')+
      (station==='bar'&&v.staff?.bar?team(v,'bar'):'' );
  }
  function cleaningCrew(v,s,central=false){
    const active=!!s.crewHired,scheduled=!!s.crewScheduled,ended=!active&&(scheduled||s.crewEnded);
    const able=v.writable!==false&&!v.busy&&!v.op?.outcome;
    const status=active?'Em turno':ended?'Turno encerrado':'Sem equipe';
    const cash=v.money.cash,short=cash<s.crewCost;
    const hire=active?'':central?sub('Contrate o turno no posto.'):
      main('service-hire',(ended?'Contratar novo turno':'Contratar limpeza')+' · '+R(s.crewCost),
        able&&s.canHire!==false&&!short,s.id||'wc')+
      sub(s.canHire===false?'Contrate na próxima abertura.':short?'Faltam '+R(s.crewCost-cash)+' no caixa.':'Um turno de limpeza neste banheiro.');
    const renewal=active||scheduled?bank(
      toggle('service-crew-renew',s.crewRenew,'Renovar turno','Debita '+R(s.crewCost)+' no novo turno se houver reserva.',s.id+':'+(s.crewRenew?'0':'1'),able)+
      offer('service-crew-floor','Reserva protegida',R(s.crewFloor),able,'Valor que fica no caixa após renovar.',s.id+':'+s.crewNextFloor)):'';
    return row(central?E(s.label):'Limpeza',status,active?'ok':'sub')+hire+
      (scheduled&&!active?sub('Renovação pendente.'):'')+renewal;
  }
  function toilet(v){
    const s=v.services.toilet,m=v.money,active=(s.cleaningSeconds||0)>0,on=s.available!==false&&!active;
    const up=s.upgrade,able=v.writable!==false&&!v.busy;
    const q=Number(s.queue)||0,n=Number(s.units)||1;
    const status=s.status||(active?'Em limpeza':on?'Aberto':'Indisponível');
    const closed=s.manualState==='closing'||s.manualState==='closed';
    const states=(s.bays||Array.from({length:n},()=> 'free')).slice(0,2).map(x=>!on&&x==='free'?(closed?'manual':'clean'):x);
    const signs={free:['Livre','ok'],entering:['Entrando','hot'],occupied:['Ocupada','hot'],manual:['Fechada','sub'],clean:[active?'Em limpeza':'Aguarda limpeza','hot'],
      locked:['A instalar','']};
    const doors=states.map((x,i)=>row('Cabine 0'+(i+1),(signs[x]||signs.free)[0],(signs[x]||signs.free)[1])).join('');
    const cleanliness=Math.max(0,Math.min(100,Number(s.cleanliness)||0));
    const reason=closed?(active?'A limpeza continua com o posto fechado.':'Abra para receber novas pessoas.'):
      active?'Reabre em '+Math.ceil(s.cleaningSeconds)+' s.':!on?'A limpeza libera novas entradas.':
      'Cabines ocupadas terminam o atendimento antes da limpeza.';
    return switchService(v,s)+section('<div class="service-status '+(!on?'hot':'')+'">'+serviceIcon('wc',22)+'<div><strong>'+E(status)+
      '</strong><div class="sub">'+n+(n===1?' cabine habilitada':' cabines habilitadas')+' · '+q+' na fila</div></div></div>'+serviceToggle(v,s)+doors+
      row('Condição de limpeza',Math.round(cleanliness)+'%')+meter(cleanliness/100,cleanliness<35?'hot':'')+
      sub(E(s.hint||reason),!on?'hot':'')+
      main('service-clean',active?'Limpeza em andamento':'Iniciar limpeza',able&&!active&&s.canClean!==false,s.id||'wc'))+
      section(head('Equipe')+cleaningCrew(v,s))+
      (up?section(head('Capacidade')+bank(offer('service-upgrade',E(up.label),R(up.cost),
        able&&!up.locked&&m.cash>=up.cost,E(up.detail||''),s.id||'wc'))):'');
  }
  function bar(v){
    if(v.services?.bar)return catalogService(v,'bar');
    const {flow:f,money:m,kit,n}=v,water=m.water,drink=m.stock-water,drinkHead=f.head==='drink';
    const inStock=drinkHead?drink:water,order=drinkHead?'Drink':'Água';
    const title=f.serving?'Pedido de '+order.toLowerCase():f.waiting?'Aguardando no balcão':'Balcão livre';
    const state=f.serving&&!inStock?'Sem '+order.toLowerCase()+' para este pedido. Reponha o estoque.':
      f.serving?'Espera de '+Math.floor(f.barWait)+' s · '+dec(n.barSeconds,2)+' s por pedido':
      f.waiting?'O próximo cliente está se aproximando.':m.drinks+' vendas nesta noite';
    const ups=upgrade(v,'cooler')+(kit.cooler?upgrade(v,'draft'):'');
    return section(row('<strong>'+title+'</strong>',f.waiting+' na fila')+meter(f.barProgress,!inStock?'hot':'')+
      sub(state,!inStock&&f.serving?'hot':'')+
      (!v.managing&&f.serving&&inStock?main('assist-bar',f.pourRush?'Servindo…':'Ajudar a servir',v.playing&&!f.pourRush):''))+
      section(head('Estoque e preço de venda')+stats('Água · R$ 5',water,'Drink · R$ 14',drink)+
      button('jump',serviceIcon('depot',16)+' Ver Depósito','action',true,'depot'))+
      section(head('Atendimento')+(f.stats.walkouts||f.stats.missed?row('Desistências na fila',f.stats.walkouts||0,'sub')+row('Pedidos perdidos por lotação',f.stats.missed||0,'sub'):'')+
      bank((v.crew?row('Reforço do contrato anterior',time(v.crew/1000),'ok'):'')+ups)+
        (!ups?sub('Geladeira e linha de serviço instaladas.','ok'):''))+team(v,'bar');
  }
  const energyPages=[['overview','Visão geral','bolt'],['diesel','Diesel','fuel'],['circuits','Circuitos','circuits'],['equipment','Equipamentos','energy'],['crew','Equipe','people']];
  const energyArt=(key,alt='generator')=>'<div class="en-art">'+(root.PVT_RAVE_ENERGIA_ART?.image(key)||I(alt,26))+'</div>';
  const unitPrice=c=>Number.isFinite(c)?'R$ '+(c/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'/L':'—';
  const enTitle=(label,detail)=>'<header class="en-lead"><h3>'+label+'</h3>'+sub(detail)+'</header>';
  const enMetric=(label,value,detail='')=>'<div class="en-metric"><span>'+label+'</span><strong>'+value+'</strong>'+sub(detail)+'</div>';
  const enFlag=(value,color='')=>'<span class="en-flag '+color+'">'+I(color==='warn'?'alert':color==='ok'?'success':'info',13)+' '+value+'</span>';
  function energyCrew(v,s){
    const {op:o,money:{cash}}=v, price=s.ceilingCentsPerL;
    const blocked=!o.started?'Abra a pista com Play para contratar.':o.outcome?'A festa já encerrou.':
      !v.festival&&o.elapsedMs+s.duration>o.nightMs?'O tempo restante da noite é menor que um turno.':
      !v.writable?'O caixa está indisponível nesta sessão.':v.busy?'Aguarde a operação em andamento.':
      cash<s.cost?'Faltam R$ '+dec(s.cost-cash,2)+' no caixa.':'';
    const turn=s.active?'':'<article class="en-option"><div>'+
      enFlag(blocked?'Contratação bloqueada':'Turno disponível',blocked?'warn':'ok')+
      sub(blocked||'O valor do turno sai do caixa na hora.')+'</div>'+
      main('crew-hire','Contratar turno',!blocked,'generator')+'</article>';
    const automation=s.id?section(enTitle('Automação da equipe')+bank(
      toggle('crew-renew',s.renew,'Renovar turno','Cobra '+R(s.cost)+' por novo turno, respeitando o horário e a reserva.','generator',v.writable)+
      toggle('crew-auto',s.auto,'Reposição automática','Pede '+dec(s.orderLitres)+' L quando a autonomia cai abaixo de 50 s.','generator',v.writable)+
      offer('crew-reserve','Reserva protegida',R(s.floor),v.writable&&!v.busy,'Valor preservado nos gastos automáticos. Selecione para alternar.','generator')),'en-section'):'';
    const enabled=v.writable&&!v.busy&&Number.isFinite(price)&&Number.isFinite(s.minimumCentsPerL)&&Number.isFinite(s.maximumCentsPerL);
    return '<article class="en-crew">'+energyArt('technician')+'<div>'+
      enFlag(s.active?'Em serviço':s.id?'Turno encerrado':'Sem turno ativo',s.active?'ok':'')+'<h3>'+E(s.label)+'</h3>'+
      sub('Cuida do diesel do gerador durante o turno. A potência depende do equipamento instalado.')+'</div></article>'+
      '<div class="en-metrics">'+enMetric('Custo do turno',R(s.cost))+
      enMetric(s.active?'Tempo restante':'Duração do turno',time(Math.ceil((s.active?s.remaining:s.duration)/1000)),'min:s')+
      enMetric('Consumo de diesel','−'+dec(s.savings)+'%','durante o turno')+'</div>'+turn+automation+
      (s.id?'<section class="en-section">'+enTitle('Teto de compra automática',
        'Preço máximo por litro nos pedidos da técnica. Pedidos manuais seguem o preço da aba Diesel.')+
      '<div class="en-price">'+button('generator-price-ceiling','− R$ 1','action',enabled&&price>s.minimumCentsPerL,'-1','Reduzir teto em um real por litro')+
      '<strong>'+unitPrice(price)+'</strong>'+button('generator-price-ceiling','+ R$ 1','action',enabled&&price<s.maximumCentsPerL,'1','Aumentar teto em um real por litro')+'</div>'+
      '<div class="en-quick" role="group" aria-label="Teto sugerido por litro">'+[6,8,10,12,14,18,30].map(n=>'<button type="button" class="en-tab" data-do="generator-price-limit" data-value="'+n+'" aria-pressed="'+(price===n*100)+'"'+(enabled?'':' disabled')+'>R$ '+n+'</button>').join('')+'</div>'+
      (s.active&&s.auto?sub(E(s.reason)):'')+'</section>':'');
  }
  function energy(v,nav){
    const {fuel:f,circuits=[],equipment=[],loads=[],crew:g}=v.energy;
    const {op:o}=v, dry=!o.fuelMl, over=o.demandWatts>o.generatorWatts;
    const current=equipment.find(x=>x.status==='equipped'&&x.action==='upgrade-generator');
    const pending=f.pending||v.pending;
    const eta=pending?.etaMs;
    const seconds=f.autonomySeconds??v.reserve;
    const reserve=Number.isFinite(seconds)?time(seconds):'—';
    const cap=f.capLitres, litres=f.litres??o.fuelMl/1000;
    const available=v.energy.deliveredWatts??(o.tripped||dry||!o.started?0:o.demandWatts);
    const page=nav.genPage||(!o.tripped&&dry?'diesel':'overview');
    const market={up:['Em alta','warn'],down:['Em queda','ok'],flat:['Estável','']};
    const loaded=loads.filter(x=>x.on&&x.watts>0);
    const loadRows=items=>root.PVT_RAVE_MENUS.loads(items,energyArt);
    const power= o.tripped ? enFlag('Disjuntor aberto','warn') : dry ? enFlag('Tanque vazio','warn') : !o.started||o.outcome ? enFlag('Sem fornecimento') : enFlag('Quadro operando','ok');
    const breaker=o.tripped?'<div class="en-callout">'+sub(over?'Reduza '+kw(o.demandWatts-o.generatorWatts)+' no quadro antes de rearmar.':'A carga cabe no gerador. Você já pode rearmar o quadro.')+
      (over?main('generator-tab','Ver circuitos',true,'circuits'):main('reset-breaker','Rearmar disjuntor',!v.busy))+'</div>':'';
    let body='';
    if(page==='overview'){
      body='<div class="en-hero">'+energyArt(current?.art||'gen-0')+'<div>'+power+'<h3>'+E(current?.label||'Central de energia')+'</h3>'+sub(eta!=null?'Diesel a caminho · '+Math.ceil(eta/1000)+' s':over?'Demanda acima do limite.':dry?'Peça diesel para religar o quadro.':seconds<100?'Reserva baixa. Veja os prazos em Diesel.':'')+'</div></div>'+
        '<div class="en-metrics">'+enMetric('Carga entregue',kw(available),'de '+kw(o.generatorWatts)+' disponíveis')+enMetric('Diesel no tanque',dec(litres)+' L',cap?'de '+dec(cap)+' L':'')+
        enMetric('Autonomia',reserve,'na carga atual')+'</div>'+
        '<section class="en-section">'+row('Demanda dos circuitos',kw(o.demandWatts)+' / '+kw(o.generatorWatts))+meter(o.demandWatts/o.generatorWatts,over?'hot':'')+
        sub('Pico previsto de '+kw(v.peak??o.demandWatts)+'. A demanda inclui os circuitos ligados mesmo sem fornecimento.')+breaker+'</section>'+
        '<section class="en-section">'+enTitle('Consumo por equipamento',available?'Circuitos em operação.':'Carga prevista quando o gerador voltar.')+
        (loaded.length?'<div class="en-loads">'+loadRows(loaded)+'</div>':sub('Não há equipamentos consumindo nesta configuração.'))+'</section>';
    }else if(page==='diesel'){
      const m=market[f.trend]||market.flat;
      const band={low:'Preço baixo',mid:'Preço médio',high:'Preço alto'}[f.band];
      const range=Number.isFinite(f.minCentsPerL)&&Number.isFinite(f.maxCentsPerL);
      const knob=range?Math.min(100,Math.max(0,100*(f.currentCentsPerL-f.minCentsPerL)/Math.max(1,f.maxCentsPerL-f.minCentsPerL))):0;
      const tape=(f.tape||[]).map(t=>'<div'+(t.active?' class="current" aria-current="true"':'')+'><span>'+E(t.label)+'</span><strong>'+unitPrice(t.centsPerL)+'</strong></div>').join('');
      const offers=(f.offers||[]).map(q=>{
        const label=(q.id==='fill'?'Completar tanque'+(q.ml>0?' · '+dec(q.ml/1000)+' L':''):'Pedir '+(q.label||dec(q.ml/1000)+' L'));
        return '<article class="en-option"><div><strong>'+E(label)+'</strong>'+sub(q.reason?E(q.reason):q.etaMs?'Entrega em cerca de '+Math.ceil(q.etaMs/1000)+' s':'')+'</div>'+
          main('order-fuel',q.ml>0&&Number.isFinite(q.cents)?R(q.cents/100):'Indisponível',q.available&&!v.busy,q.id)+'</article>';
      }).join('');
      body=enTitle('Abastecimento','Escolha quanto pedir. O total acompanha o preço por litro do momento da compra.')+
        '<div class="en-metrics">'+enMetric('Preço atual',unitPrice(f.currentCentsPerL),enFlag(f.setup?'Montagem':(band?band+' · '+m[0].toLowerCase():m[0]),f.setup?'ok':m[1]))+
        enMetric('Tanque',dec(litres)+' L',cap?'de '+dec(cap)+' L':'')+enMetric('Autonomia',reserve)+'</div>'+
        '<section class="en-section">'+enTitle('Faixa de preço',E(f.marketHint||'O valor varia conforme o horário da festa.'))+
        (Number.isFinite(f.nextCentsPerL)&&Number.isFinite(f.nextInMs)?sub('Próxima faixa: '+unitPrice(f.nextCentsPerL)+' em cerca de '+time(Math.ceil(f.nextInMs/1000))+'.'):'')+
        (range?'<div class="en-market-meter" role="meter" aria-label="Preço atual do diesel" aria-valuemin="'+f.minCentsPerL+'" aria-valuemax="'+f.maxCentsPerL+'" aria-valuenow="'+f.currentCentsPerL+'" aria-valuetext="'+unitPrice(f.currentCentsPerL)+'"><span style="left:'+knob+'%"></span></div>':'')+
        (tape?'<div class="en-tape">'+tape+'</div>':'')+'</section>'+
        '<section class="en-section">'+enTitle('Pedir diesel','A entrega vai direto para o gerador.')+
        (eta!=null?'<div class="en-callout">'+row('Entrega a caminho',dec(pending.litres??((pending.ml??10000)/1000))+' L · '+Math.ceil(eta/1000)+' s','ok')+
          (v.festival?festivalDeliveryNote(v):v.pausedVenue&&!pending.opening&&(dry||o.tripped)?main('resume-delivery','Aguardar entrega sem música',true):'')+'</div>':'<div class="en-options">'+(offers||sub('Sem pedidos disponíveis agora.'))+'</div>')+breaker+'</section>';
    }else if(page==='circuits'){
      body=enTitle('Quadro de distribuição','Isole um circuito sem desligar os outros. A capacidade disponível é a mesma para todo o quadro.')+
        '<div class="en-metrics">'+enMetric('Demanda total',kw(o.demandWatts))+enMetric('Limite do quadro',kw(o.generatorWatts))+enMetric('Fornecimento',kw(available))+'</div>'+breaker+
        '<div class="en-circuits">'+circuits.map(c=>'<article class="en-circuit">'+energyArt(c.art)+'<div><strong>'+E(c.label)+'</strong>'+
        sub(E(c.reason||c.detail||''))+sub((c.on?'No quadro: ':'Ao ligar: ')+kw((c.on?c.watts:c.planned)||0))+'</div>'+
        '<button type="button" data-do="'+E(c.action||'energy-circuit')+'" data-value="'+E(c.id)+'" aria-label="'+(c.on?'Desligar ':'Ligar ')+E(c.label)+'" aria-pressed="'+!!c.on+'" class="en-control"'+(c.allowed&&!v.busy?'':' disabled')+'>'+enFlag(c.on?'Ligado':'Desligado',c.on?'ok':'')+'<span aria-hidden="true" class="switch '+(c.on?'on':'')+'"></span></button></article>').join('')+'</div>';
    }else if(page==='equipment'){
      const statuses={equipped:'Em uso',available:'Disponível',locked:'Bloqueado',owned:'Adquirido'};
      const catalog=equipment.filter(e=>e.id);
      const preview=catalog.find(e=>String(e.id)===String(nav.genPreview));
      const facts=e=>{
        const s=e.stats||{}, limit=e.maxWatts??s.capacity;
        return [[Number.isFinite(limit),'Capacidade',kw(limit||0)],
          [Number.isFinite(s.headroom),'Folga na carga atual',kw(s.headroom||0)],
          [Number.isFinite(s.estimatedBurn),'Na carga atual',dec(s.estimatedBurn||0,2)+' L/min'],
          [Number.isFinite(s.peakHeadroom),'Folga no pico',kw(s.peakHeadroom||0)],
          [Number.isFinite(s.tankLitres),'Tanque',dec(s.tankLitres||0)+' L'],
          [Number.isFinite(s.newBurn),'Após instalar',dec(s.newBurn||0,2)+' L/min'],
          [Number.isFinite(s.savings)&&s.savings>0,'Economia de diesel',dec(s.savings||0)+'%']].filter(x=>x[0]).map(([,k,val])=>enMetric(k,val)).join('');
      };
      body=enTitle('Parque de energia','Compare o equipamento com a sua carga atual antes de investir.')+
        (preview?'<section class="en-section en-inspect"><div class="en-hero">'+energyArt(preview.art)+'<div>'+enFlag('Prévia')+'<h3>'+E(preview.label)+'</h3>'+sub(E(preview.detail||''))+'</div></div>'+
          '<div class="en-metrics">'+facts(preview)+'</div>'+sub(E(preview.reason||''))+
          '<div class="en-actions">'+button('generator-preview','Fechar prévia','action',true,'close')+
          (preview.status==='available'&&preview.action?main(preview.action,'Comprar · '+R(preview.price),!v.busy,preview.action==='upgrade'?'economy':preview.id):'')+'</div></section>':'')+
        '<div class="en-catalog">'+catalog.map(e=>'<article class="en-product">'+energyArt(e.art)+'<div class="en-product-copy">'+
          enFlag(statuses[e.status]||'',e.status==='equipped'?'ok':'')+'<h4>'+E(e.label)+'</h4>'+sub(E(e.reason||e.detail||''))+
          '<div class="en-actions">'+button('generator-preview',String(preview?.id)===String(e.id)?'Prévia aberta':'Ver prévia','action',true,e.id)+(e.price!=null?'<strong>'+R(e.price)+'</strong>':'')+'</div></div></article>').join('')+'</div>';
    }else body=energyCrew(v,g);
    const tabs=energyPages.map(([id,label,glyph])=>'<button type="button" class="en-tab" data-do="generator-tab" data-value="'+id+'" aria-pressed="'+(page===id)+'">'+I(glyph,15)+'<span>'+label+'</span></button>').join('');
    return '<div class="en-wrap"><nav class="en-tabs" aria-label="Painel de energia">'+tabs+'</nav><div class="en-body">'+body+'</div></div>';
  }

  function generator(v){
    const {op:o,money:m,kit,model,n}=v,dry=!o.fuelMl,over=o.demandWatts>o.generatorWatts;
    const q=v.fuelOffer,eta=v.pending?.etaMs;
    const order=eta!=null?row((v.pending?.opening?dec(v.pending.litres):'10')+' L a caminho',Math.ceil(eta/1000)+' s','ok'):
      q.setup?offer("order-fuel","Pedir 10 L",R(q.cents/100),q.available,
        q.room?"Preço de montagem: R$ 5/L.":"Espaço menor que 10 L.")+
        offer("fill-fuel","Completar tanque · "+dec(q.fill.fuelMl/1000)+" L",R(q.fill.cents/100),q.fill.available,
          !q.fill.room?"Tanque cheio.":m.cash<q.fill.cents/100?"Faltam "+R(q.fill.cents/100-m.cash)+".":
          "Preço de montagem. Ao abrir, 10 L começam em "+R(q.liveCents/100)+" e variam durante a festa.") :
      offer('order-fuel','Pedir 10 L',R(q.cents/100),q.available,
      q.windowClosed||q.afterClose?'Pedidos encerrados: a entrega pode chegar após o fechamento.':
      !q.ready?'Entrega disponível com a pista aberta.':!q.room?'Tanque sem espaço.':
      m.cash<q.cents/100?'Faltam '+R(q.cents/100-m.cash)+' para a entrega.':'Entrega em 9 a 15 s; o preço muda ao longo do dia.');
    const next=kit.power.next;
    const rows=C.ordered.map(c=>{
      const units=model.own.filter(u=>u.circuit===c&&model.state.placed[u.id]?.on);
      const load=units.reduce((n,u)=>n+u.watts,0);
      const off=!!model.state.off[c],ok=!off||!load||o.demandWatts+load<=o.generatorWatts;
      if(!load&&!off)return '';
      const detail=!load?'Isolado · sem carga':kw(load)+(off?ok?' · Isolado':' · Excede o limite':'');
      return toggle('circuit',!off,circuit[c],detail,c,ok&&!v.busy);
    }).join('');
    const aux=!!(kit.cooler||kit.lights||kit.screen||kit.rig.art!=='silk');
    const powerBlock=section(row(o.tripped?'<strong class="hot">Disjuntor aberto</strong>':'Carga atual',kw(o.demandWatts)+' / '+kw(o.generatorWatts))+
      meter(o.demandWatts/o.generatorWatts,over?'hot':o.demandWatts>.86*o.generatorWatts?'urgent':'')+
      (o.tripped?note(over?'Desligue pelo menos '+kw(o.demandWatts-o.generatorWatts)+' para rearmar.':'Carga dentro do limite. O disjuntor já pode ser rearmado.')+
        main('reset-breaker','Rearmar disjuntor',!over):sub('Pico previsto de '+kw(v.peak)+(n.kind==='grid'?' com a luz da estrada.':'.'),v.peak>o.generatorWatts?'hot':'')));
    const fuelBlock=section(stats('Diesel',dec(o.fuelMl/1000)+' L','Autonomia',time(v.reserve))+bank(order)+
        (v.festival&&eta!=null?festivalDeliveryNote(v):v.pausedVenue&&!v.festival&&!v.pending?.opening&&eta!=null&&(dry||o.tripped)?main('resume-delivery','Aguardar entrega sem música',true):''));
    return (dry&&!o.tripped?fuelBlock+powerBlock:powerBlock+fuelBlock)+
      (rows||aux?section(head('Circuitos')+bank(rows+(aux?toggle('aux',!v.auxiliaryOff,'Auxiliares','Refrigeração, luz e vídeo'):''))):'')+
      section(head('Ampliar capacidade')+bank((next?offer('upgrade-generator',next.label,R(next.price),!needs(v,next),needs(v,next)||'Mantém o diesel do tanque.'):'')+
      upgrade(v,'economy'))+(!next&&kit.economy?sub('Banco completo com regulador.','ok'):''))+team(v,'generator');
  }
  function stage(v,nav,a){
    const {kit}=v,lot=kit.lot,art=nav.tab==='art',slot=art?'art':'stage';
    const selected=nav.item||kit.rig[slot],target=W.label(W.parts[selected]||W.parts[kit.rig[slot]],kit.rig);
    const list=W.all.filter(p=>p.slot===slot).map(p=>{
      const owned=kit.owned.includes(p.id),chosen=kit.rig[slot]===p.id,why=needs(v,p,1,owned),s=W.stages[p.id];
      const size=s?dec(s.width*2)+' m · '+s.slots+' pessoas':'';
      const text=chosen?badge('Em uso','ok'):why?why:owned?'Comprado':'';
      const display=W.label(art&&chosen?W.finish(kit.rig):p,kit.rig);
      return button('inspect',photo(display.key,art?'show':'stage')+
        '<span class="stack"><span class="split"><span>'+E(display.name)+'</span>'+
        '<span class="price">'+(owned?(chosen?'Em uso':'Seu'):R(p.price))+'</span></span>'+
        meta(v,p,owned)+(display.id!==p.id?sub('Acabamento de '+E(p.name)):art&&W.finishes[p.id]?sub('Inclui '+E(W.finishes[p.id].name)):'')+(size?'<span class="sub">'+size+'</span>':'')+
        (why&&!owned?'<span class="sub">'+I('lock',12)+why+'</span>':'')+'</span>',
        'catalog-item'+(selected===p.id?' selected':'')+(why?' locked':''),true,p.id);
    }).join('');
    const owned=kit.owned.includes(target.id),inUse=kit.rig[slot]===target.id;
    const need=needs(v,target,1,owned);
    const draw=a.forecastRig({...kit.rig,[slot]:target.id});
    const risk=draw>v.op.generatorWatts;
    const build=inUse?badge(I('check',15)+' Instalado','ok'):lot.tier<target.tier?
      main('tab','Ver terreno necessário',true,'land'):
      main('build',v.construction&&!art?need||(owned?'Posicionar':'Posicionar · '+R(target.price)):
        risk&&nav.force?'Instalar e desarmar o quadro':need||(owned?'Instalar':'Comprar e instalar · '+R(target.price)),
        !need&&!v.busy,target.id,risk&&!need);
    const alt=art&&W.finishes[kit.rig.art],current=W.finish(kit.rig);
    const finish=alt&&inUse?section(head('Acabamento')+sub('Incluído na compra. Mantém o efeito e o consumo.')+
      buttons([W.parts[kit.rig.art],alt].map(p=>button('stageFinish',E(p.name)+(p.id===current.id?' ✓':''),'action',p.id!==current.id&&v.writable&&!v.busy,p.id)).join(''))):'';
    return {body:section(head(art?'Peças de palco':'Estruturas')+bank(list))+finish,
      footer:inUse?'':('<h3>'+target.name+'</h3>'+sub(target.detail)+wattsAfter(v,draw)+
        (risk&&!need?note('O gerador vai desarmar. Desligue uma carga ou amplie o quadro.'):'')+build)};
  }
  const laserGlyph='<svg class="rave-glyph" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h7v6H3zM10 12h11M10 12l10-7m-10 7 10 7"/></svg>';
  function screenPanel(v,nav){
    const item=N.investments.screen,have=v.kit.screen,why=needs(v,item);
    if(!have){
      const over=!v.auxiliaryOff&&v.op.demandWatts+item.watts>v.op.generatorWatts;
      return {body:section('<div class="hero">'+photo(item.key,'office')+
        '<div class="stack"><h3>Painel de LED</h3>'+meta(v,item)+'</div></div>'+
        sub('O conjunto inclui a tela da cabine e as duas laterais. A instalação libera a contratação do VJ.')+
        row('Investimento',R(item.price))+(why?note(E(why)):over?note('Esta compra vai desarmar o quadro.'):'')),
        footer:main('upgrade','Instalar · '+R(item.price),v.writable&&!v.busy&&!why,'screen',over&&!why)};
    }
    const saved=v.kit.rig.wings||0,mask=nav.ledDraft?.mask??saved,canEdit=v.writable&&!v.busy;
    const p=v.screenStatus;
    const signal=p.isolated?'Circuito isolado no gerador':!p.powered?'Sem alimentação':p.vjLive?'Sinal do VJ ativo': 'Marca da cabine';
    const side=(label,bit)=>{
      const on=!!(mask&bit);
      return toggle('led-side',on,E(label),on?'Montada':'No acervo',String(bit),canEdit);
    };
    return {body:section(head('Sinal e energia')+row('Saída',E(signal))+
      row('Consumo do conjunto',item.watts+' W')+
      sub(p.isolated?'Religue o circuito LED e VJ no gerador.':
        v.kit.vj?'Cabine e laterais compartilham o sinal. Com o VJ e a música ativos, as telas acompanham a faixa.':
        'A cabine exibe a marca. Contrate o VJ em Luz e arte para usar a programação musical.'))+
      section(head('Telas do palco')+bank(
        '<div class="led-cabine">'+stack('Cabine','Tela principal')+badge('Instalada','ok')+'</div>'+
        side('Lateral esquerda',1)+side('Lateral direita',2))+
        sub('Laterais incluídas. Posições fixas no palco, com a mesma carga em qualquer combinação.')),
      footer:mask!==saved?buttons(main('led-apply','Salvar montagem',canEdit)+button('led-cancel','Cancelar')):''};
  }
  function fogPanel(v,nav){
    const F=root.PVT_RAVE_FOG_MACHINE,d=nav.fog;
    if(!F.installed(v.kit)||!d)return {body:section(sub('Instale o par de máquinas em Luz e arte.'))};
    const {scope,choice}=d,headChoice=choice.heads[scope],ready=v.writable&&!v.busy;
    const tiles=F.ids.map((id,i)=>button('fog-select',
      '<span class="emitter-label">'+(i?'Direita':'Esquerda')+'</span>'+
      '<span class="emitter-state">'+(scope===id?'Selecionada':F.modes[choice.heads[id].mode])+'</span>',
      'action emitter-cell'+(id===scope?' fog-selected':''),ready,id,'Máquina '+(i?'direita':'esquerda'),id===scope)).join('');
    const select=(name,value,entries)=>'<label class="vj-line"><span>'+name+'</span><select data-fog="'+value+'">'+
      Object.entries(entries).map(([key,label])=>'<option value="'+key+'"'+(String(headChoice[value])===key?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
    const slide=(key,label,value,group)=>'<label class="vj-line"><span>'+label+'</span><input data-fog="'+key+'" type="range" min="0" max="100" step="1" value="'+value+'" style="--fill:'+value+'%" aria-label="'+label+' · '+group+'"><output>'+value+'%</output></label>';
    return {body:section(head('Emissores de fumaça')+sub('Vista da pista · dois pontos fixos no tablado')+
      '<div class="emitter-row fog-machines">'+tiles+'</div>'+row('Carga do par',N.investments.fogMachine.watts+' W'),'emitter-grid')+
      section(head(scope==='fog-l'?'Máquina esquerda':'Máquina direita')+
        select('Modo','mode',F.modes)+slide('amount','Intensidade',headChoice.amount,'Fumaça')+
        (headChoice.mode==='clock'?select('Intervalo','rate',{'0.5':'2 batidas','1':'1 batida','2':'½ batida','4':'¼ batida'}):'')+
        (headChoice.mode==='manual'?main('fog-fire','Disparar',ready&&v.fogStatus?.active&&headChoice.amount>0,scope):'')+
        (v.fogStatus?.isolated?sub('Circuito isolado no gerador.'):
          !v.fogStatus?.active?sub('A fumaça fica em espera até a música tocar com energia.'):
          headChoice.mode==='clock'&&!v.fogStatus?.beat?sub('Aguardando relógio de batida da faixa.'):''),
        'vj-bank')+
      section(head('Jato dos dois emissores')+slide('spread','Dispersão',choice.spread,'Fumaça')+
        slide('speed','Velocidade',choice.speed,'Fumaça'),'vj-bank'),
      footer:JSON.stringify(choice)!==d.initial?buttons(main('fog-apply','Salvar ajustes',ready)+button('fog-cancel','Cancelar')):''};
  }

  function emitterGrid(v,points){
    const choices=new Map(points.map(p=>[p.id,p]));
    const canEdit=v.writable&&!v.busy;
    const cell=(id,label)=>{
      if(!id)return '<span aria-hidden="true"></span>';
      const p=choices.get(id),mounted=!p||p.installed;
      const detail=mounted?'Montado':p.stored?'No acervo':p.compatible?'Ponto livre':p.model+' ou maior';
      const cls='action emitter-cell'+(mounted?' emitter-mounted':p.compatible&&!p.stored?' emitter-free':' emitter-locked');
      const action=mounted?'laser-select':'laser-point-select';
      const icon=mounted?I('check',12):p.stored||!p.compatible?I('lock',12):I('plus',12);
      return button(action,'<span class="emitter-label">'+E(label)+'</span><span class="emitter-state">'+icon+E(detail)+'</span>',
        cls,canEdit&&(mounted||p.compatible&&!p.stored),id,(p?.label||'Laser '+label.toLowerCase())+' · '+detail);
    };
    const group=(label,slots)=>'<div class="emitter-group" role="group" aria-label="'+label+'">'+
      '<span class="emitter-row-title">'+label+'</span><div class="emitter-row">'+slots.map(([id,name])=>cell(id,name)).join('')+'</div></div>';
    return section(head(laserGlyph+' Emissores de laser')+
      sub('Vista da pista, de frente para o palco.')+
      group('Par principal e travessa',[['l','Esquerdo'],['bridge','Travessa central'],['r','Direito']])+
      group('Pórticos',[['wing-l','Esquerdo'],[],['wing-r','Direito']])+
      group('Borda do palco',[['lip-l','Esquerda'],[],['lip-r','Direita']])+
      group('Coroa',[['crown-l','Esquerda'],[],['crown-r','Direita']]),'emitter-grid');
  }

  function laserControls(v,nav){
    const L=root.PVT_RAVE_LIGHT_CUE.laser,e=nav.laser,points=v.laserPoints||[];
    if(!e)return emitterGrid(v,points);
    const f=e.draft[e.id],k=L.side(e.id),[raw,pitch]=L.angles(f,k,e.id),yaw=raw>180?raw-360:raw;
    const peer=L.peer(e.id),canMirror=peer&&(L.isBase(peer)||points.some(p=>p.id===peer&&p.installed));
    const point=points.find(p=>p.id===e.id);
    return section(head('Mira')+fineSlider('yaw','Horizontal',yaw,'Mira',-180,180)+fineSlider('pitch','Inclinação',pitch,'Mira',-45,85)+
      sub('A linha indica a mira. Com a música tocando, confira o feixe antes de aplicar.')+
      buttons(button('laser-mode','Automático','action',f.preset!=='auto','auto')+
        button('laser-mode','Pista','action',f.preset!=='floor','floor')),'vj-bank')+
      section(head('Montagem')+row('Encaixe',point?E(point.label):L.mountNames[f.mount])+
        sub(point?'Posição fixa deste ponto. A mira é ajustável no palco.':'Para mover o emissor, selecione um encaixe no palco.')+
        (canMirror?button('laser-mirror','Espelhar no outro lado','action',true):''));
  }
  function canopies(v,nav){
    const {cards,current}=v.canopies,chosen=cards.find(x=>x.id===nav.canopyModel)||cards.find(x=>x.id===current)||cards[0];
    const entries=cards.map(item=>{
      const active=item.id===current,selected=item.id===chosen.id;
      const subtitle=item.open?item.owned?(active?dec(item.dimensions[0],1)+' × '+dec(item.dimensions[1],1)+' m':'No acervo'):v.construction?item.dimensions.slice(0,2).map(n=>dec(n,1)).join(' × ')+' m':item.shade+'% dos pontos da pista sob a cobertura':
        'A partir de '+W.plots[item.tier].name;
      return button('canopy-model',photo(item.key,'canopy')+'<span class="stack"><span class="split"><span>'+E(item.label)+'</span>'+
        '<span class="price">'+(item.owned?active?'Montada':'Sua':R(item.price))+'</span></span>'+
        '<span class="sub">'+(!item.open?I('lock',12)+' ':'')+E(subtitle)+'</span></span>',
        'catalog-item'+(selected?' selected':'')+(!item.open?' locked':''),true,item.id);
    }).join('');
    const active=chosen.id===current,why=!chosen.open?'Requer terreno '+W.plots[chosen.tier].name:
      !chosen.geometry?'A cobertura não cabe na montagem atual do palco.':chosen.owned?'':needs(v,chosen);
    const dims=chosen.dimensions.map(m=>dec(m,1)+' m');
    const title=active?'Cobertura montada':chosen.owned?'Disponível no acervo':'Cobertura de pista';
    return {title:'Tendas',body:section('<div class="hero">'+photo(chosen.key,'canopy')+
      '<div class="stack"><h3>'+E(chosen.label)+'</h3>'+sub(title)+meta(v,chosen,chosen.owned)+'</div></div>'+
      sub(E(chosen.description))+row('Largura × profundidade',dims[0]+' × '+dims[1])+row('Altura',dims[2])+
      row('Sombra na pista',v.construction&&!active?'Depende da posição':chosen.shade+'%')+sub('A sombra alivia o calor de quem dança sob a tenda. Não usa o gerador.'))+
      section(head('Modelos disponíveis')+bank(entries))+
      section(sub('A tenda substitui os postes e o cordão de luz da pista. Ao guardá-la, a estrutura de madeira volta.'))+
      (why?section(note(E(why))):''),
      footer:active?buttons((v.construction?main('canopy-install','Mover ou girar',v.writable&&!v.busy,chosen.id):'')+
        button('canopy-install','Guardar cobertura','action',v.writable&&!v.busy,'none')):
      main('canopy-install',v.construction?(chosen.owned?'Posicionar':'Posicionar · '+R(chosen.price)):chosen.owned?'Montar do acervo':'Comprar e montar · '+R(chosen.price),v.writable&&!v.busy&&!why,chosen.id)};
  }
  // O rascunho só entra na partida ao aplicar. O rig conserva os valores originais.
  function fineSlider(key,title,n,group,min=0,max=100){
    const aim=group==='Mira';
    return '<label class="vj-line"><span>'+title+'</span><input type="range" data-'+(aim?'aim':'vj')+'="'+key+'" min="'+min+'" max="'+max+'" step="1" value="'+n+'" style="--fill:'+((n-min)*100/(max-min)).toFixed(2)+'%" aria-label="'+title+' · '+group+'"><output>'+n+(aim?'°':'%')+'</output></label>';
  }
  const vj=(()=>{
    const modes={wave:'Onda',pulse:'Batida',chase:'Sequência',alternate:'Alternada',steady:'Contínua',strobe:'Strobo'};
    // The stored unit is cycles per beat; the UI shows the interval in beats.
    const clockRates=Object.freeze({'0.5':'A cada 2 batidas','1':'A cada batida','2':'A cada ½ batida','4':'A cada ¼ batida'});
    const rates={...clockRates,'0.25':'A cada 4 batidas'};
    const syncModes={clock:'Clock da música',free:'Ritmo livre'};
    const laserModes={steady:'Contínuo',blink:'Piscar'};
    const patterns={fan:'Leque',circle:'Círculo',sheet:'Cortina',spiral:'Espiral',star:'Estrela',mandala:'Mandala'};
    const fogDefaults=Object.freeze({fogMode:'off',fogAmount:55,fogSpread:48,fogSpeed:42});
    const fogInstalled=kit=>root.PVT_RAVE_FOG_MACHINE?.installed(kit)===true;
    const fields={fogMode:{off:'Desligada',on:'Ligada'},mode:modes,rate:rates,lightSync:syncModes,lightRate:clockRates,pattern:patterns,laserMode:laserModes,laserSync:syncModes,laserRate:clockRates};
    // Defaults also decode old v1 saves: their old Strobo ran free at 1 Hz / 45%.
    const initial=Object.freeze({mode:'wave',rate:.5,lightAmount:61,lightColor:'auto',lightSync:'free',lightRate:1,lightHz:1,lightDuty:45,
      color:'auto',pattern:'fan',laserAmount:57,spread:null,speed:35,laserMode:'steady',laserSync:'clock',laserRate:1,laserHz:1});
    const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const calm=()=>reduced?.matches||root.PVT_RAVE_GRAPHICS?.settings?.()?.motion==='still';
    const mapId=()=>root.PVT_RAVE_STANDARD_WORLDS?.active?.mapId??'map-rave-primeira-noite';
    const eligible=k=>!!(k?.vj&&k.screen&&k.lights&&k.rig?.stage);
    const available=v=>!!(v?.started&&v.managing&&eligible(v.kit)&&!v.op.outcome);
    const controls=['color','pattern','laserAmount','spread','speed','laserMode','laserSync','laserRate','laserHz'];
    const isRate=key=>key==='rate'||key==='lightRate'||key==='laserRate';
    const quietLooks=new WeakMap();
    const emitters=[{id:'l',label:'Esquerdo',rigId:'rig-9104'},{id:'r',label:'Direito',rigId:'rig-9105'},...W.laserPoints];
    const byRig=new Map(emitters.map(p=>[p.rigId,p.id]));
    const pairs=[['main','Par principal',['l','r']],['wing','Pórticos',['wing-l','wing-r']],
      ['lip','Bordas',['lip-l','lip-r']],['crown','Coroa',['crown-l','crown-r']]];
    const empty=()=>({v:1,...initial,heads:{}});
    const editable={...initial,...fogDefaults};
    const draft=look=>({...fogDefaults,...(restore(look)||empty())});
    const prop=(key,value)=>{
      if(Object.hasOwn(fields,key)){
        if(!['string','number'].includes(typeof value)||!Object.hasOwn(fields[key],value))return;
        return isRate(key)?Number(value):value;
      }
      if(key==='lightHz'||key==='laserHz')return Number.isFinite(value)&&value>=.5&&value<=12&&Number.isInteger(value*2)?value:undefined;
      if(key==='lightDuty')return Number.isInteger(value)&&value>=5&&value<=90?value:undefined;
      if(key==='color'||key==='lightColor'){
        if(value==='auto')return value;
        if(typeof value==='string'&&/^#?[a-f0-9]{6}$/i.test(value))return '#'+value.slice(-6).toLowerCase();
      }else if(Number.isInteger(value)&&value>=0&&value<=100)return value;
    };
    // Only known fixture IDs and finite presentation values enter a save.
    function restore(raw){
      if(raw?.v!==1)return;
      const t=empty();
      for(const key of Object.keys(initial))t[key]=prop(key,raw[key])??initial[key];
      for(const {id} of emitters){
        const source=raw.heads?.[id];
        if(!source)continue;
        for(const key of controls){
          const value=prop(key,source[key]);
          if(value!==undefined&&value!==t[key])(t.heads[id]??={})[key]=value;
        }
      }
      for(const key of Object.keys(fogDefaults)){
        const value=prop(key,raw[key]);
        if(value!==undefined&&value!==fogDefaults[key])t[key]=value;
      }
      if(Object.keys(t.heads).length||Object.keys(initial).some(key=>t[key]!==initial[key])||
         Object.keys(fogDefaults).some(key=>Object.hasOwn(t,key)))return t;
    }
    function scopes(v){
      const live=emitters.filter(p=>p.id==='l'||p.id==='r'||v.laserPoints?.some(k=>k.installed&&k.id===p.id));
      const ids=live.map(p=>p.id);
      return [['all','Todos',ids],...pairs.filter(q=>q[2].every(id=>ids.includes(id))),
        ...live.map(p=>[p.id,p.label,[p.id]])];
    }
    function begin(v){
      if(!available(v))return null;
      return {slot:v.saveId,map:mapId(),stage:v.kit.rig.stage,scope:'all',invalid:{},
        before:JSON.stringify(v.vjLook),choice:draft(v.vjLook)};
    }
    const valid=(v,d)=>!!d&&available(v)&&d.slot===v.saveId&&d.map===mapId()&&d.stage===v.kit.rig.stage;
    function choose(v,d,field,value){
      if(!valid(v,d))return false;
      const options=scopes(v),[name,,ids]=options.find(q=>q[0]===d.scope)||options[0];
      if(field==='scope'){
        if(d.invalid.color!=null||!v.kit.laser||!options.some(q=>q[0]===value))return false;
        d.scope=value;return true;
      }
      const all=name==='all',laser=controls.includes(field);
      if(field==='reset'){
        delete d.invalid.color;
        if(all){d.invalid={};d.choice=draft();}
        else{const heads={...d.choice.heads};for(const id of ids)delete heads[id];d.choice={...d.choice,heads};}
        return true;
      }
      if(!Object.hasOwn(editable,field)||laser&&!v.kit.laser||
         Object.hasOwn(fogDefaults,field)&&!fogInstalled(v.kit)||typeof value!=='string')return false;
      if((field==='mode'&&value==='strobe'||field==='laserMode'&&value==='blink')&&calm())return false;
      if(/^\d{1,3}(?:\.[05])?$/.test(value)&&typeof editable[field]!=='string')value=Number(value);
      if(field==='color'||field==='lightColor'){
        if(prop(field,value)===undefined){d.invalid[field]=value.slice(0,7);return true;}
        delete d.invalid[field];
      }
      value=prop(field,value);if(value===undefined)return false;
      const next={...d.choice,heads:{...d.choice.heads}};
      if(!laser||all)next[field]=value;
      if(field==='mode'&&value!=='strobe'&&d.choice.mode!=='strobe')next.rate=value==='wave'?.5:1;
      // Editing a bank changes one parameter only. The other choices stay independent.
      if(laser)for(const id of all?Object.keys(next.heads):ids){
        const patch={...next.heads[id]};
        if(all||next[field]===value)delete patch[field];else patch[field]=value;
        if(Object.keys(patch).length)next.heads[id]=patch;else delete next.heads[id];
      }
      d.choice=next;return true;
    }
    function read(map,stage,owned,look){
      if(!look||stage!=='stage1'||map!==mapId()||!eligible(owned))return null;
      if(!calm())return look;
      const blink=look.laserMode==='blink'||Object.values(look.heads).some(head=>head.laserMode==='blink');
      if(!blink&&look.mode!=='strobe')return look;
      let safe=quietLooks.get(look);
      if(!safe){
        const heads=blink?Object.fromEntries(Object.entries(look.heads).map(([id,h])=>{
          const {laserMode:ignored,...rest}=h;return [id,rest];
        })):look.heads;
        safe={...look,mode:look.mode==='strobe'?'steady':look.mode,laserMode:'steady',heads};
        quietLooks.set(look,safe);
      }
      return safe;
    }
    const cues=new WeakMap(), darkCue={lighting:null,signature:'',fog:{amount:0,spread:.48,speed:.42}};
    function cue(look){
      if(!look)return darkCue;
      if(cues.has(look))return cues.get(look);
      const {fogMode,fogAmount,fogSpread,fogSpeed,...lights}=look;
      const changed=Object.keys(lights.heads).length||Object.keys(initial).some(key=>lights[key]!==initial[key]);
      const out={lighting:changed?lights:null,signature:changed?JSON.stringify(lights):'',fog:{
        amount:fogMode==='on'?(fogAmount??fogDefaults.fogAmount)/100:0,
        spread:(fogSpread??fogDefaults.fogSpread)/100,speed:(fogSpeed??fogDefaults.fogSpeed)/100}};
      cues.set(look,out);
      return out;
    }
    function render(v,d){
      const banks=scopes(v),[name,label,ids]=banks.find(q=>q[0]===d.scope)||banks[0],all=name==='all',state=d.choice;
      const selected=ids.map(id=>({...state,...state.heads[id]}));
      const c=all?{...state}:{...selected[0]},quiet=calm();
      if(quiet){if(c.mode==='strobe')c.mode='steady';if(c.laserMode==='blink')c.laserMode='steady';}
      c.spread??=all||ids[0]==='l'||ids[0]==='r'||ids[0]==='bridge'?12:9;
      const flash=c.mode==='strobe',fixed=flash||c.mode==='steady';
      const mixed=key=>!all&&selected.some(p=>p[key]!==selected[0][key]);
      const customized=ids.filter(id=>state.heads[id]).length;
      const select=(key,title)=>'<select data-vj="'+key+'" aria-label="'+title+'">'+
        (mixed(key)?'<option value="" disabled selected>Vários</option>':'')+Object.entries(fields[key]).sort(isRate(key)?(a,b)=>Number(a[0])-Number(b[0]):()=>0).map(([val,name])=>
        '<option value="'+val+'"'+(!mixed(key)&&String(c[key])===val?' selected':'')+(quiet&&(val==='strobe'||val==='blink')?' disabled':'')+'>'+name+'</option>').join('')+'</select>';
      function tint(key,title){
        const bad=d.invalid[key]!=null,varied=mixed(key),auto=c[key]==='auto'||varied,hex=auto?'#55d4c8':c[key];
        return '<div class="vj-line vj-tint"><span>Cor</span><input data-vj="'+key+'" type="color" aria-label="Cor · '+title+'" value="'+hex+'"'+(auto?' class="vj-multi"':'')+'>'+
          '<input type="text" spellcheck="false" autocomplete="off" maxlength="7" data-vj="'+key+'" aria-label="HEX · '+title+'" placeholder="'+(varied?'Várias':'Original')+'" aria-invalid="'+bad+'" value="'+(bad?E(d.invalid[key]):auto?'':hex)+'">'+
          button('vj-'+key,'Auto','action',bad||!auto||varied||all&&key==='color'&&!!customized,'auto','Cor original · '+title)+'</div>'+
          '<p class="vj-error" role="status"'+(bad?'':' hidden')+'>Use seis dígitos, como #55D4C8, ou escolha Auto.</p>';
      }
      const wash='Luz cênica',laser='Laser',slide=(key,name,group=label)=>{
        const html=fineSlider(key,name,c[key],group);
        return mixed(key)?html.replace('<output>'+c[key]+'%</output>','<output>—</output>'):html;
      };
      const field=(key,title,aria=title)=>'<label class="vj-line"><span>'+title+'</span>'+select(key,aria)+'</label>';
      const rhythmSlider=(key,title,min,max,step,unit,group)=>{
        const n=c[key],display=mixed(key)?'–':String(n).replace('.',',')+unit;
        return '<label class="vj-line"><span>'+title+'</span><input type="range" data-vj="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+n+'" style="--fill:'+((n-min)*100/(max-min)).toFixed(2)+'%" aria-label="'+title+' · '+group+'"><output>'+display+'</output></label>';
      };
      const washRhythm=flash?field('lightSync','Sincronia','Fonte do clock do strobo')+
        (c.lightSync==='clock'?field('lightRate','Intervalo','Intervalo do strobo'):rhythmSlider('lightHz','Frequência',.5,12,.5,' Hz',wash))+
        rhythmSlider('lightDuty','Duração',5,90,1,'%',wash):'';
      const laserRhythm=!quiet&&!mixed('laserMode')&&c.laserMode==='blink'?
        field('laserSync','Sincronia','Fonte do clock do laser')+(mixed('laserSync')?'':c.laserSync==='clock'?
          field('laserRate','Intervalo','Intervalo do pisca do laser'):rhythmSlider('laserHz','Frequência',.5,12,.5,' Hz',laser)):'';
      const list='<div class="vj-line"><span>Editar</span><select data-vj="scope" aria-label="Emissores de laser"'+(d.invalid.color!=null?' disabled':'')+'>'+
        banks.map(([id,text])=>'<option value="'+id+'"'+(name===id?' selected':'')+'>'+E(text)+'</option>').join('')+'</select></div>';
      const help=all&&customized?'Há ajustes individuais. Uma mudança em Todos unifica só esse parâmetro.':
        !all&&controls.some(mixed)?'Valores diferentes no par. Mude só o que quiser igualar.':'';
      return {title:'Controle de VJ',eyebrow:'Palco principal · '+E(W.parts[v.kit.rig.stage]?.name||'Luz e arte'),
        body:section(head(wash)+'<div class="vj-pair">'+select('mode','Ritmo da luz')+(fixed?'':select('rate','Intervalo musical'))+'</div>'+
          washRhythm+tint('lightColor',wash)+slide('lightAmount','Potência',wash)+
          (flash?sub('Flashes rápidos. O LED e o desenho do laser ficam fixos; a emissão do laser é independente.'):
            quiet?sub('Strobo e pisca bloqueados pelo movimento reduzido.'):'') ,'vj-bank')+
          (v.kit.laser?section(head(laser)+list+'<div class="vj-line"><span>Desenho</span>'+select('pattern','Desenho do laser')+'</div>'+
            field('laserMode','Emissão','Emissão do laser')+laserRhythm+tint('color',label)+slide('laserAmount','Potência')+slide('spread','Dispersão')+(flash?'':slide('speed','Velocidade'))+
            (help?sub(help):''),'vj-bank'):section(head(laser)+sub('Instale o par de lasers para editar os feixes.')))+
          section(sub(v.playing?'Prévia ao vivo. Aplique para salvar na partida.':'Música parada. Aplique para guardar os ajustes até a próxima faixa.')+
            button('vj-reset',all?'Restaurar tudo':'Usar os ajustes gerais','action',all||!!customized),'vj-note'),
        footer:'<div class="vj-pair">'+button('vj-cancel','Cancelar')+main('vj-done','Aplicar e salvar',v.writable&&!v.busy&&!Object.keys(d.invalid).length)+'</div>'};
    }
    function mix(delta,rows,config){
      if(!delta)return {rows,config};
      const next={...config},lights=config.extras.lights&&config.lightAmount>0,lasers=config.extras.lasers&&config.laserAmount>0;
      if(lights){
        next.lightProgram={...config.lightProgram,mode:delta.mode,rate:delta.rate};
        next.lightAmount=delta.lightAmount;
        if(delta.mode==='strobe')Object.assign(next.lightProgram,{sync:delta.lightSync,rate:delta.lightRate,hz:delta.lightHz,duty:delta.lightDuty});
      }
      const flash=next.lightProgram?.mode==='strobe';
      const head=f=>delta.heads[byRig.get(f.id)];
      // The native mixer multiplies the shared fader by each fixture amount.
      // Factor the strongest requested level out once, including a true per-head zero.
      let master=0,laserPrograms=null;
      if(lasers){
        for(const f of rows)if(f.enabled&&f.kind==='laser')master=Math.max(master,head(f)?.laserAmount??delta.laserAmount);
        next.laserAmount=master;
      }
      rows=rows.map(f=>{
        if(!f.enabled||f.amount<=0)return f;
        if(f.kind==='light'&&lights&&delta.lightColor!=='auto')return {...f,color:delta.lightColor};
        if(f.kind!=='laser'||!lasers)return f;
        const q=head(f),tint=q?.color??delta.color,gain=q?.laserAmount??delta.laserAmount;
        const blink=gain>0&&(q?.laserMode??delta.laserMode)==='blink';
        if(blink)(laserPrograms??=Object.create(null))[f.id]={mode:'strobe',sync:q?.laserSync??delta.laserSync,
          rate:q?.laserRate??delta.laserRate,hz:q?.laserHz??delta.laserHz,duty:45,peak:master/50};
        return {...f,color:tint==='auto'?f.color:tint,pattern:q?.pattern??delta.pattern,spread:q?.spread??delta.spread??f.spread,
          amount:master>0?f.amount*(gain/master):0,enabled:gain>0,speed:flash?0:q?.speed??delta.speed,
          lightMode:blink?'strobe':f.lightMode};
      });
      return {rows,config:next,laserPrograms};
    }
    return Object.freeze({available,valid,begin,choose,read,restore,cue,mix,render});

  })();
  function show(v,nav){
    if(nav.tab==='show'&&nav.vj&&vj.available(v))return vj.render(v,nav.vj);
    const canopy=nav.tab==='canopy',group=canopy?['canopy']:['lights','laser','screen','vj','fogMachine'];
    const selected=v.laserPoints?.find(p=>p.id===nav.laserPoint&&p.compatible&&!p.installed&&!p.stored);
    if(!canopy&&selected&&v.kit.laser)return {title:selected.label,
      body:section(head('Ponto do palco')+sub(E(selected.detail))+row('Emissor',selected.watts+' W')+
        row('Investimento',R(selected.price))+sub('Libera no '+E(selected.model)+' · '+(v.festival?'Dia ':'Noite ')+selected.night+' · '+Rep.title(selected.rep))+
        wattsAfter(v,selected.after)+
        (selected.isolated?sub('Circuito de lasers isolado. O emissor não acende até religar no gerador.'):'')+
        (selected.reason?note(E(selected.reason)):'')),
      footer:buttons(main('laser-buy-point','Instalar · '+R(selected.price),!selected.reason&&v.writable&&!v.busy,selected.id)+
        button('laser-point-cancel','Voltar','action',true))};
    if(!canopy&&nav.laser&&v.kit.laser)return {title:W.laserPoint(nav.laser.id)?.label||(nav.laser.id==='l'?'Laser esquerdo':'Laser direito'),
      glyph:'show',body:laserControls(v,nav),footer:buttons(main('laser-apply','Salvar mira',v.writable&&!v.busy)+
        button('laser-cancel','Cancelar','action',true))};
    const list=group.map(id=>{
      if(id==='screen'){
        const item=N.investments.screen,have=v.kit.screen;
        return section('<div class="hero">'+photo(item.key,'office')+
          '<div class="stack"><h3>Painel de LED</h3>'+meta(v,item,have)+
          (have?badge(I('check',14)+' Instalado','ok'):'')+'</div></div>'+
          sub('Tela da cabine e duas laterais com o mesmo sinal.')+
          button('tab',have?'Configurar painéis':'Ver painel de LED','action',!v.busy,'screen'));
      }
      const item=N.investments[id],have=v.kit[id],why=needs(v,item),cost=item.watts||0;
      const over=!have&&!v.auxiliaryOff&&v.op.demandWatts+cost>v.op.generatorWatts;
      const label=id==='vj'?(have?'VJ residente':'VJ'):item.label;
      return section('<div class="hero">'+photo(item.key,id==='laser'?'wave':canopy?'canopy':id==='vj'?'music':'show')+
        '<div class="stack"><h3>'+label+'</h3>'+meta(v,item,have)+(have?badge(I('check',14)+(id==='vj'?'Contratado':'Instalado'),'ok'):'')+
        (id==='vj'&&vj.available(v)?button('vj-open','Controle de VJ','action primary'):'')+
        '</div></div>'+sub(item.effect)+
        (id==='fogMachine'&&have?button('tab','Configurar emissores','action',!v.busy,'fog'):'')+(!have?(
        (why?sub(I('lock',13)+' '+why):over?note('Esta compra vai desarmar o quadro.'):'')+
        button('upgrade',(id==='vj'?'Contratar':'Instalar')+' · '+R(item.price),'action'+(over?' warn':''),!why&&!v.busy,id)):''));
    }).join('');
    const scenery=canopy?'':section('<div class="hero">'+photo(W.finish(v.kit.rig).key,'art')+
      '<div class="stack"><h3>Cenografia</h3>'+sub(E(W.finish(v.kit.rig).name))+'</div></div>'+
      button('tab','Ver cenografia','action',!v.busy,'art'));
    return {body:list+scenery+(!canopy&&v.kit.laser?laserControls(v,nav):'')+(canopy&&v.kit.canopy?section(sub('A cobertura fica oculta durante a montagem para você enxergar a pista.')):'')};
  }
  function land(v){
    const lot=v.kit.lot,next=(v.construction?root.PVT_RAVE_BUILD.lots:W.plots)[lot.tier+1];
    const rows=W.plots.map(plot=>{
      const p=v.construction?root.PVT_RAVE_BUILD.lotFor(plot):plot;
      const s=Object.keys(W.stages).find(k=>W.stages[k].tier===p.tier);
      return '<div class="split"><div class="stack"><strong>'+p.name+'</strong>'+
        '<span class="sub">'+p.area.toLocaleString('pt-BR')+' m² · '+W.parts[s].name+'</span>'+
        (p.tier>lot.tier?'<span class="sub">'+Rep.title(p.rep)+' · '+(v.festival?'Dia ':'Noite ')+p.night+
          (v.permit&&!v.permit.own&&p.tier>=v.permit.block?' · Alvará de Festival':'')+'</span>':'')+'</div>'+
        (p.tier<=lot.tier?badge(I('check',16)+(p.tier===lot.tier?' Atual':''),'ok'):'<span class="num">'+R(p.price)+'</span>')+'</div>';
    }).join('');
    const body=section(head('Terreno atual')+stats(lot.name,lot.area.toLocaleString('pt-BR')+' m²','Lotação atual',v.n.capacity)+
      sub(dec(lot.width)+' × '+dec(lot.depth)+' m · '+W.parts[v.kit.rig.stage].name))+
      section(head('Expansões do recinto')+rows);
    if(!next)return {body,footer:sub('Você já ocupa o Vale inteiro.','ok')};
    const lock=v.permit&&!v.permit.own&&next.tier>=v.permit.block;
    const need=needs(v,next);
    const desk=!!v.construction?.pads.office;
    if(lock)return {body,footer:row('<strong>'+next.name+'</strong>','+'+(next.area-lot.area).toLocaleString('pt-BR')+' m²')+
      row('Alvará de Festival',R(v.permit.price),'hot')+
      sub(desk?'Compre o Alvará na Central para liberar as expansões a partir do Bosque.':
        'Instale a Central de comando e compre o Alvará para avançar além do Terraço.')+
      (need?sub(need,'sub'):'')+
      main('go-permit',desk?'Ver Alvará na Central':'Construir Central de comando',!v.busy)+
      main('expand','Ampliar · '+R(next.price),false,next.tier)};
    return {body,footer:row('<strong>'+next.name+'</strong>','+'+(next.area-lot.area).toLocaleString('pt-BR')+' m²')+
      meta(v,next)+sub(v.construction?['','Libera o segundo bar, mais banheiros e o Duplo Pórtico para 40 pessoas.',
        'Libera o Templo para 76 pessoas, o circo e a Central, onde você pode comprar o Alvará de Festival.',
        'Permite montar o Palco do Bosque, abrir mais balcões e chegar a 110 lugares com o Cicatriz.',
        'O Recife Lúmen recebe até 132 pessoas na pista.'][next.tier]:
        ['','O bar e os banheiros ganham espaço. Com o Duplo Pórtico cabem 40 pessoas.',
        'Abre a central de comando e a tenda do circo. O Templo recebe 76 pessoas.',
        'Abre o acampamento no alto da mata. O Cicatriz recebe 110 pessoas.',
        'Libera o jardim de arte e o Recife Lúmen para 132 pessoas.'][next.tier])+
      sub(v.construction?'A cerca recua. Suas estruturas ficam onde você as instalou.':'Os postos mudam de lugar. O palco continua montado.')+
      (need?sub(need,'hot'):'')+main('expand','Ampliar · '+R(next.price),!need&&!v.busy,next.tier)};
  }
  function project(v,nav){
    const plan=v.bench.plan;
    if(!plan)return {body:section(inventory(v)+sub('Escolha um conjunto para ver a montagem na pista. As caixas que você já tem entram no orçamento.'))+
      M.templates.map(t=>{
        const used=new Set();
        const items=t.parts.map(([sku,bay])=>{
          const u=v.model.own.find(u=>!used.has(u.id)&&u.sku===sku&&(!v.model.state.placed[u.id]||v.model.state.placed[u.id].bay===bay));
          if(u)used.add(u.id);
          return {...C.bySku.get(sku),have:!!u};
        });
        const bill=items.reduce((sum,p)=>sum+(p.have?0:p.price),0);
        const desc=[...new Set(items.map(i=>i.sku))].map(s=>items.filter(p=>p.sku===s).length+' × '+short(C.bySku.get(s))).join(' · ');
        return section(row('<strong>'+t.name+'</strong>',R(bill))+sub(desc)+
         button('recipe','Ver na pista '+I('arrow',15),'action',!v.busy,t.id));
      }).join('')};
    const sum=plan.parts.map(p=>row(C.bv.get(p.slotId).name,short(C.bySku.get(p.sku)),p.ownedId?'sub ok':'sub')).join('');
    const requirement=plan.buyPrice&&plan.offer?.requiredRep?row('Reputação para as peças restantes',E(Rep.title(plan.offer.requiredRep)),plan.offer.shortRep?'hot':'sub'):'';
    const reason=plan.issues[0]||(plan.offer&&!plan.offer.ok?'Falta '+Rep.missing(plan.offer,R)+'.':'');
    return {title:plan.name,body:section(head('Montagem sugerida')+sum+sub('Selecione uma peça na pista para editar suas coordenadas.')+
      poseEditor(v.bench.front.preview))+
      section(inventory(v)+row('Conjunto completo',R(plan.price))+row('Já no acervo','− '+R(plan.price-plan.buyPrice),'sub')+
      row('<b>Falta comprar</b>',R(plan.buyPrice))+requirement+wattsAfter(v,plan.mountedNow,'Carga após montar')+
      wattsAfter(v,plan.projectedNow,'Se ligar todas as peças')+sub('Montar não liga as novas peças.')+
      (reason?note(E(reason)):'')),footer:(plan.buyPrice?main('projectBuy','Comprar peças · '+R(plan.buyPrice),plan.canBuy&&!v.busy):
        main('projectInstall','Montar conjunto',plan.canInstall&&!v.busy))+
        button('cancel','Voltar às sugestões')};
  }
  const T=root.PVT_RAVE_TORRES,A=root.PVT_RAVE_ACUSTICA;
  const watts=n=>n>=1000?kw(n):n+' W';
  const pointName=id=>{
    const b=C.bv.get(C.rootOf(id)),side=b.k===-1?'esquerdo':'direito';
    return ({heavy:'Canto '+side,wing:'Reforço '+side,bass:'Centro '+side,infra:'Grave '+side,
      join:'PA unificado · '+side})[b.zone]||b.name;
  };
  const fullFloor=v=>A.pressure(v.kit.field,v.n.capacity);
  const bandGroup=u=>u.role==='sub'?'bass':u.role==='mid'?'mid':u.role==='high'?'high':'full';
  const groups={bass:'Grave',mid:'Médio',high:'Agudo',full:'PA'};
  const barBands=p=>'<div class="pa-bands">'+['bass','mid','high'].map(k=>
    '<div>'+row(groups[k],p[k]+'%','sub')+meter(p[k]/100,p[k]<35?'urgent':'')+'</div>').join('')+'</div>';
  const pressureText=(p,max)=>{
    if(p.mid===0)return 'Ligue uma caixa com médios para cobrir a pista.';
    if(p.index>=95)return 'Há pressão para '+max+' pessoas. Confira se o som chega ao fundo.';
    if(p.bass===0)return 'Falta grave. Comece com um sub de cada lado.';
    return 'Com a pista cheia, falta reforçar os '+p.weakest+'.';
  };
  const switcher=(id,choices,current)=>choices.length<2?'':'<div class="radio">'+choices.map(([key,name])=>
    button(id,name,key===current?'chosen':'',true,key)).join('')+'</div>';
  const pairButton=(available,paired,tower=false)=>available?switcher('qty',[['1',tower?'Uma torre':'Uma caixa'],['2','Par espelhado']],paired?'2':'1'):'';
  function towerControls(v,bay){
    if(v.preview||v.project)return '';
    const list=v.bench.towers.filter(t=>(t.available||t.merged)&&(!bay||t.related.includes(bay)));
    return list.length?section(bank(list.map(t=>{
      const suffix=t.side==='e'?'esquerdo':'direito';
      const label=t.merged?'Separar PA '+suffix:'Unir PA e reforço · '+suffix;
      return offer(t.merged?'tower-split':'tower-unite',label,I('arrow',15),t.available&&!v.busy,
        E(t.reason||[t.base,t.upper].filter(Boolean).join(' + ')),t.side);
    }).join(''))):'';
  }
  function audioOverview(v){
    const p=fullFloor(v),m=v.model,lim=C.stages[v.space.tier],now=v.n.pressure;
    const points=v.bench.front.slots.filter(s=>!s.parent&&C.above.has(s.id)),installed=points.filter(r=>r.occupantId);
    const n=installed.filter(s=>M.mounted(m,C.above.get(s.id).id)).length;
    return {body:section(stats('Pressão agora',now.index+'%','Com '+v.n.capacity+' pessoas',p.index+'%')+
        barBands(p)+sub(pressureText(p,v.n.capacity))+
        row('Cobertura',p.coverage+'%','sub')+row('Consumo do som',kw(C.power(m.own,m.state)),'sub')+
        button('check-sound',I('wave',18)+' Testar na pista'))+
      section(row('<h3>Torres</h3>',n+' / '+points.length)+
        sub('Escolha um ponto no mapa. Monte até '+lim.levels+' caixas por torre, com altura máxima de '+dec(lim.height,2)+' m.')+
        bank(installed.map(s=>{
          const boxes=T.member(m,s.id),on=boxes.filter(u=>m.state.placed[u.id].on&&!m.state.off[u.circuit]);
          return offer('bay',pointName(s.id),watts(on.reduce((n,u)=>n+u.watts,0)),!v.busy,
            E(boxes.map(short).join('  /  ')),s.id);
        }).join('')))+towerControls(v,null)+
      section(head('Conjuntos para a pista')+bank(M.templates.map(t=>offer('recipe',t.name,I('arrow',16),!v.busy,t.parts.length+' peças',t.id)).join('')))+
      section(inventory(v)+sub(storageText(m)))};
  }
  function soundCheck(v,nav){
    const zones=v.kit.field.zones,q=zones.find(z=>z.id===nav.zone)||zones[0],max=v.n.capacity;
    const p=A.pressure(q,max),today=A.operational(q,v.n.pressure.people,v.playing&&!v.op.tripped&&v.op.fuelMl>0&&!v.op.outcome).pressure;
    const playing=v.listenZone===q.id&&v.playing;
    return {title:'Passagem de som',body:section(row('<h3>'+E(q.label)+'</h3>',playing?badge(I('wave',16)+' Em escuta','ok'):badge('Previsão','accent'))+
      stats('Agora',today.index+'%','Pista cheia',p.index+'%')+barBands(p)+sub(pressureText(p,max))+
      row('Cobertura local',p.coverage+'%','sub'))+
      section(head('Pressão com a pista cheia')+bank(zones.map(z=>{
        const pr=A.pressure(z,max);
        return button('listen',stack(E(z.label),meter(pr.index/100))+'<span class="num">'+pr.index+'%</span>',
          'offer pa-zone'+(z.id===q.id?' selected':''),true,z.id);
      }).join(''))+sub(v.playing?'Selecione outro ponto para ouvir seu set de lá.':
        'Compare as posições no mapa. Para ouvir, escolha um MP3 ou WAV e aperte Play após a análise Full.'))+
      section(row('Consumo do evento',kw(v.op.demandWatts),'sub')+row('Reserva do gerador',kw(v.op.generatorWatts-v.op.demandWatts))),
      footer:button('back-check',I('back',16)+' Voltar ao PA')};
  }
  function stackList(v,info,bid,reorder=false){
    return '<div class="pa-tower">'+info.units.slice().reverse().map(u=>{
      const p=v.model.state.placed[u.id],pos=C.bv.get(p.bay),here=p.bay===bid;
      const live=p.on&&!v.model.state.off[u.circuit]&&!v.op.tripped&&v.op.fuelMl>0;
      return button('bay','<span class="pa-level">'+(pos.level||1)+'</span>'+photo(u.key,'audio')+
        stack(E(short(u)),role[u.role]+' · '+watts(u.watts))+
        '<i class="pa-led '+(live?'lit':'')+'" title="'+(live?'Ligada':'Sem sinal')+'"></i>',
        'offer pa-layer'+(here?' selected':''),!reorder&&!v.busy,p.bay);
    }).join('')+'</div>';
  }
  function groupControls(v,info,active){
    const m=v.model,state=m.state,together=T.opposed(m,info.root);
    function control(list,id,label){
      const need=list.filter(u=>!state.placed[u.id].on),on=!need.length;
      const isolated=need.some(u=>state.off[u.circuit]);
      const power=need.reduce((n,u)=>n+u.watts,0),gap=power+v.op.demandWatts-v.op.generatorWatts;
      const reason=isolated?'Circuito isolado':gap>0&&!on?'Faltam '+watts(gap):'';
      return offer('power-group',(on?'Desligar ':'Ligar ')+label,on?I('bolt',16):'+'+watts(power),!reason&&!v.busy,reason,id);
    }
    if(info.units.length>1)return bank(control(info.units,'tower','torre')+
      (together?control(together,'both','as duas torres'):''));
    if(!active.linkedId)return '';
    return bank(control([active,m.own.find(u=>active.linkedId===u.id)],'pair','o par'));
  }
  function gainSlider(active){
    const n=active.gain;
    return '<div class="pa-trim"><label for="pa-level">'+(active.linkedId?'Nível do par':'Nível')+'</label>'+
      '<input type="range" min="30" max="100" step="1" aria-label="Nível da caixa em porcentagem" id="pa-level" data-gain="'+E(active.id)+'" value="'+n+'">'+
      '<span class="num">'+n+'%</span></div>';
  }
  function auraSettings(v,nav,a,own,place){
    const state=a.paLook(own.id);
    if(!state.ok)return '';
    const d=nav.paDraft?.id===own.id?nav.paDraft:null;
    const ready=v.writable&&!v.busy;
    const match=x=>Object.entries(state.presets).find(([,p])=>Object.keys(p).every(k=>k==='title'||p[k]===x[k]));
    if(!d)return section(button('aura-open',stack('Aura da caixa',state.value?
      E(match(state.value)?.[1].title||'Personalizada')+' · '+state.value.intensity+'%':'Padrão do palco')+I('arrow',16),'offer',ready,own.id));
    const x=d.value,l=state.labels,current=match(x),to=a.paLook(own.id,d.scope);
    const n=to.ok?to.targets.length:0,ok=ready&&n>0;
    const scopes={unit:'Caixa',pair:'Par',tower:'Torre',band:'Faixa',stage:'Palco'};
    const select=(key,title,entries,value=x[key])=>'<label class="au-field">'+title+'<select data-aura="'+key+'"'+(ready?'':' disabled')+'>'+
      Object.entries(entries).map(([k,t])=>'<option value="'+E(k)+'"'+(k===value?' selected':'')+
        (key==='scope'&&!a.paLook(own.id,k).ok?' disabled':'')+'>'+E(t)+'</option>').join('')+'</select></label>';
    const range=(k,t)=>'<label class="pa-trim">'+t+'<input data-aura="'+k+'" type="range" min="0" max="100" step="1" value="'+x[k]+'"'+
      (ready?'':' disabled')+'><span class="num">'+x[k]+'%</span></label>';
    const colors={'#56d6ce':'Lago','#ff9962':'Brasa','#c6a4ff':'Lilás','#a6cad4':'Azul'};
    if(!Object.hasOwn(colors,x.color))colors[x.color]=x.color;
    const tone=x.colorMode==='fixed'?colors[x.color]:l.colorMode[x.colorMode];
    const presets=Object.entries(state.presets).map(([k,p])=>button('aura-preset',
      '<i aria-hidden="true" style="background:'+p.color+'"></i><b>'+E(p.title)+'</b><span>'+E(l.shape[p.shape])+'</span>',
      'au-style',ready,k,'',current?.[0]===k)).join('');
    const summary=E(l.shape[x.shape])+' · '+E(l.distortion[x.distortion])+(x.distortion==='none'?'':' '+x.amount+'%')+' · '+E(tone);
    const count=n+(n===1?' caixa':' caixas');
    return {aura:true,eyebrow:'Aura da caixa · '+place,title:short(own),
      body:section(select('scope','Aplicar em',scopes,d.scope)+
        row(head('Estilo'),E(current?.[1].title||'Personalizada'))+
        '<div class="au-list">'+presets+'</div>'+sub(summary)+range('intensity','Intensidade')+
        '<button type="button" class="au-more" data-do="aura-more" aria-expanded="'+!!d.more+'">Avançado '+(d.more?'−':'+')+'</button>'+
        (d.more?select('shape','Formato',l.shape)+select('distortion','Efeito',l.distortion)+range('amount','Distorção')+
          select('colorMode','Cor',l.colorMode)+(x.colorMode==='fixed'?select('color','Tom',colors):''):'')+
        button('aura-restore','Restaurar padrão do palco','au-reset',ok),'au-editor'),
      footer:'<div class="au-foot"><div role="status">'+(!to.ok?E(to.reason):!v.writable?'Somente leitura':v.busy?'Aguarde…':
        (d.restore?'Restaurar padrão':'Gravar aura')+' · '+scopes[d.scope]+' · '+count)+'</div>'+
        buttons(button(d.restore?'aura-keep':'aura-cancel',d.restore?'Voltar':'Cancelar')+
          main(d.restore?'aura-reset':'aura-apply',d.restore?'Confirmar':'Gravar',ok))+'</div>'};
  }
  function unitView(v,nav,a,b,info,active,own,canPair){
    const m=v.model,state=m.state,tower=C.above.has(info.root),top=info.units.at(-1).id===active.id,solo=info.units.length===1;
    const off=!!state.off[own.circuit],projected=v.op.demandWatts+(!active.commanded&&!off?own.watts:0);
    const risk=projected>v.op.generatorWatts&&!active.commanded;
    const riskLabel=nav.force?'Ligar e desarmar o quadro':'Ligar com sobrecarga';
    const power=!own.watts?'':off?sub('Circuito isolado no gerador.','hot'):
      risk?main('power',riskLabel,true,own.id,true):
      toggle('power',active.commanded,'Energia',active.energized?'Ligada':active.commanded?'Sem alimentação':'Desligada',own.id,!v.busy);
    const link=canPair&&v.bench.front.units.some(x=>x.sku===own.sku&&x.slotId===M.mirrors[b.id]);
    const shown=C.display(own,state),choices=C.forms[own.sku];
    const header='<div class="hero">'+photo(shown.key,choices?'show':'audio')+'<div class="stack"><h3>'+E(short(shown))+'</h3>'+
      sub(role[own.role]+(own.watts?' · '+watts(own.watts):''))+'</div></div>';
    const title=pointName(b.id);
    if(v.preview)return {title,body:section(header+poseEditor(v.bench.front.preview)+
      sub(b.zone==='booth'||b.zone==='decor'?'Até 5 cm por eixo a partir do centro. Altura fixa no palco.':b.parent?'O giro desta via acompanha a base.':'Arraste na pista ou use os campos. Salve na barra do mapa.'))};
    const aura=own.watts?auraSettings(v,nav,a,own,title+(info.units.length>1?' · Nível '+(b.level||1):'')):'';
    if(aura.aura)return aura;
    const shapes=choices?section(head('Formas de '+E(short(own)))+sub('Miniaturas para o palco. Incluídas na peça.')+buttons(choices.map(id=>{
      const key=C.lunarKey(id),on=key===shown.key;
      return button('sculptureForm',E(catalogName(key).split(' · ')[0])+(on?' ✓':''),'action',!on&&!v.busy&&v.writable,own.id+'|'+id);
    }).join(''))):'';
    const swap=info.slots.filter(p=>Math.abs((C.bv.get(p).level||1)-(b.level||1))===1&&M.mounted(m,p))
      .map(from=>({from,q:a.quote({bay:b.id,from})})).filter(r=>!r.q.reason&&M.mounted(m,r.from).sku!==own.sku);
    const height=dec(info.height,2)+' / '+dec(info.limit.height,2)+' m';
    const actions=tower?section(row(head('Torre · '+info.units.length+' de '+info.limit.levels),height)+
      (info.next?main('bay',I('plus',17)+' Adicionar acima',!v.busy,info.next):sub(info.units.length===info.limit.levels?'Limite de '+info.limit.levels+' caixas por torre.':'Esta caixa fecha o topo.'))+
      (!solo?stackList(v,info,b.id):'')+
      (swap.length?buttons(swap.map(r=>button('reorder',C.bv.get(r.from).parent===b.id?'Subir uma posição':'Descer uma posição','action',!v.busy,r.from)).join('')):'')+
      button('designs',solo?'Montar torre completa':'Outras combinações','action',!v.busy,info.root)):'';
    return {title,body:actions+(!solo?section(groupControls(v,info,active)):'')+section((solo?header:row('<h3>'+E(short(own))+'</h3>',watts(own.watts)))+
      (risk?note('A carga chegaria a '+kw(projected)+' num gerador de '+kw(v.op.generatorWatts)+'.'):'')+
      bank(power+(link?toggle('link',!!active.linkedId,'Espelhar par',choices?'Giro e posição juntos. Escolha a forma de cada lado.':'Giro, posição e nível em conjunto.',own.id,!v.busy):''))+
      (own.watts?gainSlider(active):'')+(solo&&own.watts&&(tower||active.linkedId)?groupControls(v,info,active):'')+
      buttons(button('edit-pose',b.parent?'Ajustar giro':'Editar posição','action',!v.busy,own.id)+(b.zone==='booth'?'':button('swap','Trocar modelo','action',!v.busy)))+
      buttons((top?button('withdraw',solo?'Guardar':'Guardar topo','action',!v.busy,own.id):'')+
        (!solo?button('store-tower','Guardar torre','action',!v.busy,info.root):'')))+
      shapes+(b.zone==='booth'?sub('Os pontos do proscênio também aceitam retornos.'):'')+aura+
      towerControls(v,b.id)+section(stockRoom(v,own,a)),
      footer:row('Folga no gerador',kw(v.op.generatorWatts-v.op.demandWatts),'sub')+
        buttons(button('tab',I('bolt',16)+' Gerador','action',true,'generator')+button('check-sound','Testar na pista'))};
  }
  function checkout(v,q,name,id,value){
    if(!q)return '';
    const returned=q.saved.length,used=q.list.length-q.need,over=q.projected>v.op.generatorWatts;
    const price=q.need?'Comprar e montar · '+R(q.cost):id==='transfer'?'Transferir caixa':id==='build-tower'?'Montar com o acervo':'Montar do depósito';
    const after=q.full?row('Pista cheia',fullFloor(v).index+'% → '+q.full.index+'%'):'';
    const risk=over?'Faltam '+watts(q.projected-v.op.generatorWatts)+' para ligar tudo.':
      q.peak>v.op.generatorWatts?'No pico, a carga chega a '+kw(q.peak)+'.':
      q.isolated?'Há um circuito isolado no gerador.':'';
    const lines=[q.need?(q.need+' '+(q.need===1?'nova':'novas')):'',used?(used+' do acervo'):'',returned?(returned+' para o depósito'):''].filter(Boolean);
    return '<h4>'+E(name)+'</h4>'+(q.error?'':after+
      (q.item.watts?wattsAfter(v,q.projected,'Com as caixas ligadas'):'')+
      (q.list.length>1||returned?sub(lines.join(' · ')):'')+
      (q.newMount&&q.item.watts?sub('As novas caixas chegam desligadas.'):'')+
      (risk?sub(risk,'hot'):''))+(q.reason?sub(E(q.reason),'hot'):'')+
      main(id,price,!q.reason&&!v.busy,value);
  }
  function designs(v,nav,a,info){
    const canPair=v.bench.front.slots.some(s=>s.id===M.mirrors[info.root]),pair=nav.pair&&canPair;
    const choices=T.designs.map(d=>{
      const req={bay:info.root,design:d.id,pair},plan=a.quote(req);
      const upper=d.parts.length>info.limit.levels;
      const units=d.parts.map(k=>C.bySku.get(k)),sum=units.reduce((n,u)=>n+u.watts,0)*(pair?2:1);
      const recipe=units.map(short).join(' / ');
      const next=Object.keys(W.stages).find(k=>C.stages[W.stages[k].tier].levels>=d.parts.length);
      const hint=upper?'A partir do '+W.parts[next].name:plan.error;
      const price=hint?I('lock',16):plan.cost?R(plan.cost):'Do acervo';
      const brief=hint||(pair?'2 × ':'')+d.parts.length+' caixas · '+watts(sum)+(plan.reason?' · '+plan.reason:'');
      return button('design',stack(d.name,E(recipe))+'<span class="pa-sum">'+price+'</span>'+
        '<span class="sub">'+E(brief)+'</span>','offer pa-design'+(nav.design===d.id?' selected':''),!v.busy&&!hint,d.id);
    });
    const choice=T.designs.find(d=>d.id===nav.design);
    const plan=choice?a.quote({bay:info.root,design:choice.id,pair},true):null;
    return {title:pointName(info.root),body:section(row(head('Combinações'),dec(info.limit.height,2)+' m')+
      pairButton(canPair,pair,true)+sub('Escolha para ver no palco. Primeiro usamos as peças desta torre e as do depósito.')+bank(choices.join(''))),
      footer:(plan?checkout(v,plan,choice.name+(plan.tower?' · '+dec(plan.tower.height,2)+' m':''),'build-tower',choice.id):'')+
        button('bay',I('back',16)+' Voltar ao ponto','action',!v.busy,info.root)};
  }
  function transferOptions(v,a,b){
    if(!b.k)return [];
    const m=v.model,base=C.rootOf(b.id);
    return m.own.filter(u=>{
      const bay=m.state.placed[u.id]?.bay,s=C.bv.get(bay);
      return s&&s.k===b.k&&C.rootOf(bay)!==base&&b.roles.includes(u.role)&&!M.mounted(m,C.above.get(bay)?.id);
    }).map(item=>{
      const bay=m.state.placed[item.id].bay;
      return {item,source:pointName(bay),order:a.quote({bay:b.id,id:item.id})};
    });
  }
  function selectUnit(v,nav,a,b,info,own,canPair){
    const canStack=C.above.has(info.root),base=!b.parent,title=pointName(b.id),pair=nav.pair&&canPair,qty=pair?2:1;
    const transfers=transferOptions(v,a,b);
    const heading=(b.parent?'Nível '+b.level+' · Sobre '+short(M.mounted(v.model,b.parent)):
      own?'Substituir '+short(C.display(own,v.model.state)):canStack?'Base da torre':b.zone==='decor'?'Escultura ou retorno':b.zone==='booth'?'Monitor de retorno':'Equipamento');
    const tabs=(base&&canStack&&!own?button('designs',I('audio',17)+' Montar torre completa','action',!v.busy,info.root):'')+
      (transfers.length?switcher('source',[['shop','Catálogo'],['stage','No palco · '+transfers.length]],nav.source):'');
    if(nav.source==='stage'&&transfers.length){
      const choice=transfers.find(u=>u.item.id===nav.transfer);
      const chosen=choice&&a.quote({bay:b.id,id:choice.item.id},true);
      const list=transfers.map(({item,source,order})=>button('inspect-transfer',photo(item.key,'audio')+
        stack(E(short(item)),E(source)+' · '+watts(item.watts)+(order.reason?' · '+E(order.reason):'')),
        'catalog-item'+(choice?.item===item?' selected':''),!v.busy,item.id)).join('');
      return {title,body:section(head(E(heading))+tabs+
        sub('A caixa sai da origem e mantém o nível e a alimentação. O vínculo com o outro lado será desfeito.')+bank(list)),
        footer:choice?checkout(v,chosen,short(choice.item),'transfer',choice.item.id):''};
    }
    const options=C.items.filter(u=>b.roles.includes(u.role)&&u.sku!==own?.sku&&
      C.canFit(u,M.base(b.id),root.PVT_SPEAKER_CATALOG)).map(u=>{
      const order=a.orderPlan(u.sku,b.id,pair),why=needs(v,u,order.need,!order.need);
      return {...u,order,why};
    }).sort((u,x)=>!!u.order.error-!!x.order.error||!!u.why-!!x.why||u.order.cost-x.order.cost);
    const fit=options.filter(u=>!u.order.error);
    const bands=Object.entries(groups).filter(([k])=>options.some(u=>bandGroup(u)===k));
    const group=nav.band||'all';
    const pool=options.filter(u=>group==='all'||bandGroup(u)===group);
    const chosen=pool.find(u=>u.sku===nav.item)||pool[0];
    const list=pool.map(u=>{
      const {cost,need,error}=u.order,why=error||u.why;
      const tag=error||(!need?'Do depósito':need<qty?'Usa uma do depósito':why||'');
      return button('inspect',photo(u.key,'audio')+'<span class="stack">'+
        '<span class="split"><span>'+E(short(u))+'</span><span class="price">'+(!need?I('box',15):label(v,cost,why,false))+'</span></span>'+
        '<span class="pa-meta"><span>'+role[u.role]+(C.forms[u.sku]?' · '+C.forms[u.sku].length+' formas':'')+'</span>'+meta(v,{...u,watts:u.watts*qty},!need)+'</span>'+
        (tag?'<span class="sub '+(!need&&!why?'ok':'')+'">'+E(tag)+'</span>':'')+'</span>',
        'catalog-item'+(chosen?.sku===u.sku?' selected':'')+(why?' locked':''),true,u.sku);
    }).join('');
    const order=chosen&&a.orderPlan(chosen.sku,b.id,pair,true);
    const top=b.parent?section(button('bay',I('back',16)+' '+E(heading),'pa-back',true,b.parent)+
      row('Altura restante',dec(Math.max(0,info.limit.height-info.height),2)+' m','sub')+tabs):
      section(head(E(heading))+tabs);
    const filters=bands.length>1?switcher('band',[['all','Tudo'],...bands],group):'';
    return {title,body:top+section(pairButton(canPair,pair)+filters+
      (!fit.length?sub('Não há encaixe livre para esta combinação. Confira a base ou escolha outro ponto.','hot'):'')+bank(list))+
      (chosen?section(inventory(v)+stockRoom(v,chosen,a)):''),
      footer:order?checkout(v,order,short(chosen)+(order.tower&&canStack?' · '+dec(order.tower.height,2)+' m':''),'installAt',chosen.sku):''};
  }
  function audio(v,nav,a){
    const f=v.bench?.front,b=f?.slots.some(s=>s.id===nav.bay)?C.bv.get(nav.bay):null;
    if(nav.tab==='projects'||v.bench?.plan)return project(v,nav);
    if(nav.soundCheck)return soundCheck(v,nav);
    if(!b)return audioOverview(v);
    const active=f.units.find(p=>p.slotId===b.id),own=active&&v.model.own.find(u=>u.id===active.id);
    const canPair=f.slots.some(s=>s.id===M.mirrors[b.id]),info=a.stackInfo(b.id);
    if(nav.build==='design')return designs(v,nav,a,info);
    if(own&&!nav.swap)return unitView(v,nav,a,b,info,active,own,canPair);
    return selectUnit(v,nav,a,b,info,own,canPair);
  }
  function storageText(m){
    const rows=m.own.filter(o=>!m.state.placed[o.id]);
    if(!rows.length)return 'Nenhuma peça guardada.';
    return [...new Set(rows.map(o=>o.sku))].map(k=>rows.filter(o=>o.sku===k).length+' × '+E(short(C.bySku.get(k)))).join(' · ');
  }
  function accounts(t,s,showSales,preparing=false){
    const value=n=>(n<0?'− ':n>0?'+ ':'')+R(Math.abs(n));
    const net=row('Variação do caixa',value(t.netR),t.netR<0?'hot':'ok');
    if(!s)return (showSales?row('Receita',R(t.incomeR)):'')+row('Despesas','− '+R(t.spentR))+net;
    if(preparing&&!s.expenses&&!s.investment&&!s.credit&&!t.netR)return sub('Nenhuma movimentação desde o fechamento.');
    return (showSales?row('Vendas',R(s.trading)):'')+
      row('Custos da operação',value(-s.expenses))+
      (preparing?'':row('Resultado operacional',value(s.operating),s.operating<0?'hot':'ok'))+
      (s.investment?row('Investimentos',value(s.investment)):'')+
      (s.credit?row('Crédito e pagamentos',value(s.credit)):'')+
      (preparing||s.investment||s.credit?net:'');
  }
  function closingReport(result){
    const t=result?.totals;
    if(!t||!Array.isArray(result.goals))return '';
    const change=result.reputation-result.base;
    return section(head('Fechamento · Noite '+E(result.number)+' · '+E(result.title))+
      '<div class="stats results">'+stat('Ingressos',t.tickets)+stat('No bar',t.barSales)+stat('Comida',t.foodSales)+'</div>'+
      accounts(t,result.statement,true)+
      row('Reputação',reputation(result.reputation)+(change?' ('+(change>0?'+':'−')+Math.abs(change)+' pts)':''))+
      (result.financeFee?sub('Juros sobre a dívida · '+R(result.financeFee)):'')+
      row('Metas cumpridas',result.met+' / '+result.count)+meter(result.met/result.count)+
      '<div class="previous-goals">'+objectives({objectives:result.goals})+'</div>');
  }
  function report(v){
    const t=v.totals,r=v.review,next=v.repRoad.find(s=>!s.done),kit=v.kit;
    const preparing=!!v.dayReport&&!v.op.started;
    return closingReport(v.dayReport??v.campaign?.lastReview)+(!preparing&&v.statement?root.PVT_RAVE_MENUS.accounts(v):'')+section(head((preparing?(v.festival?'Dia ':'Noite ')+v.n.night+' · ':'')+v.n.title)+sub(E(v.n.hint))+
      stats('Reputação',reputation(v.n.reputation,true),v.daytime?'Público saindo':'Público',v.daytime?v.flow.present:v.flow.admittedInside+' / '+v.n.capacity)+
      meter(v.n.points/100)+sub('Cada 100 pontos rendem uma estrela permanente. Comprar equipamentos não gasta reputação.')+
      row('Popularidade',v.fame+' / 100')+sub('A procura reage ao som, às filas e às quedas de energia.')+
      (v.event?note(E(v.event.text),'info'):'')+
      (next?sub('+'+next.pts+' de reputação com '+E(next.label.toLocaleLowerCase('pt-BR'))+' · '+next.value+'/'+next.target):''))+
      section(head(preparing?'Gastos da montagem':v.festival?'Caixa do Festival':'Caixa desta noite')+(preparing?'':row('Portaria',R(t.entryR))+row('Bar',R(t.barR))+
        (v.services?.food&&Number.isFinite(t.foodR)?row('Food Truck',R(t.foodR)):'')+
        (t.campSales?row('Camping',R(t.campR)):'')+
        (v.services?.food&&Number.isFinite(t.barCostR)&&Number.isFinite(t.foodCostR)?
          row('Margem de bar e comida',R(t.barR-t.barCostR+t.foodR-t.foodCostR),'sub'):''))+
        accounts(t,v.statement,false,preparing))+
      (v.festival?'':section(head(preparing?'Metas da noite '+v.n.night:'Objetivos')+objectives(r,preparing)))+
      section(head(v.festival?'Festival':'Campanha')+sub((v.festival?'Dia '+v.n.night:'Noite '+v.campaign.night)+' · '+E(kit.lot.name)+' · '+E(W.parts[kit.rig.stage].name))+
        stats('Ingressos',(v.campaign.history?.totals.tickets||0)+t.tickets,'Bebidas',(v.campaign.history?.totals.barSales||0)+t.barSales));
  }
  function objectives(review,upcoming=false){
    return review.objectives.map(([done,label])=>'<div class="row '+(done&&!upcoming?'ok':'dim')+'">'+I(done&&!upcoming?'check':'time',15)+
      '<span class="copy">'+E(label)+'</span></div>').join('');
  }
  function music(v){
    const track=v.track;
    const repeat=v.construction?section(head('Ao terminar a fila')+
      switcher('repeat-queue',[['once','Parar'],['repeat','Repetir fila']],v.repeatQueue?'repeat':'once')+
      sub(v.daytime?'Às 22h, dê Play para abrir a pista.':v.repeatQueue?
        (v.festival?'As faixas recomeçam até você pausar ou faltar energia.':'As faixas recomeçam até as 7h ou até você pausar.'):
        'A música e o tempo da festa param no fim da última faixa.')):'';
    return section(head('Arquivos locais')+sub('Escolha MP3 ou WAV. O Play fica disponível quando a análise Full terminar.')+
      main('load',I('plus',15)+' Adicionar faixas',!v.busy))+repeat+
      section(bank((track.queue||[]).map((r,i)=>{
        const current=i===track.currentIndex,ready=r.analysis==='ready';
        return button(current&&v.playing?'pause':'chosen',I(current&&v.playing?'pause':'play',15)+
          stack(E(r.name||'Faixa '+(i+1)),current?time(track.currentTime||0)+' / '+time(track.duration||0):ready?'Full pronto':r.analysis==='error'?'Falha ao ler':'Preparando Full'),
          'trackrow'+(current?' accent':''),ready&&!v.busy&&!v.daytime&&v.construction?.ready!==false,i);
      }).join('')));
  }
  function finances(v){
    const c=v.creditOffer, m=v.money, local=v.production.officeLocal, debt=m.debt||0;
    const enabled=v.writable&&!v.busy&&local&&!v.op.outcome;
    const token=c&&[c.kind,c.project?.id||"",c.amount].join(":");
    const period=v.festival?"por dia de Festival":"por noite";
    let detail="";
    if(!local)detail=sub("Use o computador da Produção para pedir ou quitar.");
    else if(c?.kind==="project"){
      const p=c.project;
      detail=row(E(p.label),R(p.price))+stats("Caixa próprio",R(m.cash),"Faltam para a compra",R(p.shortfall))+
        stats("Entra no caixa",R(c.amount),"Dívida imediata",R(c.principal))+
        sub("25% de taxa na largada e mais 8% "+period+". Próxima virada: +"+R(c.nextFee)+".")+
        sub("A compra é separada. Se fizer agora, sobram "+R(p.buffer)+" para operar.")+
        main("credit","Aceitar crédito · "+R(c.amount),enabled,token);
    }else if(c?.kind==="repay")detail=main("credit","Quitar dívida · "+R(c.amount),enabled,token);
    else if(c?.kind==="emergency")detail=sub("Sem diesel e sem caixa para repor: entra R$ 150, soma R$ 180 à dívida.")+
      main("credit","Pedir socorro de diesel",enabled,token);
    else detail=sub(debt?"Quite a dívida atual antes de financiar outra compra.":"Sem proposta. Quando faltar pouco para uma melhoria já liberada, o crédito aparece aqui.");
    return section(head("Crédito da Produção")+row("Dívida atual",R(debt))+
      (debt&&m.projectDebt?sub("Se não quitar, a próxima virada soma "+R(Math.min(1000000-debt,Math.ceil(debt*.08)))+"."):"")+detail);
  }

  const officePages=Object.freeze([
    ['overview','Visão geral','report','Operação em tempo real'],
    ['gate','Portaria','gate','Ingressos e acesso'],
    ['bar','Bar','bar','Bebidas e estoque'],
    ['food','Food Truck','food','Cardápio e estoque'],
    ['permit','Festival','wave','Alvará e expansão'],
    ['finance','Financeiro','money','Caixa e crédito'],
    ['crew','Equipes','people','Turnos e automação'],
    ['secondary','Gerador Secundário','bolt','Energia do Palco do Bosque']
  ]);
  const officeAmount=(n)=>Number.isFinite(n)?R(n):'—';
  const officeNum=(n)=>Number.isFinite(n)?Math.max(0,Math.floor(n)).toLocaleString('pt-BR'):'—';
  const officeKpi=(label,value,detail='',tone='')=>'<div class="oc-kpi '+tone+'"><span>'+E(label)+'</span><strong>'+value+'</strong>'+(detail?'<small>'+E(detail)+'</small>':'')+'</div>';
  const officeCard=(title,icon,content,cls='')=>'<article class="oc-card '+cls+'"><div class="oc-card-title">'+serviceIcon(icon,18)+
    '<h3>'+E(title)+'</h3></div>'+content+'</article>';
  function officeLink(id,label){
    return button('office-tab',E(label)+I('arrow',14),'oc-link',true,id);
  }
  function officeQueue(name,n,icon,link){
    return '<div class="oc-queue">'+serviceIcon(icon,19)+'<span>'+E(name)+'</span><strong>'+officeNum(n)+'</strong>'+
      (link?button(link==='gate'?'office-tab':'jump',I('arrow',14),'oc-arrow',true,link,'Abrir '+name):'')+'</div>';
  }
  function officeChart(t,detail=true){
    const values=[['Portaria','gate',t.entryR],['Bar','bar',t.barR],['Food Truck','food',t.foodR]];
    if(t.campSales)values.push(['Camping','permit',t.campR]);
    const gross=values.reduce((sum,[,,n])=>sum+(Number(n)||0),0);
    return '<div class="oc-sales"><span>Receita bruta por origem</span><strong>'+officeAmount(gross)+'</strong></div>'+
      '<div class="oc-chart" aria-hidden="true">'+values.map(([,k,n])=>n>0?'<i data-stream="'+k+'" style="flex-grow:'+Number(n)+'"></i>':'').join('')+'</div>'+
      '<div class="oc-legend">'+values.map(([name,k,n])=>'<div><i data-stream="'+k+'"></i><span>'+name+'</span><b>'+officeAmount(n)+'</b></div>').join('')+'</div>'+
      (detail?'<p class="oc-note">Receita bruta de vendas. Não inclui crédito nem desconta os insumos.</p>':'');
  }
  function officePower(v){
    const o=v.op,demand=o.demandWatts||0,capacity=o.generatorWatts||0, usage=capacity?demand/capacity:0;
    return officeCard('Energia do recinto','bolt',
      '<div class="oc-kpis inside">'+officeKpi('Carga atual',kw(demand),o.tripped?'Disjuntor aberto':'Limite de '+kw(capacity),o.tripped?'danger':'')+
      officeKpi('Diesel no tanque',dec((o.fuelMl||0)/1000)+' L',v.reserve!=null?'Autonomia de '+time(v.reserve):'')+'</div>'+
      meter(usage,usage>.9?'urgent':'')+(!o.tripped&&usage>.9?'<p class="oc-note danger">Carga próxima do limite. Confira o quadro antes de ligar outro circuito.</p>':''));
  }
  function officeAudience(v){
    const data=v.audience||{}, rows=[['sound','Som','audio'],['bar','Bar','bar'],['food','Comida','food'],['wc','Banheiros','wc']];
    return '<div class="oc-audience">'+rows.map(([kind,label,glyph])=>{
      const a=data[kind],value=Number.isFinite(a?.value)?Math.max(0,Math.min(100,Math.round(a.value))):null;
      return '<div data-kind="'+kind+'" title="'+E(a?.reason||(value===null?'Ainda sem observações.':'Satisfação estimada.'))+'"><span>'+serviceIcon(glyph,16)+E(label)+'</span>'+
        '<strong>'+ (value===null?'—':value+'%')+'</strong>'+meter(value===null?0:value/100)+'</div>';
    }).join('')+'</div>';
  }
  function officeStockWarnings(v){
    const rows=['bar','food'].flatMap(station=>(v.services?.[station]?.items||[]).filter(o=>o.stock<=Math.max(2,Math.floor(o.restockQty*.5))).map(o=>({station,o})));
    if(!rows.length)return '<p class="oc-note">Sem estoque baixo no bar ou na cozinha.</p>';
    return '<div class="oc-warnings">'+rows.slice(0,5).map(({station,o})=>button('office-tab',fig(o.id)+
      '<span><strong>'+E(o.label)+'</strong><small>'+(o.stock===0?'Esgotado':officeNum(o.stock)+' un. restantes')+'</small></span>'+I('arrow',16),
      'oc-warning'+(o.stock===0?' soldout':''),true,station,'Abrir estoque de '+o.label)).join('')+'</div>';
  }
  function officeMail(v){
    const m=v.production?.mail;
    if(!m?.rows?.length)return '';
    const contents=m.rows.map(q=>{
      const label=E(q.qty===1?q.label:q.qty+' × '+q.label);
      if(q.delivered)return row(label,'No acervo','ok');
      const reason=q.need?(q.need===1?'Falta uma vaga.': 'Faltam '+q.need+' vagas.'):'';
      return bank(row(label,'Gratuito')+sub(E(reason),'hot')+
        main('office-mail-claim','Retirar para o acervo',m.ready&&!q.need,q.request));
    }).join('');
    return '<div class="oc-grid">'+officeCard('Caixa de Correio','report',
      row('Acervo da Oficina',m.used+' / '+m.capacity)+contents+sub(E(m.message)))+'</div>';
  }
  function centralMediaCard(v,nav){
    const value=v.production?.media;
    if(!value)return '';
    const q=nav.centralBoard;
    const timing=value.mode==='dawn'?'até 07h':value.ms>0?'por '+Math.round(value.ms/1000)+' s de operação':'';
    const body=value.paid?sub(value.active?'Placa instalada na rodovia nesta noite.':'Divulgação encerrada nesta noite.','ok'):
      !value.board?'':
      q?sub('Confirmar R$ 350 pela placa '+timing+' nesta noite? A reserva de combustível será conferida novamente.')+
        buttons(button('board-yes','Confirmar R$ 350','action',value.local&&!v.busy)+button('board-no','Cancelar')):
      sub('Uma placa por noite. O efeito de divulgação e o do filme usam o maior valor, até 15% de chegadas.')+
        button('board-check','Placa na rodovia · R$ 350','action',value.local&&v.playing&&!v.busy)+
        (!v.playing?sub('Disponível com a pista principal tocando.'):'');
    return officeCard('Divulgação','wave',body+(value.film?sub('Para divulgar um filme, conclua o percurso com ao menos 60 s de movimento.'):''));
  }
  function officeOverview(v,nav){
    // Stable siblings for the HUD's live reconciliation. Only Divulgação
    // and mail may change independently of the Film Maker widget.
    const after='<div class="oc-media-flow"><div>'+centralMediaCard(v,nav)+'</div>'+
      '<div class="rave-film-office" data-film-office hidden></div></div>'+officeMail(v);
    if(root.PVT_RAVE_MENUS)return root.PVT_RAVE_MENUS.overview(v,officeStockWarnings(v),officeLink('finance','Abrir financeiro'))+after;
    const f=v.flow,n=v.n,t=v.totals;
    const gross=(t.entryR||0)+(t.barR||0)+(t.foodR||0)+(t.campR||0);
    return '<div class="oc-hero"><div><div class="oc-kicker">Painel operacional</div><h3>Visão geral</h3>'+
      '<p>Acompanhe os gargalos do recinto e saiba onde agir.</p></div>'+
      '<div class="oc-hero-status"><span>Relógio da festa</span><strong>'+E(v.op.phase?.clock||'—')+'</strong></div></div>'+
      '<div class="oc-kpis oc-headline-kpis">'+officeKpi('Caixa disponível',R(v.money.cash),'Saldo atual')+
        officeKpi('Público no recinto',officeNum(f.admittedInside)+' / '+officeNum(n.capacity),officeNum(f.dancing)+' na pista')+
        officeKpi('Receita de vendas',R(gross),t.campSales?'Portaria, consumo e camping':'Portaria, bar e comida')+'</div>'+
      '<div class="oc-grid">'+officeCard('Fluxo do público','people','<div class="oc-queues">'+
        officeQueue('Portaria',f.gate,'gate','gate')+
        Object.values(v.services?.byUnit||{}).map(s=>officeQueue(s.label,s.queue,s.type,s.id)).join('')+'</div>')+
      officeCard('Satisfação do público','audio',officeAudience(v))+
      officeCard('Estoque dos postos','fuel',officeStockWarnings(v))+
      officeCard('Origem das vendas','money',officeChart(t,false)+officeLink('finance','Abrir financeiro'))+
      officePower(v)+officeGroveStatus(v)+'</div>'+after;
  }
  function officeGate(v){
    const t=v.totals,f=v.flow,m=v.money,n=v.n;
    const alert=v.intermission?'Intervalo · saída do público':f.alert==='lotado'?'Lotação atingida. A fila anda quando alguém sair.':
      f.jamTime>1?'Passagem obstruída. Libere o fluxo no acesso.':f.doorReady?'Ingresso em conferência: '+R(f.quote):
      f.gate?'Aguardando a próxima pulseira.':f.road?'Próximo grupo a caminho.':'Sem fila no momento.';
    return '<h3 class="rave-sr">Portaria</h3>'+
      '<div class="oc-kpis oc-headline-kpis">'+officeKpi('Ingressos pagos',officeNum(m.sold))+
        officeKpi('Receita da entrada',R(t.entryR||0))+officeKpi('Na fila',officeNum(f.gate),officeNum(f.road)+' na estrada')+'</div>'+
      '<div class="oc-grid">'+officeCard('Ingresso atual','gate',officeKpi('Valor na portaria',R(m.price),'Consulte e ajuste na gestão do recinto.')+
        '<p class="oc-note">Quem já está a caminho mantém o valor anterior.</p>')+
      officeCard('Atendimento','people',officeKpi('Tempo por ingresso',dec(n.gateSeconds,2)+' s',
        v.kit.fast?'Catraca óptica':v.kit.check?'Leitor de pulseiras':'Conferência manual')+meter(f.gateProgress||0)+
        '<p class="oc-note">'+E(alert)+'</p>'+officeLink('crew','Ver equipe da portaria'))+'</div>';
  }
  function officeService(v,station){
    const s=v.services?.[station],label=station==="bar"?"Bar":"Food Truck";
    if(!s)return '<div class="oc-intro"><h3>'+label+'</h3><p>Este posto ainda não está disponível.</p></div>';
    const cards=(s.items||[]).map(o=>{
      const status=o.stock===0?"Esgotado":o.stock<=Math.max(2,Math.floor(o.restockQty*.5))?"Estoque baixo":"Em estoque";
      return '<tr><th scope="row"><div class="oc-merch">'+fig(o.id)+'<div><strong>'+E(o.label)+'</strong><small>'+
        E(status)+'</small></div></div></th><td data-col="Estoque"><div class="oc-stock">'+
        '<strong>'+officeNum(o.stock)+' / '+officeNum(o.cap)+'</strong>'+meter(o.cap?o.stock/o.cap:0,o.stock===0?"urgent":"")+
        '</div></td><td data-col="Preço atual"><strong>'+R(o.price)+'</strong></td></tr>';
    }).join("");
    return '<div class="oc-intro"><h3>'+label+'</h3><p>Ajuste preços no posto. O Depósito repõe os itens automaticamente.</p></div>'+
      '<div class="oc-kpis oc-headline-kpis">'+officeKpi("Vendas brutas",R(s.revenue||0),officeNum(s.sales)+" pedidos")+
        officeKpi("Margem estimada",R(s.margin||0),s.available===false?"Balcão desligado":"Custo de referência dos insumos")+
        officeKpi("Fila agora",officeNum(s.queue),s.waitSeconds&&s.queue?"Maior espera de "+officeNum(s.waitSeconds)+" s":"")+'</div>'+
      '<article class="oc-card oc-catalog"><div class="oc-card-title">'+serviceIcon(station,19)+'<h3>Cardápio e estoque</h3></div>'+
      '<table class="oc-table"><thead><tr><th scope="col">Produto</th><th scope="col">Unidades</th><th scope="col">Preço atual</th></tr></thead>'+
      '<tbody>'+cards+'</tbody></table></article>';
  }
  function officeFinance(v){
    const m=v.money,t=v.totals;
    return '<h3 class="rave-sr">Financeiro</h3>'+
      '<div class="oc-kpis oc-headline-kpis">'+officeKpi('Caixa disponível',R(m.cash),'Saldo atual')+
        officeKpi('Despesas registradas',R(t.spentR||0),'Saídas de caixa da operação')+
        officeKpi('Dívida vigente',R(m.debt||0),m.debt?'Confira as condições de quitação':'Nenhum saldo devedor')+'</div>'+
      '<div class="oc-grid">'+officeCard('Receitas','money',officeChart(t))+
      officeCard('Crédito da Produção','report',finances(v), 'oc-finance')+'</div>';
  }
  function officeCrew(v){
    if(!v.production.officeLocal)return '<div class="oc-intro"><h3>Equipes</h3><p>Vá ao computador da Produção para contratar ou ajustar turnos.</p></div>';
    const online=(v.staff||{}), panes=[['Portaria','gate',['gate','gatepro']],['Bar','bar',['bar','barpro']],['Gerador','bolt',['generator']]];
    return '<div class="oc-intro"><h3>Equipes</h3><p>Configure turnos e proteja a reserva que os postos podem gastar.</p></div>'+
      '<div class="oc-grid">'+panes.map(([label,icon,roles])=>officeCard(label,icon,roles.filter(k=>online[k]).map(k=>team(v,k,false)).join(''))).join('')+
       (v.bosque?.bought?officeCard('Gerador Secundário','bolt',groveCrew(v,v.bosque.localDesk&&groveEditable(v))):'')+
       officeCard('Banheiros','wc',Object.values(v.services?.byUnit||{}).filter(s=>s.type==='wc')
         .map(s=>section(cleaningCrew(v,s,true))).join('')||sub('Posto indisponível.'))+
officeCard('Food Truck','food',sub('A segunda chapa acelera o atendimento de 5,8 s para 3,0 s por pedido. A melhoria fica na gestão do recinto.'))+'</div>';
  }
  function campingCard(v,nav){
    const c=v.camping;
    if(!c)return '';
    const active=v.writable&&!v.busy;
    if(!c.own){
      const ready=active&&!c.reason,remain=v.money.cash-c.price;
      const armed=nav.permitArm==='camp'&&!c.reason;
      return officeCard('Área de camping','people',
        sub('Onde o público vai descansar? Abra '+c.capacity+' vagas para barracas na clareira ao sul da portaria.')+
        row('Compra do terreno',R(c.price))+row('Tarifa inicial',R(c.tariff.first))+
        (remain>=0?row('Sobra no caixa',R(remain),remain<300?'hot':'ok'):'')+
        (c.reason?sub(E(c.reason),'hot'):'')+
        (armed?sub('Compra permanente. Reserve caixa para diesel e estoque.')+
          main('buy-camping','Confirmar · '+R(c.price),ready,c.price)+button('permit-back','Voltar','action',true):
          main('camp-review','Comprar área · '+R(c.price),ready)));
    }
    const f=v.flow.camping||{},used=f.used||0,full=used===c.capacity;
    const adjust=(dir,inc)=>button('camping-fee',inc?'+':'−','icon',active&&
      (inc?c.fee<c.tariff.max:c.fee>c.tariff.min),c.fee+'/'+dir,(inc?'Subir':'Baixar')+' tarifa em '+R(c.tariff.step));
    return officeCard('Camping · '+(full?'lotado':'aberto'),'people',
      '<div class="camp-section"><span class="camp-label">Ocupação</span>'+row('Vagas reservadas',used+' / '+c.capacity,full?'hot':'ok')+meter(used/c.capacity,full?'hot':'')+
      '</div><div class="camp-section"><span class="camp-label">Público</span>'+row('Barracas montadas',String(f.tents||0))+row('Casais dividindo',String(f.couples||0))+
      row('A caminho',String(f.inbound||0))+row('Pessoas descansando',String(f.resting||0))+
      row('Voltando à pista',String(f.returning||0))+row('Estadias pagas',String(v.totals.campSales||0))+
      '</div><div class="camp-section"><span class="camp-label">Receita</span>'+row('Receita do camping',root.PVT_RAVE_CAMPING.asCash(v.totals.campCents||0))+
      (v.money.campChange?sub(root.PVT_RAVE_CAMPING.asCash(v.money.campChange)+' em centavos acumulados. Cada real completo entra no caixa.'):'')+
      '</div><div class="camp-section"><span class="camp-label">Tarifa por descanso</span><div class="oc-stepper" role="group" aria-label="Tarifa por descanso">'+adjust('down',false)+
      '<strong>'+R(c.fee)+'</strong>'+adjust('up',true)+'</div>'+
      sub('Por pessoa e por descanso. A reserva mantém o preço. A cobrança é na chegada.')+
      sub('Ao dividir a barraca, cada pessoa do casal ganha '+c.discount+'% de desconto.')+
      (nav.view==='camping'?'':button('camp-map','Ver camping no mapa','action',true))+'</div>','camp-card');
  }
  function permitView(v,nav){
    const p=v.permit;
    if(!p)return '';
    const after=v.money.cash-p.price,own=p.own,confirm=nav.permitArm&&!p.reason&&!own;
    const ready=v.writable&&!v.busy&&!p.reason;
    const right=own?row('Alvará de Festival',I('check',16)+' Vitalício','ok')+
      sub('A portaria continua aberta depois das 7h. O próximo dia de Festival começa às 22h.')+
      sub('Para reformar com o recinto vazio, peça um intervalo na portaria.'):
      row('Seu caixa',R(v.money.cash))+row('Pagamento único',R(p.price))+
      (after>=0?row('Saldo após a compra',R(after),after<300?'hot':'ok'):'')+
      (p.reason?sub(E(p.reason),'hot'):'')+
      (confirm?sub('A compra é permanente. '+(v.op.started?'Esta noite vai atravessar as 7h.':'O Festival começa quando você der Play às 22h.'))+
        main('buy-permit','Confirmar · '+R(p.price),ready,p.price)+button('permit-back','Voltar','action',true):
        main('permit-review','Comprar Alvará · '+R(p.price),ready));
    return '<div class="oc-intro"><h3>Festival contínuo</h3></div>'+
      '<div class="oc-grid">'+campingCard(v,nav)+officeCard(own?'Licença ativa':'Alvará de Festival','report',right)+
      (v.camping?officeCard('Como manter a pista','wave',
        sub('Cada pessoa pode descansar uma vez. A barraca é individual ou compartilhada pelo casal. A vaga da pista fica reservada durante o descanso.')+
        sub('Água, comida e banheiro ajudam na decisão. Quem acordar sem dinheiro ou insatisfeito pode ir embora.')+
        sub('A clareira fica ao sul da portaria. As barracas aparecem quando o público chega e são desmontadas na saída.')):'')+
      officeCard('O que muda','wave',sub('A pista continua depois das 7h. Cuide do combustível, dos turnos e das entregas também durante o dia.')+
        sub('Você mantém o caixa, as estrelas, o acervo e as construções. Pausar a música pausa a festa.')+
        sub('A fila musical se repete por padrão no Festival. Você pode mudar isso em Seleção musical.')+
        row('Expansões','Bosque e Vale','ok')+
        sub('Cada terreno ainda exige seu preço, reputação e tempo de operação.'))+'</div>';
  }
  function office(v,nav){
    const pages=officePages.filter(([id])=>id==='permit'?v.permit:id==='secondary'?v.bosque?.bought:true);
    const key=pages.some(x=>x[0]===nav.officePage)?nav.officePage:'overview';
    const current=({overview:officeOverview,gate:officeGate,bar:o=>officeService(o,'bar'),food:o=>officeService(o,'food'),
      permit:permitView,finance:officeFinance,crew:officeCrew,secondary:o=>groveGenerator(o,true)})[key];
    const live=v.playing||v.bosque?.playing,state=live?'Pista ativa':v.op.started?'Pista pausada':'Em montagem';
    const menu=pages.map(([id,label,icon,caption])=>'<button type="button" data-do="office-tab" data-value="'+id+'" title="'+E(caption)+'" class="oc-navbtn"'+
       (key===id?' aria-current="page"':'')+'>'+serviceIcon(icon,18)+'<span><strong>'+label+'</strong><small>'+caption+'</small></span></button>').join('');
    return '<div class="oc-shell"><nav class="oc-nav" aria-label="Administração da festa"><div class="oc-brand">SCAR <span>/</span> OPERAÇÃO</div>'+
      '<div class="oc-navlist">'+menu+'</div><div class="oc-deskstatus"><i class="'+(live?'live':'')+'"></i>'+state+'</div></nav>'+
      '<div class="oc-main'+(key==='secondary'?' grove-secondary':'')+'" role="region" aria-label="'+E(officePages.find(x=>x[0]===key)[1])+'">'+
      '<div class="oc-readonly"'+(v.production.officeLocal||key==='permit'?' hidden':'')+'>'+I('lock',17)+
      '<span>Consulta. Crédito e equipes no computador da Produção.</span></div>'+
      current(v,nav)+'</div></div>';
  }

  const circusActs={
    poi:{kind:"Malabares",tool:"Poi de luz",tint:"95c9fc"},
    fogo:{kind:"Performance",tool:"Bastão com fogo",tint:"edaa7b"},
    perna:{kind:"Personagem",tool:"Pernas de pau",tint:"bdc994"},
    tecido:{kind:"Acrobacia",tool:"Tecido suspenso",tint:"d2a6ef"}
  };
  function circusPreview(a){
    const art=circusActs[a.id],atlas=root.PVT_NPC_CATALOG?.entries?.[a.asset]?.atlas;
    const tint=art?.tint||"84bfc6",rect=atlas?.sourceRects?.[1]||atlas?.sourceRects?.[0],url=atlas?.texture;
    const w=atlas?.width,h=atlas?.height;
    const valid=typeof url==='string'&&/^(?:\.\/|\/)?art\/[a-z0-9_.\/-]+\.png$/i.test(url)&&Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0&&
      rect?.length===4&&rect.every(Number.isFinite)&&rect[0]>=0&&rect[1]>=0&&rect[2]>0&&rect[3]>0&&rect[0]+rect[2]<=1.001&&rect[1]+rect[3]<=1.001;
    if(!valid)return '<span class="circus-portrait" style="--act:#'+tint+'" aria-hidden="true"></span>';
    const crop=rect.map((n,i)=>(n*(i%2?h:w)).toFixed(2)).join(" ");
    return '<span class="circus-portrait" style="--act:#'+tint+'" aria-hidden="true"><svg focusable="false" viewBox="'+crop+'">'+
      '<image width="'+w+'" height="'+h+'" href="'+E(url.startsWith("/")?url:"/"+url.replace(/^\.\//,""))+'"></image></svg></span>';
  }
  function circus(v){
    const p=v.production, current=p.current.filter(c=>c.status!=="cooldown"), spot=p.spots.find(s=>s.id===p.circusSpot);
    const clock=c=>c.status==="live"?"Em cena · "+time(c.seconds):"Em "+time(c.seconds);
    const status=section(head("Na programação")+(current.length?bank(current.map(c=>row(E(c.label)+" · "+E(p.spots.find(s=>s.id===c.spot)?.label||"Circo"),clock(c),c.status==="live"?"ok":"")).join("")):
      sub("Nenhuma apresentação agendada."))+(current.length?row("Assistindo na tenda",String(v.flow.circusAudience||0)):""),"circus-agenda");
    if(!p.circusLocal)return '<div class="circus-program">'+status+section(sub("Vá à tenda do Circo para contratar e escolher o local."))+'</div>';
    const pick=(id,label,description='')=>p.spots.some(s=>s.id===id)?button("circus-spot",E(label),"circus-choice",true,id,description,p.circusSpot===id):'';
    const places=section(head("Onde apresentar")+'<div class="circus-places"><div class="circus-venues" role="group" aria-label="Locais principais">'+
      pick("circus","Tenda do Circo")+pick("stage","Palco principal")+'</div>'+
      '<div class="circus-pa" role="group" aria-label="Posição no PA"><span aria-hidden="true">PA</span>'+
      pick("pa","Direito","PA direito")+pick("pa-west","Esquerdo","PA esquerdo")+'</div></div>',"circus-locations");
    const list=p.artists.map(a=>{
      const art=circusActs[a.id], available=v.writable&&!v.busy&&!a.reason;
      const reason=a.reason?' <span class="circus-lock">'+E(a.reason)+'</span>':'';
      const markup=circusPreview(a)+'<span class="circus-copy"><span class="circus-kind">'+E(art?.kind||"Apresentação")+'</span>'+
        '<strong>'+E(a.label)+'</strong><span class="circus-details">'+E((art?art.tool+" · ":"")+a.rep+" pts · "+time(a.ms/1000))+'</span>'+reason+'</span>'+
        '<span class="circus-price"><span class="num">'+R(a.cost)+'</span>'+(a.overlaps?'<small>×'+(1.5**a.overlaps).toLocaleString("pt-BR")+'</small>':'')+'</span>';
      return button("circus-book",markup,"circus-act",available,[a.id,p.circusSpot,a.cost].join(":"));
    }).join("");
    return '<div class="circus-program">'+places+section(head("Contratar · "+E(spot?.label||"Circo"))+'<div class="circus-acts">'+list+'</div>'+
      sub("Horários sobrepostos: ×1,5 por apresentação.","circus-overlap"),"circus-cast")+status+'</div>';
  }
  const groveDef=()=>root.PVT_RAVE_BOSQUE;
  const grovePages=[['bosque','Palco','stage'],['bosque-pa','PA','audio'],['bosque-generator','Gerador','bolt']];
  const groveTabs=(page)=>'<nav class="grove-tabs" aria-label="Palco do Bosque">'+
    grovePages.map(([id,label,glyph])=>button('grove-open',I(glyph,16)+' '+label,'action'+(page===id?' chosen':''),true,id,'',page===id)).join('')+'</nav>';
  const groveLabel=u=>({sub:'Grave',mid:'Médio',high:'Agudo',top:'Médio + agudo',array:'Line array'})[u]||'Caixa';
  const groveEditable=v=>v.writable&&!v.busy&&!v.bosque.busy&&!v.op.outcome;
  function groveNow(b){
    const t=b.track||{},title=t.name||'Sem faixas';
    return '<div class="grove-now">'+head(b.playing?'Tocando agora':t.count?'Faixa selecionada':'Música do Bosque')+
      '<strong title="'+E(title)+'">'+E(title)+'</strong></div>';
  }
  function groveMusic(v){
    const b=v.bosque,t=b.track||{},queue=t.queue||[];
    const ready=queue.length?
      section(bank(queue.map((entry,i)=>{
        const current=i===t.currentIndex,live=current&&b.transportOn,prepared=entry.analysis==='ready';
        const status=prepared?(current?time(t.currentTime||0)+' / '+time(t.duration||0):'Pronta'):
          entry.analysis==='error'?'Falha ao ler':'Preparando Full';
        const name=entry.name||'Faixa '+(i+1);
        return button(live?'bosque-pause':'bosque-chosen',I(live?'pause':'play',15)+stack(E(name),E(status)),
          'trackrow grove-track-row'+(current?' accent':''),live?b.canPause:prepared&&b.canPlay,i,
          (live?'Pausar Bosque · ':'Tocar no Bosque · ')+name);
      }).join('')),'grove-playlist'):'';
    return section(groveNow(b)+sub(b.importing?'Preparando novas faixas…':queue.length?'':'Escolha uma ou várias faixas MP3 ou WAV.')+
      main('bosque-file',I('plus',15)+' Adicionar faixas',b.canImport))+
      (queue.length?section(head('Ao terminar a fila')+switcher('bosque-repeat',[['once','Parar'],['repeat','Repetir fila']],b.repeatQueue?'repeat':'once')):'')+ready;
  }
  function groveStage(v,nav){
    const b=v.bosque,B=groveDef(),allowed=groveEditable(v)&&b.available;
    if(!b.bought)return section(sub('Segundo palco com PA e energia próprios.')+
      main('bosque-buy','Instalar Palco do Bosque · '+R(B.unlock.price),allowed&&v.money.cash>=B.unlock.price));
    return groveTabs('bosque')+section(stats('Pista',b.playing?'No ar':'Pausada','Capacidade',b.capacity))+
      section(groveNow(b)+'<div class="grove-music-actions">'+
        main('bosque-file',I('plus',15)+' Adicionar faixas',b.canImport)+
        button('info',I('list',15)+' Fila do Bosque','action',true,'bosque-music')+
        (b.transportOn?button('bosque-pause',I('pause',15)+' Pausar','action',b.canPause):
          button('bosque-play',I('play',15)+' Tocar','action',b.canPlay&&b.ready))+'</div>'+
        (!b.hasSignal?sub('Ligue pelo menos uma caixa no PA.'):'')+
        (b.breaker?sub('Quadro desarmado. Confira o Gerador Secundário.'):'')+
        (!b.fuelMl?sub('Sem diesel. Abasteça no Gerador Secundário.'):'')+
        (b.ready&&!b.playing?sub('Faixa pronta para tocar.'):'')
      )+(v.construction?section(head('Estrutura')+button('grove-edit-stage','Mover ou girar palco','action',allowed&&!b.playing)
        +(b.playing?sub('Pause a pista do Bosque para mover a estrutura.'):'')
      ):'');
  }
  const groveLevels=['Base','Segunda via','Agudo'];
  const groveParts={sub:'Reforça as frequências graves. Trabalha na base da torre.',
    mid:'Encarrega-se da faixa média e da definição de vozes e sintetizadores.',
    high:'Projeta os agudos e os detalhes da pista.',
    top:'Combina médios e agudos num só gabinete.',
    array:'Agrupa módulos para cobrir a pista com médios e agudos.'};
  const groveFit=r=>[
    r.measures?Math.round(r.measures[0]*100)+' × '+Math.round(r.measures[1]*100)+' × '+Math.round(r.measures[2]*100)+' cm':'',
    groveLabel(r.role)
  ].filter(Boolean).join(' · ');
  const groveUi=(s,cls='')=>'<div class="grove-studio '+cls+'">'+s+'</div>';
  function grovePA(v,nav){
    const b=v.bosque,B=groveDef(),editable=groveEditable(v)&&!b.paRequiresPause;
    if(!b.bought||!b.array)return '';
    const bySlot=new Map(b.rows.map(u=>[u.slot,u]));
    const sel=B.slotMap.get(nav.bay)||B.slots[0],side=sel.side,slot=sel.id;
    const a=b.array.placed[slot],speaker=bySlot.get(slot),options=b.offers?.[slot];
    const fits=sl=>sl.level===0||!!b.array.placed[sl.side+(sl.level-1)];
    const label=groveLevels[sel.level],tower='Torre '+B.sideLabel[side].toLowerCase();
    const title=tower+' · '+label.toLowerCase();
    const total=row('Carga ligada',kw(b.watts)+' / '+kw(b.max),b.watts>b.max?'hot':'')+meter(b.watts/b.max,b.watts>b.max?'urgent':'');
    const photoOf=u=>photo(u?.key,'audio');
    const copyOf=(u,subtitle)=>'<span class="grove-copy"><strong>'+E(u.name)+'</strong><small>'+E(subtitle)+'</small></span>';
    const tabs=groveTabs('bosque-pa');
    const shell=(screen,extra='')=>tabs+groveUi(screen,extra);
    const headrail=(verb,body)=>section('<div class="grove-heading"><div><span class="grove-kicker">'+E(title)+'</span><h3>'+E(verb)+'</h3></div></div>'+body);
    const back=(text,action='grove-back')=>button(action,I('arrow',14)+' '+text,'action quiet grove-back',true);
    const pair=nav.groveReview==='reforcos',reviewMode=nav.groveMode==='review';
    const pauseHint=b.paRequiresPause?sub('Pause só o Bosque para instalar. O palco principal pode continuar tocando.'):
      b.busy?sub('Aguarde a faixa do Bosque carregar.'):'';
    const pauseForInstall=pauseHint+(b.paRequiresPause?button('bosque-pause',I('pause',15)+' Pausar Bosque','action quiet',b.canPause):'');
    const bundleSku=root.PVT_RAVE_CATALOG.bySku.get('pulso18');
    if(reviewMode&&pair&&!b.upgraded){
      const projected=b.legacy?1480:b.watts,over=projected>b.max;
      return shell(headrail('Par de reforços',back('Voltar ao catálogo')+
        '<div class="grove-product">'+photoOf(bundleSku)+copyOf({name:'Dois Sub Pulso 18'},'Grave · um por torre')+'</div>'+
        sub(b.legacy?'Os dois graves entram na base, um em cada torre. As caixas Prisma sobem para a segunda via.':
          'O par vai para o depósito do Bosque e pode ser instalado em cada torre por você.')+
        row('Capacidade da pista','Até 24 pessoas')+row('Carga após confirmar',kw(projected)+' / '+kw(b.max),over?'hot':'')+
        (over?note('O quadro desarma com essa carga. Confira o gerador antes de tocar.'):'')+
        row('Preço do par',R(B.pa.price))+pauseForInstall+
        main('bosque-pa','Confirmar par · '+R(B.pa.price),editable&&v.money.cash>=B.pa.price,'reforcos')));
    }
    if(reviewMode){
      const [rSlot,rId,rKind]=String(nav.groveReview??'').split('|');
      const unit=rSlot===slot?(rKind==='own'?options?.stored.find(x=>x.id===rId):
        rKind==='buy'?options?.market.find(x=>x.sku===rId):null):null;
      if(!unit)return shell(headrail('Seleção indisponível',sub('A montagem mudou. Confira de novo as caixas que encaixam.')+back('Voltar ao catálogo')));
      const own=rKind==='own',over=unit.projected>b.max,price=unit.price||0,short=Math.max(0,price-v.money.cash);
      return shell(headrail('Conferir caixa',back('Voltar ao catálogo')+
        '<div class="grove-product">'+photoOf(unit)+copyOf(unit,groveFit(unit))+'</div>'+
        sub(groveParts[unit.role]||'Componente do sistema de som.')+
        (speaker?sub('Substitui '+E(speaker.name)+'. A caixa atual volta ao depósito.'):'')+
        bank(row('Encaixe','Compatível com '+E(label.toLowerCase()),'ok')+
          row('Carga ligada depois',kw(b.watts)+' → '+kw(unit.projected))+
          row('Limite do gerador',kw(b.max),over?'hot':'')+
          row(own?'No depósito':'Preço',own?'Sem cobrança':R(price)))+
        (over?note('O quadro desarma com essa carga. Você pode ampliar o gerador ou desligar outro circuito.'):'')+
        (unit.lock?sub(E(unit.lock),'hot'):'')+
        (short?sub('Faltam '+R(short)+'.','hot'):'')+pauseForInstall+
        main('bosque-install',own?'Instalar do depósito':'Comprar e instalar · '+R(price),
          editable&&!unit.lock&&!short,nav.groveReview)));
    }
    if(nav.groveMode==='catalog'){
      if(!fits(sel))return shell(headrail('Via sem apoio',sub('Instale a via de baixo primeiro.')+back('Voltar à montagem')));
      const mode=nav.groveSource==='stock'?'stock':'market',bnd=nav.groveBand||'any';
      const bands=[['any','Todas'],['sub','Graves'],['mid','Médios'],['high','Agudos'],['front','Médio + agudo']];
      const match=x=>bnd==='any'||(bnd==='front'?['top','array'].includes(x.role):x.role===bnd);
      const choices=mode==='stock'?options?.stored||[]:options?.market||[];
      const cards=choices.filter(match).map(u=>{
        const own=mode==='stock',raw=slot+'|'+(own?u.id:u.sku)+'|'+(own?'own':'buy');
        return button('grove-review',photoOf(u)+copyOf(u,groveLabel(u.role)+' · '+watts(u.watts))+
          '<span class="grove-tag">'+(own?'No depósito':R(u.price))+(u.lock?'<small>Bloqueada</small>':'')+'</span>',
          'grove-tile',true,raw,'Conferir '+u.name);
      }).join('');
      const pack=mode==='market'&&!b.upgraded&&bnd==='any'?button('grove-review',photoOf(bundleSku)+
        copyOf({name:B.pa.label},'Dois graves Pulso 18')+'<span class="grove-tag">'+R(B.pa.price)+'</span>',
        'grove-tile grove-feature',true,'reforcos','Conferir par de reforços'):'';
      return shell(headrail('Catálogo do Bosque',back('Voltar à montagem')+
        '<nav class="grove-choice" aria-label="Acervo ou loja">'+
        button('grove-source','Loja','action',true,'market','',mode==='market')+
        button('grove-source','Depósito ('+(options?.stored?.length||0)+')','action',true,'stock','',mode==='stock')+'</nav>'+
        '<nav class="grove-filter" aria-label="Tipo de caixa">'+bands.map(([id,l])=>button('grove-band',l,'action',true,id,'',bnd===id)).join('')+'</nav>'+
        '<div class="grove-shelf">'+pack+cards+'</div>'+
        (!cards&&!pack?sub(mode==='stock'?'Nenhuma caixa guardada encaixa nesta via.':'Não há caixa desse tipo que encaixe nesta via.'):'')+
        pauseHint
      ));
    }
    const towns=B.sides.map(s=>button('grove-side',I('audio',16)+' Torre '+E(B.sideLabel[s].toLowerCase()),'action',true,s,'',side===s)).join('');
    const rack=B.slots.filter(sl=>sl.side===side).slice().reverse().map(sl=>{
      const u=bySlot.get(sl.id),name=groveLevels[sl.level],free=fits(sl),text=u?u.name:free?'Encaixe livre':'Sem apoio';
      return button('grove-slot',photoOf(u)+copyOf({name:text},name+(u?' · '+watts(u.watts):''))+
        '<span class="grove-chevron" aria-hidden="true">'+I('arrow',15)+'</span>',
        'grove-tile grove-mount',free,sl.id,'Selecionar '+B.sideLabel[side].toLowerCase()+' · '+name,sl.id===slot);
    }).join('');
    const adjust=(kind,n,label,hint)=>button('bosque-adjust',label,'action',editable,slot+'|'+kind+'|'+n,hint);
    const tools=speaker?'<div class="grove-tuning">'+row('Ângulo',a.yaw+'°')+row('Deslocamento',a.x+' / '+a.z+' cm')+
      toggle('bosque-adjust',a.on,'Caixa ligada',b.array.off[speaker.circuit]?'Circuito desligado no gerador':'',slot+'|switch',groveEditable(v))+
      '<div class="grove-tools">'+adjust('rotate',-5,'↶ 5°','Girar 5 graus à esquerda')+adjust('rotate',5,'↷ 5°','Girar 5 graus à direita')+
      adjust('reset',0,'Centralizar','Voltar ao centro do encaixe')+'</div>'+
      '<div class="grove-tools grove-move">'+adjust('x',-5,'←','Deslocar 5 cm à esquerda')+adjust('x',5,'→','Deslocar 5 cm à direita')+
      adjust('z',5,'↑','Deslocar 5 cm para a frente')+adjust('z',-5,'↓','Deslocar 5 cm para trás')+'</div>'+
      '<div class="grove-choice">'+button('grove-position',nav.grovePlacing?'Cancelar posição':'Posicionar no palco','action',editable,slot,'',!!nav.grovePlacing)+
      button('bosque-adjust','Guardar caixa','action',editable&&!b.array.placed[side+(sel.level+1)],slot+'|store')+'</div>'+
      (b.array.placed[side+(sel.level+1)]?sub('Guarde primeiro as caixas de cima.'):'')+'</div>':'';
    return shell(section('<nav class="grove-choice" aria-label="Torre de som">'+towns+'</nav>'+
      '<div class="grove-rack">'+rack+'</div>'+total)+headrail(speaker?'Ajustar '+label.toLowerCase():'Montar '+label.toLowerCase(),
      pauseHint+
      tools+(fits(sel)?main('grove-catalog',speaker?'Trocar caixa no catálogo':'Escolher caixa no catálogo',true,slot):
      sub('Escolha uma via com apoio.'))));
  }
  function festivalDeliveryNote(v){return v.festival&&!v.playing&&!v.bosque?.playing?sub('Entrega pausada. Toque uma faixa em qualquer pista para continuar.'):'';}
  function groveCrew(v,allowed){
    const b=v.bosque,c=b.crew,rules=groveDef().fuelRules,auto=b.fuel?.automation;
    const limit=row('Teto da compra automática',unitPrice(c.ceiling))+
      '<div class="choices">'+button('bosque-crew-ceiling','− R$ 1','action',allowed&&c.ceiling>rules.min,'-1','Reduzir teto por litro em um real')+
      button('bosque-crew-ceiling','+ R$ 1','action',allowed&&c.ceiling<rules.max,'1','Aumentar teto por litro em um real')+'</div>';
    return row('Técnica de energia',c.active?'Em turno · '+time(c.remaining/1000):c.configured?'Turno encerrado':'Sem equipe',c.active?'ok':'')+
      (!c.active?main('bosque-crew',(c.configured?'Contratar novo turno':'Contratar turno')+' · '+R(c.cost),allowed&&b.crewAllowed&&v.money.cash>=c.cost):'')+
      sub('Reduz o consumo de diesel só no Gerador Secundário.')+
      (c.configured?bank(toggle('bosque-crew-renew',c.renew,'Renovar turno','Debita '+R(c.cost)+' se houver reserva.','',allowed)+
      toggle('bosque-crew-auto',c.auto,'Reposição automática','Pede 4 L com menos de '+Math.round(rules.autoMs/1000)+' s de autonomia.','',allowed)+
      offer('bosque-crew-reserve','Reserva protegida',R(c.floor),allowed,'Saldo que os gastos automáticos preservam.')+
      limit+(c.auto&&c.active&&auto?.reason?sub(E(auto.reason)):'')):'');
  }
  function groveGenerator(v,desk=false){
    const b=v.bosque,B=groveDef();if(!b?.bought)return '';
    const allowed=groveEditable(v)&&(!desk||b.localDesk),tank=dec(b.fuelMl/1000)+' / '+dec(B.cap/1000)+' L',over=b.watts>b.max;
    const rowLoad=(label,n)=>row(label,kw(n));
    const summary=stats('Carga ligada',kw(b.watts),'Capacidade',kw(b.max))+
      meter(b.watts/b.max,over?'urgent':'')+bank(rowLoad('Energia fornecida',b.deliveredWatts)+
      rowLoad('Carga se ligar tudo',b.connected)+row('Folga',kw(Math.abs(b.max-b.watts))+(over?' acima do limite':''),over?'hot':''));
    const why=b.breaker?(over?'Reduza a carga ou amplie o gerador.':'Quadro desarmado.'):'';
    const energy=section(head('Quadro do Bosque')+summary+(why?sub(why,'hot'):'')+
      (b.breaker?main('bosque-reset','Rearmar disjuntor',allowed&&!over):''));
    const quote=b.fuel,forecast=Number.isFinite(quote?.nextCentsPerL)&&Number.isFinite(quote?.nextInMs)
      ?sub('Próxima cotação: '+unitPrice(quote.nextCentsPerL)+' em '+time(Math.ceil(quote.nextInMs/1000))+'.'):'';
    const fuel=section(head('Diesel')+row('Cotação por litro',unitPrice(quote?.centsPerL))+forecast+
      row('Tanque',tank)+meter(b.fuelMl/B.cap)+
      (b.seconds?row('Carrinho em rota',b.seconds+' s · '+R(b.pendingFuel.price),'ok'):
        main('bosque-fuel',quote?'Pedir 4 L · '+R(quote.price):'Pedir 4 L',allowed&&quote?.available===true,quote?String(quote.centsPerL):'')+
        sub(E(quote?.reason||(quote?.cents%100?'Total arredondado para cima em reais inteiros.':''))))+
      (b.seconds&&v.festival?festivalDeliveryNote(v):v.pausedVenue&&b.seconds&&(!b.fuelMl||b.breaker)?main('bosque-resume-delivery','Aguardar entrega sem música',allowed):''));
    const circuits=b.array?.off?section(head('Circuitos')+bank(Object.entries(B.circuits).map(([id,label])=>{
      const rows=b.rows.filter(r=>r.circuit===id);
      if(!rows.length)return '';
      return toggle('bosque-circuit',!b.array.off[id],label,watts(rows.reduce((n,x)=>n+x.watts,0)),id,allowed);
    }).join(''))):'';
    const upgrade=section(head('Equipamento')+
      (!b.gridUp?offer('bosque-grid',B.grid.label,R(B.grid.price),allowed&&v.money.cash>=B.grid.price,'Capacidade de 2,1 kW'):
        row('Instalado',kw(b.max),'ok'))+
      (b.gridUp&&!b.gridLarge&&B.ceilingGrid.price!=null?offer('bosque-grid-large',B.ceilingGrid.label,R(B.ceilingGrid.price),
        allowed&&v.money.cash>=B.ceilingGrid.price,'Para duas torres completas'):'')); 
    const team=section(head('Equipe do Bosque')+groveCrew(v,allowed));
    return (desk?'':groveTabs('bosque-generator'))+energy+fuel+circuits+upgrade+team;
  }
  function officeGroveStatus(v){
    const b=v.bosque;
    return !b?.bought?'':officeCard('Gerador Secundário','bolt',row('Quadro do Bosque',kw(b.watts)+' / '+kw(b.max),b.breaker?'hot':'ok')+
      row('Diesel',dec(b.fuelMl/1000)+' L')+
      row('Equipe',b.crew.active?'Em turno':b.crew.configured?'Turno encerrado':'Sem equipe')+officeLink('secondary','Abrir Gerador Secundário'));
  }
  function render(v,nav,a){
    const id=nav.tab;
    if(!id)return null;
    const common={title:(v.serviceUnit&&v.services?.byUnit?.[v.serviceUnit]?.type===id?v.services.byUnit[v.serviceUnit].label:null)||title[id]||title.audio,glyph:id==='projects'?'audio':id,eyebrow:v.kit.lot.name+(v.festival?' · Dia ':' · Noite ')+v.n.night};
    if(id==='camping'&&v.firstLocal&&v.camping?.own&&!v.managing)
      return {...common,title:'Área de camping',glyph:'people',body:campingCard(v,{view:'camping'})};
    if(id==='office'&&nav.view==='camping'&&v.camping?.own&&v.managing)
      return {...common,title:'Área de camping',glyph:'people',body:campingCard(v,nav),
        footer:button('camp-office','Voltar à Central','action',true)};
    if(id==='office'&&v.production?.office)return {...common,glyph:'office',wide:true,body:office(v,nav)};
    if(id==='depot'&&v.depot)return {...common,glyph:'depot',depot:true,body:depot(v,nav)};
    if(id==='circus'&&v.production?.circus)return {...common,glyph:'circus',body:circus(v)};
    if(id==='generator'&&v.energy)return {...common,energy:true,body:energy(v,nav)};
    const place={bar,gate,generator,report,music};
    if(id==='bosque-music'&&v.bosque?.bought)return {...common,title:'Fila do Bosque',glyph:'music',body:groveMusic(v)};
    if(id==='bosque'&&v.bosque)return {...common,title:'Palco do Bosque',glyph:'stage',body:groveStage(v,nav)};
    if(id==='bosque-pa'&&v.bosque?.bought)return {...common,title:'PA do Bosque',glyph:'audio',body:grovePA(v,nav)};
    if(id==='bosque-generator'&&v.bosque?.bought)return {...common,title:'Gerador Secundário',glyph:'bolt',body:groveGenerator(v)};
    if(id==='food'&&v.services?.food)return {...common,body:catalogService(v,'food')};
    if(id==='wc'&&v.services?.toilet)return {...common,body:toilet(v)};
    if(place[id])return {...common,body:place[id](v)};
    if(!v.managing)return null;
    const page=({audio,projects:audio,show,canopy:canopies,stage,art:stage,screen:screenPanel,fog:fogPanel,land})[id];
    if(!page)return null;
    if(id==='art'){common.title='Cenografia';common.glyph='art';}
    if(id==='screen'){common.title='Painel de LED';common.glyph='office';}
    if(id==='fog'){common.title='Máquinas de fumaça';common.glyph='show';}
    if(id==='projects')common.title='Montagens sugeridas';
    return {...common,...page(v,nav,a)};
  }
  root.PVT_RAVE_PANELS=Object.freeze({serviceToggle,vj,render,closingReport,button,main,stat,stats,objectives,meter,row,sub,head,title,poseNumber,officePages,energyPages,reputation,serviceIcon,serviceArt:fig});
})(globalThis);

/* ASTRA_QA_FOG_MACHINE_panels */

/* SOL_MAX_FOG_QA */
