import {
  resolveWeaponRules,
  REPLAY_PRE_MS,
  REPLAY_POST_MS,
  REPLAY_FINAL_SLOW_PRE_MS,
  REPLAY_FINAL_SLOW_POST_MS,
  REPLAY_FINAL_SLOW_RATE,
  SECONDARY_WEAPONS,
  WEAPON_SPECS,
  normalizeWeaponAttachments,
  CROUCH_HEIGHT,
} from '../game-config.js?v=3.0.3';
import { recordDrive, mixDrive } from '../locomotion.js?v=3.0.3';
import { battleRifleCycle } from '../battle-rifle.js?v=3.0.3';
import { poseWeaponModel } from '../weapon-models.js?v=3.0.3';
import { drawMatchNotice, drawMatchReplay } from '../match-menu-ui.js?v=3.0.3';
import { actorScale } from '../actor-rules.js?v=3.0.3';
import { infectionPublicState } from '../infection-rules.js?v=3.0.3';
import { normalizeTeam, teamLabel } from '../team-model.js?v=3.0.3';
import { MATCH_STATUS } from '../gameplay-phase.js?v=3.0.3';
// Replay frames contain interpolated characters drawn a little behind server time.
// For a bot camera, use server timestamps and prefer the exact view at each shot.
export function botCameraTrack(frames, events, killerId) {
  const poses = new Map();
  for (const event of events) {
    if (event.type !== 'shot' || event.ownerId !== killerId || !event.botView) continue;
    const { x, y, z, yaw, pitch, ads } = event.botView;
    if (![event.at, x, y, z, yaw, pitch].every(Number.isFinite)) continue;
    poses.set(event.at, { at: event.at, x, y, z, yaw, pitch, ads: !!ads });
  }
  if (!poses.size) return null;
  // Simulation ticks have fractional milliseconds. A rounded network timestamp
  // can otherwise precede the same shot by less than the interpolator's 1 ms floor.
  const shotTimes = [...poses.keys()];
  for (const frame of frames) {
    const pose = frame.actors.find((actor) => actor.id === killerId)?.serverPose;
    if (pose && !shotTimes.some((at) => Math.abs(pose.at - at) < 1)) poses.set(pose.at, pose);
  }
  const snapshots = [...poses.values()].sort((a, b) => a.at - b.at);
  return { snapshots };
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
  traversalSystem,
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
  REPLAY_HISTORY_MS = 7200;
  REPLAY_SAMPLE_MS = 80;
  REPLAY_MAX_FRAMES = 110;
  REPLAY_EVENT_HISTORY_MS = 7600;
  replaysSystem.replayHistory = [];
  replaysSystem.replayEvents = [];
  replayLastCaptureAt = 0;
  replaysSystem.replayPending = null;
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
      airborne: !playerSystem.onGround,
      crouchBlend: movementSystem.crouchBlend,
      slideBlend: movementSystem.slideViewBlend,
      sprintBlend: movementSystem.sprintViewBlend,
      x: Number(movementSystem.position.x) || 0,
      y: Number(movementSystem.position.y) || 0,
      z: Number(movementSystem.position.z) || 0,
      yaw: Number(playerSystem.yaw) || 0,
      pitch: Number(playerSystem.pitch) || 0,
      hp: Number(playerSystem.hp) || 0,
      weapon: WEAPON_SPECS[playerSystem.currentWeapon] ? playerSystem.currentWeapon : 'pistol',
      ads: !!opticsSystem.adsWanted,
      crouched: !!movementSystem.crouched,
      sprinting: !!movementSystem.sprinting,
      sliding: !!movementSystem.sliding,
      ...loadoutSystem.selectedLoadout(),
      ammoCount: playerSystem.ammo[playerSystem.currentWeapon] || 0,
      reloadAt: playerSystem.reloadUntil,
      reloadStartedAt: soundSystem.reloadStartedAt,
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
      serverPose: r.bot ? r.snapshots?.at(-1) : undefined,
      zombie: !!r.zombie,
      drive: recordDrive(r.drive),
      phase: r.animPhase,
      gait: r.gaitBlend || 0,
      airborne: r.airborne,
      crouchBlend: r.crouchBlend,
      slideBlend: r.slideBlend,
      sprintBlend: r.sprintBlend,
      poseLower: r.poseLower || 0,
      x: Number(r.group?.position?.x) || 0,
      y: Number(r.group?.position?.y) || 0,
      z: Number(r.group?.position?.z) || 0,
      yaw: Number.isFinite(r.group?.rotation?.y) ? r.group.rotation.y : Number(r.targetYaw) || 0,
      pitch: Number.isFinite(Number(r.renderPitch)) ? Number(r.renderPitch) : Number(r.targetPitch) || 0,
      hp: Number(r.hp) || 0,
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
    if (self) actors.push(self);
    for (const r of actorsSystem.remotes.values()) {
      const actor = replayActorSnapshotRemote(r);
      if (actor) actors.push(actor);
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
  function replayFramesForKill(killAt) {
    const start = killAt - REPLAY_PRE_MS,
      end = killAt + REPLAY_POST_MS,
      inside = replaysSystem.replayHistory.filter((frame) => frame.at >= start && frame.at <= end);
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
        ...(t < 0.5 ? av : bv),
        phase: (av.phase || 0) + viewSystem.normalizeAngle((bv.phase || 0) - (av.phase || 0)) * t,
        drive: mixDrive(av.drive, bv.drive, t),
        gait: mixPose('gait'),
        poseLower: mixPose('poseLower'),
        crouchBlend: mixPose('crouchBlend', 'crouched'),
        slideBlend: mixPose('slideBlend', 'sliding'),
        sprintBlend: mixPose('sprintBlend', 'sprinting'),
        x: graphicsSystem.THREE.MathUtils.lerp(Number(av.x) || 0, Number(bv.x) || 0, t),
        y: graphicsSystem.THREE.MathUtils.lerp(Number(av.y) || 0, Number(bv.y) || 0, t),
        z: graphicsSystem.THREE.MathUtils.lerp(Number(av.z) || 0, Number(bv.z) || 0, t),
        yaw: (Number(av.yaw) || 0) + yawDelta * t,
        pitch: graphicsSystem.THREE.MathUtils.lerp(Number(av.pitch) || 0, Number(bv.pitch) || 0, t),
        hp: t < 0.5 ? av.hp : bv.hp,
        weapon: t < 0.5 ? av.weapon : bv.weapon,
        ads: t < 0.5 ? av.ads : bv.ads,
        crouched: t < 0.5 ? av.crouched : bv.crouched,
        sprinting: t < 0.5 ? av.sprinting : bv.sprinting,
        sliding: t < 0.5 ? av.sliding : bv.sliding,
      });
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
  function replayTiming(kind, killAt) {
    const clipStartAt = killAt - REPLAY_PRE_MS,
      clipEndAt = killAt + REPLAY_POST_MS,
      final = kind === 'final',
      slowRate = final ? REPLAY_FINAL_SLOW_RATE : 1,
      slowStartAt = final ? Math.max(clipStartAt, killAt - REPLAY_FINAL_SLOW_PRE_MS) : killAt,
      slowEndAt = final ? Math.min(clipEndAt, killAt + REPLAY_FINAL_SLOW_POST_MS) : killAt,
      normalBeforeMs = Math.max(0, slowStartAt - clipStartAt),
      slowTimelineMs = final ? Math.max(0, slowEndAt - slowStartAt) : 0,
      slowWallMs = slowTimelineMs / Math.max(0.05, slowRate),
      normalAfterMs = Math.max(0, clipEndAt - slowEndAt),
      playbackDurationMs = normalBeforeMs + slowWallMs + normalAfterMs;
    return {
      clipStartAt,
      clipEndAt,
      slowStartAt,
      slowEndAt,
      slowRate,
      normalBeforeMs,
      slowTimelineMs,
      slowWallMs,
      normalAfterMs,
      playbackDurationMs,
    };
  }
  function replayPlayAtFromElapsed(replay, elapsed) {
    if (elapsed <= replay.normalBeforeMs) return replay.clipStartAt + elapsed;
    if (elapsed <= replay.normalBeforeMs + replay.slowWallMs)
      return replay.slowStartAt + (elapsed - replay.normalBeforeMs) * replay.slowRate;
    return Math.min(replay.clipEndAt, replay.slowEndAt + (elapsed - replay.normalBeforeMs - replay.slowWallMs));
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
    const dead = Number(actor.hp) <= 0,
      dp = dead ? 1 : 0;
    r.model.rotation.z = 1.34 * dp;
    r.model.rotation.x = 0.1 * dp;
    r.model.position.y = 0.21 * dp;
    r.model.scale.y = actorScale(r);
    const view = r.weaponViews[actor.weapon];
    if (view) {
      const gun = r[actor.weapon],
        pose = replayWeaponPose(actor);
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
          part.rotation.set(-0.08 + cycle.spin, hand === 'left' ? 0.14 : -0.14, hand === 'left' ? -0.03 : 0.03);
          component.lever.rotation.x = -cycle.lever;
        }
    }
    avatarsSystem.updateOperatorPose(r, replaysSystem.replayPlayback?.playAt ?? performance.now(), actor);
  }
  function restoreRemoteAfterReplay(r) {
    if (!r?.group) return;
    r.drive = null;
    r.group.visible = true;
    r.group.position.copy(r.target);
    r.group.rotation.y = Number(r.targetYaw) || 0;
    const dp = Number(r.hp) <= 0 ? 1 : 0;
    r.deathPose = dp;
    r.model.rotation.z = 1.34 * dp;
    r.model.rotation.x = 0.1 * dp;
    r.model.position.y = 0.21 * dp;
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
  function scheduleReplayFromKill(m, kind) {
    if (!m?.attacker?.id || !m?.victim?.id || rulesSystem.currentModeSpec().cooperative) return false;
    const final = kind === 'final';
    if (!final && identitySystem.samePlayerId(m.attacker.id, m.victim.id)) return false;
    if (final && replaysSystem.replayPlayback?.kind === 'final') return false;
    if (final && replaysSystem.replayPlayback?.kind === 'killcam')
      stopReplayPlayback({
        reason: 'final-override',
        sendSkip: false,
      });
    if (replaysSystem.replayPending?.kind === 'final' && !final) return false;
    const killAt = Number.isFinite(Number(m.at)) ? Number(m.at) : matchSystem.serverNow();
    captureReplayFrame(true);
    replaysSystem.replayPending = {
      kind: final ? 'final' : 'killcam',
      killAt,
      readyAt: performance.now() + REPLAY_POST_MS,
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
    diagnosticsSystem.diagnosticsVisualEvent('replay_scheduled', {
      kind: replaysSystem.replayPending.kind,
      attackerId: String(m.attacker.id),
      victimId: String(m.victim.id),
      killAt,
      postCaptureMs: REPLAY_POST_MS,
    });
    hudSystem.hudLastDraw = 0;
    return true;
  }
  function maybeStartPendingReplay(now = performance.now()) {
    const pending = replaysSystem.replayPending;
    if (!pending || replaysSystem.replayPlayback || now < pending.readyAt) return false;
    const frames = replayFramesForKill(pending.killAt),
      killerId = String(pending.attacker.id || ''),
      hasKiller = frames.some((frame) =>
        (frame.actors || []).some((actor) => identitySystem.samePlayerId(actor.id, killerId)),
      );
    replaysSystem.replayPending = null;
    if (frames.length < 2 || !hasKiller) {
      if (pending.kind === 'killcam' && connectionSystem.socket?.readyState === WebSocket.OPEN)
        connectionSystem.send({
          t: 'replaySkip',
        });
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
    const killerId = String(descriptor.attacker.id || ''),
      localFirst = frames
        .flatMap((frame) => frame.actors || [])
        .find((actor) => identitySystem.samePlayerId(actor.id, identitySystem.clientId)),
      returnPaused = !!lifecycleSystem.shell.paused || !!lifecycleSystem.shell.panel,
      timing = replayTiming(descriptor.kind, descriptor.killAt);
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
      cameraPosition: graphicsSystem.camera.position.clone(),
      cameraRotation: graphicsSystem.camera.rotation.clone(),
      markerVisibility: actorsSystem.teammateDeathMarkers.map((marker) => [marker, !!marker.sprite?.visible]),
      returnPaused,
      liveEnvironment: replayEnvironmentSnapshot(),
    };
    for (const [marker] of saved.markerVisibility) if (marker.sprite) marker.sprite.visible = false;
    effectsSystem.suppressLiveTransientPresentation();
    clearReplayTransientFx();
    lifecycleSystem.shell.showMatchPresentation?.();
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
      .filter((event) => event.at >= timing.clipStartAt && event.at <= timing.clipEndAt)
      .sort((a, b) => a.at - b.at)
      .map((event) => ({
        ...event,
        actionPlayed: false,
      }));
    replaysSystem.replayPlayback = {
      ...descriptor,
      ...timing,
      frames,
      events,
      botTrack: descriptor.attacker.bot ? botCameraTrack(frames, events, killerId) : null,
      eventIndex: 0,
      startedAt: performance.now(),
      killerId,
      currentRate: 1,
      shots: {},
      saved,
    };
    applyReplayEnvironment(replayEnvironmentAt(timing.clipStartAt));
    diagnosticsSystem.diagnosticsVisualEvent('replay_started', {
      kind: descriptor.kind,
      killerId,
      victimId: String(descriptor.victim.id || ''),
      timelineMs: Math.round(timing.clipEndAt - timing.clipStartAt),
      playbackMs: Math.round(timing.playbackDurationMs),
      slowPreMs: descriptor.kind === 'final' ? REPLAY_FINAL_SLOW_PRE_MS : 0,
      slowPostMs: descriptor.kind === 'final' ? REPLAY_FINAL_SLOW_POST_MS : 0,
      slowRate: timing.slowRate,
    });
    hudSystem.hudLastDraw = 0;
    return true;
  }
  function replayShotFeedback(event) {
    if (!event || !replaysSystem.replayPlayback) return;
    replaysSystem.replayPlayback.shots[String(event.ownerId)] = event;
    replaysSystem.replayPlayback.shots[String(event.ownerId) + ':' + (event.hand || 'right')] = event;
    if (identitySystem.samePlayerId(event.ownerId, replaysSystem.replayPlayback.killerId)) {
      const muzzle = effectsSystem.localMuzzleObject(event.weapon, event.hand);
      if (muzzle?.material) muzzle.material.opacity = 1;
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
        actor.reloadAt > at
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
    if (weapon === 'shotgun') {
      const p = graphicsSystem.THREE.MathUtils.clamp((age - 150) / 470, 0, 1);
      shot =
        p < 0.44
          ? graphicsSystem.THREE.MathUtils.smoothstep(p, 0, 0.44)
          : 1 - graphicsSystem.THREE.MathUtils.smoothstep(p, 0.44, 1);
    }
    const cycle =
      weapon === 'battleRifle'
        ? reload
          ? battleRifleCycle(1, 1 + Math.max(0, (reload - 0.6) / 0.4) * 1000, 1000)
          : battleRifleCycle(Number.isFinite(age) ? event.at : 0, at, rules.cooldownMs)
        : null;
    return {
      shot,
      reload,
      empty: actor.ammoCount === 0,
      loaded: actor.ammoCount !== 0,
      cycle,
    };
  }
  function replayEventFeedback(event) {
    if (!event) return;
    if (event.type === 'shot') replayShotFeedback(event);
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
    const actors = replayActorsAt(playAt),
      killer = actors.get(replay.killerId);
    if (!killer) {
      stopReplayPlayback({
        reason: 'killer-missing',
        sendSkip: replay.kind === 'killcam',
      });
      return false;
    }
    for (const r of actorsSystem.remotes.values()) {
      const key = String(r.id),
        actor = actors.get(key);
      if (!actor) {
        r.group.visible = false;
        continue;
      }
      reticleSystem.restoreRemoteThermalSignature(r, false);
      replaySetActorPose(r, actor, {
        cameraActor: identitySystem.samePlayerId(r.id, replay.killerId),
      });
    }
    if (replaysSystem.replayLocalActor) {
      const localActor = actors.get(String(identitySystem.clientId));
      replaysSystem.replayLocalActor.group.visible =
        !!localActor && !identitySystem.samePlayerId(identitySystem.clientId, replay.killerId);
      if (localActor)
        replaySetActorPose(replaysSystem.replayLocalActor, localActor, {
          cameraActor: identitySystem.samePlayerId(identitySystem.clientId, replay.killerId),
        });
    }
    if (replay.botTrack) {
      const track = replay.botTrack;
      const view = snapshotSystem.remoteSnapshotAt(track, Math.min(playAt, track.snapshots.at(-1).at));
      if (view) {
        killer.x = view.x;
        killer.y = view.y;
        killer.z = view.z;
        killer.yaw = view.yaw;
        killer.pitch = view.pitch;
        killer.ads = view.ads;
      }
    }
    replay.actor = killer;
    for (const hand of ['left', 'right']) {
      const event = replay.shots[replay.killerId + ':' + hand];
      if (!event || event.actionPlayed) continue;
      const age = playAt - event.at,
        cue =
          event.weapon === 'battleRifle'
            ? 'battleRifleBolt'
            : event.weapon === 'shotgun'
              ? 'shotgunPump'
              : event.weapon === 'akimbo1887'
                ? 'action1887'
                : '';
      const delay =
        event.weapon === 'battleRifle'
          ? resolveWeaponRules(rulesSystem.worldSettings, event.weapon, killer.primaryAttachments).cooldownMs *
            0.32
          : event.weapon === 'shotgun'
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
    const signature = JSON.stringify([killer.weapon, killer.primaryAttachments, killer.secondaryAttachments]);
    if (signature !== replay.weaponSignature) {
      playerSystem.currentWeapon = killer.weapon;
      modelsSystem.syncLocalWeaponModel();
      replay.weaponSignature = signature;
    }
    opticsSystem.adsWanted = !!killer.ads;
    opticsSystem.adsBlend = playerSystem.expFollow(
      opticsSystem.adsBlend,
      opticsSystem.adsWanted ? 1 : 0,
      14,
      liveDt,
    );
    graphicsSystem.camera.fov = graphicsSystem.THREE.MathUtils.lerp(
      opticsSystem.baseFov,
      loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon).adsFov,
      playerSystem.smoothstep01(opticsSystem.adsBlend),
    );
    graphicsSystem.camera.updateProjectionMatrix();
    applyReplayEnvironment(replayEnvironmentAt(playAt));
    const eyeHeight =
      graphicsSystem.THREE.MathUtils.lerp(
        mapsSystem.PLAYER_HEIGHT,
        CROUCH_HEIGHT,
        playerSystem.smoothstep01(killer.crouchBlend ?? +!!killer.crouched),
      ) -
      0.13 * (killer.slideBlend ?? +!!killer.sliding);
    graphicsSystem.camera.position.set(
      Number(killer.x) || 0,
      (Number(killer.y) || 0) + eyeHeight,
      Number(killer.z) || 0,
    );
    graphicsSystem.camera.rotation.y = Number(killer.yaw) || 0;
    let replayPitch = Number(killer.pitch) || 0;
    if (killer.bot && !replay.botTrack && Math.abs(replayPitch) < 0.001) {
      const victim = actors.get(String(replay.victim.id || ''));
      if (victim) {
        const dx = (Number(victim.x) || 0) - (Number(killer.x) || 0),
          dz = (Number(victim.z) || 0) - (Number(killer.z) || 0),
          dy = (Number(victim.y) || 0) + 1.1 - graphicsSystem.camera.position.y;
        replayPitch = Math.atan2(dy, Math.max(0.01, Math.hypot(dx, dz)));
      }
    }
    graphicsSystem.camera.rotation.x = graphicsSystem.THREE.MathUtils.clamp(replayPitch, -1.4, 1.4);
    graphicsSystem.camera.rotation.z = 0;
    viewSystem.updateWeaponView(Math.min(0.05, liveDt * rate));
    return true;
  }
  function stopReplayPlayback({ reason = 'stop', sendSkip = false } = {}) {
    const replay = replaysSystem.replayPlayback;
    if (!replay) return false;
    feedbackSystem.damageIndicators.length = 0;
    if (sendSkip && replay.kind === 'killcam' && connectionSystem.socket?.readyState === WebSocket.OPEN)
      connectionSystem.send({
        t: 'replaySkip',
      });
    for (const r of actorsSystem.remotes.values()) restoreRemoteAfterReplay(r);
    if (replaysSystem.replayLocalActor) {
      try {
        graphicsSystem.scene?.remove(replaysSystem.replayLocalActor.group);
      } catch {}
      effectsSystem.disposeObject3D(replaysSystem.replayLocalActor.group);
      replaysSystem.replayLocalActor = null;
    }
    for (const [marker, visible] of replay.saved.markerVisibility || [])
      if (marker?.sprite) marker.sprite.visible = visible;
    clearReplayTransientFx();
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
    graphicsSystem.camera.updateProjectionMatrix();
    replaysSystem.replayPlayback = null;
    modelsSystem.syncLocalWeaponModel();
    actorsSystem.updateTeammateDeathMarkers(performance.now());
    if (
      replay.kind === 'killcam' &&
      replay.saved.returnPaused &&
      matchSystem.matchState.status !== MATCH_STATUS.ENDED
    )
      lifecycleSystem.shell.pause('replay-return');
    hudSystem.hudLastDraw = 0;
    diagnosticsSystem.diagnosticsVisualEvent('replay_stopped', {
      kind: replay.kind,
      reason: String(reason || 'stop'),
    });
    return true;
  }
  function skipReplayPlayback() {
    if (replaysSystem.replayPlayback?.kind !== 'killcam') return false;
    return stopReplayPlayback({
      reason: 'skip',
      sendSkip: true,
    });
  }
  function clearReplayState() {
    replaysSystem.replayPending = null;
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
    const weapon = WEAPON_SPECS[replay.weapon]?.name || String(replay.weapon || 'WEAPON').toUpperCase(),
      detail = [
        weapon,
        replay.headshot ? 'HEADSHOT' : '',
        replay.distance >= 1 ? `${replay.distance.toFixed(1)} m` : '',
        (Number(replay.currentRate) || 1) < 0.999 ? `SLOW ${Number(replay.currentRate || 1).toFixed(1)}×` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    drawMatchReplay(c, {
      ...overlaysSystem.matchCanvasOptions(),
      title: replay.kind === 'final' ? 'FINAL KILL' : 'KILLCAM',
      players: `${replay.attacker.name || 'Player'} → ${replay.victim.name || 'Player'}`,
      detail,
      progress: replayProgress(),
      canSkip: replay.kind === 'killcam',
    });
  }
  function drawReplayPendingHud(c, w, h) {
    if (replaysSystem.replayPending?.kind !== 'final') return;
    drawMatchNotice(c, {
      ...overlaysSystem.matchCanvasOptions(),
      title: 'FINAL KILL',
      lines: ['PREPARING REPLAY'],
      backdrop: true,
    });
  }
  function updateRemoteTarget(r, player, instant = false) {
    const now = performance.now(),
      x = Number(player.x) || 0,
      y = Number(player.y) || 0,
      z = Number(player.z) || 0,
      serverAt = Number.isFinite(Number(player.at)) ? Number(player.at) : matchSystem.serverNow(),
      elapsed = Math.max(0.016, (serverAt - r.lastNetServerAt) / 1000),
      dist = Math.hypot(x - r.lastNetX, z - r.lastNetZ);
    if (Number.isFinite(Number(player.at))) snapshotSystem.observeRemoteNetworkTime(player.at);
    snapshotSystem.pushRemoteSnapshot(
      r,
      {
        ...player,
        at: serverAt,
      },
      {
        reset: instant,
      },
    );
    r.moveSpeed = graphicsSystem.THREE.MathUtils.lerp(r.moveSpeed, Math.min(16, dist / elapsed), 0.55);
    if (Object.prototype.hasOwnProperty.call(player, 'ladderId')) {
      if (player.ladderId) {
        if (!r.ladder || String(r.ladder.id) !== String(player.ladderId))
          r.ladder = {
            id: String(player.ladderId),
            seq: 0,
            phase: 'climb',
            entry: '',
          };
      } else r.ladder = null;
    }
    r.airborne = !!r.ladder || y > mapsSystem.worldSupportHeight(x, z, y) + 0.08;
    r.ads = player.ads ?? r.ads;
    r.crouched = player.crouched ?? r.crouched;
    r.lastNetAt = now;
    r.lastNetServerAt = serverAt;
    r.lastNetX = x;
    r.lastNetY = y;
    r.lastNetZ = z;
    r.target.set(x, y, z);
    r.targetYaw = Number(player.yaw) || 0;
    if (Number.isFinite(Number(player.pitch))) r.targetPitch = Number(player.pitch);
    r.lastSeen = now;
    if (Object.hasOwn(player, 'reloadAt')) {
      r.reloadUntil = Number(player.reloadAt) || 0;
      r.reloadWeapon = player.reloadWeapon || r.weapon;
      r.reloadStartedAt = r.reloadUntil
        ? r.reloadUntil -
          resolveWeaponRules(
            rulesSystem.worldSettings,
            r.reloadWeapon,
            effectsSystem.remoteAttachmentsForWeapon(r, r.reloadWeapon),
          ).reloadMs
        : 0;
    }
    if (instant) {
      r.drive = null;
      r.group.position.copy(r.target);
      r.group.rotation.y = r.targetYaw;
    }
  }
  function upsertRemote(player, instant = false) {
    if (player?.infected !== undefined)
      infectionSystem.infectionActorStates.set(player.id, {
        ...infectionPublicState(player),
        infected: !!player.infected,
      });
    if (!player?.id) return;
    if (identitySystem.samePlayerId(player.id, identitySystem.clientId)) {
      for (const [id] of actorsSystem.remotes) {
        if (identitySystem.samePlayerId(id, identitySystem.clientId)) actorsSystem.removeRemote(id);
      }
      return;
    }
    let r = actorsSystem.remotes.get(player.id);
    if (!r) {
      r = actorsSystem.makeRemote(player);
      actorsSystem.remotes.set(player.id, r);
    }
    const oldTeam = r.team,
      oldBot = !!r.bot,
      oldZombie = !!r.zombie,
      oldName = r.name,
      oldHp = Number(r.hp) || 0,
      nextTeam = normalizeTeam(player.team || r.team),
      nextBot = !!player.bot,
      nextZombie = !!(player.zombie || player.infected),
      nextName = player.name || r.name,
      nextHp = player.hp ?? r.hp;
    const oldBossPhase = r.bossPhase;
    for (const key of [
      'bossKind',
      'bossPhase',
      'bossPhaseStartedAt',
      'bossPhaseEndsAt',
      'bossAttackYaw',
      'bossAttackWidth',
      'bossAttackDistance',
      'weakpointUntil',
    ])
      if (Object.hasOwn(player, key)) r[key] = player[key];
    if (r.boss && oldBossPhase !== r.bossPhase) {
      const pos = r.group.position;
      if (r.bossPhase === 'windup')
        soundSystem.playSpatialCue('semtexBeep', pos.x, pos.y, pos.z, 35, 0.6, {
          playbackRate: r.bossKind === 'ravager' ? 1.3 : 0.65,
        });
      else if (r.bossPhase === 'attack')
        soundSystem.playSpatialCue(r.bossKind === 'ravager' ? 'slide' : 'land', pos.x, pos.y, pos.z, 40, 1, {
          playbackRate: 0.7,
        });
    }
    r.boss = !!player.boss;
    r.bossScale = actorScale(player);
    r.bossAttackReach = Number(player.bossAttackReach) || r.bossAttackReach || 2.6;
    r.bossWindupMs = Number(player.bossWindupMs) || r.bossWindupMs || 1100;
    r.model.scale.set(r.bossScale, r.model.scale.y, r.bossScale);
    r.name = nextName;
    r.bot = nextBot;
    r.zombie = nextZombie;
    r.attackAt = Number(player.attackAt) || r.attackAt || 0;
    r.telegraphUntil = Number(player.telegraphUntil) || 0;
    r.maxHp = Number(player.maxHp) || r.maxHp;
    r.team = nextTeam;
    r.admin = player.admin ?? r.admin;
    r.weapon = player.weapon || r.weapon;
    if (infectionSystem.activePrimaryWeaponAllowed(player.primaryWeapon))
      r.primaryWeapon = player.primaryWeapon;
    if (SECONDARY_WEAPONS.includes(player.secondaryWeapon)) r.secondaryWeapon = player.secondaryWeapon;
    if (Object.prototype.hasOwnProperty.call(player, 'primaryAttachments'))
      r.primaryAttachments = normalizeWeaponAttachments(r.primaryWeapon, player.primaryAttachments);
    if (Object.prototype.hasOwnProperty.call(player, 'secondaryAttachments'))
      r.secondaryAttachments = normalizeWeaponAttachments(r.secondaryWeapon, player.secondaryAttachments);
    if (player.ammo)
      r.ammo = {
        ...player.ammo,
      };
    r.hp = nextHp;
    r.kills = Number(player.kills ?? r.kills) || 0;
    r.deaths = Number(player.deaths ?? r.deaths) || 0;
    r.godMode = player.godMode ?? r.godMode;
    if (
      player.traversal &&
      typeof player.traversal === 'object' &&
      Number(player.traversal.seq) !== Number(r.traversal?.seq)
    )
      r.traversal = traversalSystem.traversalPlanFromServer({
        id: player.id,
        accepted: true,
        ...player.traversal,
      });
    else if (player.bot && player.traversal === null) r.traversal = null;
    if (player.ladder && typeof player.ladder === 'object')
      r.ladder = traversalSystem.ladderStateFromServer(player.ladder);
    else if (player.ladder === null) r.ladder = null;
    if (r.godRing) r.godRing.visible = !!r.godMode;
    const identityChanged = oldTeam !== nextTeam || oldBot !== nextBot || oldZombie !== nextZombie;
    if (identityChanged)
      avatarsSystem.applyRemoteIdentityVisual(r, {
        team: nextTeam,
        bot: nextBot,
        zombie: nextZombie,
        name: nextName,
        source: 'network_identity',
      });
    else if (oldName !== nextName)
      avatarsSystem.syncRemoteRelationshipVisual(r, {
        forceTag: true,
        source: 'name',
      });
    effectsSystem.syncRemoteWeapon(r);
    updateRemoteTarget(r, player, instant);
    if (oldHp > 0 && Number(r.hp) <= 0) actorsSystem.createTeammateDeathMarker(r, player);
    else if (oldHp <= 0 && Number(r.hp) > 0)
      diagnosticsSystem.diagnosticsVisualEvent('remote_respawn', {
        id: String(r.id || ''),
        team: String(r.team || ''),
        teamLabel: teamLabel(r.team),
        bot: !!r.bot,
        hp: Number(r.hp) || 0,
      });
    avatarsSystem.updateRemoteNameTagPresentation(r);
  }
  Object.assign(replaysSystem, {
    captureReplayFrame,
    replayEventTime,
    recordReplayEvent,
    recordReplayShot,
    recordReplayDetonation,
    scheduleReplayFromKill,
    maybeStartPendingReplay,
    replayWeaponPose,
    updateReplayPlayback,
    stopReplayPlayback,
    skipReplayPlayback,
    clearReplayState,
    replayProgress,
    drawReplayHud,
    drawReplayPendingHud,
    updateRemoteTarget,
    upsertRemote,
  });
}
