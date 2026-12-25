/* Paid campsite. First Night only. Positions in world metres, time in played seconds,
 * tariff in whole reais, guest wallet in cents. A single stay belongs to one admission. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_CAMPING=api;
})(globalThis,()=>{
  'use strict';
  const deed=Object.freeze({kind:'camping-land',id:'camping-primeira-noite-v1',price:31500});
  const tariff=Object.freeze({first:16,min:4,max:40,step:2});
  const validFee=n=>Number.isSafeInteger(n)&&n>=tariff.min&&n<=tariff.max&&(n-tariff.min)%tariff.step===0;
  const capacity=12,centre=-52.88,coupleRate=.4,discountPct=3;
  // Whole-real quotes make each percentage point exactly one cent per real.
  // The first camper already paid. Give them their share only once both arrive.
  function bill(fee,peer,changeBefore){
    if(!validFee(fee)||peer!=null&&!validFee(peer)||!Number.isSafeInteger(changeBefore)||
       changeBefore<0||changeBefore>99)throw Error('Tarifa ou saldo inválido.');
    const rebate=peer==null?0:peer*discountPct;
    const debit=fee*(peer==null?100:100-discountPct),netCents=debit-rebate;
    return {debit,rebate,netCents,discount:fee*100-netCents,posted:Math.floor((changeBefore+netCents)/100),
      change:(changeBefore+netCents)%100};
  }
  const linked=(a,b)=>a!==b&&!!a&&!!b&&a.campMate===b.row.id&&b.campMate===a.row.id;
  const asCash=n=>'R$ '+(n/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const point=(x,z)=>({x,z});
  // Poses and footpaths fitted offline to the rendered Primeira Noite terrain triangles.
  const clearings=[
    {"x":-42.5,"z":20.5,"side":-1,"dx":-0.006343,"dz":0.062875,"base":2.384984,"walk":[[-52.88,26.41],[-48.5,28],[-47,25],[-42.5,23],[-41,22],[-40.85,20.5]]},
    {"x":-38.5,"z":35.5,"side":1,"dx":0.150338,"dz":0.026609,"base":4.794014,"walk":[[-52.88,26.41],[-48.5,28],[-45,31.5],[-41.5,35],[-40.15,35.5]]},
    {"x":-39,"z":20.5,"side":1,"dx":-0.004247,"dz":0.037073,"base":2.366471,"walk":[[-52.88,26.41],[-48.5,28],[-47,25],[-42.5,23],[-41,22],[-40.65,20.5]]},
    {"x":-36.5,"z":38,"side":-1,"dx":0.089714,"dz":0.015323,"base":5.088334,"walk":[[-52.88,26.41],[-48.5,28],[-44.5,31],[-42,33.5],[-37,34],[-35,36],[-34.85,38]]},
    {"x":-35,"z":21.5,"side":1,"dx":-0.003867,"dz":0.064587,"base":2.397677,"walk":[[-52.88,26.41],[-48.5,28],[-45.5,28],[-42.5,26.5],[-39,23.5],[-36.65,21.5]]},
    {"x":-29,"z":33.5,"side":1,"dx":-0.095944,"dz":0.118528,"base":4.628154,"walk":[[-52.88,26.41],[-48.5,28],[-44,30.5],[-39,30.5],[-34,30.5],[-30.65,33.5]]},
    {"x":-28,"z":19.5,"side":1,"dx":0.004171,"dz":0.02503,"base":2.339921,"walk":[[-52.88,26.41],[-48.5,28],[-45.5,28],[-42.5,26.5],[-39,23.5],[-37,21.5],[-36.5,20],[-35.5,20],[-33,18],[-30,18],[-29.65,19.5]]},
    {"x":-25.5,"z":33.5,"side":1,"dx":-0.048805,"dz":0.139701,"base":4.361857,"walk":[[-52.88,26.41],[-48.5,28],[-44,30.5],[-39,30.5],[-34,30.5],[-29,30.5],[-27.5,32],[-27.15,33.5]]},
    {"x":-24,"z":22,"side":-1,"dx":0.023854,"dz":0.054978,"base":2.495226,"walk":[[-52.88,26.41],[-48.5,28],[-46,28],[-42,25.5],[-37,25],[-32,25],[-27,25],[-22.5,23.5],[-22.35,22]]},
    {"x":-34,"z":40,"side":1,"dx":0.021079,"dz":0.014216,"base":5.248288,"walk":[[-52.88,26.41],[-48.5,28],[-46,32.5],[-42.5,36],[-41,37.5],[-41,38.5],[-38,39.5],[-35.65,40]]},
    {"x":-22,"z":34,"side":1,"dx":0.047001,"dz":0.148392,"base":4.428445,"walk":[[-52.88,26.41],[-48.5,28],[-44,30.5],[-39,30.5],[-34,30.5],[-29,30.5],[-24,32],[-23.65,34]]},
    {"x":-31.5,"z":19.5,"side":1,"dx":0.002328,"dz":0.014112,"base":2.325111,"walk":[[-52.88,26.41],[-48.5,28],[-45.5,28],[-42.5,26.5],[-39,23.5],[-37,21.5],[-36.5,20],[-33.15,19.5]]}
  ];
  const fire=Object.freeze({x:-33,z:35.5});
  const tents=Object.freeze(clearings.map(t=>Object.freeze({...t,door:Object.freeze(point(...t.walk.at(-1)))})));
  const blocks=Object.freeze([...tents.map(t=>[t.x,t.z,2.20,2.02,1.60]),
    ...[-1,1].map(s=>[centre+s*1.82,26.48,.19,.19,2.83]),[fire.x,fire.z,1.35,1.35,.38]].map(Object.freeze));
  const poles=Object.freeze(blocks.slice(capacity));
  const blocked=(i,p)=>!!p&&Math.hypot(Math.max(0,Math.abs(tents[i].x-p.x)-1.075),
    Math.max(0,Math.abs(tents[i].z-p.z)-.97))<.47;
  // Only pitched tents are solid. Share this source of truth with the renderer.
  const occupied=new WeakMap();
  function sync(layout,sleeping=[]){
    if(!layout?.site?.camping)return;
    const mask=sleeping.reduce((value,i)=>value|1<<i,0);
    if(occupied.get(layout)===mask)return;
    occupied.set(layout,mask);
    for(let i=0;i<capacity;i++){
      const j=layout.blocks.indexOf(blocks[i]);
      if(mask&1<<i){if(j<0)layout.blocks.push(blocks[i]);}
      else if(j>=0)layout.blocks.splice(j,1);
    }
  }
  // The south fence remains at 15.5 on all deeds. This strip has no build pads,
  // roadway, depot bay or parking spaces. Keep a clear path past the trail sign.
  const reserve=(x,z,r=0)=>x>-56.27-r&&x<-49.51+r&&z>25.42-r&&z<40.8+r||
    x>-55.9-r&&x<-53.08+r&&z>19.24-r&&z<=25.42+r;
  const access=Object.freeze({x:-51.6,z:15.5,width:2.48,till:Object.freeze(point(-51.66,20.94)),booth:Object.freeze([-52.96,20.94,1.65,2.0,2.12])});
  // Cut only our span out of the existing timber fence; keep both original gates.
  function openLane(layout){
    const {x,z,width,booth}=access,l=x-width/2,r=x+width/2;
    const j=layout.fence.findIndex(([a,b,c,d,type])=>type===0&&b===z&&d===z&&a<=l&&c>=r);
    if(j<0)throw Error('Camping: faixa da cerca indisponível.');
    const old=layout.fence[j],rail=([a,b,c,d])=>[(a+c)/2,(b+d)/2,Math.abs(a-c)+.12,Math.abs(b-d)+.12,1.18];
    const prev=rail(old),bi=layout.blocks.findIndex(v=>prev.every((k,i)=>Math.abs(k-v[i])<.00001));
    if(bi<0)throw Error('Camping: colisão da cerca não encontrada.');
    const both=[[old[0],z,l,z,0],[r,z,old[2],z,0]];
    layout.fence.splice(j,1,...both);layout.blocks.splice(bi,1,...both.map(rail));
    layout.blocks.push(...[l,r].map(a=>[a,z,.15,.15,2.65]),booth);
  }
  function install(layout,sleeping){
    if(layout.site.camping)return;
    openLane(layout);layout.site.camping=true;
    layout.site.signature+=';camping-v1';
    // The pedestrian grid ends at the fence. Exterior obstacles only affect
    // walking, not the capacity or the paths of an already built dance floor.
    layout.blocks.push(...poles);sync(layout,sleeping);
    if(layout.nav){const paths=globalThis.PVT_RAVE_PATHS||(typeof require==="function"&&require("./pvt_rave_paths.js"));layout.nav=paths.grid(layout);}
  }
  function reason({origin,permit,op,live,interval,cash,blocked=false}){
    if(!origin||!permit||!op?.festival)return 'Compre o Alvará de Festival na Central.';
    if(!op.started||op.outcome||!live||interval)return 'Dê Play e mantenha o Festival em operação para comprar.';
    if(blocked)return 'Saia da área das barracas antes de abrir o camping.';
    if(cash<deed.price)return 'Faltam R$ '+(deed.price-cash).toLocaleString('pt-BR')+' para comprar a área.';
    return '';
  }
  function restore(raw,book,allowed,board={}){
    const issued=book.paid(deed.kind,deed.price,deed.id);
    const rows=book.receipts().filter(r=>r.kind===deed.kind);
    const cashChange=book.snapshot().campChange||0,stays=book.receipts().filter(r=>r.kind==='camping');
    if(raw===undefined&&!rows.length&&!stays.length&&!cashChange&&!board.campSales)return null;
    const pennies=stays.reduce((sum,r)=>sum+r.netCents-100*r.amount,(board.campCents||0)-100*(board.campR||0));
    if(pennies!==cashChange)throw Error('Confira os centavos do camping. Partida preservada.');
    if(!allowed||!issued||rows.length!==1||raw?.v!==1||!validFee(raw.fee)||
       Object.keys(raw).some(k=>k!=='v'&&k!=='fee'))throw Error('Confira o recibo e a tarifa do camping. Partida preservada.');
    return {v:1,fee:raw.fee};
  }
  function trail(exit,bay){
    const t=tents[bay],a=access;
    return [point(a.x,13.63),point(a.x,16.56),point(a.x,18.70),a.till,
      point(-52.35,24.18),point(centre,26.41),...t.walk.slice(1).map(([x,z])=>point(x,z))];
  }
  // Follow the same branch back to the original outbound path even if closing interrupts the walk.
  function backtrack(position,bay){
    const routes=Number.isInteger(bay)?[tents[bay]]:tents;
    let best=null;
    for(const t of routes)for(let k=1;k<t.walk.length;k++){
      const [x,z]=t.walk[k-1],[x1,z1]=t.walk[k],dx=x1-x,dz=z1-z;
      const u=Math.max(0,Math.min(1,((position.x-x)*dx+(position.z-z)*dz)/(dx*dx+dz*dz)));
      const distance=Math.hypot(position.x-x-u*dx,position.z-z-u*dz);
      if(!best||distance<best.distance)best={distance,t,k};
    }
    return best&&best.distance<1.2?best.t.walk.slice(0,best.k).reverse().map(([x,z])=>point(x,z)):null;
  }
  // Keep the guest's own water and a food reserve when hungry. No service is
  // delivered by this check. A new price only applies to new quotes.
  function consider(p,m,menu,fee,elapsed,taste,facilities){
    const g=p.guest,affect=Math.max(p.stress||0,m?.stress||0),joy=m?.enjoy??.45;
    const tired=Math.min(1,(m?.fatigue||0)*.9+elapsed/390);
    const need=(g.thirst*.36+p.hunger*.28+p.bladder*.36);
    const water=menu.water,food=[menu.meal,menu.veggie].filter(x=>x?.stock>0);
    if(!facilities.bar||!water?.stock||!facilities.wc||p.hunger>.64&&(!facilities.food||!food.length))return 'service';
    if(g.thirst>.82||p.bladder>.84||p.hunger>.86)return 'urgent';
    if(affect>.57||joy<.32||p.comfortLoss>1.5||m?.intent==='leave')return 'mood';
    const reserve=water.price+(p.hunger>.58&&food.length?Math.min(...food.map(x=>x.price)):0);
    if(g.budgetCents<(fee+reserve)*100)return 'wallet';
    const value=6+15*tired+12*(joy-.35)+14*taste-9*need-10*affect;
    return value>=fee?'accept':'price';
  }
  function wake(p,m,menu,open){
    return !!(open&&menu.water?.stock&&p.guest.budgetCents>=100*menu.water.price&&
      p.guest.thirst<.98&&p.hunger<.99&&p.bladder<.97&&Math.max(p.stress||0,m?.stress||0)<.71&&
      (m?.enjoy??.45)>.27&&m?.intent!=='leave');
  }
  // No furniture or collision volumes on an unused pitch. Entrance, winding
  // dirt path and cables are the only permanent art. Keep the centre clear.
  function draw(b,floor,track){
    const {box,rod,face}=b,z=26.48,y=floor(centre,z);
    const drawn=new Set();
    for(const tent of tents)for(let k=1;k<tent.walk.length;k++){
      const a=tent.walk[k-1],b=tent.walk[k],key=[a,b].join('/');
      if(!drawn.has(key)){drawn.add(key);track([a,b],1.05,'957b5d',.48);}
    }
    const fx=fire.x,fz=fire.z,fy=floor(fx,fz);
    b.blob(fx,fy+.012,fz,1.34,1.29,'43372d',.78);
    const stoneTones=['494c4a','555453','575149','404646','605c52','504d48'];
    for(let k=0;k<11;k++){
      const angle=k*.571+.046*Math.sin(3*k),sx=fx+.61*Math.cos(angle),sz=fz+.57*Math.sin(angle);
      const base=floor(sx,sz),size=.135+.029*Math.sin(1.9*k),top=.095+.035*Math.sin(2.6*k);
      const ring=(j,upper)=>{const a=j*Math.PI/3+angle,r=size*(1+.14*Math.sin(2.1*j+k))*(upper?.69:1);
        return [sx+1.16*r*Math.cos(a)+(upper?.018:0),base+(upper?top*(.89+.11*Math.sin(j+k)):-.018),sz+.89*r*Math.sin(a)];};
      for(let j=0;j<6;j++){const next=(j+1)%6,col=stoneTones[k%stoneTones.length],ridge=[sx+.012,base+top*1.18,sz-.016];
        face(ring(j,0),ring(next,0),ring(next,1),ring(j,1),col);
        face(ring(j,1),ring(next,1),ridge,ridge,col);}
    }
    for(let k=0;k<4;k++){const a=k*1.77,dx=Math.cos(a)*.43,dz=Math.sin(a)*.43;
      const outer=[fx+dx,fy+.10+k*.014,fz+dz],inner=[fx-dx*.36,fy+.15+k*.028,fz-dz*.36];
      rod(outer,inner,.067,'322c29',0,7,.054);
      const hot=[inner[0]-dx*.07,inner[1]+.003,inner[2]-dz*.07];
      rod(inner,hot,.046,k%2?'9a4831':'a45536',8,6,.026);
    }
    for(let k=0;k<3;k++){const a=k*2.20+.25,u=.24*Math.cos(a),v=.24*Math.sin(a),x=fx+.075*Math.sin(a),z=fz+.065*Math.cos(a),y=fy+.115;
      face([x-u,y,z-v],[x+u,y,z+v],[x+u+.035,y+.47+.07*k,z+v],[x-u+.035,y+.47+.07*k,z-v],'e68836',6.375,.90);}
    for(let k=0;k<2;k++){const dx=k?.01:.27,dz=k?.25:.01;
      face([fx-dx,fy+.29,fz-dz],[fx+dx,fy+.29,fz+dz],[fx+.13+dx,fy+1.39,fz+.09+dz],[fx+.13-dx,fy+1.39,fz+.09-dz],'968a80',6.25,.095);}
    const timber='75573e',iron='384447',cream='e9debd';
    // Festival wayfinding: service-green sign, painted lettering, timber and capped steel.
    const A=access,ground=floor(A.x,A.z),bronze='b48b57';
    const glyph={C:'10000414',A:'04001014/0212',M:'0400122024',P:'0400101202',I:'0004',N:'04001410',G:'100004141202',S:'100002121404',
      T:'0020/1014',K:'0004/102014',E:'10000414/0212',B:'0400101202/121404',L:'000414',H:'0004/1014/0212',R:'0400101202/0214'};
    function letter(sign,str,width){
      const widths=[...str].map(c=>c==='I'?.38:c==='M'||c==='T'?1.55:1),total=widths.reduce((a,v)=>a+v+.32,0)-.32;
      let x=-width/2;
      for(let n=0;n<str.length;n++){const c=str[n],u=width/total,aspect=widths[n];
        for(const line of glyph[c].split('/'))for(let k=0;k+3<line.length;k+=2){
          const max=c==='M'||c==='T'?2:1,pt=j=>sign(x+Number(line[j])/max*u*aspect,(2-Number(line[j+1]))*.065);
          rod(pt(k),pt(k+2),.011,cream,0,5);
        }x+=u*(aspect+.32);
      }
    }
    const header=(a,v,h)=>[A.x+a,ground+h,A.z+v];
    for(const side of [-1,1]){
      box(A.x+side*A.width/2,ground-.04,A.z,.145,2.58,.15,timber,4);
      box(A.x+side*A.width/2,ground+.03,A.z,.165,.15,.17,iron,15);
      rod(header(side*A.width/2,0,2.01),header(side*(A.width/2-.33),0,2.31),.035,timber,4,6);
    }
    box(A.x,ground+2.24,A.z,A.width+.17,.395,.135,'29433d');
    box(A.x,ground+2.64,A.z,A.width+.24,.05,.21,iron,15);
    for(const side of [-1,1])letter((u,v)=>header(side*u,side*.08,2.44+v),'CAMPING',1.74);
    track([[A.x,13.76],[A.x,16.35],[A.x,18.7],[A.till.x,A.till.z],[-52.35,24.18],[centre,26.41]],1.54,'aa8564',.58);
    const [bx,bz,bw,bd]=A.booth,by=floor(bx,bz),pt=(u,v,h)=>[bx+u,by+h,bz+v];
    // Ticket hut faces the arriving route: solid back and half-height counter,
    // open hatch with a small till, numbered paper reel and ticket tray.
    box(bx,by-.025,bz,bw,.11,bd,timber,4);
    for(const u of [-.73,.73])for(const v of [-.90,.90])box(bx+u,by+.08,bz+v,.10,1.98,.10,timber,4);
    box(bx-.73,by+.08,bz,.10,1.88,1.85,'49504a',4);
    for(const v of [-.9,.9])box(bx,by+.08,bz+v,1.50,.86,.09,'545c51',4);
    box(bx+.73,by+.08,bz,.105,.84,1.86,'344940',4);
    box(bx+.72,by+.92,bz,.46,.062,1.98,bronze,4);
    box(bx+.67,by+.985,bz-.30,.24,.11,.22,iron,15);box(bx+.71,by+1.095,bz-.30,.13,.028,.13,'abc4ac');
    rod(pt(.56,.14,1.095),pt(.72,.14,1.095),.076,'d5cca9',0,12);box(bx+.72,by+.986,bz+.38,.24,.025,.22,iron,15);
    box(bx,by+1.82,bz,1.83,.12,2.19,timber,4);box(bx,by+1.94,bz,1.90,.13,2.25,'474f49',15);
    box(bx+.79,by+1.58,bz,.082,.335,1.86,'24433f');
    letter((u,v)=>pt(.842,-u,1.75+v),'BILHETERIA',1.58);
    box(bx+.78,by+1.556,bz,.11,.023,1.50,'e7cfa2',8);
    for(const side of [-1,1]){
      for(const zz of [z]){
        const xx=centre+1.82*side,base=floor(xx,zz),top=zz===z?y+2.84:base+.55;
        box(xx,base-.06,zz,.148,top-base+.06,.148,timber,4);
        box(xx,base+.035,zz,.171,.16,.171,iron,15);
        box(xx,top-.07,zz,.164,.075,.164,iron,15);
        if(zz!==z)box(xx,top-.12,zz+.078,.067,.035,.012,'c6b491');
      }
      const xx=centre+side*1.82;
      rod([xx,y+2.03,z],[xx-side*.51,y+2.54,z],.052,timber,4,6);
    }
    // A trailhead, not another ticket booth. Head clearance 2.15 m.
    box(centre,y+2.15,z,3.78,.52,.14,'514434',4);
    box(centre,y+2.186,z-.077,3.44,.415,.021,'24433f');
    box(centre,y+2.186,z+.077,3.44,.415,.021,'24433f');
    box(centre,y+2.681,z,3.88,.055,.36,iron,15);
    const strokes={C:['10 00 04 14'],A:['04 00 10 14','02 12'],M:['04 00 12 20 24'],P:['04 00 10 12 02'],I:['00 04'],N:['04 00 14 10'],G:['10 00 04 14 12 0.62']};
    // Stencil painted into timber: front reads correctly looking south (+Z).
    for(const f of [-1,1]){
      const to=(u,h)=>[centre+f*u,y+h,z+f*.093], base=-1.13;
      let offset=base;
      for(const char of 'CAMPING'){
        for(const part of strokes[char]){
          const pts=part.split(' ').map(s=>[Number(s.slice(0,-1)),Number(s.slice(-1))]);
          for(let i=1;i<pts.length;i++){
            const pp=([x,h])=>to(offset+x*.155,2.52-h*.067);
            const a=pp(pts[i-1]),c=pp(pts[i]),dx=c[0]-a[0],dy=c[1]-a[1],k=.013/Math.hypot(dx,dy);
            const v=(p,s)=>[p[0]-s*dy*k,p[1]+s*dx*k,p[2]];
            face(v(a,-1),v(c,-1),v(c,1),v(a,1),cream);
          }
        }
        offset+=char==='M'?.40:char==='I'?.14:.29;
      }
      const icon=(u,h)=>to(1.18+u,h);
      rod(icon(-.21,2.25),icon(0,2.51),.018,'c99f65',0,5);
      rod(icon(0,2.51),icon(.21,2.25),.018,'c99f65',0,5);
      rod(icon(-.23,2.25),icon(.23,2.25),.015,'c99f65',0,5);
    }
    // Cantilevered rain fly: steel outriggers share the timber posts. No new
    // floor obstacles or ropes across the walking lane. All four canvas corners
    // are laced to a real eye, with a sewn perimeter and a stiff ridge.
    const U=1.84, D=.83,at=(u,v,h)=>[centre+u,y+h,z+v];
    const sail=(u,v)=>at(u,v,2.88+.19*(1-Math.abs(u)/U)+.062*v/D-.062*(1-(v/D)**2)*(Math.abs(u)/U)**.8);
    for(const s of [-1,1]){
      rod(at(s*1.82,-D-.08,2.805),at(s*1.82,D+.08,2.95),.041,iron,15,8);
      for(const k of [-1,1]){
        rod(at(s*1.82,0,2.48),at(s*1.82,k*D*.94,2.87+k*.06),.032,iron,15,6);
        rod(sail(s*U,k*D),at(s*1.82,k*(D+.07),2.88+k*.062),.019,'b5a58a',0,5);
      }
    }
    for(const v of [-D,D])rod(at(-U,v,2.87+.062*v/D),at(U,v,2.87+.062*v/D),.034,iron,15,6);
    for(const v of [-D,D])rod(at(0,v,2.87+.062*v/D),at(0,v,3.07+.062*v/D),.026,iron,15,6);
    rod(sail(0,-D),sail(0,D),.024,iron,15,6);
    for(let j=0;j<4;j++)for(let k=0;k<4;k++){
      const u=-U+j*U/2,r=u+U/2,v=-D+k*D/2,n=v+D/2;
      face(sail(u,v),sail(r,v),sail(r,n),sail(u,n),j===1||j===2?'827861':'696b57');
      if(k===0||k===3){const a=k===0?v:n;rod(sail(u,a),sail(r,a),.016,'b6a787',0,5);}
      if(j===0||j===3){const a=j===0?u:r;rod(sail(a,v),sail(a,n),.016,'b6a787',0,5);}
    }
    // Shielded fixtures attached to the header, not strings over the pitches.
    for(const s of [-1,1]){
      box(centre+s*1.45,y+2.61,z-.095,.28,.05,.13,iron,15);
      box(centre+s*1.45,y+2.602,z-.115,.23,.016,.075,'f0cd92',8);
    }
  }
  // Bent poles cross above a two-tone dome. Each mesh is built only once per
  // location, then appended to the standard crowd batch while actually occupied.
  const cache=new WeakMap();
  function pitch(M,floor,i){
    const b=M.build(),{face,rod}=b,t=tents[i],{x,z,side}=t;
    const palettes=[['666c4e','424a3f'],['977454','645140'],['41616b','304a52'],['6d7670','435552'],['947344','615039'],['536779','3c4f60']];
    const [fly,trim]=palettes[(i*5)%palettes.length],ink='323b3a';
    const a=1.025-.025*(i%3),d=.94-.015*(i%2),h=1.15+.045*(i%4);
    const ground=(u,v)=>t.base+t.dx*side*a*u+t.dz*d*v;
    const norm=Math.hypot(1,t.dx,t.dz);
    // Rounded rectangular inner, continuous edge vertices, crossed flexible poles.
    const surface=(q,k,pad=0)=>{
      const c=Math.cos(q),s=Math.sin(q),l=Math.PI*k/2,r=Math.cos(l),
        shape=n=>Math.sign(n)*Math.pow(Math.abs(n),.58),u=shape(c)*r,v=shape(s)*r;
      const lift=(h*Math.sin(l)+pad*.35)/norm;
      return [x+side*(a*u+pad*c)-t.dx*lift,ground(u,v)+lift,z+d*v+pad*s-t.dz*lift];
    };
    const N=16,H=6;
    for(let j=0;j<N;j++){
      const a=surface(j*2*Math.PI/N,0),c=surface((j+1)*2*Math.PI/N,0);
      const contact=p=>[p[0],floor(p[0],p[2]),p[2]];
      const cuts=[0,1];
      // Split the hem wherever it crosses a ground triangle edge.
      for(const [from,to] of [[a[0],c[0]],[a[2],c[2]],[a[0]+a[2],c[0]+c[2]]]){
        const low=Math.min(from,to),high=Math.max(from,to);
        for(let y=(Math.floor(low/1.25)+1)*1.25;y<high;y+=1.25)cuts.push((y-from)/(to-from));
      }
      cuts.sort((u,v)=>u-v);
      const edge=u=>a.map((p,i)=>p+(c[i]-p)*u);
      for(let k=1;k<cuts.length;k++){if(cuts[k]-cuts[k-1]<.00001)continue;
        const left=edge(cuts[k-1]),right=edge(cuts[k]);
        face(contact(left),contact(right),right,left,trim);
      }
    }
    for(let j=0;j<N;j++)for(let k=0;k<H;k++){
      const q=j*Math.PI*2/N,n=(j+1)*Math.PI*2/N;
      face(surface(q,k/H),surface(n,k/H),surface(n,(k+1)/H),surface(q,(k+1)/H),
        M.tint(k===0||k>2&&(j===3||j===12)?trim:fly,.93+.01*k+.18*Math.cos(q-.7)));
    }
    for(let j=0;j<4;j++)for(let k=0;k<H;k++){
      const q=Math.PI*(.25+j*.5);
      rod(surface(q,k/H,.012),surface(q,(k+1)/H,.012),.012,'a7aaa2',0,5);
    }
    // Recessed-looking closed vestibule facing the aisle, edged by a U zip.
    // Overlay follows the fly so it cannot pierce the outer skin.
    const door=(u,v,p=.018)=>surface(Math.PI+u*(.48-.11*v),.025+v*(.47-.19*u*u),p);
    for(let j=0;j<8;j++){
      const u=-1+j*.25,w=u+.25;
      for(let k=0;k<3;k++)face(door(u,k/3),door(w,k/3),door(w,(k+1)/3),door(u,(k+1)/3),M.tint(trim,.91+.04*k));
      rod(door(u,1,.025),door(w,1,.025),.009,'b8b4a3',0,4);
    }
    // Rear vent hood projects over a dark insect screen. Both ends terminate
    // against the fly; no panel is a detached flat card.
    const vent=(u,k,lift=0)=>surface(.9+u*.28,.39+k*.14,.013+lift);
    face(vent(-1,0),vent(1,0),vent(1,1),vent(-1,1),'253634');
    face(vent(-1,1),vent(1,1),vent(1,.19,.06),vent(-1,.19,.06),M.tint(fly,1.16));
    for(const u of [-1,1])face(vent(u,.19),vent(u,1),vent(u,.19,.06),vent(u,.19,.06),trim);
    // A warm light is visible only through the mesh of a few occupied tents.
    const meshTint=i%4===0?'bc9c67':'485456';
    for(let j=0;j<8;j++){
      const u=-.70+j*.175,w=u+.175,lo=.48+.15*Math.abs(u),hi=.83;
      face(door(u,lo,.024),door(w,lo,.024),door(w,hi,.024),door(u,hi,.024),meshTint,i%4===0?2:0);
    }
    for(const v of [-.22,.22])rod(door(v,.5,.029),door(v,.83,.029),.008,trim,0,4);
    rod(door(0,.83,.031),door(0,.06,.031),.007,ink,0,4);
    rod(door(.01,.24,.041),door(.037,.19,.048),.009,'b1ac9b',0,5);
    for(const s of [-1,1]){
      for(let k=0;k<3;k++)rod(door(s,k/3,.025),door(s,(k+1)/3,.025),.009,ink,0,4);
      const foot=surface(Math.PI+s*.66,.01,.009),top=surface(Math.PI+s*.66,.25,.01);
      const px=x+(foot[0]-x)*1.035,pz=z+(foot[2]-z)*1.04;
      const peg=[px,floor(px,pz)+.035,pz];rod(top,peg,.005,'ae9e7b',0,4);
    }
    return b.bins.map(q=>q.array.slice(0,q.length));
  }
  function people(b,floor,sleeping,M){
    if(!sleeping?.length)return;
    if(!cache.has(floor))cache.set(floor,[]);
    const mesh=cache.get(floor);
    const active=sleeping.map(i=>mesh[i]??=pitch(M,floor,i));
    for(let i=0;i<3;i++){
      const bin=b.bins[i],size=active.reduce((n,v)=>n+v[i].length,bin.length);
      if(size>bin.array.length){
        const old=bin.array;bin.array=new Float32Array(size+8192);bin.array.set(old.subarray(0,bin.length));
      }
      for(const part of active){bin.array.set(part[i],bin.length);bin.length+=part[i].length;}
    }
  }
  return Object.freeze({deed,tariff,capacity,coupleRate,discountPct,bill,linked,asCash,backtrack,fire,access,tents,blocks,poles,blocked,mask:l=>occupied.get(l)??-1,centre,reserve,install,sync,reason,restore,validFee,trail,consider,wake,draw,people});
});
