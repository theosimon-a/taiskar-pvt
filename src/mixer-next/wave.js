let queue=Promise.resolve();
function incremental(file,duration,signal){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./peaks-worker.js');
  function finish(fn,value){worker.terminate();signal.removeEventListener('abort',abort);fn(value)}
  function abort(){finish(reject,signal.reason)}
  signal.addEventListener('abort',abort,{once:true});
  worker.onerror=e=>finish(reject,Error(e.message));
  worker.onmessage=({data})=>data.error?finish(reject,Error(data.error)):finish(resolve,data);
  worker.postMessage({file,duration});
 });
}
export function peaks(url,duration,signal,blob){
 const job=queue.then(async()=>{
 signal.throwIfAborted();
 if(!(duration>0&&duration<=600))throw Error('limite de 10 min');
 const head=blob?null:await fetch(url,{method:'HEAD',signal});
 const size=blob?.size||Number(head.headers.get('Content-Length'));
 if(!(size>0)||head&&!head.ok)throw Error('tamanho indisponível');
 const wav=blob?/\.wav$/i.test(blob.name):/wav/i.test(head.headers.get('Content-Type'));
 const file={size,name:wav?'a.wav':'a.mp3',blob,url:blob?null:url};
 try{const result=await incremental(file,duration,signal);result.mode="worker";return result}
 catch(e){
 signal.throwIfAborted();
 if(wav)throw e;
 if(size>20*1024*1024||!(blob?/\.mp3$/i.test(blob.name):/mpeg|mp3/i.test(head.headers.get('Content-Type'))))throw Error('compatibilidade MP3 até 20 MiB');
 }
 const r=await fetch(url,{signal});
 if(!r.ok||+r.headers.get('Content-Length')!==size){await r.body?.cancel();throw Error('tamanho divergente')}
 const raw=await r.arrayBuffer();signal.throwIfAborted();
 const decoded=await new OfflineAudioContext(1,1,8000).decodeAudioData(raw);signal.throwIfAborted();
 const a=new Float32Array(Math.ceil(decoded.length/80));let peak=.001;
 for(let c=0;c<decoded.numberOfChannels;c++){const x=decoded.getChannelData(c);for(let k=0;k<x.length;k++){const j=Math.floor(k/80);a[j]=Math.max(a[j],Math.abs(x[k]));peak=Math.max(peak,a[j])}}
 const result=a.map(x=>x/peak);result.mode="compat";return result
 });queue=job.catch(()=>{});return job
}
export function draw(c,s,a,overview,i){
 const g=c.getContext('2d'),w=c.width,h=c.height,len=overview?s.duration:16*s.rate,start=overview?0:s.pos-len/2;
 g.clearRect(0,0,w,h);if(!len)return;
 const x=t=>(t-start)*w/len;
 if(a){g.fillStyle=i?'#ffb271':'#64ead3';for(let j=0;j<w;j++){
 const lo=Math.floor(100*(start+j*len/w)),end=Math.ceil(100*(start+(j+1)*len/w));let v=0;
 for(let n=lo;n<end;n++)v=Math.max(v,a[n]||0);g.fillRect(j,(1-v)*h/2,1,v*h)}}
 if(s.valid&&!overview){const step=60/s.bpm;for(let n=Math.ceil((start-s.anchor)/step);n*step+s.anchor<start+len;n++){const t=n*step+s.anchor;if(t>=0&&t<s.duration){g.fillStyle=n%4?'#ffffff38':'#ffffffaa';g.fillRect(x(t),0,2,h)}}}
 g.fillStyle='#fff';g.fillRect(x(s.pos),0,2,h);g.fillStyle='#fc4781';g.fillRect(x(s.cue),0,5,h*.45);

 s.performance?.points.forEach((t,k)=>{
   if(t===null||x(t)<0||x(t)>w)return;
   const left=Math.min(w-26,x(t)),top=overview?0:k*26;
   g.fillStyle=['#ffe08b','#a3c4ff','#e0aeff','#b7f792'][k];
   g.fillRect(x(t),0,3,h);
   if(overview)return;
   g.fillRect(left,top,26,26);
   g.fillStyle='#081324';g.font='bold 22px system-ui';g.fillText(k+1,left+6,top+21);
 });
}

