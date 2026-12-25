/* Cerrado, Caatinga e Pampa. Uma única festa com ambientes regionais. */
(function(root){
 'use strict';
 const worlds=root.PVT_RAVE_STANDARD_WORLDS,S=root.PVT_RAVE_SITE,W=root.PVT_RAVE_WORKSHOP,M=root.PVT_RAVE_MESH;
 const common=(()=>{
const add = (a,b) => [a[0]+b[0], a[1]+b[1]];
const sub = (a,b) => [a[0]-b[0], a[1]-b[1]];
const mul = (a,k) => [a[0]*k, a[1]*k];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1];
const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
const perp = a => [-a[1],a[0]];
const len = a => Math.hypot(...a);
const unit = a => {const n=len(a); if (!n) throw Error('Segmento nulo'); return mul(a,1/n);};
const dist = (a,b) => len(sub(a,b));
const mix = (a,b,t) => add(a,mul(sub(b,a),t));
const clamp = (v,a=0,b=1) => Math.max(a,Math.min(b,v));
const join = (...parts) => parts.flatMap((p,i) => i && dist(parts[i-1].at(-1),p[0]) < 1e-7 ? p.slice(1) : p);
const arc = (c,r,a,b,n=32) => Array.from({length:n+1},(_,i) => {
  const u=a+(b-a)*i/n; return add(c,[r*Math.cos(u),r*Math.sin(u)]);
});
const cubic = (p,a,b,q,n=48) => Array.from({length:n+1},(_,i) => {
  const t=i/n; return mix(mix(mix(p,a,t),mix(a,b,t),t),mix(mix(a,b,t),mix(b,q,t),t),t);
});
function smooth(points,r) {
  const out=[points[0]];
  for(let i=1;i<points.length-1;i++) {
    const p=points[i],u=unit(sub(p,points[i-1])),v=unit(sub(points[i+1],p));
    const theta=Math.acos(clamp(dot(u,v),-1,1)),side=Math.sign(cross(u,v));
    if (theta<.001 || !side) {out.push(p); continue;}
    const d=Math.min(r*Math.tan(theta/2),.46*dist(p,points[i-1]),.46*dist(p,points[i+1]));
    const rad=d/Math.tan(theta/2),start=sub(p,mul(u,d)),center=add(start,mul(perp(u),side*rad));
    const rel=sub(start,center),a=Math.atan2(rel[1],rel[0]);
    out.push(...arc(center,rad,a,a+side*theta,Math.max(8,Math.ceil(rad*theta/.7))));
  }
  return [...out,points.at(-1)];
}
function sample(points,step=1) {
  const s=[0]; for(let i=1;i<points.length;i++)s.push(s.at(-1)+dist(points[i-1],points[i]));
  const total=s.at(-1),n=Math.ceil(total/step),out=[]; let j=1;
  for(let i=0;i<=n;i++) {
    const d=total*i/n; while(j<s.length-1 && s[j]<d)j++;
    out.push(mix(points[j-1],points[j],(d-s[j-1])/(s[j]-s[j-1])));
  }
  return out;
}
function offset(points,amount) {
  const p=sample(points,.8);
  return p.map((q,i) => add(q,mul(perp(unit(sub(p[Math.min(i+1,p.length-1)],p[Math.max(i-1,0)]))),amount)));
}
function tangent(points,last=false) {
  const n=points.length; return last ? unit(sub(points[n-1],points[n-2])) : unit(sub(points[1],points[0]));
}

function paths() {
  // Tronco e dimensões da baia vêm do ensaio; a amostra é apenas um corredor cinza.
  const road=[[55,57],[49,78],[29,94.5],[-11,101.5],[-67,99],[-74,84],[-82,68]];
  const center=smooth(road,14),inLane=offset(center,1.95),outLane=offset(center,-1.95);
  const top=45.55,r=5.5,B=-80,C=-82.3,h=top+r,E=[B+r,h],N=[B,top],W=[C,top],S=[C-r,h];
  const ci=inLane.at(-1),co=outLane.at(-1);
  const incoming=cubic(ci,add(ci,mul(tangent(inLane,true),7.5)),add(E,[0,6]),E);
  const outgoing=cubic(S,add(S,[0,4.6]),add(co,mul(tangent(outLane,true),5.9)),co);
  const bay=join(incoming,arc([B,h],r,0,-Math.PI/2),[N,W],arc([C,h],r,-Math.PI/2,-Math.PI),outgoing);
  const arrival=[[-83,42],[-82.3,39.6],[-81.56,37.66],[-80,37],[-74,37],[-69,36],[-65,33],[-63,29],[-63.12,26.55],[-61.54,26.36]];
  const returnWalk=[[-61.54,26.36],[-59.9,26],[-61.2,30],[-63.6,34.6],[-68,38],[-74,39.3],[-80,39.3],[-79.6,42]];
  return {road, inLane:sample(inLane), bay:sample(bay,.45), outLane:sample([...outLane].reverse()),
    arrival:sample(arrival,.75), returnWalk:sample(returnWalk,.75),
    P:[-83,42], R:[-79.6,42], festival:[-61.54,26.36]};
}
function asAsset(batch) {
  const bin=batch.bins[0],count=bin.length/11;
  if (!Number.isInteger(count) || count>65535) throw Error('Malha excede o índice de 16 bits');
  const p=new Float32Array(count*3),i=new Uint16Array(count),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let n=0;n<count;n++) {
    i[n]=n;
    for(let k=0;k<3;k++){const v=bin.array[n*11+k];p[n*3+k]=v;lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}
  }
  return {bounds:[lo,hi],primitives:[{p,i}]};
}
 return Object.freeze({paths,asAsset});})();
 const sol=(()=>{
 const graybox=common,entry=worlds.rows[1].entry;
  const site = Object.freeze({
    lot: Object.freeze({left:-75.5, right:-42.5, back:-12.5, front:15.5}),
    access: Object.freeze([-61.54,16.8])
  });
  const authoredBounds=Object.freeze({left:-104,right:76,back:-24,front:120});
  const bounds=Object.freeze({...authoredBounds,left:-124,back:-68});
  const reserve=Object.freeze({left:-108,right:-18,back:-48.5,front:15.5});
  const houses = [
    [42,51,6,5,3.2,'e4c59b','8b3e27'], [42,65,5,6,3.1,'d3a376','8e402d'],
    [67,57,7,5,3.5,'ccb893','6e4132'], [54,44,5,5,2.8,'ded0a3','a25433']
  ];
  const isEntry = e => !!e && typeof e === 'object' && !Array.isArray(e) &&
    Object.keys(e).length === Object.keys(entry).length &&
    Object.keys(entry).every(k => Object.hasOwn(e,k) && e[k] === entry[k]);
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const smooth = t => {
    t=Math.min(1,Math.max(0,t));
    return t*t*(3-2*t);
  };
  function terrain(batch) {
    const step=4, nx=(bounds.right-bounds.left)/step, nz=(bounds.front-bounds.back)/step;
    function plateau(x,z,cx,cz,rx,rz,height) {
      const d=Math.hypot((x-cx)/rx,(z-cz)/rz);
      return height*(1-smooth((d-.44)/.56));
    }
    function node(x,z) {
      // Mantém o lote inicial inteiro plano para a planta nativa da mesma rave.
      const edge=Math.max(site.lot.left-x,x-site.lot.right,site.lot.back-z,z-site.lot.front);
      const rise=.16*Math.sin(x*.10)+.12*Math.cos(z*.11)+.0015*(x+70);
      const mesa=plateau(x,z,-9,48,38,25,9.5)+plateau(x,z,-28,68,16,13,2.8);
      // Mesmo datum da festa. A reserva apoia os cinco lotes sem comprá-los.
      const rim=Math.max(reserve.left-x,x-reserve.right,reserve.back-z);
      const leveled=smooth((rim-4)/12);
      // Z=16 e Z=20 são linhas da própria malha. Não rebaixar o acesso.
      const apron=smooth((z-reserve.front-.5)/4);
      const grade=leveled+(1-leveled)*apron;
      // Ombros baixos da chapada, além dos lotes; sem interferir no traçado de chegada.
      const shoulders=plateau(x,z,-115,-53,12,19,1.45)+plateau(x,z,-71,-63,44,9,.8);
      return Math.fround(2.3+(rise+mesa+shoulders)*smooth((edge-4)/11)*grade);
    }
    const grid=Array.from({length:nz+1},(_,j)=>Array.from({length:nx+1},
      (_,i)=>[bounds.left+i*step,node(bounds.left+i*step,bounds.back+j*step),bounds.back+j*step]));
    const earth=['a8754a','ad7f50','b18553','b48757'];
    for (let j=0;j<nz;j++) for (let i=0;i<nx;i++) {
      const a=grid[j+1][i],b=grid[j+1][i+1],c=grid[j][i+1],d=grid[j][i];
      const onLot=a[0]<site.lot.right && b[0]>site.lot.left && c[2]<site.lot.front && a[2]>site.lot.back;
      // O padrão ocre permanece ancorado ao grid autoral, não à nova borda.
      const gx=(a[0]-authoredBounds.left)/step,gz=(c[2]-authoredBounds.back)/step;
      const tone=(gx*13+gz*7+gx*gz)%earth.length;
      const color=onLot?'bca175':Math.max(a[1],b[1],c[1],d[1])>5.5?'a46a46':earth[(tone+earth.length)%earth.length];
      batch.face(a,b,c,d,color);
    }
    return function floor(x,z) {
      const u=Math.max(0,Math.min(nx,(x-bounds.left)/step));
      const v=Math.max(0,Math.min(nz,(z-bounds.back)/step));
      const i=Math.min(nx-1,Math.floor(u)),j=Math.min(nz-1,Math.floor(v)),s=u-i,t=v-j;
      const a=grid[j][i][1],b=grid[j][i+1][1],c=grid[j+1][i][1],d=grid[j+1][i+1][1];
      return s+t<=1?a*(1-s-t)+b*s+c*t:d*(s+t-1)+b*(1-t)+c*(1-s);
    };
  }
  function routeData() {
    const p=graybox.paths();
    const nearest=pivot=>p.bay.reduce((best,q,i)=>distance(q,pivot)<distance(p.bay[best],pivot)?i:best,0);
    const pickUp=nearest(p.R), dropOff=nearest(p.P);
    const start=Math.max(0,Math.min(pickUp,dropOff)-24);
    const toP=[...p.bay.slice(start,dropOff+1),p.P];
    const fromR=[p.R,...p.bay.slice(pickUp),...p.outLane.slice(1)];
    const village=[p.inLane[0],[53,56.3],[48,56],[44,56],[38,56]];
    const entryHeading=Math.atan2(toP[0][0]-toP[1][0],toP[0][1]-toP[1][1]);
    return {...p,toP,fromR,village,
      toSite:[...p.arrival,site.access], fromSite:[site.access,...p.returnWalk],
      entryHeading, spawn:toP[0]};
  }
  function loadScene(request, mesh) {
    if (!isEntry(request) || typeof mesh?.build !== 'function') return null;
    const roads=routeData();
    const ground=mesh.build(), paving=mesh.build(), buildings=mesh.build(), plants=mesh.build();
    const floor=terrain(ground);
    const at=(x,z,dy=0)=>[x,floor(x,z)+dy,z];
    function strip(line,width,color) {
      const edges=line.map(([x,z],i)=>{
        const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)];
        const dx=b[0]-a[0],dz=b[1]-a[1],k=width/(2*Math.hypot(dx,dz));
        return [at(x-dz*k,z+dx*k,.025),at(x+dz*k,z-dx*k,.025)];
      });
      for(let i=1;i<edges.length;i++)paving.face(edges[i-1][0],edges[i][0],edges[i][1],edges[i-1][1],color);
    }
    strip(roads.inLane,3.88,'8e643f');
    strip(roads.outLane,3.88,'8e643f');
    strip(roads.bay,4.12,'9d744a');
    strip(roads.village,3.3,'bc9768');
    roads.freight=[[48,56],[37,70],[15,86],[-42,94],[-86,80],[-94,61],...S.fixed(W.layout(W.base,W.plots[0])).site.depot.route.map(q=>[q.x,q.z])];
    strip(roads.freight,4.2,'976943');
    const freightRoad=roads.freight.map(q=>S.pt(...q)),origin=freightRoad[0],destination=freightRoad.at(-1);
    const freight={road:freightRoad,origin,airOrigin:S.pt(50,44),destination,meters:length(roads.freight),airMeters:distance(roads.freight[0],roads.freight.at(-1))};
    strip(roads.toP.slice(-2),1.65,'d6b47e');
    strip(roads.fromR.slice(0,2),1.65,'c2aa79');
    strip(roads.toSite,1.7,'d6b47e');
    strip(roads.fromSite,1.7,'c2aa79');

    for(const [x,z,w,d,h,wall,tile] of houses) {
      const y=floor(x,z), top=y+h, ridge=top+1.0;
      buildings.box(x,y-.13,z,w,h+.13,d,wall);
      const l=x-w/2,r=x+w/2,back=z-d/2,front=z+d/2;
      const a=[l,top,back],b=[r,top,back],c=[r,top,front],e=[l,top,front];
      const u=[l,ridge,z],v=[r,ridge,z];
      buildings.face(a,u,v,b,tile);
      buildings.face(u,e,c,v,tile);
      buildings.face(a,e,u,u,wall);
      buildings.face(b,v,c,c,wall);
      const frontZ=front+.018;
      buildings.face([x-.52,y,frontZ],[x+.52,y,frontZ],[x+.52,y+2,frontZ],[x-.52,y+2,frontZ],'59412f');
    }
    // Balizadores do desembarque e da volta, fora do eixo do passeio.
    for(const [x,z,w,h,color] of [[-84.6,42,.25,1.08,'e5c891'],[-77.95,42,.25,1.08,'a6af79'],
      [-65.5,18,.28,1.35,'e5c891'],[-57.3,18,.28,1.35,'e5c891']]) {
      buildings.box(x,floor(x,z)-.06,z,w,h,w,color);
    }
    const vegetation=[[-95,54],[-92,73],[-67,55],[-49,42],[-37,33],[-20,68],[-2,32],[17,42],
      [35,71],[51,42],[63,70],[-84,29],[-47,24],[-117,-49],[-114,-29],[-101,-61],[-74,-59],[-41,-60],[-8,-40]];
    for(const [i,[x,z]] of vegetation.entries()) {
      const h=1.45+(i%4)*.22;
      const fork=at(x+.33,z,h),a=at(x-.65,z+.32,h+.72),b=at(x+.78,z-.27,h+.53);
      buildings.rod(at(x,z,-.07),fork,.11,'62492f',0,6,.075);
      buildings.rod(fork,a,.074,'725337',0,6,.035);
      buildings.rod(fork,b,.07,'725337',0,6,.03);
      plants.rod([a[0],a[1]-.23,a[2]],[a[0],a[1]+.22,a[2]],.64,'777442',0,7,.29);
      plants.rod([b[0],b[1]-.21,b[2]],[b[0],b[1]+.3,b[2]],.61,'8b8149',0,7,.23);
      for (let j=0;j<5;j++) {
        const q=x+(j-2)*.46,w=z+1.15;
        plants.rod(at(q,w),at(q+(j%2?.2:-.17),w+.11,.3+.07*(j%3)),.045,'bb9b54',0,4,0);
      }
    }
    const rows=[['ground',ground,true],['paving',paving,false],['buildings',buildings,true],['plants',plants,false]]
      .map(([role,batch,solid])=>({
        role,batch,solid,id:entry.mapId+'-'+role,key:'pvt_sol_base_'+role,x:0,y:0,z:0,heading:0,scale:1,
        asset:solid?graybox.asAsset(batch):null
      }));
    const [x,z]=roads.spawn;
    return {entry, bounds, floor, rows, roads, site, freight, spawn:{x,y:floor(x,z),z,heading:roads.entryHeading},
      landmarks:{village:{name:'Vila da Dobra Oca',at:[49,56]},p:{name:'Desembarque',at:roads.P},
        rave:{name:'Área da rave',at:site.access},r:{name:'Retorno',at:roads.R}}};
  }

 return Object.freeze({loadScene});})();
  const mapas = [
    {
      nome: "Osso de Luz",
      bioma: "Caatinga",
      vila: "Baixio dos Três Lastros",
      sitio: "Mesa do Veio Cego",
      especiais: ["Vau das Duas Marcas","Concha da Viga"],
      A: [-23,58],
      B: [-9,0],
      airOrigin: [36.5,91],
      carga: [[37.5,102],[20,125],[-15,140],[-63,132.5],[-84,92],[-91,60],[-91,38]],
      carros: [[37.5,102],[-16,94],[-45,86],[-67,74],[-84,53]],
      trilha: [[-61.54,26.36],[-23,58],[8,78],[37.5,102]],
      desvio: [[-61.54,26.36],[-26,24],[-9,0],[13,16],[32,37],[47,67],[37.5,102]],
      telas: [[[22,48],[22,87]],[[-16,-7],[-16,5]]],
      id: "osso-de-luz",
      template: "mesa-do-veio-cego",
      limites: [-125,95,-60,165],
      rua: [[39,83],[37.5,102],[39,120],[59,120]],
      edificios: [["Galpão de separação",51,111,14,9,5.6],["Radiadores",49,98,10,7,3.65],["Lotação",48,88,8,5,3],["Casa da venda",22,110,6,5,3.4],["Casa do lajedo",29,87,6,5,3.1],["Casa do baixio",61,97,7,5,3.6],["Cisterna",57,87,4,4,2.7]],
      tons: ["b96f46","dea968","edce93","af8758","d3ae7d","a15b43","e9c477","5b756b"],
      marcos: [[27,96],[41,109],[14,35],[-8,8],[-26,62]]
    },
    {
      nome: "Rente ao Vento",
      bioma: "Pampa",
      vila: "Vila do Arame Surdo",
      sitio: "Campo da Dobra Longa",
      especiais: ["Brete da Volta","Galpão do Lampejo"],
      A: [31,73.5],
      B: [-5,40],
      airOrigin: [53,5],
      carga: [[57,16],[53,51],[31,73.5],[-15,80.5],[-66,78],[-88,63],[-91,38]],
      carros: [[57,16],[53,51],[31,73.5],[-16,64],[-54,67],[-84,53]],
      carros2: [[57,16],[53,51],[31,73.5],[-15,80.5],[-66,78],[-79,64],[-84,53]],
      trilha: [[-61.54,26.36],[-13,22],[23,20],[57,16]],
      desvio: [[-61.54,26.36],[-30,45],[-5,40],[35,37],[57,16]],
      acessoA: [[57,16],[49,49],[31,73.5]],
      telas: [[[14,-17],[14,16]]],
      id: "rente-ao-vento",
      template: "campo-da-dobra-longa",
      limites: [-125,100,-60,115],
      rua: [[56,-4],[57,16],[59,36],[81,36]],
      edificios: [["Salão de embarque",70,15,15,8,5.9],["Pátio de reboques",69,28,12,8,4.6],["Venda da costa",68,3,9,6,3.1],["Casa da cancela",44,6,7,6,3.3],["Casa da várzea",33,28,7,5,3.25],["Casa do potreiro",82,5,7,5,3.1],["Galpão do Lampejo",-5,47,10,7,4.5]],
      tons: ["72854e","afa965","79976a","96845d","b5aa8d","5b716b","efe0bb","944d37"],
      marcos: [[48,12],[51,36],[34,71],[-8,38],[-24,25]]
    }
  ];
  function lock(o) {
    if (o && typeof o === 'object') { Object.values(o).forEach(lock); Object.freeze(o); }
    return o;
  }
 const deltas=lock(mapas);
  const xy=p=>[p.x,p.z], dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>(t=clamp(t),t*t*(3-2*t));
  const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
  const length=line=>line.slice(1).reduce((n,q,i)=>n+dist(line[i],q),0);
  function near(x,z,line) {
    let best=Infinity;
    for(let i=1;i<line.length;i++) {
      const [a,b]=line[i-1],u=line[i][0]-a,v=line[i][1]-b;
      const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1));
      best=Math.min(best,(x-a-u*t)**2+(z-b-v*t)**2);
    }
    return Math.sqrt(best);
  }
  function roadsFor(d,layout) {
    const shared=common.paths(),depot=layout.site.depot;
    const {P,R,festival,arrival,returnWalk}=shared;
    const bend=shared.bay.filter(q=>q[1]<53.1).reverse();
    const bay=[d.carros.at(-1),...bend,[-78,55],d.carros.at(-1)];
    const closest=q=>bay.reduce((j,p,i)=>dist(p,q)<dist(bay[j],q)?i:j,0);
    const toP=[...d.carros.slice(0,-1),...bay.slice(0,closest(P)+1),P];
    const fromR=[R,...bay.slice(closest(R)),...d.carros.slice(0,-1).reverse()];
    const access=[-61.54,16.8], gate=xy(S.land.gate), dance=xy(S.land.dance);
    const freight=[...d.carga,...depot.route.slice(1).map(xy)];
    const toDepot=[festival,...depot.walk.map(xy)];
    const plaza=d.carga[0],village=d.rua;
    const toSite=[...arrival,access],fromSite=[access,...returnWalk];
    const enter=[access,gate,xy(S.land.lane[0]),dance];
    const exit=[dance,[-59,12.4],...S.land.outbound.slice(0,3).map(xy),[-57.38,23.87],...S.land.outbound.slice(3).map(xy),R];
    return {P,R,festival,access,gate,dance,plaza,bay,arrival,returnWalk,toP,fromR,freight,toDepot,
      toSite,fromSite,enter,exit,village,inLane:d.carros,outLane:d.carros.slice().reverse(),
      shortcut:d.trilha,detour:d.desvio,outer:d.carros2,brete:d.acessoA,
      spawn:plaza,entryHeading:Math.atan2(plaza[0]-toP[1][0],plaza[1]-toP[1][1])};
  }

  // Geometria e consulta usam os mesmos vértices e a mesma diagonal do quad.
  function relief(d,r,ground,bounds,mesh) {
    const {left,right,back,front}=bounds,step=2.5,nx=(right-left)/step,nz=(front-back)/step;
    const dry=d.bioma==='Caatinga', lot=W.plots.at(-1), colors=d.tons;
    const stream=(x,z)=>Math.abs(x+23-.18*(z-58)-2.5*Math.sin((z-58)/18));
    const plateau=(x,z,a,b,w,h)=>1-smooth((Math.hypot((x-a)/w,(z-b)/h)-.52)/.48);
    function node(x,z) {
      const outside=Math.max(lot.left-x,x-lot.right,lot.back-z,z-lot.front);
      const leave=smooth((outside-3)/12);
      const road=Math.min(near(x,z,r.freight),near(x,z,r.inLane),r.outer?near(x,z,r.outer):Infinity);
      const lane=smooth((road-4.5)/9);
      const village=1-smooth((Math.hypot(x-r.plaza[0],z-r.plaza[1])-23)/14);
      const w=.4*Math.sin(.075*x+.034*z)+.32*Math.cos(.117*z-.045*x);
      let h;
      if(dry) {
        const creek=(1-smooth((stream(x,z)-2.7)/12))*smooth((z-30)/19);
        const wall=7.6*plateau(x,z,22,60,10,23)+11*plateau(x,z,64,45,27,34)
          +5.3*plateau(x,z,-11,21,10,12)+8*plateau(x,z,-55,113,28,17);
        // Corredor pedestre independente dos paredões. O vau desce por duas rampas de terra.
        const rim=smooth((Math.min(near(x,z,r.shortcut),near(x,z,r.detour))-4)/12);
        const ford=2.65*(1-smooth((Math.hypot(x-d.A[0],z-d.A[1])-3)/28));
        h=1.8*smooth((z-43)/64)+lane*(rim*(wall+w-3.1*creek)-(1-rim)*ford);
      } else {
        const ridges=2.1*Math.sin(z*.092+x*.026)+1.32*Math.cos(z*.041-x*.063);
        const fold=3.1*plateau(x,z,12,-7,17,26)+2.3*plateau(x,z,-41,76,36,9);
        h=.7+(.47+.53*lane)*(ridges+fold)+w*.18;
      }
      const court=smooth((Math.max(Math.abs(x+74)-20,Math.abs(z-31)-14))/12);
      return Math.fround(2.3+leave*court*((1-village)*h+village*(dry?2.15:1.2)));
    }
    const grid=Array.from({length:nz+1},(_,j)=>Array.from({length:nx+1},(_,i)=>{
      const x=left+i*step,z=back+j*step;return [x,node(x,z),z];
    }));
    for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) {
      const a=grid[j+1][i],b=grid[j+1][i+1],c=grid[j][i+1],e=grid[j][i];
      const [x,y,z]=a;
      let tint=colors[0];
      if(dry) tint=z>42&&stream(x,z)<5.4?colors[2]:y>6.1?colors[5]:colors[1];
      else tint=y<1.34?colors[2]:y>4.4?colors[1]:colors[0];
      if(x>=lot.left&&x<lot.right&&z>lot.back&&z<=lot.front)tint=dry?'c69361':'859358';
      const light=.93+.065*Math.sin(x*.14-z*.076)+.028*Math.sin(x*.789+z*.482)+.07*(c[1]-e[1]);
      ground.face(a,b,c,e,mesh.tint(tint,light));
    }
    return function floor(x,z) {
      const u=clamp((x-left)/(right-left))*nx,v=clamp((z-back)/(front-back))*nz;
      const i=Math.min(nx-1,Math.floor(u)),j=Math.min(nz-1,Math.floor(v)),s=u-i,t=v-j;
      const a=grid[j][i][1],b=grid[j][i+1][1],c=grid[j+1][i][1],e=grid[j+1][i+1][1];
      return s+t<=1?a*(1-s-t)+b*s+c*t:e*(s+t-1)+b*(1-t)+c*(1-s);
    };
  }
  // Recorta cada faixa no grid e na diagonal antes de elevá-la. A pintura segue o piso.
  function paving(batch,bounds,at) {
    const step=2.5;
    function cut(poly,axis,level) {
      const lo=[],hi=[];
      for(let i=0;i<poly.length;i++) {
        const a=poly[i],b=poly[(i+1)%poly.length],u=axis(a)-level,v=axis(b)-level;
        if(u<=0)lo.push(a);
        if(u>=0)hi.push(a);
        if(u*v<0) {const p=mix(a,b,u/(u-v));lo.push(p);hi.push(p);}
      }
      return [lo,hi].filter(q=>q.length>=3);
    }
    const axes=[p=>p[0]-bounds.left,p=>p[1]-bounds.back,p=>p[0]-bounds.left+p[1]-bounds.back];
    return function paint(line,width,color,dy) {
      if(!line)return;
      const edges=line.map((q,i)=>{
        const a=line[Math.max(i-1,0)],b=line[Math.min(i+1,line.length-1)];
        const s=.5*width/(dist(a,b)||1),normal=[s*(a[1]-b[1]),s*(b[0]-a[0])];
        return [q.map((v,j)=>v+normal[j]),q.map((v,j)=>v-normal[j])];
      });
      for(let n=1;n<edges.length;n++) {
        const quad=[...edges[n-1],edges[n][1],edges[n][0]];
        let parts=[quad];
        for(const axis of axes) {
          const values=quad.map(axis),end=Math.max(...values)-.00001;
          for(let v=step*(1+Math.floor((Math.min(...values)+.00001)/step));v<end;v+=step) {
            parts=parts.flatMap(poly=>cut(poly,axis,v));
          }
        }
        for(const poly of parts) {
          const p=poly.map(([x,z])=>at(x,z,dy));
          for(let i=1;i+1<p.length;i+=2)batch.face(p[0],p[i],p[i+1],p[i+2]||p[i+1],color);
        }
      }
    };
  }

  function build(d,entry,mesh) {
    const dry=d.bioma==='Caatinga', colors=d.tons;
    const [left,right,back,front]=d.limites,bounds={left,right,back,front};
    const layout=S.fixed(W.layout(W.base,W.plots[0])),r=roadsFor(d,layout);
    const ground=mesh.build(),road=mesh.build(),walls=mesh.build(),detail=mesh.build(),plants=mesh.build();
    const floor=relief(d,r,ground,bounds,mesh),at=(x,z,h=0)=>[x,floor(x,z)+h,z];
    const paint=paving(road,bounds,at);
    const roadColor=dry?'a87c54':'99876f',footColor=dry?'edc289':'cfbd8b';
    paint(r.village,6.6,colors[3],.019);
    paint(r.freight,4.45,roadColor,.023);
    paint(r.outer,4.4,'938578',.027);
    paint(r.inLane,4.3,dry?'766858':'746f66',.031);
    paint(r.bay,4.1,'89775d',.034);
    paint(r.brete,1.55,footColor,.038);
    paint(r.shortcut,1.85,footColor,.041);
    paint(r.detour,1.65,dry?'e7a96f':'bcab7b',.044);
    paint([r.toP.at(-2),r.P],1.9,footColor,.046);
    paint([r.R,r.fromR[1]],1.9,footColor,.047);
    paint(r.toDepot,1.75,footColor,.049);
    paint(r.toSite,1.84,footColor,.052);
    paint(r.fromSite,1.79,footColor,.054);
    paint(r.enter.slice(0,3),1.45,footColor,.056);
    paint(r.exit.slice(2,-1),1.65,footColor,.058);

    function pole(x,z,h,tone='75634c',radius=.09) {
      const q=at(x,z,h);
      walls.rod(at(x,z,-.14),q,radius,tone,0,6,radius*.85);
      return q;
    }
    function marker(x,z,c,h=1.45) {
      const p=pole(x,z,h);
      detail.box(x,p[1]-.14,z,.28,.2,.28,c);
      detail.box(x,p[1]+.06,z,.34,.06,.34,'544333');
    }
    function house([use,x,z,w,l,h],i) {
      const y=floor(x,z),ridge=h+(dry?.74:1.65),end=w*.5+.28,side=l*.5+.36;
      const roof=i%2?colors[7]:colors[5], facade=i%3?colors[6]:dry?'d59c68':'b2bcaa';
      const front=z+l*.5+.015;
      walls.box(x,y-.62,z,w,h+.62,l,facade);
      const a=[x-end,y+h,z+side],b=[x+end,y+h,z+side],c=[x+end,y+h,z-side],e=[x-end,y+h,z-side];
      const u=[x-end,y+ridge,z],v=[x+end,y+ridge,z];
      walls.face(a,b,v,u,roof);walls.face(u,v,c,e,mesh.tint(roof,.8));
      walls.face(a,u,e,e,facade);walls.face(b,c,v,v,facade);
      const wide=w>=10,door=wide?w*.42:1.18;
      detail.box(x,y-.04,front,door,wide?3.01:2.1,.07,'403d35');
      for(const k of [-1,1]) {
        detail.box(x+k*w*.345,y+1.14,front,w*.16,.83,.1,dry?'516c6b':'435b60');
        detail.box(x+k*w*.345,y+1.92,front,w*.18,.11,.22,colors[7]);
      }
      for(let n=0;n<Math.floor(w/.83);n++){
        const dx=-w/2+n*.83;
        detail.rod([x+dx,y+h+.02,z+side],[x+dx,y+ridge+.018,z],.026,mesh.tint(roof,1.19),0,4);
      }
      if(wide) {
        detail.box(x,y+3.2,front+.5,w*.74,.12,1.43,roof);
        for(const k of [-1,1])pole(x+k*w*.34,front+.94,3.22,'705448');
      }
    }
    d.edificios.forEach(house);
    for(const [x,z,c] of [[-84.7,42,'ffc660'],[-77.95,42,'75e9c8'],[-65.55,18,'ffcb67'],[-54.8,18,'75e9c8']])marker(x,z,c);
    // Território estático. Ambas as vias podem ser percorridas, sem evento ou simulação paralela.
    if(dry) {
      for(const k of [-1,1]) {
        const x=-23+k*1.68,z=58-k*2.4;
        pole(x,z,2.18,'6e5040',.12);
        for(const h of [.65,1.45])detail.box(x,floor(x,z)+h,z,.33,.13,.33,'eae4bd');
      }
      for(let i=0;i<5;i++) {
        const [x,z]=[-15.65,-6.85+i*2.8];
        walls.box(x,floor(x,z)-.6,z,2.35,4.6+Math.sin(i)*.72,2.96,i%2?'9f5b3d':'b66e4b');
      }
      // Travessia sobre o leito pela via de passageiros. Faixas laterais ficam fora do eixo.
      const a=r.inLane[1],b=r.inLane[2];
      for(const sign of [-1,1]) {
        let prior;
        for(let i=0;i<=6;i++) {
          const [x,z]=mix(a,b,i/15),p=pole(x+.75*sign,z-2.61*sign,1,'7f5738');
          if(prior)walls.rod(prior,p,.064,'a6815d',0,5);
          prior=p;
        }
      }
    } else {
      // Brete aberto e posto do galpão. As cercas acompanham as coxilhas fora das trilhas.
      for(const [a,b,n] of [[[17,58],[-25,50],10],[[17,-17],[17,13],8],
          [[-37,93],[-89,82],14],[[70,52],[82,87],9]]) {
        let prev;
        for(let i=0;i<=n;i++) {
          const [x,z]=mix(a,b,i/n),t=pole(x,z,1.29,'624d37',.105);
          if(prev)for(const h of [.04,.62])walls.rod([prev[0],prev[1]-h,prev[2]],[t[0],t[1]-h,t[2]],.048,'958166',0,5);
          prev=t;
        }
      }
      for(const [x,z] of [[31,78],[27.1,70],[34.5,75.3],[-9,42.7],[.65,43.3]])marker(x,z,'ffdb82',2.14);
    }
    // Semente local para a vegetação. Manter livres o maior lote e os corredores de pedestres e serviços.
    let seed=dry?3197:10927;
    function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
    const noPlant=[r.inLane,r.outer,r.freight,r.village,r.bay,r.shortcut,r.detour,r.brete].filter(Boolean);
    const largest=W.plots.at(-1);
    for(let n=0;n<(dry?390:1270);n++) {
      const x=left+3+random()*(right-left-6),z=back+3+random()*(front-back-6);
      if(x>largest.left-3&&x<largest.right+3&&z>largest.back-3&&z<largest.front+3 ||
        x>-99&&x< -42&&z>=15&&z<58 ||
        noPlant.some(path=>near(x,z,path)<3.9)||
        d.edificios.some(([,u,v,w,l])=>Math.abs(u-x)<w/2+2&&Math.abs(v-z)<l/2+2))continue;
      if(dry) {
        const cactus=random()<.43,h=.69+random()*1.96,k=random()<.5?-1:1;
        const color=cactus?'647d4e':'755137',leg=cactus?.135:.071;
        const stem=at(x,z,h*.48);
        plants.rod(at(x,z,-.1),at(x,z,h),leg,color,0,6,leg*.75);
        for(const side of [-k,k]) {
          const fork=at(x+.39*side,z+.18*side,h*(cactus?.51:.72));
          plants.rod(stem,fork,leg*.7,color,0,5);
          plants.rod(fork,at(x+(cactus?.39:.8)*side,z+.23*side,h*(side===k?.95:.76)),leg*.68,color,0,5,cactus?leg*.6:.023);
        }
      } else {
        const h=.16+random()*.66,tone=random()<.52?'c8b472':'879457';
        for(let i=-1;i<=1;i++) {
          const q=x+.18*i;
          plants.face(at(q-.095,z,-.05),at(q+.094,z,-.05),at(q+.27,z+.12,h),at(q+.24,z+.12,h),tone);
          plants.face(at(q,z-.08,-.04),at(q+.25,z+.1,h),at(q+.28,z+.1,h),at(q,z+.08,-.04),tone);
        }
      }
    }
    const rows=[['ground',ground,true],['paving',road,false],['buildings',walls,true],['details',detail,false],['plants',plants,false]]
      .map(([role,batch,solid])=>({role,batch,solid,id:entry.mapId+'-'+role,key:'pvt_'+d.id.replaceAll('-','_')+'_'+role,
        x:0,y:0,z:0,heading:0,scale:1,asset:solid?common.asAsset(batch):null}));
    const [x,z]=r.spawn;
    const landmark=(name,at)=>({name,at});
    const landmarks={village:landmark(d.vila,r.plaza),p:landmark('Desembarque',r.P),
      rave:landmark(d.sitio,r.access),r:landmark('Retorno',r.R),gate:landmark('Portaria',r.gate),
      depot:landmark('Depósito',r.toDepot.at(-1)),dance:landmark('Pista',r.dance),
      a:landmark(d.especiais[0],d.A),b:landmark(d.especiais[1],d.B)};
    const site={lot:layout.lot,access:r.access,services:layout.site,layout};
    const freight={road:r.freight.map(q=>S.pt(...q)),origin:S.pt(...r.plaza),airOrigin:S.pt(...d.airOrigin),destination:layout.site.depot.route.at(-1),
      meters:length(r.freight),airMeters:dist(r.plaza,r.freight.at(-1))};
    return {entry,bounds,floor,rows,roads:r,site,freight,landmarks,spawn:{x,y:floor(x,z),z,heading:r.entryHeading}};
  }
  const same=(e,a)=>e&&a&&Object.keys(a).length===6&&Object.keys(e).every(k=>e[k]===a[k]);
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  function regions(model){
    return model.rows.map(r=>{
     const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
     for(const {array,length} of r.batch.bins){
      check(length%33===0,'Dados incompletos do ambiente.');
      for(let i=0;i<length;i+=11)for(let j=0;j<3;j++){const v=array[i+j];lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v);}
     }
     const center=lo.map((v,j)=>(v+hi[j])/2),radius=Math.hypot(...hi.map((v,j)=>v-center[j]))+2;
     check(Number.isFinite(radius),'Malha inválida na região.');
     return {builder:r.batch,center,radius,water:false};
    });
  }
  const encode=a=>{
    let s='';const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
    for(let k=0;k<u.length;k+=8192)s+=String.fromCharCode(...u.subarray(k,k+8192));
    return root.btoa(s);
  };
  // Native PVT preflights the terrain. The Rave renderer draws its colored triangles once in regions.
  function terrain(key,ground,model){
    const {p,i}=ground.asset.primitives[0],count=p.length/3,n=new Float32Array(p.length),uv=new Float32Array(count*2);
    for(let k=0;k<count;k++){
      const x=p[3*k],z=p[3*k+2],f=model.floor,a=f(x-.1,z)-f(x+.1,z),b=f(x,z-.1)-f(x,z+.1),d=Math.hypot(a,.2,b);
      n.set([a/d,.2/d,b/d],k*3);uv.set([(x+180)/360,(z+180)/360],k*2);
    }
    return {key,static:true,repeatTextures:false,source:model.entry.mapId,primitives:[{
       p:encode(p),i:encode(i),n:encode(n),uv:encode(uv),count,indexCount:i.length,
       texture:'art/pvt-surfaces-v1/worlds/bosque-aurora-detail.png'
    }]};
  }
  function make(row){
    const {entry,i}=row,d=deltas[i-2];
    check(i===1||d&&entry.mapId==='map-rave-'+d.id&&entry.templateId===d.template,'Identidade do território divergente.');
    const model=i===1?sol.loadScene(entry,M):build(d,entry,M);
    const {left,right,back,front}=model.bounds,{floor,spawn,roads:r,landmarks:l}=model;
    const inside=(x,z,k=0)=>Number.isFinite(x)&&Number.isFinite(z)&&x-k>=left&&x+k<=right&&z-k>=back&&z+k<=front;
    const max=W.plots.at(-1);
    const lotFlat=[max.left,max.right].every(x=>[max.back,max.front].every(z=>inside(x,z,.55)&&Math.abs(floor(x,z)-2.3)<.005));
    check(lotFlat&&same(entry,model.entry),'O terreno não contém o Vale inteiro.');
    const ground=model.rows.find(q=>q.role==='ground'),chunks=regions(model);
    const solids=model.rows.filter(q=>q.solid);
    check(solids.length>=2&&ground?.asset?.primitives[0]?.i.length>0,'Falta o solo ou a cidade.');
    const w=root.PVT_RAVE_WALK_INDEX(solids);
    check(inside(spawn.x,spawn.z,.45)&&Number.isFinite(spawn.heading)&&Math.abs(w.support(spawn.x,spawn.z,spawn.y+.3,-Infinity,0)-spawn.y)<.035&&
       !w.blocked(spawn.x,spawn.z,.35,spawn.y,1.7),'Ponto de chegada indisponível.');
    const lines=[r.inLane,r.bay,r.toSite,r.fromSite,r.village,r.freight,r.shortcut,r.detour].filter(Boolean);
    check(lines.length>=6&&lines.every(a=>a.length>1&&a.every(q=>inside(q[0],q[1])))&&
      [r.P,r.R,model.site.access].every(q=>inside(...q,.35))&&model.freight?.meters>0,'Rua ou baia incompleta.');
    const network=root.PVT_RAVE_TRAFFIC.network(model);
    check(network?.party?.length>0&&network.foot.length>0&&network.foot.length<=9,'Chegada desconectada da festa.');
    const views={festa:['Festa','festa',-59,0,46,.83,0,54],patio:['Desembarque','road',...r.P,34,.9,-.27,52],
      vila:[l.village.name,'village',...l.village.at,47,.76,.12,51],retorno:['Retorno','road',...r.R,28,1.03,.18,53]};
    if(l.a)views.pontoA=[l.a.name,'map',...l.a.at,36,.65,.23,52];
    if(l.b)views.pontoB=[l.b.name,'map',...l.b.at,36,.58,-.18,52];
    if(i===1)views.chapada=['Chapada do Fio Baio','map',-9,48,47,.45,.63,54];
    const park={x:r.P[0],z:r.P[1],w:16,d:12,occupants:5};
    const overview=[(left+right)/2,(front+back)/2];
    const region={views,park,overview,guide:{x:-60.4,z:24,range:2.5},routes:[{id:'portaria',nodes:r.toSite},{id:'patio',nodes:r.bay}]};
    function mount(scene){
      const oldSupport=scene.support?.bind(scene),oldCeiling=scene.ceiling?.bind(scene),oldSolid=scene.collides.bind(scene);
      scene.floor=floor;
      scene.support=(x,z,max,r)=>w.support(x,z,max,oldSupport?oldSupport(x,z,max,r):floor(x,z),r);
      scene.ceiling=(x,z,lo,hi,r)=>w.ceiling(x,z,lo,oldCeiling?oldCeiling(x,z,lo,hi,r):hi,r);
      scene.collides=(x,z,r=.45,y,h)=>!inside(x,z,r)||oldSolid(x,z,r,y,h)||w.blocked(x,z,r,Number.isFinite(y)?y:floor(x,z),h||1.7);
    }
    return Object.freeze({entry,model,region,lines,roadDistance:(x,z)=>Math.min(...lines.map(a=>near(x,z,a))),
      regions:()=>chunks,terrain:key=>terrain(key,ground,model),mount});
  }
  const cache=new Map();
  function prepare(entry){
    const row=worlds.byId(entry?.mapId);
    if(!same(row?.entry,entry))return null;
    if(!cache.has(row.i))cache.set(row.i,make(row));
    return cache.get(row.i);
  }
  const stage=worlds.active?prepare(worlds.active.entry):null;
  root.PVT_RAVE_STANDARD_MAPS=Object.freeze({stage,prepare});
})(globalThis);
