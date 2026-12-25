
/* Rave workshop geometry/transactions. Stage-local metres, public absolute poses, original-size meshes. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory;
 else root.PVT_RAVE_WORKBENCH=factory(root.PVT_RAVE_CATALOG);
})(globalThis,C=>{
 'use strict';
 const B={x:-59,z:-3}, TAU=2*Math.PI, step=Object.freeze({x:.05,y:.02,z:.05,yaw:Math.PI/180});
 const mirrors={...Object.fromEntries(C.bays.filter(b=>b.k).map(b=>[b.id,b.id.slice(0,-1)+(b.k<0?'d':'e')])),booth:'booth-d','booth-d':'booth'};
 const templates=Object.freeze([
  {id:'oficina-pulso',name:'Par de graves',parts:[['pulso18','baixo-e'],['pulso18','baixo-d']]},
  {id:'oficina-clareira',name:'Clareira com um sub',parts:[['prisma','main-e'],['prisma','main-d'],['pulso18','baixo-e']]},
  {id:'oficina-labirinto',name:'Linha Labirinto',parts:[['prisma','main-e'],['prisma','main-d'],['labirinto','baixo-e'],['labirinto','baixo-d']]}
 ].map(v=>Object.freeze({...v,parts:Object.freeze(v.parts.map(Object.freeze))})));
 const byProject=new Map(templates.map(t=>[t.id,t]));
 const projects=templates.map(t=>({id:t.id,name:t.name,count:t.parts.length,editable:true}));
 const clone=x=>JSON.parse(JSON.stringify(x));
 const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
 const whole=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const item=(lib,key)=>lib.get(key);
 const rowKey=/^unit:[a-z0-9-]+:[a-z0-9]{8,28}$/;
 const fail=reason=>{throw Error(reason);};
 const angle=n=>((n+Math.PI)%TAU+TAU)%TAU-Math.PI;
 const ownId=(o,id)=>o.own.find(u=>u.id===id);
 const pairsFor=(o,id)=>o.state.links[id]||null;
 const mounted=(model,bay)=>bay&&model?.own.find(row=>model.state.placed[row.id]?.bay===bay);
 const withModel=(env,model)=>({...env,model});
 function support(b,env){
  const u=mounted(env.model,b.parent); if(!u)return null;
  const rec=env.model.state.placed[u.id];return shot(u,rec,env);
 }
 function enclosed(child,base,margin=.005){
  const q=base.p,c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  return child.corners.every(p=>{const x=(p.x-q.x)*c-(p.z-q.z)*s,z=(p.x-q.x)*s+(p.z-q.z)*c;
   return x>=base.m.bounds[0][0]*base.scale+margin&&x<=base.m.bounds[1][0]*base.scale-margin&&
    z>=base.m.bounds[0][2]*base.scale+margin&&z<=base.m.bounds[1][2]*base.scale-margin;
  });
 }
 const side=b=>b.id==='booth'||b.id.endsWith('-e')?'esquerda':b.id.endsWith('-d')?'direita':'centro';
 const linkedSlots=(a,b)=>mirrors[a]===b;
 const joinCells=k=>({main:'main-'+k,ala:'ala-'+k,floor:'uniao-'+k,top:'uniao-alta-'+k});
 function checkJoins(placed){
  const bays=new Set(Object.values(placed).map(r=>r.bay));
  for(const k of ['e','d']){
   const {main,ala,floor,top}=joinCells(k);
   if(bays.has(top)&&!bays.has(floor))fail('Torre sem base no encaixe unificado.');
   if(bays.has(floor)&&(bays.has(main)||bays.has(ala)))fail('Desfaça a torre antes de usar os dois encaixes separados.');
  }
 }
 function frame(stage,floor){
  const x=stage?.x??B.x,z=stage?.z??B.z,y=Number.isFinite(stage?.y)?stage.y:floor(x,z),yaw=stage?.heading??0;
  if(![x,y,z,yaw].every(Number.isFinite))fail('Eixo do palco indisponível.');
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {stage:{id:stage?.id||'mapping:3',key:stage?.key||'pvt_spk_original_deck_1',x,y,z,yaw,scale:stage?.scale??1},
    center:[x,y,z],right:[c,0,-s],up:[0,1,0],forward:[s,0,c],c,s,x,y,z,yaw};
 }
 function horizontal(f,x,z){
  return {x:f.x+x*f.c+z*f.s,z:f.z+z*f.c-x*f.s};
 }
 function relative(f,x,z){
  return {x:(x-f.x)*f.c-(z-f.z)*f.s,z:(x-f.x)*f.s+(z-f.z)*f.c};
 }
 function reflection(f,pose){
  const r=relative(f,pose.x,pose.z),p=horizontal(f,-r.x,r.z);
  return {x:p.x,y:pose.y,z:p.z,yaw:angle(2*f.yaw-pose.yaw)};
 }
 function inspect(receipts,state,issued){
  if(state===null)fail('Estado da oficina ausente; perfil preservado.');
  const basic=C.inspect(receipts,state?{v:state.v,placed:state.placed,off:state.off}:state,issued);
  const st=basic.state;
  if(state?.forms!==undefined){
   const forms=state.forms;
   if(!forms||typeof forms!=='object'||Array.isArray(forms))fail('Formas de escultura inválidas.');
   for(const [id,choice] of Object.entries(forms)){
     const unit=ownId(basic,id),options=unit&&C.forms[unit.sku];
     if(!options?.includes(choice))fail('Forma sem escultura correspondente.');
     if(choice!==options[0])(st.forms??={})[id]=choice;
   }
  }
  for(const [id,r]of Object.entries(st.placed)){
   const dy=state?.placed[id]?.dy;
   if(dy!==undefined&&!whole(dy,-150,280))fail('Altura salva fora do encaixe; perfil preservado.');
   if(dy!==undefined)r.dy=dy;
  }
  for(const r of Object.values(st.placed)){const b=C.bv.get(r.bay);if(b.parent&&(!mounted(basic,b.parent)||r.dx!==0||r.dz!==0||Math.abs(r.turn)>10||r.dy))fail('Torre sem apoio válido; perfil preservado.');}
  checkJoins(st.placed);
  const ids=basic.own.slice(0,2).map(o=>o.id);
  const libs=state?.links??(state?{}:{[ids[0]]:ids[1],[ids[1]]:ids[0]}), groups=state?.groups??{};
  if(!libs||Array.isArray(libs)||typeof libs!=='object'||!groups||Array.isArray(groups)||typeof groups!=='object')fail('Vínculos salvos inválidos.');
  st.links={};st.groups={};
  for(const [id,other] of Object.entries(libs)){
   if(!rowKey.test(id)||!rowKey.test(other)||id===other||libs[other]!==id||
      !ownId(basic,id)||ownId(basic,id).sku!==ownId(basic,other)?.sku||
      !st.placed[id]||!st.placed[other]||!linkedSlots(st.placed[id].bay,st.placed[other].bay))fail('Par salvo inconsistente; perfil preservado.');
   st.links[id]=other;
  }
  const installed=new Set();
  for(const [id,assigned]of Object.entries(groups)){
   const k=byProject.get(id);
   if(!k||!Array.isArray(assigned)||assigned.length!==k.parts.length)fail('Projeto salvo inconsistente.');
   for(let i=0;i<assigned.length;i++){
    const u=assigned[i];
    if(!rowKey.test(u)||installed.has(u)||ownId(basic,u)?.sku!==k.parts[i][0])fail('Projeto salvo sem recibo correspondente.');
    installed.add(u);
   }
   st.groups[id]=assigned.slice();
  }
  return basic;
 }
 // All offsets travel with the stage in metres. Delay stands stay by the dance floor.
 function datum(b,env){
   const s=env.space||{front:-1.07,main:4.24,booth:-4.56,deckY:.8,back:-6.01,tier:0};
   const k=b.k||0;
   switch(b.zone){
    case 'main':return {x:k*s.main,z:s.front+(s.tier>=2?.93:-.79)};
    case 'wing':return {x:k*(s.tier>=2?6.97:6.64),z:s.front+(s.tier>=2?.93:-2.58)};
    case 'fill':return {x:k*7.25,z:env.layout?.build?10.68+env.layout.pisteZ:12.76};
    case 'bass':return {x:k*2.58,z:s.front+.83};
    case 'infra':return {x:k*4.2,z:s.front+.87};
    case 'heavy':return {x:k*(s.tier>=3?9.6:8.7),z:s.front+.3};
    case 'join':{
     const {main,ala}=joinCells(k<0?'e':'d');
     const a=datum(C.bv.get(main),env),c=datum(C.bv.get(ala),env);
     return {x:(a.x+c.x)/2,z:(a.z+c.z)/2};
    }
    case 'join-top':case 'stack':return datum(C.bv.get(b.parent),env);
    case 'booth':return {x:k*(s.authored?2.69:s.tier?1.95:1.79),z:s.booth+(s.tier?-.15:.13)};
    case 'decor':return {x:k*[2.12,3.04,3.42,3.92,4.12][s.tier],z:s.booth+[1.4,1.5,1.5,1.34,.18][s.tier]};
   }
   fail('Ponto desconhecido.');
 }
 function bayCenter(env,b){const q=datum(b,env);return {x:q.x,z:q.z-(env.layout?.build?env.space.z:env.basis.z)};}
 function grounded(b,env){
   if(!b.lift||!['main','wing'].includes(b.zone))return false;
   return mounted(env.model,b.id)?.role==='sub'||!!mounted(env.model,C.above.get(b.id)?.id);
 }
 // Recife's front wave rises in front of both outer mounts. The risers travel with the stage.
 const rise=(b,s)=>b.zone==='decor'&&s?.tier===4?1.04:0;
 function risers(space,mounts,draft){
   if(space?.tier!==4)return 0;
   let mask=0;
   for(const row of draft?Object.values(draft.placed):mounts||[]){
     if(row.bay==='decor-e')mask|=1;
     if(row.bay==='decor-d')mask|=2;
   }
   return mask;
 }
 const lift=(b,env)=>['booth','decor'].includes(b.zone)?(env.space?.deckY??.8)+rise(b,env.space):grounded(b,env)?0:b.lift||0;
 function active(b,env){
  if(b.tier&&b.tier>(env.space?.tier??0)||b.parent&&!mounted(env.model,b.parent))return false;
  if(b.parent){
    const lower=mounted(env.model,b.parent);
    if(!lower)return false;
    if(!mounted(env.model,b.id)&&(lower.role==='monitor'||lower.sku==='aresta6'))return false;
    const root=C.bv.get(b.root);
    if(root.tier>(env.space?.tier??0))return false;
  }
  if(b.zone==='join')return !!mounted(env.model,b.id);
  if(['main','wing'].includes(b.zone)&&mounted(env.model,joinCells(b.k<0?'e':'d').floor))return false;
  return true;
 }
 const base=(b,dx=0,dz=0,turn=0,dy=0)=>({bay:b,dx,dz,turn,dy,on:false});
 // A flanged mounting plate is part of a sub when supporting a mid/top.
 // It adds 3 cm and a maximum of 5.5 cm on each side. It never supports a sub.
 const isHorn=u=>u&&['anel','foton','rubi-medio','rubi-grande','rubi-agudo','cobre','ion'].includes(u.sku);
 function flange(parent,unit){
   if(!parent||!unit)return null;
   const adaptor=parent.unit.role==='sub'&&['top','mid','array'].includes(unit.role);
   // Open horns rest in a cradle. The rear uprights carry the next shelf.
   if(!adaptor&&!isHorn(parent.unit)&&!isHorn(unit))return null;
   const [lo,hi]=parent.m.bounds,lip=adaptor?.055:0;
   const mx=(lo[0]+hi[0])*.5,mz=(lo[2]+hi[2])*.5,yaw=parent.p.yaw;
   return {w:hi[0]-lo[0]+lip*2,d:hi[2]-lo[2]+lip*2,h:adaptor?.03:.018,yaw,lip,
     x:parent.p.x+mx*Math.cos(yaw)+mz*Math.sin(yaw),z:parent.p.z+mz*Math.cos(yaw)-mx*Math.sin(yaw)};
 }
 // A deck is level even when the terrain under its corners is not.
 const deckBay=b=>b.zone==='booth'||b.zone==='decor';
 const baseY=(b,env,p)=>deckBay(b)?env.basis.stage.y:env.floor(p.x,p.z);
 function pose(rec,env,unit){
  const b=C.bv.get(rec.bay),f=env.basis;
  if(b.parent){
    const g=support(b,env);if(!g)fail('Instale a caixa de apoio primeiro.');
    const cabinet=unit||mounted(env.model,b.id),plate=flange(g,cabinet);
    const yaw=angle(g.p.yaw+rec.turn*Math.PI/180);
    // Several native horns use an acoustic origin at the throat. Align actual
    // footprint centres, not artwork origins, to prevent overhang on one side.
    const offset=(m,a)=>{
      if(!m)return [0,0];
      const [lo,hi]=m.bounds,u=(lo[0]+hi[0])*.5,v=(lo[2]+hi[2])*.5;
      return [u*Math.cos(a)+v*Math.sin(a),v*Math.cos(a)-u*Math.sin(a)];
    };
    const p=offset(g.m,g.p.yaw),q=offset(cabinet?env.lib.get(cabinet.key):null,yaw);
    return {x:g.p.x+p[0]-q[0],z:g.p.z+p[1]-q[1],y:g.topY+(plate?.h||0),yaw};
  }
  const q=bayCenter(env,b);
  const p=horizontal(f,q.x+rec.dx*b.dx/100,q.z+rec.dz*b.dz/100);
  return {x:p.x,y:baseY(b,env,p)+lift(b,env)+(deckBay(b)||grounded(b,env)?0:rec.dy||0)/1000,z:p.z,yaw:angle(f.yaw+((b.heading||0)+rec.turn)*Math.PI/180)};
 }
 const bandHeight=(b,env)=>b.lift&&!grounded(b,env)&&!['booth','decor'].includes(b.zone)?[-150,280]:[0,0];
 function inverse(b,p,env,{clamp=false}={}){
  if(b.parent){const g=support(b,env);if(!g)fail('Instale a caixa de apoio primeiro.');if(![p.x,p.y,p.z,p.yaw].every(Number.isFinite))fail('Use coordenadas numéricas.');return base(b.id,0,0,cap(Math.round(angle(p.yaw-g.p.yaw)*180/Math.PI),-10,10));}
  const f=env.basis,r=relative(f,p.x,p.z),q=bayCenter(env,b), yc=bandHeight(b,env);
  if(![p.x,p.y,p.z,p.yaw].every(Number.isFinite))fail('Use coordenadas numéricas.');
  const x=Math.round((r.x-q.x)/b.dx*100),z=Math.round((r.z-q.z)/b.dz*100);
  const a=Math.round(angle(p.yaw-f.yaw-(b.heading||0)*Math.PI/180)*180/Math.PI);
  const dy=Math.round((p.y-baseY(b,env,p)-lift(b,env))*1000);
  if(!clamp&&!(whole(x,-100,100)&&whole(z,-100,100)&&whole(a,-180,180)&&whole(dy,yc[0],yc[1])))fail('Pose fora dos limites deste encaixe.');
  return base(b.id,cap(x,-100,100),cap(z,-100,100),cap(a,-180,180),cap(dy,...yc));
 }
 function shot(unit,rec,env){
  const shown=C.display(unit,env.model?.state),m=item(env.lib,shown.key), b=C.bv.get(rec.bay),p=pose(rec,env,unit),scale=C.mountScale(b,shown);
  if(!m?.bounds)fail('O modelo original não está disponível.');
  const box=m.bounds.map(q=>q.map(n=>n*scale)),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const corners=[[0,0],[0,1],[1,1],[1,0]].map(([i,j])=>({x:p.x+box[i][0]*c+box[j][2]*s,z:p.z+box[j][2]*c-box[i][0]*s}));
  return {unit,key:shown.key,rec,m,b,p,scale,corners,baseY:p.y,topY:p.y+box[1][1]-box[0][1],pivotY:p.y-box[0][1]};
 }
 function overlap(a,b,gap=.008){
  if(a.topY<=b.baseY+gap||b.topY<=a.baseY+gap)return false;
  const axes=[a.corners,b.corners].flatMap(cs=>[0,1].map(i=>{const A=cs[i],B=cs[i+1],l=Math.hypot(B.x-A.x,B.z-A.z);return [(B.x-A.x)/l,(B.z-A.z)/l];}));
  return axes.every(([x,z])=>{
   const L=a.corners.map(p=>p.x*x+p.z*z),R=b.corners.map(p=>p.x*x+p.z*z);
   return !(Math.max(...L)<=Math.min(...R)+gap||Math.max(...R)<=Math.min(...L)+gap);
  });
 }
 function fit(unit,rec,env,{legacy=false}={}){
  if(!C.canFit(C.display(unit,env.model?.state),rec,env.lib))fail('Modelo ou ângulo não cabe neste encaixe.');
  const g=shot(unit,rec,env);
  if(!active(g.b,env))fail(['main','wing','join','join-top'].includes(g.b.zone)?'Este encaixe não está disponível nesta montagem.':'Esse ponto requer um palco maior.');
  if(g.b.zone==='join'&&rec.dy)fail('A base da torre precisa ficar apoiada no chão.');
  if(g.b.parent){
   const parent=support(g.b,env);
   const cap=C.stages[env.space?.tier??0],units={sub:0,mid:1,top:1,array:1,high:2};
   if(!parent||rec.dy)fail('O andar de baixo está vazio.');
   if(!legacy&&(units[unit.role]<units[parent.unit.role]||parent.unit.role==='monitor'||parent.unit.sku==='aresta6'))
     fail(unit.role==='sub'?'O grave precisa de outro sub ou do piso.':'Use o agudo no topo da torre.');
   g.plate=flange(parent,unit);
   if(!enclosed(g,parent,g.plate?.lip?-.0551:-.0006)){
     const size=m=>[0,2].map(i=>Math.round(100*(m.bounds[1][i]-m.bounds[0][i]))).join(' × ');
     const dims=g.plate?[g.plate.w,g.plate.d].map(v=>Math.round(v*100)).join(' × '):size(parent.m);
     fail('Apoio de '+dims+' cm. A peça tem '+size(g.m)+' cm'+(rec.turn?' e está girada.':'.'));
   }
   if(g.topY-env.floor(g.p.x,g.p.z)>cap.height+.0005&&(!legacy||g.b.level>3))
     fail('A torre passa de '+cap.height.toLocaleString('pt-BR')+' m. Use uma peça mais baixa.');
   if(!legacy&&env.blocked?.(g))fail('A torre encosta numa estrutura.');
   return g;
  }
  if(deckBay(g.b)){
   if(!legacy&&rec.dy)fail('A peça deve apoiar no piso do palco.');
   const a=bayCenter(env,g.b),extent=g.b.zone==='booth'?.605:.62;
   if(g.corners.some(p=>{
     const r=relative(env.basis,p.x,p.z);
     return Math.abs(r.x-a.x)>extent||Math.abs(r.z-a.z)>extent;
   }))fail('Aproxime a peça do centro do encaixe.');
   return g;
  }
  if(legacy&&g.b.zone!=='join')return g;
  const local=g.corners.map(p=>relative(env.basis,p.x,p.z)),bq=bayCenter(env,g.b);
  // Envelope grows only by the calibrated mount travel, not by the speaker's size.
  if(local.some(p=>Math.abs(p.x-bq.x)>g.b.w/2+g.b.dx+.001||Math.abs(p.z-bq.z)>g.b.d/2+g.b.dz+.001))
    fail('A posição ocupa uma passagem.');
  const flo=g.corners.map(p=>env.floor(p.x,p.z));
  if(!flo.every(Number.isFinite)||Math.max(...flo)-Math.min(...flo)>.15)fail('Terreno irregular para este encaixe.');
  if(!g.b.lift&&g.baseY<Math.max(...flo)-.09)fail('A caixa entraria no chão; suba a base ou mova a posição.');
  if(!g.b.lift&&g.baseY>Math.min(...flo)+.28)fail('Altura sem apoio neste ponto.');
  if(env.blocked?.(g))fail('A montagem encosta em estrutura ou ocupa rota de passagem.');
  return g;
 }
 function fits(unit,rec,env){try{fit(unit,rec,env);return true;}catch(_){return false;}}
 function unlink(state,id){
  const other=state.links[id];
  if(other){delete state.links[id];delete state.links[other];}
 }
 function pairRecords(rec,other,env){
  if(C.bv.get(rec.bay)?.parent){const b=C.bv.get(other);if(!b?.parent||!linkedSlots(rec.bay,other))fail('O ponto não tem apoio espelhado.');return [base(rec.bay,0,0,rec.turn),base(other,0,0,-rec.turn)];}
  const a=pose(rec,env), mirror=reflection(env.basis,a), b=C.bv.get(other), first=C.bv.get(rec.bay);
  if(!b||!linkedSlots(first.id,b.id))fail('O ponto não tem encaixe oposto.');
  // Ground stacks share the stage axis, never a forced absolute Y. Each plinth
  // sits on its own patch of terrain even if the mesh slopes across the stage.
  const adjustable=bay=>bandHeight(bay,env)[1]>0;
  if(!adjustable(first)||!adjustable(b)){
    const fitFloor=(pt,bay)=>inverse(bay,{...pt,y:baseY(bay,env,pt)+lift(bay,env)},env);
    return [fitFloor(a,first),fitFloor(mirror,b)];
  }
  // Keep the same world Y across the plane for stands. If the second floor is higher,
  // lift both bases to the higher supported datum; never sink or stretch a box.
  const min=env.floor(mirror.x,mirror.z)+lift(b,env)+bandHeight(b,env)[0]/1000;
  const height=Math.max(a.y,min+0.0001);
  const left=inverse(first,{...a,y:height},env);
  const right=inverse(b,{...mirror,y:height},env);
  return [left,right];
 }
 const linkedRecord=(rec,other,env)=>pairRecords(rec,other,env)[1];
 function mount(model,proposals,env,{link=null,projectId=null}={}){
  const state=clone(model.state), edit=new Set();
  if(!Array.isArray(proposals)||!proposals.length||proposals.length>C.MAX)fail('Sem unidades para instalar.');
  for(const [id,rec]of proposals){
   const u=ownId(model,id);
   if(!u||edit.has(id))fail('Uma unidade não está no depósito.');
   edit.add(id);unlink(state,id);
   const prior=model.state.placed[id];
   state.placed[id]={...rec,on:prior?.on===true,...(prior?.gain?{gain:prior.gain}:{})};
  }
  checkJoins(state.placed);
  if(link){
   const [id,other]=link;
   if(edit.size!==2||!edit.has(id)||!edit.has(other)||ownId(model,id)?.sku!==ownId(model,other)?.sku||
       !linkedSlots(state.placed[id].bay,state.placed[other].bay))fail('O par precisa de duas caixas iguais e dois encaixes opostos.');
   state.links[id]=other;state.links[other]=id;
  }
  env=withModel(env,{...model,state});
  const changedBay=new Set([...edit].flatMap(id=>[state.placed[id]?.bay,model.state.placed[id]?.bay]));
  const changedRoots=new Set([...changedBay].map(C.rootOf));
  const moved=b=>!!b&&changedRoots.has(C.rootOf(b.id));
  const slots=new Map(), envelopes=[];
  for(const [id,rec]of Object.entries(state.placed)){
   if(slots.has(rec.bay))fail('Já existe uma peça neste encaixe.');
   slots.set(rec.bay,id);
   if(grounded(C.bv.get(rec.bay),env))rec.dy=0;
   envelopes.push([id,fit(ownId(model,id),rec,env,{legacy:!moved(C.bv.get(rec.bay))})]);
  }
  for(let i=0;i<envelopes.length;i++)for(let j=i+1;j<envelopes.length;j++){
   const [a,A]=envelopes[i],[b,B]=envelopes[j];
   if((moved(A.b)||moved(B.b))&&overlap(A,B))fail('Duas unidades se interceptam.');
  }
  if(projectId)assignGroup(state,projectId,proposals.map(x=>x[0]));
  return state;
 }
 // One atomic mount keeps the native unit identities, power commands and
 // ledger receipts. Shelf is centered at the real top of the lower cabinet.
 function mergePair(model,k,env,{reverse=false}={}){
  if(!['e','d'].includes(k))fail('Escolha o lado da torre.');
  const {main,ala,floor,top}=joinCells(k);
  if(mounted(model,floor))fail('Este lado já tem uma torre.');
  const a=mounted(model,main),c=mounted(model,ala);
  if([main,ala].some(b=>mounted(model,C.above.get(b)?.id)))fail('Há outra caixa sobre uma destas bases.');
  if(!a||!c)fail('Coloque uma caixa no PA e outra no reforço deste lado primeiro.');
  let error;
  for(const [lower,upper] of reverse?[[c,a],[a,c]]:[[a,c],[c,a]]){
   try{return mount(model,[[lower.id,base(floor)],[upper.id,base(top)]],env);}
   catch(e){error??=e;}
  }
  throw error;
 }
 function splitPair(model,k,env){
  if(!['e','d'].includes(k))fail('Escolha o lado da torre.');
  const {main,ala,floor,top}=joinCells(k);
  const a=mounted(model,floor),c=mounted(model,top);
  if(mounted(model,C.above.get(top)?.id))fail('Guarde as vias acima da segunda antes de separar.');
  if(!a)fail('Não há torre neste lado.');
  let error;
  for(const [lower,upper] of [[a,c],[c,a]]){
   try{return mount(model,[lower&&[lower.id,base(main)],upper&&[upper.id,base(ala)]].filter(Boolean),env);}
   catch(e){error??=e;}
  }
  throw error;
 }
 function assignGroup(state,id,ids){
  if(!byProject.has(id)||ids.length!==byProject.get(id).parts.length||new Set(ids).size!==ids.length)fail('Seleção incompleta de projeto.');
  // Recommendations can reuse the same pair.
  for(const [key,assigned] of Object.entries(state.groups))if(assigned.some(uid=>ids.includes(uid)))delete state.groups[key];
  state.groups[id]=ids.slice();
 }
 function drop(model,id,swap=false){
  const state=clone(model.state);
  if(!ownId(model,id))fail('Peça não pertence a esta campanha.');
  const bay=state.placed[id]?.bay;
  if(!swap&&bay&&Object.values(state.placed).some(r=>C.bv.get(r.bay)?.parent===bay))fail('Retire primeiro as caixas acima desta base.');
  unlink(state,id);delete state.placed[id];
  for(const [k,a] of Object.entries(state.groups))if(a.includes(id))delete state.groups[k];
  return state;
 }
 function limits(b,rec,env){
  if(b.parent){const p=pose(rec,env),g=support(b,env);return {x:[p.x,p.x],y:[p.y,p.y],z:[p.z,p.z],yaw:[angle(g.p.yaw-Math.PI/18),angle(g.p.yaw+Math.PI/18)]};}
  const f=env.basis,q=bayCenter(env,b),p=pose(rec,env),rng=bandHeight(b,env);
  const points=[-1,1].flatMap(i=>[-1,1].map(j=>horizontal(f,q.x+i*b.dx,q.z+j*b.dz)));
  return {x:[Math.min(...points.map(q=>q.x)),Math.max(...points.map(q=>q.x))],
   z:[Math.min(...points.map(q=>q.z)),Math.max(...points.map(q=>q.z))],
   y:rng.map(v=>p.y+((v-(deckBay(b)?0:rec.dy||0))/1000)),yaw:[-Math.PI,Math.PI]};
 }
 function peers(model,id,rec,env){
  const u=ownId(model,id),mirror=mirrors[rec?.bay];if(!u||!mirror)return [];
  try{fit(u,linkedRecord(rec,mirror,env),env);}catch(_){return [];}
  return model.own.filter(v=>v.id!==id&&v.sku===u.sku&&(!model.state.placed[v.id]||model.state.placed[v.id].bay===mirror)&&
    (!pairsFor(model,v.id)||pairsFor(model,v.id)===id)).map(v=>({id:v.id,sku:v.sku,slotId:model.state.placed[v.id]?.bay||null,
    label:(env.lib.get(C.display(v,model.state).key)?.name||v.sku)+' · '+v.id.slice(-5)}));
 }
 function project(id,model,env,prior){
  const def=byProject.get(id);if(!def)return null;
  const chosen=new Set();
  const rows=def.parts.map(([sku,bay],i)=>{
   const partId=id+':'+(i+1),u=C.bySku.get(sku),p=prior?.parts.find(a=>a.id===partId), match=a=>a?.sku===sku&&!chosen.has(a.id);
   const known=model.state.groups[id]?.[i], found=[ownId(model,known),ownId(model,p?.ownedId),
    ...model.own.filter(o=>model.state.placed[o.id]?.bay===bay),...model.own.filter(o=>!model.state.placed[o.id])].find(match);
   if(found)chosen.add(found.id);
   const existing=found&&model.state.placed[found.id],rec=p?.rec?{...p.rec}:existing?{...existing}:base(bay);
   return {id:partId,sku,key:u.key,name:env.lib.get(u.key)?.name||sku,price:u.price,watts:u.watts,rep:u.rep,rec,ownedId:found?.id||null};
  });
  const mirrors={};
  for(const [i,r] of rows.entries()){
   const other=rows.find(v=>v.id!==r.id&&v.sku===r.sku&&linkedSlots(r.rec.bay,v.rec.bay)&&
     (prior?.mirrors?prior.mirrors[r.id]===v.id:model.state.links[r.ownedId]===v.ownedId&&v.ownedId));
   if(other)mirrors[r.id]=other.id;
  }
  return {id,name:def.name,parts:rows,activeId:prior?.activeId||rows[0].id,mirrors};
 }
 function projectTarget(d,model,env,{allowMissing=false}={}){
  const p=project(d.id,model,env,d);
  // Synthetic IDs exist in RAM only to validate a purchasable complete arrangement; they never enter the ledger or mapping.
  const virtual={own:model.own.slice(),state:model.state};
  const proposals=p.parts.map((r,i)=>{
   if(!r.ownedId&&!allowMissing)fail('Compre as peças em falta antes de instalar.');
   const uid=r.ownedId||C.unitsId(r.sku,'preview'+String(i).padStart(3,'0'));
   if(!r.ownedId)virtual.own.push({...C.bySku.get(r.sku),id:uid,paid:0});
   return [uid,r.rec];
  });
  return {p,model:virtual,state:mount(virtual,proposals,env,{projectId:allowMissing?null:d.id,
     link:null}),proposals};
 }
 function mapRows(source,model,env){
  checkJoins(model.state.placed);
  env=withModel(env,model);
  const out=C.strip(source), ids=[], rows=[];
  const start=out.added.reduce((a,r)=>Math.max(a,Number(r.id.slice(8))||0),Math.max(out.serial,5));
  if(start+Object.keys(model.state.placed).length>Number.MAX_SAFE_INTEGER||out.added.length+Object.keys(model.state.placed).length>160)
    fail('Limite de montagem nativa.');
  let serial=start;
  for(const u of model.own){
   const rec=model.state.placed[u.id];if(!rec)continue;
   const g=fit(u,rec,env,{legacy:true}), b=relative(env.basis,g.p.x,g.p.z), id='mapping:'+(++serial);
   const enabled=u.watts>0&&rec.on&&!model.state.off[u.circuit], spec=g.m;
   ids.push([u.id,id]);rows.push({...u,key:g.key,...g.p,heading:g.p.yaw,lift:g.p.y-env.floor(g.p.x,g.p.z),scale:g.scale,spec,enabled});
   out.added.push({id,key:g.key,x:g.p.x,y:g.pivotY,z:g.p.z});
   out.patches[id]={customName:C.marker+u.id,heading:g.p.yaw,scale:g.scale,enabled,
    ...(u.watts?{stage:'stage1',band:spec.defaultBand,stereo:u.circuit==='grave'||u.circuit==='monitor'?'mono':b.x<0?'left':'right',level:rec.gain??(u.role==='monitor'?48:92)}:{})};
  }
  out.serial=serial;
  return {profile:out,idMap:ids,rows};
 }
 function previewRow(uid,unit,rec,env){
  const g=shot(unit,rec,env);
  return {id:'rave:workbench:'+uid,key:g.key,x:g.p.x,y:g.pivotY,z:g.p.z,heading:g.p.yaw,scale:g.scale,
    stage:'none',bounds:g.m.bounds,animation:'off',tint:[.72,1.40,1.38]};
 }
 return Object.freeze({active,mounted,grounded,flange,isHorn,support,datum,lift,rise,risers,step,templates,projects,byProject,inspect,frame,relative,horizontal,reflection,mirrors,side,base,pose,inverse,shot,overlap,
  fit,fits,mount,mergePair,splitPair,drop,unlink,pairRecords,linkedRecord,limits,peers,project,projectTarget,assignGroup,mapRows,previewRow});
});
