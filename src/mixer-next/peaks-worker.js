importScripts('/pvt_set_decode.js');
// Sets probes codec alone. WebCodecs also requires sample rate and channel count.
// Adapt only this single-use worker, using the first MPEG frame.
async function configureMP3(file){
 if(!self.AudioDecoder)return;
 const read=PVT_SET_DECODE.reader(file),tag=await read(0,10);
 let at=0;
 if(String.fromCharCode(...tag.slice(0,3))==='ID3')
  at=10+tag.slice(6,10).reduce((a,b)=>128*a+b,0)+(tag[3]===4&&(tag[5]&16)?10:0);
 const bytes=await read(at,65540);
 for(let i=0;i+4<=bytes.length;i++){
  const h=PVT_SET_DECODE.mp3Header(bytes.subarray(i,i+4));
  if(!h)continue;
  const Native=self.AudioDecoder;
  self.AudioDecoder=class extends Native{
   static isConfigSupported({codec}){
    return Native.isConfigSupported({codec,sampleRate:h.sampleRate,numberOfChannels:h.channels});
   }
  };
  break;
 }
}
onmessage=async({data:{file,duration}})=>{
 try{
  if(file.name.endsWith(".mp3"))await configureMP3(file);
  const a=new Float32Array(Math.ceil(duration*100)+100);
  let frames=0,peak=.001,rate;
  await PVT_SET_DECODE.decode(file,{push(channels,sr){
   rate=sr;
   for(const x of channels)for(let k=0;k<x.length;k++){
    const j=Math.floor((frames+k)*100/sr);
    if(j>=a.length)throw Error('Duração divergente');
    const v=Math.abs(x[k]);if(v>a[j])a[j]=v;if(v>peak)peak=v;
   }
   frames+=channels[0].length;
  }});
  if(!frames||Math.abs(frames/rate-duration)>1)throw Error('PCM incompleto');
  for(let i=0;i<a.length;i++)a[i]/=peak;
  postMessage(a,[a.buffer]);
 }catch(e){postMessage({error:e.message})}
};
