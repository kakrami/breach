import { groundStep, touchSprint, gaitStep, crossedStep, followHeight, landingStrength } from '../game-feel.js?v=4.0.0';
import { actorDimensions } from '../actor-rules.js?v=4.0.0';
import { infectionAbilityActive } from '../infection-rules.js?v=4.0.0';
import { CROUCH_HEIGHT, CROUCH_SPEED_MULTIPLIER, GROUND_FOLLOW_DROP } from '../game-config.js?v=4.0.0';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.0.0';
import {
  advanceVerticalMotion,
  advanceKnockback,
  sweepHorizontalMovement,
  createTraversalPlan,
  traversalPose,
} from '../movement-model.js?v=4.0.0';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.0.0';
export function installMovementSystem({
  builderSystem,
  mapsSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  scoresSystem,
  feedbackSystem,
  traversalSystem,
  combatSystem,
  soundSystem,
  actorsSystem,
  rewardsSystem,
  devicesSystem,
  chatSystem,
  lifecycleSystem,
  controllerSystem,
  equipmentSystem,
}) {
  let sprintLatched,
    slideStartedAt,
    slideDirX,
    slideDirZ,
    slideStartSpeed,
    slideRecoveryUntil,
    sprintBlockedUntil,
    moveInput;
  movementSystem.crouchWanted = false;
  movementSystem.crouched = false;
  movementSystem.crouchBlend = 0;
  sprintLatched = false;
  movementSystem.sprinting = false;
  movementSystem.sliding = false;
  slideStartedAt = 0;
  slideDirX = 0;
  slideDirZ = 0;
  slideStartSpeed = 0;
  slideRecoveryUntil = 0;
  sprintBlockedUntil = 0;
  movementSystem.sprintActionReadyAt = 0;
  movementSystem.pendingSprintShot = '';
  movementSystem.pendingSprintShotExpiresAt = 0;
  movementSystem.sprintViewBlend = 0;
  movementSystem.slideViewBlend = 0;
  movementSystem.position = null;
  movementSystem.keys = new Set();
  function updateViewVertical(dt) {
    const target = movementSystem.position.y + predictionSystem.correctionViewY;
    const previous = Number.isFinite(movementSystem.previousViewTarget)
      ? movementSystem.previousViewTarget
      : target;
    movementSystem.previousViewTarget = target;
    if (
      traversalSystem.traversal ||
      traversalSystem.ladderState ||
      !Number.isFinite(movementSystem.viewFeetY) ||
      Math.abs(target - movementSystem.viewFeetY) > tuningSystem.VIEW_VERTICAL_SNAP_DISTANCE
    ) {
      movementSystem.viewFeetY = target;
      return target;
    }
    const rate = playerSystem.onGround
      ? target >= movementSystem.viewFeetY
        ? tuningSystem.GROUND_VIEW_UP_RATE
        : tuningSystem.GROUND_VIEW_DOWN_RATE
      : tuningSystem.AIR_VIEW_RATE;
    movementSystem.viewFeetY = followHeight(
      movementSystem.viewFeetY,
      previous,
      target,
      rate,
      dt,
      playerSystem.onGround ? tuningSystem.GROUND_VIEW_MAX_LAG : 0.085,
    );
    if (Math.abs(target - movementSystem.viewFeetY) < 0.0005) movementSystem.viewFeetY = target;
    return movementSystem.viewFeetY;
  }
  function updateCrouchState(dt = 0) {
    const next = movementSystem.crouchWanted || (movementSystem.crouched && !playerSystem.canStandHere());
    movementSystem.crouched = next;
    const target = movementSystem.crouched ? 1 : 0;
    movementSystem.crouchBlend = playerSystem.expFollow(
      movementSystem.crouchBlend,
      target,
      tuningSystem.CROUCH_VIEW_RATE,
      Math.max(0.001, dt),
    );
    if (Math.abs(target - movementSystem.crouchBlend) < 0.002) movementSystem.crouchBlend = target;
  }
  function weaponSprintOutMs(weapon = playerSystem.currentWeapon) {
    return Math.max(0, Number(loadoutSystem.effectiveWeaponSpec(weapon)?.sprintOutMs) || 0);
  }
  function weaponSprintAdsMs(weapon = playerSystem.currentWeapon) {
    return Math.max(
      0,
      Number(loadoutSystem.effectiveWeaponSpec(weapon)?.sprintAdsMs) || weaponSprintOutMs(weapon) * 0.8,
    );
  }
  function clearQueuedSprintShot() {
    movementSystem.pendingSprintShot = '';
    movementSystem.pendingSprintShotExpiresAt = 0;
  }
  function registerSprintExit(now = performance.now(), weapon = playerSystem.currentWeapon) {
    movementSystem.sprintActionReadyAt = Math.max(
      movementSystem.sprintActionReadyAt,
      now + weaponSprintOutMs(weapon),
    );
  }
  function cancelSprint({ lockMs = 0 } = {}) {
    const now = performance.now(),
      wasSprinting = movementSystem.sprinting;
    sprintLatched = false;
    movementSystem.sprinting = false;
    if (wasSprinting && !movementSystem.sliding) registerSprintExit(now);
    if (lockMs > 0) sprintBlockedUntil = Math.max(sprintBlockedUntil, now + lockMs);
  }
  function sprintInputRequested(input = movementSystem.movementInput()) {
    const touchAuto =
      devicesSystem.touchGameplayControlsVisible() &&
      devicesSystem.touchRoleActive('joy') &&
      touchSprint(input.len, -input.mz, movementSystem.sprinting);
    return (
      movementSystem.keys.has('ShiftLeft') ||
      movementSystem.keys.has('ShiftRight') ||
      sprintLatched ||
      touchAuto
    );
  }
  function sprintEligible(input = movementSystem.movementInput()) {
    const now = performance.now();
    return (
      now >= sprintBlockedUntil &&
      !devicesSystem.fireInputHeld() &&
      !combatSystem.combatActionActive() &&
      !movementSystem.sliding &&
      !opticsSystem.adsWanted &&
      !movementSystem.crouched &&
      !movementSystem.crouchWanted &&
      playerSystem.onGround &&
      !traversalSystem.traversal &&
      !traversalSystem.ladderState &&
      input.len >= tuningSystem.SPRINT_MIN_INPUT &&
      input.mz <= -tuningSystem.SPRINT_MIN_FORWARD
    );
  }
  function toggleSprint() {
    const now = performance.now();
    if (
      !lifecycleSystem.playerMovementActive() ||
      playerSystem.hp <= 0 ||
      traversalSystem.traversal ||
      traversalSystem.ladderState ||
      movementSystem.sliding ||
      now < sprintBlockedUntil
    )
      return;
    sprintLatched = !sprintLatched;
    if (!sprintLatched) movementSystem.sprinting = false;
    predictionSystem.sendCurrentState(true);
  }
  function updateSprintState(input) {
    if (movementSystem.sliding) {
      movementSystem.sprinting = false;
      return false;
    }
    const now = performance.now(),
      requested = sprintInputRequested(input),
      eligible = requested && sprintEligible(input),
      wasSprinting = movementSystem.sprinting;
    movementSystem.sprinting = eligible;
    if (wasSprinting && !movementSystem.sprinting && !movementSystem.sliding) registerSprintExit(now);
    if (
      sprintLatched &&
      !eligible &&
      (now < sprintBlockedUntil ||
        devicesSystem.fireInputHeld() ||
        combatSystem.combatActionActive() ||
        opticsSystem.adsWanted ||
        movementSystem.crouched ||
        movementSystem.crouchWanted ||
        input.len < 0.12 ||
        input.mz > -0.05 ||
        !playerSystem.onGround)
    )
      sprintLatched = false;
    return movementSystem.sprinting;
  }
  function stopSlide({ recover = false } = {}) {
    const wasSliding = movementSystem.sliding;
    movementSystem.sliding = false;
    slideStartedAt = 0;
    slideDirX = slideDirZ = 0;
    slideStartSpeed = 0;
    if (recover && wasSliding) {
      const now = performance.now();
      slideRecoveryUntil = Math.max(slideRecoveryUntil, now + tuningSystem.SLIDE_RECOVERY_MS);
      sprintBlockedUntil = Math.max(sprintBlockedUntil, slideRecoveryUntil);
      movementSystem.crouchWanted = false;
      if (playerSystem.canStandHere()) movementSystem.crouched = false;
    } else if (!recover) slideRecoveryUntil = 0;
  }
  function startSlide() {
    if (
      !movementSystem.sprinting ||
      !playerSystem.onGround ||
      opticsSystem.adsWanted ||
      traversalSystem.traversal ||
      traversalSystem.ladderState
    )
      return false;
    const speed = Math.hypot(playerSystem.moveVelocityX, playerSystem.moveVelocityZ),
      movement = infectionSystem.localMovementSettings();
    if (speed < movement.runSpeed * 0.72) return false;
    const input = movementSystem.movementInput();
    if (input.len < 0.35) return false;
    const inv = speed > 1e-5 ? 1 / speed : 0;
    slideDirX = inv ? playerSystem.moveVelocityX * inv : Math.sin(playerSystem.yaw) * -1;
    slideDirZ = inv ? playerSystem.moveVelocityZ * inv : Math.cos(playerSystem.yaw) * -1;
    slideRecoveryUntil = 0;
    slideStartSpeed = Math.max(speed, movement.runSpeed * tuningSystem.SLIDE_START_SPEED_MULTIPLIER);
    slideStartedAt = performance.now();
    movementSystem.sliding = true;
    movementSystem.crouchWanted = true;
    movementSystem.crouched = true;
    cancelSprint();
    equipmentSystem.setAim(false);
    soundSystem.soundSlide();
    predictionSystem.sendCurrentState(true);
    return true;
  }
  function setCrouch(active) {
    if (movementSystem.sliding && !active)
      stopSlide({
        recover: true,
      });
    movementSystem.crouchWanted = !!active;
    if (movementSystem.crouchWanted) movementSystem.crouched = true;
    else if (playerSystem.canStandHere()) movementSystem.crouched = false;
    predictionSystem.sendCurrentState(true);
  }
  function toggleCrouch() {
    if (
      !lifecycleSystem.playerMovementActive() ||
      playerSystem.hp <= 0 ||
      traversalSystem.traversal ||
      traversalSystem.ladderState
    )
      return;
    if (startSlide()) return;
    const next = !movementSystem.crouchWanted;
    if (!next && !playerSystem.canStandHere()) {
      movementSystem.crouched = true;
      movementSystem.crouchWanted = false;
      feedbackSystem.showActionFeedback('LOW CEILING', 'crouch');
      predictionSystem.sendCurrentState(true);
      return;
    }
    setCrouch(next);
  }
  function traversalDirection() {
    const input = movementSystem.movementInput();
    if (input.len < 0.15) return null;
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
  function traversalCandidate(direction, airborne = !playerSystem.onGround) {
    if (!direction || traversalSystem.traversal) return null;
    return mapsSystem.findTraversalCandidate({
      x: movementSystem.position.x,
      y: movementSystem.position.y,
      z: movementSystem.position.z,
      dirX: direction.x,
      dirZ: direction.z,
      height: playerSystem.currentPlayerHeight(),
      radius: mapsSystem.PLAYER_RADIUS,
      airborne,
    });
  }
  function beginTraversal(candidate, direction, { playJump = false } = {}) {
    if (
      !candidate ||
      !direction ||
      traversalSystem.traversal ||
      traversalSystem.ladderState ||
      !lifecycleSystem.playerMovementActive() ||
      playerSystem.hp <= 0
    )
      return false;
    if (
      remoteActorBlocked(
        candidate.endX,
        candidate.endZ,
        candidate.endY,
        movementSystem.position.x,
        movementSystem.position.z,
        playerSystem.currentPlayerHeight(),
      )
    )
      return false;
    const now = performance.now(),
      seq = ++traversalSystem.traversalSeq,
      plan = createTraversalPlan(
        candidate,
        movementSystem.position.x,
        movementSystem.position.y,
        movementSystem.position.z,
        now,
        seq,
      );
    if (!plan) return false;
    stopSlide();
    cancelSprint();
    traversalSystem.traversal = {
      ...plan,
      dirX: direction.x,
      dirZ: direction.z,
    };
    traversalSystem.traversalConsumedIntentSeq = traversalSystem.traversalIntentSeq;
    traversalSystem.traversalIntentUntil = 0;
    playerSystem.clearCorrectionView();
    playerSystem.resetViewVertical();
    playerSystem.verticalVelocity = 0;
    playerSystem.onGround = false;
    soundSystem.landingKick = 0;
    equipmentSystem.setAim(false);
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    predictionSystem.sendCurrentState(true);
    !builderSystem.builderSession &&
      connectionSystem.send({
        t: 'traverse',
        seq,
        at: Math.round(matchSystem.serverNow()),
        dirX: round3(direction.x),
        dirZ: round3(direction.z),
      });
    if (playJump) soundSystem.soundJump();
    return true;
  }
  function tryTraversal({ vaultOnly = false } = {}) {
    const direction = traversalDirection(),
      candidate = traversalCandidate(direction, !playerSystem.onGround);
    if (!candidate || (vaultOnly && candidate.mode !== 'vault')) return false;
    return beginTraversal(candidate, direction, {
      playJump: playerSystem.onGround,
    });
  }
  function updateTraversal(now) {
    if (!traversalSystem.traversal) return false;
    const pose = traversalPose(traversalSystem.traversal, now);
    if (!pose) {
      traversalSystem.traversal = null;
      return false;
    }
    movementSystem.position.set(pose.x, pose.y, pose.z);
    playerSystem.verticalVelocity = 0;
    playerSystem.onGround = false;
    if (pose.done) {
      const finished = traversalSystem.traversal;
      movementSystem.position.set(finished.endX, finished.endY, finished.endZ);
      traversalSystem.traversal = null;
      playerSystem.onGround = finished.endGrounded !== false;
      playerSystem.verticalVelocity = playerSystem.onGround
        ? 0
        : Number.isFinite(Number(finished.exitVelocityY))
          ? Number(finished.exitVelocityY)
          : -1.15;
      if (playerSystem.onGround) {
        playerSystem.lastGroundedAt = now;
        soundSystem.landingKick = 1;
        soundSystem.landScale = 0.32;
        soundSystem.nextFootstepAt = now + 120;
        soundSystem.soundLanding(0.28);
      } else {
        soundSystem.landingKick = 0;
      }
      predictionSystem.sendCurrentState(true);
    }
    return true;
  }
  function startPlayerJump(now = performance.now(), { allowTraversal = true } = {}) {
    if (movementSystem.sliding) {
      stopSlide();
      movementSystem.crouchWanted = false;
      if (playerSystem.canStandHere()) movementSystem.crouched = false;
    }
    cancelSprint();
    // A crouched player at a window/low barrier gets first chance to vault it.
    // Only require standing headroom when an actual free jump is needed.
    if (
      (movementSystem.crouched || movementSystem.crouchWanted) &&
      allowTraversal &&
      movementSystem.tryTraversal()
    )
      return true;
    if (movementSystem.crouched || movementSystem.crouchWanted) {
      movementSystem.crouchWanted = false;
      if (!playerSystem.canStandHere()) {
        movementSystem.crouched = true;
        feedbackSystem.showActionFeedback('LOW CEILING', 'crouch');
        predictionSystem.sendCurrentState(true);
        return false;
      }
      movementSystem.crouched = false;
    }
    if (
      allowTraversal &&
      playerSystem.onGround &&
      movementSystem.tryTraversal({
        vaultOnly: true,
      })
    )
      return true;
    playerSystem.jumpBufferedUntil = 0;
    playerSystem.lastGroundedAt = -Infinity;
    playerSystem.jumpSeq += 1;
    playerSystem.verticalVelocity = Math.sqrt(
      2 * infectionSystem.localMovementSettings().gravity * infectionSystem.localMovementSettings().jumpHeight,
    );
    playerSystem.onGround = false;
    soundSystem.landingKick = 0;
    predictionSystem.sendCurrentState(true);
    soundSystem.soundJump();
    return true;
  }
  function tryJump() {
    if (!lifecycleSystem.playerMovementActive() || playerSystem.hp <= 0 || traversalSystem.traversal) return;
    if (traversalSystem.ladderState) {
      traversalSystem.detachLadder();
      return;
    }
    const now = performance.now();
    traversalSystem.traversalIntentSeq += 1;
    traversalSystem.traversalIntentUntil = now + 560;
    if (
      playerSystem.onGround ||
      (playerSystem.lastGroundedAt > 0 && now - playerSystem.lastGroundedAt <= tuningSystem.COYOTE_TIME_MS)
    ) {
      startPlayerJump(now);
      return;
    }
    if (movementSystem.tryTraversal()) {
      playerSystem.jumpBufferedUntil = 0;
      return;
    }
    playerSystem.jumpBufferedUntil = now + tuningSystem.JUMP_BUFFER_MS;
  }
  function movementInput() {
    let mx = 0,
      mz = 0;
    if (
      !chatSystem.chatOpen &&
      !scoresSystem.scoreboardOpen &&
      !rewardsSystem.killstreakTargeting &&
      !infectionSystem.infectionBuying() &&
      lifecycleSystem.playerMovementActive() &&
      playerSystem.hp > 0
    ) {
      if (devicesSystem.controllerInputActive()) {
        const controllerMove = controllerSystem.controllerMoveAxes();
        mx = controllerMove.x;
        mz = controllerMove.y;
      } else if (devicesSystem.touchGameplayControlsVisible()) {
        mx = devicesSystem.joy.x;
        mz = devicesSystem.joy.y;
      } else {
        if (movementSystem.keys.has('KeyA')) mx--;
        if (movementSystem.keys.has('KeyD')) mx++;
        if (movementSystem.keys.has('KeyW')) mz--;
        if (movementSystem.keys.has('KeyS')) mz++;
      }
    }
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      lifecycleSystem.shell.canPlay &&
      !infectionSystem.infectionBuying() &&
      playerSystem.hp > 0 &&
      infectionAbilityActive(
        {
          ...infectionSystem.localInfection,
          infected: infectionSystem.localInfected,
        },
        matchSystem.serverNow(),
      )
    ) {
      const a = playerSystem.yaw - infectionSystem.localInfection.abilityYaw;
      mx = Math.sin(a);
      mz = -Math.cos(a);
    }
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    moveInput.mx = mx;
    moveInput.mz = mz;
    moveInput.len = Math.min(1, len);
    return moveInput;
  }
  function effectiveAimYaw() {
    return playerSystem.yaw + (playerSystem.currentWeapon === 'sniper' ? opticsSystem.sniperSwayYaw : 0);
  }
  function updateMovement(dt) {
    const now = performance.now();
    if (!builderSystem.builderSession && !matchAllowsMovement(matchSystem.matchState)) {
      stopSlide();
      cancelSprint();
      traversalSystem.traversal = null;
      traversalSystem.ladderState = null;
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      playerSystem.verticalVelocity = 0;
      playerSystem.knockX = playerSystem.knockZ = 0;
      playerSystem.onGround = true;
      playerSystem.lastGroundedAt = now;
      playerSystem.jumpBufferedUntil = 0;
      traversalSystem.traversalIntentUntil = 0;
      soundSystem.localMoveAmount = graphicsSystem.THREE.MathUtils.lerp(
        soundSystem.localMoveAmount,
        0,
        Math.min(1, dt * 12),
      );
      movementSystem.position.y = mapsSystem.worldSupportHeight(
        movementSystem.position.x,
        movementSystem.position.z,
        movementSystem.position.y,
        false,
      );
      return;
    }
    if (traversalSystem.updateLadder(matchSystem.serverNow(), dt)) {
      predictionSystem.sendCurrentState();
      return;
    }
    if (updateTraversal(now)) {
      soundSystem.localMoveAmount = graphicsSystem.THREE.MathUtils.lerp(
        soundSystem.localMoveAmount,
        0,
        Math.min(1, dt * 10),
      );
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      return;
    }
    if (playerSystem.onGround) playerSystem.lastGroundedAt = now;
    traversalSystem.updateLadderAttachLock(now);
    if (playerSystem.onGround && traversalSystem.tryAttachLadder()) {
      predictionSystem.sendCurrentState(true);
      return;
    }
    if (
      (movementSystem.keys.has('Space') ||
        devicesSystem.touchRoleActive('jump') ||
        (devicesSystem.controllerInputActive() && devicesSystem.gamepadFrame.held[GAMEPAD_BUTTON.A])) &&
      traversalSystem.traversalConsumedIntentSeq !== traversalSystem.traversalIntentSeq
    )
      traversalSystem.traversalIntentUntil = Math.max(traversalSystem.traversalIntentUntil, now + 110);
    if (
      infectionSystem.localInfected &&
      infectionSystem.localInfection.infectionClass === 'leaper' &&
      infectionAbilityActive(
        {
          ...infectionSystem.localInfection,
          infected: true,
        },
        matchSystem.serverNow(),
      ) &&
      infectionSystem.infectionLastLeap !== infectionSystem.localInfection.abilityStartsAt &&
      playerSystem.onGround
    ) {
      infectionSystem.infectionLastLeap = infectionSystem.localInfection.abilityStartsAt;
      startPlayerJump(now, {
        allowTraversal: false,
      });
    }
    const input = movementSystem.movementInput(),
      mx = input.mx,
      mz = input.mz,
      len = input.len,
      movement = infectionSystem.localMovementSettings();
    const sin = Math.sin(playerSystem.yaw),
      cos = Math.cos(playerSystem.yaw);
    movementSystem.updateSprintState(input);
    if (movementSystem.sliding) {
      const elapsed = now - slideStartedAt,
        progress = Math.max(0, Math.min(1, elapsed / Math.max(1, tuningSystem.SLIDE_DURATION_MS)));
      if (!playerSystem.onGround || elapsed >= tuningSystem.SLIDE_DURATION_MS) {
        stopSlide({
          recover: playerSystem.onGround,
        });
      } else {
        const desiredX = mx * cos + mz * sin,
          desiredZ = -mx * sin + mz * cos,
          desiredLen = Math.hypot(desiredX, desiredZ);
        if (desiredLen > 0.15) {
          const nx = desiredX / desiredLen,
            nz = desiredZ / desiredLen,
            steer = 1 - (1 - tuningSystem.SLIDE_STEER) ** (dt * 60);
          slideDirX = slideDirX * (1 - steer) + nx * steer;
          slideDirZ = slideDirZ * (1 - steer) + nz * steer;
          const dl = Math.hypot(slideDirX, slideDirZ) || 1;
          slideDirX /= dl;
          slideDirZ /= dl;
        }
        // Hold the burst briefly, then shed speed hard so a slide feels like a
        // committed movement action instead of crouch carrying sprint momentum.
        const decel = progress * progress,
          endSpeed = movement.runSpeed * tuningSystem.SLIDE_END_SPEED_MULTIPLIER,
          slideSpeed = graphicsSystem.THREE.MathUtils.lerp(slideStartSpeed, endSpeed, decel);
        playerSystem.moveVelocityX = slideDirX * slideSpeed;
        playerSystem.moveVelocityZ = slideDirZ * slideSpeed;
      }
    }
    let groundMotion = null;
    if (!movementSystem.sliding) {
      const recovering = now < slideRecoveryUntil,
        adsMove = playerSystem.smoothstep01(opticsSystem.adsBlend),
        adsMoveSpeedScale = Math.max(
          0.5,
          Math.min(
            1,
            Number(loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon)?.adsMoveSpeedScale) || 1,
          ),
        ),
        baseMoveSpeed = graphicsSystem.THREE.MathUtils.lerp(
          movement.runSpeed,
          movement.walkSpeed * adsMoveSpeedScale,
          adsMove,
        ),
        targetSpeed = recovering
          ? 0
          : baseMoveSpeed *
            (movementSystem.sprinting ? tuningSystem.SPRINT_SPEED_MULTIPLIER : 1) *
            (movementSystem.crouched ? CROUCH_SPEED_MULTIPLIER : 1),
        targetX = recovering ? 0 : (mx * cos + mz * sin) * targetSpeed,
        targetZ = recovering ? 0 : (-mx * sin + mz * cos) * targetSpeed;
      if (playerSystem.onGround) {
        const accel = recovering
          ? tuningSystem.GROUND_BRAKING * 1.45
          : len > 0.04
            ? tuningSystem.GROUND_ACCELERATION
            : tuningSystem.GROUND_BRAKING;
        groundMotion = groundStep(
          playerSystem.moveVelocityX,
          playerSystem.moveVelocityZ,
          targetX,
          targetZ,
          accel,
          dt,
        );
        playerSystem.moveVelocityX = groundMotion.x;
        playerSystem.moveVelocityZ = groundMotion.z;
      } else if (len > 0.04) {
        const next = playerSystem.approachVector(
          playerSystem.moveVelocityX,
          playerSystem.moveVelocityZ,
          targetX,
          targetZ,
          tuningSystem.AIR_ACCELERATION * dt,
        );
        playerSystem.moveVelocityX = next.x;
        playerSystem.moveVelocityZ = next.z;
        const airSpeed = Math.hypot(playerSystem.moveVelocityX, playerSystem.moveVelocityZ),
          airCap = movement.runSpeed;
        if (airSpeed > airCap) {
          playerSystem.moveVelocityX = (playerSystem.moveVelocityX / airSpeed) * airCap;
          playerSystem.moveVelocityZ = (playerSystem.moveVelocityZ / airSpeed) * airCap;
        }
      }
    }
    // Only limit local input. Gravity, contact resolution and external
    // impulses continue to run on the regular physics clock.
    const travel = builderSystem.builderSession ? 1 : connectionSystem.movementWatch.travel;
    const knock = advanceKnockback(playerSystem.knockX, playerSystem.knockZ, dt);
    const dx = (groundMotion?.dx ?? playerSystem.moveVelocityX * dt) * travel + knock.dx;
    const dz = (groundMotion?.dz ?? playerSystem.moveVelocityZ * dt) * travel + knock.dz;
    const startX = movementSystem.position.x,
      startZ = movementSystem.position.z;
    playerSystem.knockX = knock.xVelocity;
    playerSystem.knockZ = knock.zVelocity;
    // Collision resolution already removes the blocked displacement and slides
    // the capsule along the free axis. Do not damp the full velocity merely
    // because one contact occurred: that made continuous wall contact destroy
    // tangential speed every simulation step and could reduce a run to a crawl.
    const horizontalMove = movementSystem.moveHorizontal(dx, dz);
    // Release pressure against a wall immediately without losing travel along it.
    if (groundMotion && horizontalMove.blocked) {
      if (Math.abs(movementSystem.position.x - startX) < 1e-6 && Math.abs(dx) > 1e-5)
        playerSystem.moveVelocityX = 0;
      if (Math.abs(movementSystem.position.z - startZ) < 1e-6 && Math.abs(dz) > 1e-5)
        playerSystem.moveVelocityZ = 0;
    }
    const moved = Math.hypot(movementSystem.position.x - startX, movementSystem.position.z - startZ),
      wasGround = playerSystem.onGround,
      previousY = movementSystem.position.y;
    const verticalStep = advanceVerticalMotion(previousY, playerSystem.verticalVelocity, movement.gravity, dt);
    const vertical = mapsSystem.resolveCeilingCollision(
      previousY,
      verticalStep.y,
      movementSystem.position.x,
      movementSystem.position.z,
      playerSystem.currentPlayerHeight(),
    );
    movementSystem.position.y = vertical.y;
    playerSystem.verticalVelocity = verticalStep.velocity;
    if (vertical.hit && playerSystem.verticalVelocity > 0) playerSystem.verticalVelocity = 0;
    const ground = mapsSystem.activeWorldCollision.worldFootingHeight(
      movementSystem.position.x,
      movementSystem.position.z,
      movementSystem.position.y,
      previousY,
    );
    if (
      movementSystem.position.y <= ground ||
      (wasGround && playerSystem.verticalVelocity <= 0 && movementSystem.position.y < ground + 0.3)
    ) {
      const landingSpeed = !wasGround ? Math.max(0, -playerSystem.verticalVelocity) : 0;
      movementSystem.position.y = ground;
      playerSystem.verticalVelocity = 0;
      playerSystem.onGround = true;
      playerSystem.lastGroundedAt = now;
      const exit = mapsSystem.activeWorldCollision.recoverBoxOverlap(
        movementSystem.position.x,
        movementSystem.position.y,
        movementSystem.position.z,
        playerSystem.currentPlayerHeight(),
      );
      if (
        exit &&
        !remoteActorBlocked(exit.x, exit.z, exit.y, movementSystem.position.x, movementSystem.position.z)
      )
        movementSystem.position.set(exit.x, exit.y, exit.z);
      if (!wasGround) {
        soundSystem.landScale = landingStrength(landingSpeed);
        soundSystem.landingKick = soundSystem.landScale > 0 ? 1 : 0;
        soundSystem.nextFootstepAt = now + 120;
        if (soundSystem.landScale > 0) soundSystem.soundLanding(0.23 + 0.59 * soundSystem.landScale);
      }
      if (playerSystem.jumpBufferedUntil > now) {
        startPlayerJump(now, {
          allowTraversal: false,
        });
        return;
      }
    } else playerSystem.onGround = false;
    if (playerSystem.jumpBufferedUntil && playerSystem.jumpBufferedUntil <= now)
      playerSystem.jumpBufferedUntil = 0;
    if (
      horizontalMove?.blocked &&
      traversalSystem.traversalConsumedIntentSeq !== traversalSystem.traversalIntentSeq &&
      now < traversalSystem.traversalIntentUntil &&
      movementSystem.tryTraversal()
    )
      return;
    const travelSpeed = dt > 0 ? moved / dt : 0;
    const moveRatio = graphicsSystem.THREE.MathUtils.clamp(
      travelSpeed / Math.max(0.1, movement.runSpeed),
      0,
      1,
    );
    soundSystem.localMoveAmount = playerSystem.expFollow(soundSystem.localMoveAmount, moveRatio, 14, dt);
    if (playerSystem.onGround && playerSystem.hp > 0 && !movementSystem.sliding && travelSpeed > 0.35) {
      const previous = soundSystem.moveBobPhase;
      soundSystem.moveBobPhase = gaitStep(previous, moved, movement.runSpeed, movementSystem.crouched);
      if (crossedStep(previous, soundSystem.moveBobPhase) && now >= soundSystem.nextFootstepAt) {
        soundSystem.soundFootstep(
          soundSystem.footstepSide,
          (0.2 + 0.18 * moveRatio) * (movementSystem.crouched ? 0.57 : movementSystem.sprinting ? 1.12 : 1),
        );
        soundSystem.footstepSide ^= 1;
        soundSystem.nextFootstepAt = now + 120;
      }
    }
  }
  function remoteActorBlocked(x, z, y, fromX, fromZ, playerHeight = playerSystem.currentPlayerHeight()) {
    for (const r of actorsSystem.remotes.values()) {
      if (!r || Number(r.hp) <= 0) continue;
      const actor = r.snapshots.at(-1) ?? r.group?.position;
      if (!actor) continue;
      const ax = Number(actor.x),
        ay = Number(actor.y),
        az = Number(actor.z);
      if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)) continue;
      const dimensions = actorDimensions(r, {
          height: mapsSystem.PLAYER_HEIGHT,
          radius: mapsSystem.PLAYER_RADIUS,
          crouchHeight: CROUCH_HEIGHT,
        }),
        actorHeight = dimensions.height;
      if (y + playerHeight - 0.08 <= ay || y >= ay + actorHeight - 0.08) continue;
      const minDist = mapsSystem.PLAYER_RADIUS + dimensions.radius + 0.02,
        newDist = Math.hypot(x - ax, z - az),
        oldDist = Math.hypot(fromX - ax, fromZ - az);
      if (newDist < minDist && (oldDist >= minDist || newDist < oldDist - 0.002)) return true;
    }
    return false;
  }
  function moveHorizontal(dx, dz) {
    const next = sweepHorizontalMovement({
      x: movementSystem.position.x,
      y: movementSystem.position.y,
      z: movementSystem.position.z,
      dx,
      dz,
      grounded: playerSystem.onGround,
      arenaLimit: mapsSystem.ARENA_LIMIT,
      followDrop: GROUND_FOLLOW_DROP,
      supportHeight: (x, z, y) =>
        mapsSystem.activeWorldCollision.worldFootingHeight(x, z, y, y, movementSystem.crouched),
      stepUpHeight: (x, z, y, maxStep) =>
        mapsSystem.worldStepUpHeight(x, z, y, maxStep, mapsSystem.PLAYER_RADIUS),
      maxStepHeight: mapsSystem.MAX_STEP_HEIGHT,
      blockedAt: (x, z, y, fromX, fromZ, fromY) =>
        mapsSystem.worldMoveBlockedAt(
          x,
          z,
          y,
          fromX,
          fromZ,
          playerSystem.currentPlayerHeight(),
          mapsSystem.PLAYER_RADIUS,
          fromY,
        ) || remoteActorBlocked(x, z, y, fromX, fromZ),
    });
    movementSystem.position.set(next.x, next.y, next.z);
    playerSystem.onGround = next.grounded;
    return next;
  }
  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }
  function round4(n) {
    return Math.round(n * 10000) / 10000;
  }
  movementSystem.viewFeetY = NaN;
  movementSystem.previousViewTarget = NaN;
  moveInput = {
    mx: 0,
    mz: 0,
    len: 0,
  };
  Object.assign(movementSystem, {
    updateSprintState,
    moveHorizontal,
    tryTraversal,
    updateViewVertical,
    updateCrouchState,
    weaponSprintOutMs,
    weaponSprintAdsMs,
    clearQueuedSprintShot,
    cancelSprint,
    toggleSprint,
    stopSlide,
    toggleCrouch,
    updateTraversal,
    startPlayerJump,
    tryJump,
    movementInput,
    effectiveAimYaw,
    updateMovement,
    remoteActorBlocked,
    round3,
    round4,
  });
}
