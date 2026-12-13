import { resolveWeaponRules } from '../game-config.js?v=3.0.2';
export function installEventsPacketsSystem({
  replaysSystem,
  rulesSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  feedbackSystem,
  combatSystem,
  metricsSystem,
  soundSystem,
  actorsSystem,
  lobbySystem,
  effectsSystem,
  rewardsSystem,
  equipmentSystem,
  rewardEffectsSystem,
  eventsPacketsSystem,
}) {
  function onPacketShotMessage(m) {
    effectsSystem.handleShot(m);
    return;
  }
  function onPacketProjectileStateMessage(m) {
    effectsSystem.updateLauncherProjectileState(m);
    return;
  }
  function onPacketBulletImpactMessage(m) {
    effectsSystem.spawnBulletImpactFx(m);
    return;
  }
  function onPacketBulletEndMessage(m) {
    effectsSystem.removeBullet(m.id);
    return;
  }
  function onPacketEquipmentMessage(m) {
    playerSystem.equipment = equipmentSystem.normalizeEquipment(m.equipment);
    return;
  }
  function onPacketKillstreakLoadoutMessage(m) {
    lobbySystem.applyKillstreakLoadoutAck(m);
    return;
  }
  function onPacketKillstreakStateMessage(m) {
    rewardsSystem.applyKillstreakState(m);
    return;
  }
  function onPacketKillstreakAckMessage(m) {
    if (m.accepted === false) {
      feedbackSystem.showActionFeedback('UNAVAILABLE', 'streak');
    }
    return;
  }
  function onPacketKillstreakControlMessage(m) {
    if (m.kind === 'ufo')
      rewardsSystem.killstreakControlUntil = Math.max(
        rewardsSystem.killstreakControlUntil,
        Number(m.until) || 0,
      );
    else if (m.kind === 'earthquake') {
      rewardsSystem.earthquakeControlUntil = Math.max(
        rewardsSystem.earthquakeControlUntil,
        Number(m.until) || 0,
      );
      rewardsSystem.earthquakeControlSeed = Math.floor(
        Number(m.seed) || rewardsSystem.earthquakeControlSeed || 1,
      );
      rewardsSystem.earthquakeControlStrength = Math.max(
        rewardsSystem.earthquakeControlStrength,
        Math.max(0.7, Number(m.strength) || 1),
      );
      playerSystem.knockX += Number(m.pushX) || 0;
      playerSystem.knockZ += Number(m.pushZ) || 0;
    }
    return;
  }
  function onPacketKillstreakFxMessage(m) {
    rewardEffectsSystem.handleKillstreakFx(m);
    return;
  }
  function onPacketEquipmentActionMessage(m) {
    if (m.accepted === false) metricsSystem.recordNetReject('equipment', m.reason || m.action);
    if (
      m.action === 'begin' &&
      m.accepted === false &&
      combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_AIM
    )
      equipmentSystem.cancelEquipmentAction({
        notify: false,
      });
    return;
  }
  function onPacketThrowableMessage(m) {
    effectsSystem.spawnThrowableVisual(m);
    return;
  }
  function onPacketThrowableStateMessage(m) {
    effectsSystem.updateThrowableVisual(m);
    return;
  }
  function onPacketThrowableImpactMessage(m) {
    effectsSystem.handleThrowableImpact(m);
    return;
  }
  function onPacketThrowAckMessage(m) {
    if (m.accepted === false) {
      metricsSystem.recordNetReject('throw', m.reason);
      effectsSystem.removeThrowableVisual(m.id);
    }
    return;
  }
  function onPacketThrowableEndMessage(m) {
    effectsSystem.removeThrowableVisual(m.id);
    return;
  }
  function onPacketFlashDetonateMessage(m) {
    replaysSystem.recordReplayDetonation('flash', m);
    if (!replaysSystem.replayPlayback) soundSystem.soundTacticalDetonation('flash', m);
    rewardEffectsSystem.spawnDetonationFx('flash', m);
    effectsSystem.removeThrowableVisual(m.id);
    return;
  }
  function onPacketSmokeDetonateMessage(m) {
    if (!replaysSystem.replayPlayback) soundSystem.soundTacticalDetonation('smoke', m);
    rewardEffectsSystem.spawnSmokeCloud(m);
    effectsSystem.removeThrowableVisual(m.id);
    return;
  }
  function onPacketFlashEffectMessage(m) {
    effectsSystem.applyFlashEffect(m);
    return;
  }
  function onPacketExplosionMessage(m) {
    replaysSystem.recordReplayDetonation(m.kind || 'sticky', m);
    if (!replaysSystem.replayPlayback) effectsSystem.applyExplosionFeedback(m.kind || 'sticky', m);
    const projectile = effectsSystem.bullets.get(m.id);
    if (projectile?.type === 'launcher')
      projectile.root.position.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
    if (!replaysSystem.replayPlayback) soundSystem.soundTacticalDetonation(m.kind || 'sticky', m);
    rewardEffectsSystem.spawnDetonationFx(m.kind || 'sticky', m);
    effectsSystem.removeBullet(m.id);
    effectsSystem.removeThrowableVisual(m.id);
    return;
  }
  function onPacketLoadoutMessage(m) {
    gearSystem.applyAuthoritativeLoadout(m);
    return;
  }
  function onPacketWeaponMessage(m) {
    const r = actorsSystem.remotes.get(m.id);
    if (r) {
      r.weapon = m.weapon || 'pistol';
      r.swapStartedAt = performance.now();
      effectsSystem.syncRemoteWeapon(r);
    }
    return;
  }
  function onPacketReloadMessage(m) {
    const r = actorsSystem.remotes.get(m.id);
    if (r) {
      r.reloadUntil = Number(m.reloadAt) || 0;
      r.reloadWeapon = m.weapon || r.weapon;
      r.reloadStartedAt = r.reloadUntil
        ? r.reloadUntil -
          resolveWeaponRules(
            rulesSystem.worldSettings,
            r.reloadWeapon,
            effectsSystem.remoteAttachmentsForWeapon(r, r.reloadWeapon),
          ).reloadMs
        : 0;
      if (r.reloadWeapon !== 'shotgun' && r.reloadUntil)
        soundSystem.playSpatialCue(
          soundSystem.reloadSoundId(r.reloadWeapon),
          r.group.position.x,
          r.group.position.y + 1,
          r.group.position.z,
          34,
          0.72,
          {
            fitDuration: Math.max(0.05, (r.reloadUntil - matchSystem.serverNow()) / 1000),
            maxDuration: Math.max(0.05, (r.reloadUntil - matchSystem.serverNow()) / 1000),
          },
        );
    }
    return;
  }
  function onPacketReloadShellMessage(m) {
    const r = actorsSystem.remotes.get(m.id);
    if (r) {
      r.reloadUntil = Number(m.reloadAt) || 0;
      r.reloadStartedAt = r.reloadUntil ? matchSystem.serverNow() : 0;
      r.reloadWeapon = r.reloadUntil ? 'shotgun' : '';
      if (Number.isFinite(r.ammo.shotgun)) r.ammo.shotgun++;
      soundSystem.playSpatialCue(
        'reloadShotgun',
        r.group.position.x,
        r.group.position.y + 1,
        r.group.position.z,
        34,
        0.72,
      );
    }
    return;
  }
  Object.assign(eventsPacketsSystem, {
    onPacketShotMessage,
    onPacketProjectileStateMessage,
    onPacketBulletImpactMessage,
    onPacketBulletEndMessage,
    onPacketEquipmentMessage,
    onPacketKillstreakLoadoutMessage,
    onPacketKillstreakStateMessage,
    onPacketKillstreakAckMessage,
    onPacketKillstreakControlMessage,
    onPacketKillstreakFxMessage,
    onPacketEquipmentActionMessage,
    onPacketThrowableMessage,
    onPacketThrowableStateMessage,
    onPacketThrowableImpactMessage,
    onPacketThrowAckMessage,
    onPacketThrowableEndMessage,
    onPacketFlashDetonateMessage,
    onPacketSmokeDetonateMessage,
    onPacketFlashEffectMessage,
    onPacketExplosionMessage,
    onPacketLoadoutMessage,
    onPacketWeaponMessage,
    onPacketReloadMessage,
    onPacketReloadShellMessage,
  });
}
