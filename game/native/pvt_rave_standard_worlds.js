/* Quatro regiões da campanha. O endereço seleciona o ambiente. Só a trava e o histórico autorizam a abertura. */
(function(root){
 'use strict';
 const stages=[
  ['map-rave-primeira-noite','bosque-aurora','Primeira Noite','Litoral','Vila do Litoral',false,'r30'],
  ['map-rave-sol-de-quina','chapada-fio-baio','Sol de Quina','Cerrado','Vila da Dobra Oca',false,'r30-sol-1'],
  ['map-rave-osso-de-luz','mesa-do-veio-cego','Osso de Luz','Caatinga','Baixio dos Três Lastros',false,'r30-osso-1'],
  ['map-rave-rente-ao-vento','campo-da-dobra-longa','Rente ao Vento','Pampa','Vila do Arame Surdo',true,'r30-rente-1']
 ];
 const rows=Object.freeze(stages.map(([mapId,templateId,name,biome,city,final,revision],i)=>{
   const entry=i?Object.freeze({contract:'PVT_FRONTIER_MAP/1',from:stages[i-1][0],mapId,templateId,revision,profileVersion:1}):null;
   return Object.freeze({i,mapId,templateId,name,biome,city,final,entry});
 }));
 const byId=id=>rows.find(r=>r.mapId===id);
 // Release switch: preserve the full campaign definition and its existing saves.
 const suspended=new Set(rows.slice(1).map(row=>row.mapId));
 const isSuspended=id=>suspended.has(id);
 const api={rows,byId,isSuspended,definition:Object.freeze({contract:'PVT_CAMPAIGN_STANDARD/1',maps:rows})};
 if(typeof module==='object'&&module.exports){module.exports=Object.freeze(api);return;}
 const q=new URLSearchParams(root.location.search),row=byId(q.get('map'));
 if(row&&isSuspended(row.mapId))throw Error('Este mapa está temporariamente suspenso. Sua partida foi preservada.');
 const active=row?.entry&&row.templateId===q.get('template')?row:null;
 root.PVT_RAVE_STANDARD_WORLDS=Object.freeze({...api,active});
 if(!active)return;
 if(!/^rave:[a-f0-9]{16}$/.test(q.get('raveSlot')||'')||q.has('menu')||q.has('recuperar')||q.has('festivalRun')||
   !['','rave'].includes(q.get('mode')||'')||['map','template','raveSlot','mode'].some(k=>q.getAll(k).length>1))
   throw Error('Abra a etapa pela lista de partidas da campanha.');
 const {mapId:id,templateId:template,name,biome}=row,initial=Object.freeze({id,name,template});
 const validMeta=m=>m?.id===id&&m.template===template&&typeof m.name==='string'&&!!m.name.trim()&&m.name.length<=60;
 root.PVT_DEVELOPMENT=Object.freeze({...root.PVT_DEVELOPMENT,initial,template,validMeta,mapIdPattern:Object.freeze({test:n=>n===id})});
 const origin=root.PVT_MAP_TEMPLATES_CATALOG.world(rows[0].templateId);
 const half=row.i===2?176:136,key='pvt_world_'+template.replaceAll('-','_');
 let mesh;
 const stage=()=>root.PVT_RAVE_STANDARD_MAPS?.stage;
 const world=Object.freeze({id:template,name,biome,key,region:id,half,width:half*2,visualHalf:half,relief:30,
   heightRange:[-4,28],skyKey:origin?.skyKey,skyCameraCentered:origin?.skyCameraCentered,
   spawn:Object.freeze({x:-61.54,y:2.3,z:26.36}),centers:[[-59,1]],props:[],skyObjects:[],
   height:(x,z)=>stage()?.model.floor(x,z)??2.3,roadDistance:(x,z)=>stage()?.roadDistance(x,z)??Infinity,
   get roads(){return stage()?.lines||[];},
   get mesh(){
     const a=stage();if(!a||a.entry.mapId!==id)throw Error('O terreno da campanha não foi carregado.');
     if(!mesh)mesh=URL.createObjectURL(new Blob([JSON.stringify(a.terrain(key))],{type:'application/json'}));
     return mesh;
   }
 });
 root.PVT_MAP_TEMPLATES_CATALOG=Object.freeze({entries:Object.freeze([world]),world:k=>k===template?world:null,has:k=>k===template});
})(globalThis);
