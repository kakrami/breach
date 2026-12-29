import { unit as clamp01 } from '../game-feel.js?v=4.14.130';
import { ATTACHMENTS, weaponFamily } from '../game-config.js?v=4.14.130';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.14.130';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.130';
export function installOpticsSystem({
  graphicsSystem,
  loadoutSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  traversalSystem,
  soundSystem,
  devicesSystem,
  lifecycleSystem,
  controllerSystem,
  scenerySystem,
  rewardsSystem,
  replaysSystem,
}) {
  let sniperBreathSteadyBlend,
    sniperSwayScopeBlend,
    thermalOpticWorldBlend,
    thermalOpticLastCollectAt,
    thermalOpticColorScratch;
  opticsSystem.adsWanted = false;
  opticsSystem.adsBlend = 0;
  opticsSystem.baseFov = 70;
  opticsSystem.sniperBreathReserve = 1;
  sniperBreathSteadyBlend = 0;
  sniperSwayScopeBlend = 0;
  opticsSystem.sniperBreathExhausted = false;
  opticsSystem.sniperBreathActive = false;
  opticsSystem.sniperSwayYaw = 0;
  opticsSystem.sniperSwayPitch = 0;
  opticsSystem.lastWastedBy = '';
  opticsSystem.lastWastedWeapon = '';
  opticsSystem.lastWastedHeadshot = false;
  opticsSystem.lastWastedDistance = 0;
  opticsSystem.deathViewStartYaw = 0;
  opticsSystem.deathViewStartPitch = 0;
  opticsSystem.thermalOpticBackgroundState = null;
  opticsSystem.thermalOpticFogState = null;
  thermalOpticWorldBlend = 0;
  thermalOpticLastCollectAt = 0;
  thermalOpticColorScratch = null;
  function weaponOpticSpec(weapon = playerSystem.currentWeapon) {
    const id = String(loadoutSystem.attachmentsForWeapon(weapon)?.optic || '');
    return id ? ATTACHMENTS[id] || null : null;
  }
  function scopeZoomLabelForWeapon(weapon = playerSystem.currentWeapon) {
    return String(weaponOpticSpec(weapon)?.zoomLabel || (weaponFamily(weapon) === 'sniper' ? '4X' : ''));
  }
  function activeScopeZoomLabel() {
    return scopeZoomLabelForWeapon(playerSystem.currentWeapon) || 'SCOPE';
  }
  function sniperTargetFov() {
    return Number(loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon)?.adsFov) || 18;
  }
  function magnifiedScopeFov() {
    if (opticsSystem.adsBlend <= 0.2) return 0;
    if (weaponFamily(playerSystem.currentWeapon) === 'sniper' || thermalOpticMode())
      return Number(loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon)?.adsFov) || 0;
    return 0;
  }
  function magnifiedScopeSensitivityBase() {
    const fov =
      Number(loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon)?.adsFov) || opticsSystem.baseFov;
    return fov <= 10.5 ? 0.15 : fov <= 13.5 ? 0.2 : 0.28;
  }
  function thermalOpticMode() {
    return String(weaponOpticSpec(playerSystem.currentWeapon)?.thermalMode || '');
  }
  function thermalOpticScopeAmount() {
    if (!thermalOpticMode()) return 0;
    if (weaponFamily(playerSystem.currentWeapon) === 'sniper') return sniperMaskAmount();
    const t = playerSystem.smoothstep01((clamp01(opticsSystem.adsBlend) - 0.52) / 0.43);
    return Math.pow(t, 1.45);
  }
  function activeScopeMaskAmount() {
    return weaponFamily(playerSystem.currentWeapon) === 'sniper' ? sniperMaskAmount() : thermalOpticScopeAmount();
  }
  function activeScopeReticleAmount() {
    return weaponFamily(playerSystem.currentWeapon) === 'sniper'
      ? sniperReticleAmount()
      : playerSystem.smoothstep01((thermalOpticScopeAmount() - 0.48) / 0.42);
  }
  function thermalOpticAmount() {
    if (!thermalOpticMode()) return 0;
    if (weaponFamily(playerSystem.currentWeapon) === 'sniper')
      return playerSystem.smoothstep01((sniperAdsMotion() - 0.66) / 0.28);
    return playerSystem.smoothstep01((thermalOpticScopeAmount() - 0.42) / 0.48);
  }
  // Creature vision is independent of the equipped rifle and its ADS state.
  function devourerThermalActive() {
    return !!rewardsSystem?.killstreakTargeting?.devourerId &&
      playerSystem.hp > 0 && !replaysSystem?.replayPlayback;
  }
  function thermalOpticWorldAmount() {
    if (devourerThermalActive()) return 1;
    if (!thermalOpticMode()) return 0;
    if (weaponFamily(playerSystem.currentWeapon) === 'sniper')
      return playerSystem.smoothstep01((sniperMaskAmount() - 0.88) / 0.1);
    return playerSystem.smoothstep01((thermalOpticScopeAmount() - 0.82) / 0.15);
  }
  function thermalGrayTarget(color, mode, out) {
    out = out || thermalOpticColorScratch || (thermalOpticColorScratch = new graphicsSystem.THREE.Color());
    const lum = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722,
      gray = graphicsSystem.THREE.MathUtils.clamp(
        lum * (mode === 'white' ? 0.38 : 0.44) + (mode === 'white' ? 0.022 : 0.028),
        0.018,
        mode === 'white' ? 0.44 : 0.5,
      );
    return out.setRGB(gray, gray, gray);
  }
  function captureThermalOpticMaterial(mat) {
    if (
      !mat ||
      mat.userData?.factionUniform ||
      mat.userData?.modSky ||
      mat.userData?.thermalOpticSignature ||
      controllerSystem.thermalOpticMaterialStates.has(mat) ||
      !mat.color?.isColor
    )
      return;
    const map = mat.map || null,
      thermalMap = map?.userData?.worldTextureName
        ? scenerySystem.getWorldThermalTexture(map.userData.worldTextureName)
        : map?.userData?.thermalTexture || null;
    controllerSystem.thermalOpticMaterialStates.set(mat, {
      color: mat.color.clone(),
      emissive: mat.emissive?.isColor ? mat.emissive.clone() : null,
      map,
      thermalMap,
    });
  }
  function collectThermalOpticSceneState() {
    if (!graphicsSystem.scene) return;
    graphicsSystem.scene.traverse((obj) => {
      if (obj.isLight) {
        if (!controllerSystem.thermalOpticLightStates.has(obj))
          controllerSystem.thermalOpticLightStates.set(obj, {
            color: obj.color?.clone?.() || null,
            groundColor: obj.groundColor?.clone?.() || null,
          });
        return;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) captureThermalOpticMaterial(mat);
    });
    if (!opticsSystem.thermalOpticBackgroundState && graphicsSystem.scene.background?.isColor)
      opticsSystem.thermalOpticBackgroundState = graphicsSystem.scene.background.clone();
    if (!opticsSystem.thermalOpticFogState && graphicsSystem.scene.fog?.color?.isColor)
      opticsSystem.thermalOpticFogState = graphicsSystem.scene.fog.color.clone();
  }
  function updateThermalOpticWorld() {
    scenerySystem.updateDevourerBoundaries?.(devourerThermalActive()&&rewardsSystem.killstreakTargeting.kind==='devourer');
    const mode = devourerThermalActive() ? 'white' : thermalOpticMode(),
      amount = thermalOpticWorldAmount(),
      now = performance.now();
    if (scenerySystem.modSkyRoot?.isMesh) scenerySystem.modSkyRoot.visible = amount < 0.5;
    if (amount > 0.001 && (thermalOpticWorldBlend <= 0.001 || now - thermalOpticLastCollectAt > 500)) {
      collectThermalOpticSceneState();
      thermalOpticLastCollectAt = now;
    }
    if (
      !controllerSystem.thermalOpticMaterialStates.size &&
      !controllerSystem.thermalOpticLightStates.size &&
      !opticsSystem.thermalOpticBackgroundState &&
      !opticsSystem.thermalOpticFogState
    ) {
      thermalOpticWorldBlend = amount;
      return;
    }
    for (const [mat, state] of controllerSystem.thermalOpticMaterialStates) {
      if (!mat?.color?.isColor) continue;
      thermalGrayTarget(state.color, mode || 'white', thermalOpticColorScratch);
      mat.color.copy(state.color).lerp(thermalOpticColorScratch, amount);
      if (state.emissive && mat.emissive?.isColor) {
        thermalGrayTarget(state.emissive, mode || 'white', thermalOpticColorScratch).multiplyScalar(0.28);
        mat.emissive.copy(state.emissive).lerp(thermalOpticColorScratch, amount);
      }
      const nextMap = amount > 0.32 && state.thermalMap ? state.thermalMap : state.map;
      if (mat.map !== nextMap) mat.map = nextMap;
    }
    for (const [light, state] of controllerSystem.thermalOpticLightStates) {
      if (state.color && light.color?.isColor) {
        thermalGrayTarget(state.color, mode || 'white', thermalOpticColorScratch);
        light.color.copy(state.color).lerp(thermalOpticColorScratch, amount);
      }
      if (state.groundColor && light.groundColor?.isColor) {
        thermalGrayTarget(state.groundColor, mode || 'white', thermalOpticColorScratch);
        light.groundColor.copy(state.groundColor).lerp(thermalOpticColorScratch, amount);
      }
    }
    if (opticsSystem.thermalOpticBackgroundState && graphicsSystem.scene?.background?.isColor) {
      thermalGrayTarget(opticsSystem.thermalOpticBackgroundState, mode || 'white', thermalOpticColorScratch);
      graphicsSystem.scene.background
        .copy(opticsSystem.thermalOpticBackgroundState)
        .lerp(thermalOpticColorScratch, amount);
    }
    if (opticsSystem.thermalOpticFogState && graphicsSystem.scene?.fog?.color?.isColor) {
      thermalGrayTarget(opticsSystem.thermalOpticFogState, mode || 'white', thermalOpticColorScratch);
      graphicsSystem.scene.fog.color
        .copy(opticsSystem.thermalOpticFogState)
        .lerp(thermalOpticColorScratch, amount);
    }
    thermalOpticWorldBlend = amount;
    if (amount <= 0.001) {
      controllerSystem.thermalOpticMaterialStates.clear();
      controllerSystem.thermalOpticLightStates.clear();
      opticsSystem.thermalOpticBackgroundState = null;
      opticsSystem.thermalOpticFogState = null;
      thermalOpticLastCollectAt = 0;
    }
  }
  function sniperAdsMotion() {
    if (weaponFamily(playerSystem.currentWeapon) !== 'sniper') return 0;
    const t = clamp01(opticsSystem.adsBlend);
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  function sniperCenterAmount() {
    const t = sniperAdsMotion();
    return 1 - Math.pow(1 - t, 2.35);
  }
  function sniperEyeAmount() {
    const t = sniperAdsMotion();
    return Math.pow(t, 1.18);
  }
  function sniperZoomAmount() {
    const t = sniperAdsMotion();
    return Math.pow(t, 1.42);
  }
  function sniperMaskAmount() {
    if (!weaponOpticSpec(playerSystem.currentWeapon)) return 0;
    const t = sniperAdsMotion();
    return Math.pow(t, 2.85);
  }
  function sniperReticleAmount() {
    if (!weaponOpticSpec(playerSystem.currentWeapon)) return 0;
    const t = sniperAdsMotion();
    return playerSystem.smoothstep01((t - 0.72) / 0.24);
  }
  function weaponHiddenForScope(weapon = playerSystem.currentWeapon) {
    if (weapon !== playerSystem.currentWeapon) return false;
    if (weaponFamily(weapon) === 'sniper')
      return !!weaponOpticSpec(playerSystem.currentWeapon) && opticsSystem.adsBlend >= controllerSystem.SNIPER_WEAPON_HIDE_BLEND;
    return !!thermalOpticMode() && thermalOpticScopeAmount() >= 0.94;
  }
  function sniperWeaponHiddenForScope() {
    return weaponHiddenForScope(playerSystem.currentWeapon);
  }
  function sniperAdsPose() {
    const id = String(loadoutSystem.attachmentsForWeapon(playerSystem.currentWeapon)?.optic || '');
    return (
      (id
        ? graphicsSystem.weaponViews?.[playerSystem.currentWeapon]?.group?.userData.attachmentVisuals?.[id]?.userData.adsPose
        : graphicsSystem.weaponViews?.[playerSystem.currentWeapon]?.group?.userData.adsPose) || {
        x: 0,
        y: -controllerSystem.SNIPER_SCOPE_AXIS_Y,
        z: -0.235,
        rx: 0,
        ry: 0,
        rz: 0,
      }
    );
  }
  function sniperBreathEligible() {
    return (
      weaponFamily(playerSystem.currentWeapon) === 'sniper' &&
      opticsSystem.adsWanted &&
      opticsSystem.adsBlend >= controllerSystem.SNIPER_BREATH_READY_BLEND &&
      playerSystem.hp > 0 &&
      lifecycleSystem.shell.canPlay &&
      matchAllowsCombat(matchSystem.matchState) &&
      !playerSystem.reloadUntil &&
      !traversalSystem.traversal &&
      !traversalSystem.ladderState
    );
  }
  function sniperBreathInputHeld() {
    if (!sniperBreathEligible()) return false;
    if (movementSystem.keys.has('ShiftLeft') || movementSystem.keys.has('ShiftRight')) return true;
    if (devicesSystem.controllerInputActive() && !!devicesSystem.gamepadFrame?.held?.[GAMEPAD_BUTTON.LS])
      return true;
    return devicesSystem.touchRoleActive('steady');
  }
  function resetSniperBreath({ full = true } = {}) {
    sniperBreathSteadyBlend = 0;
    sniperSwayScopeBlend = 0;
    opticsSystem.sniperBreathExhausted = false;
    opticsSystem.sniperBreathActive = false;
    opticsSystem.sniperSwayYaw = 0;
    opticsSystem.sniperSwayPitch = 0;
    if (full) opticsSystem.sniperBreathReserve = 1;
  }
  function updateSniperBreathing(dt, now = performance.now()) {
    const frameDt = Math.min(0.05, Math.max(0, Number(dt) || 0)),
      inputHeld = sniperBreathInputHeld();
    if (inputHeld && !opticsSystem.sniperBreathExhausted && opticsSystem.sniperBreathReserve > 0.0001) {
      opticsSystem.sniperBreathActive = true;
      opticsSystem.sniperBreathReserve = Math.max(
        0,
        opticsSystem.sniperBreathReserve - frameDt / (controllerSystem.SNIPER_BREATH_HOLD_MS / 1000),
      );
      if (opticsSystem.sniperBreathReserve <= 0.0001) {
        opticsSystem.sniperBreathReserve = 0;
        opticsSystem.sniperBreathExhausted = true;
        opticsSystem.sniperBreathActive = false;
      }
    } else {
      opticsSystem.sniperBreathActive = false;
      opticsSystem.sniperBreathReserve = Math.min(
        1,
        opticsSystem.sniperBreathReserve + frameDt / (controllerSystem.SNIPER_BREATH_RECOVER_MS / 1000),
      );
      if (!inputHeld && opticsSystem.sniperBreathReserve >= controllerSystem.SNIPER_BREATH_RESTART_RESERVE)
        opticsSystem.sniperBreathExhausted = false;
    }
    const target = opticsSystem.sniperBreathActive ? 1 : 0,
      follow = 1 - Math.exp(-(target ? 18 : 7) * frameDt);
    sniperBreathSteadyBlend += (target - sniperBreathSteadyBlend) * follow;
    const scopeTarget = sniperBreathEligible() ? 1 : 0,
      scopeFollow = 1 - Math.exp(-(scopeTarget ? 6 : 28) * frameDt);
    sniperSwayScopeBlend += (scopeTarget - sniperSwayScopeBlend) * scopeFollow;
    if (sniperSwayScopeBlend <= 0.0001) {
      opticsSystem.sniperSwayYaw = 0;
      opticsSystem.sniperSwayPitch = 0;
      return;
    }
    const seconds = now * 0.001,
      steadyScale = 1 - 0.965 * sniperBreathSteadyBlend,
      moveScale = 1 + clamp01(soundSystem.localMoveAmount) * 0.32;
    // Two slow, offset harmonics avoid a mechanical circle while keeping the
    // motion readable as breathing. The reticle stays fixed; this moves the real
    // camera/shot ray beneath it, so what the player sees is what the rifle fires.
    const yawWave = Math.sin(seconds * 1.18 + 0.35) * 0.00165 + Math.sin(seconds * 0.53 + 1.9) * 0.00055;
    const pitchWave = Math.sin(seconds * 1.53 + 0.82) * 0.0022 + Math.sin(seconds * 0.69 + 2.25) * 0.00065;
    opticsSystem.sniperSwayYaw = yawWave * sniperSwayScopeBlend * steadyScale * moveScale;
    opticsSystem.sniperSwayPitch = pitchWave * sniperSwayScopeBlend * steadyScale * moveScale;
  }
  opticsSystem.deathViewTargetYaw = NaN;
  Object.assign(opticsSystem, {
    activeScopeZoomLabel,
    sniperTargetFov,
    magnifiedScopeFov,
    magnifiedScopeSensitivityBase,
    thermalOpticMode,
    thermalOpticScopeAmount,
    activeScopeMaskAmount,
    activeScopeReticleAmount,
    thermalOpticAmount,
    thermalOpticWorldAmount,
    devourerThermalActive,
    updateThermalOpticWorld,
    sniperCenterAmount,
    sniperEyeAmount,
    sniperZoomAmount,
    weaponHiddenForScope,
    sniperWeaponHiddenForScope,
    sniperAdsPose,
    resetSniperBreath,
    updateSniperBreathing,
  });
}
