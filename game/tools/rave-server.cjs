'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const GAME_ROOT = path.resolve(__dirname, '..');
const PVT_ROOT = path.resolve(GAME_ROOT, '..');
const MAP_ID = 'map-rave-primeira-noite';
const MAP_FILE = path.join(GAME_ROOT, 'maps', MAP_ID + '.json');
const MAP_SHA256 = '8BFF5E1A4E50CB2C29F813761D194922857D206852A118A3A7082267E3EBF1C7';
const BACKDROP_SHA256 = 'A74C93AF93AFE5D4CD297AB281B9FBC49C4B863880BAABE26EADC4032D1DE97B';
const { scripts: MODULES, revision: RAVE_REVISION } = require('./rave-manifest.cjs');
const STANDARD = require('../native/pvt_rave_standard_worlds.js');
const EARLY_WORLD = 'pvt_rave_standard_worlds.js';
const FOLEY = require('../native/pvt_rave_sound.js');
// Game-scoped landscape. Preserve R14 map/slot identities and use one surface
// for the PVT physics, rendering and acoustics. The upstream server is unchanged.
const coastline = require('./rave-terrain.cjs').prepare(PVT_ROOT);
const {mapSize} = coastline;
const townAssets = new Map(JSON.parse(fs.readFileSync(path.join(GAME_ROOT,'native','town-assets.json'),'utf8')).map(name=>{
  if(!/^[a-z0-9_-]+\.png$/.test(name))throw Error('Invalid Litoral town texture');
  const bytes=fs.readFileSync(path.join(GAME_ROOT,'native','town',name));
  if(bytes.length<32||bytes.toString('ascii',1,4)!=='PNG'||bytes.readUInt32BE(16)>2048||bytes.readUInt32BE(20)>2048)throw Error('Invalid Litoral town asset '+name);
  return ['/__rave-town/'+name,bytes];
}));
const surfaces = new Map(['litoral-r27.png','litoral-r27-nrao.png'].map(name=>{
  const data=fs.readFileSync(path.join(GAME_ROOT,'maps',name));
  if(data.length<32||data.toString('ascii',1,4)!=='PNG'||data.readUInt32BE(16)!==mapSize||data.readUInt32BE(20)!==mapSize||data.toString('ascii',data.length-8,data.length-4)!=='IEND')
    throw Error('Material da região incompleto: '+name);
  return ['/art/pvt-surfaces-v1/worlds/'+name,data];
}));
const DESKTOP_PORT = 19797;
let PORT = Number(process.env.PVT_RAVE_PORT || 8782);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error('Porta isolada invalida.');
let ROOT = 'http://127.0.0.1:' + PORT;
let lastSeen = Date.now(), desktopTicket = null, desktopClaimed = false;

function send(res, status, body, type = 'application/json; charset=utf-8', head = false) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': bytes.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'SAMEORIGIN'
  });
  if (head) return res.end();
  res.end(bytes);
}
function json(res, status, value, head = false) {
  return send(res, status, JSON.stringify(value), 'application/json; charset=utf-8', head);
}
function readBackdrop() {
  try {
    const bytes = fs.readFileSync(path.join(GAME_ROOT, 'native', 'bosque-primeira-noite-v1.json'));
    if (crypto.createHash('sha256').update(bytes).digest('hex').toUpperCase() !== BACKDROP_SHA256) return null;
    const p = JSON.parse(bytes.toString('utf8'));
    if (p.format !== 'PVT_RAVE_BACKDROP/1' || p.id !== 'bosque-primeira-noite-v1' ||
        p.map !== MAP_ID || p.template !== 'bosque-aurora' || p.baseMapSHA256 !== MAP_SHA256 ||
        !Array.isArray(p.vegetation) || p.vegetation.length !== 461) return null;
    let last = -1;
    for (const n of p.vegetation) {
      const k = Math.floor(n % 1e9 / 10201);
      if (!Number.isSafeInteger(n) || k <= last || k >= 65536 || n < 0 || n >= 101e9 ||
          (n < 1e9 && n % 10201 === 0)) return null;
      last = k;
    }
    return p.vegetation;
  } catch (_) { return null; }
}
function backdropBootstrap(layer) {
  if (!layer) return '';
  // In the mod origin only, fill an already saved empty visual layer after native hydration.
  // Input contains verified packed integers only; never inject profile-supplied code or markup.
  return '<script id="pvt-rave-backdrop-default">' +
    '(()=>{const native=window.PVT_MAPS,defaultLayer=' + JSON.stringify(layer) +
    ';if(!native?.bootstrap)return;window.PVT_MAPS=Object.freeze({...native,async bootstrap(...args){' +
    'const result=await native.bootstrap(...args);try{const map=native.current(),mapping=window.PVT_MAPPING;' +
    'const current=mapping?.vegetation?.();if(map?.id===' + JSON.stringify(MAP_ID) +
    '&&map.template===\"bosque-aurora\"&&Array.isArray(current)&&!current.length&&!mapping.inTransaction())' +
    'mapping.setVegetation(window.PVT_VEGETATION.validate(defaultLayer));' +
    '}catch(_){console.warn(\"Bosque opcional indisponivel; o mapa e o progresso foram preservados.\");}' +
    'return result;}});})();</script>';
}
function mapData(id=MAP_ID) {
  const bytes = fs.readFileSync(MAP_FILE);
  const hash = crypto.createHash('sha256').update(bytes).digest('hex').toUpperCase();
  if (hash !== MAP_SHA256) throw new Error('A base limpa foi alterada; o mapa nao sera carregado.');
  const data = JSON.parse(bytes.toString('utf8'));
  if (data.id !== MAP_ID || data.format !== 'PVT_MAP/1' || data.template !== 'bosque-aurora') {
    throw new Error('Identidade ou formato do mapa invalido.');
  }
  if(id!==MAP_ID){
    const row=STANDARD.byId(id);
    if(!row?.entry)throw Error('Etapa fora da campanha.');
    // Same stage anchors and mixer. Each map uses a private landscape and mapping namespace.
    return {...data,id:row.mapId,template:row.templateId,name:row.name};
  }
  const layer = readBackdrop();
  if (!layer) return data;
  const mapping = JSON.parse(data.storage['pvt-mapping-v1']);
  if (mapping.format !== 'PVT_MAPPING/1' || mapping.vegetation?.length) return data;
  return { ...data, storage: { ...data.storage, 'pvt-mapping-v1': JSON.stringify({ ...mapping, vegetation: layer }) } };
}
function readyCheck() {
  const missing = [];
  for (const name of MODULES) {
    const file = path.join(GAME_ROOT, 'native', name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile() || fs.statSync(file).size < 200) missing.push(name);
  }
  const adm = path.join(PVT_ROOT, 'src', 'adm.html');
  const source = path.join(PVT_ROOT, 'tools', 'server.cjs');
  if (!fs.existsSync(adm) || !fs.existsSync(source)) missing.push('runtime PVT nativo');
  mapData();
  if (missing.length) throw new Error('Build incompleta: ' + missing.join(', '));
  const html = fs.readFileSync(adm, 'utf8');
  if (!html.includes('<script src="pvt_app.js"></script>')) throw new Error('Ponto de integracao nativo indisponivel.');
  return true;
}
function isolatedMapsSource() {
  const base = fs.readFileSync(path.join(PVT_ROOT, 'src', 'pvt_maps.js'), 'utf8');
  const expected={"'pvt-clean-map-catalog-v1'":1,"'pvt-map:'":5,"channel:n=>n+':'+selected.id":1};
  function count(s,k){return s.split(k).length-1;}
  for(const [k,v] of Object.entries(expected))if(count(base,k)!==v)throw Error('Mapa nativo mudou; isolamento R14 nao aplicado.');
  const expr="(()=>{const p=new URLSearchParams(location.search),f=p.get('mode')==='festival',m=p.get('mode')||'',r=p.get('festivalRun')||'',u=p.get('raveSlot'),s=/^(rave|festival):(base|[a-f0-9]{16})$/.exec(u||''),menu=p.get('menu')==='1';if(!['mode','menu','festivalRun','raveSlot','recuperar'].every(k=>p.getAll(k).length<=1)||(p.has('recuperar')&&(u===null||p.get('recuperar')!=='1'))||(m&&!f&&m!=='rave')||(p.has('menu')&&!menu)||(menu&&(u!==null||p.has('mode')||p.has('festivalRun')))||(p.has('festivalRun')&&(!f||!/^[a-f0-9]{16}$/.test(r)))||(u!==null&&(!s||s[1]!== (f?'festival':'rave')||(f&&r!==(s[2]==='base'?'':s[2])))))return ':invalid';if(menu)return ':menu';if(s){try{const key='pvt-rave-profile-r14-v1'+(f?'-festival'+(r?'-'+r:''):s[2]==='base'?'':'-rave-'+s[2]);if(localStorage.getItem(key)===null&&!(p.get('recuperar')==='1'&&localStorage.getItem(key+'-previous')!==null)){if(s[2]==='base')return ':invalid';const at=JSON.parse(localStorage.getItem('pvt-rave-r14-slot:'+u))?.at,now=Date.now();if(!Number.isSafeInteger(at)||at<=0||at>now||now-at>1800000)return ':invalid';}}catch(_){return ':invalid';}}return f?':festival'+(r?':'+r:''):s&&s[2]!=='base'?':rave:'+s[2]:''})()";
  if(count(base,'const fromDisk=')!==1)throw Error('Mapa nativo mudou; isolamento da sessao de menu nao aplicado.');
  // Validate cached metadata before reading it; keep the same Rave allowlist as the server.
  const metaBinding=' const validMeta=config.validMeta;';
  const cachedTest='if(validMeta(m)&&m.id!==initial.id)';
  if(count(base,metaBinding)!==1||count(base,cachedTest)!==1)throw Error('Catálogo nativo mudou; cache Rave não aplicado.');
  const local=base.replace(metaBinding,'').replace(cachedTest,
      'if(validMeta(m)&&m.id!==initial.id&&root.PVT_RAVE_STANDARD_WORLDS?.byId(m.id)?.templateId===m.template&&!root.PVT_RAVE_STANDARD_WORLDS.isSuspended(m.id))')
    .replace('const fromDisk=',"const validMeta=config.validMeta;const fromDisk=("+expr+" === ':menu'||"+expr+" === ':invalid')||")
    .replace("'pvt-clean-map-catalog-v1'","('pvt-clean-map-catalog-r14-v1'+"+expr+")")
    .replaceAll("'pvt-map:'","('pvt-map:r14:'+"+expr+".slice(1)+("+expr+"?':':''))")
    .replace("channel:n=>n+':'+selected.id","channel:n=>n+':'+selected.id+':r14'+"+expr);
  new (require('node:vm').Script)(local,{filename:'pvt_maps.js:r14'});
  return Buffer.from(local);
}

