/* Taiskar PVT native mode adapter. Standard · one verified operating profile per region. */
/* QA isolada da Rave. Estado de aparência separado do livro, Mapping e configuração VJ. */
(function(root,make){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=make;
  else root.RaveAuraPreview=make;
})(globalThis,function createAura(C,lib,VJ){
  'use strict';
  const maxLooks=4,format='RAVE_PA_LOOK/1',bands=['sub','high'];
  const own=(o,k)=>Object.hasOwn(o,k);
  const fail=m=>{throw new RangeError(m);};
  const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
  const only=(o,keys)=>plain(o)&&Object.keys(o).every(k=>keys.includes(k));
  const percent=v=>Number.isFinite(v)&&v>=0&&v<=100?v:fail('Ajuste visual fora de 0 a 100.');
  const labels=Object.freeze({
    shape:{standard:'Padrão',circle:'Circular',ellipse:'Elíptico',diamond:'Losango',petals:'Pétalas'},
    distortion:{none:'Sem distorção',sonar:'Sonar',ripple:'Ondulação',twist:'Torção',fold:'Dobras caleidoscópicas'},
    colorMode:{standard:'Padrão',fixed:'Escolhida',cycle:'Ciclo cromático'},
    band:{sub:'Subs · graves',high:'Médios e agudos'}
  });
  // New presets. "amount" is distortion, "intensity" is the membrane dimmer.
  const presets=Object.freeze({
    lago:{title:'Lago',shape:'ellipse',distortion:'ripple',amount:22,colorMode:'fixed',color:'#56d6ce',intensity:78},
    brasa:{title:'Brasa',shape:'circle',distortion:'sonar',amount:34,colorMode:'fixed',color:'#ff9962',intensity:60},
    flor:{title:'Flor noturna',shape:'petals',distortion:'fold',amount:24,colorMode:'fixed',color:'#c6a4ff',intensity:76},
    quieto:{title:'Traço suave',shape:'diamond',distortion:'none',amount:0,colorMode:'fixed',color:'#a6cad4',intensity:32}
  });
  for(const row of [...Object.values(labels),...Object.values(presets)])Object.freeze(row);
  function preset(key){
    if(!own(presets,key))fail('Modelo de aura desconhecido.');
    const {title,...style}=presets[key];return style;
  }
  function style(value){
    if(!only(value,['shape','distortion','amount','colorMode','color','intensity']))fail('Formato de aparência inválido.');
    const {shape,distortion,amount,colorMode,color,intensity}=value;
    if(![shape,distortion,colorMode,color].every(x=>typeof x==='string')||
       !own(labels.shape,shape)||!own(labels.distortion,distortion)||!own(labels.colorMode,colorMode)||
       !/^#[0-9a-f]{6}$/i.test(color))fail('Escolha formato, distorção e cor da lista.');
    const out={shape,distortion,amount:percent(amount),colorMode,color:color.toLowerCase(),intensity:percent(intensity)};
    return out;
  }
  function describe(sku){
    const item=C.bySku.get(sku),model=item&&lib.get(item.key);
    if(!item||!model)fail('Peça fora do catálogo ativo.');
    const mouths=model.mouths||[],audio=!!item.watts&&mouths.length>0;
    const aura=audio&&model.aura!==false;
    return {sku,key:item.key,role:item.role,kind:item.kind,name:model.name,price:item.price,
      night:item.night,rep:item.rep,watts:item.watts,circuit:item.circuit,output:item.output,
      bands:[...new Set(mouths.map(m=>m.band))],ports:mouths.length,aura,
      family:audio?(item.role==='sub'?'sub':'high'):null,
      reason:!audio?'Decoração sem emissor.':!aura?'Grade sem membrana. O som continua disponível.':''};
  }
  function catalog(model){
    if(!Array.isArray(model?.own)||model.own.length>C.MAX)fail('Acervo inválido.');
    const items=new Map();
    for(const u of model.own){
      const d=describe(u.sku);
      if(typeof u.id!=='string'||!/^unit:[a-z0-9-]+:[a-z0-9]{8,28}$/.test(u.id)||
         !u.id.startsWith('unit:'+u.sku+':')||items.has(u.id)||d.key!==u.key)fail('Identidade de peça inválida.');
      items.set(u.id,d);
    }
    return items;
  }
  // No record = native settings and no save migration. One immutable appearance per serial.
  function restore(value,model){
    if(value===undefined)return {format,byUnit:{}};
    if(!only(value,['format','byUnit'])||value.format!==format||!plain(value.byUnit)||
       Object.keys(value.byUnit).length>C.MAX)fail('Versão de aparência indisponível.');
    const items=catalog(model),out={},unique=new Set();
    for(const id of Object.keys(value.byUnit).sort()){
      const d=items.get(id);
      if(!d?.aura)fail(d?.reason||'Aparência sem peça no acervo.');
      const v=style(value.byUnit[id]);
      if(v.intensity>0)unique.add(JSON.stringify(v));
      out[id]=v;
    }
    if(unique.size>maxLooks)fail('Use até quatro estilos ativos por acervo.');
    return {format,byUnit:out};
  }
  function targets(model,id,scope='unit'){
    const items=catalog(model),s=model.state,p=s.placed[id],u=items.get(id);
    if(!u?.aura)fail(u?.reason||'Selecione uma caixa do acervo.');
    if(scope==='unit')return [id];
    if(!p)fail('Monte a peça para escolher o conjunto.');
    const peer=s.links?.[id],mirror=s.placed[peer];
    if(scope==='pair'){
      if(!mirror||s.links[peer]!==id||items.get(peer)?.sku!==u.sku||peer===id)fail('Par incompleto.');
      return [id,peer];
    }
    if(!['tower','band','stage'].includes(scope))fail('Grupo de caixas desconhecido.');
    return [...items].filter(([key,d])=>{
      const q=s.placed[key];
      return d.aura&&q&&(scope==='stage'||(scope==='band'?d.family===u.family:C.rootOf(q.bay)===C.rootOf(p.bay)));
    }).map(([key])=>key);
  }
  function edit(value,model,id,scope,next){
    const out=restore(value,model),ids=targets(model,id,scope);
    for(const key of ids)if(next===null)delete out.byUnit[key];else out.byUnit[key]=style(next);
    return restore(out,model);
  }
  // Build on edits / mapping revisions. No repeated DOM reads, per-frame storage, or light-rig overlay.
  function compile(value,model,idMap){
    const data=restore(value,model),items=catalog(model),styles=new Map(),mapped=new Map(),seen=new Set();
    if(!Array.isArray(idMap)||idMap.length>C.MAX)fail('Encaixes inválidos.');
    for(const [id,mid] of idMap){
      const d=items.get(id),rec=model.state.placed[id];
      if(!d||!rec||typeof mid!=='string'||!/^mapping:\d+$/.test(mid)||seen.has(id)||mapped.has(mid))
        fail('Encaixe sem peça ou repetido.');
      seen.add(id);
      if(!d.aura||!rec.on||model.state.off[d.circuit]){mapped.set(mid,null);continue;}
      const v=data.byUnit[id];
      if(!v){mapped.set(mid,undefined);continue;}
      if(!v.intensity){mapped.set(mid,null);continue;}
      const key=JSON.stringify(v);
      if(!styles.has(key)){
        const {intensity,...band}=v;
        const aura={enabled:true,sub:{...band},high:{...band}};
        const verified=VJ?.validateAura?VJ.validateAura(aura):aura;
        styles.set(key,Object.freeze({index:styles.size+1,intensity:intensity/100,aura:verified}));
      }
      mapped.set(mid,styles.get(key));
    }
    return Object.freeze({count:styles.size,
      // Only the origin PA is managed here. Defaults on other stages are untouched.
      frame:(live=true)=>(stage,mid)=>stage!=='stage1'?undefined:!live?null:mapped.get(mid)
    });
  }
  function live(op,playing){
    return !!(playing===true&&op&&Number.isFinite(op.fuelMl)&&op.fuelMl>0&&op.tripped===false&&!op.outcome&&
      Number.isFinite(op.demandWatts)&&op.demandWatts>=0&&Number.isFinite(op.generatorWatts)&&
      op.generatorWatts>0&&op.demandWatts<=op.generatorWatts);
  }
  return Object.freeze({describe,format,labels,presets,preset,restore,edit,targets,compile,live,maxLooks});
});

(function (root) {
  'use strict';
  const localStage=root.PVT_RAVE_STANDARD_HOST.stage;
  const MAP_ID=localStage?.entry.mapId??'map-rave-primeira-noite', BOSQUE=root.PVT_RAVE_BOSQUE;
  const SITE=root.PVT_RAVE_SITE, PLACE=root.PVT_RAVE_PLACE, NIGHTS=root.PVT_RAVE_NIGHTS;
  const WORK=root.PVT_RAVE_WORKSHOP, CAT=root.PVT_RAVE_CATALOG, REP=root.PVT_RAVE_REPUTATION;
  const BUSINESS=root.PVT_RAVE_BUSINESS,ACOUSTICS=root.PVT_RAVE_ACUSTICA,TOWERS=root.PVT_RAVE_TORRES;
  let catalogModel=null,catalogPreview=null,recipePreview=null;
  let started=false,managing=false,uiVersion=0;
  const START_WATTS=BUSINESS.generators[0].watts, START_FUEL_ML=23000, NIGHT_MS=BUSINESS.options.nightMs;
  // Ledger ids must not repeat after a page reload. The ledger itself survives reloads.
  const BOOT_EPOCH = (root.crypto?.randomUUID?.().replace(/-/g, '') ||
    (Date.now().toString(36) + Math.random().toString(36).slice(2))).slice(0, 24);
  const SESSION_ID = 'night-' + BOOT_EPOCH;
  const CAMPAIGN = root.PVT_RAVE_CAMPAIGN;
  const ARCHIVE = root.PVT_RAVE_CAMPAIGN_LEDGER;
  const FX=root.PVT_RAVE_SOUND;
  let traffic=null,trafficRows=[],town=null,townRows=[],townVisible=[],fishVisible=[],townTime=0,townStep=0,townAtlasOffset=-1,psyAtlasIndex=-1;
  let observerWorld=null,observerOwner=null;
  root.PVT_RAVE_OBSERVER_ROWS=()=>observerWorld?.rows()??[];
  const townBodies=new Map(),dialogue=root.PVT_RAVE_DIALOGOS?.create();let lastTownTalk=null,townHour=22;
  const SHOW=root.PVT_RAVE_LIGHT_CUE;let showCue=null;
  const TY=root.PVT_RAVE_TYCOON, SERVICES=root.PVT_RAVE_SERVICES, DEPOT=root.PVT_RAVE_DEPOT;
  const CAMP=root.PVT_RAVE_CAMPING;
  const params = new URLSearchParams(root.location.search);
  const SLOT_RUNTIME=root.PVT_RAVE_CAMPAIGN_RUNTIME;
  const MENU_ONLY=SLOT_RUNTIME?.menu===true;
  // URL identifies an old standalone slot only. New venues earn their
  // round-the-clock operation through one durable receipt in their own ledger.
  const LEGACY_FESTIVAL=SLOT_RUNTIME.festival,PERIOD=LEGACY_FESTIVAL?TY.PERIOD:TY.CYCLE;
  let FESTIVAL=LEGACY_FESTIVAL,slotNavigation=false,slotCache=null;
  const licensed=()=>paid(TY.permit.kind,TY.permit.price,TY.permit.id);
  const campsiteMap=()=>!MENU_ONLY&&!LEGACY_FESTIVAL&&!localStage&&MAP_ID==='map-rave-primeira-noite'&&!!run?.build;
  const operatingOptions=()=>({...BUSINESS.options,market:true,...(FESTIVAL?{festival:true,nightMs:PERIOD}:{})});
  const viewCampaign=(op)=>FESTIVAL?{...campaign,night:Math.min(1000000,
    (LEGACY_FESTIVAL?1:campaign?.night||1)+Math.floor((op?.elapsedMs??operations?.snapshot?.().elapsedMs??0)/PERIOD))}:campaign;
  const inDay=()=>!!run?.day;
  const displayOp=op=>!inDay()?op:{...op,phase:{...op.phase,id:'setup',label:'Montagem',
    clock:TY.dayClock(run.day.ms),daylight:true,closed:true}};
  const activeMode = root.location.hostname === '127.0.0.1' &&
    (['8782', '18782'].includes(root.location.port) || (root.location.port==='19797'&&typeof root.PVT_RAVE_DESKTOP?.finishExit==='function')) &&
    root.location.pathname === '/adm.html' &&
    params.get('map') === MAP_ID &&
    params.get('template') === (localStage?.entry.templateId??'bosque-aurora');
  if(localStage&&!activeMode)throw Error('O mapa da sessão não coincide com o endereço.');
  if (!activeMode) return;
  // The start screen is a separate menu-only document. Exhibition props are never
  // imported into Mapping, inventoried, connected to a deck, or written to a slot.
  let menuBackdrop=null;
  if(MENU_ONLY)try{menuBackdrop=makeMenuBackdrop(Math.floor(Math.random()*5));}catch(_){/* Optional exhibition fallback. */}
  if(menuBackdrop?.show){
    const show=menuBackdrop.show,native=root.PVT_RAVE_SET,lights=root.TAISKAR_PVT_LIGHTS;
    root.PVT_RAVE_SET=Object.freeze({...native,assemble(floor,state){
      const scene=native.assemble(floor,state);
      if(menuBackdrop?.show===show)show.decorate(scene,floor);
      return scene;
    }});
    if(lights?.beams)root.TAISKAR_PVT_LIGHTS=Object.freeze({...lights,beams(){
      const prior=lights.beams();
      return menuBackdrop?.show===show?prior.concat(show.rays):prior;
    }});
  }
  function makeMenuBackdrop(index){
    if(!index)return null; // Original opening: no replacement geometry or additional loads.
    const [stage,art]=[null,['stage','aster'],['temple','vitral'],['scar','silk'],['recife','silk']][index];
    const rig={stage,art},space=WORK.stages[stage],rows=[];
    const add=(key,x,y,z,scale=1,heading=0)=>{
      const spec=root.PVT_SPEAKER_CATALOG.get(key);
      if(!spec?.bounds)throw Error('Modelo de exposição indisponível: '+key);
      rows.push({id:'rave:foyer:'+rows.length,key,x,y,z,scale,heading,bounds:spec.bounds,stage:'none',animation:'off',tint:[1.24,1.22,1.29]});
    };
    const native=WORK.plan({format:'PVT_MAPPING/1',serial:5,added:[],patches:{}},rig,undefined,true).profile;
    for(const o of native.added)add(o.key,o.x,o.y,o.z,native.patches[o.id].scale);
    // Positions follow the physical dimension of each native cabinet. Each array
    // rests on a sub deck; suspended boxes are not faked by floating a mesh.
    let floorReady=false;
    const pa=(name,x,y,z,scale=1,heading=0)=>add('pvt_spk_'+name,-59+x,y,z,scale,heading);
    const grounded=[];
    const stack=(x,z,heading,units)=>{
      const i=rows.length;let rise=0;
      for(const [name,scale=1] of units){
        const bounds=root.PVT_SPEAKER_CATALOG.get('pvt_spk_'+name).bounds;
        pa(name,x,rise-bounds[0][1]*scale,z,scale,heading);
        rise+=(bounds[1][1]-bounds[0][1])*scale;
      }
      grounded.push([i,rows.length,-59+x,z]);
    };
    for(const side of [-1,1]){
      if(index===1){ // Duplo Pórtico: compact copper two-way horn desks.
        stack(side*4.8,-2.5,-side*.105,[['sub_garganta_dupla',1.13],['dueto_cobre',1.08]]);
      }else if(index===2){ // Templo: stereo ground-stacked arrays & separate centre bass.
        stack(side*5.7,-7.8,-side*.065,[['sub_reflex_duplo',1.2],['array_seis',1.08]]);
        stack(side*1.03,-6.95,0,[['sub_profundo',1.1]]);
      }else if(index===3){ // Cicatriz: twin block of bass supporting a scarlet horn cluster.
        const cx=side*7.23;
        for(const d of [-.52,.52])stack(cx+d,-6.6,-side*.065,[['sub_scoop',1.13]]);
        stack(cx,-6.6,-side*.065,[['triade_rubi',1.02]]);rows.at(-1).y+=1.18*1.13;
      }else{ // Recife: four slim columns and a wide six-bin bass arc around the shell.
        stack(side*8.45,-8.2,-side*.15,[['sub_reflex_18',1.24],['coluna_oito',1.24]]);
        stack(side*5.6,-5.8,-side*.07,[['sub_reflex_18',1.09],['coluna_oito',1.09]]);
        for(let i=0;i<3;i++)stack(side*(.87+i*1.62),-6.3-i*.22,-side*i*.06,[['sub_labirinto']]);
      }
    }
    const keys=[...new Set(rows.map(o=>o.key))],ids=new Set(['mapping:3','mapping:4','mapping:6','mapping:7']);
    const lot={...WORK.plots[0],back:space.back-2.25,...(index===4?{left:-75,right:-42}:{})};
    return {keys,rig,space,lot,fence:SITE.perimeter(lot),show:foyerShow(index),rows,props(input,floor){
      if(!floorReady){for(const [a,b,x,z] of grounded){const h=floor(x,z);for(let j=a;j<b;j++)rows[j].y+=h;}floorReady=true;}
      return input.filter(o=>!ids.has(o.id)&&!o.id?.startsWith('rave:set:')).concat(rows);
    }};
  }
  // These two pre-built shows decorate the menu only. Native mesh passes draw the
  // stretched canvas, fasteners and contact pools. The beam renderer gets fixed
  // rays from visibly mounted fixtures; it does not receive a playing track.
  function foyerShow(index){
    if(index!==2&&index!==4)return null;
    const temple=index===2;
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),shift=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
    const rays=[];let marks=[],pins;
    const lit=temple?[[.27,.91,.66],[.48,.53,1]]:[[.31,.67,1],[.75,.36,.97]];
    const hex=temple?['74ffd5','868dff']:['59bcfa','b97df5'];
    function aim(floor){
      if(rays.length)return;
      if(temple){
        pins=[[-62.9,6.99,-8.02],[-55.1,6.99,-8.02]];
        marks=[[[-61.1,2.7],[-58.4,.7],[-54.1,-1.4]],[[-63.45,-1.1],[-60.4,.85],[-56.7,2.5]]];
      }else{
        pins=[[-65.35,7.15,-8.65],[-52.65,7.15,-8.65]];
        marks=[[[-64.2,1.9],[-61.2,.95],[-57.25,-.4],[-54,-1.1]],[[-63.5,-.8],[-60.25,-.1],[-56.9,1.3],[-53.7,2.3]]];
      }
      for(let i=0;i<2;i++)for(const [x,z] of marks[i]){
        const end=[x,floor(x,z)+.045,z];
        rays.push({stage:'rave:foyer',start:shift(pins[i],0,0,.112),end,color:lit[i],power:temple?.94:.91,style:'sheet',endColor:hex[i]});
      }
    }
    function decorate(b,floor){
      aim(floor);
      const {box,rod,cable,face}=b;
      const feet=(p,material)=>{
        const [x,,z]=p,y=floor(x,z);
        rod([x,y-.035,z],p,.067,material,15,9,.044);
        box(x,y+.015,z,.34,.065,.34,'3c474b',15);
        for(const a of [-.114,.114])for(const d of [-.114,.114]){
          rod([x+a,y+.052,z+d],[x+a,y+.10,z+d],.019,'7e8c90',15,5);
        }
        rod(shift(p,0,-.16,0),shift(p,0,-.035,0),.090,'6d7479',15,10);
      };
      const spot=(p,r,col,intensity)=>{
        const [x,y,z]=p;
        face([x-r,y,z+r],[x+r,y,z+r],[x+r,y,z-r],[x-r,y,z-r],col,20,intensity);
      };
      function lamp(p,col,r=.047){
        rod(shift(p,0,-.045,0),shift(p,0,.045,0),r,col,8,9,r*.78);
        face(p,p,p,p,col,20,.30,null,null,r*3.7);
      }
      function guy(p,anchor,col){
        const [x,z]=anchor,y=floor(x,z);
        rod([x,y-.01,z],[x,y+.18,z],.040,'4d625f',15,7);
        cable(p,[x,y+.17,z],.032,.012,col,8);
      }
      const edges=([a,c,d,e],tone)=>{
        for(const [p,q] of [[a,c],[c,d],[d,e],[e,a]])cable(p,q,.07,.026,tone,10);
      };
      function ribbon(a,c,d,e,muted,lit,sag){
        const fn=(u,v)=>{
          const p=mix(mix(a,c,u),mix(e,d,u),v);
          return shift(p,0,-sag*(.66*Math.sin(Math.PI*u)+.34*Math.sin(Math.PI*v)),0);
        };
        for(let x=0;x<26;x++)for(let y=0;y<12;y++){
          const u=x/26,v=y/12,f=(x+.5)/26,g=(y+.5)/12;
          const arch=Math.abs((f-.5)*2),seam=(1-Math.min(f,1-f,g,1-g)*11);
          const grain=.090*Math.sin(x*1.7+y*.91)+.032*Math.cos(y*4.8-x*2.3);
          const motif=.063*Math.pow(Math.abs(Math.cos(6.3*(g+arch*.48))),6);
          const shine=Math.min(.88,Math.max(.05,.29+.27*seam+grain+motif));
          face(fn(u,v),fn(u+1/26,v),fn(u+1/26,v+1/12),fn(u,v+1/12),mix(muted,lit,shine),8);
        }
      }
      const hx=temple?'e7b879':'96e7ea';
      if(temple){
        // Roof across the dance floor. Four guyed masts stand past the stereo
        // stacks, leaving the whole front open under a suspended centre ridge.
        const a=[-66.05,9.44,-5.7],c=[-51.95,9.44,-5.7];
        const l=[-66.74,9.20,-.93],r=[-51.26,9.20,-.93];
        const top=[-59,11.95,-5.66],front=[-59,11.25,-.8];
        for(const [p,sg,dz] of [[a,-1,-.5],[c,1,-.5],[l,-1,.92],[r,1,.92]]){
          feet(p,'5b7274');guy(p,[p[0]+sg*1.7,p[2]+dz],'527b88');
        }
        for(const [u,t,v] of [[a,top,c],[l,front,r]]){
          rod(u,t,.035,'6b7b75',15,8);rod(t,v,.035,'6b7b75',15,8);
          cable(u,v,.44,.024,'3f5460',16);
        }
        rod(top,front,.062,'4e6570',15,11);
        const seams=[[a,top,front,l],[top,c,r,front]];
        for(const [j,q] of seams.entries()){
          ribbon(...q,j===0?[.085,.211,.213]:[.135,.115,.243],j===0?[.22,.43,.45]:[.34,.30,.46],.53);
          edges(q,j===0?'75bac4':'a38acb');
          const span=cable(q[2],q[3],.32,.025,'485968',14);
          for(let i=1;i<6;i++)lamp(span(i/6),i%3===0?'bc99f2':'93f1df',.040);
        }
      }else{
        // Wave wings, separated down the longitudinal axis so the Recife
        // sculpture is visible. Low side posts stay outside the bass arc.
        for(const k of [-1,1]){
          const loc=(u,y,z)=>[-59+k*u,y,z];
          const a=loc(10.65,6.83,-5.5),t=loc(6.93,8.40,-3.8),v=loc(7.64,8.20,3.32),d=loc(13.03,6.32,4.98);
          const rim=loc(12.18,6.43,-.4),inner=loc(6.845,7.89,-.05);
          for(const p of [a,t,v,d,rim])feet(p,'485f74');
          guy(a,[a[0]+1.56*k,a[2]-.75],'657087');
          guy(d,[d[0]+1.65*k,d[2]+1.25],'657087');
          guy(rim,[rim[0]+1.30*k,rim[2]],'586b80');
          const canopies=[[a,t,inner,rim],[rim,inner,v,d]];
          for(const [j,q] of canopies.entries()){
            ribbon(...q,j?[.071,.133,.204]:[.083,.137,.192],k>0?[.27,.48,.55]:[.34,.29,.47],.54);
            edges(q,k>0?'75b3cb':'a886ba');
            cable(mix(q[0],q[1],.10),mix(q[3],q[2],.14),.35,.017,'567a8a',14);
          }
          for(const [u,w] of [[a,rim],[rim,d]]){
            const strand=cable(u,w,.32,.022,'4c6170',12);
            for(let j=1;j<7;j++)lamp(strand(j/7),j%3?'8ecbfa':'d791e8');
          }
        }
      }
      for(let i=0;i<pins.length;i++){
        const p=pins[i],[x,y,z]=p;
        const bracketTop=shift(p,0,temple?.23:.25,-.36);
        if(!temple){
          const [u,v,w]=bracketTop,h=floor(u,w);
          box(u,h,w,.58,.12,.59,'242f3d',15);
          for(const a of [-.12,.12])for(const d of [-.122,.122])
            rod([u+a,h+.06,w+d],[u+a,v,w+d],.027,'4d5f6f',15,8);
          for(let t=h+.15;t+.34<v;t+=.34)for(const d of [-.122,.122])
            rod([u-.12,t,w+d],[u+.12,t+.34,w+d],.012,'62717d',15,6);
        }
        rod(bracketTop,shift(p,0,.06,-.10),.045,'4b535e',15,9);
        box(x,y-.105,z-.122,.34,.23,.34,'3c4551',15);
        rod(shift(p,0,.01,-.025),shift(p,0,0,.105),.067,hex[i],8,12,.047);
        const lens=shift(p,0,0,.112);
        face(lens,lens,lens,lens,hex[i],20,.66,null,null,.22);
      }
      for(const q of rays){
        const p=q.end,col=q.endColor;
        spot(p,.13,col,.43);spot(p,.48,col,.19);spot(p,.94,col,.07);
      }
      // Flush low marker lamps with warm pools suggest a made path without an
      // animated crowd or any other simulation. They leave the menu side dark.
      for(let j=0;j<5;j++){
        const x=temple?-51.75-.46*j:-50.65-.41*j,z=4+j*.71,y=floor(x,z);
        if(!Number.isFinite(y))continue;
        const p=[x,y+.23,z];
        rod([x,y,z],p,.039,'4a5260',15,8);
        lamp(p,hx,.052);spot([x,y+.018,z],.76,hx,.14);
      }
    }
    return {rays,decorate,aim,frame(view){ if(view?.camera) return {...view,camera:{...view.camera,fov:temple?49:47}};return view; }};
  }
  // Know the derived PA stage ID before the native map cache is loaded.
  // Ownership and playlists are still loaded and enabled by the Rave ledger.
  if (!MENU_ONLY && SLOT_RUNTIME?.invalid===false) BOSQUE.register();
  const TENT=root.PVT_RAVE_TENDAS;
  TENT.register(); // Alias is scoped to this mod page, before its Mapping hydrates.
  patchCatalogSave();


  const WBN=root.PVT_RAVE_WORKBENCH,BUILD=root.PVT_RAVE_BUILD;
  const installed=id=>!run?.build||!!run.build.pads[id];
  const complete=()=>BUILD.ready(run?.build);
  const spendable=()=>ledger.availableCash?.()??ledger.snapshot().cash;
 const moneyView=()=>({...ledger.snapshot(),cash:spendable()});
 const funds=()=>spendable()-(run.build?BUILD.reserve(paid):0);
  let openingStoryPending = false;
  const STORY = root.PVT_RAVE_STORY;
  const story = !MENU_ONLY && !LEGACY_FESTIVAL && MAP_ID === 'map-rave-primeira-noite' ? STORY?.create({
    slot: SLOT_RUNTIME.selected,
    canShow() {
      const op = operations?.snapshot();
      return writer?.play?.mode !== 'sandbox' && !!run?.build && !!op && !op.outcome && !cashFailure && started && mayOperate() &&
        !appPaused && !transitionBusy && !slotNavigation && !venueInstallBusy && !audioBusy &&
        !closingPage && !root.document.hidden && !root.PVT_RAVE_FILM_LIVE?.active?.() &&
        !root.PVT_RAVE_SESSION?.frozen?.() && !criticalPhase(op);
    },
    mount: options => root.PVT_RAVE_STORY_UI?.mount(options)
  }) : null;
    const MYTH=root.PVT_RAVE_MITOS;
  let mythRows=[],mythPages=-1,mythHandle=null,mythClock=0,mythBeach=false,mythBeachView=null;
  const mythEligible=()=>!!MYTH&&standardEnabled()&&authoredOriginMap()&&!!campaign&&!!run?.build;
  function mythFacts(op){
    const parts=String(op.phase.clock).split(':').map(Number);
    return {n:viewCampaign(op).night,m:parts[0]*60+parts[1],day:inDay()};
  }
  function mysticSave(old,n,city){
    if(!writer?.owns()||transitionBusy||closingPage||slotNavigation||cashFailure)return false;
    const prior=campaign;
    try{run.myth=n;if(city){campaign={...campaign,frontier:city};}storeEnvelope('auto');dirty=false;return true;}
    catch(error){run.myth=old;campaign=prior;failCash('Não foi possível guardar o encontro. A partida continua aberta. '+error.message);return false;}
  }
  function activateBeach(op){
    mythBeach=false;mythBeachView=null;
    if(!run.myth?.said||!licensed()||!standardEnabled())return;
    const c=currentFrontierFacts(op);
    if(campaign.frontier?.city?.status!=='active'){
      const base=campaign.frontier||frontier.create(campaign.id);
      const proposal=base.city?.status==='invited'?base:frontier.speak(base,c,{role:'mayor',authorized:true,channel:'village'});
      const next=frontier.accept(proposal,c,'roda');
      if(next.city?.status==='active')mysticSave(run.myth,run.myth,next);
    }
    const city=campaign.frontier?.city;
    const state=city?.status==='active'?frontier.beach(campaign.frontier,c):null;
    if(state?.active){
      mythBeach=true;
      mythBeachView={at:c.at,since:city.since,seed:c.campaignId,cycle:TY.CYCLE,program:state.program,
        previous:city.pending?.at<=c.at?city.program:null,switchAt:city.pending?.at??0};
    }
  }
  function mythSession(id,t){
    if(mythHandle||!actor||managing||uiFocus||appPaused||cashFailure||closingPage||slotNavigation||transitionBusy||
      audioBusy||venueInstallBusy||root.document.hidden||root.PVT_RAVE_SESSION?.frozen?.()||root.PVT_RAVE_FILM_LIVE?.active?.()||
      root.PVT_MAPPING?.inTransaction?.()||!mayOperate()||root.document.querySelector('.rave-story-overlay'))return;
    const pin={campaign:campaign.id,slot:SLOT_RUNTIME.selected,generation,id,t};
    const lines=id==='praca'&&!licensed()?[...MYTH.scripts[id],{...MYTH.scripts.praca[2],text:'A prefeitura banca a roda. Quando sair o Alvará de Festival, a gente monta tudo na praia.'}]:MYTH.scripts[id];
    const out=root.PVT_RAVE_STORY_UI?.mount({ lines,onClose(reason){
      mythHandle=null;
      if(reason!=='complete'&&reason!=='skip'||!writer?.owns()||pin.campaign!==campaign?.id||pin.slot!==SLOT_RUNTIME.selected||pin.generation!==generation)return;
      const old=run.myth,next=MYTH.next(old,pin.t,id);if(old===next)return;
      if(mysticSave(old,next)){mythClock=0;mythRows=[];townStep=0;}
    }});
    if(out)mythHandle=out;
  }
  function mythRowsAt(place,time,center,reduced,rows,anchors){
    const sample=MYTH.positions(place,time,center,reduced,anchors);
    for(let i=0;i<sample.length;i++){
      const a=sample[i],id=MYTH.ids[i]||'prefeito',spec=MYTH.appearance[i];
      if(!spec&&!MYTH.mayorAtlas)continue;
      const row=rows[i]??(rows[i]={id:'mito:'+id,order:2100+i,town:true,
        atlas:mythPages+(spec?0:1),frameSet:spec?id:undefined,
        height:spec?.height??MYTH.mayorAtlas.worldHeight,mythWidth:spec?.width,
        rate:i===3?0:3,energy:.24,uv:.13,light:[.45,.44,.40],target:[.45,.44,.40]});
      const floor=scene.floor(a.x,a.z);
      const lift=spec ? .025-(1-spec.foot)*spec.height : .05;
      Object.assign(row,{x:a.x,z:a.z,y:floor+lift,
        heading:a.h,poseTown:a.pose,phase:time*.0046+i*2.09,mythMotion:a.move,
        mythDancing:place!=='vila',shadow:place==='vila'});
    }
    return rows;
  }
  let mythTarget=null,mythDancing=null,mythStatic=[],mythRoute=null;
  function mythDanceArea(place){
    const version=root.PVT_MAPPING?.effectiveVersion?.();
    if(mythRoute?.place===place&&mythRoute.layout===layout&&mythRoute.version===version&&mythRoute.scene===scene)return mythRoute;
    const previous=mythRoute?.place===place&&mythRoute.scene===scene?mythRoute.center:null;
    let anchors=previous?mythRoute.anchors:null;
    let center=place==='mata'?MYTH.ft:null;
    if(place==='rave'){
      if(previous&&(anchors?MYTH.compactDanceSafe(anchors,layout,scene):MYTH.danceSafe(previous,layout,scene))){
        center=previous;
      }else{
        center=MYTH.pickDance(layout,scene);
        anchors=center?null:MYTH.pickCompactDance(layout,scene);
        if(anchors)center=[0,1].map(i=>(anchors[0][i]+anchors[1][i]+anchors[2][i])/3);
      }
    }
    const mesh=center?(center===previous?mythRoute.mesh:MYTH.auraMesh(center,scene.floor.bind(scene))):null;
    mythRoute={place,layout,version,scene,center,anchors,mesh};
    return mythRoute;
  }
  function mythDancers(dt,reduced,wanted){
    let state=mythDancing;
    if(state){
      const area=mythDanceArea(state.place);
      if(area.center!==state.center)state=mythDancing=null;
    }
    if(!state&&wanted){
      const {center,mesh}=mythDanceArea(wanted);
      if(center){
        state=mythDancing={place:wanted,center,time:0,fade:0,rows:[],
          aura:{center,ground:scene.floor(...center),mesh}};
      }
    }
    if(!state){MYTH.setAura(null);return null;}
    state.fade=Math.max(0,Math.min(MYTH.fadeMs,state.fade+(state.place===wanted?dt:-dt)));
    if(state.fade<=0){
      if(state.place!==wanted)mythDancing=null;
      MYTH.setAura(null);
      return null;
    }
    state.time+=dt;
    const alpha=MYTH.smooth(0,MYTH.fadeMs,state.fade);
    mythRowsAt(state.place,state.time,state.center,reduced,state.rows,mythRoute.anchors);
    let dx=0,dz=0;
    for(const row of state.rows){row.mythEther=alpha;dx+=row.x;dz+=row.z;}
    Object.assign(state.aura,{alpha,dx:.54*(dx/3-state.center[0]),dz:.54*(dz/3-state.center[1]),
      still:reduced,time:reduced?0:state.time*.001});
    MYTH.setAura(state.aura);
    return state.rows;
  }
  function mythStep(dt,op){
    if(!mythEligible()||!actor||!scene||!started||townAtlasOffset<0||mythPages<0){
      mythRows=[];mythStatic=[];mythClock=0;mythTarget=mythDancing=mythRoute=null;
      MYTH?.setAura(null);mythBeach=false;mythBeachView=null;return;
    }
    mythClock-=dt;
    const check=mythClock<=0;
    if(check){
      mythClock=90;
      const t=mythFacts(op),raw=MYTH.read(run.myth),v=MYTH.view(raw,t);
      if(v.place==='vila'&&!raw.city){const n=MYTH.next(raw,t,'fixar');mysticSave(run.myth,n);}
      mythTarget={t,v};
      activateBeach(op);
    }
    // The phase check stays coarse. The three existing rows and their effect
    // move together between checks, without rebuilding the crowd every frame.
    if(!mythTarget)return;
    const {t,v}=mythTarget;
    const reduced=root.PVT_RAVE_GRAPHICS?.settings?.()?.motion==='still';
    const wanted=v.place==='mata'||v.place==='rave'?v.place:null;
    const dancers=(wanted||mythDancing)?mythDancers(dt,reduced,wanted):null;
    if(!check){mythRows=dancers||mythStatic;return;}
    const out=v.place==='vila'&&!dancers?mythRowsAt('vila',townTime,null,reduced,[]):[];
    const nearby=!!v.scene&&v.place===(dancers?mythDancing.place:'vila')&&
      (dancers||out).some(q=>Math.hypot(q.x-actor.state.x,q.z-actor.state.z)<3.15&&clearTalkPath(q));
    mythStatic=out;
    mythRows=dancers||out;
    if(nearby&&!op.outcome&&!criticalPhase(op))mythSession(v.scene,t);
  }
  const planFor=(rig=run.rig,lot=WORK.plot(paid),build=run.build)=>build?
    BUILD.plan(build,rig,lot,scene.floor,null,id=>serviceTiers(id).wc):TENT.cover(SITE.fixed(WORK.layout(rig,lot),serviceTiers('wc').wc),TENT.resolve(run.canopyModel,paid));
  function mappingPlan(source,rig=run.rig,build=run.build){
    const physical=planFor(rig,WORK.plot(paid),build);
    const plan=WORK.plan(CAT.strip(source),rig,physical.site.frames);
    const mounted=!build||!!build.pads.stage;
    const model=readCatalog();
    const extras=mounted?WBN.mapRows(plan.profile,model,workEnv(plan.profile,rig,physical)):
      {profile:plan.profile,rows:[],idMap:[]};
    const tent=build?physical.tent:TENT.resolve(run.canopyModel,paid);
    const profile=TENT.prepare(extras.profile,scene.floor,tent,physical);
    return {plan,physical,extras,tent,profile};
  }
  function locateSound(){
    const stages=root.PVT_STAGES,f=layout?.site.frames;
    if(!f||!stages?.exportProfile)return;
    const db=stages.exportProfile();
    let changed=false;
    for(const [id,a,target] of [['stage1',f.stage,{x:-59,z:layout.space.z}],[BOSQUE.id,f.bosque,BOSQUE.sound]]){
      if(!a)continue;
      const row=db.stages.find(o=>o.id===id),pos=a.point(target);
      if(!row)continue;
      if(row.soundX===pos.x&&row.soundZ===pos.z&&row.heading===a.yaw)continue;
      const cabin=id===BOSQUE.id?a.point(BOSQUE.at):pos;
      Object.assign(row,{x:cabin.x,z:cabin.z,soundX:pos.x,soundZ:pos.z,heading:a.yaw});
      changed=true;
    }
    if(changed)stages.importProfile(db);
  }
  function officeMap(){
    const map=root.PVT_MAPS.current()?.id;
    return map===MAP_ID&&map===root.PVT_RAVE_STANDARD_HOST?.here?.mapId?map:null;
  }
  const officeGrants=()=>root.PVT_RAVE_OFFICE_GRANTS?.source(officeMap());
  const officeDelivered=f=>Object.values(f?.forest??{}).some(x=>x?.grant?.delivery==="inventory");
  function officeScope(next=false){
    const stamp=campaign,lease=writer,epoch=generation,map=officeMap();
    return {Campaign:CAMPAIGN,Ledger:root.PVT_RAVE_LEDGER,Work:WORK,Build:BUILD,Catalog:CAT,
      mapId:map,legacy:LEGACY_FESTIVAL,purchasesOnly:CAT.purchases,
      verified(p){
        const c=p?.campaign;
        if(!map||officeMap()!==map||MENU_ONLY||SLOT_RUNTIME.invalid||!lease?.owns()||lease!==writer||epoch!==generation||
           c?.id!==stamp?.id||c?.night!==stamp?.night||
           c?.revision!==stamp?.revision&&(!next||c?.revision!==stamp?.revision+1))return false;
        const modes=root.PVT_RAVE_PLAY_MODES,play=modes.of(p);
        if(!modes.same(play,lease.play??null)||play&&play.mapId!==map)return false;
        ARCHIVE.totals(p);return true;
      }};
  }
  function officeProjection(profile){
    if(!officeDelivered(profile.campaign.frontier))return undefined;
    const rules=officeGrants();
    if(!rules)throw Error('Leitor de concessões da etapa indisponível; partida preservada.');
    return rules.forOffice(profile,officeScope());
  }
  function profileCatalog(profile,state=profile.run.catalog){
    return WBN.inspect(profile.ledger.receipts,state,officeProjection(profile));
  }

  const paApi=root.RaveAuraPreview(CAT,root.PVT_SPEAKER_CATALOG,root.TAISKAR_PVT_VJ);
  let paCache;
  const paDark=(stage)=>stage==='stage1'?null:undefined;
  function paLook(id,scope='unit'){
    try{
      const model=catalogModel,targets=paApi.targets(model,id,scope);
      const data=paApi.restore(run.paLook,model);
      return {ok:true,targets,presets:paApi.presets,labels:paApi.labels,value:data.byUnit[id]||null,limit:paApi.maxLooks};
    }catch(e){return {ok:false,reason:e.message};}
  }
  function paEdit(id,scope,next){
    if(!shopValid()||catalogPreview||recipePreview||root.PVT_MAPPING.inTransaction())
      return {ok:false,reason:'Conclua a montagem para ajustar a aura.'};
    const prior=run.paLook;
    try{
      const updated=paApi.edit(prior,catalogModel,id,scope,next);
      const value=Object.keys(updated.byUnit).length?updated:undefined;
      if(JSON.stringify(prior)===JSON.stringify(value))return {ok:true,changed:false};
      if(value)run.paLook=value;else delete run.paLook;
      storeEnvelope();
      paCache=null;
      return {ok:true,changed:true};
    }catch(e){
      if(prior===undefined)delete run.paLook;else run.paLook=prior;
      paCache=null;
      return {ok:false,reason:e.message};
    }
  }
  root.RAVE_PA_BATCH=()=>{
    if(!started||!scene||!operations||!catalogModel)return undefined;
    if(!run.paLook)return undefined;
    if(!audioLive())return paDark;
    const map=root.PVT_MAPPING,version=map.acousticVersion();
    if(paCache?.model===catalogModel&&paCache.raw===run.paLook&&paCache.version===version)
      return paCache.find;
    try{
      const ids=map.list().filter(o=>o.stage==='stage1'&&isCatalogProp(o))
        .map(o=>[o.customName.slice(CAT.marker.length),o.id]);
      const find=paApi.compile(run.paLook,catalogModel,ids).frame(true);
      paCache={model:catalogModel,raw:run.paLook,version,find};
      return find;
    }catch{
      // Unknown optional data stays intact. Show the native appearance until a compatible editor is present.
      paCache={model:catalogModel,raw:run.paLook,version,find:undefined};
      return undefined;
    }
  };
  function readCatalog(state=run.catalog){
    return !officeDelivered(campaign?.frontier)?WBN.inspect(ledger?.receipts?.()||[],state):
      profileCatalog(currentEnvelope(),state);
  }
  function isCatalogProp(o){return !!o?.customName?.startsWith(CAT.marker);}
  function spec(){return root.PVT_SPEAKER_CATALOG;}
  function stageAxis(profile,rig=run.rig){
    if(profile){
      const key=WORK.parts[rig?.stage||'deck']?.key;
      const raw=profile.added.find(x=>x.id==='mapping:3'&&rig?.stage==='deck')||
        profile.added.find(x=>x.key===key&&profile.patches[x.id]?.stage==='stage1'&&!profile.patches[x.id]?.hidden);
      if(raw)return {...raw,heading:profile.patches[raw.id]?.heading??0,scale:profile.patches[raw.id]?.scale??1};
    }
    return actualStage()||root.PVT_MAPPING.get('mapping:3');
  }
  function workEnv(profile,rig=run.rig,physical=null){
    const stage=stageAxis(profile,rig),floor=(x,z)=>scene.floor(x,z);
    const plan=physical||planFor(rig);
    const at=plan.site.frames?.stage;
    const centre=at?at.pose({x:-59,z:plan.space.z,y:2.3,key:WORK.parts[rig.stage].key,scale:plan.space.scale}):stage;
    return {layout:plan.build?plan:undefined,lib:spec(),basis:WBN.frame(centre,floor),space:plan.space,lotTier:plan.lot.tier,floor,model:catalogModel,blocked(g){
      // These two authored bays sit on prescribed supports inside the stage.
      if(['booth','decor'].includes(g.b.zone))return false;
      const corners=g.corners, tests=[g.p,...corners,...corners.map((p,i)=>{
        const q=corners[(i+1)%4];return {x:(p.x+q.x)*.5,z:(p.z+q.z)*.5};
      })];
      return tests.some(p=>SITE.collides(p.x,p.z,.035,plan,0,false)||
        ((at?at.local(p.x,p.z).z:p.z)>plan.space.front+1.98&&g.b.zone!=='fill'));
    }};
  }
  function planExtras(profile,model=readCatalog(),rig=run.rig){return WBN.mapRows(profile,model,workEnv(profile,rig));}

  function validateExtras(map,plan){
    for(const [uid,id] of plan.idMap){
      const row=map.get(id), want=plan.rows.find(o=>o.id===uid);
      if(row?.key!==want?.key||row?.customName!==CAT.marker+uid||row?.enabled!==want?.enabled)
        throw Error('O motor não confirmou uma unidade instalada.');
    }
  }
  function mainPowerAvailable(op){
    return !!(op&&op.fuelMl>0&&!op.tripped&&!op.outcome&&kit.sound&&op.demandWatts<=op.generatorWatts);
  }
  function mediaInMotion(d){
    // A native track can already be running while its play() promise is pending.
    return d?.isPlaying?.()===true||d?.playbackState?.()?.paused===false;
  }
  function pauseOnTrip(op=operations?.snapshot?.()){
    if(mainPowerAvailable(op)||!(playArmed||mainStartPending||mediaInMotion(deck)))return false;
    transportIntent++;mainStartPending=false;playArmed=false;deck?.pause?.();showCue?.sync();
    return true;
  }
  function failCash(message){
    cashFailure=message;venuePauseLocked=true;modeLastAt=0;
    transportIntent++;mainStartPending=false;playArmed=false;
    pausedPlayback=null;interruptedMusic=false;
    try{deck?.pause?.();}catch(_){}
    try{bosquePause();}catch(_){}
  }
  function writeCatalog(state,requireSpace=false){
    const map=root.PVT_MAPPING,previous=map.exportProfile(),before=currentEnvelope();
    if(map.inTransaction())throw Error('Conclua a montagem aberta antes de editar a oficina.');
    const planned=planExtras(previous,readCatalog(state));
    const blockers=()=>[actor.state,...(route?.peopleProvider?.()||[])].filter(o=>
       Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.z));
    const clear=requireSpace?blockers().filter(o=>!nativeSolid(o.x,o.z,.37,o.y,1.7)):[];
    try{
      map.importProfile(planned.profile);run.catalog=state;
      validateExtras(map,planned);
      if(requireSpace&&clear.some(o=>nativeSolid(o.x,o.z,.37,o.y,1.7)))throw Error('O encaixe está ocupado; aguarde a pessoa sair.');
      updateLoad();storeEnvelope();pauseOnTrip();
    }catch(e){
      map.importProfile(previous);run=before.run;operations=restoredOperations();updateLoad();
      bindRoute(buildRoute(ledger,operations,before));throw e;
    }
  }

  const localAccess=()=>SITE.managementNear(actor?.state,layout?.lot,localStage?.region??root.PVT_RAVE_LITORAL);
  const shopValid=()=>installed('stage')&&complete()&&localAccess()&&managing&&uiFocus==='stage'&&mayOperate()&&!venueInstallBusy&&!cashFailure&&!operations.snapshot().outcome;
  function catalogCancel(refresh=true){
    clearGhost();audition(null);
    const had=!!catalogPreview||!!recipePreview;catalogPreview=null;recipePreview=null;if(refresh&&had)updateUI();
  }
  const billId=sku=>CAT.unitsId(sku,root.crypto.randomUUID().replace(/-/g,'').slice(0,16));
  function stockPlan(sku,count=1){
    const item=CAT.bySku.get(sku);
    if(!item||![1,2].includes(count))throw Error('Selecione uma peça e a quantidade do acervo.');
    const m=readCatalog(),offer=REP.need(item,NIGHTS.charter(viewCampaign()),spendable(),count,false);
    const reason=m.own.length+count>CAT.size(kit.lot.tier)?'Acervo '+m.own.length+'/'+CAT.size(kit.lot.tier)+' unidades; não cabe esta compra.':
      offer.ok?'':'Falta '+REP.missing(offer,moneyText)+'.';
    return {item,count,cost:item.price*count,reason};
  }
  function buyStock(sku,count){
    if(!shopValid()||catalogPreview||recipePreview)return;
    transaction('stage',()=>{
      const req=stockPlan(sku,count);
      if(req.reason)throw Error(req.reason);
      for(let i=0;i<req.count;i++){
        if(!ledger.charge(req.item.kind,req.item.price,billId(sku)).ok)
          throw Error('Compra cancelada; nada entrou no depósito.');
      }
      catalogModel=readCatalog();
      return (count===1?'Uma peça no depósito':'Duas peças no depósito')+' · −'+moneyText(req.cost);
    });
  }
  let offerCache=null,ghost=null,ghostSerial=0,listenZone=null;
  function clearGhost(){
    ghostSerial++;ghost=null;
  }
  function audition(zone){
    const point=kit?.field?.zones?.find(p=>p.id===zone);
    if(!point||!managing||!audioLive()){
      if(listenZone)root.TAISKAR_PVT_AUDIO?.listenerPosition?.(null);
      listenZone=null;return null;
    }
    const at={x:point.x,y:scene.floor(point.x,point.z)+1.55,z:point.z};
    root.TAISKAR_PVT_AUDIO?.listenerPosition?.(at);
    listenZone=point.id;
    return at;
  }
  function quote(req,detailed=false,uncached=false){
    if(!catalogModel||!layout)return {reason:'Aguarde a montagem do palco.'};
    if(offerCache?.model!==catalogModel||offerCache.layout!==layout)
      offerCache={model:catalogModel,layout,env:workEnv(),plans:new Map()};
    const cache=offerCache,key=JSON.stringify([req,detailed]);
    let plan=uncached?null:cache.plans.get(key);
    if(!plan){
      try{
        plan=TOWERS.solve(catalogModel,req,cache.env,layout,detailed);
        if(!uncached){
          if(cache.plans.size>160)cache.plans.clear();
          cache.plans.set(key,plan);
        }
      }catch(e){return {error:e.message,reason:e.message,need:0,cost:0,saved:[],list:[]};}
    }
    const n=NIGHTS.charter(viewCampaign()),op=operations.snapshot();
    const offer=REP.needSet(plan.missing.map(r=>r.item),n,spendable());
    const reason=plan.error||(plan.overCapacity?'O acervo comporta '+plan.cap+' caixas. Use uma já montada.':
      offer.ok?'':'Falta '+REP.missing(offer,moneyText)+'.');
    const mounted=op.demandWatts+(plan.delta||0),projected=mounted+(plan.later||0);
    return {...plan,offer,reason,mounted,projected,peak:projected+(n.kind==='grid'&&op.phase.id!=='peak'?1000:0),
      isolated:plan.off.length>0};
  }
  const orderPlan=(sku,bay,pair=false,details=false)=>quote({bay,sku,pair},details);
  function stackInfo(bay){
    return TOWERS.describe(catalogModel,bay,workEnv());
  }
  function ghostPlan(plan){
    const model=plan.model,env={...workEnv(),model},roots=new Set();
    for(const target of plan.list){
      roots.add(CAT.rootOf(target.point));
      const old=catalogModel.state.placed[target.item.id];if(old)roots.add(CAT.rootOf(old.bay));
    }
    const affected=r=>r&&roots.has(CAT.rootOf(r.bay));
    const hidden=new Set(catalogModel.own.filter(u=>affected(catalogModel.state.placed[u.id])).map(u=>u.id));
    const rows=[],mounts=layout.mounts.filter(m=>!roots.has(m.root));
    for(const u of model.own){
      const rec=model.state.placed[u.id];if(!affected(rec))continue;
      const preview=WBN.previewRow(u.id,u,rec,env);
      preview.tint=plan.ids.has(u.id)?[.78,1.25,1.23]:[1,1,1];
      rows.push(preview);
      mounts.push({...BUSINESS.channel(u,rec,env,false),id:u.id,select:true});
    }
    return {hidden,rows,mounts,roots};
  }
  async function previewOrder(req){
    clearGhost();
    if(!req||!shopValid()||catalogPreview||recipePreview)return;
    const token=ghostSerial,m=catalogModel,plan=quote(req,true);
    if(!plan.model||plan.error)return;
    try{
      const keys=[...new Set(plan.list.map(p=>CAT.display(p.item,plan.model.state).key))];
      if(await prepareNativePvt(keys)!==true)return;
      if(token===ghostSerial&&m===catalogModel&&shopValid()&&!recipePreview&&!catalogPreview)
        ghost=ghostPlan(plan);
    }catch(e){if(token===ghostSerial)noticeSet('Prévia indisponível. '+e.message);}
  }
  function mountOrder(order){
    const result=TOWERS.settle(order,item=>{
      const id=billId(item.sku);
      if(!ledger.charge(item.kind,item.price,id).ok)throw Error('Saldo insuficiente.');
      return id;
    });
    writeCatalog(result.state,true);return result.id;
  }
  async function installOrder(req){
    if(!shopValid()||recipePreview||catalogPreview)return;
    const epoch=generation;
    let note='',id=null;
    try{
      const first=quote(req,true);
      if(first.reason)throw Error(first.reason);
      venueInstallBusy=true;updateUI();
      const keys=[...new Set(first.list.map(p=>CAT.display(p.item,first.model.state).key))];
      if(await prepareNativePvt(keys)!==true)throw Error('O modelo não carregou. Nenhum débito.');
      if(!guardEpoch(epoch)||!managing||uiFocus!=='stage'||operations.snapshot().outcome)return;
      const order=quote(req,true,true);
      if(order.reason)throw Error(order.reason);
      if(first.cost!==order.cost)throw Error('O valor mudou. Confira a montagem.');
      clearGhost();
      const before=currentEnvelope();
      try{id=mountOrder(order);}catch(e){restoreAccount(before);throw e;}
      FX?.play('install',.47);
      note=(req.design?(req.pair?'Torres montadas':'Torre montada'):req.id?'Caixa transferida':req.from?'Ordem alterada':req.pair?'Par montado':'Peça montada')+
        (order.cost?' · −'+moneyText(order.cost):'')+(order.newMount&&order.item.watts?' · Novas caixas desligadas.':'');
    }catch(e){note=e.message;}
    finally{venueInstallBusy=false;if(mayOperate())noticeSet(note);}
    return id;
  }
  const orderAt=(sku,bay,pair=false)=>installOrder({sku,bay,pair});
  function switchGroup(bay,scope){
    if(!shopValid()||catalogPreview||recipePreview)return;
    const m=readCatalog(),st=m.state,one=WBN.mounted(m,bay);
    if(!one||!one.watts)return;
    const members=scope==='both'?TOWERS.opposed(m,bay):scope==='pair'?[one]:TOWERS.member(m,bay);
    if(!members)return noticeSet('As duas torres precisam estar espelhadas por inteiro.');
    if(scope==='pair'){
      const peer=m.own.find(v=>v.id===st.links[one.id]);
      if(!peer)return noticeSet('Falta espelhar uma via do lado oposto.');
      members.push(peer);
    }
    const turnOn=members.some(u=>!st.placed[u.id].on);
    if(turnOn&&members.some(u=>st.off[u.circuit]))return noticeSet('Há um circuito isolado. Confira o gerador.');
    const before=CAT.power(m.own,st),op=operations.snapshot();
    for(const u of members)st.placed[u.id].on=turnOn;
    const demand=op.demandWatts+CAT.power(m.own,st)-before;
    if(turnOn&&demand>op.generatorWatts)return noticeSet('Faltam '+((demand-op.generatorWatts)/1000).toLocaleString('pt-BR')+' kW. Isole outra carga no gerador.');
    try{writeCatalog(st);noticeSet(members.length+' caixas '+(turnOn?'ligadas.':'desligadas.'));}
    catch(e){noticeSet(e.message);}
  }
  function trim(id,level){
    if(!shopValid()||catalogPreview||recipePreview||!Number.isInteger(level)||level<30||level>100)return;
    const m=readCatalog(),p=m.state.placed[id];
    if(!p||!m.own.find(o=>o.id===id)?.watts)return;
    p.gain=level;
    const other=m.state.links[id];
    if(other)m.state.placed[other].gain=level;
    try{writeCatalog(m.state);}catch(e){noticeSet(e.message);}
  }
  function storeTower(bay){
    if(!shopValid()||catalogPreview||recipePreview)return;
    const m=readCatalog();
    try{writeCatalog(TOWERS.store(m,bay));noticeSet('Torre guardada. As peças continuam no acervo.');return true;}
    catch(e){noticeSet(e.message);}
  }
  function validateSolo(d,model,env){
    const proposals=[[d.id,d.rec]];
    if(!d.peer)return TOWERS.transfer(model,proposals,env);
    const other=WBN.peers(model,d.id,d.rec,env).find(x=>x.id===d.peer);
    if(!other)throw Error('O segundo encaixe ou a segunda unidade não está disponível.');
    const p=WBN.pairRecords(d.rec,WBN.mirrors[d.rec.bay],env);
    proposals[0][1]=p[0];proposals.push([other.id,p[1]]);
    return TOWERS.transfer(model,proposals,env,[d.id,d.peer]);
  }
  function beginCatalogPreview(id){
    if(!shopValid())return false;
    const model=catalogModel,unit=model.own.find(o=>o.id===id),rec=model.state.placed[id];
    if(!unit||!rec)return false;
    catalogPreview={id,unit,rec:{...rec},station:'stage',peer:model.state.links[id]||null};
    recipePreview=null;updateUI();return true;
  }
  function draftProjectError(d, model, env){
    try{WBN.projectTarget(d,model,env,{allowMissing:true});return '';}catch(e){return e.message;}
  }
  function catalogSetPose(abs,targetBay){
    if(!shopValid()||(!catalogPreview&&!recipePreview))return;
    const m=readCatalog(),env=workEnv();
    try{
      if(catalogPreview){
        const draft=catalogPreview,b=CAT.bv.get(targetBay||draft.rec.bay);
        if(!b||!WBN.active(b,env))return false;
        const rec=targetBay&&targetBay!==draft.rec.bay?WBN.base(targetBay):WBN.inverse(b,abs,env,{clamp:true});
        const next={...draft,rec,peer:WBN.mirrors[rec.bay]?draft.peer:null};
        const result=validateSolo(next,m,env);
        catalogPreview={...next,rec:result.placed[next.id],previewState:result};
      }else{
        const draft=recipePreview,part=draft.parts.find(x=>x.id===draft.activeId);if(!part)return;
        const next={...draft,parts:draft.parts.map(x=>x.id===part.id?{...x,rec:targetBay&&targetBay!==x.rec.bay?WBN.base(targetBay):WBN.inverse(CAT.bv.get(x.rec.bay),abs,env,{clamp:true})}:x)};
        const peer=next.mirrors?.[part.id];
        if(peer){
          const own=next.parts.find(x=>x.id===part.id),match=next.parts.find(x=>x.id===peer);
          const p=WBN.pairRecords(own.rec,match.rec.bay,env);
          next.parts=next.parts.map(r=>r.id===part.id?{...r,rec:p[0]}:r.id===peer?{...r,rec:p[1]}:r);
        }
        // Permit editing a project if somebody else blocks it, but never accept an unsafe piece pose.
        const links=next.parts.find(x=>x.id===part.id);
        WBN.fit(CAT.bySku.get(links.sku),links.rec,env);
        if(peer){const other=next.parts.find(r=>r.id===peer);WBN.fit(CAT.bySku.get(other.sku),other.rec,env);}
        const pErr=draftProjectError(next,m,env);
        if(pErr&&!draftProjectError(draft,m,env))throw Error(pErr);
        recipePreview=next;
      }
      updateUI();return true;
    }catch(e){return false;}
  }
  function catalogMirror(on, otherId){
    if(!shopValid()||typeof on!=='boolean')return;
    const m=readCatalog(),env=workEnv();
    try{
      if(catalogPreview){
        const d=catalogPreview;
        const peers=WBN.peers(m,d.id,d.rec,env);
        const other=on?(otherId?peers.find(v=>v.id===otherId):peers[0]):null;
        if(on&&!other)throw Error('É necessária uma segunda unidade igual e um ponto oposto livre.');
        const next={...d,peer:other?.id||null};const state=validateSolo(next,m,env);catalogPreview={...next,rec:state.placed[next.id],previewState:state};
      }else if(recipePreview){
        const draft=recipePreview,p=draft.parts.find(x=>x.id===draft.activeId),mirrors={...draft.mirrors};
        if(!p)return;
        const old=mirrors[p.id];if(old){delete mirrors[p.id];delete mirrors[old];}
        let parts=draft.parts;
        if(on){
          const peer=parts.find(x=>x.id!==p.id&&x.rec.bay===WBN.mirrors[p.rec.bay]&&x.sku===p.sku);
          if(!peer)throw Error('O projeto não tem uma segunda peça igual no encaixe oposto.');
          const pair=WBN.pairRecords(p.rec,peer.rec.bay,env);WBN.fit(CAT.bySku.get(peer.sku),pair[1],env);
          mirrors[p.id]=peer.id;mirrors[peer.id]=p.id;
          parts=parts.map(x=>x.id===p.id?{...x,rec:pair[0]}:x.id===peer.id?{...x,rec:pair[1]}:x);
        }
        const d={...draft,parts,mirrors};
        const reason=draftProjectError(d,m,env);if(reason&&!draftProjectError(draft,m,env))throw Error(reason);
        recipePreview=d;
      }
      updateUI();
    }catch(e){noticeSet(e.message);}
  }
  function commitCatalogPreview(){
    if(!catalogPreview||!shopValid()||catalogPreview.station!==uiFocus)return;
    try{
      const draft=catalogPreview,next=validateSolo(draft,readCatalog(),workEnv());
      writeCatalog(next,true);catalogCancel(false);
      FX?.play('metal',.34);noticeSet(draft.peer?'Posições do par salvas.':'Posição salva.');return true;
    }catch(e){noticeSet('Montagem anterior mantida: '+e.message);}
  }
  function withdrawCatalog(id){
    if(!shopValid()||catalogPreview||recipePreview)return;
    try{writeCatalog(WBN.drop(readCatalog(),id));noticeSet('Peça guardada no depósito.');}
    catch(e){noticeSet(e.message);}
  }
  function previewProjectPiece(id){
    if(!shopValid()||!recipePreview?.parts.some(p=>p.id===id))return;
    recipePreview={...recipePreview,activeId:id};updateUI();
  }
  function projectEconomy(d,model,env){
    const n=NIGHTS.charter(viewCampaign()),p=WBN.project(d.id,model,env,d),issues=[];
    const sum=(rows,key)=>rows.reduce((a,r)=>a+r[key],0),maxRep=rows=>Math.max(0,...rows.map(x=>x.rep));
    const missing=p.parts.filter(r=>!r.ownedId),cash=spendable(),price=sum(p.parts,'price'),bill=sum(missing,'price');
    const offer=REP.needSet(missing.map(r=>CAT.bySku.get(r.sku)),n,cash);
    const error=draftProjectError(p,model,env);if(error)issues.push(error);
    if(model.own.length+missing.length>CAT.size(kit.lot.tier))issues.push('Acervo '+model.own.length+'/'+CAT.size(kit.lot.tier)+' unidades; não cabem as peças restantes.');
    const watts=sum(p.parts,'watts'),oldW=p.parts.reduce((a,r)=>{
      const u=CAT.bySku.get(r.sku);
      return a+(model.state.placed[r.ownedId]?.on&&!model.state.off[u.circuit]?u.watts:0);
    },0);
    const op=operations.snapshot(),road=n.kind==='grid'&&op.phase.id!=='peak'?1000:0,now=op.demandWatts+watts-oldW;
    return {...p,price,watts,rep:maxRep(p.parts),offer,missingCash:offer.shortCash,missingRep:offer.shortRep,buyPrice:bill,
      issueGeometry:error,canBuy:missing.length>0&&!issues.length&&offer.ok,
      canInstall:!missing.length&&!issues.length,issues,mountedNow:op.demandWatts,projectedNow:now,projectedPeak:now+road,
      parts:p.parts.map(r=>({...r,slotId:r.rec.bay,pose:WBN.pose(r.rec,env),scale:CAT.bv.get(r.rec.bay)?.scale||1,limits:WBN.limits(CAT.bv.get(r.rec.bay),r.rec,env),step:WBN.step,reason:''}))};
  }
  function buyProject(){
    if(!shopValid()||!recipePreview||uiFocus!=='stage')return;
    transaction('stage',()=>{
      const m=readCatalog(),env=workEnv(),p=projectEconomy(recipePreview,m,env);
      if(!p.canBuy)throw Error(p.issues[0]||(p.buyPrice?'Falta '+REP.missing(p.offer,moneyText)+'.':'Você já tem todas as peças.'));
      const ids=p.parts.map(r=>{
        if(r.ownedId)return r.ownedId;
        const u=CAT.bySku.get(r.sku),id=billId(r.sku);
        if(!ledger.charge(u.kind,u.price,id).ok)throw Error('Compra inteira revertida; nenhuma peça nova entrou no estoque.');
        return id;
      });
      const state=readCatalog().state;WBN.assignGroup(state,p.id,ids);run.catalog=state;catalogModel=readCatalog();
      recipePreview=WBN.project(p.id,catalogModel,env,recipePreview);
      return 'Peças no depósito · −'+moneyText(p.buyPrice);
    });
  }
  function installProject(){
    if(!shopValid()||!recipePreview||uiFocus!=='stage')return;
    try{
      const m=readCatalog(),env=workEnv(),p=projectEconomy(recipePreview,m,env);
      if(!p.canInstall)throw Error(p.issues[0]||'Faltam componentes no depósito.');
      const d=WBN.projectTarget(recipePreview,m,env),links=d.p.mirrors||{};
      for(const a of d.p.parts){
        const b=d.p.parts.find(r=>r.id===links[a.id]);
        if(b&&b.ownedId!==a.ownedId){
          d.state.links[a.ownedId]=b.ownedId;d.state.links[b.ownedId]=a.ownedId;
        }
      }
      const newPower=d.proposals.some(([id])=>!m.state.placed[id]&&d.model.own.find(u=>u.id===id)?.watts>0);
      writeCatalog(d.state,true);catalogCancel(false);
      FX?.play('install',.47);noticeSet(newPower?'Projeto montado. Ligue as novas unidades no PA.':'Projeto montado.');
    }catch(e){noticeSet('A instalação anterior foi preservada: '+e.message);}
  }
  let towerPlanCache=null;
  function towerPlans(m,env){
    if(!managing||uiFocus!=='stage'||!WBN.mergePair||!WBN.splitPair)return [];
    if(towerPlanCache?.model===m&&towerPlanCache.space===env.space)return towerPlanCache.rows;
    const uid=bay=>Object.keys(m.state.placed).find(id=>m.state.placed[id].bay===bay);
    const name=id=>{const u=m.own.find(x=>x.id===id);return u&&(env.lib.get(u.key)?.name||u.sku);};
    const rows=['e','d'].map(side=>{
      const merged=!!uid('uniao-'+side),related=['main-'+side,'ala-'+side,'uniao-'+side,'uniao-alta-'+side];
      const source=related.slice(0,2).map(uid);
      let reason='',next=null;
      try{next=(merged?WBN.splitPair:WBN.mergePair)(m,side,env);}catch(error){reason=error.message;}
      const base=merged?uid('uniao-'+side):next&&Object.keys(next.placed).find(id=>next.placed[id].bay==='uniao-'+side);
      const upper=merged?uid('uniao-alta-'+side):next&&Object.keys(next.placed).find(id=>next.placed[id].bay==='uniao-alta-'+side);
      return {side,related,merged,available:!reason,reason,base:name(base),upper:name(upper),attached:source.map(name).filter(Boolean).length};
    });
    towerPlanCache={model:m,space:env.space,rows};return rows;
  }
  function towerAction(action,side){
    if(!shopValid()||catalogPreview||recipePreview||!['e','d'].includes(side))return false;
    try{
      const m=readCatalog(),env=workEnv();
      const state=(action==='unite'?WBN.mergePair:WBN.splitPair)(m,side,env);
      writeCatalog(state,true);
      FX?.play('install',.35);
      noticeSet(action==='unite'?'Torre montada com as caixas que você já tem.':'Encaixes separados. Nenhuma peça foi perdida.');
      return true;
    }catch(e){noticeSet('Montagem anterior mantida: '+e.message);return false;}
  }
  function workbenchView(){
    if(!scene||!catalogModel||!operations)return {front:null,plan:null,projects:WBN.projects};
    const env=workEnv(),m=catalogModel,op=operations.snapshot(),now=op.demandWatts;
    const f=env.basis,source=catalogPreview,project=recipePreview?projectEconomy(recipePreview,m,env):null;
    const part=project?.parts.find(x=>x.id===project.activeId),selected=source?.unit||(part?CAT.bySku.get(part.sku):null);
    const slots=CAT.bays.filter(b=>WBN.active(b,env)).map(b=>{
      const occupied=Object.keys(m.state.placed).find(key=>m.state.placed[key].bay===b.id);
      const draft=source?{...source,rec:WBN.base(b.id),peer:null}:null;
      let reason='';
      if(selected)try{
        if(source)validateSolo(draft,m,env);
        else if(occupied&&occupied!==part?.ownedId)throw Error('Encaixe ocupado.');
        else WBN.fit(selected,WBN.base(b.id),env);
      }catch(e){reason=e.message;}
      return {id:b.id,label:b.name,parent:b.parent,root:CAT.rootOf(b.id),level:b.level||1,pose:WBN.pose(WBN.base(b.id),env),w:b.w,d:b.d,h:b.h,roles:b.roles,role:b.roles[0],
        side:WBN.side(b),mirrorSlotId:WBN.mirrors[b.id]||null,occupantId:occupied||null,allowed:!reason,reason};
    });
    const draftEnv=source?.previewState?{...env,model:{...m,state:source.previewState}}:env;
    const units=m.own.filter(u=>m.state.placed[u.id]).map(u=>{
      const rec=m.state.placed[u.id],b=CAT.bv.get(rec.bay),energized=!!op.fuelMl&&!op.tripped&&!op.outcome&&rec.on&&!m.state.off[u.circuit]&&u.watts>0;
      const shown=CAT.display(u,m.state);
      return {id:u.id,sku:u.sku,key:shown.key,pose:WBN.pose(source?.previewState?.placed[u.id]||rec,draftEnv),scale:CAT.mountScale(b,shown),slotId:b.id,linkedId:m.state.links[u.id]||null,
        gain:rec.gain??(u.role==='monitor'?48:92),circuit:u.circuit,commanded:rec.on,energized,watts:u.watts};
    });
    const rec=source?.rec||part?.rec;
    let preview=null;
    if(rec){
      const peer=source?.peer||(project?project.mirrors?.[part?.id]:null),b=CAT.bv.get(rec.bay),ms=WBN.mirrors[b.id]||null;
      const peers=source?WBN.peers(m,source.id,rec,env):project?.parts.filter(r=>r.rec.bay===ms&&r.sku===part?.sku).map(p=>({id:p.id,label:p.name}))||[];
      let mirrorPose=null;try{if(peer&&ms)mirrorPose=WBN.pose(WBN.linkedRecord(rec,ms,env),env);}catch(_){}
      const id=source?.id||part?.id,waitAdd=unitId=>{
        const u=m.own.find(x=>x.id===unitId),s=m.state.placed[unitId];
        return u&&!(s?.on&&!m.state.off[u.circuit])?u.watts:0;
      },total=now+waitAdd(id)+(peer?waitAdd(peer):0);
      const shown=CAT.display(selected,m.state);
      preview={slotId:b.id,unitId:id,sku:shown?.sku,key:shown?.key,pose:WBN.pose(rec,env),scale:CAT.mountScale(b,shown),linked:!!peer,canMirror:peers.length>0,
        mirrorSlotId:ms,mirrorPose,mirrorUnitId:peer||null,peers,reason:!peers.length?'Sem unidade igual disponível no lado oposto.':'',
        limits:WBN.limits(b,rec,env),step:WBN.step,now:total,peak:total+(NIGHTS.charter(viewCampaign()).kind==='grid'&&op.phase.id!=='peak'?1000:0)};
    }
    return {front:{stage:f.stage,basis:{center:f.center,right:f.right,up:f.up,forward:f.forward},slots,units,preview},
      projects:WBN.projects,plan:project,towers:towerPlans(m,env)};
  }

  function projectedCatalog(id){
    const model=catalogModel||readCatalog(),op=operations.snapshot();
    const p=model.state.placed[id],u=model.own.find(o=>o.id===id);
    const plus=p&&!p.on&&u&&!model.state.off[u.circuit]?u.watts:0;
    const now=op.demandWatts+plus,road=NIGHTS.charter(viewCampaign()).kind==='grid'&&op.phase.id!=='peak'?1000:0;
    return {now,peak:now+road};
  }
  function catalogEnergize(id,force){
    if(!shopValid()||catalogPreview)return;
    const model=readCatalog(),p=model.state.placed[id],u=model.own.find(o=>o.id===id);
    if(!p||!u?.watts)return;
    const op=operations.snapshot(),risk=projectedCatalog(id);
    if(!p.on&&model.state.off[u.circuit])return noticeSet('O circuito está isolado. Religue no gerador.');
    if(!p.on&&risk.now>op.generatorWatts&&!force)return noticeSet('Sobrecarga prevista: desligue carga no gerador ou amplie o quadro.');
    try{
      const next=model.state;next.placed[id]={...p,on:!p.on};writeCatalog(next);
      noticeSet(operations.snapshot().tripped?'Disjuntor desarmado. Vá ao gerador para isolar e rearmar.':
        p.on?'Unidade desligada.':'Unidade energizada no sistema nativo.');
    }catch(e){noticeSet(e.message);}
  }
  function catalogCircuit(circuit){
    if(!mayOperate()||uiFocus!=='generator'||!nearStation('generator')||cashFailure||operations.snapshot().outcome)return;
    const model=readCatalog(),off=model.state.off, was=off[circuit]===true,op=operations.snapshot();
    if(!CAT.ordered.includes(circuit))return;
    const before=CAT.power(model.own,model.state);
    if(was)delete off[circuit];else off[circuit]=true;
    const change=CAT.power(model.own,model.state)-before,target=op.demandWatts+change;
    if(was&&change>0&&target>op.generatorWatts)return noticeSet('Religar faria '+(target/1000).toFixed(2)+' kW. Isole outra carga antes.');
    try{writeCatalog(model.state);noticeSet(was?(change?'Circuito religado.':'Circuito religado sem carga. Ligue as unidades no PA.'):'Circuito isolado.');}
    catch(e){noticeSet(e.message);}
  }
  function forecastRig(rig){
    const op=operations.snapshot();
    return BUSINESS.load(onlineGear(op),catalogModel,rig,NIGHTS.charter(viewCampaign()).kind==='grid'&&op.phase.id==='peak');
  }

  function previewStack(d,env){
    if(!d||!env.model)return null;
    const model=env.model, placed=d.previewState?.placed||{...model.state.placed,[d.id]:d.rec};
    if(d.peer&&!d.previewState)placed[d.peer]=WBN.linkedRecord(d.rec,WBN.mirrors[d.rec.bay],env);
    const roots=new Set([d.rec.bay,placed[d.peer]?.bay]);
    const belongs=bay=>{const b=CAT.bv.get(bay);return !!b&&(roots.has(b.id)||b.parent&&belongs(b.parent));};
    const pieces=model.own.filter(o=>belongs(placed[o.id]?.bay));
    return {pieces,placed,env:{...env,model:{...model,state:{...model.state,placed}}}};
  }
  function clipPreview(out,stack){
    const env=(recipePreview||catalogPreview)?workEnv():null;
    if(recipePreview)for(const r of recipePreview.parts)out.push(WBN.previewRow(r.id,CAT.bySku.get(r.sku),r.rec,env));
    if(stack)for(const u of stack.pieces)out.push(WBN.previewRow(u.id,u,stack.placed[u.id],stack.env));
  }

  function patchCatalogSave(){
    const map=root.PVT_MAPPING;
    if(map.__catalogSave)return;
    root.PVT_MAPPING=Object.freeze({...map,__catalogSave:true,save(storage=root.PVT_MAP_STORAGE||root.localStorage){
      if(!storage||!map.list().some(isCatalogProp))return map.save(storage);
      return map.save({...storage,setItem(k,v){return storage.setItem(k,k==='pvt-mapping-v1'?JSON.stringify(CAT.strip(JSON.parse(v))):v);}});
    }});
  }

  let fieldVersion=-1,fieldPiste=null,spotFields=[],bosqueFields=[];
  function sampleFloorSound(){
    if(!operations||!scene||root.document.hidden)return;
    const map=root.PVT_MAPPING,m=map?.acousticVersion?.()??map?.version?.(),stage=root.PVT_STAGES?.get?.('stage1');
    if(!stage||!root.PVT_MAPPING_AUDIO?.probe)return;
    const seats=layout?.seatPoints||SITE.spots;
    if(m!==fieldVersion||fieldPiste!==seats){fieldVersion=m;fieldPiste=seats;spotFields=[];bosqueFields=[];}
    for(let j=0;j<3&&spotFields.length<seats.length;j++){
      const {x,z}=seats[spotFields.length];
      try{
        const f=root.PVT_MAPPING_AUDIO.probe(stage,{x,y:scene.floor(x,z)+1.55,z},0,{main:false,secondary:false,stage1:true});
        const b=f.bands;spotFields.push(b&&['sub','mid','high'].every(k=>Number.isFinite(b[k]))?b:null);
      }catch(_){spotFields.push(null);}
    }
    if(!bosquePlaying())return;
    const B=root.PVT_RAVE_BOSQUE,secondary=B&&root.PVT_STAGES?.get?.(B.id);
    if(!secondary)return;
    for(let j=0;j<2&&bosqueFields.length<24;j++){
      const {x,z}=(layout.site.grove||B).spot(bosqueFields.length);
      try{
        const f=root.PVT_MAPPING_AUDIO.probe(secondary,{x,y:scene.floor(x,z)+1.55,z},0,{main:false,secondary:true,stage2:true});
        const bands=f.bands;
        bosqueFields.push(bands&&['sub','mid','high'].every(k=>Number.isFinite(bands[k]))?bands:null);
      }catch(_){bosqueFields.push(null);}
    }
  }


  async function previewRecipe(id){
    if(!shopValid()||uiFocus!=='stage')return;
    const m=readCatalog(),env=workEnv(),d=WBN.project(id,m,env);if(!d)return noticeSet('Esta receita original não é vendida nem instalável nesta clareira.');
    const epoch=generation;
    try{
      venueInstallBusy=true;updateUI();
      if(await prepareNativePvt([...new Set(d.parts.map(r=>r.key))])!==true)throw Error('Um modelo do projeto não pôde ser carregado.');
      venueInstallBusy=false;
      if(epoch!==generation||uiFocus!=='stage'||!shopValid())return;
      catalogPreview=null;recipePreview=d;
      updateUI();
    }catch(e){noticeSet(e.message);}
    finally{venueInstallBusy=false;updateUI();}
  }

  let ledger = null, operations = null, route = null, bar = null, scene = null, actor = null, deck = null, crowdRenderer = null;
  let gear = [], subIds = [], run = { fuelMl: START_FUEL_ML, elapsedMs: 0, generatorWatts: START_WATTS }, notice = '', lastSavedAt = 0;
  let profileError = '', initError = '', ui = null, heartbeatTimer = 0, uiTimer = 0, playerReady = false;
  let modeLastAt = 0, pausedForVisibility = false, prepareNativePvt = null, venueInstallBusy = false;
  const moneyText = value => 'R$ ' + Math.max(0, value).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  let writer = null, campaign = null, generation = 0, transitionBusy = false, audioBusy = 0, playArmed = false;
  let roofNotice='',nativeSolid=null,lastNotice=0, admissionAt=-10000, dirty=false, cashFailure='', loadSignature='', lastCue='', renderProps=null;
  let kit={}, uiFocus=null, uiServiceUnit=null, layout=null;
  let openingBucketMs = 0, closingPage = false, openingFailure = false;
  let transportIntent = 0,mainStartPending=false,retryArm=false,festivalRestartArm=false,repeatChoice=null;
  const repeatQueue=()=>!!run.build&&(repeatChoice??FESTIVAL);
  let appPaused=false,interruptedMusic=false,pausedPlayback=null;
  const menuResume=Symbol('menu-resume');
  const mayOperate = () => !appPaused && !MENU_ONLY && !!writer?.owns() && !transitionBusy && !closingPage;
  const guardEpoch = token => generation === token && mayOperate();
  const noticeSet = text => { notice = String(text || ''); lastNotice=performance.now(); updateUI(); };

  const PROD=root.PVT_RAVE_PRODUCTION;
  const assetArtist=id=>{const i=PROD?.find(id)?.asset;return i!==undefined&&PLACE.selected.includes(i)&&!!root.PVT_NPC_CATALOG?.entries?.[i]?.atlas?.texture;};
  let circusSpot="circus";
  const programAt=ms=>PROD.view(run.circus,ms);
  const atProduction=id=>!!SITE.nearest(actor?.state,layout,id);
  function liveShows(ms){
    const site=layout?.site,s=layout?.space;if(!site?.circus||!s)return [];
    return programAt(ms).filter(a=>a.status==="live").map(a=>{
      const f=site.frames;
      if(a.spot==="stage")return {...a,...(f?.stage?.at(-59-s.width*.42,s.front-1.35)||{x:-59-s.width*.42,z:s.front-1.35}),deck:true};
      if(a.spot==="pa"||a.spot==="pa-west"){
        const sign=a.spot==="pa-west"?-1:1,x=-59+sign*Math.max(6.1,s.width*.69),z=s.front+2.7;
        const open=[0,.85,-.85,1.6].map(d=>f?.stage?.at(x+d,z+(d===0?0:.42))||({x:d===0?x:x+d,z:z+(d===0?0:.42)})).find(q=>!SITE.collides(q.x,q.z,.63,layout));
        return {...a,location:a.spot,spot:"pa",...(open||f?.stage?.at(x,z+1.25)||{x,z:z+1.25})};
      }
      if(f?.circus){
        const w=f.circus.at(-43.3,-5.7);
        return {...a,watchX:w.x,watchZ:w.z,...(a.artist==='tecido'?f.circus.at(-41.79,-7.629):w)};
      }
      return {...a,watchX:site.circus.x,watchZ:site.circus.z+2.15,x:site.circus.x+(a.artist==="tecido"?1.51:0),z:site.circus.z+(a.artist==="tecido"?.221:2.15)};
    });
  }
  function circusContext(op,spot=circusSpot){
    const m=moneyView();
    return {open:!!layout.site.circus,op,festival:FESTIVAL,cash:m.cash,points:REP.rank(campaign?.reputation??35).points,current:programAt(op.elapsedMs),spot};
  }
  // Correio fala pelo escritor já concedido a este slot; não existe outro save.
  let officeMail=null;
  function officeMailPort(){
    const lease=writer,epoch=generation,map=officeMap();
    if(!map||!lease?.owns()||MENU_ONLY||LEGACY_FESTIVAL||SLOT_RUNTIME.invalid||!run.build||
       ["activeRaw","exclusive","write","close"].some(k=>typeof lease[k]!=="function")||campaign?.frontier===undefined)return null;
    const owns=()=>writer===lease&&epoch===generation&&mayOperate()&&officeMap()===map;
    // activeRaw() is the profile INSIDE the stage. Do not bypass the regional writer.
    return {lease,owns,api:officeScope,
      blocked(){
        if(!owns())return 'locked';
        if(uiFocus!=="office"||!layout?.site.cabin||!atProduction("office"))return "office";
        if(cashFailure||venueInstallBusy||audioBusy||catalogPreview||recipePreview||ghost||slotNavigation||
           operations?.snapshot().outcome||root.PVT_MAPPING.inTransaction())return 'busy';
        if(playArmed||deck?.isPlaying?.()||bosqueArmed||bosquePlaying())return 'pause';
        return '';
      },
      snapshotBytes:()=>JSON.stringify(currentEnvelope()),
      supports:officeMailFits,
      validate(profile,issued){
        const model=WBN.inspect(profile.ledger.receipts,profile.run.catalog,issued);
        return !!planExtras(root.PVT_MAPPING.exportProfile(),model);
      },
      publish(profile){
        if(!owns())throw Error("Sessão mudou antes de publicar o acervo.");
        campaign=profile.campaign;lastSavedAt=performance.now();clearGhost();updateLoad();
      },
      quarantine(){
        if(writer!==lease||generation!==epoch)return;
        transportIntent++;playArmed=false;
        try{deck?.pause?.();bosquePause();}catch{}
        cashFailure="Resultado do correio incerto. Reabra a partida antes de gravar novamente.";
        try{lease.close();}catch{} // Bloquear save manual, automático e de saída.
      }
    };
  }
  function officeMailFits(sku,qty){
    const def=CAT.bySku.get(sku);
    if(!def||![1,2].includes(qty)||!installed("stage"))return false;
    // Só possibilidade física: não exigir que as baias estejam atualmente vazias.
    const model={own:Array.from({length:qty},(_,i)=>({...def,id:"mail-fit-"+i,paid:0})),
      state:{v:1,placed:{},off:{},links:{},groups:{}}};
    const env={...workEnv(),model},ids=model.own.map(u=>u.id);
    for(const b of CAT.bays){
      if(b.parent||b.zone==="join"||!b.roles.includes(def.role)||!WBN.active(b,env))continue;
      const a=WBN.base(b.id);
      try{
        if(qty===1&&WBN.fits(def,a,env))return true;
        if(qty!==2||!WBN.mirrors[b.id])continue;
        const pair=WBN.pairRecords(a,WBN.mirrors[b.id],env);
        WBN.mount(model,pair.map((r,i)=>[ids[i],r]),env,{link:ids});return true;
      }catch{}
    }
    return false;
  }
  function officeMailController(){
    const G=officeGrants();
    if(!G||!root.PVT_RAVE_OFFICE_MAIL)return null;
    return officeMail??=root.PVT_RAVE_OFFICE_MAIL.create({G,session:officeMailPort,describe(sku){
      return spec()?.get(CAT.bySku.get(sku)?.key)?.name||sku;
    }});
  }
  function productionView(op){
    const site=layout.site;
    if(!site.cabin&&!site.circus)return null;
    const opts=circusContext(op);
    return {office:site.cabin,circus:site.circus,current:opts.current,stageActors:liveShows(op.elapsedMs),
      media:centralStatus(),officeLocal:atProduction("office"),mail:uiFocus==="office"?officeMailController()?.view():undefined,circusLocal:atProduction("circus"),circusSpot,spots:PROD.spots,
      artists:PROD.artists.map(a=>({...a,...PROD.offer(a,{...opts,available:assetArtist(a.id)})}))};
  }
  function bookArtist(value){
    const [id,spot,cost]=String(value).split(":");
    if(spot!==circusSpot)throw Error("O local da apresentação mudou. Confira antes de contratar.");
    const op=operations.snapshot(),options={...circusContext(op,spot),available:assetArtist(id)};
    const plan=PROD.plan(id,options,BOOT_EPOCH),{record,act}=plan;
    if(Number(cost)!==plan.cost)throw Error("O preço da programação mudou. Confira antes de contratar.");
    const next=REP.spend(run.reputationRoad,act.rep);
    if(!ledger.charge("circus-act",plan.cost,record.id).ok)throw Error("Não foi possível registrar o pagamento.");
    run.reputationRoad=next;campaign={...campaign,reputation:REP.score(next)};
    run.circus=[...PROD.records(PROD.prune(run.circus,op.elapsedMs)),record];
    const target=PROD.spots.find(row=>row.id===spot)?.label||"Circo";
    return act.label+" contratado para "+target+" por "+moneyText(plan.cost)+". Começa em 11 s de pista.";
  }
  function currentEnvelope() {
    const op = operations?.snapshot?.();
    return {
      format: 'PVT_RAVE_PROFILE/1',
      ledger: ledger.exportProfile(),
      gear: gear.slice(),
      subIds: subIds.slice(),
      run: {
        fuelMl: Number.isFinite(op?.fuelMl) ? Math.max(0, Math.floor(op.fuelMl)) : run.fuelMl,
        elapsedMs: Number.isFinite(op?.elapsedMs) ? Math.max(0, Math.floor(op.elapsedMs)) : run.elapsedMs,
        generatorWatts: Number.isSafeInteger(op?.generatorWatts) ? op.generatorWatts : run.generatorWatts,
        auxiliaryOff: !!run.auxiliaryOff,
        ...(run.energyOff?{energyOff:run.energyOff}:{}),
        ...(run.myth?{myth:run.myth}:{}),
        ...(run.fuelCeiling?{fuelCeiling:run.fuelCeiling}:{}),
        ...(run.laserSetup?{laserSetup:run.laserSetup}:{}),
        ...(run.vjLook?{vjLook:run.vjLook}:{}),
        ...(run.fogSetup?{fogSetup:run.fogSetup}:{}),
        ...(run.rig?{rig:run.rig}:{}),
        ...(run.build?{build:run.build}:{}),
        ...(run.camping?{camping:{...run.camping}}:{}),
        ...(run.day?{day:run.day}:{}),
        ...(run.intermission?{intermission:true}:{}),
        ...(run.canopyModel?{canopyModel:run.canopyModel}:{}),
        ...(run.catalog?{catalog:run.catalog}:{}),
        ...(run.paLook!==undefined?{paLook:run.paLook}:{}),
        ...(run.reputationRoad?{reputationRoad:run.reputationRoad}:{}),
        ...(run.crewUntil?{crewUntil:run.crewUntil}:{}),
        ...(run.business?{business:run.business}:{}),
        ...(run.services?{services:run.services}:{}),
        ...(run.depot?{depot:run.depot}:{}),
        ...(run.bosque?{bosque:run.bosque}:{}),
        ...(run.circus?{circus:run.circus}:{}),
        ...(route?.exportState?{flow:route.exportState()}:run.flow?{flow:run.flow}:{}),
        ...(run.preflightFuel ? { preflightFuel: { ...run.preflightFuel } } : {}),
        ...(operations?.exportState ? { operations: operations.exportState() } :
          (run.operations ? { operations: run.operations } : {}))
      },
      campaign
    };
  }
  function storeEnvelope(kind='auto') {
    if (!ledger || !writer?.owns() || transitionBusy) throw Error('Não foi possível salvar esta partida.');
    const payload = currentEnvelope();
    // A retry after an archive/quota failure needs the same revision and key.
    if (JSON.stringify(payload) !== writer.activeRaw()) {
      if (!Number.isSafeInteger(campaign.revision + 1)) throw Error('Limite de revisões do perfil.');
      payload.campaign = { ...campaign, revision: campaign.revision + 1 };
      writer.write(payload,kind);
      campaign = payload.campaign;
    }else if(kind==='manual')writer.write(payload,kind);
    const banner=writer.standard?.consume();
    if(banner){notice=banner;lastNotice=performance.now();}
    run = payload.run;
    lastSavedAt = performance.now();
    return payload;
  }
  function loadProfile() {
    try {
      const raw = writer.loadRaw();
      openingStoryPending = raw === null && !!story && !!SLOT_RUNTIME.selected && writer.play?.mode === 'career';
      if (raw===null) {
        if(LEGACY_FESTIVAL)throw Error('Inicie uma rave no menu e compre o Alvará de Festival no Terraço.');
        notice='';
        lastNotice=performance.now();
        if(!MENU_ONLY)run.build=BUILD.initial();
        ledger = root.PVT_RAVE_LEDGER.create({ cash: MENU_ONLY?160:BUILD.cash, stock: 12, price: 25,...(writer.play?.mode==='sandbox'?{sandbox:true}:{}) });
        gear = [];
        subIds = [];
        campaign = CAMPAIGN.initialize({ ...currentEnvelope(), campaign: undefined }, BOOT_EPOCH).campaign;
        if(writer.play)campaign={...campaign,play:writer.play};
        run.business=TY.read(undefined,0,ledger);
        run.services=SERVICES.initial();
        run.depot=DEPOT.create(undefined,ledger.receipts());
        run.energyOff={};
      } else {
        const value = CAMPAIGN.initialize(JSON.parse(raw), BOOT_EPOCH);
        campaign = value.campaign;
        if (!value || value.format !== 'PVT_RAVE_PROFILE/1' || !Array.isArray(value.gear) || !Array.isArray(value.subIds) || !value.run) {
          throw Error('Perfil da Primeira Noite inválido; os dados foram preservados.');
        }
        ledger = root.PVT_RAVE_LEDGER.create({...value.ledger,...(writer.play?.mode==='sandbox'?{sandbox:true}:{})});
        root.PVT_RAVE_FOG_MACHINE.validate(ledger,NIGHTS.investments);
        FESTIVAL=LEGACY_FESTIVAL||licensed();
        gear = value.gear.filter(x => typeof x === 'string' && x.length <= 80);
        // The mapping IDs belong to the current scene, not to the durable purchase.
        subIds = [];
        const fuel = Number(value.run.fuelMl), elapsed = Number(value.run.elapsedMs);
        if (!Number.isSafeInteger(fuel) || fuel < 0 || fuel > 60000 || !Number.isSafeInteger(elapsed) || elapsed < 0 || elapsed > (FESTIVAL?TY.MAX-1000:NIGHT_MS)) {
          throw Error('Estado operacional inválido; os dados foram preservados.');
        }
        const generatorWatts = Number(value.run.generatorWatts ?? START_WATTS);
        if (!BUSINESS.generators.some(g=>g.watts===generatorWatts)) {
          throw Error('Estado de gerador inválido; os dados foram preservados.');
        }
        NIGHTS.charter(viewCampaign());
        if(value.run.crewUntil!==undefined&&(!Number.isInteger(value.run.crewUntil)||value.run.crewUntil<0||value.run.crewUntil>NIGHT_MS||
           !ledger.receipts().some(row=>row.kind==='crew-shift'&&row.type==='charge'&&row.amount===-85)))throw Error('Turno do bar sem recibo válido.');
        run = { ...(value.run.myth?{myth:MYTH.read(value.run.myth)}:{}),laserSetup:value.run.laserSetup?SHOW.laser.settings(value.run.laserSetup):undefined,vjLook:root.PVT_RAVE_PANELS.vj.restore(value.run.vjLook),
          fogSetup:root.PVT_RAVE_FOG_MACHINE.read(value.run.fogSetup),rig:value.run.rig,catalog:value.run.catalog,paLook:value.run.paLook,reputationRoad:REP.begin(campaign,ledger.snapshot(),value.run,value.run.reputationRoad),flow:value.run.flow, crewUntil:value.run.crewUntil, auxiliaryOff:value.run.auxiliaryOff===true, fuelMl: fuel, elapsedMs: elapsed, generatorWatts,
          operations: value.run.operations,business:TY.read(value.run.business,elapsed,ledger),
          services:SERVICES.restore(value.run.services,elapsed,ledger.receipts()),
          depot:DEPOT.create(value.run.depot,ledger.receipts()),
          bosque:BOSQUE.restore(value.run.bosque,ledger,elapsed),
          circus:PROD.validate(value.run.circus,elapsed,ledger.receipts()),
          ...(value.run.preflightFuel != null ? { preflightFuel: value.run.preflightFuel } : {}) };
        if(value.run.build!==undefined){
          run.build=BUILD.read(value.run.build,paid,WORK.read(run.rig,paid),WORK.plot(paid));
          if(FESTIVAL&&value.run.intermission===true)run.intermission=true;
          if(!LEGACY_FESTIVAL&&(WORK.plot(paid).tier>=TY.permit.block&&!licensed()||
            licensed()&&(!paid(BUILD.table.office.kind,BUILD.table.office.price)||WORK.plot(paid).tier<TY.permit.tier)))
            throw Error('Confira o recibo do Alvará de Festival. Partida preservada.');
          if(value.run.day!==undefined){
            const d=value.run.day;
            if(!d||!Number.isInteger(d.ms)||d.ms<0||d.ms>=TY.DAY||elapsed||value.run.operations?.started||
              !Array.isArray(d.departures)||d.departures.length>178||!d.departures.every(q=>typeof q?.id==='string'&&q.id.length<=120))
              throw Error('Relógio de montagem inválido. Partida preservada.');
            run.day=d;
          }
          if((value.run.canopyModel||'none')!==(run.build.pads.canopy?.model||'none'))throw Error('Cobertura sem planta correspondente.');
        }
        const camping=CAMP.restore(value.run.camping,ledger,campsiteMap()&&licensed()&&
          run.operations?.festival&&run.operations.started,run.business.board);
        if(camping)run.camping=camping;
        else if(run.business.board.campSales)throw Error('Falta o recibo da área de camping. Partida preservada.');
        if(value.run.canopyModel!==undefined){TENT.resolve(value.run.canopyModel,paid);run.canopyModel=value.run.canopyModel;}
        run.energyOff=BUSINESS.energyOff(value.run.energyOff,run.auxiliaryOff);
        if(value.run.energyOff===undefined&&run.auxiliaryOff)run.auxiliaryOff=false;
        if(value.run.fuelCeiling!==undefined){
          if(!Number.isSafeInteger(value.run.fuelCeiling)||value.run.fuelCeiling%100||value.run.fuelCeiling<500||value.run.fuelCeiling>3000)
            throw Error('Teto de diesel inválido; o save foi preservado.');
          run.fuelCeiling=value.run.fuelCeiling;
        }
        ARCHIVE.totals(value); // Reject invalid aggregates or carry records, without rewriting.
        if(officeDelivered(value.campaign.frontier))profileCatalog(value);
      }
    } catch (error) {
      profileError = error.message || 'Não foi possível abrir a partida.';
      ledger = null;
    }
  }

  function auditMode() {
    return root.PVT_MAPS?.current?.()?.id === MAP_ID &&
      root.PVT_MAPPING && root.PVT_RAVE_ROUTE && root.PVT_RAVE_LEDGER && root.PVT_RAVE_OPERATIONS && BUSINESS && root.PVT_RAVE_PRESSURE && root.PVT_RAVE_BAR &&
      WORK && SITE && PLACE && DEPOT && root.PVT_RAVE_DEPOT_ART && NIGHTS && root.PVT_RAVE_HUD && CAMPAIGN && ARCHIVE && root.PVT_RAVE_CAMPAIGN_RUNTIME;
  }
  function actualStage() {
    if(!run.rig||run.rig.stage==='deck')return null;
    const key=WORK.parts[run.rig.stage].key;
    return root.PVT_MAPPING.list().find(o=>o.key===key&&o.stage==='stage1'&&!o.hidden)||null;
  }
  function refreshKit(){
    catalogModel=readCatalog();run.catalog=catalogModel.state;
    if(!run.reputationRoad)run.reputationRoad=REP.begin(campaign,ledger.snapshot(),operations.snapshot());
    ({layout,kit}=BUSINESS.build(run.rig,catalogModel,workEnv(),paid,viewCampaign()));
    if(run.camping&&campsiteMap()&&layout.nav)CAMP.install(layout,route?.summary?.().camping?.sleeping);
    const tent=TENT.resolve(run.canopyModel,paid);
    kit.canopy=!!tent;
    if(run.build){
      kit.canopy=!!layout.tent;
      kit.shade=layout.tent?layout.spots.filter(i=>{const p=layout.seatPoints[i];return layout.shadeAt(p.x,p.z);}).length/Math.max(1,layout.spots.length):0;
      locateSound();
    }else if(tent){
      kit.shade=TENT.coverage(layout,tent);
      layout=TENT.cover(layout,tent);
      kit.field=BUSINESS.fieldFor(layout.mounts,layout);kit.coverage=kit.field.coverage;
    }
    if(!run.build&&bosqueKit().bought)layout={...layout,blocks:[...layout.blocks,...BOSQUE.blocks]};
    renderProps=null;uiVersion++;
    operations.setEfficiency(efficiency(operations.snapshot()));
  }
  let venuePauseLocked=true,bosqueInterrupted=false,bosqueDeck=null,bosqueArmed=false,bosqueBusy=false,bosqueIntent=0,bosqueOwner=null,bosqueCache=null,bosqueArray=null,bosqueStamp=null,bosqueOffers=null;
  let bosqueTransport=null,bosqueImporting=false,bosqueStartPending=false,bosqueRepeatChoice=null;
  const bosqueRepeatQueue=()=>bosqueRepeatChoice??FESTIVAL;
  const bosqueTab=id=>id==='bosque'||id===BOSQUE.paStation||id===BOSQUE.gridStation;
  function bosqueKit(){
    if(bosqueOwner!==ledger||bosqueArray!==run.bosque?.array||!bosqueCache){
      bosqueOwner=ledger;bosqueArray=run.bosque?.array;bosqueCache=BOSQUE.kit(ledger,run.bosque);bosqueOffers=null;
    }
    return installed('bosque')?bosqueCache:{...bosqueCache,bought:false,capacity:0};
  }
  function bosqueStations(){
    return BOSQUE.anchors(layout?.site.frames?.bosque);
  }
  function bosqueNear(id=null,scale=1){
    if(!actor||!layout||!run.bosque||!bosqueKit().bought)return null;
    const p=actor.state;
    return Object.values(bosqueStations()).filter(q=>!id||q.id===id).map(q=>({...q,distance:Math.hypot(p.x-q.x,p.z-q.z)}))
      .filter(q=>q.distance<=q.radius*scale).sort((a,b)=>a.distance-b.distance)[0]||null;
  }
  function bosqueReady(track){
    const d=bosqueDeck;
    if(!d)return false;
    if(track||!bosqueTransport)return validFullAnalysis(d,track);
    // Sampling the clock must not allocate a copy of the entire queue each frame.
    return d.analysisMode()==='full'&&validFullSample(d,bosqueTransport.snapshot().time);
  }
  function bosquePlaying(){return !inDay()&&complete()&&installed('bosque')&&!!run.bosque&&run.bosque.units>0&&!run.bosque.breaker&&bosqueArmed&&bosqueDeck?.isPlaying?.()===true&&bosqueReady()&&bosqueKit().hasSignal&&!root.document.hidden&&!cashFailure&&mayOperate();}
  function bosqueMusicAccess(local=true){
    return !!bosqueDeck&&started&&(!local||localAccess())&&mayOperate()&&!root.document.hidden&&
      !slotNavigation&&!cashFailure&&!!run.bosque&&bosqueKit().bought;
  }
  function bosqueMusicPowered(op,local=true){
    return bosqueMusicAccess(local)&&!inDay()&&complete()&&!openingFailure&&!venueInstallBusy&&
      !op.outcome&&(FESTIVAL||op.elapsedMs<op.nightMs)&&!!run.bosque.units&&!run.bosque.breaker&&bosqueKit().watts<=bosqueKit().max&&bosqueKit().hasSignal;
  }
  const bosqueAssemblyActive=()=>bosqueArmed||bosqueDeck?.isPlaying?.()===true;
  function bosquePause(){bosqueIntent++;bosqueStartPending=false;bosqueArmed=false;bosqueDeck?.pause?.();}
  function bosquePauseOnTrip(op=operations?.snapshot?.()){
    if(!(bosqueArmed||bosqueStartPending||mediaInMotion(bosqueDeck)))return false;
    const s=run.bosque,k=bosqueKit(),outage=!!s&&(!s.units||s.breaker||k.watts>k.max);
    // Main breaker/diesel is independent: a powered Bosque may continue the Festival.
    if(s&&installed('bosque')&&!outage&&k.hasSignal&&!op?.outcome)return false;
    if(outage&&(bosqueArmed||mediaInMotion(bosqueDeck)))bosqueInterrupted=true;
    bosquePause();return true;
  }
  function bosquePaOffers(k,op){
    const char=NIGHTS.charter(viewCampaign(op)),repNow=char?.reputation;
    if(!bosqueOffers||bosqueOffers.k!==k||bosqueOffers.moment!==chartBosqueEligibility(char)||bosqueOffers.r!==repNow){
      const isPlaced=new Set(Object.values(k.array.placed).map(p=>p.piece)),rank=(a,b)=>a.price-b.price||a.sku.localeCompare(b.sku);
      const items=BOSQUE.choices().slice().sort(rank),all={};
      const itemView=(u,plan,slot)=>{
        const r=plan.rows.find(q=>q.slot===slot);
        return {key:u.key,sku:u.sku,id:u.id,name:spec().get(u.key)?.name??u.sku,role:u.role,watts:u.watts,
          projected:k.aux+plan.rows.reduce((sum,p)=>sum+(p.energized?p.watts:0),0),
          measures:r&&[r.w,r.h,r.d],height:r?r.bottom+r.h:null};
      };
      for(const slot of BOSQUE.slots){
        const current=k.array.placed[slot.id];
        const stored=k.owned.filter(u=>!isPlaced.has(u.id)).map(u=>{
          try{return itemView(u,BOSQUE.editArray(k,{slot:slot.id,kind:'put',value:u.id}),slot.id);}
          catch(_){return null;}
        }).filter(Boolean);
        const market=[];
        for(const u of items){
          const offer=BOSQUE.offer(u.sku,k,slot.id);
          if(!offer.plan)continue;
          const req=REP.need(u,char,Number.MAX_SAFE_INTEGER);
          market.push({...itemView(u,offer.plan,slot.id),price:u.price,lock:req.ok?'':'Falta '+REP.missing(req,moneyText)+'.'});
        }
        all[slot.id]={stored,market,current};
      }
      bosqueOffers={k,all,moment:chartBosqueEligibility(char),r:repNow};
    }
    return bosqueOffers.all;
  }
  const chartBosqueEligibility=char=>String(char?.night);
  function bosqueView(op=operations.snapshot(),detail=false){
    const k=bosqueKit(),s=run.bosque,installedBosque=k.bought&&!!s&&installed('bosque'),crew=BOSQUE.crewAt(s,op.elapsedMs);
    const powered=installedBosque&&s.units>0&&!s.breaker&&k.watts<=k.max,anchors=bosqueStations(),frame=layout?.site.frames?.bosque;
    const actual=detail&&installedBosque?k.rows.map(u=>({...u,name:spec().get(u.key)?.name??u.sku,pose:BOSQUE.physical(u,frame,scene.floor.bind(scene))})):[];
    const localDesk=uiFocus==='office'&&atProduction('office');
    const pendingFuel=installedBosque&&s.pending?{id:s.pending.id,etaMs:Math.max(0,s.pending.arrival-op.elapsedMs),price:s.pending.price}:null;
    const fuel=detail&&installedBosque?bosqueDiesel(op,s,k):null;
    const track=detail&&installedBosque?bosqueDeck?.snapshot?.()??{}:null;
    return {bought:installedBosque,upgraded:k.upgraded,gridUp:k.gridUp,gridLarge:k.gridLarge,legacy:k.legacy,
      watts:k.watts,connected:k.connected,max:k.max,capacity:k.capacity,aux:k.aux,hasSignal:k.hasSignal,breaker:!!s?.breaker,
      available:kit.lot?.tier>=3&&installed('bosque'),pin:anchors.stage,anchors,
      fuelMl:(s?.units||0)/1000,deliveredWatts:powered?k.watts:0,playing:bosquePlaying(),
      ready:bosqueReady(track),track,busy:bosqueBusy,fuel,crew,
      ...(detail&&installedBosque?{repeatQueue:bosqueRepeatQueue(),importing:bosqueImporting,transportOn:bosqueArmed,
        canImport:bosqueMusicAccess()&&!bosqueImporting&&!bosqueBusy&&!op.outcome&&!venueInstallBusy,
        canPlay:bosqueMusicPowered(op)&&!bosqueBusy,canPause:bosqueMusicAccess()&&(bosqueArmed||!!bosqueDeck?.isPlaying?.())}:{}),
      localDesk,crewAllowed:op.started&&!op.outcome&&(FESTIVAL||op.elapsedMs+crew.duration<=op.nightMs),
      pendingFuel,seconds:pendingFuel?Math.ceil(pendingFuel.etaMs/1000):0,
      ...(detail&&installedBosque?{array:k.array,rows:actual,
        rackPins:BOSQUE.rackPins(actual,frame,scene.floor.bind(scene)),paRequiresPause:bosqueAssemblyActive(),
        offers:uiFocus===BOSQUE.paStation?bosquePaOffers(k,op):undefined}:{}),
    };
  }
  function syncBosque(force=false){
    if(!scene||!ledger||!root.PVT_MAPPING)return;
    const k=bosqueKit(),on=!!run.bosque?.units&&!run.bosque.breaker,frame=layout?.site.frames?.bosque;
    if(force||bosqueStamp?.kit!==k||bosqueStamp.on!==on||bosqueStamp.frame!==frame){
      BOSQUE.syncMapping(root.PVT_MAPPING,k,scene.floor.bind(scene),on,frame);bosqueStamp={kit:k,on,frame};aimCache=null;
    }
    if(k.bought&&!bosqueDeck){
      bosqueDeck=root.TAISKAR_PVT_AUDIO?.audioDeck?.(BOSQUE.id)||null;
      bosqueTransport=bosqueDeck?.transport?.(BOSQUE.id)||null;
      bosqueDeck?.setMode?.('full')?.catch?.(()=>{});
    }
  }
  function onlineGear(op){
    const active=BUSINESS.online(kit,run,op),staff=TY.staffAt(run.business,op.elapsedMs||0);
    const gateCrew=staff.gatepro?.active?staff.gatepro.mult:staff.gate.active?staff.gate.mult:1;
    const barCrew=staff.barpro?.active?staff.barpro.mult:staff.bar.active?staff.bar.mult:active.help?.55:1;
    return {...active,help:barCrew<1,gateCrew,barCrew};
  }
  function efficiency(op){
    const staff=TY.staffAt(run.business,op.elapsedMs).generator;
    return (kit.economy?.76:1)*(staff.active?staff.mult:1);
  }
  function currentLoadout(next=false,model=catalogModel){
    const op=operations.snapshot();
    return BUSINESS.loads(onlineGear(op),model,run.rig,!next&&NIGHTS.charter(viewCampaign()).kind==='grid'&&op.phase.id==='peak');
  }
  function updateLoad(){
    refreshKit();
    operations.setLoad(currentLoadout());
    loadSignature=operations.snapshot().phase.id;
    syncVenueOwnership();
    syncBosque(true);
    // Energy recalculation can trip the breaker outside the normal clock step.
    pauseOnTrip();bosquePauseOnTrip();
    showCue?.sync();
  }
  function rulesFor(op){
    const equipment=onlineGear(op);
    const mainLive=!!equipment.sound&&op.fuelMl>0&&!op.tripped&&!op.outcome&&audioLive();
    const heard=!mainLive&&bosquePlaying()?{...equipment,sound:1,coverage:75,subs:false,doubleSubs:false}:equipment;
    const rules=NIGHTS.rules(viewCampaign(op),FESTIVAL?{...op,elapsedMs:op.elapsedMs%PERIOD}:op,heard,ledger.snapshot().price);
    const event=TY.event(op.elapsedMs,BUSINESS.options.seed,FESTIVAL);
    const showActs=mainLive?liveShows(op.elapsedMs):[],appeal=Math.min(.17,showActs.reduce((sum,a)=>sum+a.appeal,0));
    const people=route?.mainAudience?.()||0;
    const room=ACOUSTICS.operational(kit.field,people,mainLive);
    return {...rules,...heard,showActs,showAppeal:appeal,demand:rules.demand*(1+appeal*.6)*TY.demand(run.business)*(event?.demand||1)*room.draw,
      pressure:room.pressure,groove:room.groove,stay:rules.stay*room.stay,
      ...(run.camping?{camping:{fee:run.camping.fee,capacity:CAMP.capacity}}:{}),
      hot:rules.hot||event?.id==='heat',heat:rules.heat*(event?.heat||1)*(1+appeal*.35),layout,fields:spotFields,bosqueFields,late:op.phase.id==='dawn'};
  }
  function paid(kind,price,id){return ledger?.paid(kind,price,id)===true;}
  function restoredOperations() {
    if (!ledger) throw Error(profileError || 'O caixa local não iniciou.');
    const resume = run.operations;
    const pending = resume?.pending;
    if (pending && (typeof pending.id !== 'string' || !paid('fuel', pending.cents / 100, pending.id))) {
      throw Error('Pedido de combustível sem recibo correspondente; o perfil foi preservado.');
    }
    const generatorWatts=BUSINESS.generator(paid).active.watts;
    if (resume && (resume.generatorWatts !== run.generatorWatts || resume.elapsedMs !== run.elapsedMs ||
      Math.floor(resume.fuelUnits / 1000) !== run.fuelMl)) {
      throw Error('Estado salvo do gerador divergente; o perfil foi preservado.');
    }
    return root.PVT_RAVE_OPERATIONS.create({
      ...operatingOptions(), fuelMl: run.fuelMl, elapsedMs: run.elapsedMs,
      generatorWatts, resume: resume ? { ...resume, generatorWatts } : resume
    });
  }
  function syncVenueOwnership(){
    gear=Object.keys(NIGHTS.investments).filter(id=>kit[id]);
    subIds=layout.mounts.filter(o=>o.circuit==='grave').map(o=>o.id);
  }

  function gameSnapshot() {
    const snap = ledger?.snapshot?.() || {};
    const op = displayOp(operations?.snapshot?.() || {});
    const people = route?.snapshot?.() || [];
    const sceneRows = root.PVT_MAPPING?.list?.() || [];
    const activeGear=(layout?.mounts||[]).map(({id,key,enabled})=>({id,key,enabled}));
    if(kit.rig&&installed('stage'))activeGear.push({id:'stage',key:WORK.parts[kit.rig.stage].key});
    if(op.generatorWatts&&installed('generator'))activeGear.push({id:'generator',key:op.generatorWatts+'W'});
    return Object.freeze({
      map: MAP_ID,standard:writer?.standard?.state()??null,fx:FX?.status(),
      paused:appPaused,save:writer?.saveInfo?.()??null,
      grounds:layout?{lot:layout.lot,stations:layout.site.stations,build:run.build?JSON.parse(JSON.stringify(run.build)):null,
        paths:layout.nav?.stats(),clear:!layout.nav?.reason,missing:BUILD.missing(run.build)}:null,
      production:layout&&ledger&&operations?productionView(op):null,
      critical:op&&operations&&ledger&&kit&&layout?criticalStatus(op,snap):null,
      money: snap.cash || 0,unlimitedCash:ledger?.unlimited===true,
      cashCents: (snap.cash || 0) * 100,
      admitted: snap.sold || 0,
      barSales: snap.drinks || 0,fame:TY.pop(run.business),festival:FESTIVAL,
      festivalDay:FESTIVAL?viewCampaign(op).night:null,permit:licensed(),preparing:inDay(),daylight:scaleDaylight(op),team:TY.staffAt(run.business,op.elapsedMs||0),
      stock: snap.stock || 0,
      bar: bar?.menu?.() || null,
      services: ledger&&operations&&route?serviceView(op,route.summary()):null,
      bosque: ledger&&operations&&route?bosqueView(op):null,
      generatorWatts: op.generatorWatts || START_WATTS,
      subsIsolated: !!catalogModel?.state.off.grave,
      tripped: !!op.tripped,
      elapsedMs: op.elapsedMs ?? 0,
      pendingFuel: run.preflightFuel ? { opening: true, litres: run.preflightFuel.fuelMl / 1000,
        cents: run.preflightFuel.cents, etaMs: run.preflightFuel.remainingMs } :
        op.pending ? { litres: op.pending.fuelMl / 1000, cents: op.pending.cents,
          etaMs: Math.max(0, op.pending.arrivalMs - op.elapsedMs) } : null,
      nightNumber: campaign?.night || 1,
      archivedNights: campaign?.history?.throughNight || 0,
      fuelMl: op.fuelMl ?? null,
      outcome: op.outcome || null,
      loadWatts: op.demandWatts ?? null,
      stageInstalled:run.build?installed('stage'):!!actualStage(),
      night: op.phase?.clock || '22:00',
      powered: installed('generator')&&!!op.fuelMl && !op.tripped && !op.outcome,
      live:audioLive(), station:nearestStation()?.id||null, price:snap.price, debt:snap.debt,
      flow:route?.summary?.(),pressure:rulesFor(op).pressure,listenZone,reputation:campaign?.reputation??35,rank:REP.rank(campaign?.reputation??35),hype:op.hype,
      upgrades:JSON.parse(JSON.stringify(kit)),focus:uiFocus,started,managing,capacity:kit.capacity,problem:cashFailure||initError||profileError||'',
      player:actor?{...actor.state}:null,
      town:townRows.map(row=>({...row})),fish:fishVisible.map(({id,x,y,z,atlas})=>({id,x,y,z,atlas})),traffic:trafficRows.map(row=>({...row})),crowd: people, mood:route?.moodView?.()||[],
      gear: activeGear,
      reputationRoad:run.reputationRoad?REP.progress(run.reputationRoad,snap,rulesFor(op).goal):[],
      workbench: catalogModel&&actor?workbenchView():null,
      canopies:layout&&ledger?tentView():null,
      catalog: catalogModel ? JSON.parse(JSON.stringify(catalogModel)) : null,
      nativeObjects: sceneRows.filter(o => /^mapping:\d+$/.test(o.id)).map(o => ({ id: o.id, key: o.key, stage: o.stage, x:o.x,y:o.y,z:o.z,heading:o.heading,hidden: !!o.hidden })),
      audio: deck?.snapshot?.() ? {
        mode: deck.snapshot().mode,
        status: deck.snapshot().status,
        analysis: deck.snapshot().analysis
      } : null
    });
  }

  root.PVT_RAVE_MODE = Object.freeze({
    snapshot: gameSnapshot,
    isActive: () => activeMode && root.PVT_MAPS?.current?.()?.id === MAP_ID
  });

  function validFullAnalysis(deckOverride=deck,s=deckOverride?.snapshot?.()) {
    return !!s&&s.mode==='full'&&s.analysis==='ready'&&validFullSample(deckOverride,s.currentTime||0);
  }
  function validFullSample(d,t){
    const sample=d?.analysisAt?.(t);
    return !!(sample && sample.features?.ready === true &&
      sample.clock?.analysis === 'full-precomputed' &&
      Number.isFinite(sample.clock.sourceTime) &&
      Math.abs(sample.clock.sourceTime - t) <= 0.25);
  }
  // The native deck already advances inside the playlist. Only wrap its
  // final "ended" event after a manual Play in this same live session.
  // Never start during setup, from a restored save or from a hidden tab.
  async function wrapMusic(track,op){
    playArmed=false;
    if(!repeatQueue()||!op.started||inDay()||venuePauseLocked||op.outcome||op.tripped||
        !op.fuelMl||!kit.sound||!complete()||cashFailure||root.document.hidden||!mayOperate())return;
    const first=track.queue?.findIndex(q=>q.analysis==='ready')??-1;
    if(first<0)return;
    const intent=++transportIntent,token=generation;
    mainStartPending=true;audioBusy++;
    try{
      const result=first===track.currentIndex?await deck.play():(await deck.go(first))?.ok;
      if(!guardEpoch(token)||intent!==transportIntent){if(!playArmed)deck.pause();return;}
      const now=operations.snapshot();
      playArmed=!!result&&validFullAnalysis()&&deck.isPlaying()&&!root.document.hidden&&!cashFailure&&
        !venuePauseLocked&&!inDay()&&mainPowerAvailable(now);
      if(!playArmed){deck.pause();noticeSet('A fila parou. Confira a faixa e dê Play.');}
    }catch(error){
      if(guardEpoch(token)&&intent===transportIntent){deck.pause();noticeSet('Não foi possível repetir a fila. Dê Play para retomar.');}
    }finally{
      mainStartPending=false;audioBusy--;if(guardEpoch(token))updateUI();
    }
  }
  async function startBosqueTrack({resume=false,repeat=false,index=null}={}){
    const op=operations?.snapshot(),d=bosqueDeck;
    if(!op||bosqueBusy||!bosqueMusicPowered(op,!(resume||repeat)))return false;
    const track=d.snapshot();
    if(index===null?!bosqueReady(track):!Number.isSafeInteger(index)||index<0||track.queue?.[index]?.analysis!=='ready')return false;
    const token=generation,intent=++bosqueIntent,owns=()=>guardEpoch(token)&&bosqueIntent===intent&&bosqueDeck===d;
    bosqueBusy=true;bosqueStartPending=true;
    try{
      if(!resume)updateUI();
      const same=index===null||index===track.currentIndex;
      const result=same?await d.play():await d.go(index);
      if(!owns()){if(!bosqueArmed||bosqueDeck!==d)d.pause();return false;}
      bosqueArmed=!!(same?result===true:result?.started)&&d.isPlaying()&&bosqueReady()&&bosqueMusicPowered(operations.snapshot(),false);
      if(!bosqueArmed){
        d.pause();noticeSet(result?.reason||'Confira a faixa e dê Play no Bosque.');return false;
      }
      venuePauseLocked=false;bosqueInterrupted=false;
      establishOpening(operations.snapshot());
      if(!repeat&&!resume)noticeSet('Palco do Bosque no ar.');
      return true;
    }catch(error){
      if(owns()){bosqueArmed=false;d.pause();noticeSet(error.message||'Não foi possível tocar no Bosque.');}
      return false;
    }finally{bosqueStartPending=false;bosqueBusy=false;if(!closingPage)updateUI();}
  }
  function syncBosquePlaylist(op){
    if(!bosqueDeck||bosqueBusy)return;
    if(!bosqueArmed){if(bosqueDeck.isPlaying())bosqueDeck.pause();return;}
    const status=bosqueDeck.playbackState().status;
    // The native deck advances within the queue. Only its final end can wrap here.
    if(status==='ended'&&!venuePauseLocked&&bosqueRepeatQueue()&&bosqueMusicPowered(op,false)){
      const next=bosqueDeck.snapshot().queue.findIndex(q=>q.analysis==='ready');
      if(next>=0){void startBosqueTrack({repeat:true,index:next});return;}
    }
    if(status==='ended'||status==='error'||status==='blocked'){bosqueArmed=false;bosqueIntent++;}
  }
  // Cross-stage ducking uses permission AND actual media transport.
  // This gate does not control playback, time, deposits or Festival silence.
  root.PVT_RAVE_DUCK_SOURCE=id=>{
    if(id!=='stage1'&&id!==BOSQUE.id)return true;
    if(!started||!operations||inDay()||appPaused||closingPage||slotNavigation||
       cashFailure||!mayOperate()||!complete())return false;
    const op=operations.snapshot();
    if(op.outcome||(!FESTIVAL&&op.elapsedMs>=op.nightMs))return false;
    if(id===BOSQUE.id)return !!(bosqueArmed&&installed('bosque')&&run.bosque?.units>0&&
       !run.bosque.breaker&&bosqueKit().hasSignal);
    return !!(playArmed&&kit.sound&&op.fuelMl>0&&!op.tripped);
  };
  function audioLive() {
    if (inDay() || !started || !complete() || !kit.sound || !deck || !operations || !playArmed || cashFailure || root.document.hidden || !mayOperate()) return false;
    const op = operations.snapshot();
    return validFullAnalysis() && deck.isPlaying?.() === true &&
      op.fuelMl > 0 && !op.tripped && !op.outcome && (FESTIVAL||op.elapsedMs < op.nightMs);
  }

  function buildRoute(book, power, profile, token = generation) {
    if (!scene || !power || !book) throw Error('Operação sem mapa ou caixa.');
    const current = () => guardEpoch(token) && ledger === book && operations === power;
    const live = () => current() && (audioLive()||bosquePlaying());
    const prior=new Set((profile.run.flow?.people||[]).map(p=>p.row.id));
    // A departing visitor has already been archived. Its card can only
    // validate a last route out of the venue. It cannot open a bill.
    const leaving=new Map((profile.run.day?.departures||[]).map(q=>[q.id,q]));
    const accepts=id=>live()&&(CAMPAIGN.acceptsVisitor(profile,BOOT_EPOCH,id)||prior.has(id));
    const nextBar=root.PVT_RAVE_BAR.create({
      pressure:root.PVT_RAVE_PRESSURE,ledger:book,operations:power,live,serviceAllowance:true,
      onSale(){if(current())dirty=true;}
    });
    const nextRoute=root.PVT_RAVE_ROUTE.create({
      heightAt:(x,z)=>scene.floor(x,z),initialLayout:layout?.nav?layout:null, bar:nextBar, resume:profile.run.flow,departuresOnly:!!profile.run.day,
      partyDispatch:traffic?(count=>traffic.requestParty(count)):null,
      services: serviceAdapter(book,power,current,live),
      camping:campsiteMap()?{charge(id,fee,budget,bay,mate){
        if(!live()||!run.camping||run.intermission||!FESTIVAL||!licensed())return false;
        const sale=book.camp(id,true,fee,budget,bay,mate);
        if(sale.ok)dirty=true;
        return sale.ok?sale.receipt:null;
      }}:null,
      visitor:id=>leaving.get(id)||book.visitor(id), player:()=>actor?.state||null,
      obstructed:(x,z)=>root.PVT_RAVE_GROVE?.collides(x,z,.315,layout?.lot)===true||
        (!localStage&&root.PVT_RAVE_PAISAGEM?.collides(x,z,.315)===true)||nativeSolid?.(x,z,.292,scene.floor(x,z),1.68)===true,
      quote:id=>accepts(id)&&book.offer(id),
      admit(id) {
        if(!accepts(id))return false;
        const sale=book.admit(id,true);
        if(!sale.ok)return false;
        dirty=true;admissionAt=performance.now();
        return true;
      },
      report(kind,item,basket,unit) {
        if(!current())return;
        if(kind==='full')power.barHype(-.48);
        if(!managing&&kind==='ticket')FX?.local('ticket',actor?.state,layout.site.land.gate);
        if(!managing&&kind==='sold')FX?.local('drink',actor?.state,servicePin(unit||'bar')||layout.site.land.counter);
        if(kind==='sold'&&nearStation('bar',unit||'bar')&&!lastCue)lastCue=item==='water'?'Água servida':'Pedido servido';
        if(kind==='ticket'&&nearStation('gate'))lastCue='+ R$ '+item+'  ·  Entrada';
      },
      atlasCount:8,capacity:132,session:CAMPAIGN.routeSession(profile,BOOT_EPOCH)
    });
    return { route: nextRoute, bar: nextBar };
  }
  function bindRoute(next) { route = next.route; bar = next.bar; }
  function campaignOptions(profile) {
    return { expected: CAMPAIGN.checkpoint(profile), Operations: root.PVT_RAVE_OPERATIONS,
      Ledger: root.PVT_RAVE_LEDGER, operationOptions: operatingOptions(), loadKeys: currentLoadout(false,officeDelivered(profile.campaign.frontier)?profileCatalog(profile):catalogModel) };
  }
  function acceptCampaignPlan(plan, nextRoute, token = generation) {
    generation = token;
    campaign = plan.profile.campaign;
    run = plan.profile.run;
    ledger = plan.ledger;
    operations = plan.operations;
    bindRoute(nextRoute);
    updateLoad();
    lastSavedAt = performance.now();
  }
  function planBosqueClose(source,options,Archive,fuelKind='bosque-fuel'){
 const pending=source.run.bosque?.pending;
 let closing=source;
 if(pending){
  const tmp=options.Ledger.create(source.ledger);
  if(!tmp.refund(fuelKind,pending.id).ok)throw Error('O pedido do Bosque ainda não foi estornado.');
  closing={...source,ledger:tmp.exportProfile(),run:{...source.run,bosque:{...source.run.bosque,pending:null}}};
 }
 const plan=Archive.compactNight(closing,options);
 if(closing.campaign.midia)plan.profile=centralMarketing().onClose(closing,plan.profile);
 if(pending)plan.sourceEnvelope=JSON.stringify(source);
 return plan;
}
  // The active save belongs to the coming opening from 07:00 on. Old
  // receipts are archived once. The old crowd only walks to the exit.
  let closeAttempted=false,dawnCrossing=null,dawnReceipt=null;
  const dawnNightKey=()=>campaign.id+":"+campaign.night;
  const dawnDue=op=>run.build&&!FESTIVAL&&!!op?.outcome&&
    Number.isSafeInteger(op.nightMs)&&op.elapsedMs>=op.nightMs;
  const dayReady=()=>inDay()&&!MENU_ONLY&&!!writer?.owns()&&!transitionBusy&&!closingPage&&
    !venueInstallBusy&&!cashFailure&&!slotNavigation;
  function dawnPriority(){
    const state=writer?.standard?.state?.();
    return !!(state?.mapWon||state?.campaignWon);
  }
  function dawnCurrent(p){
    return !!p&&inDay()&&campaign.id===p.id&&campaign.night===p.night&&
      campaign.history?.lastArchiveKey===p.archiveKey&&campaign.lastReview?.number===p.number;
  }
  function dayAdvanceIssue(op=operations.snapshot()){
    if(!inDay()||FESTIVAL)return "";
    // Depot.orders stores only unsettled cargo. pendingOrder reads the paid opening/normal diesel order.
    const cargo=!!run.depot?.orders?.length,diesel=!!pendingOrder(op);
    return cargo&&diesel?"Carga e diesel a caminho.":cargo?"Carga a caminho.":diesel?"Diesel a caminho.":"";
  }
  const dawnDecisionReady=()=>dayReady()&&!audioBusy&&!root.document.hidden&&!dayAdvanceIssue()&&
    !dawnPriority()&&!criticalPhase(operations.snapshot());
  const dawnAllowsAdvance=p=>dawnCurrent(p)&&dawnDecisionReady();
  function presentDawnReceipt(view){
    const receipt=dawnReceipt;
    if(!receipt)return;
    if(!dawnCurrent(receipt)||view.op.outcome||view.critical?.phase||view.festivalDead||dawnPriority()){
      dawnReceipt=null;return;
    }
    if(!view.started||!view.writable||view.busy||root.document.hidden||ui.session?.active?.()||
       root.PVT_RAVE_FILM_LIVE?.active?.())return;
    // Consuma antes de pausar. Uma renderização, recarga ou Retomar não cria novo fechamento.
    dawnReceipt=null;
    ui.session?.dawn?.(receipt);
  }
  function autoClose(op){
    if(!dawnDue(op)||closeAttempted||!mayOperate()||venueInstallBusy||audioBusy||slotNavigation||cashFailure)return;
    closeAttempted=true;
    void prepareNextNight();
  }
  async function prepareNextNight() {
    if (FESTIVAL || !mayOperate() || venueInstallBusy || audioBusy || !operations?.snapshot?.().outcome) return;
    const toDay=!!run.build,wasManaging=managing,closedNight=dawnNightKey();
    const closing=operations.snapshot();
    if(criticalPhase(closing))return;
    let source;
    try { source = storeEnvelope(); }
    catch (error) { noticeSet('A noite ainda não foi guardada. ' + error.message); return; }
    catalogCancel(false);
    transitionBusy = true;
    playArmed = false;
    deck?.pause?.();bosquePause();
    const nextToken = generation + 1;
    let result = 'Não foi possível preparar a próxima noite.';
    try {
      noticeSet('Fechando o caixa e guardando os recibos da noite…');
      const review=NIGHTS.review(campaign,operations.snapshot(),ledger.snapshot(),route.summary().stats,onlineGear(operations.snapshot()));
      const plan = planBosqueClose(source, {...campaignOptions(source),loadKeys:currentLoadout(true),allowRecovery:true}, ARCHIVE, BOSQUE.fuelKind);
      plan.profile.campaign.reputation=review.next;
      plan.profile.campaign.lastReview={title:NIGHTS.charter(viewCampaign()).title,met:review.met,count:review.objectives.length,
        previous:campaign.reputation??35,reputation:review.next,success:review.success};
      const creditFee=plan.ledger.settleDebt();
      // The new period owns its instalment. The preceding archival receipt remains immutable.
      plan.ledger.settleCritical(plan.profile.campaign.night,CAMPAIGN.setupQuote(plan.operations.snapshot()).cents/100);
      plan.profile.ledger=plan.ledger.exportProfile();
      plan.profile.run.business=TY.opening(run.business||TY.read(undefined));
      delete plan.profile.run.circus;
      plan.profile.campaign.lastReview.financeFee=creditFee;
      if(toDay){
        const op=operations.snapshot(),report=plan.profile.campaign.lastReview;
        Object.assign(report,{number:campaign.night,base:run.reputationRoad?.base??report.previous,
          outcome:op.outcome,goals:review.objectives,totals:plan.archive.totals,cash:plan.profile.ledger.cash,
          statement:ARCHIVE.statement(plan.archive.totals,plan.archive.receipts)});
        const flow=source.run.flow,departures=(flow?.people||[]).map(p=>({id:p.row.id,...ledger.visitor(p.row.id)}));
        plan.profile.run.day={ms:0,departures};
        if(departures.length)plan.profile.run.flow=flow;
      }
      plan.archive.review=plan.profile.campaign.lastReview;
      if(plan.profile.run.bosque)plan.profile.run.bosque={...plan.profile.run.bosque,pending:null,crew:null};
      plan.profile.run.services=SERVICES.nextCleaningTurn(run.services);
      const nextRoute = buildRoute(plan.ledger, plan.operations, plan.profile, nextToken);
      const lease = writer;
      await ARCHIVE.commitCompactedNight(plan, {
        exclusive: work => lease.exclusive(work), readProfile: () => lease.readActive(),
        writeProfile: value => lease.write(value), appendArchive: row => lease.appendArchive(row)
      });
      if (!lease.owns() || closingPage) return;
      acceptCampaignPlan(plan, nextRoute, nextToken);
      venuePauseLocked=true;closeAttempted=false;retryArm=false;
      managing=false;uiFocus=null;ui?.reset?.();
      openingBucketMs = 0;
      openingFailure = false;
      modeLastAt = 0;
      const prior = plan.archive.totals;
      if(toDay){
        managing=wasManaging;uiFocus=managing&&localAccess()?'stage':null;
        if(managing)ui?.openMap?.(uiFocus?'overview':'region');
      }
      if(toDay&&dawnCrossing===closedNight){
        dawnCrossing=null;
        dawnReceipt=Object.freeze({id:campaign.id,night:campaign.night,
          archiveKey:plan.archive.key,number:campaign.lastReview.number});
      }
      result = toDay?'07:00 · '+prior.tickets+' ingressos · '+(prior.barSales+prior.foodSales)+' pedidos. A próxima abertura é às 22h.':
        'Noite ' + campaign.night + ' preparada. Noite anterior: ' + prior.tickets + ' ingressos e ' +
        prior.barSales + ' vendas. ' + (plan.requiresPreflightFuel ?
        'Peça uma reserva paga no gerador antes de tocar.' : 'O caixa e o equipamento continuam. Toque quando quiser abrir.')+
        (creditFee?' Dívida vigente: +'+moneyText(creditFee)+' de juros, sem débito no caixa.':'');
    } catch (error) {
      result = 'Não avancei a noite. O progresso anterior está salvo. ' + error.message;
    } finally {
      transitionBusy = false;
      if (mayOperate()) noticeSet(result);
    }
  }
  function clearDepartures(){
    if(!run.day?.departures.length)return;
    run.day={...run.day,departures:[]};
    delete run.flow;
    bindRoute(buildRoute(ledger,operations,{...currentEnvelope(),run}));
    dirty=true;
  }
  function endDay(skip=false){
    if(appPaused||!dayReady())return false;
    const issue=skip?dayAdvanceIssue():"";
    if(issue){noticeSet(issue+" Aguarde a entrega para avançar.");return false;}
    const before=currentEnvelope();
    try{
      const jump=skip?TY.DAY-run.day.ms:0;
      if(jump){
        // Festival advances the daytime clock with paid deliveries still pending.
        let left=FESTIVAL?0:jump;
        while(left&&run.preflightFuel){
          const delta=Math.min(left,1000),src=currentEnvelope();
          const plan=CAMPAIGN.openingFuel(src,campaignOptions(src),delta);
          ledger=plan.ledger;operations=plan.operations;campaign=plan.profile.campaign;run=plan.profile.run;
          left-=delta;
        }
        if(!FESTIVAL)depotTick(jump,true);
        townTime+=jump;townStep=0;
      }
      delete run.day;delete run.flow;
      bindRoute(buildRoute(ledger,operations,{...currentEnvelope(),run}));
      updateLoad();
      venuePauseLocked=true;modeLastAt=0;
      storeEnvelope();dirty=false;
      if(!run.preflightFuel)openingBucketMs=0;
      noticeSet('22:00 · Noite '+campaign.night+' pronta. Dê Play para abrir a pista.');
      return true;
    }catch(e){
      restoreAccount(before);
      failCash('A abertura ficou pausada. '+e.message);
      updateUI();return false;
    }
  }
  function daytime(dtMs){
    if(!mayOperate()||cashFailure||!inDay())return;
    if(run.day.departures.length){
      if(!route.clear)route.tick(dtMs/1000,{closed:true,open:false,barOpen:false,
        conditions:{...rulesFor(operations.snapshot()),mainLive:false,hold:true,bosque:0}});
      if(route.clear)clearDepartures();
    }
    const ms=run.day.ms+dtMs;
    if(ms>=TY.DAY){endDay(false);return;}
    run.day.ms=ms;
    if(dirty)saveTick();
  }
  function configureOpeningFuel(elapsedMs,purchase,startConcurrent=false) {
    // While playing, there is only one principal commit for the delivery. Keep the exact current world/ledger.
    const source = startConcurrent||run.preflightFuel?.playOpeningUnits!==undefined?currentEnvelope():storeEnvelope();
    const plan = CAMPAIGN.openingFuel(source, {...campaignOptions(source),purchase,startConcurrent}, elapsedMs);
    const nextRoute = buildRoute(plan.ledger, plan.operations, plan.profile);
    writer.write(plan.profile);
    acceptCampaignPlan(plan, nextRoute);
    return plan;
  }
  function preflightFault(error) {
    openingFailure=true;
    failCash('Entrega pausada por falha ao salvar. Reabra para retomar sem nova cobrança. '+error.message);
    noticeSet(cashFailure);
  }
  function preflightTick(dtMs) {
    const delivery=run.preflightFuel;
    if (!delivery) return false;
    if (openingFailure) return true;
    if (!dtMs) return false;
    try {
      if(delivery.playOpeningUnits!==undefined){
        // Cut at the end of this frame. Saving the run also saves this exact ETA.
        if(dtMs<delivery.remainingMs)run.preflightFuel={...delivery,remainingMs:delivery.remainingMs-dtMs};
        else if(configureOpeningFuel(delivery.remainingMs).delivered)noticeSet('Diesel da montagem recebido.');
        return false;
      }
      openingBucketMs+=dtMs;
      if(openingBucketMs>=250){
        const step=Math.min(openingBucketMs,1000);
        openingBucketMs-=step;
        if(configureOpeningFuel(step).delivered){
          openingBucketMs=0;
          noticeSet('Diesel da montagem recebido. A pista só abre com Play.');
        }
      }
      return false;
    }catch(error){preflightFault(error);return true;}
  }
  function closeProfile() {
    if (closingPage) return;
    closingPage = true;
    showCue?.dispose();bosquePause();
    transportIntent++;
    playArmed = false;
    try { deck?.pause?.(); } catch (_) {}
    try { if (!MENU_ONLY && ui && writer?.owns() && !transitionBusy && !venueInstallBusy && !slotNavigation) storeEnvelope(); } catch (_) {}
    writer?.close();
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (uiTimer) clearInterval(uiTimer);
  }

  function actualCrowdConfig() {
    const all=root.PVT_NPC_CATALOG?.entries||[];
    const entries=PLACE.selected.map(i=>all[i]).filter(e=>e?.npc&&e.atlas?.texture&&e.atlas.sourceRects?.length===8);
    if(entries.length<4)throw Error('O catálogo de público do PVT não iniciou.');
    const atlases=entries.map(e=>({...e.atlas})),fish=root.PVT_RAVE_SHOALS,art=root.PVT_RAVE_TOWN_ART;
    const fishEntries=fish?.keys?.map(k=>all.find(e=>e.key===k&&e.npc&&e.atlas?.texture&&e.atlas.rects?.length===8));
    if(!localStage&&fishEntries?.length===3&&fishEntries.every(Boolean)){
      fishVisible=fish.create(root.PVT_RAVE_LITORAL,atlases.length);atlases.push(...fish.pages(fishEntries));}
    else fishVisible=[];
    if(art){const townPages=art.atlasesForMap?.(root.PVT_MAPS.current()?.id)??art.atlases;
      if(townPages.length+atlases.length>32)throw Error('O elenco do Litoral excede o acervo do jogo.');
      townAtlasOffset=atlases.length;atlases.push(...townPages);}
    psyAtlasIndex=-1;
    if(!MENU_ONLY&&!localStage&&MAP_ID===root.PVT_RAVE_PLAY_MODES.ORIGIN&&MYTH){
      const extra=[MYTH.atlas];
      if(MYTH.mayorAtlas){
        // The original mayor pixels are unchanged in the left 1280 columns;
        // Psy occupies a separated area of the same page. UV remapping keeps
        // every pre-existing frame at the same pixel coordinates.
        const mayor=MYTH.mayorAtlas,psy={"name":"psy","texture":"/__rave-town/psy.png","width":480,"height":528,"frames":{"psy-idle":{"aspect":0.6818181818181818,"rects":[[0.0,0.0,0.25,0.3333333333333333],[0.0,0.0,0.25,0.3333333333333333],[0.25,0.0,0.25,0.3333333333333333],[0.25,0.0,0.25,0.3333333333333333],[0.5,0.0,0.25,0.3333333333333333],[0.5,0.0,0.25,0.3333333333333333],[0.75,0.0,0.25,0.3333333333333333],[0.75,0.0,0.25,0.3333333333333333]]},"psy-walk":{"aspect":0.6818181818181818,"rects":[[0.0,0.3333333333333333,0.25,0.3333333333333333],[0.0,0.6666666666666666,0.25,0.3333333333333333],[0.25,0.3333333333333333,0.25,0.3333333333333333],[0.25,0.6666666666666666,0.25,0.3333333333333333],[0.5,0.3333333333333333,0.25,0.3333333333333333],[0.5,0.6666666666666666,0.25,0.3333333333333333],[0.75,0.3333333333333333,0.25,0.3333333333333333],[0.75,0.6666666666666666,0.25,0.3333333333333333]]}}};
        if(mayor.width!==1280||mayor.height!==1280)throw Error('Atlas original do prefeito mudou.');
        const frames=Object.fromEntries(Object.entries(psy.frames).map(([id,f])=>[id,{...f,
          rects:f.rects.map(([x,y,w,h])=>[(1304+x*480)/1792,y*528/1280,w*480/1792,h*528/1280])}]));
        extra.push({...mayor,texture:'/__rave-town/psy-prefeito.png',width:1792,height:1280,
          rects:mayor.rects.map(([x,y,w,h])=>[x*1280/1792,y,w*1280/1792,h]),frames});
        psyAtlasIndex=atlases.length+1;
      }
      if(atlases.length+extra.length>32)throw Error('Elenco excede 32 páginas.');
      mythPages=atlases.length;atlases.push(...extra);
    }
    if(psyAtlasIndex<0&&atlases.length<32){psyAtlasIndex=atlases.length;atlases.push({"name":"psy","texture":"/__rave-town/psy.png","width":480,"height":528,"frames":{"psy-idle":{"aspect":0.6818181818181818,"rects":[[0.0,0.0,0.25,0.3333333333333333],[0.0,0.0,0.25,0.3333333333333333],[0.25,0.0,0.25,0.3333333333333333],[0.25,0.0,0.25,0.3333333333333333],[0.5,0.0,0.25,0.3333333333333333],[0.5,0.0,0.25,0.3333333333333333],[0.75,0.0,0.25,0.3333333333333333],[0.75,0.0,0.25,0.3333333333333333]]},"psy-walk":{"aspect":0.6818181818181818,"rects":[[0.0,0.3333333333333333,0.25,0.3333333333333333],[0.0,0.6666666666666666,0.25,0.3333333333333333],[0.25,0.3333333333333333,0.25,0.3333333333333333],[0.25,0.6666666666666666,0.25,0.3333333333333333],[0.5,0.3333333333333333,0.25,0.3333333333333333],[0.5,0.6666666666666666,0.25,0.3333333333333333],[0.75,0.3333333333333333,0.25,0.3333333333333333],[0.75,0.6666666666666666,0.25,0.3333333333333333]]}}});}

    // The approved sheet has at least seven transparent pixels below every
    // Psy pose. Exclude only that empty margin from its UVs; keep pixels,
    // width, mayor frames and the contact shadow on the actual floor.
    if(psyAtlasIndex>=0){
      const atlas=atlases[psyAtlasIndex];
      atlas.frames=Object.fromEntries(Object.entries(atlas.frames).map(([id,f])=>[id,
        {...f,rects:f.rects.map(([x,y,w,h])=>[x,y,w,h*169/176])}]));
    }
    return {atlases,people:[],fullCatalog:entries.length===PLACE.selected.length,peopleProvider:()=>crowdRenderer?.cast?.()||route?.peopleProvider?.()||[]};
  }

  function hideNativeMusicGlyph() {
    const audio = root.TAISKAR_PVT_AUDIO;
    if (typeof audio?.draw !== 'function') return;
    // The note and its rainbow orbit are only scene geometry. Keep the real
    // deck, analyzer, spatial graph, and all other API methods unchanged.
    const scoped = Object.freeze({
      ...audio,
      draw(...args) {
        if (root.PVT_MAPS?.current?.()?.id !== MAP_ID) return audio.draw(...args);
      }
    });
    root.TAISKAR_PVT_AUDIO = scoped;
    root.addEventListener('pagehide', () => {
      if (root.TAISKAR_PVT_AUDIO === scoped) root.TAISKAR_PVT_AUDIO = audio;
    }, { once: true });
  }

  function startRuntime(s) {
    if (playerReady || !activeMode) return;
    playerReady = true;
    try {
      if (!auditMode()) throw Error('O mapa limpo ou os módulos nativos não passaram pela validação.');
      if (!operations) throw Error('O quadro operacional não passou pelo boot do mapa.');
      updateLoad();
      bindRoute(buildRoute(ledger, operations, currentEnvelope()));
      syncVenueOwnership();
      deck = root.TAISKAR_PVT_AUDIO?.audioDeck?.('stage1') || null;
      syncBosque();
      if (!deck) throw Error('O transporte de áudio nativo do palco stage1 não iniciou.');
      hideNativeMusicGlyph();
      showCue=SHOW?.install({isActive:()=>root.PVT_RAVE_MODE.isActive(),floor:scene.floor,
        readState:()=>{const power=operations?.snapshot?.();return {power,deck,owned:kit,online:onlineGear(power||{}),
          playing:audioLive(),stage:kit.stage,height:layout.space.height,space:layout.space,lot:layout.lot,frame:layout.site.frames?.stage,laserSetup:run.laserSetup,
          aimPreview:managing?ui?.aimPreview?.():null,
          fogSetup:managing?(ui?.fogPreview?.()??run.fogSetup):run.fogSetup,vjLook:managing?(ui?.vjPreview?.()??run.vjLook):run.vjLook};}});
      // Never autoplay; all playback starts from a user gesture after Full is ready.
      deck.setMode('full').catch(() => {});
      if(!MENU_ONLY){
        storeEnvelope();
        if(writer.saveInfo?.()?.recovered){
          notice='Cópia recuperada. Confira a partida antes de continuar.';lastNotice=performance.now();
          const restored=new URL(root.location.href);restored.searchParams.delete('recuperar');
          try{root.history?.replaceState(root.history.state,'',restored.href);}catch{}
        }
      }
      if(SLOT_RUNTIME.selected){
        started=true;
        root.PVT_PERSPECTIVE?.set?.(true);
      }
      if(roofNotice){notice=roofNotice;lastNotice=performance.now();roofNotice='';}
      createUI();
      if (openingStoryPending) {
        openingStoryPending = false;
        story.enqueue('abertura');
      }
      if(started&&run.build&&!complete())openMap('overview');
      heartbeatTimer = root.setInterval(() => fetch('/__rave/heartbeat', { cache: 'no-store' }).catch(() => {}), 20000);
      uiTimer = root.setInterval(updateUI, 140);
      updateUI();
    } catch (error) {
      initError = error.message || 'A experiência nativa não inicializou.';
      showFailure(initError);
      writer?.close();
    }
  }

  // Construction is a single commit across the ledger, the 3D scene, the
  // speaker/lighting catalogues and the saved venue. A preview writes nothing.
  function buildQuote(id,model){
    const q=BUILD.quote(id,model,run.build,layout.lot,NIGHTS.charter(viewCampaign()),spendable(),paid);
    if(!FESTIVAL&&q.tier>=TY.permit.block){
      q.ok=false;q.reason='Requer Alvará de Festival e '+WORK.plots[q.tier].name+'.';
    }
    if(FESTIVAL)q.reason=q.reason.replace('Noite ','Dia ');
    if(id==='stage'&&q.own&&!model)q.label=WORK.parts[run.rig.stage].name;
    return q;
  }
  const preferredRig=(id,model)=>id==='stage'&&model?{...run.rig,stage:model}:run.rig;
  function previewPad(id,model,origin){
    const rig=preferredRig(id,model),options={floor:scene.floor,origin,occupied:[actor.state,...route.snapshot()],
      other:!!origin&&buildQuote(id,model).installed&&(!model||id!=='stage'||model===run.rig.stage)};
    if(origin&&BUILD.table[id].rotate){
      const chosen=BUILD.suggest(id,rig,layout.lot,run.build,model,{...options,keepTurn:true});
      if(constructionCheck(id,chosen,model).ok)return chosen;
    }
    return BUILD.suggest(id,rig,layout.lot,run.build,model,options);
  }
  const isEditing=()=>!!run.build&&managing&&localAccess()&&mayOperate()&&!cashFailure&&!operations.snapshot().outcome;
  function canChange(id,remove,op=operations.snapshot()){
    const pads=run.build.pads,current=pads[id];
    if(!current)return remove?'A estrutura não está no terreno.':'';
    if(remove&&['stage','gate','generator'].includes(id)&&op.started)return FESTIVAL?'Uma estrutura essencial pode ser movida durante o Festival.':'Guarde a estrutura na montagem da próxima noite.';
    if(remove&&['stage','gate','generator'].includes(id)&&(playArmed||bosqueArmed))return 'Pause a festa para desmontar.';
    if(id==='depot'&&run.depot.orders?.length)return 'Aguarde as entregas em trânsito.';
    if(id==='generator'&&(op.pending||run.preflightFuel))return 'Aguarde a entrega de diesel.';
    if(id==='bosque'&&(run.bosque?.pending||bosqueArmed))return 'Pause o Bosque e conclua a entrega de diesel.';
    if(id==='circus'&&PROD.records(run.circus).some(x=>x.until>op.elapsedMs))return 'Espere terminar a programação do circo.';
    const type=BUILD.group(id);
    if(remove&&['bar','food','wc'].includes(type)&&pads[id===type?type+'2':type+'3']&&id!==type+'3')
      return 'Guarde primeiro a última unidade.';
    const guests=route.snapshot();
    if(id==='gate'&&!route.clear)return run.intermission?'Aguarde o fim do intervalo para mover a portaria.':FESTIVAL?'Faça um intervalo na portaria para liberar o acesso.':'Aguarde o recinto esvaziar para mover a portaria.';
    if(guests.some(q=>q.unit===id||id==='bosque'&&q.state.startsWith('bosque-')||
      id==='circus'&&q.state.startsWith('circus-')))return 'Aguarde o fim do atendimento neste posto.';
    return '';
  }
  function buildingView(){
    if(!run.build)return null;
    const offeredDecor=new Set();
    const visible=BUILD.catalog.filter(k=>{
      if(!k.decor||run.build.pads[k.id]||paid(k.kind,k.price))return true;
      if(offeredDecor.has(k.decor))return false;
      offeredDecor.add(k.decor);return true;
    });
    const cards=visible.map(k=>{
      const model=k.id==='canopy'?(run.build.pads.canopy?.model||'nave'):undefined;
      const q=buildQuote(k.id,model);
      return {...q,where:run.build.pads[k.id]||null};
    });
    return {pads:run.build.pads,cards,ready:complete(),missing:BUILD.missing(run.build),
      reserve:BUILD.reserve(paid),available:funds(),opening:!operations.snapshot().started};
  }
  const canReflow=()=>isEditing()&&(!operations.snapshot().started||FESTIVAL)&&!playArmed&&!bosqueArmed&&route.clear;
  function rearrange(model,origin){
    if(!canReflow()||!buildQuote('stage',model).ok)return null;
    const locked=Object.keys(run.build.pads).filter(k=>canChange(k,false));
    return BUILD.reflow(preferredRig('stage',model),layout.lot,run.build,{origin,locked,
      actor:actor.state,floor:scene.floor,accept:(pad,changes)=>constructionCheck('stage',pad,model,false,changes).ok});
  }
  function constructionCheck(id,p,model,remove=false,changes){
    if(!isEditing()||!BUILD.table[id])return {ok:false,error:'Abra Construir perto da festa.'};
    const offer=buildQuote(id,model),rig=preferredRig(id,model);
    const pad=remove?null:BUILD.pin(id,p,p?.r,model);
    let next=BUILD.edit(run.build,id,pad);
    const shifted=changes?Object.keys(changes):[];
    if(shifted.length){
      if(id!=='stage'||remove||!canReflow())return {ok:false,error:FESTIVAL?'Esvazie o recinto e pause a festa antes de reorganizar.':'Reorganize antes de abrir a portaria.'};
      for(const key of shifted){
        const prev=run.build.pads[key],q=changes[key];
        if(!Object.hasOwn(run.build.pads,key)||!prev||!BUILD.table[key]?.rotate||key==='stage'||
          !q||![q.x,q.z].every(Number.isFinite)||!Number.isInteger(q.r)||
          !BUILD.same(q,BUILD.pin(key,q,q.r,prev.model)))return {ok:false,error:'Revise as posições propostas.'};
        const reason=canChange(key,false);
        if(reason)return {ok:false,error:reason};
        next=BUILD.edit(next,key,BUILD.pin(key,q,q.r,prev.model));
      }
    }
    const previous=run.build.pads[id];
    const stationary=!remove&&BUILD.same(previous,pad)&&rig.stage===run.rig.stage&&
      shifted.every(key=>BUILD.same(run.build.pads[key],next.pads[key]));
    const restrictions=canChange(id,remove);
    const survey=BUILD.validate(next,rig,layout.lot,{id,floor:scene.floor,skipPaths:true,wcUnits:unit=>serviceTiers(unit).wc});
    const cost=remove?0:offer.cost;
    const failed=msg=>({...survey,ok:false,error:msg,cost});
    if(!remove&&!offer.ok)return failed(offer.reason);
    if(restrictions)return failed(restrictions);
    if(!survey.ok)return failed(survey.error);
    if(stationary)return {...failed('Posição atual. Escolha um novo ponto ou use Sugerir.'),stationary:true};
    // Use the real PA footprint and installed circuits in the quote. In
    // particular, stored structures bring their equipment back on line.
    const proposed=survey.layout,op=operations.snapshot(),env=workEnv(null,rig,proposed);
    let future;
    try{
      if(next.pads.stage&&(id==='stage'||id==='canopy')){
        for(const unit of catalogModel.own){
          const rec=catalogModel.state.placed[unit.id];
          if(rec)WBN.fit(unit,rec,env,{legacy:true});
        }
      }
      future=BUSINESS.build(rig,catalogModel,env,paid,viewCampaign(op)).kit;
    }catch(e){return failed(e.message||'Revise os encaixes do PA.');}
    if(proposed.nav.reason)return {...failed(proposed.nav.reason),conflict:proposed.nav.conflict};
    if(proposed.spots.length<proposed.capacity)return failed('Libere '+(proposed.capacity-proposed.spots.length)+' lugares na pista e os acessos ao PA.');
    const occupied=p=>SITE.collides(p.x,p.z,.36,proposed)&&!SITE.collides(p.x,p.z,.36,layout);
    if(occupied(actor.state))return failed('Afaste seu personagem da construção.');
    const positions=route.snapshot();
    if(positions.some(occupied))return failed('Espere o público liberar o espaço.');
    if(!remove&&id!=='gate'&&id!=='depot'){
      const trapped=n=>n.z<15&&n.z>proposed.lot.back&&n.x>proposed.lot.left&&n.x<proposed.lot.right&&
        !proposed.nav.onFloor(n)&&!proposed.nav.inLine(n)&&!proposed.nav.accessible(n)&&
        (layout.nav.accessible(n)||layout.nav.onFloor(n));
      if([actor.state,...positions].some(trapped))return failed('Deixe uma passagem para quem está aqui.');
    }
    if(!remove&&id==='stage'&&positions.length){
      const movesFloor=!BUILD.same(previous,pad)||proposed.pisteZ!==layout.pisteZ;
      if(movesFloor&&positions.some(n=>proposed.nav.onFloor(n)))
        return failed('Escolha uma pista livre. O público vai caminhar até ela.');
    }
    if(!remove&&['bar','food','wc'].includes(BUILD.group(id))&&positions.some(n=>proposed.nav.inLine(n)&&!layout.nav.inLine(n)))
      return failed('Aguarde o público sair da área da fila.');
    if(positions.some(q=>q.slot!==null&&!proposed.spots.includes(q.slot))||route.summary().admittedInside>proposed.capacity)
      return failed('A pista ainda tem lugares ocupados nessa área.');
    if(!remove&&id!=='canopy'&&id!=='depot'&&id!=='gate'){
      const part=survey.items.find(m=>m.id===id);
      if(part?.mass.some(k=>[actor.state,...positions].some(n=>BUILD.inside(n,k,.32)&&!layout.site.items
        .some(o=>o.id===id&&o.mass.some(b=>BUILD.inside(n,b))))))return failed('Há alguém dentro da área de montagem.');
    }
    const peak=NIGHTS.charter(viewCampaign(op)).kind==='grid'&&op.phase.id==='peak';
    const watts=BUSINESS.load(BUSINESS.online(future,run,op),catalogModel,rig,peak);
    const seconds=Math.floor(op.fuelMl/burnRate({...op,demandWatts:watts}));
    const shaded=proposed.tent?proposed.spots.filter(i=>{const q=proposed.seatPoints[i];return proposed.shadeAt(q.x,q.z);}).length:0;
    return {...survey,offer,cost,rig,pad,next,watts,seconds,shade:Math.round(100*shaded/Math.max(1,proposed.spots.length))};
  }
  async function commitConstruction(id,p,model,remove=false,liveQuote,changes){
    if(!isEditing()||venueInstallBusy||audioBusy)return {ok:false,error:'Aguarde a montagem.'};
    let q=constructionCheck(id,p,model,remove,changes);
    if(!q.ok)return {ok:false,error:q.error};
    const token=generation,quote=q.cost,begin=layout.site.signature;
    if(liveQuote!==undefined&&liveQuote!==quote)return {ok:false,error:'O preço mudou. Confira a prévia.'};
    const map=root.PVT_MAPPING;
    venueInstallBusy=true;
    try{
      updateUI();
      if(!remove&&['stage','canopy','bosque'].includes(id)){
        const keys=id==='canopy'?[TENT.byId.get(q.pad.model).key]:id==='stage'?
          [...PLACE.builtins,...WORK.keys(q.rig),...catalogModel.own.filter(u=>catalogModel.state.placed[u.id]).map(u=>CAT.display(u,catalogModel.state).key)]:
          [CAT.bySku.get('prisma').key];
        if(await prepareNativePvt([...new Set(keys)])!==true)throw Error('Não foi possível preparar a estrutura.');
      }
      if(!guardEpoch(token)||!isEditing()||layout.site.signature!==begin||map.inTransaction())
        throw Error('A planta mudou durante a preparação.');
      q=constructionCheck(id,p,model,remove,changes);
      if(!q.ok||q.cost!==quote)throw Error(q.error||'Confira o preço novamente.');
      const before=currentEnvelope(),oldMap=map.exportProfile(),oldStages=root.PVT_STAGES.exportProfile();
      const actors=[actor.state,...route.peopleProvider()].filter(o=>Number.isFinite(o.y)&&!nativeSolid(o.x,o.z,.32,o.y,1.68));
      try{
        if(q.cost&&!ledger.charge(q.offer.kind,q.cost,'kit:'+q.offer.kind+':'+BOOT_EPOCH).ok)
          throw Error('O caixa não confirmou esta compra.');
        const nextRig=WORK.read(q.rig,paid);
        run={...run,build:q.next,rig:nextRig,canopyModel:q.next.pads.canopy?.model||'none'};
        if(id==='bosque'&&!remove&&!run.bosque)run.bosque=BOSQUE.initial();
        bosqueCache=null;
        if(id==='stage'||id==='canopy'){
          const mapped=mappingPlan(oldMap);
          map.importProfile(mapped.profile);
          validateExtras(map,mapped.extras);
          if(!WORK.matches(map,run.rig,mapped.physical.site.frames))throw Error('Falha ao alinhar o palco.');
          if(mapped.tent&&TENT.active()?.key!==mapped.tent.key)throw Error('O teto não encaixou.');
        }
        updateLoad();
        const planned=layout;
        if(planned.nav?.reason||planned.spots.length<planned.capacity)throw Error(planned.nav?.reason||'O PA bloqueia a pista.');
        if(actors.some(o=>nativeSolid(o.x,o.z,.32,o.y,1.68)))throw Error('Afastem-se da área de montagem.');
        if(kit.lights&&showCue&&!showCue.ready('lights'))throw Error('Confira as posições de luz do palco.');
        route.relocate(planned);
        storeEnvelope();
      }catch(e){
        map.importProfile(oldMap);root.PVT_STAGES.importProfile(oldStages);
        bosqueCache=null;restoreAccount(before);
        throw e;
      }
      try{map.save();}catch(_){}
      pauseOnTrip();FX?.play(remove?'tap':'install',.43);
      if(story && !remove && q.cost > 0) story.enqueue(STORY.build(q.offer.kind));
      const msg=remove?q.offer.label+' guardado. Remontagem gratuita.':
        q.offer.label+(q.cost?'  ·  −'+moneyText(q.cost):'  ·  Sem cobrança');
      return {ok:true,message:msg+(operations.snapshot().tripped?'  ·  Disjuntor aberto.':'')};
    }catch(e){return {ok:false,error:e.message||'Montagem cancelada.'};}
    finally{venueInstallBusy=false;updateUI();}
  }

  function safeFootprint(rig){
    if(run.build){
      const check=BUILD.validate(run.build,rig,WORK.plot(paid),{floor:scene.floor,wcUnits:id=>serviceTiers(id).wc});
      if(!check.ok)throw Error(check.error);
      return check.layout;
    }
    const raw=SITE.fixed(WORK.layout(rig,WORK.plot(paid)),serviceTiers('wc').wc),tent=TENT.resolve(run.canopyModel,paid),pos=actor.state;
    if(!TENT.clear(raw,tent))throw Error('Guarde a cobertura atual para liberar o novo palco.');
    const plan=TENT.cover(raw,tent);
    const guests=route.peopleProvider();
    if(SITE.collides(pos.x,pos.z,.4,plan)&&!SITE.collides(pos.x,pos.z,.4,layout))
      throw Error('Afaste-se da nova estrutura antes de confirmar.');
    if(route.summary().admittedInside>plan.capacity||route.snapshot().some(p=>p.slot!==null&&!plan.spots.includes(p.slot)))
      throw Error('Espere a pista esvaziar para reduzir o palco.');
    if(guests.some(p=>SITE.collides(p.x,p.z,.29,plan)&&!SITE.collides(p.x,p.z,.29,layout)))
      throw Error('Espere o público liberar a frente do palco.');
    return plan;
  }
  function commitRig(rig){
    const map=root.PVT_MAPPING,previous=map.exportProfile(),before=currentEnvelope();
    const plan=WORK.plan(CAT.strip(previous),rig,layout.site.frames),extras=planExtras(plan.profile,readCatalog(),rig);
    const nextLayout=safeFootprint(rig);
    const guests=route.peopleProvider().filter(p=>!nativeSolid(p.x,p.z,.315,p.y,1.68));
    try{
      map.importProfile(TENT.prepare(extras.profile,scene.floor,TENT.resolve(run.canopyModel,paid),nextLayout));
      validateExtras(map,extras);
      run.rig=rig;
      if(!WORK.matches(map,rig,layout.site.frames))throw Error('Faltou uma peça do conjunto.');
      const p=actor.state;
      if(nativeSolid(p.x,p.z,.36,p.y,1.68)||guests.some(o=>nativeSolid(o.x,o.z,.315,o.y,1.68)))
        throw Error('A frente do palco ainda está ocupada.');
      updateLoad();syncVenueOwnership();
      storeEnvelope();pauseOnTrip();
    }catch(error){
      map.importProfile(previous);
      run=before.run;
      ledger=root.PVT_RAVE_LEDGER.create(before.ledger);operations=restoredOperations();
      updateLoad();bindRoute(buildRoute(ledger,operations,before));
      throw error;
    }
    // Only the profile is authoritative. The ADM mapping can be regenerated on cold boot.
    try{map.save();}catch(_){}
  }
  function tentView(){
    if(run.build){
      const current=layout.tent;
      return {current:current?.id||null,pose:current?.pose||layout.site.land.dance,cards:TENT.catalog.map(item=>{
        const own=TENT.owned(item,paid),open=layout.lot.tier>=item.tier;
        return {id:item.id,key:item.original,label:item.label,tier:item.tier,night:item.night,rep:item.rep,price:item.price,
          description:item.description,dimensions:item.dimensions,owned:own,geometry:open,open,
          shade:current?.id===item.id?Math.round(100*kit.shade):0};
      })};
    }
    const current=TENT.resolve(run.canopyModel,paid),plan=SITE.fixed(WORK.layout(run.rig,WORK.plot(paid)));
    return {current:current?.id||null,pose:TENT.at(plan,current||TENT.catalog[0]).pose,cards:TENT.catalog.map(item=>{
      const own=TENT.owned(item,paid),open=plan.lot.tier>=item.tier,geometry=open&&TENT.clear(plan,item);
      return {id:item.id,key:item.original,label:item.label,tier:item.tier,night:item.night,rep:item.rep,price:item.price,
        description:item.description,dimensions:item.dimensions,owned:own,geometry,open,
        shade:Math.round(100*TENT.coverage(plan,item))};
    })};
  }
  async function installCatalogTent(id='nave'){
    if(run.build){
      if(!isEditing())return;
      return ui?.place?.('canopy',id==='none'?run.build.pads.canopy?.model:id,id==='none');
    }
    if(!shopValid()||!nearStation('stage'))return;
    const item=id==='none'?null:TENT.byId.get(id);
    if(!item&&id!=='none')return;
    const token=generation,begin=TENT.resolve(run.canopyModel,paid);
    const valid=()=>guardEpoch(token)&&!operations.snapshot().outcome&&uiFocus==='stage'&&managing;
    if(!valid()||id===(begin?.id||'none'))return;
    const own=!!item&&TENT.owned(item,paid),offer=()=>REP.need(item,NIGHTS.charter(viewCampaign()),spendable());
    const map=root.PVT_MAPPING;
    let oldMap=null,prior=null,changed=false,message='';
    venueInstallBusy=true;
    try{
      updateUI();
      if(item&&(!TENT.register()||await prepareNativePvt([item.key])!==true))throw Error('O modelo não carregou. Nenhuma cobrança.');
      if(!valid())return;
      if(map.inTransaction())throw Error('Conclua a montagem anterior primeiro.');
      const plan=SITE.fixed(WORK.layout(run.rig,WORK.plot(paid)));
      if(item){
        if(plan.lot.tier<item.tier)throw Error('Esta cobertura pede um terreno maior. Nenhuma cobrança.');
        if(!TENT.clear(plan,item))throw Error('A cobertura não cabe com este palco. Nenhuma cobrança.');
        if(!own&&!offer().ok)throw Error('Falta '+REP.missing(offer(),moneyText)+'.');
      }
      const nextLayout=TENT.cover(plan,item);
      if(route.snapshot().some(p=>p.slot!==null&&!nextLayout.spots.includes(p.slot)))
        throw Error('Espere o público liberar a área dos pilares. Nenhuma cobrança.');
      oldMap=map.exportProfile();prior=currentEnvelope();
      const bodies=[{...actor.state,r:.45,h:1.8},...route.peopleProvider().map(o=>({...o,r:.315,h:1.68}))];
      const blocks=o=>nativeSolid(o.x,o.z,o.r,Number.isFinite(o.y)?o.y:scene.floor(o.x,o.z),o.h);
      if(bodies.some(o=>SITE.collides(o.x,o.z,o.r,nextLayout)&&!SITE.collides(o.x,o.z,o.r,layout)))
        throw Error('Afaste-se dos postes para trocar a cobertura. Nenhuma cobrança.');
      const previouslyFree=bodies.filter(o=>!blocks(o));
      const next=TENT.prepare(oldMap,scene.floor,item,plan);
      changed=true;map.importProfile(next);
      if(item&&(TENT.active()?.key!==item.key||previouslyFree.some(blocks)))throw Error('Deixe o espaço da cobertura livre. Nenhuma cobrança.');
      if(item&&TENT.at(plan,item).anchors.some(p=>layout.mounts.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<.90)))
        throw Error('Um pilar encosta no PA montado. Nenhuma cobrança.');
      if(item&&!own&&!ledger.charge(item.kind,item.price,'install-'+SESSION_ID+'-canopy-'+item.id).ok)throw Error('Caixa insuficiente.');
      run.canopyModel=id;updateLoad();storeEnvelope();
      message=item?item.label+' montada'+(own?'':' · -'+moneyText(item.price))+' · sem consumo elétrico.':
        'Cobertura guardada no acervo. Monte de novo sem custo.';
    }catch(error){
      if(changed){map.importProfile(oldMap);run=prior.run;ledger=root.PVT_RAVE_LEDGER.create(prior.ledger);
        operations=restoredOperations();updateLoad();bindRoute(buildRoute(ledger,operations,prior));}
      message='Cobertura não instalada. '+error.message;
    }finally{venueInstallBusy=false;if(mayOperate())noticeSet(message);}
  }
  function buyNativePanel(){
    if(!mayOperate()||venueInstallBusy||cashFailure||uiFocus!=='stage'||!nearStation('stage'))return;
    const item=NIGHTS.investments.vj,n=NIGHTS.charter(viewCampaign());
    if(kit.vj||!kit.screen||n.night<item.night||n.reputation<item.rep||spendable()<item.price)return;
    transaction('stage',()=>{
      if(!showCue||!ledger.charge(item.kind,item.price,'install-'+SESSION_ID+'-vj').ok)throw Error('VJ indisponível.');
      updateLoad();if(!showCue.ready('vj'))throw Error('Não foi possível ativar a programação do VJ.');
      return 'VJ contratado · -'+moneyText(item.price);
    });
  }

  async function sculptureForm(value){
    if(!shopValid()||catalogPreview||recipePreview||ghost||typeof value!=='string')return;
    const [id,choice]=value.split('|'),m=catalogModel,token=generation;
    const u=m.own.find(p=>p.id===id),options=u&&CAT.forms[u.sku];
    if(!m.state.placed[id]||!options?.includes(choice)||choice===(m.state.forms?.[id]||options[0]))return;
    const key=CAT.lunarKey(choice);
    venueInstallBusy=true;
    let message='';
    try{
      updateUI();
      if(await prepareNativePvt([key])!==true)throw Error('A escultura não carregou.');
      if(!guardEpoch(token)||!managing||uiFocus!=='stage'||!mayOperate()||operations.snapshot().outcome||m!==catalogModel)return;
      const state=readCatalog({...m.state,forms:{...m.state.forms,[id]:choice}}).state;
      writeCatalog(state,true);
      message=spec().get(key).name+' em uso';
    }catch(e){message=e.message;}
    finally{venueInstallBusy=false;if(mayOperate())noticeSet(message);}
  }
  async function stageFinish(value){
    if(!shopValid()||catalogPreview||recipePreview||ghost)return;
    const token=generation,rig=run.rig,next={...rig},alt=WORK.finishes[rig.art];
    if(/^led-[0-3]$/.test(value)&&kit.screen){
      const mask=Number(value.slice(-1));
      if(mask===(rig.wings||0))return;
      if(mask)next.wings=mask;else delete next.wings;
      // The side screens belong to the set. Switching them does not remap the PA or the scene.
      return transaction('stage',()=>{
        run.rig=WORK.read(next,paid);
        kit={...kit,rig:run.rig};
        uiVersion++;
        return 'LED · '+WORK.displays[mask];
      });
    }else if(alt&&(value===alt.id||value===rig.art)){
      if(value===WORK.finish(rig).id)return;
      if(value===rig.art)delete next.finish;else next.finish=value;
    }else return;
    venueInstallBusy=true;
    let message='';
    try{
      updateUI();
      const valid=WORK.read(next,paid),art=WORK.finish(valid);
      if(art.key&&art.key!==WORK.finish(rig).key&&await prepareNativePvt([art.key])!==true)throw Error('A arte não carregou.');
      if(!guardEpoch(token)||run.rig!==rig||!mayOperate()||!managing||uiFocus!=='stage'||operations.snapshot().outcome)return;
      commitRig(valid);
      message=art.name+' em uso';
    }catch(e){message=e.message;}
    finally{venueInstallBusy=false;if(mayOperate())noticeSet(message);}
  }
  async function choosePart(id,confirmed=false){
    const part=WORK.parts[id],token=generation;
    if(!part||!shopValid()||run.rig[part.slot]===id)return;
    if(run.build&&part.slot==='stage')return ui?.place?.('stage',id);
    const valid=()=>guardEpoch(token)&&!operations.snapshot().outcome&&managing&&uiFocus==='stage';
    const have=WORK.owned(part,paid),n=NIGHTS.charter(viewCampaign());
    const offer=REP.need(part,n,spendable(),1,have);
    if(part.tier>kit.lot.tier)return noticeSet('Amplie o terreno até '+WORK.plots[part.tier].name+'.');
    if(!offer.ok)return noticeSet('Falta '+REP.missing(offer,moneyText)+'.');
    const target=forecastRig({...run.rig,[part.slot]:id});
    if(target>operations.snapshot().generatorWatts&&!confirmed)return noticeSet('O quadro vai desarmar com essa carga.');
    venueInstallBusy=true;
    let message='';
    try{
      updateUI();
      if(part.key&&await prepareNativePvt([part.key])!==true)throw Error('Não foi possível carregar o modelo.');
      if(!valid())return;
      const before=currentEnvelope();
      try{
        if(!WORK.owned(part,paid)&&!ledger.charge(part.kind,part.price,'install-'+SESSION_ID+'-'+id).ok)
          throw Error('Saldo insuficiente.');
        const rig=WORK.swap(run.rig,id,paid);
        commitRig(rig);
      }catch(err){restoreAccount(before);throw err;}
      FX?.play('install',.49);
      message=operations.snapshot().tripped?'Disjuntor aberto. Isole uma carga e rearme o gerador.':
        WORK.label(part,run.rig).name+' em uso'+(have?'':' · −'+moneyText(part.price));
    }catch(e){message=e.message;}
    finally{venueInstallBusy=false;if(mayOperate())noticeSet(message);}
  }
  function upgradeGenerator(chosen){
    transaction('generator',()=>{
      const item=BUSINESS.generator(paid).next;
      if(!item)throw Error('O banco de geradores já está completo.');
      if(chosen&&chosen!==item.kind)throw Error('Confira a próxima etapa do gerador antes de confirmar.');
      const req=REP.need(item,NIGHTS.charter(viewCampaign()),spendable());
      if(!req.ok)throw Error('Falta '+REP.missing(req,moneyText)+'.');
      if(!ledger.charge(item.kind,item.price,'grid-'+SESSION_ID+'-'+item.watts).ok)throw Error('Saldo insuficiente.');
      operations.setGenerator(item.watts);updateLoad();
      return item.label+' instalado · −'+moneyText(item.price);
    });
  }
  function expand(tier){
    const bought = transaction('stage',()=>{
      const current=layout.lot,next=(run.build?BUILD.lots:WORK.plots)[tier];
      if(!next||current.tier+1!==tier)throw Error('O terreno já mudou.');
      if(run.build&&!LEGACY_FESTIVAL&&tier>=TY.permit.block&&!licensed())throw Error('Compre o Alvará de Festival na Central de comando para ampliar além do Terraço.');
      const req=REP.need(next,NIGHTS.charter(viewCampaign()),spendable());
      if(!req.ok)throw Error('Falta '+REP.missing(req,moneyText)+'.');
      const raw=run.build?planFor(run.rig,next):SITE.fixed(WORK.layout(run.rig,next)),tent=TENT.resolve(run.canopyModel,paid),a=actor.state;
      if(!run.build&&!TENT.clear(raw,tent))throw Error('Guarde a cobertura para liberar a ampliação do terreno.');
      const plan=run.build?raw:TENT.cover(raw,tent);
      if(SITE.collides(a.x,a.z,.38,plan)&&!SITE.collides(a.x,a.z,.38,layout))
        throw Error('Afaste-se da nova construção para liberar o espaço.');
      if(route.peopleProvider().some(p=>SITE.collides(p.x,p.z,.315,plan)&&!SITE.collides(p.x,p.z,.315,layout)))
        throw Error('Há alguém passando pelo novo posto. Tente de novo em instantes.');
      if(!ledger.charge(next.kind,next.price,'land-'+SESSION_ID+'-'+tier).ok)throw Error('Saldo insuficiente.');
      updateLoad();
      route.relocate(layout);
      return next.name+' · +'+(next.area-current.area).toLocaleString('pt-BR')+' m² de terreno.';
    });
    if(story && bought) story.enqueue(STORY.plot(tier));
  }

  function updateSpawn(a) {
    // Roadside arrival faces the native camera into the venue instead of empty grass.
    const {x,z}=localStage?.model.spawn??SITE.land.spawn;
    const y = scene.floor(x, z);
    if (!Number.isFinite(y) || scene.collides(x, z, 0.45, y, 1.7)) {
      initError = 'O ponto de chegada não passou pela colisão nativa; mantive o spawn original.';
      return false;
    }
    Object.assign(a.state, { x, y, z, heading: localStage?.model.spawn.heading??Math.PI });
    // pvt_app owns its camera angle in a closure. Reuse its native first-person setter
    // after the app finishes booting; no synthetic input and no engine-file edit.
    let tries = 0;
    const faceVenue = () => {
      if (root.PVT_PERSPECTIVE?.set) { root.PVT_PERSPECTIVE.set(true); return; }
      if (++tries < 8) root.requestAnimationFrame(faceVenue);
    };
    root.queueMicrotask(faceVenue);
    return true;
  }

  function leavePanel(){
    catalogCancel(false);uiFocus=null;uiServiceUnit=null;firstLocal=null;managing=false;
    ui?.reset?.();
    root.document.activeElement?.blur?.();
    updateUI();
  }
  function openMap(target='overview',bay=null,unit=null,rackFocus=false){
    if(!started||!mayOperate()||operations.snapshot().outcome||criticalPhase(operations.snapshot()))return;
    if(target!=='region'&&!localAccess()||bosqueTab(target)&&target!=='bosque'&&(!run.bosque||!bosqueKit().bought))return false;
    FX?.play('open',.25);catalogCancel(false);firstLocal=null;managing=true;uiFocus=target==='camping'&&run.camping?'office':target==='region'?null:(bosqueTab(target)||['generator','gate','bar','food','wc','office','circus','depot'].includes(target))?target:'stage';
    uiServiceUnit=selectServiceUnit(target,unit);
    ui?.openMap?.(target,bay,SERVICES.group(target)?uiServiceUnit:unit,rackFocus);updateUI();return true;
  }
  function focusPanel(point,unit=null){
    if(!managing||point!==null&&(!localAccess()||!bosqueTab(point)&&!['gate','bar','stage','generator','food','wc','office','circus','depot'].includes(point)))return;
    const next=selectServiceUnit(point,unit);
    if(point!==uiFocus||next!==uiServiceUnit)catalogCancel(false);
    uiFocus=point;uiServiceUnit=next;updateUI();
  }
  let slotIssue='';
  root.addEventListener('storage',()=>{slotCache=null;});
  function readSlots(){
    if(slotCache&&!slotIssue)return slotCache;
    try{slotCache=SLOT_RUNTIME.listSlots();slotIssue='';}
    catch(_){slotCache=[];slotIssue='Não foi possível acessar as partidas. Reabra o jogo e tente de novo.';}
    return slotCache;
  }
  // Pause the entire app independently from the deck and from end-of-night rules.
  function freezeSession(background=false){
    if(!started||MENU_ONLY||slotNavigation||closingPage||appPaused)return false;
    pausedPlayback={main:playArmed&&deck?.isPlaying?.()===true?deck:null,grove:bosqueArmed&&bosqueDeck?.isPlaying?.()===true?bosqueDeck:null};
    interruptedMusic=!!(playArmed||bosqueArmed||deck?.isPlaying?.()||bosqueDeck?.isPlaying?.());
    appPaused=true;modeLastAt=0;
    mythHandle?.close('dismiss');story?.pump();
    if(interruptedMusic)venuePauseLocked=true;
    transportIntent++;playArmed=false;
    deck?.pause?.();bosquePause();FX?.walk?.(null,false);
    if(background&&!transitionBusy&&!venueInstallBusy&&!cashFailure&&writer?.owns())saveTick();
    return true;
  }
  function resumeIssue(fromPauseMenu=false){
    if(root.document.hidden)return 'Volte para a janela do jogo e tente retomar.';
    if(slotNavigation||closingPage||transitionBusy)return 'Aguarde a troca de sessão antes de retomar.';
    if(venueInstallBusy)return 'Aguarde a montagem em andamento antes de retomar.';
    if(!writer?.owns())return 'Esta janela perdeu o acesso de gravação. Confira o último save antes de fechar.';
    if(!appPaused&&!fromPauseMenu)return 'A partida não está pausada.';
    return '';
  }
  function resumeSession(fromPauseMenu=false){
    if(resumeIssue(fromPauseMenu))return false;
    modeLastAt=0;appPaused=false;
    // A stale pause overlay can safely close even if the clock has already resumed.
    // This path leaves playback intact until the overlay actually closes.
    if(fromPauseMenu)return true;
    pausedPlayback=null;interruptedMusic=false;updateUI();
    return true;
  }
  function afterPauseMenu(actions){
    const playback=pausedPlayback;pausedPlayback=null;interruptedMusic=false;
    // Keep the click's user activation for the deck. An audio or HUD error must
    // not own the session overlay or strand the player behind the pause menu.
    const resumeDeck=(action)=>{
      try{Promise.resolve(actions[action](menuResume)).catch(error=>console.warn('Falha ao retomar o áudio:',error));}
      catch(error){console.warn('Falha ao retomar o áudio:',error);}
    };
    if(playback?.main&&deck===playback.main)resumeDeck('play');
    if(playback?.grove&&bosqueDeck===playback.grove)resumeDeck('bosque-play');
    try{updateUI();}catch(error){console.warn('Falha ao atualizar o HUD ao retomar:',error);}
  }
  function manualSave(){
    if(!writer?.owns()||MENU_ONLY||closingPage||slotNavigation||transitionBusy||venueInstallBusy)
      throw Error('Aguarde o fim da operação e tente salvar de novo.');
    try{
      storeEnvelope('manual');dirty=false;cashFailure='';openingFailure=false;
      return writer.saveInfo?.();
    }catch(error){
      const reason=error?.name==='QuotaExceededError'?'Libere espaço e tente salvar de novo.':
        error?.message||'Tente salvar de novo.';
      failCash('Gravação interrompida. A partida continua aberta. '+reason);
      throw Error(cashFailure);
    }
  }
  // In a tab launched by hand the browser can have preexisting history.
  // Block only cancellable traversals while the real session owns the game;
  // the standard beforeunload save still protects unavoidable unloads.
  function protectBrowserTraverse(event){
    if(event.navigationType==='traverse'&&event.cancelable&&!MENU_ONLY&&started&&
       !closingPage&&!slotNavigation&&writer?.owns())event.preventDefault();
  }
  function protectClose(event){
    if(MENU_ONLY||closingPage||slotNavigation||!started||!writer?.owns())return;
    if(!transitionBusy&&!venueInstallBusy)try{
      storeEnvelope();dirty=false;return;
    }catch(error){
      failCash('A partida continua aberta. A gravação falhou ao sair. '+error.message);
    }
    // Only the browser can confirm closing a tab with an uncommitted change.
    event.preventDefault();event.returnValue=true;
  }
  // A contagem vem da mesma amostra em que a portaria recebe e a pista dança.
  const progressHost=root.PVT_RAVE_STANDARD_HOST,frontier=progressHost.rules;
  let plannedTravel=null;
  const standardEnabled=()=>writer?.play?.mode!=="sandbox"&&!!writer?.standard&&!!run?.build&&!MENU_ONLY&&!LEGACY_FESTIVAL;
  function currentFrontierFacts(op){
    return frontier.context({mapId:MAP_ID,campaignId:campaign.id,legacy:false,verified:true,paid,
      night:campaign.night,elapsedMs:op.elapsedMs,dayMs:run.day?.ms??null,festival:FESTIVAL,rep:campaign.reputation??35,tier:kit.lot.tier,
      stage:run.rig.stage,started:op.started,ready:complete(),installed:!!actualStage()&&installed('stage')});
  }
  function authoredOriginMap(){
    const stage=root.PVT_RAVE_STANDARD_HOST?.here,map=root.PVT_MAPS.current();
    return !localStage&&MAP_ID===root.PVT_RAVE_PLAY_MODES?.ORIGIN&&stage?.mapId===MAP_ID&&
      stage.templateId==="bosque-aurora"&&map?.id===MAP_ID&&map.template===stage.templateId&&
      !SLOT_RUNTIME.invalid&&/^rave:[a-f0-9]{16}$/.test(SLOT_RUNTIME.selected||"");
  }
  let mcBase=null,mcExtra=null,mcOut=null;
  function mythCombined(a){if(mcBase!==a||mcExtra!==mythRows){mcBase=a;mcExtra=mythRows;mcOut=a.concat(mythRows);}return mcOut;}
  function stepCampaign(op,before,flow,sold,live){
    if(!standardEnabled()||!kit.lot||kit.lot.tier<2||campaign.frontier?.ending)return;
    const elapsed=op.elapsedMs-before.elapsedMs;
    if(elapsed<1||elapsed>50)return;
    const old=campaign.frontier;
    const ctx=currentFrontierFacts(op);
    // Carry legacy grants exactly as saved. There is no calendar for new encounters.
    const liveMs=op.liveMs-before.liveMs;
    const next=frontier.concert(old||frontier.create(campaign.id),ctx,{dt:elapsed,live,liveMs,powered:!!op.powered,intermission:!!run.intermission,
      hazard:!!op.tripped||!!op.outcome,paid:Math.min(1,Math.max(0,ledger.snapshot().sold-sold)),
      dancing:flow.dancing,bosque:flow.bosqueActive,mainActive:flow.mainActive});
    if(next!==old){
      campaign={...campaign,frontier:next};
      if(!old||next.ending||performance.now()-lastSavedAt>1800)dirty=true;
    }
  }
  function campaignView(){
    if(!standardEnabled())return null;
    const here=progressHost.here,worlds=root.PVT_RAVE_STANDARD_WORLDS,rows=worlds.rows,next=rows[here.i+1],suspended=worlds.isSuspended(next?.mapId);
    const state=writer.standard.state(),won=!!state?.mapWon,finished=!!state?.campaignWon;
    const {tickets,main,ms,period,rep}=frontier.SHOW,show=campaign.frontier?.show;
    const status=finished?'Você venceu a Campanha Standard. A festa continua neste mapa.':
      won?(suspended?'Objetivo cumprido. O próximo mapa está suspenso. Sua festa continua aqui.':'Objetivo cumprido. Você pode ficar e viajar mais tarde.'):
      'A partir do dia '+period+', com '+Math.floor(rep/100)+' estrelas, monte o Recife Lúmen no Vale e faça o show no Festival. Na mesma noite, venda '+tickets+' ingressos e mantenha '+main+' pessoas dançando na pista principal por '+ms/1000+' s no total.';
    return {heading:finished?'Campanha vencida':won?'Etapa concluída':'Campanha Standard',
      place:(here.i+1)+' / '+rows.length+'   ·   '+here.name+'   ·   '+here.biome,
      city:here.city,status,score:won?'Conquista registrada neste mapa.':
        (show?.tickets||0)+' / '+tickets+' ingressos   ·   '+Math.floor((show?.ms||0)/1000)+' / '+ms/1000+' s de pista',
      travel:won&&!finished&&!!next&&!suspended,next:next?.name,final:finished};
  }
  function previewTravel(){
    if(!appPaused||!standardEnabled()||transitionBusy||audioBusy||venueInstallBusy||closingPage||
       slotNavigation||root.PVT_MAPPING.inTransaction?.())throw Error('Termine a operação antes de viajar.');
    manualSave();
    plannedTravel?.stay?.();plannedTravel=writer.standard.preview();
    return plannedTravel.preview;
  }
  function stayTravel(){plannedTravel?.stay?.();plannedTravel=null;}
  async function commitTravel(){
    if(!appPaused||!standardEnabled()||!plannedTravel?.preview?.ok||slotNavigation||transitionBusy||!writer?.owns())
      throw Error('Reabra a campanha e confira a etapa de destino.');
    const intent=plannedTravel;
    const dest=root.PVT_RAVE_STANDARD_WORLDS.byId(intent.preview.mapId);
    if(!dest?.entry||root.PVT_RAVE_STANDARD_WORLDS.isSuspended(dest.mapId)||dest.entry.from!==MAP_ID)throw Error('Destino indisponível. A festa continua aqui.');
    const url=new URL(SLOT_RUNTIME.slotUrl(SLOT_RUNTIME.selected));
    url.searchParams.set('map',dest.mapId);url.searchParams.set('template',dest.templateId);
    transitionBusy=true;slotNavigation=true;
    try{
      const result=await intent.confirm();
      if(!result.ok||result.mapId!==dest.mapId)throw Error('A passagem não foi concluída.');
      closingPage=true;generation++;plannedTravel=null;
      root.location.replace(url.href);
    }catch(error){
      if(!writer?.owns()){closingPage=true;root.location.replace(SLOT_RUNTIME.slotUrl());return;}
      transitionBusy=false;slotNavigation=false;throw error;
    }
  }

  const sessionIO={
    campaignView,previewTravel,stayTravel,commitTravel,
    pause:freezeSession,resume:resumeSession,resumeIssue,save:manualSave,dawnAllowsAdvance,dawnSkipReason:dayAdvanceIssue,
    issue:()=>slotIssue,
    status(){
      let pending=false;
      if(!MENU_ONLY)try{pending=JSON.stringify(currentEnvelope())!==writer.activeRaw();}catch{pending=true;}
      return {info:writer?.saveInfo?.(),music:!!(pausedPlayback?.main||pausedPlayback?.grove),error:cashFailure,pending,
        waiting:transitionBusy||venueInstallBusy,active:appPaused};
    },
    finish(target,afterSave){
      if(slotNavigation||closingPage)return false;
      if(!MENU_ONLY)manualSave();
      slotNavigation=true;
      try{
        if(afterSave?.()===true&&target==='exit')return true;
        if(target==='restore'){
          if(root.PVT_RAVE_GRAPHICS.status().storageOK)root.location.reload();
          else{const retry=new URL(root.location.href);retry.searchParams.set('videoSeguro','1');root.location.replace(retry.href);}
          return true;
        }
        const url=new URL(SLOT_RUNTIME.slotUrl());
        if(target==='exit')url.searchParams.set('encerrado','1');
        if(target==='list')url.searchParams.set('carregar','1');
        // These are deliberate transitions, not browser Back/Forward steps.
        // Keep the launcher window at a single game entry.
        root.location.replace(url.href);return true;
      }catch(error){slotNavigation=false;throw error;}
    }
  };
  function createUI(){
    if(ui)return;
    const $=id=>document.getElementById(id);
    const actions={
      sessionIO:{...sessionIO,afterPauseMenu:()=>afterPauseMenu(actions)},
      filmIO:createFilmIO,centralQuote,centralConfirm,
      start(){if(MENU_ONLY)return;started=true;root.PVT_PERSPECTIVE?.set?.(true);root.document.activeElement?.blur?.();if(run.build&&!complete())openMap('overview');else updateUI();},
      ...(MENU_ONLY?{slots:readSlots}:{}),
      leave:leavePanel,map:openMap,focus:focusPanel,
      buildQuote,previewPad,constructionCheck,commitConstruction,canChange,rearrange,canReflow,
      plotServiceToggle:value=>changeServiceOpen(value,true),
      paLook,paEdit,quote,stackInfo,previewOrder,installOrder,switchGroup,trim,storeTower,clearGhost,audition,
      choosePart,stageFinish,sculptureForm,expand,orderPlan,orderAt,stockPlan,'buy-stock-1':sku=>buyStock(sku,1),'buy-stock-2':sku=>buyStock(sku,2),
      forecastRig,preview:beginCatalogPreview,install:commitCatalogPreview,
      cancel:()=>catalogCancel(),pose:catalogSetPose,mirror:catalogMirror,selectProjectPiece:previewProjectPiece,
      projectBuy:buyProject,projectInstall:installProject,withdraw:withdrawCatalog,energize:catalogEnergize,
      'tower-unite':side=>towerAction('unite',side),'tower-split':side=>towerAction('split',side),
      circuit:catalogCircuit,recipe:previewRecipe,notice:noticeSet,
      floor:(x,z)=>scene.floor(x,z),actor:()=>actor.state,localAccess,update:updateUI,
      aimEnabled:aimCanUse,aimPick,aimClick,aimEdit,
      interact:()=>{const p=scene.nearby();if(p)scene.interact(p.id);}
    };
    ui=root.PVT_RAVE_HUD.create(actions);
    if(!MENU_ONLY&&writer?.fpvGuarded?.()===true&&typeof actions.filmIO==='function') {
      const floorForFilm=(x,z)=>scene.floor(x,z);
      root.PVT_RAVE_FILM_LIVE?.connect({filmIO:actions.filmIO,scene:()=>scene,actor:()=>actor,layout:()=>layout,
        available:()=>started&&!closingPage&&!!layout?.site?.cabin&&!!run?.build?.pads?.office,
        canControl:()=>!managing&&!uiFocus&&!listenZone&&!appPaused&&!slotNavigation,
        obstructed(x,z,r,y,h){
          if(!scene||!layout||!nativeSolid)return true;
          const lift=y-floorForFilm(x,z);
          if(lift<1.96&&r>=.34)return scene.collides(x,z,r,y,h);
          return nativeSolid(x,z,r,y,h)||SITE.collides(x,z,r,layout,lift,
            run.rig?.stage==='deck'&&!!root.PVT_WALKABLE,true)||
            SITE.officeVolume(layout.site?.cabin,x,z,r,y,h,floorForFilm)||
            (!localStage&&!!root.PVT_RAVE_PAISAGEM?.collides(x,z,r,y,h));
        }});
    }
    root.PVT_RAVE_CAMERA=Object.freeze({
      daylight:()=>scaleDaylight(operations?.snapshot?.()),
      skyMinute:()=>skyMinute<0?null:skyMinute/10,skyMinuteExact:()=>skyFrameMinute,
      sun:()=>skyAt(operations?.snapshot?.())?.sun,active:()=>!started||managing||appPaused||root.PVT_RAVE_FILM_LIVE?.active()===true,
      session:()=>({started,managing,audition:!!listenZone}),
      view(){const v=ui.camera();return menuBackdrop?.show?.frame(v)??v;},frame(opt){ui.frame(opt);root.PVT_RAVE_FILM_LIVE?.observe(opt);},aimSuspend:()=>ui?.hideAim?.()
    });
    actions['next-night']=()=>inDay()?endDay(true):prepareNextNight();
    actions['skip-day']=()=>endDay(true);
    actions['critical-accept']=criticalAction;
    actions['critical-cancel']=()=>{criticalArm=null;noticeSet('Escolha pendente. Nenhum valor foi cobrado.');};
    actions['switch-mode']=()=>actions['slot-menu']();
    actions['slot-menu']=()=>{
      if(slotNavigation||MENU_ONLY)return false;
      try{
        if(!mayOperate())throw Error('Aguarde a partida terminar de salvar antes de sair.');
        transportIntent++;playArmed=false;deck?.pause?.();bosquePause();modeLastAt=0;
        return sessionIO.finish('menu');
      }catch(error){
        noticeSet('A partida continua aberta. '+error.message);return false;
      }
    };
    const playModes=root.PVT_RAVE_PLAY_MODES;
    if(MENU_ONLY)actions['save-map-list']=()=>root.PVT_RAVE_STANDARD_HOST?.playMaps()??[];
    for(const [action,isNew] of [['save-new',true],['save-open',false]]){
      actions[action]=async (value,recover=false)=>{
        if(!MENU_ONLY||slotNavigation)return false;
        slotNavigation=true;
        try{
          const id=isNew?await SLOT_RUNTIME.newSlot('rave',{play:playModes.request(value)}):value;
          if(!isNew&&!SLOT_RUNTIME.listSlots().some(row=>row.id===id&&!row.unavailable&&row.recoverable===recover))
            throw Error('Partida indisponível. Nenhum save foi alterado.');
          const url=new URL(SLOT_RUNTIME.slotUrl(id));
          if(!isNew&&recover)url.searchParams.set('recuperar','1');
          root.location.replace(url.href);
          return true;
        }catch(error){
          slotNavigation=false;noticeSet(error.message||'Não foi possível abrir a partida.');
          return false;
        }
      };
    }
    actions['prior-festival']=()=>{
      const slot=root.PVT_RAVE_CAMPAIGN_RUNTIME.festivalSlots().parent;
      if(LEGACY_FESTIVAL&&slot)root.location.replace(festivalUrl(slot));
    };
    actions['restart-festival']=async ()=>{
      const op=operations.snapshot(),m=moneyView();
      if(slotNavigation||!mayOperate()||!FESTIVAL||criticalPhase(op,m)||bosqueRecovery(op,m)||!TY.stranded(op,readFuelOffer(op,m),productionCredit(op,m,readFuelOffer(op,m)).offer))return;
      if(!festivalRestartArm){festivalRestartArm=true;return noticeSet('Confirme para abrir uma nova rave. Seu Festival ficará salvo no menu.');}
      slotNavigation=true;
      try{
        storeEnvelope();
        const play=root.PVT_RAVE_PLAY_MODES.reboot(writer.play);
        const id=await SLOT_RUNTIME.newSlot('rave',{play});
        if(!mayOperate())throw Error('Janela sem acesso à partida.');
        root.location.replace(SLOT_RUNTIME.slotUrl(id));
      }catch(error){slotNavigation=false;festivalRestartArm=false;noticeSet('Seu Festival anterior foi preservado. '+error.message);}
    };
    actions['cancel-festival-restart']=()=>{festivalRestartArm=false;noticeSet('Nova rave cancelada. O save continua guardado.');};
    actions['cancel-retry']=()=>{retryArm=false;fpvRetryTicket=null;noticeSet('Reinício cancelado. Sua partida continua aberta.');};
    actions['retry-night']=()=>{
      const op=operations.snapshot();
      if(!mayOperate()||slotNavigation||cashFailure||venueInstallBusy||audioBusy){retryArm=false;fpvRetryTicket=null;return;}
      if(writer?.fpvGuarded?.()){
        if(FESTIVAL||!op.outcome||op.outcome==='won'||criticalPhase(op)){retryArm=false;fpvRetryTicket=null;return;}
        return confirmFPVOpening();
      }
      if(!canRetryOpening(op)){retryArm=false;return;}
      if(!retryArm){
        retryArm=true;
        return noticeSet('Confirmar volta à abertura? Você vai descartar '+(op.outcome==='won'?'a vitória, ':'')+'os ganhos, pontos e compras desta noite.');
      }
      try{
        const raw=writer.loadOpening();
        const target=TY.savedOpening(raw,currentEnvelope(),CAMPAIGN,root.PVT_RAVE_LEDGER);
        writer.write(target);closingPage=true;playArmed=false;deck?.pause?.();writer.close();
        root.location.reload();
      }catch(error){retryArm=false;noticeSet('Não voltei à abertura. '+error.message);}
    };
    const crewControl=(role,work)=>{
      if(!Object.hasOwn(TY.crew,role))return;
      const atOffice=uiFocus==="office"&&!!layout.site.cabin;
      if(atOffice&&!atProduction("office"))return noticeSet("Vá ao computador na Central para contratar e ajustar turnos.");
      if(role.endsWith("pro")&&!atOffice)return;
      transaction(atOffice?"office":role,work);
    };
    actions["circus-spot"]=id=>{if(uiFocus==="circus"&&PROD.spots.some(s=>s.id===id)){circusSpot=id;uiVersion++;updateUI();}};
    actions["circus-book"]=id=>{if(!atProduction("circus"))return noticeSet("Vá à tenda para contratar.");transaction("circus",()=>bookArtist(id));};
    actions['crew-hire']=role=>crewControl(role,()=>hireCrew(role));
    actions['crew-auto']=role=>{if(role==='generator')crewControl(role,()=>changeCrew(role,'auto'));};
    actions['crew-renew']=role=>crewControl(role,()=>changeCrew(role,'renew'));
    actions['crew-reserve']=role=>crewControl(role,()=>changeCrew(role,'floor'));
    actions['save-retry']=()=>{if(mayOperate()){cashFailure='';saveTick();updateUI();}};
    actions['load']= () => { if (started&&localAccess()&&mayOperate() && !audioBusy) $('rave-file').click(); };
    $('rave-file').onchange = async event => {
      const files = Array.from(event.target.files || []);
      if (!files.length || !deck || !localAccess() || !mayOperate() || audioBusy) { event.target.value = ''; return; }
      const token = generation;
      audioBusy++;
      if(files.some(f=>!/[.](mp3|wav)$/i.test(f.name))){
        audioBusy--;event.target.value='';noticeSet('Selecione arquivos MP3 ou WAV.');return;
      }
      noticeSet('Analisando a seleção local…');
      try {
        const modeOk = await deck.setMode('full');
        if (!guardEpoch(token)) return;
        if (modeOk === false) throw Error('O deck não aceitou o modo Full.');
        const added = await deck.add(files, { autoplay: false });
        if (!guardEpoch(token)) return;
        if (!added?.ok) throw Error(added?.reason || 'Nenhuma faixa pôde ser preparada.');
        noticeSet(added.rejected?.length?'Algumas faixas não puderam ser lidas.':deck.isPlaying()?'Seleção adicionada à fila.':'');
      } catch (error) {
        if (guardEpoch(token)) noticeSet(error.message || 'Falha ao preparar o áudio local.');
      } finally {
        audioBusy--;
        event.target.value = '';
        if (guardEpoch(token)) updateUI();
      }
    };
    actions['play']= async (request) => {
      if(inDay())return noticeSet('A pista abre às 22h. Avance até a noite ou aproveite o dia.');
      if(!complete()){
        noticeSet('Antes de abrir, instale '+BUILD.missing(run.build).map(k=>BUILD.table[k].label).join(', ')+'.');
        openMap('overview');return;
      }
      if(venueInstallBusy)return;
      if (!started||(request!==menuResume&&!localAccess())||!mayOperate() || audioBusy || cashFailure) return;
      if(openingFailure)return noticeSet('Reabra para retomar a entrega sem nova cobrança.');
      if (!kit.sound)return noticeSet('Ligue pelo menos uma caixa voltada à pista.');
      if (!validFullAnalysis()) {
        noticeSet('A análise Full ainda não terminou. Aguarde antes de iniciar a pista.');
        return;
      }
      const op = operations?.snapshot?.();
      if (!op || !op.fuelMl || op.tripped || op.outcome || !FESTIVAL&&op.elapsedMs >= op.nightMs) {
        noticeSet(op?.tripped ? 'Gerador sobrecarregado. Vá até o gerador e rearme o disjuntor.' : 'Gerador sem combustível ou noite encerrada.');
        return;
      }
      const token = generation, intent = ++transportIntent;
      mainStartPending=true;audioBusy++;
      try {
        if(request!==menuResume)updateUI();
        const ok = await deck.play();
        if (!guardEpoch(token)||intent!==transportIntent) { if(!playArmed)deck.pause(); return; }
        playArmed = ok === true && !cashFailure && !root.document.hidden && mainPowerAvailable(operations.snapshot());
        if(playArmed)venuePauseLocked=false;
        if(playArmed) establishOpening(op);
        if (ok && !playArmed) deck.pause();
        noticeSet(!playArmed?'Toque novamente para ativar o áudio.':run.intermission?
          'Intervalo de montagem · Saída do público retomada.':op.started?'Pista reaberta.':'Portaria aberta. O público vem pela curva da estrada.');
      } catch (error) {
        if (guardEpoch(token)&&intent===transportIntent){playArmed=false;deck.pause();noticeSet(error.message || 'Não foi possível tocar.');}
      } finally {
        mainStartPending=false;audioBusy--;
        if (guardEpoch(token)) updateUI();
      }
    };
    actions['repeat-queue']=value=>{
      if(!run.build||audioBusy||!mayOperate()||!['once','repeat'].includes(value))return;
      repeatChoice=value==='repeat';
      updateUI();
    };
    actions['chosen']=async(index)=>{
      if(inDay())return noticeSet('A pista abre às 22h. Avance até a noite ou aproveite o dia.');
      if(!complete()||venueInstallBusy)return;
      if(!started||!mayOperate()||audioBusy||cashFailure||!kit.sound)return;
      if(openingFailure)return noticeSet('Reabra para retomar a entrega sem nova cobrança.');
      const s=deck.snapshot(),op=operations.snapshot(),id=Number(index);
      if(!Number.isInteger(id)||id<0||s.queue?.[id]?.analysis!=='ready'||op.tripped||!op.fuelMl||op.outcome)return;
      if(id===s.currentIndex)return actions.play();
      const token=generation,intent=++transportIntent;
      mainStartPending=true;audioBusy++;updateUI();
      try{
        const result=await deck.go(id);
        if(!guardEpoch(token)||intent!==transportIntent){if(!playArmed)deck.pause();return;}
        playArmed=!!result?.ok&&validFullAnalysis()&&!cashFailure&&!root.document.hidden&&mainPowerAvailable(operations.snapshot());
        if(playArmed)venuePauseLocked=false;
        if(playArmed) establishOpening(op);
        if(!playArmed){deck.pause();noticeSet(result?.reason||'Confira a faixa e tente de novo.');}
      }catch(error){if(guardEpoch(token)&&intent===transportIntent){playArmed=false;deck.pause();noticeSet(error.message);}}
      finally{mainStartPending=false;audioBusy--;if(guardEpoch(token))updateUI();}
    };
    actions['pause']= () => {
      // Manual transport shares Play's reach; session and safety pauses stay separate.
      if(!localAccess()||!mayOperate())return;
      // An armed Bosque may be between two tracks; the shared gate still checks actual playback.
      if(!bosqueArmed)venuePauseLocked=true;
      transportIntent++;
      playArmed = false;
      modeLastAt = 0;
      deck?.pause?.();
      showCue?.sync();
      if(!cashFailure)saveTick();
      noticeSet(cashFailure?'Pista pausada. O ponto atual ainda não foi gravado.':'Pista pausada. Tempo, caixa e gerador guardados.');
    };
    actions['laser-buy-point']=id=>transaction('stage',()=>{
      const op=operations.snapshot(),point=laserPointOffers(op,moneyView()).find(p=>p.id===id);
      if(!point||point.installed||point.stored)throw Error('Este ponto já está no acervo ou não existe.');
      if(point.reason)throw Error(point.reason);
      if(!ledger.charge(point.kind,point.price,'install-'+SESSION_ID+'-'+point.kind).ok)throw Error('Caixa insuficiente.');
      updateLoad();
      if(!showCue?.ready('laser:'+id))throw Error('O palco não confirmou o novo emissor. Nenhuma cobrança.');
      return point.label+' instalado · -'+moneyText(point.price);
    });
    actions['laser-adjust']=id=>transaction('stage',()=>{
      const head=String(id).split(':')[0],L=SHOW.laser,active=editableLaserHeads();
      if(!active.includes(head)||(String(id).endsWith(':mirror')&&!active.includes(L.peer(head))))throw Error('Este emissor não está montado.');
      run.laserSetup=SHOW.laser.edit(run.laserSetup,id);
      if(!showCue?.sync?.())throw Error('O rig não aceitou a posição. Os ajustes anteriores foram mantidos.');
      return id.endsWith(':mirror')?'Laser espelhado no outro lado.':'Laser regulado.';
    });
    actions['laser-apply']=(draft,before)=>{
      if(!kit.laser)return false;
      if(SHOW.laser.signature(run.laserSetup)!==before){
        noticeSet('A montagem mudou. Cancele e selecione o laser novamente.');return false;
      }
      return transaction('stage',()=>{
        const L=SHOW.laser,prior=L.settings(run.laserSetup),next=L.settings(draft);
        const editable=new Set(editableLaserHeads());
        for(const point of WORK.laserPoints)if(!editable.has(point.id)){
          if(prior[point.id])next[point.id]=prior[point.id];
          else delete next[point.id];
        }
        run.laserSetup=L.settings(next);
        if(!showCue?.sync?.())throw Error('O rig não aceitou a montagem.');
        return 'Montagem de laser salva.';
      });
    };
    actions['vj-apply']=(draft,before)=>{
      if(!managing||!kit.vj||!kit.screen||!kit.lights||before!==JSON.stringify(run.vjLook)){
        noticeSet('O palco mudou. Reabra o controle de VJ antes de aplicar.');return false;
      }
      return transaction('stage',()=>{
        run.vjLook=root.PVT_RAVE_PANELS.vj.restore(draft);
        if(!showCue?.sync?.())throw Error('O palco não confirmou os ajustes de VJ.');
        return 'Ajustes de VJ salvos nesta partida.';
      });
    };
    actions['fog-apply']=(draft,before)=>{
      const F=root.PVT_RAVE_FOG_MACHINE;
      if(!F.installed(kit)||before!==JSON.stringify(run.fogSetup))return false;
      const choice=F.read(draft);
      if(!choice)return false;
      return transaction('stage',()=>{
        run.fogSetup=choice;
        if(!showCue?.sync())throw Error('Não foi possível confirmar as máquinas de fumaça.');
        return 'Máquinas de fumaça salvas.';
      });
    };
    actions['fog-fire']=id=>{
      if(!mayOperate()||!nearStation('stage')||!root.PVT_RAVE_FOG_MACHINE.installed(kit))return false;
      return showCue?.fogFire(id)===true;
    };
    actions['vj']=buyNativePanel;
    actions['price-minus']= () => changePrice(-5);
    actions['price-plus']= () => changePrice(5);
    actions['service-price']=value=>{
      const [station,sku,d]=String(value).split(':');
      if(!['bar','food'].includes(station)||!['1','+1','-1'].includes(d))return;
      transaction(station,()=>{
        const p=ledger.menu()[sku];
        if(p?.station!==station)throw Error('Produto indisponível.');
        const price=p.price+Number(d);
        if(price<p.minPrice||price>p.maxPrice)throw Error('Limite de preço.');
        const result=ledger.setProductPrice(sku,price);
        if(result?.ok===false)throw Error('Preço não atualizado.');
        return p.label+' · '+moneyText(price);
      });
    };
    actions['depot-buy']=value=>{
      const [sku,vendor,packs,sequence,extra]=String(value).split(':');
      if(extra!==undefined||!['1','2','3'].includes(packs)||!/^\d+$/.test(sequence||''))return;
      if(!atDepot())return noticeSet('Vá ao Depósito para fazer o pedido.');
      return transaction('depot',()=>{
        if(Object.hasOwn(DEPOT.vendors,vendor)&&!depotSpawnReady(vendor))throw Error(depotMessage('spawn'));
        if(sequence!==String(run.depot.seq))throw Error(depotMessage('stale'));
        const plan=DEPOT.order(run.depot,{sku,vendor,packs:Number(packs),started:!depotWindow(operations.snapshot()),cash:spendable(),route:DEPOT.cityRoute});
        if(!plan.ok)throw Error(depotMessage(plan.reason));
        const debit=plan.charge;
        if(!ledger.charge(debit.kind,debit.cost,debit.id).ok)throw Error('Não foi possível registrar o pedido.');
        run.depot=plan.state;
        return 'Pedido confirmado: '+plan.order.qty+' un. · '+moneyText(debit.cost)+' · '+plan.order.travelMs/1000+' s'+(DEPOT.bonuses(run.depot).unload?' de prazo base, sem fila':'')+'.';
      });
    };
    actions['depot-basket']=value=>{
      if(!run.build||!atDepot())return;
      return transaction('depot',()=>{
        const [vendor,count]=String(value).split(':'),packs=Number(count);
        if(![1,2,3].includes(packs))throw Error('Escolha a quantidade de lotes.');
        const items=DEPOT.low(run.depot,ledger.menu(),run.build.pads);
        if(Object.hasOwn(DEPOT.vendors,vendor)&&!depotSpawnReady(vendor))throw Error(depotMessage('spawn'));
        const plan=DEPOT.orderBasket(run.depot,{items,vendor,packs,token:value,route:DEPOT.cityRoute,
          started:!depotWindow(operations.snapshot()),cash:spendable()});
        if(!plan.ok)throw Error(depotMessage(plan.reason));
        for(const {kind,cost,id} of plan.charges){
          if(!ledger.charge(kind,cost,id).ok)throw Error('Não foi possível registrar os pedidos.');
        }
        run.depot=plan.state;
        return 'Reposição · '+plan.qty+' un. por '+moneyText(plan.cost)+' · '+plan.etaMs/1000+' s.';
      });
    };
    actions['psy-buy']=()=>{
      if(!atDepot())return noticeSet('Vá ao Depósito para contratar ou atualizar o Psy.');
      return transaction('depot',()=>{
        const plan=DEPOT.psyBuy(run.depot,{cash:spendable(),bosque:bosqueKit().bought,pista:!!run.bosque&&installed('bosque')});
        if(!plan.ok)throw Error(plan.reason==='psy-bosque'?'Adquira o Bosque e instale a segunda pista para contratar o Psy.':depotMessage(plan.reason));
        if(!ledger.charge(plan.charge.kind,plan.charge.cost,plan.charge.id).ok)throw Error('Não foi possível registrar a compra do Psy.');
        run.depot=plan.state;
        return 'Psy contratado: '+moneyText(plan.charge.cost)+'.';
      });
    };
    actions['depot-upgrade']=key=>{
      if(!atDepot())return noticeSet('Vá ao Depósito para comprar a melhoria.');
      return transaction('depot',()=>{
        const plan=DEPOT.upgradeBuy(run.depot,key,{cash:spendable()});
        if(!plan.ok)throw Error(plan.reason==='cash'?'Caixa insuficiente.':'Melhoria já adquirida ou indisponível.');
        if(!ledger.charge(plan.charge.kind,plan.charge.cost,plan.charge.id).ok)throw Error('Não foi possível registrar a melhoria.');
        run.depot=plan.state;
        return (key==='unload'?'Descarga mais rápida':'Logística mais rápida')+' confirmada: '+moneyText(plan.charge.cost)+'.';
      });
    };
    actions['psy-save']=(draft,revision)=>{
      if(!atDepot())return noticeSet('Vá ao Depósito para configurar o Psy.');
      return transaction('depot',()=>{
        const plan=DEPOT.psyConfigure(run.depot,draft,revision);
        if(!plan.ok)throw Error(plan.reason==='stale'?'A configuração mudou. Confira a reserva atual.':'Informe um valor inteiro válido para a reserva mínima.');
        run.depot=plan.state;
        return 'Psy: reserva mínima de '+moneyText(plan.state.psy.reserve)+' confirmada. Pedidos pagos continuam.';
      });
    };
    actions['depot-expand']=()=>{
      if(!atDepot())return noticeSet('Vá ao Depósito para autorizar a obra.');
      transaction('depot',()=>{
        const plan=DEPOT.expand(run.depot,{cash:spendable()});
        if(!plan.ok)throw Error(depotMessage(plan.reason));
        const debit=plan.charge;
        if(!ledger.charge(debit.kind,debit.cost,debit.id).ok)throw Error('Não foi possível registrar a expansão.');
        run.depot=plan.state;
        return 'Depósito ampliado para '+DEPOT.view(run.depot).capacity+' unidades.';
      });
    };
    actions['service-upgrade']=value=>upgradeService(value);
    actions['service-toggle']=value=>changeServiceOpen(value);
    actions['service-clean']=value=>{
      const id=serviceActionUnit(value,'wc');if(!id)return;
      return transaction('wc',()=>{
        const op=operations.snapshot(),q=route.summary().services?.byUnit?.[id],state=SERVICES.at(run.services,id);
        const next=SERVICES.clean(state,op.elapsedMs,!!q?.wcOccupied);
        if(!next)throw Error(q?.wcOccupied?'Espere o banheiro desocupar.':'Já está limpo ou em limpeza.');
        run.services=SERVICES.withUnit(run.services,id,next);
        return SERVICES.unitLabel(id)+' em limpeza. Cabines temporariamente fechadas.';
      },id);
    };
    actions['service-hire']=value=>{
      const id=serviceActionUnit(value,'wc');if(!id)return;
      return transaction('wc',()=>hireCleaning(id,operations.snapshot()),id);
    };
    actions['service-crew-renew']=value=>changeCleaningPlan(value,'renew');
    actions['service-crew-floor']=value=>changeCleaningPlan(value,'floor');
    actions['bosque-buy']=()=>run.build?ui?.place?.('bosque'):transaction('bosque',()=>{
      if(kit.lot.tier<3||bosqueKit().bought||!ledger.charge(BOSQUE.unlock.kind,BOSQUE.unlock.price,'bosque-stage:'+SESSION_ID).ok)
        throw Error('É preciso ter o terreno Bosque e saldo na caixa.');
      run.bosque=BOSQUE.initial();bosqueCache=null;updateLoad();
      return 'Palco do Bosque instalado, com PA e gerador próprios.';
    });
    const bosqueGrid=work=>{
      if(uiFocus==='office'){
        if(!atProduction('office'))return noticeSet('Use o computador da Central.');
        return transaction('office',()=>{if(!bosqueKit().bought||!run.bosque)throw Error('O Palco do Bosque ainda não está instalado.');return work();});
      }
      return transaction(BOSQUE.gridStation,()=>{if(!bosqueKit().bought||!run.bosque)throw Error('O Palco do Bosque ainda não está instalado.');return work();});
    };
    function bosqueLoadSync(wasPlaying=false){
      bosqueCache=null;
      const k=bosqueKit();
      if(k.watts>k.max){
        if(wasPlaying)bosqueInterrupted=true;
        run.bosque={...run.bosque,breaker:true};
      }
      if(run.bosque.breaker||!k.hasSignal)bosquePause();
      syncBosque(true);uiVersion++;
      return k;
    }
    function bosqueUpgrade(p){
      const execute=()=>{
        const beforePlaying=bosquePlaying(),k=bosqueKit();
        if(!run.bosque||p.price==null||p===BOSQUE.grid&&k.gridUp||p===BOSQUE.ceilingGrid&&(!k.gridUp||k.gridLarge)||p===BOSQUE.pa&&k.upgraded||
           !ledger.charge(p.kind,p.price,p.kind+':'+SESSION_ID).ok)throw Error('Melhoria indisponível.');
        bosqueLoadSync(beforePlaying);
        return p.label+(run.bosque.breaker?' · Quadro desarmado.':' instalado.');
      };
      if(p===BOSQUE.pa)return transaction(BOSQUE.paStation,execute);
      return bosqueGrid(execute);
    }
    actions['bosque-grid']=()=>bosqueUpgrade(BOSQUE.grid);
    actions['bosque-grid-large']=()=>bosqueUpgrade(BOSQUE.ceilingGrid);
    actions['bosque-pa']=raw=>raw==='reforcos'&&!bosqueAssemblyActive()&&consumeBosqueReview(raw)?bosqueUpgrade(BOSQUE.pa):false;
    actions['bosque-reset']=()=>bosqueGrid(()=>{
      if(bosqueKit().watts>bosqueKit().max)throw Error('O PA ainda supera o gerador do Bosque.');
      run.bosque={...run.bosque,breaker:false};syncBosque();return 'Quadro do Bosque rearmado.';
    });
    actions['bosque-fuel']=quoted=>bosqueGrid(()=>{
      const op=operations.snapshot(),centsPerL=dieselUnitCents(op);
      if(String(centsPerL)!==quoted)throw Error('A cotação mudou. Confira o preço antes de pedir.');
      run.bosque=BOSQUE.request(run.bosque,op.elapsedMs,centsPerL,op,ledger,'bosque-fuel:'+SESSION_ID+':'+op.elapsedMs);
      return 'Pedido do Bosque: 4 L por '+moneyText(run.bosque.pending.price)+'.';
    });
    actions['bosque-crew']=()=>bosqueGrid(()=>{
      const op=operations.snapshot();
      run.bosque=BOSQUE.hire(run.bosque,{...op,festival:FESTIVAL},ledger,'bosque-staff:'+op.elapsedMs+':'+BOOT_EPOCH);
      return 'Equipe do Gerador Secundário contratada.';
    });
    actions['bosque-crew-renew']=()=>bosqueGrid(()=>{
      run.bosque=BOSQUE.changeCrew(run.bosque,'renew');
      return run.bosque.crewPlan.renew?'Renovação do Bosque ligada.':'Renovação do Bosque desligada.';
    });
    actions['bosque-crew-reserve']=()=>bosqueGrid(()=>{
      run.bosque=BOSQUE.changeCrew(run.bosque,'floor');
      return 'Reserva da equipe do Bosque: '+moneyText(run.bosque.crewPlan.floor)+'.';
    });
    actions['bosque-crew-auto']=()=>bosqueGrid(()=>{
      run.bosque=BOSQUE.changeCrew(run.bosque,'auto');
      return run.bosque.crewPlan.auto?'Reposição automática do Bosque ligada.':'Reposição automática do Bosque desligada.';
    });
    actions['bosque-crew-ceiling']=step=>{
      if(step!=='1'&&step!=='-1')return;
      return bosqueGrid(()=>{
        run.bosque=BOSQUE.changeCrew(run.bosque,'ceiling',Number(step));
        return 'Teto do diesel do Bosque: '+moneyText(run.bosque.crewPlan.ceiling/100)+' por litro.';
      });
    };
    function bosqueMutate(edit){
      const circuit=edit.kind==='circuit',change=()=>{
        if(!run.bosque||!bosqueKit().bought)throw Error('O Palco do Bosque ainda não está instalado.');
        const wasPlaying=bosquePlaying();
        if(!circuit&&edit.kind!=='switch'&&(bosqueAssemblyActive()||bosqueBusy))throw Error('Pause o Bosque para movimentar as caixas.');
        const next=BOSQUE.editArray(bosqueKit(),edit);
        if(!root.PVT_MAPPING||root.PVT_MAPPING.inTransaction())throw Error('Conclua a edição em andamento.');
        run.bosque={...run.bosque,array:next.array};
        const k=bosqueLoadSync(wasPlaying);
        return k.watts>k.max?'Quadro desarmado: reduza a carga ou amplie o gerador.':'PA do Bosque ajustado.';
      };
      return circuit?bosqueGrid(change):transaction(BOSQUE.paStation,change);
    }
    actions['bosque-circuit']=id=>bosqueMutate({kind:'circuit',value:id});
    actions['bosque-adjust']=raw=>{
      const [slot,kind,value,rest]=String(raw??'').split('|');
      if(rest!==undefined||!BOSQUE.slotMap.has(slot)||!['x','z','rotate','reset','switch','store'].includes(kind))return;
      return bosqueMutate({slot,kind,value:Number(value)});
    };
    actions['bosque-position']=(slot,x,z)=>{
      if(!Number.isFinite(x)||!Number.isFinite(z)||!BOSQUE.slotMap.has(slot))return false;
      const k=bosqueKit(),r=BOSQUE.slotMap.get(slot);if(!k.array.placed[slot])return false;
      const frame=layout.site.frames?.bosque,local=frame?frame.local(x,z):{x,z};
      // Offset of an upper speaker remains relative to the speaker supporting it.
      let ox=r.x,oz=r.z;
      for(let level=0;level<r.level;level++){const p=k.array.placed[r.side+level];if(p){ox+=p.x/100;oz+=p.z/100;}}
      return bosqueMutate({slot,kind:'offset',value:[Math.round((local.x-ox)*100),Math.round((local.z-oz)*100)]})===true;
    };
    let bosqueReview=null;
    const decodeBosqueReview=raw=>{
      const [slot,id,kind,rest]=String(raw??'').split('|');
      return rest===undefined&&BOSQUE.slotMap.has(slot)&&['buy','own'].includes(kind)?{slot,id,kind}:null;
    };
    function canReviewBosque(){
      return nearStation(BOSQUE.paStation)&&mayOperate()&&!venueInstallBusy&&!bosqueBusy&&
        !operations.snapshot().outcome&&!root.PVT_MAPPING?.inTransaction();
    }
    function consumeBosqueReview(raw){
      const r=bosqueReview,ok=!!r&&r.raw===raw&&r.epoch===generation&&r.map===layout.site.signature&&
        r.array===run.bosque?.array&&r.kit===bosqueKit()&&canReviewBosque();
      bosqueReview=null;
      if(!ok)noticeSet('A montagem mudou. Revise a peça antes de confirmar.');
      return ok;
    }
    actions['bosque-review']=raw=>{
      bosqueReview=null;
      if(!canReviewBosque()||!run.bosque)return false;
      const k=bosqueKit(),op=operations.snapshot(),sel=decodeBosqueReview(raw);
      if(!k.bought)return false;
      if(raw==='reforcos'?k.upgraded:!sel)return false;
      if(sel){
        const offers=bosquePaOffers(k,op)[sel.slot],match=sel.kind==='buy'?
          offers?.market.some(x=>x.sku===sel.id):offers?.stored.some(x=>x.id===sel.id);
        if(!match)return false;
      }
      bosqueReview={raw,epoch:generation,map:layout.site.signature,array:run.bosque.array,kit:k};
      return true;
    };
    actions['bosque-cancel-review']=()=>{bosqueReview=null;};
    actions['bosque-install']=async raw=>{
      const [slot,id,kind,rest]=String(raw??'').split('|');
      if(rest!==undefined||!BOSQUE.slotMap.has(slot)||!['buy','own'].includes(kind)||
        !nearStation(BOSQUE.paStation)||!mayOperate()||venueInstallBusy||bosqueBusy||bosqueAssemblyActive()||root.PVT_MAPPING.inTransaction())return false;
      if(!consumeBosqueReview(raw))return false;
      const proposed=()=>{
        const k=bosqueKit(),op=operations.snapshot();
        if(!k.bought||!run.bosque||op.outcome)throw Error('O Palco do Bosque ainda não está instalado.');
        if(kind==='own'){
          const unit=k.owned.find(u=>u.id===id);
          if(!unit)throw Error('A caixa não está no depósito do Bosque.');
          BOSQUE.editArray(k,{slot,kind:'put',value:id});return {unit};
        }
        const offer=BOSQUE.offer(id,k,slot),u=offer.draft;
        if(!u)throw Error(offer.error);
        const req=REP.need(u,NIGHTS.charter(viewCampaign(op)),spendable());
        if(!req.ok)throw Error('Falta '+REP.missing(req,moneyText)+'.');
        return {unit:u};
      };
      const epoch=generation,pad=layout.site.signature,stamp=run.bosque.array;let item;
      try{item=proposed().unit;}catch(e){noticeSet(e.message);return;}
      venueInstallBusy=true;
      try{
        updateUI();
        if(await prepareNativePvt([item.key])!==true)throw Error('Não foi possível carregar a caixa.');
        if(!guardEpoch(epoch)||!nearStation(BOSQUE.paStation)||layout.site.signature!==pad||run.bosque.array!==stamp||
           bosqueAssemblyActive()||root.PVT_MAPPING.inTransaction())throw Error('A montagem mudou enquanto a caixa carregava.');
      }catch(error){noticeSet(error.message);return;}
      finally{venueInstallBusy=false;updateUI();}
      return transaction(BOSQUE.paStation,()=>{
        const {unit}=proposed();
        let key=unit.id;
        if(kind==='buy'){
          key='bpa:'+unit.sku+':'+root.crypto.randomUUID().replaceAll('-','').slice(0,20);
          if(!ledger.charge(BOSQUE.purchasePrefix+unit.sku,unit.price,key).ok)throw Error('O caixa não confirmou a compra.');
          bosqueCache=null;
        }
        const next=BOSQUE.editArray(bosqueKit(),{slot,kind:'put',value:key});
        run.bosque={...run.bosque,array:next.array};
        const k=bosqueLoadSync();
        return k.watts>k.max?'Caixa instalada. Quadro desarmado; confira a carga.':'Caixa instalada no PA do Bosque.';
      });
    };
    const input=$('rave-bosque-file');
    const mayImport=()=>bosqueMusicAccess()&&!bosqueBusy&&!bosqueImporting&&!venueInstallBusy&&!operations.snapshot().outcome;
    actions['bosque-file']=()=>{if(mayImport())input.click();};
    input.addEventListener('change',async ()=>{
      const files=Array.from(input.files||[]);input.value='';
      if(!files.length||!mayImport())return;
      const d=bosqueDeck,token=generation,owns=()=>guardEpoch(token)&&bosqueDeck===d;
      bosqueImporting=true;noticeSet('Preparando faixas do Bosque…');
      try{
        // Adding onto a playing queue must neither pause nor change the selected track.
        if(d.analysisMode()!=='full'&&await d.setMode('full')===false)throw Error('O Bosque não aceitou o modo Full.');
        if(!owns())return;
        const result=await d.add(files,{autoplay:false});
        if(!owns())return;
        if(!result?.ok)throw Error(result?.reason||'Nenhuma faixa pôde ser preparada.');
        noticeSet(result.rejected?.length?'Algumas faixas do Bosque não puderam ser lidas.':
          result.added===1?'Faixa adicionada ao Bosque.':result.added+' faixas adicionadas ao Bosque.');
      }catch(error){if(owns())noticeSet(error.message||'Falha ao preparar o áudio do Bosque.');}
      finally{bosqueImporting=false;if(!closingPage)updateUI();}
    });
    actions['bosque-play']=request=>startBosqueTrack({resume:request===menuResume});
    actions['bosque-chosen']=value=>{
      if(typeof value!=='string'||!/^\d+$/.test(value))return;
      return startBosqueTrack({index:Number(value)});
    };
    actions['bosque-repeat']=value=>{
      if(!bosqueMusicAccess()||!['once','repeat'].includes(value))return;
      bosqueRepeatChoice=value==='repeat';updateUI();
    };
    actions['bosque-pause']=()=>{
      if(!bosqueMusicAccess())return;
      if(!playArmed)venuePauseLocked=true;
      bosquePause();updateUI();
    };
    actions['resume-delivery']=()=>{
      if(FESTIVAL)return noticeSet('A entrega só anda com uma das pistas tocando.');
      const op=operations.snapshot();
      if(!mayOperate()||!venuePauseLocked||!nearStation('generator')||!op.pending||op.outcome||op.fuelMl>0&&!op.tripped)return;
      venuePauseLocked=false;modeLastAt=0;noticeSet('Aguardando a entrega; a música continua pausada.');
    };
    actions['bosque-resume-delivery']=()=>{
      if(FESTIVAL)return noticeSet('A entrega só anda com uma das pistas tocando.');
      const atGrid=nearStation(BOSQUE.gridStation)||uiFocus==='office'&&atProduction('office')&&nearStation('office');
      if(!mayOperate()||!venuePauseLocked||!atGrid||!run.bosque?.pending||run.bosque.units>0&&!run.bosque.breaker)return;
      venuePauseLocked=false;bosqueInterrupted=true;modeLastAt=0;noticeSet('Aguardando diesel do Bosque; a música continua pausada.');
    };
    actions['buy-permit']=price=>{
      if(FESTIVAL||!run.build||LEGACY_FESTIVAL||!nearStation('office')||audioBusy||bosqueBusy)return false;
      const bought = transaction('office',()=>{
        const k=TY.permit,op=operations.snapshot();
        const reason=permitReason(op,moneyView());
        if(reason)throw Error(reason);
        if(Number(price)!==k.price)throw Error('Confira o valor do Alvará.');
        if(!ledger.charge(k.kind,k.price,k.id).ok||!operations.extendFestival())
          throw Error('O Alvará ainda não foi emitido.');
        FESTIVAL=true;
        // Already in business on this evening. No new accounting period,
        // ticket queue, shift, interest payment or reputation grant on purchase.
        run.business={...run.business,lastDay:1};
        uiVersion++;updateLoad();
        return 'Alvará de Festival emitido · '+moneyText(k.price)+(inDay()?' · Estreia às 22h.':' · A festa atravessa o dia. Onde o público vai descansar? Veja o camping na Central.');
      });
      if(bought) story?.enqueue('alvara');
      return bought;
    };
    actions['buy-camping']=price=>{
      if(!campsiteMap()||!licensed()||run.camping||audioBusy||bosqueBusy||!nearStation('office'))return false;
      const k=CAMP.deed;
      if(Number(price)!==k.price||campsiteReason(operations.snapshot(),moneyView()))return false;
      return transaction('office',()=>{
        if(!ledger.charge(k.kind,k.price,k.id).ok)
          throw Error('Confira a compra do terreno.');
        run.camping={v:1,fee:CAMP.tariff.first};uiVersion++;updateLoad();
        return 'Camping aberto ao sul da portaria · '+moneyText(run.camping.fee)+' por descanso.';
      });
    };
    actions['camping-fee']=quote=>{
      const station=uiFocus==='camping'?'camping':'office';
      if(!run.camping||!campsiteMap()||!licensed()||!nearStation(station))return false;
      const [prior,change,extra]=String(quote).split('/');
      if(extra!==undefined||String(run.camping.fee)!==prior||!['up','down'].includes(change))return false;
      const fee=run.camping.fee+(change==='up'?1:-1)*CAMP.tariff.step;
      if(!CAMP.validFee(fee))return false;
      return transaction(station,()=>{
        run.camping={v:1,fee};uiVersion++;
        return 'Camping · '+moneyText(fee)+' para novas reservas.';
      });
    };
    actions['interval']=()=>transaction('gate',()=>{
      if(!FESTIVAL||!run.build||!operations.snapshot().started)throw Error('Disponível durante o Festival.');
      if(run.intermission){
        delete run.intermission;
        return 'Entradas liberadas. Os próximos grupos chegam com a música.';
      }
      if(route.clear)throw Error('O recinto já está livre. Pause a festa para reorganizar.');
      run.intermission=true;
      return 'Intervalo de montagem. O público sai com a música e a festa pausa ao esvaziar.';
    });
    actions['assist-gate']=()=>assist('gate');
    actions['assist-bar']=()=>assist('bar');
    actions['hire']=()=>transaction('bar',()=>{
      const op=operations.snapshot();
      if(!audioLive()||onlineGear(op).help||op.elapsedMs>NIGHT_MS-90000)throw Error('Turno indisponível neste horário.');
      if(!ledger.charge('crew-shift',85,'crew-'+SESSION_ID+'-'+op.elapsedMs).ok)throw Error('É preciso ter R$ 85 no caixa.');
      run.crewUntil=op.elapsedMs+90000;
      return 'Segundo atendente no balcão por 90 s · −R$ 85';
    });
    actions['canopy']=()=>installCatalogTent('nave');
    actions['canopy-install']=installCatalogTent;
    for(const id of ['cooler','draft'])actions[id]=()=>upgradeService(uiServiceUnit||'bar',id);
    for(const [id,station]of Object.entries({check:'gate',fast:'gate',economy:'generator',lights:'stage',laser:'stage',screen:'stage',fogMachine:'stage'})){
      actions[id]=()=>transaction(station,()=>{
        const item=NIGHTS.investments[id],n=NIGHTS.charter(viewCampaign());
        if(kit[id]||n.night<item.night||n.reputation<item.rep||(item.requires&&!kit[item.requires]))throw Error('Melhoria indisponível: confira noite, reputação e pré-requisito de luz.');
        if(!ledger.charge(item.kind,item.price,'install-'+SESSION_ID+'-'+id).ok)throw Error('Caixa insuficiente.');
        updateLoad();
        if(id==='fogMachine'&&(!root.PVT_RAVE_FOG_MACHINE.installed(kit)||!showCue))throw Error('VJ indisponível. Nenhuma cobrança.');
        if((id==='lights'||id==='laser')&&!showCue?.ready(id))throw Error('O rig nativo não confirmou a instalação. Nenhuma cobrança.');
        return item.label+' no local · −'+moneyText(item.price);
      });
    }
    actions['promo']=()=>transaction('gate',()=>{
      const n=NIGHTS.charter(viewCampaign());
      if(kit.promo||n.night<2||operations.snapshot().started)throw Error('Divulgação só antes da abertura.');
      if(!ledger.charge('night-promo',n.fee,'promo-'+campaign.id+'-'+campaign.night).ok)throw Error('Caixa insuficiente.');
      updateLoad();return 'Divulgação contratada. Mais gente a caminho e meta maior.';
    });
    actions['aux']=()=>transaction('generator',()=>{
      if(!Object.values(kit.serviceUnits||{}).some(u=>u.cooler)&&!kit.lights&&!kit.laser&&!kit.vj&&run.rig.art==='silk')throw Error('Não há circuitos auxiliares.');
      run.auxiliaryOff=!run.auxiliaryOff;run.energyOff=BUSINESS.energyOff(undefined,run.auxiliaryOff);updateLoad();
      return run.auxiliaryOff?'Circuitos auxiliares isolados.':'Circuitos auxiliares religados.';
    });
    actions['energy-circuit']=id=>{
      if(!Object.hasOwn(BUSINESS.energyCircuits,id))return;
      transaction('generator',()=>{
        const spec=BUSINESS.energyCircuits[id],o=operations.snapshot();
        const off={...run.energyOff};
        const was=off[id]===true;
        if(was)delete off[id];else off[id]=true;
        const plan=BUSINESS.online(kit,{...run,energyOff:off},o);
        const target=BUSINESS.load(plan,catalogModel,run.rig,NIGHTS.charter(viewCampaign(o)).kind==='grid'&&o.phase.id==='peak');
        if(was&&target>o.generatorWatts&&target>o.demandWatts)throw Error('Religar faria '+(target/1000).toLocaleString('pt-BR')+' kW. Isole outra carga.');
        run.energyOff=off;run.auxiliaryOff=false;
        updateLoad();return spec.label+(was?' religado.':' isolado.');
      });
    };
    actions['generator-price-limit']=price=>{
      if(!run.business?.staff?.generator||typeof price!=='string'||!/^[0-9]{1,2}$/.test(price))return;
      const reais=Number(price);if(reais<5||reais>30)return;
      crewControl('generator',()=>{
        run.fuelCeiling=reais*100;
        return 'Compra da equipe até '+moneyText(reais)+' por litro.';
      });
    };
    actions['generator-price-ceiling']=delta=>{
      if(!run.business?.staff?.generator||delta!=='1'&&delta!=='-1'&&delta!==1&&delta!==-1)return;
      crewControl('generator',()=>{
        run.fuelCeiling=clamp((run.fuelCeiling||3000)+Number(delta)*100,500,3000);
        return 'Compra da equipe até '+moneyText(run.fuelCeiling/100)+' por litro.';
      });
    };
    actions['office-mail-claim']=async encoded=>{
      const mail=officeMailController();if(!mail)return;
      const result=await mail.claim(encoded);if(!closingPage)noticeSet(result.message);
    };
    actions['credit']=submitted=>{
      if(!layout?.site.cabin||!atProduction("office"))return noticeSet("Use o computador da Produção.");
      return transaction('office',()=>{
        const op=operations.snapshot(),m=moneyView(),q=productionCredit(op,m,readFuelOffer(op,m));
        const current=q.offer;
        if(!current||submitted!==[current.kind,current.project?.id||"",current.amount].join(":"))throw Error("A proposta mudou. Confira os valores antes de aceitar.");
        const service=ledger.loan(q.options);
        if(!service.ok)throw Error("Adiantamento indisponível.");
        return current.kind==="repay"?"Dívida quitada.":"Entraram "+moneyText(current.amount)+"; dívida de "+moneyText(current.principal)+". Compra não automática.";
      });
    };
    actions['upgrade-generator']= upgradeGenerator;
    actions['order-fuel']=id=>orderFuel(id==='20'?2:id==='30'?3:id==='fill'?'fill':'pack');
    actions['fill-fuel']=()=>orderFuel('fill');
    actions['reset-breaker']= () => {
      if (!mayOperate()) return;
      if (!nearStation('generator')) return noticeSet('Vá até o gerador para rearmar o disjuntor.');
      if (operations.resetBreaker()) noticeSet('Disjuntor rearmado. A carga cabe no gerador.');
      else noticeSet('A carga ainda excede o gerador; desligue parte do sistema.');
      storeEnvelope();
    };
    updateUI();
  }

  function dieselUnitCents(op){
    return op.started?op.phase.centsPerL:CAMPAIGN.setupQuote(op).centsPerL;
  }
  function bosqueDiesel(op,s,k){
    const cash=spendable(),quote=BOSQUE.fuelQuote(s,op,dieselUnitCents(op),cash);
    const market=op.started?operations.fuelMarket():null;
    return {...quote,nextCentsPerL:market?.nextCentsPerL??null,nextInMs:market?.nextInMs??null,
      automation:BOSQUE.fuelAutomation(s,k,op,quote,cash)};
  }
  function fuelChoice(op,money,choice='pack'){
    const setup=!op.started,pack=choice==='pack'?1:choice;
    const q=setup?CAMPAIGN.setupQuote(op,choice):operations.fuelQuote(pack);
    const ml=q.fuelMl||0,room=q.room!==false&&ml>0&&ml<=op.capMl-op.fuelMl+1e-6;
    const pending=!!(run.preflightFuel||op.pending),closed=!!(op.outcome||q.windowClosed||q.afterClose);
    const reason=pending?'Já existe uma entrega a caminho.':closed?'A entrega não cabe antes do encerramento.':
      !room?'Não cabe no tanque.':money.cash<q.cents/100?'Caixa insuficiente.':'';
    return {...q,room,setup,available:!reason,reason};
  }
  function readFuelOffer(op,money){
    const pack=fuelChoice(op,money);
    return {...pack,fill:fuelChoice(op,money,'fill'),liveCents:operations.fuelQuote(1).cents};
  }
  function generatorPolicy(op,money,staff){
    const q=fuelChoice(op,money),centsPerL=q.centsPerL??op.phase.centsPerL;
    const ceiling=run.fuelCeiling||3000;
    const reason=!staff.active?'Contrate a técnica para este turno.':!staff.auto?'Compra automática desligada.':
      centsPerL>ceiling?'Diesel acima do teto definido.':
      !q.available?q.reason:money.cash-q.cents/100<staff.floor?'Protegendo a reserva de caixa.':
      !op.started?'Compra automática após abrir a pista.':op.fuelMl>=50*burnRate(op)?'Reserva suficiente por enquanto.':'Pronta para pedir 10 L.';
    return {quote:q,centsPerL,ceiling,nextEligible:reason==='Pronta para pedir 10 L.',reason};
  }
  function editableLaserHeads(){
    return kit.laser?['l','r',...SHOW.laser.visiblePoints(layout.space,kit.laserPoints).map(p=>p.id)]:[];
  }
  function laserPointOffers(op,money){
    const charter=NIGHTS.charter(viewCampaign(op)),tier=layout.space.tier;
    const isolated=run.energyOff?.laser===true;
    return WORK.laserPoints.map(point=>{
      const owned=kit.laserPoints?.includes(point.id),compatible=tier>=point.tier,installed=!!(kit.laser&&compatible&&owned);
      const stored=!!owned&&!installed;
      const req=REP.need(point,charter,money.cash);
      const after=op.demandWatts+(isolated?0:point.watts);
      const model=WORK.parts[Object.keys(WORK.stages).find(k=>WORK.stages[k].tier===point.tier)].name;
      const reason=owned?'':!compatible?'Use '+model+' ou maior.':
        !kit.laser?'Instale primeiro o par de lasers.':!req.ok?'Falta '+REP.missing(req,moneyText)+'.':
        after>op.generatorWatts?'Potência insuficiente. Isole uma carga ou amplie o gerador.':'';
      return {...point,model,compatible,installed,stored,after,isolated,reason};
    });
  }
  function energyView(op,money,char,peak){
    const branches=BUSINESS.energyCircuits;
    const active=onlineGear(op),realKeys=new Set(currentLoadout()), rows=[];
    const row=(id,label,art,circuit,watts,on,detail='')=>{
      if(watts>0)rows.push({id,label,art,circuit,watts,liveWatts:on&&op.fuelMl>0&&!op.tripped&&!op.outcome&&op.started?watts:0,on,detail});
    };
    row('base','Rede de apoio','infrastructure','fixed',BUSINESS.watts.base,true,'Infraestrutura permanente.');
    const fixed=[['bar','Balcão e atendimento'],['stage','Cabine do DJ'],['road','Iluminação da estrada']];
    if(run.build)for(const id of Object.keys(run.build.pads)){
      if(!['bar','stage'].includes(id)&&BUSINESS.watts[id])fixed.push([id,BUILD.table[id].label]);
    }
    for(const [id,label] of fixed){
      if(realKeys.has(id))row(id,label,'infrastructure','fixed',BUSINESS.watts[id],true,'Circuito de apoio.');
    }
    const stage=WORK.parts[run.rig.stage],art=WORK.parts[run.rig.art];
    if(installed('stage')&&stage?.watts)row('rig-'+stage.id,stage.name,'infrastructure','fixed',stage.watts,true,'Estrutura em uso.');
    if(installed('stage')&&art?.watts)row('rig-'+art.id,art.name,'scenery','scenery',art.watts,!!active.lit);
    for(const [id,spec]of Object.entries(branches))for(const k of spec.keys){
      const item=NIGHTS.investments[k];
      if(id==='refrigeration'){
        for(const [unit,eq] of Object.entries(kit.serviceUnits||{}))if(eq[k])
          row(BUSINESS.powerKey(k,unit),item.label+' · '+SERVICES.unitLabel(unit),spec.art,id,item.watts,!!active.serviceUnits?.[unit]?.[k]);
      }else if(item&&kit[k])row(k,item.label,spec.art,id,item.watts,!!active[k]);
    }
    if(kit.laser)for(const p of SHOW.laser.visiblePoints(layout.space,kit.laserPoints))
      row(p.kind,'Laser · '+p.label,'laser','laser',p.watts,!!active.laser,'Emissor montado no palco atual.');
    if(installed('stage'))for(const u of catalogModel.own){
      const rec=catalogModel.state.placed[u.id];if(!rec||!u.watts)continue;
      const label=layout.mounts.find(m=>m.id===u.id)?.name||u.sku;
      row(u.id,label,u.circuit==='grave'?'sub':u.circuit==='monitor'?'monitor':'main',u.circuit,u.watts,
        !!rec.on&&!catalogModel.state.off[u.circuit],rec.on?'':'Unidade desligada no PA.');
    }
    const groups={grave:['Subgraves','sub'],tops:['Caixas de frente','main'],monitor:['Retornos','monitor']};
    const circuits=Object.entries({...groups,...branches}).map(([id,spec])=>{
      const members=rows.filter(u=>u.circuit===id);
      if(!members.length)return null;
      const isPA=Object.hasOwn(groups,id),on=isPA?!catalogModel.state.off[id]:!run.energyOff?.[id],
       branchWatts=isPA?catalogModel.own.reduce((s,u)=>s+(u.circuit===id&&catalogModel.state.placed[u.id]?.on?u.watts:0),0):members.reduce((s,u)=>s+u.watts,0),
       planned=(()=>{
         if(on||!kit.fogMachine||!['lighting','video','fog'].includes(id))return branchWatts;
         const energyOff={...run.energyOff};
         delete energyOff[id];
         const fog=BUSINESS.online(kit,{...run,energyOff},op).fogMachine;
         return (id==='fog'?0:branchWatts)+(fog?BUSINESS.watts.fogMachine:0);
       })(),
       watts=members.filter(u=>u.on).reduce((s,u)=>s+u.watts,0),allowed=on||(id==='fog'&&planned===0)||op.demandWatts+planned<=op.generatorWatts;
      return {id,label:isPA?spec[0]:spec.label,art:isPA?spec[1]:spec.art,on,watts,planned,
        detail:isPA?'Interruptor do conjunto no PA.':spec.detail,allowed,reason:allowed?'':'Religar excede a capacidade do gerador.',
        action:isPA?'circuit':'energy-circuit'};
    }).filter(Boolean);
    const p=kit.power,reg=NIGHTS.investments.economy,progress=BUSINESS.generators.map((item,i)=>{
      const req=REP.need(item,char,money.cash);
      return {id:item.kind,label:i===0?'Portátil de 4,2 kW':item.label,art:'gen-'+i,maxWatts:item.watts,price:item.price,
        status:i===p.index?'equipped':i<p.index?'owned':i===p.index+1&&req.ok?'available':'locked',
        action:'upgrade-generator',detail:['Para os dois tops de abertura.','Folga para som e iluminação de um recinto menor.',
          'Grupo de turnê para PA e serviços em paralelo.','Banco para instalações maiores, inclusive no pico.',
          'Dois grupos em paralelo para torres laterais e iluminação.', 'Reserva para o PA do Vale e o pico de consumo.'][i],
        reason:i>p.index+1?'Instale primeiro a etapa anterior.':req.ok?'':'Falta '+REP.missing(req,moneyText)+'.',
        stats:{capacity:item.watts,headroom:item.watts-op.demandWatts,peakHeadroom:item.watts-peak,
          estimatedBurn:Number((burnRate(op)*.06).toFixed(2)),tankLitres:op.capMl/1000}};
    });
    const needReg=REP.need(reg,char,money.cash);
    progress.push({id:'economy',label:reg.label,art:'regulator',maxWatts:p.active.watts,price:reg.price,
      status:kit.economy?'equipped':needReg.ok?'available':'locked',action:'upgrade',detail:'Reduz o consumo em 24% sem alterar potência ou tanque.',
      reason:kit.economy||needReg.ok?'':'Falta '+REP.missing(needReg,moneyText)+'.',
      stats:{savings:24,capacity:p.active.watts,newBurn:Number((burnRate(op)*.06*(kit.economy?1:.76)).toFixed(2))}});
    const market=operations.fuelMarket(),setup=!op.started,current=dieselUnitCents(op);
    const offers=[['pack','10 L','pack'],['20','20 L',2],['30','30 L',3],['fill','Completar tanque','fill']].map(([id,label,choice])=>{
      const q=fuelChoice(op,money,choice);return {id,label,ml:q.fuelMl,cents:q.cents,etaMs:q.etaMs,available:q.available,reason:q.reason};
    });
    const staff=TY.staffAt(run.business,op.elapsedMs).generator,policy=generatorPolicy(op,money,staff);
    return {circuits,loads:rows,equipment:progress,commandedWatts:op.demandWatts,
      deliveredWatts:rows.reduce((s,u)=>s+u.liveWatts,0),
      fuel:{offers,setup,pending:pendingOrder(op),litres:op.fuelMl/1000,capLitres:op.capMl/1000,
        autonomySeconds:Math.floor(op.fuelMl/burnRate(op)),currentCentsPerL:current,minCentsPerL:setup?500:market.lowCentsPerL,maxCentsPerL:market.highCentsPerL,
        trend:setup?'flat':market.trend==='steady'?'flat':market.trend,band:setup?'low':market.band,
        nextCentsPerL:setup?null:market.nextCentsPerL,nextInMs:setup?null:market.nextInMs,
        marketHint:setup?'Preço especial da montagem, antes de dar Play.':'O preço acima é o do pedido, não o da chegada.',
        tape:[{label:'Faixa baixa',centsPerL:setup?500:market.lowCentsPerL,active:false},{label:'Agora',centsPerL:current,active:true},{label:'Faixa alta',centsPerL:market.highCentsPerL,active:false}]},
      crew:{...staff,ceilingCentsPerL:policy.ceiling,minimumCentsPerL:500,maximumCentsPerL:3000,nextEligible:policy.nextEligible,
        reason:policy.reason,orderLitres:10,savings:20,currentCentsPerL:current}};
  }
  function festivalUrl(slot){
    const url=new URL(root.location.href);
    if(slot){url.searchParams.set('mode','festival');if(slot==='base')url.searchParams.delete('festivalRun');else url.searchParams.set('festivalRun',slot);}
    else{url.searchParams.delete('mode');url.searchParams.delete('festivalRun');}
    return url;
  }
  let criticalArm=null;
  function centralCanFuel(op,m,price){
    if(!layout?.site.cabin||m.cash>=price)return false;
    const offer=productionCredit(op,m,{cents:price*100}).offer;
    return !!offer&&['emergency','project','new'].includes(offer.kind)&&m.cash+offer.amount>=price;
  }
  function criticalPhase(op,m=moneyView()){
    if(ledger.unlimited)return '';
    if(m.critical?.ended)return 'over';
    if(MENU_ONLY||!run.build||inDay()||op.fuelMl>0||op.pending||run.preflightFuel||!complete())return '';
    // A win at 07:00 still closes normally. An ordinary daytime refill is cheaper.
    if(FESTIVAL){
      if(op.started&&op.outageMs<TY.PARK)return '';
    }else{
      if(op.started&&op.outcome!=='failed-insolvent')return '';
      if(op.started&&operations.fuelQuote(1).windowClosed)return '';
    }
    const price=op.started?operations.fuelQuote(1).cents/100:CAMPAIGN.setupQuote(op).cents/100;
    if(m.cash>=price||!FESTIVAL&&op.outcome&&m.cash>=CAMPAIGN.setupQuote(op).cents/100||
       bosqueRecovery(op,m)||centralCanFuel(op,m,price))return '';
    return m.critical?'over':'offer';
  }
  function criticalStatus(op,m){
    const phase=criticalPhase(op,m);
    if(phase!=='offer')criticalArm=null;
    if(!phase&&!m.critical)return null;
    const terms=root.PVT_RAVE_LEDGER.criticalTerms,c=m.critical;
    const token=[campaign.id,campaign.night,campaign.revision,op.elapsedMs,m.cash,terms.cash,terms.fee,terms.count,terms.grace].join('|');
    return {phase,terms,token,confirm:criticalArm===token,paid:c?.paid||0,
      balance:terms.fee*(terms.count-(c?.paid||0)),grace:c?Math.max(0,c.since+terms.grace-c.last):terms.grace,
      due:c?Math.max(0,Math.min(terms.count,c.last-c.since-terms.grace)-c.paid):0};
  }
  function recordFinalLoss(op){
    if(ledger.snapshot().critical?.ended||criticalPhase(op)!=='over')return;
    ledger.endCritical();
    venuePauseLocked=true;transportIntent++;playArmed=false;deck?.pause?.();bosquePause();
    saveTick();
  }
  function criticalAction(token){
    if(!mayOperate()||audioBusy||venueInstallBusy||cashFailure||slotNavigation)return;
    const op=operations.snapshot(),proposal=criticalStatus(op,moneyView());
    if(proposal?.phase!=='offer'||token!==proposal.token){
      criticalArm=null;return noticeSet('A situação da festa mudou. Confira o caixa.');
    }
    if(!proposal.confirm){criticalArm=token;return noticeSet('Confira as quatro parcelas antes de aceitar.');}
    criticalArm=null;
    const before=currentEnvelope();
    try{
      const stored=writer.readActive();
      CAMPAIGN.assertCurrent(stored,CAMPAIGN.checkpoint(before));
      if(JSON.stringify(before.ledger)!==JSON.stringify(stored.ledger))throw Error('O caixa mudou. Reabra a partida.');
      if(!ledger.takeCritical(viewCampaign(op).night).ok)throw Error('Empréstimo indisponível.');
      if(op.outcome==='failed-insolvent'){
        run={...before.run,operations:{...before.run.operations,outcome:null}};
        operations=restoredOperations();updateLoad();bindRoute(buildRoute(ledger,operations,currentEnvelope()));
      }
      venuePauseLocked=true;playArmed=false;retryArm=false;
      storeEnvelope();dirty=false;
    }catch(error){
      restoreAccount(before);
      return noticeSet('O crédito não foi confirmado. '+error.message);
    }
    noticeSet('Entraram '+moneyText(proposal.terms.cash)+'. Peça diesel no gerador para reabrir.');
  }
  function canRetryOpening(op){
    if(FESTIVAL||!op.outcome||op.outcome==='won'||!writer?.owns()||criticalPhase(op))return false;
    try{
      if(writer.fpvGuarded?.())return !!fpvOpeningPlan();
      const k=writer.loadOpening();
      if(k?.id!==campaign.id||k.night!==campaign.night)return false;
      const p=TY.savedOpening(k,currentEnvelope(),CAMPAIGN,root.PVT_RAVE_LEDGER);
      return JSON.stringify(p.ledger.critical)===JSON.stringify(ledger.snapshot().critical);
    }catch(_){return false;}
  }
  function bosqueRecovery(op,money){
    if(!run.bosque||!installed('bosque')||kit.lot.tier<3)return false;
    const k=bosqueKit();
    return k.bought&&k.owned.some(u=>u.watts+k.aux<=k.max)&&!!(run.bosque.units||run.bosque.pending||
      money.cash>=BOSQUE.fuelQuote(run.bosque,op,dieselUnitCents(op)).price);
  }
  function establishOpening(op){
    if(!FESTIVAL&&!op.started&&!op.elapsedMs){
      const old=writer.loadOpening();
      if(old?.id===campaign.id&&old?.night===campaign.night)return;
      writer.saveOpening(TY.checkpoint(storeEnvelope()));
    }
  }
  function changeCrew(role,field){
    const current=run.business.staff[role];
    if(!current||!TY.crew[role]||field==='auto'&&role.startsWith('gate'))throw Error('Contrate o turno primeiro.');
    const next={...current,[field]:field==='floor'?TY.moneyFloor[(TY.moneyFloor.indexOf(current.floor)+1)%TY.moneyFloor.length]:!current[field]};
    run.business={...run.business,staff:{...run.business.staff,[role]:next}};
    if(field==='floor')return 'A equipe preserva '+moneyText(next.floor)+' no caixa.';
    if(field==='renew')return next.renew?'Renovação automática ligada.':'Renovação automática desligada.';
    return next.auto?'Operação automática ligada.':'Operação automática desligada.';
  }
  function hireCrew(role,renewing=false){
    const op=operations.snapshot(),id='staff:'+role+':'+op.elapsedMs+':'+BOOT_EPOCH;
    if(role.endsWith('pro')&&!layout.site.cabin)throw Error('Disponível somente a partir do Terraço.');
    const r=TY.shift(run.business,role,op.elapsedMs,moneyView(),{...op,period:NIGHT_MS,festival:FESTIVAL},renewing,id);
    if(!ledger.charge('crew-shift',TY.crew[role].cost,id).ok)throw Error('Caixa insuficiente para o turno.');
    run.business={...run.business,staff:{...run.business.staff,[role]:r}};
    return (renewing?'Turno renovado: ':'Turno contratado: ')+TY.crew[role].label+'.';
  }
  function autoCrew(op,before){
    if(!op.started||op.outcome||Math.floor(op.elapsedMs/1000)===Math.floor(before.elapsedMs/1000))return;
    const rollback=currentEnvelope();
    let change=false,latest='';
    try{
      for(const [role,s] of Object.entries(TY.staffAt(run.business,op.elapsedMs))){
        const paired=({gate:"gatepro",gatepro:"gate",bar:"barpro",barpro:"bar"})[role];
        const covered=paired&&run.business.staff[paired]?.until>op.elapsedMs;
        if(!s.active&&!covered&&s.renew&&spendable()>=s.cost+s.floor&&(FESTIVAL||op.elapsedMs+s.duration<=NIGHT_MS)){
          latest=hireCrew(role,true);change=true;
        }
      }
      const staff=TY.staffAt(run.business,op.elapsedMs);
      const m=moneyView();
      const auto=generatorPolicy(op,m,staff.generator);
      if(auto.nextEligible&&!run.preflightFuel){
        const id='fuel-'+SESSION_ID+'-auto-'+op.elapsedMs;
        const order=operations.orderFuel(1,c=>c===auto.quote.cents&&spendable()-c/100>=staff.generator.floor&&ledger.charge('fuel',c/100,id).ok,id);
        if(order.ok){change=true;latest='A técnica pediu 10 L por '+moneyText(order.delivery.cents/100)+'.';}
      }
      if(bosqueKit().bought&&BOSQUE.renewalDue(run.bosque,{...op,festival:FESTIVAL},spendable())){
        run.bosque=BOSQUE.hire(run.bosque,{...op,festival:FESTIVAL},ledger,'bosque-staff:'+op.elapsedMs+':'+BOOT_EPOCH);
        change=true;latest='Turno renovado: técnica do Gerador Secundário.';
      }
      const secondary=run.bosque,k=secondary?bosqueKit():null;
      if(k?.bought&&secondary.crewPlan?.auto&&!secondary.pending){
        const cash=spendable(),centsPerL=dieselUnitCents(op),q=BOSQUE.fuelQuote(secondary,op,centsPerL,cash);
        if(BOSQUE.fuelAutomation(secondary,k,op,q,cash).nextEligible){
          const id='bosque-fuel:'+SESSION_ID+':auto:'+op.elapsedMs;
          run.bosque=BOSQUE.request(secondary,op.elapsedMs,centsPerL,op,ledger,id,k);
          change=true;latest='A técnica do Bosque pediu 4 L por '+moneyText(run.bosque.pending.price)+'.';
        }
      }
      if(change){storeEnvelope();noticeSet(latest);}
    }catch(error){restoreAccount(rollback);failCash('Operação pausada para preservar o caixa: '+error.message);}
  }
  function ledgerFestival(op){
    if(!FESTIVAL||op.outcome)return;
    const m=ledger.snapshot(),day=op.phase.day||1;
    if(m.receiptCount<900&&m.bookedCount<420&&run.business.lastDay===day)return;
    const rollover=run.business.lastDay!==day;
    const fee=rollover&&day>1?ledger.settleDebt():0;
    if(rollover&&day>1)ledger.settleCritical(viewCampaign(op).night,operations.fuelQuote(1).cents/100);
    if(rollover&&day>1){
      run.reputationRoad=REP.begin(campaign,m,op);
      if(day<=1000000)refreshKit();
    }
    const active=route.snapshot().map(p=>p.id);
    const staff=new Set(Object.values(TY.staffAt(run.business,op.elapsedMs)).filter(r=>r.active).map(r=>r.id));
    if(run.bosque?.pending)staff.add(run.bosque.pending.id);
    if(run.bosque?.crew?.until>op.elapsedMs)staff.add(run.bosque.crew.id);
    for(const id of ['wc','wc2','wc3']){
      const s=SERVICES.at(run.services,id);if(s.crewId&&s.crewUntil>op.elapsedMs)staff.add(s.crewId);
    }
    for(const record of PROD.records(run.circus))staff.add(record.id);
    for(const order of run.depot?.orders||[])staff.add(order.id);
    const pending=run.preflightFuel?.id??op.pending?.id;
    // The front of the ledger is a witness of the last archived rave,
    // including depot deliveries since received. Never compact it twice.
    const carried=campaign.history?.carry?.length||0;
    const keepMedia=campaign.midia?centralMarketing().festivalKeeper(currentEnvelope()):()=>false;
    const gone=ledger.compactFestival(active,r=>r.seq<=carried||ARCHIVE.durable(r.kind)||r.id===pending||staff.has(r.id)||keepMedia(r));
    const settled=ARCHIVE.tally(gone);
    run.business={...run.business,board:TY.sum(run.business.board,settled),
      boardCredit:ARCHIVE.statement(settled,gone,run.business.boardCredit).credit,lastDay:day};
    if(rollover&&day>1)noticeSet('Dia '+viewCampaign(op).night+' do Festival. A operação continua.'+(fee?' Juros sobre a dívida: '+moneyText(fee)+'.':''));
    dirty=true;
  }
  function burnRate(op){return Math.round(root.PVT_RAVE_OPERATIONS.burnMlPerSec(op.demandWatts)*efficiency(op));}
  // All renderers read the same local time, including the quiet interval
  // before the next Play. Leave the original night palette at full darkness.
  let skyMinute=-1,skyCache=null,skyFrameMinute=null;
  function skyTime(op){
    if(!op?.phase?.clock||!FESTIVAL&&!run.build)return null;
    const minute=inDay()?420+900*run.day.ms/TY.DAY:
      (1320+(FESTIVAL?op.elapsedMs%op.nightMs:op.elapsedMs)*(FESTIVAL?1440:540)/op.nightMs)%1440;
    return minute;
  }
  function skyAt(op,minute=skyTime(op)){
    skyFrameMinute=minute;
    if(minute==null)return null;
    const m=Math.floor(minute*10);
    if(m===skyMinute)return skyCache;
    const arc=Math.PI*(m/10-340)/790,elevation=Math.max(0,Math.sin(arc));
    const light=Math.pow(elevation,.76),horizon=Math.cos(arc);
    const diff=clamp(light*6,0,1),target=[-.91*horizon-.18*elevation,.93*elevation,.415*horizon+.32*elevation];
    const sun=[-.3,.8,.5].map((k,i)=>k*(1-diff)+target[i]*diff);
    skyMinute=m;
    return skyCache={sun,light,daylight:.10+.84*light};
  }
  const scaleDaylight=op=>skyAt(op)?.daylight??null;

  function assist(station){
    if(!mayOperate()||!nearStation(station)||!audioLive()||managing)return;
    if(route.assist(station,uiServiceUnit))noticeSet(station==='gate'?'Você está conferindo as pulseiras.':'Você está ajudando no preparo.');
    else noticeSet('Aguarde a próxima pessoa no atendimento.');
  }
let fpvRetryTicket=null;
  const fpvScope=()=>({slot:SLOT_RUNTIME.selected,map:writer?.play?.mapId,campaign:campaign?.id,mode:writer?.play?.mode});
  // The existing physical Film Maker host supplies only camera/geometry ports.
  // The game's wallet, Session, Central tests and writer remain authoritative.
  // Instância única. Usa exclusivamente o lease da sessão em vigor.
  const central=root.PVT_RAVE_FPV_PERSISTENCE.openCentral(centralSession,mediaSite);
  const centralMarketing=()=>central;
  const mediaOrigin=()=>!MENU_ONLY&&MAP_ID==='map-rave-primeira-noite'&&
    !!writer?.fpvGuarded?.()&&writer.play?.mapId===MAP_ID&&
    root.PVT_MAPS?.current?.()?.id===MAP_ID&&['career','sandbox'].includes(writer.play.mode);
  const boardHere=()=>mediaOrigin()&&uiFocus==='office'&&managing&&atProduction('office')&&
    !!layout?.site?.cabin&&!!run?.build?.pads?.office&&mayOperate();
  function mediaSite(){
    if(!boardHere()||!scene?.collides||!root.PVT_MAPPING?.list)return null;
    const region=root.PVT_RAVE_LITORAL,terrain=(x,z)=>scene.floor(x,z);
    return central.boardPose({map:MAP_ID,floorAt:terrain,clearTerrain(p){
      if(!region?.road||!region.routes?.length||!region.near)return false;
      const {x,z,radius:r,normal:[nx,nz]}=p;
      if(region.routes.some(l=>region.near(l,x,z)<=l.width/2+r))return false;
      const distance=region.near(region.road,x,z);
      if(!Number.isFinite(distance)||distance<=r)return false;
      for(const k of [-1,0,1]){
        const u=x-nz*k*1.2,v=z+nx*k*1.2;
        if(scene.collides(u,v,.16,terrain(u,v)+.03,3.1))return false;
      }
      if(scene.collides(x,z,r,p.y+.04,3.1))return false;
      for(let i=1;i<8;i++){
        const d=distance*i/8,u=x+nx*d,v=z+nz*d,h=p.y+2.25-i*.10;
        if(terrain(u,v)>=h||scene.collides(u,v,.12,h,.24))return false;
      }
      return region.near(region.road,x+nx*distance,z+nz*distance)<region.road.width/2;
    },clearOccupancy(p){
      const close=(q,r)=>!Number.isFinite(q?.x)||!Number.isFinite(q?.z)||Math.hypot(q.x-p.x,q.z-p.z)<=p.radius+r;
      if(close(actor?.state,.46)||!route?.peopleProvider||route.peopleProvider().some(q=>close(q,.4)))return false;
      if(townRows.some(q=>close(q,.45))||trafficRows.some(q=>close(q,3.1)))return false;
      if(root.PVT_MAPPING.list().some(q=>close(q,Number.isFinite(q.radius)?Math.max(.35,q.radius):.75)))return false;
      const depot=layout.site.depot;
      if(depot&&run.depot?.orders?.length){
        const slots=depotFrames();
        if(slots.some(({pose:q})=>!q.airborne&&close(q,1.6)))return false;
      }
      return true;
    }});
  }
  function boardReceipt(op){
    const b=campaign?.midia?.state?.board;
    if(!b||!op||!mediaOrigin()||b.cost!==350||!ledger?.paid('office-board',350,b.id))return null;
    const period=campaign.night+(op.festival?Math.floor(op.elapsedMs/TY.CYCLE):0);
    return b.period===period&&b.id==='board-'+period?b:null;
  }
  function paidBoard(op){
    const b=boardReceipt(op);
    if(!b||!Number.isSafeInteger(b.until)||op.outcome)return null;
    try{const c=central.clock({campaign,run:{elapsedMs:op.elapsedMs,operations:op}},TY);
      return c.t<b.until&&c.t<c.dawn?central.site:null;}catch{return null;}
  }
  function centralSession(){
    const w=writer,epoch=generation,stamp=campaign?.id,mode=w?.play?.mode;
    const current=()=>w===writer&&epoch===generation&&stamp===campaign?.id&&mode===w?.play?.mode&&
      mediaOrigin()&&started&&mayOperate()&&!slotNavigation&&!venueInstallBusy&&!cashFailure&&!audioBusy;
    return {writer:w,generation:epoch,slot:SLOT_RUNTIME.selected,map:MAP_ID,
      mediaGuard:current()&&central.ready(),current,
      capture:()=>({profile:currentEnvelope(),book:ledger}),
      world({action,clock}){
        const op=operations.snapshot(),flow=route.summary(),rules=rulesFor(op);
        const board=action==='board',reserve=BUILD.reserve(paid);
        const due=op.pending,paidDelivery=due&&typeof due.id==='string'&&ledger.paid('fuel',due.cents/100,due.id)?due:null;
        const money=board?central.boardFunding({op,constructionReserve:reserve,nightRemaining:clock.nightRemaining,
          liveFuelQuote:operations.fuelQuote(1),paidDelivery,burnMlPerSec:burnRate(op)}):{};
        const paused=!!(appPaused||root.document.hidden||root.PVT_RAVE_SESSION?.frozen?.()||venuePauseLocked);
        const powered=installed('generator')&&op.fuelMl>0&&!op.tripped&&!op.outcome;
        const open=!!(powered&&audioLive()&&!inDay());
        return {atCentral:board&&boardHere(),officeInstalled:!!run.build?.pads?.office,
          centralOnline:!!layout.site.cabin&&open,siteValidated:board&&!!mediaSite(),
          capacity:rules.capacity,occupied:flow.admittedInside,queue:flow.gate,
          live:open,paused,interval:!!(run.intermission||inDay()),outage:!powered,
          promo:!!kit.promo,pendingCommit:!current()||!!criticalPhase(op),...money};
      },
      adopt(profile){
        if(!current()||profile.campaign.id!==stamp||profile.campaign.revision!==campaign.revision+1)return false;
        campaign=profile.campaign;run=profile.run;dirty=false;lastSavedAt=performance.now();return true;
      },
      quarantine(){const err=Error('Confira a gravação da Central antes de repetir.');err.code='FPV_COMMIT_UNCERTAIN';haltFPVWrite(w,err)}
    };
  }
  function centralStatus(){
    if(uiFocus!=='office'||!mediaOrigin())return null;
    const features=central.features(),op=operations?.snapshot(),paid=!!boardReceipt(op);
    if(!features.board&&!features.film&&!paid)return null;
    return {...features,paid,active:!!paidBoard(op),local:boardHere()};
  }
  const centralQuote=()=>boardHere()?central.quoteBoard():{ok:false,reason:'local'};
  async function centralConfirm(request){
    if(!boardHere()||!request||request.cost!==350)return {ok:false,reason:'stale-quote'};
    const done=await central.buyBoard(request);
    if(done.ok)updateUI();
    return done;
  }
  let mediaReceipt=null;
  function hasFilmRight(film){
    if(!film?.seen)return false;
    const model=root.PVT_RAVE_FILM_RECORD.find(film.active);
    if(!model)return false;
    if(mediaReceipt?.book!==ledger||mediaReceipt?.id!==model.id){
      const r=ledger.receipts().find(row=>row.kind===model.kind&&row.id===model.id&&row.type==='charge');
      mediaReceipt={book:ledger,id:model.id,amount:-r?.amount};
    }
    return mediaReceipt.amount>0&&ledger.paid(model.kind,mediaReceipt.amount,model.id);
  }
  function mediaDemand(conditions,op,live){
    if(!campaign?.midia||!mediaOrigin())return conditions;
    const filmRight=hasFilmRight(campaign.film);
    return central.arrival(conditions,{campaign,op,book:ledger,tier:layout.lot.tier,officeOnline:!!(run.build.pads.office&&op.powered),
      open:!!(live&&op.powered),paused:!!(appPaused||venuePauseLocked||root.document.hidden),closed:!!(op.outcome||run.intermission||inDay()),
      flow:route.summary(),filmRight,promo:!!kit.promo,mediaReady:true});
  }

  function createFilmIO(port){
    if(!port||typeof port.context!=='function'||typeof port.claim!=='function'||typeof port.owns!=='function')
      throw Error('O host físico do Film Maker não foi conectado.');
    const FPV=root.PVT_RAVE_FPV_PERSISTENCE;
    let memo=null;
    function state(includeQuote=true,includeOffice=false){
      const scope=fpvScope(),op=operations?.snapshot(),frozen=appPaused||root.document.hidden||
        !!root.PVT_RAVE_SESSION?.frozen?.(),busy=transitionBusy||venueInstallBusy||!!audioBusy||slotNavigation;
      const guarded=writer?.fpvGuarded?.()===true;
      const closed=!started||!op||!!op.outcome||inDay()||!!cashFailure;
      const available=guarded&&mayOperate()&&!closed&&!busy&&!frozen&&
        scope.map===MAP_ID&&root.PVT_MAPS?.current?.()?.id===scope.map&&!!layout?.site?.cabin&&!!run?.build?.pads?.office&&
        !criticalPhase(op);
      const context={...scope,writable:false,frozen,closed,busy,local:false,tier:layout?.lot?.tier??-1,
        dock:null,quote:Object.freeze({}),film:null,owned:[],piloting:false,grounded:true,canPilot:false};
      if(!guarded||!ledger||!campaign)return context;
      if(memo?.ledger!==ledger||memo?.campaign!==campaign){
        const rights=FPV.read(currentEnvelope(),scope);
        memo={ledger,campaign,rights};
      }
      Object.assign(context,memo.rights);
      // The catalogue stays visible in consultation, by day and without a
      // quote. Never set writable/local/dock/quote from this presentation.
      if(includeOffice&&uiFocus==='office'&&started&&op&&mediaOrigin()&&layout?.site?.cabin&&run?.build?.pads?.office){
        try{
          const info=FPV.officeCatalog(op,BUILD.reserve(paid));
          if(info)context.office={...info,cash:spendable(),fuelMl:op.fuelMl,
            night:campaign.night,local:atProduction('office'),day:inDay(),ended:!!op.outcome,
            beforePlay:!op.started&&op.elapsedMs===0,festival:!!(FESTIVAL&&op.festival&&op.started),pendingFuel:!!run.preflightFuel};
        }catch{} // Catalogue failure must not affect an existing authorised offer.
      }
      if(!available||context.tier<2)return context;
      const physical=port.context();
      const dock=physical?.dock;
      if(!dock?.position||typeof physical.free!=='function')return context;
      const owns=port.owns()===true;
      Object.assign(context,{writable:true,local:atProduction('office'),dock,
        cruise:physical.cruise,nearDrone:physical.nearDrone===true,canPilot:physical.canPilot===true,
        free:(position)=>physical.free(position)===true,piloting:owns,grounded:!owns,
        preOpening:!op.started&&op.elapsedMs===0&&!run.preflightFuel,
        festivalPurchase:!!(FESTIVAL&&op.festival&&op.started&&!run.preflightFuel)});
      if(includeQuote&&context.local&&context.grounded&&(context.preOpening||context.festivalPurchase)){
        const raw=writer.openingRaw(),opening=writer.loadOpening();
        const blocked=!context.festivalPurchase&&raw!==null&&!writer.fpvPriorOpeningBarrier?.(raw)&&!(opening?.v===1&&opening.id===campaign.id&&
          opening.profile?.campaign?.id===campaign.id&&opening.profile.campaign.night===opening.night&&
          Number.isSafeInteger(opening.night)&&opening.night<campaign.night);
        if(context.office)context.office.openingLocked=blocked;
        context.fuelMl=op.fuelMl;context.setupFuelCents=CAMPAIGN.setupQuote(op).cents;
        context.constructionReserve=BUILD.reserve(paid);
        context.quote=FPV.terms({format:'PVT_RAVE_PROFILE/1',campaign,run:{build:run.build,operations:op},
          ledger:{cash:ledger.snapshot().cash,...(ledger.unlimited?{sandbox:true}:{})}},context,{hasOpening:blocked});
      }
      return context;
    }
    function commit(op,mediaProof){
      const at=state(op?.type==='buy');
      if(!at.writable||!writer?.fpvGuarded?.()||!writer.owns())
        throw Error('A partida não está disponível para gravar Film Maker.');
      const w=writer,source=currentEnvelope(),pinned=w.activeRaw();
      CAMPAIGN.assertCurrent(JSON.parse(pinned),CAMPAIGN.checkpoint(source));
      const prepared=FPV.propose(source,at,op);
      if(prepared.status==='unchanged'){
        if(!w.owns()||w.activeRaw()!==pinned)throw Error('A partida mudou. Reabra antes de repetir.');
        return {film:prepared.rights.film,unchanged:true};
      }
      let profile=prepared.profile;
      if(op.type==='complete'&&mediaProof?.token&&prepared.event?.type==='film.completed/1'){
        const m=centralMarketing();
        if(m)profile=m.finishFilm({token:mediaProof.token,elapsedMs:mediaProof.elapsedMs,
          source,next:profile,result:{event:prepared.event,film:profile.campaign.film}}).profile;
      }
      if(FPV.creditStamp(profile)!==FPV.creditStamp(source))throw Error('Film Maker não pode mudar o crédito.');
      if(profile.campaign.id!==campaign.id||profile.campaign.night!==campaign.night||profile.campaign.revision!==campaign.revision+1)
        throw Error('A partida mudou. Nenhum progresso foi salvo.');
      // Preflight the replacement references before the main commit. Do not
      // reconstruct crowd/bar on a route edit or drone selection.
      const changed=JSON.stringify(profile.ledger)!==JSON.stringify(source.ledger);
      const nextBook=changed?root.PVT_RAVE_LEDGER.create(profile.ledger):ledger;
      const nextRoute=changed?buildRoute(nextBook,operations,profile):null;
      if(!w.owns()||w.activeRaw()!==pinned)throw Error('A partida mudou. Nenhuma gravação.');
      let info;
      try {
        info=w.write(profile,'manual');
        if(info?.committed!==true||!w.owns()){
          const uncertain=Error('Confirmação incerta. Reabra a partida antes de repetir.');
          uncertain.code='FPV_COMMIT_UNCERTAIN';throw uncertain;
        }
      }catch(error){
        haltFPVWrite(w,error);
        throw error;
      }
      // Same JS turn and lease: adopt the confirmed full envelope once,
      // before another action, redraw or autosave can observe an old wallet.
      campaign=profile.campaign;run=profile.run;ledger=nextBook;
      if(nextRoute)bindRoute(nextRoute);
      lastSavedAt=performance.now();dirty=false;retryArm=false;fpvRetryTicket=null;memo=null;
      if(info.degraded)root.queueMicrotask(()=>{if(writer===w&&w.owns())
        noticeSet('Gravação confirmada. A cópia de recuperação não foi atualizada.');});
      return {film:prepared.rights.film,event:prepared.event,saveInfo:info};
    }
    return Object.freeze({context:()=>state(true,true),commit,
      armMedia:()=>centralMarketing()?.armFilm(),releaseMedia:token=>centralMarketing()?.releaseFilm(token),
      claim(value){
        if(!value)return port.claim(false);
        const c=state(false);
        return c.writable&&c.canPilot&&c.film&&port.claim(true)===true;
      },
      notice:noticeSet,afterAction:()=>updateUI(),detached:(frame,shot)=>port.detached?.(frame,shot)});
  }
  function haltFPVWrite(w,error){
    if(error?.code!=='FPV_COMMIT_UNCERTAIN'&&w?.owns())return;
    cashFailure='Film Maker pausado. Reabra e confira a gravação principal antes de repetir.';
    venuePauseLocked=true;playArmed=false;transportIntent++;modeLastAt=0;
    retryArm=false;fpvRetryTicket=null;deck?.pause?.();bosquePause();w?.close();
  }
  function fpvOpeningPlan(){
    const w=writer,current=currentEnvelope(),main=w.activeRaw(),opening=w.openingRaw();
    CAMPAIGN.assertCurrent(JSON.parse(main),CAMPAIGN.checkpoint(current));
    const profile=root.PVT_RAVE_FPV_PERSISTENCE.opening(JSON.parse(opening),current,fpvScope());
    return {w,main,opening,revision:current.campaign.revision,profile};
  }
  function confirmFPVOpening(){
    let w=writer;
    try{
      const plan=fpvOpeningPlan();w=plan.w;
      if(!retryArm||!fpvRetryTicket){
        fpvRetryTicket={main:plan.main,opening:plan.opening,revision:plan.revision};
        retryArm=true;return noticeSet('Confirmar volta? A abertura tem os mesmos drones, a mesma filmagem e o mesmo estado do crédito.');
      }
      const expected=fpvRetryTicket;retryArm=false;fpvRetryTicket=null;
      if(!w.owns()||expected.main!==plan.main||expected.opening!==plan.opening||expected.revision!==plan.revision||
         w.activeRaw()!==plan.main||w.openingRaw()!==plan.opening)
        throw Error('A abertura ou a revisão mudou. Confira novamente.');
      const info=w.write(plan.profile);
      if(info?.committed!==true||!w.owns()){
        const uncertain=Error('Volta não confirmada. Reabra antes de tentar novamente.');
        uncertain.code='FPV_COMMIT_UNCERTAIN';throw uncertain;
      }
      closingPage=true;playArmed=false;deck?.pause?.();bosquePause();w.close();root.location.reload();
    }catch(error){
      retryArm=false;fpvRetryTicket=null;haltFPVWrite(w,error);
      noticeSet('Não voltei à abertura. '+error.message);
    }
  }

  function restoreAccount(before){
    run=before.run;campaign=before.campaign;ledger=root.PVT_RAVE_LEDGER.create(before.ledger);
    FESTIVAL=LEGACY_FESTIVAL||licensed();
    operations=restoredOperations();updateLoad();bindRoute(buildRoute(ledger,operations,before));
  }
  function transaction(station,action,unit=null){
    if(!mayOperate()||!nearStation(station,unit)||operations.snapshot().outcome||criticalPhase(operations.snapshot())||cashFailure||venueInstallBusy)return;
    const before=currentEnvelope();
    try{
      const message=action();
      storeEnvelope();
      if(ledger.snapshot().cash!==before.ledger.cash)FX?.play(station==='stage'?'install':'order',.34);
      else FX?.play(station==='generator'?'switch':'tap',.23);
      noticeSet(message);
      return true;
    }catch(error){
      // Never retain an in-memory debit if the active envelope could not be committed.
      restoreAccount(before);
      noticeSet('Operação cancelada. '+error.message);
    }
  }

  function showFailure(message) {
    if(root.PVT_RAVE_LOADING?.fail(message))return;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;z-index:99999;top:18px;left:18px;max-width:520px;padding:14px;background:#211814;color:#f1ddbd;border:1px solid #a87954;font:14px system-ui';
    el.textContent = 'Taiskar PVT Simulator não abriu. ' + message;
    if(SLOT_RUNTIME.invalid||SLOT_RUNTIME.selected){
      const back=document.createElement('a');
      back.href=SLOT_RUNTIME.slotUrl();back.textContent='Voltar ao menu de partidas';
      back.style.cssText='display:block;color:#a8e4e8;margin-top:10px';
      el.append(back);
    }
    document.body.append(el);
  }

  function changePrice(delta) {
    transaction('gate',()=>{
      const next=clamp(ledger.snapshot().price+delta,10,60);
      ledger.setPrice(next);
      return 'Entrada a '+moneyText(next)+'. Quem já vem pela estrada mantém a cotação.';
    });
  }
  function servicePin(id){return layout?.site.stations.find(p=>(p.unit||p.id)===id);}
  function selectServiceUnit(type,requested=null){
    if(!SERVICES.group(type))return null;
    if(requested!==null)return SERVICES.group(requested)===type&&servicePin(requested)?requested:null;
    return (layout?.site.stations.find(p=>p.id===type)?.unit)||(!run.build?type:null);
  }
  function serviceActionUnit(value,expected){
    const id=value==='toilet'?'wc':value||uiServiceUnit;
    return SERVICES.group(id)===expected&&id===uiServiceUnit&&selectServiceUnit(expected,id)===id?id:null;
  }
  function changeServiceOpen(value,fromPlanner=false){
    const match=/^(bar[23]?|food[23]?|wc[23]?):(open|close)$/.exec(String(value||''));
    if(!match||!run.build||!mayOperate()||cashFailure||audioBusy||venueInstallBusy)return false;
    const [,id,action]=match,type=SERVICES.group(id),op=operations.snapshot();
    if(op.outcome||criticalPhase(op)||!installed(id)||!servicePin(id))return false;
    if(fromPlanner?!isEditing():serviceActionUnit(id,type)!==id||!nearStation(type,id))return false;
    const closed=action==='close';
    if(SERVICES.manualClosed(run.services,id)===closed)return false;
    const before=currentEnvelope();
    try{
      run.services=SERVICES.setManualClosed(run.services,id,closed);
      if(closed&&!route.closeServiceUnit(id))throw Error('A unidade não está pronta para fechar.');
      storeEnvelope();
    }catch(error){
      restoreAccount(before);noticeSet('Não foi possível alterar o atendimento. '+error.message);return false;
    }
    const finishing=closed&&route.summary().services?.byUnit?.[id]?.finishing;
    noticeSet(SERVICES.unitLabel(id)+(finishing?' · Encerrando atendimento':closed?' · Atendimento fechado':' · Atendimento aberto'));
    return true;
  }
  const cleaningTurnEnd=now=>FESTIVAL?(Math.floor(now/PERIOD)+1)*PERIOD:NIGHT_MS;
  function changeCleaningPlan(value,kind){
    const pick=/^(wc[23]?):(\d{1,3})$/.exec(String(value||''));
    if(!pick||!run.build)return false;
    const [,id,number]=pick,n=Number(number),central=uiFocus==='office'&&!!layout?.site.cabin;
    if(!installed(id)||!servicePin(id)||central&&!atProduction('office')||!central&&serviceActionUnit(id,'wc')!==id)return false;
    if(kind==='renew'?n!==0&&n!==1:!SERVICES.crewFloor.includes(n))return false;
    const old=SERVICES.crewPlan(run.services,id),now=operations.snapshot().elapsedMs,until=SERVICES.at(run.services,id).crewUntil;
    // A scheduled renewal owns a real prior turn, even between nights. Allow cancellation there.
    if(until<=now&&old.due===null)return false;
    if(kind==='renew'&&old.renew===!!n||kind==='floor'&&old.floor===n)return false;
    return transaction(central?'office':'wc',()=>{
      const next=kind==='renew'?{...old,renew:!!n,due:n&&until>now?until:null}:{...old,floor:n};
      run.services=SERVICES.setCrewPlan(run.services,id,next);
      return SERVICES.unitLabel(id)+(kind==='floor'?' · Reserva protegida de '+moneyText(n):
        next.renew?' · Renovação automática ligada':' · Renovação automática desligada');
    },central?null:id);
  }
  function hireCleaning(id,op,renewing=false){
    const now=op.elapsedMs,state=SERVICES.at(run.services,id),plan=SERVICES.crewPlan(run.services,id);
    if(SERVICES.stateView(state,now).crewHired)throw Error('Equipe já contratada neste turno.');
    const end=cleaningTurnEnd(now);
    if(end-now<45000)throw Error('Turno quase encerrado. Contrate na próxima abertura.');
    const ref=(id==='wc'?'cleaning-shift':'cleaning-shift-'+id)+':turn:'+campaign.night+':'+end;
    // Same target period, same ID across save/reopen and manual/automatic entry.
    if(!ledger.paid('cleaning-shift',SERVICES.CREW,ref)&&!ledger.charge('cleaning-shift',SERVICES.CREW,ref).ok)
      throw Error('Caixa insuficiente.');
    run.services=SERVICES.withUnit(run.services,id,{...state,crewUntil:end,crewId:ref});
    if(plan.renew)run.services=SERVICES.setCrewPlan(run.services,id,{...plan,due:end});
    return 'Limpeza do '+SERVICES.unitLabel(id)+(renewing?' renovada':' contratada')+' até o fim do turno · −'+moneyText(SERVICES.CREW);
  }
  function autoCleaningCrew(op){
    if(!run.build||!op.started||op.outcome||!mayOperate()||cashFailure)return;
    const due=SERVICES.crewDues(run.services,op.elapsedMs);
    if(!due.length)return;
    const before=currentEnvelope(),renewed=[];
    try{
      for(const id of due){
        const p=SERVICES.crewPlan(run.services,id);
        // A missed renewal does not time-shift into a future surprise charge.
        run.services=SERVICES.setCrewPlan(run.services,id,{...p,due:null});
        if(!installed(id)||!servicePin(id)||cleaningTurnEnd(op.elapsedMs)-op.elapsedMs<45000||
           spendable()<SERVICES.CREW+p.floor)continue;
        renewed.push(hireCleaning(id,op,true));
      }
      storeEnvelope();
      if(renewed.length)noticeSet(renewed.length===1?renewed[0]:renewed.length+' turnos de limpeza renovados · −'+moneyText(renewed.length*SERVICES.CREW));
    }catch(error){
      restoreAccount(before);failCash('Operação pausada para preservar o caixa: '+error.message);
    }
  }
  function campIsLocal(){
    return firstLocal==='camping'&&uiFocus==='camping'&&!managing&&started&&complete()&&localAccess()&&campNearby(true);
  }
  function nearStation(id,unit=null){
    if(id==='camping')return campIsLocal();
    if(!started||!complete()||!localAccess()||uiFocus!==id)return false;
    if(bosqueTab(id)){
      if(id==='bosque'&&!run.build&&!bosqueKit().bought)return !!SITE.nearest(actor?.state,layout,'bosque');
      return bosqueKit().bought&&!!run.bosque&&(managing||!!bosqueNear(id,isFirstLocal(id)?AIM.SCALE:1));
    }
    if(SERVICES.group(id)){
      const selected=uiServiceUnit;
      return !!selected&&(!unit||unit===selected)&&installed(selected)&&
        (managing||(isFirstLocal(id)?aimStationNear(id,selected):!!SITE.nearest(actor?.state,layout,id,1,selected)));
    }
    return installed(id)&&(managing||(isFirstLocal(id)?aimStationNear(id):!!SITE.nearest(actor?.state,layout,id)));
  }
  function nearestStation(){
    const p=SITE.nearest(actor?.state,layout),q=bosqueNear();
    return q&&(!p||p.id==='bosque'||q.distance<p.distance)?q:p;
  }

  function orderFuel(choice="pack") {
    if (!mayOperate()||audioBusy) return;
    if (!nearStation('generator')) return noticeSet('Chegue ao gerador para pedir combustível.');
    const op = operations?.snapshot?.();
    if (run.preflightFuel) return noticeSet('A reserva já foi paga. A entrega está a caminho.');
    if (!op?.started) {
      try {
        configureOpeningFuel(undefined,choice);
        openingFailure = false;
        openingBucketMs = 0;
        noticeSet('Diesel da montagem encomendado. O relógio da festa ainda não começou.');
      } catch (error) {
        noticeSet(error.code === 'opening-fuel-cash' ? 'Caixa insuficiente para esse pedido. Não houve cobrança.' :
          error.code === 'opening-tank-capacity' ? 'Não há espaço para esse pedido no tanque.' :
          'Não consegui guardar a reserva. Nenhum novo débito foi aplicado.');
      }
      return;
    }
    const pack=choice==='pack'?1:choice;
    const attempt = 'fuel-' + SESSION_ID + '-' + Date.now();
    const result = operations.orderFuel(pack, cents => {
      if (!Number.isSafeInteger(cents) || cents < 100 || cents % 100) return false;
      const debit = ledger.charge('fuel', cents / 100, attempt);
      return debit.ok === true;
    }, attempt);
    if (!result.ok) return noticeSet({
      'delivery-after-close':'A entrega não cabe antes do encerramento. O caixa não mudou.',
      'delivery-pending':'Já há uma entrega a caminho.',
      'tank-capacity':'O volume não cabe no tanque.',
      cash:'Caixa insuficiente para esse volume.'
    }[result.reason]||'Pedido não realizado.');
    try {
      storeEnvelope();
    } catch (error) {
      operations.cancelFuel(attempt);
      ledger.refund('fuel', attempt);
      return noticeSet('Não deu para salvar o pedido. Não houve cobrança.');
    }
    FX?.play('order',.32);noticeSet('Pedido confirmado · '+(result.delivery.fuelMl/1000).toLocaleString('pt-BR')+' L por ' + moneyText(result.delivery.cents / 100) + ', previsão de ' + Math.round(result.delivery.etaMs / 1000) + ' s.');
  }

  function pendingOrder(op){
    if(run.preflightFuel)return {opening:true,etaMs:run.preflightFuel.remainingMs,litres:run.preflightFuel.fuelMl/1000};
    return op.pending?{etaMs:Math.max(0,op.pending.arrivalMs-op.elapsedMs),litres:op.pending.fuelMl/1000,cents:op.pending.cents}:null;
  }
  function serviceTiers(id){
    const bought=(type,unit)=>{const u=SERVICES.upgrades[type];return paid(SERVICES.unitKind(u.id,unit),u.cost)?2:1;};
    return {food:!id||SERVICES.group(id)==='food'?bought('food',id||'food'):1,wc:!id||SERVICES.group(id)==='wc'?bought('wc',id||'wc'):1};
  }
  function upgradeService(value,key=null){
    const type=SERVICES.group(value==='toilet'?'wc':value),id=type&&serviceActionUnit(value,type);
    if(!id)return;
    return transaction(type,()=>{
      const eq=kit.serviceUnits?.[id]||{};
      if(type==='bar'){
        key=key||(eq.cooler?'draft':'cooler');
        const item=NIGHTS.investments[key],n=NIGHTS.charter(viewCampaign());
        if(eq[key]||n.night<item.night||n.reputation<item.rep||item.requires&&!eq[item.requires])
          throw Error('Melhoria indisponível: confira noite, reputação e pré-requisito neste bar.');
        const kind=SERVICES.unitKind(item.kind,id);
        if(!ledger.charge(kind,item.price,'install-'+SESSION_ID+'-'+key+(id==='bar'?'':'-'+id)).ok)throw Error('Caixa insuficiente.');
        updateLoad();
        return item.label+' · '+SERVICES.unitLabel(id)+' · −'+moneyText(item.price);
      }
      const item=SERVICES.upgrades[type];
      if(serviceTiers(id)[type]>1)throw Error('Melhoria já instalada.');
      if(type==='wc'&&BUILD.wcUpgradeOccupied?.(layout,id,actor?.state,route.snapshot()))
        throw Error('Libere o espaço da segunda cabine para instalar.');
      const kind=SERVICES.unitKind(item.id,id);
      if(!ledger.charge(kind,item.cost,kind+'-'+SESSION_ID).ok)throw Error('Caixa insuficiente.');
      updateLoad();
      return item.label+' · '+SERVICES.unitLabel(id)+' · −'+moneyText(item.cost);
    },id);
  }
  function serviceAdapter(book,power,current,live){
    const audience=SERVICES.createAudience();
    return {
      audience, menu:()=>book.menu(), isClosed:id=>SERVICES.manualClosed(run.services,id),
      choose(guest,preferences,policy){
        return SERVICES.wantedOrder(guest,preferences,policy,book.menu());
      },
      checkout(id,items,station,round,guest,observeAt,preferences,policy){
        if(!live()||!guest)return null;
        const choices=SERVICES.counterOrder(guest,{...preferences,station,round},policy,book.menu(),items);
        if(Number.isFinite(observeAt))for(const sku of choices.missing)audience.stock(sku,guest.id,observeAt);
        if(!choices.items)return choices.stockShort?{ok:false,stockMiss:true}:null;
        const sale=book.serveOrder(id,true,station,choices.items,round);
        if(!sale.ok)return null;
        dirty=true;
        power.barHype(station==='bar'?.46:.40);
        if(!managing&&station==='food')FX?.local('order',actor?.state,servicePin(preferences?.unit||'food'));
        if(nearStation(station,preferences?.unit||station)){
          const count=Object.values(sale.receipt.items).reduce((a,b)=>a+b,0);
          lastCue='+ '+moneyText(sale.receipt.amount)+' · '+count+(count===1?' item':' itens');
        }
        return {...SERVICES.effects(sale.receipt.items,sale.receipt.amount),items:sale.receipt.items};
      },
      canUseWC(id='wc'){
        return current()&&!!run.services&&SERVICES.stateView(SERVICES.at(run.services,id),power.snapshot().elapsedMs).open;
      },
      useWC(id='wc'){
        if(!current()||SERVICES.manualClosed(run.services,id))return false;
        const next=SERVICES.use(SERVICES.at(run.services,id),power.snapshot().elapsedMs,serviceTiers(id).wc);
        if(!next)return false;
        run.services=SERVICES.withUnit(run.services,id,next);dirty=true;
        return true;
      },
      toiletCapacity:(id='wc')=>serviceTiers(id).wc,
      foodServiceSeconds:(id='food')=>serviceTiers(id).food>1?3.0:5.8
    };
  }
  // Prep orders run before Play. Any mid-event recovery must use the physical Depot.
  const depotWindow=op=>!op.outcome;
  function atDepot(){return installed('depot')&&!!actor&&!!layout&&!!(run.build&&managing&&uiFocus==='depot'&&localAccess()||SITE.nearest(actor.state,layout,'depot'));}
  let freightCache=null;
  function depotFrames(){
    const site=layout?.site?.depot,state=run.depot;
    if(!site||!state?.orders.length&&!state?.returns?.length){
      freightCache=null;return [];
    }
    if(freightCache?.state===state&&freightCache.site===site)return freightCache.frames;
    const frames=root.PVT_RAVE_DEPOT_ART.deliverySlots(site,state,scene.floor);
    freightCache={state,site,frames};
    return frames;
  }
  function depotSpawnReadiness(){
    return root.PVT_RAVE_DEPOT_ART.spawnReadiness(layout?.site?.depot,run.depot,scene?.floor,DEPOT.cityRoute,depotFrames());
  }
  function depotSpawnReady(vendor){return depotSpawnReadiness()[vendor]===true;}
  function depotMessage(reason){
    return ({started:'O evento terminou. Faça a encomenda na próxima abertura.',
      capacity:'O lote não cabe no Depósito considerando as cargas em trânsito.',
      dispatch:'As transportadoras estão ocupadas. Aguarde uma entrega.',
      spawn:'Aguarde o veículo liberar a saída da transportadora.', stale:'O pedido mudou. Confira a oferta atualizada.',
      cash:'Caixa insuficiente.', 'vendor-locked':'Fornecedor desbloqueado em uma expansão posterior.', 'psy-locked':'Psy disponível a partir do depósito nível 4.', 'max-level':'Psy já está no nível máximo.', 'max-tier':'O Depósito já está no tamanho máximo.'})[reason]||'Pedido indisponível.';
  }
  const depotServiceCounts=()=>Object.fromEntries(['bar','food'].map(k=>[k,run.build?[k,k+'2',k+'3'].filter(installed).length:1]));
  function depotView(op,money){
    const depot=DEPOT.view(run.depot,DEPOT.cityRoute),catalog=ledger.menu(),local=atDepot(),window=depotWindow(op),departures=local&&window?depotSpawnReadiness():null;
    const prices=Object.fromEntries(Object.keys(catalog).map(sku=>[sku,Object.fromEntries(Object.keys(depot.vendors).map(vendor=>[vendor,
      [1,2,3].map(packs=>{
        const q=DEPOT.quote(run.depot,sku,vendor,packs,DEPOT.cityRoute),spawnReady=departures?.[vendor]!==false;
        return q.ok?{...q,allowed:local&&window&&spawnReady&&money.cash>=q.cost,reason:!local?'Vá ao Depósito':!window?'Evento encerrado':!spawnReady?depotMessage('spawn'):money.cash<q.cost?'Caixa insuficiente':''}:
          {...q,allowed:false,reason:depotMessage(q.reason)};
      })]))]));
    const low=run.build?DEPOT.low(run.depot,catalog,run.build.pads):[];
    if(low.length&&local)prices.low=Object.fromEntries(Object.keys(depot.vendors).map(id=>[id,
      [1,2,3].map(n=>DEPOT.basket(run.depot,low,id,n,DEPOT.cityRoute))]));
    const freight=depot.shipments.length?depotFrames():[];
    const byId=new Map(freight.filter(f=>!f.row.returning).map(f=>[f.row.id,f]));
    const shipments=depot.shipments.map(o=>{
      const frame=byId.get(o.id);
      return {...o,atBay:frame?.atBay===true,lane:frame?.lane,position:frame?.position};
    });
    const liveOp=operations.snapshot(),psyStations=depotServiceCounts(),psyClock=FESTIVAL?
      !inDay()&&!venuePauseLocked&&(audioLive()||bosquePlaying()):!liveOp.started||!venuePauseLocked;
    return {...depot,shipments,catalog,prices,low,psyClock,psyStatus:DEPOT.psyStatus(run.depot,catalog,psyStations),psyStations,psyCosts:DEPOT.psyCosts,psyBosque:!!run.bosque&&bosqueKit().bought&&installed('bosque'),psyVendorTier:DEPOT.vendorTier,canOrder:local&&window,departures,local,window,festival:FESTIVAL};
  }
  function transferStock(p,qty){
    const move=DEPOT.take(run.depot,p.id,Math.max(0,Math.min(qty,p.capacity-p.stock)));
    if(!move.qty)return 0;
    if(!ledger.receiveDepot(p.id,move.qty).ok)throw Error('Não foi possível transferir o lote.');
    run.depot=move.state;return move.qty;
  }
  let depotDispatchMs=0;
  function depotTick(dtMs,jumping=false){
    if(cashFailure||!installed('depot')||!run.depot||!dtMs)return;
    const next=root.PVT_RAVE_DEPOT_ART.advanceFreight(layout?.site?.depot,run.depot,scene?.floor,dtMs,jumping?[]:trafficRows);
    run.depot=next.state;
    depotDispatchMs+=dtMs;
    let distributed=0,psyEvaluation=false;
    if(next.arrivals.length||depotDispatchMs>=600){
      psyEvaluation=true;
      depotDispatchMs=0;
      if(Object.values(run.depot.stock).some(n=>n>0)){
        const serviceCounts=depotServiceCounts();
        for(const p of Object.values(ledger.menu())){
          // Same rule for both counters. Service upgrades never enlarge shelf space.
          if(p.stock>p.pack||!serviceCounts[p.station])continue;
          distributed+=transferStock(p,p.capacity-p.stock);
        }
      }
    }
    // Use the existing playable clock and writer; no timer, credit, or order
    // catch-up when the simulation is paused or when a time jump occurs.
    if(!jumping&&psyEvaluation&&run.depot.psy?.enabled&&mayOperate()&&!operations.snapshot().outcome&&
       !criticalPhase(operations.snapshot())&&!venueInstallBusy){
      const before=currentEnvelope();
      try{
        const plan=DEPOT.psyStep(run.depot,{catalog:ledger.menu(),cash:spendable(),ready:depotSpawnReadiness(),stations:depotServiceCounts(),route:DEPOT.cityRoute});
        if(plan.changed){
          if(plan.charge&&!ledger.charge(plan.charge.kind,plan.charge.cost,plan.charge.id).ok)throw Error('O recibo da encomenda automática não foi aceito.');
          run.depot=plan.state;
          storeEnvelope();
        }
      }catch(error){
        restoreAccount(before);
        failCash('Automação interrompida. Nenhuma nova compra foi mantida: '+error.message);
        return;
      }
    }
    if(jumping||!next.arrivals.length&&!distributed)return;
    saveTick();
    if(cashFailure)return;
    if(next.arrivals.length){
      FX?.play('drop',.27);
      const qty=next.arrivals.reduce((n,r)=>n+r.qty,0);
      noticeSet(qty+' un. entregues ao Depósito. A reposição dos postos é automática.');
    }
  }
  let statementCache=null;
  function accounting(){
    const count=ledger.snapshot().receiptCount,board=run.business.board;
    if(statementCache?.ledger===ledger&&statementCache.count===count&&statementCache.board===board)return statementCache;
    const rows=ledger.receipts().slice(campaign.history?.carry?.length||0);
    const totals=TY.sum(board,ARCHIVE.tally(rows));
    const statement=run.build?ARCHIVE.statement(totals,rows,run.business.boardCredit):null;
    const cleaningContracts=new Set();
    for(const r of rows)if(r.kind==='cleaning-shift'&&r.type==='charge'){
      const match=/^cleaning-shift(?:-(wc[23]))?:/.exec(r.id);
      if(match&&ledger.paid('cleaning-shift',SERVICES.CREW,r.id))cleaningContracts.add(match[1]||'wc');
    }
    return statementCache={count,ledger,board,totals,statement,cleaningContracts};
  }
  function serviceView(op,summary,{totals:local,cleaningContracts}=accounting()){
    const q=summary.services?.byUnit||{},now=op.elapsedMs,byUnit={};
    const menu=ledger.menu();
    const items=Object.fromEntries(['bar','food'].map(type=>[type,Object.values(menu).filter(p=>p.station===type).map(p=>({...p,
      cap:p.capacity,restockQty:p.pack,restockCost:p.packCost,depotStock:run.depot.stock[p.id]}))]));
    for(const pin of layout.site.stations){
      const id=pin.unit||pin.id,type=SERVICES.group(id);if(!type)continue;
      const m=q[id]||{},closed=SERVICES.manualClosed(run.services,id),
        manualState=closed?(m.finishing?'closing':'closed'):'open',
        common={id,type,label:SERVICES.unitLabel(id),pin,queue:m.waitingOnly??m.waiting??0,
          waitSeconds:Math.ceil(m.oldestQueue??m.oldestWait??0),manualState,manualControl:!!run.build&&installed(id)};
      const eq=kit.serviceUnits?.[id]||{};
      if(type==='wc'){
        const s=SERVICES.at(run.services,id),f=SERVICES.stateView(s,now),units=eq.units||1,
          crewPlan=SERVICES.crewPlan(run.services,id),crewFloors=SERVICES.crewFloor;
        byUnit[id]={...common,occupied:m.wcActive||0,bays:m.wcBays,available:f.open&&!closed,
          cleanliness:s.cleanliness,cleaningSeconds:f.cleanSeconds,crewHired:f.crewHired,crewCost:SERVICES.CREW,
          units,canClean:s.cleanliness<100&&!f.cleaning&&!m.wcOccupied,crewRenew:crewPlan.renew,crewFloor:crewPlan.floor,
          crewNextFloor:crewFloors[(crewFloors.indexOf(crewPlan.floor)+1)%crewFloors.length],
           crewScheduled:crewPlan.due!==null,crewEnded:!f.crewHired&&cleaningContracts.has(id),
          canHire:cleaningTurnEnd(now)-now>=45000,
          status:closed?(manualState==='closing'?'Encerrando atendimento':'Atendimento fechado'):
            f.cleaning?'Em limpeza':f.open?'Em operação':'Fechado para limpeza',
          upgrade:units>1?null:SERVICES.upgrades.wc};
        continue;
      }
      const bar=type==='bar',owned=bar?eq.draft:eq.tier>1;
      const up=bar?NIGHTS.investments[eq.cooler?'draft':'cooler']:SERVICES.upgrades.food;
      const unlocked=!bar||viewCampaign(op).night>=up.night&&campaign.reputation>=up.rep;
      const costs=(bar?local.barCostR:local.foodCostR)||0,gross=(bar?local.barR:local.foodR)||0;
      byUnit[id]={...common,items:items[type],equipment:bar?['cooler','draft'].filter(k=>eq[k]).map(k=>NIGHTS.investments[k].label):
          eq.tier>1?[SERVICES.upgrades.food.label]:[],available:!closed&&(!bar||!run.auxiliaryOff),serving:!!m.serving,rush:!!m.rush,
        status:closed?(manualState==='closing'?'Encerrando atendimento':'Atendimento fechado'):undefined,
        revenue:gross,margin:gross-costs,sales:bar?local.barSales:local.foodSales,
        upgrade:owned?null:{label:up.label,cost:up.cost??up.price,detail:unlocked?(up.detail||up.effect):
          (FESTIVAL?'Dia ':'Noite ')+up.night+' · '+REP.title(up.rep),locked:!unlocked}};
    }
    const pick=type=>byUnit[SERVICES.group(uiServiceUnit)===type?uiServiceUnit:null]||Object.values(byUnit).find(s=>s.type===type);
    return {byUnit,bar:pick('bar'),food:pick('food'),toilet:pick('wc')};
  }
  // This history is display-only. It takes samples from played time; it neither
  // advances simulation nor persists invented samples across a cold reopen.
  const officeMonitor={key:"",bucket:-1,serial:0,next:0,history:[],frame:null};
  function officeDisplay(op,money,summary){
    if(!campaign||!layout?.site.cabin)return null;
    const key=campaign.id+":"+viewCampaign(op).night, bucket=Math.floor(op.elapsedMs/10000),now=performance.now();
    const cap=Math.max(1,kit.capacity),max=Math.max(1,op.generatorWatts);
    const point={ros:money.cash,unlimited:ledger.unlimited,people:summary.admittedInside||0,capacity:cap,watts:op.demandWatts,max,clock:op.phase.clock};
    const restart=key!==officeMonitor.key||bucket<officeMonitor.bucket;
    if(restart){officeMonitor.key=key;officeMonitor.bucket=-1;officeMonitor.history=[];officeMonitor.next=0;officeMonitor.frame=null;}
    const sampled=bucket!==officeMonitor.bucket;
    if(sampled){
      officeMonitor.bucket=bucket;officeMonitor.history.push(point);
      if(officeMonitor.history.length>24)officeMonitor.history.shift();
    }
    if(sampled||now>=officeMonitor.next&&JSON.stringify(point)!==officeMonitor.frame?.stamp){
      officeMonitor.next=now+2500;
      officeMonitor.frame={...point,id:++officeMonitor.serial,stamp:JSON.stringify(point),history:officeMonitor.history.slice()};
    }
    return officeMonitor.frame;
  }
  // Rebuild the physical supports only on an actual mounting change.
  // Aiming moves the beam and guide, without remeshing the festival on every drag.
  function visibleMounts(){
    const base=run.laserSetup,draft=managing&&ui?.aimPreview?.();
    if(!draft||(draft.l.mount===(base?.l?.mount||'air')&&draft.r.mount===(base?.r?.mount||'air')))return base;
    return {...base,l:{...base?.l,mount:draft.l.mount},r:{...base?.r,mount:draft.r.mount}};
  }
  function renderState(){
    const op=operations.snapshot(),money=ledger.snapshot(),summary=route?.summary?.()||{},cue=root.PVT_RAVE_LIGHT_CUE?.snapshot?.()||{},active=onlineGear(op);
    const playing=audioLive();
    const serviceUnits={};
    for(const [id,u] of Object.entries(kit.serviceUnits||{})){
      const type=SERVICES.group(id),s=SERVICES.at(run.services,id);
      const manualClosed=SERVICES.manualClosed(run.services,id);
      serviceUnits[id]=type==='wc'?{...u,cleanliness:s.cleanliness,...SERVICES.stateView(s,op.elapsedMs),manualClosed}:{...u,manualClosed};
    }
    const led=managing&&kit.screen?ui?.ledPreview?.():undefined;
    const serviceVisualKey=Object.entries(serviceUnits).map(([id,u])=>[id,+!!u.cooler,+!!u.draft,u.tier||0,u.units||0].join(':')).join(',');
    const minute=skyTime(op),sky=skyAt(op,minute);
    return {...kit,...(led===undefined?{}:{rig:{...kit.rig,wings:led}}),festivalQuiet:FESTIVAL&&route?.quiet===true&&mayOperate()&&!inDay()&&!op.outcome,skyMinute:minute,skyNight:viewCampaign(op)?.night,daylight:sky?.light||0,sun:sky?.sun,laserSetup:visibleMounts(),bosque:bosqueView(op),pausedVenue:venuePauseLocked&&!inDay(),managing,sceneryOn:active.lit,lightsOn:!!cue.fixtures,laserOn:!!cue.lasers,vjOn:!!cue.panel,screenOn:active.screen,layout:ghost?{...layout,mounts:ghost.mounts}:layout,auxiliaryOff:run.auxiliaryOff,help:active.help,run:!inDay()&&installed('generator')&&!!op.fuelMl&&!op.tripped&&!op.outcome,
      risers:WBN.risers(layout.space,ghost?.mounts||layout.mounts,catalogPreview?.previewState),
      ...(menuBackdrop?{stage:true,rig:menuBackdrop.rig,lot:menuBackdrop.lot,lights:false,laser:false,laserOn:false,screen:false,screenOn:false,vj:false,layout:{...layout,space:menuBackdrop.space,lot:menuBackdrop.lot,fence:menuBackdrop.fence,mounts:[]}}:{}),
      closed:inDay()||!!op.outcome,tripped:op.tripped,playing,summary,price:money.price,head:summary.head,alert:summary.alert,
      staff:TY.staffAt(run.business,op.elapsedMs),town:mythRows.length?mythCombined(townVisible):townVisible,mythBeach,fish:fishVisible,traffic:trafficRows,mediaBoard:paidBoard(op),artists:liveShows(op.elapsedMs),officeTelemetry:officeDisplay(op,money,summary),depot:{...run.depot,codes:DEPOT.codes,vendors:DEPOT.vendors,freightFrames:depotFrames(),psyAtlas:psyAtlasIndex},
      serviceUnits,serviceVisualKey,services:{food:serviceUnits.food,wc:serviceUnits.wc},
      water:money.water,drink:money.stock-money.water,fuel:op.fuelMl/1000,elapsed:op.elapsedMs,pending:pendingOrder(op),
      generator:op.generatorWatts>=8500,kick:playing?cue.kick||0:0,air:playing?cue.air||0:0,
      admitAgeMs:Math.max(0,performance.now()-admissionAt),
      admitFlash:Math.min(1,Math.max(0,(1220-(performance.now()-admissionAt))/420))};
  }
  function campsiteReason(op,money){
    const a=actor?.state;
    return CAMP.reason({origin:campsiteMap(),permit:licensed(),op,cash:money.cash,
      live:complete()&&!venuePauseLocked&&(audioLive()||bosquePlaying()),interval:run.intermission,
      blocked:!!a&&SITE.collides(a.x,a.z,.4,{blocks:CAMP.poles})});
  }
  function permitReason(op,money){
    const k=TY.permit;
    if(FESTIVAL)return '';
    if(kit.lot.tier<k.tier)return 'Chegue ao Terraço e construa a Central de comando.';
    if(!installed('office'))return 'Instale a Central de comando.';
    if(!complete())return 'Conclua a montagem essencial.';
    if(op.pending||run.preflightFuel)return 'Aguarde a entrega de diesel.';
    if(op.tripped||op.fuelMl<=0)return 'Restabeleça a energia no gerador.';
    if(money.cash<k.price)return 'Faltam '+moneyText(k.price-money.cash)+' no caixa.';
    return '';
  }
  function productionCredit(op,money,fuel){
    if(!layout?.site.cabin)return {offer:null,options:{unlocked:false}};
    const char=NIGHTS.charter(viewCampaign(op)),tier=kit.lot.tier;
    const candidates=[];
    const add=(key,p,label,priority,w=p?.watts||0)=>{
      if(!p||!p.price||paid(p.kind,p.price)||p.requires&&!kit[p.requires])return;
      const gate=REP.need(p,char,money.cash);
      if(gate.shortNight||gate.shortRep||w>0&&op.demandWatts+w>op.generatorWatts)return;
      candidates.push({id:key,label:label||p.label||p.name,price:p.price,priority});
    };
    for(const key of ["draft","cooler","check","fast","canopy","economy"])
      add(key,NIGHTS.investments[key],null,key==="economy"&&op.fuelMl<12000?5:key==="draft"?4:2);
    const gen=kit.power.next;
    if(gen)add(gen.kind,gen,null,op.demandWatts/op.generatorWatts>.72?6:3,0);
    const stage=WORK.parts[["deck","stage","temple","scar","recife"][tier]];
    if(stage)add(stage.id,stage,null,4,stage.watts-(WORK.parts[kit.rig.stage]?.watts||0));
    const tickets=money.sold+(campaign.history?.totals?.tickets||0);
    const project=money.debt?null:BUSINESS.projectCredit({tier,cash:money.cash,reserve:fuel.cents/100,earned:tickets,options:candidates});
    const options={unlocked:true,managed:true,dry:!op.fuelMl,cannotFuel:money.cash<fuel.cents/100,projectAmount:project?.amount};
    const offer=ledger.creditOffer(options);
    return {offer:offer?.kind==="project"?{...offer,project}:offer,options};
  }
  function updateUI(){
    if(appPaused||!ui||!ledger||!operations)return;
    const money=moneyView(),op=displayOp(operations.snapshot()),flow=route.summary(),near=nearestStation();
    const nearVenue=localAccess();
    if(managing&&uiFocus&&!nearVenue){catalogCancel(false);uiFocus=null;uiServiceUnit=null;ui.openMap('region');}
    if(listenZone&&(!audioLive()||!managing||uiFocus!=='stage'))audition(null);
    if((uiFocus||managing)&&(op.outcome||criticalPhase(op,money)||!managing&&!campIsLocal()&&
      !(isFirstLocal(uiFocus)?aimStationNear(uiFocus,uiServiceUnit):uiServiceUnit?SITE.nearest(actor.state,layout,uiFocus,1,uiServiceUnit):uiFocus===near?.id))){
      catalogCancel(false);uiFocus=null;uiServiceUnit=null;firstLocal=null;managing=false;ui.reset();
    }
    const fuelOffer=readFuelOffer(op,money),creditOffer=(uiFocus==="office"||FESTIVAL&&!op.fuelMl)?productionCredit(op,money,fuelOffer).offer:null,
      festivalDead=FESTIVAL&&TY.stranded(op,fuelOffer,creditOffer)&&!bosqueRecovery(op,money);
    if(!festivalDead)festivalRestartArm=false;
    const account=accounting(),{totals,statement}=account;
    const view={money,op,flow,near,construction:buildingView(),audience:route.audience?.(),laserSetup:run.laserSetup,vjLook:run.vjLook,bosque:bosqueView(op,true),site:layout.site,heightAt:(x,z)=>scene.floor(x,z),kit,started,managing,nearVenue,focus:uiFocus,serviceUnit:SERVICES.group(uiFocus)?uiServiceUnit:null,services:serviceView(op,flow,account),depot:depotView(op,money),production:productionView(op),track:deck?.snapshot?.()||{},n:rulesFor(op),laserPoints:uiFocus==='stage'?laserPointOffers(op,money):[],
      repeatQueue:repeatQueue(),daytime:inDay(),dayReport:run.build&&!op.started?(ledger.unlimited&&campaign?.lastReview?{...campaign.lastReview,cash:Infinity}:campaign?.lastReview):null,closing:transitionBusy,
      permit:run.build&&!LEGACY_FESTIVAL?{...TY.permit,own:licensed(),reason:permitReason(op,money)}:null,
      camping:campsiteMap()&&licensed()?{price:CAMP.deed.price,discount:CAMP.discountPct,tariff:CAMP.tariff,capacity:CAMP.capacity,
        own:!!run.camping,fee:run.camping?.fee,reason:run.camping?'':campsiteReason(op,money)}:null,
      intermission:!!run.intermission,fuelOffer,creditOffer,energy:uiFocus==='generator'?energyView(op,money,NIGHTS.charter(viewCampaign(op)),projectedCatalog().peak):null,festivalDead,festivalRestartArm,pausedVenue:venuePauseLocked,
      previousFestival:LEGACY_FESTIVAL&&!started&&root.PVT_RAVE_CAMPAIGN_RUNTIME.festivalSlots().parent,
      festival:FESTIVAL,menuOnly:MENU_ONLY,saveId:SLOT_RUNTIME.selected,slotsBusy:slotNavigation,
      fame:TY.pop(run.business),event:TY.event(op.elapsedMs,BUSINESS.options.seed,FESTIVAL),
      staff:TY.staffAt(run.business,op.elapsedMs),retryArm,canRetry:canRetryOpening(op),
      firstLocal:!!firstLocal&&firstLocal===uiFocus,
      context:started&&!managing&&!uiFocus&&root.document.body.dataset.perspective!=='first'?contextPoint():null,space:menuBackdrop?.space??layout.space,version:uiVersion,model:catalogModel,
      listenZone,bench:managing?workbenchView():null,canopies:managing?tentView():null,peak:projectedCatalog().peak,
      project:!!recipePreview,preview:!!catalogPreview,totals,statement,
      campaign,openRep:run.reputationRoad?.base,repRoad:REP.progress(run.reputationRoad,money,rulesFor(op).goal),review:NIGHTS.review(campaign,op,money,flow.stats,onlineGear(op)),full:validFullAnalysis(),playing:audioLive(),
      playingDeck:!!deck?.isPlaying?.(),writable:mayOperate()&&!cashFailure,busy:!!audioBusy||venueInstallBusy,
      crew:Math.max(0,(run.crewUntil||0)-op.elapsedMs),pending:pendingOrder(op),auxiliaryOff:run.auxiliaryOff,
      reserve:Math.floor(op.fuelMl/burnRate(op)),
      error:cashFailure||profileError||initError,notice:retryArm||performance.now()-lastNotice<4400?notice:'',
      cue:lastCue};
    if(managing&&uiFocus==='stage'&&kit.screen){
      const isolated=!onlineGear(op).screen;
      view.screenStatus={isolated,powered:!isolated&&!!op.fuelMl&&!op.tripped&&!op.outcome,
        vjLive:!!showCue?.snapshot?.().panel};
    }
    if(managing&&uiFocus==='stage'&&kit.fogMachine){
      view.fogSetup=run.fogSetup;
      view.fogStatus={...showCue?.fogStatus(),isolated:!onlineGear(op).fogMachine};
    }
    view.critical=criticalStatus(op,money);
    view.dawnSkipReason=dayAdvanceIssue(op);
    view.dawnCanSkip=dawnDecisionReady();
    ui.update(view);
    presentDawnReceipt(view);
    if(!mythHandle)story?.pump();
    sampleFloorSound();
    if(lastCue)lastCue='';
    if(mayOperate()&&performance.now()-lastSavedAt>5000&&!cashFailure)saveTick();
  }
  function saveTick(){
    try{storeEnvelope();dirty=false;}
    catch(error){
      failCash('Gravação interrompida. Mantenha esta janela aberta e tente salvar de novo. '+error.message);
    }
  }

  function festivalMusicStep(dtMs,op,main,secondary,s=null,k=null){
    // Logistics and the public share the actual played portion, never a silent blackout.
    // A finished track, pause or both dry keep the same ETA. Acoustic distance is irrelevant.
    const first=main?Math.ceil(Math.round(op.fuelMl*1000)/Math.max(1,burnRate(op))):0;
    const second=secondary?BOSQUE.playingWindow(s,k,op.elapsedMs):0;
    return Math.min(dtMs,Math.max(first,second));
  }
  function trafficStep(dt,op,partyMoving,played=dt){
    if(!traffic)return;
    const hour=Number(String(op.phase.clock).split(":")[0]),obstacles=[];
    if(actor?.state)obstacles.push({x:actor.state.x,z:actor.state.z,radius:.46,pedestrian:true});
    for(const p of route.peopleProvider())if(p.x<-76&&p.z>23)obstacles.push({x:p.x,z:p.z,radius:.37,pedestrian:true});
    const deliveries=root.PVT_RAVE_DEPOT_ART.streetObstacles(depotFrames());
    if(partyMoving){
      traffic.tick(played,{hour,partyMoving:true,obstacles,deliveries});
      for(const arrived of traffic.drain())route.parkingDrop(arrived);
    }
    const ambient=partyMoving?dt-played:dt;
    if(ambient>0)traffic.tick(ambient,{hour,partyMoving:false,obstacles,deliveries});
    trafficRows=traffic.rows();
  }
  function quietFestivalGuests(dtMs,op){
    if(dtMs&&!op.outcome&&!openingFailure)route.quietTick(dtMs/1000,{layout,build:BUILD});
  }
  function modeStep(dt) {
    if (cashFailure || !route || !operations || !ledger || !mayOperate()) return;
    const dtMs = Math.round(clamp(dt, 0, 0.05) * 1000);
    if(!started)return;
    const depotOp=displayOp(operations.snapshot());
    // A silent Festival returns early below. Stop the native transports first,
    // including in-flight starts, before any zero-event/quiet/critical return.
    pauseOnTrip(depotOp);bosquePauseOnTrip(depotOp);
    if(mythHandle){
      if(mythDancing){
        const reduced=root.PVT_RAVE_GRAPHICS?.settings?.()?.motion==='still';
        mythRows=mythDancers(dtMs,reduced,mythDancing.place)||[];
      }
      return;
    }
    if(criticalPhase(depotOp)){recordFinalLoss(depotOp);return;}
    const hourText=String(depotOp.phase.clock).split(':');
    const hour=Number(hourText[0])+Number(hourText[1])/60;
    if(town){
      townTime+=dtMs;townStep-=dtMs;
      if(townStep<=0){
        townStep+=100;townHour=hour;townRows=town.sample(townTime,hour,mythBeachView);
        const a=root.PVT_RAVE_TOWN_ART;
        townVisible=townAtlasOffset<0?[]:townRows.flatMap(r=>{
          const k=r.beachGuest?a?.guest(r.art,r.pose==='stand'?'idle':'action'):a?.resolve(r.art,r.pose);
          if(!k)return [];
          let q=townBodies.get(r.id);
          if(!q){q={id:'litoral:'+r.id,order:925+townBodies.size,light:[.32,.35,.38],target:[.32,.35,.38]};townBodies.set(r.id,q);}
          Object.assign(q,{x:r.x,y:r.y+.061,z:r.z,heading:r.heading,town:true,poseTown:r.pose,
            phase:r.phase*6.283,atlas:townAtlasOffset+k.index,frameSet:k.frameSet,height:k.height??r.height,
            rate:k.rate??(r.beachGuest?(r.pose==='walk'?6:r.pose==='play'?2.6:0):0),
            energy:k.energy??(r.beachGuest?.21:.84),shadow:k.shadow!==false,uv:k.uv??(r.beachGuest?.12:0)});
          return [q];
        });
      }
    }
    mythStep(dtMs,depotOp);
    if(mythHandle||cashFailure)return;
    // Ambient observers are isolated from customer flow, accounting and saves.
    if(!localStage && !MENU_ONLY && MAP_ID==='map-rave-primeira-noite' && root.PVT_MAPS.current()?.id===MAP_ID &&
       layout?.lot && scene && root.PVT_RAVE_OBSERVERS && !root.PVT_RAVE_SESSION?.frozen?.()){
      const owner=String(campaign?.id??SLOT_RUNTIME.selected??'ambient');
      if(!observerWorld||owner!==observerOwner){
        observerOwner=owner;let seed=2166136261;for(const ch of owner)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
        observerWorld=root.PVT_RAVE_OBSERVERS.create({seed:seed>>>0,site:SITE,region:root.PVT_RAVE_LITORAL,traffic:root.PVT_RAVE_TRAFFIC,
          world:{floor:(x,z)=>scene.floor(x,z),collides:(x,z,r,y,h)=>scene.collides(x,z,r,y,h),
            wooded:(x,z,lot)=>root.PVT_RAVE_GROVE?.collides(x,z,8,lot)===true,
            occupied:(x,z,r)=>!!actor?.state&&Math.hypot(actor.state.x-x,actor.state.z-z)<r+.45,
            canRetire:p=>!root.PVT_RAVE_FILM_LIVE?.active?.()&&root.PVT_RAVE_OBSERVERS.offscreen(root.PVT_RAVE_VIEW?.state?.(),p,scene.floor(p.x,p.z),root.innerWidth/Math.max(1,root.innerHeight),performance.now())}});
      }
      const f=layout.site?.frames?.stage,stage=f?.point?.({x:-59,z:layout.space.z})??{x:-59,z:layout.space.z};
      const parts=String(depotOp.phase.clock).split(':').map(Number);
      observerWorld.tick(dtMs/1000,{lot:layout.lot,stage,minute:skyTime(depotOp)??parts[0]*60+parts[1],
        day:viewCampaign(depotOp).night,popularity:TY.pop(run.business),capacity:kit.capacity});
    }else if(localStage||root.PVT_MAPS.current()?.id!==MAP_ID){observerWorld=null;observerOwner=null;}

    if(!FESTIVAL)trafficStep(dt,depotOp,inDay()||!venuePauseLocked&&!depotOp.outcome&&(audioLive()||bosquePlaying()));
    if(!FESTIVAL&&!depotOp.outcome&&(!depotOp.started||!venuePauseLocked))depotTick(dtMs);
    if(inDay()){
      if(FESTIVAL)trafficStep(dt,depotOp,false);else preflightTick(dtMs);
      daytime(dtMs);return;
    }
    if(depotOp.outcome)autoClose(depotOp);
    if(transitionBusy)return;
    if(venuePauseLocked){if(!FESTIVAL)preflightTick(dtMs);else{trafficStep(dt,depotOp,false);quietFestivalGuests(dtMs,depotOp);}return;}
    if(openingFailure)return;
    if (!playArmed && !audioBusy && deck?.isPlaying?.()) deck.pause();
    if(playArmed&&!audioBusy){
      const track=deck?.snapshot?.();
      if(track?.status==='ended')void wrapMusic(track,depotOp);
    }
    syncBosquePlaylist(depotOp);
    if(cashFailure)return;
    const requestedPlay = playArmed && validFullAnalysis() && deck?.isPlaying?.() === true;
    let alternatePlay=bosquePlaying();
    if((FESTIVAL?(audioLive()||alternatePlay):(requestedPlay||alternatePlay))&&!operations.snapshot().started&&run.preflightFuel&&
       run.preflightFuel.playOpeningUnits===undefined){
      try{configureOpeningFuel(openingBucketMs,undefined,true);openingBucketMs=0;}
      catch(error){preflightFault(error);return;}
    }
    if(loadSignature!==operations.snapshot().phase.id)updateLoad();
    const before = operations.snapshot();
    operations.setEfficiency(efficiency(before));
    const live = audioLive();
    alternatePlay=bosquePlaying();
    const alternateOutage=!FESTIVAL&&bosqueInterrupted&&!!run.bosque&&(run.bosque.units<=0||run.bosque.breaker);
    const eventMs=FESTIVAL?festivalMusicStep(dtMs,before,live,alternatePlay,run.bosque,alternatePlay?bosqueKit():null):dtMs;
    if(FESTIVAL){
      trafficStep(dtMs/1000,before,eventMs>0&&!before.outcome,eventMs/1000);
      if(!eventMs){quietFestivalGuests(dtMs,before);return;}
    }
    // Depot dispatch, both diesel tanks, and the crowd use the same playable step.
    if(FESTIVAL&&!before.outcome)depotTick(eventMs);
    if(cashFailure)return;
    const opResult = operations.advance(eventMs, {
      requestedPlay:FESTIVAL?live:requestedPlay,alternatePlay,alternateOutage,
      activeCrowd: live||alternatePlay ? route.summary().admittedInside : 0,
      cashCents: spendable() * 100,
      fuelCreditAvailable:(op,quote)=>centralCanFuel(op,moneyView(),quote.cents/100),
      backupAvailable:!!run.preflightFuel
    });
    const mainInterrupted=pauseOnTrip(opResult);
    if(run.bosque){
      const beforeBosque=run.bosque;
      run.bosque=BOSQUE.tick(beforeBosque,bosqueKit(),before.elapsedMs,opResult.elapsedMs,alternatePlay);
      if(beforeBosque.pending&&!run.bosque.pending || (beforeBosque.units>0)!==(run.bosque.units>0)){
        dirty=true;syncBosque();
      }
      if(beforeBosque.pending&&!run.bosque.pending){
        FX?.play('drop',.27);noticeSet('Entrega recebida · 4 L no Gerador Secundário.');
      }
      if(alternatePlay&&beforeBosque.units>0&&!run.bosque.units)bosqueInterrupted=true;
      bosquePauseOnTrip(opResult);
      if(run.bosque.units&&!run.bosque.breaker)bosqueInterrupted=false;
    }
    if (opResult.deliveredMl > 0) {
      dirty=true;
      FX?.play('drop',.27);noticeSet('Entrega recebida · '+(opResult.deliveredMl/1000).toLocaleString('pt-BR')+' L no gerador.');
    }
    if (mainInterrupted || requestedPlay && !opResult.powered) {
      notice = opResult.tripped ? 'Disjuntor caiu. No gerador, alivie a carga dos subs ou amplie o quadro e rearme.' :
        opResult.fuelMl <= 0 ? (run.preflightFuel?'Combustível acabou. Aguarde o diesel já encomendado.':
          'Combustível acabou. Vá ao gerador para pedir 10 L.') :
        'A noite terminou; os visitantes começam a sair.';
    }
    if (live || alternatePlay || opResult.elapsedMs > before.elapsedMs || opResult.outcome) {
      
      if(run.circus){const next=PROD.prune(run.circus,opResult.elapsedMs);if(!next.length){delete run.circus;dirty=true;}else if(next.length!==PROD.records(run.circus).length){run.circus=next;dirty=true;}}
      if(run.services){
        const q=route.summary().services?.byUnit||{};
        const next=SERVICES.mapUnits(run.services,(s,id)=>SERVICES.step(s,opResult.elapsedMs,{occupied:!!q[id]?.wcOccupied,automatic:!opResult.outcome}));
        if(next!==run.services){run.services=next;dirty=true;}
      }
      const ticketMs = root.PVT_RAVE_LEDGER.admissionIntervalMs(ledger.snapshot().price, kit.stage);
      const interval = root.PVT_RAVE_OPERATIONS.arrivalSeconds({ ticketMs, phaseDemand: Math.min(4,opResult.phase.demand), hype: opResult.hype });
      const standardSold=ledger.snapshot().sold;
      route.tick(FESTIVAL?eventMs/1000:clamp(dt, 0, 0.05), {
        open: !!(live && opResult.powered || alternatePlay && !opResult.outcome),
        interval,
        barOpen: !!((live && opResult.powered || alternatePlay && !opResult.outcome) && !run.auxiliaryOff),
        closed:!!(opResult.outcome||run.intermission),conditions:{...mediaDemand(rulesFor(opResult),opResult,live),intermission:!!run.intermission,bosque:alternatePlay?bosqueKit().capacity:0,mainLive:live,localOutage:alternatePlay&&!!(opResult.tripped||opResult.fuelMl<=0),outage:!alternatePlay&&!live&&!!(alternateOutage||opResult.tripped||opResult.fuelMl<=0)}
      });
      const f=route.summary();
      const active=run.intermission?0:(live&&opResult.powered?f.mainActive:0)+(alternatePlay?f.bosqueActive:0);
      const danceFlow={...f,dancing:active};
      if((live||alternatePlay)&&run.reputationRoad){
        const stamp=REP.advance(run.reputationRoad,{m:ledger.snapshot(),flow:danceFlow,op:opResult,
          liveDelta:opResult.liveMs-before.liveMs,goal:rulesFor(opResult).goal});
        run.reputationRoad=stamp.state;
        if(stamp.granted.length){
          const gained=stamp.points-(campaign.reputation??35);
          const stars=REP.rank(stamp.points).stars,leveled=stars>REP.rank(campaign.reputation??35).stars;
          campaign={...campaign,reputation:stamp.points};dirty=true;
          if(leveled){FX?.play('install',.30);noticeSet(stars===1?'Sua primeira estrela · veja o PA no catálogo':'Você chegou a '+stars+' estrelas.');}
          else if(gained>0)noticeSet(stamp.granted.map(s=>s.name).join(' · ')+'   +'+gained+' pts');
        }
      }
      if(opResult.elapsedMs>before.elapsedMs){
        run.business=TY.observe(run.business,opResult,danceFlow,ledger.snapshot(),rulesFor(opResult).pressure.index);
        const servicing=!!run.preflightFuel;
        if(preflightTick(eventMs))return;
        ledgerFestival(opResult);autoCrew(servicing&&!run.preflightFuel?operations.snapshot():opResult,before);
        if(cashFailure)return;
        autoCleaningCrew(opResult);
        if(cashFailure)return;
        stepCampaign(opResult,before,f,standardSold,live);
      }else if(preflightTick(eventMs))return;
      if(run.intermission&&route.clear){
        // Only an explicitly requested interval can pause the two stages.
        // Do not spend fuel or resume a deck on behalf of the player.
        delete run.intermission;
        transportIntent++;playArmed=false;venuePauseLocked=true;
        deck?.pause?.();bosquePause();showCue?.sync();dirty=true;
        noticeSet('Recinto livre · B para construir. Play reabre a portaria.');
      }
      if(dirty)saveTick();
    }else if(preflightTick(eventMs))return;
    if (opResult.outcome) {
      if(opResult.outcome==='failed-insolvent')recordFinalLoss(opResult);
      bosquePause();
      playArmed = false;
      if (deck?.isPlaying?.()) deck.pause();
      if(!before.outcome&&dawnDue(opResult)){
        if(before.elapsedMs<opResult.nightMs)dawnCrossing=dawnNightKey();
        autoClose(opResult);
      }
      if(!before.outcome&&!transitionBusy)try{storeEnvelope();}catch(_){}
    }
  }

  // Native render cadence is capped at 50 ms by pvt_app. Advance our operations
  // against visible monotonic time in bounded 50 ms steps, without catching up
  // after a suspended tab or a long stall.
  function modeTick(now) {
    if (!route || !operations || !ledger || root.document.hidden || !mayOperate()) { modeLastAt = 0; return; }
    const current = Number.isFinite(now) ? now : performance.now();
    if (!modeLastAt) { modeLastAt = current; return; }
    const elapsedMs = clamp(current - modeLastAt, 0, 500);
    modeLastAt = current;
    let remaining = elapsedMs / 1000;
    let steps = 0;
    while (remaining > 0.0001 && steps++ < 10) {
      const step = Math.min(0.05, remaining);
      modeStep(step);
      remaining -= step;
    }
  }

  function clearTalkPath(row){
    const {x,y,z}=actor.state,dx=row.x-x,dz=row.z-z,dy=row.y-y;
    if(!Number.isFinite(dy)||Math.abs(dy)>1.4)return false;
    const steps=Math.ceil(Math.hypot(dx,dz)/.20);
    for(let i=1;i<steps;i++){
      const u=i/steps;
      if(scene.collides(x+u*dx,z+u*dz,.10,y+u*dy+.08,1.1))return false;
    }
    return true;
  }
  function contextPoint(){
    if(!started||managing||!mayOperate()||!actor||operations?.snapshot().outcome||root.PVT_RAVE_FILM_LIVE?.active())return null;
    if(!localAccess()){
      const p=townAtlasOffset>=0?town?.talkTarget(actor.state,townRows):null;
      return p?{...p,speaker:p.id,id:'rave:town:'+p.id,town:true,height:1.65}:null;
    }
    if(!complete())return {id:'rave:map',label:'Montar a festa',planning:true};
    const station=nearestStation();
    if(station)return {...station,id:'rave:'+station.id};
    const person=route?.talkTarget?.(actor.state,clearTalkPath);
    if(person){
      const row=route.peopleProvider().find(p=>p.id===person.id);
      const speaker=layout?.build?root.PVT_RAVE_TOWN_ART?.guestId(person.order):null;
      return {id:'rave:npc:'+person.id,label:person.label,x:row?.x,z:row?.z,npc:true,speaker,zone:person.zone};
    }
    const map=localStage?.region.guide??root.PVT_RAVE_LITORAL?.guide;
    if(map&&Math.hypot(actor.state.x-map.x,actor.state.z-map.z)<=map.range)
      return {id:'rave:region',x:map.x,z:map.z,label:'Ver mapa da região',height:3.06};
    if(campNearby())
      {const a=nearTicket()?CAMP.access.till:{x:CAMP.centre,z:26.48};
      return {id:'rave:camping',x:a.x,z:a.z,label:'Gerenciar camping',height:nearTicket()?1.72:2.92};}
    return {id:'rave:map',label:'Planejar festa',planning:true};
  }
  // Mounted objects share the same poses/bounds as native drawing. Only the
  // read-only targeting index is cached; balances, buttons and saves are unchanged.
  const AIM=root.PVT_RAVE_AIM;
  let aimCache=null,firstLocal=null;
  const aimCircuits={grave:'Subgraves',tops:'Caixas de frente',monitor:'Retornos'};
  const aimGroupKey=p=>p.unit||p.id;
  const isFirstLocal=id=>!!id&&firstLocal===id&&root.document.body.dataset.perspective==='first';
  const aimStationNear=(id,unit=null)=>bosqueTab(id)?!!bosqueNear(id,AIM.SCALE):!!SITE.nearest(actor?.state,layout,id,AIM.SCALE,unit);
  function aimAxis(b){
    const [x,z,w,d,h]=b;
    return AIM.axis(x,scene.floor(x,z),z,w,h,d);
  }
  function legacyAimBoxes(p){
    const {id,x,z}=p,s=layout.site,box=(x,z,w,d,h)=>[x,z,w,d,h];
    if(id==='bar'){
      const q=SITE.barPoint(s,s.offset.bar.x-48.86,1.99);
      return [box(q.x,q.z,5.64,3.66,2.77)];
    }
    if(id==='generator'){
      const a=s.offset.generator;return [box(a.x-70.1,a.z-4.7,2.6,1.68,2.09),
        box(a.x-71.93,a.z-5.02,.83,2.68,1.45),box(a.x-68.39,a.z-5.24,.67,1.17,1.9)];
    }
    if(id==='gate')return [box(-64.52,15.37,1.66,2.18,2.48)];
    if(id==='wc')return Array.from({length:Math.max(1,serviceTiers().wc)},(_,i)=>box(s.wc.x,s.wc.z+i*s.wc.gap,s.wc.w,s.wc.d,s.wc.h));
    if(id==='food'||id==='depot'){const q=s[id];return q?[box(q.x,q.z,q.w,q.d,q.h)]:[];}
    if(id==='office'||id==='circus'){
      const q=id==='office'?s.cabin:s.circus;
      return q?[id==='office'?box(q.x,q.z-.72,4.78,2.81,2.65):box(q.x,q.z-.26,3.9,2.44,2.05)]:[];
    }
    if(id==='stage')return WORK.layout(run.rig,layout.lot).blocks;
    if(id==='bosque')return BOSQUE.blocks;
    return [];
  }
  const nearTicket=(first=false)=>Math.hypot(actor.state.x-CAMP.access.till.x,actor.state.z-CAMP.access.till.z)<=2.1*(first?AIM.SCALE:1);
  const campNearby=(first=false)=>!!run.camping&&campsiteMap()&&installed('office')&&
    (nearTicket(first)||Math.hypot(actor.state.x-CAMP.centre,actor.state.z-26.48)<=2.25*(first?AIM.SCALE:1));
  let aimedTents=-1;
  function aimIndex(){
    const mapping=root.PVT_MAPPING,version=mapping?.version?.();
    // Occupied pitches can change without a construction or a new layout.
    const visible=CAMP.mask(layout);
    if(visible!==aimedTents){aimedTents=visible;aimCache=null;}
    if(aimCache?.layout===layout&&aimCache.model===catalogModel&&aimCache.version===version)return aimCache;
    const rows=[],barriers=[],owners=new Map(),grouped=new Map();
    const groveBlocks=new Set(layout.site.items?.find(a=>a.id==='bosque')?.blocks||BOSQUE.blocks);
    for(const p of layout.site.stations){
      if(p.id==='bosque'&&bosqueKit().bought||!installed(aimGroupKey(p)))continue;
      const owner=aimGroupKey(p),item=layout.site.items?.find(a=>a.id===owner);
      let boxes=item?.blocks||legacyAimBoxes(p);
      if(p.id==='gate')boxes=boxes.slice(0,1);
      if(p.id==='generator')boxes=boxes.slice(0,3);
      if(p.id==='stage')boxes=item?.blocks?.slice(0,Math.max(1,(item.blocks.length-(layout.tent?0:4))))||boxes;
      if(p.id==='wc')boxes=boxes.slice(0,serviceTiers(owner).wc>=2?2:1);
      const screen=p.id==='office'&&root.PVT_RAVE_FILM_FPV?.aimDesk(layout.site.cabin,scene.floor);
      const volumes=screen?[screen]:boxes.map(aimAxis).filter(Boolean);
      if(!volumes.length)continue;
      for(const b of boxes)owners.set(b,owner);
      rows.push({kind:'station',key:'station:'+owner,owner,station:p.id,id:'rave:'+p.id,
        label:p.id==='stage'?'Palco':SERVICES.group(p.id)?SERVICES.unitLabel(owner):p.label,range:screen?3.65:undefined,anchor:AIM.unite(volumes),volumes});
    }
    if(bosqueKit().bought&&run.bosque){
      const frame=layout.site.frames?.bosque,transformed=(x,z)=>frame?frame.at(x,z):{x,z};
      const sample=(x,z,w,h,d,y)=>{
        const p=transformed(x,z),{x:ax,z:az}=p;
        return AIM.oriented({x:ax,y:scene.floor(ax,az)+y,z:az,heading:frame?.yaw||0,scale:1},
          [[-w/2,0,-d/2],[w/2,h,d/2]],root.PVT_TRANSFORM);
      };
      for(const [parts,key,label] of [[BOSQUE.aimParts.stage,'bosque','Palco do Bosque'],[BOSQUE.aimParts.generator,BOSQUE.gridStation,'Gerador Secundário']]){
        const volumes=parts.map(a=>sample(...a)).filter(Boolean);
        if(!volumes.length)continue;
        const station={kind:'station',key:'station:'+key,owner:key,station:key,id:'rave:'+key,
          label,anchor:AIM.unite(volumes),volumes};
        rows.push(station);for(const volume of volumes)barriers.push({owner:key,volume});
      }
    }
    if(layout.site.camping&&run.camping&&campsiteMap()&&installed('office')){
      const x=CAMP.centre,z=26.48,y=scene.floor(x,z);
      const sign=AIM.axis(x,y+2.15,z,3.78,.52,.19),posts=CAMP.poles.slice(0,2);
      for(const pole of posts)owners.set(pole,'camping');
      rows.push({kind:'station',key:'station:camping',owner:'camping',station:'camping',id:'rave:camping',
        label:'Gerenciar camping',anchor:sign.center,volumes:[sign,...posts.map(aimAxis)]});
      barriers.push({owner:'camping',volume:sign});
      const booth=CAMP.access.booth;owners.set(booth,'camping');
      const volume=aimAxis(booth),a=CAMP.access.till;
      rows.push({kind:'station',key:'station:camping-ticket',owner:'camping',station:'camping',id:'rave:camping',
        label:'Gerenciar camping',anchor:[a.x,scene.floor(a.x,a.z)+1.30,a.z],volumes:[volume]});
    }
    for(const m of layout.site.items||[])if(BUILD.table[m.id]?.decor){
      const volumes=m.blocks.map(aimAxis).filter(Boolean);
      if(volumes.length)rows.push({kind:'decor',key:'decor:'+m.id,owner:m.id,
        label:BUILD.table[m.id].label,volumes,anchor:AIM.unite(volumes),info:true});
    }
    for(const b of layout.blocks||[]){
      if(groveBlocks.has(b))continue;
      const volume=aimAxis(b);if(volume)barriers.push({owner:b.owner||owners.get(b),volume});
    }
    // Used for inspection only. Physical transform comes from the rendered row,
    // never from the two-dimensional strip or the nearest workshop slot.
    const installedItems=new Map(catalogModel.own.map(u=>[u.id,u]));
    const mapped=new Map((mapping?.list?.()||[]).filter(o=>!o.hidden&&o.customName?.startsWith(CAT.marker))
      .map(o=>[o.customName.slice(CAT.marker.length),o]));
    for(const m of layout.mounts){
      const u=installedItems.get(m.id),physical=mapped.get(m.id);
      if(!u||!(u.watts>0)||!physical)continue;
      const shape=spec()?.get(physical.key),volume=AIM.oriented(physical,physical.bounds||shape?.bounds,root.PVT_TRANSFORM);
      if(!volume)continue;
      const group=CAT.rootOf(m.bay),slot=CAT.bv.get(m.bay);
      const entry={kind:'speaker',key:'speaker:'+u.id,physical:physical.id,unit:u.id,slot,sku:u.sku,watts:u.watts,
        circuit:u.circuit,label:shape?.name||m.name||u.sku,anchor:volume.center,volumes:[volume]};
      if(!grouped.has(group))grouped.set(group,[]);
      grouped.get(group).push(entry);rows.push(entry);barriers.push({physical:physical.id,volume});
    }
    for(const [key,members] of grouped){
      const bay=CAT.bv.get(key),side=bay?.k<0?'esquerda':'direita';
      const label=members.length>1?'Torre '+side:bay?.name||'Conjunto PA';
      const tower={kind:'tower',key:'tower:'+key,bay:key,label,members,anchor:AIM.unite(members.flatMap(m=>m.volumes))};
      for(const m of members)m.tower=tower;
    }
    const bq=bosqueKit();
    if(bq.bought&&run.bosque){
      const physical=new Map((mapping?.list?.()||[]).filter(p=>!p.hidden&&p.stage===BOSQUE.id).map(p=>[p.customName,p]));
      for(const side of ['e','d']){
        const members=[];
        for(const u of bq.rows.filter(r=>r.side===side)){
          const item=physical.get(BOSQUE.mark(u)),shape=spec()?.get(u.key);
          if(!item||!shape?.bounds)continue;
          const volume=AIM.oriented(item,shape.bounds,root.PVT_TRANSFORM);
          if(!volume)continue;
          const entry={kind:'speaker',grove:true,owner:null,key:'bosque-speaker:'+u.id,physical:item.id,unit:u.id,slot:BOSQUE.slotMap.get(u.slot),
            circuit:u.circuit,label:shape.name,watts:u.watts,on:u.energized,anchor:volume.center,volumes:[volume]};
          members.push(entry);rows.push(entry);barriers.push({physical:item.id,volume});
        }
        if(!members.length)continue;
        const tower={kind:'tower',grove:true,key:'bosque-torre:'+side,bay:side+'0',
          label:'Bosque · Torre '+BOSQUE.sideLabel[side].toLowerCase(),members,anchor:AIM.unite(members.flatMap(m=>m.volumes))};
        for(const m of members)m.tower=tower;
      }
    }
    const guide=localStage?.region.guide??root.PVT_RAVE_LITORAL?.guide;
    if(guide){
      // Main coast uses an angled regional board. Anchor the hit to the printed face,
      // not an axis-aligned volume facing away from the gate queue. Other worlds unchanged.
      const gy=scene.floor(guide.x,guide.z);
      const a=Number.isFinite(guide.angle)&&Number.isFinite(guide.w)?(()=>{
        const c=Math.cos(guide.angle),s=Math.sin(guide.angle),w=guide.w+.18,h=guide.w*.625+.18;
        const xf={point:(_,v)=>[guide.x+c*v[0]+s*v[2],gy+v[1],guide.z-s*v[0]+c*v[2]],
          local:(_,v)=>[c*(v[0]-guide.x)-s*(v[2]-guide.z),v[1]-gy,s*(v[0]-guide.x)+c*(v[2]-guide.z)]};
        return AIM.oriented({},[[-w/2,.679,-.09],[w/2,.679+h,.16]],xf);
      })():AIM.axis(guide.x,gy,guide.z,1.4,2.85,.75);
      if(a)rows.push({key:'guide',kind:'station',label:'Mapa da região',info:true,anchor:a.center,volumes:[a]});
    }
    return aimCache={layout,model:catalogModel,version,rows,barriers};
  }
  function aimCanUse(){
    return !!started&&!managing&&!appPaused&&!slotNavigation&&!closingPage&&!venueInstallBusy&&
      !root.document.hidden&&!root.document.querySelector('.rave-story-overlay')&&
      !root.PVT_RAVE_SESSION?.frozen?.()&&!root.PVT_RAVE_FILM_LIVE?.active?.()&&mayOperate();
  }
  function aimPerson(ctx,row){
    const h=Number.isFinite(row?.height)?row.height:1.72,y=Number.isFinite(row.y)?row.y:scene.floor(row.x,row.z);
    const v=AIM.axis(row.x,y,row.z,.54,h,.43);
    return v&&{key:ctx.id,kind:'person',label:ctx.town?ctx.name:ctx.label,ctx,anchor:[row.x,y+h*.77,row.z],volumes:[v]};
  }
  function aimPeople(r){
    const candidates=[],add=(ctx,row)=>{const item=aimPerson(ctx,row);if(item&&AIM.meet(r,item.volumes[0])!==null)candidates.push(item);};
    if(!localAccess()){
      if(townAtlasOffset>=0)for(const row of townRows){
        if(Math.abs(row.x-r.origin[0])>AIM.MAX+.5||Math.abs(row.z-r.origin[2])>AIM.MAX+.5)continue;
        const p=town?.talkTarget(actor.state,[row]);if(p)add({...p,speaker:p.id,id:'rave:town:'+p.id,town:true},row);
      }
    }else if(complete()){
      const p=route?.talkTarget?.(actor.state,row=>{const item=aimPerson({id:row.id},row);
        return !!item&&AIM.meet(r,item.volumes[0])!==null&&clearTalkPath(row);},AIM.SCALE);
      const row=p&&route.peopleProvider().find(row=>row.id===p.id);
      if(row)add({id:'rave:npc:'+p.id,label:p.label,npc:true,zone:p.zone,
        speaker:layout?.build?root.PVT_RAVE_TOWN_ART?.guestId(p.order):null},row);
    }
    return candidates;
  }
  function aimObstructed(index,props,r,d,target){
    const end=d-.027;
    if(end<=.045)return false;
    for(const b of index.barriers){
      if(b.owner&&b.owner===target.owner||b.physical&&b.physical===target.physical)continue;
      if(AIM.meet(r,b.volume,end,.043)!==null)return true;
    }
    const horizon=AIM.at(r,end),walk=root.PVT_WALKABLE;
    if(walk?.cameraSurface){
      for(const p of props||[]){
        if(p.id===target.physical||p.cameraCentered||p.hidden||p.motion||/^pvt_world_/.test(p.key))continue;
        // Native pieces with mesh collision (including stage pieces and
        // canopies) use exactly the camera's triangle test.
        if(walk.cameraSurface(p,horizon,r.origin))return true;
      }
    }
    // The placement AABB excludes furniture and rooms conservatively; it is
    // not a solid first-person wall. Use the booth's physical shapes instead.
    const cabin=target.owner==='office'&&layout.site.cabin;
    for(let t=.045;t<end;t+=.075){
      const [x,y,z]=AIM.at(r,t);
      if(y<=scene.floor(x,z)+.016)return true;
      if(cabin){
        if(SITE.officeVolume(cabin,x,z,.026,y-.018,.037,scene.floor)||
          root.PVT_RAVE_FILM_FPV?.furnishing(layout.site,scene.floor,x,z,.026,y-.018,y+.019,target.station==='office'))return true;
        const p=cabin.frame?.local(x,z);
        const u=p?p.x+76.6:x-cabin.x,v=p?p.z+18.5:z-cabin.z;
        if(Math.abs(u)<2.76&&Math.abs(v)<2.53)continue;
      }
      if(!localStage&&root.PVT_RAVE_PAISAGEM?.collides(x,z,.024,y-.018,.037,true))return true;
      if(localStage&&scene.collides(x,z,.024,y-.018,.037))return true;
    }
    return false;
  }
  function aimPick(view,props,op){
    if(!view||!aimCanUse()||uiFocus||!actor||!layout||op.outcome)return null;
    const r=AIM.ray(view.eye,view.look);
    if(!r)return null;
    const index=aimIndex(),local=localAccess();
    const rows=index.rows.filter(a=>{
      if(!local&&!(a.info&&!a.owner))return false;
      const screen=a.station==='office'&&a.volumes[0];
      return !screen?.local||screen.local(r.origin)[2]>=screen.bounds[1][2];
    });
    const drone=local&&root.PVT_RAVE_FILM_LIVE?.aim?.();
    if(drone)rows.push(drone);
    const picked=AIM.pick(r,rows.concat(aimPeople(r)),(ray,d,object)=>aimObstructed(index,props,ray,d,object));
    if(!picked)return null;
    const t=picked.target,live=op.started&&!op.tripped&&!op.outcome&&op.fuelMl>0;
    const state=catalogModel.state;
    const powers=u=>u.grove?!!(u.on&&run.bosque?.units>0&&!run.bosque.breaker):live&&state.placed[u.unit]?.on&&!state.off[u.circuit];
    let detail='',lines=[],inspect=!!t.info,activeWatts,nominalWatts;
    // Same electrical supply criterion as energyView; not music volume or voltage.
    if(t.kind==='speaker'){
      activeWatts=powers(t)?t.watts:0;nominalWatts=t.watts;
      detail=(t.grove?'Bosque · '+BOSQUE.circuits[t.circuit]:aimCircuits[t.circuit])||'Circuito PA';
      lines=[t.slot?.name,t.tower.members.length>1?'Nível '+(t.slot?.level||1):null].filter(Boolean);
      inspect=true;
    }else if(t.kind==='tower'){
      const powered=t.members.filter(powers);
      nominalWatts=t.members.reduce((sum,u)=>sum+u.watts,0);
      activeWatts=powered.reduce((sum,u)=>sum+u.watts,0);
      detail=t.members.length+(t.members.length===1?' caixa':' caixas');
      lines=[powered.length+' de '+t.members.length+' energizadas',
        'Dados por caixa: até '+AIM.BOX.toLocaleString('pt-BR')+' m.'];
      inspect=true;
    }else if(t.kind==='drone'){
      detail='Na Central';inspect=!t.pilot;
      if(inspect)lines=['Pilotagem indisponível agora.'];
    }else if(t.kind==='decor'){
      detail='Instalada no terreno';inspect=false;
    }else if(t.station==='camping'){
      inspect=!complete()||!campNearby(true);
      if(inspect)lines=['Aproxime-se da placa do camping.'];
    }else if(t.station&&(!complete()||t.station==='stage'||!aimStationNear(t.station,SERVICES.group(t.station)?t.owner:null))){
      inspect=true;
      if(t.station==='stage')lines=['Monte o palco e ajuste o PA pelo editor.'];
      else if(!complete())lines=['Conclua a montagem essencial para operar.'];
      else lines=['Vá pela área de atendimento para operar.'];
    }else if(t.key==='guide')lines=['M abre o mapa regional.'];
    return {...picked,...t,inspect,detail,lines,activeWatts,nominalWatts,ctx:t.ctx||(t.station?{id:t.id,unit:t.owner}:null)};
  }
  function aimClick(view,key,inspected){
    if(!aimCanUse()||!operations)return false;
    const op=operations.snapshot();
    if(criticalPhase(op))return false;
    // Resolve the visible ray again, using the current world, before opening an editor.
    const t=aimPick(view,scene.props(actor.state),op);
    if(t?.key!==key)return false;
    if(t.grove&&inspected===t.key&&(t.kind==='speaker'||t.kind==='tower'))
      return openMap(BOSQUE.paStation,t.kind==='speaker'?t.slot?.id:t.bay)===true?'edit':false;
    if(t.kind==='speaker'&&inspected===t.key){
      const bay=t.slot?.id;
      if(!bay||catalogModel.state.placed[t.unit]?.bay!==bay)return false;
      return openMap('audio',bay,t.unit)===true?'edit':false;
    }
    if(t.kind==='tower'&&inspected===t.key){
      // Select the rack by its base, not by whichever cabinet the ray touched.
      if(!WBN.mounted(catalogModel,t.bay))return false;
      return openMap('audio',t.bay,null,true)===true?'edit':false;
    }
    if(t.kind==='decor'){
      if(!run.build?.pads[t.owner]||!ui?.editDecor||openMap('overview')!==true)return false;
      return ui.editDecor(t.owner)?'edit':'release';
    }
    if(t.inspect)return 'inspect';
    if(t.kind==='drone')return root.PVT_RAVE_FILM_LIVE?.clickAim?.(t.key)?'pilot':false;
    if(t.station)firstLocal=t.station;
    const ok=t.ctx&&useContext(t.ctx);
    if(!ok&&t.station)firstLocal=null;
    return ok?t.station?'release':'talk':false;
  }
  function aimEdit(view=null,key=null){
    if(!aimCanUse()||!operations||criticalPhase(operations.snapshot())||uiFocus&&firstLocal!==uiFocus)return false;
    if(bosqueTab(uiFocus))return openMap(uiFocus)===true;
    const t=key&&view&&aimPick(view,scene.props(actor.state),operations.snapshot());
    if(t?.key===key){
      if(t.grove)return openMap(BOSQUE.paStation,t.kind==='speaker'?t.slot?.id:t.bay)===true;
      if(bosqueTab(t.station))return openMap(t.station)===true;
    }
    return openMap('overview')===true;
  }
  function useContext(ctx){
    const id=ctx.id;
    if(ctx.town){
      if(lastTownTalk?.id===id&&performance.now()-lastTownTalk.at<1300)return true;
      const p=townRows.find(row=>row.id===ctx.speaker);
      const line=p&&dialogue?.select(ctx.speaker,{hour:townHour,local:root.PVT_RAVE_DIALOGOS.vila(p.x,p.z),pose:p.pose},townTime);
      lastTownTalk={id,at:performance.now()};noticeSet(ctx.name+': '+(line?.texto??ctx.text));return true;
    }
    if(ctx.npc){
      const speech=route.speak(id.slice('rave:npc:'.length));
      if(speech?.text){
        const line=ctx.speaker&&dialogue?.select(ctx.speaker,{hour:townHour,local:ctx.zone,reason:speech.reason},townTime);
        dirty=true;saveTick();noticeSet('"'+(line?.texto??speech.text)+'"');
      }
      return true;
    }
    if(id==='rave:region')openMap('region');
    else if(id==='rave:camping'){
      if(!campNearby(firstLocal==='camping')||!localAccess())return false;
      if(firstLocal!=='camping')return openMap('camping')===true;
      uiServiceUnit=null;uiFocus='camping';updateUI();return uiFocus==='camping';
    }
    else if(id==='rave:'+BOSQUE.paStation)return openMap(BOSQUE.paStation,ctx.bay)===true;
    else if(id==='rave:map'||id==='rave:stage')openMap(ctx.bay?'audio':id==='rave:stage'?'stage':'overview',ctx.bay);
    else{
      const local=id.slice(5);
      if(bosqueTab(local)&&!bosqueNear(local,firstLocal===local?AIM.SCALE:1)&&
        !(local==='bosque'&&!run.build&&!bosqueKit().bought&&SITE.nearest(actor?.state,layout,'bosque')))return false;
      const unit=selectServiceUnit(local,ctx.unit||null);
      if(SERVICES.group(local)&&!unit)return false;
      if(uiFocus===local&&uiServiceUnit===unit){uiFocus=null;uiServiceUnit=null;}
      else{uiFocus=local;uiServiceUnit=unit;}
      updateUI();
    }
    return true;
  }

  function configureScene(value) {
    observerWorld=null;observerOwner=null;
    scene = value;
    traffic=root.PVT_RAVE_TRAFFIC?.create(localStage?.model??root.PVT_RAVE_LITORAL)||null;trafficRows=[];freightCache=null;
    town=localStage?null:root.PVT_RAVE_TOWN?.create(root.PVT_RAVE_LITORAL,scene.floor.bind(scene),(x,z,r,y,h)=>
       !!root.PVT_RAVE_PAISAGEM?.collides(x,z,r,y,h),MYTH?.beachAt)||null;
    townRows=[];townVisible=[];townBodies.clear();townTime=townStep=0;
    modeLastAt = performance.now();
    nativeSolid=scene.collides.bind(scene);
    // Local walkable production porch; do not modify the terrain or native stage meshes.
    const ground=scene.floor.bind(scene),support=scene.support?.bind(scene),ceiling=scene.ceiling?.bind(scene);
    if(support)scene.support=(x,z,max,r)=>SITE.officeSurface(layout?.site.cabin,x,z,max,support(x,z,max,r),ground,r);
    scene.ceiling=(x,z,lo,hi,r)=>SITE.officeHead(layout?.site.cabin,x,z,lo,ceiling?ceiling(x,z,lo,hi,r):hi,r,ground);
    // Relax crowd exclusion for the player only once the rendered lateral-access hull is registered.
    const sideDeckWalk=()=>root.PVT_WALKABLE?.hasRaveSideStairs?.(root.PVT_RAVE_WORKSHOP?.parts[run.rig?.stage]?.key)===true;
    scene.collides=function(x,z,r=.45,y,h){
      const physical=Number.isFinite(y)&&r>=.34;
      if(nativeSolid(x,z,r,y,h)||SITE.collides(x,z,r,layout,Number.isFinite(y)?y-ground(x,z):0,physical&&sideDeckWalk(),physical)||
        physical&&SITE.officeVolume(layout?.site.cabin,x,z,r,y,h||1.7,ground))return true;
      if(root.PVT_RAVE_GROVE?.collides(x,z,r,layout?.lot))return true;
      if(!localStage&&root.PVT_RAVE_PAISAGEM?.collides(x,z,r,y,h))return true;
      // Walking through guests does not bypass terrain, structures or world geometry.
      return false;
    };
    if(scene.cameraEye){
      const camera=scene.cameraEye.bind(scene);
      scene.cameraEye=(eye,look)=>{
        const target=TENT.eye(SITE.camera(camera(eye,look),look,scene.floor,layout,sideDeckWalk()),look);
        return localStage?target:root.PVT_RAVE_PAISAGEM?.camera(target,look)??target;
      };
    }
    if(scene.props){
      const props=scene.props.bind(scene);
      scene.props=(...args)=>{
        // A stock camera-centred sky is smaller than the regional camera orbit.
        // Scale only its render instance, never its mapping or the saved scene.
        const lift=ui?.surveyHeight?.()||0;
        let rows=props(...args).filter(o=>!localStage||o.id!=='world:terrain').map(o=>o.id==='world:sky'&&o.cameraCentered?{...o,scale:6}:
          o.id==='world:terrain'&&lift>0?{...o,tint:[1+lift,1+.94*lift,1+lift]}:o);
        const installedForOptics=rows;
        const stack=catalogPreview?previewStack(catalogPreview,workEnv()):null;
        if(stack||recipePreview||ghost){
          const skip=ghost?ghost.hidden:new Set(stack?stack.pieces.map(u=>u.id):recipePreview.parts.map(p=>p.ownedId));
          const hidden=new Set(root.PVT_MAPPING.list().filter(isCatalogProp).filter(o=>skip.has(o.customName.slice(CAT.marker.length))).map(o=>o.id));
          rows=rows.filter(o=>!hidden.has(o.id));
        }
        if(managing&&ui?.roofCut?.())rows=rows.filter(o=>!TENT.isAlias(o.key));
        const builtins=renderProps??=PLACE.props(kit.stage,run.rig,kit.screen,layout?.site.frames);
        const result=[...rows,...builtins];
        if(menuBackdrop)return menuBackdrop.props(result,ground);
        // Lasers use installed objects, never preview materials or roof cutaways.
        if(rows!==installedForOptics)result.raveOptical=[...installedForOptics,...builtins];
        if(ghost)result.push(...ghost.rows);else clipPreview(result,stack);return result;
      };
    }
    const originalEnter = scene.enter;
    if (typeof originalEnter !== 'function') throw Error('A entrada do mapa nativo não foi encontrada.');
    scene.enter = async function (...args) {
      const map = root.PVT_MAPPING;
      let rollback = null;
      try {
        if (!auditMode()) throw Error('Os módulos da Primeira Noite não inicializaram.');
        writer = localStage?progressHost.claim():await root.PVT_RAVE_CAMPAIGN_RUNTIME.acquire(MENU_ONLY?{storage:null,indexedDB:null}:undefined);
        if (!writer) throw Error('A campanha está aberta em outra janela. Use aquela janela ou feche-a antes de tentar de novo.');
        root.addEventListener('pagehide', closeProfile, { once: true });
        if(!MENU_ONLY){
          root.addEventListener('beforeunload',protectClose);
          root.navigation?.addEventListener?.('navigate',protectBrowserTraverse);
        }
        root.addEventListener('pageshow', e => { if (e.persisted && !writer?.owns()) root.location.reload(); });
        loadProfile();
        // This venue renders its own planted perimeter. Keep the imported PVT
        // vegetation data intact and switch off only the additional draw pass.
        root.PVT_VEGETATION?.setVisible?.(false);
        operations = restoredOperations();
        run.rig=WORK.read(run.rig,paid);
        const current=map.exportProfile();
        if(run.build){
          const ok=BUILD.restoreRoof(run.build,run.rig,WORK.plot(paid),scene.floor,run.flow?.people);
          if(ok.notice){
            run.build=ok.layout.build;run.canopyModel=run.build.pads.canopy?.model||'none';roofNotice=ok.notice;
          }
          if(!ok.ok)throw Error('Planta salva inválida. '+ok.error);
        }
        const {plan,physical,extras,tent:mountedTent,profile}=mappingPlan(current);
        rollback=current;
        map.importProfile(profile);
        validateExtras(map,extras);
        if(!WORK.matches(map,run.rig,physical.site.frames))throw Error('O palco salvo não corresponde ao mapa local. Seu progresso foi preservado.');
        updateLoad();
        if (run.preflightFuel) {
          // Catalog and scene load must be hydrated; verify the paid reserve on a copy only.
          const profile = currentEnvelope();
          CAMPAIGN.openingFuel(profile, campaignOptions(profile), 1);
        }
        if(menuBackdrop)try{if(await prepareNativePvt(menuBackdrop.keys)!==true)menuBackdrop=null;}catch(_){menuBackdrop=null;}
        if(await prepareNativePvt([...PLACE.builtins,...WORK.keys(run.rig),...extras.rows.map(o=>o.key),...(mountedTent?[mountedTent.key]:[])])!==true)throw Error('O catálogo do palco não pôde ser carregado.');
        // The official scene preflights the restored objects before any ready state.
        const entered = await originalEnter.apply(this, args);
        if (!entered?.ok) throw Error(entered?.reason || 'O carregador nativo não abriu a clareira.');
        if (plan.changed) try { map.save(); } catch (_) {}
        return entered;
      } catch (error) {
        if (rollback) try { map.importProfile(rollback); } catch (_) {}
        operations = null;
        writer?.close();
        initError = error.message || 'Falha ao restaurar a Primeira Noite.';
        showFailure(initError);
        return { ok: false, reason: initError };
      }
    };
    root.document.addEventListener('visibilitychange', () => {
      // A hidden browser is not a second simulation process: clear elapsed time and
      // require an explicit Play after returning, so nobody accrues hidden sales.
      modeLastAt = 0;
      if(typeof root.PVT_RAVE_DESKTOP?.finishExit==='function'){
        // Presentation sleeps in a minimized window; transport is user-owned.
        // No Play/Resume, no catch-up, and no controls held across visibility.
        if(root.document.hidden){root.PVT_RAVE_SESSION?.flushInput();FX?.walk?.(null,false);}
        return;
      }
      if (root.document.hidden) {
        if(started&&ui?.session){ui.session.background();return;}
        if(bosqueArmed||bosqueBusy){bosquePause();if(mayOperate()&&operations&&!cashFailure)saveTick();}
      if (playArmed || deck?.isPlaying?.() || audioBusy) {
          transportIntent++;
          playArmed = false;
          deck?.pause?.();
          if(mayOperate()&&operations&&!cashFailure)saveTick();
          pausedForVisibility = true;
          notice = 'Pista pausada ao ocultar a janela. Retome em Play ao voltar.';
        }
      } else {
        modeLastAt = performance.now();
        if (pausedForVisibility) { pausedForVisibility = false; notice = 'Você voltou à pista. Confira a faixa e toque em Play para retomar.'; }
      }
      updateUI();
    });
    const originalTick = scene.tick;
    if (typeof originalTick === 'function' && !scene.__pvtRaveTick) {
      scene.tick = function (dt, ...args) {
        if(appPaused||closingPage||slotNavigation){modeLastAt=0;return;}
        showCue?.sync();
        const result = originalTick.call(this, dt, ...args);
        modeTick(performance.now());
        showCue?.sync();
        return result;
      };
      scene.nearby=()=>contextPoint();
      scene.interact=function(id){
        const ctx=contextPoint();return !!ctx&&ctx.id===id&&useContext(ctx);
      };
      scene.firstClick=()=>ui?.firstClick?.();
      scene.firstEdit=()=>ui?.firstEdit?.();
      Object.defineProperty(scene, '__pvtRaveTick', { value: true });
    }
  }
  const baseScene = root.TAISKAR_PVT;
  if (baseScene?.create) {
    root.TAISKAR_PVT = Object.freeze(Object.assign({}, baseScene, {
      create(options) {
        if (activeMode && root.PVT_MAPS?.current?.()?.id === MAP_ID && typeof options?.preparePvt === 'function') {
          prepareNativePvt = options.preparePvt;
        }
        const result = baseScene.create(options);
        if(localStage){const m=root.PVT_MAPS.current();if(m.id!==MAP_ID||m.template!==localStage.entry.templateId)throw Error('Mapa carregado divergente.');localStage.mount(result);}
        if (activeMode && root.PVT_MAPS?.current?.()?.id === MAP_ID) configureScene(result);
        return result;
      }
    }));
  }
  const baseActor = root.PVT_ACTOR;
  if (baseActor?.create) {
    root.PVT_ACTOR = Object.freeze(Object.assign({}, baseActor, {
      create(...args) {
        const result = baseActor.create(...args);
        if (activeMode && root.PVT_MAPS?.current?.()?.id === MAP_ID) {
          actor = result;
          if (!updateSpawn(actor)) notice = initError;
          startRuntime(scene);
        }
        return result;
      }
    }));
  }
  const baseCrowd = root.PVT_CROWD;
  if (baseCrowd?.create) {
    root.PVT_CROWD = Object.freeze(Object.assign({}, baseCrowd, {
      effectLights(...args){
        const effects=baseCrowd.effectLights?.(...args)||[];
        const lamps=activeMode&&root.PVT_MAPS?.current?.()?.id===MAP_ID?root.PVT_RAVE_VIEW.accents():[];
        const flight=activeMode&&root.PVT_MAPS?.current?.()?.id===MAP_ID?root.PVT_RAVE_DEPOT_ART.sceneLights():[];
        const psy=activeMode&&root.PVT_MAPS?.current?.()?.id===MAP_ID?root.PVT_RAVE_PLACE.psyLights():[];
        return lamps.length||flight.length||psy.length?effects.concat(lamps,flight,psy):effects;
      },
      create(gl, override = null) {
        if (activeMode && root.PVT_MAPS?.current?.()?.id === MAP_ID) {
          // Renderer can be created during scene bootstrap, before the operations clock.
          // The provider resolves the route lazily after startRuntime initializes the clock.
          const config=actualCrowdConfig();
          const reactions=root.PVT_RAVE_REACTIONS?.create(gl);
          let drawnRows;
          const renderer=baseCrowd.create(gl,{...config,
            peopleProvider:()=>drawnRows=config.peopleProvider()
          });
          const presentation={
            ...renderer,
            draw(opt){
              drawnRows=null;
              renderer.draw(opt);
              if(drawnRows&&reactions)reactions.draw(opt,drawnRows,route,
                started&&!venuePauseLocked&&!root.document.hidden&&!inDay());
            },
            dispose(){reactions?.dispose();renderer.dispose();}
          };
          crowdRenderer=PLACE.create(gl,presentation,scene,renderState,()=>route?.peopleProvider?.(),config.fullCatalog,townAtlasOffset);
          return crowdRenderer;
        }
        return baseCrowd.create(gl, override);
      }
    }));
  }
})(globalThis);

/* ASTRA_QA_FOG_MACHINE_game */
