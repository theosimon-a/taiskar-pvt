/* R30 • One physical drone. The player's director supplies all timestamps.
 * No RAF, global input listeners, session ownership, storage, or audio player. */
(function(root){
  'use strict';
  const C=root.PVT_VIDEO_CORE,R=root.PVT_RAVE_FILM_RECORD;
  const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const samePoint=(a,b)=>distance(a,b)<.00001;
  const allowed=new Set(['KeyW','KeyA','KeyS','KeyD','KeyR','Space','ShiftLeft','ShiftRight',
    'Numpad8','Numpad4','Numpad6','Numpad5','KeyP','KeyV','Escape']);
  function create(io){
    const keys=new Set(),ctx=io.context;
    let mode='dock',owns=false,external=false,selection=-1,pose=null,route=null;
    let elapsed=0,duration=0,leg=null,home=null,timeMs=-Infinity,draw=null;
    let blocked=false,source=null,revision=0,signal='',lastEvent=null,rotor=0,idleBob=0;
    const status=()=>({mode,owns,external,selection,elapsed,duration,signal,revision,rotor,idleBob,
      pose:pose&&C.pose(pose),event:lastEvent,visible:!!pose&&(!owns||external||mode==='return')});
    const tell=msg=>{signal=msg;io.notice?.(msg);};
    const release=()=>{
      keys.clear();if(owns)io.claim(false);owns=false;
      external=false;route=null;leg=null;draw=null;blocked=true;
    };
    function dock(c){
      release();mode='dock';rotor=0;pose=c.film&&c.dock?C.pose(c.dock):null;
      selection=-1;home=null;source=null;duration=elapsed=0;
    }
    function commit(c,operation){
      const op={...R.scope(c),revision:c.film?.revision??null,...operation};
      const result=io.commit(op);
      R.assert(result?.film,'A gravação falhou. O último trajeto salvo continua disponível.');
      revision=result.film.revision;
      return result;
    }
    function attempt(fn){
      try{return fn()!==false;}catch(error){tell(error.message);return false;}
    }
    function valid(c){
      return !!(c.writable&&!c.closed&&!c.frozen&&!c.busy&&c.dock&&c.tier>=2);
    }
    function buy(price,drone=R.id){
      return attempt(()=>{
        const c=ctx();
        R.assert(mode==='dock'&&!owns&&valid(c)&&c.local,'Use a Central no Terraço.');
        if(c.owned?.includes(drone)){tell('Este drone já é seu.');return;}
        const result=commit(c,{type:'buy',price,drone});
        if(result.film)dock(ctx());
        tell('Drone disponível na Produção.');
      });
    }
    function equip(drone){
      return attempt(()=>{
        const c=ctx();
        R.assert(mode==='dock'&&!owns&&valid(c)&&c.local,'Aguarde o retorno à Central.');
        commit(c,{type:'equip',drone});
        dock(ctx());tell(R.find(drone).name+' selecionado');
      });
    }
    function click(target){
      return attempt(()=>{
        const c=ctx();
        if(target!=='film-maker-drone'||mode!=='dock'||!valid(c)||!c.film||!(c.nearDrone??c.local)||!c.canPilot)return false;
        R.assert(c.free(c.dock.position),'Libere a plataforma do drone.');
        const selected=R.scope(c);
        R.assert(io.claim(true)===true,'Feche o menu para pilotar.');
        owns=true;keys.clear();source=selected;mode='edit';pose=C.pose(c.dock);revision=c.film.revision;
        selection=c.film.points.length-1;elapsed=duration=0;blocked=true;lastEvent=null;
        tell(c.film.points.length?'Trajeto recuperado.':c.film.projectId?'Enquadre a festa e pressione P.':'Crie um projeto em Projetos.');
      });
    }
    function edit(type,data={}){
      return attempt(()=>{
        const c=ctx();R.assert(valid(c)&&owns&&mode==='edit'&&R.same(c,source)&&revision===c.film.revision,'Volte à edição.');
        const result=commit(c,{type,...data});
        keys.clear();
        const count=result.film.points.length;
        selection=type==='capture'||result.film.projectId!==c.film.projectId?count-1:type==='move'?data.to:Math.min(selection,count-1);
        tell(type==='capture'?'Ponto '+count+' salvo':type==='mode'?'Comandos salvos':
          type==='project-create'?'Projeto criado':type==='project-open'?'Projeto aberto':
          type==='project-rename'?'Nome salvo':type==='project-delete'?'Projeto excluído':'Trajeto salvo');
      });
    }
    function line(c,a,b){
      const count=Math.ceil(distance(a,b)/.16);
      if(count>4096||!c.free(a)||!c.free(b))return false;
      for(let i=1;i<count;i++)if(!c.free(mix(a,b,i/count)))return false;
      return true;
    }
    function segment(c,from,to){
      const a=from.position,b=to.position;
      if(line(c,a,b))return [C.pose(to)];
      if(!Number.isFinite(c.cruise))return null;
      const y=Math.max(c.cruise,a[1],b[1]),up=[a[0],y,a[2]],over=[b[0],y,b[2]];
      if(!line(c,a,up)||!line(c,up,over)||!line(c,over,b))return null;
      return [{...from,position:up},{...to,position:over},C.pose(to)];
    }
    function plan(c,to){
      const straight=segment(c,pose,to);
      if(straight)return straight;
      if(!c.dock||!root.PVT_RAVE_FILM_FPV?.approach)return null;
      const gate=root.PVT_RAVE_FILM_FPV.approach(c.dock);
      const out=segment(c,pose,gate),back=out&&segment(c,gate,to);
      return back?[...out,...back]:null;
    }
    function fly(c,to,phase){
      const path=plan(c,to);
      if(!path)return false;
      keys.clear();mode=phase;leg={from:C.pose(pose),path,t:0};return true;
    }
    function select(i){
      return attempt(()=>{
        const c=ctx(),target=c.film?.points[i];
        if(mode!=='edit'||!owns||!valid(c)||!Number.isInteger(i)||!target)return false;
        selection=i;
        if(!fly(c,target,'preview'))tell('Ponto obstruído. Mova ou remova da sequência.');
        else tell('Ponto '+(i+1)+' selecionado.');
      });
    }
    function play(){
      return attempt(()=>{
        const c=ctx();
        if(!owns||!['edit','hold'].includes(mode)||!valid(c)||!R.same(c,source)||c.film?.revision!==revision)return false;
        R.assert(c.film.points.length,'Guarde o primeiro ponto com P.');
        const scene=R.scene(c.film.points);
        R.assert(scene.points.every(p=>c.free(p.position)),'Confira os pontos fora da área de voo.');
        R.assert(fly(c,scene.points[0],'takeoff'),'Libere a passagem até o ponto inicial.');
        route=scene;elapsed=0;duration=scene.points.at(-1).time;
        external=false;lastEvent=null;tell('V muda a visão.');
      });
    }
    function switchView(){
      if(!owns||ctx().frozen||!['takeoff','play','hold'].includes(mode))return false;
      external=!external;tell(external?'Visão externa':'Câmera do drone');return true;
    }
    function resumeEditor(){
      if(!owns||ctx().frozen||!['takeoff','play','hold','preview'].includes(mode))return false;
      keys.clear();mode='edit';route=leg=null;elapsed=duration=0;external=false;
      tell('Continue a partir deste enquadramento.');return true;
    }
    function park(){
      release();mode='waiting';home=null;
      tell('Drone em espera. Libere a Central para o retorno.');
    }
    function headHome(c){
      route=null;external=true;
      if(!c.dock||!fly(c,c.dock,'return')){park();return;}
      home=C.pose(c.dock);tell('Voltando à Central');
    }
    function exit(){
      const c=ctx();
      if(!owns||mode==='return'||c.frozen)return false;
      headHome(c);return true;
    }
    function key(e,down=true){
      if(!down){keys.delete(e.code);return false;}
      if(!owns||ctx().frozen)return false;
      if(e.code==='Escape'&&e.target?.closest?.('button[data-film]')&&!e.defaultPrevented){
        if(!e.repeat)exit();
        return true;
      }
      if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||
        e.target?.isContentEditable||e.target?.closest?.('input,select,textarea,button,[contenteditable]')){
        keys.clear();return false;
      }
      const code=e.code;
      if(!allowed.has(code))return false;
      if(!e.repeat){
        if(code==='Escape')exit();
        else if(code==='KeyP'&&mode==='edit')edit('capture',{pose});
        else if(code==='KeyV')switchView();
        else if(mode==='edit')keys.add(code);
      }
      return true;
    }
    function drag(dx,dy){
      const c=ctx();
      if(!owns||mode!=='edit'||!valid(c)||c.film?.mode!=='mouse'||![dx,dy].every(Number.isFinite))return false;
      pose.yaw=C.wrap(pose.yaw-dx*.004);
      pose.pitch=clamp(pose.pitch-dy*.004,-1.5533,1.5533);
      return true;
    }
    function steer(c,dt){
      if(!keys.size||dt<=0)return;
      const held=k=>Number(keys.has(k));
      if(c.film.mode==='numpad'){
        pose.yaw=C.wrap(pose.yaw+dt*1.4*(held('Numpad4')-held('Numpad6')));
        pose.pitch=clamp(pose.pitch+dt*1.4*(held('Numpad8')-held('Numpad5')),-1.5533,1.5533);
      }
      const f=held('KeyW')-held('KeyS'),right=held('KeyD')-held('KeyA'),up=held('Space')-held('KeyR');
      const cs=Math.cos(pose.pitch),sn=Math.sin(pose.yaw),co=Math.cos(pose.yaw);
      const v=[sn*cs*f-co*right,Math.sin(pose.pitch)*f+up,co*cs*f+sn*right];
      const d=(held('ShiftLeft')||held('ShiftRight')?16:8)*dt/Math.max(1,Math.hypot(...v));
      const next=pose.position.map((x,i)=>x+v[i]*d);
      if(line(c,pose.position,next))pose.position=next;
      else if(signal!=='Limite de voo')tell('Limite de voo');
    }
    function finish(c){
      mode='hold';elapsed=duration;pose=C.pose(route.points.at(-1));leg=null;
      tell('Último ponto. Encerre para voltar à Central.');
      if(!duration||c.film.seen===revision||
         !route.points.some(p=>!samePoint(p.position,route.points[0].position)))return;
      attempt(()=>{lastEvent=commit(c,{type:'complete',elapsedMs:Math.round(duration*1000)}).event||null;});
    }
    function move(c,dt){
      const target=leg.path[0],length=distance(leg.from.position,target.position);
      const seconds=Math.max(mode==='return'?.62:.38,length/(mode==='return'?11:15));
      leg.t=clamp(leg.t+dt/seconds,0,1);
      const candidate=C.interpolate(leg.from,target,leg.t,true);
      if(!line(c,pose.position,candidate.position)){
        if(mode==='return')park();else{resumeEditor();tell('Passagem bloqueada. Confira o trajeto.');}
        return;
      }
      pose=candidate;
      if(leg.t<1)return;
      pose=C.pose(target);leg.path.shift();
      if(leg.path.length){leg.t=0;leg.from=C.pose(pose);return;}
      leg=null;
      if(mode==='return'){dock(c);tell('Drone na Central.');}
      else if(mode==='preview')mode='edit';
      else if(!duration)finish(c);
      else mode='play';
    }
    function view(c){
      if(!owns||!pose)return null;
      let camera=C.camera(pose);
      if(external){
        const p=pose.position;
        const desired=[p[0]-2.5*Math.sin(pose.yaw),p[1]+1.03,p[2]-2.5*Math.cos(pose.yaw)];
        const eye=c.cameraEye?.(desired,p)||desired;
        camera={eye:Array.from(eye),look:p.slice(),fov:62,near:.08};
      }
      return {camera,showActor:true};
    }
    function frame(req){
      const {timeMs:now}=req;
      if(!Number.isFinite(now)||now<=timeMs)return draw;
      timeMs=now;
      const c=ctx();
      if(req.paused||c.frozen||c.busy){blocked=true;keys.clear();return draw;}
      if(source&&(!c.film||!R.same(source,c)||c.closed||c.film.revision!==revision)){
        dock({...c,film:null});return null;
      }
      if(mode==='dock'){
        // Director-owned idle movement, no independent timer or additional entity.
        idleBob=req.reducedMotion?0:.034*Math.sin(now*.0024);
        rotor=req.reducedMotion?0:now*.019%(Math.PI*2);
        pose=c.film&&c.dock&&!c.closed?C.pose(c.dock):null;draw=null;return null;
      }
      if(!c.dock){if(mode!=='waiting')park();return null;}
      if(!c.writable){dock({...c,film:null});return null;}
      const dt=blocked?0:clamp(Number.isFinite(req.dt)?req.dt:0,0,.08);
      blocked=false;
      if(!req.reducedMotion&&dt)rotor=now*.017%(Math.PI*2);
      if(mode==='waiting'){
        if(c.dock&&plan(c,c.dock))headHome(c);
        return null;
      }
      if(!c.dock){park();return null;}
      if(mode==='return'&&(!samePoint(home.position,c.dock.position)||home.yaw!==c.dock.yaw))headHome(c);
      if(mode==='edit')steer(c,dt);
      else if(leg)move(c,dt);
      else if(mode==='play'){
        const t=Math.min(elapsed+dt,duration),next=C.sample(route,t);
        if(!line(c,pose.position,next.position)){
          resumeEditor();tell('Trajeto interrompido por um obstáculo.');
        }else{
          elapsed=t;pose=next;
          if(t>=duration)finish(c);
        }
      }
      return draw=view(c);
    }
    return Object.freeze({status,buy,equip,click,select,play,switchView,resumeEditor,exit,key,drag,frame,
      createProject:name=>edit('project-create',{name}),
      openProject:projectId=>edit('project-open',{projectId}),
      renameProject:(projectId,name)=>edit('project-rename',{projectId,name}),
      deleteProject:projectId=>edit('project-delete',{projectId,confirmed:true}),
      capture:()=>edit('capture',{pose}),remove:()=>edit('remove',{index:selection}),
      move:delta=>edit('move',{index:selection,to:selection+delta}),option:mode=>edit('mode',{mode}),
      blur(){keys.clear();blocked=true;},owns:()=>owns});
  }
  root.PVT_RAVE_FILM=Object.freeze({create});
})(globalThis);
