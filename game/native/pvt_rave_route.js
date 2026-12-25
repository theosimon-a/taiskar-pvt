/* One physical guest per quote. The two FIFO queues use actual service coordinates.
 * Time enters only through tick(), so Full preparation and an ordinary pause are inert. */
(function(root,make) {
  const api=make(typeof module==='object'&&module.exports?require('./pvt_rave_site.js'):root.PVT_RAVE_SITE);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_ROUTE=api;
})(globalThis,site=>{
  'use strict';
  const {pt,path,distance,land,gateSlot}=site;
  const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
  const number=(x,d)=>Number.isFinite(x)?x:d;
  const CAMP=globalThis.PVT_RAVE_CAMPING||(typeof module==='object'&&module.exports?require('./pvt_rave_camping.js'):null);
  const states=new Set(['camp-in','camp-rest','camp-back','arrival','gate','check','inbound','dance','toBar','waitBar','service','pickup','afterBar','linger','exit','return','toFood','foodQueue','toWC','wcQueue','wcUse','fromService','bosque-in','bosque-dance','bosque-out','outage-roam','circus-in','circus-watch','circus-out']);
  const outside=p=>['arrival','gate','check','return'].includes(p.state);
  const inside=p=>p.passed&&!(p.state==='exit'&&p.row.z>=15.65);
  const dancing=p=>p.state==='dance'||p.state==='linger'||p.state==='bosque-dance';
  const phase=(n,k=1)=>((Math.imul(n+111,k*15731+3931)>>>0)%997)/997;
  function create({heightAt,quote=()=>true,admit=()=>false,sell=()=>false,bar=null,services=null,
      atlasCount=1,capacity=132,session='rave',serviceSeconds=6.8,obstructed=null,
      player=()=>null,report=()=>{},resume=null,visitor=()=>null,camping=null,partyDispatch=null,initialLayout=null,departuresOnly=false}={}) {
    if(typeof heightAt!=='function')throw TypeError('Terreno da clareira ausente.');
    const salt=[...String(session).split(':').slice(0,3).join(':')].reduce((t,ch)=>(Math.imul(t,31)+ch.charCodeAt(0))>>>0,0)%971;
    const mood=globalThis.PVT_RAVE_MOOD.create({resume:resume?.mood||null});
    const atlasMax=clamp(Math.floor(number(atlasCount,1)),1,24);
    const people=[],door=[],line=[],foodLine=[],wcLine=[];
    // Presentation-only history follows the physical visitor and is never saved.
    const reactionHistory=new WeakMap();
    function markReaction(p,kind){
      let row=reactionHistory.get(p);
      if(!row){row={frustrationAt:null,fulfilledAt:null};reactionHistory.set(p,row);}
      row[kind]=clock;
    }
    let design=initialLayout?.site||site.plan({tier:resume?.siteTier||0});
    let {food:foodSite,wc:wcSite,land}=design;
    let pisteZ=initialLayout?.pisteZ??(resume?.pisteLayout===1?-4:0),spots=initialLayout?.seatPoints||site.pistePoints(pisteZ);
    const barEntry=()=>design.tier===1?pt(land.counter.x-4.53,land.counter.z):land.barLane;
    const barSlot=i=>site.barSlotFor?site.barSlotFor(design,i):pt(land.counter.x,land.counter.z+1.08*i);
    let oldCourtSave=!!resume&&!!design.court&&resume.barLayout!=='court1';
    const extra={foodServed:0,wcServed:0,wcAbandoned:0,foodAbandoned:0};
    const toiletCapacity=id=>clamp(Math.floor(number(services?.toiletCapacity?.(id),1)),1,2);
    const serviceClosed=id=>!!id&&services?.isClosed?.(id)===true;
    const sanitaryWC=id=>services?.canUseWC?.(id)===true;
    const canUseWC=id=>!serviceClosed(id)&&sanitaryWC(id);
    const anyWC=()=>plaza?design.services.wc.some(u=>canUseWC(u.id)):canUseWC('wc');
    const takesOrders=type=>!plaza||design.services[type].some(unit=>!serviceClosed(unit.id));
    const foodSeconds=id=>services?.foodServiceSeconds?.(id)||7.4;
    const barSeconds=id=>{
      const kit=policy.serviceUnits?.[id];
      return kit?(kit.draft?2.9:kit.cooler?5.1:6.8)*(policy.barCrew??(policy.help?.55:1)):policy.barSeconds||serviceSeconds;
    };
    const foodSlot=i=>pt(foodSite.front,foodSite.z+.01+i*.94);
    const wcSlot=i=>pt(wcSite.front,10.36+i*.92);
    const wcDoor=i=>pt(wcSite.x+1.05,wcSite.z+wcSite.gap*i);
    // A reserved guest enters visually after reaching the door, not while walking there.
    // Derive occupancy from existing R14 fields so a mid-use save reopens correctly.
    const wcInside=p=>p.state==='wcUse'&&!p.route.length;
    // A purchase can happen mid-queue. Retarget only future waypoints,
    // never the current coordinates. A sale still needs a guest at the till.
    function relocate(layout){
      if(layout?.nav){
        if(design!==layout.site)retarget(layout);
        return;
      }
      const next=layout?.site;
      const shift=layout?.pisteZ||0,moved=shift!==pisteZ;
      if(!next||next===design&&!oldCourtSave&&!moved)return;
      if(moved){pisteZ=shift;spots=layout.seatPoints||site.pistePoints(shift);}
      const old=design, movedBar=oldCourtSave||old.court!==next.court;
      const migrate=oldCourtSave;oldCourtSave=false;
      design=next;({food:foodSite,wc:wcSite,land}=next);
      if(moved){
        const allowed=new Set(layout.spots),taken=new Set(people.filter(p=>allowed.has(p.slot)).map(p=>p.slot));
        for(const p of people)if(p.slot!==null&&!allowed.has(p.slot)){
          const i=layout.spots.filter(i=>!taken.has(i)).sort((a,b)=>distance(p.row,spots[a])-distance(p.row,spots[b]))[0];
          if(i!==undefined){p.slot=i;taken.add(i);}
        }
      }
      for(const p of people){
        p.claim=null;navigation.delete(p);replanAfter.delete(p);
        if((migrate||moved)&&!legal(p.row.x,p.row.z)){
          const saved=p.row;let free=null;
          for(let d=.45;!free&&d<=4.05;d+=.45)for(let k=0;k<20&&!free;k++){
            const a=Math.PI*k/10,x=saved.x+d*Math.cos(a),z=saved.z+d*Math.sin(a);
            if(legal(x,z))free=pt(x,z);
          }
          if(free)Object.assign(saved,{...free,y:heightAt(free.x,free.z)});
        }
        if(moved&&p.slot!==null){
          const s=spots[p.slot];
          if(p.circusBack?.length>=3){
            const tail=[pt(-52.84,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
            p.circusBack=[...p.circusBack.slice(0,-3),...tail];
            if(p.state==='circus-out')p.route=[...p.route.slice(0,-3),...tail];
          }
          // Ticket and FIFO are unchanged. Only re-target guests headed to the floor.
          if(['dance','linger','inbound','fromService','afterBar'].includes(p.state)){
            if(p.state==='inbound'&&insideLanding(p.row))toDance(p);
            else {
              const a=p.row.x<=-59?-65.42:-52.84;
              const entry=p.row.z>10&&p.row.x>-51.8?[pt(a,11.91)]:[];
              const close=[pt(p.row.x,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
              const flank=[...entry,pt(a,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
              const next=p.row.z<10&&p.row.x>-65.5&&p.row.x<-52.6&&close.every((q,i)=>clearSegment(i?close[i-1]:p.row,q))?close:flank;
              moveTo(p,'fromService',next);
            }
          }
        }
        if(movedBar&&design.court&&p.state==='toBar')p.route=courtApproach(p,p.row);
        else if(p.state==='toBar'&&p.route.length)p.route[p.route.length-1]=land.barLane;
        if(p.state==='pickup'&&p.route.length){
          p.route=movedBar&&design.court?[...courtApproach(p,p.row),...barTransfer()]:[land.pickup];
        }
        if(movedBar&&design.court&&p.state==='afterBar'&&p.slot!==null)toDance(p,true);
        if(p.state==='toFood'&&p.route.length)p.route[p.route.length-1]=pt(foodSite.front,13.52);
        if(p.state==='toWC')p.route=p.route.map(q=>q.x===old.wc.front?pt(wcSite.front,q.z):
          q.x===old.wc.aisle?pt(wcSite.aisle,q.z):q);
        if(p.state==='wcUse'){
          const door=wcDoor(p.wcBay);
          if(wcInside(p))Object.assign(p.row,{...door,y:heightAt(door.x,door.z)});
          else p.route=[pt(wcSite.front,p.row.z),pt(wcSite.front,door.z),door];
        }
      }
    }
    // Routes for a purchased, freely placed venue. Queue identity is an id,
    // never the current index in a list, so a second truck won't steal a sale.
    let plaza=initialLayout?.nav||null,nextSearch=0;
    const retryAt=new WeakMap(),progress=new WeakMap();
    const boothAngle=n=>{
      const z=policy.layout?.space?.booth??-4.56;
      const q=design.frames?.stage?.at(-59,z)||pt(-59,z);
      return Math.atan2(q.x-n.x,q.z-n.z);
    };
    const byUnit=(p,type)=>design.services?.[type]?.find(r=>r.id===p.unit);
    const countAt=(q,p)=>plaza?q.slice(0,q.indexOf(p)).filter(other=>other.unit===p.unit).length:q.indexOf(p);
    const wcNumber=p=>plaza?p.unit+'-'+p.wcBay:p.wcBay;
    const targetStates={bar:['toBar','waitBar','service'],food:['toFood','foodQueue'],wc:['toWC','wcQueue']};
    const pendingService={toBar:'bar',waitBar:'bar',toFood:'food',foodQueue:'food',toWC:'wc',wcQueue:'wc'};
    // Food uses the existing queue state until delivery; only the head at the counter ever accrues prep time.
    const serviceInProgress=(p,type)=>type==='bar'?p.state==='service'||p.state==='pickup':
      type==='food'?p.state==='foodQueue'&&p.wait>0:p.state==='wcUse';
    const queueFor=type=>type==='bar'?line:type==='food'?foodLine:wcLine;
    const maxQueue=(type,id)=>type==='bar'?((policy.serviceUnits?.[id]?.draft??policy.draft)?6:5):type==='wc'?5:3;
    function destination(p,type,origin=null,accept=null){
      if(!plaza)return null;
      let choice=null,best=Infinity;
      const s=spots[p.slot];
      for(const unit of design.services[type]){
        let n=0;
        for(const other of people)if(other.unit===unit.id&&targetStates[type].includes(other.state))n++;
        if(serviceClosed(unit.id)||n>=maxQueue(type,unit.id)||(type==='wc'&&!canUseWC(unit.id)))continue;
        const score=distance(origin||s?.leave||p.row,unit.entry)+n*(type==='wc'?7:11);
        if(score<best&&(!accept||accept(unit))){choice=unit;best=score;}
      }
      return choice;
    }
    const simplePoint=p=>p.lane?{x:p.x,z:p.z,lane:p.lane}:pt(p.x,p.z);
    const strip=points=>points.filter((p,i)=>p&&(!i||!points[i-1]||distance(p,points[i-1])>.04)).map(simplePoint);
    function travel(start,end){
      const path=plaza.path(start,end);
      if(path)return path;
      // A changed obstacle near an endpoint can strand an old waypoint. Keep
      // a physical target, never a successful trip without reaching the door.
      return [simplePoint(end)];
    }
    const lane=(p,kind)=>({x:p.x,z:p.z,lane:kind});
    // Geometry only: a per-visitor preference, stable for the whole leg.
    // Do not draw from the simulation seeds that decide demand or stock.
    const flowStates=new Set(['inbound','afterBar','fromService','toBar','toFood','toWC',
      'bosque-in','bosque-out','circus-in','circus-out','outage-roam']);
    const flowExtras=new WeakSet(),flowRetried=new WeakSet(),aisleFlow=new WeakMap();
    const flowMix=x=>{x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0;};
    function flowTrait(p){
      const mate=p.campMate&&Number(p.campMate.slice(p.campMate.lastIndexOf(':')+1));
      const id=mate?Math.min(mate,p.row.order):p.row.order;
      return flowMix(Math.imul(id,0x9e3779b1)^Math.imul(salt+1,0x85ebca6b));
    }
    // These probes cover native helpers not on the static navigation grid.
    // The normal per-step collision check is still authoritative.
    function probeBend(a,b){
      if(!obstructed)return true;
      const n=Math.min(8,Math.max(1,Math.ceil(distance(a,b)/.55)));
      for(let i=1;i<=n;i++)if(obstructed(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;
      return true;
    }
    function spreadRoute(p,state,route,from=p.row){
      if(!plaza?.publicBend||!p.passed||!flowStates.has(state)||!route.length||route.length>112)return route;
      const trait=flowTrait(p);
      if((trait&255)<48)return route; // Some friends still take the main stream.
      // Choose at most one open stretch in a trip. Roads, marked lanes,
      // the landing and the queue/seat destinations keep their exact anchors.
      let leg=-1,best=3.6;
      for(let i=0;i<route.length;i++){
        const a=i?route[i-1]:from,b=route[i];
        if(a.z>=14.52||b.z>=14.52||b.lane&&b.lane!==3||a.lane&&a.lane!==1&&a.lane!==3)continue;
        const length=distance(a,b);
        if(length>best){leg=i;best=length;}
      }
      if(leg<0)return route;
      const a=leg?route[leg-1]:from,b=route[leg],seed=flowMix(trait^Math.imul(Math.round(b.x*8)+Math.round(b.z*8)*73,359));
      const side=trait&256?1:-1,width=side*(.50+((seed>>>8)&1023)/1023*1.05),fraction=.40+(seed&255)/255*.18;
      for(const offset of [width,width*.54]){
        const bend=plaza.publicBend(a,b,offset,fraction);
        if(!bend||!bend.every((q,i)=>probeBend(i?bend[i-1]:a,q))||!probeBend(bend.at(-1),b))continue;
        flowExtras.add(bend[0]);
        return [...route.slice(0,leg),...bend,...route.slice(leg)];
      }
      return route;
    }
    function aisleBend(p,dest){
      let plan=aisleFlow.get(p);
      if(plan?.dest===dest&&plan.nav===plaza)return plan;
      plan={dest,nav:plaza,via:null};aisleFlow.set(p,plan);
      const s=spots[p.slot],f=design.frames?.stage;
      if(!s||!f||p.state==='exit'||!flowStates.has(p.state)||
         (distance(dest,s.rowPoint)>.035&&distance(dest,s.leave)>.035))return plan;
      const a=f.local(p.row.x,p.row.z),b=f.local(dest.x,dest.z),span=b.x-a.x;
      if(a.x< -65.68||b.x> -52.52||span<2.55||Math.abs(a.z-s.aisle)>.055||Math.abs(b.z-a.z)>.085)return plan;
      const seed=flowMix(flowTrait(p)^Math.imul(Math.round(s.aisle*100),139));
      if((seed&255)<60)return plan;
      // Stay in this row's 60 cm centre band, preserving the one-way axis
      // and the original corner and dance position. Never overtake a queue.
      const offset=(seed&256?1:-1)*(.135+((seed>>>9)&127)/127*.155);
      const middle=f.at(a.x+span*.52,s.aisle+offset);
      if(plaza.clear(p.row,middle)&&plaza.clear(middle,dest)&&
         probeBend(p.row,middle)&&probeBend(middle,dest))plan.via=lane(middle,1);
      return plan;
    }
    // The floor is a one-way system. Cross the aisle exactly on its axis.
    // 1 = aisle, 2 = outside road, 3 = merge, 4 = seat, 5 = leaving a seat.
    const outboundRow=s=>[lane(s.rowPoint,5),lane(s.leave,1)];
    function returnRow(s,from){
      const approach=travel(from,s.enter);
      approach[approach.length-1]=lane(s.enter,3);
      return [...approach,lane(s.rowPoint,1),lane(s,4)];
    }
    function toUnit(p,type,q=destination(p,type)){
      if(!q)return false;
      const s=spots[p.slot];
      p.unit=q.id;
      moveTo(p,targetStates[type][0],strip([...outboundRow(s),...travel(s.leave,q.entry)]));
      return true;
    }
    function serviceExit(p,type){
      const q=byUnit(p,type),start=p.row;
      let head=[];
      if(['toWC','toBar','toFood'].includes(p.state)&&p.route[0]?.lane){
        // Closing can fall between a visitor stepping off their pad and
        // leaving the aisle. Finish that leg, even when the shop just closed.
        head=p.route.slice(0,p.route[0].lane===5?2:1);
      }else if(q&&p.state==='wcUse'&&wcInside(p))head=[q.fromDoor(p.wcBay),q.back];
      else if(q&&['foodQueue','pickup','service','waitBar','wcQueue'].includes(p.state)){
        // Side exit from a queue. Keep the front available for the next sale.
        const here=q.frame.local(start.x,start.z),b=q.frame.local(q.back.x,q.back.z);
        const side=q.frame.at(b.x,here.z);
        if(plaza.clear(start,side)&&plaza.clear(side,q.back))head=[side,q.back];
      }
      return head;
    }
    function backFrom(p,type,leaving=false){
      const start=p.row,head=serviceExit(p,type);
      p.basket=null;p.wcBay=null;p.unit=null;
      if(leaving){leave(p,head);return;}
      moveTo(p,'fromService',strip([...head,...returnRow(spots[p.slot],head.at(-1)||start)]));
    }
    function redirectService(p,type){
      drop(queueFor(type),p);
      // Do not call abandon/serviceDeparture: a proprietor's closure isn't a failed order.
      const head=serviceExit(p,type),from=head.at(-1)||p.row;
      let route=null;
      const other=destination(p,type,from,u=>{const leg=plaza.path(from,u.entry);if(!leg)return false;route=leg;return true;});
      if(type==='bar'){
        p.blackoutBarWait=0;
        if(p.guest?.waitedMs)p.guest={...p.guest,waitedMs:0};
      }
      if(!other){
        backFrom(p,type);return false;
      }
      p.unit=other.id;p.wcBay=null;
      moveTo(p,targetStates[type][0],strip([...head,...route]));
      return true;
    }
    function closeServiceUnit(id){
      const type=plaza&&Object.keys(targetStates).find(k=>design.services[k].some(u=>u.id===id));
      if(!type||!serviceClosed(id))return false;
      const isWaiting=p=>p.unit===id&&pendingService[p.state]===type&&!serviceInProgress(p,type);
      // Give the displaced FIFO first choice of any available reservations.
      const queued=queueFor(type).filter(isWaiting),seen=new Set(queued);
      const pending=[...queued,...people.filter(p=>!seen.has(p)&&isWaiting(p))];
      let redirected=0;
      for(const p of pending)if(redirectService(p,type))redirected++;
      return {left:pending.length,redirected};
    }
    function retarget(layout){
      const old=design,oldPlaza=plaza;
      const moved=pisteZ!==layout.pisteZ||!!old.frames?.stage!==!!layout.site.frames.stage||
        spots!==layout.seatPoints&&layout.seatPoints.some((p,i)=>p.x!==spots[i]?.x||p.z!==spots[i]?.z);
      const changed=moved||old.signature!==layout.site.signature||oldPlaza?.fingerprint!==layout.nav.fingerprint;
      design=layout.site;plaza=layout.nav;spots=layout.seatPoints;pisteZ=layout.pisteZ;
      ({food:foodSite,wc:wcSite,land}=design);
      oldCourtSave=false;
      if(!oldPlaza||!changed)return;
      for(const p of people){
        if(campState(p)||!p.passed||p.state==='exit'&&p.row.z>15.5||p.state==='wcUse'||
          ['service','waitBar','wcQueue','foodQueue','bosque-dance','circus-watch','pickup'].includes(p.state))continue;
        const s=spots[p.slot],type=Object.keys(targetStates).find(k=>targetStates[k][0]===p.state);
        const q=type&&byUnit(p,type),at=p.row;
        // Fixed lanes are a contract. An unrelated purchase must not make
        // anyone walk against the aisle, lose a turn or leave their seat.
        let prefix=[];
        if(!moved){
          if(dancing(p)||!p.route.length)continue;
          if(p.route[0].lane===5)prefix=p.route.slice(0,2);
          else if(p.route[0].lane===1&&p.route[1]?.lane!==4)prefix=p.route.slice(0,1);
          else if([1,2,4,6].includes(p.route[0].lane))continue;
          const clear=p.route.every((t,i)=>{
            const last=i?p.route[i-1]:at;
            if(!plaza.clear(last,t))return false;
            return t.lane||plaza.inLine(last)||plaza.inLine(t)||plaza.exterior(last,t);
          });
          if(clear)continue;
        }
        navigation.delete(p);progress.delete(p);if(!prefix.length)p.claim=null;
        if(p.state==='exit'){leave(p,prefix);continue;}
        if(!s)continue;
        const start=prefix.at(-1)||at;
        if(q)p.route=strip([...prefix,...travel(start,q.entry)]);
        else if(p.state==='bosque-in'||p.state==='circus-in'){
          const goal=p.route.at(-1);
          if(goal)p.route=strip([...prefix,...travel(start,goal)]);
        }else{
          if(p.state.startsWith('bosque-'))p.bosqueBay=null;
          if(p.state.startsWith('circus-')){p.circusBay=null;p.circusBack=null;}
          if(at.z>14.65&&p.state==='inbound'&&!prefix.length)prefix.push(plaza.landing);
          const legs=strip([...prefix,...returnRow(s,prefix.at(-1)||at)]);
          if(prefix.length&&p.route[0]?.lane)p.route=legs;
          else moveTo(p,'fromService',legs);
        }
      }
    }

    // One continuous step per tick. Geometry and committed FIFO lanes remain;
    // touring or standing people are not moving collision bodies.
    let clearing=false;
    const straight=[0],steer=[0,.39,-.39,.79,-.79,1.18,-1.18,1.53,-1.53];
    const pass=[...steer,1.94,-1.94,2.38,-2.38,2.84,-2.84];
    function pedestrian(p,dest,dt,queue=false){
      const n=p.row;
      let dx=dest.x-n.x,dz=dest.z-n.z;
      const through=clearing&&p.state==='exit'&&dest.lane===2&&n.z>=13.3&&n.z<17.25&&dest.z>=17;
      if(through){
        // When both sides are busy, head for the nearer half of the gate.
        // Only steer the current step. Use the original exit path beyond it.
        const x=n.x-plaza.exit.x;
        const side=Math.sign(x||dx||1),width=.445;
        dx=side*width-x;
        if(n.z<15.12&&Math.abs(x)>Math.min(.925,width+.277))dz=clamp(14.92-n.z,-.13,.7);
        else dz=.73;
      }
      const range=Math.hypot(dx,dz);
      if(range<.033)return true;
      const speed=Math.min(range,dt*p.speed);
      let a=Math.atan2(dx,dz);
      let track=progress.get(p);
      if(!track||track.goal!==dest||range<track.closest-.15){
        track={goal:dest,closest:range,since:movementClock()};progress.set(p,track);
      }
      const held=movementClock()-track.since;
      const aisle=spots[p.slot],inLane=aisle&&distance(n,aisle.rowPoint)<.91;
      const bias=1; // Keep right when opposing walkers meet.
      const oneWay=p.state==='exit'&&n.z>14.15&&dest.z>15.46&&held<(through?.32:1.6);
      const exact=dest.lane===1||dest.lane===4||dest.lane===5||dest.lane===6;
      const options=dest.lane===6?steer:queue||exact||inLane&&held<1.7||
        p.state==='arrival'&&held<1.9||oneWay?straight:held>1.35?pass:steer;
      for(const deviation of options){
        const angle=a+deviation*bias;
        const x=n.x+Math.sin(angle)*speed,z=n.z+Math.cos(angle)*speed;
        if(p.passed&&p.state!=='exit'&&!campState(p)&&z>15.47&&z>n.z)continue;
        if(dest.lane===6&&deviation){
          const f=design.frames.stage;
          if(f.local(x,z).x<f.local(n.x,n.z).x-.001)continue;
        }
        if(!exact&&plaza.onFloor({x,z})&&!plaza.onFloor(n))continue;
        if(!queue&&!exact&&plaza.inLine({x,z})&&!plaza.inLine(n))continue;
        if(through&&deviation&&held<1.3&&z<n.z-.006)continue;
        if(p.state==='exit'&&n.z<15.04&&z>=15.04&&Math.abs(x-plaza.exit.x)>.999)continue;
        if(deviation&&!exact&&!queue&&p.passed&&z<14.1&&n.z<14.1&&!dest.lane&&
          !plaza.onFloor(n)&&!plaza.inLine(n)&&!plaza.publicStep(x,z))continue;
        if(!permitted(p,x,z,true))continue;
        n.heading=angle;n.x=x;n.z=z;n.y=heightAt(x,z);n.role='walk';n.rate=6.8;n.energy=.29;
        p.stall=deviation?p.stall+dt:0;
        return deviation===0&&range<=speed+.001;
      }
      p.stall+=dt;wait(p,a);return false;
    }
    // Reservations are for a place on the floor, not a numbered seat.
    // If two arrivals meet at the mouth of a row, let the one already there
    // take it. They exchange destinations, never positions or transactions.
    const nextMerge=new WeakMap();
    function yieldRow(p){
      const approaching=o=>o.slot!=null&&(!o.route[0]?.lane||o.route[0].lane===3)&&!o.claim&&
        (o.state==='afterBar'||o.state==='fromService'||o.state==='inbound'||o.state==='circus-out'||o.state==='bosque-out')&&o.route.some(q=>q.lane===3);
      if(!approaching(p)||movementClock()<(nextMerge.get(p)||0)||distance(p.row,spots[p.slot].enter)<.65)return false;
      const f=design.frames.stage,local=f.local(p.row.x,p.row.z);
      if(local.x< -65.71||local.x> -65.28)return false;
      for(const o of people){
        if(o===p||!approaching(o)||movementClock()<(nextMerge.get(o)||0)||distance(o.row,p.row)>3.1)continue;
        const s=spots[o.slot];
        if(distance(p.row,s.enter)>.56||!plaza.clear(p.row,s.enter))continue;
        const bend=f.at(-64.76,s.aisle);
        if(!plaza.clear(p.row,bend))continue;
        const other=spots[p.slot];
        if(!plaza.path(o.row,other.enter))continue;
        [o.slot,p.slot]=[p.slot,o.slot];
        p.route=[lane(s.enter,3),lane(s.rowPoint,1),lane(s,4)];
        o.route=strip(returnRow(other,o.row));
        for(const n of [p,o]){progress.delete(n);nextMerge.set(n,movementClock()+3.8);n.stall=0;}
        flowYields++;return true;
      }
      return false;
    }
    // Continue on the same half of the path once the two streams pass
    // the exit. Offset the elbow beyond the lamp and the run to the car park.
    // The remaining waypoints are included in the ordinary crowd snapshot.
    const splitRoad=[
      [1,0],[1,0],[1,.31],[.84,.75],[.90,.58],[.76,.83],[.4,1],[0,1],[0,1]
    ];
    function followShoulder(p,at){
      const i=land.outbound.length-1-p.route.length;
      if(i<0||i>1||p.route.at(-1).z!==land.outbound.at(-1).z)return;
      const s=at.x-(plaza.exit.x-.7*clamp((at.z-17.2)/4.3,0,1))<0?-.49:.49;
      for(let j=i;j<splitRoad.length;j++){
        const q=land.outbound[j+1], [u,v]=splitRoad[j];
        p.route[j-i]=lane(pt(q.x+u*s,q.z+v*s+(j===2?.42:0)),2);
      }
      progress.delete(p);
    }
    function reroute(p,dt){
      if(clearing&&p.state==='exit'&&p.row.z>15.8&&p.route[0]?.lane===2)followShoulder(p,p.row);
      const n=p.row,first=p.route[0],d=distance(n,first);
      const leaving=p.state==='exit'||p.state==='return';
      // Once between the two exit rails, the next destination is always
      // outside the venue. Never backtrack into an incoming line.
      if(p.state==='exit'&&!first.lane&&n.z>(clearing?13.56:14.03)&&n.z<18.75&&Math.abs(n.x-plaza.exit.x)<(clearing?1.21:.86)){
        const out=p.route.findIndex(q=>q.lane===2);
        if(out>0&&plaza.clear(n,p.route[out])){
          p.route.splice(0,out);progress.delete(p);p.stall=0;return false;
        }
      }
      // If a saved return is on the service side of the road, join the
      // shoulder before turning west. Never steer back through the depot.
      if(p.state==='return'&&n.x<-69&&n.z<32&&first.x>-69){
        const shoulder=pt(n.x,32.36);
        const toward=pt(n.x<-76?-80.6:-74.1,36.37);
        moveTo(p,'return',[shoulder,toward,land.outbound.at(-1)].map(q=>lane(q,2)));
        progress.delete(p);return false;
      }
      if(leaving&&first.lane===2&&p.route.length>1){
        const q=p.route[1],advance=(n.x-first.x)*(q.x-first.x)+(n.z-first.z)*(q.z-first.z);
        if((d<.84||d<2.6&&advance>=0)&&plaza.clear(n,q)){
          p.route.shift();progress.delete(p);p.stall=0;return false;
        }
      }
      const anchor=progress.get(p),held=anchor&&anchor.goal===first?movementClock()-anchor.since:0;
      if(held>.85&&yieldRow(p))return false;
      if(held>.8&&flowExtras.has(first)&&!flowRetried.has(first)){
        flowRetried.add(first);
        const next=p.route[1];
        if(next&&plaza.exterior(n,next)&&clearSegment(n,next)){
          p.route.shift();progress.delete(p);p.stall=0;return false;
        }
      }
      if(first.lane===5&&!p.claim&&d>.052)p.claim=first;
      if(first.lane===3&&d<.66){
        // Reserve the corner just *inside* the floor. Two people arriving
        // from opposite ends of the feeder can then take turns merging.
        const f=design.frames.stage,g=f.local(first.x,first.z);
        const bend=lane(f.at(-64.76,g.z),6);
        const h=f.local(n.x,n.z);
        if(h.x>-65.72&&plaza.clear(n,bend)&&plaza.clear(bend,p.route[1])){
          p.claim=bend;p.route[0]=bend;progress.delete(p);
        }
      }
      if(first.lane===6&&held>.8&&!plaza.onFloor(n)){
        const f=design.frames.stage,g=f.local(first.x,first.z);
        p.claim=null;p.route[0]=lane(f.at(-65.56,g.z),3);progress.delete(p);return false;
      }
      if(first.lane===1&&p.route.length>1&&p.route[1].lane!==4&&d<1.17&&plaza.exterior(n,p.route[1])){
        p.route.shift();progress.delete(p);p.stall=0;return false;
      }
      // Only skip reached intermediate waypoints. Last waypoints always have
      // to be physically reached, in particular for admission and checkout.
      if(p.route.length>1&&!first.lane&&p.route[1].lane!==1&&(
        d<.102&&plaza.clear(n,p.route[1])||
        held>.7&&d<1.8&&plaza.exterior(n,p.route[1]))){
        p.route.shift();progress.delete(p);p.stall=0;
        return false;
      }
      if((!first.lane||first.lane===3&&(d>2||held>2.1&&!plaza.exterior(n,first)))&&held>1.7&&movementClock()>=nextSearch&&movementClock()>=(retryAt.get(p)||0)&&
        n.z<15.45&&p.passed&&p.state!=='wcUse'&&first.z<15.5&&
        !(p.state==='exit'&&distance(n,plaza.exit)<3.2)){
        nextSearch=movementClock()+.12;retryAt.set(p,movementClock()+1.7+phase(n.order,93)*.52);
        // Bound detours to the original geometry, never to other occupants.
        const index=p.route.length>1&&d<2.5&&!p.route[1].lane&&p.route[1].z<15.5?1:0;
        const target=p.route[index],path=plaza.path(n,target);
        if(path&&path.length<30&&distance(first,path[0])>.08){
          if(target.lane)path[path.length-1]=simplePoint(target);
          p.route=strip([...path,...p.route.slice(index+1)]);
          progress.delete(p);p.stall=0;
        }
      }
      const target=p.route[0];
      if(!target)return true;
      // Outside the venue grid the marked road remains authoritative.
      // Only divert around a sustained local obstruction, at most one
      // bounded search in this tick, never skipping a gate or service.
      if(leaving&&n.z>18.8&&target.lane===2&&
          (navigation.has(p)||
           held>2.4&&movementClock()>=nextSearch&&movementClock()>=(retryAt.get(p)||0)&&!clearSegment(n,target))){
        if(held>1.45&&movementClock()>=nextSearch&&movementClock()>=(retryAt.get(p)||0)&&!navigation.has(p)){
          nextSearch=movementClock()+.12;retryAt.set(p,movementClock()+1.6);
          const plan=planAround(p,target);
          if(plan)navigation.set(p,plan);
        }
        if(navigation.has(p)&&navigate(p,target,dt)!==null)return false;
      }
      const bend=target.lane===1?aisleBend(p,target):null;
      if(bend?.via){
        const x=n.x,z=n.z;
        if(pedestrian(p,bend.via,dt)){bend.via=null;progress.delete(p);return false;}
        if(n.x!==x||n.z!==z)return false;
        // If this edge became blocked, fall back once without jittering sides.
        bend.via=null;progress.delete(p);
      }
      if(pedestrian(p,target,dt)){
        p.claim=null;p.route.shift();progress.delete(p);p.stall=0;aisleFlow.delete(p);
      }
      return !p.route.length;
    }
    const primary=basket=>Object.keys(basket||{}).find(k=>basket[k]>0)||null;
    const initializeNeeds=p=>{
      p.hunger=number(p.hunger,.17+phase(p.row.order+salt,37)*.39);
      p.bladder=number(p.bladder,.06+phase(p.row.order+salt,43)*.23);
      p.stress=number(p.stress,.04+phase(p.row.order+salt,47)*.19);
      p.tryAfter=number(p.tryAfter,0);
      p.foodAfter=number(p.foodAfter,0);
      p.foodRounds=number(p.foodRounds,0);
      p.impulses=number(p.impulses,0);
      p.comfortLoss=number(p.comfortLoss,0);
    };
    const stats={missed:0,walkouts:0,water:0,drink:0,fair:0,late:0,bassMs:0,longest:0,admitted:0,quoted:0,declined:0,gateWalkouts:0,w5:0,w15:0,w35:0,wMore:0};
    let rows=[],clock=0,serial=0,next=0,batch=0,blackout=0,policy={},doorRush=0,pourRush=0,pourUnit=null;
    let currentPlayer=null,jamTime=0,openNow=false,alert='',jammed=false,spawnBlocked=false;
    let quietMode=false,quietElapsed=0,quietPlanAfter=0,quietLayout=null,quietPoints=[];
    const movementClock=()=>clock+quietElapsed;
    const quietVisit=new WeakMap(),quietReady=new WeakMap();
    // Local detour plans are transient; saves keep the established version-1 contract.
    const navigation=new WeakMap(),replanAfter=new WeakMap(),motionAnchor=new WeakMap();
    function blockedFor(p){
      const n=p.row,old=motionAnchor.get(p);
      if(!old||Math.hypot(n.x-old.x,n.z-old.z)>.30){
        motionAnchor.set(p,{x:n.x,z:n.z,time:movementClock()});return 0;
      }
      return Math.max(0,movementClock()-old.time);
    }
    let showActs=[], circusDispatch=0;
    let navigationBudget=0,navigationTicket=null,navigationCursor=0,navigationAfter=0;
    const buildRow=(id,order,x,z)=>({id,order,x,z,y:heightAt(x,z),atlas:(order*7+Math.floor(order/5))%atlasMax,
      heading:Math.PI,height:1.61+phase(order,5)*.25,phase:phase(order,11)*6.28,rate:0,energy:.4,
      role:'walk',shadow:false,light:[.32,.3,.38],target:[.32,.3,.38]});
    const publish=()=>{
      rows=people.filter(p=>!wcInside(p)&&p.state!=='camp-rest').map(p=>p.row);
      if(design.camping)CAMP.sync(policy.layout||initialLayout,campView().sleeping);
    };
    function append(order,id,price,dropoff=null){
      const {x,z}=dropoff?.entrance||land.outside;
      // Each group approaches along one of two plausible road tracks, then
      // rejoins the shared physical entrance before joining its FIFO.
      const side=order%2?1:-1,offset=side*(.4+.25*phase(order+salt,31));
      const road=land.road.slice(1).map((v,i)=>{
        if(i>=3)return v;
        const candidate=pt(v.x+offset*.3,v.z+offset);
        return legal(candidate.x,candidate.z)?candidate:v;
      });
      const p={row:buildRow(id,order,x,z),state:'arrival',route:dropoff?[...dropoff.foot,...road]:road,speed:1.55+phase(order,3)*.17,
        price,wait:0,slot:null,age:0,product:null,guest:null,held:0,arrived:0,stall:0,passed:false};
      if(dropoff?.pair){
        const a=dropoff.pair;
        if(!a.first)a.first=id;
        else{
          const mate=people.find(q=>q.row.id===a.first);
          if(mate){p.campMate=mate.row.id;mate.campMate=id;}
        }
      }
      stats.quoted++;people.push(p);publish();
    }
    const drop=(q,p)=>{const i=q.indexOf(p);if(i>=0)q.splice(i,1);};
    function moveTo(p,state,route) {
      // A change of intent (in particular closing time) must not release a
      // crossing that the walker is still using. Let the same leg finish.
      const sameLeg=plaza&&p.claim&&route[0]?.lane&&distance(p.claim,route[0])<.035;
      p.state=state;p.route=spreadRoute(p,state,route);p.claim=sameLeg?route[0]:null;p.wait=0;p.age=0;p.stall=0;p.row.role='walk';
      aisleFlow.delete(p);
      navigation.delete(p);motionAnchor.delete(p);
      // Rest is a temporary intent, not a separate persistent route state.
      p.resting=false;p.restUntil=null;
    }
    function make() {
      const source=land.outside;
      // The turn in the road is screened by trees. Never materialise next to the operator.
      if(currentPlayer&&distance(currentPlayer,source)<12){
        spawnBlocked=true;return false;
      }
      spawnBlocked=false;
      const order=++serial,id=session+':'+order,a=quote(id);
      if(a!==true&&a?.ok!==true)return false;
      append(order,id,a.quoted??25);
      return true;
    }
    // No ticket is quoted while a car is on the road. Its bounded reservation
    // counts against the next wave, not against the ledger or admitted crowd.
    const rides=new Map(),disembarking=[];
    const inTransit=()=>disembarking.length+[...rides.values()].reduce((total,count)=>total+count,0);
    let nextDrop=0,intervalWait=0;
    function parkingDrop(event){
      const count=rides.get(event?.id);
      if(!count)return false;
      rides.delete(event.id);intervalWait=0;
      const good=p=>Number.isFinite(p?.x)&&p.x>=-108&&p.x<=-72&&Number.isFinite(p?.z)&&p.z>=23&&p.z<=43;
      if(!Number.isInteger(event.count)||event.count<1||!good(event.entrance)||!Array.isArray(event.foot)||event.foot.length>9||!event.foot.every(good))return false;
      // A couple is established when they travel together, never at the tent.
      // There is no gender, appearance or named-character test.
      const seats=Math.min(count,event.count);
      const pair=camping&&policy.camping&&seats>1&&phase(serial+salt+disembarking.length,157)<CAMP.coupleRate?{}:null;
      for(let i=0;i<seats;i++)disembarking.push({entrance:event.entrance,foot:event.foot,seat:i,pair:i<2?pair:null});
      return true;
    }
    function disembark(){
      if(clock<nextDrop||!disembarking.length)return;
      const drop=disembarking[0],p=drop.entrance;
      const starts=[p,pt(p.x+.64,p.z-.45),pt(p.x+.64,p.z+.45),pt(p.x+1.16,p.z),pt(p.x+.12,p.z-.85)];
      const offset=drop.seat%starts.length; // a seat picks a spawn pad, not a collision buffer
      const start=starts.slice(offset).concat(starts.slice(0,offset)).find(q=>legal(q.x,q.z)&&
        (!drop.foot.length||clearSegment(q,drop.foot[0])));
      if(!start||people.length>=178){nextDrop=clock+.25;return;}
      disembarking.shift();
      const order=++serial,id=session+":"+order,a=quote(id);
      if(a===true||a?.ok===true)append(order,id,a.quoted??25,{...drop,entrance:start});
      nextDrop=clock+.62;
    }
    function schedule(dt,interval) {
      next-=dt;
      if(next>0)return;
      if(people.length>=178||people.filter(outside).length>=(policy.capacity>=75?22:10)||door.length>=7){next=.55;return;}
      // The rest of a convoy holds on the road, beyond the last post.
      // Never aim a new guest at a queue slot behind the road waypoint.
      if(people.filter(p=>inside(p)||outside(p)).length>=(policy.capacity||capacity)+4){next=1.5;return;}
      if(partyDispatch){
        const reserved=inTransit();
        const headroom=Math.min((policy.capacity||capacity)+4-people.filter(p=>inside(p)||outside(p)).length,
          (policy.capacity>=75?22:10)-people.filter(outside).length)-reserved;
        const wave=Math.min(7,policy.waveSize||3);
        if(headroom<1){next=.65;return;}
        if(!batch)batch=wave;
        const remaining=batch,count=Math.min(5,remaining,headroom);
        const id=partyDispatch(count);
        if(!id){next=.8;return;}
        rides.set(id,count);batch-=count;const gap=policy.capacity>=70?1.05:1.66;
        next=batch?Math.max(.9,gap*count):gap*(remaining-1)+clamp(interval*wave*.56/Math.max(.4,policy.demand||1)-gap*(wave-1),gap*1.9,65);
        return;
      }
      if(!batch)batch=policy.waveSize||3;
      if(!make()){next=.8;return;}
      batch--;
      // Friends leave the bend together. The interval between groups responds to price and hype.
      const gap=policy.capacity>=70?1.05:1.66;
      next=batch?gap-.14+.28*phase(serial,7):
        clamp(interval*(policy.waveSize||3)*.56/Math.max(.4,policy.demand||1)-gap*((policy.waveSize||3)-1),gap*1.9,65);
    }
    const legal=(x,z)=>!site.collides(x,z,.315,policy.layout||!!policy.stage)&&!obstructed?.(x,z);
    function clearSegment(a,b){
      const samples=Math.max(1,Math.ceil(distance(a,b)/.18));
      for(let i=1;i<=samples;i++){
        const t=i/samples;
        if(!legal(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
      }
      return true;
    }
    function permitted(p,x,z,apron=false){
      if(!legal(x,z))return false;
      // The southern crosswalk feeds a one-way west aisle. A detour
      // cannot cut through the back row or walk upstream into this merge.
      const q0=p.route[0];
      if(!apron&&q0&&people.length>35&&z<11.68){
        if(q0.x===-65.42&&z<p.row.z&&x>-65.19&&x>=p.row.x-.025)return false;
        if(q0.x===-52.84&&z>p.row.z&&x<-53.025&&x<=p.row.x+.025)return false;
      }
      if(!apron&&q0&&q0.z>=11.82&&x>-65.15&&x< -53.22&&z<11.67&&z<=p.row.z&&
          ['inbound','afterBar','fromService','toWC'].includes(p.state))return false;
      return true;
    }
    /* Bounded local A*: used only after a genuine blockage. The original
     * waypoints remain the destination; each executed step still goes through
     * permitted() so authored geometry remains solid.
     * One <=256-node search per tick caps worst-case cost in a large crowd. */
    function planAround(p,dest) {
      const n=p.row,cell=.38,range=8,dx=dest.x-n.x,dz=dest.z-n.z,len=Math.hypot(dx,dz);
      if(len<.45)return null;
      const horizon=Math.min(2.25,len),gx=dx/len*horizon,gz=dz/len*horizon;
      const cache=new Map(),key=(x,z)=>x+','+z;
      const available=(ix,iz)=>{
        if(ix===0&&iz===0)return true;
        if(Math.abs(ix)>range||Math.abs(iz)>range)return false;
        const k=key(ix,iz);
        if(cache.has(k))return cache.get(k);
        const x=n.x+ix*cell,z=n.z+iz*cell;
        let ok=plaza?x>=-104&&x<=-48&&z>=18.6&&z<=88.9&&legal(x,z):
          x>=Math.min(-83.8,wcSite.x-.85)&&x<=Math.max(-44.2,foodSite.x+1.15)&&z>=(p.state.startsWith('circus-')?-22:-7.8)&&z<=42.8&&legal(x,z);
        if(ok&&!design.court&&p.state==='toBar'&&p.route.length===1&&x>land.barLane.x-1.44&&z<9.69)ok=false;
        cache.set(k,ok);return ok;
      };
      const start={x:0,z:0,g:0,h:Math.hypot(gx,gz),prev:null},open=[start],seen=new Map([[key(0,0),start]]);
      let best=start,expanded=0,found=null;
      const sign=n.order%2?1:-1;
      const dirs=[[1,0],[1,sign],[0,sign],[-1,sign],[-1,0],[-1,-sign],[0,-sign],[1,-sign]];
      while(open.length&&expanded++<256){
        let at=0;
        for(let i=1;i<open.length;i++)if(open[i].g+open[i].h*1.06<open[at].g+open[at].h*1.06)at=i;
        const cur=open.splice(at,1)[0];
        if(cur.closed)continue;cur.closed=true;
        if(cur.h<best.h)best=cur;
        if(cur.h<cell*.8){found=cur;break;}
        for(const [ux,uz] of dirs){
          const x=cur.x+ux,z=cur.z+uz;
          if(!available(x,z)||ux&&uz&&(!available(cur.x+ux,cur.z)||!available(cur.x,cur.z+uz)))continue;
          const k=key(x,z),g=cur.g+cell*(ux&&uz?Math.SQRT2:1),old=seen.get(k);
          if(old&&g>=old.g-1e-8)continue;
          const next={x,z,g,h:Math.hypot(gx-x*cell,gz-z*cell),prev:cur};
          seen.set(k,next);open.push(next);
        }
      }
      const end=found||best;
      if(end===start||start.h-end.h<.50)return null;
      const path=[];
      for(let q=end;q&&q.prev;q=q.prev)path.push(pt(n.x+q.x*cell,n.z+q.z*cell));
      path.reverse();
      return path.length?{state:p.state,x:dest.x,z:dest.z,path,blocked:0}:null;
    }
    function navigate(p,dest,dt) {
      let plan=navigation.get(p);
      if(plan&&(plan.state!==p.state||plan.x!==dest.x||plan.z!==dest.z)){
        navigation.delete(p);plan=null;
      }
      if(!plan&&blockedFor(p)>6&&navigationBudget&&navigationTicket===p&&movementClock()>=(replanAfter.get(p)||0)){
        navigationBudget--;replanAfter.set(p,movementClock()+2.5);
        plan=planAround(p,dest);
        if(plan)navigation.set(p,plan);
      }
      if(!plan)return null;
      const n=p.row;
      while(plan.path.length&&distance(n,plan.path[0])<.045)plan.path.shift();
      if(!plan.path.length){navigation.delete(p);return null;}
      const q=plan.path[0],dx=q.x-n.x,dz=q.z-n.z,d=Math.hypot(dx,dz);
      const step=Math.min(d,dt*p.speed),a=Math.atan2(dx,dz);
      const x=n.x+Math.sin(a)*step,z=n.z+Math.cos(a)*step;
      if(!permitted(p,x,z)){
        plan.blocked+=dt;p.stall+=dt;
        if(plan.blocked>.6)navigation.delete(p);
        wait(p,a);return false;
      }
      plan.blocked=0;n.x=x;n.z=z;n.y=heightAt(x,z);n.heading=a;
      n.role='walk';n.rate=6.8;n.energy=.29;
      if(d<=step+.0001)plan.path.shift();
      if(!plan.path.length)navigation.delete(p);
      return false;
    }
    // Keep the legacy field for row-slot exchanges already counted by yieldRow.
    let flowYields=0;
    // A geometric recovery can reserve a fixed apron pocket, not a moving disk.
    const apronTraffic=new Set(['inbound','afterBar','fromService','toBar','toFood','toWC','pickup','exit','circus-in','circus-out']);
    const gateProgress=new WeakMap(),gatePocket=new WeakMap(),apronAfter=new WeakMap();
    let pocketAfter=0,apronRescues=0;
    const apronArea=n=>n.x>-66.18&&n.x<-60.30&&n.z>10.86&&n.z<15.55;
    // These limits belong to the one-way crosswalk geometry.
    const gateCrossing=n=>n.x>-66.55&&n.x<-59.6&&n.z>11.3&&n.z<15.85;
    const withinMouth=n=>n.x>-65.45&&n.x<-61.68&&n.z>12.16&&n.z<15.08;
    function pocketClear(p,a,b){
      const k=Math.max(1,Math.ceil(distance(a,b)/.16));
      for(let i=1;i<=k;i++){
        const t=i/k;
        if(!permitted(p,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,true))return false;
      }
      return !people.some(q=>q!==p&&gatePocket.has(q)&&distance(gatePocket.get(q).point,b)<.86);
    }
    function bypassApron(p,dt){
      const n=p.row;
      if(design.tier<2||!p.passed||!apronTraffic.has(p.state)||!p.route.length)return null;
      const dest=p.route[0];let pocket=gatePocket.get(p);
      if(pocket&&(pocket.state!==p.state||movementClock()>pocket.until)){
        gatePocket.delete(p);pocket=null;
      }
      if(!pocket){
        if(!apronArea(n)||distance(n,dest)<.31)return null;
        const d=distance(n,dest),prev=gateProgress.get(p);
        if(!prev||prev.point!==dest||d<prev.best-.37){
          gateProgress.set(p,{point:dest,best:d,at:movementClock()});return null;
        }
        if(movementClock()-prev.at<2.85||movementClock()<pocketAfter||movementClock()<(apronAfter.get(p)||0))return null;
        pocketAfter=movementClock()+.16; // Bound pocket searches globally, including failed attempts.
        let best=null,cost=Infinity;
        for(const r of [1.03,1.48,1.90])for(let i=0;i<12;i++){
          const a=i*Math.PI/6,b=pt(n.x+Math.sin(a)*r,n.z+Math.cos(a)*r);
          if(b.z>=14.87||b.z<10.66||b.x<-67.02||b.x>-59.7||!pocketClear(p,n,b))continue;
          const gain=d-distance(b,dest);
          if(gain<-.95&&withinMouth(b))continue;
          const score=(withinMouth(b)?2.4:0)+.12*r-.49*gain;
          if(score<cost){cost=score;best=b;}
        }
        if(!best){apronAfter.set(p,movementClock()+.65);return null;}
        pocket={point:best,state:p.state,until:movementClock()+2.85};
        gatePocket.set(p,pocket);pocketAfter=movementClock()+.43;
        apronAfter.set(p,movementClock()+5.5);p.claim=null;navigation.delete(p);apronRescues++;
      }
      const d=distance(n,pocket.point);
      if(d<.07){
        gatePocket.delete(p);p.stall=0;gateProgress.delete(p);motionAnchor.delete(p);
        if(p.state==='inbound'&&p.route.length>=3){
          const route=gatePassage(p,p.slot);
          if(route&&distance(route[0],n)>.16)p.route=route;
        }
        return null;
      }
      const scale=Math.min(1,p.speed*dt/d),x=n.x+(pocket.point.x-n.x)*scale,z=n.z+(pocket.point.z-n.z)*scale;
      if(!permitted(p,x,z,true)){
        gatePocket.delete(p);return null;
      }
      n.heading=Math.atan2(x-n.x,z-n.z);n.x=x;n.z=z;n.y=heightAt(x,z);
      n.role='walk';n.rate=6.8;n.energy=.29;
      return false;
    }
    function walk(p,dest,dt,queue=false) {
      if(plaza)return pedestrian(p,dest,dt,queue);
      const n=p.row,dx=dest.x-n.x,dz=dest.z-n.z,remaining=Math.hypot(dx,dz);
      if(remaining<.025)return true;
      const step=Math.min(remaining,dt*p.speed),a=Math.atan2(dx,dz);
      // Side entries yield before stepping into a single-file row. Once
      // committed to the row, stay on centre until the next right angle.
      const rowPass=n.z<11.2&&n.x>-65.64&&n.x<-52.69&&dest.z<11.2&&dest.x>=-65.43;
      const inAisle=Math.abs(((dest.z-2.39)/2.56)-Math.round((dest.z-2.39)/2.56))<.001;
      if(p.claim&&(p.claim.x!==dest.x||p.claim.z!==dest.z||p.stall>1.2))p.claim=null;
      const crossing=(p.state==='inbound'||p.state==='afterBar'||p.state==='fromService')&&dest.x<=-60&&n.z<14.9;
      const openApron=(!denseVenue()||n.x>-52.75&&dest.x>-52.75)&&n.z>=11.72&&dest.z>=11.72&&n.z<15.04&&dest.z<15.04&&['inbound','afterBar','fromService','toFood','toWC','toBar','exit'].includes(p.state);
      if(!openApron&&(rowPass||crossing||dest.z===11.91||n.z>11.5&&n.z<12.24&&dest.x<-53))queue=true;
      // Queues at the ticket desk and bar remain FIFO. Aisles are not queues:
      // a stationary visitor must not stop every pedestrian behind them.
      const strictQueue=['gate','check','waitBar','service','foodQueue','wcQueue'].includes(p.state);
      const inRow=rowPass&&inAisle&&Math.abs(n.z-dest.z)<.13;
      const through=dest.x===-65.42&&Math.abs(n.x+65.42)<.13&&dest.z<n.z||
        dest.x===-52.84&&Math.abs(n.x+52.84)<.13&&dest.z>n.z;
      // A single-file stream cannot overtake inside a double row. Keep
      // the centreline when the leader is walking to the same junction.
      // Existing geometry is the only obstacle that can trigger the bypass.
      const lane=people.length>35&&n.z<13.95&&dest.z<11.92&&(through||inRow&&dx>=-.02)&&blockedFor(p)<5.0
        &&legal(n.x+Math.sin(a)*step,n.z+Math.cos(a)*step);
      if(lane){queue=true;navigation.delete(p);}
      const canDetour=!lane&&!strictQueue && p.stall>(inRow?3.5:1.35);
      if(!lane&&!strictQueue&&(navigation.has(p)||blockedFor(p)>6)){
        const planned=navigate(p,dest,dt);
        if(planned!==null)return planned;
      }
      const bias=n.order%2?1:-1;
      const deviations=queue&&!canDetour?[0]:[0,.35,-.35,.68,-.68,1.02,-1.02,1.35,-1.35,1.57,-1.57];
      if(canDetour&&p.stall>2)deviations.push(1.9,-1.9,2.35,-2.35);
      for(const deviation of deviations){
        const angle=a+deviation*bias;
        const x=n.x+Math.sin(angle)*step,z=n.z+Math.cos(angle)*step;
        if(!design.court&&p.state==='toBar'&&p.route.length===1&&x>land.barLane.x-1.44&&z<9.69)continue;

        if(!permitted(p,x,z))continue;
        n.heading=angle;n.x=x;n.z=z;n.y=heightAt(x,z);
        n.role='walk';n.rate=6.8;n.energy=.29;
        p.stall=deviation?p.stall+dt:0;
        return deviation===0&&remaining<=step+.0001;
      }
      p.stall+=dt;n.rate=0;n.role='wait';
      return false;
    }
    const trafficRevision=new WeakSet();
    function separateCrossing(p){
      if(design.tier<2||trafficRevision.has(p)||!p.passed||!gateCrossing(p.row))return;
      const n=p.row,b=p.route[0];
      if(!b)return;
      if(p.state==='fromService'||p.state==='afterBar'||p.state==='toWC'||p.state==='exit'){
        const span=Math.abs(b.x-n.x);
        const east=b.x>n.x;
        // Move side-to-side circulation to the inside before it meets an arrival.
        if(span>.75&&n.z>12.42&&n.z<14.12&&b.z>12.27&&b.z<14.0){
          const approach=east?Math.min(b.x,n.x+.45):Math.max(b.x,n.x-.45);
          const routes=[12.04,12.23].map(z=>[pt(approach,z),pt(b.x,z),b]);
          const diversion=concourse(p,n,routes,[]);
          if(diversion.length){
            const tail=p.route.slice(1);
            if(tail[0]&&tail[0].x===b.x&&tail[0].z<b.z-.25&&clearSegment(diversion[1],tail[0]))diversion.pop();
            p.route=[...diversion,...tail];p.claim=null;navigation.delete(p);
            gateProgress.delete(p);motionAnchor.delete(p);p.stall=0;
          }
        }
      }
      trafficRevision.add(p);
    }
    function follow(p,dt){
      if(plaza)return !p.route.length||reroute(p,dt);
      separateCrossing(p);
      if(p.route.length) {
        if(bypassApron(p,dt)===false)return false;
        // A lateral approach can already be farther up the western
        // aisle than its join point. Discard passed waypoints, never turn
        // a guest around into the following visitor.
        while(p.route.length>1&&p.route[0].x===-65.42&&p.route[0].z>=11.8&&p.route[1].x===-65.42&&
          p.row.z<=p.route[0].z+.08&&Math.abs(p.row.x+65.42)<.142&&p.row.z>=p.route[1].z-1.21){
          p.route.shift();p.claim=null;p.stall=0;navigation.delete(p);
        }
        const d=distance(p.row,p.route[0]);
        if(design.court&&p.state==='toBar'&&p.route.length===1&&d<1.87){
          if(line.length&&line.at(-1).row.x<barEntry().x+.64||
            people.some(o=>o!==p&&o.state==='toBar'&&o.route.length===1&&
              distance(o.row,barEntry())+.18<d)){
            wait(p,Math.PI/2);return false;
          }
        }
        if(!design.court&&p.state==='toBar'&&p.route.length===1&&d<1.87){
          if(line.length&&line.at(-1).row.z>9.37||
             people.some(o=>o!==p&&o.state==='toBar'&&o.row.x>p.row.x&&o.row.x>land.barLane.x-.90)){
            wait(p,Math.PI/2);return false;
          }
          // Round the rope before entering the single-file segment.
          if(p.row.z<9.87&&p.row.x<land.barLane.x-.96){
            walk(p,pt(Math.min(land.barLane.x-1.46,p.row.x),10.23),dt);return false;
          }
          if(walk(p,land.barLane,dt,p.row.x>land.barLane.x-.84)){p.route.shift();p.stall=0;}
          return !p.route.length;
        }
        const inRows=p.row.z<14.9&&p.row.x>=-65.9&&p.row.x<=-52.43;
        // A moving detour may already have passed a junction. When near it,
        // don't demand a U-turn into an occupied point: take the next leg if
        // its static geometry is genuinely clear. Individual moves still
        // respect scene geometry; this is never used to skip FIFO slots.
        let shortcut=false;
        if(p.route.length>1&&blockedFor(p)>2&&d<1.25&&
           !(people.length>35&&inRows&&p.route[0].z<=11.25)&&
           !(inRows&&p.route.length===2&&p.slot!=null&&p.route[1].x===spots[p.slot]?.x)&&
           ['inbound','afterBar','exit','pickup','return','fromService','toFood','toWC'].includes(p.state)){
          const target=p.route[1],length=distance(p.row,target);
          shortcut=true;
          const samples=Math.ceil(length/.30);
          for(let i=1;i<=samples;i++){
            const t=i/samples;
            if(!legal(p.row.x+(target.x-p.row.x)*t,p.row.z+(target.z-p.row.z)*t)){shortcut=false;break;}
          }
        }
        const turn=(p.route.length>1 && (d<(inRows?.035:.22)||!inRows&&p.stall>.42&&d<.65||shortcut))||
          (p.state==='arrival'||p.state==='pickup')&&d<.2;
        if(turn||walk(p,p.route[0],dt)){p.route.shift();p.claim=null;p.stall=0;}
      }
      return !p.route.length;
    }
    function wait(p,heading=Math.PI) {
      p.row.heading=heading;p.row.role='wait';p.row.energy=.08;p.row.rate=0;
    }
    // Macro routes are chosen at the start of a trip, not every frame.
    // Alternatives represent different walkable corridors, not visual jitter.
    // Each alternative still respects original static geometry.
    const denseVenue=()=>Number(policy.capacity||capacity)>=100;
    function concourse(p,cursor,paths,fallback){
      const o=p.row.order,trait=phase(o+salt,41),trip=(p.roundTrips||0)+(p.foodRounds||0)*2+(p.impulses||0);
      let best=null,cost=Infinity;
      for(let k=0;k<paths.length;k++){
        const row=paths[k];
        if(row.some((b,i)=>!clearSegment(i?row[i-1]:cursor,b)))continue;
        let score=(phase(o+salt+trip*23+k*37,47)*2.15)+(Math.abs(trait-(k+.5)/paths.length)*.24);
        for(let i=0;i<row.length;i++)score+=distance(i?row[i-1]:cursor,row[i])*.64;
        if(score<cost){cost=score;best=row;}
      }
      return best||fallback;
    }
    // The destination still converges at the physical queue entrance.
    const barTransfer=()=>[land.pickup];
    function courtApproach(p,start){
      const g=barEntry();
      const variants=[
        ...[4.23,3.08,2.18].map(z=>[pt(-52.84,z),pt(g.x-.45,g.z),g]),
        ...[-51.95,-51.2,-50.24].map(x=>[pt(x,start.z),pt(x,Math.min(3.18,g.z-1.02)),g]),
        [pt(-52.84,5.56),g]
      ];
      return concourse(p,start,variants,variants[0]);
    }
    function courtDeparture(p){
      const n=p.row,g=barEntry(),x=design.tier===1?-51.80:-51.40;
      const south=[6.53,7.20,8.18].map(z=>[pt(n.x,z),pt(x,z),pt(-52.84,13.2)]);
      const north=[3.17,2.25].map(z=>[pt(n.x,z),pt(x,z),pt(x,7.45),pt(-52.84,13.2)]);
      const around=[pt(g.x-.7,g.z),pt(x,7.45),pt(-52.84,13.2)];
      return concourse(p,n,[...south,...north,around],around);
    }
    function serviceTrack(p,state,start){
      const type=(state==='toWC'?'wc':state==='toFood'?'food':'bar');
      if(type==='wc'){
        const end=pt(wcSite.front,14.04);
        const variant=z=>path([-52.84,z],[-56.72,z],[-65.42,z],[wcSite.aisle,z],[end.x,end.z]);
        if(design.tier>=2){
          const inner=[11.93,12.10,12.24].map(variant);
          const route=concourse(p,start,inner,[]);
          if(route.length)return route;
        }
        if(denseVenue())return path([-52.84,12.59],[-65.42,12.59],[wcSite.aisle,12.59],[end.x,end.z]);
        // WC traffic crossing the entrance uses the inner crosswalk. Do not
        // send it through the landing where the gate is admitting visitors.
        const corridors=design.tier>=2?[11.91,12.12,12.36]:[11.91,12.62,13.29,14.48];
        return concourse(p,start,corridors.map(variant),variant(design.tier>=2?12.26:12.59));
      }
      if(type==='food'){
        const end=pt(foodSite.front,13.52);
        const variant=z=>path([-52.84,z],[(-52.84+end.x)*.5,z],[end.x,end.z]);
        const original=path([-52.84,13.52],[end.x,end.z]);
        if(denseVenue())return [original[0],...concourse(p,original[0],[
          [end],path([-51.58,14.17],[end.x,end.z]),path([-51.48,12.84],[end.x,end.z])
        ],[end])];
        return concourse(p,start,[12.66,13.53,14.44].map(variant),original);
      }
      if(design.court)return courtApproach(p,start);
      const g=land.barLane;
      if(denseVenue())return [pt(-52.84,10.49),g];
      return concourse(p,start,[
        [pt(-52.84,10.49),g],
        [pt(-52.84,10.97),pt(g.x-1.75,10.89),g],
        [pt(-52.84,11.80),pt(g.x-1.15,11.61),g]
      ],[pt(-52.84,10.49),g]);
    }
    function returnTrack(p,head,zs){
      const variant=z=>path([head.x,z],[-59.1,z],[-65.42,z],[-65.42,11.91]);
      const cross=design.tier>=2?[11.90,12.06,12.24]:zs;
      return concourse(p,head,cross.map(variant),variant(zs[0]));
    }

    const gateRetry=new WeakMap();
    const insideLanding=(n)=>n.x>-65.72&&n.x<-61.42&&n.z>12.12&&n.z<16.06;
    function gatePassage(p,seat){
      const n=p.row,s=spots[seat];if(!s)return null;
      const routes=[],offset=(phase(n.order+salt,33)-.5)*.08;
      const west=()=>[pt(-65.42,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
      const east=x=>[pt(x,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
      const mouth=z=>n.z>z+.27?[pt(-63.12,z)]:[];
      for(const z0 of [13.65,13.42,13.27]){
        const z=z0+offset,w=pt(-65.42,z);
        routes.push([...mouth(z),w,...west()]);
        // The inside-east apron takes guests straight to the farther aisle
        // instead of adding a trip through the corner behind the ticket booth.
        if(s.x>-60.25)for(const x of [-51.62,-52.34])
          routes.push([...mouth(z),pt(-60.35,z),pt(x,z),...east(x)]);
      }
      
      const eastFirst=n.z>12.8&&s.x>-59.3&&(n.x>-62.95||n.order%3!==0);
      const choice=eastFirst?concourse(p,n,routes.filter(v=>v.some(q=>q.x>-53.04&&q.z>12.65&&q.z<13.82)),[]):[];
      const rank=choice.length?choice:concourse(p,n,routes,[]);
      return rank.length?rank:null;
    }
    function inboundTrack(p){
      // The ticket booth starts blocking the crosswalk near z=13.96.
      // Choose one of two traversable lanes on the safe side of the booth.
      // Check across the corner as well as the endpoints: a free way point
      // alone does not imply the NPC can get to the next one.
      if(denseVenue()){
        const order=p.row.order,variation=.08*phase(order+salt,33),preferred=(order%2?13.70:13.02)+variation;
        for(const z of [preferred,13.55,13.66,13.18]){
          const route=path([-63.12,z],[-65.42,z],[-65.42,11.91]);
          if(route.every((q,i)=>clearSegment(i?route[i-1]:p.row,q)))return route;
        }
        return path([-63.12,13.66],[-65.42,13.66],[-65.42,11.91]);
      }
      const vary=.07*phase(p.row.order+salt,33);
      const pick=z=>path([-63.12,z],[-65.42,z],[-65.42,11.91]);
      return concourse(p,p.row,[12.52,13.10,13.64].map(z=>pick(z+vary)),pick(13.66));
    }
    function toDance(p,again=false) {
      const s=spots[p.slot];
      if(plaza){
        const entry=again?[]:[plaza.landing];
        if(again)p.unit=null;
        moveTo(p,again?'afterBar':'inbound',strip([...entry,...returnRow(s,entry[0]||p.row)]));
        return;
      }
      // Two stable approach tracks leave room for differing flows, while
      // merging at the audited aisle/entrance and preserving service order.
      const exit=pt(land.pickup.x,11.91);
      const track=(p.row.order%2?1:-1)*(.24+.13*phase(p.row.order+salt,33));
      const backZ=12.05+track*.25;
      const entry=again?(design.court?[...courtDeparture(p),...returnTrack(p,pt(-52.84,13.2),[13.20,12.79,13.54,14.22])]:denseVenue()?path([land.pickup.x,backZ],[-52.84,backZ],[-65.42,backZ],[-65.42,11.91]):
        [exit,...returnTrack(p,exit,[12.05,12.79,13.54,14.22])]):inboundTrack(p);
      const prepared=!again&&design.tier>=2?gatePassage(p,p.slot):null;
      moveTo(p,again?'afterBar':'inbound',prepared||[...entry,pt(-65.42,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)]);
    }
    function leave(p,points=[]) {
      drop(door,p);drop(line,p);drop(foodLine,p);drop(wcLine,p);p.wcBay=null;
      if(plaza){
        const s=spots[p.slot];
        if(dancing(p)&&s&&!points.length)points=outboundRow(s);
        const origin=points.at(-1)||p.row;
        const side=(Math.abs(origin.x-plaza.exit.x)>1.6?Math.sign(origin.x-plaza.exit.x):p.row.order%2?1:-1)*.43;
        const entry=pt(plaza.exit.x+side,plaza.exit.z);
        const road=land.outbound.slice(1).map((q,i)=>lane(pt(q.x+(i<2?side:0),q.z),2));
        points=strip([...points,...travel(points.at(-1)||p.row,entry)]);
        p.unit=null;p.slot=null;p.basket=null;
        moveTo(p,'exit',strip([...points,...road]));return;
      }
      p.slot=null;
      p.basket=null;moveTo(p,'exit',[...points,...land.outbound]);
    }
    function exitFromHere(p){
      if(plaza){
        const s=spots[p.slot],q=design.frames.stage.local(p.row.x,p.row.z);
        if(p.route[0]?.lane===5){leave(p,p.route.slice(0,2));return;}
        if(p.route[0]?.lane===4&&s){leave(p,[lane(s,4),...outboundRow(s)]);return;}
        if(p.route[0]?.lane===6&&s&&plaza.onFloor(p.row)){leave(p,[{...p.route[0]},lane(s.leave,1)]);return;}
        if(s&&Math.abs(q.z-s.aisle)<.87&&(plaza.onFloor(p.row)||p.route[0]?.lane===1||p.route[0]?.lane===4)){
          const start=design.frames.stage.at(q.x,s.aisle);
          if(plaza.clear(p.row,start)&&plaza.clear(start,s.leave)){
            leave(p,Math.abs(q.z-s.aisle)<.08?[lane(s.leave,1)]:[lane(start,5),lane(s.leave,1)]);return;
          }
        }
        leave(p);return;
      }
      const n=p.row;
      // A guest whose visit ended en route leaves from their current location;
      // do not send them back to the old dance slot before letting them out.
      if(n.z<10.49&&n.x<-51.5){
        const aisles=[...new Set((policy.layout?.spots||site.spaces()).map(i=>spots[i].aisle))];
        aisles.sort((a,b)=>Math.abs(a-n.z)-Math.abs(b-n.z));
        const z=aisles.find(z=>legal(n.x,z)&&legal(-52.84,z))??spots[p.slot]?.aisle;
        if(Number.isFinite(z)){leave(p,[pt(n.x,z),pt(-52.84,z),pt(-52.84,13.2)]);return;}
      }
      if(design.court&&n.x>=-53.7&&n.z<11.5){leave(p,courtDeparture(p));return;}
      if(!design.court&&n.x>land.pickup.x-1.72&&n.z<11.5){leave(p,path([land.pickup.x,13.2],[-52.84,13.2]));return;}
      if(n.z<12.5&&n.x< -51.5){leave(p,path([-52.84,13.2]));return;}
      leave(p);
    }
    function finishDance(p,wantsBar) {
      if(plaza){
        if(!wantsBar)leave(p);
        else if(!toUnit(p,'bar'))p.wait=clock+7;
        return;
      }
      const s=spots[p.slot],z=s.aisle;
      const out=[pt(s.x,z),pt(-52.84,z),pt(-52.84,10.49)];
      if(wantsBar)moveTo(p,'toBar',[...out.slice(0,2),...serviceTrack(p,'toBar',out[1])]);
      // The exit uses the northern side of the open cross-aisle. Returning
      // from the bar uses the southern side and never has to reverse through
      // the same central checkpoint as guests who are leaving.
      else leave(p,[...out,pt(-52.84,13.2)]);
    }
    function slot(guest) {
      const used=new Set(people.map(p=>p.slot));
      const free=(policy.layout?.spots||site.spaces()).filter(i=>!used.has(i));
      if(!free.length)return null;
      const order=guest?.row.order??serial, taste=.13+.54*phase(order+salt,19);
      const scores=policy.fields, score=i=>{
        const p=spots[i],f=scores?.[i];
        const acoustics=f?Math.min(2,Math.log1p(Math.max(0,f.mid+f.high*.6)))*(1-taste)*1.14+Math.min(2,Math.log1p(Math.max(0,f.sub)))*taste*1.48-.28*Math.max(0,Math.log1p(f.sub+f.mid+f.high)-1.3):0;
        const shade=policy.canopy&&policy.hot&&(policy.layout?.shadeAt?policy.layout.shadeAt(p.x,p.z):p.shade)?.15:0;
        const company=people.filter(q=>q.slot!==null&&distance(spots[q.slot],p)<2.5).length;
        return acoustics+shade-.012*Math.abs(p.z-4.5)+(phase(order+salt,21)>.52?.038:-.055)*company+.47*phase(order+i*17,13);
      };
      let best=-Infinity,selected=null;
      for(const i of free){const points=score(i);if(points>best){best=points;selected=i;}}
      return selected;
    }
    function form(q,p,place,dt) {
      if(plaza){
        const local=q===door?q:q.filter(m=>m.unit===p.unit),i=local.indexOf(p);
        if(i<0)return false;
        const goal=place(i);
        if(i&&distance(p.row,local[i-1].row)<.84){wait(p,p.row.heading);return false;}
        return walk(p,goal,dt,true);
      }
      const i=q.indexOf(p),goal=place(i);
      // Even two friends rounding the same corner in one frame cannot pass on the inside.
      if(design.court&&q===line){
        const tail=i>0?Math.min(goal.x,q[i-1].row.x-.86):goal.x;
        if(tail<goal.x){
          if(p.row.x<tail-.03)walk(p,pt(tail,goal.z),dt,true);
          else wait(p,Math.PI/2);
          return false;
        }
        return walk(p,goal,dt,true);
      }
      const tail=i>0?q[i-1].row.z+.86:goal.z;
      if(tail>goal.z){
        if(p.row.z>tail+.03)walk(p,pt(goal.x,tail),dt,true);
        else wait(p);
        return false;
      }
      return walk(p,goal,dt,true);
    }
    function goHome(p) {
      // No gate crossing for an unpaid visitor. Back out along the same side of the rope.
      drop(door,p);
      const n=p.row;
      if(plaza&&n.x<land.outside.x+.88){
        // A car may unload during an interval. Follow the remaining sidewalk
        // around the parked cars, then take the trail at the road junction.
        // The admission queue and the warehouse spur are both out of the way.
        const foot=p.route.filter(q=>q.x<=land.outside.x);
        moveTo(p,'return',[...foot,land.outbound.at(-1)].map(q=>lane(q,2)));return;
      }
      if(plaza&&n.z<25.3){
        const a=design.frames.gate;
        const curve=n.z<17.06?[a.at(-61.11,16.62),a.at(-61.10,24.92)]:[a.at(-63.12,24.89)];
        moveTo(p,'return',curve.concat([pt(-60.21,26.69)],land.outbound.slice(6)).map((q,i)=>i<curve.length?q:lane(q,2)));return;
      }
      const turns=n.z<17.06?path([-61.11,16.62],[-61.10,24.92],[-60.91,26.69]):n.z<25.3?path([-63.12,24.89],[-60.91,26.69]):
        n.z<31?path([-61.26,27.15]):[];
      const route=land.outbound.slice(n.z<31?5:n.x>-66?6:n.x>-71?7:8);
      moveTo(p,'return',turns.concat(route));
    }
    function doorStep(p,dt,closing){
      const index=door.indexOf(p);
      if(index<0)return;
      if(closing||policy.outage&&p.age>16+phase(p.row.order+salt,99)*27){goHome(p);return;}
      if(p.age>Math.min(245,109*Math.sqrt(policy.duration||1))+phase(p.row.order,3)*33&&index===door.length-1&&index>0){stats.gateWalkouts++;goHome(p);report('impatience');return;}
      if(!form(door,p,design.gateSlot||gateSlot,dt))return;
      wait(p,index===0?-Math.PI*.5:Math.PI);
      if(index)return;
      if(!openNow||policy.hold){alert='hold';return;}
      p.state='check';
      p.wait+=dt*(doorRush>0?4.4:1);
      if(p.wait<(policy.gateSeconds||4))return;
      const ceiling=25+31*phase(p.row.order+salt,23)+((policy.draw??Math.min(policy.reputation||35,124))-35)*.115+(policy.promo?1.8:0)-Math.max(0,p.age-14)*.18;
      if(p.price>Math.max(25,ceiling)){stats.declined++;goHome(p);report('refused',p.price);return;}
      const busy=people.filter(inside).length;
      if(busy>=Math.min(capacity,policy.capacity||16)){alert='lotado';return;}
      // Guard the actual exit against persistent scenery obstruction.
      const blockedExit=people.filter(q=>q.state==='exit'&&blockedFor(q)>4&&q.row.z>9&&q.row.z<16).length;
      if(blockedExit>=3){alert='fluxo';return;}
      const seat=slot(p);
      if(seat===null)return;
      const admitted=admit(p.row.id);
      if(!admitted)return;
      door.shift();p.passed=true;p.slot=seat;
      stats.admitted++;
      if(p.price<=25)stats.fair++;
      if(policy.late)stats.late++;
      const duration=policy.duration||1;
      if(p.age<=5)stats.w5++;else if(p.age<=15)stats.w15++;else if(p.age<=35)stats.w35++;else stats.wMore++;
      p.admittedAt=clock;
      p.until=clock+(190+phase(p.row.order,17)*174)*Math.pow(duration,.75)*(policy.stay||1);
      p.roundTrips=0;
      if(bar)p.guest=bar.enter(p.row.id,p.price,policy);
      toDance(p);report('ticket',p.price);
    }
    function abandon(p) {
      if(!clearing&&!p.failed)markReaction(p,'frustrationAt');
      if(!p.deniedBar){stats.walkouts++;p.deniedBar=true;}p.failed=true;
      services?.audience?.service('bar',p.row.id,false,clock);
      report('walkout',p.product);
    }
    function barStep(p,dt,closing) {
      const i=countAt(line,p),unit=byUnit(p,'bar');
      if(i<0)return;
      if(plaza&&(closing||p.state==='waitBar'&&p.age>Math.min(85,32+(p.guest?.patienceMs||22000)*.001))){
        drop(line,p);if(!closing)abandon(p);
        backFrom(p,'bar',closing||p.until<clock+18);return;
      }
      // A physical interruption is not a voluntary Pause (tick never enters
      // here on Pause). Count only time actually spent waiting without power.
      if(policy.outage||policy.localOutage&&!barAvailable){
        p.blackoutBarWait=number(p.blackoutBarWait,0)+dt;
        const patience=clamp(number(p.guest?.patienceMs,21000)*.001,10,36);
        const personal=6+patience*(.42+phase(p.row.order+salt,119)*.65)
          *(1-clamp(number(p.stress,0),0,1)*.30);
        if(p.blackoutBarWait>=personal){
          drop(line,p);abandon(p);p.basket=null;
          p.stress=clamp(number(p.stress,0)+.12,0,1);
          // Leave via the pickup-side bypass, not against the service FIFO.
          if(plaza){backFrom(p,'bar',p.until<=clock+18||phase(p.row.order+salt,123)>.62);return;}
          const n=p.row,pickup=land.pickup;
          const side=pt(pickup.x,n.z);
          const end=design.court?courtDeparture(p):clearSegment(n,side)
            ?[side,pt(pickup.x,10.61),pt(pickup.x,11.91),pt(pickup.x,13.2),pt(-52.84,13.2)]
            :[pt(n.x,land.barLane.z),pt(n.x,13.2),pt(-52.84,13.2)];
          if(p.until<=clock+18||phase(n.order+salt,123)>.62){
            leave(p,end);return;
          }
          const s=spots[p.slot];
          moveTo(p,'fromService',[...end,pt(-65.42,13.2),pt(-65.42,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)]);
          return;
        }
        p.row.fidget=clamp(p.blackoutBarWait/personal,0,1);
      }else{
        p.blackoutBarWait=0;
      }
      if(!form(line,p,unit?.slot||barSlot,dt))return;
      if(unit)wait(p,unit.angle);else if(design.court)wait(p,Math.PI/2);else wait(p);
      if(i)return;
      if(p.failed||closing) {
        drop(line,p);moveTo(p,'pickup',[unit?.pickup||land.pickup]);p.failed=true;return;
      }
      if(!openNow||services&&!barAvailable||plaza&&serviceClosed(p.unit)&&p.state!=='service')return;
      p.state='service';
      stats.longest=Math.max(stats.longest,clock-p.arrived);
            const has=!!p.basket||!bar||bar.menu()[p.product]?.stock>0;
      if(!has){alert=p.product;return;}
      p.wait+=dt*(pourRush>0&&pourUnit===(p.unit||'bar')?4:1);
      if(p.wait<barSeconds(p.unit||'bar'))return;
            const sold=p.basket&&services?settle(p,'bar'):bar?bar.checkout(p.guest,p.product,v=>{p.guest=v;}):sell(p.row.id);
      if(!sold){if(p.basket){alert=p.product;p.failed=true;services?.audience?.service('bar',p.row.id,false,clock);}return;}
      p.roundTrips=(p.roundTrips||0)+1;
      drop(line,p);p.held=6.4;if(p.basket){stats.water+=p.basket.water||0;stats.drink+=p.basket.drink||0;}else if(p.product==="water"||p.product==="drink")stats[p.product]++;p.stress=Math.max(0,(p.stress||0)-.17);
      moveTo(p,'pickup',[unit?.pickup||land.pickup]);
      report('sold',p.product,p.basket,p.unit||'bar');p.basket=null;
    }
    function settle(p,station){
      const g=p.guest,round=station==='bar'?g.servings+1:p.foodRounds+1;
      const wanted=p.basket,priorHunger=p.hunger;
      const sale=services.checkout(p.row.id,p.basket,station,round,g,clock,servicePreferences(p,station),policy);
      if(sale?.ok!==true){if(sale?.stockMiss===true)markReaction(p,'stockMissAt');return false;}
      if(sale.items)p.basket=sale.items;
      services?.audience?.service(station,p.row.id,true,clock);
      const n=Math.max(0,number(sale.paid,0));
      p.guest={...g,budgetCents:Math.max(0,g.budgetCents-n),
        thirst:clamp(g.thirst-number(sale.hydration,0),0,1),waitedMs:0,
        restedMs:station==='bar'?12000:g.restedMs,servings:station==='bar'?round:g.servings};
      p.hunger=clamp(p.hunger-number(sale.food,0),0,1);
      p.bladder=clamp(p.bladder+number(sale.bladder,0),0,1);
      p.stress=Math.max(0,p.stress-.18);
      if(station==='food')p.foodRounds=round;
      if(typeof sale.primary==='string'&&Object.hasOwn(p.basket,sale.primary))p.product=sale.primary;
      // The counter may substitute unavailable items. Only the exact order counts.
      const relief=station==='bar'?g.thirst-p.guest.thirst:priorHunger-p.hunger;
      if(relief>=.15&&wanted&&sale.items){
        const keys=Object.keys(wanted);
        if(keys.length===Object.keys(sale.items).length&&keys.every(k=>sale.items[k]===wanted[k])){
          markReaction(p,'fulfilledAt');
        }
      }
      return true;
    }
    function needs(p,dt){
      const scale=1/Math.min(3,Math.sqrt(policy.duration||1));
      p.hunger=Math.min(1,p.hunger+dt*(dancing(p)?.0019:.0008)*scale*(.73+phase(p.row.order+salt,53)*.58));
      p.bladder=Math.min(1,p.bladder+dt*(.00065+phase(p.row.order+salt,59)*.00047)*scale);
      if(dancing(p)&&openNow){
        const m=mood.view(p.row.id);
        const recovery=m?.mood==='euforia'?.010:m?.mood==='alegria'?.007:.0023;
        p.stress=Math.max(0,p.stress-dt*(p.bladder>.85?recovery*.30:recovery));
      }
    }
    function serviceDeparture(p,station,failed=false){
      services?.audience?.service(station,p.row.id,!failed,clock);
      const wc=station==='wc', n=p.row;
      if(wc)drop(wcLine,p);else drop(foodLine,p);
      const using=p.state==='wcUse';
      if(!plaza)p.wcBay=null;
      if(failed){
        p.stress=clamp(p.stress+(wc?.17:.09)+p.bladder*(wc?.1:0),0,1);
        p.comfortLoss+=wc?1:.55;
        if(wc){extra.wcAbandoned++;p.tryAfter=clock+13+phase(n.order+p.impulses*19,61)*31;}
        else{extra.foodAbandoned++;p.foodAfter=clock+30+phase(n.order,17)*32;}
      }else{
        p.comfortLoss=Math.max(0,p.comfortLoss-1);
        p.stress=Math.max(0,p.stress-(wc?.26:.16));
        if(wc)p.tryAfter=clock+42;
        else p.foodAfter=clock+52+phase(n.order,63)*47;
      }
      const die=(failed?(p.stress+.047*p.comfortLoss-.44):0)*(.25+.73*phase(n.order+salt,67));
      const leaves=die>.001&&phase(n.order+97*(++p.impulses)+salt,71)<die;
      if(plaza){backFrom(p,station,leaves||p.until<=clock+18||policy.outage&&blackout>48);return;}
      if(p.state==='toWC'||p.state==='toFood'){
        // Never draw a straight line from a stalled aisle to the other side
        // of the crowd. Finish the short physical leg or return to own pad.
        const s=spots[p.slot],inRows=n.x>=-65.55&&n.x<=-52.84&&n.z<11.2;
        p.basket=null;
        if(inRows&&!leaves&&p.until>clock+18&&(!policy.outage||blackout<48)){
          moveTo(p,'fromService',[pt(n.x,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)]);return;
        }
        if(inRows||leaves||p.until<=clock+18||policy.outage&&blackout>48){exitFromHere(p);return;}
        const oldBack=wc&&n.x<-65.42?[pt(-65.42,12.83)]:[pt(n.x,12.76),pt(-65.42,12.76)];
        const pathBack=design.tier>=2?concourse(p,n,[11.94,12.12,12.24].map(z=>[pt(n.x,z),pt(-65.42,z)]),oldBack):oldBack;
        moveTo(p,'fromService',[...pathBack,pt(-65.42,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)]);
        return;
      }
      const end=wc
        ?[pt(using?wcSite.x+1.18:wcSite.aisle,n.z),pt(wcSite.aisle,n.z),pt(wcSite.aisle,12.88)]
        :[pt(foodSite.front+(n.x>foodSite.front-.15?.73:-1.16),n.z),pt(foodSite.front+(n.x>foodSite.front-.15?.73:-1.16),13.87),pt(-52.84,13.87)];
      if(leaves||p.until<=clock+18||policy.outage&&blackout>48){
        leave(p,[...end,pt(-56.6,13.6)]);
        return;
      }
      const s=spots[p.slot];
      const ret=design.tier>=2&&wc?
        concourse(p,end.at(-1),[11.94,12.12,12.24].map(z=>[pt(wcSite.aisle,z),pt(-65.42,z),pt(-65.42,s.aisle)]),[pt(-65.42,12.88),pt(-65.42,s.aisle)]):
        denseVenue()&&design.tier<2?[pt(-65.42,wc?12.88:13.87),pt(-65.42,s.aisle)]:
        [...returnTrack(p,end.at(-1),wc?[12.88,13.57,14.44]:[13.87,12.87,14.43]),pt(-65.42,s.aisle)];
      moveTo(p,'fromService',[...end,...ret,pt(s.x,s.aisle),pt(s.x,s.z)]);
      p.basket=null;
    }
    function tryService(p,wcOnly=false){
      const n=p.row,s=spots[p.slot],wc=p.tryAfter<=clock&&p.bladder>.64+phase(n.order+salt,73)*.23;
      // Wider lots can carry more guests between the two service courts.
      // Limit the walking group by area while each counter keeps its own FIFO.
      const transfers=5+Math.ceil(design.tier*.5);
      if(people.reduce((t,v)=>t+(['toFood','toWC','fromService'].includes(v.state)?1:0),0)>=transfers)return false;
      const out=[pt(s.x,s.aisle),pt(-52.84,s.aisle)];
      if(wc&&takesOrders('wc')){
        if(plaza)return toUnit(p,'wc');
        if(wcLine.length+people.filter(v=>v.state==='toWC').length>=5)return false;
        moveTo(p,'toWC',[...out,...serviceTrack(p,'toWC',out[1])]);
        return true;
      }
      if(wcOnly)return false;
      if(barAvailable&&takesOrders('bar')&&p.guest.thirst>.72&&p.wait<=clock&&p.guest.restedMs<=0&&primary(basketFor(p,'bar')))return false;
      if(p.foodAfter>clock||p.hunger<.49||(plaza?!destination(p,'food'):foodLine.length+people.filter(v=>v.state==='toFood').length>=3))return false;
      const selection=basketFor(p,'food');
      if(!primary(selection)){p.foodAfter=clock+4+phase(n.order,93)*6;return false;}
      p.basket=selection;p.product=primary(selection);
      if(plaza)return toUnit(p,'food');
      moveTo(p,'toFood',[...out,...serviceTrack(p,'toFood',out[1])]);
      return true;
    }
    function servicePreferences(p,station){
      const q=station==='bar'?line:foodLine,unit=plaza?(byUnit(p,station)||destination(p,station))?.id:station;
      return {station,unit,hunger:p.hunger,bladder:p.bladder,stress:p.stress,
        acoustic:policy.fields?.[p.slot]||null,crowd:policy.pressure?.people||policy.capacity||16,
        groove:policy.mainLive===false?0:policy.groove||0,
        queue:plaza?q.reduce((n,g)=>n+Number(g.unit===unit),0):q.length,order:p.row.order+salt,
        round:station==='bar'?p.guest.servings+1:p.foodRounds+1};
    }
    function basketFor(p,station){return services.choose(p.guest,servicePreferences(p,station),policy);}
    function waitService(p,station,dt,closing){
      const wc=station==='wc',q=wc?wcLine:foodLine,i=countAt(q,p),unit=byUnit(p,station);
      if(i<0)return;
      // Each visitor evaluates their own patience, including a visitor stuck
      // behind the front. Waiting consumes no need and does not levy a fee.
      const appetite=wc?p.bladder:p.hunger;
      const timeout=(wc?19:13)+(p.guest.patienceMs||21000)*.001*
        (.67+phase(p.row.order+salt,83)*.97)*(1-p.stress*.43)+appetite*8;
      const finishing=plaza&&serviceClosed(p.unit)&&serviceInProgress(p,station);
      if(closing||p.age>timeout&&!finishing){
        if(!closing)markReaction(p,'frustrationAt');
        serviceDeparture(p,station,true);return;
      }
      const goal=unit?.slot||(wc?wcSlot:foodSlot);
      if(!form(q,p,goal,dt))return;
      wait(p,unit?.angle??(wc?-Math.PI*.5:Math.PI*.5));
      if(i||!openNow&&!(wc&&policy.outage)||plaza&&serviceClosed(p.unit)&&!finishing)return;
      if(wc){
        if(!canUseWC(p.unit||'wc'))return;
        const busy=new Set(people.filter(a=>a.state==='wcUse'&&(!plaza||a.unit===p.unit)).map(a=>a.wcBay));
        const bay=Array.from({length:toiletCapacity(p.unit||'wc')},(_,j)=>j).find(j=>!busy.has(j));
        if(bay===undefined)return;
        // Cleaning precludes admitting a new user. An admitted user finishes
        // even if another visit has reached the sanitation threshold.
        if(services.useWC?.(p.unit||'wc')!==true)return;
        drop(q,p);moveTo(p,'wcUse',unit?[unit.passage(bay),unit.door(bay)]:[pt(wcSite.front,p.row.z),pt(wcSite.front,wcDoor(bay).z),wcDoor(bay)]);
        p.wcBay=bay;
      }else{
        p.wait+=dt;
        if(p.wait<foodSeconds(p.unit||'food'))return;
        const sale=settle(p,'food');
        if(sale){extra.foodServed++;report('food-sold',p.product,p.basket);}
        serviceDeparture(p,station,!sale);
      }
    }
    function bosqueTurn(p,dt,closing){
      const B=globalThis.PVT_RAVE_BOSQUE,n=p.row,s=spots[p.slot];
      // A visitor already on the approach never turns against the incoming
      // lane. Finish this leg, then use the far aisle to leave the Bosque.
      if(p.state==='bosque-in'){
        if(follow(p,dt)){p.state='bosque-dance';p.age=0;}
        return;
      }
      if(p.state==='bosque-dance'){
        if(!(closing||!policy.bosque||p.until-clock<63||p.guest.thirst>.79||p.bladder>.77||p.hunger>.75)){
          n.role='dance';n.rate=3.2+phase(n.order,7)*.9;n.energy=.74;
          const sound=design.grove?.sound||B.sound;
          n.heading=Math.atan2(sound.x-n.x,sound.z-n.z);return;
        }
        if(plaza){
          const aisle=B.leavingSeat(p.bosqueBay).slice(0,2).map(design.frames.bosque.point);
          moveTo(p,'bosque-out',strip([...aisle,...returnRow(s,aisle.at(-1))]));
        }else moveTo(p,'bosque-out',[...B.leavingSeat(p.bosqueBay),pt(-65.42,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)]);
      }
      if(follow(p,dt)){
        p.age=0;p.state='linger';p.bosqueBay=null;p.bosqueAfter=clock+95;p.wait=clock+1;
      }
    }
    function tryBosque(p){
      const B=globalThis.PVT_RAVE_BOSQUE,n=p.row,s=spots[p.slot],capacity=policy.bosque||0;
      if(!B||!s||!capacity||!(policy.layout?.lot?.tier>=3)||p.resting||p.until-clock<105||clock<number(p.bosqueAfter,0)||p.guest?.thirst>.67||
          p.hunger>.70||p.bladder>.66)return false;
      p.bosqueAfter=clock+27+phase(n.order,11)*26;
      if(policy.mainLive!==false&&phase(n.order+Math.floor(clock/42),61)>.28)return false;
      const occupied=new Set(people.map(g=>g.bosqueBay).filter(Number.isInteger));
      const used=people.filter(g=>g.state==='bosque-in'||g.state==='bosque-out');
      if(used.length>=Math.max(2,Math.floor(capacity*.22)))return false;
      for(let i=0;i<capacity;i++){
        if(occupied.has(i))continue;
        if(plaza){
          if(!design.grove)return false;
          const lane=B.arrivingSeat(i).map(design.frames.bosque.point);
          const path=plaza.path(s.leave,lane[0]);
          if(!path||!lane.every((q,j)=>!j||clearSegment(lane[j-1],q)))continue;
          moveTo(p,'bosque-in',strip([...outboundRow(s),...path,...lane.slice(1)]));
          p.bosqueBay=i;return true;
        }
        const route=[pt(n.x,s.aisle),pt(-52.84,s.aisle),...B.approach,...B.arrivingSeat(i)];
        const out=[B.spot(i),...B.leavingSeat(i),pt(-65.42,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
        if(!out.every((q,j)=>!j||clearSegment(out[j-1],q)))continue;
        if(!route.every((q,j)=>clearSegment(j?route[j-1]:n,q)))continue;
        moveTo(p,'bosque-in',route);p.bosqueBay=i;return true;
      }
      return false;
    }
    // No global 18 s evacuation. Individual thresholds are stable under
    // different frame rates and vary with temperament and earlier stress.
    function outageResponse(p,dt,closing){
      const n=p.row,active=policy.outage||policy.localOutage;
      if(!inside(p)||p.state.startsWith('bosque-'))return false;
      const stress=number(p.stress,0), temper=phase(n.order+salt,97), stamp=number(p.blackoutUnease,0);
      p.blackoutUnease=clamp(stamp+(active?(.019+.016*temper+stress*.010)*dt:-.071*dt),0,1);
      if(!active&&!p.blackoutUnease)p.outageRoamed=false;
      if(p.state==='outage-roam'){
        if(closing){exitFromHere(p);return true;}
        if(follow(p,dt)){p.state='linger';p.age=0;p.wait=clock+9+phase(n.order,98)*11;}
        return true;
      }
      if(!active||!dancing(p)||closing)return false;
      const s=spots[p.slot];
      if(!s)return false;
      // Keep the wait embodied. Start with smaller steps, then scan the
      // field and fidget; restore dancing gradually when sound returns.
      n.role='wait';n.rate=0;n.energy=Math.max(.06,.64-p.blackoutUnease*.57);
      n.fidget=p.blackoutUnease;
      n.heading=boothAngle(n)
        +Math.sin(clock*(.46+.19*temper)+n.phase)*(.17+.72*p.blackoutUnease);
      if(policy.outage&&p.blackoutUnease>(.46+.48*(1-temper))&&blackout>9+temper*9&&
         people.filter(q=>q.state==='exit'&&q.row.z<14.5).length<Math.max(2,Math.ceil(people.length*.06))){
        finishDance(p,false);return true;
      }
      if(policy.outage&&services&&p.guest&&p.blackoutUnease>.24&&blackout>7+temper*15&&
         p.bladder>.74&&anyWC()&&tryService(p,true))return true;
      if(!plaza&&!p.outageRoamed&&p.blackoutUnease>.25+temper*.28&&
         people.filter(q=>q.state==='outage-roam').length<Math.max(2,Math.floor(people.length*.065))&&
         (policy.outage||!policy.bosque||temper<.52)){
        const step=phase(n.order,94)>.5?1:-1;
        const x=clamp(s.x+step*(.86+temper*.42),-64.75,-53.33);
        const path=[pt(s.x,s.aisle),pt(x,s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
        if(path.every((q,i)=>clearSegment(i?path[i-1]:n,q))){
          p.outageRoamed=true;moveTo(p,'outage-roam',path);return true;
        }
      }
      // A neighboring live deck is not a venue blackout. Allow transfer
      // requests without running the main floor's dancing branch.
      if(policy.localOutage&&policy.bosque&&openNow&&tryBosque(p))return true;
      return true;
    }

    const showKey=a=>String(a.receiptId||a.id||a.artist+':'+a.spot);
    function showTaste(p,a){
      const o=p.row.order,t=mood.traits?.(p.row.id),kind=t?.novelty??phase(o+salt,73);
      const weights={poi:17,fogo:29,perna:61,tecido:79};
      return kind*.45+.55*phase(o+salt,weights[a.artist]??53);
    }
    function watchLive(p,dt){
      if(!showActs.length)return;
      const n=p.row;
      const a=showActs.filter(a=>a.spot!=='circus'&&distance(n,a)<(a.spot==='stage'?13.0:8.0)&&showTaste(p,a)>.57)
        .sort((a,b)=>showTaste(p,b)-showTaste(p,a))[0];
      p.showNear=a?.spot||null;
      if(!a||p.resting||p.until<=clock)return;
      // Watch from the reserved dance pad; never occupy stage or PA stands.
      const angle=Math.atan2(a.x-n.x,a.z-n.z);
      n.heading+=Math.atan2(Math.sin(angle-n.heading),Math.cos(angle-n.heading))*.83;
      n.rate*=.53;n.energy*=.87;
      p.until+=dt*Math.min(.18,(a.appeal||.06)*1.55);
    }
    function tryCircus(p){
      const n=p.row,s=spots[p.slot],cap=Math.min(8,Math.ceil((policy.capacity||capacity)/11));
      if(!design.circus||!s||p.resting||clock<circusDispatch||clock<(p.circusNext||0)||p.until-clock<29||
        p.bladder>.69||p.hunger>.74||p.guest?.thirst>.69||p.stress>.68)return false;
      const a=showActs.find(a=>a.spot==='circus'&&showTaste(p,a)>.55);
      if(!a||p.circusSeen===showKey(a))return false;
      const other=people.filter(o=>o.state.startsWith('circus-'));
      if(other.length>=cap||other.filter(o=>o.state==='circus-in').length>=3)return false;
      p.circusNext=clock+7+phase(n.order+salt,29)*9;
      const ax=number(a.watchX,design.circus.x),az=number(a.watchZ,design.circus.z+2.15);
      const guests=Array.from({length:9},(_,i)=>plaza?
        design.frames.circus.at(-43.3+(i%3-1)*1.08,-7.85+3.7+Math.floor(i/3)*1.05):
        pt(ax+(i%3-1)*1.08,az+1.55+Math.floor(i/3)*1.05));
      const rank=guests.map((g,i)=>({g,i})).filter(({g,i})=>legal(g.x,g.z)&&!other.some(o=>o.circusBay===i||distance(o.row,g)<.72));
      rank.sort((u,v)=>phase(n.order+u.i*17,67)-phase(n.order+v.i*17,67));
      if(plaza){
        for(const {i,g} of rank){
          const path=plaza.path(s.leave,g);
          if(!path||path.reduce((sum,v,k)=>sum+distance(v,k?path[k-1]:s.leave),0)>p.speed*Math.min(45,p.until-clock-8))continue;
          p.circusBack=strip(returnRow(s,g));p.circusBay=i;p.circusSeen=showKey(a);
          circusDispatch=clock+1.45+phase(n.order,19)*1.5;
          moveTo(p,'circus-in',strip([...outboundRow(s),...path]));return true;
        }
        return false;
      }
      const wall=-51.68+design.offset.bar.x,right=-59+(policy.layout?.space?.width??3.02)+.60;
      const alleys=[wall-.82,wall-.47,Math.min(wall-.37,right+.76),right+.47]
        .filter(x=>x>=right-.13&&x<=wall-.32);
      for(const {g,i} of rank){
        const routes=[];
        for(const x of alleys)for(const side of [-.92,-1.55,-2.15,-2.8]){
          const meet=pt(-52.84,s.aisle),turn=pt(x,s.aisle),cross=pt(x,side);
          const near=g.z<side-.4?pt(g.x,side):pt(g.x,Math.min(-.39,g.z+.56));
          routes.push([pt(n.x,s.aisle),meet,turn,cross,near,g]);
        }
        const selected=concourse(p,n,routes,[]);
        if(!selected.length||selected.reduce((sum,v,k)=>sum+distance(v,k?selected[k-1]:n),0)>p.speed*Math.min(28,p.until-clock-8))continue;
        p.circusBack=[...selected.slice(0,-1).reverse(),pt(s.x,s.aisle),pt(s.x,s.z)];
        p.circusBay=i;p.circusSeen=showKey(a);
        circusDispatch=clock+1.45+phase(n.order,19)*1.5;
        moveTo(p,'circus-in',selected);return true;
      }
      return false;
    }
    function circusTurn(p,dt,closing){
      const n=p.row,a=showActs.find(v=>v.spot==='circus'&&showKey(v)===p.circusSeen);
      if(p.state==='circus-in'){
        if(follow(p,dt)){p.state='circus-watch';p.age=0;}
        return;
      }
      if(p.state==='circus-watch'){
        const urgent=p.guest?.thirst>.83||p.bladder>.77||p.hunger>.8;
        if(a&&!closing&&!urgent&&p.age<12+phase(n.order,17)*16&&p.until>clock){
          wait(p,Math.atan2(a.x-n.x,a.z-n.z));n.fidget=.20;
          p.until+=dt*Math.min(.30,(a.appeal||.05)*3.2);
          if(p.stress>0)p.stress=Math.max(0,p.stress-dt*.0035);
          return;
        }
        moveTo(p,'circus-out',plaza?strip(returnRow(spots[p.slot],n)):p.circusBack);
      }
      if(follow(p,dt)){
        p.circusBay=null;p.circusBack=null;p.state='linger';p.age=0;p.wait=Math.min(p.wait||clock,clock+2.4);
        if(closing||clock>=p.until)finishDance(p,false);
      }
    }

    // One admission reserves its original floor address for the entire visit.
    // A pitch is held on the walk in. New stays pay at the counter. In-flight old saves keep their original final leg.
    const campState=p=>p.state==='camp-in'||p.state==='camp-rest'||p.state==='camp-back';
    function campView(){
      const sleeping=new Set(),held=new Set();let resting=0,inbound=0,returning=0;
      for(const v of people){
        if(v.campBay!==undefined)held.add(v.campBay);
        if(v.state==='camp-rest'){sleeping.add(v.campBay);resting++;}
        else if(v.state==='camp-in')inbound++;
        else if(v.state==='camp-back')returning++;
      }
      return {sleeping:[...sleeping],resting,inbound,returning,used:held.size,tents:sleeping.size,couples:resting-sleeping.size};
    }
    function tryCamp(p){
      const c=policy.camping;
      if(!c||!camping||!plaza||!design.camping||!services||!p.guest||p.slot==null||
         p.campConsidered||p.campPaid||p.resting||p.failed||policy.outage||policy.localOutage||
         !Number.isFinite(p.admittedAt)||!Number.isFinite(p.until))return false;
      const elapsed=clock-p.admittedAt,remaining=p.until-clock;
      if(elapsed<105||remaining>140||remaining<24||clock<(p.campNext||0))return false;
      const water=services.menu(),m=mood.view(p.row.id);
      const result=CAMP.consider(p,m,water,c.fee,elapsed,phase(p.row.order+salt,141),
        {bar:barAvailable&&takesOrders('bar'),food:takesOrders('food'),wc:takesOrders('wc')&&(p.bladder<.55||anyWC())});
      // Urgent needs go to an actual service first. One more chance after
      // visiting the counter. Other refusals do not reroll on each frame.
      if(result==='urgent'&&!p.campNext&&remaining>68){p.campNext=clock+32;return false;}
      p.campConsidered=true;delete p.campNext;
      if(result!=='accept'){report('camp-decision',result);return false;}
      const reservations=people.filter(q=>q.campBay!=null);
      const mate=reservations.find(q=>CAMP.linked(p,q));
      const used=new Set(reservations.map(q=>q.campBay));
      const bay=mate?.campBay??CAMP.tents.findIndex((_,i)=>i<c.capacity&&!used.has(i)&&!CAMP.blocked(i,currentPlayer));
      if(bay<0){report('camp-decision','full');return false;}
      const s=spots[p.slot],head=CAMP.trail(plaza.exit,bay);
      const approach=plaza.path(s.leave,head[0]);
      if(!approach){report('camp-decision','blocked');return false;}
      p.campBay=bay;p.campQuote=c.fee;p.unit=null;p.basket=null;
      moveTo(p,'camp-in',strip([...outboundRow(s),...approach,...head.slice(1,4).map(q=>lane(q,2))]));
      report('camp-decision','reserved');return true;
    }
    function leaveCamp(p){
      const n=p.row,forestReturn=CAMP.backtrack(n,p.campBay);
      delete p.campBay;delete p.campQuote;delete p.campWake;
      if(n.z<15.05){exitFromHere(p);publish();return;}
      // The campsite is already outside the front fence. Join the outbound
      // footpath directly, without sending the guest back through the till.
      const head=forestReturn?[...forestReturn,pt(-55.74,25.46)]:n.z>25.55?[pt(CAMP.centre,n.z),pt(CAMP.centre,26.41),pt(-55.74,25.46)]:
        n.z>19.2?[pt(-55.72,Math.max(20.16,n.z))]:[pt(plaza.exit.x+.37,19.5)];
      const road=land.outbound.slice(forestReturn||n.z>23?3:2);
      p.unit=null;p.slot=null;p.basket=null;
      moveTo(p,'exit',strip([...head,...road].map(q=>lane(q,2))));publish();
    }
    function campTurn(p,dt,closing){
      const n=p.row,c=policy.camping;
      if(closing||!c||policy.outage||policy.localOutage||!openNow||
         clock-p.admittedAt>=790||p.state!=='camp-rest'&&p.age>90){
        leaveCamp(p);return;
      }
      if(p.state==='camp-in'){
        if(!follow(p,dt))return;
        const paidAtCounter=p.campPaid!=null;
        if(!paidAtCounter){
        const fee=p.campQuote,budget=p.guest.budgetCents;
        const mate=people.find(q=>(q.state==='camp-rest'||q.state==='camp-in'&&q.campPaid)&&q.campBay===p.campBay&&CAMP.linked(p,q));
        if(!CAMP.validFee(fee)||!Number.isSafeInteger(budget)||budget<fee*100||
           !mate&&CAMP.blocked(p.campBay,currentPlayer)){
          report('camp-decision','unpaid');leaveCamp(p);return;
        }
        const sale=camping.charge(n.id,fee,budget,p.campBay,mate?.row.id);
        if(!sale){report('camp-decision','unpaid');leaveCamp(p);return;}
        p.guest.budgetCents=budget-sale.debit;p.campPaid=fee;
        if(mate){mate.guest.budgetCents+=sale.rebate;report('camp-decision','couple');}
        delete p.campQuote;
        if(distance(n,CAMP.access.till)<.2){
          const onward=CAMP.trail(plaza.exit,p.campBay).slice(4);
          moveTo(p,'camp-in',onward.map(q=>lane(q,2)));wait(p,-Math.PI/2);publish();return;
        }
        }
        moveTo(p,'camp-rest',[]);p.campWake=clock+60+phase(n.order+salt,131)*30;
        p.resting=true;p.restUntil=p.campWake;wait(p);mood.acted(n.id);publish();return;
      }
      if(p.state==='camp-rest'){
        wait(p);
        if(clock<p.campWake)return;
        const awake=CAMP.wake(p,mood.view(n.id),services.menu(),barAvailable&&takesOrders('bar'));
        if(!awake){report('camp-decision','left');leaveCamp(p);return;}
        const foot=CAMP.trail(plaza.exit,p.campBay).slice(0,-1).reverse();
        const turn=foot.at(-1);delete p.campBay;delete p.campWake;
        p.until=Math.min(p.admittedAt+780,clock+124+phase(n.order+salt,139)*76);
        moveTo(p,'camp-back',strip([...foot.map(q=>lane(q,2)),...returnRow(spots[p.slot],turn)]));
        publish();return;
      }
      if(follow(p,dt)){
        p.state='linger';p.age=0;p.wait=clock+2;wait(p,boothAngle(n));
        report('camp-decision','returned');
      }
    }

    function update(p,dt,closing) {
      const n=p.row;
      const pending=plaza&&serviceClosed(p.unit)&&pendingService[p.state];
      if(!closing&&pending&&!serviceInProgress(p,pending)){redirectService(p,pending);return;}
      if(p.passed&&openNow&&dancing(p)&&Number.isFinite(p.until)&&p.until>clock&&policy.showAppeal>0&&!Array.isArray(policy.showActs))
        p.until+=dt*Math.min(.12,policy.showAppeal);
      if(services&&p.passed&&p.guest){initializeNeeds(p);if(openNow)needs(p,dt);}p.age+=dt;p.held=Math.max(0,p.held-dt);n.cup=p.held>0?p.product:null;
      if(bar&&p.guest&&!p.failed&&p.state!=='exit'&&openNow){
        const finishing=!!plaza&&p.state==='service'&&serviceClosed(p.unit);
        const result=bar.step(p.guest,p.resting?'rest':p.state,Math.round(dt*1000),policy,finishing);
        p.guest=result.visitor;
        if(result.abandoned)abandon(p);
      }
      n.fidget=0;p.showNear=null;
      if(campState(p)){campTurn(p,dt,closing);return;}
      if(p.state.startsWith('circus-')){circusTurn(p,dt,closing);return;}
      if(p.state.startsWith('bosque-')){bosqueTurn(p,dt,closing);return;}
      if(outageResponse(p,dt,closing))return;
      if(p.state==='arrival'){
        if(closing)goHome(p);
        else {
          const ahead=people.findLast(q=>q.row.order<n.order&&['arrival','gate','check'].includes(q.state));
          const inOrder=!plaza||!ahead||ahead.state!=='arrival'||distance(ahead.row,land.gate)<distance(n,land.gate);
          if(ahead&&inOrder&&distance(n,ahead.row)<1.08||p.route.length===1&&door.length>=7&&distance(n,p.route[0])<.27){
            wait(p,n.heading);
          }else if(follow(p,dt)){moveTo(p,'gate',[]);door.push(p);}
        }
      }else if(p.state==='gate'||p.state==='check')doorStep(p,dt,closing);
      else if(p.state==='inbound'||p.state==='afterBar'||p.state==='fromService'){
        if(closing||openNow&&Number.isFinite(p.until)&&clock>=p.until){exitFromHere(p);return;}
        if(!plaza&&design.tier>=2&&p.state==='inbound'&&insideLanding(n)&&p.route.length>=3&&
            blockedFor(p)>2.5&&clock>=(gateRetry.get(p)||0)){
          gateRetry.set(p,clock+4.5);
          const old=p.route[0],route=gatePassage(p,p.slot);
          if(route&&distance(route[0],old)>.36){
            p.route=route;p.claim=null;p.stall=0;navigation.delete(p);
          }
        }
        if(follow(p,dt)){
          const fromService=p.state==='fromService',again=p.state!=='inbound';
          p.state=again?'linger':'dance';p.age=0;
          n.heading=boothAngle(n)+.23*(phase(n.order,2)-.5);
          p.until??=clock+137;
          const original=44+phase(n.order+(p.roundTrips||0),3)*56;
          const gap=again?(services&&fromService?16+phase(n.order,4)*22:original):10+phase(n.order,4)*26;
          p.wait=clock+gap*(again?Math.min(4,Math.sqrt(policy.duration||1)):1);
        }
      }else if(dancing(p)){
        if(closing||(openNow&&p.resting&&clock>=p.restUntil)){
          p.resting=false;p.restUntil=null;
        }
        if(openNow&&!closing){
          const choice=mood.decision(n.id);
          if(choice==='leave'){mood.acted(n.id);finishDance(p,false);return;}
          if(choice==='water'&&bar&&p.guest&&p.guest.thirst>.56){
            p.resting=false;p.restUntil=null;
            p.terraWater=true;p.wait=Math.min(p.wait||clock,clock);mood.acted(n.id);
          }else if(choice==='rest'&&!p.resting){
            p.resting=true;p.restUntil=clock+25+phase(n.order,21)*35;mood.acted(n.id);
          }else if(choice==='space'&&!p.resting&&p.slot!==null&&p.until-clock>72&&
            people.filter(a=>a.state==='afterBar'&&!a.held).length<Math.max(2,people.length*.045)){
            const used=new Set(people.filter(q=>q!==p).map(q=>q.slot));
            const old=spots[p.slot], candidates=(policy.layout?.spots||site.spaces()).map(i=>({v:spots[i],i})).filter(x=>x.i!==p.slot&&!used.has(x.i)&&!site.collides(x.v.x,x.v.z,.32,policy.layout||!!policy.stage));
            const reason=mood.view(n.id)?.reason,taste=mood.traits?.(n.id)?.bass??.5;
            const power=x=>{const f=policy.fields?.[x.i];if(!f)return 0;
              const v=k=>Number.isFinite(f[k])?Math.max(0,f[k]):0;
              return Math.log1p(v('sub'))*taste+Math.log1p(v('mid')+.6*v('high'))*(1-taste);};
            const maxPower=reason==='sound'?Math.max(0,...candidates.map(power)):0;
            const score=x=>{
              const company=people.filter(q=>q!==p&&q.slot!==null&&distance(q.row,x.v)<2.6).length;
              const crowdWeight=reason==='crowd'?2.6:.55;
              const audio=reason==='sound'&&maxPower>0?2.4*power(x)/maxPower:0;
              const distanceCost=Math.abs(x.v.z-old.z)*.08+Math.abs(x.v.x-old.x)*.05;
              return company*crowdWeight-audio+distanceCost+.22*phase(n.order+x.i*17,29);
            };
            candidates.sort((a,b)=>score(a)-score(b));
            const next=candidates[0];
            if(next){
              p.slot=next.i;mood.acted(n.id);
              if(plaza){
                moveTo(p,'afterBar',strip([...outboundRow(old),...returnRow(next.v,old.leave)]));return;
              }
              moveTo(p,'afterBar',[pt(n.x,old.aisle),pt(-52.84,old.aisle),pt(-52.84,12.05),pt(-65.42,12.05),pt(-65.42,11.91),pt(-65.42,next.v.aisle),pt(next.v.x,next.v.aisle),pt(next.v.x,next.v.z)]);
              return;
            }
          }
        }
        n.role=openNow&&!p.resting?'dance':'wait';n.rate=openNow&&!p.resting?3.4+phase(n.order,6)*1.4:0;n.energy=openNow&&!p.resting?.9:.05; const expression=mood.view(n.id); if(openNow&&expression&&!p.resting){const quiet=['fadiga','tristeza','incomodo','susto'].includes(expression.mood),lively=expression.mood==='euforia';n.rate*=quiet?.58:lively?1.16:1;n.energy=quiet?.48:lively?1:.8;}
        if(openNow&&p.blackoutUnease>0){n.rate*=1-p.blackoutUnease*.56;n.energy*=1-p.blackoutUnease*.6;}
        n.heading=boothAngle(n)+.14*Math.sin(clock*.43+n.phase)+.24*(phase(n.order,2)-.5);
        if(!p.until)p.until=clock+135;
        if(closing&&plaza){
          // A short stagger keeps the cross aisle free. Everyone physically
          // leaves via the public exit, even during a simultaneous closing.
          p.departAt??=clock+phase(n.order+salt,29)*Math.min(23,people.length*.24);
          if(clock<p.departAt){wait(p,n.heading);return;}
        }
        if(closing||openNow&&clock>=p.until){finishDance(p,false);return;}
        if(!closing&&openNow&&policy.camping&&tryCamp(p))return;
        if(services&&openNow&&p.guest&&!p.resting&&p.until-clock>44&&tryService(p))return;
        if(openNow&&!closing&&policy.mainLive!==false){watchLive(p,dt);if(tryCircus(p))return;}
        if(openNow&&!closing&&tryBosque(p))return;
        if(policy.mainLive===false){n.role='wait';n.rate=0;n.energy=.11;}
        if(openNow&&clock>=p.wait&&(!services||barAvailable&&takesOrders('bar'))) {
          const w=bar&&p.guest&&bar.menu().water;
          const basket=services&&p.guest?basketFor(p,'bar'):null;
          const item=services?primary(basket):p.terraWater&&w?.stock>0&&p.guest.budgetCents>=w.cents&&p.guest.restedMs<=0?'water':bar?bar.choice(p.guest,policy):p.state==='dance'?'drink':null;
          p.terraWater=false;
          const reserved=line.length+people.filter(q=>q.state==='toBar').length;
          if(item&&(plaza?!destination(p,'bar'):reserved>=(policy.draft?6:5))){
            p.blockedOrders=(p.blockedOrders||0)+1;
            if(!p.deniedBar&&p.blockedOrders>=3){stats.missed++;p.deniedBar=true;services?.audience?.service('bar',p.row.id,false,clock);report('full',item);}
            p.wait=clock+29+phase(n.order,2)*19;
          }else if(item&&p.until-clock>22){
            p.blockedOrders=0;p.product=item;p.basket=basket;finishDance(p,true);
          }else p.wait=clock+11+phase(n.order,5)*8;
        }
      }else if(p.state==='toFood'||p.state==='toWC'){
        const wc=p.state==='toWC',q=wc?wcLine:foodLine,station=wc?'wc':'food';
        if(plaza&&closing){p.basket=null;backFrom(p,station,true);return;}
        if(closing||p.age>(plaza?45+policy.layout.lot.width*.63:43+Math.abs((wc?wcSite.x+71.8:foodSite.x+46.25)))){serviceDeparture(p,station,true);return;}
        if(follow(p,dt)){moveTo(p,wc?'wcQueue':'foodQueue',[]);p.arrived=clock;q.push(p);}
      }else if(p.state==='foodQueue'||p.state==='wcQueue'){
        waitService(p,p.state==='wcQueue'?'wc':'food',dt,closing);
      }else if(p.state==='wcUse'){
        const wasInside=wcInside(p);
        if(!follow(p,dt)){
          if(p.age>39)serviceDeparture(p,'wc',true);
          return;
        }
        if(!wasInside)publish();
        wait(p,-Math.PI*.5);p.wait+=dt;
        if(p.wait>=5.2+phase(p.row.order,89)*4.7){
          p.bladder=.04;extra.wcServed++;report('wc-used');
          serviceDeparture(p,'wc');
          publish();
        }
      }else if(p.state==='toBar'){
        if(plaza&&(closing||p.age>55+policy.layout.lot.width*.68)){
          p.basket=null;backFrom(p,'bar',closing||p.until<clock+18);return;
        }
        if(!plaza&&p.stall>9&&(design.court?distance(n,barEntry())<2.1:n.z>9.4&&n.x>land.barLane.x-1.55)){
          if(!p.deniedBar){stats.missed++;p.deniedBar=true;}report('full',p.product);
          toDance(p,true);if(!design.court)p.route.splice(0,1,pt(land.pickup.x,10.61),pt(land.pickup.x,11.91));return;
        }
        if(follow(p,dt)){
          moveTo(p,'waitBar',[]);p.arrived=clock;line.push(p);
        }
      }else if(p.state==='service'||p.state==='waitBar')barStep(p,dt,closing);
      else if(p.state==='pickup'){
        if(follow(p,dt)){
          if(!closing&&(!p.failed||!p.retry)&&p.until>clock+35){
            if(p.failed){p.retry=true;p.failed=false;}
            toDance(p,true);
          }else if(plaza)leave(p);else leave(p,design.court?courtDeparture(p):path([land.pickup.x,13.2],[-52.84,13.2]));
        }
      }else if(p.state==='exit'||p.state==='return'){
        const trail=plaza&&p.route.at(-1)?.z>43;
        const visible=currentPlayer&&distance(currentPlayer,n)<10;
        if(trail&&!visible)return 'remove';
        const end=trail?p.route.at(-1):land.outbound.at(-1);
        if(distance(n,end)>=1.32&&!follow(p,dt))return;
        if(!visible||trail)return 'remove';
        if(!plaza){wait(p);return;}
        // The player can be exploring the parking lot at dawn. A traveller
        // still in view follows the marked footpath instead of waiting at
        // the road junction and holding up everyone behind them.
        const offset=n.z>=land.outbound.at(-1).z?.49:-.49;
        moveTo(p,p.state,[[ -85.1,44],[-82.3,51],[-83.4,62],[-85.9,72],[-83.8,80],[-78.2,88]]
          .map(([x,z],i)=>lane(pt(x+offset,z+(i?0:offset*.73)),2)));
      }
    }
    let barAvailable=true;
    function attractions(layout,build){
      if(layout===quietLayout)return quietPoints;
      quietLayout=layout;
      quietPoints=(layout?.site?.items||[]).flatMap(m=>{
        if(m.id!=='circus'&&!build?.table?.[m.id]?.art)return [];
        const look=pt(m.frame.x,m.frame.z);
        // Choose a viewing point just beyond the physical footprint; never aim inside the art.
        const [x,z,w,d]=m.mass[0]||[look.x,look.z,1,1];
        const px=w*.5+1.22,pz=d*.5+1.22;
        const ring=[pt(x,z+pz),pt(x-px,z),pt(x+px,z),pt(x,z-pz)];
        if(m.id==='circus')ring.push(pt(x-1.25,z+pz),pt(x+1.25,z+pz));
        const points=ring.filter(q=>q.z<14.9&&plaza.publicStep(q.x,q.z)&&legal(q.x,q.z));
        return points.length?[{id:m.id,look,points}]:[];
      });
      return quietPoints;
    }
    function quietLoop(p,s,places){
      const at=movementClock(),n=p.row,mark=n.order+salt;
      quietReady.set(p,at+9+phase(mark+Math.floor(at/9),137)*9);
      if(!plaza){
        const dx=phase(mark,97)>.5?2.5:-2.5;
        const leg=[pt(s.x,s.aisle),pt(clamp(s.x+dx,-64.75,-53.33),s.aisle),pt(s.x,s.aisle),pt(s.x,s.z)];
        if(leg.every((v,i)=>clearSegment(i?leg[i-1]:n,v)))moveTo(p,'outage-roam',leg);
        return;
      }
      const inView=people.flatMap(q=>{const visit=quietVisit.get(q);return q.state==='outage-roam'&&visit&&visit.until!==-1?[visit]:[];});
      const candidates=places.flatMap(a=>{
        const taken=inView.filter(v=>v.id===a.id);
        if(taken.length>=3)return [];
        const free=a.points.filter(v=>taken.every(g=>distance(v,g.at)>1.13));
        if(!free.length)return [];
        const nearest=free.reduce((best,v)=>distance(v,n)<distance(best,n)?v:best);
        return [{a,nearest,distance:distance(nearest,n)}];
      }).sort((a,b)=>a.distance-b.distance).slice(0,2);
      const foot=plaza.onFloor(n)?outboundRow(s):[],from=foot.at(-1)||n;
      // One small physical round about an aisle if there is no reachable show/art.
      for(const [dx,dz] of [[-.52,2.8],[-1.05,-2.25],[-1.7,1.45],[1.1,3.5]]){
        const q=pt(from.x+dx,from.z+dz);
        if(q.z<14.9&&plaza.publicStep(q.x,q.z)&&legal(q.x,q.z))candidates.push({nearest:q});
      }
      for(const {a,nearest} of candidates){
        const go=plaza.path(from,nearest);
        if(!go?.length)continue;
        const back=returnRow(s,nearest),path=strip([...foot,...go,...back]);
        if(path.length<2||path.length>120)continue;
        if(a)quietVisit.set(p,{id:a.id,at:nearest,look:a.look,until:null});
        moveTo(p,'outage-roam',path);return;
      }
    }
    function quietGuest(p,step,places){
      const n=p.row,at=movementClock();
      if(p.state==='exit'||p.state==='return')return update(p,step,false);
      if(!p.passed){goHome(p);return;} // No unpaid person crosses the gate in silence.
      n.fidget=0;
      if(p.state==='camp-rest')return;
      // Preserve work already in progress, but release waiting visitors without any failure/debit.
      const pending=pendingService[p.state];
      if(p.state==='service'||p.state==='wcUse'||pending&&serviceInProgress(p,pending)){wait(p,n.heading);return;}
      if(pending){
        drop(queueFor(pending),p);p.basket=null;p.product=null;p.blackoutBarWait=0;
        if(p.guest?.waitedMs)p.guest={...p.guest,waitedMs:0};
        if(plaza)backFrom(p,pending);else toDance(p,true);
        return;
      }
      if(p.state==='camp-in'){wait(p,n.heading);return;} // Preserve the unpaid camp reservation and its final leg.
      if(p.state==='camp-back'){
        if(follow(p,step)){p.state='linger';p.age=0;}
        return;
      }
      if(p.state==='pickup'||p.state==='inbound'||p.state==='afterBar'||p.state==='fromService'){
        if(follow(p,step)){
          if(p.state==='pickup'){if(plaza)backFrom(p,'bar');else toDance(p,true);}
          else {p.state='linger';p.age=0;p.until??=clock+137;}
        }
        return;
      }
      if(p.state.startsWith('circus-')){
        if(p.state==='circus-in'&&follow(p,step)){p.state='circus-watch';p.age=0;}
        if(p.state==='circus-watch'){
          const end=quietReady.get(p)??at+8+phase(n.order,31)*5;
          quietReady.set(p,end);
          if(at>=end)moveTo(p,'circus-out',plaza?strip(returnRow(spots[p.slot],n)):p.circusBack);
          else wait(p,n.heading);
        }
        if(p.state==='circus-out'&&follow(p,step)){p.state='linger';p.age=0;p.circusBay=null;p.circusBack=null;}
        return;
      }
      if(p.state.startsWith('bosque-')){bosqueTurn(p,step,false);return;}
      if(p.state==='outage-roam'){
        const aim=quietVisit.get(p);
        if(aim&&aim.until!==-1&&distance(n,aim.at)<.48){
          aim.until??=at+6+phase(n.order,77)*5;
          if(at<aim.until){wait(p,Math.atan2(aim.look.x-n.x,aim.look.z-n.z));n.fidget=.18;return;}
          aim.until=-1;
        }
        if(follow(p,step)){p.state='linger';p.age=0;quietVisit.delete(p);}
        return;
      }
      wait(p,n.heading);
      const s=spots[p.slot];
      if(s&&dancing(p)&&at>=quietPlanAfter&&at>=(quietReady.get(p)||0)&&
         people.filter(q=>q.state==='outage-roam').length<Math.max(2,Math.ceil(people.length*.28))){
        quietPlanAfter=at+.34;quietLoop(p,s,places);
      }
    }
    function quietTick(dt,{layout,build}={}){
      const step=clamp(number(dt,0),0,.12);
      if(!step)return;
      if(!quietMode)quietPlanAfter=0;
      quietMode=true;quietElapsed+=step;clearing=false;openNow=false;barAvailable=false;
      currentPlayer=player();policy={layout,mainLive:false};relocate(layout);
      alert='';jammed=false;spawnBlocked=false;navigationBudget=0;navigationTicket=null;
      const places=plaza?attractions(layout,build):[];
      // Keep circulation visible without touching the visit/economy clock or emitting mood/sales.
      for(let k=0;k<people.length;){
        if(quietGuest(people[k],step,places)==='remove'){people.splice(k,1);publish();}
        else k++;
      }
    }
    function tick(dt,{open=false,barOpen=open,interval=12,conditions={},closed=false}={}){
      const step=clamp(number(dt,0),0,.12);
      if(!step)return;
      if(!open&&!closed&&!conditions.outage&&!conditions.localOutage)return;
      quietMode=false;clock+=step;navigationBudget=0;navigationTicket=null;currentPlayer=player();barAvailable=barOpen;openNow=services?open:open&&barOpen;
      // Round-robin tickets stop low IDs monopolising rare bounded replans.
      // At most one search every 0.2 simulated seconds across the crowd.
      if(!conditions.layout?.nav&&clock>=navigationAfter&&people.length){
        for(let j=0;j<people.length;j++){
          const i=(navigationCursor+j)%people.length,p=people[i];
          if(p.route.length&&!navigation.has(p)&&blockedFor(p)>6&&clock>=(replanAfter.get(p)||0)&&
            !['gate','check','waitBar','service','foodQueue','wcQueue'].includes(p.state)){
            navigationTicket=p;navigationBudget=1;navigationCursor=(i+1)%people.length;
            navigationAfter=clock+.2;break;
          }
        }
      }
      policy=conditions;relocate(policy.layout);jammed=false;alert='';
      if(plaza)barAvailable=barAvailable&&!!design.services.bar.length;
      showActs=openNow&&!policy.outage&&Array.isArray(policy.showActs)?policy.showActs.filter(a=>a&&['circus','stage','pa'].includes(a.spot)&&Number.isFinite(a.x)&&Number.isFinite(a.z)).slice(0,6):[];
      mood.step(step,people,{open:openNow,groove:policy.mainLive===false?0:policy.groove,heat:policy.heat,canopy:policy.canopy,fields:policy.fields,available:policy.layout?.spots,shaded:policy.layout?.shadeAt||site.shaded,outage:!!policy.outage});
      blackout=policy.outage?blackout+step:0;
      // A driver can be held indefinitely by the player on the road. After
      // 45 s without a drop in a requested break, cancel only unissued seats.
      // Cars still follow traffic rules. Late events have no reservation and
      // cannot create a visitor or a ticket after the next opening.
      if(open&&closed&&policy.intermission&&rides.size){
        intervalWait+=step;
        if(intervalWait>=45){rides.clear();intervalWait=0;}
      }else if(!closed||!policy.intermission||!rides.size)intervalWait=0;
      if(open&&(!closed||policy.intermission))disembark();
      if(open&&!closed&&!policy.hold)schedule(step,interval);
      if(open&&policy.bass&&policy.subs)stats.bassMs+=Math.round(step*1000);
      doorRush=Math.max(0,doorRush-step);pourRush=Math.max(0,pourRush-step);
      clearing=closed;
      const closing=closed;
      for(let k=0;k<people.length;){
        if(update(people[k],step,closing)==='remove'){people.splice(k,1);publish();}
        else k++;
      }
      jamTime=jammed?jamTime+step:Math.max(0,jamTime-step*1.2);
      sampleAudience();
    }
    const visitStations={
      toBar:'bar',waitBar:'bar',service:'bar',toFood:'food',foodQueue:'food',
      toWC:'wc',wcQueue:'wc',wcUse:'wc'
    };
    let audienceAfter=0;
    function sampleAudience(){
      if(!services?.audience||clock<audienceAfter)return;
      audienceAfter=clock+.6;
      const subjects=[];
      for(const p of people){
        if(campState(p)||!inside(p)||!p.guest||p.state==='exit'||p.state==='return')continue;
        const secondary=p.state==='bosque-dance';
        const station=visitStations[p.state]||null, queued=['waitBar','service','foodQueue','wcQueue'].includes(p.state);
        subjects.push({id:p.row.id,floor:dancing(p)||p.state==='outage-roam',
          field:secondary?policy.bosqueFields?.[p.bosqueBay]:policy.fields?.[p.slot],
          groove:secondary?0:policy.groove||0,
          outage:!!policy.outage||(!secondary&&policy.mainLive===false),
          station,unit:p.unit||station,queued,servingWC:wcInside(p),
          wait:queued?Math.max(0,clock-p.arrived):0,
          patience:Math.max(10,number(p.guest.patienceMs,21000)*.001),
          bar:number(p.guest.thirst,0),food:number(p.hunger,0),wc:number(p.bladder,0)});
      }
      services.audience.step(clock,subjects,{menu:services.menu(),bar:openNow&&barAvailable,food:openNow&&(!plaza||!!design.services.food.length),
        // A manual shop closure is not a sanitation failure. Long waits in the new queue still count.
        wc:plaza?design.services.wc.some(u=>sanitaryWC(u.id)):sanitaryWC('wc'),wcOpen:sanitaryWC,crowd:subjects.length,
        unitSeconds:(station,id)=>station==='bar'?barSeconds(id):station==='food'?foodSeconds(id):8,
        serviceSeconds:{bar:barSeconds('bar'),food:foodSeconds('food'),wc:8}});
    }
    function audience(){return services?.audience?.view(clock,services.menu());}
    function summary(){
      let mainActive=0,bosqueActive=0;
      for(const p of people){
        const n=p.row;
        if(!p.passed||p.resting||n.role!=='dance'||!Number.isFinite(n.rate)||n.rate<=0)continue;
        if(p.state==='dance'||p.state==='linger')mainActive++;
        else if(p.state==='bosque-dance')bosqueActive++;
      }
      const front=line[0],enter=door[0],byUnit={};
      const mkBays=id=>Array.from({length:toiletCapacity(id)},()=> 'free');
      const read=(type,id,q)=>{
        const head=q[0],wait=q.reduce((max,p)=>Math.max(max,clock-p.arrived),0);
        const preparing=!!head&&serviceInProgress(head,type);
        const waitingOnly=q.length-Number(preparing),oldestQueue=preparing?q.slice(1).reduce((m,p)=>Math.max(m,clock-p.arrived),0):wait;
        return {waiting:quietMode?waitingOnly:q.length,oldestWait:quietMode?oldestQueue:wait,waitingOnly,oldestQueue,serving:head?.state==='service',preparing,head:head?.product,
          ...(type==='bar'?{barProgress:clamp((head?.wait||0)/barSeconds(id),0,1),rush:pourRush>0&&pourUnit===id}:{}),
          ...(type==='wc'?{wcBays:mkBays(id),wcOccupied:0,wcActive:0}:{})};
      };
      for(const [type,q] of [['bar',line],['food',foodLine],['wc',wcLine]]){
        if(plaza){
          const units=design.services[type],lists=Object.fromEntries(units.map(u=>[u.id,[]]));
          for(const p of q)if(lists[p.unit])lists[p.unit].push(p);
          for(const u of units)byUnit[u.id]=read(type,u.id,lists[u.id]);
        }else byUnit[type]=read(type,type,q);
      }
      for(const b of Object.values(byUnit))b.finishing=Number(b.preparing);
      for(const p of people)if(p.state==='pickup'){
        const bar=byUnit[p.unit||'bar'];if(bar)bar.finishing++;
      }
      let wcOccupied=0,wcActive=0;
      for(const p of people)if(p.state==='wcUse'){
        const active=wcInside(p),record=byUnit[p.unit||'wc'];
        wcOccupied++;if(active)wcActive++;
        if(record){record.wcOccupied++;if(active)record.wcActive++;
          // A pre-patch visitor already in the second cabin may finish normally.
          record.wcBays[p.wcBay]=active?'occupied':'entering';record.finishing++;}
      }
      const wcBays=byUnit.wc?.wcBays||mkBays('wc'),waiting=q=>quietMode?q.filter(p=>!serviceInProgress(p,q===line?'bar':'food')).length:q.length;
      let approach=null;
      if(plaza&&!stats.admitted&&!door.length){
        const transit=inTransit();
        let metres=Infinity;
        for(const p of people)if(p.state==='arrival'){
          let d=0,at=p.row;
          for(const next of p.route){d+=distance(at,next);at=next;}
          metres=Math.min(metres,d+distance(at,land.gate));
        }
        approach={transit,metres:Number.isFinite(metres)?Math.ceil(metres):null};
      }
      return {...(design.camping?{camping:campView()}:{}),present:people.length,inTransit:inTransit(),waiting:waiting(line),road:people.filter(p=>p.state==='arrival').length,approach,
        gate:door.length,mainActive,bosqueActive,dancing:people.filter(dancing).length,bosqueDancing:people.filter(p=>p.state==='bosque-dance').length,
        circusAudience:people.filter(p=>p.state==='circus-watch').length,
        showAudience:{circus:people.filter(p=>p.state==='circus-watch').length,stage:people.filter(p=>p.showNear==='stage').length,pa:people.filter(p=>p.showNear==='pa').length},
        admittedInside:people.filter(inside).length,
        occupied:people.filter(p=>p.slot!==null).length,
        head:front?.product||null,serving:front?.state==='service',quote:enter?.price??null,
        doorReady:enter?.state==='check',barWait:front?Math.max(0,clock-front.arrived):0,
        barProgress:clamp((front?.wait||0)/barSeconds(front?.unit||'bar'),0,1),
        gateProgress:clamp((enter?.wait||0)/(policy.gateSeconds||4),0,1),
        foodQueue:waiting(foodLine),toiletQueue:wcLine.length,
        services:{...extra,foodWaiting:waiting(foodLine),wcWaiting:wcLine.length,
          wcOccupied,wcActive,wcBays,byUnit},
        alert,jammed,jamTime,spawnBlocked,doorRush,pourRush,flowYields,apronRescues,stats:{...stats}};
    }
    function assist(id,selected=null){
      if(!openNow||services&&id==='bar'&&!barAvailable)return false;
      if(id==='gate'&&door[0]?.state==='check'&&!doorRush){doorRush=3.8;return true;}
      const unit=selected||'bar',h=plaza?line.find(p=>p.unit===unit):line[0];
      if(id==='bar'&&h?.state==='service'&&!pourRush&&(h.basket||bar?.menu()[h.product]?.stock)){pourUnit=unit;pourRush=3.6;return true;}
      return false;
    }
    function snapshot(){
      return people.map(({row:n,state,product,slot,held,passed,age,stall,route,unit,admittedAt,roundTrips,hunger,bladder,stress,foodRounds})=>({
        id:n.id,state,...(unit?{unit}:{}),visit:admittedAt===undefined?null:clock-admittedAt,servings:roundTrips||0,x:n.x,z:n.z,role:n.role,product,slot,held,passed,age,stall,hunger,bladder,stress,foodRounds,target:route[0]?{...route[0]}:null}));
    }
    function exportState(){
      return {version:1,siteTier:design.tier,...(pisteZ?{pisteLayout:1}:{}),barLayout:oldCourtSave?resume.barLayout:design.court?'court1':'legacy',serial,clock,next,batch,blackout,mood:mood.exportState(),stats:{...stats},
                door:door.map(p=>p.row.id),line:line.map(p=>p.row.id),
        foodLine:foodLine.map(p=>p.row.id),wcLine:wcLine.map(p=>p.row.id),extra:{...extra},
        people:people.map(({row:n,...p})=>({...p,route:p.route.map(q=>({...q})),guest:p.guest?{...p.guest}:null,
          row:{id:n.id,x:n.x,z:n.z,order:n.order,heading:n.heading}}))};
    }
    function restore(a){
      const check=ok=>{if(!ok)throw Error('Fila salva inconsistente. O perfil foi preservado.');};
      const valid=pos=>Number.isFinite(pos?.x)&&Number.isFinite(pos?.z)&&pos.x>=-108&&pos.x<=-18&&pos.z>=(plaza?-49:-36)&&pos.z<=43;
      const onTrail=q=>plaza&&Number.isFinite(q?.x)&&Number.isFinite(q?.z)&&q.x>=-94&&q.x<=-72&&q.z>43&&q.z<=90;
      check(a?.version===1&&Array.isArray(a.people)&&a.people.length<=178&&Array.isArray(a.door)&&Array.isArray(a.line));
      check([a.serial,a.clock,a.next,a.batch,a.blackout].every(Number.isFinite)&&a.clock>=0&&a.serial>=0);
      serial=a.serial;clock=a.clock;next=a.next;batch=a.batch;blackout=a.blackout;
      // At sunrise the previous guests still walk out. Their service counts
      // and lost sales already belong to the signed-off night.
      for(const k in stats){const v=a.stats?.[k]??(['quoted','declined','gateWalkouts','w5','w15','w35','wMore'].includes(k)?0:NaN);check(Number.isFinite(v)&&v>=0);if(!departuresOnly)stats[k]=v;}
      for(const k in extra){const v=a.extra?.[k]??0;check(Number.isSafeInteger(v)&&v>=0);if(!departuresOnly)extra[k]=v;}
      const seen=new Map(),seats=new Set(),bays=new Set(),bosque=new Set(),campBays=new Map();
      for(const p of a.people){
        const n=p.row;
        // Only redirect saved routes whose endpoint is the former door for this bay.
        const t=CAMP.tents[p.campBay],side=p.campBay%2?1:-1;
        if(t&&Array.isArray(p.route)){
          const old={x:CAMP.centre+.69*side,z:28.28+2.23*Math.floor(p.campBay/2)};
          if(p.state==='camp-rest'&&distance(n,old)<.06){n.x=t.door.x;n.z=t.door.z;n.y=heightAt(n.x,n.z);}
          if(p.state==='camp-in'&&p.route.length&&distance(p.route.at(-1),old)<.04){
            if(p.campPaid!=null){n.x=CAMP.access.till.x;n.z=CAMP.access.till.z;n.y=heightAt(n.x,n.z);p.route=CAMP.trail(plaza.exit,p.campBay).slice(4).map(q=>lane(q,2));}
            else{const last=p.route.findIndex(q=>distance(q,CAMP.access.till)<.1);if(last>=0)p.route=p.route.slice(0,last+1);else{n.x=CAMP.access.till.x;n.z=CAMP.access.till.z;n.y=heightAt(n.x,n.z);p.route=[lane(CAMP.access.till,2)];}}
          }
        }
        const position=(p.state==='exit'||p.state==='return')?q=>valid(q)||onTrail(q):valid;
        check(position(n)&&n.id&&!seen.has(n.id)&&states.has(p.state)&&Array.isArray(p.route)&&p.route.length<=(plaza?256:20)&&p.route.every(position));
        const v=visitor(n.id);
        check(v&&v.paid===p.passed&&v.quoted===p.price&&Array.isArray(p.route)&&p.speed>=1&&p.speed<2&&Number.isFinite(n.heading));
        check(!p.passed||!bar||p.guest?.id===n.id&&p.guest.servings===(v.rounds??(v.served?1:0)));
        if(campState(p)||p.campPaid!==undefined||v.campFee!==undefined||p.campBay!==undefined||p.campQuote!==undefined||p.campWake!==undefined){
          check(!!camping&&!!design.camping&&!!plaza&&p.passed&&p.guest&&p.campConsidered===true&&
            p.campPaid===v.campFee&&Number.isFinite(p.admittedAt)&&p.admittedAt<=clock&&Number.isFinite(p.until));
          if(v.campShared!==undefined)check(p.campMate===v.campShared);
          if(p.campPaid!==undefined)check(CAMP.validFee(p.campPaid)&&p.guest.budgetCents===v.campBalance);
          if(campState(p))check(p.slot!==null&&Number.isFinite(p.age)&&p.age>=0&&p.age<=91&&clock-p.admittedAt<791);
          if(p.state==='camp-in'||p.state==='camp-rest'){
            const t=CAMP.tents[p.campBay];
            check(Number.isSafeInteger(p.campBay)&&!!t);
            const first=campBays.get(p.campBay);
            if(first){check(CAMP.linked(p,first));
              if(p.campPaid&&first.campPaid)check(v.campShared===first.row.id&&visitor(first.row.id).campShared===n.id);
            }else campBays.set(p.campBay,p);
            if(p.state==='camp-in')check(p.route.length>0&&p.campWake===undefined&&(p.campPaid?
              v.campPitch===p.campBay&&p.campQuote===undefined&&distance(p.route.at(-1),t.door)<.04:
              (distance(p.route.at(-1),t.door)<.04||distance(p.route.at(-1),CAMP.access.till)<.04)&&CAMP.validFee(p.campQuote)&&p.guest.budgetCents>=p.campQuote*100));
            else check(v.campPitch===p.campBay&&!p.route.length&&distance(n,t.door)<.06&&p.campPaid&&p.campQuote===undefined&&
              Number.isFinite(p.campWake)&&p.campWake>=clock&&p.campWake-clock<=90.01&&p.restUntil===p.campWake&&p.resting===true);
          }else check(p.campBay===undefined&&p.campWake===undefined&&p.campQuote===undefined&&
             (p.state!=='camp-back'||p.campPaid&&p.route.length>0));
        }
        if(p.slot!==null){check(Number.isInteger(p.slot)&&spots[p.slot]&&!seats.has(p.slot));seats.add(p.slot);}
        for(const k of ['hunger','bladder','stress','blackoutUnease'])if(p[k]!==undefined)check(Number.isFinite(p[k])&&p[k]>=0&&p[k]<=1);
        for(const k of ['tryAfter','foodAfter','comfortLoss','impulses'])if(p[k]!==undefined)check(Number.isFinite(p[k])&&p[k]>=0);
        if(p.foodRounds!==undefined)check(Number.isSafeInteger(p.foodRounds)&&p.foodRounds===(v.foodRounds||0));
        if(p.state.startsWith('bosque-')){check(a.siteTier>=3&&p.slot!==null&&Number.isSafeInteger(p.bosqueBay)&&p.bosqueBay>=0&&p.bosqueBay<24&&!bosque.has(p.bosqueBay));bosque.add(p.bosqueBay);}
        if(p.state.startsWith('circus-')){
          check(a.siteTier>=2&&p.slot!==null&&Number.isInteger(p.circusBay)&&p.circusBay>=0&&p.circusBay<9&&
            typeof p.circusSeen==='string'&&p.circusSeen.length<100&&Array.isArray(p.circusBack)&&p.circusBack.length>0&&p.circusBack.length<=(plaza?256:12)&&p.circusBack.every(valid));
        }
        if(p.state==='wcUse'){
          check(Number.isInteger(p.wcBay)&&p.wcBay>=0&&p.wcBay<wcSite.max&&!bays.has(wcNumber(p)));bays.add(wcNumber(p));
        }
        if(p.basket!=null){
          const b=p.basket,keys=Object.keys(b), food=['toFood','foodQueue'].includes(p.state),
            validKeys=food?['meal','veggie']:['water','drink','isotonic'];
          check(typeof b==='object'&&!Array.isArray(b)&&keys.length>0&&keys.every(k=>validKeys.includes(k)&&
            Number.isInteger(b[k])&&b[k]>0)&&keys.reduce((n,k)=>n+b[k],0)<=(food?2:4));
        }
        const row=buildRow(n.id,n.order,n.x,n.z);
        row.heading=n.heading;row.role=dancing(p)?'dance':'wait';
        const agent={...p,row,route:p.route.slice()};
        if(plaza){
          const type=visitStations[p.state]||(p.state==='pickup'?'bar':null);
          if(type)check(!!byUnit(p,type));
          if(p.slot!==null)check(plaza.spots.includes(p.slot));
        }else if(agent.state==='inbound'){
          // An old intermediate QA snapshot may contain the obstructed
          // upper track. Preserve progress, remap only its two entry points.
          agent.route=agent.route.map(q=>(q.x===-63.12||q.x===-65.42)&&q.z>13.86&&q.z<14.04?pt(q.x,13.70):q);
        }
        if(!(agent.resting===true&&Number.isFinite(agent.restUntil)&&(dancing(agent)||agent.state==='camp-rest'))){
          agent.resting=false;agent.restUntil=null;
        }
        seen.set(n.id,agent);people.push(agent);
      }
      for(const p of people)if(p.campMate!==undefined){
        const mate=seen.get(p.campMate);
        check(!!camping&&!!design.camping&&typeof p.campMate==='string'&&p.campMate.length>0&&
          p.campMate.length<=120&&p.row.id!==p.campMate&&(!mate||CAMP.linked(p,mate)));
      }
      for(const [source,q,types] of [[a.door,door,['gate','check']],[a.line,line,['waitBar','service']],[a.foodLine||[],foodLine,['foodQueue']],[a.wcLine||[],wcLine,['wcQueue']]]){
        for(const id of source){const p=seen.get(id);check(p&&types.includes(p.state)&&!q.includes(p));q.push(p);}
        check(people.filter(p=>types.includes(p.state)).length===q.length);
      }
      publish();
    }
    if(resume)restore(resume);
    function talkTarget(player,clearPath=()=>true,reachScale=1){
      if(!player)return null;
      const p=people.filter(q=>inside(q)&&!campState(q)&&!wcInside(q)&&!['exit','return'].includes(q.state)&&distance(q.row,player)<1.7*reachScale&&clearPath(q.row)).sort((a,b)=>distance(a.row,player)-distance(b.row,player))[0];
      if(!p)return null;
      const zone=p.resting?'respiro':p.state==='dance'||p.state==='bosque-dance'?'pista':['toBar','waitBar','service','pickup'].includes(p.state)?'bar':undefined;
      return {id:p.row.id,label:'Conversar',order:p.row.order,zone};
    }
    function speak(id){if(!people.some(p=>p.row.id===id&&!wcInside(p)))return null;return mood.talk(id);}
    function moodView(){return people.map(p=>mood.view(p.row.id)).filter(Boolean);}
    // Sampling uses the same physical dance footprints as navigation, never the animation name.
    function tranceFloor(p){
      if(!openNow||policy.outage||policy.intermission||p.resting||p.state==='exit'||p.state==='return')return '';
      const n=p.row;
      if(policy.bosque>0&&(design.grove||!plaza)){
        const q=design.frames.bosque?.local(n.x,n.z)||n;
        if(Math.abs(q.x+33.5)<3.07&&Math.abs(q.z+16.75)<3.555)return 'bosque';
      }
      if(policy.mainLive===false||policy.localOutage)return '';
      if(plaza)return plaza.onFloor(n)?'main':'';
      const tier=design.tier,top=2.39+pisteZ-(tier>=3?5.12:tier>=2?2.56:0);
      return Math.abs(n.x+59.055)<6.385&&n.z>top-1.52&&n.z<10.07+pisteZ+1.52?'main':'';
    }
    function reactionView(){
      const eligible=[];
      for(const p of people){
        const event=reactionHistory.get(p),exiting=p.state==='exit'||p.state==='return';
        const stockMissAt=event?.stockMissAt??null;
        if(p.state==='camp-rest'||!p.passed||wcInside(p)||exiting&&!(Number.isFinite(stockMissAt)&&clock-stockMissAt<3.2))continue;
        const id=p.row.id,emotion=exiting?null:mood.view(id);
        eligible.push({id,mood:emotion?.mood??'',reason:emotion?.reason??'',state:p.state,resting:p.resting===true,tranceFloor:tranceFloor(p),
          frustrationAt:exiting?null:event?.frustrationAt??null,fulfilledAt:exiting?null:event?.fulfilledAt??null,stockMissAt});
      }
      return {time:clock,people:eligible};
    }
    function mainAudience(){
      let n=0;
      for(const p of people)if(!campState(p)&&inside(p)&&p.state!=='exit'&&!p.state.startsWith('bosque')&&p.state!=='circus-watch')n++;
      return n;
    }
    return Object.freeze({tick,quietTick,parkingDrop,get quiet(){return quietMode;},get clear(){return !people.length&&!rides.size&&!disembarking.length;},summary,mainAudience,audience,assist,closeServiceUnit,snapshot,peopleProvider:()=>rows,exportState,relocate,get landmarks(){return land;},talkTarget,speak,moodView,reactionView});
  }
  return Object.freeze({create,landmarks:land});
});
