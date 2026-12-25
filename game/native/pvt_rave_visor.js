/* Bússola de primeira pessoa. Apenas desenho 2D; seleção, alcance e ações são do jogo. */
(function(root){
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const css=`
.pvt-fp-visor{
 --fp-tone:#a0e6e6;--fp-glass:#0c1b22;--fp-face:#e8f6fa;--fp-ink:#061018;
 position:fixed;inset:0;z-index:2;overflow:hidden;pointer-events:none;contain:layout style;
 text-align:left;color:var(--fp-face);font:500 13px/1.34 var(--body,"Segoe UI",system-ui,sans-serif);
 font-variant-numeric:tabular-nums;letter-spacing:normal;text-shadow:none
}
.pvt-fp-visor[hidden],.pvt-fp-visor [hidden]{display:none!important}
.pvt-fp-visor *{pointer-events:none!important;box-sizing:border-box}
.pvt-fp-visor[data-kind=speaker]{--fp-tone:#88ead1;--fp-glass:#112923}
.pvt-fp-visor[data-kind=tower]{--fp-tone:#f5c390;--fp-glass:#2c2118}
.pvt-fp-visor[data-kind=person]{--fp-tone:#d9cbf7;--fp-glass:#201d31}
.pvt-fp-visor[data-kind=drone]{--fp-tone:#8fdfef;--fp-glass:#192831}
.pvt-fp-visor[data-kind=decor]{--fp-tone:#e4cee9;--fp-glass:#251c2c}
.pvt-fp-visor .fp-aim-dot,
.pvt-fp-visor .fp-aim-capture{position:absolute;z-index:3}
.pvt-fp-visor .fp-aim-dot{
 width:6px;height:6px;border-radius:50%;border:1px solid #f7fdff;
 background:radial-gradient(circle at 32% 27%,#fff 0,#e5ebef 42%,#87939d 100%);
 box-shadow:0 0 0 1px #0b1621db,0 0 4px #07111ccc;
 transition:box-shadow 120ms ease
}
.pvt-fp-visor[data-hot] .fp-aim-dot{box-shadow:0 0 0 1px #0b1621,0 0 0 2px var(--fp-tone),0 0 5px #07111c}
.pvt-fp-visor .fp-aim-capture{
 translate:-50% 0;white-space:nowrap;padding:5px 8px;border:1px solid #849eaa78;border-radius:4px;
 color:#deedf2;background:#0b1922f5;font-size:11px;box-shadow:0 3px 10px #0008
}
.pvt-fp-visor .fp-aim-target{
 position:absolute;inset:0;visibility:hidden;opacity:0;
 transition:opacity 125ms ease,visibility 0s linear 125ms
}
.pvt-fp-visor[data-hot] .fp-aim-target{
 visibility:visible;opacity:1;transition:opacity 90ms ease
}
.pvt-fp-visor .fp-aim-link{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;fill:none}
.pvt-fp-visor .fp-aim-outline,.pvt-fp-visor .fp-aim-line,.pvt-fp-visor .fp-aim-arrow{
 stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke
}
.pvt-fp-visor .fp-aim-outline,.pvt-fp-visor .fp-aim-line{
 stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 150ms ease-in
}
.pvt-fp-visor[data-hot] .fp-aim-outline,.pvt-fp-visor[data-hot] .fp-aim-line{
 stroke-dashoffset:0;transition:stroke-dashoffset 205ms cubic-bezier(.22,.7,.3,1) 16ms
}
.pvt-fp-visor .fp-aim-outline{stroke:var(--fp-ink);stroke-width:3.2;opacity:.88}
.pvt-fp-visor .fp-aim-line{stroke:var(--fp-tone);stroke-width:1.25;opacity:.95}
.pvt-fp-visor .fp-aim-arrow{fill:var(--fp-tone);stroke:var(--fp-ink);stroke-width:.75;opacity:0;transition:opacity 100ms ease}
.pvt-fp-visor[data-hot] .fp-aim-arrow{opacity:.96;transition:opacity 110ms ease 115ms}
.pvt-fp-visor .fp-aim-halo{opacity:0;transition:opacity 225ms ease}
.pvt-fp-visor .fp-aim-halo-stop{stop-color:var(--fp-tone)}
.pvt-fp-visor .fp-aim-kite{
 fill:var(--fp-glass);stroke:var(--fp-tone);stroke-width:1.45;stroke-linejoin:round;vector-effect:non-scaling-stroke
}
.pvt-fp-visor .fp-aim-kite-outline{fill:none;stroke:var(--fp-ink);stroke-width:3.6;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.pvt-fp-visor .fp-aim-mark{fill:var(--fp-tone)}
.pvt-fp-visor .fp-aim-shell{
 position:absolute;left:0;top:0;max-width:100%;opacity:0;--fp-cut:inset(-24px 100% -24px -20px);
 clip-path:var(--fp-cut);
 transition:opacity 125ms ease,clip-path 160ms cubic-bezier(.30,.1,.4,1)
}
.pvt-fp-visor[data-side=left] .fp-aim-shell{--fp-cut:inset(-24px -20px -24px 100%)}
.pvt-fp-visor[data-side=above] .fp-aim-shell{--fp-cut:inset(100% -24px -24px -24px)}
.pvt-fp-visor[data-side=below] .fp-aim-shell{--fp-cut:inset(-24px -24px 100% -24px)}
.pvt-fp-visor[data-hot] .fp-aim-shell{
 opacity:1;clip-path:inset(-24px -24px -24px -24px);
 transition:clip-path 205ms cubic-bezier(.18,.76,.28,1) 46ms,opacity 130ms ease 45ms
}
.pvt-fp-visor .fp-aim-card{
 position:relative;display:grid;gap:7px;min-width:0;padding:11px 12px;
 background:linear-gradient(155deg,var(--fp-glass),#0b151e 125px);
 border:1px solid #7ca4b180;border-radius:5px;
 box-shadow:0 6px 24px #02080eb0,0 1px 1px #000d,inset 0 1px #f9ffff19
}
.pvt-fp-visor .fp-aim-card:before{
 content:"";position:absolute;left:-1px;top:8px;height:23px;width:2px;border-radius:1px;background:var(--fp-tone)
}
.pvt-fp-visor .fp-aim-card:after{
 content:"";position:absolute;right:5px;top:5px;width:8px;height:8px;
 border:solid var(--fp-tone);border-width:1px 1px 0 0;opacity:.45
}
.pvt-fp-visor[data-expanded] .fp-aim-card{border-color:color-mix(in srgb,var(--fp-tone) 68%,transparent)}
.pvt-fp-visor .fp-aim-head,.pvt-fp-visor .fp-aim-class,.pvt-fp-visor .fp-aim-status,.pvt-fp-visor .fp-aim-readout{
 display:flex;align-items:center;gap:6px;min-width:0
}
.pvt-fp-visor .fp-aim-head{justify-content:space-between;padding-right:4px}
.pvt-fp-visor .fp-aim-glyph{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.22;stroke-linecap:round;stroke-linejoin:round}
.pvt-fp-visor .fp-aim-class,.pvt-fp-visor .fp-aim-status{
 color:var(--fp-tone);font:650 10px/1.2 var(--head,"Bahnschrift","Segoe UI",sans-serif);letter-spacing:.09em
}
.pvt-fp-visor .fp-aim-status{
 color:#bed0dd;font-size:9px;letter-spacing:.06em;white-space:nowrap;justify-content:flex-end
}
.pvt-fp-visor .fp-aim-status:before{
 content:"";width:5px;height:5px;border:1px solid currentColor;border-radius:50%
}
.pvt-fp-visor[data-powered] .fp-aim-status{color:var(--fp-tone)}
.pvt-fp-visor[data-powered] .fp-aim-status:before{background:currentColor}
.pvt-fp-visor .fp-aim-name{
 color:var(--fp-face);font:650 16px/1.2 var(--head,"Bahnschrift","Segoe UI",sans-serif);overflow-wrap:break-word
}
.pvt-fp-visor .fp-aim-detail,.pvt-fp-visor .fp-aim-row{color:#c0d3da;font-size:12px;overflow-wrap:anywhere}
.pvt-fp-visor .fp-aim-breakdown{border-top:1px solid #aacbd246;padding:7px 0 1px;display:grid;gap:4px}
.pvt-fp-visor .fp-aim-power{display:grid;gap:3px;padding:7px 0 2px;border-top:1px solid #a5cad14f}
.pvt-fp-visor .fp-aim-readout{justify-content:space-between;align-items:baseline;gap:8px}
.pvt-fp-visor .fp-aim-active{font:650 20px/1.04 var(--head,"Bahnschrift","Segoe UI",sans-serif);color:var(--fp-tone);white-space:nowrap}
.pvt-fp-visor .fp-aim-nominal{font-size:10px;color:#c0d3da;text-align:right}
.pvt-fp-visor .fp-aim-meter{
 position:relative;height:4px;margin-top:2px;background:#63809142;overflow:hidden;
 border-radius:1px 
}
.pvt-fp-visor .fp-aim-meter-fill{position:absolute;inset:0 auto 0 0;background:var(--fp-tone);width:0;transition:width 175ms ease}
.pvt-fp-visor .fp-aim-meter:after{
 content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(12.5% - 2px),#0c1821 calc(12.5% - 2px) 12.5%)
}
.pvt-fp-visor .fp-aim-hint{
 display:flex;align-items:center;gap:7px;color:var(--fp-tone);font-size:11px;line-height:1.2;font-weight:600
}
.pvt-fp-visor .fp-aim-hint:before{
 content:"";flex:none;width:5px;height:5px;border:1px solid currentColor;rotate:45deg
}
.pvt-fp-visor .fp-aim-name,.pvt-fp-visor .fp-aim-detail,.pvt-fp-visor .fp-aim-row{
 display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden
}
.pvt-fp-visor .fp-aim-row{-webkit-line-clamp:1}
.pvt-fp-visor[data-short] .fp-aim-card{padding:7px 9px;gap:4px}
.pvt-fp-visor[data-short] .fp-aim-name{font-size:14px;-webkit-line-clamp:1}
.pvt-fp-visor[data-short] .fp-aim-detail{-webkit-line-clamp:1}
.pvt-fp-visor[data-short] .fp-aim-breakdown{padding-top:4px;gap:2px}
.pvt-fp-visor[data-short] .fp-aim-power{padding-top:4px;gap:1px}
.pvt-fp-visor[data-short] .fp-aim-row{font-size:11px}
.pvt-fp-visor[data-short] .fp-aim-active{font-size:17px}
.pvt-fp-visor[data-reduced] *{transition:none!important}
@media(prefers-reduced-motion:reduce){.pvt-fp-visor *{transition:none!important}}
@media(forced-colors:active){
 .pvt-fp-visor .fp-aim-dot{background:CanvasText;border-color:Canvas}
 .pvt-fp-visor .fp-aim-card,.pvt-fp-visor .fp-aim-capture{background:Canvas;color:CanvasText;border-color:CanvasText}
 .pvt-fp-visor .fp-aim-name,.pvt-fp-visor .fp-aim-status,.pvt-fp-visor .fp-aim-active,
 .pvt-fp-visor .fp-aim-class,.pvt-fp-visor .fp-aim-detail,.pvt-fp-visor .fp-aim-nominal,
 .pvt-fp-visor .fp-aim-row,.pvt-fp-visor .fp-aim-hint{color:CanvasText}
 .pvt-fp-visor .fp-aim-line,.pvt-fp-visor .fp-aim-kite{stroke:CanvasText}
 .pvt-fp-visor .fp-aim-kite{fill:Canvas}
 .pvt-fp-visor .fp-aim-mark,.pvt-fp-visor .fp-aim-arrow,.pvt-fp-visor .fp-aim-meter-fill{fill:CanvasText;background:CanvasText}
 .pvt-fp-visor .fp-aim-halo{display:none}
}
`;
  function clamp(n,lo,hi){return Math.min(Math.max(lo,hi),Math.max(lo,n));}
  const specs={
    drone:['Film Maker','M5 8h6v4H5z M1.5 4h4 M10.5 4h4 M3.5 4v2l2 2 M12.5 4v2l-2 2 M7 12v2h2v-2'],
    station:['Recinto','M3 8 8 3l5 5-5 5z M8 6v4 M6 8h4'],
    speaker:['PA / Caixa','M4.2 2.6h7.6v10.8H4.2z M8 6a.8.8 0 1 0 0-1.6A.8.8 0 0 0 8 6z M8 11.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z'],
    tower:['PA / Torre','M4.2 2.6h7.6v4H4.2z M4.2 6.6h7.6v3.35H4.2z M4.2 9.95h7.6v3.45H4.2z M6 4.6h1.1 M6 8.3h1.1 M6 11.7h1.1'],
    person:['Conversa','M3 4h10v6H8l-2.5 2.6V10H3z M5.6 7h4.8'],
    decor:['Decoração','M8 2.8l4.7 2.6v5.2L8 13.2l-4.7-2.6V5.4z M8 8v5.2 M3.3 5.4 8 8l4.7-2.6']
  };
  const intl=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
  const watts=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
  const words=t=>typeof t==='string'?t:'';
  let serial=0;
  function mount(doc,container){
    const style=doc.createElement('style');style.textContent=css;
    const ui=doc.createElement('div');ui.className='pvt-fp-visor';ui.hidden=true;ui.setAttribute('aria-hidden','true');
    function el(tag,cls,parent){
      const node=doc.createElement(tag);node.className=cls;parent.append(node);return node;
    }
    function svg(tag,cls,parent,attrs={}){
      const node=doc.createElementNS(ns,tag);
      if(cls)node.setAttribute('class',cls);
      for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val);
      parent.append(node);return node;
    }
    const dot=el('span','fp-aim-dot',ui),capture=el('span','fp-aim-capture',ui);
    capture.textContent='Clique para mirar';
    const layer=el('div','fp-aim-target',ui);
    const overlay=svg('svg','fp-aim-link',layer);
    const defs=svg('defs','',overlay),glowId='pvt-aim-halo-'+(++serial);
    const gradient=svg('radialGradient','',defs,{id:glowId});
    svg('stop','fp-aim-halo-stop',gradient,{offset:'0','stop-opacity':'.77'});
    svg('stop','fp-aim-halo-stop',gradient,{offset:'.42','stop-opacity':'.37'});
    svg('stop','fp-aim-halo-stop',gradient,{offset:'.8','stop-opacity':'.10'});
    svg('stop','fp-aim-halo-stop',gradient,{offset:'1','stop-opacity':'0'});
    const glow=svg('circle','fp-aim-halo',overlay,{fill:'url(#'+glowId+')',r:'32'});
    const shade=svg('path','fp-aim-outline',overlay,{pathLength:1});
    const link=svg('path','fp-aim-line',overlay,{pathLength:1});
    const arrow=svg('path','fp-aim-arrow',overlay);
    const markerBack=svg('path','fp-aim-kite-outline',overlay);
    const marker=svg('path','fp-aim-kite',overlay);
    const mark=svg('path','fp-aim-mark',overlay);
    const shell=el('div','fp-aim-shell',layer),card=el('div','fp-aim-card',shell);
    const head=el('div','fp-aim-head',card),tag=el('div','fp-aim-class',head);
    const glyph=svg('svg','fp-aim-glyph',tag,{viewBox:'0 0 16 16'});
    const glyphPath=svg('path','',glyph);
    const heading=el('span','fp-aim-type',tag),status=el('span','fp-aim-status',head);
    const name=el('strong','fp-aim-name',card),detail=el('span','fp-aim-detail',card);
    const power=el('div','fp-aim-power',card),readout=el('div','fp-aim-readout',power);
    const active=el('span','fp-aim-active',readout),nominal=el('span','fp-aim-nominal',readout);
    const bar=el('div','fp-aim-meter',power),barFill=el('span','fp-aim-meter-fill',bar);
    const breakdown=el('div','fp-aim-breakdown',card),rows=Array.from({length:4},()=>el('div','fp-aim-row',breakdown));
    const hint=el('span','fp-aim-hint',card);
    container.append(style,ui);
    let live=false,cached=null,side=1,identity='',heightCard=0,center='',ink='',place='',aura='',powerStrength=0;
    let paintAnim=null;
    function motionOff(reduced){return reduced||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;}
    function hide(){
      if(!ui.hidden)ui.hidden=true;
      if(live){ui.removeAttribute('data-hot');live=false;}
      paintAnim?.cancel();paintAnim=null;
      // Pause/modal must never resurrect the last inspected card by itself.
      identity='';side=1;
    }
    function setVisible(present){
      if(present===live)return;
      ui.toggleAttribute('data-hot',present);live=present;
    }
    function content(t,kind,w,expanded,short,reduced){
      const pa=kind==='speaker'||kind==='tower';
      const showLines=expanded===undefined?Array.isArray(t.lines)&&t.lines.length>0:!!expanded;
      const lines=showLines&&Array.isArray(t.lines)?t.lines.slice(0,4).map(words):[];
      const data={kind,w,short,expanded:showLines,label:words(t.label),detail:words(t.detail),hint:words(t.hint),
        active:pa?watts(t.activeWatts):null,nominal:pa?watts(t.nominalWatts):null,l0:lines[0]||'',l1:lines[1]||'',l2:lines[2]||'',l3:lines[3]||''};
      const prev=cached;
      if(!prev||prev.kind!==data.kind){
        ui.dataset.kind=kind;heading.textContent=specs[kind][0];glyphPath.setAttribute('d',specs[kind][1]);
      }
      if(!prev||prev.expanded!==data.expanded)ui.toggleAttribute('data-expanded',data.expanded);
      if(!prev||prev.short!==short)ui.toggleAttribute('data-short',short);
      if(!prev||prev.w!==w)shell.style.width=w+'px';
      if(!prev||prev.label!==data.label)name.textContent=data.label;
      if(!prev||prev.detail!==data.detail){detail.hidden=!data.detail;detail.textContent=data.detail;}
      if(!prev||prev.hint!==data.hint){hint.hidden=!data.hint;hint.textContent=data.hint;}
      if(!prev||prev.kind!==kind||prev.nominal!==data.nominal||prev.active!==data.active){
        const hasPower=pa&&(data.nominal!==null||data.active!==null),online=data.active!==null&&data.active>0;
        power.hidden=!hasPower;ui.toggleAttribute('data-powered',online);
        active.textContent=data.active===null?'—':intl.format(data.active)+' W';
        nominal.textContent=(data.nominal===null?'Em uso':intl.format(data.nominal)+' W nominais');
        bar.hidden=!(data.active!==null&&data.nominal>0);
        barFill.style.width=bar.hidden?'0%':(clamp(data.active/data.nominal,0,1)*100).toFixed(1)+'%';
        status.hidden=!(hasPower&&data.active!==null);
        status.textContent=online?'EM USO':'SEM CARGA';
        // Watts are a cosmetic signal on a bounded logarithmic scale, not a power calculation.
        powerStrength=online?clamp(Math.log1p(data.active/55)/Math.log1p(3800/55),.08,1):0;
        glow.style.opacity=(powerStrength*.62).toFixed(3);
      }
      if(!prev||rows.some((_,i)=>prev['l'+i]!==data['l'+i])){
        breakdown.hidden=!lines.some(s=>s.trim());
        rows.forEach((node,i)=>{const v=data['l'+i];node.hidden=!v;node.textContent=v;});
      }
      const sizeChanged=!prev||w!==prev.w||short!==prev.short||data.kind!==prev.kind||
        data.expanded!==prev.expanded||data.label!==prev.label||data.detail!==prev.detail||
        data.hint!==prev.hint||rows.some((_,i)=>prev['l'+i]!==data['l'+i])||
        (data.active===null)!==(prev.active===null)||(data.nominal>0)!==(prev.nominal>0);
      if(sizeChanged)heightCard=shell.offsetHeight||64;
      if(!prev||showLines!==prev.expanded){
        paintAnim?.cancel();
        if(prev&&!motionOff(reduced))paintAnim=card.animate?.([{opacity:.72},{opacity:1}],{duration:160,easing:'ease-out'});
      }
      cached=data;
    }
    function show({viewport,target=null,locked=true,expanded,reduced=false}={}){
      const {left=0,top=0,width=0,height=0}=viewport||{};
      if(![left,top,width,height].every(Number.isFinite)||width<=0||height<=0){hide();return;}
      const dpr=clamp(root.devicePixelRatio||1,1,5),snap=n=>Math.round(n*dpr)/dpr;
      const fmt=n=>snap(n).toFixed(2);
      const pt=(x,y)=>fmt(x)+','+fmt(y);
      const mx=left+width*.5,my=top+height*.5,centre=pt(mx,my);
      if(ui.hidden)ui.hidden=false;
      ui.toggleAttribute('data-reduced',!!reduced);
      if(centre!==center){
        center=centre;dot.style.left=fmt(mx-3)+'px';dot.style.top=fmt(my-3)+'px';
        capture.style.left=fmt(mx)+'px';capture.style.top=fmt(my+15)+'px';
      }
      capture.hidden=!!locked;
      const hasTarget=!!target&&locked&&
        Number.isFinite(target.x)&&target.x>=left&&target.x<=left+width&&
        Number.isFinite(target.y)&&target.y>=top&&target.y<=top+height;
      // The old position remains only through the short exit fade. It owns no input.
      if(!hasTarget){setVisible(false);return;}
      const kind=Object.hasOwn(specs,target.kind)?target.kind:'station',pa=kind==='speaker'||kind==='tower';
      const short=height<395||width<480;
      const marginX=clamp(width*.045,12,40),marginY=clamp(height*.115,9,76);
      const L=left+marginX,R=left+width-marginX,T=top+marginY,B=top+height-marginY;
      const cw=Math.max(44,Math.min(R-L,pa?clamp(width*.235,174,246):clamp(width*.208,138,205)));
      const sameKey=String(target.key??kind+'|'+words(target.label));
      const changed=sameKey!==identity;
      if(changed){identity=sameKey;side=1;}
      content(target,kind,Math.round(cw),expanded,short,reduced);
      const {x:ax,y:ay}=target,hh=heightCard;
      const rightRoom=R-cw-ax,leftRoom=ax-(L+cw),gap=clamp(width*.088,50,114);
      const dir=(rightRoom>=(side<0?53:34)||leftRoom<34&&rightRoom>=34)?1:leftRoom>=34?-1:0;
      const r=pa&&kind==='tower'?9:7;let x,y,wire,tip,where;
      if(dir){
        side=dir;where=dir>0?'right':'left';
        x=dir<0?Math.max(ax-gap-cw,L):Math.min(ax+gap,R-cw);
        y=clamp(ay+11,T,B-hh);
        const dock=dir>0?x:x+cw,h=y+clamp(hh*.35,15,22);
        const elbow=ax+dir*Math.min(27,Math.max(13,Math.abs(dock-ax)*.40));
        wire='M'+pt(ax,ay+r)+' L'+pt(elbow,h)+' H'+fmt(dock-dir*5);
        tip='M'+pt(dock-dir*6,h-3)+' L'+pt(dock,h)+' L'+pt(dock-dir*6,h+3)+' Z';
      }else{
        const below=B-ay>=hh+25||ay-T<hh+25;where=below?'below':'above';
        const dy=below?1:-1;
        x=clamp(ax-cw*.35,L,R-cw);
        y=clamp(below?ay+32:ay-32-hh,T,B-hh);
        const dock=below?y:y+hh,tipX=clamp(ax+22,x+14,x+cw-14);
        wire='M'+pt(ax,ay+dy*r)+' L'+pt(tipX,dock-dy*11)+' V'+fmt(dock-dy*5);
        tip='M'+pt(tipX-3,dock-dy*6)+' L'+pt(tipX,dock)+' L'+pt(tipX+3,dock-dy*6)+' Z';
      }
      if(ui.dataset.side!==where)ui.dataset.side=where;
      const move=pt(x,y);
      if(move!==place){place=move;shell.style.left=fmt(x)+'px';shell.style.top=fmt(y)+'px';}
      const diamond=(rad)=>'M'+pt(ax,ay-rad)+' L'+pt(ax+rad,ay)+' L'+pt(ax,ay+rad)+' L'+pt(ax-rad,ay)+' Z';
      const silhouette=diamond(r),markShape=diamond(kind==='tower'?3.1:2.5),draw=[silhouette,markShape,wire,tip].join('|');
      if(draw!==ink){
        ink=draw;shade.setAttribute('d',wire);link.setAttribute('d',wire);arrow.setAttribute('d',tip);
        markerBack.setAttribute('d',silhouette);marker.setAttribute('d',silhouette);mark.setAttribute('d',markShape);
      }
      if(powerStrength>0){
        const radial=fmt(23+powerStrength*(kind==='tower'?26:19)),signature=pt(ax,ay)+'|'+radial;
        if(signature!==aura){
          aura=signature;glow.setAttribute('cx',fmt(ax));glow.setAttribute('cy',fmt(ay));glow.setAttribute('r',radial);
        }
      }
      if(changed&&live&&!motionOff(reduced)){
        paintAnim?.cancel();
        paintAnim=card.animate?.([{opacity:.65},{opacity:1}],{duration:135,easing:'ease-out'});
      }
      setVisible(true);
    }
    return Object.freeze({show,hide,dispose(){hide();ui.remove();style.remove();}});
  }
  root.PVT_RAVE_VISOR=Object.freeze({mount});
})(globalThis);

