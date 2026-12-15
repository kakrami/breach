import { unit as clamp01 } from '../game-feel.js?v=4.0.0';
import { createMotion } from '../view-motion.js?v=4.0.0';
import { CROUCH_HEIGHT } from '../game-config.js?v=4.0.0';
export function installPlayerSystem({
  rulesSystem,
  preferencesSystem,
  mapsSystem,
  tuningSystem,
  identitySystem,
  gearSystem,
  playerSystem,
  movementSystem,
  predictionSystem,
  soundSystem,
  lobbySystem,
  snapshotSystem,
  equipmentSystem,
  viewSystem,
}) {
  playerSystem.hp = 100;
  playerSystem.wastedUntil = 0;
  // These four values always transition together, on prediction, ack and cancellation.
  function clearReload() {
    playerSystem.reloadRequestPending = false;
    playerSystem.reloadWeapon = '';
    playerSystem.reloadStartedAt = playerSystem.reloadUntil = 0;
  }
  function startReload(weapon, start, duration) {
    playerSystem.reloadRequestPending = true;
    playerSystem.reloadWeapon = weapon;
    playerSystem.reloadStartedAt = start;
    playerSystem.reloadUntil = start + duration;
  }
  function syncReload(state) {
    const end = Number(state.reloadAt);
    if (!Number.isFinite(end) || end <= 0) return clearReload();
    const weapon = state.reloadWeapon || playerSystem.currentWeapon;
    playerSystem.reloadRequestPending = false;
    playerSystem.reloadWeapon = weapon;
    playerSystem.reloadUntil = end;
    playerSystem.reloadStartedAt = end - rulesSystem.weaponRules(weapon).reloadMs;
  }
  clearReload();
  playerSystem.pendingWeapon = '';
  playerSystem.flashUntil = 0;
  playerSystem.flashPeakUntil = 0;
  playerSystem.yaw = 0;
  playerSystem.pitch = 0;
  playerSystem.recoilDebtPitch = 0;
  playerSystem.recoilDebtYaw = 0;
  playerSystem.recoilPatternPitch = 0;
  playerSystem.recoilPatternYaw = 0;
  playerSystem.recoilBurstActive = false;
  playerSystem.recoilBurstWeapon = '';
  playerSystem.recoilBurstReleaseAt = 0;
  playerSystem.recoilBurstEndedAt = 0;
  playerSystem.weaponKickZ = 0;
  playerSystem.weaponKickVelocity = 0;
  playerSystem.verticalVelocity = 0;
  playerSystem.moveVelocityX = 0;
  playerSystem.moveVelocityZ = 0;
  playerSystem.knockX = 0;
  playerSystem.knockZ = 0;
  playerSystem.jumpSeq = 0;
  playerSystem.lastGroundedAt = 0;
  playerSystem.jumpBufferedUntil = 0;
  playerSystem.onGround = true;
  playerSystem.lastShotVisualAt = 0;
  playerSystem.lastLocalShotAt = 0;
  function syncLocalStatus() {
    if (playerSystem.hp <= 0) equipmentSystem.setAim(false);
    lobbySystem.syncPauseContext();
  }
  function currentPlayerHeight() {
    return movementSystem.crouched ? CROUCH_HEIGHT : mapsSystem.PLAYER_HEIGHT;
  }
  function canStandHere() {
    return !mapsSystem.worldHeightExpansionBlockedAt(
      movementSystem.position.x,
      movementSystem.position.z,
      movementSystem.position.y,
      CROUCH_HEIGHT,
      mapsSystem.PLAYER_HEIGHT,
      mapsSystem.PLAYER_RADIUS,
    );
  }
  function expFollow(current, target, rate, dt) {
    return current + (target - current) * (1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt)));
  }
  function approachVector(x, z, targetX, targetZ, maxDelta) {
    const dx = targetX - x,
      dz = targetZ - z,
      d = Math.hypot(dx, dz);
    if (d <= maxDelta || d < 1e-7)
      return {
        x: targetX,
        z: targetZ,
      };
    const scale = maxDelta / d;
    return {
      x: x + dx * scale,
      z: z + dz * scale,
    };
  }
  function smoothstep01(value) {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
  }
  function resetViewVertical() {
    snapshotSystem.localDrive = null;
    viewSystem.viewMotion = createMotion();
    viewSystem.viewExchange = null;
    movementSystem.slideViewBlend = movementSystem.sprintViewBlend = 0;
    movementSystem.previousViewTarget = movementSystem.viewFeetY = movementSystem.position
      ? movementSystem.position.y
      : NaN;
    soundSystem.moveBobPhase = Math.PI * 0.64;
    soundSystem.landingKick = 0;
    soundSystem.airOffset = 0;
  }
  function clearCorrectionView() {
    predictionSystem.correctionViewX = 0;
    predictionSystem.correctionViewY = 0;
    predictionSystem.correctionViewZ = 0;
  }
  function applyStartingGear() {
    playerSystem.currentWeapon = identitySystem.preferredPrimary;
    playerSystem.ammo = tuningSystem.freshClientAmmo();
    playerSystem.equipment = tuningSystem.freshClientEquipment(
      gearSystem.tacticalEquipment,
      gearSystem.lethalEquipment,
    );
    playerSystem.assaultFireMode =
      preferencesSystem.preferences.getItem('breachAssaultFireMode') === 'semi' ? 'semi' : 'auto';
  }
  function resetReadiness() {
    playerSystem.fireReadyAt = gearSystem.freshClientFireReady();
  }
  Object.assign(playerSystem, {
    clearReload,
    startReload,
    syncReload,
    syncLocalStatus,
    currentPlayerHeight,
    canStandHere,
    expFollow,
    approachVector,
    smoothstep01,
    resetViewVertical,
    clearCorrectionView,
    applyStartingGear,
    resetReadiness,
  });
}
