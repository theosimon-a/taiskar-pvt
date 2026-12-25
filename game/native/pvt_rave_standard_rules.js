/* Campanha Standard · Fronteira, viagem e confirmação da campanha. */
(function(root){
 'use strict';
 function frontier(MAP){
'use strict';
// O host injeta fatos já validados do slot que possui a trava e confirma as mudanças no mesmo envelope.
const END='recife-lumen-v1';
const NIGHT=600000,CYCLE=1600000,DAY=CYCLE-NIGHT, MAX=1000000;
const COUNTER='active-main/1';
const SHOW=Object.freeze({period:21,rep:300,tickets:60,main:24,ms:90000});
const CITY=Object.freeze({setup:500,daily:900});
const program=id=>['roda','farol'].includes(id);
const F=Object.freeze([
  {id:'eco',night:5,rep:80,permit:false,start:30,end:270,qty:1,sound:['fenda','cobre'],decor:'lunar-lotus'},
  {id:'raiz',night:10,rep:100,permit:false,start:120,end:360,qty:1,sound:['horizonte','malha'],decor:'lunar-nautilus'},
  {id:'aurora',night:16,rep:170,permit:true,start:240,end:480,qty:2,sound:['diamante','ion'],decor:'lunar-eclipse'}
].map(e=>Object.freeze({...e,sound:Object.freeze(e.sound)})));
const integer=(n,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,24}$/.test(v);
const check=(ok,why='Estado da fronteira inconsistente')=>{if(!ok)throw Error(why);};
const info=id=>F.find(q=>q.id===id);
const capacity=tier=>tier>=4?64:tier===3?52:40;
// Tempo absoluto apenas dentro desta campanha. O dia de montagem já pertence à próxima abertura.
function clock({night,elapsedMs,festival,dayMs=null}){
  check(integer(night,1,MAX)&&integer(elapsedMs)&&typeof festival==='boolean');
  if(dayMs!==null){
    check(night>=2&&integer(dayMs,0,DAY)&&elapsedMs===0);
    return {period:night,at:(night-2)*CYCLE+NIGHT+dayMs,offset:null,minute:null,day:true};
  }
  check(festival||elapsedMs<=NIGHT);
  const period=night+(festival?Math.floor(elapsedMs/CYCLE):0),offset=elapsedMs%CYCLE;
  check(period<=MAX);
  return {period,at:(night-1)*CYCLE+elapsedMs,offset,minute:Math.floor(offset*1440/CYCLE),day:false};
}
// Não basta a query mode=festival, caixa alto, Terraço, clique ou recibo com estorno.
function context(x){
  check(x.mapId===MAP&&token(x.campaignId)&&x.legacy===false&&x.verified===true&&
    typeof x.paid==='function'&&integer(x.rep,0,100000000)&&integer(x.tier,0,4),'Origem indisponível');
  const t=clock(x);
  const owns=(k,v,id)=>x.paid(k,v,id)===true;
  const lots=[0,440,3200,13400,28400];
  for(let i=1;i<=x.tier;i++)check(owns('land-'+i,lots[i]),'Terreno sem registro');
  const permit=x.festival&&x.tier>=2&&owns('build-office',850)&&owns('festival-permit',19000,'licenca-terraco');
  check((!x.festival&&x.tier<3)||permit,'Sem Alvará confirmado');
  const recife=permit&&x.tier===4&&owns('stage-recife',46900)&&owns('build-stage',300);
  const final=recife&&x.stage==='recife'&&x.installed===true&&x.ready===true&&t.period>=SHOW.period&&x.rep>=SHOW.rep;
  return Object.freeze({...t,campaignId:x.campaignId,tier:x.tier,rep:x.rep,permit,recife,final,started:x.started===true});
}
// Sorteio local por identidade de campanha, versão e papel. Persistido antes de revelar as ofertas.
function roll(id,key){
  let n=2166136261;
  for(const ch of [id,'fronteira-1',key].join('/'))n=Math.imul(n^ch.charCodeAt(0),16777619);
  n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;
  return n>>>0;
}
function offers(id,e){
  return [{sku:e.sound[roll(id,e.id)%e.sound.length],qty:e.qty},{sku:e.decor,qty:1}];
}
function create(campaignId){
  check(token(campaignId));
  const forest=Object.fromEntries(F.map(e=>[e.id,{next:null,misses:0,offers:offers(campaignId,e),grant:null}]));
  return {v:1,campaignId,mapId:MAP,city:null,forest,show:null,ending:null,stayed:false};
}
const same=(s,c)=>check(s?.v===1&&s.campaignId===c.campaignId&&s.mapId===MAP,'Outra campanha');
function patch(s,id,e){return {...s,forest:{...s.forest,[id]:e}};}
function slot(s,id,start){
  const taken=new Set(F.filter(e=>e.id!==id&&!s.forest[e.id].grant).flatMap(e=>[e.night,s.forest[e.id].next]));
  while(taken.has(start))start++;
  return start<=MAX?start:null;
}
const eligible=(e,c)=>c.tier>=2&&c.rep>=e.rep&&(!e.permit||c.permit);
const expired=(e,n,c)=>n<c.period||n===c.period&&!c.day&&c.minute>=e.end;
// Resolver no início de período, nos limites das janelas e após mudanças de progresso.
// Uma noite perdida tem nova data garantida, e o jogador também pode antecipar o retorno.
function calendar(s,c){
  same(s,c);
  for(const e of F){
    const q=s.forest[e.id];if(q.grant)continue;
    if(q.next!==null&&expired(e,q.next,c)){
      const earliest=c.period+Number(!c.day&&c.minute>=e.start);
      s=patch(s,e.id,{...q,next:slot(s,e.id,Math.max(q.next+3,earliest)),misses:q.misses+1});
    }else if(q.next===null&&eligible(e,c)){
      const earliest=c.period+Number(!c.day&&c.minute>=e.start);
      s=patch(s,e.id,{...q,next:slot(s,e.id,Math.max(e.night,earliest))});
    }
  }
  return s;
}
function rebook(s,c,id){
  s=calendar(s,c);
  const q=s.forest[id],e=info(id);
  if(!e||!q.misses||q.grant||q.next===null||q.next<=c.period&&!c.day)return s;
  const sooner=slot(s,id,c.period+Number(!c.day));
  return sooner!==null&&sooner<q.next?patch(s,id,{...q,next:sooner}):s;
}
function present(s,c){
  same(s,c);
  if(c.day||!c.started)return null;
  return F.find(e=>!s.forest[e.id].grant&&s.forest[e.id].next===c.period&&
    c.minute>=e.start&&c.minute<e.end)?.id||null;
}
// Ações injetadas pelo host após checagem do ator visível, fala, distância e rota.
// O evento já abriu a fase. Gastar os pontos fracionários depois da pista não oculta o convidado.
function meet(s,c,id,choice,contact){
  same(s,c);const e=info(id);
  if(!e||present(s,c)!==id||contact?.role!==id||contact.near!==true||contact.clear!==true||
    contact.visible!==true||!integer(choice,0,1)||e.permit&&!c.permit||c.tier<2)return s;
  const q=s.forest[id],grant={choice,period:c.period,at:c.at,delivery:'mail'};
  return patch(s,id,{...q,next:null,grant});
}
// O registro da concessão é a própria fonte do inventário. Nunca simular charge/refund.
// O adaptador da oficina calcula own = compras e duas originais + units(s).
function units(s){
  return F.flatMap(e=>{
    const q=s.forest[e.id],g=q.grant;
    if(g?.delivery!=='inventory')return [];
    const {sku,qty}=q.offers[g.choice];
    return Array.from({length:qty},(_,i)=>({id:'unit:'+sku+':fronteira1'+e.id+i,sku,paid:0,
      source:'forest',event:e.id,resalable:false}));
  });
}
function augment(s,c,purchased,bySku){
  same(s,c);
  const extra=units(s);
  if(!extra.length)return purchased;
  const ids=new Set(purchased.map(u=>u.id));
  check(purchased.length>=2&&ids.size===purchased.length&&purchased.length+extra.length<=capacity(c.tier));
  return purchased.concat(extra.map(u=>{
    const def=bySku.get(u.sku);
    check(def?.sku===u.sku&&!ids.has(u.id)&&u.paid===0,'Brinde indisponível ou duplicado');
    ids.add(u.id);return {...def,...u};
  }));
}
function collect(s,c,id,inventory){
  same(s,c);
  const q=info(id)&&s.forest[id],g=q?.grant;
  if(g?.delivery!=='mail')return s;
  const item=q.offers[g.choice],count=inventory?.baseCount;
  if(!integer(count,2,64)||count+units(s).length+item.qty>capacity(c.tier)||
     inventory?.supports?.(item.sku,item.qty)!==true)return s;
  return patch(s,id,{...q,grant:{...g,delivery:'inventory'}});
}

// A prefeitura reserva serviço, sem tocar no ledger nem recompensar o carregamento da cena.
function speak(s,c,proof){
  same(s,c);
  if(!c.permit||s.city||proof?.role!=='mayor'||proof.authorized!==true||
    !['village','central'].includes(proof.channel))return s;
  return {...s,city:{status:'invited'}};
}
function accept(s,c,choice){
  same(s,c);
  if(!c.permit||s.city?.status!=='invited'||!program(choice))return s;
  return {...s,city:{status:'active',since:c.at,program:choice,pending:null,participated:false}};
}
function cityAt(city,at){
  if(!city?.pending||city.pending.at>at)return city;
  return {...city,program:city.pending.program,pending:null,participated:true};
}
function propose(s,c,choice){
  same(s,c);
  const city=cityAt(s.city,c.at);
  if(!c.permit||city?.status!=='active'||!program(choice)||city.pending||choice===city.program)return s;
  return {...s,city:{...city,pending:{at:(Math.floor(c.at/CYCLE)+1)*CYCLE,program:choice}}};
}
function beach(s,c){
  same(s,c);const city=cityAt(s.city,c.at);
  if(!c.permit||city?.status!=='active'||c.at<city.since)return {active:false};
  const minute=Math.floor((c.at%CYCLE)*1440/CYCLE),quiet=minute>=120&&minute<540;
  const sunset=minute>=1140,daytime=minute>=540&&minute<1140;
  const head=city.program==='roda'?daytime:sunset;
  const age=c.at-city.since;
  return {active:true,program:city.program,quiet,residents:quiet?4:head?12:8,
    relation:city.participated?'coautoria':'parceria',
    publicCost:CITY.setup+Math.ceil(age*CITY.daily/CYCLE),playerCost:0,playerIncome:0};
}
// Leituras públicas do mesmo tick, logo após route.tick. Não usar o total de público
// da pista como atividade. Em descanso dance/linger continua com o lugar reservado.
function countMain(snapshot,rows){
  const byId=new Map(rows.map(row=>[row.id,row])),seen=new Set();
  for(const p of snapshot){
    const n=byId.get(p.id);
    if(p.passed===true&&p.resting!==true&&(p.state==='dance'||p.state==='linger')&&
       p.role==='dance'&&n?.role==='dance'&&Number.isFinite(n.rate)&&n.rate>0)seen.add(p.id);
  }
  return seen.size;
}
// Invocar com deltas de modo validados e consecutivos do loop de 50 ms, nunca tempo de parede.
// Mudança de palco ou intervalo fora da noite encerra a tentativa, sem cobrar o jogador.
function concert(s,c,t){
  same(s,c);
  if(s.ending)return s;
  const clear=()=>s.show?{...s,show:null}:s;
  if(!c.final||c.day||c.offset>NIGHT||!c.started)return clear();
  const prev=s.show;
  if(prev&&prev.at>=c.at)return s;
  const current=prev?.period===c.period?prev:null;
  if(!integer(t?.dt,1,50)||c.offset<t.dt||current&&current.at>c.at-t.dt)return current?s:clear();
  const live=t.live===true&&t.powered===true&&t.intermission===false&&t.hazard===false&&
    integer(t.liveMs,1,t.dt)&&integer(t.paid,0,1)&&integer(t.dancing,0,1000)&&integer(t.bosque,0,t.dancing)&&
    integer(t.mainActive,0,t.dancing-t.bosque);
  if(!live)return current?s:clear();
  const main=t.mainActive;
  const show={counter:COUNTER,period:c.period,at:c.at,tickets:Math.min(SHOW.tickets,(current?.tickets||0)+t.paid),
    ms:Math.min(SHOW.ms,(current?.ms||0)+(main>=SHOW.main?t.liveMs:0))};
  if(show.tickets<SHOW.tickets||show.ms<SHOW.ms)return {...s,show};
  const ending={id:END,period:c.period,stars:Math.floor(c.rep/100),beach:beach(s,c).active,proof:show};
  return {...s,show:null,ending};
}
function stay(s){return s.ending&&!s.stayed?{...s,stayed:true}:s;}
function read(raw,c){
  if(raw===undefined)return create(c.campaignId);
  const s=JSON.parse(JSON.stringify(raw));same(s,c);
  check(typeof s.stayed==='boolean'&&(!s.stayed||s.ending));
  const a=s.city;
  if(a!==null){
    check(c.permit&&['active','invited'].includes(a?.status));
    if(a.status==='active'){
      check(integer(a.since,0,c.at)&&program(a.program)&&typeof a.participated==='boolean');
      if(a.pending!==null)check(integer(a.pending?.at,a.since+1,c.at+CYCLE)&&a.pending.at%CYCLE===0&&
        program(a.pending.program)&&a.pending.program!==a.program);
    }
  }
  const nights=new Set();
  check(s.forest&&Object.keys(s.forest).length===F.length);
  for(const e of F){
    const q=s.forest[e.id];
    check(q&&integer(q.misses,0,MAX)&&JSON.stringify(q.offers)===JSON.stringify(offers(c.campaignId,e)));
    if(q.next!==null){
      check(integer(q.next,e.night,MAX)&&!nights.has(q.next)&&c.tier>=2&&(!e.permit||c.permit));
      nights.add(q.next);
    }
    if(q.grant!==null){
      const g=q.grant;
      const minute=Math.floor(g?.at%CYCLE*1440/CYCLE);
      check(q.next===null&&integer(g?.choice,0,1)&&integer(g.period,e.night,c.period)&&
        integer(g.at,0,c.at)&&Math.floor(g.at/CYCLE)+1===g.period&&minute>=e.start&&minute<e.end&&
        !nights.has(g.period)&&
        ['mail','inventory'].includes(g.delivery)&&c.tier>=2&&(!e.permit||c.permit));
      nights.add(g.period);
    }
  }
  const e=s.ending,proof=e?.proof||s.show;
  if(proof!==null){
    check(c.recife&&c.rep>=SHOW.rep&&proof?.counter===COUNTER&&integer(proof?.period,SHOW.period,c.period)&&
      integer(proof.at,(proof.period-1)*CYCLE+1,Math.min(c.at,(proof.period-1)*CYCLE+NIGHT))&&
      integer(proof.tickets,0,SHOW.tickets)&&integer(proof.ms,0,Math.min(SHOW.ms,proof.at%CYCLE)));
    check(!!e===(proof.ms===SHOW.ms&&proof.tickets===SHOW.tickets));
  }
  if(e!==null){
    check(s.show===null&&e?.id===END&&e.proof&&e.period===e.proof.period&&
      integer(e.stars,3,Math.floor(c.rep/100))&&typeof e.beach==='boolean'&&
      (!e.beach||a?.status==='active'&&a.since<=proof.at));
  }
  return s;
}
return Object.freeze({MAP,END,NIGHT,CYCLE,DAY,SHOW,COUNTER,countMain,CITY,F,clock,context,create,read,calendar,rebook,
  present,meet,units,augment,collect,speak,accept,propose,beach,concert,stay});

 }
 const P=(()=>{
'use strict';

const ORIGIN='map-rave-primeira-noite';
const ENTRY='PVT_FRONTIER_MAP/1', CARRY='PVT_FRONTIER_CARRY/1', ROUTE='PVT_RAVE_ROUTE/1';
const END='recife-lumen-v1',GUARD='PVT_FRONTIER_RESCUE_BLOCK/1';
const sides=Object.freeze(['previous','opening']);
const REGISTRY=Object.freeze([]);
const WARNING='Ao partir, esta festa deixa de ser jogável. Você começa do zero no próximo mapa. Só o registro da conquista fica no histórico. Não há volta depois da confirmação.';
const ACCEPT='PARTIR E RECOMEÇAR';
const REASONS={
  unavailable:'Próximo mapa indisponível. Seu festival continua aqui.',
  locked:'A partida precisa estar aberta para gravação nesta janela.',
  incomplete:'Conclua a apresentação final antes de partir.',
  stale:'A festa ou o destino mudou. Confira os dados e confirme de novo.',
  invalid:'O início do próximo mapa não pôde ser validado.',
  storage:'Não foi possível guardar a passagem. Confira o espaço disponível.',
  cancel:'Viagem cancelada. O festival continua aqui.',
  redirect:'Abra o mapa registrado nesta partida.',
  repair:'A viagem foi concluída. Restaure o pacote do destino para continuar.',
  guard:'Não deu para proteger as cópias da origem. O festival continua aqui.',
  review:'Não foi possível ler o resultado da viagem. Reabra esta partida antes de tentar de novo.'
};
const fail=k=>{const e=Error(REASONS[k]);e.reason=k;throw e;};
const deny=reason=>({ok:false,reason,message:REASONS[reason]});
const copy=x=>JSON.parse(JSON.stringify(x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,24}$/.test(x);
const slug=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(x);
const revision=x=>typeof x==='string'&&/^[a-zA-Z0-9_.-]{1,96}$/.test(x);
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const keys=['contract','from','mapId','templateId','revision','profileVersion'];
const same=(a,b)=>keys.every(k=>a[k]===b[k]);
const edgeAllowed=(host,e)=>typeof host.edgeValid==='function'?host.edgeValid(copy(e))===true:e.from===ORIGIN;
function entryOf(host,from=ORIGIN){
  const links=(host.registry??REGISTRY).filter(e=>e?.from===from);
  if(links.length!==1)fail('unavailable');
  const entry=Object.fromEntries(keys.map(k=>[k,links[0][k]]));
  if(entry.contract!==ENTRY||!slug(entry.mapId)||entry.mapId===from||!slug(entry.templateId)||
    !revision(entry.revision)||entry.profileVersion!==1||!edgeAllowed(host,entry))fail('unavailable');
  const adapter=host.resolve?.(entry.mapId);
  if(!adapter||['probe','fresh','validate'].some(k=>typeof adapter[k]!=='function'))fail('unavailable');
  const proof=adapter.probe(copy(entry));
  if(!proof||!same(entry,proof)||!['assets','terrain','spawn','routes','runtime','save'].every(k=>proof[k]===true))
    fail('unavailable');
  return {entry,adapter};
}
// Validação mínima da prova v1 antes de pedir ao host a validação profunda da origem.
// Não encaminhar contadores, recibos ou marcação de tempo ao mapa de destino.
function hasProof(e){
  const p=e?.proof;
  return p?.counter==='active-main/1'&&p.period===e.period&&p.ms===90000&&p.tickets===60&&
    int(p.at,(e.period-1)*1600000+90000,(e.period-1)*1600000+600000);
}
function carryFrom(profile,from=ORIGIN){
  const c=profile?.campaign,f=c?.frontier,e=f?.ending;
  if(profile?.format!=='PVT_RAVE_PROFILE/1'||!token(c?.id)||!int(c.revision)||f?.v!==1||
    f.campaignId!==c.id||!slug(from)||f.mapId!==from||e?.id!==END||!int(e.period,21,1000000)||!int(e.stars,3,1000000)||
    typeof e.beach!=='boolean'||!hasProof(e))fail('incomplete');
  return {contract:CARRY,from,ending:e.id,period:e.period,stars:e.stars,beach:e.beach};
}
// O host verifica o perfil completo, os testemunhos de conclusão e o direito de escrita.
// A função fresh nunca recebe o perfil antigo. Só são aceitos dados reabertos de JSON.
function prepare(host,destinationId,expectedMap){
  if(host.owns()!==true)fail('locked');
  const raw=host.read(),active=JSON.parse(raw),routed=active?.format===ROUTE;
  let source=active,from=ORIGIN;
  if(routed){
    if(!readableRoute(host,active))fail('review');
    const incoming=active.record.entry;
    if(!availableFor(host,incoming))fail('repair');
    from=incoming.mapId;source=active.profile;
  }else if(host.originValid?.(copy(source))!==true)fail('incomplete');
  if(expectedMap!==undefined&&from!==expectedMap)fail('stale');
  const carry=carryFrom(source,from),c=source.campaign;
  if(host.sourceReady(copy(source),from)!==true)fail('incomplete');
  if(!token(destinationId)||destinationId===c.id||host.unused(destinationId)!==true)fail('invalid');
  const {entry,adapter}=entryOf(host,from);
  let profile;
  try {
    profile=copy(adapter.fresh(copy(entry),destinationId,copy(carry)));
    if(!profile||typeof profile!=='object'||Array.isArray(profile)||adapter.validate(copy(entry),copy(profile),destinationId,copy(carry))!==true)fail('invalid');
  } catch {fail('invalid');}
  const tx=[c.id,c.revision,entry.mapId,entry.revision,destinationId].join(':');
  const record={tx,originId:c.id,sourceRevision:c.revision,destinationId,entry,carry};
  const next=JSON.stringify({format:ROUTE,record,profile});
  if(typeof host.readRescue!=='function'||typeof host.swapRescue!=='function'||!host.key)fail('guard');
  if(host.canStore(raw,next)!==true)fail('storage');
  // Testar os mesmos bytes e o mesmo leitor que o menu e a sessão vão usar.
  // Repetido no aviso, na confirmação, após o journal e com as duas barreiras já fechadas.
  if(!readableRoute(host,JSON.parse(next)))fail('invalid');
  return {raw,record,next};
}
const txId=r=>[r.originId,r.sourceRevision,r.entry.mapId,r.entry.revision,r.destinationId].join(':');
const exact=(v,fields)=>v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===fields.length&&fields.every(k=>Object.hasOwn(v,k));
function routeShape(raw){
  const r=raw?.record,e=r?.entry,c=r?.carry;
  return exact(raw,['format','record','profile'])&&exact(r,['tx','originId','sourceRevision','destinationId','entry','carry'])&&
    exact(e,keys)&&exact(c,['contract','from','ending','period','stars','beach'])&&
    raw.format===ROUTE&&typeof raw.profile==='object'&&!!raw.profile&&!Array.isArray(raw.profile)&&
    e?.contract===ENTRY&&slug(e.from)&&e.mapId!==e.from&&slug(e.mapId)&&slug(e.templateId)&&
    revision(e.revision)&&e.profileVersion===1&&token(r.originId)&&token(r.destinationId)&&r.originId!==r.destinationId&&
    int(r.sourceRevision)&&r.tx===txId(r)&&c?.contract===CARRY&&c.from===e.from&&c.ending===END&&
    int(c.period,21,1000000)&&int(c.stars,3,1000000)&&typeof c.beach==='boolean';
}
function availableFor(host,expected){
  try{return same(entryOf(host,expected.from).entry,expected);}catch{return false;}
}
function readableRoute(host,value){
  try{
    if(!routeShape(value)||!edgeAllowed(host,value.record.entry)||typeof host.routeValid!=='function')return false;
    const bytes=JSON.stringify(value),opened=JSON.parse(bytes);
    return host.routeValid(opened)===true&&JSON.stringify(opened)===bytes;
  }catch{return false;}
}
const outcome=(p,already)=>({ok:true,status:'destination',tx:p.tx,mapId:p.entry.mapId,destinationId:p.destinationId,already});
// Consulta somente o cabeçalho ativo. Um checkpoint isolado não é uma autorização para viajar.
function recover(host,tx){
  try {
    const current=JSON.parse(host.read());
    if(current?.format==='PVT_RAVE_PROFILE/1'&&current?.campaign?.id&&host.originValid(copy(current))===true)
      return {ok:true,status:'source',mapId:ORIGIN};
    if(!readableRoute(host,current)||tx&&current.record.tx!==tx)return deny('review');
    return outcome(current.record,true);
  } catch {return deny('review');}
}
// Chamar antes de storage.inspect/bind, inclusive no menu. Um erro de leitura nunca
// autoriza o resgate. Para slot antigo é preciso evidência positiva de que nunca viajou.
function select(host){
  const current=recover(host);
  if(current.ok)return current;
  try{
    const raw=host.read();
    if(!raw||!host.key||host.certifiedOriginOnly?.(raw)!==true)return deny('review');
    let p;
    try{p=JSON.parse(raw);}catch{p=undefined;}
    if(p!==undefined&&(p?.format!=='PVT_RAVE_PROFILE/1'||p?.campaign?.frontier))return deny('review');
    const side=JSON.parse(host.readRescue('previous')),opening=JSON.parse(host.readRescue('opening'));
    if(side?.barrier===true||opening?.barrier===true||side?.format===GUARD||opening?.format===GUARD||
      opening?.profile?.campaign?.frontier)return deny('review');
    const profile=side?.profile;
    if(side?.v!==1||side.key!==host.key||profile?.format!=='PVT_RAVE_PROFILE/1'||
       !token(profile.campaign?.id)||profile.campaign.frontier||!int(profile.campaign.revision)||
       p?.campaign?.id&&p.campaign.id!==profile.campaign.id||
       host.originValid(copy(profile))!==true||host.read()!==raw)return deny('review');
    return {ok:true,status:'offer',requiresConfirmation:true,previousRevision:profile.campaign.revision};
  }catch{return deny('review');}
}
function copies(host){
  return Object.fromEntries(sides.map(k=>{
    const v=host.readRescue(k);
    if(v!==null&&typeof v!=='string')fail('guard');
    return [k,v];
  }));
}
function seal(host,raw,state){
  try{
    for(const k of sides){
      if(host.owns()!==true||host.read()!==raw)fail('guard');
      const previous=state.copies[k];
      if(previous!==state.mark&&host.swapRescue(k,previous,state.mark,raw)!==true)fail('guard');
    }
    if(!sides.every(k=>host.readRescue(k)===state.mark))fail('guard');
  }catch{fail('guard');}
}
function restoreCopies(host,raw,state){
  if(!state)return;
  for(const k of sides)try{
    if(host.owns()!==true||host.read()!==raw)return;
    if(host.readRescue(k)===state.mark)host.swapRescue(k,state.mark,state.copies[k],raw);
  }catch{/* A origem íntegra é autoridade. Cópias ficam no journal caso a cota impeça restauração. */}
}
// Resolver o slot antes de iniciar a cena. A URL antiga nunca reabre a festa arquivada.
// Sob trava, o escritor acrescenta o cabeçalho à primeira e às demais gravações do destino.
function openSession(host,mapId,templateId){
  try{
    if(host.owns()!==true)return deny('locked');
    let raw=host.read();
    const active=JSON.parse(raw);
    if(active?.format==='PVT_RAVE_PROFILE/1'){
      if(host.originValid(copy(active))!==true)return deny('review');
      if(mapId!==ORIGIN||templateId!=='bosque-aurora')return {...deny('redirect'),mapId:ORIGIN,templateId:'bosque-aurora'};
      return {ok:true,status:'source',mapId,templateId,profile:active};
    }
    if(!readableRoute(host,active))return deny('review');
    const r=active.record,expected=r.entry;
    const available=()=>availableFor(host,expected);
    if(!available())return deny('repair');
    if(mapId!==expected.mapId||templateId!==expected.templateId)
      return {...deny('redirect'),mapId:expected.mapId,templateId:expected.templateId};
    const save=profile=>{
      try{
        if(host.owns()!==true)return deny('locked');
        if(host.read()!==raw)return deny('stale');
        if(!available())return deny('repair');
        const candidate={format:ROUTE,record:r,profile:copy(profile)};
        if(!readableRoute(host,candidate))return deny('invalid');
        const next=JSON.stringify(candidate);
        if(host.swap(raw,next)!==true)return deny('stale');
        if(host.read()!==next)return deny('review');
        raw=next;return {ok:true,status:'saved'};
      }catch{return deny('storage');}
    };
    return {ok:true,status:'destination',mapId,templateId,profile:copy(active.profile),save};
  }catch{return deny('review');}
}
// Um controlador efêmero por modal. Não persistir a confirmação nem confiá-la a uma URL.
function create(host,expectedMap){
  let intent=null,busy=false,closedTx=null;
  function inspect(destinationId){
    if(busy||closedTx)return deny('stale');
    intent=null;
    try {
      const a=prepare(host,destinationId,expectedMap);intent=a;
      return {ok:true,tx:a.record.tx,mapId:a.record.entry.mapId,warning:WARNING,action:ACCEPT};
    }catch(e){return deny(e.reason||'unavailable');}
  }
  function cancel(){
    if(busy||closedTx)return deny('stale');
    intent=null;return deny('cancel');
  }
  async function confirm(tx,answer){
    if(busy)return deny('locked');
    if(closedTx)return tx===closedTx?recover(host,tx):deny('stale');
    const a=intent;
    if(!a||a.record.tx!==tx||answer!==ACCEPT){intent=null;return deny('cancel');}
    intent=null;busy=true;
    let guard=null;
    try{
      const check=()=>{
        const b=prepare(host,a.record.destinationId,expectedMap);
        if(b.raw!==a.raw||b.next!==a.next)fail('stale');
      };
      check();
      const mark=JSON.stringify({format:GUARD,key:host.key,tx});
      const packet={tx,source:a.raw,candidate:a.next,copies:copies(host)};
      // journal idempotente, confirmação persistente e releitura antes do ponto único de troca
      const seen=await host.checkpoint(copy(packet));
      if(seen?.tx!==tx||seen.source!==a.raw||seen.candidate!==a.next)fail('storage');
      check();
      // Uma queda antes da troca pode ter deixado uma ou duas cópias já bloqueadas.
      for(const k of sides){
        const original=seen.copies?.[k];
        if((original!==null&&typeof original!=='string')||
           packet.copies[k]!==original&&packet.copies[k]!==mark)fail('storage');
      }
      guard={copies:packet.copies,mark};
      seal(host,a.raw,guard);
      check();
      if(host.owns()!==true||host.read()!==a.raw||!sides.every(k=>host.readRescue(k)===mark))fail('guard');
      // Última comparação + escrita síncrona única sob a trava do slot. Nenhum await aqui.
      if(host.swap(a.raw,a.next,mark)!==true)fail('stale');
      if(host.read()!==a.next)fail('storage');
      closedTx=tx;
      return outcome(a.record,false);
    }catch(e){
      const r=recover(host,tx);
      if(r.ok&&r.status==='destination'){closedTx=tx;return r;}
      // With a later hop the still-active origin has an earlier transaction ID.
      // The exact unchanged bytes, not the attempted new tx, authorize restoring its guards.
      try{
        if(host.owns()===true&&host.read()===a.raw&&recover(host).ok){
          restoreCopies(host,a.raw,guard);return deny(e.reason||'storage');
        }
      }catch{}
      return r.ok?deny('stale'):r;
    }finally{busy=false;}
  }
  return Object.freeze({inspect,cancel,confirm});
}
return Object.freeze({ORIGIN,ENTRY,CARRY,ROUTE,END,GUARD,REGISTRY,ACCEPT,WARNING,create,recover,carryFrom,openSession,select});

 })();
 const Bridge=(()=>{
'use strict';

// Keep reader identity compiled even when an authorized package is absent.
const fields=['contract','from','mapId','templateId','revision','profileVersion'];
const clone=v=>JSON.parse(JSON.stringify(v));
const exact=(a,b)=>a&&b&&Object.keys(a).length===fields.length&&Object.keys(b).length===fields.length&&
 fields.every(k=>Object.hasOwn(a,k)&&Object.hasOwn(b,k)&&a[k]===b[k]);
const denied=(reason,message)=>({ok:false,reason,message});
function create({P,F,port,origin,readers=[]}){
  if(P?.ORIGIN!==F?.MAP||P?.END!==F?.END||!port||typeof origin?.read!=='function'||typeof origin?.facts!=='function'||typeof port.verifyRouteRecord!=='function')
    throw Error('Contrato de origem inválido');
  const edge=e=>typeof port.edgeValid==='function'?port.edgeValid(clone(e))===true:e.from===P.ORIGIN;
  const readersPinned=readers.map(({entry,read})=>{
    if(entry?.contract!==P.ENTRY||entry.mapId===entry.from||typeof read!=='function'||!exact(entry,entry)||!edge(entry))
      throw Error('Leitor local inválido');
    return Object.freeze({entry:Object.freeze(clone(entry)),read});
  });
  if(new Set(readersPinned.map(x=>x.entry.mapId)).size!==readersPinned.length)throw Error('Leitor duplicado');
  const h={};
  for(const k of ['read','owns','unused','resolve','canStore','checkpoint','swapRescue','readRescue','swap','certifiedOriginOnly']){
    if(typeof port[k]==='function')h[k]=(...args)=>port[k](...args);
  }
  Object.defineProperties(h,{key:{get:()=>port.key},registry:{get:()=>port.registry??P.REGISTRY}});
  h.edgeValid=edge;
  h.originValid=p=>{
    try{return origin.read(clone(p))===true;}catch{return false;}
  };
  h.sourceReady=(p,from=P.ORIGIN)=>{
    try{
      if(from!==P.ORIGIN)return port.stageReady?.(clone(p),from)===true;
      if(!h.originValid(p))return false;
      const s=F.read(p.campaign.frontier,origin.facts(clone(p)));
      if(!s.ending)return false;
      const marker=P.carryFrom(p);
      return marker.period===s.ending.period&&marker.stars===s.ending.stars&&marker.beach===s.ending.beach;
    }catch{return false;}
  };
  h.routeValid=r=>{
    try{
      const entry=r.record.entry,loader=readersPinned.find(x=>exact(x.entry,entry));
      if(!loader||port.verifyRouteRecord(clone(r.record))!==true)return false;
      const p=clone(r.profile),before=JSON.stringify(p);
      return loader.read(p,r.record.destinationId)===true&&JSON.stringify(p)===before;
    }catch{return false;}
  };
  Object.freeze(h);
  function passage(newId,expectedMap){
    const s=P.select(h);
    if(!s.ok||!['source','destination'].includes(s.status)||expectedMap!==undefined&&s.mapId!==expectedMap){
      const preview=s.ok?denied('unavailable','Não há saída da origem nesta sessão.'):s;
      return Object.freeze({preview,stay:()=>preview,confirm:()=>preview});
    }
    const d=P.create(h,expectedMap),preview=d.inspect(newId);
    // The loader has no authority to invent an id, accept a button press or store consent.
    return Object.freeze({preview,stay:()=>d.cancel(),confirm:(tx,answer)=>d.confirm(tx,answer)});
  }
  function beforeScene(request){
    try{
      const raw=h.read(),s=P.select(h);
      if(!s.ok||s.status==='offer')return s; // Offer is not a playable scene.
      if(h.read()!==raw)return denied('stale','A partida mudou antes de abrir o mapa.');
      const opened=P.openSession(h,request.mapId,request.templateId);
      // Do not pass even a valid inner profile to a scene if authority moved during preflight.
      if(h.read()!==raw)return denied('stale','A partida mudou antes de abrir o mapa.');
      if(opened.ok&&h.owns()!==true)return denied('locked','A janela perdeu a autorização para abrir o mapa.');
      return opened;
    }catch{return denied('review','Não foi possível confirmar o mapa da partida.');}
  }
  return Object.freeze({passage,beforeScene});
}
return {create};

 })();
 const S=(()=>{
'use strict';
// Política Standard. A regra local continua dona da meta; a ponte continua dona da viagem.

const CONTRACT='PVT_CAMPAIGN_STANDARD/1';
const deny=(reason,message)=>({ok:false,reason,message});
const isId=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(v);
const copy=v=>JSON.parse(JSON.stringify(v));
const closed=preview=>Object.freeze({preview,stay:()=>preview,confirm:()=>preview});
function sequence(definition){
  const input=definition?.maps;
  if(definition?.contract!==CONTRACT||!Array.isArray(input)||input.length<1||input.length>100)
    throw Error('Sequência Standard inválida');
  const rows=input.map((m,i)=>{
    if(!isId(m?.mapId)||!isId(m?.templateId)||typeof m.final!=='boolean'||m.final&&i!==input.length-1)
      throw Error('Só o último mapa da sequência pode ser explicitamente final');
    return Object.freeze({mapId:m.mapId,templateId:m.templateId,final:m.final});
  });
  if(new Set(rows.map(m=>m.mapId)).size!==rows.length)throw Error('Mapa duplicado na sequência');
  return Object.freeze(rows);
}
function create({P,F,port,origin,readers,definition,goalReaders=[]}){
  const rows=sequence(definition);
  if(rows[0].mapId!==P.ORIGIN||rows[0].templateId!=='bosque-aurora')
    throw Error('A primeira rota não corresponde à origem da R30');
  // A topologia vem da definição incluída no jogo; a disponibilidade vem
  // do registro de pacotes. Não usar a lista de pacotes para inferir o final.
  const known=new Map(rows.map((m,i)=>[m.mapId,{m,next:rows[i+1]??null}]));
  const goals=new Map([[P.ORIGIN,p=>F.read(p.campaign.frontier,origin.facts(p)).ending!==null]]);
  for(const {mapId,read} of goalReaders){
    if(goals.has(mapId)||!known.has(mapId)||typeof read!=='function')throw Error('Leitor de meta inválido ou duplicado');
    goals.set(mapId,read);
  }
  const edgeValid=e=>{const next=known.get(e?.from)?.next;
    return !!next&&e?.contract===P.ENTRY&&e.mapId===next.mapId&&e.templateId===next.templateId;};
  const gate=new Proxy(Object.create(null),{get(_,key){
    if(key==='edgeValid')return edgeValid;
    if(key==='stageReady')return (profile,mapId)=>goals.get(mapId)?.(profile)===true;
    if(key==='registry'){
      const links=port.registry??P.REGISTRY,counts=new Map();
      for(const e of links)counts.set(e?.from,(counts.get(e?.from)||0)+1);
      return links.filter(e=>edgeValid(e)&&counts.get(e.from)===1);
    }
    const v=port[key];return typeof v==='function'?v.bind(port):v;
  }});
  const bridge=Bridge.create({P,F,port:gate,origin,readers});
  const tracks=new Map();
  function resolve(request){
    try{
      const raw=port.read(),opened=bridge.beforeScene(request);
      if(!opened.ok||!['source','destination'].includes(opened.status))return {error:opened};
      const row=known.get(opened.mapId),p=opened.profile,c=p?.campaign;
      if(!row||row.m.templateId!==opened.templateId||!goals.has(opened.mapId)||
         !/^[-A-Za-z0-9_]{1,24}$/.test(c?.id??'')||!Number.isSafeInteger(c.revision)||c.revision<0)
        return {error:deny('review','Não consegui conferir a etapa desta campanha.')};
      const complete=goals.get(opened.mapId)(copy(p));
      if(typeof complete!=='boolean')return {error:deny('review','A meta do mapa não pôde ser conferida.')};
      if(port.read()!==raw||port.owns()!==true)return {error:deny('stale','A partida mudou enquanto a meta era conferida.')};
      const won=complete&&row.m.final;
      const state=Object.freeze({ok:true,status:won?'campaign-won':complete?'map-won':'playing',mapId:row.m.mapId,
        final:row.m.final,mapWon:complete,campaignWon:won,next:row.next,announce:false,
        message:won?'Você venceu a Campanha Standard. A festa continua neste mapa.':
          complete?'Você concluiu a meta deste mapa.':undefined});
      return {state,opened,identity:row.m.mapId+':'+c.id,revision:c.revision};
    }catch{return {error:deny('review','A meta do mapa não pôde ser conferida.')};}
  }
  function status(request){
    const r=resolve(request);return r.error??r.state;
  }
  function beforeScene(request){
    const r=resolve(request);
    return r.error??Object.freeze({...r.opened,progress:r.state});
  }
  function onOpen(request){
    const r=resolve(request);
    if(r.error)return r.error;
    // Em uma recarga uma vitória já persistida é exibida como estado, não como
    // nova notificação. Só observar o mesmo mapa e a mesma identidade.
    if(!tracks.has(r.identity))tracks.set(r.identity,{revision:r.revision,won:r.state.campaignWon});
    return r.state;
  }
  // Chamar depois da gravação da meta local, nunca da prévia do HUD nem do tick
  // ainda não gravado. Aqui não há segunda escrita, recompensa ou schema de vitória.
  function afterSave(request){
    const r=resolve(request);
    if(r.error)return r.error;
    const prior=tracks.get(r.identity);
    if(!prior||r.revision<=prior.revision)return r.state;
    const announce=r.state.campaignWon&&!prior.won;
    tracks.set(r.identity,{revision:r.revision,won:prior.won||r.state.campaignWon});
    return announce?Object.freeze({...r.state,announce}):r.state;
  }
  function passage(request,newId){
    const r=resolve(request);
    if(r.error)return closed(r.error);
    if(!r.state.mapWon)return closed(deny('incomplete','Conclua a meta deste mapa antes de partir.'));
    if(r.state.campaignWon)return closed(deny('campaign-won','Você venceu a campanha. A festa fica neste mapa.'));
    if(!r.state.next)return closed(deny('unavailable','Próximo mapa indisponível. Sua festa continua aqui.'));
    const dialog=bridge.passage(newId,r.state.mapId);
    if(dialog.preview.ok&&dialog.preview.mapId!==r.state.next.mapId){
      dialog.stay();
      return closed(deny('unavailable','O pacote disponível não é a próxima etapa da campanha.'));
    }
    return dialog;
  }
  return Object.freeze({beforeScene,status,onOpen,afterSave,passage});
}
return Object.freeze({CONTRACT,sequence,create});

 })();
 if(root.PVT_RAVE_STANDARD||root.PVT_RAVE_FRONTIER)throw Error('Autoridade da campanha duplicada.');
 const rules=new Map(root.PVT_RAVE_STANDARD_WORLDS.rows.map(row=>[row.mapId,frontier(row.mapId)]));
'use strict';
// Esta função entra no módulo web com as fontes originais já encapsuladas.
// Nenhuma leitura de Storage, URL, DOM ou criação de partida durante a instalação.
function install(root,P,S,rulesFor,geography){
  const F=rulesFor(P.ORIGIN), fields=['contract','from','mapId','templateId','revision','profileVersion'];
  const exact=(e,p)=>!!e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).length===fields.length&&
    fields.every(k=>Object.hasOwn(e,k)&&e[k]===p[k]);
  const reject=reason=>({ok:false,reason});
  const copy=x=>JSON.parse(JSON.stringify(x));
  let catalog;
  function catalogue(){
    if(catalog)return catalog;
    const {sol,territories}=geography(), maps=S.sequence(territories.definition);
    const packs=[sol,...territories.packs];
    if(maps.length!==4||maps[0].mapId!==P.ORIGIN||packs.length!==maps.length-1||
      packs.some((pack,i)=>pack.entry.contract!==P.ENTRY||pack.entry.from!==maps[i].mapId||
        pack.entry.mapId!==maps[i+1].mapId||pack.entry.templateId!==maps[i+1].templateId||
        !exact(pack.entry,pack.entry)))throw Error('A cadeia dos territórios divergiu da Standard.');
    catalog=Object.freeze({proposal:territories.definition,packs:Object.freeze(packs)});
    return catalog;
  }
  function connect({definition,port,readProfile}){
    // A definição e o registro de publicação vêm do host. A proposta nunca habilita uma viagem.
    const {proposal,packs}=catalogue(), rows=S.sequence(definition);
    if(rows.length!==proposal.maps.length||rows.some((m,i)=>m.mapId!==proposal.maps[i].mapId||
       m.templateId!==proposal.maps[i].templateId))throw Error('Sequência sem correspondência nos territórios.');
    if(typeof readProfile!=='function'||!port?.key||
      ['read','owns'].some(k=>typeof port[k]!=='function')||
      (typeof port.verifyRouteRecord!=='function'&&typeof port.readCheckpoint!=='function'))
      throw Error('Faltam leitor de perfil, posse ou comprovação do journal do slot.');
    const stages=new Map(rows.map((row,i)=>[row.mapId,{
      row,pack:i?packs[i-1]:null,rules:i?rulesFor(row.mapId):F
    }]));
    // readProfile é a validação profunda do host para o mapa e a identidade do slot.
    // Reconstituir os fatos econômicos da própria etapa, sem confiar em dados do HUD.
    function facts(profile,stage,id){
      const c=profile?.campaign, r=profile?.run, mapId=stage.row.mapId;
      if(profile?.format!=='PVT_RAVE_PROFILE/1'||!c||!id||c.id!==id||!r?.build||
        readProfile(copy(profile),mapId,id)!==true)throw Error('Perfil incompatível com a etapa.');
      root.PVT_RAVE_CAMPAIGN.checkpoint(profile);
      root.PVT_RAVE_CAMPAIGN_LEDGER.totals(profile);
      const {paid}=root.PVT_RAVE_LEDGER.create(profile.ledger);
      const W=root.PVT_RAVE_WORKSHOP,B=root.PVT_RAVE_BUILD;
      const lot=W.plot(paid),rig=W.read(r.rig,paid),build=B.read(r.build,paid,rig,lot);
      const op=r.operations;
      if(!op||op.elapsedMs!==r.elapsedMs||op.generatorWatts!==r.generatorWatts||
         !Number.isSafeInteger(r.fuelMl)||Math.floor(op.fuelUnits/1000)!==r.fuelMl)
        throw Error('Operação divergente do perfil.');
      return stage.rules.context({mapId,campaignId:id,legacy:false,verified:true,paid,
        night:c.night,elapsedMs:r.elapsedMs,dayMs:r.day?.ms??null,festival:op.festival===true,
        rep:c.reputation===undefined?35:c.reputation,tier:lot.tier,stage:rig.stage,started:op.started===true,
        ready:B.ready(build),installed:!!build.pads.stage});
    }
    function goal(profile,stage,id){
      const ctx=facts(profile,stage,id);
      return stage.rules.read(profile.campaign.frontier,ctx).ending!==null;
    }
    function valid(profile,stage,id){
      try{goal(profile,stage,id);return true;}catch{return false;}
    }
    // O novo mapa começa com os mesmos insumos da Primeira Noite. Nenhum dado
    // de caixa, equipamento ou meta do perfil de saída é recebido pela fábrica.
    function fresh(entry,id,carry){
      const stage=stages.get(entry?.mapId);
      if(!stage?.pack||!exact(entry,stage.pack.entry)||carry?.contract!==P.CARRY||
         carry.from!==entry.from||carry.ending!==P.END)throw Error('Elo de partida inválido.');
      const B=root.PVT_RAVE_BUILD,Q=root.PVT_RAVE_BUSINESS;
      const generatorWatts=Q.generators[0].watts,fuelMl=23000;
      const ledger=root.PVT_RAVE_LEDGER.create({cash:B.cash,stock:12,price:25});
      const rig=root.PVT_RAVE_WORKSHOP.read(undefined,ledger.paid);
      const operations=root.PVT_RAVE_OPERATIONS.create({...Q.options,market:true,generatorWatts,fuelMl}).exportState();
      const profile=root.PVT_RAVE_CAMPAIGN.initialize({format:'PVT_RAVE_PROFILE/1',
        ledger:ledger.exportProfile(),gear:[],subIds:[],
        run:{elapsedMs:0,build:B.initial(),rig,generatorWatts,fuelMl,operations}},id);
       profile.campaign.reputation=35;
       const modes=root.PVT_RAVE_PLAY_MODES;
       if(modes){
         const active=JSON.parse(port.read()),from=active?.format===P.ROUTE?active.profile:active;
         const play=modes.of(from);
         if(play?.mode==="sandbox"||play&&play.mapId!==entry.from)throw Error("Modo de saída divergente.");
         if(play)profile.campaign.play=modes.make("career",entry.mapId);
       }
       return profile;
    }
    function validate(entry,profile,id,carry){
      try{
        return JSON.stringify(profile)===JSON.stringify(fresh(entry,id,carry))&&
          goal(profile,stages.get(entry.mapId),id)===false;
      }catch{return false;}
    }
    function resolve(mapId){
      const stage=stages.get(mapId), official=port.resolve?.(mapId);
      if(!stage?.pack||typeof official?.probe!=='function')return null;
      // Um adaptador completo do host permanece dono da sua fábrica e do seu validador.
      if(official.fresh!==undefined||official.validate!==undefined)return official;
      return Object.freeze({probe:e=>exact(e,stage.pack.entry)?official.probe(e):null,fresh,validate});
    }
    const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
    const edgeValid=e=>{
      const stage=stages.get(e?.mapId);
      return !!stage?.pack&&exact(e,stage.pack.entry);
    };
    // Leitor síncrono da cadeia do slot. O host pré-carrega o journal durável.
    // Um elo ainda sem journal só é admitido na intenção feita sobre a saída
    // que permanece ativa. Uma rota já ativa exige todos os elos persistidos.
    function verifyRouteRecord(record){
      if(typeof port.verifyRouteRecord==='function')return port.verifyRouteRecord(record)===true;
      try{
        const raw=port.read(),seen=new Set();
        function witness(r,first){
          if(!edgeValid(r?.entry)||seen.has(r.tx)||seen.size>=packs.length)return false;
          seen.add(r.tx);
          const from=stages.get(r.entry.from),to=stages.get(r.entry.mapId);
          const packet=port.readCheckpoint(r.tx);
          if(packet===null){
            if(!first||port.owns()!==true)return false;
          }else{
            if(packet?.tx!==r.tx||typeof packet.source!=='string'||typeof packet.candidate!=='string')return false;
            const saved=P.recover({read:()=>packet.candidate,edgeValid,originValid:()=>false,
              routeValid:v=>equal(v.record,r)&&goal(v.profile,to,r.destinationId)===false});
            if(!saved.ok||saved.mapId!==to.row.mapId)return false;
          }
          const bytes=packet===null?raw:packet.source;
          const proves=p=>p?.campaign?.id===r.originId&&p.campaign.revision===r.sourceRevision&&
            goal(p,from,r.originId)&&equal(P.carryFrom(p,r.entry.from),r.carry);
          const source=P.recover({read:()=>bytes,edgeValid,
            originValid:p=>!from.pack&&proves(p),
            routeValid:v=>!!from.pack&&exact(v.record.entry,from.pack.entry)&&
              v.record.destinationId===r.originId&&proves(v.profile)&&witness(v.record,false)});
          return source.ok&&source.mapId===from.row.mapId;
        }
        return witness(record,true)&&port.read()===raw;
      }catch{return false;}
    }
    const a=stages.get(P.ORIGIN);
    const origin={read:p=>valid(p,a,p?.campaign?.id),facts:p=>facts(p,a,p?.campaign?.id)};
    const readers=packs.map(({entry})=>({entry,read:(p,id)=>valid(p,stages.get(entry.mapId),id)}));
    const goalReaders=packs.map(({entry:{mapId}})=>({mapId,read:p=>goal(p,stages.get(mapId),p?.campaign?.id)}));
    // A revisão deve bater nos seis campos. Mais de um elo da mesma origem bloqueia a partida para esse destino.
    const gate=new Proxy(Object.create(null),{get(_,k){
      if(k==='resolve')return resolve;
      if(k==='verifyRouteRecord')return verifyRouteRecord;
      if(k==='registry'){
        const registry=port.registry??P.REGISTRY;
        if(!Array.isArray(registry))return [];
        return packs.filter(({entry})=>{
          const byFrom=registry.filter(e=>e?.from===entry.from);
          return byFrom.length===1&&exact(byFrom[0],entry);
        }).map(p=>p.entry);
      }
      const v=port[k];return typeof v==='function'?v.bind(port):v;
    }});
    const standard=S.create({P,F,port:gate,origin,definition,readers,goalReaders});
    // A listagem não abre a cena e não recebe escritor. Só ACTIVE e o journal verificado
    // autorizam reconhecer a rota. O host continua tratando reservas e perfis legados.
    function inspectRoute(){
      try{
        const raw=port.read();
        if(raw===null)return null;
        const v=JSON.parse(raw);
        if(v?.format==='PVT_RAVE_PROFILE/1')return null;
        if(v?.format!==P.ROUTE)return reject('review');
        const result=P.select({read:()=>port.read(),originValid:()=>false,
          edgeValid,
          routeValid:r=>{
            const record=r.record,stage=stages.get(record.entry.mapId);
            return !!stage?.pack&&exact(record.entry,stage.pack.entry)&&
              verifyRouteRecord(copy(record))===true&&valid(r.profile,stage,record.destinationId);
          }});
        if(port.read()!==raw)return reject('stale');
        if(!result.ok||result.status!=='destination')return reject('review');
        const entry=gate.registry.find(e=>e.mapId===result.mapId);
        const adapter=entry&&resolve(entry.mapId);
        let available=false;
        try{
          const proof=adapter?.probe?.(copy(entry));
          available=!!proof&&fields.every(k=>entry[k]===proof[k])&&
            ['assets','terrain','spawn','routes','runtime','save'].every(k=>proof[k]===true)&&
            typeof adapter.fresh==='function'&&typeof adapter.validate==='function';
        }catch{}
        if(port.read()!==raw)return reject('stale');
        return Object.freeze({ok:true,status:'destination',mapId:result.mapId,profile:copy(v.profile),
          recoverable:false,unavailable:!available});
      }catch{return reject('review');}
    }
    function beforeScene(){
      try{
        if(port.owns()!==true)return reject('locked');
        const raw=port.read();
        if(raw===null)return reject('empty');
        const v=JSON.parse(raw);
        // A chave abaixo é apenas uma solicitação. A ponte relê e verifica ACTIVE
        // e o vínculo do journal antes de devolver o perfil ou liberar o terreno.
        const id=v?.format===P.ROUTE?v.record?.entry?.mapId:P.ORIGIN;
        const stage=stages.get(id);
        if(!stage)return reject('review');
        const request=stage.row,opened=standard.beforeScene(request);
        if(!opened.ok||!['source','destination'].includes(opened.status))return opened;
        if(port.owns()!==true||port.read()!==raw)return reject('stale');
        if(opened.mapId!==id||opened.templateId!==request.templateId||
            (opened.status==='destination')!==!!stage.pack)return reject('review');
        const loadScene=stage.pack?mesh=>{
          if(port.owns()!==true||port.read()!==raw)throw Error('A partida mudou antes da cena.');
          const scene=stage.pack.loadScene(stage.pack.entry,mesh);
          if(!scene||!exact(scene.entry,stage.pack.entry)||port.owns()!==true||port.read()!==raw)
            throw Error('O território da partida não está disponível.');
          return scene;
        }:null;
        return Object.freeze({...opened,rules:stage.rules,loadScene,
          onOpen:()=>standard.onOpen(request),afterSave:()=>standard.afterSave(request),
          getStatus:()=>standard.status(request),passage:id=>standard.passage(request,id)});
      }catch{return reject('review');}
    }
    return Object.freeze({inspectRoute,beforeScene,fresh,validate});
  }
  root.PVT_RAVE_FRONTIER=rulesFor(root.PVT_RAVE_STANDARD_WORLDS.active?.mapId||P.ORIGIN);
  root.PVT_RAVE_STANDARD=Object.freeze({catalogue,connect,warning:P.WARNING,accept:P.ACCEPT});
};

 const geography=()=>{
  const worlds=root.PVT_RAVE_STANDARD_WORLDS,packs=worlds.rows.slice(1).map(({entry})=>Object.freeze({entry,
    loadScene(selected,mesh){if(mesh!==root.PVT_RAVE_MESH)return null;return root.PVT_RAVE_STANDARD_MAPS.prepare(selected)?.model;}}));
  return {sol:packs[0],territories:{definition:worlds.definition,packs:packs.slice(1)}};
 };
 install(root,P,S,id=>rules.get(id),geography);
})(globalThis);
