'use strict';

const id = { type: 'string', pattern: '^[A-Za-z0-9:_-]{1,100}$' };
const code = { type: 'string', pattern: '^[a-f0-9]{64}$' };
const text = { type: 'string', minLength: 1, maxLength: 60, pattern: '^[^\\u0000-\\u001f]+$' };
const number = (minimum, maximum) => ({ type: 'number', minimum, maximum });
const object = (properties = {}, required = Object.keys(properties)) =>
  ({ type: 'object', properties, required, additionalProperties: false });
const xy = { x: number(-2000, 2000), z: number(-2000, 2000) };
const point = object({ ...xy, y: number(-500, 3000) });
const heading = number(-Math.PI * 100, Math.PI * 100);
const target = { sessionId: id, mapId: id };
const mutation = { ...target, revision: id, operationId: id };
const write = (properties = {}, optional = []) =>
  object({ ...mutation, ...properties }, [...Object.keys(mutation), ...Object.keys(properties).filter(k => !optional.includes(k))]);
const choice = (...values) => ({ type: 'string', enum: values });
const patch = {
  x: xy.x, y: point.properties.y, z: xy.z, heading, pitch: heading, roll: heading, scale: number(.02, 200),
  level: number(0, 100), enabled: { type: 'boolean' },
  band: choice('sub', 'mid', 'high', 'both'), stereo: choice('left', 'right', 'mono')
};
const largeRequests = new Set(['pvt_mapping_import', 'pvt_mapping_import_asset']);
const largeLimit = 34 * 1024 * 1024;
const rawTool = 'pvt_mapping_import_raw';
const rawBase64Limit = 4 * Math.ceil(64 * 1024 * 1024 / 3);
const rawLimit = rawBase64Limit + 16384;
const ids = { type: 'array', items: id, minItems: 1, maxItems: 160, uniqueItems: true };
const axes = object({ ...xy, y: point.properties.y });
const selection = { oneOf: [
  object({ scope: choice('ids'), ids }), object({ scope: choice('all', 'clear') }),
  object({ scope: choice('stage_speakers'), stageId: id }), object({ scope: choice('assembly'), objectId: id })
] };
const fields = { ...object({
  ...patch, stage: id, hidden: { type: 'boolean' }, speed: number(0, 100), morph: number(0, 100),
  animation: choice('original', 'off', 'spin', 'float')
}, []), minProperties: 1 };
const transform = { oneOf: [
  object({ patch: fields }), object({ move: axes }),
  object({ rotate: object({ axis: choice('x','y','z'), angle: heading }), pivot: axes }, ['rotate']),
  object({ scale: number(.0001, 10000), pivot: axes }, ['scale'])
] };
const tools = [];
function tool(name, description, inputSchema, readOnlyHint = false) {
  tools.push({ name, description, inputSchema, annotations: { readOnlyHint, openWorldHint: false } });
}
tool('pvt_pair', 'Emit a one-use URL. The operator opens it in the intended ADM tab. Pairing grants all tools for that tab.', object({
  mapId: { ...id, pattern: '^map-[a-z0-9-]{1,60}$' }
}, []));
tool('pvt_disconnect', 'Revoke this MCP connection. Re-pair through the operator to resume.', object());
tool('pvt_session', 'Read the paired ADM tab, active map, bounds and live revision.', object(), true);
tool('pvt_catalog', 'List audited mapping templates and sound system recipes in the paired ADM.', object(target), true);
tool('pvt_state', 'Read live stages and cabinets and compare them to the latest disk save for this map.', object(target), true);
tool('pvt_create_stage', 'Create an empty stage on the active terrain. Changes live state only.', write({ ...xy, name: text, heading }, ['heading']));
tool('pvt_place_pa', 'Prepare assets and place a catalogue sound system atomically on the terrain, linked to an existing stage.', write({
  ...xy, stageId: id, systemId: id, heading, scale: number(.5, 2)
}, ['heading', 'scale']));
tool('pvt_adjust_cabinet', 'Apply position in metres, angles in radians, level in percent, and allowed band/stereo to one cabinet.', write({
  cabinetId: id, patch: { ...object(patch, []), minProperties: 1 }
}));
tool('pvt_undo', 'Undo the most recent MCP authoring edit if UI/domain state has stayed compatible. Does not undo a disk save.', write());
tool('pvt_save_map', 'Explicitly save the current whole ADM map using its standard save path.', write());
tool('pvt_probe_coverage', 'Estimate dry relative coverage by band at an XYZ listening position for the chosen stage. Units are relative gain, not SPL or measured audio.', object({
  ...target, stageId: id, point, boost: number(0, 100)
}, [...Object.keys(target), 'stageId', 'point']), true);

