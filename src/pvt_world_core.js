/* The clean edition serves a single fixed, authored ground template. */
(function (root) {
  'use strict';
  const world = root.PVT_MAP_TEMPLATES_CATALOG.world(root.PVT_MAPS.current().template);
  if (!world) throw Error('Modelo do terreno de montagem indisponível.');
  root.PVT_WORLD_CORE = world;
})(globalThis);
