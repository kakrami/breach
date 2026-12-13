import { mergeRoomResult } from '../match-results.js?v=3.0.0';
import {
  APP_VERSION,
  BUILD_ID,
  PROTOCOL_VERSION,
  SECONDARY_WEAPONS,
  normalizeTactical,
  normalizeLethal,
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  DEFAULT_WORLD_SETTINGS,
} from '../game-config.js?v=3.0.0';
import { teamLabel } from '../team-model.js?v=3.0.0';
import { MATCH_STATUS, matchAllowsLobbyEdits } from '../gameplay-phase.js?v=3.0.0';
import { SHELL_PANEL } from '../app-lifecycle.js?v=3.0.0';
export function installLobbyPacketsSystem({
  replaysSystem,
  widgetsSystem,
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  infectionSystem,
  moonSystem,
  loadoutSystem,
  adminSystem,
  identitySystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  predictionSystem,
  scoresSystem,
  feedbackSystem,
  traversalSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  lobbySystem,
  snapshotSystem,
  updatesSystem,
  effectsSystem,
  rewardsSystem,
  chatSystem,
  benchmarkSystem,
  lifecycleSystem,
  overlaysSystem,
  frameSystem,
  modelsSystem,
  navigationSystem,
  equipmentSystem,
  lobbyPacketsSystem,
}) {
  function onPacketWelcomeMessage(m) {
    connectionSystem.movementSync = m.movementSync === true;
    connectionSystem.movementWatch.reset(m.movementReceipts === true);
    const previousMatch = matchSystem.matchState;
    connectionSystem.finishInitialConnectionAttempt();
    if (Number(m.protocol) !== PROTOCOL_VERSION) {
      void updatesSystem.checkForClientUpdate('welcome-protocol');
      feedbackSystem.showToast('CLIENT / SERVER VERSION MISMATCH');
      navigationSystem.leaveMatch();
      return;
    }
    scoresSystem.roomLastResult = mergeRoomResult(null, m.lastResult, {
      replace: true,
    });
    frameSystem.integratedMenu.closeResults?.();
    identitySystem.playerNameRevision = 0;
    identitySystem.acceptPlayerName(m.self?.name || sessionSystem.myName);
    widgetsSystem.nameInput.disabled = false;
    if (m.gameVersion && String(m.gameVersion) !== APP_VERSION)
      void updatesSystem.checkForClientUpdate('welcome-version');
    else if (m.buildId && String(m.buildId) !== BUILD_ID)
      console.debug('Breach rolling deploy build differs', m.buildId, BUILD_ID);
    if (Number.isFinite(Number(m.serverTime)))
      connectionSystem.serverClockOffset = Number(m.serverTime) - Date.now();
    if (m.customMapDefinition) {
      try {
        mapsSystem.installCustomMapDefinition(m.customMapDefinition, {
          persist: false,
          source: 'room',
          quiet: true,
        });
      } catch (error) {
        feedbackSystem.showToast(`CUSTOM MAP SYNC FAILED · ${String(error?.message || 'invalid map')}`, {
          priority: 3,
        });
      }
    }
    mapsSystem.setActiveMap(m.mapId, {
      rebuild: true,
    });
    sessionSystem.currentRoom = m.code;
    frameSystem.integratedMenuAdapter.hostClear();
    sessionSystem.isMatchAdmin = !!m.isAdmin;
    sessionSystem.matchOwnerId = String(m.ownerClientId || '');
    rulesSystem.applyWorldSettings(m.settings || DEFAULT_WORLD_SETTINGS);
    matchSystem.botConfig = matchSystem.normalizeBotConfig(m.botConfig);
    matchSystem.matchState = matchSystem.normalizeClientMatch(m.match);
    if (m.moonSupply) moonSystem.syncMoonSupply(m.moonSupply, true);
    overlaysSystem.setMatchCustomization(m.custom);
    sessionSystem.setLocalTeam(m.self.team || sessionSystem.myTeam, {
      source: 'welcome',
      refresh: false,
    });
    sessionSystem.godMode = !!m.self.godMode;
    playerSystem.verticalVelocity = Number.isFinite(Number(m.self.verticalVelocity))
      ? Number(m.self.verticalVelocity)
      : 0;
    playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    playerSystem.onGround = m.self.grounded !== false;
    playerSystem.lastGroundedAt = playerSystem.onGround ? performance.now() : 0;
    playerSystem.jumpBufferedUntil = 0;
    movementSystem.crouched = !!m.self.crouched;
    movementSystem.crouchWanted = movementSystem.crouched;
    movementSystem.crouchBlend = movementSystem.crouched ? 1 : 0;
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    playerSystem.jumpSeq = Math.max(0, Math.floor(Number(m.self.jumpSeq) || 0));
    traversalSystem.traversal = null;
    traversalSystem.ladderState = null;
    traversalSystem.traversalIntentUntil = 0;
    traversalSystem.traversalIntentSeq = 0;
    traversalSystem.traversalConsumedIntentSeq = 0;
    playerSystem.hp = m.self.hp ?? 100;
    scoresSystem.myStats = {
      kills: Number(m.self.kills) || 0,
      deaths: Number(m.self.deaths) || 0,
    };
    rewardsSystem.applyKillstreakState(m.self.killstreak || {});
    playerSystem.wastedUntil = m.self.wastedUntil || 0;
    gearSystem.loadoutClasses = normalizeLoadoutClasses(
      m.self.loadoutClasses ?? gearSystem.loadoutClasses,
      loadoutSystem.selectedLoadout(),
    );
    gearSystem.activeClassId = normalizeLoadoutClassId(m.self.activeClassId ?? gearSystem.activeClassId);
    gearSystem.pendingClassId = m.self.pendingClassId ? normalizeLoadoutClassId(m.self.pendingClassId) : '';
    gearSystem.primaryWeapon = infectionSystem.activePrimaryWeaponAllowed(m.self.primaryWeapon)
      ? m.self.primaryWeapon
      : gearSystem.primaryWeapon;
    gearSystem.secondaryWeapon = SECONDARY_WEAPONS.includes(m.self.secondaryWeapon)
      ? m.self.secondaryWeapon
      : gearSystem.secondaryWeapon;
    loadoutSystem.applyAttachmentState(m.self);
    gearSystem.tacticalEquipment = normalizeTactical(m.self.tactical);
    gearSystem.lethalEquipment = normalizeLethal(m.self.lethal);
    gearSystem.pendingLoadout = m.self.pendingLoadout
      ? loadoutSystem.normalizeLoadoutChoice(m.self.pendingLoadout)
      : null;
    loadoutSystem.rememberPrimary(gearSystem.primaryWeapon);
    loadoutSystem.rememberSecondary(gearSystem.secondaryWeapon);
    loadoutSystem.rememberAttachments(gearSystem.primaryAttachments, gearSystem.secondaryAttachments);
    loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
    loadoutSystem.rememberLoadoutClasses(
      gearSystem.loadoutClasses,
      gearSystem.pendingClassId || gearSystem.activeClassId,
    );
    sessionSystem.pendingTeam = m.self.pendingTeam || '';
    playerSystem.currentWeapon =
      m.self.weapon === gearSystem.secondaryWeapon || m.self.weapon === gearSystem.primaryWeapon
        ? m.self.weapon
        : gearSystem.primaryWeapon;
    playerSystem.ammo = equipmentSystem.normalizeClientAmmo(m.self.ammo);
    playerSystem.equipment = equipmentSystem.normalizeEquipment(m.self.equipment);
    playerSystem.pendingWeapon = '';
    playerSystem.reloadRequestPending = false;
    playerSystem.reloadUntil = m.self.reloadAt || 0;
    playerSystem.reloadWeapon = m.self.reloadWeapon || '';
    soundSystem.reloadStartedAt = playerSystem.reloadUntil
      ? playerSystem.reloadUntil -
        rulesSystem.weaponRules(playerSystem.reloadWeapon || playerSystem.currentWeapon).reloadMs
      : 0;
    soundSystem.warmWeaponAudio(playerSystem.currentWeapon);
    modelsSystem.syncLocalWeaponModel();
    playerSystem.yaw = m.self.yaw || 0;
    playerSystem.pitch = m.self.pitch || 0;
    playerSystem.recoilDebtPitch =
      playerSystem.recoilDebtYaw =
      playerSystem.recoilPatternPitch =
      playerSystem.recoilPatternYaw =
        0;
    playerSystem.recoilBurstActive = false;
    playerSystem.recoilBurstWeapon = '';
    playerSystem.recoilBurstReleaseAt = 0;
    playerSystem.recoilBurstEndedAt = performance.now();
    playerSystem.weaponKickZ = playerSystem.weaponKickVelocity = 0;
    predictionSystem.resetLocalPredictionHistory();
    snapshotSystem.resetRemoteNetworkTiming();
    snapshotSystem.pendingGameSnapshot = snapshotSystem.gameSnapshot(
      m.self,
      m.players || [],
      m.bots || [],
      m.serverTime,
    );
    lobbySystem.replaceLobbyParticipants(m.players || [], m.bots || []);
    sessionSystem.syncRelationshipPresentation();
    playerSystem.syncLocalStatus();
    lobbySystem.syncPauseContext();
    if (
      connectionSystem.rejoin &&
      connectionSystem.rejoin.session !== matchSystem.matchState.sessionId &&
      benchmarkSystem.benchmark.active?.meta
    )
      benchmarkSystem.benchmark.finish('match ended');
    if (matchAllowsLobbyEdits(matchSystem.matchState)) lobbySystem.showLobby();
    else if (
      connectionSystem.rejoin &&
      lifecycleSystem.shell.inMatch &&
      graphicsSystem.engineReady &&
      connectionSystem.rejoin.session === matchSystem.matchState.sessionId
    ) {
      // Same round. Use the server pose before releasing the input lock.
      replaysSystem.clearReplayState();
      effectsSystem.clearBullets();
      effectsSystem.clearThrowables();
      effectsSystem.clearRocketTrailPuffs();
      snapshotSystem.applyGameSnapshot(snapshotSystem.pendingGameSnapshot);
      if (matchSystem.matchState.status === MATCH_STATUS.ENDED)
        matchSystem.applyMatchPhaseTransition(previousMatch, matchSystem.matchState);
      lifecycleSystem.shell.endConnection();
    } else void navigationSystem.enterGame(snapshotSystem.pendingGameSnapshot);
    return;
  }
  function onPacketJoinMessage(m) {
    lobbySystem.upsertLobbyParticipant(m.player);
    if (lifecycleSystem.shell.inMatch && graphicsSystem.engineReady) replaysSystem.upsertRemote(m.player, true);
    lobbySystem.syncPauseContext();
    adminSystem.renderAdminPlayers();
    if (lifecycleSystem.shell.inLobby) lobbySystem.renderLobbyRoster(lobbySystem.lobbyDisplayMode());
    if (lifecycleSystem.shell.inLobby) feedbackSystem.showToast(`${m.player.name} joined`);
    return;
  }
  function onPacketLeaveMessage(m) {
    const lobbyRow = lobbySystem.lobbyParticipants.get(String(m.id || '')),
      r = actorsSystem.remotes.get(m.id);
    if (lifecycleSystem.shell.inLobby && ((lobbyRow && !lobbyRow.bot) || (r && !r.bot)))
      feedbackSystem.showToast(`${lobbyRow?.name || r?.name || 'Player'} left`);
    lobbySystem.removeLobbyParticipant(m.id);
    if (graphicsSystem.engineReady) actorsSystem.removeRemote(m.id);
    lobbySystem.syncPauseContext();
    adminSystem.renderAdminPlayers();
    if (lifecycleSystem.shell.inLobby) lobbySystem.renderLobbyRoster(lobbySystem.lobbyDisplayMode());
    return;
  }
  function onPacketNameMessage(m) {
    if (Number(m.rev) !== identitySystem.playerNameRevision) return;
    identitySystem.acceptPlayerName(m.name || sessionSystem.myName);
    lobbySystem.syncLobby();
    feedbackSystem.showToast(
      m.accepted
        ? 'NAME UPDATED'
        : m.reason === 'locked'
          ? 'RETURN TO THE LOBBY TO CHANGE YOUR NAME'
          : 'NAME CHANGE NOT ACCEPTED',
    );
    return;
  }
  function onPacketLobbyPlayerMessage(m) {
    const p = m.player;
    if (!p?.id) return;
    const rev = Math.max(0, Math.floor(Number(m.rev) || 0));
    if (p.id === identitySystem.clientId) {
      // A lobby loadout broadcast can arrive after the player has already moved
      // to a newer local selection. Never let an older broadcast repaint it.
      if (!(lifecycleSystem.shell.inLobby && rev && rev < lobbySystem.lobbyLoadoutRevision)) {
        sessionSystem.pendingTeam = p.pendingTeam || '';
        sessionSystem.godMode = !!p.godMode;
        sessionSystem.setLocalTeam(p.team || sessionSystem.myTeam, {
          source: 'lobby_player',
        });
        if (p.activeClassId) gearSystem.activeClassId = normalizeLoadoutClassId(p.activeClassId);
        gearSystem.pendingClassId = p.pendingClassId ? normalizeLoadoutClassId(p.pendingClassId) : '';
        gearSystem.primaryWeapon = infectionSystem.activePrimaryWeaponAllowed(p.primaryWeapon)
          ? p.primaryWeapon
          : gearSystem.primaryWeapon;
        gearSystem.secondaryWeapon = SECONDARY_WEAPONS.includes(p.secondaryWeapon)
          ? p.secondaryWeapon
          : gearSystem.secondaryWeapon;
        loadoutSystem.applyAttachmentState(p);
        gearSystem.tacticalEquipment = normalizeTactical(p.tactical);
        gearSystem.lethalEquipment = normalizeLethal(p.lethal);
        gearSystem.pendingLoadout = null;
        loadoutSystem.rememberPrimary(gearSystem.primaryWeapon);
        loadoutSystem.rememberSecondary(gearSystem.secondaryWeapon);
        loadoutSystem.rememberAttachments(gearSystem.primaryAttachments, gearSystem.secondaryAttachments);
        loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
        playerSystem.currentWeapon = gearSystem.primaryWeapon;
        playerSystem.ammo = equipmentSystem.normalizeClientAmmo(p.ammo);
        playerSystem.equipment = equipmentSystem.normalizeEquipment(p.equipment);
        sessionSystem.selfColor = rulesSystem.localDisplayColor();
        modelsSystem.syncLocalWeaponModel();
      }
    } else {
      lobbySystem.upsertLobbyParticipant(p);
      if (lifecycleSystem.shell.inMatch && graphicsSystem.engineReady) replaysSystem.upsertRemote(p, true);
    }
    lobbySystem.syncPauseContext();
    lobbySystem.syncLobby();
    return;
  }
  function onPacketChatMessage(m) {
    chatSystem.receiveChatMessage(m);
    return;
  }
  function onPacketGodMessage(m) {
    if (typeof m.custom === 'boolean') overlaysSystem.setMatchCustomization(m.custom);
    if (m.id === identitySystem.clientId) {
      sessionSystem.godMode = !!m.enabled;
      diagnosticsSystem.diagnosticsVisualEvent('god_mode_changed', {
        id: String(identitySystem.clientId || ''),
        self: true,
        enabled: sessionSystem.godMode,
        team: String(sessionSystem.myTeam || ''),
      });
      lobbySystem.syncLobby();
      lobbySystem.syncPauseContext();
      if (lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT) loadoutSystem.syncMatchLoadoutEditor();
    } else {
      const row = lobbySystem.lobbyParticipants.get(String(m.id || ''));
      if (row) row.godMode = !!m.enabled;
      const r = actorsSystem.remotes.get(m.id);
      if (r) {
        r.godMode = !!m.enabled;
        if (r.godRing) r.godRing.visible = r.godMode;
        diagnosticsSystem.diagnosticsVisualEvent('god_mode_changed', {
          id: String(r.id || ''),
          self: false,
          enabled: r.godMode,
          team: String(r.team || ''),
          role: rulesSystem.gameplayRelation(r.team, r.bot),
        });
      }
    }
    adminSystem.renderAdminPlayers();
    lobbySystem.syncLobby();
    return;
  }
  function onPacketAdminRoleMessage(m) {
    if (m.id === identitySystem.clientId) {
      sessionSystem.isMatchAdmin = !!m.enabled;
      lobbySystem.syncPauseContext();
      if (!sessionSystem.isMatchAdmin && lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN)
        adminSystem.closeAdminPanel();
      feedbackSystem.showToast(
        sessionSystem.isMatchAdmin ? 'ADMIN PRIVILEGES GRANTED' : 'ADMIN PRIVILEGES REMOVED',
      );
    } else {
      const row = lobbySystem.lobbyParticipants.get(String(m.id || ''));
      if (row) row.admin = !!m.enabled;
      const r = actorsSystem.remotes.get(m.id);
      if (r) r.admin = !!m.enabled;
    }
    adminSystem.renderAdminPlayers();
    lobbySystem.syncLobby();
    return;
  }
  function onPacketTeamQueuedMessage(m) {
    if (m.id === identitySystem.clientId) {
      sessionSystem.pendingTeam = m.pendingTeam || '';
      lobbySystem.syncPauseContext();
      feedbackSystem.showToast(
        sessionSystem.pendingTeam
          ? `TEAM SWITCH QUEUED · ${teamLabel(sessionSystem.pendingTeam)}`
          : 'TEAM SWITCH CANCELED',
      );
      lobbySystem.syncLobby();
    }
    return;
  }
  function onPacketMatchLobbyMessage(m) {
    matchSystem.handleMatchLobby(m);
    return;
  }
  function onPacketMatchMessage(m) {
    matchSystem.applyClientMatchState(m.match);
    overlaysSystem.setMatchCustomization(m.custom);
    if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN && m.rulesUpdated && m.by === identitySystem.clientId)
      adminSystem.setAdminStatus('');
    if (matchAllowsLobbyEdits(matchSystem.matchState)) {
      lobbySystem.syncLobby();
      sessionSystem.syncRelationshipPresentation();
    }
    return;
  }
  function onPacketMatchResetMessage(m) {
    if (m.customMapDefinition) {
      try {
        mapsSystem.installCustomMapDefinition(m.customMapDefinition, {
          persist: false,
          source: 'room',
          quiet: true,
        });
      } catch (error) {
        feedbackSystem.showToast(`CUSTOM MAP SYNC FAILED · ${String(error?.message || 'invalid map')}`, {
          priority: 3,
        });
      }
    }
    if (m.mapId)
      mapsSystem.setActiveMap(m.mapId, {
        rebuild: true,
      });
    if (m.settings) rulesSystem.applyWorldSettings(m.settings);
    if (m.botConfig) matchSystem.botConfig = matchSystem.normalizeBotConfig(m.botConfig);
    lobbySystem.lobbyMatchDraft = null;
    lobbySystem.lobbyMatchDirty = false;
    lobbySystem.lobbyMapDraft = '';
    lobbySystem.lobbyMapDirty = false;
    lobbySystem.lobbyLoadoutDraft = null;
    lobbySystem.lobbyClassDrafts = null;
    lobbySystem.lobbyLoadoutDirty = false;
    lobbySystem.lobbyLoadoutRevision = 0;
    lobbySystem.lobbyLoadoutAckRevision = 0;
    lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
    lobbySystem.lobbyKillstreakRevision = 0;
    lobbySystem.lobbyKillstreakAckRevision = 0;
    lobbySystem.lobbyKillstreakSyncPending = false;
    matchSystem.applyClientMatchState(m.match);
    overlaysSystem.setMatchCustomization(m.custom);
    scoresSystem.myStats = {
      kills: 0,
      deaths: 0,
    };
    rewardsSystem.resetKillstreakClientState();
    const players = m.players || [],
      bots = m.bots || [],
      self = players.find((pl) => pl?.id === identitySystem.clientId) || null;
    if (self) {
      sessionSystem.setLocalTeam(self.team || sessionSystem.myTeam, {
        source: 'match_reset',
        refresh: false,
      });
      sessionSystem.pendingTeam = '';
      if (self.activeClassId) gearSystem.activeClassId = normalizeLoadoutClassId(self.activeClassId);
      gearSystem.pendingClassId = self.pendingClassId ? normalizeLoadoutClassId(self.pendingClassId) : '';
      gearSystem.primaryWeapon = infectionSystem.activePrimaryWeaponAllowed(self.primaryWeapon)
        ? self.primaryWeapon
        : gearSystem.primaryWeapon;
      gearSystem.secondaryWeapon = SECONDARY_WEAPONS.includes(self.secondaryWeapon)
        ? self.secondaryWeapon
        : gearSystem.secondaryWeapon;
      loadoutSystem.applyAttachmentState(self);
      gearSystem.tacticalEquipment = normalizeTactical(self.tactical);
      gearSystem.lethalEquipment = normalizeLethal(self.lethal);
      gearSystem.pendingLoadout = null;
      loadoutSystem.rememberPrimary(gearSystem.primaryWeapon);
      loadoutSystem.rememberSecondary(gearSystem.secondaryWeapon);
      loadoutSystem.rememberAttachments(gearSystem.primaryAttachments, gearSystem.secondaryAttachments);
      loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
      loadoutSystem.rememberLoadoutClasses(gearSystem.loadoutClasses, gearSystem.activeClassId);
    }
    snapshotSystem.pendingGameSnapshot = snapshotSystem.gameSnapshot(self, players, bots, m.match?.serverTime);
    lobbySystem.replaceLobbyParticipants(players, bots);
    sessionSystem.syncRelationshipPresentation();
    if (lifecycleSystem.shell.inLobby || !graphicsSystem.engineReady) {
      void navigationSystem.enterGame(snapshotSystem.pendingGameSnapshot, {
        resetRound: true,
      });
    } else
      snapshotSystem.applyGameSnapshot(snapshotSystem.pendingGameSnapshot, {
        resetRound: true,
      });
    return;
  }
  function onPacketSettingsMessage(m) {
    if (!frameSystem.integratedMenuAdapter.hostAccept(m)) return;
    rulesSystem.applyWorldSettings(m.settings || DEFAULT_WORLD_SETTINGS);
    if (typeof m.custom === 'boolean') overlaysSystem.setMatchCustomization(m.custom);
    frameSystem.integratedMenuAdapter.hostAck(m);
    if (m.accepted === false)
      feedbackSystem.showToast(m.reason || 'SETTINGS NOT SAVED', {
        priority: 3,
        key: 'host-rejected',
      });
    lobbySystem.syncLobby();
    return;
  }
  function onPacketBotsMessage(m) {
    matchSystem.botConfig = matchSystem.normalizeBotConfig(m.config);
    lobbySystem.syncLobbyBots(m.bots || []);
    if (lifecycleSystem.shell.inMatch && graphicsSystem.engineReady) matchSystem.syncBotRoster(m.bots || []);
    lobbySystem.syncLobby();
    if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) {
      adminSystem.populateAdminBots(matchSystem.botConfig);
      adminSystem.renderAdminPlayers(true);
      adminSystem.setAdminStatus('');
    }
    return;
  }
  function onPacketNoticeMessage(m) {
    feedbackSystem.showToast(m.text || 'Server notice', {
      priority: m.tone === 'error' ? 3 : 1,
      key: `notice:${m.text || 'server'}`,
    });
    if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN)
      adminSystem.setAdminStatus(m.text || 'Server notice', m.tone === 'error' ? 'error' : '');
    return;
  }
  Object.assign(lobbyPacketsSystem, {
    onPacketWelcomeMessage,
    onPacketJoinMessage,
    onPacketLeaveMessage,
    onPacketNameMessage,
    onPacketLobbyPlayerMessage,
    onPacketChatMessage,
    onPacketGodMessage,
    onPacketAdminRoleMessage,
    onPacketTeamQueuedMessage,
    onPacketMatchLobbyMessage,
    onPacketMatchMessage,
    onPacketMatchResetMessage,
    onPacketSettingsMessage,
    onPacketBotsMessage,
    onPacketNoticeMessage,
  });
}
