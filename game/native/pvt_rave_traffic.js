/* Road ambience and parking drop-off. Pure simulation; no DOM, NPC ledger or save. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_TRAFFIC=api;
})(globalThis,()=>{
 'use strict';
 // Native WebGL screen right for tangent (ux,uz) is (-uz,+ux).
 const lane=2.06,accessLane=1.43,festivalDir=-1,MAX_AMBIENT=7,MAX_ORDERS=4,MAX_EVENTS=8;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const mix=(a,b,t)=>a+(b-a)*t;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const pt=(x,z)=>({x,z});
 const dimensions={hatch:{length:3.65,width:1.66,speed:10.2},pickup:{length:4.62,width:1.95,speed:9.2},truck:{length:5.85,width:2.16,speed:7.8}};
 const foot=Object.freeze([
   [-99,31.1],[-97.7,34.8],[-94.8,37.4],[-91,38],[-87,37.6],[-84,37],[-80,37]
 ].map(([x,z])=>Object.freeze(pt(x,z))));
 const entrance=Object.freeze(pt(-101.10,29.55));
 const prof=Object.freeze([
  24,27,32,35,35,27,13,7,6,9,11,12,8,9,11,9,7,6,6,8,10,12,16,21
 ]);
 const profile=(value)=>{
   const n=Number.isFinite(value)?((value%24)+24)%24:21;
   const h=Math.floor(n),interval=mix(prof[h],prof[(h+1)%24],n-h);
   return {interval,limit:clamp(Math.round(46/interval),1,MAX_AMBIENT)};
 };
 const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function lineAt(path,s,offset=0){
   const start=path.segments[0],last=path.segments.at(-1);
   s=clamp(s,0,path.length);
   let lo=0,hi=path.segments.length-1;
   while(lo<hi){const m=(lo+hi)>>1,q=path.segments[m];if(q.at+q.ds<s)lo=m+1;else hi=m;}
   const q=s===0?start:s===path.length?last:path.segments[lo];
   const t=clamp(s-q.at,0,q.ds);
   const x=q.x+t*q.ux,z=q.z+t*q.uz;
   if(!offset)return pt(x,z);
   // The same normal as the native camera, smoothed at spline sample boundaries.
   const a=lineAt(path,s-1.1),b=lineAt(path,s+1.1),len=Math.hypot(b.x-a.x,b.z-a.z)||1;
   return pt(x-offset*(b.z-a.z)/len,z+offset*(b.x-a.x)/len);
 }
 function pointAt(path,x,z){
   let best=Infinity,at=0;
   for(const q of path.segments){
     const t=clamp((x-q.x)*q.ux+(z-q.z)*q.uz,0,q.ds);
     const e=Math.hypot(x-q.x-t*q.ux,z-q.z-t*q.uz);
     if(e<best){best=e;at=q.at+t;}
   }
   return at;
 }
 function makePath(points){
   const nodes=[],segments=[];let length=0;
   for(const p of points){
     const prev=nodes.at(-1);
     if(prev){
       const ds=dist(prev,p);if(ds<.025)continue;
       segments.push({...prev,ux:(p.x-prev.x)/ds,uz:(p.z-prev.z)/ds,ds,at:length});length+=ds;
     }
     nodes.push(p);
   }
   return {nodes,segments,length};
 }
 function sampleSpan(path,start,end,offset=0,step=1.05){
   const n=Math.max(1,Math.ceil(Math.abs(end-start)/step));
   return Array.from({length:n+1},(_,k)=>lineAt(path,mix(start,end,k/n),offset));
 }
 const direction=(a,b)=>{const d=Math.max(.001,dist(a,b));return pt((b.x-a.x)/d,(b.z-a.z)/d);};
 function turn(a,da,b,db,r0,r1){
   const v=pt(a.x+da.x*r0,a.z+da.z*r0),w=pt(b.x-db.x*r1,b.z-db.z*r1);
   return Array.from({length:19},(_,k)=>{
    const t=k/18,u=1-t;
    return pt(a.x*u*u*u+3*v.x*u*u*t+3*w.x*u*t*t+b.x*t*t*t,
              a.z*u*u*u+3*v.z*u*u*t+3*w.z*u*t*t+b.z*t*t*t);
   });
 }
 function turnBetween(from,fromAt,fromDir,fromOffset,to,toAt,toDir,toOffset,r0,r1){
   const a=lineAt(from,fromAt,fromOffset),b=lineAt(to,toAt,toOffset);
   return turn(a,direction(lineAt(from,fromAt-fromDir*.85,fromOffset),a),
     b,direction(b,lineAt(to,toAt+toDir*.85,toOffset)),r0,r1);
 }
 const deliveryCache=new WeakMap(),deliveryFastCache=new WeakMap();
 function deliveryRoad(region,trip,passing=false){
   const cache=passing?deliveryFastCache:deliveryCache;
   if(cache.has(region))return cache.get(region);
   const town=region.routes.find(r=>r.id==='vila'),{road,dirt}=region;
   const junction=pointAt(road,35,40),exit=pointAt(road,-84,90),from=pointAt(town,54,56);
   const laneFrom=4.9,mergeAt=junction-6.35,exitAt=exit+5.6,accessAt=6.4;
   // The quick supplier uses the clear center corridor through the measured roads.
   // Both branches share the same origin, final approach, and advertised clock.
   const villageLane=passing?.74:-accessLane,highwayLane=passing?0:-lane,dirtLane=passing?-.72:accessLane;
   const end=dirt.length,coming=sampleSpan(town,from,laneFrom,villageLane);
   const start=turn(trip.origin,direction(trip.origin,pt(trip.origin.x,56)),
     coming[0],direction(coming[0],coming[1]),1.45,.95);
   const entering=turnBetween(town,laneFrom,-1,villageLane,road,mergeAt,-1,highwayLane,3.8,4.0);
   const leaving=turnBetween(road,exitAt,-1,highwayLane,dirt,accessAt,1,dirtLane,3.35,3.5);
   const off=sampleSpan(dirt,accessAt,end-3,dirtLane),last=off.at(-1),outside=trip.road.slice(-5);
   const link=turn(last,direction(off.at(-2),last),outside[0],direction(outside[0],outside[1]),2.2,3.3);
   const route=Object.freeze([...start,...coming,...entering,...sampleSpan(road,mergeAt,exitAt,highwayLane),...leaving,...off,...link,...outside].map(Object.freeze));
   cache.set(region,route);return route;
 }
 function network(region){
   if(region?.entry?.contract==='PVT_FRONTIER_MAP/1'){
    const r=region.roads,[x,z]=r.P,point=q=>pt(q[0],q[1]),distToP=q=>Math.hypot(q[0]-x,q[1]-z);
    const nearest=r.bay.reduce((i,q,j)=>distToP(q)<distToP(r.bay[i])?j:i,0);
    const line=makePath(r.inLane.map(point)),road=makePath(r.inLane.slice().reverse().map(point));
    const party=makePath([...r.inLane,...r.bay.slice(0,nearest+1)].map(point));
    const approach=r.toSite.slice(1).filter(q=>q[0]<=-80&&q[1]<=43).map(point);
    if(!approach.length||approach.length>9||party.length<10||!road.length)throw Error('Percurso de chegada inválido.');
    return {road,mainStart:0,mainEnd:road.length,party,partyStart:road.length,turnStart:Math.max(0,line.length-4),turnEnd:line.length+7,lotStart:line.length+7,entrance:pt(x,z),foot:approach,local:true};
   }
   const road=region?.road,dirt=region?.dirt,parking=region?.routes?.find(r=>r.id==='patio');
   if(!road?.segments?.length||!dirt?.segments?.length||!parking?.segments?.length)throw Error('Litoral roads unavailable');
   const a=pointAt(road,-196,154),b=pointAt(road,194,-110),turnAt=pointAt(road,-84,90);
   const mainStart=clamp(a,0,turnAt-45),mainEnd=clamp(b,turnAt+90,road.length);
   // Come from the village side, so the festival entrance is a right turn.
   const branchAt=turnAt+5.6,dirtAt=6.4,join=dirt.length;
   const start=clamp(branchAt+66,branchAt+21,mainEnd-6);
   const highway=sampleSpan(road,start,branchAt,lane*festivalDir);
   const link=turnBetween(road,branchAt,festivalDir,lane*festivalDir,dirt,dirtAt,1,accessLane,3.35,3.5);
   const access=sampleSpan(dirt,dirtAt,join-3,accessLane);
   const c=access.at(-1),p=lineAt(parking,2.7);
   const entranceTurn=turn(c,direction(access.at(-2),c),p,direction(p,lineAt(parking,4.1)),2.7,2.15);
   const lot=sampleSpan(parking,2.7,Math.min(13.2,parking.length-2));
   const l=lot.at(-1),stop=pt(-103.05,30.62);
   const bayTurn=turn(l,direction(lot.at(-2),l),stop,pt(-.55,-.835),2.15,1.6);
   const prefix=makePath(highway);
   const party=makePath([...highway,...link,...access,...entranceTurn,...lot,...bayTurn]);
   const turnStart=prefix.length,turnEnd=turnStart+makePath(link).length;
   const lotStart=makePath([...highway,...link,...access,...entranceTurn]).length;
   return {road,mainStart,mainEnd,party,partyStart:start,branchAt,turnStart,turnEnd,lotStart,entrance,foot,stop};
 }
 function create(region,{seed=948217}={}){
   const n=network(region),random=rng(seed>>>0),depart=n.entrance,walk=n.foot;
   const ambient=[[],[]],wait=[0,0],requests=[],events=[],cars=[];
   let started=false,serial=0,partyNo=0,visible=[],hour=21,completed=0;
   const sign=i=>i===0?1:-1,stepFor=h=>profile(h).interval*(.75+random()*.56);
   function trafficKind(){const p=random();return p<.55?'hatch':p<.85?'pickup':'truck';}
   function spawn(i,at){
     const kind=trafficKind(),d=dimensions[kind],u=.87+random()*.33;
     return {id:'traf-a'+(++serial),kind,party:false,at,direction:i,pace:d.speed*u,speed:0};
   }
   const laneStart=i=>i===0?n.mainStart:n.mainEnd;
   const laneEnd=i=>i===0?n.mainEnd:n.mainStart;
   function lanePose(i,at){
     const s=sign(i),o=lane*s,l=lineAt(n.road,at,o);
     const a=lineAt(n.road,at-s*.86,o),b=lineAt(n.road,at+s*.86,o);
     return {...l,yaw:Math.atan2(b.x-a.x,b.z-a.z)};
   }
   function partyPose(at){
     const p=lineAt(n.party,at),a=lineAt(n.party,at-.64),b=lineAt(n.party,at+.64);
     return {...p,yaw:Math.atan2(b.x-a.x,b.z-a.z)};
   }
   function fill(p){
     for(let i=0;i<2;i++){
       const span=n.mainEnd-n.mainStart;
       for(let k=0;k<p.limit;k++){
         const t=(k+.19+random()*.55)/p.limit;
         const c=spawn(i,laneStart(i)+sign(i)*t*span);
         c.speed=c.pace;ambient[i].push(c);
       }
       wait[i]=stepFor(hour)*(.35+random()*.55);
     }
   }
   function requestParty(count,token){
     if(!Number.isInteger(count)||count<1||count>5||requests.length+cars.length>=MAX_ORDERS||events.length>=MAX_EVENTS)return null;
     const id='traf-p'+(++partyNo);
     requests.push({id,count,token});return id;
   }
   function publish(){
     visible=ambient.flat().map(v=>Object.freeze({id:v.id,kind:v.kind,party:false,
       ...lanePose(v.direction,v.at),dist:Math.abs(v.at-laneStart(v.direction)),stop:v.speed<v.pace*.75}));
     for(const car of cars)visible.push(Object.freeze({id:car.id,kind:car.kind,party:true,...partyPose(car.at),
       dist:car.at,stop:car.arrived||car.speed<1.8,turn:!car.arrived&&car.at>=n.turnStart-10&&car.at<n.turnEnd}));
     visible=Object.freeze(visible);
   }
   const carLen=c=>dimensions[c.kind].length;
   const gap=(a,b)=>(carLen(a)+carLen(b))*.5+2.35;
   function freeEntry(party){
     const s=party?n.partyStart:laneStart(1);
     return !ambient[1].some(v=>Math.abs(v.at-s)<10);
   }
   function considerParty(){
     if(cars.length>=3||!requests.length||events.length+cars.length>=MAX_EVENTS||!freeEntry(true)||cars.some(v=>v.at<23))return;
     const q=requests.shift(),kind=Number(q.id.slice(6))%4===0?'pickup':'hatch';
     cars.push({...q,kind,at:0,speed:0,dwell:0,arrived:false});
   }
   const partyLane=car=>!car.arrived&&car.at<n.turnStart+.4?pointAt(n.road,lineAt(n.party,car.at).x,lineAt(n.party,car.at).z):null;
   function blockedAhead(pose,actor,obstacles){
     let max=Infinity;
     const x1=Math.sin(pose.yaw),z1=Math.cos(pose.yaw);
     for(const o of obstacles){
       if(!Number.isFinite(o?.x)||!Number.isFinite(o?.z)||o.airborne)continue;
       const dx=o.x-pose.x,dz=o.z-pose.z,y=dx*x1+dz*z1,lateral=Math.abs(dx*z1-dz*x1);
       const radius=Number.isFinite(o.radius)?clamp(o.radius,.2,4):.85;
       const edge=carLen(actor)*.5+radius+1.15;
       if(lateral<dimensions[actor.kind].width*.5+radius&&y>-.2&&y<edge+6)max=Math.min(max,Math.max(0,y-edge));
     }
     return max;
   }
   function moveLane(i,d,p,obstacles){
     const line=ambient[i],dir=sign(i);
     line.sort((a,b)=>dir*(b.at-a.at));
     const laneParty=i===1?cars.map(c=>[c,partyLane(c)]).filter(([,at])=>at!==null):[];
     for(let k=0;k<line.length;k++){
       const v=line[k],q=line[k-1],pose=lanePose(i,v.at);
       let free=q?Math.max(0,dir*(q.at-v.at)-gap(v,q)):Infinity;
       for(const [car,at] of laneParty)if(dir*(at-v.at)>=0)free=Math.min(free,Math.max(0,dir*(at-v.at)-gap(v,car)));
       if(obstacles.length)free=Math.min(free,blockedAhead(pose,v,obstacles));
       const speed=Math.min(v.pace,free*.95);
       v.speed=speed<v.speed?speed:Math.min(speed,v.speed+2.9*d);
       v.at+=dir*Math.min(free,v.speed*d);
     }
     while(line.length&&dir*(line[0].at-laneEnd(i))>=0)line.shift();
     wait[i]-=d;
     if(wait[i]<=0&&line.length<p.limit){
       const s=laneStart(i),partyConflict=laneParty.some(([,at])=>Math.abs(s-at)<11);
       if(!partyConflict&&!line.some(v=>Math.abs(v.at-s)<10)){
         line.push(spawn(i,s));wait[i]=stepFor(hour);
       }else wait[i]=.38;
     }
   }
   function moveParty(d,allowed,obstacles){
     if(cars[0]?.arrived){ const car=cars[0];
       car.dwell-=d;
       if(car.dwell<=0)cars.shift();
     }
     if(!allowed)return; for(let k=0;k<cars.length;k++){ const car=cars[k],lead=cars[k-1]; if(car.arrived)continue;
     const q=car,remaining=n.party.length-q.at,pose=partyPose(q.at);
     let free=obstacles.length?blockedAhead(pose,q,obstacles):Infinity;
     // Reserve space ahead of each car, including while its leader occupies the bay.
     if(lead)free=Math.min(free,Math.max(0,lead.at-car.at-Math.max(8.5,gap(car,lead)))); const at=partyLane(car); if(at!==null)for(const v of ambient[1])if(v.at<=at)free=Math.min(free,Math.max(0,at-v.at-gap(q,v)));
     const merge=clamp((n.turnStart-q.at)/12,0,1),turning=q.at>=n.turnStart&&q.at<n.turnEnd;
     const roadPace=q.at<n.turnStart?mix(4.5,11.1,merge):turning?4.5:q.at<n.lotStart?7.1:4.15;
     const speed=Math.min(roadPace,Math.sqrt(2*3.1*remaining),free*1.15);
     q.speed=speed<q.speed?speed:Math.min(speed,q.speed+2.95*d);
     q.at+=Math.min(remaining,free,q.speed*d);
     if(n.party.length-q.at<=.043){
       q.at=n.party.length;q.arrived=true;q.dwell=3.15;q.speed=0;completed++;
       events.push(Object.freeze({id:q.id,count:q.count,token:q.token,x:depart.x,z:depart.z,entrance:depart,foot:walk}));
     }
   }
   }
   function tick(dt,{hour:clockHour,partyMoving=true,obstacles=[],deliveries=[]}={}){
     if(!Number.isFinite(dt)||dt<=0)return;
     if(Number.isFinite(clockHour))hour=clockHour;
     const p=profile(hour),obs=Array.isArray(obstacles)?obstacles.slice(0,12):[];
     if(Array.isArray(deliveries))obs.push(...deliveries.slice(0,8));
     if(!started){started=true;fill(p);}
     let todo=Math.min(1,dt);
     while(todo>1e-8){
       const d=Math.min(.05,todo);todo-=d;
       if(partyMoving)considerParty();
       for(let i=0;i<2;i++)moveLane(i,d,p,obs);
       moveParty(d,partyMoving,obs);
     }
     publish();
   }
   function drain(){return events.splice(0);}
   function reset(){ambient[0].length=0;ambient[1].length=0;requests.length=0;events.length=0;cars.length=0;visible=[];started=false;completed=0;}
   return Object.freeze({tick,requestParty,drain,rows:()=>visible,reset,
     summary:()=>({ambient:ambient[0].length+ambient[1].length,party:cars.length>0,partyCars:cars.length,queued:requests.length,completed,hour})});
 }
 return Object.freeze({create,profile,network,deliveryRoad});
});
