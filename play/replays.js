import {selectCinematic,cinematicTiming,ballCamera,effectCamera} from '../cinematic-replay.js?v=4.14.126';
import {soccerBallModel} from '../soccer-model.js?v=4.14.126';
import {createAuthoredServerCollision} from '../authored-server-collision.js?v=4.14.126';
import { ignite, syncFlash } from '../muzzle.js?v=4.14.126';
import { recoil } from '../carry.js?v=4.14.126';
import {
  resolveWeaponRules,
  weaponFamily,
  REPLAY_PRE_MS,
  REPLAY_POST_MS,
  REPLAY_KILLCAM_POST_MS,
  REPLAY_FINAL_SLOW_PRE_MS,
  REPLAY_FINAL_SLOW_POST_MS,
  REPLAY_FINAL_SLOW_RATE,
  WEAPON_SPECS,
  MELEE_SPECS,
  CROUCH_HEIGHT,
  weaponSpreadRadians,
} from '../game-config.js?v=4.14.126';
import { recordDrive, mixDrive } from '../locomotion.js?v=4.14.126';
import { battleRifleCycle } from '../battle-rifle.js?v=4.14.126';
import { poseWeaponModel } from '../weapon-models.js?v=4.14.126';
import { drawMatchReplay, matchMenuViewport } from '../match-menu-ui.js?v=4.14.126';
import { actorScale } from '../actor-rules.js?v=4.14.126';
import { normalizeTeam } from '../team-model.js?v=4.14.126';
import { MATCH_STATUS } from '../gameplay-phase.js?v=4.14.126';
// A kill can arrive well after a bot changed targets. Keep the original view
// and play the actual shot through impact slowly, with respawn held until playback exits.
export function replayTiming(kind, killAt, shotAt) {
  const clipStartAt = killAt - REPLAY_PRE_MS,
    final = kind === 'final';
  const focused = Number.isFinite(shotAt) && shotAt >= clipStartAt && shotAt <= killAt;
  const focusAt = focused ? shotAt : undefined;
  const clipEndAt = killAt + (final ? REPLAY_POST_MS : REPLAY_KILLCAM_POST_MS);
  const slowStartAt = final
    ? killAt - REPLAY_FINAL_SLOW_PRE_MS
    : focused
      ? Math.max(clipStartAt, shotAt - 100)
      : killAt;
  const slowEndAt = final ? killAt + REPLAY_FINAL_SLOW_POST_MS : focused ? killAt + 140 : killAt;
  const normalBeforeMs = slowStartAt - clipStartAt,
    slowTimelineMs = slowEndAt - slowStartAt;
  // Keep the full aftermath; limit the additional slow-motion time.
  const slowWallMs = final
    ? slowTimelineMs / REPLAY_FINAL_SLOW_RATE
    : Math.min(slowTimelineMs / 0.35, slowTimelineMs + 1000);
  const slowRate = slowWallMs ? slowTimelineMs / slowWallMs : 1;
  const normalAfterMs = clipEndAt - slowEndAt;
  return {
    focusAt,
    clipStartAt,
    clipEndAt,
    slowStartAt,
    slowEndAt,
    slowRate,
    normalBeforeMs,
    slowTimelineMs,
    slowWallMs,
    normalAfterMs,
    playbackDurationMs: normalBeforeMs + slowWallMs + normalAfterMs,
  };
}
export function replayPlayAtFromElapsed(replay, elapsed) {
  const next = timelineAt(replay, elapsed);
  // The frame that would cross the trigger presents it exactly once. A long
  // suspension does not rewind the camera to an event far in the past.
  const shot = replay.focusAt;
  return (replay.playAt ?? replay.clipStartAt - 1) < shot && next >= shot && next - shot <= 100 ? shot : next;
}
function timelineAt(replay, elapsed) {
  if (elapsed <= replay.normalBeforeMs) return replay.clipStartAt + elapsed;
  if (elapsed <= replay.normalBeforeMs + replay.slowWallMs)
    return replay.slowStartAt + (elapsed - replay.normalBeforeMs) * replay.slowRate;
  return Math.min(replay.clipEndAt, replay.slowEndAt + (elapsed - replay.normalBeforeMs - replay.slowWallMs));
}
// Replay frames contain interpolated characters drawn a little behind server time.
// For a bot camera, use server timestamps and prefer the exact view at each shot.
export function botCameraTrack(frames, events, killerId, human = false) {
  const poses = new Map();
  for (const event of events) {
    if (event.type !== 'shot' || event.ownerId !== killerId) continue;
    const view = human ? event.playerView : event.botView;
    if (!view) continue;
    const { x, y, z, yaw, pitch, ads } = view;
    if (![event.at, x, y, z, yaw, pitch].every(Number.isFinite)) continue;
    poses.set(event.at, { ...view, at: event.at, x, y, z, yaw, pitch, ads: !!ads });
  }
  if (!poses.size && !human) return null;
  // Simulation ticks have fractional milliseconds. A rounded network timestamp
  // can otherwise precede the same shot by less than the interpolator's 1 ms floor.
  const shotTimes = [...poses.keys()];
  for (const frame of frames) {
    const pose = frame.actors.find((actor) => actor.id === killerId)?.serverPose;
    if (pose && !shotTimes.some((at) => Math.abs(pose.at - at) < 1)) poses.set(pose.at, pose);
  }
  const snapshots = [...poses.values()].sort((a, b) => a.at - b.at);
  return snapshots.length ? { snapshots } : null;
}
// A pose is continuous. A death or respawn only takes effect at its server timestamp.
// Evaluate from clip time so slow motion and seeking produce the same pose.
export function replayDeathAt(events, playAt, sampledDead) {
  if (!events?.length) return sampledDead ? -Infinity : null;
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.at <= playAt) return event.type === 'death' ? event.at : null;
  }
  return events[0].type === 'respawn' && sampledDead ? -Infinity : null;
}
// Only display values actually recorded for the viewed actor. Unknown numbers
// are omitted; a bot's panel is simulated telemetry rather than a real player HUD.
export function replayVitals(actor, playAt, capacity) {
  const health = Number.isFinite(actor.hp)
    ? `${Math.max(0, Math.ceil(actor.hp))} HP` : '';
  const ammo = actor.godMode ? '∞' : Number.isFinite(actor.ammoCount)
    ? String(Math.max(0, Math.floor(actor.ammoCount))) +
      (Number.isFinite(capacity) ? ` / ${capacity}` : '') : '';
  const reloading = Number.isFinite(actor.reloadAt) && actor.reloadAt > playAt &&
    (!actor.reloadWeapon || actor.reloadWeapon === actor.weapon);
  return { health, ammo: actor.zombie ? '' : ammo, reloading };
}
function drawReplayVitals(c, w, h, actor, playAt, capacity, options = {}) {
  const { health, ammo, reloading } = replayVitals(actor, playAt, capacity);
  const parts = [health, ammo, reloading ? 'RELOADING' : ''].filter(Boolean);
  if (!parts.length) return;
  c.save();
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.shadowColor = 'rgba(0,0,0,.85)';
  c.shadowBlur = 4;
  c.font = '800 14px system-ui';
  const label = parts.join('  ·  ');
  const view = matchMenuViewport({ ...options, w, h });
  const available = Math.max(48, view.w - (options.canSkip ? Math.min(176, view.w) + 8 : 0));
  const width = Math.min(available, c.measureText(label).width + 24), y = view.y + view.h - 31;
  c.fillStyle = 'rgba(6,16,25,.75)';
  c.fillRect(view.x, y-14, width, 28);
  c.fillStyle = '#fff';
  c.fillText(label, view.x+12, y, Math.max(16,width-24));
  c.restore();
}
export function installReplaysSystem({
  replaysSystem,
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  snapshotSystem,
  effectsSystem,
  controllerNavigationSystem,
  chatSystem,
  lifecycleSystem,
  overlaysSystem,
  modelsSystem,
  touchSystem,
  avatarsSystem,
  equipmentSystem,
  rewardEffectsSystem,
  viewSystem,
  reticleSystem,
}) {
  let REPLAY_HISTORY_MS, REPLAY_SAMPLE_MS, REPLAY_MAX_FRAMES, REPLAY_EVENT_HISTORY_MS, replayLastCaptureAt;
  replaysSystem.replayPlayback = null;
  REPLAY_HISTORY_MS = 10000;
  REPLAY_SAMPLE_MS = 80;
  REPLAY_MAX_FRAMES = 140;
  REPLAY_EVENT_HISTORY_MS = 10500;
  replaysSystem.replayHistory = [];
  replaysSystem.replayEvents = [];
  replayLastCaptureAt = 0;
  replaysSystem.replayPending = null;
  replaysSystem.replayExit = null;
  replaysSystem.replayLocalActor = null;
  function replayEnvironmentSnapshot() {
    return {
      exposure: Number(graphicsSystem.renderer?.toneMappingExposure) || 1.05,
      sunIntensity: Number(graphicsSystem.worldSunLight?.intensity) || 2.15,
      hemiIntensity: Number(graphicsSystem.worldHemiLight?.intensity) || 2.2,
    };
  }
  function replayActorSnapshotLocal() {
    if (!movementSystem.position) return null;
    return {
      id: String(identitySystem.clientId),
      name: String(sessionSystem.myName || 'You'),
      team: normalizeTeam(sessionSystem.myTeam),
      bot: false,
      zombie: infectionSystem.localInfected,
      drive: recordDrive(snapshotSystem.localDrive),
      phase: soundSystem.moveBobPhase,
      gait: soundSystem.localMoveAmount,
      airborne: playerSystem.soccerLaunch ? !playerSystem.soccerLaunch.settled : !playerSystem.onGround,
      crouchBlend: movementSystem.crouchBlend,
      slideBlend: movementSystem.slideViewBlend,
      sprintBlend: movementSystem.sprintViewBlend,
      x: Number(playerSystem.soccerLaunch?.x ?? movementSystem.position.x) || 0,
      y: Number(playerSystem.soccerLaunch?.y ?? movementSystem.position.y) || 0,
      z: Number(playerSystem.soccerLaunch?.z ?? movementSystem.position.z) || 0,
      yaw: Number(playerSystem.yaw) || 0,
      pitch: Number(playerSystem.pitch) || 0,
      hp: playerSystem.hp,
      maxHp: infectionSystem.localMaxHp,
      godMode: !!sessionSystem.godMode,
      cameraPose: { x: graphicsSystem.camera.position.x, y: graphicsSystem.camera.position.y,
        z: graphicsSystem.camera.position.z, yaw: graphicsSystem.camera.rotation.y,
        pitch: graphicsSystem.camera.rotation.x, roll: graphicsSystem.camera.rotation.z, fov: graphicsSystem.camera.fov },
      dead: playerSystem.hp <= 0,
      ufoDeath: playerSystem.hp <= 0 && !!rewardEffectsSystem.localUfoDeath?.(),
      weapon: WEAPON_SPECS[playerSystem.currentWeapon] ? playerSystem.currentWeapon : 'pistol',
      ads: !!opticsSystem.adsWanted,
      aimBlend: opticsSystem.adsBlend,
      crouched: !!movementSystem.crouched,
      sprinting: !!movementSystem.sprinting,
      sliding: !!movementSystem.sliding,
      ...loadoutSystem.selectedLoadout(),
      ammoCount: playerSystem.ammo[playerSystem.currentWeapon] || 0,
      reloadAt: playerSystem.reloadUntil,
      reloadStartedAt: playerSystem.reloadStartedAt,
      reloadWeapon: playerSystem.reloadWeapon,
    };
  }
  function replayActorSnapshotRemote(r) {
    if (!r) return null;
    return {
      id: String(r.id || ''),
      name: String(r.name || 'Player'),
      team: normalizeTeam(r.team),
      bot: !!r.bot,
      serverPose: r.soccerLaunch && r.hp<=0 ? null : r.snapshots?.at(-1),
      zombie: !!r.zombie,
      drive: recordDrive(r.drive),
      phase: r.animPhase,
      gait: r.gaitBlend || 0,
      airborne: r.soccerLaunch ? !r.soccerLaunch.settled : r.airborne,
      crouchBlend: r.crouchBlend,
      slideBlend: r.slideBlend,
      sprintBlend: r.sprintBlend,
      poseLower: r.poseLower || 0,
      aimBlend: r.aimBlend ?? +!!r.ads,
      x: Number(r.group?.position?.x) || 0,
      y: Number(r.group?.position?.y) || 0,
      z: Number(r.group?.position?.z) || 0,
      yaw: Number.isFinite(r.group?.rotation?.y) ? r.group.rotation.y : (r.snapshots.at(-1)?.yaw ?? 0),
      pitch: Number.isFinite(Number(r.renderPitch))
        ? Number(r.renderPitch)
        : (r.snapshots.at(-1)?.pitch ?? 0),
      hp: r.hp,
      maxHp: r.maxHp,
      godMode: !!r.godMode,
      dead: r.hp <= 0,
      ufoDeath: r.hp <= 0 && !!r.ufoDeath,
      weapon: WEAPON_SPECS[r.weapon] ? r.weapon : 'pistol',
      ads: !!r.ads,
      crouched: !!r.crouched,
      sprinting: !!r.sprinting,
      sliding: !!r.sliding,
      primaryWeapon: r.primaryWeapon,
      secondaryWeapon: r.secondaryWeapon,
      primaryAttachments: {
        ...r.primaryAttachments,
      },
      secondaryAttachments: {
        ...r.secondaryAttachments,
      },
      ammoCount: Number.isFinite(r.ammo?.[r.weapon]) ? r.ammo[r.weapon] : null,
      reloadAt: r.reloadUntil,
      reloadStartedAt: r.reloadStartedAt,
      reloadWeapon: r.reloadWeapon,
    };
  }
  function pruneReplayBuffers(now = matchSystem.serverNow()) {
    const cutoff = now - REPLAY_HISTORY_MS;
    while (replaysSystem.replayHistory.length && replaysSystem.replayHistory[0].at < cutoff)
      replaysSystem.replayHistory.shift();
    while (replaysSystem.replayHistory.length > REPLAY_MAX_FRAMES) replaysSystem.replayHistory.shift();
    const eventCutoff = now - REPLAY_EVENT_HISTORY_MS;
    while (replaysSystem.replayEvents.length && replaysSystem.replayEvents[0].at < eventCutoff)
      replaysSystem.replayEvents.shift();
  }
  function captureReplayFrame(force = false) {
    if (!lifecycleSystem.shell.inMatch || !movementSystem.position || replaysSystem.replayPlayback) return;
    const perf = performance.now();
    if (!force && perf - replayLastCaptureAt < REPLAY_SAMPLE_MS) return;
    replayLastCaptureAt = perf;
    const at = matchSystem.serverNow(),
      actors = [];
    const self = replayActorSnapshotLocal();
    if (self) actors.push({ ...self, capturedAt: at });
    for (const r of actorsSystem.remotes.values()) {
      const actor = replayActorSnapshotRemote(r);
      if (actor) actors.push({ ...actor, capturedAt: at });
    }
    replaysSystem.replayHistory.push({
      at,
      actors,
      environment: replayEnvironmentSnapshot(),
    });
    pruneReplayBuffers(at);
  }
  function replayEventTime(m) {
    for (const value of [m?.at, m?.bornAt, m?.startedAt]) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return matchSystem.serverNow();
  }
  function recordReplayEvent(event) {
    if (!event) return;
    replaysSystem.replayEvents.push(event);
    pruneReplayBuffers(Number(event.at) || matchSystem.serverNow());
  }
  function recordReplayShot(m) {
    if (!m || !effectsSystem.shotPacketPrimary(m)) return;
    recordReplayEvent({
      type: 'shot',
      botView: m.botView,
      playerView: m.playerView,
      at: replayEventTime(m),
      ownerId: String(m.ownerId || ''),
      weapon: WEAPON_SPECS[m.weapon] ? m.weapon : 'pistol',
      hand: m.hand === 'left' ? 'left' : 'right',
      suppressed: !!m.suppressed,
      x: Number(m.x) || 0,
      y: Number(m.y) || 0,
      z: Number(m.z) || 0,
    });
  }
  function recordReplayDetonation(kind, m) {
    if (!m) return;
    recordReplayEvent({
      type: 'detonation',
      at: replayEventTime(m),
      id: String(m.id || ''),
      kind: String(kind || m.kind || 'frag'),
      x: Number(m.x) || 0,
      y: Number(m.y) || 0,
      z: Number(m.z) || 0,
      radius: Math.max(0, Number(m.radius) || 0),
    });
  }
  function replayFramesForKill({ clipStartAt: start, clipEndAt: end }) {
    const inside = replaysSystem.replayHistory.filter((frame) => frame.at >= start && frame.at <= end);
    if (replaysSystem.replayHistory.length) {
      const before = [...replaysSystem.replayHistory].reverse().find((frame) => frame.at < start);
      if (before) inside.unshift(before);
      const after = replaysSystem.replayHistory.find((frame) => frame.at > end);
      if (after) inside.push(after);
    }
    return inside;
  }
  function replayActorMap(frame) {
    const out = new Map();
    for (const actor of frame?.actors || []) out.set(String(actor.id || ''), actor);
    return out;
  }
  function replayFramePairAt(playAt) {
    const frames = replaysSystem.replayPlayback?.frames || [];
    if (!frames.length)
      return {
        a: null,
        b: null,
        t: 0,
      };
    let a = frames[0],
      b = frames[frames.length - 1];
    if (playAt <= a.at)
      return {
        a,
        b: a,
        t: 0,
      };
    if (playAt >= b.at)
      return {
        a: b,
        b,
        t: 0,
      };
    for (let i = 1; i < frames.length; i++) {
      if (playAt <= frames[i].at) {
        a = frames[i - 1];
        b = frames[i];
        break;
      }
    }
    const span = Math.max(1, b.at - a.at),
      t = graphicsSystem.THREE.MathUtils.clamp((playAt - a.at) / span, 0, 1);
    return {
      a,
      b,
      t,
    };
  }
  function replayActorsAt(playAt) {
    const { a, b, t } = replayFramePairAt(playAt);
    if (!a) return new Map();
    const am = replayActorMap(a),
      bm = replayActorMap(b),
      out = new Map();
    for (const id of new Set([...am.keys(), ...bm.keys()])) {
      const av = am.get(id),
        bv = bm.get(id);
      if (!av) {
        out.set(id, {
          ...bv,
        });
        continue;
      }
      if (!bv) {
        out.set(id, {
          ...av,
        });
        continue;
      }
      const yawDelta = viewSystem.normalizeAngle((Number(bv.yaw) || 0) - (Number(av.yaw) || 0));
      const mixPose = (key, flag) =>
        graphicsSystem.THREE.MathUtils.lerp(av[key] ?? +!!av[flag], bv[key] ?? +!!bv[flag], t);
      out.set(id, {
        ...(t < 1 ? av : bv),
        phase: (av.phase || 0) + viewSystem.normalizeAngle((bv.phase || 0) - (av.phase || 0)) * t,
        drive: mixDrive(av.drive, bv.drive, t),
        gait: mixPose('gait'),
        poseLower: mixPose('poseLower'),
        aimBlend: mixPose('aimBlend', 'ads'),
        crouchBlend: mixPose('crouchBlend', 'crouched'),
        slideBlend: mixPose('slideBlend', 'sliding'),
        sprintBlend: mixPose('sprintBlend', 'sprinting'),
        x: graphicsSystem.THREE.MathUtils.lerp(Number(av.x) || 0, Number(bv.x) || 0, t),
        y: graphicsSystem.THREE.MathUtils.lerp(Number(av.y) || 0, Number(bv.y) || 0, t),
        z: graphicsSystem.THREE.MathUtils.lerp(Number(av.z) || 0, Number(bv.z) || 0, t),
        yaw: (Number(av.yaw) || 0) + yawDelta * t,
        pitch: graphicsSystem.THREE.MathUtils.lerp(Number(av.pitch) || 0, Number(bv.pitch) || 0, t),
        cameraPose: av.cameraPose && bv.cameraPose ? Object.fromEntries(
          ['x','y','z','yaw','pitch','roll','fov'].map(key => [key,
            key === 'yaw' ? av.cameraPose.yaw + viewSystem.normalizeAngle(bv.cameraPose.yaw - av.cameraPose.yaw) * t :
            graphicsSystem.THREE.MathUtils.lerp(av.cameraPose[key], bv.cameraPose[key], t)])) : av.cameraPose || bv.cameraPose,
        dead: t < 1 ? av.dead : bv.dead,
      });
    }
    const meleeEvents=replaysSystem.replayPlayback?.events||[];
    for(const actor of out.values())actor.meleePresentation=null;
    for(const e of meleeEvents){
      if(e.at>playAt)break;
      if(e.type==='melee'&&MELEE_SPECS[e.kind]&&playAt-e.at<MELEE_SPECS[e.kind].cooldownMs){
        const actor=out.get(String(e.actorId));
        if(actor)actor.meleePresentation={kind:e.kind,startedAt:e.at};
      }
    }
    return out;
  }
  function replayEnvironmentAt(playAt) {
    const { a, b, t } = replayFramePairAt(playAt),
      ae = a?.environment,
      be = b?.environment;
    if (!ae && !be) return null;
    if (!ae)
      return {
        ...be,
      };
    if (!be)
      return {
        ...ae,
      };
    return {
      exposure: graphicsSystem.THREE.MathUtils.lerp(
        Number(ae.exposure) || 1.05,
        Number(be.exposure) || 1.05,
        t,
      ),
      sunIntensity: graphicsSystem.THREE.MathUtils.lerp(
        Number(ae.sunIntensity) || 2.15,
        Number(be.sunIntensity) || 2.15,
        t,
      ),
      hemiIntensity: graphicsSystem.THREE.MathUtils.lerp(
        Number(ae.hemiIntensity) || 2.2,
        Number(be.hemiIntensity) || 2.2,
        t,
      ),
    };
  }
  function applyReplayEnvironment(env) {
    if (!env) return;
    if (graphicsSystem.renderer && Number.isFinite(env.exposure))
      graphicsSystem.renderer.toneMappingExposure = env.exposure;
    if (graphicsSystem.worldSunLight && Number.isFinite(env.sunIntensity))
      graphicsSystem.worldSunLight.intensity = env.sunIntensity;
    if (graphicsSystem.worldHemiLight && Number.isFinite(env.hemiIntensity))
      graphicsSystem.worldHemiLight.intensity = env.hemiIntensity;
  }
  function replayPlaybackRateAtElapsed(replay, elapsed) {
    return replay.slowTimelineMs > 0 &&
      elapsed >= replay.normalBeforeMs &&
      elapsed < replay.normalBeforeMs + replay.slowWallMs
      ? replay.slowRate
      : 1;
  }
  function syncReplayRemoteWeapon(r, actor) {
    if (!r) return;
    const saved = {
      weapon: r.weapon,
      primaryWeapon: r.primaryWeapon,
      secondaryWeapon: r.secondaryWeapon,
      primaryAttachments: r.primaryAttachments,
      secondaryAttachments: r.secondaryAttachments,
    };
    r.weapon = WEAPON_SPECS[actor.weapon] ? actor.weapon : 'pistol';
    for (const key of ['primaryWeapon', 'secondaryWeapon', 'primaryAttachments', 'secondaryAttachments'])
      if (actor[key] != null) r[key] = actor[key];
    effectsSystem.syncRemoteWeapon(r);
    Object.assign(r, saved);
  }
  function syncReplayActorVisual(r, actor) {
    r.rig.uniform(avatarsSystem.operatorUniform(actor.team, !!actor.zombie), !!actor.zombie, false);
    r.rig.material.emissive.set(0);
    syncReplayRemoteWeapon(r, actor);
    r.weaponViews[actor.weapon]?.detail?.(false);
    if (actor.weapon === 'akimbo1887') r.weaponViews.akimboLeft?.detail?.(false);
    if (r.tag) r.tag.visible = false;
    if (r.godRing) r.godRing.visible = false;
  }
  function replaySetActorPose(r, actor, { cameraActor = false } = {}) {
    if (!r?.group || !actor) return;
    r.group.visible = !cameraActor;
    r.group.position.set(Number(actor.x) || 0, Number(actor.y) || 0, Number(actor.z) || 0);
    r.group.rotation.y = Number(actor.yaw) || 0;
    syncReplayActorVisual(r, actor);
    const replay = replaysSystem.replayPlayback;
    const deathAt = replayDeathAt(replay.lifeEvents.get(actor.id), replay.playAt, actor.dead);
    actor.dead = deathAt !== null;
    const elapsed = actor.dead ? (replay.playAt - deathAt) / 1000 : 0;
    const lifeEvent = replay.lifeEvents.get(String(actor.id))?.find(e=>e.at===deathAt),
      captured = actor.dead && (lifeEvent ? lifeEvent.weapon==='ufo' : !!actor.ufoDeath);
    r.group.visible = !cameraActor && !captured;
    const fall=lifeEvent?.fall;
    avatarsSystem.applyDeathPose(r, actor.dead && !captured, elapsed, 0, fall, !!actor.airborne);
    const ufo = [...(replay.ufoVisuals?.values() || [])].find(f=>f.targetId===String(actor.id));
    if (ufo && !actor.dead && replay.playAt < (ufo.resolvedAt || ufo.killAt)) {
      r.group.position.set(ufo.targetX,ufo.targetY+(ufo.lift||0),ufo.targetZ);
      r.model.rotation.z=0;
      r.model.rotation.x=0;
    }
    r.model.scale.y = actorScale(r);
    const view = r.weaponViews[actor.weapon];
    const pose = view ? replayWeaponPose(actor) : null;
    if (view) {
      for (const hand of actor.weapon === 'akimbo1887' ? ['left', 'right'] : ['right']) {
        const component = hand === 'left' ? r.weaponViews.akimboLeft : view;
        const shot = replay.shots[String(actor.id) + ':' + hand];
        syncFlash(
          component?.flash,
          shot?.weapon === actor.weapon ? shot.at : 0,
          replay.playAt,
          shot?.suppressed,
          avatarsSystem.reduceMotion?.matches,
        );
      }
      const gun = r[actor.weapon];
      gun.rotation.set(0, 0, 0);
      poseWeaponModel(view, pose);
      if (actor.weapon === 'akimbo1887')
        for (const hand of ['left', 'right']) {
          const component = hand === 'left' ? r.weaponViews.akimboLeft : view,
            part = hand === 'left' ? r.akimboLeft : r.akimboRight,
            event = replaysSystem.replayPlayback.shots[String(actor.id) + ':' + hand],
            cycle = avatarsSystem.akimbo1887CycleState(
              event?.at || 0,
              replaysSystem.replayPlayback.playAt,
              hand,
            );
          poseWeaponModel(component, pose);
          part.rotation.set(
            -0.08 + cycle.spin,
            hand === 'left' ? 0.14 : -0.14,
            hand === 'left' ? -0.03 : 0.03,
          );
          component.lever.rotation.x = -cycle.lever;
        }
    }
    const playAt = replaysSystem.replayPlayback?.playAt ?? performance.now();
    avatarsSystem.updateOperatorPose(r,playAt,actor,pose);
    avatarsSystem.presentReplayMelee?.(r,actor,playAt);
  }
  function restoreRemoteAfterReplay(r) {
    if (!r?.group) return;
    r.drive = null;
    reticleSystem.restoreRemoteThermalSignature(r, false);
    r.group.visible = !(r.hp <= 0 && r.ufoDeath);
    actorsSystem.restoreRemotePose(r);
    const normalDeath = r.hp <= 0 && !r.ufoDeath;
    avatarsSystem.applyDeathPose(r, normalDeath, 0, normalDeath ? 1 : 0);
    r.model.scale.y = actorScale(r);
    avatarsSystem.syncRemoteBodyVisual(r, performance.now());
    effectsSystem.syncRemoteWeapon(r);
    avatarsSystem.updateOperatorPose(r, performance.now());
    avatarsSystem.syncRemoteRelationshipVisual(r, {
      forceTag: false,
      source: 'replay_restore',
    });
    if (r.godRing) r.godRing.visible = !!r.godMode;
  }
  function replayPresentation() {
    const replay = replaysSystem.replayPlayback || replaysSystem.replayPending || replaysSystem.replayExit;
    if (!replay || (replaysSystem.replayExit && matchSystem.matchState?.status === MATCH_STATUS.ENDED && !replaysSystem.replayPending && !replaysSystem.replayPlayback)) return null;
    return { replay, phase: replaysSystem.replayPlayback ? 'playing' : replaysSystem.replayPending ? 'preparing' : 'respawning',
      canSkip: replay.kind === 'killcam' && !replaysSystem.replayExit };
  }
  function beginReplayRespawn(replay) {
    if (replay?.kind !== 'killcam') return;
    const shell = lifecycleSystem?.shell;
    replaysSystem.replayExit = {kind:replay.kind,killAt:replay.killAt,deathAt:replay.deathAt||playerSystem?.replayDeathAt||replay.killAt,session:matchSystem.matchState.sessionId,attacker:replay.attacker,victim:replay.victim};
    if (shell?.paused || shell?.panel) shell.showMatchPresentation?.();
    else shell?.render?.('replay-release');
    retryReplayRelease();
    hudSystem.invalidate();
  }
  function releaseMissingReplay(deathAt){
    if(!deathAt||replaysSystem.replayExit?.deathAt===deathAt||replaysSystem.replayPending||replaysSystem.replayPlayback||matchSystem.matchState.status!==MATCH_STATUS.ACTIVE)return;
    beginReplayRespawn({kind:'killcam',killAt:deathAt,deathAt,attacker:{name:''},victim:{name:''}});
  }
  function retryReplayRelease(now=performance.now()){
    if(!replaysSystem.replayExit&&!replaysSystem.replayPending&&!replaysSystem.replayPlayback&&playerSystem?.hp<=0&&playerSystem.replayDeathAt&&now-(playerSystem.replayDeathReceivedAt??now)>5000){
      releaseMissingReplay(playerSystem.replayDeathAt);return;
    }
    const r=replaysSystem.replayExit;
    if(!r||r.acknowledged||r.session!==matchSystem.matchState.sessionId||matchSystem.matchState.status!==MATCH_STATUS.ACTIVE||now<(r.nextSendAt||0))return;
    if(connectionSystem.send({t:'replaySkip',deathAt:r.deathAt,session:r.session})!==false)r.nextSendAt=now+700;
  }
  function acknowledgeReplayRelease(m){
    const r=replaysSystem.replayExit;
    if(!r||m.deathAt!==r.deathAt||m.session!==r.session)return false;
    if(m.accepted||!m.replayDeathAt){r.acknowledged=true;return true;}
    return false;
  }
  function scheduleReplayFromKill(m, kind) {
    if (!m?.attacker?.id || !m?.victim?.id || rulesSystem.currentModeSpec().cooperative) return false;
    const final = kind === 'final';
    if (!final && (identitySystem.samePlayerId(m.attacker.id,m.victim.id)||replaysSystem.replayExit||!playerSystem.replayDeathAt||Math.abs(Number(m.at)-playerSystem.replayDeathAt)>1)) return false;
    const current = replaysSystem.replayPlayback || replaysSystem.replayPending;
    if (current?.kind === 'final') return false;
    if (!final && current?.deathAt === playerSystem.replayDeathAt) return true;
    if (final && replaysSystem.replayPlayback?.kind === 'killcam')
      stopReplayPlayback({
        reason: 'final-override',
        sendSkip: false,
      });
    const killAt = Number.isFinite(Number(m.at)) ? Number(m.at) : matchSystem.serverNow();
    const shotAt =
      replaysSystem.replayEvents.some(
        (e) => e.type === 'shot' && (m.attacker.bot ? e.botView : e.playerView) && e.ownerId === String(m.attacker.id) && e.at === m.shotAt,
      )
        ? m.shotAt
        : undefined;
    const cinematic=selectCinematic(m,replaysSystem.replayEvents);
    const timing = cinematicTiming(kind,killAt,cinematic)||replayTiming(kind, killAt, shotAt);
    const postCaptureMs = timing.clipEndAt - killAt;
    captureReplayFrame(true);
    replaysSystem.replayExit = null;
    replaysSystem.replayPending = {
      session:matchSystem.matchState.sessionId, timing,cinematic,
      kind: final ? 'final' : 'killcam',
      killAt,
      deathAt: final?0:(playerSystem.replayDeathAt||killAt),
      readyAt: performance.now() + postCaptureMs,
      attacker: {
        ...m.attacker,
      },
      victim: {
        ...m.victim,
      },
      weapon: String(m.weapon || 'pistol'),
      headshot: !!m.headshot,
      distance: Math.max(0, Number(m.distance) || 0),
    };
    // Neither the death menu nor a previous scoreboard/modal owns replay capture.
    touchSystem.resetTouchInput();
    movementSystem.keys.clear();
    scoresSystem.scoreboardOpen = false;
    controllerNavigationSystem.controllerScoreboardHeld = false;
    if (chatSystem.chatOpen) void chatSystem.dismissChat({ restorePointer: false });
    lifecycleSystem.shell.showMatchPresentation?.();
    diagnosticsSystem.diagnosticsVisualEvent('replay_scheduled', {
      kind: replaysSystem.replayPending.kind,
      attackerId: String(m.attacker.id),
      victimId: String(m.victim.id),
      killAt,
      postCaptureMs,
    });
    hudSystem.invalidate();
    return true;
  }
  function maybeStartPendingReplay(now = performance.now()) {
    const pending = replaysSystem.replayPending;
    if (pending && pending.session !== matchSystem.matchState.sessionId) {
      replaysSystem.replayPending = null;
      return false;
    }
    if (!pending || replaysSystem.replayPlayback || now < pending.readyAt) return false;
    const frames = replayFramesForKill(pending.timing),
      killerId = String(pending.attacker.id || ''),
      hasKiller = frames.some((frame) =>
        (frame.actors || []).some((actor) => identitySystem.samePlayerId(actor.id, killerId)),
      );
    replaysSystem.replayPending = null;
    if (frames.length < 2 || (!hasKiller && !pending.cinematic)) {
      beginReplayRespawn(pending);
      diagnosticsSystem.diagnosticsVisualEvent('replay_unavailable', {
        kind: pending.kind,
        frames: frames.length,
        killerId,
      });
      return false;
    }
    return startReplayPlayback(pending, frames);
  }
  function startReplayPlayback(descriptor, frames) {
    feedbackSystem.damageIndicators.length = 0;
    if (replaysSystem.replayPlayback)
      stopReplayPlayback({
        reason: 'replace',
        sendSkip: false,
      });
    const killerId = String(descriptor.attacker.id || ''), timing = descriptor.timing;
    let localFirst;
    for (const frame of frames) {
      localFirst = frame.actors?.find(actor => identitySystem.samePlayerId(actor.id, identitySystem.clientId));
      if (localFirst) break;
    }
    for (const r of actorsSystem.remotes.values()) {
      reticleSystem.restoreRemoteThermalSignature(r, false);
      if (r.tag) r.tag.visible = false;
      if (r.godRing) r.godRing.visible = false;
    }
    if (localFirst) {
      replaysSystem.replayLocalActor = actorsSystem.makeRemote({
        ...localFirst,
        id: identitySystem.clientId,
        name: sessionSystem.myName || localFirst.name || 'You',
        bot: false,
        zombie: !!localFirst.zombie,
      });
      avatarsSystem.disposeRemoteTag(replaysSystem.replayLocalActor);
      if (replaysSystem.replayLocalActor.godRing) replaysSystem.replayLocalActor.godRing.visible = false;
    }
    const saved = {
      weapon: playerSystem.currentWeapon,
      adsWanted: opticsSystem.adsWanted,
      adsBlend: opticsSystem.adsBlend,
      cameraFov: graphicsSystem.camera.fov,
      cameraFar: graphicsSystem.camera.far,
      weaponKickZ: playerSystem.weaponKickZ,
      weaponKickVelocity: playerSystem.weaponKickVelocity,
      cameraPosition: graphicsSystem.camera.position.clone(),
      cameraRotation: graphicsSystem.camera.rotation.clone(),
      markerVisibility: actorsSystem.teammateDeathMarkers.map((marker) => [marker, !!marker.sprite?.visible]),
      liveEnvironment: replayEnvironmentSnapshot(),
    };
    for (const [marker] of saved.markerVisibility) if (marker.sprite) marker.sprite.visible = false;
    effectsSystem.suppressLiveTransientPresentation();
    clearReplayTransientFx();
    if (chatSystem.chatOpen)
      void chatSystem.dismissChat({
        restorePointer: false,
      });
    scoresSystem.scoreboardOpen = false;
    scoresSystem.scoreboardPage = 0;
    scoresSystem.scoreboardPanel = null;
    touchSystem.resetTouchInput();
    controllerNavigationSystem.clearControllerUiFocus();
    const killerWeapon = WEAPON_SPECS[descriptor.weapon] ? descriptor.weapon : 'pistol';
    playerSystem.currentWeapon = killerWeapon;
    opticsSystem.adsWanted = false;
    opticsSystem.adsBlend = 0;
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    modelsSystem.syncLocalWeaponModel();
    graphicsSystem.camera.fov = opticsSystem.baseFov;
    graphicsSystem.camera.updateProjectionMatrix();
    const events = replaysSystem.replayEvents
      .filter(event => event.at <= timing.clipEndAt && (event.at >= timing.clipStartAt ||
        (event.type==='ufoVisual' && event.phase==='ufoAbduct' && event.killAt+1450>=timing.clipStartAt) ||
        (event.type==='melee' && event.at+(MELEE_SPECS[event.kind]?.cooldownMs||0)>=timing.clipStartAt)))
      .sort((a, b) => a.at - b.at)
      .map((event) => ({
        ...event,
        actionPlayed: false,
      }));
    if(descriptor.cinematic?.kind==='ufo'){
      const c=descriptor.cinematic, has=events.some(e=>e.type==='ufoVisual'&&e.phase==='ufoAbduct'&&e.id===c.id&&e.targetId===c.targetId);
      if(!has)events.push({...c,phase:'ufoAbduct',type:'ufoVisual',at:c.startAt});
      if(!events.some(e=>e.type==='ufoVisual'&&e.phase==='ufoCaptured'&&e.id===c.id&&e.targetId===c.targetId))
        events.push({...c,phase:'ufoCaptured',type:'ufoVisual',at:descriptor.killAt});
      events.sort((a,b)=>a.at-b.at);
    }
    const lifeEvents = new Map();
    for (const event of events) {
      if (event.type !== 'death' && event.type !== 'respawn') continue;
      const id = String(event.actorId);
      if (!lifeEvents.has(id)) lifeEvents.set(id, []);
      lifeEvents.get(id).push(event);
    }
    rewardEffectsSystem.suspendAsh?.();
    replaysSystem.replayPlayback = {
      ...descriptor,
      lifeEvents,
      ufoEvents:events.filter(e=>e.type==='ufoVisual'),
      ufoVisuals:new Map(),
      ...timing,
      frames,
      events,
      cameraTrack: botCameraTrack(frames, events, killerId, !descriptor.attacker.bot),
      eventIndex: 0,
      startedAt: performance.now(),
      killerId,
      currentRate: 1,
      shots: {},
      saved,
      cinematicBall:null, cinematicFx:null, cinematicView:false, cinematicImpactPlayed:false,
    };
    playerSystem.weaponKickZ = playerSystem.weaponKickVelocity = 0;
    applyReplayEnvironment(replayEnvironmentAt(timing.clipStartAt));
    diagnosticsSystem.diagnosticsVisualEvent('replay_started', {
      kind: descriptor.kind,
      killerId,
      victimId: String(descriptor.victim.id || ''),
      timelineMs: Math.round(timing.clipEndAt - timing.clipStartAt),
      playbackMs: Math.round(timing.playbackDurationMs),
      slowPreMs: descriptor.killAt - timing.slowStartAt,
      slowPostMs: timing.slowEndAt - descriptor.killAt,
      slowRate: timing.slowRate,
    });
    hudSystem.invalidate();
    return true;
  }
  function replayShotFeedback(event) {
    if (!event || !replaysSystem.replayPlayback) return;
    replaysSystem.replayPlayback.shots[String(event.ownerId)] = event;
    replaysSystem.replayPlayback.shots[String(event.ownerId) + ':' + (event.hand || 'right')] = event;
    if (identitySystem.samePlayerId(event.ownerId, replaysSystem.replayPlayback.killerId)) {
      const muzzle = effectsSystem.localMuzzleObject(event.weapon, event.hand);
      ignite(muzzle, event.suppressed, avatarsSystem.reduceMotion?.matches);
      const v = soundSystem.weaponShotVariation(event.weapon);
      soundSystem.playSoundCue(
        reticleSystem.weaponShotSoundId(event.weapon, !!event.suppressed),
        0.86 * v.volume,
        {
          playbackRate: v.playbackRate * Math.max(0.72, replaysSystem.replayPlayback.currentRate || 1),
          priority: 4,
        },
      );
      playerSystem.weaponKickVelocity = Math.max(playerSystem.weaponKickVelocity, 0.4);
    } else
      soundSystem.playSpatialCue(
        reticleSystem.weaponShotSoundId(event.weapon, !!event.suppressed),
        event.x,
        event.y,
        event.z,
        soundSystem.weaponAudibleDistance(event.weapon, !!event.suppressed),
        0.65,
        {
          playbackRate: Math.max(0.72, replaysSystem.replayPlayback.currentRate || 1),
          priority: 1,
        },
      );
  }
  function replayWeaponPose(actor) {
    const weapon = actor.weapon,
      mods = weapon === actor.primaryWeapon ? actor.primaryAttachments : actor.secondaryAttachments,
      rules = resolveWeaponRules(rulesSystem.worldSettings, weapon, mods),
      at = replaysSystem.replayPlayback.playAt,
      event = replaysSystem.replayPlayback.shots[String(actor.id)],
      age = event?.weapon === weapon ? at - event.at : Infinity,
      total = rules.reloadMs,
      reload =
        actor.reloadAt > at && (!actor.reloadWeapon || actor.reloadWeapon === weapon)
          ? graphicsSystem.THREE.MathUtils.clamp(
              (at - (actor.reloadStartedAt || actor.reloadAt - total)) / total,
              0,
              1,
            )
          : 0;
    let shot =
      age >= 0 && age < combatSystem.weaponVisualKickProfile(weapon).actionMs
        ? Math.sin((Math.PI * age) / combatSystem.weaponVisualKickProfile(weapon).actionMs)
        : 0;
    if (weaponFamily(weapon) === 'shotgun') {
      const p = graphicsSystem.THREE.MathUtils.clamp((age - 150) / 470, 0, 1);
      shot =
        p < 0.44
          ? graphicsSystem.THREE.MathUtils.smoothstep(p, 0, 0.44)
          : 1 - graphicsSystem.THREE.MathUtils.smoothstep(p, 0.44, 1);
    }
    const cycle =
      weaponFamily(weapon) === 'battleRifle'
        ? reload
          ? battleRifleCycle(1, 1 + Math.max(0, (reload - 0.6) / 0.4) * 1000, 1000)
          : battleRifleCycle(Number.isFinite(age) ? event.at : 0, at, rules.cooldownMs)
        : null;
    return {
      shot,
      kick: recoil(age),
      reload,
      empty: actor.ammoCount === 0,
      loaded: actor.ammoCount !== 0,
      cycle,
    };
  }
  function replayEventFeedback(event) {
    if (!event) return;
    if(event.type==='shadow')effectsSystem.replayEffects?.burst(event,'disrupt');
    else if (event.type === 'shot') replayShotFeedback(event);
    else if (event.type === 'impact') effectsSystem.replayEffects?.impact(event, event.kind);
    else if (event.type === 'detonation') {
      effectsSystem.replayEffects?.burst(event, event.kind);
      soundSystem.soundTacticalDetonation(event.kind, event, {
        playbackRate: Math.max(0.7, replaysSystem.replayPlayback?.currentRate || 1),
      });
    }
  }
  function clearReplayTransientFx() {
    effectsSystem.replayEffects?.clear();
    if (effectsSystem.sceneLight) effectsSystem.sceneLight.origin.value.w = 0;
  }
  function updateReplayPlayback(dt, now = performance.now()) {
    const replay = replaysSystem.replayPlayback;
    if (!replay) return false;
    if (replay.session !== matchSystem.matchState.sessionId) {
      clearReplayState();
      return false;
    }
    const elapsed = Math.max(0, now - replay.startedAt);
    if (elapsed >= replay.playbackDurationMs) {
      stopReplayPlayback({
        reason: 'complete',
        sendSkip: replay.kind === 'killcam',
      });
      return false;
    }
    const playAt = replayPlayAtFromElapsed(replay, elapsed),
      rate = replayPlaybackRateAtElapsed(replay, elapsed);
    replay.currentRate = rate;
    replay.playAt = playAt;
    while (replay.eventIndex < replay.events.length && replay.events[replay.eventIndex].at <= playAt) {
      replayEventFeedback(replay.events[replay.eventIndex]);
      replay.eventIndex++;
    }
    const liveDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    effectsSystem.updateRocketTrailPuffs(liveDt);
    effectsSystem.updateSceneWeather(liveDt, rate);
    replay.ufoVisuals=rewardEffectsSystem.replayUfoVisuals(replay.ufoEvents,playAt,replay.ufoVisuals);
    const actors = replayActorsAt(playAt),
      killer = actors.get(replay.killerId) || (replay.cinematic ? {id:replay.killerId,weapon:replay.weapon,x:0,y:0,z:0,yaw:0,pitch:0} : null);
    if (!killer) {
      stopReplayPlayback({
        reason: 'killer-missing',
        sendSkip: replay.kind === 'killcam',
      });
      return false;
    }
    const cinema=replay.cinematic;
    const cinematicView=!!cinema&&(cinema.kind!=='soccerBall'||playAt>=cinema.start);
    replay.cinematicView=cinematicView;
    for (const r of actorsSystem.remotes.values()) {
      const key = String(r.id),
        actor = actors.get(key);
      if (!actor) {
        r.group.visible = false;
        continue;
      }
      reticleSystem.restoreRemoteThermalSignature(r, false);
      replaySetActorPose(r, actor, {
        cameraActor: !cinematicView && identitySystem.samePlayerId(r.id, replay.killerId),
      });
    }
    if (replaysSystem.replayLocalActor) {
      const localActor = actors.get(String(identitySystem.clientId));
      replaysSystem.replayLocalActor.group.visible =
        !!localActor && (cinematicView || !identitySystem.samePlayerId(identitySystem.clientId, replay.killerId));
      if (localActor) {
        reticleSystem.restoreRemoteThermalSignature(replaysSystem.replayLocalActor, false);
        replaySetActorPose(replaysSystem.replayLocalActor, localActor, {
          cameraActor: !cinematicView && identitySystem.samePlayerId(identitySystem.clientId, replay.killerId),
        });
      }
    }
    const triggerEvent = replay.shots[replay.killerId];
    const triggerView = triggerEvent?.playerView || triggerEvent?.botView;
    if (triggerView && triggerEvent.weapon === killer.weapon &&
        (triggerEvent.at >= killer.capturedAt || triggerEvent.at === playAt)) {
      if (Number.isFinite(triggerView.ammoCount)) killer.ammoCount = triggerView.ammoCount;
    }
    if (replay.cameraTrack && !killer.cameraPose) {
      const track = replay.cameraTrack;
      const view = snapshotSystem.remoteSnapshotAt(track, Math.min(playAt, track.snapshots.at(-1).at));
      if (view) {
        killer.x = view.x;
        killer.y = view.y;
        killer.z = view.z;
        killer.yaw = view.yaw;
        killer.pitch = view.pitch;
        killer.ads = view.ads;
        if (Number.isFinite(view.aimBlend)) killer.aimBlend = view.aimBlend;
        if (typeof view.crouched === 'boolean') killer.crouched = view.crouched;
        if (typeof view.sliding === 'boolean') killer.sliding = view.sliding;
        if (triggerView && triggerEvent.at === playAt) {
          if (Number.isFinite(triggerView.aimBlend)) killer.aimBlend = triggerView.aimBlend;
          if (Number.isFinite(triggerView.ammoCount)) killer.ammoCount = triggerView.ammoCount;
          if (Number.isFinite(triggerView.hp)) killer.hp = triggerView.hp;
        }
      }
    }
    replay.actor = killer;
    for (const hand of ['left', 'right']) {
      const event = replay.shots[replay.killerId + ':' + hand];
      if (!event || event.actionPlayed) continue;
      const age = playAt - event.at,
        cue =
          weaponFamily(event.weapon) === 'battleRifle'
            ? 'battleRifleBolt'
            : weaponFamily(event.weapon) === 'shotgun'
              ? 'shotgunPump'
              : event.weapon === 'akimbo1887'
                ? 'action1887'
                : '';
      const delay =
        weaponFamily(event.weapon) === 'battleRifle'
          ? resolveWeaponRules(rulesSystem.worldSettings, event.weapon, killer.primaryAttachments)
              .cooldownMs * 0.32
          : weaponFamily(event.weapon) === 'shotgun'
            ? 350
            : 270;
      if (cue && age >= delay) {
        event.actionPlayed = true;
        soundSystem.playSoundCue(cue, 0.8, {
          playbackRate: Math.max(0.7, rate),
          pan: event.weapon === 'akimbo1887' ? (hand === 'left' ? -0.42 : 0.42) : 0,
        });
      }
    }
    if(cinematicView){
      replay.actor=killer;
      applyReplayEnvironment(replayEnvironmentAt(playAt));
      presentCinematic(replay,actors,playAt);
      return true;
    }
    const signature = JSON.stringify([killer.weapon, killer.primaryAttachments, killer.secondaryAttachments]);
    if (signature !== replay.weaponSignature) {
      playerSystem.currentWeapon = killer.weapon;
      modelsSystem.syncLocalWeaponModel();
      replay.weaponSignature = signature;
    }
    opticsSystem.adsWanted = !!killer.ads;
    // Replay state belongs to the killer. Never use the dead local player's
    // aim, optics, weapon state, health, or victim-directed fallback.
    opticsSystem.adsBlend = Number.isFinite(killer.aimBlend)
      ? killer.aimBlend : +!!killer.ads;
    const zoom = weaponFamily(killer.weapon) === 'sniper' ? opticsSystem.sniperZoomAmount()
      : playerSystem.smoothstep01(opticsSystem.adsBlend);
    graphicsSystem.camera.fov = killer.cameraPose?.fov ?? graphicsSystem.THREE.MathUtils.lerp(
      opticsSystem.baseFov,
      loadoutSystem.effectiveWeaponSpec(killer.weapon).adsFov,
      zoom,
    );
    graphicsSystem.camera.updateProjectionMatrix();
    applyReplayEnvironment(replayEnvironmentAt(playAt));
    const eyeHeight = graphicsSystem.THREE.MathUtils.lerp(
      mapsSystem.PLAYER_HEIGHT, CROUCH_HEIGHT,
      playerSystem.smoothstep01(killer.crouchBlend ?? +!!killer.crouched),
    ) - 0.13 * (killer.slideBlend ?? +!!killer.sliding);
    const pose = killer.cameraPose || {
      x: killer.x, y: killer.y + eyeHeight, z: killer.z,
      yaw: killer.yaw, pitch: killer.pitch, roll: 0,
    };
    graphicsSystem.camera.position.set(pose.x, pose.y, pose.z);
    graphicsSystem.camera.rotation.y = pose.yaw;
    graphicsSystem.camera.rotation.x = graphicsSystem.THREE.MathUtils.clamp(pose.pitch, -1.4, 1.4);
    graphicsSystem.camera.rotation.z = pose.roll;
    opticsSystem.updateThermalOpticWorld();
    const thermal = opticsSystem.thermalOpticMode();
    if (thermal && opticsSystem.thermalOpticScopeAmount() > .9 && !killer.dead) {
      const teamBased = rulesSystem.currentModeSpec().teamBased;
      for (const r of [...actorsSystem.remotes.values(), replaysSystem.replayLocalActor].filter(Boolean)) {
        const actor = actors.get(String(r.id));
        if (actor && actor.id !== killer.id && !actor.dead && (!teamBased || actor.team !== killer.team))
          reticleSystem.setRemoteThermalSignature(r, thermal);
      }
    }
    viewSystem.updateWeaponView(Math.min(0.05, liveDt * rate));
    return true;
  }
  let replayCollisionGeometry=null,replayCollision=null;
  function presentCinematic(replay,actors,at){
    const cinema=replay.cinematic,T=graphicsSystem.THREE,camera=graphicsSystem.camera;
    if(!cinema||!camera)return;
    if(replayCollisionGeometry!==mapsSystem.worldGeometry){
      replayCollisionGeometry=mapsSystem.worldGeometry;
      replayCollision=replayCollisionGeometry?createAuthoredServerCollision(replayCollisionGeometry):null;
    }
    const victim=actors.get(String(replay.victim.id));
    let shot;
    if(cinema.kind==='soccerBall'){
      shot=ballCamera(cinema.points,at,replayCollision);
      if(!shot)return;
      if(!replay.cinematicBall){replay.cinematicBall=soccerBallModel(T);graphicsSystem.scene.add(replay.cinematicBall);}
      const ball=replay.cinematicBall;
      ball.visible=at<=cinema.impact+100;
      if(at>=cinema.impact&&!replay.cinematicImpactPlayed){
        replay.cinematicImpactPlayed=true;soundSystem.playSoundCue('soccer_impact',.95,{priority:8});
      }
      ball.position.set(...shot.center);
      ball.rotation.set((at-cinema.start)*.018,(at-cinema.start)*.008,0);
      // After impact ease toward the launched character instead of following
      // a ball which the server already removed.
      if(shot.finished&&victim){
        const fade=Math.min(1,Math.max(0,(at-cinema.impact)/450));
        shot.look=shot.look.map((v,i)=>v+([victim.x,victim.y+.8,victim.z][i]-v)*fade);
        const look=shot.look,pos=look.map((v,i)=>v+(i===1?1.2:i===0?2.6:3));
        const t=replayCollision?.segmentFirstWorldHitT(...look,...pos,.12);
        const safe=t==null?pos:look.map((v,i)=>v+(pos[i]-v)*Math.max(.08,t-.08));
        shot.position=shot.position.map((v,i)=>v+(safe[i]-v)*fade);
      }
    }else{
      shot=effectCamera(cinema,at,victim,mapsSystem.worldGeometry?.MINIMAP_LIMIT||mapsSystem.ARENA_LIMIT);
      const t=replayCollision?.segmentFirstWorldHitT(...shot.look,...shot.position,.15);
      if(t!=null&&t>.08)shot.position=shot.look.map((v,i)=>v+(shot.position[i]-v)*Math.max(.07,t-.03));
      if(cinema.kind==='ufo'&&!replay.alienPlayed&&at>=cinema.impact-2550){
        replay.alienPlayed=true;replay.alien=soundSystem.playSoundCue('alien',.77,{priority:6});
      }
      if(cinema.kind!=='ufo'){
        if(!replay.cinematicFx)replay.cinematicFx=rewardEffectsSystem.createReplayStreak(cinema);
        rewardEffectsSystem.updateReplayStreak(replay.cinematicFx,cinema,at);
        if(cinema.kind==='devourer'&&!replay.cinematicRisePlayed&&at>=cinema.impact-950){
          replay.cinematicRisePlayed=true;
          soundSystem.playSoundCue('Devourer_Emergence',.8,{priority:7});
        }
      }
      if(at>=replay.killAt&&!replay.cinematicImpactPlayed){
        replay.cinematicImpactPlayed=true;
        if(cinema.kind==='asteroids'){
          effectsSystem.replayEffects?.burst({...cinema,kind:'rpg'},'rpg');
          soundSystem.playSoundCue('ksAsteroidImpact',.9,{priority:9,playbackRate:Math.max(.64,replay.currentRate||1)});
        }else if(cinema.kind==='lightning')soundSystem.playSoundCue('ksLightning',.8,{priority:9});
        else if(cinema.kind==='solarnuke')soundSystem.playSoundCue('ksSolarBlast',.9,{priority:9});
        else if(cinema.kind==='ufo'){
          soundSystem.playSoundCue('departure',.64,{priority:7,maxDuration:.9});
          soundSystem.playSoundCue('chuckle',.55);
        }
        else if(cinema.kind==='devourer'){
          soundSystem.playSoundCue('Devourer_Swallow',.94,{priority:8,playbackRate:Math.max(.66,replay.currentRate||1)});
        }
      }
    }
    if(!shot)return;
    const bed={soccerBall:'ridgeAir',asteroids:'ksEarthquakeRumble',devourer:'Devourer_Burrow_Loop'}[cinema.kind];
    if(bed && at<cinema.impact && at>= (cinema.start??cinema.warnAt??cinema.impact-1600)){
      const center=shot.center||shot.look, eye=shot.position;
      const d=Math.hypot(...center.map((x,i)=>x-eye[i]));
      const ahead=Math.max(0,Math.min(1,1-(cinema.impact-at)/1600));
      const mix={volume:(.14+.36*ahead)/(1+d/35),playbackRate:Math.max(.52,Math.sqrt(replay.currentRate||1))*(.94+.34*ahead),
        lowpassHz:1800+6500*(replay.currentRate||1)};
      if(!replay.followSound)replay.followSound=soundSystem.playSoundCue(bed,mix.volume,{...mix,loop:true,priority:5});
      replay.followSound?.updateMix?.(mix);
    }else if(replay.followSound){replay.followSound.stop();replay.followSound=null;}
    if(cinema.kind==='solarnuke')camera.far=Math.max(camera.far||360,700);
    for(const view of Object.values(graphicsSystem.weaponViews||{}))view.group.visible=false;
    if(graphicsSystem.firstPersonHands)graphicsSystem.firstPersonHands.visible=false;
    if(graphicsSystem.mantleHands)graphicsSystem.mantleHands.visible=false;
    opticsSystem.adsWanted=false;opticsSystem.adsBlend=0;opticsSystem.updateThermalOpticWorld();
    camera.fov=cinema.kind==='soccerBall'?66:cinema.kind==='solarnuke'?83:72;camera.updateProjectionMatrix();
    camera.position.set(...shot.position);camera.lookAt(...shot.look);
  }
  function stopReplayPlayback({ reason = 'stop', sendSkip = false } = {}) {
    const replay = replaysSystem.replayPlayback;
    if (!replay) return false;
    feedbackSystem.damageIndicators.length = 0;
    replay.alien?.stop();replay.followSound?.stop();
    if(replay.cinematicBall){graphicsSystem.scene?.remove(replay.cinematicBall);effectsSystem.disposeObject3D(replay.cinematicBall);}
    rewardEffectsSystem.clearReplayStreak?.(replay.cinematicFx);
    for (const r of actorsSystem.remotes.values()) restoreRemoteAfterReplay(r);
    if (replaysSystem.replayLocalActor) {
      try {
        graphicsSystem.scene?.remove(replaysSystem.replayLocalActor.group);
      } catch {}
      reticleSystem.restoreRemoteThermalSignature(replaysSystem.replayLocalActor, true);
      effectsSystem.disposeObject3D(replaysSystem.replayLocalActor.group);
      replaysSystem.replayLocalActor = null;
    }
    for (const [marker, visible] of replay.saved.markerVisibility || [])
      if (marker?.sprite) marker.sprite.visible = visible;
    clearReplayTransientFx();
    rewardEffectsSystem.clearReplayUfoVisuals(replay.ufoVisuals);
    effectsSystem.restoreLiveTransientPresentation();
    applyReplayEnvironment(replay.saved.liveEnvironment);
    for (const fx of effectsSystem.killstreakFx) {
      if (fx?.type === 'solarnuke' && fx.deferredReplayBlast) {
        fx.deferredReplayBlast = false;
        rewardEffectsSystem.updateSolarBurnProgress(fx, 1, performance.now(), true);
      }
    }
    playerSystem.currentWeapon = replay.saved.weapon;
    opticsSystem.adsWanted = !!replay.saved.adsWanted;
    opticsSystem.adsBlend = Number(replay.saved.adsBlend) || 0;
    graphicsSystem.camera.position.copy(replay.saved.cameraPosition);
    graphicsSystem.camera.rotation.copy(replay.saved.cameraRotation);
    graphicsSystem.camera.fov = replay.saved.cameraFov;
    if(Number.isFinite(replay.saved.cameraFar))graphicsSystem.camera.far=replay.saved.cameraFar;
    graphicsSystem.camera.updateProjectionMatrix();
    replaysSystem.replayPlayback = null;
    if (sendSkip) beginReplayRespawn(replay);
    playerSystem.weaponKickZ = replay.saved.weaponKickZ;
    playerSystem.weaponKickVelocity = replay.saved.weaponKickVelocity;
    opticsSystem.updateThermalOpticWorld();
    modelsSystem.syncLocalWeaponModel();
    actorsSystem.updateTeammateDeathMarkers(performance.now());
    if (replay.kind === 'final') lifecycleSystem.shell.render?.('final-finished');
    hudSystem.invalidate();
    diagnosticsSystem.diagnosticsVisualEvent('replay_stopped', {
      kind: replay.kind,
      reason: String(reason || 'stop'),
    });
    return true;
  }
  function skipReplayPlayback() {
    if (lifecycleSystem?.shell?.owner && lifecycleSystem.shell.owner !== 'replay') return false;
    if (replaysSystem.replayPending?.kind === 'killcam' && !replaysSystem.replayPlayback) {
      const pending = replaysSystem.replayPending;
      replaysSystem.replayPending = null;
      beginReplayRespawn(pending);
      return true;
    }
    if (replaysSystem.replayPlayback?.kind !== 'killcam') return false;
    return stopReplayPlayback({
      reason: 'skip',
      sendSkip: true,
    });
  }
  function clearReplayState() {
    replaysSystem.replayPending = null;
    replaysSystem.replayExit = null;
    if (replaysSystem.replayPlayback)
      stopReplayPlayback({
        reason: 'clear',
        sendSkip: false,
      });
    clearReplayTransientFx();
    replaysSystem.replayHistory.length = 0;
    replaysSystem.replayEvents.length = 0;
    replayLastCaptureAt = 0;
  }
  function replayProgress() {
    const replay = replaysSystem.replayPlayback;
    if (!replay) return 0;
    return graphicsSystem.THREE.MathUtils.clamp(
      (performance.now() - replay.startedAt) / Math.max(1, replay.playbackDurationMs),
      0,
      1,
    );
  }
  function drawReplayHud(c, w, h) {
    const replay = replaysSystem.replayPlayback;
    if (!replay) return;
    // A brief dip on the camera cut, behind the HUD. Never delays Skip.
    const elapsed=performance.now()-replay.startedAt;
    if (elapsed>=0 && elapsed<175 && !avatarsSystem?.reduceMotion?.matches) {
      c.save();
      c.fillStyle='rgba(7,16,25,'+(.42*(1-elapsed/175)**2)+')';
      c.fillRect(0,0,w,h);
      c.restore();
    }
    const actor = replay.actor, options = { ...overlaysSystem.matchCanvasOptions(), canSkip: replay.kind === 'killcam' };
    if (actor && !replay.cinematicView) {
      const mask = opticsSystem.activeScopeMaskAmount(), scope = opticsSystem.activeScopeReticleAmount();
      if (mask > 0.002) {
        reticleSystem.drawScopeMask(c, w, h, mask);
        reticleSystem.drawThermalOptic(c, w, h, opticsSystem.thermalOpticAmount());
      }
      if (scope > 0.002) reticleSystem.drawScopeReticle(c, w, h, false, false, scope);
      else if (!actor.zombie && !actor.dead) {
        const spread = weaponSpreadRadians(actor.weapon, (actor.gait || 0) * rulesSystem.movementSettings.runSpeed,
          rulesSystem.movementSettings.runSpeed, opticsSystem.adsBlend, !!actor.crouched, !!actor.airborne,
          0, !!actor.sliding, loadoutSystem.attachmentsForWeapon(actor.weapon)),
          gap = Math.max(3.5, Math.min(52, Math.tan(spread) * h * .5 / Math.tan(graphicsSystem.camera.fov * Math.PI / 360)));
        reticleSystem.drawWeaponCrosshair(c, w/2, h/2, actor.weapon, false, opticsSystem.adsBlend, false, gap);
      }
      drawReplayVitals(c, w, h, actor, replay.playAt, loadoutSystem.effectiveWeaponSpec(actor.weapon)?.mag, options);
    }
    const weapon = MELEE_SPECS[replay.weapon]?.name || WEAPON_SPECS[replay.weapon]?.name || String(replay.weapon || 'WEAPON').toUpperCase(),
      detail = [
        weapon,
        replay.headshot ? 'HEADSHOT' : '',
        replay.distance >= 1 ? `${replay.distance.toFixed(1)} m` : '',
        (Number(replay.currentRate) || 1) < 0.999
          ? `SLOW ${Number(replay.currentRate || 1).toFixed(1)}×`
          : '',
      ]
        .filter(Boolean)
        .join(' · ');
    const layout = drawMatchReplay(c, {
      ...overlaysSystem.matchCanvasOptions(),
      title: replay.kind === 'final' ? 'FINAL KILL' : 'KILLCAM',
      players: `${replay.attacker.name || 'Player'} → ${replay.victim.name || 'Player'}`,
      detail: (replay.cinematicView?(replay.cinematic.kind==='soccerBall'?'BALL CAM':'STREAK CAM'):replay.attacker.bot?'BOT VIEW':'KILLER VIEW') + ' · ' + detail,
      progress: replayProgress(),
      canSkip: replay.kind === 'killcam',
    });
    overlaysSystem.setMatchCanvasLayout?.(layout);
  }
  function drawReplayPendingHud(c, w, h) {
    const state = replayPresentation();
    if (!state || state.phase === 'playing') return;
    const replay = state.replay;
    const style=playerSystem?.fall;
    const layout = drawMatchReplay(c, {
      ...overlaysSystem.matchCanvasOptions(), w, h,
      title: replay.kind === 'final' ? 'FINAL KILL' : state.phase==='respawning' ? 'RETURN' : 'KILLCAM',
      players: `${replay.attacker?.name || 'Player'} → ${replay.victim?.name || 'Player'}`,
      detail: state.phase === 'respawning' ? 'RESPAWNING' : (style && replay.kind==='killcam' ? style.label+' · ' : '')+'PREPARING REPLAY',
      progress: state.phase === 'respawning' ? 1 : 0,
      canSkip: state.canSkip,
    });
    overlaysSystem.setMatchCanvasLayout?.(layout);
  }
  Object.assign(replaysSystem, {
    captureReplayFrame,
    replayEventTime,
    recordReplayEvent,
    recordReplayShot,
    recordReplayDetonation,
    releaseMissingReplay,
    retryReplayRelease,
    acknowledgeReplayRelease,
    scheduleReplayFromKill,
    maybeStartPendingReplay,
    replayWeaponPose,
    updateReplayPlayback,
    stopReplayPlayback,
    skipReplayPlayback,
    replayPresentation,
    clearReplayState,
    replayProgress,
    drawReplayHud,
    drawReplayPendingHud,
  });
}
