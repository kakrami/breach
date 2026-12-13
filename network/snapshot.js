import { roleMovement } from '../actor-rules.js?v=3.0.0';
export function installSnapshotSystem({
  replaysSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  identitySystem,
  matchSystem,
  playerSystem,
  movementSystem,
  feedbackSystem,
  actorsSystem,
  lobbySystem,
  snapshotSystem,
  effectsSystem,
  rewardsSystem,
  rewardEffectsSystem,
  viewSystem,
}) {
  snapshotSystem.pendingGameSnapshot = null;
  snapshotSystem.localDrive = null;
  function gameSnapshot(self, players = [], bots = [], at = undefined) {
    const stamp = Number(at),
      mark = (p) =>
        p && Number.isFinite(stamp) && !Number.isFinite(Number(p.at))
          ? {
              ...p,
              at: stamp,
            }
          : p;
    return {
      self: mark(self) || null,
      players: Array.isArray(players) ? players.map(mark) : [],
      bots: Array.isArray(bots) ? bots.map(mark) : [],
    };
  }
  function applyGameSnapshot(snapshot, { resetRound = false } = {}) {
    if (!graphicsSystem.engineReady || !movementSystem.position || !snapshot) return false;
    if (resetRound) {
      replaysSystem.clearReplayState();
      feedbackSystem.killFeed.length = 0;
      effectsSystem.clearBullets();
      effectsSystem.clearRocketTrailPuffs();
      effectsSystem.clearThrowables();
      effectsSystem.clearSceneEffects();
      effectsSystem.clearSmokeClouds();
      rewardEffectsSystem.clearKillstreakFx();
      rewardsSystem.resetKillstreakClientState();
    }
    actorsSystem.clearRemotes();
    actorsSystem.clearTeammateDeathMarkers();
    const self =
      snapshot.self || snapshot.players.find((player) => player?.id === identitySystem.clientId) || null;
    if (self) matchSystem.handleRespawn(self);
    for (const player of snapshot.players) {
      if (player?.id && !identitySystem.samePlayerId(player.id, identitySystem.clientId))
        replaysSystem.upsertRemote(player, true);
    }
    for (const bot of snapshot.bots) replaysSystem.upsertRemote(bot, true);
    lobbySystem.syncPauseContext();
    return true;
  }
  function currentRemoteViewDelayMs() {
    return graphicsSystem.THREE.MathUtils.clamp(
      playerSystem.remoteViewDelayMs,
      tuningSystem.REMOTE_INTERPOLATION_MIN_MS,
      tuningSystem.REMOTE_INTERPOLATION_MAX_MS,
    );
  }
  function resetRemoteNetworkTiming() {
    playerSystem.remoteViewDelayMs = tuningSystem.REMOTE_INTERPOLATION_MS;
    playerSystem.remoteDelayMeanMs = tuningSystem.REMOTE_INTERPOLATION_MS;
    playerSystem.remoteDelayJitterMs = 0;
    playerSystem.remoteDelaySamples = 0;
  }
  function observeRemoteNetworkTime(value) {
    const at = Number(value);
    if (!Number.isFinite(at)) return;
    const age = graphicsSystem.THREE.MathUtils.clamp(matchSystem.serverNow() - at, 0, 360);
    if (playerSystem.remoteDelaySamples === 0) {
      playerSystem.remoteDelayMeanMs = age;
      playerSystem.remoteDelayJitterMs = 0;
      playerSystem.remoteViewDelayMs = graphicsSystem.THREE.MathUtils.clamp(
        Math.max(tuningSystem.REMOTE_INTERPOLATION_MS, age + 18),
        tuningSystem.REMOTE_INTERPOLATION_MIN_MS,
        tuningSystem.REMOTE_INTERPOLATION_MAX_MS,
      );
    } else {
      const previousMean = playerSystem.remoteDelayMeanMs;
      playerSystem.remoteDelayMeanMs = graphicsSystem.THREE.MathUtils.lerp(
        playerSystem.remoteDelayMeanMs,
        age,
        0.08,
      );
      playerSystem.remoteDelayJitterMs = graphicsSystem.THREE.MathUtils.lerp(
        playerSystem.remoteDelayJitterMs,
        Math.abs(age - previousMean),
        0.12,
      );
      const desired = graphicsSystem.THREE.MathUtils.clamp(
        playerSystem.remoteDelayMeanMs + Math.max(18, playerSystem.remoteDelayJitterMs * 1.6),
        tuningSystem.REMOTE_INTERPOLATION_MIN_MS,
        tuningSystem.REMOTE_INTERPOLATION_MAX_MS,
      );
      playerSystem.remoteViewDelayMs = graphicsSystem.THREE.MathUtils.lerp(
        playerSystem.remoteViewDelayMs,
        desired,
        playerSystem.remoteDelaySamples < 4 ? 0.45 : 0.08,
      );
    }
    playerSystem.remoteDelaySamples = Math.min(100000, playerSystem.remoteDelaySamples + 1);
  }
  function pushRemoteSnapshot(r, player, { reset = false } = {}) {
    const history = r.snapshots || (r.snapshots = []),
      at = Number.isFinite(Number(player.at)) ? Number(player.at) : matchSystem.serverNow();
    const sample = {
      at,
      x: Number(player.x) || 0,
      y: Number(player.y) || 0,
      z: Number(player.z) || 0,
      yaw: Number(player.yaw) || 0,
      pitch: Number.isFinite(Number(player.pitch)) ? Number(player.pitch) : Number(r.targetPitch) || 0,
      ads: player.ads ?? r.ads,
      crouched: player.crouched ?? r.crouched,
      sprinting: player.sprinting ?? r.sprinting,
      sliding: player.sliding ?? r.sliding,
    };
    if (reset) history.length = 0;
    const previous = history[history.length - 1];
    if (previous && sample.at <= previous.at) {
      if (Math.abs(sample.at - previous.at) <= 2) history[history.length - 1] = sample;
      return sample;
    }
    history.push(sample);
    const cutoff = sample.at - tuningSystem.REMOTE_HISTORY_MS;
    while (
      history.length > 2 &&
      (history[0].at < cutoff || history.length > tuningSystem.REMOTE_HISTORY_MAX_SAMPLES)
    )
      history.shift();
    return sample;
  }
  function remoteSnapshotAt(r, renderAt) {
    const history = r.snapshots || [];
    if (!history.length) return null;
    if (history.length === 1)
      return {
        ...history[0],
      };
    if (renderAt <= history[0].at)
      return {
        ...history[0],
      };
    for (let i = 1; i < history.length; i++) {
      const b = history[i];
      if (renderAt > b.at) continue;
      const a = history[i - 1],
        span = Math.max(1, b.at - a.at),
        t = graphicsSystem.THREE.MathUtils.clamp((renderAt - a.at) / span, 0, 1),
        yawDelta = viewSystem.normalizeAngle(b.yaw - a.yaw);
      return {
        at: renderAt,
        x: graphicsSystem.THREE.MathUtils.lerp(a.x, b.x, t),
        y: graphicsSystem.THREE.MathUtils.lerp(a.y, b.y, t),
        z: graphicsSystem.THREE.MathUtils.lerp(a.z, b.z, t),
        yaw: a.yaw + yawDelta * t,
        pitch: graphicsSystem.THREE.MathUtils.lerp(Number(a.pitch) || 0, Number(b.pitch) || 0, t),
        ads: t < 0.5 ? a.ads : b.ads,
        crouched: t < 0.5 ? a.crouched : b.crouched,
        sprinting: t < 0.5 ? a.sprinting : b.sprinting,
        sliding: t < 0.5 ? a.sliding : b.sliding,
      };
    }
    const b = history[history.length - 1],
      a = history[history.length - 2],
      sourceSpan = Math.max(1, b.at - a.at),
      extra = Math.min(tuningSystem.REMOTE_EXTRAPOLATION_MAX_MS, Math.max(0, renderAt - b.at));
    if (extra <= 0)
      return {
        ...b,
      };
    const seconds = sourceSpan / 1000,
      extrapSec = extra / 1000,
      maxPlanar = Math.max(
        4,
        roleMovement(
          rulesSystem.movementSettings,
          rulesSystem.currentGameMode(),
          {
            infected: r.zombie,
          },
          matchSystem.serverNow(),
        ).runSpeed * 1.35,
      ),
      vx = graphicsSystem.THREE.MathUtils.clamp((b.x - a.x) / seconds, -maxPlanar, maxPlanar),
      vz = graphicsSystem.THREE.MathUtils.clamp((b.z - a.z) / seconds, -maxPlanar, maxPlanar),
      vy = graphicsSystem.THREE.MathUtils.clamp((b.y - a.y) / seconds, -13, 9),
      yawRate = graphicsSystem.THREE.MathUtils.clamp(viewSystem.normalizeAngle(b.yaw - a.yaw) / seconds, -7, 7);
    return {
      at: b.at + extra,
      x: b.x + vx * extrapSec,
      y: b.y + vy * extrapSec,
      z: b.z + vz * extrapSec,
      yaw: b.yaw + yawRate * extrapSec,
      pitch: Number(b.pitch) || 0,
      ads: b.ads,
      crouched: b.crouched,
      sprinting: b.sprinting,
      sliding: b.sliding,
    };
  }
  Object.assign(snapshotSystem, {
    gameSnapshot,
    applyGameSnapshot,
    currentRemoteViewDelayMs,
    resetRemoteNetworkTiming,
    observeRemoteNetworkTime,
    pushRemoteSnapshot,
    remoteSnapshotAt,
  });
}