tool('pvt_show_create','Create a new Show Director project for the active map and stage without replacing an existing session.',write({showId:id,name:text,stageId:id}));
tool('pvt_show_edit','Author Show tracks and events, validate, explicitly save, export, or reload a saved Show. JSON fields are domain validated.',write({
  showRevision:number(0,Number.MAX_SAFE_INTEGER),action:choice('load_music','append_music','add_track','add_event','change_event','check','save','export','reload'),
  libraryId:code,trackId:id,eventId:id,at:number(0,14400),domain:choice('vj','lights','cue'),target:id,name:text,json:{type:'string',minLength:2,maxLength:1024*1024}
},['libraryId','trackId','eventId','at','domain','target','name','json']));
tool('pvt_rig_edit','Add or adjust one authored emitter with session and rig revision checks.',write({
 stageId:id,rigRevision:number(0,Number.MAX_SAFE_INTEGER),action:choice('add','update'),kind:choice('light','laser','fog'),lightId:id,json:{type:'string',minLength:2,maxLength:8192},point
},['kind','lightId','json','point']));
tool("pvt_show_state", "Read the Show Director project and media references currently open in the ADM.", object(target), true);
tool("pvt_preview_show", "Preview one point of the open Show, paused by default. Explicit play=true plays a single-clip Show through its normal transport using the specified media. Automatically restores after 60 seconds.", write({
  projectId: id, showRevision: number(0, Number.MAX_SAFE_INTEGER), seconds: number(0, 14400), libraryId: code, play: { type: "boolean" }
}, ["play"]));
tool("pvt_stop_show", "Stop an MCP-owned Show preview and restore the prior transport and overlays.", write({ projectId: id }));
tool("pvt_rig_state", "Read installed luminaires and their current effective settings for a stage.", object({ ...target, stageId: id }), true);
tool("pvt_preview_light", "Temporarily set the dimmer of one installed ordinary light. Restores after the requested interval.", write({
  stageId: id, lightId: id, amount: number(0, 100), seconds: number(1, 30), rigRevision: number(0, Number.MAX_SAFE_INTEGER)
}));
tool("pvt_stop_light", "Clear the MCP-owned dimmer preview and restore the authored fixture.", write());

tool('pvt_camera_state','Read the active map camera profile and Video Maker revision. Changes remain live only until an explicit map save.',object(target),true);
tool('pvt_camera_edit','Create or edit validated camera scenes and trajectory points in memory. Profile revision prevents overwriting UI edits; saving the map is separate.',write({
  cameraRevision:number(0,Number.MAX_SAFE_INTEGER),action:choice('create_scene','update_scene','add_point','update_point','remove_point','remove_scene','select_scene'),
  sceneId:id,pointIndex:number(0,95),json:{type:'string',minLength:2,maxLength:65536}
},['sceneId','pointIndex','json']));
tool('pvt_camera_preview','Start a temporary MCP camera preview or cancel it and restore the prior held pose. No popup or persistence.',write({
  cameraRevision:number(0,Number.MAX_SAFE_INTEGER),action:choice('start','cancel'),sceneId:id
},['sceneId']));

