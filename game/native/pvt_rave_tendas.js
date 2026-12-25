/* Festival canopies. Native assets are mounted as derived Mapping rows.
 * A receipt owns one model permanently; the saved selection only chooses
 * which owned model to mount. Receipts and original catalogue identifiers stay stable. */
(function(root,factory){
 const lib=typeof module==='object'&&module.exports?require('./pvt_rave_site.js'):root.PVT_RAVE_SITE;
 const api=factory(root,lib);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.PVT_RAVE_TENDAS=api;
})(globalThis,(root,S)=>{
 'use strict';
 // Metres, relative to the footprint centre. Rave-only aliases keep the original receipts.
 const data=[
  ['nave','nave_nucleo','Nave Núcleo',0,4,45,1740,6.45,4.16,7.44,5.6,'Velas de cobre e ciano com dois ressonadores na entrada.',['102534','136778','51dfd1','c26f47','ffe5ad']],
  ['fluxo','corrente_fluxo','Corrente Fluxo',2,6,90,2900,8.34,4.66,7.86,4.9,'Faixas em chevron sobre a pista e diapasões nas laterais.',['101b3e','145b84','6cefd0','eb8457','ffe092']],
  ['ion','ilha_ion','Ilha Íon',2,8,135,4700,8.14,6.58,8.35,4.35,'Pétalas azuis em torno de uma opala suspensa e seu halo.',['132047','216e99','35e5e4','7187e7','bbfff4']],
  ['eclipse','cripta_eclipse','Cripta Eclipse',3,13,235,9800,8.68,6.88,8.84,3.3,'Coroa de veludo violeta com pontas de âmbar e cristal facetado.',['1b102e','58276b','dc80fc','ed774c','f1cea3']],
  ['prisma','observatorio_prisma','Observatório Prisma',4,21,360,18200,9.1,7.13,9.45,3.45,'Três anéis de estampa e uma esfera armilar sob a claraboia.',['151d40','305181','75ede7','fd8ba1','ffe7a2']]
 ];
 const aliases=new Map(),byId=new Map();
 const catalog=Object.freeze(data.map(([id,slug,label,tier,night,rep,price,w,d,h,z,description,ink])=>{
   const original='pvt_tendas_'+slug,key=original+'_rave_canopy';
   const pose=Object.freeze({x:-59,z,scale:1,heading:0});
   const cornersAt=(a,b)=>[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,v])=>S.pt(pose.x+x,z+v));
   const anchors=cornersAt(w,d),corners=cornersAt(w+.20,d+.20);
   const opening=id==='ion'?.15:id==='eclipse'?.105:id==='prisma'?.18:.1,ridge=d*.12;
   const blocks=anchors.map(p=>[p.x,p.z,.42,.42,2.05]);
   const r=Object.freeze({id,kind:id==='nave'?'stage-canopy':'stage-canopy-'+id,original,key,label,description,tier,night,rep,price,
     pose,anchors,blocks,corners,ink,w,d,h,opening,ridge,dimensions:[2*w+.4,2*d+.4,h],
     bounds:[[-w-.2,-.1,-d-.2],[w+.2,h,d+.2]],
     shaded:(x,v)=>{const a=Math.abs(x-pose.x);return a<=w&&Math.abs(v-z)<=d&&(a>=w*opening||Math.abs(v-z-ridge)>=d*opening);}});
   aliases.set(key,r);byId.set(id,r);return r;
 }));
 // The atlas is baked only when the chosen alias is prepared. The lower strip also colours
 // the metalwork and the inlay, so every model shares two static, indexed draw batches.
 function fabric(m){
   if(!root.document)return '';
   const c=root.document.createElement('canvas');c.width=c.height=512;
   const g=c.getContext('2d'),[midnight,deep,ice,fire,ivory]=m.ink.map(n=>'#'+n);
   const bg=g.createLinearGradient(0,0,0,464);
   for(const [at,tone] of [[0,ice],[.08,deep],[.28,midnight],[.68,deep],[.97,midnight],[1,ice]])bg.addColorStop(at,tone);
   g.fillStyle=bg;g.fillRect(0,0,512,512);
   const line=(col,size,fn)=>{g.strokeStyle=col;g.lineWidth=size;g.beginPath();fn();g.stroke()};
   g.lineJoin='round';
   for(let n=0;n<2;n++){
     g.save();g.translate(128+n*256,0);
     const accent=n?fire:ice;
     for(const side of [-1,1]){
       g.save();g.scale(side,1);
       const motif=(i)=>{
         const a=i/14;
         g.moveTo(6,16+145*a);
         if(m.id==='nave'){
           g.lineTo(111-53*a,101+80*a);
           g.bezierCurveTo(126-70*a,212,48+20*a,255,7,432-74*a);
           g.lineTo(9,239-51*a);
         }else if(m.id==='fluxo'){
           g.lineTo(115,122+130*a);g.lineTo(18,230+126*a);g.lineTo(120,322+120*a);
         }else if(m.id==='prisma'){
           g.lineTo(115-25*a,103+92*a);g.lineTo(18,223+62*a);g.lineTo(116,330+56*a);g.lineTo(4,452-59*a);
         }else if(m.id==='eclipse'){
           g.bezierCurveTo(30,163+63*a,114,146+84*a,119,50+142*a);
           g.bezierCurveTo(99,287+83*a,18,187+90*a,4,438-39*a);
         }else{
           g.bezierCurveTo(114,98+132*a,126-10*a,208+174*a,10,433-118*a);
           g.bezierCurveTo(65+44*a,312-110*a,5,210-84*a,6,16+145*a);
         }
       };
       for(let i=0;i<=14;i++)line(i%7===0?accent:i%4===0?ivory+'99':ice+'66',i%7===0?5:i%4===0?2:1.2,()=>motif(i));
       for(const [x,w,col] of [[1,2,ivory],[5,2,accent],[116,2,fire],[124,6,midnight],[127,2,ivory]]){
         line(col,w,()=>{g.moveTo(x,0);g.lineTo(x,464)});
       }
       for(let k=0;k<13;k++){
         g.fillStyle=k%3?ivory:fire;g.beginPath();let y=55+31*k;
         g.moveTo(106,y);g.lineTo(110,y+7);g.lineTo(106,y+14);g.lineTo(102,y+7);g.fill();
       }
       g.restore();
     }
     g.restore();
   }
   for(let y=0;y<464;y+=4){g.fillStyle='#0809231d';g.fillRect(0,y,512,1)}
   for(const y of [7,18,425,438,452])line(y===438?fire:ivory,y===438?5:1.8,()=>{g.moveTo(0,y);g.lineTo(512,y)});
   [midnight,deep,ice,fire,ivory,'#343342','#b29168','#63889a'].forEach((t,i)=>{g.fillStyle=t;g.fillRect(i*64,464,64,48)});
   return c.toDataURL('image/png');
 }
 function profile(m){
   const {w,d,h,id,opening,ridge:bias}=m,tau=2*Math.PI;
   const high=h-.15,ion=id==='ion',eclipse=id==='eclipse',prism=id==='prisma';
   const sides=prism?32:24,rings=5;
   // Each corner is the exact top of the corresponding support. The high front arch
   // leaves the DJ, bridge and screen exposed from the dance floor.
   function point(j,k){
     const a=tau*j/sides-Math.PI*.75,ux=Math.cos(a),uz=Math.sin(a),edge=Math.max(Math.abs(ux),Math.abs(uz));
     const t=k/rings,reach=opening+(1-opening)*t;
     const x=w*ux*reach/edge,z=d*uz*reach/edge+bias*(1-t);
     const peak=1-Math.abs(Math.sin(2*a)),arch=1-Math.abs(ux*uz)*1.15;
     const lift=ion?.72*peak:eclipse?.36*Math.cos(8*a):prism?.25*Math.cos(12*a+1.8):id==='fluxo'?.42*Math.cos(3*Math.PI*x/w):.49*Math.cos(4*a);
     const rim=h*.73+.68*arch+.14*uz+lift;
     const fold=id==='fluxo'?.44*Math.cos(3*Math.PI*x/w):eclipse?.56*Math.cos(8*a):prism?.36*Math.cos(12*a+1.8*t):ion?.26*Math.sin(8*a+3*t):.31*Math.cos(4*a);
     const y=high+(rim-high)*t+Math.sin(Math.PI*t)*(fold-.38);
     return [x,y,z];
   }
   return {high,sides,rings,point};
 }
 // A small isometric sketch uses the same roof profile as placement and the mesh.
 // No catalogue GLB, off-screen WebGL canvas or permanent second model.
 const thumbs=new Map();
 function thumbnail(key){
   if(thumbs.has(key))return thumbs.get(key);
   const t=catalog.find(m=>m.original===key);
   if(!t||!root.document?.createElement)return '';
   const c=root.document.createElement('canvas');c.width=136;c.height=96;
   const g=c.getContext('2d');if(!g)return '';
   const {point,sides,rings}=profile(t),ink=t.ink.map(v=>'#'+v);
   const project=([x,y,z])=>[68+5*x-2.4*z,70-5.4*y+1.1*x+2*z];
   const path=(points,color,fill,width=1)=>{
     g.beginPath();points.map(project).forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
     if(fill){g.closePath();g.fillStyle=fill;g.fill()}
     g.strokeStyle=color;g.lineWidth=width;g.stroke();
   };
   for(let j=0;j<sides;j+=sides/4){
     const tip=point(j,rings),[x,,z]=tip;
     path([tip,[x,0,z]],ink[4],null,1.6);
     path([[x,0,z],[x,1.6,z]],ink[2],null,2.4);
   }
   for(let k=0;k<sides;k++){
     const j=(sides+k)%sides,a=point(j,0),b=point(j+1,0),x=point(j,rings),y=point(j+1,rings);
     path([a,x,y,b],ink[2],j%2?ink[1]:ink[0],.68);
     path([point(j,2),point(j+1,4)],ink[3],null,1);
     path([x,y],ink[4],null,1.45);
   }
   path(Array.from({length:sides+1},(_,j)=>point(j,0)),ink[2],null,1.85);
   const url=c.toDataURL('image/png');thumbs.set(key,url);return url;
 }
 function canopyMesh(m){
   const {w,d,h,id,bounds}=m,texture=fabric(m),tau=2*Math.PI;
   const plus=(p,q,k=1)=>p.map((x,i)=>x+k*q[i]),sub=(p,q)=>plus(p,q,-1);
   const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],unit=v=>{const k=Math.hypot(...v);return v.map(x=>x/k)};
   const tint=i=>[(i+.5)/8,.956],bytes=(T,arr)=>{
     const raw=new Uint8Array(new T(arr).buffer);let s='';
     for(let i=0;i<raw.length;i+=8192)s+=String.fromCharCode(...raw.subarray(i,i+8192));
     return root.btoa(s);
   };
   const batches=[0,1].map(()=>({p:[],n:[],uv:[],i:[]}));
   function face(points,col,lit=0){
     const b=batches[lit],start=b.p.length/3,n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
     for(let i=0;i<points.length;i++){b.p.push(...points[i]);b.n.push(...n);b.uv.push(...(Array.isArray(col)?col[i]:tint(col)))}
     b.i.push(start,start+1,start+2);
     if(points.length===4)b.i.push(start,start+2,start+3);
   }
   function rod(a,b,r,color,lit=0,sides=4){
     const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
     const rim=j=>plus(plus([0,0,0],u,r*Math.cos(j*tau/sides)),v,r*Math.sin(j*tau/sides));
     for(let j=0;j<sides;j++){const p=rim(j),q=rim(j+1);face([plus(a,p),plus(a,q),plus(b,q),plus(b,p)],color,lit)}
   }
   const {high,sides,rings,point}=profile(m),bias=m.ridge,ion=id==='ion',eclipse=id==='eclipse',prism=id==='prisma';
   const uv=(j,k,i)=>[(4+256*(Math.floor(j/2)%2)+124*(j%2+i))/512,(5+450*k/rings)/512];
   for(let j=0;j<sides;j++){
     for(let k=0;k<rings;k++){
       face([point(j,k),point(j+1,k),point(j+1,k+1),point(j,k+1)],
         [uv(j,k,0),uv(j,k,1),uv(j,k+1,1),uv(j,k+1,0)]);
     }
     const edge=point(j,rings),next=point(j+1,rings);
     rod(edge,next,.038,6);
     if(j%2===0)rod(point(j,0),point(j,1),.021,j%4?2:3,1,3);
     rod(point(j,0),point(j+1,0),.04,2,1);
     if(j%(sides/4)===0){
       const [x,y,z]=edge,at=v=>[x,v,z];
       rod(at(-.075),at(y+.06),.094,5,0,7);
       rod(at(-.045),at(.105),.19,6,0,8);
       for(const v of [.17,1.23,y-.42,y-.14])rod(at(v),at(v+.055),.11,v===1.23?2:6,+(v===1.23),6);
       for(const dir of [-1,1])rod(at(y-.82),point(j+dir,rings),.034,7);
     }
   }
   const center=[0,high-.62,bias];
   function loop(radius,slope,col,n=20){
     const path=i=>plus(center,[Math.cos(tau*i/n)*radius,Math.sin(tau*i/n)*radius*Math.sin(slope),Math.sin(tau*i/n)*radius*Math.cos(slope)]);
     for(let j=0;j<n;j++)rod(path(j),path(j+1),.025,col,1,3);
   }
   if(ion||prism||eclipse){
     loop(ion?1.02:.84,0,ion?2:3);
     if(prism){loop(.69,1.26,4);loop(.78,-.92,2)}
     const q=j=>plus(center,[.35*Math.cos(j*tau/8),0,.35*Math.sin(j*tau/8)]);
     for(let i=0;i<8;i++){
       face([q(i),plus(center,[0,.42,0]),q(i+1)],i%2?4:3,1);
       face([q(i+1),plus(center,[0,eclipse?-1.04:-.6,0]),q(i)],i%2?2:1,1);
       if(i%2===0)rod(q(i),point((i+3)*sides/8,0),.014,6,0,3);
     }
   }else{
     for(const j of [sides*5/8-2,sides*5/8+2]){
       const a=point(j,rings),b=plus(a,[0,-.45,0]);
       rod(a,b,.024,6);for(const dx of [-.1,.1])rod(b,plus(b,[dx,-.37,0]),.036,3,1);
     }
   }
   return {static:true,bounds,primitives:batches.map((b,i)=>({texture,p:bytes(Float32Array,b.p),n:bytes(Float32Array,b.n),uv:bytes(Float32Array,b.uv),i:bytes(Uint16Array,b.i),count:b.p.length/3,
     surface:{roughness:i?.58:.88,metallic:i?.12:0},emissive:i?.76:0}))};
 }
 const mounted=new Map();
 function at(layout,item){
   const shift=layout?.pisteZ||0;
   if(!item||!shift)return item;
   const dz=shift;
   const key=item.id+":"+dz;
   if(!mounted.has(key)){
     const move=p=>({...p,z:p.z+dz});
     const {referenceY,...pose}=item.pose;
     const anchors=item.anchors.map(move),width=.42;
     mounted.set(key,{...item,pose:move(pose),anchors,corners:item.corners.map(move),
       blocks:anchors.map(p=>[p.x,p.z,width,width,2.05]),shaded:(x,z)=>item.shaded(x,z-dz)});
   }
   return mounted.get(key);
 }
 const owned=(item,paid)=>paid(item.kind,item.price);
 function resolve(value,paid){
   if(value===undefined)return owned(catalog[0],paid)?catalog[0]:null;
   if(value==='none')return null;
   const item=byId.get(value);
   if(!item||!owned(item,paid))throw Error('A cobertura ativa não tem recibo. O save foi preservado.');
   return item;
 }
 function stripped(profile){
   const patches={...profile.patches};
   return {...profile,patches,added:profile.added.filter(o=>{
     if(!aliases.has(o.key))return true;
     delete patches[o.id];return false;
   })};
 }
 let registered=false;
 function register(){
   if(registered)return true;
   const map=root.PVT_MAPPING,lib=root.PVT_ASSET_LIBRARY;
   if(!map?.registerTemplates||!lib?.asset)return false;
   const specs=new Map();
   for(const m of catalog){
     const row=root.PVT_TENDAS_CATALOGO?.entries?.find(([id])=>id===m.original)?.[1];
     const spec=lib.get(m.original);
     if(!row||spec?.kind!==null||spec.stageAsset!==false||spec.collision!==true)return false;
     if(lib.get(m.key))throw Error('Alias da cobertura já existe. Nenhum item foi trocado.');
     specs.set(m.key,Object.freeze({...spec,key:m.key,bounds:m.bounds}));
   }
   const library=Object.freeze({...lib,get:id=>specs.get(id)||lib.get(id),
     asset:async id=>aliases.has(id)?canopyMesh(aliases.get(id)):lib.asset(id)});
   root.PVT_ASSET_LIBRARY=library;
   try{
     map.registerTemplates(catalog.map(m=>({id:m.id==='nave'?'rave:catalog-canopy':'rave:catalog-canopy:'+m.id,
      key:m.key,x:0,y:0,z:0,heading:0,scale:1,zone:'import',bounds:specs.get(m.key).bounds})));
     root.PVT_MAPPING=Object.freeze({...map,save(storage=root.PVT_MAP_STORAGE||root.localStorage){
       if(!storage||!map.list().some(o=>aliases.has(o.key)))return map.save(storage);
       return map.save({...storage,setItem(k,v){return storage.setItem(k,k==='pvt-mapping-v1'?JSON.stringify(stripped(JSON.parse(v))):v);}});
     }});
     registered=true;return true;
   }catch(error){
     if(root.PVT_ASSET_LIBRARY===library)root.PVT_ASSET_LIBRARY=lib;
     throw error;
   }
 }
 function level(item,floor){
   const y=floor(item.pose.x,item.pose.z);
   return Number.isFinite(y)&&item.anchors.every(p=>Math.abs(y-floor(p.x,p.z))<=.07);
 }
 function prepare(profile,floor,item,layout){
   item=layout?.build?layout.tent:at(layout,item);
   if(!Array.isArray(profile?.added)||!profile.patches)throw Error('Mapping de cobertura inválido.');
   const old=profile.added.filter(o=>aliases.has(o.key));
   if(old.length>1)throw Error('Há duas coberturas neste mapa; a montagem foi preservada.');
   if(!item)return old.length?stripped(profile):profile;
   if(!register())throw Error('Cobertura não disponível no catálogo nativo. Nenhuma cobrança.');
   const next=stripped(profile),p=item.pose,y=floor(p.x,p.z);
   if(!level(item,floor))
     throw Error('O solo da tenda diverge do encaixe validado.');
   if(next.added.length>=160||!Number.isSafeInteger(next.serial))throw Error('Não há encaixe livre para a cobertura.');
   const serial=Math.max(next.serial,...next.added.map(r=>Number(r.id.slice(8))||0));
   const id=old[0]?.id||'mapping:'+(serial+1);
   if(!old[0]&&!Number.isSafeInteger(serial+1))throw Error('Encaixe da cobertura fora do limite.');
   next.added.push({id,key:item.key,x:p.x,y,z:p.z});
   next.patches[id]={scale:p.scale,heading:p.heading,customName:'Tenda '+item.label};
   next.serial=Math.max(serial,Number(id.slice(8)));return next;
 }
 let seenVersion,seenMap,seenTent;
 function active(){
   const map=root.PVT_MAPPING,v=map?.version?.();
   if(v===undefined||v!==seenVersion||seenMap!==map){
     seenMap=map;seenVersion=v;seenTent=map?.list?.().find(row=>aliases.has(row.key)&&!row.hidden)||null;
   }
   return seenTent;
 }
 // Rays wholly underneath the fabric and inside either strip between the corner
 // shoes cannot touch a triangle. Otherwise keep the native mesh hit unchanged.
 function clearBelow(row,a,b){
   const m=aliases.get(row.key);
   if(!m||row.scale!==1||Math.max(a[1],b[1])>=row.y+m.h*.73-1.56)return false;
   const angle=row.heading||0,c=Math.cos(angle),s=Math.sin(angle);
   const inside=(p,x,z,limit)=>Math.abs((p[0]-row.x)*x+(p[2]-row.z)*z)<limit-.22;
   return inside(a,c,-s,m.w)&&inside(b,c,-s,m.w)||inside(a,s,c,m.d)&&inside(b,s,c,m.d);
 }

 function eye(eye,look){
   const row=active(),hit=row&&!clearBelow(row,eye,look)?root.PVT_WALKABLE?.cameraHit?.(row,eye,look):null;
   if(!Number.isFinite(hit)||hit>=1)return eye;
   const d=Math.hypot(...eye.map((v,i)=>v-look[i]));
   if(d<.01)return eye;
   const t=Math.max(.04/d,hit-.20/d);
   return look.map((v,i)=>v+(eye[i]-v)*t);
 }
 function withoutTimber(layout){
   const dz=layout.pisteZ||0;
   return {...layout,blocks:layout.blocks.filter(([x,z,w,d])=>!(w===.24&&d===.24&&(x===-66.85||x===-52.1)&&(z===9.1+dz||z===1.5+dz)))};
 }
 function slots(layout,item){
   if(!item)return layout.spots;
   item=at(layout,item);
   const tier=layout.space?.tier??0;
   const pts=layout.seatPoints||S.spots;
   return pts.map((p,i)=>i).filter(i=>{
     const p=pts[i];
     return p.tier<=tier&&(tier>0||p.row<=2&&p.col>=2&&p.col<=9)&&(!layout.pisteZ||S.padClear(layout,p))&&item.anchors.every(a=>
       Math.hypot(a.x-p.x,a.z-Math.min(Math.max(a.z,Math.min(p.z,p.aisle)),Math.max(p.z,p.aisle)))>.86);
   });
 }
 function clear(layout,item){
   if(!item)return true;
   layout=withoutTimber(layout);
   if(layout.lot.tier<item.tier||slots(layout,item).length<layout.capacity)return false;
   return at(layout,item).anchors.every(p=>!S.collides(p.x,p.z,.63,layout,0,false));
 }
 function cover(layout,item){
   if(!item)return layout;
   layout=withoutTimber(layout);
   const m=at(layout,item);
   return {...layout,spots:slots(layout,item),blocks:[...layout.blocks,...m.blocks],shadeAt:m.shaded};
 }
 function coverage(layout,item){
   const points=slots(layout,item),m=at(layout,item),pts=layout.seatPoints||S.spots;
   return points.reduce((n,i)=>{const p=pts[i];return n+(m.shaded(p.x,p.z)?1:0);},0)/Math.max(1,points.length);
 }
 return Object.freeze({catalog,byId,at,thumbnail,profile,level,clearBelow,owned,resolve,register,prepare,active,eye,clear,cover,coverage,isAlias:key=>aliases.has(key)});
});

