/* R30 • Film Maker. Slot-owned projects and flight completion.
 * The host owns the lease, balances, price, map transition and final save. */
(function(root){
  'use strict';
  const core=root.PVT_VIDEO_CORE;
  if(!core)throw Error('Carregue o núcleo de câmera do Taiskar.');
  const kind='office-film',id='film-maker-v1',map='map-rave-primeira-noite';
  const catalog=Object.freeze([
    {id,kind,name:'Maré',shell:'218797',rim:'93f4e0',led:'42ffe2',trim:'racing',finish:'Ciano · faixa turquesa'},
    {id:'film-maker-coral-v1',kind:'office-film-coral',name:'Coral',shell:'f25e39',rim:'ffc966',led:'ffac24',trim:'fins',finish:'Laranja · aletas e luz âmbar'},
    {id:'film-maker-lua-v1',kind:'office-film-lua',name:'Lua',shell:'8151c7',rim:'d8beff',led:'cd81ff',trim:'arches',finish:'Violeta · arcos e luz lilás'}
  ].map(Object.freeze));
  const find=id=>catalog.find(d=>d.id===id),modes=['mouse','numpad'],positive=x=>Number.isSafeInteger(x)&&x>0;
  function assert(value,message){if(!value)throw Error(message);}
  function scope(c){
    assert(/^(rave|festival):(base|[a-f0-9]{16})$/.test(c.slot)&&(c.map===map||!!root.PVT_RAVE_STANDARD_WORLDS?.byId(c.map))&&
      /^[a-zA-Z0-9_-]{1,24}$/.test(c.campaign)&&typeof c.campaign==='string','Partida ou mapa incompatível.');
    return {slot:c.slot,map:c.map,campaign:c.campaign};
  }
  const same=(a,b)=>a.slot===b.slot&&a.map===b.map&&a.campaign===b.campaign;
  function inventory(ledger){
    const charges=ledger.receipts().filter(r=>r.type==='charge'&&catalog.some(d=>d.kind===r.kind));
    return charges.map(row=>{
      const d=find(row.id);
      assert(d&&row.kind===d.kind&&positive(-row.amount)&&ledger.paid(d.kind,-row.amount,d.id),'Confira o recibo do drone.');
      return d.id;
    });
  }
  const MAX_PROJECTS=16,MAX_TITLE=42,MAX_TOTAL_POINTS=512;
  const defaultProject=()=>({id:'p0',name:'Projeto 1',completed:false,points:[]});
  const pointLimit='Limite de 512 pontos somando os projetos. Remova um ponto para continuar.';
  const totalPoints=list=>list.reduce((n,p)=>n+p.points.length,0);
  const titleKey=s=>s.normalize('NFC').toLocaleLowerCase('pt-BR');
  function validTitle(value){
    return typeof value==='string'&&value.length>0&&value.length<=MAX_TITLE&&value.trim()===value&&!/[\u0000-\u001f\u007f]/.test(value);
  }
  function readPoints(points){
    assert(Array.isArray(points)&&points.length<=core.MAX_POINTS,'Trajeto inválido. O original foi preservado.');
    return Array.from(points,p=>{
      assert(Array.isArray(p?.position)&&[0,1,2].every(i=>Number.isFinite(p.position[i])),'Ponto inválido.');
      return core.pose(p);
    });
  }
  function read(c,ledger,value,library){
    const source=scope(c),owned=inventory(ledger);
    if(value===undefined){assert(!owned.length&&library===undefined,'Trajeto ausente. Confira a partida.');return null;}
    assert(value?.v===1&&same(value,source),'Trajeto de outra partida. O original foi preservado.');
    assert(owned.includes(value.active),'Confira o drone selecionado e o recibo.');
    const {revision,seen,mode,active}=value;
    assert(Number.isSafeInteger(revision)&&Number.isSafeInteger(seen)&&seen>=0&&seen<=revision&&modes.includes(mode),
      'Trajeto inválido. O original foi preservado.');
    const header={...source,active,revision,seen,mode};
    const points=readPoints(value.points),completed=revision>0&&seen===revision;
    assert(!points.length||revision>0,'Trajeto inválido. O original foi preservado.');
    // The classic cut stays V1. Reading a pre-library slot makes no write.
    if(library===undefined){
      const project={...defaultProject(),points,completed};
      return {...header,projectId:project.id,projects:[project],points};
    }
    const ids=new Set(),titles=new Set();
    assert(library?.v===1&&same(library,source)&&Number.isSafeInteger(library.revision)&&library.revision>=0&&library.revision<=revision&&
      Array.isArray(library.projects)&&library.projects.length<=MAX_PROJECTS,'Lista de projetos inválida. O original foi preservado.');
    const projects=Array.from(library.projects,p=>{
      assert(typeof p?.id==='string'&&/^p(?:0|[1-9][0-9]{0,15})$/.test(p.id)&&Number(p.id.slice(1))<=library.revision&&
        !ids.has(p.id)&&validTitle(p.name)&&!titles.has(titleKey(p.name))&&typeof p.completed==='boolean',
        'Projeto inválido. O original foi preservado.');
      ids.add(p.id);titles.add(titleKey(p.name));
      const points=readPoints(p.points);
      assert(!p.completed||points.length>1,'Projeto concluído sem cenas. O original foi preservado.');
      return {id:p.id,name:p.name,completed:p.completed,points};
    });
    let project=projects.find(p=>p.id===library.projectId);
    assert(project||!projects.length&&library.projectId===null,'Seleção de projetos inválida. O original foi preservado.');
    if(library.revision===revision){
      assert(project?(!project.completed||completed)&&JSON.stringify(project.points)===JSON.stringify(points):
        !points.length&&!completed,'Trajeto ativo não confere. O original foi preservado.');
    }else if(!project&&points.length){
      // A previous build can record again after the library was emptied.
      project={id:'p'+revision,name:'Projeto recuperado',completed:false,points:[]};
      projects.push(project);
    }
    // An older build may edit or finish the one selected cut. Do not truncate
    // either that cut or its siblings, even above the new total capture cap.
    if(project){project.points=points;project.completed=completed;}
    return {...header,projectId:project?.id??null,projects,points:project?.points??[]};
  }
  function serialize(film){
    const {slot,map,campaign,revision,seen,mode,active,points,projectId,projects}=film;
    const scope={slot,map,campaign,revision};
    return {film:{v:1,...scope,seen,mode,active,points},filmProjects:{v:1,...scope,projectId,projects}};
  }
  function advance(film){
    assert(positive(film.revision+1),'Limite de revisões atingido.');
    film.revision++;
    const p=film.projects.find(x=>x.id===film.projectId);
    film.points=p?.points??[];
    if(p?.completed)film.seen=film.revision; // switching or renaming a completed cut is not a new show
  }
  function named(list,value,except){
    const name=typeof value==='string'?value.trim().normalize('NFC'):'';
    assert(validTitle(name),'Use um nome de até '+MAX_TITLE+' caracteres.');
    assert(!list.some(p=>p.id!==except&&titleKey(p.name)===titleKey(name)),'Já existe um projeto com esse nome.');
    return name;
  }
  function scene(points){
    return core.scene({id:'scene-rave',name:'Minha festa',curve:'smooth',loop:false,
      points:points.map((p,i)=>({...core.pose(p),time:i*5}))});
  }
  const edits=new Set(['capture','remove','move']);
  // Execute on a *draft* ledger under the R14 lock. The original must never
  // receive a partial debit. Event and seen marker belong to the same commit.
  function prepare(c,ledger,value,op,library){
    const source=scope(c),prior=read(c,ledger,value,library);
    assert(same(op,source)&&op.revision===(prior?.revision??null),'O trajeto mudou. Reabra o drone.');
    assert(c.writable&&!c.frozen&&!c.closed&&!c.busy,'Aguarde a partida.');
    assert(c.tier>=2&&c.dock,'Instale a Central no Terraço.');
    if(op.type==='buy'){
      assert(c.local,'Use o computador da Central.');
      const d=find(op.drone);
      assert(d,'Escolha um drone.');
      if(inventory(ledger).includes(d.id))return {film:prior,unchanged:true};
      const q=c.quote?.[d.id];
      assert(q?.allowed===true&&positive(q.price)&&q.price===op.price&&
        Number.isSafeInteger(q.reserve)&&q.reserve>=0,'Atualize a oferta da Central.');
      assert((ledger.availableCash?.()??ledger.snapshot().cash)-q.price>=q.reserve,'Preserve a reserva indicada pela Central.');
      assert(ledger.charge(d.kind,q.price,d.id).ok,'A compra não foi confirmada.');
      const project=defaultProject();
      return {film:prior?{...prior,active:d.id}:{...source,active:d.id,revision:0,seen:0,mode:'mouse',projectId:project.id,projects:[project],points:project.points}};
    }
    assert(prior,'Compre o Film Maker na Central.');
    const a=prior.points,i=op.index,activeProject=prior.projects.find(p=>p.id===prior.projectId);
    const project=()=>{
      const found=prior.projects.find(p=>p.id===op.projectId);
      assert(found,'Selecione um projeto salvo.');
      return found;
    };
    if(op.type==='equip'){
      assert(c.local&&inventory(ledger).includes(op.drone),'Selecione um drone adquirido na Central.');
      if(prior.active===op.drone)return {film:prior,unchanged:true};
      prior.active=op.drone;
    }else if(op.type==='mode'){
      assert(modes.includes(op.mode),'Escolha mouse ou teclado numérico.');
      if(prior.mode===op.mode)return {film:prior,unchanged:true};
      prior.mode=op.mode;
    }else if(op.type==='project-create'){
      assert(prior.projects.length<MAX_PROJECTS,'Limite de '+MAX_PROJECTS+' projetos nesta partida.');
      const created={id:'p'+(prior.revision+1),name:named(prior.projects,op.name),completed:false,points:[]};
      prior.projects.push(created);prior.projectId=created.id;advance(prior);
    }else if(op.type==='project-open'){
      const target=project();
      if(prior.projectId===target.id)return {film:prior,unchanged:true};
      prior.projectId=target.id;advance(prior);
    }else if(op.type==='project-rename'){
      const target=project(),name=named(prior.projects,op.name,target.id);
      if(target.name===name)return {film:prior,unchanged:true};
      target.name=name;advance(prior);
    }else if(op.type==='project-delete'){
      const target=project();
      assert(op.confirmed===true,'Confirme qual projeto deseja excluir.');
      prior.projects=prior.projects.filter(p=>p.id!==target.id);
      if(prior.projectId===target.id)prior.projectId=prior.projects[0]?.id??null;
      advance(prior);
    }else if(edits.has(op.type)){
      assert(activeProject,'Crie ou abra um projeto.');
      if(op.type==='capture'){
        assert(a.length<core.MAX_POINTS,'Limite de 96 pontos. Remova um ponto para gravar outro.');
        assert(totalPoints(prior.projects)<MAX_TOTAL_POINTS,pointLimit);
        const p=core.pose(op.pose);
        assert(c.free(p.position),'Escolha um ponto livre dentro do terreno.');
        a.push(p);
      }else{
        assert(Number.isInteger(i)&&i>=0&&i<a.length,'Selecione um ponto.');
        if(op.type==='remove')a.splice(i,1);
        else {
          assert(Number.isInteger(op.to)&&op.to>=0&&op.to<a.length,'Posição inválida.');
          if(i===op.to)return {film:prior,unchanged:true};
          a.splice(op.to,0,a.splice(i,1)[0]);
        }
      }
      activeProject.completed=false;advance(prior);
    }else if(op.type==='complete'){
      const durationMs=(a.length-1)*5000;
      assert(a.length>1&&durationMs===op.elapsedMs&&a.every(p=>c.free(p.position))&&
        a.some(p=>p.position.some((v,i)=>v!==a[0].position[i])),'Cena sem deslocamento válido.');
      if(prior.seen===prior.revision)return {film:prior,unchanged:true};
      const event=Object.freeze({type:'film.completed/1',...source,revision:prior.revision,
        key:[source.map,source.slot,source.campaign,'film',prior.revision].join('/'),
        receipt:prior.active,points:a.length,durationMs});
      activeProject.completed=true;prior.seen=prior.revision;
      return {film:prior,event};
    }else throw Error('Ação indisponível.');
    return {film:prior};
  }
  root.PVT_RAVE_FILM_RECORD=Object.freeze({scope,same,kind,id,map,read,scene,prepare,serialize,assert,catalog,find,inventory,MAX_PROJECTS,MAX_TITLE,MAX_TOTAL_POINTS,totalPoints});
})(globalThis);
