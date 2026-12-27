import {
  WEAPON_ORDER,
  SECONDARY_WEAPONS,
  normalizeWeaponAttachments,
  TACTICAL_EQUIPMENT,
  LETHAL_EQUIPMENT,
  normalizeTactical,
  normalizeLethal,
  normalizeMelee,
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  normalizeKillstreakSelection,
} from '../game-config.js?v=4.14.108';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.108';
export function installGearSystem({
  infectionSystem,
  loadoutSystem,
  identitySystem,
  sessionSystem,
  gearSystem,
  playerSystem,
  predictionSystem,
  combatSystem,
  metricsSystem,
  soundSystem,
  diagnosticsSystem,
  lobbySystem,
  lifecycleSystem,
  modelsSystem,
  equipmentSystem,
}) {
  gearSystem.activeMelee = 'commando';
  gearSystem.pendingClassId = '';
  gearSystem.pendingLoadout = null;
  gearSystem.loadoutDraft = null;
  gearSystem.loadoutBaseDraft = null;
  gearSystem.matchClassDrafts = null;
  gearSystem.matchClassBase = null;
  function applyAuthoritativeLoadout(m) {
    if (m?.action === 'fire')
      diagnosticsSystem.diagnosticsRecordEvent('fire_loadout_ack', {
        accepted: m.accepted !== false,
        reason: String(m.reason || ''),
        weapon: String(m.weapon || ''),
        currentWeapon: playerSystem.currentWeapon,
        stateSeq: predictionSystem.stateSeq,
        serverAmmo: Number(m?.ammo?.[m.weapon]),
        localAmmo: Number(playerSystem.ammo[m.weapon] ?? -1),
        reloadAt: Number(m.reloadAt) || 0,
        pendingWeapon: String(playerSystem.pendingWeapon || ''),
      });
    if (m?.accepted === false && m.action) metricsSystem.recordNetReject(m.action, m.reason);
    const ackRev = Math.max(0, Math.floor(Number(m.rev) || 0));
    if (
      lifecycleSystem.shell.inLobby &&
      m.action === 'loadout' &&
      ackRev &&
      ackRev < lobbySystem.lobbyLoadoutRevision
    )
      return;
    if (
      lifecycleSystem.shell.inMatch &&
      m.action === 'loadout' &&
      ackRev &&
      ackRev < lobbySystem.matchLoadoutRevision
    )
      return;
    if (lifecycleSystem.shell.inLobby && m.action === 'loadout' && ackRev)
      lobbySystem.lobbyLoadoutAckRevision = Math.max(lobbySystem.lobbyLoadoutAckRevision, ackRev);
    if (lifecycleSystem.shell.inMatch && m.action === 'loadout' && ackRev)
      lobbySystem.matchLoadoutAckRevision = Math.max(lobbySystem.matchLoadoutAckRevision, ackRev);
    if (Array.isArray(m.loadoutClasses))
      gearSystem.loadoutClasses = normalizeLoadoutClasses(m.loadoutClasses, loadoutSystem.selectedLoadout());
    if (Object.prototype.hasOwnProperty.call(m, 'activeClassId')) {
      gearSystem.activeClassId = normalizeLoadoutClassId(m.activeClassId);
      if (lifecycleSystem.shell.inLobby) lobbySystem.lobbyStartingClassId = gearSystem.activeClassId;
    }
    if (Object.prototype.hasOwnProperty.call(m, 'pendingClassId'))
      gearSystem.pendingClassId = m.pendingClassId ? normalizeLoadoutClassId(m.pendingClassId) : '';
    if (Array.isArray(m.loadoutClasses))
      loadoutSystem.rememberLoadoutClasses(
        gearSystem.loadoutClasses,
        gearSystem.pendingClassId || gearSystem.activeClassId,
      );
    if (infectionSystem.activePrimaryWeaponAllowed(m.primaryWeapon)) {
      gearSystem.primaryWeapon = m.primaryWeapon;
      if (lifecycleSystem.shell.inLobby) loadoutSystem.rememberPrimary(gearSystem.primaryWeapon);
    }
    if (SECONDARY_WEAPONS.includes(m.secondaryWeapon)) {
      gearSystem.secondaryWeapon = m.secondaryWeapon;
      if (lifecycleSystem.shell.inLobby) loadoutSystem.rememberSecondary(gearSystem.secondaryWeapon);
    }
    gearSystem.primaryAttachments = normalizeWeaponAttachments(
      gearSystem.primaryWeapon,
      m.primaryAttachments ?? gearSystem.primaryAttachments,
    );
    gearSystem.secondaryAttachments = normalizeWeaponAttachments(
      gearSystem.secondaryWeapon,
      m.secondaryAttachments ?? gearSystem.secondaryAttachments,
    );
    if (lifecycleSystem.shell.inLobby)
      loadoutSystem.rememberAttachments(gearSystem.primaryAttachments, gearSystem.secondaryAttachments);
    if (TACTICAL_EQUIPMENT.includes(m.tactical)) {
      gearSystem.tacticalEquipment = normalizeTactical(m.tactical);
      if (lifecycleSystem.shell.inLobby)
        loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
    }
    if (LETHAL_EQUIPMENT.includes(m.lethal)) {
      gearSystem.lethalEquipment = normalizeLethal(m.lethal);
      if (lifecycleSystem.shell.inLobby)
        loadoutSystem.rememberEquipment(gearSystem.tacticalEquipment, gearSystem.lethalEquipment);
    }
    if (Object.hasOwn(m,'melee')) gearSystem.activeMelee=normalizeMelee(m.melee);
    gearSystem.pendingLoadout =
      m.pendingLoadout && typeof m.pendingLoadout === 'object'
        ? loadoutSystem.normalizeLoadoutChoice(m.pendingLoadout)
        : null;
    if (typeof m.pendingTeam === 'string') sessionSystem.pendingTeam = m.pendingTeam;
    const serverWeapon =
      m.weapon === gearSystem.secondaryWeapon || m.weapon === gearSystem.primaryWeapon
        ? m.weapon
        : playerSystem.currentWeapon;
    if (!playerSystem.pendingWeapon || serverWeapon === playerSystem.pendingWeapon) {
      playerSystem.currentWeapon = serverWeapon;
      if (playerSystem.pendingWeapon === serverWeapon) playerSystem.pendingWeapon = '';
    }
    equipmentSystem.syncClientAmmo(m.ammo);
    // A round trip can span multiple shots. The server count only accounts
    // for shots through this acknowledgement. Keep newer local debits visible.
    if (
      m.action === 'fire' &&
      m.reason !== 'weapon_mismatch' &&
      !sessionSystem.godMode &&
      Number.isSafeInteger(m.shotSeq) &&
      m.shotSeq > 0 &&
      Number.isFinite(m.ammo?.[m.weapon])
    ) {
      const pending = combatSystem.localWeaponShotSequence[m.weapon] - m.shotSeq;
      if (pending > 0) playerSystem.ammo[m.weapon] = Math.max(0, playerSystem.ammo[m.weapon] - pending);
    }
    if (m.equipment) playerSystem.equipment = equipmentSystem.normalizeEquipment(m.equipment);
    playerSystem.syncReload(m);
    if (m.action === 'weapon' && m.accepted !== false) playerSystem.pendingWeapon = '';
    if (m.action === 'reloadShell') soundSystem.soundReload(m.weapon || playerSystem.currentWeapon);
    if (
      m.action === 'fire' &&
      m.accepted === false &&
      (m.reason === 'cooldown' || m.reason === 'weapon_switch' || m.reason === 'sprint_out')
    )
      combatSystem.delayFire(Math.max(8, Math.min(180, Number(m.retryAfterMs) || 35)), m.weapon);
    if (m.pending === true && gearSystem.pendingLoadout)
      loadoutSystem.rememberLoadoutClasses(gearSystem.loadoutClasses, gearSystem.activeClassId);
    if (lifecycleSystem.shell.inLobby && lobbySystem.lobbyLoadoutDraft) {
      if (Array.isArray(m.loadoutClasses))
        lobbySystem.lobbyClassDrafts = normalizeLoadoutClasses(
          gearSystem.loadoutClasses,
          loadoutSystem.selectedLoadout(),
        );
      loadoutSystem.markLobbyLoadoutDirty();
    }
    if (lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT && Array.isArray(m.loadoutClasses)) {
      gearSystem.matchClassDrafts = normalizeLoadoutClasses(
        gearSystem.loadoutClasses,
        loadoutSystem.selectedLoadout(),
      );
      gearSystem.matchClassBase = normalizeLoadoutClasses(
        gearSystem.loadoutClasses,
        loadoutSystem.selectedLoadout(),
      );
      gearSystem.loadoutDraft = loadoutSystem.classLoadout(
        gearSystem.matchClassDrafts,
        loadoutSystem.loadoutEditClass.match,
      );
      gearSystem.loadoutBaseDraft = loadoutSystem.classLoadout(
        gearSystem.matchClassBase,
        loadoutSystem.loadoutEditClass.match,
      );
      loadoutSystem.syncMatchLoadoutEditor();
    }
    modelsSystem.syncLocalWeaponModel();
    lobbySystem.syncPauseContext();
    if (lifecycleSystem.shell.inLobby) {
      lobbySystem.renderLobbySetupControls();
      lobbySystem.setLobbyActionState();
      lobbySystem.renderLobbyRoster(lobbySystem.lobbyDisplayMode());
    }
  }
  function freshClientFireReady() {
    return Object.fromEntries(WEAPON_ORDER.map((name) => [name, 0]));
  }
  function restoreClasses() {
    gearSystem.primaryWeapon = identitySystem.preferredPrimary;
    gearSystem.secondaryWeapon = identitySystem.preferredSecondary;
    gearSystem.primaryAttachments = {
      ...identitySystem.preferredPrimaryAttachments,
    };
    gearSystem.secondaryAttachments = {
      ...identitySystem.preferredSecondaryAttachments,
    };
    gearSystem.tacticalEquipment = identitySystem.preferredTactical;
    gearSystem.lethalEquipment = identitySystem.preferredLethal;
    gearSystem.loadoutClasses = normalizeLoadoutClasses(identitySystem.preferredLoadoutClasses);
    gearSystem.activeClassId = identitySystem.preferredActiveClassId;
    gearSystem.activeMelee=normalizeMelee(gearSystem.loadoutClasses.find(c=>c.id===gearSystem.activeClassId)?.melee);
    gearSystem.killstreakSelection = normalizeKillstreakSelection(identitySystem.preferredKillstreakSelection);
  }
  Object.assign(gearSystem, { applyAuthoritativeLoadout, freshClientFireReady, restoreClasses });
}
