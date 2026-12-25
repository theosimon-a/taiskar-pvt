/* Deterministic map authoring; imported by the isolated ADM bench only. */
((root)=>{
  function apply(profile,floor) {
    const rows=profile.added, patches=profile.patches;
    const at=id=>patches['mapping:'+id];
    const main=rows.find(row=>row.key==='pvt_tendas_cripta_eclipse'&&patches[row.id]?.x<-45);
    if(!main)throw Error('Dossel central ausente');
    patches[main.id].heading=.74;
    const farol=rows.find(row=>row.key==='pvt_import_dd961ec1eabc3ace96352568159b92293467540e25b0c4b0757bbda9953de9ff');
    if(farol)Object.assign(patches[farol.id],{x:-88.8,z:52.5,y:floor(-88.8,52.5),heading:-.44});
    for(const id of [22,23,24,25,35,36,37,38]){
      const o=at(id); if(!o)throw Error('PA de referência ausente');
      const z=o.z-5.3;
      Object.assign(o,{y:o.y+floor(o.x,z)-floor(o.x,o.z),z});
    }
    function add(key,x,z,heading,scale){
      const id='mapping:'+ ++profile.serial,y=floor(x,z);
      rows.push({id,key,x,y,z});
      patches[id]={x,y,z,heading,scale};
    }
    for(let i=0;i<24;i++){
      const o=at(45+i), j=i%12, side=i<12?-1:1;
      const x=-59+side*(3.08+2.60*(j%3)+.61*Math.sin(2.7*j+.8*side)),z=15.9+Math.floor(j/3)*4.65+.96*Math.cos(3.61*j+side);
      Object.assign(o,{x,z,y:floor(x,z),heading:Math.PI+.44*Math.sin(1.6*j+side)});
    }
    for(const side of [-1,1])for(let j=0;j<9;j++){
      const x=-59+side*(3.75+2.35*(j%3)+.65*Math.cos(1.6*j+side)),z=18.35+Math.floor(j/3)*4.74+.66*Math.sin(1.9*j+side);
      add('pvt_npc_catalog_'+((j*3+(side===1?5:1))%10),x,z,Math.PI+.82*Math.cos(2.62*j+side),.93+.125*((j+3)%7)/7);
    }
    return profile;
  }
  function views(video,floor,deckBase){
    const pose=(position,target,fov=58)=>{
      const [x,y,z]=target.map((v,i)=>v-position[i]);
      return {time:0,position,yaw:Math.atan2(x,z),pitch:Math.atan2(y,Math.hypot(x,z)),roll:0,fov};
    };
    const view=(id,name,point)=>({id,name,points:[point],transition:'cut',transitionSeconds:0,curve:'linear',loop:false,returnSeconds:2});
    const master=view('scene-cicatriz-master','Cicatriz · eixo da pista',pose([-59,floor(-59,27.1)+1.69,27.1],[-59,6.6,-3],66));
    const booth=view('scene-cicatriz-cabine','Cicatriz · da cabine à pista',pose([-59.5,deckBase+3.27,1.05],[-59,floor(-59,29)+3.1,29],66));
    const lateral=view('scene-cicatriz-lateral','Cicatriz · pista oblíqua',pose([-47.9,floor(-47.9,22)+1.71,22],[-59,5.5,-1],61));
    return {...video,scenes:[master,booth,lateral,...video.scenes],selected:master.id,settings:{...video.settings,showActor:false}};
  }
  const api={apply,views};root.PVT_SCAR_RECINTO_POLISH=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
