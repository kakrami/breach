export function createStatePackets({
  replaysSystem,
  infectionSystem,
  moonSystem,
  identitySystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  predictionSystem,
  traversalSystem,
  metricsSystem,
  actorsSystem,
  lobbySystem,
  lifecycleSystem,
}) {
  return {
    moonSupply: (m) => moonSystem.syncMoonSupply(m),
    moonSupplyClaim: (m) => moonSystem.applyMoonSupplyClaim(m),
    state(m) {
      const r = actorsSystem.remotes.get(m.id);
      if (r) actorsSystem.updateRemoteTarget(r, m);
    },
    traverse(m) {
      if (identitySystem.samePlayerId(m.id, identitySystem.clientId) && m.accepted === false)
        metricsSystem.recordNetReject('traverse', m.reason || 'rejected');
      traversalSystem.handleTraversalMessage(m);
    },
    ladder(m) {
      if (identitySystem.samePlayerId(m.id, identitySystem.clientId) && m.accepted === false)
        metricsSystem.recordNetReject('ladder', m.reason || m.action);
      traversalSystem.handleLadderMessage(m);
    },
    motion: (m) => predictionSystem.applyServerCorrection(m),
    correction: (m) => predictionSystem.applyServerCorrection(m),
    botState(m) {
      metricsSystem.recordBotArrival?.(m.at);
      for (const b of m.bots || [])
        actorsSystem.upsertRemote(
          {
            ...b,
            at: m.at,
          },
          false,
        );
    },
    kill: (m) => matchSystem.handleKill(m),
    replaySkip(m) {
      if(replaysSystem.acknowledgeReplayRelease?.(m) && Number.isFinite(Number(m.respawnAt))){
        playerSystem.replayDeathAt=0;
        playerSystem.wastedUntil=Number(m.respawnAt);
      }
    },
    pong(m) {
      if(lifecycleSystem?.shell.inLobby&&Array.isArray(m.lobbyPlayers))
        lobbySystem?.reconcileLobbyHumans?.(m.lobbyPlayers);
      const echoed = Number(m.clientAt) || connectionSystem.lastPingLocalAt;
      if (echoed && Number.isFinite(Number(m.at))) {
        const received = Date.now(),
          mid = echoed + (received - echoed) / 2,
          estimate = Number(m.at) - mid;
        connectionSystem.movementWatch.observeHeartbeat(received - echoed);
        metricsSystem.recordNetPong(echoed, received, m.net, m.net?.clientBufferBytes ?? null);
        connectionSystem.serverClockOffset = connectionSystem.serverClockOffset * 0.7 + estimate * 0.3;
      }
    },
    health(m) {
      if (m.id === identitySystem.clientId) {
        playerSystem.hp = Math.max(0, Math.min(infectionSystem.localMaxHp, Number(m.hp) || 0));
        playerSystem.syncLocalStatus();
      } else {
        const r = actorsSystem.remotes.get(m.id);
        if (r) r.hp = Math.max(0, Number(m.hp) || 0);
      }
    },
    hit: (m) => matchSystem.handleHit(m),
    respawn(m) {
      if (m.player?.id && m.player.hp > 0)
        replaysSystem.recordReplayEvent({
          type: 'respawn',
          actorId: m.player.id,
          at: m.at ?? matchSystem.serverNow(),
        });
      matchSystem.handleRespawn(m.player);
    },
  };
}
