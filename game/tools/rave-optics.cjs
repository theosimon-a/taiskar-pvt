'use strict';
// Add an exact-identity receiver to Rave's local, already adapted sprite stream.
function replace(s,a,b){
 if(s.split(a).length!==2)throw Error('Rever laser no público · '+a.slice(0,56));
 return s.replace(a,()=>b);
}
function app(s){
 s=replace(s,'scene.draw(geometry,viewer',
  'const laserReady=crowd?.primeLaser?.(opt,actor.state);const laserProps=laserReady?scene.props(viewer):null;renderer.primeRaveLaser(laserProps);scene.draw(geometry,viewer');
 return replace(s,'const drawnProps=scene.props(viewer);','const drawnProps=laserProps??scene.props(viewer);');
}
function crowd(s){
 s=replace(s,'beams=root.TAISKAR_PVT_LIGHTS.beams(),ambient=', 
  'beams=root.TAISKAR_PVT_LIGHTS.beams(),receiver=root.PVT_RAVE_LASER_NPC,strict=receiver?.collect(beams),ambient=');
 s=replace(s,'n.laser=closestBeam(n,beams);','n.laser=strict?null:closestBeam(n,beams);');
 s=replace(s,'width=n.mythWidth??n.height*sprite.aspect;',
  'width=n.mythWidth??n.height*sprite.aspect;const spotCount=strict?receiver.pack(n,frames,m,width,axes?axes.right[0]:rx,axes?axes.right[2]:rz):0;');
 if(s.split('varying vec3 laserColor;').length!==3)throw Error('Rever formato de cor do feixe.');
 s=s.replaceAll('varying vec3 laserColor;','varying vec3 laserTint;');
 s=replace(s,'laserColor=r3.xyz;','laserTint=r3.xyz;');
 s=replace(s,'vec3 ray=laserEnd.xyz-laserStart.xyz;','vec3 laserColor=laserTint;vec3 ray=laserEnd.xyz-laserStart.xyz;');
 s=replace(s,'*step(along,1.);gl_FragColor',`*step(along,1.);
 if(laserEnd.w<0.){
  vec2 size=vec2(-laserEnd.w,1.);
  vec2 a=(localUV-laserStart.xy)*size,b=(localUV-laserStart.zw)*size;
  vec2 delta=vec2(dot(a,a),dot(b,b));
  vec2 k=exp(-delta*1080.)*1.18+exp(-delta*164.)*.57;
  laserColor=(laserEnd.rgb*k.x+laserTint*k.y);
  stripe=1.;
 }
 if(shadow<-.5){gl_FragColor=vec4(laserColor*stripe*1.4,0.);return;}
 gl_FragColor`);
 s=replace(s,'const data=new Float32Array(512*6*STRIDE),','const extraHits=new Float32Array(128*6*STRIDE),data=new Float32Array(512*6*STRIDE),');
 s=replace(s,'const batches=[]','let extraOffset=0;const impacts=[],batches=[]');
 s=replace(s,'offset=fill(data,offset,n,positions,frames,view,m,',`for(let j=2;j<spotCount&&extraOffset+6*STRIDE<=extraHits.length;j+=2){
  receiver.pack(n,frames,m,width,axes?axes.right[0]:rx,axes?axes.right[2]:rz,j);
  let part=impacts.at(-1);if(!part||part.atlas!==n.atlas){part={atlas:n.atlas,start:extraOffset/STRIDE,count:0};impacts.push(part);}
  part.count+=6;extraOffset=fill(extraHits,extraOffset,n,positions,frames,view,m,black,1);
 }
 if(spotCount>2)receiver.pack(n,frames,m,width,axes?axes.right[0]:rx,axes?axes.right[2]:rz);
 offset=fill(data,offset,n,positions,frames,view,m,`);
 s=replace(s,'draws+=1+batches.length;gl.disable(gl.BLEND);',`draws+=1+batches.length;
 if(extraOffset){
  // Only additional simultaneous hits on the same person need another pass.
  // EQUAL and the same alpha mask prevent lighting an occluder or empty pixels.
  gl.depthMask(false);gl.depthFunc(gl.EQUAL);gl.blendFunc(gl.ONE,gl.ONE);gl.uniform1f(shadowUniform,-1);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,extraHits.subarray(0,extraOffset));
  for(const r of impacts){
   gl.bindTexture(gl.TEXTURE_2D,textures[r.atlas]);gl.drawArrays(gl.TRIANGLES,r.start,r.count);
  }
  draws+=impacts.length;
  gl.depthMask(true);gl.depthFunc(gl.LESS);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1f(shadowUniform,0);
 }
 gl.disable(gl.BLEND);`);
 return s;
}
function surfaces(s){
 s=replace(s,'   drawProps(opt,instances){',"   primeRaveLaser(instances){\n    const surfaces=root.PVT_RAVE_LASER_SURFACE;\n    surfaces?.begin(instances?.raveOptical||instances||[],cache,instances&&root.PVT_RAVE_LIGHT_CUE?.opticalPlot());\n   },\n   drawProps(opt,instances){");
 s=replace(s,'uniform float scarFloorMaterial;','uniform float scarFloorMaterial;uniform float raveLaserReceiver;');
 s=replace(s,"'scarFloorMaterial','astraNight'","'raveLaserReceiver','scarFloorMaterial','astraNight'");
 s=replace(s,'gl.useProgram(program);const appearanceTint','gl.useProgram(program);gl.uniform1f(u.raveLaserReceiver,opt.capture?0:(root.PVT_RAVE_LASER_SURFACE?.target(opt)||0));const appearanceTint');
 s=replace(s,'vec3 illumination=vec3(0.);float garmentExposure',
  'vec3 illumination=vec3(0.),laserCoat=vec3(0.);float garmentExposure');
 s=replace(s,'atten=atten*atten*raveFaceMask(pvtLightData,id,fixtureColor.a,worldP,lp.xyz);',
  "if(raveIsSurface(fixtureColor.a)){\n   if(lc.a>.001&&atten>0.)laserCoat+=lc.rgb*min(1.4,lc.a)*raveOpticalContact(pvtLightData,id,raveLaserReceiver,-delta,lp.w);\n   continue;\n  }atten=atten*atten*raveFaceMask(pvtLightData,id,fixtureColor.a,worldP,lp.xyz);");
 s=replace(s,'else color=color*.62+illumination;if(garmentUv>',
  'else color=color*.62+illumination;color+=laserCoat*(.69+.31*sqrt(clamp(base.rgb*tint,vec3(0.),vec3(1.))));if(garmentUv>');
 return s;
}
module.exports=Object.freeze({app,crowd,surfaces});