const RAVE_LOAD_PRELOAD='<link rel="preload" href="/__rave/taiskar-pvt-simulator-tycoon.svg" as="image" fetchpriority="high">';
const RAVE_LOAD_CSS=`
#rave-loading{position:fixed;inset:0;z-index:100000;box-sizing:border-box;display:grid;place-items:center;padding:clamp(20px,5vw,56px);
 overflow:auto;background:radial-gradient(ellipse at 50% 39%,#142a35 0%,#0d1b24 40%,#081017 74%);color:#d8ebee;font:15px/1.45 system-ui,sans-serif}
#rave-loading[hidden],#rave-loading [hidden]{display:none!important}
body:has(#rave-loading:not([hidden])) #pvt-status{display:none!important}
#rave-loading .rave-loading-content{width:min(100%,408px);margin:auto;text-align:center}
#rave-loading .rave-loading-mark{display:block;margin:0 auto clamp(15px,4vh,35px);width:min(100%,clamp(166px,38vw,260px),calc(43vh * 1.33945));height:auto}
#rave-loading .rave-loading-fallback{margin:0 0 24px;font-size:clamp(24px,6vw,36px);font-weight:650;letter-spacing:.12em}
#rave-loading .rave-loading-track{position:relative;margin-inline:auto;width:100%;height:7px;overflow:hidden;box-sizing:border-box;border-radius:4px;background:#1d343f;}
#rave-loading progress{position:absolute;inset:0;display:block;width:100%;height:100%;border:0;border-radius:0;appearance:none;background:transparent;color:#9de3e5}
#rave-loading progress::-webkit-progress-bar{background:transparent}
#rave-loading progress[value]::-webkit-progress-value{background:#9de3e5}
#rave-loading progress[value]::-moz-progress-bar{background:#9de3e5}
#rave-loading progress:indeterminate{opacity:0}
#rave-loading progress:indeterminate + i{position:absolute;inset:0 auto 0 0;width:29%;border-radius:3px;background:#88cdd0;animation:rave-boot-sweep 1.7s ease-in-out infinite}
@keyframes rave-boot-sweep{0%,100%{transform:translateX(-75%)}50%{transform:translateX(318%)}}
#rave-loading .rave-loading-phase{margin:13px 0 0;color:#d4e7ea}
#rave-loading .rave-loading-trouble{margin-top:17px;text-align:left}
#rave-loading .rave-loading-trouble p{margin:0 0 14px;color:#efd5b1;overflow-wrap:anywhere}
#rave-loading .rave-loading-choices{display:flex;flex-wrap:wrap;gap:9px}
#rave-loading .rave-loading-choices a,#rave-loading .rave-loading-choices button{font:600 13px/1.25 system-ui;color:#cde7eb;text-decoration:none;
 box-sizing:border-box;display:inline-flex;align-items:center;min-height:37px;padding:7px 12px;border:1px solid #587582;border-radius:5px;background:#122730}
#rave-loading .rave-loading-choices button{cursor:pointer}
#rave-loading .rave-loading-choices :focus-visible{outline:2px solid #b7eef2;outline-offset:2px}
#rave-loading[data-failed] .rave-loading-track{display:none}
@media(prefers-reduced-motion:reduce){#rave-loading progress:indeterminate + i{animation:none;transform:translateX(122%)}}
`;
const RAVE_LOAD_DOM=`<section id="rave-loading" aria-label="Carregamento do Taiskar PVT">
 <div class="rave-loading-content">
  <img id="rave-loading-mark" class="rave-loading-mark" src="/__rave/taiskar-pvt-simulator-tycoon.svg" width="146" height="109" alt="Taiskar PVT Festival Simulator Tycoon" fetchpriority="high">
  <p class="rave-loading-fallback" id="rave-loading-fallback" hidden>TAISKAR PVT</p>
  <div class="rave-loading-track"><progress id="rave-loading-bar" max="5" aria-label="Etapas concluídas"></progress><i aria-hidden="true"></i></div>
  <p id="rave-loading-phase" class="rave-loading-phase" role="status">Carregando o jogo…</p>
  <div id="rave-loading-trouble" class="rave-loading-trouble" hidden>
   <p id="rave-loading-error" role="alert"></p>
   <div class="rave-loading-choices"><button id="rave-loading-retry" type="button">Tentar novamente</button><button id="rave-loading-light" type="button" hidden>Tentar em modo Leve</button><a href="/adm.html?map=map-rave-primeira-noite&amp;template=bosque-aurora&amp;menu=1">Voltar ao menu</a></div>
  </div>
  <noscript>Não foi possível iniciar o Taiskar PVT. Feche e abra o jogo.</noscript>
 </div>
</section>`;
function bindRaveLoad(){
 const $=id=>document.getElementById('rave-loading'+id),panel=$(''),stage=$('-phase'),bar=$('-bar'),mark=$('-mark');
 const phase=['Carregando o jogo…','Preparando o cenário…','Preparando o público…','Preparando Taiskar PVT','Abrindo o jogo…'];
 let last=0,failed=false,closed=false;
 const fail=(reason,light=false)=>{
  if(closed)return false;
  if(light)$('-light').hidden=false;
  if(failed)return true;
  failed=true;panel.dataset.failed='true';stage.hidden=true;
  $('-error').textContent='Não foi possível abrir o jogo. '+(reason||'Selecione Tentar novamente.');
  $('-trouble').hidden=false;$('-retry').focus({preventScroll:true});
  return true;
 };
 const fallback=()=>{mark.hidden=true;$('-fallback').hidden=false;};
 mark.addEventListener('error',fallback,{once:true});
 if(mark.complete&&!mark.naturalWidth)fallback();
 $('-retry').addEventListener('click',()=>location.reload());
 $('-light').addEventListener('click',()=>{
  const graphics=globalThis.PVT_RAVE_GRAPHICS;
  if(graphics?.apply(graphics.safe)){location.reload();return;}
  const url=new URL(location.href);url.searchParams.set('videoSeguro','1');location.replace(url.href);
 });
 const scriptFault=e=>{
  const source=e.target?.tagName==='SCRIPT'?e.target.src:e.filename;
  if(!source)return;
  try{const url=new URL(source,location.href);if(url.origin!==location.origin)return;
   if(/^\/(?:__rave\/pvt_rave_game|pvt_app|pvt_maps|taiscar_pvt)\.js$/.test(url.pathname))
    fail(e.error?.message||'Um componente local do jogo não pôde ser carregado.');
  }catch(_){}
 };
 window.addEventListener('error',scriptFault,true);
 document.addEventListener('webglcontextlost',()=>fail('Falha de vídeo durante a abertura.',true),{capture:true,once:true});
 globalThis.PVT_RAVE_LOADING=Object.freeze({
  step(n){if(closed||failed||!Number.isInteger(n)||n<=last||n>4)return;last=n;bar.value=n;stage.textContent=phase[n];},
  done(){if(closed||failed)return;closed=true;bar.value=5;panel.hidden=true;window.removeEventListener('error',scriptFault,true);},
  fail
 });
}

