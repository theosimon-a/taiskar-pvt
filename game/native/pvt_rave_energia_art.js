
/* Taiskar power desk: native illustrations of the current venue equipment.
 * Shapes and names are a closed catalogue. There are no external assets,
 * IDs, stylesheets, scripts or encoded player-provided strings in the SVG. */
(function (root) {
  'use strict';
  const wrap = body => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 136" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" class="energy-illustration">'+body+'</svg>';
  const paths = (shape, tone, width = 1, alpha = 1) => '<path d="'+shape+'" fill="none" stroke="'+tone+'" stroke-width="'+width+'" opacity="'+alpha+'" stroke-linecap="round" stroke-linejoin="round"/>';
  const surface = (shape, paint, edge = 'none') => '<path d="'+shape+'" fill="'+paint+'" stroke="'+edge+'" stroke-linejoin="round"/>';
  const plate = (x, y, w, h, paint, rx = 0, edge = 'none') => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+paint+'" stroke="'+edge+'"/>';
  const dot = (x, y, r, paint) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+paint+'"/>';
  const shade = (x,y,w,h) => '<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="#050c13" opacity=".65"/>';
  const repeats = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
  const colors = [
    {face:'#bc8735', light:'#d9a455', side:'#6b4925', shade:'#a3682c'},
    {face:'#c1873e', light:'#e1a759', side:'#684a30', shade:'#a67139'},
    {face:'#45657b', light:'#638da3', side:'#314b5d', shade:'#355465'},
    {face:'#487a76', light:'#679b94', side:'#2c5655', shade:'#3c6f68'},
    {face:'#416989',light:'#679cb7',side:'#263e55',shade:'#3f5669'},
    {face:'#596377',light:'#a3b3bf',side:'#314358',shade:'#454f60'}
  ];
  const bolts = (x,y) => dot(x,y,1.2,'#c1c4b2')+dot(x-.28,y,0.44,'#6e7670');
  function stack(x,y) {
    return surface('M'+(x-3)+' '+(y+20)+'V'+(y+3)+'l6 -2v19z','#344450','#71878b')+
      paths('M'+(x-3)+' '+(y+11)+'l6 -2m-6 -2 6 -2','#a3adb0',1.1)+
      surface('M'+(x-8)+' '+(y+2)+'l7 -6 8 3 -4 3 -8 2z','#647985','#2e4450')+
      paths('M'+(x-7)+' '+(y+2)+'l10 -2','#8ba4ad',.9);
  }
  function gauge(x,y) {
    return dot(x,y,3.1,'#819493')+dot(x,y,2.15,'#c4cbba')+
      paths('M'+x+' '+y+'l1.2 -1.3','#303c43',.7);
  }
  function generator(i) {
    if(i>3){
      const engine=n=>generator(n).replace(/^<svg[^>]+>|<\/svg>$/g,'');
      const one=(n,x,y,k)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+engine(n)+'</g>';
      return wrap(i===4?one(3,79,-1,.73)+one(2,2,34,.75):one(1,116,-1,.59)+one(3,55,22,.62)+one(2,-8,46,.66));
    }
    const c=colors[i], t=55-i*3, y2=110;
    return wrap(shade(122,116,104,11)+
      surface('M28 '+(y2-4)+'l40 -12 135 0 9 10 -45 16 -134 -1z','#243541','#527071')+
      surface('M31 110l135 1 45 -14v8l-43 17 -133 -1z','#182530','#344c59')+
      surface('M42 '+t+'l49 -15 106 1 -46 15z',c.light,'#253641')+
      surface('M150 '+(t+1)+'l47 -15v53l-47 16z',c.side,'#26333e')+
      surface('M42 '+t+'h108v'+(y2-t-1)+'H42z',c.face,'#384752')+
      surface('M35 '+(t-2)+'l53 -16h110l-48 16z',c.light,'#293940')+
      surface('M35 '+(t-2)+'h115v6H35z','#435460','#24333f')+
      surface('M150 '+(t-2)+'l48 -16v6l-48 16z','#263845','#20303b')+
      plate(46,t+9,62,y2-t-14,c.shade,2,'#665f50')+
      plate(49,t+12,56,y2-t-20,'#202f32',2,'#383f3e')+
      repeats(10,j=>plate(52,t+15+j*(y2-t-24)/10,50,1.36,j%3===0?'#83908e':'#606f71',.5))+
      plate(111,t+9,34,y2-t-14,'#273740',2,'#70817f')+
      plate(115,t+13,26,11,'#111f26',1,'#455b64')+
      paths('M119 '+(t+20)+'h5l2 -4 3 3h7','#8ad3bc',1.2)+
      gauge(119,t+29)+gauge(128,t+29)+gauge(137,t+29)+
      dot(119,t+38,1.9,'#b46a4f')+dot(125,t+38,1.9,'#82b39b')+dot(131,t+38,1.9,'#516784')+
      paths('M114 '+(t+44)+'h26m-95 1h60m-58 -41h55','#8a9c97',.8,.55)+
      [47,107,113,143].map(x=>bolts(x,t+9)+bolts(x,104)).join('')+
      repeats(9, j=>paths('M'+(157+j*3)+' '+(t+12-j)+'v13','#172c34',1.2,.77))+
      paths('M47 '+(t-4)+'v-4l14 -4v4m46 0v-4l14 -4v4','#354958',3)+
      paths('M48 '+(t-8)+'l13 -3m46 -1 13 -4','#829295',.85)+
      stack(86,t-32)+(i>=2?stack(114,t-35):'')+
      surface('M167 66l15 -5 30 3 -13 6z','#73858a','#3d5662')+
      surface('M166 67l33 3 1 41 -34 -4z','#536d75','#344b56')+
      surface('M199 70l13 -6v39l-12 8z','#2a4456','#3e5664')+
      surface('M171 75l22 2v25l-22 -2z','#203641','#78908f')+
      dot(182,81,2.6,'#91d5b2')+
      repeats(i+2,j=>paths('M175 '+(86+j*3.4)+'l14 1.2','#789397',1.55))+
      paths('M151 99q9 14 16 0','#14242a',2)+
      surface('M22 89q7 -4 14 0v20q-7 5 -14 1z','#536058','#303f43')+
      paths('M23 94q7 3 12 -1m-12 13q7 3 12 -1','#bd873e',1.1));
  }
  function cab(x,y,w,h,c,cones, angle=1) {
    const dx=angle*15;
    return surface('M'+x+' '+y+'l'+dx+' -7h'+w+'l'+(-dx)+' 7z','#45535b','#6b797d')+
      surface('M'+(x+w)+' '+y+'l'+dx+' -7v'+h+'l'+(-dx)+' 7z','#1e2c35','#394b54')+
      plate(x,y,w,h,c,2,'#566369')+plate(x+4,y+5,w-8,h-10,'#15232c',2,'#505b55')+
      cones.map(([cx,cy,r])=>dot(x+cx,y+cy,r,'#5e747d')+dot(x+cx,y+cy,r-2,'#293d48')+
       dot(x+cx,y+cy,r*.42,'#151f29')+paths('M'+(x+cx-r*.52)+' '+(y+cy-r*.4)+'a'+(r*.71)+' '+(r*.65)+' 0 0 1 '+r+' 0','#859595',.85)).join('')+
      paths('M'+(x+2)+' '+(y+h-4)+'h'+(w-4),'#ac8d57',1)
  }
  function boxes(key) {
    if(key==='sub') return wrap(shade(121,117,77,8)+cab(61,54,78,57,'#31444f',[[39,27,20]])+
      cab(109,34,53,42,'#354c58',[[26,21,14]]));
    if(key==='main') return wrap(shade(120,116,67,9)+cab(83,25,63,82,'#364b53',[[31,22,13],[31,55,19]])+
      paths('M114 107v14m-11 2 11 -2 12 2','#80938e',2));
    return wrap(shade(118,113,82,8)+surface('M62 92l15 -31 92 2 15 29 -8 15 -110 1z','#324653','#52656b')+
      surface('M76 65l84 2 18 25 -109 1z','#182b36','#5b7478')+
      surface('M81 70l75 1 8 15h-87z','#291f1e','#81908e')+
      [[91,79,7],[117,79,9],[143,80,8]].map(([x,y,r])=>dot(x,y,r,'#445765')+dot(x,y,r*.52,'#253844')).join('')+
      paths('M68 98h103','#bd934e',1.25));
  }
  function regulator() {
    return wrap(shade(121,111,62,8)+paths('M111 95q-32 15 -41 25m70 -25q35 3 47 20','#465d66',3)+
      surface('M88 32l21 -9 46 0 -18 9z','#619193','#37596b')+
      surface('M139 32l16 -9v75l-16 11z','#254857','#3d6871')+
      plate(88,32,51,77,'#47787f',3,'#709491')+plate(94,42,39,36,'#192f3b',1,'#4c686d')+
      plate(98,46,30,13,'#193b43',1)+paths('M101 53h5l3 -4 4 6 3 -2h8','#8acebc',1.2)+
      repeats(5,i=>paths('M99 '+(61+i*2.8)+'h28','#628581',.9))+
      dot(107,92,4.4,'#2d434c')+dot(107,92,2.9,'#a3c8bc')+dot(123,92,2.3,'#b89455')+
      [92,135].map(x=>bolts(x,36)+bolts(x,104)).join(''));
  }
  function technician(){
    return wrap(shade(118,124,72,8)+
      surface('M145 75l38 -26 18 13 -36 29z','#2d4a55','#446373')+
      surface('M155 75l28 -19 12 8 -28 21z','#102c3a','#61807d')+
      paths('M168 76l7 -5 4 1 6 -7','#94dbba',1.5)+
      surface('M106 65l10 -8h13l17 19 5 16 -13 3 -6 -13 -3 30h-31l-2 -29 -14 19 -10 -6 14 -23z','#344e52','#779293')+
      surface('M90 80l8 -9 6 22 -8 10zm43 -9 9 8 -8 18 -7 -5z','#bb9550','#826641')+
      surface('M100 84h6l-1 27h-6zm30 1h-4l-1 26h5z','#d4b773')+
      paths('M101 103h27m-29 4h30','#b8c5b6',1.5)+
      surface('M108 45l22 1 -2 16 -8 7 -9 -7z','#af8166','#684e46')+
      surface('M103 44q5 -20 27 -12q7 4 9 14 -9 5 -37 3z','#c4a15b','#836f4c')+
      paths('M105 44l29 -2m-13 -11 2 10','#ebcf8c',1.5)+
      surface('M139 86l11 -2 5 5 -6 8 -10 -2z','#b58a68')+
      surface('M78 91l8 5 -3 8 -8 4 -4 -6z','#202e36')+
      plate(52,96,24,17,'#465967',2,'#748887')+
      paths('M58 95v-4h12v4m-17 8h22','#a4ada4',1.2));
  }
  function light(){
    return wrap(shade(120,114,74,9)+
      paths('M60 101V36m120 65V36M58 36h124m-121 0 18 13 15 -13 14 13 14 -13 14 13 14 -13 14 13 14 -13','#627e85',2)+
      surface('M83 61l-16 39 29 0 -3 -39z','#9279c3')+
      surface('M145 62l-11 44 35 0 -13 -44z','#28595d')+
      surface('M86 63l-10 36 23 0 -6 -36z','#595987')+
      paths('M78 108l17 -3m42 1 36 2','#a28bb7',1.2)+
      [[86,'#c39cdd'],[152,'#8cd0c7']].map(([x,c])=>plate(x-10,49,21,15,'#263c4a',4,'#5d7581')+
      dot(x,61,4.9,c)+dot(x,61,2.5,'#e5ebe2')).join(''));
  }
  function fridge(){
    return wrap(shade(122,117,68,9)+surface('M82 22l33 -9 45 1 -22 10z','#719298','#42636c')+
      surface('M138 24l22 -10v88l-22 15z','#294c57','#465f69')+
      plate(82,22,56,95,'#486a73',3,'#80979a')+plate(87,31,45,62,'#27454f',3,'#86a4a2')+
      paths('M88 51h43m-43 20h43m-40 -35 14 51m19 -52 5 23','#6d999e',1,.65)+
      repeats(3,i=>repeats(4,j=>plate(91+j*9,39+i*20,4,10,['#88b4c0','#c1b369','#76a989','#bd8a69'][j],1)))+
      plate(126,46,4,27,'#91a4a3',2)+
      repeats(5,i=>paths('M91 '+(101+2.3*i)+'h37','#233946',1))+
      dot(128,27,2,'#b1d6c6'));
  }
  function media(){
    return wrap(shade(122,115,75,8)+paths('M72 84l-8 24m105 -23 7 23','#708b87',3)+
      surface('M61 36l33 -11 93 8 -10 7z','#486776','#6f898e')+
      surface('M177 40l10 -7v51l-10 10z','#293c4c','#5d7782')+
      plate(61,37,116,57,'#303f4a',4,'#73878f')+plate(68,43,101,43,'#172938',2)+
      paths('M70 66q9 -12 18 0t18 0 18 0 18 0 24 0','#71c1bb',1.5)+
      paths('M70 64q12 13 24 -2t23 1 23 -2 24 3','#aa89c1',1.3,.85)+
      repeats(5,i=>paths('M70 '+(47+8*i)+'h97','#638898',.55,.3))+dot(173,89,1.2,'#8ac5ad'));
  }
  function grid(){
    return wrap(shade(119,113,80,8)+paths('M66 83v27m98 -29v30','#6c837f',4)+
      surface('M60 41l19 -9 100 0 -12 9z','#66848a','#48636b')+
      surface('M167 41l12 -9v49l-12 11z','#294855','#536e77')+
      plate(60,41,107,51,'#45656d',4,'#829696')+plate(66,48,96,37,'#263d49',2)+
      paths('M72 60h83m-83 11h83','#62777c',1)+
      repeats(6,i=>plate(74+i*13,55,7,13,i<2?'#adc5b7':'#526870',1)+
       plate(74+i*13,61,7,4,i<2?'#609586':'#52636a',1))+
      paths('M74 91q2 17 18 19m56 -19q-4 12 16 17','#7c7257',2)+
      dot(153,52,1.8,'#d7b973'));
  }
  function diesel(){
    return wrap(shade(118,115,69,9)+
      surface('M70 49l10 -10 31 -2 17 12 -4 60 -54 1z','#887149','#c2a071')+
      surface('M126 49l12 -7v59l-14 8z','#5f4d37','#978366')+
      paths('M81 40v-9h23v7m-25 24 35 21m-33 14 33 -29','#393d31',3)+
      paths('M87 50h22m-20 51h22','#af9469',1.3)+
      surface('M136 57l9 -7h17l15 9 -6 51h-34z','#4b7182','#82989b')+
      paths('M143 50v-7h17v7m-16 20 19 20m-20 7 19 -25','#2b4755',2)+
      surface('M121 35l8 -8 7 2v5l-10 4z','#b29f79','#77755e'));
  }
  const catalogue = Object.freeze({
    ...Object.fromEntries(colors.map((_,i)=>['gen-'+i,generator(i)])),
    regulator:regulator(), technician:technician(), sub:boxes('sub'),
    main:boxes('main'), monitor:boxes('monitor'), lighting:light(),
    refrigeration:fridge(), screen:media(), infrastructure:grid(), diesel:diesel()
  });
  const alias = Object.freeze({subs:'sub', tops:'main', returns:'monitor', auxiliary:'infrastructure',
    lights:'lighting', cooler:'refrigeration', led:'screen', fuel:'diesel', crew:'technician', base:'infrastructure'});
  const image = key => typeof key==='string'?(Object.hasOwn(catalogue,key)?catalogue[key]:Object.hasOwn(alias,key)?catalogue[alias[key]]:catalogue.infrastructure):catalogue.infrastructure;
  const api = Object.freeze({image,keys:Object.freeze(Object.keys(catalogue))});
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.PVT_RAVE_ENERGIA_ART=api;
})(globalThis);

