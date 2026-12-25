/* Catalogo jogavel do mod. Precos/cargas/classes abaixo sao BALANCEAMENTO, nao fichas tecnicas. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.PVT_RAVE_CATALOG=factory();
})(globalThis,()=>{
 'use strict';
 const LOGO='pvt_env_brand_plaque', MAX=64, marker='Rave/';
 // Reputation thresholds are permanent stars × 100 + current points.
 // Starter/bridge gear remains below one star. Do not modify ledger prices here.
 const list=[
 ['pulso18','pvt_spk_sub_reflex_18',120,600,1,0,'sub'],
 ['prisma','pvt_spk_top_duas_vias',135,200,1,0,'top'],
 ['fenda','pvt_spk_top_fenda',165,240,1,0,'top'],
 ['monitor','pvt_spk_monitor',105,150,1,0,'monitor'],
 ['scoop','pvt_spk_sub_scoop',275,680,1,41,'sub'],
 ['labirinto','pvt_spk_sub_labirinto',250,470,1,38,'sub'],
 ['cobre','pvt_spk_dueto_cobre',390,295,1,45,'top'],
 ['orbita','pvt_spk_top_tres_vias',1300,450,1,100,'top'],
 ['iris','pvt_spk_coluna_oito',1300,320,1,105,'high'],
 ['abismounico','pvt_spk_sub_garganta_unica',860,670,1,49,'sub'],
 ['abismoduplo','pvt_spk_sub_garganta_dupla',2900,1100,1,130,'sub'],
 ['pulso2','pvt_spk_sub_reflex_duplo',2650,900,1,120,'sub'],
 ['horizonte','pvt_spk_sub_profundo',610,510,1,43,'sub'],
 ['vertice','pvt_spk_sub_vermelho',475,590,1,42,'sub'],
 ['vertice-duplo','pvt_spk_sub_vermelho_duplo',1750,910,2,59,'sub'],
 ['umbra','pvt_spk_original_sub_0',725,545,2,46,'sub'],
 ['estuario','pvt_spk_original_sub_1',2150,865,3,67,'sub'],
 ['dorsal','pvt_spk_original_sub_2',6150,1480,5,310,'sub'],
 ['monolito','pvt_spk_original_sub_3',4850,1300,4,230,'sub'],
 ['continente','pvt_spk_original_sub_4',7500,1620,6,430,'sub'],
 ['erosao','pvt_spk_original_sub_5',3500,1120,4,215,'sub'],
 ['orvalho','pvt_spk_original_grille_2',2800,1025,3,200,'sub'],
 ['prisma-medio','pvt_spk_medio_retangular',260,190,1,23,'mid'],
 ['prisma-agudo','pvt_spk_agudo_retangular',215,115,1,20,'high'],
 ['rubi-medio','pvt_spk_corneta_media',475,265,1,45,'mid'],
 ['rubi-agudo','pvt_spk_corneta_agudo',390,155,1,43,'high'],
 ['rubi-grande','pvt_spk_corneta_grande',950,365,2,62,'mid'],
 ['diamante','pvt_spk_top_diamante',610,330,2,52,'top'],
 ['aresta1','pvt_spk_array_modulo',1550,320,1,110,'array'],
 ['aresta6','pvt_spk_array_seis',6100,650,1,330,'array'],
 // Additional native cabinets. Each has a distinct footprint and band.
 ['malha','pvt_spk_original_grille_0',1180,540,3,75,'sub'],
 ['malha-duplo','pvt_spk_original_grille_1',3180,950,5,155,'sub'],
 ['capsula','pvt_spk_original_sub_7',3950,1090,6,195,'sub'],
 ['asa','pvt_spk_original_sub_6',9200,1690,14,440,'sub'],
 ['ion','pvt_spk_original_horn_3',675,220,2,55,'mid'],
 ['foton','pvt_spk_original_horn_4',590,125,2,52,'high'],
 ['dueto','pvt_spk_original_top_1',1160,245,4,85,'mid'],
 ['anel','pvt_spk_original_horn_7',1080,140,4,87,'high'],
 ['colmeia','pvt_spk_original_top_3',2410,325,6,135,'mid'],
 ['orbital','pvt_spk_original_top_4',4650,470,8,205,'mid'],
 ['satelite','pvt_spk_original_top_5',2610,195,7,178,'high'],
 ['carapaca','pvt_spk_original_top_2',6390,570,13,315,'mid'],
 ['quimera','pvt_spk_original_top_7',4490,275,14,280,'high'],
 ['lunar-lotus','pvt_env_mandala_lunar_lotus',170,0,1,0,'decor'],
 ['lunar-nautilus','pvt_env_mandala_lunar_nautilus',320,0,3,27,'decor'],
 ['lunar-eclipse','pvt_env_mandala_lunar_eclipse',440,0,4,32,'decor']
 ];
 // Effective output units in the game (not electrical watts, RMS or measured dB).
 const output=Object.freeze({
   pulso18:13,labirinto:15,scoop:17,vertice:19,horizonte:20,umbra:22,abismounico:25,malha:24,
   'vertice-duplo':28,estuario:31,pulso2:34,abismoduplo:38,'malha-duplo':40,orvalho:36,
   erosao:44,capsula:46,monolito:52,dorsal:61,continente:72,asa:80,
   monitor:4,prisma:12,fenda:13,cobre:16,diamante:21,orbita:26,aresta1:29,aresta6:62,iris:32,
   'prisma-medio':15,'rubi-medio':18,ion:21,'rubi-grande':25,dueto:28,colmeia:38,orbital:53,carapaca:67,
   'prisma-agudo':16,'rubi-agudo':19,foton:23,anel:32,satelite:51,quimera:68
 });
 const items=Object.freeze(list.map(([sku,key,price,watts,night,rep,role])=>Object.freeze({sku,key,price,watts,night,rep,role,output:output[sku]||0,kind:'unit-'+sku,circuit:role==='sub'?'grave':role==='monitor'?'monitor':role==='decor'?'decor':'tops'})));
 const bySku=new Map(items.map(v=>[v.sku,v])),byKey=new Map(items.map(v=>[v.key,v])),byKind=new Map(items.map(v=>[v.kind,v]));
 const front=['top','array','mid','high','monitor'],sub=['sub'];
 const size=tier=>tier>=4?MAX:tier>=3?52:40;
 const baseVoices=[...front,'sub'], upperVoices=['sub','mid','top','array','high'];
 // One chain per physical point. Keep the R17 cell IDs to preserve receipts,
 // mirrored pairs and saved rigs. New cells are exposed one level at a time.
 const towers=Object.freeze(['baixo','main','ala','uniao','turbo','infra']);
 const stages=Object.freeze([
  {levels:3,height:3.18},{levels:3,height:3.85},{levels:4,height:4.68},
  {levels:5,height:5.68},{levels:6,height:6.65}
 ].map(Object.freeze));
 function rows(k,side,where){
   const result=[];
   for(const key of towers){
     const root=key+'-'+side;
     let parent=root;
     for(let n=2;n<=6;n++){
       const prefix=key==='baixo'&&n<=3?(n===2?'torre-medio':'torre-agudo'):
         key==='uniao'&&n===2?'uniao-alta':key+'-via-'+n;
       const id=prefix+'-'+side,tier=Math.max(key==='infra'?3:key==='turbo'?2:0,n-2>1?n-2:0);
       result.push({id,k,root,level:n,parent,tier,zone:key==='uniao'&&n===2?'join-top':'stack',
         name:n+'ª via · '+where,dx:0,dz:0,w:2.60,d:2.32,h:2.02,roles:upperVoices});
       parent=id;
     }
   }
   return result;
 }
 const bays=Object.freeze([
   ...['e','d'].flatMap((side,i)=>{
    const k=i?1:-1,where=i?'direito':'esquerdo';
    return [
      {id:'main-'+side,name:'PA '+where,k,zone:'main',dx:.78,dz:.62,w:1.92,d:1.96,h:3.0,lift:.72,heading:-k*14,roles:baseVoices},
      {id:'baixo-'+side,name:'Sub '+where,k,zone:'bass',dx:.81,dz:.27,w:2.18,d:2.09,h:1.32,roles:sub},
      {id:'ala-'+side,name:'Reforço '+where,k,zone:'wing',dx:.49,dz:.85,w:1.95,d:1.98,h:2.9,lift:.52,heading:-k*24,roles:baseVoices},
      {id:'uniao-'+side,name:'Base da torre · '+where,k,zone:'join',dx:.73,dz:.57,w:2.28,d:2.10,h:2.02,heading:-k*19,roles:baseVoices},
      {id:'fill-'+side,name:'Delay '+where,k,zone:'fill',dx:.48,dz:.46,w:1.81,d:1.93,h:2.93,lift:.86,heading:-k*136,roles:front,tier:2},
      {id:'infra-'+side,name:'Sub lateral '+where,k,zone:'infra',dx:.54,dz:.36,w:2.14,d:2.09,h:1.43,roles:sub,tier:3},
      {id:'turbo-'+side,name:'Sub de terreno '+where,k,zone:'heavy',dx:.48,dz:.31,w:2.60,d:2.32,h:2.02,roles:sub,tier:2},
      ...rows(k,side,where)
    ];
   }),
   // Preserve the R30 IDs for left-hand units, including receipts and pose offsets.
   ...[-1,1].flatMap(k=>{
     const right=k>0,side=right?'direito':'esquerdo';
     return [
       {id:right?'booth-d':'booth',k,name:'Retorno '+side,zone:'booth',dx:.05,dz:.05,w:1.32,d:1.36,h:.84,lift:.8,heading:-144*k,roles:['monitor']},
       {id:right?'decor-d':'decor-e',k,name:'Proscênio '+side,zone:'decor',dx:.05,dz:.05,w:1.26,d:1.26,h:1.26,scale:.30,lift:.8,heading:-155*k,roles:['decor','monitor']}
     ];
   })
 ].map(v=>Object.freeze({...v,roles:Object.freeze(v.roles)})));
 const bv=new Map(bays.map(v=>[v.id,v]));
 const above=new Map(bays.filter(b=>b.parent).map(b=>[b.parent,b]));
 const rootOf=id=>bv.get(id)?.root||id;
 const chain=id=>{const r=[rootOf(id)];while(above.has(r.at(-1)))r.push(above.get(r.at(-1)).id);return r;};
 const clone=o=>JSON.parse(JSON.stringify(o));
 const finite=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 const asset=(items,key)=>items?.get?.(key);
 const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const error=s=>{throw Error(s)};
 const ordered=['grave','tops','monitor'];
 const unitsId=(sku,nonce)=>'unit:'+sku+':'+nonce;
 const token=/^unit:[a-z0-9-]+:[a-z0-9]{8,28}$/;
 function purchases(receipts){
  const refunds=new Set(receipts.filter(r=>r.type==='refund'&&byKind.has(r.kind)).map(r=>r.kind+':'+r.id));
  const result=['e','d'].map(s=>({...bySku.get('prisma'),id:unitsId('prisma','original'+s),paid:0,starter:true}));
  const seen=new Set(result.map(u=>u.id));
  for(const r of receipts){
   const p=byKind.get(r.kind);
   if(!p||r.type!=='charge'||refunds.has(r.kind+':'+r.id))continue;
   if(!token.test(r.id)||!r.id.startsWith('unit:'+p.sku+':')||seen.has(r.id)||-r.amount!==p.price)
    error('Recibo de unidade invalido; campanha preservada.');
   seen.add(r.id); result.push({...p,id:r.id,paid:-r.amount});
  }
  if(result.length>MAX)error('Limite de unidades do deposito.');
  return result;
 }
 function inspect(receipts,state,issued){
  if(issued!==undefined&&(!Object.isFrozen(issued)||issued?.stamp?.contract!=="PVT_FRONTIER_GRANTS/1"||
    !Object.isFrozen(issued.own)||!Array.isArray(issued.own)||issued.own.length!==issued.stamp.baseCount+issued.stamp.grants.length||
    issued.own.length>issued.stamp.capacity||new Set(issued.own.map(r=>r.id)).size!==issued.own.length))error("Acervo projetado inválido.");
  const own=issued===undefined?purchases(receipts):issued.own,ids=new Set(own.map(r=>r.id));
  if(state===undefined)state={v:1,placed:Object.fromEntries(own.slice(0,2).map((u,i)=>
    [u.id,{bay:i?'main-d':'main-e',dx:0,dz:0,turn:0,on:true}])),off:{}};
  if(state?.v!==1||!state.placed||Array.isArray(state.placed)||typeof state.placed!=='object'||
   !state.off||Array.isArray(state.off)||typeof state.off!=='object')error('Estado da oficina invalido.');
  const used=new Set(),placed={},off={};
  for(const [id,v] of Object.entries(state.placed)){
   const b=bv.get(v?.bay),unit=own.find(o=>o.id===id);
   if(!ids.has(id)||!b?.roles.includes(unit?.role)||used.has(v.bay)||!int(v.dx,-100,100)||
    !int(v.dz,-100,100)||!int(v.turn,-180,180)||typeof v.on!=='boolean')error('Montagem fora do deposito/encaixe.');
   if(v.gain!==undefined&&!int(v.gain,30,100))error('Nível da via fora do intervalo permitido.');
   used.add(v.bay);placed[id]={bay:v.bay,dx:v.dx,dz:v.dz,turn:v.turn,on:v.on,...(v.gain?{gain:v.gain}:{})};
  }
  for(const [c,value] of Object.entries(state.off)){
   if(!ordered.includes(c)||value!==true)error('Circuito da oficina invalido.');
   off[c]=true;
  }
  return {own,state:{v:1,placed,off}};
 }
 function boundsFor(dim,pose){
  const w=dim[0]*pose.scale,d=dim[2]*pose.scale,cs=Math.abs(Math.cos(pose.heading)),sn=Math.abs(Math.sin(pose.heading));
  return [w*cs+d*sn,dim[1]*pose.scale,d*cs+w*sn];
 }
 // A purchased sculpture keeps its SKU, serial, value and unlocks. Only the rendered model varies.
 const forms=Object.freeze({
   'lunar-lotus':Object.freeze(['lotus','micelio','no']),
   'lunar-nautilus':Object.freeze(['nautilus','armilar','ampulheta']),
   'lunar-eclipse':Object.freeze(['eclipse','helice','portal'])
 });
 const lunarKey=id=>'pvt_env_mandala_lunar_'+id;
 function display(unit,state){
   const id=unit?.id&&state?.forms?.[unit.id];
   if(!id)return unit;
   if(!forms[unit.sku]?.includes(id))error('Forma incompatível com a escultura.');
   return {...unit,key:lunarKey(id)};
 }
 const mountScale=(b,u)=>u?.role==='monitor'?1:u?.key===lunarKey('portal')?.26:b.scale||1;
 function canFit(unit,v,lib){
   if(!unit||!v||!bv.has(v.bay))return false;
   const b=bv.get(v.bay),spec=asset(lib,unit.key);
   if(!spec||!Array.isArray(spec.bounds)||spec.bounds.length!==2||!b.roles.includes(unit.role)||
      !int(v.dx,-100,100)||!int(v.dz,-100,100)||!int(v.turn,-180,180))return false;
   if(unit.role==='decor'?spec.kind!=null:!Array.isArray(spec.mouths)||!spec.mouths.length)return false;
   const pose={heading:((b.heading||0)+v.turn)*Math.PI/180,scale:mountScale(b,unit)},dim=spec.bounds[1].map((n,i)=>n-spec.bounds[0][i]);
   const [w,y,d]=boundsFor(dim,pose);
   return [w,y,d].every(n=>finite(n,.02,20))&&w+.001<=b.w&&d+.001<=b.d&&y<=b.h&&(!b.parent||v.dx===0&&v.dz===0&&Math.abs(v.turn)<=10);
 }
 function keys(own,state){
  const counts=new Map(),keys=[];
  for(const unit of own){
   const v=state.placed[unit.id];
   if(!v?.on||!unit.watts||state.off[unit.circuit])continue;
   const i=counts.get(unit.sku)||0;
   counts.set(unit.sku,i+1);keys.push('equip:'+unit.sku+':'+i);
  }
  return keys;
 }
 const watts=Object.freeze(Object.fromEntries(items.flatMap(v=>Array.from({length:MAX},(_,i)=>['equip:'+v.sku+':'+i,v.watts]))));
 const power=(own,state)=>keys(own,state).reduce((n,k)=>n+watts[k],0);
 function strip(profile){
  const out=clone(profile);
  out.added=out.added.filter(row=>{
    if(!out.patches[row.id]?.customName?.startsWith(marker))return true;
    delete out.patches[row.id];return false;
  });
  return out;
 }
 const category=entry=>entry.kind==='sub'?'Subgraves':entry.kind==='array'?'Arrays':entry.kind==='top'?'Caixas e retornos':/^pvt_stage_|^pvt_spk_scar_layout_|^pvt_spk_original_deck/.test(entry.key)?'Palcos':/^pvt_art_/.test(entry.key)?'Arte de palco':/^pvt_tendas_/.test(entry.key)?'Tendas':'Decoração e estrutura';
 function cards(lib,other=[]){
  const by=new Map([...lib.entries,...other].map(e=>[e.key,e]));
  return [...by.values()].map(e=>({key:e.key,name:e.name||e.key,family:e.family||'',category:category(e),unit:byKey.get(e.key),e}));
 }
 return Object.freeze({MAX,size,LOGO,marker,items,bays,bv,above,rootOf,chain,stages,bySku,byKind,byKey,watts,unitsId,purchases,inspect,power,keys,canFit,mountScale,forms,lunarKey,display,strip,cards,category,ordered});
});
