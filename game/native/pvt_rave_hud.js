/* One shell, one camera, one inspector. All editing grips and purchase slots
 * are projected on the actual scene. The DOM never simulates a second stage. */
(function(root){
  'use strict';
  const {css,icon:I,glyphPath,logo,money:R,kw,dec,time,safe:E}=root.PVT_RAVE_THEME;
  const P=root.PVT_RAVE_PANELS,{button:B,main,stats,row,head,sub}=P;
  const S=root.PVT_RAVE_SITE;
  const C=root.PVT_RAVE_CATALOG,M=root.PVT_RAVE_WORKBENCH,W=root.PVT_RAVE_WORKSHOP,N=root.PVT_RAVE_NIGHTS;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const groveTabs=['bosque','bosque-pa','bosque-generator'];
  const tabs=[['overview','Recinto'],['stage','Palco'],['audio','PA'],['bosque','Bosque'],['show','Luz e arte'],['land','Terreno'],['depot','Depósito'],['region','Região']];
  const coast=root.PVT_RAVE_STANDARD_MAPS?.stage?.region??root.PVT_RAVE_LITORAL;
  const headingPath=glyphPath('heading');
  const stationNames={bosque:'Palco do Bosque','bosque-pa':'PA do Bosque','bosque-generator':'Gerador Secundário',bar:'Bar',food:'Food Truck',wc:'Banheiros',gate:'Portaria',generator:'Gerador',office:'Central de comando',circus:'Circo',depot:'Depósito'};
  const glyph=(id,g,title,value='',cls='icon')=>B(id,I(g,17),cls,true,value,title);
  function create(a){
    const doc=root.document,box=doc.createElement('div'),style=doc.createElement('style');
    style.textContent=css+(root.PVT_RAVE_PLANNER?.css||'')+"\n #r9 .grove-tabs,#r9 .grove-bands,#r9 .grove-tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:.35rem 0}\n #r9 :is(.grove-tabs,.grove-bands,.grove-tools) .action{padding:6px 4px;min-height:34px;font-size:12px}\n #r9 .grove-bands{grid-template-columns:repeat(5,minmax(0,1fr))}\n #r9 .grove-bands .action{font-size:clamp(10px,1.05vw,12px)}\n #r9 .grove-move{grid-template-columns:repeat(4,minmax(0,1fr))}\n #r9 .grove-racks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}\n #r9 .grove-rack{display:grid;gap:4px;min-width:0}\n #r9 .grove-level-button{min-width:0;min-height:44px;text-align:left;padding:5px 7px;color:var(--ink,#eff9f7);border:1px solid #a9d7e338;background:#10252f;border-radius:6px}\n #r9 .grove-level-button strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:600}\n #r9 .grove-level{display:block;color:#b4dadc;font-size:10px;letter-spacing:.025em}\n #r9 .grove-level-button.selected{border-color:var(--ui-cyan);background:var(--ops-choice)}\n #r9 .grove-level-button:is(:hover,:focus-visible):not(:disabled){border-color:var(--ui-cyan)}\n #r9 .grove-level-button:disabled{opacity:.43}\n #r9 .oc-main.grove-secondary>section{margin-bottom:12px;padding:12px;background:#10232c;border:1px solid #78a8bd3a;border-radius:8px}"+`
 #r9 .first-plan{position:absolute;z-index:4;left:50%;top:var(--rail);margin-left:-20px;
 width:40px;height:40px;padding:0;display:grid;place-items:center;pointer-events:auto;
 border:1px solid #a6d7e44a;border-radius:7px;background:#0b1921ec;color:var(--ui-cyan,#a4e8e1);box-shadow:var(--shadow)}
#r9 .first-plan[hidden]{display:none!important}
#r9 .first-plan[data-locked]{pointer-events:none}
#r9 .first-plan:is(:hover,:focus-visible){color:#e4fffa;background:#142b34;border-color:#abe9e59c}
#r9 .first-plan:focus-visible{outline:2px solid #aae8e0;outline-offset:2px}
@media(max-width:700px){#r9 .first-plan{top:calc(var(--rail) + 80px)}}
@media(max-width:460px){#r9 .first-plan{top:calc(var(--rail) + 96px)}}
 #r9 .audience{position:absolute;left:var(--rail);bottom:calc(var(--rail) + 39px);width:max-content;
 padding:8px 10px 7px;background:#0b1921ec;border:1px solid #a6d7e433;border-radius:7px;
 box-shadow:var(--shadow);z-index:3;color:#e8f4f8;pointer-events:auto}
#r9 .audience h2{font:650 10px/1.15 var(--head);margin:0 0 7px;color:#b3cbd5;text-transform:uppercase;letter-spacing:.09em}
#r9 .audience-grid{display:grid;grid-template-columns:repeat(4,39px);gap:3px;text-align:center}
#r9 .audience-slot{--meter:#86dbe1;display:grid;justify-items:center;align-content:end;gap:4px;position:relative;border-radius:3px}
#r9 .audience-slot:focus-visible{outline:1px solid var(--meter);outline-offset:1px}
#r9 .audience-slot[data-kind="bar"]{--meter:#eabd78}
#r9 .audience-slot[data-kind="food"]{--meter:#f19e96}
#r9 .audience-slot[data-kind="wc"]{--meter:#b9a8f4}
#r9 .audience-level{font:650 10px/1 var(--body);color:#e8f4f8}
#r9 .audience-rail{position:relative;display:block;width:11px;height:39px;border-radius:3px;overflow:hidden;
 background:#102530;border:1px solid #c5e3f63d}
#r9 .audience-fill{display:block;position:absolute;inset:0;transform-origin:bottom;transition:transform .3s ease;
 background:linear-gradient(0deg,color-mix(in srgb,var(--meter),#15262d 36%),var(--meter))}
#r9 .audience-rail::after{position:absolute;inset:0;content:"";background:repeating-linear-gradient(to top,#0b192149 0 1px,transparent 1px 25%)}
#r9 .audience-slot[data-empty] .audience-rail{background:#101d25}
#r9 .audience-slot[data-low] .audience-rail{border-color:var(--meter)}
#r9 .audience-label{font:600 10px/1 var(--body);color:var(--meter);display:grid;justify-items:center;gap:3px}
#r9 .audience-label svg{width:14px;height:14px}
#r9 .audience-tip{display:none;position:absolute;left:-4px;bottom:calc(100% + 9px);width:max-content;max-width:min(216px,58vw);padding:6px 8px;
 border:1px solid #9bd5e64f;background:#081820;color:#e0edf3;border-radius:5px;text-align:left;font:500 11px/1.3 var(--body);pointer-events:none}
#r9 .audience-slot:hover .audience-tip,#r9 .audience-slot:focus-visible .audience-tip{display:block}
#r9 .alerts{position:absolute;left:var(--rail);top:calc(var(--rail) + 53px);z-index:4;
 display:grid;gap:4px;justify-items:start;max-width:min(345px,47vw)}
#r9 .day-plan{display:flex;align-items:center;gap:6px;pointer-events:auto;flex-wrap:wrap}
#r9 .day-plan:empty{display:none}
#r9 .day-plan .hour-chip,#r9 .day-plan .hour-main{min-height:35px;padding:7px 11px;display:inline-flex;align-items:center;gap:7px;font:600 12px/1.25 var(--head);background:#0c1b24eb;color:#e3f1f4;border:1px solid #93cfd244;border-radius:7px;box-shadow:var(--shadow)}
#r9 .day-plan button.hour-main{background:#a8e7d9;color:#092125;border-color:#dbfff67d}
#r9 .day-plan button.hour-main:enabled:hover{color:#092125;background:#d2fff5}
#r9 .day-plan .hour-chip svg{color:#94e0d9}
#r9 .p-body .stats.results{grid-template-columns:1fr 1fr 1fr}
#r9 .p-body .stats.results .statbox+.statbox{padding-left:10px;border-left:1px solid var(--line)}
#r9 .previous-goals{display:grid;gap:6px;font-size:13px}
#r9.in-console .foot,#r9.in-console .tips{display:none}
#r9.in-console .toast{left:var(--rail);max-width:calc(100vw - 2 * var(--rail));right:auto;transform:none}
@media(max-width:670px){
 #r9 .watch .time{display:flex}
 #r9 .watch .time+span{display:inline-block}
 #r9 .top{gap:5px}
 #r9 .watch .stat{padding:0 5px;font-size:12px;gap:4px}
 #r9 .watch .stat svg{width:14px}
 #r9 .deck>button.load{font-size:12px;padding:0 5px}
}
@media(max-width:590px){
 #r9 .top{display:grid;justify-content:start;justify-items:start;gap:4px;right:var(--rail)}
 #r9 .top .watch{min-height:34px;padding:0 3px;max-width:calc(100vw - 57px)}
 #r9 .watch .stat{font-size:12px;padding:0 5px}
 #r9 .watch .stat.time,#r9 .watch .stat.money{white-space:nowrap}
 #r9 .top .deck{min-height:35px;max-width:calc(100vw - 14px);padding:2px 3px}
 #r9 .deck .track{display:block;max-width:36vw;font-size:11px}
 #r9 .mixer summary{height:33px;width:35px}
 #r9 .alerts{top:calc(var(--rail) + 80px);max-width:calc(100vw - 14px);z-index:4}
 #r9 .day-plan .hour-chip,#r9 .day-plan .hour-main{font-size:11px;min-height:31px;padding:5px 9px}
 #r9 .panel{top:calc(var(--rail) + 79px);width:calc(100vw - 2 * var(--rail));max-width:none}
 #r9 .panel .p-head{padding:10px 13px}
 #r9 .panel .p-head h2{font-size:20px}
 #r9 .mark{font-size:11px}
 #r9 .audience{bottom:var(--rail);right:auto;left:var(--rail);height:auto}
 #r9 .help{display:none}
 #r9 .audience-grid{grid-template-columns:repeat(4,34px);gap:2px}
 #r9 .audience-rail{height:22px}
 #r9 .audience h2{display:none}
 #r9 .toast{min-width:0;max-width:calc(100vw - 16px);font-size:12px}
 #r9 .context{max-width:calc(100vw - 20px)}
 #r9 .panel .p-body .stats.results .num{font-size:16px}
}
@media(max-width:410px){
 #r9 .watch .stat{font-size:11px;padding:0 4px}
 #r9 .watch .stat.land,#r9 .watch .stat.land+span{font-size:10px}
 #r9 .watch .stat.star svg{display:none}
 #r9 .watch .stat.people{white-space:nowrap}
 #r9 .watch .stat.money svg{display:none}
 #r9 .watch>span.divider:last-child{display:none}
 #r9 .toast{font-size:11px}
}
#r9 .alerts .call{position:relative;inset:auto;max-width:100%}
#r9 .stock-alerts{display:grid;gap:4px}
#r9 .world-alerts{position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden}
#r9 .world-alert{position:absolute;top:0;left:0;display:grid;place-items:center;width:27px;height:27px;
 border:1px solid #ff8a78a8;border-radius:7px;background:#201a20f2;color:#ff8b7e;
 box-shadow:0 0 16px #bd514139,0 3px 9px #05070ab8;font:750 19px/1 var(--head);opacity:0;
 transform:translate3d(-100px,-100px,0);transform-origin:50% 100%;transition:opacity .12s;will-change:transform,opacity}
#r9 .world-alert::after{content:"";width:5px;height:5px;position:absolute;bottom:-4px;background:#20191e;
 border-right:1px solid #ff8a78a8;border-bottom:1px solid #ff8a78a8;transform:rotate(45deg)}
#r9 .world-alert .oc-miss{position:absolute;right:-6px;top:-5px;background:#6a3432;border:1px solid #f58773;
 color:#ffe2da;font:650 9px/12px var(--head);padding:0 3px;border-radius:6px;}
#r9 .world-alerts[hidden]{display:none}
#r9 .stock-alert{pointer-events:auto;justify-content:flex-start;gap:7px;min-height:34px;max-width:min(260px,47vw);
 padding:3px 8px 3px 4px;background:#10202aec;border:1px solid #eabb795e;border-radius:5px;
 font:600 12px/1.18 var(--body);box-shadow:0 3px 9px #0004;color:#f5e5ce}
#r9 .stock-alert .service-art{width:23px;height:23px;background:#d9c4a313;animation:rave-stock-pulse 2.5s ease-in-out infinite}
#r9 .stock-alert .service-art svg{width:23px;height:23px}
#r9 .stock-alert .stock-n{font-size:10px;font-weight:500;color:#cabca6}
#r9 .stock-alert>svg:last-child{margin-left:auto;color:#d2ba99}
@keyframes rave-stock-pulse{0%,100%{opacity:.8}50%{opacity:1;background-color:#d9c4a34a}}
@media(max-height:540px){#r9 .audience-rail{height:28px}#r9 .audience{bottom:calc(var(--rail) + 30px)}}
@media(prefers-reduced-motion:reduce){#r9 .stock-alert .service-art{animation:none}}
`+`

#r9 .service-status{display:flex;align-items:center;gap:10px;min-height:38px;font:600 15px/1.25 var(--head)}
#r9 .service-status svg{flex:none;color:var(--accent)}
#r9 .service-status.hot svg{color:inherit}
#r9 .service-status .sub{margin-top:3px}
#r9 .service-catalog{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#r9 .service-card{box-sizing:border-box;min-width:0;padding:8px;border:1px solid var(--line);border-radius:5px;background:#a5d4e006;
 display:grid;grid-template-rows:minmax(48px,auto) auto auto;gap:5px;align-content:space-between}
#r9 .service-product{display:flex;align-items:center;gap:5px;min-width:0}
#r9 .service-product h3{font:650 13px/1.2 var(--head);margin:0 0 4px;color:var(--paper);overflow-wrap:anywhere}
#r9 .service-product .sub,#r9 .service-product .hot{font-size:11px;display:block}
#r9 .service-art{flex:none;width:32px;height:36px;display:grid;place-items:center;background:#83acba10;border-radius:4px}
#r9 .service-art svg{width:31px;height:31px}
#r9 .service-sell{display:flex;flex-direction:column;gap:3px}
#r9 .service-sell>.sub{font-size:11px;margin:0}
#r9 .service-price{display:grid;grid-template-columns:29px minmax(0,1fr) 29px;align-items:center;text-align:center;gap:2px}
#r9 .service-price .icon{width:29px;height:30px;padding:0;display:grid;place-items:center}
#r9 .service-price .num{font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums;color:#a6e1e4}
#r9 .service-order .offer{display:flex;width:100%;min-height:32px;font-size:10px;line-height:1.18;gap:4px;padding:5px}
#r9 .service-order .offer .num{font-size:11px;white-space:nowrap;color:#e6bc94}
#r9 .service-order .offer .stack{min-width:0}
#r9 .service-catalog button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
@media(max-width:400px){#r9 .service-catalog{grid-template-columns:minmax(0,1fr)}}

#r9 .splash.slots-mode{display:block;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
#r9 .splash.slots-mode[hidden]{display:none}
#r9 .slots-mode .intro{width:min(628px,calc(100% - 14vw));max-width:none;min-height:100%;display:flex;flex-direction:column;
 justify-content:center;box-sizing:border-box;padding:clamp(34px,8vh,96px) 0 clamp(28px,6vh,76px)}
#r9 .slots-mode .intro h1{margin:clamp(25px,5vh,62px) 0 clamp(18px,3vh,35px)}
#r9 .splash h1.rave-brand{width:100%;flex:none;line-height:1}
#r9 .splash .rave-brand img{display:block;width:min(100%,clamp(206px,19vw,272px));height:auto}
#r9 .slots-mode[data-screen]:not([data-screen="root"]) .rave-brand img{width:min(100%,206px)}
#r9 .splash .rave-publisher{position:absolute;inset:auto max(var(--rail),env(safe-area-inset-right)) max(var(--rail),env(safe-area-inset-bottom)) auto;
 width:clamp(99px,10.4vw,160px);pointer-events:none}
#r9 .splash .rave-publisher img{display:block;width:100%;height:auto}
@media(max-width:900px){
 #r9 .splash{display:flex;flex-direction:column;align-items:stretch;overflow:auto;overscroll-behavior:contain}
 #r9 .splash .intro,#r9 .splash.slots-mode .intro{min-height:calc(100% - 46px);box-sizing:border-box;padding-bottom:12px}
 #r9 .splash .rave-publisher{position:static;flex:none;margin:0 max(var(--rail),env(safe-area-inset-right)) max(var(--rail),env(safe-area-inset-bottom)) auto}
}
#r9 .slots-mode[data-screen="new"] .intro h1,#r9 .slots-mode[data-screen="continue"] .intro h1{max-width:412px;margin-block:clamp(15px,3vh,32px)}
#r9 .slots-mode .save-splash{width:100%;max-width:608px}
#r9 .slots-mode .save-splash p{max-width:430px;margin:0 0 clamp(18px,3.6vh,38px);line-height:1.5}
#r9 .slots-mode .save-splash h2{margin:0 0 7px;color:var(--paper);font-size:clamp(24px,3vw,31px)}
#r9 .slots-mode .save-splash h2:focus-visible{outline:none}
#r9 .slots-mode .save-splash .save-caption{font-size:14px;margin:0 0 17px;color:#bdd2db}
#r9 .slots-mode .save-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:10px;margin:0}
#r9 .slots-mode .save-choice{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:9px;width:100%;min-height:76px;text-align:left;
 border:1px solid #92b6c464;background:#10232dea;padding:13px 15px;border-radius:6px;color:#ecf6f7}
#r9 .slots-mode .save-choice.prime{background:#a6e1e4;border-color:#a6e1e4;color:#10222a}
#r9 .slots-mode .save-choice:hover:enabled{background:#183945;border-color:#9fd7dc;color:#fff}
#r9 .slots-mode .save-choice.prime:hover:enabled{background:#caeff0;border-color:#caeff0;color:#10222a}
#r9 .slots-mode .save-choice strong{display:block;font:650 17px/1.18 var(--head)}
#r9 .slots-mode .save-choice small{display:block;font:500 12px/1.26 var(--body);margin-top:5px;color:#c4d6db}
#r9 .slots-mode .save-choice.prime small{color:#284950}
#r9 .slots-mode .save-choice svg{flex:none}
#r9 .slots-mode .save-list{margin:0;padding:0 3px 3px;list-style:none;display:grid;gap:8px;max-height:min(35vh,305px);min-height:72px;overflow:auto;
 scrollbar-color:#708e9a #152733;scrollbar-width:thin}
#r9 .slots-mode .save-record{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px 14px;min-height:76px;
 padding:9px 13px;text-align:left;border:1px solid #90b7c24e;border-radius:6px;background:#12242feF;color:#eef8fa}
#r9 .slots-mode .save-record:hover:enabled{background:#1c3845;border-color:#8ccad4;color:#fff}
#r9 .slots-mode .save-record[disabled]{opacity:.82;cursor:not-allowed}
#r9 .slots-mode .save-summary{display:grid;gap:5px;min-width:0}
#r9 .slots-mode .save-labels{display:flex;align-items:center;flex-wrap:wrap;gap:5px 8px}
#r9 .slots-mode .save-name{font:500 11px/1.2 var(--body);color:#b8cbd3}
#r9 .slots-mode .save-chip{justify-self:start;white-space:nowrap;padding:3px 6px;border-radius:3px;background:#99dace20;color:#bbeddf;
 font:650 10px/1.1 var(--head);letter-spacing:.06em;text-transform:uppercase}
#r9 .slots-mode .save-chip.festival{background:#e9b49825;color:#ffd5ba}
#r9 .slots-mode .save-facts{font:500 14px/1.25 var(--body);color:#eef7fa;overflow-wrap:anywhere}
#r9 .slots-mode .save-balance{display:flex;align-items:center;gap:10px;font:650 15px/1.2 var(--head);white-space:nowrap;color:#c7ebee}
#r9 .slots-mode .save-empty{padding:13px 14px;border:1px dashed #91b8c66c;border-radius:6px;color:#d8e7ec;font-size:14px;line-height:1.4}
#r9 .slots-mode .save-back{margin-top:14px;padding:8px 9px;justify-content:flex-start;color:#c3d8e1;border-radius:4px}
#r9 .slots-mode .save-back:hover:enabled{background:#193341;color:#fff}
#r9 .slots-mode .save-error{color:#ffd0af;font:600 13px/1.4 var(--body);margin-top:10px}
#r9 .slots-mode .save-splash button:focus-visible{outline:2px solid #e4fcfa;outline-offset:2px}
@media(max-width:520px){
 #r9 .slots-mode .intro{margin-left:5vw;width:calc(100% - 10vw);padding-top:48px}
 #r9 .slots-mode .save-choices{grid-template-columns:minmax(0,1fr);gap:8px}
 #r9 .slots-mode .save-choice{min-height:64px}
 #r9 .slots-mode .save-list{max-height:39vh}
}
@media(max-height:540px){
 #r9 .slots-mode .intro{padding-top:32px}
 #r9 .slots-mode[data-screen] .intro h1{margin-block:13px}
 #r9 .splash .rave-brand img,#r9 .slots-mode[data-screen]:not([data-screen="root"]) .rave-brand img{width:min(100%,202px)}
 #r9 .slots-mode .save-list{max-height:43vh}
}
@media(max-width:520px) and (max-height:540px){
 #r9 .slots-mode .intro{padding-top:24px}
}`+
      '#r9 .pose-fields{padding:8px;margin:0;border:1px solid var(--line);border-radius:6px;min-width:0}'+
      '#r9 .pose-fields legend{padding:0 4px;color:#a9c2cc;font-size:12px}'+
      '#r9 .pose-fields>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}'+
      '#r9 .pose-fields label{display:grid;gap:3px;font-size:12px}'+
      '#r9 .pose-fields input{box-sizing:border-box;width:100%;min-width:0;padding:5px;background:#101e27;color:inherit;border:1px solid #63808d;border-radius:4px;font:inherit}'+
      '#r9 .pose-fields input:focus-visible{outline:2px solid var(--accent);outline-offset:1px}'+
      '#r9 .pose-fields input:read-only{opacity:.63}';
    style.textContent+=`
#r9 .panel.office-console{width:min(1010px,68vw);top:calc(var(--rail) + 54px);bottom:var(--rail);max-height:none;
 border:1px solid #8fc5cb62;background:linear-gradient(135deg,#172b37f8 0%,#0a1822fe 38%,#111e29fe);
 box-shadow:0 20px 62px #02080bbc;isolation:isolate;border-radius:9px}
#r9 .office-console .p-head{padding:19px 23px;min-height:74px;background:linear-gradient(105deg,#213d49bf,#17272ff2 58%,#2d253bc9)}
#r9 .office-console .p-head>svg{width:28px;height:28px}
#r9 .office-console .p-head h2{font-size:clamp(22px,2.25vw,31px);letter-spacing:-.027em;font-weight:650;margin:0}
#r9 .office-console .p-head .micro{margin-bottom:3px;color:#bddadf}
#r9 .office-console .p-body{overflow:hidden;display:flex;min-width:0}
#r9 .oc-shell{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:174px minmax(0,1fr)}
#r9 .oc-nav{display:flex;flex-direction:column;min-height:0;overflow:auto;background:#0c1b24;border-right:1px solid #89b4c02d;padding:16px 10px 10px;scrollbar-width:thin}
#r9 .oc-brand{padding:3px 7px 14px;font:700 10px/1.2 var(--head);letter-spacing:.14em;color:#c5e5e7;white-space:nowrap}
#r9 .oc-brand span{color:#698a96;margin-inline:3px}
#r9 .oc-navlist{display:grid;gap:4px}
#r9 .oc-navbtn{display:flex;text-align:left;justify-content:flex-start;align-items:center;gap:9px;width:100%;padding:9px 8px;
 border:1px solid transparent;border-left:2px solid transparent;border-radius:4px;background:transparent;color:#c6dade;line-height:1.18;min-height:47px}
#r9 .oc-navbtn>svg{flex:none;color:#88bbc7}
#r9 .oc-navbtn span{display:grid;gap:3px}
#r9 .oc-navbtn strong{font:650 13px/1.12 var(--head);white-space:nowrap}
#r9 .oc-navbtn small{font-size:10px;color:#a1b9c2;white-space:nowrap}
#r9 .oc-navbtn[aria-current]{background:#24424e;border-color:#83c7cc3d;border-left-color:var(--accent);color:#efffff}
#r9 .oc-navbtn:hover{background:#203844}
#r9 .oc-deskstatus{display:flex;gap:6px;align-items:center;margin-top:auto;padding:15px 7px 6px;color:#bfd1d6;font-size:11px;white-space:nowrap}
#r9 .oc-deskstatus i{width:7px;height:7px;border-radius:50%;background:#d9ad7c}
#r9 .oc-deskstatus .live{background:#8ce3bb;box-shadow:0 0 7px #8ce3bb80}
#r9 .oc-main{padding:clamp(13px,2vw,24px);overflow:auto;min-width:0;min-height:0;scrollbar-width:thin;scrollbar-color:#759da7 #142733;overscroll-behavior:contain}
#r9 .hud .oc-main:has([data-film-office]){overflow-x:hidden;touch-action:pan-y}
#r9 .oc-main h3{font:650 17px/1.2 var(--head);color:var(--paper);margin:0;letter-spacing:-.02em}
#r9 .oc-main p{margin:0}
#r9 .oc-hero{display:flex;justify-content:space-between;gap:13px;align-items:flex-end;padding:6px 0 19px}
#r9 .oc-intro{padding:5px 0 18px}
#r9 .oc-main .oc-hero h3,#r9 .oc-main .oc-intro h3{font-size:clamp(24px,3vw,36px);line-height:1.02;margin-bottom:8px}
#r9 .oc-hero p,#r9 .oc-intro p{font-size:13px;color:#bad0d6;max-width:420px}
#r9 .oc-kicker{color:#a6d2d9;margin-bottom:8px;font:700 9px/1 var(--head);letter-spacing:.16em;text-transform:uppercase}
#r9 .oc-hero-status{text-align:right;display:grid;gap:4px;flex:none;border-left:1px solid #91bdc849;padding-left:13px}
#r9 .oc-hero-status span{font:650 10px/1.15 var(--head);color:#a7c5cb;white-space:nowrap}
#r9 .oc-hero-status strong{color:#95dfe0;font:650 clamp(19px,2.2vw,29px)/1 var(--head);letter-spacing:-.045em}
#r9 .oc-kpis{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
#r9 .oc-kpis.oc-headline-kpis{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:13px}
#r9 .oc-kpi{min-width:0;display:grid;align-content:start;gap:4px;padding:11px 12px;background:#6dafbd0d;border:1px solid #84b8c52d;border-radius:5px}
#r9 .oc-kpi span{font-size:11px;color:#b9d0d7;overflow-wrap:anywhere}
#r9 .oc-kpi strong{font:650 clamp(17px,1.8vw,25px)/1.16 var(--head);letter-spacing:-.04em;overflow-wrap:anywhere}
#r9 .oc-kpi small{font-size:10px;color:#a0bec6;line-height:1.2}
#r9 .oc-kpi.danger strong,#r9 .oc-note.danger{color:#ffb397}
#r9 .oc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
#r9 .oc-card{min-width:0;padding:13px;border:1px solid #8ebbc62e;border-radius:6px;background:#172b36a0;display:grid;gap:11px;align-content:start}
#r9 .oc-card-title{display:flex;align-items:center;gap:7px}
#r9 .oc-card-title>svg{color:var(--accent);flex:none}
#r9 .oc-note{font-size:11px;color:#bad0d5;line-height:1.35}
#r9 .oc-readonly{display:flex;gap:8px;align-items:flex-start;color:#ffdeba;background:#be855622;border:1px solid #d2a27257;padding:8px 10px;border-radius:5px;margin-bottom:12px;font-size:12px}
#r9 .oc-readonly svg{flex:none}
#r9 .oc-queues{display:grid;gap:3px}
#r9 .oc-queue{display:grid;grid-template-columns:20px minmax(0,1fr) auto 20px;align-items:center;gap:7px;padding:4px 0;border-bottom:1px solid #a1c7d11c;font-size:12px;min-height:28px}
#r9 .oc-queue:last-child{border-bottom:0}
#r9 .oc-queue>svg{color:#a4cbd5}
#r9 .oc-arrow{width:22px;height:24px;justify-content:center;color:var(--accent);border-radius:3px}
#r9 .oc-arrow:hover{background:#85d4d520}
#r9 .oc-link{justify-content:flex-start;color:#a1dfe0;font-size:12px;gap:5px;width:fit-content;border-radius:3px;padding:4px 0}
#r9 .oc-link:hover{text-decoration:underline}
#r9 .oc-audience{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
#r9 .oc-audience>div{--oc-mark:#8edfe2;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;font-size:11px}
#r9 .oc-audience>div[data-kind="bar"]{--oc-mark:#e5b478}
#r9 .oc-audience>div[data-kind="food"]{--oc-mark:#eea294}
#r9 .oc-audience>div[data-kind="wc"]{--oc-mark:#bbb1ed}
#r9 .oc-audience>div span{display:flex;align-items:center;gap:4px}
#r9 .oc-audience>div strong,#r9 .oc-audience>div span svg{color:var(--oc-mark)}
#r9 .oc-audience .meter{grid-column:1 / -1}
#r9 .oc-audience .meter i{background:var(--oc-mark)}
#r9 .oc-sales{display:flex;justify-content:space-between;align-items:center;gap:5px;font-size:12px;color:#c3d9df}
#r9 .oc-sales strong{font:650 17px/1 var(--head);color:#eef7f9;white-space:nowrap}
#r9 .oc-chart{display:flex;height:9px;background:#7a9ba629;border-radius:3px;overflow:hidden}
#r9 .oc-chart i{flex-basis:0}
#r9 .oc-main [data-stream="gate"]{background:#80cfd1}
#r9 .oc-main [data-stream="bar"]{background:#dcbb8b}
#r9 .oc-main [data-stream="food"]{background:#d7a3cb}
#r9 .oc-main [data-stream="permit"]{background:#91cf99}
#r9 .oc-legend{display:grid;gap:4px;font-size:12px}
#r9 .oc-legend>div{display:grid;grid-template-columns:6px minmax(0,1fr) auto;gap:6px;align-items:center}
#r9 .oc-legend i{width:6px;height:6px;border-radius:2px}
#r9 .oc-legend b{font-weight:650;white-space:nowrap}
#r9 .oc-warnings{display:grid;gap:4px}
#r9 .oc-warning{display:grid;grid-template-columns:auto minmax(0,1fr) auto;width:100%;text-align:left;align-items:center;gap:6px;padding:3px 5px;border-radius:4px;background:#8eb6c409;border:1px solid transparent}
#r9 .oc-warning:hover{border-color:#85d4d561}
#r9 .oc-warning .service-art,#r9 .oc-warning .service-art svg{width:26px;height:26px}
#r9 .oc-warning strong{display:block;font-size:12px}
#r9 .oc-warning small{color:#b9cfd8;font-size:10px}
#r9 .oc-warning.soldout small{color:#ffbd9d}
#r9 .oc-stepper{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;gap:7px;align-items:center;text-align:center}
#r9 .oc-stepper strong{font:650 clamp(24px,3vw,35px)/1.15 var(--head);color:#b2eaec}
#r9 .oc-stepper .icon{width:42px;height:41px;justify-content:center}
#r9 .oc-table{width:100%;border-collapse:collapse;min-width:0;font-size:12px}
#r9 .oc-table thead th{text-align:left;font:650 10px/1.12 var(--head);letter-spacing:.06em;text-transform:uppercase;color:#a5c7d0;padding:6px 5px;white-space:nowrap}
#r9 .oc-table td,#r9 .oc-table tbody th{border-top:1px solid #9ac8d128;padding:9px 5px;text-align:left;font-weight:400;vertical-align:middle}
#r9 .oc-table td{padding-right:10px}
#r9 .oc-table td:last-child,#r9 .oc-table thead th:last-child{padding-right:0}
#r9 .oc-merch{display:flex;align-items:center;gap:8px;min-width:0}
#r9 .oc-merch .service-art{width:43px;height:43px;flex:none;background:#779eaf22}
#r9 .oc-merch .service-art svg{width:39px;height:39px}
#r9 .oc-merch strong{font:650 14px/1.12 var(--head);display:block}
#r9 .oc-merch small{color:#acc6cf;line-height:1.2;font-size:10px}
#r9 .oc-stock{display:grid;gap:4px;font-variant-numeric:tabular-nums;white-space:nowrap;min-width:46px}
#r9 .oc-stock.danger{color:#ffb397}
#r9 .oc-price{display:grid;grid-template-columns:30px minmax(30px,1fr) 30px;gap:3px;align-items:center;text-align:center;white-space:nowrap}
#r9 .oc-price .icon{width:30px;height:35px;justify-content:center;padding:0}
#r9 .oc-price strong{color:#b3e6e7;white-space:nowrap}
#r9 .oc-buy{width:100%;display:flex;justify-content:space-between;gap:4px;min-height:34px;padding:4px 6px;border:1px solid #aedbd35e;border-radius:4px;background:#244047;color:#def0ec;white-space:nowrap;font-size:11px}
#r9 .oc-buy b{color:#eed5ae}
#r9 .oc-buy:hover:enabled{background:#315960}
#r9 .oc-reorder small{display:block;font-size:10px;color:#c5b49e;margin-top:3px}
#r9 .oc-bulk{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid #9ac8d128;padding-top:10px}
#r9 .oc-bulk .action{flex:none;width:auto;max-width:100%}
#r9 .oc-card>section{padding:0}
#r9 .oc-card>section+section{padding-top:10px}
#r9 .oc-finance>section>.micro{display:none}
#r9 .office-console :focus-visible{outline:2px solid #c7f7f8;outline-offset:2px}
@media(max-width:1120px){#r9 .panel.office-console{width:min(920px,calc(100vw - 2 * var(--rail)))}}
@media(max-width:760px){
 #r9 .panel.office-console{width:calc(100vw - 2 * var(--rail))}
 #r9 .oc-shell{display:flex;flex-direction:column}
 #r9 .oc-nav{flex:none;flex-direction:row;border-right:0;border-bottom:1px solid #89b4c02d;padding:5px 8px;max-height:50px}
 #r9 .oc-brand,#r9 .oc-deskstatus,#r9 .oc-navbtn small{display:none}
 #r9 .oc-navlist{display:flex;flex:1;min-width:0;gap:3px;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}
 #r9 .oc-navbtn{flex:0 0 auto;width:auto;padding:6px;min-height:33px;gap:4px;white-space:nowrap}
 #r9 .oc-navbtn>svg{width:13px;height:13px}
 #r9 .oc-navbtn strong{font-size:11px}
}
@media(max-width:620px){
 #r9 .office-console .p-head{min-height:auto;padding:12px;gap:8px}
 #r9 .oc-grid{grid-template-columns:minmax(0,1fr)}
 #r9 .oc-kpis.oc-headline-kpis{gap:4px}
 #r9 .oc-kpi{padding:6px}
 #r9 .oc-kpi strong{font-size:15px}
 #r9 .oc-table thead{display:none}
 #r9 .oc-table tbody{display:grid;gap:8px}
 #r9 .oc-table tr{display:grid;grid-template-columns:1fr 1fr;gap:5px;border:1px solid #87b4c039;border-radius:4px;padding:6px}
 #r9 .oc-table th,#r9 .oc-table td{padding:0;border:0}
 #r9 .oc-table th,#r9 .oc-table td:last-child{grid-column:1 / -1}
 #r9 .oc-table td[data-col]::before{content:attr(data-col);color:#b0c6cf;font-size:10px;display:block;margin-bottom:3px}
 #r9 .oc-bulk{align-items:flex-start;flex-direction:column}
}
`;
    style.textContent += "\n#r9 .panel.energy-console{width:min(744px,calc(100vw - 2 * var(--rail)));max-height:calc(100vh - 112px)}\n#r9 .energy-console .p-head{background:linear-gradient(105deg,#233d48,#192d39 60%,#23383a)}\n#r9 .energy-console .p-head>svg{color:#97e4db}\n#r9 .energy-console .p-body{padding:0;background:#101e26}\n#r9 .energy-console .en-wrap{color:#e7f5f6}\n#r9 .energy-console .en-tabs{position:sticky;top:0;z-index:1;display:flex;overflow-x:auto;gap:4px;padding:10px 16px;background:#142631;border-bottom:1px solid #314752}\n#r9 .energy-console .en-tab{white-space:nowrap;border:1px solid transparent;background:transparent;color:#b6cbd3;padding:9px 12px;border-radius:6px;font:inherit;font-weight:700;cursor:pointer}\n#r9 .energy-console .en-tab:hover,#r9 .energy-console .en-tab[aria-pressed=true]{background:#284752;color:#b6f1ec;border-color:#3b6570}\n#r9 .energy-console button:focus-visible{outline:2px solid #a8fff0;outline-offset:2px}\n#r9 .energy-console .en-body{display:grid;gap:14px;padding:16px}\n#r9 .energy-console .en-body h3{font-size:18px;margin:3px 0 4px;letter-spacing:.01em}\n#r9 .energy-console .en-body h4{font-size:15px;margin:7px 0 4px}\n#r9 .energy-console .en-body p.sub,#r9 .energy-console .en-body .sub{margin:3px 0;color:#abc2cb;line-height:1.4}\n#r9 .energy-console .en-hero,#r9 .energy-console .en-crew{display:grid;grid-template-columns:minmax(128px,32%) minmax(0,1fr);align-items:center;gap:15px;background:linear-gradient(110deg,#253e4a,#192c37);border:1px solid #38515b;border-radius:9px;padding:10px 13px}\n#r9 .energy-console .en-art{display:grid;place-items:center;overflow:hidden;min-height:38px;color:#9be5df;background:#142831;border-radius:6px}\n#r9 .energy-console .en-art svg{display:block;width:100%;height:auto;max-height:122px}\n#r9 .energy-console .en-art svg:not(.energy-illustration)[width=\"26\"]{width:26px}\n#r9 .energy-console .en-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(116px,1fr));gap:8px}\n#r9 .energy-console .en-metric,#r9 .energy-console .en-section,#r9 .energy-console .en-load,#r9 .energy-console .en-circuit,#r9 .energy-console .en-product{border:1px solid #324854;background:#162832;border-radius:8px}\n#r9 .energy-console .en-metric{display:flex;flex-direction:column;gap:3px;padding:11px 12px;font-variant-numeric:tabular-nums}\n#r9 .energy-console .en-metric>span,#r9 .energy-console .en-tape span{color:#b5cad1;font-size:12px}\n#r9 .energy-console .en-metric>strong{font-size:18px;color:#a7ece6}\n#r9 .energy-console .en-section{margin:0;padding:12px;display:grid;gap:10px}\n#r9 .energy-console .en-flag{display:inline-block;font-size:11px;font-weight:750;line-height:1.2;letter-spacing:.03em;padding:4px 6px;border-radius:4px;background:#2c414d;color:#d3e3e9}\n#r9 .energy-console .en-flag.ok{background:#204c45;color:#b7f5df}\n#r9 .energy-console .en-flag.warn{background:#553d2b;color:#ffdcad}\n#r9 .energy-console .en-callout{border:1px solid #6c513d;background:#332d29;padding:10px;border-radius:6px}\n#r9 .energy-console .en-loads,#r9 .energy-console .en-circuits,#r9 .energy-console .en-options{display:grid;gap:7px}\n#r9 .energy-console .en-load,#r9 .energy-console .en-circuit{display:grid;grid-template-columns:62px minmax(0,1fr) auto;align-items:center;gap:9px;padding:5px 8px}\n#r9 .energy-console .en-circuit{padding:8px}\n#r9 .energy-console .en-control{display:flex;align-items:center;justify-content:flex-end;gap:4px;background:none;border:0;cursor:pointer;padding:6px 0}\n#r9 .energy-console .en-control:disabled{opacity:.63;cursor:not-allowed}\n#r9 .energy-console .en-tape{display:grid;grid-template-columns:repeat(auto-fit,minmax(98px,1fr));gap:6px}\n#r9 .energy-console .en-tape>div{display:grid;gap:3px;border:1px solid #3b505a;border-radius:5px;background:#12262f;padding:7px}\n#r9 .energy-console .en-tape .current{border-color:#70b7ae;background:#243f43}\n#r9 .energy-console .en-option,#r9 .energy-console .en-price,#r9 .energy-console .en-actions{display:flex;justify-content:space-between;align-items:center;gap:8px}\n#r9 .energy-console .en-option{padding:7px 9px;background:#11212a;border:1px solid #304650;border-radius:6px}\n#r9 .energy-console .en-option>.action,#r9 .energy-console .en-price>.action,#r9 .energy-console .en-actions>.action{width:auto;min-width:0;margin:0;padding-inline:12px}\n#r9 .energy-console .en-price>strong,#r9 .energy-console .en-actions>strong{white-space:nowrap;color:#a7ece6}\n#r9 .energy-console .en-catalog{display:grid;grid-template-columns:repeat(auto-fit,minmax(186px,1fr));gap:10px}\n#r9 .energy-console .en-product{display:flex;flex-direction:column;overflow:hidden}\n#r9 .energy-console .en-product-copy{display:flex;flex:1;flex-direction:column;align-items:flex-start;padding:11px}\n#r9 .energy-console .en-product-copy .en-actions{width:100%;margin-top:auto;padding-top:8px}\n#r9 .energy-console .en-product .en-art{border-radius:0;border-bottom:1px solid #38515b}\n@media(max-width:540px){#r9 .energy-console .en-tabs{padding:7px 9px}#r9 .energy-console .en-body{padding:10px}#r9 .energy-console .en-hero,#r9 .energy-console .en-crew{grid-template-columns:minmax(74px,24%) minmax(0,1fr)}#r9 .energy-console .en-load,#r9 .energy-console .en-circuit{grid-template-columns:40px minmax(0,1fr) auto}}\n\n#r9 .energy-console .en-market-meter{position:relative;height:8px;margin:3px 6px;background:linear-gradient(90deg,#50ae93,#ceb67b 50%,#cf785d);border-radius:5px}\n#r9 .energy-console .en-market-meter span{position:absolute;top:-4px;width:14px;height:16px;transform:translateX(-50%);border:3px solid #142831;border-radius:5px;background:#f1fbf8;box-shadow:0 0 0 1px #e4f5f7}\n\n#r9 .energy-console .en-quick{display:flex;flex-wrap:wrap;gap:6px}\n#r9 .energy-console .en-quick .en-tab{padding:5px 8px;border-color:#3d5561}\n#r9 .energy-console .en-quick .en-tab:disabled{opacity:.55;cursor:not-allowed}\n";
    style.textContent += "\n#r9 .grove-studio{--grove-ink:var(--paper);--grove-accent:var(--ui-cyan);--grove-border:var(--ui-edge);color:var(--grove-ink)}\n#r9 .grove-studio section{display:grid;gap:9px;padding-block:10px}\n#r9 .grove-studio h3{font-family:var(--head);font-size:18px;line-height:1.2;margin:4px 0 0;letter-spacing:-.015em;color:var(--grove-ink)}\n#r9 .grove-kicker{font-size:11px;color:var(--grove-accent);font-weight:650}\n#r9 .grove-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}\n#r9 .grove-choice,#r9 .grove-filter,#r9 .grove-shelf{display:flex;gap:7px;flex-wrap:wrap}\n#r9 .grove-choice>.action{flex:1 1 130px;width:auto;min-height:40px;min-width:0;white-space:normal}\n#r9 .grove-filter>.action{flex:0 0 auto;width:auto;min-height:34px;padding:6px 9px;font-size:11px;white-space:normal}\n#r9 .grove-studio .action[aria-pressed=true]{background:var(--ops-choice);border-color:var(--ui-cyan);color:var(--paper)}\n#r9 .grove-shelf{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,184px),1fr))}\n#r9 .grove-tile{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:9px;align-items:center;text-align:left;min-width:0;min-height:66px;width:100%;padding:6px 8px;background:var(--panel);color:var(--grove-ink);border:1px solid var(--grove-border);border-radius:8px;cursor:pointer}\n#r9 .grove-tile:is(:hover,:focus-visible):not(:disabled),#r9 .grove-tile[aria-pressed=true]{background:var(--ops-choice);border-color:var(--ui-cyan);outline:none}\n#r9 .grove-studio button:focus-visible{outline:2px solid var(--ui-cyan);outline-offset:2px}\n#r9 .grove-tile:disabled{opacity:.56;cursor:default}\n#r9 .grove-tile .preview,#r9 .grove-product .preview{display:grid;place-items:center;overflow:hidden;width:100%;height:auto;aspect-ratio:1;background:radial-gradient(ellipse at 50% 55%,#34505a,#15232c 72%);border-radius:6px;color:#92b2b6}\n#r9 .grove-studio .preview img{display:block;width:100%;height:100%;object-fit:contain}\n#r9 .grove-copy{min-width:0;line-height:1.22}\n#r9 .grove-copy strong,#r9 .grove-copy small,#r9 .grove-tag small{display:block}\n#r9 .grove-copy strong{font-size:13px;white-space:normal;overflow-wrap:break-word;font-weight:680}\n#r9 .grove-copy small,#r9 .grove-tag small{font-size:10px;font-weight:540;color:var(--muted);margin-top:4px;white-space:normal}\n#r9 .grove-tag{color:#d6c793;font-size:12px;font-weight:720;font-variant-numeric:tabular-nums}\n#r9 .grove-feature{border-color:#ad966978}\n#r9 .grove-chevron{color:var(--grove-accent)}\n#r9 .grove-product{display:grid;grid-template-columns:minmax(64px,30%) minmax(0,1fr);align-items:center;gap:13px;padding:9px;background:linear-gradient(120deg,var(--panel),var(--deep));border:1px solid var(--grove-border);border-radius:8px}\n#r9 .grove-product strong{font-size:16px}\n#r9 .grove-product .preview{max-width:110px}\n#r9 .grove-tuning{display:grid;gap:6px}\n#r9 .grove-back{width:max-content;text-align:left;padding-inline:8px}\n#r9 .grove-back>svg{transform:rotate(180deg)}\n@media(max-width:420px){#r9 .grove-tile{grid-template-columns:42px minmax(0,1fr) auto;gap:6px}#r9 .grove-choice>.action{flex-basis:95px}}\n";
    style.textContent += "\n#r9 .panel.depot-console{width:min(745px,calc(100vw - 2 * var(--rail)));max-height:calc(100vh - 112px)}\n#r9 .depot-console .p-head{background:linear-gradient(105deg,#213c49,#192b34 75%,#263733)}\n#r9 .depot-console .p-head>svg,.depot-intro>span{color:#91d4c2}\n#r9 .depot-console .p-body{padding:0;overflow:auto}\n#r9 .depot-shell{color:#e3f1f2;min-width:0}\n#r9 .depot-intro{display:flex;align-items:center;gap:13px;padding:17px 19px;background:linear-gradient(108deg,#203b45,#18252e)}\n#r9 .depot-intro h3{font:650 21px/1.15 var(--head);margin:0 0 4px}\n#r9 .depot-intro p{font-size:12px;line-height:1.35;color:#adc6cd;margin:0}\n#r9 .depot-columns{display:grid;grid-template-columns:1.1fr .9fr}\n#r9 .depot-columns>div{min-width:0}\n#r9 .depot-columns>div+div{border-left:1px solid #90b2bb2e}\n#r9 .depot-columns section{padding:15px 16px}\n#r9 .depot-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}\n#r9 button.depot-item{display:grid;grid-template-columns:34px minmax(0,1fr);gap:6px;align-items:center;text-align:left;min-width:0;\n padding:5px;background:#9cbec710;border:1px solid #91b2bd2b;border-radius:7px;line-height:1.2}\n#r9 .depot-item .service-art,#r9 .depot-delivery-list .service-art{width:32px;height:32px}\n#r9 .depot-item svg,#r9 .depot-delivery-list svg{width:30px;height:30px}\n#r9 .depot-item strong,#r9 .depot-vendor strong,#r9 .depot-delivery-list strong{display:block;overflow-wrap:anywhere}\n#r9 .depot-item small,#r9 .depot-delivery-list small,#r9 .depot-vendor small,#r9 .depot-packs small{display:block;color:#b4c8ca;font-size:10px;font-weight:500}\n#r9 .depot-packs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}\n#r9 .depot-packs>button{padding:6px 4px;border:1px solid #91b2bd32;background:#9cbec70d;line-height:1.2}\n#r9 .depot-shell button[aria-pressed=\"true\"]{background:#427b7450;border-color:#83bab6;color:#f3ffff}\n#r9 .depot-vendors{display:grid;gap:5px}\n#r9 .depot-vendor{--route:#8cd5d7;display:grid;grid-template-columns:minmax(0,1fr) minmax(76px,auto);align-items:center;\n gap:7px;padding:4px 5px 4px 8px;background:#a9c9ce0c;border-left:2px solid var(--route);border-radius:4px}\n#r9 .depot-vendor[data-priority=\"1\"]{--route:#b7a3df}\n#r9 .depot-vendor[data-priority=\"2\"]{--route:#81c79d}\n#r9 .depot-vendor[data-priority=\"3\"]{--route:#dbb474}\n#r9 .depot-buy{background:#385a66;border:1px solid #8bb6bf58;padding:6px 8px;min-width:88px;line-height:1.2;text-align:right}\n#r9 .depot-buy>small{font-size:9px}\n#r9 .depot-buy[disabled]{opacity:.67}\n#r9 .depot-usage{display:flex;background:#08131b;border:1px solid #80a4af49;border-radius:50px;height:9px;overflow:hidden}\n#r9 .depot-usage>i{background:#82c6bf}\n#r9 .depot-usage>i+i{background:repeating-linear-gradient(115deg,#67583c,#67583c 4px,#d7a85c 4px,#d7a85c 7px)}\n#r9 .depot-legend{display:flex;gap:5px 10px;flex-wrap:wrap;font-size:10px;color:#b9cfd2;margin-top:6px}\n#r9 .depot-legend i{display:inline-block;width:7px;height:7px;border-radius:2px;background:#82c6bf;margin-right:4px}\n#r9 .depot-legend span:nth-child(2) i{background:#d7a85c}\n#r9 .depot-delivery-list{display:grid;gap:4px;margin:0;padding:0;list-style:none}\n#r9 .depot-delivery-list li{display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:5px;align-items:center;\n background:#9fbabf0b;padding:4px 6px;border-radius:5px}\n#r9 .depot-delivery-list time{color:#efd0a1;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}\n#r9 .depot-console :focus-visible{outline:2px solid #c7f7f8;outline-offset:2px}\n@media(max-width:695px){#r9 .depot-columns{display:flex;flex-direction:column-reverse}\n #r9 .depot-columns>div+div{border-left:0}#r9 .depot-intro{padding:11px 13px}\n #r9 .depot-columns section{padding:11px 12px}}\n";
    style.textContent+=`
#r9 .depot-mode{display:flex;gap:6px;border-bottom:1px solid #54716b;padding:0 0 7px}
#r9 .depot-mode-button{padding:7px 17px;border:1px solid #4a6b66;border-radius:5px;background:#1c3438;color:#d8e9e5;font-weight:700}
#r9 .depot-mode-button[aria-pressed=true]{background:#315c50;border-color:#8dd4bb;color:#fff}
#r9 .depot-console .psy-section{padding:10px 12px}
#r9 .psy-top,#r9 .psy-overview{display:flex;align-items:center;justify-content:space-between;gap:10px}
#r9 .psy-top>div:first-child{display:grid;gap:2px} #r9 .psy-top strong{font-size:15px;color:#dcfff0}
#r9 .psy-top small,#r9 .psy-note{font-size:11px;color:#bdd1ca}
#r9 .psy-primary{padding:6px 10px;border:1px solid #6cae94;border-radius:5px;background:#285448;color:#f0faf5;font-size:12px}
#r9 .psy-primary:disabled{opacity:.45}
#r9 .psy-config{display:grid;gap:6px;margin-top:8px;color:#edf4f2}
#r9 .psy-config p,#r9 .psy-intro p{margin:0;line-height:1.3}
#r9 .psy-overview{font-size:12px;color:#d5e9df}
#r9 .psy-fields{display:grid;grid-template-columns:90px 90px minmax(140px,1fr) 90px;gap:8px}
#r9 .psy-fields label{display:grid;gap:2px;font-size:11px;color:#cde5da}
#r9 .psy-fields input{width:100%;min-width:0;height:30px;padding:4px;color:#f2faf5;background:#203b40;border:1px solid #6c9690;border-radius:4px}
#r9 .psy-warning{color:#ffca8d!important;font-size:12px}
#r9 .psy-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin:8px 0}
#r9 .psy-summary>div{display:flex;align-items:center;gap:7px;padding:5px 7px;border:1px solid #416359;border-radius:5px}
#r9 .psy-summary span{display:grid;min-width:0} #r9 .psy-summary strong{font-size:12px} #r9 .psy-summary small{font-size:11px;color:#bdd1ca}
@media(max-width:620px){#r9 .psy-fields{grid-template-columns:repeat(2,minmax(0,1fr))}#r9 .psy-top{align-items:flex-start;flex-direction:column}}
`;
    style.textContent+=`
#r9 .p-body section.vj-bank{display:grid;gap:6px;padding-block:10px}
#r9 .vj-line,#r9 .vj-pair{display:flex;gap:8px;align-items:center;min-width:0;font-size:13px}
#r9 .vj-line>span{flex:0 0 78px}
#r9 .vj-line>output{min-width:39px;text-align:right;color:#b8efea;font-variant-numeric:tabular-nums}
#r9 .vj-line>input,#r9 .vj-line>select,#r9 .vj-pair>*{flex:1 1 0;min-width:0;margin:0}
#r9 .vj-line select,#r9 .vj-pair select,#r9 .vj-line input[type=text],#r9 .vj-line input[type=color]{border:1px solid #415461;background:#101f2b;color:#e1f1fa;border-radius:6px;padding:3px 7px;height:29px;font:inherit;color-scheme:dark}
#r9 .vj-error{margin:0;color:#ffba9f;font-size:12px}
#r9 .vj-line input[aria-invalid=true]{border-color:#fe9070}
#r9 .vj-line input[type=text]{font:13px ui-monospace,monospace}
#r9 .vj-line input[type=color]{flex:0 0 39px;cursor:pointer;padding:1px 3px}
#r9 .vj-line input[type=color]::-webkit-color-swatch{border:none;border-radius:3px}
#r9 .vj-line input.vj-multi::-webkit-color-swatch{background:linear-gradient(110deg,#55d4c8 48%,#c68ce9 52%)!important}
#r9 .vj-line input[type=range]{appearance:none;cursor:pointer;border:0;padding:0;height:24px;touch-action:pan-y;background:linear-gradient(to right,#6cd7cb var(--fill),#3a4f60 var(--fill)) center/100% 4px no-repeat}
#r9 .vj-line input[type=range]::-webkit-slider-thumb{appearance:none;width:12px;height:18px;border:1px solid #8cf2de;border-radius:4px;background:linear-gradient(#c6fbf6 45%,#38827d 45% 55%,#8adad2 55%);box-shadow:0 1px 4px #0008}
#r9 .vj-pair button.action,#r9 .vj-line button.action,#r9 .vj-bank button.action{min-height:29px;height:auto;padding:5px 10px;font-size:13px}
#r9 .vj-line button.action{flex:0 0 auto;width:auto}
#r9 :is(.vj-line,.vj-pair) :focus-visible{outline:2px solid #8ce1df;outline-offset:2px}
#r9 .p-body section.vj-note{padding:8px 12px}
#r9 .emitter-grid > .micro{display:flex;align-items:center;gap:8px;color:var(--ui-cyan)}
#r9 .emitter-grid > .micro .rave-glyph{flex:none;color:var(--accent)}
#r9 .emitter-group{margin-top:10px}
#r9 .emitter-row.fog-machines{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:8px}
#r9 .emitter-row button.emitter-cell.fog-selected{background:var(--ops-choice,#173843);border-color:var(--accent);color:var(--ui-cyan)}
#r9 .emitter-row-title{display:block;margin-bottom:5px;color:var(--muted,#9ab5bf);font-size:12px;font-weight:600}
#r9 .emitter-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
#r9 .emitter-row button.emitter-cell{min-width:0;min-height:57px;padding:6px 3px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;text-align:center;white-space:normal;background:var(--panel);border-color:var(--line);color:var(--paper)}
#r9 .emitter-row button.emitter-cell:enabled:hover{background:var(--ops-choice,#173843);border-color:var(--accent)}
#r9 .emitter-row button.emitter-cell:focus-visible{outline:2px solid var(--ui-cyan);outline-offset:1px}
#r9 .emitter-label{font-weight:650;font-size:12px;line-height:1.15}
#r9 .emitter-state{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px;line-height:1.15;font-size:11px;color:var(--muted,#9ab5bf)}
#r9 .emitter-mounted .emitter-state{color:var(--ui-ok,#8ce3bb)}
#r9 .emitter-free .emitter-state{color:var(--ui-cyan)}
#r9 .emitter-row button.emitter-locked:disabled{opacity:.68;background:var(--deep)}
#r9 .led-cabine{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:7px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel)}

#r9 .p-body button[data-do="laser-select"],#r9 .p-body button[data-do="laser-point-select"]{padding:6px 9px;min-height:30px;font-size:13px}
#r9 .p-body section.au-editor{gap:10px}
#r9 .au-field{display:grid;grid-template-columns:5em minmax(0,1fr);align-items:center;gap:6px}
#r9 .au-field select{width:100%;font:inherit;color:inherit;background:#203540;border:1px solid var(--line);border-radius:5px;padding:7px 4px;color-scheme:dark}
#r9 .au-list{display:grid;border-block:1px solid var(--line)}
#r9 .au-style,#r9 .au-more,#r9 .au-reset{color:inherit;background:transparent;font:inherit;border:0;padding:8px;cursor:pointer}
#r9 .au-style{display:grid;align-items:center;grid-template-columns:12px minmax(0,1fr) auto 1em;gap:9px;text-align:left}
#r9 .au-style i{width:11px;height:11px;border-radius:50%}
#r9 .au-style span{font-size:12px;color:#bad1d7}
#r9 .au-style[aria-pressed=true]{background:#244249;color:var(--accent)}
#r9 .au-style[aria-pressed=true]::after{content:'✓'}
#r9 .au-more{text-align:left;color:var(--accent);font-weight:700;border-top:1px solid var(--line)}
#r9 .au-reset{color:#bad1d7;font-size:13px;text-decoration:underline;text-underline-offset:3px}
#r9 .au-editor button:enabled:hover{background:#30515a}
#r9 .au-editor :disabled{opacity:.48;cursor:default}
#r9 :is(.au-editor,.au-foot) :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
#r9 .au-foot{display:grid;gap:8px;font-size:13px}
#r9 .au-foot .choices{display:grid;grid-template-columns:1fr 1.25fr}
@media(max-height:740px){
 #r9 .p-body section.au-editor{padding-block:9px;gap:6px}
 #r9 .au-style{padding-block:5px}
 #r9 .p-foot:has(.au-foot),#r9 .panel:has(.au-editor) .p-head{padding-block:8px}
}
@media(max-height:440px){
 #r9 .panel:has(.au-editor){overflow:auto}
 #r9 .panel:has(.au-editor) .p-body{flex:none;overflow:visible}
}
`;
    doc.head.append(style);
    style.textContent+=`
/* Scoped to the Rave overlay and loaded after the individual panels. */
#r9{--ui-fill:#0b1924f2;--ui-edge:#8eb9c74d;--ui-cyan:#a8eaf0;--ui-mint:#8ce3bb;--ui-warm:#ffd099;--ui-critical:#ffb2a5}
#r9 .watch,#r9 .deck,#r9 .toolstrip,#r9 .shorts,#r9 .editbar,#r9 .context,#r9 .call,#r9 .toast{background:var(--ui-fill);border-color:var(--ui-edge)}
#r9 .rave-glyph{display:inline-block;flex:none;vertical-align:-.16em}
#r9 .rave-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
#r9 .wordmark{color:#edfaff}
#r9 :where(button,summary,input,select):focus-visible{outline:2px solid var(--ui-cyan);outline-offset:2px}
#r9 .handle:focus-visible::before{content:attr(data-tip);position:absolute;left:50%;bottom:calc(100% + 9px);transform:translateX(-50%);padding:6px 9px;border-radius:4px;background:#101f28;color:var(--paper);font-size:12px;white-space:nowrap;pointer-events:none}
#r9 .mixer summary::-webkit-details-marker{display:none}
#r9 .watch{max-width:100%;min-height:44px;gap:0;padding:3px 5px}
#r9 .watch .stat{min-height:27px;line-height:1.16}
#r9 .watch .stat svg{color:var(--ui-cyan)}
#r9 .watch .stat.star svg{color:var(--ui-warm)}
#r9 .watch .stat.people svg{color:var(--ui-mint)}
#r9 .watch .stat.hot{color:var(--ui-critical)}
#r9 .watch .stat.hot svg{color:inherit}
#r9 .watch .stat.hot>span{border-bottom:1px solid currentColor}
#r9 .toolstrip{padding:4px;gap:3px}
#r9 .toolstrip button{border:1px solid transparent;min-width:32px}
#r9 .toolstrip .rave-glyph{color:var(--ui-cyan)}
#r9 .toolstrip .chosen{color:#e9fdff;background:#173843;border-color:#8bdde07d;box-shadow:inset 0 -2px #8bdee0}
#r9 .toolstrip button:not(.chosen):hover:enabled{background:#c4f8fc14}
#r9 .toolstrip button[data-do="leave"] .rave-glyph{color:#d9e7ee}
#r9 .shorts:empty{display:none}
#r9 .mark,#r9 .context{border:1px solid var(--ui-edge)}
#r9 .mark[data-mark="region:festa"]{background:#263139;border-color:#dab887;color:#fff0d9}
#r9 .mark[data-mark="region:festa"]:hover:enabled{background:#443824}
#r9 .context{min-height:42px;padding:6px 11px 6px 7px;max-width:calc(100vw - 22px);white-space:normal}
#r9 .context kbd{min-width:25px;min-height:25px;align-items:center;padding:3px 5px}
#r9 .context .rave-glyph{flex:none;color:var(--ui-cyan)}
#r9 .context[data-context="talk"] .rave-glyph{color:#d0c3fc}
#r9 .p-head .rave-glyph{flex:none}
#r9 .p-head>svg{color:var(--ui-cyan)}
#r9 .service-art{background:#101f29;border:1px solid #aacbd03d;color:var(--ui-cyan)}
#r9 .service-art svg,#r9 .stock-alert .service-art svg,#r9 .depot-item .service-art svg,#r9 .depot-delivery-list .service-art svg{width:70%;height:70%}
#r9 .service-art[data-product="drink"],#r9 .service-art[data-product="meal"]{color:var(--ui-warm)}
#r9 .service-art[data-product="isotonic"],#r9 .service-art[data-product="veggie"]{color:var(--ui-mint)}
#r9 .stock-alert .service-art{animation:none}
#r9 .call[data-state="warning"] svg:first-child,#r9 .stock-alert>svg:first-child,#r9 .world-alert .rave-glyph{color:var(--ui-warm)}
#r9 .call[data-state="error"] svg:first-child,#r9 .save-error svg,#r9 .toast[data-state="error"] svg{color:var(--ui-critical)}
#r9 .toast[data-state="success"] svg,#r9 .summary .result-success svg{color:var(--ui-mint)}
#r9 .toast[data-state="info"] svg,#r9 .save-empty svg{color:var(--ui-cyan)}
#r9 .save-empty,#r9 .save-error,#r9 .toast:not(:empty){display:flex;align-items:baseline;gap:8px}
#r9 .save-empty svg,#r9 .save-error svg,#r9 .toast svg{align-self:center}
#r9 .toast:not(:empty){align-items:center;text-align:left}
#r9 .summary .last-credit{border-top:3px solid #e9a777;background:linear-gradient(156deg,#232128 0,#0e1921 46%,#0b141b 100%);gap:12px}
#r9 .summary .last-credit h2{margin:0;font:700 clamp(22px,4vw,29px)/1.12 var(--body);letter-spacing:-.02em}
#r9 .last-credit .micro,#r9 .last-credit .risk{color:#ffc69f}
#r9 .last-credit .stats .statbox:first-child .num{color:var(--ui-mint)}
#r9 .last-credit .stats .num{font-size:22px}
#r9 .last-credit .schedule{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}
#r9 .last-credit .schedule span{display:grid;padding:6px 0;gap:3px;justify-items:center;font:600 11px/1.3 var(--body);background:#ffffff0a;border-top:2px solid #73888f;border-radius:2px}
#r9 .last-credit .schedule .due{color:#f4e9d8;border-color:#e9a777;background:#e9a77713}
#r9 .last-credit .schedule b{font-size:12px}
#r9 .last-credit .sub{font-size:13px;line-height:1.45}
#r9 .last-credit .quiet{color:var(--muted);background:none;border:0}
#r9 .debt-note{border-left:2px solid #e9a777;padding:4px 12px;margin:7px 0 13px}
@media(max-width:460px),(max-height:680px){#r9 .summary .last-credit{padding:16px;gap:9px;width:min(400px,94vw)}}
#r9 .summary h2 .rave-glyph{margin-right:6px}
#r9 .tp-tabs button .rave-glyph{color:var(--ui-cyan)}
#r9 .tp-tabs button.tp-on{box-shadow:inset 0 -2px var(--ui-cyan)}
#r9 .tp-tabs{overflow-x:auto;scrollbar-width:thin}
#r9 .en-tabs .rave-glyph{color:var(--ui-cyan)}
#r9 .p-body .note .rave-glyph,#r9 .tp-note.tp-bad .rave-glyph{color:var(--ui-warm);margin-inline-end:4px}
#r9 .p-body .note[data-tone="info"] .rave-glyph,#r9 .tp-note:not(.tp-bad) .rave-glyph{color:var(--ui-cyan)}
@media(max-width:960px){
 #r9 .watch .stat{padding-inline:6px;font-size:13px;gap:4px}
 #r9 .watch :is(.rep,.load,.fuel,.time){display:flex}
 #r9 .watch :is(.rep,.load,.fuel,.time)+.divider{display:block}
}
@media(max-width:850px){
 #r9 .top{right:calc(var(--rail) + 47px);display:grid;grid-template-columns:minmax(0,1fr);justify-items:start;gap:4px}
 #r9 .top .watch{min-height:35px;max-width:100%;padding:1px 3px;flex-wrap:wrap;justify-content:start;row-gap:0}
 #r9 .watch .stat{font-size:12px;padding-inline:4px}
 #r9 .watch .stat svg{display:inline-block;width:14px;height:14px}
 #r9 .watch .stat.star svg,#r9 .watch .stat.money svg{display:inline-block}
 #r9 .top .deck{max-width:100%;min-height:35px}
 #r9 .deck .track{display:block;max-width:46vw}
 #r9 .alerts{top:calc(var(--rail) + 82px)}
 #r9 .panel{top:calc(var(--rail) + 82px)}
 #r9 .panel.local{max-height:calc(100% - 82px - 2 * var(--rail))}
}
@media(max-width:540px){
 #r9 .energy-console .en-tabs{flex-wrap:wrap;overflow:visible;gap:3px;padding:6px 8px}
 #r9 .energy-console .en-tabs .en-tab{min-height:34px;padding:6px 8px;gap:4px;font-size:12px}
}
@media(max-width:460px){
 #r9 .watch .divider{display:none!important}
 #r9 .watch .stat{padding:2px 5px;min-height:23px}
 #r9 .alerts,#r9 .panel{top:calc(var(--rail) + 96px)}
 #r9 .panel.local{max-height:calc(100% - 96px - 2 * var(--rail))}
 #r9 .toolstrip{max-width:calc(100vw - 2 * var(--rail));flex-wrap:wrap;justify-content:center}
}
@media(prefers-reduced-motion:no-preference){
 #r9 button:not(:disabled)>.rave-glyph{transition:transform 105ms ease-out}
 #r9 button:not(:disabled):active>.rave-glyph{transform:scale(.9)}
 #r9 .context:not([hidden]) .rave-glyph,#r9 .toast:not(:empty) .rave-glyph,#r9 .save-error:not([hidden]) .rave-glyph{animation:rave-feedback-in 150ms ease-out both}
 @keyframes rave-feedback-in{from{transform:translateY(2px);opacity:.55}to{transform:translateY(0);opacity:1}}
}
@media(prefers-reduced-motion:reduce){
 #r9 *,#r9 *::before,#r9 *::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}
}
/* Keep the two music decks together without displacing the venue controls. */
#r9 .deck-stack{display:grid;justify-items:end;gap:4px;min-width:0;max-width:100%;margin-inline-start:auto}
#r9 .hud[data-grove-player] .deck-stack{width:min(100%,clamp(286px,34vw,422px));flex:0 1 auto}
#r9 .hud[data-grove-player] .deck-stack>.deck{width:100%;min-width:0;max-width:none}
#r9 .hud[data-grove-player] .main-stage-label{margin-inline:5px 1px;color:var(--ink,#e8f4f8);font:650 11px/1.2 var(--head);white-space:nowrap}
#r9 .hud[data-grove-player] .deck-stack>.deck:not(.grove-deck)>[data-value=music]{flex:1;min-width:0;justify-content:space-between}
#r9 .hud[data-grove-player] .deck-stack .track{display:block;min-width:0;max-width:none;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;text-align:start}
#r9 .hud[data-grove-player] .deck-stack>.grove-deck{width:88%;min-height:32px;padding:2px 5px;gap:3px;background:#0a151ef2;border-color:#9ec7c633}
#r9 .hud[data-grove-player] .grove-deck>button{min-height:27px;padding:0 5px;font-size:11px}
#r9 .hud[data-grove-player] .grove-deck>.transport{width:27px;min-width:27px;background:#254752;color:#e3f7f7}
#r9 .hud[data-grove-player] .grove-deck>.transport:enabled:hover{background:#38636c}
#r9 .hud[data-grove-player] .grove-deck>.transport:disabled{background:#ffffff12;color:#87a3a7}
#r9 .grove-deck>.grove-queue{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:6px;flex:1;min-width:0}
#r9 .grove-deck>.grove-add{min-width:29px}
#r9 .grove-deck .grove-source{color:#b8e4e2;font:650 10px/1.2 var(--head)}
#r9 .grove-now{display:grid;gap:4px;min-width:0;padding:7px 9px;border:1px solid #9ec7c633;border-radius:6px;background:#0a1820}
#r9 .grove-now strong,#r9 .grove-track-row .stack>span:first-child{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
#r9 .grove-track-row .stack{min-width:0;flex:1;text-align:start}
#r9 .grove-track-row>svg{flex:none}
#r9 .grove-music-actions{display:flex;gap:5px;flex-wrap:wrap}
#r9 .grove-music-actions>.action{flex:1 1 auto}
#r9 .hud[data-grove-player] .panel{top:calc(var(--rail) + 90px)}
#r9 .hud[data-grove-player] .panel.local{max-height:calc(100% - 90px - 2 * var(--rail))}
@media(max-width:850px){
 #r9 .hud[data-grove-player] .deck-stack{justify-self:start;margin-inline-start:0}
 #r9 .hud[data-grove-player] :is(.alerts,.first-plan,.panel){top:calc(var(--rail) + 121px)}
 #r9 .hud[data-grove-player] .panel.local{max-height:calc(100% - 121px - 2 * var(--rail))}
}
@media(max-width:590px){
 #r9 .hud[data-grove-player]{--ops-top:calc(var(--rail) + 121px)}
 #r9 .hud[data-grove-player] .panel[data-ops]{top:auto}
}
@media(max-width:460px){
 #r9 .hud[data-grove-player]{--ops-top:calc(var(--rail) + 136px)}
 #r9 .hud[data-grove-player] :is(.alerts,.first-plan,.panel:not([data-ops])){top:calc(var(--rail) + 136px)}
 #r9 .hud[data-grove-player] .panel.local:not([data-ops]){max-height:calc(100% - 136px - 2 * var(--rail))}
}
`;
    style.textContent+=root.PVT_RAVE_MENUS.css;
    // The secondary deck shares the main deck and contributes real height while animating.
    style.textContent+=`
#r9 .hud .deck-stack{gap:0}
#r9 .grove-reveal{display:grid;grid-template-rows:0fr;width:88%;max-width:100%;transition:grid-template-rows 210ms cubic-bezier(.2,.7,.2,1)}
#r9 .grove-reveal[hidden]{display:none}
#r9 .grove-reveal[data-expanded]{grid-template-rows:1fr}
#r9 .grove-clip{min-height:0;overflow:hidden;opacity:0;transition:opacity 190ms ease}
#r9 .grove-reveal[data-expanded] .grove-clip{opacity:1}
#r9 .hud[data-grove-player] .grove-reveal .grove-deck{width:100%;margin-top:4px;box-sizing:border-box}
#r9 .grove-disclosure{display:inline-flex;align-items:center;justify-content:center;gap:4px;flex:none;min-width:32px;min-height:30px;padding:0 6px;border:1px solid var(--ui-edge);border-radius:5px;background:var(--panel);color:var(--ui-cyan);font:600 10px/1 var(--body)}
#r9 .grove-disclosure:hover{background:var(--ops-choice);border-color:var(--ui-cyan)}
#r9 .grove-disclosure svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform 210ms ease}
#r9 .grove-disclosure[aria-expanded=true] svg{transform:rotate(180deg)}
#r9 .grove-indicator{display:none;width:6px;height:6px;flex:none;border-radius:50%;background:var(--ui-mint);box-shadow:0 0 5px #8ce3bb88}
#r9 .grove-disclosure.is-playing .grove-indicator{display:block}
#r9 .hud,#r9 .hud[data-grove-player]{--ops-top:var(--local-panel-top,calc(var(--rail) + 150px))}
#r9 .hud .panel,#r9 .hud[data-grove-player] .panel,#r9 .hud[data-grove-player] .panel[data-ops],#r9 .hud[data-grove-player] .panel:not([data-ops]){top:var(--local-panel-top,calc(var(--rail) + 150px));max-height:calc(100% - var(--local-panel-top,calc(var(--rail) + 150px)) - var(--rail))}
#r9 .hud .panel.local,#r9 .hud .panel[data-ops]{bottom:auto}
@media(max-width:460px){#r9 .grove-disclosure-label{display:none}}
@media(prefers-reduced-motion:reduce){#r9 .grove-reveal,#r9 .grove-clip,#r9 .grove-disclosure svg{transition:none}}
`;
    // Local service panels must clear the full live player stack at every width.
    style.textContent+=`
#r9 .hud .panel:is([data-ops="camping"],[data-ops="gate"],[data-ops="depot"]){top:var(--local-panel-top,calc(var(--rail) + 150px));bottom:auto;max-height:calc(100% - var(--local-panel-top,calc(var(--rail) + 150px)) - var(--rail))}
#r9 .hud .panel[data-ops="camping"] .p-body{padding:12px;box-sizing:border-box}
#r9 .hud .camp-card{padding:16px;gap:14px}
#r9 .camp-card .camp-section{display:grid;gap:8px;min-width:0}
#r9 .camp-card .camp-section+.camp-section{border-top:1px solid var(--line);padding-top:13px}
#r9 .camp-card .camp-label{color:var(--ui-cyan);font:600 12px/1.2 var(--body);letter-spacing:.02em}
#r9 .camp-card .oc-stepper{max-width:220px;margin:0}
#r9 .camp-card .sub{margin:0;line-height:1.4}
`;
    box.id='r9';
    box.innerHTML=`
      <input id="rave-file" type="file" multiple accept=".mp3,.wav,audio/mpeg,audio/wav">
      <input id="rave-bosque-file" type="file" multiple accept=".mp3,.wav,audio/mpeg,audio/wav" hidden>
      <details class="mixer"><summary aria-label="Efeitos do jogo indisponiveis nesta versao" title="Efeitos do jogo indisponiveis nesta versao"></summary>
        <label>Efeitos do jogo indisponiveis <output></output><input aria-label="Efeitos do jogo indisponiveis nesta versao" type="range" min="0" max="100" disabled></label>
      </details>
      <section class="splash">
        <div class="intro">
          <h1 class="rave-brand"><img src="/__rave/taiskar-pvt-simulator-tycoon.svg" width="153" height="109" alt="TAISKAR PVT Festival Simulator Tycoon"></h1>
          <div class="save-splash" hidden></div>
          <div class="legacy-splash">
          <p>Monte a pista na clareira, prepare a próxima noite e conquiste o Alvará de Festival no Terraço.</p>
          <button class="start" data-do="start">Iniciar Rave ${I('arrow',22)}</button>
          <button class="action" data-do="switch-mode" type="button"></button>
          <button class="action" data-do="prior-festival" type="button" hidden>Abrir Festival anterior</button>
          <div class="subtitle"></div></div>
        </div>
        <div class="rave-publisher"><img src="/__rave/scar-corp-entry.svg" width="225" height="33" alt="SCAR Corp"></div>
      </section>
      <div class="hud" hidden>
        <button type="button" data-do="session-pause" class="session-toggle" aria-label="Pausar jogo" aria-keyshortcuts="Escape" title="Pausar jogo · Esc">${I('pause',18)}</button>
        <button type="button" data-do="first-plan" class="first-plan" aria-label="Planejar festa" title="Planejar festa · E" hidden>${I('overview',19)}</button>
        <div class="world-alerts" aria-hidden="true" hidden></div><div class="stage-view" hidden><svg class="lines" aria-hidden="true"></svg><div class="marks"></div></div>
        <header class="top">
          <button class="watch" type="button" data-do="info" data-value="report" title="Ver balanço da noite"></button>
          <div class="deck-stack">
            <div class="deck" aria-label="Palco principal" role="group"></div>
            <div class="grove-reveal" hidden><div class="grove-clip" inert aria-hidden="true"><div id="grove-player-body" class="deck grove-deck" aria-label="Palco do Bosque" role="group" hidden></div></div></div>
          </div>
        </header>
        <button class="context" data-do="interact" hidden></button>
        <div class="help" hidden></div>
        <div class="alerts"><div class="day-plan"></div><button class="call"></button><div class="stock-alerts" aria-label="Pedidos sem estoque" aria-live="polite"></div></div>
        <section class="audience" aria-label="Satisfação do público"><h2>Público · satisfação</h2><div class="audience-grid"></div></section>
        <div class="foot"></div><div class="tips"></div>
        <aside class="panel" hidden><header class="p-head"></header><div class="p-body"></div><div class="p-foot"></div></aside>
        <div class="toast" role="status"></div>
        <section class="summary" hidden></section>
      </div>`;
    doc.body.append(box);
    const $=q=>box.querySelector('.'+q),el=Object.fromEntries(('hud splash subtitle stage-view lines marks world-alerts top watch deck grove-reveal grove-clip grove-deck context first-plan help day-plan call stock-alerts audience audience-grid foot tips panel p-head p-body p-foot toast summary').split(' ').map(k=>[k,$(k)]));
    const map=el['stage-view'],panel=el.panel,context=el.context,plan=el['first-plan'];
    const clearLocalHeader=()=>{if(!el.hud.hidden){const h=el.hud.getBoundingClientRect(),t=el.top.getBoundingClientRect();el.hud.style.setProperty('--local-panel-top',Math.ceil(Math.max(0,t.bottom-h.top)+10+(el['grove-reveal']?.hasAttribute('data-expanded')?16:0))+'px');}};
    if(root.ResizeObserver){const ro=new root.ResizeObserver(clearLocalHeader);ro.observe(el.top);ro.observe(el.hud);}
    root.addEventListener('resize',clearLocalHeader);
    const visor=root.PVT_RAVE_VISOR.mount(doc,el.hud);
    const director=root.PVT_RAVE_DIRECTOR.create(),fx=root.PVT_RAVE_SOUND;
    const mixer=$('mixer'),volume=mixer.querySelector('input');
    const reflect=()=>{
      volume.value=fx.volume;
      mixer.querySelector('summary').innerHTML=I(fx.volume?'volume':'mute');
      mixer.querySelector('output').textContent=fx.volume+'%';
    };
    reflect();
    volume.oninput=()=>{fx.set(+volume.value);reflect();};
    volume.onchange=()=>{fx.unlock();fx.play('tap');};
    doc.addEventListener('pointerdown',e=>{if(mixer.open&&!mixer.contains(e.target))mixer.open=false;},true);
    const L=root.PVT_RAVE_LIGHT_CUE.laser;
    const nav={officePage:'overview',laser:null,laserPoint:null,tab:'',view:'overview',bay:null,item:null,pair:false,swap:false,force:false,depotSku:null,depotPacks:1,depotMode:'buy',psyDraft:null,psyRevision:null};
    let v=null,drag=null,opened=0,quiet=false,since=0,tip='',tipAt=0;
    let stageEInput=null,stageEReturn=false,groveExpanded=false;
    let targets=[],markerStamp='',panelStamp='',pendingFocus='',spaceKey='',version=-1,measure=0;
    let markerBy=new Map(),screen=[],lastReceipt='',receiptAt=0;
    // Preserve focus, scroll and pressed buttons during live stock/queue updates.
    const stencil=doc.createElement('template');
    function patch(parent,source){
      for(let i=0;i<source.childNodes.length;i++){
        const fresh=source.childNodes[i],old=parent.childNodes[i];
        const filmOffice=fresh.nodeType===1&&fresh.hasAttribute('data-film-office');
        if(!old){parent.append(fresh.cloneNode(true));continue;}
        if(old.nodeType!==fresh.nodeType||old.nodeName!==fresh.nodeName||old.nodeType===1&&
          (old.dataset.do!==fresh.dataset.do||old.dataset.value!==fresh.dataset.value||
            old.dataset.poseAxis!==fresh.dataset.poseAxis||old.dataset.poseUnit!==fresh.dataset.poseUnit||
            old.hasAttribute('data-film-office')!==filmOffice)){
          old.replaceWith(fresh.cloneNode(true));continue;
        }
        if(fresh.nodeType===3){if(fresh.nodeValue!==old.nodeValue)old.nodeValue=fresh.nodeValue;continue;}
        // Film Maker owns the mounted subtree (selection, listeners and canvas).
        if(filmOffice)continue;
        const pose=old.nodeName==='INPUT'&&!!old.dataset.poseAxis,editing=(pose||!!old.dataset.psy)&&doc.activeElement===old;
        for(const attr of [...old.attributes])if(!fresh.hasAttribute(attr.name))old.removeAttribute(attr.name);
        for(const attr of fresh.attributes)
          if((!editing||attr.name!=='value')&&old.getAttribute(attr.name)!==attr.value)old.setAttribute(attr.name,attr.value);
        if(pose&&!editing&&old.value!==fresh.value)old.value=fresh.value;
        if(fresh.dataset.aura&&old.value!==fresh.value)old.value=fresh.value;
        patch(old,fresh);
        if(fresh.dataset.psy&&!editing){
          if(old.type==='checkbox')old.checked=fresh.checked;
          else if(old.value!==fresh.value)old.value=fresh.value;
        }
        if((fresh.dataset.vj||fresh.dataset.aim||fresh.dataset.fog)&&old.value!==fresh.value&&
           !(old.type==='text'&&doc.activeElement===old&&
             fresh.value==='#'+old.value.replace(/^#/,'').toLowerCase()))old.value=fresh.value;
      }
      while(parent.childNodes.length>source.childNodes.length)parent.lastChild.remove();
    }
    function paint(node,html){
      if(node._rave===html)return;
      node._rave=html;
      if(!node.firstChild){node.innerHTML=html;return;}
      stencil.innerHTML=html;patch(node,stencil.content);
    }
    const afterMenu=root.PVT_RAVE_MENUS.connect(box);
    const planner=root.PVT_RAVE_PLANNER?.create({a,box,map,hud:el.hud,director,paint,draw,setTab,focus:id=>{pendingFocus=id;}});
    function resetSound(){
      nav.paDraft=null;
      a.clearGhost?.();a.audition?.(null);
      Object.assign(nav,{build:'',soundCheck:false,zone:null,source:'shop',band:'',transfer:null,design:null});
    }
    function previewPA(){
      let req;
      if(nav.build==='design'&&nav.design)req={bay:nav.bay,design:nav.design,pair:nav.pair};
      else if(nav.source==='stage'&&nav.transfer)req={bay:nav.bay,id:nav.transfer};
      else if(nav.item)req={bay:nav.bay,sku:nav.item,pair:nav.pair};
      a.previewOrder(req);
    }
    function listenAt(id){
      const zone=v.kit.field.zones.find(z=>z.id===id);
      if(!zone||!v.managing)return;
      nav.zone=id;a.audition(id);draw();
    }
    function reset(){
      stageEInput=null;stageEReturn=false;
      planner?.reset();nav.unit=null;nav.depotMode='buy';nav.psyDraft=null;nav.psyRevision=null;resetGrove();resetSound();
      nav.region=null;nav.hidePlaces=false;
      nav.ledDraft=null;nav.fog=null;nav.canopyModel=null;nav.closeup=false;nav.officePage='overview';nav.centralBoard=null;nav.genPage=null;nav.genPreview=null;nav.vj=false;nav.laser=null;nav.laserPoint=null;nav.tab='';nav.view='overview';nav.item=null;nav.bay=null;nav.force=false;nav.swap=false;nav.pair=false;
      // Invalidate the DOM even if the next camera has zero markers.
      markerStamp=null;targets=[];screen=[];markerBy.clear();el.marks.innerHTML="";
      el.lines._path="";el.lines.innerHTML="";
      hazards=[];hazardStamp="";hazardLayer.hidden=true;hazardLayer._rave=null;hazardLayer.innerHTML="";
      pendingFocus="";panelStamp="";tip="";drag=null;map.classList.remove("dragging");director.held.clear();
    }
    const rackView=()=>['art','screen','fog'].includes(nav.view)?'show':nav.view==='region'&&nav.region?'region:'+nav.region:nav.view==='bosque-pa'&&nav.bay?'bosque-pa:'+nav.bay:nav.closeup&&nav.bay?'rack:'+C.rootOf(nav.bay):nav.view;
    const canManage=()=>a.localAccess?.()??(v?.nearVenue!==false);
    function resetGrove(){
      a['bosque-cancel-review']?.();nav.grovePlacing=false;nav.groveBand='any';
      nav.groveSource='market';nav.groveMode='setup';nav.groveReview=null;
    }
    function groveBack(){
      a['bosque-cancel-review']?.();
      if(nav.groveMode==='review'){nav.groveReview=null;nav.groveMode='catalog';}
      else {nav.groveMode='setup';nav.groveReview=null;}
      draw();
      el['p-body'].querySelector(nav.groveMode==='catalog'?'[data-do="grove-review"]':'[data-do="grove-catalog"]')?.focus();
    }
    function setTab(id='',bay=null,changeCamera=true,unit=null){
      stageEReturn=false;
      if(!v||id!=='region'&&!canManage())return;
      const local=root.PVT_RAVE_SERVICES?.group(id);
      if(local){
        const available=v.services?.byUnit||{};
        const chosen=unit?available[unit]:Object.values(available).find(s=>s.type===id);
        if(unit&&(!chosen||chosen.type!==id))return;
        if(chosen)unit=chosen.id;
      }
      if(groveTabs.includes(id)&&id!=='bosque'&&!v.bosque?.bought)return;
      if(v.construction&&stationNames[id]&&!v.construction.pads[unit||(groveTabs.includes(id)?'bosque':id)]){
        if(!v.managing)a.map('overview');
        else if(nav.view!=='overview'||nav.tab)setTab('overview');
        const k=v.construction.cards.find(k=>k.id===id);
        if(k?.ok)planner.begin(id);else a.notice(k?.reason||'Instale a estrutura primeiro.');
        return;
      }
      nav.permitArm=false;nav.unit=unit;resetGrove();
      if(id==='bosque-pa'&&!bay)bay='e0';
      nav.region=null;nav.hidePlaces=false;
      nav.vj=false;nav.laser=null;nav.laserPoint=null;nav.ledDraft=null;nav.fog=null;
      resetSound();
      if(v.preview||v.project)a.cancel();
      if(id==='generator'){nav.genPage=null;nav.genPreview=null;}
      if(id==='canopy'&&nav.tab!=='canopy')nav.canopyModel=null;
      const sameTower=nav.bay&&bay&&C.rootOf(nav.bay)===C.rootOf(bay);
      const wasClose=nav.closeup;
      nav.closeup=!!(id==='audio'&&bay&&!M.mounted(v.model,bay)?.role?.includes('decor')&&(!sameTower||wasClose));
      nav.tab=id==='overview'?'':id;
      nav.bay=bay;nav.item=null;nav.pair=false;nav.force=false;nav.swap=false;
      if(changeCamera){
        nav.view=({projects:'audio'})[id]||id||'overview';
        pendingFocus=rackView();
      }else if(!sameTower&&(nav.closeup||wasClose))pendingFocus=rackView();
      if(v.managing)a.focus(id==='region'?null:stationNames[id]?id:'stage',unit);
      else draw();
    }
    function openMap(id,bay,unit=null,rackFocus=false){
      const fromStageE=id==='stage'&&!bay&&stageEInput?.eventPhase>0&&!stageEInput.defaultPrevented;
      reset();stageEReturn=fromStageE;opened=performance.now();nav.view=id||'overview';
      nav.tab=id==='overview'?'':id;nav.bay=bay||((id==='bosque-pa')?'e0':null);nav.unit=unit;
      if(id==='camping'){nav.tab='office';nav.officePage='permit';}
      nav.closeup=!!(id==='audio'&&bay&&(unit||rackFocus));pendingFocus=rackView();
    }
    function editDecor(id){
      if(!planner?.visible||!v?.managing||!v.construction?.cards.some(c=>c.id===id&&c.decor&&c.installed))return false;
      planner.act('pick',id);return true;
    }
    function requestFocus(){pendingFocus=planner?.editing&&planner.focus==='roof-plan'?planner.focus:rackView();draw();}
    function closeVJ(){
      nav.vj=false;draw();
      el['p-body'].querySelector('[data-do="vj-open"]')?.focus();
    }
    function vjAction(id,value){
      if(nav.tab!=='show'||!P.vj.available(v)||nav.laser||nav.laserPoint)return;
      if(id==='vj-open'){
        nav.vj=P.vj.begin(v);draw();
        el['p-body'].querySelector('[data-vj="mode"]')?.focus();
        return;
      }
      if(!nav.vj)return;
      if(id==='vj-cancel'){closeVJ();return;}
      if(id==='vj-done'){
        if(!Object.keys(nav.vj.invalid).length&&v.writable&&!v.busy&&a['vj-apply'](nav.vj.choice,nav.vj.before))closeVJ();
        return;
      }
      if(P.vj.choose(v,nav.vj,id.slice(3),value))draw();
    }
    function back(){
      if(nav.vj){closeVJ();return;}
      if(nav.grovePlacing){nav.grovePlacing=false;draw();return;}
      if(nav.tab==='bosque-pa'&&nav.groveMode!=='setup'&&nav.groveMode){groveBack();return;}
      if(nav.paDraft&&!panel.hidden&&panel.querySelector('.au-editor')){activate('aura-cancel');return;}
      if(nav.permitArm||nav.genPreview){nav.permitArm=false;nav.genPreview=null;draw();return;}
      if(planner?.visible&&planner.close())return;
      if(nav.view==='region'&&nav.tab==='region'){
        if(nav.region)setTab('region');else a.leave();return;
      }
      if(nav.laser||nav.laserPoint){closeLaser();return;}
      if(nav.tab==='screen'&&nav.ledDraft){nav.ledDraft=null;draw();return;}
      if(nav.tab==='fog'&&nav.fog&&JSON.stringify(nav.fog.choice)!==nav.fog.initial){
        nav.fog=null;draw();return;
      }
      if(['art','screen','fog'].includes(nav.tab)){setTab('show');return;}
      if(v.preview){a.cancel();return;}
      if(v.project){a.cancel();return;}
      if(nav.tab==='music'||nav.tab==='bosque-music'||nav.tab==='report'){nav.tab=v.managing?'':v.focus||'';draw();return;}
      if(nav.soundCheck){setTab('audio');return;}
      if(nav.swap||nav.build==='design'||nav.source==='stage'){
        setTab('audio',nav.bay,false);return;
      }
      if(nav.tab==='audio'&&nav.bay){
        const cell=C.bv.get(nav.bay);
        setTab('audio',cell?.parent&&!M.mounted(v.model,nav.bay)?cell.parent:null,false);return;
      }
      if(v.managing&&nav.tab){setTab('overview');return;}
      a.leave();
    }
    const metricNames={money:'Caixa',time:'Hora ou período',people:'Público',fuel:'Diesel',star:'Reputação',bolt:'Energia',land:'Terreno'};
    const metric=(glyph,text,cls='')=>'<span class="stat '+glyph+' '+cls+'" title="'+metricNames[glyph]+'">'+I(glyph,16)+'<span><span class="rave-sr">'+metricNames[glyph]+' </span>'+text+'</span></span>';
    function grovePlayer(){
      const b=v.bosque,show=!!b?.bought&&canManage(),node=el['grove-deck'];
      el.hud.toggleAttribute('data-grove-player',show);node.hidden=!show;el['grove-reveal'].hidden=!show;
      if(!show){groveExpanded=false;paint(node,'');return;}
      el['grove-reveal'].toggleAttribute('data-expanded',groveExpanded);
      el['grove-clip'].inert=!groveExpanded;el['grove-clip'].setAttribute('aria-hidden',String(!groveExpanded));
      const t=b.track||{},live=!!b.transportOn;
      const label=t.name||'Sem faixas';
      const status=b.importing&&!t.count?'Preparando faixas…':t.count&&!b.ready?label+' · '+(t.analysis==='error'?'Falha na análise':'Analisando'):label;
      paint(node,B(live?'bosque-pause':'bosque-play',I(live?'pause':'play',13),'transport',live?b.canPause:b.canPlay&&b.ready,'',live?'Pausar Bosque':'Tocar no Bosque')+
        B('info','<span class="grove-source">Bosque</span><span class="track">'+E(status)+'</span>'+I('list',14),'grove-queue',true,'bosque-music','Fila do Bosque · '+label)+
        B('bosque-file',I('plus',14),'grove-add',b.canImport,'','Adicionar faixas ao Bosque'));
    }
    function watch(){
      const f=v.flow,o=v.op,n=v.n;
      let items=[metric('money',R(v.money.cash)),metric('time',o.phase.clock),metric('people',f.admittedInside+' / '+n.capacity),
        metric('fuel',dec(o.fuelMl/1000)+' L',v.reserve<100?'hot':'')];
      if(v.managing)items.push(metric('star',n.stars+' · '+n.points+'/100','rep'),metric('bolt',dec(o.demandWatts/1000,2)+' / '+dec(o.generatorWatts/1000,2)+' kW','load'+(o.tripped?' hot':'')));
      if(v.construction&&!v.construction.ready&&!v.daytime)items=[metric('money',R(v.money.cash)),metric('time',(v.festival?'Dia ':'Noite ')+n.night),
        metric('star',n.stars+' · '+n.points+'/100','rep'),metric('land',E(v.n.layout.lot.name))];
      paint(el.watch,items.join('<span class="divider"></span>'));
      const reveal=v.started&&!v.busy&&!o.outcome&&!planner?.editing&&nav.tab!=='office';
      const prior=v.dayReport?.totals?B('info',I('report',15)+' Balanço · N'+E(v.dayReport.number),'hour-chip',true,'report','Balanço da noite '+E(v.dayReport.number)):'';
      let actions='';
      if(reveal&&v.daytime){
        actions=prior+B('skip-day','Avançar até 22h '+I('arrow',16),'hour-main',v.writable&&v.dawnCanSkip)+
          (v.dawnSkipReason?'<span class="hour-chip">'+E(v.dawnSkipReason)+'</span>':'');
      }else if(reveal&&v.construction?.ready&&!o.started&&v.dayReport?.totals&&!v.playing&&!v.playingDeck){
        actions=prior+'<span class="hour-chip">'+I(canManage()?'play':'gate',14)+(canManage()?'22h · Aguardando Play':'22h · Volte à festa para dar Play')+'</span>';
      }
      paint(el['day-plan'],actions);
      const t=v.track;
      let deck;
      if(!canManage())deck='';
      else if(!t.count)deck=B('load',I('music',16)+(v.busy?'Preparando…':'Abrir MP3 / WAV'),'load',!v.busy);
      else{
        const label=v.full?E(t.name||'Faixa selecionada'):t.status==='error'?'Erro na faixa':'Full · '+Math.floor(t.analysisProgress||0)+'%';
        const live=v.playing||v.playingDeck;
        deck=B(live?'pause':'play',I(live?'pause':'play',15),'transport',live||!v.daytime&&v.full&&!v.busy&&!o.outcome&&v.construction?.ready!==false,'',live?'Pausar':v.daytime?'A pista abre às 22h':v.construction?.ready===false?'Conclua a montagem':'Play')+
          B('info','<span class="track">'+label+'</span>'+I('list',15),'',true,'music','Fila de música')+glyph('load','plus','Adicionar MP3 ou WAV','','');
      }
      grovePlayer();
      if(el.hud.hasAttribute('data-grove-player')&&deck){
        const active=!!(v.bosque?.transportOn||v.bosque?.playing),verb=groveExpanded?'Recolher':'Expandir';
        deck='<span class="main-stage-label">Palco principal</span>'+deck+
          '<button type="button" class="grove-disclosure'+(active?' is-playing':'')+'" data-do="grove-toggle" aria-expanded="'+groveExpanded+'" aria-controls="grove-player-body" aria-label="'+verb+' player do Bosque'+(active?' — tocando':'')+'" title="'+verb+' player do Bosque'+(active?' — tocando':'')+'"><span class="grove-indicator" aria-hidden="true"></span><span class="grove-disclosure-label">Bosque</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button>';
      }
      // IDs remain stable for keyboard navigation and the native player.
      paint(el.deck,deck.replace(/data-do="(load|play|pause)"/g,'id="rave-$1" data-do="$1"'));
    }
    function alert(){
      const o=v.op,f=v.flow,n=v.n,line=root.PVT_RAVE_SERVICES?.queueAlert(v.services?.byUnit,v.serviceUnit);
      let msg='',to='generator',icon='alert';
      if(v.error){msg=E(v.error);to='save';}
      else if(o.tripped)msg='Disjuntor aberto · '+kw(o.demandWatts)+' de '+kw(o.generatorWatts);
      else if(v.pending) {msg='Entrega de diesel em '+Math.ceil(v.pending.etaMs/1000)+' s';icon='fuel';}
      else if(!o.fuelMl)msg='Sem diesel · Pedir entrega';
      else if(!v.kit.sound){msg='Nenhuma caixa ligada';to='audio';}
      else if(v.playing&&v.reserve<76&&(v.festival||v.reserve*1000<o.nightMs-o.elapsedMs))msg='Diesel para '+time(v.reserve);
      else if(f.jamTime>1.7&&!v.managing){msg='Dê passagem ao público';to='';}
      else if(v.intermission){
        msg=v.playing||v.bosque?.playing?'Intervalo'+(f.present?' · saindo '+f.present:'')+(f.inTransit?' · em trânsito '+f.inTransit:''):
          'Intervalo · Play para liberar '+(f.present+f.inTransit);
        icon='gate';to='gate';
      }
      else if(!v.audience&&(f.alert==='water'||f.alert==='drink')){msg=f.alert==='water'?'Faltou água no bar':'Faltou drink no bar';to='bar';}
      else if(line){msg=E(line.label)+' · '+line.queue+' pessoas na fila';icon=line.type;to=line.id;}
      else if(v.playing&&n.kind==='grid'&&o.phase.id==='warmup'&&v.peak>o.generatorWatts)msg='Pico previsto acima do limite';
      else if(v.track.error){msg=E(v.track.error);to='music';}
      else if(v.track.status==='ended'&&!v.busy&&!v.daytime&&!v.playing){msg='Faixa encerrada · Escolha a próxima';to='music';icon='music';}
      if(v.intermission&&to==='generator'&&o.fuelMl&&!o.tripped&&msg)
        msg='Intervalo · '+msg;
      const targetIsUnit=!!v.services?.byUnit?.[to];
      if((targetIsUnit?v.serviceUnit===to:v.focus===to||nav.tab===to)||o.outcome||v.construction?.ready===false&&!v.error&&!v.track.error)msg='';
      if(!canManage()&&to!=='save')to='';
      el.call.dataset.state=v.error||v.track.error?'error':icon==='alert'?'warning':'info';
      if(el.call.dataset.state==='error')icon='error';
      paint(el.call,msg?I(icon,16)+'<span>'+msg+'</span>'+(to?I('arrow',14):''):'');
      el.call.dataset.do=to==='save'?'save-retry':to==='music'?'info':to?'jump':'';
      el.call.dataset.value=to;
    }
    function drawAudience(){
      const snapshot=v.audience,suspended=v.managing||v.op.outcome||v.festivalDead||v.daytime||v.construction&&!v.op.started;
      el.audience.hidden=!snapshot||!!suspended;
      if(!el.audience.hidden){
        const meters=[['sound','Som','audio'],['bar','Bar','bar'],['food','Comida','food'],['wc','WC','wc']];
        paint(el['audience-grid'],meters.map(([id,label,glyph])=>{
          const r=snapshot[id],value=Number.isFinite(r?.value)?Math.round(clamp(r.value,0,100)):null;
          const tip=(r?.reason||(value===null?'Ainda sem observações.':'Satisfação estimada.'))+
            (r?.sample>0?' · '+r.sample+(r.sample===1?' pessoa avaliada':' pessoas avaliadas'):'');
          const name=id==='wc'?'Banheiros':label;
          const attributes=value===null?' data-empty':' aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+value+'"'+(value<50?' data-low':'');
          return '<div class="audience-slot" tabindex="0" data-kind="'+id+'" role="'+(value===null?'img':'meter')+'" aria-label="'+E(name)+'" aria-valuetext="'+E((value===null?'Sem dados':value+'%')+' · '+tip)+'"'+attributes+'>'+
            '<span class="audience-level" aria-hidden="true">'+(value===null?'–':value+'%')+'</span><span class="audience-rail" aria-hidden="true"><span class="audience-fill" style="transform:scaleY('+((value||0)/100)+')"></span></span>'+
            '<span class="audience-label" aria-hidden="true">'+P.serviceIcon(glyph,14)+label+'</span><span class="audience-tip" aria-hidden="true">'+E(tip)+'</span></div>';
        }).join(''));
      }
      const labels={water:'Água',drink:'Drink',isotonic:'Isotônico',meal:'Sanduíche',veggie:'Wrap'};
      if(v.managing&&v.construction?.ready&&nav.view==='overview'&&!nav.tab&&canManage()&&
          !v.op.outcome&&!v.festivalDead&&v.op.started&&!v.intermission&&!planner?.editing){
        const {pads}=v.construction,delivering=new Set((v.depot?.orders||[]).map(q=>q.sku));
        const low=['bar','food'].filter(id=>pads[id]).flatMap(id=>v.services[id]?.items||[])
          .filter(p=>p.stock<=2&&(!pads.depot||!p.depotStock&&!delivering.has(p.id)))
          .sort((a,b)=>a.stock-b.stock);
        const p=low[0];
        let html='';
        if(p){
          const critical=low.filter(m=>!m.stock).length;
          const headline=critical>1?critical+' itens esgotados':(labels[p.id]||p.label)+(critical?' em falta':' · restam '+p.stock+' un.');
          const sub=pads.depot?'Repor no depósito':'Instalar depósito · '+R(v.construction.cards.find(k=>k.id==='depot').cost);
          html=B('supply',P.serviceArt(p.id)+'<span><strong>'+E(headline)+'</strong><br><span class="stock-n">'+E(sub)+'</span></span>'+I('arrow',13),
            'stock-alert',true,pads.depot&&v.depot?.low?.length>1?'low':p.id,headline+' · '+sub);
        }
        paint(el['stock-alerts'],html);return;
      }
      const list=suspended||!canManage()?[]:(snapshot?.shortages||[]);
      paint(el['stock-alerts'],list.filter(m=>Object.hasOwn(labels,m.sku)&&['bar','food'].includes(m.station)&&m.count>0).slice(0,5).map(m=>{
        const label=labels[m.sku],n=m.count,summary=n===1?'1 pessoa tentou pedir':n+' pessoas tentaram pedir';
        return B('jump',P.serviceArt(m.sku)+'<span><strong>'+E(label)+' em falta</strong><br><span class="stock-n">'+summary+'</span></span>'+I('arrow',13),'stock-alert',true,m.station,label+' em falta · '+summary+' · Abrir '+stationNames[m.station]);
      }).join(''));
    }
    function criticalReport(){
      const c=v.critical;
      if(!c||c.phase)return '';
      const detail=!c.balance?'Quitado. A última chance já foi usada.':c.due?
        'Parcela adiada para proteger o diesel. Nova tentativa na próxima virada.':
        c.grace?'Carência de mais '+c.grace+(c.grace===1?' virada.':' viradas.'):'Próxima parcela de '+R(c.terms.fee)+' na virada.';
      return '<section class="debt-note">'+head('Empréstimo crítico')+
        row(c.paid+' de '+c.terms.count+' parcelas pagas',R(c.balance)+' a pagar')+sub(detail)+'</section>';
    }
    function criticalDialog(){
      const c=v.critical,t=c.terms,over=c.phase==='over',ok=v.writable&&!v.busy;
      const schedule=Array.from({length:t.grace+t.count},(_,i)=>'<span class="'+(i<t.grace?'':'due')+'">'+
        (i+1)+'ª<b>'+(i<t.grace?'—':R(t.fee))+'</b></span>').join('');
      const content=over?
        '<h2 id="critical-title">Fim de jogo</h2>'+sub('A festa ficou sem diesel e sem caixa para reabrir. Você já usou o empréstimo crítico desta partida.')+
          stats('Ingressos',String(v.totals.tickets),'Reputação',String(v.n.reputation))+
          row('Caixa final',R(v.money.cash))+row('Dívida crítica restante',R(c.balance))+
          sub('Seu histórico fica salvo. Você pode começar outra rave pelo menu.'):
        '<h2 id="critical-title">Empréstimo crítico</h2>'+
          sub('O gerador parou. Falta dinheiro para comprar diesel. Esta é a última chance de manter a festa.')+
          stats('Entra no caixa',R(t.cash),'Total fixo a pagar',R(t.fee*t.count))+
          row('Caixa após aceitar',R(v.money.cash+t.cash))+
          '<div>'+sub('Duas viradas de carência. Depois, quatro parcelas de '+R(t.fee)+'.')+
          '<div class="schedule" aria-hidden="true">'+schedule+'</div></div>'+
          sub('O pagamento é automático na virada. Se faltar a reserva de diesel, a parcela fica para depois.')+
          sub('Se quebrar de novo, a partida termina, mesmo que o empréstimo já esteja quitado.','risk')+
          main('critical-accept',c.confirm?'Confirmar empréstimo de '+R(t.cash):'Revisar empréstimo',ok,c.token,c.confirm)+
          (c.confirm?main('critical-cancel','Cancelar',true):'');
      return '<article class="last-credit" role="dialog" aria-modal="true" aria-labelledby="critical-title">'+
        head((v.festival?'Festival · Dia ':'Noite ')+E(v.n.night)+' · '+(over?'Partida encerrada':'Última chance'))+
        content+(v.error?main('save-retry','Tentar salvar novamente',true):'')+
        B('slot-menu',over?'Voltar ao menu':'Salvar e decidir depois',over?'action primary':'action quiet',ok)+
        (v.notice&&!c.confirm&&!over?sub(E(v.notice)):'')+'</article>';
    }
    function drawer(){
      const p=P.render(v,nav,a);
      if(p&&!['music','bosque-music','audio','projects'].includes(nav.tab))panel.dataset.ops=nav.tab;
      else panel.removeAttribute('data-ops');
      const key=(p?.aura?'aura|':'')+nav.tab+'|'+(v.serviceUnit||'')+'|'+nav.soundCheck+'|'+nav.source+'|'+nav.build+'|'+nav.band+(nav.tab==='generator'?'|'+nav.genPage+'|'+nav.genPreview:'')+(nav.tab==='office'?'|'+nav.officePage+'|'+nav.view:'')+'|'+(nav.bay||'')+(nav.tab==='bosque-pa'?'|'+nav.groveMode+'|'+nav.groveSource+'|'+nav.groveReview:'')+'|'+nav.swap+'|'+v.project+'|'+(nav.vj?'vj':nav.laser?.id||nav.laserPoint||'');
      panel.classList.toggle('office-console',!!p?.wide);panel.classList.toggle('depot-console',!!p?.depot);panel.classList.toggle('energy-console',!!p?.energy);
      if(!p){panel.hidden=true;panelStamp='';}
      else{
        panel.hidden=false;panel.classList.toggle('local',!v.managing||['music','bosque-music','report','bar','gate','generator','canopy'].includes(nav.tab));
        const header=P.serviceIcon(p.glyph,24)+'<div class="copy">'+head(E(p.eyebrow))+'<h2>'+E(p.title)+'</h2></div>'+glyph('back','close','Fechar · Esc');
        const footer=nav.tab==='report'&&v.daytime&&v.dayReport?.totals?
          (v.dawnSkipReason?sub(E(v.dawnSkipReason)+' Aguarde a entrega para avançar.'):'')+
          main('skip-day','Avançar para a próxima noite',v.writable&&!v.busy&&v.dawnCanSkip)+
          main('back','Continuar organizando a festa',true):(p.footer||'');
        paint(el['p-head'],header);paint(el['p-body'],(nav.tab==='report'?criticalReport():'')+(p.body||''));paint(el['p-foot'],footer);
        if(key!==panelStamp){el['p-body'].scrollTop=0;const area=el['p-body'].querySelector('.oc-main');if(area)area.scrollTop=0;}
        panelStamp=key;
      }
      root.PVT_RAVE_FILM_LIVE?.office(p?.wide&&nav.tab==='office'&&nav.officePage==='overview'?
        el['p-body'].querySelector('[data-film-office]'):null);
      const plot=v.started&&v.managing&&v.construction&&nav.view==='overview'&&!nav.tab&&!v.op.outcome&&!v.festivalDead;
      const buildWidth=planner?.update(v,!!plot);
      // Detail panels own the SVG. The overview has a separate overlay that
      // reprojects its labels and grid on the ground, including after a pan.
      if(plot&&el.lines._path){el.lines._path='';el.lines.innerHTML='';}
      const inset=plot?buildWidth||0:panel.hidden?0:panel.offsetWidth+parseFloat(getComputedStyle(box).getPropertyValue('--rail'))+10;
      if(inset!==measure){measure=inset;box.style.setProperty('--inset',measure+'px');}
      const full=p&&(p.wide||p.energy||p.depot||root.innerWidth-measure<470);
      box.classList.toggle('in-console',!!full);
      director.setDrawer(full?Math.min(measure,root.innerWidth*.56):measure,plot?planner.bottom:0);
    }
    function footer(){
      if(!v.managing)return;
      if(planner?.visible)return;
      const pick=v.bench.front.preview;
      let html='',help='';
      if(v.preview){
        const b=C.bv.get(pick.slotId);
        html='<div class="editbar"><span class="text sub">'+E(b.name)+'</span>'+
          (pick.canMirror?B('mirror',I('link',16)+' Espelhar',pick.linked?'chosen':''):'')+
          B('cancel','Cancelar','')+B('commit',I('check',15)+' Salvar','primary')+'</div>';
        help='Arraste para mover · arco para girar'+(pick.limits.y[1]>pick.limits.y[0]?' · seta para altura':'');
      }else if(v.project){
        html='<div class="editbar">'+(pick?.canMirror?B('mirror',I('link',15)+' Espelhar',pick.linked?'chosen':''):'')+B('cancel','Sair da prévia','')+'</div>';
        help='Clique em uma caixa para editar o projeto';
      }else{
        const selected=groveTabs.includes(nav.tab)?'bosque':({projects:'audio',art:'show',screen:'show',fog:'show',canopy:'show'})[nav.tab]||nav.view;
        html='<nav class="toolstrip" aria-label="Vistas do recinto">'+tabs.filter(([id])=>(id==='region'||canManage())&&(id!=='bosque'||v.bosque?.bought)&&(id!=='depot'||v.depot)&&(!v.construction||v.construction.ready||id==='overview'||id==='region')).map(([id,label])=>B('tab',P.serviceIcon(id==='bosque'?'stage':id,17)+'<span>'+label+'</span>',selected===id?'chosen':'',true,id,label,selected===id)).join('')+
          '<span class="divider"></span>'+B('leave',I('back',17)+'<span>Voltar</span>','',true,'','Voltar à pista')+'</nav>'+
          '<div class="shorts">'+(nav.view==='region'&&!nav.region?glyph('labels',nav.hidePlaces?'eye-off':'eye',nav.hidePlaces?'Mostrar lugares':'Ocultar lugares','',nav.hidePlaces?'icon chosen':'icon'):'')+
          (nav.view==='audio'&&nav.bay?B('rack-focus',I(nav.closeup?'overview':'audio',16)+'<span>'+(nav.closeup?'Ver PA':'Detalhe')+'</span>','pa-detail',true):'')+glyph('zoomIn','zoomIn','Aproximar')+glyph('zoomOut','zoomOut','Afastar')+glyph('center','reset','Centralizar')+'</div>';
        if(nav.view==='region'){
          const key=nav.region;
          help=key?coast.views[key][0]+(key==='patio'?' · Desembarque a pé · até '+coast.park.occupants+' pessoas por carro':'')+' · Esc para ver a região':
            nav.hidePlaces?'':!canManage()?'Aproxime-se da festa para gerenciar o recinto':'Selecione um lugar para aproximar · arraste para explorar';
        }
        else if(nav.grovePlacing)help='Clique no ponto da torre para confirmar · Esc cancela';
        else if(nav.view==='bosque-pa'&&!nav.bay)help='Escolha uma torre para ajustar o PA';
        else if(nav.view==='audio'&&!nav.bay)help='Escolha uma base para montar uma torre';
        else if(nav.view==='audio'&&(nav.design||nav.transfer||nav.item))help='Prévia · nenhuma cobrança';
        else if(nav.view==='overview'&&performance.now()-opened<12500)help='Arraste o terreno · roda para aproximar · botão direito para girar';
      }
      if(tip&&performance.now()-tipAt<2000)help=tip;
      paint(el.foot,html);paint(el.tips,help?'<span>'+E(help)+'</span>':'');
    }
    // Marker IDs are semantic, never material IDs or mapping indices.
    function fogDraft(scope='fog-l'){
      const F=root.PVT_RAVE_FOG_MACHINE;
      if(nav.tab!=='fog'||!v.managing||v.critical?.phase||!F.installed(v.kit))return null;
      const before=JSON.stringify(v.fogSetup),stage=v.kit.rig.stage;
      if(nav.fog?.before===before&&nav.fog?.stage===stage)return nav.fog;
      const choice=F.setup(v.fogSetup,v.vjLook);
      return {before,stage,choice,initial:JSON.stringify(choice),scope};
    }
    function pins(){
      const f=v.bench.front,s=v.space,active=nav.view,draft=f.preview,stage=-59;
      const points=[];
      function add(id,label,g,x,y,z,more={}){points.push({id,label,g,x,y,z,...more});}
      function point(id,g,label,x,z,h){
        if(v.site.frames?.stage&&['stage','show'].includes(active)){
          const q=v.site.frames.stage.at(x,z);x=q.x;z=q.z;
        }
        add(id,label,g,x,a.floor(x,z)+h,z);
      }
      if(active==='region'&&!nav.region&&!nav.hidePlaces){
        for(const [key,[label,icon,x,z]] of Object.entries(coast.views)){
          add('region:'+key,label,({festa:'festa',praia:'shore'})[key]||icon,x,a.floor(x,z)+(key==='mata'?11:2),z,{region:key,cls:'coast',inert:key==='festa'&&!canManage()});
        }
      }else if(active==='overview'&&!v.construction){
        point('stage','stage','Palco',stage,s.booth,2.14);
        point('show','show','Luz e arte',stage+s.width*.72,s.front,s.height+.1);
        point('audio','audio','PA',stage-s.main,s.front,1.5);
        const tent=v.canopies?.pose;
        point('canopy','canopy','Tendas',tent?.x??stage,tent?.z??5.35,v.kit.canopy?4.7:.2);
        const bar=S.barPoint(v.site,v.site.offset.bar.x-49.22,3.56);
        point('bar','bar','Bar',bar.x,bar.z,1.95);
          for(const [id,key] of [['food','food'],['wc','toilet']]){
            const p=v.services?.[key]?.pin;
            if(Number.isFinite(p?.x)&&Number.isFinite(p?.z))point(id,id,stationNames[id],p.x,p.z,p.h??1.8);
          }
        for(const [id,glyph] of [['office','office'],['circus','circus'],['depot','depot']]){
          const p=v.site.stations.find(p=>p.id===id);
          if(p)point(id,glyph,stationNames[id],p.x,p.z,2.1);
        }
        point('generator','bolt','Gerador',v.site.land.generator.x+.24,v.site.land.generator.z+.57,2.2);
        if(v.bosque?.available)point('bosque','stage','Palco do Bosque',v.bosque.pin.x,v.bosque.pin.z,1.7);
        point('gate','gate','Portaria',-62.15,15.4,3.55);
        point('land','land','Terreno',Math.min(v.kit.lot.right-2,-39),Math.max(v.kit.lot.back+.15,-18.1),1.48);
      }else if(active==='bosque'&&v.bosque?.bought){
        const {anchors:a}=v.bosque;
        point('bosque','stage','Palco do Bosque',a.stage.x,a.stage.z,1.12);
        point('bosque-pa','audio','PA do Bosque',a.pa.x,a.pa.z,.67);
        point('bosque-generator','bolt','Gerador Secundário',a.generator.x,a.generator.z,.92);
      }else if(active==='bosque-pa'&&v.bosque?.bought){
        const b=v.bosque,B=root.PVT_RAVE_BOSQUE;
        for(const slot of b.rackPins){
          if(!slot.supported)continue;
          const label=slot.level?'Via '+(1+slot.level):'Base';
          add('grove:'+slot.slot,B.sideLabel[slot.side]+' · '+label,slot.occupied?'audio':'plus',slot.x,slot.y,slot.z,
            {groveSlot:slot.slot,groveSide:slot.side,groveLevel:slot.level,cls:nav.bay===slot.slot?'chosen':''});
        }
      }else if(active==='stage'||active==='show'){
        point('stage','stage','Palco',stage,s.front-.1,1.12);
        point('art','art','Cenografia',stage,s.back+.5,s.height*.68);
        point('show','show','Luz e VJ',stage+s.width*.75,s.front,s.height);
        point('canopy','canopy','Tendas',stage-5.6,3.7,1.19);
        point('audio','audio','PA',stage-s.main,s.front,1.4);
      }else if(active==='land'){
        const l=(v.construction?root.PVT_RAVE_BUILD.lots:W.plots)[v.kit.lot.tier+1]||v.kit.lot;
        point('land','land',l.name,stage,l.back,1.51);
      }else if(active==='audition'){
        for(const z of v.kit.field.zones){
          const value=root.PVT_RAVE_ACUSTICA.pressure(z,v.n.capacity);
          add('listen-'+z.id,z.label+' · '+value.index+'%','wave',z.x,a.floor(z.x,z.z)+1.55,z.z,
            {zone:z.id,cls:'listen'+(nav.zone===z.id?' active':'')});
        }
      }else if(active==='audio'){
        const picked=draft?.slotId||nav.bay,rack=C.rootOf(picked);
        const occupied=new Map(f.units.map(u=>[u.slotId,u]));
        const installedLevels=rack?C.chain(rack).filter(id=>occupied.has(id)).length:0;
        const previewing=nav.design||nav.item||nav.transfer;
        for(const slot of f.slots){
          const expanded=!previewing&&rack===slot.root;
          if(slot.parent&&!expanded&&!v.project)continue;
          if(slot.parent&&!slot.occupantId&&v.preview&&!slot.allowed)continue;
          const aboveHere=!slot.parent?C.chain(slot.id).map(b=>occupied.get(b)).filter(Boolean):[];
          const folded=aboveHere.length>1&&!expanded&&!v.project;
          const project=v.bench.plan?.parts.find(p=>p.slotId===slot.id);
          const u=f.units.find(x=>x.id===slot.occupantId);
          const editing=draft&&(draft.slotId===slot.id||draft.linked&&draft.mirrorSlotId===slot.id);
          let pose=editing?(draft.slotId===slot.id?draft.pose:draft.mirrorPose):project?.pose||u?.pose;
          if(u&&v.preview&&[draft.unitId,draft.mirrorUnitId].includes(u.id)&&!editing)pose=null;
          if(v.project&&!project&&!slot.allowed)continue;
          const opposite=editing&&slot.id!==draft.slotId&&C.forms[draft.sku]?
            C.display(v.model.own.find(x=>x.id===draft.mirrorUnitId),v.model.state):null;
          const unit=opposite?{...opposite,scale:C.mountScale(C.bv.get(slot.id),opposite)}:editing?draft:project||u;
          const tip=folded?aboveHere.at(-1):unit;
          const spec=tip&&root.PVT_SPEAKER_CATALOG.get(tip.key);
          const rise=folded&&pose?Math.max(0,tip.pose.y-pose.y):0;
          const above=pose?(spec?(spec.bounds[1][1]-spec.bounds[0][1])*(unit.scale||1):1.1)+.38+rise:.13;
          const pos=pose||slot.pose,empty=!pose;
          const title=slot.label+(folded?' · '+aboveHere.length+' caixas':pose&&spec?' · '+spec.name:'');
          const sel=draft?slot.id===draft.slotId:!previewing&&slot.id===nav.bay;
          const cls='slot'+(empty?'':' mounted '+(project||editing?'':u?.energized?'live':'off'))+
            (sel?' active':'')+((v.project||v.preview)&&!slot.allowed&&!editing&&!sel?' ghost':'');
          const id=slot.id;
          const rail=expanded&&!v.preview&&!v.project&&installedLevels>1&&slot.occupantId&&pose?
            C.bv.get(slot.root)?.k||0:0;
          add(id,title,empty?'plus':sel?'move':C.bySku.get(unit?.sku)?.role==='decor'?'show':'audio',pos.x,pos.y+above,pos.z,
            {slot,cls:cls+(previewing&&slot.root===rack?' ghost':''),sel,pose,above,
              count:folded?aboveHere.length:0,level:rail||expanded&&slot.occupantId&&slot.parent?slot.level:0,
              rail, bounds:spec?.bounds, scale:unit?.scale||1,
              grounded:aboveHere.length>1||C.bySku.get(u?.sku)?.role==='sub',uid:editing?(draft.slotId===slot.id?draft.unitId:draft.mirrorUnitId):project?.id||u?.id});
        }
      }
      if(active==='show'&&nav.tab==='show'&&v.kit.laser&&!nav.vj){
        const e=nav.laser,chosen=nav.laserPoint;
        if(e||chosen)points.length=0;
        if(!chosen)for(const f of L.worldFixtures(s,a.floor,e?.draft||v.laserSetup,v.kit.laserPoints,v.site.frames?.stage)){
          if(e&&f.id!==e.id&&f.id!==L.peer(e.id))continue;
          add('laser-'+f.id,f.label,'show',f.x,f.y,f.z,
            {laser:f,lsel:f.id===e?.id,cls:f.id===e?.id?'tiny active':'tiny'});
        }
        if(!e)for(const p of v.laserPoints||[]){
          if(!p.compatible||p.installed||p.stored||chosen&&chosen!==p.id)continue;
          const f=L.worldPoint(s,a.floor,p.id,v.site.frames?.stage);
          if(f)add('laser-point-'+p.id,p.label+' · '+p.watts+' W','plus',f.x,f.y,f.z,
            {laserPoint:p.id,cls:p.id===chosen?'tiny active':'tiny'});
        }
        if(e&&L.isBase(e.id))for(const m of Object.keys(L.mountNames)){
          if(m===e.draft[e.id].mount)continue;
          const raw=L.edit(e.draft,e.id+':mount:'+m),f=L.worldFixtures(s,a.floor,raw,v.kit.laserPoints,v.site.frames?.stage).find(q=>q.id===e.id);
          add('fit-'+m,L.mountNames[m],'plus',f.x,f.y,f.z,{fit:m});
        }
      }
      if(active==='fog'&&nav.fog)for(const p of root.PVT_RAVE_FOG_MACHINE.points(s,v.site.frames?.stage)){
        add(p.id,'Fumaça · '+p.name,'show',p.x,p.y,p.z,{fog:p.id,cls:'tiny'+(nav.fog.scope===p.id?' active':'')});
      }
      targets=points;
      const cap=active==='audio'&&points.find(p=>p.sel&&p.pose);
      const hasHeight=cap&&!cap.grounded&&['main','wing','fill'].includes(C.bv.get(cap.id).zone);
      const stamp=points.map(p=>[p.id,p.cls,p.uid,p.label,p.g,p.count,p.level,p.grounded,p.inert].join('/')).join('|');
      if(stamp===markerStamp)return;
      markerStamp=stamp;
      let html=points.map(p=>'<button type="button" class="mark '+(p.cls||'tiny')+'" aria-label="'+E(p.label)+'" data-mark="'+p.id+'"'+
        (p.inert?' disabled':'')+(p.slot?' data-tip="'+E(p.label)+'"':'')+'>'+(p.level?'<b>'+p.level+'</b>':P.serviceIcon(p.g,16))+(p.count?'<b class="pa-count">'+p.count+'</b>':'')+(p.slot?'':'<span>'+E(p.label)+'</span>')+'</button>').join('');
      if(cap){
        const handle=(kind,name,glyph)=>'<button type="button" class="handle" aria-label="'+name+'" data-tip="'+name+'" data-handle="'+kind+'">'+I(glyph,16)+'</button>';
        html+=handle('rotate','Girar','rotate')+(hasHeight?handle('lift','Ajustar altura','up'):'');
      }
      if(nav.laser)html+='<button type="button" class="handle" aria-label="Mira do laser; ajuste com as setas" data-tip="Arraste ou use as setas" data-handle="laser-aim">'+I('move',16)+'</button>';
      const focused=el.marks.contains(doc.activeElement)?doc.activeElement.dataset:null;
      const mark=focused?.mark,handle=focused?.handle;
      el.marks.innerHTML=html;
      if(mark||handle){
        const match=[...el.marks.children].find(node=>mark?node.dataset.mark===mark:node.dataset.handle===handle);
        match?.focus({preventScroll:true});
      }
      markerBy=new Map([...el.marks.children].map(m=>[m.dataset.mark||m.dataset.handle,m]));
    }
    const xy=p=>p.x.toFixed(1)+' '+p.y.toFixed(1);
    function outline(points,color,fill='none',closed=true,extra=''){
      if(points.some(p=>!p))return '';
      return '<path d="M'+points.map(xy).join('L')+(closed?'Z':'')+'" stroke="'+color+'" fill="'+fill+'" stroke-width="1.5" '+extra+'/>';
    }
    function place(el,x,y){
      const key='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) translate(-50%,-50%)';
      if(el.style.transform!==key)el.style.transform=key;
    }
    // Draw a single reserved rail for the selected stack. Lay it out before
    // ordinary pins, so an occlusion never wraps the highest way to the bottom.
    function wayRail(points,view,width,height){
      const entries=points.filter(p=>p.rail&&p.pose).map(p=>{
        const v=p.pose,c=Math.cos(v.yaw),s=Math.sin(v.yaw);
        const [lo,hi]=(p.bounds||[[-.45,0,-.45],[.45,1,.45]]).map(b=>b.map(n=>n*p.scale));
        const boxes=[];
        for(const i of [0,1])for(const k of [0,1])for(const h of [0,hi[1]-lo[1]]){
          const u=(i?hi:lo)[0],r=(k?hi:lo)[2],q=view(v.x+u*c+r*s,v.y+h,v.z+r*c-u*s);
          if(q)boxes.push(q);
        }
        const q=view(v.x,v.y+(hi[1]-lo[1])*.55,v.z);
        if(!q||!boxes.length)return null;
        return {p,w:17,y:q.y,left:Math.min(...boxes.map(q=>q.x)),right:Math.max(...boxes.map(q=>q.x))};
      }).filter(Boolean).sort((a,b)=>b.p.slot.level-a.p.slot.level);
      if(entries.length<2)return {items:new Map(),turn:null};
      const left=Math.min(...entries.map(e=>e.left)),right=Math.max(...entries.map(e=>e.right));
      const preferred=entries[0].p.rail,leftRoom=left-24,rightRoom=width-24-right;
      const room=preferred<0?leftRoom:rightRoom,other=preferred<0?rightRoom:leftRoom;
      const side=room>=35||room>=other?preferred:-preferred;
      const x=clamp(side<0?left-28:right+28,22,width-22);
      const top=78,bottom=Math.max(top+4,height-144),span=entries.length-1;
      const gap=Math.min(41,(bottom-top)/span);
      for(const [i,row] of entries.entries()){
        row.x=x;
        row.anchor={x:side<0?row.left:row.right,y:row.y};
        const min=i?entries[i-1].y+gap:top;
        row.y=clamp(row.y,min,Math.max(min,bottom-(span-i)*gap));
      }
      const turn=entries.some(e=>e.p.sel)?{x,y:entries.at(-1).y+42,w:17,side}:null;
      return {items:new Map(entries.map(e=>[e.p.id,e])),turn};
    }
    // Like the main PA, each Bosque tower has a rail: never wrap its highest via below the others.
    function groveRails(points,view,width,height){
      const sides=new Map(),result=new Map();
      for(const p of points){
        if(!p.groveSlot)continue;
        const q=view(p.x,p.y,p.z),node=markerBy.get(p.id);
        if(!q||!node||q.x< -50||q.x>width+50||q.y< -28||q.y>height+28)continue;
        if(!sides.has(p.groveSide))sides.set(p.groveSide,[]);
        sides.get(p.groveSide).push({p,anchor:q,w:node.offsetWidth/2+3});
      }
      const groups=[...sides.values()].map(rows=>({rows,x:rows.reduce((sum,r)=>sum+r.anchor.x,0)/rows.length,
        w:Math.max(...rows.map(r=>r.w))})).sort((a,b)=>a.x-b.x);
      if(groups.length===2){
        const [l,r]=groups,sep=l.w+r.w+8;
        if(r.x-l.x<sep&&width>=2*sep+16){
          l.x=clamp((l.x+r.x-sep)/2,l.w+8,width-r.w-sep-8);r.x=l.x+sep;
        }
      }
      for(const {rows,x,w} of groups){
        rows.sort((a,b)=>b.p.groveLevel-a.p.groveLevel);
        const top=80,bottom=Math.max(top,height-105),gap=Math.min(42,(bottom-top)/Math.max(1,rows.length-1));
        for(let i=0;i<rows.length;i++){
          const row=rows[i],lo=i?rows[i-1].y+gap:top,hi=bottom-(rows.length-1-i)*gap;
          row.x=clamp(x,w+8,Math.max(w+8,width-w-8));row.y=clamp(row.anchor.y,lo,Math.max(lo,hi));
          result.set(row.p.id,row);
        }
      }
      return result;
    }
    function position(){
      const width=innerWidth-measure,view=director.view;
      const grove=nav.view==='bosque-pa'?groveRails(targets,view,width,innerHeight):null;
      const rail=wayRail(targets,view,width,innerHeight),lines=[],boxes=[...rail.items.values()];
      if(rail.turn)boxes.push(rail.turn);
      screen=[];
      for(const p of targets){
        const node=markerBy.get(p.id);if(!node)continue;
        const q=view(p.x,p.y,p.z),floor=view(p.x,a.floor(p.x,p.z)+.02,p.z);
        const onRail=rail.items.get(p.id)||grove?.get(p.id);
        node.hidden=!onRail&&(!q||q.x< -50||q.x>width+50||q.y< -28||q.y>innerHeight+28);
        if(node.hidden)continue;
        if(onRail){
          const {x,y,anchor}=onRail;place(node,x,y);
          screen.push({...p,x,y,ground:floor});
          if(Math.hypot(anchor.y-y,anchor.x-x)>18)lines.push(outline([{x,y},anchor],'#b3e0ee99','none',false));
          continue;
        }
        const w=p.slot?17:node.offsetWidth/2+3;
        // Leave the objects visible under their labels, with a leader to the
        // actual point. Do not move the station and mounting controls.
        const [dx,dy]=p.region?({festa:[0,-75],patio:[-96,-64],terra:[85,0],mata:[0,-42],
          asfalto:[0,46],vila:[101,-132],restinga:[-88,28],praia:[79,-3],retorno:[94,42],pontoA:[-49,42],pontoB:[29,-56],chapada:[42,-37]})[p.region]??[0,-40]:[0,0];
        const x=clamp(q.x+dx,w+8,width-w-8);
        const lower=innerHeight-(p.region?127:105);
        const y0=clamp(q.y+dy,80,lower);
        let y=y0;
        for(let attempt=0;attempt<18;attempt++){
          const trial=y0+Math.ceil(attempt/2)*(attempt%2?-40:40);
          if(trial<74||trial>(p.region?lower:innerHeight-81)||boxes.some(old=>Math.abs(x-old.x)<w+old.w&&Math.abs(trial-old.y)<38))continue;
          y=trial;break;
        }
        boxes.push({x,y,w});place(node,x,y);
        const candidate={...p,x,y,ground:floor};screen.push(candidate);
        if(floor){
          const lift=v.managing&&p.slot&&p.pose;
          const anchor=p.laser||p.laserPoint||p.fit?q:!p.pose&&p.slot?.parent?q:lift?view(p.pose.x,p.pose.y+p.above-.33,p.pose.z):floor;
          if(anchor&&Math.hypot(anchor.y-y,anchor.x-x)>22){
            lines.push(outline([{x,y},anchor],'#b3e0ee99','none',false));
            if(!p.slot)lines.push('<circle cx="'+anchor.x.toFixed(1)+'" cy="'+anchor.y.toFixed(1)+'" r="3" fill="#89e0e0"/>');
          }
        }
      }
      const grip=markerBy.get('laser-aim');
      if(grip){
        const handleRoot=screen.find(p=>p.lsel);
        grip.hidden=!handleRoot;
        for(const {laser:f,lsel} of targets.filter(p=>p.laser)){
          const color=f.color;
          const angle=f.yaw*Math.PI/180,pitch=f.pitch*Math.PI/180;
          const ray=(t,delta=0)=>view(f.x+Math.sin(angle+delta)*Math.cos(pitch)*t,
            f.y+Math.sin(pitch)*t,f.z+Math.cos(angle+delta)*Math.cos(pitch)*t);
          const origin=ray(0),end=ray(4);
          if(origin&&end){
            lines.push(outline([origin,end],color,'none',false,'stroke-dasharray="4 4"'));
            lines.push(outline([origin,ray(5,-.14),ray(5,.14)],color,color+'28'));
          }
          if(lsel&&handleRoot){
            let x=end?.x??handleRoot.x+48,y=end?.y??handleRoot.y+41;
            if(Math.hypot(x-handleRoot.x,y-handleRoot.y)<36){x=handleRoot.x+45;y=handleRoot.y+22;}
            place(grip,clamp(x,24,width-24),clamp(y,77,innerHeight-80));
          }
        }
      }
      const selected=screen.find(p=>p.sel&&p.pose);
      for(const id of ['rotate','lift']){
        const e=markerBy.get(id);if(e)e.hidden=!selected;
      }
      if(selected){
        const p=selected.pose;
        const radius=.85;
        const point=(angle,d=radius)=>view(p.x+Math.sin(angle)*d,p.y+.025,p.z+Math.cos(angle)*d);
        lines.push(outline(Array.from({length:40},(_,i)=>point(i*Math.PI/20)),'#91dadd','#85d4d515'));
        lines.push(outline([point(p.yaw-.34),point(p.yaw,1.23),point(p.yaw+.34)],'#a2ecf3','#85d4d54a'));
        const left=markerBy.get('rotate'),up=markerBy.get('lift');
        if(left){
          const turn=rail.items.has(selected.id)?rail.turn:null;
          const dir=selected.x>width-128?-1:1;
          place(left,turn?.x??clamp(selected.x+49*dir,24,width-24),turn?.y??selected.y+6);
          if(up)place(up,clamp(selected.x-43*dir,24,width-24),selected.y+5);
        }
        if(v.bench.front.preview?.linked){
          const other=screen.find(q=>q.id===v.bench.front.preview.mirrorSlotId);
          if(other)lines.push(outline([selected,other],'#a7e2cdb0','none',false,'stroke-dasharray="5 5"'));
        }
      }
      if(nav.view==='audio'&&!v.project){
        const side=nav.bay?.match(/^uniao(?:-alta)?-([ed])$/)?.[1];
        const base=side&&screen.find(p=>p.id==='uniao-'+side);
        const upper=side&&screen.find(p=>p.id==='uniao-alta-'+side);
        if(base?.pose&&upper?.pose){
          const p=base.slot.pose,f=v.bench.front.basis.right,z=v.bench.front.basis.forward;
          const box=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
            const x=p.x+i*f[0]*base.slot.w*.5+j*z[0]*base.slot.d*.5;
            const d=p.z+i*f[2]*base.slot.w*.5+j*z[2]*base.slot.d*.5;
            return view(x,a.floor(x,d)+.035,d);
          });
          lines.push(outline(box,'#8ce3bb','#8ce3bb12',true,'stroke-dasharray="6 4"'));
          lines.push(outline([base,upper],'#8ce3bbaa','none',false,'stroke-dasharray="3 5"'));
        }
      }
      if(nav.view==='land'){
        const lot=v.kit.lot,next=(v.construction?root.PVT_RAVE_BUILD.lots:W.plots)[lot.tier+1];
        const rect=q=>[[q.left,q.front],[q.left,q.back],[q.right,q.back],[q.right,q.front]].map(([x,z])=>view(x,a.floor(x,z)+.25,z));
        if(next)lines.push(outline(rect(next),'#82d5e1','#83d6df10',true,'stroke-dasharray="7 5"'));
        lines.push(outline(rect(lot),'#97dfbc','#9adab609'));
      }
      if(nav.view==='region'&&!nav.region&&!nav.hidePlaces){
        const p=a.actor(),here=view(p.x,p.y+.22,p.z),dir=view(p.x+Math.sin(p.heading),p.y+.22,p.z+Math.cos(p.heading));
        if(here&&dir){
          const angle=Math.atan2(dir.x-here.x,here.y-dir.y)*180/Math.PI;
          lines.push('<g transform="translate('+xy(here)+') rotate('+angle.toFixed(1)+')"><title>Você</title>'+
            '<circle r="10" fill="#10212d" stroke="#f1fbfc" stroke-width="1.5"/>'+
            '<path d="'+headingPath+'" transform="translate(-9 -9) scale(.75)" fill="#ffc377"/></g>');
        }
      }
      const paths=lines.join('');if(paths!==el.lines._path){el.lines._path=paths;el.lines.innerHTML=paths;}
    }
    const hazardLayer=el["world-alerts"];let hazards=[],hazardStamp="";
    function worldHazards(data){
      const out=[];if(!data?.site||!data.started||data.op?.outcome)return out;
      const {site,services,op}=data,{frames}=site;
      // As in the mesh, framed units use local art coordinates; legacy sites are
      // already positioned. Never use the world pose of unit 1 as a local input.
      const {food,wc}=frames?S.serviceSite:site;
      for(const s of Object.values(services?.byUnit||{})){
        const f=frames?.[s.id];
        if(frames?!f:s.id!==s.type)continue;
        if(s.type==='wc'){
          if(s.cleaningSeconds||s.cleanliness>42)continue;
          for(let i=0,n=s.units>=2?2:1;i<n;i++){
            const z=wc.z+i*wc.gap,p=f?f.at(wc.x,z):{x:wc.x,z};
            out.push({id:s.id+'-clean-'+i,label:s.label+' precisa de limpeza',...p,h:wc.h+.42,group:'wc'});
          }
        }else if(s.type==='bar'||s.type==='food'){
          const missing=(s.items||[]).filter(o=>o.stock===0);if(!missing.length)continue;
          const bar=s.type==='bar';
          const p=bar?(f?f.at(-48.88,1.99):S.barPoint(site,site.offset.bar.x-48.88,1.99)):
            (f?f.at(food.x,food.z):{x:food.x,z:food.z});
          out.push({id:s.id,label:s.label+': sem '+missing.map(o=>o.label).join(', '),count:missing.length,...p,
            h:bar?3.45:food.h+.42,group:s.type});
        }
      }
      if(op&&op.fuelMl<=0&&(!site.frames||site.frames.generator))out.push({id:"generator",label:"Gerador sem diesel",x:site.land.generator.x,z:site.land.generator.z,h:2.7,group:"generator"});
      return out;
    }
    function positionHazards(opt){
      if(!hazardLayer)return;
      const visible=v.started&&!box.classList.contains("quiet")&&(!nav.tab||v.managing&&nav.view==="overview");
      const found=visible?worldHazards(v):[];
      const sig=found.map(m=>[m.id,m.label,m.count,m.x,m.z].join(":")).join("|");
      if(sig!==hazardStamp){
        hazardStamp=sig;hazards=found;
        paint(hazardLayer,found.map(m=>'<span class="world-alert" data-world-alert="'+m.id+'" title="'+E(m.label)+'">'+I('alert',16)+
          (m.count>1?'<span class="oc-miss">'+m.count+'</span>':'')+'</span>').join(""));
      }
      hazardLayer.hidden=!found.length;
      if(!found.length)return;
      const nodes=hazardLayer.children,placed=[];
      for(let i=0;i<hazards.length;i++){
        const m=hazards[i],node=nodes[i],pos=director.view(m.x,a.floor(m.x,m.z)+m.h,m.z);
        if(!node)continue;
        if(!pos||pos.depth>64||pos.x<21||pos.x>innerWidth-21||pos.y<31||pos.y>innerHeight-18||
          placed.some(p=>p.group===m.group&&Math.hypot(p.x-pos.x,p.y-pos.y)<27)){node.style.opacity="0";continue;}
        const scale=clamp(1.19-pos.depth*.014,.68,1.06);
        node.style.opacity=pos.depth>51?".73":"1";
        node.style.transform="translate3d("+(pos.x-13.5).toFixed(1)+"px,"+(pos.y-27).toFixed(1)+"px,0) scale("+scale.toFixed(3)+")";
        placed.push({...pos,group:m.group});
      }
    }
    let aimFrame=null,aimOpen='',aimEditorGesture=false;
    function hideAim(){
      aimFrame=null;aimOpen='';plan.hidden=true;visor.hide();
    }
    function aimAvailable(){return !!v?.started&&!v.managing&&!v.focus&&!v.op.outcome&&!v.critical?.phase&&
      !v.festivalDead&&!v.retryArm&&!v.closing&&!nav.tab&&!mixer.open&&!session.active()&&a.aimEnabled();}
    function aimPaint(opt){
      if(!opt.raveAim||!aimAvailable()){hideAim();return;}
      const source=opt.raveAim,rect=source.canvas.getBoundingClientRect();
      if(rect.width<8||rect.height<8){hideAim();return;}
      plan.hidden=!canManage();
      if(plan.toggleAttribute('data-locked',source.locked)!==(plan.tabIndex<0))plan.tabIndex=source.locked?-1:0;
      let selected=source.locked?a.aimPick(source,opt.raveAimProps,v.op):null;
      let pos=selected&&root.PVT_RAVE_AIM.project(opt.vp,selected.anchor,rect);
      if(selected&&(!pos||pos.x<rect.left||pos.x>rect.right||pos.y<rect.top||pos.y>rect.bottom))
        pos=root.PVT_RAVE_AIM.project(opt.vp,selected.point,rect);
      if(!pos)selected=null;
      if(aimOpen!==selected?.key)aimOpen='';
      aimFrame={source,selected};
      const expanded=!!selected&&aimOpen===selected.key,reduced=root.PVT_RAVE_GRAPHICS?.settings?.()?.motion==='still';
      visor.show({viewport:rect,locked:source.locked,expanded,reduced,target:selected?{
        ...pos,key:selected.key,kind:selected.kind,label:selected.label,detail:selected.detail,
        activeWatts:selected.activeWatts,nominalWatts:selected.nominalWatts,
        hint:expanded?(selected.kind==='speaker'?'Clique · editar caixa':selected.kind==='tower'?'Clique · editar torre':'Clique · recolher'):
          selected.kind==='decor'?'Clique · editar decoração':selected.inspect?'Clique · inspecionar':
          selected.kind==='drone'?'Clique · pilotar':selected.kind==='person'?'Clique · conversar':'Clique · interagir',
        lines:expanded?(selected.lines.length?selected.lines:['Estrutura instalada.']):null
      }:null});
    }
    function firstClick(){
      const f=aimFrame;
      if(!f?.source.locked||!f.selected||doc.pointerLockElement!==f.source.canvas||!aimAvailable())return false;
      const key=f.selected.key,result=a.aimClick(f.source,key,aimOpen);
      if(result==='edit'){
        aimEditorGesture=true;hideAim();return 'release';
      }
      if(result==='inspect')aimOpen=aimOpen===key?'':key;
      else if(result==='release'||!result)hideAim();
      return result;
    }
    // The pointerdown that opens the editor must not also activate its UI on release.
    // An independent click has its own down; a keyboard click has detail 0.
    root.addEventListener('pointerdown',e=>{if(e.button===0)aimEditorGesture=false;},true);
    root.addEventListener('pointercancel',()=>{aimEditorGesture=false;},true);
    doc.addEventListener('pointerlockchange',()=>{
      if(aimFrame&&doc.pointerLockElement!==aimFrame.source.canvas)hideAim();
    });
    box.addEventListener('click',e=>{
      if(!aimEditorGesture||e.button!==0||e.detail===0)return;
      aimEditorGesture=false;e.preventDefault();e.stopImmediatePropagation();
    },true);

    function frame(opt){
      if(!v||!v.started){hideAim();return;}
      aimPaint(opt);
      director.frame(opt);
      positionHazards(opt);
      fx.walk(a.actor(),!v.managing&&!v.op.outcome);
      if(v.managing){if(planner?.visible)planner.frame(opt);else position();return;}
      if(context.hidden||!v.context||doc.body.dataset.perspective==='first')return;
      const n=v.context,player=a.actor(),x=n.planning?player.x+Math.sin(player.heading)*1.48:n.x,
        z=n.planning?player.z+Math.cos(player.heading)*1.48:n.z;
      const h=n.height??(n.planning?1.98:n.npc?2.16:1.72);
      let pos=director.view(x,a.floor(x,z)+h,z);
      const head=director.view(player.x,player.y+2.13,player.z);
      if(!pos||pos.y<60||pos.y>innerHeight-44)pos=head;
      if(pos&&head&&Math.abs(head.x-pos.x)<115&&pos.y>=head.y-12&&pos.y<head.y+195)pos={...pos,y:head.y-12};
      if(pos)place(context,clamp(pos.x,88,innerWidth-88),clamp(pos.y,85,innerHeight-68));
    }
    const saveShell=$('save-splash'),legacySplash=$('legacy-splash');
    const entryParams=new URLSearchParams(root.location?.search||'');
    let saveScreen=entryParams.get('carregar')==='1'?'continue':'root',saveError='',saveBusy=false,saveMaps=[];
    const session=root.PVT_RAVE_SESSION.mount({box,mixer,getView:()=>v,actions:a,
      release:()=>{drag=null;director.held.clear();},openSave:showSaveScreen});
    const savedWhen=s=>s.savedAt?(s.saveKind==='manual'?'Manual':'Automática')+' · '+root.PVT_RAVE_SESSION.dates(s.savedAt):'';
    const restored=s=>s.recoverable?'Recuperar cópia'+(s.savedAt?' · '+root.PVT_RAVE_SESSION.dates(s.savedAt):''):savedWhen(s);
    const saveMenu=()=>typeof a.slots==='function'||v?.menuOnly===true;
    const listSlots=()=>{try{const rows=typeof a.slots==='function'?a.slots():v?.saves;return Array.isArray(rows)?rows:[];}catch(_){return [];}};
    const menuButton=(id,value,title,desc,glyph,prime=false,disabled=false)=>'<button type="button" class="save-choice '+(prime?'prime':'')+'" data-do="'+id+'"'+
       (value?' data-value="'+E(value)+'"':'')+(disabled||saveBusy||v?.slotsBusy?' disabled':'')+'><span><strong>'+title+'</strong><small>'+desc+'</small></span>'+I(glyph,20)+'</button>';
    function saveCards(rows){
      if(!rows.length)return '<div class="save-empty">'+I('empty',20)+'<span>Nenhuma partida salva ainda. Use <strong>Novo jogo</strong> para começar.</span></div>';
      return '<ul class="save-list" aria-label="Partidas salvas">'+rows.map((s,i)=>{
        const festival=s.continuous||s.mode==='festival',kind=({career:'Carreira',sandbox:'Sandbox'})[s.playMode]||(festival?'Festival':'Rave'),invalid=!!(s.invalid||s.unavailable),name=s.place||s.venue||'Recinto desconhecido';
        const time=Number.isInteger(s.night)?(festival?'Dia ':'Noite ')+String(s.night).padStart(2,'0'):'Progresso indisponível';
        const label=s.label||'Partida · '+String(s.id||i+1).slice(-6);
        const problem=s.status==='destination'?'Mapa de destino indisponível':s.status==='incompatible'?'Versão incompatível':'Gravação inválida';
        const facts=invalid?'Partida indisponível · '+problem:time+(s.day?' · '+s.day:'')+' · '+name+(s.tycoon?' · Tycoon':s.tycoon===false?' · Clássico':'');
        return '<li><button type="button" class="save-record" data-do="'+(s.recoverable?'session-recover':'save-open')+'" data-value="'+E(s.id)+'"'+(invalid||saveBusy||v?.slotsBusy?' disabled':'')+
          '><span class="save-summary"><span class="save-labels"><span class="save-chip'+(festival?' festival':'')+'">'+kind+
          '</span><span class="save-name">'+E(label)+'</span></span><strong class="save-facts">'+E(facts)+'</strong>'+
          (!invalid&&restored(s)?'<small class="save-extra">'+E(restored(s))+'</small>':'')+'</span><span class="save-balance">'+
          (!invalid?(s.playMode==='sandbox'?'\u221e':Number.isFinite(s.cash)?R(s.cash):''):'')+I(invalid?'lock':'arrow',16)+'</span></button></li>';
      }).join('')+'</ul>';
    }
    function drawSave(){
      const use=saveMenu();saveShell.hidden=!use;legacySplash.hidden=use;
      el.splash.classList.toggle('slots-mode',use);
      if(!use)return false;
      el.splash.dataset.screen=saveScreen;
      const cards=listSlots(),backBtn='<button type="button" data-do="save-back" class="save-back">'+I('back',16)+' Voltar ao menu</button>';
      let body;
      const available=cards.filter(s=>!s.unavailable&&!s.recoverable);
      const last=available.filter(s=>s.savedAt).sort((a,b)=>b.savedAt-a.savedAt)[0]||(available.length===1?available[0]:null);
      const readError=a.sessionIO.issue();
      if(saveScreen==='continue')body='<h2 tabindex="-1">Carregar partida</h2><p class="save-caption">Escolha uma partida. Ao carregar, escolha a música de novo.</p>'+
        (readError?'':saveCards(cards))+backBtn;
      else if(saveScreen==='modes')body='<h2 tabindex="-1">Novo jogo</h2>'+
        '<nav class="save-choices" aria-label="Modo de jogo">'+
        menuButton('save-new','career','Carreira','Comece na Primeira Noite e avance pela campanha.','play',true,!!readError)+
        menuButton('save-maps-menu','','Sandbox','Escolha um mapa. A festa fica nele, sem vitória de campanha.','map',false,!!readError)+'</nav>'+backBtn;
      else if(saveScreen==='maps')body='<h2 tabindex="-1">Mapa do Sandbox</h2>'+
        (saveMaps.length?'<nav class="save-choices" aria-label="Mapas disponíveis">'+saveMaps.map(row=>
           menuButton('save-new','sandbox:'+row.mapId,E(row.name),E(row.biome+(row.available?'':' · Indisponível')),'map',false,!row.available||!!readError)).join('')+'</nav>':
          '<p class="save-caption">Nenhum mapa compatível disponível.</p>')+backBtn;
      else body='<nav class="save-choices" aria-label="Menu inicial">'+
        menuButton('save-modes-menu','','Novo jogo','Escolher Carreira ou Sandbox','plus',!last,!!readError)+
        menuButton(last?'save-open':'save-list-menu',last?.id||'','Continuar',last?E(last.label+' · '+(last.venue||'Rave')+
          (last.day?' · '+last.day:(last.continuous?' · Dia ':' · Noite ')+last.night)):(available.length?'Escolha uma partida':cards.length?'Nenhuma partida compatível':'Sem partidas salvas'),
          last?'play':'list',!!last,!available.length)+'</nav>'+session.actionsForMenu()+
        (entryParams.get('encerrado')==='1'?'<p class="save-caption" role="status">Sessão encerrada. Você pode fechar a janela.</p>':'');
      const issue=readError||v?.notice||saveError;
      paint(saveShell,body+'<div class="save-error" role="status"'+(issue?'':' hidden')+'>'+(issue?I('alert',17)+'<span>'+E(issue)+'</span>':'')+'</div>');
      return true;
    }
    function showSaveScreen(next){
      if(saveBusy)return;
      if(next==='maps'){try{saveMaps=a['save-map-list']?.()??[];}catch{saveMaps=[];}}
      saveScreen=next;saveError='';drawSave();
      const target=next==='root'?saveShell.querySelector('[data-do="session-load"]'):saveShell.querySelector('h2');
      target?.focus?.();
    }
    function draw(){
      if(!v)return;
      if(nav.vj&&(nav.tab!=='show'||v.critical?.phase||!P.vj.valid(v,nav.vj)))nav.vj=false;
      if(nav.tab!=='show'||!v.managing||v.critical?.phase||!v.kit.laser){nav.laser=null;nav.laserPoint=null;}
      if(nav.ledDraft&&(nav.tab!=='screen'||!v.managing||!v.kit.screen||v.critical?.phase||
        nav.ledDraft.stage!==v.kit.rig.stage||nav.ledDraft.base!==(v.kit.rig.wings||0)))nav.ledDraft=null;
      el.splash.hidden=v.started;el.hud.hidden=!v.started;
      if(!v.started&&drawSave())return;
      if(!v.started){box.querySelector('[data-do="prior-festival"]').hidden=!v.previousFestival;
       box.querySelector('[data-do="switch-mode"]').textContent='Menu de partidas';
       box.querySelector('[data-do="start"]').firstChild.nodeValue=v.festival?'Iniciar Festival ':'Iniciar Rave ';}
      if(!v.started){
        el.subtitle.textContent=(v.festival?'Festival · Dia ':'Noite ')+String(v.n.night).padStart(2,'0')+'  ·  '+v.kit.lot.name+'  ·  '+R(v.money.cash);
        return;
      }
      if(nav.tab==='bosque-music'&&(!v.bosque?.bought||!canManage()))nav.tab='';
      if(!v.managing&&!['report','music','bosque-music'].includes(nav.tab)){nav.tab=v.focus||'';nav.unit=v.serviceUnit||null;}
      if(v.op.outcome||v.critical?.phase)nav.tab='';
      map.hidden=!v.managing;el.foot.hidden=!v.managing;el.tips.hidden=!v.managing;
      nav.fog=fogDraft(nav.fog?.scope);
      watch();clearLocalHeader();drawer();alert();drawAudience();
      if(v.managing){
        if(!pendingFocus&&(spaceKey!==v.space||version!==v.version&&nav.view==='land'))pendingFocus=planner?.visible?planner.focus:rackView();
        if(nav.soundCheck&&v.playing&&!v.listenZone&&nav.zone)a.audition(nav.zone);
        if(pendingFocus){director.focus(pendingFocus,nav.unit?{...v,targetUnit:nav.unit}:v,!spaceKey);pendingFocus='';}
        spaceKey=v.space;version=v.version;pins();footer();
      }else{
        spaceKey='';
        const local=v.serviceUnit||v.focus;
        if(v.focus&&(!director.local||director.local!==local||pendingFocus))director.focus(v.focus,local!==v.focus?{...v,targetUnit:local}:v,true);
        director.local=local;pendingFocus='';
      }
      afterMenu();
      const c=v.context;
      context.hidden=!c||!!nav.tab||v.managing||!!v.op.outcome||doc.body.dataset.perspective==='first';
      if(!context.hidden){
        const type=c.npc||c.town?'talk':c.planning?'planning':c.id==='rave:region'?'map':c.id==='rave:camping'?'people':c.id.slice(5);
        context.dataset.context=type;
        context.setAttribute('aria-keyshortcuts','E');
        paint(context,'<kbd aria-hidden="true">E</kbd>'+I(type,17)+'<span>'+E(c.label)+'</span>');
      }
      if(v.cue){lastReceipt=v.cue;receiptAt=performance.now();}
      const receipt=performance.now()-receiptAt<1250?lastReceipt:'';
      const text=v.notice||receipt;
      const tone=v.notice?'info':receipt?'success':'info';
      el.toast.dataset.state=tone;
      paint(el.toast,text?I(tone,17)+'<span>'+E(text)+'</span>':'');
      el.tips.hidden=!v.managing||!!text;
      el.help.hidden=v.managing||!!nav.tab||!!v.op.outcome||quiet||performance.now()-since>18000;
      if(!el.help.hidden)paint(el.help,'<kbd>WASD</kbd> andar '+(v.construction?'<kbd>B</kbd> construir ':'<kbd>Shift</kbd> correr ')+'<kbd>M</kbd> mapa');
      el.summary.hidden=!!v.closing||!v.op.outcome&&!v.festivalDead&&!v.critical?.phase;
      if(v.critical?.phase){
        paint(el.summary,criticalDialog());
      }else if(v.festivalDead){
        paint(el.summary,'<article>'+head('Festival · operação pausada')+
          '<h2>'+I('alert',22)+' Sem diesel e sem crédito</h2>'+
          sub('O relógio parou. Seu caixa, equipamento e progresso continuam guardados neste Festival.')+
          stats('Caixa',R(v.money.cash),'Dívida',R(v.money.debt))+
          main('restart-festival',v.festivalRestartArm?'Confirmar nova rave':'Iniciar outra rave',v.writable&&!v.busy,'',v.festivalRestartArm)+
          (v.festivalRestartArm?main('cancel-festival-restart','Cancelar',true):'')+
          (typeof a['slot-menu']==='function'?main('slot-menu','Salvar e voltar ao menu',v.writable):main('switch-mode','Voltar à Campanha',v.writable))+sub(E(v.notice))+'</article>');
      }else if(v.op.outcome){
        const net=v.totals.netR, change=v.review.next-(v.openRep??v.n.reputation);
        const delta=change?' ('+(change>0?'+':'−')+Math.abs(change)+' pts)':'';
        paint(el.summary,'<article>'+head('Noite '+v.n.night+' · '+E(v.n.title))+
          '<h2 class="'+(v.op.outcome==='won'?'result-success':'')+'">'+I(v.op.outcome==='won'?'success':'gate',22)+' '+(v.op.outcome==='won'?'Fim da festa':'Portaria fechada')+'</h2>'+
          '<div class="stats results">'+P.stat('Ingressos',v.money.sold)+P.stat('Pedidos no bar',v.money.drinks)+
            P.stat('Food Truck',v.money.foodOrders||0)+'</div>'+
          '<div class="balance">'+row('Variação do caixa',(net<0?'− ':net>0?'+ ':'')+R(Math.abs(net)),net<0?'hot':'ok')+
            row('Caixa atual',R(v.money.cash))+row('Reputação',P.reputation(v.review.next)+delta)+'</div>'+
          '<div class="goals">'+row('Metas cumpridas',v.review.met+' / '+v.review.objectives.length)+
            P.meter(v.review.met/v.review.objectives.length)+P.objectives(v.review)+'</div>'+
          (v.festival?(typeof a['slot-menu']==='function'?'':main('switch-mode','Voltar à Campanha',v.writable)):
            main('next-night',(v.construction?'Iniciar o dia':'Preparar noite '+(v.n.night+1))+' '+I('arrow',16),v.writable&&!v.busy))+
          (typeof a['slot-menu']==='function'?main('slot-menu','Salvar e voltar ao menu',v.writable&&!v.busy):'')+
          (v.canRetry?main('retry-night',v.retryArm?'Confirmar volta à abertura':'Voltar à abertura desta noite',v.writable&&!v.busy,'',v.retryArm):'')+
          sub(E(v.notice))+'</article>');
      }
    }
    function select(mark){
      const p=targets.find(q=>q.id===mark);
      if(!p||p.inert||p.region==='festa'&&!canManage()||!p.region&&!canManage())return;
      fx.play('tap',.23);
      if(p.region){nav.region=p.region;requestFocus();return;}
      if(p.zone){listenAt(p.zone);return;}
      if(p.laser){selectLaser(p.laser.id);return;}
      if(p.laserPoint){selectLaserPoint(p.laserPoint);return;}
      if(p.fit){changeLaser('mount:'+p.fit);return;}
      if(p.fog){activate('fog-select',p.fog);return;}
      if(p.groveSlot){setTab('bosque-pa',p.groveSlot,true);return;}
      if(!p.slot){setTab(mark);return;}
      if(v.project){if(p.uid)a.selectProjectPiece(p.uid);return;}
      if(v.preview){
        if(p.slot.allowed&&p.id!==v.bench.front.preview.slotId){
          if(!a.pose(v.bench.front.preview.pose,p.id))hint('Não cabe neste ponto.');
        }
        return;
      }
      setTab('audio',mark,false);
    }
    function closeLaser(){
      const id=nav.laser?.id||nav.laserPoint;
      nav.laser=null;nav.laserPoint=null;draw();
      if(id)el['p-body'].querySelector('[data-value="'+CSS.escape(id)+'"][data-do^="laser-"]')?.focus();
    }
    function selectLaserPoint(id){
      if(nav.tab!=='show'||nav.vj)return;
      if(!v?.managing||!v.kit.laser||!v.writable||v.busy||
        !v.laserPoints?.some(p=>p.id===id&&p.compatible&&!p.installed&&!p.stored))return;
      nav.laser=null;nav.laserPoint=id;draw();
    }
    function selectLaser(id){
      if(nav.tab!=='show'||nav.vj)return;
      if(!v?.managing||!v.kit.laser||!v.writable||v.busy||
        (!L.isBase(id)&&!v.laserPoints?.some(p=>p.id===id&&p.installed)))return;
      const old=nav.laser,draft=old?.draft||L.settings(v.laserSetup);
      nav.laserPoint=null;
      nav.laser={id,draft:!draft[id]?L.settings({...draft,[id]:L.defaults(id)}):draft,before:old?.before||L.signature(v.laserSetup)};
      draw();
    }
    function changeLaser(op){
      const ed=nav.laser;if(!ed)return;
      if(op==='mirror'){
        const peer=L.peer(ed.id);if(!peer||!L.isBase(peer)&&!v.laserPoints?.some(p=>p.id===peer&&p.installed))return;
      }
      ed.draft=L.edit(ed.draft,ed.id+':'+op);
      draw();
    }
    const hint=msg=>{tip=msg;tipAt=performance.now();footer();};
    function placeDrag(e){
      if(!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      if(drag.kind==='laser-aim'&&nav.laser&&drag.aim){
        drag.moved=true;
        const d=nav.laser,[yaw,pitch]=drag.aim;
        d.draft=L.settings({...d.draft,[d.id]:{...d.draft[d.id],preset:'manual',
          yaw:((Math.round(yaw+dx*.72)+180)%360+360)%360-180,pitch:pitch-dy*.58}});
        draw();return;
      }
      if(!drag.moved){
        drag.moved=true;
        if(drag.p?.pose&&drag.kind!=='orbit'){
          if(v.project){a.selectProjectPiece(drag.p.uid);}
          else if(!v.preview){
            resetSound();nav.pair=false;nav.item=null;
            if(drag.kind==='move'&&drag.p.slot?.parent){
              const base=targets.find(q=>q.id===drag.p.slot.root);
              if(base?.pose)drag.p=base;
            }
            nav.bay=drag.p.id;nav.swap=false;
            if(!a.preview(drag.p.uid)){drag=null;return;}
          }
          drag.edit=!!v.bench?.front.preview;drag.pose=v.bench?.front.preview?.pose;
          if(drag.pose)drag.pivot=director.ground(drag.x,drag.y,drag.pose.y);
        }
      }
      if(drag.edit){
        const q=drag.pose;
        let next={...q},bay;
        if(drag.kind==='rotate')next.yaw+=dx*.014;
        else if(drag.kind==='lift')next.y-=dy*.005;
        else{
          const p=director.ground(e.clientX,e.clientY,q.y);
          if(!p||!drag.pivot)return;
          next.x+=p.x-drag.pivot.x;next.z+=p.z-drag.pivot.z;
          const hit=screen.filter(s=>s.slot?.allowed&&Math.hypot(s.x-e.clientX,s.y-e.clientY)<39)
            .sort((s,b)=>Math.hypot(s.x-e.clientX,s.y-e.clientY)-Math.hypot(b.x-e.clientX,b.y-e.clientY))[0];
          bay=hit?.id;
          if(!bay&&v.bench.front.preview.slotId!==drag.p.id)bay=v.bench.front.preview.slotId;
        }
        if(!a.pose(next,bay))hint('Deixe a circulação livre.');
        else{
          const p=v.bench.front.preview.pose;
          hint(drag.kind==='rotate'?Math.round(p.yaw*180/Math.PI)+'°':drag.kind==='lift'?
            dec(p.y-a.floor(p.x,p.z),2)+' m de altura':C.bv.get(v.bench.front.preview.slotId).name);
        }
      }else{
        director.drag(e.clientX-drag.lastX,e.clientY-drag.lastY,drag.kind==='orbit');
        map.classList.add('dragging');
      }
      drag.lastX=e.clientX;drag.lastY=e.clientY;
    }
    map.oncontextmenu=e=>e.preventDefault();
    map.onpointerdown=e=>{
      if(!v.managing||drag||e.button>2)return;
      const handle=e.target.closest('[data-handle]')?.dataset.handle;
      let mark=e.target.closest('[data-mark]')?.dataset.mark;
      if(!mark&&!handle&&e.button===0&&nav.view==='audio'){
        mark=screen.find(p=>p.pose&&p.ground&&Math.abs(p.ground.x-e.clientX)<27&&
          e.clientY>=p.y-4&&e.clientY<=p.ground.y+12)?.id;
      }
      const p=targets.find(t=>handle?t.sel:t.id===mark);
      const aim=handle==='laser-aim'&&nav.laser?L.angles(nav.laser.draft[nav.laser.id],L.side(nav.laser.id),nav.laser.id):null;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
        p,aim,kind:e.button!==0?'orbit':handle||'move',moved:false};
      map.setPointerCapture(e.pointerId);e.preventDefault();
    };
    map.onpointermove=e=>{if(drag?.id===e.pointerId)placeDrag(e);else if(!drag)planner?.pointer(e.clientX,e.clientY);};
    map.onpointerleave=()=>planner?.blur();
    map.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      const action=drag;drag=null;map.classList.remove('dragging');
      if(map.hasPointerCapture(e.pointerId))map.releasePointerCapture(e.pointerId);
      if(!action.moved&&action.kind!=='orbit'){
        if(nav.grovePlacing&&nav.view==='bosque-pa'&&nav.bay){
          const r=v.bosque.rows.find(u=>u.slot===nav.bay),ghost=r&&director.ground(e.clientX,e.clientY,r.pose.y+r.cy);
          if(ghost&&a['bosque-position'](nav.bay,ghost.x,ghost.z)){nav.grovePlacing=false;draw();}
          else hint('Escolha um ponto livre sobre o apoio da torre.');
          return;
        }
        if(planner?.visible)planner.pointer(e.clientX,e.clientY,true);
        else if(action.p)select(action.p.id);
      }else planner?.cancelPlacementClick();
      doc.activeElement?.blur?.();
    };
    map.onpointercancel=()=>{drag=null;map.classList.remove('dragging');planner?.cancelPlacementClick();};
    map.addEventListener('wheel',e=>{e.preventDefault();planner?.cancelPlacementClick();director.zoom(e.deltaY);},{passive:false});
    async function activate(id,value){
      if(session.active()&&id?.startsWith('session-'))return session.act(id.slice(8),value);
      if(v?.started&&v.critical?.phase&&!['critical-accept','critical-cancel','slot-menu','save-retry'].includes(id))return;
      if(!id)return;
      if(id.startsWith('session-'))return session.act(id.slice(8),value);
      if(session.active())return;
      if(id==='first-plan'){
        if(!plan.hidden&&!doc.pointerLockElement&&doc.body.dataset.perspective==='first'&&aimAvailable())firstEdit();
        return;
      }
      if(id.startsWith('plot-')){fx.play('tap',.21);return planner?.act(id.slice(5),value);}
      if(saveMenu()&&!v?.started&&id.startsWith('save-')){
        if(id==='save-list-menu')return showSaveScreen('continue');
        if(id==='save-back')return showSaveScreen(saveScreen==='maps'?'modes':'root');
        if(id==='save-modes-menu')return showSaveScreen('modes');
        if(id==='save-maps-menu')return showSaveScreen('maps');
        if(saveBusy)return;
        if(id==='save-new'||id==='save-open'){
          const fn=a[id];if(typeof fn!=='function')return;
          saveBusy=true;drawSave();
          try{const ok=await fn(value);if(ok===false)throw Error('Não foi possível abrir a partida.');}
          catch(error){saveBusy=false;saveError=error?.message||'Não foi possível abrir a partida.';draw();}
          return;
        }
      }
      if(v?.started&&!canManage()){
        const safe=['critical-accept','critical-cancel','skip-day','interact','leave','back','labels','zoomIn','zoomOut','center','save-retry','retry-night','next-night','restart-festival','switch-mode','slot-menu'];
        if(!safe.includes(id)&&!(id==='info'&&value==='report')&&!(id==='tab'&&value==='region'))return;
      }
      if(id==='grove-toggle'){groveExpanded=!groveExpanded;watch();clearLocalHeader();return;}
      if(id==='skip-day'&&nav.tab==='report'&&v.daytime){
        if(v.dawnCanSkip&&await a['skip-day']())back();
        return;
      }
      if(id==='canopy-model'){if(nav.tab==='canopy'&&v.canopies?.cards.some(o=>o.id===value)){nav.canopyModel=value;fx.play('tap',.21);draw();}return;}
      if(id==='start'){mixer.open=false;fx.unlock();fx.play('open');since=performance.now();a.start();return;}
      if(['tab','info','jump','inspect','qty','swap','recipe','interact','load','link','mirror'].includes(id))fx.play('tap',.21);
      if(['back','cancel','leave'].includes(id))fx.play('back',.23);
      if(id.startsWith('vj-')){vjAction(id,value);return;}
      if((nav.tab!=='show'||nav.vj)&&id.startsWith('laser-'))return;
      if(id.startsWith('fog-')){
        const d=nav.fog,F=root.PVT_RAVE_FOG_MACHINE;
        if(nav.tab!=='fog'||!d||!v.writable||v.busy)return;
        if(id==='fog-select'&&F.ids.includes(value))d.scope=value;
        else if(id==='fog-fire'&&d.scope===value)a['fog-fire'](value);
        else if(id==='fog-cancel')nav.fog=null;
        else if(id==='fog-apply'&&d.before===JSON.stringify(v.fogSetup)){
          if(a['fog-apply'](d.choice,d.before))nav.fog=fogDraft(d.scope);
        }
        draw();return;
      }
      if(id.startsWith('led-')){
        if(nav.tab!=='screen'||!v.kit.screen||!v.writable||v.busy)return;
        const saved=v.kit.rig.wings||0,d=nav.ledDraft;
        if(id==='led-side'&&(value==='1'||value==='2')){
          const mask=(d?.mask??saved)^Number(value);
          nav.ledDraft=mask===saved?null:{base:saved,mask,stage:v.kit.rig.stage};
        }else if(id==='led-cancel')nav.ledDraft=null;
        else if(id==='led-apply'&&d&&d.base===saved&&d.stage===v.kit.rig.stage){
          if(await a.stageFinish('led-'+d.mask))nav.ledDraft=null;
        }
        draw();return;
      }
      if(id==='laser-select'){selectLaser(value);return;}
      if(id==='laser-point-select'){selectLaserPoint(value);return;}
      if(id==='laser-point-cancel'){nav.laserPoint=null;draw();return;}
      if(id==='laser-buy-point'){
        if(nav.laserPoint===value&&a['laser-buy-point'](value)){nav.laserPoint=null;draw();}
        return;
      }
      if(id==='laser-cancel'){closeLaser();return;}
      if(id==='laser-mode'){changeLaser('preset:'+value);return;}
      if(id==='laser-mirror'){changeLaser('mirror');return;}
      if(id==='laser-apply'){
        const e=nav.laser;
        if(nav.tab==='show'&&e&&a['laser-apply'](e.draft,e.before))closeLaser();
        return;
      }
      if(id==='generator-tab'){if(nav.tab==='generator'&&v.energy&&P.energyPages.some(([page])=>page===value)){nav.genPage=value;fx.play('tap',.21);draw();}return;}
      if(id==='generator-preview'){if(nav.tab==='generator'&&v.energy&&(value==='close'||v.energy.equipment.some(e=>String(e.id)===value))){nav.genPreview=value==='close'?null:value;draw();el['p-body'].querySelector('.en-inspect button, [data-do="generator-preview"]')?.focus();}return;}
      if(id==='go-permit'){
        setTab('office');
        if(nav.tab==='office'){nav.officePage='permit';draw();}
        return;
      }
      if(id==='camping-fee'&&nav.tab==='camping'&&v.firstLocal&&v.camping?.own){
        a['camping-fee'](value);draw();return;
      }
      if(id==='camp-map'||id==='camp-office'){
        if(nav.tab!=='office'||!v.camping?.own)return;
        if(id==='camp-map'&&!v.managing){a.map('camping');return;}
        nav.view=id==='camp-map'?'camping':'office';nav.officePage='permit';
        pendingFocus=nav.view;draw();return;
      }
      if(id==='camp-review'||id==='buy-camping'||id==='camping-fee'){
        if(nav.tab!=='office'||nav.officePage!=='permit'||!v.camping)return;
        if(id==='camp-review'){
          nav.permitArm=!v.camping.own&&!v.camping.reason?'camp':false;
        }else if(id==='buy-camping'&&nav.permitArm==='camp'){
          nav.permitArm=false;a['buy-camping'](value);
        }else if(id==='camping-fee'&&v.camping.own)a['camping-fee'](value);
        draw();return;
      }
      if(id==='permit-review'||id==='permit-back'){
        nav.permitArm=id==='permit-review'&&nav.tab==='office'&&nav.officePage==='permit'&&!v.permit?.reason;
        draw();return;
      }
      if(id==='buy-permit'){
        if(nav.permitArm===true&&nav.tab==='office'&&nav.officePage==='permit'){
          nav.permitArm=false;a['buy-permit'](value);draw();
        }
        return;
      }
      if(id==='board-check'||id==='board-yes'||id==='board-no'){
        const prev=nav.centralBoard;nav.centralBoard=null;
        if(nav.tab!=='office'||nav.officePage!=='overview'||id==='board-no'){draw();return;}
        const result=id==='board-check'?a.centralQuote():await a.centralConfirm(prev);
        if(result.ok&&id==='board-check')nav.centralBoard=result.request;
        else a.notice(result.ok?'Placa instalada para esta noite.':result.reason==='board-site'?'Confira o computador e o espaço livre na rodovia.':
          result.reason==='review'?'Confira a gravação da Central antes de repetir.':'Oferta indisponível. Confira a pista, a fila, a reserva de combustível e o caixa.');
        draw();return;
      }
      if(id==='office-tab'){nav.centralBoard=null;if(nav.tab==='office'&&(value!=='secondary'||v.bosque?.bought)&&P.officePages.some(([id])=>id===value)){nav.permitArm=false;nav.officePage=value;fx.play('tap',.21);draw();}return;}
      if(id==='supply'&&v.construction&&v.managing){nav.depotSku=value;nav.depotPacks=1;setTab('depot');return;}
      if(id==='depot-sku'){if(nav.tab==='depot'&&(Object.hasOwn(v.depot?.catalog||{},value)||value==='low'&&v.depot?.low?.length)){nav.depotSku=value;draw();}return;}
      if(id==='depot-packs'){if(nav.tab==='depot'&&['1','2','3'].includes(value)){nav.depotPacks=+value;draw();}return;}
      if(id==='depot-mode'){
        if(nav.tab==='depot'&&['buy','psy'].includes(value)){nav.depotMode=value;draw();}return;
      }
      if(id==='psy-save'){
        const p=v.depot?.psy,raw=nav.psyDraft??(p?.reserve===null?'':String(p?.reserve??'')),reserve=Number(raw);
        if(nav.tab==='depot'&&p&&/^[0-9]+$/.test(String(raw))&&Number.isSafeInteger(reserve)&&reserve>=0&&reserve<=100000000&&
            await a['psy-save']?.({reserve},nav.psyRevision??p.rev)){
          nav.psyDraft=null;nav.psyRevision=null;
        }
        draw();return;
      }
      if(id==='grove-open'){
        if(v.bosque?.bought&&groveTabs.includes(value))v.managing?setTab(value):a.map(value);
        return;
      }
      if(id==='grove-edit-stage'){
        if(!v.bosque?.bought||!v.construction||v.bosque.playing||v.busy)return;
        if(a.map('overview')!==true)return;
        planner?.act('pick','bosque');return;
      }
      if(id==='grove-slot'){
        if(nav.tab==='bosque-pa'&&root.PVT_RAVE_BOSQUE.slotMap.has(value))setTab('bosque-pa',value,true);
        return;
      }
      if(id==='grove-side'){
        const B=root.PVT_RAVE_BOSQUE;
        if(nav.tab==='bosque-pa'&&B.sides.includes(value)){
          const level=B.slotMap.get(nav.bay)?.level||0;
          const target=level&&!v.bosque.array?.placed[value+(level-1)]?0:level;
          setTab('bosque-pa',value+target,true);
        }
        return;
      }
      if(id==='grove-catalog'&&nav.tab==='bosque-pa'&&value===nav.bay){
        resetGrove();nav.groveMode='catalog';draw();el['p-body'].querySelector('[data-do="grove-source"]')?.focus();return;
      }
      if(id==='grove-back'&&nav.tab==='bosque-pa'){groveBack();return;}
      if(id==='grove-source'&&nav.tab==='bosque-pa'&&nav.groveMode==='catalog'){
        if(value==='stock'||value==='market'){nav.groveSource=value;nav.groveBand='any';draw();}
        return;
      }
      if(id==='grove-review'&&nav.tab==='bosque-pa'&&nav.groveMode==='catalog'){
        if(a['bosque-review']?.(value)===true){
          nav.groveReview=value;nav.groveMode='review';draw();el['p-body'].querySelector('[data-do="grove-back"]')?.focus();
        }
        return;
      }
      if((id==='bosque-install'||id==='bosque-pa')&&nav.tab==='bosque-pa'){
        if(nav.groveMode!=='review'||nav.groveReview!==value)return;
        const installed=await a[id]?.(value);
        if(nav.tab!=='bosque-pa'||nav.groveMode!=='review'||nav.groveReview!==value)return;
        if(installed){resetGrove();draw();el['p-body'].querySelector('[data-do="grove-catalog"]')?.focus();}
        else groveBack();
        return;
      }
      if(id==='grove-band'){
        if(nav.tab==='bosque-pa'&&nav.groveMode==='catalog'&&['any','sub','mid','high','front'].includes(value)){nav.groveBand=value;draw();}
        return;
      }
      if(id==='grove-position'){
        if(nav.tab==='bosque-pa'&&nav.bay===value&&!v.bosque.paRequiresPause&&!v.bosque.busy&&v.bosque.rows.some(u=>u.slot===value)){
          nav.grovePlacing=!nav.grovePlacing;draw();
        }
        return;
      }
      if(id==='back'){back();return;}
      if(id==='tab'){setTab(value);return;}
      if(id==='jump'){
        const u=v.services?.byUnit?.[value],type=u?.type||value;
        if(v.managing||v.construction&&stationNames[type]&&!v.construction.pads[u?.id||type])setTab(type,null,true,u?.id||null);
        else a.map(type,null,u?.id||null);
        return;
      }
      if(id==='info'){
        if(v.preview||v.project||value==='bosque-music'&&!v.bosque?.bought)return;
        if(nav.tab===value)back();
        else{resetSound();nav.tab=value;nav.bay=null;if(nav.view==='audition'){nav.view='audio';pendingFocus='audio';}draw();}
        return;
      }
      if(id==='zoomIn'||id==='zoomOut'){director.zoom(id==='zoomIn'?-180:180);return;}
      if(id==='labels'&&nav.view==='region'){nav.hidePlaces=!nav.hidePlaces;draw();return;}
      if(id==='center'){requestFocus();return;}
      if(id==='rack-focus'){nav.closeup=!nav.closeup;requestFocus();return;}
      if(id==='back-check'){setTab('audio');return;}
      if(id==='bay'){setTab('audio',value,nav.soundCheck);return;}
      if(id==='check-sound'){
        resetSound();
        Object.assign(nav,{tab:'audio',soundCheck:true,view:'audition',bay:null,closeup:false});
        pendingFocus='audition';listenAt('middle');return;
      }
      if(id==='listen'){listenAt(value);return;}
      if(id==='designs'){
        resetSound();
        Object.assign(nav,{build:'design',bay:value,item:null,swap:false,pair:false});draw();return;
      }
      if(id==='source'){
        a.clearGhost();Object.assign(nav,{source:value,transfer:null,pair:false,item:null,band:''});draw();return;
      }
      if(id==='band'){a.clearGhost();nav.band=value;nav.item=null;draw();return;}
      if(id==='inspect-transfer'){nav.transfer=value;previewPA();draw();return;}
      if(id==='design'){nav.design=value;previewPA();draw();return;}
      if(id==='inspect'){nav.item=value;nav.force=false;previewPA();draw();return;}
      if(id==='qty'){nav.pair=value==='2';nav.closeup=!nav.pair;pendingFocus=rackView();previewPA();draw();return;}
      if(id.startsWith('aura-')){
        const finish=()=>{nav.paDraft=null;draw();panel.querySelector('[data-do="aura-open"]')?.focus?.();};
        if(id==='aura-cancel'){finish();return;}
        if(!v.writable||v.busy)return;
        const d=nav.paDraft,unit=id==='aura-open'?value:d?.id;
        const state=unit&&a.paLook(unit);
        if(!state?.ok){finish();a.notice(state?.reason||'Selecione a caixa novamente.');return;}
        const preset=k=>{const {title,...style}=state.presets[k];return style;};
        if(id==='aura-open')nav.paDraft={id:unit,scope:'unit',value:state.value?{...state.value}:preset('lago')};
        else if(id==='aura-restore'||id==='aura-keep')d.restore=id==='aura-restore';
        else if(id==='aura-more')d.more=!d.more;
        else if(id==='aura-apply'||id==='aura-reset'){
          if((id==='aura-reset')!==!!d.restore||!a.paLook(unit,d.scope).ok)return;
          const done=a.paEdit(unit,d.scope,d.restore?null:d.value);
          if(!done.ok){a.notice(done.reason);return;}
          finish();a.notice(d.restore?'Aura restaurada.':'Aura aplicada.');return;
        }else{
          d.restore=false;
          if(id==='aura-scope'&&a.paLook(unit,value).ok)d.scope=value;
          else if(id==='aura-preset'&&Object.hasOwn(state.presets,value))d.value=preset(value);
          else if(id==='aura-option'){
            const [key,s]=value.split('|');
            if(Object.hasOwn(d.value,key))d.value[key]=['intensity','amount'].includes(key)?Number(s):s;
          }
        }
        draw();
        if(id==='aura-open')panel.querySelector('[data-aura="scope"]')?.focus?.();
        if(id==='aura-restore')panel.querySelector('[data-do="aura-keep"]')?.focus?.();
        if(id==='aura-keep')panel.querySelector('[data-do="aura-restore"]')?.focus?.();
        if(id==='aura-more'&&d.more)panel.querySelector('[data-aura="shape"]')?.focus?.();
        return;
      }
      if(id==='edit-pose'){a.clearGhost();a.preview(value);return;}
      if(id==='swap'){resetSound();nav.swap=true;nav.item=null;nav.force=false;draw();return;}
      if(id==='power-group'){a.switchGroup(nav.bay,value);return;}
      if(id==='store-tower'){if(a.storeTower(value))setTab('audio',value,false);return;}
      if(id==='transfer'||id==='reorder'||id==='build-tower'){
        const bay=nav.bay,params=id==='transfer'?{bay,id:value}:id==='reorder'?{bay,from:value}:{bay,design:value,pair:nav.pair};
        const uid=await a.installOrder(params);
        if(uid&&nav.tab==='audio'&&nav.bay===bay)setTab('audio',id==='reorder'?value:bay,false);
        return;
      }
      if(id==='tower-unite'||id==='tower-split'){
        if(await a[id](value))setTab('audio',(id==='tower-unite'?'uniao-':'main-')+value,false);
        return;
      }
      if(id==='installAt'){
        const bay=nav.bay;
        const uid=await a.orderAt(value,bay,nav.pair);
        if(uid&&nav.bay===bay&&nav.tab==='audio')setTab('audio',bay,false);
        return;
      }
      if(id==='power'){
        const p=v.model.state.placed[value],u=v.model.own.find(i=>i.id===value);
        if(!p.on&&!nav.force&&u.watts+v.op.demandWatts>v.op.generatorWatts){nav.force=true;draw();return;}
        a.energize(value,nav.force);nav.force=false;return;
      }
      if(id==='link'){
        const linked=!!v.model.state.links[value];if(!a.preview(value))return;
        a.mirror(!linked);
        if(v.bench.front.preview?.linked!==linked)a.install();else a.cancel();
        return;
      }
      if(id==='build'){
        const p=W.parts[value],risk=a.forecastRig({...v.kit.rig,[p.slot]:value})>v.op.generatorWatts;
        if(risk&&!nav.force&&(!v.construction||p.slot!=='stage')){nav.force=true;draw();return;}
        await a.choosePart(value,nav.force);nav.force=false;return;
      }
      if(id==='upgrade'){
        const item=N.investments[value];
        if(!v.auxiliaryOff&&v.op.demandWatts+(item.watts||0)>v.op.generatorWatts&&nav.force!==value){
          nav.force=value;a.notice('O quadro vai desarmar. Toque novamente para confirmar.');return;
        }
        nav.force=false;await a[value]();return;
      }
      if(id==='expand'){a.expand(Number(value));return;}
      if(id==='commit'){
        const bay=v.bench.front.preview?.slotId;
        if(a.install())nav.bay=bay;
        nav.swap=false;nav.item=null;tip='';draw();return;
      }
      if(id==='mirror'){a.mirror(!v.bench.front.preview?.linked);return;}
      if(id==='withdraw'){const base=C.bv.get(nav.bay)?.parent||nav.bay;a.withdraw(value);setTab('audio',base,false);return;}
      if(id==='recipe'){resetSound();nav.tab='projects';nav.bay=null;await a.recipe(value);return;}
      if(id==='cancel'){const plan=v.project;tip='';a.cancel();if(plan)setTab('audio',null,false);return;}
      if(id==='projectInstall'){a.projectInstall();if(!v.project)setTab('audio');return;}
      if(id==='leave'){a.leave();return;}
      if(typeof a[id]==='function')await a[id](value);
    }
    const poseInput=e=>e.target?.matches?.('#r9 input[data-pose-axis]');
    const previewFor=input=>{
      const p=v?.managing&&v.bench?.front.preview;
      return p?.unitId===input.dataset.poseUnit?p:null;
    };
    function restoreInput(input,p=previewFor(input)){
      const n=P.poseNumber(p,input.dataset.poseAxis);
      if(n!==null)input.value=String(n);
    }
    box.addEventListener('focusin',e=>{if(poseInput(e))director.held.clear();});
    function fineInput(input,commit){
      const {vj,aim,fog}=input.dataset;
      if(fog){
        const d=nav.fog,F=root.PVT_RAVE_FOG_MACHINE,head=d?.choice.heads[d.scope];
        if(!head||!v.writable||v.busy)return true;
        const value=input.value,n=Number(value),pct=Number.isInteger(n)&&n>=0&&n<=100;
        if(fog==='mode'&&Object.hasOwn(F.modes,value))head.mode=value;
        if(fog==='rate'&&[.5,1,2,4].includes(n))head.rate=n;
        if(fog==='amount'&&pct)head.amount=n;
        if((fog==='spread'||fog==='speed')&&pct)d.choice[fog]=n;
        draw();return true;
      }
      if(vj){
        vjAction('vj-'+vj,input.value);
        if(commit&&input.type==='text')input.value=input.defaultValue;
        return true;
      }
      if(aim){
        const ed=nav.laser,L=root.PVT_RAVE_LIGHT_CUE.laser;
        if(!ed||!['yaw','pitch'].includes(aim)||!Number.isFinite(input.valueAsNumber))return true;
        const f=ed.draft[ed.id],[raw,pitch]=L.angles(f,L.side(ed.id),ed.id);
        ed.draft=L.settings({...ed.draft,[ed.id]:{...f,preset:'manual',yaw:raw>180?raw-360:raw,pitch,[aim]:input.valueAsNumber}});
        draw();return true;
      }
      return false;
    }
    function psyInput(input){
      if(input.dataset.psy!=='reserve'||nav.tab!=='depot'||!v.depot?.psy)return false;
      nav.psyDraft=input.value;nav.psyRevision=v.depot.psy.rev;
      draw();return true;
    }
    box.addEventListener('input',e=>{
      if(e.target.dataset.psy==='reserve')return psyInput(e.target);
      if(fineInput(e.target,false))return;
      const key=e.target.dataset.aura;
      if(key&&e.target.type==='range')return activate('aura-option',key+'|'+e.target.value);
      if(e.target.dataset.gain)e.target.nextElementSibling.textContent=e.target.value+'%';
    });
    box.addEventListener('change',e=>{
      if(e.target.dataset.psy)return psyInput(e.target);
      if(fineInput(e.target,true))return;
      const key=e.target.dataset.aura;
      if(key)return key==='scope'?activate('aura-scope',e.target.value):activate('aura-option',key+'|'+e.target.value);
      if(e.target.dataset.gain){a.trim(e.target.dataset.gain,e.target.valueAsNumber);return;}
      if(!poseInput(e))return;
      const input=e.target,axis=input.dataset.poseAxis,p=previewFor(input);
      if(!p||input.readOnly)return;
      const n=input.valueAsNumber;
      if(Number.isFinite(n)&&['x','y','z','yaw'].includes(axis)&&
        !a.pose({...p.pose,[axis]:axis==='yaw'?n*Math.PI/180:n})){
        hint('A posição não cabe; o último ajuste foi mantido.');
      }
      restoreInput(input);
    });
    box.addEventListener('click',e=>{
      const target=e.target.closest('button');
      if(!target||target.disabled)return;
      if(target.dataset.mark){if(e.detail===0)select(target.dataset.mark);return;}
      if(target.dataset.do!=='grove-toggle'&&!target.dataset.do?.startsWith('aura-')&&!target.dataset.do?.startsWith('session-')&&!(e.detail===0&&root.PVT_RAVE_MENUS.owned(target))&&!(saveMenu()&&!v?.started)&&!(/^(service|depot|generator|vj|psy)-/.test(target.dataset.do||'')))target.blur();
      activate(target.dataset.do,target.dataset.value).catch(error=>{console.error(error);a.notice('Não foi possível concluir essa ação.');});
    });
    const cancel=e=>{e.preventDefault();e.stopImmediatePropagation();};
    root.addEventListener('keydown',e=>{
      if(session.active()){session.key(e);return;}
      if(!v?.critical?.phase&&((e.target?.dataset?.aura||e.target?.dataset?.vj||e.target?.dataset?.aim||e.target?.dataset?.fog||e.target?.dataset?.psy)&&e.code!=='Escape'||/^(aura|psy|depot)-/.test(e.target?.dataset?.do||'')&&['Space','Enter'].includes(e.code))){
        e.stopImmediatePropagation();return;
      }
      if(e.target?.dataset?.gain&&['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End','PageUp','PageDown'].includes(e.code)){
        e.stopImmediatePropagation();return;
      }
      if(nav.laser&&doc.activeElement?.dataset.handle==='laser-aim'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
        cancel(e);
        const d=nav.laser,[yaw,pitch]=L.angles(d.draft[d.id],L.side(d.id),d.id),step=e.shiftKey?5:1;
        const dx=e.code==='ArrowLeft'?-step:e.code==='ArrowRight'?step:0;
        const dy=e.code==='ArrowDown'?-step:e.code==='ArrowUp'?step:0;
        d.draft=L.settings({...d.draft,[d.id]:{...d.draft[d.id],preset:'manual',
          yaw:((yaw+dx+180)%360+360)%360-180,pitch:pitch+dy}});
        draw();return;
      }
      if(poseInput(e)){
        e.stopImmediatePropagation();
        if(e.code==='Escape'){e.preventDefault();restoreInput(e.target);e.target.blur();}
        else if(e.code==='Enter'){e.preventDefault();if(!e.repeat)e.target.blur();}
        return;
      }
      if(!v||e.altKey||e.ctrlKey||e.metaKey)return;
      if(v.started&&v.critical?.phase){
        if(e.code==='Escape'){cancel(e);if(!e.repeat&&v.critical.confirm)a['critical-cancel']();return;}
        if(e.code==='Tab'){
          const buttons=Array.from(el.summary.querySelectorAll('button')).filter(x=>!x.disabled);
          if(buttons.length){
            const i=buttons.indexOf(doc.activeElement),n=buttons.length;
            cancel(e);buttons[i<0?(e.shiftKey?n-1:0):(i+(e.shiftKey?-1:1)+n)%n].focus();
          }
          return;
        }
        if(e.code==='Space'||e.code==='Enter'){if(e.repeat||!el.summary.contains(e.target))cancel(e);return;}
        cancel(e);return;
      }
      if(mixer.open&&e.code==='Escape'){cancel(e);mixer.open=false;mixer.querySelector('summary')?.focus?.();return;}
      if(mixer.contains(e.target)&&e.code!=='Escape')return;
      if(!v.started){
        if(saveMenu()){
          if(e.code==='Escape'){cancel(e);if(!e.repeat){if(saveScreen!=='root')showSaveScreen(saveScreen==='maps'?'modes':'root');else if(!saveBusy)session.act('exit');}}
          return; // Native Enter/Space activate the focused menu button only.
        }
        if(e.code==='Enter'&&!e.repeat){cancel(e);activate('start');}return;
      }
      if(e.code==='Escape'&&e.repeat){cancel(e);return;}
      if(e.code==='Escape'&&v.festivalRestartArm){cancel(e);a['cancel-festival-restart']();return;}
      if(e.code==='Escape'&&v.retryArm){cancel(e);a['cancel-retry']();return;}
      if(planner?.keys(e)){cancel(e);return;}
      if(e.code==='Escape'&&(v.managing||nav.tab)){cancel(e);if(!e.repeat){fx.play('back',.21);back();}return;}
      if(e.code==='Escape'){cancel(e);session.pause();return;}
      if(e.code==='KeyM'&&!e.repeat&&!v.op.outcome){
        cancel(e);if(v.managing&&nav.view==='region')a.leave();else a.map('region');return;
      }
      if(e.code==='KeyE'&&v.managing&&nav.view==='region'){
        cancel(e);if(!e.repeat&&canManage()&&!v.op.outcome)a.map('overview');return;
      }
      if(e.code==='KeyE'&&!e.repeat&&!v.managing&&nav.tab){
        if(v.firstLocal&&nav.tab===v.focus&&!e.target?.closest?.('input,select,textarea,[contenteditable]')){cancel(e);firstEdit();return;}
        cancel(e);back();return;
      }
      if(e.code==='KeyE'&&v.managing&&stageEReturn&&nav.tab==='stage'&&nav.view==='stage'&&!nav.bay&&!v.preview&&!v.project){
        if(e.defaultPrevented)return;
        if(e.target?.closest?.('input,select,textarea,[contenteditable]')){e.stopImmediatePropagation();return;}
        cancel(e);
        if(!e.repeat){director.held.delete(e.code);fx.play('back',.21);a.leave();}
        return;
      }
      if(!v.managing){
        if(!root.PVT_RAVE_STANDARD_WORLDS?.active&&e.code==='KeyE'&&!e.repeat&&!e.defaultPrevented&&v.context?.id==='rave:stage'&&!v.context.bay&&
          !e.target?.closest?.('input,select,textarea,button,[contenteditable]'))stageEInput=e;
        if(v.focus&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code))a.leave();
        return;
      }
      if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE'].includes(e.code)){
        cancel(e);director.held.add(e.code);
      }else if(e.code==='Enter'&&v.preview&&!e.repeat&&doc.activeElement?.tagName!=='BUTTON'){
        cancel(e);activate('commit');
      }
    },true);
    root.addEventListener('keyup',e=>director.held.delete(e.code),true);
    root.addEventListener('blur',()=>{drag=null;director.held.clear();aimEditorGesture=false;hideAim();});
    root.addEventListener('resize',()=>{if(v?.managing||v?.focus)requestFocus();});
    if(saveMenu())drawSave();
    function firstEdit(){
      if(session.active()||mixer.open||nav.tab&&!(v?.firstLocal&&nav.tab===v.focus))return false;
      const ok=a.aimEdit(aimFrame?.source,aimFrame?.selected?.key);if(ok)hideAim();return ok;
    }
    return {session,update(next){v=next;draw();if(!aimAvailable())hideAim();},openMap,editDecor,reset,frame,firstClick,firstEdit,hideAim,
      place:(...args)=>planner?.begin(...args),camera:()=>director.camera(v?.firstLocal?{...v,focus:null}:v),
      vjPreview:()=>nav.vj?.choice,aimPreview:()=>nav.tab==='show'?nav.laser?.draft:undefined,
      ledPreview:()=>nav.tab==='screen'?nav.ledDraft?.mask:undefined,
      fogPreview:()=>nav.tab==='fog'?nav.fog?.choice:undefined,
      surveyHeight:()=>v?.managing?director.surveyHeight():0,
      roofCut:()=>v?.managing&&nav.view!=='canopy'&&nav.view!=='region'&&!planner?.showRoof};
  }
  root.PVT_RAVE_HUD=Object.freeze({create});
})(globalThis);
