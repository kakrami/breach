import {
  weaponSpreadRadians,
  weaponHeatAfterDelay,
  CROUCH_SPEED_MULTIPLIER,
  SMOKE_LOS_RADIUS_SCALE,
  SMOKE_GROW_MS,
  SMOKE_START_SCALE,
} from '../game-config.js?v=4.14.12';
export function installControllerSystem({
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  combatSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  effectsSystem,
  devicesSystem,
  lifecycleSystem,
  controllerSystem,
}) {
  let controllerAimVelocityX,
    controllerAimVelocityY,
    controllerTurnBoost,
    controllerAssistTargetId,
    controllerAssistNextScanAt,
    controllerAssistRaycaster,
    controllerAssistOrigin,
    controllerAssistForward,
    controllerAssistVector,
    controllerAssistPoint,
    controllerAssistProjected;
  controllerAimVelocityX = 0;
  controllerAimVelocityY = 0;
  controllerTurnBoost = 0;
  controllerAssistTargetId = '';
  controllerAssistNextScanAt = 0;
  controllerAssistRaycaster = null;
  controllerAssistOrigin = null;
  controllerAssistForward = null;
  controllerAssistVector = null;
  controllerAssistPoint = null;
  controllerAssistProjected = null;
  controllerSystem.SNIPER_WEAPON_HIDE_BLEND = 0.94;
  controllerSystem.MAGNIFIED_SCOPE_SCREEN_RADIUS = 0.435;
  controllerSystem.SNIPER_SCOPE_AXIS_Y = 0.14;
  controllerSystem.SNIPER_BREATH_READY_BLEND = 0.965;
  controllerSystem.SNIPER_BREATH_HOLD_MS = 4200;
  controllerSystem.SNIPER_BREATH_RECOVER_MS = 3200;
  controllerSystem.SNIPER_BREATH_RESTART_RESERVE = 0.28;
  controllerSystem.thermalOpticMaterialStates = new Map();
  controllerSystem.thermalOpticLightStates = new Map();
  function aimSensitivityScale() {
    if (!opticsSystem.adsWanted) return 1;
    const base =
      playerSystem.currentWeapon === 'sniper' || opticsSystem.thermalOpticMode()
        ? opticsSystem.magnifiedScopeSensitivityBase()
        : 0.62;
    return base * settingsSystem.playerSettings.adsSensitivity;
  }
  function controllerRadialAxes(rawX, rawY, minDeadzone, outerDeadzone = 0.98) {
    const x = graphicsSystem.THREE.MathUtils.clamp(Number(rawX) || 0, -1, 1),
      y = graphicsSystem.THREE.MathUtils.clamp(Number(rawY) || 0, -1, 1),
      len = Math.hypot(x, y);
    const inner = graphicsSystem.THREE.MathUtils.clamp(Number(minDeadzone) || 0.07, 0.01, 0.45),
      outer = Math.max(
        inner + 0.05,
        graphicsSystem.THREE.MathUtils.clamp(Number(outerDeadzone) || 0.98, 0.75, 1),
      );
    if (len <= inner)
      return {
        x: 0,
        y: 0,
        length: 0,
      };
    const normalized = graphicsSystem.THREE.MathUtils.clamp((len - inner) / (outer - inner), 0, 1),
      scale = normalized / Math.max(len, 1e-6);
    return {
      x: x * scale,
      y: y * scale,
      length: normalized,
    };
  }
  function controllerResponseMagnitude(value, curve = settingsSystem.playerSettings.controllerResponseCurve) {
    const t = graphicsSystem.THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
    if (curve === 'linear') return t;
    if (curve === 'standard') return Math.pow(t, 1.35);
    // Dynamic keeps fine input more alive than the old power curve, stays
    // controlled through the middle, and still reaches full turn rate quickly.
    return t * (0.84 - 0.16 * t + 0.32 * t * t);
  }
  function controllerMoveAxes() {
    const rawX = Number.isFinite(devicesSystem.gamepadFrame.rawMoveX)
        ? devicesSystem.gamepadFrame.rawMoveX
        : devicesSystem.gamepadFrame.moveX,
      rawY = Number.isFinite(devicesSystem.gamepadFrame.rawMoveY)
        ? devicesSystem.gamepadFrame.rawMoveY
        : devicesSystem.gamepadFrame.moveY;
    return controllerRadialAxes(rawX, rawY, settingsSystem.playerSettings.controllerMoveDeadzone, 0.98);
  }
  function controllerLookAxes() {
    const rawX = Number.isFinite(devicesSystem.gamepadFrame.rawLookX)
        ? devicesSystem.gamepadFrame.rawLookX
        : devicesSystem.gamepadFrame.lookX,
      rawY = Number.isFinite(devicesSystem.gamepadFrame.rawLookY)
        ? devicesSystem.gamepadFrame.rawLookY
        : devicesSystem.gamepadFrame.lookY;
    const radial = controllerRadialAxes(rawX, rawY, settingsSystem.playerSettings.controllerLookDeadzone, 0.98);
    if (!radial.length) return radial;
    const shaped = controllerResponseMagnitude(radial.length),
      scale = shaped / Math.max(radial.length, 1e-6);
    return {
      x: radial.x * scale,
      y: radial.y * scale,
      length: shaped,
    };
  }
  function controllerAdsSensitivityScale() {
    const blend = playerSystem.smoothstep01(opticsSystem.adsBlend);
    if (blend <= 0.001) return 1;
    const targetFov =
      loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon)?.adsFov || opticsSystem.baseFov;
    const baseTan = Math.max(0.001, Math.tan((opticsSystem.baseFov * Math.PI) / 360)),
      adsTan = Math.max(0.001, Math.tan((targetFov * Math.PI) / 360));
    const fovRatio = graphicsSystem.THREE.MathUtils.clamp(adsTan / baseTan, 0.08, 1),
      scoped = Math.pow(fovRatio, 0.72) * settingsSystem.playerSettings.adsSensitivity;
    return graphicsSystem.THREE.MathUtils.lerp(1, scoped, blend);
  }
  function controllerAssistRadiusDeg() {
    const fov = opticsSystem.magnifiedScopeFov();
    if (fov) return fov <= 10.5 ? 1.2 : fov <= 13.5 ? 1.45 : 1.8;
    return graphicsSystem.THREE.MathUtils.lerp(4.2, 2.8, playerSystem.smoothstep01(opticsSystem.adsBlend));
  }
  function controllerAssistMaxDistance() {
    return opticsSystem.magnifiedScopeFov()
      ? 180
      : graphicsSystem.THREE.MathUtils.lerp(72, 115, playerSystem.smoothstep01(opticsSystem.adsBlend));
  }
  function remoteControllerAimPoint(remote, out) {
    out.copy(remote.group.position);
    out.y += graphicsSystem.THREE.MathUtils.lerp(
      1.36,
      1.03,
      graphicsSystem.THREE.MathUtils.clamp(remote.crouchBlend || 0, 0, 1),
    );
    return out;
  }
  function ensureControllerAimScratch() {
    if (!controllerAssistRaycaster) controllerAssistRaycaster = new graphicsSystem.THREE.Raycaster();
    controllerAssistOrigin ||= new graphicsSystem.THREE.Vector3();
    controllerAssistForward ||= new graphicsSystem.THREE.Vector3();
    controllerAssistVector ||= new graphicsSystem.THREE.Vector3();
    controllerAssistPoint ||= new graphicsSystem.THREE.Vector3();
    controllerAssistProjected ||= new graphicsSystem.THREE.Vector3();
  }
  function controllerTargetLineVisible(point, distance) {
    if (!graphicsSystem.worldRoot || !graphicsSystem.camera) return false;
    ensureControllerAimScratch();
    graphicsSystem.camera.getWorldPosition(controllerAssistOrigin);
    controllerAssistVector.copy(point).sub(controllerAssistOrigin);
    const dist = distance || controllerAssistVector.length();
    if (dist <= 0.05) return true;
    controllerAssistRaycaster.set(controllerAssistOrigin, controllerAssistVector.normalize());
    controllerAssistRaycaster.near = 0.05;
    controllerAssistRaycaster.far = Math.max(0.05, dist - 0.28);
    if (controllerAssistRaycaster.intersectObject(graphicsSystem.worldRoot, true)[0]) return false;
    // Dense smoke is visual cover, so controller assistance must not track a
    // target the player cannot actually see through it.
    const ox = controllerAssistOrigin.x,
      oy = controllerAssistOrigin.y,
      oz = controllerAssistOrigin.z,
      dx = point.x - ox,
      dy = point.y - oy,
      dz = point.z - oz,
      d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 0.001)
      for (const cloud of effectsSystem.smokeClouds.values()) {
        const cp = cloud?.root?.position;
        if (!cp) continue;
        const t = graphicsSystem.THREE.MathUtils.clamp(
          ((cp.x - ox) * dx + (cp.y - oy) * dy + (cp.z - oz) * dz) / d2,
          0,
          1,
        );
        if (t <= 0.03 || t >= 0.98) continue;
        const px = ox + dx * t,
          py = oy + dy * t,
          pz = oz + dz * t,
          grow = graphicsSystem.THREE.MathUtils.clamp(
            (matchSystem.serverNow() - (Number(cloud.bornAt) || matchSystem.serverNow())) / SMOKE_GROW_MS,
            0,
            1,
          ),
          visibleScale = SMOKE_START_SCALE + (1 - SMOKE_START_SCALE) * grow,
          r = Math.max(2.8, (Number(cloud.radius) || 9.6) * visibleScale * SMOKE_LOS_RADIUS_SCALE);
        if ((cp.x - px) ** 2 + (cp.y - py) ** 2 + (cp.z - pz) ** 2 < r * r) return false;
      }
    return true;
  }
  function controllerTargetMetrics(remote, radiusDeg, maxDistance) {
    if (!remote || remote.hp <= 0 || rulesSystem.modeFriendly(remote.team) || !graphicsSystem.camera)
      return null;
    ensureControllerAimScratch();
    remoteControllerAimPoint(remote, controllerAssistPoint);
    graphicsSystem.camera.getWorldPosition(controllerAssistOrigin);
    controllerAssistVector.copy(controllerAssistPoint).sub(controllerAssistOrigin);
    const distance = controllerAssistVector.length();
    if (distance < 0.35 || distance > maxDistance) return null;
    graphicsSystem.camera.getWorldDirection(controllerAssistForward);
    const angle =
      (Math.acos(
        graphicsSystem.THREE.MathUtils.clamp(
          controllerAssistForward.dot(controllerAssistVector.normalize()),
          -1,
          1,
        ),
      ) *
        180) /
      Math.PI;
    if (angle > radiusDeg) return null;
    return {
      remote,
      angle,
      distance,
      radiusDeg,
    };
  }
  function scanControllerAimAssist(now = performance.now()) {
    if (
      settingsSystem.playerSettings.controllerAimAssist === 'off' ||
      !devicesSystem.controllerInputActive() ||
      !lifecycleSystem.shell.canPlay ||
      playerSystem.hp <= 0 ||
      !graphicsSystem.camera ||
      !graphicsSystem.worldRoot
    ) {
      controllerAssistTargetId = '';
      return null;
    }
    if (now < controllerAssistNextScanAt && controllerAssistTargetId) {
      const held = [...actorsSystem.remotes.values()].find((r) =>
        identitySystem.samePlayerId(r.id, controllerAssistTargetId),
      );
      if (held && held.hp > 0) return held;
    }
    controllerAssistNextScanAt = now + 30;
    const enterRadius = controllerAssistRadiusDeg(),
      exitRadius = enterRadius * 1.34,
      maxDistance = controllerAssistMaxDistance();
    const current = [...actorsSystem.remotes.values()].find((r) =>
      identitySystem.samePlayerId(r.id, controllerAssistTargetId),
    );
    if (current) {
      const metric = controllerTargetMetrics(current, exitRadius, maxDistance * 1.08);
      if (metric) {
        remoteControllerAimPoint(current, controllerAssistPoint);
        if (controllerTargetLineVisible(controllerAssistPoint, metric.distance)) return current;
      }
    }
    const candidates = [];
    for (const remote of actorsSystem.remotes.values()) {
      const metric = controllerTargetMetrics(remote, enterRadius, maxDistance);
      if (metric) candidates.push(metric);
    }
    candidates.sort(
      (a, b) =>
        a.angle / enterRadius +
        (a.distance / maxDistance) * 0.035 -
        (b.angle / enterRadius + (b.distance / maxDistance) * 0.035),
    );
    for (const metric of candidates.slice(0, 3)) {
      remoteControllerAimPoint(metric.remote, controllerAssistPoint);
      if (controllerTargetLineVisible(controllerAssistPoint, metric.distance)) {
        controllerAssistTargetId = String(metric.remote.id);
        return metric.remote;
      }
    }
    controllerAssistTargetId = '';
    return null;
  }
  function currentControllerAimAssist(now = performance.now()) {
    const remote = scanControllerAimAssist(now);
    if (!remote) return null;
    ensureControllerAimScratch();
    const radius = controllerAssistRadiusDeg() * 1.34,
      maxDistance = controllerAssistMaxDistance() * 1.08,
      metric = controllerTargetMetrics(remote, radius, maxDistance);
    if (!metric) {
      controllerAssistTargetId = '';
      return null;
    }
    remoteControllerAimPoint(remote, controllerAssistPoint);
    controllerAssistProjected.copy(controllerAssistPoint).project(graphicsSystem.camera);
    if (controllerAssistProjected.z < -1 || controllerAssistProjected.z > 1) {
      controllerAssistTargetId = '';
      return null;
    }
    const normalized = graphicsSystem.THREE.MathUtils.clamp(
        metric.angle / Math.max(0.01, controllerAssistRadiusDeg()),
        0,
        1.34,
      ),
      strength =
        1 - playerSystem.smoothstep01(graphicsSystem.THREE.MathUtils.clamp((normalized - 0.08) / 0.92, 0, 1));
    return {
      remote,
      strength,
      ndcX: controllerAssistProjected.x,
      ndcY: controllerAssistProjected.y,
      angle: metric.angle,
    };
  }
  function resetControllerAimMotion() {
    controllerAimVelocityX = controllerAimVelocityY = 0;
    controllerTurnBoost = 0;
    controllerAssistTargetId = '';
    controllerAssistNextScanAt = 0;
  }
  function consumeRecoilDebtAxis(debt, delta) {
    if (debt > 0 && delta < 0) return Math.max(0, debt + delta);
    if (debt < 0 && delta > 0) return Math.min(0, debt + delta);
    return debt;
  }
  function applyPlayerAimDelta(deltaYaw = 0, deltaPitch = 0) {
    const beforeYaw = playerSystem.yaw,
      beforePitch = playerSystem.pitch;
    playerSystem.yaw += Number(deltaYaw) || 0;
    playerSystem.pitch = graphicsSystem.THREE.MathUtils.clamp(
      playerSystem.pitch + (Number(deltaPitch) || 0),
      -1.28,
      1.28,
    );
    const appliedYaw = playerSystem.yaw - beforeYaw,
      appliedPitch = playerSystem.pitch - beforePitch;
    playerSystem.recoilDebtYaw = consumeRecoilDebtAxis(playerSystem.recoilDebtYaw, appliedYaw);
    playerSystem.recoilDebtPitch = consumeRecoilDebtAxis(playerSystem.recoilDebtPitch, appliedPitch);
    return {
      yaw: appliedYaw,
      pitch: appliedPitch,
    };
  }
  function applyControllerAim(dt) {
    const beforeYaw = playerSystem.yaw,
      beforePitch = playerSystem.pitch,
      input = controllerLookAxes(),
      now = performance.now(),
      assist = currentControllerAimAssist(now),
      breakout =
        1 - playerSystem.smoothstep01(graphicsSystem.THREE.MathUtils.clamp((input.length - 0.8) / 0.2, 0, 1)),
      assistStrength = (assist?.strength || 0) * breakout;
    if (input.length > 0.86) controllerTurnBoost = Math.min(1, controllerTurnBoost + dt / 0.22);
    else controllerTurnBoost = Math.max(0, controllerTurnBoost - dt / 0.08);
    const ads = playerSystem.smoothstep01(opticsSystem.adsBlend),
      turnMultiplier = 1 + controllerTurnBoost * 0.3 * (1 - ads * 0.72),
      adsScale = controllerAdsSensitivityScale();
    const scopeFov = opticsSystem.magnifiedScopeFov(),
      minSlow = scopeFov
        ? scopeFov <= 10.5
          ? 0.49
          : scopeFov <= 13.5
            ? 0.51
            : 0.53
        : graphicsSystem.THREE.MathUtils.lerp(0.7, 0.6, ads),
      slowdown = assist ? graphicsSystem.THREE.MathUtils.lerp(1, minSlow, assistStrength) : 1;
    const targetYaw =
      input.x *
      tuningSystem.CONTROLLER_LOOK_YAW_RATE *
      settingsSystem.playerSettings.lookSensitivity *
      adsScale *
      turnMultiplier *
      slowdown;
    const targetPitch =
      input.y *
      tuningSystem.CONTROLLER_LOOK_PITCH_RATE *
      settingsSystem.playerSettings.lookSensitivity *
      settingsSystem.playerSettings.controllerVerticalSensitivity *
      adsScale *
      turnMultiplier *
      slowdown;
    const smoothing = 1 - Math.exp(-dt / 0.024);
    controllerAimVelocityX += (targetYaw - controllerAimVelocityX) * smoothing;
    controllerAimVelocityY += (targetPitch - controllerAimVelocityY) * smoothing;
    applyPlayerAimDelta(-controllerAimVelocityX * dt, -controllerAimVelocityY * dt);
    if (assist && assistStrength > 0.01) {
      const move = controllerMoveAxes(),
        strafe = graphicsSystem.THREE.MathUtils.clamp(move.length / 0.72, 0, 1),
        rotWeight = assistStrength * strafe;
      if (rotWeight > 0.001) {
        playerSystem.yaw -=
          graphicsSystem.THREE.MathUtils.clamp(assist.ndcX, -0.75, 0.75) * 0.72 * rotWeight * dt;
        // Rotational aim assist may help track horizontally, but it must never
        // counter-steer sustained vertical recoil. Recoil control belongs to the
        // player; rotational assist may track horizontally but must not erase the
        // authoritative pitch recoil the player is actively controlling.
        if (!(
          combatSystem.automaticRecoilActive(playerSystem.currentWeapon) &&
          playerSystem.recoilBurstActive &&
          playerSystem.recoilBurstWeapon === playerSystem.currentWeapon
        ))
          playerSystem.pitch +=
            graphicsSystem.THREE.MathUtils.clamp(assist.ndcY, -0.75, 0.75) * 0.54 * rotWeight * dt;
      }
    }
    playerSystem.pitch = graphicsSystem.THREE.MathUtils.clamp(playerSystem.pitch, -1.28, 1.28);
    diagnosticsSystem.controllerDiagnostics.rawX =
      Number(devicesSystem.gamepadFrame?.rawLookX ?? devicesSystem.gamepadFrame?.lookX) || 0;
    diagnosticsSystem.controllerDiagnostics.rawY =
      Number(devicesSystem.gamepadFrame?.rawLookY ?? devicesSystem.gamepadFrame?.lookY) || 0;
    diagnosticsSystem.controllerDiagnostics.inputX = input.x;
    diagnosticsSystem.controllerDiagnostics.inputY = input.y;
    diagnosticsSystem.controllerDiagnostics.inputLength = input.length;
    diagnosticsSystem.controllerDiagnostics.assistStrength = assistStrength;
    diagnosticsSystem.controllerDiagnostics.assistTarget = String(
      assist?.remote?.id || controllerAssistTargetId || '',
    );
    diagnosticsSystem.controllerDiagnostics.targetYaw = targetYaw;
    diagnosticsSystem.controllerDiagnostics.targetPitch = targetPitch;
    diagnosticsSystem.controllerDiagnostics.velocityYaw = controllerAimVelocityX;
    diagnosticsSystem.controllerDiagnostics.velocityPitch = controllerAimVelocityY;
    diagnosticsSystem.controllerDiagnostics.deltaYaw = playerSystem.yaw - beforeYaw;
    diagnosticsSystem.controllerDiagnostics.deltaPitch = playerSystem.pitch - beforePitch;
    diagnosticsSystem.controllerDiagnostics.dt = dt;
  }
  function currentShotHeat(weapon = playerSystem.currentWeapon, now = performance.now()) {
    const last = combatSystem.localShotHeatAt[weapon] || 0,
      heat = weaponHeatAfterDelay(weapon, combatSystem.localShotHeat[weapon] || 0, last ? now - last : 0);
    if (heat < 0.002) return 0;
    return heat;
  }
  function currentSpreadRadians() {
    const movement = infectionSystem.localMovementSettings(),
      ads = Math.max(0, Math.min(1, opticsSystem.adsBlend)),
      speed =
        graphicsSystem.THREE.MathUtils.lerp(
          movement.runSpeed,
          movement.walkSpeed,
          playerSystem.smoothstep01(ads),
        ) * (movementSystem.crouched ? CROUCH_SPEED_MULTIPLIER : 1);
    return weaponSpreadRadians(
      playerSystem.currentWeapon,
      (soundSystem.localMoveAmount || 0) * speed,
      movement.runSpeed,
      ads,
      movementSystem.crouched,
      !playerSystem.onGround,
      currentShotHeat(),
      movementSystem.sliding,
      loadoutSystem.attachmentsForWeapon(playerSystem.currentWeapon),
    );
  }
  function accuracyCrosshairRadius() {
    const fov = ((graphicsSystem.camera?.fov || opticsSystem.baseFov) * Math.PI) / 180,
      spread = currentSpreadRadians();
    return graphicsSystem.THREE.MathUtils.clamp(
      (Math.tan(spread) * (hudSystem.viewH * 0.5)) / Math.max(0.08, Math.tan(fov * 0.5)),
      3.5,
      52,
    );
  }
  // Sniper ADS is one continuous main-camera motion. Centering is front-loaded,
  // while eye movement and zoom build underneath it from the same master curve.
  // Nothing waits for another phase to finish, so there is no visible midpoint.
  Object.assign(controllerSystem, {
    aimSensitivityScale,
    controllerMoveAxes,
    resetControllerAimMotion,
    applyPlayerAimDelta,
    applyControllerAim,
    currentShotHeat,
    accuracyCrosshairRadius,
  });
}
