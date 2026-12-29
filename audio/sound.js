import { createRadio } from './radio.js?v=4.14.132';
import { WEAPON_ORDER, WEAPON_VARIANTS, weaponFamily, attachmentSoundScale, weaponHasAttachment } from '../game-config.js?v=4.14.132';
import { createAudioEngine } from '../audio-engine.js?v=4.14.132';
// Camera uses Three.js YXZ, with -Z forward and +X on the listener's right.
export function listenerMix(dx, dy, dz, yaw, range) {
  const distance = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(distance + yaw + range)) return { volume: 0, pan: 0, lowpassHz: 2600 };
  const ratio = Math.min(1, distance / Math.max(1, range)),
    d = Math.max(0.001, distance);
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const pan = Math.max(-0.92, Math.min(0.92, (dx * cos - dz * sin) / d));
  const behind = Math.max(0, (dx * sin + dz * cos) / d);
  return {
    pan,
    volume: (1 - ratio) ** 1.7 * (1 - 0.14 * behind),
    lowpassHz: (19000 - 16400 * ratio ** 1.08) * (1 - 0.57 * behind),
  };
}
const steps = {
  earth: { hz: 3900, rate: 0.92 },
  wood: { hz: 6600, rate: 0.97 },
  stone: { hz: 13400, rate: 1.06 },
  metal: { hz: 18500, rate: 1.16 },
};
export function installSoundSystem({
  matchSystem,
  connectionSystem,
  widgetsSystem,
  mapsSystem,
  trajectorySystem,
  effectsSystem,
  preferencesSystem,
  graphicsSystem,
  rulesSystem,
  controlsSystem,
  loadoutSystem,
  settingsSystem,
  playerSystem,
  movementSystem,
  soundSystem,
  lifecycleSystem,
  replaysSystem,
  rewardsSystem,
  reticleSystem,
  SOUND_CUES,
}) {
  let audioUnlockPromise, CORE_GAMEPLAY_AUDIO_IDS, ALL_WEAPON_AUDIO_IDS, unlockAudioFromGesture;
  soundSystem.localMoveAmount = 0;
  soundSystem.landingKick = 0;
  soundSystem.landScale = 0;
  soundSystem.airOffset = 0;
  soundSystem.weaponSwapStartedAt = 0;
  soundSystem.deathAnimStartedAt = 0;
  soundSystem.nextFootstepAt = 0;
  soundSystem.footstepSide = 0;
  soundSystem.shotgunPumpStartedAt = 0;
  soundSystem.shotgunPumpSoundPlayed = false;
  audioUnlockPromise = null;
  soundSystem.introMusicHandle = null;
  soundSystem.localReloadAudio = null;
  function syncMusicUI() {
    for (const [useId, btnId] of [['musicIconUse', 'musicBtn']]) {
      const use = controlsSystem.$(useId),
        btn = controlsSystem.$(btnId);
      if (use) use.setAttribute('href', settingsSystem.masterMuted ? '#i-mute' : '#i-sound');
      if (btn) btn.setAttribute('aria-label', settingsSystem.masterMuted ? 'Unmute audio' : 'Mute all audio');
    }
    const setting = controlsSystem.$('playerMasterMute');
    if (setting) {
      const muted = settingsSystem.masterMuted;
      setting.classList.toggle('active', muted);
      setting.setAttribute('aria-checked', String(muted));
    }
  }
  function setMasterMuted(next) {
    const muted = !!next;
    if (settingsSystem.masterMuted === muted) {
      syncMusicUI();
      return;
    }
    settingsSystem.masterMuted = muted;
    comms.sync();
    soundSystem.gameAudio?.syncVolumes?.();
    preferencesSystem.preferences.setItem('breachMuted', settingsSystem.masterMuted ? '1' : '0');
    syncMusicUI();
    if (settingsSystem.masterMuted) reticleSystem.stopIntroMusic();
    else {
      void ensureAudio();
      if (!lifecycleSystem.shell.inMatch) reticleSystem.startIntroMusic();
    }
  }
  function toggleMasterMute() {
    setMasterMuted(!settingsSystem.masterMuted);
  }
  function weaponSoundCueIds(weapon = playerSystem.currentWeapon) {
    weapon = weaponFamily(weapon);
    if(weapon==='soccerBall')return ['soccerKick'];
    return weapon === 'battleRifle'
      ? ['shotBattleRifle', 'shotSniperSuppressed', 'reloadBattleRifle', 'battleRifleBolt']
      : weapon === 'akimbo1887'
        ? ['shot1887', 'shot1887Suppressed', 'reload1887', 'action1887']
        : weapon === 'assault'
          ? ['shotAssault', 'shotAssaultSuppressed', 'reloadAssault']
          : weapon === 'ump'
            ? ['shotUmp', 'shotUmpSuppressed', 'reloadUmp']
            : weapon === 'machineGun'
              ? ['shotMachineGun', 'shotMachineGunSuppressed', 'reloadMachineGun']
              : weapon === 'shotgun'
                ? ['shotShotgun', 'shotShotgunSuppressed', 'reloadShotgun', 'shotgunPump']
                : weapon === 'semiShotgun'
                  ? ['shotSemiShotgun', 'reloadSemiShotgun']
                  : weapon === 'sniper'
                    ? ['shotSniper', 'shotSniperSuppressed', 'reloadSniper']
                    : weapon === 'grenadeLauncher'
                      ? ['shotGl', 'reloadGl', 'glExplosion']
                      : weapon === 'rpg'
                        ? ['shotRpg', 'reloadRpg', 'rpgExplosion']
                        : ['shotPistol', 'shotPistolSuppressed', 'reloadPistol'];
  }
  function warmWeaponAudio(weapon = playerSystem.currentWeapon) {
    for (const id of weaponSoundCueIds(weapon)) soundSystem.gameAudio.load(id);
  }
  function ensureAudio() {
    audioUnlockPromise = soundSystem.gameAudio.unlock();
    return audioUnlockPromise;
  }
  async function warmGameplayAudio(weapon = playerSystem.currentWeapon) {
    if (settingsSystem.masterMuted) return false;
    const unlocked = await (audioUnlockPromise || ensureAudio());
    if (!unlocked) return false;
    const ids = [...new Set([...CORE_GAMEPLAY_AUDIO_IDS, ...weaponSoundCueIds(weapon)])];
    const results = await Promise.all(ids.map((id) => soundSystem.gameAudio.load(id)));
    // Do not hold match entry for every weapon. Once the critical/local set is
    // ready, decode the remaining weapon library opportunistically so the first
    // nearby remote shot/reload is unlikely to arrive cold.
    for (const id of ALL_WEAPON_AUDIO_IDS) if (!ids.includes(id)) void soundSystem.gameAudio.load(id);
    return results.every(Boolean);
  }
  const loops=new Map();
  // The initial class picker is part of the countdown, unlike a manual pause.
  const paused=()=>lifecycleSystem.shell.paused && !(matchSystem.matchState.status==='warmup' &&
    ((loadoutSystem.startingClassPrompt && lifecycleSystem.shell.panel==='loadout') ||
     (!lifecycleSystem.shell.panel && lifecycleSystem.shell.snapshot?.().pauseReason==='panel')));
  const obstructed = () => !!(replaysSystem?.replayPresentation?.() || replaysSystem?.replayPlayback ||
    connectionSystem?.rejoin || widgetsSystem.tree.hidden || lifecycleSystem.shell.owner === 'rotate');
  const comms=createRadio({
    play:(...args)=>soundSystem.gameAudio.play(...args),
    phase:()=>matchSystem?.matchState?.status,
    hidden:()=>!!(paused()||obstructed()),
    blocked:menu=>!!((!menu && paused()) || obstructed() ||
      settingsSystem.masterMuted || settingsSystem.playerSettings?.sfxVolume===0 || settingsSystem.playerSettings?.masterVolume===0),
  });
  function timedLoop(id,ms,gain,point=null){
    if(!(ms>0)||widgetsSystem.tree.hidden||replaysSystem?.replayPlayback||settingsSystem.masterMuted)return;
    const key=id; // Keep a single moving/attenuated bed per effect kind.
    if(id==='uav_loop'&&loops.has(key)){loops.get(key).until=performance.now()+ms;return;}
    loops.get(key)?.handle?.stop();
    loops.set(key,{id,until:performance.now()+ms,gain,point});
    updateLoops(performance.now());
  }
  function updateLoops(now){
    for(const [k,e] of loops){
      if(now>=e.until){e.handle?.stop();loops.delete(k);continue;}
      const p=e.point,m=p?spatialAudioParams(p.x,p.y,p.z,32):{volume:1};
      m.volume*=e.gain*Math.min(1,(e.until-now)/480);
      if(m.volume<.002){e.handle?.stop();e.handle=null;continue;}
      if(!e.handle||e.handle.cancelled)e.handle=playSoundCue(e.id,m.volume,{...m,loop:true,priority:1});
      else e.handle.updateMix(m);
    }
  }
  let queued=null;
  const announced=new Set();
  function transition(m,line,round){
    const key=[m.sessionId,m.status,round].join(':');
    if(announced.has(key))return;
    announced.add(key);
    if(announced.size>256)announced.delete(announced.values().next().value);
    comms.begin(m.sessionId);
    queued=null;
    if(connectionSystem?.rejoin||widgetsSystem.tree.hidden||settingsSystem.masterMuted)return;
    queued={key,line,session:m.sessionId,status:m.status,round,at:performance.now()};
  }
  function flushTransition(now,shell,prefs){
    const q=queued;
    if(!q)return;
    const valid=()=>{
      const m=matchSystem.matchState;
      return m.sessionId===q.session && m.status===q.status &&
        (q.round==null||(m.infectionRound===q.round&&m.infectionPhase==='roundEnd')) &&
        (q.status!=='warmup'||m.warmupEndsAt-matchSystem.serverNow()>3000) &&
        !connectionSystem?.rejoin&&!widgetsSystem.tree.hidden&&!settingsSystem.masterMuted&&
        !!prefs.sfxVolume&&!!prefs.masterVolume;
    };
    if(!valid()||now-q.at>(q.status==='ended'?20000:3000)){queued=null;return;}
    if(!shell.inMatch||shell.connecting||obstructed()||paused()||
       soundSystem.gameAudio?.status?.().contextState!=='running')return;
    queued=null;
    if(q.line.startsWith('ui_'))comms.cue(q.line,.67,{valid});
    else if(!comms.say(q.line,q.key,false,valid)&&q.status==='ended')comms.cue('ui_round',.66,{valid});
  }
  function resetScene(keepTransition=false){
    if(!keepTransition)queued=null;
    soundSystem.lastCountdown=null;
    for(const e of loops.values())e.handle?.stop();
    loops.clear(); comms.stop();lastPerspective='';soundSystem.gameAudio?.perspective?.(false,false);
    air?.stop();air=null;nextAir=0;
    soundSystem.gameAudio?.stopScene?.();
  }
  let stride=0;
  function stepId(x,y,z){
    const kind=effectsSystem.surfaceAt?.(x,y,z)?.kind;
    const material=kind==='earth'?(mapsSystem.currentMapId==='moon'||mapsSystem.authoredEnvironment?.ground==='sand'?'sand':'dirt'):
      ['sand','wood','metal'].includes(kind)?kind:'concrete';
    return 'step_'+material+'_'+(++stride%3+1);
  }
  function playSoundCue(cueId, volume = 1, override = {}) {
    return comms.cue(cueId,volume,override);
  }
  function spatialAudioParams(x, y, z, maxDistance = 60) {
    const camera = graphicsSystem.audioListenerCamera || graphicsSystem.camera;
    if (!camera?.position) return { volume: 0, pan: 0, lowpassHz: 3200 };
    const origin = camera.position;
    const dx = x - origin.x,
      dy = y - origin.y,
      dz = z - origin.z;
    const mix = listenerMix(dx, dy, dz, camera.rotation.y, maxDistance);
    if (mix.volume > 0.004 && Math.hypot(dx, dy, dz) > 1.2) {
      const obstruction = trajectorySystem.trajectoryCollision?.firstHitT(
        origin.x,
        origin.y,
        origin.z,
        x,
        y + 0.08,
        z,
        0,
        true,
      );
      if (obstruction != null && obstruction < 0.99) {
        mix.lowpassHz = Math.min(1700, mix.lowpassHz);
        mix.volume *= 0.57;
      }
    }
    return mix;
  }
  function playSpatialCue(cueId, x, y, z, maxDistance = 60, volume = 1, override = {}) {
    const p = spatialAudioParams(x, y, z, maxDistance);
    if (p.volume <= 0.004) return null;
    if (cueId === 'footstepLeft' || cueId === 'footstepRight') {
      cueId=stepId(x,y,z);
      const surface = stepSurface(x, y, z);
      p.lowpassHz = Math.min(p.lowpassHz, surface.hz);
      override = { playbackRate: surface.rate, ...override };
    }
    return playSoundCue(cueId, p.volume * volume, {
      ...override,
      pan: p.pan,
      lowpassHz: override.lowpassHz ?? p.lowpassHz,
    });
  }
  function weaponAudibleDistance(weapon = 'pistol', suppressed = false) {
    weapon = weaponFamily(weapon);
    if (suppressed)
      return weapon === 'sniper'
        ? 70
        : weapon === 'machineGun'
          ? 64
          : weapon === 'assault'
            ? 62
            : weapon === 'shotgun' || weapon === 'akimbo1887'
              ? 58
              : 54;
    return weapon === 'battleRifle'
      ? 115
      : weapon === 'sniper'
        ? 135
        : weapon === 'rpg'
          ? 130
          : weapon === 'machineGun'
            ? 115
            : weapon === 'shotgun' || weapon === 'akimbo1887'
              ? 108
              : weapon === 'assault'
                ? 105
                : weapon === 'grenadeLauncher'
                  ? 100
                  : weapon === 'ump'
                    ? 92
                    : 78;
  }
  function weaponShotVariation(weapon = 'pistol') {
    const tone = WEAPON_VARIANTS[weapon]?.tone || 1;
    weapon = weaponFamily(weapon);
    const spread =
      weapon === 'machineGun'
        ? 0.02
        : weapon === 'assault' || weapon === 'ump'
          ? 0.016
          : weapon === 'shotgun' || weapon === 'semiShotgun' || weapon === 'akimbo1887'
            ? 0.01
            : 0.006;
    return {
      playbackRate: tone * ((weapon === 'battleRifle' ? 1.09 : 1) + (Math.random() * 2 - 1) * spread),
      volume: 0.97 + Math.random() * 0.06,
    };
  }
  function attachmentShotTone(weapon, mods) {
    let volume = 1,
      rate = 1;
    if (weaponHasAttachment(weapon, mods, 'shortBarrel')) {
      volume *= 1.08;
      rate *= 1.035;
    }
    if (weaponHasAttachment(weapon, mods, 'heavyBarrel')) {
      volume *= 0.98;
      rate *= 0.985;
    }
    if (weaponHasAttachment(weapon, mods, 'shotgunLongBarrel')) {
      volume *= 0.98;
      rate *= 0.982;
    }
    return {
      volume,
      rate,
    };
  }
  function soundShot(weapon = 'pistol', hand = 'right') {
    const v = weaponShotVariation(weapon),
      mods = loadoutSystem.attachmentsForWeapon(weapon),
      soundScale = attachmentSoundScale(weapon, mods),
      tone = attachmentShotTone(weapon, mods),
      suppressed = weaponHasAttachment(weapon, mods, 'suppressor'),
      pan = weapon === 'akimbo1887' ? (hand === 'left' ? -0.42 : 0.42) : 0;
    playSoundCue(reticleSystem.weaponShotSoundId(weapon, suppressed), v.volume * soundScale * tone.volume, {
      playbackRate:
        v.playbackRate * (weapon === 'akimbo1887' ? 1.04 : 1) * (suppressed ? 0.99 : 1) * tone.rate,
      pan,
      priority: 4,
    });
  }
  function reloadSoundId(weapon = playerSystem.currentWeapon) {
    weapon = weaponFamily(weapon);
    return weapon === 'battleRifle'
      ? 'reloadBattleRifle'
      : weapon === 'assault'
        ? 'reloadAssault'
        : weapon === 'ump'
          ? 'reloadUmp'
          : weapon === 'machineGun'
            ? 'reloadMachineGun'
            : weapon === 'akimbo1887'
              ? 'reload1887'
              : weapon === 'shotgun'
                ? 'reloadShotgun'
                : weapon === 'semiShotgun'
                  ? 'reloadSemiShotgun'
                  : weapon === 'sniper'
                    ? 'reloadSniper'
                    : weapon === 'grenadeLauncher'
                      ? 'reloadGl'
                      : weapon === 'rpg'
                        ? 'reloadRpg'
                        : 'reloadPistol';
  }
  function soundReload(weapon = playerSystem.currentWeapon) {
    soundSystem.localReloadAudio?.handle?.stop();
    if(weapon==='soccerBall'){soundSystem.localReloadAudio=null;return;}
    const duration = rulesSystem.weaponRules(weapon).reloadMs / 1000;
    soundSystem.localReloadAudio = {
      weapon,
      handle: playSoundCue(reloadSoundId(weapon), 1, {
        fitDuration: duration,
        maxDuration: duration,
        priority: 3,
      }),
    };
  }
  function meleeSound(kind, position=null) {
    const cue=(kind==='glove'?'fist':kind==='sword'?'sword':'commando')+'_swing';
    const options={playbackRate:kind==='sword'?1.22:kind==='glove'?.83:1.12,priority:3,maxDuration:.24};
    if(position)return playSpatialCue(cue,position.x,position.y+1,position.z,13,.45,options);
    return playSoundCue(cue,.62,options);
  }
  function soundHitmarker() {
    playSoundCue('hitmarker', 1, {
      priority: 5,
    });
  }
  function soundHeadshot() {
    playSoundCue('headshot', .9, {
      priority: 6,
    });
  }
  function soundKill() {
    playSoundCue('kill', 1, {
      priority: 6,
    });
  }
  function soundAnnouncer(){playSoundCue('announcer',.7,{priority:1,maxAgeMs:180});}
  function fallCue(style) {
    // A single short texture replaces the ordinary hurt cue. Existing streak
    // audio supplies the beam, swallow and ball contact.
    if (obstructed() || paused() || !lifecycleSystem.shell.inMatch || settingsSystem.masterMuted) return;
    playSoundCue(style.cue,style.gain,{
      playbackRate:style.rate,lowpassHz:style.key==='lunar'?1200:3400,priority:5,maxAgeMs:170,
      valid:()=>playerSystem.fall===style && lifecycleSystem.shell.inMatch && !lifecycleSystem.shell.connecting
    });
  }
  function soundHurt() {
    playSoundCue('hurt', 1, {
      priority: 5,
    });
  }
  // Trigger one contact per travelled rung interval. Ignore stationary poses and corrections.
  const climbs=new WeakMap();
  function ladderContact(actor,dy,pos){
    if(!actor||!Number.isFinite(dy)||Math.abs(dy)>.85){if(actor)climbs.delete(actor);return;}
    if(!dy||replaysSystem?.replayPlayback)return;
    const state=climbs.get(actor)||{distance:0,next:0,index:0};
    climbs.set(actor,state);
    state.distance+=Math.abs(dy);
    const now=performance.now();
    if(state.distance<.62||now<state.next)return;
    state.distance=0;state.next=now+240;
    const id='step_metal_'+(1+state.index++%3);
    if(pos)playSpatialCue(id,pos.x,pos.y+1,pos.z,24,.43);
    else playSoundCue(id,.74);
  }
  function soundJump() {
    playSoundCue('jump');
  }
  function stepSurface(x, y, z) {
    const surface = effectsSystem.surfaceAt?.(x, y, z)?.kind;
    return steps[surface] || steps.stone;
  }
  let airId='', nextStorm=0, wasInMatch=false;
  let air = null,
    nextAir = 0;
  let lastPerspective='',breathAt=0;
  function updatePerspective(now){
    const enabled=lifecycleSystem.shell.inMatch&&!widgetsSystem.tree.hidden&&!replaysSystem?.replayPlayback&&
      !settingsSystem.masterMuted&&settingsSystem.playerSettings.sfxVolume>0&&settingsSystem.playerSettings.masterVolume>0;
    const wormId=rewardsSystem?.killstreakTargeting?.devourerId;
    const fx=effectsSystem.killstreakFx||[];
    const underground=enabled&&!!wormId&&fx.some(f=>f.type==='devourer'&&f.id===wormId&&!f.attack);
    const quiet=enabled&&fx.some(f=>f.type==='solarnuke'&&!f.blasted&&f.blastAt-matchSystem.serverNow()<470&&f.blastAt>matchSystem.serverNow());
    const key=Number(underground)+2*Number(quiet);
    if(key!==lastPerspective){
      soundSystem.gameAudio?.perspective?.(underground,quiet);lastPerspective=key;
    }
    if(underground){
      if(!loops.has('Devourer_pulse'))timedLoop('Devourer_pulse',2000,.54);
      else loops.get('Devourer_pulse').until=now+2000;
      if(now>=breathAt){breathAt=now+6800;playSoundCue('Devourer_Breath',.36,{playbackRate:.83});}
    }else if(loops.has('Devourer_pulse'))loops.get('Devourer_pulse').until=0;
  }
  function updateAmbience(now) {
    updatePerspective(now);
    comms.sync();
    soundSystem.gameAudio?.syncVolumes?.();
    const shell = lifecycleSystem.shell,
      prefs = settingsSystem.playerSettings;
    if(wasInMatch&&(!shell.inMatch||replaysSystem?.replayPlayback))resetScene(!!shell.inMatch);
    flushTransition(now,shell,prefs);
    wasInMatch=!!shell.inMatch&&!replaysSystem?.replayPlayback;
    if(!shell.inMatch||widgetsSystem.tree.hidden||settingsSystem.masterMuted||replaysSystem?.replayPlayback||!prefs.sfxVolume||!prefs.masterVolume){
      for(const e of loops.values())e.handle?.stop();
      loops.clear();
    } else {
      if((!shell.canPlay||movementSystem.sprintViewBlend<.48)&&loops.has('exertion'))loops.get('exertion').until=0;
      updateLoops(now);
    }
    const audible =
      shell.inMatch &&
      !replaysSystem?.replayPlayback &&
      !rewardsSystem?.killstreakTargeting?.devourerId &&
      !widgetsSystem.tree.hidden &&
      !settingsSystem.masterMuted &&
      mapsSystem.currentMapId !== 'moon' &&
      prefs.masterVolume * prefs.sfxVolume > 0;
    if (!audible) {
      if (air) {
        air.stop();
        air = null;
        nextAir = 0;
      }
      return;
    }
    if (now < nextAir) return;
    nextAir = now + 180;
    const p = (graphicsSystem.audioListenerCamera || graphicsSystem.camera).position;
    const covered =
      trajectorySystem.trajectoryCollision?.firstHitT(p.x, p.y, p.z, p.x, p.y + 9, p.z, 0, true) != null;
    const gain =
      (covered ? 0.025 : 0.065) * (shell.canPlay ? 1 : 0.38) * (1 + 0.62 * movementSystem.sprintViewBlend);
    const desired=covered&&SOUND_CUES?.room_loop?'room_loop':'ridgeAir';
    if(desired!==airId){air?.stop();air=null;airId=desired;}
    if(!covered&&mapsSystem.authoredEnvironment?.weather==='storm'&&now>nextStorm&&!(matchSystem.serverNow()<soundSystem.stormUntil)){
      playSoundCue('thunder',.36);nextStorm=now+24000+Math.random()*20000;
    }
    if (air?.cancelled || (air?.started && !air.source)) air=null;
    if (!air)
      air = playSoundCue(airId, gain, {
        loop:true,
        priority: 0,
        playbackRate: mapsSystem.currentMapId === 'rig' ? 0.76 : 1,
      });
    else air.updateMix({volume:gain});
  }
  function soundFootstep(side = 0, volume = 1) {
    const p = movementSystem.position,
      surface = stepSurface(p.x, p.y, p.z);
    if(movementSystem.sprintViewBlend>.65){
      if(side)playSoundCue('sprint_gear',.35);
      if(!loops.has('exertion'))timedLoop('exertion',1450,.38);
      else loops.get('exertion').until=performance.now()+1450;
    }
    playSoundCue(stepId(p.x,p.y,p.z), volume * (0.96 + Math.random() * 0.08), {
      pan: side ? 0.115 : -0.115,
      lowpassHz: surface.hz,
      playbackRate: surface.rate * (0.96 + Math.random() * 0.08),
    });
  }
  function soundLanding(volume = 1) {
    playSoundCue('land', volume, {
      playbackRate: 0.97 + Math.random() * 0.05,
    });
  }
  function soundSlide() {
    playSoundCue('slide', 0.92, {
      playbackRate: 0.97 + Math.random() * 0.06,
    });
  }
  function soundShotgunPump() {
    playSoundCue('shotgunPump', 1, {
      playbackRate: 0.985 + Math.random() * 0.03,
    });
  }
  function soundThrowableThrow(kind = 'flash') {
    playSoundCue(kind === 'sticky' || kind === 'frag' ? 'stickyThrow' : 'flashThrow');
  }
  function soundThrowableImpact(kind = 'flash', m) {
    if (!m) return;
    playSpatialCue(
      kind === 'sticky' || kind === 'frag' ? 'stickyImpact' : 'flashImpact',
      Number(m.x) || 0,
      Number(m.y) || 0,
      Number(m.z) || 0,
      32,
      0.85,
    );
  }
  function semtexBeepInterval(remainingMs) {
    const p = 1 - graphicsSystem.THREE.MathUtils.clamp(Number(remainingMs || 0) / 1850, 0, 1);
    return Math.round(graphicsSystem.THREE.MathUtils.lerp(360, 85, Math.pow(p, 1.22)));
  }
  function soundSemtexBeep(g, remainingMs) {
    if (!g?.root) return;
    const p = 1 - graphicsSystem.THREE.MathUtils.clamp(Number(remainingMs || 0) / 1850, 0, 1),
      rate = 1 + p * 0.1,
      interval = semtexBeepInterval(remainingMs) / 1000,
      pos = g.root.position;
    playSpatialCue('semtexBeep', pos.x, pos.y, pos.z, 44, 1, {
      playbackRate: rate,
      maxDuration: Math.max(0.055, Math.min(0.18, interval * 0.72)),
    });
  }
  function soundTacticalDetonation(kind, m, { playbackRate = 1 } = {}) {
    if (!m) return;
    const cue =
        kind === 'vehicle' ? 'vehicleExplosion' : kind === 'smoke' ? 'smokeRelease' : kind === 'flash'
          ? 'flashDetonate'
          : kind === 'grenadeLauncher'
            ? 'glExplosion'
            : kind === 'rpg'
              ? 'rpgExplosion'
              : 'grenadeExplosion',
      distance =
        kind === 'vehicle' ? 75 : kind === 'rpg'
          ? 104
          : kind === 'grenadeLauncher'
            ? 88
            : kind === 'sticky' || kind === 'frag'
              ? 82
              : 62,
      rate = Math.max(0.6, Number(playbackRate) || 1);
    playSpatialCue(cue, Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0, distance, 1, {
      playbackRate: (kind==='vehicle'?.77:0.985 + Math.random() * 0.03) * rate,
      priority: 4,
    });
  }
  soundSystem.moveBobPhase = Math.PI * 0.64;
  function createMixer() {
    soundSystem.gameAudio = createAudioEngine({
      cues: SOUND_CUES,
      getVolumes: () => ({
        master: settingsSystem.masterMuted ? 0 : settingsSystem.playerSettings.masterVolume,
        sfx: settingsSystem.playerSettings.sfxVolume,
        music: settingsSystem.playerSettings.musicVolume,
      }),
    });
  }
  function indexCues() {
    CORE_GAMEPLAY_AUDIO_IDS = Object.freeze([
      'radio_match_starting','radio_victory','radio_defeat','ui_match','ui_round','ui_countdown',
      ...Object.keys(SOUND_CUES).filter(id=>id.startsWith('step_')),
      'jump',
      'sprint_gear','metal_hit',
      'land',
      'slide',
      'impactWall',
      'glassBreak',
      'packingBreak',
      'hurt',
      'hitmarker',
      'headshot',
      'shield',
      'impactPlayer',
      'vehicleExplosion',
      'soccerKick',
      'kill',
      'announcer',
      'smokeRelease', 'flashDetonate',
      'grenadeExplosion',
      'glExplosion',
      'rpgExplosion',
      'infectionTension',
      'infectionClaw',
      'infectionScreech',
      'infectionFrost',
      'flashThrow',
      'stickyThrow',
      'flashImpact',
      'stickyImpact',
      'semtexBeep',
      'shadowCast','shadowPuff','shadowVeil','shadowRelease',
      'ksShadowRotor','departure','radio_streak_ready',
      'ksUfoInbound',
      'ksUfoBeam',
      'ksLightning',
      'ksAsteroidIncoming',
      'ksAsteroidImpact',
      'ksEarthquakeRumble',
      'ksSolarCharge',
      'ksSolarBlast',
    ]);
    ALL_WEAPON_AUDIO_IDS = Object.freeze([
      ...new Set(WEAPON_ORDER.flatMap((weapon) => weaponSoundCueIds(weapon))),
    ]);
  }
  function bindAudioGestures() {
    void soundSystem.gameAudio.load('menuConfirm');
    // Fetch before the first map competes for bandwidth. Decode awaits gesture unlock.
    void soundSystem.gameAudio.load('radio_match_starting');

    unlockAudioFromGesture = (e) => {
      if (!e.isTrusted || (e.type === 'keydown' && e.repeat)) return;
      void ensureAudio();
      if (!lifecycleSystem.shell.inMatch && !settingsSystem.masterMuted) reticleSystem.startIntroMusic();
    };
    for (const type of ['pointerdown', 'pointerup', 'keydown'])
      widgetsSystem.tree.addEventListener(type, unlockAudioFromGesture, {
        capture: true,
      });
    widgetsSystem.tree.addEventListener('focusin',e=>{
      if(!lifecycleSystem.shell.inMatch && e.target?.matches?.('button:focus-visible,[role=tab]:focus-visible'))playSoundCue('ui_navigate',.5);
    });
    widgetsSystem.tree.addEventListener('click', e=>{
      if(lifecycleSystem.shell.canPlay||settingsSystem.masterMuted)return;
      const el=e.target?.closest?.('button,[role="button"],[role="tab"]');
      if(!el||el.disabled||el.getAttribute('aria-disabled')==='true'||el.id==='musicBtn'||el.id==='playerMasterMute')return;
      playSoundCue('menuConfirm',.7,{priority:1,maxAgeMs:140});
    },{capture:true});
    widgetsSystem.tree.addEventListener('visibilitychange', () => {
      if (!widgetsSystem.tree.hidden) void soundSystem.gameAudio.resume();else resetScene();
    });
  }
  Object.assign(soundSystem, {
    medal:comms.medal, radio:comms.say, elimination:comms.kill, resetScene, transition, timedLoop,
    updateAmbience,
    syncMusicUI,
    setMasterMuted,
    toggleMasterMute,
    warmWeaponAudio,
    ensureAudio,
    warmGameplayAudio,
    playSoundCue,
    playSpatialCue,
    spatialAudioParams,
    weaponAudibleDistance,
    weaponShotVariation,
    attachmentShotTone,
    soundShot,
    reloadSoundId,
    soundReload,
    meleeSound,
    soundHitmarker,
    soundHeadshot,
    soundKill,
    soundAnnouncer,
    soundHurt, fallCue,
    ladderContact, soundJump,
    soundFootstep,
    soundLanding,
    soundSlide,
    soundShotgunPump,
    soundThrowableThrow,
    soundThrowableImpact,
    semtexBeepInterval,
    soundSemtexBeep,
    soundTacticalDetonation,
    createMixer,
    indexCues,
    bindAudioGestures,
  });
}
