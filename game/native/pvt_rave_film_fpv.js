/* FPV for liveObjects' existing mesh batch. XZ in metres. Screen previews
 * come from the same native triangle stream, with no second WebGL context. */
(function(root){
  'use strict';
  const C=root.PVT_VIDEO_CORE,R=root.PVT_RAVE_FILM_RECORD,M=root.PVT_RAVE_MESH;
  const carbon='253341',steel='82959e',black='111a22',ice='c5efe8';
  function berth(site,floor){
    const q=site?.cabin;if(!q)return null;
    const f=q.frame,theta=f?.yaw||0,c=Math.cos(theta),s=Math.sin(theta);
    // The case is airborne above the controller, behind the screen plane.
    // The desk and roof use the cabin centre's floor, not the sloping earth below each leg.
    const x=q.x-1.32*c-1.14*s,z=q.z-1.14*c+1.32*s,y=floor(q.x,q.z);
    return C.pose({position:[x,y+1.82,z],yaw:theta,pitch:0,roll:0,fov:66});
  }
  // Approach along the open front, never descend through the covered desk.
  function approach(d){
    const [x,y,z]=d.position;
    return {...d,position:[x+4.55*Math.sin(d.yaw),y,z+4.55*Math.cos(d.yaw)]};
  }
  // The camera/flight volume already covers the solid desk and wall. These
  // local tabletop pieces additionally protect the FPV hull and its click ray.
  const tabletop=[
    [0,-1.415,.651,.065,1.151,1.919],[0,-1.53,.185,.134,.925,1.53],
    [-.17,-.875,.38,.128,.925,.963],[.432,-.88,.16,.13,.925,1.004],
    [.956,-1.196,.112,.166,.925,1.526],[1.684,-1.196,.112,.166,.925,1.526],[-1.32,-1.14,.46,.35,.925,.943]
  ];
  function furnishing(site,ground,x,z,r,feet,top,skipScreen=false){
    const q=site?.cabin;if(!q||Math.abs(q.x-x)>4||Math.abs(q.z-z)>4)return false;
    const theta=q.frame?.yaw||0,c=Math.cos(theta),s=Math.sin(theta),
      u=(x-q.x)*c-(z-q.z)*s,v=(x-q.x)*s+(z-q.z)*c,y=ground(q.x,q.z);
    return tabletop.some(([a,b,w,d,lo,hi],i)=>(!skipScreen||i!==0)&&feet<y+hi&&top>y+lo&&
      Math.hypot(Math.max(0,Math.abs(u-a)-w),Math.max(0,Math.abs(v-b)-d))<r);
  }
  function frame(p){const [tx,lift,tz]=p.position;return {tx,lift,tz,c:Math.cos(p.yaw),s:Math.sin(p.yaw)};}
  function idle(d,bob=0){
    return {...d,position:[d.position[0],d.position[1]+bob,d.position[2]]};
  }
  function model(b,id,pose,{low=false,night=true,rotor=0,parked=false}={}){
    const d=R.find(id);R.assert(d,'Modelo de drone ausente.');
    const {shell,rim,led,trim}=d,beamMat=parked?15:8;
    const n=low?5:9,motor=low?6:12;
    const {box,rod,face,halo}=b;
    b.within(frame(pose),()=>{
      // Exposed impact rails, two carbon plates and a strapped battery.
      box(0,-.032,0,.165,.018,.286,black,15);
      box(0,-.014,-.012,.155,.069,.24,shell,15);
      box(0,.055,0,.178,.012,.278,carbon,15);
      box(0,.067,-.01,.126,.054,.187,shell,15);
      for(const k of [-1,1]){
        box(0,.064,k*.051-.011,.133,.061,.021,black,15);
        box(k*.082,-.018,-.007,.012,.044,.218,rim,15);
        box(k*.093,-.027,-.019,.008,.015,.214,led,beamMat);
        rod([k*.079,-.093,-.108],[k*.079,-.093,.115],.009,carbon,15,n);
        for(const j of [-1,1])rod([k*.079,-.089,j*.086],[k*.055,-.022,j*.108],.008,steel,15,n);
        rod([k*.048,.041,-.104],[k*.078,.144,-.174],.006,black,15,n);
        rod([k*.078,.144,-.174],[k*.091,.177,-.199],.009,rim,15,n);
      }
      // The camera housing tilts around its horizontal pin. The lens faces +Z.
      const pitch=pose.pitch,axis=t=>[0,.013+t*Math.sin(pitch),.137+t*Math.cos(pitch)];
      box(0,-.032,.126,.114,.093,.066,black,15);
      rod([-.07,.014,.135],[.07,.014,.135],.029,shell,15,n);
      rod(axis(.016),axis(.058),.048,carbon,15,motor,.043);
      rod(axis(.058),axis(.063),.043,rim,15,motor,.039);
      rod(axis(.063),axis(.071),.039,'142842',16,motor,.034);
      rod(axis(.071),axis(.073),.034,'254568',16,motor,0);
      rod(axis(.073),axis(.074),.013,'8bd7db',8,motor,0);
      // Counter-rotating diagonals. Three balanced tipped blades on each bell.
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const x=.218*sx,z=.185*sz,at=(y,r=0,a=0)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
        rod([sx*.042,-.008,sz*.037],at(-.005),.033,carbon,15,n,.023);
        rod([sx*.081,.009,sz*.068],at(.01),.012,shell,15,n);
        rod(at(-.033),at(-.003),.04,black,15,motor,.045);
        rod(at(-.003),at(.019),.046,shell,15,motor);
        rod(at(.019),at(.031),.046,led,beamMat,motor);
        rod(at(.031),at(.053),.046,carbon,15,motor,.022);
        rod(at(.054),at(.078),.017,steel,15,n,.001);
        if(!low&&night)halo(at(.025),.135,led,.28);
        const side=sx*sz;
        for(let j=0;j<3;j++){
          const a=side*rotor+j*2*Math.PI/3+sx*1.34+sz*.7;
          const blade=(r,y,o)=>at(y,r,a+side*o);
          const l=blade(.112,.056,-.025),r=blade(.115,.068,.294);
          face(blade(.015,.06,-.36),l,r,blade(.026,.069,.55),trim==='racing'?'568592':shell,15);
          face(l,blade(.142,.056,.082),blade(.138,.069,.35),r,rim,15);
        }
        if(trim==='arches'){
          const count=low?7:13;
          const local=(t,y)=>at(y,.166,Math.atan2(z,x)-1.4+2.8*t/count);
          for(let j=0;j<count;j++){
            face(local(j,.041),local(j+1,.041),local(j+1,.068),local(j,.068),shell,15);
            face(local(j,.068),local(j+1,.068),local(j+1,.078),local(j,.078),led,beamMat);
          }
          for(const t of [0,count])rod(at(-.012),local(t,.045),.006,carbon,15,n);
        }
      }
      box(0,.005,-.14,.123,.021,.007,led,beamMat);
      if(!low){
        // Flush indicator bar and vented side covers on the battery.
        box(0,.121,-.009,.071,.003,.034,black,15);
        for(let k=0;k<4;k++)box((k-1.5)*.014,.124,-.009,.009,.003,.015,k===3?steel:led,beamMat);
        for(const side of [-1,1])for(let k=0;k<3;k++)
          box(.063*side,.075,(k-1)*.019-.009,.003,.034,.012,carbon,15);
      }
      if(trim==='racing')for(const k of [-1,1])box(.034*k,.121,-.01,.013,.006,.182,rim,15);
      if(trim==='fins')for(const k of [-1,1]){
        const a=k*.072;
        face([a,.046,-.06],[a,.038,-.205],[a*1.44,.185,-.213],[a*1.24,.154,-.137],shell,15);
        rod([a*1.24,.154,-.137],[a*1.44,.185,-.213],.009,led,beamMat,n);
      }
    });
  }
  function draw(b,film,state,opt){
    if(!film||!state.film)return;
    // A daytime/read-only exhibition is not a flight/transaction permission.
    const d=state.dock||opt?.idleDock;
    const pose=film.mode==='dock'&&d?idle(d,film.idleBob):
      !state.closed&&film.visible?film.pose:null;
    if(pose)model(b,state.film.active,pose,{...opt,rotor:film.rotor||0});
    const depot=opt?.storage;
    if(!depot)return;
    // The catalog fixes shelf order. Purchased receipts remain authoritative;
    // changing the deployed model only exchanges which chassis are stored.
    const spare=R.catalog.filter(d=>d.id!==state.film.active&&state.owned?.includes(d.id));
    if(!spare.length)return;
    const slots=root.PVT_RAVE_DEPOT_ART?.fpvSlots(depot.site,depot.view,depot.floor)||[];
    for(let i=0;i<Math.min(spare.length,slots.length);i++)
      model(b,spare[i].id,slots[i],{low:opt.low,night:false,rotor:i*.7,parked:true});
  }
  function hit(state,film,{vp,width,height,x,y,eye,clear}){
    if(!(state.nearDrone??state.local)||state.frozen||!state.canPilot||!film?.visible||film.mode!=='dock'||!state.dock||
       !state.film||!Array.isArray(eye)||typeof clear!=='function')return false;
    const p=idle(state.dock,film.idleBob).position,project=root.PVT_RAVE_DIRECTOR.project;
    const center=project(vp,width,height,...p);
    if(!center||!clear(eye,p))return false;
    const edges=[[.37,0,0],[0,.16,0],[0,0,.34]].map(e=>project(vp,width,height,...e.map((a,i)=>p[i]+a)));
    const extent=k=>Math.max(11,...edges.filter(Boolean).map(e=>Math.abs(e[k]-center[k])));
    return ((x-center.x)/extent('x'))**2+((y-center.y)/extent('y'))**2<=1;
  }
  // Meter-space hulls based on model() body, lens, propeller sweep and trim.
  // The camera lives on +Z. Keep gaps between chassis and rotors unselectable.
  const transform={
    point(p,[u,y,v]){
      const {tx,lift,tz,c,s}=p;return [tx+u*c+v*s,lift+y,tz+v*c-u*s];
    },
    local(p,[x,y,z]){
      const {tx,lift,tz,c,s}=p,dx=x-tx,dz=z-tz;return [dx*c-dz*s,y-lift,dx*s+dz*c];
    }
  };
  const droneHull=Object.freeze(R.catalog.map(({id,trim})=>{
    const hull=[
      [[-.092,-.096,-.153],[.092,.126,.145]], // body, frame, battery
      [[-.057,-.032,.092],[.057,.061,.214]], // gimbal & lens
    ];
    for(const x of [-1,1])for(const z of [-1,1]){
      const u=x*.218,v=z*.185,n=trim==='arches'?.17:.145;
      hull.push([[u-.049,-.035,v-.049],[u+.049,.079,v+.049]],
        [[u-n,.04,v-n],[u+n,.08,v+n]]);
    }
    return [id,hull];
  }));
  function aimDesk(c,ground){
    const A=root.PVT_RAVE_AIM;if(!A||!c)return null;
    const f=frame({position:[c.x,ground(c.x,c.z),c.z],yaw:c.frame?.yaw||0});
    // Same bounds as the monitor bezel and the top part of its VESA mount.
    return A.oriented(f,[[-.651,1.151,-1.467],[.651,1.919,-1.357]],transform);
  }
  function aimDrone(state,film,idleDock){
    const A=root.PVT_RAVE_AIM,dock=state.dock||idleDock,d=state.film&&R.find(state.film.active);
    if(!A||!d||!dock||state.frozen||film?.mode!=='dock')return null;
    const p=idle(dock,film.idleBob),f=frame(p);
    const pilot=!!(state.dock&&state.writable&&!state.closed&&!state.busy&&state.tier>=2&&
      (state.nearDrone??state.local)&&state.canPilot&&film.visible);
    return {kind:'drone',key:'film-maker-drone:'+d.id,owner:'office',label:'Drone '+d.name,
      anchor:p.position,range:4.4,pilot,
      volumes:droneHull.find(([id])=>id===d.id)[1].map(bounds=>A.oriented(f,bounds,transform))};
  }
  function preview(ctx,id,width,height,yaw=.62,low=false){
    const b=M.build(),pose={position:[0,0,0],yaw,pitch:.17};
    model(b,id,pose,{low,night:false});
    const a=b.bins[0],tris=[],scale=Math.min(width/1.1,height/.72);
    for(let k=0;k<a.length;k+=33){
      let z=0;
      const points=[k,k+11,k+22].map(i=>{
        const [x,y,de]=a.array.subarray(i,i+3);
        z+=.52*y+.854*de;
        return [width/2+x*scale,height*.54+(.52*de-.854*y)*scale];
      });
      const rgb=[3,4,5].map(i=>Math.min(255,Math.round(255*a.array[k+i])));
      tris.push({z,points,fill:'rgb('+rgb.join(',')+')'});
    }
    ctx.clearRect(0,0,width,height);
    for(const tri of tris.sort((a,b)=>a.z-b.z)){
      ctx.fillStyle=tri.fill;ctx.beginPath();
      tri.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
      ctx.closePath();ctx.fill();
    }
    return tris.length;
  }
  root.PVT_RAVE_FILM_FPV=Object.freeze({berth,approach,furnishing,model,draw,preview,hit,aimDesk,aimDrone});
})(globalThis);
