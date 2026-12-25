/* Pedestrian geometry, metres. Build once per change to the venue.
 * A connected walkable component is required BEFORE checkout. Long trips use
 * a bounded 8-neighbour search with a heap, then continuous segment tests.
 * Every actual step still consults the native collision model and neighbours. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.PVT_RAVE_PATHS=api;
})(globalThis,()=>{
  'use strict';
  const radius=.43,step=.4,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const point=(x,z)=>({x,z});
  const rect=([x,z,w,d],r=radius)=>[x-w/2-r,x+w/2+r,z-d/2-r,z+d/2+r];
  function hits(a,b,r){
    const dx=b.x-a.x,dz=b.z-a.z;
    let lo=0,hi=1;
    if(!dx){if(a.x<r[0]||a.x>r[1])return false;}
    else{
      const l=(r[0]-a.x)/dx,u=(r[1]-a.x)/dx;
      lo=Math.max(0,Math.min(l,u));hi=Math.min(1,Math.max(l,u));if(hi<lo)return false;
    }
    if(!dz)return a.z>=r[2]&&a.z<=r[3];
    const v=(r[2]-a.z)/dz,w=(r[3]-a.z)/dz;
    return Math.min(hi,Math.max(v,w))>=Math.max(lo,Math.min(v,w));
  }
  function grid(layout){
    const {site,blocks,lot,seatPoints}=layout,{frames,services,land}=site;
    const x0=lot.left,z0=lot.back,W=Math.ceil(lot.width/step)+1,H=Math.ceil(lot.depth/step)+1,size=W*H;
    const solid=new Uint8Array(size),cost=new Uint8Array(size),component=new Uint8Array(size);
    const ix=x=>(x-x0)/step,iz=z=>(z-z0)/step;
    const loc=k=>point(x0+k%W*step,z0+Math.floor(k/W)*step);
    function paint(arr,b,r,v){
      const [l,u,d,f]=rect(b,r);
      const L=Math.max(0,Math.ceil(ix(l))),R=Math.min(W-1,Math.floor(ix(u))),
        D=Math.max(0,Math.ceil(iz(d))),F=Math.min(H-1,Math.floor(iz(f)));
      if(R<L||D>F)return;
      for(let j=D;j<=F;j++)arr.fill(v,j*W+L,j*W+R+1);
    }
    const walls=blocks.map(b=>rect(b,radius));
    // A walker against a wall is legal at .315 m. Its next search must have
    // a valid source even when another visitor has forced it into the margin.
    // SITE.collides sweeps a circular body. A square dilation alone would
    // leave valid points at the corners with no outgoing edge in A*.
    const foot=.31499;
    const fine=blocks.map(b=>{
      const r=rect(b,foot),[l,h,d,f]=rect(b,0);
      r.spanX=[l,h,r[2],r[3]];r.spanZ=[r[0],r[1],d,f];
      r.corners=[[l,d],[h,d],[l,f],[h,f]];
      return r;
    });
    function swept(a,b,r){
      if(hits(a,b,r.spanX)||hits(a,b,r.spanZ))return true;
      const dx=b.x-a.x,dz=b.z-a.z,sq=dx*dx+dz*dz;
      for(const [x,z] of r.corners){
        const u=x-a.x,v=z-a.z;
        const t=sq?Math.min(1,Math.max(0,(dx*u+dz*v)/sq)):0;
        if((u-dx*t)**2+(v-dz*t)**2<foot*foot)return true;
      }
      return false;
    }
    const clear=(a,b,w=fine)=>{
      for(const r of w)if(hits(a,b,r)&&(w!==fine||swept(a,b,r)))return false;
      return true;
    };
    for(const b of blocks){
      paint(solid,b,.48,1);
      paint(cost,b,.96,3);
    }
    // Never plan a shortcut through the open gate, the road or the queue at the exit.
    for(let i=0;i<W;i++){solid[i]=1;solid[W*(H-1)+i]=1;}
    for(let j=0;j<H;j++){solid[j*W]=solid[(j+1)*W-1]=1;}
    const reserved=[];
    const reserve=(b,v)=>{paint(cost,b,0,v);reserved.push(rect(b,0));};
    const a=frames.stage;
    if(a&&layout.spots.length){
      const seats=layout.spots.map(i=>seatPoints[i]);
      const top=Math.min(...seats.map(p=>p.lz))-.71,bottom=Math.max(...seats.map(p=>p.lz))+.71;
      reserve(a.block([-59.055,(top+bottom)*.5,12.77,bottom-top]),40);
    }
    if(frames.bosque)reserve(frames.bosque.block([-33.5,-16.75,6.14,7.11]),40);
    const queues=[];
    for(const counters of Object.values(services))for(const q of counters){
      const p=q.slot(0),end=q.entry;
      const tail=q.slot(q.count-2);
      const strip=[(p.x+tail.x)*.5,(p.z+tail.z)*.5,Math.abs(p.x-tail.x)+1.44,Math.abs(p.z-tail.z)+1.44];
      reserve(strip,10);queues.push(rect(strip,0));paint(solid,strip,0,1);
    }
    const aisle=a&&reserved[0];
    // Cut the audience out of the public graph. The interior is only
    // available to directed legs from an aisle to an assigned dance pad.
    if(aisle)paint(solid,[(aisle[0]+aisle[1])/2,(aisle[2]+aisle[3])/2,
      aisle[1]-aisle[0],aisle[3]-aisle[2]],0,1);
    const gate=frames.gate;
    const landing=gate?gate.at(-63.12,13.39):point(-63.12,13.39);
    const exit=land.outbound[0];
    const shifts=[1,W,-1,-W,W+1,W-1,-W-1,1-W];
    function nearest(p,connected=false,avoid=null){
      let best=-1,d=Infinity;
      const cx=Math.round(ix(p.x)),cz=Math.round(iz(p.z));
      for(let n=1;n<=4&&best<0;n++){
        for(let z=Math.max(1,cz-n);z<=Math.min(H-2,cz+n);z++){
          for(let x=Math.max(1,cx-n);x<=Math.min(W-2,cx+n);x++){
            const k=x+z*W;
            if(solid[k]||connected&&!component[k]||avoid?.[k])continue;
            const q=loc(k),dd=(p.x-q.x)**2+(p.z-q.z)**2;
            if(dd<d&&clear(p,q)&&(!connected||!reserved.some(r=>!hits(p,p,r)&&hits(p,q,r)))){best=k;d=dd;}
          }
        }
      }
      return best;
    }
    const origin=nearest(landing),todo=new Int32Array(size);
    if(origin>=0){
      todo[0]=origin;component[origin]=1;
      for(let i=0,n=1;i<n;i++){
        const k=todo[i];
        for(let j=0;j<4;j++){
          const q=k+shifts[j];
          if(solid[q]||component[q]||cost[q]===40)continue;
          component[q]=1;todo[n++]=q;
        }
      }
    }
    const accessible=q=>nearest(q,true)>=0;
    // A clearance-valid point can still be in a disconnected sliver behind
    // a pole. Stay on the flooded component, including during local detours.
    function publicStep(x,z){
      const j=Math.round(iz(z)),i=Math.round(ix(x));
      return i>=0&&i<W&&j>=0&&j<H&&(!!component[j*W+i]||accessible({x,z}));
    }
    let reason='',conflict='';
    const require=(q,id,msg)=>{
      if(!reason&&!accessible(q)){reason=msg;conflict=id;}
    };
    require(landing,'gate','Libere a entrada da portaria.');
    require(exit,'gate','A saída precisa de uma passagem livre.');
    for(const m of site.items){
      if(!m.id.startsWith('decor-')&&!['canopy','depot','stage','gate','bosque'].includes(m.id))
        require(m.front,m.id,'Deixe uma passagem até a frente da construção.');
    }
    if(gate&&(!clear(land.gate,landing)||!clear(exit,land.outbound[1]))){reason='Libere a travessia da portaria.';conflict='gate';}
    for(const list of Object.values(services))for(const q of list){
      require(q.entry,q.id,'A fila precisa de uma entrada livre.');
      require(q.back,q.id,'A fila precisa de uma saída livre.');
      const p=q.slot(0);
      if(!clear(q.entry,p)||q.type==='bar'&&!clear(p,q.pickup)||q.type==='wc'&&
        [0,1].some(i=>!clear(p,q.passage(i))||!clear(q.passage(i),q.door(i)))){
        reason='Libere o caminho até o atendimento.';conflict=q.id;
      }
    }
    // Seats blocked by a mast are excluded, with no invisible dancer.
    // Every seat needs both a way in AND a way out. No opposing traffic in
    // a narrow row. This also rules out an inaccessible space behind a mast.
    const byRow=new Map(),spots=[];
    for(const i of layout.spots){
      const q=seatPoints[i];
      if(!byRow.has(q.row))byRow.set(q.row,[accessible(q.enter),accessible(q.leave)]);
      const [left,right]=byRow.get(q.row);
      if(!clear(q,q.rowPoint))continue;
      const inbound=left&&clear(q.enter,q.rowPoint),outbound=right&&clear(q.leave,q.rowPoint);
      if(!inbound||!outbound)continue;
      spots.push(i);
    }
    if(site.grove){
      for(let j=0;j<4;j++){
        const q=site.grove.spot(j*6);
        require(frames.bosque.at(-37.55,frames.bosque.local(q.x,q.z).z-.81),'bosque','Libere a lateral esquerda do Bosque.');
        require(frames.bosque.at(-29.32,frames.bosque.local(q.x,q.z).z+.81),'bosque','Libere a lateral direita do Bosque.');
      }
    }
    const paths=new Map(),avoid=new Uint8Array(size),stamps=new Uint32Array(size),closed=new Uint32Array(size);
    const scores=new Float32Array(size),parent=new Int32Array(size);
    const heap=new Int32Array(size*4),value=new Float64Array(size*4);
    let sequence=0,length=0,searches=0,visits=0;
    function push(k,v){
      let i=++length;
      while(i>1&&value[i>>1]>v){heap[i]=heap[i>>1];value[i]=value[i>>1];i>>=1;}
      heap[i]=k;value[i]=v;
    }
    function pop(){
      const k=heap[1],end=heap[length],v=value[length--];
      let i=1;
      while(i*2<=length){
        let j=i*2;
        if(j<length&&value[j+1]<value[j])j++;
        if(v<=value[j])break;
        heap[i]=heap[j];value[i]=value[j];i=j;
      }
      heap[i]=end;value[i]=v;return k;
    }
    const disc=(p,r)=>[p.x-r,p.x+r,p.z-r,p.z+r];
    function path(start,end,occupants=null,budget=size){
      if(!start||!end)return null;
      if(dist(start,end)<.05)return [point(end.x,end.z)];
      const transient=occupants?.length>0;
      const key=transient?null:[start.x,start.z,end.x,end.z].join('/');
      if(key&&paths.has(key))return paths.get(key).slice();
      const obstacles=[];
      if(transient){
        avoid.fill(0);
        for(const p of occupants){
          if(dist(p,start)<.74||dist(p,end)<.74)continue;
          paint(avoid,[p.x,p.z,1.42,1.42],0,1);
          obstacles.push(disc(p,.66));
        }
      }
      const soft=reserved.filter(r=>!hits(end,end,r)&&!hits(start,start,r));
      const visible=(a,b)=>clear(a,b,walls)&&clear(a,b,soft)&&clear(a,b,obstacles);
      if(visible(start,end))return [point(end.x,end.z)];
      const s=nearest(start,true,transient?avoid:null),t=nearest(end,true,transient?avoid:null);
      if(s<0||t<0)return clear(start,end)&&clear(start,end,soft)&&!transient?[point(end.x,end.z)]:null;
      sequence++;length=0;searches++;
      const tx=t%W,tz=(t/W)|0;
      function add(k,g,prev){
        const x=Math.abs(k%W-tx),z=Math.abs(((k/W)|0)-tz);
        parent[k]=prev;stamps[k]=sequence;scores[k]=g;
        push(k,g+(Math.max(x,z)+.41421*Math.min(x,z))*1.06);
      }
      add(s,0,-1);
      const blocked=k=>solid[k]||transient&&avoid[k];
      while(length&&budget>0){
        const k=pop();
        if(closed[k]===sequence)continue;
        visits++;budget--;closed[k]=sequence;
        if(k===t)break;
        for(let j=0;j<8;j++){
          const next=k+shifts[j];
          if(blocked(next)||closed[next]===sequence)continue;
          if(j>=4&&(blocked(k+shifts[j-4])||blocked(k+shifts[(j-3)%4])))continue;
          const penalty=cost[next];
          const g=scores[k]+(j<4?1:1.414214)*(1+penalty*.58);
          if(stamps[next]!==sequence||scores[next]>g+.0001)add(next,g,k);
        }
      }
      if(closed[t]!==sequence)return null;
      const raw=[point(end.x,end.z)];
      for(let k=t;k!==-1;k=parent[k])raw.push(loc(k));
      raw.push(start);raw.reverse();
      // String-pull locally. Do not turn an L-shaped route into a diagonal
      // across a corner, or cut through the reserved dance pads and queue.
      const result=[];
      for(let i=0;i<raw.length-1;){
        let j=i+1;
        for(let h=i+2;h<raw.length;h++){
          if(visible(raw[i],raw[h]))j=h;
          else if(h>j+2)break;
        }
        if(j===i+1&&!clear(raw[i],raw[j]))return null;
        if(!result.length||dist(result.at(-1),raw[j])>.03)result.push(raw[j]);
        i=j;
      }
      if(key){
        if(paths.size>=384)paths.delete(paths.keys().next().value);
        paths.set(key,result.slice());
      }
      return result;
    }
    const exterior=(p,q)=>clear(p,q)&&(!aisle||!hits(p,q,aisle))&&clear(p,q,queues);
    const onFloor=p=>aisle&&p.x>aisle[0]&&p.x<aisle[1]&&p.z>aisle[2]&&p.z<aisle[3];
    const inLine=p=>queues.some(r=>p.x>r[0]&&p.x<r[1]&&p.z>r[2]&&p.z<r[3]);
    // A small bow in a public leg, not another graph search. Keep the
    // last metre on its original heading if entering a reserved lane.
    function publicBend(start,end,side,fraction){
      const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);
      if(length<3.6)return null;
      const mid=point(start.x+dx*fraction-dz/length*side,start.z+dz*fraction+dx/length*side);
      if(mid.x<x0+.48||mid.x>lot.right-.48||mid.z<z0+.48||mid.z>Math.min(lot.front-.48,14.52))return null;
      const reservedEnd=reserved.filter(r=>hits(end,end,r));
      const foot=reservedEnd.length?point(end.x-dx/length*1.05,end.z-dz/length*1.05):end;
      const safe=(a,b)=>clear(a,b,walls)&&clear(a,b,reserved);
      if(dist(start,mid)+dist(mid,foot)+dist(foot,end)>length+Math.min(.42,length*.038)||
         !safe(start,mid)||!safe(mid,foot)||!publicStep(mid.x,mid.z))return null;
      if(foot!==end&&(!clear(foot,end)||reserved.some(r=>!reservedEnd.includes(r)&&hits(foot,end,r))))return null;
      return foot===end?[mid]:[mid,foot];
    }
    const fingerprint=blocks.map(b=>b.slice(0,4).join(',')).join('|');
    return {spots,reason,conflict,landing,exit,accessible,publicStep,path,clear,exterior,onFloor,inLine,publicBend,fingerprint,stats:()=>({size,searches,visits,cached:paths.size})};
  }
  return Object.freeze({grid,hits});
});
