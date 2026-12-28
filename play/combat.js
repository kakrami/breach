import { ignite } from '../muzzle.js?v=4.14.121';
import { INFECTION } from '../infection-rules.js?v=4.14.121';
import {
  WEAPON_ORDER,
  MELEE_SPECS, normalizeMelee,
  weaponFamily,
  nextFireDeadline,
  WEAPON_SPECS,
  ATTACHMENTS,
  weaponHasAttachment,
  weaponHeatAfterDelay,
  weaponHeatAfterShot,
} from '../game-config.js?v=4.14.121';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.14.121';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.121';
export function installCombatSystem({
  rewardsSystem,graphicsSystem,
  gearSystem,
  avatarsSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  connectionSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  traversalSystem,
  combatSystem,
  soundSystem,
  diagnosticsSystem,
  snapshotSystem,
  effectsSystem,
  devicesSystem,
  lifecycleSystem,
  controllerSystem,
  equipmentSystem,
}) {
  let RECOIL_SINGLE_YAW_PATTERN;
  combatSystem.battleRifleCycleStartedAt = 0;
  combatSystem.battleRifleCycleDuration = 1000;
  combatSystem.battleRifleBoltSoundPlayed = false;
  combatSystem.meleeReadyAt = 0;
  combatSystem.meleePresentation = null;
  function equipmentAimKind() {
    return combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_AIM
      ? combatSystem.combatAction.kind
      : '';
  }
  function combatWeaponAvailable(now = performance.now(), defensive = false) {
    return (defensive || !rewardsSystem?.veiled?.()) && now >= combatSystem.meleeReadyAt && (
      combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.READY ||
      (combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.WEAPON_RECOVER &&
        now >= combatSystem.combatAction.recoverUntil)
    );
  }
  function combatActionActive() {
    return performance.now()<combatSystem.meleeReadyAt || combatSystem.combatAction.phase !== combatSystem.COMBAT_ACTION.READY;
  }
  function startBattleRifleCycle(
    now = performance.now(),
    duration = rulesSystem.weaponRules(playerSystem.currentWeapon).cooldownMs,
  ) {
    combatSystem.battleRifleCycleStartedAt = now;
    combatSystem.battleRifleCycleDuration = duration;
    combatSystem.battleRifleBoltSoundPlayed = false;
  }
  function beginRecoilBurst(weapon = playerSystem.currentWeapon) {
    if (!automaticRecoilActive(weapon)) return;
    playerSystem.recoilBurstReleaseAt = 0;
    if (playerSystem.recoilBurstActive && playerSystem.recoilBurstWeapon === weapon) return;
    playerSystem.recoilBurstActive = true;
    playerSystem.recoilBurstWeapon = weapon;
    combatSystem.localRecoilStep[weapon] = -1;
    // A quick re-trigger can happen before the previous burst has recovered. The
    // remaining vertical recoil debt is the new burst's baseline; starting the
    // envelope from zero here would stack a second full climb on top of it.
    playerSystem.recoilPatternPitch = Math.max(0, playerSystem.recoilDebtPitch);
    playerSystem.recoilPatternYaw = 0;
  }
  function endRecoilBurst(releasedAt = performance.now()) {
    if (
      playerSystem.recoilBurstWeapon &&
      combatSystem.localRecoilStep[playerSystem.recoilBurstWeapon] !== undefined
    )
      combatSystem.localRecoilStep[playerSystem.recoilBurstWeapon] = -1;
    playerSystem.recoilBurstActive = false;
    playerSystem.recoilBurstWeapon = '';
    playerSystem.recoilBurstReleaseAt = 0;
    playerSystem.recoilBurstEndedAt = releasedAt;
    playerSystem.recoilPatternPitch = 0;
    playerSystem.recoilPatternYaw = 0;
  }
  function scheduleRecoilBurstRelease() {
    if (
      !playerSystem.recoilBurstActive ||
      !playerSystem.recoilBurstWeapon ||
      playerSystem.recoilBurstReleaseAt
    )
      return;
    // One/two bad mobile input frames must not split an automatic burst, but this
    // qualification window is independent from recoil recovery timing.
    playerSystem.recoilBurstReleaseAt = performance.now();
  }
  function endRecoilBurstIfReleased() {
    if (!devicesSystem.fireInputHeld()) scheduleRecoilBurstRelease();
    else playerSystem.recoilBurstReleaseAt = 0;
  }
  function clearFireInput() {
    devicesSystem.mouseFireDown = false;
    devicesSystem.gamepadFireDown = false;
    for (const [id, role] of devicesSystem.touchRoles)
      if (role === 'fire' || role === 'fire-left' || role === 'fire-right')
        devicesSystem.touchRoles.delete(id);
    endRecoilBurst();
    movementSystem.clearQueuedSprintShot();
  }
  function delayFire(ms, weapon = playerSystem.currentWeapon) {
    weapon = WEAPON_SPECS[weapon] ? weapon : playerSystem.currentWeapon;
    if (ms > 0)
      playerSystem.fireReadyAt[weapon] = Math.max(
        playerSystem.fireReadyAt[weapon] || 0,
        performance.now() + ms,
      );
  }
  function pressMouseFire() {
    if (devicesSystem.mouseFireDown || !combatWeaponAvailable()) return;
    const wasHeld = devicesSystem.fireInputHeld();
    devicesSystem.mouseFireDown = true;
    if (!wasHeld) requestShot();
  }
  function pressTouchFire(pointerId, hand = 'right') {
    if (devicesSystem.touchRoles.has(pointerId) || !combatWeaponAvailable()) return;
    if (playerSystem.currentWeapon === 'akimbo1887') {
      devicesSystem.touchRoles.set(pointerId, hand === 'left' ? 'fire-left' : 'fire-right');
      requestShot(hand);
      return;
    }
    const wasHeld = devicesSystem.fireInputHeld();
    devicesSystem.touchRoles.set(pointerId, 'fire');
    if (!wasHeld) requestShot();
  }
  function bipodRecoilScale(weapon = playerSystem.currentWeapon) {
    if (weaponFamily(weapon) !== 'machineGun' || weapon !== playerSystem.currentWeapon) return 1;
    const mods = loadoutSystem.attachmentsForWeapon(weapon),
      item = ATTACHMENTS.bipod,
      still =
        Math.hypot(playerSystem.moveVelocityX, playerSystem.moveVelocityZ) <=
        Math.max(0.18, rulesSystem.movementSettings.walkSpeed * 0.1);
    return weaponHasAttachment(weapon, mods, 'bipod') &&
      movementSystem.crouched &&
      playerSystem.onGround &&
      !movementSystem.sliding &&
      still
      ? Math.max(0.45, Math.min(1, Number(item?.conditionalRecoilScale) || 0.62))
      : 1;
  }
  function recoilSpec(weapon) {
    const safe = WEAPON_SPECS[weapon] ? weapon : 'pistol',
      resolved = loadoutSystem.effectiveWeaponSpec(safe),
      scale = bipodRecoilScale(safe);
    if (scale >= 0.999) return resolved;
    return {
      ...resolved,
      recoilPitch: Number(resolved.recoilPitch || 0) * scale,
      recoilYaw: Number(resolved.recoilYaw || 0) * scale,
      recoilMaxPitch: Number(resolved.recoilMaxPitch || resolved.recoilPitch || 0) * scale,
      recoilMaxYaw: Number(resolved.recoilMaxYaw || resolved.recoilYaw || 0) * scale,
    };
  }
  // Automatic recoil uses a bounded CoD-style envelope instead of climbing
  // forever. The first ~1 second climbs mostly vertically, the next section bends
  // right, then sustained fire moves around that elevated/rightward hold area.
  // The hold-area motion changes the real aim/bullet ray; it is not viewmodel-only.
  function recoilSmooth01(v) {
    v = Math.max(0, Math.min(1, Number(v) || 0));
    return v * v * (3 - 2 * v);
  }
  function automaticRecoilTarget(step, weapon, recoilScale = 1, adsScale = 1, heatScale = 1) {
    const r = recoilSpec(weapon),
      s = Math.max(0, Number(step) || 0),
      cooldown = Math.max(50, Number(rulesSystem.weaponRules(weapon).cooldownMs) || 100),
      elapsed = s * cooldown;
    const climbMs = weaponFamily(weapon) === 'machineGun' ? 1150 : weaponFamily(weapon) === 'assault' ? 1000 : 900,
      curveMs = weaponFamily(weapon) === 'machineGun' ? 760 : weaponFamily(weapon) === 'assault' ? 650 : 560;
    const maxPitch = Math.max(0.001, Number(r.recoilMaxPitch) || 0.08) * recoilScale * adsScale;
    const maxYaw = Math.max(0.001, Number(r.recoilMaxYaw) || 0.025) * recoilScale * adsScale;
    const firstPitch =
      Math.max(0, Number(r.recoilPitch) || 0) *
      recoilScale *
      adsScale *
      Math.max(0.18, Math.min(1, Number(r.firstShotRecoilScale) || 0.5));
    let pitchTarget, yawTarget;
    // A small deterministic spread is present from the first few rounds so the
    // climb never traces a ruler-straight line. Keep it low-frequency/bounded:
    // recoil should feel hand-driven and controllable, not randomly teleport.
    const spreadRamp = recoilSmooth01(Math.min(1, s / 3)),
      weaponSpread = weaponFamily(weapon) === 'machineGun' ? 1.12 : weaponFamily(weapon) === 'assault' ? 1 : 0.78;
    const earlyYawSpread =
      maxYaw *
      weaponSpread *
      spreadRamp *
      (0.12 * Math.sin(s * 1.71 + 0.55) + 0.052 * Math.sin(s * 2.83 + 1.15));
    const earlyPitchSpread =
      maxPitch *
      weaponSpread *
      spreadRamp *
      (0.025 * Math.sin(s * 1.37 + 0.25) + 0.014 * Math.sin(s * 2.31 + 1.4));
    if (elapsed <= climbMs) {
      const p = recoilSmooth01(elapsed / climbMs);
      pitchTarget = firstPitch + (maxPitch * 0.78 - firstPitch) * p + earlyPitchSpread;
      yawTarget = -maxYaw * 0.08 * p + earlyYawSpread;
    } else if (elapsed <= climbMs + curveMs) {
      const p = recoilSmooth01((elapsed - climbMs) / curveMs);
      const curveSpread = 1 - 0.35 * p;
      pitchTarget = maxPitch * (0.78 + 0.1 * p) + earlyPitchSpread * curveSpread;
      yawTarget = -maxYaw * (0.08 + 0.72 * p) + earlyYawSpread * curveSpread;
    } else {
      const h = (elapsed - climbMs - curveMs) / Math.max(60, cooldown);
      const pitchWander =
        0.068 * Math.sin(h * 0.79 + 0.35) +
        0.038 * Math.sin(h * 1.73 + 1.1) +
        0.022 * Math.sin(h * 2.41 + 0.2);
      const yawWander =
        0.19 * Math.sin(h * 0.63 + 0.7) +
        0.098 * Math.sin(h * 1.37 + 0.15) +
        0.058 * Math.sin(h * 2.11 + 1.3);
      pitchTarget =
        maxPitch *
        ((weaponFamily(weapon) === 'machineGun' ? 0.82 : 0.88) + pitchWander * (weaponFamily(weapon) === 'machineGun' ? 1.12 : 1));
      yawTarget =
        -maxYaw * ((weaponFamily(weapon) === 'machineGun' ? 0.68 : 0.8) + yawWander * (weaponFamily(weapon) === 'machineGun' ? 1.18 : 1));
    }
    // Sustained heat adds a little instability but does not move the hold area's
    // center upward forever.
    const heat = Math.max(1, Math.min(1.24, Number(heatScale) || 1));
    if (elapsed > climbMs + curveMs) {
      const extra = heat - 1;
      pitchTarget += maxPitch * extra * 0.1 * Math.sin(s * 1.91 + 0.4);
      yawTarget += maxYaw * extra * 0.18 * Math.sin(s * 1.57 + 0.9);
    }
    return {
      pitch: Math.max(0, pitchTarget),
      yaw: yawTarget,
    };
  }
  function recoilYawShape(step, weapon = playerSystem.currentWeapon) {
    const s = Math.max(0, Number(step) || 0);
    return RECOIL_SINGLE_YAW_PATTERN[Math.min(RECOIL_SINGLE_YAW_PATTERN.length - 1, Math.floor(s))] || 0;
  }
  function singleShotRecoilImpulse(
    weapon,
    {
      step = 0,
      sequence = 0,
      hand = 'right',
      basePitch = 0,
      baseYaw = 0,
      adsScale = 1,
      heatScale = 1,
      firstScale = 1,
    } = {},
  ) {
    const seq = Math.max(0, Math.floor(Number(sequence) || 0)),
      follow = Math.max(0, Math.floor(Number(step) || 0));
    // These are recoil directions, not accuracy spread. Heavy single-shot weapons
    // get a characteristic shoulder/launcher impulse while the RPG stays on its
    // dedicated straight shove. Deterministic sequences avoid random aim jumps.
    if (weaponFamily(weapon) === 'pistol') {
      const side = [0.42, -0.34, 0.58, -0.46, 0.3, -0.55][seq % 6];
      return {
        pitch: basePitch * adsScale * heatScale * firstScale,
        yaw: baseYaw * adsScale * side,
      };
    }
    if (weaponFamily(weapon) === 'sniper') {
      const side = seq % 4 === 0 ? 0.78 : seq % 4 === 1 ? -0.58 : seq % 4 === 2 ? 0.42 : -0.72;
      return {
        pitch: basePitch * adsScale * heatScale * Math.max(0.88, firstScale) * 1.02,
        yaw: baseYaw * side,
      };
    }
    if (weaponFamily(weapon) === 'shotgun') {
      const side = [0.62, -0.38, 0.46, -0.55][seq % 4];
      return {
        pitch: basePitch * adsScale * heatScale * Math.max(0.86, firstScale) * 1.06,
        yaw: baseYaw * side,
      };
    }
    if (weaponFamily(weapon) === 'semiShotgun') {
      const side = [0.48, -0.62, 0.7, -0.36, 0.56, -0.5][seq % 6],
        followScale = 1 + Math.min(0.18, follow * 0.035);
      return {
        pitch: basePitch * adsScale * heatScale * firstScale * followScale,
        yaw: baseYaw * side * followScale,
      };
    }
    if (weapon === 'akimbo1887') {
      const outward = hand === 'left' ? 0.72 : -0.72;
      return {
        pitch: basePitch * adsScale * heatScale * Math.max(0.82, firstScale),
        yaw: baseYaw * outward,
      };
    }
    if (weapon === 'grenadeLauncher') {
      const side = [0.16, -0.1, 0.12, -0.14][seq % 4];
      return {
        pitch: basePitch * adsScale * heatScale * Math.max(0.78, firstScale) * 0.72,
        yaw: baseYaw * side,
      };
    }
    if (weapon === 'rpg')
      return {
        pitch: basePitch * adsScale * heatScale * firstScale,
        yaw: 0,
      };
    const yawShape = recoilYawShape(follow, weapon);
    return {
      pitch: basePitch * adsScale * heatScale * firstScale,
      yaw: baseYaw * adsScale * firstScale * yawShape,
    };
  }
  function automaticRecoilActive(weapon) {
    const r = recoilSpec(weapon);
    return !!r.automatic && (weapon !== 'assault' || playerSystem.assaultFireMode === 'auto');
  }
  function resetRecoilBookkeeping({ kick = true } = {}) {
    // This resets only recoil bookkeeping. It must never alter yaw/pitch.
    playerSystem.recoilDebtPitch = 0;
    playerSystem.recoilDebtYaw = 0;
    playerSystem.recoilPatternPitch = 0;
    playerSystem.recoilPatternYaw = 0;
    endRecoilBurst();
    if (kick) playerSystem.weaponKickZ = playerSystem.weaponKickVelocity = 0;
  }
  function weaponVisualKickProfile(weapon = playerSystem.currentWeapon) {
    return (
      {
        soccerBall:{impulse:0,stiffness:250,damping:23,maxTravel:0,rear:0,lift:0,pitch:0,yaw:0,roll:0,adsRear:0,actionMs:500},
        pistol: {
          impulse: 1.62,
          stiffness: 330,
          damping: 29,
          maxTravel: 0.145,
          rear: 0.98,
          lift: 0.22,
          pitch: 0.54,
          yaw: 0.01,
          roll: 0.013,
          adsRear: 0.9,
          actionMs: 86,
        },
        assault: {
          impulse: 2.1,
          stiffness: 220,
          damping: 21,
          maxTravel: 0.205,
          rear: 1.12,
          lift: 0.27,
          pitch: 0.68,
          yaw: 0.008,
          roll: 0.011,
          adsRear: 0.94,
          actionMs: 58,
        },
        ump: {
          impulse: 1.68,
          stiffness: 315,
          damping: 27,
          maxTravel: 0.16,
          rear: 0.98,
          lift: 0.18,
          pitch: 0.46,
          yaw: 0.007,
          roll: 0.01,
          adsRear: 0.9,
          actionMs: 46,
        },
        machineGun: {
          impulse: 2.62,
          stiffness: 176,
          damping: 18.5,
          maxTravel: 0.255,
          rear: 1.3,
          lift: 0.34,
          pitch: 0.86,
          yaw: 0.014,
          roll: 0.02,
          adsRear: 0.95,
          actionMs: 60,
        },
        shotgun: {
          impulse: 3.35,
          stiffness: 152,
          damping: 17,
          maxTravel: 0.3,
          rear: 1.38,
          lift: 0.46,
          pitch: 1.14,
          yaw: 0.02,
          roll: 0.032,
          adsRear: 0.95,
          actionMs: 126,
        },
        semiShotgun: {
          impulse: 2.48,
          stiffness: 205,
          damping: 21,
          maxTravel: 0.228,
          rear: 1.18,
          lift: 0.33,
          pitch: 0.84,
          yaw: 0.017,
          roll: 0.024,
          adsRear: 0.94,
          actionMs: 86,
        },
        akimbo1887: {
          impulse: 1.28,
          stiffness: 238,
          damping: 22.5,
          maxTravel: 0.17,
          rear: 0.82,
          lift: 0.14,
          pitch: 0.23,
          yaw: 0,
          roll: 0,
          adsRear: 1,
          actionMs: 116,
        },
        battleRifle: {
          impulse: 3.1,
          stiffness: 148,
          damping: 18,
          maxTravel: 0.26,
          rear: 1.28,
          lift: 0.34,
          pitch: 0.98,
          yaw: 0.016,
          roll: 0.026,
          adsRear: 0.85,
          actionMs: 150,
        },
        sniper: {
          impulse: 3.72,
          stiffness: 128,
          damping: 16,
          maxTravel: 0.325,
          rear: 1.5,
          lift: 0.48,
          pitch: 1.18,
          yaw: 0.022,
          roll: 0.035,
          adsRear: 0.96,
          actionMs: 142,
        },
        grenadeLauncher: {
          impulse: 3.28,
          stiffness: 148,
          damping: 17.5,
          maxTravel: 0.3,
          rear: 1.42,
          lift: 0.29,
          pitch: 0.72,
          yaw: 0.012,
          roll: 0.018,
          adsRear: 0.96,
          actionMs: 145,
        },
        rpg: {
          impulse: 3.38,
          stiffness: 135,
          damping: 16,
          maxTravel: 0.305,
          rear: 1.4,
          lift: 0.35,
          pitch: 0.92,
          yaw: 0.004,
          roll: 0.008,
          adsRear: 0.97,
          actionMs: 150,
        },
      }[weaponFamily(weapon)] || {
        impulse: 1.6,
        stiffness: 250,
        damping: 23,
        maxTravel: 0.18,
        rear: 1,
        lift: 0.22,
        pitch: 0.55,
        yaw: 0.008,
        roll: 0.012,
        adsRear: 0.92,
        actionMs: 80,
      }
    );
  }
  function weaponVisualAttachmentRecoilScale(weapon = playerSystem.currentWeapon) {
    const safe = WEAPON_SPECS[weapon] ? weapon : 'pistol',
      base = WEAPON_SPECS[safe],
      resolved = loadoutSystem.effectiveWeaponSpec(safe),
      pitch = Math.max(
        0.2,
        Number(resolved.recoilPitch || base.recoilPitch) / Math.max(0.000001, Number(base.recoilPitch) || 1),
      ),
      yaw = Math.max(
        0.2,
        Number(resolved.recoilYaw || base.recoilYaw || base.recoilPitch) /
          Math.max(0.000001, Number(base.recoilYaw || base.recoilPitch) || 1),
      );
    return graphicsSystem.THREE.MathUtils.clamp(Math.sqrt(pitch * yaw) * bipodRecoilScale(safe), 0.48, 1.18);
  }
  function weaponKickImpulse(weapon) {
    const profile = weaponVisualKickProfile(weapon),
      recoilScale = Math.max(
        0,
        Math.min(3, (Number(rulesSystem.weaponRules(weapon).recoilScale) || 0) / 100),
      ),
      attachmentScale = weaponVisualAttachmentRecoilScale(weapon);
    return profile.impulse * recoilScale * attachmentScale;
  }
  function addWeaponKick(weapon) {
    const profile = weaponVisualKickProfile(weapon),
      attachmentScale = weaponVisualAttachmentRecoilScale(weapon);
    playerSystem.weaponKickVelocity = Math.min(
      7.2,
      playerSystem.weaponKickVelocity + weaponKickImpulse(weapon),
    );
    playerSystem.weaponKickZ = Math.min(profile.maxTravel * attachmentScale, playerSystem.weaponKickZ);
  }
  function updateWeaponKick(dt) {
    // Visual weapon kick is intentionally separate from aim recoil. Resetting or
    // finishing this spring can never change the bullet/camera aim direction.
    const profile = weaponVisualKickProfile(playerSystem.currentWeapon),
      attachmentScale = weaponVisualAttachmentRecoilScale(playerSystem.currentWeapon),
      maxTravel = profile.maxTravel * attachmentScale;
    let remaining = Math.min(0.05, Math.max(0, Number(dt) || 0));
    while (remaining > 0.000001) {
      const step = Math.min(1 / 120, remaining);
      playerSystem.weaponKickVelocity +=
        (-profile.stiffness * playerSystem.weaponKickZ - profile.damping * playerSystem.weaponKickVelocity) *
        step;
      playerSystem.weaponKickZ += playerSystem.weaponKickVelocity * step;
      playerSystem.weaponKickZ = graphicsSystem.THREE.MathUtils.clamp(
        playerSystem.weaponKickZ,
        -0.025,
        maxTravel,
      );
      remaining -= step;
    }
    if (Math.abs(playerSystem.weaponKickZ) < 0.00005 && Math.abs(playerSystem.weaponKickVelocity) < 0.001) {
      playerSystem.weaponKickZ = 0;
      playerSystem.weaponKickVelocity = 0;
    }
  }
  function weaponActionPulse(weapon = playerSystem.currentWeapon, now = performance.now()) {
    const ms = weaponVisualKickProfile(weapon).actionMs,
      elapsed = now - (playerSystem.lastLocalShotAt || 0);
    if (elapsed < 0 || elapsed >= ms) return 0;
    const p = elapsed / Math.max(1, ms);
    return Math.sin(Math.PI * p);
  }
  function registerLocalShotHeat(weapon, now) {
    const previousAt = combatSystem.localShotHeatAt[weapon] || 0,
      automatic = automaticRecoilActive(weapon),
      freshBurst = automatic && (combatSystem.localRecoilStep[weapon] ?? -1) < 0,
      firstShot = automatic ? freshBurst : !previousAt || now - previousAt > 420,
      heat = weaponHeatAfterDelay(
        weapon,
        combatSystem.localShotHeat[weapon] || 0,
        previousAt ? now - previousAt : 0,
      );
    combatSystem.localShotHeat[weapon] = weaponHeatAfterShot(weapon, heat);
    combatSystem.localShotHeatAt[weapon] = now;
    if (firstShot) combatSystem.localRecoilStep[weapon] = 0;
    else combatSystem.localRecoilStep[weapon] += 1;
    return {
      heat,
      firstShot,
    };
  }
  function applyAimRecoilDelta(deltaPitch = 0, deltaYaw = 0) {
    const beforePitch = playerSystem.pitch,
      beforeYaw = playerSystem.yaw;
    playerSystem.pitch = graphicsSystem.THREE.MathUtils.clamp(
      playerSystem.pitch + (Number(deltaPitch) || 0),
      -1.28,
      1.28,
    );
    playerSystem.yaw += Number(deltaYaw) || 0;
    const appliedPitch = playerSystem.pitch - beforePitch,
      appliedYaw = playerSystem.yaw - beforeYaw;
    playerSystem.recoilDebtPitch += appliedPitch;
    playerSystem.recoilDebtYaw += appliedYaw;
    return {
      pitch: appliedPitch,
      yaw: appliedYaw,
    };
  }
  function applyAimRecoil(weapon, preShotHeat = 0, firstShot = false, hand = 'right') {
    const r = recoilSpec(weapon),
      automatic = automaticRecoilActive(weapon),
      recoilScale = Math.max(
        0,
        Math.min(3, (Number(rulesSystem.weaponRules(weapon).recoilScale) || 0) / 100),
      ),
      adsScale = 1 - 0.2 * Math.max(0, Math.min(1, opticsSystem.adsBlend)),
      heatScale = 1 + Math.min(0.24, Math.max(0, preShotHeat) * 0.04),
      step = combatSystem.localRecoilStep[weapon] || 0;
    const basePitch = Math.max(0, Number(r.recoilPitch) || 0) * recoilScale,
      baseYaw = Math.max(0, Number(r.recoilYaw) || 0) * recoilScale,
      firstScale = firstShot ? Math.max(0.18, Math.min(1, Number(r.firstShotRecoilScale) || 0.5)) : 1;
    const softPitch = Math.max(
        0,
        (Number(r.recoilMaxPitch) || Math.max(0, Number(r.recoilPitch) || 0)) * recoilScale,
      ),
      softYaw = Math.max(0, (Number(r.recoilMaxYaw) || Number(r.recoilYaw) || 0.02) * recoilScale),
      hardPitch = softPitch * 1.08,
      hardYaw = softYaw * 1.12;
    if (automatic) {
      const target = automaticRecoilTarget(step, weapon, recoilScale, adsScale, heatScale),
        nextPatternPitch = Math.max(playerSystem.recoilPatternPitch, Math.max(0, target.pitch)),
        nextPatternYaw = graphicsSystem.THREE.MathUtils.clamp(target.yaw, -hardYaw, hardYaw),
        deltaPitch = Math.max(0, nextPatternPitch - playerSystem.recoilPatternPitch),
        deltaYaw = nextPatternYaw - playerSystem.recoilPatternYaw;
      playerSystem.recoilPatternPitch = nextPatternPitch;
      playerSystem.recoilPatternYaw = nextPatternYaw;
      // Debt is the actual unresolved aim displacement. Clamp that displacement
      // to the weapon envelope as well as clamping the pattern itself, otherwise
      // rapid release/re-trigger cycles can stack multiple bounded envelopes.
      const nextDebtPitch = graphicsSystem.THREE.MathUtils.clamp(
          playerSystem.recoilDebtPitch + deltaPitch,
          0,
          hardPitch,
        ),
        nextDebtYaw = graphicsSystem.THREE.MathUtils.clamp(
          playerSystem.recoilDebtYaw + deltaYaw,
          -hardYaw,
          hardYaw,
        );
      applyAimRecoilDelta(
        nextDebtPitch - playerSystem.recoilDebtPitch,
        nextDebtYaw - playerSystem.recoilDebtYaw,
      );
      return;
    }
    const impulse = singleShotRecoilImpulse(weapon, {
        step,
        sequence: combatSystem.localWeaponShotSequence[weapon] || 0,
        hand,
        basePitch,
        baseYaw,
        adsScale,
        heatScale,
        firstScale,
      }),
      nextDebtPitch = graphicsSystem.THREE.MathUtils.clamp(
        playerSystem.recoilDebtPitch + impulse.pitch,
        0,
        hardPitch,
      ),
      nextDebtYaw = graphicsSystem.THREE.MathUtils.clamp(
        playerSystem.recoilDebtYaw + impulse.yaw,
        -hardYaw,
        hardYaw,
      );
    applyAimRecoilDelta(
      nextDebtPitch - playerSystem.recoilDebtPitch,
      nextDebtYaw - playerSystem.recoilDebtYaw,
    );
  }
  function updateAimRecoil(dt) {
    const r = recoilSpec(playerSystem.currentWeapon),
      automatic = automaticRecoilActive(playerSystem.currentWeapon),
      totalDt = Math.min(0.05, Math.max(0, Number(dt) || 0)),
      now = performance.now();
    if (
      automatic &&
      playerSystem.recoilBurstActive &&
      playerSystem.recoilBurstWeapon === playerSystem.currentWeapon &&
      playerSystem.recoilBurstReleaseAt
    ) {
      if (devicesSystem.fireInputHeld()) playerSystem.recoilBurstReleaseAt = 0;
      else if (now - playerSystem.recoilBurstReleaseAt >= 34)
        endRecoilBurst(playerSystem.recoilBurstReleaseAt);
    }
    const releaseAt = playerSystem.recoilBurstReleaseAt || playerSystem.recoilBurstEndedAt,
      recoveryAge = automatic ? now - releaseAt : now - playerSystem.lastLocalShotAt,
      delay = Math.max(0, Number(r.recoilRecoveryDelayMs) || 0),
      canRecover = !devicesSystem.fireInputHeld() && recoveryAge >= delay;
    if (
      canRecover &&
      (Math.abs(playerSystem.recoilDebtPitch) > 0.000001 || Math.abs(playerSystem.recoilDebtYaw) > 0.000001)
    ) {
      const recovery = Math.max(5, Number(r.recoilRecovery) || 12),
        pitchShare = 1 - Math.exp(-recovery * 0.46 * totalDt),
        yawShare = 1 - Math.exp(-recovery * 0.58 * totalDt),
        recoverPitch = playerSystem.recoilDebtPitch * pitchShare,
        recoverYaw = playerSystem.recoilDebtYaw * yawShare;
      playerSystem.pitch = graphicsSystem.THREE.MathUtils.clamp(
        playerSystem.pitch - recoverPitch,
        -1.28,
        1.28,
      );
      playerSystem.yaw -= recoverYaw;
      playerSystem.recoilDebtPitch -= recoverPitch;
      playerSystem.recoilDebtYaw -= recoverYaw;
      if (Math.abs(playerSystem.recoilDebtPitch) < 0.00002) playerSystem.recoilDebtPitch = 0;
      if (Math.abs(playerSystem.recoilDebtYaw) < 0.00002) playerSystem.recoilDebtYaw = 0;
    }
  }
  function presentLocalShot(weapon, now = performance.now(), hand = 'right') {
    // Shooter-side prediction: weapon feedback must happen on the trigger frame,
    // not after a WebSocket round trip. The server still owns acceptance, damage,
    // hit detection and the authoritative ammo state returned in the fire ack.
    if (!sessionSystem.godMode) playerSystem.ammo[weapon] = Math.max(0, (playerSystem.ammo[weapon] || 0) - 1);
    playerSystem.lastShotVisualAt = now;
    if (weapon === 'akimbo1887') {
      const side = hand === 'left' ? 'left' : 'right';
      if (side === 'left') devicesSystem.akimboLeftCycleStartedAt = now;
      else devicesSystem.akimboRightCycleStartedAt = now;
      devicesSystem.akimboCycleSoundPlayed[side] = false;
      soundSystem.soundShot(weapon, side);
    } else {
      addWeaponKick(weapon);
      soundSystem.soundShot(weapon);
    }
    if (weaponFamily(weapon) === 'battleRifle') startBattleRifleCycle(now);
    if (weaponFamily(weapon) === 'shotgun') {
      soundSystem.shotgunPumpStartedAt = now;
      soundSystem.shotgunPumpSoundPlayed = false;
    }
    if(weapon==='soccerBall')return;
    const flash = effectsSystem.localMuzzleObject(weapon, hand);
    ignite(
      flash,
      weaponHasAttachment(weapon, loadoutSystem.attachmentsForWeapon(weapon), 'suppressor'),
      avatarsSystem?.reduceMotion?.matches,
    );
  }
  function currentMelee() {
    return normalizeMelee(gearSystem?.activeMelee ?? loadoutSystem.selectedLoadout?.()?.melee);
  }
  function requestMelee() {
    if (infectionSystem.localInfected) return requestShot();
    const now=performance.now();
    if(!lifecycleSystem.shell.canPlay || !matchAllowsCombat(matchSystem.matchState) ||
      playerSystem.hp<=0 || traversalSystem.traversal || traversalSystem.ladderState ||
      infectionSystem.infectionBuying() || !combatWeaponAvailable(now) ||
      (rulesSystem.currentGameMode()==='infection' && matchSystem.matchState.infectionPhase!=='active'))return false;
    const kind=currentMelee(), spec=MELEE_SPECS[kind];
    movementSystem.cancelSprint();
    equipmentSystem.setAim(false);
    clearFireInput();
    predictionSystem.sendCurrentState(true);
    if(!connectionSystem.send({t:'melee',round:matchSystem.matchState.infectionRound}))return false;
    combatSystem.meleeReadyAt=now+spec.cooldownMs;
    combatSystem.meleePresentation={kind,startedAt:now,session:matchSystem.matchState.sessionId};
    soundSystem.meleeSound?.(kind);
    return true;
  }
  function applyMeleeAck(m) {
    const now=performance.now();
    if(m.accepted===false){
      combatSystem.meleePresentation=null;
      combatSystem.meleeReadyAt=Math.max(now,now+Math.max(0,Number(m.readyAt)-matchSystem.serverNow()||0));
    } else {
      combatSystem.meleeReadyAt=Math.max(now,now+Math.max(0,Number(m.readyAt)-matchSystem.serverNow()||0));
    }
  }
  function acceptLocalMelee(m) {
    const kind=normalizeMelee(m.kind), now=performance.now();
    combatSystem.meleeReadyAt=Math.max(now,now+Math.max(0,Number(m.recoveryUntil)-matchSystem.serverNow()||0));
    if(combatSystem.meleePresentation?.kind!==kind)
      combatSystem.meleePresentation={kind,startedAt:now,session:matchSystem.matchState.sessionId};
  }
  function resetMelee() {
    combatSystem.meleeReadyAt=0;
    combatSystem.meleePresentation=null;
  }
  function requestShot(hand = 'right', repeating = false) {
    if (infectionSystem.localInfected) {
      const now = performance.now();
      if (
        !lifecycleSystem.shell.canPlay ||
        infectionSystem.infectionBuying() ||
        playerSystem.hp <= 0 ||
        traversalSystem.traversal ||
        traversalSystem.ladderState ||
        matchSystem.matchState.infectionPhase !== 'active' ||
        now < infectionSystem.clawReadyAt ||
        infectionSystem.infectionRecovering() ||
        matchSystem.serverNow() < infectionSystem.localInfection.infectionReadyAt
      )
        return false;
      infectionSystem.clawReadyAt = now + INFECTION.clawMs;
      infectionSystem.clawStrikeAt = now;
      soundSystem.playSoundCue('infectionClaw', 0.55);
      infectionSystem.infectionAction('fire');
      return true;
    }
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      (!['buy', 'active'].includes(matchSystem.matchState.infectionPhase) ||
        infectionSystem.infectionBuying())
    )
      return false;
    const now = performance.now(),
      weapon = playerSystem.currentWeapon,
      interruptShotgunReload =
        !sessionSystem.godMode &&
        weaponFamily(weapon) === 'shotgun' &&
        !!playerSystem.reloadUntil &&
        (playerSystem.ammo[weapon] || 0) > 0;
    if (
      !lifecycleSystem.shell.canPlay ||
      !matchAllowsCombat(matchSystem.matchState) ||
      playerSystem.hp <= 0 ||
      traversalSystem.traversal ||
      !combatWeaponAvailable(now)
    )
      return false;
    if (movementSystem.sprinting) {
      const outMs = movementSystem.weaponSprintOutMs(weapon);
      movementSystem.cancelSprint({
        lockMs: outMs + 90,
      });
      movementSystem.sprintActionReadyAt = Math.max(movementSystem.sprintActionReadyAt, now + outMs);
      movementSystem.pendingSprintShot = { weapon, hand };
      movementSystem.pendingSprintShotExpiresAt = movementSystem.sprintActionReadyAt + 420;
      predictionSystem.sendCurrentState(true);
      return false;
    }
    if (now < movementSystem.sprintActionReadyAt) {
      movementSystem.pendingSprintShot = { weapon, hand };
      movementSystem.pendingSprintShotExpiresAt = Math.max(
        movementSystem.pendingSprintShotExpiresAt,
        movementSystem.sprintActionReadyAt + 420,
      );
      return false;
    }
    const localReady =
      weapon === 'akimbo1887'
        ? devicesSystem.akimboReadyAt[hand === 'left' ? 'left' : 'right'] || 0
        : playerSystem.fireReadyAt[weapon] || 0;
    if (
      now < localReady ||
      (!sessionSystem.godMode &&
        (playerSystem.reloadRequestPending || (playerSystem.reloadUntil && !interruptShotgunReload)))
    )
      return false;
    if (!sessionSystem.godMode && (playerSystem.ammo[weapon] || 0) <= 0) {
      equipmentSystem.doReload();
      return false;
    }
    if (interruptShotgunReload) {
      playerSystem.clearReload();
    }
    // The reticle is authoritative: fire along the exact camera aim including
    // recoil already accumulated from previous rounds. Applying the new impulse
    // after sending means the first shot is precise and subsequent rounds climb.
    const shotYaw = movementSystem.round4(movementSystem.effectiveAimYaw()),
      shotPitch = movementSystem.round4(predictionSystem.effectiveAimPitch()),
      preShotHeat = controllerSystem.currentShotHeat(weapon, now);
    diagnosticsSystem.diagnosticsRecordEvent('shot_request', {
      weapon,
      hand,
      shotYaw,
      shotPitch,
      basePitch: diagnosticsSystem.diagnosticsRound(playerSystem.pitch),
      recoilDebtPitch: diagnosticsSystem.diagnosticsRound(playerSystem.recoilDebtPitch),
      recoilPatternPitch: diagnosticsSystem.diagnosticsRound(playerSystem.recoilPatternPitch),
      stateSeq: predictionSystem.stateSeq,
      ammo: Number(playerSystem.ammo[weapon] || 0),
      rawLookY: diagnosticsSystem.diagnosticsRound(
        devicesSystem.gamepadFrame?.rawLookY ?? devicesSystem.gamepadFrame?.lookY,
      ),
      processedLookY: diagnosticsSystem.diagnosticsRound(diagnosticsSystem.controllerDiagnostics.inputY),
      rt: diagnosticsSystem.diagnosticsRound(
        devicesSystem.gamepadFrame?.buttons?.[GAMEPAD_BUTTON.RT] || 0,
        3,
      ),
    });
    const interval = rulesSystem.weaponRules(weapon).cooldownMs;
    if (weapon === 'akimbo1887')
      devicesSystem.akimboReadyAt[hand === 'left' ? 'left' : 'right'] = now + interval;
    else playerSystem.fireReadyAt[weapon] = nextFireDeadline(now, localReady, interval, repeating);
    presentLocalShot(weapon, now, hand);
    predictionSystem.sendCurrentState(true);
    const shotSeq = ++combatSystem.localWeaponShotSequence[weapon];
    connectionSystem.send({
      t: 'fire',
      shotSeq,
      repeating: repeating || undefined,
      weapon,
      hand: weapon === 'akimbo1887' ? (hand === 'left' ? 'left' : 'right') : undefined,
      yaw: shotYaw,
      pitch: shotPitch,
      adsAmount: movementSystem.round3(opticsSystem.adsBlend),
      shotAt: Math.round(matchSystem.serverNow()),
      viewDelayMs: Math.round(snapshotSystem.currentRemoteViewDelayMs()),
    });
    beginRecoilBurst(weapon);
    playerSystem.recoilBurstReleaseAt = 0;
    const recoilShot = registerLocalShotHeat(weapon, now);
    playerSystem.lastLocalShotAt = now;
    applyAimRecoil(weapon, preShotHeat, recoilShot.firstShot, hand);
    if (!sessionSystem.godMode && (playerSystem.ammo[weapon] || 0) <= 0) endRecoilBurst();
    movementSystem.clearQueuedSprintShot();
    return true;
  }
  function updateFireControl(now) {
    if (infectionSystem.localInfected) {
      if (devicesSystem.fireInputHeld()) requestShot();
      return;
    }
    if (!combatWeaponAvailable(now)) {
      movementSystem.clearQueuedSprintShot();
      return;
    }
    if (movementSystem.pendingSprintShot) {
      if (
        now > movementSystem.pendingSprintShotExpiresAt ||
        movementSystem.pendingSprintShot.weapon !== playerSystem.currentWeapon
      )
        movementSystem.clearQueuedSprintShot();
      else if (now >= movementSystem.sprintActionReadyAt) {
        const queued = movementSystem.pendingSprintShot;
        movementSystem.clearQueuedSprintShot();
        requestShot(queued.hand);
      }
    }
    if (
      devicesSystem.fireInputHeld() &&
      now >= (playerSystem.fireReadyAt[playerSystem.currentWeapon] || 0) &&
      now >= movementSystem.sprintActionReadyAt &&
      automaticRecoilActive(playerSystem.currentWeapon)
    )
      requestShot('right', true);
  }
  function resetShotHistory() {
    resetMelee();
    playerSystem.lastLocalShotAt = 0;
    combatSystem.localShotHeat = Object.fromEntries(WEAPON_ORDER.map((name) => [name, 0]));
    combatSystem.localShotHeatAt = Object.fromEntries(WEAPON_ORDER.map((name) => [name, 0]));
    combatSystem.localRecoilStep = Object.fromEntries(WEAPON_ORDER.map((name) => [name, -1]));
    combatSystem.localWeaponShotSequence = Object.fromEntries(WEAPON_ORDER.map((name) => [name, 0]));
  }
  resetShotHistory();
  combatSystem.COMBAT_ACTION = Object.freeze({
    READY: 'ready',
    EQUIPMENT_AIM: 'equipmentAim',
    EQUIPMENT_THROW: 'equipmentThrow',
    WEAPON_RECOVER: 'weaponRecover',
  });
  combatSystem.combatAction = {
    phase: combatSystem.COMBAT_ACTION.READY,
    kind: '',
    startedAt: 0,
    commitAt: 0,
    recoverStartedAt: 0,
    recoverUntil: 0,
    pending: null,
  };
  RECOIL_SINGLE_YAW_PATTERN = [
    0, 0.04, 0.1, 0.17, 0.24, 0.3, 0.32, 0.28, 0.2, 0.1, 0, -0.1, -0.17, -0.2, -0.15, -0.07, 0.02, 0.09,
  ];
  Object.assign(combatSystem, {
    equipmentAimKind,
    combatWeaponAvailable,
    combatActionActive,
    endRecoilBurst,
    endRecoilBurstIfReleased,
    clearFireInput,
    delayFire,
    pressMouseFire,
    pressTouchFire,
    automaticRecoilActive,
    resetRecoilBookkeeping,
    resetShotHistory,
    weaponVisualKickProfile,
    updateWeaponKick,
    weaponActionPulse,
    updateAimRecoil,
    requestShot,
    requestMelee, currentMelee, applyMeleeAck, acceptLocalMelee, resetMelee,
    updateFireControl,
  });
}
