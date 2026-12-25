/* Reações do público. Camada visual; a rota e o humor continuam sendo autoridades. */
(function(root){
  'use strict';
  const style=Object.freeze({
    frustration:{life:1.95,priority:4,rise:.06,spread:.12},
    peak:{life:2.65,priority:3,rise:.23,spread:.38},
    happiness:{life:3.15,priority:2,rise:.14,spread:.17},
    calm:{life:3.50,priority:1,rise:.035,spread:.04},
    fulfilled:{life:2.45,priority:5,rise:.21,spread:.20},
    trance:{life:7,priority:1},
    fatigue:{life:3.8,priority:1}
  });
  const unit=x=>Math.min(1,Math.max(0,x));
  function ease(x){const t=unit(x);return t*t*(3-2*t);}
  const fade=(t,a,b)=>ease(t/a)*ease((1-t)/b);
  const icon={bang:0,atom:1,redSmile:2,pinkSmile:3,purpleSmile:4,rest:5,thanks:6,like:7,trance:8,tranceOrb:9,fatigueMoon:10,fatigueCloud:11};
  // Composições aprovadas em qa/r30-sol-catalogo-reacoes/DIRECAO-VISUAL.md.
  const compositions={
    frustration:[
      {icon:icon.bang,x:-.32,y:.18,depth:-.05,size:.28,angle:.57},
      {icon:icon.bang,x:.02,y:.37,depth:.02,size:.50,angle:-.10},
      {icon:icon.bang,x:.32,y:.23,depth:.09,size:.38,angle:-.61}
    ],
    peak:[
      {icon:icon.atom,x:-.015,y:.12,depth:.11,size:.13,angle:.12},
      {icon:icon.atom,x:-.135,y:.22,depth:.02,size:.19,angle:-.15,delay:.13},
      {icon:icon.atom,x:.13,y:.23,depth:.09,size:.17,angle:.16,delay:.21},
      {icon:icon.atom,x:-.27,y:.34,depth:-.10,size:.19,angle:.18,delay:.31},
      {icon:icon.atom,x:.24,y:.34,depth:.01,size:.21,angle:-.18,delay:.39},
      {icon:icon.atom,x:.01,y:.44,depth:-.06,size:.235,angle:.06,delay:.49}
    ],
    happiness:[
      {icon:icon.redSmile,x:-.29,y:.20,depth:-.04,size:.29,angle:.13},
      {icon:icon.pinkSmile,x:0,y:.37,depth:.08,size:.33,angle:0,delay:.12},
      {icon:icon.purpleSmile,x:.29,y:.22,depth:.02,size:.30,angle:-.13,delay:.24}
    ],
    calm:[
      {icon:icon.thanks,x:-.235,y:.17,depth:-.04,size:.25,angle:.06},
      {icon:icon.rest,x:0,y:.30,depth:.04,size:.27,angle:0},
      {icon:icon.thanks,x:.235,y:.17,depth:.07,size:.25,angle:-.06}
    ],
    fulfilled:[
      {icon:icon.like,x:-.24,y:.17,depth:-.04,size:.26,angle:.18},
      {icon:icon.like,x:0,y:.32,depth:.08,size:.34,angle:0,delay:.10},
      {icon:icon.like,x:.25,y:.19,depth:.02,size:.28,angle:-.18,delay:.22}
    ]
  };

  function expression(p){
    if(p.mood==='incomodo')return 'frustration';
    if(p.mood==='euforia')return 'peak';
    if(p.mood==='alegria')return 'happiness';
    if(p.mood==='calma'&&p.resting)return 'calm';
    if(p.mood==='fadiga')return 'fatigue';
    return '';
  }

  const pacing=Object.freeze({dwell:55,personalGap:175,globalMin:25,globalJitter:17,replayGap:4.5});
  function mix(x){x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296;}
  const canReplay=mood=>mood==='calm'||mood==='peak'||mood==='fatigue';
  function replayAt(entry,t){return t+(entry.kind==='fatigue'?46:entry.kind==='calm'?34:28)+mix(entry.seed+entry.serial*31)*12;}
  function emit(entry,kind,now){entry.kind=kind;entry.from=now+(entry.seed%37)*.008;++entry.serial;}
  function timeline(){
    const guests=new Map();
    let stamp=-Infinity,revision=0,tranceNext=-Infinity,replayNext=-Infinity,epoch=0;
    function clear(){guests.clear();stamp=-Infinity;tranceNext=replayNext=-Infinity;epoch=0;}
    function update(sample,now){
      if(!sample)return;
      if(sample.time<stamp)clear();
      if(sample.time<stamp+.23)return;
      const previous=stamp;
      stamp=sample.time;++revision;
      let replay=null, trance=null;
      for(const p of sample.people){
        const mood=expression(p);
        const stockMiss=Number.isFinite(previous)&&Number.isFinite(p.stockMissAt)&&p.stockMissAt>previous&&stamp-p.stockMissAt<.85;
        let memory=guests.get(p.id);
        if(!memory){
          memory={revision,mood,since:stamp,latch:mood,next:-Infinity,
            seed:0,kind:'',from:0,serial:0,drawn:0,floor:'',floorSince:stamp,tranceAt:-Infinity,replayAt:Infinity};
          for(let i=0;i<p.id.length;i++)memory.seed=(Math.imul(memory.seed,31)+p.id.charCodeAt(i))>>>0;
          guests.set(p.id,memory);
          memory.floor=typeof p.tranceFloor==='string'?p.tranceFloor:'';
          if(canReplay(mood))memory.replayAt=stamp+(mood==='fatigue'?10:6)+mix(memory.seed)*7;
          if(!stockMiss)continue;
        }
        memory.revision=revision;
        if(mood!==memory.mood){memory.mood=mood;memory.since=stamp;memory.replayAt=stamp+(mood==='fatigue'?10:6)+mix(memory.seed)*7;}
        const floor=typeof p.tranceFloor==='string'?p.tranceFloor:'';
        if(floor!==memory.floor){
          memory.floor=floor;memory.floorSince=stamp;
          if(memory.kind==='trance')memory.kind='';
        }
        let kind='';
        if(stamp-memory.since>=.78&&mood!==memory.latch){
          memory.latch=mood;
          kind=mood;
        }
        if(stockMiss||Number.isFinite(p.frustrationAt)&&p.frustrationAt>previous&&stamp-p.frustrationAt<.85)kind='frustration';
        if(Number.isFinite(p.fulfilledAt)&&p.fulfilledAt>previous&&stamp-p.fulfilledAt<.85)kind='fulfilled';
        const idle=!memory.kind||now-memory.from>=style[memory.kind].life;
        if(kind&&(kind!=='fatigue'||idle)&&(stamp>=memory.next||kind==='fulfilled'||stockMiss)){
          memory.next=stamp+(kind==='calm'?19:12);emit(memory,kind,now);
          if(canReplay(kind))memory.replayAt=replayAt(memory,stamp);
          continue;
        }
        if(!idle)continue;
        if(stamp>=replayNext&&stamp>=memory.next&&stamp>=memory.replayAt&&canReplay(mood)){
          if(!replay||memory.replayAt<replay.replayAt||memory.replayAt===replay.replayAt&&memory.seed<replay.seed)replay=memory;
          continue;
        }
        if(stamp>=tranceNext&&stamp>=memory.next&&floor&&stamp-memory.floorSince>=pacing.dwell&&stamp-memory.tranceAt>=pacing.personalGap){
          const score=mix(memory.seed+epoch*269);
          if(!trance||score<trance.score)trance={memory,score};
        }
      }
      if(replay){
        emit(replay,replay.mood,now);replay.replayAt=replayAt(replay,stamp);replay.next=stamp+(replay.mood==='calm'?19:12);
        replayNext=stamp+pacing.replayGap;
      }
      if(trance){
        const {memory,score}=trance;emit(memory,'trance',now);memory.tranceAt=stamp;
        tranceNext=stamp+pacing.globalMin+mix(epoch*107+memory.seed+91733)*pacing.globalJitter;++epoch;
      }
      for(const [id,memory] of guests)if(memory.revision!==revision)guests.delete(id);
    }
    return {guests,update,clear};
  }

  const verticesPerGuest=Math.max(...Object.values(compositions).map(marks=>marks.length))*6;
  const limit=5;
  const components=6;
  const columns=4,rows=4,cell=128;
  const vertexSource=`
    attribute vec3 point;
    attribute vec3 uvAlpha;
    uniform mat4 projection;
    varying vec3 sprite;
    void main(){gl_Position=projection*vec4(point,1.0);sprite=uvAlpha;}
  `;
  const fragmentSource=`
    precision mediump float;
    uniform sampler2D atlas;
    varying vec3 sprite;
    void main(){
      gl_FragColor=texture2D(atlas,sprite.xy)*sprite.z;
    }
  `;

  function dot(ctx,x,y,radius,color){
    ctx.beginPath();
    ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  }

  function bang(ctx){
    const red='#ff321b';
    ctx.fillStyle=red;
    ctx.beginPath();
    ctx.moveTo(31,6);
    ctx.lineTo(65,6);
    ctx.lineTo(59,65);
    ctx.lineTo(38,65);
    ctx.closePath();
    ctx.fill();
    dot(ctx,48,80,11,red);
  }

  function atom(ctx){
    // Núcleo, três terminais vazados e órbitas abertas do átomo da marca PVT.
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(15,64);ctx.bezierCurveTo(24,43,44,28,61,24);
    ctx.moveTo(20,44);ctx.bezierCurveTo(10,30,20,22,36,23);
    ctx.moveTo(58,23);ctx.bezierCurveTo(81,20,93,34,77,51);
    ctx.moveTo(52,14);ctx.bezierCurveTo(65,25,70,47,63,66);
    ctx.moveTo(26,53);ctx.bezierCurveTo(43,67,63,76,78,70);
    ctx.moveTo(31,73);ctx.bezierCurveTo(39,91,52,92,61,80);
    for(const [x,y] of [[48,10],[12,69],[84,69]]){
      ctx.moveTo(x+5.4,y);
      ctx.arc(x,y,5.4,0,Math.PI*2);
    }
    ctx.strokeStyle='rgba(50,204,255,.34)';
    ctx.lineWidth=8;
    ctx.stroke();
    ctx.strokeStyle='#a9f1ff';
    ctx.lineWidth=4;
    ctx.stroke();
    dot(ctx,48,48,5.4,'#dbfaff');
  }

  function smile(ctx,color,rim){
    dot(ctx,48,48,40,color);
    ctx.strokeStyle=rim;
    ctx.lineWidth=2.8;
    ctx.stroke();
    const ink='#251222';
    dot(ctx,34,38,5.5,ink);
    dot(ctx,62,38,5.5,ink);
    ctx.beginPath();
    ctx.moveTo(30,52);ctx.quadraticCurveTo(48,73,66,52);
    ctx.strokeStyle=ink;
    ctx.lineCap='round';
    ctx.lineWidth=6;
    ctx.stroke();
  }

  function rest(ctx){
    dot(ctx,48,48,39,'#b9f2c9');
    ctx.fillStyle='#22352d';
    ctx.fillRect(22,39,21,6);
    ctx.fillRect(53,39,21,6);
    ctx.fillRect(39,57,18,6);
  }

  function thanks(ctx){
    for(const rightHand of [false,true]){
      ctx.save();
      if(rightHand){ctx.translate(96,0);ctx.scale(-1,1);}
      ctx.fillStyle='#ad643d';
      ctx.beginPath();
      ctx.moveTo(14,78);ctx.lineTo(30,67);ctx.lineTo(44,81);
      ctx.lineTo(38,92);ctx.lineTo(14,92);ctx.closePath();
      ctx.fill();
      ctx.fillStyle=rightHand?'#ffce76':'#edaf54';
      ctx.beginPath();
      ctx.moveTo(28,69);
      ctx.bezierCurveTo(35,57,36,41,40,27);
      ctx.bezierCurveTo(42,19,42,8,46,8);
      ctx.bezierCurveTo(50,8,48,21,48,28);
      ctx.bezierCurveTo(47,44,51,62,45,74);
      ctx.bezierCurveTo(42,79,36,81,33,79);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function like(ctx){
    ctx.fillStyle='#59abff';
    ctx.beginPath();
    ctx.rect(9,43,17,40);
    ctx.moveTo(32,44);
    ctx.bezierCurveTo(38,41,47,25,50,15);
    ctx.bezierCurveTo(53,3,65,7,65,20);
    ctx.lineTo(62,38);ctx.lineTo(80,38);
    ctx.bezierCurveTo(89,38,92,46,86,51);
    ctx.bezierCurveTo(90,55,87,61,83,63);
    ctx.bezierCurveTo(87,69,82,73,79,74);
    ctx.bezierCurveTo(80,80,76,86,69,86);
    ctx.lineTo(43,86);ctx.lineTo(32,80);ctx.closePath();
    ctx.fill();
  }

  function tranceAtom(ctx){
    const TAU=Math.PI*2;
    const rings=[-.62,.62,1.58];
    function orbital(angle,start=0,end=TAU){ctx.beginPath();ctx.ellipse(48,49,41,10.7,angle,start,end);}
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';
    for(const angle of rings){
      orbital(angle);ctx.strokeStyle='rgba(40,17,13,.76)';ctx.lineWidth=8;ctx.stroke();
      orbital(angle);ctx.strokeStyle='#875126';ctx.lineWidth=4.4;ctx.stroke();
    }
    const gold=ctx.createLinearGradient(16,27,72,74);
    gold.addColorStop(0,'#f7d28a');gold.addColorStop(.43,'#f1b359');gold.addColorStop(1,'#995022');
    for(let i=0;i<rings.length;i++){
      orbital(rings[i],[-2.94,-2.67,-2.40][i],[.42,.64,.77][i]);
      ctx.strokeStyle=gold;ctx.lineWidth=4;ctx.stroke();
    }
    function facet(c,points){
      ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(...points[0]);
      for(const p of points.slice(1))ctx.lineTo(...p);
      ctx.closePath();ctx.fill();
    }
    const c=[49,47],top=[47,34],r=[61,47],bottom=[50,62],l=[35,50];
    facet('#633116',[top,r,bottom,l]);
    facet('#fff0bc',[top,c,l]);facet('#df9a45',[top,r,c]);
    facet('#a6512b',[r,bottom,c]);facet('#fcc578',[l,c,bottom]);
    orbital(rings[0],.15,1.78);ctx.lineWidth=3.2;ctx.strokeStyle='#df9c4a';ctx.stroke();
    ctx.restore();
  }
  // Expanding, offset pulses; never exceed the six-mark peak allocation.
  const launches=[
    [0.00,-.045,.22,.22,.98], [.32,.09,.25,.31,1.18], [.72,-.18,.32,.17,.88],
    [1.22,.11,.30,.40,1.25], [1.55,-.21,.27,.22,1.07], [1.86,.21,.38,.16,.85],
    [2.43,-.11,.29,.34,1.28], [2.68,.20,.24,.18,.94], [3.06,.03,.37,.25,1.09],
    [3.56,.15,.31,.42,1.24], [3.91,-.20,.28,.19,.91], [4.24,.18,.40,.24,1.05],
    [4.80,-.10,.30,.37,1.23], [5.15,.17,.24,.19,.94], [5.56,.02,.29,.28,1.15]
  ];
  function tranceMarks(age,quiet,detail,seed){
    if(age<0||age>=style.trance.life)return [];
    const marks=[],side=seed%2?-1:1;
    for(let i=0;i<launches.length&&marks.length<6;i++){
      const [born,x,y,size,life]=launches[i],u=(age-born)/life;
      if(u<=0||u>=1||(!detail||quiet)&&size<.26)continue;
      marks.push({icon:icon.trance,x:(x*(quiet?1:.48+.68*ease(u)))*side,y:y+(quiet?0:.19*ease(u)),depth:(i%3-1)*.045,size:size*.58,
        angle:side*((i%3-1)*.16+(quiet?0:(u-.5)*.13)),alpha:fade(u,quiet?.23:.072,.42)});
    }
    // Red burst at launch, followed by short live emissions from the same gold pulse.
    for(let i=launches.length-1;i>=0&&marks.length<6;i--){
      const [born,x,y,size,atomLife]=launches[i],d=age-born;
      if(d<=0||d>=atomLife||(!detail||quiet)&&size<.26)continue;
      const period=quiet?.43:.26+(i%3)*.021,pulse=Math.floor(d/period),local=d-pulse*period;
      const redLife=pulse===0?.20:.175;
      if(local>=redLife)continue;
      const t=local/redLife,u=d/atomLife,alpha=fade(t,.10,.64)*ease((1-u)/.20)*(pulse===0?.96:.78);
      const count=quiet||!detail?1:pulse===0?3:2;
      for(let j=0;j<count&&marks.length<6;j++){
        const radians=j*2.16+i*.51+pulse*1.34+seed%9*.13,radius=quiet?.05:.03+(pulse===0?.27:.18)*ease(t);
        marks.push({icon:icon.tranceOrb,x:x*(quiet?1:.48+.68*ease(u))*side+Math.cos(radians)*radius,
          y:y+(quiet?0:.19*ease(u)+.055*t)+Math.sin(radians)*radius,depth:(i%3-1)*.045+.006,
          size:(.083+(j%2)*.024)*.68*(1-.45*t),angle:0,alpha});
      }
    }
    return marks;
  }

  function fatigueMoon(ctx){
    ctx.save();ctx.lineJoin='round';
    const gold=ctx.createLinearGradient(18,14,75,86);
    gold.addColorStop(0,'#fff6cc');gold.addColorStop(.64,'#efd189');gold.addColorStop(1,'#c99c5d');
    ctx.beginPath();ctx.moveTo(59,11);
    ctx.bezierCurveTo(37,6,16,24,14,47);ctx.bezierCurveTo(12,71,30,88,52,88);
    ctx.bezierCurveTo(70,88,83,77,88,62);ctx.bezierCurveTo(72,70,56,63,49,50);
    ctx.bezierCurveTo(42,35,46,19,59,11);ctx.closePath();
    ctx.strokeStyle='#44364d';ctx.lineWidth=7;ctx.stroke();ctx.fillStyle=gold;ctx.fill();ctx.restore();
  }
  function fatigueCloud(ctx){
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    const cloud=ctx.createLinearGradient(32,20,57,80);
    cloud.addColorStop(0,'#eff5ff');cloud.addColorStop(.56,'#cdd9ef');cloud.addColorStop(1,'#879abd');
    ctx.beginPath();ctx.moveTo(16,73);ctx.bezierCurveTo(6,73,3,61,7,54);
    ctx.bezierCurveTo(10,46,16,43,23,43);ctx.bezierCurveTo(25,29,35,20,48,21);
    ctx.bezierCurveTo(59,21,65,27,69,37);ctx.bezierCurveTo(79,35,87,42,89,50);
    ctx.bezierCurveTo(94,52,96,58,94,64);ctx.bezierCurveTo(92,70,87,73,80,73);
    ctx.closePath();ctx.strokeStyle='#29364f';ctx.lineWidth=7;ctx.stroke();ctx.fillStyle=cloud;ctx.fill();ctx.restore();
  }
  // Billboard local coordinates, not XYZ projected independently in world space.
  // Caller supplies elapsed and existing opacity/scheduler. First = back, second = front.
  function fatigueMarks(age,still=false){
   const f=Number.isFinite(age)?Math.max(0,age):0;
   const phase=f*Math.PI*2/2.80, drift=still?0:Math.sin(phase), curl=still?0:Math.sin(phase*.88-.9);
   return [
     {name:'moon',x:.098+.010*drift,y:.322+.018*drift,depth:-.025,size:.36,angle:-.09},
     {name:'cloud',x:-.118+.014*curl,y:.235+.022*curl,depth:.025,size:.37,angle:-.018}
   ];
  }
  function tranceOrb(ctx){
    ctx.save();
    const gloss=ctx.createRadialGradient(40,34,3,49,51,34);
    gloss.addColorStop(0,'#ffbcac');gloss.addColorStop(.26,'#fa5d49');gloss.addColorStop(.64,'#bb1f1e');gloss.addColorStop(1,'#641522');
    ctx.beginPath();ctx.arc(48,48,33,0,Math.PI*2);ctx.fillStyle=gloss;
    ctx.strokeStyle='#601c24';ctx.lineWidth=5;ctx.stroke();ctx.fill();
    ctx.beginPath();ctx.ellipse(39,34,6,3,-.38,0,Math.PI*2);
    ctx.fillStyle='rgba(255,208,193,.86)';ctx.fill();ctx.restore();
  }

  function textureFor(gl){
    const canvas=root.document?.createElement('canvas');
    if(!canvas)return null;
    canvas.width=columns*cell;canvas.height=rows*cell;
    const ctx=canvas.getContext('2d');
    if(!ctx)return null;
    const painters=[
      bang,atom,
      c=>smile(c,'#ff284d','#ff8eac'),
      c=>smile(c,'#ff6fba','#ffbadc'),
      c=>smile(c,'#b43dff','#e4a7ff'),
      rest,thanks,like,tranceAtom,tranceOrb,fatigueMoon,fatigueCloud
    ];
    for(const [index,paint] of painters.entries()){
      ctx.save();
      ctx.translate(index%columns*cell+16,Math.floor(index/columns)*cell+16);
      paint(ctx);
      ctx.restore();
    }
    const texture=gl.createTexture();
    if(!texture)return null;
    const previous=gl.getParameter(gl.TEXTURE_BINDING_2D);
    const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    const premultiply=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    try{
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    }catch(error){
      console.warn('Textura de reações indisponível.',error);
      gl.deleteTexture(texture);
      return null;
    }finally{
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiply);
      gl.bindTexture(gl.TEXTURE_2D,previous);
    }
  }

  function programFor(gl){
    const program=gl.createProgram();
    if(!program)return null;
    for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
      const shader=gl.createShader(type);
      if(!shader){gl.deleteProgram(program);return null;}
      gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(gl.getProgramParameter(program,gl.LINK_STATUS))return program;
    console.warn('Reações do público indisponíveis.',gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  function create(gl){
    if(!gl?.createProgram)return null;
    const program=programFor(gl);
    if(!program)return null;
    const buffer=gl.createBuffer();
    if(!buffer){gl.deleteProgram(program);return null;}
    const texture=textureFor(gl);
    if(!texture){gl.deleteBuffer(buffer);gl.deleteProgram(program);return null;}
    const point=gl.getAttribLocation(program,'point'),uvAlpha=gl.getAttribLocation(program,'uvAlpha');
    const projection=gl.getUniformLocation(program,'projection'),atlas=gl.getUniformLocation(program,'atlas');
    const data=new Float32Array(limit*verticesPerGuest*components);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const clock=timeline(),basis=new Float32Array(9);
    const selected=Array.from({length:limit},()=>({}));
    const shown={frustration:0,peak:0,happiness:0,calm:0,fulfilled:0,trance:0,fatigue:0};
    let route,lastSample=-Infinity,offset=0,drawn=0,tx,ty,tz,scale;

    function vertex(x,y,depth,u,v,alpha){
      const a=x*scale,b=y*scale,c=depth*scale;
      data[offset++]=tx+basis[0]*a+basis[3]*b+basis[6]*c;
      data[offset++]=ty+basis[1]*a+basis[4]*b+basis[7]*c;
      data[offset++]=tz+basis[2]*a+basis[5]*b+basis[8]*c;
      data[offset++]=u;
      data[offset++]=v;
      data[offset++]=alpha;
    }

    function sprite(mark,x,y,alpha){
      const a=Math.cos(mark.angle)*mark.size*.5,b=Math.sin(mark.angle)*mark.size*.5;
      const left=mark.icon%columns/columns,right=left+1/columns;
      const top=Math.floor(mark.icon/columns)/rows,bottom=top+1/rows;
      const depth=mark.depth;
      vertex(x-a+b,y-b-a,depth,left,bottom,alpha);
      vertex(x+a+b,y+b-a,depth,right,bottom,alpha);
      vertex(x-a-b,y-b+a,depth,left,top,alpha);
      vertex(x+a+b,y+b-a,depth,right,bottom,alpha);
      vertex(x+a-b,y+b+a,depth,right,top,alpha);
      vertex(x-a-b,y-b+a,depth,left,top,alpha);
    }

    function marks(kind,age,opacity,still){
      const {life,rise,spread}=style[kind];
      for(const mark of compositions[kind]){
        const delay=still?0:mark.delay??0;
        const u=(age-delay)/(life-delay);
        if(u<=0||u>=1)continue;
        const t=still?.45:ease(u);
        const alpha=opacity*fade(u,still?.10:.22,.34);
        sprite(mark,mark.x*(1+spread*t),mark.y+rise*t,alpha);
      }
    }

    function axes(vp){
      for(let col=0;col<3;col++){
        const k=col===2?3:col;
        const length=Math.hypot(vp[k],vp[k+4],vp[k+8])||1;
        for(let i=0;i<3;i++)basis[col*3+i]=vp[k+i*4]/length*(col===2?-1:1);
      }
    }

    function draw(opt,rows,feed,active){
      drawn=0;offset=0;
      const now=opt.time;
      if(feed!==route||!active||now<lastSample){
        clock.clear();route=feed;lastSample=-Infinity;
      }
      if(!active||!route)return;
      if(now-lastSample>=.24){clock.update(route.reactionView(),now);lastSample=now;}
      if(!clock.guests.size)return;
      const vp=opt.vp,right=opt.raveAxes?.right,up=opt.raveAxes?.up,eye=opt.eye;
      const still=!!reduced?.matches;
      const max=opt.quality==='low'?3:limit;
      const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
      const focalPx=height*.5*Math.hypot(vp[1],vp[5],vp[9]);
      axes(vp);
      // Look at active marks only. Keep already visible marks until their own fade
      // or until they leave the view; new candidates can't evict them in a crowd.
      for(let pass=0;pass<2;pass++){
        for(const n of rows){
          const entry=clock.guests.get(n.id),kind=entry?.kind;
          if(!kind||(pass===0)!==(entry.drawn===entry.serial))continue;
          const age=now-entry.from;
          if(age<=0||age>=style[kind].life||n.lightTime!==now)continue;
          if(pass===1&&age>(kind==='trance'?style.trance.life-1.2:.52))continue;
          const dx=eye[0]-n.x,dz=eye[2]-n.z,distance=Math.hypot(dx,dz)||1;
          const sway=n.motion?.sway||0,h=n.height+(n.motion?.bob||0);
          const x=n.x+(right?right[0]:dz/distance)*sway+(up?up[0]*h:0);
          const y=n.y+(up?up[1]:1)*h;
          const z=n.z+(right?right[2]:-dx/distance)*sway+(up?up[2]*h:0);
          const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
          if(w<1.8||w>90)continue;
          const pixelsPerMetre=focalPx/w;
          if(pixelsPerMetre<=8)continue;
          const nx=(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w;
          const ny=(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w;
          if(Math.abs(nx)>.96||Math.abs(ny)>.93)continue;
          const px=nx*width*.5,py=ny*height*.5;
          const size=.94+unit((18-pixelsPerMetre)/10)*.58;
          const extent=Math.max(20,pixelsPerMetre*size*.90);
          let insert=drawn;
          const score=style[kind].priority*4-Math.hypot(nx,ny)*1.3-w*.018+(pass===0?30:0);
          let blocked=false;
          for(let i=0;i<drawn;i++){
            const other=selected[i];
            if(Math.abs(px-other.px)<Math.max(extent,other.extent)&&Math.abs(py-other.py)<Math.max(extent,other.extent)){
              blocked=true;break;
            }
            if(score>other.score&&insert===drawn)insert=i;
          }
          if(blocked||insert>=max)continue;
          const slot=selected[Math.min(drawn,max-1)];
          for(let i=Math.min(drawn,max-1);i>insert;i--)selected[i]=selected[i-1];
          selected[insert]=slot;
          Object.assign(slot,{entry,kind,age,x,y,z,size,px,py,extent,score,w,pixelsPerMetre});
          drawn=Math.min(max,drawn+1);
        }
      }
      for(let i=drawn-1;i>=0;i--){
        const q=selected[i];
        if(q.entry.drawn!==q.entry.serial){
          ++shown[q.kind];q.entry.drawn=q.entry.serial;
        }
        tx=q.x+basis[3]*.07;ty=q.y+basis[4]*.07;tz=q.z+basis[5]*.07;scale=q.size;
        const opacity=ease((q.w-1.8)/2.2)*ease((q.pixelsPerMetre-8)/6);
        if(q.kind==='trance'){
          scale=Math.min(scale,1.05);
          for(const m of tranceMarks(q.age,still,q.pixelsPerMetre>=20,q.entry.seed))sprite(m,m.x,m.y,opacity*m.alpha);
        }
        else if(q.kind==='fatigue')for(const m of fatigueMarks(q.age,still)){
          const u=q.age/style.fatigue.life;
          sprite({...m,icon:icon[m.name==='moon'?'fatigueMoon':'fatigueCloud']},m.x,m.y,opacity*fade(u,.17,.32));
        }
        else marks(q.kind,q.age,opacity,still);
      }
      if(!offset)return;
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniformMatrix4fv(projection,false,vp);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(atlas,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,offset));
      gl.enableVertexAttribArray(point);gl.enableVertexAttribArray(uvAlpha);
      gl.vertexAttribPointer(point,3,gl.FLOAT,false,components*4,0);
      gl.vertexAttribPointer(uvAlpha,3,gl.FLOAT,false,components*4,12);
      gl.drawArrays(gl.TRIANGLES,0,offset/components);
      gl.disableVertexAttribArray(point);gl.disableVertexAttribArray(uvAlpha);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }

    return {draw,stats:()=>({selected:drawn,triangles:offset/components/3,shown:{...shown},sampled:clock.guests.size}),
      dispose(){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);clock.clear();}};
  }
  const api=Object.freeze({create});
  if(typeof module==='object'&&module.exports)module.exports={...api,timeline,style,pacing,tranceMarks,fatigueMarks};
  else root.PVT_RAVE_REACTIONS=api;
})(globalThis);
