/* R30: bridge between the published scene/input/director and the original virtual FPV.
 * No animation loop, input listeners, graphics context, audio bus or persistence. */
(function(root){
  'use strict';
  const doc=root.document,Host=root.PVT_RAVE_FILM_HOST,Art=root.PVT_RAVE_FILM_FPV;
  const empty=Object.freeze({quote:Object.freeze({}),owned:Object.freeze([]),film:null,closed:true});
  const edits=new Set(['equip','mode','capture','remove','move','complete',
    'project-create','project-open','project-rename','project-delete']);
  const radius=.44,below=.17,above=.23,maxAGL=32;
  const checks=[[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]];
  const vec=p=>p!=null&&p.length===3&&[p[0],p[1],p[2]].every(Number.isFinite);
  const meters=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  let live=null;

  function connect({filmIO,actor,scene,layout,available,canControl,obstructed,onNaturalCompletion}){
    if(live||!Host||!Art||![filmIO,actor,scene,layout,available,canControl,obstructed].every(f=>typeof f==='function'))
      return false;
    const box=doc.getElementById('r9'),canvas=doc.getElementById('scene'),S=root.PVT_RAVE_SESSION;
    if(!box||!canvas||typeof S?.flushInput!=='function')return false;
    const overlay=doc.createElement('div'),sheet=doc.createElement('style');
    const pause=box.querySelector('[data-do="session-pause"]');
    overlay.className='rave-film-flight';
    let claimed=false,dead=false,pointer=null,frame=null,desk=null,deskMounted=false,host=null,natural=null;
    const floor=(x,z)=>scene()?.floor(x,z);
    const low=()=>root.PVT_RAVE_GRAPHICS?.profile?.().rank===0;
    function controls(){
      const a=actor();
      return available()&&canControl()&&a?.ride?.phase==='off'&&!a.ride.busy&&!doc.hidden&&!S.frozen();
    }
    function space([x,y,z],lot,w){
      const feet=y-below,top=y+above;
      if(x-radius<lot.left||x+radius>lot.right||z-radius<lot.back||z+radius>lot.front)return false;
      for(const [dx,dz] of checks){
        const h=w.floor(x+dx,z+dz);
        if(!Number.isFinite(h)||feet<h+.06||y>h+maxAGL)return false;
      }
      const ceiling=w.ceiling?.(x,z,feet,top,radius);
      return (ceiling===undefined||Number.isFinite(ceiling)&&ceiling>=top-.001)&&
        !obstructed(x,z,radius,feet,top-feet)&&!Art.furnishing(layout()?.site,floor,x,z,radius,feet,top);
    }
    function physical(){
      const plan=layout(),world=scene(),p=actor()?.state,lot=plan?.lot;
      if(!available()||!world||!lot||lot.tier<2||!plan.site?.cabin||
         ![lot.left,lot.right,lot.back,lot.front].every(Number.isFinite))return null;
      const dock=Art.berth(plan.site,floor);
      if(!vec(dock?.position))return null;
      const [x,y,z]=dock.position;
      const nearDrone=!!p&&Math.hypot(p.x-x,p.z-z)<=3.8&&Math.abs(p.y+1.15-y)<1.4;
      return {dock,cruise:y+13,nearDrone,canPilot:controls(),free:q=>vec(q)&&space(q,lot,world)};
    }
    function blocked([x,y,z],r){
      const h=floor(x,z);
      return !Number.isFinite(h)||y-r<=h||obstructed(x,z,r,y-r,2*r)||Art.furnishing(layout()?.site,floor,x,z,r,y-r,y+r);
    }
    function clipped(eye,focus){
      const p=scene()?.cameraEye?.(eye,focus);
      return vec(p)?Array.from(p):null;
    }
    function clear(eye,focus){
      if(!vec(eye)||!vec(focus))return false;
      const p=clipped(eye,focus),d=meters(eye,focus);
      if(!p||d<=.12||d>22||meters(p,eye)>.11)return false;
      const n=Math.ceil(d/.12);
      for(let j=1;j<n;j++)if(blocked(mix(focus,eye,j/n),.065))return false;
      return true;
    }
    function cameraEye(eye,focus){
      const end=clipped(eye,focus);
      if(!end||meters(end,focus)<.10)return mix(focus,eye,.045);
      const n=Math.ceil(meters(end,focus)/.12);
      for(let j=1;j<=n;j++)if(blocked(mix(focus,end,j/n),.09))
        return mix(focus,end,Math.max(.045,(j-1)/n));
      return end;
    }
    function releasePointer(){
      const id=pointer;pointer=null;
      if(id!==null&&canvas.hasPointerCapture?.(id))try{canvas.releasePointerCapture(id);}catch{}
    }
    function blur(){releasePointer();host?.blur();}
    const focus=e=>e?.focus?.({preventScroll:true});
    function claim(next){
      if(next&&!controls())return false;
      if(claimed===next)return true;
      S.flushInput(); // existing owner clears actor and filmmaker held state together
      claimed=next;box.classList.toggle('rave-film-controlling',next);
      if(!S.frozen()&&!dead)focus(canvas);
      return true;
    }
    const io=filmIO({context:physical,claim,owns:()=>claimed,
      detached(req){req.progress=1;req.direction='idle';}});
    if(!io||typeof io.context!=='function'||typeof io.commit!=='function')return false;
    function context(){
      if(dead)return empty;
      try{
        const c=io.context();
        const quote=c.writable&&c.local&&c.grounded&&(c.preOpening||c.festivalPurchase)&&!c.closed&&!c.frozen&&!c.busy?c.quote:empty.quote;
        return {...c,cameraEye,low:low(),ownedOnly:!Object.keys(quote).length,quote};
      }
      catch{return empty;} // reader failure does not become a second source of rights
    }
    let mediaArm=null;
    function clearMedia(){
      const token=mediaArm?.token;mediaArm=null;
      if(token)try{io.releaseMedia?.(token);}catch{}
    }
    function commit(op){
      if(dead)throw Error('Film Maker indisponível.');
      if(op?.type==='buy'){
        const q=context().quote?.[op.drone];
        if(!q?.allowed||q.price!==op.price)throw Error('A Central não tem uma oferta autorizada para este drone.');
        return io.commit(op); // The writer/Record revalidates the real terms before the only debit.
      }
      if(!edits.has(op?.type))throw Error('Operação de Film Maker indisponível.');
      if(op.type==='complete'){
        const now=host.status();
        if(!claimed||!natural||now.mode!=='hold'||natural.before.revision!==op.revision||
           now.revision!==op.revision||natural.before.elapsed>=now.duration||now.elapsed!==now.duration||
           now.duration<=0||op.elapsedMs!==Math.round(now.duration*1000))
          throw Error('A conclusão exige chegar ao último ponto em voo.');
      }
      const proof=op.type==='complete'&&mediaArm?.token?
        {token:mediaArm.token,elapsedMs:Math.round(host.status().elapsed*1000)}:null;
      const result=io.commit(op,proof);
      if(op.type==='complete'&&result?.saveInfo?.committed===true&&result.event?.type==='film.completed/1'&&
        result.event.revision===op.revision&&result.event.map===op.map&&result.event.slot===op.slot&&
        result.event.campaign===op.campaign&&result.event.durationMs===op.elapsedMs&&
        result.film?.revision===op.revision&&result.film.seen===op.revision)
        natural.completed={event:result.event,film:result.film};
      return result;
    }
    host=Host.create({context,commit,claim:io.claim,notice:io.notice,detached:io.detached,
      afterAction({ok,keyboard,key}={}){
        io.afterAction?.();
        if(ok&&!keyboard&&claimed&&(!key?.startsWith('project-')||key==='project-play'))focus(canvas);
      }});
    sheet.textContent=host.css+
      '#r9 .rave-film-flight{position:absolute;inset:0;z-index:18;pointer-events:none}'+
      '#r9 .rave-film-office:not([hidden]){container:film-card / inline-size;min-width:0}'+
      '#r9 .rave-film-office[hidden]{display:none}'+
      '#r9.rave-film-controlling .context{visibility:hidden}';
    box.append(overlay);doc.head.append(sheet);host.mount('flight',overlay);

    function office(element){
      if(desk!==element){if(desk)desk.hidden=true;host.mount('office',null);deskMounted=false;desk=element;}
      if(!desk)return;
      const c=context(),show=!!c.office||!!c.dock&&c.local&&!c.closed&&(c.owned?.length>0||Object.keys(c.quote).length>0);
      if(show!==deskMounted){host.mount('office',show?desk:null);deskMounted=show;}
      desk.hidden=!show;
      if(show)host.refresh();
    }
    function camera(req){
      if(dead)return null;
      const before=host.status(),ticket=claimed&&before.mode==='play'&&!req.paused?{before}:null;
      let shot;
      if(ticket&&mediaArm?.revision!==before.revision){
        clearMedia();let token=null;try{token=io.armMedia?.()??null;}catch{}
        mediaArm={revision:before.revision,token};
      }else if(!ticket&&before.mode!=='play')clearMedia();
      natural=ticket;
      try{shot=host.camera(req);}finally{
        natural=null;if(ticket&&host.status().mode!=='play')clearMedia();
      }
      // No global event, stored queue, replay or consumer installed here.
      if(ticket?.completed&&typeof onNaturalCompletion==='function'){
        const {event,film}=ticket.completed;
        try{onNaturalCompletion(event,film);}catch{}
      }
      return shot;
    }
    function observe(opt){
      if(!opt?.vp||opt.vp.length!==16||!vec(opt.eye)||!canvas.clientWidth||!canvas.clientHeight){frame=null;return;}
      frame={vp:Array.from(opt.vp),eye:Array.from(opt.eye),width:canvas.clientWidth,height:canvas.clientHeight};
    }
    function projectClick(e){
      const f=frame;
      if(!f||f.width!==canvas.clientWidth||f.height!==canvas.clientHeight)return null;
      const r=canvas.getBoundingClientRect();
      if(r.width<=0||r.height<=0)return null;
      const locked=doc.pointerLockElement===canvas;
      const x=locked?f.width*.5:(e.clientX-r.left)*f.width/r.width;
      const y=locked?f.height*.5:(e.clientY-r.top)*f.height/r.height;
      return Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x<=f.width&&y<=f.height?{...f,x,y,clear}:null;
    }
    function key(e,down){
      if(!down){host.key(e,false);return false;}
      if(!claimed||S.frozen()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;
      if(e.code==='Tab'){
        const targets=Array.from(overlay.querySelectorAll('button:not(:disabled),input.fm-project-name:not(:disabled)'));
        if(pause&&!pause.disabled)targets.push(pause);
        if(!targets.length)return false;
        const i=targets.indexOf(doc.activeElement),n=targets.length;
        focus(targets[i<0?(e.shiftKey?n-1:0):(i+(e.shiftKey?-1:1)+n)%n]);
        return true;
      }
      if(e.target?.matches?.('input.fm-project-name')&&overlay.contains(e.target)){
        host.blur();
        const action=e.code==='Escape'?'project-cancel':['Enter','NumpadEnter'].includes(e.code)?'project-save':null;
        if(!action)return false;
        if(!e.repeat)overlay.querySelector('button[data-film="'+action+'"]:enabled')?.click();
        return true;
      }
      if(e.code==='KeyP'&&overlay.querySelector('.fm-library'))return true; // Never record into a hidden project.
      const button=e.target?.closest?.('button'),flightControl=!!button&&(overlay.contains(button)||button===pause);
      // Native buttons keep their keyboard activation. Flight shortcuts still
      // reach the drone after keyboard use of its own point/options strip.
      if(flightControl&&['Space','Enter','NumpadEnter'].includes(e.code))return false;
      const pilotKey=flightControl?{code:e.code,repeat:e.repeat,target:canvas}:e;
      if(host.key(pilotKey,true))return true;
      return /^(Key[A-Z]|Digit\d|Arrow\w+|Numpad\w+|Space|Enter)$/.test(e.code);
    }
    function pointerInput(name,e){
      if(dead||S.frozen())return false;
      if(!claimed){
        if(name!=='pointerdown'||e.target!==canvas||e.button!==0||e.isPrimary===false)return false;
        // First person uses the same world ray for the visor and activation.
        if(doc.body.dataset.perspective==='first')return false;
        const ray=projectClick(e);
        return !!ray&&host.click(ray);
      }
      if(name==='pointerup'||name==='pointercancel'||name==='lostpointercapture'){
        if(pointer===e.pointerId){host.point(name==='pointerup'?'up':'cancel',e);releasePointer();return true;}
      }
      if(overlay.contains(e.target)||(pause&&e.target?.closest?.('[data-do="session-pause"]')===pause))return false;
      if(name==='pointerdown'&&e.target===canvas&&host.point('down',e)){
        pointer=e.pointerId;
        try{canvas.setPointerCapture(pointer);}catch{blur();}
      }else if(name==='pointermove'&&pointer===e.pointerId){
        host.point('move',e);
      }
      return true;
    }
    function aim(){
      if(dead||claimed||S.frozen())return null;
      const p=actor()?.state,site=layout()?.site,cabin=site?.cabin;
      if(!p||!cabin||Math.hypot(p.x-cabin.x,p.z-cabin.z)>6.35)return null;
      const state=context(),dock=state.dock||available()&&Art.berth(site,floor);
      if(!dock||Math.hypot(p.x-dock.position[0],p.z-dock.position[2])>4.55)return null;
      return Art.aimDrone(state,host.status(),dock);
    }
    function clickAim(key){
      const target=aim();
      return target?.key===key&&target.pilot&&host.clickDrone();
    }
    live={active:()=>claimed,blur,camera,observe,key,pointerInput,office,aim,clickAim,
      world:(b,opt)=>host.world(b,{...opt,idleDock:available()?Art.berth(layout()?.site,floor):null}),dispose(){
        dead=true;blur();host.dispose();
        if(desk)desk.hidden=true;
        overlay.remove();sheet.remove();box.classList.remove('rave-film-controlling');
      }};
    return true;
  }
  root.PVT_RAVE_FILM_LIVE=Object.freeze({connect,
    active:()=>live?.active()===true,key:(e,down)=>live?.key(e,down)===true,
    pointer:(name,e)=>live?.pointerInput(name,e)===true,blur:()=>live?.blur(),
    camera:req=>live?.camera(req)??null,observe:opt=>live?.observe(opt),
    office:node=>live?.office(node),aim:()=>live?.aim()??null,clickAim:key=>live?.clickAim(key)===true,world:(b,opt)=>live?.world(b,opt),
    dispose(){const old=live;live=null;old?.dispose();}});
})(globalThis);
