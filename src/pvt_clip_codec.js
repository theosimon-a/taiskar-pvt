/* SPDX-License-Identifier: MIT · Copyright (c) 2026 Taiskar PVT contributors. */
/* Original PVT clip transport, for authored vehicle motion only. */
(function(root){'use strict';
 const clamp=x=>Math.max(0,Math.min(1,x));
 function floats(value){if(value instanceof Float32Array)return value;const raw=atob(value),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Float32Array(bytes.buffer);}
 function prepare(data){if(data.schema!==1||data.rootMotion!==false||!data.original)throw Error('Movimento original PVT inválido');const clips=new Map();for(const clip of data.clips){for(const ch of clip.channels){ch.q=floats(ch.q);ch.t=ch.t?floats(ch.t):null;if(ch.q.length!==clip.frames*4||ch.t&&ch.t.length!==clip.frames*3)throw Error('Movimento PVT truncado');}clips.set(clip.name,clip);}return clips;}
 function sample(clip,u){const pos=clamp(u)*(clip.frames-1),a=Math.floor(pos),b=Math.min(clip.frames-1,a+1),f=pos-a,result=new Map();for(const ch of clip.channels){const qa=ch.q.subarray(a*4,a*4+4),qb=ch.q.subarray(b*4,b*4+4),sign=qa.reduce((n,v,i)=>n+v*qb[i],0)<0?-1:1,q=Array.from(qa,(v,i)=>v*(1-f)+qb[i]*f*sign),length=Math.hypot(...q)||1,t=ch.t?[0,1,2].map(k=>ch.t[a*3+k]*(1-f)+ch.t[b*3+k]*f-ch.restT[k]):null;result.set(ch.bone,{q:q.map(v=>v/length),t,dy:t?.[1]||0});}return result;}
 root.PVT_CLIP_CODEC=Object.freeze({prepare,sample});
})(globalThis);
