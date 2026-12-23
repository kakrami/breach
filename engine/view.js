import { meleePose } from '../melee-presentation.js?v=4.14.46';
import { buildMeleeModel } from '../melee-model.js?v=4.14.46';
import { traversalPresentation } from '../traversal-presentation.js?v=4.14.46';
import { fadeFlash } from '../muzzle.js?v=4.14.46';
import { reloadPose } from '../carry.js?v=4.14.46';
import { createMotion, stepMotion, exchangePose, equipmentPose } from '../view-motion.js?v=4.14.46';
import { jumpOffset, landingPulse } from '../game-feel.js?v=4.14.46';
import { battleRifleCycle } from '../battle-rifle.js?v=4.14.46';
import { poseWeaponModel } from '../weapon-models.js?v=4.14.46';
import { INFECTION } from '../infection-rules.js?v=4.14.46';
import { weaponFamily, WEAPON_ORDER, WEAPON_SWITCH_MS, EQUIPMENT_THROW_COMMIT_MS } from '../game-config.js?v=4.14.46';
import { traversalPose } from '../movement-model.js?v=4.14.46';
export function installViewSystem({
  replaysSystem,
  graphicsSystem,
  configSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  traversalSystem,
  combatSystem,
  soundSystem,
  devicesSystem,
  lifecycleSystem,
  modelsSystem,
  handsSystem,
  avatarsSystem,
  viewSystem,
}) {
  let motionSource;
  motionSource = null;
  viewSystem.viewExchange = null;
  function beginViewExchange(to) {
    // Save the last rendered pose, even if the player reverses a switch mid-frame.
    const from = viewSystem.viewExchange?.shown || playerSystem.currentWeapon;
    const groups =
      from === 'akimbo1887'
        ? [graphicsSystem.akimboLeftGroup, graphicsSystem.akimboRightGroup]
        : [modelsSystem.activeFirstPersonWeaponGroup(from)];
    const poses = groups
      .filter((g) => g && (g.visible || viewSystem.viewExchange?.shown === from))
      .map((group) => ({
        group,
        position: group.position.clone(),
        rotation: group.rotation.clone(),
      }));
    viewSystem.viewExchange = {
      from,
      to,
      shown: from,
      poses,
    };
  }
  function applyViewMotion(group, pose, drop, amount) {
    if (!group?.visible) return;
    if (pose) {
      group.rotation.x += pose.rx;
      group.rotation.y += pose.ry;
      group.rotation.z += pose.rz;
    }
    if (drop > 0) {
      group.position.y -= 0.61 * drop;
      group.position.x += 0.07 * drop * amount;
      group.rotation.x -= 0.32 * drop;
      group.rotation.z -= 0.33 * drop * amount;
    }
  }
  function presentExchange(now, pose, amount, blocked) {
    const v = viewSystem.viewExchange;
    const p =
      v && v.to === playerSystem.currentWeapon && soundSystem.weaponSwapStartedAt && !blocked
        ? (now - soundSystem.weaponSwapStartedAt) / WEAPON_SWITCH_MS
        : 1;
    if (p >= 1) {
      viewSystem.viewExchange = null;
      soundSystem.weaponSwapStartedAt = 0;
    }
    let drop = 0;
    if (viewSystem.viewExchange) {
      // Reverse straight back to the current pose when the outgoing model
      // is reselected before it has left the screen.
      if (v.from === v.to && v.poses.length) {
        const t = playerSystem.smoothstep01(p / 0.56);
        for (const { group, position, rotation } of v.poses) {
          applyViewMotion(group, pose, 0, amount);
          group.position.lerp(position, 1 - t);
          group.rotation.set(
            graphicsSystem.THREE.MathUtils.lerp(rotation.x, group.rotation.x, t),
            graphicsSystem.THREE.MathUtils.lerp(rotation.y, group.rotation.y, t),
            graphicsSystem.THREE.MathUtils.lerp(rotation.z, group.rotation.z, t),
          );
        }
        if (t >= 1) viewSystem.viewExchange = null;
        return playerSystem.currentWeapon;
      }
      const swap = exchangePose(p);
      drop = swap.drop;
      v.shown = swap.outgoing ? v.from : v.to;
      if (swap.outgoing) {
        for (const key in graphicsSystem.weaponViews) graphicsSystem.weaponViews[key].group.visible = false;
        for (const { group, position, rotation } of v.poses) {
          group.visible = true;
          group.position.copy(position);
          group.rotation.copy(rotation);
          applyViewMotion(group, null, drop, amount);
        }
        return v.poses.length ? v.from : null;
      }
    }
    if (playerSystem.currentWeapon === 'akimbo1887') {
      applyViewMotion(graphicsSystem.akimboLeftGroup, pose, drop, amount);
      applyViewMotion(graphicsSystem.akimboRightGroup, pose, drop, amount);
    } else applyViewMotion(modelsSystem.activeFirstPersonWeaponGroup(), pose, drop, amount);
    return playerSystem.currentWeapon;
  }
  const meleeViews=new Map();
  function presentMelee(now, actor) {
    const camera=graphicsSystem.camera;
    const presentation=actor?.meleePresentation || (!actor && combatSystem.meleePresentation);
    for (const group of meleeViews.values()) {group.visible=false;if(group.userData.dropkickBoot)group.userData.dropkickBoot.visible=false;}
    if (!presentation || !camera || (!actor && (playerSystem.hp<=0 || !lifecycleSystem.shell.inMatch ||
      presentation.session!==matchSystem.matchState.sessionId || infectionSystem.localInfected)) ||
      (!actor && traversalSystem.traversal)) return;
    const time=actor?replaysSystem.replayPlayback.playAt:now;
    const age=time-presentation.startedAt;
    if(age<0)return;
    const kind=presentation.kind, pose=meleePose(kind,age);
    if(!pose.visible)return;
    let model=meleeViews.get(kind);
    if(!model){
      model=buildMeleeModel(graphicsSystem.THREE,kind);
      meleeViews.set(kind,model);camera.add(model);
    }
    // Draw the equipped tool, not the usual firearm. No camera motion or
    // gameplay transform is applied by this presentation.
    model.visible=true;
    model.scale.setScalar(kind==='sword'?.63:kind==='soccerBall'?.25:.43);
    const weight=pose.weight;
    model.position.set(pose.x,pose.y-(1-weight)*.5,pose.z);
    model.rotation.set(pose.rx,pose.ry,pose.rz);
    if(kind==='soccerBall') model.rotation.x-=pose.strike*Math.PI*2;
    for(const view of Object.values(graphicsSystem.weaponViews))view.group.visible=false;
    if(graphicsSystem.firstPersonHands)graphicsSystem.firstPersonHands.visible=false;
    if(kind!=='soccerBall')handsSystem.presentMeleeHand?.(model,kind);
    if(graphicsSystem.mantleHands)graphicsSystem.mantleHands.visible=false;
    if(kind==='soccerBall'){
      // Staged first-person boot swings into view as the ball flies away.
      let boot=model.userData.dropkickBoot;
      if(!boot){
        const G=graphicsSystem.THREE;
        boot=new G.Group();
        const m=new G.MeshStandardMaterial({color:0x333e43,roughness:.7});
        const a=new G.Mesh(new G.BoxGeometry(.14,.27,.13),m);a.position.y=-.12;boot.add(a);
        const b=new G.Mesh(new G.BoxGeometry(.15,.12,.27),m);b.position.set(0,.03,-.06);boot.add(b);
        camera.add(boot);model.userData.dropkickBoot=boot;
      }
      boot.visible=true;boot.position.set(.20,-.75+pose.strike*.42,-.56-pose.strike*.14);
      boot.rotation.x=-.45+pose.strike*1.25;
    }
  }
  function updateWeaponView(dt) {
    const now = performance.now();
    if (
      soundSystem.localReloadAudio &&
      (soundSystem.localReloadAudio.weapon !== playerSystem.currentWeapon ||
        playerSystem.hp <= 0 ||
        combatSystem.combatActionActive() ||
        (!playerSystem.reloadUntil && weaponFamily(soundSystem.localReloadAudio.weapon) !== 'shotgun'))
    ) {
      soundSystem.localReloadAudio.handle?.stop();
      soundSystem.localReloadAudio = null;
    }
    const actor = replaysSystem.replayPlayback?.actor,
      source =
        replaysSystem.replayPlayback ||
        (lifecycleSystem.shell.canPlay && playerSystem.hp > 0 ? 'live' : null);
    if (source !== motionSource) {
      motionSource = source;
      viewSystem.viewMotion = createMotion();
      viewSystem.viewExchange = null;
      soundSystem.airOffset = soundSystem.landingKick = 0;
    }
    if (!actor)
      movementSystem.sprintViewBlend = playerSystem.expFollow(
        movementSystem.sprintViewBlend,
        movementSystem.sprinting ? 1 : 0,
        13,
        dt,
      );
    const run = actor ? (actor.sprintBlend ?? +!!actor.sprinting) : movementSystem.sprintViewBlend;
    const slide = actor ? (actor.slideBlend ?? +!!actor.sliding) : movementSystem.slideViewBlend;
    const kickAds = playerSystem.smoothstep01(opticsSystem.adsBlend),
      sightLock = modelsSystem.weaponUsesIronSights(playerSystem.currentWeapon) ? kickAds : 0;
    combatSystem.updateWeaponKick(dt);
    // Keep the fore/aft recoil the user can feel, but do not throw the iron sight
    // sideways or rotate it away from the authoritative camera/bullet ray.
    const kickProfile = combatSystem.weaponVisualKickProfile(playerSystem.currentWeapon),
      kickZ =
        playerSystem.weaponKickZ *
        kickProfile.rear *
        graphicsSystem.THREE.MathUtils.lerp(1, kickProfile.adsRear, kickAds),
      kickLift =
        playerSystem.weaponKickZ * kickProfile.lift * graphicsSystem.THREE.MathUtils.lerp(1, 0, sightLock),
      kickStep = Math.max(0, combatSystem.localRecoilStep[playerSystem.currentWeapon] ?? 0),
      kickSeq = Math.max(0, combatSystem.localWeaponShotSequence[playerSystem.currentWeapon] || 0),
      kickSide = Math.sin(
        (kickStep + kickSeq * 0.73 + 1) * 1.91 + WEAPON_ORDER.indexOf(playerSystem.currentWeapon) * 0.73,
      ),
      kickPitch =
        playerSystem.weaponKickZ * kickProfile.pitch * graphicsSystem.THREE.MathUtils.lerp(1, 0, sightLock),
      kickYaw =
        playerSystem.weaponKickZ *
        kickSide *
        kickProfile.yaw *
        graphicsSystem.THREE.MathUtils.lerp(1, 0, sightLock),
      kickRoll =
        playerSystem.weaponKickZ *
        kickSide *
        kickProfile.roll *
        graphicsSystem.THREE.MathUtils.lerp(1, 0, sightLock),
      actionPulse = combatSystem.weaponActionPulse(playerSystem.currentWeapon, now);
    const moving = actor
      ? !actor.airborne && !actor.sliding
        ? actor.gait || 0
        : 0
      : source && playerSystem.onGround && !movementSystem.sliding
        ? soundSystem.localMoveAmount
        : 0;
    const facing = graphicsSystem.camera.rotation.y,
      sin = Math.sin(facing),
      cos = Math.cos(facing);
    const speed = Math.max(1, rulesSystem.movementSettings.runSpeed),
      reduced = !!avatarsSystem.reduceMotion?.matches,
      amount = reduced ? 0.15 : 1;
    const motion = stepMotion(viewSystem.viewMotion, source ? dt : 0, {
      yaw: facing,
      pitch: graphicsSystem.camera.rotation.x,
      aim: kickAds,
      reduced,
      side:
        actor || !source ? 0 : (playerSystem.moveVelocityX * cos - playerSystem.moveVelocityZ * sin) / speed,
      forward:
        actor || !source ? 0 : -(playerSystem.moveVelocityX * sin + playerSystem.moveVelocityZ * cos) / speed,
      phase: actor ? actor.phase || 0 : soundSystem.moveBobPhase,
      gait: moving,
      sprint: run,
      crouch: actor ? actor.crouchBlend || 0 : movementSystem.crouchBlend,
    });
    soundSystem.landingKick = Math.max(0, soundSystem.landingKick - dt * 4.2);
    const jumpSpeed = Math.sqrt(
      2 * rulesSystem.movementSettings.gravity * rulesSystem.movementSettings.jumpHeight,
    );
    const freeAir =
      playerSystem.hp > 0 &&
      !playerSystem.onGround &&
      !traversalSystem.ladderState &&
      !traversalSystem.traversal &&
      !replaysSystem.replayPlayback;
    soundSystem.airOffset = playerSystem.expFollow(
      soundSystem.airOffset,
      freeAir ? jumpOffset(playerSystem.verticalVelocity, jumpSpeed) : 0,
      32,
      dt,
    );
    const sightMotion = actor ? 0 : (1 - kickAds) * amount,
      jumpY = soundSystem.airOffset * sightMotion;
    const landY = -landingPulse(soundSystem.landingKick) * 0.044 * soundSystem.landScale * sightMotion;
    const recorded = replaysSystem.replayPlayback?.actor
        ? replaysSystem.replayWeaponPose(replaysSystem.replayPlayback.actor)
        : null,
      reloadW = recorded
        ? playerSystem.currentWeapon
        : playerSystem.reloadWeapon || playerSystem.currentWeapon,
      reloading = recorded
        ? recorded.reload > 0
        : !!playerSystem.reloadUntil && reloadW === playerSystem.currentWeapon;
    let reloadP = recorded?.reload || 0;
    if (!recorded && reloading) {
      const total = rulesSystem.weaponRules(reloadW).reloadMs;
      const start = playerSystem.reloadStartedAt || playerSystem.reloadUntil - total;
      reloadP = graphicsSystem.THREE.MathUtils.clamp(
        (matchSystem.serverNow() - start) / Math.max(1, total),
        0,
        1,
      );
    }
    const reloadPoseNow = reloadPose(reloadW, reloadP);
    const reloadCurve = reloadPoseNow.turn;
    const reloadRelease = reloading
      ? playerSystem.smoothstep01(reloadP / .11) * playerSystem.smoothstep01((1-reloadP)/.12)
      : 0;
    const deathP =
        !replaysSystem.replayPlayback && playerSystem.hp <= 0
          ? graphicsSystem.THREE.MathUtils.clamp((now - (soundSystem.deathAnimStartedAt || now)) / 650, 0, 1)
          : 0,
      deathEase = deathP * deathP * (3 - 2 * deathP);
    const traversePoseNow =
        !replaysSystem.replayPlayback && traversalSystem.traversal
          ? traversalPose(traversalSystem.traversal, now)
          : null,
      traverseP = traversePoseNow ? traversePoseNow.progress : 0,
      traversalPlan = traversePoseNow ? traversalSystem.traversal : null,
      traverseCurve = traversalPlan ? traversalPresentation(traversalPlan, traverseP).lower : 0;
    const equipment = actor ? null : equipmentPose(combatSystem.combatAction, now, EQUIPMENT_THROW_COMMIT_MS);
    const equipmentLower = equipment?.weight || 0,
      mobilityLower = run * (1 - kickAds),
      slideLower = slide * (1 - kickAds);
    const idle =
      Math.sin((replaysSystem.replayPlayback?.playAt ?? now) * 0.0018) * 0.0035 * (1 - kickAds) * amount;
    const commonX =
      reloadPoseNow.x + motion.x - mobilityLower * 0.078 + slideLower * 0.035 + equipmentLower * 0.035;
    const commonY =
      motion.y +
      jumpY +
      landY +
      idle +
      kickLift -
      reloadPoseNow.drop -
      deathEase * 0.55 -
      traverseCurve * 0.73 -
      mobilityLower * 0.082 -
      slideLower * 0.068 -
      equipmentLower * 0.3;
    const commonZ =
      motion.z +
      reloadPoseNow.z +
      deathEase * 0.18 +
      traverseCurve * 0.10 +
      mobilityLower * 0.038 +
      slideLower * 0.045 +
      equipmentLower * 0.07;
    const reloadRoll = reloadPoseNow.roll,
      deathRoll = deathEase * 0.58;
    const mobilityRoll = (mobilityLower * 0.35 + slideLower * 0.16) * amount + equipmentLower * 0.1;
    // Keep the camera aim intact while a visible weapon moves out of the
    // sight line for its existing reload animation.
    const a = kickAds * (1 - .68 * reloadRelease),
      visualSightLock = sightLock * (1-reloadRelease),
      ironCommonX = commonX * (1 - visualSightLock),
      ironCommonY = commonY * (1 - visualSightLock);
    const currentFamily = weaponFamily(playerSystem.currentWeapon);
    const familyId = (id) => currentFamily === id ? playerSystem.currentWeapon : id;
    const familyGroup = (id) => graphicsSystem.weaponViews[familyId(id)].group;
    const sightPose = (group, weapon, fallback) => {
        const mods = loadoutSystem.attachmentsForWeapon(weapon),
          opticId = String(mods?.optic || ''),
          opticPose = opticId ? group?.userData?.attachmentVisuals?.[opticId]?.userData?.adsPose : null;
        return opticPose ? opticPose : group.userData.adsPose || fallback;
      },
      pistolPose = sightPose(familyGroup('pistol'), familyId('pistol'), {
        x: 0,
        y: -0.14,
        z: -0.54,
        rx: 0,
        ry: 0,
        rz: 0,
      }),
      assaultPose = sightPose(familyGroup('assault'), familyId('assault'), {
        x: 0,
        y: -0.165,
        z: -0.45,
        rx: 0,
        ry: 0,
        rz: 0,
      }),
      umpPose = sightPose(familyGroup('ump'), familyId('ump'), {
        x: 0,
        y: -0.155,
        z: -0.46,
        rx: 0,
        ry: 0,
        rz: 0,
      }),
      machineGunPose = sightPose(familyGroup('machineGun'), familyId('machineGun'), {
        x: 0,
        y: -0.178,
        z: -0.46,
        rx: 0,
        ry: 0,
        rz: 0,
      }),
      shotgunPose = sightPose(familyGroup('shotgun'), familyId('shotgun'), {
        x: 0,
        y: -0.116,
        z: -0.44,
        rx: 0,
        ry: 0,
        rz: 0,
      }),
      semiShotgunPose = sightPose(familyGroup('semiShotgun'), familyId('semiShotgun'), {
        x: 0,
        y: -0.118,
        z: -0.44,
        rx: 0,
        ry: 0,
        rz: 0,
      }),
      rpgPose = sightPose(graphicsSystem.rpgGroup, 'rpg', {
        x: 0,
        y: -0.145,
        z: -0.49,
        rx: 0,
        ry: 0,
        rz: 0,
      });
    familyGroup('pistol').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.33, pistolPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.25, pistolPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.67, pistolPose.z, a) + kickZ + commonZ,
    );
    familyGroup('pistol').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.08, pistolPose.rx, a) + reloadCurve * 0.18 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.08, pistolPose.ry, a) - reloadCurve * 0.18 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, pistolPose.rz, a) -
        reloadRoll -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    if (graphicsSystem.akimboLeftGroup && graphicsSystem.akimboRightGroup) {
      const left = avatarsSystem.akimbo1887CycleState(
          replaysSystem.replayPlayback
            ? replaysSystem.replayPlayback.shots[replaysSystem.replayPlayback.killerId + ':left']?.at || 0
            : devicesSystem.akimboLeftCycleStartedAt,
          replaysSystem.replayPlayback?.playAt || now,
          'left',
        ),
        right = avatarsSystem.akimbo1887CycleState(
          replaysSystem.replayPlayback
            ? replaysSystem.replayPlayback.shots[replaysSystem.replayPlayback.killerId + ':right']?.at || 0
            : devicesSystem.akimboRightCycleStartedAt,
          replaysSystem.replayPlayback?.playAt || now,
          'right',
        ),
        akReload = reloading && playerSystem.currentWeapon === 'akimbo1887' ? reloadCurve : 0;
      if (
        !replaysSystem.replayPlayback &&
        left.active &&
        left.p >= 0.28 &&
        !devicesSystem.akimboCycleSoundPlayed.left
      ) {
        devicesSystem.akimboCycleSoundPlayed.left = true;
        soundSystem.playSoundCue('action1887', 0.9, {
          playbackRate: 0.99 + Math.random() * 0.02,
          pan: -0.42,
        });
      }
      if (
        !replaysSystem.replayPlayback &&
        right.active &&
        right.p >= 0.28 &&
        !devicesSystem.akimboCycleSoundPlayed.right
      ) {
        devicesSystem.akimboCycleSoundPlayed.right = true;
        soundSystem.playSoundCue('action1887', 0.9, {
          playbackRate: 0.99 + Math.random() * 0.02,
          pan: 0.42,
        });
      }
      graphicsSystem.akimboLeftGroup.position.set(
        -0.4 + commonX * 0.42,
        -0.32 + commonY * 0.5 - akReload * 0.18 + left.lift,
        -0.72 + commonZ + left.kick * 0.18,
      );
      graphicsSystem.akimboRightGroup.position.set(
        0.4 + commonX * 0.42,
        -0.32 + commonY * 0.5 - akReload * 0.18 + right.lift,
        -0.72 + commonZ + right.kick * 0.18,
      );
      graphicsSystem.akimboLeftGroup.rotation.set(
        -0.08 + left.spin + akReload * 0.18,
        0.18,
        -0.035 - akReload * 0.24,
      );
      graphicsSystem.akimboRightGroup.rotation.set(
        -0.08 + right.spin + akReload * 0.18,
        -0.18,
        0.035 + akReload * 0.24,
      );
      if (graphicsSystem.akimboLeftLever) graphicsSystem.akimboLeftLever.rotation.x = -left.lever;
      if (graphicsSystem.akimboRightLever) graphicsSystem.akimboRightLever.rotation.x = -right.lever;
    }
    familyGroup('assault').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.3, assaultPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.27, assaultPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.52, assaultPose.z, a) + kickZ + commonZ,
    );
    familyGroup('assault').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.06, assaultPose.rx, a) + reloadCurve * 0.16 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.055, assaultPose.ry, a) - reloadCurve * 0.14 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, assaultPose.rz, a) -
        reloadRoll -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    familyGroup('ump').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.3, umpPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.27, umpPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.54, umpPose.z, a) + kickZ + commonZ,
    );
    familyGroup('ump').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.06, umpPose.rx, a) + reloadCurve * 0.16 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.05, umpPose.ry, a) - reloadCurve * 0.14 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, umpPose.rz, a) -
        reloadRoll -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    familyGroup('machineGun').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.3, machineGunPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.29, machineGunPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.55, machineGunPose.z, a) + kickZ + commonZ,
    );
    familyGroup('machineGun').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.06, machineGunPose.rx, a) + reloadCurve * 0.18 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.05, machineGunPose.ry, a) - reloadCurve * 0.15 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, machineGunPose.rz, a) -
        reloadRoll -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    familyGroup('shotgun').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.3, shotgunPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.28, shotgunPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.5, shotgunPose.z, a) + kickZ + commonZ,
    );
    familyGroup('shotgun').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.06, shotgunPose.rx, a) + reloadCurve * 0.14 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.05, shotgunPose.ry, a) - reloadCurve * 0.12 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, shotgunPose.rz, a) -
        reloadRoll * 0.8 -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    familyGroup('semiShotgun').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.3, semiShotgunPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.28, semiShotgunPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.5, semiShotgunPose.z, a) + kickZ + commonZ,
    );
    familyGroup('semiShotgun').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.06, semiShotgunPose.rx, a) + reloadCurve * 0.14 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.05, semiShotgunPose.ry, a) - reloadCurve * 0.12 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, semiShotgunPose.rz, a) -
        reloadRoll * 0.8 -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    const battlePose = sightPose(familyGroup('battleRifle'), familyId('battleRifle'), {
      x: 0,
      y: -0.232,
      z: -0.28,
      rx: 0,
      ry: 0,
      rz: 0,
    });
    familyGroup('battleRifle').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.28, battlePose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.3, battlePose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.65, battlePose.z, a) + kickZ + commonZ,
    );
    familyGroup('battleRifle').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.045, 0, a) + reloadCurve * 0.13 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.035, 0, a) - reloadCurve * 0.12 + kickYaw,
      -reloadRoll * 0.75 - deathRoll - mobilityRoll + kickRoll,
    );
    const sniperPose = opticsSystem.sniperAdsPose(),
      sniperCenter = opticsSystem.sniperCenterAmount(),
      sniperEye = opticsSystem.sniperEyeAmount();
    familyGroup('sniper').position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.28, sniperPose.x, sniperCenter) + commonX * (1 - sniperCenter),
      graphicsSystem.THREE.MathUtils.lerp(-0.28, sniperPose.y, sniperCenter) + commonY * (1 - sniperCenter),
      graphicsSystem.THREE.MathUtils.lerp(-0.48, sniperPose.z, sniperEye) +
        kickZ +
        commonZ * (1 - sniperCenter),
    );
    familyGroup('sniper').rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.055, sniperPose.rx, sniperCenter) +
        reloadCurve * 0.1 * (1 - sniperCenter) +
        kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.05, sniperPose.ry, sniperCenter) -
        reloadCurve * 0.12 * (1 - sniperCenter) +
        kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0, sniperPose.rz, sniperCenter) -
        reloadRoll * 0.65 * (1 - sniperCenter) -
        deathRoll * (1 - sniperCenter) -
        mobilityRoll * (1 - sniperCenter) +
        kickRoll,
    );
    const launcherPose = sightPose(graphicsSystem.grenadeLauncherGroup, 'grenadeLauncher', {
      x: 0,
      y: -0.2,
      z: -0.42,
      rx: configSystem.GRENADE_LAUNCH_PITCH,
      ry: 0,
      rz: 0,
    });
    graphicsSystem.grenadeLauncherGroup.position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.3, launcherPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.28, launcherPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.48, launcherPose.z, a) + kickZ + commonZ,
    );
    graphicsSystem.grenadeLauncherGroup.rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.06 + configSystem.GRENADE_LAUNCH_PITCH, launcherPose.rx, a) +
        reloadCurve * 0.13 +
        kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.05, launcherPose.ry, a) - reloadCurve * 0.12 + kickYaw,
      -reloadRoll * 0.75 - deathRoll - mobilityRoll + kickRoll,
    );
    graphicsSystem.rpgGroup.position.set(
      graphicsSystem.THREE.MathUtils.lerp(0.34, rpgPose.x, a) + ironCommonX,
      graphicsSystem.THREE.MathUtils.lerp(-0.16, rpgPose.y, a) + ironCommonY,
      graphicsSystem.THREE.MathUtils.lerp(-0.46, rpgPose.z, a) + kickZ + commonZ,
    );
    graphicsSystem.rpgGroup.rotation.set(
      graphicsSystem.THREE.MathUtils.lerp(-0.025, rpgPose.rx, a) + reloadCurve * 0.11 + kickPitch,
      graphicsSystem.THREE.MathUtils.lerp(-0.07, rpgPose.ry, a) - reloadCurve * 0.1 + kickYaw,
      graphicsSystem.THREE.MathUtils.lerp(0.015, rpgPose.rz, a) -
        reloadRoll * 0.6 -
        deathRoll -
        mobilityRoll +
        kickRoll,
    );
    const battleReload = reloading && weaponFamily(playerSystem.currentWeapon) === 'battleRifle',
      battleCycle = battleReload
        ? battleRifleCycle(1, 1 + Math.max(0, (reloadP - 0.6) / 0.4) * 1000, 1000)
        : battleRifleCycle(
            combatSystem.battleRifleCycleStartedAt,
            now,
            combatSystem.battleRifleCycleDuration,
          );
    let pump = 0;
    if (soundSystem.shotgunPumpStartedAt) {
      const elapsed = now - soundSystem.shotgunPumpStartedAt,
        p = graphicsSystem.THREE.MathUtils.clamp((elapsed - 150) / 470, 0, 1);
      pump =
        p < 0.44
          ? graphicsSystem.THREE.MathUtils.smoothstep(p, 0, 0.44)
          : 1 - graphicsSystem.THREE.MathUtils.smoothstep(p, 0.44, 1);
      if (
        !replaysSystem.replayPlayback &&
        elapsed >= 150 &&
        !soundSystem.shotgunPumpSoundPlayed &&
        p >= 0.42
      ) {
        soundSystem.shotgunPumpSoundPlayed = true;
        soundSystem.soundShotgunPump();
      }
      if (p >= 1) {
        soundSystem.shotgunPumpStartedAt = 0;
        soundSystem.shotgunPumpSoundPlayed = false;
      }
    }
    for (const [key, view] of Object.entries(graphicsSystem.weaponViews)) {
      const weapon = view.id,
        active = weapon === playerSystem.currentWeapon;
      poseWeaponModel(
        view,
        recorded && active
          ? recorded
          : {
              shot: active ? (weaponFamily(weapon) === 'shotgun' ? pump : actionPulse) : 0,
              reload: active && reloading ? reloadP : 0,
              empty: (playerSystem.ammo[weapon] || 0) === 0,
              loaded: (playerSystem.ammo[weapon] || 0) > 0,
              cycle: weaponFamily(weapon) === 'battleRifle' ? battleCycle : null,
            },
      );
    }
    if (
      !replaysSystem.replayPlayback &&
      !battleReload &&
      weaponFamily(playerSystem.currentWeapon) === 'battleRifle' &&
      battleCycle.active &&
      battleCycle.p >= 0.32 &&
      !combatSystem.battleRifleBoltSoundPlayed
    ) {
      combatSystem.battleRifleBoltSoundPlayed = true;
      soundSystem.playSoundCue('battleRifleBolt', 0.8, {
        playbackRate: 1.05,
      });
    }
    const traversalViewActive = !!traversePoseNow;
    const traversalGunHidden = traversalViewActive && traverseCurve > .94;
    for (const view of Object.values(graphicsSystem.weaponViews)) {
      view.group.visible = !traversalGunHidden && view.id === playerSystem.currentWeapon &&
        !opticsSystem.weaponHiddenForScope(view.id);
    }
    const activeReloadGroup = modelsSystem.activeFirstPersonWeaponGroup();
    if (reloadPoseNow.yaw && activeReloadGroup) activeReloadGroup.rotation.y += reloadPoseNow.yaw;
    const shown = presentExchange(
      now,
      motion,
      amount,
      replaysSystem.replayPlayback ||
        playerSystem.hp <= 0 ||
        traversalViewActive ||
        traversalSystem.ladderState ||
        infectionSystem.localInfected ||
        equipment,
    );
    handsSystem.updateFirstPersonHandRig(
      now,
      reloading && shown === playerSystem.currentWeapon,
      reloadP,
      traversalViewActive || !shown,
      shown,
      equipment,
      traversalPlan ? { plan: traversalPlan, progress: traverseP } : null,
    );
    if (
      replaysSystem.replayPlayback
        ? replaysSystem.replayPlayback.actor?.zombie
        : infectionSystem.localInfected
    ) {
      for (const gun of Object.values(graphicsSystem.weaponViews).map(v => v.group))
        if (gun) gun.visible = false;
    }
    if (graphicsSystem.mantleHands) {
      graphicsSystem.mantleHands.visible =
        infectionSystem.localInfected && playerSystem.hp > 0;
      graphicsSystem.mantleHands.children.forEach((limb) => {
        if (limb.userData.claws) limb.userData.claws.visible = infectionSystem.localInfected;
      });
      if (infectionSystem.localInfected && !traversePoseNow) {
        const age = now - infectionSystem.clawStrikeAt,
          windup = Number(INFECTION.clawWindupMs) || 200,
          strike = age >= 0 && age < windup ? -0.35 * (age / windup) : Math.max(0, 1 - (age - windup) / 400);
        graphicsSystem.mantleHands.position.set(0, -0.03, -strike * 0.15);
        graphicsSystem.mantleHands.rotation.set(-strike * 0.4, 0, 0);
        graphicsSystem.mantleHands.children.forEach((limb) => {
          const side = limb.userData.side;
          limb.position.set(
            side * (0.27 - strike * 0.1),
            -0.27 + strike * 0.15,
            -0.65,
          );
          limb.rotation.set(0, 0, side * 0.25);
        });
      }
      if (traversePoseNow && infectionSystem.localInfected) {
        const reach = playerSystem.smoothstep01(Math.min(1, traverseP / 0.42)),
          pull = playerSystem.smoothstep01(Math.max(0, (traverseP - 0.42) / 0.58)),
          vault = traversalSystem.traversal?.mode === 'vault';
        // Hands rise from the lower corners and reach forward. No traversal
        // geometry is allowed closer than ~0.55 m to the eye, so camera pitch or
        // mantle motion cannot expose the inside of a forearm mesh.
        graphicsSystem.mantleHands.position.set(
          0,
          -0.015 + pull * 0.035,
          -0.03 - reach * 0.07 + pull * 0.025,
        );
        graphicsSystem.mantleHands.rotation.x = -0.045 - reach * 0.055 + pull * 0.07;
        graphicsSystem.mantleHands.children.forEach((limb, i) => {
          const side = limb.userData.side || (i ? 1 : -1),
            stagger = vault ? (i ? -0.055 : 0.035) : 0,
            wave = Math.sin(Math.PI * graphicsSystem.THREE.MathUtils.clamp(traverseP + stagger, 0, 1));
          limb.position.x = side * (0.27 - 0.025 * reach);
          limb.position.y = -0.34 + 0.085 * reach - 0.035 * pull + (vault ? side * 0.012 * wave : 0);
          limb.position.z = -0.82 - 0.1 * reach + 0.055 * pull;
          limb.rotation.x = (vault ? side * 0.07 : 0) * wave;
          limb.rotation.z = side * (0.06 - 0.08 * reach);
        });
      }
    }
    presentMelee(now,actor);
    for (const flash of Object.values(graphicsSystem.weaponViews).map(v => v.flash))
      fadeFlash(flash, dt);
  }
  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  viewSystem.viewMotion = createMotion();
  Object.assign(viewSystem, { beginViewExchange, updateWeaponView, normalizeAngle });
}
