/* Sets shares the original global Full FIFO, so decode jobs cannot compete. MIT. */
(function(root){'use strict';function run(file,job,progress){return new Promise((resolve,reject)=>{
 const worker=new Worker('pvt_set_worker.js');let done=false;
 const finish=(error,result)=>{if(done)return;done=true;worker.onmessage=worker.onerror=worker.onmessageerror=null;worker.terminate();job.abort=null;error?reject(error):resolve(result);};
 const fail=(message,fallback='Resposta da análise Sets ilegível.')=>finish(Error(typeof message==='string'&&message?message:fallback));
 job.abort=()=>finish(Object.assign(Error('Análise Sets cancelada.'),{cancelled:true}));
 worker.onmessage=e=>{if(done)return;try{const payload=e?.data;if(!payload||typeof payload!=='object'||Array.isArray(payload))return fail(null);if(Object.prototype.hasOwnProperty.call(payload,'progress')){if(typeof payload.progress!=='number'||!Number.isFinite(payload.progress))return fail(null,'Progresso da análise Sets ilegível.');progress({phase:'analyzing',percent:Math.round(payload.progress*100)});return;}if(Object.prototype.hasOwnProperty.call(payload,'error'))return fail(payload.error,'Falha na análise Sets.');if(!Object.prototype.hasOwnProperty.call(payload,'result')||!payload.result||typeof payload.result!=='object'||Array.isArray(payload.result))return fail(null);finish(null,payload.result);}catch(error){finish(error instanceof Error?error:Error(error?.message||'Falha ao atualizar o progresso Sets.'));}};
 worker.onerror=e=>finish(Error(e?.message||'Worker Sets indisponível.'));
 worker.onmessageerror=()=>finish(Error('Resposta da análise Sets ilegível.'));
 try{worker.postMessage({name:file.name,size:file.size,...(file.pvtLibraryURL?{url:file.pvtLibraryURL}:{blob:file})});}catch(error){finish(error);}
 });}
root.PVT_SET_ANALYSIS=Object.freeze({run,service:{request:(file,owner,progress)=>root.PVT_FULL_ANALYSIS.service.request(file,owner,progress,{kind:'sets'}),cancelOwner:owner=>root.PVT_FULL_ANALYSIS.service.cancelOwner(owner)}});})(globalThis);
