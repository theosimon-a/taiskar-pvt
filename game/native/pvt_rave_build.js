/* A deed owns the land. Receipts own the kits. Only pads put them in the world.
 * The same plan feeds picking, mesh batches, collision, Mapping and pedestrian routes.
 * Local X/Z are the art's surveyed coordinates, not saved absolute waypoints. */
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(...['site','workshop','tendas','bosque','paths','decor_art'].map(k=>
    node?require('./pvt_rave_'+k+'.js'):root['PVT_RAVE_'+k.toUpperCase()]));
  if(node)module.exports=api;else root.PVT_RAVE_BUILD=api;
})(globalThis,(S,W,T,B,Paths,Art)=>{
  'use strict';
  const STEP=.5, fare=25, cash=42*fare, core=['stage','generator','gate'];
  // Opening prices in full-price admissions. The first 24 are protected.
  const rows=[
    ['stage','Palco + pista','stage',12,0,1,0,-59,2,'Tablado com cabine, duas caixas e 16 lugares na pista.'],
    ['generator','Gerador','energy',8,0,1,0,-70.1,-3.22,'Portátil de 4,2 kW com 23 L de diesel.'],
    ['gate','Portaria','gate',4,0,1,0,-62,15.5,'Bilheteria, fila e saída na frente do terreno.'],
    ['bar','Bar','bar',6,0,1,0,-48.86,1.99,'Água, drinks e isotônicos. Inclui o estoque inicial.'],
    ['wc','Banheiros','wc',4,0,1,0,-71.8,7.79,'Uma cabine em uso e espaço para a segunda cabine.'],
    ['depot','Depósito','depot',5,0,1,0,-74.6,27.8,'Receba as entregas e abasteça os balcões. Fica fora da cerca.'],
    ['food','Food Truck','food',10,0,1,0,-46.25,11.65,'Sanduíche e wrap. A fila fica do lado da janela.'],
    ['office','Central de comando','office',34,2,4,80,-76.6,-18.5,'Compre o Alvará de Festival e gerencie as equipes e o crédito.'],
    ['circus','Circo','circus',46,2,5,100,-43.3,-7.85,'Contrate artistas e monte a programação junto à pista.'],
    ['bosque','Palco do Bosque','stage',B.unlock.price/fare,3,10,170,-33.5,-21,'Segundo palco com pista, PA e gerador independentes.'],
    ['canopy','Tenda','canopy',0,0,4,45,0,0,'Cobertura sobre a pista. Os mastros também precisam de espaço.']
  ];
  const group=id=>id.replace(/[23]$/,'');
  const table=Object.create(null);
  for(const [id,label,icon,tickets,tier,night,rep,ox,oz,detail] of rows){
    table[id]=Object.freeze({id,label,icon,price:tickets*fare,tier,night,rep,ox,oz,detail,
      rotate:!['gate','depot'].includes(id),kind:id==='bosque'?B.unlock.kind:'build-'+id});
  }
  // Additional counters have independent FIFOs and share the venue menu, depot and training.
  for(const [id,tickets,tier,night,rep] of [['bar2',22,1,2,48],['wc2',12,1,2,45],
    ['food2',34,2,5,86],['bar3',60,3,10,170],['wc3',28,3,10,170],['food3',68,3,12,200]]){
    const src=table[group(id)];
    table[id]=Object.freeze({...src,id,price:tickets*fare,kind:'build-'+id,tier,night,rep,
      label:src.label+' '+id.at(-1),detail:src.id==='wc'?'Novo bloco com fila, capacidade e limpeza próprias.':
      'Mais um balcão com fila própria. Mesmos preços e estoque.'});
  }
  // Loose furnishings have their own paid inventory, not a stage bay or a service.
  const decorIds=[],decorKinds=['banco','lixeira'];
  for(const type of decorKinds){
    const bench=type==='banco',price=bench?25:15;
    for(let n=0;n<16;n++){
      const id='decor-'+type+'-'+String.fromCharCode(97+n);
      decorIds.push(id);
      table[id]=Object.freeze({id,label:(bench?'Banco da praça':'Lixeira de pista')+(n?' · '+(n+1):''),
        icon:bench?'land':'box',price,tier:0,night:1,rep:0,ox:0,oz:0,rotate:true,kind:id,decor:type,
        detail:bench?'Banco de madeira e aço para compor a área externa. Só decoração.':
          'Lixeira de aço para marcar os cantos da festa. Só decoração.'});
    }
  }
  for(const entry of Art.entries){
    for(let n=0;n<16;n++){
      const id='decor-'+entry.slug+'-'+String.fromCharCode(97+n);
      decorIds.push(id);
      table[id]=Object.freeze({id,label:entry.label+(n?' · '+(n+1):''),icon:entry.icon,price:entry.price,
        tier:0,night:1,rep:0,ox:0,oz:0,rotate:true,kind:id,decor:entry.slug,art:true,detail:entry.detail,dimensions:entry.dimensions});
    }
  }
  Object.freeze(table);
  const catalog=Object.freeze(Object.values(table));
  const ids=Object.freeze(Object.keys(table));
  const initial=()=>({v:1,pads:{}});
  const snap=x=>Math.round(x/STEP)*STEP;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const norm=r=>((r%4)+4)%4;
  const fmt=n=>'R$ '+n.toLocaleString('pt-BR');
  const same=(a,b)=>a===b||!!a&&!!b&&a.x===b.x&&a.z===b.z&&a.r===b.r&&a.model===b.model;
  const ready=b=>!b||core.every(k=>b.pads[k]);
  const missing=b=>b?core.filter(k=>!b.pads[k]):[];
  const reserve=(paid,except)=>core.reduce((n,id)=>n+(except===id||paid(table[id].kind,table[id].price)?0:table[id].price),0);
  function item(id,model){
    const k=table[id];
    if(!k)throw Error('Estrutura desconhecida.');
    if(id==='canopy'){
      const t=T.byId.get(model||'nave');
      if(!t)throw Error('Escolha uma cobertura disponível.');
      return {...k,model:t.id,kind:t.kind,price:t.price,label:t.label,detail:t.description,night:t.night,rep:t.rep,tier:t.tier,ox:t.pose.x,oz:t.pose.z};
    }
    if(id==='stage'&&model&&model!=='deck'){
      const p=W.parts[model];
      if(p?.slot!=='stage')throw Error('Escolha um modelo de palco.');
      return {...k,model,kind:p.kind,price:p.price,label:p.name,detail:p.detail,night:p.night,rep:p.rep,tier:p.tier};
    }
    return k;
  }
  function quote(id,model,b,lot,char,money,paid){
    const k=item(id,model),own=paid(k.kind,k.price);
    const cost=own?0:k.price,reserved=reserve(paid,id==='stage'&&k.model?null:id);
    const rep=k.rep>=100?Math.floor(k.rep/100)+' ★'+(k.rep%100?' + '+k.rep%100+' pts':''):k.rep+' pts';
    const prev=/[23]$/.test(id)?group(id)+(id.endsWith('3')?'2':''):null;
    const req=[...(!own&&k.rep>char.reputation?[rep]:[]),...(!own&&char.night<k.night?['Noite '+k.night]:[]),
      ...(lot.tier<k.tier?[W.plots[k.tier].name]:[])];
    const reason=req.length?'Requer '+req.join(' · '):
      prev&&!b.pads[prev]?'Instale '+table[prev].label+' primeiro.':
      (id==='canopy'||id==='stage'&&k.model)&&!b.pads.stage?'Instale o tablado primeiro.':
      cost>money?'Faltam '+fmt(cost-money)+'.':
      cost&&money-cost<reserved?'Reserve '+fmt(reserved)+' para abrir a festa.':'';
    return {...k,cost,own,reason,ok:!reason,reserved,installed:!!b.pads[id]&&(id!=='canopy'||b.pads[id].model===k.model)};
  }
  const Q=Math.PI/2,cos=[1,0,-1,0],sin=[0,1,0,-1];
  function frame(id,pad,floor){
    const k=item(id,pad.model),{ox,oz}=k,{x,z,r}=pad,c=cos[r],s=sin[r],yaw=Q*r;
    const tx=x-ox*c-oz*s,tz=z-oz*c+ox*s;
    const at=(u,v)=>({x:tx+u*c+v*s,z:tz+v*c-u*s});
    const local=(a,b)=>({x:ox+(a-x)*c-(b-z)*s,z:oz+(a-x)*s+(b-z)*c});
    const lift=id==='stage'&&floor?floor(x,z)-2.3:0;
    function block(b){
      const q=at(b[0],b[1]),out=[q.x,q.z,b[r%2?3:2],b[r%2?2:3],b[4]];
      if(b.cabinOnly)out.cabinOnly=true;
      out.owner=id;return out;
    }
    const line=([a,b,d,e,m])=>{
      const u=at(a,b),v=at(d,e);return [u.x,u.z,v.x,v.z,m];
    };
    const ground=g=>(u,v)=>{const p=at(u,v);return g(p.x,p.z)-lift;};
    return {id,x,z,r,c,s,tx,tz,yaw,lift,ox,oz,at,local,ground,block,line,
      point:p=>({...p,...at(p.x,p.z)}),heading:h=>h+yaw,
      pose:p=>({...p,...at(p.x,p.z),y:p.y+lift,heading:(p.heading||0)+yaw})};
  }
  const frames=(b,floor)=>Object.fromEntries(Object.entries(b.pads).map(([id,p])=>[id,frame(id,p,floor)]));
  const limits={gate:[-64,-60.5,15.5,15.5],depot:[-77,-72,26.5,29]};
  const region=(id,l)=>limits[id]||[l.left,l.right,l.back,l.front];
  function pin(id,p,r=0,model){
    const fixed=limits[id],k=table[id];
    let x=snap(p.x),z=snap(p.z);
    if(fixed){x=clamp(x,fixed[0],fixed[1]);z=clamp(z,fixed[2],fixed[3]);}
    return {x,z,r:k.rotate?norm(r):0,...(id==='canopy'?{model:model||'nave'}:{})};
  }
  function edit(b,id,p){
    const pads={...b.pads},prev=pads[id];
    if(p)pads[id]=p;else delete pads[id];
    if(id==='stage'&&pads.canopy){
      if(!p)delete pads.canopy;
      else if(prev){
        const t=pads.canopy,rel=frame(id,prev).local(t.x,t.z);
        pads.canopy=pin('canopy',frame(id,p).at(rel.x,rel.z),t.r+p.r-prev.r,t.model);
      }
    }
    return {v:1,pads,...(pads.canopy?{canopyFit:2}:{})};
  }
  function read(raw,paid,rig,lot){
    if(raw===undefined)return null;
    const fail=()=>{throw Error('Planta ou recibo de construção inválido. O save foi preservado.');};
    if(!raw||raw.v!==1||!raw.pads||typeof raw.pads!=='object'||Array.isArray(raw.pads))fail();
    const b=initial();
    for(const [id,p] of Object.entries(raw.pads)){
      if(!table[id]||!p||![p.x,p.z].every(Number.isFinite)||!Number.isInteger(p.r)||
        !same(p,pin(id,p,p.r,p.model)))fail();
      const k=item(id,p.model);
      if(!paid(k.kind,k.price)||k.tier>lot.tier)fail();
      b.pads[id]=pin(id,p,p.r,p.model);
    }
    if(b.pads.canopy&&!b.pads.stage||rig.stage!=='deck'&&!paid(table.stage.kind,table.stage.price))fail();
    if(b.pads.canopy&&raw.canopyFit===2)b.canopyFit=2;
    return b;
  }

  // Authoring coordinates for every physical model. Occupied and working areas
  // are separate, so two doorways cannot accidentally share a queue.
  const base=S.plan({tier:0}),studio=S.plan({tier:2}),{land,food,wc}=base;
  const simple=(x,z,w,d,h)=>[x,z,w,d,h];
  const box=(l,r,b,f,h=1)=>simple((l+r)/2,(b+f)/2,r-l,f-b,h);
  // Two full shoulders for departures even when the player stands in the middle.
  const exitPosts=Object.freeze([-58.06,-55.12]);
  const gateRails=S.perimeter({}).slice(6,9).concat(exitPosts.map(x=>[x,15.5,x,18.7,1]));
  const plantRails=S.perimeter({}).slice(11,16);
  const shapes={
    gate:{mass:[box(-65.85,-54.98,14.05,17.04,4.8)],work:[box(-66.3,-54.92,12.53,14.07)],
      blocks:[[-64.52,15.37,1.66,2.18,2.48],...[-65.3,-59.13,...exitPosts].map(x=>[x,15.5,.24,.24,3.28]),
        [-65.2,23.3,.24,.24,3.2],[-58.38,23.3,.24,.24,3.2]],rails:gateRails,front:[-63.12,13.35]},
    generator:{mass:[box(-73.12,-67.1,-7.08,.65,3.12)],work:[box(-71.1,-67.97,.65,1.71)],
      blocks:[[-70.1,-4.7,2.6,1.68,2.09],[-71.93,-5.02,.83,2.68,1.45],[-68.39,-5.24,.67,1.17,1.9],
        [-68.1,.5,.24,.24,3.28],[-70.92,.5,.24,.24,3.28]],rails:plantRails,front:[-69.55,1.1]},
    bar:{mass:[box(-52.22,-45.51,-.25,4.15,3.7)],work:[box(-51.2,-46.9,4.15,10.42)],
      blocks:[[-48.86,1.99,5.64,3.66,2.77]],front:[-50.18,4.55]},
    // Keep the two original door centres and save pivot. Reserve the second slot even before its body exists.
    wc:{mass:[box(-72.8,-70.94,5.34,8.68,2.6)],work:[box(-70.94,-68.4,5.34,8.68),box(-70.94,-68.4,8.68,14.54)],
      blocks:Array.from({length:wc.max},(_,i)=>[wc.x,wc.z+i*wc.gap,wc.w,wc.d,wc.h]),front:[wc.front,10.36]},
    food:{mass:[box(-47.81,-44.96,9.23,14.11,3.12)],work:[box(-50.34,-47.81,9.15,14.11)],
      blocks:[[food.x,food.z,food.w,food.d,food.h]],front:[food.front,food.z]},
    depot:{mass:[simple(-74.6,27.8,5.22,4.18,3.42)],work:[box(-77.25,-71.95,29.9,32.37)],
      blocks:[[-74.6,27.8,4.62,3.42,3.42]],front:[-74.6,30.20]},
    office:{mass:[simple(-76.6,-18.5,5.55,4.87,3.66)],work:[simple(-76.6,-14.76,2.35,2.61)],
      blocks:[[-76.6,-19.22,4.78,2.81,2.65],[-76.6,-17.12,4.68,1.42,.73],
        ...[-1,1].map(k=>[-76.6+k*2.31,-17.23,.18,1.6,2.72])].map(a=>Object.assign(a,{cabinOnly:true})),
      front:[-76.6,-15.54]},
    circus:{mass:[simple(-43.3,-7.85,5.46,4.09,4.52)],work:[box(-45.59,-41.01,-5.81,-1.13)],
      blocks:[[-43.3,-8.11,3.9,2.44,2.05],...[-1,1].flatMap(k=>[-1,1].map(j=>[-43.3+k*2.14,-7.85+j*1.59,.18,.18,2.52]))],
      front:[-43.3,-4.96]},
    bosque:{mass:[box(-36.9,-28.81,-26.45,-22.52,3.2)],work:[box(-37.96,-28.78,-22.52,-12.60)],
      blocks:B.blocks,front:[-33.5,-20.7]}
  };
  function design(id,rig,covered=false){
    if(table[id]?.decor){
      const bench=table[id].decor==='banco',size=table[id].dimensions||(bench?[2.08,.58,1.08]:[.58,.58,.84]);
      const body=[0,0,...size];
      return {mass:[body],work:[],blocks:[body],front:[0,0]};
    }
    if(id!=='stage')return shapes[group(id)];
    const s=W.stages[rig.stage],dz=s.tier===2?-4:0,wide=[7.65,7.95,9.8,10.75,10.8][s.tier];
    return {mass:[box(-59-wide,-59+wide,s.back-.52,s.front+1.72,s.height)],
      work:[box(-67.31,-51.65,s.front+1.72,(s.tier?11.98:11.52)+dz),...W.sideAccess.blocks(rig.stage).map(([x,z,w,d])=>[x+Math.sign(x+59)*.40,z,w+.80,d+.24,2])],front:[-59,s.front+.94],
      blocks:[...W.layout(rig).blocks,...(covered?[]:[-66.85,-52.1].flatMap(x=>[1.5,9.1].map(z=>[x,z+dz,.24,.24,4.54])))]};
  }
  const overlap=(a,b,d=.02)=>Math.abs(a[0]-b[0])<(a[2]+b[2])*.5+d&&Math.abs(a[1]-b[1])<(a[3]+b[3])*.5+d;
  const inside=(p,b,pad=0)=>Math.abs(p.x-b[0])<b[2]/2+pad&&Math.abs(p.z-b[1])<b[3]/2+pad;
  const contains=(l,b,inset=.19)=>b[0]-b[2]/2>=l.left+inset&&b[0]+b[2]/2<=l.right-inset&&
    b[1]-b[3]/2>=l.back+inset&&b[1]+b[3]/2<=l.front-inset;
  // Clear a little more of the leased meadow for manoeuvring the first kits.
  // Stay inside the next deed. The road and southern boundary do not move.
  const starter=Object.freeze({...W.plots[0],left:-75.5,right:-42.5,back:-12.5,width:33,depth:28,area:924});
  const patio=Object.freeze({...W.plots[1],left:-79.5,right:-38.5,back:-18.5,width:41,depth:34,area:1394});
  const lots=Object.freeze([starter,patio,...W.plots.slice(2)]);
  const lotFor=lot=>lots[lot.tier]||lot;
  const rail=([x,z,u,v,m])=>[(x+u)/2,(z+v)/2,Math.abs(x-u)+.12,Math.abs(z-v)+.12,m===1?.99:1.18];
  function perimeter(l,f){
    const {left:a,right:b,back:d,front:z}=l;
    const edges=[[a,d,a,z,0],[a,d,b,d,0],[b,d,b,z,0]];
    if(!f.gate)return edges.concat([[a,z,b,z,0]]);
    const t=f.gate.tx;
    return edges.concat([[a,z,-65.3+t,z,0],[-59.13+t,z,exitPosts[0]+t,z,0],[exitPosts[1]+t,z,b,z,0]]);
  }
  function roof(b,f){
    const p=b.pads.canopy;if(!p)return null;
    const t=T.byId.get(p.model),a=f.canopy,anchors=t.anchors.map(a.point),corners=t.corners.map(a.point);
    const {referenceY,...pose}=t.pose;
    const width=.42;
    const shaded=(x,z)=>{const q=a.local(x,z);return t.shaded(q.x,q.z);};
    return {...t,pose:{...a.point(pose),heading:pose.heading+a.yaw},anchors,corners,shaded,
      blocks:anchors.map(q=>Object.assign([q.x,q.z,width,width,2.05],{owner:'canopy'}))};
  }
  function measures(b,rig,f=frames(b),wcUnits){
    const out=[],tent=roof(b,f);
    for(const [id,a] of Object.entries(f)){
      if(id==='canopy'){
        const xs=tent.corners.map(p=>p.x),zs=tent.corners.map(p=>p.z);
        out.push({id,frame:a,mass:[box(Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),tent.dimensions[2])],
          work:[],tent,blocks:tent.blocks,rails:[],front:a.at(a.ox,a.oz)});
      }else{
        const k=design(id,rig,!!tent);
        out.push({id,frame:a,mass:k.mass.map(a.block),work:k.work.map(a.block),blocks:(group(id)==='wc'?k.blocks.slice(0,wcUnits?.(id)>=2?2:1):k.blocks).map(a.block),
          rails:(k.rails||[]).map(a.line),front:a.at(...k.front)});
      }
    }
    return out;
  }
  function wcUpgradeOccupied(layout,id,actor,guests=[]){
    if(group(id)!=='wc')return false;
    const a=layout.site.frames?.[id],w=layout.site.wc;
    const body=a?a.block(shapes.wc.blocks[1]):[w.x,w.z+w.gap,w.w,w.d,w.h];
    const touches=(q,r)=>!!q&&S.collides(q.x,q.z,r,{blocks:[body]});
    return touches(actor,.41)||guests.some(q=>touches(q.row||q,.33));
  }
  function intersects(a,b){
    if(a.tent||b.tent){
      const [roof,other]=a.tent?[a,b]:[b,a];
      if(other.id==='stage')return overlap(roof.mass[0],other.mass[0],0);
      return other.mass.some(k=>overlap(k,roof.mass[0],0))||
        roof.blocks.some(t=>other.work.some(k=>overlap(t,k,.42)));
    }
    return [...a.mass,...a.work].some(k=>[...b.mass,...b.work].some(l=>overlap(k,l,.04)));
  }
  const protectedFront=box(-65.94,-54.96,12.53,15.5);
  // Keep the entire future gate clear. Fabric may span the empty walkway in front of it.
  const gateBody=box(-65.94,-54.96,14.05,15.5);
  const blocksEntry=(k,canopy)=>overlap(k,canopy?gateBody:protectedFront);
  function geometry(items,lot,active){
    for(const m of items){
      if(m.id==='depot'||m.id==='gate')continue;
      if([...m.mass,...m.work].some(k=>!contains(lot,k)))return {error:table[m.id].label+' passa da cerca.',conflict:m.id};
      if(!items.some(n=>n.id==='gate')&&([...m.mass,...m.work].some(k=>blocksEntry(k,m.tent))||m.tent&&m.blocks.some(k=>blocksEntry(k,false))))return {error:'Deixe a entrada livre para a portaria.',conflict:'gate'};
    }
    for(let i=0;i<items.length;i++)for(let j=0;j<i;j++){
      const a=items[i],b=items[j];
      if(!intersects(a,b))continue;
      const other=b.id===active?a:b;
      return {error:'Espaço ocupado · '+table[other.id].label+'. Mantenha o acesso livre.',conflict:other.id};
    }
    return null;
  }
  function counters(f){
    const result={bar:[],food:[],wc:[]};
    for(const id of ids){
      const a=f[id],type=group(id);
      if(!a||!result[type])continue;
      const front=type==='bar'?0:type==='food'?-Math.PI/2:Math.PI/2;
      const slot=type==='bar'?i=>a.at(land.counter.x,land.counter.z+1.02*i):
        type==='wc'?i=>a.at(wc.front,10.36+.92*i):i=>a.at(food.front,food.z+.01+.94*i);
      const count=type==='bar'?6:type==='wc'?5:3;
      const back=type==='bar'?a.at(land.pickup.x,5.9):type==='wc'?a.at(wc.aisle-.23,10.65):a.at(food.front-1.01,food.z-.68);
      const pickup=type==='bar'?a.point(land.pickup):back;
      const door=i=>a.at(wc.x+1.16,wc.z+wc.gap*i);
      const passage=i=>a.at(wc.front,wc.z+wc.gap*i);
      const fromDoor=i=>a.at(wc.aisle-.2,wc.z+wc.gap*i);
      result[type].push({type,id,frame:a,slot,count,entry:slot(count-1),pickup,back,door,passage,fromDoor,
        angle:a.yaw+front+Math.PI});
    }
    return result;
  }
  function roadside(a){
    if(!a)return null;
    const d=base.depot,route=d.route.slice(0,-2).concat(d.route.slice(-2).map(a.point));
    const walk=d.walk.slice(0,2).concat(d.walk.slice(2).map(a.point));
    return {...a.point(d),relocated:true,route,walk,bayX:d.bayX+a.tx,bayZ:d.bayZ+a.tz};
  }
  function stations(f,s,dep){
    const out=[];
    const add=(id,p,radius,label=table[id].label)=>out.push({id:group(id),label,unit:id,x:p.x,z:p.z,radius});
    if(f.stage)add('stage',f.stage.at(-59,s.front+.2),3.2,'Palco');
    if(f.gate)add('gate',f.gate.at(-62.25,16.1),3.55);
    if(dep)add('depot',f.depot.at(-74.6,30.05),2.18);
    if(f.generator)add('generator',f.generator.at(-69.8,-4.25),3.42);
    for(const id of ids)if(f[id]){
      if(group(id)==='bar')add(id,f[id].at(-49.35,4.14),3.6);
      if(group(id)==='wc')add(id,f[id].at(-69.97,wc.z+wc.gap/2),2.38);
      if(group(id)==='food')add(id,f[id].at(-48.96,11.65),1.95);
    }
    if(f.office)add('office',f.office.at(-76.6,-17.02),1.86);
    if(f.circus)add('circus',f.circus.at(-43.3,-6.85),2.64);
    if(f.bosque)add('bosque',f.bosque.point(B.at),3.3);
    return out;
  }
  function siteFor(lot,f,s,items){
    const dep=roadside(f.depot),services=counters(f);
    const at=(id,p)=>f[id]?.point(p)||p;
    const gate=at('gate',land.gate),gateSlot=i=>S.pt(gate.x,gate.z+1.16*i);
    const outbound=[...land.outbound.slice(0,3).map(p=>at('gate',p)),at('gate',S.pt(-57.38,23.87)),...land.outbound.slice(3)];
    // Approach the rope from the left shoulder, without making a turn
    // on top of the default player location or the return lane.
    const road=[...land.road.slice(0,-1),S.pt(Math.min(-62.64,gate.x),26.55),S.pt(gate.x,24.4)];
    const located={...land,gate,road,outbound,dance:at('stage',land.dance),generator:at('generator',land.generator),
      barLane:at('bar',land.barLane),counter:at('bar',land.counter),pickup:at('bar',land.pickup)};
    return {...base,tier:lot.tier,signature:items.map(m=>m.id+':'+m.frame.x+','+m.frame.z+','+m.frame.r+(m.tent?','+m.tent.id:'')).join(';'),land:located,gateSlot,frames:f,items,services,stations:stations(f,s,dep),
      depot:dep,cabin:f.office?{...f.office.point(studio.cabin),frame:f.office}:null,circus:f.circus?.point(studio.circus)||null,
      food:at('food',food),wc:at('wc',wc),
      grove:f.bosque?{sound:f.bosque.point(B.sound),spot:i=>f.bosque.point(B.spot(i)),at:f.bosque.point(B.at)}:null};
  }
  // Keep the address of each dancer for the whole visit. An aisle has two ends,
  // both expressed in the same local space as the stage, even after rotation.
  function floorPlan(layout){
    const {stage:a}=layout.site.frames;
    if(!a){layout.spots=[];layout.seatPoints=S.spots;layout.capacity=0;return;}
    const pts=S.pistePoints(layout.pisteZ),tier=layout.space.tier;
    layout.seatPoints=pts.map((p,i)=>({...a.point(p),lx:p.x,lz:p.z,
      rowPoint:a.at(p.x,p.aisle),enter:a.at(-65.56,p.aisle),leave:a.at(-52.55,p.aisle)}));
    layout.spots=pts.flatMap((p,i)=>{
      if(p.tier>tier||!tier&&(p.row>2||p.col<2||p.col>9))return [];
      const seat=layout.seatPoints[i];
      if(S.collides(seat.x,seat.z,.425,layout)||S.collides(seat.rowPoint.x,seat.rowPoint.z,.415,layout))return [];
      return [i];
    });
  }
  function plan(b,rig,plot,floor=null,placed=null,wcUnits){
    const lot=lotFor(plot),f=frames(b,floor),items=placed||measures(b,rig,f,wcUnits),s=W.stages[rig.stage];
    const fence=perimeter(lot,f),blocks=S.roadside.map(([x,z])=>[x,z,.24,.24,3.28]);
    let deck=[],tent=null;
    for(const m of items){
      if(m.id==='stage')deck=m.blocks.slice(0,1+W.sideAccess.blocks(rig.stage).length);
      if(m.tent)tent=m.tent;
      blocks.push(...m.blocks);
      fence.push(...m.rails);
    }
    blocks.push(...fence.map(rail));
    const site=siteFor(lot,f,s,items);
    const layout={...W.layout(rig,lot),site,build:b,blocks,deck,fence,pisteZ:s.tier===2?-4:0,tent,shadeAt:tent?.shaded||(()=>false)};
    floorPlan(layout);
    return layout;
  }
  function finish(layout){
    if(layout.nav)return layout;
    const nav=Paths.grid(layout);
    layout.nav=nav;
    layout.spots=nav.spots;
    return layout;
  }
  function aisles(layout){
    const rows=new Map();
    for(const i of layout.spots){
      const q=layout.seatPoints[i];
      if(!rows.has(q.row))rows.set(q.row,[(q.enter.x+q.leave.x)/2,(q.enter.z+q.leave.z)/2,
        Math.abs(q.enter.x-q.leave.x),Math.abs(q.enter.z-q.leave.z)]);
    }
    return [...rows.values()];
  }
  const cuts=(poles,lanes)=>poles.some(m=>lanes.some(k=>overlap(m,k,.385)));
  // The audience's central view stays open, also after a quarter turn of the stage.
  const span=space=>Math.min(5.45,space.width+1.12);
  const across=(stage,r,m)=>(stage.r-r)%2?m.d:m.w;
  // Skip a quarter turn only when the short side can never straddle this stage.
  const roofTurn=(stage,space,pad)=>across(stage,pad.r+1,T.byId.get(pad.model))<span(space)?2:1;
  function frontClear(stage,space,posts){
    const clear=span(space);let left=false,right=false;
    for(const [x,z] of posts){
      const side=(x-stage.x)*stage.c-(z-stage.z)*stage.s;
      if(side<=-clear)left=true;else if(side>=clear)right=true;else return false;
    }
    return left&&right;
  }
  function validate(b,rig,plot,{id,floor,actor,guests,extraBlocks,skipPaths=false,wcUnits}={}){
    const lot=lotFor(plot),f=frames(b,floor),items=measures(b,rig,f,wcUnits);
    const failed=geometry(items,lot,id);
    if(failed)return {...failed,items,ok:false};
    const layout=plan(b,rig,lot,floor,items);
    if(extraBlocks)layout.blocks.push(...extraBlocks);
    const fail=(error,conflict=id)=>({ok:false,items,error,conflict,layout});
    const tent=layout.tent;
    if(tent){
      if(!f.stage)return fail('Instale o palco antes da tenda.');
      if(!frontClear(f.stage,layout.space,tent.blocks))
        return fail('Deixe a frente do palco livre. Leve os quatro mastros para as laterais.','canopy');
      if(floor&&!T.level(tent,floor))return fail('Os quatro pés precisam de terreno plano.','canopy');
      if(tent.anchors.some(p=>layout.blocks.some(k=>k.owner!=='canopy'&&inside(p,k,.64))))
        return fail('Um mastro encosta em outra estrutura.','canopy');
      if(cuts(tent.blocks,aisles(layout)))return fail('Tire os mastros dos corredores da pista.','canopy');
      if(layout.spots.length<layout.capacity)return fail('Afaste os mastros dos lugares da pista.','canopy');
      const covered=layout.spots.filter(i=>{const q=layout.seatPoints[i];return tent.shaded(q.x,q.z);}).length;
      if(covered<Math.ceil(.28*layout.spots.length))return fail('Cubra pelo menos 28% da pista.','canopy');
    }
    if(actor&&S.collides(actor.x,actor.z,.41,layout,0,false,true))return fail('Afaste seu personagem da construção.');
    if(guests?.some(q=>S.collides(q.x,q.z,.33,layout)))return fail('Tem alguém passando por aqui.');
    if(!skipPaths){
      finish(layout);
      if(layout.nav.reason)return fail(layout.nav.reason,layout.nav.conflict);
      if(layout.spots.length<layout.capacity)return fail('Faltam '+(layout.capacity-layout.spots.length)+' lugares com acesso à pista.',tent?'canopy':'stage');
    }
    return {ok:true,error:'',layout,items};
  }
  // New cloth can have a different footprint from a saved catalogue model.
  // Validate a paid, snapped v1 placement first. Never move any other structure.
  function restoreRoof(b,rig,lot,floor,people=[]){
    const old=b.pads.canopy,prior=validate(b,rig,lot,{floor});
    if(!old||b.canopyFit===2||!contains(lotFor(lot),[old.x,old.z,1,1]))return prior;
    const occupied=people.map(({row,slot})=>({x:row.x,z:row.z,slot}));
    const safe=q=>q.ok&&occupied.every(p=>(p.slot==null||q.layout.spots.includes(p.slot))&&
      !q.layout.tent?.blocks.some(k=>inside(p,k,.37)));
    if(safe(prior))return prior;
    const bare=edit(b,'canopy',null),dry=validate(bare,rig,lot,{floor});
    if(!dry.ok)return prior;
    const seek=(origin,keepTurn)=>suggest('canopy',rig,lot,bare,old.model,{floor,origin,occupied,keepTurn});
    for(const [origin,keep] of [[old,true],[old,false],[null,false]]){
      const pad=seek(origin,keep),fit=validate(edit(bare,'canopy',pad),rig,lot,{floor});
      if(safe(fit))return {...fit,notice:'A tenda antiga foi realinhada. Confira a nova posição em Tendas.'};
    }
    if(safe(dry)&&occupied.every(p=>!dry.layout.site.items.find(m=>m.id==='stage').blocks.slice(1+W.sideAccess.blocks(rig.stage).length).some(k=>inside(p,k,.37))))
      return {...dry,notice:'A nova tenda não cabe na posição antiga. Ficou no acervo, sem custo para recolocar.'};
    return {ok:false,error:'A posição antiga da tenda está ocupada. A partida foi preservada.'};
  }

  function preferred(id,rig,lot,b,model){
    const pos=b.pads[id];
    if(pos&&id!=='canopy')return pos;
    if(id==='canopy'&&b.pads.stage){
      const p=T.at({pisteZ:rig.stage==='temple'?-4:0},T.byId.get(model||'nave')).pose;
      const a=frame('stage',b.pads.stage);
      return pin(id,a.point(p),a.r,model);
    }
    const choices={stage:[-59,lot.tier===0?0:lot.tier===1?1:-1],gate:[-62,15.5],generator:[-71,-6],
      bar:[-47,-4],food:[-46,10],wc:[-72.5,5],depot:[-74.5,28],office:[lot.left+5,lot.back+5],
      circus:[lot.right-6,lot.back+5],bosque:[lot.right-7,lot.back+8],bar2:[lot.left+5,lot.back+6],
      bar3:[lot.right-6,lot.back+18],wc2:[lot.right-5,4,2],wc3:[lot.left+5,-15],
      food2:[lot.left+4,3,2],food3:[lot.right-3,3]};
    const [x,z,r=0]=choices[id]||(table[id]?.decor?[lot.left+2,lot.back+3]:[-59,3]);
    return pin(id,{x,z},r,model);
  }
  // Move only the proposed bounding boxes during the coarse scan. Rebuild
  // the exact floor and its connectivity only after a free cell was found.
  // The same half metre step is used by the pointer and the suggestion.
  function suggest(id,rig,plot,b,model,options={}){
    const lot=lotFor(plot),defaultPad=preferred(id,rig,lot,b,model);
    const regionNow=region(id,lot);
    const given=options.origin||defaultPad;
    const first=pin(id,{x:clamp(given.x,regionNow[0],regionNow[1]),z:clamp(given.z,regionNow[2],regionNow[3])},given.r,model);
    const rotations=table[id].rotate&&!options.keepTurn?[0,1,-1,2]:[0];
    const occupied=options.occupied||[],taken=occupied.filter(n=>n.slot!=null).map(n=>n.slot);
    // A roof travelling with the stage keeps its local footprint. Moving
    // across the field cannot fix a mast already standing in a dance aisle.
    if(id==='stage'&&b.pads.canopy&&b.pads.stage){
      const only={v:1,pads:{stage:b.pads.stage,canopy:b.pads.canopy}};
      const l=plan(only,rig,lot),[deck,tent]=l.site.items;
      l.blocks=[...deck.blocks,...tent.blocks];floorPlan(l);
      if(!frontClear(deck.frame,l.space,tent.blocks)||intersects(deck,tent)||cuts(tent.blocks,aisles(l))||l.spots.length<l.capacity||
        tent.tent.anchors.some(p=>deck.blocks.some(k=>inside(p,k,.64))))return first;
    }
    // Rigid translation cannot change the aisle geometry of the fixed stage.
    // Reject obstructing poles before constructing the full scene and graph.
    const dry=id==='canopy'?plan(edit(b,id,null),rig,lot):null;
    if(dry&&dry.site.frames.stage){
      const posts=dry.site.items.find(m=>m.id==='stage').blocks.slice(1+W.sideAccess.blocks(rig.stage).length);
      dry.blocks=dry.blocks.filter(k=>!posts.includes(k));floorPlan(dry);
    }
    const lanes=dry&&aisles(dry),stage=dry?.site.frames.stage;
    if(dry&&!stage)return first;
    const cache=rotations.map(turn=>{
      const origin=pin(id,first,first.r+turn,model);
      const all=measures(edit(b,id,origin),rig);
      const fixed=[],moving=[],boxes=[];
      for(const shape of all){
        if(shape.id!==id&&(id!=='stage'||shape.id!=='canopy'))fixed.push(shape);
        else{
          moving.push(shape);
          for(const u of [...shape.mass,...shape.work,...(shape.tent?shape.blocks:[])])boxes.push([u,u[0],u[1]]);
        }
      }
      return {origin,moving,fixed,boxes,keep:!all.some(q=>q.id==='gate')};
    }).filter(({origin,moving})=>!dry||across(stage,origin.r,moving[0].tent)>=span(dry.space));
    if(!cache.length)return first;
    let tested=0,geometric=0;
    function sample(dx,dz){
      const x=first.x+dx,z=first.z+dz;
      if(x<regionNow[0]||x>regionNow[1]||z<regionNow[2]||z>regionNow[3])return;
      for(const {origin,moving,fixed,boxes,keep} of cache){
        const p={...origin,x,z};
        if(options.other&&same(p,b.pads[id])||id==='canopy'&&same(p,options.origin))continue;
        let fail=false;
        for(const [box,x0,z0] of boxes){
          box[0]=x0+dx;box[1]=z0+dz;
          if(!limits[id]&&(!contains(lot,box)||keep&&blocksEntry(box,id==='canopy'&&box===moving[0].mass[0]))){fail=true;break;}
        }
        if(fail||moving.some(m=>fixed.some(n=>intersects(m,n))))continue;
        if(occupied.length&&moving.some(m=>{
          const zones=m.tent?m.blocks:[...m.mass,...m.work];
          return zones.some(r=>occupied.some(n=>inside(n,r,.33)));
        }))continue;
        if(dry){
          const poles=moving[0].blocks;
          if(!frontClear(stage,dry.space,poles)||cuts(poles,lanes)||poles.some(m=>dry.blocks.some(k=>
            Math.abs(m[0]-k[0])<k[2]*.5+.64&&Math.abs(m[1]-k[1])<k[3]*.5+.64)))continue;
        }
        const next=edit(b,id,p);
        if(id==='canopy'||id==='stage'&&b.pads.canopy){
          geometric++;
          const proposal=validate(next,rig,lot,{id,skipPaths:true});
          if(!proposal.ok||taken.some(i=>!proposal.layout.spots.includes(i)))continue;
          if(options.skipPaths&&!options.actor&&!options.guests)return p;
        }
        tested++;
        const result=validate(next,rig,lot,{id,...options});
        if(result.ok&&!taken.some(i=>!result.layout.spots.includes(i)))return p;
      }
    }
    // Failed door checks tend to repeat for adjacent half-metre positions.
    // Try a distributed set of anchors before giving up on this parcel.
    function elsewhere(){
      if(id==='canopy'||limits[id])return first;
      const end=tested+16;
      for(const sx of [.5,.18,.82,.34,.66])for(const sz of [.5,.23,.79,.12,.88]){
        const x=snap(lot.left+lot.width*sx),z=snap(lot.back+lot.depth*sz);
        const p=sample(x-first.x,z-first.z);
        if(p)return p;
        if(tested>=end)return first;
      }
      return first;
    }
    let q=sample(0,0);if(q)return q;
    const range=id==='canopy'?18:Math.ceil(Math.max(lot.width,lot.depth)*2);
    for(let d=1;d<=range&&geometric<1100;d++){
      for(let k=0;k<=d;k++){
        const far=d*.5,near=k*.5;
        for(const [x,z] of [[far,near],[near,-far],[-far,-near],[-near,far]]){
          q=sample(x,z);if(q)return q;
          if(k&&k<d){q=sample(z,x);if(q)return q;}
          if(tested>=16)return elsewhere();
        }
      }
    }
    return first;
  }
  // A second, explicit preview for a larger stage in a crowded venue.
  // Keep the fence, deliveries, active equipment and all owned kit. Try the
  // chosen anchor first, then approach the centre from each side. Reinsert
  // displaced stations largest first and verify the entire pedestrian graph.
  function reflow(rig,plot,b,{origin,locked=[],actor,floor,accept}={}){
    const lot=lotFor(plot),pads=b.pads,id='stage';
    const fixed=new Set(['gate','depot',...locked]),base=initial();
    for(const k of fixed)if(pads[k])base.pads[k]=pads[k];
    if(pads.stage)base.pads.stage=pads.stage;
    const here=origin||preferred(id,rig,lot,b),anchor=pads.stage||here;
    const pivot={x:snap((lot.left+lot.right)/2),z:snap((lot.back+lot.front)/2)};
    const stations=measures(b,rig).filter(m=>!fixed.has(m.id)&&m.id!==id&&!m.tent);
    const area=m=>[...m.mass,...m.work].reduce((s,k)=>s+k[2]*k[3],0);
    stations.sort((a,b)=>area(b)-area(a));
    const trials=[],seen=new Set(),tent=pads.canopy;
    // After a deliberate turn, keep its axis in the anchor search. The
    // suggested arrangement must not snap back just to displace fewer stands.
    const prefer=!!origin&&here.r!==anchor.r;
    const seeds=[here,anchor,...[0,1,-1,2].map(turn=>{
      const r=norm(here.r+turn),d=[2,3,7,5,7][lot.tier];
      return {r,x:pivot.x+sin[r]*d,z:pivot.z+cos[r]*d};
    })];
    const occupied=actor?[actor]:[];
    for(const seed of seeds){
      const p=suggest(id,rig,lot,base,null,{origin:seed,skipPaths:true,occupied,keepTurn:prefer});
      const tag=[p.x,p.z,p.r].join(',');
      if(seen.has(tag))continue;
      seen.add(tag);
      let next=edit(base,id,p),roof=null;
      if(!validate(next,rig,lot,{id,skipPaths:true}).ok)continue;
      if(tent){
        const carried=edit(b,id,p).pads.canopy;
        let withTent=edit(next,'canopy',carried);
        if(!validate(withTent,rig,lot,{id,skipPaths:true}).ok){
          roof=suggest('canopy',rig,lot,next,tent.model,{occupied,skipPaths:true});
          withTent=edit(next,'canopy',roof);
          if(!validate(withTent,rig,lot,{id,skipPaths:true}).ok)continue;
        }
        next=withTent;
      }
      const group=measures(next,rig).filter(m=>m.id===id||m.tent);
      const displaced=stations.filter(m=>group.some(n=>intersects(m,n)));
      const score=(displaced.length+(roof?1:0))*100+Math.hypot(here.x-p.x,here.z-p.z)+(here.r===p.r?0:5);
      trials.push({next,p,roof,displaced,score});
    }
    const ordered=trials.sort((a,b)=>a.score-b.score);
    const groups=prefer?[ordered.filter(t=>t.p.r===here.r),ordered.filter(t=>t.p.r!==here.r)]:[ordered];
    for(const group of groups)for(const all of [false,true])for(const trial of group){
      const {p,roof,displaced}=trial;
      let next=trial.next,ok=true;
      const changes=roof?{canopy:roof}:{};
      if(!all)for(const m of stations)if(!displaced.includes(m))next=edit(next,m.id,pads[m.id]);
      for(const m of all?stations:displaced){
        const key=m.id,q=suggest(key,rig,lot,next,null,{origin:pads[key],occupied,skipPaths:!all});
        if(!same(pads[key],q))changes[key]=q;
        next=edit(next,key,q);
        if(!validate(next,rig,lot,{id:key,skipPaths:true}).ok){ok=false;break;}
      }
      if(!ok||!validate(next,rig,lot,{id,floor}).ok)continue;
      if(!accept||accept(p,changes))return {pad:p,changes};
    }
    return null;
  }
  return Object.freeze({cash,STEP,core,exitPosts,table,decorIds:Object.freeze(decorIds),group,catalog,ids,read,initial,starter,lots,lotFor,region,ready,missing,reserve,
    item,quote,pin,snap,same,frame,frames,edit,measures,geometry,inside,overlap,wcUpgradeOccupied,plan,finish,validate,roofTurn,restoreRoof,suggest,preferred,reflow});
});
