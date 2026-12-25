/* Rave-only display policy. The CSS viewport, picking and save slot stay independent. */
(function(root){
  'use strict';
  const key='pvt-rave-display-v1',original=root.PVT_GRAPHICS;
  const modes={low:['Leve',.67,12,0,0,1],medium:['Médio',.85,24,.5,0,2],
    high:['Alto',1,48,1,0,4],ultra:['Ultra',1.15,96,1,1,8]};
  const levels=Object.freeze(Object.fromEntries(Object.entries(modes).map(([id,values],rank)=>{
    const [label,pixelScale,lights,bump,parallax,anisotropy]=values;
    return [id,Object.freeze({...original?.levels[id],label,rank,dust:[0,24,48,80][rank],pixelScale,lights,bump,parallax,anisotropy})];
  })));
  const resolutions=Object.freeze({auto:'Automática',540:'960 × 540',720:'1280 × 720',900:'1600 × 900',
    1080:'1920 × 1080',1440:'2560 × 1440',2160:'3840 × 2160'});
  const scales=Object.freeze({auto:'Do perfil',50:'50%',67:'67%',85:'85%',100:'100%',115:'115%'});
  const antialias=Object.freeze({auto:'Automático',native:'Só nativo',fxaa:'Filtro FXAA'});
  const motion=Object.freeze({auto:'Suave',soft:'Desfoque leve',still:'Movimento reduzido'});
  const exposure=Object.freeze({auto:'Adaptativa',soft:'Reduzida',off:'Fixa'});
  const bloom=Object.freeze({auto:'Do perfil',off:'Desativado'});
  const defaults=Object.freeze({quality:'medium',resolution:'auto',scale:'auto',aa:'auto',motion:'auto',exposure:'auto',bloom:'auto'});
  const safe=Object.freeze({...defaults,quality:'low',aa:'native',motion:'still',exposure:'off',bloom:'off'});
  const valid=(x,y,f)=>typeof y==='string'&&Object.hasOwn(x,y)?y:f;
  function normalize(input){
    return {quality:valid(levels,input?.quality,defaults.quality),
      resolution:valid(resolutions,input?.resolution,'auto'),scale:valid(scales,input?.scale,'auto'),
      aa:valid(antialias,input?.aa,'auto'),motion:valid(motion,input?.motion,'auto'),
      exposure:valid(exposure,input?.exposure,'auto'),bloom:valid(bloom,input?.bloom,'auto')};
  }
  let state=defaults,storageOK=true,lost=false,changed=true,failedAA=false;
  try{
    const raw=root.localStorage.getItem(key),parsed=raw===null?defaults:JSON.parse(raw);
    state=normalize(parsed);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||
       Object.keys(state).some(k=>Object.hasOwn(parsed,k)&&parsed[k]!==state[k]))storageOK=false;
  }catch{storageOK=false;}
  const requestedSafe=new URLSearchParams(root.location?.search||'').get('videoSeguro')==='1';
  if(requestedSafe)state=safe;
  const listeners=new Set(),device={samples:1,textures:2048,viewport:[2048,2048],renderbuffer:2048,
    maxAnisotropy:1,derivatives:false,precision:false,ready:false};
  let gl,canvas,ext,pass=null,revision=0,frames=0;
  let request={width:0,height:0,scale:1,limited:false};
  const settings=()=>({...state}),profile=()=>levels[state.quality];
  const needsFilter=s=>!failedAA&&s.aa!=='native'&&(s.aa==='fxaa'||device.samples<2||s.quality==='ultra');
  const reserve=s=>needsFilter(s)||s.exposure!=='off'||(s.motion!=='still'&&s.quality!=='low')||
    s.bloom!=='off'&&levels[s.quality].rank>1;
  const estimate=(pixels,post)=>pixels*(8*device.samples+(device.samples>1?4:0)+(post?4:0));
  function target(width,height,pref=state){
    if(pref!==state)pref=normalize(pref);
    const dim=x=>Number.isFinite(+x)?Math.max(1,+x):1;
    const w=dim(width),h=dim(height);
    const scale=pref.scale==='auto'?levels[pref.quality].pixelScale:Number(pref.scale)/100;
    // An explicit mode is a 16:9 bounding box. Never stretch or crop portrait and ultrawide views.
    const base=pref.resolution==='auto'?Math.max(.5,Math.min(1.5,Number(root.devicePixelRatio)||1)):
      Math.min(Number(pref.resolution)/h,Number(pref.resolution)*16/(9*w));
    const ideal=scale*base,limit=Math.min(device.textures,device.renderbuffer);
    const budget=(root.navigator?.deviceMemory<=4?96:192)*1048576;
    const ratio=Math.min(ideal,limit/w,limit/h,device.viewport[0]/w,device.viewport[1]/h,
      Math.sqrt(budget/estimate(w*h,reserve(pref))));
    const limited=ratio+.00001<ideal,round=limited?Math.floor:Math.round;
    return {width:Math.max(1,round(w*ratio)),height:Math.max(1,round(h*ratio)),scale,limited};
  }
  function refresh(){
    revision++;changed=true;for(const callback of listeners)callback();
  }
  function size(w,h){
    request=target(w,h);return request;
  }
  function release(){
    if(!pass)return;
    if(!lost){
      gl.useProgram(null);gl.deleteTexture(pass.tex);gl.deleteBuffer(pass.buffer);gl.deleteProgram(pass.program);
      for(const t of pass.history||[])gl.deleteTexture(t);
      if(pass.fbo)gl.deleteFramebuffer(pass.fbo);
    }
    pass=null;
  }
  function apply(next){
    state=normalize(next);
    if(!reserve(state)||state.exposure==='off'&&pass?.history)release();
    root.TAISKAR_PVT_LIGHTS?.invalidate?.();
    try{root.localStorage.setItem(key,JSON.stringify(state));storageOK=true;}catch{storageOK=false;}
    refresh();return storageOK;
  }
  function status(){
    const width=gl?.drawingBufferWidth||request.width,height=gl?.drawingBufferHeight||request.height;
    const fxaa=!!pass&&!lost&&needsFilter(state);
    const postBytes=pass?pass.width*pass.height*4+(pass.history?8:0):0;
    return {...device,...settings(),width,height,frames,revision,activeAA:device.samples>1?
      'MSAA '+device.samples+'×'+(fxaa?' + FXAA':''):fxaa?'FXAA':'Sem suavização',
      scaleFactor:request.scale,limited:request.limited||width!==request.width||height!==request.height,
      anisotropy:Math.min(device.maxAnisotropy,profile().anisotropy),fxaa,failedAA,lost,storageOK,
      framebufferMiB:Math.ceil((estimate(width*height,false)+postBytes)/1048576),
      budgetMiB:Math.ceil(estimate(width*height,reserve(state))/1048576),meterUnavailable:!!pass?.noMeter,
      bloomActive:!!pass?.bloomActive,exposureActive:!!pass?.exposureActive,blurActive:!!pass?.blurActive};
  }
  function connect(context,element){
    gl=context;canvas=element;
    if(!gl)return;
    const supported=gl.getContextAttributes();
    device.samples=supported?.antialias?Math.max(1,gl.getParameter(gl.SAMPLES)||1):1;
    device.textures=gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048;
    device.renderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||2048;
    device.viewport=Array.from(gl.getParameter(gl.MAX_VIEWPORT_DIMS)||[2048,2048]);
    device.derivatives=!!gl.getExtension('OES_standard_derivatives');
    device.precision=!!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;
    ext=gl.getExtension('EXT_texture_filter_anisotropic');
    if(ext)device.maxAnisotropy=gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||1;
    device.ready=true;
    if(requestedSafe)try{
      const href=new URL(root.location.href);href.searchParams.delete('videoSeguro');
      root.history.replaceState(root.history.state,'',href.href);
    }catch{}
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();lost=true;release();
      root.PVT_RAVE_SESSION?.graphicsFailure(false);
    });
    canvas.addEventListener('webglcontextrestored',()=>{
      // Resources in the PVT, crowd and audio visualisers are context-owned.
      // A deliberate reload reconstructs them together, after a confirmed save.
      root.PVT_RAVE_SESSION?.graphicsFailure(true);
    });
    root.addEventListener('resize',()=>{changed=true;});
    // The capture module snapshots CURRENT_PROGRAM while disposing its own GL handles.
    // Unbind before mesh and capture teardown so it never restores a deleted program.
    root.addEventListener('pagehide',()=>{
      if(!lost&&!gl.isContextLost())gl.useProgram(null);
      release();
    },{once:true,capture:true});
    refresh();
  }
  function filterTextures(textures){
    if(!gl||lost||!ext)return;
    gl.activeTexture(gl.TEXTURE0);
    const factor=Math.min(profile().anisotropy,device.maxAnisotropy);
    for(const tex of textures){
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,factor);
    }
  }
  // Directional edge filter, after world/crowd/particles and before the DOM.
  // Copy the resolved default buffer once. Never sample a texture being drawn into.
  function createPass(){
    const program=gl.createProgram(),buffer=gl.createBuffer(),tex=gl.createTexture();
    function attach(type,source){
      const shader=gl.createShader(type);
      try{
        gl.shaderSource(shader,source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);
      }finally{gl.deleteShader(shader);}
    }
    try{
      attach(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){uv=.5*p+.5; gl_Position=vec4(p,0.,1.);}');
      attach(gl.FRAGMENT_SHADER,'precision '+(device.precision?'highp':'mediump')+' float;\n'+`
        varying vec2 uv; uniform sampler2D image,history; uniform vec2 px;
        uniform vec4 lens,source;uniform float metering;
        float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
        vec3 aa(vec3 c){
          float m=luma(c),nw=luma(texture2D(image,uv+vec2(-px.x,px.y)).rgb),
            ne=luma(texture2D(image,uv+px).rgb),sw=luma(texture2D(image,uv-px).rgb),
            se=luma(texture2D(image,uv+vec2(px.x,-px.y)).rgb);
          float lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
          if(hi-lo<max(.033,hi*.11))return c;
          vec2 dir=vec2(sw+se-nw-ne,nw+sw-ne-se);
          float bias=max((nw+ne+sw+se)*.03125,.0078125);
          dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+bias),-6.,6.)*px;
          vec3 a=(texture2D(image,uv-dir/6.).rgb+texture2D(image,uv+dir/6.).rgb)*.5;
          vec3 b=a*.5+.25*(texture2D(image,uv-dir*.5).rgb+texture2D(image,uv+dir*.5).rgb);
          float y=luma(b);return mix(c,(y<lo||y>hi)?a:b,.82);
        }
        float previous(){return dot(texture2D(history,vec2(.5)).rg,vec2(1.,1./255.));}
        float bright(vec2 at){vec3 c=texture2D(image,at).rgb;return .5*max(c.r,max(c.g,c.b))+.5*luma(c);}
        vec3 highlights(vec2 at){vec3 c=texture2D(image,at).rgb;return c*smoothstep(.59,.91,luma(c));}
        void main(){
          if(metering>.5){
            vec2 u=source.xy,d=px*1.35;
            float peak=max(bright(u),max(max(bright(u+d),bright(u-d)),max(bright(u+vec2(d.x,-d.y)),bright(u+vec2(-d.x,d.y)))));
            float target=source.z*smoothstep(.30,.76,peak),last=previous();
            float value=mix(last,target,1.-exp(-source.w*(target>last?4.7:1.65)));
            float hi=floor(value*255.)/255.;
            gl_FragColor=vec4(hi,(value-hi)*255.,target,peak);return;
          }
          vec3 c=texture2D(image,uv).rgb;
          if(lens.x>.5)c=aa(c);
          if(lens.y>.01){
            vec2 axis=uv-.5,d=axis*px*lens.y;
            c=c*.36+.19*(texture2D(image,uv+d).rgb+texture2D(image,uv-d).rgb)
              +.13*(texture2D(image,uv+2.*d).rgb+texture2D(image,uv-2.*d).rgb);
          }
          if(lens.w>.5){
            float stops=previous(),keep=smoothstep(.38,.98,max(c.r,max(c.g,c.b)));
            c*=mix(exp2(-1.02*stops),1.,keep);
          }
          if(lens.z>.001){
            vec2 d=px*2.25;
            vec3 halo=highlights(uv+d)+highlights(uv-d)+highlights(uv+vec2(d.x,-d.y))+highlights(uv+vec2(-d.x,d.y));
            c+=.25*lens.z*halo*(1.-c);
            if(lens.w>.5&&source.z>.08){
              // A small corona tracks a visible emitter, never a fixed vignette.
              vec2 q=(uv-source.xy)*vec2(px.y/px.x,1.);
              float r=dot(q,q)*175.;
              if(r<7.){
                vec3 tint=texture2D(image,source.xy).rgb;
                float seen=smoothstep(.08,.52,texture2D(history,vec2(.5)).b)*previous();
                float radius=(1.-smoothstep(2.,7.,r))/(1.+r*4.);
                c+=1.55*lens.z*seen*radius*mix(vec3(.74),tint,.74)*(1.-c);
              }
            }
          }
          gl_FragColor=vec4(c,1.);
        }`);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      return {program,buffer,tex,p:gl.getAttribLocation(program,'p'),px:gl.getUniformLocation(program,'px'),
        image:gl.getUniformLocation(program,'image'),lens:gl.getUniformLocation(program,'lens'),
        source:gl.getUniformLocation(program,'source'),metering:gl.getUniformLocation(program,'metering'),
        previous:gl.getUniformLocation(program,'history'),index:0,width:0,height:0};
    }catch(error){gl.deleteProgram(program);gl.deleteTexture(tex);gl.deleteBuffer(buffer);throw error;}
  }
  // Two 1-pixel textures store the response of the virtual eye. No readPixels or CPU/GPU wait.
  function meter(p,e){
    if(!e.adapt||p.noMeter)return false;
    gl.activeTexture(gl.TEXTURE1);
    if(!p.history){
      p.fbo=gl.createFramebuffer();p.history=[gl.createTexture(),gl.createTexture()];
      for(const t of p.history){
        gl.bindTexture(gl.TEXTURE_2D,t);
        for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,p.fbo);gl.bindTexture(gl.TEXTURE_2D,p.history[p.index]);
    const next=p.index^1;
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,p.history[next],0);
    if(!p.valid){
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);p.noMeter=true;return false;
      }
      p.valid=true;
    }
    const m=e.meter;
    gl.viewport(0,0,1,1);gl.uniform1f(p.metering,1);gl.uniform1i(p.previous,1);
    gl.uniform4f(p.source,m.x,m.y,m.amount,root.PVT_RAVE_SESSION?.frozen?.()?0:m.dt);
    gl.disable(gl.DITHER);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DITHER);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,p.history[next]);p.index=next;
    return true;
  }
  function present(){
    frames++;changed=false;
    const e=root.PVT_RAVE_VIEW.effect(),fxaa=needsFilter(state);
    if(lost||failedAA)return;
    if(!fxaa&&!e.adapt&&!e.glow&&!e.blur){
      if(pass){
        pass.exposureActive=pass.bloomActive=pass.blurActive=false;
        if(pass.width!==gl.drawingBufferWidth||pass.height!==gl.drawingBufferHeight||frames-pass.last>180)release();
      }
      return;
    }
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    if(!w||!h||gl.isContextLost())return;
    // Last pass of this mode only. drawCamera resets its viewport and depth state next frame.
    gl.activeTexture(gl.TEXTURE0);
    try{
      const p=pass??=createPass();p.last=frames;gl.bindTexture(gl.TEXTURE_2D,p.tex);
      const resize=w!==p.width||h!==p.height;
      if(resize){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Sem memória para o filtro de contornos.');
        p.width=w;p.height=h;
      }
      gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
      if(resize&&gl.getError()!==gl.NO_ERROR)throw Error('O framebuffer não aceitou a cópia para FXAA.');
      gl.useProgram(p.program);gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);
      gl.uniform1i(p.image,0);gl.uniform2f(p.px,1/w,1/h);
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);
      gl.enableVertexAttribArray(p.p);gl.vertexAttribPointer(p.p,2,gl.FLOAT,false,0,0);
      p.exposureActive=meter(p,e);p.bloomActive=e.glow>0;p.blurActive=e.blur>0;
      gl.viewport(0,0,w,h);gl.uniform1f(p.metering,0);gl.uniform1i(p.previous,p.exposureActive?1:0);
      gl.uniform4f(p.lens,fxaa?1:0,e.blur*3.8*Math.min(1.6,h/720),e.glow,p.exposureActive?1:0);
      gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(p.p);
    }catch(error){
      failedAA=true;release();console.warn('Pós-processamento indisponível nesta sessão.',error);
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
    }
  }
  function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
  function bridge(){
    if(root.PVT_GRAPHICS?.profile===profile)return;
    root.PVT_GRAPHICS=Object.freeze({...root.PVT_GRAPHICS,levels,current:()=>state.quality,profile,subscribe,
      set(id){if(!Object.hasOwn(levels,id))return false;apply({...state,quality:id});return true;}});
  }
  // The ADM head defers pvt_graphics.js until after native scripts at the end of the body.
  // Install early for the first texture upload and rebind after that deferred script.
  bridge();
  if(root.document?.readyState==='loading')root.document.addEventListener('DOMContentLoaded',bridge,{once:true});
  root.PVT_RAVE_GRAPHICS=Object.freeze({levels,resolutions,scales,antialias,motion,exposure,bloom,defaults,safe,settings,apply,status,
    connect,profile,target,size,present,filterTextures,subscribe,invalidated:()=>changed,lost:()=>lost});
})(globalThis);
