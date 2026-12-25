/* Camera and picking for the same native PVT pass as the player. All distances
 * are world metres. Use opt.vp from that frame for both projection directions. */
(function(root){
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const tau=Math.PI*2;
  function project(m,w,h,x,y,z){
    if(!m||![x,y,z].every(Number.isFinite))return null;
    const k=m[3]*x+m[7]*y+m[11]*z+m[15];
    if(k<=.05)return null;
    return {x:(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/k)*w*.5,
      y:(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/k)*h*.5,depth:k};
  }
  function plane(m,w,h,sx,sy,y){
    if(!m)return null;
    const u=sx*2/w-1,v=1-sy*2/h;
    const a=m[0]-u*m[3],b=m[8]-u*m[11],c=(m[4]-u*m[7])*y+m[12]-u*m[15];
    const d=m[1]-v*m[3],e=m[9]-v*m[11],f=(m[5]-v*m[7])*y+m[13]-v*m[15];
    const determinant=a*e-d*b;
    if(Math.abs(determinant)<1e-7)return null;
    return {x:(b*f-e*c)/determinant,y,z:(d*c-a*f)/determinant};
  }
// One scoped input at the render boundary. No wall clock in the consumers.
  let frameInput=null,lastSample=null,lastView=null;
  function readPose({eye,look,fov}){
    return {eye:Array.from(eye),look:Array.from(look),fov:Number.isFinite(fov)&&fov>0?fov:66};
  }
  function transition(operator,ms,opts={}){
    if(!operator?.eye||!operator?.look||!Number.isFinite(ms))return root.PVT_RAVE_CAMERA?.view?.()||null;
    if(lastSample&&ms<=lastSample.timeMs)return lastView;
    const paused=!!(opts.paused||root.document?.hidden);
    const reducedMotion=opts.reducedMotion??!!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const dt=!lastSample||paused||lastSample.paused?0:clamp((ms-lastSample.timeMs)/1000,0,.08);
    const req=frameInput={operator:readPose(operator),timeMs:ms,dt,paused,reducedMotion,progress:0,direction:'idle'};
    try{
      if(paused&&lastSample){
        req.progress=lastSample.progress;req.direction=lastSample.direction;
        lastView={camera:{...lastView?.camera,...readPose(lastSample)},showActor:lastView?.showActor??true};
      }else lastView=root.PVT_RAVE_FILM_LIVE?.camera(req)||root.PVT_RAVE_CAMERA?.view?.()||null;
      const pose=readPose(lastView?.camera||req.operator);
      lastSample=Object.freeze({timeMs:ms,eye:Object.freeze(pose.eye),look:Object.freeze(pose.look),fov:pose.fov,
        progress:req.progress,direction:req.direction,paused,reducedMotion});
      return lastView;
    }finally{frameInput=null;}
  }
  const sample=()=>lastSample;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const blend=t=>t*t*t*(10+t*(6*t-15));
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  // The office is assembled outside the native walkable mesh. Exit under the
  // entrance beam before rising. Carry the same aim through the doorway.
  function porch(a,v){
    const cabin=v.n?.layout?.site?.cabin,f=cabin?.frame;
    if(!cabin||!v.heightAt)return null;
    const [x,y,z]=a.eye,origin=f?{x:-76.6,z:-18.5}:cabin;
    const local=f?f.local(x,z):{x,z},floor=v.heightAt(cabin.x,cabin.z);
    if(y>floor+3.65||Math.abs(local.x-origin.x)>2.93||Math.abs(local.z-origin.z)>2.68)return null;
    const outside=f?f.at(origin.x,origin.z+3.56):{x:origin.x,z:origin.z+3.56};
    const eye=[outside.x,floor+2.03,outside.z];
    return {eye,look:a.look.map((v,i)=>v+eye[i]-a.eye[i]),fov:a.fov};
  }
  // Preserve a non-degenerate viewing axis even when the two headings oppose.
  function shot(a,b,t,route){
    const vector=o=>[o.eye[0]-o.look[0],o.eye[2]-o.look[2]];
    const [u,v]=vector(a),[x,z]=vector(b),start=Math.atan2(u,v);
    const yaw=start+Math.atan2(x*v-z*u,x*u+z*v)*t;
    const length=lerp(Math.hypot(u,v),Math.hypot(x,z),t);
    const look=a.look.map((h,i)=>lerp(h,b.look[i],t)),k=4*t*(1-t);
    const eye=[look[0]+Math.sin(yaw)*length+k*route[0],
      lerp(a.eye[1],b.eye[1],t)+k*route[1],look[2]+Math.cos(yaw)*length+k*route[2]];
    return {eye,look,fov:lerp(a.fov,b.fov,t)};
  }
  // Plan once, against the actual transformed roof, native meshes and floor.
  function plan(a,b,v){
    const tent=root.PVT_RAVE_TENDAS?.active?.(),walk=root.PVT_WALKABLE,site=root.PVT_RAVE_SITE;
    const layout=v.n?.layout,limit=Math.max(a.eye[1],b.eye[1]);
    const tests=Math.max(32,Math.min(180,Math.ceil((dist(a.eye,b.eye)+12)/.32)));
    const safe=route=>{
      let previous=a.eye;
      for(let i=1;i<=tests;i++){
        const point=shot(a,b,i/tests,route).eye,[x,y,z]=point;
        const floor=v.heightAt?.(x,z)??-Infinity;
        if(y<floor+.18)return false;
        if(tent){
          const hit=walk?.cameraHit?.(tent,point,previous);
          if(Number.isFinite(hit)&&hit>=0&&hit<1)return false;
        }
        if(y-floor<14){
          if(walk?.blocked?.(x,z,.12,y-.12,.24))return false;
          if(layout&&site?.officeVolume?.(layout.site?.cabin,x,z,.12,y-.12,.24,v.heightAt))return false;
          if(layout?.site?.frames?.gate&&y-floor>=2.22&&y-floor<4.5){
            const p=layout.site.frames.gate.local(x,z);
            if(Math.abs(p.z-15.5)<.34&&p.x>-65.9&&p.x< -55.13)return false;
          }
        }
        previous=point;
      }
      return true;
    };
    const straight=[0,0,0];if(safe(straight))return straight;
    for(const h of [2,5,9])if(safe([0,h,0]))return [0,h,0];
    const yaw=Math.atan2(a.eye[0]-a.look[0],a.eye[2]-a.look[2]);
    for(const r of [3,7,12,18,26,36])for(const k of [0,1,-1,2,-2,3,-3,4]){
      const angle=yaw+k*Math.PI/4;
      for(const h of [0,Math.max(-9,-(limit-a.eye[1])*.21),2.5]){
        const detour=[Math.sin(angle)*r,h,Math.cos(angle)*r];
        if(safe(detour))return detour;
      }
    }
    return null;
  }
  function create(){
    let last=0,matrix=null,current=null,held=new Set(),inset=0,bottom=0,depotShot=false,regional=false;
    const extent=()=>Math.min(360,Math.max(232,298*innerHeight/Math.max(1,innerWidth)));
    let groundLift=0;
    const target={x:-59,z:3,y:2.8,pitch:.68,yaw:0,d:24,fov:45};
    const view=(x,y,z)=>project(matrix,innerWidth,innerHeight,x,y,z);
    const ground=(x,y,z)=>plane(matrix,innerWidth,innerHeight,x,y,z);
    const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    function focus(id,v,instant=false){
      depotShot=id==='depot';
      regional=id==='region'||id.startsWith('region:');
      if(regional){
        const city=root.PVT_RAVE_STANDARD_MAPS?.stage?.region,shot=(city??root.PVT_RAVE_LITORAL).views[id.slice(7)];
        let [x,z,d,pitch,yaw,fov]=shot?shot.slice(2):[...(city?.overview||[-5,30]),extent(),1.449,0,48];
        if(id==='region:festa'){
          const lot=v.kit.lot;
          d=Math.max(d,lot.depth*1.52,lot.width*1.18);
          z=Math.min(z,(lot.back+16)*.5);
        }
        if(id==='region:mata'){
          const edge=root.PVT_RAVE_LITORAL.forestEdge;
          x=edge.x-1.16;z=edge.z-1.38;d=13.8;pitch=.231;yaw=edge.angle;fov=51;
        }
        groundLift=id==='region:mata'?2.36:id==='region:restinga'?1.15:1.66;
        const y=shot?(v.heightAt(x,z)+groundLift):3.24;
        Object.assign(target,{x,y,z,d,pitch,yaw,fov});
        nextFocus(instant);
        return;
      }
      const grove=v.bosque,grovePa=id==='bosque-pa'||id.startsWith('bosque-pa:');
      if(grove?.bought&&(grovePa||id==='bosque-generator'||id==='bosque')){
        const chosen=grovePa&&grove.rackPins?.find(r=>r.slot===id.slice(10));
        const P=id==='bosque-generator'?grove.anchors.generator:chosen||grove.anchors.pa;
        const pos={x:P.x,z:P.z},h=v.heightAt?.(pos.x,pos.z)??2.3;
        const f=v.site?.frames?.bosque,yaw=(f?.yaw||0)+(chosen?(chosen.side==='e'?-.22:.22):id==='bosque-generator'?.26:.10);
        const width=Math.max(.62,Math.min(1,(innerWidth-inset)/innerHeight/1.03));
        Object.assign(target,{...pos,y:h+(id==='bosque-generator'?.57:grovePa?1.32:1.4),
          d:(id==='bosque-generator'?6.9:grovePa?chosen?7.8:10.5:12.8)/width,
          pitch:grovePa?.355:id==='bosque-generator'?.43:.48,yaw,fov:43});
        nextFocus(instant);return;
      }
      const s=v.space,tier=s.tier,wide=Math.min(1,Math.max(.54,(innerWidth-inset)/innerHeight/1.3));
      const lot=v.kit.lot,site=v.site||root.PVT_RAVE_SITE.plan(lot);
      const {offset,food,wc,cabin,circus}=site,g=site.land.generator;
      const next=(v.construction?root.PVT_RAVE_BUILD.lots:root.PVT_RAVE_WORKSHOP.plots)[lot.tier+1]||lot;
      const height=(x,z)=>v.heightAt?.(x,z)??2.2955;
      const base=height(g.x,g.z),b=offset.bar.x,bar=root.PVT_RAVE_SITE.barPoint(site,b-49.29,4.46);
      // Fit the outside feet and the top cabinets in the remaining viewport.
      const aspect=Math.max(.45,(innerWidth-inset)/innerHeight),half=Math.tan(43*Math.PI/360);
      const side=tier>2?9.6:tier===2?8.7:6.64,clear=[3.18,3.85,4.68,5.68,6.65][tier];
      const span=Math.max((side+1.6)/(aspect*half),13.8+tier)+.72+clear*.38;
      const focusBay=id.startsWith('rack:')&&v.bench?.front?.slots.find(p=>p.id===id.slice(5));
      const center=focusBay?.pose,dir=center?Math.sign(-59-center.x):0;
      const preset={
        overview:[-59,3.05,Math.min((s.front+12.2)/2,6-lot.tier*1.65),Math.max(28+tier*2.7,[28,32,39,47.5,56][lot.tier]),.728+.028*lot.tier,0,46],
        stage:[-59,3+s.height*.28,s.z,Math.max(14,2*s.width+7.2),.48,.095,44],
        audio:[-59,2.76+clear*.22,s.front-.6,span,.43,0,43],
        rack:center&&[center.x,height(center.x,center.z)+clear*.41,center.z,Math.max(8.85,clear*1.77),.268,.256*dir,43],
        audition:[-59,3.08,Math.min(4.1,(s.front+11.6)/2),Math.max(19.5,18.5+tier*3.6),.83,0,47],
        show:[-59,3.55+s.height*.23,s.front-1.2,Math.max(17,2*s.width+7.1),.46,-.12,42],
        canopy:[-59,4.8,4.6,24,.73,-.29,43],
        land:[(next.left+next.right)/2,3.22,(next.back+12.2)/2,Math.max(39,next.depth*1.61,next.width*.94),1.112,-.045,46],
        generator:v.managing?[g.x+.18,base+.94,g.z+.17,5.65,.584,-.184,44]:[g.x+.14,base+.95,g.z+1.12,7.48,.646,.33,46],
        bar:[bar.x,height(bar.x,bar.z)+1.19,bar.z,9.19,.315,site.court?-.5*Math.PI+.264:.264,42],
        food:[food.x-.28,height(food.x,food.z)+1.42,food.z-.16,8.15,.29,-1.36,44],
        wc:[wc.x+.41,height(wc.x,wc.z)+1.36,wc.z+wc.gap*.5,7.25,.301,1.35,44],
        depot:site.depot&&[site.depot.x,height(site.depot.x,site.depot.z)+1.24,site.depot.z+1.40,11.35,.363,-.438,49],
        office:cabin&&[cabin.x,height(cabin.x,cabin.z)+1.33,cabin.z+.3,6.46,.204,-.166,42],
        camping:site.camping&&[root.PVT_RAVE_CAMPING.centre,height(root.PVT_RAVE_CAMPING.centre,33.2)+.61,33.2,16.8,.86,Math.PI-.13,48],
        circus:circus&&[circus.x,height(circus.x,circus.z)+1.54,circus.z+.56,8.18,.211,.281,43],
        bosque:[-33.5,3.18,-22.6,12.8,.49,.12,44],
        gate:v.managing?[-62.34,3.46,16.79,12.6,.459,.165,45]:[-62.3,3.98,16.95,10.36,.295,.215,44]
      };
      let [x,y,z,d,pitch,yaw,fov]=focusBay?preset.rack:preset[id]||preset.overview;
      if(site.frames){
        const owner=({show:'stage',art:'stage',audio:'stage',audition:'stage',projects:'stage'})[id]||id;
        const a=site.frames[v.targetUnit]&&root.PVT_RAVE_BUILD.group(v.targetUnit)===owner?site.frames[v.targetUnit]:site.frames[owner];
        if(id==='land'){
          // At the near fence perspective is widest. Fit it in the space left
          // by the drawer, and both ends between the header and bottom strip.
          fov=48;pitch=1.246;yaw=0;
          const lens=innerHeight/(2*Math.tan(fov*Math.PI/360)),cos=Math.cos(pitch),sin=Math.sin(pitch);
          const head=Math.min(121,innerHeight*.19),foot=Math.min(124,innerHeight*.19);
          const near=lens*sin/(innerHeight*.5-foot)+cos,far=lens*sin/(innerHeight*.5-head)-cos;
          const reach=next.depth*far/(near+far),across=Math.max(170,innerWidth-inset-44);
          d=Math.max(reach*near,reach*cos+lens*next.width/across);
          x=(next.left+next.right)*.5-inset*reach*cos/(2*lens);
          z=next.front-reach;y=height(x,z)+.25;
        }else if(id==='arrivals'){
          // Both ends of the walking route, from the parking bays to the gate.
          const aspect=(innerWidth-inset-26)/innerHeight;
          x=-78;z=24.3;y=height(x,z)+.55;pitch=1.13;yaw=0;fov=48;
          d=Math.max(43*innerHeight/Math.max(174,innerHeight-144),56/Math.max(.38,aspect))*1.17;
        }else if(id==='roof-plan'&&site.frames.stage){
          const a=site.frames.stage,p=a.at(-59,4+(v.n.layout.pisteZ||0));
          x=p.x;z=p.z;y=height(x,z)+2.45;pitch=1.15;yaw=a.yaw;fov=47;
          const width=Math.max(196,innerWidth-inset-42),room=Math.max(180,innerHeight-138-bottom);
          d=Math.max(42,34*innerHeight/width,31*innerHeight/room);
        }else if(id==='overview'||id==='roadside'||id==='entrance'){
          const field=v.n.layout.lot;
          const district=id==='roadside',entry=id==='entrance';
          const front=district?33.6:entry?23.5:field.front+(site.depot?15.6:2.1),
            back=district?11.7:entry?3.4:field.back;
          const width=district?29:entry?27:field.width+1.8,h=front-back;
          const horizontal=width/Math.max(.38,(innerWidth-inset-26)/innerHeight);
          const vertical=h*innerHeight/Math.max(174,innerHeight-148-Math.max(0,bottom-20));
          x=district?-68:entry?-61.5:(field.left+field.right)/2;
          z=(front+back)*.5+h*.037;
          y=height(x,z)+.53;d=Math.max(vertical,horizontal)*1.167;
          pitch=district||entry?1.174:1.246;yaw=0;fov=48;
        }else if(focusBay){
          const stage=site.frames.stage;
          if(stage)yaw=stage.yaw+Math.sign(-59-stage.local(x,z).x)*.256;
        }else if(a){
          if(['stage','gate','bosque'].includes(owner)){
            const q=a.at(x,z);x=q.x;z=q.z;y+=a.lift;
          }else if(owner==='canopy'){
            x=a.x;z=a.z;y=height(x,z)+3.4;
            const dim=v.n.layout.tent?.dimensions;
            if(dim){
              // Frame the near feet as well as the ridge beside the catalogue drawer.
              y=height(x,z)+dim[2]*.46;
              d=Math.max(24,2.6+1.64*Math.max(dim[0],dim[1]));
            }
          }else if(['bar','wc','food'].includes(owner)){
            const primary=site.frames[owner],q=primary.local(x,z),r=a.at(q.x,q.z);
            x=r.x;z=r.z;y=height(x,z)+(owner==='wc'?1.36:owner==='food'?1.42:1.19);
          }
          yaw+=a.yaw;
        }else if(owner==='canopy'&&site.frames.stage){
          const stage=site.frames.stage,q=stage.at(x,z+v.n.layout.pisteZ);
          x=q.x;z=q.z;yaw+=stage.yaw;
        }
        if(current)yaw+=tau*Math.round((current.yaw-yaw)/tau);
      }
      const framed=depotShot||id==='camping'||id==='audio'||site.frames&&['overview','roadside','entrance','arrivals','land','roof-plan'].includes(id);
      Object.assign(target,{x,y,z,d:Math.min(174,framed?d:d/wide),pitch,yaw,fov});
      nextFocus(instant);
    }
    function setDrawer(width,height=0){inset=width;bottom=height;}
    // Keep the camera over the usable region. Opening the lens reserves room
    // for both edges of the frame. Lowering it brings the eye closer to land.
    function framing(){
      const a=innerWidth/Math.max(1,innerHeight),f=target.d*Math.tan(target.fov*Math.PI/360);
      const c=Math.abs(Math.cos(target.yaw)),s=Math.abs(Math.sin(target.yaw));
      const spanX=f*(a*c+s),spanZ=f*(a*s+c);
      const x=clamp(265-spanX,13,118),z=clamp(261-spanZ,16,108);
      target.x=clamp(target.x,-x,x);
      target.z=clamp(target.z,Math.max(-99,23-z),Math.min(118,23+z));
      const k=clamp((target.d-88)/143,0,1);
      target.pitch=Math.max(target.pitch,.19+1.116*k);
      const dx=Math.sin(target.yaw)*target.d,dz=Math.cos(target.yaw)*target.d;
      const cap=(p,dir)=>Math.abs(dir)<.01?1:(165-Math.sign(dir)*p)/Math.abs(dir);
      target.pitch=Math.max(target.pitch,Math.acos(clamp(Math.min(cap(target.x,dx),cap(target.z,dz)),0,1)));
    }
    function pan(dx,dz){
      const c=Math.cos(target.yaw),s=Math.sin(target.yaw);
      target.x=clamp(target.x+dx*c+dz*s,-118,118);
      target.z=clamp(target.z+dz*c-dx*s,-99,118);
    }
    function drag(dx,dy,orbit){
      if(orbit){
        target.yaw-=dx*.0068;
        target.pitch=clamp(target.pitch+dy*.005,.19,1.49);
        if(dy<0&&target.d>88)target.d=Math.min(target.d,88+(target.pitch-.19)*128.14);
      }else pan(-dx*target.d/innerHeight,-dy*target.d/innerHeight/Math.max(.55,Math.sin(target.pitch)));
    }
    function zoom(delta){
      target.d=clamp(target.d*Math.exp(clamp(delta,-500,500)*.00132),4.8,extent());
    }
    let phase=0,speed=0,top=null,route=null,goal=false,seconds=1;
    let refocus=null;
    function nextFocus(instant){
      if(!current||!phase&&(instant||reduced)){
        current={...target};refocus=null;
      }else if(phase>0){
        // Retarget a high view without a one-frame lurch after regional E.
        const span=Math.hypot(current.x-target.x,current.z-target.z,current.d-target.d);
        refocus={start:{...current},t:0,seconds:clamp(.35+span*.006,.42,1.55)};
      }
    }
    function camera(v){
      const req=frameInput;
      if(!req)return compose(v);
      if(!v?.started){
        top=route=refocus=null;phase=speed=0;goal=false;return compose(v);
      }
      const on=!!(v.managing||v.focus),from=req.operator;
      if(on){
        const shotNow=compose(v);
        top=shotNow?.camera??top;
        if(!top)return null;
      }else held.clear();
      if(!on&&!phase){top=route=current=refocus=null;goal=false;speed=0;return null;}
      if(!top)return null;
      if(!route||on!==goal&&(phase===0||phase===1)){
        const exit=porch(from,v);
        const curve=plan(exit||from,top,v);
        route=curve&&{curve,exit};
        seconds=(clamp(.84+dist(from.eye,top.eye)*.009,.9,2.25)+(exit ? .50 : 0))*(req.reducedMotion?1.15:1);
      }
      if(!route){
        req.progress=phase===1?1:0;
        return phase===1?{camera:top,showActor:false}:null;
      }
      goal=on;
      const dir=on?1:-1;
      let left=req.dt;
      while(left>1e-9){
        const h=Math.min(left,1/120),next=speed+clamp(dir-speed,-h/.066,h/.066);
        phase=clamp(phase+(speed+next)*h/(2*seconds),0,1);speed=next;left-=h;
        if(phase===1&&speed>0||phase===0&&speed<0)speed=0;
      }
      const progress=phase<=0?0:phase>=1?1:clamp(blend(phase),0,1);
      req.progress=progress;
      req.direction=on&&phase<1?'up':!on&&phase>0?'down':'idle';
      if(!on&&!phase){current=route=top=refocus=null;return null;}
      if(phase===1)return {camera:top,showActor:!v.managing};
      const pose=!route.exit?shot(from,top,progress,route.curve):
        phase<.24?shot(from,route.exit,blend(phase/.24),[0,0,0]):
          shot(route.exit,top,blend((phase-.24)/.76),route.curve);
      if(v.heightAt)pose.eye[1]=Math.max(pose.eye[1],v.heightAt(pose.eye[0],pose.eye[2])+.18);
      return {camera:pose,showActor:true};
    }
    function compose(v){
      if(!v)return null;
      const time=(frameInput?.timeMs??performance.now())/1000,dt=frameInput?.dt??clamp(time-last,0,.15);last=time;
      if(v.started&&!v.managing){
        held.clear();
        if(!v.focus){current=null;return null;}
      }
      if(!v.started){
        const s=v.space,a=innerWidth/innerHeight,drift=reduced?0:Math.sin(time*.125);
        const d=Math.max(14.85,2.36*s.width+6.04)*clamp(1.46/a,1,1.58);
        const angle=-.176+.027*drift,yaw=Math.sin(angle),pitch=.176+drift*.008;
        const shift=d*Math.min(.275,a*.157),x=-59-shift*Math.cos(angle),z=s.front-1.54+shift*yaw;
        const look=[x,2.57+s.height*.36,z];
        return {showActor:false,camera:{look,eye:[x+d*yaw,look[1]+d*pitch,z+d*Math.cos(angle)],fov:43}};
      }
      const rate=dt*target.d*.58;
      pan((+held.has('KeyD')-held.has('KeyA'))*rate,(+held.has('KeyS')-held.has('KeyW'))*rate);
      target.yaw+=(+held.has('KeyQ')-held.has('KeyE'))*dt*1.28;
      if(target.d>56)framing();
      const away=target.x< -109||target.x> -16||target.z< -50||target.z>33;
      if((regional||away)&&v.heightAt){
        const aim=v.heightAt(target.x,target.z);
        const k=clamp((target.d-69)/54,0,1);
        target.y=(1-k)*Math.max(.58,aim+(regional?groundLift:1.66))+3.24*k;
      }
      current??={...target};
      const ease=frameInput?1-Math.exp(-dt*(frameInput.reducedMotion?9:13)):reduced?1:1-Math.exp(-dt*13);
      if(frameInput&&refocus){
        refocus.t=Math.min(1,refocus.t+dt/refocus.seconds);
        const k=blend(refocus.t);
        for(const field in target)current[field]=lerp(refocus.start[field],target[field],k);
        if(refocus.t===1)refocus=null;
      }else for(const k in target)current[k]+=(target[k]-current[k])*ease;
      const {x,y,z,d,pitch,yaw,fov}=current,c=Math.cos(yaw),s=Math.sin(yaw);
      // Asymmetric framing without changing projection or stretching the world.
      const half=d*Math.tan(fov*Math.PI/360);
      const shift=inset/innerHeight*half,up=bottom/innerHeight*half;
      const look=[x+c*shift+up*Math.sin(yaw)*Math.sin(pitch),y-up*Math.cos(pitch),z-s*shift+up*c*Math.sin(pitch)];
      const eye=[(depotShot?x:look[0])+s*d*Math.cos(pitch),(depotShot?y:look[1])+d*Math.sin(pitch),(depotShot?z:look[2])+c*d*Math.cos(pitch)];
      if((regional||away||d>90)&&v.heightAt)eye[1]=Math.max(eye[1],1.24,v.heightAt(eye[0],eye[2])+1.34);
      return {camera:{look,fov,eye},showActor:!v.managing};
    }
    return {camera,focus,pan,drag,zoom,view,ground,setDrawer,held,
      surveyHeight:()=>current?clamp((current.d*Math.sin(current.pitch)-43)/160,0,1)*.74:0,
      frame(opt){matrix=opt.vp;},get pitch(){return current?.pitch||0;},get yaw(){return (current?.yaw||0)%tau;}};
  }
  root.PVT_RAVE_DIRECTOR=Object.freeze({create,project,plane,transition,sample});
})(globalThis);
