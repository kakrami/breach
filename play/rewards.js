import {
  KILLSTREAK_SPECS,
  KILLSTREAK_SELECTION_COUNT,
  normalizeKillstreak,
  normalizeKillstreakSelection,
} from '../game-config.js?v=3.0.0';
import { matchAllowsCombat } from '../gameplay-phase.js?v=3.0.0';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=3.0.0';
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
    return gearSystem.killstreakSelection.filter((kind) =>
      rewardsSystem.killstreakStatus.available.includes(kind),
    );
  }
  function selectReadyKillstreak(preferred = '') {
    const ready = readyKillstreakKinds(),
      wanted = normalizeKillstreak(preferred);
    if (wanted && ready.includes(wanted)) rewardsSystem.killstreakSelected = wanted;
    else if (!ready.includes(rewardsSystem.killstreakSelected))
      rewardsSystem.killstreakSelected = ready[0] || '';
    hudSystem.hudLastDraw = 0;
    return rewardsSystem.killstreakSelected;
  }
  function killstreakKeyboardKey(kind) {
    const i = gearSystem.killstreakSelection.indexOf(normalizeKillstreak(kind));
    return i >= 0 && i < KILLSTREAK_SELECTION_COUNT ? String(i + 3) : '';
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
    rewardsSystem.killstreakStatus = {
      streak: Math.max(0, Math.floor(Number(value.streak) || 0)),
      available: normalizedKillstreakList(value.available).filter((kind) => selected.has(kind)),
      earned: normalizedKillstreakList(value.earned, {
        unique: true,
      }).filter((kind) => selected.has(kind)),
    };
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
            ? 'D-PAD ↑ SELECT · → USE'
            : identitySystem.isTouch
              ? 'TAP STREAK TO USE'
              : `${spec.kills} KILL STREAK · ${key}`,
          1900,
          7,
        );
    }
    lobbySystem.renderLobbyKillstreakSetup();
    hudSystem.hudLastDraw = 0;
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
    hudSystem.hudLastDraw = 0;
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
    hudSystem.hudLastDraw = 0;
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
  function closeKillstreakTargeting({ recapture = false } = {}) {
    if (!rewardsSystem.killstreakTargeting) return;
    rewardsSystem.killstreakTargeting = null;
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    hudSystem.hudLastDraw = 0;
    if (recapture && devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.KEYBOARD_MOUSE)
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
    };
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
    hudSystem.hudLastDraw = 0;
    return true;
  }
  function confirmKillstreakTarget({ recapture = false } = {}) {
    if (!rewardsSystem.killstreakTargeting || !killstreakCanUse(rewardsSystem.killstreakTargeting.kind))
      return false;
    if (!rewardsSystem.killstreakTargeting.chosen) {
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
    closeKillstreakTargeting({
      recapture,
    });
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
  function killstreakTargetFromCanvas(x, y, { choose = true } = {}) {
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
    if (choose) rewardsSystem.killstreakTargeting.chosen = true;
    hudSystem.hudLastDraw = 0;
    return true;
  }
  function updateControllerKillstreakTarget(dt, pressed) {
    if (!rewardsSystem.killstreakTargeting) return false;
    const limit = minimapSystem.minimapWorldLimit(),
      speed = Math.max(18, limit * 1.2),
      moving =
        !rewardsSystem.killstreakTargeting.chosen &&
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
      if (rewardsSystem.killstreakTargeting.chosen) confirmKillstreakTarget();
      else {
        rewardsSystem.killstreakTargeting.chosen = true;
        feedbackSystem.showToast('TARGET LOCKED · A DEPLOY · B EDIT', {
          duration: 1100,
          key: 'streak-target',
        });
      }
    } else if (pressed[GAMEPAD_BUTTON.B]) {
      if (rewardsSystem.killstreakTargeting.chosen) {
        rewardsSystem.killstreakTargeting.chosen = false;
        feedbackSystem.showToast('TARGET UNLOCKED', {
          duration: 700,
          key: 'streak-target',
        });
      } else closeKillstreakTargeting();
    }
    hudSystem.hudLastDraw = 0;
    return true;
  }
  rewardsSystem.killstreakStatus = {
    streak: 0,
    available: [],
    earned: [],
  };
  Object.assign(rewardsSystem, {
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
