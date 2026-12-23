import {
  KILLSTREAK_SPECS,
  KILLSTREAK_SELECTION_COUNT,
  normalizeKillstreak,
  normalizeKillstreakSelection,
  displayedKillstreaks,
  DEVOURER_MAX_ERUPTIONS,
} from '../game-config.js?v=4.14.59';
import { matchAllowsCombat } from '../gameplay-phase.js?v=4.14.59';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.59';
export function installRewardsSystem({
  widgetsSystem,
  graphicsSystem,
  loadoutSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  lobbySystem,
  rewardsSystem,
  devicesSystem,
  minimapSystem,
  lifecycleSystem,
  touchSystem,
  equipmentSystem,
}) {
  rewardsSystem.killstreakSelected = '';
  rewardsSystem.killstreakTargeting = null;
  rewardsSystem.killstreakTargetRect = null;
  rewardsSystem.killstreakTargetConfirmRect = null;
  rewardsSystem.killstreakTargetCancelRect = null;
  rewardsSystem.killstreakControlUntil = 0;
  rewardsSystem.earthquakeControlUntil = 0;
  rewardsSystem.earthquakeControlSeed = 0;
  rewardsSystem.earthquakeControlStrength = 0;
  rewardsSystem.ufoLocalLift = 0;
  rewardsSystem.ufoLocalDeath = false;
  function normalizedKillstreakList(value, { unique = false } = {}) {
    const out = [];
    for (const raw of Array.isArray(value) ? value : []) {
      const id = normalizeKillstreak(raw);
      if (!id) continue;
      if (unique && out.includes(id)) continue;
      out.push(id);
      if (out.length >= 8) break;
    }
    return out;
  }
  function readyKillstreakKinds() {
    return displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available).filter((kind) =>
      rewardsSystem.killstreakStatus.available.includes(kind),
    );
  }
  function selectReadyKillstreak(preferred = '') {
    const ready = readyKillstreakKinds(),
      wanted = normalizeKillstreak(preferred);
    if (wanted && ready.includes(wanted)) rewardsSystem.killstreakSelected = wanted;
    else if (!ready.includes(rewardsSystem.killstreakSelected))
      rewardsSystem.killstreakSelected = ready[0] || '';
    hudSystem.invalidate();
    return rewardsSystem.killstreakSelected;
  }
  function killstreakKeyboardKey(kind) {
    const i = displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available).indexOf(normalizeKillstreak(kind));
    return i >= 0 && i < KILLSTREAK_SELECTION_COUNT + 1 ? String(i + 3) : '';
  }
  function applyKillstreakState(value = {}) {
    if (Array.isArray(value.selection)) {
      gearSystem.killstreakSelection = normalizeKillstreakSelection(value.selection);
      loadoutSystem.rememberKillstreakSelection(gearSystem.killstreakSelection);
      lobbySystem.lobbyKillstreakSyncPending = false;
      if (
        !lobbySystem.lobbyKillstreakDraft ||
        lobbySystem.lobbyKillstreakDraft.length === KILLSTREAK_SELECTION_COUNT
      )
        lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
    }
    const selected = new Set(gearSystem.killstreakSelection);
    const bonus = normalizeKillstreak(value.bonus);
    rewardsSystem.killstreakStatus = {
      bonus: bonus === 'resupply' ? '' : bonus,
      streak: Math.max(0, Math.floor(Number(value.streak) || 0)),
      available: normalizedKillstreakList(value.available).filter((kind) => selected.has(kind) || (kind === bonus && bonus !== 'resupply')),
      earned: normalizedKillstreakList(value.earned, {
        unique: true,
      }).filter((kind) => selected.has(kind)),
    };
    hudSystem.hudLayout=null;
    selectReadyKillstreak(rewardsSystem.killstreakSelected);
    for (const kind of normalizedKillstreakList(value.justEarned, {
      unique: true,
    }).filter((id) => selected.has(id))) {
      const spec = KILLSTREAK_SPECS[kind],
        key = killstreakKeyboardKey(kind);
      if (spec)
        scoresSystem.queueAnnouncer(
          `${spec.name} READY`,
          devicesSystem.controllerInputActive()
            ? '← / → SELECT · ↓ USE'
            : identitySystem.isTouch
              ? 'TAP STREAK TO USE'
              : `${spec.kills} KILL STREAK · ${key}`,
          1900,
          7,
        );
    }
    lobbySystem.renderLobbyKillstreakSetup();
    hudSystem.invalidate();
  }
  function resetKillstreakClientState({ clearRewards = true } = {}) {
    if (clearRewards)
      rewardsSystem.killstreakStatus = {
        streak: 0,
        available: [],
        earned: [],
      };
    else
      rewardsSystem.killstreakStatus = {
        ...rewardsSystem.killstreakStatus,
        streak: 0,
        earned: [],
      };
    rewardsSystem.killstreakSelected = '';
    rewardsSystem.killstreakTargeting = null;
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    rewardsSystem.killstreakControlUntil = 0;
    rewardsSystem.earthquakeControlUntil = 0;
    rewardsSystem.earthquakeControlSeed = 0;
    rewardsSystem.earthquakeControlStrength = 0;
    rewardsSystem.ufoLocalLift = 0;
    hudSystem.invalidate();
  }
  function cycleKillstreak(direction = 1) {
    const ready = readyKillstreakKinds();
    if (!ready.length) {
      feedbackSystem.showActionFeedback('NOT READY', 'streak');
      return false;
    }
    let index = ready.indexOf(rewardsSystem.killstreakSelected);
    if (index < 0) index = 0;
    else index = (index + (direction < 0 ? -1 : 1) + ready.length) % ready.length;
    rewardsSystem.killstreakSelected = ready[index];
    hudSystem.invalidate();
    return true;
  }
  function killstreakCanUse(kind) {
    const id = normalizeKillstreak(kind);
    return (
      !!id &&
      lifecycleSystem.shell.canPlay &&
      matchAllowsCombat(matchSystem.matchState) &&
      playerSystem.hp > 0 &&
      matchSystem.serverNow() >= rewardsSystem.killstreakControlUntil &&
      rewardsSystem.killstreakStatus.available.includes(id)
    );
  }
  let lastWormSteer=0;
  function finishDevourerControl(){
    if(!rewardsSystem.killstreakTargeting?.devourerId)return;
    rewardsSystem.killstreakTargeting=null;
    rewardsSystem.killstreakTargetRect=rewardsSystem.killstreakTargetConfirmRect=rewardsSystem.killstreakTargetCancelRect=null;
    movementSystem.keys.clear();
    hudSystem.invalidate();
    if(devicesSystem.mouseCaptureRequired?.())feedbackSystem.showToast('CLICK GAME TO RESUME',{duration:1500,key:'worm-resume'});
  }
  function receiveDevourer(m){
    if(m.phase==='end'){if(rewardsSystem.killstreakTargeting?.devourerId===m.id)finishDevourerControl();return;}
    if(playerSystem.hp<=0)return;
    let t=rewardsSystem.killstreakTargeting;
    if(t?.devourerId!==m.id){
      if(m.phase!=='start')return;
      t=rewardsSystem.killstreakTargeting={kind:'devourer',devourerId:m.id,quickDeploy:false,chosen:true,
        x:Number(m.targetX??m.x)||0,z:Number(m.targetZ??m.z)||0,eruptions:0,
        wx:Number(m.x)||0,wz:Number(m.z)||0,endsAt:m.endsAt,nextEruption:Number(m.startedAt)+1000};
      movementSystem.keys.clear();combatSystem.clearFireInput();hudSystem.invalidate();
    }
    if(m.phase==='move'||m.phase==='start'){t.wx=Number(m.x)||0;t.wz=Number(m.z)||0;}
    if(Number.isFinite(m.eruptions))t.eruptions=m.eruptions;
    if(Number.isFinite(m.nextEruption))t.nextEruption=m.nextEruption;
    if(m.endsAt)t.endsAt=m.endsAt;
    hudSystem.invalidate();
  }
  function steerDevourer(force=false){
    const t=rewardsSystem.killstreakTargeting;
    if(!t?.devourerId)return;
    const now=performance.now();
    if(!force&&now-lastWormSteer<120)return;
    lastWormSteer=now;connectionSystem.send({t:'devourerControl',id:t.devourerId,action:'steer',x:t.x,z:t.z});
  }
  function eruptDevourer(){
    const t=rewardsSystem.killstreakTargeting;
    if(!t?.devourerId||t.eruptions>=DEVOURER_MAX_ERUPTIONS||matchSystem.serverNow()<t.nextEruption)return false;
    connectionSystem.send({t:'devourerControl',id:t.devourerId,action:'erupt'});
    return true;
  }
  function closeKillstreakTargeting({ recapture = false } = {}) {
    if (!rewardsSystem.killstreakTargeting) return;
    if(rewardsSystem.killstreakTargeting.devourerId)
      connectionSystem.send({t:'devourerControl',id:rewardsSystem.killstreakTargeting.devourerId,action:'exit'});
    rewardsSystem.killstreakTargeting = null;
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    hudSystem.invalidate();
    if (recapture && devicesSystem.mouseCaptureRequired())
      void lifecycleSystem.shell.capturePointerFromGesture();
  }
  function openKillstreakTargeting(kind) {
    const id = normalizeKillstreak(kind),
      spec = KILLSTREAK_SPECS[id];
    if (!spec?.targeted || !killstreakCanUse(id)) return false;
    movementSystem.keys.clear();
    touchSystem.resetTouchInput();
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    movementSystem.cancelSprint();
    scoresSystem.scoreboardOpen = false;
    rewardsSystem.killstreakSelected = id;
    rewardsSystem.killstreakTargeting = {
      kind: id,
      x: movementSystem.position?.x || 0,
      z: movementSystem.position?.z || 0,
      chosen: false,
      quickDeploy: id === 'asteroids' || id==='devourer',
    };
    // Show a useful initial target along the player's current view. It is
    // always movable until A/Enter/Deploy; no lock-and-confirm step.
    if (rewardsSystem.killstreakTargeting.quickDeploy) {
      const limit = minimapSystem.minimapWorldLimit(),
        distance = Math.max(8, (Number(spec.targetRadius) || 20) * 0.75);
      rewardsSystem.killstreakTargeting.x = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.x - Math.sin(playerSystem.yaw || 0) * distance, -limit, limit);
      rewardsSystem.killstreakTargeting.z = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.z - Math.cos(playerSystem.yaw || 0) * distance, -limit, limit);
    }
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    if (
      (widgetsSystem.tree.pointerLockElement || widgetsSystem.tree.webkitPointerLockElement) ===
      widgetsSystem.canvas
    )
      (widgetsSystem.tree.exitPointerLock || widgetsSystem.tree.webkitExitPointerLock)?.call(
        widgetsSystem.tree,
      );
    hudSystem.invalidate();
    return true;
  }
  function confirmKillstreakTarget({ recapture = false } = {}) {
    if(rewardsSystem.killstreakTargeting?.devourerId)return eruptDevourer();
    if (!rewardsSystem.killstreakTargeting || !killstreakCanUse(rewardsSystem.killstreakTargeting.kind))
      return false;
    if (!rewardsSystem.killstreakTargeting.chosen && !rewardsSystem.killstreakTargeting.quickDeploy) {
      feedbackSystem.showToast('SELECT A TARGET FIRST', {
        duration: 900,
        key: 'streak-target',
      });
      return false;
    }
    const target = {
      ...rewardsSystem.killstreakTargeting,
    };
    connectionSystem.send({
      t: 'killstreak',
      kind: target.kind,
      x: target.x,
      z: target.z,
    });
    if(target.kind==='devourer'){
      rewardsSystem.killstreakTargeting=null;
      hudSystem.invalidate();
    }else closeKillstreakTargeting({recapture});
    return true;
  }
  function requestKillstreak(kind = rewardsSystem.killstreakSelected) {
    const id = normalizeKillstreak(kind);
    if (!killstreakCanUse(id)) {
      feedbackSystem.showActionFeedback('NOT READY', 'streak');
      return false;
    }
    rewardsSystem.killstreakSelected = id;
    if (KILLSTREAK_SPECS[id]?.targeted) return openKillstreakTargeting(id);
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    connectionSystem.send({
      t: 'killstreak',
      kind: id,
    });
    return true;
  }
  function killstreakTargetFromCanvas(x, y, { choose = true, recapture = false } = {}) {
    const r = rewardsSystem.killstreakTargetRect;
    if (!r || !touchSystem.pointInRect(x, y, r) || !rewardsSystem.killstreakTargeting) return false;
    const limit = minimapSystem.minimapWorldLimit();
    rewardsSystem.killstreakTargeting.x = graphicsSystem.THREE.MathUtils.clamp(
      (((x - r.x) / r.w) * 2 - 1) * limit,
      -limit,
      limit,
    );
    rewardsSystem.killstreakTargeting.z = graphicsSystem.THREE.MathUtils.clamp(
      (((y - r.y) / r.h) * 2 - 1) * limit,
      -limit,
      limit,
    );
    if(rewardsSystem.killstreakTargeting.devourerId){steerDevourer(choose);hudSystem.invalidate();return true;}
    if (choose) {
      rewardsSystem.killstreakTargeting.chosen = true;
      if (rewardsSystem.killstreakTargeting.quickDeploy)
        return confirmKillstreakTarget({ recapture });
    }
    hudSystem.invalidate();
    return true;
  }
  function updateControllerKillstreakTarget(dt, pressed) {
    if (!rewardsSystem.killstreakTargeting) return false;
    const t=rewardsSystem.killstreakTargeting;
    if(t.devourerId){
      const limit=minimapSystem.minimapWorldLimit(),speed=limit*.85;
      if(Math.abs(devicesSystem.gamepadFrame.moveX)>.08||Math.abs(devicesSystem.gamepadFrame.moveY)>.08){
        t.x=Math.max(-limit,Math.min(limit,t.x+devicesSystem.gamepadFrame.moveX*speed*dt));
        t.z=Math.max(-limit,Math.min(limit,t.z+devicesSystem.gamepadFrame.moveY*speed*dt));steerDevourer();
      }
      if(pressed[GAMEPAD_BUTTON.A])eruptDevourer();else if(pressed[GAMEPAD_BUTTON.B])closeKillstreakTargeting();
      hudSystem.invalidate();return true;
    }
    const limit = minimapSystem.minimapWorldLimit(),
      speed = Math.max(24, limit * (rewardsSystem.killstreakTargeting.quickDeploy ? 1.8 : 1.2)),
      moving =
        (rewardsSystem.killstreakTargeting.quickDeploy || !rewardsSystem.killstreakTargeting.chosen) &&
        (Math.abs(devicesSystem.gamepadFrame.moveX) > 0.08 ||
          Math.abs(devicesSystem.gamepadFrame.moveY) > 0.08);
    if (moving) {
      rewardsSystem.killstreakTargeting.x = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.x + devicesSystem.gamepadFrame.moveX * speed * dt,
        -limit,
        limit,
      );
      rewardsSystem.killstreakTargeting.z = graphicsSystem.THREE.MathUtils.clamp(
        rewardsSystem.killstreakTargeting.z + devicesSystem.gamepadFrame.moveY * speed * dt,
        -limit,
        limit,
      );
    }
    if (pressed[GAMEPAD_BUTTON.A]) {
      if (rewardsSystem.killstreakTargeting.quickDeploy || rewardsSystem.killstreakTargeting.chosen) confirmKillstreakTarget();
      else {
        rewardsSystem.killstreakTargeting.chosen = true;
        feedbackSystem.showToast('TARGET LOCKED · A DEPLOY · B EDIT', {
          duration: 1100,
          key: 'streak-target',
        });
      }
    } else if (pressed[GAMEPAD_BUTTON.B]) {
      if (!rewardsSystem.killstreakTargeting.quickDeploy && rewardsSystem.killstreakTargeting.chosen) {
        rewardsSystem.killstreakTargeting.chosen = false;
        feedbackSystem.showToast('TARGET UNLOCKED', {
          duration: 700,
          key: 'streak-target',
        });
      } else closeKillstreakTargeting();
    }
    hudSystem.invalidate();
    return true;
  }
  rewardsSystem.killstreakStatus = {
    streak: 0,
    available: [],
    earned: [],
  };
  Object.assign(rewardsSystem, {
    receiveDevourer,finishDevourerControl,steerDevourer,
    applyKillstreakState,
    resetKillstreakClientState,
    cycleKillstreak,
    closeKillstreakTargeting,
    confirmKillstreakTarget,
    requestKillstreak,
    killstreakTargetFromCanvas,
    updateControllerKillstreakTarget,
  });
}
