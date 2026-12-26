export function createAudioEngine({ cues, getVolumes = () => ({ master: 1, sfx: 1, music: 1 }) }) {
  let ctx = null;
  let unlocked = false;
  let worldBus,worldFilter;
  function perspective(underground,quiet){
    if(!ctx||!worldFilter)return;
    worldFilter.frequency.setTargetAtTime(underground?720:21000,ctx.currentTime,.075);
    worldBus.gain.setTargetAtTime(quiet?.12:underground?.48:1,ctx.currentTime,.06);
  }
  let sfxBus = null;
  let sfxCompressor = null;
  let musicBus = null;
  const lastCueAt = new Map();
  let lastVolumes = null;
  const encoded = new Map();
  const fetching = new Map();
  const buffers = new Map();
  const decoding = new Map();
  const unlockWaiters = new Set();
  const activeVoices = new Set();
  const pendingLoops = new Set();
  function stopScene(){
    for(const id of lastCueAt.keys())if(cues[id]?.group==='Radio'||['ui_match','ui_round','ui_countdown'].includes(id))lastCueAt.delete(id);
    for (const h of pendingLoops) h.stop();
    for (const v of activeVoices)
      if (v.group==='Radio' || (v.handle.source?.loop && v.group!=='Music')) stopVoice(v);
  }

  const GROUP_VOICE_LIMITS = Object.freeze({
    Radio: 1, Environment: 4, Gunfire: 14,
    Explosions: 4,
    Feedback: 3,
    Impacts: 5,
    'Weapon Handling': 5,
    Movement: 8,
    Tactical: 5,
    Killstreaks: 5,
    Ambience: 1,
    UI: 1,
    Music: 2,
  });
  const GROUP_CUE_LIMITS = Object.freeze({
    Gunfire: 6,
    Explosions: 2,
    Feedback: 1,
    Impacts: 3,
    'Weapon Handling': 2,
    Movement: 4,
    Tactical: 2,
    Killstreaks: 2,
    Ambience: 1,
    UI: 1,
    Music: 1,
  });

  const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));

  function existingContext() {
    return ctx;
  }

  function resetGraph() {
    sfxBus = null;
    sfxCompressor = null;
    worldBus=worldFilter=null;musicBus = null;
    activeVoices.clear();
    lastCueAt.clear();lastVolumes=null;
  }

  function ensureGraph() {
    if (!ctx) return false;
    if (sfxBus && musicBus) return true;
    try {
      sfxBus = ctx.createGain();
      musicBus = ctx.createGain();
      if (ctx.createDynamicsCompressor) {
        sfxCompressor = ctx.createDynamicsCompressor();
        sfxCompressor.threshold.value = -12;
        sfxCompressor.knee.value = 12;
        sfxCompressor.ratio.value = 5;
        sfxCompressor.attack.value = 0.003;
        sfxCompressor.release.value = 0.16;
        sfxBus.connect(sfxCompressor).connect(ctx.destination);
      } else sfxBus.connect(ctx.destination);
      musicBus.connect(ctx.destination);
      if(ctx.createBiquadFilter){
        worldBus=ctx.createGain();worldBus.gain.value=1;
        worldFilter=ctx.createBiquadFilter();worldFilter.type='lowpass';
        worldFilter.frequency.value=21000;worldFilter.Q.value=.2;
        worldBus.connect(worldFilter);worldFilter.connect(sfxBus);
      }
      syncVolumes(true);
      return true;
    } catch {
      resetGraph();
      return false;
    }
  }

  // Apply settings to the shared buses. This also mutes already-playing sounds.
  function syncVolumes(immediate=false){
    if(!ctx||!sfxBus||!musicBus)return;
    const v=getVolumes()||{}, master=clamp01(v.master??1);
    const levels=[master*clamp01(v.sfx??1)*.86,master*clamp01(v.music??1)*.8];
    if(lastVolumes&&levels.every((n,i)=>Math.abs(n-lastVolumes[i])<.0001))return;
    lastVolumes=levels;
    for(const [i,bus] of [sfxBus,musicBus].entries()){
      if(immediate)bus.gain.value=levels[i];else bus.gain.setTargetAtTime(levels[i],ctx.currentTime,.035);
    }
  }

  function createContextFromGesture() {
    if (ctx?.state === 'closed') {
      ctx = null;
      unlocked = false;
      buffers.clear();
      decoding.clear();
      resetGraph();
    }
    if (ctx) {
      ensureGraph();
      return ctx;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
    } catch {
      try {
        ctx = new AudioContext();
      } catch {
        ctx = null;
      }
    }
    ensureGraph();
    return ctx;
  }

  function resolveUnlockWaiters(value) {
    if (!value) return;
    for (const resolve of unlockWaiters) resolve(true);
    unlockWaiters.clear();
  }

  function waitForUnlock() {
    if (unlocked && ctx?.state === 'running') return Promise.resolve(true);
    return new Promise((resolve) => unlockWaiters.add(resolve));
  }

  async function resumeExisting() {
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') await ctx.resume();
    } catch {}
    if (ctx.state === 'running') {
      unlocked = true;
      ensureGraph();
      resolveUnlockWaiters(true);
      return true;
    }
    return false;
  }

  async function unlock() {
    const audio = createContextFromGesture();
    if (!audio) return false;
    if (unlocked && audio.state === 'running') {
      ensureGraph();
      resolveUnlockWaiters(true);
      return true;
    }
    try {
      if (audio.state !== 'running') await audio.resume();
      // A one-frame silent source makes the unlock explicit on mobile WebKit.
      // It is created only from the user's gesture, never during page load.
      const silent = audio.createBuffer(1, 1, Math.max(8000, audio.sampleRate || 22050));
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      gain.gain.value = 0;
      source.buffer = silent;
      source.connect(gain).connect(audio.destination);
      source.start(0);
      try {
        source.stop(audio.currentTime + 0.01);
      } catch {}
      if (audio.state !== 'running') await audio.resume();
    } catch {}
    unlocked = audio.state === 'running';
    if (unlocked) {
      ensureGraph();
      resolveUnlockWaiters(true);
    }
    return unlocked;
  }

  async function fetchEncoded(id) {
    if (encoded.has(id)) return encoded.get(id);
    if (fetching.has(id)) return fetching.get(id);
    const cue = cues[id];
    if (!cue) return null;
    const promise = (async () => {
      let response;
      try {
        response = await fetch(cue.url, { cache: 'force-cache' });
        if(!response.ok) throw Error(String(response.status));
      } catch(error) {
        if(!cue.fallback) throw error;
        response=await fetch(cue.fallback,{cache:'force-cache'});
      }
      if (!response.ok) throw new Error(`Audio ${id}: HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      if (!bytes.byteLength) throw new Error(`Audio ${id}: empty response`);
      encoded.set(id, bytes);
      return bytes;
    })()
      .catch((error) => {
        console.warn(error);
        return null;
      })
      .finally(() => fetching.delete(id));
    fetching.set(id, promise);
    return promise;
  }

  async function decode(id) {
    if (buffers.has(id)) return buffers.get(id);
    if (decoding.has(id)) return decoding.get(id);
    const cue = cues[id];
    if (!cue) return null;
    const promise = (async () => {
      const bytes = await fetchEncoded(id);
      if (!bytes) return null;
      const ready = await waitForUnlock();
      if (!ready || !ctx) return null;
      let decoded;
      try { decoded=await ctx.decodeAudioData(bytes.slice(0)); }
      catch(error){
        if(!cue.fallback) throw error;
        const alt=await fetch(cue.fallback,{cache:'force-cache'});
        if(!alt.ok) throw error;
        decoded=await ctx.decodeAudioData(await alt.arrayBuffer());
      }
      buffers.set(id, decoded);
      return decoded;
    })()
      .catch((error) => {
        console.warn(`Audio ${id}: decode failed`, error);
        return null;
      })
      .finally(() => decoding.delete(id));
    decoding.set(id, promise);
    return promise;
  }

  // Preloading is intentionally fetch-only. It is safe before user activation
  // and cannot create/suspend the shared AudioContext.
  async function preloadAll(onProgress) {
    const ids = Object.keys(cues);
    let done = 0,
      failed = 0,
      cursor = 0;
    const workers = Array.from({ length: Math.min(4, ids.length) }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        if (!(await fetchEncoded(id))) failed += 1;
        done += 1;
        onProgress?.(done, ids.length);
      }
    });
    await Promise.all(workers);
    return { total: ids.length, fetched: ids.length - failed, failed };
  }

  async function prepareAll(onProgress) {
    await preloadAll();
    const ids = Object.keys(cues);
    let done = 0,
      failed = 0,
      cursor = 0;
    const workers = Array.from({ length: Math.min(4, ids.length) }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        if (!(await decode(id))) failed += 1;
        done += 1;
        onProgress?.(done, ids.length);
      }
    });
    await Promise.all(workers);
    return { total: ids.length, decoded: ids.length - failed, failed };
  }

  function finishVoice(voice) {
    if (!voice) return;
    activeVoices.delete(voice);
    if (voice.handle?.voice === voice) voice.handle.voice = null;
  }

  function stopVoice(voice) {
    if (!voice) return;
    voice.handle.cancelled=true;
    try {
      voice.handle?.source?.stop();
    } catch {}
    finishVoice(voice);
  }

  function lowestPriorityVoice(list) {
    return list.reduce(
      (best, voice) =>
        !best ||
        voice.priority < best.priority ||
        (voice.priority === best.priority && (voice.loudness < best.loudness || (voice.loudness===best.loudness && voice.startedAt < best.startedAt)))
          ? voice
          : best,
      null,
    );
  }

  function reserveVoice(handle, cueId, cue, options, volume) {
    const group = cue.group || 'SFX',
      priority = Math.max(0, Math.min(10, Number(options.priority ?? 2) || 0)),
      now = performance.now();
    const cueLimit = Math.max(1, Math.floor(Number(cue.maxVoices) || GROUP_CUE_LIMITS[group] || 6));
    const groupLimit = Math.max(cueLimit, Math.floor(Number(GROUP_VOICE_LIMITS[group]) || 16));
    const loudness=clamp01(volume*Number(cue.gain??1));
    const accept=(victim)=>!victim||priority>victim.priority||(priority===victim.priority&&loudness>=victim.loudness*.65);
    const sameCue = [...activeVoices].filter((voice) => voice.cueId === cueId);
    if (sameCue.length >= cueLimit) {
      const victim = lowestPriorityVoice(sameCue);
      if (!accept(victim)) return null;
      stopVoice(victim);
    }
    const sameGroup = [...activeVoices].filter((voice) => voice.group === group);
    if (sameGroup.length >= groupLimit) {
      const victim = lowestPriorityVoice(sameGroup);
      if (!accept(victim)) return null;
      stopVoice(victim);
    }
    if(activeVoices.size>=32){
      const victim=lowestPriorityVoice([...activeVoices]);
      if(!accept(victim))return null;
      stopVoice(victim);
    }
    const voice = { handle, cueId, group, priority, loudness, startedAt: now };
    activeVoices.add(voice);
    handle.voice = voice;
    return voice;
  }

  function startDecoded(handle, cueId, cue, buffer, volume, options) {
    if (handle.cancelled || !ctx || ctx.state !== 'running' || !buffer || !ensureGraph()) { handle.cancelled = true; return false; }
    const voice = reserveVoice(handle, cueId, cue, options, volume);
    if (!voice) {
      handle.cancelled = true;
      return false;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const lowpassHz = Math.max(800, Math.min(22000, Number(options.lowpassHz ?? 22000) || 22000));
    const filter = lowpassHz < 20500 && ctx.createBiquadFilter ? ctx.createBiquadFilter() : null;
    syncVolumes();
    const base = clamp01(Number(cue.gain ?? 1) * Number(volume ?? 1));
    source.buffer = buffer;
    source.loop = !!(options.loop ?? cue.loop);
    source.playbackRate.value =
      Number(options.fitDuration) > 0
        ? buffer.duration / Math.max(0.05, Number(options.fitDuration))
        : Math.max(0.5, Math.min(2, Number(options.rate ?? options.playbackRate ?? cue.rate ?? 1)));
    gain.gain.value = handle.volumeOverride == null ? base : clamp01(handle.volumeOverride);
    if (filter) {
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;
      filter.Q.value = 0.36;
    }
    const bypass=options.direct||['Feedback','Radio','UI'].includes(cue.group)||cueId.startsWith('Devourer_')||cueId==='ksSolarBlast';
    const bus = cue.group === 'Music' ? musicBus : bypass?sfxBus:(worldBus||sfxBus);
    source.connect(gain);
    let tail = gain;
    if (filter) {
      tail.connect(filter);
      tail = filter;
    }
    if (pan) {
      pan.pan.value = Math.max(-1, Math.min(1, Number(options.pan ?? 0)));
      tail.connect(pan);
      pan.connect(bus);
    } else tail.connect(bus);
    handle.source = source;
    handle.started = true;
    handle.gain = gain;
    handle.panNode = pan;
    handle.filterNode = filter;
    if(handle.pendingMix)handle.updateMix(handle.pendingMix);
    try {
      source.start();
      if (!source.loop && Number.isFinite(Number(options.maxDuration))) {
        const duration = Math.max(0.02, Number(options.maxDuration));
        try {
          source.stop(ctx.currentTime + duration);
        } catch {}
      }
    } catch {
      handle.cancelled=true;handle.source=null;
      finishVoice(voice);
      return false;
    }
    source.onended = () => {
      for(const node of [source,gain,filter,pan]){try{node?.disconnect();}catch{}}
      handle.source = null;
      finishVoice(voice);
      if (!handle.cancelled) options.onended?.();
    };
    return true;
  }

  function play(id, volume = 1, options = {}) {
    const cue = cues[id];
    if (!cue) return null;
    const now=performance.now(), loops=!!(options.loop??cue.loop);
    const v=getVolumes()||{};
    if(!loops&&(!unlocked||ctx?.state!=='running'||clamp01(v.master??1)*clamp01(cue.group==='Music'?v.music??1:v.sfx??1)===0))return null;
    const cooldown=Number(cue.minIntervalMs)||0;
    if(cooldown&&now-(lastCueAt.get(id)??-Infinity)<cooldown)return null;
    lastCueAt.set(id,now);
    const handle = {
      source: null,
      gain: null,
      voice: null,
      cancelled: false,
      volumeOverride: null,
      stop() {
        this.cancelled = true; pendingLoops.delete(this);
        try {
          this.source?.stop();
        } catch {}
        finishVoice(this.voice);
      },
      updateMix(mix) {
        this.pendingMix=mix;
        if(!ctx||!this.gain)return;
        syncVolumes();
        const gain=clamp01(Number(cue.gain??1)*Number(mix.volume??1));
        if(this.voice)this.voice.loudness=gain;
        const now=ctx.currentTime;
        this.gain.gain.setTargetAtTime(gain,now,.07);
        if(this.panNode)this.panNode.pan.setTargetAtTime(Math.max(-1,Math.min(1,Number(mix.pan)||0)),now,.07);
        if(this.filterNode)this.filterNode.frequency.setTargetAtTime(Math.max(800,Math.min(20000,Number(mix.lowpassHz)||20000)),now,.07);
        if(this.source&&Number.isFinite(mix.playbackRate))
          this.source.playbackRate.setTargetAtTime(Math.max(.5,Math.min(2,mix.playbackRate)),now,.1);
      },
      setVolume(next) {
        this.volumeOverride = clamp01(next);
        if (this.gain && ctx) this.gain.gain.setTargetAtTime(this.volumeOverride, ctx.currentTime, 0.02);
      },
    };

    const readyBuffer = buffers.get(id);
    if (unlocked && ctx?.state === 'running' && readyBuffer) {
      startDecoded(handle, id, cue, readyBuffer, volume, options);
      return handle;
    }

    if((loops||cue.group==='Radio'||options.valid) && cue.group!=='Music') pendingLoops.add(handle);
    void (async () => {
      if (!unlocked || ctx?.state !== 'running') await waitForUnlock();
      const buffer = await decode(id);
      if(!handle.cancelled && ctx?.state!=='running')await resumeExisting();
      pendingLoops.delete(handle);
      if(options.valid&&!options.valid()){handle.cancelled=true;return;}
      if(handle.cancelled)return;
      if(!loops&&performance.now()-now>Math.max(60,Number(options.maxAgeMs??cue.maxAgeMs??280))){handle.cancelled=true;return;}
      startDecoded(handle, id, cue, buffer, volume, options);
    })();
    return handle;
  }

  function status() {
    return {
      contextCreated: !!ctx,
      contextState: ctx?.state || 'none',
      unlocked,
      fetched: encoded.size,
      decoded: buffers.size,
      activeVoices: activeVoices.size,
      total: Object.keys(cues).length,
    };
  }

  return {
    context: existingContext,
    unlock,
    resume: resumeExisting,
    perspective, stopScene, load: decode,
    preloadAll,
    prepareAll,
    play,
    status,
    syncVolumes,
  };
}
