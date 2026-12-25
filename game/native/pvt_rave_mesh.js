/* Small, depth-tested WebGL extension. The native scene still supplies the ground, camera,
 * atmosphere, player, catalog mesh renderer, directional crowd and spatial sound.
 * Canvas here is only the source for printed signs and cloth UVs, never a game surface. */
(function(root){
  'use strict';
  const TAU=Math.PI*2, size=2048, max=(a,b)=>Math.max(a,b);
  const serviceIds=['bar','bar2','bar3','food','food2','food3','wc','wc2','wc3'];
  // Essential task lamps share the generator, not the PA or scenography switch.
  // The same per-unit gate drives the luminous glass, ambient pool and lamp accents.
  const servicePowered=(s,id)=>!!s.run&&s.serviceUnits?.[id]?.manualClosed!==true;
  function serviceMask(s){
    let mask=0;
    if(s.run)for(let i=0;i<serviceIds.length;i++){
      const id=serviceIds[i],frames=s.layout.site.frames;
      if((frames?frames[id]:i%3===0)&&servicePowered(s,id))mask|=1<<i;
    }
    return mask;
  }
  const lampTagScale=128;
  const serviceLamp=(kind)=>Math.round((kind-Math.floor(kind))*lampTagScale);
  function servicePositions(site,mask,x,z){
    const {frames,land,food,wc,court}=site;
    const bar=court?root.PVT_RAVE_SITE.barPoint(site,root.PVT_RAVE_SITE.land.counter.x+site.offset.bar.x+1.16,2.8):
      {x:land.counter.x+1.16,z:2.8};
    const centers=[[-49.02,2.8,bar],[-47.5,11.3,{x:food.x-1.25,z:food.z-.35}],[-70.8,7.7,{x:wc.x+1,z:wc.z+1.46}]];
    x.fill(10000);z.fill(10000);
    for(let i=0;i<serviceIds.length;i++)if(mask&(1<<i)){
      const [px,pz,legacy]=centers[Math.floor(i/3)],p=frames?frames[serviceIds[i]].at(px,pz):legacy;
      x[i]=p.x;z[i]=p.z;
    }
  }
  const swatches=new Map();
  function rgb(c) {
    if(Array.isArray(c))return c;
    if(!swatches.has(c))swatches.set(c,[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255));
    return swatches.get(c);
  }
  const tint=(c,k)=>rgb(c).map(v=>v*k);
  const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const normal=a=>a.map(v=>v/(Math.hypot(...a)||1));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const tiles={
    flower:[0,0,1024,1024],tapestry:[1024,0,512,1024],silk:[1536,0,512,512],
    entrance:[0,1024,1024,256],bar:[1024,1024,640,256],exit:[1664,1024,384,256],
    jacquard:[1536,512,512,512],vitrine:[512,1280,512,291],production:[0,1450,512,124],program:[1536,1450,512,124],
    price:[0,1280,512,168],plant:[1024,1280,512,168],
    foodSign:[0,1832,512,168],wcSign:[512,1832,512,168],wcReserve:[1024,1832,512,168],
    foodStripe:[1536,1280,512,168],foodSide:[1024,1450,512,124],
    wcOne:[1536,1832,128,72],wcTwo:[1664,1832,128,72],wcThree:[1792,1832,128,72],wcLocked:[1536,1904,512,144],
    signature:[0,1576,1024,256],power:[1024,1576,512,256],menu:[1536,1576,512,256]
  };
  function atlas(){
    const c=document.createElement('canvas');c.width=c.height=size;
    const g=c.getContext('2d',{alpha:true});
    const cream='#ffdfa0',ice='#85fff2',gold='#ffab59',blue='#142545';
    function tile(id,fn) {
      const [x,y,w,h]=tiles[id];
      g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();g.clearRect(0,0,w,h);
      fn(w,h);g.restore();
    }
    function ring(r,color,width=2) {
      g.beginPath();g.arc(0,0,r,0,TAU);g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    function petals(n,r,b,long,width,fill,outline,rot=0) {
      g.save();g.rotate(rot);
      for(let i=0;i<n;i++){
        g.rotate(TAU/n);g.beginPath();g.moveTo(0,-r);
        g.bezierCurveTo(-width,-r-b*.18,-width*.36,-long*.93,0,-long);
        g.bezierCurveTo(width*.36,-long*.93,width,-r-b*.18,0,-r);
        if(fill){g.fillStyle=fill;g.fill();}
        if(outline){g.lineWidth=2.65;g.strokeStyle=outline;g.stroke();}
      }
      g.restore();
    }
    function rosette(x,y,r) {
      g.save();g.translate(x,y);g.scale(r/500,r/500);
      const aura=g.createRadialGradient(0,0,3,0,0,496);
      aura.addColorStop(0,'#fdba56');aura.addColorStop(.36,'#61276b');aura.addColorStop(.73,'#112336');aura.addColorStop(1,'#16144000');
      g.fillStyle=aura;g.fillRect(-500,-500,1000,1000);
      for(const [i,q]of [496,466,394,346,292,240,199,163,114,92,51].entries())ring(q,i%2?'#6886e1':'#f4904b',i%3+1);
      petals(32,294,188,478,42,'#1d2848','#31989d',.1);
      petals(16,93,365,494,117,'#15304b',ice);
      petals(16,144,300,461,94,'#24516a','#42c4c0');
      petals(16,168,260,434,64,'#193051','#82fcf2');
      petals(16,242,204,413,27,'#bb7964',cream);
      petals(16,227,177,370,11,'#522659',gold);
      petals(16,96,221,365,89,'#311960','#9c62df',Math.PI/16);
      petals(16,109,227,337,57,'#843860','#ea7465',Math.PI/16);
      petals(16,135,175,308,27,'#f58449','#ffc86e',Math.PI/16);
      petals(16,94,167,244,49,blue,ice);
      petals(16,84,131,210,30,'#318992',ice);
      petals(12,44,103,148,43,'#4a2e54','#f3837c',.12);
      petals(12,37,99,128,22,'#e3814b',cream,.12);
      for(let i=0;i<32;i++){
        g.rotate(TAU/32);g.fillStyle=i%2?cream:ice;
        for(let m=0;m<5;m++){g.beginPath();g.arc(0,388+m*14,4.4-m*.55,0,TAU);g.fill();}
      }
      ring(75,'#9ffff9',6);ring(63,gold,4);ring(53,'#f6b98e',2);
      g.beginPath();g.arc(0,0,43,0,TAU);g.fillStyle=cream;g.fill();
      g.beginPath();g.arc(11,-8,31,0,TAU);g.fillStyle='#362352';g.fill();
      g.restore();
    }
    function printedGround(w,h,base,edge='#6f8687'){
      g.fillStyle=base;g.fillRect(0,0,w,h);
      g.strokeStyle=edge;g.lineWidth=3;g.strokeRect(5,5,w-10,h-10);
      for(let i=0;i<35;i++){
        const yy=10+(h-20)*((i*13)%35)/35,jj=((i*191)%w);
        g.fillStyle=i%2?'#dceaeb12':'#050e1b35';
        g.fillRect(jj,yy,i%4+6,1.65);
      }
    }
    function branch(x,y,scale,color){
      g.save();g.translate(x,y);g.scale(scale,scale);
      g.strokeStyle=color;g.lineWidth=2.8;g.beginPath();g.moveTo(-26,20);
      g.bezierCurveTo(-6,20,17,-6,30,-22);g.stroke();
      for(let i=0;i<5;i++){
        const u=-16+i*9,v=14-i*6;
        g.fillStyle=color;
        g.beginPath();g.moveTo(u,v);g.quadraticCurveTo(u-20,v-2,u-12,v-17);
        g.quadraticCurveTo(u+4,v-13,u,v);g.fill();
        g.beginPath();g.moveTo(u,v);g.quadraticCurveTo(u+9,v+11,u+19,v-7);
        g.quadraticCurveTo(u+5,v-9,u,v);g.fill();
      }
      g.restore();
    }
    tile('foodSign',(w,h)=>{
      printedGround(w,h,'#1b353e','#c08d60');
      branch(48,h*.52,1.06,'#a4c5bc');branch(w-50,h*.52,-1.06,'#a4c5bc');
      type('COZINHA DA MATA',cream,w*.50,h*.5,60,w*.73,680);
    });
    tile('foodStripe',(w,h)=>{
      printedGround(w,h,'#385f68','#4e757b');
      g.strokeStyle='#bc916d';g.lineWidth=3;
      for(const y of [35,133]){
        g.beginPath();g.moveTo(18,y);g.lineTo(w-18,y);g.stroke();
      }
      for(let i=0;i<12;i++){
        const x=(i+.5)*w/12;
        g.strokeStyle=i%3?'#7eaba3':'#d2ae82';g.lineWidth=i%3?1.1:2.3;
        for(const u of [1,.73,.44]){
          g.beginPath();g.moveTo(x-20*u,h*.5);g.lineTo(x,h*.5-29*u);g.lineTo(x+20*u,h*.5);
          g.lineTo(x,h*.5+29*u);g.closePath();g.stroke();
        }
      }
    });
    tile('foodSide',(w,h)=>{
      printedGround(w,h,'#27434d','#698882');
      branch(73,h*.54,1.25,'#a8c0b0');branch(w-77,h*.54,-1.25,'#a8c0b0');
      type('COZINHA DA MATA',cream,w*.5,h*.38,41,w*.65,700);
      type('D I R E T O   D A   C H A P A','#a9c6b9',w*.5,h*.74,19,w*.625,620);
    });
    tile('wcSign',(w,h)=>{
      printedGround(w,h,'#223843','#95a8aa');
      type('WC',cream,w*.5,h*.39,78,w*.7,700);
      type('BANHEIRO QUÍMICO','#b9cbc7',w*.5,h*.78,28,w*.83,650);
    });
    tile('wcReserve',(w,h)=>{
      printedGround(w,h,'#2c333b','#9d8167');
      type('WC','#c1ae94',w*.5,h*.38,75,w*.69,700);
      type('CABINE RESERVA','#c1ae94',w*.5,h*.78,29,w*.82,640);
    });
    tile('wcLocked',(w,h)=>{
      printedGround(w,h,'#2c333b','#9d8167');
      type('WC','#c1ae94',w*.5,h*.36,68,w*.69,700);
      type('AGUARDA ATIVAÇÃO','#c1ae94',w*.5,h*.81,29,w*.84,650);
    });
    for(const [i,id] of ['wcOne','wcTwo','wcThree'].entries())tile(id,(w,h)=>{
      printedGround(w,h,'#273038','#a79876');
      type('0'+(i+1),'#dad0bb',w*.5,h*.52,43,w*.76,660);
    });
    tile('flower',()=>rosette(512,512,505));
    // Fluorescent thread on indigo cotton. One centrepiece over the booth.
    function weave(w,h,ground,detail){
      g.fillStyle=ground;g.fillRect(0,0,w,h);
      for(let j=0;j<2;j++){
        g.save();
        if(j){g.translate(w,h);g.rotate(Math.PI);}
        for(let i=0;i<35;i++){
          const t=i/35;
          g.beginPath();g.moveTo(-4,h*t);
          g.bezierCurveTo(w*.76,h*.07,w*.08,h*(1-t),w+4,h*(.5-t*.7));
          g.lineWidth=i%7===1?4.25:i%3===2?2.4:1.3;
          g.strokeStyle=detail[(i%10===0?2:i%3===1?0:1)];
          g.stroke();
        }
        g.restore();
      }
      for(let i=0;i<2;i++){
        g.lineWidth=3;g.strokeStyle=detail[i];g.strokeRect(7+i*7,7+i*7,w-14-i*14,h-14-i*14);
      }
    }
    tile('tapestry',(w,h)=>weave(w,h,'#100e21',['#b78feb','#4db8a9','#ffd385']));
    tile('silk',(w,h)=>weave(w,h,'#1d1931',['#5d3776','#293c55','#b06d5e']));
    function type(text,c,x,y,f,maxWidth,weight=800) {
      g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;
      const font=size=>weight+' '+size+'px "Bahnschrift","Segoe UI",sans-serif';
      g.font=font(f);g.font=font(Math.min(f,f*maxWidth/g.measureText(text).width));
      g.fillText(text,x,y);
    }
    function sign(id,txt,color,dark='#141a20',small=false){
      tile(id,(w,h)=>{
        g.fillStyle=dark;g.fillRect(0,0,w,h);
        type(txt,color,w*.5,h*.538,h*(small?.54:.68),w*.88,650);
        for(const x of [18,w-18])for(const y of [18,h-18]){
          g.fillStyle='#877663';g.beginPath();g.arc(x,y,5,0,TAU);g.fill();
        }
      });
    }
    // Painted edition of the original TAISKAR PVT mark. Studio-new vector
    // contours redrawn from src/art/pvt-ui/taiskar-pvt-logo.png; never sample
    // the logo pixels (the original's glow is not part of the printed shapes).
    tile('entrance',(w,h)=>{
      const face=g.createLinearGradient(0,0,0,h);
      face.addColorStop(0,'#523b2e');face.addColorStop(.22,'#49342a');
      face.addColorStop(.9,'#392a23');face.addColorStop(1,'#30251f');
      g.fillStyle=face;g.fillRect(0,0,w,h);
      let seed=1731;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      for(let i=0;i<85;i++){
        const x=rand()*w,y=rand()*h,l=20+rand()*180;
        g.strokeStyle=i%4?'#20140f39':'#d4ac8030';g.lineWidth=.6+rand();
        g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+l*.23,y-1.5,x+l*.7,y+1.5,x+l,y-.8);g.stroke();
      }
      g.fillStyle='#b08a673b';g.fillRect(0,2,w,3);
      g.fillStyle='#190f0d59';g.fillRect(0,h-5,w,4);
      for(const x of [24,w-24])for(const y of [24,h-24]){
        g.beginPath();g.arc(x,y+.9,5.4,0,TAU);g.fillStyle='#291c16';g.fill();
        g.beginPath();g.arc(x,y,3.7,0,TAU);g.fillStyle='#a28059';g.fill();
        g.strokeStyle='#4e372b';g.lineWidth=1.1;g.beginPath();g.moveTo(x-1.8,y+1);g.lineTo(x+1.8,y-1);g.stroke();
      }
      const stroke=(path,width,color)=>{
        g.lineWidth=width;g.strokeStyle=color;g.stroke(new Path2D(path));
      };
      const white='#f4eadd',mint='#bfdcd0';
      g.lineCap='round';g.lineJoin='round';
      // Keep the ink inside y=199: the original beam crosses the footer of
      // this same board when viewed at player height. Do not move its geometry.
      // Three interlaced orbital paths. Small, intentional underpasses at
      // intersections keep every orbit legible, with the electrons as rings.
      g.save();g.translate(193,109);g.scale(.94,.94);
      g.beginPath();g.arc(0,0,85,0,TAU);g.lineWidth=4.15;g.strokeStyle=mint;g.stroke();
      stroke('M6 -53 C21 -47 33 -17 28 13 Q26 23 23 29 M16 42 C11 52 5 57 -3 56 C-12 54 -19 45 -24 33',5.6,white);
      stroke('M-47 -6 C-62 -26 -47 -40 -17 -35 M-39 8 C-19 31 16 44 42 33 M30 -36 C53 -37 60 -15 40 4',5.6,white);
      stroke('M-49 22 C-48 4 -26 -19 10 -33',5.6,white);
      for(const [x,y] of [[0,-54],[-50,28],[48,28]]){
        g.beginPath();g.arc(x,y,6.5,0,TAU);g.lineWidth=5;g.strokeStyle=white;g.stroke();
      }
      g.beginPath();g.arc(0,1,6.15,0,TAU);g.fillStyle=white;g.fill();g.restore();
      // Wide, low-profile TAISKAR and tall PVT as in the original.
      // Paths are baked straight into the existing tile with no font or image load.
      const taiskar=[
        [0,'M4 3H74 M39 3V44'],
        [90,'M4 44 38 3 72 44 M18 27H58'],
        [181,'M12 3V44'],
        [225,'M72 3H23 Q7 3 7 13 Q7 23 23 23H56 Q72 23 72 33 Q72 44 56 44H8'],
        [317,'M7 3V44 M70 3 7 24 M36 14 72 44'],
        [409,'M4 44 38 3 72 44 M18 27H58'],
        [500,'M7 44V3H53 Q72 3 72 14 Q72 25 53 25H7 M47 25 74 44']
      ];
      for(const [x,path] of taiskar){
        g.save();g.translate(338+x*1.06,49);g.scale(1.06,1.06);
        stroke(path,7.8,mint);g.restore();
      }
      g.save();g.translate(452,105);
      stroke('M5 6H94L112 21V34L94 48H5V81 M143 6 198 81 254 6 M278 6H385 M332 6V81',10.4,white);
      g.restore();
    });
    sign('bar','B A R','#a6f7ec','#0b2228');
    sign('exit','SAÍDA','#f1dfc6','#16302c');
    sign('plant','⚡   TÉCNICA','#292321','#d9a252',true);
    tile('signature',(w,h)=>{
      g.fillStyle='#13101f';g.fillRect(0,0,w,h);
      type('T A I S K A R','#debf87',w*.5,h*.54,99,w*.68,500);
    });
    tile('menu',(w,h)=>{
      printedGround(w,h,'#16282a','#607a76');
      type('B A R   D A   M A T A',cream,w*.5,h*.25,45,w*.83,760);
      type('ÁGUA · DRINK DA CASA','#a7ede2',w*.5,h*.54,47,w*.86,610);
      type('ISOTÔNICO','#ffdfbf',w*.5,h*.79,43,w*.83,610);
    });
    root.PVT_RAVE_BACKSTAGE.paper(g,tile,type);
    let prev='',monitorId=null;
    function update(s){
      const key=[s.price,s.tripped,Math.ceil(s.fuel)].join('|');
      const id=s.officeTelemetry?.id??null;
      if(id!==monitorId){monitorId=id;root.PVT_RAVE_BACKSTAGE.monitor(g,tile,type,s.officeTelemetry);}
      else if(prev===key)return false;
      prev=key;
      sign('price','R$ '+s.price,'#f9dfac','#242125');
      sign('power',s.tripped?'OFF':s.fuel>0?Math.ceil(s.fuel)+' L':'VAZIO',s.tripped||!s.fuel?'#ff8166':gold);
      return true;
    }
    return {canvas:c,update};
  }
// Continuous 4:24 programme made of short periodic, low-resolution loops.
  // Clock is the simulated night; no wall time, multiple GIF decoders or fullscreen layer.
  const ledPlaylist=Object.freeze([
    ['rosette',36,12,0],['julia',42,14,1],['waves',32,8,2],['brand',14,14,0],
    ['mirrors',40,10,3],['julia',36,12,2],['waves',28,14,1],['rosette',24,8,3],['brand',12,12,1]
  ]);
  const ledDuration=ledPlaylist.reduce((n,x)=>n+x[1],0);
  function ledCue(elapsed){
    const t=Math.max(0,Number.isFinite(elapsed)?elapsed:0)/1000%ledDuration;
    let start=0;
    for(let i=0;i<ledPlaylist.length;i++){
      const [mode,span,loop,palette]=ledPlaylist[i],age=t-start;
      if(age<span){
        const j=(i+1)%ledPlaylist.length,[next,,nextLoop,nextPalette]=ledPlaylist[j];
        const blend=Math.min(1,Math.max(0,(age-span+2)/2));
        return {mode,palette,phase:age%loop/loop,next,nextPalette,nextPhase:(age-span)/nextLoop,blend:blend*blend*(3-2*blend)};
      }
      start+=span;
    }
  }
  function ledCanvas(){
    const c=document.createElement('canvas'),w=c.width=176,h=c.height=40;
    const layers=[c,c.cloneNode(),c.cloneNode()], g=layers.map(x=>x.getContext('2d',{alpha:false}));
    const rgba=g.slice(1).map(x=>x.createImageData(w,h));
    const logo=new Image();
    let logoState=0,previous='',holdFrame=null;
    logo.onload=()=>{logoState=1;};
    logo.onerror=()=>{logoState=-1;};
    logo.src='/art/pvt-surfaces-v1/brand/taiskar-pvt.png';
    const palette=[
      [[12,19,32],[111,75,171],[94,218,200],[240,189,115]],
      [[15,11,28],[116,51,117],[205,96,152],[250,181,123]],
      [[6,18,29],[39,78,135],[74,185,224],[172,231,226]],
      [[13,11,31],[64,66,146],[138,104,225],[246,178,201]]
    ];
    const bound=v=>Math.max(0,Math.min(1,v));
    function chapter(index,mode,bank,p,drive){
      const ctx=g[index],frame=rgba[index-1],sw=palette[bank],a=p*TAU;
      if(mode==='brand'){
        ctx.fillStyle='#080d1a';ctx.fillRect(0,0,w,h);
        const bar=ctx.createLinearGradient(0,0,w,0);
        bar.addColorStop(0,'#081118');bar.addColorStop(.5,bank?'#302446':'#1c464c');bar.addColorStop(1,'#081118');
        ctx.fillStyle=bar;ctx.fillRect(0,5,w,30);
        const scale=.92+.038*Math.cos(a),sw=w*.85*scale,sh=sw*(logo.naturalHeight||1)/(logo.naturalWidth||4);
        if(logoState===1){
          ctx.globalAlpha=.9+.1*Math.sin(a);ctx.drawImage(logo,(w-sw)*.5,(h-sh)*.5,sw,sh);ctx.globalAlpha=1;
        }else{
          ctx.fillStyle='#bceeed';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 17px sans-serif';
          ctx.fillText('TAISKAR PVT',w*.5,h*.51,w*.86);
        }
        const y=4+(h-8)*(1-Math.cos(a))*.5;
        ctx.fillStyle='rgba(160,241,221,.17)';ctx.fillRect(12,y,w-24,1);
        return;
      }
      for(let iy=0,k=0;iy<h;iy++)for(let ix=0;ix<w;ix++,k+=4){
        const x=(ix-(w-1)*.5)/h,y=(iy-(h-1)*.5)/h,r=Math.hypot(x,y),theta=Math.atan2(y,x);
        let v;
        if(mode==='julia'){
          const period=.5+.5*Math.cos(a),zoom=1.3+.25*period;
          let u=x*zoom,vv=y*zoom,hits=0,sq=0;
          const c0=-.758+.078*Math.cos(a),c1=.14+.07*Math.sin(a);
          for(;hits<22&&sq<12;hits++){const U=u*u-vv*vv+c0;vv=2*u*vv+c1;u=U;sq=u*u+vv*vv;}
          const smooth=hits===22?22:hits+1-Math.log2(Math.max(1,Math.log2(sq)));
          v=hits===22?.30+.08*Math.sin(theta*4+r*19+a):Math.min(.92,.08+smooth*.062)*(0.66+.34*Math.sin(smooth*.81+a));
        }else if(mode==='rosette'){
          const petal=Math.cos(theta*8+.66*Math.sin(a)),ring=Math.sin(r*24-2.8*petal+a);
          const tracer=Math.pow(Math.max(0,Math.cos(r*12+theta*5-a)),6);
          v=(.19+.59*Math.pow(Math.max(0,ring),3)+.22*tracer)/(1+.45*r);
        }else if(mode==='waves'){
          v=.11;
          for(let i=0;i<5;i++){
            const f=y-.24*Math.sin(x*(2.3+i*.7)+a+(i-2)*.36)-.094*Math.sin(x*5.2-a+i*.86);
            v+=.29*Math.exp(-Math.abs(f)*(25-i*2));
          }
          v+=.13*Math.max(0,Math.sin(x*8-a+r*17));
        }else{
          const cell=((Math.abs(x)+.25)% .5)-.25,q=Math.hypot(cell,y),s=Math.atan2(y,cell);
          const lattice=Math.sin(q*42-2.1*Math.cos(s*6+a)+a);
          v=.13+.54*Math.pow(Math.max(0,lattice),4)+.27*Math.pow(Math.max(0,Math.sin(r*15-a)),5);
        }
        const scan=.90+.10*(iy%2),fade=bound(1.14-.22*r),val=bound(v*(.85+drive*.18)*fade)*3;
        const row=Math.min(2,Math.floor(val)),t=val-row;
        for(let j=0;j<3;j++)frame.data[k+j]=scan*(sw[row][j]+(sw[row+1][j]-sw[row][j])*t);
        frame.data[k+3]=255;
      }
      ctx.putImageData(frame,0,0);
    }
    function draw(s){
      const elapsed=Number.isFinite(s.elapsed)?Math.max(0,s.elapsed):0;
      const on=s.screen&&s.screenOn&&s.run, mode=!on?'off':s.vjOn?'show':'brand';
      const own=mode==='show'&&root.TAISKAR_PVT_VJ?.effectiveConfig?.('stage1')?.lightProgram?.mode==='strobe';
      if(!own)holdFrame=null;
      else holdFrame??=Math.floor(elapsed*12/1000);
      const frame=mode==='show'?(holdFrame??Math.floor(elapsed*12/1000)):0;
      const key=[mode,frame,logoState].join(':');if(key===previous)return false;previous=key;
      const ctx=g[0];
      if(!on){ctx.fillStyle='#0a1118';ctx.fillRect(0,0,w,h);return true;}
      if(mode==='brand'){chapter(1,'brand',0,0,0);ctx.drawImage(layers[1],0,0);return true;}
      const q=ledCue(frame*(1000/12)),drive=bound((s.kick||0)*.76+(s.air||0)*.24);
      chapter(1,q.mode,q.palette,q.phase,drive);ctx.drawImage(layers[1],0,0);
      if(q.blend>0){
        chapter(2,q.next,q.nextPalette,q.nextPhase,drive);ctx.globalAlpha=q.blend;ctx.drawImage(layers[2],0,0);ctx.globalAlpha=1;
      }
      return true;
    }
    return {canvas:c,draw};
  }
  function build(){
    function batch(){return {length:0,array:new Float32Array(8192)};}
    const bins=[batch(),batch(),batch()];
    let pose=null,litUnit=0,taskLight=null;
    // Apply a rigid transform once, at emission. UVs, indices and the three
    // depth passes remain aligned across signs, cables, shadows and solid art.
    function within(frame,fn){
      const saved=pose;pose=frame;
      try{return fn();}finally{pose=saved;}
    }
    // Tag only the task fixtures, their fabric response and halos. Geometry is
    // identical whether a unit opens or closes; update uniforms, not meshes.
    function service(id,fn){
      const saved=litUnit,oldTask=taskLight;litUnit=(serviceIds.indexOf(id)+1)/lampTagScale;taskLight=null;
      try{return fn();}finally{litUnit=saved;taskLight=oldTask;}
    }
    const task=sample=>{if(litUnit)taskLight=sample;};
    // mode 0 matte, 1 printed, 2 lamp, 3 reactive pigment, 4 wood, 5 haze, 6 shadow, 7 beam, 8 standby
    function vertex(out,p,c,uv,mode,alpha,radius) {
      let i=out.length,b=out.array;
      if(i+11>b.length){const next=new Float32Array(b.length*2);next.set(b);out.array=b=next;}
      if(pose){
        b[i++]=pose.tx+p[0]*pose.c+p[2]*pose.s;
        b[i++]=p[1]+pose.lift;
        b[i++]=pose.tz+p[2]*pose.c-p[0]*pose.s;
      }else{b[i++]=p[0];b[i++]=p[1];b[i++]=p[2];}
      b[i++]=c[0];b[i++]=c[1];b[i++]=c[2];
      // The spare billboard radius is negative only on tagged task receivers. The CPU mesh,
      // laser triangles and shadow buffers still see opaque material, not emissive tint or extra faces.
      const fill=taskLight&&radius===0&&alpha===1&&(mode===0||mode===1||mode===4||mode===15||mode===16||mode===17)?taskLight(p):0;
      b[i++]=alpha;b[i++]=uv[0];b[i++]=uv[1];b[i++]=mode+((fill||mode===2||mode===3||mode===5)?litUnit:0);b[i++]=fill?-fill:radius;out.length=i;
    }
    function face(a,b,c,d,color,mode=0,alpha=1,tile=null,rect=null,radius=0) {
      const out=bins[mode===5||mode===5.25||mode===7||mode===20?2:alpha<1||mode===6||mode===90?1:0],v=rgb(color);
      const [x,y,w,h]=tiles[tile]||[0,0,size,size],pad=tile?2:0;
      const [u0,v0,u1,v1]=rect||[0,0,1,1];
      const u=t=>(x+pad+t*(w-pad*2))/size,f=t=>(y+pad+t*(h-pad*2))/size;
      const A=[u(u0),f(v1)],B=[u(u1),f(v1)],C=[u(u1),f(v0)],D=[u(u0),f(v0)];
      for(const [p,uv] of [[a,A],[b,B],[c,C],[a,A],[c,C],[d,D]])vertex(out,p,v,uv,mode,alpha,radius);
    }
    function box(x,y,z,w,h,d,color,mode=0) {
      const a=[x-w/2,y,z+d/2],b=[x+w/2,y,z+d/2],c=[x+w/2,y,z-d/2],e=[x-w/2,y,z-d/2];
      const up=q=>add(q,[0,h,0]);
      for(const [p,q,k] of [[a,b,1],[b,c,.76],[c,e,.67],[e,a,.83]])face(p,q,up(q),up(p),tint(color,k),mode);
      face(up(a),up(b),up(c),up(e),tint(color,1.17),mode);
      face(e,c,b,a,tint(color,.56),mode);
    }
    // Interpolate the light around curved stock, rather than one colour per
    // polygon. Tubes share a radial basis along their entire axis.
    function rod(a,b,r,color,mode=0,n=10,r2=r){
      if(r===0&&r2===0)return;
      const dir=normal(add(b,a,-1)),u=normal(cross(dir,Math.abs(dir[1])>.96?[0,0,1]:[0,1,0])),v=cross(dir,u);
      const out=bins[0],metal=mode===15||mode===16,c=rgb(color);
      const emit=(p,q,k)=>vertex(out,p,q,k,mode,1,0);
      const off=theta=>{
        const cos=Math.cos(theta),sin=Math.sin(theta);
        return [u[0]*cos+v[0]*sin,u[1]*cos+v[1]*sin,u[2]*cos+v[2]*sin];
      };
      const shade=normal=>{
        if(mode===8||mode===2)return c;
        const [x,y,z]=normal,rim=Math.max(0,-x*.61+y*.34+z*.71),side=Math.max(0,x*.83+z*.55);
        const glint=metal?Math.pow(rim,18)*.31+Math.pow(side,31)*.21:0;
        const k=.66+.33*rim+.13*side+.12*y;
        return [c[0]*k+glint,c[1]*k+glint*1.04,c[2]*k+glint*1.15];
      };
      let p=off(0),ca=shade(p),aa=add(a,p,r),ab=add(b,p,r2);
      for(let i=1;i<=n;i++){
        const q=off(TAU*i/n),cb=shade(q),ba=add(a,q,r),bb=add(b,q,r2);
        if(r){emit(aa,ca,[0,1]);emit(ba,cb,[1,1]);emit(bb,cb,[1,0]);}
        if(r2){emit(aa,ca,[0,1]);emit(bb,cb,[1,0]);emit(ab,ca,[0,0]);}
        aa=ba;ab=bb;ca=cb;
      }
    }
    // Profile measured along Y. A zero radius finishes a solid end cap.
    function lathe(p,profile,color,mode=15,n=20){
      for(let i=1;i<profile.length;i++){
        const [y0,r0]=profile[i-1],[y1,r1,k=1]=profile[i];
        rod(add(p,[0,y0,0]),add(p,[0,y1===y0?y1+.0001:y1,0]),r0,k===1?color:tint(color,k),mode,n,r1);
      }
    }
    function panel(x,y,z,w,h,id,angle=0,mode=1,color='ffffff') {
      const u=Math.cos(angle)*w/2,v=-Math.sin(angle)*w/2;
      face([x-u,y,z-v],[x+u,y,z+v],[x+u,y+h,z+v],[x-u,y+h,z-v],color,mode,1,id);
    }
    function blob(x,y,z,w,d,color='050417',opacity=.55,mode=6){
      face([x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d],color,mode,opacity);
    }
    function halo(p,r,c,alpha=.32){face(p,p,p,p,c,5,alpha,null,null,r);}
    function cable(a,b,sag,thick,color='292325',segments=12){
      const at=t=>add(mix(a,b,t),[0,-4*t*(1-t)*sag,0]);let p=a;
      for(let j=1;j<=segments;j++){const q=at(j/segments);rod(p,q,thick,color,0,4);p=q;}
      return at;
    }
    function sail(a,b,c,d,id='silk',color='ffffff',depth=.38,xn=12,yn=6){
      const p=(u,v)=>{
        const point=mix(mix(a,b,u),mix(d,c,u),v);
        point[1]-=depth*(Math.sin(u*Math.PI)*.67+Math.sin(v*Math.PI)*.33);
        return point;
      };
      for(let x=0;x<xn;x++)for(let y=0;y<yn;y++){
        const u=x/xn,v=y/yn,l=(x+1)/xn,h=(y+1)/yn;
        face(p(u,v),p(l,v),p(l,h),p(u,h),tint(color,.84+Math.sin(u*5+v*2)*.13),3,1,id,[u,1-h,l,1-v]);
      }
    }
    function decorTriangle(a,b,c,ka,kb,kc){
      for(const [p,k] of [[a,ka],[b,kb],[c,kc]])vertex(bins[0],p,[k,k,k],[p[3],p[4]],29,1,0);
    }
    return {decorTriangle,bins,within,service,task,face,box,rod,lathe,panel,halo,cable,blob,sail};
  }
  const vertexShader=`precision highp float;
    attribute vec3 xyz;
    attribute vec4 tint;
    attribute vec2 st;
    attribute vec2 params;
    uniform mat4 vp;
    uniform float lensNdc;
    uniform vec3 eye;
    uniform vec4 show;
    uniform vec4 mood;
    varying vec4 dye;
    varying vec2 uv;
    varying vec3 world;
    varying float kind;
    varying float distanceToEye;
    void main(){
      vec3 p=xyz;
      if(params.x>=13.&&params.x<=14.){
        float breeze=sin(show.w*.8+xyz.z*.57+xyz.x*.26)*.038+sin(1.17*show.w+xyz.z*1.11)*.017;
        p.x+=breeze*(1.-fract(st.y*2.));
      }
      if(params.y>0.){
        if(params.x==5.25){
          // A screen-facing optical core, still at the actual aperture and depth-tested.
          vec3 right=normalize(vec3(vp[0].x,vp[1].x,vp[2].x));
          vec3 up=normalize(vec3(vp[0].y,vp[1].y,vp[2].y));
          float depth=max(0.,(vp*vec4(p,1.)).w);
          float drift=min(.53,depth*.005);
          float fy=length(vec3(vp[0].y,vp[1].y,vp[2].y));
          float diameter=max(params.y+drift,depth*lensNdc/max(.05,fy));
          p+=(right*(st.x-.5)+up*(.5-st.y))*diameter;
        }else{
          vec3 right=normalize(vec3(eye.z-p.z,0.,p.x-eye.x)+vec3(.0001,0.,0.));
          p+=(right*(st.x-.5)+vec3(0.,.5-st.y,0.))*params.y;
        }
      }
      if(params.x>89.)p=eye+xyz;
      gl_Position=vp*vec4(p,1.);
      world=xyz;uv=st;dye=vec4(tint.rgb,params.y<0.?1.-params.y:tint.a);kind=params.x;distanceToEye=length(eye-xyz);
    }`;
  const fragmentShader=`precision highp float;
    varying vec4 dye;
    varying vec2 uv;
    varying vec3 world;
    varying float kind;
    varying float distanceToEye;
    uniform sampler2D cloth;
    uniform sampler2D led;
    uniform sampler2D signs;
    uniform sampler2D caderno;
    uniform float outside;
    uniform vec4 show;
    uniform sampler2D leaves;
    uniform vec3 eye;
    uniform vec4 mood;
    uniform vec4 anchors;
    uniform vec3 serviceX[3],serviceZ[3];
    uniform float servicePower;
    uniform vec4 production;
    uniform vec4 arts;
    uniform vec3 solar;
    uniform float detailLevel;
    #define RAVE_PROCEDURAL_PHOTON 1
    ${root.PVT_RAVE_LIGHT_CUE.fieldGLSL}
    float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*vec3(.11369,.13787,.13331));v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    float pool(vec2 p,float r){
      vec2 q=(world.xz-p)/r;float d=dot(q,q),edge=max(0.,1.-d);
      return edge*edge/(1.+2.25*d);
    }
    float servicePool(vec3 x,vec3 z,float r){
      vec3 u=world.x-x,v=world.z-z,dist=u*u+v*v;
      // Identical falloff at the nearest active source; adjacent copies cannot
      // stack to overexpose the scene. All three remain addressable per type.
      float d=min(dist.x,min(dist.y,dist.z))/(r*r),edge=max(0.,1.-d);
      return edge*edge/(1.+2.25*d);
    }
    float fixturePower(float material,float power){
      float slot=mod(floor(material*128.+.5),128.);
      return slot<.5?power:mod(floor(servicePower/exp2(slot-1.)),2.);
    }
    uniform mat3 equatorial;
    uniform vec4 skyClock;
    uniform vec3 events;
    uniform sampler2D skyAtlas;
    float mist(vec2 p){return texture2D(skyAtlas,vec2((p.x+.5)/256.,(mod(p.y+.5,256.)+1.)/512.)).r;}
    float billow(vec2 p,float q){
      mat2 r=mat2(1.64,1.29,-1.29,1.64);
      float f=.49*mist(p)+.255*mist(r*p+12.);
      if(q<.5)return f+.1275;
      p=r*r*p+27.;
      f+=.139*mist(p)+.07*mist(r*p);
      if(q<1.5)return f+.023;
      return f+.032*mist(r*r*p)+.014*mist(r*r*r*p);
    }
    float spot(float d,float width){
      float w=min(12.,d/width);
      return exp2(-1.55*w*w);
    }
    float planet(vec3 p,vec3 axis,float px){
      float d=length(p-axis)/px;
      return spot(d,1.02)+.16*spot(d,2.2);
    }
    vec3 starlight(vec3 p,float px,float q){
      vec2 xy=p.xy*(63.*inversesqrt(1.+abs(p.z)))+vec2(p.z<0.?64.:192.,64.);
      vec4 s=texture2D(skyAtlas,(floor(xy)+vec2(.5,260.5))/vec2(256.,512.));
      // Invert the chart for angular distance, including near the equator.
      vec2 uv=(floor(xy)+s.rg-vec2(p.z<0.?64.:192.,64.))/63.;
      float u=dot(uv,uv);
      vec3 center=vec3(uv*sqrt(max(0.,2.-u)),(1.-u)*sign(p.z));
      float d=length(p-center)/px;
      float b=s.b*s.b*(1.3-.3*s.b);
      vec3 c=mix(vec3(.63,.79,1.),vec3(1.,.81,.62),s.a);
      c*=b*(1.12*spot(d,.62+.27*b)+.115*b*spot(d,1.65));
      // Jupiter, Mars, Venus. Fixed illustrative elongations, no planetary discs.
      c+=vec3(1.,.91,.73)*planet(p,normalize(vec3(.257,.902,.346)),px);
      c+=vec3(1.,.51,.31)*planet(p,normalize(vec3(-.916,.37,.155)),px)*.81;
      c+=vec3(1.,.97,.91)*planet(p,normalize(vec3(.74,-.61,-.27)),px);
      if(q>.5){
        float lat=dot(p,vec3(-.86767,-.19808,.45598));
        vec2 lane=vec2(p.x+p.z*.55,p.y+.21*p.z)*11.;
        float dust=billow(lane,q);
        float body=spot(lat,.195)*(.2+1.2*dust)+spot(lat+.03,.068)*dust;
        body*=1.-.74*spot(lat-.05*dust,.025);
        c+=vec3(.044,.052,.074)*body*(.5+smoothstep(.28,.66,dust));
      }
      return c;
    }
    vec3 transient(vec3 r,float t,float px){
      vec3 c=vec3(0.);
      float south=dot(r.xz,vec2(-.415,-.91)),x=dot(r.xz,vec2(-.91,.415));
      if(south>.48&&events.x>0.){
        float fold=.22+.075*sin(6.*x+t*.033)+.03*mist(vec2(x*12.,t*.025));
        float y=r.y-fold;
        float curtain=x*49.+y*5.+3.*mist(vec2(x*13.,t*.021));
        float ray=.16+.62*mist(vec2(curtain,t*.051))+.27*mist(vec2(curtain*2.7,t*.07));
        c+=events.x*ray*smoothstep(.48,.88,south)*smoothstep(-.065,.035,y)*
          (vec3(.028,.163,.126)*spot(y,.118)+vec3(.12,.038,.078)*spot(y-.138,.152));
      }
      if(south>0.&&events.y>0.&&events.y<1.){
        float k=events.y;
        vec2 delta=vec2(x*events.z,r.y)-vec2(.34-.54*k,.72-.36*k);
        float tail=dot(delta,vec2(.83205,.5547)),across=dot(delta,vec2(-.5547,.83205));
        float shape=smoothstep(-px*2.,px,tail)*spot(tail,.072)*spot(across,px*.76);
        c+=vec3(.76,.87,1.)*shape*smoothstep(0.,.22,k)*(1.-smoothstep(.64,1.,k));
      }
      return c;
    }
    vec3 coast(vec3 r){
      float t=show.w,h=max(0.,r.y),a=skyClock.y,px=clamp(skyClock.z,.00032,.004);
      float q=detailLevel*skyClock.w;
      float day=smoothstep(-.105,.15,a),blue=smoothstep(.015,.49,a);
      float after=smoothstep(-.25,-.01,a)*(1.-blue);
      float night=1.-smoothstep(-.21,.025,a);
      vec3 east=vec3(-.91,0.,.415);
      // At dawn the venue blends its key light back to a night fill.
      // Continue the original solar arc through that interval.
      vec3 sun=normalize(east*skyClock.x+vec3(-.18,.93,.32)*a);
      sun=normalize(mix(sun,normalize(solar),smoothstep(.09,.2,a)));
      vec3 p=r*equatorial;
      vec3 moon=normalize(vec3(-.565,.777,.276));
      float ds=length(r-sun),dm=length(p-moon);
      float facing=spot(ds,.88);
      float air=exp2(-h*5.7);
      vec3 sea=mix(vec3(.061,.103,.155),vec3(.71,.837,.887),day);
      vec3 high=mix(vec3(.009,.017,.052),vec3(.061,.311,.61),day);
      high=mix(high,mix(vec3(.18,.129,.298),vec3(.089,.20,.394),smoothstep(-.5,.5,skyClock.x)),after*.84);
      sea=mix(sea,mix(vec3(.72,.467,.486),mix(vec3(1.,.446,.165),vec3(1.,.651,.37),smoothstep(-.5,.5,skyClock.x)),facing),after*.83);
      vec3 sky=mix(high,sea,.58*air+.42*pow(1.-h,1.7));
      sky+=after*(.35+.65*facing)*vec3(.24,.072,.046)*spot(h-.135,.184);
      sky+=day*vec3(.22,.188,.139)*spot(ds,.52);
      sky+=vec3(.32,.284,.19)*smoothstep(-.08,.042,a)*(spot(ds,.114)+.76*spot(ds,.014));
      sky+=vec3(.75,.73,.61)*(1.-smoothstep(.00465-px*.6,.00465+px*.6,ds))*smoothstep(-.012,.005,a);
      if(night>.001&&r.y>0.){
        vec3 stars=starlight(p,px,q)+transient(r,t,px);
        float lunar=dot(moon,vec3(equatorial[0].y,equatorial[1].y,equatorial[2].y));
        vec3 glow=vec3(.119,.147,.19)*(spot(dm,.175)+1.12*spot(dm,.044)+1.45*spot(dm,.012));
        sky+=night*(stars*smoothstep(.008,.26,h)+glow*smoothstep(-.08,.115,lunar));
        if(dm<.009){
          float z=sqrt(max(0.,1.-dm*dm/.0000207));
          float maria=.84+.15*mist((p.xy-moon.xy)*562.);
          vec3 ivory=mix(vec3(1.,.63,.31),vec3(1.,.963,.843),smoothstep(.02,.23,h));
          float phase=smoothstep(-.11,.12,.84*z+.49*(p.x-moon.x)/.00455);
          sky=mix(sky,ivory*maria*(.71+.5*z)*phase+glow*.35,
            night*(1.-smoothstep(.00455-px*.58,.00455+px*.58,dm))*smoothstep(.0,.035,h));
        }
      }
      if(h>.004){
        // Intersections in world metres. Only the air layers inherit eye translation.
        vec2 wind=vec2(t*.005,t*.0017),dir=r.xz/max(.028,h);
        vec2 low=(eye.xz+dir*max(45.,960.-eye.y))*.0029+wind+vec2(.345,-.79);
        float mass=billow(low,q);
        float cloud=smoothstep(.483,.723,mass)*smoothstep(.018,.19,h);
        float veil=0.;
        if(q>.5){
          vec2 upper=(eye.xz+dir*max(180.,4400.-eye.y))*vec2(.00063,.00174)-wind*.32;
          veil=smoothstep(.47,.745,billow(upper,1.))*.39*smoothstep(.025,.23,h);
        }
        float edge=spot(mass-.57,.127);
        vec3 deck=mix(vec3(.046,.062,.103)+air*vec3(.037,.052,.068),
          mix(vec3(.975,.989,1.),vec3(.482,.622,.756),smoothstep(.536,.84,mass)),day);
        deck+=night*vec3(.11,.15,.19)*spot(dm,.49)*edge;
        deck=mix(deck,vec3(.376,.294,.435)+mix(vec3(.83,.254,.064),vec3(.75,.414,.193),smoothstep(-.5,.5,skyClock.x))*edge*(.23+.77*facing),after*.88);
        float cover=veil+cloud*(.94-veil);
        // The bright lunar core still transmits through the thin edges of clouds.
        sky=mix(sky,deck,cover*(1.-.64*night*spot(dm,.01)*(1.-smoothstep(.78,.94,cover))));
      }
      vec2 bank=(eye.xz+r.xz*2200.)*.003+vec2(t*.002,0.);
      float haze=mist(bank)*.24+.21;
      sky=mix(sky,mix(vec3(.04,.076,.118),vec3(.62,.745,.83),mood.x),
        clamp(haze*spot(h,.057)+smoothstep(.0,.18,-r.y),0.,1.));
      // Static sub-LSB grain, independent of animation and camera passes.
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      return sky+(grain-.5)/255.;
    }
    void main(){
      if(kind>89.){
        gl_FragColor=vec4(coast(normalize(world)),1.);
        return;
      }
      float power=show.x;
      float t=show.w;
      vec4 c=dye;float taskFalloff=max(0.,c.a-1.);c.a=min(1.,c.a);
      // Preserve the night haze. In daylight keep the full venue clear
      // so the far treeline and people at the services keep their colour.
      float fog=smoothstep(16.+14.*mood.x,80.+64.*mood.x,max(0.,distanceToEye-mood.z*max(0.,eye.y-12.)*.97));
      float dist=length(uv-.5)*2.;
      float day=mood.x, pitch=mood.y, night=1.-day;
      float highMap=mood.z*smoothstep(33.,105.,eye.y);
      if(outside>.5){
        // Haze lives in the distance. An overhead survey needs a clear view
        // of both sides of the highway, even when the camera is high.
        float gap=distanceToEye-mood.z*max(0.,eye.y-16.)*.98;
        // One regional veil for solid wood and alpha foliage, with the coastal ground's daytime range.
        float clearDay=smoothstep(.17,.65,day);
        fog=smoothstep(mix(29.,62.,clearDay),mix(162.,164.,clearDay),gap)*(1.-.76*highMap);
      }else fog*=1.-.88*highMap;
      // Local pools follow the built anchors. Regional scenery uses a separate fill.
      vec3 lit;
      float camp=0.,bar=0.;
      if(outside<.5){
      camp=pool(anchors.zw,7.);
      lit=mix(vec3(.18,.207,.278),vec3(1.06,1.08,1.02),day)+
        (vec3(.81,.45,.135)*camp+vec3(.17,.31,.49)*pool(production.xy,4.9))*night*power;
      if(night>0.&&production.z<100.)lit+=vec3(.45,.30,.19)*night*pool(production.zw,3.35)*max(0.,1.-abs(world.y-5.087)*.32);
      if(servicePower>.5&&night>0.){
        bar=servicePool(serviceX[0],serviceZ[0],5.);
        lit+=night*(vec3(.74,.51,.22)*bar+
          vec3(.246,.159,.083)*servicePool(serviceX[1],serviceZ[1],4.2)+
          vec3(.09,.138,.160)*servicePool(serviceX[2],serviceZ[2],3.8));
      }
      if(detailLevel>.5){
      lit+=power*night*(vec3(.26,.17,.083)*(pool(anchors.zw+vec2(-3.1,4.9),4.3)+pool(anchors.zw+vec2(4.4,4.9),4.4))+
          vec3(.013,.185,.174)*pool(vec2(-52.1,8.),4.2)+
          vec3(.32,.22,.112)*pool(arts.xy,5.2)+vec3(.23,.137,.33)*pool(arts.zw,5.6));
      }
      }else lit=mix(vec3(.388,.461,.592),vec3(1.08,1.07,.97),day)+highMap*vec3(.32,.27,.195);
      // Local under-canopy strip: use the same switch as the matching fixture, never an
      // exposure, culling, shadow-slot or scenery flag. The asset bounds contain all task fill.
      if(outside<.5&&taskFalloff>0.){
        float slot=floor(fract(kind)*128.+.5);
        vec3 taskTint=slot<3.5?vec3(.54,.39,.23):slot<6.5?vec3(.91,.78,.59):vec3(.29,.44,.43);
        lit+=taskTint*taskFalloff*fixturePower(kind,power)*(1.-.65*day);
      }
      if(outside<.5&&(kind<1.5||(kind>2.5&&kind<4.5)||(kind>8.5&&kind<19.5)||kind>24.5))
        lit+=raveField(world);
      vec2 p2=world.xz;
      if(kind<.5){
        c.rgb*=lit;
      }else if(kind<1.5){
        c*=texture2D(cloth,uv);c.rgb*=lit;
      }else if(kind<2.5){
        float standby=kind>2.001?.115:.22;
        c.rgb*=mix(standby,1.,fixturePower(kind,power));
      }else if(kind<3.5){
        c*=texture2D(cloth,uv);
        float warp=detailLevel<.5?0.:sin(world.y*120.+world.z*17.)*sin(world.x*97.+world.z*71.);
        c.rgb*=(lit+vec3(.17*fixturePower(kind,power)*night))*(.985+.025*warp);
      }else if(kind<4.5){
        float seed=noise(world.xz*2.+world.y*.6);
        float grain=detailLevel<.5?.5:noise(vec2((world.x+world.z)*105.+seed*6.,world.y*3.1));
        float pore=detailLevel<1.5?.5:noise(vec2((world.z+world.x)*37.+seed*4.,world.y*.77));
        c.rgb*=lit*(.69+.21*grain+.18*seed+.21*pore);
      }else if(kind<5.5){
        // A powered lantern has a bright core and a much dimmer scattering skirt.
        float core=pow(max(0.,1.-dist),6.);
        if(kind>5.125){
          // The wash does not need the scenery circuit or look-at-lamp exposure.
          // Do not add this optical signal to irradiance, NPC light or the laser grid.
          c.a*=(.87*core+.49*pow(max(0.,1.-dist),2.45))*
            (1.-.85*day)*(1.-.46*fog)*(1.-smoothstep(91.,153.,distanceToEye));
          c.rgb=mix(c.rgb,vec3(1.),core*.43)*1.53;
        }else{
          c.a*=(pow(max(0.,1.-dist),2.6)+core*.42)*fixturePower(kind,power)*(1.-day*.86);
          c.rgb*=1.3;
        }
      }else if(kind==6.375){
        float y=1.-uv.y;
        float phase=t*3.1+world.z*1.3;
        float bend=y*(.105*sin(phase-y*6.)+.045*sin(phase*1.72-y*9.));
        float width=.31*sqrt(max(0.,1.-y))*(.85+.15*sin(phase+y*7.));
        float radial=abs(uv.x-.5-bend)/max(.015,width);
        float density=(1.-smoothstep(.34,1.,radial))*smoothstep(0.,.12,y)*(1.-smoothstep(.62+.08*sin(phase),1.,y));
        float core=(1.-smoothstep(.05,.70,radial))*(1.-smoothstep(.15,.69,y));
        c.rgb=mix(vec3(.93,.36,.075),vec3(1.,.89,.61),core);
        c.a*=density;
      }else if(kind==6.25){
        float drift=.13*sin((1.-uv.y)*6.-t*1.1);
        float along=clamp(uv.y,0.,1.);
        float wisp=max(0.,1.-abs(uv.x-.5-drift)*4.);
        c.a*=wisp*wisp*sin(along*3.14159)*(.43+.57*night);
      }else if(kind<6.5){
        // Soft contact shadows, strongest at the feet, lighter under the noon fill.
        float contact=max(0.,1.-dist*dist);
        c.a*=(detailLevel<1.5?contact:contact*contact*(2.-contact))*(1.-.1*day);
      }else if(kind<7.5){
        c.a*=power*(1.-uv.y*.9)*smoothstep(0.,.45,min(uv.x,1.-uv.x));
      }else if(kind<8.5){
        c.rgb*=1.05;
      }else if(kind<9.5){
        c*=texture2D(cloth,uv);c.rgb*=power*.65;
      }else if(kind<10.5){
        c.a*=max(0.,1.-dist*dist)*power;c.rgb*=.85;
      }else if(kind<12.5){
        float v=hash(floor(world.xz*59.));
        float dust=(detailLevel<.5?.16:noise(world.xz*3.7)*.32)+noise(world.xz*1.1)*.52;
        c.rgb*=lit*(.53+.21*v+.68*dust);
        if(kind>11.1&&kind<11.5){
          float trail=min(uv.x,1.-uv.x)+.35*dust-.164;
          c.a*=smoothstep(0.,.41,trail)*smoothstep(.02,.91,uv.y+.32*dust-.12);
        }else if(kind<11.5)c.a*=smoothstep(0.,.26,min(uv.x,1.-uv.x)+.18*dust-.088);
        else c.a*=smoothstep(0.,.6,1.-dist+.16*dust);
      }else if(kind<14.5){
        vec4 leaf=texture2D(leaves,uv);
        if(leaf.a<.41)discard;
        if(eye.y>10.&&distanceToEye<min(12.,(eye.y-10.)*1.32)&&mood.z>.5)discard;
        vec3 green=leaf.rgb*vec3(.8,.94,1.13)/max(.62,leaf.a);
        float moon=smoothstep(3.,13.,world.y);
        c.rgb*=green*mix(vec3(.115,.205,.367)+vec3(.24,.26,.37)*moon+
          vec3(.41,.34,.12)*camp+
          vec3(.06,.155,.16)*bar,vec3(.89,1.,.87)*(.81+.31*moon),day);
        if(kind>13.5)c.rgb+=vec3(.046,.075,.054)+green*vec3(.27,.29,.12)*night;
        c.rgb+=green*(highMap*vec3(.185,.124,.108)+outside*vec3(.073,.089,.042));
        if(outside>.5){
          float depth=smoothstep(5.,38.,world.y);
          vec3 rim=vec3(.77,.89,1.);
          c.rgb=mix(c.rgb,c.rgb*rim,depth*.85);
          c.rgb=mix(c.rgb,c.rgb*vec3(1.05,.86,.82),highMap);
        }else{
          vec3 matchForest=vec3(1.22,.94,.69)*c.rgb+green*vec3(.065,.052,.021);
          c.rgb=mix(c.rgb,matchForest,.56*highMap);
        }
      }else if(kind<16.5){
        c.rgb*=lit*(.94+.11*hash(floor((p2+world.y*.85)*370.)));
        if(kind>15.5)c.rgb+=vec3(.066,.074,.085)*(power+.45)*smoothstep(.59,1.,uv.y);
      }else if(kind<17.5){
        float rib=.9+.06*sin(world.y*113.+world.x*71.+world.z*98.);
        c.rgb*=lit*rib;
      }else if(kind<18.5){
        c.a*=pow(max(0.,1.-dist*dist),2.)*power*(1.-.89*day);
      }else if(kind<19.5){
        float n=noise(vec2((p2.x+p2.y)*41.,world.y*4.));
        float vein=noise(vec2((p2.x+p2.y)*119.+n*6.,world.y*3.1));
        c.rgb*=lit*(.35+.47*n+.38*vein);
      }else if(kind>28.5&&kind<29.5){
        vec4 printInk=texture2D(caderno,uv);
        // The solid rim closes the mesh. Keep dark enamel inside its contour.
        vec3 enamel=mix(vec3(.038,.092,.112),printInk.rgb,smoothstep(.06,.42,printInk.a));
        c.rgb*=enamel*(lit+night*vec3(.26,.217,.13));
      }else if(kind>27.5){
        vec2 rock=world.xz+world.y*vec2(.45,.87);
        float grain=(detailLevel<.5?.125:noise(rock*14.)*.25)+noise(rock*2.7)*.48+noise(rock*.76)*.62;
        c.rgb*=lit*(.406+.82*grain);
        c.rgb=mix(c.rgb,c.rgb*vec3(.65,1.07,.51),smoothstep(.61,.93,grain)*smoothstep(1.,3.,world.y));
      }else if(kind>26.5){
        vec4 palm=texture2D(signs,uv);
        if(palm.a<.33)discard;
        c.rgb*=palm.rgb*lit*vec3(1.06,1.13,1.16)/max(.74,palm.a);
      }else if(kind>25.5){
        float stripe=smoothstep(.52,.85,uv.y);
        c.rgb*=mix(lit,vec3(1.25,1.04,.83),.46*stripe);
        c.rgb+=vec3(.085,.14,.18)*stripe;
      }else if(kind>24.5){
        // Hand-laid barrel tiles and the shadow under their lip.
        vec2 brick=uv*vec2(34.,11.);
        float ridge=.89+.124*cos(brick.x*6.28318);
        float lap=.84+.16*smoothstep(.0,.18,fract(brick.y));
        c.rgb*=lit*mix(ridge*lap*(.93+.155*hash(floor(brick))),.89,smoothstep(14.,70.,distanceToEye));
      }else if(kind>23.5){
        c.rgb*=mix(vec3(.72,.76,.79),vec3(1.04),day+.2*highMap);
      }else if(kind>22.5){
        vec2 pt=world.xz;float along=(pt.x-pt.y)*.70710678;
        float coast=136.+4.8*cos(along*.064)+2.4*sin(along*.103)-1.7*cos(along*.126);
        float d=(pt.x+pt.y)*.70710678-coast;
        float swell=.61*sin(t*1.08+along*.084)+.2*sin(t*1.56-along*.31);
        // Swell bends into the shallows. Farther out the wave fronts run
        // freely across the bay instead of copying every bend of the beach.
        float offshore=smoothstep(4.,45.,d);
        float crossSea=mix(d,d+coast-136.,offshore);
        float salt=noise(vec2(along*.98,d*2.8+t*.84));
        float ripple=detailLevel<.5?salt:noise(vec2(along*1.82+crossSea*.54-t*.54,crossSea*4.2+t*1.05));
        float breeze=noise(vec2(along*.22+crossSea*.33,crossSea*.51-t*.44));
        float ride=d+swell+salt*.75+.32*ripple;
        float foam=1.-smoothstep(.14,1.12,abs(ride-1.04));
        float breakers=smoothstep(.71,.986,sin(crossSea*1.54+t*1.19+1.36*salt+.39*swell+2.*breeze))*(1.-smoothstep(2.,14.,d));
        float waves=detailLevel<.5?breeze:noise(vec2(along*.57+t*.34,crossSea*2.34+t*.58))*.47+breeze*.25+ripple*.28;
        float crest=smoothstep(.662,.87,waves);
        float sun=clamp(day+.54*highMap,.0,1.);
        vec3 bank=mix(vec3(.088,.379,.412),vec3(.21,.765,.713),sun);
        vec3 bay=mix(vec3(.025,.131,.217),vec3(.065,.332,.445),sun);
        c.rgb=mix(bank,bay,smoothstep(.1,25.,d));
        float textureFade=1.-smoothstep(10.,125.,d);
        c.a*=mix(.61,1.,smoothstep(4.,19.,d));
        c.rgb+=(vec3(.173,.247,.24)*(waves-.46)+vec3(.54,.73,.8)*crest*.51)*(.14+.86*textureFade);
        // Analytic sky reflection. The water pass never renders the scene a second time.
        if(detailLevel>1.5){
          vec3 view=normalize(eye-world);
          vec2 slope=vec2(ripple-.5,breeze-.5)*.21*(.25+.75*textureFade);
          if(detailLevel>2.5)slope+=.042*vec2(sin(along*2.8+t),cos(crossSea*3.1+t*1.8))*textureFade;
          vec3 n=normalize(vec3(slope.x,1.,slope.y));
          float grazing=1.-clamp(dot(n,view),0.,1.);
          float fresnel=.024+.976*pow(grazing,5.);
          vec3 ray=reflect(-view,n);
          vec3 horizon=mix(vec3(.094,.152,.262),vec3(.75,.84,.91),day);
          vec3 zenith=mix(vec3(.021,.04,.102),vec3(.19,.465,.7),day);
          vec3 reflected=mix(horizon,zenith,smoothstep(.0,.72,ray.y));
          float gleam=max(0.,dot(ray,normalize(solar)));
          reflected+=mix(vec3(.16,.25,.41),vec3(1.,.86,.59),day)*pow(gleam,detailLevel>2.5?138.:66.);
          c.rgb=mix(c.rgb,reflected,min(.76,fresnel*(1.-highMap*.86)));
        }
        c.rgb=mix(c.rgb,vec3(.74,.895,.872),clamp((foam+breakers*.58)*(.24+.49*salt+.67*ripple),0.,1.));
        c.rgb=mix(c.rgb,vec3(.08,.15,.217)+sun*vec3(.28,.34,.34),smoothstep(100.,540.,distanceToEye)*(1.-.9*highMap));
      }else if(kind>21.5){
        c*=texture2D(signs,uv);c.rgb*=.85+.18*day;
      }else if(kind>20.5){
        c=texture2D(led,uv);
        c.rgb*=mix(.97,1.035,step(.23,fract(uv.x*176.))*step(.22,fract(uv.y*40.)));
      }else{
        c.a*=pow(max(0.,1.-dist*dist),2.2)*(1.-.79*day)*(1.-fog);
      }
      // Local reflected footprint, not an ambient fill; fog still attenuates it.
      c.rgb+=raveSurfaceCoat*(.74+.26*sqrt(clamp(c.rgb,vec3(0.),vec3(1.))));
      if(c.a<.012)discard;
      if(kind<4.9||kind>7.1&&kind<19.5||kind>21.5&&kind<22.5||kind>23.5)c.rgb=mix(c.rgb,mix(vec3(.04,.076,.118),vec3(.62,.745,.83),day),fog*.84);
      gl_FragColor=c;
    }`;
  // Local east, north and up. The coast is represented by latitude 27 S.
  // A fixed summer sky keeps the same stars across saves without a civil date.
  const rad=Math.PI/180, east=[-.91,0,.415], north=[.415,0,.91];
  function equator(minute){
    const t=(105+minute*.25)*rad,c=Math.cos(t),s=Math.sin(t);
    const u=Math.cos(27*rad),v=Math.sin(27*rad);
    const axis=(e,n,h)=>[east[0]*e+north[0]*n,h,east[2]*e+north[2]*n];
    return [...axis(-s,v*c,u*c),...axis(c,v*s,u*s),...axis(0,u,-v)];
  }
  function sphere(ra,dec){
    const r=Math.cos(dec*rad);
    return [r*Math.cos(ra*rad),r*Math.sin(ra*rad),Math.sin(dec*rad)];
  }
  // Equal-area hemispheres, one sparse, sub-texel emitter per occupied cell.
  // Random stars stay inside their cells. The principal stars use RA/Dec.
  function starMap(){
    let seed=871142;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const bytes=new Uint8Array(256*128*4);
    for(let i=0;i<bytes.length;i+=4)if(random()<.31){
      bytes[i]=48+random()*159;bytes[i+1]=48+random()*159;
      bytes[i+2]=30+175*Math.pow(random(),4);bytes[i+3]=random()*255;
    }
    // Crux, Centaurus, Carina, Canis Major, Orion, Scorpius and bright guides.
    for(const [ra,dec,b,w] of [
      [186.65,-63.10,249,22],[191.93,-59.69,239,30],[187.79,-57.11,233,226],
      [183.79,-58.75,214,39],[185.34,-60.40,165,215],[219.90,-60.83,255,167],
      [210.96,-60.37,241,25],[95.99,-52.70,255,134],[138.30,-69.72,220,37],
      [101.29,-16.72,255,91],[104.66,-28.97,225,25],[95.67,-17.96,212,43],
      [88.79,7.41,251,248],[78.63,-8.20,252,39],[81.28,6.35,223,44],
      [85.19,-1.94,229,34],[84.05,-1.20,227,33],[83.00,-.30,217,29],
      [86.94,-9.67,212,40],[247.35,-26.43,244,255],[263.40,-37.10,221,23],
      [24.43,-57.24,246,57],[344.41,-29.62,236,100],[68.98,16.51,238,240],
      [37.95,89.26,219,174],[114.83,5.22,249,155],[201.3,-11.16,237,63]
    ]){
      const [x,y,z]=sphere(ra,dec),r=63/Math.sqrt(1+Math.abs(z));
      const a=(z<0?64:192)+r*x,beta=64+r*y,i=4*(Math.floor(a)+256*Math.floor(beta));
      bytes.set([Math.round(a%1*255),Math.round(beta%1*255),b,w],i);
    }
    return bytes;
  }
  function skyEvents(time,night,minute){
    const slot=Math.floor(time/157),age=time-slot*157;
    const side=slot%2?1:-1;
    const meteor=(age-53-(slot*37+17)%81)/1.05;
    const phase=(time%371-119)/58;
    // Artistic exception, one eligible festival night in 97. Smooth fade at both ends.
    const distance=Math.abs(minute-1320);
    const fade=Math.min(1,distance/32);
    const aurora=night%97===37&&phase>0&&phase<1?Math.sin(Math.PI*phase)**2*fade:0;
    return [aurora,meteor,side];
  }
  function heavens(gl,program){
    const uniform=name=>gl.getUniformLocation(program,name);
    const eq=uniform('equatorial'),clock=uniform('skyClock'),events=uniform('events');
    // WebGL1 guarantees eight fragment units. Keep both sky data sources
    // in one texture and reserve unit 6 for the decoration enamel.
    const skyLocation=uniform('skyAtlas'),skyTexture=gl.createTexture(),row=256*4;
    let seed=941;
    const noise=Uint8Array.from({length:262144},()=>((seed=Math.imul(1664525,seed)+1013904223)>>>24));
    const bytes=new Uint8Array(row*512);
    // Duplicate wrap rows so interpolation remains seamless. The star plane
    // reads texel centers (despite the shared linear filter).
    bytes.set(noise.subarray(255*row),0);
    bytes.set(noise,row);
    bytes.set(noise.subarray(0,row),257*row);
    bytes.set(starMap(),260*row);
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,skyTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,512,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    let lastMinute,lastTime,lastNight;
    const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;
    return {
      bind(opt,s){
        const m=s.skyMinute??1320;
        if(lastMinute!==m||lastTime!==opt.time||lastNight!==s.skyNight){
          lastMinute=m;lastTime=opt.time;lastNight=s.skyNight;
          gl.uniformMatrix3fv(eq,false,equator(m));
          gl.uniform3fv(events,skyEvents(opt.time,s.skyNight||1,m));
        }
        const angle=(m-340)*Math.PI/790,alt=Math.sin(angle);
        gl.uniform4f(clock,Math.cos(angle),alt,2*Math.tan((opt.fov||56)*rad*.5)/gl.drawingBufferHeight,precision?1:0);
        gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,skyTexture);gl.uniform1i(skyLocation,7);
        gl.activeTexture(gl.TEXTURE0);
      },
      dispose(){gl.deleteTexture(skyTexture);}
    };
  }

  function create(gl) {
    const illumination=root.PVT_RAVE_IRRADIANCE.context(gl);
    function makeProgram(){
      const p=gl.createProgram();
      try{
        const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;
        const fragment=(precision?fragmentShader:fragmentShader.replace('highp float','mediump float'));
        for(const [type,src] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragment]]){
          const shader=gl.createShader(type);
          try{
            illumination.compile(shader,type,src,'mesh');
            if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
            gl.attachShader(p,shader);
          }finally{gl.deleteShader(shader);}
        }
        gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        return p;
      }catch(error){gl.deleteProgram(p);throw error;}
    }
    const program=makeProgram(),sky=heavens(gl,program);
    const print=atlas(),film=ledCanvas(),tex=gl.createTexture(),led=gl.createTexture(),leaves=gl.createTexture(),stride=44;
    const signs=gl.createTexture(),caderno=gl.createTexture();
    gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,caderno);
    const ink=root.PVT_RAVE_DECOR_ART?.texture?.();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,ink?2048:1,ink?1024:1,0,gl.RGBA,gl.UNSIGNED_BYTE,ink||new Uint8Array(4));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    const inkLoc=gl.getUniformLocation(program,'caderno');
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,signs);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,root.PVT_RAVE_PAISAGEM?.atlas()||print.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,leaves);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,root.PVT_RAVE_GROVE.texture());
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.activeTexture(gl.TEXTURE0);
    const loc=Object.fromEntries(['vp','eye','cloth','show','leaves','mood','anchors','production','servicePower','arts','led','signs','outside','solar','detailLevel','lensNdc'].map(k=>[k,gl.getUniformLocation(program,k)]));
    const field=root.PVT_RAVE_LIGHT_CUE.field(gl,program);
    const svcX=gl.getUniformLocation(program,'serviceX[0]'),svcZ=gl.getUniformLocation(program,'serviceZ[0]');
    const svcPx=new Float32Array(9),svcPz=new Float32Array(9);
    let serviceSite=null,servicePower=-1;

    const attrs=[['xyz',3,0],['tint',4,12],['st',2,28],['params',2,36]].map(([key,n,off])=>[gl.getAttribLocation(program,key),n,off]);
    const fixed=[],moving=[],sectors=[],visible=[],visibleWater=[];
    illumination.setGeometry({fixed,sectors,leaves,signs,tex});
    function region(chunks){
      for(const {center,radius,builder,water} of chunks){
        const rows=[];upload(rows,builder);
        sectors.push({center,radius,rows,water});
        illumination.addStreet(builder);
      }
    }
    function cull(m){
      visible.length=0;visibleWater.length=0;
      // Sphere / frustum test in clip space. Offscreen town and beach
      // geometry cost no draw calls while operating inside the enclosure.
      const planes=[];
      for(const k of [0,1,2])for(const s of [-1,1]){
        const a=m[3]+s*m[k],b=m[7]+s*m[4+k],c=m[11]+s*m[8+k];
        planes.push([a,b,c,m[15]+s*m[12+k],Math.hypot(a,b,c)]);
      }
      for(const chunk of sectors){
        const [x,y,z]=chunk.center;
        if(planes.every(p=>p[0]*x+p[1]*y+p[2]*z+p[3]>=-p[4]*chunk.radius))(chunk.water?visibleWater:visible).push(chunk.rows);
      }
    }
    let ready=false,ledReady=false,lastLevel=-1;
    function upload(batch,builder,dynamic=false){
      for(let i=0;i<3;i++){
        const row=batch[i]??={buffer:gl.createBuffer(),count:0};
        const data=builder.bins[i];row.count=data.length/11;
        if(!data.length)continue;
        if(!dynamic&&i===0)illumination.measure(row,data,batch===fixed);
        gl.bindBuffer(gl.ARRAY_BUFFER,row.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,data.array.subarray(0,data.length),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
      }
    }
    function prepare(opt,s) {
      if(illumination.lastCull!==opt.vp)cull(opt.vp);
      illumination.lastCull=opt.vp;
      gl.useProgram(program);gl.uniformMatrix4fv(loc.vp,false,opt.vp);gl.uniform3fv(loc.eye,opt.eye);
      const level=root.PVT_RAVE_GRAPHICS?.profile()?.rank??1;
      gl.uniform1f(loc.detailLevel,level);
      gl.uniform1f(loc.lensNdc,6.4/Math.max(144,opt.raveFrameHeight||gl.drawingBufferHeight));
      illumination.bind(program);
      sky.bind(opt,s);
      if(level!==lastLevel){
        root.PVT_RAVE_GRAPHICS?.filterTextures([tex,signs,leaves]);
        lastLevel=level;
      }
      const mask=serviceMask(s);
      root.PVT_RAVE_VIEW?.prepare(opt,s,mask);
      field.bind();
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,caderno);gl.uniform1i(inkLoc,6);
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,signs);gl.uniform1i(loc.signs,3);
      gl.uniform4f(loc.show,s.run&&s.sceneryOn?1:0,0,0,opt.time);
      const site=s.layout.site,{land,cabin,circus}=site;
      if(site!==serviceSite||mask!==servicePower){
        servicePositions(site,mask,svcPx,svcPz);
        gl.uniform3fv(svcX,svcPx);gl.uniform3fv(svcZ,svcPz);gl.uniform1f(loc.servicePower,mask);
        serviceSite=site;servicePower=mask;
      }
      const pin=(id,x,z,fallback)=>site.frames?site.frames[id]?.at(x,z)||{x:500,z:500}:fallback;
      const pair=(uniform,a,b)=>gl.uniform4f(uniform,a.x,a.z,b.x,b.z);
      pair(loc.anchors,pin('stage',-59,s.layout.space.front,{x:-59,z:s.layout.space.front}),pin('gate',-62.4,16.1,{x:-62.4,z:16.1}));
      const plant=pin('generator',-70.1,-4.3,{x:land.generator.x,z:land.generator.z+.4});
      const fire=site.camping&&root.PVT_RAVE_CAMPING?.fire;
      gl.uniform4f(loc.production,plant.x,plant.z,fire?fire.x:500,fire?fire.z:500);
      gl.uniform4f(loc.arts,cabin?.x??400,(cabin?.z||0)+1,circus?.x??400,(circus?.z||0)+1);
      gl.uniform3fv(loc.solar,s.sun||[-.3,.8,.5]);
      gl.uniform4f(loc.mood,s.daylight||0,s.layout.space.front,s.managing?1:0,s.lightsOn?1:0);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,leaves);gl.uniform1i(loc.leaves,1);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
      if(print.update(s)||!ready){
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,print.canvas);
        gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
        ready=true;
      }
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,led);
      if(film.draw(s)||!ledReady){
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        if(!ledReady){
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,film.canvas);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
          ledReady=true;
        }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,film.canvas);
      }
      gl.uniform1i(loc.led,2);gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(loc.cloth,0);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    }
    function pass(i,waterOnly=false) {
      gl.depthMask(i===0);
      if(i||waterOnly){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,i===2?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);}
      else gl.disable(gl.BLEND);
      function paint(batch){
        const row=batch[i];if(!row?.count)return;
        gl.bindBuffer(gl.ARRAY_BUFFER,row.buffer);
        for(const [attr,n,off]of attrs){gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,n,gl.FLOAT,false,stride,off);}
        if(row.sections&&illumination.active)illumination.drawVisible(row);
        else gl.drawArrays(gl.TRIANGLES,0,row.count);
      }
      if(!waterOnly){gl.uniform1f(loc.outside,0);paint(fixed);paint(moving);}
      gl.uniform1f(loc.outside,1);
      for(const batch of waterOnly?visibleWater:visible)paint(batch);
      for(const [attr] of attrs)gl.disableVertexAttribArray(attr);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
    const count=rows=>rows.reduce((a,b)=>a+b.count/3,0);
    return {install:b=>{root.PVT_RAVE_VIEW?.install(b);upload(fixed,b);illumination.invalidate();},move:b=>upload(moving,b,true),prepare,pass,region,
      stats:()=>({staticTriangles:count(fixed),dynamicTriangles:count(moving),regionTriangles:sectors.reduce((n,s)=>n+count(s.rows),0),
        visibleRegionTriangles:visible.reduce((n,s)=>n+count(s),0)}),
      dispose(){illumination.dispose();sky.dispose();field.dispose();for(const b of fixed.concat(moving,sectors.flatMap(s=>s.rows)))gl.deleteBuffer(b.buffer);
        for(const t of [tex,led,leaves,signs,caderno])gl.deleteTexture(t);gl.deleteProgram(program);}};
  }
  root.PVT_RAVE_MESH=Object.freeze({build,create,add,mix,tint,normal,TAU,ledCue,ledCanvas,serviceLamp,servicePowered});
})(globalThis);
