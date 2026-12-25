/* Rave-only optical geometry. Visual mesh triangles, never gameplay/navigation colliders. */
(function(root){
 'use strict';
 const EPS=.004, cache=new WeakMap(), current=new Map(), near=[];
 let lot=null, solid=null, active=false;
 const metrics={rays:0,instances:0,boxes:0,triangles:0,built:0};
 function fromData(primitives,bin,skips){
  const count=bin?bin.length/33:primitives.reduce((s,p)=>s+p.i.length/3,0);
  const buffer=new Float32Array(count*9),owner=skips?.length?new Uint8Array(count):null;
  let used=0,j=0;
  function copy(a,i,k,z,tag=0){
   buffer.set(a.subarray(i,i+3),used*9);buffer.set(a.subarray(k,k+3),used*9+3);buffer.set(a.subarray(z,z+3),used*9+6);
   if(owner)owner[used]=tag;
   used++;
  }
  if(bin){
   const a=bin.array;
   for(let i=0;i<bin.length;i+=33){
    while(j<skips?.length&&i>=skips[j][1])j++;
    const tag=skips?.[j];
    // Opaque, physical faces. No powder, shadows, decals floating at floor,
    // dynamic sprites/markers, or cut-out foliage in the procedural batch.
    const kind=a[i+9];
    if(kind>=5&&kind<=8||kind>=12.5&&kind<=14.5||kind===18||kind>=19&&kind<=20||kind>=23)continue;
    copy(a,i,i+11,i+22,tag&&i>=tag[0]?tag[2]:0);
   }
  }else for(const p of primitives)
   for(let i=0;i<p.i.length;i+=3)copy(p.p,3*p.i[i],3*p.i[i+1],3*p.i[i+2]);
  if(!used)return null;
  // Compact BVH. In-place longest-centroid split, leaves of at most eight
  // tris on ordinary meshes. Only built when a beam candidate needs it.
  const order=new Uint32Array(used),center=new Float32Array(used*3);
  for(let i=0;i<used;i++){
   order[i]=i;
   for(let k=0;k<3;k++)center[3*i+k]=(buffer[9*i+k]+buffer[9*i+k+3]+buffer[9*i+k+6])/3;
  }
  function bounds(from,to,depth){
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],
    lower=min.slice(),upper=max.slice();
   for(let i=from;i<to;i++){
    const n=order[i],p=9*n;
    for(let k=0;k<3;k++){
     min[k]=Math.min(min[k],buffer[p+k],buffer[p+k+3],buffer[p+k+6]);
     max[k]=Math.max(max[k],buffer[p+k],buffer[p+k+3],buffer[p+k+6]);
     lower[k]=Math.min(lower[k],center[3*n+k]);upper[k]=Math.max(upper[k],center[3*n+k]);
    }
   }
   const spread=upper.map((v,k)=>v-lower[k]),axis=spread[0]>=spread[1]&&spread[0]>=spread[2]?0:spread[1]>=spread[2]?1:2;
   if(to-from<=8||depth===24||spread[axis]<1e-5)return {min,max,from,to};
   const pivot=(upper[axis]+lower[axis])*.5;let split=from,end=to-1;
   while(split<=end){
    if(center[order[split]*3+axis]<pivot)split++;
    else{const swap=order[split];order[split]=order[end];order[end--]=swap;}
   }
   if(split===from||split===to)split=(from+to)>>>1;
   return {min,max,a:bounds(from,split,depth+1),b:bounds(split,to,depth+1)};
  }
  metrics.built++;
  return {tree:bounds(0,used,0),buffer,order,owner};
 }
 function slab(min,max,o,inv,limit){
  metrics.boxes++;
  let lo=EPS,hi=limit;
  for(let k=0;k<3;k++){
   const a=min[k]-o[k],b=max[k]-o[k],q=inv[k];
   if(!Number.isFinite(q)){if(a>1e-6||b< -1e-6)return Infinity;continue;}
   lo=Math.max(lo,Math.min(a*q,b*q));hi=Math.min(hi,Math.max(a*q,b*q));
   if(hi<lo-1e-6)return Infinity;
  }
  return lo;
 }
 function trace(shape,o,d,limit,omit=0){
  if(!shape)return null;
  const inv=d.map(x=>Math.abs(x)<1e-10?Infinity:1/x);
  const {tree,buffer:a,order,owner}=shape;let stop=limit,n=null;
  function visit(node,enter){
   if(enter>stop)return;
   if(node.a){
    const x=slab(node.a.min,node.a.max,o,inv,stop),y=slab(node.b.min,node.b.max,o,inv,stop);
    if(x<y){visit(node.a,x);visit(node.b,y);}else{visit(node.b,y);visit(node.a,x);}
    return;
   }
   for(let i=node.from;i<node.to;i++){
    const row=order[i],j=row*9;
    if(omit&&owner?.[row]===omit)continue;
    metrics.triangles++;
    const ux=a[j+3]-a[j],uy=a[j+4]-a[j+1],uz=a[j+5]-a[j+2],
     vx=a[j+6]-a[j],vy=a[j+7]-a[j+1],vz=a[j+8]-a[j+2],
     gx=d[1]*vz-d[2]*vy,gy=d[2]*vx-d[0]*vz,gz=d[0]*vy-d[1]*vx,
     det=ux*gx+uy*gy+uz*gz;
    if(Math.abs(det)<1e-10)continue;
    const x=o[0]-a[j],y=o[1]-a[j+1],z=o[2]-a[j+2],u=(x*gx+y*gy+z*gz)/det;
    if(u< -1e-7||u>1.0000001)continue;
    const ix=y*uz-z*uy,iy=z*ux-x*uz,iz=x*uy-y*ux,v=(d[0]*ix+d[1]*iy+d[2]*iz)/det;
    if(v< -1e-7||v+u>1.0000001)continue;
    const t=(vx*ix+vy*iy+vz*iz)/det;
    if(t<EPS||t>=stop-1e-6)continue;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,unit=Math.sign(det)/Math.hypot(nx,ny,nz);
    n=[nx*unit,ny*unit,nz*unit];stop=t;
   }
  }
  visit(tree,slab(tree.min,tree.max,o,inv,stop));
  return n?{distance:stop,normal:n}:null;
 }
 function primitive(p,opt){
  // Animated thin effects and alpha-masked foliage don't represent solid
  // blocking faces. Rigid frame/baffles in the same asset still do.
  return p.p?.length&&p.i?.length&&!p.frames?.length&&!p.nativeAlphaTex&&
   (p.materialMode!==9||opt?.key?.startsWith('pvt_spk_'));
 }
 function inDeed(item,limit){
  if(!item||item.id==null||item.hidden||item.cameraCentered||item.motion||!item.key||
     item.key==='pvt_terrain'||item.key===root.PVT_WORLD_TERRAIN?.key||
     /^(?:pvt_world_|pvt_sky_|pvt_terrain_|pvt_npc_)/.test(item.key))return false;
  const b=item.bounds,scale=Math.abs(item.scale||1.17),r=b?Math.hypot(
   Math.max(Math.abs(b[0][0]),Math.abs(b[1][0])),Math.max(Math.abs(b[0][1]),Math.abs(b[1][1])),
   Math.max(Math.abs(b[0][2]),Math.abs(b[1][2])))*scale+.2:64;
  return item.x+r>=limit.left&&item.x-r<=limit.right&&item.z+r>=limit.back&&item.z-r<=limit.front;
 }
 function begin(instances,assets,limit){
  current.clear();near.length=0;active=!!limit;lot=limit;metrics.instances=0;
  if(!lot)return;
  for(const item of instances){
   if(!inDeed(item,lot)||root.PVT_MAPPING_NPCS?.isNpc(item.key))continue;
   const model=assets.get(item.key);
   if(!model?.static||!model.primitives?.length)continue;
   const row={item,model,id:near.length+2};
   if(row.id>=1024)break;
   near.push(row);current.set(item.id,row);
  }
  metrics.instances=near.length;
 }
 function target(opt){
  const row=active&&current.get(opt.id),a=row?.item;
  return a&&a.key===opt.key&&a.x===opt.x&&a.y===opt.y&&a.z===opt.z&&
   a.heading===opt.heading&&a.scale===opt.scale&&a.pitch===opt.pitch&&a.roll===opt.roll?row.id:0;
 }
 function install(bin,skips){
  if(solid?.bin===bin)return;
  solid=bin?.length?{bin,skips,shape:undefined}:null;
 }
 function first(o,d,distance,fixture){
  if(!active||distance<=EPS)return null;
  metrics.rays++;
  let best=null,stop=distance;
  if(solid){
   if(solid.shape===undefined)solid.shape=fromData([],solid.bin,solid.skips);
   const id=/^rig-91(\d\d)$/.exec(fixture)?.[1],hit=trace(solid.shape,o,d,stop,id?Number(id)+1:0);
   if(hit){best={...hit,receiver:1};stop=hit.distance;}
  }
  const T=root.PVT_TRANSFORM;
  if(!T)return best;
  for(const {model,item,id} of near){
   const pose=item.scale?item:{...item,scale:1.17},origin=T.local(pose,o),dir=T.inverse(pose,d).map(x=>x/pose.scale);
   const b=model.bounds||item.bounds;
   // Bounds are never a hit. They only avoid indexing an unvisited mesh.
   // Margin includes the small live cone animation inside a speaker.
   if(b&&slab(b[0].map(x=>x-.12),b[1].map(x=>x+.12),origin,dir.map(x=>Math.abs(x)<1e-10?Infinity:1/x),stop)>stop)continue;
   let shape=cache.get(model);
   if(shape===undefined){shape=fromData(model.primitives.filter(p=>primitive(p,item)));cache.set(model,shape);}
   const hit=trace(shape,origin,dir,stop);
   if(hit){const normal=T.vector(pose,hit.normal);best={distance:hit.distance,normal,receiver:id};stop=hit.distance;}
  }
  return best;
 }
 root.PVT_RAVE_LASER_SURFACE=Object.freeze({begin,install,first,target,active:()=>active,stats:()=>({...metrics})});
})(globalThis);
