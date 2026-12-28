import {
  WEAPON_ORDER,
  weaponFamily,
  EQUIPMENT_CAPS,
  EQUIPMENT_SPECS,
  WEAPON_SWITCH_MS,
  EQUIPMENT_THROW_COMMIT_MS,
  EQUIPMENT_WEAPON_RECOVER_MS,
  TACTICAL_THROW_SPEED,
  TACTICAL_THROW_LOFT,
} from '../game-config.js?v=4.14.116';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.14.116';
import {veilAllows} from '../game-config.js?v=4.14.116';
import { tacticalThrowVelocity } from '../movement-model.js?v=4.14.116';
export function installEquipmentSystem({
  preferencesSystem,
  rewardsSystem,graphicsSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  identitySystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  traversalSystem,
  combatSystem,
  soundSystem,
  effectsSystem,
  trajectorySystem,
  devicesSystem,
  lifecycleSystem,
  modelsSystem,
  equipmentSystem,
  viewSystem,
}) {
  function doReload() {
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      (!matchAllowsCombat(matchSystem.matchState) || infectionSystem.infectionBuying())
    )
      return;
    if (infectionSystem.localInfected) return;
    const spec = loadoutSystem.effectiveWeaponSpec(playerSystem.currentWeapon);
    if (
      !lifecycleSystem.shell.canPlay ||
      playerSystem.hp <= 0 ||
      traversalSystem.traversal ||
      traversalSystem.ladderState ||
      !combatSystem.combatWeaponAvailable()
    )
      return;
    // Unlimited/God Mode has no reload transition, so Reload is a true no-op and
    // cannot terminate recoil, cancel sprint, or otherwise change combat state.
    if (sessionSystem.godMode) {
      playerSystem.clearReload();
      return;
    }
    movementSystem.clearQueuedSprintShot();
    movementSystem.cancelSprint();
    if ((playerSystem.ammo[playerSystem.currentWeapon] || 0) >= spec.mag) return;
    if (playerSystem.reloadRequestPending) return;
    if (playerSystem.reloadUntil) return;
    combatSystem.endRecoilBurst();
    // Reload is independent of aim. Keep both toggle and held ADS input intact.
    const predictedStart = matchSystem.serverNow(),
      predictedMs = Math.max(1, Number(rulesSystem.weaponRules(playerSystem.currentWeapon).reloadMs) || 1);
    playerSystem.startReload(playerSystem.currentWeapon, predictedStart, predictedMs);
    connectionSystem.send({
      t: 'reload',
      weapon: playerSystem.currentWeapon,
    });
    if (weaponFamily(playerSystem.currentWeapon) !== 'shotgun') soundSystem.soundReload(playerSystem.currentWeapon);
  }
  function nextWeapon(weapon) {
    return weapon === gearSystem.secondaryWeapon ? gearSystem.primaryWeapon : gearSystem.secondaryWeapon;
  }
  function switchWeapon(weapon) {
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      (!matchAllowsCombat(matchSystem.matchState) || infectionSystem.infectionBuying())
    )
      return;
    if (infectionSystem.localInfected) return;
    movementSystem.clearQueuedSprintShot();
    movementSystem.cancelSprint();
    weapon = weapon === gearSystem.secondaryWeapon ? gearSystem.secondaryWeapon : gearSystem.primaryWeapon;
    if (
      rulesSystem.currentGameMode() === 'infection' &&
      !infectionSystem.localPrimaryOwned &&
      weapon === gearSystem.primaryWeapon
    )
      return;
    if (
      !lifecycleSystem.shell.canPlay ||
      playerSystem.hp <= 0 ||
      traversalSystem.traversal ||
      traversalSystem.ladderState ||
      !combatSystem.combatWeaponAvailable() ||
      weapon === playerSystem.currentWeapon
    )
      return;
    viewSystem.beginViewExchange(weapon);
    setAim(false);
    combatSystem.resetRecoilBookkeeping();
    playerSystem.currentWeapon = weapon;
    playerSystem.pendingWeapon = weapon;
    playerSystem.clearReload();
    soundSystem.weaponSwapStartedAt = performance.now();
    soundSystem.playSoundCue?.('equip',.55);
    combatSystem.delayFire(WEAPON_SWITCH_MS, weapon);
    soundSystem.warmWeaponAudio(weapon);
    modelsSystem.syncLocalWeaponModel();
    connectionSystem.send({
      t: 'weapon',
      weapon,
    });
  }
  function setAim(active) {
    if (infectionSystem.localInfected) active = false;
    if (playerSystem.currentWeapon === 'akimbo1887') active = false;
    const canAim =
      !!active &&
      lifecycleSystem.shell.canPlay &&
      matchAllowsCombat(matchSystem.matchState) &&
      playerSystem.hp > 0 &&
      !traversalSystem.traversal &&
      !traversalSystem.ladderState &&
      combatSystem.combatWeaponAvailable();
    if (canAim && movementSystem.sprinting) {
      const delay = movementSystem.weaponSprintAdsMs(playerSystem.currentWeapon);
      movementSystem.cancelSprint({
        lockMs: delay + 70,
      });
      predictionSystem.sendCurrentState(true);
      // Sprint recovery still gates weapon actions through sprintActionReadyAt, but
      // it must never freeze the camera/weapon ADS animation. On touch, forward
      // movement auto-sprints, so the old gate created a very obvious dead pause
      // before every scope raise while moving.
    }
    opticsSystem.adsWanted = canAim;
  }
  function toggleAim() {
    if (traversalSystem.traversal || traversalSystem.ladderState) return;
    if (playerSystem.currentWeapon === 'akimbo1887') {
      setAim(false);
      return;
    }
    setAim(!opticsSystem.adsWanted);
  }
  function toggleFireMode() {
    if (!combatSystem.combatWeaponAvailable()) return;
    if (playerSystem.currentWeapon !== 'assault') {
      return;
    }
    playerSystem.assaultFireMode = playerSystem.assaultFireMode === 'semi' ? 'auto' : 'semi';
    combatSystem.clearFireInput();
    devicesSystem.touchVisual.modeUntil = performance.now() + 180;
    preferencesSystem.preferences.setItem('breachAssaultFireMode', playerSystem.assaultFireMode);
  }
  function normalizeClientAmmo(value) {
    const v = value && typeof value === 'object' ? value : {};
    return Object.fromEntries(
      WEAPON_ORDER.map((name) => {
        const mag = loadoutSystem.weaponCapacity(name);
        return [name, Math.max(0, Math.min(mag, Number(v[name] ?? mag)))];
      }),
    );
  }
  function syncClientAmmo(value) {
    const v = value && typeof value === 'object' ? value : {};
    for (const name of WEAPON_ORDER) {
      const mag = loadoutSystem.weaponCapacity(name);
      playerSystem.ammo[name] = Math.max(0, Math.min(mag, Number(v[name] ?? mag)));
    }
  }
  function normalizeEquipment(v) {
    v = v && typeof v === 'object' ? v : {};
    return Object.fromEntries(
      Object.entries(EQUIPMENT_CAPS).map(([name, cap]) => [
        name,
        Math.max(0, Math.min(cap, Number(v[name] ?? 0))),
      ]),
    );
  }
  function beginEquipmentAim(kind) {
    if(rewardsSystem?.veiled?.()&&!veilAllows(kind))return false;
    if (infectionSystem.localInfected) return false;
    const now = performance.now();
    kind = String(kind || '');
    if (kind !== gearSystem.tacticalEquipment && kind !== gearSystem.lethalEquipment) return false;
    if (
      !EQUIPMENT_SPECS[kind] ||
      !lifecycleSystem.shell.canPlay ||
      !matchAllowsCombat(matchSystem.matchState) ||
      playerSystem.hp <= 0 ||
      traversalSystem.traversal ||
      traversalSystem.ladderState ||
      now < predictionSystem.localEquipmentCooldownUntil ||
      matchSystem.serverNow() < (playerSystem.equipmentDisruptedUntil || 0) ||
      (!sessionSystem.godMode && (playerSystem.equipment[kind] || 0) <= 0) ||
      !combatSystem.combatWeaponAvailable(now,veilAllows(kind))
    )
      return false;
    movementSystem.clearQueuedSprintShot();
    combatSystem.clearFireInput();
    movementSystem.cancelSprint();
    combatSystem.endRecoilBurst();
    setAim(false);
    // CoD-style equipment use interrupts a weapon reload. The server receives the
    // same begin action and cancels its authoritative reload state as well.
    if (playerSystem.reloadUntil || playerSystem.reloadRequestPending) {
      playerSystem.clearReload();
    }
    combatSystem.combatAction = {
      phase: combatSystem.COMBAT_ACTION.EQUIPMENT_AIM,
      kind,
      startedAt: now,
      commitAt: 0,
      recoverStartedAt: 0,
      recoverUntil: 0,
      pending: null,
    };
    showTrajectory();
    predictionSystem.sendCurrentState(true);
    connectionSystem.send({
      t: 'equipmentAction',
      action: 'begin',
      kind,
    });
    if (kind === gearSystem.tacticalEquipment) devicesSystem.touchVisual.flashUntil = now + 220;
    else devicesSystem.touchVisual.stickyUntil = now + 220;
    return true;
  }
  function makeThrowId() {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  function releaseEquipmentAim() {
    if (
      combatSystem.combatAction.phase !== combatSystem.COMBAT_ACTION.EQUIPMENT_AIM ||
      !combatSystem.combatAction.kind
    )
      return false;
    const kind = combatSystem.combatAction.kind,
      now = performance.now(),
      throwId = makeThrowId(),
      v = trajectoryVelocity();
    trajectorySystem.hideTrajectory();
    combatSystem.combatAction = {
      phase: combatSystem.COMBAT_ACTION.EQUIPMENT_THROW,
      kind,
      startedAt: combatSystem.combatAction.startedAt,
      commitAt: now + EQUIPMENT_THROW_COMMIT_MS,
      recoverStartedAt: 0,
      recoverUntil: 0,
      pending: {
        id: throwId,
        kind,
        yaw: movementSystem.round3(playerSystem.yaw),
        pitch: movementSystem.round3(playerSystem.pitch),
        vx: v.vx,
        vy: v.vy,
        vz: v.vz,
        fx: v.fx,
        fz: v.fz,
      },
    };
    if (kind === gearSystem.tacticalEquipment)
      devicesSystem.touchVisual.flashUntil = now + EQUIPMENT_THROW_COMMIT_MS + 120;
    else devicesSystem.touchVisual.stickyUntil = now + EQUIPMENT_THROW_COMMIT_MS + 120;
    return true;
  }
  function commitEquipmentThrow(now = performance.now()) {
    if (
      combatSystem.combatAction.phase !== combatSystem.COMBAT_ACTION.EQUIPMENT_THROW ||
      !combatSystem.combatAction.pending
    )
      return false;
    const pending = combatSystem.combatAction.pending,
      kind = pending.kind;
    if(rewardsSystem?.veiled?.()&&!veilAllows(kind)){cancelEquipmentAction({notify:true});return false;}
    if (!lifecycleSystem.shell.canPlay || !matchAllowsCombat(matchSystem.matchState) || playerSystem.hp <= 0) {
      cancelEquipmentAction({
        notify: true,
      });
      return false;
    }
    predictionSystem.localEquipmentCooldownUntil = Math.max(
      predictionSystem.localEquipmentCooldownUntil,
      now + Math.max(360, EQUIPMENT_WEAPON_RECOVER_MS),
    );
    const startX = movementSystem.position.x + pending.fx * 0.82,
      startY = movementSystem.position.y + playerSystem.currentPlayerHeight() - 0.22,
      startZ = movementSystem.position.z + pending.fz * 0.82;
    effectsSystem.spawnThrowableVisual({
      id: pending.id,
      kind,
      ownerId: identitySystem.clientId,
      x: startX,
      y: startY,
      z: startZ,
      vx: pending.vx,
      vy: pending.vy,
      vz: pending.vz,
      at: matchSystem.serverNow(),
    });
    predictionSystem.sendCurrentState(true);
    connectionSystem.send({
      t: 'throw',
      id: pending.id,
      kind,
      yaw: pending.yaw,
      pitch: pending.pitch,
    });
    combatSystem.combatAction = {
      phase: combatSystem.COMBAT_ACTION.WEAPON_RECOVER,
      kind,
      startedAt: combatSystem.combatAction.startedAt,
      commitAt: combatSystem.combatAction.commitAt,
      recoverStartedAt: now,
      recoverUntil: now + EQUIPMENT_WEAPON_RECOVER_MS,
      pending: null,
    };
    return true;
  }
  function updateCombatAction(now = performance.now()) {
    if (
      combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_THROW &&
      now >= combatSystem.combatAction.commitAt
    )
      commitEquipmentThrow(now);
    if (
      combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.WEAPON_RECOVER &&
      now >= combatSystem.combatAction.recoverUntil
    )
      combatSystem.combatAction = {
        phase: combatSystem.COMBAT_ACTION.READY,
        kind: '',
        startedAt: 0,
        commitAt: 0,
        recoverStartedAt: 0,
        recoverUntil: 0,
        pending: null,
      };
  }
  function cancelEquipmentAction({ notify = true } = {}) {
    const wasServerAim =
        combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_AIM ||
        combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_THROW,
      kind = combatSystem.combatAction.kind;
    combatSystem.combatAction = {
      phase: combatSystem.COMBAT_ACTION.READY,
      kind: '',
      startedAt: 0,
      commitAt: 0,
      recoverStartedAt: 0,
      recoverUntil: 0,
      pending: null,
    };
    trajectorySystem.hideTrajectory();
    if (notify && wasServerAim && kind && connectionSystem.socket?.readyState === WebSocket.OPEN)
      connectionSystem.send({
        t: 'equipmentAction',
        action: 'cancel',
        kind,
      });
  }
  function trajectoryVelocity() {
    return tacticalThrowVelocity(
      playerSystem.yaw,
      playerSystem.pitch,
      TACTICAL_THROW_SPEED,
      TACTICAL_THROW_LOFT,
    );
  }
  function resetTrajectoryPose() {
    trajectorySystem.trajectoryLastX =
      trajectorySystem.trajectoryLastY =
      trajectorySystem.trajectoryLastZ =
      trajectorySystem.trajectoryLastYaw =
      trajectorySystem.trajectoryLastPitch =
      trajectorySystem.trajectoryLastHeight =
        NaN;
    trajectorySystem.trajectoryLastUpdate = 0;
  }
  function showTrajectory() {
    if (!trajectorySystem.trajectoryRibbon) {
      trajectorySystem.trajectoryCenters = new Float32Array(trajectorySystem.TRAJECTORY_MAX_POINTS * 3);
      trajectorySystem.trajectoryVertices = new Float32Array(trajectorySystem.TRAJECTORY_MAX_POINTS * 2 * 3);
      const indices = new Uint16Array((trajectorySystem.TRAJECTORY_MAX_POINTS - 1) * 6);
      for (let i = 0; i < trajectorySystem.TRAJECTORY_MAX_POINTS - 1; i++) {
        const v = i * 2,
          j = i * 6;
        indices[j] = v;
        indices[j + 1] = v + 1;
        indices[j + 2] = v + 2;
        indices[j + 3] = v + 1;
        indices[j + 4] = v + 3;
        indices[j + 5] = v + 2;
      }
      const geo = new graphicsSystem.THREE.BufferGeometry();
      geo.setAttribute(
        'position',
        new graphicsSystem.THREE.BufferAttribute(trajectorySystem.trajectoryVertices, 3),
      );
      geo.setIndex(new graphicsSystem.THREE.BufferAttribute(indices, 1));
      geo.setDrawRange(0, 0);
      const mat = new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xeaf4ff,
        transparent: true,
        opacity: 0.85,
        side: graphicsSystem.THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
      });
      trajectorySystem.trajectoryRibbon = new graphicsSystem.THREE.Mesh(geo, mat);
      trajectorySystem.trajectoryRibbon.frustumCulled = false;
      trajectorySystem.trajectoryRibbon.renderOrder = 42;
      graphicsSystem.scene.add(trajectorySystem.trajectoryRibbon);
      trajectorySystem.trajectoryMarker = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.SphereGeometry(0.05, 10, 7),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0xeaf4ff,
          transparent: true,
          opacity: 0.94,
          depthTest: true,
          depthWrite: false,
        }),
      );
      trajectorySystem.trajectoryMarker.renderOrder = 44;
      graphicsSystem.scene.add(trajectorySystem.trajectoryMarker);
      trajectorySystem.trajectoryLandingRing = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.TorusGeometry(0.115, 0.009, 8, 28),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0xeaf4ff,
          transparent: true,
          opacity: 0.9,
          depthTest: true,
          depthWrite: false,
        }),
      );
      trajectorySystem.trajectoryLandingRing.renderOrder = 43;
      graphicsSystem.scene.add(trajectorySystem.trajectoryLandingRing);
      trajectorySystem.trajectoryLandingDot = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(0.04, 20),
        new graphicsSystem.THREE.MeshBasicMaterial({
          color: 0xeaf4ff,
          transparent: true,
          opacity: 0.6,
          depthTest: true,
          depthWrite: false,
          side: graphicsSystem.THREE.DoubleSide,
        }),
      );
      trajectorySystem.trajectoryLandingDot.renderOrder = 43;
      graphicsSystem.scene.add(trajectorySystem.trajectoryLandingDot);
      trajectorySystem.trajectoryScratch = {
        cameraRight: new graphicsSystem.THREE.Vector3(),
        point: new graphicsSystem.THREE.Vector3(),
        prev: new graphicsSystem.THREE.Vector3(),
        next: new graphicsSystem.THREE.Vector3(),
        tangent: new graphicsSystem.THREE.Vector3(),
        view: new graphicsSystem.THREE.Vector3(),
        side: new graphicsSystem.THREE.Vector3(),
      };
    }
    trajectorySystem.trajectoryRibbon.visible = true;
    trajectorySystem.trajectoryRibbon.geometry.setDrawRange(0, 0);
    trajectorySystem.trajectoryMarker.visible = false;
    if (trajectorySystem.trajectoryLandingRing) trajectorySystem.trajectoryLandingRing.visible = false;
    if (trajectorySystem.trajectoryLandingDot) trajectorySystem.trajectoryLandingDot.visible = false;
    resetTrajectoryPose();
  }
  Object.assign(equipmentSystem, {
    doReload,
    nextWeapon,
    switchWeapon,
    setAim,
    toggleAim,
    toggleFireMode,
    normalizeClientAmmo,
    syncClientAmmo,
    normalizeEquipment,
    beginEquipmentAim,
    releaseEquipmentAim,
    updateCombatAction,
    cancelEquipmentAction,
    trajectoryVelocity,
    resetTrajectoryPose,
  });
}
