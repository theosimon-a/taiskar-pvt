/* SPDX-License-Identifier: MIT · Copyright (c) 2026 Taiskar PVT contributors. */
/* Original PVT perspective controller. Metres/radians, Y up. No engine dependency. */
(function(root){'use strict';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 function create(){let enabled=false,free=false,mouseFree=false,yaw=0,offset=0,pitch=0,sensitivity=1,fov=66,bob=.35,pendingX=0,pendingY=0;
  function clearMotion(){pendingX=0;pendingY=0;}
  function flushMotion(){if(pendingX||pendingY){const x=pendingX,y=pendingY;clearMotion();look(x,y,free);}}
  function enqueueLook(dx,dy,alt=free){if(!enabled||mouseFree||!Number.isFinite(dx)||!Number.isFinite(dy))return false;if(!!alt!==free){flushMotion();free=!!alt;}pendingX+=clamp(dx,-700,700);pendingY+=clamp(dy,-700,700);return true;}
  function setActive(value,heading=0){clearMotion();enabled=!!value;mouseFree=false;free=false;offset=0;pitch=0;if(Number.isFinite(heading))yaw=heading;return enabled;}
  function look(dx,dy,alt=free){if(!enabled||mouseFree||!Number.isFinite(dx)||!Number.isFinite(dy))return false;free=!!alt;const turn=clamp(dx,-700,700)*.0022*sensitivity,tilt=clamp(dy,-700,700)*.0022*sensitivity;if(free)offset=clamp(offset-turn,-1.92,1.92);else yaw=wrap(yaw-turn);pitch=clamp(pitch-tilt,-1.53,1.48);return true;}
  function tick(dt){if(!enabled||mouseFree||!Number.isFinite(dt)||dt<=0)return;const x=pendingX,y=pendingY;pendingX-=x;pendingY-=y;if(Math.abs(pendingX)<.001){pendingX=0;}if(Math.abs(pendingY)<.001){pendingY=0;}if(x||y)look(x,y,free);if(!free&&Number.isFinite(dt))offset*=Math.exp(-clamp(dt,0,.05)/.105);if(Math.abs(offset)<.00001)offset=0;}
  function aim(heading){return{firstPerson:enabled,yaw:wrap(yaw+offset-heading),pitch};}
  function camera(player,localEye=[0,1.662,.078],anchor=[0,0,0],pitchOffset=0){const heading=player.heading||0,c=Math.cos(heading),s=Math.sin(heading),height=anchor[1]+1.662+(localEye[1]-1.662)*bob,ex=anchor[0]+localEye[0]*bob,clearance=.115+.05*clamp((-pitch-.2),0,1),ez=anchor[2]+clearance+(localEye[2]-.078)*bob;
   const eye=[player.x+ex*c+ez*s,player.y+height,player.z+ez*c-ex*s],a=yaw+offset,p=clamp(pitch+pitchOffset,-1.53,1.48),cp=Math.cos(p),look=[eye[0]+Math.sin(a)*cp,eye[1]+Math.sin(p),eye[2]+Math.cos(a)*cp];return{eye,look,near:.035,fov};}
  return{active:()=>enabled,setActive,look,enqueueLook,tick,aim,camera,heading:()=>yaw,angle:()=>yaw-Math.PI,freelook(value,heading){if(mouseFree)return free;if(!!value!==free)flushMotion();if(value&&!free&&Number.isFinite(heading)){offset=clamp(offset+wrap(yaw-heading),-1.92,1.92);yaw=heading;}free=!!value;return free;},setMouseReleased(value){clearMotion();mouseFree=!!value;if(mouseFree)free=false;return mouseFree;},mouseReleased:()=>mouseFree,clearHeld(){clearMotion();free=false;},setFov(v){if(Number.isFinite(v))fov=clamp(v,50,90);return fov;},setBob(v){if(Number.isFinite(v))bob=clamp(v,0,1);return bob;},setSensitivity(v){if(Number.isFinite(v))sensitivity=clamp(v,.25,2.5);return sensitivity;},state:()=>({enabled,free,mouseReleased:mouseFree,yaw,offset,pitch,sensitivity,fov,bob})};
 }
 root.PVT_FIRST_PERSON=Object.freeze({create});
})(globalThis);
