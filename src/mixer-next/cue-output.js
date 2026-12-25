const DEFAULT = 'default';
const COMMUNICATIONS = 'communications';
const concrete = id => typeof id === 'string' && !!id.trim() &&
  ![DEFAULT, COMMUNICATIONS].includes(id.trim().toLowerCase());
const hasGroup = device => typeof device?.groupId === 'string' && !!device.groupId.trim();

function verifyRoute(devices, chosen, paSink) {
  const outputs = devices.filter(device => device.kind === 'audiooutput');
  const physical = outputs.filter(device => concrete(device.deviceId));
  const unique = id => {
    const matches = outputs.filter(device => device.deviceId === id);
    return matches.length === 1 ? matches[0] : null;
  };
  const resolveAlias = id => {
    const alias = unique(id);
    if (!hasGroup(alias)) return null;
    const matches = physical.filter(device => device.groupId === alias.groupId);
    return matches.length === 1 && unique(matches[0].deviceId) ? matches[0] : null;
  };
  const monitor = unique(chosen.deviceId);
  const system = resolveAlias(DEFAULT);
  const hasCommunications = outputs.some(device => device.deviceId === COMMUNICATIONS);
  const communications = hasCommunications ? resolveAlias(COMMUNICATIONS) : null;
  let pa = system;
  if (paSink === COMMUNICATIONS) pa = communications;
  else if (paSink !== '' && paSink !== DEFAULT) pa = concrete(paSink) ? unique(paSink) : null;

  return !!(system && hasGroup(pa) && (!hasCommunications || communications) &&
    hasGroup(monitor) && monitor.groupId === chosen.groupId &&
    [system, communications, pa].every(device => !device ||
      (monitor.deviceId !== device.deviceId && monitor.groupId !== device.groupId)));
}

