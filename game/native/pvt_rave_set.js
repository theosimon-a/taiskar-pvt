/* Physical set built once per equipment configuration. Coordinates match pvt_rave_site. */
(function(root){
  'use strict';
  const M=root.PVT_RAVE_MESH,S=root.PVT_RAVE_SITE;
  const {add,mix,tint,TAU}=M;

  // Only the visuals live here. Admissions, prices and timing remain the existing gate's.
  const doorX=-63.79,doorR=-62.30,doorZ=15.34;
  function gateKit(b,floor,s,moving){
    const {box,rod,lathe,face}=b, mode=s.fast?2:s.check?1:0, z=doorZ;
    const metal='4d5a5b',black='283332',edge='929d95',brass='b68b57',nut='808b82',wood='826348';
    const fx=doorX,rx=doorR, g=floor(fx,z),hRight=floor(rx,z);
    // Shoes sit on the actual terrain even on alternate placements. Bodies and
    // bearings use the same local datum in the static and the moving batch.
    const body=(x,h,sign,wide,deep,height)=>{
      box(x,h-.035,z,wide+.064,.082,deep+.052,black,15);
      for(const i of [-1,1])for(const j of [-1,1]){
        const p=[x+i*(wide/2-.014),h+.047,z+j*(deep/2-.016)];
        rod(p,[p[0],p[1]+.014,p[2]],.018,nut,15,6);
      }
      // A folded shell with narrow bevelled corners and a stepped service cover.
      const ring=(y,w,d)=>{const u=w/2,v=d/2,k=Math.min(.054,w*.14);
        return [[-u+k,v],[u-k,v],[u,v-k],[u,-v+k],[u-k,-v],[-u+k,-v],[-u,-v+k],[-u,v-k]].map(([a,c])=>[x+a,h+y,z+c]);};
      const hull=(a,c)=>{for(let j=0;j<8;j++){const i=(j+1)%8;face(a[j],a[i],c[i],c[j],j%2?edge:M.tint(metal,[1,.86,.69,.8][j/2]),15);}};
      const neck=ring(.08,wide*.75,deep*.70),waist=ring(.18,wide,deep),upper=ring(height-.042,wide,deep), lid=ring(height,wide-.034,deep-.045);
      hull(neck,waist);hull(waist,upper);hull(upper,lid);
      face(lid[0],lid[1],lid[4],lid[5],black,15);
      for(const [a,c,d,e] of [[1,2,3,4],[5,6,7,0]])face(lid[a],lid[c],lid[d],lid[e],black,15);
      box(x+sign*(wide/2+.002),h+.20,z,.007,height-.36,deep*.58,'344340',15);
      for(const j of [-1,1])for(const dy of [.22,height-.20]){
        const px=x+sign*(wide/2+.006),zz=z+j*deep*.24;
        rod([px,h+dy,zz],[px+sign*.006,h+dy,zz],.011,nut,15,6);
      }
    };
    const pin=(x,h,y0,y1,r,col=metal)=>rod([x,h+y0,z],[x,h+y1,z],r,col,15,14);
    const pivotX=fx+.115, catchX=rx-.098, span=catchX-pivotX-.025;
    const rotor=[fx+.175,g+.955,z];
    const axis=[Math.SQRT1_2,-Math.SQRT1_2,0],collet=(p,l)=>M.add(p,axis,l);
    const ms=Math.max(0,Number.isFinite(s.admitAgeMs)?s.admitAgeMs:1e6);
    const smooth=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
    const opened=smooth(ms/130)*(1-smooth((ms-820)/330));
    const active=s.run&&!s.closed,pass=ms<1080;
    if(!moving){
      // End the existing wristband-return rail with a single supported receiver.
      // Its shoe occupies the original short rail segment; keep the passage clear.
      const ax=-62.18,az=15.71,ay=floor(ax,az);
      box(ax,ay-.023,az,.124,.069,.189,black,15);
      box(ax,ay+.044,az,.065,.74,.078,metal,15);
      box(ax,ay+.777,az,.074,.031,.086,brass,15);
      if(mode!==2)rod([ax,ay+.724,az],[rx,hRight+.724,z+.02],.022,metal,15,10);
      if(mode===1){
        box(rx,hRight-.028,z,.133,.082,.15,black,15);
        box(rx,hRight+.050,z,.085,.737,.099,metal,15);
        box(rx,hRight+.786,z,.095,.025,.11,brass,15);
      }
      if(mode===0){
        for(const [x,h] of [[fx,g],[rx,hRight]]){
          lathe([x,h,z],[[-.025,0],[-.025,.153],[.038,.153],[.057,.096]],black,15,14);
          box(x,h+.048,z,.126,.95,.125,wood,4);
          box(x,h+.977,z,.138,.035,.139,black,15);
          box(x,h+.20,z,.132,.074,.131,metal,15);
        }
        for(const h of [.48,.87]){
          rod([fx,g+h,z],[pivotX,g+h,z],.033,black,15,10);
          pin(pivotX,g,h-.064,h+.064,.039,brass);
        }
        box(catchX+.034,hRight+.795,z,.122,.106,.13,black,15);
      }else if(mode===1){
        body(fx,g,1,.295,.64,1.04);
        const a=collet(rotor,-.114);
        rod(a,collet(rotor,.012),.143,black,15,20);
        rod(collet(rotor,.012),collet(rotor,.055),.123,edge,15,20,.107);
        // Separate reader facing the wrist. Only the tiny status lens is emissive.
        box(fx,g+1.041,z+.10,.214,.034,.292,'1e2b2b',15);
        box(fx,g+1.076,z+.096,.170,.009,.213,'344948',16);
        for(const dy of [-.041,0,.041])box(fx,g+1.086,z+.09+dy,.086-Math.abs(dy)*.65,.003,.007,'b6bdb0',15);
      }else{
        for(const [x,h,dir] of [[fx,g,1],[rx,hRight,-1]]){
          body(x,h,dir,.238,.79,1.04);
          box(x,h+1.041,z+.167,.158,.014,.238,'2a4240',16);
          for(const tz of [-.206,.2]){
            const sx=x+dir*.119;
            rod([sx,h+.78,z+tz],[sx+dir*.008,h+.78,z+tz],.030,'15282c',15,12);
          }
          const hinge=x+dir*.144;
          for(const y of [.43,.82]){
            box(x+dir*.119,h+y-.04,z,.071,.091,.104,metal,15);
            pin(hinge,h,y-.045,y+.045,.035,edge);
          }
        }
      }
      return;
    }
    if(mode===0){
      const cs=Math.cos(opened*1.48),sn=Math.sin(opened*1.48);
      const p=(d,y,t=0)=>[pivotX+cs*d+sn*t,g+y,z-sn*d+cs*t];
      for(const dy of [.49,.874]){
        rod(p(0,dy),p(span-.04,dy),.024,metal,15,12);
        rod(p(.01,dy-.035),p(.01,dy+.035),.043,edge,15,12);
      }
      rod(p(span-.041,.49),p(span-.041,.874),.023,metal,15,12);
      rod(p(.008,.493),p(span-.05,.861),.014,black,15,8);
      const a=.078,c=span-.095,lo=.66,hi=.789,k=.017;
      for(const q of [[p(a,lo,k),p(c,lo,k),p(c,hi,k),p(a,hi,k)],
        [p(c,lo,-k),p(a,lo,-k),p(a,hi,-k),p(c,hi,-k)],
        [p(a,hi,k),p(c,hi,k),p(c,hi,-k),p(a,hi,-k)],
        [p(a,lo,-k),p(c,lo,-k),p(c,lo,k),p(a,lo,k)]])face(...q,wood,4);
      for(const d of [a+.06,c-.06])rod(p(d,.725,-.022),p(d,.725,.022),.014,brass,15,8);
    }else if(mode===1){
      // Tilt the hub by 45 degrees. In its indexed stop one arm is
      // horizontal and the other two park below it, never three horizontal spokes.
      const hub=collet(rotor,.075), phase=2*Math.PI/3*smooth((ms-80)/830),L=.79;
      for(let i=0;i<3;i++){
        const a=phase+2*Math.PI*i/3,c=Math.cos(a),v=[(1+c)/2,(c-1)/2,-Math.sin(a)*Math.SQRT1_2];
        const at=d=>M.add(hub,v,d);
        rod(at(.030),at(.106),.046,black,15,12,.038);
        rod(at(.099),at(L-.028),.027,edge,15,12);
        rod(at(L-.108),at(L-.081),.028,brass,15,12);
        rod(at(L-.031),at(L),.027,black,15,12,.017);
        rod(at(L),at(L+.004),.017,black,15,12,0);
      }
    }else{
      for(const [x,h,dir] of [[fx,g,1],[rx,hRight,-1]]){
        const px=x+dir*.144,L=(rx-fx-.288)/2-.044,ang=opened*1.50;
        const p=(d,y)=>[px+dir*Math.cos(ang)*d,h+y,z-Math.sin(ang)*d];
        const a=p(0,.41),c=p(L,.53),e=p(L,.78),i=p(.0,.879);
        face(a,c,e,i,'729998',16,.54);
        for(const [u,v] of [[a,c],[c,e],[e,i]])rod(u,v,.011,'abc6bc',15,8);
        rod(p(.012,.492),p(.012,.834),.026,black,15,10);
        rod(p(.08,.762),p(L-.062,.687),.012,'cfb98d',15,6);
      }
    }
    if(mode>0)for(const x of mode===2?[fx,rx]:[fx]){
      const h=x===fx?g:hRight, zz=z+(mode===2?.396:.321);
      const col=active?(pass?'85dcb1':'e1b67d'):'31403d';
      box(x,h+.874,zz,.102,.021,.009,col,active?8:15);
    }
  }

  function assemble(floor,s){
    const world=s.layout.site,f=world.frames,site=f?S.plan({tier:0}):world;
    const {land,offset,food,wc,cabin,circus}=site;
    const bx=offset.bar.x,{x:gx,z:gz}=offset.generator;
    const b=M.build(),{box,rod,lathe,face,blob,panel,halo,cable,sail}=b;
    // Keep each emitter's own shell out of its ray, but not out of other rays.
    b.laserFixtures=[];
    // Draw the same sky on the origin and on regional maps, behind opaque art.
    box(0,-850,0,1700,1700,1700,'ffffff',90);
    const ground=floor;
    function emit(id,fn){
      if(!f)return fn();
      if(!f[id])return;
      const here=f[id];
      floor=here.ground(ground);
      try{return b.within(here,fn);}finally{floor=ground;}
    }
    const bp=(x,z)=>site.court?S.barPoint(site,x,z):{x,z};
    const barAt=bp(bx-48.86,2.2);
    const bark='583d30',timber='795037',brass='a97447',iron='253143',charcoal='1d1d2b',
      warm='ffe793',turq='5ef0dd',indigo='614dac';
    let seed=1719;
    const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const point=(x,z,h=0)=>[x,floor(x,z)+h,z];
    const up=(a,y)=>add(a,[0,y,0]);
    // Smooth, bounded work-light footprint in the original model local frame.
    // Baking the response once keeps rotated copies equal without extra light slots.
    const wash=(v,min,max,edge)=>{const t=Math.max(0,Math.min(1,Math.min(v-min,max-v)/edge));return t*t*(3-2*t);};
    const gunmetal='3a454d',alloy='85868a',bronze='aa8156';
    function post(x,z,h,r=.107,color=timber){
      const p=point(x,z,-.088),pole=color===iron,n=pole?22:15;
      // A foot, sleeve and ferrule. Reflective band on the queue stanchions.
      if(pole){
        lathe(p,[[.073,0],[.084,.182],[.117,.182],[.132,.145],[.155,.08],[.169,.045]],gunmetal,15,22);
        rod(up(p,.158),up(p,h),.043,alloy,15,20);
        lathe(p,[[h-.147,.045],[h-.142,.059],[h-.095,.059],[h-.091,.053],[h+.002,.053],[h+.009,.047]],gunmetal,15,22);
        lathe(p,[[h-.083,.054],[h-.037,.054]],'ffd69b',8,22);
        lathe(p,[[h-.03,.056],[h+.006,.056],[h+.017,.047],[h+.021,0]],'be935a',15,24);
        return up(p,h+.011);
      }
      rod(p,up(p,h+.052),r,color,4,n,r*.898);
      lathe(p,[[.084,r*1.3],[.106,r*1.3],[.13,r*1.09],[.204,r*1.09],[.211,r*.97]],gunmetal,15,16);
      lathe(p,[[h-.096,r*.916],[h-.078,r*1.022],[h-.023,r*1.022],[h-.017,r*.94],[h+.041,r*.94],
        [h+.059,r*.798],[h+.06,0]],'8e735a',15,18);
      blob(x,p[1]+.116,z,r*3,r*3);
      return up(p,h+.06);
    }
    function lamp(p,r=.11,color=warm,emergency=false) {
      const n=r>=.09?24:14;
      const shell=(profile,c,mat=15)=>lathe(p,profile.map(([y,w,k])=>[y*r,w*r,k]),c,mat,n);
      shell([[-1.12,0],[-1.1,.75],[-.98,.9],[-.83,.9],[-.77,.72]],gunmetal);
      shell([[-.83,.696],[-.72,.734],[.68,.734],[.82,.69]],color,emergency?8:2);
      shell([[.73,.69],[.77,.83],[.86,1.04],[.95,1.04],[1.23,.56],[1.26,.31],[1.42,.22],[1.46,0]],'594739');
      shell([[.85,1.05],[.895,1.05]],'c39359');
      shell([[-.97,.912],[-.906,.912]],'bf8353');
      for(let i=0;i<5;i++){
        const a=i*TAU/5,pin=add(p,[Math.cos(a)*r*.756,0,Math.sin(a)*r*.756]);
        rod(up(pin,-.88*r),up(pin,.87*r),r*.046,iron,15,6);
      }
      halo(p,r*14,color,.3);halo(p,r*4,color,.49);
    }
    function festoon(a,c,n,sag,r=.055,color=warm){
      const at=cable(a,c,sag,.012,'211d2a',n*2);
      for(let k=0;k<n;k++){
        const p=at((k+.5)/n),h=.067+.023*Math.sin(k*4.3);
        rod(p,up(p,-h),.008,iron,15,6);
        const socket=up(p,-h);
        rod(socket,up(socket,-r*.81),r*.56,'493933',15,12,r*.51);
        lathe(socket,[[-.62*r,.42*r],[-1.13*r,.81*r],[-1.63*r,.81*r],[-1.98*r,.56*r],
          [-2.16*r,0]],color,2,14);
        halo(up(socket,-r*1.44),r*13,color,.35);
      }
    }
    function board(x,y,z,w,h,id){
      box(x,y-.04,z,w+.095,h+.08,.11,'48342c',4);
      panel(x,y,z+.061,w,h,id);
    }
    function fence([x,z,u,v,type]) {
      // The short return is the gate receiver shoe, not two lamps 30 cm apart.
      const pin=f?.gate?.at(-62.18,15.5)||{x:-62.18,z:15.5};
      if(type===1&&Math.hypot(x-pin.x,z-pin.z)<.008&&Math.abs(Math.hypot(u-x,v-z)-.30)<.008)return;
      const length=Math.hypot(x-u,z-v);
      const n=Math.ceil(length/(type===1?2.1:2.65)),height=type===1?.96:1.11;
      let prev;
      for(let i=0;i<=n;i++){
        const px=x+(u-x)*i/n,pz=z+(v-z)*i/n;
        const p=post(px,pz,height,type===1?.053:.077,type===1?iron:bark);
        if(type!==1&&i%3===0){
          rod(up(p,-.21),up(p,-.185),.082,type===2?'eea352':'98704a',8,16);
        }
        if(i){
          if(type===1){
            cable(up(prev,-.102),up(p,-.102),.149,.021,'ad8158',12);
            const to=mix(up(p,-.1),up(prev,-.1),.093);
            rod(up(p,-.102),up(to,-.047),.029,bronze,15,12);
          }
          else{
            for(const y of [-.18,-.61])rod(up(prev,y),up(p,y),.057,type===2?'a89367':'754b37',4,12);
            if(type===2)rod(up(prev,-.88),up(p,-.14),.036,'dbaa3f',4,4);
            if(type===0){
              const a=up(prev,-1.04),c=up(p,-1.04);
              face(a,c,up(c,.76),up(a,.76),'2f4344',17,.85);
              for(const t of [.069,.931]){
                const h=mix(a,c,t);
                rod(up(h,.04),up(h,.82),.016,'48352e',4,6);
              }
            }
          }
        }
        prev=p;
      }
    }
    // Worn ground is draped over the actual bilinear terrain. No floating, flat road tiles.
    function track(points,width,shade,opacity=.55) {
      let prev=null;
      const span=[-1,-.79,-.57,-.38,-.1,.14,.39,.62,.84,1];
      for(let k=1;k<points.length;k++){
        const [x,z]=points[k-1],[u,v]=points[k],len=Math.hypot(x-u,z-v);
        if(len<.01)continue;
          const n=Math.ceil(len/.84);
        for(let i=0;i<=n;i++){
          const center=mix([x,z],[u,v],i/n);
          const edge=span.map((t,j)=>{
            const r=(t+(rnd()-.5)*(j===0||j===span.length-1?.108:.025))*width*.5;
            return point(center[0]+(z-v)*r/len,center[1]+(u-x)*r/len,.021);
          });
          if(prev)for(let j=1;j<edge.length;j++){
            face(prev[j-1],prev[j],edge[j],edge[j-1],shade,11,opacity,null,[(span[j-1]+1)/2,0,(span[j]+1)/2,1]);
          }
          prev=edge;
        }
      }
    }
    // Only the level festival plot uses a single ribbon. Follow the surveyed
    // route and round its ends so no cuts or doubled quads mark a turn.
    function footpath(path,width,opacity){
      const samples=[];
      let length=0;
      for(let k=1;k<path.length;k++){
        const a=path[k-1],b=path[k],span=S.distance(a,b);
        if(span<.025)continue;
        const n=Math.max(2,Math.ceil(span/.68));
        if(!samples.length)samples.push({...a,t:0});
        for(let i=1;i<=n;i++)samples.push({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n,t:length+span*i/n});
        length+=span;
      }
      let prev;
      for(let i=0;i<samples.length;i++){
        const a=samples[i-1]||samples[i],p=samples[i],b=samples[i+1]||p;
        const dx=b.x-a.x,dz=b.z-a.z,k=1/Math.max(.001,Math.hypot(dx,dz));
        const sway=.075*Math.sin(.93*p.x+.36*p.z)+.06*Math.cos(.87*p.z-.35*p.x);
        const x=p.x*.62+.19*(a.x+b.x),z=p.z*.62+.19*(a.z+b.z);
        const rim=sign=>{
          const w=sway+sign*width*(.5+.055*Math.cos(p.t*1.8+sign)+.04*Math.sin(x*2.2-z*1.4+sign));
          return point(x-dz*k*w,z+dx*k*w,.022);
        };
        const slice={left:rim(-1),right:rim(1),fade:Math.min(1,p.t/1.6,(length-p.t)/1.32)};
        if(prev)face(prev.left,prev.right,slice.right,slice.left,'a17a57',11.25,opacity,null,[0,slice.fade,1,prev.fade]);
        prev=slice;
      }
    }
    function forest(){
      if(f){
        const nav=s.layout.nav;
        if(f.gate&&nav){
          const trail=(arr,w,c,alpha)=>track(arr.map(q=>[q.x,q.z]),w,c,alpha);
          trail([S.pt(-61.25,24),f.gate.at(-61.3,16),f.gate.at(-61.25,13)],5.92,'956f59',.38);
          trail(world.land.outbound.slice(0,5),2.25,'906d54',.48);
          // Visitors mostly leave the dance floor to use a counter. Let
          // each queue wear a branch from a nearby public aisle as well.
          const start=nav.landing,indices=s.layout.spots;
          const row=indices.length?s.layout.seatPoints[indices[indices.length>>1]]:null;
          const services=Object.values(world.services).flat();
          for(const target of world.items){
            if(['gate','depot','canopy'].includes(target.id))continue;
            const unit=services.find(k=>k.id===target.id);
            const q=target.id==='stage'&&row?row.enter:unit?.entry||target.front;
            const sources=unit&&row?[row.leave,row.enter,start]:[start];
            sources.sort((l,r)=>S.distance(l,q)-S.distance(r,q));
            let path;
            for(const p of sources){
              const steps=nav.path(p,q);
              if(steps){path=[p,...steps];break;}
            }
            if(!path)continue;
            if(unit)path.push(unit.slot(0));
            const main=target.id==='stage';
            footpath(path,main?3.06:1.96,main?.34:unit?.255:.198);
            const end=path.at(-1);
            if(unit)blob(end.x,floor(end.x,end.z)+.023,end.z,1.12,1.07,'a7825b',.24,12);
          }
        }
      }else{
      // Both outdoor paths are now in the ground texture. Avoid a second drape.
      if(root.PVT_WORLD_CORE?.region==='litoral-r27'){
        track([[-61.3,16],[-61.25,12]],6.3,'956f59',.34);
      }else{
        track([[-81,38],[-74,38],[-68.5,37],[-64.2,33.7],[-62.2,29],[-61.25,23],[-61.3,16],[-61.25,12]],6.82,'956f59',.71);
        track([[-56.6,15.5],[-56.6,19],[-57.6,22],[-59.85,26],[-61,30]],2.23,'906d54',.61);
      }
      // Worn paths follow real traffic. Keep paint, queue arrows and
      // construction glyphs off the grass in the first-person world.
      if(site.court){
        // Soft worn ground connects the two counters. This is only dressing, not
        // lane paint: keep the plaza clear of benches or signs that could obstruct.
        const c=site.court,lead=Math.min(land.counter.x-3.8,food.front-2.6),
          barFront=bp(bx-48.86,4.17),joinZ=Math.max(9.05,c.z+3.12);
        track([[-56.2,12.02],[lead,joinZ],[land.barLane.x,land.barLane.z],[barFront.x,barFront.z]],2.12,'a27751',.37);
        track([[-55.6,12.92],[lead,13.26],[food.front-2.25,12.76],[food.front,11.7]],1.75,'977354',.43);
        track([[barFront.x-.63,barFront.z+.55],[lead,joinZ],[food.front-.46,10.93]],2.35,'9d7858',.19);
      }else{
        track([[-61,12],[-55.5,11],[land.barLane.x,10.25],[land.counter.x,4.02]],2.42,'a27751',.40);
        track([[-55.6,12.92],[food.front-3,13.34],[food.front,11.7]],1.65,'977354',.46);
      }
      track([[-65.3,12.84],[wc.aisle+.51,12.12],[wc.front,7.32]],1.88,'90704a',.45);
      const arrival=[gx-69.51,gz+.55];
      if(cabin){
        const trail=points=>points.map(({x,z})=>[x,z]);
        track(trail(site.officeAccess),1.95,'966f51',.56);
        track([...trail(site.westAccess.slice(-1)),arrival,[gx-69.66,gz-3.9]],1.85,'987357',.48);
        const lane=site.court?
          [[-52.14,9.3],[Math.min(site.court.x-4.4,-50.6),5.7],[Math.min(site.court.x-4.4,-49),-1.02],[circus.x,circus.z+1.62]]:
          [[-52.14,9.3],[bx-52.88,4.61],[bx-52.99,-1.02],[circus.x,circus.z+1.62]];
        track(lane,1.98,'937157',.53);
      }else track([[-65.8,11.3],[-68.7,7.5],arrival,[gx-69.52,gz-3.95]],1.94,'90704a',.58);
      if(s.canopy)track([[-65.17,13.09],[-60.94,13.09],[-56.6,13.09],[food.front,13.09]],1.46,'9e7b5d',.38);
      }
      root.PVT_RAVE_GROVE.populate(b,point,world.camping?{...s.lot,camping:true}:s.lot);
      for(const [x,z] of S.roadside){
        const p=post(x,z,1.27,.086);lamp(up(p,.13),.116,warm,true);
        blob(x,floor(x,z)+.048,z,2.45,2.36,'bb8951',.15,18);
      }
    }
    function entrance(){
      const y=floor(-62.25,15.5),a=-65.3,c=-59.13;
      for(const x of [a,c]){
        post(x,15.5,4.09,.153);
        rod(point(x,15.5,2.15),[x+(x===a?.96:-.96),y+3.15,15.5],.104,brass,4,5);
        lamp([x,y+2.34,15.8],.18);
        for(const h of [.47,.53,2.05])rod([x,y+h,15.5],[x,y+h+.037,15.5],.156,'b29572',15,24);
      }
      box(-62.22,y+2.94,15.5,6.85,.25,.36,bark,4);
      box(-62.22,y+3.98,15.5,6.98,.18,.42,timber,4);
      box(-62.22,y+2.992,15.55,3.84,1.047,.13,'714728',4);
      panel(-62.22,y+3.027,15.628,3.68,.94,'entrance');
      for(const x of [-64.99,-59.43]){
        for(const h of [3.12,3.88])cable([x,y+h,15.5],[x<-62?-64.05:-60.39,y+h,15.64],.03,.018,'be9767',4);
        rod([x,y+4,15.5],[x,y+4.61,15.5],.037,'a76233',4,6);
        lamp([x,y+4.64,15.5],.095);
      }
      // Hand-tied cloth instead of a rigid festival entrance.
      for(const k of [-1,1]){
        const x=-62.22+k*3.39;
        sail([x,y+4.1,15.99],[-62.22,y+4.93,15.64],[-62.22,y+4.52,14.3],[x,y+3.71,14.66],'silk','e3b290',.23,8,5);
        rod([-62.22,y+4.04,15.64],[-62.22,y+4.97,15.64],.05,brass);
      }
      panel(-62.22,y+3.024,15.47,3.68,.94,'signature',Math.PI);
      for(const [x,z]of [[-65.2,23.3],[-58.38,23.3]])post(x,z,3.06,.095);
      festoon([a,y+3.8,15.64],point(-65.2,23.3,3.08),8,.55,.072);
      festoon([c,y+3.8,15.64],point(-58.38,23.3,3.08),8,.55,.072);
      // Recessed ticket counter: service window by the queue, operator aisle at the back.
      const x=-64.51,h=floor(x,16.15),coal='343836',cedar='79634e';
      for(const dx of [-.67,.67])for(const dz of [-.237,.237]){
        box(x+dx,h-.04,16.15+dz,.084,1.04,.085,coal,15);
        box(x+dx,h-.015,16.15+dz,.116,.056,.117,gunmetal,15);
      }
      box(x,h+.118,16.386,1.37,.791,.046,'483f36',4);
      for(let j=0;j<8;j++){
        const xx=x-.60+j*.172,w=.160, shade=['806a53','715e4c','74634f','846c54'][j%4];
        box(xx,h+.144,16.418,w,.737,.029,shade,4);
      }
      for(const dx of [-.684,.684])box(x+dx,h+.145,16.16,.035,.737,.49,'625142',4);
      box(x,h+.877,16.16,1.47,.065,.613,coal,15);
      box(x,h+.942,16.16,1.53,.050,.643,cedar,4);
      box(x,h+.991,16.16,1.49,.014,.614,'423f36',15);
      // Handheld terminal in a low dock: sunken glass, resin keys, paper-roll lid.
      // Its face tilts towards the person behind the counter, not out at the queue.
      const tx=x-.18,tz=16.12, top=(u,v,off=0)=>[tx+u,h+1.074+.25*v+off,tz+v];
      box(tx,h+1.005,tz,.179,.035,.303,'252e2b',15);
      const rim=[top(-.092,-.152),top(.092,-.152),top(.092,.152),top(-.092,.152)];
      face(...rim,'434945',15);
      for(let j=0;j<4;j++){const a=rim[j],c=rim[(j+1)%4];face([a[0],h+1.036,a[2]],[c[0],h+1.036,c[2]],c,a,'30332e',15);}
      face(top(-.068,.007,.004),top(.068,.007,.004),top(.068,.087,.004),top(-.068,.087,.004),'4c6053',16);
      rod(top(-.073,.128,.003),top(.073,.128,.003),.006,'242a25',15,8);
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){
        const p=top((j-1)*.042,-.038-k*.032,.005);
        box(p[0],p[1],p[2],.031,.007,.022,j===2&&k===2?'789778':'686d63',15);
      }
      // Wristbands lie stacked in a shallow tray, with a raised lip and no glow.
      box(x+.37,h+1.006,16.15,.37,.014,.247,'50483b',15);
      for(const dx of [-.181,.181])box(x+.37+dx,h+1.02,16.15,.009,.019,.247,'797667',15);
      for(const dz of [-.119,.119])box(x+.37,h+1.02,16.15+dz,.354,.019,.009,'797667',15);
      for(let k=0;k<4;k++)box(x+.248+k*.06,h+1.022,16.151,.045,.006,.166,k%2?'a4a58b':'b98564',17);
      // Bolt the price sign to a real mast at the left of the window.
      post(x-.662,16.38,2.01,.044,'53493b');
      for(const hy of [1.42,1.71])rod([x-.665,h+hy,16.375],[x-.545,h+hy,16.466],.015,'655d50',15,8);
      board(x-.442,h+1.57,16.467,.510,.237,'price');
      lamp([x-.551,h+1.105,16.12],.084,'f5cf92');
      post(-65.2,14.45,2.76,.074);post(-63.84,14.45,2.76,.074);
      sail([-65.4,y+2.61,16.71],[-63.54,y+2.61,16.71],[-63.54,y+2.82,14.1],[-65.4,y+2.82,14.1],'silk','9e8a70',.12,6,4);
      gateKit(b,floor,s,false);
      const posts=f?root.PVT_RAVE_BUILD.exitPosts:[-57.8,-55.38];
      for(const xx of posts)post(xx,15.5,2.98);
      box(-56.59,y+2.4,15.5,posts[1]-posts[0]+.05,.124,.2,'534237',4);
      box(-56.59,y+2.54,15.5,1.2,.46,.108,'2d3331');
      panel(-56.59,y+2.54,15.44,1.2,.46,'exit',Math.PI);
      lamp([posts[0],y+2.45,15.39],.083,'b7ead7',true);
      blob(x,y+.06,16.13,1.56,.929,'0b0e19',.74);
      blob(-63.17,y+.06,16.26,3.3,2.17,'eab275',.16,18);
    }
    function bottle(x,y,z,color,r=.057,h=.29) {
      const p=[x,y,z],n=16;
      lathe(p,[[0,r*.81],[h*.065,r],[h*.57,r*.99],[h*.652,r*1.01],[h*.72,r*.89],
        [h*.79,r*.444],[h*.925,r*.41],[h*.941,r*.53],[h*.968,r*.53]],color,16,n);
      lathe(p,[[h*.925,r*.45],[h*.95,r*.514],[h,r*.514],[h+.002,0]],'b7bdb9',15,n);
      const label=color==='3a8074'||color==='728ea9'?'ccd9d2':'cbb992';
      rod(up(p,h*.18),up(p,h*.52),r*1.021,label,17,n);
      for(const v of [.216,.459])rod(up(p,h*v),up(p,h*(v+.034)),r*1.027,'8c7347',15,n);
      rod(up(p,h*.298),up(p,h*.41),r*1.027,color,15,n);
    }
    function bar(id='bar'){
      const kit=s.serviceUnits?.[id]||(id==='bar'?s:{});
      // Work in the authored front-facing frame, then rotate the entire service
      // kit together. Roof, sign and upgrades can't diverge from the site plan.
      const x=bx-48.86,y=floor(barAt.x,barAt.z),a=bx-51.62,c=bx-46.1,rotated=!!site.court;
      const v=([x,y,z])=>{const p=bp(x,z);return [p.x,y,p.z];};
      const B=(x,y,z,w,h,d,...q)=>{const p=bp(x,z);box(p.x,y,p.z,rotated?d:w,h,rotated?w:d,...q);};
      const D=(a,z,...q)=>rod(v(a),v(z),...q), O=(p,...q)=>lathe(v(p),...q);
      const T=(a,b,c,d,...e)=>sail(v(a),v(b),v(c),v(d),...e);
      const F=(a,b,...q)=>festoon(v(a),v(b),...q);
      const L=(p,...q)=>lamp(v(p),...q);
      const P=(x,z,...q)=>{const p=bp(x,z);post(p.x,p.z,...q);};
      const Shade=(x,y,z,w,d,...q)=>{const p=bp(x,z);blob(p.x,y,p.z,rotated?d:w,rotated?w:d,...q);};
      const Sign=(x,y,z,w,h,id)=>{
        if(!rotated)return board(x,y,z,w,h,id);
        B(x,y-.04,z,w+.095,h+.08,.11,'48342c',4);
        const p=bp(x,z+.061);panel(p.x,y,p.z,w,h,id,-Math.PI/2);
      };
      // Quiosque de bambu. Local +Z faces the line. All heights reference the
      // same worktop as the live order. Keep the old random stream downstream.
      for(let i=0;i<83;i++)rnd();
      const top=y+1.13, jade='164a4b', coral='f27850', straw='f7cc88';
      b.task(([u,h,z])=>{const q=rotated?S.barLocal(site,u,z):{x:u,z};return wash(q.x,x-3.34,x+3.34,.66)*wash(q.z,-.26,4.04,.64)*wash(h-y,.02,2.91,.69);});
      const till=bx+S.land.counter.x, collect=bx+S.land.pickup.x;
      for(const xx of [a,c]){
        for(const zz of [.45,3.44]){
          P(xx,zz,3.05,.094);
          for(const h of [.32,1.91,2.65])O([xx,y+h,zz],[[0,.098],[.05,.098]],straw,0,16);
        }
        D([xx,y+2.91,.22],[xx,y+2.91,3.75],.073,timber,4);
        D([xx,y+2.33,3.44],[xx,y+2.91,2.86],.048,brass,4);
        D([xx,y+2.33,3.44],[xx,y+2.33,3.72],.023,iron);
        L([xx,y+2.17,3.72],.127,turq);
      }
      for(const z of [.45,3.44])D([a-.16,y+2.93,z],[c+.16,y+2.93,z],.075,timber,4);
      for(const zz of [.09,3.99]){
        T([a-.38,y+3.09,zz],[c+.38,y+3.09,zz],[c+.28,y+3.61,2],[a-.28,y+3.61,2],
          'silk',zz>2?'82dfc9':'f6b77e',.096,16,6);
        for(const xx of [a,c])D([xx,y+2.973,zz],[xx,y+3.49,2],.053,brass);
        for(let i=0;i<16;i++){
          const edge=k=>[x+(k-8)*.3925,y+3.09-.096*.67*Math.sin(k*Math.PI/16),zz];
          D(edge(i),edge(i+1),.025,jade);
          const tip=[x+(i-7.5)*.3925,y+2.85+(i%2)*.045,zz];
          face(v(edge(i)),v(edge(i+1)),v(tip),v(tip),[coral,straw,jade,turq][i%4],3);
        }
      }
      for(const xx of [a,c])D([xx,y+3.49,2],[xx,y+3.61,2],.046,timber,4);
      D([a-.34,y+3.61,2],[c+.34,y+3.61,2],.049,brass);
      for(const k of [-1,1]){
        F([x+k*2.76,y+2.91,3.44],[x+k*.99,y+2.91,3.44],5,.12,.05);
        D([x+k*.68,y+2.752,3.76],[x+k*.68,y+2.94,3.44],.019,iron);
      }
      Sign(x,y+2.12,3.76,1.65,.61,'bar');
      // Recessed warm service light, below the cloth and outside the sightline to the sign.
      B(x,y+2.743,2.38,3.94,.057,.139,gunmetal,15);
      B(x,y+2.730,2.38,3.82,.025,.089,'fee0b1',2);

      // Closed counter ends, inset planks and a two-colour diamond weave.
      B(x,y-.055,3.43,5.2,1.075,.51,jade);
      for(let i=0;i<26;i++){
        const u=x+(i-12.5)*.2;
        B(u,y+.09,3.706,.19,.87,.042,tint(timber,.82+.09*(i%4)),4);
        const peak=j=>.085*(3-Math.abs(j%6-3));
        for(const k of [-1,1])D([u-.1,y+.51+k*peak(i),3.739],[u+.1,y+.51+k*peak(i+1),3.739],.014,k>0?straw:coral,0,8);
      }
      for(const h of [.055,.92])B(x,y+h,3.73,5.2,.076,.086,bark,4);
      B(x,y+1.02,3.43,5.24,.11,.76,'b57a50',4);
      for(const [u,col] of [[till,coral],[collect,turq]])B(u,y+.944,3.784,1.14,.03,.022,col,2);
      // Different shoulder, neck, label and closure silhouettes.
      function bebida(u,h,z,i,scale=1){
        const [height,r,neck,body,ink]=[
          [.36,.063,.024,'236854','ffba55'],[.245,.061,.057,'268e9e','dff5eb'],
          [.30,.071,.032,'944227','ffda89'],[.39,.057,.023,'522840','f99179'],
          [.27,.053,.028,'40839b','92f6e1']][i%5];
        const p=[u,h,z],H=height*scale,R=r*scale,N=neck*scale;
        const ring=(points,col,m=15)=>O(p,points.map(([f,w])=>[H*f,w]),col,m,scale<1?12:20);
        const shoulder=i%5===1?.89:i%5===2?.58:.64;
        ring([[0,R*.82],[.045,R],[.18,R]],body);
        ring([[.18,R],[.23,R],[.49,R,.85],[.54,R]],ink,17);
        ring([[.54,R],[shoulder,R],[shoulder+.04,R*.91],[.95,N]],body);
        ring([[.95,N*1.1],[1,N*1.1],[1,0]],ink);
      }
      for(let i=0;i<24;i++)B(x+(i-11.5)*.216,y,.56,.209,2.41,.14,tint(bark,.8+.12*(i%3)),4);
      for(const h of [.18,1.12,2.31])B(x,y+h,.45,5.26,.086,.08,brass,4);
      for(const h of [.17,.75,1.34,1.96]){
        B(x,y+h,.915,5.2,.076,.57,timber,4);
        B(x,y+h+.018,1.21,5.16,.026,.02,h>1?turq:straw,2);
      }
      for(let j=0;j<2;j++)for(let i=0;i<16;i++){
        const u=x-2.32+Math.floor(i/4)*1.27+(i%4)*.255;
        bebida(u,y+.826+j*.59,.91+.069*(i%2),i+j*3);
      }
      for(const u of [x-2.07,x-.7,x+.7,x+2.07]){
        B(u,y+.246,.94,1,.35,.43,jade);
        for(const h of [.29,.515])B(u,y+h,1.166,1.02,.053,.022,brass,4);
      }
      // Register, thermal receipt, keypad and customer display.
      const pos=till-.594;
      B(pos,top,3.436,.5,.088,.394,gunmetal,15);
      B(pos,top+.088,3.53,.424,.21,.109,iron);
      B(pos,top+.112,3.59,.373,.146,.012,'092933');
      for(let i=0;i<5;i++)B(pos-.13+i*.065,top+.149,3.599,.038,.044+.012*(i%3),.006,turq,2);
      for(let i=0;i<4;i++)for(let j=0;j<3;j++)B(pos-.038+.068*i,top+.088,3.286+.065*j,.056,.019,.05,i===3?coral:'99aba8',15);
      B(pos-.16,top+.088,3.36,.126,.081,.177,iron);
      B(pos-.16,top+.169,3.37,.09,.063,.006,'fff0cb');
      // Leave the active cup at (till,3.66) unobstructed.
      B(collect,top,3.49,.72,.028,.4,jade);
      for(const z of [3.3,3.68])B(collect,top+.028,z,.72,.022,.02,brass,15);
      for(let i=0;i<3;i++){
        const p=[collect+(i-1)*.212,top+.028,3.49],h=.149+i*.035;
        O(p,[[0,.046],[.009,.052],[h-.009,.071],[h,.074],[h+.004,.07],[h+.004,.065],[h-.015,.063]],'fff1d0',15,32);
        O(p,[[h-.015,.063],[h-.015,0]],['ffa652','86ded6','db6251'][i],15,32);
      }
      Sign(x+1.944,top+.105,3.51,.92,.508,'menu');
      B(x+1.944,top,3.51,1.026,.065,.23,bark,4);
      for(const u of [x-1.02,x-.807,x-.594])bebida(u,top,3.39,Math.round((u-x+1.02)*9));
      for(const xx of [bx-50.9,bx-49.02,bx-47.04])Shade(xx,y+.038,3.56,1.65,.87,'100e1d',.42);
      if(kit.cooler){
        const u=x+2.007;
        B(u,y,1.626,1.066,2.115,.67,jade);
        B(u,y+.175,1.973,.96,1.687,.024,'102537');
        for(const k of [-1,1])B(u+k*.507,y,2.08,.052,2.115,.238,alloy,15);
        for(let j=0;j<4;j++){
          B(u,y+.182+.407*j,2.084,.96,.044,.198,gunmetal,15);
          for(let i=0;i<5;i++)bebida(u+(i-2)*.175,y+.226+.407*j,2.08,j+i,.76);
        }
        B(u,y+1.818,2.08,.96,.044,.202,turq,2);
        B(u,y+1.862,2.08,.96,.253,.238,'208997');
        for(const k of [-1,0,1])D([u-k*.083,y+1.99-(k?.082:.108),2.21],[u+k*.083,y+1.99+.082*Math.abs(k)+(k?0:.108),2.21],.012,'dcffff',2);
        for(let i=0;i<4;i++)B(u,y+.024+i*.038,1.97,.78,.016,.018,iron);
      }
      if(kit.draft){
        // Brushed twin tap, lever stops, drip tray and a return line.
        const p=[bx-49.03,y+1.13,3.305];
        O(p,[[0,.127],[.018,.134],[.041,.109],[.05,.074],[.472,.074],[.498,.067]],alloy,15,26);
        D(add(p,[-.262,.456,0]),add(p,[.262,.456,0]),.076,alloy,15,24);
        B(p[0],p[1],3.627,.723,.033,.304,gunmetal,15);
        for(let j=0;j<13;j++)B(p[0]+(j-6)*.049,p[1]+.033,3.63,.02,.013,.273,alloy,15);
        for(const k of [-1,1]){
          const q=add(p,[k*.153,.461,.15]);
          D(add(q,[0,0,-.14]),q,.041,bronze,15,18);
          D(up(q,-.098),q,.021,alloy,15,14);
          D(up(q,.015),add(q,[0,.176,-.058]),.017,iron,15,14);
          D(add(q,[0,.082,-.021]),add(q,[0,.193,-.059]),.034,k<0?'b16436':'5aa3b6',15,18,.041);
          D(add(p,[k*.261,.456,0]),add(p,[k*.268,.456,0]),.078,brass,15,20,0);
        }
        D([p[0],y+.06,3.305],p,.026,'151d21',0,10);
      }
    }
    function stage(){
      root.PVT_RAVE_FOG_MACHINE.draw(b,s);
      const x=-59,y=2.3,o=s.layout.space,custom=o.authored;
      const {sill,y:high,z:lip,half:w,wash}=root.PVT_RAVE_WORKSHOP.rigging(o);
      const back=o.back+.38,deck=y+o.deckY;
      const canvas=s.rig.art==='silk'&&!custom;
      // The tabs, turnbuckles and wires sit at the four corners of the deck.
      for(const k of [-1,1]){
        const xx=x+k*w,hi=[xx,high,lip];
        // The starter deck has material under the post; the upgraded stages do not.
        // Use the local terrain datum for their foot, keeping the fixtures unmoved.
        // The Cicatriz stairs cross the original vertical line. Put its shoe
        // outside the steps and cant the strut back into the fixed beam.
        const footX=xx+(o.tier===3?k*.9:0);
        // The intermediate stages already have a 14 cm native footing.
        const footing=o.tier===2?.14:0;
        const lo=[footX,o.tier<=1?deck:floor(footX,lip)+footing,lip];
        if(!custom||s.lights||s.laser){
          if(o.tier===1){
            // The existing Duplo Pórtico has grounded lattice towers. Connect
            // the unchanged lighting crossbar to their front outside chord.
            // A freestanding post here intersects valid PA placements.
            const clamp=[xx-k*.10,high-.36,lip-.10],rear=add(hi,[0,0,-.771]);
            rod(hi,clamp,.029,alloy,15,12);
            rod(hi,rear,.029,alloy,15,12);
            rod(clamp,rear,.029,'736558',15,12);
          }else{
            rod(lo,hi,.042,alloy,15,16);
            lathe(lo,[[.006,.114],[.038,.114],[.049,.072],[.179,.059]],gunmetal,15,20);
            rod(add(hi,[0,-.61,0]),add(hi,[0,0,-.771]),.029,'736558',15);
            rod(hi,add(hi,[0,0,-.771]),.029,alloy,15,12);
          }
        }
        if(!custom){
          const front=[xx,high+.118,lip+.097],ridge=[x,high+.85,lip-.53],
            crown=[x,high+.552,back-.06],rear=[xx,high+.191,back-.08];
          const temple=s.rig.stage==='temple',wings=temple||s.rig.stage==='stage';
          if(!wings)sail(front,ridge,crown,rear,'silk','aec5d5',.24,13,10);
          else{
            // Pleated side sails leave the booth open. Only the Temple has a fan.
            const cuts=temple?[[1,.08],[.88,-.61],[.70,.02],[.56,-.51],[.40,.04],[.29,-.33]]:
              [[1,.09],[.73,-.38],[.47,.06],[.34,-.15]];
            const u=(t,h,d)=>[x+k*w*t,high+h,d];
            const leading=cuts.map(([t,h])=>u(t,h,lip-.32));
            const trailing=cuts.map(([t,h])=>u(t*.47,.045+h*.19,back+.32));
            for(let i=1;i<cuts.length;i++){
              const a=leading[i-1],c=leading[i],e=trailing[i],g=trailing[i-1];
              sail(a,c,e,g,temple?'jacquard':'silk',i%2?'8dd5ca':'a287c7',.10,4,6);
              rod(a,c,.028,temple?'e4a45d':'68b7bb',8,7);
              rod(c,e,.021,i%2?'8b71a3':'7bc6b1',8,6);
            }
            const end=leading.at(-1);
            rod(end,up(end,high-end[1]),.018,alloy,15,6);
            if(temple){
              const peak=u(.035,.04,lip-.31),heel=u(.045,-.82,lip-.31);
              for(let i=0;i<9;i++)rod(mix(peak,heel,i/8),mix(leading[4],end,i/8),.013,
                i%2?'83c8b7':'d6a765',8,5);
              face(peak,heel,u(0,-.99,lip-.34),u(0,-.22,lip-.49),k<0?'ffc875':'c6805e',8);
            }
          }
          for(const [a,c] of wings?[[front,rear]]:[[front,ridge],[ridge,crown],[crown,rear],[front,rear]]){
            rod(a,c,.033,'877e6f',15,12);
            cable(up(a,-.051),up(c,-.055),.096,.009,'8a9c98',13);
          }
          if(!s.stage)rod([xx,high-.02,lip],rear,.045,gunmetal,15);
          for(let j=0;j<13;j++){
            const t=j/12,anchor=[x+k*(w-.61*t),high-.19,back+.14];
            rod(anchor,[xx,deck+.12+(high-deck-.54)*t,lip],.0076,
              j%4?'6dc0bf':'b08cbe',2,4);
          }
          // The drape is flush against the native stage, continuous across the former front stair opening.
          const end=s.stage?w-.27:w+.037,start=0,edge=o.front-.843;
          const half=(end-start)/2,cx=x+k*(start+half);
          for(let j=0;j<28;j++){
            const a=cx-half+2*half*j/28,c=a+2*half/28+.002;
            const top=k=>[k,deck-.067,edge];
            const foot=(k,t)=>[k,y+.061+Math.sin(t*.43)*.016,edge+.025+.021*Math.cos(t*2.4)];
            face(foot(a,j),foot(c,j+1),top(c),top(a),tint('364553',.89+.17*Math.sin(2.4*j)),17);
          }
          rod([cx-half,deck-.061,edge],[cx+half,deck-.061,edge],.019,alloy,15);
          for(const dx of [-half+.06,0,half-.06])rod([cx+dx,deck-.058,edge],[cx+dx,deck-.162,edge+.017],.017,'bd8b52',15);
        }
        if(!custom||s.lights)lamp([xx,high-.178,lip+.072],.113,k<0?turq:'c58ad7');
      }
      if(!s.stage||s.lights||s.laser){
        for(const z of [lip,lip-.221])rod([x-w,high,z],[x+w,high,z],.036,alloy,15,14);
        for(let t=-w;t<=w-.1;t+=.284){
          const k=Math.floor((t+w)/.284)%2;
          rod([x+t,high,lip-k*.221],[x+Math.min(w,t+.284),high,lip-(1-k)*.221],.012,gunmetal,15,6);
        }
      }
      if(s.risers&&o.tier===4)for(const k of [-1,1]){
        if(!(s.risers&(k<0?1:2)))continue;
        const M=root.PVT_RAVE_WORKBENCH,bay=root.PVT_RAVE_CATALOG.bv.get(k<0?'decor-e':'decor-d');
        const p=M.datum(bay,{space:o}),u=x+p.x,d=p.z,h=M.rise(bay,o);
        box(u,deck,d,1.132,.064,1.132,gunmetal,15);
        for(const a of [-1,1])for(const c of [-1,1]){
          const foot=[u+a*.46,deck+.064,d+c*.46];
          rod(foot,[foot[0],deck+h-.089,foot[2]],.049,alloy,15,10);
        }
        for(const c of [-1,1]){
          rod([u-.46,deck+.095,d+c*.46],[u+.46,deck+h-.12,d+c*.46],.023,'a77d54',15,8);
          rod([u+c*.46,deck+.095,d+.46],[u+c*.46,deck+h-.12,d-.46],.023,'a77d54',15,8);
        }
        box(u,deck+h-.089,d,1.188,.037,1.188,'b17f50',15);
        box(u,deck+h-.052,d,1.237,.052,1.237,'203946',15);
      }
      for(const [a,c] of root.PVT_RAVE_WORKSHOP.brackets(s.rig)){
        rod(a,c,custom?.026:.032,gunmetal,15,10);
        rod(a,mix(a,c,custom?.10:.18),custom?.043:.046,alloy,15,10);
      }
      if(canvas){
        const diameter=Math.min(4.62,o.height-o.deckY+.26),r=diameter*.5,cy=deck+r-.044;
        const cz=o.back+.16;
        panel(x,cy-r,cz,diameter,diameter,'flower',0,3);
        for(let j=0;j<44;j++){
          const a=j*TAU/44,c=(j+1)*TAU/44;
          const q=(t,v=1)=>[x+Math.cos(t)*r*v,cy+Math.sin(t)*r*v,cz-.036];
          rod(q(a),q(c),.018,'b2804b',15,7);
          if(j%2===0){
            rod(q(a,.978),q(a+.163,1.075),.007,turq,2,4);
            rod(q(c+.146,.978),q(a+.163,1.075),.006,'939bd9',2,4);
          }
        }
      }
      // Cloth fitted to the front of the native console, power and audio snakes
      // restrained by cable bridges just below the lip.
      if(!custom){
        panel(x,deck+.046,sill,2.29,1.016,'silk',0,3,'a4b0be');
        for(const k of [-1,1]){
          box(x+1.13*k,deck+.038,sill+.01,.035,1.031,.048,'59676a',15);
          const start=[x+1.09*k,deck+.12,sill-.77],end=[x+(w-.16)*k,deck+.029,lip-.17];
          // Drop through the console, run under the floor and emerge at the bridge.
          const exit=[start[0],deck-.06,start[2]],entry=[end[0],deck-.06,end[2]];
          rod(start,exit,.018,'1c242b',0,6);
          rod(exit,entry,.018,'1c242b',0,6);
          rod(entry,end,.018,'1c242b',0,6);
          box(end[0],deck,lip-.19,.235,.096,.175,'242627',15);
        }
      }
      for(let i=0;i<7;i++)blob(x-w+w*i/3,y+.041,o.z,w*.89,3.4,'06141c',.414);
      const dz=s.layout.pisteZ||0,end=11.65+dz;
      const floorTop=(o.tier>=3?-4.57:o.tier===2?-1.42:.3)+dz;
      const z=(floorTop+end)*.5,r=o.tier?6.72:5.61,n=18;
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const p=(u,v)=>point(x-r+2*r*u/n,floorTop+(end-floorTop)*v/n,.029);
        face(p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j),'936c52',12,.79,null,[i/n,j/n,(i+1)/n,(j+1)/n]);
      }
      const near=1.5+dz,far=9.1+dz;
      if(!s.canopy)for(const sx of [-66.85,-52.1]){
        for(const zz of [near,far])post(sx,zz,4.5,.073);
        festoon([sx,floor(sx,near)+4.44,near],[sx,floor(sx,far)+4.44,far],10,.54,.058,turq);
        lamp(point(sx,far+.12,1.67),.132,turq);
        blob(sx,floor(sx,far)+.072,far,1.8,1.75,'167f84',.31,18);
      }
      if(s.lights)for(const {x:cx,y:cy,z:cz,k} of wash){
        const tint=k<0?'6bdfce':'bd8ede',p=[cx,cy,cz],q=add(p,[0,.078,-.185]);
        // Yoke, shutter and two rings around the front glass.
        rod(up(q,.075),up(q,.345),.041,iron,15,14);
        for(const i of [-1,1]){
          box(cx+i*.174,cy-.014,cz-.13,.032,.229,.081,gunmetal,15);
          rod([cx+i*.171,cy,cz-.14],[cx+i*.211,cy,cz-.14],.047,iron,15,14);
        }
        rod(q,p,.154,'34424b',15,20,.166);
        rod(add(p,[0,.012,-.021]),add(p,[0,-.017,.038]),.173,'1b212d',15,22);
        rod(add(p,[0,-.013,.036]),add(p,[0,-.027,.062]),.128,tint,15,22,0);
        // The powered lens is sampled in the same field as the stage.
      }
      if(s.laser)for(const {id,rigId,x:cx,y:cy,z:cz,k,key,supportY,yaw,pitch,color} of root.PVT_RAVE_LIGHT_CUE.laser.fixtures(o,floor,s.laserSetup,s.laserPoints)){
        const laserShell=b.bins[0].length;
        const tint=id==='l'?'7ab9e5':id==='r'?'b786d6':color.slice(1);
        if(key==='deck'){
          rod([cx,supportY+.05,cz],[cx,cy-.16,cz],.038,alloy,15,16);
          lathe([cx,supportY,cz],[[.012,.12],[.064,.12],[.082,.055]],gunmetal,15,20);
        }else if(key==='side')rod([cx,cy-.126,lip],[cx,cy-.126,cz],.034,alloy,15,16);
        else {
          const z=cz-.15;
          rod([cx,cy-.12,z],[cx,supportY,z],.031,alloy,15,16);
          if(id.startsWith('crown-'))rod([cx,supportY,z],[cx,supportY,lip],.033,alloy,15,12);
        }
        box(cx,cy-.098,cz-.134,.351,.201,.303,gunmetal,15);
        for(let j=0;j<4;j++)box(cx-.112+j*.048,cy-.043,cz+.032,.019,.085,.026,iron,15);
        const a=yaw*Math.PI/180,tilt=pitch*Math.PI/180;
        const from=[cx,cy,cz],to=[cx+Math.sin(a)*Math.cos(tilt)*.09,cy+Math.sin(tilt)*.09,cz+Math.cos(a)*Math.cos(tilt)*.09];
        rod(from,to,.041,tint,15,16,0);
        b.laserFixtures.push([laserShell,b.bins[0].length,Number(rigId.slice(-2))+1]);
      }
      if(s.screen)for(const screen of root.PVT_RAVE_WORKSHOP.walls(o,s.rig)){
        const {x:sx,y:sy,z:sz,w:sw,h:sh}=screen;
        if(!screen.side)for(const k of [-1,1])for(const h of [.25,.75]){
          const ax=sx+k*sw*.31,ay=sy+sh*h;
          rod([ax,ay,sz-.077-screen.gap],[ax,ay,sz-.077],.019,gunmetal,15,8);
        }
        if(screen.side)for(const k of [-1,1]){
          const ax=sx+k*screen.hang;
          rod([ax,high,lip],[ax,high,sz-.08],.022,alloy,15,10);
          rod([ax,high,sz-.08],[ax,sy+sh,sz-.08],.022,alloy,15,10);
        }
        box(sx,sy-.032,sz-.033,sw+.085,sh+.064,.088,'27343e',15);
        box(sx,sy-.012,sz+.013,sw+.023,sh+.022,.024,'101926',15);
        panel(sx,sy,sz+.029,sw,sh,null,0,21);
        for(const k of [-1,1]){
          for(const hy of [-.017,sh+.012])rod([sx+k*(sw*.5+.023),sy+hy,sz+.012],[sx+k*(sw*.5+.023),sy+hy,sz+.035],.009,'8c999b',15,8);
        }
      }
      if(!s.canopy&&!custom){
        for(const xx of [-66.85,-52.1]){
          const k=xx<x?-1:1,a=point(xx,far,4.42),c=[x+k*w,high+.08,lip];
          cable(a,c,.41,.011,'392d3e',18);
          const d=point(xx,near,4.43);
          for(let i=0;i<=19;i++){
            const f=i/19,lo=mix(a,d,f),hi=mix(d,c,f);
            rod(lo,hi,.0078,i%4?'388c90':'956bad',2,4);
          }
          sail(d,[x+k*(w+.91),high+.157,lip+1.01],c,up(d,.12),'tapestry','999ebf',.1,12,6);
        }
      }
    }
    function plant(){
      const {x,z}=land.generator,y=floor(x,z),level=s.power?.index||0,t=[1.22,1.43,1.59,1.74,1.79,1.79][level];
      const paint=['bc8735','c1873e','45657b','487a76','37627a','345458'][level],bolt='b6b0a4';
      blob(x,y+.062,z,2.62,1.8,'0c1017',.86);
      box(x,y-.044,z,2.64,.23,1.61,gunmetal,15);
      for(const k of [-1,1])box(x+k*.87,y+.037,z+.807,.31,.098,.021,'13191c');
      box(x,y+.18,z,2.43,t,1.44,paint,15);
      box(x,y+t+.18,z,2.56,.091,1.52,gunmetal,15);
      box(x,y+t+.271,z,2.435,.029,1.41,paint,15);
      for(const k of [-1,1]){
        for(const dir of [-1,1]){
          const p=[x+k*1.221,y+.142,z+dir*.715];
          rod(p,up(p,t+.155),.059,gunmetal,15,18);
          for(const h of [0,t+.11])rod(up(p,h),up(p,h+.074),.07,'151c23',15,18);
          rod(up(p,t+.15),up(p,t+.163),.064,'6b706f',15,18,0);
        }
        for(let i=0;i<17;i++)box(x+k*1.219,y+.382,z-.576+i*.069,.026,t-.402,.042,'252d34',15);
        for(const dz of [-.512,.49]){
          const xx=x+k*1.017;
          rod([xx,y+t+.304,z+dz],[xx,y+t+.419,z+dz],.019,iron,15,10);
          rod([xx,y+t+.419,z+dz],[xx-.204*k,y+t+.419,z+dz],.019,iron,15,10);
          rod([xx-.204*k,y+t+.419,z+dz],[xx-.204*k,y+t+.302,z+dz],.019,iron,15,10);
        }
      }
      // Vent stack, inspection cover, welded handrail, pressure gauges and isolators.
      box(x-.39,y+.354,z+.732,1.353,t-.257,.078,'191c1d',15);
      for(let j=0;j<14;j++){
        const hh=y+.392+(t-.339)*j/14;
        box(x-.39,hh,z+.786,1.274,.029,.093,'626a69',15);
        box(x-.39,hh-.009,z+.828,1.284,.022,.018,'90938a',15);
      }
      for(const dx of [-1.097,.326,1.118])for(const hh of [.235,.329,t-.058,t+.08])
        rod([x+dx,y+hh,z+.715],[x+dx,y+hh,z+.741],.018,bolt,15,12,.006);
      box(x+.74,y+.312,z+.738,.68,t-.216,.078,'283238',15);
      panel(x+.739,y+t-.312,z+.787,.573,.301,'power');
      for(let j=0;j<3;j++){
        const p=[x+.53+j*.211,y+t-.486,z+.779];
        rod(p,add(p,[0,0,.026]),.076,alloy,15,24);
        rod(add(p,[0,0,.026]),add(p,[0,0,.029]),.063,'c8ccb9',15,24,0);
        rod(add(p,[0,0,.033]),add(p,[(j-1)*.029,.034,.033]),.007,iron,15,8);
      }
      for(let j=0;j<4;j++){
        const p=[x+.51+j*.148,y+.464,z+.797];
        rod(p,add(p,[0,0,.05]),.052,alloy,15,18);
        rod(add(p,[0,0,.05]),add(p,[0,0,.067]),.049,j===0?'c4402f':j===1?'61a175':'252939',15,18,0);
      }
      // A synchronised bank uses two ventilated modules and a phase bus on
      // the existing concrete pad. Keep the maintenance aisle and fence clear.
      if(level>=4){
        for(const dx of [-.39,-1.05,.27]){
          box(x+dx,y+.331,z+.843,.042,t-.23,.037,'26323a',15);
          for(const hh of [.39,t+.04])rod([x+dx,y+hh,z+.859],[x+dx,y+hh,z+.878],.011,bolt,15,10);
        }
        for(const dx of [-.724,-.045]){
          box(x+dx,y+.433,z+.87,.46,.135,.029,gunmetal,15);
          for(let j=0;j<4;j++){
            const p=[x+dx-.143+j*.097,y+.498,z+.89];
            rod(p,add(p,[0,0,.021]),.022,j===3?'647378':'76c5b6',15,12);
          }
          for(const dz of [-.03,.07,.17])rod([x+dx-.219,y+t+.339,z+dz],[x+dx+.219,y+t+.339,z+dz],.033,'293239',15,14);
        }
      }
      for(let j=0;j<=Math.floor(level/2);j++){
        const p=[x-.724+j*.683,y+t+.292,z-.34];
        lathe(p,[[0,.169],[.039,.169],[.057,.098],[.582,.098],[.596,.078],[.628,.078]],
          '5c5654',15,26);
        lathe(p,[[.6,0],[.631,.165],[.651,.165],[.728,0]],'444a4d',15,24);
        for(const hh of [.065,.399,.437])rod(up(p,hh),up(p,hh+.019),.114,alloy,15,24);
      }
      lathe([x+.492,y+t+.298,z+.042],[[0,.227],[.023,.227],[.043,.145],[.082,.145],[.088,0]],iron,15,30);
      for(const k of [-1,1])box(x+.492+k*.055,y+t+.389,z+.04,.028,.031,.179,alloy,15);
      const cx=gx-68.39,cz=gz-5.24;
      box(cx,y,cz,.69,1.76,1.09,'78898b',15);
      box(cx,y+1.76,cz,.733,.065,1.13,'556e78',15);
      box(cx,y+.565,cz+.55,.516,1.05,.083,'1e2b30',15);
      for(let j=0;j<2+level;j++){
        box(cx,y+1.21-.127*j,cz+.605,.412,.098,.039,'aaa8a4',15);
        for(let i=0;i<5;i++){
          box(cx-.141+i*.071,y+1.224-.127*j,cz+.629,.056,.059,.052,i===0?'8f3826':'3b454f',15);
        }
      }
      for(const k of [-1,1])cable([x+1.03,y+.38,z-.52],[cx+k*.137,y+.61,cz-.05],.28,.036,'1d2429',10);
      if(level>=4){
        const ox=gx-71.93,oz=gz-5.42;
        box(ox,y+.025,oz,.69,.098,1.34,iron,15);
        box(ox,y+.124,oz,.65,1.207,1.26,paint,15);
        box(ox,y+1.331,oz,.71,.06,1.34,gunmetal,15);
        for(const k of [-1,1]){
          for(let i=0;i<10;i++)box(ox+k*.328,y+.224+i*.066,oz,.024,.041,1.09,'202d35',15);
          rod([ox+k*.22,y+1.392,oz-.32],[ox+k*.22,y+1.425,oz-.32],.039,alloy,15,14);
          cable([ox+k*.22,y+1.412,oz-.32],[x-.83,y+.61,z-.641],.185,.024,'172431',10);
        }
        box(ox,y+.415,oz+.635,.54,.779,.032,'212f36',15);
        for(let i=0;i<3;i++){
          const p=[ox+(i-1)*.154,y+1.039,oz+.66];
          rod(p,add(p,[0,0,.045]),.047,alloy,15,18);
          rod(add(p,[0,0,.045]),add(p,[0,0,.057]),.039,level===5?['d88463','f6cd8c','9ccccc'][i]:'829598',15,16);
          box(p[0],y+.604,oz+.669,.085,.283,.043,'73818a',15);
          box(p[0],y+.735,oz+.71,.088,.052,.047,'20232a',15);
        }
        if(level===5)for(let i=0;i<3;i++){
          const xx=cx-.21+i*.205;
          const col=['a8553c','cca452','436f88'][i];
          rod([xx,y+1.38,cz+.563],[xx,y+1.38,cz+.635],.061,iron,15,22);
          rod([xx,y+1.38,cz+.631],[xx,y+1.38,cz+.642],.048,col,15,20);
          cable([x+.58+i*.15,y+.39,z-.72],[xx,y+.996,cz-.45],.224,.029,col,10);
        }
      }
      if(s.economy){box(gx-71.83,y,gz-4.27,.65,1.29,.82,'3f7777',15);for(let i=0;i<6;i++)box(gx-71.83,y+.67+i*.08,gz-3.845,.52,.034,.014,iron,15);}
      for(let j=level>=4?2:0;j<(s.economy?2:3);j++){
        const p=point(gx-71.93,gz-5.69+j*.59);
        lathe(p,[[0,.248],[.053,.249],[.061,.237],[.681,.237],[.699,.252],[.736,.252],[.745,0]],
          j===0?'a65438':'927140',15,24);
        for(const hh of [.212,.456])rod(up(p,hh),up(p,hh+.025),.243,iron,15,24);
        const spout=add(p,[.128,.745,.069]);
        lathe(spout,[[0,.032],[.033,.032],[.038,0]],alloy,15,16);
      }
      for(const xx of [gx-68.1,gx-70.92])post(xx,gz+.5,2.97);
      const gateH=floor(gx-69.51,gz+.5)+2.42;
      box(gx-69.51,gateH,gz+.5,2.96,.136,.22,bark,4);
      board(gx-69.51,gateH+.1,gz+.5,1.58,.47,'plant');
      if(f)return; // The tycoon cable is routed between the two live pads.
      // Bury the power run along the outside of the stage, following the slope.
      for(let j=0;j<3;j++){
        const gap=j*.106,edge=Math.min(gz-7.35,s.layout.space.back-.73),right=gx-67.41;
        const route=[[gx-68.36,gz-5.12],[right,gz-5.12],[right,edge],[-62.04,edge],[-62.04,s.layout.space.z]];
        for(let i=1;i<route.length;i++){
          const [a,c]=route[i-1],[d,e]=route[i],n=Math.ceil(Math.hypot(d-a,e-c)/1.3);
          const q=t=>point(a+gap+(d-a)*t,c+gap+(e-c)*t,.035);
          for(let m=0;m<n;m++)rod(q(m/n),q((m+1)/n),.036,j===2?'744f3d':charcoal);
        }
      }
    }
    forest();for(const segment of s.layout.fence)fence(segment);
    function serviceSet(type,id=type||'wc'){
      const {food:f,wc:w}=site;
      const ivory='bebcb0', petrol='335660', bright='759797', inset='19292e', rubber='21262a',
        powder='71919a', burnt='bc7150', trim='b08e64', zinc='8eadae';
      // Non-glTF dressing uses the existing drawn-in-venue batch. Each rounded
      // enclosure is lofted through purpose-shaped mould profiles rather than
      // hard-edged cubes or oversized "hero" details.
      function ring(x,y,z,rx,rz,r,n=7){
        const pts=[];
        for(let q=0;q<4;q++)for(let i=0;i<=n;i++){
          const a=(q+i/n)*Math.PI/2;
          const sx=q===0||q===3?1:-1,sz=q<2?1:-1;
          pts.push([x+sx*(rx-r)+r*Math.cos(a),y,z+sz*(rz-r)+r*Math.sin(a)]);
        }
        return pts;
      }
      function shell(x,y,z,profile,color,mat=15,n=7){
        let prev=null,py=y;
        for(const [height,rx,rz,r] of profile){
          const rs=ring(x,y+height,z,rx,rz,r,n);
          if(prev) for(let k=0;k<rs.length;k++){
            const j=(k+1)%rs.length;
            const a=rs[k],q=rs[j],u=q[2]-a[2],v=a[0]-q[0];
            const d=Math.hypot(u,v),nn=d||1;
            const lit=.81+.22*Math.max(0,(-u*.74+v*.67)/nn)+.10*Math.max(0,u/nn)
              +(y+height-py<.06?.075:0);
            face(prev[k],prev[j],q,a,tint(color,lit),mat);
          }
          prev=rs;py=y+height;
        }
        for(let k=0;k<prev.length;k++){
          const a=prev[k],q=prev[(k+1)%prev.length],c=[x,py,z];
          face(a,q,c,c,tint(color,1.16),mat);
        }
      }
      function wall(x,y,z,offset,width,height,tile,fromWest=true,col='ffffff',mode=1){
        const xx=x+offset,sgn=fromWest?1:-1;
        face([xx,y,z-sgn*width/2],[xx,y,z+sgn*width/2],[xx,y+height,z+sgn*width/2],
          [xx,y+height,z-sgn*width/2],col,mode,1,tile);
      }
      function rivet(a,sgn,r=.015,c=zinc){
        rod(a,add(a,[sgn*.008,0,0]),r,c,15,10,r*.64);
      }
      function curbTrack(x,z,w,d,tone){
        const y=floor(x,z)+.029;
        blob(x,y,z,w,d,tone,.73,12);
      }
      if(!type||type==='food'){
        const {x,z}=f,y=floor(x,z),p=(xx,yy,zz)=>[x+xx,y+yy,z+zz];
        b.task(([u,h,w])=>wash(u-x,-1.59,.56,.25)*wash(w-z,-1.79,.72,.27)*wash(h-y,.99,2.65,.31));
        curbTrack(x,z,1.53,2.42,'0b141a');
        // Chassis, axles and canvas mudflaps. Tire section has bead, shoulder,
        // sidewall and flat tread rings; hubs carry real lug geometry.
        for(const k of [-1,1]){
          box(x+k*.73,y+.37,z, .12,.21,4.1,'292d2f',15);
          for(const zz of [-1.28,1.45]){
            for(const [a,r,q,m,c] of [[.762,.231,.818,.316,rubber],[.818,.316,.911,.339,'252a2f'],
              [.911,.339,.998,.332,'272c31'],[.998,.332,1.026,.278,'303538'],[1.026,.278,1.031,.205,'343739']])
              rod(p(k*a,.348,zz),p(k*q,.348,zz),r,c,15,38,m);
            rod(p(k*1.032,.348,zz),p(k*1.036,.348,zz),.198,'777f80',15,36,.192);
            rod(p(k*1.037,.348,zz),p(k*1.043,.348,zz),.165,'333e46',15,36,.157);
            rod(p(k*1.044,.348,zz),p(k*1.05,.348,zz),.080,zinc,15,22,.063);
            for(let i=0;i<6;i++){
              const a=i*TAU/6; rivet(p(k*1.047,.348+.113*Math.cos(a),zz+.113*Math.sin(a)),k,.014,ivory);
            }
            for(let i=0;i<33;i++){
              const a=i*TAU/33,c=Math.cos(a),v=Math.sin(a);
              rod(p(k*.90,.348+c*.340,zz+v*.340),p(k*.987,.348+c*.334,zz+v*.334),.006,'13191f',15,5);
            }
            box(x+k*.963,y+.10,z+zz-.365,.118,.33,.065,'20272c',15);
            // Pressed fenders hugging the upper tire arc.
            for(let i=0;i<16;i++){
              const a=Math.PI*i/16,b=Math.PI*(i+1)/16,outer=.395,inner=.350;
              const fz=(e,r)=>zz+Math.cos(e)*r,fy=(e,r)=>.348+Math.sin(e)*r;
              face(p(k*.80,fy(a,outer),fz(a,outer)),p(k*1.057,fy(a,outer),fz(a,outer)),
                p(k*1.057,fy(b,outer),fz(b,outer)),p(k*.80,fy(b,outer),fz(b,outer)),petrol,15);
              face(p(k*1.057,fy(a,inner),fz(a,inner)),p(k*1.057,fy(a,outer),fz(a,outer)),
                p(k*1.057,fy(b,outer),fz(b,outer)),p(k*1.057,fy(b,inner),fz(b,inner)),bright,15);
            }
          }
        }
        // Riveted panel van conversion and service hatch. Recess is a true
        // opening with a visible back, shelf, sinks and prep equipment.
        shell(x,y,z-.50,[[.68,1.00,1.57,.128],[.746,1.064,1.621,.145],[.86,1.064,1.621,.145]],
          inset,15);
        shell(x,y,z-.50,[[.85,1.064,1.621,.145],[1.31,1.064,1.621,.145],[1.347,1.021,1.593,.127]],petrol,16);
        shell(x,y,z-.50,[[2.39,1.048,1.612,.162],[2.57,1.061,1.617,.163],[2.65,.999,1.56,.162],
          [2.692,.916,1.502,.159],[2.705,.73,1.37,.16]],powder,15);
        box(x+.947,y+1.306,z-.50,.171,1.121,3.02,petrol,16);
        for(const q of [-1.991,1.001])box(x,y+1.304,z+q,1.96,1.101,.159,petrol,16);
        for(const [x0,z0,d] of [[-1.018,-1.806,.44],[-1.018,.759,.556]]){
          box(x+x0,y+1.303,z+z0,.084,1.101,d,petrol,16);
          for(const o of [-d*.345,d*.345])for(let j=0;j<6;j++)rivet(p(-1.064,1.375+j*.185,z0+o),-1);
        }
        // Folded aluminum reveals and weather gasket; recessed louvers.
        for(const pz of [-1.567,.451]){
          box(x-1.047,y+1.313,z+pz,.08,1.114,.076,inset,15);
          box(x-1.084,y+1.352,z+pz,.018,1.048,.03,zinc,16);
        }
        for(const h of [1.304,2.406])box(x-1.057,y+h,z-.56,.103,.064,2.11,zinc,16);
        for(let j=0;j<12;j++)box(x-1.064,y+1.356+j*.068,z-1.84,.018,.023,.172,'265059',15);
        // Awning slopes slightly out at 2.21m, clear of the lane on foot.
        const A=p(-1.056,2.395,-1.578), B=p(-1.056,2.395,.462), C=p(-1.625,2.244,.462), D=p(-1.625,2.244,-1.578);
        face(A,B,C,D,'476e72',15);face(add(A,[0,-.038,0]),add(B,[0,-.038,0]),add(C,[0,-.038,0]),add(D,[0,-.038,0]),ivory,15);
        for(const [a,b] of [[A,D],[B,C],[C,D],[A,B]])rod(a,b,.02,petrol,15,12);
        for(const dz of [-1.53,.399]){
          rod(p(-1.067,1.965,dz),p(-1.58,2.226,dz),.013,zinc,15,10);
          rod(p(-1.157,2.015,dz),p(-1.539,2.206,dz),.021,inset,15,12);
        }
        box(x-1.171,y+1.303,z-.556,.392,.079,2.199,'627774',16);
        box(x-1.367,y+1.334,z-.556,.026,.047,2.211,ivory,16);
        for(const dz of [-1.36,.254])rod(p(-1.07,1.09,dz),p(-1.335,1.312,dz),.023,iron,15,11);
        box(x-.29,y+1.322,z-.554,1.40,.063,2.11,'a3a7a0',16);
        box(x+.34,y+1.398,z-.62,.026,.97,2.06,'667d7b',16);
        for(let i=0;i<8;i++){
          const zz=-1.52+i*.263;
          box(x+.309,y+1.431,z+zz,.024,.907,.010,'bac0b4',16);
        }
        for(const zz of [-.987,.05]){
          box(x+.037,y+1.374,z+zz,.61,.136,.61,'233639',16);
          box(x+.039,y+1.508,z+zz,.57,.016,.572,zinc,16);
          for(let j=0;j<7;j++)box(x-.220+j*.086,y+1.526,z+zz,.028,.012,.546,'4c5350',15);
        }
        rod(p(.243,1.523,-.051),p(.243,1.725,-.051),.023,zinc,15,12);
        rod(p(.243,1.725,-.051),p(.075,1.725,-.051),.02,zinc,15,12);
        rod(p(.075,1.725,-.051),p(.075,1.682,-.051),.019,zinc,15,12);
        bottle(x-.42,y+1.397,z-1.421,'8d4f35',.053,.25);
        bottle(x-.32,y+1.397,z-1.306,'849256',.048,.235);
        for(let i=0;i<5;i++)box(x-.514,y+1.398+i*.018,z+.290,.31,.012,.187,'dbd1aa',4);
        for(const zz of [-1.22,.124]){
          // Glazed tubes sit below the soffit; both are visible from the side and aisle.
          rod(p(-.925,2.307,zz-.254),p(-.925,2.307,zz+.254),.032,gunmetal,15,12);
          rod(p(-.951,2.282,zz-.212),p(-.951,2.282,zz+.212),.026,'ffe3b7',2,12);
          halo(p(-.953,2.273,zz),.70,'ffd4a3',.29);
        }
        if((s.serviceUnits?.[id]?.tier??(id==='food'?s.services?.food?.tier:1))>1){
          box(x-.246,y+1.406,z+.671,.62,.23,.497,inset,15);
          box(x-.238,y+1.629,z+.671,.56,.028,.462,zinc,16);
          for(let j=0;j<5;j++)box(x-.445+j*.101,y+1.665,z+.673,.072,.016,.42,'484c46',15);
        }
        // Cab with tapered windshield, divided glass, horns, mirrors and
        // understated paint trim echoing the entry and the existing bar.
        shell(x,y,z+1.59,[[.652,.998,.56,.16],[.78,1.037,.562,.148],[1.25,1.035,.56,.143]],
          petrol,16);
        shell(x,y,z+1.552,[[2.06,1.025,.506,.151],[2.16,1.012,.504,.148],[2.21,.916,.454,.137]],petrol,16);
        for(const k of [-1,1]){
          face(p(k*1.019,1.249,1.114),p(k*1.025,1.25,2.057),p(k*.989,2.073,1.905),p(k*1.017,2.088,1.135),'263e46',16);
          face(p(k*1.028,1.441,1.175),p(k*1.037,1.431,1.989),p(k*.996,2.007,1.880),p(k*1.021,2.011,1.176),'567b83',16);
          box(x+k*1.028,y+1.298,z+1.43,.018,.035,.148,zinc,16);
          rod(p(k*.997,1.737,1.86),p(k*1.076,1.729,1.96),.019,inset,15,10);
          box(x+k*1.054,y+1.661,z+1.977,.041,.184,.126,'36444c',16);
          box(x+k*.698,y+.891,z+2.148,.342,.212,.025,zinc,16);
          box(x+k*.698,y+.917,z+2.162,.285,.142,.012,'b2986e',8);
          box(x+k*.716,y+.725,z+2.148,.218,.081,.024,burnt,8);
        }
        face(p(-.933,1.233,2.108),p(.933,1.233,2.108),p(.825,2.072,1.920),p(-.825,2.072,1.920),inset,16);
        face(p(-.860,1.293,2.102),p(.855,1.293,2.102),p(.788,2.014,1.935),p(-.787,2.014,1.935),'618b95',16);
        rod(p(0,1.291,2.108),p(0,2.03,1.934),.014,inset,15,12);
        for(const side of [-1,1])rod(p(side*.58,1.332,2.098),p(side*.162,1.515,2.058),.012,inset,15,10);
        box(x,y+.829,z+2.153,.839,.272,.021,inset,15);
        for(let i=0;i<6;i++)box(x,y+.848+i*.034,z+2.169,.773,.011,.012,zinc,15);
        box(x,y+.605,z+2.119,1.87,.098,.075,'707976',16);
        wall(x,y+2.473,z-.556,-1.061,2.378,.159,'foodSign');
        wall(x,y+.93,z-.558,-1.072,2.601,.351,'foodStripe');
        wall(x,y+1.453,z-.51,1.036,2.500,.661,'foodSide',false);
        for(const h of [.898,1.258])rod(p(-1.068,h,-1.997),p(-1.068,h,1.037),.008,trim,15,9);
        for(const h of [1.677,1.747,1.817])box(x+.606,y+h,z-2.13,.562,.012,.045,'242e35',15);
        box(x+.41,y+2.696,z-.766,.519,.072,.635,petrol,15);
        for(let j=0;j<6;j++)box(x+.241+j*.066,y+2.772,z-.766,.026,.032,.522,zinc,15);
      }
      if(!type||type==='wc'){
        const used=(s.serviceUnits?.[id]?.units??s.services?.wc?.units??1)>=2?2:1;
        b.task(([x,h,z])=>{
          const i=Math.max(0,Math.min(used-1,Math.round((z-w.z)/w.gap))),zz=w.z+i*w.gap;
          return wash(x-w.x,.19,.91,.28)*wash(z-zz,-.68,.68,.22)*wash(h-floor(w.x,zz),.58,2.54,.49);
        });
        for(let i=0;i<used;i++){
          const z=w.z+i*w.gap,x=w.x,y=floor(x,z),q=(xx,yy,zz)=>[x+xx,y+yy,z+zz];
          const col=i===0?'395d68':'445a68';
          curbTrack(x,z,.96,.91,'10171b');
          // Rounded rotomoulded polymer; separate base, door, gutter and domed roof.
          shell(x,y,z,[[.00,.569,.574,.092],[.035,.628,.611,.114],[.11,.649,.632,.12],[.162,.63,.615,.116]],
            '343a42',17);
          shell(x,y,z,[[.157,.625,.61,.099],[.234,.641,.614,.104],[.325,.641,.614,.104],
            [2.09,.631,.615,.1],[2.19,.611,.6,.10],[2.251,.579,.58,.11]],col,17);
          shell(x,y,z,[[2.193,.609,.601,.115],[2.221,.658,.644,.135],[2.257,.66,.644,.135],
            [2.315,.632,.615,.141],[2.396,.533,.531,.169],[2.426,.38,.406,.182]],ivory,15,9);
          for(const k of [-1,1]){
            for(let j=0;j<5;j++){
              const xx=-.455+j*.214,hh=1.67+(j%2)*.11;
              rod(q(xx,.354,k*.606),q(xx,.395,k*.634),.016,tint(col,.87),17,12);
              rod(q(xx,.395,k*.626),q(xx,hh,k*.626),.026,tint(col,1.15),17,16,.022);
              rod(q(xx,hh,k*.626),q(xx,hh+.051,k*.603),.022,tint(col,.92),17,11,.008);
            }
            for(let j=0;j<7;j++){
              const xx=-.359+j*.107;
              box(x+xx,y+2.018,z+k*.618,.075,.040,.016,'283342',15);
              box(x+xx,y+2.047,z+k*.627,.073,.011,.011,'a4a8a0',15);
            }
          }
          box(x+.624,y+.222,z,.055,1.9,1.09,inset,15);
          box(x+.657,y+.271,z,.019,1.813,.981,col,17);
          // Door gasket and recessed ribs. Hinges and latch are actual tubes.
          for(const k of [-1,1]){
            rod(q(.665,.295,k*.497),q(.665,2.053,k*.497),.013,'496273',15,12);
          }
          for(let j=0;j<3;j++){
            const d=-.26+j*.257;
            box(x+.67,y+.39,z+d,.012,.58,.201,tint(col,.79),17);
            rod(q(.677,.413,d+.105),q(.677,.936,d+.105),.012,tint(col,1.11),17,10);
          }
          for(const h of [.421,1.124,1.788]){
            rod(q(.677,h,.448),q(.677,h+.11,.448),.025,'2a3640',15,16);
            rod(q(.689,h+.012,.452),q(.689,h+.106,.452),.018,zinc,15,16);
            rivet(q(.687,h+.044,.402),1,.012,zinc);
          }
          for(const h of [1.042,1.218])rod(q(.672,h,-.317),q(.714,h,-.317),.024,zinc,15,16);
          rod(q(.713,1.048,-.317),q(.713,1.222,-.317),.022,'373d40',15,17);
          rivet(q(.679,1.285,-.322),1,.021,zinc);
          box(x+.47,y+.069,z,.511,.103,.819,'273038',15);
          for(let j=0;j<5;j++)box(x+.374+j*.066,y+.176,z,.022,.013,.732,zinc,15);
          wall(x,y+1.441,z,.677,.665,.315,'wcSign',false);
          wall(x,y+1.922,z-.272,.672,.192,.078,i===0?'wcOne':'wcTwo',false);
          const vent=q(-.426,2.357,.36);
          lathe(vent,[[0,.084],[.083,.084],[.108,.105],[.118,.103],[.128,.04],[.131,0]],
            '778b8f',15,24);
        }
        for(let i=0;i<used;i++)lamp(point(w.x+.67,w.z+i*w.gap+.31,2.29),.075,'c7eadc');
      }
    }
    emit('gate',entrance);emit('stage',stage);emit('generator',plant);
    if(!f){b.service('bar',bar);b.service('food',()=>serviceSet('food'));b.service('wc',()=>serviceSet('wc'));}
    else{
      for(const id of Object.keys(f)){
        const kind=root.PVT_RAVE_BUILD.group(id);
        if(root.PVT_RAVE_BUILD.table[id]?.decor)emit(id,()=>{
          const y=floor(0,0),k=root.PVT_RAVE_BUILD.table[id];
          if(k.art){root.PVT_RAVE_DECOR_ART.draw(k.decor,b,{y,time:0,reduced:false,pass:'static'});return;}
          if(root.PVT_RAVE_BUILD.table[id].decor==='banco'){
            root.PVT_RAVE_DECOR_ART.parkBench(
              (x,h,z,w,dy,d,c,k)=>box(x,y+h,z,w,dy,d,c,k),
              (x,z)=>floor(x,z)-y,timber,iron);
          }else{
            const a=[0,y-.012,0];
            lathe(a,[[0,.206],[.042,.225],[.68,.262],[.714,.269],[.731,.249]],
              '345c58',15,16);
            lathe(a,[[.683,.26],[.692,.283],[.793,.283],[.814,.259],[.814,.195],[.788,.183],[.708,.183]],
              '454e53',15,16);
            lathe(a,[[.69,.186],[.69,0]],'202829',0,16);
            lathe(a,[[.60,.258],[.623,.261]],'a58965',15,16);
          }
        });
        if(kind==='bar')emit(id,()=>b.service(id,()=>bar(id)));
        if(kind==='food'||kind==='wc')emit(id,()=>b.service(id,()=>serviceSet(kind,id)));
      }
      if(f.generator&&f.stage){
        const a=f.generator.at(-68.36,-5.12),z=f.stage.at(-62.04,s.layout.space.z);
        const n=Math.max(1,Math.ceil(Math.hypot(z.x-a.x,z.z-a.z)/.72));
        for(let j=0;j<2;j++){
          const run=t=>point(a.x+(z.x-a.x)*t+j*.09,a.z+(z.z-a.z)*t,.041);
          for(let i=0;i<n;i++)rod(run(i/n),run((i+1)/n),.034,j?'744f3d':charcoal,15,6);
        }
      }
    }
    if(world.depot&&s.depot){
      const d=world.depot;
      if(d.route)track(d.route.map(({x,z})=>[x,z]),3.45,'8b6b55',.56);
      if(d.walk)track(d.walk.map(({x,z})=>[x,z]),1.48,'987457',.43);
      root.PVT_RAVE_DEPOT_ART.house(b,floor,d,s.depot);
    }
    emit('bosque',()=>root.PVT_RAVE_BOSQUE?.build(b,floor,s.bosque));
    const backstage=site=>root.PVT_RAVE_BACKSTAGE.build({b,floor,site,lamp,festoon,board,point,track,post,state:s});
    if(f){
      const art=S.plan({tier:2});
      emit('office',()=>backstage({...art,circus:null}));
      emit('circus',()=>backstage({...art,cabin:null}));
    }else backstage(site);
    if(world.camping)root.PVT_RAVE_CAMPING.draw(b,ground,track,festoon);
    if(s.mythBeach)root.PVT_RAVE_MITOS.beachKit(b,ground,root.PVT_RAVE_LITORAL);
    return b;
  }
  root.PVT_RAVE_SET=Object.freeze({assemble,gateKit});
})(globalThis);

/* ASTRA_QA_FOG_MACHINE_set */
