/* Rave-only proposal. Post-mix insert. No clock, no player and no listener owner. */
(function(root,build){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=build;
  else if(!root.PVT_RAVE_PA_CAMERA)root.PVT_RAVE_PA_CAMERA=build();
})(globalThis,function createCameraMusic(){
  'use strict';
  const clamp=x=>Math.max(0,Math.min(x,1)),finite=Number.isFinite;
  const safeTime=.014,ceilingDb=-6,cutHz=1450;
  let chain=null,last=null,pose=null,changes=0;
  function targets(view,rate=48000){
    const p=view&&!view.audition?clamp(view.progress):0;
    const h=p>0?clamp(view.height/40):0;
    const depth=p*(.75+.25*h),nyquist=rate/2;
    return {gain:10**(ceilingDb*depth/20),hz:nyquist*(Math.min(cutHz,nyquist)/nyquist)**depth};
  }
  function glide(param,start,goal,now){
    if(typeof param.setTargetAtTime==='function'){
      // Do not cancel a live filter/gain event from the main thread. A new
      // target continues from the actual in-flight sample on the audio clock.
      const ctx=chain.ctx,tick=1/ctx.sampleRate,last=chain.times.get(param)??-Infinity;
      const at=Math.max(now+128*tick,last+tick);
      param.setTargetAtTime(goal,at,safeTime/3);
      chain.times.set(param,at);
      return;
    }
    // Old Web Audio engine fallback only.
    if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(now);
    else {
      const here=param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(here,now);
    }
    if(now>=chain.end)param.setValueAtTime(start,now);
    param.linearRampToValueAtTime(goal,now+safeTime);
  }
  function apply(view){
    if(!chain)return;
    const {ctx,lp,trim}=chain,q=targets(view,ctx.sampleRate),a=chain.current;
    // Easing keeps moving by fractions of a sample after the camera stops.
    // Ignore those inaudible changes, not real automation or exact unity.
    const unity=q.gain===1, gain=q.gain!==a.gain&&(unity||Math.abs(q.gain-a.gain)>=.00005);
    const hz=q.hz!==a.hz&&(unity||Math.abs(q.hz-a.hz)>=.20);
    if(!gain&&!hz)return;
    const t=ctx.currentTime;
    if(gain)glide(trim.gain,a.gain,q.gain,t);
    if(hz)glide(lp.frequency,a.hz,q.hz,t);
    chain.current={gain:gain?q.gain:a.gain,hz:hz?q.hz:a.hz};
    chain.end=t+safeTime;
    changes++;
  }
  function connect(ctx,source,destination){
    if(!ctx||!source||!destination||!finite(ctx.sampleRate)||ctx.sampleRate<=0)return false;
    if(chain&&chain.ctx===ctx)return chain.source===source&&chain.destination===destination;
    if(chain&&chain.ctx.state!=='closed')return false;
    let lp,trim;
    try{
      lp=ctx.createBiquadFilter();trim=ctx.createGain();
      for(const p of [lp.frequency,trim.gain]){
        if(!p.linearRampToValueAtTime||!p.setValueAtTime||!p.cancelScheduledValues)return false;
      }
      const current=targets(pose,ctx.sampleRate);
      lp.type='lowpass';
      lp.Q.value=-3.01029995664;
      lp.frequency.value=current.hz;
      trim.gain.value=current.gain;
      lp.connect(trim);
      trim.connect(destination);
      source.connect(lp);
      chain={ctx,source,destination,lp,trim,current,end:ctx.currentTime,times:new WeakMap()};
      return true;
    }catch(e){
      try{if(lp)source.disconnect(lp);}catch(_){}
      try{lp?.disconnect();trim?.disconnect();}catch(_){}
      return false;
    }
  }
  function release(){
    last=null;pose=null;apply(null);
    return null;
  }
  function frame(view){
    if(!view||!finite(view.timeMs)||!finite(view.progress)||!finite(view.height))return release();
    if(last&&view.timeMs<=last.timeMs)return last;
    // A visual pause can outlive a playing transport. Freeze only the camera contribution.
    if(!view.paused||!pose)pose=view;
    last=view;
    apply(view.paused&&view.audition!==pose.audition?{...pose,audition:view.audition}:pose);
    return view;
  }
  function snapshot(){
    return {timeMs:last?.timeMs??null,progress:last?.progress??0,eye:last?.eye??null,
      appliedProgress:pose?.progress??0,audition:!!last?.audition,connected:!!chain,
      ...(chain?.current||targets(pose)),changes};
  }
  return Object.freeze({connect,frame,release,snapshot,targets});
});
