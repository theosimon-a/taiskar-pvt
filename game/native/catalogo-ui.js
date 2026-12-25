/* Taiskar PVT · bancada compartilhada. Sem dependências, catálogo ou persistência próprios. */
(function(root){
 'use strict';
 const C=root.PVT_RAVE_CATALOG,W=root.PVT_RAVE_WORKSHOP,R=root.PVT_RAVE_REPUTATION;
 const N=root.PVT_RAVE_NIGHTS;
 const kw=n=>(n/1000).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:2})+' kW';
 const num=n=>n.toLocaleString('pt-BR');
 const brl=n=>n===Infinity?'\u221e':'R$ '+num(n);
 const folded=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const css=`
 #pvt-rave-ui #rave-panel[data-workbench]{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);
  width:min(61rem,calc(100vw - 2rem));height:min(46.5rem,calc(100dvh - 2rem));max-height:calc(100dvh - 2rem);
  padding:0!important;background:#121618;border:1px solid #837258;border-radius:10px;
  box-shadow:0 18px 90px #000c,0 0 0 100vmax #03070872;overflow:hidden;color:#f6efe3}
 #pvt-rave-ui #rave-panel[data-workbench]::before{display:none}
 #rave-panel[data-workbench] #rave-scroll{display:flex;flex:1;min-height:0;overflow:hidden;padding:0;margin:0}
 #rave-panel[data-workbench] #rave-scroll>.cap,#rave-panel[data-workbench] #rave-note{display:none!important}
 #rave-panel[data-workbench] #rave-station,#rave-panel[data-workbench] #rave-equipment,#rave-panel[data-workbench] #rave-stage{
  display:flex;flex:1;min-height:0;min-width:0}
 #pvt-rave-ui #rave-panel[data-workbench][data-placing]{inset:auto auto 1rem 50%;transform:translateX(-50%);
    width:min(44rem,calc(100vw - 1rem));height:auto;max-height:min(45dvh,22rem);box-shadow:0 13px 45px #000c}
 #rave-panel[data-workbench][data-placing] #rave-scroll{overflow:auto;max-height:44dvh}
 #pvt-rave-ui #rave-catalog-workbench{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;text-shadow:none;
   --wb-line:#3b423e;--wb-card:#1c2424;--wb-ink:#f6efe3;--wb-muted:#c1cac4;--wb-gold:#f1ce8d;
   --wb-green:#99e6b6;--wb-violet:#dac2ff;--wb-warn:#ffc69e;
   font:normal .875rem/1.4 "Segoe UI",system-ui,sans-serif}
 #pvt-rave-ui #rave-catalog-workbench :is(button,select,input){min-height:2.5rem;
   font:inherit;color:var(--wb-ink);background:#212929;border:1px solid #57645d;border-radius:5px;
   margin:0;padding:.45rem .68rem;pointer-events:auto;min-width:0;max-width:100%;letter-spacing:0;text-align:left;
   text-shadow:none;box-shadow:none;transition:background-color 120ms,border-color 120ms}
 #pvt-rave-ui #rave-catalog-workbench button:hover:enabled{background:#2a3833;border-color:#aaad90;color:#fff8e6}
 #pvt-rave-ui #rave-catalog-workbench :is(button,select,input):focus-visible{outline:2px solid #fff0bb;outline-offset:2px}
 #pvt-rave-ui #rave-catalog-workbench button:disabled{background:#1a1f20;color:#aeb8b2;cursor:not-allowed}
 #pvt-rave-ui #rave-catalog-workbench :is(h2,h3,h4,p,figure,dl,dd){margin:0}
 #pvt-rave-ui #rave-catalog-workbench h2{font:600 clamp(1.25rem,2.8vw,1.8rem)/1.12 "Bahnschrift","Segoe UI",system-ui;
    letter-spacing:-.012em;color:var(--wb-ink)}
 #pvt-rave-ui #rave-catalog-workbench h3{font:600 1.1125rem/1.19 "Bahnschrift","Segoe UI",system-ui;color:var(--wb-ink)}
 #pvt-rave-ui #rave-catalog-workbench h4{font:600 .89rem/1.25 "Segoe UI",system-ui;color:var(--wb-ink)}
 #rave-catalog-workbench .wb-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;
   gap:.55rem .9rem;padding:1rem 1.125rem .88rem;border-bottom:1px solid var(--wb-line);
   background:linear-gradient(105deg,#28322c,#192322 63%,#20232a)}
 #rave-catalog-workbench .wb-brand{display:flex;flex-direction:column;gap:.22rem;min-width:9rem}
 #rave-catalog-workbench .wb-kicker{color:var(--wb-gold);text-transform:uppercase;letter-spacing:.16em;font-size:.68rem;font-weight:700}
 #rave-catalog-workbench .wb-wallet{display:flex;flex-wrap:wrap;gap:.3rem .9rem;align-items:center;margin-left:auto}
 #rave-catalog-workbench .wb-money{color:var(--wb-green);font-weight:650}
 #rave-catalog-workbench .wb-rep{color:var(--wb-violet);font-weight:650}
 #rave-catalog-workbench .wb-muted{color:var(--wb-muted)}
 #rave-catalog-workbench .wb-warn{color:var(--wb-warn)}
 #pvt-rave-ui #rave-catalog-workbench .wb-close{border-color:#777762;background:#202725;font-size:.8125rem}
 #rave-catalog-workbench .wb-nav{display:flex;flex-wrap:wrap;gap:.18rem .55rem;background:#151c1c;padding:0 1rem;border-bottom:1px solid var(--wb-line)}
 #pvt-rave-ui #rave-catalog-workbench .wb-nav button{border:0;border-bottom:3px solid transparent;border-radius:0;
   padding:.62rem .7rem .49rem;background:transparent;color:#cbd6d0;font-weight:600}
 #pvt-rave-ui #rave-catalog-workbench .wb-nav button[aria-selected=true]{color:var(--wb-gold);border-bottom-color:var(--wb-gold);
   background:#2b2922}
 #rave-catalog-workbench .wb-pane{min-height:0;min-width:0;flex:1;overflow:auto;padding:.85rem 1rem;
   overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#85927f #192020}
 #rave-catalog-workbench .wb-store{display:flex;flex-direction:column;gap:.65rem;overflow:hidden}
 #rave-catalog-workbench .wb-filters{display:flex;flex-wrap:wrap;align-items:flex-end;gap:.55rem .7rem}
 #rave-catalog-workbench label{display:grid;gap:.23rem;color:#c8d0c9;font-size:.78rem;font-weight:600}
 #rave-catalog-workbench .wb-search{flex:2 1 11rem;min-width:9rem}
 #rave-catalog-workbench .wb-category{flex:1 1 8.5rem;min-width:8rem}
 #rave-catalog-workbench .wb-found{display:flex;align-items:center;gap:.35rem .6rem;min-height:1.35rem;font-size:.78rem;color:var(--wb-muted);flex-wrap:wrap}
 #rave-catalog-workbench .wb-found>span:first-child{margin-right:auto}
 #pvt-rave-ui #rave-catalog-workbench .wb-found button{font-size:.76rem;min-height:1.8rem;padding:.2rem .48rem}
 #rave-catalog-workbench .wb-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:.5rem 1rem;
    align-items:stretch;flex:1;min-height:0}
 #rave-catalog-workbench .wb-layout[data-detail]{grid-template-columns:minmax(0,1fr) minmax(14.1rem,32%)}
 #rave-catalog-workbench .wb-results,#rave-catalog-workbench .wb-detail{min-height:0;min-width:0;overflow:auto;
   overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#85927f #192020}
 #rave-catalog-workbench .wb-results{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,10rem),1fr));grid-auto-rows:max-content;
    gap:.62rem;align-content:start;padding:.25rem .24rem .4rem}
 #pvt-rave-ui #rave-catalog-workbench .wb-card{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:0;min-height:11rem;
    overflow:hidden;border:1px solid var(--wb-line);background:var(--wb-card);border-radius:6px}
 #pvt-rave-ui #rave-catalog-workbench .wb-card[aria-expanded=true]{border-color:var(--wb-gold);box-shadow:inset 0 0 0 1px var(--wb-gold)}
 #rave-catalog-workbench .wb-image{display:grid;place-items:center;position:relative;min-width:0;overflow:hidden;
    height:6.35rem;flex-shrink:0;background:radial-gradient(ellipse at 50% 72%,#303c35,#182020 74%);
    color:#c7d4c6;font-size:.72rem;text-align:center}
 #rave-catalog-workbench .wb-image img{display:block;width:100%;height:100%;position:absolute;inset:0;object-fit:contain}
 #rave-catalog-workbench .wb-image[data-native]{background:#15191a}
 #rave-catalog-workbench .wb-image[data-native] img{filter:brightness(1.15)}
 #rave-catalog-workbench .wb-card-copy{display:flex;flex-direction:column;gap:.24rem;padding:.5rem .55rem .57rem;
    flex:1;min-height:auto;border-top:1px solid #393f39}
 #rave-catalog-workbench .wb-card-name{font-weight:700;font-size:.875rem;line-height:1.15;overflow-wrap:anywhere}
 #rave-catalog-workbench .wb-card-type,#rave-catalog-workbench .wb-card-status{font-size:.735rem;line-height:1.22}
 #rave-catalog-workbench .wb-card-type{color:var(--wb-muted)}
 #rave-catalog-workbench .wb-tags{display:flex;flex-wrap:wrap;align-items:baseline;gap:.08rem .45rem;font-size:.74rem;margin-top:.2rem}
 #rave-catalog-workbench .wb-card-status{display:block;font-weight:600;margin-top:auto;padding-top:.2rem;color:#d1dcd3}
 #rave-catalog-workbench .wb-card-status[data-tone=ok]{color:var(--wb-green)}
 #rave-catalog-workbench .wb-card-status[data-tone=warn]{color:var(--wb-warn)}
 #rave-catalog-workbench .wb-detail{display:flex;flex-direction:column;gap:.58rem;background:#1a2222;border:1px solid var(--wb-line);
    padding:.68rem .75rem .8rem;border-radius:6px;overflow:hidden}
 #rave-catalog-workbench .wb-detail-body,#rave-catalog-workbench .wb-detail .wb-compare{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
 #pvt-rave-ui #rave-catalog-workbench .wb-actions select{width:auto}
 #rave-catalog-workbench .wb-detail .wb-image{height:7rem;border-radius:4px;border:1px solid #434b43;flex-shrink:0}
 #rave-catalog-workbench .wb-detail .wb-compare .wb-image{height:4.65rem}
 #rave-catalog-workbench .wb-detail .wb-title,.wb-heading,.wb-unitline{display:flex;align-items:baseline;justify-content:space-between;gap:.55rem;flex-wrap:wrap}
 #pvt-rave-ui #rave-catalog-workbench .wb-detail-close{min-height:1.75rem;font-size:.74rem;padding:.2rem .48rem}
 #rave-catalog-workbench .wb-specs{font-size:.79rem;color:var(--wb-muted);border-block:1px solid var(--wb-line);padding:.45rem 0}
 #rave-catalog-workbench .wb-specs>div{display:flex;justify-content:space-between;gap:.55rem;padding:.1rem 0}
 #rave-catalog-workbench .wb-specs dd{text-align:right;color:var(--wb-ink);overflow-wrap:anywhere}
 #rave-catalog-workbench .wb-actions,.wb-pills{display:flex;gap:.35rem;flex-wrap:wrap;align-items:center}
 #rave-catalog-workbench .wb-why{color:var(--wb-warn);font-size:.805rem}
 #rave-catalog-workbench .wb-why:empty,#rave-catalog-workbench .wb-toast:empty{display:none}
 #rave-catalog-workbench .wb-rule{color:var(--wb-muted);font-size:.785rem}
 #rave-catalog-workbench .wb-rule:empty{display:none}
 #pvt-rave-ui #rave-catalog-workbench .wb-main{font-weight:700;color:#182015;background:#dacc9f;border-color:#f0dfa6}
 #pvt-rave-ui #rave-catalog-workbench .wb-main:hover:enabled{color:#151c10;background:#f8e8b5}
 #pvt-rave-ui #rave-catalog-workbench .wb-main:disabled{color:#b8c1b9;background:#242c29;border-color:#596259}
 #rave-catalog-workbench .wb-struct{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13.5rem),1fr));gap:.7rem}
 #rave-catalog-workbench .wb-group{display:grid;align-content:start;gap:.45rem;padding:.72rem;background:#1a2222;
    border:1px solid var(--wb-line);border-radius:6px}
 #rave-catalog-workbench .wb-group h3{padding-bottom:.24rem;border-bottom:1px solid var(--wb-line)}
 #rave-catalog-workbench .wb-empty{font-size:.89rem;color:var(--wb-muted);padding:.6rem 0}
 #rave-catalog-workbench .wb-unitline{font-size:.81rem;align-items:center}
 #rave-catalog-workbench .wb-unitline span{max-width:100%;overflow-wrap:anywhere}
 #pvt-rave-ui #rave-catalog-workbench .wb-unitline button{font-size:.76rem;min-height:1.85rem;padding:.2rem .45rem}
 #rave-catalog-workbench .wb-flow{display:grid;gap:.52rem}
 #rave-catalog-workbench .wb-mount-grid,.wb-compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:.6rem}
 #rave-catalog-workbench .wb-compare{grid-template-columns:repeat(2,minmax(0,1fr))}
 #rave-catalog-workbench .wb-compare article{display:grid;align-content:start;gap:.28rem;font-size:.75rem;overflow-wrap:anywhere;min-width:0}
 #rave-catalog-workbench progress{width:100%;height:.48rem;accent-color:#9acbad}
 #rave-catalog-workbench progress[data-hot]{accent-color:#ffc69e}
 #rave-catalog-workbench .wb-toast{padding:.45rem 1rem;border-top:1px solid var(--wb-line);color:var(--wb-gold);background:#27261e}
 #rave-catalog-workbench .wb-foot{display:flex;align-items:baseline;justify-content:space-between;gap:.2rem .8rem;flex-wrap:wrap;
    padding:.42rem 1rem;border-top:1px solid var(--wb-line);color:#c1cac4;font-size:.74rem}
 #rave-catalog-workbench .wb-placing{display:grid;gap:.5rem;padding:.65rem .9rem}
 #rave-catalog-workbench .wb-legacy{display:grid;gap:.45rem;justify-items:start}
 #rave-catalog-workbench .wb-legacy #rave-show-base{width:100%}
 #rave-catalog-workbench .wb-legacy [data-wb-store-only]{display:none!important}
 #rave-catalog-workbench .wb-legacy .action{margin:.3rem 0}
 #pvt-rave-ui #rave-catalog-workbench .wb-pills button[aria-pressed=true]{background:#39372a;color:var(--wb-gold);border-color:#b6aa79}
 #rave-catalog-generator{display:grid;gap:7px;margin:12px 0;border:1px solid #775c43;padding:9px;background:#171722}
 #rave-catalog-generator .r8-toolbar{display:flex;flex-wrap:wrap;gap:5px}
 #rave-catalog-generator button{padding:6px!important;background:#22223a!important;color:#f3e5d0!important;border:1px solid #6b6170!important;border-radius:5px!important}
 #rave-panel[data-wb-placement=legacy] #rave-catalog-workbench .wb-legacy>:not(#rave-align){display:none!important}
 #rave-panel[data-wb-placement=legacy] #rave-catalog-workbench .wb-pane{padding-block:.35rem}
 #rave-panel[data-placing] #rave-catalog-workbench .wb-head{padding-block:.45rem}
 #rave-catalog-workbench .wb-pane#rave-cat-pane-mount{display:grid;align-content:start;gap:.7rem}
 #rave-catalog-workbench .wb-specs dd.wb-money{color:var(--wb-green)}
 #rave-catalog-workbench .wb-specs dd.wb-rep{color:var(--wb-violet)}

 #rave-catalog-workbench .wb-spatial-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(15rem,30%);align-items:start;gap:.7rem}
 #rave-catalog-workbench .wb-spatial-split.wb-no-visual{grid-template-columns:minmax(0,1fr)}
 #rave-catalog-workbench .wb-spatial-side{display:grid;align-content:start;gap:.55rem;min-width:0}
 #rave-catalog-workbench .wb-transform{gap:.49rem}
 #rave-catalog-workbench .wb-coords{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.42rem}
 #rave-catalog-workbench .wb-coordinate{display:grid;gap:.2rem;min-width:0}
 #rave-catalog-workbench .wb-axis-controls{display:grid;grid-template-columns:1.35rem minmax(0,1fr) 1.35rem;gap:.12rem;align-items:stretch}
 #pvt-rave-ui #rave-catalog-workbench .wb-axis-controls :is(input,button){min-width:0;min-height:2rem;padding:.22rem .16rem;text-align:center;width:100%}
 #pvt-rave-ui #rave-catalog-workbench .wb-axis-controls input{appearance:textfield;letter-spacing:0}
 #pvt-rave-ui #rave-catalog-workbench .wb-axis-controls input::-webkit-inner-spin-button{appearance:none}
 #pvt-rave-ui #rave-catalog-workbench .wb-mirror-check{display:flex;gap:.45rem;align-items:center;color:#dfc5f8;font-weight:650}
 #pvt-rave-ui #rave-catalog-workbench .wb-mirror-check input{appearance:auto;accent-color:#d6b0f0;min-height:1.25rem;width:1.25rem}
 #rave-catalog-workbench .wb-project-pieces{display:grid;gap:.22rem}
 #rave-catalog-workbench .wb-project-row{display:grid;gap:.16rem;padding:.26rem 0;border-top:1px solid var(--wb-line)}
 #pvt-rave-ui #rave-catalog-workbench .wb-project-row button{min-height:1.85rem;font-size:.8rem;padding:.23rem .4rem}
 #pvt-rave-ui #rave-catalog-workbench .wb-project-row [aria-pressed=true]{border-color:#ddcd97;color:#fff2cb}
 #rave-catalog-workbench .wb-spatial-side .wb-group[data-aligning] label,#rave-catalog-workbench .wb-spatial-side .wb-group[data-aligning] .wb-actions{display:none}
 #rave-catalog-workbench #rave-cat-project-totals{color:var(--wb-ink)}
 @media(min-width:586px) and (min-height:600px){
   #rave-catalog-workbench .wb-spatial-split>.rave-frente{position:sticky;top:.26rem;background:#121618;z-index:1}
 }
 @media(max-width:585px){
   #rave-catalog-workbench .wb-spatial-split{grid-template-columns:minmax(0,1fr)}
   #rave-catalog-workbench .wb-axis-controls{grid-template-columns:1.85rem minmax(0,1fr) 1.85rem}
 }
 
 @media(max-width:710px){
   #pvt-rave-ui #rave-panel[data-workbench]{width:calc(100vw - .75rem);height:calc(100dvh - .75rem);max-height:calc(100dvh - .75rem)}
   #rave-catalog-workbench .wb-layout[data-detail]{grid-template-columns:minmax(0,1fr)}
   #rave-catalog-workbench .wb-layout[data-detail] .wb-results{display:none}
   #rave-catalog-workbench .wb-head{display:grid;grid-template-columns:minmax(0,1fr) auto;padding:.48rem .75rem}
   #rave-catalog-workbench .wb-wallet{grid-row:2;grid-column:1/-1;margin-left:0;font-size:.79rem}
   #rave-catalog-workbench .wb-close{grid-row:1;grid-column:2}
   #rave-catalog-workbench .wb-store:has(.wb-layout[data-detail])>.wb-filters,
   #rave-catalog-workbench .wb-store:has(.wb-layout[data-detail])>.wb-found{display:none}
   #rave-catalog-workbench .wb-detail .wb-image{height:5.8rem}
   #rave-catalog-workbench .wb-pane{padding:.58rem .72rem}.wb-image{min-height:4.6rem}
 }
 @media(max-width:400px){
   #rave-catalog-workbench .wb-wallet{margin-left:0}
   #rave-catalog-workbench .wb-nav{padding:0 .35rem}
   #pvt-rave-ui #rave-catalog-workbench .wb-nav button{padding-inline:.4rem;font-size:.81rem}
   #rave-catalog-workbench .wb-search,#rave-catalog-workbench .wb-category{min-width:0}
 }
 @media(max-height:560px){
   #rave-catalog-workbench .wb-head{padding-block:.38rem}
   #rave-catalog-workbench .wb-foot{display:none}
   #rave-catalog-workbench .wb-image{height:4.8rem}
   #rave-catalog-workbench .wb-pane.wb-store{overflow:auto}
   #rave-catalog-workbench .wb-layout{min-height:8rem}
 }
 @media(prefers-reduced-motion:reduce){#pvt-rave-ui #rave-catalog-workbench *{transition:none!important}}
 `;

 const make=(tag,text='',cls='',id='')=>{
  const e=document.createElement(tag); if(text)e.textContent=text;if(cls)e.className=cls;if(id)e.id=id;return e;
 };
 const $=id=>document.getElementById(id);
 const set=(node,value)=>{const text=String(value??'');if(node.textContent!==text)node.textContent=text;};
 const opt=(select,value,text)=>{const o=make('option',text);o.value=value;select.append(o);return o;};
 const btn=(id,text,fn,cls='')=>{const b=make('button',text,cls,id?'rave-cat-'+id:'');b.type='button';b.onclick=fn;return b;};
 const focusOn=e=>e?.focus?.({preventScroll:true});
 const expectedPath=x=>typeof x==='string'&&/^\/?art\/[A-Za-z0-9_./-]+\.(png|jpe?g|webp)$/i.test(x)&&!x.includes('..')?'/'+x.replace(/^\/+/,''):'';
 const knownAssetKeys=()=>new Set(root.PVT_SPEAKER_CATALOG.entries.map(e=>e.key));
 const onlyStage=new Set(['Palcos','Cenografia']);
 const stageExtra={
  canopy:['pvt_tendas_nave_nucleo','Coberturas','Sombra para a pista'],
  lights:[null,'Luz e VJ','Refletores de frente e contra'],
  laser:[null,'Luz e VJ','Emissores para o céu'],
  vj:[null,'Luz e VJ','Painel reativo ao áudio']
 };
 const unitTypes={sub:'Subgrave',top:'Caixa de médio/agudo',array:'Line array',high:'Coluna de agudos',monitor:'Retorno de cabine',decor:'Cenografia'};
 const circuitNames={grave:'Graves avulsos',tops:'Caixas avulsas',monitor:'Retornos',decor:'Cenografia'};
 const textAction={shop:'Loja',home:'Minha estrutura',mount:'Montagem'};
 let handleKeys=null;
 // Register ahead of the HUD capture listener so Tab can navigate an open workshop.
 // When closed, the engine keeps all its usual shortcuts.
 root.addEventListener('keydown',e=>handleKeys?.(e),true);
 function create(acts){
  const equipment=$('rave-equipment'),stage=$('rave-stage'),power=$('rave-generator'),panel=$('rave-panel'),notice=$('rave-notice');
  const originalSections=new Map([['equipment',equipment],['stage',stage]]);
  const legacySlots=new Map();
  for(const [name,parent]of originalSections){
   const slot=make('section','','wb-legacy','rave-cat-native-'+name);
   slot.append(...parent.childNodes);parent.append(slot);slot.hidden=true;
   legacySlots.set(name,slot);
  }
  const styles=make('style','','','pvt-rave-workbench-style');styles.textContent=css;document.head.append(styles);
  const box=make('div','','','rave-catalog-workbench');
  const gen=make('div','','','rave-catalog-generator');power.prepend(gen);
  const genLoad=make('div');const gButtons=make('div','','r8-toolbar');
  const circuits=Object.fromEntries(C.ordered.map(id=>[id,btn('circuit-'+id,id,()=>acts.circuit(id))]));
  gButtons.append(...Object.values(circuits));gen.append(make('strong','Circuitos da oficina'),genLoad,gButtons);
  let v,mode='home',mountMode='units',station='',returnFocus=null,chosen='',pins=[],comparing=false,unitId='',bayId='';
  let itemDB=[],by=new Map(),thumbKeys=new Set(),imageFailures=new Set(),rowsShown=[],cardNodes=new Map();
  let inventorySig='',baySig='',priceSignature='',overviewSignature='',noticeSignature='',pendingPurchase=null,lastCreated=null;
  let isPlacing='',wasPlacing='',defining=false;
  const head=make('header','','wb-head'),brand=make('div','','wb-brand');
  const title=make('h2','Oficina de PA','','rave-cat-title');
  brand.append(make('span','Taiskar PVT  /  Operação de pista','wb-kicker'),title);
  const account=make('div','','wb-wallet');
  const money=make('span','','wb-money','rave-cat-money');
  const rep=make('span','','wb-rep','rave-cat-reputation');
  const load=make('span','','wb-muted','rave-cat-load');account.append(money,rep,load);
  const close=btn('close','Esc · Fechar',()=>{$('rave-close').click();},'wb-close');
  close.setAttribute('aria-label','Fechar oficina');
  head.append(brand,account,close);
  const nav=make('div','','wb-nav');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Seções da oficina');
  const tabs={};
  for(const id of ['home','shop','mount']){
   const el=btn('tab-'+id,textAction[id],()=>goMode(id));
   el.setAttribute('role','tab');el.setAttribute('aria-controls','rave-cat-pane-'+id);tabs[id]=el;nav.append(el);
  }
  const panes={};
  for(const id of Object.keys(tabs)){
   const el=make('section','','wb-pane','rave-cat-pane-'+id);
   el.setAttribute('role','tabpanel');el.setAttribute('aria-labelledby',tabs[id].id);panes[id]=el;
  }
  const overview=make('div','','wb-struct');
  const overviewActions=make('div','','wb-actions');
  const overviewCap=make('h3','No recinto');
  const openShop=btn('open-shop','Abrir loja',()=>goMode('shop',true),'wb-main');
  const openMount=btn('open-mount','Ir para montagem',()=>goMode('mount',true));
  overviewActions.append(openShop,openMount);
  const overviewEnd=make('p','','wb-muted','rave-cat-rep-next');
  const overviewStack=make('div','','wb-flow');
  overviewStack.append(overviewCap,overviewActions,overview,overviewEnd);panes.home.append(overviewStack);

  panes.shop.classList.add('wb-store');
  const filters=make('div','','wb-filters');
  const search=make('input','','','rave-cat-search');search.type='search';search.placeholder='Nome ou função';
  search.autocomplete='off';search.spellcheck=false;
  const filter=make('select','','','rave-cat-category');
  const label=(txt,node,cls='')=>{const l=make('label',txt,cls);l.append(node);return l;};
  filters.append(label('Buscar no catálogo',search,'wb-search'),label('Categoria',filter,'wb-category'));
  const scope=btn('scope','Ver acervo completo',()=>{fullScope=!fullScope;set(scope,fullScope?'Ver apenas a loja':'Ver acervo completo');
    scope.setAttribute('aria-pressed',String(fullScope));rebuildFilter(true);});
  scope.setAttribute('aria-pressed','false');
  const found=make('div','','wb-found'),count=make('span','','','rave-cat-result-count');
  const goCompare=btn('compare','Comparar peças',()=>{
   if(pins.length<2)return;chosen='';comparing=!comparing;drawShop();if(comparing) focusOn(closeDetail);
  });
  const jump=btn('goto-purchase','Montar a última compra',()=>{
   if(lastCreated?.unit)selectMount(lastCreated.unit);
   else goMount('legacy');
  });
  jump.hidden=true;goCompare.hidden=true;found.append(count,jump,goCompare,scope);
  const shopLayout=make('div','','wb-layout');
  const cards=make('div','','wb-results','rave-cat-results');
  cards.setAttribute('aria-label','Modelos encontrados');
  const detail=make('section','','wb-detail','rave-cat-detail');
  detail.setAttribute('aria-labelledby','rave-cat-detail-title');
  const detailHead=make('div','','wb-title');
  const itemTitle=make('h3','','','rave-cat-detail-title');
  const closeDetail=btn('detail-close','Fechar ficha',()=>clearDetail(true),'wb-detail-close');
  detailHead.append(itemTitle,closeDetail);
  const detailPhoto=make('figure','','wb-image');
  const detailIntro=make('p','','wb-muted');
  const detailSpecs=make('dl','','wb-specs');
  const specRows={};
  for(const [k,caption]of [['price','Valor'],['rep','Reputação'],['power','Carga'],['size','L × A × P'],['night','Disponibilidade']]){
   const row=make('div'),val=make('dd');row.append(make('dt',caption),val);detailSpecs.append(row);specRows[k]={row,val};
  }
  specRows.price.val.className='wb-money';specRows.rep.val.className='wb-rep';
  const needText=make('p','','wb-why','rave-cat-info');
  const itemRules=make('p','','wb-rule');
  const detailActions=make('div','','wb-actions');
  const quantity=make('select','','','rave-cat-quantity');
  quantity.setAttribute('aria-label','Quantidade a comprar');
  for(let i=1;i<=2;i++)opt(quantity,String(i),String(i)+' un.');
  const buy=btn('buy','Comprar',purchase,'wb-main');
  const pin=btn('pin','Fixar para comparar',()=>{
   if(!chosen)return;
   pins=pins.includes(chosen)?pins.filter(k=>k!==chosen):[...pins.slice(-1),chosen];
   drawShop();
  });
  detailActions.append(quantity,buy,pin);
  const compareView=make('div','','wb-compare');
  const itemBody=make('div','','wb-flow wb-detail-body');
  itemBody.append(detailPhoto,detailIntro,detailSpecs,itemRules);
  detail.append(detailHead,itemBody,compareView,needText,detailActions);shopLayout.append(cards,detail);
  panes.shop.append(filters,found,shopLayout);
  const mountHeader=make('div','','wb-pills');mountHeader.setAttribute('aria-label','Ferramentas de montagem');
  const mountTabs={
   units:btn('mount-units','Peças e encaixes',()=>goMount('units')),
   recipes:btn('mount-recipes','Projetos de PA',()=>goMount('recipes')),
   legacy:btn('mount-legacy','PA inicial',()=>goMount('legacy'))
  };
  mountHeader.append(...Object.values(mountTabs));
  const units=make('div','','wb-flow'),projects=make('div','','wb-flow'),legacy=make('div','','wb-flow');
  const mountSections={units,recipes:projects,legacy};
  const legacyHint=make('p','','wb-rule');
  legacy.append(legacyHint);
  const labels=make('div','','wb-mount-grid');
  const inventory=make('select','','','rave-cat-inventory');
  const bays=make('select','','','rave-cat-bay');
  const unitLabel=label('Unidade do depósito',inventory);
  const bayLabel=label('Ponto físico de encaixe',bays);
  labels.append(unitLabel,bayLabel);
  const unitBlock=make('div','','wb-group');
  const unitTitle=make('h3','Depósito e peças instaladas');
  const unitFacts=make('p','','wb-muted');
  const projected=make('p','','wb-rule','rave-cat-projection');
  const unitActions=make('div','','wb-actions');
  const fit=btn('fit','Ver prévia no local',()=>acts.preview(unitId,bayId),'wb-main');
  const energize=btn('energize','Ligar unidade',()=>acts.energize(unitId,false));
  const withdraw=btn('withdraw','Guardar no depósito',()=>acts.withdraw(unitId));
  const override=btn('force','Forçar ligação (desarma)',()=>acts.energize(unitId,true));
  unitActions.append(fit,energize,withdraw,override);
  const unitEmpty=make('p','Ainda não há peças avulsas nesta estação.','wb-empty');
  const unitShop=btn('unit-shop','Ver loja',()=>goMode('shop',true));
  unitBlock.append(unitTitle,labels,unitFacts,projected,unitActions,unitEmpty,unitShop);
  units.append(unitBlock);
  const recipe=make('select','','','rave-cat-recipe');
  opt(recipe,'','Escolha um projeto');
  for(const e of root.PVT_SOUND_SYSTEMS.entries)opt(recipe,e.id,e.name+' · '+e.dimensions[0]+' m');
  const recipeInfo=make('p','','wb-rule');
  const recipePhoto=make('figure','','wb-image');
  const recipeBtn=btn('recipe-preview','Ver montagem-modelo',()=>acts.recipe(recipe.value),'wb-main');
  const recipeGroup=make('div','','wb-group');
  recipeGroup.append(make('h3','Projetos de sistema'),make('p','Sugestões de conjunto. A prévia não compra nem liga nada.','wb-muted'),
    label('Receita nativa',recipe),recipePhoto,recipeInfo,recipeBtn);
  projects.append(recipeGroup);
  panes.mount.append(mountHeader,...Object.values(mountSections));

  const placing=make('div','','wb-placing');
  const placementMain=make('div','','wb-flow');
  const placingTitle=make('h3','Posição e encaixe');
  const placingHelp=make('p','','wb-rule');
  const move=make('div','','wb-actions');
  const nudges=[
   ['left','←','Mover à esquerda',-25,0,0],
   ['right','→','Mover à direita',25,0,0],
   ['recuar','↑','Recuar',0,-25,0],
   ['frente','↓','Avançar',0,25,0],
   ['girar-e','↶','Girar 5° à esquerda',0,0,-5],
   ['girar-d','↷','Girar 5° à direita',0,0,5]
  ];
  for(const [id,short,text,x,z,a]of nudges){
   const el=btn(id,short,()=>acts.nudge(x,z,a));
   el.setAttribute('aria-label',text);el.title=text;move.append(el);
  }
  const placeActions=make('div','','wb-actions');
  const confirmInstall=btn('install','Confirmar encaixe',()=>acts.install(),'wb-main');
  const cancel=btn('cancel','Cancelar prévia',()=>acts.cancel());
  placeActions.append(confirmInstall,cancel);placementMain.append(placingTitle,placingHelp,move,placeActions);placing.append(placementMain);
  const toast=make('div','','wb-toast','rave-cat-toast');toast.setAttribute('role','status');
  const danger=make('div','','wb-toast');
  const confirmLegacy=btn('confirm-legacy','Instalar mesmo assim',()=>acts.confirm());
  danger.append(make('span','Quadro sem folga para a montagem.  ','wb-warn'),confirmLegacy);
  const foot=make('footer','','wb-foot');
  const footHint=make('span','Tab navega · Esc fecha');
  const footerContext=make('span','Compra, encaixe e ligação são etapas distintas.');
  foot.append(footHint,footerContext);
  box.append(head,nav,...Object.values(panes),placing,danger,toast,foot);
  box.addEventListener('click',e=>e.stopPropagation()); // Do not let the base HUD blur our focused buttons.
  search.oninput=()=>drawShop();
  filter.onchange=()=>drawShop();
  quantity.onchange=()=>drawShop();
  recipe.onchange=()=>{detachedPreview=false;acts.cancel();drawMount();};
  inventory.onchange=()=>{unitId=inventory.value;bayId='';baySig='';mountHint='';acts.cancel();draw();};
  bays.onchange=()=>{bayId=bays.value;acts.cancel();draw();};
  let fullScope=false;

  const spatial=root.PVT_RAVE_FRONTAL?.create({select:chooseSpatialSlot});
  const unitRoom=make('div','','wb-spatial-split');
  const projectRoom=make('div','','wb-spatial-split');
  const installSide=make('div','','wb-spatial-side');
  const projectSide=make('div','','wb-spatial-side');
  unitBlock.remove();installSide.append(unitBlock);unitRoom.append(installSide);units.append(unitRoom);
  recipeGroup.remove();projectSide.append(recipeGroup);projectRoom.append(projectSide);projects.append(projectRoom);
  if(spatial)unitRoom.prepend(spatial.figure);else{unitRoom.classList.add('wb-no-visual');projectRoom.classList.add('wb-no-visual');}
  const frontMessage=make('p','','wb-why','rave-cat-front-message');unitBlock.append(frontMessage);
  const pairSuggestion=make('p','','wb-rule','rave-cat-pair-cost');itemBody.append(pairSuggestion);
  const quantitySwitch=make('div','','wb-pills');
  const chooseQty=n=>{quantity.value=String(n);drawShop();};
  const quantityOne=btn('qty-one','1 unidade',()=>chooseQty(1));
  const quantityTwo=btn('qty-two','Par 2×',()=>chooseQty(2));
  quantitySwitch.append(quantityOne,quantityTwo);
  quantitySwitch.setAttribute('aria-label','Compras por unidade ou em par');
  detailActions.prepend(quantitySwitch);
  quantity.hidden=true;quantity.tabIndex=-1;
  const placementNote=make('p','','wb-rule','rave-cat-editor-note');
  const placementBox=make('section','','wb-group wb-transform','rave-cat-editor');
  const placementName=make('h3','Posicionar');
  const coordLine=make('div','','wb-coords');
  const changeFields={};
  let lastPoseSource=null,lastPoseStamp='',projectActive='',projectOpen=false,detachedPreview=false,mountHint='',projectStamp='';
  let projectRep='' ,knownProjects=null,planKey=null;
  const axisLabels={x:'X · lateral (m)',y:'Y · altura (m)',z:'Z · profundidade (m)',yaw:'Ângulo (°)'};
  const axisDefault={x:.05,y:.02,z:.05,yaw:Math.PI/180};
  const toDisplay=(k,n)=>k==='yaw'?n*180/Math.PI:n;
  const fromDisplay=(k,n)=>k==='yaw'?n*Math.PI/180:n;
  const poseForEditor=()=>{
   if(mountMode!=='recipes')return v?.front?.preview;
   const part=v?.plan?.parts?.find(x=>x.id===v.plan.activeId),p=v?.front?.preview;
   return part&&p?.unitId===part.id?{...part,...p,id:part.id}:part;
  };
  const formatAxis=(k,n)=>{const p=k==='yaw'?2:3;return Number(toDisplay(k,n).toFixed(p));};
  function stepFor(k,p){const n=p?.step?.[k]??v?.plan?.step?.[k]??axisDefault[k];return Number.isFinite(n)&&n>0?n:axisDefault[k];}
  function limitFor(k,p){return p?.limits?.[k]??v?.plan?.limits?.[k];}
  function writeAxis(k,value){
   const p=poseForEditor();if(!p?.pose||!acts.pose||!Number.isFinite(value))return;
   acts.pose({...p.pose,[k]:value});draw();
   const accepted=poseForEditor()?.pose?.[k];
   if(Number.isFinite(accepted))changeFields[k].box.value=String(formatAxis(k,accepted));
  }
  for(const [k,caption]of Object.entries(axisLabels)){
   const row=make('div','','wb-coordinate'),box=make('input','','','rave-cat-axis-'+k);
   box.type='number';box.inputMode='decimal';box.setAttribute('aria-label',caption);
   const adjust=scale=>()=>{const p=poseForEditor();if(p?.pose)writeAxis(k,p.pose[k]+scale*stepFor(k,p));};
   const minus=btn('axis-'+k+'-minus','−',adjust(-1));minus.setAttribute('aria-label','Diminuir '+caption);
   const plus=btn('axis-'+k+'-plus','+',adjust(1));plus.setAttribute('aria-label','Aumentar '+caption);
   const controls=make('div','','wb-axis-controls');controls.append(minus,box,plus);
   box.onchange=()=>{const value=box.valueAsNumber;if(Number.isFinite(value))writeAxis(k,fromDisplay(k,value));else drawEditor();};
   row.append(make('label',caption),controls);row.firstElementChild.htmlFor=box.id;
   coordLine.append(row);changeFields[k]={box,minus,plus};
  }
  const pairBox=make('div','','wb-flow');
  const mirror=make('input','','','rave-cat-mirror');mirror.type='checkbox';
  const mirrorLabel=make('label','','wb-mirror-check');mirrorLabel.append(mirror,make('span','Editar em espelho'));
  mirrorLabel.title='Vincular duas unidades. Desmarque para ajustar só a selecionada.';
  const peer=make('select','','','rave-cat-mirror-peer');
  const peerLabel=label('Outra caixa do par',peer);peerLabel.hidden=true;
  const pairRule=make('p','','wb-rule','rave-cat-mirror-status');
  mirror.onchange=()=>{if(acts.mirror)acts.mirror(mirror.checked,peer.value||undefined);drawEditor();};
  peer.onchange=()=>{if(mirror.checked&&acts.mirror)acts.mirror(true,peer.value||undefined);drawEditor();};
  pairBox.append(mirrorLabel,peerLabel,pairRule);
  const editActions=make('div','','wb-actions');
  const savePosition=btn('front-commit','Confirmar encaixe',()=>acts.install(),'wb-main');
  const goWorld=btn('front-world','Ver no cenário',()=>{detachedPreview=true;draw();});
  const backVisual=btn('front-back','Voltar à montagem',()=>{detachedPreview=false;draw();});
  const cancelPosition=btn('front-discard','Cancelar prévia',()=>{detachedPreview=false;acts.cancel();draw();});
  editActions.append(savePosition,goWorld,cancelPosition);
  placeActions.insertBefore(backVisual,cancel);
  placementBox.append(placementName,coordLine,pairBox,placementNote,editActions);
  placementBox.hidden=true;installSide.append(placementBox);
  const projectPanel=make('section','','wb-group','rave-cat-project-detail');
  const projectTitle=make('h3','Projeto selecionado');
  const projectTotals=make('p','','wb-rule','rave-cat-project-totals');
  const projectBlockers=make('p','','wb-why','rave-cat-project-issues');
  const projectPieces=make('div','','wb-project-pieces','rave-cat-project-pieces');
  const projectBuy=btn('project-buy','Comprar peças faltantes',()=>acts.projectBuy?.(),'wb-main');
  const projectInstall=btn('project-install','Instalar conjunto',()=>acts.projectInstall?.(),'wb-main');
  const projectActions=make('div','','wb-actions');
  projectActions.append(projectBuy,projectInstall);projectPanel.append(projectTitle,projectTotals,projectBlockers,projectPieces,projectActions);
  projectPanel.hidden=true;projectSide.append(projectPanel);
  const pocketLoad=make('p','','wb-rule','rave-cat-editor-load');placementBox.insertBefore(pocketLoad,editActions);
  const modeNames={place:'Posição da unidade',pair:'Posição do par',project:'Posição da peça do projeto'};
  function slotState(s){
   if(!s)return '';
   const own=v.model.own.find(u=>u.id===s.occupantId);
   return own?'Ocupado por '+(by.get(own.key)?.name||own.sku):s.occupantId?'Ocupado':s.allowed===false?s.reason||'Indisponível':'Livre';
  }
  function viewSlot(s,u){
   if(!u)return s;
   if(s.occupantId&&s.occupantId!==u.id)return {...s,allowed:false,reason:'Este ponto já está ocupado.'};
   const quote=s.availability?.[u.id]||v.slotOffer?.(u.id,s.id);
   if(quote)return {...s,allowed:quote.allowed!==false,reason:quote.reason||''};
   const usable=C.canFit(u,C.mkPose(s.id),root.PVT_SPEAKER_CATALOG);
   return {...s,allowed:usable&&(v.front?.preview?.unitId!==u.id||s.allowed!==false),
     reason:usable?(v.front?.preview?.unitId===u.id?s.reason||'':''):'Não cabe neste ponto.'};
  }
  function chooseSpatialSlot(s){
   if(!v||!s)return;
   if(mountMode==='recipes'){
    const p=v.plan?.parts?.find(p=>p.slotId===s.id);
    if(p){acts.selectProjectPiece?.(p.id);draw();}
    else{set(projectBlockers,'Este encaixe não está no projeto escolhido.');}
    return;
   }
   const owns=currentUnits(),held=owns.find(u=>u.id===s.occupantId);
   if(held){
    unitId=held.id;bayId=s.id;baySig='';inventorySig='';mountHint='';
    if(v.ready)acts.preview(unitId,bayId);
   }else{
    const u=owns.find(u=>u.id===unitId),fit=viewSlot(s,u);
    if(!u){mountHint='Selecione uma unidade do depósito. '+s.label+' · '+slotState(s)+'.';draw();return;}
    if(fit.allowed===false||s.occupantId){mountHint=fit.reason||slotState(s);draw();return;}
    bayId=s.id;baySig='';mountHint='';
    if(v.ready)acts.preview(unitId,bayId);
   }
   draw();
  }
  function drawEditor(){
   const p=poseForEditor(),isProject=mountMode==='recipes',owner=isProject?projectSide:installSide;
   if(placementBox.parentNode!==owner)owner.append(placementBox);
   placementBox.hidden=!p?.pose||!acts.pose;
   if(placementBox.hidden){lastPoseStamp='';lastPoseSource=null;return;}
   const display=String(p?.unitId||p?.id||'none');
   const signature=JSON.stringify([display,p.pose,p.step,p.limits,v.plan?.step,v.plan?.limits,v.ready]);
   const editReady=Boolean(v.ready&&!p.reason?.startsWith('Bloqueado:'));
   if(signature!==lastPoseStamp){
    lastPoseStamp=signature;
    for(const [k,fields]of Object.entries(changeFields)){
     const {box,minus,plus}=fields,value=formatAxis(k,p.pose[k]),bounds=limitFor(k,p);
     if(document.activeElement!==box||lastPoseSource!==display)box.value=String(value);
     box.step=String(formatAxis(k,stepFor(k,p)));
     if(Array.isArray(bounds)&&bounds.length===2){box.min=String(formatAxis(k,bounds[0]));box.max=String(formatAxis(k,bounds[1]));}
     else{box.removeAttribute('min');box.removeAttribute('max');}
     box.disabled=!editReady;
     minus.disabled=!editReady||Array.isArray(bounds)&&p.pose[k]-stepFor(k,p)<bounds[0]-1e-5;
     plus.disabled=!editReady||Array.isArray(bounds)&&p.pose[k]+stepFor(k,p)>bounds[1]+1e-5;
    }
    lastPoseSource=display;
   }
   const linked=Boolean(p.linked||p.mirrorPose);
   set(placementName,isProject?modeNames.project:linked?modeNames.pair:modeNames.place);
   pairBox.hidden=!acts.mirror;editActions.hidden=isProject;
   {
    mirror.checked=linked;
    mirror.disabled=!v.ready||!acts.mirror||!p.canMirror&&!linked;
    const peers=p.peers||[],peerSignature=JSON.stringify(peers);
    if(peer.dataset.signature!==peerSignature){
     peer.dataset.signature=peerSignature;const old=peer.value;peer.replaceChildren();opt(peer,'','Outra unidade disponível');
     for(const r of peers)opt(peer,r.id,r.label||r.id);
     if(peers.some(r=>r.id===old))peer.value=old;
    }
    if(p.mirrorUnitId&&peers.some(r=>r.id===p.mirrorUnitId))peer.value=p.mirrorUnitId;
    peerLabel.hidden=peers.length<2;
    peer.disabled=!v.ready;
    const our=v.model.own.find(o=>o.id===p.unitId),other=v.model.own.find(o=>o.id===p.mirrorUnitId);
    const ownWatts=our?.watts||0,otherWatts=other?.watts??ownWatts;
    const projection=p.projection||p.power||p;
    const quote=Number.isFinite(projection?.now)?' · Quadro previsto '+kw(projection.now):'';
    const peak=Number.isFinite(projection?.peak)?' · Pico '+kw(projection.peak):'';
    set(pocketLoad,isProject?(Number.isFinite(p.watts)?num(p.watts)+' W da peça':''):(our?.watts?num(ownWatts)+' W por caixa'+
      (linked||p.canMirror?' · '+num(ownWatts+otherWatts)+' W com as duas ligadas':''):'Sem carga de PA')+quote+peak);
    set(pairRule,linked?'Ao editar uma, o motor reflete a outra. Desmarque para ajustar só este lado.':
      p.reason||'Ative o espelho se já tiver duas unidades iguais e os lados estiverem livres.');
    savePosition.disabled=!v.ready;goWorld.disabled=!v.ready;
    set(savePosition,linked?'Confirmar par no palco':'Confirmar encaixe');
   }
   set(placementNote,isProject?'X/Y/Z são coordenadas do mundo. A montagem não liga as peças.':
     'Frente orientada pela pista. Use “De cima” para conferir Z. A prévia não liga as caixas.');
  }
  function offerProjects(){
   const entries=v.projects||[];
   const stamp=JSON.stringify(entries);
   if(stamp!==projectStamp){
    projectStamp=stamp;const before=recipe.value;recipe.replaceChildren();opt(recipe,'','Escolha um projeto');
    for(const e of entries)opt(recipe,e.id,e.name+(e.editable===false?' · referência':''));
    if(entries.some(e=>e.id===before))recipe.value=before;
    knownProjects=entries;
   }
   const entry=knownProjects?.find(x=>x.id===recipe.value),plan=v.plan;
   set(recipeBtn,entry?.editable===false?'Ver referência':'Abrir projeto');
   recipeBtn.disabled=!v.ready||!entry||entry.editable===false;
   const assembly=root.PVT_SOUND_SYSTEMS.get(recipe.value);
   const src=assembly&&/^[a-z0-9-]+$/.test(assembly.id)?'/art/pvt-systems/'+assembly.id+'.webp':'';
   recipePhoto.hidden=!src||Boolean(plan);
   if(src&&!plan)photo(recipePhoto,src,'Sem prévia no acervo');
   set(recipeInfo,entry?(entry.reason||entry.description||(entry.editable?'Confira preço, reputação, posição e carga antes de comprar.':'Referência de outro recinto.')):'Escolha uma montagem pequena para começar.');
   projectPanel.hidden=!plan;
   if(!plan){planKey=null;return;}
   const total=plan.price??0,bill=plan.buyPrice??total,watts=plan.watts??0;
   set(projectTitle,plan.name);
   set(projectTotals,'Projeto '+brl(total)+(bill!==total?' · faltantes '+brl(bill):'')+' · ◆ Rep. '+num(plan.rep??0)+' · '+num(watts)+' W no conjunto'+
    (Number.isFinite(plan.projectedNow)?' · Quadro '+kw(plan.projectedNow):'')+
    (Number.isFinite(plan.projectedPeak)?' · Pico '+kw(plan.projectedPeak):''));
   const issues=(plan.issues||[]).map(v=>typeof v==='string'?v:v?.reason||v?.message||'').filter(Boolean);
   set(projectBlockers,[
    plan.missingCash?'Faltam '+brl(plan.missingCash):'',
    plan.missingRep?'Faltam '+num(plan.missingRep)+' pontos de reputação':'',
    ...issues
   ].filter(Boolean).join(' · '));
   projectBuy.hidden=bill===0;projectBuy.disabled=!plan.canBuy||!v.ready;
   projectInstall.disabled=!plan.canInstall||!v.ready;
   set(projectBuy,'Comprar faltantes · '+brl(bill));
   const pieceStamp=JSON.stringify([plan.id,plan.activeId,plan.parts?.map(p=>[p.id,p.name,p.slotId,p.price,p.rep,p.watts,p.ownedId,p.reason])]);
   if(pieceStamp!==planKey){
    planKey=pieceStamp;
    const kept=document.activeElement?.dataset.projectPiece;
    projectPieces.replaceChildren();
    for(const p of plan.parts||[]){
     const row=make('div','','wb-project-row');
     const button=btn(null,p.name||p.key,()=>{acts.selectProjectPiece?.(p.id);draw();});
     button.dataset.projectPiece=p.id;button.setAttribute('aria-pressed',String(p.id===plan.activeId));
     const data=make('span',(p.ownedId?'No acervo':brl(p.price??0))+' · ◆ Rep. '+num(p.rep??0)+' · '+num(p.watts??0)+' W',
       'wb-rule');
     row.append(button,data);if(p.reason)row.append(make('span',p.reason,'wb-why'));projectPieces.append(row);
     if(kept===p.id)focusOn(button);
    }
   }
  }
  function drawStageVisual(){
   if(!spatial||!v.front)return;
   const project=mountMode==='recipes';
   const parent=project?projectRoom:unitRoom;
   if(spatial.figure.parentNode!==parent)parent.prepend(spatial.figure);
   const u=v.model.own.find(x=>x.id===unitId);
   const view={...v,front:{...v.front,slots:(v.front.slots||[]).map(s=>project?s:viewSlot(s,u))}};
   const active=project?v.plan?.parts?.find(x=>x.id===v.plan.activeId):null;
   spatial.update(view,{slotId:active?.slotId||(project?'':bayId),project});
  }


  function photo(frame,src,fallback='Sem imagem no acervo'){
   const key=src+'|'+fallback;
   if(frame.dataset.photo===key)return;
   frame.dataset.photo=key;frame.toggleAttribute('data-native',Boolean(src&&!imageFailures.has(src)));
   if(!src||imageFailures.has(src)){frame.replaceChildren(make('span',fallback));return;}
   const img=make('img');
   img.alt='';img.loading='lazy';img.decoding='async';img.src=src;
   img.onerror=()=>{
    imageFailures.add(src);
    if(img.parentNode===frame){frame.removeAttribute('data-native');frame.replaceChildren(make('span',fallback));}
   };
   frame.replaceChildren(img);
  }
  function modelPhoto(entry){
   if(entry.key===C.LOGO)return '/art/pvt-catalog/pvt_env_brand_plaque.webp';
   return expectedPath(entry.preview)||(thumbKeys.has(entry.key)?'/art/pvt-speakers/previews/'+entry.key+'.webp':'');
  }
  function makeCatalog(){
   thumbKeys=knownAssetKeys();
   const sp=root.PVT_SPEAKER_CATALOG,lib=root.PVT_ASSET_LIBRARY;
   const eMap=new Map([...sp.entries,...lib.entries()].map(e=>[e.key,e]));
   const result=[];
   if(station==='stage'){
    for(const w of W.all.filter(p=>p.station==='stage'&&p.key)){
     const e=eMap.get(w.key)||lib.get(w.key)||sp.get(w.key)||{key:w.key};
     result.push({key:w.key,e,name:w.name,type:w.slot==='stage'?'Estrutura de palco':'Arte de palco',
       category:w.slot==='stage'?'Palcos':'Cenografia',w,desc:w.detail});
    }
    for(const [id,[key,category,type]]of Object.entries(stageExtra)){
     const extra=N.investments[id],e=eMap.get(key)||lib.get(key)||{key:'rave-stage-'+id};
     result.push({key:e.key,e,name:extra.label,type,category,extra,extraId:id,desc:extra.effect});
    }
   }
   const seen=new Set(result.map(c=>c.key));
   for(const c of C.cards(sp,[...eMap.values()])){
    if(seen.has(c.key))continue;
    const {unit:u,e}=c;
    const deck=Boolean(e.stageAsset)&&!/^pvt_art_/.test(e.key);
    const category=u?.role==='decor'?'Cenografia':deck?'Palcos':c.category==='Arte de palco'?'Cenografia':c.category==='Tendas'?'Coberturas':c.category;
    result.push({...c,category,type:u?unitTypes[u.role]:e.kind==='sub'?'Subgrave':e.kind==='array'?'Line array':e.kind==='top'?'Caixa / retorno':category,
      only:u&&(station==='equipment'?u.role==='decor':u.role!=='decor'),fits:u?C.bays.filter(b=>C.canFit(u,C.mkPose(b.id),sp)):[],
      desc:u?.role==='decor'?'Peça decorativa, sem emissão de som.':''});
   }
   if(station==='equipment')result.sort((a,b)=>Number(!a.unit)-Number(!b.unit)||(a.unit?.price??0)-(b.unit?.price??0)||a.name.localeCompare(b.name,'pt-BR'));
   itemDB=result;by=new Map(result.map(c=>[c.key,c]));
   cardNodes.clear();rowsShown=[];cards.replaceChildren();
   rebuildFilter(false);
  }
  function visibleBase(){return fullScope?itemDB:itemDB.filter(c=>c.w||c.extra||c.unit&&!c.only);}
  function rebuildFilter(keep){
   const old=filter.value;
   const cats=new Set(visibleBase().map(c=>c.category));
   filter.replaceChildren();
   opt(filter,'all','Todas as categorias');
   if(station==='stage')opt(filter,'stage-core','Palcos e cenografia');
   for(const group of cats)opt(filter,group,group);
   filter.value=keep&&[...filter.options].some(o=>o.value===old)?old:station==='stage'?'stage-core':'all';
   if(v&&mode==='shop')drawShop();
  }
  function availableRows(){
   const q=folded(search.value),f=filter.value;
   return visibleBase().filter(c=>(f==='all'||(f==='stage-core'?onlyStage.has(c.category):c.category===f))
      &&(!q||folded([c.name,c.type,c.family,c.key,c.category].join(' ')).includes(q)));
  }
  function blockers(n){
   const xs=[];
   if(n.shortCash)xs.push('Faltam '+brl(n.shortCash));
   if(n.shortRep)xs.push('Falta +'+num(n.shortRep)+' de reputação');
   if(n.shortNight)xs.push('Abre na Noite '+n.requiredNight);
   return xs;
  }
  const occupied=(id,except)=>Object.entries(v.model.state.placed).some(([u,p])=>u!==except&&p.bay===id);
  function assess(c,qty=1){
   const u=c.unit,item=u||c.w||c.extra;
   const installed=c.w&&v.kit.rig[c.w.slot]===c.w.id||c.extra&&v.kit[c.extraId];
   const owned=Boolean(installed||c.w&&v.kit.owned.includes(c.w.id));
   if(!item){
    return {status:c.key===C.LOGO?'Já na cabine':'Somente acervo',why:[],tone:'',ready:false};
   }
   const n=R.need(item,v.n,v.cash,qty,owned);
   const repNeed=n.requiredRep;
   const missing=blockers(n);
   const needLight=(c.extraId==='laser'||c.extraId==='vj')&&!v.kit.lights&&!owned;
   const maxed=u&&v.model.own.length+qty>C.MAX;
   const noFit=u&&!c.fits.length;
   const allUsed=u&&c.fits.length>0&&c.fits.every(b=>occupied(b.id));
   const showPrice=item.price>0;
   const status=installed?(c.extra?'Instalado':'Em uso'):c.only?'Em outra estação':noFit?'Sem encaixe':maxed?'Depósito cheio':
    needLight?'Requer luz cênica':missing.length?missing.join(' · '):owned?'No depósito':allUsed?'Encaixes ocupados':'Disponível';
   const why=[...(c.only?[u?.role==='decor'?'Comprar na cabine.':'Comprar na oficina de PA.']:[]),
    ...(noFit?['Sem encaixe nesta clareira.']:[]),
    ...(maxed?['Limite do depósito: '+C.MAX+' unidades.']:[]),
    ...(needLight?['Instale Luz cênica antes.']:[]),...missing,
    ...(allUsed?['Você pode comprar, mas terá de liberar um encaixe para montar.']:[])];
   const ready=Boolean(!installed&&!c.only&&!noFit&&!maxed&&!needLight&&n.ok&&v.ready);
   const tone=installed||owned||status==='Disponível'?'ok':'warn';
   return {item,n,repNeed,showPrice,owned,installed,ready,why,status,tone};
  }
  function selectCard(key){
   if(!rowsShown.some(c=>c.key===key))return;
   if(chosen===key&&!comparing){clearDetail(true);return;}
   chosen=key;comparing=false;quantity.value='1';drawShop();
   if(matchMedia('(max-width: 710px)').matches)focusOn(closeDetail);
  }
  function clearDetail(restore){
   const last=chosen;const fromCompare=comparing;chosen='';comparing=false;drawShop();
   if(restore)focusOn(cardNodes.get(last)?.button||(fromCompare&&!goCompare.hidden?goCompare:search));
  }
  function card(c){
   let view=cardNodes.get(c.key);
   if(!view){
    const b=btn(null,'',()=>selectCard(c.key),'wb-card');
    b.dataset.catalogKey=c.key;b.setAttribute('aria-controls',detail.id);
    const pic=make('span','','wb-image');
    photo(pic,modelPhoto(c.e),c.extraId?'Efeito do palco':'Sem imagem no acervo');
    const copy=make('span','','wb-card-copy');
    const name=make('span',c.name,'wb-card-name'),type=make('span',c.type,'wb-card-type');
    const values=make('span','','wb-tags');
    const value=make('span','','wb-money'),repTag=make('span','','wb-rep'),status=make('span','','wb-card-status');
    values.append(value,repTag);copy.append(name,type,values,status);b.append(pic,copy);
    view={button:b,value,repTag,status};cardNodes.set(c.key,view);
   }
   const a=assess(c);
   set(view.value,a.showPrice?brl(a.item.price):'');view.value.hidden=!a.showPrice;
   set(view.repTag,a.showPrice?'◆ Rep. '+num(a.repNeed):'');view.repTag.hidden=!a.showPrice;
   view.repTag.title=a.showPrice?'Reputação mínima de '+a.repNeed:'';
   set(view.status,a.status==='Em uso'?'✓ Em uso':a.status==='Disponível'?'✓ Disponível':a.status);
   view.status.dataset.tone=a.tone;
   view.button.setAttribute('aria-expanded',String(chosen===c.key&&!comparing));
   return view.button;
  }
  function specLine(k,value){const el=specRows[k];el.row.hidden=!value;set(el.val,value);}
  function compareCards(a,b){
   compareView.replaceChildren();
   for(const c of [a,b]){
    const r=assess(c),box=make('article');
    const p=make('figure','','wb-image');photo(p,modelPhoto(c.e),c.extraId?'Efeito do palco':'Sem imagem');
    box.append(p,make('h4',c.name),make('span',c.type,'wb-muted'));
    if(r.showPrice)box.append(make('span',brl(r.item.price),'wb-money'),make('span','◆ Rep. '+r.repNeed,'wb-rep'),
       make('span',r.item.watts?num(r.item.watts)+' W de carga':'Sem carga adicional','wb-muted'));
    box.append(make('span',r.status,r.tone==='warn'?'wb-warn':'wb-muted'));compareView.append(box);
   }
  }
  let compareStamp='';
  function drawShop(){
   if(!v||!station||mode!=='shop')return;
   const fresh=availableRows(),keys=new Set(fresh.map(c=>c.key));
   if(!keys.has(chosen))chosen='';
   pins=pins.filter(k=>keys.has(k));if(pins.length<2)comparing=false;
   const active=document.activeElement;
   const retained=active?.dataset.catalogKey&&keys.has(active.dataset.catalogKey)?active:null;
   if(fresh.map(c=>c.key).join('|')!==rowsShown.map(c=>c.key).join('|')||!cards.childElementCount){
    rowsShown=fresh;
    cards.replaceChildren(...fresh.map(card));
    if(!fresh.length)cards.append(make('p','Nenhum modelo para esta busca e categoria.','wb-empty'));
    cards.scrollTop=0;if(retained)focusOn(retained);
   }else for(const c of fresh)card(c);
   set(count,num(fresh.length)+(fresh.length===1?' peça':' peças'));
   set(goCompare,'Comparar '+pins.length+' / 2');goCompare.hidden=pins.length===0;goCompare.disabled=pins.length<2;
   jump.hidden=!lastCreated;
   shopLayout.toggleAttribute('data-detail',Boolean(chosen||comparing));detail.hidden=!chosen&&!comparing;
   itemBody.hidden=comparing;compareView.hidden=!comparing;detailActions.hidden=comparing;needText.hidden=comparing;
   if(comparing){
    set(itemTitle,'Comparar peças');
    const stamp=JSON.stringify([pins,priceSignature]);
    if(compareStamp!==stamp){compareStamp=stamp;compareCards(...pins.map(k=>by.get(k)));}
    return;
   }
   if(!chosen)return;
   const c=by.get(chosen),r=assess(c,c.unit?Number(quantity.value):1);
   set(itemTitle,c.name);photo(detailPhoto,modelPhoto(c.e),c.extraId?'Efeito do palco':'Sem imagem no acervo');
   set(detailIntro,c.type+(c.desc?' · '+c.desc:''));
   const dimensions=c.e.dimensions||c.e.bounds?.[1]?.map((q,i)=>q-c.e.bounds[0][i]);
   const dims=dimensions?.length===3?dimensions.map(d=>d.toLocaleString('pt-BR',{maximumFractionDigits:2})).join(' × ')+' m':'';
   specLine('price',r.showPrice?brl(r.item.price)+(c.unit?' / un.':''):'');
   specLine('rep',r.showPrice?'◆ '+r.repNeed+' mínima':'');
   specLine('night',r.n?.requiredNight>1?'Noite '+r.n.requiredNight:'');
   specLine('power',r.item?(r.item.watts?num(r.item.watts)+' W estimados'+(c.unit?' / un.':''):'Sem carga adicional'):'');
   specLine('size',dims);
   set(needText,r.why.join(' · '));
   set(itemRules,c.unit?(c.fits.length?'Encaixes: '+c.fits.map(b=>b.name).join(', ')+'. ':'')+
     (c.unit.watts?'W RMS não informado no acervo.':''):r.owned?r.installed?(c.extra?'Já instalado.':'Já em uso nesta festa.'):'Comprado, aguardando montagem.':'');

   const qtySelected=Number(quantity.value)||1,hasUnits=Boolean(c.unit&&!c.only);
   quantitySwitch.hidden=!hasUnits;quantity.hidden=true;
   quantityOne.setAttribute('aria-pressed',String(qtySelected===1));quantityTwo.setAttribute('aria-pressed',String(qtySelected===2));
   if(c.unit){
    set(quantityOne,'1 × '+brl(c.unit.price));set(quantityTwo,'Par 2× · '+brl(c.unit.price*2));
    set(pairSuggestion,hasUnits&&c.unit.watts?num(c.unit.watts)+' W por caixa · '+num(c.unit.watts*2)+' W com o par ligado.':'');
   }else set(pairSuggestion,'');
   buy.hidden=!r.item||Boolean(r.installed||c.only);
   buy.disabled=!r.ready;
   set(buy,r.owned&&c.w?'Ir para montagem':c.extra?'Comprar e instalar · '+brl(r.item.price):
      c.unit?'Comprar · '+brl(r.item.price*Number(quantity.value)):r.item?'Comprar · '+brl(r.item.price):'');
   if(r.owned&&c.w&&!r.installed)buy.disabled=false;
   set(pin,pins.includes(c.key)?'Remover da comparação':'Fixar para comparar');
   pin.setAttribute('aria-pressed',String(pins.includes(c.key)));
  }
  function purchase(){
   const c=rowsShown.find(r=>r.key===chosen);
   if(!c)return;
   const qty=c.unit?Number(quantity.value):1,offer=assess(c,qty);
   if(c.w&&offer.owned&&!offer.installed){goMount('legacy');return;}
   if(!offer.ready)return;
   if(c.unit){
    pendingPurchase={key:c.key,previous:new Set(v.model.own.map(u=>u.id)),station};
    acts.buy(c.unit.sku,qty);notePurchase();
   }else if(c.w){
    pendingPurchase={key:c.key,native:c.w.id,station};
    $('rave-buy-'+c.w.id)?.click();
   }else if(c.extra)$('rave-'+c.extraId)?.click();
  }
  function notePurchase(){
   const p=pendingPurchase;if(!p||p.station!==station)return;let found;
   if(p.native){
    if(v.kit.owned.includes(p.native))found={legacy:p.native};
   }else{
    const got=v.model.own.filter(u=>u.key===p.key&&!p.previous.has(u.id));
    if(got.length)found={unit:got[0].id};
   }
   if(found){lastCreated=found;pendingPurchase=null;}
  }

  function goMode(id,into=false){
   if(mode===id&&!into)return;
   detachedPreview=false;mountHint='';mode=id;acts.cancel();draw();
   if(into)focusOn(id==='shop'?search:id==='mount'?mountTabs[mountMode]:tabs[id]);
  }
  function goMount(id){
   mountMode=id;mode='mount';detachedPreview=false;mountHint='';acts.cancel();draw();focusOn(mountTabs[id]);
  }
  function selectMount(id){
   unitId=id;bayId='';baySig='';inventorySig='';goMount('units');focusOn(inventory);
  }
  function partGroup(title){
   const el=make('section','','wb-group');el.append(make('h3',title));overview.append(el);
   return el;
  }
  function perUnit(u,p){
   if(!p)return 'No depósito';
   if(!u.watts)return 'Instalada · sem alimentação';
   if(!p.on)return 'Instalada · desligada';
   if(v.model.state.off[u.circuit])return 'Ligada · circuito isolado';
   if(v.op.tripped||!v.op.fuelMl)return 'Ligada · sem energia';
   return 'Energizada';
  }
  function powerRemark(){
   const op=v.op,free=op.generatorWatts-op.demandWatts;
   return op.tripped?'Disjuntor desarmado':!op.fuelMl?'Sem combustível':free<0?'Sobrecarga de '+kw(-free):'Folga de '+kw(free);
  }
  function powerGroup(){
   const op=v.op,g=partGroup('Quadro da clareira');
   g.append(make('p',kw(op.demandWatts)+' em uso de '+kw(op.generatorWatts)));
   const meter=make('progress');meter.max=op.generatorWatts;meter.value=Math.min(meter.max,op.demandWatts);
   meter.setAttribute('aria-label','Carga atual do gerador');
   meter.toggleAttribute('data-hot',op.tripped||op.demandWatts>op.generatorWatts);
   g.append(meter,make('p',powerRemark()+' · pico previsto '+kw(v.peak),op.tripped||v.peak>op.generatorWatts?'wb-warn':'wb-muted'));
  }
  function unitOverview(){
   const stageBay=b=>b.roles.includes('decor')||b.roles.includes('monitor');
   const visibleBays=C.bays.filter(b=>station==='stage'?stageBay(b):!b.roles.includes('decor'));
   const used=new Map(v.model.own.map(u=>[v.model.state.placed[u.id]?.bay,u]));
   for(const b of visibleBays){
    const title=b.name,u=used.get(b.id),line=make('div','','wb-unitline');
    const g=partGroup(title);
    if(u){
     line.append(make('span',by.get(u.key)?.name||u.sku),btn(null,'Abrir peça',()=>selectMount(u.id)));
     const p=v.model.state.placed[u.id];
     g.append(line,make('p',perUnit(u,p)+' · '+circuitNames[u.circuit],'wb-rule'));
    }else g.append(make('p','Encaixe livre','wb-muted'));
   }
  }
  function drawOverview(){
   const {kit,model,op}=v;
   const tag=JSON.stringify([station,kit.rig.top,kit.rig.bass,kit.rig.stage,kit.rig.art,kit.canopy,kit.lights,kit.laser,kit.vj,
      model.own.map(u=>u.id),model.state.placed,model.state.off,v.isolated,v.auxiliaryOff,op.fuelMl===0,op.tripped,op.generatorWatts,op.demandWatts,v.peak]);
   if(tag!==overviewSignature){
    overviewSignature=tag;overview.replaceChildren();
    powerGroup();
    const rig=kit.rig;
    if(station==='equipment'){
     const native=partGroup('PA inicial · par estéreo');
     const blocked=op.tripped||!op.fuelMl;
     native.append(make('p','2 × '+W.parts[rig.top].name),
       make('p',W.parts[rig.bass].name+(v.isolated?' · isolado no gerador':''),'wb-muted'),
       make('p',(blocked?'Quadro sem alimentação':'Canal principal disponível')+' · '+kit.coverage+'% de alcance estimado','wb-rule'),
       btn(null,'Posicionar ou girar o PA',()=>goMount('legacy')));
    }else{
     const native=partGroup('Palco e cenografia instalados');
     native.append(make('p',W.parts[rig.stage].name),make('p',W.parts[rig.art].name+' · placa original Taiskar PVT','wb-muted'));
     const other=partGroup('Luz, VJ e cobertura');
     const added=Object.keys(stageExtra).filter(x=>kit[x]).map(x=>N.investments[x].label);
     other.append(make('p',added.length?added.join(' · '):'Nenhum adicional instalado.','wb-muted'));
     if(v.auxiliaryOff)other.append(make('p','Circuito auxiliar isolado no gerador.','wb-warn'));
     if(added.length>0&&!v.auxiliaryOff)other.append(make('p','Os efeitos acompanham a situação da pista.','wb-rule'));
    }
    unitOverview();
   }
   const next=v.repRoad?.find(x=>!x.done);
   set(overviewEnd,next?'Próximo marco nesta festa: '+next.label+' ('+next.value+'/'+next.target+') · +'+next.pts+' rep.':'');
  }
  function currentUnits(){
   return v.model.own.filter(u=>station==='stage'?(u.role==='decor'||u.role==='monitor'):u.role!=='decor');
  }
  function drawMount(){
   const {model,op}=v;
   for(const [id,b]of Object.entries(mountTabs)){
    b.hidden=id==='recipes'&&station==='stage';
    b.setAttribute('aria-pressed',String(mountMode===id));
    mountSections[id].hidden=mountMode!==id;
   }
   set(mountTabs.legacy,station==='equipment'?'PA inicial':'Palco e luz');
   mountHeader.hidden=isPlacing==='legacy';
   const old=legacySlots.get(station);
   if(old)old.hidden=mountMode!=='legacy';
   const groupStage=station==='stage'&&W.all.some(p=>p.station==='stage'&&v.kit.owned.includes(p.id)&&v.kit.rig[p.slot]!==p.id);
   set(legacyHint,isPlacing==='legacy'?'':station==='equipment'?'O par estéreo de base é separado das caixas avulsas. Ajuste aqui posição e giro.':
    groupStage?'Estruturas adquiridas na loja prontas para instalar.':'As estruturas que você comprar na loja aparecem aqui para instalação.'); 
   if(station==='stage'){
    for(const p of W.all.filter(x=>x.station==='stage')){
     $('rave-row-'+p.id)?.toggleAttribute('data-wb-store-only',!v.kit.owned.includes(p.id));
    }
    for(const id of Object.keys(stageExtra))$('rave-'+id)?.setAttribute('data-wb-store-only','');
   }
   if(mountMode==='recipes'&&v.projects){
    offerProjects();drawStageVisual();drawEditor();
   }else if(mountMode==='recipes'||isPlacing==='recipe'){
    const assembly=root.PVT_SOUND_SYSTEMS.get(recipe.value),size=assembly?.dimensions?.[0];
    recipeBtn.disabled=!assembly||size>6.7||!v.ready;
    recipePhoto.hidden=!assembly;
    if(assembly){
     const src=root.PVT_SOUND_SYSTEMS.entries.includes(assembly)&&/^[a-z0-9-]+$/.test(assembly.id)?'/art/pvt-systems/'+assembly.id+'.webp':'';
     photo(recipePhoto,src,'Prévia apenas no local');
     set(recipeInfo,assembly.speakers+' caixas / '+assembly.objects+' peças · '+size+' m. '+(size>6.7?'Não cabe nesta clareira.':'Visualize sem comprar ou instalar.'));
    }else set(recipeInfo,'');
   }
   if(mountMode!=='units'&&!v.preview)return;
   const owns=currentUnits();
   const signature=JSON.stringify(owns.map(u=>[u.id,model.state.placed[u.id]?.bay,perUnit(u,model.state.placed[u.id])]));
   if(signature!==inventorySig){
    inventorySig=signature;inventory.replaceChildren();opt(inventory,'','Escolher unidade');
    for(const [i,u]of owns.entries()){
     const p=model.state.placed[u.id];
     const text=by.get(u.key)?.name||u.sku;
     opt(inventory,u.id,(i+1)+'. '+text+' · '+(p?C.bv.get(p.bay).name+' · ':'')+perUnit(u,p));
    }
   }
   if(!owns.some(u=>u.id===unitId))unitId=owns.at(-1)?.id||'';
   if(inventory.value!==unitId)inventory.value=unitId;
   const u=owns.find(u=>u.id===unitId),p=model.state.placed[unitId];
   const allowed=u?(v.front?.slots?v.front.slots.map(s=>viewSlot(s,u)).filter(s=>s.allowed!==false).map(s=>({id:s.id,name:s.label})):
      C.bays.filter(b=>C.canFit(u,C.mkPose(b.id),root.PVT_SPEAKER_CATALOG)&&!occupied(b.id,unitId))):[];
   const sig=[unitId,...allowed.map(b=>b.id)].join('|');
   if(sig!==baySig){
    baySig=sig;bays.replaceChildren();opt(bays,'','Escolher encaixe');
    for(const b of allowed)opt(bays,b.id,b.name);
    if(!allowed.some(b=>b.id===bayId))bayId=p&&allowed.some(b=>b.id===p.bay)?p.bay:allowed[0]?.id||'';
    bays.value=bayId;
   }
   labels.hidden=!owns.length;unitEmpty.hidden=!!owns.length;unitShop.hidden=!!owns.length;
   unitActions.hidden=!u;bayLabel.hidden=!u;inventory.disabled=v.preview;bays.disabled=v.preview||!allowed.length;
   set(unitFacts,u?perUnit(u,p)+(v.model.state.off[u.circuit]?' no gerador.':' · '+circuitNames[u.circuit])+(!allowed.length?' · Sem encaixe livre.':''):'');
   const quote=v.calc(unitId);
   const hot=quote.now>op.generatorWatts,hotPeak=quote.peak>op.generatorWatts;
   const watch=kw(op.demandWatts)+' em uso / '+kw(op.generatorWatts);
   set(projected,u?watch+(p&&quote.now>op.demandWatts?' · Ao ligar: '+kw(quote.now):'')+
      ' · Pico '+kw(quote.peak)+(hot?' · Sobrecarga: isole carga no gerador.':hotPeak?' · O pico passa do limite.':''):'');
   projected.classList.toggle('wb-warn',hot||hotPeak);
   fit.hidden=!u;fit.disabled=!v.ready||!u||!bayId;
   set(fit,p?'Ajustar encaixe':'Ver prévia no local');
   withdraw.hidden=!p;withdraw.disabled=!v.ready||!!v.preview;
   energize.hidden=!p||!u?.watts;energize.disabled=!v.ready||!!v.preview||!p||(!p.on&&hot);
   set(energize,p?.on?'Desligar unidade':'Ligar unidade');

   override.hidden=!p||p.on||!hot;override.disabled=!v.ready||!!v.preview;
   unitBlock.toggleAttribute('data-aligning',Boolean(v.front?.preview)&&!detachedPreview&&mountMode==='units');
   set(frontMessage,mountHint||(!u?'Selecione ou compre uma unidade para usar os encaixes.':'Clique num encaixe na imagem para abrir a prévia sem instalar.'));
   if(mountMode==='units'){drawStageVisual();drawEditor();}
  }
  function hide(){ 
   if(!station)return;
   const focused=box.contains(document.activeElement);
   const old=legacySlots.get(station);old.hidden=true;
   originalSections.get(station).append(old);
   box.hidden=true;
   panel.removeAttribute('data-workbench');panel.removeAttribute('data-placing');panel.removeAttribute('data-wb-placement');
   panel.removeAttribute('role');panel.removeAttribute('aria-modal');panel.removeAttribute('aria-labelledby');
   notice.removeAttribute('aria-hidden');notice.style.removeProperty('visibility');
   station='';wasPlacing='';isPlacing='';
   if(focused)focusOn(returnFocus===document.body?$('scene'):returnFocus||$('scene'));
   returnFocus=null;
  }
  function open(){
   if(station)hide();
   station=v.focus;
   returnFocus=document.activeElement;
   const rootSection=originalSections.get(station);
   rootSection.prepend(box);
   legacy.append(legacySlots.get(station));
   box.hidden=false;detachedPreview=false;mountHint='';
   panel.dataset.workbench=station;panel.setAttribute('role','dialog');
   panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby',title.id);
   notice.setAttribute('aria-hidden','true');notice.style.visibility='hidden';
   mode='home';mountMode='units';chosen='';pins=[];comparing=false;
   quantity.value='1';search.value='';recipe.value='';unitId='';bayId='';
   priceSignature='';inventorySig='';overviewSignature='';compareStamp='';baySig='';pendingPurchase=null;lastCreated=null;
   fullScope=false;scope.setAttribute('aria-pressed','false');set(scope,'Ver acervo completo');
   for(const p of Object.values(panes))p.scrollTop=0;
   makeCatalog();
   set(title,station==='stage'?'Oficina da cabine':'Oficina de PA');
   root.requestAnimationFrame(()=>{if(station&&mode==='home')focusOn(tabs.home);});
  }
  function draw(){
   if(!v||defining)return;
   gen.hidden=v.focus!=='generator';
   if(!gen.hidden&&v.model){
    const {op,model}=v;
    set(genLoad,kw(op.demandWatts)+' / '+kw(op.generatorWatts)+' · pico '+kw(v.peak)+' · '+(op.tripped?'desarmado':'quadro disponível'));
    for(const c of C.ordered){
     const n=model.own.filter(u=>u.circuit===c&&model.state.placed[u.id]?.on).length;
     const b=circuits[c];set(b,(model.state.off[c]?'Religar ':'Isolar ')+({grave:'graves novos',tops:'tops novos',monitor:'retornos'})[c]);
     b.disabled=!n||!v.ready;
    }
   }
   if(!originalSections.has(v.focus)||!v.model||!v.kit){hide();return;}
   if(station!==v.focus){
    defining=true;try{open();}finally{defining=false;}
   }
   const op=v.op;
   notePurchase();
   isPlacing=v.legacyFitting?'legacy':v.preview?'unit':v.blueprint&&!v.plan?'recipe':'';
   if(isPlacing!=='unit')detachedPreview=false;
   const dock=isPlacing==='recipe'||isPlacing==='unit'&&(detachedPreview||!v.front);
   panel.toggleAttribute('data-placing',dock||isPlacing==='legacy');
   if(dock||isPlacing==='legacy')panel.dataset.wbPlacement=isPlacing;
   else panel.removeAttribute('data-wb-placement');
   if(isPlacing==='legacy'){mode='mount';mountMode='legacy';}
   placing.hidden=!dock;nav.hidden=dock||isPlacing==='legacy';foot.hidden=dock||isPlacing==='legacy';
   backVisual.hidden=!(dock&&v.front&&isPlacing==='unit');
   const writes=v.notice||'';
   if(writes!==noticeSignature){noticeSignature=writes;set(toast,writes);}
   danger.hidden=!v.pending||Boolean(isPlacing);
   confirmLegacy.disabled=!v.ready;
   set(confirmLegacy,'Instalar '+(v.pending||'')+' mesmo assim');
   for(const [id,b]of Object.entries(tabs)){
    const selected=id===mode;
    panes[id].hidden=dock||!selected;
    b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;
   }
   set(money,'Caixa '+brl(v.cash));
   set(rep,'◆ Reputação '+v.n.reputation+' / 100');
   set(load,op.tripped?'Quadro desarmado':kw(op.demandWatts)+' / '+kw(op.generatorWatts));
   if(mode==='home')drawOverview();
   const current=JSON.stringify([v.n.night,v.n.reputation,v.cash,v.ready,v.kit.owned,v.kit.lights,v.kit.laser,v.kit.vj,v.kit.canopy,
      v.kit.rig.top,v.kit.rig.bass,v.kit.rig.stage,v.kit.rig.art,v.model.own.length,v.model.state.placed,lastCreated]);
   if(mode==='shop'&&current!==priceSignature){priceSignature=current;drawShop();}
   if(mode==='mount'||isPlacing)drawMount();
   if(isPlacing==='unit'){
    const u=v.model.own.find(u=>u.id===unitId);
    set(placingTitle,(u?by.get(u.key)?.name:'Unidade')+' · '+(C.bv.get(bayId)?.name||'prévia'));
    set(placingHelp,'Setas movem · Q/R giram · Enter confirma. A prévia não escreve nem toca.');
   }else if(isPlacing==='recipe'){
    set(placingTitle,root.PVT_SOUND_SYSTEMS.get(recipe.value)?.name||'Projeto de PA');
    set(placingHelp,'A montagem-modelo não compra, instala ou liga equipamentos.');
   }
   move.hidden=isPlacing!=='unit';confirmInstall.hidden=isPlacing!=='unit';confirmInstall.disabled=!v.ready;
   if(isPlacing!==wasPlacing){
    if(isPlacing==='unit')focusOn(dock?confirmInstall:changeFields.x.box);
    else if(isPlacing==='recipe')focusOn(cancel);
    else if(isPlacing==='legacy')focusOn($('rave-accept'));
    else if(wasPlacing==='unit'&&mode==='mount')focusOn(energize.hidden||energize.disabled?fit:energize);
    else if(wasPlacing==='recipe')focusOn(recipeBtn);
    else if(wasPlacing==='legacy')focusOn($('rave-move'));
    wasPlacing=isPlacing;
   }
   set(footerContext,mode==='shop'?'Valor em reais. Reputação é requisito, não desconto.':
      mode==='mount'?'Ajuste o encaixe antes de ligar a unidade.':'Carga e ocupação refletem a festa em tempo real.');
   set(footHint,'Tab navega · Esc fecha');
  }
  function focusables(){
   return [...box.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')]
     .filter(n=>n.tabIndex>=0&&n.getClientRects().length>0);
  }
  function stop(e,prevent=true){if(prevent)e.preventDefault();e.stopImmediatePropagation();}
  function nextCard(e,b){
   const buttons=[...cards.querySelectorAll('.wb-card')];
   const at=buttons.indexOf(b);if(at<0)return false;
   const r=b.getBoundingClientRect();
   const horizontal=e.code==='ArrowRight'||e.code==='ArrowLeft';
   const dir=['ArrowRight','ArrowDown'].includes(e.code)?1:-1;
   const n=horizontal?buttons[at+dir]:buttons.map(x=>[x,x.getBoundingClientRect()]).filter(([x,s])=>
     x!==b&&(s.top-r.top)*dir>4).sort(([,a],[,c])=>Math.abs(a.top-r.top)-Math.abs(c.top-r.top)||Math.abs(a.left-r.left)-Math.abs(c.left-r.left))[0]?.[0];
   if(n){focusOn(n);n.scrollIntoView({block:'nearest'});}
   return true;
  }
  handleKeys=e=>{
   if(!station||box.hidden||e.altKey||e.ctrlKey||e.metaKey)return;
   const target=e.target;
   const typing=target?.matches?.('input,textarea,[contenteditable]');
   if(e.code==='Tab'){
    const controls=focusables();if(!controls.length){stop(e);return;}
    const i=controls.indexOf(document.activeElement),last=controls.length-1;
    if(i<0||(e.shiftKey&&i===0)||(!e.shiftKey&&i===last)){
     focusOn(controls[e.shiftKey?last:0]);stop(e);return;
    }
    stop(e,false);return;
   }
   if(e.code==='Escape'){
    if(e.repeat){stop(e);return;}
    if(isPlacing==='legacy')return; // Original editKey owns Escape in base PA alignment.
    if(isPlacing||v.plan&&mode==='mount'&&mountMode==='recipes'){stop(e);detachedPreview=false;acts.cancel();draw();return;}
    if(mode==='shop'&&(chosen||comparing)){stop(e);clearDetail(true);return;}
    stop(e);close.click();return;
   }

   if(typing&&box.contains(target)){
    if(e.code==='Enter'&&target.closest?.('.wb-transform')){stop(e);target.blur();return;}
    stop(e,false);return;
   }
   if(target?.tagName==='SELECT')return;
   if(target?.getAttribute?.('role')==='tab'&&['ArrowLeft','ArrowRight','Home','End'].includes(e.code)){
    const ids=Object.keys(tabs),i=ids.indexOf(mode);
    const n=e.code==='Home'?0:e.code==='End'?2:(i+(e.code==='ArrowLeft'?2:1))%3;
    stop(e);goMode(ids[n]);focusOn(tabs[ids[n]]);return;
   }
   if(isPlacing==='unit'){
    const steps={ArrowLeft:[-25,0,0],ArrowRight:[25,0,0],ArrowUp:[0,-25,0],ArrowDown:[0,25,0],KeyQ:[0,0,-5],KeyR:[0,0,5]};
    if(steps[e.code]){stop(e);acts.nudge(...steps[e.code]);return;}
    if(e.code==='Enter'&&target?.tagName!=='BUTTON'){stop(e);if(!confirmInstall.disabled)acts.install();return;}
   }
   if(target?.classList?.contains('wb-card')&&/^Arrow/.test(e.code)&&nextCard(e,target))stop(e);
  };
  return Object.freeze({update(next){v=next;draw();}});
 }
 root.PVT_RAVE_CATALOG_UI=Object.freeze({create});
})(globalThis);
