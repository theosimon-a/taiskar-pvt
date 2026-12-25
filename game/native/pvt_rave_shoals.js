/* Decorative coastal fauna: local schools share a heading; the stretches between them stay quiet. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PVT_RAVE_SHOALS=api;
})(globalThis,()=>{
 'use strict';
 const keys=Object.freeze(['pvt_npc_catalog_29','pvt_npc_catalog_30','pvt_npc_catalog_31']);
 const schools=[
   // shore tangent, offshore distance, species, count, depth fraction, swim phase
   [-62,13,0,4,.42,1.16],[-4,9.4,0,4,.50,4.3],[31,23,1,3,.57,2.18],[71,16,1,3,.44,5.82]
 ];
 const dens=[[-40,9.2,.35],[13,15,.43],[53,11.5,.38]];
 function pages(entries){
   if(entries.length!==3||entries.some(e=>!e?.atlas))return [];
   // Embed exact original directions/poses for grey mullet + octopus in one
   // half-resolution sheet. The town, staff and mythology page IDs do not move.
   const [a,b,o]=entries.map(e=>e.atlas);
   function frame(sprite,dx){return {aspect:sprite.aspect,rects:sprite.rects.map(([x,y,w,h])=>[dx+x*.5,.25+y*.5,w*.5,h*.5])};}
   const fish=frame(a,0),octopus=frame(o,.5);
   return [{name:'litoral-fauna',texture:'/__rave-town/fauna-litoral.png',width:1024,height:1024,maxTextureSize:1024,
     ...fish,frames:{polvo:octopus}}, {...b,maxTextureSize:1024}];
 }
 function create(region,offset){
   if(!region?.beach||!Number.isInteger(offset)||offset<0)return [];
   const rows=[],rng=region.random(673091),sea=region.sea;
   const make=(id,role,x,y,z,h,slot,phase,rate)=>({id,role,order:936+rows.length,atlas:offset+slot,
     x,y,z,homeX:x,homeY:y,homeZ:z,height:h,heading:phase,rate,phase,energy:.62,shadow:false,
     light:[.33,.40,.47],target:[.33,.40,.47],aquatic:true});
   for(const [s,[t,d,slot,count,fraction,phase]] of schools.entries()){
     const start=rng()*Math.PI*2,phaseSpeed=.21+.044*s;
     for(let i=0;i<count;i++){
       // Golden angle within a loose oval, not columns. Shared phase and speed
       // keep the shoal together rather than crossing or swimming in lockstep.
       const angle=start+i*2.399963+(rng()-.5)*.32,r=Math.sqrt((i+.35)/count);
       const [x,z]=region.beach(t+Math.cos(angle)*r*3.4,d+Math.sin(angle)*r*1.85);
       const bed=region.distant(x,z),h=(slot?.285:.221)+rng()*.055;
       const y=Math.max(bed+.15,Math.min(sea-h-.15,sea-(sea-bed)*fraction-h*.4+(rng()-.5)*.11));
       const n=make('shoal:'+s+':'+i,'fish',x,y,z,h,slot,phase+(rng()-.5)*.39,2.65+rng()*1.4);
       n.school=s;n.swim={rx:1+.13*s+rng()*.25,rz:.54+rng()*.26,speed:phaseSpeed,lift:.025+rng()*.029};
       rows.push(n);
     }
   }
   for(const [i,[t,d,h]] of dens.entries()){
     const [x,z]=region.beach(t,d),bed=region.distant(x,z);
     const n=make('den:polvo:'+i,'octopus',x,bed+.025,z,h,0,.65+i*2.28,.77+i*.13);
     n.frameSet='polvo';rows.push(n); // benthic: slight pose changes, never a pelagic fish orbit
   }
   return rows;
 }
 return Object.freeze({keys,create,pages});
});
