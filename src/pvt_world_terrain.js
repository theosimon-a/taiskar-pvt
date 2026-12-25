/* Render the same baked surface used by the authored height field. */
(function (root) {
  'use strict';
  const world = root.PVT_WORLD_CORE;
  let pending;
  function build() {
    if (!pending) pending = root.fetch(world.mesh).then(response => {
      if (!response.ok) throw Error('Malha do terreno de montagem indisponível.');
      return response.json();
    }).then(model => {
      if (model.key !== world.key || !Array.isArray(model.primitives) || !model.primitives.length) {
        throw Error('Malha do terreno de montagem inválida.');
      }
      return model;
    }).catch(error => { pending = null; throw error; });
    return pending;
  }
  root.PVT_WORLD_TERRAIN = Object.freeze({ key: world.key, build });
})(globalThis);
