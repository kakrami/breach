import { weaponFamily } from '../game-config.js?v=4.14.105';
import { touchLookRadiansPerPixel } from './look-sensitivity.js?v=4.14.105';
import { dragAim } from '../touch-layout.js?v=4.14.105';
import { dragStick } from './stick.js?v=4.14.105';
import { touchStick } from '../game-feel.js?v=4.14.105';
import { displayedKillstreaks } from '../game-config.js?v=4.14.105';
import { MATCH_STATUS, matchAllowsMovement, matchAllowsCombat } from '../gameplay-phase.js?v=4.14.105';
export function installTouchSystem({
  loopSystem,
  replaysSystem,
  widgetsSystem,
  builderSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  settingsSystem,
  hudSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  scoresSystem,
  combatSystem,
  soundSystem,
  diagnosticsSystem,
  rewardsSystem,
  rewardEffectsSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  lifecycleSystem,
  overlaysSystem,
  controllerSystem,
  touchSystem,
  navigationSystem,
  equipmentSystem,
}) {
  function getViewSize() {
    const v = lifecycleSystem.shell.viewport;
    return {
      w: v.w,
      h: v.h,
    };
  }
  async function resumeFromGesture() {
    soundSystem.ensureAudio();
    if (!lifecycleSystem.shell.inMatch) return;
    if (!(await lifecycleSystem.shell.resumeFromGesture())) return;
    resetTouchInput();
    loopSystem.resetClock();
  }
  function phaseMenuVisible() {
    return (
      matchSystem.matchState.status !== MATCH_STATUS.ENDED &&
      !(rulesSystem.currentGameMode() === 'infection' && matchSystem.matchState.infectionPhase === 'roundEnd')
    );
  }
  function onCanvasPointerDown(e) {
    if (devicesSystem.consoleControllerOwned() && e.pointerType === 'mouse') return;
    if (overlaysSystem.matchCanvasPointerDown(e)) return;
    if (replaysSystem.replayPresentation?.()) {
      e.preventDefault();
      return;
    }
    const directTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (!lifecycleSystem.playerMovementActive()) {
      // Waiting screens expose just these two controls. Never pass a waiting
      // gesture through to movement when the round starts under a held finger.
      if (
        !directTouch ||
        !lifecycleSystem.shell.canPlay ||
        !phaseMenuVisible() ||
        scoresSystem.scoreboardOpen ||
        chatSystem.chatOpen ||
        replaysSystem.replayPending?.kind === 'final'
      )
        return;
      const p = canvasPoint(e),
        layout = hudSystem.hudLayout || hudSystem.computeHudLayout();
      const target = pointInRect(p.x, p.y, layout.team)
        ? layout.team
        : pointInRect(p.x, p.y, layout.menu)
          ? layout.menu
          : null;
      if (
        target &&
        devicesSystem.gameplayPointers.begin(e, {
          capture: true,
        })
      ) {
        e.preventDefault();
        armCanvasAction(
          e,
          target,
          target === layout.team ? scoresSystem.toggleScoreboard : navigationSystem.openPause,
        );
      }
      return;
    }
    if (directTouch) {
      devicesSystem.activateTouchInputMode();
      devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.TOUCH, {
        quiet: true,
      });
    } else
      devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.KEYBOARD_MOUSE, {
        quiet: true,
      });
    const p = canvasPoint(e);
    if (infectionSystem.infectionSupplyRect && pointInRect(p.x, p.y, infectionSystem.infectionSupplyRect)) {
      e.preventDefault();
      infectionSystem.openInfectionSupply();
      return;
    }
    if (infectionSystem.infectionPingRect && pointInRect(p.x, p.y, infectionSystem.infectionPingRect)) {
      e.preventDefault();
      infectionSystem.infectionAction('ping');
      return;
    }
    if (infectionSystem.infectionBuildRect && pointInRect(p.x, p.y, infectionSystem.infectionBuildRect)) {
      e.preventDefault();
      infectionSystem.infectionAction('build');
      return;
    }
    const gesture = devicesSystem.gameplayPointers.begin(e, {
      capture:
        directTouch ||
        !!rewardsSystem.killstreakTargeting ||
        chatSystem.chatOpen ||
        scoresSystem.scoreboardOpen,
    });
    if (!gesture) return;
    if(directTouch && rewardEffectsSystem?.nearbySupply?.() && pointInRect(p.x,p.y,rewardsSystem.supplyClaimRect)){
      e.preventDefault();devicesSystem.touchRoles.set(e.pointerId,'supply-claim');return;
    }
    if (builderSystem.builderSession) {
      if (!directTouch) {
        if (devicesSystem.mouseCaptureRequired() && !lifecycleSystem.playerPointerLocked()) {
          void lifecycleSystem.shell.capturePointerFromGesture();
        } else if (e.button === 0) builderSystem.builderSession.editor.primary();
        return;
      }
      e.preventDefault();
      const layout = hudSystem.hudLayout || hudSystem.computeHudLayout();
      if (
        builderSystem.builderSession.editor.state.phase === 'test' &&
        pointInCircle(p.x, p.y, layout.jump)
      ) {
        devicesSystem.touchRoles.set(e.pointerId, 'jump');
        devicesSystem.touchVisual.jumpUntil = performance.now() + 150;
        movementSystem.tryJump();
        return;
      }
      if (
        builderSystem.builderSession.editor.state.phase === 'test' &&
        pointInCircle(p.x, p.y, layout.crouch)
      ) {
        devicesSystem.touchRoles.set(e.pointerId, 'crouch');
        movementSystem.toggleCrouch();
        return;
      }
      if (!devicesSystem.touchRoleActive('joy') && joystickSpawnAllowed(p, layout)) {
        devicesSystem.joy.centerX = p.x;
        devicesSystem.joy.centerY = p.y;
        devicesSystem.touchRoles.set(e.pointerId, 'joy');
        updateJoy(p.x, p.y, {
          x: p.x,
          y: p.y,
          r: layout.joy.r,
        });
        return;
      }
      if (
        p.x > hudSystem.viewW * tuningSystem.MOBILE_MOVE_ZONE_RATIO &&
        !devicesSystem.touchRoleActive('look')
      ) {
        devicesSystem.touchRoles.set(e.pointerId, 'look');
        devicesSystem.look.x = p.x;
        devicesSystem.look.y = p.y;
      }
      return;
    }
    if (rewardsSystem.killstreakTargeting) {
      e.preventDefault();
      const recapture = !directTouch && e.pointerType === 'mouse';
      if (pointInRect(p.x, p.y, rewardsSystem.killstreakTargetConfirmRect)) {
        armCanvasAction(e, rewardsSystem.killstreakTargetConfirmRect, () =>
          rewardsSystem.confirmKillstreakTarget({
            recapture,
          }),
        );
        return;
      }
      if (pointInRect(p.x, p.y, rewardsSystem.killstreakTargetCancelRect)) {
        armCanvasAction(e, rewardsSystem.killstreakTargetCancelRect, () =>
          rewardsSystem.closeKillstreakTargeting({
            recapture,
          }),
        );
        return;
      }
      if(rewardsSystem.killstreakTargeting.devourerId||rewardsSystem.killstreakTargeting.pendingWorm){
        const L=hudSystem.hudLayout||hudSystem.computeHudLayout();
        if(directTouch){
          if(pointInCircle(p.x,p.y,L.leftFire)||pointInCircle(p.x,p.y,L.fire)){
            const left=pointInCircle(p.x,p.y,L.leftFire);
            devicesSystem.touchVisual[left?'leftFireUntil':'fireUntil']=performance.now()+150;
            rewardsSystem.attackDevourer();hudSystem.invalidate();
            devicesSystem.touchRoles.set(e.pointerId,'worm-fire');
            if(!left&&settingsSystem.playerSettings.dragFire!==false)gesture.aim={...p};
            return;
          }
          beginMoveOrLook(e,p,L,true);
        }else if(e.button===0&&!lifecycleSystem.playerPointerLocked()){
          void lifecycleSystem.shell.capturePointerFromGesture();
        }
        return;
      }
      armCanvasAction(e, rewardsSystem.killstreakTargetRect, (point) =>
        rewardsSystem.killstreakTargetFromCanvas(point.x, point.y, {
          choose: true,
          recapture,
        }),
      );
      return;
    }
    if (chatSystem.chatOpen) {
      const layout = hudSystem.hudLayout || hudSystem.computeHudLayout();
      if (pointInRect(p.x, p.y, layout.chat)) {
        e.preventDefault();
        armCanvasAction(
          e,
          layout.chat,
          () =>
            void chatSystem.dismissChat({
              restorePointer: false,
            }),
        );
        return;
      }
      if (chatSystem.chatPanel?.maxScroll > 0 && pointInRect(p.x, p.y, layout.chatFeed)) {
        e.preventDefault();
        chatSystem.chatDrag = {
          startY: p.y,
          startScroll: chatSystem.chatScroll,
          rowH: chatSystem.chatPanel.rowH,
        };
        devicesSystem.touchRoles.set(e.pointerId, 'chat-scroll');
      }
      return;
    }
    if (scoresSystem.scoreboardOpen) {
      const panel = scoresSystem.scoreboardPanel;
      if (panel?.close && pointInRect(p.x, p.y, panel.close)) {
        armCanvasAction(e, panel.close, () => {
          scoresSystem.scoreboardOpen = false;
        });
        return;
      }
      return;
    }
    soundSystem.ensureAudio();
    if (
      !directTouch &&
      (widgetsSystem.tree.pointerLockElement || widgetsSystem.tree.webkitPointerLockElement) !==
        widgetsSystem.canvas
    ) {
      void lifecycleSystem.shell.capturePointerFromGesture();
      return;
    }
    if (directTouch) {
      e.preventDefault();
      const layout = hudSystem.hudLayout || hudSystem.computeHudLayout();
      const activeRound = matchAllowsMovement(matchSystem.matchState),
        liveHud = activeRound && playerSystem.hp > 0;
      // Any canvas control that changes surfaces is armed on press and
      // committed on pointerup. This keeps one physical gesture on one UI
      // surface and prevents the release/click from falling through into a
      // control that did not exist when the press began.
      if (liveHud && pointInRect(p.x, p.y, layout.chat)) {
        armCanvasAction(e, layout.chat, chatSystem.openChat);
        return;
      }
      if (
        activeRound &&
        playerSystem.hp <= 0 &&
        layout.deathLoadout &&
        pointInRect(p.x, p.y, layout.deathLoadout)
      ) {
        armCanvasAction(e, layout.deathLoadout, loadoutSystem.openMatchLoadout);
        return;
      }
      if (pointInRect(p.x, p.y, layout.team)) {
        armCanvasAction(e, layout.team, scoresSystem.toggleScoreboard);
        return;
      }
      if (matchSystem.matchState.status !== MATCH_STATUS.ENDED && pointInRect(p.x, p.y, layout.menu)) {
        armCanvasAction(e, layout.menu, navigationSystem.openPause);
        return;
      }
      if (!liveHud) return;
      const slots=displayedKillstreaks(gearSystem.killstreakSelection,rewardsSystem.killstreakStatus.bonus,rewardsSystem.killstreakStatus.available).length>3?[...layout.streak.slots,{x:layout.streak.x+layout.streak.w-44,y:layout.streak.y-44,w:44,h:44}]:layout.streak.slots;
      const streakSlot =
        rulesSystem.currentGameMode() !== 'infection' && hudSystem.combatOverviewVisible()
          ? slots.findIndex((slot) => pointInRect(p.x, p.y, slot))
          : -1;
      if (streakSlot >= 0) {
        const kind = displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available)[streakSlot];
        armCanvasAction(e, slots[streakSlot], () => rewardsSystem.requestKillstreak(kind));
        return;
      }
      if (rulesSystem.currentGameMode() === 'infection') {
        if (pointInCircle(p.x, p.y, layout.flash)) {
          infectionSystem.infectionAction(infectionSystem.localInfected ? 'ability' : 'frost');
          return;
        }
      }
      if (
        !infectionSystem.localInfected &&
        playerSystem.currentWeapon !== 'akimbo1887' &&
        pointInCircle(p.x, p.y, layout.aim)
      ) {
        devicesSystem.touchRoles.set(e.pointerId, 'aimtoggle');
        equipmentSystem.toggleAim();
        if (settingsSystem.playerSettings.dragFire !== false) gesture.aim = { ...p };
        return;
      }
      if (
        !infectionSystem.localInfected &&
        weaponFamily(playerSystem.currentWeapon) === 'sniper' &&
        opticsSystem.adsWanted &&
        opticsSystem.adsBlend >= controllerSystem.SNIPER_BREATH_READY_BLEND &&
        pointInCircle(p.x, p.y, layout.steady)
      ) {
        if (!opticsSystem.sniperBreathExhausted) devicesSystem.touchRoles.set(e.pointerId, 'steady');
        return;
      }
      if (!infectionSystem.localInfected && layout.melee && pointInCircle(p.x,p.y,layout.melee)) {
        devicesSystem.touchRoles.set(e.pointerId,'melee');
        combatSystem.requestMelee?.();hudSystem.invalidate();return;
      }
      if (pointInCircle(p.x, p.y, layout.leftFire)) {
        devicesSystem.touchVisual.leftFireUntil = performance.now() + 150;
        hudSystem.invalidate();
        combatSystem.pressTouchFire(
          e.pointerId,
          playerSystem.currentWeapon === 'akimbo1887' ? 'left' : 'right',
        );
        return;
      }
      if (pointInCircle(p.x, p.y, layout.crouch)) {
        devicesSystem.touchRoles.set(e.pointerId, 'crouch');
        movementSystem.toggleCrouch();
        return;
      }
      if (!infectionSystem.localInfected && pointInCircle(p.x, p.y, layout.flash)) {
        devicesSystem.touchVisual.flashUntil = performance.now() + 160;
        if (
          !devicesSystem.touchRoleActive('equipment') &&
          equipmentSystem.beginEquipmentAim(gearSystem.tacticalEquipment)
        )
          devicesSystem.touchRoles.set(e.pointerId, 'equipment');
        return;
      }
      if (
        !infectionSystem.localInfected &&
        rulesSystem.currentGameMode() !== 'infection' &&
        pointInCircle(p.x, p.y, layout.sticky)
      ) {
        devicesSystem.touchVisual.stickyUntil = performance.now() + 160;
        if (
          !devicesSystem.touchRoleActive('equipment') &&
          equipmentSystem.beginEquipmentAim(gearSystem.lethalEquipment)
        )
          devicesSystem.touchRoles.set(e.pointerId, 'equipment');
        return;
      }
      if (pointInCircle(p.x, p.y, layout.fire)) {
        devicesSystem.touchVisual.fireUntil = performance.now() + 150;
        hudSystem.invalidate();
        combatSystem.pressTouchFire(e.pointerId);
        if (settingsSystem.playerSettings.dragFire !== false) gesture.aim = { ...p };
        return;
      }
      if (!infectionSystem.localInfected && pointInCircle(p.x, p.y, layout.reload)) {
        devicesSystem.touchRoles.set(e.pointerId, 'reload');
        devicesSystem.touchVisual.reloadUntil = performance.now() + 150;
        equipmentSystem.doReload();
        return;
      }
      if (!infectionSystem.localInfected && pointInCircle(p.x, p.y, layout.swap)) {
        devicesSystem.touchRoles.set(e.pointerId, 'swap');
        devicesSystem.touchVisual.swapUntil = performance.now() + 150;
        equipmentSystem.switchWeapon(equipmentSystem.nextWeapon(playerSystem.currentWeapon));
        return;
      }
      if (
        !infectionSystem.localInfected &&
        playerSystem.currentWeapon === 'assault' &&
        pointInCircle(p.x, p.y, layout.mode)
      ) {
        devicesSystem.touchRoles.set(e.pointerId, 'mode');
        devicesSystem.touchVisual.modeUntil = performance.now() + 150;
        equipmentSystem.toggleFireMode();
        return;
      }
      if (pointInCircle(p.x, p.y, layout.jump)) {
        devicesSystem.touchRoles.set(e.pointerId, 'jump');
        devicesSystem.touchVisual.jumpUntil = performance.now() + 150;
        movementSystem.tryJump();
        return;
      }
      beginMoveOrLook(e,p,layout);
      return;
    }
  }

  // Pointer events signal contact transitions; mouse events also report chorded
  // buttons (for example, aiming while the fire button is already held).
  // Pointer events signal contact transitions; mouse events also report chorded
  // buttons (for example, aiming while the fire button is already held).
  function onMouseButtonDown(e) {
    if(rewardsSystem.killstreakTargeting?.devourerId&&e.button===0&&e.target===widgetsSystem.canvas&&lifecycleSystem.playerPointerLocked()&&!devicesSystem.consoleControllerOwned()){
      rewardsSystem.attackDevourer();return;
    }
    if (
      replaysSystem.replayPresentation?.() ||
      e.target !== widgetsSystem.canvas ||
      (widgetsSystem.tree.pointerLockElement || widgetsSystem.tree.webkitPointerLockElement) !==
        widgetsSystem.canvas ||
      !lifecycleSystem.shell.canPlay ||
      chatSystem.chatOpen ||
      scoresSystem.scoreboardOpen ||
      rewardsSystem.killstreakTargeting ||
      infectionSystem.infectionBuying() ||
      !matchAllowsCombat(matchSystem.matchState) ||
      playerSystem.hp <= 0
    )
      return;
    if (e.button === 0) {
      if (playerSystem.currentWeapon === 'akimbo1887') combatSystem.requestShot('right');
      else combatSystem.pressMouseFire();
    } else if (e.button === 2) {
      if (playerSystem.currentWeapon === 'akimbo1887') combatSystem.requestShot('left');
      else equipmentSystem.toggleAim();
    }
  }
  function onCanvasPointerMove(e) {
    if (overlaysSystem.matchCanvasPointerMove(e)) return;
    if (replaysSystem.replayPresentation?.()) return;
    const gesture = devicesSystem.gameplayPointers.move(e);
    if (!lifecycleSystem.playerMovementActive()) return;
    if (rewardsSystem.killstreakTargeting && !rewardsSystem.killstreakTargeting.devourerId) {
      if (rewardsSystem.killstreakTargeting.quickDeploy && e.pointerType === 'mouse' && !e.buttons) {
        const p = canvasPoint(e);
        rewardsSystem.killstreakTargetFromCanvas(p.x, p.y, { choose: false });
      }
      return;
    }
    const role = devicesSystem.touchRoles.get(e.pointerId);
    if (!role) return;
    const p = canvasPoint(e);
    e.preventDefault();
    if (role === 'chat-scroll' && chatSystem.chatDrag && chatSystem.chatPanel) {
      chatSystem.chatScroll = Math.max(
        0,
        Math.min(
          chatSystem.chatPanel.maxScroll,
          Math.round(
            chatSystem.chatDrag.startScroll +
              (p.y - chatSystem.chatDrag.startY) / Math.max(1, chatSystem.chatDrag.rowH),
          ),
        ),
      );
      hudSystem.invalidate();
      return;
    }
    if(role==='supply-claim'){
      if(!pointInRect(p.x,p.y,rewardsSystem.supplyClaimRect))devicesSystem.touchRoles.delete(e.pointerId);
      return;
    }
    if (role === 'joy') {
      const L = hudSystem.hudLayout || hudSystem.computeHudLayout();
      updateJoy(p.x, p.y, {
        x: devicesSystem.joy.centerX,
        y: devicesSystem.joy.centerY,
        r: L.joy.r,
      });
      return;
    }
    if ((role === 'look' || gesture?.aim) && playerSystem.hp > 0) {
      let dx, dy;
      if (role === 'look') {
        dx = p.x - devicesSystem.look.x;
        dy = p.y - devicesSystem.look.y;
        devicesSystem.look.x = p.x;
        devicesSystem.look.y = p.y;
      } else {
        const delta = dragAim(gesture, p, devicesSystem.touchRoleActive('look'));
        if (!delta) return;
        ({ dx, dy } = delta);
      }
      const beforePitch = playerSystem.pitch,
        sens = controllerSystem.deviceAdsSensitivityScale('touch') * settingsSystem.playerSettings.touchSensitivity,
        radiansPerPixel = touchLookRadiansPerPixel(Math.min(hudSystem.viewW, hudSystem.viewH));
      if(rewardsSystem.killstreakTargeting?.devourerId){rewardsSystem.lookDevourer(dx*radiansPerPixel*sens,dy*radiansPerPixel*sens);return;}
      controllerSystem.applyPlayerAimDelta(-dx * radiansPerPixel * sens, -dy * radiansPerPixel * sens);
      if (
        diagnosticsSystem.diagnosticsRecordingEnabled() &&
        devicesSystem.fireInputHeld() &&
        Math.abs(playerSystem.pitch - beforePitch) > 0.02
      )
        diagnosticsSystem.diagnosticsRecordEvent('touch_look', {
          dx: diagnosticsSystem.diagnosticsRound(dx, 2),
          dy: diagnosticsSystem.diagnosticsRound(dy, 2),
          pitchDelta: diagnosticsSystem.diagnosticsRound(playerSystem.pitch - beforePitch),
          pointerId: e.pointerId,
        });
    }
  }
  function armCanvasAction(event, rect, action) {
    const state = devicesSystem.gameplayPointers.get(event.pointerId);
    if (state) {
      state.rect = rect
        ? {
            ...rect,
          }
        : null;
      state.action = action;
      state.context = controllerNavigationSystem.controllerInputContext();
    }
  }
  function releaseCanvasRole(id, completed) {
    const role = devicesSystem.touchRoles.get(id);
    devicesSystem.touchRoles.delete(id);
    if (role === 'fire') combatSystem.endRecoilBurstIfReleased();
    if (role === 'joy') {
      devicesSystem.joy.x = devicesSystem.joy.y = 0;
      devicesSystem.joy.centerX = devicesSystem.joy.centerY = 0;
    }
    if (role === 'equipment') {
      if (completed) equipmentSystem.releaseEquipmentAim();
      else equipmentSystem.cancelEquipmentAction();
    }
    if (role === 'chat-scroll') chatSystem.chatDrag = null;
  }
  function onCanvasPointerEnd(e) {
    if (overlaysSystem.matchCanvasPointerEnd(e)) return;
    const state = devicesSystem.gameplayPointers.end(e),
      completed = e.type === 'pointerup';
    releaseCanvasRole(e.pointerId, completed);
    if (e.pointerType === 'mouse' && (e.button === 0 || !completed)) {
      devicesSystem.mouseFireDown = false;
      combatSystem.endRecoilBurstIfReleased();
    }
    if (
      !completed ||
      !state?.action ||
      !lifecycleSystem.shell.canPlay ||
      state.distance > 12 ||
      state.context !== controllerNavigationSystem.controllerInputContext()
    )
      return;
    const p = canvasPoint(e);
    if (pointInRect(p.x, p.y, state.rect)) state.action(p);
  }
  function resetTouchInput() {
    for (const id of overlaysSystem.matchCanvasPointers) {
      overlaysSystem.matchCanvasMenus.pointerCancel(id);
      try {
        if (widgetsSystem.canvas.hasPointerCapture(id)) widgetsSystem.canvas.releasePointerCapture(id);
      } catch {}
    }
    overlaysSystem.matchCanvasPointers.clear();
    devicesSystem.gameplayPointers.cancelAll();
    devicesSystem.touchRoles.clear();
    devicesSystem.mouseFireDown = false;
    combatSystem.endRecoilBurst();
    devicesSystem.joy.x = devicesSystem.joy.y = 0;
    devicesSystem.joy.centerX = devicesSystem.joy.centerY = 0;
    chatSystem.chatDrag = null;
    equipmentSystem.cancelEquipmentAction();
    equipmentSystem.setAim(false);
  }
  function updateJoy(x, y, center) {
    const radius = center.r * 0.46;
    const { dx, dy } = dragStick(center, x, y, radius, { w: hudSystem.viewW, h: hudSystem.viewH });
    const stick = touchStick(dx, dy, radius);
    devicesSystem.joy.x = stick.x;
    devicesSystem.joy.y = stick.y;
  }
  function canvasPoint(e) {
    const r = widgetsSystem.canvas.getBoundingClientRect(),
      rw = Math.max(1, r.width),
      rh = Math.max(1, r.height);
    return {
      x: (e.clientX - r.left) * (hudSystem.viewW / rw),
      y: (e.clientY - r.top) * (hudSystem.viewH / rh),
    };
  }
  function pointInCircle(x, y, c) {
    return Math.hypot(x - c.x, y - c.y) <= c.r;
  }
  function pointNearCircle(x, y, c, padding = 0) {
    return Math.hypot(x - c.x, y - c.y) <= c.r + padding;
  }
  function beginMoveOrLook(e,p,L,remoteControl=false){
    if(!devicesSystem.touchRoleActive('joy')&&joystickSpawnAllowed(p,L,remoteControl)){
      devicesSystem.joy.centerX=p.x;devicesSystem.joy.centerY=p.y;
      devicesSystem.touchRoles.set(e.pointerId,'joy');
      updateJoy(p.x,p.y,{x:p.x,y:p.y,r:L.joy.r});
    }else if(p.x>hudSystem.viewW*tuningSystem.MOBILE_MOVE_ZONE_RATIO&&!devicesSystem.touchRoleActive('look')){
      devicesSystem.touchRoles.set(e.pointerId,'look');devicesSystem.look.x=p.x;devicesSystem.look.y=p.y;
    }
  }
  function joystickSpawnAllowed(p, layout, remoteControl=false) {
    // Editor HUD consumes its visible controls before this shared movement handler.
    if (builderSystem.builderSession) return p.x <= layout.moveBoundary;
    if(remoteControl)return p.x<=layout.moveBoundary&&!pointNearCircle(p.x,p.y,layout.leftFire,tuningSystem.TOUCH_JOY_BUTTON_PADDING);
    const buttons = [layout.leftFire, layout.flash];
    if(layout.melee&&!infectionSystem.localInfected)buttons.push(layout.melee);
    if (rulesSystem.currentGameMode() !== 'infection') buttons.push(layout.sticky);
    if (playerSystem.currentWeapon === 'assault') buttons.push(layout.mode);
    if (
      p.x > layout.moveBoundary ||
      buttons.some((c) => pointNearCircle(p.x, p.y, c, tuningSystem.TOUCH_JOY_BUTTON_PADDING))
    )
      return false;
    return (
      !hudSystem.combatOverviewVisible() ||
      !pointInRect(p.x, p.y, {
        x: layout.streak.x - tuningSystem.TOUCH_JOY_BUTTON_PADDING,
        y: layout.streak.y - tuningSystem.TOUCH_JOY_BUTTON_PADDING,
        w: layout.streak.w + tuningSystem.TOUCH_JOY_BUTTON_PADDING * 2,
        h: layout.streak.h + tuningSystem.TOUCH_JOY_BUTTON_PADDING * 2,
      })
    );
  }
  function pointInRect(x, y, r) {
    return !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }
  function onScoreboardWheel(e) {
    if (overlaysSystem.matchCanvasReady()) {
      const p = canvasPoint(e);
      if (
        overlaysSystem.matchCanvasMenus.wheel({
          ...p,
          deltaY:
            e.deltaY *
            (e.deltaMode === 1
              ? 48
              : e.deltaMode === 2
                ? Math.max(48, overlaysSystem.matchCanvasLayout.body?.h || hudSystem.viewH)
                : 1),
        })
      ) {
        e.preventDefault();
        return;
      }
    }
    const p = canvasPoint(e);
    if (
      chatSystem.chatOpen &&
      chatSystem.chatPanel?.maxScroll > 0 &&
      pointInRect(p.x, p.y, (hudSystem.hudLayout || hudSystem.computeHudLayout()).chatFeed)
    ) {
      e.preventDefault();
      chatSystem.chatScroll = Math.max(
        0,
        Math.min(chatSystem.chatPanel.maxScroll, chatSystem.chatScroll - Math.sign(e.deltaY)),
      );
      hudSystem.invalidate();
      return;
    }
    if (!scoresSystem.scoreboardOpen || !scoresSystem.scoreboardPanel) return;
    e.preventDefault();
  }
  Object.assign(touchSystem, {
    getViewSize,
    resumeFromGesture,
    phaseMenuVisible,
    onCanvasPointerDown,
    onMouseButtonDown,
    onCanvasPointerMove,
    releaseCanvasRole,
    onCanvasPointerEnd,
    resetTouchInput,
    canvasPoint,
    pointInRect,
    onScoreboardWheel,
  });
}
