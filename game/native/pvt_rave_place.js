/* Scene extension confined to the mod. Use the native depth buffer and perspective exactly once. */
(function(root){
  'use strict';
  const M=root.PVT_RAVE_MESH,S=root.PVT_RAVE_SITE;
  const builtins=['pvt_spk_original_tower_0','pvt_spk_original_truss_2','pvt_env_mandala_lunar_vela',root.PVT_RAVE_CATALOG.LOGO];
  const selected=[0,1,2,3,4,5,6,9,20,12,26,13,16,17,18,19];
  function props(stage,rig,screen,frames) {
    if(frames&&!frames.stage)return [];
    const out=[],s=root.PVT_RAVE_WORKSHOP.stages[rig.stage];
    function push(key,x,y,z,scale,heading=0) {
      const spec=root.PVT_SPEAKER_CATALOG.get(key);
      out.push({id:'rave:set:'+out.length,key,x,y,z,scale,heading,stage:'none',bounds:spec.bounds,
        animation:'off',tint:[1.22,1.16,1.35]});
    }
    for(const k of [-1,1]){
      if(!stage)push(builtins[0],-59+k*2.65,3.084,s.z-1.61,1);
      if(rig?.art==='silk'&&!s.authored)push(builtins[2],-59+k*(stage?3.06:1.67),2.32+s.deckY,s.booth-(stage?1.22:1.04),stage?.47:.27,-k*.26);
    }
    if(!stage)push(builtins[1],-59,6.06,s.z-1.61,.97);
    if(!s.authored&&!screen)push(builtins[3],-59,2.41+s.deckY,s.booth+.555,.274);
    return frames?out.map(frames.stage.pose):out;
  }
  function staff(floor){
    const row=(name,index,x,z,h=0,heading=0)=>({id:'crew:'+name,order:800+index,atlas:index,x,z,y:floor(x,z)+h,
      height:1.78,heading,phase:.09,role:'work',rate:0,energy:.34,priority:true,shadow:true,
      light:[.43,.4,.48],target:[.43,.4,.48]});
    return [row('entrada',8,-64.27,15.14,0,.81),row('bar',9,-50.13,2.63),
      row('dj',10,-59,-4.33,.812),row('apoio',11,-48.08,2.5)];
  }

  // Psy's small, freestanding work bay is visual only. Its footprint is kept
  // clear of the depot's existing solids, public walk and supplier approach.
  const psyStations=new WeakMap(),psyCandidates=[[-71.3,25.8],[-78,26.2],[-71.2,25.2],[-78.2,25.4]];
  function psyStation(state){
    const layout=state.layout,site=layout?.site,frame=site?.frames?.depot;
    if(!layout||!site||layout.build&&!frame)return null;
    if(psyStations.has(layout))return psyStations.get(layout);
    const off=site.offset?.depot||{x:0,z:0};
    const at=(x,z)=>frame?frame.at(x,z):{x:x+off.x,z:z+off.z};
    function pathDistance(p,line){
      if(!Array.isArray(line)||line.length<2)return Infinity;
      let best=Infinity;
      for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz;
        const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/den)):0;
        best=Math.min(best,Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t));
      }
      return best;
    }
    let found=null;
    for(const [x,z] of psyCandidates){
      const point=at(x,z);
      if(!Number.isFinite(point.x)||!Number.isFinite(point.z)||
          pathDistance(point,site.depot?.walk)<2.12||pathDistance(point,site.depot?.route)<4)continue;
      let clear=true;
      for(let i=0;i<=4&&clear;i++)for(let j=0;j<=4;j++){
        const q=at(x-.78+i*.39,z-.68+j*.34);
        if(S.collides(q.x,q.z,.065,layout)){clear=false;break;}
      }
      if(clear){found={x,z,point,frame,off};break;}
    }
    psyStations.set(layout,found);return found;
  }
  function psyWorkbay(b,floor,state,station){
    if(!station||!state.depot?.psy?.level)return;
    const {x,z,frame,off}=station;
    const paint=()=>{
      const localFloor=frame?frame.ground(floor):(u,v)=>floor(u+off.x,v+off.z);
      const y=localFloor(x,z),q=(u,h,v)=>[x+u,y+h,z+v];
      const box=(u,h,v,w,a,d,col,mode=15)=>b.box(...q(u,h,v),w,a,d,col,mode);
      // Timber legs and braces, zinc canopy and a small work shelf.
      for(const u of [-.68,.68])for(const v of [-.56,.56]){
        box(u,0,v,.09,2.40,.09,'73513d',4);
        box(u,-.025,v,.14,.06,.14,'485456');
      }
      for(const v of [-.56,.56])box(0,2.31,v,1.49,.105,.105,'5a4234',4);
      for(const u of [-.68,.68])box(u,2.31,0,.105,.105,1.24,'5a4234',4);
      const roof=[q(-.79,2.53,-.70),q(.79,2.53,-.70),q(.79,2.43,.70),q(-.79,2.43,.70)];
      b.face(...roof,'526b6a',17);
      b.face(roof[3],roof[2],roof[1],roof[0],'354744',15);
      for(const u of [-.52,0,.52])b.rod(q(u,2.54,-.70),q(u,2.44,.70),.018,'8c9b92',15,6);
      box(0,.04,-.52,1.17,.72,.25,'604a39',4);
      box(0,.76,-.52,1.28,.075,.36,'8c7051',4);
      box(0,.84,-.62,1.12,.26,.065,'53635a',4);
      box(.34,.84,-.44,.25,.055,.17,'45625e');
      box(-.31,.84,-.45,.22,.065,.16,'9b805a',4);
      box(.43,2.29,.12,.28,.08,.20,'344749');
      box(.43,2.275,.12,.19,.025,.13,'d7d2b8');
      box(0,2.11,.618,.61,.18,.036,'243734');
      const glyphs=['110101110100100','011100010001110','101101010010010'];
      for(let g=0;g<3;g++)for(let j=0;j<5;j++)for(let i=0;i<3;i++)
        if(glyphs[g][j*3+i]==='1')box(-.195+g*.15+i*.031,2.135+(4-j)*.027,.642,.023,.022,.012,'b8e4d5',8);
    };
    if(frame)b.within(frame,paint);
    else if(off.x||off.z){
      const shifted={at:(u,v)=>({x:u+off.x,z:v+off.z}),lift:0,c:1,s:0};
      b.within(shifted,paint);
    }else paint();
  }
  let activePsyLights=[];
  function preparePsyLights(state,floor){
    const station=state.depot?.psy?.level?psyStation(state):null;
    const night=Math.max(0,Math.min(1,(.7-(state.daylight??0))/.55));
    if(!station){activePsyLights=[];return;}
    const {x,z,frame,off}=station,p=frame?frame.at(x+.43,z+.12):{x:x+.43+off.x,z:z+.12+off.z};
    // A real warm-white task lamp remains dim under the roof during the day;
    // its contribution rises smoothly at night and illuminates nearby materials.
    activePsyLights=[{position:[p.x,floor(p.x,p.z)+2.26,p.z],radius:3.6,color:[1,.91,.78],power:1.2+1.2*night}];
  }
  function psyGlow(b,floor,state){
    if(!activePsyLights.length)return;
    const p=activePsyLights[0].position,night=Math.max(0,Math.min(1,(.7-(state.daylight??0))/.55));
    b.box(p[0],p[1]-.025,p[2],.17,.018,.11,'ffe8bc',8);
    b.halo(p,.30,'ffe5b3',.04+.16*night);
  }

  // Hire markers use the existing town atlas and never affect simulation.
  function hiredStaff(state,floor,townAtlasOffset,staffArt) {
    if(!state?.layout?.site||townAtlasOffset<0||!staffArt?.resolve)return [];
    const site=state.layout.site,frames=site.frames,staff=state.staff||{},out=[];
    const role=(base,senior)=>staff[senior]?.active?senior:staff[base]?.active?base:null;
    const pos=(id,candidates)=>{
      if(state.layout.build&&!frames?.[id])return null;
      const [ox,oz]=candidates[0],extra=[];
      for(const radius of [.6,1.2,1.8])for(let i=0;i<8;i++)extra.push([ox+radius*Math.cos(i*Math.PI/4),oz+radius*Math.sin(i*Math.PI/4)]);
      for(const [x,z] of candidates.concat(extra)){
        const frame=frames?.[id],off=site.offset?.[id]||{x:0,z:0};
        const p=frame?frame.at(x,z):{x:x+off.x,z:z+off.z},lot=state.layout.lot;
        if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||id!=='depot'&&lot&&(p.x<lot.left+.4||p.x>lot.right-.4||p.z<lot.back+.4||p.z>lot.front-.4))continue;
        if(!S.collides(p.x,p.z,.38,state.layout)&&out.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>=.75))return p;
      }
      return null;
    };
    function row(id,point,heading=0,height=null,instance=id){
      const look=staffArt.resolve(id,'idle');
      if(!look||!point||!Number.isInteger(look.index))return;
      out.push({id:'staff:'+instance,rosterId:'staff:'+instance,order:880+out.length,
        x:point.x,z:point.z,y:height??floor(point.x,point.z),
        heading,atlas:townAtlasOffset+look.index,frameSet:look.frameSet,
        height:look.height||1.7,phase:.09,rate:0,role:'work',energy:look.energy??.14,
        uv:look.uv??.12,priority:true,shadow:look.shadow!==false,
        light:[.43,.4,.48],target:[.43,.4,.48]});
    }
    if(state.depot?.psy?.level&&Number.isInteger(state.depot.psyAtlas)&&state.depot.psyAtlas>=0){
      const point=psyStation(state)?.point;
      if(point)out.push({id:'staff:psy',rosterId:'staff:psy',order:880+out.length,
        x:point.x,z:point.z,y:floor(point.x,point.z),heading:frames?.depot?.yaw||0,
        atlas:state.depot.psyAtlas,frameSet:'psy-idle',height:1.8*169/176,mythWidth:1.8*120/176,phase:.09,rate:0,role:'work',energy:.14,
        uv:.12,priority:true,shadow:true,light:[.43,.4,.48],target:[.43,.4,.48]});
    }
    const g=role('gate','gatepro');
    if(g)row(g,pos('gate',[[-61,14],[-60.45,14],[-62,13.3],[-60.4,13]]),frames?.gate?.yaw||0);
    if(staff.generator?.active)row('generator',
      pos('generator',[[-70,-2.2],[-72.5,-3],[-68,-2],[-71,-2]]),(frames?.generator?.yaw||0)+Math.PI);
    for(const id of ['wc','wc2','wc3'])if((state.serviceUnits?.[id]??(id==='wc'?state.services?.wc:null))?.crewHired)row('toilet',
      pos(id,[[-73.4,6.2],[-72,4.3],[-70.2,4.8],[-73.2,8]]),(frames?.[id]?.yaw||0)+Math.PI/2,null,id==='wc'?'toilet':'toilet:'+id);
    if(state.vj&&(!state.layout.build||frames?.stage)){
      const stage=state.layout.space,frame=frames?.stage;
      if(stage){
        const local={x:-59+(stage.djX||0)+1.15,z:stage.booth-.75,y:2.315+stage.deckY,heading:0};
        const p=frame?frame.pose(local):local;
        row('vj',p,p.heading,p.y);
      }
    }
    return out;
  }
  function applyBarStaff(row,state,townAtlasOffset,staffArt){
    const staff=state.staff||{},role=staff.barpro?.active?'barpro':staff.bar?.active?'bar':null;
    const look=role&&townAtlasOffset>=0?staffArt?.resolve?.(role,'idle'):null;
    if(look&&Number.isInteger(look.index)){
      Object.assign(row,{atlas:townAtlasOffset+look.index,frameSet:look.frameSet,height:look.height||1.78,rosterId:'staff:'+role});
    }else Object.assign(row,{atlas:11,frameSet:undefined,height:1.78,rosterId:undefined});
  }
  // The diesel delivery's ETA is the only clock for the cart, the wheels and the beacon.
  // That also keeps the visuals still on manual Pause and alive through a real blackout.
  function deliveryCart(b,floor,state,secondary=false){
    const {offset:{generator:{x:gx,z:gz}}}=state.layout.site;
    const pending=secondary?state.bosque.pendingFuel:state.pending;
    const remain=Math.max(0,Math.min(11,pending.etaMs/1000));
    const lane=state.layout.site.frames?3.93:state.lot.tier>=2?5.04:10.8;
    const {x,z,travel,left}=secondary?root.PVT_RAVE_BOSQUE.deliveryPose(pending.etaMs):
      {x:gx-69.55,z:gz-2.95+remain*lane/11,travel:(1-remain/11)*lane,left:remain};
    const collide=(px,pz,r,h)=>{
      const cast=secondary&&state.layout.site.frames?.bosque?.at(px,pz);
      return S.collides(cast?.x??px,cast?.z??pz,r,state.layout,h);
    };
    // The cart faces -Z. Tilt its boxes, axles and beacon as one rigid assembly.
    const pose=root.PVT_RAVE_TRAFFIC_ART.roadFrame(floor,x,z,1,0,.49,-.499,.499);
    function box(u,h,v,w,height,d,col,m=15){
      const ring=y=>[pose(u-w/2,y,v+d/2),pose(u+w/2,y,v+d/2),
        pose(u+w/2,y,v-d/2),pose(u-w/2,y,v-d/2)];
      const low=ring(h),high=ring(h+height);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        b.face(low[i],low[j],high[j],high[i],M.tint(col,[1,.76,.67,.83][i]),m);
      }
      b.face(...high,M.tint(col,1.17),m);
      b.face(low[3],low[2],low[1],low[0],M.tint(col,.56),m);
    }
    const rod=(a,c,r,col,n=12,m=15,r2=r)=>b.rod(pose(...a),pose(...c),r,col,m,n,r2);
    const body='507574',dark='212d31', tire='25282c', alloy='a2afb0', yellow='d89443';
    const TAU=M.TAU, hWheel=.208, phase=-travel/hWheel;
    b.face(pose(-.75,.036,1.03),pose(.75,.036,1.03),pose(.75,.036,-1.03),pose(-.75,.036,-1.03),'0a1013',6,.68);
    // Stamped chassis, towing eyes, struts, bumper bars, and independent wheels.
    box(0,.213,0,.85,.13,1.49,dark);
    for(const end of [-1,1]){
      box(0,.199,end*.733,.92,.104,.12,'38464d');
      box(0,.282,end*.729,.86,.022,.111,'718382');
      for(const s of [-1,1])box(s*.342,.224,end*.799,.083,.043,.016,end<0?'ffe2a0':'913e33',8);
      rod([-.565,hWheel,end*.499],[.565,hWheel,end*.499],.052,'333c3e');
      for(const side of [-1,1]){
        const axle=(d)=>[side*d,hWheel,end*.499];
        rod(axle(.425),axle(.562),hWheel,tire,20,0);
        rod(axle(.562),axle(.565),hWheel,tire,20,0,0);
        rod(axle(.566),axle(.571),.122,'4c6062',16,16,0);
        rod(axle(.566),axle(.571),.122,'4c6062',16,16);
        rod(axle(.571),axle(.584),.055,alloy,12,15,0);
        for(let i=0;i<5;i++){
          const a=phase+i*TAU/5;
          rod([side*.577,hWheel+.080*Math.cos(a),end*.499+.080*Math.sin(a)],
              [side*.585,hWheel+.080*Math.cos(a),end*.499+.080*Math.sin(a)],.017,alloy,6);
        }
        for(let i=0;i<10;i++){
          const a=phase+i*TAU/10;
          const tread=(u,t)=>pose(side*u,hWheel+Math.cos(t)*.212,end*.499+Math.sin(t)*.212);
          b.face(tread(.447,a),tread(.553,a+.11),tread(.553,a+.19),tread(.447,a+.08),'414448',0);
        }
        for(let j=0;j<6;j++){
          const a=Math.PI*(.16+j*.136),c=a+Math.PI*.136;
          const p=(u,t)=>pose(side*u,hWheel+.262*Math.sin(t),end*.499+.262*Math.cos(t));
          b.face(p(.327,a),p(.622,a),p(.622,c),p(.327,c),j%3?'455c5e':'607779',15);
        }
      }
    }
    // Steel radiator/hood at the front; two strapped jerry cans sit in an open load bed.
    box(0,.323,-.455,.724,.308,.533,body);
    const hood=[pose(-.354,.631,-.685),pose(.354,.631,-.685),pose(.303,.704,-.228),pose(-.303,.704,-.228)];
    b.face(...hood,'6e9191',15);
    for(const s of [-1,1]){
      const a=s*.353;b.face(pose(a,.618,-.685),pose(s*.302,.705,-.228),pose(a,.617,-.204),pose(a,.617,-.685),'466767',15);
      box(s*.355,.497,-.453,.015,.048,.512,yellow);
      box(s*.22,.496,-.729,.148,.077,.018,'27343b');
      box(s*.22,.51,-.741,.109,.046,.014,'ffecca',8);
      b.halo(pose(s*.22,.535,-.755),.18,'ffce8b',.31);
    }
    box(0,.352,-.724,.314,.24,.024,'192428');
    for(let j=0;j<6;j++)box(0,.369+j*.031,-.74,.277,.011,.014,'5e686c');
    box(0,.322,.297,.822,.062,.843,'455154');
    for(let i=0;i<7;i++)box((i-3)*.111,.384,.299,.041,.013,.817,'697779');
    for(const s of [-1,1]){
      const u=s*.21, can=s<0?'b95f3b':'9d6541', shadow=s<0?'8f422d':'744d37';
      box(u,.406,.316,.306,.348,.402,can);
      box(u,.753,.317,.278,.047,.342,can);
      rod([u-.071,.825,.267],[u+.071,.825,.267],.020,dark,9);
      for(const k of [-1,1])rod([u+k*.071,.788,.267],[u+k*.071,.825,.267],.016,dark,7);
      rod([u+.069,.782,.416],[u+.069,.809,.416],.047,'252b2f',10);
      rod([u-.105,.475,.522],[u+.106,.688,.522],.019,shadow,7);
      rod([u+.103,.475,.522],[u-.104,.688,.522],.019,shadow,7);
      box(u,.557,.523,.262,.049,.012,'2c393b');
      box(u+.042,.565,.535,.067,.034,.014,'a4a39a');
      rod([s*.413,.372,.674],[s*.413,.573,.674],.023,body);
      rod([s*.413,.373,.074],[s*.413,.573,.074],.023,body);
      rod([s*.413,.573,.074],[s*.413,.573,.674],.023,body);
    }
    rod([-.414,.537,.674],[.414,.537,.674],.024,body);
    // A real amber lens around a rotating reflector; these highlights are not tied to the PA.
    const bh=.789, bv=-.275, spin=TAU*(11-left)*1.48, dx=Math.cos(spin),dz=Math.sin(spin);
    const beacon=[.21,bh,bv], p=(r,h,a)=>pose(beacon[0]+r*Math.cos(a),bh+h,bv+r*Math.sin(a));
    box(.21,.685,bv,.19,.049,.183,dark);
    rod([.21,.726,bv],[.21,bh+.019,bv],.094,'293337',18);
    rod([.21,bh+.012,bv],[.21,bh+.055,bv],.036,'3c3330',12);
    rod([.21,bh+.042,bv],[.21,bh+.149,bv],.018,'ffb223',10,8);
    const o=p(.032,.1,spin), tip=p(.076,.1,spin), col='ffcc66';
    b.rod(o,tip,.044,'f4b65d',15,16,.035);
    b.rod(tip,p(.081,.1,spin),.033,'ffdf8c',8,16,0);
    const pos=p(.065,.103,spin);
    b.face(pos,pos,pos,pos,'ffab45',20,.44,null,null,.48);
    const profile=[[.021,.091],[.047,.095],[.133,.091],[.165,.076],[.176,.043],[.178,0]];
    for(let i=0;i<16;i++){
      const a=i/16*TAU,c=(i+1)/16*TAU,rim=Math.max(0,Math.cos((a+c)/2-spin));
      for(let j=1;j<profile.length;j++){
        const [h,r]=profile[j-1],[y,q]=profile[j];
        b.face(p(r,h,a),p(r,h,c),p(q,y,c),p(q,y,a),
          j%2?'ef9b31':'ffb54a',8,.30+.24*rim*rim);
      }
      b.rod(p(.096,.051,a),p(.092,.134,a),.0028,'d39449',8,5);
    }
    // Additive light spot swept over the actual terrain rather than flashing a sprite.
    // Reproject the soft spot's footprint to the ground; no effect through the generator structure.
    const px=x+.21+dx*1.42,pz=z+bv+dz*1.42, size=1.84, steps=5;
    const centerClear=!collide(px,pz,.16,.06);
    if(centerClear)for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
      const cell=(u,v)=>{
        const U=u/steps-.5,V=v/steps-.5;
        const sx=px+size*(dx*U-dz*V*.74),sz=pz+size*(dz*U+dx*V*.74);
        return [sx,floor(sx,sz)+.045,sz];
      };
      if(collide(cell(i+.5,j+.5)[0],cell(i+.5,j+.5)[2],.10,.045))continue;
      b.face(cell(i,j+1),cell(i+1,j+1),cell(i+1,j),cell(i,j),col,20,.37,null,
        [i/steps,j/steps,(i+1)/steps,(j+1)/steps]);
    }
  }

  const decorReducedMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
  // Share coordinates between the billboard and the visual effects; real contact uses the local floor.
  const circusInks={poi:[.34,.55,.85],fogo:[.86,.48,.29],perna:[.54,.60,.39],tecido:[.66,.42,.72]};
  function circusLuminance(a,state,t){
    const clamp=n=>Math.min(1,Math.max(0,n));
    const ramp=clamp(t*1.8)*clamp(Number.isFinite(a.until)?(a.until-state.elapsed)*.0018:1);
    const night=1-clamp(Number.isFinite(state.daylight)?state.daylight:0);
    // Only a gentle breathing curve; sprite, embers and floor share the same activation and colour.
    const rate={poi:2.65,fogo:1.7,perna:2.15,tecido:.88}[a.artist]||1;
    return ramp*(.91+.09*Math.sin(t*rate))*night;
  }
  function circusPose(a,state,floor){
    const t=(state.elapsed-a.from)*.001,air=a.artist==="tecido",r=air?.045:a.spot==="pa"?.24:.49;
    const x=a.x+Math.sin(t*.89)*r,z=a.z+Math.cos(t*.71)*(air?.025:.14);
    const base=a.deck?2.315+state.layout.space.deckY:floor(x,z);
    return {t,x,z,base,y:base+(air?.66+.022*Math.sin(t*1.53):a.deck?0:.045)};
  }
  // The booking keeps its authored point for the audience and benefits. Only
  // the stilt performer's presentation walks the existing dance-floor aisles.
  const stiltSpot=a=>a.artist==='perna'&&(a.spot==='stage'||a.spot==='pa'||a.spot==='pa-west')
    ?(a.location==='pa-west'||a.spot==='pa-west'?'west':a.spot==='stage'?'center':'east'):null;
  // 2.55 m × the atlas aspect (.484) is a 1.234 m billboard, plus sway.
  const stiltRadius=.65,stiltDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const stiltMix=(a,b,u)=>a+(b-a)*u,stiltEase=u=>u*u*(3-2*u);
  function stiltGround(layout,scene,floor,height){
    const frame=layout.site.frames?.stage,at=(x,z)=>frame?frame.at(x,z):{x,z};
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(const i of layout.spots||[]){
      const p=layout.seatPoints?.[i];if(!p)continue;
      const x=p.lx??p.x,z=p.aisle;
      minX=Math.min(x,minX);maxX=Math.max(x,maxX);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ);
    }
    if(!Number.isFinite(minX)||maxX-minX<1.4||minZ>maxZ)return null;
    minZ-=.54;maxZ+=.54;
    const inside=p=>{
      const q=frame?frame.local(p.x,p.z):p;
      return q.x>=minX-.001&&q.x<=maxX+.001&&q.z>=minZ-.001&&q.z<=maxZ+.001;
    };
    function clear(p){
      const y=floor(p.x,p.z);
      return Number.isFinite(y)&&!S.collides(p.x,p.z,stiltRadius,layout)&&
        !scene.collides?.(p.x,p.z,stiltRadius,y,height+.075);
    }
    // Public routes exclude reserved dance pads. Use their swept obstacle
    // test only, and sample native meshes at stilt height (not guest height).
    function segment(a,b,checkEndpoints=true){
      if(layout.nav?.clear&&!layout.nav.clear(a,b))return false;
      const d=stiltDistance(a,b),n=Math.max(1,Math.ceil(d/.22));
      for(let i=checkEndpoints?0:1;i<(checkEndpoints?n+1:n);i++)
        if(!clear({x:stiltMix(a.x,b.x,i/n),z:stiltMix(a.z,b.z,i/n)}))return false;
      return true;
    }
    function valid(points){
      return points.length>0&&points.every((p,i)=>inside(p)&&clear(p)&&(!i||segment(points[i-1],p,false)));
    }
    return {on:(u,v)=>at(stiltMix(minX,maxX,u),stiltMix(minZ,maxZ,v)),inside,clear,segment,valid};
  }
  function roundStilt(knots){
    const points=[],marks=[];
    const cat=(a,b,c,d,u)=>b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*b-3*c+d-a)));
    for(let i=0,n=knots.length;i<n;i++){
      const a=knots[(i+n-1)%n],b=knots[i],c=knots[(i+1)%n],d=knots[(i+2)%n];
      const steps=Math.max(4,Math.ceil(stiltDistance(b,c)/.36));
      marks.push(points.length);
      for(let j=0;j<steps;j++){
        const u=j/steps;points.push({x:cat(a.x,b.x,c.x,d.x,u),z:cat(a.z,b.z,c.z,d.z,u)});
      }
    }
    points.push(points[0]);
    return {points,marks};
  }
  function stiltLoop(ground,spot){
    const center=spot==='center',west=spot==='west';
    const local=center?[[.47,.12],[.70,.25],[.79,.51],[.68,.81],[.37,.85],[.18,.60],[.24,.29]]:
      [[.89,.25],[.86,.51],[.73,.83],[.47,.76],[.52,.48],[.66,.24],[.80,.15]];
    const variants=[[1,1,0,0],[.86,.88,0,0],[.91,.75,0,.09],[.69,.76,0,.01],
      [.65,.72,.10,.10],[.67,.74,-.10,.09],[.58,.48,0,-.20],[.58,.48,0,.22]];
    function use(knots){
      const {points,marks}=roundStilt(knots);
      if(!ground.valid(points))return null;
      const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+stiltDistance(points[i-1],points[i]));
      const length=distances[distances.length-1];if(length<.85)return null;
      const cuts=[0,distances[marks[2]],distances[marks[4]],length],legs=[];
      let seconds=0;
      for(let i=0;i<3;i++){
        const from=cuts[i],to=cuts[i+1],pause=[.66,1.26,.93][i],duration=(to-from)/([.86,.99,.91][i]);
        legs.push({from,to,sec:seconds,at:seconds+pause,end:seconds+pause+duration});
        seconds+=pause+duration;
      }
      return {points,distances,length,legs,seconds};
    }
    for(const [sx,sz,dx,dz] of variants){
      const p=use(local.map(([u,v])=>{
        const h=.5+sx*(u-.5)+dx;return ground.on(west?1-h:h,.5+sz*(v-.5)+dz);
      }));
      if(p)return p;
    }
    // If an unusual sound rig blocks the long route, try a smaller, safe loop
    // on the selected side. If even that fails, keep a safe planted pose.
    const xs=center?[.5,.63,.37]:west?[.22,.34,.48]:[.78,.66,.52];let parked=null;
    for(const x of xs)for(const z of [.46,.70,.25]){
      const q=ground.on(x,z);if(!ground.clear(q))continue;
      parked||=q;
      const p=use(Array.from({length:6},(_,i)=>{
        const a=i*Math.PI/3;return ground.on(x+Math.cos(a)*.095,z+Math.sin(a)*.145);
      }));
      if(p)return p;
    }
    return parked?{points:[parked],length:0}:null;
  }
  function stiltPoint(plan,d){
    const {points,distances,length}=plan;d=(d+length)%length;
    let lo=0,hi=distances.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(distances[m]>d)hi=m;else lo=m;}
    const u=(d-distances[lo])/(distances[hi]-distances[lo]),a=points[lo],b=points[hi];
    return {x:stiltMix(a.x,b.x,u),z:stiltMix(a.z,b.z,u)};
  }
  const stiltHeading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  function stiltLap(plan,t){
    if(!plan.length)return {...plan.points[0],d:0,pace:0,heading:0};
    const phase=(t+plan.seconds)%plan.seconds,leg=plan.legs.find(l=>phase<l.end)||plan.legs[0];
    const u=Math.min(1,Math.max(0,(phase-leg.at)/(leg.end-leg.at))),d=stiltMix(leg.from,leg.to,stiltEase(u));
    return {...stiltPoint(plan,d),d,pace:Math.min(1,6*u*(1-u)),heading:stiltHeading(stiltPoint(plan,d-.17),stiltPoint(plan,d+.17))};
  }
  function circusWalk(scene,floor){
    let walk=null;
    const same=(a,b)=>a&&a.site===b.site&&a.blocks===b.blocks&&a.seatPoints===b.seatPoints&&a.nav===b.nav;
    return (a,state)=>{
      const spot=stiltSpot(a);if(!spot)return circusPose(a,state,floor);
      const t=(state.elapsed-a.from)*.001,layout=state.layout;
      if(walk?.id===a.receiptId&&same(walk.layout,layout)&&walk.t===t)return walk.pose;
      if(walk?.id!==a.receiptId||t<walk.t)walk={id:a.receiptId,layout:null,plan:null,pose:null,held:null,at:0,phase:0,join:null,t};
      if(!same(walk.layout,layout)){
        const ground=stiltGround(layout,scene,floor,a.height);
        const existing=walk.plan?.length>0&&ground?.valid(walk.plan.points)&&
          (!walk.join||ground.valid([walk.join.from,walk.join.to]));
        if(!existing){
          const old=walk.pose||walk.held,plan=ground&&stiltLoop(ground,spot);
          walk.plan=plan;walk.join=null;walk.held=null;walk.at=0;walk.phase=0;
          if(old&&plan){
            // If construction changes the route, retain the current position.
            // Join a reachable stop instead of jumping to the loop's new phase.
            const phases=plan.legs?.map(l=>l.sec)||[0];
            const starts=phases.map(phase=>({phase,p:stiltLap(plan,phase)}))
              .sort((a,b)=>stiltDistance(old,a.p)-stiltDistance(old,b.p));
            const next=ground.inside(old)&&starts.find(({p})=>ground.segment(old,p));
            if(next){
              const d=stiltDistance(old,next.p),duration=d/.88;
              if(d>.001)walk.join={from:old,to:next.p,duration,d};
              walk.at=t;walk.phase=next.phase;
            }else if(ground.inside(old)&&ground.clear(old))walk.plan={points:[old],length:0};
            else walk.plan=null;
          }
          // A piece can be placed exactly where the artist was standing.
          // Don't draw an intersecting sprite or reappear at another position.
          if(!walk.plan)walk.held=old;
        }
        walk.layout=layout;
      }
      walk.t=t;
      const {plan,join,at,phase}=walk;if(!plan)return (walk.pose=null);
      const age=Math.max(0,t-at);let p;
      if(join&&age<join.duration){
        const u=age/join.duration,q=stiltEase(u),head=stiltHeading(join.from,join.to);
        const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
        const heading=head+turn(head,join.from.heading)*Math.max(0,1-u*5)+turn(head,join.to.heading)*Math.max(0,u*5-4);
        p={x:stiltMix(join.from.x,join.to.x,q),z:stiltMix(join.from.z,join.to.z,q),d:q*join.d,pace:Math.min(1,6*u*(1-u)),heading};
      }else{
        p=stiltLap(plan,age-(join?.duration||0)+phase);
        walk.join=null;
        if(join)walk.at+=join.duration;
      }
      const {x,z,heading}=p,base=floor(x,z),stride=p.d*9.5,sway=Math.sin(stride)*p.pace;
      return (walk.pose={t,x,z,base,y:base+.045,heading,
        gait:{pose:sway>.14?1:0,sway:.024*sway,bob:.021*Math.abs(sway),stride}});
    };
  }
  function circusNumber(b,a,state,floor,pose=circusPose(a,state,floor)){
    if(!pose)return;
    const {x,z,base,y,t,gait,heading}=pose,{blob,face}=b;
    const sat=n=>Math.min(1,Math.max(0,n));
    const ramp=sat(t*1.8)*sat(Number.isFinite(a.until)?(a.until-state.elapsed)*.0018:1);
    if(!ramp)return;
    const energy=circusLuminance(a,state,t);
    const stamp=(dx,dz,rx,rz,c,v)=>blob(x+dx,(a.deck&&!gait?base:floor(x+dx,z+dz))+.043,z+dz,rx,rz,c,v*(.4*ramp+.6*energy),20);
    const spark=(dx,h,dz,r,c,v)=>{const p=[x+dx,y+h,z+dz];face(p,p,p,p,c,20,v*(.56*ramp+.44*energy),null,null,r);};
    // The original sheets already carry the illuminated poi, both burning staff ends,
    // long stilts, and the violet silk. Don't draw a second pair of hands or tools.
    if(a.artist==='poi'){
      for(const k of [-1,1]){const phase=t*2.65+(k===1?1.1:0),cx=k*.37;
        stamp(cx,.015,.37,.27,k<0?'397ba7':'755eb6',.32);
        for(let j=0;j<4;j++){const f=phase-.18*j;spark(cx+k*.14*Math.cos(f),.69+.30*Math.sin(f),.13*Math.cos(f),.064-j*.009,k<0?'72d4fb':'aea3ff',.39-j*.072);}}
    }else if(a.artist==='fogo'){
      stamp(0,.02,.82,.50,'cd6031',.36+.05*Math.sin(t*4));
      for(let j=0;j<6;j++){const f=(t*(.55+j*.025)+j*.371)%1,k=j%2?1:-1;
        spark(k*(.48+.10*Math.sin(t+j)+.085*f),.85+f*.77,.13*Math.sin(j+f*2),.054-.033*f,j%3?'fb9952':'fdd19a',.33*Math.sin(f*Math.PI));}
    }else if(a.artist==='perna'){
      const c=gait?Math.cos(heading):1,s=gait?Math.sin(heading):0;
      for(const k of [-1,1]){const p=(gait?gait.stride:t*2.15)+k*Math.PI*.5,step=(1+Math.sin(p))*.5;
        stamp(k*.12*c+.015*s,.015*c-k*.12*s,.18+step*.10,.11,'afa46d',.20+step*.13);
        spark(k*.18*c+.035*s,1.85+.09*Math.cos(p),.035*c-k*.18*s,.093,'b2c784',.15+.08*step);}
    }else if(a.artist==='tecido'){
      // The sheet carries its own fabric. Only extend the top of the fabric to the fixed swivel.
      const lift=base+2.72,ink=['ad537f','7650a9'];
      for(const k of [-1,1]){const start=[a.x+k*.014,lift,a.z],end=[x+k*.13,y+1.91,z];
        face(start,[start[0]+.024,lift,start[2]],[end[0]+.038,end[1],end[2]],end,ink[k===1?1:0],0);
        spark(k*.26,1.22+.37*Math.sin(t*.88+k),.055,.112,ink[k===1?1:0],.19);}
      stamp(0,0,.55,.38,'8756a1',.29);
    }
  }
  // Small, unlit diesel haze. Geometry joins the existing soft-alpha pass (no new draw).
  // Window per source describes births, not volume: after switch-off only existing puffs disperse.
  function exhaustCloud(b,state,opt,ground,site,frames,slots){
    const now=opt.time;if(!Number.isFinite(now)||!opt.eye||!opt.vp)return;
    const main=site.land.generator,sec=root.PVT_RAVE_BOSQUE?.gen,v=state.bosque;
    const level=Math.min(5,Math.max(0,state.power?.index|0));
    const t=[1.22,1.43,1.59,1.74,1.79,1.79][level],life=1.85,step=.32;
    const paint=state.daylight>.35?'98958e':'777b80',vp=opt.vp;
    const rlen=Math.hypot(vp[0],vp[4],vp[8])||1,ulen=Math.hypot(vp[1],vp[5],vp[9])||1;
    const rx=vp[0]/rlen,ry=vp[4]/rlen,rz=vp[8]/rlen,ux=vp[1]/ulen,uy=vp[5]/ulen,uz=vp[9]/ulen;
    function mouth(slot,id,x,z,bottom,h,on){
      const frame=frames?.[id],s=slots[slot]||(slots[slot]={births:[],next:0,last:-1,on:false});
      if(frames&&!frame||now<s.last||s.frame!==frame){s.births.length=0;s.on=false;s.frame=frame;}
      if(frames&&!frame)return;
      const p=frame?frame.at(x,z):{x,z},y=ground(bottom.x,bottom.z)+h;
      const d=Math.hypot(p.x-opt.eye[0],y-opt.eye[1],p.z-opt.eye[2]);
      const visible=d<65;
      if(on&&visible){
        if(!s.on||s.next<now-life)s.next=now+.035*slot;
        while(s.next<=now){s.births.push(s.next);s.next+=step;}
      }
      s.on=!!on&&visible;s.last=now;
      while(s.births.length&&now-s.births[0]>=life)s.births.shift();
      if(!visible)return;
      for(const birth of s.births){
        const age=now-birth,u=age/life,phase=birth*9.17+slot*2.33;
        const px=p.x+u*(.30+.105*Math.sin(phase+u*3.7)),pz=p.z+u*(.13+.095*Math.cos(phase+u*3)),py=y+.81*age;
        const half=.038+u*(.25+.035*Math.sin(phase)),alpha=.125*Math.min(1,u*11)*(1-u)*(1-u)*Math.min(1,(65-d)/15);
        if(alpha<=.012)continue;
        const point=(a,c)=>[px+half*(a*rx+c*ux),py+half*(a*ry+c*uy),pz+half*(a*rz+c*uz)];
        b.face(point(-1,-1),point(1,-1),point(1,1),point(-1,1),paint,6,alpha);
      }
    }
    function world(id,x,z){return frames?.[id]?frames[id].at(x,z):{x,z};}
    const base=world('generator',main.x,main.z);
    for(let j=0;j<=Math.floor(level/2);j++)mouth(j,'generator',main.x-.724+j*.683,main.z-.34,base,t+1.02,
      state.run&&state.playing&&!state.closed&&!state.pausedVenue&&!state.tripped&&state.fuel>0);
    slots.length=4;
    if(sec&&v?.available&&v.bought){
      const x=sec.x-.39,z=sec.z-.23;
      mouth(3,'bosque',x,z,world('bosque',x,z),1.195,
        !state.closed&&!state.pausedVenue&&v.playing&&!v.breaker&&v.fuelMl>0&&v.deliveredWatts>0);
    }else slots[3]=null;
  }
  function liveObjects(state,floor,opt,audience,exhaustSlots,artistPose){
    const b=M.build(),{box,rod,face,blob,halo}=b;
    const {playing,kick,elapsed,summary:q}=state;
    const tt=opt.time;
    const green='4affb8',red='ff593c',amber='ffb950',white='fff0c2';
    function beacon(x,y,z,c,r=.063){
      rod([x,y,z-.028],[x,y,z+.002],r,'252e35',15,16);
      rod([x,y,z+.003],[x,y,z+.021],r*.82,c,8,16,0);halo([x,y,z],r*10,c,.44);
    }
    function cup(x,y,z,kind) {
      const c=kind==='water'?'86eef7':'ffb565';
      b.lathe([x,y,z],[[0,0],[.003,.042],[.009,.046],[.128,.059],[.134,.059]],c,16,32);
      b.lathe([x,y,z],[[.134,.059],[.137,.062],[.141,.059],[.141,.055],[.134,.054]],white,15,32);
      b.lathe([x,y,z],[[.134,.054],[.134,0]],c,15,32);
    }
    const stage=state.layout.space,world=state.layout.site,f=world.frames,ground=floor;
    if(f&&root.PVT_RAVE_DECOR_ART)root.PVT_RAVE_DECOR_ART.movingBatch(b,f,ground,{
      eye:opt.eye,time:tt,reduced:!!decorReducedMotion?.matches||root.PVT_RAVE_GRAPHICS?.settings?.().motion==='still',paused:!!state.pausedVenue});
    const site=f?S.plan({tier:0}):world,{offset,land,wc,food}=site;
    function emit(id,fn){
      if(!f)return fn();
      if(!f[id])return;
      floor=f[id].ground(ground);
      try{return b.within(f[id],fn);}finally{floor=ground;}
    }
    for(const m of state.layout.mounts){
      const {x,z,y,stand}=m,g=floor(x,z);
      if(!m.select)continue;
      if(m.level===1)blob(x,g+.035,z,1.21,1.22);
      if(m.plate){
        const {w,d,h,yaw,x:cx,z:cz}=m.plate,c=Math.cos(yaw),s=Math.sin(yaw);
        const corner=(i,k,dy)=>[cx+i*c*w/2+k*s*d/2,y+dy,cz+k*c*d/2-i*s*w/2];
        const plate=dy=>[corner(-1,1,dy),corner(1,1,dy),corner(1,-1,dy),corner(-1,-1,dy)];
        const lower=plate(-h),top=plate(0);
        face(...top,'303740',15);
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          face(lower[i],lower[j],top[j],top[i],i%2?'505c62':'647178',15);
          const bolt=corner(i<2?-.94:.94,i%2?-.94:.94,0);
          rod(bolt,[bolt[0],bolt[1]+.009,bolt[2]],.013,'8d9293',15,6);
        }
      }
      if(m.frame){
        const {w,d,cx,cz,loaded}=m.frame,c=Math.cos(m.yaw),s=Math.sin(m.yaw);
        const bracket=(i,k,h)=>{
          const u=cx+i*w/2,r=cz+k*d/2;
          return [x+u*c+r*s,y+h,z+r*c-u*s];
        };
        const cap=loaded?m.h:m.h*.54,steel='444e58';
        for(const side of [-.90,.90]){
          const foot=bracket(side,-.82,.015),crown=bracket(side,-.82,cap);
          rod(foot,crown,.017,steel,15,12);
          rod(foot,bracket(side,.62,.015),.014,'283039',15,10);
          rod(bracket(side,.61,.015),bracket(side,-.82,cap*.46),.012,steel,15,10);
          if(loaded)rod(crown,bracket(side,.63,cap),.014,steel,15,10);
          rod(bracket(side,-.82,cap*.49),bracket(side,-.82,cap*.58),.022,'879292',15,12);
        }
        rod(bracket(-.9,-.82,m.h*.51),bracket(.9,-.82,m.h*.51),.018,'393f47',15,10);
        rod(bracket(0,-.84,m.h*.51),bracket(0,-.1,m.h*.51),.021,steel,15,10);
        if(loaded)rod(bracket(-.9,-.82,.02),bracket(.9,-.82,cap),.012,steel,15,10);
      }
      if(stand){
        rod([x,g+.045,z],[x,y-.032,z],.043,'393d43',0,16);
        for(let i=0;i<3;i++){
          const a=i*M.TAU/3,px=x+Math.cos(a)*.413,pz=z+Math.sin(a)*.413;
          rod([px,g+.058,pz],[x,g+.33,z],.025,'414651',0,10);
          rod([px,g+.018,pz],[px,g+.081,pz],.044,'131821',0,12);
        }
        for(const h of [.32,.45])rod([x,g+h,z],[x,g+h+.046,z],.066,'171b25',0,14);
        box(x,y-.046,z,.36,.045,.34,'181d25');
      }
      if(m.zone!=='fill'&&m.level===1){
        const edge=stage.front-(stage.authored?3.15:1),arm=-59+Math.sign((f?.stage?.local(x,z).x??x)+59)*2.4;
        const anchor=f?.stage?.at(arm,edge)||{x:arm,z:edge};
        b.cable([anchor.x,2.35+(f?.stage?.lift||0),anchor.z],[x,g+.058,z-.12],.019,.021,'15191e',8);
        b.cable([x,g+.059,z-.11],[x,y+.28,z-.19],.12,.011,'14191b',8);
      }else if(m.level>1){
        const back=.12+(m.depth||.8)*.5;
        const px=x-Math.sin(m.yaw)*back,pz=z-Math.cos(m.yaw)*back;
        const inputY=y+Math.min(.34,m.h*.43);
        b.cable([px,inputY,pz],[px,y-.19,pz],.08,.012,'11171d',5);
        rod([px,inputY,pz],[px+.125*Math.sin(m.yaw),inputY,pz+.125*Math.cos(m.yaw)],.025,'435963',15,8);
      }
    }
    for(const p of audience){
      if(p.role==='work')continue;
      if(p.cup)cup(p.x+.24*Math.cos(p.heading)+.16*Math.sin(p.heading),p.y+.93,
        p.z-.24*Math.sin(p.heading)+.16*Math.cos(p.heading),p.cup);
    }
    emit('gate',()=>root.PVT_RAVE_SET.gateKit(b,floor,state,true));
    // The wash lens is visible like a real emitter; floor/laser still use the same rig grid.
    if(state.lightsOn)root.PVT_RAVE_VIEW?.stageGlints?.(b);
    const drink=row=>{
      if(!(row?.serving&&row.barProgress>.2))return;
      if(site.court){
        const p=S.barPoint(site,S.land.counter.x+offset.bar.x,3.66),center=S.barPoint(site,-48.86+offset.bar.x,2.2);
        cup(p.x,floor(center.x,center.z)+1.13,p.z,row.head);
      }else cup(land.counter.x,floor(-48.86,2.2)+1.13,3.66,row.head);
    };
    const wcLights=id=>{
    const san=state.serviceUnits?.[id]??(id==='wc'?state.services?.wc:null),on=M.servicePowered(state,id);
    if(san){
      const count=san.units>=2?2:1;
      for(let i=0;i<count;i++){
        const x=wc.x+.694,z=wc.z+i*wc.gap;
        // Match the panel: green free, red occupied, amber service or entry. No signal exists on an unpurchased stall.
        const phase=(q.services?.byUnit?.[id]?.wcBays??(id==='wc'?q.services?.wcBays:null))?.[i],level=phase==='occupied'?red:san.cleaning||(san.cleanliness??100)<31||phase==='entering'?amber:green;
        const h=floor(wc.x,z)+1.85;
        rod([x-.02,h,z-.45],[x+.015,h,z-.45],.047,'252e35',15,12);
        rod([x+.016,h,z-.45],[x+.032,h,z-.45],.035,on?level:'283139',on?8:15,12,0);
        if(on)halo([x+.038,h,z-.45],.31,level,.31);
      }
    }};
    for(const id of f?Object.keys(f):['bar','wc','food']){
      if(id.startsWith('bar')&&(!f||q.services?.byUnit?.[id]?.serving))emit(id,()=>drink(f?q.services.byUnit[id]:q));
      if(id.startsWith('wc'))emit(id,()=>wcLights(id));
    }
    emit('generator',()=>{
    const {x:gx,z:gz}=offset.generator,y=floor(land.generator.x,land.generator.z);
    beacon(gx-68.37,y+1.45,gz-4.59,state.tripped||!state.fuel?red:green,.069);
    for(let i=0;i<6;i++)beacon(gx-71.04+i*.232,y+.268,gz-3.93,i<state.fuel/10?(state.fuel<6?red:amber):'3f3e45',.045);
    });
    for(const a of state.artists||[])circusNumber(b,a,state,floor,artistPose(a,state));
    if(state.mediaBoard){
      const sign=state.mediaBoard,{x,z,normal:[nx,nz],size:[w,h,d]}=sign,y=floor(x,z);
      const at=(u,a,v=0)=>[x+nz*u+nx*v,y+a,z-nx*u+nz*v];
      for(const u of [-.87,.87]){
        const foot=at(u,0);foot[1]=floor(foot[0],foot[2])-.03;
        b.rod(foot,at(u,2.75),.047,'40535b',15,8);
      }
      const rect=(u,a,r,t,color,depth=d/2,m=15)=>b.face(at(u-r,a-t,depth),at(u+r,a-t,depth),at(u+r,a+t,depth),at(u-r,a+t,depth),color,m);
      rect(0,2.25,w/2,h/2,'142337');rect(0,2.25,-w/2,h/2,'39404c',-d/2);
      for(const side of [-1,1]){
        const u=side*w/2;
        const v=side*d/2,top=2.25+side*h/2;
        b.face(at(u,1.65,v),at(u,1.65,-v),at(u,2.85,-v),at(u,2.85,v),'44525b',15);
        b.face(at(-w/2,top,v),at(w/2,top,v),at(w/2,top,-v),at(-w/2,top,-v),'44525b',15);
        rect(0,2.25+side*.537,1.14,.014,'5ce2cc',.13,8);
      }
      for(let j=-7;j<=7;j++)rect(j*.127,2.26,.037,.09+.26*Math.abs(Math.cos(j*.75)),j<0?'f39e72':'72ead1',.132,8);
    }
    if(state.traffic?.length)root.PVT_RAVE_TRAFFIC_ART?.draw(b,floor,state.traffic,opt);
    if(state.pending)emit('generator',()=>deliveryCart(b,floor,state));
    if(state.bosque?.pendingFuel&&state.bosque.bought)emit('bosque',()=>deliveryCart(b,floor,state,true));
    if(state.layout.site.camping)root.PVT_RAVE_CAMPING.people(b,floor,state.summary.camping?.sleeping,M);
    const depotSite=state.layout.site.depot;
    if(state.depot&&depotSite)root.PVT_RAVE_DEPOT_ART.vehicles(b,floor,depotSite,state.depot,opt);
    psyGlow(b,floor,state);
    const hasDepot=!!depotSite&&(!state.layout.build||!!state.layout.build.pads?.depot);
    root.PVT_RAVE_FILM_LIVE?.world(b,{night:(state.daylight??0)<.48,low:opt.quality==='low',
      storage:hasDepot&&state.depot?{site:depotSite,view:state.depot,floor}:null});
    exhaustCloud(b,state,opt,ground,site,f,exhaustSlots);
    root.PVT_RAVE_PAISAGEM?.boats?.(b,opt,state);
    return b;
  }
  function create(gl,base,scene,read,people,fullCatalog,townAtlasOffset=-1) {
    if(!gl?.createShader)return base;
    const batch=M.create(gl),floor=scene.floor.bind(scene),crew=fullCatalog?staff(floor):[];
    if(root.PVT_RAVE_STANDARD_MAPS?.stage)batch.region(root.PVT_RAVE_STANDARD_MAPS?.stage.regions());else if(root.PVT_RAVE_PAISAGEM&&batch.region)batch.region(root.PVT_RAVE_PAISAGEM.build(floor));
    let group=[],previous=null,previousTown=null,previousFish=null,stamp='',lastKit='',lastTime=-1,crewSize=-1,staffStamp='';
    const performers=new Map(),exhaustSlots=[],artistPose=circusWalk(scene,floor);
    let costumes=[],lastAudience=null;
    const art=root.PVT_RAVE_TOWN_ART;
    let artistStamp="",venueStamp="";
    let extraCrew=[];
    function deployedCrew(state,size){
      const f=state.layout.site.frames;
      if(!f||!size)return crew.slice(0,size);
      const live=[];
      if(f.gate)live.push(crew[0]);
      if(f.stage)live.push(crew[2]);
      if(f.bar)live.push(crew[1]);
      if(f.bar&&size===4)live.push(crew[3]);
      extraCrew=[];
      for(const id of ['bar2','bar3']){
        const a=f[id];if(!a)continue;
        const {x,z}=a.at(-50.11,2.63);
        const member={...crew[1],id:'crew:'+id,x,z,y:floor(x,z),heading:a.yaw,order:840+extraCrew.length};
        live.push(member);extraCrew.push(member);
      }
      return live;
    }
    let renderRows=null;
    function cast(){return renderRows||prepareCast(read());}
    function drawCast(opt,rows){
      renderRows=rows;
      try{base.draw(opt);}finally{renderRows=null;}
    }
    function prepareCast(state){
      const rows=people();if(!rows)return [];
      const town=state.town||[],fish=state.fish||[],size=fullCatalog?(state.help?4:3):0, live=fullCatalog?state.artists||[]:[],
        active=[],
        personnelStamp=['gate','gatepro','bar','barpro','generator'].map(k=>!!state.staff?.[k]?.active).join(':')+
          ':'+['wc','wc2','wc3'].map(id=>!!(state.serviceUnits?.[id]??(id==='wc'?state.services?.wc:null))?.crewHired).join(':')+':'+!!state.vj+':'+!!root.PVT_RAVE_STAFF_ART+':'+
          [state.layout.space?.booth,state.layout.space?.deckY,state.layout.space?.djX,state.rig?.stage,!!state.depot?.psy?.level,state.depot?.psyAtlas].join(':');
      for(const a of live){
        const pose=artistPose(a,state);if(!pose)continue;
        let row=performers.get(a.receiptId);
        if(!row){row={id:"crew:artist:"+a.receiptId,order:829+a.asset,phase:.1+a.asset*.27,role:"dance",energy:.8,priority:true,shadow:false,
          light:[0,0,0],target:[0,0,0],circusLight:[0,0,0]};performers.set(a.receiptId,row);}
        const t=pose.t,aerial=a.artist==="tecido";
        row.atlas=selected.indexOf(a.asset);row.x=pose.x;row.y=pose.y;row.z=pose.z;
        const tint=circusInks[a.artist],energy=circusLuminance(a,state,t)*.85;
        for(let k=0;k<3;k++)row.circusLight[k]=tint[k]*energy;
        row.shadowGround=pose.base;row.height=a.height;row.heading=pose.heading??(.19*Math.sin(t*.71));
        row.rate=aerial?1.25:2.8;row.role=pose.gait?'walk':'dance';row.stiltMotion=pose.gait||null;active.push(row);
      }
      const castStamp=active.map(row=>row.id).join("|");
      if(venueStamp!==state.layout.site.signature||previous!==rows||previousTown!==town||previousFish!==fish||size!==crewSize||castStamp!==artistStamp||personnelStamp!==staffStamp){
        previous=rows;previousTown=town;previousFish=fish;crewSize=size;artistStamp=castStamp;staffStamp=personnelStamp;
        for(const id of performers.keys())if(!live.some(a=>a.receiptId===id))performers.delete(id);
        venueStamp=state.layout.site.signature;
        costumes=[];
        const raveMap=root.PVT_MAPS?.current?.()?.id;
        const cast=fullCatalog&&state.layout.build&&townAtlasOffset>=0&&art?.guestId ? rows.map(row=>{
          const legacy=art.guestId(row.order);const id=art.raveLookId?.(row.order,raveMap)??(legacy==="sol_rave_bento"?"scar_rave_veterano01":legacy);if(!id||id==="sol_rave_bento"||id==="sol_rave_caio"||id==="sol_rave_duda"||id==="sol_rave_iris"||id==="sol_rave_marta"||id==="sol_rave_nara")return row;
          const sprite={...row,light:[...row.light],target:[...row.target]};
          costumes.push({row,sprite,id});
          return sprite;
        }):rows;
        if(crew[3])applyBarStaff(crew[3],state,townAtlasOffset,root.PVT_RAVE_STAFF_ART);
        const hires=fullCatalog?hiredStaff(state,floor,townAtlasOffset,root.PVT_RAVE_STAFF_ART):[];
        group=[...cast,...deployedCrew(state,size),...hires,...active,...town,...fish];
      }
      return group;
    }
    function syncCast(state,t){
      const rows=prepareCast(state);
      const playing=state.playing||state.bosque?.playing;
      for(const {row,sprite,id} of costumes){
        const look=art.guest(id,playing&&row.role==='dance'?'action':'idle');
        const {x,y,z,heading,phase,rate,role,energy,shadow,fidget,uv}=row;
        Object.assign(sprite,{x,y,z,heading,phase,rate,role,energy,shadow,fidget,uv,
          atlas:townAtlasOffset+look.index,frameSet:look.frameSet,height:look.height,rosterId:id});
      }
      if(crew.length){
        const stage=state.layout.space,frames=state.layout.site.frames;
        crew[2].x=-59+(stage.djX||0);crew[2].z=stage.booth-.75;crew[2].y=2.315+stage.deckY;
        crew[2].heading=0;
        if(frames?.stage)Object.assign(crew[2],frames.stage.pose(crew[2]));
        if(frames?.gate){
          const q=frames.gate.at(-64.27,15.14);
          Object.assign(crew[0],q,{y:floor(q.x,q.z)});
        }
        crew[0].heading=state.summary.doorReady?1.04:.58;
        const site=state.layout.site,bx=site.offset.bar.x,angle=frames?.bar?.yaw??(site.court?-Math.PI/2:0);
        const put=(row,x,z)=>{
          const world=site.court||frames?.bar?S.barPoint(site,x,z):{x,z};
          row.x=world.x;row.z=world.z;row.y=floor(world.x,world.z);
        };
        put(crew[3],bx-48.08,2.5);crew[3].heading=angle;
        put(crew[1],bx-50.11+(state.summary.serving?Math.sin(state.summary.barProgress*Math.PI)*.37:.02),2.63);
        crew[1].heading=angle+(state.summary.serving?-.15:0);
        crew[2].role=state.playing?'dance':'work';crew[2].rate=state.playing?3.75:0;
      }
      // The catalog's two poses are selected by behaviour. A waiting guest does not dance.
      for(const p of rows){
        if(p.aquatic)continue;
        if(p.stiltMotion){p.motionTime=t;p.motion=p.stiltMotion;continue;}
        if(p.town){
          p.motionTime=t;const step=p.phase;
          const movement=p.poseTown==="walk"||p.poseTown==="play";
          p.motion={pose:movement?(Math.sin(step)>.03?1:0):(p.rate>0&&Math.sin(t*p.rate+p.phase)>.2?1:0),
            sway:movement?.024*Math.sin(step):0,bob:p.poseTown==="play"?.023*Math.abs(Math.sin(step)):0};continue;
        }
        if(p.role==='dance'&&(state.playing||state.bosque?.playing))continue;
        if(state.pausedVenue&&!state.festivalQuiet){p.motion={pose:0,sway:0,bob:0};continue;}
        const walking=p.role==='walk'&&(state.festivalQuiet||state.playing||state.bosque?.playing||state.tripped||state.fuel<=0||state.closed);
        const stride=t*8.6+p.phase;
        const working=p===crew[1]&&state.summary.serving||p===crew[0]&&state.summary.doorReady;
        p.motionTime=t;
        const fidget=Number.isFinite(p.fidget)?p.fidget:0;
        const pose=state.festivalQuiet&&walking?(Math.sin(stride)>.03?1:0):((working||fidget>.32)&&Math.sin(t*3.1+p.order*.74)>.68?1:0);
        p.motion={pose,sway:walking?.034*Math.sin(stride):(.009+fidget*.024)*Math.sin(t+p.order),
          bob:walking?.048*Math.abs(Math.sin(stride)):.004*Math.sin(t*1.8+p.order)};
      }
      return rows;
    }
    // Prepare poses once, before the laser rig is traced in scene.draw.
    let primed=null;
    function setKey(state){
      const key=[state.layout.site.signature,state.lot.tier,state.depot?.tier,!!state.depot?.psy?.level,state.rig.stage,state.rig.art,state.rig.finish||'',state.rig.wings||0,state.risers||0,state.power?.index,state.cooler,state.draft,state.check,state.fast,state.canopy,state.economy,state.lights,state.laser,state.laser?root.PVT_RAVE_LIGHT_CUE.laser.signature(state.laserSetup):'',state.laserPoints?.join(','),state.screen,state.vj,state.fogMachine,state.services?.food?.tier,state.services?.wc?.units,state.serviceVisualKey,state.bosque?.bought,state.bosque?.gridUp,state.bosque?.gridLarge,state.bosque?.legacy,state.bosque?.upgraded,!!state.mythBeach].join('|');
      return key;
    }
    function ensureSet(state,key){
      if(key===stamp)return;
      const shape=root.PVT_RAVE_SET.assemble(floor,state);
      if(state.depot?.psy?.level)psyWorkbay(shape,floor,state,psyStation(state));
      root.PVT_RAVE_LASER_SURFACE.install(shape.bins[0],shape.laserFixtures);
      batch.install(shape);stamp=key;
    }
    function primeLaser(opt,actor){
      // The operator/camera can be far above the actual protagonist.
      const state=read(),rows=syncCast(state,opt.time);
      preparePsyLights(state,floor);
      const key=setKey(state);
      primed={state,rows,opt,key};
      root.PVT_RAVE_DEPOT_ART.prepareNavigation(state.layout.site.depot,state.depot,floor,opt.time);
      if(state.laser)ensureSet(state,key);
      root.PVT_RAVE_LASER_NPC.begin(state.laser?rows:null,state.laser?actor:null,root.PVT_AVATAR?.height??1.78);
      return !!state.laser;
    }
    function draw(opt){
      if(gl.isContextLost?.())return;
      const current=primed?.opt===opt?primed:null;primed=null;
      const state=current?.state||read(),t=opt.time;
      const key=current?.key??setKey(state);
      if(!current){root.PVT_RAVE_DEPOT_ART.prepareNavigation(state.layout.site.depot,state.depot,floor,t);preparePsyLights(state,floor);}
      ensureSet(state,key);
      const rows=current?.rows||syncCast(state,t);
      if(lastTime!==t||lastKit!==key||lastAudience!==rows){
        lastAudience=rows;
        batch.move(liveObjects(state,floor,opt,rows,exhaustSlots,artistPose));
        lastTime=t;lastKit=key;
      }
      batch.prepare(opt,state);batch.pass(0);batch.pass(1);
      if(state.layout.build){
        // The director looks down almost vertically. Keep everyone upright
        // on screen, including the corners. Rotate the native atlas around
        // planted feet just enough to retain the silhouettes. All characters
        // share the same camera basis, computed only once per pass.
        const {vp}=opt,flat=Math.hypot(vp[0],vp[8])||1,c=vp[0]/flat,s=-vp[8]/flat;
        const elevation=Math.atan2(Math.abs(vp[7]),Math.hypot(vp[3],vp[11]));
        const angle=state.managing?Math.min(.65,Math.max(0,elevation-.78)*.94):0;
        // Preserve the apparent height of a slightly inclined figure while
        // keeping screen depth constant along its spine. This avoids a fan
        // of leaning figures near the left and right edges of the viewport.
        const stature=Math.cos(elevation-angle);
        const lean=Math.sin(elevation)*stature;
        const raveAxes=angle?{forward:[s,0,c],right:[c,0,-s],up:[-s*lean,Math.cos(elevation)*stature,-c*lean]}:null;
        drawCast({...opt,raveAxes,daylight:state.daylight},rows);
      }else drawCast({...opt,daylight:state.daylight},rows);
      batch.prepare(opt,state);batch.pass(0,true);batch.pass(2);
    }
    return {...base,draw,cast,primeLaser,stats:()=>({...base.stats(),...batch.stats()}),dispose(){activePsyLights=[];root.PVT_RAVE_DEPOT_ART.prepareNavigation();root.PVT_RAVE_LASER_NPC.begin(null);root.PVT_RAVE_LASER_SURFACE.install(null);batch.dispose();base.dispose();}};
  }
  root.PVT_RAVE_PLACE=Object.freeze({create,props,builtins,selected,hiredStaff,applyBarStaff,psyStation,psyWorkbay,psyLights:()=>activePsyLights});
})(globalThis);

/* ASTRA_QA_FOG_MACHINE_place */
