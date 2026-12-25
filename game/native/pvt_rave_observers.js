/* Independent ambient observers. No customer, economy, save or art dependencies. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PVT_RAVE_OBSERVERS=api;})(globalThis,()=>{
'use strict';
const LIMIT=30,CONFIG=Object.freeze({grid:2.4,radius:.38,edgeSample:.3,buildPerStep:28,spawnInterval:9,dayChance:.08,nightChance:.24,speed:.95,watchMin:6,watchMax:15,orbitStops:3,retry:4,planNodes:8,maxSearchNodes:3200,stuckTimeout:60,maxNoMotion:240,fadeSeconds:2,classWeights:[1,1,1],activeLimit:30});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function mixSeed(s,d){let n=(Number(s)>>>0)^Math.imul(Number(d)>>>0,0x9e3779b1);n^=n>>>16;n=Math.imul(n,0x7feb352d);return (n^(n>>>15))>>>0;}
function offscreen(view,p,y,aspect,now){
 if(!view||!Array.isArray(view.eye)||!Array.isArray(view.look)||!Number.isFinite(view.timeMs)||now-view.timeMs<0||now-view.timeMs>500||!Number.isFinite(view.fov)||!Number.isFinite(aspect)||aspect<=0||!Number.isFinite(y))return false;
 const a=view.eye,b=view.look;if(![...a,...b,p.x,p.z].every(Number.isFinite))return false;
 const v=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[p.x-a[0],y+.85-a[1],p.z-a[2]],vl=Math.hypot(...v),wl=Math.hypot(...w);if(vl<.1||wl<3)return false;
 const angle=Math.acos(clamp((v[0]*w[0]+v[1]*w[1]+v[2]*w[2])/(vl*wl),-1,1));
 const t=Math.tan(clamp(view.fov,1,170)*Math.PI/360),cone=Math.atan(Math.hypot(t,aspect*t));
 return angle>cone+Math.asin(Math.min(1,1.5/wl))+.15;
}
function create({site,region,traffic,world,seed=1,config={}}){
 if(!site?.depotClearance||!region?.near||!region?.routes||!region?.park||!traffic?.network||!world?.floor||!world?.collides)throw Error('observer world adapter required');
 const c={...CONFIG,...config};if(!(c.grid>=1.2&&c.edgeSample>0&&c.edgeSample<=.4&&c.spawnInterval>0&&c.speed>0&&c.buildPerStep>0&&c.stuckTimeout>0&&c.maxNoMotion>0&&c.fadeSeconds>0&&c.retry>0&&c.planNodes>=1&&c.planNodes<=16&&c.maxSearchNodes>=1&&c.activeLimit>=1&&c.activeLimit<=LIMIT&&Array.isArray(c.classWeights)&&c.classWeights.length===3&&c.classWeights.every(x=>Number.isFinite(x)&&x>=0)&&c.classWeights.some(x=>x>0)))throw Error('invalid observer config');
 const bounds={left:-132,right:-14,back:-69,front:68};
 const corridors=region.routes.filter(r=>['rodovia','acesso','portaria','patio','saída','saida'].includes(r.id)).flatMap(r=>r.segments.map(q=>({q,r:r.width/2+c.radius+1})));
 const party=traffic.network(region).party;corridors.push(...party.segments.map(q=>({q,r:2.5+c.radius})));
 function nearCorridor(x,z){for(const {q,r} of corridors){const x1=q.x+q.ux*q.ds,z1=q.z+q.uz*q.ds;if(x<Math.min(q.x,x1)-r||x>Math.max(q.x,x1)+r||z<Math.min(q.z,z1)-r||z>Math.max(q.z,z1)+r)continue;const t=clamp((x-q.x)*q.ux+(z-q.z)*q.uz,0,q.ds);if(Math.hypot(x-q.x-t*q.ux,z-q.z-t*q.uz)<r)return true;}return false;}
 const cols=Math.floor((bounds.right-bounds.left)/c.grid)+1,rows=Math.floor((bounds.front-bounds.back)/c.grid)+1;
 const point=i=>({x:bounds.left+(i%cols)*c.grid,z:bounds.back+Math.floor(i/cols)*c.grid});
 let grid=null,lotKey='',lot=null,scan=0,people=[],serial=0,groupSerial=0,acc=0,day=null,rng=mixSeed(seed,0),edgeCache=new Map(),pools=new Map(),components=null,planCursor=0,simTime=0;
 const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const pick=a=>a.length?a[Math.floor(random()*a.length)]:null;
 function rectGap(x,z,r){return Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.back-z,0,z-r.front));}
 function safe(p){
  if(!lot||!Number.isFinite(p.x)||!Number.isFinite(p.z)||p.x<bounds.left||p.x>bounds.right||p.z<bounds.back||p.z>bounds.front)return false;
  if(rectGap(p.x,p.z,lot)<c.radius+.8)return false;
  if(site.depotClearance(p.x,p.z,c.radius+.65))return false;
  if((region.cars||[]).some(car=>Math.hypot(p.x-car.x,p.z-car.z)<2.5+c.radius))return false;
  if(p.x>-14||Math.hypot(p.x-24,p.z+19)<45)return false;
  if(nearCorridor(p.x,p.z))return false;
  const y=world.floor(p.x,p.z);return Number.isFinite(y)&&!world.collides(p.x,p.z,c.radius,y,1.68);
 }
 function segment(a,b){const n=Math.max(1,Math.ceil(dist(a,b)/c.edgeSample));for(let i=0;i<=n;i++){const t=i/n;if(!safe({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}))return false;}return true;}
 function reset(l){lot={left:l.left,right:l.right,back:l.back,front:l.front,tier:l.tier};lotKey=[l.left,l.right,l.back,l.front,l.tier].join(',');grid=new Uint8Array(cols*rows);scan=0;edgeCache=new Map();pools=new Map();components=null;acc=0;const plans=new Map();for(const p of people){if(!plans.has(p.group))plans.set(p.group,{});p.agenda=plans.get(p.group);p.phase='remap';p.path=[];p.job=null;p.stuck=0;p.noMotion=0;p.failures=0;p.opacity=1;}}
 function build(){let n=c.buildPerStep;while(n--&&scan<grid.length){grid[scan]=safe(point(scan))?2:1;scan++;}}
 function pass(i){return i>=0&&i<grid.length&&grid[i]===2;}
 function neighbours(i){const x=i%cols,z=Math.floor(i/cols),out=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dz||x+dx<0||x+dx>=cols||z+dz<0||z+dz>=rows)continue;const j=i+dx+dz*cols;if(!pass(j))continue;
   const key=i<j?i+':'+j:j+':'+i;if((edgeCache.get(key)?.ok!==false||simTime-edgeCache.get(key).at>2)&&(!dx||!dz||pass(i+dx)&&pass(i+dz*cols)))out.push(j);
  }return out;}
 function labelComponents(){components=new Int32Array(grid.length);let id=0;for(let i=0;i<grid.length;i++){if(!pass(i)||components[i])continue;components[i]=++id;const queue=[i];for(let k=0;k<queue.length;k++)for(const j of neighbours(queue[k]))if(!components[j]){components[j]=id;queue.push(j);}}}
 function search(p,end,kind){
  const start=p.node;if(!pass(start)||!pass(end)||!components||components[start]!==components[end])return false;
  const j={end,kind,prev:new Int32Array(grid.length).fill(-1),cost:new Float64Array(grid.length).fill(Infinity),closed:new Uint8Array(grid.length),heap:[],expanded:0};
  j.cost[start]=0;j.heap.push({id:start,score:0});p.job=j;p.phase='planning';return true;
 }
 function planStep(p){
  const j=p.job;if(!j)return;const heap=j.heap;
  const push=(id,score)=>{let k=heap.length;heap.push({id,score});while(k){const n=(k-1)>>1;if(heap[n].score<=score)break;heap[k]=heap[n];k=n;}heap[k]={id,score};};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let k=0;while(k*2+1<heap.length){let n=k*2+1;if(n+1<heap.length&&heap[n+1].score<heap[n].score)n++;if(heap[n].score>=last.score)break;heap[k]=heap[n];k=n;}heap[k]=last;}return top.id;};
  let remaining=c.planNodes;while(remaining-->0&&heap.length){const cur=pop();if(j.closed[cur])continue;
   if(cur===j.end){const out=[];for(let q=cur;q!==p.node;q=j.prev[q]){if(q<0){p.job=null;p.phase='retry';p.retry=c.retry;return;}out.push(q);}out.reverse();
    if(dist(p,point(p.node))>.001)out.unshift(p.node);p.path=out;p.goalKind=j.kind;p.phase=j.kind==='exit'?'exit':'walk';p.job=null;return;}
   if(++j.expanded>c.maxSearchNodes){p.job=null;p.phase='retry';p.retry=c.retry;p.failures=(p.failures||0)+1;return;}p.stuck=0;j.closed[cur]=1;for(const n of neighbours(cur)){const key=cur<n?cur+':'+n:n+':'+cur;let e=edgeCache.get(key);if(!e||simTime-e.at>2){e={ok:segment(point(cur),point(n)),at:simTime};edgeCache.set(key,e);}if(!e.ok)continue;
    const v=j.cost[cur]+dist(point(cur),point(n));if(v<j.cost[n]){j.cost[n]=v;j.prev[n]=cur;push(n,v+dist(point(n),point(j.end)));}}
  }
  if(!heap.length){p.job=null;p.phase='retry';p.retry=c.retry;p.failures=(p.failures||0)+1;}
 }
 function servicePlans(){if(!people.length)return;for(let k=0;k<people.length;k++){const i=(planCursor+k)%people.length,p=people[i];if(p.phase==='planning'){planCursor=(i+1)%people.length;planStep(p);break;}}}
 function reanchor(p){if(!safe(p))return false;const x=Math.round((p.x-bounds.left)/c.grid),z=Math.round((p.z-bounds.back)/c.grid);let best=-1,d=Infinity;
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){const a=x+dx,b=z+dz;if(a<0||a>=cols||b<0||b>=rows)continue;const i=b*cols+a;if(!pass(i))continue;const q=point(i),v=dist(p,q);if(v<d&&segment(p,q)){best=i;d=v;}}
  if(best<0)return false;p.node=best;if(!pass(p.origin)||components[p.origin]!==components[best]){const exits=pool('access').filter(i=>components[i]===components[best]);p.origin=pick(exits)??-1;}p.phase='retry';p.retry=0;return true;
 }
 function pool(kind){if(pools.has(kind))return pools.get(kind);const out=[];for(let i=0;i<grid.length;i++){if(!pass(i))continue;const p=point(i),d=rectGap(p.x,p.z,lot),park=region.park;
   const parking=Math.hypot(Math.max(Math.abs(p.x-park.x)-park.w/2,0),Math.max(Math.abs(p.z-park.z)-park.d/2,0));
   const access=region.routes.find(r=>r.id==='acesso');const shoulder=access&&region.near(access,p.x,p.z);
   if(kind==='access'&&p.z>=43&&p.z<=65&&shoulder>access.width/2+1.4&&shoulder<access.width/2+7)out.push(i);
   if(kind==='orbit'&&d>=1.4&&d<=9&&p.z<lot.front+8)out.push(i);
   if(kind==='woods'&&d>=9&&d<=21&&p.z<lot.front-2&&world.wooded?.(p.x,p.z,lot)===true)out.push(i);
   if(kind==='parking'&&Math.abs(p.x-park.x)<park.w/2-.5&&Math.abs(p.z-park.z)<park.d/2-.5)out.push(i);
  }pools.set(kind,out);return out;}
 function assign(p,kind,anchor){const choices=pool(kind).filter(i=>components[i]===components[p.node]&&(anchor==null||dist(point(i),point(anchor))<=6)&&i!==p.node);const goal=pick(choices);return goal!=null&&search(p,goal,kind);}
 function spawn(context){
  const access=pool('access'),orbit=pool('orbit');if(!access.length||!orbit.length)return;
  const anchor=pick(access),destination=pick(orbit),weights=c.classWeights,total=weights.reduce((a,b)=>a+b,0),roll=random()*total,klass=roll<weights[0]?'orbit':roll<weights[0]+weights[1]?'parking':'woods',group=++groupSerial;
  const high=clamp((Number(context.popularity)||0)/100,0,1),large=Number(context.capacity)>=100;
  const count=Math.min(c.activeLimit-people.length,random()<(.65-high*.2-(large?.1:0))?1:2+Math.floor(random()*2));
  const origins=access.filter(i=>dist(point(i),point(anchor))<=7).sort(()=>random()-.5),members=[],agenda={};
  for(const origin of origins){if(members.length>=count)break;const q=point(origin);if(!safe(q)||people.some(p=>dist(p,q)<1.2)||members.some(p=>dist(p,q)<1.2))continue;
   const p={id:'observer:'+ ++serial,group,klass,x:q.x,z:q.z,node:origin,origin,phase:'wait',goalKind:'orbit',path:[],stops:0,visited:false,wait:0,heading:0,retry:0,agenda};
   if(assign(p,'orbit',destination))members.push(p);
  }people.push(...members);
 }
 function sharedAnchor(p,kind){const key=kind+':'+p.stops;if(!(key in p.agenda)){const choices=pool(kind).filter(i=>components[i]===components[p.node]);p.agenda[key]=pick(choices);}return p.agenda[key];}
 function next(p){
  if(p.stops>=c.orbitStops&&p.klass!=='orbit'&&!p.visited){if(assign(p,p.klass,sharedAnchor(p,p.klass))||assign(p,p.klass,null))return;p.retry=c.retry;p.phase='retry';return;}
  if(p.stops>=c.orbitStops+(p.klass==='orbit'?0:1)){
   if(p.node===p.origin){p.phase='gone';return;}if(search(p,p.origin,'exit'))return;p.retry=c.retry;p.phase='retry';return;
  }
  if(!assign(p,'orbit',sharedAnchor(p,'orbit'))&&!assign(p,'orbit',null)){p.retry=c.retry;p.phase='retry';}
 }
 function tick(dt,ctx){
  if(!ctx?.lot||!Number.isFinite(dt)||dt<0||!Number.isFinite(ctx.minute)||!Number.isFinite(ctx.day))return;
  dt=Math.min(dt,.05);simTime+=dt;const key=[ctx.lot.left,ctx.lot.right,ctx.lot.back,ctx.lot.front,ctx.lot.tier].join(',');if(!grid||lotKey!==key)reset(ctx.lot);
  if(day!==ctx.day){day=ctx.day;rng=mixSeed(seed,day);acc=0;}if(scan<grid.length){build();for(const p of people){p.stuck=(p.stuck||0)+dt;if(p.stuck>c.stuckTimeout&&world.canRetire?.(p)===true)p.phase='fading';if(p.phase==='fading'&&world.canRetire?.(p)===true)p.opacity=Math.max(0,(p.opacity??1)-dt/c.fadeSeconds);}people=people.filter(p=>p.opacity!==0);return;}if(!components){labelComponents();return;}
  acc+=dt;if(acc>=c.spawnInterval){acc-=c.spawnInterval;const minute=((ctx.minute%1440)+1440)%1440,pop=clamp((Number(ctx.popularity)||0)/100,0,1),large=Number(ctx.capacity)>=100;
   const chance=clamp((minute<420?c.nightChance:c.dayChance)*(.5+pop)*(large?1.5:1),0,1);if(people.length<c.activeLimit&&random()<chance)spawn(ctx);}
  servicePlans();
  for(const p of people){
   if(p.phase==='retry'||p.phase==='remap'){p.noMotion=(p.noMotion||0)+dt;if((p.noMotion>c.maxNoMotion||p.failures>=3)&&world.canRetire?.(p)===true){p.phase='fading';p.job=null;p.opacity=1;}}
   if(p.phase==='remap'){p.stuck=(p.stuck||0)+dt;if(!reanchor(p)&&p.stuck>c.stuckTimeout&&world.canRetire?.(p)===true){p.phase='fading';p.opacity=1;}continue;}
   if(p.phase==='fading'){if(world.canRetire?.(p)!==true){p.opacity=1;continue;}p.opacity=Math.max(0,(p.opacity??1)-dt/c.fadeSeconds);if(p.opacity===0)p.phase='gone';continue;}
   if(p.phase==='planning'||p.phase==='retry'){p.stuck=(p.stuck||0)+dt;if(p.stuck>c.stuckTimeout&&world.canRetire?.(p)===true){p.phase='fading';p.job=null;p.opacity=1;continue;}}
   if(p.phase==='watch'){p.noMotion=0;p.wait-=dt;if(ctx.stage&&Number.isFinite(ctx.stage.x)&&Number.isFinite(ctx.stage.z))p.heading=Math.atan2(ctx.stage.x-p.x,ctx.stage.z-p.z);if(p.wait<=0)next(p);continue;}
   if(p.phase==='retry'){p.retry-=dt;if(p.retry<=0)next(p);continue;}
   if(p.phase!=='walk'&&p.phase!=='exit')continue;
   let budget=c.speed*dt;if(budget>0&&p.path.length){const target=point(p.path[0]),d=dist(p,target);if(d<1e-6){p.node=p.path.shift();continue;}
    const t=Math.min(1,budget/d),q={x:p.x+(target.x-p.x)*t,z:p.z+(target.z-p.z)*t};
    if(people.some(other=>other!==p&&other.phase!=='gone'&&dist(other,q)<.78)||world.occupied?.(q.x,q.z,c.radius)===true){p.stuck=(p.stuck||0)+dt;if(p.stuck>c.stuckTimeout&&world.canRetire?.(p)===true){p.phase='fading';p.opacity=1;}continue;}
    if(!segment({x:p.x,z:p.z},q)){const a=p.node,b=p.path[0],key=a<b?a+':'+b:b+':'+a;edgeCache.set(key,{ok:false,at:simTime});p.path=[];p.phase='retry';p.retry=c.retry;continue;}
    p.heading=Math.atan2(target.x-p.x,target.z-p.z);p.x=q.x;p.z=q.z;p.stuck=0;p.noMotion=0;p.failures=0;budget-=d*t;if(t===1)p.node=p.path.shift();
   }
   if(!p.path.length&&p.phase!=='retry'){
    if(p.phase==='exit'){p.phase='gone';continue;}p.phase='watch';if(p.goalKind===p.klass&&p.klass!=='orbit')p.visited=true;p.stops++;p.wait=c.watchMin+random()*(c.watchMax-c.watchMin);
   }
  }people=people.filter(p=>p.phase!=='gone');
 }
 return Object.freeze({tick,rows:()=>people.map(({path,job,agenda,...p})=>({...p})),selectSprite:(p,selector)=>typeof selector==='function'?selector({id:p.id,klass:p.klass,phase:p.phase}):null,
  diagnostics:()=>({components:components?Object.fromEntries(['access','orbit','parking','woods'].map(k=>{const h={};for(const i of pool(k)){const n=components[i];h[n]=(h[n]||0)+1;}return [k,h];})):null,ready:!!grid&&scan===grid.length,scanned:scan,total:grid?.length||0,counts:{access:grid&&scan===grid.length?pool('access').length:0,orbit:grid&&scan===grid.length?pool('orbit').length:0,parking:grid&&scan===grid.length?pool('parking').length:0,woods:grid&&scan===grid.length?pool('woods').length:0}})});
}
return Object.freeze({create,offscreen,CONFIG,LIMIT});
});
