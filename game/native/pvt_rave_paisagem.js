/* R27 • Litoral. Original, static world geometry. Planted once per WebGL
 * context, independently of purchases, power, the simulation and saving. */
(function(root){
  'use strict';
  const L=root.PVT_RAVE_LITORAL,M=root.PVT_RAVE_MESH;
  const {add,tint,mix,TAU}=M,pi=Math.PI;
  const cream='ffe1a0',aqua='84eddd',wood='82624b',metal='48535a';
  const square={x:65,z:64,width:15.6,depth:10.08,floor:-.11,slab:.164};
  let squareGround=NaN;
  const mosaicWave=u=>.42*Math.sin(1.32*u);
  const print={
    festa:['FESTA','ACESSO DE TERRA','#183835','#acf4df'],
    estacionamento:['ESTACIONAMENTO','ACESSO A PÉ  →','#183038','#a8e6df'],
    pe:['PORTARIA  →','SIGA A PÉ','#193740','#a7e6d8'],
    mata:['FLORESTA PROIBIDA','MATA FECHADA','#352b26','#f8bc75'],
    vila:['VILAREJO','PRAIA  →','#1d4c46','#ebfcde'],
    praia:['PRAIA  →','PASSAGEM PELA RESTINGA','#1a4856','#cfeee5'],
    restinga:['RESTINGA','USE A PASSARELA','#21423d','#e8d399'],
    armazem:['ARMAZÉM','DA VILA','#134b51','#fec879'],
    pousada:['POUSADA','DO MAR','#2e475c','#f9deb0'],
    retorno:['←  RODOVIA','FESTA  •  ACESSO DE TERRA','#254b40','#f5ecce'],
    estacionamentoP:['P','CARROS','#26395c','#f9efda'],
    traçado:['TAISKAR','PRIMEIRA NOITE','#17263a','#8cebd6'],
    beira:['M A R É','PESCADO FRESCO','#224457','#ffdda2'],
    saída:['SAÍDA  →','RODOVIA','#293932','#feeec4'],
    mirante:['←  FESTA','VILA  •  PRAIA  →','#134335','#fbe9d4'],
    caminho:['←  ESTACIONAMENTO','PORTARIA  →','#162f36','#e1efca']
  };
  const ids=Object.keys(print);
  function atlas(){
    const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
    const g=canvas.getContext('2d'),rnd=L.random(4593);
    for(const [i,k]of ids.entries()){
      const [name,sub,bg,ink]=print[k];
      g.save();g.translate(i%2*512,(i>>1)*128);g.fillStyle=bg;g.fillRect(0,0,512,128);
      g.strokeStyle=ink;g.lineWidth=2.5;g.strokeRect(9,9,494,110);
      for(let j=0;j<210;j++){
        g.fillStyle=j%2?'#f8e9ba14':'#01080a12';g.fillRect(10+rnd()*470,10+rnd()*105,1+rnd()*28,1.2);
      }
      for(const x of [20,492])for(const y of [20,108]){
        g.fillStyle='#0d131c';g.beginPath();g.arc(x,y,5,0,TAU);g.fill();g.fillStyle='#b7a894';g.fillRect(x-3,y-3,5,4);
      }
      g.textBaseline='middle';g.textAlign='center';g.fillStyle=ink;
      const font=t=>'700 '+t+'px Bahnschrift,"Segoe UI",sans-serif';
      g.font=font(58);g.font=font(Math.min(58,58*449/g.measureText(name).width));g.fillText(name,256,50);
      g.fillStyle='#f8ebce';g.font='600 25px Bahnschrift,"Segoe UI",sans-serif';g.fillText(sub,256,94,445);
      g.restore();
    }
    // A print on real timber, in the same orientation as the regional camera.
    g.save();g.translate(1024,0);g.beginPath();g.rect(0,0,1024,640);g.clip();
    g.fillStyle='#163f3e';g.fillRect(0,0,1024,640);
    const line=(points,color,thick)=>{
      g.beginPath();points.forEach(([x,z],i)=>g[i?'lineTo':'moveTo'](508+3.51*x,260+2.69*z));
      g.strokeStyle=color;g.lineWidth=thick;g.stroke();
    };
    for(let i=0;i<1100;i++){
      g.fillStyle=i%3?'#194943':'#1e5345';g.beginPath();g.arc(1024*rnd(),640*rnd(),5+rnd()*18,0,TAU);g.fill();
    }
    for(const [d,c] of [[-10,'#d1b683'],[0,'#438f98'],[4,'#20526b']]){
      const shore=Array.from({length:245},(_,j)=>L.beach(j-122,d));
      g.beginPath();g.moveTo(1024,640);
      for(const [x,z]of shore)g.lineTo(508+3.51*x,260+2.69*z);
      g.fillStyle=c;g.fill();
    }
    g.lineCap='round';g.lineJoin='round';
    for(const r of L.routes){
      if(r===L.road)line(r.nodes,'#11242c',19);
      line(r.nodes,r===L.road?'#d8bb83':r.kind==='terra'?'#ec9657':'#d0a973',r===L.road?7:r.kind==='terra'?11:4);
    }
    function text(t,x,y,k,c='#ffe5b4'){
      g.font='700 '+k+'px Bahnschrift,"Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.strokeStyle='#173838';g.lineWidth=8;g.strokeText(t,x,y);g.fillStyle=c;g.fillText(t,x,y);
    }
    text('FESTA',282,221,40);text('ESTAC.',126,306,31);text('RODOVIA',504,463,28);
    text('FLORESTA PROIBIDA',600,170,29,'#a8cfac');text('VILA',732,423,38);text('PRAIA',912,562,33);
    const x=508+L.guide.x*3.51,y=260+L.guide.z*2.69;
    g.beginPath();g.arc(x,y,15,0,TAU);g.fillStyle='#fa8752';g.fill();g.lineWidth=5;g.strokeStyle='#fff3d3';g.stroke();
    text('VOCÊ ESTÁ AQUI',458,y,28,'#fff0d2');
    g.fillStyle='#102932';g.fillRect(0,0,1024,93);
    text('MAPA DA REGIÃO',327,48,57);text('TAISKAR  /  PVT',833,47,28,'#9cd5cc');
    g.strokeStyle='#eec080';g.lineWidth=7;g.strokeRect(11,11,1002,618);g.restore();
    // Individual tapered leaflets are sampled along the curved rib of a palm.
    g.save();g.translate(1024,648);
    for(let i=0;i<2;i++){
      const y=i*186+92;
      for(let j=0;j<65;j++)for(const dir of [1,-1]){
        const u=(j+.2*rnd())/65,x=8+u*989,h=(18+66*Math.sin(pi*u)**.61)*(.8+.2*rnd());
        const shade=65+Math.round(39*rnd());
        g.fillStyle='rgb('+shade+','+(shade+40)+','+(shade-8)+')';
        g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+30,y+dir*h*.63,x+21+54*(1-u),y+h*dir);
        g.quadraticCurveTo(x+28,y+dir*h*.21,x+15,y);g.fill();
      }
      g.fillStyle='#adac58';g.fillRect(5,y-2.7,1013,5.4);
    }
    g.restore();
    return canvas;
  }
  function tile(id){
    const i=ids.indexOf(id),x=(i%2)*.25,y=(i>>1)*.125;
    return [x+.001,y+.002,x+.249,y+.123];
  }
  // Oriented physical hulls are inserted into every 8 m cell they touch.
  // The camera and avatar both use them. No shared collision pass through
  // a remote list of thousands of trunks on every ticket or NPC step.
  const grid=new Map(),cell=(i,j)=>i+1024*j;
  let counts={};
  function solid(type,x,z,w,d,angle,low,high,round=false){
    const c=Math.cos(angle),s=Math.sin(angle),r=.5*Math.hypot(w,d)+1.52;
    const item={type,x,z,w:w*.5,d:d*.5,c,s,low,high,round};
    counts[type]=(counts[type]||0)+1;
    for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
      for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
        const k=cell(i,j);if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(item);
      }
  }
  function collides(x,z,r=.35,y,h=1.7,camera=false){
    if(!camera&&L.depth(x,z)>.85-r)return true;
    const rows=grid.get(cell(Math.floor(x/8),Math.floor(z/8)));
    if(!rows)return false;
    for(const a of rows){
      if(Number.isFinite(y)&&(y>=a.high-.012||y+h<=a.low))continue;
      const dx=x-a.x,dz=z-a.z;
      if(a.round){if(dx*dx+dz*dz<(r+a.w)**2)return true;continue;}
      const u=Math.max(0,Math.abs(a.c*dx-a.s*dz)-a.w);
      if(u>r)continue;
      const v=Math.max(0,Math.abs(a.s*dx+a.c*dz)-a.d);
      if(u*u+v*v<r*r)return true;
    }
    return false;
  }
  function camera(eye,look){
    const d=Math.hypot(...eye.map((x,i)=>x-look[i]));
    for(let t=.42;t<d;t+=.155){
      const [x,y,z]=mix(look,eye,t/d);
      if(collides(x,z,.145,y-.09,.18,true))return mix(look,eye,Math.max(.34,t-.21)/d);
    }
    return eye;
  }
  function build(floor){
    grid.clear();counts={};
    const rnd=L.random(1064412),chunks=new Map(),width=36;
    function patch(x,z){
      const far=Math.max(Math.abs(x),Math.abs(z))>156,span=far?width*3:width;
      const i=Math.floor(x/span),j=Math.floor(z/span),k=cell(i,j)+(far?1048576:0);
      if(!chunks.has(k))chunks.set(k,M.build());
      return chunks.get(k);
    }
    function point(x,z,h=0){return [x,floor(x,z)+h,z];}
    function pin(x,z,r,height,type='poste'){
      const y=floor(x,z);solid(type,x,z,2*r,2*r,0,y-.45,y+height,true);
    }
    function frame(x,z,a=0,y=floor(x,z)){
      const b=patch(x,z),c=Math.cos(a),s=Math.sin(a);
      const p=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c];
      const face=(A,B,C,D,...args)=>b.face(p(...A),p(...B),p(...C),p(...D),...args);
      const rod=(A,B,...args)=>b.rod(p(...A),p(...B),...args);
      function box(u,h,v,w,dy,d,color,kind=0){
        const A=p(u-w*.5,h,v+d*.5),B=p(u+w*.5,h,v+d*.5),C=p(u+w*.5,h,v-d*.5),D=p(u-w*.5,h,v-d*.5);
        const top=V=>[V[0],V[1]+dy,V[2]];
        for(const [l,r,t] of [[A,B,1],[B,C,.84],[C,D,.79],[D,A,.91]])
          b.face(l,r,top(r),top(l),tint(color,t),kind);
        b.face(top(A),top(B),top(C),top(D),tint(color,1.11),kind);
        b.face(D,C,B,A,tint(color,.56),kind);
      }
      function hull(type,u,v,w,d,low,hi){
        const [X,Y,Z]=p(u,low,v);solid(type,X,Z,w,d,a,Y,y+hi);
      }
      function label(id,u,h,v,w,height){
        const l=u-w/2,r=u+w/2;
        face([l,h,v],[r,h,v],[r,h+height,v],[l,h+height,v],'ffffff',22,1,null,tile(id));
      }
      return {b,p,face,box,rod,hull,label};
    }
    function board(id,x,z,a,w=3.25,y=1.42){
      const {p,box,hull,label}=frame(x,z,a);
      const h=w*.263;
      for(const dir of [-1,1]){
        box(dir*w*.36,-.51,-.063,.09,y+h+.54,.10,wood,4);
        const [u,,v]=p(dir*w*.36,0,0);pin(u,v,.082,y+h);
      }
      box(0,y-.035,0,w+.08,h+.07,.09,'594733',4);label(id,0,y,.049,w,h);
      hull('placa',0,0,w,.14,y-.035,y+h);
    }
    function light(x,z,height,angle=0,reach=.67,glow=cream){
      const {b,p,rod,box}=frame(x,z,angle);
      rod([0,-.58,0],[0,height,0],.09,metal,15,7,.056);
      rod([0,height-.36,0],[0,height+.09,reach],.043,metal,15,6);
      box(0,height-.07,reach,.31,.12,.45,metal,15);
      box(0,height-.128,reach,.259,.067,.355,glow,8);
      b.halo(p(0,height-.12,reach),1.51,glow,.32);
      (b.streetLights??=[]).push({position:p(0,height-.18,reach),radius:height*1.95});
      pin(x,z,.115,height+.1);
      const [X,,Z]=p(0,0,reach);
      pool(X,Z,3.42,glow,.32);
    }
    function guide(){
      const {x,z,w,angle}=L.guide,{p,b,hull,box,face}=frame(x,z,angle);
      const h=w*.625,l=-w*.5,r=w*.5,y=.769;
      for(const u of [l+.11,r-.11]){
        box(u,-.19,-.12,.131,2.99,.162,wood,4);
        box(u,.012,-.12,.192,.242,.206,metal,15);
        hull('suporte',u,-.12,.18,.2,-.2,2.81);
      }
      box(0,y-.09,0,w+.18,h+.18,.175,wood,4);
      box(0,y-.06,.08,w+.124,h+.116,.066,'193231',15);
      face([l,y,.117],[r,y,.117],[r,y+h,.117],[l,y+h,.117],'ffffff',22,1,null,[.501,.002,.999,.623]);
      box(0,y+h+.099,.048,w+.41,.096,.47,'654231',4);
      box(0,y+h+.077,.231,w*.84,.024,.041,cream,8);
      hull('mapa',0,.058,w+.2,.234,y-.1,y+h+.2);
      b.halo(p(.03,y+h+.07,.26),1.2,cream,.19);
      pool(x-.67,z+.7,1.98,cream,.16);
    }
    function pool(x,z,r,color,k){
      const b=patch(x,z),n=5;
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const pt=(u,v)=>point(x+r*(u*2/n-1),z+r*(1-v*2/n),.051);
        b.face(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),color,20,k,null,[i/n,1-(j+1)/n,(i+1)/n,1-j/n]);
      }
    }
    function lanePaint(row,d,w,color,start,end,skip){
      const section=s=>{
        const [x,z]=L.at(row,s,d),[x0,z0]=L.at(row,Math.max(0,s-.25)),[x1,z1]=L.at(row,Math.min(row.length,s+.25));
        const a=Math.atan2(z1-z0,x1-x0),u=w*.5*Math.sin(a),v=w*.5*Math.cos(a);
        return [point(x-u,z+v,.037),point(x+u,z-v,.037),x,z];
      };
      let v=section(start);
      for(let s=start;s<end;s+=.64){
        const q=section(Math.min(end,s+.64));
        if(!skip?.(v[2],v[3]))patch(v[2],v[3]).face(v[0],v[1],q[1],q[0],color,24);
        v=q;
      }
    }
    function highway(){
      const row=L.road;
      const strip=row.segments.filter(p=>Math.abs(p.x)<196),start=strip[0].at,end=strip.at(-1).at;
      const junction=(x,z)=>Math.hypot(x+84,z-90)<7||Math.hypot(x-35,z-40)<7.7;
      for(const dir of [-1,1]){
        lanePaint(row,dir*3.73,.134,'e1dbbf',start,end,junction);
        lanePaint(row,dir*.129,.105,'edb24e',start,end,junction);
        for(let s=start+38;s<end-35;s+=9.5){
          const [x,z]=L.at(row,s,dir*5.26);
          if(junction(x,z)||L.routes.slice(1).some(r=>L.near(r,x,z)<r.width*.5+1.2))continue;
          const b=patch(x,z);b.rod(point(x,z,-.26),point(x,z,.73),.065,'ddd7b7',0,6);
          b.rod(point(x,z,.45),point(x,z,.68),.069,'283642',0,6);
          b.rod(point(x,z,.54),point(x,z,.63),.071,dir<0?'ffad5a':'f3f1dd',8,6);
          pin(x,z,.072,.74,'balizador');
        }
      }
      // Timber posts lead to a pair of small, woven sails at the change of surface.
      for(const s of [8,17,26,35,44]){
        const [x,z]=L.at(L.dirt,s,3.96);
        const b=patch(x,z);
        b.rod(point(x,z,-.23),point(x,z,1.03),.081,wood,4,7);
        b.rod(point(x,z,.82),point(x,z,1),.084,aqua,8,7);
        b.halo(point(x,z,.94),1.14,aqua,.24);
        pin(x,z,.09,1.04);
      }
      for(const dir of [-1,1]){
        const [x,z]=L.at(L.dirt,10,dir*4.17);
        const {b,p,rod,face}=frame(x,z,.47);
        rod([0,-.24,0],[0,5.14,0],.079,wood,4,7,.052);
        pin(x,z,.098,5.14);
        for(const s of [.93,.63,.32]){
          const a=[0,4.92*s+.21,0],q=[1.18*dir*s,3.86*s+.11,-.1],e=[0,2.1*s+.2,0];
          face(a,q,e,e,s===.63?'f1a76f':'65c5ba',24);
          rod(a,q,.023,cream,8,4);rod(q,e,.022,aqua,8,4);
        }
        b.halo(p(0,5.05,0),1.3,aqua,.35);
      }
      board('festa',-79.35,80.5,.48,3.25,1.44);
      board('mirante',-96,89.8,-.84,3.6);
      board('vila',42.65,41.55,-1,3.32);
      const e=L.forestEdge;
      board('mata',e.x,e.z,e.angle,4.14,1.32);
      // Broken split rails follow the foot of the slope. Amber reflectors
      // face the highway. They carry no access rule or mission trigger.
      for(const side of [-1,1]){
        let prev;
        for(let i=0;i<5;i++){
          const x=e.x+side*(2.41+i*2.72),z=e.z-.46-i*.72-side*i*.58;
          const b=patch(x,z),h=1.09+.215*Math.sin(i*2.51);
          b.rod(point(x,z,-.41),point(x,z,h),.113,'73563c',4,6,.092);
          b.rod(point(x,z,h-.245),point(x,z,h-.139),.116,'ffab50',24,6);
          pin(x,z,.105,h,'estaca');
          if(i&&i!==3){
            const a=prev,c=[x,z],u=(a[0]+x)*.5,v=(a[1]+z)*.5;
            const d=Math.hypot(a[0]-x,a[1]-z),angle=Math.atan2(x-a[0],z-a[1]);
            for(const rise of [.36,.788])b.rod(point(...a,rise),point(...c,rise-.126),.073,'775739',4,5);
            solid('cerca',u,v,.115,d,angle,floor(u,v)-.055,floor(u,v)+.91);
          }
          prev=[x,z];
        }
      }
      for(const [x,z,r,h]of [[14.4,36.35,1.08,1.09],[11.33,36.7,1.17,1.66],[20.72,36.3,1.6,1.96],[21.56,37.67,.74,.86],[24.42,34.17,1.92,2.39]]){
        rock(x,z,r,h);
        const b=patch(x,z);
        for(let n=0;n<8;n++){
          const a=n*.7854,dx=x+Math.cos(a)*r,dz=z+Math.sin(a)*r;
          for(const t of [a,a+1.28]){
            const s=.83*Math.sin(t),c=.83*Math.cos(t);
            b.face(point(dx-s,dz-c,-.11),point(dx+s,dz+c,-.11),point(dx+s,dz+c,1.03),point(dx-s,dz-c,1.03),
              '829362',14,1,null,[.002,.504,.497,.998]);
          }
        }
      }
      pool(e.x,e.z+.81,3.1,'eda869',.19);
      board('mata',55.4,-.5,1.09,3.62);
      board('retorno',-81.55,74.1,-1.84,3.21);
      light(-82.2,80.3,4.5,-.11);light(39.5,49.8,4.95,-2.73);
    }

    // Compact five-door Uno, fabricated here from cross sections. The wheelbase
    // and glass are separate from the body so the silhouette reads from the road.
    function uno({x,z,angle,color}){
      const {b,p,box,face,rod,hull}=frame(x,z,angle);
      const trim='262d32',glass='375264',paint=tint(color,.94);
      const rings=[[-1.76,.692,.69],[-1.61,.772,.841],[-1.26,.795,.88],[.83,.794,.87],[1.61,.726,.73],[1.77,.694,.64]];
      function profile(rings,base){
        for(let k=1;k<rings.length;k++){
          const [a,u,h]=rings[k-1],[v,w,h2]=rings[k];
          for(const d of [-1,1])
            face([d*u*.94,base,a],[d*w*.94,base,v],[d*w,h2,v],[d*u,h,a],tint(paint,d<0?.86:.98),15);
          face([-u,h,a],[u,h,a],[w,h2,v],[-w,h2,v],tint(paint,1.18),15);
        }
      }
      profile(rings,.245);
      box(0,.26,0,1.27,.34,3.52,paint,15);
      const corners=(v,w,h)=>[[-w,h,v],[w,h,v]];
      for(const [a,w,h] of [rings[0],rings.at(-1)])face([-w*.94,.244,a],[w*.94,.244,a],[w,h,a],[-w,h,a],paint,15);
      const [tl,tr]=corners(.39,.638,1.405),[bl,br]=corners(1.01,.735,.86),
            [rl,rr]=corners(-1.39,.63,1.405),[dl,dr]=corners(-1.695,.722,.807);
      face(bl,br,tr,tl,glass,26);face(dl,dr,rr,rl,glass,26);
      box(0,1.391,-.49,1.295,.063,1.83,tint(paint,1.17),15);
      for(let j=0;j<4;j++)box((j-1.5)*.305,1.452,-.49,.024,.009,1.59,paint,15);
      for(const d of [-1,1]){
        const l=d===1?dr:dl,q=d===1?rr:rl,n=d===1?tr:tl,r=d===1?br:bl;
        face(l,r,n,q,glass,26);
        rod(l,q,.063,paint,15,5);rod(n,r,.048,paint,15,5);
        rod([d*.763,.831,-.31],[d*.645,1.391,-.31],.047,trim,0,5);
        rod([d*.745,.81,-1.13],[d*.642,1.398,-1.11],.032,paint,0,5);
        rod([d*.775,.865,-1.53],[d*.79,.864,.96],.024,trim,0,4);
        box(d*.782,.514,0,.045,.083,2.9,trim,15);
        for(const v of [-.97,.04])box(d*.796,.759,v,.018,.042,.227,trim);
        for(const v of [-1.152,1.145]){
          rod([d*.664,.299,v],[d*.817,.299,v],.306,'171b20',0,13);
          rod([d*.817,.299,v],[d*.822,.299,v],.305,'20242a',0,13,0);
          rod([d*.825,.299,v],[d*.832,.299,v],.199,'b6baba',15,12,.128);
          rod([d*.832,.299,v],[d*.841,.299,v],.129,'626971',15,12,0);
          rod([d*.84,.299,v],[d*.845,.299,v],.067,'d0c8ae',15,9,0);
        }
        box(d*.833,.904,.78,.186,.112,.093,trim);
        box(d*.506,.517,1.776,.309,.151,.035,'dfdbc3',15);
        box(d*.667,.529,1.781,.067,.121,.039,'e39841',15);
        box(d*.596,.485,-1.775,.16,.263,.048,'b93628',15);
        box(d*.596,.635,-1.78,.16,.063,.048,'e88e40',15);
      }
      for(const d of [-1,1]){
        box(0,.246,d*1.748,1.51,.166,.17,trim);
        box(0,.259,d*1.843,.415,.122,.016,'d3d0bc',15);
      }
      box(0,.443,1.781,.657,.163,.037,trim);
      for(let i=0;i<3;i++)box(0,.468+i*.052,1.805,.63,.012,.018,'647178',15);
      box(0,.69,-1.779,.48,.031,.02,trim);
      b.blob(x,floor(x,z)+.047,z,1.24,2.33,'071219',.48);
      hull('uno',0,0,1.65,3.68,0,1.48);
    }
    function parking(){
      const {park}=L;
      for(let i=0;i<9;i++){
        const x=-117.04+i*3.08;
        for(const side of [-1,1]){
          if(side>0&&i>=5)continue;
          const z=30.04+side*5.75;
          const G=frame(x,z);
          if(i<(side>0?4:8)){
            G.box(1.54,.01,side*2.33,1.14,.124,.16,'98866b',4);
            G.hull('guia',1.54,side*2.33,1.14,.16,0,.135);
          }
          for(const base of [-1.8,-.2,1.36]){
            const V=(u,v)=>point(x+u,z+base+v,.036);
            G.b.face(V(-.049,0),V(.049,0),V(.049,.85),V(-.049,.85),'d4b98a',0,.76);
          }
        }
      }
      for(const car of L.cars)uno(car);
      for(let i=0;i<=7;i++){
        const x=park.x-12.245+i*3.475,z=park.z-9.55,b=patch(x,z);
        b.rod(point(x,z,-.21),point(x,z,.96),.072,wood,4,8);
        pin(x,z,.07,1);
        if(i)for(const y of [.42,.83])b.rod(point(x-3.475,z,y),point(x,z,y),.048,wood,4,5);
        if(i)solid('cerca',x-1.7375,z,3.475,.08,0,floor(x,z),floor(x,z)+.96);
      }
      board('estacionamento',-106.4,20.7,0,4.2,1.48);
      board('caminho',-95,42.1,.44,3.44,1.42);
      board('pe',-84.72,34.1,.25,2.85,1.38);
      light(-117.94,27.8,4.84,1.38,1.23);
      light(-104,20.95,5.13,.12,1.18);
      light(-93.3,32.6,4.63,-1.21,.95,aqua);
      // Lamps at the turning point echo the woven highway beacon.
      for(const x of [-98.5,-94.8,-91.3,-87.4,-83.6]){
        const z=41.6+.34*Math.sin(x);
        if(x>-93&&x<-85)continue;
        const b=patch(x,z);b.rod(point(x,z,-.12),point(x,z,.82),.07,wood,4,6);
        b.rod(point(x,z,.65),point(x,z,.81),.073,aqua,8,6);pin(x,z,.08,.82);
      }
    }

    function house({x,z,w,d,angle,tone,sign,i}){
      const {p,b,box,rod,face,label,hull}=frame(x,z,angle);
      const wall=['e6b779','a3c4bc','da9472','e9ddbd','94adba'][tone],
        trim=['30666c','8e4739','23475c','376e76','efd8ac'][tone],
        roof=['b76043','a44936','cf7955','ac5648','8d4935'][i%5];
      const levels=sign==='pousada'||i===6||i===11?2:1,W=w*.5,D=d*.5,H=levels*2.83+.36;
      const over=W+.42,deep=D+.43,pitch=H+d*.21;
      box(0,-.53,0,w+.19,.79,d+.17,'847563');
      box(0,.24,0,w,H-.24,d,wall);
      box(0,.24,0,w+.066,.22,d+.06,trim);
      for(const dir of [-1,1]){
        const a=dir*deep;
        face([-over,H,a],[over,H,a],[over,pitch,0],[-over,pitch,0],tint(roof,dir>0?1.06:.86),25);
        const k=dir*W;
        face([k,H,D],[k,H,-D],[k,pitch-.04,0],[k,pitch-.04,0],tint(wall,.84));
        box(0,H-.15,a,w+.87,.15,.123,'664231',4);
        rod([dir*over,H,deep],[dir*over,pitch,0],.082,roof,0,6);
        rod([dir*over,H,-deep],[dir*over,pitch,0],.082,roof,0,6);
        for(const v of [-D,D])box(dir*W,.23,v,.143,H-.23,.14,trim);
      }
      rod([-over,pitch,0],[over,pitch,0],.113,tint(roof,1.3),0,8);
      hull('casa',0,0,w+.19,d+.17,-.55,pitch);
      const lampColor=['e4a463','ffe1a6','ffcc8e','f6c688'];
      for(let level=0;level<levels;level++){
        const y=level*2.83;
        if(level){
          box(0,y-.045,0,w+.21,.18,d+.15,trim);
          box(0,y+.1,D+.32,w-.48,.155,.76,'926d4d',4);
          box(0,y+1,D+.69,w-.5,.076,.078,trim);
          for(let j=-W+.25;j<W-.15;j+=.42)box(j,y+.23,D+.69,.048,.8,.05,trim);
        }
        for(const dir of [-1,1]){
          const k=dir*W*.596;
          const glass=(i+level+(dir>0?1:0))%4?lampColor[i%4]:'4d6570',lit=glass[0]!=='4';
          box(k,y+1.02,D+.038,1.23,1.32,.116,trim);
          box(k,y+1.11,D+.104,1.054,1.138,.036,glass,lit?8:26);
          if(lit)(b.windows??=[]).push({position:p(k,y+1.62,D+.19),nx:Math.sin(angle),nz:Math.cos(angle)});
          box(k,y+1.11,D+.135,.079,1.15,.045,trim);
          box(k,y+1.66,D+.138,1.078,.07,.041,trim);
          box(k,y+.99,D+.136,1.39,.116,.24,trim);
          box(k,y+1,-D-.043,.98,1.13,.111,trim);
          box(k,y+1.12,-D-.107,.826,.88,.046,lit?'78584d':'f3c58d',lit?26:8);
          for(const j of [-1,1]){
            box(dir*(W+.07),y+1.01,j*D*.54,.165,1.2,1.07,trim);
            box(dir*(W+.157),y+1.1,j*D*.54,.044,1.019,.91,lit?'435665':'f5c985',lit?26:8);
            box(dir*(W+.191),y+1.1,j*D*.54,.04,1.02,.066,trim);
          }
        }
        box(0,y+.23,D+.084,1.21,2.19,.15,trim);
        box(0,y+.24,D+.17,1.031,2.06,.112,tint(trim,.79),4);
        box(0,y+1.42,D+.232,.69,.663,.036,'45606d',26);
        box(.396,y+1.18,D+.26,.079,.09,.057,'fcb868',15);
      }
      // Stone sills, small gardens and verandas on the street side.
      const sidewalk=sign?1.82:i%2?1.27:1.12;
      if(![10,11].includes(i)){
        const slabs=Math.ceil(w/1.18);
        for(let j=0;j<slabs;j++)box((j+.5)*w/slabs-W,-.096,D+sidewalk*.5,w/slabs-.017,.173,sidewalk,
          tint('c8ba9c',.91+.054*((i+j)%3)));
        box(0,-.043,D+sidewalk,w,.142,.106,'afa899');
      }
      box(0,.083,D+.328,1.63,.144,.72,'b5a38a');
      if(!sign&&i%3!==1){
        const u=(i%2?1:-1)*W*.59;
        box(u,.76,D+.266,1.17,.26,.36,'91583a',4);
        box(u,.94,D+.262,1.24,.085,.395,'bd6846');
        for(let t=-2;t<=2;t++){
          const a=u+t*.224,H=1.25+.142*Math.cos(t+i),v=D+.32;
          const q=[a+.033,H,v+.072];
          rod([a,.95,v],q,.022,'588047',0,4);
          for(const side of [-1,1]){
            const leaf=[a+side*.18,H-.06,v+.116];
            face([a,1.02,v],[a+.08,H-.13,v+.097],leaf,[a-.07,H-.141,v+.018],'76a25c');
          }
          rod(q,[a+.04,H+.055,v+.075],.078,['e59b53','fde6aa','c95748'][(i+t+3)%3],0,5,.061);
        }
      }
      if([0,4,5,6,11,13,15].includes(i)){
        for(const s of [-1,1]){
          const k=s*(W-.37);
          box(k,.014,D+.92,.113,2.73,.12,trim);
          rod([k,1.9,D+.92],[k-.41*s,2.65,D+.92],.054,trim,0,4);
          hull('varanda',k,D+.92,.14,.15,.01,2.74);
        }
        box(0,2.615,D+.93,w-.47,.146,.154,trim);
        face([-W,2.78,D+1.17],[W,2.78,D+1.17],[W,3.04,D+.16],[-W,3.04,D+.16],roof,25);
      }
      if(i===6){
        box(0,2.11,D+.937,2.55,.586,.11,'644937',4);
        label('beira',0,2.127,D+1.001,2.47,.558);
        for(const s of [-1,1]){
          const u=s*(W-.99);
          box(u,.085,D+.566,.875,.48,.645,'654e40',4);
          for(let k=0;k<3;k++)box(u,.124+.162*k,D+.923,.94,.115,.056,'a77649',4);
          for(let k=-2;k<=2;k++){
            const x=u+.16*k;
            rod([x,.539,D+.42],[x-.076,.631,D+.831],.074,k%2?'96b5bb':'e1d0a6',0,5,.024);
          }
          hull('caixote',u,D+.56,.95,.74,.04,.68);
        }
      }
      if(sign){
        const width=w*.71;
        const y=sign==='pousada'?3.17:2.57;
        const v=sign==='pousada'?D+.798:D+.431;
        box(0,y,v,width+.09,.72,.16,trim);label(sign,0,y+.023,v+.085,width,.674);
        for(let j=0;j<14;j++){
          const a=(j/14-.5)*w*.91,h=a+w*.91/14;
          const color=j%2?'eedfae':trim;
          face([a,2.22,D+1.23],[h,2.22,D+1.23],[h,2.63,D+.31],[a,2.63,D+.31],color);
          box((a+h)*.5,2.045,D+1.23,h-a,.178,.029,color);
        }
        pool(x,z+D+1,3.32,cream,.48);
      }
      if(i%4===1){
        const a=p(.255*w,pitch-.45,0);
        b.lathe(a,[[0,.61],[.89,.68],[.92,.71],[1.05,.5],[1.05,0]],'38647b',15,12);
        b.rod(add(a,[0,.67,0]),add(a,[0,.72,0]),.692,'7794aa',15,12);
      }
    }
    function village(){
      L.houses.forEach(house);
      // A tiled public square, a water tower and low storefronts are the
      // village's landmarks. No interactive shops or duplicate commerce.
      squareGround=floor(square.x,square.z);
      const {b,box,rod,hull,p}=frame(square.x,square.z,0,squareGround);
      box(0,square.floor,0,square.width,square.slab,square.depth,'bca785');
      for(const s of [-1,1]){
        box(7.78*s,-.112,0,.195,.22,10.21,'eee0b5');
        box(0,-.112,5.03*s,15.62,.22,.176,'eee0b5');
        for(let j=0;j<18;j++)box(-7.1+j*.835,.062,4.58*s,.62,.017,.19,j%3?'9a7f61':'386674');
      }
      for(let j=0;j<4;j++)for(let i=0;i<44;i++){
        const u=i*.32-7.04,y=.063+j*.001;
        const v=t=>j*.5-1.15+mosaicWave(t);
        b.face(p(u,y,v(u)),p(u+.32,y,v(u+.32)),p(u+.32,y,v(u+.32)+.5),p(u,y,v(u)+.5),j%2?'386674':'edcf94');
      }
      for(const a of [-4.12,4.12])for(const v of [-3,3]){
        const dir=Math.sign(v);
        root.PVT_RAVE_DECOR_ART.parkBench(
          (u,h,t,w,dy,d,c,k)=>box(a+u,.062+h,v+t*dir,w,dy,d,c,k),
          ()=>0,wood,metal);
        hull('banco',a,v,2.08,.52,0,1.11);
      }
      // Low whitewashed planters beside the two palms in the square.
      for(const [x,z]of L.palms.slice(0,2)){
        const h=point(x,z,.06);
        b.lathe(h,[[0,.613],[.28,.68],[.31,.72],[.41,.72],[.41,.57],[.31,.53],[.31,0]],'efe2bb',0,12);
        b.rod(add(h,[0,.3,0]),add(h,[0,.35,0]),.558,'574836',0,12);
        for(let j=0;j<11;j++){
          const a=j*TAU/11,X=Math.sin(a),Z=Math.cos(a);
          const u=add(h,[.18*X,.32,.18*Z]),v=add(h,[.69*X,.58+.127*Math.sin(j*3.3),.69*Z]);
          b.face(u,add(mix(u,v,.58),[.109*Z,.22,-.109*X]),v,add(mix(u,v,.56),[-.109*Z,.22,.109*X]),j%3?'628f47':'a0ad4b');
        }
        pin(x,z,.707,.49,'canteiro');
      }
      for(const [x,z,a]of [[57.9,59.9,.7],[72.1,59.9,-.7],[57.9,68,-.77],[72.1,68,-2.44],[48.5,55.7,2.38],[80.85,52.82,.4],[78.13,79.3,-1.5]]){
        light(x,z,4.86,a,.91);
      }
      for(let j=0;j<2;j++){
        const left=[57.9,7.48,59.9+8.1*j],right=[72.1,7.48,59.9+8.1*(1-j)];
        const at=b.cable(left,right,.76+j*.28,.022,'383e44',14);
        for(let k=1;k<21;k++){
          const a=at(k/21),h=add(a,[0,-.12,0]);
          b.rod(a,h,.052,k%3?cream:aqua,8,6,.071);
          if(k%3===1)b.halo(h,.94,cream,.21);
          if(k===5||k===15)(b.festoons??=[]).push(h);
          const v=at(k/21+.017),tip=add(mix(a,v,.5),[.06,-.31,.014]);
          b.face(a,v,tip,tip,['c0553e','d6a450','62aaa2','dc8775'][k%4],24);
        }
      }
      const tower=frame(58.2,37.8);
      for(const a of [-1,1])for(const v of [-1,1]){
        tower.box(a,-.69,v,.294,7.29,.294,'aeaa94');
        tower.rod([a,.34,v],[-a,5.97,v],.056,'989384',15,4);
        tower.rod([a,.34,v],[a,5.97,-v],.056,'989384',15,4);
      }
      tower.b.lathe(tower.p(0,6.15,0),[[0,0],[0,1.41],[.72,2.02],[3.32,2.02],[3.41,2.09],[3.54,2.09],[3.8,.6],[3.84,0]],'8abab7',0,24);
      for(const y of [6.94,9.31])tower.b.rod(tower.p(0,y,0),tower.p(0,y+.166,0),2.055,'265365',0,24);
      tower.hull('caixa de água',0,0,2.32,2.32,-.7,10.1);
      const poles=[[59.6,44.21],[80.75,45.31],[94,50.35],[93.2,67.41],[77.9,67.54]];
      for(const [x,z]of poles){
        const g=frame(x,z);
        g.rod([0,-.6,0],[0,6.18,0],.101,wood,4,7,.077);
        g.box(0,5.78,0,1.18,.106,.094,wood,4);
        for(const s of [-.42,.42])g.box(s,5.88,0,.13,.14,.13,'759896',15);
        pin(x,z,.11,6.23);
      }
      for(let i=1;i<poles.length;i++)for(const s of [-.42,.42]){
        const tip=([x,z])=>point(x+s,z,5.97);
        patch(...poles[i]).cable(tip(poles[i-1]),tip(poles[i]),.48,.021,'2e3540',9);
      }
      board('praia',78.58,70.43,-1.81,2.79);
      board('retorno',49.66,50.9,.64,2.58);
    }

    function vegetation(){
      const {trees,scrub}=L.planted();
      const tones=['a8c6ad','82a8a0','c2cf9c','93bcaa'];
      // Horizontal foliage ensures the canopy also reads from the survey camera.
      function spray(b,x,y,z,w,h,angle,lean,kind,color){
        const u=Math.cos(angle)*w*.5,v=Math.sin(angle)*w*.5;
        const a=-Math.sin(angle)*lean*.5,c=Math.cos(angle)*lean*.5;
        const s=kind%2*.5,t=(kind>>1)*.5;
        b.face([x-u-a,y-h*.5,z-v-c],[x+u-a,y-h*.5,z+v-c],[x+u+a,y+h*.5,z+v+c],[x-u+a,y+h*.5,z-v+c],
          color,kind>1?14:13,1,null,[s+.002,t+.002,s+.498,t+.498]);
      }
      for(const {x,z,h,r,style,yaw:a}of trees){
        const b=patch(x,z),y=floor(x,z);
        const u=Math.cos(a)*h*.065,v=Math.sin(a)*h*.065,o=[x+u,y+h*.64,z+v];
        const far=Math.abs(x)>146||Math.abs(z)>146;
        const k=.72+.39*rnd(),tile=style%2;
        b.rod([x,y-.46,z],o,r*1.28,'594b3a',far?0:19,far?3:5,r*.49);
        if(!far)pin(x,z,r*1.25,h*.74,'árvore');
        if(!far){
          for(let j=0;j<2;j++){
            const sign=j?1:-1;
            const ox=x+u-sign*v*2.64,oz=z+v+sign*u*2.64;
            b.rod([x+u*.61,y+h*.39,z+v*.61],[ox,y+h*.63,oz],r*.55,'695345',19,4,r*.17);
            spray(b,ox,y+h*.648,oz,h*.52,h*.481,a+pi*.5+j*.45,h*.21,tile,tint(tones[style],k*.79));
          }
        }
        const width=h*(.67+.26*rnd());
        for(let j=0;j<2;j++)spray(b,x+u,y+h*.78,z+v,width,h*.61,a+j*1.57,h*(j?.19:-.3),tile,tint(tones[style],k));
        spray(b,x+u,y+h*.83,z+v,width*1.07,h*.176,a,width*.92,tile,tint(tones[style],k*1.29));
        if(!far)spray(b,x+u*1.3,y+h*.72,z+v*1.2,width*.99,h*.254,a+pi*.37,-width*.92,1-tile,tint(tones[style],k*1.15));
      }
      // Distant overlapping crowns follow the same height function as the
      // terrain. No trunks, physics, or decoration updates beyond the play area.
      const edge=L.random(32504);
      for(let j=-53;j<53;j++)for(let i=-53;i<53;i++){
        const x=(i+edge())*7.46,z=(j+edge())*7.46,r=Math.max(Math.abs(x),Math.abs(z));
        if(r<173||L.depth(x,z)>-16||r>320+Math.sin(x*.041+z*.053)*30+edge()*61)continue;
        if(x*z<0&&r<355&&L.near(L.road,x,z)<8.1)continue;
        const b=patch(x,z),y=r<L.extent?floor(x,z):L.distant(x,z);
        const a=edge()*6.28,w=8.85+edge()*9.37,h=5.4+edge()*6.3;
        const color=tint(tones[i*i+j*j&3],(.75+.51*edge())*(1-.42*L.ease(204,370,r)));
        spray(b,x,y+h*.51,z,w,h*1.19,a,w*.16,(j+55)%2,color);
        if(r<271)spray(b,x,y+h*.53,z,w,h*1.16,a+1.57,-w*.21,(i+54)%2,color);
        spray(b,x,y+h*.74,z,w*1.1,w*.22,a+.48,w,0,tint(color,1.16));
      }
      for(const {x,z,w,tone} of scrub){
        const b=patch(x,z),h=w*(.52+tone*.32),a=tone*pi;
        for(const k of [0,1,2])spray(b,x,floor(x,z)+h*.39,z,w,h,a+k*1.047,.083,tone>.6?2:3,
          tint(L.depth(x,z)>-22?'e3df95':'a9bb89',.68+.42*tone));
      }
      for(const [x,z]of L.palms){
        const b=patch(x,z),size=5.9+3.65*rnd(),a=rnd()*TAU;
        const u=Math.cos(a)*size*.14,v=Math.sin(a)*size*.14;
        const p=point(x,z,-.25),q=add(p,[u,size,v]),m=add(p,[u*.79,size*.53,v*.79]);
        b.rod(p,m,.197,'8c7153',19,8,.136);b.rod(m,q,.136,'977d56',19,8,.125);
        for(let j=1;j<19;j++){
          const mid=j<10?mix(p,m,j/10):mix(m,q,(j-10)/9);
          const radius=.207-j*.0037;
          b.rod(mid,add(mid,[0,.047,0]),radius,'63533d',0,7);
        }
        pin(x,z,.212,size,'palmeira');
        for(let j=0;j<15;j++){
          const theta=a+j*2.4,w=2.7+rnd()*1.83,k=.89+rnd()*.36,rise=j%3===0?1.62:.87;
          const C=Math.cos(theta),S=Math.sin(theta);
          const pt=(t,d=0,y=0)=>add(q,[C*w*t+d*S,Math.sin(t*pi)*rise-t*(2.1-rise)+y,S*w*t-d*C]);
          const color=tint(j%3===0?'eae8c9':'a4c4aa',k),offset=(648+(j%2)*186)/1024;
          for(let i=0;i<7;i++){
            const u=i/7,v=(i+1)/7;
            const end=(t,dir)=>pt(t,dir*(.57+.17*Math.sin(t*pi)),-.26-.134*Math.sin(t*pi));
            const v0=offset+.003,v1=offset+.178;
            for(const dir of [-1,1]){
              const edge=dir===-1?v0:v1,center=(v0+v1)*.5;
              b.face(pt(u),pt(v),end(v,dir),end(u,dir),color,27,1,null,[.502+.496*u,edge,.502+.496*v,center]);
            }
          }
        }
      }
    }
    function rock(x,z,r,h){
      const b=patch(x,z),p=point(x,z),a=rnd()*6.28;
      const model=Array.from({length:8},(_,j)=>{
        const angle=a+j*pi*.25,l=(.81+.24*rnd())*r,u=Math.sin(angle)*l,v=Math.cos(angle)*l;
        return [[x+u,p[1]-r*.48,z+v],[x+u*.92,p[1]+h*(.41+.29*rnd()),z+v*.91],
          [x+u*.52,p[1]+h*(.81+.19*rnd()),z+v*.6]];
      });
      for(let j=0;j<8;j++){
        const [a,m,c]=model[j],[l,n,d]=model[(j+1)%8],k=.71+.34*rnd();
        b.face(a,l,n,m,tint('585653',k),28);b.face(m,n,d,c,tint('7e7b6d',k),28);
        b.face(c,d,add(p,[0,h,0]),add(p,[0,h,0]),tint('a2a18a',k),28);
      }
      if(p[1]+h>0)pin(x,z,r*.91,h,'rocha');
    }
    function shoreline(){
      // The plane meets the same zero contour as the beach. It continues
      // past the visible horizon, without a rectangular water boundary.
      const sea=M.build();chunks.set('sea',sea);
      const pos=(s,t)=>[(s+t)*Math.SQRT1_2,L.sea,(s-t)*Math.SQRT1_2];
      for(const s of [123,147,188,270,455,861]){
        const e=({123:147,147:188,188:270,270:455,455:861,861:1480})[s];
        for(let t=-1550;t<1550;t+=50)sea.face(pos(s,t),pos(s,t+50),pos(e,t+50),pos(e,t),'ffffff',23);
      }
      // Short walkable planks are individually draped on the dune.
      const pts=(d,u)=>[(d+u)*Math.SQRT1_2,(d-u)*Math.SQRT1_2];
      const deck=(d,u,h)=>point(...pts(d,u),h);
      const b=patch(89,89);
      for(let i=0;i<42;i++){
        const s=121.8+i*.29,e=s+.273,w=1.15+rnd()*.037;
        b.face(deck(s,-w,.048),deck(s,w,.048),deck(e,w,.048),deck(e,-w,.048),tint('b79069',.82+rnd()*.27),4);
      }
      for(const side of [-1,1])for(let i=0;i<=6;i++){
        const s=121.8+i*2.01,u=side*1.21;
        b.rod(deck(s,u,-.32),deck(s,u,.82),.078,wood,4,7);
        pin(...pts(s,u),.076,.82);
        if(i){
          b.cable(deck(s-2.01,u,.743),deck(s,u,.743),.16,.028,'dbc28a',6);
          const [x,z]=pts(s-1.005,u);solid('corda',x,z,.079,2.01,pi/4,floor(x,z)-.13,floor(x,z)+.78);
        }
      }
      board('restinga',88.6,84.24,-2.46,2.64,1.22);
      for(let i=0;i<65;i++){
        const [x,z]=L.beach((i%2?1:-1)*(35+rnd()*54),-5+rnd()*8);
        rock(x,z,.65+rnd()*1.48,.55+rnd()*1.29);
      }
      for(let i=0;i<155;i++){
        const a=TAU*rnd(),r=16+17*rnd(),x=23+Math.cos(a)*r,z=-24+Math.sin(a)*r;
        if(L.reserve(x,z)>4&&L.near(L.road,x,z)>10)rock(x,z,1.16+rnd()*2.69,1.73+rnd()*4.53);
      }
      // Two beached skiffs remain physical props; offshore traffic is drawn separately.
      for(const [t,d,k]of [[-18,-4.9,0],[-24,-5.5,1]]){
        const [x,z]=L.beach(t,d),angle=2.36+(k-1)*.2;
        const {b,p,rod,face,box,hull}=frame(x,z,angle,floor(x,z)-.057);
        const color=['2f8191','b75346'][k];
        const q=(n,j)=>[j*.81*Math.pow(Math.max(0,1-n*n),.62),.54+.29*n*n,n*2.61];
        for(let i=0;i<12;i++){
          const u=i/6-1,v=(i+1)/6-1;
          for(const j of [-1,1]){
            const l=q(u,j),r=q(v,j),base=a=>[a[0]*.61,.064,a[2]*.85];
            face(base(l),base(r),r,l,color);
            rod(l,r,.059,'f3ddad',0,5);
          }
          const A=q(u,1),C=q(v,1);
          face([-A[0]*.81,.17,A[2]*.97],[A[0]*.81,.17,A[2]*.97],[C[0]*.81,.17,C[2]*.97],[-C[0]*.81,.17,C[2]*.97],wood,4);
        }
        for(const v of [-1.16,0,1.1])box(0,.433,v,1.41-.19*Math.abs(v),.072,.247,'b79566',4);
        hull('canoa',0,0,1.39,4.66,-.24,.72);
      }
    }
    vegetation();highway();parking();village();shoreline();guide();
    // Bounds come from the actual emitted vertices, including tilted fronds,
    // suspended cables and distant surf. No culling seam at a cell boundary.
    return [...chunks.entries()].map(([name,builder])=>{
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      for(const {array,length}of builder.bins)for(let i=0;i<length;i+=11){
        const r=array[i+10]*.71;
        for(let j=0;j<3;j++){
          lo[j]=Math.min(lo[j],array[i+j]-r);hi[j]=Math.max(hi[j],array[i+j]+r);
        }
      }
      const center=mix(lo,hi,.5),radius=Math.hypot(...add(hi,center,-1));
      return {center,radius,builder,water:name==="sea"};
    });
  }
  // First coast only. Four independent lanes; decorative, no simulation orders or save state.
  const seaLanes=[[166,195,1.22,.50],[204,279,1.68,.38],[312,375,2.47,.61],[456,490,3.27,.44]];
  const seaSlots=[],seaMeshes=new Map(),seaInk=['276879','a44a3a','e3b85e','466e62','4b6181'];
  const seedSea=n=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return ((n^n>>>16)>>>0)/4294967296;};
  function seaTemplate(type,ink,far){
    const key=type+':'+ink+':'+far;if(seaMeshes.has(key))return seaMeshes.get(key);
    const b=M.build(),coal='303e48',rail=far?coal:'ded4ac',hue=far?coal:seaInk[ink];
    const dim=[[6.7,1.94,1],[8.4,2.55,1.1],[6.9,1.96,.83],[24,5.8,2.7],[17,4.65,2.25]][type],
      [length,beam,h]=dim,stations=[[-.5,.66,.72],[-.32,.96,.63],[.13,1,.65],[.36,.70,.77],[.5,.025,1]],
      p=(s,side,step)=>[side*s[1]*beam*.5*[.56,.89,1][step],[-.33*h,.32*h,s[2]*h][step],s[0]*length],
      deck=(x,y,z,w,ht,d,c)=>b.box(x*beam,y*h,z*length,w*beam,ht*h,d*length,far?coal:c);
    for(let j=1;j<stations.length;j++){
      const a=stations[j-1],c=stations[j];
      for(const side of [-1,1]){
        b.face(p(a,side,0),p(c,side,0),p(c,side,1),p(a,side,1),far?coal:'303842');
        b.face(p(a,side,1),p(c,side,1),p(c,side,2),p(a,side,2),hue);
      }
      b.face(p(a,-1,2),p(a,1,2),p(c,1,2),p(c,-1,2),far?coal:'baa381');
    }
    for(const s of [stations[0],stations[4]])b.face(p(s,-1,0),p(s,1,0),p(s,1,2),p(s,-1,2),hue);
    let lampHeight,lampZ;
    if(type===0){
      b.rod([0,.61,.42],[0,5.95,.42],.046,rail,0,5);
      // Camber in the mainsail plus separate forward jib, not a flat triangle.
      const head=[0,5.82,.42],tack=[0,1.19,.42],clew=[.37,1.37,-2.84],belly=[.52,2.34,-1.02];
      b.face(head,tack,belly,belly,far?coal:'d7c29f');b.face(head,belly,clew,clew,far?coal:'f2e2bb');
      b.face(clew,belly,tack,tack,far?coal:'cba47f');
      b.face([0,4.78,.54],[0,1.25,2.96],[.22,1.31,.65],[.22,1.31,.65],far?coal:'ded2af');
      deck(0,.64,-.03,.46,.31,.25,'ede2c9');lampHeight=5.82;lampZ=.42;
    }else if(type===1||type===2){
      const aft=type===1?.12:-.12;
      deck(0,.65,aft,.68,.56,.33,rail);deck(0,1.21,aft,.61,.49,.26,'415665');
      deck(0,1.70,aft,.78,.13,.36,hue);
      if(type===1){b.rod([0,1.94,.94],[0,3.43,.94],.048,rail,0,5);b.rod([0,3.28,.94],[0,2.53,-2.16],.075,rail,0,5);deck(0,.7,-.24,.56,.20,.17,'637775');}
      else deck(0,.71,-.32,.67,.22,.13,'e2c5a4');
      lampHeight=type===1?3.41:1.62;lampZ=aft*length;
    }else if(type===3){
      deck(0,.67,-.32,.85,1.02,.18,coal);deck(0,1.69,-.34,.70,.47,.14,coal);
      deck(0,.69,-.04,.75,.49,.26,coal);deck(0,.69,.24,.68,.40,.24,coal);
      lampHeight=2.16*h;lampZ=-.34*length;
    }else{
      deck(0,.67,-.05,.84,.71,.62,coal);deck(0,1.38,-.12,.66,.44,.39,coal);
      deck(0,1.82,-.2,.25,.45,.10,coal);lampHeight=2.27*h;lampZ=-.20*length;
    }
    const bin=b.bins[0],result={v:bin.array.slice(0,bin.length),lampHeight,lampZ,length,beam,h};
    seaMeshes.set(key,result);return result;
  }
  function passageAt(lane,time,day){
    const [s,extent,speed,start]=seaLanes[lane],sail=2*extent/speed,period=sail*1.17,
      clock=Math.max(0,time)+period*start,cycle=Math.floor(clock/period),u=(clock-cycle*period)/sail;
    if(u>=1)return null;
    let ship=seaSlots[lane];
    if(!ship||ship.cycle!==cycle){
      const seed=677+lane*39817+cycle*917,roll=seedSea(seed+1),far=lane>=2,
        type=far?(roll<.39?3:roll<.80?4:0):(lane===0&&cycle===0?0:day>.36?(roll<.40?0:roll<.71?1:2):(roll<.70?1:2));
      ship=seaSlots[lane]={cycle,far,type,ink:far?0:Math.floor(seedSea(seed+2)*seaInk.length),
        scale:(far&&type===0?2.18:1)*(.81+.47*seedSea(seed+3)),direction:seedSea(seed+4)>.5?1:-1,offset:(seedSea(seed+5)-.5)*8};
    }
    const t=(2*u-1)*extent*ship.direction,s1=s+ship.offset+2.4*Math.sin(t*.012+lane),q=Math.SQRT1_2,
      a=.0017*t+lane,w=2.4*.012*Math.cos(t*.012+lane),k=ship.direction*q/Math.hypot(1,w);
    ship.x=(s1+t)*q;ship.z=(s1-t)*q;ship.sin=(w+1)*k;ship.cos=(w-1)*k;
    ship.y=L.sea+.038*Math.sin(time*.79+a);ship.bank=.013*Math.sin(time*.80+lane*3+a);
    ship.fade=Math.min(1,u*28,(1-u)*28);return ship;
  }
  function atSeaVisible(v,x,y,z,r){
    if(!v)return true;
    for(let k=0;k<3;k++)for(let sign=-1;sign<=1;sign+=2){
      const a=v[3]+sign*v[k],b=v[7]+sign*v[4+k],c=v[11]+sign*v[8+k],d=v[15]+sign*v[12+k];
      const side=a*x+b*y+c*z+d;if(side<0&&side*side>r*r*(a*a+b*b+c*c))return false;
    }return true;
  }
  function boats(b,opt,state){
    if(root.PVT_RAVE_STANDARD_MAPS?.stage)return;
    const time=Number.isFinite(opt.time)?opt.time:0,day=Number.isFinite(state.daylight)?state.daylight:1;
    for(let lane=0;lane<seaLanes.length;lane++){
      const s=passageAt(lane,time,day);if(!s||!atSeaVisible(opt.vp,s.x,3,s.z,23*s.scale))continue;
      const m=seaTemplate(s.type,s.ink,s.far),a=m.v,out=b.bins[s.fade>=.999?0:1],base=out.length,end=base+a.length;
      if(out.array.length<end){let n=out.array.length;while(n<end)n*=2;const bigger=new Float32Array(n);bigger.set(out.array);out.array=bigger;}
      const v=out.array;v.set(a,base);out.length=end;
      for(let j=base;j<end;j+=11){
        const x=v[j]*s.scale,z=v[j+2]*s.scale,y=v[j+1]*s.scale;
        v[j]=s.x+x*s.cos+z*s.sin;v[j+1]=s.y+y+x*s.bank;v[j+2]=s.z+z*s.cos-x*s.sin;
        v[j+6]=s.fade;
      }
      const dusk=Math.max(0,Math.min(1,(.46-day)/.40))*s.fade;if(dusk>.015){
        const point=(side,z,y,size,color)=>{
          const dx=side*s.scale,dz=z*s.scale,P=[s.x+dx*s.cos+dz*s.sin,s.y+y*s.scale+dx*s.bank,s.z+dz*s.cos-dx*s.sin];
          b.face(P,P,P,P,color,8,.78*dusk,null,null,size*s.scale);
        };
        point(0,m.lampZ,m.lampHeight,s.far?.95:.22,'ffe3a2');
        if(s.far)point(.24*m.beam,.31*m.length,.78*m.h,.49,'d68b65');
      }
    }
  }
  // Exact raised receiver of the plaza and boardwalk, as drawn above the world height field.
  // Read only: do not change walking, placeable objects, or the baked atlas.
  function shadowReceiver(x,z,terrain){
    const u=x-square.x,v=z-square.z,U=Math.abs(u),V=Math.abs(v);
    if(U<7.89&&V<5.13&&Number.isFinite(squareGround)){
      let h=U<=square.width/2&&V<=square.depth/2?square.floor+square.slab:-Infinity;
      if(Math.abs(U-7.78)<=.0975&&V<=5.105||Math.abs(V-5.03)<=.088&&U<=7.81)h=Math.max(h,.108);
      if(Math.abs(V-4.58)<=.095){
        const j=Math.max(0,Math.min(17,Math.round((u+7.1)/.835)));
        if(Math.abs(u+7.1-j*.835)<=.31)h=Math.max(h,.079);
      }
      if(u>=-7.04&&u<=-7.04+44*.32){
        const i=Math.min(43,Math.floor((u+7.04)/.32)),a=i*.32-7.04;
        const wave=mosaicWave(a)+(mosaicWave(a+.32)-mosaicWave(a))*(u-a)/.32;
        const j=Math.floor((v+1.15-wave)/.5);
        if(j>=0&&j<4)h=Math.max(h,.063+j*.001);
      }
      return Math.max(terrain,squareGround+h);
    }
    if(x>84&&z>84){
      const d=(x+z)*Math.SQRT1_2,w=Math.abs(x-z)*Math.SQRT1_2;
      if(d>=121.8&&d<=133.963&&w<=1.15)return terrain+.048;
    }
    return terrain;
  }
  root.PVT_RAVE_PAISAGEM=Object.freeze({boats,build,atlas,camera,collides,shadowReceiver,counts:()=>({...counts}),
    // Read-only visitor for a one-time raster of physical footprints.
    visitFootprints(fn){
      const seen=new Set();
      for(const rows of grid.values())for(const item of rows){
        if(seen.has(item))continue;
        seen.add(item);fn(item);
      }
    }});
})(globalThis);
