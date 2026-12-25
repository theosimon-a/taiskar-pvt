/* Opt-in bridge for the live ADM. All authoring uses the original domain registries. */
(function (root) {
  'use strict';

  const endpoint = '/__pvt/mcp/v1/';
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ok = value => ({ ok: true, ...value });
  function fault(code, message, details) {
    throw Object.assign(new Error(message), { bridgeCode: code, details });
  }

  // Transaction count belongs to the live legacy MCP runtime, not to the panel.
  const legacyAudioOperations = new Map();
  function legacyAudioBusy(id) { return (legacyAudioOperations.get(id) || 0) > 0; }
  function startLegacyAudio(id) {
    legacyAudioOperations.set(id, (legacyAudioOperations.get(id) || 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const rest = (legacyAudioOperations.get(id) || 1) - 1;
      if (rest) legacyAudioOperations.set(id, rest); else legacyAudioOperations.delete(id);
    };
  }

  function install({ floor, prepare }) {
    if (root.location.pathname !== '/adm.html') return;
    const maps = root.PVT_MAPS;
    const stages = root.PVT_STAGES;
    const mapping = root.PVT_MAPPING;
    const systems = root.PVT_SOUND_SYSTEMS;
    const journal = [];
    let active = null;
    let claimVersion = 0;

    const revision = () => stages.version() + '-' + mapping.effectiveVersion();
    const cabinet = row => {
      const fields = ['id', 'key', 'assembly', 'stage', 'x', 'y', 'z', 'heading', 'pitch', 'roll',
        'scale', 'band', 'stereo', 'level', 'enabled', 'hidden', 'animation', 'speed', 'morph'];
      return { ...Object.fromEntries(fields.filter(key => row[key] !== undefined).map(key => [key, row[key]])),
        name: row.customName || mapping.name(row.key), kind: row.meta.kind, protected: row.meta.locked,
        category: row.meta.category, npc: row.meta.npc, canMorph: row.meta.morph, stageBindable: row.meta.stageBindable };
    };
    const identity = connection => ({
      contract: 'PVT_ADM_MCP/1', sessionId: connection.sessionId, map: maps.current(), revision: revision(),
      horizontalLimitMetres: maps.limit(), mappingTransactionOpen: mapping.inTransaction()
    });

    function guard(connection, wanted) {
      if (active !== connection) fault('session_closed', 'The ADM connection closed before the edit.');
      if (revision() !== wanted) fault('revision_conflict', 'Live ADM state changed. Read current state before retrying.', { revision: revision() });
      if (mapping.inTransaction()) fault('transaction_active', 'Finish editing the Mapping control before applying an MCP edit.');
    }
    function stage(id) {
      const value = stages.get(id);
      if (!value) fault('invalid_input', 'Stage does not exist in the active map.');
      return value;
    }
    function terrain(x, z) {
      if (Math.abs(x) > maps.limit() || Math.abs(z) > maps.limit()) fault('invalid_input', 'Coordinates outside the active map.');
      const y = floor(x, z);
      if (!Number.isFinite(y)) fault('runtime_failure', 'Terrain is unavailable at those coordinates.');
      return { x, y, z };
    }
    async function fetchSaved() {
      const response = await root.fetch('/__pvt/maps/' + encodeURIComponent(maps.current().id), {
        cache: 'no-store', signal: AbortSignal.timeout(5000)
      });
      if (response.status === 404) return null;
      if (!response.ok) fault('saved_state_unavailable', 'The saved map returned HTTP ' + response.status + '.');
      const saved = await response.json();
      return {
        updatedAt: saved.updatedAt || null,
        stages: JSON.parse(saved.storage['pvt-stages-v1'] || '{"format":"PVT_STAGES/1","stages":[],"deleted":[]}'),
        mapping: JSON.parse(saved.storage['pvt-mapping-v1'] || '{"format":"PVT_MAPPING/1","patches":{},"added":[],"serial":0}')
      };
    }

    function remember(args, stageId) {
      journal.push({ before: args.revision, after: revision(), operationId: args.operationId, stageId });
      if (journal.length > 100) journal.shift();
    }
    async function permit(connection, job) {
      const result = await post('permit', { id: job.id }, connection.tab);
      if (!result.ok) fault('session_closed', 'The ADM pairing closed before the edit.');
      guard(connection, job.args.revision);
    }
    const mappingTools = root.PVT_MCP_MAPPING.create({ mapping, stages, terrain, prepare, permit, fault, pack: cabinet });

    function show() {
      const director = root.PVT_SHOW_DIRECTOR?.peek?.();
      if (!director) fault('show_not_open', 'Open a project in Show Director first.');
      return director;
    }
    function stopLight(connection) {
      if (!connection.light) return false;
      clearTimeout(connection.light.timer);
      root.PVT_SHOW_RIG.clearOverlay(connection.light.token);
      connection.light = null;
      return true;
    }
    async function stopShow(connection, projectId) {
      const preview = connection.preview;
      if (!preview || (projectId && projectId !== preview.projectId)) return false;
      const state = preview.director.state();
      clearTimeout(preview.timer);
      preview.unsubscribe?.();
      if (state.projectId !== preview.projectId || state.revision !== preview.showRevision) {
        connection.preview = null;
        return false;
      }
      if (state.mode !== 'edit' || state.busy) {
        const stopped = await preview.director.stop();
        if (stopped.mode !== 'edit' || stopped.busy) fault('runtime_failure', 'Show Director did not confirm restoration.');
      }
      connection.preview = null;
      return true;
    }
    function release(connection) {
      if (connection?.ownsListener) root.TAISKAR_PVT_AUDIO?.listenerPosition(null);
      if (!connection) return;
      stopLight(connection);
      stopCameraPreview(connection);
      void stopShow(connection).catch(error => console.warn('PVT MCP: ' + error.message));
    }
    function cameraMaker(){const maker=root.PVT_VIDEO_DESK;if(!maker?.cameraProfile||!maker?.replaceCameraProfile)fault('camera_unavailable','Video Maker camera controls are unavailable.');return maker;}
    function stopCameraPreview(connection){if(!connection?.cameraPreview)return false;clearTimeout(connection.cameraPreview.timer);connection.cameraPreview=null;return cameraMaker().cancelCameraPreview();}
    function cameraJson(value){let parsed;try{parsed=JSON.parse(value);}catch(_){fault('invalid_input','Camera JSON is invalid.');}if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))fault('invalid_input','Camera JSON must be an object.');return parsed;}
    function editCamera(args,maker){if(args.cameraRevision!==maker.cameraRevision())fault('revision_conflict','Camera profile changed. Read camera state before editing.',{cameraRevision:maker.cameraRevision()});if(active&&active.cameraPreview)fault('busy','Cancel camera preview before editing.');const C=root.PVT_VIDEO_CORE,profile=maker.cameraProfile(),sceneIndex=profile.scenes.findIndex(row=>row.id===args.sceneId),patch=args.json?cameraJson(args.json):null;
      if(args.action==='create_scene'){const scene=C.scene(patch);if(profile.scenes.length>=C.MAX_SCENES)fault('invalid_input','Camera scene limit reached.');if(profile.scenes.some(row=>row.id===scene.id))fault('invalid_input','Camera scene ID already exists.');profile.scenes.push(scene);profile.selected=scene.id;}
      else if(args.action==='update_scene'){if(sceneIndex<0)fault('invalid_input','Camera scene does not exist.');profile.scenes[sceneIndex]=C.scene({...profile.scenes[sceneIndex],...patch,id:args.sceneId});}
      else if(args.action==='add_point'){if(sceneIndex<0)fault('invalid_input','Camera scene does not exist.');const scene=profile.scenes[sceneIndex];if(scene.points.length>=C.MAX_POINTS)fault('invalid_input','Camera trajectory point limit reached.');scene.points.push(patch);profile.scenes[sceneIndex]=C.scene(scene);}
      else if(args.action==='update_point'){if(sceneIndex<0||args.pointIndex>=profile.scenes[sceneIndex].points.length)fault('invalid_input','Camera point does not exist.');const scene=profile.scenes[sceneIndex];scene.points[args.pointIndex]={...scene.points[args.pointIndex],...patch};profile.scenes[sceneIndex]=C.scene(scene);}
      else if(args.action==='remove_point'){if(sceneIndex<0||args.pointIndex>=profile.scenes[sceneIndex].points.length)fault('invalid_input','Camera point does not exist.');const scene=profile.scenes[sceneIndex];if(scene.points.length===1)fault('invalid_input','A camera scene must keep at least one point.');const shift=args.pointIndex===0?scene.points[1].time:0;scene.points.splice(args.pointIndex,1);if(shift)for(const point of scene.points)point.time-=shift;profile.scenes[sceneIndex]=C.scene(scene);}
      else if(args.action==='remove_scene'){if(sceneIndex<0)fault('invalid_input','Camera scene does not exist.');profile.scenes.splice(sceneIndex,1);if(profile.selected===args.sceneId)profile.selected=profile.scenes.at(-1)?.id||null;}
      else if(args.action==='select_scene'){if(sceneIndex<0)fault('invalid_input','Camera scene does not exist.');profile.selected=args.sceneId;}
      return maker.replaceCameraProfile(profile,args.cameraRevision);
    }

    async function execute(connection, job) {
      const { name, args } = job;
      let finishLegacyAudio;
      try {
        if (name === 'pvt_session') return ok(identity(connection));
        if (args.sessionId !== connection.sessionId || args.mapId !== maps.current().id) {
          fault('wrong_session', 'This request does not target the paired ADM tab and map.');
        }
        if(name==='pvt_camera_state'){const maker=cameraMaker(),state=maker.state();return ok({...identity(connection),cameraRevision:maker.cameraRevision(),previewActive:!!connection.cameraPreview,profile:maker.cameraProfile(),engine:state.engine,enabled:state.enabled,recording:state.recording});}
        if(name==='pvt_camera_edit'){
          guard(connection,args.revision);const maker=cameraMaker();const result=editCamera(args,maker);
          return ok({...identity(connection),cameraRevision:result.revision,profile:result.profile,changed:true});
        }
        if(name==='pvt_camera_preview'){
          const maker=cameraMaker();if(args.action==='cancel'){
            if(!connection.cameraPreview)fault('preview_not_owned','No MCP-owned camera preview is active.');
            stopCameraPreview(connection);return ok({...identity(connection),cameraRevision:maker.cameraRevision(),restored:true,engine:maker.state().engine});
          }
          guard(connection,args.revision);if(args.cameraRevision!==maker.cameraRevision())fault('revision_conflict','Camera profile changed. Read camera state before preview.');
          const result=maker.beginCameraPreview(args.sceneId);connection.cameraPreview={sceneId:args.sceneId,timer:setTimeout(()=>stopCameraPreview(connection),30000)};
          return ok({...identity(connection),cameraRevision:maker.cameraRevision(),preview:true,expiresInSeconds:30,...result});
        }
        if (name.startsWith('pvt_audio_')) {
          const audio=root.TAISKAR_PVT_AUDIO, mixer=root.PVT_DJ_MIXER;
          if(name==='pvt_audio_library') return ok({tracks:await root.PVT_MUSIC_LIBRARY.list()});
          const {stageId,deck}=args;
          const nextActive=()=>root.PVT_MIX_NEXT_PROMOTION?.active(stageId)===true;
          if(nextActive()) fault('busy','The ADM mixer owns this stage; MCP simple player controls are inactive.');
          if(root.document?.body?.dataset.mixEngine==='single'&&(name==='pvt_audio_mixer'||deck==='b')) fault('unsupported','The retired mixer is disabled in ADM; use MIX in the interface.');
          // The normal MIX entry checks this same station lock before changing the graph.
          if(name==='pvt_audio_queue'||name==='pvt_audio_transport'||name==='pvt_audio_mixer') finishLegacyAudio=startLegacyAudio(stageId);
          const controller=audio?.audioDeck(stageId,deck);
          if(!controller) fault('invalid_input','Deck unavailable. Prepare the mixer for deck B.');
          const mixerState=()=>mixer?.snapshot(stageId)||null;
          const view=()=>({stageId,deck,queue:controller.snapshot().queue,
            transport:audio.transport(stageId,deck).snapshot(),mixer:mixerState()?{
              enabled:mixer.enabled(stageId),cross:mixerState().cross,settings:mixerState().settings}:null,
            listener:audio.audioListener()});
          const fingerprint=()=>{const v=view();delete v.transport.time;delete v.transport.seeking;return JSON.stringify(v);};
          const version=()=>{const f=fingerprint();if(connection.audioFingerprint!==f){connection.audioFingerprint=f;connection.audioRevision=(connection.audioRevision||0)+1;}return connection.audioRevision;};
          if(name==='pvt_audio_state') return ok({...view(),audioRevision:version()});
          if(name==='pvt_audio_sample') return ok({signal:audio.audioSample(),context:audio.snapshot()?.boost?.context||'unknown',prediction:audio.audioField(stageId,audio.audioListener())});
          guard(connection,args.revision);
          if(args.audioRevision!==version()) fault('revision_conflict','Audio state changed. Read audio state again.');
          await permit(connection,job);
          if(args.audioRevision!==version()) fault('revision_conflict','Audio state changed before edit.');
          let result;
          if(name==='pvt_audio_queue'){
            if(args.action==='remove'){
              if(!Number.isInteger(args.index)||args.index>=controller.snapshot().count) fault('invalid_input','Queue index unavailable.');
              result=await controller.remove(args.index);
            }else{
              if(!args.libraryId) fault('invalid_input','Library ID required.');
              if(args.action==='load') result=await audio.transport(stageId,deck).loadReferenced(args.libraryId,{autoplay:false,analysisMode:'lite'});
              else {
                const records=await root.PVT_MUSIC_LIBRARY.list(),record=records.find(r=>r.id===args.libraryId);
                if(!record) fault('invalid_input','Unknown library ID.');
                guard(connection,args.revision);
                if(nextActive()) fault('busy','Mixer Next took this stage before the edit.');
                if(root.TAISKAR_PVT_AUDIO!==audio||audio.audioDeck(stageId,deck)!==controller||args.audioRevision!==version())
                  fault('revision_conflict','Audio state changed while loading the library.');
                result=await controller.add([root.PVT_MUSIC_LIBRARY.file(record)],{autoplay:false});
              }
            }
          }else if(name==='pvt_audio_transport'){
            if(args.action==='play') result=await controller.play();
            else if(args.action==='pause'){controller.pause();result=true;}
            else {if(args.seconds===undefined) fault('invalid_input','Seconds required.');result=controller.seek(args.seconds);}
          }else if(name==='pvt_audio_mixer'){
            if(!mixer.enabled(stageId)) audio.prepareMixer(stageId);
            const patch={...args,deck:deck==='a'?0:1};
            for(const key of ['stageId','sessionId','mapId','revision','operationId','audioRevision']) delete patch[key];
            result=mixer.configure(stageId,patch);
          }else if(name==='pvt_audio_listen'){
            if(args.release===true&&!args.point){audio.listenerPosition(null);connection.ownsListener=false;}
            else if(args.point&&args.release===undefined){terrain(args.point.x,args.point.z);if(args.point.y>maps.maxY()) fault('invalid_input','Listener outside map height.');audio.listenerPosition(args.point);connection.ownsListener=true;}
            else fault('invalid_input','Supply a point or release.');
            result=audio.audioListener();
          }else fault('unknown_tool','Unknown audio operation.');
          return ok({result,...view(),audioRevision:version()});
        }
        if (name === 'pvt_catalog') return ok({
          ...identity(connection),
          objects: mapping.catalog().map(row => ({ ...row, ...(root.PVT_ASSET_LIBRARY.get(row.key) ? { imported: true } : {}) })),
          systems: systems.entries.map(({ id, name, family, speakers, objects, bands, dimensions, description }) => ({ id, name, family, speakers, objects, bands, dimensions, description })), 
          budget: mapping.budget()
        });
        if (mappingTools.names.has(name)) {
          if (!mappingTools.readNames.has(name)) {
            guard(connection, args.revision);
            const showState = root.PVT_SHOW_DIRECTOR?.peek?.()?.state();
            if (connection.preview || (showState && (showState.busy || !['edit', 'error'].includes(showState.mode)))) {
              fault('busy', 'Stop Show Director before editing Mapping.');
            }
          }
          const result = await mappingTools.execute(connection, job);
          if (result.record) remember(args);
          return ok({ ...identity(connection), ...result.value });
        }
        if (name === 'pvt_state') {
          const saved = await fetchSaved();
          return ok({
            ...identity(connection), stages: stages.list(), objects: mapping.list().map(cabinet),
            disk: saved ? {
              exists: true, updatedAt: saved.updatedAt, stageIds: saved.stages.stages.map(row => row.id),
              placedIds: saved.mapping.added.map(row => row.id),
              authoringMatchesLive: equal(saved.stages, stages.exportProfile()) && equal(saved.mapping, mapping.exportProfile())
            } : { exists: false }
          });
        }
        if (name === 'pvt_probe_coverage') {
          const station = stage(args.stageId);
          terrain(args.point.x, args.point.z);
          if (args.point.y > maps.maxY()) fault('invalid_input', 'Listener is outside the map height.');
          const { gain, bands, terrainPending } = root.PVT_MAPPING_AUDIO.probe(station, args.point, args.boost ?? 0, stages.playing());
          return ok({ ...identity(connection), gain, bands, terrainPending: !!terrainPending,
            units: 'relative dry gain (model estimate)', stageId: station.id, listener: args.point });
        }

        if(name==='pvt_show_create'){
          guard(connection,args.revision);
          if(root.PVT_SHOW_DIRECTOR?.peek()) fault('busy','A Show session is already open.');
          stage(args.stageId);
          const project=root.PVT_SHOW_PROJECT.create({id:args.showId,name:args.name,map:maps.current().id,stage:args.stageId,deck:'a'});
          const director=root.PVT_SHOW_DIRECTOR.get({project});
          connection.showRevision=director.state().revision;
          return ok({...identity(connection),show:director.state(),project:director.project()});
        }
        if(name==='pvt_show_edit'){
          guard(connection,args.revision);
          const director=show(),state=director.state();
          if(state.revision!==args.showRevision)fault('revision_conflict','Show revision changed.',{show:state});
          let result;
          if(args.action==='load_music')result=await director.loadMusic(args.libraryId,{analysisMode:'lite'});
          else if(args.action==='append_music')result=await director.appendCurrentMusic();
          else if(args.action==='add_track')result=await director.addTrack({name:args.name,domain:args.domain,target:args.target});
          else if(args.action==='add_event'){
            const track=director.project().tracks.find(t=>t.id===args.trackId);if(!track)fault('invalid_input','Unknown Show track.');
            const at=args.at??0;if(at>director.project().duration)fault('invalid_input','Cue time exceeds Show duration.');
            result=await director.addEvent(args.trackId,at);
          }else if(args.action==='change_event'){
            let patch;try{patch=JSON.parse(args.json);}catch(_){fault('invalid_input','Event patch must be JSON.');}
            if(!patch||typeof patch!=='object'||Array.isArray(patch))fault('invalid_input','Event patch must be an object.');
            result=await director.changeEvent(args.eventId,patch);
          }else if(args.action==='check')result=await director.check();
          else if(args.action==='save')result=await director.save();
          else if(args.action==='export')result=director.exportText();
          else if(args.action==='reload')result=await director.load(director.project().id);
          else fault('invalid_input','Unknown Show edit.');
          connection.showRevision=director.state().revision;
          return ok({...identity(connection),result,show:director.state(),project:director.project(),saved:director.savedProjects()});
        }
        if(name==='pvt_rig_edit'){
          guard(connection,args.revision);stage(args.stageId);
          const rig=root.PVT_SHOW_RIG;if(rig.version()!==args.rigRevision)fault('revision_conflict','Lighting rig changed.',{rigRevision:rig.version()});
          let result;
          if(args.action==='add')result=rig.add(args.stageId,args.kind,args.point);
          else {let patch;try{patch=JSON.parse(args.json);}catch(_){fault('invalid_input','Rig patch must be JSON.');}
            if(!patch||typeof patch!=='object'||Array.isArray(patch))fault('invalid_input','Rig patch must be an object.');
            result=rig.update(args.stageId,args.lightId,patch);}
          return ok({...identity(connection),result,rigRevision:rig.version(),authored:rig.authoredList(args.stageId),effective:rig.list(args.stageId)});
        }
        if (name === 'pvt_show_state') {
          const director = show();
          const project = director.project();
          const transport = root.TAISKAR_PVT_AUDIO?.transport(project.transport.stage, project.transport.deck)?.snapshot() || null;
          const lastCue = connection.preview?.lastCue || null;
          return ok({ ...identity(connection), show: director.state(), transport, lastCue,
            music: project.music, project, cuePoints: project.events.filter(row => row.kind === 'pulse'),
            vj:root.TAISKAR_PVT_VJ?.effectiveConfig?.(project.transport.stage),
            rig:{authored:root.PVT_SHOW_RIG.authoredList(project.transport.stage),effective:root.PVT_SHOW_RIG.list(project.transport.stage)} });
        }
        const rig = root.PVT_SHOW_RIG;
        if (name === 'pvt_rig_state') {
          stage(args.stageId);
          return ok({ ...identity(connection), stageId: args.stageId, rigRevision: rig.version(),
            authored: rig.authoredList(args.stageId), effective: rig.list(args.stageId) });
        }

        if (name === 'pvt_stop_show') {
          if (!await stopShow(connection, args.projectId)) fault('preview_not_owned', 'No matching MCP-owned Show preview.');
          return ok({ ...identity(connection), restored: true });
        }
        if (name === 'pvt_stop_light') {
          if (!stopLight(connection)) fault('preview_not_owned', 'No MCP-owned dimmer preview.');
          return ok({ ...identity(connection), restored: true });
        }
        guard(connection, args.revision);
        if (name === 'pvt_preview_light') {
          stage(args.stageId);
          if (rig.version() !== args.rigRevision) fault('revision_conflict', 'The lighting rig changed.', { rigRevision: rig.version() });
          const rows = rig.authoredList(args.stageId);
          const picked = rows.find(row => row.id === args.lightId && row.kind === 'light');
          if (!picked) fault('invalid_input', 'Select a regular installed light on this stage.');
          if (connection.light || connection.preview || !equal(rows, rig.list(args.stageId))) {
            fault('busy', 'Stop active previews before starting a dimmer preview.');
          }
          picked.amount = args.amount;
          const token = Symbol('pvt-mcp-light');
          rig.setOverlay(token, args.stageId, rows);
          const timer = setTimeout(() => stopLight(connection), args.seconds * 1000);
          connection.light = { token, timer };
          const effective = rig.list(args.stageId).find(row => row.id === args.lightId);
          return ok({ ...identity(connection), rigRevision: rig.version(), effective, expiresInSeconds: args.seconds });
        }
        if (name === 'pvt_preview_show') {
          const director = show();
          const state = director.state();
          if (state.projectId !== args.projectId || state.revision !== args.showRevision) {
            fault('revision_conflict', 'The Show project or its revision changed.', { show: state });
          }
          if (connection.preview || connection.light || state.busy || state.mode !== 'edit') {
            fault('busy', 'Show Director or lighting already has an active preview.');
          }
          const project = director.project();
          const clip = root.PVT_SHOW_PROJECT.clipAt(project, args.seconds);
          if (args.seconds >= project.duration || clip?.libraryId !== args.libraryId) {
            fault('invalid_input', 'The time and specified media do not match the open Show.');
          }
          if (args.play && project.music.length !== 1) {
            fault('invalid_input', 'Playback requires one clip with the explicitly specified libraryId.');
          }
          const preview = { director, projectId: state.projectId, showRevision: state.revision };
          if (args.play) {
            preview.unsubscribe = director.onCue(event => {
              preview.lastCue = { id: event.id, time: event.time, label: event.value.label };
            });
          }
          connection.preview = preview;
          preview.timer = setTimeout(() => {
            void stopShow(connection).catch(error => console.warn('PVT MCP: ' + error.message));
          }, 60_000);
          try {
            const result = await (args.play ? director.playFrom(args.seconds) : director.preview(args.seconds));
            const permit = await post('permit', { id: job.id }, connection.tab);
            if (!permit.ok || active !== connection) {
              await stopShow(connection);
              fault('session_closed', 'The Show preview was cancelled when pairing ended.');
            }
            const transport = director.transportSnapshot();
            if (result.mode !== (args.play ? 'play' : 'preview') || transport.trackId !== args.libraryId ||
                transport.paused !== !args.play) {
              await stopShow(connection);
              fault('runtime_failure', 'Show Director did not confirm the requested transport state.');
            }
            return ok({ ...identity(connection), show: result, transport, expiresInSeconds: 60 });
          } catch (error) {
            if (connection.preview === preview) await stopShow(connection);
            throw error;
          }
        }
        if (name === 'pvt_save_map') {
          const showState = root.PVT_SHOW_DIRECTOR?.peek?.()?.state();
          if (connection.preview || (showState && (showState.busy || !['edit', 'error'].includes(showState.mode)))) {
            fault('busy', 'Stop Show Director before saving so its temporary transport is not captured.');
          }
          const result = await maps.save();
          if (!result.disk) fault('disk_save_failed', result.warning, { browserSnapshotWritten: true });
          return ok({ ...identity(connection), diskSaved: true, updatedAt: result.bundle.updatedAt, savedRevision: args.revision });
        }
        if (name === 'pvt_undo') {
          const entry = journal.at(-1);
          if (!entry) fault('nothing_to_undo', 'No MCP authoring edit to undo.');
          if (entry.after !== args.revision) fault('undo_conflict', 'The latest MCP edit no longer owns the top of the authoring history.');
          if (entry.stageId) stages.undoLiveAdd(entry.stageId);
          else if (!mapping.undo()) fault('runtime_failure', 'Mapping did not confirm its undo.');
          journal.pop();
          root.PVT_MAPPING_DESK?.refreshFromModel?.();
          const previous = journal.at(-1);
          if (previous?.after === entry.before) previous.after = revision();
          return ok({ ...identity(connection), undoneOperationId: entry.operationId });
        }

        let result;
        let stageId;
        if (name === 'pvt_create_stage') {
          terrain(args.x, args.z);
          if (!args.name.trim()) fault('invalid_input', 'Stage name is empty.');
          if (stages.ids().length >= stages.maxStages) fault('invalid_input', 'The stage limit was reached.');
          result = stages.addLive(args.name, { x: args.x, z: args.z }, args.heading ?? 0);
          stageId = result.id;
        } else if (name === 'pvt_place_pa') {
          if (args.stageId !== 'none') stage(args.stageId);
          const layout = systems.get(args.systemId);
          if (!layout) fault('invalid_input', 'Unknown sound system recipe.');
          const options = { stage: args.stageId, heading: args.heading ?? 0, scale: args.scale ?? 1 };
          const point = terrain(args.x, args.z);
          try {
            systems.plan(layout.id, point, options);
            const fit = systems.terrainFit(layout.id, point, options.heading, options.scale, floor);
            if (fit.span > .35 * options.scale) throw Error('The PA footprint needs a more level area.');
            point.y = fit.high;
            const capacity = systems.capacity(layout.id, mapping);
            if (!capacity.ok) throw Error(capacity.reason);
          } catch (error) { fault('invalid_input', error.message); }
          const ready = await prepare([...new Set(layout.items.map(row => row.key))]);
          const permit = await post('permit', { id: job.id }, connection.tab);
          if (!permit.ok) fault('session_closed', 'The ADM pairing closed before placement.');
          guard(connection, args.revision);
          if (!ready) fault('asset_preparation_failed', 'The renderer could not prepare the PA models.');
          const assembled = systems.place(layout.id, point, options);
          result = { ...assembled, items: assembled.items.map(cabinet) };
        } else if (name === 'pvt_adjust_cabinet') {
          const current = mapping.authoredGet(args.cabinetId);
          if (!current?.meta.kind || current.meta.locked) fault('invalid_input', 'Select an editable cabinet.');
          let checked;
          try { checked = mapping.validateRuntimePatch(current.id, args.patch); }
          catch (error) { fault('invalid_input', error.message); }
          if (Object.entries(checked).every(([key, value]) => current[key] === value)) {
            return ok({ ...identity(connection), changed: false, result: cabinet(current) });
          }
          mapping.update(current.id, checked);
          result = cabinet(mapping.authoredGet(current.id));
        } else {
          fault('unknown_tool', 'Operation is not supported by this ADM.');
        }

        remember(args, stageId);
        root.PVT_MAPPING_DESK?.refreshFromModel?.();
        return ok({ ...identity(connection), changed: true, result });
      } catch (error) {
        return { ok: false, error: { code: error.bridgeCode || 'runtime_failure', message: error.message, details: error.details } };
      } finally { finishLegacyAudio?.(); }
    }

    async function post(route, body, tab) {
      const response = await root.fetch(endpoint + route, {
        method: 'POST', signal: AbortSignal.timeout(5000),
        headers: { 'Content-Type': 'application/json', ...(tab ? { 'X-PVT-MCP-Tab': tab } : {}) },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw Error('MCP bridge HTTP ' + response.status);
      return response.json();
    }
    async function poll(connection) {
      let receipt;
      let failures = 0;
      while (active === connection) {
        try {
          const tick = await post('tick', { receipt }, connection.tab);
          if (active !== connection) return;
          if (!tick.ok) {
            release(connection);
            active = null;
            return;
          }
          failures = 0;
          receipt = tick.job ? { id: tick.job.id, result: await execute(connection, tick.job) } : undefined;
          if (receipt) continue;
        } catch (_) {
          if (++failures > 3) {
            if (active === connection) {
              release(connection);
              active = null;
            }
            return;
          }
        }
        await pause(failures ? 1000 : 375);
      }
    }
    async function claim() {
      const match = /^#pvt-mcp=([a-f0-9]{64})$/.exec(root.location.hash);
      if (!match) return;
      root.history.replaceState(root.history.state, '', root.location.pathname + root.location.search);
      const attempt = ++claimVersion;
      try {
        const connection = await post('claim', { claim: match[1], mapId: maps.current().id });
        if (attempt !== claimVersion) return;
        if (!connection.ok) throw Error(connection.error.message);
        release(active);
        journal.length = 0;
        active = connection;
        void poll(connection);
      } catch (error) {
        console.warn('PVT MCP: ' + error.message);
      }
    }
    root.addEventListener('hashchange', claim);
    root.addEventListener('pagehide', () => { ++claimVersion; release(active); active = null; }, { once: true });
    void claim();
  }

  root.PVT_MCP_RUNTIME = Object.freeze({ install, legacyAudioBusy });
})(globalThis);
