import {clearPresentationPath} from './snapshot.js?v=4.14.119';
import { weaponFamily } from '../game-config.js?v=4.14.119';
import { InputHistory } from './input-history.js?v=4.14.119';
import { MAX_BATCH } from '../character-motion.js?v=4.14.119';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.119';
export function installPredictionSystem({
  builderSystem,mapsSystem,avatarsSystem,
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
  const history = new InputHistory();
  function discardMotion() {
    history.clear();
    predictionSystem.lastCorrectionSeq = predictionSystem.stateSeq;
  }
  function predictMotion(initial, drive, movement, space) {
    const last = history.sim?.world.pose;
    if (last && (initial.x !== last.x || initial.y !== last.y || initial.z !== last.z)) discardMotion();
    if (history.unsent >= MAX_BATCH) sendCurrentState(true);
    return history.predict(initial, drive, movement, space);
  }
  function resetLocalPredictionHistory() {
    discardMotion();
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
    if (![cx, cy, cz].every(Number.isFinite) || traversalSystem.ladderState) return;
    const before = movementSystem.readMotion();
    let pose;
    if (m.motion) {
      if (m.session !== matchSystem.matchState.sessionId || !history.packets.has(seq)) return;
      const truth = { x: cx, y: cy, z: cz, ...m.motion };
      if (![truth.vx, truth.vz, truth.vy, truth.kx, truth.kz].every(Number.isFinite)) return;
      pose = history.accept(seq, truth);
      predictionSystem.lastCorrectionSeq = seq;
      if (!pose) return;
    } else {
      if (seq && seq !== predictionSystem.stateSeq) return;
      discardMotion();
      pose = {
        ...before,
        x: cx,
        y: cy,
        z: cz,
        vy: m.verticalVelocity ?? before.vy,
        grounded: m.grounded ?? before.grounded,
      };
    }
    reconcileView(m, before, pose, seq);
  }
  function applyImpact(impulse) {
    if (!impulse || traversalSystem.traversal || traversalSystem.ladderState) return false;
    const { kx, kz, vy, grounded } = impulse;
    if (![kx, kz, vy].every(Number.isFinite) || typeof grounded !== 'boolean') return false;
    const before = movementSystem.readMotion();
    const pose = history.impulse(impulse) ?? { ...before, kx, kz, vy, grounded };
    reconcileView({ reason: 'impact' }, before, pose, 0);
    return true;
  }
  function reconcileView(m, before, pose, seq) {
    const visualX = movementSystem.position.x + predictionSystem.correctionViewX,
      visualY = Number.isFinite(movementSystem.viewFeetY)
        ? movementSystem.viewFeetY
        : movementSystem.position.y + predictionSystem.correctionViewY,
      visualZ = movementSystem.position.z + predictionSystem.correctionViewZ;
    const deltaX = pose.x - before.x,
      deltaY = pose.y - before.y,
      deltaZ = pose.z - before.z;
    movementSystem.applyMotion(pose);
    if (pose.grounded) playerSystem.lastGroundedAt = performance.now();
    const correctionMagnitude = Math.hypot(deltaX, deltaY, deltaZ),
      recent = !seq || predictionSystem.stateSeq - seq <= 2;
    if (correctionMagnitude < 0.0001) return;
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
      // Allow a larger visual offset only on clear, nearly level ground.
      let weight=scale;
      if(horizontal>.72&&horizontal<=1.35&&Math.abs(errorY)<.12&&pose.grounded&&
         !avatarsSystem?.reduceMotion?.matches&&!traversalSystem.traversal&&!traversalSystem.ladderState)
        weight=clearPresentationPath(mapsSystem,pose,visualX,visualY,visualZ)?1:0;
      predictionSystem.correctionViewX = errorX * weight;
      predictionSystem.correctionViewZ = errorZ * weight;
      predictionSystem.correctionViewY = graphicsSystem.THREE.MathUtils.clamp(
        errorY,
        -tuningSystem.CORRECTION_MAX_VERTICAL,
        tuningSystem.CORRECTION_MAX_VERTICAL,
      );
    }
    if (recent && typeof m.crouched === 'boolean') {
      movementSystem.crouched = m.crouched;
      if (movementSystem.crouched) movementSystem.crouchWanted = true;
      else if (!movementSystem.crouchWanted) movementSystem.crouched = false;
    }
  }
  function updateCorrectionView(dt) {
    const decay = Math.exp(-tuningSystem.CORRECTION_VIEW_RATE * Math.max(0, dt));
    if(Math.hypot(predictionSystem.correctionViewX,predictionSystem.correctionViewZ)>.72){
      const p=movementSystem.position;
      if(!clearPresentationPath(mapsSystem,p,p.x+predictionSystem.correctionViewX,p.y,p.z+predictionSystem.correctionViewZ))
        predictionSystem.correctionViewX=predictionSystem.correctionViewZ=0;
    }
    predictionSystem.correctionViewX *= decay;
    predictionSystem.correctionViewY *= decay;
    predictionSystem.correctionViewZ *= decay;
    if (Math.abs(predictionSystem.correctionViewX) < 0.0003) predictionSystem.correctionViewX = 0;
    if (Math.abs(predictionSystem.correctionViewY) < 0.0003) predictionSystem.correctionViewY = 0;
    if (Math.abs(predictionSystem.correctionViewZ) < 0.0003) predictionSystem.correctionViewZ = 0;
  }
  function effectiveAimPitch() {
    return graphicsSystem.THREE.MathUtils.clamp(
      playerSystem.pitch + (weaponFamily(playerSystem.currentWeapon) === 'sniper' ? opticsSystem.sniperSwayPitch : 0),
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
      adsAmount:
        playerSystem.currentWeapon === 'akimbo1887' ? 0 : movementSystem.round3(opticsSystem.adsBlend),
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
    // The room starts its weapon recovery clock on receipt of sprint exit.
    // Waiting for the regular state interval can cost the first shot.
    const stoppedSprinting = predictionSystem.lastSentState.sprinting && !preview.sprinting;
    if (!force && !stoppedSprinting && history.unsent < MAX_BATCH &&
        now - connectionSystem.lastStateSent < interval) return false;
    if (history.sim && !traversalSystem.traversal && !traversalSystem.ladderState)
      history.event(movementSystem.readMotion());
    preview.steps = history.batch();
    if (!lifecycleSystem.shell.canPlay) preview.paused = true;
    preview.session = matchSystem.matchState.sessionId;

    if (!connectionSystem.rejoin) {
      // A fresh snapshot, camera rotation or loadout update can change state
      // while standing still. Only sample player-driven movement.
      const moving =
        preview.moveX !== 0 || preview.moveZ !== 0 || preview.ladderMove !== 0 || preview.sliding;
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
    history.sent(preview.seq);
    return true;
  }
  resetLocalPredictionHistory();
  Object.assign(predictionSystem, {
    resetLocalPredictionHistory,
    discardMotion,
    predictMotion,
    applyServerCorrection,
    applyImpact,
    updateCorrectionView,
    effectiveAimPitch,
    sendCurrentState,
  });
}
