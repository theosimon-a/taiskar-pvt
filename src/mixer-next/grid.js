export function prepare(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>2048)throw Error('Cache inválido');
 let end=0;
 return rows.map(s=>{
  const {start,end:until,bpm,confidence:c,coverage:v,residualMs:e,anchor:a}=s;
  if(![start,until,bpm,c].every(Number.isFinite)||start<end||until<=start||bpm<45||bpm>220||c<0||c>1)throw Error('Segmento inválido');
  end=until;
  const tempo=c>=.55,valid=tempo&&c>=.65&&v>=.75&&v<=1&&Number.isFinite(v)&&Number.isFinite(e)&&e>=0&&e<=10&&Number.isFinite(a);
  const period=60/bpm;
  return {start,end,bpm,tempo,valid,anchor:valid?((a%period)+period)%period:0};
 });
}
export function refresh(d){
 if(d.manual||!d.rows||d.loading||d.audio.error)return;
 const t=d.audio.currentTime,s=d.rows.find(x=>x.start<=t&&t<x.end)??null;
 if(d.segment===s)return;
 const old=d.segment;
 d.segment=s;
 d.tempoOK=!!s?.tempo;
 d.reason=!s?'Fora da análise':!s.tempo?'BPM incerto':!s.valid?'Só tempo':'Grade estimada';
 let anchor=s?.anchor||0;
 // Preserve beat numbering across compatible boundaries.
 if(old?.valid&&s?.valid){
  const n=Math.round((s.start-d.anchor)*old.bpm/60);
  const beat=anchor+Math.round((s.start-anchor)*s.bpm/60)*60/s.bpm;
  const aligned=beat-n*60/s.bpm;
  if(Math.abs(aligned+ n*60/s.bpm-(d.anchor+n*60/old.bpm))<.008&&aligned>=0)anchor=aligned;
 }
 d.grid(s?.bpm||0,anchor,!!s?.valid);
}
export function canMatch(d){return (d.valid||d.tempoOK)&&Number.isFinite(d.bpm)&&d.bpm>=45&&d.bpm<=220}

