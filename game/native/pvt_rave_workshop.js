/* The land deed, stage and scenery are permanent. There is only one speaker
 * inventory, in catalogo.js. Rebuild these rows from receipts on every load. */
(function(root,factory) {
  const api=factory(root.PVT_RAVE_NIGHTS||(typeof require==='function'?require('./pvt_rave_nights.js'):null));
  if(typeof module==='object'&&module.exports)module.exports=api;
  else {
    root.PVT_RAVE_WORKSHOP=api;
    // The mod gets a private mesh from the native library, as for canopies.
    // Shift whole connected pieces behind the DJ. No pivot, normals, indices,
    // outer bounds, console, stairs or reactive parts are altered.
    const lib=root.PVT_ASSET_LIBRARY;
    if(lib?.asset)root.PVT_ASSET_LIBRARY=Object.freeze({...lib,async asset(key){
      const model=await lib.asset(key);
      if(key!==api.parts.recife.key&&key!==api.parts.scar.key)return model;
      const p=model.primitives;
      // R30 primitive, first vertex, exclusive end, local setback, position checksum.
      // Cicatriz's lower arc and edging are separate islands in two materials.
      const fit=key===api.parts.recife.key?
        [[p.find(q=>q.pieceId==='carapaca_1'),0,2556,.94,962209087]]:
        [[p[4],24,1674,1.55,3906820273],[p[8],8022,8778,1.55,724787916]];
      for(const [part,,,,expected] of fit){
        if(typeof part?.p!=='string')return model;
        let hash=0;
        for(let j=0;j<part.p.length;j++)hash=(Math.imul(hash,31)+part.p.charCodeAt(j))>>>0;
        if(hash!==expected)return model;
      }
      // 12 bytes / vertex aligns with Base64 groups. Decode only these islands.
      for(const [part,start,end,offset] of fit){
        const l=start*16,r=end*16;
        const bytes=Uint8Array.from(atob(part.p.slice(l,r)),c=>c.charCodeAt(0));
        const xyz=new Float32Array(bytes.buffer);
        for(let j=2;j<xyz.length;j+=3)xyz[j]-=offset;
        part.p=part.p.slice(0,l)+btoa(String.fromCharCode(...bytes))+part.p.slice(r);
      }
      return model;
    }});
  }
})(globalThis,N=>{
  'use strict';
  const plots=[
    ['Clareira',-73,-45,-8,0,1,0,20],
    ['Pátio da mata',-76,-42,-14,440,1,38,44],
    ['Terraço',-84,-35,-23.5,3200,4,80,80],
    ['Bosque',-95,-27,-34.5,13400,10,170,114],
    ['Vale',-108,-18,-48.5,28400,19,300,132]
  ].map(([name,left,right,back,price,night,rep,limit],tier)=>Object.freeze({
    tier,name,left,right,back,front:15.5,price,night,rep,limit,kind:'land-'+tier,
    width:right-left,depth:15.5-back,area:Math.round((right-left)*(15.5-back))
  }));
  // Surveyed centres, footprint and first safe row in native metres.
  // The larger structures move north with their power runs, stands and crew.
  const stages=Object.freeze({
    deck:  {tier:0,width:3.02,z:-3.96,front:-1.07,back:-6.01,scale:1,height:4.13,booth:-4.56,deckY:.8,slots:16,main:4.24},
    stage: {tier:1,width:4.45,z:-5.75,front:-2.36,back:-8.7,scale:1,height:5.20,booth:-6.35,deckY:.8,slots:40,main:5.39},
    temple:{tier:2,width:5.45,z:-12.12,front:-8.23,back:-15.57,scale:1,height:6.88,booth:-12.72,deckY:.8,slots:76,main:5.46},
    scar:  {tier:3,width:7.59,z:-12.42,front:-6.91,back:-15.83,scale:.61,height:7.15,booth:-11.27,djX:-.56,deckY:.865,slots:110,main:5.59,authored:true},
    recife:{tier:4,width:9.36,z:-14.65,front:-7.66,back:-19.14,scale:.88,height:10.06,booth:-12.31,deckY:1.343,slots:132,main:5.67,authored:true}
  });
  // Physical slots belong to the stage, not the size of the empty lot.
  // IDs and receipt kinds are append-only; moving to a lower stage stores the fixtures.
  const laserPoints=Object.freeze([
    ['bridge','Travessa central',1,160,540,4,65,'#e3acce','O feixe central abre a frente da pista.'],
    ['wing-l','Pórtico esquerdo',2,200,690,8,112,'#79d9d5','Varredura lateral pelo pórtico da frente.'],
    ['wing-r','Pórtico direito',2,200,690,8,112,'#d59bdf','Varredura lateral pelo pórtico da frente.'],
    ['lip-l','Borda esquerda',3,240,960,14,222,'#8eb4fa','Feixe baixo na borda da estrutura.'],
    ['lip-r','Borda direita',3,240,960,14,222,'#e6a3cd','Feixe baixo na borda da estrutura.'],
    ['crown-l','Coroa esquerda',4,280,1390,23,340,'#a6dcaa','Varredura alta para o fundo do recinto.'],
    ['crown-r','Coroa direita',4,280,1390,23,340,'#e8bb8e','Varredura alta para o fundo do recinto.']
  ].map(([id,label,tier,watts,price,night,rep,color,detail],i)=>Object.freeze({
    id,kind:'stage-laser-'+id,rigId:'rig-'+(9110+i),label,tier,watts,price,night,rep,color,detail
  })));
  const laserPoint=id=>laserPoints.find(p=>p.id===id);
  // All hangs, cabinets and the video wall reference the real truss.
  function rigging(s){
    const z=s.front-(s.authored?1.68:.96),sill=s.booth+.52;
    const y=2.3+Math.min(s.height-.14,s.authored?5.31:7);
    const half=s.authored?s.width*.81:s.width-.16;
    // Fascia coordinates use the surveyed face of each existing DJ console, not the truss.
    const wall=s.tier===3?{x:-59-.537,y:3.315,z:s.z+2.58*s.scale+.115,w:1.83,h:.405}:
      s.tier===4?{x:-59,y:3.88,z:s.z+3.30*s.scale+.095,w:3.24,h:.71}:
      {x:-59,y:2.3+s.deckY+.226,z:sill+.122,w:2.176,h:.492};
    const wash=[],laser=[];
    for(const k of [-1,1]){
      for(const j of [-1,1]){
        const x=-59+k*half*.674+j*.261;
        wash.push({k,j,x,y:y-.377,z:z+.185});
      }
      laser.push({k,x:-59+k*half*.891,y:y-.126,z:z+.214});
    }
    return {z,sill,y,half,wall,wash,laser};
  }
  const list={
    deck:['stage','Tablado modular','pvt_spk_original_deck_1',0,1,0,0,'','Tablado de madeira com cabine e treliça.'],
    stage:['stage','Duplo Pórtico','pvt_spk_scar_layout_1',520,1,39,1200,'venue-stage','Duas treliças sobre a cabine.'],
    temple:['stage','Templo','pvt_spk_scar_layout_3',5600,5,100,1550,'stage-templo','Pórtico alto com mais espaço na frente.'],
    scar:['stage','Cicatriz','pvt_stage_scar_cicatriz',20500,11,200,1950,'stage-cicatriz','Palco SCAR. Mais procura durante o pico.'],
    recife:['stage','Recife Lúmen','pvt_stage_recife_lumen',46900,21,300,2350,'stage-recife','Atração de madrugada. Mais público até o amanhecer.'],
    silk:['art','Mandala de tecido',null,0,1,0,0,'','Estampa de fundo sem carga elétrica.'],
    aster:['art','Aster Hidrotermal','pvt_art_aster',3200,5,82,300,'art-aster','Aumenta as chegadas no aquecimento.'],
    vitral:['art','Vitral Solar','pvt_art_vitral',11900,12,155,500,'art-vitral','Atrai mais gente no pico.'],
    obsidian:['art','Obsidiana Sonar','pvt_art_obsidiana',25600,20,255,450,'art-obsidiana','Prolonga o movimento de madrugada.']
  };
  const parts=Object.freeze(Object.fromEntries(Object.entries(list).map(([id,[slot,name,key,price,night,rep,watts,kind,detail]])=>
    [id,Object.freeze({id,slot,name,key,price,night,rep,watts,kind,detail,station:'stage',tier:stages[id]?.tier||0})])));
  const all=Object.values(parts),base=Object.freeze({stage:'deck',art:'silk'});
  const owned=(item,paid)=>!item.price||paid(item.kind,item.price);
  const catalog=paid=>all.filter(p=>owned(p,paid)).map(p=>p.id);
  function plot(paid){
    let p=plots[0];
    for(const row of plots.slice(1))if(owned(row,paid)){
      if(row.tier!==p.tier+1)throw Error('Falta o registro do terreno anterior.');
      p=row;
    }
    return p;
  }
  // Finishes belong to their original purchase. Economic and crowd IDs stay unchanged.
  const finishes=Object.freeze({
    aster:Object.freeze({id:'trama',name:'Trama Cromática',key:'pvt_art_trama',radius:13.83,top:12.97}),
    vitral:Object.freeze({id:'diadema',name:'Diadema Biofluido',key:'pvt_art_diadema',radius:12.85,top:17.29})
  });
  const finish=rig=>rig.finish&&finishes[rig.art]?.id===rig.finish?finishes[rig.art]:parts[rig.art];
  const displays=Object.freeze(['Cabine','Cabine + esquerda','Cabine + direita','Cabine + duas laterais']);
  function walls(s,rig){
    const r=rigging(s),gap=s.tier===3?.035:s.tier===4?.067:.045;
    const out=[{...r.wall,gap}],mask=rig?.wings||0;
    for(const k of [-1,1])if(mask&(k<0?1:2)){
      const w=Math.min(1.62,r.half*.32);
      // Suspend in the gaps between the existing wash yokes and laser brackets.
      const offset=s.tier===0?.674:s.tier===1?.734:.75;
      const hang=w*[.065,.205,.245,.28,.35][s.tier];
      out.push({x:-59+k*r.half*offset,y:r.y-(s.tier?1.51:1.01),z:r.z+.38,w,h:w*.43,side:k,hang});
    }
    return out;
  }
  function read(source,paid){
    const r=source===undefined?{...base,version:2}:source;
    if(r?.version!==2||!['stage','art'].every(k=>parts[r[k]]?.slot===k&&owned(parts[r[k]],paid)))
      throw Error('Montagem sem registro de compra.');
    if(stages[r.stage].tier>plot(paid).tier)throw Error('O palco não cabe no terreno atual.');
    const out={version:2,stage:r.stage,art:r.art};
    if(r.finish!==undefined){
      if(!finishes[r.art]||r.finish!==finishes[r.art].id)throw Error('Acabamento incompatível com a arte.');
      out.finish=r.finish;
    }
    if(r.wings!==undefined){
      const screen=N?.investments?.screen;
      if(!Number.isInteger(r.wings)||r.wings<0||r.wings>3||!screen||!owned(screen,paid))throw Error('Confira a compra do painel de LED.');
      if(r.wings)out.wings=r.wings;
    }
    return out;
  }
  function swap(rig,id,paid){
    const p=parts[id];
    if(!p)throw Error('Modelo indisponível.');
    const out={...rig,[p.slot]:id};
    if(p.slot==='art'&&rig.art!==id)delete out.finish;
    return read(out,paid);
  }
  const capacity=(rig,lot)=>Math.min(lot.limit,stages[rig.stage].slots+(lot.tier>stages[rig.stage].tier?4:0));
  // Ground-to-deck access in the stage's local frame. Never rewrite an atlas, audio,
  // receipt or saved pose. Only full connected islands move; normals rotate with them.
  const modular=(half,face,first)=>({half,mid:half===5?.70:-1.05,rail:first+408,railZ:face-.2,flights:[[1,0,face+.12,.80,[[0,first,first+288]]]]});
  const accesses={deck:modular(3,2,2688),stage:modular(4,2.5,3264),temple:modular(5,3,4032),
    scar:{half:12.4,mid:2.5,flights:[[1,9.97,5.10,3.75,[[1,74,242],[8,0,350]]],[-1,-9.99,4.94,4.15,[[1,58,74],[6,400,1000]]]]},
    recife:{half:10.6,mid:.75,flights:[[1,7.55,5.02,2.98,[[0,226,394],[1,768,1296],[3,350,500],[4,400,600]]],[-1,-7.55,5.02,2.98,[[0,58,226],[1,240,768],[3,200,350],[4,200,400]]]]}};
  const accessIds=new Map(Object.keys(accesses).map(id=>[parts[id].key,id]));
  const sideAccess={
    fit(key,m){
      const a=accesses[accessIds.get(key)];if(!a||m.raveSideStairs)return m;
      const bounds=m.bounds.map(row=>Array.from(row)),primitives=m.primitives.slice(),edited=new Set();
      for(const [side,center,join,,islands] of a.flights)for(const [pi,start,end] of islands){
        if(!edited.has(pi)){primitives[pi]={...primitives[pi]};edited.add(pi);}
        const p=primitives[pi],l=16*start,r=16*end;
        for(const attr of ['p','n']){
          const encoded=p[attr],bytes=Uint8Array.from(atob(encoded.slice(l,r)),ch=>ch.charCodeAt(0)),v=new Float32Array(bytes.buffer);
          for(let i=0;i<v.length;i+=3){const x=v[i],z=v[i+2]-(attr==='p'&&a===accesses.recife&&(pi===3||pi===4)?.075:0);
            v[i]=side*(attr==='p'?a.half+z-join:z);v[i+2]=attr==='p'?a.mid-side*(x-center):-side*x;
            if(attr==='p')for(let k=0;k<3;k++){bounds[0][k]=Math.min(bounds[0][k],v[i+k]);bounds[1][k]=Math.max(bounds[1][k],v[i+k]);}
          }
          p[attr]=encoded.slice(0,l)+btoa(String.fromCharCode(...bytes))+encoded.slice(r);
        }
      }
      if(a.rail){ // Shorten the right rail and shift its terminal post to the new side opening.
        const p=primitives[0],rear=a.mid<0,l=(a.rail-(rear?48:24))*16,r=(a.rail+24)*16,bytes=Uint8Array.from(atob(p.p.slice(l,r)),c=>c.charCodeAt(0)),v=new Float32Array(bytes.buffer);
        for(let n=0;n<v.length/3;n++){let j=n*3+2;
          if(rear?(n<24||n>=48&&v[j]<0):(n<24||v[j]>0))v[j]+=rear?(a.mid+.86)+(a.railZ+.2):(a.mid-.86)-a.railZ;}
        p.p=p.p.slice(0,l)+btoa(String.fromCharCode(...bytes))+p.p.slice(r);
      }
      return {...m,primitives,bounds,raveSideStairs:true};
    },
    blocks(id){const a=accesses[id],s=stages[id];return a.flights.map(([side,,,run])=>[-59+side*(a.half+run*.5)*s.scale,s.z+a.mid*s.scale,run*s.scale+.04,(s.authored?2.24:1.60)*s.scale+.10,s.deckY+.45]);}
  };
  function layout(rig,lot=plots[stages[rig.stage].tier]){
    const s=stages[rig.stage],large=rig.stage!=='deck';
    const blocks=[[-59,(s.back+s.front-.63)*.5,2*s.width,s.front-.63-s.back,s.height],
      ...sideAccess.blocks(rig.stage)];
    return {space:s,stage:large,blocks,lot,capacity:capacity(rig,lot),deck:blocks.slice()};
  }
  function label(p,rig){
    return p.id==='silk'&&stages[rig.stage].authored?
      {...p,name:'Arte original do palco',detail:'Mostra a estrutura de '+parts[rig.stage].name+' sem arte adicional.'}:p;
  }
  // Measured in the unrotated stage frame, inside the actual deck lip.
  // space.front includes the former stair projection and is not the deck edge.
  const proscenium=Object.freeze({deck:-2.31,stage:-3.80,temple:-9.78,scar:-9.49,recife:-10.78});
  function scenery(rig,backdrop=false){
    const s=stages[rig.stage],a=finish(rig),ceiling=a.top||(rig.art==='aster'?14.47:rig.art==='vitral'?16.97:19.03);
    const lift=s.authored?2.18:s.tier?.18:0,roof=s.height-(s.authored?.12:.55);
    const span=s.authored?rigging(s).half*.75-.98:s.width-.90;
    const scale=Math.min(span/(a.radius||13.35),(s.height+.58)/16,(roof-s.deckY-lift)/ceiling);
    const z=backdrop?(s.tier===3?s.z+3.31*s.scale:s.tier===4?s.z+4.22*s.scale:s.back+(s.tier?.73:.08)):rig.stage==='recife'&&a.id==='vitral'?-10.60:proscenium[rig.stage];
    if(backdrop)return {a,scale,z,lift}; // Original foyer composition, not a playable deck.
    // Ground the actual painted foot, not the imported origin. The old backdrop
    // lift left the new front artwork perched on 2.18 m posts on authored stages.
    const foot=Math.min(...feet[a.id].map(p=>p[1]));
    const clip=rigging(s).y-2.3-s.deckY-.58;
    // Cicatriz has two inward-facing front decor slots: preserve their full yaw envelope.
    const wings=rig.stage==='scar'?3.12/(a.radius||13.35):scale;
    const faceScale=Math.min(scale,wings,(clip-.045)/(ceiling-foot));
    return {a,scale:faceScale,z,lift:.045-foot*faceScale};
  }
  // Native contact points for the feet on the proscenium.
  // Standing pieces use the lowest foot on each side in the original art's own frame.
  const feet={
    aster:[[-12.362,.100,.56],[9.633,.182,.51]],
    vitral:[[-11.837,.682,.045],[6.201,.684,.045]],
    obsidian:[[-8.981,.256,.045],[5.328,.279,.045]],
    trama:[[-10.553,1.193,.045],[10.518,1.220,.045]],
    diadema:[[-7.685,.783,.045],[6.861,.855,.045]]
  };
  function brackets(rig){
    if(rig.art==='silk')return [];
    const {a,scale,z,lift}=scenery(rig),s=stages[rig.stage];
    // The old shell ties would now cross the console and the PA. Seat both uprights on the deck.
    const pins=rig.stage==='scar'&&a.id==='aster'?[[-11.4,2.3984,.735],feet.aster[1]]:feet[a.id];
    return pins.map(([u,v,w])=>{
      const x=-59+u*scale,y=2.3+s.deckY,d=z+w*scale;
      return [[x,y,d],[x,y+lift+v*scale,d]];
    });
  }
  function plan(profile,rig,frames,backdrop=false){
    if(profile?.format!=='PVT_MAPPING/1'||!Array.isArray(profile.added)||!profile.patches)
      throw Error('O mapa da rave não está disponível.');
    const out=JSON.parse(JSON.stringify(profile)),s=stages[rig.stage],stage=parts[rig.stage];
    const ids=new Set(['mapping:1','mapping:2','mapping:3','mapping:4','mapping:5']);
    // Mapping is a derived cache. Discard the original demo pair, hidden bar
    // proxy and previous scenery before generating physical rows for this night.
    out.added=out.added.filter(row=>{
      if(!ids.has(row.id)&&out.patches[row.id]?.customName!=='Cenografia da rave')return true;
      delete out.patches[row.id];return false;
    });
    if(frames&&!frames.stage)return {changed:true,stageId:null,profile:out};
    function add(id,key,y,z,scale,customName){
      const row={id,key,x:-59,y,z},at=frames?.stage;
      out.added.push(at?{...row,...at.at(-59,z),y:y+at.lift}:row);
      out.patches[id]={heading:at?.yaw||0,stage:'stage1',scale,customName};
    }
    add('mapping:3',stage.key,2.3,s.z,s.scale,stage.name);
    if(!s.authored)add('mapping:4','pvt_spk_original_booth_0',2.3+s.deckY,s.booth,1,'Cabine');
    out.serial=Math.max(5,...out.added.map(o=>Number(o.id.slice(8))||0));
    if(rig.art!=='silk'){
      const {a,scale,z,lift}=scenery(rig,backdrop);
      add('mapping:'+(++out.serial),a.key,2.3+s.deckY+lift,z,scale,'Cenografia da rave');
    }
    return {changed:true,stageId:'mapping:3',profile:out};
  }
  const keys=rig=>[parts[rig.stage].key,finish(rig).key,!stages[rig.stage].authored&&'pvt_spk_original_booth_0'].filter(Boolean);
  function matches(map,rig,frames){
    const stage=map.get('mapping:3'),at=frames?.stage;
    if(frames&&!at)return !stage;
    const z=stages[rig.stage].z,p=at?at.at(-59,z):{x:-59,z};
    return stage?.key===parts[rig.stage].key&&!stage.hidden&&Math.hypot(stage.x-p.x,stage.z-p.z)<.01&&
      (!at||Math.cos(stage.heading-at.yaw)>.9999)&&
      keys(rig).every(key=>map.list().filter(o=>o.key===key&&!o.hidden&&o.stage==='stage1').length===1);
  }
  return Object.freeze({plots,parts,all,base,stages,owned,catalog,plot,read,swap,capacity,layout,sideAccess,plan,rigging,laserPoints,laserPoint,keys,matches,finishes,finish,displays,walls,brackets,label});
});
