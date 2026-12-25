/* Four original cutout atlases for the grove. Branches are woody 3D tubes.
 * Sprays of leaves are crossed in world space, including horizontal leaves
 * for the overhead building view. The forest line follows the paid deed. */
(function(root){
  'use strict';
  function random(seed){
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  }
  const tau=Math.PI*2,sign=n=>n%2?1:-1;
  function texture(){
    const sheet=document.createElement('canvas');sheet.width=sheet.height=2048;
    const g=sheet.getContext('2d',{alpha:true}),u=random(33091);
    function leaf(x,y,angle,w,h,t,dry=false){
      g.save();g.translate(x,y);g.rotate(angle);
      const k=24+Math.floor(t*40),hue=dry?33+u()*11:84+u()*45;
      const c='hsl('+hue+' 34% ';
      g.beginPath();g.moveTo(0,0);
      const d=w*(u()-.4)*.65;
      g.bezierCurveTo(-w,-h*.18,-w*.31,-h*.79,d,-h);
      g.bezierCurveTo(w*.41,-h*.71,w,-h*.34,0,0);g.fillStyle=c+k+'%)';g.fill();
      g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(-w,-h*.18,-w*.31,-h*.79,d,-h);g.lineTo(0,0);
      g.fillStyle=c+(k-9)+'%)';g.fill();
      g.beginPath();g.moveTo(0,0);g.lineTo(d*.84,-h*.92);g.lineWidth=.87;
      g.strokeStyle=c+(k+14)+'%)';g.stroke();g.restore();
    }
    function branch(x,y,a,len,width,t,level,narrow){
      const sinu=Math.sin(a),cos=Math.cos(a),tip=x+sinu*len,end=y-cos*len;
      g.strokeStyle='hsl(44 18% '+(27+20*t)+'%)';g.lineWidth=width;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+sinu*len*.4,y-cos*len*.6,tip,end);g.stroke();
      const count=level?5:9;
      for(let j=0;j<count;j++){
        const f=.28+j/count*.76,k=a+sign(j)*(.33+u()*.81);
        const xx=x+sinu*len*f,yy=y-cos*len*f;
        if(level)branch(xx,yy,k,len*(.3+u()*.22),width*.41,t*.82+u()*.14,level-1,narrow);
        else leaf(xx,yy,k,narrow?5+u()*12:10+u()*19,24+u()*38,t+u()*.14);
      }
    }
    function tile(id,fn){
      g.save();g.translate(id%2*1024,(id>>1)*1024);
      g.beginPath();g.rect(4,4,1016,1016);g.clip();fn();g.restore();
    }
    // Layer from shade to rim, giving the smaller boughs a mottled silver edge in moonlight.
    tile(0,()=>{for(let i=0;i<17;i++)branch(511,613,tau*i/17,135+u()*142,8+u()*6,.17+i*.043,2,false);});
    tile(1,()=>{for(let i=0;i<17;i++)branch(510,619,tau*i/17+.2,152+u()*127,6+u()*7,.08+i*.052,2,true);});
    tile(2,()=>{
      for(let i=0;i<13;i++){
        const r=(i/12-.5)*2,h=260+u()*532,w=r*(285+u()*162);
        let x=515,y=1019;
        for(let j=1;j<=21;j++){
          const t=j/21,nx=515+w*t,ny=1015-h*(t-.43*Math.abs(r)*t*t),s=Math.atan2(nx-x,y-ny);
          g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.strokeStyle='#849856';g.lineWidth=5*(1-t)+1;g.stroke();
          if(j>4)for(const k of [-1,1])leaf(nx,ny,s+k*(1.16-.57*t),9*(1.5-t),32+Math.sin(t*3.1)*72,.33+i*.04);
          x=nx;y=ny;
        }
      }
    });
    tile(3,()=>{
      for(let i=0;i<229;i++){
        const x=110+u()*790,y=961+u()*58,a=(x-512)/850+u()*.67-.335;
        leaf(x,y,a,3+u()*18,95+Math.pow(u(),1.44)*741,i/280,u()<.17);
      }
    });
    return sheet;
  }

  let groveTier,trees=[];
  function collides(x,z,r,lot){
    if(!lot||groveTier!==lot.tier||x>lot.left&&x<lot.right&&z>lot.back&&z<15.5)return false;
    for(const trunk of trees){
      if(Math.abs(trunk.x-x)>trunk.r+r)continue;
      if((trunk.x-x)**2+(trunk.z-z)**2<(trunk.r+r)**2)return true;
    }
    return false;
  }
  function populate(b,point,lot){
    const positions=[];
    const {mix,add,tint}=root.PVT_RAVE_MESH;
    let mute=false;
    const rod=(...a)=>{if(!mute)b.rod(...a)},face=(...a)=>{if(!mute)b.face(...a)},blob=(...a)=>{if(!mute)b.blob(...a)};
    const coast=root.PVT_RAVE_LITORAL;
    // Leave the full sweep of the sliding gate, ropes and depot porch
    // visible from above, including the canopy radius of nearby trees.
    const reserve=(x,z,r)=>lot.camping&&root.PVT_RAVE_CAMPING.reserve(x,z,r)||(z>15.3&&z<25.8+r&&x>-67.8-r&&x<-51.2+r)||
      (z>24-r&&z<31.5+r&&x>-80.5-r&&x<-68.8+r)||root.PVT_RAVE_SITE?.depotClearance(x,z,r)===true||
      (coast&&Math.hypot(x-coast.guide.x,z-coast.guide.z)<1.7+r)||
      (coast&&z>16&&x<-78&&(coast.rect(x,z,coast.park)<r+.75||coast.near(coast.dirt,x,z)<r+3.5||
        z>40&&coast.near(coast.routes.find(p=>p.id==='trilha'),x,z)<r+1.22));
    const u=random(1978),side=(angle,d,h=0)=>[Math.cos(angle)*d,h,Math.sin(angle)*d];
    const crown=(p,w,h,angle,lean,tile,tone)=>{
      const across=side(angle,w/2),v=side(angle+tau/4,w*lean,h);
      const lo=add(p,v,-.5),hi=add(p,v,.5),x=(tile%2)*.5,y=(tile>>1)*.5;
      face(add(lo,across,-1),add(lo,across),add(hi,across,.91),add(hi,across,-.91),
        tint(tile<2?'bacdd4':'abcfb2',tone),tile<2?13:14,1,null,[x+.003,y+.003,x+.497,y+.497]);
    };
    function shrub(x,z,w,id){
      const was=mute;mute=was||reserve(x,z,w*.60);
      const h=w*(id===3?.64:1),p=point(x,z,h*.41),a=u()*Math.PI;
      for(let i=0;i<3;i++)crown(p,w,h,a+Math.PI*i/3,.08,id,.49+u()*.48);
      mute=was;
    }
    function tree(x,z,s=1,far=false){
      const a=u()*tau,r=(.16+u()*.075)*s,base=point(x,z,-.18),knee=add(base,side(a,r*.86,s*(1.96+u()*1.1)));
      // Keep the old seed sequence even when a tree is inside the loading
      // reserve; only omit its emitted mesh and registered trunk.
      const was=mute;mute=was||reserve(x,z,Math.max(r*4,1.38*s));
      if(!mute)positions.push({x,z,r:r*1.13});
      const trunk=add(knee,side(a+.9,.28*s,s*(1.84+u()*1.4)));
      const timber=tint('685950',.84+u()*.27),n=far?8:15,tile=u()>.5?1:0;
      rod(base,knee,r,timber,19,n,r*.78);
      rod(knee,trunk,r*.82,timber,19,n,r*.44);
      if(!far){
        blob(x,base[1]+.228,z,r*10,r*8,'080f12',.65);
        for(let j=0;j<6;j++){
          const [dx,,dz]=side(a+j*1.047,r*(2.4+u()*2.9));
          rod(mix(base,knee,.25),point(x+dx,z+dz,-.06),r*.58,timber,19,7,r*.14);
        }
      }
      const count=far?3:5;
      for(let j=0;j<count;j++){
        const turn=a+j*tau/count+.5*u(),w=(j===0?2.45:1.73+u()*.71)*s;
        const c=add(trunk,side(turn,j===0?.29:s*(1.06+u()*.93),j===0?2.01*s:s*(u()*.93-.28)));
        const fork=mix(knee,trunk,u()*.46+.16),elbow=add(mix(fork,c,.63),side(turn+.9,.18,-.19));
        rod(fork,elbow,.081*s,timber,19,n>>1,.056*s);
        rod(elbow,c,.055*s,timber,19,n>>1,.022*s);
        const width=w*(1.7+u()*.44),t=.44+u()*.32;
        crown(c,width,w*1.67,turn,.33,tile,t);
        crown(c,width*.88,w*1.59,turn+1.6,-.28,tile,t+.09);
        crown(add(c,[0,w*.25,0]),width,w*.25,turn,.85,tile,t+.34);
        if(!far){
          for(let k=0;k<2;k++){
            const q=add(c,side(turn+sign(k)*1.3,.55*w,-w*(.15+u()*.19)));
            rod(elbow,q,.033*s,timber,19,5,.007*s);
            crown(q,w*(.86+u()*.49),w*.91,turn+sign(k)*.9,.32,1-tile,t-.03);
          }
        }
      }
      if(!far)for(let j=0;j<4;j++)shrub(x+u()*2.1-1,z+u()*2-1,.54+u()*1.05,j%3?2:3);
      mute=was;
    }
    const {left,right,back}=lot;
    for(let z=back-2;z<16;z+=3.41){
      tree(left-1.8-u()*1.1,z+u()*.8,1.15+u()*.43);
      tree(right+1.91+u()*.87,z+u()*.9,1.01+u()*.49);
    }
    for(let x=left+.8;x<right;x+=3.5)tree(x+u(),back-1.69-u()*1.72,1.12+u()*.64);
    // A darker outer belt hides the edge of the playable land as it grows.
    for(let x=left-7;x<=right+8;x+=4.31)tree(x,back-7-u()*4,1.62+u()*.94,true);
    for(let z=back-6;z<31;z+=5.18)for(const x of [left-8,right+8])tree(x,z,1.47+u()*.81,true);
    for(let i=0;i<7;i++){
      tree(-67.78-u()*1.17,18.37+i*2.14,.91+u()*.48);
      tree(-52.31-i*.48,18.57+i*2.4,.96+u()*.47);
    }
    for(let i=0;i<7;i++){
      tree(-70-i*2.3,32.84-u()*.96,1.25);
      tree(-69-i*2.57,42.95+u()*1.3,1.31);
    }
    for(let j=0;j<280;j++){
      const x=j%2?-65.84-u()*5.34:-53.68+u()*9,z=16.4+u()*13.03;
      shrub(x,z,.21+u()*.67,j%5?3:2);
    }
    for(let j=0;j<142;j++){
      const t=u(),x=j%3?left+(right-left)*t:j%2?left-.37:right+.43,z=j%3?back-.5:back+t*(15.5-back);
      shrub(x,z,.53+u()*.88,j%3?2:3);
    }
    // Unpurchased land stays wooded. Stable coordinates only disappear under
    // the new deed, never over the road, the depot or the walk to the gate.
    if(coast){
      const noise=random(81643),land=root.PVT_RAVE_WORKSHOP.plots.at(-1);
      for(let j=land.back-1;j<14;j+=4.85)for(let i=land.left-1;i<land.right;i+=4.81){
        const x=i+noise()*4.9-.8,z=j+noise()*4.88-.74,h=1+noise()*1.11;
        if(x>left-6&&x<right+6&&z>back-6)continue;
        if((Math.sin(x*.36+z*.25)+Math.cos(z*.32-x*.21))>1.61&&h<1.72)continue;
        tree(x,z,h,true);
        shrub(x+.66,z-.64,.65+1.4*Math.abs(Math.cos(x+z)),2);
      }
    }
    groveTier=lot.tier;
    trees=positions;
  }
  root.PVT_RAVE_GROVE=Object.freeze({texture,populate,collides});
})(globalThis);
