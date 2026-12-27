import { createSoccerLaunch } from '../soccer-launch.js?v=4.14.108';
import { resolveDamageSource, damageSourceYaw } from '../damage-indicators.js?v=4.14.108';
import {
  MAX_BOTS_PER_TEAM,
  SECONDARY_WEAPONS,
  normalizeTactical,
  normalizeLethal,
  normalizeMelee,
  normalizeLoadoutClassId,
  DEFAULT_MATCH_RULES,
  DEFAULT_GAME_MODE,
  gameModeSpec,
} from '../game-config.js?v=4.14.108';
import { teamLabel } from '../team-model.js?v=4.14.108';
import { normalizeMatchState as normalizeSharedMatchState } from '../match-model.js?v=4.14.108';
import {
  MATCH_STATUS,
  matchAllowsMovement,
  matchAllowsCombat,
  matchPhaseChanged,
} from '../gameplay-phase.js?v=4.14.108';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.108';
// The timed selector must never leave a mouse user stranded on the pause menu.
import {fallStyle} from '../fall.js?v=4.14.108';
export function expireStartingClassPrompt(loadoutSystem, lifecycleSystem) {
  if (!loadoutSystem.startingClassPrompt || lifecycleSystem.shell.panel !== SHELL_PANEL.LOADOUT) return false;
  (loadoutSystem.discardMatchLoadout || loadoutSystem.closeMatchLoadout).call(loadoutSystem);
  lifecycleSystem.shell.showMatchPresentation();
  return true;
}
export function installMatchSystem({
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
  settingsSystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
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
  diagnosticsSystem,
  actorsSystem,
  lobbySystem,
  snapshotSystem,
  effectsSystem,
  rewardsSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  benchmarkSystem,
  lifecycleSystem,
  overlaysSystem,
  frameSystem,
  modelsSystem,
  scenerySystem,
  touchSystem,
  equipmentSystem,
  rewardEffectsSystem,
}) {
  matchSystem.matchCustom = false;
  function serverNow() {
    return Date.now() + connectionSystem.serverClockOffset;
  }
  function normalizeClientMatch(value) {
    const v = value && typeof value === 'object' ? value : {};
    return {
      ...normalizeSharedMatchState(v, Date.now(), v),
      serverTime: Number(v.serverTime) || serverNow(),
    };
  }
  function applyMatchPhaseTransition(previous, next) {
    if (
      benchmarkSystem.benchmark.active?.meta &&
      (next.status === MATCH_STATUS.ENDED || next.sessionId !== previous.sessionId)
    )
      benchmarkSystem.benchmark.finish('match ended');
    if (next.status !== 'waiting') frameSystem.integratedMenu.closeResults?.();
    const changedSession=next.sessionId!==previous.sessionId;
    if (!matchPhaseChanged(previous,next) && !changedSession) return;
    if (changedSession) { playerSystem.fall=null; playerSystem.returnAt=0; }
    if (changedSession && lifecycleSystem.shell.inMatch) {
      replaysSystem.clearReplayState();
      lifecycleSystem.shell.showMatchPresentation();
    }
    if(changedSession || next.status==='waiting'||next.status==='ended')soundSystem.resetScene?.();
    if(next.status==='warmup')soundSystem.transition?.(next,'match_starting');
    if(next.status==='active')soundSystem.transition?.(next,'ui_match');
    if(next.status==='ended'){
      const team=next.mode==='infection'?(infectionSystem.localInfected?'red':'blue'):sessionSystem.myTeam;
      const won=next.winnerId?next.winnerId===identitySystem.clientId:next.winner===team;
      const decided=next.winnerId||['blue','red'].includes(next.winner);
      soundSystem.transition?.(next,decided?(won?'victory':'defeat'):'ui_round');
    }
    if (previous.sessionId !== next.sessionId || !matchAllowsMovement(next)) {
      const held = connectionSystem.movementWatch.held;
      connectionSystem.movementWatch.reset();
      if (held && !connectionSystem.rejoin) lifecycleSystem.shell.endConnection();
    }
    if (!matchAllowsCombat(next)) {
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
      equipmentSystem.setAim(false);
      if (playerSystem.reloadRequestPending) playerSystem.clearReload();
    }
    if (next.status === MATCH_STATUS.ENDED) {
      rewardEffectsSystem.clearKillstreakFx();
      rewardsSystem.resetKillstreakClientState();
      // Final results own the match surface. Tear down the active UI through its
      // normal owner before exposing the read-only post-match presentation.
      if (chatSystem.gameTextEditorTarget) chatSystem.cancelGameTextEditor();
      if (lifecycleSystem.shell.panel === SHELL_PANEL.SETTINGS) settingsSystem.closePlayerSettings();
      else if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) adminSystem.closeAdminPanel();
      lifecycleSystem.shell.showMatchPresentation?.();
      if (lifecycleSystem.playerPointerLocked())
        (
          widgetsSystem.browserDocument.exitPointerLock || widgetsSystem.browserDocument.webkitExitPointerLock
        )?.call(widgetsSystem.browserDocument);
      controllerNavigationSystem.clearControllerUiFocus();
      playerSystem.clearReload();
      playerSystem.pendingWeapon = '';
      soundSystem.weaponSwapStartedAt = 0;
      predictionSystem.localEquipmentCooldownUntil = 0;
      movementSystem.sprintActionReadyAt = 0;
      movementSystem.clearQueuedSprintShot();
      combatSystem.resetRecoilBookkeeping();
      if (chatSystem.chatOpen)
        void chatSystem.dismissChat({
          restorePointer: false,
        });
      else widgetsSystem.chatComposer.classList.add('hide');
      scoresSystem.scoreboardOpen = false;
      scoresSystem.scoreboardPage = 0;
      scoresSystem.scoreboardPanel = null;
      feedbackSystem.clearToastNotifications();
      feedbackSystem.announcerCurrent = null;
      feedbackSystem.announcerQueue.length = 0;
      feedbackSystem.damageIndicators.length = 0;
      feedbackSystem.bloodSplats.length = 0;
    }
    if (!matchAllowsMovement(next)) {
      traversalSystem.resetTraversal();
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      playerSystem.verticalVelocity = 0;
      playerSystem.knockX = playerSystem.knockZ = 0;
      playerSystem.jumpBufferedUntil = 0;
      soundSystem.localMoveAmount = 0;
      movementSystem.crouchWanted = false;
      movementSystem.crouched = false;
      movementSystem.stopSlide();
      movementSystem.cancelSprint();
    }
    if (next.status === MATCH_STATUS.ACTIVE) {
      expireStartingClassPrompt(loadoutSystem, lifecycleSystem);
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
      connectionSystem.lastStateSent = 0;
      playerSystem.fireReadyAt = gearSystem.freshClientFireReady();
      combatSystem.battleRifleCycleStartedAt = 0;
      traversalSystem.traversal = null;
      traversalSystem.ladderState = null;
      traversalSystem.traversalIntentUntil = 0;
      playerSystem.jumpBufferedUntil = 0;
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      playerSystem.knockX = playerSystem.knockZ = 0;
    }
  }
  function applyClientMatchState(value) {
    const previous = matchSystem.matchState,
      next = normalizeClientMatch(value);
    matchSystem.matchState = next;
    diagnosticsSystem.beginDiagnosticsRound?.(next);
    applyMatchPhaseTransition(previous, next);
    if (next.mode !== 'moon' || next.status !== 'active') moonSystem.clearMoonSupply();
    if (previous.mode === 'infection' && next.mode !== 'infection') scenerySystem.applyWorldEnvironment();
    if (
      previous.infectionPhase !== next.infectionPhase ||
      previous.infectionRound !== next.infectionRound ||
      previous.mode !== next.mode
    ) {
      combatSystem.clearFireInput();
      movementSystem.clearQueuedSprintShot();
      equipmentSystem.cancelEquipmentAction();
      equipmentSystem.setAim(false);
      infectionSystem.infectionShopRects = [];
      infectionSystem.infectionPingRect = null;
      infectionSystem.infectionShopOpen = false;
      infectionSystem.infectionShopTab = 'weapons';
      infectionSystem.infectionShopIndex = 0;
      infectionSystem.infectionShopFeedback = '';
      infectionSystem.infectionShopFeedbackUntil = 0;
      infectionSystem.infectionPurchasePending = false;
      infectionSystem.clawReadyAt = 0;
      hudSystem.invalidate();
    }
    if (next.mode === 'infection' && next.infectionPhase !== previous.infectionPhase) {
      infectionSystem.clearInfectionHeldIntent();
      feedbackSystem.announcerCurrent = null;
      feedbackSystem.announcerQueue.length = 0;
      scenerySystem.applyWorldEnvironment();
      if(next.infectionPhase==='roundEnd' && next.status==='active' && ['red','blue'].includes(next.infectionWinner))
        soundSystem.transition?.(next,next.infectionWinner===(infectionSystem.localInfected?'red':'blue')?'round_won':'round_lost',next.infectionRound);
      if (next.infectionPhase === 'active')
        scoresSystem.queueAnnouncer(
          infectionSystem.localInfected ? 'HUNT THE HUMANS' : 'SURVIVE THE OUTBREAK',
          infectionSystem.localInfected
            ? 'CLAWS TO CONVERT · ABILITY TO CLOSE DISTANCE'
            : 'ONE BITE BREAKS ARMOR · THE NEXT CONVERTS',
          1600,
          2,
        );
    }
    if (
      previous.mode === 'infection' &&
      previous.infectionPhase === 'buy' &&
      (next.mode !== 'infection' || next.infectionPhase !== 'buy')
    ) {
      movementSystem.keys.clear();
      touchSystem.resetTouchInput();
      combatSystem.clearFireInput();
      devicesSystem.clearControllerGameplayInput();
      const needMouseResume =
        overlaysSystem.matchCanvasShopReleasedPointer &&
        devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.KEYBOARD_MOUSE &&
        lifecycleSystem.shell.inMatch &&
        !lifecycleSystem.shell.paused &&
        next.status === MATCH_STATUS.ACTIVE &&
        !lifecycleSystem.playerPointerLocked();
      overlaysSystem.matchCanvasShopReleasedPointer = false;
      if (needMouseResume) infectionSystem.closeInfectionSupply();
    }
    if (next.mode === 'zombies' && next.status === 'active') {
      if (next.wave > previous.wave) {
        effectsSystem.clearBullets();
        effectsSystem.clearThrowables();
        effectsSystem.clearSmokeClouds();
        rewardEffectsSystem.clearKillstreakFx();
        scoresSystem.queueAnnouncer(`WAVE ${next.wave}`, `${next.waveTotal} ZOMBIES`, 1800, 2);
      } else if (next.nextWaveAt && !previous.nextWaveAt)
        scoresSystem.queueAnnouncer('WAVE CLEARED', 'REGROUP · NEXT WAVE IN 8 SECONDS', 1800, 2);
    }
    return next;
  }
  function matchClockText() {
    const m = matchSystem.matchState,
      now = serverNow(),
      spec = gameModeSpec(m.mode);
    if (m.mode === 'infection' && m.status === 'active') {
      if (m.infectionPhase === 'waiting') return 'WAITING';
      const sec = Math.max(0, Math.ceil((m.infectionPhaseEndsAt - now) / 1000));
      return `${m.infectionPhase === 'buy' ? 'PREP ' : m.infectionPhase === 'roundEnd' ? 'NEXT ' : ''}${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    }
    if (m.status === 'warmup') return `START ${(Math.max(0, m.warmupEndsAt - now) / 1000).toFixed(1)}`;
    if (m.status === 'active') {
      if (spec.cooperative)
        return m.nextWaveAt
          ? `NEXT ${Math.max(0, Math.ceil((m.nextWaveAt - now) / 1000))}s`
          : `WAVE ${m.wave}`;
      if (spec.scoreType === 'none') return 'SANDBOX';
      const sec = Math.max(0, Math.ceil((m.endsAt - now) / 1000)),
        min = Math.floor(sec / 60);
      return `${min}:${String(sec % 60).padStart(2, '0')}`;
    }
    if (m.status === 'ended') {
      if (m.winner === 'draw') return 'DRAW';
      if (m.winnerName) return `${String(m.winnerName).toUpperCase()} WINS`;
      return `${gameModeSpec(m.mode).teamBased ? teamLabel(m.winner) : String(m.winner || '').toUpperCase()} WINS`;
    }
    return 'LOBBY';
  }
  function resetMatchPresentationForLobby() {
    infectionSystem.infectionVisuals.clear();
    infectionSystem.infectionEffectData = [];
    infectionSystem.infectionActorStates.clear();
    infectionSystem.infectionShopOpen = false;
    moonSystem.clearMoonSupply();
    if (chatSystem.chatOpen)
      void chatSystem.dismissChat({
        restorePointer: false,
      });
    else widgetsSystem.chatComposer.classList.add('hide');
    chatSystem.chatMessages.length = 0;
    scoresSystem.scoreboardOpen = false;
    scoresSystem.scoreboardPage = 0;
    scoresSystem.scoreboardPanel = null;
    feedbackSystem.clearToastNotifications();
    feedbackSystem.announcerCurrent = null;
    feedbackSystem.announcerQueue.length = 0;
    touchSystem.resetTouchInput();
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    movementSystem.keys.clear();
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
    feedbackSystem.killFeed.length = 0;
    feedbackSystem.bloodSplats.length = 0;
    feedbackSystem.damageIndicators.length = 0;
    playerSystem.flashUntil = playerSystem.flashPeakUntil = 0;
    playerSystem.equipmentDisruptedUntil = 0;
    feedbackSystem.hurtUntil = feedbackSystem.hitUntil = 0;
    feedbackSystem.hitPulse = null;
    feedbackSystem.blastFeedbackUntil =
      feedbackSystem.blastFeedbackPower =
      feedbackSystem.blastFeedbackSeed =
        0;
    feedbackSystem.headshotUntil = 0;
    playerSystem.lastShotVisualAt = 0;
    combatSystem.battleRifleCycleStartedAt = 0;
    playerSystem.wastedUntil = 0;
    playerSystem.replayDeathAt = 0;
    playerSystem.soccerLaunch = null;
    rewardsSystem.ufoLocalDeath = false;
    opticsSystem.lastWastedBy = '';
    opticsSystem.lastWastedWeapon = '';
    opticsSystem.lastWastedHeadshot = false;
    opticsSystem.lastWastedDistance = 0;
    playerSystem.fall=null;
    playerSystem.returnAt=0;
    opticsSystem.deathViewStartYaw = 0;
    opticsSystem.deathViewTargetYaw = NaN;
    opticsSystem.deathViewStartPitch = 0;
    traversalSystem.resetTraversal();
    playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    playerSystem.verticalVelocity = 0;
    playerSystem.knockX = playerSystem.knockZ = 0;
    playerSystem.jumpBufferedUntil = 0;
    movementSystem.crouchWanted = false;
    movementSystem.crouched = false;
    movementSystem.crouchBlend = 0;
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    equipmentSystem.setAim(false);
    hudSystem.hudLayout = null;
    hudSystem.invalidate();
    predictionSystem.resetLocalPredictionHistory();
    snapshotSystem.resetRemoteNetworkTiming();
    snapshotSystem.localDrive=null;
    movementSystem.viewFeetY=NaN;
    playerSystem.clearCorrectionView();
  }
  function handleMatchLobby(m) {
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
    applyClientMatchState(m.match);
    overlaysSystem.setMatchCustomization(m.custom);
    const players = Array.isArray(m.players) ? m.players : [],
      bots = Array.isArray(m.bots) ? m.bots : [],
      self =
        players.find((player) => identitySystem.samePlayerId(player?.id, identitySystem.clientId)) || null;
    if (self) {
      infectionSystem.applyInfectionSelf(self);
      sessionSystem.setLocalTeam(self.team || sessionSystem.myTeam, {
        source: 'match_lobby_self',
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
      playerSystem.currentWeapon = gearSystem.primaryWeapon;
      sessionSystem.godMode = !!self.godMode;
      playerSystem.hp = Math.max(0, Math.min(100, Number(self.hp ?? 100) || 0));
      scoresSystem.myStats = {
        kills: Number(self.kills) || 0,
        deaths: Number(self.deaths) || 0,
      };
      playerSystem.ammo = equipmentSystem.normalizeClientAmmo(self.ammo);
      playerSystem.equipment = equipmentSystem.normalizeEquipment(self.equipment);
      sessionSystem.selfColor = rulesSystem.localDisplayColor();
      modelsSystem.syncLocalWeaponModel();
    }
    lobbySystem.lobbyLoadoutDraft = null;
    lobbySystem.lobbyClassDrafts = null;
    lobbySystem.lobbyLoadoutDirty = false;
    lobbySystem.lobbyStartingClassId = normalizeLoadoutClassId(gearSystem.activeClassId);
    loadoutSystem.loadoutEditClass.lobby = normalizeLoadoutClassId(gearSystem.activeClassId);
    loadoutSystem.rememberLoadoutClasses(gearSystem.loadoutClasses, gearSystem.activeClassId);
    snapshotSystem.pendingGameSnapshot = self
      ? snapshotSystem.gameSnapshot(self, players, bots, m.match?.serverTime)
      : null;
    lobbySystem.replaceLobbyParticipants(players, bots);
    resetMatchPresentationForLobby();
    sessionSystem.syncRelationshipPresentation();
    lobbySystem.syncPauseContext();
    lobbySystem.showLobby();
  }

  function normalizeBotConfig(value) {
    const v = value && typeof value === 'object' ? value : {};
    const blueBots = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(v.blueBots) || 0))),
      redBots = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(v.redBots) || 0)));
    const diff = ['easy', 'normal', 'hard', 'elite'].includes(String(v.difficulty || 'normal').toLowerCase())
      ? String(v.difficulty || 'normal').toLowerCase()
      : 'normal';
    return {
      blueBots,
      redBots,
      difficulty: diff,
    };
  }
  function syncBotRoster(list) {
    const incoming = new Set((list || []).map((b) => b.id));
    for (const [id, r] of actorsSystem.remotes) {
      if (r.bot && !incoming.has(id)) actorsSystem.removeRemote(id);
    }
    for (const b of list || []) actorsSystem.upsertRemote(b, true);
    lobbySystem.syncPauseContext();
  }
  function handleHit(m) {
    const targetRemote = actorsSystem.remotes.get(m.target);
    const fall=m.wasted ? fallStyle(rulesSystem.currentGameMode(),m.weapon,m.replayDeathAt || m.respawnAt,m.target,m.blast) : null;
    if (fall && targetRemote) { targetRemote.fall=fall; targetRemote.fallFloor=null; }
    if (targetRemote) {
      targetRemote.hp = m.hp;
      if (m.wasted) {
        targetRemote.ufoDeath = m.weapon === 'ufo';
        if(m.weapon==='soccerBall') targetRemote.soccerLaunch=createSoccerLaunch(targetRemote.group.position,m.knockback);
        targetRemote.group.visible = !targetRemote.ufoDeath;
        targetRemote.traversal = null;
        targetRemote.ladder = null;
      }
    }
    const blocked = m.blockedDamage > 0 && !(m.damage > 0);
    let shieldBroken = false;
    if (m.target === identitySystem.clientId) {
      playerSystem.hp = m.hp;
      if (m.damage > 0 && infectionSystem.infectionShopOpen && playerSystem.hp > 0)
        infectionSystem.closeInfectionSupply();
      if (Number.isFinite(Number(m.armor))) {
        const previousArmor = infectionSystem.localArmor;
        infectionSystem.localArmor = Math.max(0, Number(m.armor));
        shieldBroken =
          rulesSystem.currentGameMode() === 'infection' &&
          previousArmor > 0 &&
          infectionSystem.localArmor === 0;
      }
      if (!blocked) {
        if (m.blast && diagnosticsSystem.diagnosticsRecordingEnabled())
          diagnosticsSystem.diagnosticsRecordEvent('blast_hit', {
            weapon: String(m.weapon || ''),
            damage: Number(m.damage) || 0,
            distance: diagnosticsSystem.diagnosticsRound(Number(m.distance) || 0, 2),
            directImpact: !!m.directImpact,
          });
        if (!m.impulse || !predictionSystem.applyImpact(m.impulse)) {
          playerSystem.knockX += m.knockback?.x || 0;
          playerSystem.knockZ += m.knockback?.z || 0;
          if (Number(m.knockback?.y) > 0)
            playerSystem.verticalVelocity = Math.max(playerSystem.verticalVelocity, m.knockback?.y || 0);
          if (Number(m.knockback?.y) > 0) playerSystem.onGround = false;
        }
      }
      playerSystem.syncLocalStatus();
      if (m.wasted && (!playerSystem.fall || playerSystem.fall.until !== m.respawnAt)) {
        rewardsSystem.ufoLocalDeath = m.weapon === 'ufo';
        playerSystem.soccerLaunch=m.weapon==='soccerBall'?createSoccerLaunch(movementSystem.position,m.knockback):null;
        rewardsSystem.killstreakControlUntil = 0;
        playerSystem.fall={...fall,until:m.respawnAt};
        playerSystem.returnAt=0;
        enterLocalDeath(m);
        soundSystem.fallCue?.(playerSystem.fall);
        hudSystem.invalidate();
      }
    }
    feedbackSystem.presentHit(m, { targetRemote, blocked, shieldBroken });
  }
  function handleKill(m) {
    if (!m?.attacker || !m?.victim) return;
    const local=m.victim.id===identitySystem.clientId;
    const fall=local?playerSystem.fall:actorsSystem.remotes.get(m.victim.id)?.fall;
    replaysSystem.recordReplayEvent({ type: 'death', fall, actorId: m.victim.id, weapon: m.weapon, at: m.at ?? serverNow() });
    const update = (p) => {
      if (!p) return;
      if (p.id === identitySystem.clientId) {
        scoresSystem.myStats.kills = Number(p.kills) || 0;
        scoresSystem.myStats.deaths = Number(p.deaths) || 0;
      } else {
        const r = actorsSystem.remotes.get(p.id);
        if (r) {
          r.kills = Number(p.kills) || 0;
          r.deaths = Number(p.deaths) || 0;
        }
      }
    };
    update(m.attacker);
    update(m.victim);
    const victimRemote = actorsSystem.remotes.get(m.victim.id);
    if (victimRemote && rulesSystem.modeFriendly(victimRemote.team))
      actorsSystem.createTeammateDeathMarker(victimRemote);
    if (m.victim.id === identitySystem.clientId) {
      opticsSystem.lastWastedBy = m.attacker.name || 'Player';
      opticsSystem.lastWastedWeapon = m.weapon || '';
      opticsSystem.lastWastedHeadshot = !!m.headshot;
      opticsSystem.lastWastedDistance = Math.max(0, Number(m.distance) || 0);
      // enterLocalDeath already resolved the hit origin. A delayed remote model
      // may have moved by the time the score notification arrives.
    }
    const mine = m.attacker.id === identitySystem.clientId && m.victim.id !== identitySystem.clientId;
    if (mine) {
      // One visual pulse can represent several kills in the same server tick.
      const pulse=feedbackSystem.showHitmarker('elimination');
      if(soundSystem.elimination?.(m,matchSystem.matchState.sessionId)!==false && (pulse||m.headshot)){
        if(m.headshot) soundSystem.soundHeadshot();else soundSystem.soundKill();
        if(m.weapon==='soccerBall'&&(m.distance>=20||m.multiKill>=2||m.finalKill)&&Math.random()<.22)
          soundSystem.playSoundCue('cheer',.54);
      }
    }
    if(m.weapon==='devourer'&&m.victim.id===identitySystem.clientId)
      soundSystem.radio?.('exit',m.at);
    feedbackSystem.addKillFeed(m);
    const localDeath =
      identitySystem.samePlayerId(m.victim.id, identitySystem.clientId) &&
      !identitySystem.samePlayerId(m.attacker.id, identitySystem.clientId);
    if (localDeath) benchmarkSystem.benchmark.death(m);
    if (m.finalKill) replaysSystem.scheduleReplayFromKill(m, 'final');
    else if (localDeath && rulesSystem.currentGameMode() !== 'infection') {
      if(!replaysSystem.scheduleReplayFromKill(m, 'killcam') && playerSystem.replayDeathAt)
        replaysSystem.releaseMissingReplay?.(playerSystem.replayDeathAt);
    }
  }
  function deathLookYawFromHit(m) {
    const attacker =
      m?.attacker && m.attacker !== identitySystem.clientId ? actorsSystem.remotes.get(m.attacker) : null;
    return damageSourceYaw(
      resolveDamageSource(m, attacker?.group.position),
      graphicsSystem.camera?.position || movementSystem.position,
    );
  }
  function enterLocalDeath(m) {
    const now = performance.now();
    opticsSystem.deathViewStartYaw = movementSystem.effectiveAimYaw();
    opticsSystem.deathViewTargetYaw = deathLookYawFromHit(m);
    opticsSystem.deathViewStartPitch = predictionSystem.effectiveAimPitch();
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    traversalSystem.resetTraversal();
    playerSystem.jumpBufferedUntil = 0;
    playerSystem.wastedUntil = m.respawnAt || serverNow() + rulesSystem.worldSettings.combat.respawnMs;
    playerSystem.replayDeathAt = Number(m.replayDeathAt)||0;
    playerSystem.replayDeathReceivedAt=performance.now();
    soundSystem.deathAnimStartedAt = now;
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    movementSystem.clearQueuedSprintShot();
    equipmentSystem.setAim(false);
    combatSystem.resetRecoilBookkeeping();
    playerSystem.clearReload();
    playerSystem.pendingWeapon = '';
    soundSystem.weaponSwapStartedAt = 0;
    predictionSystem.localEquipmentCooldownUntil = 0;
    movementSystem.sprintActionReadyAt = 0;
    playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
    soundSystem.localMoveAmount = 0;
  }
  function handleRespawn(player) {
    if (!player?.id) return;
    const selfRespawn = player.id === identitySystem.clientId;
    if (selfRespawn) {
      if (Number(player.hp)>0) {
        playerSystem.returnAt=playerSystem.fall && !lifecycleSystem.shell.connecting ? performance.now() : 0;
        playerSystem.fall=null;
        playerSystem.soccerLaunch=null;
        hudSystem.invalidate();
      }
      rewardsSystem.ufoLocalDeath = Number(player.hp) <= 0 && !!player.ufoDeath;
      rewardsSystem.ufoLocalLift = 0;
      rewardsSystem.killstreakControlUntil = 0;
      const wasReplay = !!replaysSystem.replayPresentation?.();
      const sameDeath = Number(player.hp) <= 0 && player.replayDeathAt && player.replayDeathAt === playerSystem.replayDeathAt;
      if (!sameDeath) {
        replaysSystem.replayExit = null;
        if (replaysSystem.replayPending?.kind === 'killcam') replaysSystem.replayPending = null;
        if (replaysSystem.replayPlayback?.kind === 'killcam')
          replaysSystem.stopReplayPlayback({
            reason: 'respawn',
            sendSkip: false,
          });
        if (wasReplay && !replaysSystem.replayPresentation?.()) lifecycleSystem.shell.render?.('life-restored');
      }
      if (Number(player.hp) > 0) {
        // A new life is authoritative. Discard old movement probes as well as
        // prediction history, and resume continuous stick input without
        // carrying discrete presses across the killcam.
        devicesSystem.suspendGameplayInput({resumeAxes:!lifecycleSystem.shell.paused && !lifecycleSystem.shell.panel});
        const wasHeld=connectionSystem.movementWatch.held;
        connectionSystem.movementWatch.reset();
        if(wasHeld&&!connectionSystem.rejoin)lifecycleSystem.shell.endConnection();
      }
      feedbackSystem.damageIndicators.length = 0;
      infectionSystem.infectionPurchasePending = false;
      if (rulesSystem.currentGameMode() === 'infection' && Number(player.hp) > 0) {
        infectionSystem.clearInfectionHeldIntent();
        if (infectionSystem.infectionShopOpen) infectionSystem.closeInfectionSupply();
      }
      infectionSystem.applyInfectionSelf(player);
    }
    diagnosticsSystem.diagnosticsRecordEvent('respawn', {
      playerId: String(player.id),
      self: selfRespawn,
      fireHeld: devicesSystem.fireInputHeld(),
      recoilDebtPitch: diagnosticsSystem.diagnosticsRound(playerSystem.recoilDebtPitch),
      recoilPatternPitch: diagnosticsSystem.diagnosticsRound(playerSystem.recoilPatternPitch),
      recoilBurst: !!playerSystem.recoilBurstActive,
      recoilStep: Number(combatSystem.localRecoilStep[playerSystem.currentWeapon] ?? -1),
    });
    if (selfRespawn) {
      opticsSystem.resetSniperBreath();
      combatSystem.resetRecoilBookkeeping();
      combatSystem.resetShotHistory();
    }
    // Snapshot application also uses this entry point. A reconnect can legitimately
    // restore a player who is still inside the death/respawn window; do not treat
    // that snapshot as a respawn merely because the world is being rebuilt.
    if (player.id === identitySystem.clientId && Math.max(0, Number(player.hp) || 0) <= 0) {
      predictionSystem.resetLocalPredictionHistory();
      playerSystem.hp = 0;
      playerSystem.replayDeathAt = Number(player.replayDeathAt)||0;
      playerSystem.replayDeathReceivedAt=performance.now();
      if(playerSystem.replayDeathAt)replaysSystem.releaseMissingReplay?.(playerSystem.replayDeathAt);
      scoresSystem.myStats = {
        kills: Number(player.kills ?? scoresSystem.myStats.kills) || 0,
        deaths: Number(player.deaths ?? scoresSystem.myStats.deaths) || 0,
      };
      playerSystem.wastedUntil = Math.max(
        serverNow() + 120,
        Number(player.wastedUntil) || serverNow() + rulesSystem.worldSettings.combat.respawnMs,
      );
      playerSystem.yaw = Number.isFinite(Number(player.yaw)) ? Number(player.yaw) : playerSystem.yaw;
      playerSystem.pitch = Number.isFinite(Number(player.pitch)) ? Number(player.pitch) : playerSystem.pitch;
      opticsSystem.deathViewStartYaw = playerSystem.yaw;
      opticsSystem.deathViewTargetYaw = playerSystem.yaw;
      opticsSystem.deathViewStartPitch = playerSystem.pitch;
      soundSystem.deathAnimStartedAt = performance.now() - 700;
      movementSystem.position.set(
        Number(player.x) || 0,
        Number(player.y) ||
          mapsSystem.worldSupportHeight(Number(player.x) || 0, Number(player.z) || 0, 0, false),
        Number(player.z) || 0,
      );
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      playerSystem.verticalVelocity = 0;
      playerSystem.knockX = playerSystem.knockZ = 0;
      playerSystem.clearCorrectionView();
      playerSystem.resetViewVertical();
      combatSystem.clearFireInput();
      equipmentSystem.cancelEquipmentAction();
      equipmentSystem.setAim(false);
      playerSystem.clearReload();
      playerSystem.pendingWeapon = '';
      playerSystem.syncLocalStatus();
      return;
    }
    if (player.id === identitySystem.clientId) {
      predictionSystem.resetLocalPredictionHistory();
      playerSystem.hp = Math.max(0, Math.min(infectionSystem.localMaxHp, Number(player.hp ?? 100) || 0));
      scoresSystem.myStats = {
        kills: Number(player.kills ?? scoresSystem.myStats.kills) || 0,
        deaths: Number(player.deaths ?? scoresSystem.myStats.deaths) || 0,
      };
      playerSystem.wastedUntil = 0;
      playerSystem.replayDeathAt = 0;
      opticsSystem.lastWastedBy = '';
      opticsSystem.lastWastedWeapon = '';
      opticsSystem.lastWastedHeadshot = false;
      opticsSystem.lastWastedDistance = 0;
      opticsSystem.deathViewStartYaw = 0;
      opticsSystem.deathViewTargetYaw = NaN;
      opticsSystem.deathViewStartPitch = 0;
      feedbackSystem.bloodSplats.length = 0;
      feedbackSystem.damageIndicators.length = 0;
      playerSystem.flashUntil = playerSystem.flashPeakUntil = 0;
      playerSystem.equipmentDisruptedUntil = Number(player.equipmentDisruptedUntil) || 0;
      feedbackSystem.hurtUntil = feedbackSystem.hitUntil = 0;
      feedbackSystem.hitPulse = null;
      feedbackSystem.blastFeedbackUntil =
        feedbackSystem.blastFeedbackPower =
        feedbackSystem.blastFeedbackSeed =
          0;
      playerSystem.lastShotVisualAt = 0;
      predictionSystem.localEquipmentCooldownUntil = 0;
      sessionSystem.pendingTeam = player.pendingTeam || '';
      sessionSystem.setLocalTeam(player.team || sessionSystem.myTeam, {
        source: 'respawn',
      });
      if (player.activeClassId) gearSystem.activeClassId = normalizeLoadoutClassId(player.activeClassId);
      gearSystem.pendingClassId = player.pendingClassId ? normalizeLoadoutClassId(player.pendingClassId) : '';
      sessionSystem.selfColor = rulesSystem.localDisplayColor();
      gearSystem.primaryWeapon = infectionSystem.activePrimaryWeaponAllowed(player.primaryWeapon)
        ? player.primaryWeapon
        : gearSystem.primaryWeapon;
      gearSystem.secondaryWeapon = SECONDARY_WEAPONS.includes(player.secondaryWeapon)
        ? player.secondaryWeapon
        : gearSystem.secondaryWeapon;
      loadoutSystem.applyAttachmentState(player);
      gearSystem.tacticalEquipment = normalizeTactical(player.tactical);
      gearSystem.lethalEquipment = normalizeLethal(player.lethal);
      gearSystem.activeMelee=normalizeMelee(player.melee,gearSystem.loadoutClasses?.find(c=>c.id===gearSystem.activeClassId)?.melee);
      gearSystem.pendingLoadout = null;
      loadoutSystem.rememberPrimary(gearSystem.primaryWeapon);
      loadoutSystem.rememberSecondary(gearSystem.secondaryWeapon);
      loadoutSystem.rememberAttachments(gearSystem.primaryAttachments, gearSystem.secondaryAttachments);
      loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
      loadoutSystem.rememberLoadoutClasses(gearSystem.loadoutClasses, gearSystem.activeClassId);
      playerSystem.currentWeapon =
        player.weapon === gearSystem.secondaryWeapon || player.weapon === gearSystem.primaryWeapon
          ? player.weapon
          : gearSystem.primaryWeapon;
      opticsSystem.resetSniperBreath();
      opticsSystem.adsWanted = false;
      movementSystem.crouchWanted = movementSystem.crouched = !!player.crouched;
      movementSystem.crouchBlend = movementSystem.crouched ? 1 : 0;
      movementSystem.stopSlide();
      movementSystem.cancelSprint();
      playerSystem.ammo = equipmentSystem.normalizeClientAmmo(player.ammo);
      playerSystem.equipment = equipmentSystem.normalizeEquipment(player.equipment);
      playerSystem.pendingWeapon = '';
      playerSystem.syncReload(player);
      soundSystem.deathAnimStartedAt = 0;
      soundSystem.landingKick = 0;
      soundSystem.nextFootstepAt = 0;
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
      soundSystem.warmWeaponAudio(playerSystem.currentWeapon);
      modelsSystem.syncLocalWeaponModel();
      traversalSystem.traversal = player.traversal
        ? traversalSystem.traversalPlanFromServer({
            id: identitySystem.clientId,
            accepted: true,
            ...player.traversal,
          })
        : null;
      traversalSystem.ladderState = player.ladder
        ? traversalSystem.ladderStateFromServer(player.ladder)
        : null;
      traversalSystem.ladderSeq = Math.max(
        traversalSystem.ladderSeq,
        Math.floor(Number(player.ladder?.seq) || 0),
      );
      traversalSystem.traversalIntentUntil = 0;
      traversalSystem.traversalIntentSeq = 0;
      traversalSystem.traversalConsumedIntentSeq = 0;
      playerSystem.yaw = Number.isFinite(Number(player.yaw)) ? Number(player.yaw) : playerSystem.yaw;
      playerSystem.pitch = Number.isFinite(Number(player.pitch)) ? Number(player.pitch) : 0;
      movementSystem.position.set(player.x, player.y, player.z);
      playerSystem.clearCorrectionView();
      playerSystem.resetViewVertical();
      playerSystem.verticalVelocity = Number.isFinite(Number(player.verticalVelocity))
        ? Number(player.verticalVelocity)
        : 0;
      playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
      playerSystem.onGround = player.grounded !== false;
      playerSystem.lastGroundedAt = playerSystem.onGround ? performance.now() : 0;
      playerSystem.jumpBufferedUntil = 0;
      playerSystem.jumpSeq = Math.max(playerSystem.jumpSeq, Math.floor(Number(player.jumpSeq) || 0));
      playerSystem.knockX = playerSystem.knockZ = 0;
      graphicsSystem.camera.rotation.z = 0;
      playerSystem.syncLocalStatus();
      return;
    }
    actorsSystem.upsertRemote(player, true);
  }
  matchSystem.matchState = {
    status: 'waiting',
    round: 1,
    mode: DEFAULT_GAME_MODE,
    blueScore: 0,
    redScore: 0,
    scoreLimit: DEFAULT_MATCH_RULES.scoreLimit,
    timeLimitMs: DEFAULT_MATCH_RULES.timeLimitMs,
    minimapRevealAll: false,
    minimapDirectional: false,
    warmupEndsAt: 0,
    endsAt: 0,
    winner: '',
    winnerId: '',
    winnerName: '',
    reason: '',
    serverTime: 0,
  };
  matchSystem.botConfig = {
    blueBots: 0,
    redBots: 0,
    difficulty: 'normal',
  };
  Object.assign(matchSystem, {
    handleHit,
    handleKill,
    serverNow,
    normalizeClientMatch,
    applyMatchPhaseTransition,
    applyClientMatchState,
    matchClockText,
    handleMatchLobby,
    normalizeBotConfig,
    syncBotRoster,
    enterLocalDeath,
    handleRespawn,
  });
}
