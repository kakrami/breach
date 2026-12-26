import { weaponFamily } from '../game-config.js?v=4.14.101';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.101';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.101';
import { scoreboardButton, controllerPausePressed, GAMEPAD_BUTTON, createGamepadInput, gameplayDpadAction, createReloadButtonAction, consoleOwnsNativeInput, browserReservedGameControl, createMenuTapInput, isXboxBrowser } from '../gamepad-input.js?v=4.14.101';
import { createMeleeClick } from '../melee-presentation.js?v=4.14.101';
import { createPointerSessions } from '../pointer-sessions.js?v=4.14.101';
export function installDevicesSystem({
  loopSystem,
  replaysSystem,
  widgetsSystem,
  builderSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  adminSystem,
  identitySystem,
  settingsSystem,
  preferencesSystem,
  hudSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  traversalSystem,
  combatSystem,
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
  let controllerOwnsAim, lastGamepadKey;
  let consoleOwned = false, consoleMissingAt = null;
  let controllerPreferred = false, mousePreferred = false;
  const xboxBrowser = isXboxBrowser();
  function consoleControllerOwned() {
    // A paired pad on a phone is not a console browser. Touch menus and native
    // keyboard input still belong to the user; only actual console platforms
    // (including desktop-UA Edge compatibility) need persistent native blocking.
    return xboxBrowser || consoleOwned || (controllerPreferred && !identitySystem.isTouch);
  }
  function mouseCaptureRequired() {
    return !xboxBrowser && !consoleControllerOwned() && devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.KEYBOARD_MOUSE;
  }
  const menuTap=createMenuTapInput(), meleeClick=createMeleeClick();
  const reloadButtonAction = createReloadButtonAction();
  devicesSystem.touchRoles = new Map();
  devicesSystem.mouseFireDown = false;
  devicesSystem.akimboLeftCycleStartedAt = 0;
  devicesSystem.akimboRightCycleStartedAt = 0;
  devicesSystem.AKIMBO_1887_CYCLE_MS = 920;
  devicesSystem.controllerRecording = null;
  devicesSystem.gamepadFireDown = false;
  controllerOwnsAim = false;
  function controllerInputActive() {
    return (
      devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.CONTROLLER &&
      devicesSystem.gamepadFrame.connected
    );
  }
  function touchGameplayControlsVisible() {
    return (
      identitySystem.isTouch &&
      devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.TOUCH &&
      !chatSystem.chatOpen &&
      !scoresSystem.scoreboardOpen &&
      (builderSystem.builderSession
        ? builderSystem.builderControlsAvailable()
        : !lifecycleSystem.shell.paused && !lifecycleSystem.shell.panel)
    );
  }
  function clearControllerGameplayInput({preserveLook=false}={}) {
    reloadButtonAction.reset();
    devicesSystem.gamepadFireDown = false;
    combatSystem.endRecoilBurst();
    if(!preserveLook)controllerSystem.resetControllerAimMotion();
    if (controllerOwnsAim) {
      controllerOwnsAim = false;
      equipmentSystem.setAim(false);
    }
    if (combatSystem.combatActionActive()) equipmentSystem.cancelEquipmentAction();
  }
  function setActiveInputMode(mode, { quiet = false } = {}) {
    if (mode === devicesSystem.INPUT_MODE.KEYBOARD_MOUSE && (consoleControllerOwned() || xboxBrowser || (identitySystem.isTouch && controllerInputActive()))) return false;
    if (mode === devicesSystem.INPUT_MODE.TOUCH && controllerPreferred && !identitySystem.isTouch) return false;
    if (!Object.values(devicesSystem.INPUT_MODE).includes(mode) || mode === devicesSystem.activeInputMode)
      return false;
    const previous = devicesSystem.activeInputMode;
    widgetsSystem.uiGestures.cancel();
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    combatSystem.endRecoilBurst();
    if (previous === devicesSystem.INPUT_MODE.CONTROLLER) {
      clearControllerGameplayInput();
      controllerNavigationSystem.clearControllerUiFocus();
      controllerNavigationSystem.resetControllerUiAxis();
    }
    if (mode === devicesSystem.INPUT_MODE.CONTROLLER) {
      controllerPreferred=true;
      preferencesSystem?.preferences?.setItem('breachControllerPreferred','1');
      movementSystem.keys.clear();
      touchSystem.resetTouchInput();
      devicesSystem.mouseFireDown = false;
    } else if (mode === devicesSystem.INPUT_MODE.TOUCH) {
      movementSystem.keys.clear();
      devicesSystem.mouseFireDown = false;
    } else {
      touchSystem.resetTouchInput();
    }
    devicesSystem.activeInputMode = mode;
    devicesSystem.controllerRecording?.decision?.('input_mode',{previous,mode});
    if (mode === devicesSystem.INPUT_MODE.CONTROLLER && lifecycleSystem.playerPointerLocked?.())
      (widgetsSystem.tree.exitPointerLock || widgetsSystem.tree.webkitExitPointerLock)?.call(widgetsSystem.tree);
    widgetsSystem.appRoot.dataset.inputMode = mode;
    hudSystem.hudLayout = null;
    for (const surface of ['lobby', 'match']) loadoutSystem.flashLoadoutInputHint(surface, 1600);
    return true;
  }
  function activateTouchInputMode() {
    if (identitySystem.isTouch) return false;
    identitySystem.isTouch = true;
    widgetsSystem.appRoot.classList.add('touch');
    widgetsSystem.appRoot.classList.remove('desktop');
    hudSystem.hudLayout = null;
    if (graphicsSystem.renderer) {
      graphicsSystem.applyGraphicsQuality();
      hudSystem.onResize();
    }
    return true;
  }
  function suspendGameplayInput({resumeAxes=false}={}) {
    movementSystem.keys.clear();
    if (rewardsSystem.killstreakTargeting) rewardsSystem.closeKillstreakTargeting();
    devicesSystem.gamepadInput.reset({resumeAxes});
    meleeClick.reset();
    widgetsSystem.uiGestures.cancel();
    for (const key of [...loadoutSystem.loadoutPreviewAdsKeys])
      loadoutSystem.setLoadoutAdsPreview(key, false);
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    touchSystem.resetTouchInput();
    clearControllerGameplayInput();
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    equipmentSystem.setAim(false);
    devicesSystem.mouseFireDown = false;
    scoresSystem.scoreboardOpen = false;
    controllerNavigationSystem.controllerScoreboardHeld = false;
  }
  function touchRoleActive(role) {
    for (const value of devicesSystem.touchRoles.values()) if (value === role) return true;
    return false;
  }
  function fireInputHeld() {
    return devicesSystem.mouseFireDown || touchRoleActive('fire') || devicesSystem.gamepadFireDown;
  }
  function updateGamepadInput(dt) {
    const previousConnected = !!lastGamepadKey;
    let enabled = !widgetsSystem.tree.hidden && lifecycleSystem.shell.snapshot().focused;
    // A missed browser focus event must not permanently strand a visible tab.
    if(!enabled && !widgetsSystem.tree.hidden && widgetsSystem.tree.hasFocus?.()) {
      lifecycleSystem.shell.recoverControllerFocus?.();
      enabled = lifecycleSystem.shell.snapshot().focused;
    }
    const context = controllerNavigationSystem.controllerInputContext();
    devicesSystem.supplyClaimHeld=false;
    devicesSystem.gamepadFrame = devicesSystem.gamepadInput.poll({
      context, enabled,
    });
    // An actual fresh physical button/axis activation can recover a visible
    // console page when Edge fails to emit its focus event. Rebaseline before
    // routing; this gesture must never leak into gameplay or confirm a menu.
    const wakeFromPad=devicesSystem.gamepadFrame.meaningful;
    if(!enabled && !widgetsSystem.tree.hidden && (consoleControllerOwned() || identitySystem.isTouch) &&
       wakeFromPad) {
      lifecycleSystem.shell.recoverControllerFocus?.();
      enabled = lifecycleSystem.shell.snapshot().focused;
      if(enabled) {
        devicesSystem.gamepadInput.reset();
        devicesSystem.gamepadFrame=devicesSystem.gamepadInput.poll({context:controllerNavigationSystem.controllerInputContext(),enabled:true});
      }
    }
    // On mobile the touch screen and paired controller can coexist. A saved
    // touch preference is not a permanent controller opt-out: deliberate pad
    // input always takes over, while a touch can change back to touch controls.
    if (identitySystem.isTouch && devicesSystem.gamepadFrame.connected &&
        (devicesSystem.gamepadFrame.meaningful || wakeFromPad) && mousePreferred) {
      mousePreferred=false;
      controllerPreferred=true;
      preferencesSystem?.preferences?.setItem('breachControllerPreferred','1');
    }
    if (devicesSystem.gamepadFrame.connected) consoleMissingAt=null;
    if (devicesSystem.gamepadFrame.console) settingsSystem?.activateConsoleGraphics?.();
    if (!mousePreferred && devicesSystem.gamepadFrame.connected && (xboxBrowser || consoleOwned || devicesSystem.gamepadFrame.console)) {
      const first = !consoleOwned || !previousConnected;
      consoleOwned = true;
      consoleMissingAt = null;
      if (xboxBrowser || first || devicesSystem.gamepadFrame.meaningful)
        setActiveInputMode(devicesSystem.INPUT_MODE.CONTROLLER, {quiet:true});
    }
    if (!enabled) {
      meleeClick.reset();
      menuTap.reset();
      clearControllerGameplayInput();
      return;
    }
    const key = devicesSystem.gamepadFrame.connected
      ? `${devicesSystem.gamepadFrame.index}:${devicesSystem.gamepadFrame.id}`
      : '';
    if (devicesSystem.gamepadFrame.connected && key !== lastGamepadKey) {
      lastGamepadKey = key;
      meleeClick.reset();
      menuTap.reset();
      controllerNavigationSystem.clearControllerUiFocus();
      controllerNavigationSystem.resetControllerUiAxis();
      if(lifecycleSystem.shell.snapshot().pauseReason==='controller-disconnect') {
        // Preserve pause until explicit Resume; make the recovered status visible.
        lifecycleSystem.shell.render?.('controller-reconnected');
        feedbackSystem.showToast?.('CONTROLLER CONNECTED · RESUME WHEN READY',{duration:2400,key:'controller-disconnect'});
      }
    } else if (!devicesSystem.gamepadFrame.connected && previousConnected) {
      // A brief empty Gamepad API sample must not transfer control to Edge's
      // virtual mouse. Clear held gameplay immediately, but debounce disconnect.
      if (consoleControllerOwned() || (identitySystem.isTouch && devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.CONTROLLER)) {
        clearControllerGameplayInput();
        if (consoleMissingAt === null) consoleMissingAt = performance.now();
        if (performance.now() - consoleMissingAt < 600) return;
        if (!xboxBrowser) consoleOwned = false;
      }
      if (lifecycleSystem.shell.inBuilder) {
        builderSystem.integratedMapBuilder?.handleControllerFrame?.(devicesSystem.gamepadFrame, dt);
        builderSystem.builderSession?.editor?.cancelInteraction?.();
      }
      lastGamepadKey = '';
      if (devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.CONTROLLER) {
        clearControllerGameplayInput();
        if (lifecycleSystem.shell.inMatch && !lifecycleSystem.shell.paused && !replaysSystem.replayPresentation?.())
          lifecycleSystem.shell.pause('controller-disconnect');
        if (!consoleControllerOwned()) setActiveInputMode(
          identitySystem.isTouch ? devicesSystem.INPUT_MODE.TOUCH : devicesSystem.INPUT_MODE.KEYBOARD_MOUSE,
          {
            quiet: true,
          },
        );
        if (lifecycleSystem.shell.inMatch && !replaysSystem.replayPresentation?.())
          feedbackSystem.showToast('CONTROLLER DISCONNECTED · GAME PAUSED', {
            duration: 2200,
            key: 'controller-disconnect',
          });
      }
    }
    if (
      !mousePreferred && devicesSystem.gamepadFrame.connected &&
      (devicesSystem.gamepadFrame.meaningful || wakeFromPad || (controllerPreferred && (devicesSystem.activeInputMode !== devicesSystem.INPUT_MODE.TOUCH || !previousConnected))) &&
      devicesSystem.activeInputMode !== devicesSystem.INPUT_MODE.CONTROLLER
    )
      setActiveInputMode(devicesSystem.INPUT_MODE.CONTROLLER, {
        quiet: true,
      });
    if (!controllerInputActive()) {menuTap.reset();meleeClick.reset();return;}
    const frame=devicesSystem.gamepadFrame,
      menuPressed=menuTap.read(frame,performance.now(),context),
      pressed=frame.pressed.map((v,i)=>i===GAMEPAD_BUTTON.MENU?menuPressed:v),
      released = devicesSystem.gamepadFrame.released,
      buttons = devicesSystem.gamepadFrame.buttons;
    if (replaysSystem.replayPresentation?.()) {
      meleeClick.reset();
      clearControllerGameplayInput();
      controllerNavigationSystem.clearControllerUiFocus();
      if (pressed[GAMEPAD_BUTTON.X] && replaysSystem.replayPresentation?.()?.canSkip)
        replaysSystem.skipReplayPlayback();
      return;
    }
    if (lifecycleSystem.shell.inBuilder) {
      meleeClick.reset();
      controllerNavigationSystem.clearControllerUiFocus();
      if (lifecycleSystem.playerMovementActive()) {
        controllerSystem.applyControllerAim(dt);
        if (builderSystem.builderSession.editor.state.phase === 'test') {
          if (pressed[GAMEPAD_BUTTON.A]) movementSystem.tryJump();
          if (pressed[GAMEPAD_BUTTON.B]) movementSystem.toggleCrouch();
          if (pressed[GAMEPAD_BUTTON.LS]) movementSystem.toggleSprint();
        }
      }
      builderSystem.integratedMapBuilder?.handleControllerFrame?.(devicesSystem.gamepadFrame, dt);
      return;
    }
    if (chatSystem.chatOpen || chatSystem.gameTextEditorTarget) {
      meleeClick.reset();
      clearControllerGameplayInput();
      controllerNavigationSystem.handleControllerUiNavigation(pressed);
      if (chatSystem.chatOpen && Math.abs(devicesSystem.gamepadFrame.lookY) > 0.18)
        chatSystem.scrollNativeChatHistory(devicesSystem.gamepadFrame.lookY * 620 * dt);
      return;
    }
    if (lifecycleSystem.shell.inMatch && controllerPausePressed({...frame,pressed})) {
      meleeClick.reset();
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
      if (lifecycleSystem.shell.panel === SHELL_PANEL.SETTINGS) {
        settingsSystem.closePlayerSettings();
        return;
      }
      if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) {
        adminSystem.closeAdminPanel();
        return;
      }
      if (lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT) {
        loadoutSystem.closeMatchLoadout();
        return;
      }
      if (lifecycleSystem.shell.paused) {
        if (lifecycleSystem.shell.resumeFromAlternateInput()) {
          loopSystem.resetClock();
          return;
        }
        feedbackSystem.showToast('RETURN TO GAME VIEW');
        return;
      }
      navigationSystem.openPause();
      return;
    }
    if (overlaysSystem.matchCanvasHandleController(pressed, dt)) {meleeClick.reset();return;}
    if (!lifecycleSystem.shell.canPlay) {
      meleeClick.reset();
      reloadButtonAction.reset();
      devicesSystem.gamepadFireDown = false;
      combatSystem.endRecoilBurst();
      controllerSystem.resetControllerAimMotion();
      if (controllerOwnsAim) {
        controllerOwnsAim = false;
        equipmentSystem.setAim(false);
      }
      controllerNavigationSystem.updateControllerLoadoutAdsPreview();
      controllerNavigationSystem.rotateLoadoutPreviewFromController(dt);
      controllerNavigationSystem.handleControllerUiNavigation(pressed);
      return;
    }
    for (const activeKey of [...loadoutSystem.loadoutPreviewAdsKeys])
      if (activeKey.startsWith('match-') || activeKey.startsWith('lobby-'))
        loadoutSystem.setLoadoutAdsPreview(activeKey, false);
    if (infectionSystem.infectionBuying()) {
      meleeClick.reset();
      clearControllerGameplayInput();
      traversalSystem.traversalConsumedIntentSeq = traversalSystem.traversalIntentSeq;
      traversalSystem.traversalIntentUntil = 0;
      if (pressed[GAMEPAD_BUTTON.B]) infectionSystem.closeInfectionSupply();
      else if (pressed[GAMEPAD_BUTTON.DPAD_LEFT])
        infectionSystem.infectionShopIndex =
          (infectionSystem.infectionShopIndex + infectionSystem.infectionItems().length - 1) %
          infectionSystem.infectionItems().length;
      else if (pressed[GAMEPAD_BUTTON.DPAD_RIGHT])
        infectionSystem.infectionShopIndex =
          (infectionSystem.infectionShopIndex + 1) % infectionSystem.infectionItems().length;
      else if (pressed[GAMEPAD_BUTTON.A] || pressed[GAMEPAD_BUTTON.X])
        infectionSystem.buyInfectionItem(infectionSystem.infectionShopIndex);
      return;
    }
    if (scoreboardButton(pressed)) {
      controllerNavigationSystem.controllerScoreboardHeld = true;
      scoresSystem.scoreboardOpen = true;
      scoresSystem.scoreboardPage = 0;
      movementSystem.keys.clear();
      touchSystem.resetTouchInput();
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
    }
    if (
      controllerNavigationSystem.controllerScoreboardHeld &&
      !scoreboardButton(devicesSystem.gamepadFrame.physicalHeld)
    ) {
      controllerNavigationSystem.controllerScoreboardHeld = false;
      scoresSystem.scoreboardOpen = false;
      return;
    }
    if (!matchAllowsMovement(matchSystem.matchState)) {
      meleeClick.reset();
      clearControllerGameplayInput();
      controllerNavigationSystem.clearControllerUiFocus();
      return;
    }
    controllerNavigationSystem.clearControllerUiFocus();
    if (rewardsSystem.killstreakTargeting) {
      meleeClick.reset();
      clearControllerGameplayInput({preserveLook:!!rewardsSystem.killstreakTargeting.devourerId});
      rewardsSystem.updateControllerKillstreakTarget(dt, pressed);
      return;
    }
    // Scoreboard is a read-only hold overlay. While the scoreboard is held, consume the
    // controller so D-pad shortcuts cannot accidentally deploy streaks or open chat.
    if (scoresSystem.scoreboardOpen) {
      meleeClick.reset();
      clearControllerGameplayInput();
      if (pressed[GAMEPAD_BUTTON.B]) {
        controllerNavigationSystem.controllerScoreboardHeld = false;
        scoresSystem.scoreboardOpen = false;
      }
      return;
    }
    if (playerSystem.hp <= 0 && pressed[GAMEPAD_BUTTON.Y]) {
      if (rulesSystem.currentGameMode() === 'infection') infectionSystem.openInfectionArmory();
      else loadoutSystem.openMatchLoadout();
      return;
    }
    // D-pad shortcuts belong to live gameplay, never a modal or menu.
    const infection = rulesSystem.currentGameMode() === 'infection';
    if (playerSystem.hp > 0 && pressed[GAMEPAD_BUTTON.LS] &&
        !(weaponFamily(playerSystem.currentWeapon) === 'sniper' && opticsSystem.adsWanted))
      movementSystem.toggleSprint();
    if (playerSystem.hp > 0) {
      const action = gameplayDpadAction(pressed, infection, infection && infectionSystem.atInfectionSupply());
      if (action) {
        if (action === 'chat') chatSystem.openChat();
        else if (action === 'infectionAction') infectionSystem.infectionAction(
          infectionSystem.infectionBuildRect ? 'build' : infectionSystem.localInfected ? 'ability' : 'frost');
        else if (action === 'supply') infectionSystem.openInfectionSupply();
        else if (action === 'ping') infectionSystem.infectionAction('ping');
        else if (action === 'previousStreak') rewardsSystem.cycleKillstreak(-1);
        else if (action === 'nextStreak') rewardsSystem.cycleKillstreak(1);
        else if (action === 'useStreak') rewardsSystem.requestKillstreak();
      }
      if (action === 'chat' || action === 'supply' || (action === 'useStreak' && rewardsSystem.killstreakTargeting)) {
        reloadButtonAction.reset();
        return;
      }
    } else reloadButtonAction.reset();
    // Use this poll's stick position for the trigger edge and sustained fire alike.
    if (playerSystem.hp > 0) controllerSystem.applyControllerAim(dt);
    else controllerSystem.resetControllerAimMotion();
    if(playerSystem.hp>0 && meleeClick.read(frame,performance.now(),context))combatSystem.requestMelee?.();
    else if(playerSystem.hp<=0)meleeClick.reset();
    if (!infectionSystem.localInfected && playerSystem.currentWeapon === 'akimbo1887') {
      if (controllerOwnsAim) {
        controllerOwnsAim = false;
        equipmentSystem.setAim(false);
      }
      if (pressed[GAMEPAD_BUTTON.LT]) combatSystem.requestShot('left');
      if (pressed[GAMEPAD_BUTTON.RT]) combatSystem.requestShot('right');
      devicesSystem.gamepadFireDown = false;
    } else {
      const adsHeld = buttons[GAMEPAD_BUTTON.LT] >= tuningSystem.CONTROLLER_TRIGGER_THRESHOLD;
      if (infectionSystem.localInfected) {
        if (pressed[GAMEPAD_BUTTON.LT]) infectionSystem.infectionAction('ability');
      }
      if (adsHeld) {
        controllerOwnsAim = true;
        if (!opticsSystem.adsWanted) equipmentSystem.setAim(true);
      } else if (controllerOwnsAim) {
        controllerOwnsAim = false;
        equipmentSystem.setAim(false);
      }
      const rtValue = buttons[GAMEPAD_BUTTON.RT] || 0,
        fireHeld = devicesSystem.gamepadFireDown
          ? rtValue >= tuningSystem.CONTROLLER_TRIGGER_RELEASE_THRESHOLD
          : rtValue >= tuningSystem.CONTROLLER_TRIGGER_THRESHOLD;
      if (fireHeld && !devicesSystem.gamepadFireDown) {
        devicesSystem.gamepadFireDown = true;
        combatSystem.requestShot();
      } else if (!fireHeld && devicesSystem.gamepadFireDown) {
        devicesSystem.gamepadFireDown = false;
        combatSystem.endRecoilBurstIfReleased();
      }
    }
    if (pressed[GAMEPAD_BUTTON.A]) movementSystem.tryJump();
    if (pressed[GAMEPAD_BUTTON.B]) movementSystem.toggleCrouch();
    if (rewardEffectsSystem?.nearbySupply?.() && pressed[GAMEPAD_BUTTON.X]) devicesSystem.supplyClaimCaptured=true;
    const supplyClaimReleased=devicesSystem.supplyClaimCaptured && !frame.held?.[GAMEPAD_BUTTON.X];
    if (!frame.held?.[GAMEPAD_BUTTON.X]) devicesSystem.supplyClaimCaptured=false;
    devicesSystem.supplyClaimHeld=!!devicesSystem.supplyClaimCaptured && !!rewardEffectsSystem?.nearbySupply?.();
    if(devicesSystem.supplyClaimCaptured)reloadButtonAction.reset();
    const reloadAction = playerSystem.hp > 0 && !devicesSystem.supplyClaimCaptured && !supplyClaimReleased

      ? reloadButtonAction.update(devicesSystem.gamepadFrame, performance.now(), playerSystem.currentWeapon === 'assault')
      : '';
    if (reloadAction === 'reload') equipmentSystem.doReload();
    else if (reloadAction === 'fireMode') equipmentSystem.toggleFireMode();
    if (pressed[GAMEPAD_BUTTON.Y]) {
      reloadButtonAction.reset();
      equipmentSystem.switchWeapon(equipmentSystem.nextWeapon(playerSystem.currentWeapon));
    }
    if (pressed[GAMEPAD_BUTTON.LB]) {
      if (rulesSystem.currentGameMode() === 'infection')
        infectionSystem.infectionAction(infectionSystem.localInfected ? 'ability' : 'frost');
      else equipmentSystem.beginEquipmentAim(gearSystem.tacticalEquipment);
    }
    if (pressed[GAMEPAD_BUTTON.RB]) {
      if (rulesSystem.currentGameMode() === 'infection')
        infectionSystem.infectionAction(infectionSystem.localInfected ? 'ability' : 'frost');
      else equipmentSystem.beginEquipmentAim(gearSystem.lethalEquipment);
    }
    if (released[GAMEPAD_BUTTON.LB] && combatSystem.equipmentAimKind() === gearSystem.tacticalEquipment)
      equipmentSystem.releaseEquipmentAim();
    if (released[GAMEPAD_BUTTON.RB] && combatSystem.equipmentAimKind() === gearSystem.lethalEquipment)
      equipmentSystem.releaseEquipmentAim();
  }
  function useControllerInputPreference(enabled) {
    const on=!!enabled;
    if(xboxBrowser && !on) return true;
    mousePreferred=!on;
    controllerPreferred=on;
    preferencesSystem?.preferences?.setItem('breachControllerPreferred',on?'1':'0');
    if(on) setActiveInputMode(devicesSystem.INPUT_MODE.CONTROLLER,{quiet:true});
    else {
      consoleOwned=false;
      if(!xboxBrowser) setActiveInputMode(identitySystem.isTouch ? devicesSystem.INPUT_MODE.TOUCH : devicesSystem.INPUT_MODE.KEYBOARD_MOUSE,{quiet:true});
    }
    return controllerPreferred;
  }
  function controllerInputPreferred(){return controllerPreferred || consoleOwned || xboxBrowser;}
  function controllerInputLocked(){return xboxBrowser;}
  function configureInput() {
    devicesSystem.joy = {
      x: 0,
      y: 0,
      centerX: 0,
      centerY: 0,
    };
    devicesSystem.look = {
      x: 0,
      y: 0,
    };
    devicesSystem.gameplayPointers = createPointerSessions(widgetsSystem.canvas, {
      onCancel: (state) => touchSystem.releaseCanvasRole(state.id, false),
    });
    devicesSystem.akimboCycleSoundPlayed = {
      left: false,
      right: false,
    };
    devicesSystem.akimboReadyAt = {
      left: 0,
      right: 0,
    };
    devicesSystem.touchVisual = {
      jumpUntil: 0,
      fireUntil: 0,
      leftFireUntil: 0,
      reloadUntil: 0,
      swapUntil: 0,
      modeUntil: 0,
      flashUntil: 0,
      stickyUntil: 0,
    };
    devicesSystem.gamepadInput = createGamepadInput({
      buttonThreshold: tuningSystem.CONTROLLER_TRIGGER_THRESHOLD,
      onPoll: (sample) => devicesSystem.controllerRecording?.sample(sample),
    });
    devicesSystem.INPUT_MODE = Object.freeze({
      TOUCH: 'touch',
      KEYBOARD_MOUSE: 'keyboardMouse',
      CONTROLLER: 'controller',
    });
    // Baseline once without consuming a user action. A first active pad
    // enters controller mode; its held confirm is still blocked until release.
    devicesSystem.gamepadFrame = devicesSystem.gamepadInput.poll();
    if (devicesSystem.gamepadFrame.console) settingsSystem?.activateConsoleGraphics?.();
    const preference=preferencesSystem?.preferences?.getItem('breachControllerPreferred');
    mousePreferred=preference==='0' && !xboxBrowser;
    controllerPreferred=!mousePreferred && (preference==='1' || xboxBrowser || devicesSystem.gamepadFrame.meaningful);
    if(controllerPreferred) preferencesSystem?.preferences?.setItem('breachControllerPreferred','1');
    consoleOwned = !mousePreferred && !!(devicesSystem.gamepadFrame.connected && (xboxBrowser || devicesSystem.gamepadFrame.console));
    const duplicateBrowserInput = (event) => {
      // Detect the first pad activation before the next frame, even when its
      // synthesized native event arrives first.
      if (!mousePreferred && !identitySystem.isTouch && !consoleControllerOwned() && (xboxBrowser || !/move$/.test(event.type)) &&
          (devicesSystem.gamepadInput.hasConsoleController() || devicesSystem.gamepadInput.hasActiveController())) {
        controllerPreferred=true;
        preferencesSystem?.preferences?.setItem('breachControllerPreferred','1');
        if(lifecycleSystem.shell) setActiveInputMode(devicesSystem.INPUT_MODE.CONTROLLER,{quiet:true});
      }
      // In controller mode, Edge's native event stream is never a second menu
      // input source, even if its user agent looks like desktop Edge.
      // With a disconnected controller the menu remains operable using a
      // real mouse to change the input preference.
      const disconnectedMenu = consoleControllerOwned() && !devicesSystem.gamepadFrame.connected &&
        (!lifecycleSystem.shell?.inMatch || lifecycleSystem.shell?.paused || lifecycleSystem.shell?.connecting) && !devicesSystem.gamepadInput.hasConnected() &&
        (lastGamepadKey === '' || (consoleMissingAt !== null && performance.now()-consoleMissingAt>=600));
      const blocked = consoleControllerOwned() && !disconnectedMenu
        ? consoleOwnsNativeInput(event,{textEntry:!!chatSystem.gameTextEditorTarget || !!chatSystem.chatOpen, allowTouch:identitySystem.isTouch && !xboxBrowser})
        : false;
      if (!blocked) return false;
      const reserved = browserReservedGameControl(event);
      devicesSystem.controllerRecording?.decision?.('native_blocked',{type:event.type,key:['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Escape','Tab',' ','PageUp','PageDown'].includes(event.key)?event.key:undefined});
      if (!reserved) event.preventDefault?.();
      event.stopImmediatePropagation?.();
      return true;
    };
    // Native keyboard bridge is registered before input configuration. The
    // predicate is consulted before graph dispatch, including focused buttons.
    widgetsSystem.tree.browserInputGuard=duplicateBrowserInput;
    for (const type of ['keydown','keyup']) globalThis.addEventListener?.(type,duplicateBrowserInput,{capture:true,passive:false});
    for (const type of ['pointerdown','pointerup','pointermove','mousedown','mouseup','mousemove','click','dblclick','wheel','contextmenu'])
      widgetsSystem.browserDocument.addEventListener(type,duplicateBrowserInput,{capture:true,passive:false});
    devicesSystem.activeInputMode = (consoleControllerOwned() || xboxBrowser || (!mousePreferred && (devicesSystem.gamepadFrame.meaningful || (controllerPreferred && devicesSystem.gamepadFrame.connected))))
      ? devicesSystem.INPUT_MODE.CONTROLLER
      : identitySystem.isTouch
        ? devicesSystem.INPUT_MODE.TOUCH
        : devicesSystem.INPUT_MODE.KEYBOARD_MOUSE;
    lastGamepadKey = devicesSystem.gamepadFrame.connected
      ? `${devicesSystem.gamepadFrame.index}:${devicesSystem.gamepadFrame.id}`
      : '';
    widgetsSystem.appRoot.dataset.inputMode = devicesSystem.activeInputMode;
  }
  Object.assign(devicesSystem, {
    controllerInputActive,
    consoleControllerOwned,
    mouseCaptureRequired,
    controllerInputPreferred,
    controllerInputLocked,
    useControllerInputPreference,
    touchGameplayControlsVisible,
    clearControllerGameplayInput,
    setActiveInputMode,
    activateTouchInputMode,
    suspendGameplayInput,
    touchRoleActive,
    fireInputHeld,
    updateGamepadInput,
    configureInput,
  });
}
