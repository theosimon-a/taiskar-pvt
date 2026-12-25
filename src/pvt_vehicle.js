/* SPDX-License-Identifier: MIT · Copyright (c) 2026 Taiskar PVT contributors. */
/* Original PVT vehicle catalog. No previous vehicle mesh, rig or motion is used. */
(function(root){'use strict';
 const model=Object.freeze({id:'PVT_JS01',name:'Jet ski · Obsidiana',family:'Jet skis',key:'pvt_vehicle_jetski',motionKey:'pvt_vehicle_motion',bounds:{min:[-.55,0,-1.65],max:[.55,1.20,1.53]},placement:{scale:1,groundOffset:0,headingOffset:0},states:{'Corrida rápida':['pvt.jetski.fast'],'Corrida':['pvt.jetski.run'],'Início / montar':['pvt.jetski.board'],'Repouso':['pvt.jetski.idle']},clipCount:4,joints:3,seatBone:'pvt.vehicle.saddle',original:true});
 const entry=Object.freeze({id:'pvt-jetski-01',name:'Jet ski · Oacley Black Tech',modelId:model.id,original:true});
 root.PVT_VEHICLE=Object.freeze({id:entry.id,model,boardingDuration:1.2,cameraAnchor:Object.freeze([0,-.06,-.24]),cameraPitch:-.22});
 root.TAISKAR_MOUNT_CATALOG=Object.freeze({entries:[entry],models:[model],get:id=>String(id)===entry.id?entry:null,getModel:id=>id===model.id?model:null});
})(globalThis);
