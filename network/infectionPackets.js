import { INFECTION_SHOP as INFECTION_CATALOG } from '../infection-rules.js?v=4.14.127';
export function createInfectionPackets({
  infectionSystem,
  identitySystem,
  matchSystem,
  playerSystem,
  feedbackSystem,
  soundSystem,
  actorsSystem,
  lobbySystem,
}) {
  return {
    infectionRole: (m) => infectionSystem.applyInfectionRole(m.player),
    infectionEconomy: (m) => infectionSystem.applyInfectionEconomy(m),
    infectionAttack(m) {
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
    },
    infectionClawResult(m) {
      if (m.accepted && m.hit && feedbackSystem.showHitmarker()) soundSystem.soundHitmarker();
    },
    infectionConverted(m) {
      if(m.attacker===identitySystem.clientId)soundSystem.radio?.('enemy_infected',matchSystem.matchState.sessionId+':'+matchSystem.matchState.infectionRound+':'+m.id);
    },
    infectionWorld: (m) => infectionSystem.syncInfectionField(m),
    infectionAbility: (m) => soundSystem.playSpatialCue('infectionScreech', m.x, m.y, m.z, 22, 0.4),
    infectionBreak: (m) => soundSystem.playSpatialCue('impactWall', m.x, m.y, m.z, 22, m.destroyed ? 0.8 : 0.4),
    infectionState(m) {
      if (identitySystem.samePlayerId(m.player?.id, identitySystem.clientId))
        infectionSystem.applyInfectionInventory(m.player);
      else if (m.player) actorsSystem.upsertRemote(m.player, false);
    },
    infectionAction(m) {
      if (!infectionSystem.infectionReceiptCurrent(m)) return;
      if (m.player) infectionSystem.applyInfectionInventory(m.player);
      if (!m.accepted && m.action === 'build') feedbackSystem.showActionFeedback('SPACE BLOCKED', 'build');
    },
    infectionEffects(m) {
      for (const e of m.effects || [])
        if (
          e.kind !== 'projectile' &&
          !infectionSystem.infectionEffectData.some((old) => old.id === e.id && old.kind === e.kind)
        )
          soundSystem.playSpatialCue('infectionFrost', e.x, e.y, e.z, 35, 0.7);
      infectionSystem.infectionEffectData = m.effects || [];
      infectionSystem.infectionVisuals.effects(infectionSystem.infectionEffectData);
    },
    infectionStartBlocked(m) {
      infectionSystem.infectionStartProblem = String(
        m.message || 'Choose a map with more covered spawn locations.',
      );
      feedbackSystem.showToast(infectionSystem.infectionStartProblem, {
        priority: 3,
      });
      lobbySystem.syncLobby();
    },
    infectionNotice(m) {
      if (!['PREPARE', 'OUTBREAK'].includes(m.title))
        feedbackSystem.showToast([m.title, m.subtitle].filter(Boolean).join(' · '));
    },
    infectionScreech: (m) => soundSystem.playSpatialCue('infectionScreech', m.x, m.y + 1, m.z, 38, 0.65),
    infectionBuy(m) {
      if (!infectionSystem.infectionReceiptCurrent(m)) return;
      infectionSystem.infectionPurchasePending = false;
      if(!m.cancelled)soundSystem.playSoundCue?.(m.accepted?'ui_pickup':'ui_error',.56);
      infectionSystem.applyInfectionInventory(m.player);
      if (m.accepted && INFECTION_CATALOG[m.item]?.weapon) {
        playerSystem.pendingWeapon = '';
        playerSystem.clearReload();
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
    },
  };
}
