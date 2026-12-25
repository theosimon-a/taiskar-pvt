/* Survey of the isolated clearing, in native PVT metres. +Z is the road.
 * Route planning, interaction reach, solid edges and set dressing use this same plan. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PVT_RAVE_SITE = api;
})(globalThis, () => {
  'use strict';
  const pt = (x,z) => ({x,z});
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const path = (...pairs) => pairs.map(([x,z]) => pt(x,z));
  const road = path([-80,37],[-74,37],[-69,36],[-65,33],[-63,29],[-63,25.4]);
  const outbound = path([-56.6,13.6],[-56.6,17.2],[-57.3,21.5],[-59.9,26],[-61.2,30],
    [-63.6,34.6],[-68,38],[-74,39.3],[-80,39.3]);
  const land = {
    spawn:pt(-61.54,26.36), outside:road[0], road, gate:pt(-63.12,16.05),
    lane:path([-63.12,13.55],[-65.32,11.05]), dance:pt(-59,4.98),
    barLane:pt(-50.18,10.32), counter:pt(-50.18,4.55),
    pickup:pt(-47.88,4.55), outbound, generator:pt(-70.1,-4.7)
  };
  // Both services sit inside the smallest deed, away from its only emergency
  // exit and away from the old bar merge. These measurements drive the mesh.
  const serviceSite=Object.freeze({
    food:{x:-46.25,z:11.65,w:2.15,d:4.32,h:2.88,front:-48.96,back:-48.96,entry:9.35,depart:14.38},
    wc:{x:-71.8,z:6.24,w:1.34,d:1.29,h:2.44,max:2,gap:1.55,front:-69.96,aisle:-68.61}
  });
  // The road, queue at the gate and central aisles stay continuous during
  // expansion. The food court opens to the east, sanitation and power to
  // the west. Never move a guest or change a ticket to make room.
  const moves=Object.freeze([
    [0,0,0,0,0], [1.25,2.65,-1.9,-1.85,-1.35],
    [2.9,6.35,-6.8,-5.6,-4.25], [4.5,9.25,-10.45,-8.55,-7.5],
    [5.65,12.65,-13.6,-12.6,-10.35]
  ]);
  const shift=(p,x,z=0)=>({...p,x:p.x+x,z:p.z+z});
  // Production belongs behind the power yard, on the backstage side of each deed.
  // Turn into each forecourt only beyond the rear rail of that plot's generator.
  const offices=Object.freeze({2:[-76.6,-18.5,-13.25],3:[-81.55,-23,-17.1],4:[-88.6,-27.8,-21.1]});
  const porch=Object.freeze({half:2.335,back:-2.0195,front:2.1495,y:.035,rampHalf:.94,rampEnd:4.49});
  // Align both service fronts to the piste. The compact starter keeps its proven
  // south-facing walk-up. Keep the right perimeter and the Bosque artery at x=-35.55 clear.
  const courtCenters=Object.freeze([null,-44.55,-39.15,-39.35,-39]);
  function barPoint(site,x,z){
    if(site.frames?.bar)return site.frames.bar.at(x,z);
    const c=site.court;if(!c)return pt(x,z);
    const u=x-(site.offset.bar.x-48.86),v=z-1.99;
    return pt(c.x-v,c.z+u);
  }
  function barLocal(site,x,z){
    if(site.frames?.bar)return site.frames.bar.local(x,z);
    const c=site.court;if(!c)return pt(x,z);
    return pt(site.offset.bar.x-48.86+z-c.z,1.99+c.x-x);
  }
  function barBox(site,x,z,w,d,h){
    const q=barPoint(site,x,z);return [q.x,q.z,site.court?d:w,site.court?w:d,h];
  }
  function barSlotFor(site,i){return barPoint(site,site.offset.bar.x+land.counter.x,land.counter.z+1.08*i);}
  // The service lease occupies the same roadside shoulder as plots grow
  // north and sideways. It is entirely south of their invariant front fence.
  // The supplier spur leaves the main road before the visitor entry bend.
  const depot=Object.freeze({
    x:-74.60,z:27.80,w:4.62,d:3.42,h:3.42,
    inboundX:-91,roadZ:38,bayX:-74.60,bayZ:31.83,
    route:Object.freeze(path([-91,38],[-86.1,38],[-83.4,36.5],[-81.5,34.3],[-78.5,32.75],[-74.6,31.83]).map(Object.freeze)),
    walk:Object.freeze(path([-63.82,25.95],[-66.45,25.68],[-69.75,27.68],[-72.07,29.9],[-74.6,30.04]).map(Object.freeze))
  });
  const cityTrips=new WeakMap();
  function depotSupply(region){
    if(!region)return null;
    if(cityTrips.has(region))return cityTrips.get(region);
    const town=region.routes.find(r=>r.id==="vila")?.nodes;
    const highway=region.road?.nodes,access=region.dirt?.nodes;
    if(!town||!highway||!access)throw Error("Missing Litoral supplier roads");
    const loc=(a,x,z)=>a.findIndex(q=>q[0]===x&&q[1]===z);
    const junction=loc(highway,35,40),turn=loc(highway,-84,90),townTurn=loc(town,54,56);
    if(townTurn<0||junction<=turn||turn<0)throw Error("Disconnected Litoral supplier roads");
    const origin=pt(55.65,52.95),destination=depot.route.at(-1);
    // The Expresso lifts behind the village warehouse, off the road and its truck apron.
    const airOrigin=Object.freeze(pt(55.7,42.5));
    const nodes=[origin,pt(55.65,56),...town.slice(0,townTurn+1).reverse().map(q=>pt(...q)),
      ...highway.slice(turn,junction).reverse().map(q=>pt(...q)),...access.slice(1).map(q=>pt(...q)),...depot.route.slice(1)];
    const road=Object.freeze(nodes.map(q=>Object.freeze(q))),meters=road.slice(1).reduce((sum,q,i)=>sum+distance(road[i],q),0);
    const trip=Object.freeze({road,origin,airOrigin,destination,meters,airMeters:distance(origin,destination)});
    cityTrips.set(region,trip);return trip;
  }
  function pointSeg(x,z,a,b){
    const u=b.x-a.x,v=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v)));
    return Math.hypot(x-a.x-t*u,z-a.z-t*v);
  }
  // A rounded band around the actual deed, plus the parking apron and the last approach.
  // This is a control reach, not a physical barrier and not a camera distance.
  function managementNear(player,lot,region){
    const x=player?.x,z=player?.z;
    if(!Number.isFinite(x)||!Number.isFinite(z)||!lot)return false;
    const outside=(l,r,b,f)=>Math.hypot(Math.max(0,l-x,x-r),Math.max(0,b-z,z-f));
    if(outside(lot.left,lot.right,lot.back,lot.front)<=14)return true;
    if(depot.walk.some((b,i)=>i&&pointSeg(x,z,depot.walk[i-1],b)<=2.8))return true;
    const p=region?.park;
    if(p&&outside(p.x-p.w/2,p.x+p.w/2,p.z-p.d/2,p.z+p.d/2)<=3.25)return true;
    return region?.routes?.some(r=>(r.id==="portaria"||r.id==="patio")&&r.nodes.some(([u,v],i)=>{
      if(!i)return false;
      const [a,b]=r.nodes[i-1];return pointSeg(x,z,pt(a,b),pt(u,v))<=r.width/2+1.6;
    }))===true;
  }
  function depotClearance(x,z,r=0){
    if(x>=-80.1-r&&x<=-68.9+r&&z>=23.8-r&&z<=33.9+r)return true;
    if(Math.abs(x-depot.x)<depot.w*.5+.48+r&&Math.abs(z-depot.z)<depot.d*.5+.65+r)return true;
    if(depot.route.some((b,i)=>i&&pointSeg(x,z,depot.route[i-1],b)<1.62+r))return true;
    return depot.walk.some((b,i)=>i&&pointSeg(x,z,depot.walk[i-1],b)<.80+r);
  }
  const designs=new Map();
  function plan(lot){
    const tier=lot?.tier??0;
    if(designs.has(tier))return designs.get(tier);
    const [bar,truck,loo,gx,gz]=moves[tier];
    const offset={bar:pt(bar,0),generator:pt(gx,gz),food:pt(truck,0),wc:pt(loo,0)};
    const court=tier?pt(courtCenters[tier],5.55):null, transform={offset,court};
    const pbar=p=>barPoint(transform,p.x+bar,p.z);
    const local={...land,generator:shift(land.generator,gx,gz),barLane:pbar(land.barLane),
      counter:pbar(land.counter),pickup:pbar(land.pickup)};
    const {wc:w,food:f}=serviceSite;
    const food={...shift(f,truck),front:f.front+truck,back:f.back+truck};
    const wc={...shift(w,loo),front:w.front+loo,aisle:w.aisle+loo};
    const points=stations.map(p=>{const a=offset[p.id];return p.id==="bar"?{...p,...pbar(p)}:a?shift(p,a.x,a.z):p;});
    points.push({id:'depot',label:'Depósito',x:depot.x,z:depot.z+2.25,radius:2.18});
    const office=offices[tier],cabin=office?pt(office[0],office[1]):null;
    const serviceX=gx-65.5;
    const westAccess=office?path([-65.95,11.78],[serviceX,4.3],[serviceX,gz+2.4]):null;
    const officeAccess=office?[...westAccess,...path([serviceX,office[2]],[cabin.x,office[2]],[cabin.x,cabin.z+2.73])]:null;
    const circus=tier>=2?pt(-43.3+2.45*(tier-2),-7.85-2.35*(tier-2)):null;
    if(cabin){
      points.push({id:'office',label:'Central de comando',...shift(cabin,0,1.48),radius:1.79},
        {id:'circus',label:'Circo',...shift(circus,0,1),radius:2.64});
    }
    if(tier>=3&&globalThis.PVT_RAVE_BOSQUE)points.push(globalThis.PVT_RAVE_BOSQUE.at);
    const result={tier,offset,court,land:local,food,wc,cabin,circus,officeAccess,westAccess,depot,stations:points};
    designs.set(tier,result);
    return result;
  }
  const gateSlot = i => pt(land.gate.x,land.gate.z+1.16*i);
  const barSlot = i => pt(land.counter.x,land.counter.z+1.08*i);
  // Every double row has a clear eastbound aisle through its middle. Dancers
  // keep their place during a bar trip. Spare pads leave space for the player.
  const spots=[];
  for(const row of [1,0,2,3,-1,-2])for(const side of [-1,1])for(let col=0;col<12;col++){
    const aisle=2.39+row*2.56,seed=17*row+col*7+side*3;
    const x=-59+(col-5.5)*.947+side*.058+Math.sin(seed*1.83)*.047;
    const z=aisle+side*.803+Math.cos(seed*2.75)*.032;
    const tier=row===-2?3:row===-1?2:0;
    spots.push({x,z,row,col,aisle,tier});
  }
  // Native Nave Núcleo. Survey of the six low stock assemblies in the
  // original GLB (footplates + cables up to 1.8m after scale). This is also
  // the shade polygon. Keep the anchors clear even before raising the roof.
  const canopy=Object.freeze({x:-60.10,z:5.80,scale:.53,heading:-Math.PI/60,referenceY:2.295546770095825});
  const ca=Math.cos(canopy.heading),sa=Math.sin(canopy.heading);
  const anchors=[[-11.023,9.276],[-12.303,.934],[-8.948,-9.26],
    [8.948,-9.26],[12.303,.934],[11.023,9.276]].map(([u,v])=>pt(
    canopy.x+(u*ca+v*sa)*canopy.scale,canopy.z+(v*ca-u*sa)*canopy.scale));
  function shaded(x,z){
    let inside=false;
    for(let i=0,j=anchors.length-1;i<anchors.length;j=i++){
      const a=anchors[i],b=anchors[j];
      if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
    }
    return inside;
  }
  for(const p of spots){
    p.shade=shaded(p.x,p.z);
    p.free=anchors.every(a=>Math.hypot(a.x-p.x,a.z-Math.min(Math.max(a.z,Math.min(p.z,p.aisle)),Math.max(p.z,p.aisle)))>.715);
  }
  const spaces=space=>{
    const tier=space?.tier??0;
    return spots.map((p,i)=>i).filter(i=>spots[i].free&&spots[i].tier<=tier&&
      (tier>0||spots[i].row<=2&&spots[i].col>=2&&spots[i].col<=9));
  };
  const stations=[
    {id:'gate',label:'Portaria',x:-62.25,z:16.1,radius:3.55},
    {id:'bar',label:'Bar',x:-49.35,z:4.14,radius:3.6},
    {id:'food',label:'Food Truck',x:-48.96,z:11.65,radius:1.75},
    {id:'wc',label:'Banheiros',x:-69.97,z:7.70,radius:2.38},
    {id:'stage',label:'Montar a festa',x:-59,z:-1.07,radius:3.2},
    {id:'generator',label:'Gerador',x:-69.8,z:-4.25,radius:3.42}
  ];
  function nearest(player,big=false,id=null,reachScale=1,unit=null){
    if(!player)return null;
    let best=null;
    const design=big?.site||plan(big?.lot);
    const anchors=design.stations.concat((big?.mounts||[]).filter(u=>u.select).map(u=>({
       x:u.x,z:u.z,id:'stage',bay:u.bay,label:u.name,radius:2.1})));
    for(const point of anchors){
      if(id&&point.id!==id||unit&&(point.unit||point.id)!==unit)continue;
      const x=point.x,z=!design.frames&&point.id==='stage'&&!point.bay?big?.space?.front??point.z:point.z;
      const d=Math.hypot(player.x-x,player.z-z);
      if(d>point.radius*reachScale||best&&d>=best.distance)continue;
      if(design.frames){
        const a=design.frames[point.unit],p=a?.local(player.x,player.z);
        if(p&&(point.id==='bar'&&p.z<3.25||point.id==='generator'&&p.x>-67.25||
          point.id==='office'&&(p.z< -18.95||Math.abs(p.x+76.6)>2.16)||
          point.id==='circus'&&p.z< -7.76||point.id==='depot'&&(p.z<29.43||Math.abs(p.x+74.6)>2.28)))continue;
        best={...point,x,z,distance:d};continue;
      }
      if(point.id==='bar'&&barLocal(design,player.x,player.z).z<3.25)continue;
      if(point.id==='generator'&&player.x>-67.25+design.offset.generator.x)continue;
      if((point.id==='office'&&player.z<design.cabin.z-.45||point.id==='circus'&&player.z<z-.91))continue;
      if(point.id==='office'&&Math.abs(player.x-design.cabin.x)>2.16)continue;
      if(point.id==='depot'&&(player.z<design.depot.z+design.depot.d*.5-.08||Math.abs(player.x-design.depot.x)>2.28))continue;
      best={...point,x,z,distance:d};
    }
    return best;
  }
  // Horizontal segments [x1,z1,x2,z2, style]. Ropes also bound the FIFO corridors.
  function perimeter(lot={}){
    const {left:l=-73,right:r=-45,back:b=-8}=lot;
    const {bar,generator:{x:g,z:h}}=plan(lot).offset;
    return [
      [l,b,l,15.5,0],[l,b,r,b,0],[r,b,r,15.5,0],
      [l,15.5,-65.3,15.5,0],[-59.13,15.5,-57.8,15.5,0],[-55.38,15.5,r,15.5,0],
      [-64.07,16.6,-64.07,23.1,1],[-62.18,15.5,-62.18,15.80,1],[-62.18,17.48,-62.18,23.1,1],
      [-57.8,15.5,-57.8,18.7,1],[-55.38,15.5,-55.38,18.7,1],
      [g-67.24,h-6.94,g-67.24,h+.5,2],[g-73,h-6.94,g-67.24,h-6.94,2],
      [g-73,h-6.94,g-73,h+.5,2],[g-73,h+.5,g-70.92,h+.5,2],[g-67.24,h+.5,g-68.1,h+.5,2],
      // The first plot needs stanchions in the shared passage. The wider
      // court keeps an open approach when the counter moves outwards.
      ...(!lot.tier?[[bar.x-51.06,5.55,bar.x-51.06,9.17,1],[bar.x-49.30,5.55,bar.x-49.30,9.17,1]]:[])
    ];
  }
  const fence=perimeter();
  const roadside=[[-67.2,29.7],[-58,28],[-70,33],[-62.75,37.4],[-77,34.7]];
  function pillars(site,dz=0){
    const {offset:{bar:{x:b},generator:{x:g,z:h}}}=site;
    return [...roadside,[-65.3,15.5],[-59.13,15.5],[-57.8,15.5],[-55.38,15.5],
      ...[[b-51.62,3.44],[b-46.1,3.44],[b-51.62,.45],[b-46.1,.45]].map(([x,z])=>{const q=barPoint(site,x,z);return [q.x,q.z];}),
      [-66.85,9.1+dz],[-52.1,9.1+dz],[-66.85,1.5+dz],[-52.1,1.5+dz],
      [g-68.1,h+.5],[g-70.92,h+.5],[-65.2,23.3],[-58.38,23.3]];
  }
  const posts=pillars(plan());
  const pisteCache=new Map();
  function pistePoints(dz){
    if(!dz)return spots;
    if(!pisteCache.has(dz))pisteCache.set(dz,spots.map(p=>({...p,z:p.z+dz,aisle:p.aisle+dz})));
    return pisteCache.get(dz);
  }
  function frames(site,dz=0,wcUnits=1){
    const {offset:{bar:{x:b},generator:{x:g,z:h}},cabin,circus,food,wc,depot:dep}=site;
    const rows=[
      [-64.52,15.37,1.66,2.18,2.48],barBox(site,b-48.86,1.99,5.64,3.66,2.77),
      [g-70.1,h-4.7,2.6,1.68,2.09],[g-71.93,h-5.02,.83,2.68,1.45],
      [g-68.39,h-5.24,.67,1.17,1.9],...pillars(site,dz).map(([x,z])=>[x,z,.24,.24,3.28]),
      [food.x,food.z,food.w,food.d,food.h],[dep.x,dep.z,dep.w,dep.d,dep.h],
      ...Array.from({length:wcUnits>=2?2:1},(_,i)=>[wc.x,wc.z+i*wc.gap,wc.w,wc.d,wc.h])
    ];
    if(cabin){
      const cabinOnly=row=>Object.assign(row,{cabinOnly:true});
      // Open-front control room. The desk is inside the porch.
      rows.push(cabinOnly([cabin.x,cabin.z-.72,4.78,2.81,2.65]),
        cabinOnly([cabin.x,cabin.z+1.38,4.68,1.42,.73]), // Keep the operator in the forecourt, not through the porch floor.
        [circus.x,circus.z-.26,3.9,2.44,2.05]);
      for(const k of [-1,1]){
        rows.push(cabinOnly([cabin.x+k*2.31,cabin.z+1.27,.18,1.6,2.72]),
          [circus.x+k*2.14,circus.z+1.59,.18,.18,2.52],
          [circus.x+k*2.14,circus.z-1.59,.18,.18,2.52]);
      }
    }
    return rows;
  }
  const rails=segments=>segments.map(([x,z,u,v,style])=>
      [(x+u)*.5,(z+v)*.5,Math.abs(x-u)+.12,Math.abs(z-v)+.12,style===1?.99:1.18]);
  const solids=frames(plan()).concat(rails(fence));
  function fixed(layout,wcUnits=1){
    // Only Templo received the earlier four-metre stage recession.
    const pisteZ=layout.space?.tier===2?-4:0,seatPoints=pistePoints(pisteZ);
    const site=plan(layout.lot),fence=perimeter(layout.lot),blocks=frames(site,pisteZ,wcUnits).concat(rails(fence),layout.blocks||[]);
    const placed={...layout,site,blocks,fence,seatPoints,pisteZ};
    return {...placed,spots:spaces(layout.space).filter(i=>!pisteZ||padClear(placed,seatPoints[i]))};
  }
  function padClear(layout,p){
    const steps=Math.ceil(Math.abs(p.z-p.aisle)/.18);
    for(let i=0;i<=steps;i++)if(collides(p.x,p.z+(p.aisle-p.z)*i/Math.max(1,steps),.34,layout))return false;
    return true;
  }
  const defaultBlocks=solids.concat([[-59,-4,6,5.8,4.1]]);
  function collides(x,z,r=.36,big=false,yAbove=0,walkOnNativeDeck=false,player=false) {
    for(const b of (big?.blocks||defaultBlocks)){
      // Visitors and install checks keep the conservative deck exclusion volumes.
      // The player uses actual step/deck triangles, after native mesh collision.
      if(player&&b.cabinOnly||walkOnNativeDeck&&big?.deck?.includes(b)||yAbove>=b[4])continue;
      const dx=Math.max(0,Math.abs(x-b[0])-b[2]/2);
      if(dx>=r)continue;
      const dz=Math.max(0,Math.abs(z-b[1])-b[3]/2);
      if(dx*dx+dz*dz<r*r)return true;
    }
    return false;
  }
  // Shared local geometry: floor/ramp, furnishing clearance and camera agree.
  function porchRamp(c,x,z,ground){
    const t=Math.min(1,Math.max(0,(z-c.z-porch.front)/(porch.rampEnd-porch.front)));
    return (ground(c.x,c.z)+porch.y)*(1-t)+(ground(x,c.z+porch.rampEnd)+.005)*t;
  }
  function officeSurface(c,x,z,limit,base,ground,r=.35){
    if(c?.frame){
      const p=c.frame.local(x,z);
      return officeSurface({x:-76.6,z:-18.5},p.x,p.z,limit,base,c.frame.ground(ground),r);
    }
    if(!c)return base;
    const u=x-c.x,v=z-c.z;
    let y;
    if(Math.hypot(Math.max(0,Math.abs(u)-porch.half),Math.max(0,porch.back-v,v-porch.front))<r)y=ground(c.x,c.z)+porch.y;
    let result=y!==undefined&&y<=limit+.0001?Math.max(base,y):base;
    const top=ground(c.x,c.z)+.925;
    if(Math.hypot(Math.max(0,Math.abs(u)-2.0425),Math.max(0,-1.725-v,v+.595))<r&&top<=limit+.0001)result=Math.max(result,top);
    return result;
  }
// Cabin in local metres. The whole head disk must clear the underside, both
  // when rising and when moving underneath it (backstage.cabin and set.board).
  function officeCover(u,v,r,lo,hi,volume=false){
    u=Math.abs(u);
    if(u>2.77+r||Math.abs(v)>2.51+r||lo>3.64||hi<1.79)return hi;
    const take=(base,cap)=>{
      if((volume?lo<cap:lo<=base+.002)&&base<hi)hi=base;
    };
    const box=(half,z,depth,base,cap)=>{
      if(Math.hypot(Math.max(0,u-half),Math.max(0,Math.abs(v-z)-depth))<=r)take(base,cap);
    };
    box(2.445,2,.095,2.485,2.675);       // front beam
    box(1.0125,2.124,.055,2.45,2.946);   // production sign frame
    box(.965,2.185,0,2.49,2.906);        // lettered face 6 mm ahead
    if(Math.abs(u-2.306)<=.085+r)box(2.391,-.21,2.315,2.57,2.73);
    if(Math.abs(u-2.275)<=.14+r)box(2.415,-.1,2.41,2.73,2.813);
    // Horizontal reach of the disk at each strip. Use the low and high edges
    // of the inclined round stock, including its actual thickness.
    const strip=(dz,left,right,high,low,rad)=>{
      if(dz>r)return;
      const dx=Math.sqrt(Math.max(0,r*r-dz*dz));
      if(u+dx<left-rad||u-dx>right+rad)return;
      const slope=(high-low)/(right-left),pad=rad*Math.hypot(1,slope);
      const base=Math.max(low-rad,high-(u+dx-left)*slope-pad);
      const cap=Math.min(high+rad,high-(u-dx-left)*slope+pad);
      take(base,cap);
    };
    strip(Math.max(0,Math.abs(v-1.98)-.076),1.44,2.28,2.632,1.88,.076);
    strip(Math.max(0,Math.abs(Math.abs(v)-2.32)-.092),0,2.4297,3.439,2.52,.092);
    strip(Math.max(0,Math.abs(Math.abs(v)-2.4)-.104),0,2.67,3.535,2.745,.094);
    strip(Math.max(0,Math.abs(v)-2.41),0,2.67,3.535,2.745,.024);
    return hi;
  }
  function officeVolume(c,x,z,r,feet,height,ground){
    if(c?.frame){
      const p=c.frame.local(x,z);
      return officeVolume({x:-76.6,z:-18.5},p.x,p.z,r,feet,height,c.frame.ground(ground));
    }
    if(!c||!Number.isFinite(feet))return false;
    const u=x-c.x,v=z-c.z,y=ground(c.x,c.z),a=feet-y,b=a+height;
    const hit=(left,right,back,front,bottom,top)=>a<top-.013&&b>bottom+.005&&
      Math.hypot(Math.max(0,left-u,u-right),Math.max(0,back-v,v-front))<r;
    const open=Math.abs(u)<porch.rampHalf-r*.4&&v>=porch.front-.035;
    if(!open&&hit(-porch.half,porch.half,porch.back,porch.front,-4,porch.y))return true;
    if(hit(-2.4,2.4,-2.074,-1.926,-.15,2.72)||hit(-2.0425,2.0425,-1.725,-.595,.035,.925))return true;
    for(const s of [-1,1]){
      if(hit(s*2.34-.085,s*2.34+.085,-1.99,1.15,.02,2.64))return true;
      for(const edge of [-2,2])if(hit(s*2.3-.131,s*2.3+.131,edge-.128,edge+.128,-.15,2.74))return true;
    }
    return officeCover(u,v,r,a,b,true)<b;
  }
  function officeHead(c,x,z,bottom,top,r,ground){
    if(c?.frame){
      const p=c.frame.local(x,z);
      return officeHead({x:-76.6,z:-18.5},p.x,p.z,bottom,top,r,c.frame.ground(ground));
    }
    if(!c||Math.abs(z-c.z)>2.51+r||Math.abs(x-c.x)>2.77+r)return top;
    const y=ground(c.x,c.z),limit=officeCover(x-c.x,z-c.z,r,bottom-y,top-y);
    return limit<top-y?y+limit:top;
  }
  function camera(eye,look,ground,big,walkOnNativeDeck=false) {
    const site=big?.site||plan(big?.lot),bx=site.offset.bar.x;
    const d=Math.hypot(...eye.map((v,i)=>v-look[i]));
    const sample=u=>look.map((v,i)=>v+(eye[i]-v)*u);
    for(let u=.44/Math.max(1,d);u<1;u+=.13/Math.max(1,d)){
      const [x,y,z]=sample(u), h=y-ground(x,z),bar=barLocal(site,x,z);
      // Beams across the road and canvas roofs should not briefly obscure the character.
      const f=site.frames,gateX=x-(f?.gate?.tx||0);
      if(f){
        if(officeVolume(site.cabin,x,z,.13,y,.15,ground)||collides(x,z,.15,big,h,walkOnNativeDeck,true)||
          f.gate&&gateX>=-65.5&&gateX<=-58.94&&Math.abs(z-15.5)<.42&&h>2.67||
          h>2.35&&site.items.some(m=>(m.id.startsWith('bar')||m.id==='circus')&&m.mass.some(b=>
            h<b[4]&&Math.abs(x-b[0])<b[2]/2&&Math.abs(z-b[1])<b[3]/2)))return sample(Math.max(.55/d,u-.25/d));
        continue;
      }
      if(officeVolume(site.cabin,x,z,.13,y,.15,ground)||collides(x,z,.15,big,h,walkOnNativeDeck,true)||x>=-65.5&&x<=-58.94&&Math.abs(z-15.5)<.42&&h>2.67||
        bar.x>=bx-51.99&&bar.x<=bx-45.86&&bar.z>.07&&bar.z<3.98&&h>2.46&&h<3.7||
        (site.circus&&h>2.35&&h<4.52&&Math.abs(x-site.circus.x)<2.5&&Math.abs(z-site.circus.z)<2.05))
        return sample(Math.max(.55/d,u-.25/d));
    }
    return eye;
  }
  return Object.freeze({pt,path,distance,land,gateSlot,barSlot,spots,stations,nearest,
    plan,spaces,pistePoints,padClear,canopy,anchors,shaded,barPoint,barLocal,barSlotFor,porch,porchRamp,officeSurface,officeVolume,officeHead,serviceSite,depotClearance,depotSupply,managementNear,perimeter,fence,roadside,posts,solids,fixed,collides,camera});
});