const deckTarget = { stageId: id, deck: choice('a','b') };
const audioWrite = (fields, optional=[]) => write({ ...deckTarget, audioRevision: number(0, Number.MAX_SAFE_INTEGER), ...fields }, optional);
tool('pvt_audio_library', 'List imported music metadata in the paired ADM library.', object(target), true);
tool('pvt_audio_state', 'Read queue, transport, mixer and listening position. Audio revision guards audio writes.', object({ ...target, ...deckTarget }), true);
tool('pvt_audio_queue', 'Add an imported library ID, load a reference paused, or remove a queue index.', audioWrite({
  action: choice('add','load','remove'), libraryId: code, index: number(0,499)
}, ['libraryId','index']));
tool('pvt_audio_transport', 'Play through normal audio activation, pause, or seek a named deck.', audioWrite({
  action: choice('play','pause','seek'), seconds: number(0,14400)
}, ['seconds']));
tool('pvt_audio_mixer', 'Prepare the existing DSP mixer and adjust crossfader or deck EQ, level and filter.', audioWrite({
  cross: number(-1,1), level: number(0,1), sub: number(0,2), mid: number(0,2), high: number(0,2), filter: number(-1,1)
}, ['cross','level','sub','mid','high','filter']));
tool('pvt_audio_listen', 'Set a temporary spatial listener position in metres or release it to normal runtime tracking.', audioWrite({
  point, release: { type:'boolean' }
}, ['point','release']));
tool('pvt_audio_sample', 'Measure current spatial output waveform RMS and peak. Field prediction is separate.', object({ ...target, ...deckTarget }), true);

tool('pvt_mapping_inspect', 'Inspect Mapping objects, selection, and shared undo/redo state. If ids is omitted return the entire scene, including hidden/protected objects.', object({ ...target, ids }, Object.keys(target)), true);
tool('pvt_mapping_select', 'Select editable visible objects by IDs, all, stage speakers, or assembly. Clear selection with scope clear.', write({ selection }));
tool('pvt_mapping_place', 'Place a catalogue or managed custom object on the terrain at X/Z in metres. Prepare the renderer before placement.', write({ ...xy, key: id }));
tool('pvt_mapping_transform', 'Edit objects by explicit IDs or current selection. Patch absolute values or move, rotate or scale about a world-space pivot. Coordinates in metres and angles in radians.', write({ ids, operation: transform }, ['ids']));
tool('pvt_mapping_duplicate', 'Duplicate editable objects as one undo step using the Mapping offset. Defaults to the MCP selection.', write({ ids }, ['ids']));
tool('pvt_mapping_copy', 'Capture editable objects in the session Mapping clipboard. Defaults to the MCP selection.', write({ ids }, ['ids']));
tool('pvt_mapping_paste', 'Paste the session clipboard with the next Mapping X/Z offset. One undo step.', write());
tool('pvt_mapping_history', 'Undo or redo the top action of the shared Mapping history, including human edits. Read current revision first.', write({ direction: choice('undo', 'redo') }));
tool('pvt_mapping_reset', 'Restore the map baseline layout as one undoable Mapping action.', write());
tool('pvt_mapping_export', 'Return a portable PVT_MAPPING/1 JSON profile. Custom templates must already exist in the receiving project catalogue.', object(target), true);
tool('pvt_mapping_import', 'Import PVT_MAPPING/1 JSON using managed catalogue templates. Prepare assets and replace the layout in one undo step.', write({ json: { type: 'string', minLength: 2, maxLength: 2 * 1024 * 1024 } }));
tool('pvt_mapping_import_asset', 'Explicitly register converted PVT_IMPORT/1 JSON in the local Mapping asset library. Supports object, logo, NPC, speaker, stage and system. Placement is separate.', write({ json: { type: 'string', minLength: 2, maxLength: 32 * 1024 * 1024 } }));
tool(rawTool, 'Import one raw asset using filename/base64, or a stage manifest and PNG parts using files. Supply names only. Placement is separate.', write({
  filename: { type: 'string', maxLength: 120, pattern: '^[^\\\\/:\\u0000-\\u001f]+\\.(?:[gG][lL][bB]|[pP][nN][gG]|[jJ][pP][eE]?[gG]|[wW][eE][bB][pP])$' },
  base64: { type: 'string', minLength: 4, maxLength: rawBase64Limit },
  files: { type: 'array', minItems: 2, maxItems: 65, items: object({ filename: { type: 'string', maxLength: 120, pattern: '^[^\\\\/:\\u0000-\\u001f]+\\.(?:[jJ][sS][oO][nN]|[pP][nN][gG])$' }, base64: { type: 'string', minLength: 4, maxLength: rawBase64Limit } }) },
  name: text, type: choice('object', 'speaker', 'stage', 'logo', 'npc'), height: number(.1, 60),
  band: choice('sub', 'mid', 'high', 'both', 'array'), front: choice('+Z', '-Z', '+X', '-X')
}, ['band', 'front', 'filename', 'base64', 'files']));
tool('pvt_mapping_save', 'Explicitly save Mapping in this browser. Use pvt_save_map to persist the whole map on disk.', write());
tool('pvt_mapping_stage', 'Edit the stage marker name, X/Z or heading, or remove a created stage with explicit confirmation. Live only. Removal detaches objects and does not enter the Mapping undo stack.', write({
  stageId: id, action: { oneOf: [
    object({ remove: { type: 'boolean', enum: [true] } }),
    object({ patch: { ...object({ ...xy, name: text, heading }, []), minProperties: 1 } })
  ] }
}));

