import { APP_VERSION, BUILD_ID } from '../game-config.js?v=4.14.139';
import { MATCH_STATUS, matchAllowsMovement } from '../gameplay-phase.js?v=4.14.139';
import { createSessionShell } from '../app-lifecycle.js?v=4.14.139';
import { createControllerRecording } from '../controller-recording.js?v=4.14.139';
export function installLifecycleSystem({
  widgetsSystem,
  loadoutSystem, frameSystem, navigationSystem,
  replaysSystem,
  builderSystem,
  graphicsSystem,
  infectionSystem,
  controlsSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  connectionSystem,
  matchSystem,
  feedbackSystem,
  soundSystem,
  diagnosticsSystem,
  lobbySystem,
  updatesSystem,
  rewardsSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  benchmarkSystem,
  lifecycleSystem,
  reticleSystem,
}) {
  let previousOwner;
  function handleShellState(state, reason) {
    if (reason === 'connection-start' || !state.connecting) navigationSystem?.cancelGameEntry?.();
    if (!state.panel && loadoutSystem?.matchEditorOpen) loadoutSystem.discardMatchLoadout();
    const playback = replaysSystem.replayPlayback;
    if (playback) {
      if (state.owner !== 'replay' || state.hidden) playback.coveredAt ??= performance.now();
      else if (playback.coveredAt != null) {
        playback.startedAt += performance.now() - playback.coveredAt;
        delete playback.coveredAt;
      }
    }
    if (previousOwner !== state.owner) {
      if (state.inMatch && !state.panel && state.owner !== 'rotate')
        frameSystem?.integratedMenu?.releaseMatchScreen?.();
      previousOwner = state.owner;
      hudSystem.invalidate?.();
      hudSystem.setDedicatedHudVisible?.(false);
      frameSystem?.nativeRenderer?.invalidate();
      controllerNavigationSystem.clearControllerUiFocus?.();
      if (state.owner !== 'rotate') {
        widgetsSystem.lobbyQuitConfirm?.classList.add('hide');
        if (chatSystem.gameTextEditorTarget) chatSystem.cancelGameTextEditor();
      }
    }
    if (benchmarkSystem.benchmark.active && !state.canPlay) {
      benchmarkSystem.benchmark.suspend();
      if (benchmarkSystem.benchmark.active.meta && !state.inMatch)
        benchmarkSystem.benchmark.finish('match left');
    }
    widgetsSystem.inputOwner.sync('shell-state');
    if (builderSystem.builderSession && !state.inBuilder) builderSystem.integratedMapBuilder?.suspend();
    if (chatSystem.chatOpen && (state.owner !== 'match'))
      void chatSystem.dismissChat({
        restorePointer: false,
      });
    if (state.owner === 'pause') lobbySystem.syncPauseContext();
    controlsSystem.$('resumeBtn').disabled =
      !graphicsSystem.graphicsContextAvailable || !!state.resumeOrientationBlocked;
    const fsBtn = controlsSystem.$('settingsFullscreenBtn');
    if (fsBtn) {
      const on = !!state.standalone || !!state.fullscreen;
      fsBtn.classList.toggle('active', on);
      fsBtn.setAttribute('aria-checked', String(on));
      fsBtn.setAttribute(
        'aria-label',
        state.standalone ? 'Fullscreen (app mode)' : on ? 'Exit fullscreen' : 'Enter fullscreen',
      );
      fsBtn.disabled = state.fullscreenPending || state.standalone || !state.fullscreenSupported;
    }
    const rotateFsBtn = controlsSystem.$('rotateFullscreenBtn');
    if (rotateFsBtn) {
      const supported = !!state.fullscreenSupported && !state.immersive;
      rotateFsBtn.textContent = state.fullscreenPending ? 'ENTERING FULLSCREEN…' : 'ENTER FULLSCREEN';
      rotateFsBtn.setAttribute('aria-label', 'Enter fullscreen');
      rotateFsBtn.classList.toggle('hide', !supported);
      rotateFsBtn.disabled = !supported || state.fullscreenPending;
      controlsSystem.$('rotateGate').dataset.inMatch = String(state.inMatch);
      controlsSystem.$('rotateGate').dataset.immersive = String(state.immersive);
    }
    const connectionCancel = controlsSystem.$('connectionCancelBtn');
    if (connectionCancel) {
      connectionCancel.classList.toggle(
        'hide',
        !connectionSystem.rejoin && (!connectionSystem.initialConnectionAttempt || state.inMatch),
      );
      const action = connectionSystem.rejoin ? (state.inMatch ? 'LEAVE MATCH' : 'LEAVE LOBBY') : 'CANCEL';
      if (connectionCancel.textContent !== action) connectionCancel.textContent = action;
    }
    if (
      (state.location === 'menu' || state.location === 'lobby') &&
      !state.orientationBlocked &&
      !widgetsSystem.tree.hidden
    )
      reticleSystem.startIntroMusic();
    else reticleSystem.stopIntroMusic();
    updatesSystem.maybeApplyPendingClientUpdate(state);
  }
  function handleViewportChange(metrics) {
    hudSystem.applyViewportSize(metrics);
  }
  function playerMovementActive() {
    return builderSystem.builderSession
      ? builderSystem.builderControlsAvailable()
      : !replaysSystem?.replayPresentation?.() && lifecycleSystem.shell.canPlay && matchAllowsMovement(matchSystem.matchState);
  }
  function playerPointerLocked() {
    return (
      (widgetsSystem.canvas.getRootNode().pointerLockElement ||
        widgetsSystem.tree.pointerLockElement ||
        widgetsSystem.tree.webkitPointerLockElement) === widgetsSystem.canvas
    );
  }
  function startSession() {
    lifecycleSystem.shell = createSessionShell({
      ownerDocument: widgetsSystem.tree,
      viewportElement: widgetsSystem.canvas,
      fullscreenTarget: widgetsSystem.browserDocument.body,
      root: widgetsSystem.appRoot,
      stage: widgetsSystem.gameStage,
      canvas: widgetsSystem.canvas,
      platform: identitySystem.platform,
      elements: {
        rotateStatus: controlsSystem.$('rotateStatus'),
        menu: widgetsSystem.menu,
        lobby: widgetsSystem.lobbyScreen,
        builder: controlsSystem.$('mapBuilderScreen'),
        rotate: widgetsSystem.rotateGate,
        connection: widgetsSystem.connectionOverlay,
        connectionText: widgetsSystem.connectionText,
        pause: widgetsSystem.pause,
        orientationMessage: controlsSystem.$('pauseOrientationMessage'),
        settings: controlsSystem.$('settingsPanel'),
        admin: controlsSystem.$('adminPanel'),
        loadout: controlsSystem.$('loadoutPanel'),
      },
      onSuspend: devicesSystem.suspendGameplayInput,
      onStateChange: handleShellState,
      onViewport: handleViewportChange,
      onPointerLockUnavailable: () => feedbackSystem.showToast('Mouse capture unavailable'),
      alternateInputReady: () =>
        !!replaysSystem?.replayPresentation?.() ||
        devicesSystem.controllerInputActive() ||
        chatSystem.chatOpen ||
        !!rewardsSystem.killstreakTargeting ||
        matchSystem.matchState.status === MATCH_STATUS.ENDED ||
        infectionSystem.infectionBuying(),
      pointerInputRequired: () => devicesSystem.mouseCaptureRequired(),
      matchPresentation: () => replaysSystem.replayPresentation?.() ? 'replay' :
        matchSystem.matchState.status === MATCH_STATUS.ENDED ? 'results' : '',
      gameplayAvailable: () => graphicsSystem.graphicsContextAvailable,
      gameplayOrientationRequired: () => true,
    });
    ({ w: hudSystem.viewW, h: hudSystem.viewH, dpr: hudSystem.viewDpr } = lifecycleSystem.shell.viewport);
    lifecycleSystem.shell.start();
    devicesSystem.controllerRecording = createControllerRecording({
      version: APP_VERSION,
      build: BUILD_ID,
      enabled: diagnosticsSystem.diagnosticsRecordingEnabled(),
      readContext: () => ({
        inputMode: devicesSystem.activeInputMode,
        scope: controllerNavigationSystem.controllerInputContext(),
        shellFocused: lifecycleSystem.shell.snapshot().focused,
        location: lifecycleSystem.shell.location,
        paused: lifecycleSystem.shell.paused,
        panel: lifecycleSystem.shell.panel,
        selectedController: devicesSystem.gamepadFrame.index,
        controllerConnected: devicesSystem.gamepadFrame.connected,
        controllerMapping: devicesSystem.gamepadFrame.mapping,
      }),
    });
    updatesSystem.startVersionWatcher();
    soundSystem.syncMusicUI();
    settingsSystem.syncPlayerSettingsUI();
  }
  Object.assign(lifecycleSystem, { playerMovementActive, playerPointerLocked, startSession });
}