// Read the upstream camera once. No edits are made to the PVT installation.
// Route the existing 'watch' view through the mod's own director. Keep the
// actor as listener and preserve native map, crowd, depth and post-processing.
function scopedCameraSource() {
  let source=fs.readFileSync(path.join(PVT_ROOT,'src','pvt_app.js'),'utf8');
  const adapters=[
    ["gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});","gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true})||canvas.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:true});"],
    ["if(!gl){status.textContent='WebGL indisponível neste navegador.';return;}","if(!gl){if(!globalThis.PVT_RAVE_LOADING?.fail('Falha ao iniciar o vídeo.',true))globalThis.PVT_RAVE_SESSION?.unavailable?.();status.textContent='Falha ao iniciar o vídeo.';return;}"],
    ["await globalThis.PVT_MAPS?.bootstrap();","await globalThis.PVT_MAPS?.bootstrap();globalThis.PVT_RAVE_LOADING?.step(1);"],
    ["if(!entered.ok){status.textContent=entered.reason;return;}","if(!entered.ok){globalThis.PVT_RAVE_LOADING?.fail(entered.reason);status.textContent=entered.reason;return;}globalThis.PVT_RAVE_LOADING?.step(2);"],
    ["status.textContent='Público: '+error.message;return;","globalThis.PVT_RAVE_LOADING?.fail('Público: '+error.message);status.textContent='Público: '+error.message;return;"],
    ["crowd.dispose();status.textContent=error.message;return;","crowd.dispose();globalThis.PVT_RAVE_LOADING?.fail(error.message);status.textContent=error.message;return;"],
    ["status.textContent='Preparando o Mestre PVT';","globalThis.PVT_RAVE_LOADING?.step(3);status.textContent='Preparando Taiskar PVT';"],
    ["status.textContent='Não foi possível carregar o Mestre PVT.';return;","globalThis.PVT_RAVE_LOADING?.fail('O personagem do jogador não pôde ser carregado.');status.textContent='Não foi possível carregar o Mestre PVT.';return;"],
    ["actor=PVT_ACTOR.create(scene,renderer);","actor=PVT_ACTOR.create(scene,renderer);globalThis.PVT_RAVE_LOADING?.step(4);"],
    ["const error=gl.getError();if(error!==gl.NO_ERROR)gpuErrors++;","const error=gl.getError();if(error!==gl.NO_ERROR)gpuErrors++;else if(raveLast)globalThis.PVT_RAVE_LOADING?.done();"],
    ["document.body.dataset.ready='error';document.getElementById('pvt-status')","document.body.dataset.ready='error';globalThis.PVT_RAVE_LOADING?.fail(error.message);document.getElementById('pvt-status')"],
    ["const keys=new Set(),renderer=","const videoRave=globalThis.PVT_RAVE_GRAPHICS,sessionRave=globalThis.PVT_RAVE_SESSION;videoRave.connect(gl,canvas);let raveLast=null;const keys=new Set(),renderer="],
    ["function scheduleFrame(){","sessionRave.bindInput(()=>{keys.clear();flight?.clearHeld?.();drag=null;releaseLook();globalThis.PVT_RAVE_CAMERA?.aimSuspend?.();previous=performance.now();});function scheduleFrame(){"],
    ["if(e.code==='KeyE'&&!e.repeat){const near=scene.nearby();","if(e.code==='KeyE'&&!e.repeat){if(firstActive()&&actor.ride.phase==='off'&&!actor.ride.busy&&scene.firstEdit){e.preventDefault();if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&scene.firstEdit())releaseLook();return;}const near=scene.nearby();"],
    ["if(firstActive()&&e.button===0){firstPerson.setMouseReleased(false);","if(firstActive()&&e.button===0){if(document.pointerLockElement===canvas&&!firstPerson.mouseReleased()&&actor.ride.phase==='off'&&!actor.ride.busy&&!e.altKey&&!e.ctrlKey&&!e.metaKey){const did=scene.firstClick?.();if(did){if(did==='release')releaseLook();e.preventDefault();return;}}firstPerson.setMouseReleased(false);"],
    ["const opt={aspect:","const opt={raveFrameWidth:width,raveFrameHeight:height,raveEditor:!video&&(globalThis.PVT_RAVE_VIEW.state()?.progress??0)>0,raveAim:!video&&shared.first&&actor.ride.phase==='off'&&!actor.ride.busy?{eye,look:focus,canvas,locked:document.pointerLockElement===canvas}:null,aspect:"],
    ["renderer.drawProps(opt,scene.props(viewer));","const drawnProps=scene.props(viewer);if(opt.raveAim)opt.raveAimProps=drawnProps;renderer.drawProps(opt,drawnProps);"],
    ["previous=now;","previous=now;if(raveLast&&(document.hidden||sessionRave.frozen()||videoRave.lost()))globalThis.PVT_RAVE_VIEW.frame(raveLast.operator,raveLast.shared.player,now,0,raveLast.shared.first,true);"],
    ["time+=dt;","if(sessionRave.frozen()||videoRave.lost()){\n    if(raveLast&&videoRave.invalidated()&&!videoRave.lost()&&!document.hidden){\n      const target=videoRave.size(canvas.clientWidth,canvas.clientHeight);\n      if(canvas.width!==target.width||canvas.height!==target.height){canvas.width=target.width;canvas.height=target.height;}\n      drawCamera(raveLast.camera,canvas.width,canvas.height,raveLast.shared,raveLast.video);\n      videoRave.present();\n    }\n    scheduleFrame();return;\n  }\n  time+=dt;"],
    ["ratio=globalThis.PVT_GRAPHICS?.profile().pixelScale||1","raveSize=videoRave.size(w,h)"],
    ["Math.round(w*ratio)","raveSize.width"],
    ["Math.round(h*ratio)","raveSize.height"],
    ["globalThis.PVT_MAP_CAPTURE?.flush?.(opt);","globalThis.PVT_MAP_CAPTURE?.flush?.(opt);globalThis.PVT_RAVE_VIEW.observe(opt,elapsed);raveLast={operator:showOperator,camera:operatorCamera,shared,video:!!playerShowCamera};videoRave.present();"],
    ['sun:[-.3,.8,.5],daylight:', 'sun:globalThis.PVT_RAVE_CAMERA?.sun?.()??[-.3,.8,.5],daylight:'],
    ['daylight:globalThis.PVT_PRESENTATION_SITE?.active()?',
     'daylight:globalThis.PVT_RAVE_CAMERA?.daylight?.()??(globalThis.PVT_PRESENTATION_SITE?.active()?'],
    ['PVT_MAPS?.large()?.45:.1,storm:0', 'PVT_MAPS?.large()?.45:.1),storm:0'],
    ['function showWatching(){return !admin&&',
     'function showWatching(){return globalThis.PVT_RAVE_CAMERA?.active?.()||!admin&&'],
    ['const playerShowCamera=showWatching()?globalThis.PVT_SHOW_PLAYER?.camera?.():null,operatorCamera=',
     'const playerShowCamera=globalThis.PVT_RAVE_VIEW.frame(showOperator,p,now,elapsed,first)||(showWatching()?globalThis.PVT_SHOW_PLAYER?.camera?.():null),operatorCamera='],
    ['getListener:()=>globalThis.PVT_SHOW_PLAYER?.listenerPosition?.()', 'getListener:()=>globalThis.PVT_RAVE_VIEW.listener()||globalThis.PVT_SHOW_PLAYER?.listenerPosition?.()'],
    ['TAISKAR_PVT_AUDIO.setCamera(ear?.eye||eye,ear?.look||focus);',
     'const liftEar=globalThis.PVT_RAVE_VIEW.listener()?operatorCamera:ear;TAISKAR_PVT_AUDIO.setCamera(liftEar?.eye||eye,liftEar?.look||focus);'],
    ['crowd?.draw(opt);','crowd?.draw(opt);globalThis.PVT_RAVE_CAMERA?.frame?.(opt);'],
    ['SONIC?.drawGL(gl,opt);flushGeometry(vp);','SONIC?.drawGL(gl,opt);flushGeometry(vp);globalThis.PVT_RAVE_MITOS?.drawAura(gl,opt);']
  ];
  for(const [mark,patch] of adapters){
    if(source.split(mark).length!==2)throw Error('A câmera nativa mudou. Confira a integração de '+mark.slice(0,24));
    source=source.replace(mark,patch);
  }
  source=require('./rave-lighting.cjs').stream(source);
  source=require('./rave-optics.cjs').app(source);
  new (require('node:vm').Script)(source,{filename:'pvt_app.js:r14'});
  return Buffer.from(source);
}
// Orthogonal character basis for the director. The walk camera, wildlife,
// actual world positions, native shadows, visibility, light cues and depth
// all keep using the original renderer and camera. Serve in memory only.
function scopedNpcCatalogSource() {
  const native=fs.readFileSync(path.join(PVT_ROOT,'src','pvt_npc_catalog_data.js'));
  // The artist's cap exists in the shared original sheet, just above each legacy row border.
  // Extend only the source mask and rectangle of the fire act; the PNG and other entries stay intact.
  const caps=[{"frame":0,"rect":[41,622,257,312],"lift":14,"runs":[0,131,2,1,130,4,1,137,2,2,129,11,3,128,12,4,119,6,4,127,13,5,118,22,6,118,24,7,118,28,8,118,29,9,117,30,10,116,29,10,147,1,11,115,33,12,115,34,13,115,35]},{"frame":1,"rect":[40,934,267,278],"lift":14,"runs":[0,131,2,1,130,4,1,137,4,2,128,14,3,127,17,4,124,20,5,123,21,6,123,22,7,121,25,8,118,29,9,116,32,10,115,33,11,114,36,12,113,38,13,112,40]},{"frame":2,"rect":[361,622,218,312],"lift":13,"runs":[0,77,3,0,85,2,1,70,12,1,84,3,2,68,15,2,84,3,3,68,19,3,93,7,4,68,19,4,89,17,5,64,44,6,62,48,7,60,51,8,60,52,9,59,54,10,59,55,11,58,57,12,57,58]},{"frame":3,"rect":[371,934,218,280],"lift":12,"runs":[0,73,3,1,65,4,1,72,7,2,64,7,2,72,7,2,87,2,3,62,17,3,81,12,4,56,40,5,55,43,6,54,46,7,53,48,8,52,50,9,51,3,9,56,47,10,51,2,10,55,49,11,54,51]},{"frame":4,"rect":[668,622,252,312],"lift":14,"runs":[0,125,4,1,124,8,2,118,4,2,123,10,3,117,16,4,117,17,5,116,21,6,114,25,7,112,28,8,111,30,9,111,30,10,113,29,11,112,30,12,110,32,13,110,32]},{"frame":5,"rect":[672,934,268,281],"lift":15,"runs":[0,126,3,0,130,3,1,125,10,2,120,16,3,117,20,4,116,21,4,138,1,5,116,24,6,117,24,7,113,27,8,112,30,9,112,31,10,111,33,11,110,34,12,110,34,13,110,34,14,112,33]},{"frame":6,"rect":[1021,622,172,312],"lift":13,"runs":[0,82,5,0,90,4,1,81,17,2,80,20,3,81,22,4,67,13,4,81,1,4,83,22,5,64,44,6,62,47,7,61,48,8,59,51,9,58,52,10,57,53,11,56,55,12,56,56]},{"frame":7,"rect":[1019,934,160,282],"lift":13,"runs":[0,97,1,1,94,6,2,81,5,2,92,17,3,76,13,3,90,1,3,92,19,4,73,18,4,92,21,5,70,44,6,68,47,7,67,49,8,66,51,9,65,52,10,64,54,11,64,54,12,63,56]}];
  return Buffer.concat([native,Buffer.from(`
;(()=>{const a=globalThis.PVT_NPC_CATALOG?.entries?.[17]?.atlas;
  if(!a||a.texture!=="art/pvt-surfaces-v1/first-set/npc-v2/flow-artists.png"||a.width!==1263||a.height!==1245||
    a.sourceRects?.length!==8||a.sourceMasks?.length!==8)return;
  const caps=${JSON.stringify(caps)};
  if(!caps.every(({frame,rect})=>a.sourceRects[frame].every((n,k)=>Math.round(n*(k%2?a.height:a.width))===rect[k])&&
    a.sourceMasks[frame].width===rect[2]&&a.sourceMasks[frame].height===rect[3]))return;
  a.sourceRects=a.sourceRects.map((r,i)=>{const d=(caps[i].lift+2)/a.height;return [r[0],r[1]-d,r[2],r[3]+d];});
  a.sourceMasks=a.sourceMasks.map((m,i)=>{
    const {lift,runs}=caps[i],shift=lift+2;
    return {...m,height:m.height+shift,runs:runs.map((n,k)=>k%3===0?n+2:n).concat(m.runs.map((n,k)=>k%3===0?n+shift:n))};
  });
})();`)]);
}
function scopedCrowdSource(){
  let src=fs.readFileSync(path.join(PVT_ROOT,'src','pvt_crowd.js'),'utf8');
  if(crypto.createHash('sha256').update(src).digest('hex')!=='0f6ae3390600e4d50cee5bbc1d80c03d801b30659ca91c9c8f8db961e1d9d69a')throw Error('Rever iluminação do público.');
  const patches=[
    ["uniform sampler2D s0;","${root.PVT_RAVE_LIGHT_CUE.fieldGLSL}\nuniform sampler2D s0;"],
    ["float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));float dye=max(smoothstep(.04,.15,c.b-c.r)*smoothstep(.04,.15,c.b-c.g),max(smoothstep(.04,.15,min(c.g,c.b)-c.r),smoothstep(.06,.20,c.g-max(c.r,c.b))));float fluorescent=dye*smoothstep(.08,.30,chroma)*max(0.,lit.a-1.);",""],
    ["float along=clamp(dot(world-laserStart.xyz,ray)/max(dot(ray,ray),.0001),0.,1.);","float along=dot(world-laserStart.xyz,ray)/max(dot(ray,ray),.0001);"],
    ["*laserStart.w;gl_FragColor","*laserStart.w*step(0.,along)*step(along,1.);gl_FragColor"],
    ["(lit.rgb+fluorescent*.8)","(lit.rgb+raveField(world))"],
    ["vec4 c=sampleAtlas(texUV);if(c.a<.18)discard;","vec4 c=sampleAtlas(texUV);if(c.a<.18)discard;if(lit.a<.999){vec2 cell=floor(localUV*vec2(76.,106.));float grain=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);float veil=.57*grain+.43*localUV.y;if(veil>lit.a)discard;float edge=1.-smoothstep(0.,.055,lit.a-veil);c.rgb=mix(c.rgb,vec3(.52,.72,.68),edge*.40);}"],
    ["const buffer=gl.createBuffer()","const field=root.PVT_RAVE_LIGHT_CUE.field(gl,program);const buffer=gl.createBuffer()"],
    ["lightSignature=root.PVT_SHOW_RIG?.lightingSignature?.()??null,sharp=lightSignature!==null,update=lightSignature!==lastLightSignature||t-lastLight>.08||t<lastLight,lights=update?(root.TAISKAR_PVT_LIGHTS?.records()||[]):[];const beams=root.TAISKAR_PVT_LIGHTS?.beams?.()||[];if(update){lastLight=t;lastLightSignature=lightSignature;}","beams=root.TAISKAR_PVT_LIGHTS.beams(),ambient=[.18+.73*day,.207+.73*day,.278+.68*day],mythLight=[ambient[0]+.20,ambient[1]+.18,ambient[2]+.24];"],
    ["if(n.laserTime!==t){n.laserTime=t;n.laser=closestBeam(n,beams);}if(update){const rgb=[.24+day*.38,.25+day*.40,.3+day*.45];for(const l of lights){const d=Math.hypot(n.x-l.position[0],n.y+n.height*.55-l.position[1],n.z-l.position[2]),a=Math.max(0,1-d/l.radius);if(a>0)for(let k=0;k<3;k++)rgb[k]+=l.color[k]*l.power*a*a*.44;}let uv=0;for(const l of lights)if(l.uv){const d=Math.hypot(n.x-l.position[0],n.y+n.height*.5-l.position[1],n.z-l.position[2]);uv+=Math.max(0,1-d/l.radius)*l.power;}n.uvLight=clamp(uv*(n.uv??.4)*.25,0,1.3);n.target=rgb.map(v=>clamp(v,.08,1.6));}if(n.lightTime!==t){n.lightTime=t;for(let k=0;k<3;k++)n.light[k]=mix(n.light[k],n.target[k],sharp?1:.28);}\n","n.lightTime=t;n.laser=closestBeam(n,beams);\n"],
    ["m,n.light,1+(n.uvLight||0)","m,n.mythDancing?mythLight:n.circusLight?ambient.map((c,k)=>Math.min(1.16,c+n.circusLight[k])):ambient,n.mythDancing?(n.mythEther??1)*(1-smooth(clamp((n.distance-68)/42,0,1))):(n.mythEther??1)"],
    ["const m=n.motion,atlas=", "const m=n.mythMotion??n.motion,atlas="],
    ["gl.useProgram(program);","gl.useProgram(program);field.bind();"],
    ["disposed=true;for(let i=0;","disposed=true;field.dispose();for(let i=0;"],
    ['population(people,rank)','root.PVT_RAVE_VIEW.cast(people,rank,population)'],
    ['const a=b.start,z=b.end;if(n.x<','const a=b.start,z=b.end,lot=b.contact?.lot;if(lot&&!root.PVT_RAVE_LIGHT_CUE.inLot(lot,n.x,n.z))continue;if(n.x<'],
    ['return score<reach*reach?best:null;','return score<reach*reach&&best?root.PVT_RAVE_LIGHT_CUE.beamSubject(best,n.x,n.y+reach*.85,n.z):null;'],
    ['const m=n.mythMotion??n.motion,atlas=atlases[n.atlas];', 'const m=n.mythMotion??n.motion,atlas=atlases[n.atlas],sprite=n.frameSet==null?atlas:atlas.frames?.[n.frameSet];if(!sprite)throw Error("Quadros ausentes: "+n.frameSet);'],
    ['frames[0].set(atlas.rects[', 'frames[0].set(sprite.rects['],
    ['width=n.height*atlas.aspect', 'width=n.mythWidth??n.height*sprite.aspect'],
    ['const view=facing(n.heading,eye,n.x,n.z);',
     'const axes=!n.aquatic&&opt.raveAxes,view=axes?facing(n.heading,axes.forward,0,0):facing(n.heading,eye,n.x,n.z);'],
    ['if((n.pitch||n.roll)&&root.PVT_TRANSFORM){',
     'if(axes){const across=u*width+m.sway*h,lift=(n.height+m.bob)*h;positions[p]=n.x+axes.right[0]*across+axes.up[0]*lift;'+
     'positions[p+1]=n.y+axes.up[1]*lift;positions[p+2]=n.z+axes.right[2]*across+axes.up[2]*lift;}else if((n.pitch||n.roll)&&root.PVT_TRANSFORM){']
  ];
  for(const [mark,replacement] of patches){
    if(src.split(mark).length!==2)throw Error('A projeção nativa do público mudou. Confira a integração da câmera.');
    src=src.replace(mark,replacement);
  }
  src=require('./rave-lighting.cjs').crowd(src);
  src=require('./rave-optics.cjs').crowd(src);
  new (require('node:vm').Script)(src,{filename:'pvt_crowd.js:r30'});
  return Buffer.from(src);
}
// Rave ADM only. The second BOOST factory owns the music destination.
function scopedMusic() {
  const checked=(dir,name,pin)=>{
    const bytes=fs.readFileSync(path.join(dir,name));
    if(crypto.createHash('sha256').update(bytes).digest('hex')!==pin)
      throw Error('Rever a integração de áudio da Rave em '+name);
    return bytes.toString('utf8');
  };
  const src=path.join(PVT_ROOT,'src');
  const html=checked(src,'adm.html','ae6a1525cd62f153e903caa9fac47472806b2ebe6b03446bd3ab29e47e1f3b8c');
  let previous=-1;
  for(const name of ['taiscar_pvt_boost','adm_pvt_acoustic_route','taiscar_pvt_audio','pvt_app']){
    const marker='src="'+name+'.js"',at=html.indexOf(marker);
    if(at<=previous||html.lastIndexOf(marker)!==at)throw Error('Ordem do ADM alterada.');
    previous=at;
  }
  const pa=checked(path.join(GAME_ROOT,'native'),'pvt_rave_pa_camera.js','dbb2439a4625de8763bbf004889872c5fbd596d6ff82be300f61907698322d01');
  const route=checked(src,'adm_pvt_acoustic_route.js','74572087b11c37ec453b8ee9264ea7fe5e42d2cf45848271bfffaa813e90ccfd');
  const audio=checked(src,'taiscar_pvt_audio.js','4146555fd4e157e3a5c621401daffa7517cbd2c3e03fe98cf08c2a36b0892e08');
  const mapping=checked(src,'pvt_mapping_audio.js','dc876e940042d3fea8316aaad2553f1e14fa42942f8055be8cf09944891d75f6');
  const panFrom="const lateral=clamp((dx*rx+dz*rz)/(h*length),-1,1),near=",panTo="const view=root.PVT_RAVE_VIEW?.state?.(),p=view?.listener;let radial=h; if(h<3.5&&p&&view.progress>0&&!view.audition&&q?.x===p.x&&q?.z===p.z&& Math.abs(q.y-(p.y+1.6))<1e-6&&root.PVT_RAVE_FILM_LIVE?.active?.()!==true){ const lift=clamp(view.progress/.24),rise=clamp((Math.abs(dy)-1.2)/2.8),core=clamp((3.5-h)/2.5); const fade=(lift*rise*core)**2*(3-2*lift)*(3-2*rise)*(3-2*core); if(fade>0)radial=Math.hypot(h,Math.min(4,Math.abs(dy))*fade);} const lateral=clamp((dx*rx+dz*rz)/(radial*length),-1,1),near=";
  if(mapping.split(panFrom).length!==2)throw Error('Pan da matriz Rave alterado.');
  const replaceDucking=(source,before,after)=>{if(source.split(before).length!==2)throw Error('Contrato de mescla dos palcos mudou.');return source.replace(before,()=>after);};
  const strictMapping=replaceDucking(mapping.replace(panFrom,()=>panTo),"mappingPlaying:{...playing},mappingOtherPlaying:(root.PVT_STAGES?.ids()||['main','secondary']).some(id=>id!==station.id&&playing?.[id]!==false)","mappingPlaying:Object.fromEntries((root.PVT_STAGES?.ids()||['main','secondary']).map(id=>[id,((playing?.duckWeights?.[id])??+(playing?.[id]===true))>0])),mappingDuckingWeights:playing?.duckWeights,mappingOtherPlaying:(root.PVT_STAGES?.ids()||['main','secondary']).some(id=>id!==station.id&&((playing?.duckWeights?.[id])??+(playing?.[id]===true))>0)");
  const mappingAudio=replaceDucking(strictMapping,"return root.PVT_STAGES?root.PVT_STAGES.otherPorts(stage,p):ports(stage==='main'?'secondary':'main');","return root.PVT_STAGES?root.PVT_STAGES.otherPorts(stage,p).filter(source=>p?.mappingPlaying?.[source.stage]===true):(p?.mappingOtherPlaying===true?ports(stage==='main'?'secondary':'main'):[]);");
  const spatialTuning=checked(src,'adm_pvt_acoustics.js','2d5b9c98803adb489d89eb330db1b460f61f744c850640d02a89cd0171f6163e');
  const stageCalibration=replaceDucking(spatialTuning,"both=stageIds().some(other=>other!==id&&context.playing?.[other]!==false),edited=both?zone[id]:zone.coverage,guard=base.guard*(1-zone.coverage)+edited,dominance=both?Math.max(0,zone.coverage-zone[id]):0","both=stageIds().reduce((m,other)=>other===id?m:Math.max(m,context.playing?.duckWeights?.[other]??+(context.playing?.[other]===true)),0),edited=zone.coverage+(zone[id]-zone.coverage)*both,guard=base.guard*(1-zone.coverage)+edited,dominance=both*Math.max(0,zone.coverage-zone[id])");
  
  const duckMemory=`function makeDuckRelease(){
    const lanes=new Map(),release=1.28; // .10 s AudioParam smoothing remains; ~1.5 s audible recovery.
    return function read(playing,now){
      const keys=Object.keys(playing),weights=Object.create(null);
      for(const id of lanes.keys())if(!Object.hasOwn(playing,id))lanes.delete(id);
      if(!keys.some(id=>playing[id]===true)){lanes.clear();return Object.assign({},playing,{duckWeights:weights});}
      for(const id of keys){
        if(playing[id]===true){lanes.set(id,{off:null});weights[id]=1;continue;}
        const row=lanes.get(id);if(!row)continue;
        if(row.off===null)row.off=now;
        const t=Math.max(0,Math.min(1,(now-row.off)/release));
        if(t>=1){lanes.delete(id);continue;}
        weights[id]=1-t*t*(3-2*t);
      }
      return Object.assign({},playing,{duckWeights:weights});
    };
  }`;
  const fadeFallback=replaceDucking(route,
    "occupied=playing[other]!==false,dominance=occupied?frontWeight(floors[other],q,main?10:12):0,frontGuard=occupied?1-frontWeight(fronts[other],q):1",
    "occupied=playing?.duckWeights?.[other]??+(playing?.[other]===true),dominance=occupied*frontWeight(floors[other],q,main?10:12),frontGuard=1-occupied*frontWeight(fronts[other],q)");
  const scopedFade=replaceDucking(fadeFallback," function create({stations",duckMemory+" function create({stations");
  const routeFade=replaceDucking(scopedFade,"  const parameterTargets=new WeakMap();","  const releaseDucking=makeDuckRelease(),duckPlaying=()=>releaseDucking(playing(),context?.currentTime||0);const parameterTargets=new WeakMap();");
  if(routeFade.split(',playing())').length!==6)throw Error('Mapa de mescla Rave mudou.');
  const routedFade=routeFade.replaceAll(',playing())',',duckPlaying())');
  const transportMix=replaceDucking(audio,
    "const q=players.get(s.id)?.controller.playbackState();return[s.id,!!q&&(q.status==='playing'&&!q.paused||root.PVT_DJ_MIXER?.playing(s.id))];",
    "const permitted=root.PVT_RAVE_DUCK_SOURCE?.(s.id)!==false,ready=p=>{const media=p?.audio,state=p?.controller?.playbackState();return state?.active===true&&state.status==='playing'&&!!media?.currentSrc&&media.paused===false&&media.ended===false&&!media.seeking&&!media.error&&!media.muted&&media.volume>0&&media.readyState>=3;};return[s.id,permitted&&(ready(players.get(s.id))||(root.PVT_DJ_MIXER?.enabled(s.id)===true&&ready(root.PVT_DJ_MIXER?.getDeck(s.id))))];");

  const line='output.connect(c.destination);',camera='setCamera:(eye,look)=>boost?.setCamera(eye,look),';
  if(route.split(line).length!==2||audio.split(camera).length!==2)throw Error('Mixer da Rave alterado.');
  const editorPhase="boost?.update(listenerOverride||listener);",editorTick="boost?.update(listenerOverride||listener,(()=>{const history=editorMatrixHistory,v=root.PVT_RAVE_VIEW?.state?.(),previous=history.view;history.view=v??null;let trackChanged=history.count!==players.size;history.count=players.size;for(const {controller:c} of players.values()){const state=c.playbackState?.(),track=c.trackIdentity?.(),old=history.tracks.get(c);if(!old||old.track!==track||old.status!==state?.status||old.paused!==state?.paused)trackChanged=true;history.tracks.set(c,{track,status:state?.status,paused:state?.paused});}if(trackChanged||listenerOverride||!v?.listener||!previous?.listener||v.progress!==1||previous.progress!==1|| v.paused||previous.paused||v.audition||previous.audition||root.document?.hidden|| root.PVT_RAVE_FILM_LIVE?.active?.()===true||root.PVT_RAVE_CAMERA?.session?.()?.managing!==true)return false;const age=performance.now()-v.timeMs,e=v.eye,a=v.look,p=previous.eye,b=previous.look;if(age<0||age>65||!e||!a||!p||!b||Math.hypot(a[0]-e[0],a[2]-e[2])<.001)return false;return Math.hypot(e[0]-p[0],e[1]-p[1],e[2]-p[2],a[0]-b[0],a[1]-b[1],a[2]-b[2])>.006;})());";
  const historyAt="const players=new Map(),mixer=createMixer();",historyFrame="const players=new Map(),mixer=createMixer();const editorMatrixHistory={view:null,tracks:new WeakMap(),count:-1};";
  const oldUpdate="function update(q){setListener(q);if(!context)return;",phaseUpdate="function update(q,editorFrame=false){setListener(q);if(!context)return;const viewAge=context.currentTime-lastPanUpdate,frameControls=editorFrame===true&&viewAge>=0&&viewAge<=.045;";
  const oldMatrix="entry.speakers?.update(p,listener);const bucket=",phaseMatrix="if(!frameControls||entry.speakers?.layout?.additive!==true)entry.speakers?.update(p,listener);const bucket=";
  if(audio.split(editorPhase).length!==2||audio.split(historyAt).length!==2||route.split(oldUpdate).length!==2||route.split(oldMatrix).length!==2)
    throw Error('O agendador acústico da Rave mudou.');
  const scheduledRoute=routedFade.replace(oldUpdate,()=>phaseUpdate).replace(oldMatrix,()=>phaseMatrix);
  const acousticRoute=pa+'\n;'+scheduledRoute.replace(line,'if(!root.PVT_RAVE_PA_CAMERA?.connect?.(c,output,c.destination))'+line);
  const listener=transportMix.replace(camera,'setCamera:(eye,look)=>{'+
    'const v=root.PVT_RAVE_VIEW?.state?.(),p=v?.listener;'+
    'if(v&&listenerOverride)boost?.setListener?.(listenerOverride);'+
    'else if(p&&!v.audition&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)){'+
      'listener={x:p.x,y:p.y,z:p.z};boost?.setListener?.(listener);'+
    '}return boost?.setCamera(eye,look);},' ).replace(historyAt,()=>historyFrame).replace(editorPhase,()=>editorTick);
  for(const s of [acousticRoute,listener,mappingAudio,stageCalibration])new (require('node:vm').Script)(s);
  const additive=checked(src,'pvt_additive_routing.js','f9fde7d5f7991794a04c44c3f5bce9a568f39c02d163de4e42ff9a2ff0878ab2');
  const emitter=checked(src,'pvt_emitter_spatial.js','f9b720ebfd987b9580166f59f6021e17e009426edeeee30919fbf2e257a8790f');
  const edit=(body,old,next)=>{if(body.split(old).length!==2)throw Error('Roteamento de reverberação mudou.');return body.replace(old,()=>next);};
  const dryTerm='*terrain.gain;terrainPending=';
  const dryRow='terrainBlocked:terrain.blocked,weight:level';
  const duckEmitter=replaceDucking(replaceDucking(emitter,'let otherDistance=Infinity;if(p.mappingOtherPlaying!==false)for(const s of others)if(s.audioBands.includes(band))otherDistance=Math.min(otherDistance,Math.hypot(q.x-s.x,q.z-s.z,(q.y??1.6)-s.y));','const otherDistances=new Map();if(p.mappingOtherPlaying!==false)for(const s of others)if(s.audioBands.includes(band)){const d=Math.hypot(q.x-s.x,q.z-s.z,(q.y??1.6)-s.y);otherDistances.set(s.stage,Math.min(otherDistances.get(s.stage)??Infinity,d));}'),'dominance=clamp((13-otherDistance)/11)*clamp((d-otherDistance-2)/18)','dominance=(()=>{let max=0;for(const [id,dist] of otherDistances)max=Math.max(max,(p.mappingDuckingWeights?.[id]??1)*clamp((13-dist)/11)*clamp((d-dist-2)/18));return max;})()');
  const emitterHybrid=edit(edit(duckEmitter,dryTerm,';const originalLevel=level*terrain.gain;terrainPending='),dryRow,'terrainBlocked:terrain.blocked,terrainClearLevel:level,weight:originalLevel').replace('guard,cutoff,wet,level,terrainBlocked','guard,cutoff,wet,level:originalLevel,terrainBlocked').replace('weights.set(s.id,level);sum+=level;pressure+=level;cutoffSum+=level*','weights.set(s.id,originalLevel);sum+=originalLevel;pressure+=originalLevel;cutoffSum+=originalLevel*');
  const hybridModel=`const spectralShare={sub:0,mid:.28,high:1},smooth=t=>t*t*(3-2*t);
 function hGain(d){return 10**(.4*smooth(clamp((d-16)/132,0,1)))*(1+.5*smooth(clamp((d-16)/(64.4032518214802-16),0,1)));}
 function hDirect(row,band){const blocked=clamp((row.terrainBlocked||0)*1.25,0,1);return (row.terrainClearLevel??row.level)*(1-.28*blocked)*10**(-.5*blocked*spectralShare[band]);}
 `;
  let additiveHybrid=edit(additive,' function filterMix(cutoff)',hybridModel+' function filterMix(cutoff)');
  additiveHybrid=edit(additiveHybrid,'const wetMono=mono(gain()),wetPan=', 'const stageWetReturn=gain(),wetMono=mono(gain()),wetPan=');
  additiveHybrid=edit(additiveHybrid,'wetPan.connect(n.returnGain);','wetPan.connect(stageWetReturn);stageWetReturn.connect(n.returnGain);');
  additiveHybrid=edit(additiveHybrid,'dryLevel=row.level*sourceLevel','dryLevel=hDirect(row,band)*sourceLevel');
  additiveHybrid=edit(additiveHybrid,'param(wetPan.pan,basePan);','param(wetPan.pan,basePan);param(stageWetReturn.gain,hGain(p.distance||0),false,.065);');
  additiveHybrid=edit(additiveHybrid,'param(auxWetGains[0].gain,Math.cos((auxPan+1)*Math.PI/4));param(auxWetGains[1].gain,Math.sin((auxPan+1)*Math.PI/4));','const auxReturn=hGain(weight?locals.reduce((s,r)=>s+r.level*r.d,0)/weight:0);param(auxWetGains[0].gain,auxReturn*Math.cos((auxPan+1)*Math.PI/4),false,.065);param(auxWetGains[1].gain,auxReturn*Math.sin((auxPan+1)*Math.PI/4),false,.065);');
  for(const s of [emitterHybrid,additiveHybrid])new (require('node:vm').Script)(s);
  const hybridSources={'/adm_pvt_acoustics.js':Buffer.from(stageCalibration),'/pvt_emitter_spatial.js':Buffer.from(emitterHybrid),'/pvt_additive_routing.js':Buffer.from(additiveHybrid)};
  return {hybridSources, acousticRoute:Buffer.from(acousticRoute),listener:Buffer.from(listener),mappingAudio:Buffer.from(mappingAudio)};
}
// Both native and territorial collision indexes use the very same triangle walker.
function scopedStageSources(){
 const edits={
  "pvt_player_25d.js": ["4ed776047b9379786dbf97ffaefe6feee038e9b424c5f594483d4c2a73b870bc",[]],
  "taiscar_characters.js": ["b10960af3b3f4e9807c4520b52c601c07fa425307a70b971f13e6643f5a76dd8",[[" float pulse=.86+.14*sin(effectTime*1.35);vec3 nn=gl_FrontFacing?n:-n;\r\n float wash=exp(-length((worldP.xz-vec2(-20.,-20.))/vec2(54.,25.)));\r\n float second=exp(-length((worldP.xz-vec2(17.,17.))/vec2(24.,24.)));\r\n vec3 uvLight=vec3(.16,.08,.27)+wash*vec3(.39,.10,.54)*pulse+second*vec3(.06,.35,.41);\r\n float bands=pow(.5+.5*sin(worldP.x*.18+worldP.z*.31+effectTime*.38),8.);\r\n if(materialMode<4.5)color=base.rgb*tint*(uvLight+vec3(.20+.18*max(0.,dot(nn,vec3(.3,.8,.4)))))+base.rgb*bands*wash*vec3(.14,.05,.22);\r\n if(materialMode>5.5&&materialMode<6.5){vec2 st=tex-.5;float swirl=sin(length(st)*28.-effectTime*.65+sin(atan(st.y,st.x)*6.+effectTime*.18)*2.);vec3 spectrum=.5+.5*cos(effectTime*.19+worldP.y*.06+localP.x*3.+vec3(0.,2.1,4.2));color=base.rgb*tint*mix(vec3(.5,.18,.95),spectrum,.8)*(1.1+.18*swirl);}\r\n if(materialMode>6.5&&materialMode<7.5)color=base.rgb*tint*(.72+.20*sin(effectTime*.40+tex.x*4.-tex.y*3.));\r\n if(materialMode>7.5&&materialMode<8.5){float mould=.23+.77*max(0.,dot(nn,normalize(vec3(.3,.65,.8))));color=base.rgb*tint*(vec3(.85,.80,.94)*mould+wash*vec3(.13,.06,.18)*pulse);}\r\n"," if(materialMode<4.5||(materialMode>5.5&&materialMode<8.5)){\n  float sky=.65+.35*abs(n.y);\n  color=base.rgb*tint*sky*mix(vec3(.29,.33,.43),vec3(1.3,1.38,1.35),smoothstep(.1,.94,daylight));\n }\n"],["vec3 pvtView(){return normalize(eye-worldP+vec3(.000001));}","${root.PVT_RAVE_LIGHT_CUE.clipGLSL}\nvec3 pvtView(){return normalize(eye-worldP+vec3(.000001));}"],["atten=atten*atten;if(atten<=0.||lc.a<=0.)","atten=atten*atten*raveFaceMask(pvtLightData,id,fixtureColor.a,worldP,lp.xyz);if(atten<=0.||lc.a<=0.)"],["float uvSource=fixtureColor.a;","float uvSource=step(.5,fixtureColor.a);"],["gl.uniform1f(u.surfaceEmission,p.emissive||0)","gl.uniform1f(u.surfaceEmission,key==='pvt_env_mandala_lunar_vela'?0:p.emissive||0)"],["color=pow(max(vec3(0.),ambient+key),vec3(.454545));","if(surfaceLayout>3.5&&mapCapture<.5){float dusk=1.-smoothstep(.10,.65,daylight);ambient*=mix(vec3(1.),vec3(.40,.47,.63),dusk);key*=mix(vec3(1.),vec3(.23,.27,.38),dusk);}\n color=pow(max(vec3(0.),ambient+key),vec3(.454545));"]]],
  // Source pins still apply. Reuse the exact same face mask in native geometry.
  "pvt_show_rig.js": [
    "5949978087afe25535075abbe3a1d3c1fcb39daead2d3e4c05ed046919e54fc1",
    [
      ["viewer&&Math.hypot(viewer.x-f.x,viewer.z-f.z)>160","viewer&&!(stage==='stage1'&&f.kind==='laser'&&/^rig-91(?:0[45]|1[0-6])$/.test(f.id))&&Math.hypot(viewer.x-f.x,viewer.z-f.z)>160"],
      // Use a per-head clock in the scoped Rave overlay. The original editor and the
      // geometric speed stay separate; an off flash skips tracing and impact lights.
      ["function power(f,v,index=0,count=1){const program=f.kind==='light'?v.lightProgram:null,speed=f.kind==='light'&&(!f.lightMode||f.lightMode==='inherit')?50:f.speed,gate=",
       "function power(f,v,index=0,count=1,stage){const blink=f.kind==='laser'&&f.lightMode==='strobe'?root.PVT_RAVE_LIGHT_CUE?.laserProgram?.(stage,f):null,program=f.kind==='light'?v.lightProgram:blink,speed=blink||f.kind==='light'&&(!f.lightMode||f.lightMode==='inherit')?50:f.speed,gate="],
      ["f.kind==='laser'?(v.lasers||0):(f.uv?",
       "f.kind==='laser'?(blink?(v.playing?(v.lasers||(blink.sync==='free'&&!v.ready?blink.peak:0)):0):(v.lasers||0)):(f.uv?"],
      ["p=power(f,v,peers.indexOf(f),peers.length);","p=power(f,v,peers.indexOf(f),peers.length,stage);"],
      ["power(f,v,index,count).toFixed(4)","power(f,v,index,count,stage).toFixed(4)"],
      [
        "if(p>0)for(let i=0;i<3;i++)",
        "if(p>0&&root.PVT_RAVE_LIGHT_CUE?.wash(stage,f,delta,p,rgb(f.color),out))continue;if(p>0)for(let i=0;i<3;i++)"
      ],
      [
        "let surfaceNormal=null;",
        "const contact=root.PVT_RAVE_LIGHT_CUE?.trace(stage,f,start,delta);\nif(contact){if(contact.fade?.[0]===1&&contact.fade[1]===1&&!contact.visualEnd)continue;root.TAISKAR_PVT_LIGHTS?.beam('custom:'+stage+':'+f.id,stage,start,contact.end,color,i,'fan',{power:p,fixtureId:f.id,contact});continue;}\nlet surfaceNormal=null;"
      ]
    ]
  ],
  "taiscar_pvt_lights.js": [
    "172de9adf3a330dbf2c3915056c051926c9ac127764ff2512bfcf90127a175f3",
    [
      [
        "hits.set(key,{stage,start,end,color,style,power,",
        "hits.set(key,{stage,start,end,color,style,power,contact:options?.contact,"
      ],
      [
        "for(const b of hits.values()){const v=",
        "for(const b of hits.values()){\n   if(b.contact){\n     if(b.contact.hit){const radius=b.contact.spotRadius??.86,power=b.power*2.4*(b.contact.spotGain??1);if(radius>0&&power>.001)all.push({position:b.contact.point,radius,color:b.color,power,spot:true,clip:b.contact.plane,surface:b.contact.surface});}\n     continue;\n   }\n   const v="
      ],
      [
        "return l.power*Math.max(...l.color)",
        "return (l.wash?4:l.spot?2:0)+l.power*Math.max(...l.color)"
      ],
      ["data[o+11]=l.uv?255:0;","data[o+11]=l.uv?255:0;root.PVT_RAVE_LIGHT_CUE?.packClip(data,index,l);"],
      [
        "laserImpactLights:hits.size",
        "laserImpactLights:[...hits.values()].filter(b=>!b.contact||b.contact.hit&&(b.contact.spotRadius??.86)>0&&(b.contact.spotGain??1)*b.power*2.4>.001).length"
      ]
    ]
  ]
},results={};
 // The coast mesh uses the native material shader. Match the aerial perspective
 // of the regional canopy only on its distant ground, before VJ and heat maps.
 edits['taiscar_characters.js'][1].push(
   ['uniform float surfaceLayout;', 'uniform float surfaceLayout; uniform float coastalGround;'],
   ["'scarFloorMaterial','astraNight'", "'coastalGround','scarFloorMaterial','astraNight'"],
   ['gl.uniform1f(u.surfaceLayout,surface?.layout||0)',
    "gl.uniform1f(u.coastalGround,key==='pvt_world_bosque_aurora'&&p.texture==='art/pvt-surfaces-v1/worlds/litoral-r27.png'?1:0);gl.uniform1f(u.surfaceLayout,surface?.layout||0)"],
   ['if(vjColor.a>.0001){vec3 mapped',`if(coastalGround>.5&&mapCapture<.5){
     float rangeXZ=length(eye.xz-worldP.xz);
     float aerial=smoothstep(62.,164.,rangeXZ);
     float dayCoast=clamp((daylight-.10)/.84,0.,1.);
     float distant=smoothstep(155.,480.,rangeXZ);
     float slopeLight=.5+.5*dot(normalize(N),normalize(vec3(-.42,.65,.57)));
     vec3 cover=mix(vec3(.019,.049,.062),vec3(.158,.301,.252),dayCoast);
     vec3 haze=mix(vec3(.04,.076,.118),vec3(.62,.745,.83),dayCoast);
     float amount=.765+.105*distant+.065*(slopeLight-.5);
     vec3 ridge=mix(cover*(.72+.4*slopeLight),haze,amount);
     color=mix(color,ridge,aerial*(.958+.027*distant));
   }if(vjColor.a>.0001){vec3 mapped`]
 );
 edits["taiscar_characters.js"][1].push(["const m=await asset(key);","const raw=await asset(key),m=root.PVT_RAVE_WORKSHOP?.sideAccess?.fit(key,raw)||raw;"]);
 for(const [name,[pin,hunks]] of Object.entries(edits)){
   let source=fs.readFileSync(path.join(PVT_ROOT,'src',name),'utf8');
   if(crypto.createHash('sha256').update(source).digest('hex')!==pin)throw Error('Revisar iluminação '+name);
   for(const [from,to] of hunks){
     if(source.split(from).length!==2)throw Error('Integração divergente '+name);
     source=source.replace(from,()=>to);
   }
   if(name==='taiscar_characters.js')source=require('./rave-optics.cjs').surfaces(require('./rave-lighting.cjs').surfaces(source));
   if(name==='pvt_player_25d.js')source=require('./rave-lighting.cjs').hero(source);
   new (require('node:vm').Script)(source,{filename:name});
   results['/'+name]=Buffer.from(source);
 }
 return results;
}
function scopedWalkableSource(){
  const bytes=fs.readFileSync(path.join(PVT_ROOT,'src','pvt_walkable.js'));
  if(crypto.createHash('sha256').update(bytes).digest('hex')!=='6094987bdf6e0617888179adc64d07349f54ae8818e2443bcb308527ddab5a47')throw Error('O índice nativo de colisão mudou.');
  let source=bytes.toString('utf8');
  const adapt=[["const sig=stamp(o),cached=boundCache.get(o);","const src=sources.get(o.key),sig=stamp(o)+(src?.raveSideStairs?':side':''),cached=boundCache.get(o);"],["const b=o.bounds||sources.get(o.key)?.bounds;","const b=(src?.raveSideStairs?src.bounds:null)||o.bounds||src?.bounds;"],["stats:()=>({sources","hasRaveSideStairs:key=>!!sources.get(key)?.raveSideStairs,stats:()=>({sources"],[" function cameraHit(o,eye,look){"," function cameraSurface(o,eye,look){"],["if(distance<.05)return 1;","if(distance<.05)return null;"],["if(look[k]<b[0][k]||look[k]>b[1][k])return 1;","if(look[k]<b[0][k]||look[k]>b[1][k])return null;"],["if(lo>hi)return 1;","if(lo>hi)return null;"],["  let first=1;","  let first=1,normal=null;"],["   if(inside)first=p;","   if(inside){first=p;normal=den>0?n.map(v=>-v):n.slice();}"],["  return first;","  return normal?{fraction:first,normal}:null;"],["{register,cameraHit,clear,support","{register,cameraHit(o,eye,look){return cameraSurface(o,eye,look)?.fraction??(sources.has(o.key)&&(o.bounds||sources.get(o.key)?.bounds)?1:null);},cameraSurface,clear,support"]];
  for(const [a,b] of adapt){if(source.split(a).length!==2)throw Error('Rever traçado de face: '+a);source=source.replace(a,()=>b);}
  const init=source.slice(source.indexOf('(function(root)'),source.lastIndexOf(')(globalThis);')+1);
  const local='(function(install){install(globalThis);globalThis.PVT_RAVE_WALK_INDEX=rows=>{'+
    'const ctx={TAISKAR_PVT_DATA:{instances:rows},PVT_TRANSFORM:globalThis.PVT_TRANSFORM};install(ctx);'+
    'for(const r of rows)ctx.PVT_WALKABLE.register(r.key,r.asset);return ctx.PVT_WALKABLE;};})('+init+');';
  new (require('node:vm').Script)(local,{filename:'pvt_walkable.js:standard'});
  return Buffer.from(local);
}
function scopedRaveAura(){
  let text=fs.readFileSync(path.join(PVT_ROOT,'src','taiscar_pvt_sonic.js'),'utf8');
  if(crypto.createHash('sha256').update(text).digest('hex')!=="a3bb387cfa9761df9aa9453329ca13282856d1b501217a2bfff945737fc90971")throw Error('Rever revisão visual do Sonic.');
   for(const [mark,next] of [
     ["right=p.kind===1||p.kind===4?(main?[0,0,1]:[1,0,0]):[dz/n,0,-dx/n],up=[0,1,0]","right=p.kind===1&&s.right?s.right:p.kind===1||p.kind===4?(main?[0,0,1]:[1,0,0]):[dz/n,0,-dx/n],up=p.kind===1&&s.up?s.up:[0,1,0]"],
     ["return[x+right[0]*rx,y+ry,z+right[2]*rx];","return[x+right[0]*rx+up[0]*ry,y+right[1]*rx+up[1]*ry,z+right[2]*rx+up[2]*ry];"]
   ]){
     if(text.split(mark).length!==2)throw Error('Rever a orientação visual da aura do PA.');
     text=text.replace(mark,()=>next);
   }
  for(const [mark,next] of [["[[.035,1],[.16,.24]]","beam.contact?[[.056,1],[.115,.16]]:[[.035,1],[.16,.24]]"],["beamCore*.32","beamCore*.62"],["auras=[];for(const s of systems.values())if(s.audible","auras=[],paFind=root.RAVE_PA_BATCH?.()||root.RAVE_PA_LOOKUP;for(const s of systems.values())if(s.audible"],["if(source.auraAvailable===false)continue;","if(source.auraAvailable===false)continue;const paLook=paFind?.(s.id,source.cabinet);if(paLook===null)continue;"],["auras.push({stage:s.id,source:","auras.push({stage:s.id,paLook,source:"],["begin=stage=>{if(currentRange?.stage!==stage){currentRange={stage,start:values.length/9}","begin=(stage,paLook)=>{if(currentRange?.stage!==stage||currentRange?.paLook!==paLook){currentRange={stage,paLook,start:values.length/9}"],["order.indexOf(a.stage)-order.indexOf(b.stage)","order.indexOf(a.stage)-order.indexOf(b.stage)||(a.paLook?.index??0)-(b.paLook?.index??0)"],["begin(p.stage);","begin(p.stage,p.paLook);"],["alpha=p.power*(p.kind===5?","alpha=p.power*(p.paLook?.intensity??1)*(p.kind===5?"],["const config=f.aura;","const config=range.paLook?.aura??f.aura;"]]){
    if(text.split(mark).length!==2)throw Error('Rever o adaptador visual do PA.');
    text=text.replace(mark,()=>next);
  }
  // Reuse the beam strip's second UV; no extra vertices or render pass.
  for(const [mark,next] of [["const a=beam.start,b=beam.end,d=b.map","const a=beam.start,b=beam.contact?.visualEnd??beam.end,fade=beam.contact?.fade||[0,0],d=b.map"],["k===0||k===3?0:1,k<2?0:1,beam.color","k===0||k===3?0:1,fade[k<2?0:1],beam.color"],["beamCore*.62","beamCore*.62*(1.-smoothstep(0.,1.,tex.y))"]]){
    if(text.split(mark).length!==2)throw Error('Rever o adaptador de alcance dos lasers.');
    text=text.replace(mark,()=>next);
  }
  return Buffer.from(require('./rave-particles.cjs').sonic(text));
}
function readRuntime() {
  const scripts=new Map(MODULES.map(name=>[name,fs.readFileSync(path.join(GAME_ROOT,'native',name))]));
  for(const [n,b] of scripts)new (require('node:vm').Script)(b.toString('utf8'),{filename:n});
  return {scripts,stageSources:scopedStageSources(),aura:scopedRaveAura(),...scopedMusic(),walk:scopedWalkableSource(),maps:isolatedMapsSource(),app:scopedCameraSource(),crowd:scopedCrowdSource(),npcCatalog:scopedNpcCatalogSource()};
}
readyCheck();
const raveBrand=fs.readFileSync(path.join(GAME_ROOT,'native','taiskar-scar-lockup.svg'));
const raveEntryTitle=fs.readFileSync(path.join(GAME_ROOT,'native','taiskar-pvt-simulator-tycoon.svg'));
const raveEntryPublisher=fs.readFileSync(path.join(GAME_ROOT,'native','scar-corp-entry.svg'));
let RAVE_BYTES=readRuntime();
const injected = MODULES.filter(name=>name!==EARLY_WORLD).map(name => '<script src="/__rave/' + name + '"></script>').join('');
const inner = require(path.join(PVT_ROOT, 'tools', 'server.cjs')).createServer({ libraryRoot: GAME_ROOT });

