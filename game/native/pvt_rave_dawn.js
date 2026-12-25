/* Primeira Noite: a shallow radiation mist off the coast and over the valley.
 * Pure geometry / simulated clock. No draw, sampler, simulation tick or save state. */
(function(root){
 'use strict';
 const MAP='map-rave-primeira-noite',programs=new WeakMap(),warnings=new Set();
 const s=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
 // Arrive around 05:00, linger through sunrise and disperse by the 07:00 reporting boundary.
 function sample(minute){
  return Number.isFinite(minute)&&minute>297&&minute<420?
   s(297,329,minute)*(1-s(382,420,minute)):0;
 }
 function context(opt){
  if(opt?.capture||opt?.portrait||root.PVT_MAPS?.current?.()?.id!==MAP)return 0;
  const minute=root.PVT_RAVE_CAMERA?.skyMinuteExact?.()??root.PVT_RAVE_CAMERA?.skyMinute?.();
  return sample(minute);
 }
 function bind(gl,program,opt){
  let locations=programs.get(program);
  if(!locations){
   locations={phase:gl.getUniformLocation(program,'raveDawn'),eye:gl.getUniformLocation(program,'raveDawnEye')};
   programs.set(program,locations);
  }
  if(locations.phase==null)return;
  const minute=root.PVT_RAVE_CAMERA?.skyMinuteExact?.()??root.PVT_RAVE_CAMERA?.skyMinute?.();
  const peak=opt?.eye&&opt.eye.length>=3&&!opt.capture&&!opt.portrait&&root.PVT_MAPS?.current?.()?.id===MAP?sample(minute):0;
  // Nothing changes outside the window. Do not advance effects with wall time or on pause.
  gl.uniform2f(locations.phase,peak,peak?s(328,403,minute):0);
  if(peak&&locations.eye!=null)gl.uniform3fv(locations.eye,opt.eye);
 }
 function warn(kind,error){
  if(warnings.has(kind))return;
  warnings.add(kind);
  console.warn('Serração · mantida atmosfera original ('+kind+'): '+error);
 }

 const glsl=`
 uniform vec2 raveDawn;
 uniform vec3 raveDawnEye;

 // The floor in the graded valley is 2.3 m and the village 2.76 m above sea level.
 // The fully dense layer begins over water/low ground and thins to nothing at 12.5 m.
 float dawnHeight(float metres){return clamp((metres-1.25)/11.25,0.,1.);}
 float dawnLayer(float metres){
  float h=dawnHeight(metres);
  return 1.-h*h*(3.-2.*h);
 }
 // Antiderivative of a smoothstep vertical profile. This integrates through the
 // layer even looking down from above, with no steps, samples or depth reads.
 float dawnArea(float x){
  float u=clamp(x,0.,1.);
  return min(0.,x)+u*(1.-u*u*(1.-.5*u));
 }
 vec2 dawnOptical(vec3 p,vec3 eyeWorld){
  if(raveDawn.x<=0.||min(p.y,eyeWorld.y)>=12.5)return vec2(0.);
  vec3 ray=p-eyeWorld;
  // Scaled before length: the no-highp path must not square distant terrain coords.
  float ds=length(ray*.0625);
  float a=(eyeWorld.y-1.25)/11.25,b=(p.y-1.25)/11.25,d=b-a;
  float column=abs(d)>.024?(dawnArea(b)-dawnArea(a))/d:dawnLayer((p.y+eyeWorld.y)*.5);
  vec2 bank=p.xz*.5+eyeWorld.xz*.5;
  vec2 f=1.-abs(2.*fract(vec2(dot(bank,vec2(.012,.009)),dot(bank,vec2(-.008,.014)))+vec2(.29,.61))-1.);
  float billow=.82+dot(f*f*(3.-2.*f),vec2(.20,.17));
  float extinction=min(.87,1.-exp2(-.398*raveDawn.x*max(column,0.)*billow*ds));
  float sunward=max(0.,dot(ray*.0625,vec3(-.91,.075,.408))/max(ds,.0008));
  return vec2(extinction,sunward*sunward);
 }
 vec3 dawnAir(float facing){
  vec3 fill=mix(vec3(.175,.225,.301),vec3(.423,.471,.511),raveDawn.y);
  return fill+facing*facing*mix(vec3(.072,.047,.021),vec3(.223,.150,.072),raveDawn.y);
 }
 vec3 dawnPaint(vec3 surface,vec3 p,vec3 eyeWorld,vec3 received){
  if(raveDawn.x<=0.)return surface;
  vec2 path=dawnOptical(p,eyeWorld);
  // A small colour lobe belongs to the same visible light the material already received.
  // Do not re-query the light grids or let fog light up switched-off wash/laser units.
  vec3 litMist=clamp(received,0.,1.)*.19;
  return mix(surface,dawnAir(path.y),path.x)+litMist*path.x;
 }
 float dawnTransmission(vec3 p,vec3 eyeWorld){
  return 1.-.72*dawnOptical(p,eyeWorld).x;
 }
 float dawnBeam(float core,float x,vec3 p,vec3 eyeWorld){
  if(raveDawn.x<=0.)return core;
  float air=dawnLayer(p.y)*raveDawn.x;
  float bloom=.36*exp2(-6.*x*x)*(1.-smoothstep(.69,1.,abs(x)))*air;
  return (core+bloom)*dawnTransmission(p,eyeWorld);
 }
 `;
 const replace=(s,a,b)=>{
  if(s.split(a).length!==2)throw Error('âncora GLSL mudou: '+a.slice(0,70));
  return s.replace(a,()=>b);
 };
 function shader(source,kind){
  try{
   let f=source;
   if(kind==='surface'){
    const opaque='if(!finalArtwork&&(pvtLightActive>.5||surfaceParams.w>.5)){';
    f=replace(f,opaque,'vec3 dawnReceived=vec3(0.);'+opaque);
    const sunlight=f.includes('bool physical=irSettings.x>.5')?'+local*.26':'';
    f=replace(f,'if(garmentUv>.5){float garmentGlow','if(raveDawn.x>0.)dawnReceived=illumination'+sunlight+';if(garmentUv>.5){float garmentGlow');
    f=replace(f,'gl_FragColor=vec4(color,1.);',`
     if(mapCapture<.5&&!finalArtwork&&soundHeatParams.z<.5&&!(materialMode>8.5&&materialMode<10.5))
      color=dawnPaint(color,worldP,eye,dawnReceived);
     gl_FragColor=vec4(color,1.);`);
   }else if(kind==='mesh'){
    f=replace(f,'vec3 lit;','vec3 lit,dawnReceived=vec3(0.);');
    f=replace(f,'lit+=raveField(world);','{vec3 stageField=raveField(world);lit+=stageField;dawnReceived+=stageField;}');
    const lit='vec3 local=irLocal(world,normal,max(.24,wrap));';
    if(f.includes(lit))f=replace(f,lit,lit+'dawnReceived=local*.31;');
    f=replace(f,'gl_FragColor=vec4(coast(normalize(world)),1.);',`
     vec3 viewRay=normalize(world),skySource=coast(viewRay);
     if(raveDawn.x>0.&&viewRay.y<.15){
      vec2 path=dawnOptical(eye+viewRay*145.,eye);
      float horizon=1.-smoothstep(.025,.15,abs(viewRay.y));
      skySource=mix(skySource,dawnAir(path.y),path.x*horizon*.72);
     }
     gl_FragColor=vec4(skySource,1.);`);
    f=replace(f,'gl_FragColor=c;',`
     if(raveDawn.x>0.){
      if(kind>5.5&&kind<6.5)c.a*=dawnTransmission(world,eye);
      else if(kind>4.5&&kind<5.5||kind>6.5&&kind<7.5||kind>19.5&&kind<20.5)
       c.a*=dawnTransmission(world,eye)*(1.+.27*raveDawn.x*dawnLayer(world.y));
      else c.rgb=dawnPaint(c.rgb,world,eye,dawnReceived);
     }
     gl_FragColor=c;`);
   }else if(kind==='crowd'){
    const a='gl_FragColor=vec4(pigment+laserColor*stripe*1.4,1.);';
    const b='gl_FragColor=vec4(c.rgb/max(c.a,.001)*(lit.rgb+raveField(world))+laserColor*stripe*1.4,1.);';
    const illuminated='laserColor*stripe*1.4';
    f=f.includes(a)?replace(f,a,'gl_FragColor=vec4(dawnPaint(pigment+'+illuminated+',world,raveDawnEye,field),1.);'):
     replace(f,b,'vec3 dawnField=raveField(world);gl_FragColor=vec4(dawnPaint(c.rgb/max(c.a,.001)*(lit.rgb+dawnField)+'+illuminated+',world,raveDawnEye,dawnField),1.);');
    // Transmit light only on additive laser hits and reduce the distance contrast of old contact shadows.
    f=replace(f,'vec4(laserColor*stripe*1.4,0.);return;', 'vec4(laserColor*stripe*1.4*dawnTransmission(world,raveDawnEye),0.);return;');
    f=f.replaceAll('gl_FragColor=vec4(0.,0.,0.,a);return;','gl_FragColor=vec4(0.,0.,0.,a*dawnTransmission(world,raveDawnEye));return;');
   }else if(kind==='sonic'){
    f=replace(f,'beamCore*.62*(1.-smoothstep(0.,1.,tex.y))','dawnBeam(beamCore,q.x,dawnWorld,raveDawnEye)*.62*(1.-smoothstep(0.,1.,tex.y))');
    f=replace(f,'void main(){','varying PVT_PRECISION vec3 dawnWorld;\nvoid main(){');
   }else return null;
   return replace(f,'void main(){',glsl+'\nvoid main(){');
  }catch(error){
   warn(kind,error.message);
   return null;
  }
 }
 root.PVT_RAVE_DAWN=Object.freeze({sample,context,bind,shader,warn});
})(globalThis);
