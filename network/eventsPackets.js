import { resolveWeaponRules } from '../game-config.js?v=4.14.139';
export function createEventsPackets({
  mapsSystem,
  identitySystem,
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
  minimapSystem,
}) {
  return {
    shot: (m) => effectsSystem.handleShot(m),
    meleeAck: (m) => combatSystem.applyMeleeAck(m),
    meleeAttack(m) {
      if(m.hit && !replaysSystem.replayPlayback){
        const cue=(m.kind==='glove'?'fist':m.kind==='sword'?'sword':'commando')+'_hit';
        const target=actorsSystem.remotes.get(m.target)?.group?.position;
        if(target)soundSystem.playSpatialCue?.(cue,target.x,target.y+1,target.z,18,.88);
        else if(identitySystem.samePlayerId(m.target,identitySystem.clientId))soundSystem.playSoundCue?.(cue,.86);
      }
      replaysSystem.recordReplayEvent({type:'melee',actorId:m.id,kind:m.kind,at:m.at});
      if(identitySystem.samePlayerId(m.id,identitySystem.clientId)) combatSystem.acceptLocalMelee(m);
      else {
        const r=actorsSystem.remotes.get(m.id);
        if(!r)return;
        r.meleePresentation={kind:m.kind,startedAt:Number(m.at)||matchSystem.serverNow()};
        if(!replaysSystem.replayPlayback) soundSystem.meleeSound?.(m.kind,r.group.position);
      }
    },
    projectileState: (m) => effectsSystem.updateLauncherProjectileState(m),
    mapDetail(m) {
      if(m.session!==matchSystem.matchState?.sessionId)return;
      const fresh=mapsSystem.detailState?.[m.id]!==0;
      if(m.kind==='vehicle'&&m.hp>0&&fresh&&!replaysSystem.replayPlayback&&mapsSystem.detailState?.[m.id]!==m.hp)
        soundSystem.playSpatialCue?.('metal_hit',m.x,m.y,m.z,29,.65);
      mapsSystem.applyMapDetail?.(m);
      if(fresh&&m.hp===0&&m.kind!=='vehicle'&&!replaysSystem.replayPlayback&&[m.x,m.y,m.z].every(Number.isFinite))
        soundSystem.playSpatialCue(m.kind==='glass'?'glassBreak':'packingBreak',m.x,m.y,m.z,32,.83);
    },
    bulletImpact: (m) => effectsSystem.spawnBulletImpactFx(m),
    bulletEnd: (m) => effectsSystem.removeBullet(m.id),
    equipment(m) {
      playerSystem.equipment = equipmentSystem.normalizeEquipment(m.equipment);
    },
    killstreakLoadout: (m) => lobbySystem.applyKillstreakLoadoutAck(m),
    killstreakState: (m) => rewardsSystem.applyKillstreakState(m),
    killstreakAck(m) {
      if (m.accepted === false) {
        if(['devourer','nullifier'].includes(m.kind)&&rewardsSystem.killstreakTargeting?.pendingWorm)rewardsSystem.finishDevourerControl?.();
        feedbackSystem.showActionFeedback('UNAVAILABLE', 'streak');
      }
    },
    killstreakControl(m) {
      if (m.kind === 'ufo')
        rewardsSystem.killstreakControlUntil = m.cancelled ? 0 : Math.max(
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
        rewardsSystem.earthquakeControlStrength = Math.max(0.7, Math.min(1.3, Number(m.strength) || 1));
        playerSystem.knockX = Math.max(-7.5, Math.min(7.5, playerSystem.knockX + (Number(m.pushX) || 0)));
        playerSystem.knockZ = Math.max(-7.5, Math.min(7.5, playerSystem.knockZ + (Number(m.pushZ) || 0)));
      }
    },
    devourerNotice(m){if(m.reason==='cover'&&rewardsSystem.killstreakTargeting?.devourerId)feedbackSystem.showToast('MOVE INTO OPEN GROUND',{duration:900,key:'worm-cover'});},
    killstreakFx: (m) => rewardEffectsSystem.handleKillstreakFx(m),
    reconPulse(m) {
      const accepted=minimapSystem.setReconPulse(m);
      if(accepted && !replaysSystem?.replayPlayback)
        {
          if(!m.advanced)soundSystem.radio?.('friendly_uav_online',m.endsAt);
          soundSystem.timedLoop?.('uav_loop',Math.min(25000,m.endsAt-matchSystem.serverNow()),.17);
        }
      return accepted;
    },
    equipmentAction(m) {
      if (m.accepted === false) metricsSystem.recordNetReject('equipment', m.reason || m.action);
      if (
        m.action === 'begin' &&
        m.accepted === false &&
        combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_AIM
      )
        equipmentSystem.cancelEquipmentAction({
          notify: false,
        });
    },
    throwable: (m) => effectsSystem.spawnThrowableVisual(m),
    throwableState: (m) => effectsSystem.updateThrowableVisual(m),
    throwableImpact: (m) => effectsSystem.handleThrowableImpact(m),
    throwAck(m) {
      if (m.accepted === false) {
        metricsSystem.recordNetReject('throw', m.reason);
        effectsSystem.removeThrowableVisual(m.id);
      }
    },
    throwableEnd: (m) => effectsSystem.removeThrowableVisual(m.id),
    flashDetonate(m) {
      replaysSystem.recordReplayDetonation('flash', m);

      if (!replaysSystem.replayPlayback) soundSystem.soundTacticalDetonation('flash', m);
      rewardEffectsSystem.spawnDetonationFx('flash', m);
      effectsSystem.removeThrowableVisual(m.id);
    },
    smokeDetonate(m) {
      if (!replaysSystem.replayPlayback) soundSystem.soundTacticalDetonation('smoke', m);
      rewardEffectsSystem.spawnSmokeCloud(m);
      effectsSystem.removeThrowableVisual(m.id);
    },
    flashEffect: (m) => effectsSystem.applyFlashEffect(m),
    tacticalPulse(m) {
      replaysSystem.recordReplayDetonation(m.kind, m);
      const rate={repair:.82,cleanse:1.15,supply:1,disrupt:.62}[m.kind];
      if(rate&&!replaysSystem.replayPlayback)
        soundSystem.playSpatialCue?.('flashDetonate',m.x,m.y,m.z,42,.36,{playbackRate:rate,priority:3});
      rewardEffectsSystem.spawnDetonationFx(m.kind, m);
      effectsSystem.removeThrowableVisual(m.id);
    },
    tacticalPulseEffect(m) {
      if(!replaysSystem.replayPlayback)soundSystem.playSoundCue?.(m.kind==='disrupt'?'ui_error':m.kind==='supply'?'ui_pickup':'ui_recover',.67);
      if (m.kind === 'cleanse') {
        playerSystem.flashUntil = playerSystem.flashPeakUntil = 0;
        playerSystem.equipmentDisruptedUntil = 0;
        feedbackSystem.showActionFeedback('CLEANSED', 'flash');
      } else if (m.kind === 'disrupt') {
        playerSystem.equipmentDisruptedUntil = Number(m.until) || 0;
        if (combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_AIM ||
            combatSystem.combatAction.phase === combatSystem.COMBAT_ACTION.EQUIPMENT_THROW)
          equipmentSystem.cancelEquipmentAction({ notify: false });
        feedbackSystem.showActionFeedback('EQUIPMENT DISRUPTED', 'flash');
      } else if (m.kind === 'repair') {
        feedbackSystem.showActionFeedback('+' + m.amount + ' HEALTH', 'flash');
      } else if (m.kind === 'supply') {
        feedbackSystem.showActionFeedback('+' + m.amount + ' AMMO', 'flash');
      }
    },
    explosion(m) {
      if (!replaysSystem.replayPlayback && m.kind==='vehicle')soundSystem.timedLoop?.('fire_loop',8500,.53,m);
      replaysSystem.recordReplayDetonation(m.kind || 'sticky', m);
      if (!replaysSystem.replayPlayback) effectsSystem.applyExplosionFeedback(m.kind || 'sticky', m);
      const projectile = effectsSystem.bullets.get(m.id);
      if (projectile?.type === 'launcher')
        projectile.root.position.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
      if (!replaysSystem.replayPlayback) soundSystem.soundTacticalDetonation(m.kind || 'sticky', m);
      rewardEffectsSystem.spawnDetonationFx(m.kind || 'sticky', m);
      effectsSystem.removeBullet(m.id);
      effectsSystem.removeThrowableVisual(m.id);
    },
    loadout: (m) => gearSystem.applyAuthoritativeLoadout(m),
    weapon(m) {
      const r = actorsSystem.remotes.get(m.id);
      if (r) {
        r.weapon = m.weapon || 'pistol';
        r.swapStartedAt = performance.now();
        effectsSystem.syncRemoteWeapon(r);
      }
    },
    reload(m) {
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
        if (r.reloadWeapon !== 'shotgun' && r.reloadUntil && !replaysSystem.replayPlayback)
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
    },
    reloadShell(m) {
      const r = actorsSystem.remotes.get(m.id);
      if (r) {
        r.reloadUntil = Number(m.reloadAt) || 0;
        r.reloadStartedAt = r.reloadUntil ? matchSystem.serverNow() : 0;
        const weapon = m.weapon || 'shotgun';
        r.reloadWeapon = r.reloadUntil ? weapon : '';
        if (Number.isFinite(r.ammo[weapon])) r.ammo[weapon]++;
        if(!replaysSystem.replayPlayback) soundSystem.playSpatialCue(
          'reloadShotgun',
          r.group.position.x,
          r.group.position.y + 1,
          r.group.position.z,
          34,
          0.72,
        );
      }
    },
  };
}
