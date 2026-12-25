/* R28 Litoral ambient road fleet. Metres; local +Z is forward.
 * Rendering only: no own clock, traffic state, saves, assets, or scene hooks.
 */
(function(root){
  'use strict';
  const {tint}=root.PVT_RAVE_MESH, meshes=new Map();
  const colors={
    hatch:['829a83','aab2ac','aa7765','5c83a1','a79767','82758d'],
    pickup:['81928d','537b7e','a38464','7d5e54'],
    truck:['c1bba1','90a2a5','b39e82','969fa5'],
    party:['7c535d','476672','8d7d64','635b85']
  };
  const specs={
    hatch:{w:.78,l:1.82,r:.265,ax:[-1.12,1.12],hood:.75},
    party:{w:.86,l:2.03,r:.285,ax:[-1.26,1.31],hood:.78},
    pickup:{w:.94,l:2.36,r:.33,ax:[-1.49,1.47],hood:1.03},
    truck:{w:1.045,l:2.81,r:.41,ax:[-1.68,1.78],hood:1.14}
  };
  const glass='2c414b', trim='222b2e', rubber='22252a', alloy='7d8b90', dark='353d40';
  function variant(id,palette){
    const s=String(id??''); let n=2166136261;
    for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);
    return (n>>>0)%palette.length;
  }
  function build(kind,paint){
    const {w,l,r,ax,hood}=specs[kind], cargo=kind==='truck', pickup=kind==='pickup', party=kind==='party';
    const faces=[], lamps=[];
    const f=(a,b,c,d,col,m=15)=>faces.push([a,b,c,d,col,m]);
    // Rings run around the car from left rear to right rear.
    function ring(x,y,front,rear,chamfer){
      return [[-x,y,rear+chamfer],[-x,y,front-chamfer],[-x+chamfer,y,front],[x-chamfer,y,front],
        [x,y,front-chamfer],[x,y,rear+chamfer],[x-chamfer,y,rear],[-x+chamfer,y,rear]];
    }
    const lower=ring(w*.96,r*.9,l-.055,-l+.055,.11), middle=ring(w,hood-.15,l-.02,-l+.015,.12),
      upper=ring(w*.91,hood,l-.135,-l+.13,.135);
    for(let i=0;i<8;i++){
      const j=(i+1)%8, k=i===0||i===4?1:i===2||i===6?.8:.9;
      f(lower[i],lower[j],middle[j],middle[i],tint(paint,k*.9));
      f(middle[i],middle[j],upper[j],upper[i],tint(paint,k*1.12));
    }
    const panel=(x,y,a,b,col)=>f([-x,y,a],[x,y,a],[x,y,b],[-x,y,b],col);
    const lid=tint(paint,1.13);
    f(upper[0],upper[1],upper[4],upper[5],lid);
    f(upper[1],upper[2],upper[3],upper[4],lid);
    f(upper[5],upper[6],upper[7],upper[0],lid);
    // Each cabin has separate pillars, roof and windows instead of painted cubes.
    const baseF=cargo?l-.23:pickup?.8:party?.9:.81,baseR=cargo?.65:pickup?-.74:-l+.16;
    const topF=cargo?l-.6:pickup?.44:party?.39:.46,topR=cargo?.74:pickup?-.65:party?-1.23:-1.4;
    const roofY=cargo?2.37:pickup?1.82:party?1.45:1.52, topW=w*(cargo?.89:.79), baseW=w*.895;
    const windshield=(front,z,zTop)=>{
      f([-baseW,hood,z],[baseW,hood,z],[topW,roofY,zTop],[-topW,roofY,zTop],paint);
      const p=(s,t)=>[s*(baseW+(topW-baseW)*t)*.87,hood+(roofY-hood)*t,z+(zTop-z)*t+(front?.007:-.007)];
      f(p(-1,.1),p(1,.1),p(1,.89),p(-1,.89),glass);
      if(front)f(p(-.93,.8),p(.93,.8),p(.93,.87),p(-.93,.87),'536b73');
    };
    windshield(true,baseF,topF);windshield(false,baseR,topR);
    panel(topW,roofY,topF,topR,tint(paint,1.24));
    const sideWindow=(s,t,h,off=0)=>[s*(baseW+(topW-baseW)*h+off),hood+(roofY-hood)*h,
      baseR+(topR-baseR)*h+(baseF-baseR+((topF-topR)-(baseF-baseR))*h)*t];
    for(const s of [-1,1]){
      const p=(t,h,o)=>sideWindow(s,t,h,o);
      f(p(0,0),p(1,0),p(1,1),p(0,1),paint);
      for(const [a,b] of cargo?[[.13,.89]]:[[.08,.47],[.51,.9]])f(p(a,.16,.009),p(b,.16,.009),p(b,.86,.009),p(a,.86,.009),glass);
      const side=(z,y)=>[s*w+.004,y,z];
      f(side(-l+.2,hood-.23),side(l-.3,hood-.23),side(l-.29,hood-.189),side(-l+.19,hood-.189),trim);
      f(side(-.15,hood-.13),side(.02,hood-.13),side(.02,hood-.10),side(-.15,hood-.10),alloy);
      // Low-profile mirror projected just outside the body seam.
      const mirrorX=w+(cargo?.069:.055), mirrorZ=baseF-.19;
      f([s*w*.86,hood+.13,mirrorZ],[s*mirrorX,hood+.13,mirrorZ],[s*mirrorX,hood+.224,mirrorZ],[s*w*.86,hood+.204,mirrorZ],dark);
      f([s*w*.91,hood+.143,mirrorZ-.008],[s*(mirrorX-.012),hood+.143,mirrorZ-.008],[s*(mirrorX-.012),hood+.205,mirrorZ-.008],[s*w*.91,hood+.193,mirrorZ-.008],'6b848a');
    }
    if(cargo||pickup){
      const cw=cargo?1.038:.84, back=-l+.09, front=cargo?.53:-.8;
      const bottom=cargo?.76:hood+.006, top=cargo?2.94:hood+.23;
      const a=(s,y,z)=>[s*cw,y,z];
      f(a(-1,bottom,back),a(1,bottom,back),a(1,top,back),a(-1,top,back),tint(paint,.91));
      for(const s of [-1,1]){
        f(a(s,bottom,back),a(s,bottom,front),a(s,top,front),a(s,top,back),tint(paint,1.04));
        if(cargo)f([s*(cw+.004),top-.26,back+.15],[s*(cw+.004),top-.26,front-.12],
          [s*(cw+.004),top-.11,front-.12],[s*(cw+.004),top-.11,back+.15],'76847e');
        else f([s*(cw-.035),bottom,back],[s*(cw-.035),bottom,front],[s*(cw-.035),top,front],[s*(cw-.035),top,back],dark);
      }
      f(a(1,bottom,front),a(-1,bottom,front),a(-1,top,front),a(1,top,front),paint);
      if(cargo){
        panel(cw,top,front,back,tint(paint,1.19));
        const p=(x,y,offset=.008)=>[x,y,back-offset];
        f(p(-.86,bottom+.13),p(.86,bottom+.13),p(.86,top-.08),p(-.86,top-.08),'7a8180');
        for(let i=0;i<12;i++){
          const y=bottom+.19+i*.154;
          f(p(-.843,y,.014),p(.843,y,.014),p(.843,y+.018,.014),p(-.843,y+.018,.014),'566465');
        }
      }else{
        panel(cw-.036,bottom+.012,front,back,'394647');
        for(const s of [-1,1])f(a(s,top,back),a(s,top,front),[(cw-.035)*s,top,front],[(cw-.035)*s,top,back],alloy);
      }
    }
    const plate=(z,x,y,dx,h,c,m=15)=>f([x-dx,y,z],[x+dx,y,z],[x+dx,y+h,z],[x-dx,y+h,z],c,m);
    // Front grille and honest legal-looking lighting, not emergency beacons.
    plate(l+.009,0,hood-(cargo?.46:.167),w*.55,cargo?.44:.147,trim);
    plate(l+.017,0,hood-.125,w*.44,.018,alloy);
    if(cargo)for(let i=0;i<3;i++)plate(l+.017,0,hood-.218-i*.086,w*.46,.021,alloy);
    plate(-l-.015,0,hood-.274,.119,.061,'c5c3a6');
    for(const end of [-1,1]){
      plate(end*(l+.015),0,r*.96,w*.78,.086,dark);
      for(const s of [-1,1]){
        const x=s*w*.711,z=end*(l+.022),y=hood-.12;
        plate(z,x,y-.022,w*.148,.129,trim);
        if(end>0)plate(z+.003,x,y,w*.122,.088,party?'e6f9ff':'fff0c4',8);
        else{
          plate(z-.003,x,y,w*.122,.085,'ae392d',8);
          lamps.push([x,y,z-.009,w*.109]);
        }
      }
    }
    if(party){
      for(const s of [-1,1])f([s*.28,roofY+.009,topR+.09],[s*.34,roofY+.009,topR+.09],
        [s*.34,roofY+.009,topF-.07],[s*.28,roofY+.009,topF-.07],'384549');
    }
    return {faces,lamps};
  }
  // Fit a rigid body to the four tyre contacts, retaining the simulation heading.
  function roadFrame(floor,x,z,c,s,track,rear,front){
    const sample=(a,d)=>floor(x+c*a+s*d,z-s*a+c*d);
    const l=sample(-track,rear),r=sample(track,rear),L=sample(-track,front),R=sample(track,front);
    const bound=t=>Math.max(-.35,Math.min(.35,t));
    const pitch=bound((L+R-l-r)/(2*(front-rear))),roll=bound((r+R-l-L)/(4*track));
    const y=(l+r+L+R)*.25-pitch*(front+rear)*.5;
    if(!Number.isFinite(y)){
      const g=floor(x,z);
      return (a,h,d)=>[x+c*a+s*d,g+h,z-s*a+c*d];
    }
    const f=1/Math.hypot(1,pitch),up=1/Math.hypot(1,pitch,roll);
    return (a,h,d)=>{
      const u=a*up/f-h*roll*up,v=d*f-h*pitch*up-a*roll*pitch*up*f;
      return [x+c*u+s*v,y+a*roll*up*f+h*up+d*pitch*f,z-s*u+c*v];
    };
  }
  function draw(b,floor,rows,opt={}){
    for(const row of rows||[]){
      if(!row||!Number.isFinite(row.x)||!Number.isFinite(row.z)||!Number.isFinite(row.yaw))continue;
      const {x,z,yaw}=row,g=floor(x,z),c=Math.cos(yaw),s=Math.sin(yaw);
      if(!Number.isFinite(g))continue;
      const kind=row.kind==='truck'||row.kind==='pickup'?row.kind:row.party?'party':'hatch';
      const pal=colors[kind],index=variant(row.id,pal),key=kind+index;
      if(!meshes.has(key))meshes.set(key,build(kind,pal[index]));
      const {faces,lamps}=meshes.get(key),{w,l,r,ax,hood}=specs[kind];
      const p=roadFrame(floor,x,z,c,s,w-.075,...ax),pt=v=>p(...v);
      b.face(p(-w-.1,.025,l+.18),p(w+.1,.025,l+.18),p(w+.1,.025,-l-.18),p(-w-.1,.025,-l-.18),'070d11',6,.52);
      for(const [a,v,d,e,col,m] of faces)b.face(pt(a),pt(v),pt(d),pt(e),col,m);
      const angle=(Number.isFinite(row.dist)?row.dist:0)/r;
      for(const side of [-1,1])for(const az of ax){
        const inner=p(side*(w-.22),r,az),outer=p(side*(w-.012),r,az);
        // Mesh.rod emits only the lateral wall. Close tyre and rim separately.
        b.rod(inner,outer,r,rubber,0,12);
        b.rod(outer,p(side*(w-.009),r,az),r,rubber,0,12,0);
        b.rod(p(side*(w-.008),r,az),p(side*(w+.008),r,az),r*.60,alloy,0,10,0);
        const u=side*(w+.012),j=r*.32,k=r*.19;
        const a=p(u,r+Math.cos(angle)*j,az+Math.sin(angle)*j),v=p(u,r-Math.cos(angle)*j,az-Math.sin(angle)*j);
        const d=p(u,r-Math.sin(angle)*k,az+Math.cos(angle)*k),e=p(u,r+Math.sin(angle)*k,az-Math.cos(angle)*k);
        b.face(a,d,v,e,'354551',15);
      }
      // R29 access is a right exit (vehicle-local -X, facing +Z).
      if(row.turn && Math.cos((opt.time||0)*Math.PI*3)>0){
        for(const end of [-1,1]){
          const u=-w*.884,h=hood-.10,d=end*(l+.034);
          b.face(p(u-.045,h,d),p(u+.045,h,d),p(u+.045,h+.08,d),p(u-.045,h+.08,d),'ffac34',8);
          b.halo(p(u,h+.04,d),.21,'ff9f27',.48);
        }
      }
      // brake tells traffic stop from movement; front lamps stay on.
      for(const [u,h,d,half] of lamps){
        const rgb=row.stop?'ef4637':'a82825',brightness=row.stop?.37:.15;
        b.face(p(u-half,h+.004,d),p(u+half,h+.004,d),p(u+half,h+.068,d),p(u-half,h+.068,d),rgb,8);
        b.halo(p(u,h+.033,d),row.stop?.19:.105,rgb,brightness);
        b.halo(p(u,hood-.074,l+.042),.19,kind==='party'?'c4eaff':'ffe4ae',.31);
      }
    }
  }
  root.PVT_RAVE_TRAFFIC_ART=Object.freeze({draw,roadFrame});
})(typeof window==='undefined'?globalThis:window);