const server = http.createServer(async (req, res) => {
  if(desktopTicket){
    const ticket=Buffer.from(typeof req.headers['x-scar-desktop']==='string'?req.headers['x-scar-desktop']:'');
    if(req.headers.host!=='127.0.0.1:'+DESKTOP_PORT||ticket.length!==desktopTicket.length||!crypto.timingSafeEqual(ticket,desktopTicket))
      return send(res,403,'Abra pelo aplicativo Windows de Taiskar PVT.','text/plain; charset=utf-8',req.method==='HEAD');
  }
  lastSeen = Date.now();
  let url;
  try { url = new URL(req.url, ROOT); }
  catch { return send(res, 400, 'URL invalida.', 'text/plain; charset=utf-8'); }
  const head = req.method === 'HEAD';
  if (req.method !== 'GET' && !head) return json(res, 405, { error: 'Somente leitura.' });

  if (url.pathname === '/favicon.ico') return send(res, 204, '', 'image/x-icon', head);
  if (url.pathname === '/__rave/health') {
    try {
      readyCheck();
      return json(res, 200, { app: 'taiskar-pvt-rave', ready: true, map: MAP_ID, port: PORT, revision: RAVE_REVISION }, head);
    } catch (e) {
      return json(res, 503, { app: 'taiskar-pvt-rave', ready: false, error: e.message }, head);
    }
  }
  if (url.pathname === '/__rave/heartbeat') return json(res, 200, { ok: true, app: 'taiskar-pvt-rave' }, head);
  if (url.pathname==='/__rave/taiskar-scar-lockup.svg') return send(res,200,raveBrand,'image/svg+xml; charset=utf-8',head);
  if (url.pathname==='/__rave/taiskar-pvt-simulator-tycoon.svg') return send(res,200,raveEntryTitle,'image/svg+xml; charset=utf-8',head);
  if (url.pathname==='/__rave/scar-corp-entry.svg') return send(res,200,raveEntryPublisher,'image/svg+xml; charset=utf-8',head);

  if (url.pathname === '/adm_pvt_acoustic_route.js') return send(res, 200, RAVE_BYTES.acousticRoute, 'text/javascript; charset=utf-8', head);
  if (url.pathname === '/taiscar_pvt_audio.js') return send(res, 200, RAVE_BYTES.listener, 'text/javascript; charset=utf-8', head);
  if (url.pathname === '/pvt_mapping_audio.js') return send(res, 200, RAVE_BYTES.mappingAudio, 'text/javascript; charset=utf-8', head);
  if (Object.hasOwn(RAVE_BYTES.stageSources,url.pathname)) return send(res,200,RAVE_BYTES.stageSources[url.pathname],'text/javascript; charset=utf-8',head);
  if (Object.hasOwn(RAVE_BYTES.hybridSources,url.pathname)) return send(res,200,RAVE_BYTES.hybridSources[url.pathname],'text/javascript; charset=utf-8',head);
  if (url.pathname === '/pvt_app.js') return send(res, 200, RAVE_BYTES.app, 'text/javascript; charset=utf-8', head);
  if (url.pathname === '/taiscar_pvt_sonic.js') return send(res,200,RAVE_BYTES.aura,'text/javascript; charset=utf-8',head);
  if (url.pathname === '/pvt_npc_catalog_data.js') return send(res, 200, RAVE_BYTES.npcCatalog, 'text/javascript; charset=utf-8', head);
  if (url.pathname === '/pvt_crowd.js') return send(res, 200, RAVE_BYTES.crowd, 'text/javascript; charset=utf-8', head);
  if (url.pathname === '/pvt_walkable.js') return send(res,200,RAVE_BYTES.walk,'text/javascript; charset=utf-8',head);
  if (url.pathname === '/pvt_maps.js') return send(res, 200, RAVE_BYTES.maps, 'text/javascript; charset=utf-8', head);
  if (url.pathname === '/pvt_starter_terrain.js') return send(res,200,coastline.index,'text/javascript; charset=utf-8',head);
  if (url.pathname === '/worlds/bosque-aurora.terrain.json') return send(res,200,coastline.model(),'application/json',head);
  if(url.pathname==='/__rave-story/scar-dialogo.png'||url.pathname==='/__rave-story/scar-dialogo-repouso.png'){
    try {
      const bytes=await fs.promises.readFile(path.join(GAME_ROOT,'Cutscenes',path.basename(url.pathname)));
      return send(res,200,bytes,'image/png',head);
    } catch {
      return send(res,404,'','text/plain',head);
    }
  }
  if(townAssets.has(url.pathname))return send(res,200,townAssets.get(url.pathname),'image/png',head);
  if (surfaces.has(url.pathname)) return send(res,200,surfaces.get(url.pathname),'image/png',head);
  if (url.pathname === '/art/worlds/catalog/bosque-aurora-map.jpg'||url.pathname === '/art/pvt-surfaces-v1/worlds/bosque-aurora.png')
    return send(res,200,surfaces.get('/art/pvt-surfaces-v1/worlds/litoral-r27.png'),'image/png',head);
  if(url.pathname.startsWith('/__rave/foley/')){
    const id=/^\/__rave\/foley\/([a-z0-9]+)\.wav$/.exec(url.pathname)?.[1];
    if(!id||!Object.hasOwn(FOLEY,id))return send(res,404,'','text/plain',head);
    try{
      const data=await fs.promises.readFile(path.join(GAME_ROOT,'Advanced Game Sounds',FOLEY[id]));
      return send(res,200,data,'audio/wav',head);
    }catch{return send(res,404,'','text/plain',head);}
  }
  const name = url.pathname.startsWith('/__rave/') ? path.basename(url.pathname) : '';
  if (MODULES.includes(name) && url.pathname === '/__rave/' + name) {
    try {
      const body = RAVE_BYTES.scripts.get(name);
      return send(res, 200, body, 'text/javascript; charset=utf-8', head);
    } catch {
      return send(res, 404, 'Componente nativo indisponivel.', 'text/plain; charset=utf-8');
    }
  }

  if (url.pathname === '/__pvt/maps' && !head) {
    try {
      const m = mapData();
      return json(res, 200, {
        token: 'rave-read-only',
        maps: STANDARD.rows.filter(row=>!STANDARD.isSuspended(row.mapId)).map(row=>({id:row.mapId,name:row.name,template:row.templateId,updatedAt:m.updatedAt||null})),
        warnings: []
      });
    } catch (e) { return json(res, 503, { error: e.message }); }
  }
  const selected=STANDARD.rows.find(row=>url.pathname==='/__pvt/maps/'+row.mapId);
  if (selected) {
    if(STANDARD.isSuspended(selected.mapId))return json(res,403,{error:'Este mapa está temporariamente suspenso.'},head);
    try {
      const m = mapData(selected.mapId);
      return json(res, 200, m, head);
    } catch (e) { return json(res, 503, { error: e.message }, head); }
  }
  // This mode has no uploaded assets or shared music library. It never creates their folders.
  if (url.pathname === '/__pvt/assets') return json(res, 200, { token: 'rave-read-only', entries: [], warnings: [] }, head);
  if (url.pathname === '/__pvt/library') return json(res, 200, { token: 'rave-read-only', tracks: [], folder: 'local-only', revision: 1 }, head);
  if (url.pathname.startsWith('/__pvt/')) return json(res, 403, { error: 'Endpoint isolado neste modo.' }, head);
  if (url.pathname === '/adm.html') {
    try {
      const query=url.searchParams,region=STANDARD.byId(query.get('map'));
      if(region&&STANDARD.isSuspended(region.mapId))return send(res,403,'Este mapa está temporariamente suspenso. Sua partida foi preservada.','text/plain; charset=utf-8',head);
      if(query.has('map')&&(!region||query.getAll('map').length!==1||query.getAll('template').length!==1||
         query.get('template')!==region.templateId||region.entry&&(!/^rave:[a-f0-9]{16}$/.test(query.get('raveSlot')||'')||
           query.getAll('raveSlot').length!==1||query.has('menu')||query.has('recuperar')||query.has('festivalRun')||
           query.getAll('mode').length>1||!['','rave'].includes(query.get('mode')||''))))
         return send(res,400,'Abra a campanha pelo menu de partidas.','text/plain; charset=utf-8',head);
      readyCheck();
      if(PORT===18782)RAVE_BYTES=readRuntime();
      const htmlPath = path.join(PVT_ROOT, 'src', 'adm.html');
      let html = await fs.promises.readFile(htmlPath, 'utf8');
      const script = '<script src="pvt_app.js"></script>';
      if (!html.includes(script)) return send(res, 500, 'Não foi possível abrir o jogo. Reabra o aplicativo e tente novamente.', 'text/plain; charset=utf-8');
      const beforeMaps='<script src="pvt_maps.js"></script>';
      if(html.split(beforeMaps).length!==2)throw Error('Ordem do carregador de mapas inválida.');
      html=html.replace(beforeMaps,()=>'<script src="/__rave/'+EARLY_WORLD+'"></script>'+beforeMaps);
      html = html.replace(script, () => injected + (region?.entry?'':backdropBootstrap(readBackdrop())) + script);
      html=html.replace('<head>',()=>'<head>'+RAVE_LOAD_PRELOAD);
      if(!/<body\b[^>]*>/.test(html))throw Error('Estrutura de abertura nativa não encontrada.');
      html=html.replace(/<body\b[^>]*>/,tag=>tag+RAVE_LOAD_DOM+'<script>('+bindRaveLoad.toString()+')();</script>');
      html = html.replace('</head>', '<style id="rave-boot">#tools,.brand,.topbar,.key-help,.actions,#interaction,#pvt-music-bars,.pvt-music-bar,dialog.pvt-boost-dialog,dialog.pvt-library-dialog{display:none!important}body{background:#090f18}#pvt-status{font:14px system-ui;color:#efd5ae}'+RAVE_LOAD_CSS+'</style><link rel="icon" href="data:,"></head>');
      html = html.replace(/<title[^>]*>[^<]*<\/title>/i, '<title>Taiskar PVT Simulator · SCAR</title>');
      html = html.replace(/<script type="module" src="\/mixer-next\/host\.js\?v=single-1"><\/script>/g, '');
      return send(res, 200, html, 'text/html; charset=utf-8', head);
    } catch (e) { return send(res, 503, 'Não foi possível abrir o jogo: ' + e.message, 'text/plain; charset=utf-8'); }
  }
  // Delegate native engine/source GET requests only. The stock server never listens itself.
  inner.emit('request', req, res);
});

function nativeDesktop(token){
  if(desktopClaimed||server.listening)throw Error('Servidor desktop já reservado.');
  if(typeof token!=='string'||!/^[0-9a-f]{48}$/.test(token))throw Error('Identificador desktop inválido.');
  desktopTicket=Buffer.from(token);desktopClaimed=true;PORT=DESKTOP_PORT;ROOT=
    'http://127.0.0.1:'+DESKTOP_PORT;
  return {server,port:PORT,origin:ROOT};
}
module.exports=Object.freeze({nativeDesktop});

if(require.main===module){
if(PORT===DESKTOP_PORT)throw Error('Porta reservada ao aplicativo Windows de Taiskar PVT.');
server.on('error', error => {
  console.error('PVT_RAVE_ERROR', error.message);
  process.exitCode = 1;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('PVT_RAVE_READY ' + ROOT + '/adm.html?map=' + MAP_ID + '&template=bosque-aurora');
});
const idle = setInterval(() => {
  if (Date.now() - lastSeen > 180000) {
    clearInterval(idle);
    server.close(() => process.exit(0));
  }
}, 30000);
idle.unref();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
