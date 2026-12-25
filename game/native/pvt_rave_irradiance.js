/* Taiskar PVT • global lighting for the Rave renderer. WebGL 1, no external assets. */
(function(root){
 'use strict';
 const live=new WeakMap(),rad=Math.PI/180;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const d=Math.hypot(...a)||1;return [a[0]/d,a[1]/d,a[2]/d]};
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 function clock(minute,sun){
  // The moon is fixed on the equatorial sky chart, not fixed in world space.
  const a=(minute-340)*Math.PI/790,h=Math.sin(a),t=(105+minute*.25)*rad,c=Math.cos(t),s=Math.sin(t);
  const e=.565*s+.777*c,n=Math.sin(27*rad)*(-.565*c+.777*s)+.276*Math.cos(27*rad);
  const y=Math.cos(27*rad)*(-.565*c+.777*s)-.276*Math.sin(27*rad);
  const moon=unit([-.91*e+.415*n,y,.415*e+.91*n]),lunar=h<.012;
  const arc=[-.91*Math.cos(a)-.18*h,.93*h,.415*Math.cos(a)+.32*h];
  const dir=lunar?moon:unit(h>.20&&sun?sun:arc);
  return {dir,lunar,intensity:lunar?(1-smooth(-.21,.012,h))*smooth(.02,.35,moon[1]):smooth(.012,.25,h)};
 }
 function bounds(a,stride,start,end,pad){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
  for(let i=start;i<end;i+=stride){
   const x=a[i],y=a[i+1],z=a[i+2];
   if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;
  }
  return [(x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5,(x1-x0)*.5+pad,(y1-y0)*.5+pad,(z1-z0)*.5+pad];
 }
 const frustum=()=>new Float32Array(6*4);
 function planes(out,m){
  for(let k=0;k<3;k++)for(let j=0;j<2;j++){
   const p=8*k+4*j,s=j?1:-1;
   const a=m[3]+s*m[k],b=m[7]+s*m[k+4],c=m[11]+s*m[k+8],r=1/(Math.hypot(a,b,c)||1);
   out[p]=a*r;out[p+1]=b*r;out[p+2]=c*r;out[p+3]=(m[15]+s*m[k+12])*r;
  }
  return out;
 }
 function outside(plane,b){
  for(let i=0;i<24;i+=4){
   const x=plane[i],y=plane[i+1],z=plane[i+2];
   if(x*b[0]+y*b[1]+z*b[2]+plane[i+3]+Math.abs(x)*b[3]+Math.abs(y)*b[4]+Math.abs(z)*b[5]<0)return true;
  }
  return false;
 }
 function behind(plane,o){
  if(!o.bounds||o.cameraCentered||!/^pvt_(spk_|tendas_|stage_|palcos3d_|env_mandala_)/.test(o.key))return false;
  const l=o.bounds[0],h=o.bounds[1];
  const r=(o.scale||1)*Math.hypot(Math.max(-l[0],h[0]),Math.max(-l[1],h[1]),Math.max(-l[2],h[2]))+1.5;
  for(let i=0;i<24;i+=4)if(plane[i]*o.x+plane[i+1]*o.y+plane[i+2]*o.z+plane[i+3]<-r)return true;
  return false;
 }
 function transform(o){
  const a=o.heading||0,b=o.pitch||0,r=o.roll||0,k=o.scale||1;
  const c=Math.cos(a),s=Math.sin(a),cp=Math.cos(b),sp=Math.sin(b),cr=Math.cos(r),sr=Math.sin(r);
  return new Float32Array([
   k*(c*cr+s*sp*sr),k*cp*sr,k*(c*sp*sr-s*cr),0,
   k*(s*sp*cr-c*sr),k*cp*cr,k*(c*sp*cr+s*sr),0,
   k*s*cp,-k*sp,k*c*cp,0,
   o.x,o.y,o.z,1
  ]);
 }
 // Orthographic projection snapped in light space. The grid remains fixed when the player turns.
 function ortho(eye,d,width,size,step){
  const u=unit(cross([0,0,1],d)),v=cross(d,u),k=2/width;
  const snap=n=>Math.round(n/step)*step,cell=width/size;
  const x=Math.round(snap(dot(eye,u))/cell)*cell,y=Math.round(snap(dot(eye,v))/cell)*cell,z=snap(dot(eye,d));
  return new Float32Array([k*u[0],k*v[0],-d[0]/136,0,k*u[1],k*v[1],-d[1]/136,0,
    k*u[2],k*v[2],-d[2]/136,0,-x*k,-y*k,z/136,1]);
 }
 // Reproject receivers into the existing atlas for an ordinary-height caster.
 // Preserve caster depth, bias, taps and every atlas draw. The approximation
 // is bounded so tall trees/roofs cannot drag their shadows across the scene.
 function readShadow(matrix,out,at,display){
  if(!at||at.lunar!==display.lunar||display.intensity<.001)return matrix;
  const u=1/Math.max(.30,display.dir[1]),v=1/Math.max(.30,at.dir[1]);
  const x=Math.max(-.30,Math.min(.30,2.8*(display.dir[0]*u-at.dir[0]*v)));
  const z=Math.max(-.30,Math.min(.30,2.8*(display.dir[2]*u-at.dir[2]*v)));
  if(!x&&!z)return matrix;
  out.set(matrix);
  out[12]+=matrix[0]*x+matrix[8]*z;
  out[13]+=matrix[1]*x+matrix[9]*z;
  return out;
 }
 function perspective(p,axis,tan,r){
  const d=unit(axis),u=unit(cross(Math.abs(d[1])>.96?[0,0,1]:[0,1,0],d)),v=cross(d,u);
  const k=1/tan,near=.24,z=(r+near)/(r-near),offset=-2*r*near/(r-near);
  return new Float32Array([k*u[0],k*v[0],z*d[0],d[0],k*u[1],k*v[1],z*d[1],d[1],
   k*u[2],k*v[2],z*d[2],d[2],-dot(p,u)*k,-dot(p,v)*k,offset-z*dot(p,d),-dot(p,d)]);
 }
 const quad=[[0,1],[1,1],[1,0],[0,1],[1,0],[0,0]];
 const casterVS=`precision highp float;
 attribute vec3 p; attribute vec2 uv; attribute float kind;
 uniform mat4 object,light;
 varying vec2 coord; varying float surface;
 void main(){gl_Position=light*object*vec4(p,1.);coord=uv;surface=kind;}`;
 const casterFS=`precision highp float;
 varying vec2 coord;varying float surface;
 uniform sampler2D leaves,signs,base,extra;
 uniform float alphaMap,layer;
 void main(){
   float pass=0.;
   bool foliage=(surface>12.5&&surface<14.5)||(surface>26.5&&surface<27.5);
   if(layer<1.5&&foliage!=(layer>.5))discard;
   if(surface<0.){
    if(alphaMap>.5){
     float a=texture2D(base,coord).a;
     if(alphaMap>1.5)a*=texture2D(extra,coord).a;
     if(a<.35)discard;
    }
    // The inner cloth response belongs to the material. The roof still occludes direct light.
   }else if(surface>12.5&&surface<14.5){
    vec4 leaf=texture2D(leaves,coord);
    if(leaf.a<.41)discard;
    // Translucency follows the artist's leaf colour, alpha and the thinner outer twigs.
    vec2 card=fract(coord*2.)-.5;
    float rim=smoothstep(.04,.20,dot(card,card));
    float vein=smoothstep(.34,.79,leaf.g);

    pass=.063+.46*rim*vein+.23*vein*vein+.20*(1.-leaf.a);
   }else if(surface>26.5&&surface<27.5){
    if(texture2D(signs,coord).a<.33)discard;
    pass=.095;
   }else if(surface>89.||abs(surface-23.)<.5||abs(surface-10.)<.5)discard;
   float z=gl_FragCoord.z*255.;
   gl_FragColor=layer>.5&&layer<1.5?vec4(0.,0.,pass,gl_FragCoord.z):vec4(floor(z)/255.,fract(z),1.,1.);
 }`;
 // The three receiving shaders share the same cascades, point of view and bounded light field.
 const common=`
 uniform sampler2D irDepth,irGround;
 float irContact(vec3 p){
  vec2 q=p.xz/320.+.5;
  vec4 g=texture2D(irGround,clamp(q,.0,1.));
  float height=g.a*63.75-16.;
  return 1.-g.r*(1.-smoothstep(.235,1.42,abs(p.y-height)))*(1.-smoothstep(.489,.50,max(abs(q.x-.5),abs(q.y-.5))));
 }
 uniform mat4 irNear,irFar,irCone[4];
 uniform vec4 irSettings,irSun,irLamp[4],irTint[4],irPane[6];
 uniform vec3 irPixel,irView,irWire[4];
 float irZ(vec3 s){return dot(s.rg,vec2(1.,.00392156863));}
 vec2 irTap(vec2 uv,float z,float eps){
  vec4 s=texture2D(irDepth,uv);
  float solid=smoothstep(z-eps,z,irZ(s.rgb));
  float above=1.-smoothstep(z-.0042,z-.0015,s.a);
  return solid*vec2(mix(1.,s.b,above),above*smoothstep(.14,.48,s.b));
 }
 vec2 irPcf(vec2 uv,float z,vec2 stepUV,float eps){
  vec2 u=uv/irPixel.xy-.5;
  vec2 f=fract(u);
  vec2 p=(floor(u)+.5)*irPixel.xy;
  vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
  vec2 a=irTap(p,z,eps),b=irTap(p+x,z,eps),c=irTap(p+y,z,eps),d=irTap(p+x+y,z,eps);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
 }
 float irCrown=0.;
 float irCascade(vec3 q,float farLevel,float angle,bool thin){
  vec2 uv=(q.xy*.5+.5)*mix(vec2(.666667,1.),vec2(.333333,.5),farLevel)+vec2(.666667*farLevel,0.);
  float px=irPixel.z*mix(1.,6.,farLevel);
  float bias=(.006+px*(.23+1.15*angle))/272.;
  float z=q.z*.5+.5-bias,eps=(.004+px*(.45+.55*angle))/272.;
  vec2 v=irPcf(uv,z,irPixel.xy,eps);
  if(farLevel<.5)irCrown=v.y;
  // Contact, leaves and the second cascade are already bilinearly filtered.
  if(farLevel>.5||irSettings.x<1.5||(thin&&irSettings.x<2.5)||v.x>=.999)return v.x;
  // Estimate blocker separation from the centre sample. Use a small, stable kernel at contact.
  vec4 centre=texture2D(irDepth,uv);
  float opaque=irZ(centre.rgb);
  float gap=max(0.,(z-min(opaque,centre.a))*272.);
  float radius=.58+smoothstep(.18,6.,gap)*1.36;
  vec2 o=irPixel.xy*radius;
  vec2 filtered=2.*v+irPcf(uv+o*vec2(-.61,.71),z,irPixel.xy,eps)+irPcf(uv+o*vec2(.88,.17),z,irPixel.xy,eps)
    +irPcf(uv+o*vec2(-.28,-.86),z,irPixel.xy,eps);
  vec2 shade=mix(v,filtered*.2,smoothstep(0.,.22,1.-v.x));
  irCrown=shade.y;
  return shade.x;
 }
 float irVisibility(vec3 p,vec3 n,bool thin){
  if(irSettings.w<.5||irSun.w<.001)return 1.;
  float a=1.-abs(dot(n,irSun.xyz));
  vec3 offset=n*(irPixel.z*(.26+.93*a));
  vec3 q=(irNear*vec4(p+offset,1.)).xyz;
  float d=max(abs(q.x),abs(q.y)),nearV=1.;
  if(d<.98)nearV=irCascade(q,0.,a,thin);
  irCrown*=1.-smoothstep(.74,.98,d);
  if(d<.80)return nearV;
  q=(irFar*vec4(p+offset*5.,1.)).xyz;
  float edge=max(abs(q.x),abs(q.y));
  float farV=edge<.97?mix(irCascade(q,1.,a,true),1.,smoothstep(.76,.97,edge)):1.;
  return mix(nearV,farV,smoothstep(.80,.98,d));
 }
 float irVisibility(vec3 p,vec3 n){return irVisibility(p,n,false);}
 // Local shadow tiles have no canopy layer. Compare their opaque depths directly.
 float irSpot(vec3 q,float w,vec2 tile){
  vec2 uv=vec2(.6666667,.5)+(tile+q.xy*.5+.5)*vec2(.1666667,.25);
  float b=.24*(.036+.0055*w)/(w*w);
  vec2 u=uv/irPixel.xy-.5,f=fract(u),p=(floor(u)+.5)*irPixel.xy;
  vec2 x=vec2(irPixel.x,0.),y=vec2(0.,irPixel.y);
  float z=q.z*.5+.5-b;
  vec4 values=vec4(irZ(texture2D(irDepth,p).rgb),irZ(texture2D(irDepth,p+x).rgb),
     irZ(texture2D(irDepth,p+y).rgb),irZ(texture2D(irDepth,p+x+y).rgb));
  vec4 k=smoothstep(z-.42*b,z,values);
  return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);
 }
 // Wash identity is packed alongside the existing face mask. The beam strip and impact clip are independent.
 float irWash(float flag,vec3 p){
  if(irSettings.x<.5||flag>.5||irSettings.z<.5||irSettings.w<.5)return 1.;
  float tag=mod(floor(flag*255.+.5),64.);
  if(tag<.5||tag>4.5)return 1.;
  vec4 q;
  float detail;
  if(tag<1.5){q=irCone[0]*vec4(p,1.);detail=irTint[0].w;}
  else if(tag<2.5){q=irCone[1]*vec4(p,1.);detail=irTint[1].w;}
  else if(tag<3.5){q=irCone[2]*vec4(p,1.);detail=irTint[2].w;}
  else {q=irCone[3]*vec4(p,1.);detail=irTint[3].w;}
  if(detail<=.001)return 1.;
  if(q.w<.45||q.z>q.w)return 1.;
  vec3 s=q.xyz/q.w;
  float r=max(abs(s.x),abs(s.y));
  if(r>=.98)return 1.;
  return mix(1.,irSpot(s,q.w,vec2(mod(tag-1.,2.),floor((tag-1.)*.5))),detail*(1.-smoothstep(.90,.98,r)));
 }
 vec3 irLocal(vec3 p,vec3 n,float wrap){
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
   vec3 l=irLamp[i].xyz-p;
   float r=irLamp[i].w,d2=dot(l,l);
   if(r<=0.||d2>=r*r)continue;
   vec4 h=irCone[i]*vec4(p,1.);
   if(h.w<.26||h.z>h.w)continue;
   vec3 s=h.xyz/h.w;
   float edge=dot(s.xy,s.xy);
   if(edge>=.95)continue;
   float detail=irSettings.z>.5?irTint[i].w:1.;
   float vis=irSettings.w>.5&&detail>.001?mix(1.,irSpot(s,h.w,vec2(mod(float(i),2.),floor(float(i)*.5))),detail):1.;
   float incidence=max(0.,dot(n,l*inversesqrt(max(.00001,d2))));
   float cone=1.-smoothstep(irSettings.z>.5?.055:irTint[i].w,.95,edge);
   float attenuation=max(0.,1.-d2/(r*r));
   sum+=irTint[i].rgb*mix(incidence,1.,wrap)*cone*attenuation*attenuation*vis;
  }
  if(irSettings.z<.5&&irSettings.y<.88){
   vec3 warm=vec3(1.,.667,.389)*(1.-smoothstep(.0,.88,irSettings.y));
   float spill=0.;
   for(int j=0;j<6;j++){
    if(irPane[j].y< -100.)break;
    vec3 v=p-irPane[j].xyz;
    float u=max(0.,1.-dot(v,v)*.073);
    float f=dot(v.xz,vec2(sin(irPane[j].w),cos(irPane[j].w)));
    spill+=u*u*smoothstep(-.335,.19,f)*(.42+.145*max(0.,n.y));
   }
   for(int j=0;j<4;j++){
    if(irWire[j].y< -100.)break;
    vec3 v=irWire[j]-p;
    float u=max(0.,1.-dot(v,v)*.015);
    spill+=u*u*(.166+.136*max(0.,n.y))*smoothstep(-.4,1.,v.y);
   }
   sum+=warm*spill;
  }
  return sum;
 }
 vec3 irSky(vec3 p,vec3 n,float visibility,float wrap){
  float day=irSettings.y,up=clamp(.5+.5*n.y,0.,1.);
  float k=mix(max(0.,dot(n,irSun.xyz)),.82,wrap);
  float sunset=(1.-smoothstep(.08,.55,irSun.y))*smoothstep(.02,.49,day);
  vec3 direct=mix(vec3(.231,.262,.34),mix(vec3(.731,.639,.495),vec3(.91,.488,.232),sunset),day);
  vec3 sky=mix(vec3(.134,.18,.278),vec3(.328,.402,.523),day)*(.68+.47*up);
  vec3 bounce=mix(vec3(.078,.069,.066),vec3(.272,.194,.117),day)*(.19+.81*(1.-up));
  return sky+bounce+direct*irSun.w*visibility*k;
 }
 vec3 irShoulder(vec3 v){
  float p=max(max(v.r,v.g),v.b);
  float h=max(0.,p-.71);
  return v*((min(.71,p)+h/(1.+3.52*h))/max(.00001,p));
 }
 `;
 function augment(source,pass){
  const replace=(from,to)=>{
   const start=source.indexOf(from);
   if(start<0||source.indexOf(from,start+1)>=0)throw Error('Revisar luz no shader '+pass+' ('+from.slice(0,48)+')');
   source=source.replace(from,()=>to);
  };
  replace('float raveFaceMask(',common+'\nfloat raveFaceMask(');
  replace('if(flag<.2||flag>.3)return 1.0;','float occlusion=irWash(flag,point); if(flag<.2||flag>.3)return occlusion;');
  replace('return smoothstep(-.052,-.012,front);','return occlusion*smoothstep(-.052,-.012,front);');
  if(pass==='mesh'){
   source='#extension GL_OES_standard_derivatives : enable\n'+source;
   replace('      if(kind>89.){',`      vec3 face=cross(dFdx(world),dFdy(world));
      vec3 normal=face*inversesqrt(max(dot(face,face),1.e-18));
      if(kind>89.){`);
   replace('      if(outside<.5&&(kind<1.5',`      // Reinforce only the original generator-fed market, bar and service lamps.
      // Keep wash power, PA, screens and laser output in their own field.
      if(irSettings.x>.5&&outside<.5){
        vec3 baseFill=mix(vec3(.18,.207,.278),vec3(1.06,1.08,1.02),day);
        lit+=.22*night*max(vec3(0.),lit-baseFill);
      }
      if(outside<.5&&(kind<1.5`);
   replace('      vec2 p2=world.xz;',`      bool opaque=kind<1.5||(kind>2.5&&kind<4.5)||(kind>10.5&&kind<17.5)||
        (kind>18.5&&kind<19.5)||(kind>21.5&&kind<22.5)||kind>23.5;
      bool leafMat=kind>12.5&&kind<14.5||kind>26.5&&kind<27.5;
      bool physical=irSettings.x>.5&&opaque;
      vec4 leafSample=vec4(1.);
      if(kind>12.5&&kind<14.5){
        leafSample=texture2D(leaves,uv);
        if(leafSample.a<.41)discard;
        if(eye.y>10.&&distanceToEye<min(12.,(eye.y-10.)*1.32)&&mood.z>.5)discard;
      }
      float visibility=1.;
      if(physical){
        float wrap=leafMat?.64:kind>10.5&&kind<12.5?.36:.08;
        vec3 fill=outside>.5?mix(vec3(.388,.461,.592),vec3(1.08,1.07,.97),day):
          mix(vec3(.18,.207,.278),vec3(1.06,1.08,1.02),day);
        visibility=irVisibility(world,normal,leafMat);
        vec3 local=irLocal(world,normal,max(.24,wrap));
        vec3 ambient=irSky(world,normal,visibility,wrap);
        // Keep the hand-painted face differences and the generator-dependent service pools.
        vec3 lamps=max(vec3(0.),lit-fill);
        lit=ambient+local+lamps;
        // Broad diffuse fill on upright outdoor receivers. The ground and
        // canopy retain the local contrast of the real shadow maps.
        if(outside>.5&&!leafMat&&abs(kind-19.)>.5){
          lit+=vec3(.085,.103,.121)*(1.-abs(normal.y))*night;
        }
        if(outside>.5&&irSettings.w>.5&&kind<.5)lit*=irContact(world);
        if(leafMat||abs(kind-19.)<.5){
          float up=.5+.5*normal.y;
          vec3 skylight=mix(vec3(.113,.168,.233),vec3(.133,.155,.135),day);
          lit+=skylight*(.72+.55*up);
        }
        if(kind>14.5&&kind<16.5){
          vec3 v=normalize(eye-world);
          float spec=max(0.,dot(normalize(v+irSun.xyz),normal));
          lit+=pow(spec,28.)*visibility*irSun.w*mix(vec3(.23,.3,.38),vec3(.54,.46,.37),day);
        }
        if(leafMat)lit=mix(lit,lit*vec3(1.07,.98,.93),day);
        lit=mix(lit,fill+lamps+(irSettings.z>1.5?local:vec3(0.)),highMap*.83);
      }
      vec2 p2=world.xz;`);
   replace(`        vec4 leaf=texture2D(leaves,uv);
        if(leaf.a<.41)discard;
        if(eye.y>10.&&distanceToEye<min(12.,(eye.y-10.)*1.32)&&mood.z>.5)discard;`,'        vec4 leaf=leafSample;');
   replace('        float moon=smoothstep(3.,13.,world.y);',`        if(physical){
          float veins=.86+.32*green.g;
          float toward=max(0.,dot(irSun.xyz,normalize(world-eye)));
          float scatter=(.38+.62*toward*toward)*irSun.w*(.13+.87*visibility);
          vec3 through=mix(vec3(.083,.209,.359),vec3(.34,.388,.115),day);
          c.rgb*=green*(lit*veins+through*scatter);
          if(kind>13.5)c.rgb+=green*mix(vec3(.044,.098,.103),vec3(.038,.061,.043),day);
        }else{
        float moon=smoothstep(3.,13.,world.y);`);
   replace('      }else if(kind<16.5){','        }\n      }else if(kind<16.5){');
   replace('        c.rgb*=mix(vec3(.72,.76,.79),vec3(1.04),day+.2*highMap);','        c.rgb*=physical?mix(lit,vec3(.72),.26):mix(vec3(.72,.76,.79),vec3(1.04),day+.2*highMap);');
   replace('float gleam=max(0.,dot(ray,normalize(solar)));','float gleam=max(0.,dot(ray,irSettings.x>.5?irSun.xyz:normalize(solar)));');
   replace('reflected+=mix(vec3(.16,.25,.41),vec3(1.,.86,.59),day)*pow(gleam,detailLevel>2.5?138.:66.);',
    'reflected+=mix(vec3(.16,.25,.41),vec3(1.,.86,.59),day)*pow(gleam,detailLevel>2.5?138.:66.)*(irSettings.x>.5?irSun.w:1.);');
   replace('c*=texture2D(signs,uv);c.rgb*=.85+.18*day;','c*=texture2D(signs,uv);c.rgb*=physical?mix(lit,vec3(.98),.47):vec3(.85+.18*day);');
   replace('      if(c.a<.012)discard;',`      if(c.a<.012)discard;
      if(physical){
        if(kind<.5&&outside>.5&&normal.y>.75){
          // Subtle aggregate breaks up the large flat concrete and plaster faces.
          float grit=hash(floor(world.xz*79.));
          c.rgb*=1.+(.036*grit-.018)*(1.-smoothstep(4.,16.,distanceToEye));
        }
        // Distance haze is composed once in the regional mesh shader, after material lighting.
        c.rgb=irShoulder(c.rgb);
      }
      if(irSettings.x>.5&&outside>.5&&kind>19.5&&kind<20.5)c.a*=.22;`);
  }
  if(pass==='surface'){
   replace('atten=atten*atten*raveFaceMask(pvtLightData,id,fixtureColor.a,worldP,lp.xyz);',
     'if(atten<=0.||lc.a<=0.)continue;atten=atten*atten*raveFaceMask(pvtLightData,id,fixtureColor.a,worldP,lp.xyz);');
   replace('}if(surfaceParams.w>.5&&!finalArtwork){vec3 pigment=',`}
 bool physical=irSettings.x>.5&&mapCapture<.5&&!finalArtwork;
 float visibility=1.;
 vec3 local=vec3(0.);
 if(physical){
   visibility=irVisibility(worldP,surfaceN);
   local=irLocal(worldP,surfaceN,.18);
   if(surfaceParams.w<.5&&surfaceEmission<.01)
     color=fabric*tint*(irSky(worldP,surfaceN,visibility,.15)+local);
   if(coastalGround>.5&&irSettings.w>.5&&surfaceParams.w<.5)color*=irContact(worldP);
 }
 if(surfaceParams.w>.5&&!finalArtwork){vec3 pigment=`);
   replace('pvtBrdf(pigment,surfaceN,viewDir,normalize(sun),roughness,metallic)', 'pvtBrdf(pigment,surfaceN,viewDir,physical?irSun.xyz:normalize(sun),roughness,metallic)');
   replace(' color=pow(max(vec3(0.),ambient+key),vec3(.454545));',` if(physical){
   float day=irSettings.y;
   key*=visibility*irSun.w*mix(vec3(.65,.825,1.23),vec3(1.34,1.23,1.07),day);
   vec3 indirect=mix(vec3(.051,.077,.133),vec3(.113,.149,.203),day);
   if(surfaceLayout>3.5){
     vec3 lo=pow(max(fabric*tint,vec3(.0)),vec3(1.28));
     ambient=ambient*mix(.625,1.03,day)+pigment*indirect*.58;
     ambient+=lo*mix(vec3(.036,.062,.106),vec3(.008,.014,.009),day)*(.42+.58*occlusion);
     key*=mix(1.50,1.77,day);
     // Re-emitted light through the thin parts of the real crown texture.
     // This term only reaches terrain under a leaf, never behind a solid wall.
     float gaps=irCrown*irSun.w;
     vec3 transmit=mix(vec3(.176,.316,.518),vec3(.86,.738,.336),day);
     ambient+=lo*transmit*gaps*(.24+.76*max(0.,dot(irSun.xyz,surfaceN)));
     if(irSettings.w>.5)ambient*=pow(irContact(worldP),2.26);
   }else{
     ambient=ambient*mix(.415,.91,day)+pigment*indirect*.18;
   }
   ambient+=pigment*local*(.7+local);
  }
  color=pow(max(vec3(0.),ambient+key),vec3(.454545));`);
   replace('}else color=color*.62+illumination;', '}else color=physical?irShoulder(color+illumination):color*.62+illumination;');
   // Preserve opaque alpha, PA overlays, printed VJ artwork, native BRDF and sound heat maps.
  }
  if(pass==='crowd'){
   replace('float actorReceiver(vec3 p,float source,float fallback){return fallback;}',`float actorReceiver(vec3 p,float source,float fallback){
    if(irSettings.w<.5)return fallback;
    vec3 n=vec3(0.,1.,0.);
    if(source<.5){
     float power=irSun.w*max(0.,irSun.y)*mix(.21,.68,irSettings.y);
     // Use the true receiver height and the terrain penumbra, not the
     // thin sprite filter. The depth offset remains on the rasterized card.
     float key=power*irVisibility(p-vec3(0.,.026,0.),n);
     return min(.66,key/(mix(.30,.36,irSettings.y)+key));
    }
    for(int i=0;i<4;i++){
     if(abs(source-(float(i)+1.))>.4)continue;
     vec3 v=irLamp[i].xyz-p;
     float d2=dot(v,v),r=irLamp[i].w;
     if(r<=0.||d2>=r*r)return 0.;
     vec4 q=irCone[i]*vec4(p,1.);
     if(q.w<.26||q.z>q.w)return 0.;
     vec3 s=q.xyz/q.w;
     float edge=dot(s.xy,s.xy),detail=irSettings.z>.5?irTint[i].w:1.;
     if(edge>=.95)return 0.;
     float vis=detail>.001?mix(1.,irSpot(s,q.w,vec2(mod(float(i),2.),floor(float(i)*.5))),detail):1.;
     float direct=dot(irTint[i].rgb,vec3(.2126,.7152,.0722))*
       (1.-smoothstep(irSettings.z>.5?.055:irTint[i].w,.95,edge))*
       pow(max(0.,1.-d2/(r*r)),2.)*max(0.,v.y*inversesqrt(max(.00005,d2)))*vis;
     return min(.55,direct/(mix(.22,.39,irSettings.y)+direct));
    }
    return 0.;
   }`);
   replace('gl_FragColor=vec4(c.rgb/max(c.a,.001)*(lit.rgb+raveField(world))+laserColor*stripe*1.4,1.);',`vec3 field=raveField(world);
    vec3 albedo=c.rgb/max(c.a,.001);
    vec3 pigment=albedo*(lit.rgb+field);
    if(irSettings.x>.5){
     vec3 front=normalize(vec3(irView.x-world.x,.0001,irView.z-world.z));
     vec3 side=vec3(front.z,0.,-front.x);
     float axis=clamp((localUV.x-.5)*3.1,-.92,.92);
     vec3 n=normalize(front*(1.-axis*axis*.64)+side*axis+vec3(0.,.15+.54*(1.-smoothstep(.0,.4,localUV.y)),0.));
     float v=irVisibility(world,n);
     vec3 night=lit.rgb-mix(vec3(.18,.207,.278),vec3(.91,.937,.958),irSettings.y);
     vec3 base=irSky(world,n,v,.38)+max(night,vec3(0.))+irLocal(world,n,.47);
     float edge=pow(abs(axis),3.)*max(0.,-dot(front,irSun.xyz))*v*irSun.w;
     base+=vec3(.32,.36,.39)*edge;
     pigment=irShoulder(albedo*(base+field*(.83+.15*(1.-localUV.y))));
    }
    gl_FragColor=vec4(pigment+laserColor*stripe*1.4,1.);`);
  }
  return source;
 }
 function caster(gl){
  const pr=gl.createProgram();
  try{
   for(const [type,code] of [[gl.VERTEX_SHADER,casterVS],[gl.FRAGMENT_SHADER,casterFS]]){
    const s=gl.createShader(type);
    try{
     gl.shaderSource(s,code);gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(pr,s);
    }finally{gl.deleteShader(s);}
   }
   gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
   const loc={pr};
   for(const k of ['p','uv','kind'])loc[k]=gl.getAttribLocation(pr,k);
   for(const k of ['object','light','leaves','signs','base','extra','alphaMap','layer'])loc[k]=gl.getUniformLocation(pr,k);
   return loc;
  }catch(e){gl.deleteProgram(pr);throw e;}
 }
 function target(gl,size){
  const width=size*1.5,height=size;
  const tex=gl.createTexture(),z=gl.createRenderbuffer(),fb=gl.createFramebuffer();
  function release(){
   gl.deleteFramebuffer(fb);gl.deleteTexture(tex);gl.deleteRenderbuffer(z);
  }
  try{
   if(!fb||!tex||!z)throw Error('Sem memória para as sombras.');
   gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,tex);
   for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   gl.bindRenderbuffer(gl.RENDERBUFFER,z);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Atlas incompleto.');
   const boxes=[[0,0,size],[size,0,size/2]];
   for(let i=0;i<4;i++)boxes.push([size+size/4*(i%2),size/2+size/4*(i>>1),size/4]);
   return {tex,z,fb,size,boxes,release,bytes:width*height*6,px:new Float32Array([1/width,1/height,52/size])};
  }catch(e){release();throw e;}
  finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.activeTexture(gl.TEXTURE0);}
 }
 const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);

 // Static contact under houses, benches and tree trunks. Store occlusion and
 // support height, independent of the solar angle. Nothing is fed back into collision.
 function groundMap(gl,size){
  const px=size/320,values=new Uint8Array(size*size*2);
  let count=0;
  root.PVT_RAVE_PAISAGEM?.visitFootprints?.(o=>{
   if(o.type==='placa'||o.type==='mapa'||o.type==='corda')return;
   const tree=o.type==='árvore',house=o.type==='casa';
   const radius=tree?1.25:house?1.63:o.type==='banco'?.61:o.round?.55:.78;
   if(!Number.isFinite(o.x+o.z+o.w+o.d+o.low))return;
   const gain=tree?.57:house?.49:o.type==='banco'?.30:.41;
   const r=Math.hypot(o.w,o.d)+radius;
   const x0=Math.max(0,Math.floor((o.x+160-r)*px)),x1=Math.min(size,Math.ceil((o.x+160+r)*px));
   const z0=Math.max(0,Math.floor((o.z+160-r)*px)),z1=Math.min(size,Math.ceil((o.z+160+r)*px));
   const y=Math.round(Math.max(0,Math.min(255,(o.low+(o.round?.45:house?.55:0)+16)*4)));
   count++;
   for(let j=z0;j<z1;j++){
    const z=(j+.5)/px-160-o.z;
    for(let i=x0;i<x1;i++){
     const x=(i+.5)/px-160-o.x;
     const u=Math.max(0,Math.abs(x*o.c-z*o.s)-o.w),v=Math.max(0,Math.abs(x*o.s+z*o.c)-o.d);
     const d=o.round?Math.max(0,Math.sqrt(x*x+z*z)-o.w):Math.sqrt(u*u+v*v);
     if(d>=radius)continue;
     const k=(j*size+i)*2,falloff=1-d/radius;
     const shade=Math.round(gain*255*falloff*falloff);
     if(shade<=values[k])continue;
     values[k]=shade;values[k+1]=y;
    }
   }
  });
  const tex=gl.createTexture();
  if(!tex)throw Error('Sem textura de contato.');
  gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,size,size,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,values);
  gl.activeTexture(gl.TEXTURE0);
  return {tex,count,size,bytes:values.byteLength,release(){gl.deleteTexture(tex);}};
 }
 function context(gl){
  if(live.has(gl))return live.get(gl);
  const max=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const compatible=max>=1536&&gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)>=10&&gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)>=56&&
    !!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision&&!!gl.getExtension('OES_standard_derivatives');
  let failure=compatible?'':'Capacidades WebGL insuficientes',geometry=null,contact=null,depth=null,program=null,serial=0,frame=0;
  const camera=frustum(),lightPlanes=frustum(),locations=new WeakMap(),aabb=new WeakMap();
  const streets=[],windows=[],festoon=[],lamps=new Float32Array(16),tint=new Float32Array(16);
  const wire=new Float32Array(12),pane=new Float32Array(24),cones=new Float32Array(64),localKeys=new Array(4);
  let matrices=[],lastVersion,rig=[],zone='',lastScene='',keyNear='',keyFar='',keyLocal='',minute0=-1,astro,eye,day,level,party;
  const castAt=[],readers=[new Float32Array(16),new Float32Array(16)],readMatrices=[];
  const lightNow={dir:[0,0,0],lunar:false,intensity:0};
  let sunA,sunB,sampleMinute=NaN,sampledSun,visual,lastExact=NaN,readNear,readFar;
   let actorFrame=null,actorFloor=null,actorScene=null,actorLandscape=null,heroFrame=null;
   const noActorSun={dir:[0,1,0],intensity:0};
   const character={x:0,y:0,z:0,heading:0,height:1.82,distance:0,hero:true};
   const light={id:0,x:0,y:0,z:0,cx:0,cz:0,sourceY:0,base:0,opacity:0,strength:0,tall:false};
  function readSky(minute,exact,sun){
   if(!Number.isFinite(exact)||exact<minute-.000001||exact>minute+.100001)exact=minute;
   if(sampleMinute!==minute||sampledSun!==sun){
    sampleMinute=minute;sampledSun=sun;
    sunA=clock(minute,sun);sunB=clock(minute+.1);
    lastExact=NaN;
   }
   if(exact===lastExact&&readNear===matrices[0]&&readFar===matrices[1])return;
   lastExact=exact;readNear=matrices[0];readFar=matrices[1];
   const t=Math.max(0,Math.min(1,(exact-minute)*10));
   if(!t)visual=sunA;
   else if(sunA.lunar!==sunB.lunar)visual=clock(exact);
   else{
    // Normalised endpoints differ by less than a milliradian here.
    for(let i=0;i<3;i++)lightNow.dir[i]=sunA.dir[i]+t*(sunB.dir[i]-sunA.dir[i]);
    lightNow.lunar=sunA.lunar;lightNow.intensity=sunA.intensity+t*(sunB.intensity-sunA.intensity);
    visual=lightNow;
   }
   readMatrices[0]=readShadow(readNear,readers[0],castAt[0],visual);
   readMatrices[1]=readShadow(readFar,readers[1],castAt[1],visual);
  }
  const stats={passes:0,near:0,far:0,local:0,draws:0,triangles:0,frames:0,submitted:0,culled:0,skipped:0};
  const api={active:false,shadowLight:[0,0,0],shadowEye:[0,0,0],shadowW:new Float32Array(6),alpha:0,shadowClip:0,compile,begin,bind,measure,drawVisible,hidden,project,sample,
    setHero,hero,actorVisible,actorSource,actorContact,
   behind:item=>behind(camera,item),
   setGeometry(value){contact?.release();contact=null;geometry=value;streets.length=0;windows.length=0;festoon.length=0;roadX=roadZ=undefined;zone='';invalidate();},
   addStreet(b){if(b.streetLights)streets.push(...b.streetLights);if(b.windows)windows.push(...b.windows);if(b.festoons)festoon.push(...b.festoons);roadX=roadZ=undefined;},
   invalidate,dispose,
   stats:()=>({...stats,active:api.active,failure,minute:minute0,day,party,level,source:astro,
    street:streets.length,windows:windows.length,lamps:[...lamps],tints:[...tint],size:depth?.size||0,bytes:depth?.bytes||0,contacts:contact?.count||0,groundBytes:contact?.bytes||0})};
  live.set(gl,api);
  function invalidate(){serial++;keyNear=keyFar=keyLocal='';localKeys.fill('');}
  function disable(error){failure=String(error?.message||error);api.active=false;console.warn('Luz global indisponível. Mantido material original.',failure);}
  let atmosphereView=null;
  function weatherShader(shader,type,source,kind){
   if(type===gl.FRAGMENT_SHADER&&root.PVT_RAVE_DAWN){
    const weather=root.PVT_RAVE_DAWN.shader(source,kind);
    if(weather){
     gl.shaderSource(shader,weather);gl.compileShader(shader);
     if(gl.getShaderParameter(shader,gl.COMPILE_STATUS))return;
     root.PVT_RAVE_DAWN.warn(kind,gl.getShaderInfoLog(shader));
    }
   }
   gl.shaderSource(shader,source);gl.compileShader(shader);
  }
  function compile(shader,type,source,kind){
   if(type===gl.FRAGMENT_SHADER&&!failure){
    try{
     weatherShader(shader,type,augment(source,kind),kind);
     if(gl.getShaderParameter(shader,gl.COMPILE_STATUS))return;
     throw Error(kind+' '+gl.getShaderInfoLog(shader));
    }catch(e){disable(e);}
   }
   weatherShader(shader,type,source,kind);
  }
  function measure(row,data,split){
   if(!compatible)return;
   const stride=11,step=split?3*4096*stride:data.length;
   row.sections=[];
   for(let i=0;i<data.length;i+=step){
    const end=Math.min(data.length,i+step);
    let foliage=false;
    for(let v=i+9;v<end;v+=stride*3){
     const k=data.array[v];
     if(k===13||k===14||k===27){foliage=true;break;}
    }
    row.sections.push({start:i/stride,count:(end-i)/stride,foliage,b:bounds(data.array,stride,i,end,.18)});
   }
  }
  // Only reject an AABB completely behind a plane. Preserve the order of all surviving triangles.
  function ranges(row,fr,shadow,leavesOnly=false){
   let start=0,count=0;
   for(const s of row.sections){
    if(leavesOnly&&!s.foliage)continue;
    if(outside(fr,s.b)){if(!shadow)stats.culled+=s.count/3;continue;}
    if(count&&start+count!==s.start){gl.drawArrays(gl.TRIANGLES,start,count);if(shadow)stats.draws++;count=0;}
    if(!count)start=s.start;
    count+=s.count;
    if(shadow)stats.triangles+=s.count/3;
    else stats.submitted+=s.count/3;
   }
   if(count){gl.drawArrays(gl.TRIANGLES,start,count);if(shadow)stats.draws++;}
  }
  function drawVisible(row){ranges(row,camera,false);}
  function terrainBounds(p){
   let b=aabb.get(p);
   if(!b){b=bounds(p.p,3,0,p.p.length,.3);aabb.set(p,b);}
   return b;
  }
  function isTerrain(item){
   return item.key==='pvt_world_bosque_aurora'&&item.x===0&&item.y===0&&item.z===0&&item.scale===1&&!item.heading&&!item.pitch&&!item.roll;
  }
  function hidden(p,key,opt){
   if(key!=='pvt_world_bosque_aurora'||opt.x!==0||opt.y!==0||opt.z!==0||opt.scale!==1||opt.heading||opt.pitch||opt.roll)return false;
   if(!outside(camera,terrainBounds(p)))return false;
   stats.skipped+=p.i.length/3;return true;
  }
  function use(unit,tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);}
  function cast(index,matrix,items,cache){
   const [x,y,size]=depth.boxes[index],p=program;
   const fr=planes(lightPlanes,matrix);
   gl.scissor(x,y,size,size);gl.viewport(x,y,size,size);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniformMatrix4fv(p.light,false,matrix);gl.uniformMatrix4fv(p.object,false,identity);
   gl.uniform1f(p.alphaMap,0);gl.enableVertexAttribArray(p.kind);
   function batch(row,leavesOnly=false){
    if(!row?.count||!row.sections)return;
    if(row.sections.length===1&&(leavesOnly&&!row.sections[0].foliage||outside(fr,row.sections[0].b)))return;
    gl.bindBuffer(gl.ARRAY_BUFFER,row.buffer);
    gl.vertexAttribPointer(p.p,3,gl.FLOAT,false,44,0);
    gl.vertexAttribPointer(p.uv,2,gl.FLOAT,false,44,28);
    gl.vertexAttribPointer(p.kind,1,gl.FLOAT,false,44,36);
    ranges(row,fr,true,leavesOnly);
   }
   gl.uniform1f(p.layer,index<2?0:2);
   batch(geometry.fixed[0]);
   for(const s of geometry.sectors)if(!s.water)batch(s.rows[0]);
   gl.disableVertexAttribArray(p.kind);
   for(const item of items){
    const model=cache.get(item.key);
    if(!model?.static||item.cameraCentered||item.hidden||item.key.includes('sky')||behind(fr,item))continue;
    const terrain=isTerrain(item);
    gl.uniformMatrix4fv(p.object,false,terrain?identity:transform(item));
    gl.vertexAttrib1f(p.kind,item.key.startsWith('pvt_tendas_')?-2:-1);
    for(const part of model.primitives){
     if(!part.uploaded||part.frames||terrain&&outside(fr,terrainBounds(part)))continue;
     gl.uniform1f(p.alphaMap,terrain?0:part.nativeAlphaTex?2:1);
     if(!terrain){use(2,part.tex);use(3,part.nativeAlphaTex||part.tex);}
     gl.bindBuffer(gl.ARRAY_BUFFER,part.vb);
     gl.vertexAttribPointer(p.p,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(p.uv,2,gl.FLOAT,false,32,24);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,part.ib);
     gl.drawElements(gl.TRIANGLES,part.i.length,gl.UNSIGNED_SHORT,0);
     stats.triangles+=part.i.length/3;stats.draws++;
    }
   }
   if(index<2){
    // RG holds the solid blocker at full precision. Use BA for foliage above
    // the nearest wall/ground. A leaf may transmit light, a wall can never do so.
    gl.colorMask(false,false,true,true);
    gl.uniform1f(p.layer,1);gl.uniform1f(p.alphaMap,0);
    gl.uniformMatrix4fv(p.object,false,identity);gl.enableVertexAttribArray(p.kind);
    batch(geometry.fixed[0],true);
    for(const s of geometry.sectors)if(!s.water)batch(s.rows[0],true);
    gl.disableVertexAttribArray(p.kind);gl.colorMask(true,true,true,true);
   }
   stats.passes++;if(index===0)stats.near++;else if(index===1)stats.far++;else stats.local++;
  }
  function render(jobs,items,cache,opt){
   if(!jobs.length)return;
   const p=program;
   gl.bindFramebuffer(gl.FRAMEBUFFER,depth.fb);gl.viewport(0,0,depth.size,depth.size);
   gl.enable(gl.SCISSOR_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
   gl.disable(gl.DITHER);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(1,1,1,1);
   gl.useProgram(p.pr);
   try{
    gl.enableVertexAttribArray(p.p);gl.enableVertexAttribArray(p.uv);
    use(0,geometry.leaves);use(1,geometry.signs);use(2,geometry.leaves);use(3,geometry.leaves);
    gl.uniform1i(p.leaves,0);gl.uniform1i(p.signs,1);gl.uniform1i(p.base,2);gl.uniform1i(p.extra,3);
    for(const i of jobs)cast(i,matrices[i],items,cache);
   }finally{
    gl.disableVertexAttribArray(p.p);gl.disableVertexAttribArray(p.uv);gl.disableVertexAttribArray(p.kind);
    gl.colorMask(true,true,true,true);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.DITHER);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,opt.raveFrameWidth||gl.drawingBufferWidth,opt.raveFrameHeight||gl.drawingBufferHeight);gl.activeTexture(gl.TEXTURE0);
    gl.clearColor(.015,.009,.04,1);
   }
  }
  let nearest=[],rigChanged=0,editorWash=false;
  const sources=new Array(4),gainBySlot=new Float32Array(4),detailBySlot=new Float32Array(4);
  let roadX,roadZ,roadSpots=[];
  function roadClearance(gx,gz){
   if(roadX!==gx||roadZ!==gz){
    roadX=gx;roadZ=gz;roadSpots.length=0;
    for(const l of streets){
     const p=l.position;
     if((p[0]-gx*5)**2+(p[2]-gz*5)**2<50*50)roadSpots.push(p);
    }
   }
   let d2=48*48;
   for(const p of roadSpots)d2=Math.min(d2,(p[0]-eye[0])**2+(p[2]-eye[2])**2);
   // Never swap out a lighting slot that the old street selector still needs.
   return smooth(35*35,46*46,d2);
  }
  function washInView(p,r){
   for(let i=0;i<24;i+=4)if(camera[i]*p[0]+camera[i+1]*p[1]+camera[i+2]*p[2]+camera[i+3]<-r)return false;
   return true;
  }
  function lights(jobs,opt){
   const show=root.PVT_SHOW_RIG,version=show?.version?.();
   if(show&&lastVersion!==version){
    lastVersion=version;rigChanged++;
    rig=show.list('stage1').filter(f=>f.enabled&&f.kind==='light'&&/^rig-910[0-3]$/.test(f.id)).map(f=>{
     const a=f.yaw*rad,b=f.pitch*rad;
     return {id:f.id,slot:Number(f.id.slice(-1)),axis:[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],range:f.range};
    });
   }
   const gx=Math.round(eye[0]/5),gz=Math.round(eye[2]/5);
   sources.fill(null);
   const records=root.TAISKAR_PVT_LIGHTS?.records?.()||[];
   party=false;editorWash=!!opt.raveEditor;let roadFade;
   for(const l of records){
    if(!l.origin||!l.fixtureId||l.power<=0)continue;
    const d=(l.position[0]-eye[0])**2+(l.position[2]-eye[2])**2;
    const close=d<48*48;
    if(!close&&!editorWash&&d>=118*118)continue;
    for(const r of rig)if(r.id===l.fixtureId&&(close||washInView(l.position,r.range*1.36))){
     const detail=editorWash?1:1.-smooth(37*37,48*48,d);
     const gain=detail===1?1:detail+(1-detail)*(roadFade??=roadClearance(gx,gz))*(1-smooth(74*74,118*118,d));
     if(gain>.0001){
      party=true;sources[r.slot]=l;gainBySlot[r.slot]=gain;detailBySlot[r.slot]=detail;
     }
     break;
    }
   }
   const now=party?'rig':gx+':'+gz;
   if(now!==zone){
    zone=now;
    const dist=p=>(p[0]-gx*5)**2+(p[2]-gz*5)**2;
    const closest=(list,r,get)=>list.filter(l=>dist(get(l))<r*r).sort((a,b)=>dist(get(a))-dist(get(b)));
    nearest=party?[]:closest(streets,29,a=>a.position).slice(0,4);
    const panes=party?[]:closest(windows,26,a=>a.position).slice(0,6);
    const wires=party?[]:closest(festoon,27,a=>a).slice(0,4);
    pane.fill(-200);wire.fill(-200);
    for(let i=0;i<panes.length;i++){
     const w=panes[i];pane.set(w.position,i*4);pane[i*4+3]=Math.atan2(w.nx,w.nz);
    }
    for(let i=0;i<wires.length;i++)wire.set(wires[i],i*3);
   }
   let stamp=party?'w'+rigChanged:'s';
   lamps.fill(0);tint.fill(0);
   if(party){
    for(const r of rig){
     const l=sources[r.slot];if(!l)continue;
     const j=r.slot*4;
     lamps.set(l.position,j);lamps[j+3]=r.range*1.36;
     for(let k=0;k<3;k++)tint[j+k]=l.color[k]*l.power*.365*gainBySlot[r.slot];
     tint[j+3]=detailBySlot[r.slot];
     stamp+=r.id+':'+l.position.join()+':'+(tint[j+3]>.001?'d':'l')+'|';
    }
   }else if(day<.88){
    for(let i=0;i<nearest.length;i++){
     const o=nearest[i],j=4*i;
     lamps.set(o.position,j);lamps[j+3]=o.radius;
     const gain=1.-smooth(0,.88,day);
     tint[j]=1.496*gain;tint[j+1]=.993*gain;tint[j+2]=.555*gain;tint[j+3]=.16;
     stamp+=o.position.join()+'|';
    }
   }
   if(stamp===keyLocal||stamp==='s')return;
   keyLocal=stamp;
   for(let i=0;i<4;i++)if(lamps[i*4+3]>0){
    const k=i*4,r=party?rig.find(e=>e.slot===i):null;
    const m=perspective(lamps.subarray(k,k+3),r?r.axis:[0,-1,0],r ? .645 : 1.82,lamps[k+3]);
    matrices[i+2]=m;cones.set(m,i*16);
    if(!party||tint[k+3]>.001){
     const tile=(party?'w'+r.id+':'+rigChanged:'s')+':'+lamps[k]+','+lamps[k+1]+','+lamps[k+2]+','+lamps[k+3];
     if(tile!==localKeys[i]){localKeys[i]=tile;jobs.push(i+2);}
    }
   }
  }
  function update(opt,items,cache,minute,exact){
   if(!program)program=caster(gl);
   if(!contact)contact=groundMap(gl,Math.min(1536,max));
   const size=Math.min([0,1024,2048,3072][level],max>=4608?3072:max>=3072?2048:1024);
   if(depth?.size!==size){
    depth?.release();depth=null;invalidate();depth=target(gl,size);
   }
   stats.submitted=stats.culled=stats.skipped=0;
   let scene=serial+'';
   for(const m of items){
    if(m.cameraCentered)continue;
    const model=cache.get(m.key);
    if(!model?.static)continue;
    scene+='|'+m.key+'#'+m.x+','+m.y+','+m.z+','+m.scale+','+m.heading+','+(m.pitch||0)+','+(m.roll||0)+','+(model.primitives[0]?.uploaded?1:0);
   }
   if(scene!==lastScene){lastScene=scene;keyNear=keyFar=keyLocal='';localKeys.fill('');}
   // The visual clock advances at a fraction of a simulated minute per frame.
   // Keep the original atlas redraw keys; the receiver matrix alone follows the visual clock.
   const jobs=[],a=Math.round(minute*2)/2,b=Math.round(minute/2)*2;
   const nearStep=8,farStep=24;
   const cell=step=>Math.round(eye[0]/step)+':'+Math.round(eye[1]/step)+':'+Math.round(eye[2]/step);
   const near=a+':'+cell(nearStep),far=b+':'+cell(farStep);
   if(keyNear!==near||keyFar!==far){
    if(keyNear!==near){
     keyNear=near;minute0=minute;astro=clock(minute,opt.sun);
     matrices[0]=ortho(eye,astro.dir,52,size,nearStep);castAt[0]=astro;jobs.push(0);
    }
    if(keyFar!==far){
     keyFar=far;matrices[1]=ortho(eye,astro.dir,156,size/2,farStep);castAt[1]=astro;jobs.push(1);
    }
   }
   lights(jobs,opt);
   render(jobs,items,cache,opt);
   readSky(minute,exact,opt.sun);
   stats.frames++;
  }
  function begin(opt,items,cache,surfaceProgram){
   api.active=false;api.lastCull=null;atmosphereView=opt;heroFrame=null;actorFrame=null;
   const minute=root.PVT_RAVE_CAMERA?.skyMinute?.();
   level=root.PVT_RAVE_GRAPHICS?.profile?.()?.rank??0;
   if(!failure&&level>0&&geometry?.fixed?.length&&!opt.capture&&!opt.portrait&&Number.isFinite(minute)){
    eye=opt.eye;day=Math.min(1,Math.max(0,(opt.daylight-.1)/.84));
    planes(camera,opt.vp);
    try{update(opt,items,cache,minute,root.PVT_RAVE_CAMERA.skyMinuteExact?.());api.active=true;}catch(e){disable(e);}
   }
   if(!level&&depth){contact?.release();contact=null;depth.release();depth=null;invalidate();}
   actorScene=root.PVT_SCENE;actorFloor=actorScene?.floor;
   actorLandscape=root.PVT_RAVE_STANDARD_MAPS?.stage?null:root.PVT_RAVE_PAISAGEM?.shadowReceiver;
   if(!opt.capture&&!opt.portrait&&actorFloor){
     actorFrame=opt.vp;
     if(!api.active){
      eye=opt.eye;day=Math.min(1,Math.max(0,(opt.daylight-.1)/.84));
      planes(camera,opt.vp);
      // The light preset must not allocate a shadow map. Same visual clock, just the solar shape.
      if(Number.isFinite(minute))readSky(minute,root.PVT_RAVE_CAMERA?.skyMinuteExact?.(),opt.sun);
      else{visual=noActorSun;lastExact=NaN;}
     }
   }
   gl.useProgram(surfaceProgram);bind(surfaceProgram);
  }
  function bind(pr){
   root.PVT_RAVE_DAWN?.bind(gl,pr,atmosphereView);
   if(!compatible)return;
   let u=locations.get(pr);
   if(!u){
    u={};
    for(const k of ['irDepth','irGround','irNear','irFar','irSun','irPixel','irView','irSettings','irCone','irLamp','irTint','irWire','irPane']){
     const array=k==='irCone'||k==='irLamp'||k==='irTint'||k==='irWire'||k==='irPane';
     u[k]=gl.getUniformLocation(pr,k+(array?'[0]':''));
    }
    locations.set(pr,u);
   }
   if(!api.active){
    gl.uniform4f(u.irSettings,0,0,0,0);gl.uniform1i(u.irDepth,0);gl.uniform1i(u.irGround,0);return;
   }
   if(u.irGround){use(9,contact.tex);gl.uniform1i(u.irGround,9);}
   use(8,depth.tex);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.irDepth,8);
   gl.uniformMatrix4fv(u.irNear,false,readMatrices[0]);gl.uniformMatrix4fv(u.irFar,false,readMatrices[1]);gl.uniformMatrix4fv(u.irCone,false,cones);
   gl.uniform4f(u.irSun,visual.dir[0],visual.dir[1],visual.dir[2],visual.intensity);
   gl.uniform4f(u.irSettings,level,day,party?(editorWash?2:1):0,1);
   gl.uniform3fv(u.irPixel,depth.px);gl.uniform3fv(u.irView,eye);
   gl.uniform4fv(u.irLamp,lamps);gl.uniform4fv(u.irTint,tint);gl.uniform4fv(u.irPane,pane);gl.uniform3fv(u.irWire,wire);
  }
  // CPU probe for translucent particles. Cone falloff and the current sky, no readback.
  function sample(x,y,z,out){
   if(!api.active){out[0]=.48;out[1]=.52;out[2]=.63;return out;}
   let r=.207+.583*day,g=.269+.527*day,b=.39+.42*day;
   for(let i=0;i<4;i++){
    const j=i*4,radius=lamps[j+3];if(radius<=0)continue;
    const dx=lamps[j]-x,dy=lamps[j+1]-y,dz=lamps[j+2]-z,d=dx*dx+dy*dy+dz*dz;
    if(d>=radius*radius)continue;
    const k=16*i;
    const w=cones[k+3]*x+cones[k+7]*y+cones[k+11]*z+cones[k+15];
    if(w<.3)continue;
    const h=cones[k]*x+cones[k+4]*y+cones[k+8]*z+cones[k+12];
    const v=cones[k+1]*x+cones[k+5]*y+cones[k+9]*z+cones[k+13];
    const fall=(1-d/(radius*radius))**2*(1-smooth(party?.055:tint[j+3],.95,(h*h+v*v)/(w*w)));
    r+=tint[j]*fall;g+=tint[j+1]*fall;b+=tint[j+2]*fall;
   }
   out[0]=Math.min(1.6,r);out[1]=Math.min(1.6,g);out[2]=Math.min(1.6,b);return out;
  }
  function setHero(opt,avatar,select){
   if(!actorFrame||actorFrame!==opt.vp||opt.capture||opt.portrait)return false;
   heroFrame=opt.vp;
   character.x=opt.x;character.y=opt.y;character.z=opt.z;character.heading=opt.heading||0;
   character.height=root.PVT_AVATAR?.height??1.82;
   character.airborne=!!opt.pose?.airborne;
   character.distance=Math.hypot(opt.eye[0]-opt.x,opt.eye[2]-opt.z);
   character.atlas=-1;character.silhouette=select;
   const m=character.motion??(character.motion={bob:0,sway:0,height:0});
   m.sway=avatar?.sway||0;
   character.shadowGround=NaN;
   if(character.airborne&&actorScene?.support){
    const flat=actorFloor.call(actorScene,opt.x,opt.z);
    if(opt.y-flat>.16)character.shadowGround=actorScene.support(opt.x,opt.z,opt.y-.01,.07);
   }
   return true;
  }
  function hero(opt){return heroFrame===opt.vp?character:null;}
  function actorVisible(n,opt){
   if(!actorFrame||actorFrame!==opt.vp||(n.mythEther??1)<.024)return false;
   if(Math.abs(opt.eye[1]-n.y)>62)return false;
   // A body can be just off-frame while the ground silhouette is still visible.
   const margin=Math.min(9,2.6+n.height*2.8);
   for(let i=0;i<24;i+=4)
    if(camera[i]*n.x+camera[i+1]*n.y+camera[i+2]*n.z+camera[i+3]<-margin)return false;
   return true;
  }
  function receiverGround(x,z){
   const terrain=actorFloor.call(actorScene,x,z);
   return actorLandscape?actorLandscape(x,z,terrain):terrain;
  }
  function foothold(n){
   const flat=receiverGround(n.x,n.z),base=n.shadowGround;
   if(Number.isFinite(base))return Math.max(flat,base);
   if(n.hero)return n.airborne?flat:Math.max(flat,n.y);
   // Authored town sprites use a deliberate foot lift below 6.1 cm.
   // The DJ, upper deck and similar elevated actors still need their own receiver.
   return n.y-flat>.22?n.y:flat;
  }
  function actorContact(n,width,out){
   if(n.airborne||(n.mythEther??1)<.024)return 0;
   const a=n.heading||0,c=Math.cos(a),s=Math.sin(a),base=foothold(n);
   if(n.y-base>.25)return 0; // suspended fabric performer
   const walk=(n.role==='walk'||n.poseTown==='walk'),lie=n.poseTown==='lie';
   const w=Math.min(lie?.96:.74,Math.max(.27,width*.46));
   const d=lie?.63:walk?.27:.21;
   const follow=base-receiverGround(n.x,n.z)<.17;
   for(let i=0;i<6;i++){
    const k=i*3;
    if(i===3||i===4){const from=i===3?0:6;out[k]=out[from];out[k+1]=out[from+1];out[k+2]=out[from+2];continue;}
    const u=(quad[i][0]*2-1)*w,v=(quad[i][1]*2-1)*d;
    const x=n.x+c*u+s*v,z=n.z-s*u+c*v;
    const y=follow?receiverGround(x,z):base;
    out[k]=x;out[k+1]=y+.027;out[k+2]=z;
   }
   return (.13+.12*day)*(n.mythEther??1)*(1.-smooth(21,40,n.distance));
  }
  function actorSource(n){
   const ground=foothold(n),height=n.height,jump=Math.max(0,n.y-ground);
   const s=visual.dir,sky=visual.intensity*Math.max(0,s[1])*(.22+.61*day);
   const inset=Math.min(height*.4,.72),py=n.y+inset;
   let x=s[0],y=s[1],z=s[2],local=0,score=sky;
   // This is the same field already lighting the ground. Select the strongest
   // contributing cone, never the average of lamps pointing in different directions.
   if(api.active&&day<.84){
    for(let i=0;i<4;i++){
     const j=4*i,k=16*i,r=lamps[j+3];
     if(r<=0)continue;
     const dx=lamps[j]-n.x,dy=lamps[j+1]-py,dz=lamps[j+2]-n.z;
     const d2=dx*dx+dy*dy+dz*dz;
     if(dy<=.19||d2>=r*r)continue;
     const dep=cones[k+3]*n.x+cones[k+7]*py+cones[k+11]*n.z+cones[k+15];
     if(dep<=.26)continue;
     const ax=cones[k]*n.x+cones[k+4]*py+cones[k+8]*n.z+cones[k+12];
     const az=cones[k+1]*n.x+cones[k+5]*py+cones[k+9]*n.z+cones[k+13];
     const lum=tint[j]*.2126+tint[j+1]*.7152+tint[j+2]*.0722;
     const strength=lum*(1-d2/(r*r))**2*(1-smooth(party?.055:tint[j+3],.95,(ax*ax+az*az)/(dep*dep)))*
      (.2+.8*dy/Math.sqrt(d2));
     if(strength>score){score=strength;x=dx;y=dy+inset;z=dz;local=i+1;}
    }
   }
   const flat=Math.hypot(x,z);
   if(score<.005||flat<.018||!local&&y<.065)return false;
   // Suppress almost-vertical silhouette quads; the existing shoe contact is the limit.
   const length=local?flat*height/Math.max(.45,y-height*.63):flat*height/Math.max(.23,y);
   const a=smooth(.035,.16,length)*smooth(.004,.054,score)*(n.mythEther??1)*(1-.46*smooth(.07,1.5,jump));
   if(a<.009)return false;
   light.id=local;light.x=x;light.y=y;light.z=z;light.cx=z/flat;light.cz=-x/flat;
   light.sourceY=n.y+y;light.base=ground;light.opacity=a;light.strength=score;
   light.tall=ground-receiverGround(n.x,n.z)>.17;
   const face=api.shadowEye;face[0]=n.x+x;face[1]=n.y+y;face[2]=n.z+z;
   return true;
  }
  function project(n,m,width,out,pivot){
   const {id,x,y,z,cx,cz,sourceY,base,strength,opacity,tall}=light,weight=api.shadowW;
   const h=(n.hero?m.height:n.height)+(m.bob||0);
   const distance=Math.hypot(x,z),reach=Math.min(9,3.2+h*1.52)/distance;
   const tMax=id?Math.min(1.35,reach):reach;
   const inverse=1/Math.max(.23,y);
   const top=id?Math.min(sourceY-.20,(base+tMax*sourceY)/(1+tMax)):base+tMax/inverse;
   const clip=Math.min(1,(top-n.y)/h);
   if(clip<.20)return false;
   for(let i=0;i<6;i++){
    const k=i*3,u=(quad[i][0]-pivot)*width,v=1-quad[i][1];
    if(i===3||i===4){
     const from=i===3?0:6;out[k]=out[from];out[k+1]=out[from+1];out[k+2]=out[from+2];weight[i]=weight[from/3];continue;
    }
    const py=n.y+v*h*clip,side=u+v*(m.sway||0);
    const div=id?1/Math.max(.20,sourceY-py):inverse;
    let t=Math.max(-.21,Math.min(tMax,(py-base)*div));
    let factor=id?1+t:1;
    let px=n.x+cx*side*factor-x*t,pz=n.z+cz*side*factor-z*t;
    let floor=base;
    if(tall&&actorScene?.support){
     floor=actorScene.support(px,pz,base+.08,.035);
     // Never pull a floating sheet from the stage rim to the distant terrain.
     if(!Number.isFinite(floor)||Math.abs(floor-base)>.31)return false;
    }else{
     floor=receiverGround(px,pz);
     if(Math.abs(floor-base)>.52)return false;
     // Sample the terrain again after compensating for its slope. Two gentle
     // height evaluations keep a planted footprint without tracing mesh rays.
     t=Math.max(-.21,Math.min(tMax,(py-floor)*div));factor=id?1+t:1;
     px=n.x+cx*side*factor-x*t;pz=n.z+cz*side*factor-z*t;
     floor=receiverGround(px,pz);
     if(Math.abs(floor-base)>.52)return false;
    }
    // Keep the homogeneous lamp scale for projective sprite sampling. A point light
    // makes a trapezoid; an affine UV per triangle pinches the head at its diagonal.
    weight[i]=factor;
    out[k]=px;out[k+1]=floor+.026;out[k+2]=pz;
   }
   api.alpha=opacity;api.shadowClip=1-clip;
   const ink=api.shadowLight;ink[0]=id;ink[1]=Math.min(.66,strength/(.36+strength));ink[2]=Math.min(.14,(1-clip)*1.85);
   return true;
  }
  function dispose(){
   if(!gl.isContextLost()){
    contact?.release();depth?.release();
    if(program)gl.deleteProgram(program.pr);
   }
   geometry=null;contact=program=depth=null;api.active=false;invalidate();live.delete(gl);
  }
  return api;
 }
 root.PVT_RAVE_IRRADIANCE=Object.freeze({context});
})(globalThis);
