import { weaponFamily } from '../game-config.js?v=4.14.119';
import { TACTICAL_PULSES } from '../tactical-pulses.js?v=4.14.119';
import { traversalGrip, traversalPresentation } from '../traversal-presentation.js?v=4.14.119';
import { handTransfer } from '../carry.js?v=4.14.119';
import { createHands, createEquipmentToken } from '../operator.js?v=4.14.119';
export function installHandsSystem({
  replaysSystem,
  graphicsSystem,
  rulesSystem,
  infectionSystem,
  sessionSystem,
  playerSystem,
  opticsSystem,
  combatSystem,
  lifecycleSystem,
  modelsSystem,
  handsSystem,
}) {
  function initFirstPersonHandRig() {
    graphicsSystem.firstPersonHands = new graphicsSystem.THREE.Group();
    const left = createHands(graphicsSystem.THREE, -1),
      right = createHands(graphicsSystem.THREE, 1);
    graphicsSystem.fpLeftHand = left.glove;
    graphicsSystem.fpRightHand = right.glove;
    graphicsSystem.fpLeftForearm = left.arm;
    graphicsSystem.fpRightForearm = right.arm;
    graphicsSystem.fpEquipmentProp = createEquipmentToken(graphicsSystem.THREE);
    graphicsSystem.fpEquipmentProp.position.set(-0.012, 0.06, -0.066);
    graphicsSystem.fpEquipmentProp.visible = false;
    graphicsSystem.fpLeftHand.add(graphicsSystem.fpEquipmentProp);
    graphicsSystem.firstPersonHands.add(
      graphicsSystem.fpLeftForearm,
      graphicsSystem.fpRightForearm,
      graphicsSystem.fpLeftHand,
      graphicsSystem.fpRightHand,
    );
    graphicsSystem.camera.add(graphicsSystem.firstPersonHands);
    graphicsSystem.fpRigScratch = {
      angles: new graphicsSystem.THREE.Euler(),
      p0: new graphicsSystem.THREE.Vector3(),
      p1: new graphicsSystem.THREE.Vector3(),
      p2: new graphicsSystem.THREE.Vector3(),
      p3: new graphicsSystem.THREE.Vector3(),
      dir: new graphicsSystem.THREE.Vector3(),
      q0: new graphicsSystem.THREE.Quaternion(),
      q1: new graphicsSystem.THREE.Quaternion(),
      q2: new graphicsSystem.THREE.Quaternion(),
      camQ: new graphicsSystem.THREE.Quaternion(),
      camInvQ: new graphicsSystem.THREE.Quaternion(),
      camInvMatrix: new graphicsSystem.THREE.Matrix4(),
      unitY: new graphicsSystem.THREE.Vector3(0, 1, 0),
    };
  }
  function anchorPoseInCamera(anchor, outPos, outQuat) {
    if (!anchor || !graphicsSystem.camera || !graphicsSystem.fpRigScratch) return false;
    anchor.updateWorldMatrix(true, false);
    outPos.setFromMatrixPosition(anchor.matrixWorld).applyMatrix4(graphicsSystem.fpRigScratch.camInvMatrix);
    anchor.getWorldQuaternion(outQuat);
    outQuat.premultiply(graphicsSystem.fpRigScratch.camInvQ);
    return true;
  }
  function updateForearmMesh(mesh, side, wrist) {
    if (!mesh || !wrist || !graphicsSystem.fpRigScratch) return;
    const elbow = graphicsSystem.fpRigScratch.p3.set(side * 0.33, -0.43, -0.2),
      dir = graphicsSystem.fpRigScratch.dir.copy(wrist).sub(elbow),
      length = Math.max(0.08, dir.length());
    dir.normalize();
    mesh.position.copy(elbow).add(wrist).multiplyScalar(0.5);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(graphicsSystem.fpRigScratch.unitY, dir);
  }
  function updateFirstPersonHandRig(now, reloading, reloadP, traversalViewActive, shown, equipment, traversal = null) {
    if (!graphicsSystem.firstPersonHands || !graphicsSystem.fpRigScratch) return;
    const uniform = rulesSystem.remoteUniformMeta(
      replaysSystem.replayPlayback?.actor?.team || sessionSystem.myTeam,
    );
    if (graphicsSystem.firstPersonHands.userData.pattern !== uniform.pattern) {
      graphicsSystem.firstPersonHands.userData.pattern = uniform.pattern;
      graphicsSystem.fpLeftForearm.material.color.set(uniform.light);
      graphicsSystem.fpRightForearm.material.color.set(uniform.light);
    }
    const scopedHidden = opticsSystem.weaponHiddenForScope(shown),
      alive =
        !!lifecycleSystem.shell.inMatch &&
        (replaysSystem.replayPlayback
          ? Number(replaysSystem.replayPlayback.actor?.hp) > 0 && !replaysSystem.replayPlayback.actor?.zombie
          : playerSystem.hp > 0 && !infectionSystem.localInfected) &&
        (!traversalViewActive || !!traversal) &&
        (!scopedHidden || !!traversal);
    graphicsSystem.firstPersonHands.visible = alive;
    for (const mesh of [graphicsSystem.fpLeftHand, graphicsSystem.fpRightHand, graphicsSystem.fpLeftForearm, graphicsSystem.fpRightForearm]) if(mesh) mesh.visible=true;
    if (!alive) {
      if (graphicsSystem.fpEquipmentProp) graphicsSystem.fpEquipmentProp.visible = false;
      return;
    }
    let leftAnchor = null,
      rightAnchor = null,
      reloadLeft = null,
      reloadRight = null;
    if (shown === 'akimbo1887') {
      leftAnchor = graphicsSystem.akimboLeftGroup?.userData.fpLeftGrip || null;
      rightAnchor = graphicsSystem.akimboRightGroup?.userData.fpRightGrip || null;
      reloadLeft = graphicsSystem.akimboLeftGroup?.userData.fpReloadLeft || null;
      reloadRight = graphicsSystem.akimboRightGroup?.userData.fpReloadRight || null;
    } else {
      const group = modelsSystem.activeFirstPersonWeaponGroup(shown);
      leftAnchor = group?.userData.fpLeftGrip || null;
      rightAnchor = group?.userData.fpRightGrip || null;
      reloadLeft = group?.userData.fpReloadLeft || null;
      reloadRight = group?.userData.fpReloadRight || null;
    }
    if (!leftAnchor || !rightAnchor) {
      graphicsSystem.firstPersonHands.visible = false;
      return;
    }
    graphicsSystem.camera.getWorldQuaternion(graphicsSystem.fpRigScratch.camQ);
    graphicsSystem.fpRigScratch.camInvQ.copy(graphicsSystem.fpRigScratch.camQ).invert();
    graphicsSystem.fpRigScratch.camInvMatrix.copy(graphicsSystem.camera.matrixWorld).invert();
    const lp = graphicsSystem.fpRigScratch.p0,
      lq = graphicsSystem.fpRigScratch.q0,
      rp = graphicsSystem.fpRigScratch.p1,
      rq = graphicsSystem.fpRigScratch.q1,
      targetP = graphicsSystem.fpRigScratch.p2,
      targetQ = graphicsSystem.fpRigScratch.q2;
    anchorPoseInCamera(leftAnchor, lp, lq);
    anchorPoseInCamera(rightAnchor, rp, rq);
    if (traversal) {
      const { plan, progress } = traversal;
      const blend = traversalPresentation(plan,progress).reach;
      traversalGrip(graphicsSystem.THREE, graphicsSystem.camera, plan, progress, -1, targetP, targetQ);
      lp.lerp(targetP,blend);
      lq.slerp(targetQ,blend);
      traversalGrip(graphicsSystem.THREE, graphicsSystem.camera, plan, progress, 1, targetP, targetQ);
      rp.lerp(targetP,blend);
      rq.slerp(targetQ,blend);
    }
    if (!traversal && reloading && reloadLeft) {
      const w = handTransfer(shown, reloadP, -1);
      if (w > 0 && anchorPoseInCamera(reloadLeft, targetP, targetQ)) {
        lp.lerp(targetP, w);
        lp.x -= 0.044 * 4 * w * (1 - w);
        lp.y -= 0.028 * 4 * w * (1 - w);
        lq.slerp(targetQ, w);
      }
    }
    if (!traversal && reloading && reloadRight && weaponFamily(shown) !== 'battleRifle') {
      const w = handTransfer(
        shown,
        reloadP,
        1,
        (replaysSystem.replayPlayback ? replaysSystem.replayPlayback.actor?.ammoCount : playerSystem.ammo[shown]) === 0,
      );
      if (w > 0 && anchorPoseInCamera(reloadRight, targetP, targetQ)) {
        rp.lerp(targetP, w);
        rp.x += 0.034 * 4 * w * (1 - w);
        rq.slerp(targetQ, w);
      }
    }
    if (!traversal && weaponFamily(shown) === 'battleRifle' && reloadRight) {
      const cycle = graphicsSystem.weaponViews[shown]?.cycle || {
        hand: 0,
      };
      if (cycle.hand > 0 && anchorPoseInCamera(reloadRight, targetP, targetQ)) {
        rp.lerp(targetP, cycle.hand);
        rq.slerp(targetQ, cycle.hand);
      }
    }
    if (equipment) {
      const { weight: w, x, y, z, rx, ry, rz } = equipment,
        arc = 4 * w * (1 - w);
      lp.lerp(targetP.set(x, y, z), w);
      lp.x -= 0.085 * arc;
      lp.y -= 0.068 * arc;
      lq.slerp(targetQ.setFromEuler(graphicsSystem.fpRigScratch.angles.set(rx, ry, rz)), w);
    }
    graphicsSystem.fpLeftHand.position.copy(lp);
    graphicsSystem.fpLeftHand.quaternion.copy(lq);
    graphicsSystem.fpRightHand.position.copy(rp);
    graphicsSystem.fpRightHand.quaternion.copy(rq);
    updateForearmMesh(graphicsSystem.fpLeftForearm, -1, lp);
    updateForearmMesh(graphicsSystem.fpRightForearm, 1, rp);
    if (graphicsSystem.fpEquipmentProp) {
      const show =
        !!equipment &&
        equipment.weight > 0.15 &&
        combatSystem.combatAction.phase !== combatSystem.COMBAT_ACTION.WEAPON_RECOVER;
      graphicsSystem.fpEquipmentProp.visible = show;
      const kind = combatSystem.combatAction.kind || '';
      graphicsSystem.fpEquipmentProp.material.color.set(
        TACTICAL_PULSES[kind]?.color ?? (kind === 'frag' ? 0xaac591 : kind === 'sticky' ? 0xedb396 : kind === 'smoke' ? 0x9ac3d9 : 0xffeac0),
      );
      const baseScale = kind === 'flash' ? 0.64 : kind === 'sticky' ? 0.68 : kind === 'smoke' ? 0.84 : 0.8;
      const size = baseScale * playerSystem.smoothstep01(((equipment?.weight || 0) - 0.15) / 0.55);
      graphicsSystem.fpEquipmentProp.scale.set(
        size,
        size * (kind === 'flash' ? 1.28 : kind === 'sticky' ? 1.1 : 1),
        size,
      );
    }
  }
  function presentMeleeHand(model, kind) {
    if (!graphicsSystem.firstPersonHands || !graphicsSystem.fpRigScratch) return;
    const { fpLeftHand, fpLeftForearm, fpRightHand, fpRightForearm } = graphicsSystem;
    graphicsSystem.firstPersonHands.visible = true;
    fpLeftHand.visible = fpLeftForearm.visible = false;
    // The boxing glove replaces the usual hand mesh. Other props sit in its grip.
    fpRightHand.visible = kind !== 'glove';
    fpRightForearm.visible = true;
    if(graphicsSystem.fpEquipmentProp)graphicsSystem.fpEquipmentProp.visible=false;
    const gripY = kind === 'sword' ? -.40 : kind === 'commando' ? -.20 : -.38;
    const grip = graphicsSystem.fpRigScratch.p0.set(0,gripY*model.scale.y,0)
      .applyQuaternion(model.quaternion).add(model.position);
    fpRightHand.position.copy(grip);
    fpRightHand.quaternion.copy(model.quaternion);
    updateForearmMesh(fpRightForearm,1,grip);
  }
  Object.assign(handsSystem, { initFirstPersonHandRig, updateFirstPersonHandRig, presentMeleeHand });
}
