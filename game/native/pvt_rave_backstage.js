/* Physical production desk, circus marquee and stage interventions.
 * All sockets use the site's world frame. Equipment and staff stay on the
 * same floor as the player, using the existing depth and light passes. */
(function(root){
  'use strict';
  const M=root.PVT_RAVE_MESH;
  const {add,mix,tint,TAU}=M;
  const slate='2d4347',cedar='835a43',zinc='a1a6a0',dark='182126',brass='b78452',blue='87dfdc',cream='ffdfaa';
  function monitor(g,tile,type,data){
    tile("vitrine",(w,h)=>{
      const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,"#142f41");grad.addColorStop(1,"#0a1822");
      g.fillStyle=grad;g.fillRect(0,0,w,h);g.fillStyle="#194150";g.fillRect(18,h*.187,w-36,2);
      type("T A I S K A R  /  P V T","#d8efed",w*.29,h*.102,h*.087,w*.49,660);
      type(data?.clock||"—","#a5dfda",w*.865,h*.102,h*.083,w*.175,610);
      const parts=[["CAIXA","#e8bd71","ros",data?.unlimited?"\u221e":data?.ros==null?"—":"R$ "+data.ros.toLocaleString("pt-BR")],
        ["PÚBLICO","#89ddcb","people",data?data.people+" / "+data.capacity:"—"],
        ["CARGA","#8ebcdc","watts",data?(data.watts/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+" kW":"—"]];
      const history=data?.history?.slice(-24)||[];
      for(let i=0;i<3;i++){
        const [label,col,key,value]=parts[i],v=h*(.218+i*.25),end=h*.209,left=w*.54,width=w*.425;
        g.fillStyle=i%2?"#142b39":"#193744";g.fillRect(w*.027,v,w*.946,end);
        type(label,"#91afb8",w*.17,v+end*.3,h*.065,w*.243,600);
        type(value,col,w*.256,v+end*.728,h*.102,w*.425,690);
        g.strokeStyle="#30525f";g.lineWidth=1;g.beginPath();g.moveTo(left,v+end*.78);g.lineTo(left+width,v+end*.78);g.stroke();
        if(!history.length||key==="ros"&&data?.unlimited)continue;
        const vals=history.map(p=>p[key]), min=key==="ros"?Math.min(...vals):0,
          max=key==="ros"?Math.max(min+Math.max(50,min*.025),...vals):key==="people"?Math.max(1,data.capacity):Math.max(1,data.max);
        const x=(n)=>left+width*(history.length===1?.94:n/(history.length-1));
        const y=(value)=>v+end*(.78-.58*Math.min(1,Math.max(0,(value-min)/(max-min))));
        g.strokeStyle=col;g.lineWidth=Math.max(2,h*.008);
        if(key==="watts"){
          g.fillStyle=col;for(let j=0;j<vals.length;j++){const s=y(vals[j]);g.fillRect(x(j)-2,s,3,v+end*.78-s);}
        }else{
          g.beginPath();for(let j=0;j<vals.length;j++)if(j)g.lineTo(x(j),y(vals[j]));else g.moveTo(x(j),y(vals[j]));g.stroke();
          g.fillStyle=col;g.beginPath();g.arc(x(vals.length-1),y(vals.at(-1)),Math.max(2,h*.012),0,TAU);g.fill();
        }
      }
    });
  }
  function paper(g,tile,type){
    // Inlaid map screen, hand-printed programme and a four-colour fabric cut.
    monitor(g,tile,type,null);
    tile('program',(w,h)=>{
      g.fillStyle='#191c33';g.fillRect(0,0,w,h);
      type('C I R C O','#ffe0aa',w*.5,h*.52,84,w*.68,650);
      for(const k of [-1,1]){
        g.save();g.translate(w*(.5+k*.417),h*.5);g.rotate(Math.PI*.25);
        for(let i=0;i<3;i++){g.strokeStyle=['#bb8943','#8accce','#ffdaba'][i];g.lineWidth=3.5;g.strokeRect(-27+i*8,-27+i*8,54-i*16,54-i*16);}
        g.restore();
      }
    });
    tile('production',(w,h)=>{
      g.fillStyle='#102023';g.fillRect(0,0,w,h);
      type('P R O D U Ç Ã O','#c5e3db',w*.5,h*.52,76,w*.91,660);
    });
    tile('jacquard',(w,h)=>{
      const grad=g.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'#34253f');grad.addColorStop(.51,'#60396b');grad.addColorStop(1,'#232439');
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      for(let i=0;i<52;i++){
        g.fillStyle='rgba(13,10,35,'+(.045+.05*Math.cos(i/3))+')';
        g.fillRect(i*w/52,0,w/104,h);
      }
      for(let row=0;row<9;row++)for(let col=-1;col<7;col++){
        const x=(col+(row%2?0:.5))*w/6,y=row*h/8;
        g.save();g.translate(x,y);g.scale(1.4,1);
        for(let s=0;s<8;s++){
          g.rotate(Math.PI/4);g.lineWidth=1.7;g.strokeStyle=row===7?'#eabe82':s%2?'#d38288':'#79b2ac';
          g.beginPath();g.moveTo(0,1);g.bezierCurveTo(12,9,2,14,0,23);g.bezierCurveTo(-2,14,-12,9,0,1);g.stroke();
        }
        g.restore();
      }
      for(let j=0;j<4;j++){g.fillStyle=j%2?'#b09b56':'#86b9b5';g.fillRect(0,h-6-j*5,w,2);}
    });
  }
  function cabin({b,floor,site,lamp,festoon,board,point}){
    const {x,z}=site.cabin,y=floor(x,z),{box,panel,rod,face,cable,lathe,blob,halo}=b;
    const q=(u,h,v)=>[x+u,y+h,z+v],block=(u,h,v,w,a,d,c,m=15)=>box(x+u,y+h,z+v,w,a,d,c,m);
    blob(x,y+.045,z,3.9,3.2,'081013',.73);
    // Close the foundation to the surveyed ground rather than floating the timber on a slope.
    const skirt=(u,v,w,d)=>{
      const soil=floor(x+u,z+v)-.10,top=y-.073;
      if(soil<top)box(x+u,soil,z+v,w,top-soil,d,'423931',4);
    };
    for(let i=0;i<24;i++)for(const k of [-1,1])skirt((i-11.5)*.194,k*1.997,.194,.123);
    for(let i=0;i<19;i++)for(const k of [-1,1])skirt(k*2.272,(i-9)*.201,.127,.202);
    // Timber rainscreen and foundation shoes on the uphill side.
    for(const k of [-1,1]){
      for(const j of [-1,1]){
        const t=q(k*2.3,0,j*2);
        block(k*2.3,-.14,j*2,.261,.285,.254,'53575a');
        block(k*2.3,.021,j*2,.15,2.726,.15,cedar,4);
        for(const h of [.09,2.34])block(k*2.3,h,j*2,.173,.11,.176,slate);
      }
      block(k*2.297,.015,-.42,.102,2.61,3.14,slate,17);
      for(let n=0;n<16;n++){
        block(k*2.365,.016,-1.87+n*.19,.06,2.61,.18,tint('745141',.79+.17*Math.cos(n*3.8)),4);
      }
      block(k*2.293,1.1,1.46,.095,.084,1.18,cedar,4);
      block(k*2.306,2.57,-.21,.17,.16,4.63,cedar,4);
      block(k*2.275,2.73,-.1,.28,.083,4.82,slate);
    }
    for(let n=0;n<25;n++)block(-2.226+n*.186,0,-2,.178,2.69,.127,tint('684836',.77+.19*Math.sin(n*2.88)),4);
    for(let j=0;j<21;j++)block(0,-.093,-1.93+j*.19,4.67,.128,.179,tint('6c4533',.97+.091*Math.sin(j)),4);
    for(const k of [-1,1]){
      const e=2.67*k,h=2.745;
      const ridge=(a,j)=>q(a*e,h+.79*(1-a),j*2.41);
      face(ridge(1,1),ridge(1,-1),ridge(0,-1),ridge(0,1),'3b5157',17);
      for(let n=0;n<25;n++)rod(ridge(n/24,-1),ridge(n/24,1),.0235,'435a5d',15,10);
      for(const j of [-1,1]){
        const post=q(e,h,j*2.39);
        rod(ridge(0,j),post,.094,'31484c',15,16);
        rod(q(0,3.439,j*2.32),q(e*.91,2.52,j*2.32),.092,cedar,4,12);
      }
      rod(q(k*1.44,2.632,1.98),q(k*2.28,1.88,1.98),.076,cedar,4);
    }
    rod(q(0,3.53,-2.49),q(0,3.53,2.49),.083,zinc,15,22);
    block(0,2.485,2,4.89,.19,.19,'613f31',4);
    board(x,y+2.49,z+2.124,1.93,.416,'production');
    festoon(q(-2.25,2.815,1.15),q(2.25,2.815,1.15),9,.279,.048);
    // SCAR worktop. All dimensions are local metres (front = +Z); no changes to monitor().
    block(.36,1.16,-1.89,2.28,1.23,.051,'25393d',16);
    for(let i=0;i<11;i++)block(.36,1.229+i*.102,-1.842,2.25,.031,.049,'687679');
    // Rear cable raceway, free entrance and open kneewell. Timber cheeks, laminated
    // phenolic top with chamfered shoulders and a fine copper reveal.
    const section=(u,h,v,w,d,cut)=>[[-w/2+cut,d/2],[w/2-cut,d/2],[w/2,d/2-cut],
      [w/2,-d/2+cut],[w/2-cut,-d/2],[-w/2+cut,-d/2],[-w/2,-d/2+cut],[-w/2,d/2-cut]].map(([a,b])=>q(u+a,h,v+b));
    const slab=(u,h,v,w,d,th,cut,c,edge,m=15)=>{
      const lo=section(u,h,v,w,d,cut),hi=section(u,h+th,v,w,d,cut),mid=q(u,h+th,v);
      for(let i=0;i<8;i++){const j=(i+1)%8;face(lo[i],lo[j],hi[j],hi[i],tint(edge,1-(i%4)*.055),m);face(mid,hi[i],hi[j],mid,c,m);}
    };
    const floorY=.036,top=.925;
    for(const k of [-1,1]){
      const u=k*1.81;slab(u,floorY,-1.17,.24,.78,.065,.045,'273039','152024');
      block(u,.101,-1.17,.11,.752,.68,'79543f',4);
      for(const v of [-1.43,-.91])block(u,.126,v,.14,.705,.054,'263a40');
    }
    block(0,.69,-1.51,3.68,.158,.095,'35474d');
    slab(0,.843,-1.16,4.08,1.13,.042,.11,'513d31','936b4a',4);
    slab(0,.885,-1.16,4.085,1.13,.009,.11,'946742','b28150');
    slab(0,.894,-1.16,4.085,1.13,.031,.11,'3f5151','253539');
    // Live display on a real articulated VESA arm. Vent ribs, chin and bezel
    // are separate from the actual screen; the same UV tile remains active.
    slab(0,top,-1.53,.37,.26,.026,.035,'36464b','202c31');
    rod(q(0,.95,-1.57),q(0,1.23,-1.57),.034,'789095',15,10);
    rod(q(0,1.21,-1.57),q(.17,1.42,-1.51),.033,'50636a',15,10);
    rod(q(.17,1.42,-1.51),q(0,1.51,-1.43),.032,'657c7f',15,10);
    block(0,1.16,-1.405,1.302,.759,.046,'1b292d');
    block(0,1.22,-1.443,1.07,.595,.042,'334448');
    for(let i=0;i<9;i++)block(-.39+i*.096,1.26,-1.47,.041,.23,.01,'1b272a');
    block(0,1.151,-1.372,1.298,.037,.023,'6b8081');
    panel(x,y+1.192,z-1.379,1.224,.689,'vitrine',0,1);
    block(.572,1.163,-1.359,.034,.006,.006,blue,8);
    // Slim call surface: staggered double-shot key rows, separate space bar,
    // navigation cluster, USB path to rear and a contoured two-button mouse.
    slab(-.17,top,-.875,.76,.255,.021,.027,'283438','536363');
    for(let row=0;row<4;row++)for(let col=0;col<13;col++){
      const u=-.502+col*.043+(.009*(row%2)),v=-.949+row*.043;
      block(u,.947,v,.037,.01+.002*(3-row),.032,col===0&&row===0?'ac7951':row===0?'90a5a4':'768584');
    }
    block(-.226,.947,-.78,.245,.01,.032,'a7b8b2');
    for(let r=0;r<3;r++)for(let i=0;i<2;i++)block(.107+i*.04,.947,-.94+r*.055,.034,.011,.036,'71817f');
    slab(.432,top,-.88,.32,.26,.007,.018,'263538','576567',17);
    const rings=[[.936,.063,.100,0],[.954,.065,.103,0],[.982,.054,.081,.01],[.994,.023,.047,.02]];
    const mouse=(r,i)=>q(.428+r[1]*Math.cos(i*TAU/12),r[0],-.88+r[3]+r[2]*Math.sin(i*TAU/12));
    for(let r=1;r<rings.length;r++)for(let i=0;i<12;i++)face(mouse(rings[r-1],i),mouse(rings[r-1],i+1),mouse(rings[r],i+1),mouse(rings[r],i),tint('829292',.72+.24*r/3));
    for(let i=0;i<12;i++)face(q(.428,.994,-.86),mouse(rings[3],i),mouse(rings[3],i+1),q(.428,.994,-.86),'98a8a6');
    block(.428,.991,-.898,.014,.012,.032,'243038');cable(q(.427,.948,-.98),q(.59,.951,-1.455),.006,.004,'182528',5);
    // Nucleo Dual: actual six-cabinet catalogue recipe at 28% scale. Bounds,
    // mouth sizes and positions come from pvt_speaker_catalog and
    // pvt_sound_systems ("nucleo-dual"). This static display LOD does not
    // register an acoustic emitter or duplicate the full 12,928-triangle PA.
    const sc=.28,px=1.32,pz=-1.03;
    for(const side of [-1,1])for(const [level,high,w,d,mw,mh,recess] of [
      [0,.884,.766,1.1805,.57,.73,.95],[.896,.804,.783,.6405,.62,.65,.4026],
      [1.71,.434,.583,.3905,.3445,.28,.1548]]){
      const foot=q(px+side*1.3*sc,top+level*sc,pz),P=(u,h,v)=>add(foot,[u*sc,h*sc,v*sc]);
      const boxAt=(u,h,v,W,H,D,col)=>box(...P(u,h,v),W*sc,H*sc,D*sc,col,15);
      const shell='47515d',lip='738391',inner='526171',depth=level===0?.46:recess*.60;
      boxAt(0,0,-d+.024,w,high,.048,'323d47');
      for(const sign of [-1,1]){
        boxAt(sign*(w/2-.014),0,-d/2,.028,high,d,shell);
        boxAt(sign*(w/2+.004),high*.56,-d*.48,.018,.031,d*.25,lip);
      }
      for(const h of [0,high-.026])boxAt(0,h,-d/2,w,.026,d,shell);
      const t=(W,H,V)=>[P(-W/2,(high-H)/2,V),P(W/2,(high-H)/2,V),P(W/2,(high+H)/2,V),P(-W/2,(high+H)/2,V)];
      const border=t(w,high,-.006),mouth=t(mw,mh,0),back=t(mw*(level?.42:.84),mh*(level?.46:.52),-depth);
      for(let i=0;i<4;i++){const j=(i+1)%4;
        face(border[i],border[j],mouth[j],mouth[i],lip,15);
        face(mouth[i],mouth[j],back[j],back[i],tint(inner,[.79,.63,.94,.72][i]),15);}
      face(back[0],back[1],back[2],back[3],'28333e',15);
      if(level===.896){for(const k of [-1,1])boxAt(k*.151,.144,-.05,.024,.51,.067,'b0c1c9');
        rod(P(0,high/2,-.21),P(0,high/2,-.06),.10*sc,'95a8b9',15,8,.025*sc);}
      for(const k of [-1,1])for(const v of [0,high-.038])boxAt(k*(w/2-.02),v,0,.04,.038,.018,'9cacb4');
    }
    // Charging inset on the left is empty before purchase, one active aircraft
    // floats above it at the FPV module's berth. No duplicate static drone.
    slab(-1.32,top,-1.14,.92,.70,.013,.088,'293d42','87928c');
    for(const k of [-1,1])for(const j of [-1,1]){
      block(-1.32+k*.351,.938,-1.14+j*.259,.11,.005,.013,'aebeb5');
      block(-1.32+k*.399,.938,-1.14+j*.23,.014,.005,.066,'aebeb5');
    }
    // Exterior boards removed: the terrain meets the retained cabin floor at a flush sill.
    // Directional antenna and lead down the side of the booth.
    rod(q(-2.08,1,-1.93),q(-2.08,4.81,-1.93),.027,zinc,15,16);
    for(let i=0;i<5;i++)rod(q(-2.61+i*.047,4.77-.211*i,-1.93),q(-1.55-i*.047,4.77-.211*i,-1.93),.016,zinc,15,10);
    cable(q(-2.12,2.28,-1.611),q(-1.73,.72,-1.54),.47,.014,dark);
  }
  function marquee({b,floor,site,lamp,festoon,board,point}){
    const {x,z}=site.circus,y=floor(x,z),{box,rod,face,lathe,cable,blob,halo,panel,sail}=b;
    const q=(u,h,v)=>[x+u,y+h,z+v],cloth='bc92b4',hemp='b99a6b';
    blob(x,y+.03,z,3.37,2.81,'100e20',.72);
    // Four catenary edges tensioned between bamboo standards. A centre
    // spar supports the patterned panels above the booking stand.
    const corners=[q(-2.14,2.68,1.59),q(2.14,2.68,1.59),q(2.14,2.68,-1.59),q(-2.14,2.68,-1.59)];
    const ridge=q(0,4.169,-.37);
    for(let i=0;i<4;i++){
      const a=corners[i],c=corners[(i+1)%4],r=point(a[0],a[2],-.088);
      rod(r,add(a,[0,.129,0]),.066,cedar,4,16,.046);
      lathe(r,[[0,.138],[.208,.128],[.239,.073],[.467,.071],[.478,.059]],dark,15,20);
      for(let j=0;j<4;j++)rod(add(a,[0,-.08-j*.043,0]),add(a,[0,-.05-j*.043,0]),.072,hemp,15,16);
      lathe(a,[[0,.061],[.1,.068],[.124,.029],[.199,.068],[.245,0]],brass,15,20);
      const cat=t=>{
        const p=mix(a,c,t);
        p[1]-=.178*Math.sin(t*Math.PI);
        return p;
      };
      const shade=(u,v)=>{
        const p=mix(cat(u),ridge,v);
        p[1]-=.452*Math.sin(v*Math.PI)*(.73+.27*Math.sin(u*Math.PI));
        return p;
      };
      for(let part=0;part<16;part++){
        const u=part/16,v=(part+1)/16;
        for(let j=0;j<7;j++){
          const h=j/7,k=(j+1)/7,base=part%8<4?'ffefcf':'89b8c7';
          face(shade(u,h),shade(v,h),shade(v,k),shade(u,k),tint(base,.86+.14*Math.sin(part*1.52)),3,1,'jacquard',[u,1-k,v,1-h]);
        }
        rod(cat(u),cat(v),.024,hemp,15,8);
        const p=cat((u+v)/2);
        const a1=add(p,[0,-.093,0]),a2=add(a1,[0,-.08,0]);
        rod(p,a1,.009,hemp,15,6);
        rod(a1,a2,.017,part%2?brass:'5f8a8e',15,12,.046);
      }
      for(let j=0;j<10;j++)rod(shade(0,j/10),shade(0,(j+1)/10),.017,'ad905e',15,8);
      lamp(add(a,[0,-.327,0]),.091,i%2?cream:'8be8e1');
    }
    rod(q(0,0,-.37),add(ridge,[0,.36,0]),.062,hemp,4,18);
    lathe(ridge,[[0,.156],[.081,.12],[.21,.047],[.334,.082],[.411,0]],brass,15,23);
    for(const k of [-1,1]){
      const end=q(k*1.94,2.41,-1.58),gather=q(k*1.84,.04,-1.33);
      sail(q(k*.38,2.38,-1.32),end,gather,q(k*1.4,.08,-1.46),'jacquard','dbc8cb',.07,12,12);
      const span=q(k*1.98,2.64,1.428);
      festoon(span,q(k*1.98,2.55,-1.466),8,.271,.047,cream);
      // Brass practice rings at the wings of the tent.
      if(k>0)continue; // Right wing is the silk swivel, not a hoop through the aerialist.
      const ring=q(k*1.51,1.69,.221);
      rod(add(ring,[0,.432,0]),q(k*1.51,2.711,.221),.015,'54423c',15,8);
      const at=t=>add(ring,[.424*Math.cos(t*TAU),.424*Math.sin(t*TAU),0]);
      for(let i=0;i<24;i++)rod(at(i/24),at((i+1)/24),.022,i%6?brass:hemp,15,8);
    }
    board(x,y+2.172,z+1.499,1.621,.441,'program');
    for(const k of [-1,1])rod(q(k*.568,2.507,1.5),q(k*.568,2.716,1.5),.017,hemp,15,8);
    for(let j=0;j<17;j++)box(x-1.36+j*.17,y-.052,z+.72,.166,1.016,.42,tint('684440',.9+.16*Math.cos(j*2)),4);
    box(x,y+.943,z+.69,3.026,.084,.651,'a07251',4);
    panel(x,y+.109,z+.945,2.812,.819,'jacquard',0,3);
    lamp(q(-1.052,1.192,.744),.097,cream,true);
    // Inventory in the wings: actual kit for the four bookable acts, not generic juggling clubs.
    // The forward counter and its approach remain untouched.
    const pointRod=(u,h,v,uu,hh,vv,r,color,mat=15,n=8,r2=r)=>rod(q(u,h,v),q(uu,hh,vv),r,color,mat,n,r2);
    // Back rail: a double-ended cold staff, with wrapped central grip, rests horizontally.
    for(const u of [-.82,.54]){pointRod(u,.25,-1.22,u,1.33,-1.22,.037,cedar,4);pointRod(u,1.15,-1.22,u,1.19,-1.06,.021,brass);}
    pointRod(-1.22,1.23,-1.1,.99,1.23,-1.1,.025,dark);
    pointRod(-.28,1.23,-1.1,.05,1.23,-1.1,.032,'9b6c4d');
    for(const u of [-1.21,.98])pointRod(u-.072,1.23,-1.1,u+.072,1.23,-1.1,.061,'9a856f',15,10);
    // Mat and hanging silks share an anchor with the acrobat; the spare fabric hangs to the outside.
    box(x+1.49,y+.015,z+.11,.86,.085,.74,'453843',0);
    for(const dx of [-.38,.38])box(x+1.49+dx,y+.10,z+.11,.025,.008,.69,'b67b83',0);
    pointRod(1.51,2.72,.221,1.51,2.95,.221,.032,brass);
    const silk=['663052','a34375','6a3e80'];
    for(let j=0;j<3;j++){const u=1.50+j*.042;
      face(q(u,2.76,.221),q(u+.043,2.76,.221),q(1.89+j*.027,1.26,.11),q(1.86+j*.027,1.26,.11),silk[j],0);
      face(q(1.86+j*.027,1.26,.11),q(1.89+j*.027,1.26,.11),q(1.83+j*.048,.35,.04),q(1.78+j*.048,.34,.04),silk[j],0);}
    pointRod(1.83,1.24,.10,1.99,1.24,.10,.018,brass);
    // Matched stilts with footplates and upper calf straps, leaned inside the left wing.
    for(const v of [-.74,-.45]){pointRod(-1.74,.04,v,-1.94,1.91,v,.036,'996643',4);
      pointRod(-1.74,.02,v,-1.75,.16,v,.046,'29252a');box(x-1.71,y+.72,z+v,.26,.044,.14,'b48c62',4);
      for(const h of [1.22,1.61])box(x-1.90,y+h,z+v,.14,.073,.14,'584663',15);}
    // Poi rack on the cabinet: idle, unlit weighted heads (the glowing set belongs to the performer).
    pointRod(.72,1.029,.69,.72,1.69,.69,.025,brass);
    pointRod(.69,1.67,.69,1.31,1.67,.69,.021,brass);
    for(const [u,ink] of [[.91,'547f99'],[1.19,'a275a3']]){pointRod(u,1.62,.69,u,1.70,.69,.021,dark);
      pointRod(u,1.61,.69,u+.025,1.19,.71,.009,'ab977f',15,6);
      lathe(q(u+.025,1.09,.71),[[0,0],[.02,.045],[.067,.062],[.111,.044],[.124,0]],ink,15,10);}
    for(let j=0;j<4;j++){
      box(x+.019*j,y+1.026+j*.017,z+.724,.539,.016,.404,j===3?'b3a287':'385960',4);
    }
    // String table and real cast shadows keep the opening readable.
    blob(x,y+.041,z+.68,2.03,.81,'030914',.65);
    festoon(q(-1.95,2.425,-.91),q(1.95,2.425,-.91),9,.262,.04,blue);
  }
  function build(options){
    if(options.site.cabin)cabin(options);
    if(options.site.circus)marquee(options);
  }
  root.PVT_RAVE_BACKSTAGE=Object.freeze({paper,monitor,build});
})(globalThis);
