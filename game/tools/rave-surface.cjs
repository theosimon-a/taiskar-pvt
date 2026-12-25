'use strict';
/* Optional offline bake. Run node tools/rave-surface.cjs <destination> after
 * changing the survey. The running game only serves the finished material. */
const L=require('../native/pvt_rave_litoral.js'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {clamp,ease,mix}=L;
function png(w,h,c,data){
  const num=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
  const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i;});
  function chunk(id,b){
    const d=Buffer.concat([Buffer.from(id),b]);let crc=-1;
    for(const byte of d)crc=table[(crc^byte)&255]^(crc>>>8);
    return Buffer.concat([num(b.length),d,num(crc^-1)]);
  }
  const rows=Buffer.alloc((w*c+1)*h);
  for(let y=0;y<h;y++){
    const o=y*(w*c+1),p=y*w*c;
    rows[o]=1;
    for(let i=0;i<w*c;i++)rows[o+1+i]=data[p+i]-(i>=c?data[p+i-c]:0);
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([num(w),num(h),Buffer.from([8,c===4?6:2,0,0,0])])),chunk('IDAT',zlib.deflateSync(rows,{level:7})),chunk('IEND',Buffer.alloc(0))]);
}
const noiseTable=Float32Array.from({length:65536},L.random(78245));
for(let j=0;j<noiseTable.length;j++)noiseTable[j]-=.5;
function grain(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
  return mix(mix(noiseTable[a+c],noiseTable[b+c],x-i),mix(noiseTable[a+d],noiseTable[b+d],x-i),y-j);
}
function bake(dest){
  const n=L.mapSize,size=n*n,u=L.random(152343);
  const coords=Float64Array.from({length:n},(_,i)=>L.unproject((i+.5)/n));
  const rgb=Buffer.alloc(size*3),rough=Buffer.alloc(size*4);
  const shade=new Float32Array(size),hw=new Float32Array(size).fill(70),distance=new Float32Array(size).fill(70);
  const material=new Uint8Array(size);
  function area(x,z,w,d,fn){
    const l=Math.floor(n*L.uv(x-w)),r=n*L.uv(x+w),top=Math.floor(n*L.uv(z-d)),bottom=n*L.uv(z+d);
    for(let j=top;j<=bottom;j++)for(let i=l;i<=r;i++)fn(j*n+i,coords[i]-x,coords[j]-z);
  }
  const shadow=(x,z,w,d,k)=>area(x,z,w,d,(i,a,b)=>{
    const t=Math.max(0,1-a*a/(w*w)-b*b/(d*d));shade[i]=Math.min(.58,shade[i]+k*t*t);
  });
  for(const {x,z,h}of L.planted().trees){
    shadow(x+h*.125,z-h*.155,h*.51,h*.5,.41);shadow(x,z,h*.28,h*.28,.35);
  }
  for(const [x,z]of L.palms)shadow(x+.4,z-1.06,3.1,3.25,.35);
  for(const {x,z,w}of L.planted().scrub)shadow(x,z,w*.62,w*.54,.35);
  for(const {bounds:h} of L.houses){
    shadow(h.x+.72,h.z-1.28,h.w*1.04,h.d*1.06,.76);
    area(h.x,h.z,h.w*.5+1.6,h.d*.5+1.6,(i,a,b)=>{
      const d=Math.max(Math.abs(a)-h.w*.5,Math.abs(b)-h.d*.5);
      shade[i]=Math.min(.75,shade[i]+.52*(1-ease(-.22,1.24,d)));
    });
  }
  for(const a of L.cars){shadow(a.x,a.z,1.81,3.77,1.08);shadow(a.x+.58,a.z-.43,1.56,3.05,.47);}
  for(const r of L.routes)for(const a of r.segments){
    const pad=r.width*.5+2.6;
    area((a.x+a.x1)*.5,(a.z+a.z1)*.5,Math.abs(a.x1-a.x)*.5+pad,Math.abs(a.z1-a.z)*.5+pad,(i,dx,dz)=>{
      const t=clamp(dx*a.ux+dz*a.uz,-a.ds*.5,a.ds*.5),d=Math.hypot(dx-a.ux*t,dz-a.uz*t);
      if(r===L.road){hw[i]=Math.min(hw[i],d);return;}
      if(d-r.width*.5<distance[i]){distance[i]=d-r.width*.5;material[i]=r.kind==='terra'?1:r.kind==='trilha'?2:3;}
    });
  }
  const soil=[96,110,63],brush=[48,78,55],moss=[57,85,56],yard=[122,114,79],dune=[148,153,83],sand=[229,199,139],
        wet=[174,144,104],gravel=[139,120,98],asphalt=[69,75,78],clay=[162,116,80],limestone=[186,154,111],foot=[150,125,86];
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const x=coords[i],z=coords[j],outskirts=ease(157,362,Math.max(Math.abs(x),Math.abs(z)));
    const a=grain(.055*x,.055*z),b=grain(x*.26,z*.26),c=grain(x*1.16,z*1.16),v=grain(3.25*x,3.25*z);
    const speckle=u()-.5,tint=1+.21*a+.18*b+.12*c+.1*v+.075*speckle;
    const edge=b*.62+c*.33+v*.27+speckle*.14;
    const coast=L.depth(x,z)+edge*.68,forest=L.forest(x,z);
    let r=soil[0],g=soil[1],bl=soil[2],texture=1,ro=237;
    const paint=(q,f)=>{r+=(q[0]-r)*f;g+=(q[1]-g)*f;bl+=(q[2]-bl)*f;};
    paint(brush,clamp(.51+a+.34*b+.31*ease(1.5,.9,forest)));
    paint(moss,1-ease(-3,8,L.reserve(x,z)+edge*5));
    if(outskirts)paint([40,69,57],outskirts*(.52+.89*a+.42*b));
    paint(yard,(1-ease(0,7,Math.max(32-x,x-98,38-z,z-83)+edge*4))*.82);
    paint(dune,ease(-28,-13,coast+4*edge));paint(sand,ease(-14.5,-9.3,coast+3*edge));
    if(coast>-10){texture=.56;paint(wet,ease(-4.8,-2.1,coast));ro-=ease(-4,-1,coast)*105;}
    const p=L.rect(x,z,L.park),square=L.rect(x,z,L.square);
    if(p<3){paint(gravel,1-ease(-.25,1.9,p+edge*1.55));paint(clay,(1-ease(-1.9,1,p))*.35);}
    if(square<1)paint(limestone,1-ease(-.1,.6,square+edge*.4));
    const d=distance[k],type=material[k];
    if(d<2){
      const f=1-ease(-.61,.87,d+edge*1.46);
      paint(type===1?clay:type===2?foot:limestone,f);
      if(type===1){
        const track=Math.abs(d+2.05+edge*.29);
        paint([183,141,101],(1-ease(.06,.65,track))*.88);
        paint([123,91,62],(1-ease(.32,.83,track))*.34);
      }
    }
    if(hw[k]<7){
      const t=hw[k];
      paint(gravel,(1-ease(4.85,6.7,t+edge))*(.92-.22*(1-ease(-1,1,d))));
      const road=(1-ease(4.02,4.23,t+edge*.073))*(1-outskirts*.93);
      paint(asphalt,road);texture=mix(texture,.41,road);
      const tire=Math.min(Math.abs(t-1.17),Math.abs(t-2.78));
      paint([51,55,58],(1-ease(.03,.58,tire+edge*.13))*.48);
      paint([118,112,104],(1-ease(0,.26,Math.abs(t-4.15)))*.46);
      if(Math.abs(x)>187){
        const fade=ease(187,195,Math.abs(x))*(1-ease(236,322,Math.abs(x)));
        paint([219,176,92],fade*(1-ease(.055,.235,Math.abs(t-.129))));
        paint([224,215,185],fade*(1-ease(.06,.285,Math.abs(t-3.73))));
      }
      ro-=road*22;
    }
    const f=(1+(tint-1)*texture)*(1-shade[k]*.84)*(1-outskirts*.3),o=3*k,q=4*k;
    rgb[o]=clamp(Math.round(r*f),0,255);rgb[o+1]=clamp(Math.round(g*f),0,255);rgb[o+2]=clamp(Math.round(bl*f),0,255);
    rough[q]=128+Math.round(v*3)*4;rough[q+1]=128+Math.round(c*3)*4;rough[q+2]=Math.round(ro/4)*4;
    rough[q+3]=255-Math.round(shade[k]*9)*8;
  }
  fs.mkdirSync(dest,{recursive:true});
  for(const [name,data]of [['litoral-r27',png(n,n,3,rgb)],['litoral-r27-nrao',png(n,n,4,rough)]]){
    fs.writeFileSync(path.join(dest,name+'.png'),data);console.log(name,data.length);
  }
}
if(require.main===module){if(!process.argv[2])throw Error('Indique o diretório de saída.');bake(path.resolve(process.argv[2]));}
module.exports={bake};
