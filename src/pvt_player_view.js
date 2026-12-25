/* SPDX-License-Identifier: MIT · Original Taiskar PVT multi-view and body geometry. */
(function(root){'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2,wrap=v=>(v%TAU+TAU)%TAU;
 const required=['v2-diagonal-motion','v2-diagonal-air','v2-control-cardinal','v2-control-diagonal','v2-raised-cardinal','v2-raised-diagonal','v2-overhead','v2-hands','v2-diagonal-run','v2-raised-run'];
 const gestures=['v2-diagonal-dance','v2-diagonal-greet','v2-diagonal-celebrate','v2-diagonal-social','v2-overhead-emotes'];
 function motion(p,base){const a={...base};if(p.airborne||p.seated||p.previewClip||(p.landBlend||0)>.18)return a;
  const step=((p.gaitPhase||0)%1+1)%1;
  if(p.moving){if((p.forward??1)<-.35){a.state=p.running?'run-backward':'walk-backward';a.atlas='v2-control-cardinal';a.row=step<.5?0:1;a.phase=(1-step)%1;}
   else if(Math.abs(p.side||0)>.65){a.state=(p.running?'run-':'walk-')+((p.side||0)>0?'strafe-left':'strafe-right');if((step*2)%1<.65){a.atlas='v2-control-cardinal';a.row=(p.side||0)>0?2:3;}else{a.atlas='idle';a.row=0;}}
   else if((p.acceleration||0)>.6&&(p.moveBlend??1)<.75)a.state='starting';
   else if((p.acceleration||0)<-.8)a.state='braking';
  }else if((p.moveBlend||0)>.12){a.state='settling';a.atlas='idle';a.row=0;}
  else if(Math.abs(p.turnRate||0)>.25){a.state=(p.turnRate||0)>0?'turn-left':'turn-right';a.atlas='idle';a.row=Math.floor(step*2)%2;}
  return a;
 }
 function view(opt){const x=opt.eye[0]-opt.x,z=opt.eye[2]-opt.z,d=Math.hypot(x,z),elevation=clamp(Math.atan2(opt.eye[1]-opt.y-.90,Math.max(.00001,d)),0,Math.PI/2),az=d>.00001?wrap((opt.heading||0)-Math.atan2(x,z)):0;return{direction:Math.round(az/(Math.PI/4))%8,azimuth:az,elevation,tier:elevation>1.18?'overhead':elevation>.56?'raised':'ground'};}
 function select(a,opt){const v=view(opt),p=opt.pose||{},odd=v.direction%2,col=odd?(v.direction-1)/2:v.direction/2;let atlas=a.atlas,row=a.row,index=null;
  if(v.tier==='overhead'||v.tier==='raised'&&(a.state.startsWith('pvt.')||p.airborne||(p.landBlend||0)>.18)){
   if(a.state.startsWith('pvt.')){const id=['dance','sway','applaud','wave','celebrate','bow','stretch','talk'].indexOf(a.state.slice(4)),variant=a.state==='pvt.wave'||a.state==='pvt.stretch'||a.state==='pvt.talk'?Number(a.atlas==='complement'):a.row%2;atlas='v2-overhead-emotes';index=Math.max(0,id)*2+variant;if(a.state==='pvt.wave'&&variant){atlas='v2-overhead';index=7;}}
   else{atlas='v2-overhead';index=p.airborne?4:(p.landBlend||0)>.18?5:p.moving?(p.running?[3,1,3,2][Math.floor((a.phase||0)*4)%4]:((a.phase||0)<.5?1:2)):0;}
  }else if(v.tier==='raised'){atlas=odd?'v2-raised-diagonal':'v2-raised-cardinal';row=p.moving?((a.phase||0)<.5?1:2):0;if(p.moving&&p.running){atlas='v2-raised-run';row=(odd?2:0)+Math.floor((a.phase||0)*2);}}
  else if(odd){switch(atlas){
   case'idle':atlas='v2-diagonal-motion';row=0;break;
   case'walk':atlas='v2-diagonal-motion';row=(a.phase||0)<.5?1:2;break;
   case'run':if(a.state==='starting'||a.state==='braking'){atlas='v2-diagonal-motion';row=3;}else{atlas='v2-diagonal-run';row=Math.floor((a.phase||0)*2);}break;
   case'air':atlas='v2-diagonal-air';break;
   case'v2-control-cardinal':atlas='v2-control-diagonal';break;
   case'dance':atlas='v2-diagonal-dance';break;
   case'gesture':atlas='v2-diagonal-greet';row=a.state==='pvt.wave'?2+(Math.sin((a.emotePhase||0)*Math.PI*8)>0?0:1):a.row;break;
   case'celebrate':atlas='v2-diagonal-celebrate';break;
   case'social':atlas='v2-diagonal-social';row=a.state==='pvt.stretch'?0:2;break;
   case'complement':atlas=a.state==='pvt.wave'?'v2-diagonal-greet':'v2-diagonal-social';row=a.state==='pvt.wave'?3:a.state==='pvt.stretch'?1:3;break;
  }}
  return{...v,atlas,index:index??row*4+col};
 }
 function basis(heading){return{right:[-Math.cos(heading),0,Math.sin(heading)],forward:[Math.sin(heading),0,Math.cos(heading)]};}
 function bodyRows(p={}){const air=!!p.airborne||((p.landBlend||0)>.18),lift=air?.13:0,step=p.moving?Math.sin((p.gaitPhase||0)*TAU)*.012:0;return[
  [0,.46,.055+lift,.27+step], [.20,.40,.33+lift,.15+step*.5], [.43,.46,.78+lift*.4,.045], [.68,.53,1.06,-.035], [1,.60,1.50,-.12]
 ];}
 function armRows(a,side,reach){const u=clamp(reach,0,1),phase=(a.emotePhase||0)*TAU;let lift=u;const emote=a.state.startsWith('pvt.');
  if(emote&&u<.05){if(a.state==='pvt.wave'&&side>0)lift=.85;else if(a.state==='pvt.applaud')lift=.8;else if(a.state==='pvt.celebrate'||a.state==='pvt.stretch')lift=1;else if(a.state==='pvt.talk')lift=(side>0?.4:.15)+Math.sin(phase*2)*.08;else if(a.state==='pvt.dance')lift=.25+Math.max(0,Math.sin(phase*4+side*Math.PI/2))*.32;}
  const m=(x,y)=>x+(y-x)*lift,rows=[[0,m(.12,.30),side*m(.30,.18),m(.73,1.56),m(.05,.70)],[.58,m(.105,.28),side*m(.30,.18),m(.91,1.27),m(0,.68)],[1,m(.15,.20),side*.29,m(1.19,1.38),m(-.045,-.09)]];
  if(emote&&u<.05){if(a.state==='pvt.wave'&&side>0){rows[0][2]=.22+Math.sin(phase*3)*.08;rows[0][3]=1.62;rows[0][4]=.45;rows[1][2]=.24;rows[1][3]=1.34;rows[1][4]=.35;}
   if(a.state==='pvt.applaud'){const d=.035+.15*(Math.sin(phase*3)*.5+.5);rows[0][2]=side*d;rows[0][3]=1.38;rows[0][4]=.45;rows[1][2]=side*(d+.025);rows[1][3]=1.16;rows[1][4]=.37;}
   if(a.state==='pvt.celebrate'||a.state==='pvt.stretch'){const stretch=a.state==='pvt.stretch';rows[0][2]=side*(stretch?.06:.44);rows[0][3]=stretch?2.05:1.96;rows[0][4]=.15;rows[1][2]=side*(stretch?.1:.38);rows[1][3]=1.75;rows[1][4]=.10;}
  }
  return{rows,frame:side<0?0:lift>.65?2:1};
 }
 function projectedHeight(elevation,frame){return Math.max(.50,frame.height*Math.cos(elevation)+.45*Math.sin(elevation));}
 root.PVT_PLAYER_VIEW=Object.freeze({required,gestures,motion,view,select,basis,bodyRows,armRows,projectedHeight});
})(globalThis);
