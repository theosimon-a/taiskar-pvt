/* Shared map identity for the clean development server and renderer. */
(function (root) {
  'use strict';
  const template = 'bosque-aurora';
  const initial = Object.freeze({ id: 'map-inicio', name: 'Terreno de montagem', template });
  const mapIdPattern = /^map-[a-z0-9-]{1,60}$/;
  const validMeta = value => !!value && mapIdPattern.test(value.id) &&
    typeof value.name === 'string' && !!value.name.trim() && value.name.length <= 60 &&
    value.template === template;
  const config = Object.freeze({ initial, template, mapIdPattern, validMeta,
    project: 'taiskar-pvt-clean-development-v1', port: 8781 });
  root.PVT_DEVELOPMENT = config;
  if (typeof module !== 'undefined') module.exports = config;
})(globalThis);
