import {
  ladderById,
  ladderClimbPoint,
  ladderBottomExitPoint,
  ladderTopExitPoint,
  findLadderEntry,
  ladderClimbStep,
} from '../movement-model.js?v=4.14.109';
export function installTraversalSystem({
  builderSystem,
  mapsSystem,
  graphicsSystem,
  identitySystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  predictionSystem,
  feedbackSystem,
  traversalSystem,
  soundSystem,
  actorsSystem,
  lifecycleSystem,
  equipmentSystem,
}) {
  let ladderAttachLockId, ladderAttachLockUntil, ladderAttachNeedsRelease;
  traversalSystem.traversal = null;
  traversalSystem.traversalSeq = 0;
  traversalSystem.traversalIntentUntil = 0;
  traversalSystem.traversalIntentSeq = 0;
  traversalSystem.traversalConsumedIntentSeq = 0;
  traversalSystem.ladderState = null;
  traversalSystem.ladderSeq = 0;
  ladderAttachLockId = '';
  ladderAttachLockUntil = 0;
  ladderAttachNeedsRelease = false;
  function traversalPlanFromServer(m) {
    const durationMs = Math.max(1, Number(m.durationMs) || 1),
      elapsed = Math.max(0, matchSystem.serverNow() - (Number(m.startedAt) || matchSystem.serverNow()));
    return {
      seq: Math.max(0, Math.floor(Number(m.seq) || 0)),
      mode: m.mode === 'vault' ? 'vault' : 'mantle',
      role: String(m.role || ''),
      portalId: String(m.portalId || ''),
      affordanceId: String(m.affordanceId || ''),
      startX: Number(m.startX) || 0,
      startY: Number(m.startY) || 0,
      startZ: Number(m.startZ) || 0,
      endX: Number(m.endX) || 0,
      endY: Number(m.endY) || 0,
      endZ: Number(m.endZ) || 0,
      peakY: Number(m.peakY) || Number(m.endY) || 0,
      contactX: m.contactX != null && Number.isFinite(Number(m.contactX)) ? Number(m.contactX) : null,
      contactY: m.contactY != null && Number.isFinite(Number(m.contactY)) ? Number(m.contactY) : null,
      contactZ: m.contactZ != null && Number.isFinite(Number(m.contactZ)) ? Number(m.contactZ) : null,
      approachDistance: Math.max(0, Number(m.approachDistance) || 0),
      durationMs,
      startedAt: performance.now() - Math.min(durationMs, elapsed),
      endGrounded: m.endGrounded !== false,
      exitVelocityY: Number.isFinite(Number(m.exitVelocityY)) ? Number(m.exitVelocityY) : 0,
      viewMaxY: m.viewMaxY != null && Number.isFinite(Number(m.viewMaxY)) ? Number(m.viewMaxY) : null,
    };
  }
  function handleTraversalMessage(m) {
    if (identitySystem.samePlayerId(m.id, identitySystem.clientId)) {
      if (m.accepted === false) {
        traversalSystem.traversal = null;
        const x = Number(m.x),
          y = Number(m.y),
          z = Number(m.z);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          movementSystem.position.set(x, y, z);
          playerSystem.clearCorrectionView();
          playerSystem.resetViewVertical();
        }
        return;
      }
      traversalSystem.ladderState = null;
      const incoming = traversalPlanFromServer(m), local = traversalSystem.traversal;
      // Keep the locally displayed clock when the authority confirms precisely
      // the same trajectory. Different plans still reconcile to the server.
      if (local && local.seq === incoming.seq && local.durationMs === incoming.durationMs &&
          Math.hypot(local.startX-incoming.startX,local.startY-incoming.startY,local.startZ-incoming.startZ,
            local.endX-incoming.endX,local.endY-incoming.endY,local.endZ-incoming.endZ) < 0.035 &&
          Math.abs(local.approachDistance-incoming.approachDistance)<0.035) {
        incoming.startedAt = local.startedAt;
      }
      if (!local && incoming.seq <= traversalSystem.traversalSeq &&
          performance.now() >= incoming.startedAt + incoming.durationMs) return;
      if(!traversalSystem.traversal)soundSystem.playSoundCue?.('mantle',.82);
      traversalSystem.traversal = incoming;
      playerSystem.clearCorrectionView();
      playerSystem.resetViewVertical();
      playerSystem.verticalVelocity = 0;
      playerSystem.onGround = false;
      return;
    }
    const r = actorsSystem.remotes.get(m.id);
    if (!r || m.accepted === false) return;
    r.traversal = traversalPlanFromServer(m);
  }
  function ladderStateFromServer(value) {
    const state = value && typeof value === 'object' ? value : null;
    if (!state?.id) return null;
    return {
      id: String(state.id),
      seq: Math.max(0, Math.floor(Number(state.seq) || 0)),
      phase: 'climb',
      entry: state.entry === 'top' ? 'top' : 'bottom',
    };
  }
  function activeLadder() {
    return ladderById(mapsSystem.LADDERS, traversalSystem.ladderState?.id);
  }
  function ladderInputAmount() {
    const input = movementSystem.movementInput(),
      raw = graphicsSystem.THREE.MathUtils.clamp(-input.mz, -1, 1);
    // A top entry starts by continuing downward while the player keeps holding
    // the same forward input used to step onto the ladder. Once released, the
    // ladder uses the normal rule everywhere: forward = up, back = down.
    if (traversalSystem.ladderState?.entry === 'top') {
      if (Math.abs(raw) < 0.12) {
        traversalSystem.ladderState.entry = '';
        return 0;
      }
      if (raw > 0) return -raw;
      traversalSystem.ladderState.entry = '';
    }
    return raw;
  }
  function ladderDirection() {
    const input = movementSystem.movementInput();
    if (input.len < 0.2) return null;
    const sin = Math.sin(playerSystem.yaw),
      cos = Math.cos(playerSystem.yaw),
      dx = input.mx * cos + input.mz * sin,
      dz = -input.mx * sin + input.mz * cos,
      len = Math.hypot(dx, dz);
    return len > 0.001
      ? {
          x: dx / len,
          z: dz / len,
        }
      : null;
  }
  function lockLadderReattach(id) {
    ladderAttachLockId = String(id || '');
    ladderAttachLockUntil = performance.now() + 260;
    ladderAttachNeedsRelease = true;
  }
  function updateLadderAttachLock(now = performance.now()) {
    if (!ladderAttachLockId) return;
    const input = movementSystem.movementInput();
    if (input.len < 0.12) ladderAttachNeedsRelease = false;
    if (!ladderAttachNeedsRelease && now >= ladderAttachLockUntil) {
      ladderAttachLockId = '';
      ladderAttachLockUntil = 0;
    }
  }
  function ladderAttachLocked(id) {
    return (
      !!ladderAttachLockId &&
      String(id || '') === ladderAttachLockId &&
      (ladderAttachNeedsRelease || performance.now() < ladderAttachLockUntil)
    );
  }
  function markLadderHandoff() {
    predictionSystem.discardMotion();
  }
  function tryAttachLadder() {
    if (
      traversalSystem.ladderState ||
      traversalSystem.traversal ||
      !lifecycleSystem.playerMovementActive() ||
      playerSystem.hp <= 0 ||
      !playerSystem.onGround
    )
      return false;
    const direction = ladderDirection();
    if (!direction) return false;
    const faceX = -Math.sin(playerSystem.yaw),
      faceZ = -Math.cos(playerSystem.yaw),
      entry = findLadderEntry({
        ladders: mapsSystem.LADDERS,
        x: movementSystem.position.x,
        y: movementSystem.position.y,
        z: movementSystem.position.z,
        dirX: direction.x,
        dirZ: direction.z,
        faceX,
        faceZ,
        radius: mapsSystem.PLAYER_RADIUS,
        grounded: playerSystem.onGround,
      });
    if (!entry || ladderAttachLocked(entry.ladderId)) return false;
    // Send the current free-movement pose first. The server then validates the
    // attach from the same position the client used instead of a stale network pose.
    predictionSystem.sendCurrentState(true);
    markLadderHandoff();
    const seq = ++traversalSystem.ladderSeq;
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    traversalSystem.ladderState = {
      id: String(entry.ladderId),
      seq,
      phase: 'climb',
      entry: entry.entry === 'top' ? 'top' : 'bottom',
    };
    movementSystem.position.set(Number(entry.attachX), Number(entry.attachY), Number(entry.attachZ));
    playerSystem.clearCorrectionView();
    playerSystem.resetViewVertical();
    playerSystem.verticalVelocity = 0;
    playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    playerSystem.onGround = false;
    soundSystem.landingKick = 0;
    movementSystem.crouchWanted = false;
    movementSystem.crouched = false;
    equipmentSystem.setAim(false);
    equipmentSystem.cancelEquipmentAction();
    !builderSystem.builderSession &&
      connectionSystem.send({
        t: 'ladder',
        action: 'attach',
        seq,
        at: Math.round(matchSystem.serverNow()),
        ladderId: entry.ladderId,
        dirX: movementSystem.round3(direction.x),
        dirZ: movementSystem.round3(direction.z),
      });
    return true;
  }
  function finishLadder(end) {
    if (!traversalSystem.ladderState) return false;
    const ladder = activeLadder();
    if (!ladder) return false;
    const target =
      end === 'top'
        ? ladderTopExitPoint(ladder, mapsSystem.PLAYER_RADIUS)
        : ladderBottomExitPoint(ladder, mapsSystem.PLAYER_RADIUS);
    if (
      mapsSystem.worldBlockedAt(
        target.x,
        target.z,
        target.y,
        mapsSystem.PLAYER_HEIGHT,
        mapsSystem.PLAYER_RADIUS,
      ) ||
      movementSystem.remoteActorBlocked(
        target.x,
        target.z,
        target.y,
        movementSystem.position.x,
        movementSystem.position.z,
        mapsSystem.PLAYER_HEIGHT,
      )
    ) {
      feedbackSystem.showActionFeedback('EXIT BLOCKED', 'jump');
      return false;
    }
    // Flush the final on-ladder pose before asking the server to dismount. This
    // removes the old race where the server could reject an exit using an older y.
    predictionSystem.sendCurrentState(true);
    markLadderHandoff();
    const seq = ++traversalSystem.ladderSeq;
    movementSystem.position.set(target.x, target.y, target.z);
    traversalSystem.ladderState = null;
    lockLadderReattach(ladder.id);
    playerSystem.verticalVelocity = 0;
    playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    playerSystem.onGround = true;
    playerSystem.lastGroundedAt = performance.now();
    playerSystem.clearCorrectionView();
    playerSystem.resetViewVertical();
    soundSystem.localMoveAmount = 0;
    !builderSystem.builderSession &&
      connectionSystem.send({
        t: 'ladder',
        action: 'dismount',
        end,
        seq,
        at: Math.round(matchSystem.serverNow()),
        ladderId: String(ladder.id),
      });
    predictionSystem.sendCurrentState(true);
    return true;
  }
  function detachLadder() {
    if (!traversalSystem.ladderState) return false;
    const ladder = activeLadder();
    if (!ladder) return false;
    const cp = ladderClimbPoint(ladder, mapsSystem.PLAYER_RADIUS),
      targetX = cp.x + Number(ladder.nx) * 0.24,
      targetZ = cp.z + Number(ladder.nz) * 0.24;
    if (
      mapsSystem.worldBlockedAt(
        targetX,
        targetZ,
        movementSystem.position.y,
        mapsSystem.PLAYER_HEIGHT,
        mapsSystem.PLAYER_RADIUS,
      ) ||
      movementSystem.remoteActorBlocked(
        targetX,
        targetZ,
        movementSystem.position.y,
        movementSystem.position.x,
        movementSystem.position.z,
        mapsSystem.PLAYER_HEIGHT,
      )
    ) {
      feedbackSystem.showActionFeedback('EXIT BLOCKED', 'jump');
      return false;
    }
    predictionSystem.sendCurrentState(true);
    markLadderHandoff();
    const seq = ++traversalSystem.ladderSeq;
    movementSystem.position.x = targetX;
    movementSystem.position.z = targetZ;
    traversalSystem.ladderState = null;
    lockLadderReattach(ladder.id);
    playerSystem.verticalVelocity = 2.15;
    playerSystem.onGround = false;
    playerSystem.lastGroundedAt = 0;
    playerSystem.clearCorrectionView();
    playerSystem.resetViewVertical();
    !builderSystem.builderSession &&
      connectionSystem.send({
        t: 'ladder',
        action: 'detach',
        seq,
        ladderId: String(ladder.id),
      });
    predictionSystem.sendCurrentState(true);
    soundSystem.soundJump();
    return true;
  }
  function updateLadder(nowServer, dt) {
    if (!traversalSystem.ladderState) return false;
    const ladder = activeLadder();
    if (!ladder) {
      traversalSystem.ladderState = null;
      return false;
    }
    const cp = ladderClimbPoint(ladder, mapsSystem.PLAYER_RADIUS),
      input = ladderInputAmount();
    movementSystem.position.x = cp.x;
    movementSystem.position.z = cp.z;
    const oldHeight=movementSystem.position.y;
    movementSystem.position.y = ladderClimbStep(ladder, oldHeight, input, dt);
    soundSystem.ladderContact?.(traversalSystem.ladderState,movementSystem.position.y-oldHeight);
    playerSystem.verticalVelocity = 0;
    playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    playerSystem.onGround = false;
    soundSystem.localMoveAmount = graphicsSystem.THREE.MathUtils.lerp(
      soundSystem.localMoveAmount,
      Math.abs(input),
      Math.min(1, dt * 12),
    );
    if (input > 0.18 && movementSystem.position.y >= Number(ladder.topY) - 0.105) {
      finishLadder('top');
      return true;
    }
    if (input < -0.18 && movementSystem.position.y <= Number(ladder.bottomY) + 0.005) {
      finishLadder('bottom');
      return true;
    }
    return true;
  }
  function handleLadderMessage(m) {
    if (identitySystem.samePlayerId(m.id, identitySystem.clientId)) {
      if (m.accepted === false) {
        const x = Number(m.x),
          y = Number(m.y),
          z = Number(m.z);
        traversalSystem.ladderState = m.ladder ? ladderStateFromServer(m.ladder) : null;
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          movementSystem.position.set(x, y, z);
          playerSystem.clearCorrectionView();
          playerSystem.resetViewVertical();
        }
        return;
      }
      const x = Number(m.x),
        y = Number(m.y),
        z = Number(m.z);
      if (m.action === 'dismount') {
        const sameLocalAction = Number(m.seq) === Number(traversalSystem.ladderSeq);
        traversalSystem.ladderState = null;
        // The local exit was already predicted to this exact server-defined point.
        // Do not apply the same teleport a second time when its acknowledgement arrives.
        if (!sameLocalAction && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          movementSystem.position.set(x, y, z);
          playerSystem.clearCorrectionView();
          playerSystem.resetViewVertical();
        }
        playerSystem.verticalVelocity = 0;
        playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
        playerSystem.onGround = true;
        playerSystem.lastGroundedAt = performance.now();
        return;
      }
      if (m.action === 'detach') {
        traversalSystem.ladderState = null;
        const sameLocalAction = Number(m.seq) === Number(traversalSystem.ladderSeq);
        if (!sameLocalAction && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))
          movementSystem.position.set(x, y, z);
        playerSystem.verticalVelocity = Number.isFinite(Number(m.verticalVelocity))
          ? Number(m.verticalVelocity)
          : 2.15;
        playerSystem.onGround = false;
        playerSystem.clearCorrectionView();
        playerSystem.resetViewVertical();
        return;
      }
      const authoritative = ladderStateFromServer(m.ladder);
      if (!traversalSystem.ladderState || Number(traversalSystem.ladderState.seq) !== Number(m.seq)) {
        traversalSystem.ladderState = authoritative;
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))
          movementSystem.position.set(x, y, z);
      }
      playerSystem.clearCorrectionView();
      playerSystem.resetViewVertical();
      playerSystem.verticalVelocity = 0;
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      playerSystem.onGround = false;
      return;
    }
    const r = actorsSystem.remotes.get(m.id);
    if (!r || m.accepted === false) return;
    r.ladder = m.ladder ? ladderStateFromServer(m.ladder) : null;
    if (m.action === 'detach' || m.action === 'dismount') r.ladder = null;
  }
  function resetTraversal() {
    traversalSystem.traversal = null;
    traversalSystem.ladderState = null;
    traversalSystem.traversalIntentUntil = 0;
    traversalSystem.traversalIntentSeq = 0;
    traversalSystem.traversalConsumedIntentSeq = 0;
  }
  Object.assign(traversalSystem, {
    resetTraversal,
    traversalPlanFromServer,
    handleTraversalMessage,
    ladderStateFromServer,
    ladderInputAmount,
    updateLadderAttachLock,
    tryAttachLadder,
    detachLadder,
    updateLadder,
    handleLadderMessage,
  });
}
