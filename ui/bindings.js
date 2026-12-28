import { displayedKillstreaks } from '../game-config.js?v=4.14.120';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.120';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.120';
export function installBindingsSystem({
  replaysSystem,
  widgetsSystem,
  builderSystem,
  graphicsSystem,
  librarySystem,
  rulesSystem,
  infectionSystem,
  controlsSystem,
  loadoutSystem,
  adminSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  soundSystem,
  diagnosticsSystem,
  lobbySystem,
  rewardsSystem,
  devicesSystem,
  chatSystem,
  minimapSystem,
  lifecycleSystem,
  overlaysSystem,
  frameSystem,
  roomsSystem,
  controllerSystem,
  bindingsSystem,
  touchSystem,
  navigationSystem,
  equipmentSystem,
  actionsSystem,
}) {
  function bindUI() {
    const menuShell = controlsSystem.$('menuShell');
    const setDeployMode = (mode) => {
      const next = ['create', 'join', 'live'].includes(mode) ? mode : 'create';
      menuShell.dataset.deployMode = 'play';
      for (const tab of widgetsSystem.deployTabs) {
        tab.hidden = true;
        tab.classList.toggle('active', tab.dataset.deployTab === next);
      }
      for (const view of widgetsSystem.deployViews) {
        view.hidden = false;
        view.inert = false;
        view.setAttribute('aria-hidden', 'false');
      }
      if (next !== 'join') roomsSystem.setStatus('');
      if (next === 'live') void roomsSystem.refreshMatches();
    };
    for (const tab of widgetsSystem.deployTabs)
      tab.addEventListener('click', () => setDeployMode(tab.dataset.deployTab));
    setDeployMode(identitySystem.requestedRoom ? 'join' : 'create');
    lobbySystem.bindSubTabs(
      '[data-settings-tab]',
      '[data-settings-page]',
      'data-settings-tab',
      'data-settings-page',
      'controls',
    );
    lobbySystem.bindSubTabs(
      '[data-lobby-cheat-tab]',
      '[data-lobby-cheat-page]',
      'data-lobby-cheat-tab',
      'data-lobby-cheat-page',
      'gameplay',
    );
    controlsSystem.$('nativePlayTab')?.addEventListener('click', () => {
      setDeployMode('live');
    });
    controlsSystem.$('nativeLoadoutTab')?.addEventListener('click', loadoutSystem.openMatchLoadout);
    controlsSystem.$('nativeBuilderTab')?.addEventListener('click', actionsSystem.openBuilder);
    controlsSystem.$('nativeSettingsTab')?.addEventListener('click', settingsSystem.openPlayerSettings);
    controlsSystem.$('nativeLobbyBackBtn')?.addEventListener('click', navigationSystem.openLobbyQuitConfirm);
    controlsSystem.$('nativeManageBotsBtn')?.addEventListener('click', () => {
      widgetsSystem.lobbyRoster.dataset.manageBots = String(
        widgetsSystem.lobbyRoster.dataset.manageBots !== 'true',
      );
      requestAnimationFrame(() =>
        widgetsSystem.lobbyRoster.querySelector('[data-lobby-bot-step]:not([disabled])')?.focus(),
      );
    });
    controlsSystem.$('nativeChangeTeamBtn')?.addEventListener('click', () => {
      widgetsSystem.lobbyRoster.dataset.changeTeam = String(
        widgetsSystem.lobbyRoster.dataset.changeTeam !== 'true',
      );
      requestAnimationFrame(() =>
        widgetsSystem.lobbyRoster.querySelector('[data-lobby-team-choice]:not([disabled])')?.focus(),
      );
    });
    controlsSystem
      .$('nativeEditMatchBtn')
      ?.addEventListener('click', () => lobbySystem.switchLobbySide('match'));
    controlsSystem.$('nativeChangeMapBtn')?.addEventListener('click', () => lobbySystem.switchLobbySide('map'));
    controlsSystem
      .$('nativeLobbyLoadoutTab')
      ?.addEventListener('click', () => lobbySystem.switchLobbySide('loadout'));
    controlsSystem
      .$('nativeLobbyBuilderTab')
      ?.addEventListener('click', () => void builderSystem.openIntegratedMapBuilder());
    controlsSystem
      .$('nativeLoadoutEditBtn')
      ?.addEventListener('click', () => lobbySystem.switchLobbySide('loadout'));
    controlsSystem
      .$('nativeClassesTab')
      ?.addEventListener('click', () => lobbySystem.switchLobbySide('loadout'));
    controlsSystem.$('createBtn').addEventListener('click', roomsSystem.createMatch);
    controlsSystem.$('refreshBtn').addEventListener('click', actionsSystem.refreshRooms);
    controlsSystem.$('musicBtn').addEventListener('click', () => {
      soundSystem.ensureAudio();
      soundSystem.toggleMasterMute();
    });
    controlsSystem.$('settingsBtn').addEventListener('click', settingsSystem.openPlayerSettings);
    controlsSystem.$('lobbySettingsBtn').addEventListener('click', settingsSystem.openPlayerSettings);
    controlsSystem.$('pauseSettingsBtn').addEventListener('click', settingsSystem.openPlayerSettings);
    controlsSystem.$('pauseLoadoutBtn').addEventListener('click', loadoutSystem.openMatchLoadout);
    controlsSystem.$('nativePausePlayersBtn')?.addEventListener('click', adminSystem.openPlayerRoster);
    controlsSystem.$('nativeRosterTeamBtn')?.addEventListener('click', actionsSystem.switchTeam);
    controlsSystem.$('loadoutCloseBtn').addEventListener('click', loadoutSystem.closeMatchLoadout);
    for (const btn of widgetsSystem.matchPrimaryButtons)
      btn.addEventListener('click', () =>
        loadoutSystem.setMatchLoadoutDraft({
          primaryWeapon: btn.dataset.matchPrimaryChoice,
        }),
      );
    for (const btn of widgetsSystem.matchSecondaryButtons)
      btn.addEventListener('click', () =>
        loadoutSystem.setMatchLoadoutDraft({
          secondaryWeapon: btn.dataset.matchSecondaryChoice,
        }),
      );
    for (const btn of widgetsSystem.matchTacticalButtons)
      btn.addEventListener('click', () =>
        loadoutSystem.setMatchLoadoutDraft({
          tactical: btn.dataset.matchTacticalChoice,
        }),
      );
    for (const btn of widgetsSystem.matchLethalButtons)
      btn.addEventListener('click', () =>
        loadoutSystem.setMatchLoadoutDraft({
          lethal: btn.dataset.matchLethalChoice,
        }),
      );
    controlsSystem.$('settingsCloseBtn').addEventListener('click', settingsSystem.closePlayerSettings);
    controlsSystem.$('settingsFullscreenBtn').addEventListener('click', async () => {
      soundSystem.ensureAudio();
      if (lifecycleSystem.shell.fullscreen) await lifecycleSystem.shell.exitFullscreenFromGesture();
      else await lifecycleSystem.shell.enterFullscreenFromGesture();
    });
    for (const version of widgetsSystem.tree.querySelectorAll('[data-app-version]'))
      version.addEventListener('click', settingsSystem.registerDeveloperVersionTap);
    controlsSystem.$('rotateFullscreenBtn')?.addEventListener('click', async () => {
      soundSystem.ensureAudio();
      await lifecycleSystem.shell.enterFullscreenFromGesture();
    });
    controlsSystem.$('connectionCancelBtn')?.addEventListener('click', connectionSystem.cancelConnectionScreen);
    controlsSystem.$('settingsResetBtn').addEventListener('click', settingsSystem.resetPlayerSettings);
    controlsSystem.$('playerMasterMute')?.addEventListener('click', soundSystem.toggleMasterMute);
    for (const [id, key] of [
      ['playerLookSensitivity', 'lookSensitivity'],
      ['playerAdsSensitivity', 'adsSensitivity'],
      ['playerControllerLookSensitivity', 'controllerLookSensitivity'],
      ['playerControllerAdsSensitivity', 'controllerAdsSensitivity'],
      ['playerTouchAdsSensitivity', 'touchAdsSensitivity'],
      ['playerTouchSensitivity', 'touchSensitivity'],
      ['playerControllerVerticalSensitivity', 'controllerVerticalSensitivity'],
      ['playerControllerMoveDeadzone', 'controllerMoveDeadzone'],
      ['playerControllerLookDeadzone', 'controllerLookDeadzone'],
      ['playerMasterVolume', 'masterVolume'],
      ['playerSfxVolume', 'sfxVolume'],
      ['playerMusicVolume', 'musicVolume'],
    ])
      controlsSystem.$(id)?.addEventListener('input', () => settingsSystem.stagePlayerSettingFromUI(id, key));
    controlsSystem
      .$('playerGraphics')
      .addEventListener('change', () =>
        settingsSystem.savePlayerChoice('graphics', controlsSystem.$('playerGraphics').value),
      );
    controlsSystem
      .$('playerControllerResponseCurve')
      ?.addEventListener('change', () =>
        settingsSystem.savePlayerChoice(
          'controllerResponseCurve',
          controlsSystem.$('playerControllerResponseCurve').value,
        ),
      );
    controlsSystem
      .$('playerControllerAimAssist')
      ?.addEventListener('click', () =>
        settingsSystem.savePlayerChoice(
          'controllerAimAssist',
          settingsSystem.playerSettings.controllerAimAssist === 'off' ? 'on' : 'off',
        ),
      );
    controlsSystem
      .$('diagnosticsExportBtn')
      ?.addEventListener('click', diagnosticsSystem.exportDiagnosticsRecording);
    widgetsSystem.chatSendBtn.addEventListener('click', chatSystem.submitChat);
    for (const channel of ['team', 'all']) {
      const btn = widgetsSystem.uiNode('button', channel.toUpperCase());
      btn.id = 'chatChannel-' + channel;
      btn.addEventListener('click', () => {
        if (channel === 'team' && !rulesSystem.currentModeSpec().teamBased) return;
        chatSystem.chatChannel = channel;
        chatSystem.renderChatDraft();
      });
      widgetsSystem.chatComposer.append(btn);
    }
    widgetsSystem.chatKeyboard.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-chat-char],[data-chat-action]');
      if (!btn || !chatSystem.chatOpen) return;
      e.preventDefault();
      chatSystem.handleChatKeyboardButton(btn);
    });
    controlsSystem.$('joinBtn').addEventListener('click', actionsSystem.joinByCode);
    widgetsSystem.nameInput.addEventListener('click', actionsSystem.editName);
    widgetsSystem.nameInput.addEventListener('change', identitySystem.commitPlayerName);
    widgetsSystem.codeInput.addEventListener('click', actionsSystem.enterCode);
    widgetsSystem.gameTextKeyboard?.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-editor-char],[data-editor-action]');
      if (btn) {
        e.preventDefault();
        chatSystem.handleGameTextEditorButton(btn);
      }
    });
    controlsSystem.$('resumeBtn').addEventListener('click', touchSystem.resumeFromGesture);
    controlsSystem.$('copyBtn').addEventListener('click', navigationSystem.copyInvite);
    controlsSystem
      .$('pauseDiagnosticsBtn')
      ?.addEventListener('click', diagnosticsSystem.exportDiagnosticsRecording);
    controlsSystem.$('teamSwitchBtn').addEventListener('click', actionsSystem.switchTeam);
    controlsSystem.$('adminBtn').addEventListener('click', actionsSystem.showHostOptions);
    controlsSystem.$('adminCancelBtn').addEventListener('click', adminSystem.closeAdminPanel);
    controlsSystem.$('adminBotDifficulty')?.addEventListener('change', adminSystem.syncAdminBotDraftSummary);
    const adminTabs = [...widgetsSystem.tree.querySelectorAll('[data-admin-tab]')];
    for (const tab of adminTabs) {
      tab.addEventListener('click', () => adminSystem.switchAdminTab(tab.dataset.adminTab));
      tab.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const tabs = adminSystem.availableAdminTabs();
        if (!tabs.includes(tab) || !tabs.length) return;
        e.preventDefault();
        const current = tabs.indexOf(tab),
          next =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? tabs.length - 1
                : (current + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
        adminSystem.switchAdminTab(tabs[next].dataset.adminTab);
      });
    }
    controlsSystem.$('leaveBtn').addEventListener('click', navigationSystem.openLobbyQuitConfirm);
    controlsSystem.$('lobbyLeaveBtn').addEventListener('click', navigationSystem.openLobbyQuitConfirm);
    controlsSystem.$('lobbyQuitStayBtn')?.addEventListener('click', navigationSystem.closeLobbyQuitConfirm);
    controlsSystem.$('lobbyQuitLeaveBtn')?.addEventListener('click', navigationSystem.confirmLobbyQuit);
    controlsSystem.$('lobbyCopyBtn').addEventListener('click', navigationSystem.copyInvite);
    for (const tab of widgetsSystem.lobbySideTabs)
      tab.addEventListener('click', () => lobbySystem.switchLobbySide(tab.dataset.lobbySideTab));
    controlsSystem.$('lobbyGodModeToggle')?.addEventListener('click', () => {
      if (sessionSystem.isMatchAdmin && connectionSystem.socket?.readyState === WebSocket.OPEN)
        connectionSystem.send({
          t: 'god',
          enabled: !sessionSystem.godMode,
        });
    });
    lobbySystem.switchLobbySide('players');
    for (const btn of widgetsSystem.lobbyPrimaryButtons)
      btn.addEventListener('click', () =>
        lobbySystem.setLobbyLoadoutDraft({
          primaryWeapon: btn.dataset.lobbyPrimaryChoice,
        }),
      );
    for (const btn of widgetsSystem.lobbySecondaryButtons)
      btn.addEventListener('click', () =>
        lobbySystem.setLobbyLoadoutDraft({
          secondaryWeapon: btn.dataset.lobbySecondaryChoice,
        }),
      );
    for (const btn of widgetsSystem.lobbyTacticalButtons)
      btn.addEventListener('click', () =>
        lobbySystem.setLobbyLoadoutDraft({
          tactical: btn.dataset.lobbyTacticalChoice,
        }),
      );
    for (const btn of widgetsSystem.lobbyLethalButtons)
      btn.addEventListener('click', () =>
        lobbySystem.setLobbyLoadoutDraft({
          lethal: btn.dataset.lobbyLethalChoice,
        }),
      );
    for (const btn of widgetsSystem.lobbyModeButtons)
      btn.addEventListener('click', () => lobbySystem.setLobbyModeDraft(btn.dataset.lobbyModeChoice));
    for (const el of [
      widgetsSystem.lobbyBotDifficulty,
      widgetsSystem.lobbyScoreLimit,
      widgetsSystem.lobbyTimeLimit,
      widgetsSystem.lobbyMinimapMode,
      widgetsSystem.lobbyMod,
    ])
      el.addEventListener('input', lobbySystem.updateLobbyMatchDraftFromControls);
    for (const root of [controlsSystem.$('adminGameplay'), controlsSystem.$('adminAdvanced')])
      root?.addEventListener('change', (e) => {
        if (e.target?.id?.startsWith('set'))
          frameSystem.integratedMenuAdapter.hostValue(e.target.id, Number(e.target.value));
      });
    for (const btn of widgetsSystem.lobbyMapButtons)
      btn.addEventListener('click', () => lobbySystem.setLobbyMapDraft(btn.dataset.lobbyMapChoice));
    controlsSystem.$('lobbyEditMapBtn')?.addEventListener('click', actionsSystem.editMap);
    controlsSystem.$('lobbyDeleteMapBtn')?.addEventListener('click', librarySystem.openMapDeleteConfirm);
    controlsSystem.$('mapDeleteCancelBtn')?.addEventListener('click', librarySystem.closeMapDeleteConfirm);
    controlsSystem
      .$('mapDeleteConfirmBtn')
      ?.addEventListener('click', () => void librarySystem.confirmMapDelete());
    widgetsSystem.tree.querySelectorAll('[data-map-gallery-tab]').forEach((btn) =>
      btn.addEventListener('click', () => {
        librarySystem.mapGalleryTab = btn.dataset.mapGalleryTab === 'mine' ? 'mine' : 'official';
        widgetsSystem.tree
          .querySelectorAll('[data-map-gallery-tab]')
          .forEach((x) => x.classList.toggle('active', x === btn));
        if (librarySystem.mapGalleryTab === 'mine')
          void librarySystem.refreshMapLibrary({
            quiet: true,
          });
        librarySystem.renderMapGallery();
      }),
    );
    void librarySystem.refreshMapLibrary({
      quiet: true,
    });
    lobbySystem.updateCustomMapLobbyUi();
    controlsSystem.$('lobbyStartBtn').addEventListener('click', actionsSystem.startMatch);
    widgetsSystem.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      graphicsSystem.graphicsContextAvailable = false;
      lifecycleSystem.shell.pause('graphics');
      feedbackSystem.showToast('GRAPHICS INTERRUPTED · WAIT FOR RECOVERY');
    });
    widgetsSystem.canvas.addEventListener('webglcontextrestored', () => {
      graphicsSystem.graphicsContextAvailable = true;
      lifecycleSystem.shell.render('graphics-restored');
      hudSystem.onResize();
      hudSystem.invalidate();
      feedbackSystem.showToast('GRAPHICS RESTORED · RESUME WHEN READY');
    });
    widgetsSystem.canvas.addEventListener('contextmenu', (e) => { if (!devicesSystem.consoleControllerOwned()) e.preventDefault(); });
    widgetsSystem.canvas.addEventListener('pointerdown', touchSystem.onCanvasPointerDown, {
      passive: false,
    });
    widgetsSystem.canvas.addEventListener('pointermove', touchSystem.onCanvasPointerMove, {
      passive: false,
    });
    widgetsSystem.canvas.addEventListener('pointerup', touchSystem.onCanvasPointerEnd, {
      passive: false,
    });
    widgetsSystem.canvas.addEventListener('pointercancel', touchSystem.onCanvasPointerEnd, {
      passive: false,
    });
    widgetsSystem.canvas.addEventListener('lostpointercapture', touchSystem.onCanvasPointerEnd);
    const suppressNativeUI = (e) => {
      if (e.type==='contextmenu' && devicesSystem.consoleControllerOwned()) return;
      if (!chatSystem.isEditableTarget(e.target)) {
        e.preventDefault();
        const sel = window.getSelection?.();
        if (sel) sel.removeAllRanges();
      }
    };
    widgetsSystem.tree.addEventListener('contextmenu', suppressNativeUI, {
      capture: true,
    });
    widgetsSystem.tree.addEventListener('gesturestart', suppressNativeUI, {
      passive: false,
      capture: true,
    });
    widgetsSystem.tree.addEventListener('gesturechange', suppressNativeUI, {
      passive: false,
      capture: true,
    });
    widgetsSystem.tree.addEventListener('gestureend', suppressNativeUI, {
      passive: false,
      capture: true,
    });
    widgetsSystem.tree.addEventListener('mousemove', (e) => {
      if(rewardsSystem.killstreakTargeting?.devourerId&&lifecycleSystem.playerMovementActive()&&lifecycleSystem.playerPointerLocked()){
        const sens=settingsSystem.playerSettings.lookSensitivity;rewardsSystem.lookDevourer(e.movementX*.0023*sens,e.movementY*.002*sens);return;
      }
      if (
        chatSystem.chatOpen ||
        scoresSystem.scoreboardOpen ||
        rewardsSystem.killstreakTargeting ||
        infectionSystem.infectionBuying() ||
        !lifecycleSystem.playerMovementActive() ||
        playerSystem.hp <= 0 ||
        !lifecycleSystem.playerPointerLocked()
      )
        return;
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0.01)
        devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.KEYBOARD_MOUSE, {
          quiet: true,
        });
      const beforePitch = playerSystem.pitch,
        sens = controllerSystem.aimSensitivityScale() * settingsSystem.playerSettings.lookSensitivity;
      controllerSystem.applyPlayerAimDelta(-e.movementX * 0.0023 * sens, -e.movementY * 0.002 * sens);
      if (
        diagnosticsSystem.diagnosticsRecordingEnabled() &&
        devicesSystem.fireInputHeld() &&
        Math.abs(playerSystem.pitch - beforePitch) > 0.02
      )
        diagnosticsSystem.diagnosticsRecordEvent('mouse_look', {
          dx: diagnosticsSystem.diagnosticsRound(e.movementX, 2),
          dy: diagnosticsSystem.diagnosticsRound(e.movementY, 2),
          pitchDelta: diagnosticsSystem.diagnosticsRound(playerSystem.pitch - beforePitch),
        });
    });
    widgetsSystem.tree.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isTrusted) return;
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          devicesSystem.activateTouchInputMode();
          // A tap on a phone menu must not disconnect its paired controller.
          if(devicesSystem.controllerInputActive() && e.target !== widgetsSystem.canvas) return;
          devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.TOUCH, {
            quiet: true,
          });
        } else if (e.pointerType === 'mouse' && !e.sourceCapabilities?.firesTouchEvents)
          devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.KEYBOARD_MOUSE, {
            quiet: true,
          });
      },
      {
        capture: true,
        passive: true,
      },
    );
    widgetsSystem.tree.addEventListener('keydown', (e) => {
      const owner = lifecycleSystem.shell.owner;
      if (owner === 'connection' || owner === 'rotate') {
        if (owner === 'connection' && e.code === 'Escape' && !e.repeat && frameSystem.integratedMenu.back())
          e.preventDefault();
        return;
      }
      if (owner === 'replay') {
        if (e.isTrusted) devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.KEYBOARD_MOUSE, {quiet:true});
        if (!e.repeat && e.code === 'Space' && replaysSystem.replayPresentation().canSkip)
          replaysSystem.skipReplayPlayback();
        e.preventDefault();
        return;
      }
      if (chatSystem.gameTextEditorTarget) {
        chatSystem.handlePhysicalGameTextKey(e);
        return;
      }
      if (overlaysSystem.matchCanvasHandleKey(e) || owner === 'results') return;
      if (
        lifecycleSystem.shell.canPlay &&
        rulesSystem.currentGameMode() === 'infection' &&
        !infectionSystem.localInfected &&
        !chatSystem.chatOpen &&
        e.code === 'KeyH' &&
        !e.repeat
      ) {
        e.preventDefault();
        infectionSystem.infectionAction('ping');
        return;
      }
      if (
        lifecycleSystem.shell.canPlay && !chatSystem.chatOpen &&
        !e.repeat &&
        rulesSystem.currentGameMode() === 'infection' &&
        ['buy', 'active'].includes(matchSystem.matchState.infectionPhase) &&
        playerSystem.hp > 0
      ) {
        if (e.code === 'KeyE') {
          e.preventDefault();
          infectionSystem.infectionAction('build');
          return;
        }
        if (e.code === 'KeyH') {
          e.preventDefault();
          infectionSystem.infectionAction('ping');
          return;
        }
        if (e.code === 'KeyB' && infectionSystem.atInfectionSupply()) {
          e.preventDefault();
          infectionSystem.openInfectionSupply();
          return;
        }
        if (['KeyG', 'KeyQ', 'KeyF'].includes(e.code)) {
          e.preventDefault();
          infectionSystem.infectionAction(infectionSystem.localInfected ? 'ability' : 'frost');
          return;
        }
      }
      if (
        lifecycleSystem.shell.canPlay && infectionSystem.infectionBuying() &&
        !chatSystem.chatOpen &&
        !e.repeat &&
        /^Digit[1-6]$/.test(e.code)
      ) {
        e.preventDefault();
        infectionSystem.buyInfectionItem(Number(e.code.slice(-1)) - 1);
        return;
      }
      if (chatSystem.chatOpen) {
        chatSystem.handlePhysicalChatKey(e);
        return;
      }
      if (librarySystem.mapDeletePromptOpen() && e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        librarySystem.closeMapDeleteConfirm();
        return;
      }
      if (navigationSystem.lobbyQuitPromptOpen() && e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        navigationSystem.closeLobbyQuitConfirm();
        return;
      }
      if (chatSystem.isEditableTarget(e.target)) return;
      if (rewardsSystem.killstreakTargeting) {
        if (e.code === 'Escape' && !e.repeat) {
          e.preventDefault();
          rewardsSystem.closeKillstreakTargeting({ recapture: true });
          return;
        }
        if (e.code === 'Enter' && !e.repeat) {
          e.preventDefault();
          rewardsSystem.confirmKillstreakTarget({ recapture: true });
          return;
        }
        if(rewardsSystem.killstreakTargeting.devourerId||rewardsSystem.killstreakTargeting.pendingWorm){
          if(e.code==='Space'&&!e.repeat){e.preventDefault();rewardsSystem.attackDevourer();return;}
          if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){movementSystem.keys.add(e.code);e.preventDefault();}
          return;
        }
        const step = e.shiftKey ? 5 : 2;
        if (
          !e.repeat ||
          ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)
        ) {
          const limit = minimapSystem.minimapWorldLimit();
          if (e.code === 'ArrowUp' || e.code === 'KeyW')
            rewardsSystem.killstreakTargeting.z = Math.max(-limit, rewardsSystem.killstreakTargeting.z - step);
          else if (e.code === 'ArrowDown' || e.code === 'KeyS')
            rewardsSystem.killstreakTargeting.z = Math.min(limit, rewardsSystem.killstreakTargeting.z + step);
          else if (e.code === 'ArrowLeft' || e.code === 'KeyA')
            rewardsSystem.killstreakTargeting.x = Math.max(-limit, rewardsSystem.killstreakTargeting.x - step);
          else if (e.code === 'ArrowRight' || e.code === 'KeyD')
            rewardsSystem.killstreakTargeting.x = Math.min(limit, rewardsSystem.killstreakTargeting.x + step);
          else return;
          rewardsSystem.killstreakTargeting.chosen = true;
          e.preventDefault();
          hudSystem.invalidate();
          return;
        }
      }
      if (e.isTrusted)
        devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.KEYBOARD_MOUSE, {
          quiet: true,
        });
      if (
        e.code === 'Enter' &&
        !e.repeat &&
        lifecycleSystem.shell.inMatch &&
        !lifecycleSystem.shell.paused &&
        !lifecycleSystem.shell.panel
      ) {
        e.preventDefault();
        chatSystem.openChat();
        return;
      }
      if (
        e.code === 'Escape' &&
        !e.repeat &&
        (lifecycleSystem.shell.inLobby || lifecycleSystem.shell.panel || !lifecycleSystem.shell.inMatch) &&
        frameSystem.integratedMenu.back()
      ) {
        e.preventDefault();
        return;
      }
      if (e.code === 'Escape' && !e.repeat && lifecycleSystem.shell.panel) {
        e.preventDefault();
        if (lifecycleSystem.shell.panel === SHELL_PANEL.SETTINGS) {
          settingsSystem.closePlayerSettings();
          return;
        }
        if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) {
          adminSystem.closeAdminPanel();
          return;
        }
        if (lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT) {
          if (loadoutSystem.loadoutWorkspaceMode.match === 'item') {
            loadoutSystem.setLoadoutWorkspaceMode('match', 'class', {
              ensurePreview: false,
            });
            return;
          }
          if (loadoutSystem.loadoutWorkspaceMode.match === 'class') {
            loadoutSystem.setLoadoutWorkspaceMode('match', 'classes', {
              ensurePreview: false,
            });
            return;
          }
          loadoutSystem.closeMatchLoadout();
          return;
        }
      }
      if (
        e.code === 'Escape' &&
        !e.repeat &&
        lifecycleSystem.shell.inLobby &&
        loadoutSystem.loadoutWorkspaceMode.lobby !== 'classes' &&
        widgetsSystem.tree.querySelector('[data-lobby-side-tab="loadout"]')?.classList.contains('active')
      ) {
        e.preventDefault();
        loadoutSystem.setLoadoutWorkspaceMode(
          'lobby',
          loadoutSystem.loadoutWorkspaceMode.lobby === 'item' ? 'class' : 'classes',
          {
            ensurePreview: false,
          },
        );
        return;
      }
      if (e.code === 'Escape' && !e.repeat && lifecycleSystem.shell.inLobby) {
        e.preventDefault();
        navigationSystem.openLobbyQuitConfirm();
        return;
      }
      if (lifecycleSystem.shell.inBuilder) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (
          !lifecycleSystem.playerMovementActive() ||
          chatSystem.isEditableTarget(widgetsSystem.canvas.getRootNode().activeElement) ||
          widgetsSystem.canvas.getRootNode().activeElement?.closest?.('.builder-access')
        )
          return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyC'].includes(e.code)) {
          e.preventDefault();
          movementSystem.keys.add(e.code);
          if (builderSystem.builderSession.editor.state.phase === 'test') {
            if (!e.repeat && e.code === 'Space') movementSystem.tryJump();
            if (!e.repeat && e.code === 'KeyC') movementSystem.toggleCrouch();
          }
        }
        return;
      }
      if (!lifecycleSystem.shell.inMatch) return;
      if ((e.code === 'KeyM' || e.code === 'Escape') && !e.repeat) {
        e.preventDefault();
        if (scoresSystem.scoreboardOpen) {
          scoresSystem.scoreboardOpen = false;
          return;
        }
        if (!lifecycleSystem.shell.paused) navigationSystem.openPause();
        return;
      }
      if (!lifecycleSystem.shell.canPlay) return;
      if (scoresSystem.scoreboardOpen) {
        if (e.code === 'Tab') e.preventDefault();
        return;
      }
      if (
        matchAllowsMovement(matchSystem.matchState) &&
        playerSystem.hp <= 0 && rulesSystem.currentGameMode() === 'infection' && infectionSystem.localInfected &&
        e.code === 'KeyL' &&
        !e.repeat
      ) {
        e.preventDefault();
        loadoutSystem.openMatchLoadout();
        return;
      }
      if (
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ShiftLeft',
          'ShiftRight',
          'Space',
          'KeyC',
          'KeyR',
          'KeyQ',
          'KeyB',
          'KeyV',
          'KeyF',
          'KeyG',
          'Digit1',
          'Digit2',
          'Digit3',
          'Digit4',
          'Digit5',
          'Digit6',
          'KeyE',
          'Tab',
        ].includes(e.code)
      )
        e.preventDefault();
      if (e.repeat && !movementSystem.keys.has(e.code)) return;
      movementSystem.keys.add(e.code);
      if (e.code === 'Space' && !e.repeat) movementSystem.tryJump();
      if (e.code === 'KeyC' && !e.repeat) movementSystem.toggleCrouch();
      if (e.code === 'KeyR' && !e.repeat) equipmentSystem.doReload();
      if (e.code === 'KeyV' && !e.repeat) combatSystem.requestMelee?.();
      if (e.code === 'Digit1' && !e.repeat) equipmentSystem.switchWeapon(gearSystem.primaryWeapon);
      if (e.code === 'Digit2' && !e.repeat) equipmentSystem.switchWeapon(gearSystem.secondaryWeapon);
      if (e.code === 'Digit3' && !e.repeat) rewardsSystem.requestKillstreak(displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available)[0]);
      if (e.code === 'Digit4' && !e.repeat) rewardsSystem.requestKillstreak(displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available)[1]);
      if (e.code === 'Digit6' && !e.repeat) rewardsSystem.requestKillstreak(displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available)[3]);
      if (e.code === 'Digit5' && !e.repeat) rewardsSystem.requestKillstreak(displayedKillstreaks(gearSystem.killstreakSelection, rewardsSystem.killstreakStatus.bonus, rewardsSystem.killstreakStatus.available)[2]);
      if (e.code === 'KeyF' && !e.repeat) equipmentSystem.beginEquipmentAim(gearSystem.tacticalEquipment);
      if (e.code === 'KeyG' && !e.repeat) equipmentSystem.beginEquipmentAim(gearSystem.lethalEquipment);
      if (e.code === 'KeyQ' && !e.repeat)
        equipmentSystem.switchWeapon(
          playerSystem.currentWeapon === gearSystem.secondaryWeapon
            ? gearSystem.primaryWeapon
            : gearSystem.secondaryWeapon,
        );
      if (e.code === 'KeyB' && !e.repeat) equipmentSystem.toggleFireMode();
      if (e.code === 'Tab' && !e.repeat) {
        scoresSystem.scoreboardOpen = true;
        scoresSystem.scoreboardPage = 0;
        touchSystem.resetTouchInput();
        combatSystem.clearFireInput();
        equipmentSystem.cancelEquipmentAction();
      }
    });
    widgetsSystem.tree.addEventListener('keyup', (e) => {
      const owned = movementSystem.keys.delete(e.code);
      if (chatSystem.chatOpen) {
        e.preventDefault();
        return;
      }
      if (chatSystem.isEditableTarget(e.target) || !owned) return;
      if (e.code === 'Tab') scoresSystem.scoreboardOpen = false;
      if (e.code === 'KeyF' && combatSystem.equipmentAimKind() === gearSystem.tacticalEquipment) {
        equipmentSystem.releaseEquipmentAim();
      }
      if (e.code === 'KeyG' && combatSystem.equipmentAimKind() === gearSystem.lethalEquipment) {
        equipmentSystem.releaseEquipmentAim();
      }
    });
    widgetsSystem.tree.addEventListener('mousedown', touchSystem.onMouseButtonDown);
    widgetsSystem.tree.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        devicesSystem.mouseFireDown = false;
        combatSystem.endRecoilBurstIfReleased();
      }
    });
    widgetsSystem.tree.addEventListener('selectstart', (e) => {
      if (!chatSystem.isEditableTarget(e.target)) e.preventDefault();
    });
    widgetsSystem.tree.addEventListener('dragstart', (e) => e.preventDefault());
    widgetsSystem.canvas.addEventListener('wheel', touchSystem.onScoreboardWheel, {
      passive: false,
    });
  }
  function bindEvents() {
    bindUI();
  }
  Object.assign(bindingsSystem, { bindEvents });
}
