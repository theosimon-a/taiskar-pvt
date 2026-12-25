/* Empty scene seed. The world layer supplies the authored floor and sky. */
(function (root) {
  'use strict';
  const world = root.PVT_WORLD_CORE;
  root.TAISKAR_PVT_DATA = {
    id: 'pvt', name: root.PVT_MAPS.current().name, size: world.width,
    heightSize: 0, height: '', attributes: '', water: '', waterHeight: 0,
    instances: [], keys: [], minimap: world.minimap, exit: { ...world.spawn },
    spawn: { ...world.spawn }, collision: '', reachableCells: 0,
  };
  root.TAISKAR_PVT_RAVE_DATA = {
    version: 3, keys: [], instances: [], solids: [], poles: [], zones: [],
    pink: [], entranceCorridor: [],
  };
  root.PVT_MAP_STAGE_SEED = [];
})(globalThis);
