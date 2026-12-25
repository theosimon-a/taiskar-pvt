/* Metadata for the existing save/reservation. This module has no storage or writer. */
(function(root){
 'use strict';
 const CONTRACT='PVT_RAVE_PLAY_MODE/1',ORIGIN='map-rave-primeira-noite';
 const fail=()=>{throw Error('Modo ou mapa da partida não pôde ser conferido. A gravação foi preservada.');};
 const worlds=()=>root.PVT_RAVE_STANDARD_WORLDS;
 const label=Object.freeze({career:'Carreira',sandbox:'Sandbox'});
 function read(v){
   if(v===undefined)return null;
   if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==3||
      !Object.hasOwn(v,'mode')||!Object.hasOwn(v,'mapId')||!Object.hasOwn(v,'contract')||
      v.contract!==CONTRACT||!Object.hasOwn(label,v.mode)||!worlds()?.byId(v.mapId)||v.mode==='sandbox'&&v.mapId!==ORIGIN)fail();
   return Object.freeze({contract:CONTRACT,mode:v.mode,mapId:v.mapId});
 }
 const make=(mode,mapId)=>read({contract:CONTRACT,mode,mapId});
 const of=p=>read(p?.campaign?.play);
 const same=(a,b)=>a===b||!!a&&!!b&&a.contract===b.contract&&a.mode===b.mode&&a.mapId===b.mapId;
 function request(s){
   if(s==='career')return make('career',ORIGIN);
   if(typeof s==='string'&&s.startsWith('sandbox:'))return make('sandbox',s.slice(8));
   return fail();
 }
 function reboot(play){
   return play?play.mode==='career'?make('career',ORIGIN):read(play):undefined;
 }
 // Damaged raw bytes may use the existing same-slot backup. If the primary
 // identity is still readable, a backup may not change its mode or map.
 function matchesBackup(primary,backup){
   try{return !primary?.campaign||same(of(primary),of(backup));}catch{return false;}
 }
 root.PVT_RAVE_PLAY_MODES=Object.freeze({ORIGIN,label,read,make,of,same,request,reboot,matchesBackup});
})(globalThis);
