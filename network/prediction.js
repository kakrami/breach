import { matchAllowsMovement } from '../gameplay-phase.js?v=3.0.3';
export function installPredictionSystem({
  builderSystem,
  mapsSystem,
  graphicsSystem,
  tuningSystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  traversalSystem,
  metricsSystem,
  diagnosticsSystem,
  devicesSystem,
  lifecycleSystem,
  viewSystem,
}) {
  predictionSystem.correctionViewX = 0;
  predictionSystem.correctionViewY = 0;
  predictionSystem.correctionViewZ = 0;
  predictionSystem.localEquipmentCooldownUntil = 0;
  predictionSystem.stateSeq = 0;
  predictionSystem.lastCorrectionSeq = 0;
  predictionSystem.localPredictionHistory = [];
  function predictionStateForSeq(seq) {
    for (let i = predictionSystem.localPredictionHistory.length - 1; i >= 0; i--)
      if (predictionSystem.localPredictionHistory[i].seq === seq)
        return predictionSystem.localPredictionHistory[i];
    return null;
  }
  function rebasePredictionsAfter(seq, dx, dy, dz) {
    if (!seq || (!dx && !dy && !dz)) return;
    for (const sample of predictionSystem.localPredictionHistory) {
      if (sample.seq <= seq) continue;
      sample.x += dx;
      sample.y += dy;
      sample.z += dz;
    }
  }
  function discardPredictionThrough(seq) {
    while (
      predictionSystem.localPredictionHistory.length &&
      predictionSystem.localPredictionHistory[0].seq <= seq
    )
      predictionSystem.localPredictionHistory.shift();
  }
  function resetLocalPredictionHistory() {
    predictionSystem.localPredictionHistory.length = 0;
    predictionSystem.stateSeq = 0;
    predictionSystem.lastCorrectionSeq = 0;
    connectionSystem.lastStateSent = 0;
    predictionSystem.lastSentState = {
      x: NaN,
      y: NaN,
      z: NaN,
      yaw: NaN,
      pitch: NaN,
      ads: false,
      adsAmount: 0,
      crouched: false,
      sprinting: false,
      sliding: false,
      grounded: true,
      moveX: 0,
      moveZ: 0,
      ladderId: '',
      ladderMove: 0,
    };
  }
  function applyServerCorrection(m) {
    // Traversal is deterministic once accepted. A correction for an earlier
    // free-movement state must not pull the player back into the obstacle.
    if (traversalSystem.traversal) {
      playerSystem.clearCorrectionView();
      return;
    }
    const cx = Number(m.x),
      cy = Number(m.y),
      cz = Number(m.z),
      seq = Math.max(0, Math.floor(Number(m.seq) || 0));
    if (seq && seq <= predictionSystem.lastCorrectionSeq) return;
    const serverX = Number.isFinite(cx) ? cx : movementSystem.position.x,
      serverY = Number.isFinite(cy) ? cy : movementSystem.position.y,
      serverZ = Number.isFinite(cz) ? cz : movementSystem.position.z;
    const visualX = movementSystem.position.x + predictionSystem.correctionViewX,
      visualY = Number.isFinite(movementSystem.viewFeetY)
        ? movementSystem.viewFeetY
        : movementSystem.position.y + predictionSystem.correctionViewY,
      visualZ = movementSystem.position.z + predictionSystem.correctionViewZ;
    const predicted = seq ? predictionStateForSeq(seq) : null;
    // If the state has already aged out of the prediction window, snapping to
    // an old correction is worse than keeping the newer authoritative stream.
    if (seq && !predicted) {
      predictionSystem.lastCorrectionSeq = Math.max(predictionSystem.lastCorrectionSeq, seq);
      return;
    }
    let deltaX, deltaY, deltaZ;
    if (predicted) {
      deltaX = serverX - predicted.x;
      deltaY = serverY - predicted.y;
      deltaZ = serverZ - predicted.z;
    } else {
      deltaX = serverX - movementSystem.position.x;
      deltaY = serverY - movementSystem.position.y;
      deltaZ = serverZ - movementSystem.position.z;
    }
    movementSystem.position.x += deltaX;
    movementSystem.position.y += deltaY;
    movementSystem.position.z += deltaZ;
    // Every prediction newer than the corrected snapshot was simulated in the
    // same old coordinate frame. Rebase it once with the authoritative delta so
    // later correction packets only contain NEW error instead of re-applying the
    // same network correction over and over after a packet stall.
    if (seq) rebasePredictionsAfter(seq, deltaX, deltaY, deltaZ);
    const correctionMagnitude = Math.hypot(deltaX, deltaY, deltaZ),
      recent = !seq || predictionSystem.stateSeq - seq <= 2;
    metricsSystem.recordNetCorrection(m, correctionMagnitude);
    if (
      diagnosticsSystem.diagnosticsRecordingEnabled() &&
      (devicesSystem.fireInputHeld() || correctionMagnitude > 0.08)
    )
      diagnosticsSystem.diagnosticsRecordEvent('server_correction', {
        seq,
        dx: diagnosticsSystem.diagnosticsRound(deltaX, 4),
        dy: diagnosticsSystem.diagnosticsRound(deltaY, 4),
        dz: diagnosticsSystem.diagnosticsRound(deltaZ, 4),
        magnitude: diagnosticsSystem.diagnosticsRound(correctionMagnitude, 4),
        reason: String(m?.reason || ''),
        fire: devicesSystem.fireInputHeld(),
        positionY: diagnosticsSystem.diagnosticsRound(movementSystem.position.y, 3),
        viewFeetY: diagnosticsSystem.diagnosticsRound(movementSystem.viewFeetY, 3),
      });
    if (correctionMagnitude > tuningSystem.CORRECTION_HARD_SNAP_DISTANCE || Math.abs(deltaY) > 0.9) {
      playerSystem.clearCorrectionView();
      playerSystem.resetViewVertical();
    } else {
      const errorX = visualX - movementSystem.position.x,
        errorY = visualY - movementSystem.position.y,
        errorZ = visualZ - movementSystem.position.z,
        horizontal = Math.hypot(errorX, errorZ),
        scale =
          horizontal > tuningSystem.CORRECTION_MAX_HORIZONTAL
            ? tuningSystem.CORRECTION_MAX_HORIZONTAL / horizontal
            : 1;
      predictionSystem.correctionViewX = errorX * scale;
      predictionSystem.correctionViewZ = errorZ * scale;
      predictionSystem.correctionViewY = graphicsSystem.THREE.MathUtils.clamp(
        errorY,
        -tuningSystem.CORRECTION_MAX_VERTICAL,
        tuningSystem.CORRECTION_MAX_VERTICAL,
      );
    }
    if (seq) {
      predictionSystem.lastCorrectionSeq = seq;
      discardPredictionThrough(seq);
    }
    if (recent && typeof m.crouched === 'boolean') {
      movementSystem.crouched = m.crouched;
      if (movementSystem.crouched) movementSystem.crouchWanted = true;
      else if (!movementSystem.crouchWanted) movementSystem.crouched = false;
    }
    if (recent && m.vertical) {
      const serverVy = Number(m.verticalVelocity);
      if (Number.isFinite(serverVy)) playerSystem.verticalVelocity = serverVy;
      playerSystem.onGround =
        typeof m.grounded === 'boolean'
          ? m.grounded
          : Math.abs(
              movementSystem.position.y -
                mapsSystem.worldSupportHeight(
                  movementSystem.position.x,
                  movementSystem.position.z,
                  movementSystem.position.y,
                ),
            ) <= 0.08;
    }
  }
  function updateCorrectionView(dt) {
    const decay = Math.exp(-tuningSystem.CORRECTION_VIEW_RATE * Math.max(0, dt));
    predictionSystem.correctionViewX *= decay;
    predictionSystem.correctionViewY *= decay;
    predictionSystem.correctionViewZ *= decay;
    if (Math.abs(predictionSystem.correctionViewX) < 0.0003) predictionSystem.correctionViewX = 0;
    if (Math.abs(predictionSystem.correctionViewY) < 0.0003) predictionSystem.correctionViewY = 0;
    if (Math.abs(predictionSystem.correctionViewZ) < 0.0003) predictionSystem.correctionViewZ = 0;
  }
  function effectiveAimPitch() {
    return graphicsSystem.THREE.MathUtils.clamp(
      playerSystem.pitch + (playerSystem.currentWeapon === 'sniper' ? opticsSystem.sniperSwayPitch : 0),
      -1.28,
      1.28,
    );
  }
  function statePayload(seq = predictionSystem.stateSeq) {
    const input = movementSystem.movementInput(),
      ladderMove = traversalSystem.ladderState ? traversalSystem.ladderInputAmount() : 0;
    return {
      t: 'state',
      seq: Math.max(0, Math.floor(Number(seq) || 0)),
      at: Math.round(matchSystem.serverNow()),
      x: movementSystem.round3(movementSystem.position.x),
      y: movementSystem.round3(movementSystem.position.y),
      z: movementSystem.round3(movementSystem.position.z),
      yaw: movementSystem.round3(playerSystem.yaw),
      pitch: movementSystem.round3(playerSystem.pitch),
      ads: playerSystem.currentWeapon === 'akimbo1887' ? false : opticsSystem.adsWanted,
      adsAmount: playerSystem.currentWeapon === 'akimbo1887' ? 0 : movementSystem.round3(opticsSystem.adsBlend),
      crouched: movementSystem.crouched,
      sprinting: movementSystem.sprinting,
      sliding: movementSystem.sliding,
      grounded: playerSystem.onGround,
      jumpSeq: playerSystem.jumpSeq,
      moveX: movementSystem.round3(input.mx),
      moveZ: movementSystem.round3(input.mz),
      ladderId: traversalSystem.ladderState?.id || '',
      ladderMove: movementSystem.round3(ladderMove),
    };
  }
  function stateChanged(p) {
    return (
      !Number.isFinite(predictionSystem.lastSentState.x) ||
      Math.abs(p.x - predictionSystem.lastSentState.x) > 0.008 ||
      Math.abs(p.y - predictionSystem.lastSentState.y) > 0.008 ||
      Math.abs(p.z - predictionSystem.lastSentState.z) > 0.008 ||
      Math.abs(viewSystem.normalizeAngle(p.yaw - predictionSystem.lastSentState.yaw)) > 0.0025 ||
      Math.abs(p.pitch - predictionSystem.lastSentState.pitch) > 0.0025 ||
      Math.abs(p.moveX - predictionSystem.lastSentState.moveX) > 0.02 ||
      Math.abs(p.moveZ - predictionSystem.lastSentState.moveZ) > 0.02 ||
      Math.abs((p.ladderMove || 0) - (predictionSystem.lastSentState.ladderMove || 0)) > 0.02 ||
      String(p.ladderId || '') !== String(predictionSystem.lastSentState.ladderId || '') ||
      p.ads !== predictionSystem.lastSentState.ads ||
      Math.abs((p.adsAmount || 0) - (predictionSystem.lastSentState.adsAmount || 0)) > 0.025 ||
      p.crouched !== predictionSystem.lastSentState.crouched ||
      p.sprinting !== predictionSystem.lastSentState.sprinting ||
      p.sliding !== predictionSystem.lastSentState.sliding ||
      p.grounded !== predictionSystem.lastSentState.grounded
    );
  }
  function rememberPredictionState(p, now = performance.now()) {
    predictionSystem.localPredictionHistory.push({
      seq: p.seq,
      at: p.at,
      localAt: now,
      x: p.x,
      y: p.y,
      z: p.z,
      grounded: p.grounded,
      crouched: p.crouched,
    });
    const cutoff = now - tuningSystem.LOCAL_PREDICTION_HISTORY_MS;
    while (
      predictionSystem.localPredictionHistory.length &&
      (predictionSystem.localPredictionHistory[0].localAt < cutoff ||
        predictionSystem.localPredictionHistory.length > tuningSystem.LOCAL_PREDICTION_MAX_SAMPLES)
    )
      predictionSystem.localPredictionHistory.shift();
  }
  function sendCurrentState(force = false) {
    if (builderSystem.builderSession || connectionSystem.socket?.readyState !== WebSocket.OPEN) return false;
    const now = performance.now();
    if (connectionSystem.movementWatch.held && connectionSystem.movementSync) {
      const positionProbe = connectionSystem.movementWatch.probe(now, false);
      return (
        positionProbe !== undefined &&
        connectionSystem.send({
          t: 'ping',
          positionProbe,
        })
      );
    }
    const preview = statePayload(predictionSystem.stateSeq + 1),
      changed = stateChanged(preview),
      interval = changed ? tuningSystem.ACTIVE_STATE_INTERVAL : tuningSystem.IDLE_STATE_INTERVAL;
    if (!force && now - connectionSystem.lastStateSent < interval) return false;
    if (!connectionSystem.rejoin) {
      // A fresh snapshot, camera rotation or loadout update can change state
      // while standing still. Only sample player-driven movement.
      const moving = preview.moveX !== 0 || preview.moveZ !== 0 || preview.ladderMove !== 0 || preview.sliding;
      const probe = connectionSystem.movementWatch.probe(
        now,
        moving &&
          playerSystem.hp > 0 &&
          lifecycleSystem.shell.canPlay &&
          matchAllowsMovement(matchSystem.matchState),
      );
      if (probe !== undefined) preview.probe = probe;
    }
    if (!connectionSystem.send(preview)) return false;
    predictionSystem.stateSeq = preview.seq;
    metricsSystem.recordNetStateSend(now);
    connectionSystem.lastStateSent = now;
    predictionSystem.lastSentState = {
      x: preview.x,
      y: preview.y,
      z: preview.z,
      yaw: preview.yaw,
      pitch: preview.pitch,
      ads: preview.ads,
      adsAmount: preview.adsAmount || 0,
      crouched: preview.crouched,
      sprinting: preview.sprinting,
      sliding: preview.sliding,
      grounded: preview.grounded,
      moveX: preview.moveX,
      moveZ: preview.moveZ,
      ladderId: preview.ladderId || '',
      ladderMove: preview.ladderMove || 0,
    };
    rememberPredictionState(preview, now);
    return true;
  }
  predictionSystem.lastSentState = {
    x: NaN,
    y: NaN,
    z: NaN,
    yaw: NaN,
    pitch: NaN,
    ads: false,
    adsAmount: 0,
    crouched: false,
    sprinting: false,
    sliding: false,
    grounded: true,
    moveX: 0,
    moveZ: 0,
    ladderId: '',
    ladderMove: 0,
  };
  Object.assign(predictionSystem, {
    resetLocalPredictionHistory,
    applyServerCorrection,
    updateCorrectionView,
    effectiveAimPitch,
    sendCurrentState,
  });
}
