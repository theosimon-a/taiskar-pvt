/* Paid local circus programme: no wall clock, DOM or persistence. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PVT_RAVE_PRODUCTION=api;
})(globalThis,()=>{
 'use strict';
 const artists=Object.freeze([
  {id:'poi',label:'Poi luminoso',detail:'Malabares luminosos e uma pausa breve na pista.',asset:16,cost:180,rep:8,ms:65000,appeal:.045,height:1.8},
  {id:'fogo',label:'Arte com fogo',detail:'Número performático com a indumentária e os adereços do acervo.',asset:17,cost:360,rep:16,ms:90000,appeal:.064,height:1.94},
  {id:'perna',label:'Perna de pau',detail:'Personagem de altura, visível de longe no recinto.',asset:18,cost:550,rep:24,ms:120000,appeal:.082,height:2.55},
  {id:'tecido',label:'Tecido aéreo',detail:'Acrobacia aérea suspensa no espaço da tenda.',asset:19,cost:790,rep:32,ms:160000,appeal:.100,height:2.04}
 ].map(Object.freeze));
 const spots=Object.freeze([{id:'circus',label:'Tenda do Circo'},{id:'stage',label:'Palco principal'},{id:'pa',label:'PA direito'},{id:'pa-west',label:'PA esquerdo'}].map(Object.freeze));
 const COOLDOWN=38000, LEAD=11000, MAX_RECORDS=12;
 const find=id=>artists.find(a=>a.id===id), safe=Number.isSafeInteger;
 const intersects=(a,b,c,d)=>a<d&&c<b;
 const costOf=(a,n)=>Math.ceil(a.cost*(1.5**n));
 const allowed=(a,s)=>spots.some(x=>x.id===s)&&(a.id!=='tecido'||s==='circus');
 const invalid=()=>Error('Reserva do circo inválida; progresso preservado.');
 function records(program){
  if(program==null)return [];
  if(Array.isArray(program))return program;
  const a=find(program.artist);
  return [{...program,spot:program.spot??'circus',cost:program.cost??a?.cost,overlaps:program.overlaps??0}];
 }
 const prune=(program,elapsed)=>records(program).filter(r=>elapsed<r.until+COOLDOWN);
 function validate(program,elapsed,rows){
  if(program==null)return null;
  if(!safe(elapsed)||elapsed<0||!Array.isArray(rows)||typeof program!=='object')throw invalid();
  const supplied=records(program), out=[];
  if(supplied.length>MAX_RECORDS)throw invalid();
  for(const r of supplied){
   if(!r||typeof r!=='object')throw invalid();
   const {artist,spot,cost,overlaps,from,until,id}=r,a=find(artist),match=typeof id==='string'&&/^circus:([a-z]+):([0-9]+):[a-z0-9_-]{1,30}$/.exec(id);
   if(!a||!match||match[1]!==artist||!allowed(a,spot)||!safe(from)||from!==+match[2]+LEAD||from>elapsed+LEAD||
      !safe(until)||until!==from+a.ms||!safe(overlaps)||overlaps<0||overlaps>=spots.length||cost!==costOf(a,overlaps)||
      !rows.some(q=>q.id===id&&q.kind==='circus-act'&&q.type==='charge'&&q.amount===-cost)||
      rows.some(q=>q.id===id&&q.kind==='circus-act'&&q.type==='refund')||
      out.some(q=>q.id===id||q.spot===spot&&intersects(q.from,q.until,from,until)||
        q.artist===artist&&intersects(q.from,q.until+COOLDOWN,from,until+COOLDOWN)))throw invalid();
   out.push({artist,spot,cost,overlaps,from,until,id});
  }
  const live=prune(out,elapsed);
  return live.length?live:null;
 }
 function view(program,elapsed){
  return prune(program,elapsed).flatMap(r=>{
   const a=find(r.artist);if(!a)return [];
   const status=elapsed<r.from?'scheduled':elapsed<r.until?'live':'cooldown',
     ms=(status==='scheduled'?r.from:status==='live'?r.until:r.until+COOLDOWN)-elapsed;
   return [{...r,...a,cost:r.cost,receiptId:r.id,status,seconds:Math.ceil(ms/1000)}];
  });
 }
 function offer(a,{spot='circus',open,available,op,festival=false,cash,points,current=[]}={}){
  if(!a)return {cost:0,overlaps:0,reason:'Número de circo indisponível.'};
  const start=(op?.elapsedMs??0)+LEAD, end=start+a.ms;
  const rows=records(current), clashing=rows.filter(r=>intersects(r.from,r.until,start,end));
  const overlaps=Math.min(spots.length-1,clashing.length),cost=costOf(a,overlaps);
  const reason=!open?'Disponível depois de ampliar para o Terraço.':!available?'Artista indisponível no acervo.':
   !allowed(a,spot)?'Tecido aéreo precisa da estrutura da tenda.':
   !op?.started?'Abra a pista para agendar.':
   op.outcome||(!festival&&end>op.nightMs)?'Não cabe no tempo restante desta noite.':
   rows.some(r=>r.artist===a.id&&r.until+COOLDOWN>op.elapsedMs)?'Este artista já está contratado ou em descanso.':
   clashing.some(r=>r.spot===spot)?'Esse espaço já tem um número previsto para o horário.':
   cash!==Infinity&&(!safe(cash)||cash<cost)?'Faltam R$ '+Math.max(0,cost-(Number.isFinite(cash)?cash:0))+' no caixa.':
   !safe(points)||points<a.rep?'Faltam '+Math.max(0,a.rep-(Number.isFinite(points)?points:0))+' pontos para contratar.':'';
  return {cost,overlaps,reason};
 }
 const reason=(a,o)=>offer(a,o).reason;
 function plan(id,options,epoch){
  const a=find(id),quote=offer(a,options);
  if(quote.reason)throw Error(quote.reason);
  if(typeof epoch!=='string'||! /^[a-z0-9_-]{1,30}$/.test(epoch))throw invalid();
  const t=options.op.elapsedMs,from=t+LEAD;
  if(!safe(t)||t<0)throw invalid();
  return {act:a,cost:quote.cost,record:{artist:a.id,spot:options.spot??'circus',cost:quote.cost,overlaps:quote.overlaps,
    from,until:from+a.ms,id:'circus:'+a.id+':'+t+':'+epoch}};
 }
 return Object.freeze({artists,spots,find,records,prune,validate,view,offer,reason,plan});
});
