/* R27 · Planta da região. X cresce para leste, +Z aponta para a estrada.
 * Geometria em metros, partilhada entre o terreno, a cena, a câmera e os testes.
 * O identificador de armazenamento do mapa continua sendo o de Primeira Noite. */
(function(root,factory){
  'use strict';
  const region=factory();
  if(typeof module==='object'&&module.exports)module.exports=region;
  else root.PVT_RAVE_LITORAL=region;
})(globalThis,()=>{
  'use strict';
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const extent=200,step=1.25,sea=0,sqrt=Math.SQRT1_2;
  // A square metre keeps the same texel density across all playable ground.
  // The atlas then compresses the distant ridges without repeating the border.
  const detail=178,falloff=72,span=detail+falloff,mapSize=2560;
  const uv=x=>{
    const t=Math.max(0,Math.abs(x)-detail);
    return .5+Math.sign(x)*(Math.min(detail,Math.abs(x))+falloff*t/(falloff+t))/(2*span);
  };
  const unproject=u=>{
    const x=(u-.5)*2*span,t=Math.max(0,Math.abs(x)-detail);
    return Math.sign(x)*(Math.min(detail,Math.abs(x))+falloff*t/Math.max(.001,falloff-t));
  };
  function spline(knots,spacing=2.2){
    const out=[knots[0]];
    for(let k=0;k<knots.length-1;k++){
      const a=knots[Math.max(0,k-1)],b=knots[k],c=knots[k+1],d=knots[Math.min(k+2,knots.length-1)];
      const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/spacing);
      for(let j=1;j<=n;j++){
        const t=j/n;
        out.push(j===n?c:b.map((m,i)=>{
          const u=2*a[i]-5*m+4*c[i]-d[i],v=3*(m-c[i])+d[i]-a[i];
          return m+.5*t*(c[i]-a[i]+t*(u+t*v));
        }));
      }
    }
    return out;
  }
  const highways=[
    [-405,213],[-352,186],[-295,184],[-253,175],[-224,162],[-165,137],[-133,118],[-106,101],[-84,90],[-55,81],[-29,65],
    [-12,58],[14,52],[35,40],[47,24],[59,10],[83,-7],[98,-29],
    [109,-53],[120,-68],[148,-89],[171,-99],[222,-117],[256,-148],[290,-176],[336,-186],[392,-231]
  ];
  const access=[[-84,90],[-90,82],[-91.6,72],[-88.2,60],[-87.7,51],[-91,43],[-91,38]];
  const routes=[];
  function route(id,width,kind,points,curve=true){
    const nodes=curve?spline(points):points;let length=0;
    const segments=nodes.slice(1).map(([x1,z1],i)=>{
      const [x,z]=nodes[i],dx=x1-x,dz=z1-z,ds=Math.hypot(dx,dz);
      const p={x,z,x1,z1,ux:dx/ds,uz:dz/ds,ds,at:length};length+=ds;return p;
    });
    const row={id,width,kind,nodes,segments,length};
    routes.push(row);return row;
  }
  const road=route('rodovia',8.2,'asfalto',highways);
  const dirt=route('acesso',6.7,'terra',access);
  route('portaria',6.1,'terra',[[-91,38],[-81,38],[-74,38],[-68.5,37],[-64.2,33.7],[-62.2,29],[-61.25,23],[-61.3,16]]);
  route('patio',5.4,'terra',[[-91,38],[-97,38.5],[-101,36],[-104.5,31],[-113.8,30]]);
  route('trilha',1.75,'trilha',[[-78.2,88],[-83.8,80],[-85.9,72],[-83.4,62],[-82.3,51],[-85.1,44],[-80,39.6]]);
  route('saída',2.1,'trilha',[[-56.6,15.5],[-56.6,19],[-57.6,22],[-59.85,26],[-61,30]]);
  route('vila',5.9,'areia',[[35,40],[42,46],[47,52.5],[54,56],[64,56],[76,56],[86,57.5],[91,63]]);
  route('praça',4.6,'areia',[[54,56],[54,72],[75.5,72],[76,56]],false);
  route('rua',3.9,'areia',[[54,72],[45,72.4],[39,68],[37,60]]);
  route('largo',3.6,'areia',[[76,64],[85,65],[91,63]]);
  route('orla',3.8,'areia',[[75.5,72],[81,76.5],[84,81],[86,86]]);
  route('travessa',2.4,'trilha',[[66,72],[66,78],[64,86.5],[61,92]]);
  route('dunas',1.75,'trilha',[[86,86],[89.5,89.5],[94.8,94.8]],false);
  function at(row,s,d=0){
    s=clamp(s,0,row.length);
    const a=row.segments.find(p=>p.at+p.ds>=s)||row.segments.at(-1);
    return [a.x+(s-a.at)*a.ux-d*a.uz,a.z+(s-a.at)*a.uz+d*a.ux];
  }
  function near(row,x,z){
    let d=Infinity;
    for(const p of row.segments){
      const u=x-p.x,v=z-p.z,t=clamp(u*p.ux+v*p.uz,0,p.ds);
      const a=u-t*p.ux,b=v-t*p.uz;
      d=Math.min(d,a*a+b*b);
    }
    return Math.sqrt(d);
  }
  // The tangent follows the shore. Positive depth points towards the sea.
  const shore=t=>136+4.8*Math.cos(t*.064)+2.4*Math.sin(t*.103)-1.7*Math.cos(t*.126);
  const depth=(x,z)=>(x+z)*sqrt-shore((x-z)*sqrt);
  const beach=(t,d)=>[(shore(t)+d+t)*sqrt,(shore(t)+d-t)*sqrt];
  const level=(x,z)=>2.48+.005*(x+64)+.54*Math.sin(.047*x)+.42*Math.cos(.031*z);
  function hills(x,z){
    const r=Math.hypot(x,z),coast=depth(x,z);
    const waves=3*Math.sin(.061*x+.034*z)+2.8*Math.cos(.074*z-.031*x)+1.6*Math.sin(.143*x-.042*z);
    const spurs=13*Math.cos(.031*x+.027*z)+9*Math.sin(.038*x-.057*z)+3*Math.cos(.163*z-.039*x);
    const ridge=13+waves+(26+spurs)*ease(145,233,r)+(11+spurs*.36)*ease(210,400,r);
    return mix(ridge,-5,ease(-39,1,coast));
  }
  function distant(x,z){
    const c=depth(x,z),r=Math.max(Math.abs(x),Math.abs(z));
    if(c>=-6)return Math.max(-5,-c*.11);
    let h=hills(x,z);
    if(r<386&&x*z<0){
      const hw=near(road,x,z);
      h=mix(h,level(x,z)+.08*Math.cos(Math.min(4.2,hw)*.54),(1-ease(5,16,hw))*(1-ease(228,386,r)));
    }
    if(c>=-42){
      h=mix(h,mix(2.76,1.08,ease(-29,-10,c)),ease(-42,-27,c));
      h=mix(h,Math.max(-5,-c*.11),ease(-11,-6,c));
    }
    return h;
  }
  const park={x:-105.65,z:30.1,w:26.5,d:19.9,vehicle:'Fiat Uno',occupants:5};
  // West verge of the entry lane: map faces the approaching queue, away from camp.
  const guide=Object.freeze({x:-66.65,z:21.65,angle:1.23,w:2.94,range:2.84});
  const rect=(x,z,r)=>Math.max(Math.abs(x-r.x)-r.w*.5,Math.abs(z-r.z)-r.d*.5);
  const meadow=(x,z)=>Math.max(-109.5-x,x+16.25,-50-z,z-16);
  const passage=(x,z)=>Math.max(-93-x,x+49,15-z,z-42);
  const reserve=(x,z)=>Math.min(meadow(x,z),passage(x,z));
  const forest=(x,z)=>Math.hypot((x-23)/29,(z+24)/33)+.081*Math.sin(x*.31+z*.18)+.037*Math.cos(z*.36-x*.29);
  const square={x:65,z:64,w:15.5,d:10};
  // Doors face local +Z. The village ground and the collision boxes use this list too.
  const houses=[
    [45,60.4,5.7,5.9,1,0], [44.75,78.6,7.9,5.5,2,1],
    [55.7,47.9,7.1,5.7,0,2,'armazem'],[65.6,48,8.7,6.8,0,3,'pousada'],
    [76.6,49.1,7.6,5.5,0,4], [86.6,49.65,6.8,5.7,0,1],
    [54.6,80.6,8.5,6.4,2,3], [72.8,80.2,6.7,5.5,2,0],
    [47.1,66.9,4.65,4.7,1,4], [85.1,70.8,5.7,4.7,2,2],
    [92.55,73.4,5.5,5.6,2,1], [97.4,61.4,7,5.4,3,3],
    [31.8,68.7,6.3,5.6,1,1], [63.5,40.3,5.9,4.9,0,4],
    [34.2,54.1,6.2,5.9,1,3],[55.2,90.6,5.5,4.7,1,4],
    [76.1,39,6.9,5.9,0,0],[85,41.2,7.5,5.9,0,3]
  ].map(([x,z,w,d,turn,tone,sign],i)=>({x,z,w,d,turn,tone,sign,i,angle:turn*Math.PI/2,
    bounds:{x,z,w:turn%2?d:w,d:turn%2?w:d}}));
  // Parked props. They never schedule visitors, charge money or count tickets.
  const cars=[
    [-115.5,24.25,.055,'db7051'],[-112.55,24.1,-.04,'c7d7d2'],[-109.44,24.6,.085,'53959b'],
    [-103.45,24.25,3.13,'e6bc62'],[-100.4,24.4,.03,'c9d8de'],[-97.18,24.34,-.12,'a4473b'],
    [-115.1,35.2,3.12,'638dac'],[-112,35.46,3.195,'e2d8c1'],[-108.84,35.25,-.082,'719778']
  ].map(([x,z,angle,color])=>({x,z,angle,color}));
  // Vegetation is planted once from the same clearances used to bake the shadows.
  function planting(){
    const u=random(463719),trees=[],scrub=[];
    const clear=(x,z,r)=>reserve(x,z)<r||rect(x,z,park)<r+.7||
      rect(x,z,square)<r+2||houses.some(h=>rect(x,z,h.bounds)<r+1.35)||
      routes.some(row=>near(row,x,z)<row.width*.5+r+(row===road?1.65:.64));
    const grid=4.48;
    for(let j=-40;j<=40;j++)for(let i=-40;i<=40;i++){
      const x=(i+u()*.96)*grid,z=(j+u()*.96)*grid,f=forest(x,z),coast=depth(x,z);
      if(coast>-18||clear(x,z,1.24)||palms.some(([a,b])=>(a-x)**2+(b-z)**2<8))continue;
      const village=x>29&&x<102&&z>33&&z<95;
      const lush=.5+.22*Math.sin(.118*x+.07*z)+.2*Math.cos(.23*z-.14*x)+.08*Math.cos(.48*z+.27*x);
      if(u()>(village?.24:f<1.2?.99:.44+lush*.65))continue;
      const h=(5.5+u()*5.2+lush*3.8)*(f<1.25?1.26:village?.63:.96);
      trees.push({x,z,h,r:.082+h*.0108,style:Math.floor(u()*4),yaw:u()*6.283});
    }
    for(let i=0;i<2300;i++){
      const x=u()*276-138,z=u()*276-138,c=depth(x,z);
      if(c>-10||clear(x,z,.34))continue;
      scrub.push({x,z,w:.69+u()*1.86,tone:u()});
    }
    for(let i=0;i<640;i++){
      const [x,z]=beach(u()*210-105,-10-u()*11.7);
      if(!clear(x,z,.34))scrub.push({x,z,w:.48+u()*1.49,tone:u()});
    }
    return {trees,scrub};
  }
  const palms=[
    [58.9,62.15],[71,65.97],[78.9,61.4],[39,75.4],[48.4,39.3],[93.7,54.6],
    [72.4,89.2],[82.6,87.7],[91.1,78.5],[35.8,84.2],[-118.4,40.3],[-96.7,42.3],
    ...[-76,-68,-67,-61,-48,-35,-28,-23,-21,-12,-8,8,12,14,26,29,39,52,54,67,78,86].map((t,i)=>beach(t,-13.7-i%4*1.61))
  ];
  let plants;
  const planted=()=>plants??=planting();
  // Label, symbol and point in the overview. The last four parameters frame a detail,
  // preserving the listener and the actor at their actual position.
  const views={
    festa:['Festa','stage',-59,1,39,.79,0,48],
    patio:['Estacionamento','car',-105,30,32,1.08,-.23,48],
    terra:['Acesso de terra','path',-88.5,70.2,43,.51,.25,49],
    mata:['Floresta Proibida','trees',20,-24,83,.61,.59,51],
    asfalto:['Rodovia','path',-5,57,52,.54,-1.19,48],
    vila:['Vilarejo','village',64.5,63.5,45,.64,.59,52],
    restinga:['Restinga','trees',89.8,89.8,18.5,.43,-2.34,52],
    praia:['Praia','wave',99.25,100.5,45,.61,-1.59,53]
  };
  // The overview marks the whole forest. From the road its identifying
  // feature is the sign at the foot of the ridge.
  const forestEdge={x:18.55,z:40.73,angle:.082};
  return Object.freeze({extent,step,sea,shore,beach,depth,uv,unproject,mapSize,hills,distant,level,rect,meadow,passage,reserve,forest,square,park,guide,cars,houses,forestEdge,
    routes,road,dirt,near,at,views,clamp,ease,mix,random,planted,palms});
});
