/* Rave only. Keep the native actor, camera, vehicle, hero atlases and scene queries.
   The feet and the invisible support below a jump travel the same accessible route. */
(function(root){
  'use strict';
  const base=root.PVT_ACTOR;
  if(!base?.create)return;
  const R=.35,STEP=.30,EPS=.0002,GRAVITY=18,IMPULSE=6.5;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const idle=()=>({original:true,moving:false,running:false,speed:0,airborne:false,
    verticalSpeed:0,gaitPhase:0,moveBlend:0,runBlend:0,landBlend:0,forward:0,side:0,turnRate:0,acceleration:0});

  // The dune planks in pvt_rave_paisagem are drawn above the terrain, outside
  // PVT_WALKABLE. Interpolate their two triangles, bridging only the 17 mm seams.
  function boardwalk(floor,x,z,ground){
    const d=(x+z)*Math.SQRT1_2,u=(x-z)*Math.SQRT1_2;
    if(d<121.8||d>133.963||Math.abs(u)>1.15)return ground;
    const a=121.8+Math.floor((d-121.8)/.29)*.29,b=a+.273,w=1.16;
    const h=(s,v)=>floor((s+v)*Math.SQRT1_2,(s-v)*Math.SQRT1_2);
    const t=Math.min(1,(d-a)/.273),q=(u+w)/(2*w);
    const y=h(a,-w)*(1-Math.max(t,q))+h(b,w)*Math.min(t,q)+
      (t>q?h(b,-w)*(t-q):h(a,w)*(q-t));
    return Math.max(ground,y+.048);
  }

  // The procedural gate and generator lintels have no native ceiling triangles.
  // Sample the current pads on the first jump after leaving management.
  function lintels(scene){
    const g=root.PVT_RAVE_MODE.snapshot?.()?.grounds;
    if(!g)return [];
    const f=g.build?root.PVT_RAVE_BUILD.frames(g.build,scene.floor):null;
    const rows=[];
    function add(id,x,z,w,d,height){
      if(f&&!f[id])return;
      if(f){
        const p=f[id].at(x,z);x=p.x;z=p.z;
        if(f[id].r%2)[w,d]=[d,w];
      }else if(id==='generator'){
        const p=root.PVT_RAVE_SITE.plan(g.lot).offset.generator;x+=p.x;z+=p.z;
      }
      rows.push({x,z,w:w/2+R,d:d/2+R,y:scene.floor(x,z)+height});
    }
    add('gate',-62.22,15.5,6.85,.36,2.94);
    add('gate',-56.59,15.5,2.55,.20,2.4);
    add('generator',-69.51,.5,2.96,.22,2.42);
    return rows;
  }

  function onFoot(actor,scene){
    const p=actor.state,H=root.PVT_AVATAR.height,doc=root.document;
    const tickNative=actor.tick,poseNative=actor.pose,mount=actor.toggleMount;
    const riding=()=>actor.ride.phase!=='off'||actor.ride.busy;
    const watching=()=>root.PVT_RAVE_CAMERA?.active?.();
    let vx=0,vz=0,vy=0,grounded=true,supportY=0,last=null,pose=idle(),beams=null;
    let stamp=null,keysHeld=null,space=false,repeat=false,arrival=true,followY=p.y;
    const terrain=(x,z)=>boardwalk(scene.floor,x,z,scene.floor(x,z));
    function surface(x,z,limit){
      return Math.max(terrain(x,z),scene.support(x,z,limit,R));
    }
    function ceiling(x,z,baseY,top){
      let roof=scene.ceiling(x,z,baseY,top,R);
      if(beams)for(const q of beams)if(Math.abs(x-q.x)<q.w&&Math.abs(z-q.z)<q.d)roof=Math.min(roof,q.y);
      return roof;
    }
    function relocate(){
      if(last&&last.x===p.x&&last.y===p.y&&last.z===p.z)return;
      supportY=surface(p.x,p.z,p.y+.04);
      grounded=p.y<=supportY+.06;
      if(grounded)p.y=supportY;
      vx=vz=vy=0;pose=idle();followY=p.y;last={...p};
    }
    function resetInput(){
      keysHeld?.clear();keysHeld=null;stamp=null;
      vx=vz=0;space=repeat=false;
    }
    // Observe the existing Space binding. The app still dispatches leap(), and
    // buttons, text entry, the director and construction retain their own keys.
    root.addEventListener('keydown',e=>{
      if(e.code==='Space'){
        repeat=space||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.isComposing;
        space=true;
      }
    },true);
    root.addEventListener('keyup',e=>{if(e.code==='Space')space=repeat=false;},true);
    root.addEventListener('blur',resetInput);
    doc.addEventListener('visibilitychange',resetInput);
    actor.leap=()=>{
      if(riding()||watching()||repeat||doc.hidden||
         doc.activeElement?.closest?.('button,input,textarea,select,summary,a,[contenteditable],[role="button"]')||
         doc.querySelector('#r9 .panel:not([hidden]),dialog[open]'))return;
      relocate();
      if(!grounded)return;
      beams??=lintels(scene);vy=IMPULSE;grounded=false;
    };
    actor.toggleMount=(...args)=>grounded?mount(...args):Promise.resolve(false);
    actor.pose=()=>riding()?poseNative():{...pose};

    // Only the on-foot chase view. Lower both ends of the app's view ray
    // before the existing occlusion checks so the arc also reads on screen.
    const chase=scene.cameraEye;
    if(chase)scene.cameraEye=function(eye,look){
      if(!riding()&&!watching()&&look[0]===p.x&&look[2]===p.z){
        const lift=Math.max(-.92,Math.min(.28,followY-p.y));
        look[1]+=lift;eye[1]+=lift;
      }
      return chase.call(this,eye,look);
    };

    // The native non-ADM slope rule uses the grade across one metre. A player
    // placed on the steep side can back out, but cannot climb or jump through it.
    function grade(x,z){
      const h=scene.floor;
      return Math.hypot(h(x+.5,z)-h(x-.5,z),h(x,z+.5)-h(x,z-.5));
    }
    function move(dx,dz){
      const x=p.x+dx,z=p.z+dz,y=surface(x,z,supportY+STEP);
      if(!Number.isFinite(y)||y>supportY+STEP+EPS)return false;
      const slope=grade(x,z);
      if(slope>1.15&&(grade(p.x,p.z)<=1.15||y>supportY+EPS))return false;
      const drop=grounded&&supportY-y>STEP+EPS;
      if(!grounded&&y>p.y+EPS&&(vy>0||y-p.y>Math.hypot(dx,dz)*1.5))return false;
      const feet=grounded&&!drop?y:Math.max(p.y,y);
      // Extend the sweep to the support, even at the apex. Rails, water, the
      // perimeter, scenery without a walkable top and the queue stay solid.
      if(scene.collides(x,z,R,y,H+feet-y)||
         feet>y+EPS&&ceiling(x,z,y+H-.02,feet+H)<feet+H-EPS)return false;
      p.x=x;p.z=z;p.y=feet;supportY=y;
      if(drop)grounded=false;
      return true;
    }
    actor.tick=function(dt,keys,angle,control={}){
      if(riding()){
        last=null;stamp=null;return tickNative(dt,keys,angle,control);
      }
      relocate();
      if(watching()||doc.hidden){
        beams=null;resetInput();
        if(grounded){pose=idle();followY=p.y;}
        return pose;
      }
      if(!(dt>0&&Number.isFinite(dt)))return pose;
      if(!grounded)beams??=lintels(scene);
      if(grounded){
        // Re-check after a rebuild even when stationary.
        supportY=surface(p.x,p.z,p.y+.04);
        if(p.y-supportY>STEP+EPS)grounded=false;
        else p.y=supportY;
      }
      // updateSpawn's setter is ignored while the Tycoon director owns the view.
      if(arrival){
        arrival=false;
        if(!keys.size&&p.heading===Math.PI&&angle===Math.PI/2&&!Number.isFinite(control.heading))
          root.PVT_PERSPECTIVE?.set?.(true);
      }
      keysHeld=keys;
      // pvt_app clips dt at 50 ms. Recover the rAF interval only for clipped
      // frames. Never pay back a hidden tab, long pause or time spent in a map.
      const now=doc.timeline?.currentTime;
      if(dt===.05&&stamp!=null&&now>stamp)dt=Math.max(dt,(now-stamp)/1000);
      stamp=now;dt=Math.min(.2,dt);
      const forward=+keys.has('w')-keys.has('s'),side=+keys.has('d')-keys.has('a');
      const len=Math.hypot(forward,side),speed=(keys.has('shift')?5.4:1.85)/(len||1);
      const tx=(Math.cos(angle)*side-Math.sin(angle)*forward)*speed;
      const tz=(-Math.cos(angle)*forward-Math.sin(angle)*side)*speed;
      const n=Math.ceil(dt*120),h=dt/n,before={...p};
      let travel=0,landed=false,phase=pose.gaitPhase,runBlend=pose.runBlend;
      for(let i=0;i<n;i++){
        if(!grounded){
          let next=p.y+vy*h-.5*GRAVITY*h*h;
          vy-=GRAVITY*h;
          if(next>p.y){
            const roof=ceiling(p.x,p.z,p.y+H,next+H);
            if(roof<next+H-EPS){next=Math.max(p.y,roof-H-.005);vy=0;}
            else if(scene.collides(p.x,p.z,R,supportY,next+H-supportY)){next=p.y;vy=0;}
          }
          if(next<=supportY+EPS&&vy<=0){
            next=supportY;vy=0;grounded=true;landed=true;
          }
          p.y=next;
        }
        // Integrate the exponential exactly, including its displacement.
        const tau=grounded?(len?.12:.065):(len?.24:.32),k=1-Math.exp(-h/tau);
        let dx=tx*h+(vx-tx)*tau*k,dz=tz*h+(vz-tz)*tau*k;
        vx+=(tx-vx)*k;vz+=(tz-vz)*k;
        if(!len&&Math.hypot(vx,vz)<.025)vx=vz=0;
        if(!dx&&!dz){runBlend*=Math.exp(-12*h);follow(h);continue;}
        const x=p.x,z=p.z,floor=scene.floor,y=floor(x,z);
        if(grounded){
          const distance=Math.hypot(dx,dz),rise=floor(x+dx,z+dz)-y;
          const scale=distance/Math.hypot(distance,rise);
          dx*=scale;dz*=scale;
        }
        if(!move(dx,dz)){
          if(dx&&dz&&move(dx,0))vz=0;
          else if(dx&&dz&&move(0,dz))vx=0;
          else vx=vz=0;
        }
        const distance=Math.hypot(p.x-x,p.z-z,grounded?floor(p.x,p.z)-y:0);
        travel+=distance;
        runBlend+=(Number(distance>2.45*h)-runBlend)*(1-Math.exp(-12*h));
        if(grounded)phase=(phase+distance/(1.4+runBlend*1.7))%1;
        follow(h);
      }
      const x=p.x-before.x,z=p.z-before.z,walked=Math.hypot(x,z),moving=walked>1e-6;
      const target=Number.isFinite(control.heading)?control.heading:moving?Math.atan2(x,z):p.heading;
      p.heading+=wrap(target-p.heading)*(1-Math.exp(-14*dt));
      const actual=travel/dt,running=moving&&actual>2.45,k=1-Math.exp(-12*dt);
      const landing=landed?1:pose.landBlend*Math.exp(-15*dt);
      const c=Math.cos(p.heading),s=Math.sin(p.heading);
      last={...p};
      return pose={original:true,moving,running,speed:actual,verticalSpeed:vy,airborne:!grounded,
        acceleration:(actual-pose.speed)/dt,turnRate:wrap(p.heading-before.heading)/dt,
        moveBlend:pose.moveBlend+(Math.min(1,actual/1.5)-pose.moveBlend)*k,runBlend,landBlend:landing,
        gaitPhase:phase,forward:(x*s+z*c)/(walked||1),side:(x*c-z*s)/(walked||1)};
    };
    function follow(dt){
      const target=p.y-.72*Math.min(1.2,Math.max(0,p.y-supportY));
      followY+=(target-followY)*(1-Math.exp(-dt*17));
    }
    return actor;
  }
  root.PVT_ACTOR=Object.freeze({...base,create(scene,...args){
    const actor=base.create(scene,...args);
    return root.PVT_RAVE_MODE?.isActive?.()&&root.PVT_AVATAR?.sprite25D?onFoot(actor,scene):actor;
  }});
})(globalThis);
