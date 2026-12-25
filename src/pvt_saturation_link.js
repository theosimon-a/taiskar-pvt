/* Preserve original BOOST curves; crossfade changes instead of replacing the audible shaper. */
(function(root){'use strict';
 function connect(context,n){if(n.saturation)return n.saturation;const shapes=[n.shape,context.createWaveShaper()],gains=[context.createGain(),context.createGain()];shapes[1].oversample=shapes[0].oversample;gains[0].gain.value=1;gains[1].gain.value=0;for(let i=0;i<2;i++){n.bass.connect(shapes[i]);shapes[i].connect(gains[i]);gains[i].connect(n.lowpass);}let current=0,bucket=null,until=-1,pending=null,changes=0;
  const hold=(p,t)=>{if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);else{const value=p.value;p.cancelScheduledValues?.(t);p.setValueAtTime?.(value,t);}};
  function update(next,curve){const now=context.currentTime||0;if(next===bucket){pending=null;return;}if(bucket===null){shapes[0].curve=curve;bucket=next;return;}if(now<until){pending={next,curve};return;}if(pending&&next===pending.next)curve=pending.curve;pending=null;const target=1-current;shapes[target].curve=curve;
   for(let i=0;i<2;i++){const p=gains[i].gain;hold(p,now);if(p.linearRampToValueAtTime)p.linearRampToValueAtTime(i===target?1:0,now+.045);else if(p.setTargetAtTime)p.setTargetAtTime(i===target?1:0,now,.008);else p.value=i===target?1:0;}
   current=target;bucket=next;until=now+.08;changes++;
  }
  return n.saturation={update,connectOutput(target){for(const gain of gains)gain.connect(target);},disconnectOutput(target){for(const gain of gains)gain.disconnect(target);},snapshot:()=>({active:current,bucket,changes,curves:shapes.map(s=>s.curve),crossfadeSeconds:.045}),dispose(){for(const s of shapes)s.disconnect();for(const g of gains)g.disconnect();}};
 }
 root.PVT_SATURATION_LINK=Object.freeze({connect});
})(globalThis);
