export function normalMixChoice({station,mode,signal},{document:doc=globalThis.document}={}){
  return new Promise(resolve=>{
    if(signal?.aborted){resolve('cancel');return;}let settled=false;
    const dialog=doc.createElement('dialog'),title=doc.createElement('h2'),text=doc.createElement('p');
    title.textContent='MIX · '+station.name;
    text.textContent=mode==='legacy'?'Use o mixer atual ou experimente o Mixer Next.':'O Mixer Next usa esta rota nesta sessão. O player simples continua disponível.';
    dialog.setAttribute('aria-label',title.textContent);dialog.append(title,text);
    const choices=[['legacy','Mixer atual'],['next','Mixer Next'],['simple','Player simples'],['cancel','Cancelar']];
    function done(value){if(settled)return;settled=true;signal?.removeEventListener('abort',abort);if(dialog.open)dialog.close();dialog.remove();resolve(value);}const abort=()=>done('cancel');signal?.addEventListener('abort',abort,{once:true});
    for(const [key,label] of choices){
      const button=doc.createElement('button');button.type='button';button.textContent=label;
      if(key==='legacy'&&mode!=='legacy')button.disabled=true;
      button.onclick=()=>done(key);dialog.append(button);
    }
    dialog.oncancel=e=>{e.preventDefault();done('cancel');};
    doc.body.append(dialog);dialog.showModal();
  });
}

