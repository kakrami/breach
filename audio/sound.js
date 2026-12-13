import { WEAPON_ORDER, attachmentSoundScale, weaponHasAttachment } from '../game-config.js?v=3.0.1';
import { createAudioEngine } from '../audio-engine.js?v=3.0.1';
export function installSoundSystem({
  widgetsSystem,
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
  reticleSystem,
  SOUND_CUES,
}) {
  let audioUnlockPromise, CORE_GAMEPLAY_AUDIO_IDS, ALL_WEAPON_AUDIO_IDS, unlockAudioFromGesture;
  soundSystem.localMoveAmount = 0;
  soundSystem.landingKick = 0;
  soundSystem.landScale = 0;
  soundSystem.airOffset = 0;
  soundSystem.weaponSwapStartedAt = 0;
  soundSystem.reloadStartedAt = 0;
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
  function playSoundCue(cueId, volume = 1, override = {}) {
    return soundSystem.gameAudio.play(cueId, volume, override);
  }
  function spatialAudioParams(x, y, z, maxDistance = 60) {
    if (!movementSystem.position)
      return {
        volume: 0.08,
        pan: 0,
        distanceRatio: 1,
        lowpassHz: 3200,
      };
    const dx = Number(x || 0) - movementSystem.position.x,
      dy = Number(y || 0) - (movementSystem.position.y + 1),
      dz = Number(z || 0) - movementSystem.position.z,
      d = Math.hypot(dx, dy, dz),
      range = Math.max(1, maxDistance),
      distanceRatio = graphicsSystem.THREE.MathUtils.clamp(d / range, 0, 1);
    const volume = Math.pow(Math.max(0, 1 - distanceRatio), 1.7);
    if (d < 0.001)
      return {
        volume,
        pan: 0,
        distanceRatio: 0,
        lowpassHz: 20000,
      };
    const rightX = -Math.cos(playerSystem.yaw),
      rightZ = Math.sin(playerSystem.yaw),
      pan = graphicsSystem.THREE.MathUtils.clamp((dx * rightX + dz * rightZ) / d, -0.92, 0.92),
      lowpassHz = graphicsSystem.THREE.MathUtils.lerp(19000, 2600, Math.pow(distanceRatio, 1.08));
    return {
      volume,
      pan,
      distanceRatio,
      lowpassHz,
    };
  }
  function playSpatialCue(cueId, x, y, z, maxDistance = 60, volume = 1, override = {}) {
    const p = spatialAudioParams(x, y, z, maxDistance);
    if (p.volume <= 0.004) return null;
    return playSoundCue(cueId, p.volume * volume, {
      ...override,
      pan: p.pan,
      lowpassHz: override.lowpassHz ?? p.lowpassHz,
    });
  }
  function weaponAudibleDistance(weapon = 'pistol', suppressed = false) {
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
    const spread =
      weapon === 'machineGun'
        ? 0.02
        : weapon === 'assault' || weapon === 'ump'
          ? 0.016
          : weapon === 'shotgun' || weapon === 'semiShotgun' || weapon === 'akimbo1887'
            ? 0.01
            : 0.006;
    return {
      playbackRate: (weapon === 'battleRifle' ? 1.09 : 1) + (Math.random() * 2 - 1) * spread,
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
      playbackRate: v.playbackRate * (weapon === 'akimbo1887' ? 1.04 : 1) * (suppressed ? 0.99 : 1) * tone.rate,
      pan,
      priority: 4,
    });
  }
  function reloadSoundId(weapon = playerSystem.currentWeapon) {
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
  function soundHitmarker() {
    playSoundCue('hitmarker', 1, {
      priority: 5,
    });
  }
  function soundHeadshot() {
    playSoundCue('hitmarker', 1.1, {
      playbackRate: 0.88,
      priority: 6,
    });
  }
  function soundKill() {
    playSoundCue('kill', 1, {
      priority: 6,
    });
  }
  function soundAnnouncer(priority = 1) {
    playSoundCue('announcer', 1, {
      playbackRate: priority >= 5 ? 1.08 : 1,
      priority: Math.max(3, Math.min(6, priority)),
    });
  }
  function soundHurt() {
    playSoundCue('hurt', 1, {
      priority: 5,
    });
  }
  function soundJump() {
    playSoundCue('jump');
  }
  function soundFootstep(side = 0, volume = 1) {
    playSoundCue(side ? 'footstepRight' : 'footstepLeft', volume * (0.96 + Math.random() * 0.08), {
      playbackRate: 0.96 + Math.random() * 0.08,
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
        kind === 'flash' || kind === 'smoke'
          ? 'flashDetonate'
          : kind === 'grenadeLauncher'
            ? 'glExplosion'
            : kind === 'rpg'
              ? 'rpgExplosion'
              : 'grenadeExplosion',
      distance =
        kind === 'rpg' ? 104 : kind === 'grenadeLauncher' ? 88 : kind === 'sticky' || kind === 'frag' ? 82 : 62,
      rate = Math.max(0.6, Number(playbackRate) || 1);
    playSpatialCue(cue, Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0, distance, 1, {
      playbackRate: (0.985 + Math.random() * 0.03) * rate,
      priority: 3,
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
      'footstepLeft',
      'footstepRight',
      'jump',
      'land',
      'slide',
      'impactWall',
      'hurt',
      'hitmarker',
      'kill',
      'announcer',
      'flashDetonate',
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
    unlockAudioFromGesture = (e) => {
      if (!e.isTrusted || (e.type === 'keydown' && e.repeat)) return;
      void ensureAudio();
      if (!lifecycleSystem.shell.inMatch && !settingsSystem.masterMuted) reticleSystem.startIntroMusic();
    };
    for (const type of ['pointerdown', 'pointerup', 'keydown'])
      widgetsSystem.tree.addEventListener(type, unlockAudioFromGesture, {
        capture: true,
      });
    widgetsSystem.tree.addEventListener('visibilitychange', () => {
      if (!widgetsSystem.tree.hidden) void soundSystem.gameAudio.resume();
    });
  }
  Object.assign(soundSystem, {
    syncMusicUI,
    setMasterMuted,
    toggleMasterMute,
    warmWeaponAudio,
    ensureAudio,
    warmGameplayAudio,
    playSoundCue,
    playSpatialCue,
    weaponAudibleDistance,
    weaponShotVariation,
    attachmentShotTone,
    soundShot,
    reloadSoundId,
    soundReload,
    soundHitmarker,
    soundHeadshot,
    soundKill,
    soundAnnouncer,
    soundHurt,
    soundJump,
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
