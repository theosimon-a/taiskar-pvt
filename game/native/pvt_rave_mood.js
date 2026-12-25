/* SCAR Rave — affect simulation for a QA-only adapter.
 * Model outputs fictional gameplay state, not a pharmacological model.
 * Clock advances ONLY on a caller-supplied active world step; no ledger writes. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_MOOD=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
 const phase=(id,salt)=>{let h=(2166136261^salt)>>>0;for(const c of String(id))h=Math.imul(h^c.codePointAt(0),16777619);h=Math.imul(h^(h>>>16),0x21f0aaad);h=Math.imul(h^(h>>>15),0x735a2d97);return ((h^(h>>>15))>>>0)/4294967296;};
 const effects=['none','none','none','none','none','none','none','none','none','alcohol','sensitive','drowsy','energetic'];
 function traits(id){const e=effects[Math.floor(phase(id,13)*effects.length)];return {bass:phase(id,1),crowd:phase(id,2),heat:.7+.6*phase(id,3),sensitivity:phase(id,4),social:phase(id,5),energy:phase(id,6),effect:e};}
 const inside=p=>p.passed&&!['exit','return'].includes(p.state);
 const dance=p=>['dance','linger'].includes(p.state);
 const queue=p=>['gate','check','toBar','waitBar','service'].includes(p.state);
 const rounded=n=>Math.round(n*10000)/10000;
 const lines=Object.freeze({
  alegria:['Essa pista tá gostosa de ficar.','O som encaixou bem aqui. Vou dançar mais um pouco.','Tô curtindo o clima. Valeu por cuidar da festa.'],
  euforia:['Nossa, esse momento da pista tá bonito demais!','Essa parte me pegou. Quero mais um pouco de dança.','O clima tá intenso, mas aqui tá bom pra mim.'],
  calma:['Por aqui tá tranquilo, tô curtindo do meu jeito.','Vim pegar um ar. Já volto pra pista.','Tô bem aqui. Bom ter um espaço mais quieto.'],
  tedio:['Acho que a energia caiu um pouco por aqui.','Vou dar uma volta e ver outro canto da pista.','Queria sentir um pouco mais do som daqui.'],
  tristeza:['Tô meio pra baixo agora. Vou ficar num canto mais tranquilo.','Hoje não tô tão no clima; vou dar um tempo.','Preciso de um respiro. Não é culpa de ninguém.'],
  incomodo:['Tá apertado por aqui; vou procurar mais espaço.','Tô com calor. Vou procurar água e um lugar mais fresco.','Essa fila demorou pra mim. Vou dar uma volta.'],
  susto:['Opa, a música parou de repente. Tá tudo bem aí?','Me assustei com a pausa. Vou esperar num lugar tranquilo.','Vou ficar perto do pessoal até entender o que aconteceu.'],
  fadiga:['Cansei um pouco. Vou procurar um lugar pra respirar.','Dançar cansa também; vou devagar um instante.','Vou pegar água e diminuir o ritmo um pouco.']
 });
 const reasonLines=Object.freeze({
  blackout:['Opa, a música parou de repente. Tá tudo bem aí?','Me assustei com a pausa. Vou esperar num lugar tranquilo.'],
  heat:['Tô com calor. Vou procurar água e um lugar mais fresco.','A pista esquentou. Preciso de um respiro.'],
  queue:['Essa fila tá demorando. Vou ver se encontro um lugar mais tranquilo.','Fiquei esperando um pouco; acho que vou dar uma volta.'],
  crowd:['Tá apertado por aqui; vou procurar mais espaço.','Quero um cantinho com mais espaço pra dançar.'],
  sound:['Daqui eu escuto meio diferente. Vou tentar outro canto.','Vou andar um pouco pra encontrar meu lugar no som.'],
  fatigue:['Cansei um pouco. Vou procurar um lugar pra respirar.','Vou diminuir o ritmo um pouco e pegar água.'],
  alcohol:['Bebi um pouco e tô indo mais devagar. Vou procurar um lugar tranquilo.','Hoje vou na calma. Quero sentar um pouco.'],
  sensitive:['Tô meio sensível agora. Vou procurar um canto mais tranquilo.','Preciso de um tempo pra sentir o clima sem tanta coisa ao redor.']
 });
 function checkSaved(a){
  if(!a)return null;
  if(a.v!==1||!Number.isFinite(a.time)||a.time<0||!Array.isArray(a.guests)||a.guests.length>200)throw Error('Memória de humor inválida; perfil preservado.');
  const seen=new Set();
  for(const x of a.guests){
   if(!x||typeof x.id!=='string'||!x.id||x.id.length>120||seen.has(x.id)||!['enjoy','stress','fatigue','arousal','lastSpeak','lastAct','eventAt'].every(k=>Number.isFinite(x[k]))||!Number.isSafeInteger(x.talks)||x.talks<0||typeof x.lastLine!=='string'||x.lastLine.length>200)throw Error('Memória de visitante inválida; perfil preservado.');
   if(!['enjoy','stress','fatigue','arousal'].every(k=>x[k]>=0&&x[k]<=1))throw Error('Estado emocional inválido; perfil preservado.');
   seen.add(x.id);
  }
  return a;
 }
 function create({resume=null}={}){
  const input=checkSaved(resume), mem=new Map();
  let time=input?.time||0, pending=0, context={};
  for(const x of input?.guests||[])mem.set(x.id,{...x});
  const stateFor=id=>{
   let s=mem.get(id);
   if(!s){const t=traits(id);s={id,enjoy:.38+.15*t.energy,stress:.13+.1*t.sensitivity,fatigue:.06+.08*(1-t.energy),arousal:.25+.18*t.energy,lastSpeak:-999,lastAct:-999,eventAt:-999,talks:0,lastLine:'',reason:'',mood:'calma',intent:'stay'};mem.set(id,s);}
   return s;
  };
  function soundFor(p,env,t){
   const f=Array.isArray(env.fields)&&Number.isInteger(p.slot)?env.fields[p.slot]:null;
   if(f&&['sub','mid','high'].every(k=>Number.isFinite(f[k]))){
    const sample=x=>Math.log1p(Math.max(0,x.sub))*t.bass+Math.log1p(Math.max(0,x.mid+.6*x.high))*(1-t.bass);
    const band=Math.round(t.bass*8);
    if(!env.refs.has(band)){
      const samples=(env.available||env.fields.map((_,i)=>i)).map(i=>env.fields[i]).filter(x=>x&&['sub','mid','high'].every(k=>Number.isFinite(x[k])))
         .map(x=>Math.log1p(Math.max(0,x.sub))*band/8+Math.log1p(Math.max(0,x.mid+.6*x.high))*(1-band/8)).sort((a,b)=>a-b);
      env.refs.set(band,samples[Math.floor((samples.length-1)*.75)]||0);
    }
    const reference=env.refs.get(band),raw=sample(f);
    if(reference<.015)return 0.08;
    return clamp(.15+.55*raw/reference);
   }
   // Unknown probe is neutral and marked as an estimate; not a fabricated SPL.
   return env.open?.55:.12;
  }
  // Um índice espacial é reconstruído só uma vez por batida de humor.
  // Cada consulta mantém a mesma vizinhança circular de 2,6 m do modelo original.
  const cellSize=2.6;
  function buildNeighbors(rows){
   const grid=new Map();
   for(const p of rows){
    if(!p?.row||!inside(p)||!Number.isFinite(p.row.x)||!Number.isFinite(p.row.z))continue;
    const key=Math.floor(p.row.x/cellSize)+','+Math.floor(p.row.z/cellSize);
    let cell=grid.get(key);if(!cell)grid.set(key,cell=[]);cell.push(p);
   }
   return grid;
  }
  function nearestCount(p,grid){
   let n=0;const x=p.row.x,z=p.row.z,cx=Math.floor(x/cellSize),cz=Math.floor(z/cellSize);
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const cell=grid.get((cx+dx)+','+(cz+dz));if(!cell)continue;
    for(const q of cell)if(q!==p&&Math.hypot(q.row.x-x,q.row.z-z)<cellSize)n++;
   }
   return n;
  }
  function stepOne(p,grid,env,dt){
   const s=stateFor(p.row.id),t=traits(p.row.id),n=inside(p)?nearestCount(p,grid):0, queuing=queue(p),resting=p.resting===true,movingDance=dance(p)&&!resting;
   s.isResting=resting;
   const crowd=clamp(n/12), sound=clamp(soundFor(p,env,t)+(movingDance&&p.state==='dance'?.096*(env.groove||0):0)), thirst=clamp(p.guest?.thirst??0.24), heat=clamp(((Number.isFinite(env.heat)?env.heat:1)-.65)*t.heat,0,1);
   const covered=!!env.canopy&&Number.isInteger(p.slot)&&!!env.shaded?.(p.row.x,p.row.z);
   const overheated=heat*(covered?.68:1), tooLoud=Math.max(0,sound-(.62+(1-t.sensitivity)*.23));
   const mismatch=Math.abs(crowd-t.crowd), wait=clamp(Math.max(p.wait??0,p.age??0)/35), blackout=!!env.outage&&inside(p);
   if(blackout&&!s.wasOutage){s.stress=clamp(s.stress+.22+.12*t.sensitivity);s.eventAt=time;}
   if(!blackout&&s.wasOutage&&env.open){s.stress=clamp(s.stress-.14);s.enjoy=clamp(s.enjoy+.055);}
   s.wasOutage=blackout;
   const social=n>0?.14*t.social:0;
   const like=env.open?(sound*.58+(1-mismatch)*.18+social):blackout?.10+social:.18;
   s.enjoy=clamp(s.enjoy+(like-s.enjoy)*.022*dt-(queuing?.0017*dt:0));
   s.stress=clamp(s.stress+(.0033*overheated+.007*tooLoud+.0018*Math.max(0,crowd-t.crowd)+.004*wait*(queuing?1:0))*dt-.0028*(env.open?1:.55)*dt);
   // Resistência de cada visitante define ritmo de cansaço. Descansar é uma ação
   // física explícita do adaptador de circulação, não apenas uma fala cosmética.
   const exertion=(.00155+.0012*overheated)*(.72+.56*(1-t.energy));
   s.fatigue=clamp(s.fatigue+(movingDance&&env.open?exertion:resting?-.0054:-.0028)*dt);
   if(resting)s.stress=clamp(s.stress-.0018*dt);
   s.arousal=clamp(s.arousal+((env.open?sound:.18)+(t.effect==='energetic'?.12:t.effect==='drowsy'?-.08:0)-s.arousal)*.027*dt);
   let reason='';
   if(blackout&&time-s.eventAt<35)reason='blackout';
   else if(overheated>.56&&thirst>.45)reason='heat';
   else if(queuing&&wait>.45)reason='queue';
   else if(crowd>Math.max(.45,t.crowd+.22))reason='crowd';
   else if(s.fatigue>.58)reason='fatigue';
   else if(env.open&&inside(p)&&sound<.28)reason='sound';
   else if(t.effect==='alcohol'&&s.fatigue>.32)reason='alcohol';
   else if(t.effect==='sensitive'&&s.stress>.40)reason='sensitive';
   s.reason=reason;
   s.mood=reason==='blackout'&&s.stress>.30?'susto':s.fatigue>.7?'fadiga':
     s.stress>.56?'incomodo':s.enjoy<.23&&s.stress>.34?'tristeza':s.enjoy<.33&&inside(p)?'tedio':
     s.enjoy>.68&&s.arousal>.63?'euforia':s.enjoy>.54?'alegria':'calma';
   // Decisions are hints only; route adapter decides safely when and where to act.
   // Sede crítica também existe em noites frescas; não ignorar o bar.
   // Histerese: o adaptador mantém o descanso por tempo limitado e registra
   // acted(), evitando uma sucessão de ordens conflitantes.
   const needsRest=!resting&&movingDance&&s.fatigue>(.42+.14*t.energy);
   s.intent=(thirst>.68||thirst>.56&&overheated>.38)?'water':s.stress>.74&&s.enjoy<.3?'leave':
     needsRest?'rest':(s.stress>.48||reason==='sound')?'space':'stay';
   return {sound:rounded(sound),heat:rounded(overheated),neighbors:n,thirst:rounded(thirst),estimate:!Array.isArray(env.fields)||!env.fields[p.slot]};
  }
  function step(dt,people,env={}){
   if(!Number.isFinite(dt)||dt<0||dt>.25||!Array.isArray(people)||people.length>200)throw Error('Passo de humor inválido.');
   if(env.paused)return;
   pending+=dt;
   if(pending<1)return;
   const d=Math.min(pending,1.25);pending=0;time+=d;context={...env};
   env={...env,refs:new Map()};
   const alive=new Set(),grid=buildNeighbors(people);
   for(const p of people){if(!p?.row?.id||!Number.isFinite(p.row.x)||!Number.isFinite(p.row.z))continue;alive.add(p.row.id);const s=stateFor(p.row.id);s.signals=stepOne(p,grid,env,d);}
   for(const id of mem.keys())if(!alive.has(id))mem.delete(id);
  }
  function view(id){const s=mem.get(id);if(!s)return null;return {id,mood:s.mood,reason:s.reason,intent:s.intent,enjoy:rounded(s.enjoy),stress:rounded(s.stress),fatigue:rounded(s.fatigue),arousal:rounded(s.arousal),signals:s.signals?{...s.signals}:null};}
  function decision(id){
   const s=mem.get(id);if(!s)return 'stay';
   // Uma pessoa muito sedenta não precisa esperar o cooldown inteiro descansando.
   // A exceção só vale durante o descanso e é consumida ao ir ao bar.
   const urgentWater=s.isResting&&s.intent==='water'&&s.signals?.thirst>=.9&&time-s.lastAct>=6;
   if(time-s.lastAct<62&&!urgentWater)return 'stay';
   return s.intent;
  }
  function acted(id){const s=mem.get(id);if(s)s.lastAct=time;}
  function talk(id){
   const s=mem.get(id);if(!s)return null;
   if(time-s.lastSpeak<8)return {id,text:null,cooldown:true};
   let choices=reasonLines[s.reason]||lines[s.mood]||lines.calma;
   let n=Math.floor(phase(id,s.talks*7+123)*choices.length),line=choices[n];
   if(line===s.lastLine&&choices.length>1)line=choices[(n+1)%choices.length];
   s.lastSpeak=time;s.lastLine=line;s.talks++;
   return {id,text:line,mood:s.mood,reason:s.reason};
  }
  function exportState(){
   return {v:1,time:rounded(time),guests:[...mem.values()].map(({signals,...s})=>({...s,enjoy:rounded(s.enjoy),stress:rounded(s.stress),fatigue:rounded(s.fatigue),arousal:rounded(s.arousal)}))};
  }
  return Object.freeze({step,view,decision,acted,talk,exportState,time:()=>time,traits});
 }
 return Object.freeze({create,traits});
});
