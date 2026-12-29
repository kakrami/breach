import { createSessionNetworkOwner, createMovementWatch } from '../session-network.js?v=4.14.129';
import { INFECTION_ROUND_INTENTS } from '../infection-rules.js?v=4.14.129';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.129';
export function installConnectionSystem({
  widgetsSystem,
  rewardEffectsSystem,
  builderSystem,
  rulesSystem,
  identitySystem,
  connectionSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  predictionSystem,
  feedbackSystem,
  traversalSystem,
  metricsSystem,
  diagnosticsSystem,
  actorsSystem,
  benchmarkSystem,
  lifecycleSystem,
  roomsSystem,
  navigationSystem,
}) {
  let initialConnectionSerial, SIM_HEARTBEAT_MS, SIM_LEADER_STALE_MS;
  connectionSystem.socket = null;
  connectionSystem.reconnectTimer = null;
  connectionSystem.reconnectAttempt = 0;
  connectionSystem.connectGeneration = 0;
  connectionSystem.reconnectController = null;
  connectionSystem.rejoin = null;
  connectionSystem.rejoinDeadline = null;
  connectionSystem.holdPing = null;
  connectionSystem.movementSync = false;
  connectionSystem.initialConnectionAttempt = null;
  initialConnectionSerial = 0;
  connectionSystem.INITIAL_CONNECTION_TIMEOUT_MS = 15000;
  connectionSystem.lastStateSent = 0;
  connectionSystem.lastPingLocalAt = 0;
  connectionSystem.serverClockOffset = 0;
  SIM_HEARTBEAT_MS = 33;
  SIM_LEADER_STALE_MS = 750;
  connectionSystem.lastSimHeartbeat = 0;
  function resumePrediction(pose) {
    connectionSystem.holdPing = null;
    const info = {
      source: pose ? 'server' : 'legacy',
      correctionM: null,
    };
    if (
      pose &&
      pose.alive &&
      playerSystem.hp > 0 &&
      lifecycleSystem.shell.inMatch &&
      matchAllowsMovement(matchSystem.matchState)
    ) {
      info.correctionM =
        Math.round(
          Math.hypot(
            movementSystem.position.x - pose.x,
            movementSystem.position.y - pose.y,
            movementSystem.position.z - pose.z,
          ) * 1000,
        ) / 1000;
      movementSystem.position.set(pose.x, pose.y, pose.z);
      playerSystem.onGround = pose.grounded;
      playerSystem.verticalVelocity = pose.verticalVelocity;
      playerSystem.lastGroundedAt = playerSystem.onGround ? performance.now() : 0;
      movementSystem.crouched = movementSystem.crouchWanted = pose.crouched;
      traversalSystem.ladderState = traversalSystem.ladderStateFromServer(pose.ladder);
      traversalSystem.traversal = pose.traversal
        ? traversalSystem.traversalPlanFromServer(pose.traversal)
        : null;
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = playerSystem.knockX = playerSystem.knockZ = 0;
      traversalSystem.traversalIntentUntil = playerSystem.jumpBufferedUntil = 0;
      playerSystem.clearCorrectionView();
      playerSystem.resetViewVertical();
      // Keep the monotonic sequence. Delayed corrections for a pre-gap
      // prediction must never be applied to the restored pose.
      predictionSystem.discardMotion();
      connectionSystem.lastStateSent = 0;
    }
    metricsSystem.netDiagEvent('prediction_resumed', info);
    benchmarkSystem.benchmark.connection({
      type: 'prediction_resumed',
      ...info,
    });
    lifecycleSystem.shell.endConnection();
  }
  function beginRejoin(code, reason = 'close') {
    rewardEffectsSystem?.releaseControlledStreak?.();
    metricsSystem.netDiag.lastConnectionReason=reason==='heartbeat_timeout'?'heartbeat timeout':'socket closed '+code;
    metricsSystem.netDiag.lastPongAt=null;
    metricsSystem.netDiagEvent('rejoin_started',{reason,code,offlineHint:navigator.onLine===false});
    connectionSystem.movementWatch.reset(false);
    benchmarkSystem.benchmark.suspend();
    benchmarkSystem.benchmark.connection({
      type: reason,
      code,
      offlineHint: navigator.onLine === false,
    });
    if (!connectionSystem.rejoin) {
      connectionSystem.rejoin = {
        at: performance.now(),
        session: matchSystem.matchState.sessionId,
        point:
          lifecycleSystem.shell.inMatch && movementSystem.position ? movementSystem.position.clone() : null,
      };
      lifecycleSystem.shell.beginConnection('Rejoining match…');
    }
    scheduleReconnect(code===1013);
  }
  function completeRejoin(m) {
    const saved = connectionSystem.rejoin;
    clearTimeout(connectionSystem.rejoinDeadline);
    connectionSystem.rejoin = null;
    connectionSystem.reconnectAttempt = 0;
    connectionSystem.reconnectController = null;
    const source = ['live', 'saved', 'error', 'expired', 'fresh', 'new-session', 'lobby'].includes(m.resume)
      ? m.resume
      : 'unknown';
    const sameRound = saved.session === matchSystem.matchState.sessionId && !!saved.session;
    const distance =
      sameRound && saved.point && lifecycleSystem.shell.inMatch
        ? saved.point.distanceTo(movementSystem.position)
        : null;
    const info = {
      source,
      elapsedMs: Math.round(performance.now() - saved.at),
      correctionM: distance === null ? null : Math.round(distance * 100) / 100,
    };
    metricsSystem.netDiag.reconnects++;
    metricsSystem.netDiagEvent('reconnect', info);
    benchmarkSystem.benchmark.connection({
      type: 'rejoined',
      ...info,
    });
    const restored = ['live', 'saved', 'error'].includes(source);
    const label = lifecycleSystem.shell.inLobby
      ? 'LOBBY RESTORED'
      : !sameRound
        ? 'JOINED NEW ROUND'
        : restored
          ? 'MATCH RESTORED'
          : source === 'unknown'
            ? 'MATCH REJOINED'
            : 'REJOINED · NEW SPAWN';
    feedbackSystem.showToast(label, {
      priority: 3,
      key: 'match-rejoined',
    });
  }
  function cancelConnectionScreen() {
    if (connectionSystem.rejoin) {
      navigationSystem.leaveMatch();
      return;
    }
    cancelInitialConnection('Connection canceled.');
  }
  function invalidateConnection() {
    ++connectionSystem.connectGeneration;
    clearTimeout(connectionSystem.rejoinDeadline);
    clearTimeout(connectionSystem.reconnectTimer);
    connectionSystem.reconnectController?.abort();
    connectionSystem.reconnectController = null;
  }
  function finishInitialConnectionAttempt() {
    const attempt = connectionSystem.initialConnectionAttempt;
    if (!attempt) return;
    clearTimeout(attempt.timer);
    connectionSystem.initialConnectionAttempt = null;
  }
  function cancelInitialConnection(reason = 'Connection canceled.', { silent = false } = {}) {
    const attempt = connectionSystem.initialConnectionAttempt;
    if (!attempt) return false;
    connectionSystem.initialConnectionAttempt = null;
    clearTimeout(attempt.timer);
    attempt.controller.abort();
    connectionSystem.sessionNetwork.stop();
    if (connectionSystem.socket) {
      try {
        connectionSystem.socket.close(1000, 'Connection canceled');
      } catch {}
      connectionSystem.socket = null;
    }
    clearTimeout(connectionSystem.reconnectTimer);
    sessionSystem.currentRoom = '';
    lifecycleSystem.shell.cancelConnection();
    roomsSystem.disableMenu(false);
    if (!silent) roomsSystem.setStatus(reason, 'error');
    return true;
  }
  function beginInitialConnectionAttempt(text) {
    invalidateConnection();
    cancelInitialConnection('', {
      silent: true,
    });
    const controller = new AbortController(),
      id = ++initialConnectionSerial;
    const attempt = {
      id,
      controller,
      timer: 0,
    };
    connectionSystem.initialConnectionAttempt = attempt;
    lifecycleSystem.shell.beginConnection(text);
    attempt.timer = setTimeout(() => {
      if (connectionSystem.initialConnectionAttempt?.id === id)
        cancelInitialConnection('Connection timed out. Try again.');
    }, connectionSystem.INITIAL_CONNECTION_TIMEOUT_MS);
    return attempt;
  }
  function initialConnectionSignal(attempt) {
    return connectionSystem.initialConnectionAttempt?.id === attempt?.id ? attempt.controller.signal : null;
  }
  function initialConnectionCurrent(attempt) {
    return (
      !!attempt &&
      connectionSystem.initialConnectionAttempt?.id === attempt.id &&
      !attempt.controller.signal.aborted
    );
  }
  function scheduleReconnect(overloaded=false) {
    if (!sessionSystem.roomSessionActive() || !sessionSystem.currentRoom) return;
    clearTimeout(connectionSystem.rejoinDeadline);
    clearTimeout(connectionSystem.reconnectTimer);
    const attempt=++connectionSystem.reconnectAttempt;
    const cap=Math.min(5000,(overloaded?1500:700)*2**Math.min(4,attempt-1));
    const delay=Math.round(cap*(0.5+0.5*Math.random()));
    metricsSystem.netDiagEvent('retry_scheduled',{attempt,delay,overloaded});
    const generation = connectionSystem.connectGeneration,
      room = sessionSystem.currentRoom;
    const until=performance.now()+delay;
    function tick(){
      if(generation!==connectionSystem.connectGeneration || room!==sessionSystem.currentRoom ||
         !connectionSystem.rejoin || !sessionSystem.roomSessionActive())return;
      const remaining=Math.ceil(until-performance.now());
      if(remaining<=0){
        lifecycleSystem.shell.updateConnection?.('Reconnecting to '+room+'…');
        roomsSystem.connectMatch(room,true);
        return;
      }
      const seconds=Math.ceil(remaining/1000);
      const reason=navigator.onLine===false?'Offline':overloaded?'Server busy':'Connection lost';
      lifecycleSystem.shell.updateConnection?.(reason+' · Retrying in '+seconds+'s');
      connectionSystem.reconnectTimer=setTimeout(tick,remaining-(seconds-1)*1000);
    }
    tick();
  }
  function send(payload) {
    if (connectionSystem.rejoin || connectionSystem.socket?.readyState !== WebSocket.OPEN) return false;
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      (INFECTION_ROUND_INTENTS.includes(payload.t) || String(payload.t).startsWith('infection'))
    )
      payload = {
        ...payload,
        round: matchSystem.matchState.infectionRound,
      };
    if(payload.t==='state'||payload.t==='simTick'){
      const sentMs=Math.round(performance.now());
      payload.sentMs=sentMs;
      metricsSystem.recordRoomSend?.(sentMs,connectionSystem.socket.bufferedAmount);
    }
    connectionSystem.socket.send(JSON.stringify(payload));
    return true;
  }
  function isSimulationLeader(now = performance.now()) {
    if (!identitySystem.clientId) return false;
    let leader = identitySystem.clientId;
    for (const r of actorsSystem.remotes.values()) {
      if (r.bot || !r.id || now - r.lastSeen > SIM_LEADER_STALE_MS) continue;
      if (String(r.id).localeCompare(String(leader)) < 0) leader = r.id;
    }
    return leader === identitySystem.clientId;
  }
  function sendSimulationHeartbeat(stateSent = false) {
    const now = performance.now();
    if (stateSent) {
      connectionSystem.lastSimHeartbeat = now;
      return;
    }
    if (
      !lifecycleSystem.shell.inMatch ||
      connectionSystem.socket?.readyState !== WebSocket.OPEN ||
      !isSimulationLeader(now) ||
      now - connectionSystem.lastSimHeartbeat < SIM_HEARTBEAT_MS
    )
      return;
    connectionSystem.lastSimHeartbeat = now;
    send({
      t: 'simTick',
    });
  }
  function maintainNetwork() {
    if (builderSystem.builderSession) return;
    const stateSent = predictionSystem.sendCurrentState(false);
    sendSimulationHeartbeat(stateSent);
  }
  function updatePausedNetwork() {
    if (traversalSystem.traversal) movementSystem.updateTraversal(performance.now());
    maintainNetwork();
  }
  connectionSystem.movementWatch = createMovementWatch();
  function createSession() {
    connectionSystem.sessionNetwork = createSessionNetworkOwner({
      visibilityTarget: widgetsSystem.browserDocument,
      pageTarget: window,
      intervalMs: () =>
        lifecycleSystem.shell.inMatch ? 2000 : 4000,
      heartbeat: (ownedSocket) => {
        connectionSystem.lastPingLocalAt = Date.now();
        if (connectionSystem.movementWatch.held) connectionSystem.holdPing = connectionSystem.lastPingLocalAt;
        ownedSocket.send(
          JSON.stringify({
            t: 'ping',
            clientAt: connectionSystem.lastPingLocalAt,
            diag: 1,
            voice:connectionSystem.voice?.session||undefined,
            sentMs: Math.round(performance.now()),
            bufferedBytes: ownedSocket.bufferedAmount || 0,
          }),
        );
        return connectionSystem.lastPingLocalAt;
      },
      onTimeout: (ownedSocket) => {
        if (
          connectionSystem.socket !== ownedSocket ||
          connectionSystem.initialConnectionAttempt ||
          connectionSystem.rejoin ||
          !sessionSystem.roomSessionActive()
        )
          return;
        // The old socket may never deliver close. Invalidate its callbacks first.
        connectionSystem.voice?.suspend();
        connectionSystem.socket = null;
        metricsSystem.netDiagEvent('heartbeat_timeout');
        try {
          ownedSocket.close(4000, 'Heartbeat timeout');
        } catch {}
        beginRejoin(4000, 'heartbeat_timeout');
      },
    });
  }
  Object.assign(connectionSystem, {
    resumePrediction,
    beginRejoin,
    completeRejoin,
    cancelConnectionScreen,
    invalidateConnection,
    finishInitialConnectionAttempt,
    cancelInitialConnection,
    beginInitialConnectionAttempt,
    initialConnectionSignal,
    initialConnectionCurrent,
    scheduleReconnect,
    send,
    maintainNetwork,
    updatePausedNetwork,
    createSession,
  });
}
