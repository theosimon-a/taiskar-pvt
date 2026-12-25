/* Taiskar PVT — rotinas civis do Litoral. Não usa participantes, vendas ou save da rave. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PVT_RAVE_TOWN=api;
})(globalThis,()=>{
  'use strict';
  const mod=(n,m)=>(n%m+m)%m;
  const facing=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
  // Janelas em horas locais, com início inclusivo e fim exclusivo; 24h cruza à meia-noite.
  const active=(h,windows)=>windows.some(([a,b])=>mod(h-a,24)<b-a);
  const point=(x,z,seconds=0,pose='stand',heading)=>({x,z,seconds,pose,heading});
  function compile(points,speed){
    const slices=[];let duration=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],heading=facing([a.x,a.z],[b.x,b.z]);
      if(a.seconds){slices.push({a,b:a,at:duration,seconds:a.seconds,pose:a.pose,heading:a.heading??heading});duration+=a.seconds;}
      const seconds=Math.hypot(a.x-b.x,a.z-b.z)/speed;
      if(seconds){slices.push({a,b,at:duration,seconds,pose:a.pose==='play'?'play':'walk',heading});duration+=seconds;}
    }
    if(!duration)throw new Error('Rotina vazia');
    return {duration,slices};
  }
  function cast(region){
    const shore=(t,d,...rest)=>point(...region.beach(t,d),...rest);
    return [
      {id:'beatriz',art:'praca_beatriz',role:'moradora',name:'Beatriz',height:1.68,speed:.84,offset:4,
        hours:[[6,11.5],[15,20]],route:[
          point(65.45,66.55,19,'stand',1.66),point(65.85,66.04,12,'stand',.91),point(64.84,66.72,22,'stand',1.39)],
        lines:['A Lia inventou que as ondas do mosaico são ruas. Ela só pode andar nas azuis, senão perde.','O Nilo fica de olho nela quando eu dou um pulo no armazém. Aqui a praça é quase uma sala de casa.']},
      {id:'rui',art:'praca_rui',role:'morador',name:'Rui',height:1.76,speed:.94,offset:15,
        hours:[[6.25,9.5],[16,26]],route:[
          point(51.95,73.55,13,'stand',1.1),point(54.20,72.10),point(57.40,71.92),
          point(60.70,71.85,10,'stand',2.2),point(57.9,72.62),point(54.38,72.96)],
        lines:['A Celina conhece todo mundo que passa pela venda. Eu conheço todo mundo pelo cachorro.','Antes eu só vinha à praça pra cortar caminho. Agora venho pelo vento de fim de tarde.']},
      {id:'sandra',art:'praca_sandra',role:'policial',name:'Sandra',height:1.72,speed:1.11,offset:8,
        hours:[[6,10],[14,16],[19,29]],route:[
          point(52.83,57.76,11,'stand',-.6),point(54.16,59.05),point(54.05,63.4),
          point(54.64,66.47,8,'stand',1.12),point(55.10,63.4),point(55.22,59.03)],
        lines:['A curva da rodovia engana. Eu faço a ronda por dentro da vila, onde dá pra ver quem tá a pé.','À noite eu olho primeiro se as luzes da praça acenderam. Daqui, dá pra perceber qual falhou.']},
      {id:'dario',art:'seller_m',role:'vendedor',name:'Dário',height:1.73,speed:.87,offset:4,
        hours:[[6,12.25],[16,19.25]],route:[
          point(55.7,52.65,40,'sell',.15),point(56.47,53.11,13,'stand',-.47),point(55.17,52.96,24,'sell',.06)],
        lines:['Meu balcão pega sombra cedo. A Celina prefere o sol: diz que vende mais contando com os dedos quentes.','Quando o Ivo volta de mãos vazias, ele troca uma história por café. História nunca falta.']},
      {id:'celina',art:'vila_celina',role:'vendedora',name:'Celina',height:1.65,speed:.82,offset:3,
        hours:[[9.75,15],[17,25]],route:[
          point(65.75,53.04,49,'sell',.10),point(66.6,53.38,12,'stand',-.35),point(65.23,53.19,22,'sell',-.06)],
        lines:['De tarde eu separo as encomendas aqui na frente. Depois que a luz da pousada acende, sempre aparece alguém perdido.','O Dário fecha antes de mim. Eu fico de conversa, principalmente quando a noite tá boa.']},
      {id:'nilo',art:'scar_legacy_nilo',role:'morador antigo',name:'Seu Nilo',height:1.65,speed:.67,offset:3,
        hours:[[6.15,11],[15.5,22.85]],route:[
          point(60.75,64.10,35,'rest',1.57),point(62.14,64.04),point(62.93,64.43,9,'stand',.68),point(62.01,64.72)],
        lines:['Eu vi assentarem esse mosaico. Cada onda deu mais trabalho que a anterior: todas saíram no olho.','A Lia pediu que eu guardasse o placar da brincadeira. Tá dez a dez desde a semana passada.']},
      {id:'lia',art:'child',role:'criança',name:'Lia',height:1.10,speed:1.04,offset:6,
        hours:[[6.2,11],[15.5,19]],route:[
          point(67.22,65.77,6,'play',-1.86),point(68.95,64.97,3,'play',-.83),
          point(67.99,63.75,4,'play',.64),point(66.65,64.15,3,'play',.89)],
        lines:['Pisei no azul sem encostar no amarelo! A Bia viu, pergunta pra ela.','O vô Nilo falou que fez empate. Mas eu contei um ponto a mais.']},
      {id:'tereza',art:'praca_tereza',role:'moradora',name:'Tereza',height:1.61,speed:.87,offset:22,
        hours:[[5.4,8.5],[13.5,20.5],[22,24.3]],route:[
          point(84.21,81.2,10,'stand',.48),point(86.03,85.94),point(89.54,89.52),
          point(93.44,93.42,13,'stand',.76),point(90.52,90.68),point(87.44,87.56),point(85.67,85.98)],
        lines:['Depois que fizeram a passarela, eu parei de voltar cheia de areia até o joelho. E a restinga agradece.','Dou meia-volta no fim das tábuas. De lá dá pra saber se o Ivo tá na beira sem nem pisar na areia.']},
      {id:'joana',art:'scar_legacy_joana',role:'praieira',name:'Joana',height:1.67,speed:.83,offset:20,
        hours:[[6,6.95],[9.5,18.75],[21.25,23.5]],route:[
          shore(8.1,-4.8),shore(10.5,-5.35),shore(12,-4.3),shore(10.4,-3.6)],
        lines:['Vim pela passarela. Na areia daqui o vento é fresquinho, mesmo quando a praça tá um forno.','Quando o Ivo lança a linha, dá pra medir o vento só de olhar de que lado ela cai.']},
      {id:'ivo',art:'fisher',role:'pescador',name:'Ivo',height:1.74,speed:.76,offset:17,
        hours:[[4,9],[16.5,29]],route:[
          shore(-3.1,-2.3,54,'fish',.78),shore(-4.9,-3.15,8,'stand',.79),shore(-6.7,-2.3,34,'fish',.78)],
        lines:['A areia escura tá molhada. Eu lanço daqui mesmo, que o mar hoje já veio me procurar.','Se voltar sem peixe, o Dário arranja café. Só não arranja silêncio.']},
      // Moradores da Vila. Rotina da praça independente da pista principal.
      {id:'rosa',art:'vila_rosa',role:'horticultora',name:'Rosa',height:1.56,speed:.66,offset:6.1,
        hours:[[7.1,12.5],[15.8,20.2]],route:[
          point(64.50,68.49,17,'stand',2.67),point(65.65,68.50),point(67.22,69.04,12,'stand',-1.15),point(66.43,69.15)],
        lines:['Levei o cheiro-verde pra Celina cedo. Hortelã eu deixo pra colher depois que o sol baixa.','A horta lá de casa toma vento salgado. Aprendi a plantar o manjericão atrás da cerca.']},
      {id:'jonas',art:'vila_jonas',role:'mecânico de bicicletas',name:'Jonas',height:1.83,speed:.82,offset:19.6,
        hours:[[7.5,12],[14.3,19.25]],route:[
          point(74.62,53.33,22,'stand',2.50),point(76.43,53.68),point(78.28,53.62,13,'stand',-.63),
          point(77.31,53.33),point(75.68,53.18)],
        lines:['Pra corrente não virar lixa, eu tiro a areia antes de botar óleo. Aqui perto do mar dá serviço.','Pra ir de bicicleta até a praia, pega o lado da praça. Na areia fofa a roda cava em vez de andar.']},
      {id:'tomas',art:'vila_tomas',role:'entregador',name:'Tomás',height:1.75,speed:1.06,offset:11.2,
        hours:[[8.25,12.3],[14,20.5]],route:[
          point(73.65,60.61,10,'stand',-.96),point(74.02,62.33),point(74.16,65.58),
          point(74.01,68.06,7,'stand',-1.59),point(73.57,66.17),point(73.46,63.44)],
        lines:['Aqui, nome de casa vale mais que número. “Do lado da pousada” resolve metade das minhas entregas.','Faço a volta a pé pela praça. De moto eu ia acabar levando mais tempo procurando onde parar.']},
      {id:"sol_vila_alzira",art:"sol_vila_alzira",role:"morador",name:"Alzira",height:1.55,speed:0.59,offset:0,hours:[[6,11],[15,22.5]],route:[point(61.5,68.25,26),point(62.7,68.45,10),point(62.9,67.35,14)],lines:['Gosto de passar pela praça cedo, quando ainda dá pra ouvir o mar entre as casas.','No fim da tarde encontro o Nilo por aqui. Cada um tem um jeito de contar o tempo.']},
      {id:"sol_vila_amaro",art:"sol_vila_amaro",role:"morador",name:"Amaro",height:1.72,speed:0.69,offset:21.24,hours:[[7,11.75],[15,23]],route:[point(68.2,52.25,9),point(69.51,52.24,13),point(70.85,52.27,18)],lines:['A Celina sempre sabe quando chega encomenda. Dou uma volta e ela já viu primeiro.','No começo da noite a vila fica acordada mais tempo. Gosto de ver o movimento passando.']},
    ];
  }
// Praia da prefeitura uses the already-registered atlas. Dário and Lia still
  // have the old regional art, so neither is sampled into this event.
  const pier=[[85.519,84.685],[89.54,89.52],[95.477,94.77],[103.349,88.50]];
  const squareWay=[[72.90,71.90],[81,76.50],...pier];
  const eastWay=[[79.672,75.270],[84.815,82.815],...pier];
  const roads={
    beatriz:[1,squareWay],rui:[3,[[66,72],...squareWay]],
    sandra:[3,[[62.7,68.45],[66.43,69.15],...squareWay]],
    celina:[1,[[67.926,55.944],[73.46,63.44],[75.5,68.2],...eastWay]],
    nilo:[2,[[65.45,66.55],...squareWay]],tereza:[3,pier.slice(2)],
    joana:[2,[]],ivo:[0,[[97.504,95.029],[102.077,90.622]]],
    rosa:[2,squareWay],jonas:[1,[[76,64],[78.063,73.969],[84,81],...pier]],
    tomas:[3,eastWay],sol_vila_alzira:[1,[[66.43,69.15],...squareWay]],
    sol_vila_amaro:[2,[[74.02,62.33],[75.5,68.2],...eastWay]]
  };
  const beachGuests=[
    'scar_rave_onda_dandara','scar_rave_onda_renan','scar_rave_onda_zefa','scar_rave_onda_tulio',
    'scar_rave_catalogo_amina','scar_rave_catalogo_mauro','scar_rave_catalogo_ruan','scar_rave_catalogo_davi'
  ];
  const beachPlaces=[[-2.0,4.02],[-.60,4.02],[.81,4.04],[2.25,4.02]];
  const guestPlaces=[[-1.50,2.80],[-.06,2.81],[1.38,2.83],[2.79,2.81],
    [-2.42,5.35],[-.95,5.45],[.52,5.53],[2.06,5.29]];
  const lerp=(a,b,u)=>a+(b-a)*u;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const ease=u=>(u=clamp(u,0,1),u*u*(3-2*u));
  function draw(seed){ // Independent of orders, admission, payments and gameplay RNG.
    let n=2166136261;
    for(let i=0;i<seed.length;i++)n=Math.imul(n^seed.charCodeAt(i),16777619);
    n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;
    return (n>>>0)/4294967296;
  }
  function walkLine(points){
    let length=0;
    const slices=[];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],size=len(a,b);
      if(size<.001)continue;
      slices.push({a,b,size,at:length,h:facing(a,b)});length+=size;
    }
    return {slices,length};
  }
  function walkAt(line,d,back=false){
    const s=line.slices.find(s=>d<=s.at+s.size)||line.slices.at(-1);
    const u=clamp((d-s.at)/s.size,0,1);
    return [lerp(s.a[0],s.b[0],u),lerp(s.a[1],s.b[1],u),s.h+(back?Math.PI:0)];
  }
  function beachRoutes(people,beachAt,region,heightAt,patchBlocked){
    const point=(u,v)=>beachAt(region,u,v);
    // The path is through the sidewalk, orla and the plank walkway. All
    // segments are checked once against the same static hulls as the player.
    function safe(line,h){
      let last;
      for(const {a,b,size} of line.slices){
        const steps=Math.ceil(size/.17);
        for(let i=0;i<=steps;i++){
          const x=lerp(a[0],b[0],i/steps),z=lerp(a[1],b[1],i/steps),y=heightAt(x,z);
          if(!Number.isFinite(y)||y<.13||patchBlocked(x,z,.40,y,h)||i&&Math.abs(y-last)>.2)return false;
          last=y;
        }
      }
      return line.length>0;
    }
    const walks=[];
    for(const p of people){
      const def=roads[p.id];if(!def)continue;
      const [i,way]=def,a=p.route[i],anchor=p.slices.find(s=>s.a===a&&s.a!==s.b)?.at;
      if(anchor==null)continue;
      const gate=point(-4.7,3.65),prefix=[[a.x,a.z],...way,gate];
      if(!safe(walkLine(prefix),p.height))continue;
      const routes=beachPlaces.map(([u,v])=>{
        const end=point(u,v);
        if(!safe(walkLine([gate,end]),p.height))return null;
        const path=walkLine([...prefix,end]);
        // Keep the beachwalker walking even during her visit. No duplicate actor.
        const circuit=p.id==='joana'?walkLine([point(u,v),point(u-.35,v+.52),point(u+.49,v+.53),point(u,v)]):null;
        if(circuit&&!safe(circuit,p.height))return null;
        return {path,circuit,walkMs:path.length/p.speed*1000};
      });
      if(routes.some(Boolean))walks.push({p,routes,anchor});
    }
    const guests=beachGuests.map((art,i)=>{
      const [u,v]=guestPlaces[i],at=point(u,v);
      const line=i<4?null:walkLine([point(-10.7+i*.7,4.7+.12*i),point(-5.9,5.12),at]);
      return (!line||safe(line,1.84))&&!patchBlocked(...at,.4,heightAt(...at),1.84)?{art,i,at,line}:null;
    }).filter(Boolean);
    return {walks,guests};
  }
  function planVisits(walks,beach,base){
    const {since,seed,cycle}=beach,hr=cycle/24,tries=[],slots=beachPlaces.map(()=>[]),ids=new Map();
    for(const w of walks){
      const {p,anchor}=w,loop=p.duration*1000,st=1000*(anchor-p.offset);
      const align=t=>st+Math.ceil((t-st)/loop)*loop;
      for(const [j,[a,b]] of p.hours.entries()){
        // The festival day begins at 22h. Windows spanning that boundary
        // are clipped independently, so Continue needs no ambient save fields.
        for(const shift of [0,24]){
          const lo=Math.max(0,a+shift-22),hi=Math.min(24,b+shift-22);
          if(hi-lo<.29)continue;
          const tag=seed+':'+base+':'+p.id+':'+j+':'+shift;
          // Preserve the vendor's daytime shift; an evening visit can happen
          // only in the later part of the existing conversation window.
          if(p.id==='celina'&&j===0||draw(tag+':ch')>(p.id==='celina'?.69:.73))continue;
          const from=Math.max(since+2200,base+hr*(p.id==='celina'?lerp(lo,hi,.045):lo)+1600),to=base+hr*hi-1000;
          const rest=(p.id==='celina'?6000:30000)+(p.id==='celina'?9000:30000)*draw(tag+':rest');
          const longest=Math.max(...w.routes.map(r=>r?.walkMs??0));
          const first=align(from),latest=to-Math.ceil((2*longest+rest)/loop)*loop;
          const count=1+Math.floor((latest-first)/loop);
          if(count>0){
            const start=first+Math.floor(draw(tag+':start')*count)*loop;
            tries.push({...w,start,to,rest,loop,lane:Math.floor(draw(tag+':lane')*slots.length)});
          }
        }
      }
    }
    tries.sort((a,b)=>a.start-b.start||a.p.id.localeCompare(b.p.id));
    for(const t of tries){
      const old=ids.get(t.p.id)||[];
      for(let i=0;i<slots.length;i++){
        const k=(t.lane+i)%slots.length,r=t.routes[k];if(!r)continue;
        const end=t.start+Math.ceil((r.walkMs*2+t.rest)/t.loop)*t.loop;
        const arrive=t.start+r.walkMs,leave=end-r.walkMs;
        if(end>t.to||old.some(v=>v.end>t.start)||
          slots[k].some(v=>v.leave+1100>arrive&&leave+1100>v.arrive))continue;
        const row={...r,start:t.start,end,arrive,leave};
        slots[k].push(row);old.push(row);ids.set(t.p.id,old);break;
      }
    }
    return ids;
  }
  function beachGuest(g,at,time,beach){
    const {art,i,line}=g,hr=beach.cycle/24;
    let [x,z]=g.at,h=-2.32,pose='play';
    if(line){
      // Quiet hours keep four by the band. The rest walk up the beach
      // to the same area, each on their own schedule, never pop in on a chime.
      const mass=(clock,program)=>{
        const start=i<6?9:program==='roda'?9:19,end=i<6?26:program==='roda'?19:24;
        const stagger=(i-4)*4600,t=mod(clock+22*hr-start*hr-stagger,beach.cycle),span=(end-start)*hr,lead=15000;
        return ease(t/lead)*ease((span+lead-t)/lead);
      };
      const fill=clock=>{
        const f=mass(clock,beach.program);
        return beach.previous?lerp(mass(clock,beach.previous),f,ease((clock-beach.switchAt)/18000)):f;
      };
      const f=fill(at);
      [x,z,h]=walkAt(line,line.length*f,f<fill(at-50));
      pose=f>.999?'play':f>.001?'walk':'stand';
      if(pose!=='walk')h=-2.32;
    }
    const phase=time*.001*.28+i*.317;
    return {id:'praia:publico:'+i,art,pose,x,z,heading:h,phase:mod(phase,1),beachGuest:true};
  }
function create(region,heightAt,blocked=()=>false,beachAt){
    if(!region?.beach||typeof heightAt!=='function')return Object.freeze({sample:()=>[],talkTarget:()=>null});
    const people=cast(region).map(p=>({...p,...compile(p.route,p.speed)}));
    let nav,visits,key='';
    const here=(p,ms,hour,place,animate=ms)=>{
      let x,z,heading,pose;
      if(place){[x,z,heading,pose]=place;}
      else {
        const age=mod(ms/1000+p.offset,p.duration);
        const s=p.slices.find(s=>age<s.at+s.seconds)||p.slices.at(-1);
        const u=(age-s.at)/s.seconds;
        x=lerp(s.a.x,s.b.x,u);z=lerp(s.a.z,s.b.z,u);heading=s.heading;pose=s.pose;
      }
      const y=heightAt(x,z);
      if(!Number.isFinite(y)||blocked(x,z,.35,y,p.height))return null;
      return {id:p.id,art:p.art,role:p.role,pose,x,y,z,heading,height:p.height,phase:
        mod(animate/1000*(pose==='walk'?p.speed*1.6:pose==='play'?1.45:1.13)+p.offset,1),name:p.name,
        text:p.lines?.[Math.floor((ms+p.offset*1000)/21000+Math.floor(hour/4))%p.lines.length]};
    };
    function travel(p,visit,at){
      const {start,end,path,circuit,walkMs}=visit,t=at-start,remaining=end-at;
      if(t<walkMs)return [...walkAt(path,p.speed*t/1000),'walk'];
      if(remaining<walkMs)return [...walkAt(path,p.speed*remaining/1000,true),'walk'];
      if(circuit){
        const stay=end-start-2*walkMs,loops=Math.max(1,Math.round(stay*p.speed/(circuit.length*1000)));
        return [...walkAt(circuit,mod((t-walkMs)/stay*loops,1)*circuit.length),'walk'];
      }
      const [x,z]=path.slices.at(-1).b;
      return [x,z,-2.32,'play'];
    }
    function sample(elapsedMs,hour,beach){
      const ms=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):0;
      const h=Number.isFinite(hour)?mod(hour,24):12;
      const normal=()=>people.filter(p=>active(h,p.hours)).map(p=>here(p,ms,h)).filter(Boolean);
      if(typeof beachAt!=='function'||!beach||!Number.isFinite(beach.at)||!Number.isFinite(beach.since)||
        beach.at<beach.since||!Number.isFinite(beach.cycle)||beach.cycle<60000)return normal();
      const {at,cycle,since,seed}=beach,base=at-mod(at,cycle),tag=seed+':'+base+':'+since+':'+cycle;
      nav??=beachRoutes(people,beachAt,region,heightAt,blocked);
      if(key!==tag){visits=planVisits(nav.walks,beach,base);key=tag;}
      const rows=[];
      for(const p of people){
        if(!active(h,p.hours))continue;
        const routes=visits.get(p.id),visit=routes?.find(q=>at>=q.start&&at<q.end);
        // Once a visit is on today's calendar, the same clock controls both
        // the native loop and the round trip. Departure and return join that
        // very loop at its own waypoint, with the same id and look.
        const row=here(p,Object.hasOwn(roads,p.id)?at:ms,h,visit&&travel(p,visit,at),ms);
        if(row)rows.push(row);
      }
      for(const g of nav.guests){
        const r=beachGuest(g,at,ms,beach),y=heightAt(r.x,r.z);
        if(Number.isFinite(y))rows.push({...r,y});
      }
      return rows;
    }
    function talkTarget(player,rows,radius=2.65){
      if(!player||!Array.isArray(rows)||!Number.isFinite(player.x+player.z))return null;
      let best=null,best2=radius*radius;
      for(const r of rows){
        const d=(r.x-player.x)**2+(r.z-player.z)**2;
        if(d>best2||!r.text||r.pose==='lie')continue;
        const my=Number.isFinite(player.y)?player.y:heightAt(player.x,player.z);
        if(Math.abs(my-r.y)>1.4)continue;
        const n=Math.ceil(Math.sqrt(d)/.33);let obstructed=false;
        for(let i=1;i<n;i++){
          const x=player.x+(r.x-player.x)*i/n,z=player.z+(r.z-player.z)*i/n;
          if(blocked(x,z,.1,heightAt(x,z),1.15)){obstructed=true;break;}
        }
        if(!obstructed){best=r;best2=d;}
      }
      return best?{id:best.id,name:best.name,text:best.text,x:best.x,y:best.y,z:best.z,label:'Conversar'}:null;
    }
    return Object.freeze({sample,talkTarget});
  }
  return Object.freeze({create});
});
