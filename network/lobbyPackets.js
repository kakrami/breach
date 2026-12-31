import { mergeRoomResult } from '../match-results.js?v=4.14.136';
import {
  APP_VERSION,
  BUILD_ID,
  PROTOCOL_VERSION,
  SECONDARY_WEAPONS,
  normalizeTactical,
  normalizeLethal,
  normalizeMelee,
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  DEFAULT_WORLD_SETTINGS,
} from '../game-config.js?v=4.14.136';
import { teamLabel } from '../team-model.js?v=4.14.136';
import { MATCH_STATUS, matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.136';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.136';
export function createLobbyPackets({
  combatSystem,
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
  minimapSystem,
}) {
  return {
    welcome(m) {
      connectionSystem.movementSync = m.movementSync === true;
      connectionSystem.movementWatch.reset(m.movementReceipts === true);
      const previousMatch = matchSystem.matchState;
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
            priority: 3, key:'map-sync',
          });
        }
      }
      mapsSystem.setActiveMap(m.mapId, {
        rebuild: true,
      });
      mapsSystem.setMapDetailState?.(m.detailState);
      sessionSystem.currentRoom = m.code;
      lobbySystem.resetLobbySetupSync(m.lobbySetupRevision||0);
      frameSystem.integratedMenuAdapter.hostClear();
      sessionSystem.isMatchAdmin = !!m.isAdmin;
      sessionSystem.matchOwnerId = String(m.ownerClientId || '');
      rulesSystem.applyWorldSettings(m.settings || DEFAULT_WORLD_SETTINGS);
      frameSystem.integratedMenuAdapter.hostBegin();
      matchSystem.botConfig = matchSystem.normalizeBotConfig(m.botConfig);
      matchSystem.matchState = matchSystem.normalizeClientMatch(m.match);
      diagnosticsSystem.beginDiagnosticsRound?.(matchSystem.matchState, m.code);
      if (m.moonSupply) moonSystem.syncMoonSupply(m.moonSupply, true);
      overlaysSystem.setMatchCustomization(m.custom);
      sessionSystem.setLocalTeam(m.self.team || sessionSystem.myTeam, {
        source: 'welcome',
        refresh: false,
      });
      minimapSystem.setReconPulse(m.reconPulse, { replace: true });
      sessionSystem.lobbyReady=!!m.self.lobbyReady;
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
      traversalSystem.resetTraversal();
      playerSystem.hp = m.self.hp ?? 100;
      playerSystem.equipmentDisruptedUntil = Number(m.self.equipmentDisruptedUntil) || 0;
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
      gearSystem.activeMelee=normalizeMelee(m.self.melee,gearSystem.loadoutClasses?.find(c=>c.id===gearSystem.activeClassId)?.melee);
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
      playerSystem.syncReload(m.self);
      soundSystem.warmWeaponAudio(playerSystem.currentWeapon);
      modelsSystem.syncLocalWeaponModel();
      playerSystem.yaw = m.self.yaw || 0;
      playerSystem.pitch = m.self.pitch || 0;
      combatSystem.resetRecoilBookkeeping();
      predictionSystem.resetLocalPredictionHistory();
      snapshotSystem.resetRemoteNetworkTiming();
      snapshotSystem.pendingGameSnapshot = snapshotSystem.gameSnapshot(
        m.self,
        m.players || [],
        m.bots || [],
        m.serverTime,
        m.resupplyZones || [],
        m.shadows || [],m.streakClocks || [],m.captures || [],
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
        // The server holds this exact death until its replay completes. Rebuilding
        // remote actors must not manufacture a missing-replay release on rejoin.
        const view = replaysSystem.replayPresentation?.()?.replay;
        const retain = view && view.session === matchSystem.matchState.sessionId &&
          (view.kind === 'final' ? matchSystem.matchState.status === MATCH_STATUS.ENDED :
           m.self.hp <= 0 && m.self.replayDeathAt && m.self.replayDeathAt === view.deathAt);
        if (!retain) replaysSystem.clearReplayState();
        effectsSystem.clearBullets();
        effectsSystem.clearThrowables();
        effectsSystem.clearRocketTrailPuffs();
        if(!snapshotSystem.applyGameSnapshot(snapshotSystem.pendingGameSnapshot))return navigationSystem.leaveMatch();
        if (matchSystem.matchState.status === MATCH_STATUS.ENDED)
          matchSystem.applyMatchPhaseTransition(previousMatch, matchSystem.matchState);
        lifecycleSystem.shell.endConnection();
      } else void navigationSystem.enterGame(snapshotSystem.pendingGameSnapshot);
    },
    join(m) {
      lobbySystem.upsertLobbyParticipant(m.player);
      if (lifecycleSystem.shell.inMatch && graphicsSystem.engineReady)
        actorsSystem.upsertRemote(m.player, true);
      lobbySystem.syncPauseContext();
      adminSystem.renderAdminPlayers();
      if (lifecycleSystem.shell.inLobby) lobbySystem.renderLobbyRoster(lobbySystem.lobbyDisplayMode());
      if (lifecycleSystem.shell.inLobby) feedbackSystem.showToast(`${m.player.name} joined`);
    },
    leave(m) {
      const lobbyRow = lobbySystem.lobbyParticipants.get(String(m.id || '')),
        r = actorsSystem.remotes.get(m.id);
      if (lifecycleSystem.shell.inLobby && ((lobbyRow && !lobbyRow.bot) || (r && !r.bot)))
        feedbackSystem.showToast(`${lobbyRow?.name || r?.name || 'Player'} left`);
      lobbySystem.removeLobbyParticipant(m.id);
      if (graphicsSystem.engineReady) actorsSystem.removeRemote(m.id);
      lobbySystem.syncPauseContext();
      adminSystem.renderAdminPlayers();
      if (lifecycleSystem.shell.inLobby) lobbySystem.renderLobbyRoster(lobbySystem.lobbyDisplayMode());
    },
    name(m) {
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
    },
    lobbyReady(m) {
      if(!lifecycleSystem.shell.inLobby)return;
      if(m.id===identitySystem.clientId)sessionSystem.lobbyReady=!!m.ready;
      else {
        const row=lobbySystem.lobbyParticipants.get(m.id);
        if(row)row.lobbyReady=!!m.ready;
      }
      lobbySystem.syncLobby();
    },
    lobbyPlayer(m) {
      const p = m.player;
      if (!p?.id) return;
      const rev = Math.max(0, Math.floor(Number(m.rev) || 0));
      if (p.id === identitySystem.clientId) {
        // A lobby loadout broadcast can arrive after the player has already moved
        // to a newer local selection. Never let an older broadcast repaint it.
        if (!(lifecycleSystem.shell.inLobby && rev && rev < lobbySystem.lobbyLoadoutRevision)) {
          sessionSystem.pendingTeam = p.pendingTeam || '';
          sessionSystem.lobbyReady=!!p.lobbyReady;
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
          gearSystem.activeMelee=normalizeMelee(p.melee,gearSystem.loadoutClasses?.find(c=>c.id===gearSystem.activeClassId)?.melee);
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
        if (lifecycleSystem.shell.inMatch && graphicsSystem.engineReady) actorsSystem.upsertRemote(p, true);
      }
      lobbySystem.syncPauseContext();
      lobbySystem.syncLobby();
    },
    chat: (m) => chatSystem.receiveChatMessage(m),
    god(m) {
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
    },
    lobbySetup(m) {
      if(m.confirmEnd){
        if(sessionSystem.isMatchAdmin&&m.session===matchSystem.matchState.sessionId)
          frameSystem.integratedMenuAdapter.proposeEnd(m);
        return;
      }
      if(m.match?.sessionId&&m.match.sessionId===matchSystem.matchState.sessionId&&lifecycleSystem.shell.inMatch){
        if(m.accepted===false){feedbackSystem.showToast(m.reason||'ROOM SETTINGS NOT SAVED');return;}
        if(m.botConfig)matchSystem.botConfig=matchSystem.normalizeBotConfig(m.botConfig);
        matchSystem.applyClientMatchState(m.match);
        overlaysSystem.setMatchCustomization(m.custom);
        return;
      }
      if(!lobbySystem.acceptLobbySetup(m))return;
      if(m.customMapDefinition){
        try{mapsSystem.installCustomMapDefinition(m.customMapDefinition,{persist:false,source:'room',quiet:true});}
        catch(error){feedbackSystem.showToast('CUSTOM MAP SYNC FAILED',{priority:3,key:'map-sync'});}
      }
      if(m.mapId&&(m.mapId!==mapsSystem.currentMapId || m.mapId==='custom-map'))mapsSystem.setActiveMap(m.mapId,{rebuild:false});
      if(m.settings)rulesSystem.applyWorldSettings(m.settings);
      if(m.botConfig)matchSystem.botConfig=matchSystem.normalizeBotConfig(m.botConfig);
      matchSystem.applyClientMatchState(m.match);
      overlaysSystem.setMatchCustomization(m.custom);
      frameSystem.integratedMenuAdapter.hostBegin();
      lobbySystem.reconcileLobbySetup();
      lobbySystem.syncLobby();
      if(m.accepted===false)feedbackSystem.showToast(m.reason||'LOBBY SETTINGS NOT SAVED',{priority:3,key:'host-rejected'});
    },
    adminRole(m) {
      if (m.id === identitySystem.clientId) {
        sessionSystem.lobbyReady=false;
        sessionSystem.isMatchAdmin = !!m.enabled;
        frameSystem.integratedMenuAdapter.hostClear();
        frameSystem.integratedMenuAdapter.hostBegin();
        lobbySystem.syncPauseContext();
        if (!sessionSystem.isMatchAdmin && lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN)
          adminSystem.closeAdminPanel();
        feedbackSystem.showToast(
          sessionSystem.isMatchAdmin ? 'ADMIN PRIVILEGES GRANTED' : 'ADMIN PRIVILEGES REMOVED',
        );
      } else {
        const row = lobbySystem.lobbyParticipants.get(String(m.id || ''));
        if (row) {row.admin = !!m.enabled;row.lobbyReady=false;}
        const r = actorsSystem.remotes.get(m.id);
        if (r) r.admin = !!m.enabled;
      }
      adminSystem.renderAdminPlayers();
      lobbySystem.syncLobby();
    },
    teamQueued(m) {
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
    },
    matchLobby: (m) => {sessionSystem.lobbyReady=false;lobbySystem.resetLobbySetupSync(m.lobbySetupRevision||0);mapsSystem.setMapDetailState?.({});return matchSystem.handleMatchLobby(m);},
    match(m) {
      matchSystem.applyClientMatchState(m.match);
      overlaysSystem.setMatchCustomization(m.custom);
      if (
        lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN &&
        m.rulesUpdated &&
        m.by === identitySystem.clientId
      )
        adminSystem.setAdminStatus('');
      if (matchAllowsLobbyEdits(matchSystem.matchState)) {
        lobbySystem.syncLobby();
        sessionSystem.syncRelationshipPresentation();
      }
    },
    matchReset(m) {
      if (m.customMapDefinition) {
        try {
          mapsSystem.installCustomMapDefinition(m.customMapDefinition, {
            persist: false,
            source: 'room',
            quiet: true,
          });
        } catch (error) {
          feedbackSystem.showToast(`CUSTOM MAP SYNC FAILED · ${String(error?.message || 'invalid map')}`, {
            priority: 3, key:'map-sync',
          });
        }
      }
      if (m.mapId)
        mapsSystem.setActiveMap(m.mapId, {
          rebuild: true,
        });
      mapsSystem.setMapDetailState?.({});
      if (m.settings) {
        rulesSystem.applyWorldSettings(m.settings);
        frameSystem.integratedMenuAdapter.hostClear();
        frameSystem.integratedMenuAdapter.hostBegin();
      }
      if (m.botConfig) matchSystem.botConfig = matchSystem.normalizeBotConfig(m.botConfig);
      sessionSystem.lobbyReady=false;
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
        gearSystem.activeMelee=normalizeMelee(self.melee,gearSystem.loadoutClasses?.find(c=>c.id===gearSystem.activeClassId)?.melee);
        gearSystem.pendingLoadout = null;
        loadoutSystem.rememberPrimary(gearSystem.primaryWeapon);
        loadoutSystem.rememberSecondary(gearSystem.secondaryWeapon);
        loadoutSystem.rememberAttachments(gearSystem.primaryAttachments, gearSystem.secondaryAttachments);
        loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
        loadoutSystem.rememberLoadoutClasses(gearSystem.loadoutClasses, gearSystem.activeClassId);
      }
      snapshotSystem.pendingGameSnapshot = snapshotSystem.gameSnapshot(
        self,
        players,
        bots,
        m.match?.serverTime,
      );
      lobbySystem.replaceLobbyParticipants(players, bots);
      sessionSystem.syncRelationshipPresentation();
      if (lifecycleSystem.shell.inLobby || lifecycleSystem.shell.connecting || !graphicsSystem.engineReady) {
        void navigationSystem.enterGame(snapshotSystem.pendingGameSnapshot, {
          resetRound: true,
        });
      } else
        if(!snapshotSystem.applyGameSnapshot(snapshotSystem.pendingGameSnapshot,{resetRound:true}))navigationSystem.leaveMatch();
    },
    settings(m) {
      if(lifecycleSystem.shell.inLobby)lobbySystem.noteSetupRevision(m.lobbySetupRevision);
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
    },
    bots(m) {
      matchSystem.botConfig = matchSystem.normalizeBotConfig(m.config);
      lobbySystem.syncLobbyBots(m.bots || []);
      if (lifecycleSystem.shell.inMatch && graphicsSystem.engineReady) matchSystem.syncBotRoster(m.bots || []);
      lobbySystem.syncLobby();
      if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) {

        adminSystem.renderAdminPlayers(true);
        adminSystem.setAdminStatus('');
      }
    },
    notice(m) {
      feedbackSystem.showToast(m.text || 'Server notice', {
        priority: m.tone === 'error' ? 3 : 1,
        key: `notice:${m.text || 'server'}`,
      });
      if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN)
        adminSystem.setAdminStatus(m.text || 'Server notice', m.tone === 'error' ? 'error' : '');
    },
  };
}
