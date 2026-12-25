'use strict';
/* Only the Rave server imports this adapter. Keep the template id for old slots.
 * All LOD 0 vertices, heights used by physics and UVs share a 1.25 m grid.
 * The outer rings extend the ridges and seabed far past the camera limits. */
const fs=require('node:fs'),path=require('node:path');
const L=require('../native/pvt_rave_litoral.js');
const {extent:H,step,ease,mix,depth}=L, N=H*2/step+1;
const to64=arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength).toString('base64');
function datum(dir){
  const data=fs.readFileSync(path.join(dir,'src/pvt_starter_terrain.js'),'utf8');
  const raw=JSON.parse(data.slice(data.indexOf('{"bosque-aurora"'),data.lastIndexOf('}')+1))['bosque-aurora'];
  if(!raw||raw.N!==257||raw.visualHalf*2/(raw.N-1)!==step)throw Error('Grade de origem da clareira incompatível.');
  const source=new Float32Array(Uint8Array.from(Buffer.from(raw.heights,'base64')).buffer);
  if(source.length!==raw.N**2)throw Error('Relevo de origem incompleto.');
  return {raw,sample:(x,z)=>source[Math.round((z+raw.visualHalf)/step)*raw.N+Math.round((x+raw.visualHalf)/step)]};
}
const hill=(x,z,u,v,w,d)=>Math.exp(-(((x-u)/w)**2+((z-v)/d)**2));
// The full Vale can be built on from edge to edge. Grade the entire future
// parcel, not just installed pads, so expansions never move existing scenery.
// The datum is shared by authored PA, stage, crew and walkable structures.
// Two extra vertex rows keep triangle normals level up to the final fence.
const vale=require('../native/pvt_rave_workshop.js').plots.at(-1);
const datumY=2.3,skirt=2*step;
function grade(x,z,height){
  if(x<vale.left-25||x>vale.right+36||z<vale.back-46||z>44)return height;
  const dx=Math.max(0,(vale.left-skirt-x)/21,(x-vale.right-skirt)/32);
  const south=mix(2,10,ease(-92.5,-80,x));
  const dz=Math.max(0,(vale.back-skirt-z)/43,(z-vale.front-skirt)/south);
  // The backstage yard ends before the marked parking bays. Continue the
  // level access lane below the portaria and under all depot positions.
  const laneX=Math.max(0,(-83.75-x)/5.8,(x+52.5)/8);
  const laneZ=Math.max(0,(12-z)/9,(z-33.75)/9);
  const t=Math.min(Math.hypot(dx,dz),Math.hypot(laneX,laneZ));
  return t<=0?datumY:t>=1?height:mix(datumY,height,ease(0,1,t));
}
function landscape(x,z,sample){
  return grade(x,z,original(x,z,sample));
}
function original(x,z,sample){
  const reserve=L.reserve(x,z);
  if(reserve<=1.4)return sample(x,z);
  const c=depth(x,z);
  const ridges=1.04*Math.sin(.081*x+.074*z)+.87*Math.cos(.114*z-.061*x)+.47*Math.sin(.189*x-.112*z);
  let h=3.8+ridges+.29*Math.sin(.258*x+.133*z)+.15*Math.cos(.313*z-.097*x);
  h+=hill(x,z,21,-29,27,36)*19+hill(x,z,55,-55,26,21)*10+hill(x,z,-72,-73,40,24)*14
      +hill(x,z,114,11,31,23)*10+hill(x,z,-19,111,41,23)*6.8+hill(x,z,-129,54,15,35)*6.5;
  h=mix(h,L.hills(x,z),ease(94,185,Math.max(Math.abs(x),Math.abs(z))));
  // Wide road cuts have cambered verges and a continuous low gradient.
  const hw=L.near(L.road,x,z),lane=L.near(L.dirt,x,z);
  const level=L.level(x,z);
  h=mix(h,level+.08*Math.cos(Math.min(4.2,hw)*.54),1-ease(5,16,hw));
  h=mix(h,mix(1.87,level,ease(43,90,z))+.05*Math.cos(lane*.53),1-ease(3.7,10,lane));
  const field=L.rect(x,z,L.park);
  h=mix(h,2.04-.013*(z-30)-.003*(x+105),1-ease(0,5.6,field));
  const village=Math.max(30-x,x-103,34-z,z-95);
  h=mix(h,2.76,1-ease(0,15,village));
  // Coastal scrub gives way to a narrow foredune and a sloping tidal flat.
  const t=(x-z)*Math.SQRT1_2;
  const dune=(.56+.28*Math.sin(t*.28)+.19*Math.cos(t*.49+c*.39))*ease(-28,-17,c)*(1-ease(-16,-9,c));
  const sand=mix(2.76,1.08,ease(-29,-10,c))+dune;
  h=mix(h,sand,ease(-42,-27,c));
  h=mix(h,Math.max(-5,-c*.11),ease(-11,-6,c));
  if(reserve<9)h=mix(sample(x,z),h,ease(1.4,9,reserve));
  return h;
}
function prepare(dir){
  const {raw,sample}=datum(dir),h=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)h[j*N+i]=landscape(i*step-H,j*step-H,sample);
  if(!h.every(Number.isFinite))throw Error('Altura inválida no litoral.');
  const region={...raw,N,visualHalf:H,heights:to64(h),roads:L.routes.map(r=>r.nodes),
    centers:[[-59,1],[65,64]],spawn:{x:-61.54,z:26.36},region:'litoral-r27',heightRange:[-5,96]};
  const index=Buffer.from('/* Primeira Noite · Litoral */\nglobalThis.PVT_AUTHORED_WORLD_INDEX=Object.freeze('+
    JSON.stringify({'bosque-aurora':region})+');\n');
  let mesh;
  return {index,mapSize:L.mapSize,model:()=>mesh??=encode(h)};
}
function encode(h){
  const primitives=[],m=64,M=m+1;
  const ip=new Uint16Array(m*m*6);
  for(let j=0,p=0;j<m;j++)for(let i=0;i<m;i++,p+=6){const a=j*M+i;ip.set([a,a+M,a+1,a+1,a+M,a+M+1],p);}
  const indices=to64(ip);
  const primitive=(p,n,uv,i=indices,indexCount=ip.length)=>primitives.push({p:to64(p),n:to64(n),uv:to64(uv),i,count:p.length/3,indexCount,
    texture:'art/pvt-surfaces-v1/worlds/litoral-r27.png',
    surface:{roughness:.92,bump:.48,packed:'art/pvt-surfaces-v1/worlds/litoral-r27-nrao.png',detail:'art/pvt-surfaces-v1/worlds/bosque-aurora-detail.png'}});
  for(let iz=0;iz<N-1;iz+=m)for(let ix=0;ix<N-1;ix+=m){
    const p=new Float32Array(M*M*3),n=new Float32Array(p.length),uv=new Float32Array(M*M*2);
    for(let z=iz,k=0;z<=iz+m;z++)for(let x=ix;x<=ix+m;x++,k++){
      const a=z*N+x,X=h[x?a-1:a]-h[x<N-1?a+1:a],Z=h[z?a-N:a]-h[z<N-1?a+N:a],Y=step*2,d=Math.hypot(X,Y,Z);
      p.set([x*step-H,h[a],z*step-H],k*3);n.set([X/d,Y/d,Z/d],k*3);uv.set([L.uv(x*step-H),L.uv(z*step-H)],k*2);
    }
    primitive(p,n,uv);
  }
  // Keep identical samples along the join. The extra horizon has no playable surface.
  const rings=[H,202,204,206,209,212,215,218,221,224,228,232,236,240,245,250,256,262,269,276,284,292,301,
    310,320,331,343,356,370,386,404,424,448,478,514,560,623,710,850,1030,1240,1460];
  for(let side=0;side<4;side++){
    const p=new Float32Array(N*rings.length*3),n=new Float32Array(p.length),uv=new Float32Array(N*rings.length*2);
    const tris=new Uint16Array((N-1)*(rings.length-1)*6);
    for(let j=0,k=0,t=0;j<rings.length;j++)for(let i=0;i<N;i++,k++){
      const s=i*step-H,d=rings[j],l=s*d/H;
      const [x,z]=[[l,-d],[d,l],[-l,d],[-d,-l]][side];
      const y=j?L.distant(x,z):h[Math.round((z+H)/step)*N+Math.round((x+H)/step)];
      p.set([x,y,z],k*3);n.set([0,1,0],k*3);uv.set([L.uv(x),L.uv(z)],k*2);
      if(i<N-1&&j<rings.length-1){tris.set([k,k+1,k+N,k+N,k+1,k+N+1],t);t+=6;}
    }
    for(let j=0;j<rings.length;j++)for(let i=0;i<N;i++){
      const k=(j*N+i)*3,a=i?k-3:k,b=i<N-1?k+3:k,c=j?k-N*3:k,d=j<rings.length-1?k+N*3:k;
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[d]-p[c],v=p[d+1]-p[c+1],w=p[d+2]-p[c+2];
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,len=Math.hypot(nx,ny,nz)||1;
      n.set([nx/len,ny/len,nz/len],k);
    }
    primitive(p,n,uv,to64(tris),tris.length);
  }
  return Buffer.from(JSON.stringify({key:'pvt_world_bosque_aurora',static:true,repeatTextures:false,
    source:'SCAR · Primeira Noite · Litoral R30',primitives}));
}
module.exports={prepare,datum,landscape,grade};
