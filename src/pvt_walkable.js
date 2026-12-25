/* Static collision surfaces from the rendered meshes. No audio or visual deformation. */
(function(root){'use strict';
 const sources=new Map(),worlds=new Map(),boundCache=new WeakMap(),CELL=2,MAX_WORLD=48;let revision=-1,rows=[];
 const excluded=key=>root.PVT_SPEAKER_CATALOG?.get(key)?.collision===false||/^pvt_world_/.test(key)||/waterfall|terrain|world4vales|sky|carpet|projection|mandala|flower|bonnet|chord|dna/.test(key);
 function register(key,asset){if(!key.startsWith('pvt_')||asset.rig||excluded(key))return;const prior=sources.get(key);if(prior===asset)return;sources.set(key,asset);for(const[id,w]of worlds)if(w.key===key)worlds.delete(id);}
 function clear(){sources.clear();worlds.clear();rows=[];revision=-1;}
 function objects(){const mapping=root.PVT_MAPPING,v=mapping?.version?.()??0;if(v===revision)return rows;revision=v;
  const native=new Set((root.TAISKAR_PVT_DATA?.instances||[]).map(o=>o.id));const solids=new Set((root.PVT_MAP_COLLISION_SEED?.solids||root.TAISKAR_PVT_RAVE_DATA?.solids||[]).map(o=>o.id));
  rows=(mapping?.list?.()||[...(root.TAISKAR_PVT_DATA?.instances||[]),...(root.TAISKAR_PVT_RAVE_DATA?.instances||[])]).filter(o=>!o.hidden&&!excluded(o.key)&&!o.motion&&(native.has(o.id)||root.PVT_SPEAKER_CATALOG?.get(o.key)||solids.has(o.id)||/table|chair|riser|booth|dj|canopy|rig|shelter|tent/.test(o.key)));
  const ids=new Set(rows.map(o=>o.id));for(const id of worlds.keys())if(!ids.has(id))worlds.delete(id);return rows;
 }
 function stamp(o){return[o.key,o.x,o.y,o.z,o.heading,o.pitch,o.roll,o.scale].join('|');}
 function point(o,p){if(root.PVT_TRANSFORM)return root.PVT_TRANSFORM.point(o,p);const c=Math.cos(o.heading||0),s=Math.sin(o.heading||0),k=o.scale||1;return[o.x+(p[0]*c+p[2]*s)*k,o.y+p[1]*k,o.z+(p[2]*c-p[0]*s)*k];}
 function bounds(o){const sig=stamp(o),cached=boundCache.get(o);if(cached?.sig===sig)return cached.bounds;const b=o.bounds||sources.get(o.key)?.bounds;if(!b)return null;const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<8;i++){const p=point(o,[b[i&1?1:0][0],b[i&2?1:0][1],b[i&4?1:0][2]]);for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],p[a]);hi[a]=Math.max(hi[a],p[a]);}}const result=[lo,hi];boundCache.set(o,{sig,bounds:result});return result;}
 function world(o){const sig=stamp(o),old=worlds.get(o.id);if(old?.sig===sig){worlds.delete(o.id);worlds.set(o.id,old);return old;}const asset=sources.get(o.key);if(!asset)return null;const tris=[],grid=new Map(),b=bounds(o),cell=Math.max(CELL,(b[1][0]-b[0][0])/32,(b[1][2]-b[0][2])/32);
  for(const part of asset.primitives||[]){if(!(part.p instanceof Float32Array)||!(part.i instanceof Uint16Array))continue;const vertices=[];for(let i=0;i<part.p.length;i+=3)vertices.push(point(o,[part.p[i],part.p[i+1],part.p[i+2]]));
   for(let j=0;j<part.i.length;j+=3){const p=[vertices[part.i[j]],vertices[part.i[j+1]],vertices[part.i[j+2]]],a=p[0],u=p[1].map((v,i)=>v-a[i]),v=p[2].map((q,i)=>q-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);if(length<1e-9)continue;const lo=[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),hi=[0,1,2].map(k=>Math.max(...p.map(v=>v[k]))),t={p,n:n.map(x=>x/length),lo,hi},id=tris.length;tris.push(t);
    for(let x=Math.floor(lo[0]/cell);x<=Math.floor(hi[0]/cell);x++)for(let z=Math.floor(lo[2]/cell);z<=Math.floor(hi[2]/cell);z++){const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(id);}
   }
  }const result={key:o.key,sig,tris,grid,cell};worlds.delete(o.id);worlds.set(o.id,result);while(worlds.size>MAX_WORLD)worlds.delete(worlds.keys().next().value);return result;
 }
 function visit(x,z,r,lo,hi,fn){for(const o of objects()){const b=bounds(o);if(!b||x+r<b[0][0]||x-r>b[1][0]||z+r<b[0][2]||z-r>b[1][2]||hi<b[0][1]||lo>b[1][1])continue;const w=world(o);if(!w)continue;const seen=new Set();for(let a=Math.floor((x-r)/w.cell);a<=Math.floor((x+r)/w.cell);a++)for(let b=Math.floor((z-r)/w.cell);b<=Math.floor((z+r)/w.cell);b++)for(const id of w.grid.get(a+','+b)||[]){if(seen.has(id))continue;seen.add(id);const t=w.tris[id];if(t.hi[1]>=lo&&t.lo[1]<=hi&&fn(t,o))return true;}}return false;}
 function height(t,x,z){const[a,b,c]=t.p,den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-10)return null;const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;if(u<-.00001||v<-.00001||u+v>1.00001)return null;return u*a[1]+v*b[1]+(1-u-v)*c[1];}
 function support(x,z,ceiling,floor=-Infinity,r=.45){let y=floor;const rr=r,probes=[[x,z],[x+rr,z],[x-rr,z],[x,z+rr],[x,z-rr]];visit(x,z,rr,floor,ceiling,t=>{if(t.n[1]<.62)return false;const candidates=probes.slice();for(let i=0;i<3;i++){const a=t.p[i],b=t.p[(i+1)%3],dx=b[0]-a[0],dz=b[2]-a[2],len=dx*dx+dz*dz,f=len?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/len)):0,px=a[0]+dx*f,pz=a[2]+dz*f;if((x-px)**2+(z-pz)**2<=rr*rr+.000001)candidates.push([px,pz]);}for(const[a,b]of candidates){const q=height(t,a,b);if(q!==null&&q<=ceiling+.0001&&q>y)y=q;}return false;});return y;}
 function ceiling(x,z,bottom,top,r=.45){let y=top;visit(x,z,r,bottom,top,t=>{if(t.n[1]>-.1)return false;for(const[a,b]of [[x,z],[x+r*.7,z],[x-r*.7,z],[x,z+r*.7],[x,z-r*.7]]){const q=height(t,a,b);if(q!==null&&q>=bottom-.0001&&q<y)y=q;}return false;});return y;}
 function clip(poly,y,above){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],inside=p=>above?p[1]>=y:p[1]<=y,ia=inside(a),ib=inside(b);if(ia)out.push(a);if(ia!==ib){const t=(y-a[1])/(b[1]-a[1]);out.push(a.map((v,k)=>v+(b[k]-v)*t));}}return out;}
 function overlaps(poly,x,z,r){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j],dx=b[0]-a[0],dz=b[2]-a[2],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/d)):0;if((x-a[0]-t*dx)**2+(z-a[2]-t*dz)**2<r*r-1e-7)return true;if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside;}return inside;}
 function blocked(x,z,r,feet,h=1.7){if(![x,z,r,feet,h].every(Number.isFinite))return true;return visit(x,z,r,feet+.035,feet+h-.02,t=>{if(t.n[1]>=.62){const y=height(t,x,z);if(y!==null&&y<=feet+.04)return false;}const poly=clip(clip(t.p,feet+.035,true),feet+h-.02,false);return poly.length>0&&overlaps(poly,x,z,r);});}
 function cameraHit(o,eye,look){
  const b=bounds(o);if(!b||!sources.has(o.key))return null;
  const dx=eye[0]-look[0],dy=eye[1]-look[1],dz=eye[2]-look[2],d=[dx,dy,dz],distance=Math.hypot(dx,dy,dz);
  if(distance<.05)return 1;
  let lo=0,hi=1;
  for(let k=0;k<3;k++){
   if(Math.abs(d[k])<1e-9){if(look[k]<b[0][k]||look[k]>b[1][k])return 1;continue;}
   const a=(b[0][k]-look[k])/d[k],z=(b[1][k]-look[k])/d[k];
   lo=Math.max(lo,Math.min(a,z));hi=Math.min(hi,Math.max(a,z));if(lo>hi)return 1;
  }
  const w=world(o),seen=new Set(),at=(k,t)=>look[k]+d[k]*t;
  const cellRange=k=>[Math.floor(Math.min(at(k,lo),at(k,hi))/w.cell),Math.floor(Math.max(at(k,lo),at(k,hi))/w.cell)];
  const [x0,x1]=cellRange(0),[z0,z1]=cellRange(2),[y0,y1]=[Math.min(at(1,lo),at(1,hi)),Math.max(at(1,lo),at(1,hi))];
  let first=1;
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)for(const id of w.grid.get(x+','+z)||[]){
   if(seen.has(id))continue;seen.add(id);
   const t=w.tris[id];if(t.hi[1]<y0||t.lo[1]>y1)continue;
   const [a,b,c]=t.p,n=t.n,den=n[0]*dx+n[1]*dy+n[2]*dz;
   if(Math.abs(den)<1e-9)continue;
   const p=(n[0]*(a[0]-look[0])+n[1]*(a[1]-look[1])+n[2]*(a[2]-look[2]))/den;
   if(p<Math.max(.04/distance,lo-1e-8)||p>hi+1e-8||p>=first)continue;
   const tx=at(0,p),ty=at(1,p),tz=at(2,p);let inside=true;
   for(const[v,u]of[[a,b],[b,c],[c,a]]){
    const ex=u[0]-v[0],ey=u[1]-v[1],ez=u[2]-v[2],vx=tx-v[0],vy=ty-v[1],vz=tz-v[2];
    if((ey*vz-ez*vy)*n[0]+(ez*vx-ex*vz)*n[1]+(ex*vy-ey*vx)*n[2]<-1e-7){inside=false;break;}
   }
   if(inside)first=p;
  }
  return first;
 }
 root.PVT_WALKABLE=Object.freeze({register,cameraHit,clear,support,ceiling,blocked,stats:()=>({sources:sources.size,worlds:worlds.size,objects:objects().length,maxCachedWorlds:MAX_WORLD})});
})(globalThis);
