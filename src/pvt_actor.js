/* One visual avatar and one mount. Grounded movement uses actual support heights. */
(function(root){'use strict';
 function create(scene,renderer){const start=root.TAISKAR_PVT_DATA.exit,state={x:start.x,z:start.z,y:scene.floor(start.x,start.z),heading:-Math.PI/2},ride={phase:'off',elapsed:0,busy:false},duration=root.PVT_VEHICLE?.boardingDuration||1.1675676157180215,R=root.PVT_AVATAR?.height ? .35 : .45,H=root.PVT_AVATAR?.height||1.7,STEP=.30;let velocity=0,grounded=true,lastY=state.y,pose={moving:false,speed:0,running:false,airborne:false},vx=0,vz=0,gaitPhase=0,moveBlend=0,runBlend=0,landBlend=0,lastSpeed=0;const original=!!root.PVT_AVATAR;
  const surface=(x,z,limit)=>{const floor=scene.support?scene.support(x,z,limit,R):scene.floor(x,z),w=root.PVT_WORLD_CORE;return w?.island&&ride.phase==='riding'?Math.max(floor,w.waterLevel):floor;},blocked=(x,z,y)=>scene.collides(x,z,R,y,H);
  async function toggleMount(){if(ride.busy||!grounded)return false;root.PVT_EMOTE_CONTROLLER?.stop();if(ride.phase==='off'){ride.busy=true;try{if(!await renderer.prepareNativeMount(root.PVT_VEHICLE?.id||'22011',root.PVT_AVATAR?'pvt-operator':'S023'))return false;ride.phase='boarding';ride.elapsed=0;}finally{ride.busy=false;}}else if(ride.phase==='riding'){const w=root.PVT_WORLD_CORE;if(w?.island&&scene.floor(state.x,state.z)<w.waterLevel-.65)return false;ride.phase='leaving';ride.elapsed=0;}return true;}
  function leap(){if(grounded&&ride.phase==='off'&&!ride.busy){velocity=6.5;grounded=false;}}
  function tick(dt,keys,angle,control={}){dt=Math.max(0,Math.min(.05,dt));if(!Number.isFinite(dt))return pose;
   // External relocation (map load/editor/flight) cancels stale vertical momentum.
   if(Math.abs(state.y-lastY)>.001){velocity=0;vx=0;vz=0;grounded=Math.abs(state.y-surface(state.x,state.z,state.y+.06))<.08;}
   const allowed=!ride.busy&&!['boarding','leaving'].includes(ride.phase),forward=(keys.has('w')?1:0)-(keys.has('s')?1:0),side=(keys.has('d')?1:0)-(keys.has('a')?1:0),n=Math.hypot(forward,side)||1,running=keys.has('shift'),speed=allowed?(ride.phase==='riding'?(running?11:8):original?(running?5.4:1.85):(running?7:4)):0;let dx=(-Math.sin(angle)*forward+Math.cos(angle)*side)/n*speed,dz=(-Math.cos(angle)*forward-Math.sin(angle)*side)/n*speed;const startX=state.x,startZ=state.z,startHeading=state.heading,wasGrounded=grounded;if(original&&ride.phase==='off'){const gain=1-Math.exp(-dt/((forward||side)?.12:.085));vx+=(dx-vx)*gain;vz+=(dz-vz)*gain;if(Math.hypot(vx,vz)<.005&&!forward&&!side)vx=vz=0;dx=vx;dz=vz;}let moving=false;
   const steps=Math.max(1,Math.ceil(dt/.01)),step=dt/steps;
   for(let i=0;i<steps;i++){
    // Integrate vertical first: a jump can clear an edge rather than remain blocked in 2D.
    const before=state.y;velocity-=18*step;let next=before+velocity*step;
    if(velocity>0&&scene.ceiling){const roof=scene.ceiling(state.x,state.z,before+H,next+H,R);if(roof<next+H-.0001){next=Math.max(before,roof-H-.005);velocity=0;}}
    const ground=surface(state.x,state.z,before+.035);
    if(velocity<=0&&next<=ground){next=ground;velocity=0;grounded=true;}else grounded=false;
    state.y=next;
    for(const[axis,delta]of [['x',dx*step],['z',dz*step]]){if(!delta)continue;const x=axis==='x'?state.x+delta:state.x,z=axis==='z'?state.z+delta:state.z;
     const terrain=scene.floor(x,z),base=grounded?Math.max(state.y,terrain):state.y,top=surface(x,z,base+(grounded?STEP:0)),rise=grounded&&top>state.y+.001?top:state.y;
     if(!blocked(x,z,rise)){state[axis]+=delta;if(grounded&&rise>state.y)state.y=rise;moving=true;}
    }
   }
   if(original&&(ride.phase==='off'||Number.isFinite(control.heading))){const target=Number.isFinite(control.heading)?control.heading:moving?Math.atan2(dx,dz):state.heading,delta=Math.atan2(Math.sin(target-state.heading),Math.cos(target-state.heading));state.heading+=delta*(1-Math.exp(-dt*14));}else if(moving)state.heading=Math.atan2(dx,dz);
   if(ride.phase!=='off'){ride.elapsed+=dt;if(ride.elapsed>=duration&&ride.phase==='boarding'){ride.phase='riding';ride.elapsed=0;}else if(ride.elapsed>=duration&&ride.phase==='leaving'){ride.phase='off';ride.elapsed=0;}}
   lastY=state.y;if(original){const travel=Math.hypot(state.x-startX,state.z-startZ),actual=dt>0?travel/dt:0;moving=travel>1e-6;const gain=1-Math.exp(-dt*12);moveBlend+=((moving?Math.min(1,actual/1.5):0)-moveBlend)*gain;runBlend+=((running&&moving?1:0)-runBlend)*gain;if(moving&&grounded)gaitPhase=(gaitPhase+travel/(1.4+runBlend*1.7))%1;landBlend=(!wasGrounded&&grounded)?1:landBlend*Math.exp(-dt*15);const c=Math.cos(state.heading),sn=Math.sin(state.heading),len=Math.max(.001,Math.hypot(dx,dz));pose={moving,speed:moving?actual:0,running,airborne:!grounded,verticalSpeed:velocity,acceleration:dt>0?(actual-lastSpeed)/dt:0,turnRate:dt>0?Math.atan2(Math.sin(state.heading-startHeading),Math.cos(state.heading-startHeading))/dt:0,gaitPhase,moveBlend,runBlend,landBlend,forward:(dx*sn+dz*c)/len,side:(dx*c-dz*sn)/len,original:true};lastSpeed=actual;}else pose={moving,speed:moving?speed:0,running,airborne:!grounded};return pose;
  }
  return{state,ride,tick,leap,toggleMount,pose:()=>({...pose}),mountPose:()=>ride.phase==='off'?null:{id:root.PVT_VEHICLE?.id||'22011',phase:ride.phase,progress:ride.phase==='riding'?1:ride.phase==='leaving'?1-Math.min(1,ride.elapsed/duration):Math.min(1,ride.elapsed/duration),elapsed:ride.elapsed,moving:pose.moving,running:pose.running}};
 }
 root.PVT_ACTOR=Object.freeze({create});
})(globalThis);
