import { compileInfectionWorld } from '../infection-world.js?v=3.0.0';
import { createInfectionFieldPresentation } from '../infection-presentation.js?v=3.0.0';
import { createInfectionVisuals } from '../infection-models.js?v=3.0.0';
import { roleMovement } from '../actor-rules.js?v=3.0.0';
import {
  isInfectionPrimaryWeapon,
  infectionClass,
  infectionPrice,
  infectionPurchaseAvailability,
  infectionShopItems,
  infectionPublicState,
} from '../infection-rules.js?v=3.0.0';
import {
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  normalizeTactical,
  normalizeLethal,
} from '../game-config.js?v=3.0.0';
import { MATCH_STATUS } from '../gameplay-phase.js?v=3.0.0';
export function installInfectionSystem({
  replaysSystem,
  widgetsSystem,
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  infectionSystem,
  loadoutSystem,
  identitySystem,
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
  actorsSystem,
  devicesSystem,
  lifecycleSystem,
  overlaysSystem,
  modelsSystem,
  scenerySystem,
  touchSystem,
  equipmentSystem,
}) {
  let localMedkits, infectionMusicHandle, infectionMusicStage;
  infectionSystem.localInfected = false;
  infectionSystem.localCash = 0;
  infectionSystem.localArmor = 0;
  infectionSystem.localMaxHp = 100;
  infectionSystem.clawReadyAt = 0;
  infectionSystem.clawStrikeAt = 0;
  infectionSystem.infectionShopIndex = 0;
  infectionSystem.infectionShopTab = 'weapons';
  infectionSystem.infectionShopRects = [];
  infectionSystem.infectionPingRect = null;
  infectionSystem.infectionSupplyRect = null;
  localMedkits = 0;
  infectionSystem.localPrimaryOwned = true;
  infectionSystem.infectionStartProblem = '';
  infectionSystem.infectionShopFeedback = '';
  infectionSystem.infectionShopFeedbackUntil = 0;
  infectionSystem.infectionPurchasePending = false;
  infectionSystem.infectionShopOpen = false;
  infectionSystem.infectionEffectData = [];
  infectionSystem.infectionActorStates = new Map();
  infectionSystem.infectionBaseWorld = null;
  infectionSystem.infectionFieldCompiled = null;
  infectionSystem.infectionFieldKey = '';
  infectionSystem.infectionBuildRect = null;
  infectionSystem.infectionLastLeap = 0;
  infectionMusicHandle = null;
  infectionMusicStage = 0;
  function activePrimaryWeaponAllowed(weapon) {
    return (
      PRIMARY_WEAPONS.includes(weapon) ||
      (rulesSystem.currentGameMode() === 'infection' && isInfectionPrimaryWeapon(weapon))
    );
  }
  function infectionItems() {
    return infectionShopItems(infectionSystem.localInfected, infectionSystem.infectionShopTab).map(
      ([id, s]) => [id, s.label, infectionPrice(s, matchSystem.matchState.infectionPhase)],
    );
  }
  function infectionTabs() {
    return infectionSystem.localInfected
      ? [
          {
            id: 'classes',
            label: 'NEXT SPAWN CLASS',
          },
        ]
      : [
          {
            id: 'weapons',
            label: 'WEAPONS',
          },
          {
            id: 'gear',
            label: 'GEAR',
          },
          {
            id: 'classes',
            label: 'INFECTED',
          },
        ];
  }
  function setInfectionTab(id) {
    if (!infectionTabs().some((t) => t.id === id)) return;
    infectionSystem.infectionShopTab = id;
    infectionSystem.infectionShopIndex = 0;
    hudSystem.hudLastDraw = 0;
  }
  function atInfectionSupply() {
    return (
      rulesSystem.currentGameMode() === 'infection' &&
      matchSystem.matchState.status === MATCH_STATUS.ACTIVE &&
      (matchSystem.matchState.infectionPhase === 'buy' ||
        (matchSystem.matchState.infectionPhase === 'active' &&
          infectionSystem.localInfected &&
          playerSystem.hp <= 0))
    );
  }
  function infectionRecovering(now = matchSystem.serverNow()) {
    return (
      infectionSystem.localInfected &&
      now >= Number(infectionSystem.localInfection.abilityUntil || 0) &&
      now < Number(infectionSystem.localInfection.abilityRecoveryUntil || 0)
    );
  }
  function infectionReceiptCurrent(message) {
    const round = message?.round ?? message?.player?.infectionRound;
    return round === undefined || Number(round) === Number(matchSystem.matchState.infectionRound);
  }
  function infectionAction(action) {
    if (['fire', 'ability'].includes(action) && infectionRecovering()) return;
    if (
      !lifecycleSystem.shell.canPlay ||
      rulesSystem.currentGameMode() !== 'infection' ||
      playerSystem.hp <= 0 ||
      !['buy', 'active'].includes(matchSystem.matchState.infectionPhase) ||
      infectionBuying()
    )
      return;
    predictionSystem.sendCurrentState(true);
    connectionSystem.send({
      t: 'infectionAction',
      action,
      round: matchSystem.matchState.infectionRound,
    });
  }
  function openInfectionSupply() {
    if (!atInfectionSupply()) return;
    if (infectionSystem.localInfected) infectionSystem.infectionShopTab = 'classes';
    infectionSystem.infectionShopOpen = true;
    combatSystem.clearFireInput();
    equipmentSystem.setAim(false);
    hudSystem.hudLastDraw = 0;
  }
  function openInfectionArmory() {
    if (atInfectionSupply()) {
      infectionSystem.infectionShopTab = infectionSystem.localInfected ? 'classes' : 'weapons';
      openInfectionSupply();
    }
  }
  function closeInfectionSupply() {
    infectionSystem.infectionShopOpen = false;
    hudSystem.hudLastDraw = 0;
    if (
      devicesSystem.activeInputMode === devicesSystem.INPUT_MODE.KEYBOARD_MOUSE &&
      !lifecycleSystem.playerPointerLocked()
    ) {
      const request = widgetsSystem.canvas.requestPointerLock?.();
      request?.catch?.(() => lifecycleSystem.shell.pause('shop-complete'));
    }
    overlaysSystem.matchCanvasShopReleasedPointer = false;
  }
  function infectionBuying() {
    return (
      lifecycleSystem.shell.inMatch &&
      !lifecycleSystem.shell.paused &&
      !lifecycleSystem.shell.panel &&
      infectionSystem.infectionShopOpen &&
      atInfectionSupply()
    );
  }
  function clearInfectionHeldIntent() {
    movementSystem.keys.clear();
    touchSystem.resetTouchInput();
    combatSystem.clearFireInput();
    devicesSystem.clearControllerGameplayInput();
    movementSystem.clearQueuedSprintShot();
    movementSystem.stopSlide();
    movementSystem.cancelSprint();
    movementSystem.crouchWanted = false;
    playerSystem.jumpBufferedUntil = 0;
    traversalSystem.traversalIntentUntil = 0;
    traversalSystem.traversalConsumedIntentSeq = traversalSystem.traversalIntentSeq;
    equipmentSystem.cancelEquipmentAction({
      notify: false,
    });
    equipmentSystem.setAim(false);
    opticsSystem.adsBlend = 0;
    opticsSystem.resetSniperBreath();
  }
  function applyInfectionSelf(p) {
    if (!p) return;
    const previousRole = infectionSystem.localInfected;
    infectionSystem.localInfection = infectionPublicState(p);
    infectionSystem.infectionActorStates.set(p.id, {
      ...infectionSystem.localInfection,
      infected: !!p.infected,
    });
    infectionSystem.localInfected = !!p.infected;
    localMedkits = Math.max(0, Number(p.medkits) || 0);
    infectionSystem.localPrimaryOwned = p.primaryOwned !== false;
    infectionSystem.localCash = Math.max(0, Number(p.cash) || 0);
    infectionSystem.localArmor = Math.max(0, Number(p.armor) || 0);
    infectionSystem.localMaxHp = Math.max(100, Number(p.maxHp) || 100);
    if (infectionSystem.localInfected) {
      opticsSystem.adsWanted = false;
      equipmentSystem.cancelEquipmentAction();
    }
    if (previousRole !== infectionSystem.localInfected) {
      infectionSystem.infectionShopOpen = false;
      infectionSystem.infectionShopTab = infectionSystem.localInfected ? 'classes' : 'weapons';
      infectionSystem.infectionShopIndex = 0;
      clearInfectionHeldIntent();
      if (infectionSystem.localInfected) {
        playerSystem.equipment = {};
        infectionSystem.localArmor = 0;
        scoresSystem.queueAnnouncer(
          'YOU ARE INFECTED',
          'CONVERT THE HUMANS · ' + infectionClass(infectionSystem.localInfection.infectionClass).ability,
          1500,
          2,
        );
      }
    }
    if (previousRole !== infectionSystem.localInfected) scenerySystem.applyWorldEnvironment();
    hudSystem.hudLastDraw = 0;
  }
  function applyInfectionInventory(player) {
    if (!player) return;
    const previousWeapon = playerSystem.currentWeapon;
    applyInfectionSelf(player);
    playerSystem.hp = Math.max(0, Math.min(infectionSystem.localMaxHp, Number(player.hp) || 0));
    if (player.ammo) playerSystem.ammo = equipmentSystem.normalizeClientAmmo(player.ammo);
    if (player.equipment) playerSystem.equipment = equipmentSystem.normalizeEquipment(player.equipment);
    if (player.lethal) gearSystem.lethalEquipment = normalizeLethal(player.lethal);
    if (player.tactical) gearSystem.tacticalEquipment = normalizeTactical(player.tactical);
    if (activePrimaryWeaponAllowed(player.primaryWeapon)) gearSystem.primaryWeapon = player.primaryWeapon;
    if (SECONDARY_WEAPONS.includes(player.secondaryWeapon)) gearSystem.secondaryWeapon = player.secondaryWeapon;
    playerSystem.currentWeapon =
      infectionSystem.localPrimaryOwned && player.weapon === gearSystem.primaryWeapon
        ? gearSystem.primaryWeapon
        : gearSystem.secondaryWeapon;
    if (previousWeapon !== playerSystem.currentWeapon) {
      combatSystem.clearFireInput();
      movementSystem.clearQueuedSprintShot();
      equipmentSystem.cancelEquipmentAction({
        notify: false,
      });
      equipmentSystem.setAim(false);
      playerSystem.pendingWeapon = '';
      playerSystem.reloadRequestPending = false;
      playerSystem.reloadUntil = Number(player.reloadAt) || 0;
      playerSystem.reloadWeapon = player.reloadWeapon || '';
      soundSystem.reloadStartedAt = 0;
      soundSystem.weaponSwapStartedAt = 0;
      combatSystem.resetRecoilBookkeeping();
    }
    loadoutSystem.applyAttachmentState(player);
    modelsSystem.syncLocalWeaponModel();
    playerSystem.syncLocalStatus();
  }
  // Role conversion is immediate; only death and initial outbreak relocation use respawns.
  // Role conversion is immediate; only death and initial outbreak relocation use respawns.
  function applyInfectionRole(player) {
    if (!player?.id) return;
    if (!identitySystem.samePlayerId(player.id, identitySystem.clientId)) {
      replaysSystem.upsertRemote(player, false);
      return;
    }
    feedbackSystem.damageIndicators.length = 0;
    applyInfectionInventory(player);
    sessionSystem.setLocalTeam(player.team || sessionSystem.myTeam, {
      source: 'infection_role',
    });
    if (player.infectionPending) {
      replaysSystem.clearReplayState();
      matchSystem.enterLocalDeath({
        respawnAt: player.wastedUntil,
      });
    }
    combatSystem.clearFireInput();
    movementSystem.clearQueuedSprintShot();
    equipmentSystem.cancelEquipmentAction({
      notify: false,
    });
    equipmentSystem.setAim(false);
    playerSystem.reloadRequestPending = false;
    playerSystem.reloadUntil = 0;
    playerSystem.reloadWeapon = '';
    soundSystem.reloadStartedAt = 0;
    playerSystem.pendingWeapon = '';
    combatSystem.resetRecoilBookkeeping();
    infectionSystem.clawReadyAt = performance.now() + 700;
    playerSystem.syncLocalStatus();
  }
  function applyInfectionEconomy(message) {
    if (identitySystem.samePlayerId(message.id, identitySystem.clientId)) {
      infectionSystem.localCash = Math.max(0, Number(message.cash) || 0);
      hudSystem.hudLastDraw = 0;
    }
  }
  function infectionShopStatus(id) {
    return infectionPurchaseAvailability(
      {
        ...infectionSystem.localInfection,
        infectedCount:
          [...actorsSystem.remotes.values()].filter((a) => a.zombie).length +
          Number(infectionSystem.localInfected),
        hp: playerSystem.hp,
        infected: infectionSystem.localInfected,
        cash: infectionSystem.localCash,
        armor: infectionSystem.localArmor,
        medkits: localMedkits,
        equipment: playerSystem.equipment,
        primaryOwned: infectionSystem.localPrimaryOwned,
        primaryWeapon: gearSystem.primaryWeapon,
      },
      id,
      matchSystem.matchState.infectionPhase,
      matchSystem.serverNow(),
    );
  }
  function showInfectionShopFeedback(text) {
    infectionSystem.infectionShopFeedback = text;
    infectionSystem.infectionShopFeedbackUntil = performance.now() + 1800;
    hudSystem.hudLastDraw = 0;
  }
  function buyInfectionItem(index) {
    if (!infectionBuying() || infectionSystem.infectionPurchasePending) return;
    const item = infectionItems()[index];
    if (!item) return;
    const status = infectionShopStatus(item[0]);
    if (!status.accepted) {
      showInfectionShopFeedback(status.reason.replaceAll('_', ' ').toUpperCase());
      return;
    }
    infectionSystem.infectionPurchasePending = true;
    connectionSystem.send({
      t: 'infectionBuy',
      item: item[0],
      round: matchSystem.matchState.infectionRound,
      sequence: Number(infectionSystem.localInfection.infectionPurchaseSequence || 0) + 1,
    });
  }
  function syncInfectionField(data) {
    if (rulesSystem.currentGameMode() !== 'infection') return;
    infectionSystem.infectionFieldData = {
      sockets: [],
      barricades: [],
      supplies: [],
      ladders: [],
      pings: [],
      ...data,
    };
    if (!infectionSystem.infectionBaseWorld) infectionSystem.infectionBaseWorld = mapsSystem.worldGeometry;
    const key = JSON.stringify([
      infectionSystem.infectionFieldData.barricades
        .filter((b) => b.hp > 0)
        .map((b) => [b.id, b.x, b.y, b.z, b.rot]),
      infectionSystem.infectionFieldData.ladders,
    ]);
    if (key !== infectionSystem.infectionFieldKey) {
      infectionSystem.infectionFieldKey = key;
      infectionSystem.infectionFieldCompiled = compileInfectionWorld(
        infectionSystem.infectionBaseWorld,
        infectionSystem.infectionFieldData,
      );
      mapsSystem.worldGeometry = infectionSystem.infectionFieldCompiled.geometry;
      mapsSystem.activeWorldCollision = infectionSystem.infectionFieldCompiled.worldCollision;
      mapsSystem.LADDERS = mapsSystem.worldGeometry.LADDERS;
      mapsSystem.STATIC_PROJECTILE_COLLIDERS = mapsSystem.worldGeometry.STATIC_PROJECTILE_COLLIDERS;
      mapsSystem.rebuildTrajectoryCollision();
    } else if (infectionSystem.infectionFieldCompiled)
      for (const p of infectionSystem.infectionFieldCompiled.props) {
        const b = infectionSystem.infectionFieldData.barricades.find((b) => b.id === p.id);
        if (b) p.hp = b.hp;
      }
    infectionSystem.infectionFieldView.sync(
      graphicsSystem.THREE,
      graphicsSystem.worldRoot,
      infectionSystem.infectionFieldCompiled,
      infectionSystem.infectionFieldData,
    );
    hudSystem.hudLastDraw = 0;
  }
  function drawInfectionMarkers(c) {
    if (
      rulesSystem.currentGameMode() !== 'infection' ||
      !graphicsSystem.camera ||
      !lifecycleSystem.shell.canPlay
    )
      return;
    const now = matchSystem.serverNow(),
      L = hudSystem.hudLayout || hudSystem.computeHudLayout(),
      occupied = [
        L.map,
        L.menu,
        L.chat,
        L.kill,
        ...(devicesSystem.touchGameplayControlsVisible()
          ? ['leftFire', 'fire', 'flash', 'sticky', 'jump', 'crouch', 'swap', 'aim', 'reload', 'mode'].map(
              (key) => {
                const r = L[key];
                return {
                  x: r.x - r.r,
                  y: r.y - r.r,
                  w: r.r * 2,
                  h: r.r * 2,
                };
              },
            )
          : []),
        infectionSystem.infectionSupplyRect,
        infectionSystem.infectionPingRect,
        infectionSystem.infectionBuildRect,
      ].filter(Boolean);
    const candidates = [
      ...infectionSystem.infectionFieldData.supplies
        .filter((p) => !p.expiresAt || p.expiresAt > now)
        .map((p) => ({
          ...p,
          label: 'SUPPLY',
          color: '#cce997',
        })),
      ...infectionSystem.infectionFieldData.pings
        .filter((p) => p.team === sessionSystem.myTeam && p.expiresAt > now)
        .map((p) => ({
          ...p,
          label: p.kind.toUpperCase(),
          color: p.kind === 'danger' ? '#ff876f' : '#cce997',
        })),
    ]
      .map((m) => {
        const v = new graphicsSystem.THREE.Vector3(m.x, m.y + 1.4, m.z).project(graphicsSystem.camera);
        return {
          ...m,
          sx: ((v.x + 1) * hudSystem.viewW) / 2,
          sy: ((1 - v.y) * hudSystem.viewH) / 2,
          visible: v.z >= -1 && v.z <= 1,
          d: Math.round(Math.hypot(m.x - movementSystem.position.x, m.z - movementSystem.position.z)),
        };
      })
      .filter(
        (m) =>
          m.visible &&
          m.sx > L.safe.left + 16 &&
          m.sx < hudSystem.viewW - L.safe.right - 16 &&
          m.sy > L.team.y + L.team.h + 16 &&
          m.sy < hudSystem.viewH - L.safe.bottom - 90,
      )
      .sort((a, b) => a.d - b.d);
    const shown = [];
    for (const m of candidates) {
      if (shown.length >= 5) break;
      if (
        shown.some((n) => Math.hypot(m.sx - n.sx, m.sy - n.sy) < 32) ||
        occupied.some(
          (r) => m.sx >= r.x - 12 && m.sx <= r.x + r.w + 12 && m.sy >= r.y - 12 && m.sy <= r.y + r.h + 12,
        )
      )
        continue;
      if (Math.hypot(m.sx - hudSystem.viewW / 2, m.sy - hudSystem.viewH / 2) < 20) continue;
      shown.push(m);
    }
    const focus = shown
      .slice()
      .sort(
        (a, b) =>
          Math.hypot(a.sx - hudSystem.viewW / 2, a.sy - hudSystem.viewH / 2) -
          Math.hypot(b.sx - hudSystem.viewW / 2, b.sy - hudSystem.viewH / 2),
      )[0];
    c.save();
    c.font = '750 9px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const m of shown) {
      c.fillStyle = m.color;
      c.fillText('◆', m.sx, m.sy);
      if (m !== focus || (m.d > 18 && Math.hypot(m.sx - hudSystem.viewW / 2, m.sy - hudSystem.viewH / 2) > 115))
        continue;
      const label = m.label + ' ' + m.d + 'm',
        width = c.measureText(label).width,
        box = {
          x: m.sx - width / 2 - 4,
          y: m.sy + 10,
          w: width + 8,
          h: 16,
        };
      if (
        box.x < L.safe.left + 4 ||
        box.x + box.w > hudSystem.viewW - L.safe.right - 4 ||
        occupied.some(
          (r) => box.x < r.x + r.w && box.x + box.w > r.x && box.y < r.y + r.h && box.y + box.h > r.y,
        ) ||
        (Math.abs(m.sx - hudSystem.viewW / 2) < 55 && Math.abs(box.y - hudSystem.viewH / 2) < 36)
      )
        continue;
      c.fillStyle = 'rgba(8,15,11,.78)';
      c.fillRect(box.x, box.y, box.w, box.h);
      c.fillStyle = m.color;
      c.fillText(label, m.sx, box.y + 8);
    }
    c.restore();
  }
  function updateInfectionPresentation() {
    infectionSystem.infectionFieldView.sync(
      graphicsSystem.THREE,
      graphicsSystem.worldRoot,
      infectionSystem.infectionFieldCompiled,
      infectionSystem.infectionFieldData,
    );
    const active =
        rulesSystem.currentGameMode() === 'infection' &&
        lifecycleSystem.shell.canPlay &&
        matchSystem.matchState.infectionPhase === 'active',
      remaining = matchSystem.matchState.infectionPhaseEndsAt - matchSystem.serverNow(),
      stage = active && remaining <= 60000 ? (remaining <= 20000 ? 2 : 1) : 0;
    if (stage !== infectionMusicStage) {
      infectionMusicHandle?.stop?.();
      infectionMusicHandle = null;
      infectionMusicStage = stage;
      if (stage)
        infectionMusicHandle = soundSystem.playSoundCue('infectionTension', 0.25, {
          loop: true,
          playbackRate: stage === 2 ? 1.2 : 1,
        });
    }
  }
  function localMovementSettings() {
    return roleMovement(
      rulesSystem.movementSettings,
      rulesSystem.currentGameMode(),
      {
        ...infectionSystem.localInfection,
        infected: infectionSystem.localInfected,
      },
      matchSystem.serverNow(),
    );
  }
  infectionSystem.localInfection = infectionPublicState();
  infectionSystem.infectionVisuals = createInfectionVisuals();
  infectionSystem.infectionFieldData = {
    sockets: [],
    barricades: [],
    supplies: [],
    ladders: [],
    pings: [],
  };
  infectionSystem.infectionFieldView = createInfectionFieldPresentation();
  Object.assign(infectionSystem, {
    activePrimaryWeaponAllowed,
    infectionItems,
    infectionTabs,
    setInfectionTab,
    atInfectionSupply,
    infectionRecovering,
    infectionReceiptCurrent,
    infectionAction,
    openInfectionSupply,
    openInfectionArmory,
    closeInfectionSupply,
    infectionBuying,
    clearInfectionHeldIntent,
    applyInfectionSelf,
    applyInfectionInventory,
    applyInfectionRole,
    applyInfectionEconomy,
    infectionShopStatus,
    showInfectionShopFeedback,
    buyInfectionItem,
    syncInfectionField,
    drawInfectionMarkers,
    updateInfectionPresentation,
    localMovementSettings,
  });
}
