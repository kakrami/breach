import { infectionPublicState } from '../infection-rules.js?v=4.14.124';
import { createOperator } from '../operator.js?v=4.14.124';
import { dressLight } from '../lighting.js?v=4.14.124';
import { createBossPresentation } from '../mode-presentation.js?v=4.14.124';
import { actorScale } from '../actor-rules.js?v=4.14.124';
import {
  resolveWeaponRules,
  WEAPON_ORDER,
  SECONDARY_WEAPONS,
  normalizeWeaponAttachments,
} from '../game-config.js?v=4.14.124';
import {
  RELATIONSHIP,
  normalizeTeam,
  teamLabel,
  relationshipFor,
  relationshipColor,
} from '../team-model.js?v=4.14.124';
export function installActorsSystem({
  mapsSystem,
  soundSystem,
  snapshotSystem,
  replaysSystem,
  widgetsSystem,
  graphicsSystem,
  rulesSystem,
  infectionSystem,
  identitySystem,
  sessionSystem,
  traversalSystem,
  diagnosticsSystem,
  actorsSystem,
  effectsSystem,
  controllerSystem,
  scenerySystem,
  avatarsSystem,
  reticleSystem,
}) {
  let teammateDeathSkullTexture;
  actorsSystem.remotes = new Map();
  actorsSystem.teammateDeathMarkers = [];
  teammateDeathSkullTexture = null;
  function makeRemote(player) {
    const group = new graphicsSystem.THREE.Group(),
      model = new graphicsSystem.THREE.Group();
    model.userData.remoteId = String(player.id || '');
    group.add(model);
    const team = normalizeTeam(player.team);
    const infected = !!(player.zombie || player.infected);
    const rig = createOperator(
      graphicsSystem.THREE,
      model,
      avatarsSystem.operatorUniform(team, infected),
      infected,
    );
    rig.sun = {
      value: new graphicsSystem.THREE.Vector4(1, 1, 1, Number(player.y) || 0),
    };
    dressLight(rig.material, rig.sun);
    effectsSystem.sceneLight?.attach(rig.material);
    const { body, head, armL, armR, legL, legR } = rig;
    // Keep lightweight pose roots for inactive weapons. Build a player's actual
    // weapon only when equipped; full arsenals per bot waste memory on phones.
    const views = {},
      roots = Object.fromEntries(WEAPON_ORDER.map((id) => [id, new graphicsSystem.THREE.Group()]));
    const {
      pistol,
      akimbo1887,
      assault,
      ump,
      machineGun,
      shotgun,
      semiShotgun,
      battleRifle,
      sniper,
      grenadeLauncher,
      rpg,
    } = roots;
    const akL = new graphicsSystem.THREE.Group(),
      akR = new graphicsSystem.THREE.Group();
    akimbo1887.add(akL, akR);
    const battleRifleView = null;
    const godRing = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.TorusGeometry(0.42, 0.035, 6, 28),
      new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xffdd67,
        transparent: true,
        opacity: 0.9,
      }),
    );
    godRing.rotation.x = Math.PI / 2;
    godRing.position.y = 2.03;
    godRing.visible = !!player.godMode;
    model.add(
      pistol,
      akimbo1887,
      assault,
      ump,
      machineGun,
      shotgun,
      semiShotgun,
      battleRifle,
      sniper,
      grenadeLauncher,
      rpg,
      godRing,
    );
    group.position.set(player.x || 0, player.y || 0, player.z || 0);
    graphicsSystem.scene.add(group);
    const initialRelation = rulesSystem.gameplayRelation(team, !!player.bot),
      initialRelationColor = relationshipColor(initialRelation),
      tagLabel = player.bot && !player.zombie ? `[BOT] ${player.name || 'Bot'}` : player.name || 'Player',
      tag = makeNameTag(tagLabel, initialRelationColor);
    tag.position.set(0, 2.18, 0);
    group.add(tag);
    const now = performance.now();
    model.scale.setScalar(actorScale(player));
    const remote = {
      rig,
      weaponViews: views,
      ammo: {
        ...(player.ammo || {}),
      },
      shotAt: 0,
      bossKind: player.bossKind || 'abomination',
      bossPhase: player.bossPhase || 'chase',
      bossPhaseStartedAt: Number(player.bossPhaseStartedAt) || 0,
      bossPhaseEndsAt: Number(player.bossPhaseEndsAt) || 0,
      bossAttackYaw: Number(player.bossAttackYaw) || 0,
      bossAttackWidth: Number(player.bossAttackWidth) || 1.6,
      bossAttackDistance: Number(player.bossAttackDistance) || 0,
      weakpointUntil: Number(player.weakpointUntil) || 0,
      bossAttackReach: Number(player.bossAttackReach) || 2.6,
      bossWindupMs: Number(player.bossWindupMs) || 1100,
      bossScale: Number(player.bossScale) || 1.3 + (Number(player.bossTier) || 1) * 0.04,
      boss: !!player.boss,
      bossTier: Number(player.bossTier) || 0,
      telegraphUntil: Number(player.telegraphUntil) || 0,
      maxHp: Number(player.maxHp) || 100,
      id: player.id,
      name: player.name || 'Player',
      team,
      bot: !!player.bot,
      zombie: !!(player.zombie || player.infected),
      factionColor: rulesSystem.remoteFactionColor(team, !!(player.zombie || player.infected)),
      relationship: initialRelation,
      relationshipColor: initialRelationColor,
      minimapColor: initialRelationColor,
      tagColor: initialRelationColor,
      tagLabel,
      attackAt: Number(player.attackAt) || 0,
      weapon: player.weapon || 'pistol',
      primaryWeapon: infectionSystem.activePrimaryWeaponAllowed(player.primaryWeapon)
        ? player.primaryWeapon
        : 'assault',
      secondaryWeapon: SECONDARY_WEAPONS.includes(player.secondaryWeapon) ? player.secondaryWeapon : 'pistol',
      primaryAttachments: normalizeWeaponAttachments(
        infectionSystem.activePrimaryWeaponAllowed(player.primaryWeapon) ? player.primaryWeapon : 'assault',
        player.primaryAttachments,
      ),
      secondaryAttachments: normalizeWeaponAttachments(
        SECONDARY_WEAPONS.includes(player.secondaryWeapon) ? player.secondaryWeapon : 'pistol',
        player.secondaryAttachments,
      ),
      group,
      model,
      tag,
      renderPitch: Number(player.pitch) || 0,
      hp: player.hp ?? 100,
      ufoDeath: player.hp <= 0 && !!player.ufoDeath,
      kills: Number(player.kills) || 0,
      deaths: Number(player.deaths) || 0,
      armL,
      armR,
      legL,
      legR,
      body,
      head,
      pistol,
      akimbo1887,
      akimboLeft: akL,
      akimboRight: akR,
      battleRifleView,
      battleRifleCycleStartedAt: 0,
      battleRifleCycleDuration: 1000,
      akimboCycleStartedAt: {
        left: 0,
        right: 0,
      },
      assault,
      ump,
      machineGun,
      shotgun,
      semiShotgun,
      battleRifle,
      sniper,
      grenadeLauncher,
      rpg,
      godRing,
      godMode: !!player.godMode,
      admin: !!player.admin,
      lastSeen: now,
      snapshots: [],
      airborne: false,
      ads: !!player.ads,
      crouched: !!player.crouched,
      sprinting: !!player.sprinting,
      sliding: !!player.sliding,
      crouchBlend: player.crouched ? 1 : 0,
      sprintBlend: player.sprinting ? 1 : 0,
      slideBlend: player.sliding ? 1 : 0,
      animPhase: Math.random() * Math.PI * 2,
      deathPose: player.hp <= 0 ? 1 : 0,
      reloadUntil: Number(player.reloadAt) || 0,
      reloadStartedAt: 0,
      reloadWeapon: player.reloadWeapon || '',
      swapStartedAt: 0,
      reloadProgress: 0,
      revealedUntil: 0,
      hitFlashUntil: 0,
      nextFootstepAt: now + 300 + Math.random() * 260,
      footstepSide: Math.random() < 0.5 ? 0 : 1,
      traversal: player.traversal
        ? traversalSystem.traversalPlanFromServer({
            id: player.id,
            accepted: true,
            ...player.traversal,
          })
        : null,
      ladder: player.ladder ? traversalSystem.ladderStateFromServer(player.ladder) : null,
    };
    tag.visible = remote.hp > 0 && rulesSystem.modeFriendly(team);
    if (remote.boss) remote.bossView = createBossPresentation(graphicsSystem.THREE, remote);
    avatarsSystem.syncRemoteBodyVisual(remote, now);
    effectsSystem.syncRemoteWeapon(remote);
    avatarsSystem.updateOperatorPose(remote, now);
    return remote;
  }
  function makeNameTag(name, color) {
    const c = widgetsSystem.tree.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.font = '800 34px system-ui';
    x.lineWidth = 6;
    x.strokeStyle = 'rgba(0,0,0,.82)';
    x.strokeText(name, 256, 48);
    x.fillStyle = color;
    x.fillText(name, 256, 48);
    const tex = new graphicsSystem.THREE.CanvasTexture(c);
    tex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    tex.minFilter = graphicsSystem.THREE.LinearFilter;
    tex.magFilter = graphicsSystem.THREE.LinearFilter;
    const sprite = new graphicsSystem.THREE.Sprite(
      new graphicsSystem.THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.92,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sprite.scale.set(1.45, 0.27, 1);
    return sprite;
  }
  function getTeammateDeathSkullTexture() {
    if (teammateDeathSkullTexture) return teammateDeathSkullTexture;
    const c = widgetsSystem.tree.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(64, 50, 28, 0, Math.PI * 2);
    x.fill();
    x.fillRect(46, 67, 36, 22);
    x.fillStyle = '#101416';
    x.beginPath();
    x.arc(54, 49, 7, 0, Math.PI * 2);
    x.arc(74, 49, 7, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.moveTo(64, 57);
    x.lineTo(58, 68);
    x.lineTo(70, 68);
    x.closePath();
    x.fill();
    x.fillStyle = '#101416';
    for (const px of [52, 60, 68, 76]) x.fillRect(px, 77, 5, 12);
    const tex = new graphicsSystem.THREE.CanvasTexture(c);
    tex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    tex.minFilter = graphicsSystem.THREE.LinearFilter;
    tex.magFilter = graphicsSystem.THREE.LinearFilter;
    tex.userData.preserveTransient = true;
    teammateDeathSkullTexture = tex;
    return tex;
  }
  function teammateDeathMarkerAlpha(marker, now = performance.now()) {
    if (!marker) return 0;
    const remaining = Number(marker.expiresAt || 0) - now;
    if (remaining <= 0) return 0;
    return remaining > 1000 ? 1 : graphicsSystem.THREE.MathUtils.clamp(remaining / 1000, 0, 1);
  }
  function removeTeammateDeathMarker(marker, reason = 'expired') {
    const i = actorsSystem.teammateDeathMarkers.indexOf(marker);
    if (i >= 0) actorsSystem.teammateDeathMarkers.splice(i, 1);
    if (marker?.sprite) {
      try {
        graphicsSystem.scene?.remove(marker.sprite);
      } catch {}
      effectsSystem.disposeMaterialResources(marker.sprite.material);
    }
    if (marker)
      diagnosticsSystem.diagnosticsVisualEvent('teammate_death_marker_removed', {
        actorId: String(marker.actorId || ''),
        reason: String(reason || 'expired'),
      });
  }
  function clearTeammateDeathMarkers() {
    for (const marker of [...actorsSystem.teammateDeathMarkers]) removeTeammateDeathMarker(marker, 'clear');
  }
  function createTeammateDeathMarker(r, player = {}) {
    if (!r || r.zombie) return null;
    const role = rulesSystem.gameplayRelation(r.team, r.bot);
    if (role === RELATIONSHIP.ENEMY || role === RELATIONSHIP.SELF) return null;
    const now = performance.now(),
      recent = actorsSystem.teammateDeathMarkers.find(
        (marker) => identitySystem.samePlayerId(marker.actorId, r.id) && now - marker.createdAt < 750,
      );
    if (recent) return recent;
    const x = Number.isFinite(Number(player.x)) ? Number(player.x) : r.group.position.x,
      y = Number.isFinite(Number(player.y)) ? Number(player.y) : r.group.position.y,
      z = Number.isFinite(Number(player.z)) ? Number(player.z) : r.group.position.z,
      color = relationshipColor(role),
      material = new graphicsSystem.THREE.SpriteMaterial({
        map: getTeammateDeathSkullTexture(),
        color,
        transparent: true,
        opacity: 0.82,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
      sprite = new graphicsSystem.THREE.Sprite(material);
    sprite.position.set(x, y + 1.25, z);
    sprite.scale.set(0.52, 0.52, 1);
    sprite.renderOrder = 40;
    sprite.visible = !replaysSystem.replayPlayback;
    graphicsSystem.scene?.add(sprite);
    const marker = {
      id: `death-${String(r.id)}-${Math.round(now)}`,
      actorId: String(r.id || ''),
      name: String(r.name || ''),
      team: normalizeTeam(r.team),
      bot: !!r.bot,
      role,
      color,
      x,
      y,
      z,
      createdAt: now,
      expiresAt: now + 4000,
      sprite,
    };
    actorsSystem.teammateDeathMarkers.push(marker);
    while (actorsSystem.teammateDeathMarkers.length > 20)
      removeTeammateDeathMarker(actorsSystem.teammateDeathMarkers[0], 'limit');
    diagnosticsSystem.diagnosticsVisualEvent('teammate_death_marker_created', {
      actorId: marker.actorId,
      name: marker.name,
      team: marker.team,
      teamLabel: teamLabel(marker.team),
      role,
      color,
      x: diagnosticsSystem.diagnosticsRound(x, 3),
      y: diagnosticsSystem.diagnosticsRound(y, 3),
      z: diagnosticsSystem.diagnosticsRound(z, 3),
      lifetimeMs: 4000,
    });
    return marker;
  }
  function updateTeammateDeathMarkers(now = performance.now()) {
    for (const marker of [...actorsSystem.teammateDeathMarkers]) {
      if (now >= marker.expiresAt) {
        removeTeammateDeathMarker(marker, 'expired');
        continue;
      }
      const role = relationshipFor({
        viewerTeam: sessionSystem.myTeam,
        actorTeam: marker.team,
        teamBased: rulesSystem.currentModeSpec().teamBased,
        self: false,
        bot: marker.bot,
      });
      if (role === RELATIONSHIP.ENEMY) {
        removeTeammateDeathMarker(marker, 'relationship');
        continue;
      }
      const alpha = teammateDeathMarkerAlpha(marker, now),
        sprite = marker.sprite;
      if (sprite) {
        sprite.visible = alpha > 0;
        sprite.material.opacity = 0.82 * alpha;
        if (graphicsSystem.camera?.position) {
          const distance = graphicsSystem.camera.position.distanceTo(sprite.position),
            size = 0.48 + graphicsSystem.THREE.MathUtils.clamp((distance - 15) / 160, 0, 0.28);
          sprite.scale.set(size, size, 1);
        }
      }
    }
  }
  function removeRemote(id) {
    const r = actorsSystem.remotes.get(id);
    if (!r) return;
    reticleSystem.restoreRemoteThermalSignature(r, true);
    controllerSystem.thermalOpticMaterialStates.delete(r.rig.material);
    graphicsSystem.scene?.remove(r.group);
    effectsSystem.disposeObject3D(r.group);
    actorsSystem.remotes.delete(id);
  }
  function clearRemotes() {
    for (const id of [...actorsSystem.remotes.keys()]) removeRemote(id);
    if (scenerySystem.contacts) scenerySystem.updateShadows();
  }
  function flashRemote(r) {
    if (!r) return;
    const now = performance.now();
    r.hitFlashUntil = Math.max(Number(r.hitFlashUntil) || 0, now + avatarsSystem.REMOTE_HIT_FLASH_MS);
    avatarsSystem.syncRemoteBodyVisual(r, now);
    diagnosticsSystem.diagnosticsVisualEvent('remote_hit_flash', {
      id: String(r.id || ''),
      team: String(r.team || ''),
      hp: Number(r.hp) || 0,
      godMode: !!r.godMode,
      until: Math.round(r.hitFlashUntil),
    });
  }
  function restoreRemotePose(r) {
    r.drawStamp=null;r.catchUntil=0;
    const pose = r.snapshots.at(-1);
    if (!pose) return;
    r.group.position.copy(pose);
    r.group.rotation.y = pose.yaw;
    r.renderPitch = pose.pitch;
  }
  function updateRemoteTarget(r, player, instant = false) {
    const pose = snapshotSystem.pushRemoteSnapshot(r, player, { reset: instant });
    if (!pose) return false;
    r.lastSeen = performance.now();
    if (Object.prototype.hasOwnProperty.call(player, 'ladderId')) {
      if (player.ladderId) {
        if (!r.ladder || String(r.ladder.id) !== String(player.ladderId))
          r.ladder = {
            id: String(player.ladderId),
            seq: 0,
            phase: 'climb',
            entry: '',
          };
      } else r.ladder = null;
    }
    r.airborne = !!r.ladder || pose.y > mapsSystem.worldSupportHeight(pose.x, pose.z, pose.y) + 0.08;
    r.ads = pose.ads;
    r.crouched = pose.crouched;
    if (Object.hasOwn(player, 'reloadAt')) {
      r.reloadUntil = Number(player.reloadAt) || 0;
      r.reloadWeapon = player.reloadWeapon || r.weapon;
      r.reloadStartedAt = r.reloadUntil
        ? r.reloadUntil -
          resolveWeaponRules(
            rulesSystem.worldSettings,
            r.reloadWeapon,
            effectsSystem.remoteAttachmentsForWeapon(r, r.reloadWeapon),
          ).reloadMs
        : 0;
    }
    if (instant) {
      r.drive = null;
      restoreRemotePose(r);
    }
    return true;
  }
  function upsertRemote(player, instant = false) {
    if (!player?.id || !graphicsSystem.engineReady) return;
    if (identitySystem.samePlayerId(player.id, identitySystem.clientId)) {
      for (const [id] of actorsSystem.remotes) {
        if (identitySystem.samePlayerId(id, identitySystem.clientId)) actorsSystem.removeRemote(id);
      }
      return;
    }
    let r = actorsSystem.remotes.get(player.id);
    if (!r) {
      r = actorsSystem.makeRemote(player);
      actorsSystem.remotes.set(player.id, r);
    }
    if (!updateRemoteTarget(r, player, instant)) return;
    if (player.infected !== undefined)
      infectionSystem.infectionActorStates.set(player.id, {
        ...infectionPublicState(player),
        infected: !!player.infected,
      });
    const oldTeam = r.team,
      oldBot = !!r.bot,
      oldZombie = !!r.zombie,
      oldName = r.name,
      oldHp = Number(r.hp) || 0,
      nextTeam = normalizeTeam(player.team || r.team),
      nextBot = !!player.bot,
      nextZombie = !!(player.zombie || player.infected),
      nextName = player.name || r.name,
      nextHp = player.hp ?? r.hp;
    const oldBossPhase = r.bossPhase;
    for (const key of [
      'bossKind',
      'bossPhase',
      'bossPhaseStartedAt',
      'bossPhaseEndsAt',
      'bossAttackYaw',
      'bossAttackWidth',
      'bossAttackDistance',
      'weakpointUntil',
    ])
      if (Object.hasOwn(player, key)) r[key] = player[key];
    if (r.boss && oldBossPhase !== r.bossPhase) {
      const pos = r.group.position;
      if (r.bossPhase === 'windup')
        soundSystem.playSpatialCue('semtexBeep', pos.x, pos.y, pos.z, 35, 0.6, {
          playbackRate: r.bossKind === 'ravager' ? 1.3 : 0.65,
        });
      else if (r.bossPhase === 'attack')
        soundSystem.playSpatialCue(r.bossKind === 'ravager' ? 'slide' : 'land', pos.x, pos.y, pos.z, 40, 1, {
          playbackRate: 0.7,
        });
    }
    r.boss = !!player.boss;
    r.bossScale = actorScale(player);
    r.bossAttackReach = Number(player.bossAttackReach) || r.bossAttackReach || 2.6;
    r.bossWindupMs = Number(player.bossWindupMs) || r.bossWindupMs || 1100;
    r.model.scale.set(r.bossScale, r.model.scale.y, r.bossScale);
    r.name = nextName;
    r.bot = nextBot;
    r.zombie = nextZombie;
    r.attackAt = Number(player.attackAt) || r.attackAt || 0;
    r.telegraphUntil = Number(player.telegraphUntil) || 0;
    r.maxHp = Number(player.maxHp) || r.maxHp;
    r.team = nextTeam;
    r.admin = player.admin ?? r.admin;
    r.weapon = player.weapon || r.weapon;
    if (infectionSystem.activePrimaryWeaponAllowed(player.primaryWeapon))
      r.primaryWeapon = player.primaryWeapon;
    if (SECONDARY_WEAPONS.includes(player.secondaryWeapon)) r.secondaryWeapon = player.secondaryWeapon;
    if (Object.prototype.hasOwnProperty.call(player, 'primaryAttachments'))
      r.primaryAttachments = normalizeWeaponAttachments(r.primaryWeapon, player.primaryAttachments);
    if (Object.prototype.hasOwnProperty.call(player, 'secondaryAttachments'))
      r.secondaryAttachments = normalizeWeaponAttachments(r.secondaryWeapon, player.secondaryAttachments);
    if (player.ammo)
      r.ammo = {
        ...player.ammo,
      };
    r.hp = nextHp;
    if (nextHp > 0) {r.ufoDeath = false;r.soccerLaunch=null;r.fall=null;r.fallFloor=null;}
    else if (Object.hasOwn(player, 'ufoDeath')) r.ufoDeath = !!player.ufoDeath;
    r.kills = Number(player.kills ?? r.kills) || 0;
    r.deaths = Number(player.deaths ?? r.deaths) || 0;
    r.godMode = player.godMode ?? r.godMode;
    if (
      player.traversal &&
      typeof player.traversal === 'object' &&
      Number(player.traversal.seq) !== Number(r.traversal?.seq)
    )
      r.traversal = traversalSystem.traversalPlanFromServer({
        id: player.id,
        accepted: true,
        ...player.traversal,
      });
    else if (player.bot && player.traversal === null) r.traversal = null;
    if (player.ladder && typeof player.ladder === 'object')
      r.ladder = traversalSystem.ladderStateFromServer(player.ladder);
    else if (player.ladder === null) r.ladder = null;
    if (r.godRing) r.godRing.visible = !!r.godMode;
    const identityChanged = oldTeam !== nextTeam || oldBot !== nextBot || oldZombie !== nextZombie;
    if (identityChanged)
      avatarsSystem.applyRemoteIdentityVisual(r, {
        team: nextTeam,
        bot: nextBot,
        zombie: nextZombie,
        name: nextName,
        source: 'network_identity',
      });
    else if (oldName !== nextName)
      avatarsSystem.syncRemoteRelationshipVisual(r, {
        forceTag: true,
        source: 'name',
      });
    effectsSystem.syncRemoteWeapon(r);
    if (oldHp > 0 && Number(r.hp) <= 0) actorsSystem.createTeammateDeathMarker(r, player);
    else if (oldHp <= 0 && Number(r.hp) > 0)
      diagnosticsSystem.diagnosticsVisualEvent('remote_respawn', {
        id: String(r.id || ''),
        team: String(r.team || ''),
        teamLabel: teamLabel(r.team),
        bot: !!r.bot,
        hp: Number(r.hp) || 0,
      });
    avatarsSystem.updateRemoteNameTagPresentation(r);
  }
  Object.assign(actorsSystem, {
    upsertRemote,
    updateRemoteTarget,
    restoreRemotePose,
    makeRemote,
    makeNameTag,
    teammateDeathMarkerAlpha,
    clearTeammateDeathMarkers,
    createTeammateDeathMarker,
    updateTeammateDeathMarkers,
    removeRemote,
    clearRemotes,
    flashRemote,
  });
}
