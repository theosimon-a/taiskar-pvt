/* Speaker sizing for the game. Output is a relative rating. Audio remains
 * spatial in the native player, whose per-seat probes also feed satisfaction. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_ACUSTICA=api;
})(globalThis,()=>{
  'use strict';
  const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
  const bands=['bass','mid','high'];
  const voices={sub:[1,0,0],mid:[0,1,0],high:[0,0,1],top:[0,1,.94],array:[0,1,1]};
  // Larger stages put the mains farther from the crowd. One point of target
  // is additional capacity, not a request to turn up the computer volume.
  const required=[9.7,15.4,24,38,55],crowdLoad=[.35,.35,.43,.59,.77];
  const rows=['front','middle','back'];
  const labels={front:'Frente',middle:'Centro',back:'Fundo',left:'Esquerda',right:'Direita'};
  function source(row){
    const voice=voices[row.role];
    if(!voice||!row.enabled||!Number.isFinite(row.output))return null;
    const sub=row.role==='sub',line=row.role==='array';
    const height=Math.max(0,row.height||0);
    const range=line?(row.sku==='aresta6'?27:19):sub?17:12+Math.min(10,row.output*.16);
    const spread=line?.79:row.role==='high'?.98:row.sku==='orbita'?1.31:1.09;
    return {...row,voice,sub,line,range,spread,s:Math.sin(row.yaw),c:Math.cos(row.yaw),
      lift:Math.min(1.1,.85+height*.116),power:row.output*clamp((row.gain??92)/92,0,1.09)};
  }
  function at(sources,p){
    const level=[0,0,0];
    let main=0,other=0;
    for(const s of sources){
      const x=p.x-s.x,z=p.z-s.z,d=Math.max(.05,Math.hypot(x,z));
      const cos=clamp((x*s.s+z*s.c)/d,-1,1);
      // Directivity, falloff and height. Bass couples across the front while
      // the mid/high cabinets benefit from toe-in and distributed fills.
      const aim=s.sub?.86+.14*cos:.08+.92*clamp((s.spread+.27-Math.acos(cos))/.76);
      const soft=clamp(1.07/(1+.61*(d/s.range)**2));
      const gain=aim*soft*(s.sub?1:s.lift);
      if(s.voice[1]){
        const clarity=clamp(gain*1.17*Math.sqrt((s.gain??92)/92));
        if(clarity>main){other=main;main=clarity;}else other=Math.max(other,clarity);
      }
      for(let i=0;i<3;i++)level[i]+=s.voice[i]*s.power*gain;
    }
    return {level,cover:.8*main+.2*other};
  }
  function average(samples,tier){
    const n=samples.length||1,ratings={tier,coverage:Math.round(100*samples.reduce((v,x)=>v+x.cover,0)/n)};
    for(let i=0;i<3;i++){
      const mean=samples.reduce((v,x)=>v+x.level[i],0)/n;
      const deviation=Math.sqrt(samples.reduce((v,x)=>v+(x.level[i]-mean)**2,0)/n);
      ratings[bands[i]]=Math.max(0,mean-.38*deviation);
    }
    return ratings;
  }
  function measure(mounts,spots,tier=0,frame=null){
    const sources=mounts.map(source).filter(Boolean);
    // Cabinets covering one band from a common stack couple with diminishing
    // returns. Spreading a pair around the dance floor can beat a third box.
    const counts=new Map();
    for(const s of sources){
      if(!s.root)continue;
      const key=s.root+'|'+s.voice.join('.');
      counts.set(key,(counts.get(key)||0)+1);s.group=key;
    }
    for(const s of sources)if(s.group)s.power/=Math.pow(counts.get(s.group),.245);
    const positions=spots.map(p=>({...at(sources,p),x:frame?p.lx:p.x,z:frame?p.lz:p.z})).sort((a,b)=>a.z-b.z);
    const field=average(positions,tier);
    if(!positions.length)return {...field,zones:[]};
    const width=positions.length/3;
    const zones=rows.map((id,i)=>{
      const group=positions.slice(Math.round(i*width),Math.round((i+1)*width));
      const slice=group.length?group:positions,z=slice.reduce((a,p)=>a+p.z,0)/slice.length;
      return {id,label:labels[id],x:-59,z,...average(slice,tier)};
    });
    for(const [id,k] of [['left',-1],['right',1]]){
      const group=positions.filter(p=>(p.x+59)*k>2);
      if(!group.length)continue;
      zones.push({id,label:labels[id],x:-59+k*3.7,z:zones[1].z,...average(group,tier)});
    }
    return {...field,zones:frame?zones.map(frame.point):zones};
  }
  function pressure(field,people=0){
    const target=(required[field.tier]??required[0])+(crowdLoad[field.tier]??.35)*Math.max(0,people);
    const bass=clamp(field.bass/(target*1.16)),mid=clamp(field.mid/target),high=clamp(field.high/(target*.91));
    const weakest=bass<mid&&bass<high?'graves':mid<=high?'médios':'agudos';
    const mix=.29*bass+.46*mid+.25*high;
    const feel=mid>0?mix*(.81+.19*field.coverage/100):0;
    return {index:Math.round(100*feel),bass:Math.round(bass*100),mid:Math.round(mid*100),high:Math.round(high*100),
      weakest,people,coverage:field.coverage,feel};
  }
  function response(field,people){
    const p=pressure(field,people),groove=clamp((p.feel-.62)/.36,-1,1);
    return {pressure:p,groove,draw:1+.10*groove,stay:1+.085*groove};
  }
  function operational(field,people,live){
    if(live)return response(field,people);
    // A stopped or unpowered main stage is not a penalty on the second stage.
    const quiet={tier:field.tier,bass:0,mid:0,high:0,coverage:0};
    return {pressure:pressure(quiet,people),groove:0,draw:1,stay:1};
  }
  return Object.freeze({measure,pressure,response,operational});
});
