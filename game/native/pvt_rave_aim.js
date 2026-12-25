/* Short centre ray for the walk-through view. Meters and world Y up. */
(function(root){
 'use strict';
 const SCALE=2,MAX=1*SCALE,BOX=.50*SCALE,STACK_RAY=8,TOL=1e-6,EPS=.002;
 const at=(r,t)=>r.origin.map((x,i)=>x+r.direction[i]*t);
 const mid=(a,b)=>a.map((x,i)=>(x+b[i])*.5);
 function ray(eye,look){
   if(!eye||!look||eye.length!==3||look.length!==3)return null;
   const d=eye.map((x,i)=>look[i]-x),n=Math.hypot(...d);
   return Number.isFinite(n)&&n>EPS?{origin:eye,direction:d.map(x=>x/n)}:null;
 }
 function axis(x,y,z,w,h,d){
   if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)return null;
   return {bounds:[[x-w/2,y,z-d/2],[x+w/2,y+h,z+d/2]],center:[x,y+h/2,z]};
 }
 function oriented(p,bounds,transform){
   if(!transform||!bounds?.[0]?.every(Number.isFinite)||!bounds[1]?.every(Number.isFinite))return null;
   const center=transform.point(p,mid(...bounds)),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let k=0;k<8;k++){
     const u=transform.point(p,[bounds[k&1][0],bounds[(k>>1)&1][1],bounds[(k>>2)&1][2]]);
     for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],u[i]);hi[i]=Math.max(hi[i],u[i]);}
   }
   return {bounds,center,aabb:[lo,hi],local:q=>transform.local(p,q)};
 }
 function meet(r,volume,cap=MAX,from=0){
   if(!r||!volume)return null;
   let a=r.origin,d=r.direction;
   if(volume.local){
     if(meet(r,{bounds:volume.aabb},cap,from)===null)return null;
     a=volume.local(a);
     const b=volume.local(at(r,1));
     d=a.map((x,i)=>b[i]-x);
   }
   const [lo,hi]=volume.bounds;
   let near=-Infinity,far=Infinity;
   for(let k=0;k<3;k++){
     if(Math.abs(d[k])<1e-9){if(a[k]<lo[k]||a[k]>hi[k])return null;continue;}
     let x=(lo[k]-a[k])/d[k],y=(hi[k]-a[k])/d[k];
     if(x>y)[x,y]=[y,x];
     near=Math.max(near,x);far=Math.min(far,y);
     if(near>far)return null;
   }
   if(far<from||near>cap+TOL)return null;
   return Math.min(cap,Math.max(from,near));
 }
 function unite(volumes){
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(const v of volumes)for(let i=0;i<3;i++){const b=v.aabb||v.bounds;lo[i]=Math.min(lo[i],b[0][i]);hi[i]=Math.max(hi[i],b[1][i]);}
   return volumes.length?mid(lo,hi):null;
 }
 function pick(r,rows,occluded){
   if(!r)return null;
   const found=[],horizontal=Math.hypot(r.direction[0],r.direction[2]);
   for(const row of rows){
     // Operator proximity for an information-only rack uses the actual hit's
     // distance in plan. Looking up or down does not grant reach to the next
     // rack, or force the operator to climb to read their lowest/topmost box.
     const range=row.range??MAX,cap=row.tower?Math.min(STACK_RAY,range/Math.max(horizontal,1e-8)):range;
     let along=null;
     for(const v of row.volumes){
       const n=meet(r,v,along??cap);
       if(n!==null&&(along===null||n<along))along=n;
     }
     if(along!==null)found.push({row,along,distance:row.tower?along*horizontal:along});
   }
   found.sort((a,b)=>a.along-b.along||Number(!!b.row.tower)-Number(!!a.row.tower)||a.row.key.localeCompare(b.row.key));
   for(const {row,along,distance} of found){
     if(occluded?.(r,along,row))continue;
     const target=row.tower&&distance>BOX+TOL?row.tower:row;
     return {target,distance,rayDistance:along,point:at(r,along)};
   }
   return null;
 }
 function project(m,a,rect){
   if(!m||!a||!rect)return null;
   const [x,y,z]=a,w=m[3]*x+m[7]*y+m[11]*z+m[15];
   if(w<=.035)return null;
   const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,v=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
   if(!Number.isFinite(u+v))return null;
   return {x:rect.left+(1+u)*rect.width*.5,y:rect.top+(1-v)*rect.height*.5};
 }
 root.PVT_RAVE_AIM=Object.freeze({SCALE,MAX,BOX,at,ray,axis,oriented,meet,unite,pick,project});
})(globalThis);