export function createCueOutput(mixer, {
  mediaDevices = globalThis.navigator?.mediaDevices,
  createAudio = () => globalThis.document?.createElement('audio'),
  hasActivation = () => globalThis.navigator?.userActivation?.isActive ?? false,
  onChange,
} = {}) {
  const { ctx } = mixer;
  // The PVT constructs its PA context on the system default. Legacy contexts lack sinkId.
  const paSink = () => 'sinkId' in ctx ? ctx.sinkId : '';
  let session = null;
  let status = 'closed';
  let reason = null;
  let volume = 0.25;

  function state() {
    const ready = status === 'ready';
    const cue = mixer.cueState();
    return {
      status, reason, volume,
      connected: ready && cue.connected,
      decks: cue.decks.map(on => ready && on),
    };
  }

  function notify() {
    // A UI callback must not interrupt audio cleanup or leave a click pending.
    try { onChange?.(state()); } catch { /* UI callback failed */ }
  }

  function silence(audio) {
    audio.muted = true;
    audio.pause();
    audio.srcObject = null;
  }

  function end(nextStatus, nextReason = null) {
    const current = session;
    session = null;
    status = nextStatus;
    reason = nextReason;
    if (current) {
      current.events.abort();
      silence(current.audio);
      for (const track of current.tracks) track.stop();
      if (current.ownsCue) {
        try { mixer.connectCue(null); }
        catch { status = 'unavailable'; reason = 'disconnect-failed'; }
        mixer.cueState().decks.forEach((on, index) => { if (on) mixer.setPFL(index, false); });
      }
      current.finish(state());
    }
    notify();
    return state();
  }

  async function prepare(current) {
    const { audio, events } = current;
    const active = () => session === current;
    let failure = 'selection-failed';
    try {
      // Invoke the native picker before the first await, in the originating click.
      const chosen = await mediaDevices.selectAudioOutput();
      if (!active()) return;
      failure = 'unverified-output';
      const originalPA = paSink();
      const verified = async () => {
        const devices = await mediaDevices.enumerateDevices();
        return active() && paSink() === originalPA && verifyRoute(devices, chosen, originalPA);
      };
      if (chosen?.kind !== 'audiooutput' || !concrete(chosen.deviceId) || !hasGroup(chosen) ||
          !await verified()) throw Error();

      failure = 'sink-failed';
      await audio.setSinkId(chosen.deviceId);
      if (!active()) return;
      if (audio.sinkId !== chosen.deviceId) throw Error();

      failure = 'play-failed';
      const output = ctx.createMediaStreamDestination();
      current.tracks = output.stream.getTracks();
      if (!current.tracks.some(track => track.kind === 'audio' && track.readyState === 'live')) throw Error();
      for (const track of current.tracks) {
        track.addEventListener('ended', current.routeChanged, { signal: events.signal });
      }
      audio.srcObject = output.stream;
      await audio.play();
      if (!active()) {
        silence(audio);
        return;
      }

      failure = 'unverified-output';
      if (!await verified()) throw Error();
      failure = 'play-failed';
      if (audio.sinkId !== chosen.deviceId || audio.paused || audio.error ||
          current.tracks.some(track => track.readyState !== 'live')) throw Error();
      audio.volume = volume;
      if (audio.volume !== volume) throw Error();

      failure = 'cue-busy';
      const cue = mixer.cueState();
      if (cue.connected) throw Error();
      current.ownsCue = true;
      cue.decks.forEach((on, index) => { if (on) mixer.setPFL(index, false); });
      audio.muted = false;
      if (!active()) return;
      if (audio.paused || audio.muted) {
        failure = 'play-failed';
        throw Error();
      }
      failure = 'connect-failed';
      mixer.connectCue(output);
      status = 'ready';
      current.finish(state());
      notify();
    } catch (error) {
      if (active()) end('unavailable', error?.name === 'NotAllowedError' && failure !== 'play-failed'
        ? 'permission-denied' : failure);
    }
  }

  function open() {
    if (session) return status === 'ready' ? Promise.resolve(state()) : session.opened;
    if (!hasActivation()) return Promise.resolve(end('unavailable', 'user-gesture-required'));
    if (!mediaDevices?.selectAudioOutput || !mediaDevices.enumerateDevices || !mediaDevices.addEventListener ||
        !ctx.createMediaStreamDestination) {
      return Promise.resolve(end('unavailable', 'unsupported'));
    }
    if (mixer.cueState().connected) return Promise.resolve(end('unavailable', 'cue-busy'));

    const audio = createAudio();
    if (!audio?.setSinkId || !('sinkId' in audio)) {
      return Promise.resolve(end('unavailable', 'unsupported'));
    }
    audio.autoplay = false;
    audio.muted = true;
    const events = new AbortController();
    const current = { audio, events, tracks: [], ownsCue: false };
    current.opened = new Promise(resolve => { current.finish = resolve; });
    session = current;
    status = 'opening';
    reason = null;
    current.routeChanged = () => { if (session === current) end('unavailable', 'route-changed'); };
    const options = { signal: events.signal };
    mediaDevices.addEventListener('devicechange', current.routeChanged, options);
    ctx.addEventListener?.('sinkchange', current.routeChanged, options);
    audio.addEventListener('error', () => { if (session === current) end('unavailable', 'play-failed'); }, options);
    audio.addEventListener('pause', () => {
      if (session === current && status === 'ready' && audio.paused) end('unavailable', 'play-failed');
    }, options);
    notify();
    if (session === current) void prepare(current);
    return current.opened;
  }

  function toggle(deck) {
    if (status !== 'ready' || !Number.isInteger(deck)) return false;
    const cue = mixer.cueState();
    if (!cue.connected || typeof cue.decks[deck] !== 'boolean') return false;
    const on = mixer.setPFL(deck, !cue.decks[deck]);
    notify();
    return on;
  }

  function setVolume(value) {
    if (!Number.isFinite(value)) return state();
    volume = Math.max(0, Math.min(1, value));
    if (status === 'ready') {
      session.audio.volume = volume;
      if (session.audio.volume !== volume) return end('unavailable', 'volume-failed');
    }
    notify();
    return state();
  }

  return { open, toggle, close: () => end('closed'), state, setVolume };
}
