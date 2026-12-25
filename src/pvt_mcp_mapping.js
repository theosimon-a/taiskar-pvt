/* Semantic Mapping commands for the live ADM. No file paths or pointer events. */
(function (root) {
  'use strict';

  function create({ mapping, stages, terrain, prepare, permit, fault, pack }) {
    const readNames = new Set(['pvt_mapping_inspect', 'pvt_mapping_export']);
    const names = new Set([...readNames, 'pvt_mapping_select', 'pvt_mapping_place', 'pvt_mapping_transform',
      'pvt_mapping_duplicate', 'pvt_mapping_copy', 'pvt_mapping_paste', 'pvt_mapping_history',
      'pvt_mapping_reset', 'pvt_mapping_import', 'pvt_mapping_import_asset', 'pvt_mapping_import_raw', 'pvt_mapping_save', 'pvt_mapping_stage']);
    const invalid = message => fault('invalid_input', message);
    const vector = ({ x, y, z }) => [x, y, z];
    const knownStage = id => id === 'none' || !!stages.get(id);
    const editable = row => row && !row.meta.locked && !row.hidden;
    function find(id) {
      const row = mapping.authoredGet(id);
      if (!row) invalid('Object not found: ' + id);
      return row;
    }
    function select(connection, selection) {
      const { scope } = selection;
      if (scope === 'clear') return [];
      if (scope === 'ids') return selection.ids;
      if (scope === 'all') return mapping.list().filter(editable).map(o => o.id);
      if (scope === 'stage_speakers') {
        if (!knownStage(selection.stageId)) invalid('Unknown stage.');
        return mapping.speakers(selection.stageId).filter(editable).map(o => o.id);
      }
      const members = mapping.assemblyMembers(selection.objectId).filter(editable);
      if (!members.length) invalid('Select a member of a placed sound system.');
      return members.map(o => o.id);
    }
    function resolve(connection, ids, allowHidden = false) {
      const rows = (ids || connection.mappingSelection || []).map(find);
      if (!rows.length) invalid('Select editable objects or supply IDs.');
      if (rows.some(o => o.meta.locked || (!allowHidden && o.hidden))) invalid('Selection contains a protected or hidden object.');
      return rows.map(o => o.id);
    }
    const selectionOf = connection => (connection.mappingSelection || []).filter(id => editable(mapping.authoredGet(id)));
    function refresh(catalogue) {
      root.PVT_MAPPING_DESK?.refreshFromModel?.(catalogue);
    }
    function parse(json, max, format) {
      if (new TextEncoder().encode(json).byteLength > max) invalid('Mapping import exceeds its byte limit.');
      let data;
      try { data = JSON.parse(json.replace(/^\uFEFF/, '')); }
      catch (_) { invalid('Import must be valid JSON.'); }
      if (data?.format !== format) invalid('Expected ' + format + '.');
      return data;
    }
    async function convertRaw(args) {
      const { filename, base64, name, type, height, band, front } = args;
      if (args.files) {
        const files=args.files;
        if (filename!==undefined || base64!==undefined || type!=='stage' || files.length<2 || files.length>65 ||
            files.filter(f=>/\.json$/i.test(f.filename)).length!==1 ||
            new Set(files.map(f=>f.filename)).size!==files.length) invalid('Invalid stage files.');
        let total=0;
        const decoded=files.map(f=>{
          if (!/^[^\\/:\x00-\x1f]+\.(json|png)$/i.test(f.filename)) invalid('Invalid stage filename.');
          const s=f.base64, pad=s.endsWith('==')?2:s.endsWith('=')?1:0;
          const size=s.length/4*3-pad;
          if(s.length%4 || /[^A-Za-z0-9+/=]/.test(s) || s.slice(0,s.length-pad).includes('=') ||
             root.btoa(root.atob(s.slice(-4)))!==s.slice(-4) || size>(/\.json$/i.test(f.filename)?32:16)*1024*1024 ||
             (total+=size)>64*1024*1024) invalid('Invalid stage file content or size.');
          return new File([Uint8Array.from(root.atob(s),c=>c.charCodeAt(0))],f.filename);
        });
        let manifest;
        try { manifest=JSON.parse(await decoded.find(f=>/\.json$/i.test(f.name)).text()); }
        catch (_) { invalid('Invalid stage manifest.'); }
        if(manifest?.format!=='PVT_STAGE/1' || !Array.isArray(manifest.parts) ||
           new Set(manifest.parts.map(p=>p.file)).size!==decoded.length-1 ||
           decoded.filter(f=>/\.png$/i.test(f.name)).some(f=>!manifest.parts.some(p=>p.file===f.name)))
          invalid('Stage manifest must reference every PNG.');
        return root.PVT_MAPPING_IMPORT.convert(decoded,{name,type,height,band,front:front||'+Z'});
      }
      const glb = /\.glb$/i.test(filename);
      const max = (glb ? 64 : 16) * 1024 * 1024;
      const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
      if (base64.length % 4 || base64.length / 4 * 3 - padding > max) {
        invalid(glb ? 'GLB must be at most 64 MiB.' : 'Image must be at most 16 MiB.');
      }
      if (/[\\/:]/.test(filename) || !/\.(?:glb|png|jpe?g|webp)$/i.test(filename)) invalid('Supply a supported filename without a path.');
      if (type === 'speaker' && !band) invalid('Specify the acoustic band for the speaker.');
      let bytes;
      if (typeof Uint8Array.fromBase64 === 'function') {
        if (/\s/.test(base64)) invalid('Supply standard base64 without whitespace.');
        bytes = Uint8Array.fromBase64(base64, { lastChunkHandling: 'strict' });
      } else {
        if (/[^A-Za-z0-9+/]/.test(base64.slice(0, base64.length - padding))) invalid('Invalid base64.');
        bytes = Uint8Array.from(root.atob(base64), character => character.charCodeAt(0));
      }
      return root.PVT_MAPPING_IMPORT.convert([new File([bytes], filename)], { name, type, height, band, front: front || '+Z' });
    }
    async function prepared(connection, job, keys) {
      if (keys.length && !await prepare([...new Set(keys)])) fault('asset_preparation_failed', 'The renderer could not prepare the Mapping assets.');
      await permit(connection, job);
    }
    function inspect(connection, ids) {
      return { selection: selectionOf(connection), history: mapping.stats(),
        objects: (ids ? ids.map(find) : mapping.list()).map(o => pack(mapping.authoredGet(o.id))) };
    }
    function exportProfile() {
      const profile = mapping.exportProfile();
      profile.added = profile.added.map(({ id, key, x, y, z, assembly }) => ({
        id, key, x, y, z, ...(assembly ? { assembly } : {})
      }));
      return { profile, json: JSON.stringify(profile) };
    }

    async function execute(connection, job) {
      const { name, args } = job;
      if (name === 'pvt_mapping_inspect') return { value: inspect(connection, args.ids) };
      if (name === 'pvt_mapping_export') return { value: exportProfile() };
      if (name === 'pvt_mapping_select') {
        const ids = select(connection, args.selection);
        connection.mappingSelection = ids.length ? resolve(connection, ids) : [];
        return { value: { selection: connection.mappingSelection } };
      }
      if (name === 'pvt_mapping_copy') {
        connection.mappingClipboard = mapping.copyRows(resolve(connection, args.ids));
        connection.mappingPasteCount = 0;
        return { value: { copied: connection.mappingClipboard.map(o => o.id) } };
      }
      if (name === 'pvt_mapping_save') {
        mapping.save();
        refresh();
        return { value: { browserSaved: true } };
      }
      if (name === 'pvt_mapping_stage') {
        if (!stages.get(args.stageId)) invalid('Unknown stage.');
        const patch = args.action.patch;
        if (patch?.name !== undefined && !patch.name.trim()) invalid('Stage name is empty.');
        if (args.action.remove) {
          if (stages.get(args.stageId).builtin) invalid('Built-in stage is protected.');
          stages.removeLive(args.stageId);
        } else stages.updateLive(args.stageId, patch);
        refresh();
        return { value: { stage: stages.get(args.stageId) || null, removed: !!args.action.remove } };
      }
      if (name === 'pvt_mapping_import_asset' || name === 'pvt_mapping_import_raw') {
        let converted;
        try {
          converted = name === 'pvt_mapping_import_raw' ? await convertRaw(args)
            : root.PVT_IMPORT_CODEC.validate(parse(args.json, root.PVT_IMPORT_CODEC.MAX, 'PVT_IMPORT/1'));
        } catch (error) { invalid(error.message); }
        await permit(connection, job);
        let asset;
        try { asset = await root.PVT_ASSET_LIBRARY.importData(converted); }
        catch (error) { invalid(error.message); }
        refresh(true);
        return { value: { id: asset.id, type: asset.type, key: asset.spec.key, systemId: asset.recipe?.id,
          duplicate: !!asset.duplicate, librarySaved: true } };
      }

      let rows;
      let value;
      let record = true;
      const before = mapping.historyVersion();
      try {
        if (name === 'pvt_mapping_place') {
          if (!mapping.catalog().some(o => o.key === args.key)) invalid('Unknown catalogue key.');
          const point = terrain(args.x, args.z);
          await prepared(connection, job, [args.key]);
          rows = [mapping.add(args.key, point)];
        } else if (name === 'pvt_mapping_transform') {
          const op = args.operation;
          if (op.patch?.stage !== undefined && !knownStage(op.patch.stage)) invalid('Unknown stage.');
          const ids = resolve(connection, args.ids, op.patch?.hidden === false);
          const request = { ...op };
          if (request.move) request.move = vector(request.move);
          if (request.pivot) request.pivot = vector(request.pivot);
          rows = mapping.group(ids, request, true, ids.map(find));
        } else if (name === 'pvt_mapping_duplicate') {
          rows = mapping.duplicateMany(resolve(connection, args.ids));
        } else if (name === 'pvt_mapping_paste') {
          const count = (connection.mappingPasteCount || 0) + 1;
          rows = mapping.pasteRows(connection.mappingClipboard || [], count * 2);
          connection.mappingPasteCount = count;
        } else if (name === 'pvt_mapping_history') {
          if (!mapping[args.direction]()) fault('nothing_to_' + args.direction, 'No Mapping action to ' + args.direction + '.');
          record = false;
        } else if (name === 'pvt_mapping_reset') {
          mapping.reset();
          connection.mappingSelection = [];
        } else if (name === 'pvt_mapping_import') {
          const profile = parse(args.json, 2 * 1024 * 1024, 'PVT_MAPPING/1');
          const checked = mapping.validateProfile(profile);
          await prepared(connection, job, checked.added.map(o => o.key));
          mapping.importProfile(profile);
          connection.mappingSelection = [];
        }
      } catch (error) {
        if (error.bridgeCode) throw error;
        invalid(error.message);
      }
      if (rows) {
        connection.mappingSelection = rows.filter(editable).map(o => o.id);
        value = { objects: rows.map(o => pack(mapping.authoredGet(o.id))) };
      }
      const history = mapping.stats();
      refresh();
      return { value: { ...value, selection: selectionOf(connection), history },
        record: record && before !== mapping.historyVersion() };
    }

    return { names, readNames, execute };
  }

  root.PVT_MCP_MAPPING = Object.freeze({ create });
})(globalThis);
