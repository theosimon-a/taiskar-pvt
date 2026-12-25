/* R20 exterior logistics. Game state stays in the depot and route modules.
 * +Z is the access façade. Mesh coordinates use metres in the native scene.
 * site: {x,z,roadZ,inboundX,bayX,bayZ,halfWidth?,halfDepth?,route?}
 * view: {tier,stock,orders,codes,tierIndex?}; orders may be IDs or rows.
 */
(function(root){
  'use strict';
  const M=root.PVT_RAVE_MESH,{TAU,tint}=M;
  const dark='1d2a2e',zinc='889699',wood='73513d',amber='c09450',teal='37817a';
  const prod=Object.freeze({water:'54bcef',drink:'d785b1',isotonic:'abd563',meal:'edab57',veggie:'68cc91'});
  const fleet=[
    {color:'54645d',stripe:'d8b575',name:'ECO',hz:1.13},
    {color:'425b75',stripe:'89b0d5',name:'REG',hz:1.52},
    {color:'486967',stripe:'97daca',name:'PRI',hz:1.88},
    {color:'814950',stripe:'feb57e',name:'EXP',hz:2.27}
  ];
  const known=['water','drink','isotonic','meal','veggie'];
  const sat=(x)=>Math.max(0,Math.min(1,x));
  const n=(x,d)=>Number.isFinite(x)?x:d;
  const kindColor=(sku,codes)=>{
    const c=codes?.[sku],v=typeof c==='string'?c:(c?.hex||c?.color);
    return /^#?[0-9a-f]{6}$/i.test(v||'')?v.replace(/^#/,''):prod[sku]||'ffd783';
  };
  const glyphs={
    F:['11111','10000','10000','11110','10000','10000','10000'],
    V:['10001','10001','10001','10001','10001','01010','00100'],
    A:['01110','10001','10001','11111','10001','10001','10001'],
    C:['01111','10000','10000','10000','10000','10000','01111'],
    D:['11110','10001','10001','10001','10001','10001','11110'],
    E:['11111','10000','10000','11110','10000','10000','11111'],
    G:['01111','10000','10000','10111','10001','10001','01111'],
    I:['111','010','010','010','010','010','111'],
    K:['10001','10010','10100','11000','10100','10010','10001'],
    O:['01110','10001','10001','10001','10001','10001','01110'],
    P:['11110','10001','10001','11110','10000','10000','10000'],
    R:['11110','10001','10001','11110','10100','10010','10001'],
    S:['01111','10000','10000','01110','00001','00001','11110'],
    T:['11111','00100','00100','00100','00100','00100','00100'],
    X:['10001','10001','01010','00100','01010','10001','10001'],
    ' ':['00','00','00','00','00','00','00']
  };
  function word(b,put,txt,top,size,color,mode=8){
    const total=[...txt].reduce((q,c)=>q+(glyphs[c]?.[0].length??2)+1,0)-1;
    let dx=-total*size/2;
    for(const c of txt){
      const rows=glyphs[c]||glyphs[' '];
      for(let j=0;j<rows.length;j++){
        const row=rows[j];let i=0;
        while(i<row.length){
          if(row[i]==='0'){i++;continue;}
          let k=i+1;while(row[k]==='1')k++;
          const y=top-j*size,x=dx+i*size,end=dx+k*size;
          b.face(put(x,y-size),put(end,y-size),put(end,y),put(x,y),color,mode);
          i=k;
        }
      }
      dx+=(rows[0].length+1)*size;
    }
  }
  function crate(b,q,u,h,v,w,d,col,lid='674d36'){
    const p=q(u,h,v),a=w*.59;
    b.box(...p,w,a,d,lid,4);
    for(const side of [-1,1]){
      const z=v+side*d*.509;
      for(const off of [-.35,.35])b.box(...q(u+w*off,h+.028,z),w*.09,a-.056,.019,'9a805d',4);
      b.box(...q(u,h+a*.47,z+side*.014),w*.29,a*.19,.015,col,8);
      b.box(...q(u+side*w*.485,h+a*.11,v),.033,a*.77,d*1.018,'2e3835',15);
    }
    for(let j=0;j<5;j++) b.box(...q(u,h+a,(v+(j-2)*d*.193)),w*.96,.027,d*.174,j%2?lid:'8c6a45',4);
    return a+.03;
  }
  const bay=Object.freeze({back:-.56,front:.74,low:.64,high:1.595,offset:.45,depth:.887,
    z:.09,levels:Object.freeze([.715,1.145])});
  function dimensions(site,view={}){
    const lv=Math.max(0,Math.min(4,n(view.tierIndex,n(view.tier,0))));
    return {lv,w:Math.min(2.09,n(site.halfWidth,1.55+lv*.135)),d:Math.min(1.24,n(site.halfDepth,1.23))};
  }
  const roofDeck=Object.freeze({height:3.72,width:2.70,length:2.70,offset:.10,slab:.10});
  function roofBerth(site,floor){
    return {x:site.x,z:site.z+roofDeck.offset,y:floor(site.x,site.z)+roofDeck.height,yaw:-Math.PI/2};
  }
  function fpvSlots(site,view,floor){
    if(!site||!view)return [];
    const {w,d}=dimensions(site,view);
    if(w<1.05||d<.86)return [];
    const y=floor(site.x,site.z);
    return bay.levels.map(h=>({position:[site.x-w+bay.offset,y+h+.104,site.z+bay.z],
      yaw:-Math.PI/2,pitch:0,roll:0,fov:66}));
  }
  function storage(b,q,box,w){
    const {back,front,low,high,depth,levels}=bay;
    const side=-w,mid=(back+front)*.5,span=front-back,t='526966';
    // Recessed rack: its sealed back, ends, roof and sill form a closed box
    // against the original wall; the external opening does not enter the depot.
    box(side+depth,low,mid,.10,high-low,span+.09,'4a4841',4);
    for(const z of [back,front]){
      box(side+depth*.50,low,z,depth+.10,high-low,.092,'4a4841',4);
      box(side-.091,low,z,.085,high-low,.086,t);
    }
    box(side+depth*.5,low-.08,mid,depth+.11,.085,span+.09,t);
    box(side+(depth-.10)*.5,high,mid,depth+.195,.081,span+.13,t);
    // Overhanging drip edge without projecting farther than the roof's eave.
    box(side-.152,high-.022,mid,.072,.079,span+.15,'293d40');
    for(const h of levels){
      box(side+depth*.49,h-.049,mid,depth-.052,.049,span-.074,'79664e',4);
      box(side+.037,h-.04,mid,.071,.04,span-.071,t);
      for(const z of [mid-.42,mid+.42])box(side+.40,h+.002,z,.52,.013,.045,'4d5151');
    }
    box(side-.11,high+.032,mid,.045,.163,.498,'18282b');
    word(b,(u,y)=>q(side-.135,y,mid+u),'FPV',high+.160,.014,'acd5c9',17);
  }
  function house(b,floor,site,view={}){
    if(!site)return;
    const {x,z}=site,y=floor(x,z),{lv,w,d}=dimensions(site,view);
    const e=2.37+lv*.075,peak=e+.66,hasRack=w>=1.05&&d>=.86;
    const q=(u,h,v)=>[x+u,y+h,z+v],box=(u,h,v,a,c,f,k,m=15)=>b.box(...q(u,h,v),a,c,f,k,m);
    const front=d+.075,foot=-.065;
    b.blob(x,y+.038,z,w*1.55,d*2.8,'081214',.69);
    // Brick plinth meets surveyed ground at each column.
    for(const v of [-d,d])for(let i=0;i<9;i++){
      const u=((i+.5)/9*2-1)*w,ground=floor(x+u,z+v)-.085;
      b.box(x+u,ground,z+v,w*2/9+.01,Math.max(.085,y+.035-ground),.205,'464d4c',17);
    }
    for(const u of [-w,w])for(let i=0;i<7;i++){
      const v=((i+.5)/7*2-1)*d,ground=floor(x+u,z+v)-.08;
      b.box(x+u,ground,z+v,.205,Math.max(.085,y+.035-ground),d*2/7+.01,'45504c',17);
    }
    // Timber studs, wave-metal shutter, painted receiving hatch and metal vents.
    box(0,foot,0,w*2+.18,.10,d*2+.19,'4c4540',4);
    box(0,.03,-d,w*2,e-.03,.13,'75523b',4);
    for(let j=0;j<15;j++){
      const k=(j+.5)/15,uu=(k*2-1)*w;
      box(uu,.13,-d-.072,w*.129,e-.15,.035,tint(wood,.86+.11*Math.cos(j*4.6)),4);
    }
    for(const s of [-1,1]){
      function sideRun(x,width,l,r,from,to,col){
        const segment=(a,b,u,v)=>{if(b>a&&v>u)box(x,u,(a+b)*.5,width,v-u,b-a,col,4);};
        if(s!==-1||!hasRack||r<=bay.back||l>=bay.front){segment(l,r,from,to);return;}
        const a=Math.max(l,bay.back),b=Math.min(r,bay.front);
        segment(l,a,from,to);segment(b,r,from,to);
        segment(a,b,from,bay.low);segment(a,b,bay.high,to);
      }
      sideRun(s*w,.16,-d,d,.03,e,'6a4f40');
      for(let i=0;i<12;i++){
        const v=((i+.5)/12*2-1)*d;
        sideRun(s*(w+.092),.038,v-d*.079,v+d*.079,.16,e-.03,tint(wood,.79+.18*Math.sin(i*3.7)));
      }
      for(const h of [.13,e-.17])box(s*(w+.113),h,0,.062,.112,2*d,'5a6a66',15);
      for(const at of [-d,d]){
        box(s*w,-.05,at,.236,.23,.236,'5e6965',15);
        box(s*w,.18,at,.16,e-.14,.16,'79523d',4);
        box(s*w,2.22,at,.22,.118,.223,'24373a');
      }
      const vent=s===-1&&hasRack?1.82:1.56;
      box(s*(w+.049),vent,-d*.31,.12,.37,.63,dark);
      for(let i=0;i<7;i++)box(s*(w+.121),vent+.031+i*.04,-d*.31,.026,.013,.564,'6f807b');
    }
    if(hasRack)storage(b,q,box,w);
    box(0,2.15,front,w*2,e-2.15,.15,dark);
    const shutter=Math.max(.82,w*.76),shutterX=-w*.40;
    box(shutterX,.11,front-.025,shutter,2.04,.12,'303e41');
    for(let i=0;i<19;i++)box(shutterX,.15+i*.101,front+.064,shutter*.94,.051,.049,tint('68807d',.74+.15*Math.sin(i*2.7)),17);
    box(shutterX,.23,front+.104,.32,.068,.035,'a19876');
    const hatchX=w*.47;
    // Timber jambs between the two fitted units and the corner posts.
    const jamb=(l,r)=>box((l+r)/2,.03,front,r-l,2.12,.146,wood,4);
    jamb(-w,shutterX-shutter/2);
    jamb(shutterX+shutter/2,hatchX-w*.42);
    jamb(hatchX+w*.42,w);
    box(0,.03,front,w*2,.08,.154,'525c58',17);
    box(hatchX,.11,front-.011,w*.84,2.04,.137,'574537',4);
    box(hatchX,.97,front+.065,w*.75,.89,.102,'253a39');
    box(hatchX,1.018,front+.119,w*.62,.74,.016,'102a31',16);
    for(const dx of [-.30,0,.30])box(hatchX+dx*w,1.04,front+.145,.035,.70,.033,'718783');
    box(hatchX,.915,front+.19,w*.85,.076,.26,'9d7350',4);
    box(hatchX,.52,front+.072,.12,.037,.033,'d2aa5c',8);
    for(const u of [-w*.85,w*.85]){
      box(u,2.15,front+.096,.064,.06,.072,dark);
      box(u,2.10,front+.174,.12,.135,.11,'142229');
      box(u,2.076,front+.241,.091,.090,.026,'ffda91',8);
      b.halo(q(u,2.12,front+.278),.47,'ffd187',.30);
    }
    // Raised standing seams and manually folded fascia.
    for(const s of [-1,1]){
      const a=(u,v)=>q(s*u*(w+.218),e+(peak-e)*(1-u),v);
      const f=d+.43,r=-d-.16;
      b.face(a(1,f),a(1,r),a(0,r),a(0,f),'485f61',17);
      // Both gables bear on the plates. The roof continues over the eaves.
      const edge=w+.08,rise=(peak-e)*(1-edge/(w+.218));
      for(const [outer,inner] of [[-d-.065,-d+.065],[front+.075,front-.075]]){
        const panel=v=>[q(0,e,v),q(s*edge,e,v),q(s*edge,e+rise,v),q(0,peak,v)];
        const out=panel(outer),inside=panel(inner);
        b.face(...out,'644936',4);
        b.face(...inside,'78573e',4);
        b.face(out[1],inside[1],inside[2],out[2],wood,4);
      }
      box(s*w,e-.01,0,.16,rise+.01,2*d,'523c30',4);
      for(let i=0;i<=17;i++){
        const k=i/17;b.rod(a(k,r),a(k,f),.015,i%3?'455b5b':'67736b',15,6);
      }
      for(const z of [f,r])b.rod(a(0,z),a(1,z),.047,'617979',15,8);
      b.rod(a(1,r),a(1,f),.046,'516b6b',15,8);
    }
    b.rod(q(0,peak+.013,-d-.20),q(0,peak+.013,d+.475),.056,zinc,15,10);
    for(const s of [-1,1])box(s*w*.48,2.21,front+.147,.07,.10,.16,dark);
    box(0,2.138,front+.272,w*1.26,.303,.105,'101f23');
    word(b,(u,h)=>q(u,h,front+.331),'DEPOSITO',2.397,Math.min(.024,w*.0142),'c0e9df');
    const accent=Math.min(.024,w*.0142);
    b.face(q(-.123-accent,2.414,front+.332),q(-.032-accent,2.445,front+.332),q(-.032-accent,2.429,front+.332),q(-.123-accent,2.398,front+.332),'c0e9df',8);
    // Expansion is visible as wider shelving, more receiving bins and extra roof vents.
    for(let i=0;i<1+lv;i++){
      const u=(i-lv*.5)*.28,hh=peak-.66*(Math.abs(u)+.077)/(w+.218)-.012;
      box(u,hh,-d*.58,.154,.19,.24,'354a4e');
      box(u,hh+.19,-d*.58,.24,.028,.28,'708080');
    }
    // Fixed-height steel landing table: four roof feet carry longitudinal
    // bearers, crossmembers and shallow braces below the original deck plane.
    // The berth and the useful 2.70 m square remain unchanged at every tier.
    const {height,width,length,offset,slab}=roofDeck;
    const steel='536a68',frame='34494a';
    for(const u of [-1.20,1.20]){
      const contact=peak-.66*Math.abs(u)/(w+.218)-.03;
      for(const v of [-1.08,1.08]){
        box(u,contact,offset+v,.20,.042,.24,'697875',15);
        box(u,contact,offset+v,.107,height-slab-contact,.107,steel,15);
      }
      box(u,height-slab-.14,offset,.11,.14,length-.08,frame,15);
      b.rod(q(u,contact+.065,offset-1.03),q(u,height-slab-.14,offset+1.03),.032,steel,15,8);
    }
    for(const v of [-1.08,1.08])
      box(0,height-slab-.12,offset+v,width-.12,.12,.11,frame,15);

    // A matte steel plate with narrow sheet joints, a restrained segmented
    // touchdown target and small corner locators. Paint is planar, never a
    // raised object in the landing envelope of the freight drone.
    box(0,height-slab,offset,width,slab,length,'405452',15);
    const rect=(x0,x1,z0,z1,h,color)=>b.face(q(x0,h,offset+z1),q(x1,h,offset+z1),
      q(x1,h,offset+z0),q(x0,h,offset+z0),color,15);
    for(const u of [-.45,.45])rect(u-.008,u+.008,-1.27,1.27,height+.001,'2c4141');
    const mark=height+.0025;
    for(let i=0;i<24;i++){
      if(i%6===5)continue;
      const a=TAU*i/24,c=TAU*(i+1)/24,at=(r,t)=>q(r*Math.cos(t),mark,offset+r*Math.sin(t));
      b.face(at(.685,a),at(.685,c),at(.735,c),at(.735,a),'b4c4b7',15);
    }
    rect(-.025,.025,-.22,.22,mark,'c9d5c5');
    rect(-.22,-.025,-.025,.025,mark,'c9d5c5');
    rect(.025,.22,-.025,.025,mark,'c9d5c5');
    for(const su of [-1,1])for(const sv of [-1,1]){
      const u=su*1.15,v=sv*1.15;
      rect(u-.12,u+.12,v-.025,v+.025,mark,'c3a66a');
      rect(u-.025,u+.025,v-.12,v+.12,mark,'c3a66a');
    }
    // Discreet stencil on the front edge echoes the depot sign; it is below
    // the landing surface, as are the bolt heads and all structural parts.
    word(b,(u,h)=>q(u,h,offset+length/2+.001),'TAISKAR PVT',height-.016,.008,'b3cbc0',15);
    for(const u of [-1.16,-.78,.78,1.16])
      box(u,height-slab+.023,offset+length/2+.001,.038,.038,.008,'82918a',15);
    // Low reflecting wheel stops inside the loading pad don't change walkable bounds.
    for(const u of [-w*.68,w*.68]){
      box(u,.005,d+.33,.29,.043,.184,'524c36');
      for(const a of [-1,1])box(u+a*.086,.046,d+.33,.069,.009,.134,'bca15c',8);
    }
  }
  // Visual states only; use stockKey for a static-scene cache if desired.
  // Counts inside one bucket draw identical geometry, including inbound status.
  function stockKey(view={}){
    const rows=view.stock||{};
    return known.map(sku=>{const count=rows[sku]?.qty??rows[sku]??0;return count>12?2:count>0?1:0;}).join('');
  }
  function shelves(b,floor,site,view){
    const {x,z}=site,y=floor(x,z),lv=Math.max(0,Math.min(4,n(view.tierIndex,n(view.tier,0))));
    const w=Math.min(2.09,n(site.halfWidth,1.55+lv*.135)),d=Math.min(1.24,n(site.halfDepth,1.23));
    const q=(u,h,v)=>[x+u,y+h,z+v], rows=stockKey(view);
    const markers=known.filter((id,i)=>rows[i]!=='0').slice(0,Math.min(5,2+lv));
    for(let i=0;i<markers.length;i++){
      const id=markers[i],sz=.24+.048*(i%2),u=w*.86-i*.32;
      const lift=crate(b,q,u,.027,d+.175,sz,.24,kindColor(id,view.codes));
      if(rows[known.indexOf(id)]==='2'&&i<3)crate(b,q,u+.009,lift+.038,d+.171,sz*.88,.225,kindColor(id,view.codes));
    }
  }
  function vendorRow(o){
    const id=typeof o.vendor==='object'?(o.vendor.id??o.vendor.key):o.vendor??o.supplier;
    const label=String(id??'').toLowerCase();
    const t=o.travelMs??o.durationMs??o.vendor?.etaMs??o.vendor?.ms;
    const explicit=Number(o.vendor?.rank??o.vendorIndex);
    let idx=Number.isInteger(explicit)&&explicit>=0&&explicit<4?explicit:NaN;
    if(Number.isNaN(idx)){
      idx=/express|expresso|flash|urgente|premium|raio/.test(label)?3:
        /direct|diret|priority|priorit|intermedi|medio|médio/.test(label)?2:
        /regional|regular|standard|rota|quase/.test(label)?1:/econom|budget|barat/.test(label)?0:
        Number.isFinite(t)?(t<=15000?3:t<=30000?2:t<=45000?1:0):0;
    }
    return fleet[idx];
  }
  const drivePaths=new WeakMap();
  function routePath(site,route,passing=false){
    const u=(x,z)=>[x,z],a=u(n(site.inboundX,site.x-28),n(site.roadZ,site.z+4));
    const z=n(site.bayZ,site.z+3.5),x=n(site.bayX,site.x);
    const local=root.PVT_RAVE_STANDARD_MAPS?.stage?.model.freight;
    const town=route===root.PVT_RAVE_DEPOT?.cityRoute&&(local??root.PVT_RAVE_SITE.depotSupply(root.PVT_RAVE_LITORAL));
    let paths=drivePaths.get(site);if(!paths){paths=new Map();drivePaths.set(site,paths);}
    const key=town?(passing&&!local?"town-fast":"town"):"legacy";
    if(!paths.has(key)){
      const road=town&&(local?.road||root.PVT_RAVE_TRAFFIC?.deliveryRoad(root.PVT_RAVE_LITORAL,town,key==="town-fast")||town.road);
      const supplied=(road||site.route)?.map(p=>Array.isArray(p)?p:u(p.x,p.z))?.filter(p=>p.every(Number.isFinite));
      const points=(supplied?.length>=2?supplied:[a,u(x,a[1]),u(x,z)])
        .filter((p,i,arr)=>i===0||Math.hypot(p[0]-arr[i-1][0],p[1]-arr[i-1][1])>.05);
      if(town&&site.relocated){
        points.splice(-2,2,...site.route.slice(-2).map(p=>[p.x,p.z]));
      }
      const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
      paths.set(key,{points,lengths,total:lengths.reduce((a,b)=>a+b,0),routeMeters:town?.meters});
    }
    return paths.get(key);
  }
  function pathPose(path,t){
    const {points,lengths,total,routeMeters}=path;
    if(!total)return {x:points.at(-1)[0],z:points.at(-1)[1],yaw:Math.PI,dist:0};
    const threshold=total*sat(t);
    function sample(distance){
      let left=Math.max(0,Math.min(total,distance)),i=0;
      for(;i<lengths.length-1&&left>lengths[i];i++)left-=lengths[i];
      const a=points[i],b=points[i+1],f=left/lengths[i];
      return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
    }
    // Small tangent sampling smooths a right-angle turn without crossing the depot wall.
    const p=sample(threshold),f=sample(threshold-.8),l=sample(threshold+.8);
    return {x:p[0],z:p[1],yaw:Math.atan2(l[0]-f[0],l[1]-f[1]),dist:(routeMeters??total)*sat(t)};
  }
  const drive=(site,t,route,passing=false)=>pathPose(routePath(site,route,passing),t);
  const airPaths=new WeakMap();
  const flightRamp=.12;
  function airProgress(t){
    t=sat(t);
    const edge=Math.min(t,1-t),r=flightRamp,scale=1-r;
    if(edge>=r)return (t-r*.5)/scale;
    const portion=edge*edge/(2*r*scale);
    return t<.5?portion:1-portion;
  }
  function airTime(t){
    t=sat(t);
    const edge=Math.min(t,1-t),r=flightRamp,scale=1-r;
    if(edge>=r/(2*scale))return t*scale+r*.5;
    const portion=Math.sqrt(2*r*scale*edge);
    return t<.5?portion:1-portion;
  }
  function bezier(a,b,c,d){
    const point=t=>{
      const s=1-t;
      return a.map((v,i)=>v*s*s*s+3*b[i]*s*s*t+3*c[i]*s*t*t+d[i]*t*t*t);
    };
    const lengths=[0],samples=96;
    let previous=a;
    for(let i=1;i<=samples;i++){
      const next=point(i/samples);
      lengths.push(lengths[i-1]+Math.hypot(next[0]-previous[0],next[1]-previous[1]));
      previous=next;
    }
    const total=lengths[samples];
    function pose(t){
      const dist=total*sat(t);
      let lo=0,hi=samples;
      while(hi-lo>1){
        const mid=(hi+lo)>>1;
        if(lengths[mid]<=dist)lo=mid;else hi=mid;
      }
      const f=(lo+(dist-lengths[lo])/(lengths[hi]-lengths[lo]))/samples,s=1-f;
      const [x,z]=point(f);
      const tangent=a.map((v,i)=>(b[i]-v)*s*s+2*(c[i]-b[i])*s*f+(d[i]-c[i])*f*f);
      return {x,z,yaw:Math.atan2(tangent[0],tangent[1]),dist};
    }
    return {total,pose};
  }
  function flightPaths(site,road,origin){
    if(!airPaths.has(road)){
      const a=[origin.x,origin.z],d=[site.x,site.z+roofDeck.offset],ground=road.points.at(-1);
      const distance=Math.hypot(ground[0]-site.x,ground[1]-site.z);
      const out=distance?[(ground[0]-site.x)/distance,(ground[1]-site.z)/distance]:[0,1];
      const side=[out[1],-out[0]];
      const sign=(a[0]-d[0])*side[0]+(a[1]-d[1])*side[1]>=0?1:-1;
      const off=(p,across,forward)=>p.map((v,i)=>v+side[i]*sign*across+out[i]*forward);
      const span=Math.hypot(a[0]-d[0],a[1]-d[1]);
      const landing=[d[0]+Math.min(27,span*.25),d[1]];
      const inbound=bezier(a,off(a.map((v,i)=>v+(landing[i]-v)*.40),0,4),landing,d);
      const apron=off(a,-4,-12);
      const outbound=bezier(d,[d[0]-13,d[1]],off(apron,-span*.48,56),apron);
      airPaths.set(road,{site,inbound,outbound,heights:new WeakMap()});
    }
    return airPaths.get(road);
  }
  function airHeight(flight,floor){
    if(!flight.heights.has(floor)){
      let top=-Infinity;
      for(const lane of [flight.inbound,flight.outbound]){
        for(let i=0;i<=48;i++){
          const p=lane.pose(i/48);top=Math.max(top,floor(p.x,p.z));
        }
      }
      flight.heights.set(floor,top+12);
    }
    return flight.heights.get(floor);
  }
  function returnPose(flight,floor,ms){
    const path=flight.outbound,pose=path.pose(airProgress(ms/root.PVT_RAVE_DEPOT.returnMs));
    const apron=path.pose(1),top=airHeight(flight,floor)+7;
    const from=roofBerth(flight.site,floor).y,to=floor(apron.x,apron.z)+.10;
    const rise=smooth(ms/3300),land=smooth((path.total-pose.dist)/23);
    const y=to+(from+(top-from)*rise-to)*land;
    return {...pose,y:Math.max(.10,y-floor(pose.x,pose.z)),airborne:true};
  }
  function deliveryPose(site,row,floor){
    return freightJob(site,row,floor).pose;
  }
  // One shrouded lens on the outboard face of each forward rotor guard.
  const navigationMount=Object.freeze({u:1.176,y:.421,z:.585});
  const navigation=Object.freeze([
    {side:-1,hex:'ff3828',color:[1,.074,.047]},
    {side:1,hex:'2eff72',color:[.070,1,.253]}
  ]);
  function navigationGain(light,id,seconds){
    const number=Number(String(id).split(':').at(-1))||0;
    return smooth((light.side*Math.cos(TAU*(seconds*.48+number*.137))-.08)/.60);
  }
  function lensPosition(p,baseY,side,s,c){
    const {u,y,z}=navigationMount;
    return [p.x+c*u*side+s*z,baseY+y,p.z-s*u*side+c*z];
  }
  // The same blink drives the emissive lens, diffuse bounce on the airframe
  // and the world spill. Shade only the drone's just-emitted opaque triangles.
  function navigationBounce(bin,start,p,baseY,s,c,blink){
    const [light,gain]=blink;
    if(!bin||gain<=0)return;
    const [lx,ly,lz]=lensPosition(p,baseY,light.side,s,c),v=bin.array;
    const strength=.62*gain,side=light.side,color=light.color;
    for(let i=start;i+32<bin.length;i+=33){
      const kind=v[i+9];
      if(kind!==4&&kind!==15&&kind!==16)continue;
      const ax=v[i+11]-v[i],ay=v[i+12]-v[i+1],az=v[i+13]-v[i+2];
      const bx=v[i+22]-v[i],by=v[i+23]-v[i+1],bz=v[i+24]-v[i+2];
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
      const nn=Math.hypot(nx,ny,nz);
      if(nn<1e-8)continue;
      for(let j=i;j<i+33;j+=11){
        const x=v[j],y=v[j+1],z=v[j+2],dx=lx-x,dy=ly-y,dz=lz-z;
        const rr=dx*dx+dy*dy+dz*dz,incidence=nx*dx+ny*dy+nz*dz;
        if(incidence<=0||rr>=2.25||rr<1e-8)continue;
        const d=Math.sqrt(rr),fall=1-d/1.5;
        // The central shell casts a soft local penumbra to the opposite
        // side; the field below uses a separate lobe, not a body tint.
        const half=smooth((side*(c*(x-p.x)-s*(z-p.z))+.035)/.32);
        const e=strength*half*(incidence/(nn*d))*fall*fall/(1+1.6*rr);
        v[j+3]*=1+color[0]*e;
        v[j+4]*=1+color[1]*e;
        v[j+5]*=1+color[2]*e;
      }
    }
  }
  function navigationLights(frames,floor,site,seconds){
    if(!site||typeof floor!=='function')return [];
    const drones=frames.filter(f=>f.pose.airborne)
      .map(frame=>({frame,distance:Math.hypot(frame.pose.x-site.x,frame.pose.z-site.z)}))
      .sort((a,b)=>Number(!!b.frame.atBay)-Number(!!a.frame.atBay)||a.distance-b.distance);
    const time=n(seconds,0),lights=[];
    // Use at most two entries in the physical light field's existing budget.
    for(const {frame} of drones.slice(0,2)){
      const {pose:p,row}=frame,s=Math.sin(p.yaw),c=Math.cos(p.yaw);
      for(const light of navigation){
        const gain=navigationGain(light,row.id,time);
        if(gain<.02)continue;
        const baseY=floor(p.x,p.z)+p.y,position=lensPosition(p,baseY,light.side,s,c);
        // The lip shields the upper airframe. The receiver lobe is radially
        // attenuated below it; a horizontal cut never bisects the landing pad.
        const clip={normal:[0,-1,0],point:[position[0],baseY-.006,position[2]]};
        lights.push({position,color:light.color,radius:2.8,power:gain*.61,clip});
      }
    }
    return lights;
  }
  let activeNavigation=[];
  function prepareNavigation(site,view,floor,time){
    activeNavigation=navigationLights(view?.freightFrames??[],floor,site,time);
  }
  const sceneLights=()=>activeNavigation;
  function vehicle(b,floor,site,view,o,pose,seconds){
    const sku=o.sku??o.product??o.item;
    const remain=Math.max(0,n(o.etaMs,n(o.remainingMs,0)));
    const total=Math.max(1,n(o.travelMs,n(o.durationMs,n(o.vendor?.ms,60000))));
    if(!remain)return;
    const eta=sat(remain/total),elapsed=(o.returning?o.returnMs:Math.max(0,total-remain))/1000;
    const f=vendorRow(o),cargo=Array.isArray(o.cargo)?o.cargo:[{sku,qty:o.qty}],c=kindColor(sku,view.codes),p=pose;
    const cargoColor=i=>kindColor(cargo[i%cargo.length]?.sku||sku,view.codes);
    const city=o.route==='litoral-cidade-v1';
    const y=floor(p.x,p.z)+(city&&f.name==='EXP'?Math.max(0,n(p.y,0)):0),s=Math.sin(p.yaw),k=Math.cos(p.yaw);
    const air=city&&f.name==='EXP',sport=city&&f.name==='PRI',van=city&&f.name==='REG';
    const axle=sport?.755:van?.828:.626;
    const frame=!air&&root.PVT_RAVE_TRAFFIC_ART?.roadFrame;
    const pos=frame?frame(floor,p.x,p.z,k,s,sport?.63:van?.60:.54,-axle,axle)
      :(u,h,v)=>[p.x+k*u+s*v,y+h,p.z-s*u+k*v];
    const shadow=(w,d,opacity)=>b.face(pos(-w,.033,d),pos(w,.033,d),pos(w,.033,-d),pos(-w,.033,-d),'09131a',6,opacity);
    const lane=city&&f.name!=='EXP'?drivePaths.get(site)?.get(o.vendor==="direct"&&!root.PVT_RAVE_STANDARD_MAPS?.stage?.model.freight?"town-fast":"town"):null;
    const rolled=Number.isFinite(lane?.routeMeters)&&lane.routeMeters>0?p.dist*lane.total/lane.routeMeters:p.dist;
    const face=(a,c,d,e,col,m=15)=>b.face(pos(...a),pos(...c),pos(...d),pos(...e),col,m);
    function block(u,h,v,w,hh,d,col,m=15){
      const a=[u-w/2,h,v+d/2],c=[u+w/2,h,v+d/2],d0=[u+w/2,h,v-d/2],e=[u-w/2,h,v-d/2];
      const top=q=>[q[0],q[1]+hh,q[2]];
      for(const [q,r,i] of [[a,c,1],[c,d0,.87],[d0,e,.75],[e,a,.86]])face(q,r,top(r),top(q),tint(col,i),m);
      face(top(a),top(c),top(d0),top(e),tint(col,1.11),m);
    }
    const rod=(a,c,r,col,n=12,m=15,r2=r)=>b.rod(pos(...a),pos(...c),r,col,m,n,r2);

    // Local exhaust plume: bounded geometry, follows the ground vehicle's pose,
    // and animates from render time even while its freight position is stopped.
    if(!air&&root.PVT_RAVE_DEPOT.bonuses(view).speed){
      const back=sport?1.26:van?1.37:.99,u=-.30,h=.30,t=n(seconds,0);
      // A short metal tailpipe, with an open dark bore, follows the vehicle frame.
      rod([u,h,-back+.07],[u,h,-back-.09],.040,'718080',10,15,.040);
      rod([u,h,-back-.091],[u,h,-back-.101],.032,'172b35',10,15,.032);
      const breath=.87+.13*Math.sin(t*8.3+u), tip=-back-.105;
      // Existing soft radial-alpha shader, stretched along the local exhaust axis.
      // Crossed translucent planes remain visible from different camera angles.
      const jet=(w,len,color,alpha)=>{
        const tail=tip-len*breath;
        b.face(pos(u-w,h,tip),pos(u+w,h,tip),pos(u+w*.42,h+.01,tail),pos(u-w*.42,h+.01,tail),color,6,alpha);
        b.face(pos(u,h-w,tip),pos(u,h+w,tip),pos(u,h+w*.42+.01,tail),pos(u,h-w*.42+.01,tail),color,6,alpha);
      };
      jet(.075,.27,'32aaff',.72*breath);
      jet(.032,.18,'bcefff',.72*breath);
    }

    if(city&&f.name!=='ECO'){
      const panel=(profile,color,mode=15)=>{
        const rings=profile.map(([z,w,low,shoulder,high,top])=>[
          [-w*.84,low,z],[-w,shoulder,z],[-top,high,z],[top,high,z],[w,shoulder,z],[w*.84,low,z]
        ]);
        for(let i=1;i<rings.length;i++)for(let j=0;j<6;j++){
          const k=(j+1)%6,t=[.72,.94,1.16,.94,.78,.71][j];
          face(rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k],tint(color,t),mode);
        }
        for(const r of [rings[0],rings.at(-1)])
          for(let i=1;i<5;i++)face(r[0],r[i],r[i+1],r[0],color,mode);
      };
      const lamp=(u,h,v,color,size=.24,gain=.22)=>b.halo(pos(u,h,v),size,color,gain);
      const badge=(u,h,v,width,rot=1)=>word(b,(dx,dy)=>pos(u,dy,v+dx*rot),f.name,h,width,'d8e7dc',8);
      const beacon=(h,v,r=.06)=>{
        rod([0,h,v],[0,h+.033,v],r+.018,'23343a',12,15,r+.01);
        rod([0,h+.035,v],[0,h+.107,v],r,c,14,8,r*.70);
        const a=elapsed*TAU*f.hz,glow=.21+.47*Math.pow(.5+.5*Math.cos(a),3);
        lamp(Math.sin(a)*r,h+.10,v+Math.cos(a)*r,c,.54,glow);
        lamp(-Math.sin(a)*r,h+.10,v-Math.cos(a)*r,f.stripe,.24,.24);
      };
      const tagged=(u,h,v,w,d,high)=>{
        block(u,h,v,w,high,d,sku==='water'?'516d77':sku==='meal'?'93704c':'59685f',4);
        face([u-w/2,h,v-d/2],[u+w/2,h,v-d/2],[u+w/2,h,v+d/2],[u-w/2,h,v+d/2],'344141');
        block(u,h+high,v,w+.024,.034,d+.025,'758a80',15);
        for(const s of [-1,1]){
          block(u+s*(w*.5+.004),h+high*.29,v,.017,high*.36,d*.53,c,8);
          block(u+s*w*.37,h+.022,v-d*.507,w*.10,high*.86,.022,'a6aa89',15);
        }
        block(u,h+high*.42,v-d*.510,w*.35,high*.18,.024,c,8);
        block(u,h+high*.42,v+d*.509,w*.35,high*.18,.024,c,8);
      };
      if(f.name==='EXP'){
        const g=floor(p.x,p.z),body=b.bins?.[0],start=body?.length??0;
        const blink=navigation.map(light=>[light,navigationGain(light,o.id,seconds)]);
        b.blob(p.x,g+.028,p.z,1.15,1.02,'09131a',.38/(1+Math.max(0,y-g)*.15));
        panel([[-.53,.26,.18,.35,.48,.22],[-.35,.49,.16,.42,.63,.33],[.38,.49,.16,.42,.64,.34],[.61,.27,.22,.39,.50,.24]],'b8bbae');
        panel([[-.35,.29,.57,.60,.66,.24],[.26,.30,.58,.62,.68,.24],[.48,.17,.52,.59,.61,.15]],'354b4a',16);
        block(0,.20,.622,.34,.072,.025,'33414a',15);
        for(const a of [-1,1]){
          rod([a*.32,.39,-.30],[a*.80,.44,-.56],.118,'384942',12,15,.085);
          rod([a*.31,.40,.31],[a*.80,.44,.61],.118,'384942',12,15,.081);
          rod([a*.30,.28,-.36],[a*.37,.075,-.52],.041,'364743',10);
          rod([a*.30,.28,.36],[a*.37,.075,.52],.041,'364743',10);
          rod([a*.37,.060,-.59],[a*.37,.060,.59],.053,'475752',12,15,.047);
          block(a*.424,.394,0,.049,.057,.48,f.stripe,8);
          block(a*.13,.29,.634,.112,.037,.026,'ebf6e4',8);
          for(const d of [-1,1]){
            const u=a*.80,v=d*.585;
            rod([u,.376,v],[u,.486,v],.153,'515e57',14,15,.145);
            rod([u,.470,v],[u,.584,v],.083,'b0b9a6',12,15,.071);
            rod([u,.584,v],[u,.589,v],.071,'a0ab9c',12,15,0);
            const rings=20;
            for(let i=0;i<rings;i++){
              const t=TAU*i/rings,k=TAU*(i+1)/rings;
              const q=(r,h,f)=>[u+r*Math.cos(f),h,v+r*Math.sin(f)],h=.459;
              face(q(.302,h,t),q(.351,h,t),q(.351,h,k),q(.302,h,k),'9b9d8a',15);
              face(q(.349,h-.084,t),q(.351,h,t),q(.351,h,k),q(.349,h-.084,k),'4a5c53',15);
              if(i%5===0)rod(q(.12,h,t),q(.31,h,t),.019,'485a52',7);
            }
            for(let i=0;i<3;i++){
              const t=(i/3+(a*d)*elapsed*9.17)*TAU;
              const q=(r,k,h)=>[u+r*Math.cos(k),h,v+r*Math.sin(k)];
              face(q(.078,t,.566),q(.294,t+.05,.537),q(.277,t+.27,.532),q(.09,t+.17,.551),'293638',15);
            }
          }
        }
        if(!o.returning){
          const qn=Math.max(1,Math.min(2,Math.ceil(n(o.qty,12)/12)));
          if(qn===1)tagged(0,.115,0,.55,.67,.243);
          else for(const d of [-1,1])tagged(0,.117,d*.217,.54,.39,.252);
          for(const a of [-1,1]){
            block(a*.283,.098,0,.042,.055,.69,'2e423d');
            badge(a*.507,.422,0,.017,a);
          }
        }
        for(const sample of blink){
          const [light,gain]=sample;
          navigationBounce(body,start,p,y,s,k,sample);
          const {u,y:mountY,z}=navigationMount,side=light.side;
          block(side*(u-.027),mountY-.035,z,.054,.068,.120,'363b39',15);
          const front=side*u,bevel=front-side*.028;
          const lens=tint(light.hex,.12+.88*gain);
          face([front,mountY-.020,z-.046],[front,mountY-.020,z+.046],
            [front,mountY+.019,z+.046],[front,mountY+.019,z-.046],lens,8);
          face([front,mountY+.019,z-.046],[front,mountY+.019,z+.046],
            [bevel,mountY+.031,z+.039],[bevel,mountY+.031,z-.039],tint(lens,.96),8);
        }
        return;
      }
      // Two closed-body delivery vehicles, with actual wheel sets, tapered
      // stamped panels, glazing, bumper lights and distinct supplier livery.
      const tour=f.name==='PRI',track=tour?.692:.662,r=tour?.255:.273,zAxle=tour?.755:.828;
      const body=tour?f.color:'3f566f',belt=tour?'9ccbbe':f.stripe,glass=tour?'304c5c':'405f6e';
      shadow(.96,1.46,.58);
      for(const a of [-1,1])for(const d of [-1,1]){
        const u=a*track,v=d*zAxle;
        rod([u-a*.137,r,v],[u,r,v],r,'232728',16,15,r);
        rod([u,r,v],[u+a*.004,r,v],r,'22272a',16,0,0);
        rod([u,r,v],[u+a*.018,r,v],r*.88,'303839',12,15,r*.87);
        rod([u+a*.019,r,v],[u+a*.033,r,v],r*.63,'859394',12,15,r*.60);
        rod([u+a*.033,r,v],[u+a*.036,r,v],r*.60,'435358',12,15,0);
        rod([u+a*.032,r,v],[u+a*.041,r,v],r*.42,'314247',10,15,r*.42);
        for(let i=0;i<5;i++){
          const t=TAU*i/5+rolled/r;
          rod([u+a*.044,r+Math.cos(t)*.04,v+Math.sin(t)*.04],
            [u+a*.044,r+Math.cos(t)*r*.53,v+Math.sin(t)*r*.53],.015,'bac4bd',6);
        }
        rod([u+a*.054,r,v],[u+a*.058,r,v],.034,'d3d6c8',10,15,0);
      }
      if(tour){
        panel([[-1.23,.48,.238,.36,.463,.446],[-1.05,.638,.235,.452,.599,.536],
          [-.72,.666,.24,.496,.643,.559],[.71,.667,.244,.482,.649,.564],[1.06,.612,.255,.429,.592,.532],
          [1.26,.459,.277,.392,.499,.446]],body);
        panel([[-.84,.548,.578,.664,.689,.469],[-.55,.551,.591,.719,.909,.412],[-.24,.543,.625,.785,.998,.410],
          [.22,.539,.627,.777,.976,.408],[.57,.521,.627,.697,.825,.423],[.81,.51,.618,.643,.657,.444]],glass,16);
        panel([[-.49,.442,.912,.928,.962,.377],[-.24,.426,.975,1.008,1.042,.371],[.19,.428,.954,.993,1.026,.375],
          [.40,.428,.892,.935,.965,.380]],body);
        for(const a of [-1,1]){
          rod([a*.504,.675,.71],[a*.416,.945,.36],.033,body,10);
          rod([a*.400,1.009,-.22],[a*.53,.695,-.72],.037,body,10);
          rod([a*.528,.705,-.515],[a*.424,.969,-.305],.021,body,10);
          block(a*.665,.342,0,.035,.062,.995,'334348',15);
          block(a*.637,.518,-.163,.025,.052,.636,belt,15);
          block(a*.570,.720,.386,.146,.086,.096,body,15);
          block(a*.413,.419,1.241,.22,.058,.017,'e8eee4',8);
          block(a*.401,.434,-1.219,.236,.047,.024,'d04e59',8);
          lamp(a*.437,.454,1.25,'ece8c7',.38,.30);
          lamp(a*.426,.445,-1.239,'e05b62',.24,.26);
          badge(a*.651,.576,-.207,.016,a);
        }
        // Flush low roof carrier keeps expedition cargo readable without a racing silhouette.
        for(const a of [-1,1])rod([a*.342,1.015,-.27],[a*.342,1.018,.17],.024,'263335',8);
        tagged(0,1.050,-.12,.49,.373,.129);
        block(0,.348,1.24,.355,.073,.036,'273436');
        block(0,.353,-1.24,.224,.055,.032,'d6c9a0',15);
        beacon(1.012,.137,.051);
      }else{
        panel([[-1.295,.57,.238,.41,.672,.49],[-1.06,.666,.230,.49,.753,.548],
          [-.62,.656,.24,.52,.767,.567],[.65,.660,.24,.503,.751,.560],
          [1.20,.618,.253,.470,.669,.552],[1.37,.501,.269,.353,.559,.476]],body);
        // Tall rear freight shell, forward-sloped windshield, and substantial roof cap.
        panel([[-1.274,.531,.636,.815,1.219,.479],[-1.08,.571,.666,.851,1.340,.501],
          [.231,.571,.66,.846,1.340,.498],[.545,.553,.659,.817,1.260,.466],[.892,.522,.643,.745,.939,.449]],body);
        panel([[.400,.506,.846,.922,1.248,.431],[.563,.512,.823,.878,1.230,.431],
          [.878,.493,.722,.831,.929,.416],[.921,.484,.730,.776,.822,.418]],glass,16);
        for(const a of [-1,1]){
          const u=a*.572;
          face([u,.898,.126],[u,.895,.681],[u*.846,1.156,.450],[u*.89,1.186,.126],glass,16);
          face([u*.999,.935,-.981],[u,.935,.033],[u*.905,1.175,.033],[u*.887,1.175,-.981],'39596b',16);
          block(a*.583,.767,-.359,.035,.086,1.23,belt,15);
          block(a*.57,.705,-.125,.036,.038,.131,'b4b9af');
          block(a*.64,.926,.537,.127,.088,.133,body,15);
          block(a*.601,.298,0,.057,.081,1.328,'303c3b');
          block(a*.441,.449,1.29,.222,.096,.04,'f4e7bd',8);
          block(a*.458,.633,-1.299,.071,.256,.038,'b84852',8);
          lamp(a*.414,.485,1.34,'fff0c6',.37,.27);lamp(a*.46,.69,-1.33,'dd465e',.26,.24);
          badge(a*.608,.845,-.342,.019,a);
        }
        block(0,.382,1.359,.393,.115,.034,'253535');
        for(let i=0;i<4;i++)block(0,.396+.022*i,1.381,.364,.009,.013,'7a9291',15);
        block(0,.366,-1.310,.265,.069,.039,'c8c0a3',15);
        block(0,.758,-1.304,.014,.442,.023,'273945',15);
        tagged(0,1.365,-.46,.57,.618,.182);
        for(const a of [-1,1])rod([a*.42,1.351,-.889],[a*.42,1.349,.01],.032,'344449',10);
        for(const d of [-.74,-.28])rod([-.45,1.392,d],[.45,1.392,d],.024,'a4a591',9);
        beacon(1.354,.177,.060);
      }
      return;
    }
    shadow(.76,1.10,.70);
    block(0,.245,0,1.056,.138,1.91,dark);
    for(const end of [-1,1]){
      rod([-.56,.235,end*.626],[.56,.235,end*.626],.047,'243439');
      for(const side of [-1,1]){
        const a=side*.458,z=end*.626;
        rod([a,.23,z],[side*.612,.23,z],.226,'191d1e',16,15,.226);
        rod([side*.612,.23,z],[side*.615,.23,z],.226,'25292c',16,0,0);
        rod([side*.613,.23,z],[side*.638,.23,z],.132,'516164',12,15,0);
        rod([side*.639,.23,z],[side*.650,.23,z],.071,'a1a8a3',10,15,0);
        for(let i=0;i<4;i++){
          const phi=i*TAU/4+rolled/.226;
          const py=.23+.089*Math.cos(phi),pz=z+.089*Math.sin(phi);
          rod([side*.640,py,pz],[side*.651,py,pz],.014,'b2b8ad',6);
        }
      }
      block(0,.23,end*.957,1.061,.104,.091,'667779');
    }
    block(0,.36,.51,.963,.414,.797,f.color);
    block(0,.773,.495,.798,.315,.61,f.color);
    block(0,.773,.821,.714,.229,.017,'335a65',16);
    rod([.101,.783,.842],[.25,.885,.842],.015,'a2aaa4',7);
    for(const side of [-1,1]){
      block(side*.401,.805,.495,.021,.177,.465,'375761',16);
      block(side*.436,.57,.284,.07,.16,.06,'34464d');
      block(side*.413,.682,.312,.073,.046,.278,f.stripe,8);
      block(side*.386,.444,.933,.125,.095,.028,'ffe9b2',8);
      const l=pos(side*.385,.49,.959);
      b.halo(l,.27,'fff0b5',.27);
      block(side*.315,.43,-.975,.111,.076,.021,'c74651',8);
    }
    block(0,.407,.922,.364,.229,.02,'192429');
    for(let i=0;i<5;i++)block(0,.414+i*.036,.935,.305,.013,.014,'6a7975');
    block(0,.364,-.495,1.018,.107,.968,'4a5c60');
    // Different cargo silhouettes and recognizable crate stripe for every SKU.
    const count=Math.max(1,Math.min(4,Math.ceil(n(o.qty,12)/8)));
    for(let i=0;i<count;i++){
      const u=(i%2-.5)*.429,v=-.721+Math.floor(i/2)*.381;
      const high=sku==='meal'?.22:sku==='veggie'?.26:.34;
      block(u,.472,v,.397,high,.345,sku==='water'?'4e6872':sku==='meal'?'7d6044':'626557',4);
      block(u,.488+high*.35,v-.179,.224,.081,.017,cargoColor(i),8);
      for(const a of [-1,1])block(u+a*.146,.477,v-.179,.048,high-.019,.019,'96947b',15);
      block(u,.477+high,v,.426,.035,.374,'7d8474');
      if(sku==='water'||sku==='isotonic')for(const a of [-1,1])block(u+a*.082,.519+high,v,.075,.055,.091,c,15);
    }
    for(const side of [-1,1]){
      block(side*.49,.492,-.496,.047,.145,.963,f.color);
      block(side*.524,.519,-.52,.025,.082,.69,f.stripe);
      word(b,(u,h)=>pos(side*.540,h,-.55+u*side),f.name,.585,.011,'152729',8);
      if(cargo.length>1)for(let i=0;i<cargo.length;i++)block(side*.551,.502,-.78+i*.113,.018,.039,.081,cargoColor(i),8);
    }
    block(0,1.105,.52,.201,.054,.166,'24333b');
    const beaconY=1.180,bz=.52;
    rod([0,1.157,bz],[0,1.262,bz],.075,c,14,8,.061);
    rod([0,1.259,bz],[0,1.275,bz],.059,c,14,15,.038);
    const theta=elapsed*TAU*f.hz,pu=Math.sin(theta)*.071,pv=Math.cos(theta)*.071;
    const l=pos(pu,beaconY+.046,bz+pv),fall=.15+.55*Math.pow(.5+.5*Math.cos(theta),3);
    b.halo(l,.65,c,fall);b.halo(l,.18,'ffecb4',.47);
    const rim=pos(-pu,beaconY+.076,bz-pv);
    b.halo(rim,.30,f.stripe,.21+(.55-fall*.5));
    if(eta<.09){
      for(const a of [-1,1])block(a*.423,.53,-.983,.079,.048,.021,'f3b453',8);
    }
  }
  // Hulls match the actual meshes, including the wider drone rotors.
  const hulls=Object.freeze({
    economy:[1.04,1.04,.66,1.30],direct:[1.28,1.26,.75,1.12],
    regional:[1.39,1.34,.73,1.55],express:[.97,.97,1.17,.77]
  });
  const clearance=.20;
  const queueEntry=14.7, queueReach=40, mergeEntry=22.5, gap=3.55, takeoff=3200, bayApproach=9, departureClearMs=2800, microstep=20;
  const smooth=t=>{t=sat(t);return t*t*(3-2*t);};
  const street=Object.freeze({hatch:[1.825,1.825,.83,1.58],pickup:[2.31,2.31,.975,1.82],truck:[2.925,2.925,1.08,2.65]});
  function freightJob(site,row,floor){
    const eta=row.etaMs??row.remainingMs;
    const total=Math.max(1,n(row.travelMs,n(row.durationMs,n(row.vendor?.ms,60000))));
    const city=row.route===root.PVT_RAVE_DEPOT?.cityRoute;
    const terms=city?root.PVT_RAVE_DEPOT.cityTerms(row.vendor):null,air=!!terms?.air;
    const pathRoad=routePath(site,row.route,row.vendor==='direct');
    const flight=air?flightPaths(site,pathRoad,terms.trip.airOrigin??terms.trip.origin):null;
    const path=flight?.inbound??pathRoad;
    const driveMs=terms?.driveMs??Math.floor(total*.91),start=air?takeoff:0,moveEnd=start+driveMs;
    const age=Math.max(0,total-eta)+(row.bayWaitMs||0);
    const track=row.freight;
    const job={row,path,air,flight,passing:city&&row.vendor==='direct',moveEnd,driveMs,start,age,
      moveMs:Math.min(track?.moveMs??age,moveEnd),queue:track?.queue??0,serviceMs:track?.serviceMs??0,
      serviceTime:Math.max(1,total-moveEnd),streetMs:track?.streetMs??0,
      pace:track?.pace??1001,carry:track?.carry??0,speedResidue:track?.speedResidue??0,serviceResidue:track?.serviceResidue??0,hull:city?(hulls[row.vendor]||hulls.economy):hulls.economy};
    placeJob(floor,job,job.moveMs);
    return job;
  }
  function moveFraction(job,move){
    const t=sat((move-job.start)/Math.max(job.driveMs,1));
    return job.air?airProgress(t):t;
  }
  const remaining=(job,move)=>job.path.total*(1-moveFraction(job,move));
  function timeAt(job,left){
    if(left>=job.path.total)return 0;
    const fraction=sat(1-left/job.path.total);
    return job.start+Math.floor(job.driveMs*(job.air?airTime(fraction):fraction));
  }
  function sampleJob(floor,job,move){
    const t=moveFraction(job,move);
    if(!job.air)return pathPose(job.path,t);
    const pose=job.path.pose(t),start=job.path.pose(0);
    const top=airHeight(job.flight,floor),from=floor(start.x,start.z)+.10,to=roofBerth(job.flight.site,floor).y;
    const climb=from+(top-from)*smooth(move/takeoff);
    const y=to+(climb-to)*smooth(remaining(job,move)/24);
    return {...pose,y:Math.max(.10,y-floor(pose.x,pose.z)),airborne:true};
  }
  function placeJob(floor,job,move,pose=sampleJob(floor,job,move)){
    job.moveMs=move;job.left=remaining(job,move);job.pose=pose;job.body=hullAt(floor,pose,job.hull);
  }
  function dispatchOrder(a,b){
    const av=/^depot:(\d+)$/.exec(String(a.id)),bv=/^depot:(\d+)$/.exec(String(b.id));
    if(av&&bv)return Number(av[1])-Number(bv[1]);
    return String(a.id).localeCompare(String(b.id));
  }
  function hullAt(floor,p,hull){
    const [front,rear,w,h]=hull,u=Math.sin(p.yaw),v=Math.cos(p.yaw),shift=(front-rear)*.5;
    return {x:p.x+u*shift,z:p.z+v*shift,y:floor(p.x,p.z)+(p.y||0),u,v,r:(front+rear)*.5,w,h};
  }
  function planarGap(a,b,margin=clearance){
    const dx=b.x-a.x,dz=b.z-a.z;
    if(dx*dx+dz*dz>(Math.hypot(a.r,a.w)+Math.hypot(b.r,b.w)+margin)**2)return Infinity;
    let gap=-Infinity;
    for(const [x,z] of [[a.u,a.v],[a.v,-a.u],[b.u,b.v],[b.v,-b.u]]){
      const range=a.r*Math.abs(a.u*x+a.v*z)+a.w*Math.abs(a.v*x-a.u*z)+
        b.r*Math.abs(b.u*x+b.v*z)+b.w*Math.abs(b.v*x-b.u*z);
      gap=Math.max(gap,Math.abs(dx*x+dz*z)-range-margin);
      if(gap>=0)return gap;
    }
    return gap;
  }
  const planar=(a,b,margin)=>planarGap(a,b,margin)<0;
  const intersects=(a,b,margin)=>a.y<b.y+b.h+clearance&&b.y<a.y+a.h+clearance&&planar(a,b,margin);
  const berthOrder=(a,b)=>a.queue-b.queue;
  function lastRank(jobs,seq){
    const ranked=jobs.filter(job=>job.queue).sort(berthOrder),rank=ranked.at(-1)?.queue??0;
    if(rank+jobs.length-ranked.length<=seq||!Number.isSafeInteger(seq))return rank;
    ranked.forEach((job,i)=>{job.queue=i+1;});
    return ranked.length;
  }
  function roadBlocks(before,next,car,margin){
    // Ordinary traffic has its own clock. If a car has already intruded
    // into the van's space, allow motion that reduces the intersection.
    return intersects(next,car,margin)&&planarGap(next,car,margin)<=planarGap(before,car,margin);
  }
  function blocked(job,body,left,jobs,roadUsers){
    return jobs.some(other=>{
      if(other===job)return false;
      if(job.air&&other.air&&left<=queueReach&&other.left<=queueReach)return planar(body,other.body);
      // The surveyed passing lane allows adjacent vans before the merge.
      const parallel=!job.air&&!other.air&&job.path!==other.path&&
        body.u*other.body.u+body.v*other.body.v>.98;
      return intersects(body,other.body,parallel?.025:clearance);
    })||
      job.passing&&!job.queue&&roadUsers.some(({body:other,margin})=>roadBlocks(job.body,body,other,margin));
  }
  function freightJobs(site,view,floor){
    const orders=(view.orders||[]).filter(row=>row&&(row.etaMs??row.remainingMs)>0);
    const jobs=(root.PVT_RAVE_DEPOT?.shipments(orders)??orders).map(row=>freightJob(site,row,floor));
    const migrated=jobs.filter(job=>job.air&&job.row.freight&&!job.row.freight.roof);
    if(migrated.length){
      // Old saves store time along the road-based flight. Remap its fraction
      // of cruise, then clear each hull in arrival and launch order.
      const ranked=jobs.filter(job=>job.air&&job.queue).sort(berthOrder);
      const fixed=jobs.filter(job=>!migrated.includes(job)&&job.row.freight);
      migrated.sort((a,b)=>(a.queue||Infinity)-(b.queue||Infinity)||dispatchOrder(a.row,b.row));
      for(const job of migrated){
        const previous=job.queue?ranked[ranked.indexOf(job)-1]:ranked.at(-1);
        const spacing=previous?Math.max(bayApproach,previous.left+gap):0;
        const forward=!job.row.freight.airLane&&job.moveMs>job.start?
          job.start+Math.ceil(job.driveMs*airTime((job.moveMs-job.start)/job.driveMs)):job.moveMs;
        const limit=spacing?timeAt(job,spacing):job.moveEnd;
        const initial=Math.min(forward,limit,job.moveEnd);
        placeJob(floor,job,initial);
        while(job.moveMs>0&&blocked(job,job.body,job.left,fixed,[]))placeJob(floor,job,Math.max(0,job.moveMs-40));
        if(!job.moveMs&&blocked(job,job.body,job.left,fixed,[])){
          // An old launch may already occupy the spawn. Find a clear point
          // beyond it in the same entrance, without changing berth rights.
          placeJob(floor,job,initial);
          while(job.moveMs<limit&&blocked(job,job.body,job.left,fixed,[]))placeJob(floor,job,Math.min(limit,job.moveMs+40));
        }
        fixed.push(job);
      }
    }
    const old=jobs.filter(job=>!job.row.freight);
    if(!old.length)return jobs;
    // Older saves have a clock but no physical progress. Build a spaced
    // approach once, from the estimated time each vehicle reached its tail.
    const placed=jobs.filter(job=>job.row.freight),ranks=placed.filter(job=>job.queue).sort(berthOrder);
    let nextRank=lastRank(jobs,view.seq);
    old.sort((a,b)=>(timeAt(a,queueEntry)-a.age)-(timeAt(b,queueEntry)-b.age)||dispatchOrder(a.row,b.row));
    let overlappingSpawn=false;
    for(const job of old){
      const tail=ranks.findLast(other=>other.air===job.air),line=Math.max(queueEntry,tail?tail.left+gap:0);
      let move=tail?Math.min(job.moveMs,timeAt(job,line)):job.moveMs;
      placeJob(floor,job,move);
      const stride=Math.max(1,Math.floor(job.driveMs*.25/Math.max(job.path.total,.25)));
      while(move>0&&blocked(job,job.body,job.left,placed,[])){
        move=Math.max(0,move-stride);placeJob(floor,job,move);
      }
      if(!move&&blocked(job,job.body,job.left,placed,[]))overlappingSpawn=true;
      if(move>0&&job.left<=line+.02){job.queue=++nextRank;ranks.push(job);}
      placed.push(job);
    }
    if(overlappingSpawn){
      // Some v1 saves predate the launch guard. Spread their coincident
      // vehicles along the entrance, oldest in front, on first restore.
      const spawn=old.filter(job=>!job.queue&&job.path.total-job.left<gap);
      const fixed=jobs.filter(job=>!spawn.includes(job));
      for(const job of spawn.reverse()){
        let move=job.moveMs;
        const stride=Math.max(1,Math.floor(job.driveMs*.25/Math.max(job.path.total,.25)));
        while(move<job.moveEnd&&blocked(job,job.body,job.left,fixed,[])){
          move=Math.min(job.moveEnd,move+stride);placeJob(floor,job,move);
        }
        fixed.push(job);
      }
    }
    return jobs;
  }
  function returnFlight(site){
    const {trip}=root.PVT_RAVE_DEPOT.cityTerms('express');
    return flightPaths(site,routePath(site,root.PVT_RAVE_DEPOT.cityRoute),trip.airOrigin??trip.origin);
  }
  function deliverySlots(site,view={},floor){
    if(!site||typeof floor!=='function')return [];
    const jobs=freightJobs(site,view,floor);
    const ranked=jobs.filter(job=>job.queue).sort(berthOrder);
    const ground=ranked.filter(job=>!job.air),air=ranked.filter(job=>job.air);
    const frames=jobs.map(job=>{
      const queue=job.air?air:ground,position=queue.indexOf(job)+1;
      const atBay=position===1&&job.moveMs===job.moveEnd;
      return {row:job.row,pose:job.pose,lane:job.air?'air':'ground',position,atBay,waiting:position>1,
        serviceProgress:atBay?job.serviceMs/job.serviceTime:0,serviceRemaining:atBay?job.serviceTime-job.serviceMs:0};
    });
    if(view.returns?.length){
      const flight=returnFlight(site),depot=root.PVT_RAVE_DEPOT;
      for(const {id,ms} of view.returns){
        const row={id,vendor:'express',route:depot.cityRoute,sku:'return',etaMs:1,travelMs:depot.returnMs,returnMs:ms,returning:true};
        frames.push({row,pose:returnPose(flight,floor,ms)});
      }
    }
    return frames;
  }
  function advanceFreight(site,state,floor,ms,traffic=[]){
    if(!Number.isSafeInteger(ms)||ms<0)throw RangeError('depot clock');
    if(!ms||!site||typeof floor!=='function'||!state.orders.length&&!state.returns?.length)return {state,arrivals:[]};
    const jobs=freightJobs(site,state,floor),depot=root.PVT_RAVE_DEPOT;
    const returns=(state.returns||[]).map(row=>({...row}));
    const upgrade=depot.bonuses(state);
    // Stored positions and work remain in their original reference units. A
    // purchased upgrade changes only future increments and never the pose.
    const travel=(row,dt)=>{
      if(!upgrade.speed)return dt;
      const x=dt*13+(row.speedResidue||0);row.speedResidue=x%10;return Math.floor(x/10);
    };
    const work=(job,dt)=>{
      if(!upgrade.unload)return dt;
      const x=dt*10+(job.serviceResidue||0);job.serviceResidue=x%7;return Math.floor(x/7);
    };
    const roadUsers=traffic.filter(p=>street[p.kind]&&[p.x,p.z,p.yaw].every(Number.isFinite)).map(p=>{
      const [front,rear,width,height]=street[p.kind];
      // Stopped street vehicles can already be yielding to this van. Use
      // their actual hull so the approach envelopes do not lock one another.
      const actual=hullAt(floor,p,[front,rear,width,height]);
      return {actual,body:p.stop?actual:hullAt(floor,p,[front+3.20,rear,width,height]),margin:p.stop?.02:clearance,stopped:p.stop};
    });
    const completed=[];
    let nextRank=lastRank(jobs,state.seq);
    for(let left=ms;left>0&&(jobs.length||returns.some(row=>row.ms<depot.returnMs));){
      const dt=Math.min(microstep,left);left-=dt;
      const roofOccupied=returns.some(row=>row.ms<departureClearMs);
      for(const row of returns)row.ms+=travel(row,dt);
      if(!jobs.length)continue;
      let changed=false;
      // Movement is measured in this substep only, including when backing
      // vehicles bypass the normal forward loop.
      for(const job of jobs)job.moved=0;
      for(const air of [false,true]){
        const lane=jobs.filter(job=>job.air===air);
        const departing=air&&roofOccupied;
        const queue=lane.filter(job=>job.queue).sort(berthOrder),tail=queue.at(-1);
        const gate=Math.max(queueEntry,tail?tail.left+gap:0);
        // At the end of the passing lane, let the vehicle already in the
        // narrowing run through before a vehicle from the other lane enters.
        let merging=lane.filter(job=>!job.air&&job.left<mergeEntry&&job.left>queueEntry)
          .sort((a,b)=>a.left-b.left)[0];
        const inbound=lane.filter(job=>!job.queue).sort((a,b)=>
          Math.max(0,timeAt(a,gate)-a.moveMs)-Math.max(0,timeAt(b,gate)-b.moveMs)||dispatchOrder(a.row,b.row));
        let leader=null;
        const reversing=inbound.filter(job=>job.streetMs<0);
        // Give a stalled crossing room to clear. Back up along the road,
        // starting with the tail so close followers can yield as well.
        const backing=inbound.filter(job=>reversing.some(front=>front.path===job.path&&
          job.left>=front.left&&job.left<=front.left+jobs.length*gap)).sort((a,b)=>b.left-a.left);
        for(const job of backing){
          const move=Math.max(0,job.moveMs-Math.max(1,Math.floor(dt*.38)));
          const pose=sampleJob(floor,job,move),body=hullAt(floor,pose,job.hull);
          if(!blocked(job,body,remaining(job,move),jobs,[])&&
             roadUsers.every(other=>!roadBlocks(job.body,body,other.actual,.02)))placeJob(floor,job,move,pose);
          job.streetMs=Math.min(0,job.streetMs+dt);changed=true;
        }
        for(const job of [...queue,...inbound]){
          if(backing.includes(job))continue;
          const admitted=!!job.queue,behind=admitted?leader:queue.at(-1);
          let limit=behind?timeAt(job,behind.left+gap):job.moveEnd;
          if(air&&(departing||behind))limit=Math.min(limit,timeAt(job,bayApproach));
          if(merging&&job.path!==merging.path&&job.left>=mergeEntry)
            limit=Math.min(limit,timeAt(job,mergeEntry));
          const before=job.moveMs,oldPace=job.pace,oldCarry=job.carry;
          // A follower reacts only after the leader has opened a visible
          // margin. Each follower accelerates from its own saved speed; the
          // original hard gap and hull checks remain the final safety bounds.
          const controlled=!!behind||departing||job.pace!==1001;
          const travelClock=travel(job,dt);
          let step=travelClock;
          if(controlled){
            if(job.pace===1001)job.pace=1000;
            const stop=Math.max(behind?behind.left+gap+.8:0,air&&(departing||behind)?bayApproach:0);
            const room=Math.max(0,job.left-stop-(behind||departing ? .3 : 0));
            if(job.pace<0){
              // A stopped follower waits for actual movement ahead, then
              // reacts independently. The timer is saved with its progress.
              if(!behind&&!departing)job.pace=0;
              else if(behind?.moved>0&&room>.15)job.pace=Math.min(0,job.pace+dt);
              step=0;job.carry=0;
            }else{
              const ref=Math.max(.05,(job.left-remaining(job,Math.min(job.moveEnd,before+100)))*10*(upgrade.speed?1.3:1));
              const target=Math.min(1000,Math.floor(1000*Math.sqrt(2*(air?1.8:1.2)*room)/ref));
              const speed=job.pace;
              job.pace=Math.max(0,Math.min(1000,speed+Math.max(-2*dt,Math.min(dt,target-speed))));
              const distance=(speed+job.pace)*travelClock+job.carry;
              step=Math.floor(distance/2000);job.carry=distance%2000;
              if(job.pace===0&&(behind||departing)){job.pace=-900;job.carry=0;}
            }
          }
          let low=before,high=Math.max(before,Math.min(before+step,limit,job.moveEnd));
          // Find the furthest clear position in this substep. A blocked vehicle
          // keeps its progress and pulls forward at its own speed on release.
          while(high>low){
            const move=low===before?high:Math.ceil((low+high)/2);
            const pose=sampleJob(floor,job,move),body=hullAt(floor,pose,job.hull);
            if(blocked(job,body,remaining(job,move),jobs,roadUsers)){
              high=move===high?Math.max(low,Math.floor((low+high-1)/2)):move-1;
            }else{low=move;placeJob(floor,job,move,pose);}
          }
          job.moved=job.moveMs-before;
          if(controlled&&job.moveMs<job.moveEnd&&job.moved<step){
            // A traffic/hull constraint can be tighter than the route gap.
            job.pace=behind||departing?-900:Math.min(job.pace,Math.floor(job.moved*1000/dt));
            job.carry=0;
          }
          changed||=oldPace!==job.pace||oldCarry!==job.carry;
          if(job.passing&&!admitted){
            let stopped=false;
            if(job.moveMs===before){
              const ahead=sampleJob(floor,job,Math.min(job.moveEnd,job.moveMs+90)),body=hullAt(floor,ahead,job.hull);
              stopped=roadUsers.some(other=>other.stopped&&intersects(body,other.actual,.02))||
                jobs.some(other=>!other.air&&other.path!==job.path&&intersects(body,other.body));
            }
            job.streetMs=stopped?job.streetMs+dt:0;
            if(job.streetMs>=800)job.streetMs=-1800;
            changed||=job.streetMs!==0;
          }
          const airClear=!job.air||queue.every(other=>!planar(job.body,other.body));
          if(!admitted&&airClear&&job.left<=Math.max(queueEntry,behind?behind.left+gap:0)+.015&&job.moveMs>0){
            job.queue=++nextRank;queue.push(job);changed=true;
          }
          if(!merging&&!job.air&&job.left<mergeEntry&&job.left>queueEntry)merging=job;
          if(job.queue)leader=job;
          changed||=before!==job.moveMs;
          if(departing||queue[0]!==job||job.moveMs<job.moveEnd)continue;
          const service=before===job.moveEnd?dt:
            (step?Math.floor(dt*(step-(job.moveMs-before))/step):0);
          if(!service)continue;
          job.serviceMs=Math.min(job.serviceTime,job.serviceMs+work(job,service));changed=true;
          if(job.serviceMs<job.serviceTime||(!upgrade.unload&&job.row.etaMs>ms-left)){placeJob(floor,job,job.moveMs);continue;}
          completed.push(job.row.id);jobs.splice(jobs.indexOf(job),1);
          if(job.air)returns.push({id:job.row.id,ms:0});
          // Keep the former head as a spacing constraint in this substep.
        }
      }
      if(!changed&&!roofOccupied){
        for(const row of returns)row.ms+=travel(row,left);
        break;
      }
    }
    const progress=new Map(jobs.map(({row,moveMs,queue,serviceMs,streetMs,air,pace,carry,speedResidue,serviceResidue})=>
      [row.id,{moveMs,queue,serviceMs,streetMs:queue?0:streetMs,
        ...(pace!==1001||carry?{pace,carry}:{}),...(speedResidue?{speedResidue}:{}),...(serviceResidue?{serviceResidue}:{}),...(air?{airLane:1,roof:1}:{})}]));
    const next=depot.advanceFreight(state,ms,progress,completed);
    const remainingReturns=returns.filter(row=>row.ms<depot.returnMs);
    if(remainingReturns.length||next.state.returns){
      const freight={...next.state};delete freight.returns;
      next.state=remainingReturns.length?{...freight,returns:remainingReturns}:freight;
    }
    return next;
  }
  function streetObstacles(frames){
    return frames.filter(({pose})=>!pose.airborne).map(({row,pose})=>({
      ...pose,
      // Give civilian cars room to continue on the curved lane next to
      // Direct. The van itself still yields against the car's full hull.
      radius:row.vendor==='direct'&&row.route===root.PVT_RAVE_DEPOT.cityRoute&&!row.freight?.queue ? .64 : .75
    }));
  }
  function spawnReadiness(site,view,floor,route,resolved){
    const depot=root.PVT_RAVE_DEPOT,vendors=Object.keys(depot.vendors);
    const lane=(r,v)=>r===depot.cityRoute&&v==='express'?1:0;
    const ready=[!!site&&typeof floor==='function',!!site&&typeof floor==='function'];
    if(ready[0]&&(view?.orders?.length||view?.returns?.length)){
      const reserves=[[],[]];
      for(const vendor of vendors){
        const travelMs=route===depot.cityRoute?depot.cityTerms(vendor).travelMs:depot.vendors[vendor].travelMs;
        const j=freightJob(site,{id:'spawn-envelope',route,vendor,travelMs,etaMs:travelMs},floor);
        reserves[lane(route,vendor)].push(hullAt(floor,j.pose,j.hull));
      }
      const slots=resolved??deliverySlots(site,view,floor),shipments=depot.shipments(view.orders);
      if(slots.filter(s=>!s.row.returning).length!==shipments.length){
        const rendered=new Set(slots.map(s=>s.row.id));
        // A legacy overlapping save can hide a truck. Hold that lane only.
        for(const row of shipments)if(!rendered.has(row.id))ready[lane(row.route,row.vendor)]=false;
      }
      for(const {row,pose} of slots){
        if(!ready[0]&&!ready[1])break;
        const body=hullAt(floor,pose,row.route===depot.cityRoute?(hulls[row.vendor]||hulls.economy):hulls.economy);
        // Check occupied volume, not the supplier clock. A separate launch
        // does not block this one unless a hull physically intrudes.
        for(let l=0;l<ready.length;l++)if(ready[l]&&reserves[l].some(origin=>intersects(body,origin)))ready[l]=false;
      }
    }
    return Object.fromEntries(vendors.map(vendor=>[vendor,ready[lane(route,vendor)]]));
  }
  function spawnClear(site,view,floor,route,resolved){
    return Object.values(spawnReadiness(site,view,floor,route,resolved)).every(Boolean);
  }
  function unloadingMark(b,floor,frame,opt,view){
    if(!opt?.vp||!frame.atBay&&!frame.waiting)return;
    const {pose,row,atBay,serviceProgress,serviceRemaining}=frame,{vp}=opt;
    const basis=(a,b,c)=>{
      const size=Math.hypot(a,b,c)||1;
      return [a/size,b/size,c/size];
    };
    const right=basis(vp[0],vp[4],vp[8]),up=basis(vp[1],vp[5],vp[9]);
    const y=floor(pose.x,pose.z)+(pose.y||0)+(hulls[row.vendor]||hulls.economy)[3]+.29;
    const center=[pose.x,y,pose.z];
    const point=(t,r)=>center.map((v,i)=>v+r*(right[i]*Math.sin(t)+up[i]*Math.cos(t)));
    const arc=(start,length,color,opacity)=>{
      const steps=Math.max(1,Math.ceil(length/.16));
      for(let i=0;i<steps;i++){
        const a=start+length*i/steps,z=start+length*(i+1)/steps;
        b.face(point(a,.115),point(z,.115),point(z,.1575),point(a,.1575),color,8,opacity);
      }
    };
    if(atBay&&root.PVT_RAVE_DEPOT.bonuses(view).unload){
      const t=n(opt.time,0),pulse=.76+.22*Math.sin(t*7),pt=(x,y)=>center.map((v,i)=>v+pulse*(right[i]*x+up[i]*y));
      // Same zig-zag silhouette as the HUD energy icon, on the camera-facing plane.
      const bolt=[[13,3],[5,14],[11,14],[10,21],[19,10],[13,10]].map(([x,y])=>[(x-12)*.0095,(12-y)*.0095]);
      const bpt=i=>pt(...bolt[i]);
      b.face(bpt(0),bpt(1),bpt(2),bpt(5),'43c4ff',8);
      b.face(bpt(2),bpt(3),bpt(4),bpt(5),'6bdcff',8);
      for(let i=0;i<bolt.length;i++){
        const a=bolt[i],c=bolt[(i+1)%bolt.length],dx=c[0]-a[0],dy=c[1]-a[1],r=.0035/(Math.hypot(dx,dy)||1),ox=-dy*r,oy=dx*r;
        b.face(pt(a[0]+ox,a[1]+oy),pt(c[0]+ox,c[1]+oy),pt(c[0]-ox,c[1]-oy),pt(a[0]-ox,a[1]-oy),'d5fbff',8);
      }
      // The same three soft sprites circulate and drift outward on the camera plane.
      for(let i=0;i<3;i++){
        const phase=((t*.42+i/3)%1+1)%1, angle=i*TAU/3+t*.75,
          distance=.115+phase*.095, x=Math.cos(angle)*distance, y=Math.sin(angle)*distance,
          r=.025+phase*.035, alpha=.32*(1-phase);
        const smoke=(dx,dy)=>center.map((v,j)=>v+right[j]*(x+dx)+up[j]*(y+dy));
        b.face(smoke(-r,-r),smoke(r,-r),smoke(r,r),smoke(-r,r),'72c9f1',6,alpha);
      }
    }
    const sector=TAU/5,gutter=.11,rotation=atBay?0:(n(opt.time,0)*TAU/1.3)%TAU;
    const fade=atBay?.28+.72*smooth(serviceRemaining/420):1;
    for(let i=0;i<5;i++){
      const start=-Math.PI/2+i*sector+gutter*.5+rotation,width=sector-gutter;
      arc(start,width,'26313e',.75*fade);
      if(atBay){
        const fraction=sat(serviceProgress*5-i);
        if(fraction>0)arc(start,width*fraction,'9ffff9',.98*fade);
      }else arc(start,width,'ddb376',.22+i*.17);
    }
  }
  function vehicles(b,floor,site,view={},opt){
    if(!site)return;
    shelves(b,floor,site,view);
    const seconds=n(opt?.time,0);
    for(const frame of view.freightFrames??deliverySlots(site,view,floor)){
      vehicle(b,floor,site,view,frame.row,frame.pose,seconds);
      unloadingMark(b,floor,frame,opt,view);
    }
  }
  root.PVT_RAVE_DEPOT_ART=Object.freeze({house,vehicles,drive,deliveryPose,deliverySlots,advanceFreight,streetObstacles,spawnReadiness,spawnClear,stockKey,fpvSlots,roofBerth,navigationLights,prepareNavigation,sceneLights});
})(globalThis);

