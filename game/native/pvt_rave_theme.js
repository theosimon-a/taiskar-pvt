/* Shared language of the in-world controls. Vector glyphs stay crisp at any
 * DPI. The panels, player view, venue inspector and flyover use one scale. */
(function(root){
  'use strict';
  // 24-unit grid, 2-unit safe inset. Compact paths remove secondary detail.
  const paths=Object.freeze({
    overview:'M3 5h18v14H3zM3 9h18M8 9v10m0-5h13m-5-5v5',
    stage:'M3 20V7l9-4 9 4v13M3 8h18M2 20h20M8 20v-5h8v5m-8-9v1m8-1v1',
    audio:'M6 3h12l1 1v16l-1 1H6l-1-1V4zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm0-5v1',
    show:'M4 8l6-5 5 5-5 5zM5 11v5H2m12-4 6 5m-3-8h4m-9 7v5m6-7 3 1',
    art:'M12 3 4 8v8l8 5 8-5V8zM4 8l8 5 8-5m-8 5v8m0-18 4 7-4 3-4-3z',
    land:'m3 8 9-5 9 5-9 5zM3 12l9 5 9-5m-18 4 9 5 9-5',
    depot:'M3 20V8l9-5 9 5v12zM7 20v-8h10v8m-10-4h10',
    region:'M12 21s7-6.8 7-11a7 7 0 1 0-14 0c0 4.2 7 11 7 11zm0-14a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15',
    festa:'M4 8h16v3a2 2 0 1 0 0 4v3H4v-3a2 2 0 1 0 0-4zm9 1.5v2m0 4v1m-7-12 12-2',
    money:'M3 6h18v12H3zM3 10a4 4 0 0 0 4-4m10 12a4 4 0 0 1 4-4m-9-5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    time:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3.5 2',
    people:'M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M9 4.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5zm7 .5a3 3 0 0 1 0 6m2 3a4.5 4.5 0 0 1 3 4v2',
    fuel:'M4 21V4h9v17M2 21h13M4 10h9m0 3h2c2.5 0 .7 6 3.5 6q1.5 0 1.5-2V8l-3-4m1 1.5V9h2',
    bolt:'m13 3-8 11h6l-1 7 9-11h-6z',
    star:'m12 3 2.7 5.6 6.3.9-4.5 4.4 1 6.1-5.5-2.9L6.5 20l1-6.1L3 9.5l6.3-.9z',
    gate:'M3 21h5m8 0h5M5 21V4h14v17M5 9h14M9 9v8m6-8v8',
    bar:'M4 7h16l-8 9zm8 9v5m-4 0h8m-3-14 4-4h3',
    food:'M3 17V6h12v11m0-8h3l3 4v4h-2M3 17h2m4 0h6M6 10h6m-5 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    wc:'M5 21V6l7-3 7 3v15zM8 21V8h8v13m-3-5h.5',
    canopy:'M2 18 12 5l10 13m-18-2 8-3 8 3M4 18v3m16-3v3M12 5V2',
    office:'M3 4h18v13H3zm4 17h10m-5-4v4m-5-8v-2m5 2V8m5 5v-3',
    circus:'M12 8V3l6 2-6 2M3 14q5-1 9-6 4 5 9 6m-2 0v7H5v-7m-2 0h18m-12 7 3-7 3 7',
    music:'M8 17V6l12-3v11M8 9l12-3M8 17a2.7 2.2 0 1 0-5.4 0 2.7 2.2 0 0 0 5.4 0zm12-3a2.7 2.2 0 1 0-5.4 0 2.7 2.2 0 0 0 5.4 0z',
    play:'M7 4.5 19 12 7 19.5z',pause:'M7 5h3v14H7zm7 0h3v14h-3z',
    volume:'M3 9h4l5-4v14l-5-4H3zm13-1q3 4 0 8m3-11q6 7 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3zm13 0 5 6m0-6-5 6',
    wave:'M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4',
    list:'M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1',
    talk:'M4 4h16v12h-9l-5 4v-4H4zm4 5h8m-8 3h5',
    close:'m6 6 12 12M18 6 6 18',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',check:'m4.5 12.5 4.5 4.5 10.5-10.5',
    lock:'M5 10h14v10H5zm3 0V7a4 4 0 0 1 8 0v3m-4 4v2',
    up:'M12 21V4m-6 6 6-6 6 6m-12 6 6-6 6 6',
    rotate:'M4 10a8 8 0 1 1 .6 6M4 4v6h6',
    move:'M12 3v18M9 6l3-3 3 3m-6 12 3 3 3-3M3 12h18M6 9l-3 3 3 3m12-6 3 3-3 3',
    link:'m9 15 6-6m-4-2 2-2a4.2 4.2 0 0 1 6 6l-3 3m-3 3-2 2a4.2 4.2 0 0 1-6-6l3-3',
    box:'m3 7 9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10M7 5l10 4',
    reset:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5m-8-6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    power:'M12 3v9M7 5a8.5 8.5 0 1 0 10 0',
    report:'M5 3h10l4 4v14H5zM15 3v5h4M8 12h8m-8 4h6',
    alert:'m12 3 9 17H3zm0 6v4m0 3.5v.1',
    error:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-3 6 6 6m0-6-6 6',
    info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 8v5m0-8h.1',
    success:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-4 9 2.5 2.5 5.5-5.5',
    empty:'M7 5h10l4 10v5H3v-5zm-4 10h5l1.5 2h5l1.5-2h5',
    eye:'M3 12q9-11 18 0-9 11-18 0zm9-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    'eye-off':'m4 4 16 16M3 12a17 17 0 0 1 4-4m4-2q5-.5 10 6a14 14 0 0 1-4 4m-3 2q-5 1-11-6',
    tools:'M3 20l7-7-.5-3L6 7l3-3 3 3 3 .5 5-5 2 2-5 5 .5 3L20 15l-3 3-3-3-3-.5-6.5 7z',
    compass:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm4 5-2 6-6 2 2-6z',
    walk:'M14 3a1.5 1.5 0 1 0 .01 0M6 12l3-4h4l2 4 4 1m-7-4-2 6-4 6m5-7 4 3v4',
    pin:'M12 21v-8M6 13l3-5V4h6v4l3 5z',
    energy:'M3 6h18v13H3zm5 0V3h8v3m-9 4v5m9-6-2 4h4l-2 3',
    circuits:'M3 6h7m4 0h7M3 12h3m4 0h11M3 18h11m4 0h3M10 4h4v4h-4zM6 10h4v4H6zm8 6h4v4h-4z',
    car:'M3 17V9l2.5-5h13L21 9v8zM3 9h18M6 13h2m8 0h2M4 17v3h3v-3m10 0v3h3v-3',
    village:'M3 20V9l5-5 5 5v11zM7 20v-5h3v5m3-9h8v9h-8m4-6v2',
    trees:'M9 3 4 10h2l-4 6h14l-4-6h2zm0 13v5m7-16 4 6h-2l4 5h-3m0 0v5',
    path:'m3 21 5-18h8l5 18M12 4v2m0 3v3m0 3v4',
    shore:'M3 11q3-3 6 0t6 0 6 0M3 16q3-3 6 0t6 0 6 0M3 21q3-3 6 0t6 0 6 0M15 6a3 3 0 1 1 6 0',
    heading:'M12 3 18.5 21 12 17l-6.5 4z',
    water:'M9 3h6v4l3 4v8l-2 2H8l-2-2v-8l3-4zm0 4h6m-3 5s-2.4 2.7-2.4 4a2.4 2.4 0 0 0 4.8 0c0-1.3-2.4-4-2.4-4z',
    drink:'M5 8h14l-2 13H7zm3 4h8m-4-4 3-5h4',
    isotonic:'M8 3h8v4l2 4v9l-1 1H7l-1-1v-9l2-4zm5 7-3 4h4l-3 4',
    meal:'M4 10a8 6 0 0 1 16 0zm-1 4h18M4 17h16v2l-2 2H6l-2-2zm6-10h.1m4 0h.1',
    veggie:'M5 9q2-5 6-3 4-5 7 1l2 3m-16-1 8 3 8-3-4 11-4 1-4-1zm8 3v9',
    zoomIn:'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm4.5 10.5L21 21M7.5 10h5M10 7.5v5',
    zoomOut:'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm4.5 10.5L21 21M7.5 10h5'
  });
  const compact=Object.freeze({
    overview:'M3 5h18v14H3zM3 10h18M10 10v9',
    stage:'M3 20V8l9-4 9 4v12M2 20h20M7 20v-6h10v6',
    fuel:'M4 21V4h9v17M2 21h13M4 10h9m0 3h2c2.5 0 .7 6 3.5 6q1.5 0 1.5-2V8l-3-4',
    money:'M3 6h18v12H3zm9 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    people:'M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M9 4.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5zm7 .5a3 3 0 0 1 0 6m2 3a4.5 4.5 0 0 1 3 4v2',
    food:'M3 17V6h12v11m0-8h3l3 4v4h-2M3 17h2m4 0h6m-8-1.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    festa:'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zm10 2.5v1m0 3v1',
    show:'M4 8l6-5 5 5-5 5zM5 11v5H2m12-4 6 5m-3-8h4m-9 7v5',
    land:'m3 8 9-5 9 5-9 5zM3 15l9 5 9-5',
    map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15',
    lock:'M5 10h14v10H5zm3 0V7a4 4 0 0 1 8 0v3',
    water:'M9 3h6v4l3 4v8l-2 2H8l-2-2v-8l3-4zm0 4h6m-8 8h10'
  });
  const aliases=Object.freeze({generator:'bolt',spin:'rotate',bosque:'stage',projects:'audio',planning:'tools'});
  const iconMarkup=new Map();
  function glyphPath(name,micro=false){
    const id=Object.hasOwn(aliases,name)?aliases[name]:name;
    return (micro&&Object.hasOwn(compact,id)?compact[id]:Object.hasOwn(paths,id)?paths[id]:paths.info);
  }
  function icon(name,n=18){
    const id=Object.hasOwn(aliases,name)?aliases[name]:Object.hasOwn(paths,name)?name:'info';
    const size=Number.isFinite(n)?Math.min(96,Math.max(10,Math.round(n))):18;
    const key=id+':'+size;
    if(iconMarkup.has(key))return iconMarkup.get(key);
    const filled=id==='play'||id==='pause'||id==='heading';
    const svg='<svg class="rave-glyph" data-glyph="'+id+'" aria-hidden="true" focusable="false" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="'+(filled?'none':'currentColor')+'" stroke-width="'+(size<=17?'1.95':'1.75')+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphPath(id,size<=17)+'"/></svg>';
    iconMarkup.set(key,svg);
    return svg;
  }
  function logo(){
    const strokes={
      T:'M0 0H76V18H49V80H27V18H0Z',
      A:'M0 80 26 0H56L82 80H60L55 63H26L21 80ZM31 47H50L41 16Z',
      I:'M0 0H22V80H0Z',
      S:'M10 0H70V17H25L22 20V29L26 32H62L73 43V69L62 80H0V63H48L52 60V52L49 49H11L0 38V11Z',
      K:'M0 0H22V31H30L50 0H75L48 39 76 80H50L30 49H22V80H0Z',
      R:'M0 0H62L74 12V43L62 54H57L76 80H50L34 55H22V80H0ZM22 17V38H48L52 34V21L48 17Z',
      P:'M0 0H62L74 12V46L62 58H22V80H0ZM22 17V41H48L52 37V21L48 17Z',
      V:'M0 0H23L41 61 59 0H81L55 80H26Z'
    };
    const letters=[['T',0],['A',61],['I',149],['S',180],['K',262],['A',343],['R',431],['P',537],['V',615],['T',699]];
    return '<svg class="wordmark" role="img" aria-label="Taiskar PVT" viewBox="0 0 791 82" fill="currentColor" fill-rule="evenodd"><g transform="translate(13 1) skewX(-9)">'+
      letters.map(([key,x])=>'<path transform="translate('+x+')" d="'+strokes[key]+'"/>').join('')+'</g></svg>';
  }
  const money=n=>n===Infinity?'\u221e':'R$ '+Math.round(n).toLocaleString('pt-BR');
  const dec=(n,d=1)=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:d});
  const kw=n=>dec(n/1000,2)+' kW';
  const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const safe=s=>String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
  const css=`
#pvt-status{display:none!important}
#r9{--paper:rgb(var(--pvt-ui-text-rgb,228 242 247));--muted:rgb(var(--pvt-ui-muted-rgb,154 181 191));
 --quiet:#8cabb9;--deep:rgb(var(--pvt-ui-bg-rgb,11 20 27));--panel:rgb(var(--pvt-ui-panel-rgb,16 31 40));
 --accent:rgb(var(--pvt-ui-accent-rgb,133 212 213));--teal:#8ce3bb;--warn:#ffab85;
 --line:rgb(var(--pvt-ui-line-rgb,76 104 118) / .38);--wash:rgb(var(--pvt-ui-text-rgb,228 242 247) / .06);
 --head:"Bahnschrift","Segoe UI",sans-serif;--body:"Segoe UI",system-ui,sans-serif;--rail:17px;
 --desk:min(385px,32vw);--shadow:0 8px 35px #06090d4d,0 1px 4px #0003;
 position:fixed;inset:0;pointer-events:none;z-index:9500;isolation:isolate;color:var(--paper);
 font:14px/1.38 var(--body);text-shadow:none;user-select:none;text-align:left;letter-spacing:0;
 font-variant-numeric:tabular-nums;overflow:hidden}
#r9 *{box-sizing:border-box}
#r9 [hidden],#rave-file{display:none!important}
#r9 h1,#r9 h2,#r9 h3,#r9 h4,#r9 p,#r9 button{margin:0;padding:0}
#r9 button{pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;
 min-width:0;min-height:0;width:auto;flex:none;text-transform:none;letter-spacing:0;font:600 14px/1.28 var(--body);
 text-shadow:none;color:inherit;text-align:left;background:transparent;border:0;border-radius:0;box-shadow:none;
 outline-offset:2px;transition:background-color .14s,color .14s,border-color .14s,box-shadow .14s}
#r9 button svg{flex:none}
#r9 button:focus-visible{outline:2px solid var(--accent)}
#r9 button:hover:enabled{color:var(--accent)}
#r9 button:disabled{cursor:default;color:#929b9a}
#r9 .icon{width:34px;height:34px;border-radius:50%;background:var(--wash)}
#r9 .icon:hover:enabled{background:#ffffff19}
#r9 .copy{min-width:0;flex:1;overflow-wrap:anywhere}
#r9 .row{display:flex;align-items:center;gap:10px}
#r9 .split{display:flex;align-items:center;justify-content:space-between;gap:12px}
#r9 .dim{color:var(--muted)}
#r9 .sub{color:var(--muted);font-size:13px;line-height:1.42;font-weight:400}
#r9 .hot{color:var(--warn)}
#r9 .ok{color:var(--teal)}
#r9 .accent{color:var(--accent)}
#r9 .micro{font:600 11px/1.25 var(--body);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
#r9 h2{font:600 27px/1.12 var(--head);letter-spacing:-.025em}
#r9 h3{font:600 18px/1.2 var(--head)}
#r9 h4{font:600 15px/1.25 var(--body)}
#r9 .num{font:500 17px/1.22 var(--head);white-space:nowrap}
#r9 .action{justify-content:center;width:100%;min-height:39px;padding:9px 13px;border-radius:5px;
 background:#f4fffb0d;border:1px solid #ecffff24}
#r9 .action:hover:enabled{background:#f4fffb16;color:var(--paper);border-color:#ecffff4d}
#r9 .primary{background:var(--accent);border-color:var(--accent);color:#08151d;font-weight:650}
#r9 .primary:hover:enabled{background:#aff2f2;border-color:#aff2f2;color:#061319}
#r9 .primary:disabled{border-color:var(--line);background:#c2e2ed12;color:var(--muted)}
#r9 .action.warn{color:#ffbf9e;border-color:#df896957;background:#f5784615}
#r9 .choices{display:flex;gap:8px;flex-wrap:wrap}
#r9 .choices .action{flex:1;min-width:98px}
#r9 .splash{position:absolute;inset:0;display:flex;align-items:center;pointer-events:auto;
 background:linear-gradient(90deg,#07131ced 0%,#07131cc9 24%,#07131c57 48%,transparent 69%),
 linear-gradient(0deg,#08111baa 0%,transparent 23%,transparent 81%,#08111b6b 100%)}
#r9 .intro{margin-left:7vw;width:min(40vw,628px);padding:3vh 0}
#r9 .signature{display:flex;align-items:center;gap:14px;font:600 12px/1 var(--head);letter-spacing:.22em}
#r9 .signature:before{content:"";width:27px;height:19px;display:block;transform:skewX(-21deg);
 background:repeating-linear-gradient(90deg,var(--accent) 0 5px,transparent 5px 9px)}
#r9 h1{margin:clamp(25px,6vh,75px) 0 clamp(18px,3.4vh,40px)}
#r9 .suffix{margin:.46em 0 0 .5%;display:block;color:var(--accent);font:600 clamp(16px,1.8vw,28px)/1 var(--head);
 letter-spacing:.42em;transform:skewX(-9deg);text-transform:uppercase}
#r9 .wordmark{width:100%;height:auto;display:block}
#r9 .intro p{max-width:375px;font:400 clamp(15px,1.17vw,19px)/1.54 var(--body);color:#d9eaf0}
#r9 .start{margin-top:clamp(22px,4.6vh,54px);padding:16px 23px;gap:38px;min-width:222px;
 background:var(--accent);justify-content:space-between;color:#0a1922;font:600 18px/1 var(--head);border-radius:4px}
#r9 .start:hover:enabled{background:#b9edee;color:#151515}
#r9 .subtitle{margin:13px 0 0 1px;color:#bed5dd;font-size:13px}
#r9 .hud{position:absolute;inset:0;background:linear-gradient(#04080aa6,transparent 91px)}
#r9 .mixer{position:absolute;right:var(--rail);top:var(--rail);z-index:15;pointer-events:auto}
#r9 .mixer summary{width:40px;height:41px;color:var(--paper);background:#0b141bdc;cursor:pointer;
 display:flex;justify-content:center;align-items:center;list-style:none;border:1px solid #fff2;border-radius:6px}
#r9 .mixer summary:hover,#r9 .mixer[open] summary{color:var(--accent)}
#r9 .mixer label{position:absolute;background:#101f28;box-shadow:var(--shadow);right:0;top:47px;width:226px;
 display:grid;grid-template-columns:1fr auto;gap:10px;font-weight:600;padding:14px;border:1px solid var(--line);border-radius:7px}
#r9 .mixer input{width:100%;grid-column:1/-1;accent-color:var(--accent);cursor:pointer}
#r9 .top{display:flex;align-items:flex-start;justify-content:space-between;position:absolute;top:var(--rail);left:var(--rail);right:calc(var(--rail) + 47px);gap:10px;z-index:6}
#r9 .watch,#r9 .deck,#r9 .toolstrip,#r9 .shorts,#r9 .editbar,#r9 .context,#r9 .toast,#r9 .call{
 display:flex;align-items:center;background:#0a151ee8;box-shadow:0 3px 18px #01050829;
 border:1px solid #e1eeeb1f;border-radius:7px;pointer-events:auto}
#r9 .watch{min-height:42px;padding:0 5px}
#r9 .stat{display:flex;align-items:center;gap:7px;padding:0 11px;font:500 15px/1.2 var(--head);white-space:nowrap}
#r9 .stat svg{color:var(--muted)}
#r9 .stat:first-child svg{color:var(--accent)}
#r9 .watch .divider,#r9 .toolstrip .divider{display:block;width:1px;height:17px;background:#f8fffa21}
#r9 .watch .num{font-size:15px}
#r9 .watch:enabled:hover{border-color:#85d4d5aa;color:var(--paper)}
#r9 .deck{min-height:42px;gap:5px;padding:4px 6px;max-width:43vw}
#r9 .deck>button{padding:0 7px;min-height:31px;font-size:13px}
#r9 .deck .track{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:18vw}
#r9 .deck .transport{background:var(--accent);color:#0b141b;border-radius:50%;width:31px;min-width:31px}
#r9 .deck .transport:hover{background:#a6e6e7;color:#08151d}
#r9 .deck .transport:disabled{background:#ffffff17;color:#9aa7a5}
#r9 .deck .load{padding:1px 10px}
#r9 .deck .load svg{color:var(--accent)}
#r9 .stage-view{position:absolute;inset:0;pointer-events:auto;cursor:grab;touch-action:none}
#r9 .stage-view.dragging{cursor:grabbing}
#r9 .stage-view .marks,#r9 .stage-view .lines{position:absolute;inset:0;pointer-events:none;overflow:hidden;width:100%;height:100%}
#r9 .mark,#r9 .handle,#r9 .context{position:absolute;left:0;top:0;will-change:transform;touch-action:none;white-space:nowrap}
#r9 .mark{gap:7px;padding:7px 11px 7px 8px;height:34px;color:#e4f2f7;border-radius:5px;
 background:#0d1a23ed;box-shadow:0 3px 16px #01030866,0 0 0 1px #fff3;font-size:13px}
#r9 .mark svg{color:var(--accent)}
#r9 .mark.coast{font-size:13px;font-weight:600;background:#0b2028eb;border-color:#a6e2d378;white-space:nowrap}
#r9 .mark.coast svg{color:#f9cb91}
#r9 .mark.coast[data-mark="region:festa"]{border-color:#f9cb91;color:#ffe4b7}
#r9 .mark.coast:hover:enabled{background:#173f48;color:#f4fbfc}
#r9 .mark.slot{width:32px;height:32px;border-radius:50%;padding:0;gap:0;border:1px dashed #c7e9f09c;box-shadow:0 2px 10px #0007}
#r9 .mark.mounted{border:1px solid #e6edec9e;cursor:grab}
#r9 .mark.mounted.live svg{color:var(--teal)}
#r9 .mark.mounted.off svg{color:#b7baba}
#r9 .mark.mounted.live:after{content:"";width:6px;height:6px;right:-1px;bottom:0;border-radius:50%;border:2px solid #0b141b;
 position:absolute;background:var(--teal)}
#r9 .mark:hover:enabled,#r9 .mark.active,#r9 .mark.over{background:var(--accent);border-color:var(--accent);color:#0b141b}
#r9 .mark:hover svg,#r9 .mark.active svg,#r9 .mark.over svg{color:inherit}
#r9 .mark.slot.active svg,#r9 .mark.slot.mounted:hover svg{color:#0b141b}
#r9 .mark.slot.active{box-shadow:0 0 0 3px #060a0d9e,0 0 0 4px #85d4d5aa}
#r9 .mark.ghost{opacity:.27}
#r9 .mark[data-tip]:hover:before,#r9 .mark[data-tip]:focus-visible:before,#r9 .handle:hover:before{
 content:attr(data-tip);position:absolute;left:50%;bottom:calc(100% + 9px);transform:translateX(-50%);border-radius:4px;
 padding:6px 9px;background:#101f28f5;color:var(--paper);font-size:12px;white-space:nowrap;pointer-events:none}
#r9 .mark:hover,#r9 .mark:focus-visible,#r9 .handle:hover{z-index:5}
#r9 .handle{width:30px;height:30px;justify-content:center;padding:0;border-radius:50%;background:#192b36;color:#b0e9ef;border:1px solid #85d4d5;box-shadow:var(--shadow)}
#r9 .handle[data-handle="rotate"]{cursor:ew-resize}
#r9 .handle[data-handle="lift"]{cursor:ns-resize}
#r9 .context{display:flex;gap:8px;align-items:center;pointer-events:auto;padding:6px 11px 6px 7px;color:#e4f2f7;
 background:#08131aec;box-shadow:0 5px 20px #0005;border-radius:5px;font-size:13px;z-index:2}
#r9 .context:after{content:"";position:absolute;bottom:-5px;left:calc(50% - 5px);width:10px;height:10px;transform:rotate(45deg);background:#0a151d}
#r9 kbd{font:600 12px/1 var(--body);font-family:inherit;color:#eee;border:1px solid #ffffff47;
 min-width:21px;display:inline-flex;justify-content:center;padding:3px 5px;border-radius:4px}
#r9 .context kbd{padding:5px;background:var(--accent);border-color:#9be0e1;color:#0a141c;min-width:23px}
#r9 .context svg{color:var(--accent)}
#r9 .help{position:absolute;left:var(--rail);bottom:var(--rail);font-size:13px;color:#e4f2f7;
 text-shadow:0 1px 6px black;display:flex;align-items:center;gap:7px;padding:6px 8px;background:#07141c99;border-radius:5px}
#r9 .help kbd{margin-left:8px}
#r9 .help kbd:first-child{margin-left:0}
#r9 .foot{position:absolute;left:0;right:var(--inset,0px);bottom:var(--rail);display:flex;
 align-items:center;justify-content:center;gap:9px;flex-wrap:wrap;container:ravebar / inline-size}
#r9 .toolstrip,#r9 .shorts,#r9 .editbar{padding:5px;gap:2px}
#r9 .toolstrip button,#r9 .shorts button,#r9 .editbar button{border-radius:4px;padding:10px 12px;min-height:39px;font-size:13px}
#r9 .toolstrip .chosen,#r9 .editbar .chosen{background:#85d4d521;color:var(--accent)}
#r9 .shorts button{padding:9px}
#r9 .editbar{padding-left:12px;gap:6px}
#r9 .editbar .primary{padding:10px 16px}
#r9 .tips,#r9 .toast{position:absolute;left:calc((100% - var(--inset,0px)) / 2);transform:translateX(-50%);
 bottom:86px;max-width:min(560px,65%);text-align:center;text-shadow:0 2px 4px #000;font-size:13px}
#r9 .tips span{background:#09141cc9;display:block;border-radius:4px;padding:5px 11px}
#r9 .toast{display:block;background:#0d1920f0;padding:10px 15px;text-shadow:none;
 font-weight:500;font-size:14px;z-index:7;pointer-events:none;box-shadow:var(--shadow)}
#r9 .call{position:absolute;left:var(--rail);top:calc(var(--rail) + 53px);max-width:min(345px,44vw);
 display:flex;align-items:center;gap:8px;padding:9px 13px;font-size:13px;justify-content:flex-start;z-index:4}
#r9 .call svg{color:var(--accent)}
#r9 .call:empty,#r9 .toast:empty,#r9 .deck:empty,#r9 .tips:empty{display:none}
#r9 .panel{position:absolute;top:calc(var(--rail) + 54px);right:var(--rail);bottom:var(--rail);
 width:var(--desk);display:flex;flex-direction:column;z-index:5;pointer-events:auto;overflow:hidden;
 background:linear-gradient(135deg,#162a36fa,#0d1a23fb 37%,#101f28fb);
 border:1px solid #effaf52e;box-shadow:var(--shadow);border-radius:9px}
#r9 .panel.local{bottom:auto;max-height:calc(100% - 54px - 2 * var(--rail))}
#r9 .panel .p-head{display:flex;align-items:center;gap:13px;padding:19px 19px 17px;border-bottom:1px solid var(--line)}
#r9 .p-head>svg{color:var(--accent)}
#r9 .p-head .micro{margin-bottom:5px;font-size:10px;letter-spacing:.14em}
#r9 .p-head .icon{align-self:flex-start}
#r9 .p-body{overflow:auto;min-height:0;flex:1;scrollbar-width:thin;scrollbar-color:#4c6876 transparent;overscroll-behavior:contain}
#r9 .p-body section,#r9 .p-foot{padding:16px 19px;display:flex;flex-direction:column;gap:11px}
#r9 .p-body section+section,#r9 .p-foot:not(:empty){border-top:1px solid var(--line)}
#r9 .p-foot:empty{display:none}
#r9 .p-foot:not(:empty){background:#152832;flex:none;box-shadow:0 -10px 32px #05080a2b}
#r9 .p-body p:empty,#r9 .p-body section:empty{display:none}
#r9 .p-body .total{font:500 28px/1.1 var(--head);letter-spacing:-.015em}
#r9 .p-body .stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:2px 0}
#r9 .p-body .statbox{min-width:0;display:grid;gap:4px;align-content:start}
#r9 .statbox .num{font-size:21px}
#r9 .statbox:nth-child(2){padding-left:16px;border-left:1px solid var(--line)}
#r9 .meter{position:relative;height:5px;overflow:hidden;border-radius:1px;background:#d7eae61c;margin:0}
#r9 .meter>i{height:100%;display:block;background:var(--teal);transition:width 140ms linear}
#r9 .meter.urgent>i{background:var(--accent)}
#r9 .meter.hot>i{background:var(--warn)}
#r9 .stepper{padding:6px;display:flex;align-items:center;justify-content:space-between;gap:14px;
 border-radius:6px;background:#07121aaa;border:1px solid var(--line)}
#r9 .stepper .icon{height:36px;width:42px;border-radius:4px}
#r9 .offer,#r9 .catalog-item,#r9 .toggle,#r9 .trackrow{width:100%;justify-content:flex-start;gap:10px;min-height:45px;
 padding:10px 0;text-align:left;border-top:1px solid var(--line)}
#r9 .offer:first-child,#r9 .catalog-item:first-child,#r9 .toggle:first-child,#r9 .trackrow:first-child{border-top:0}
#r9 .offer{min-height:38px;padding:9px 0}
#r9 .offer .num{font-size:15px;color:var(--accent)}
#r9 .offer:disabled .num{color:var(--quiet)}
#r9 .stack{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
#r9 .stack>.sub{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
#r9 .bank{display:flex;flex-direction:column}
#r9 .bank .offer:last-child{padding-bottom:3px}
#r9 .toggle svg{color:var(--teal)}
#r9 .switch{width:32px;height:19px;background:#3c545e;border-radius:20px;padding:3px;display:block}
#r9 .switch:before{content:"";display:block;width:13px;height:13px;background:#a3bcc7;border-radius:50%}
#r9 .switch.on{background:#7aceab}
#r9 .switch.on:before{margin-left:13px;background:#0a201b}
#r9 .catalog-item{position:relative;min-height:72px;padding:10px 6px 10px 0}
#r9 .catalog-item:hover,#r9 .catalog-item.selected{background:#ffffff08}
#r9 .catalog-item.selected{box-shadow:inset -2px 0 var(--accent)}
#r9 .preview{display:grid;place-items:center;flex:none;width:64px;height:56px;background:#0b141b;border-radius:5px;overflow:hidden}
#r9 .preview img{display:block;width:100%;height:100%;object-fit:contain;max-width:100%;max-height:inherit}
#r9 .catalog-item .preview img{height:56px}
#r9 .preview svg{color:var(--accent)}
#r9 .hero{display:flex;justify-content:center;gap:13px;align-items:center}
#r9 .hero .preview{width:84px;height:78px}
#r9 .hero .preview img{height:78px}
#r9 .price{flex:none;font:500 15px/1.25 var(--head);white-space:nowrap;color:var(--accent)}
#r9 .badges{font-size:12px;line-height:1.4;font-weight:400;display:flex;gap:6px;align-items:center;
 color:var(--muted);flex-wrap:wrap}
#r9 .badges span{display:flex;align-items:center;gap:4px;white-space:nowrap}
#r9 .badges .ok{color:var(--teal)}
#r9 .locked .price{color:var(--muted)}
#r9 .badge{font-size:12px;display:inline-flex;gap:4px;align-items:center;font-weight:600;line-height:1.2}
#r9 .radio{padding:3px;background:#0b141b;border-radius:5px;display:flex;gap:3px}
#r9 .radio button{flex:1;min-height:31px;padding:4px;border-radius:4px;font-size:13px;color:var(--muted)}
#r9 .radio .chosen{background:#223946;color:var(--paper)}
#r9 .pa-bands{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}
#r9 .pa-bands .split{gap:2px;margin-bottom:6px}
#r9 .pa-bands .num{font-size:14px}
#r9 .shorts .pa-detail{font-size:12px;color:var(--accent)}
@media(max-width:1120px){#r9 .shorts .pa-detail span{display:none}}
#r9 .pa-back{justify-content:flex-start;color:var(--accent);font-size:14px;line-height:1.3;text-align:left}
#r9 .pa-layer,#r9 .pa-design,#r9 .pa-zone{border-radius:3px;padding:8px;gap:9px}
#r9 .pa-layer.selected,#r9 .pa-design.selected,#r9 .pa-zone.selected{background:rgb(128 215 220 / .09);box-shadow:inset -2px 0 var(--accent)}
#r9 .pa-led{display:block;width:7px;height:7px;border-radius:50%;background:#586e74}
#r9 .pa-led.lit{background:var(--teal)}
#r9 .pa-level{color:var(--muted);font:500 14px/1 var(--head);min-width:10px}
#r9 .pa-layer .preview{width:50px;height:39px}
#r9 .pa-layer img{height:39px}
#r9 .pa-layer .stack{gap:1px}
#r9 .pa-tower{display:flex;flex-direction:column}
#r9 .pa-design{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:start;padding:12px 8px}
#r9 .pa-design>.sub{grid-column:1/-1}
#r9 .pa-sum{font:500 15px/1.25 var(--head);color:var(--accent);white-space:nowrap}
#r9 .pa-design:disabled .pa-sum{color:var(--muted)}
#r9 .pa-zone .meter{display:block;width:100%;height:4px}
#r9 .pa-trim{display:grid;grid-template-columns:auto minmax(75px,1fr) 45px;align-items:center;gap:12px;padding:5px 0}
#r9 .pa-trim input{width:100%;accent-color:var(--accent);cursor:pointer;min-width:0}
#r9 .pa-trim .num{text-align:right}
#r9 .pa-meta{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;font-weight:400;color:var(--muted)}
#r9 .pa-count{position:absolute;top:-7px;left:-7px;border:1px solid #7cabb2;background:#11212d;color:var(--paper);border-radius:9px;font-size:11px;min-width:17px;height:17px;line-height:15px}
#r9 .mark.listen{border-radius:16px;font-size:13px}
@media(max-height:740px){
 #r9 .p-foot:not(:empty){max-height:45vh;overflow:auto;gap:6px}
 #r9 .pa-layer{padding:5px 8px}
 #r9 .pa-bands{gap:8px}
}
#r9 .note{padding:9px 11px;background:#85d4d50e;border-left:2px solid #85d4d580;font-size:13px;color:#b7dce8}
#r9 .trackrow{overflow-wrap:anywhere}
#r9 .trackrow .sub{font-size:12px}
#r9 .summary{display:grid;place-items:center;position:absolute;inset:0;background:#06090c9e;pointer-events:auto;z-index:10}
#r9 .summary article{padding:26px;max-height:92vh;overflow:auto;width:min(438px,94vw);background:var(--deep);box-shadow:var(--shadow);
 border:1px solid var(--line);border-radius:9px;display:grid;gap:15px}
#r9 .summary .stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:12px 0;border-block:1px solid var(--line)}
#r9 .summary .results{grid-template-columns:.86fr 1.14fr 1fr}
#r9 .summary .statbox{display:grid;align-content:space-between;gap:4px;min-width:0}
#r9 .summary .statbox+.statbox{padding-left:12px;border-left:1px solid var(--line)}
#r9 .summary .statbox .sub{font-size:12px}
#r9 .summary .balance{display:grid;gap:6px}
#r9 .summary .goals{padding:10px 13px;background:#6fbacf0d;border-radius:5px}
#r9 .summary .meter{margin:8px 0}
#r9 .summary .row{padding:3px 0;font-size:13px}
@media(max-height:740px){
 #r9 .summary article{padding:16px 20px;gap:9px;max-height:96vh}
 #r9 .summary .stats{padding:7px 0}
 #r9 .summary .goals{padding:7px 10px}
 #r9 .summary .row{padding:2px 0}
}
#r9 .summary svg{flex:none}
#r9 .summary .choices{margin-top:4px}
@media(max-width:1170px){
 #r9{--desk:339px;--rail:12px}
 #r9 .watch .stat{padding:0 8px}
 #r9 .toolstrip button,#r9 .shorts button{padding:9px}
 #r9 .shorts{gap:0}
 #r9 .preview{width:53px}
}
@media(max-width:1020px),(max-height:690px){
 #r9{--rail:10px;--desk:min(328px,42vw);font-size:13px}
 #r9 .tagline{display:none}
 #r9 .panel .p-head{padding:13px 14px;gap:10px}
 #r9 .p-body section,#r9 .p-foot{padding:13px 14px;gap:9px}
 #r9 .action{font-size:13px;padding:8px 10px;min-height:36px}
 #r9 .sub{font-size:12px}
 #r9 h2{font-size:23px}
 #r9 h3{font-size:16px}
 #r9 .watch .stat{font-size:14px;gap:5px;padding:0 6px}
 #r9 .toolstrip button{flex-direction:column;gap:4px;font-size:11px;padding:6px}
 #r9 .shorts button{padding:6px}
 #r9 .toolstrip button svg{height:16px}
 #r9 .tips,#r9 .toast{bottom:77px}
 #r9 .editbar{padding:4px;gap:2px}
 #r9 .editbar button{font-size:12px;gap:4px;padding:6px 8px}
 #r9 .mark{font-size:12px}
 #r9 .mark.coast{font-size:12px;padding:5px 7px;height:30px}
 #r9 .mark.slot{width:28px;height:28px}
 #r9 .intro{width:41vw}
}
@media(max-width:850px){
 #r9 .shorts{position:absolute;left:10px;bottom:68px;flex-direction:column}
 #r9 .watch .rep,#r9 .watch .load,#r9 .watch .rep+span,#r9 .watch .load+span{display:none}
 #r9 .deck{max-width:40vw}
 #r9 .deck .track{max-width:12vw}
 #r9 .deck>button{padding:0 5px}
 #r9 .tips{font-size:12px;max-width:48%}
 #r9 .mark.tiny span{display:none}
 #r9 .mark.tiny{height:30px;padding:7px}
 #r9 .editbar .text{display:none}
 #r9 .p-body .num{font-size:15px}
 #r9 .price{font-size:13px}
 #r9 .preview{width:44px}
}
@media(max-width:670px){
 #r9{--desk:min(305px,56vw);--rail:7px}
 #r9 .watch .fuel,#r9 .watch .fuel+span,#r9 .watch .time,#r9 .watch .time+span,#r9 .deck .track{display:none}
 #r9 .intro{width:72vw}
 #r9 .panel{top:57px}
 #r9 .toolstrip button{padding:6px}
 #r9 .toolstrip button span{display:none}
 #r9 .tips{display:none}
 #r9 .shorts{bottom:55px}
 #r9 .toolstrip .divider{display:none}
}
/* Measure the free space next to a drawer, including when it changes size. */
@container ravebar (max-width:995px){
 #r9 .toolstrip button{padding:8px;gap:5px;font-size:12px}
 #r9 .shorts button{padding:6px}
}
@container ravebar (max-width:872px){
 #r9 .shorts .pa-detail span{display:none}
}
@container ravebar (max-width:792px){
 #r9 .toolstrip button{flex-direction:column;gap:4px;font-size:11px;padding:6px}
 #r9 .toolstrip button svg{height:16px}
}
@container ravebar (max-width:655px){
 #r9 .toolstrip button{padding:7px}
 #r9 .toolstrip button span{display:none}
}
/* Circus booking board. Uses the existing inspector as its only scroll container. */
#r9 .circus-program{display:grid;gap:14px;min-width:0}
#r9 .circus-program section{min-width:0;margin:0}
#r9 .circus-places{display:grid;gap:6px;margin:8px 0 0}
#r9 .circus-venues,#r9 .circus-pa{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#r9 .circus-pa{grid-template-columns:minmax(26px,.35fr) repeat(2,minmax(0,1fr));align-items:center;padding:4px 5px;
 border:1px solid #9cc8cf30;border-radius:6px;background:#0a1622}
#r9 .circus-pa>span{text-align:center;color:#adccd5;font-size:11px;font-weight:700;letter-spacing:.1em}
#r9 .circus-program .circus-choice{padding:6px 5px;min-height:38px;justify-content:center;width:100%;text-align:center;font-size:12px;line-height:1.15;
 border-radius:5px;border:1px solid #94c7d23c;color:#e1ebed;background:#152731}
#r9 .circus-pa .circus-choice{min-height:32px}
#r9 .circus-program .circus-choice:hover{border-color:#bbf0ef88;background:#1a3540;color:#e8fbfa}
#r9 .circus-program .circus-choice[aria-pressed="true"]{border-color:#84dbd7;background:#92e8df;color:#0b2028;font-weight:750}
#r9 .circus-acts{display:grid;gap:7px;margin:9px 0}
#r9 .circus-program .circus-act{display:grid;grid-template-columns:clamp(44px,19%,74px) minmax(0,1fr) max-content;width:100%;min-height:77px;gap:8px;
 align-items:center;padding:5px 8px 5px 5px;background:linear-gradient(105deg,#142630,#0b1725 69%);border:1px solid #a1c6d237;border-radius:7px}
#r9 .circus-program .circus-act:hover:enabled{border-color:#7edbd498;background:linear-gradient(105deg,#1b3944,#102330 69%);color:#f1fdff}
#r9 .circus-program .circus-act:disabled{color:#d8e0e2;background:#0d1824}
#r9 .circus-portrait{height:68px;position:relative;display:grid;place-items:center;min-width:0;
 background:radial-gradient(ellipse at 50% 60%,color-mix(in srgb,var(--act) 28%,#111b26),#111b26 79%);
 border-radius:4px;border:1px solid color-mix(in srgb,var(--act) 36%,#182732)}
#r9 .circus-portrait svg{width:100%;height:100%;max-height:62px;display:block;filter:drop-shadow(0 1px 2px #0009)}
#r9 .circus-act:disabled .circus-portrait svg{opacity:.73}
#r9 .circus-copy,#r9 .circus-price{display:grid;gap:3px;min-width:0}
#r9 .circus-copy strong{font-size:13px;line-height:1.18;overflow-wrap:anywhere}
#r9 .circus-kind{font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:#98bbc6}
#r9 .circus-details,#r9 .circus-lock,#r9 .circus-price small{font-size:11px;font-weight:500;line-height:1.26;color:#adc2ca}
#r9 .circus-lock{color:#e2b299}
#r9 .circus-price{text-align:right;color:#a9eee3}
#r9 .circus-price .num{font-size:clamp(11px,1.4vw,17px)}
#r9 .circus-act:disabled .circus-price{color:#91a4aa}
#r9 .circus-overlap{font-size:11px;color:#adc2ca}
#r9 .circus-agenda .split{font-size:12px;align-items:baseline;gap:6px}
#r9 .circus-agenda .num{font-size:12px}
@media(prefers-reduced-motion:reduce){#r9 *{transition:none!important}}
`;
  root.PVT_RAVE_THEME=Object.freeze({css,icon,glyphPath,logo,money,dec,kw,time,safe});
})(globalThis);
