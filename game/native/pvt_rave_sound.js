/* Taiskar PVT V0.9: no sound effects assets are distributed.
 * The optional foley interface remains intact; user-provided track decks are independent. */
(function(root){
  'use strict';
  if(typeof module==='object'&&module.exports){module.exports=Object.freeze({});return;}
  const noop=()=>{};
  root.PVT_RAVE_SOUND=Object.freeze({play:noop,walk:noop,unlock:noop,local:noop,set:noop,get volume(){return 0;},
    status:()=>({enabled:false,volume:0,decoded:0,played:{}})});
})(globalThis);
