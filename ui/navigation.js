import {
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  loadoutClassById,
  DEFAULT_WORLD_SETTINGS,
  normalizeKillstreakSelection,
} from '../game-config.js?v=4.14.139';
import { MATCH_STATUS } from '../gameplay-phase.js?v=4.14.139';
export function installNavigationSystem({
  replaysSystem,
  widgetsSystem,
  graphicsSystem,
  librarySystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  moonSystem,
  controlsSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  loadoutSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  scoresSystem,
  feedbackSystem,
  traversalSystem,
  combatSystem,
  soundSystem,
  actorsSystem,
  lobbySystem,
  snapshotSystem,
  effectsSystem, rewardEffectsSystem, rewardsSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  lifecycleSystem,
  frameSystem,
  roomsSystem,
  modelsSystem,
  touchSystem,
  navigationSystem,
  equipmentSystem,
  reticleSystem,
}) {
  let lobbyQuitReturnFocusKey, leaveConfirmAction;
  lobbyQuitReturnFocusKey = '';
  leaveConfirmAction = 'leave';
  async function enterGame(snapshot = snapshotSystem.pendingGameSnapshot, { resetRound = false } = {}) {
    connectionSystem.finishInitialConnectionAttempt();
    reticleSystem.stopIntroMusic();
    lifecycleSystem.shell.beginConnection('Loading game…');
    const initialChoice = rulesSystem.currentGameMode() !== "infection" && matchSystem.matchState.status === MATCH_STATUS.WARMUP
      && matchSystem.serverNow() < matchSystem.matchState.warmupEndsAt
      ? { snapshot, picked: false } : null;
    loadoutSystem.loadingClassChoice = initialChoice;
    const socket = connectionSystem.socket, session=matchSystem.matchState.sessionId;
    const current = () =>
      navigationSystem.cancelGameEntry === cancel &&
      session===matchSystem.matchState.sessionId &&
      socket === connectionSystem.socket &&
      snapshot === snapshotSystem.pendingGameSnapshot &&
      lifecycleSystem.shell.connecting;
    let cancel;
    if (initialChoice) initialChoice.current = current;
    const cancelled = new Promise(resolve => {
      cancel = () => {
        if (loadoutSystem.loadingClassChoice === initialChoice) loadoutSystem.loadingClassChoice = null;
        resolve(false);
      };
      navigationSystem.cancelGameEntry = cancel;
    });
    // The connection timeout ends at welcome. Bound the separate engine load too.
    let timer,
      applying = false;
    try {
      const ready = await Promise.race([
        cancelled, graphicsSystem.prepareGameRuntime(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Engine startup timed out')), 30000);
        }),
      ]);
      if (!current()) return;
      if (!ready) throw new Error('3D engine unavailable');
      applying = true;
      if (!snapshotSystem.applyGameSnapshot(snapshot, { resetRound })) throw new Error('Missing match state');
      if (rulesSystem.currentGameMode() === 'moon')
        moonSystem.syncMoonSupply(moonSystem.moonSupplyData, true);
      await lifecycleSystem.shell.enterMatch();
      if (session!==matchSystem.matchState.sessionId || socket !== connectionSystem.socket || !lifecycleSystem.shell.inMatch) return;
      lobbySystem.syncPauseContext();
      roomsSystem.disableMenu(false);
      roomsSystem.setStatus('');
      const url = new URL(location.href);
      url.searchParams.set('room', sessionSystem.currentRoom);
      history.replaceState(null, '', url);
      hudSystem.onResize();
      if (initialChoice && !initialChoice.picked && matchSystem.matchState.status === MATCH_STATUS.WARMUP
        && matchSystem.serverNow() < matchSystem.matchState.warmupEndsAt) {
        loadoutSystem.startingClassPrompt = true;
        void loadoutSystem.openMatchLoadout();
      }
    } catch (error) {
      if (session!==matchSystem.matchState.sessionId || socket !== connectionSystem.socket || (!applying && !current())) return;
      console.error('Match startup failed.', error);
      leaveMatch();
      roomsSystem.setStatus('Could not start the match. Please try again.', 'error');
    } finally {
      if (loadoutSystem.loadingClassChoice === initialChoice) loadoutSystem.loadingClassChoice = null;
      if (navigationSystem.cancelGameEntry === cancel) navigationSystem.cancelGameEntry = null;
      clearTimeout(timer);
    }
  }
  function returnToLobby() {
    if (!lifecycleSystem.shell.inMatch) return;
    if (connectionSystem.socket?.readyState !== WebSocket.OPEN || !sessionSystem.currentRoom) {
      feedbackSystem.showToast('LOBBY CONNECTION UNAVAILABLE', {
        priority: 3,
        key: 'lobby-return-unavailable',
      });
      return;
    }
    const button = controlsSystem.$('leaveBtn');
    if (button) {
      button.disabled = true;
      const label = button.querySelector('span');
      if (label) label.textContent = 'Returning…';
    }
    connectionSystem.send({
      t: 'returnLobby',
    });
  }
  function lobbyQuitPromptOpen() {
    return !!widgetsSystem.lobbyQuitConfirm && !widgetsSystem.lobbyQuitConfirm.classList.contains('hide');
  }
  function openLobbyQuitConfirm() {
    if ((!lifecycleSystem.shell.inLobby && !lifecycleSystem.shell.inMatch) || !widgetsSystem.lobbyQuitConfirm)
      return false;
    leaveConfirmAction = lifecycleSystem.shell.inMatch && sessionSystem.isMatchAdmin ? 'return' : 'leave';
    const title = widgetsSystem.lobbyQuitConfirm.querySelector('h2');
    let copy = widgetsSystem.lobbyQuitConfirm.querySelector('p');
    if (!copy) {
      copy = widgetsSystem.uiNode('p');
      widgetsSystem.lobbyQuitConfirm.append(copy);
    }
    if (title)
      title.textContent =
        leaveConfirmAction === 'return'
          ? 'End match for everyone?'
          : lifecycleSystem.shell.inMatch
            ? 'Leave match?'
            : 'Leave lobby?';
    if (copy)
      copy.textContent =
        leaveConfirmAction === 'return'
          ? 'This ends the current match and returns everyone to the lobby.'
          : lifecycleSystem.shell.inMatch
            ? 'You will disconnect from this match.'
            : 'You will disconnect from this lobby.';
    controlsSystem.$('lobbyQuitLeaveBtn').textContent =
      leaveConfirmAction === 'return' ? 'END MATCH' : 'LEAVE';
    lobbyQuitReturnFocusKey = controllerNavigationSystem.controllerFocusKey(
      widgetsSystem.tree.activeElement || controllerNavigationSystem.controllerUiFocus,
    );
    controllerNavigationSystem.clearControllerUiEditing();
    widgetsSystem.lobbyQuitConfirm.classList.remove('hide');
    controllerNavigationSystem.clearControllerUiFocus();
    if (devicesSystem.controllerInputActive())
      requestAnimationFrame(() =>
        lobbyQuitPromptOpen() && controllerNavigationSystem.setControllerUiFocus(controlsSystem.$('lobbyQuitStayBtn')),
      );
    return true;
  }
  function closeLobbyQuitConfirm() {
    if (!lobbyQuitPromptOpen()) return false;
    const owner = lifecycleSystem.shell.owner, restore = lobbyQuitReturnFocusKey;
    lobbyQuitReturnFocusKey = '';
    widgetsSystem.lobbyQuitConfirm.classList.add('hide');
    controllerNavigationSystem.clearControllerUiFocus();
    if (devicesSystem.controllerInputActive())
      requestAnimationFrame(() => {
        if (owner !== lifecycleSystem.shell.owner || lobbyQuitPromptOpen()) return;
        const list = controllerNavigationSystem.controllerFocusableElements(),
          target =
            (restore && list.find((el) => controllerNavigationSystem.controllerFocusKey(el) === restore)) ||
            (lifecycleSystem.shell.inMatch
              ? controlsSystem.$('leaveBtn')
              : controlsSystem.$('lobbyLeaveBtn'));
        if (target) controllerNavigationSystem.setControllerUiFocus(target);
      });
    return true;
  }
  function confirmLobbyQuit() {
    if (widgetsSystem.lobbyQuitConfirm) widgetsSystem.lobbyQuitConfirm.classList.add('hide');
    lobbyQuitReturnFocusKey = '';
    if (leaveConfirmAction === 'return' && lifecycleSystem.shell.inMatch && sessionSystem.isMatchAdmin)
      returnToLobby();
    else {
      // Only a deliberate departure transfers ownership. A dropped socket
      // or a page refresh must keep the host's seat during recovery.
      if (sessionSystem.matchOwnerId===identitySystem.clientId && connectionSystem.socket?.readyState===WebSocket.OPEN)
        connectionSystem.send({t:'handoff'});
      leaveMatch();
    }
  }
  function leaveMatch() {
    connectionSystem.voice?.leave();
    connectionSystem.movementWatch.reset(false);
    connectionSystem.invalidateConnection();
    connectionSystem.rejoin = null;
    connectionSystem.reconnectAttempt = 0;
    scoresSystem.roomLastResult = null;
    frameSystem.integratedMenu.closeResults?.();
    frameSystem.integratedMenuAdapter?.presets?.clear();
    if (widgetsSystem.lobbyQuitConfirm) widgetsSystem.lobbyQuitConfirm.classList.add('hide');
    if (widgetsSystem.mapDeleteConfirm) widgetsSystem.mapDeleteConfirm.classList.add('hide');
    librarySystem.pendingMapDelete = null;
    lobbyQuitReturnFocusKey = '';
    connectionSystem.cancelInitialConnection('', {
      silent: true,
    });
    if (chatSystem.chatOpen)
      void chatSystem.dismissChat({
        restorePointer: false,
      });
    chatSystem.chatMessages.length = 0;
    connectionSystem.sessionNetwork.stop();
    lifecycleSystem.shell.leaveToMenu();
    roomsSystem.disableMenu(false);
    connectionSystem.serverClockOffset = 0;
    connectionSystem.lastPingLocalAt = 0;
    predictionSystem.resetLocalPredictionHistory();
    snapshotSystem.resetRemoteNetworkTiming();
    clearTimeout(connectionSystem.reconnectTimer);
    if (connectionSystem.socket) {
      try {
        connectionSystem.socket.close(1000, 'Left match');
      } catch {}
    }
    connectionSystem.socket = null;
    sessionSystem.currentRoom = '';
    sessionSystem.isMatchAdmin = false;
    sessionSystem.matchOwnerId = '';
    lobbySystem.lobbyParticipants.clear();
    snapshotSystem.pendingGameSnapshot = null;
    lobbySystem.resetLobbySetupSync();
    lobbySystem.lobbyMatchDraft = null;
    lobbySystem.lobbyMatchDirty = false;
    lobbySystem.lobbyMapDraft = '';
    lobbySystem.lobbyMapDirty = false;
    lobbySystem.lobbyLoadoutDraft = null;
    lobbySystem.lobbyClassDrafts = null;
    lobbySystem.lobbyLoadoutDirty = false;
    lobbySystem.lobbyLoadoutRevision = 0;
    lobbySystem.lobbyLoadoutAckRevision = 0;
    rulesSystem.applyWorldSettings(DEFAULT_WORLD_SETTINGS);
    infectionSystem.infectionVisuals.clear();
    infectionSystem.infectionActorStates.clear();
    infectionSystem.infectionEffectData = [];
    infectionSystem.infectionShopOpen = false;
    touchSystem.resetTouchInput();
    replaysSystem.clearReplayState();
    actorsSystem.clearRemotes();
    actorsSystem.clearTeammateDeathMarkers();
    effectsSystem.clearBullets();
    effectsSystem.clearRocketTrailPuffs();
    effectsSystem.clearThrowables();
    effectsSystem.clearSceneEffects();
    effectsSystem.clearSmokeClouds();
    rewardEffectsSystem.clearKillstreakFx();
    rewardsSystem.resetKillstreakClientState();
    soundSystem.resetScene();
    snapshotSystem.localDrive=null;
    movementSystem.keys.clear();
    moonSystem.clearMoonSupply();
    playerSystem.hp = 100;
    infectionSystem.localInfected = false;
    infectionSystem.localCash = infectionSystem.localArmor = 0;
    infectionSystem.localMaxHp = 100;
    playerSystem.wastedUntil = 0;
    sessionSystem.godMode = false;
    sessionSystem.pendingTeam = '';
    matchSystem.matchState = matchSystem.normalizeClientMatch(null);
    matchSystem.matchCustom = false;
    gearSystem.loadoutClasses = normalizeLoadoutClasses(identitySystem.preferredLoadoutClasses);
    gearSystem.activeClassId = normalizeLoadoutClassId(identitySystem.preferredActiveClassId);
    gearSystem.pendingClassId = '';
    gearSystem.killstreakSelection = normalizeKillstreakSelection(
      identitySystem.preferredKillstreakSelection,
    );
    lobbySystem.lobbyKillstreakDraft = null;
    lobbySystem.lobbyKillstreakRevision = 0;
    lobbySystem.lobbyKillstreakAckRevision = 0;
    lobbySystem.lobbyKillstreakSyncPending = false;
    {
      const c = loadoutClassById(gearSystem.loadoutClasses, gearSystem.activeClassId);
      gearSystem.primaryWeapon = c.primaryWeapon;
      gearSystem.secondaryWeapon = c.secondaryWeapon;
      gearSystem.primaryAttachments = {
        ...c.primaryAttachments,
      };
      gearSystem.secondaryAttachments = {
        ...c.secondaryAttachments,
      };
      gearSystem.tacticalEquipment = c.tactical;
      gearSystem.lethalEquipment = c.lethal;
      gearSystem.activeMelee=c.melee;
    }
    gearSystem.pendingLoadout = null;
    playerSystem.currentWeapon = gearSystem.primaryWeapon;
    movementSystem.crouchWanted = false;
    movementSystem.crouched = false;
    movementSystem.crouchBlend = 0;
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    movementSystem.viewFeetY = NaN;
    playerSystem.verticalVelocity = playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    playerSystem.lastGroundedAt = 0;
    playerSystem.jumpBufferedUntil = 0;
    combatSystem.resetRecoilBookkeeping();
    combatSystem.resetShotHistory();
    traversalSystem.resetTraversal();
    playerSystem.ammo = tuningSystem.freshClientAmmo();
    playerSystem.equipment = tuningSystem.freshClientEquipment(
      gearSystem.tacticalEquipment,
      gearSystem.lethalEquipment,
    );
    connectionSystem.lastStateSent = 0;
    predictionSystem.lastSentState = {
      x: NaN,
      y: NaN,
      z: NaN,
      yaw: NaN,
      pitch: NaN,
      ads: false,
      adsAmount: 0,
      crouched: false,
      sprinting: false,
      sliding: false,
      grounded: true,
      moveX: 0,
      moveZ: 0,
      ladderId: '',
      ladderMove: 0,
    };
    playerSystem.pendingWeapon = '';
    playerSystem.clearReload();
    soundSystem.weaponSwapStartedAt = 0;
    soundSystem.deathAnimStartedAt = 0;
    soundSystem.localMoveAmount = 0;
    soundSystem.landingKick = 0;
    soundSystem.nextFootstepAt = 0;
    soundSystem.footstepSide = 0;
    soundSystem.shotgunPumpStartedAt = 0;
    soundSystem.shotgunPumpSoundPlayed = false;
    playerSystem.fireReadyAt = gearSystem.freshClientFireReady();
    combatSystem.battleRifleCycleStartedAt = 0;
    devicesSystem.akimboReadyAt = {
      left: 0,
      right: 0,
    };
    devicesSystem.akimboLeftCycleStartedAt = devicesSystem.akimboRightCycleStartedAt = 0;
    devicesSystem.akimboCycleSoundPlayed = {
      left: false,
      right: false,
    };
    combatSystem.clearFireInput();
    opticsSystem.resetSniperBreath();
    predictionSystem.localEquipmentCooldownUntil = 0;
    connectionSystem.lastSimHeartbeat = 0;
    equipmentSystem.cancelEquipmentAction();
    feedbackSystem.killFeed.length = 0;
    feedbackSystem.bloodSplats.length = 0;
    feedbackSystem.damageIndicators.length = 0;
    playerSystem.flashUntil = playerSystem.flashPeakUntil = 0;
    feedbackSystem.hurtUntil = feedbackSystem.hitUntil = 0;
    feedbackSystem.hitPulse = null;
    feedbackSystem.blastFeedbackUntil =
      feedbackSystem.blastFeedbackPower =
      feedbackSystem.blastFeedbackSeed =
        0;
    playerSystem.lastShotVisualAt = 0;
    scoresSystem.myStats = {
      kills: 0,
      deaths: 0,
    };
    scoresSystem.scoreboardOpen = false;
    feedbackSystem.headshotUntil = 0;
    feedbackSystem.announcerCurrent = null;
    feedbackSystem.announcerQueue.length = 0;
    feedbackSystem.clearToastNotifications();
    equipmentSystem.setAim(false);
    modelsSystem.syncLocalWeaponModel();
    const url = new URL(location.href);
    url.searchParams.delete('room');
    history.replaceState(null, '', url);
    roomsSystem.refreshMatches();
  }
  function openPause() {
    if (replaysSystem.replayPresentation?.()) return;
    if (
      !lifecycleSystem.shell.inMatch ||
      lifecycleSystem.shell.paused ||
      matchSystem.matchState.status === MATCH_STATUS.ENDED
    )
      return;
    lifecycleSystem.shell.pause('user-pause');
  }
  async function copyInvite() {
    const url = new URL(location.href);
    url.searchParams.set('room', sessionSystem.currentRoom);
    try {
      await navigator.clipboard.writeText(url.toString());
      feedbackSystem.showToast('Invite copied');
    } catch {
      feedbackSystem.showToast(`Match code: ${sessionSystem.currentRoom}`);
    }
  }
  Object.assign(navigationSystem, {
    enterGame,
    returnToLobby,
    lobbyQuitPromptOpen,
    openLobbyQuitConfirm,
    closeLobbyQuitConfirm,
    confirmLobbyQuit,
    leaveMatch,
    openPause,
    copyInvite,
  });
}
