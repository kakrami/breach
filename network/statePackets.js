export function installStatePacketsSystem({
  replaysSystem,
  infectionSystem,
  moonSystem,
  identitySystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  predictionSystem,
  feedbackSystem,
  traversalSystem,
  metricsSystem,
  actorsSystem,
  minimapSystem,
  statePacketsSystem,
}) {
  function onPacketMoonSupplyMessage(m) {
    moonSystem.syncMoonSupply(m);
    return;
  }
  function onPacketMoonSupplyClaimMessage(m) {
    moonSystem.applyMoonSupplyClaim(m);
    return;
  }
  function onPacketStateMessage(m) {
    const r = actorsSystem.remotes.get(m.id);
    if (r) replaysSystem.updateRemoteTarget(r, m);
    return;
  }
  function onPacketTraverseMessage(m) {
    if (identitySystem.samePlayerId(m.id, identitySystem.clientId) && m.accepted === false)
      metricsSystem.recordNetReject('traverse', m.reason || 'rejected');
    traversalSystem.handleTraversalMessage(m);
    return;
  }
  function onPacketLadderMessage(m) {
    if (identitySystem.samePlayerId(m.id, identitySystem.clientId) && m.accepted === false)
      metricsSystem.recordNetReject('ladder', m.reason || m.action);
    traversalSystem.handleLadderMessage(m);
    return;
  }
  function onPacketCorrectionMessage(m) {
    predictionSystem.applyServerCorrection(m);
    return;
  }
  function onPacketBotStateMessage(m) {
    for (const b of m.bots || [])
      replaysSystem.upsertRemote(
        {
          ...b,
          at: m.at,
        },
        false,
      );
    return;
  }
  function onPacketKillMessage(m) {
    minimapSystem.handleKill(m);
    return;
  }
  function onPacketReplaySkipMessage(m) {
    if (m.accepted && Number.isFinite(Number(m.respawnAt)))
      playerSystem.wastedUntil = Math.min(playerSystem.wastedUntil || Number(m.respawnAt), Number(m.respawnAt));
    return;
  }
  function onPacketPongMessage(m) {
    const echoed = Number(m.clientAt) || connectionSystem.lastPingLocalAt;
    if (echoed && Number.isFinite(Number(m.at))) {
      const received = Date.now(),
        mid = echoed + (received - echoed) / 2,
        estimate = Number(m.at) - mid;
      connectionSystem.movementWatch.observeHeartbeat(received - echoed);
      metricsSystem.recordNetPong(echoed, received, m.net);
      connectionSystem.serverClockOffset = connectionSystem.serverClockOffset * 0.7 + estimate * 0.3;
    }
    return;
  }
  function onPacketHealthMessage(m) {
    if (m.id === identitySystem.clientId) {
      playerSystem.hp = Math.max(0, Math.min(infectionSystem.localMaxHp, Number(m.hp) || 0));
      playerSystem.syncLocalStatus();
    } else {
      const r = actorsSystem.remotes.get(m.id);
      if (r) r.hp = Math.max(0, Number(m.hp) || 0);
    }
    return;
  }
  function onPacketHitMessage(m) {
    feedbackSystem.handleHit(m);
    return;
  }
  function onPacketRespawnMessage(m) {
    matchSystem.handleRespawn(m.player);
    return;
  }
  Object.assign(statePacketsSystem, {
    onPacketMoonSupplyMessage,
    onPacketMoonSupplyClaimMessage,
    onPacketStateMessage,
    onPacketTraverseMessage,
    onPacketLadderMessage,
    onPacketCorrectionMessage,
    onPacketBotStateMessage,
    onPacketKillMessage,
    onPacketReplaySkipMessage,
    onPacketPongMessage,
    onPacketHealthMessage,
    onPacketHitMessage,
    onPacketRespawnMessage,
  });
}
