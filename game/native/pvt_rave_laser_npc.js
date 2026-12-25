/* Rave | laser interception by the current, world-space cast.
   The stage, property and ground trace provides an upper bound in metres.
   No camera vectors are used before transferring an impact to its own sprite. */
(function(root){
 'use strict';
 const cell=1.55,inv=1/cell,INF=Infinity;
 const cells=new Int32Array(65536),stamp=new Uint32Array(65536);
 let generation=1,serial=1,used=0,size=0,ready=false,source=null,hero=null,heroHeight=1.78;
 let low=INF,high=-INF,left=INF,right=-INF,front=INF,back=-INF;
 const pool=[],refs=[],hits=new Map(),pairs=[];
 const metrics={bodies:0,cells:0,rays:0,candidates:0,tests:0,intercepted:0,lit:0,extraPairs:0};
 const sector=(x,z)=>(x&255)|((z&255)<<8);
 const playerId='rave:laser-player';
 function begin(rows,actor=null,height=1.78){
  hero=actor;heroHeight=height;
  generation=(generation+1)>>>0;
  if(!generation){stamp.fill(0);generation=1;}
  used=0;size=0;ready=false;source=rows;
  low=left=front=INF;high=right=back=-INF;
  hits.clear();
  metrics.bodies=metrics.cells=metrics.rays=metrics.tests=metrics.candidates=0;
  metrics.intercepted=metrics.lit=metrics.extraPairs=0;
 }
 function addBody(n,id,h,player){
   const x=n.x,y=n.y,z=n.z;
   if(!Number.isFinite(x+y+z+h)||h<.35||h>3.25)return;
   const c=pool[size]??(pool[size]={});
   c.id=id;c.player=player;c.x=x;c.y=y;c.z=z;c.h=h;c.r=.144*h;c.ordinal=-1;
   const yaw=n.heading||0;
   c.lx=.056*h*Math.cos(yaw);c.lz=-.056*h*Math.sin(yaw);
   const l=x-c.r,r=x+c.r,b=z-c.r,f=z+c.r;
   left=Math.min(l,left);right=Math.max(r,right);front=Math.min(b,front);back=Math.max(f,back);
   low=Math.min(low,y);high=Math.max(high,y+h);
   for(let iz=Math.floor(b*inv);iz<=Math.floor(f*inv);iz++)
    for(let ix=Math.floor(l*inv);ix<=Math.floor(r*inv);ix++){
     const k=sector(ix,iz);
     const o=refs[used]??(refs[used]={});
     o.c=c;o.next=stamp[k]===generation?cells[k]:-1;stamp[k]=generation;cells[k]=used++;
    }
   size++;
 }
 function build(){
  ready=true;
  for(const n of source||[]){
   if(!n||n.id==null||n.aquatic||n.hidden||n.mythDancing||(n.mythEther??1)<.995)continue;
   addBody(n,n.id,n.height,false);
  }
  if(hero)addBody(hero,playerId,heroHeight,true);
  metrics.bodies=size;
 }
 // Ray versus a closed vertical capsule. The caller supplies a unit vector.
 function cap(x,y,z,a,b,r,dx,dy,dz,horiz,stop){
  const w=x*x+z*z-r*r,u=x*dx+z*dz;
  if(w<=0&&y>=a&&y<=b)return 0;
  let dist=INF,side=u*u-horiz*w;
  if(side<0)return INF;
  if(horiz>1e-12){
   const s=(-u-Math.sqrt(side))/horiz;
   if(s>=0&&s<stop){
    const yy=y+s*dy;
    if(yy>=a&&yy<=b)return s;
   }
  }
  for(let j=0;j<2;j++){
   const v=y-(j?b:a),q=w+v*v;
   if(q<=0)return 0;
   const t=u+v*dy,d=t*t-q;
   if(t>=0||d<0)continue;
   const s=-t-Math.sqrt(d);
   if(s<dist&&s<stop)dist=s;
  }
  return dist;
 }
 let chosen=null,bestPart='';
 function first(a,d,stop,lot){
  if((!source?.length&&!hero)||stop<=1e-5)return null;
  if(!ready)build();
  metrics.rays++;
  if(!size)return null;
  const x=a[0],y=a[1],z=a[2],dx=d[0],dy=d[1],dz=d[2],horiz=dx*dx+dz*dz;
  let from=0,to=stop;
  if(Math.abs(dy)>1e-9){const l=(low-y)/dy,r=(high-y)/dy;from=Math.max(from,Math.min(l,r));to=Math.min(to,Math.max(l,r));}
  else if(y<low||y>high)return null;
  if(Math.abs(dx)>1e-9){const l=(left-x)/dx,r=(right-x)/dx;from=Math.max(from,Math.min(l,r));to=Math.min(to,Math.max(l,r));}
  else if(x<left||x>right)return null;
  if(Math.abs(dz)>1e-9){const l=(front-z)/dz,r=(back-z)/dz;from=Math.max(from,Math.min(l,r));to=Math.min(to,Math.max(l,r));}
  else if(z<front||z>back)return null;
  if(from>to)return null;
  const sx=dx>0?1:-1,sz=dz>0?1:-1,ddx=dx?cell/Math.abs(dx):INF,ddz=dz?cell/Math.abs(dz):INF;
  let ix=Math.floor((x+dx*from)*inv),iz=Math.floor((z+dz*from)*inv);
  let tx=dx?((ix+(dx>0?1:0))*cell-x)/dx:INF,tz=dz?((iz+(dz>0?1:0))*cell-z)/dz:INF;
  let limit=stop-1e-6;
  chosen=null;serial++;
  // Occupied bodies lie inside a finite map. Only visit cells crossed by this ray.
  while(from<=to+1e-7&&from<limit){
   const k=sector(ix,iz);metrics.cells++;
   for(let i=stamp[k]===generation?cells[k]:-1;i>=0;i=refs[i].next){
    const c=refs[i].c;if(c.ordinal===serial)continue;c.ordinal=serial;
    metrics.candidates++;
    if(lot&&(c.x<lot.left||c.x>lot.right||c.z<lot.back||c.z>lot.front))continue;
    const u=x-c.x,v=y-c.y,w=z-c.z,h=c.h;
    const pc=horiz>1e-12?Math.max(0,Math.min(limit,-(u*dx+w*dz)/horiz)):0;
    const ex=u+pc*dx,ez=w+pc*dz;
    if(ex*ex+ez*ez>c.r*c.r)continue;
    metrics.tests++;
    let dist=cap(u,v,w,h*.466,h*.731,h*.124,dx,dy,dz,horiz,limit),part='torso';
    const head=cap(u,v,w,h*.872,h*.922,h*.076,dx,dy,dz,horiz,limit);
    if(head<dist){dist=head;part='head';}
    const legs=Math.min(
     cap(u-c.lx,v,w-c.lz,h*.066,h*.404,h*.061,dx,dy,dz,horiz,limit),
     cap(u+c.lx,v,w+c.lz,h*.066,h*.404,h*.061,dx,dy,dz,horiz,limit));
    if(legs<dist){dist=legs;part='legs';}
    if(dist<limit){limit=dist;chosen=c;bestPart=part;}
   }
   if(!Number.isFinite(Math.min(tx,tz)))break;
   if(tx<tz){from=tx;ix+=sx;tx+=ddx;}else{from=tz;iz+=sz;tz+=ddz;}
  }
  if(!chosen)return null;
  metrics.intercepted++;
  return {id:chosen.id,part:bestPart,distance:limit,...(chosen.player?{player:true}:{})};
 }
 // Only the person who actually stopped a beam can receive it. A separate
 // world light would also illuminate people behind them or the ground.
 function collect(beams){
  if(!source&&!hero)return false;
  hits.clear();metrics.extraPairs=0;
  for(const b of beams){
   const q=b.contact,hit=q?.body;if(!hit||hit.player)continue;
   const power=(b.power??1)*(q.spotGain??1);
   if(power<=.001)continue;
   let list=hits.get(hit.id);
   if(!list){
    const i=hits.size;
    list=pairs[i]??(pairs[i]=[]);
    list.length=0;hits.set(hit.id,list);
   }
   if(list.length>=2&&list.length%2===0)metrics.extraPairs++;
   list.push(b);
  }
  metrics.lit=hits.size;return true;
 }
 function pack(n,frames,m,width,rx,rz,first=0){
  const list=hits.get(n.id);if(!list)return 0;
  const height=n.height+m.bob;
  for(let i=0;i<2;i++){
   const beam=list[i+first],uv=frames[1],rgb=frames[2+i];
   if(!beam){uv[2]=uv[3]=rgb[0]=rgb[1]=rgb[2]=0;continue;}
   const p=beam.end,part=beam.contact.body.part,power=(beam.power??1)*(beam.contact.spotGain??1);
   const t=Math.max(.035,Math.min(.964,(p[1]-n.y)/height)),span=n.height*(part==='head'?.042:part==='legs'?.066:.079);
   const across=(p[0]-n.x)*rx+(p[2]-n.z)*rz-m.sway*t;
   uv[2*i]=.5+Math.max(-span,Math.min(span,across))/width;uv[2*i+1]=1-t;
   for(let k=0;k<3;k++)rgb[k]=Math.min(1.24,beam.color[k]*power);
  }
  frames[2][3]=-width/height;return list.length;
 }
 const snapshot=()=>({...metrics,targets:Array.from(hits.keys())});
 root.PVT_RAVE_LASER_NPC=Object.freeze({begin,first,collect,pack,snapshot});
})(globalThis);
