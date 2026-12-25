/* Camera motion, physical light sources and listener position for the Rave only.
 * The simulation still follows the player. The native PA owns attenuation and filters. */
(function(root){
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const mix=(a,b,t)=>a+(b-a)*t,blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const radians=Math.PI/180,reducedMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
  let phase=0,high=null,ready=false,moving=false,view=null,prior=null;
  let lamps=[],accents=[],stamp='',lastTime=-1,night=1,power=false,rig=[],rigStamp=null;
  let meter={x:.5,y:.5,amount:0,dt:0},after=0;
  const state=()=>view,vector=v=>Object.isFrozen(v)&&Array.isArray(v)?v:Object.freeze(Array.from(v));
  root.addEventListener?.('pagehide',()=>{
    root.PVT_RAVE_PA_CAMERA?.frame?.(null);prior=view=null;
  });
  function publish(request,sample,game,actor,low,reduced,pref){
    const {timeMs,eye,look,fov,direction,paused}=sample;
    const k=clamp(sample.progress),audition=!!game?.audition;
    const phase=direction==='idle'?(k===1?'high':'ground'):direction;
    const handoff=smooth(k/.24),foot=actor.y||0;
    // getListener takes the operator's support height. BOOST adds the 1.60 m ear offset once.
    const listener=k>0&&!audition?Object.freeze({x:mix(actor.x,eye[0],handoff),
      y:mix(foot,eye[1]-1.6,handoff),z:mix(actor.z,eye[2],handoff)}):null;
    const blur=reduced||low||direction==='idle'?0:smooth(1-Math.abs(2*k-1)/.72)*(pref.motion==='soft'?.48:1);
    view=Object.freeze({timeMs,eye:vector(eye),look:vector(look),fov:fov||66,phase,progress:k,
      height:listener?Math.max(0,listener.y-foot):0,listener,paused,audition,reduced,blur});
    prior=request;
    root.PVT_RAVE_PA_CAMERA?.frame?.(view);
    return request;
  }
  function frame(player,actor,now,dt,first=false,paused=false){
    if(view&&now<=view.timeMs)return prior;
    const game=root.PVT_RAVE_CAMERA?.session?.();
    const G=root.PVT_RAVE_GRAPHICS,pref=G.settings(),low=pref.quality==='low';
    const reduced=!!reducedMotion?.matches||pref.motion==='still';
    const director=root.PVT_RAVE_DIRECTOR;
    if(typeof director?.transition==='function'&&typeof director.sample==='function'){
      const shot=director.transition(player,now,{paused,reducedMotion:reduced});
      const sample=director.sample();
      return publish(shot,sample,game,actor,low,reduced,pref);
    }
    // Stock R30 has no trajectory API. Use this path only in its absence.
    if(paused&&view){
      view=Object.freeze({...view,timeMs:now,paused:true});
      root.PVT_RAVE_PA_CAMERA?.frame?.(view);
      return prior;
    }
    const request=root.PVT_RAVE_CAMERA?.view?.()||null;
    if(!game?.started){
      phase=0;ready=false;high=null;
      return publish(request,{...(request?.camera||player),progress:0,direction:'idle',timeMs:now,paused},
        game,actor,low,reduced,pref);
    }
    const target=!!game.managing&&!!request?.camera;
    const delta=view?.paused?0:Math.min(.08,Math.max(0,dt||0));
    const duration=reduced?1.12:low?.68:target?.92:.76;
    if(!ready){phase=+target;ready=true;}
    if(target){
      const c=request.camera;
      // The director owns map panning. A reversal eases from the actual last view.
      if(high&&phase>0&&phase<1){
        const s=1-Math.exp(-14*delta);
        high={...c,eye:blend(high.eye,c.eye,s),look:blend(high.look,c.look,s),fov:mix(high.fov||55,c.fov||55,s)};
      }else high=c;
    }
    phase=clamp(phase+(target?1:-1)*delta/duration);
    const k=smooth(phase),base=request?.camera&&!target?request.camera:player;
    moving=!!high&&phase>0&&phase<1;
    let camera=target?request.camera:base;
    if(moving){
      const h=high.eye[1]-base.eye[1];
      const rise=!reduced&&h>3?smooth(phase/.86):k;
      const cross=!reduced&&h>3?smooth((phase-.12)/.88):k;
      const eye=blend(base.eye,high.eye,cross);
      eye[1]=mix(base.eye[1],high.eye[1],rise)+(reduced?0:Math.min(4.8,Math.max(0,h*.13))*4*k*(1-k));
      const look=blend(base.look,high.look,k);
      if(Math.hypot(...eye.map((v,i)=>look[i]-v))<.12)look[2]-=.2;
      camera={eye,look,fov:mix(base.fov||66,high.fov||55,k)};
    }
    if(!phase)high=null;
    const sample={...camera,timeMs:now,progress:k,direction:moving?(target?'up':'down'):'idle',paused};
    const shot=moving?{camera,showActor:!first&&k<.72&&Math.hypot(camera.eye[0]-actor.x,camera.eye[2]-actor.z)>1}:request;
    return publish(shot,sample,game,actor,low,reduced,pref);
  }
  function install(builder){
    lamps=[];stamp='';lastTime=-1;
    // Read one vertex per halo quad after the builder applied each plot's yaw and offset.
    const q=builder.bins[2],a=q.array;
    for(let i=0;i+65<q.length;i+=66){
      const k=a[i+9];if(k<5||k>=5.125||a[i+10]<.72||a[i+6]<.23)continue;
      const service=root.PVT_RAVE_MESH.serviceLamp(k);
      const r=a[i+10],position=[a[i],a[i+1],a[i+2]];
      if(lamps.some(x=>Math.hypot(...x.position.map((v,j)=>v-position[j]))<.1))continue;
      lamps.push({position,radius:Math.min(6.4,r*2.6),color:[a[i+3],a[i+4],a[i+5]],power:0,size:r,service:service?1<<(service-1):0});
    }
    lamps.sort((a,b)=>b.size-a.size);
  }
  function prepare(opt,s,serviceMask=0){
    lastTime=opt.time;night=1-clamp(s.daylight||0);power=!!s.run&&!!s.sceneryOn;
    const quality=root.PVT_RAVE_GRAPHICS.profile().rank;
    const tag=quality+'|'+(+power)+'|'+serviceMask+'|'+Math.round(night*25);
    if(stamp!==tag){
      stamp=tag;
      accents=night>.04&&(power||serviceMask)?lamps.filter(l=>l.service?serviceMask&l.service:power).slice(0,[6,12,20,30][quality]):[];
      for(const lamp of accents)lamp.power=night*Math.min(.74,.105+.18*lamp.size);
      // beginBeams invalidates the grid once per camera pass.
    }
  }
  // Only decorative fish can yield to the population cap. Every citizen can start a conversation.
  function cast(rows,rank,native){
    const source=native(rows,rank);
    if(source.length===rows.length)return source;
    const required=rows.filter(r=>!r.aquatic);
    return required.concat(source.filter(r=>r.aquatic).slice(0,Math.max(0,source.length-required.length))).slice(0,512);
  }
  function emitters(){
    const show=root.PVT_SHOW_RIG,version=show?.version?.();
    if(show&&version!==rigStamp){
      rigStamp=version;
      rig=(show.list?.('stage1')||[]).filter(f=>f.enabled&&f.kind==='light').map(f=>{
        const a=f.yaw*radians,b=f.pitch*radians;
        return {id:f.id,position:[f.x,(root.PVT_SCENE?.floor?.(f.x,f.z)||0)+f.height,f.z],
          axis:[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],range:f.range,
          energy:clamp(f.amount/55),spread:Math.cos(Math.max(11,f.spread)*radians)};
      });
    }
    return rig;
  }
  let activeRecords=null,activeRevision=-1,activeEmitters=[];
  function liveEmitters(){
    const lights=root.TAISKAR_PVT_LIGHTS.records(),ready=emitters();
    if(lights===activeRecords&&activeRevision===rigStamp)return activeEmitters;
    activeRecords=lights;activeRevision=rigStamp;
    activeEmitters=ready.flatMap(f=>{
      const source=lights.find(l=>l.origin&&l.fixtureId===f.id&&l.power>.001);
      return source?[{...f,position:source.position,lum:source.color,energy:clamp(source.power/3)}]:[];
    });
    return activeEmitters;
  }
  function stageGlints(batch){
    // Only the existing wash apertures. Positive light records track exact VJ phase
    // and power; the painted glass never substitutes for the off strobe frame.
    for(const f of liveEmitters()){
      if(!/^rig-910[0-3]$/.test(f.id)||f.energy<.008)continue;
      const p=f.position.map((v,i)=>v+.079*f.axis[i]);
      batch.face(p,p,p,p,f.lum,5.25,f.energy,null,null,.218);
    }
  }
  function observe(opt,dt){
    if(!opt)return;
    const pref=root.PVT_RAVE_GRAPHICS.settings(),vp=opt.vp,eye=opt.eye;
    const decay=Math.max(0,Math.min(.08,dt||0));
    let x=.5,y=.5,amount=0,source='';
    function project(p,strength,id){
      const [a,b,c]=p,w=a*vp[3]+b*vp[7]+c*vp[11]+vp[15];
      if(w<=.2||strength<.02)return;
      const u=(a*vp[0]+b*vp[4]+c*vp[8]+vp[12])/w,v=(a*vp[1]+b*vp[5]+c*vp[9]+vp[13])/w;
      const m=strength*smooth(1-Math.hypot(u*opt.aspect,v)/.73);
      if(m>amount){amount=m;x=.5+.5*u;y=.5+.5*v;source=id;}
    }
    function cone(p,d,m,r,limit,id){
      const u=eye[0]-p[0],v=eye[1]-p[1],w=eye[2]-p[2],n=Math.hypot(u,v,w);
      if(n<.2||n>r*1.24)return;
      const aim=(d[0]*u+d[1]*v+d[2]*w)/n;
      project(p,m*smooth((aim-limit)/Math.max(.001,1-limit))/(1+(n/(r*.84))**2),id);
    }
    if(pref.exposure!=='off'&&night>.02){
      for(const f of liveEmitters())cone(f.position,f.axis,f.energy,f.range,f.spread,f.id);
      for(const b of root.TAISKAR_PVT_LIGHTS?.beams?.()||[]){
        if(!b.power||!b.start||!b.end)continue;
        const d=b.end.map((v,i)=>v-b.start[i]),r=Math.hypot(...d);
        if(r>.1)cone(b.start,d.map(v=>v/r),clamp(b.power*2),r,.987,b.fixtureId||'beam');
      }
      for(const l of accents){
        const p=l.position,d=Math.hypot(eye[0]-p[0],eye[1]-p[1],eye[2]-p[2]);
        if(d<10)project(p,Math.min(.8,l.size*.42)/(1+(d/4.6)**2),'lamp');
      }
    }
    amount*=night*((pref.exposure==='soft'||reducedMotion?.matches)?.4:1);
    if(!amount)after=0;else if(amount>.022)after=3.8;else after=Math.max(0,after-decay);
    if(pref.exposure==='off')after=0;
    meter={x,y,amount,dt:decay,source};
  }
  function effect(){
    const G=root.PVT_RAVE_GRAPHICS,p=G.settings(),level=G.profile().rank;
    return {meter,adapt:p.exposure!=='off'&&after>0,blur:level&&!reducedMotion?.matches&&p.motion!=='still'?(view?.blur||0):0,glow:p.bloom==='off'||level<2?0:level>2?.20:.13};
  }
  root.PVT_RAVE_VIEW=Object.freeze({frame,state,install,prepare,cast,observe,effect,stageGlints,listener:()=>view?.listener||null,
    accents:()=>accents,sources:()=>({materials:liveEmitters().map(f=>f.id),lamps:accents.map(l=>l.position.slice()),rig:emitters().map(f=>({...f,axis:f.axis.slice(),position:f.position.slice()}))})});
})(globalThis);
