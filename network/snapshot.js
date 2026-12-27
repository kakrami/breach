import { roleMovement } from '../actor-rules.js?v=4.14.104';
export function installSnapshotSystem({
  mapsSystem, replaysSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  identitySystem,
  matchSystem,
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
  let viewDelay, delayMean, jitter, sampleCount, observedAt;
  snapshotSystem.pendingGameSnapshot = null;
  snapshotSystem.localDrive = null;
  function gameSnapshot(self, players = [], bots = [], at = undefined, resupplyZones = undefined) {
    const stamp = Number(at),
      mark = (p) =>
        p && Number.isFinite(stamp) && !Number.isFinite(Number(p.at))
          ? {
              ...p,
              at: stamp,
            }
          : p;
    return {
      session:matchSystem?.matchState?.sessionId,
      mapId:mapsSystem?.currentMapId, geometry:mapsSystem?.detailBaseGeometry,
      botRosterAt: Number.isFinite(stamp) ? stamp : -Infinity,
      self: mark(self) || null,
      players: Array.isArray(players) ? players.map(mark) : [],
      bots: Array.isArray(bots) ? bots.map(mark) : [],
      ...(Array.isArray(resupplyZones) ? { resupplyZones: resupplyZones.map(zone => ({ ...zone })) } : {}),
    };
  }
  // Events received while the renderer starts belong to the pending round.
  // Merge by identity and never recreate a departed player from a late pose.
  function updatePendingSnapshot(m) {
    const pending = snapshotSystem.pendingGameSnapshot;
    if (!pending) return false;
    const merge = (row, allowJoin = true) => {
      if (!row?.id) return;
      const list = m.t === 'botState' || m.t === 'bots' || row.bot ? pending.bots : pending.players;
      const i = list.findIndex((p) => p.id === row.id);
      const local = identitySystem.samePlayerId(row.id, identitySystem.clientId);
      if (i < 0 && !local && !allowJoin) return;
      const old = local ? pending.self : list[i];
      const at = row.at ?? m.at ?? old?.at;
      if (old && at < old.at) return;
      const next = { ...old, ...row, at };
      if (i >= 0) list[i] = next;
      else if (!local) list.push(next);
      if (local) pending.self = next;
    };
    // Consume live-only events here. Roster changes also go to the lobby.
    if (m.t === 'tacticalPulseEffect' && pending.self) {
      if (m.kind === 'disrupt' || m.kind === 'cleanse')
        pending.self.equipmentDisruptedUntil = m.kind === 'disrupt' ? Number(m.until) || 0 : 0;
      return true;
    }
    if (m.t === 'loadout' && m.action === 'supplyPulse' && pending.self) {
      pending.self.ammo = m.ammo;
      return true;
    }

    if (m.t === 'killstreakState' && pending.self) {
      pending.self.killstreak = { ...m };
      return false;
    }
    if (m.t === 'killstreakFx' && m.kind === 'resupply') {
      const zones = pending.resupplyZones ||= [];
      const index = zones.findIndex(zone => zone.id === m.id);
      if (m.phase === 'start') {
        if (index < 0) zones.push({ ...m, quiet: true });
        return true;
      }
      if (m.phase === 'end' || m.phase === 'claimed') {
        if (index >= 0) zones.splice(index, 1);
        // Also apply the live cleanup if a renderer already exists.
        return false;
      }
      if (m.phase === 'receipt' && index >= 0) zones[index].claimedLocally = true;
    }
    if (m.t === 'loadout' && m.action === 'loadout' && m.accepted !== false && pending.self) {
      const rev = Math.max(0, Number(m.rev) || 0);
      if (rev >= (pending.loadoutRev || 0)) {
        pending.loadoutRev = rev;
        for (const key of ['activeClassId', 'pendingClassId', 'loadoutClasses', 'weapon', 'primaryWeapon',
          'secondaryWeapon', 'primaryAttachments', 'secondaryAttachments', 'tactical', 'lethal', 'melee',
          'ammo', 'equipment', 'pendingLoadout', 'reloadAt', 'reloadWeapon'])
          if (Object.hasOwn(m,key)) pending.self[key] = m[key];
      }
    }
    if (m.t === 'loadout' && m.action === 'resupply' && pending.self) {
      // The welcome inventory can become stale while the engine loads. Preserve
      // any authoritative supply refill for the eventual respawn/snapshot merge.
      Object.assign(pending.self, { ammo: m.ammo, equipment: m.equipment,
        reloadAt: m.reloadAt, reloadWeapon: m.reloadWeapon });
    }
    if (m.t === 'botState' || m.t === 'bots') {
      if (Number.isFinite(m.at)) {
        if (m.at < pending.botRosterAt) return true;
        pending.botRosterAt = m.at;
      }
      const bots = m.bots || [];
      const ids = new Set(bots.map((b) => b.id));
      pending.bots = pending.bots.filter((b) => ids.has(b.id));
      for (const bot of bots) merge(bot);
      return m.t === 'botState';
    }
    if (m.t === 'hit' || m.t === 'health') {
      const id = m.target ?? m.id;
      const patch = { id, hp: m.hp, bot: pending.bots.some((b) => b.id === id) };
      if (m.respawnAt != null) patch.wastedUntil = m.respawnAt;
      if(m.replayDeathAt!=null)patch.replayDeathAt=m.replayDeathAt;
      if (m.wasted) patch.ufoDeath = m.weapon === 'ufo';
      if (m.hp > 0) patch.ufoDeath = false;
      if (m.armor != null) patch.armor = m.armor;
      merge(patch, false);
      return true;
    }
    if (m.t === 'kill') {
      merge(m.attacker, false);
      merge(m.victim, false);
      return true;
    }
    if (m.t === 'leave') pending.players = pending.players.filter((p) => p.id !== m.id);
    if (m.t === 'state') merge(m, false);
    if (m.player) merge(m.player);
    return m.t === 'respawn' || m.t === 'state';
  }
  function applyGameSnapshot(snapshot, { resetRound = false } = {}) {
    if (!graphicsSystem.engineReady || !movementSystem.position || !snapshot) return false;
    if (snapshot.session!==matchSystem?.matchState?.sessionId ||
        snapshot.mapId!==mapsSystem?.currentMapId || snapshot.geometry!==mapsSystem?.detailBaseGeometry ||
        (snapshotSystem.pendingGameSnapshot && snapshot!==snapshotSystem.pendingGameSnapshot)) return false;
    if (mapsSystem && !mapsSystem.ensureWorldReady()) return false;
    if (snapshot === snapshotSystem.pendingGameSnapshot) snapshotSystem.pendingGameSnapshot = null;
    if (resetRound) {
      snapshotSystem.localDrive=null;
      resetRemoteNetworkTiming();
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
    if (self) { matchSystem.handleRespawn(self); if(self.killstreak) rewardsSystem.applyKillstreakState?.(self.killstreak); }
    for (const player of snapshot.players) {
      if (player?.id && !identitySystem.samePlayerId(player.id, identitySystem.clientId))
        actorsSystem.upsertRemote(player, true);
    }
    for (const bot of snapshot.bots) actorsSystem.upsertRemote(bot, true);
    if (Array.isArray(snapshot.resupplyZones))
      rewardEffectsSystem.restoreResupplyZones(snapshot.resupplyZones);
    lobbySystem.syncPauseContext();
    return true;
  }
  function currentRemoteViewDelayMs() {
    return graphicsSystem.THREE.MathUtils.clamp(
      viewDelay,
      tuningSystem.REMOTE_INTERPOLATION_MIN_MS,
      tuningSystem.REMOTE_INTERPOLATION_MAX_MS,
    );
  }
  function resetRemoteNetworkTiming() {
    viewDelay = tuningSystem.REMOTE_INTERPOLATION_MS;
    delayMean = tuningSystem.REMOTE_INTERPOLATION_MS;
    jitter = 0;
    sampleCount = 0;
    observedAt = -Infinity;
  }
  function observeRemoteNetworkTime(value) {
    const at = Number(value);
    // A bot batch is one observation, regardless of roster size.
    if (!Number.isFinite(at) || at <= observedAt) return;
    observedAt = at;
    const age = graphicsSystem.THREE.MathUtils.clamp(matchSystem.serverNow() - at, 0, 360);
    if (sampleCount === 0) {
      delayMean = age;
      jitter = 0;
      viewDelay = graphicsSystem.THREE.MathUtils.clamp(
        Math.max(tuningSystem.REMOTE_INTERPOLATION_MS, age + 18),
        tuningSystem.REMOTE_INTERPOLATION_MIN_MS,
        tuningSystem.REMOTE_INTERPOLATION_MAX_MS,
      );
    } else {
      const previousMean = delayMean;
      delayMean = graphicsSystem.THREE.MathUtils.lerp(delayMean, age, 0.08);
      jitter = graphicsSystem.THREE.MathUtils.lerp(jitter, Math.abs(age - previousMean), 0.12);
      const desired = graphicsSystem.THREE.MathUtils.clamp(
        delayMean + Math.max(18, jitter * 1.6),
        tuningSystem.REMOTE_INTERPOLATION_MIN_MS,
        tuningSystem.REMOTE_INTERPOLATION_MAX_MS,
      );
      viewDelay = graphicsSystem.THREE.MathUtils.lerp(viewDelay, desired, sampleCount < 4 ? 0.45 : 0.08);
    }
    sampleCount = Math.min(100000, sampleCount + 1);
  }
  function pushRemoteSnapshot(r, player, { reset = false } = {}) {
    const history = r.snapshots;
    const stamped = Number.isFinite(player.at);
    const at = stamped ? player.at : matchSystem.serverNow();
    const previous = reset ? null : history.at(-1);
    // Validate once, before changing any state consumed by collision, drawing or replay.
    if (previous && at < previous.at) return null;
    if (stamped) observeRemoteNetworkTime(at);
    const sample = {
      at,
      x: Number.isFinite(player.x) ? player.x : (previous?.x ?? 0),
      y: Number.isFinite(player.y) ? player.y : (previous?.y ?? 0),
      z: Number.isFinite(player.z) ? player.z : (previous?.z ?? 0),
      yaw: Number.isFinite(player.yaw) ? player.yaw : (previous?.yaw ?? 0),
      pitch: Number.isFinite(player.pitch) ? player.pitch : (previous?.pitch ?? 0),
      ads: player.ads ?? previous?.ads ?? r.ads,
      aimBlend: Number.isFinite(player.adsAmount) ? player.adsAmount : undefined,
      crouched: player.crouched ?? previous?.crouched ?? r.crouched,
      sprinting: player.sprinting ?? previous?.sprinting ?? r.sprinting,
      sliding: player.sliding ?? previous?.sliding ?? r.sliding,
    };
    if (reset) history.length = 0;
    if (previous?.at === at) history[history.length - 1] = sample;
    else history.push(sample);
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
        aimBlend: Number.isFinite(a.aimBlend) && Number.isFinite(b.aimBlend)
          ? graphicsSystem.THREE.MathUtils.lerp(a.aimBlend, b.aimBlend, t) : undefined,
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
    updatePendingSnapshot,
    applyGameSnapshot,
    currentRemoteViewDelayMs,
    resetRemoteNetworkTiming,
    pushRemoteSnapshot,
    remoteSnapshotAt,
  });
}
