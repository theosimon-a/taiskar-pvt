/* Cicatriz venue signature: only authored hardware, with no synthetic clock. */
(function(root){
 'use strict';
 const maps=new Set(['map-scar-rave-oficial-v1','map-scar-recinto-ensaio']);
 const floorKey='pvt_import_83c9c777aaca722ac26ae328615debdbf3fc60af0a417b6bd5793a386e402b0e',stageKey='pvt_stage_scar_cicatriz';
 const upstream=root.PVT_PRESENTATION_SITE;
 const visible=row=>row&&row.hidden!==true&&row.enabled!==false;
 const level=(value,factor)=>Number.isFinite(value)?factor*Math.max(0,Math.min(100,value))/50:0;
 let previousRows,venueStages=new Set();
 function hasVenue(stage){
  if(!maps.has(root.PVT_MAPS?.current?.()?.id))return false;
  const rows=root.PVT_MAPPING?.list?.();
  if(!Array.isArray(rows))return false;
  if(rows!==previousRows){
   previousRows=rows;
   venueStages=new Set();
   if(rows.some(row=>visible(row)&&row.key===floorKey))
    for(const row of rows)if(visible(row)&&row.key===stageKey&&row.stage&&row.stage!=='none')venueStages.add(row.stage);
  }
  return venueStages.has(stage);
 }
 function lighting(stage,native){
  const frame=upstream?.lighting?.(stage,native)||native;
  if(!frame||frame.playing||frame.ready||frame.showControlled||upstream?.active?.()||!hasVenue(stage))return frame;
  const config=root.TAISKAR_PVT_VJ?.effectiveConfig?.(stage);
  if(!config||config.showControlled)return frame;
  const lights=config.extras?.lights?level(config.lightAmount,.86):0;
  const lasers=config.extras?.lasers?level(config.laserAmount,.86):0;
  return {...frame,lights,lasers};
 }
 // Other presentation consumers must stay disabled if no separate production is installed.
 root.PVT_PRESENTATION_SITE=Object.freeze({active:()=>false,current:()=>null,...upstream,lighting});
})(globalThis);