function validate(schema, value, path = 'arguments') {
  if (schema.enum && !schema.enum.includes(value)) throw Error(path + ' is invalid');
  if (schema.oneOf) {
    for (const variant of schema.oneOf) {
      try { validate(variant, value, path); return; } catch (_) {}
    }
    throw Error(path + ' does not match an allowed operation');
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length < schema.minItems || value.length > schema.maxItems ||
        (schema.uniqueItems && new Set(value).size !== value.length)) throw Error(path + ' has invalid items');
    for (const [index, item] of value.entries()) validate(schema.items, item, path + '[' + index + ']');
    return;
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(path + ' must be an object');
    if (Object.keys(value).length < (schema.minProperties || 0)) throw Error(path + ' is empty');
    for (const name of schema.required) if (!Object.hasOwn(value, name)) throw Error(path + '.' + name + ' is required');
    for (const [name, child] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties, name)) throw Error(path + ' has an unknown field');
      validate(schema.properties[name], child, path + '.' + name);
    }
  } else if (schema.type === 'string') {
    if (typeof value !== 'string' || value.length < (schema.minLength ?? 0) || value.length > (schema.maxLength ?? 100) ||
        (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) ||
        (schema.enum && !schema.enum.includes(value))) throw Error(path + ' is invalid');
  } else if (schema.type === 'number') {
    if (!Number.isFinite(value) || value < schema.minimum || value > schema.maximum) throw Error(path + ' is out of bounds');
  } else if (schema.type === 'boolean' && typeof value !== 'boolean') throw Error(path + ' must be boolean');
}
const lookup = new Map(tools.map(entry => [entry.name, entry]));
const controls = new Set(['pvt_pair', 'pvt_disconnect']);
const isMutation = name => !!lookup.get(name)?.inputSchema.properties.operationId;
const canonical = value => value && typeof value === 'object' && !Array.isArray(value)
  ? JSON.stringify(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
  : JSON.stringify(value);

function failure(code, message, details) {
  return { ok: false, error: { code, message, ...(details ? { details } : {}) } };
}
module.exports = { tools, lookup, controls, isMutation, validate, canonical, failure, object, id, code, largeRequests, largeLimit, rawTool, rawLimit };
