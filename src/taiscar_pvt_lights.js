/* PVT-only fixture positions and moving laser impact lights. Values are linear RGB approximations. */
(function(root){'use strict';let active=false,grounds=null;const fixtures=[],hits=new Map();for(const x of [-30,-8,14,34])for(const z of [-31,-9])fixtures.push({id:'uv-main-'+x+'-'+z,stage:'main',x,z,height:z===-31?7.5:6.0,type:z===-31?'panel':'tube',radius:24});for(const[x,z,type]of[[16,17,'panel'],[8,16,'tube'],[26,16,'tube'],[17,5,'panel']])fixtures.push({id:'uv-secondary-'+x+'-'+z,stage:'secondary',x,z,height:type==='panel'?6.8:5.1,type,radius:16});
 if(root.PVT_MAPS?.large())fixtures.length=0;
 function setActive(value){active=!!value;revision++;if(!active){hits.clear();grounds=null;}}
 function beam(slot,stage,start,end,color,ray=0,style="fan",options=null){const key=slot+":"+ray;if(!active)return;const power=options?.power??root.TAISKAR_PVT_VJ?.lighting(stage)?.lasers??0;if(power<.001){hits.delete(key);revision++;return;}revision++;hits.set(key,{stage,start,end,color,style,power,fixtureId:options?.fixtureId||null,normal:Array.isArray(options?.normal)&&options.normal.length===3&&options.normal.every(Number.isFinite)?options.normal:null});}
 // A byte texture stores all lights; a world-space grid lists only lights touching each cell.
 // No float-texture extension and no per-model nearest-light truncation (the floor is one model).
 const CAPACITY=240,GRID=32,BOUND=root.PVT_MAPS?.half()||128,CELL=2*BOUND/GRID,DATA_WIDTH=1024,GRID_WIDTH=61;
 let revision=0,cached=null,recordCache=null,recordRevision=-1;const textureData=new Uint8Array(DATA_WIDTH*4),textureGrid=new Uint8Array(GRID_WIDTH*GRID*GRID*4);
 function records(){if(recordRevision===revision&&recordCache)return recordCache;const all=[];if(!active)return all;
   for(const f of fixtures){const v=root.TAISKAR_PVT_VJ?.lighting(f.stage),uv=v?.uv??.7,pulse=(v?.lights||0)*(.55+.45*Math.sin((v?.phase||0)*(.125+(v?.lightVariety??.5)*.375)+f.x*.04+f.z*.07)**2);
     all.push({uv:true,position:[f.x,(grounds?.(f.x,f.z)||0)+f.height,f.z],radius:f.radius,color:root.PVT_LIGHT_SHOW?.fixtureColor(f.id)||[.24+pulse*.10,.035+pulse*.12,.85],power:(v?.lightProgram?uv*3.0+(v?.lights||0)*1.4:uv*(3.0+pulse*1.4))*(root.PVT_LIGHT_SHOW?.lightFactor(f.id)??1)});}
   for(const b of hits.values()){const v=root.TAISKAR_PVT_VJ?.lighting(b.stage),source=b.fixtureId?.startsWith('rig-')?(b.power||0):v?.lasers||0,amount=b.power??source,factor=source>0?amount/source:0;
     all.push({position:b.normal?b.end.map((v,k)=>v+b.normal[k]*.16):[b.end[0],b.end[1]+.32,b.end[2]],radius:3.4+amount*1.4,color:b.color,power:(.8+source*2.5)*factor});}
   all.push(...(root.PVT_SHOW_RIG?.lights(grounds)||[]));const accents=root.PVT_CROWD?.effectLights?.()||[];all.push(...accents.slice(0,Math.max(0,CAPACITY-all.length)));recordRevision=revision;recordCache=all;return all;
 }
 function pack(limit=16,origin=[0,0,0]){const all=records(),p=new Float32Array(Math.max(1,limit)*4),c=new Float32Array(p.length);
   const selected=all.map((l,j)=>({l,j,d:l.power>0?Math.hypot(...l.position.map((v,k)=>v-(origin[k]||0))):Infinity})).sort((a,b)=>a.d-b.d).slice(0,limit);
   selected.forEach(({l},i)=>{p.set([...l.position,l.radius],i*4);c.set([...l.color,l.power],i*4);});return{active:active?1:0,positions:p,colors:c};
 }
 const byte=(v,max)=>Math.round(Math.min(1,Math.max(0,v/max))*255);
 function texturePack(){if(cached?.revision===revision)return cached;
   const all=records();if(all.length>CAPACITY)throw Error('PVT lighting capacity exceeded');
   const data=textureData,grid=textureGrid;data.fill(0);grid.fill(0);
   all.forEach((l,index)=>{const o=index*12;
     for(let k=0;k<3;k++){const q=Math.round(Math.max(0,Math.min(1,(l.position[k]+BOUND)/(BOUND*2)))*65535);data[o+k*2]=q&255;data[o+k*2+1]=q>>>8;}
     data[o+6]=byte(l.radius,64);data[o+7]=byte(l.power,16);l.color.forEach((v,k)=>data[o+8+k]=byte(v,1));data[o+11]=l.uv?255:0;
     if(l.power<=0)return;
     const x0=Math.max(0,Math.floor((l.position[0]-l.radius+BOUND)/CELL)),x1=Math.min(GRID-1,Math.floor((l.position[0]+l.radius+BOUND)/CELL));
     const z0=Math.max(0,Math.floor((l.position[2]-l.radius+BOUND)/CELL)),z1=Math.min(GRID-1,Math.floor((l.position[2]+l.radius+BOUND)/CELL));
     for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const row=(z*GRID+x)*GRID_WIDTH*4,n=grid[row];grid[row+4+n]=index+1;grid[row]=n+1;}
   });
   const limit=root.PVT_GRAPHICS?.profile().lights||240;
   for(let cell=0;cell<GRID*GRID;cell++){const row=cell*GRID_WIDTH*4,count=grid[row];if(count<=limit)continue;const x=(cell%GRID)*CELL-BOUND+CELL/2,z=Math.floor(cell/GRID)*CELL-BOUND+CELL/2,y=(grounds?.(x,z)||0)+1.2,score=id=>{const l=all[id-1],d=Math.hypot(l.position[0]-x,l.position[1]-y,l.position[2]-z);return l.power*Math.max(...l.color)*Math.max(0,1-d/l.radius)**2;},ids=Array.from(grid.subarray(row+4,row+4+count));const ranked=ids.map(id=>({id,score:score(id)}));ranked.sort((a,b)=>b.score-a.score);grid.set(ranked.map(v=>v.id),row+4);}
   cached={bound:BOUND,cellSize:CELL,revision,active:active?1:0,data,grid,count:all.length,dataWidth:DATA_WIDTH,gridWidth:GRID_WIDTH,gridHeight:GRID*GRID};return cached;
 }
 // Keep invisible UV light anchors; fixture meshes are intentionally hidden.
 function draw(api,ground){if(active){grounds=ground;revision++;}}
 root.TAISKAR_PVT_LIGHTS=Object.freeze({setActive,beam,pack,texturePack,draw,records,invalidate:()=>{revision++;},beginBeams:()=>{hits.clear();revision++;},beams:()=>active?[...hits.values()]:[],fixtures,snapshot:()=>({active,uvFixtures:fixtures.length,fixtureMeshes:false,laserBeams:hits.size,laserImpactLights:hits.size,shaderLights:CAPACITY,lightTransport:"byte-texture-spatial-grid",shadowMaps:false})});
})(globalThis);
