import { mergeRoomResult } from '../match-results.js?v=3.0.3';
export function installMessagesSystem({
  infectionSystem,
  identitySystem,
  scoresSystem,
  snapshotSystem,
  lifecycleSystem,
  messagesSystem,
  statePacketsSystem,
  infectionPacketsSystem,
  lobbyPacketsSystem,
  eventsPacketsSystem,
}) {
  function handleMessage(m) {
    if (['match', 'matchLobby', 'matchReset'].includes(m.t) && Object.hasOwn(m, 'lastResult'))
      scoresSystem.roomLastResult = mergeRoomResult(scoresSystem.roomLastResult, m.lastResult);
    // Loading the real renderer is asynchronous. Merge authoritative actor
    // updates into the pending snapshot so role/spawn packets received meanwhile
    // cannot be overwritten by the earlier warmup snapshot.
    if (snapshotSystem.pendingGameSnapshot && lifecycleSystem.shell.connecting) {
      const merge = (player) => {
        if (!player?.id) return;
        const list = player.bot
            ? snapshotSystem.pendingGameSnapshot.bots
            : snapshotSystem.pendingGameSnapshot.players,
          index = list.findIndex((p) => p.id === player.id);
        if (index >= 0)
          list[index] = {
            ...list[index],
            ...player,
          };
        else list.push(player);
        if (identitySystem.samePlayerId(player.id, identitySystem.clientId))
          snapshotSystem.pendingGameSnapshot.self = {
            ...snapshotSystem.pendingGameSnapshot.self,
            ...player,
          };
      };
      if (m.player) merge(m.player);
      if (m.t === 'botState') for (const p of m.bots || []) merge(p);
    }
    if (m.self) infectionSystem.applyInfectionSelf(m.self);
    if (m.player && identitySystem.samePlayerId(m.player.id, identitySystem.clientId))
      infectionSystem.applyInfectionSelf(m.player);
    switch (m.t) {
      case 'moonSupply':
        return statePacketsSystem.onPacketMoonSupplyMessage(m);
      case 'moonSupplyClaim':
        return statePacketsSystem.onPacketMoonSupplyClaimMessage(m);
      case 'infectionRole':
        return infectionPacketsSystem.onPacketInfectionRoleMessage(m);
      case 'infectionEconomy':
        return infectionPacketsSystem.onPacketInfectionEconomyMessage(m);
      case 'infectionAttack':
        return infectionPacketsSystem.onPacketInfectionAttackMessage(m);
      case 'infectionClawResult':
        return infectionPacketsSystem.onPacketInfectionClawResultMessage(m);
      case 'infectionConverted':
        return infectionPacketsSystem.onPacketInfectionConvertedMessage(m);
      case 'infectionWorld':
        return infectionPacketsSystem.onPacketInfectionWorldMessage(m);
      case 'infectionAbility':
        return infectionPacketsSystem.onPacketInfectionAbilityMessage(m);
      case 'infectionBreak':
        return infectionPacketsSystem.onPacketInfectionBreakMessage(m);
      case 'infectionState':
        return infectionPacketsSystem.onPacketInfectionStateMessage(m);
      case 'infectionAction':
        return infectionPacketsSystem.onPacketInfectionActionMessage(m);
      case 'infectionEffects':
        return infectionPacketsSystem.onPacketInfectionEffectsMessage(m);
      case 'infectionStartBlocked':
        return infectionPacketsSystem.onPacketInfectionStartBlockedMessage(m);
      case 'infectionNotice':
        return infectionPacketsSystem.onPacketInfectionNoticeMessage(m);
      case 'infectionScreech':
        return infectionPacketsSystem.onPacketInfectionScreechMessage(m);
      case 'infectionBuy':
        return infectionPacketsSystem.onPacketInfectionBuyMessage(m);
      case 'welcome':
        return lobbyPacketsSystem.onPacketWelcomeMessage(m);
      case 'join':
        return lobbyPacketsSystem.onPacketJoinMessage(m);
      case 'leave':
        return lobbyPacketsSystem.onPacketLeaveMessage(m);
      case 'name':
        return lobbyPacketsSystem.onPacketNameMessage(m);
      case 'lobbyPlayer':
        return lobbyPacketsSystem.onPacketLobbyPlayerMessage(m);
      case 'state':
        return statePacketsSystem.onPacketStateMessage(m);
      case 'traverse':
        return statePacketsSystem.onPacketTraverseMessage(m);
      case 'ladder':
        return statePacketsSystem.onPacketLadderMessage(m);
      case 'correction':
        return statePacketsSystem.onPacketCorrectionMessage(m);
      case 'botState':
        return statePacketsSystem.onPacketBotStateMessage(m);
      case 'shot':
        return eventsPacketsSystem.onPacketShotMessage(m);
      case 'projectileState':
        return eventsPacketsSystem.onPacketProjectileStateMessage(m);
      case 'bulletImpact':
        return eventsPacketsSystem.onPacketBulletImpactMessage(m);
      case 'bulletEnd':
        return eventsPacketsSystem.onPacketBulletEndMessage(m);
      case 'equipment':
        return eventsPacketsSystem.onPacketEquipmentMessage(m);
      case 'killstreakLoadout':
        return eventsPacketsSystem.onPacketKillstreakLoadoutMessage(m);
      case 'killstreakState':
        return eventsPacketsSystem.onPacketKillstreakStateMessage(m);
      case 'killstreakAck':
        return eventsPacketsSystem.onPacketKillstreakAckMessage(m);
      case 'killstreakControl':
        return eventsPacketsSystem.onPacketKillstreakControlMessage(m);
      case 'killstreakFx':
        return eventsPacketsSystem.onPacketKillstreakFxMessage(m);
      case 'equipmentAction':
        return eventsPacketsSystem.onPacketEquipmentActionMessage(m);
      case 'throwable':
        return eventsPacketsSystem.onPacketThrowableMessage(m);
      case 'throwableState':
        return eventsPacketsSystem.onPacketThrowableStateMessage(m);
      case 'throwableImpact':
        return eventsPacketsSystem.onPacketThrowableImpactMessage(m);
      case 'throwAck':
        return eventsPacketsSystem.onPacketThrowAckMessage(m);
      case 'throwableEnd':
        return eventsPacketsSystem.onPacketThrowableEndMessage(m);
      case 'flashDetonate':
        return eventsPacketsSystem.onPacketFlashDetonateMessage(m);
      case 'smokeDetonate':
        return eventsPacketsSystem.onPacketSmokeDetonateMessage(m);
      case 'flashEffect':
        return eventsPacketsSystem.onPacketFlashEffectMessage(m);
      case 'explosion':
        return eventsPacketsSystem.onPacketExplosionMessage(m);
      case 'chat':
        return lobbyPacketsSystem.onPacketChatMessage(m);
      case 'loadout':
        return eventsPacketsSystem.onPacketLoadoutMessage(m);
      case 'weapon':
        return eventsPacketsSystem.onPacketWeaponMessage(m);
      case 'reload':
        return eventsPacketsSystem.onPacketReloadMessage(m);
      case 'reloadShell':
        return eventsPacketsSystem.onPacketReloadShellMessage(m);
      case 'god':
        return lobbyPacketsSystem.onPacketGodMessage(m);
      case 'adminRole':
        return lobbyPacketsSystem.onPacketAdminRoleMessage(m);
      case 'teamQueued':
        return lobbyPacketsSystem.onPacketTeamQueuedMessage(m);
      case 'matchLobby':
        return lobbyPacketsSystem.onPacketMatchLobbyMessage(m);
      case 'match':
        return lobbyPacketsSystem.onPacketMatchMessage(m);
      case 'matchReset':
        return lobbyPacketsSystem.onPacketMatchResetMessage(m);
      case 'kill':
        return statePacketsSystem.onPacketKillMessage(m);
      case 'replaySkip':
        return statePacketsSystem.onPacketReplaySkipMessage(m);
      case 'settings':
        return lobbyPacketsSystem.onPacketSettingsMessage(m);
      case 'bots':
        return lobbyPacketsSystem.onPacketBotsMessage(m);
      case 'notice':
        return lobbyPacketsSystem.onPacketNoticeMessage(m);
      case 'pong':
        return statePacketsSystem.onPacketPongMessage(m);
      case 'health':
        return statePacketsSystem.onPacketHealthMessage(m);
      case 'hit':
        return statePacketsSystem.onPacketHitMessage(m);
      case 'respawn':
        return statePacketsSystem.onPacketRespawnMessage(m);
    }
  }
  Object.assign(messagesSystem, { handleMessage });
}
