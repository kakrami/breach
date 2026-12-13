import { INFECTION_SHOP as INFECTION_CATALOG } from '../infection-rules.js?v=3.0.2';
export function installInfectionPacketsSystem({
  replaysSystem,
  infectionSystem,
  identitySystem,
  matchSystem,
  playerSystem,
  feedbackSystem,
  soundSystem,
  actorsSystem,
  lobbySystem,
  infectionPacketsSystem,
}) {
  function onPacketInfectionRoleMessage(m) {
    infectionSystem.applyInfectionRole(m.player);
    return;
  }
  function onPacketInfectionEconomyMessage(m) {
    infectionSystem.applyInfectionEconomy(m);
    return;
  }
  function onPacketInfectionAttackMessage(m) {
    const r = actorsSystem.remotes.get(m.id);
    if (r) {
      r.attackAt = Number(m.attackAt) || matchSystem.serverNow();
      r.infectionImpactAt = Number(m.impactAt) || r.attackAt;
      soundSystem.playSpatialCue(
        'infectionClaw',
        r.group.position.x,
        r.group.position.y + 1,
        r.group.position.z,
        12,
        0.5,
      );
    }
    return;
  }
  function onPacketInfectionClawResultMessage(m) {
    if (m.accepted && m.hit && feedbackSystem.showHitmarker()) soundSystem.soundHitmarker();
    return;
  }
  function onPacketInfectionConvertedMessage(m) {
    return;
  }
  function onPacketInfectionWorldMessage(m) {
    infectionSystem.syncInfectionField(m);
    return;
  }
  function onPacketInfectionAbilityMessage(m) {
    soundSystem.playSpatialCue('infectionScreech', m.x, m.y, m.z, 22, 0.4);
    return;
  }
  function onPacketInfectionBreakMessage(m) {
    soundSystem.playSpatialCue('impactWall', m.x, m.y, m.z, 22, m.destroyed ? 0.8 : 0.4);
    return;
  }
  function onPacketInfectionStateMessage(m) {
    if (identitySystem.samePlayerId(m.player?.id, identitySystem.clientId))
      infectionSystem.applyInfectionInventory(m.player);
    else if (m.player) replaysSystem.upsertRemote(m.player, false);
    return;
  }
  function onPacketInfectionActionMessage(m) {
    if (!infectionSystem.infectionReceiptCurrent(m)) return;
    if (m.player) infectionSystem.applyInfectionInventory(m.player);
    if (!m.accepted && m.action === 'build') feedbackSystem.showActionFeedback('SPACE BLOCKED', 'build');
    return;
  }
  function onPacketInfectionEffectsMessage(m) {
    for (const e of m.effects || [])
      if (
        e.kind !== 'projectile' &&
        !infectionSystem.infectionEffectData.some((old) => old.id === e.id && old.kind === e.kind)
      )
        soundSystem.playSpatialCue('infectionFrost', e.x, e.y, e.z, 35, 0.7);
    infectionSystem.infectionEffectData = m.effects || [];
    infectionSystem.infectionVisuals.effects(infectionSystem.infectionEffectData);
    return;
  }
  function onPacketInfectionStartBlockedMessage(m) {
    infectionSystem.infectionStartProblem = String(
      m.message || 'Choose a map with more covered spawn locations.',
    );
    feedbackSystem.showToast(infectionSystem.infectionStartProblem, {
      priority: 3,
    });
    lobbySystem.syncLobby();
    return;
  }
  function onPacketInfectionNoticeMessage(m) {
    if (!['PREPARE', 'OUTBREAK'].includes(m.title))
      feedbackSystem.showToast([m.title, m.subtitle].filter(Boolean).join(' · '));
    return;
  }
  function onPacketInfectionScreechMessage(m) {
    soundSystem.playSpatialCue('infectionScreech', m.x, m.y + 1, m.z, 38, 0.65);
    return;
  }
  function onPacketInfectionBuyMessage(m) {
    if (!infectionSystem.infectionReceiptCurrent(m)) return;
    infectionSystem.infectionPurchasePending = false;
    infectionSystem.applyInfectionInventory(m.player);
    if (m.accepted && INFECTION_CATALOG[m.item]?.weapon) {
      playerSystem.pendingWeapon = '';
      playerSystem.reloadRequestPending = false;
      playerSystem.reloadUntil = 0;
      playerSystem.reloadWeapon = '';
      soundSystem.reloadStartedAt = 0;
    }
    infectionSystem.showInfectionShopFeedback(
      m.cancelled
        ? 'RESERVATION CANCELLED'
        : m.accepted
          ? `${INFECTION_CATALOG[m.item]?.label || 'ITEM'} ${INFECTION_CATALOG[m.item]?.classId ? (infectionSystem.localInfected ? 'QUEUED FOR NEXT SPAWN' : 'PREFERRED INFECTED CLASS') : INFECTION_CATALOG[m.item]?.weapon ? 'EQUIPPED FREE' : 'RESERVED · CHARGED ONLY IF HUMAN'}`
          : String(m.reason || 'PURCHASE UNAVAILABLE')
              .replaceAll('_', ' ')
              .toUpperCase(),
    );
    return;
  }
  Object.assign(infectionPacketsSystem, {
    onPacketInfectionRoleMessage,
    onPacketInfectionEconomyMessage,
    onPacketInfectionAttackMessage,
    onPacketInfectionClawResultMessage,
    onPacketInfectionConvertedMessage,
    onPacketInfectionWorldMessage,
    onPacketInfectionAbilityMessage,
    onPacketInfectionBreakMessage,
    onPacketInfectionStateMessage,
    onPacketInfectionActionMessage,
    onPacketInfectionEffectsMessage,
    onPacketInfectionStartBlockedMessage,
    onPacketInfectionNoticeMessage,
    onPacketInfectionScreechMessage,
    onPacketInfectionBuyMessage,
  });
}
