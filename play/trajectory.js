import { modGravity, TACTICAL_GRAVITY, equipmentCollisionRadius } from '../game-config.js?v=4.14.106';
import { createProjectileCollisionGrid } from '../collision-grid.js?v=4.14.106';
export function installTrajectorySystem({
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  playerSystem,
  movementSystem,
  combatSystem,
  trajectorySystem,
  equipmentSystem,
}) {
  let TRAJECTORY_UPDATE_MS, TRAJECTORY_RENDER_STEP;
  trajectorySystem.trajectoryRibbon = null;
  trajectorySystem.trajectoryCenters = null;
  trajectorySystem.trajectoryVertices = null;
  trajectorySystem.trajectoryMarker = null;
  trajectorySystem.trajectoryLandingRing = null;
  trajectorySystem.trajectoryLandingDot = null;
  trajectorySystem.trajectoryScratch = null;
  trajectorySystem.trajectoryLastUpdate = 0;
  trajectorySystem.TRAJECTORY_MAX_POINTS = 56;
  TRAJECTORY_UPDATE_MS = 33;
  TRAJECTORY_RENDER_STEP = 0.04;
  trajectorySystem.mapObstacles = [];
  function hideTrajectory() {
    if (trajectorySystem.trajectoryRibbon) {
      trajectorySystem.trajectoryRibbon.visible = false;
      trajectorySystem.trajectoryRibbon.geometry.setDrawRange(0, 0);
    }
    if (trajectorySystem.trajectoryMarker) trajectorySystem.trajectoryMarker.visible = false;
    if (trajectorySystem.trajectoryLandingRing) trajectorySystem.trajectoryLandingRing.visible = false;
    if (trajectorySystem.trajectoryLandingDot) trajectorySystem.trajectoryLandingDot.visible = false;
    equipmentSystem.resetTrajectoryPose();
  }
  function trajectoryTerrainFirstT(ax, ay, az, bx, by, bz, startClearance, endClearance, radius = 0) {
    if (startClearance <= 0) return 0;
    if (endClearance > 0) return null;
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 5; i++) {
      const t = (lo + hi) / 2,
        x = ax + (bx - ax) * t,
        y = ay + (by - ay) * t,
        z = az + (bz - az) * t;
      if (y <= mapsSystem.terrainHeight(x, z) + 0.08 + Math.max(0, Number(radius) || 0)) hi = t;
      else lo = t;
    }
    return hi;
  }
  function trajectorySegmentHit(ax, ay, az, bx, by, bz, startClearance, endClearance, radius = 0) {
    const obstacleT = trajectorySystem.trajectoryCollision.firstHitT(ax, ay, az, bx, by, bz, radius);
    const terrainT = trajectoryTerrainFirstT(ax, ay, az, bx, by, bz, startClearance, endClearance, radius);
    if (obstacleT == null && terrainT == null) return null;
    const terrainFirst = terrainT != null && (obstacleT == null || terrainT <= obstacleT),
      t = terrainFirst ? terrainT : obstacleT;
    const x = ax + (bx - ax) * t,
      z = az + (bz - az) * t;
    let y = ay + (by - ay) * t;
    if (terrainFirst) y = Math.max(y, mapsSystem.terrainHeight(x, z) + 0.09);
    return {
      x,
      y,
      z,
    };
  }
  function updateTrajectoryRibbon(count) {
    if (!trajectorySystem.trajectoryRibbon || count < 2) return;
    const { cameraRight, point, prev, next, tangent, view, side } = trajectorySystem.trajectoryScratch;
    cameraRight.set(1, 0, 0).applyQuaternion(graphicsSystem.camera.quaternion);
    for (let i = 0; i < count; i++) {
      const c = i * 3;
      point.set(
        trajectorySystem.trajectoryCenters[c],
        trajectorySystem.trajectoryCenters[c + 1],
        trajectorySystem.trajectoryCenters[c + 2],
      );
      const pi = Math.max(0, i - 1) * 3,
        ni = Math.min(count - 1, i + 1) * 3;
      prev.set(
        trajectorySystem.trajectoryCenters[pi],
        trajectorySystem.trajectoryCenters[pi + 1],
        trajectorySystem.trajectoryCenters[pi + 2],
      );
      next.set(
        trajectorySystem.trajectoryCenters[ni],
        trajectorySystem.trajectoryCenters[ni + 1],
        trajectorySystem.trajectoryCenters[ni + 2],
      );
      tangent.copy(next).sub(prev).normalize();
      view.copy(graphicsSystem.camera.position).sub(point).normalize();
      side.crossVectors(tangent, view);
      if (side.lengthSq() < 1e-5) side.copy(cameraRight);
      else side.normalize();
      const progress = i / (count - 1),
        halfWidth = graphicsSystem.THREE.MathUtils.lerp(0.014, 0.009, Math.pow(progress, 0.82)),
        v = i * 6;
      trajectorySystem.trajectoryVertices[v] = point.x + side.x * halfWidth;
      trajectorySystem.trajectoryVertices[v + 1] = point.y + side.y * halfWidth;
      trajectorySystem.trajectoryVertices[v + 2] = point.z + side.z * halfWidth;
      trajectorySystem.trajectoryVertices[v + 3] = point.x - side.x * halfWidth;
      trajectorySystem.trajectoryVertices[v + 4] = point.y - side.y * halfWidth;
      trajectorySystem.trajectoryVertices[v + 5] = point.z - side.z * halfWidth;
    }
    const attr = trajectorySystem.trajectoryRibbon.geometry.getAttribute('position');
    attr.needsUpdate = true;
    trajectorySystem.trajectoryRibbon.geometry.setDrawRange(0, (count - 1) * 6);
    trajectorySystem.trajectoryRibbon.visible = true;
  }
  function trajectoryPoseChanged(playerHeight) {
    const changed =
      !Number.isFinite(trajectorySystem.trajectoryLastX) ||
      Math.abs(movementSystem.position.x - trajectorySystem.trajectoryLastX) > 0.012 ||
      Math.abs(movementSystem.position.y - trajectorySystem.trajectoryLastY) > 0.012 ||
      Math.abs(movementSystem.position.z - trajectorySystem.trajectoryLastZ) > 0.012 ||
      Math.abs(playerSystem.yaw - trajectorySystem.trajectoryLastYaw) > 0.0012 ||
      Math.abs(playerSystem.pitch - trajectorySystem.trajectoryLastPitch) > 0.0012 ||
      Math.abs(playerHeight - trajectorySystem.trajectoryLastHeight) > 0.001;
    if (changed) {
      trajectorySystem.trajectoryLastX = movementSystem.position.x;
      trajectorySystem.trajectoryLastY = movementSystem.position.y;
      trajectorySystem.trajectoryLastZ = movementSystem.position.z;
      trajectorySystem.trajectoryLastYaw = playerSystem.yaw;
      trajectorySystem.trajectoryLastPitch = playerSystem.pitch;
      trajectorySystem.trajectoryLastHeight = playerHeight;
    }
    return changed;
  }
  function updateEquipmentTrajectory() {
    if (
      combatSystem.combatAction.phase !== combatSystem.COMBAT_ACTION.EQUIPMENT_AIM ||
      !combatSystem.combatAction.kind ||
      !trajectorySystem.trajectoryRibbon ||
      !movementSystem.position ||
      !trajectorySystem.trajectoryCenters ||
      !trajectorySystem.trajectoryVertices
    )
      return;
    const now = performance.now();
    if (now - trajectorySystem.trajectoryLastUpdate < TRAJECTORY_UPDATE_MS) return;
    const playerHeight = playerSystem.currentPlayerHeight();
    if (!trajectoryPoseChanged(playerHeight)) return;
    trajectorySystem.trajectoryLastUpdate = now;
    const v = equipmentSystem.trajectoryVelocity(),
      maxT = 2.12,
      radius = equipmentCollisionRadius(combatSystem.combatAction.kind),
      startX = movementSystem.position.x + v.fx * 0.82,
      startY = movementSystem.position.y + playerHeight - 0.22,
      startZ = movementSystem.position.z + v.fz * 0.82;
    let count = 0,
      lastX = startX,
      lastY = startY,
      lastZ = startZ,
      impact = null,
      lastClearance = startY - (mapsSystem.terrainHeight(startX, startZ) + 0.08 + radius);
    for (let t = 0; t <= maxT && count < trajectorySystem.TRAJECTORY_MAX_POINTS; t += TRAJECTORY_RENDER_STEP) {
      const x = startX + v.vx * t,
        y = startY + v.vy * t - 0.5 * modGravity(TACTICAL_GRAVITY, rulesSystem.worldSettings) * t * t,
        z = startZ + v.vz * t,
        i = count * 3;
      trajectorySystem.trajectoryCenters[i] = x;
      trajectorySystem.trajectoryCenters[i + 1] = y;
      trajectorySystem.trajectoryCenters[i + 2] = z;
      count++;
      if (count > 1) {
        const clearance = y - (mapsSystem.terrainHeight(x, z) + 0.08 + radius);
        impact = trajectorySegmentHit(lastX, lastY, lastZ, x, y, z, lastClearance, clearance, radius);
        if (impact) {
          trajectorySystem.trajectoryCenters[i] = impact.x;
          trajectorySystem.trajectoryCenters[i + 1] = impact.y;
          trajectorySystem.trajectoryCenters[i + 2] = impact.z;
          break;
        }
        lastClearance = clearance;
      }
      lastX = x;
      lastY = y;
      lastZ = z;
    }
    if (count < 2) return;
    updateTrajectoryRibbon(count);
    const end = (count - 1) * 3,
      endX = trajectorySystem.trajectoryCenters[end],
      endY = trajectorySystem.trajectoryCenters[end + 1],
      endZ = trajectorySystem.trajectoryCenters[end + 2];
    trajectorySystem.trajectoryMarker.visible = false;
    trajectorySystem.trajectoryMarker.position.set(endX, endY, endZ);
    trajectorySystem.trajectoryMarker.material.opacity = impact ? 0.96 : 0.74;
    const markerScale = graphicsSystem.THREE.MathUtils.clamp(
      graphicsSystem.camera.position.distanceTo(trajectorySystem.trajectoryMarker.position) * 0.045,
      0.75,
      1.8,
    );
    trajectorySystem.trajectoryMarker.scale.setScalar(markerScale);
    if (trajectorySystem.trajectoryLandingRing) {
      trajectorySystem.trajectoryLandingRing.visible = !!impact;
      trajectorySystem.trajectoryLandingRing.position.set(endX, endY, endZ);
      trajectorySystem.trajectoryLandingRing.quaternion.copy(graphicsSystem.camera.quaternion);
      trajectorySystem.trajectoryLandingRing.scale.setScalar(markerScale);
      trajectorySystem.trajectoryLandingRing.material.opacity = impact ? 0.94 : 0.72;
    }
    if (trajectorySystem.trajectoryLandingDot) {
      trajectorySystem.trajectoryLandingDot.visible = false;
      trajectorySystem.trajectoryLandingDot.position.set(endX, endY, endZ);
      trajectorySystem.trajectoryLandingDot.quaternion.copy(graphicsSystem.camera.quaternion);
      trajectorySystem.trajectoryLandingDot.scale.setScalar(markerScale);
      trajectorySystem.trajectoryLandingDot.material.opacity = impact ? 0.68 : 0.48;
    }
  }
  trajectorySystem.trajectoryLastX = NaN;
  trajectorySystem.trajectoryLastY = NaN;
  trajectorySystem.trajectoryLastZ = NaN;
  trajectorySystem.trajectoryLastYaw = NaN;
  trajectorySystem.trajectoryLastPitch = NaN;
  trajectorySystem.trajectoryLastHeight = NaN;
  trajectorySystem.trajectoryCollision = createProjectileCollisionGrid({
    staticBoxes: mapsSystem.STATIC_BOXES,
    staticColliders: mapsSystem.STATIC_PROJECTILE_COLLIDERS,
    pyramids: mapsSystem.PYRAMIDS,
    naturalObstacles: mapsSystem.NATURAL_OBSTACLES,
    buildingParts: mapsSystem.BUILDING_PARTS,
    terrainHeight: mapsSystem.terrainHeight,
    naturalGroundBase: mapsSystem.naturalGroundBase,
    cellSize: 8,
    cellHeight: 3,
  });
  Object.assign(trajectorySystem, { hideTrajectory, trajectorySegmentHit, updateEquipmentTrajectory });
}
