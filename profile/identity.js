import { normalizePlayerName } from '../player-name.js?v=4.14.118';
import {
  normalizeTactical,
  normalizeLethal,
  normalizeLoadoutClassId,
  normalizeLoadoutDefinition,
  normalizeLoadoutClasses,
  loadoutClassById,
  DEFAULT_KILLSTREAK_SELECTION,
  normalizeKillstreakSelection,
} from '../game-config.js?v=4.14.118';
import { normalizeTeam, teamKey } from '../team-model.js?v=4.14.118';
import { detectInputPlatform } from '../app-lifecycle.js?v=4.14.118';
export function installIdentitySystem({
  widgetsSystem,
  preferencesSystem,
  identitySystem,
  connectionSystem,
  sessionSystem,
  feedbackSystem,
  lobbySystem,
  lifecycleSystem,
  roomsSystem,
}) {
  let storedFaction,
    storedPreferredPrimary,
    storedPreferredSecondary,
    storedAttachmentPreferences,
    normalizedPreferredWeapons,
    storedLoadoutClasses,
    storedKillstreakSelection;
  storedAttachmentPreferences = {};
  storedLoadoutClasses = [];
  storedKillstreakSelection = [];
  identitySystem.playerNameRevision = 0;
  // Full-library audio preloading intentionally disabled; gameplay warms only essential cues.

  function getClientId() {
    let id = preferencesSystem.preferences.getItem('breachClient');
    if (!id) {
      const cryptoApi = globalThis.crypto;
      if (typeof cryptoApi?.randomUUID === 'function')
        id = cryptoApi.randomUUID().replace(/-/g, '').slice(0, 24);
      else if (typeof cryptoApi?.getRandomValues === 'function') {
        const bytes = new Uint8Array(12);
        cryptoApi.getRandomValues(bytes);
        id = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
      } else
        id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
          .replace(/[^a-z0-9]/gi, '')
          .padEnd(24, '0')
          .slice(0, 24);
      preferencesSystem.preferences.setItem('breachClient', id);
    }
    return id;
  }
  function getClientAuth() {
    let secret = String(preferencesSystem.preferences.getItem('breachClientAuth') || '').toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(secret)) {
      const cryptoApi = globalThis.crypto;
      if (typeof cryptoApi?.getRandomValues === 'function') {
        const bytes = new Uint8Array(32);
        cryptoApi.getRandomValues(bytes);
        secret = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
      } else {
        secret = '';
        while (secret.length < 64) secret += `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
        secret = secret
          .replace(/[^a-f0-9]/g, '')
          .padEnd(64, '0')
          .slice(0, 64);
      }
      preferencesSystem.preferences.setItem('breachClientAuth', secret);
    }
    return secret;
  }
  function safeName() {
    return normalizePlayerName(widgetsSystem.nameInput.value);
  }
  function acceptPlayerName(value) {
    sessionSystem.myName = normalizePlayerName(value);
    widgetsSystem.nameInput.value = sessionSystem.myName;
    preferencesSystem.preferences.setItem('breachName', sessionSystem.myName);
    const row = lobbySystem.lobbyParticipants.get(identitySystem.clientId);
    if (row) row.name = sessionSystem.myName;
  }
  function commitPlayerName() {
    const name = safeName();
    if (lifecycleSystem.shell.inLobby) {
      if (connectionSystem.socket?.readyState !== WebSocket.OPEN) {
        widgetsSystem.nameInput.value = sessionSystem.myName;
        feedbackSystem.showToast('CONNECTION UNAVAILABLE');
        return;
      }
      widgetsSystem.nameInput.value = sessionSystem.myName;
      connectionSystem.send({
        t: 'name',
        name,
        rev: ++identitySystem.playerNameRevision,
      });
      return;
    }
    if (lifecycleSystem.shell.inMatch) {
      widgetsSystem.nameInput.value = sessionSystem.myName;
      return;
    }
    acceptPlayerName(name);
  }
  function loadProfile() {
    identitySystem.platform = detectInputPlatform();
    identitySystem.isTouch = identitySystem.platform.touchControls;
    identitySystem.clientId = getClientId();
    identitySystem.clientAuth = getClientAuth();
    identitySystem.samePlayerId = (a, b) => String(a ?? '') === String(b ?? '');
    widgetsSystem.nameInput.value =
      preferencesSystem.preferences.getItem('breachName') || `Player${Math.floor(Math.random() * 90 + 10)}`;
    storedFaction =
      preferencesSystem.preferences.getItem('breachFaction') ||
      preferencesSystem.preferences.getItem('breachTeam');
    identitySystem.preferredTeam = normalizeTeam(storedFaction);
    if (
      !preferencesSystem.preferences.getItem('breachFaction') &&
      preferencesSystem.preferences.getItem('breachTeam')
    ) {
      preferencesSystem.preferences.setItem('breachFaction', teamKey(identitySystem.preferredTeam));
      preferencesSystem.preferences.removeItem('breachTeam');
    }
    storedPreferredPrimary = preferencesSystem.preferences.getItem('breachPrimary');
    storedPreferredSecondary = preferencesSystem.preferences.getItem('breachSecondary');
    try {
      storedAttachmentPreferences =
        JSON.parse(preferencesSystem.preferences.getItem('breachAttachments') || '{}') || {};
    } catch {}
    normalizedPreferredWeapons = normalizeLoadoutDefinition({
      primaryWeapon: storedPreferredPrimary,
      secondaryWeapon: storedPreferredSecondary,
      primaryAttachments: storedAttachmentPreferences.primary,
      secondaryAttachments: storedAttachmentPreferences.secondary,
    });
    identitySystem.preferredPrimary = normalizedPreferredWeapons.primaryWeapon;
    identitySystem.preferredSecondary = normalizedPreferredWeapons.secondaryWeapon;
    identitySystem.preferredPrimaryAttachments = normalizedPreferredWeapons.primaryAttachments;
    identitySystem.preferredSecondaryAttachments = normalizedPreferredWeapons.secondaryAttachments;
    identitySystem.preferredTactical = normalizeTactical(
      preferencesSystem.preferences.getItem('breachTactical'),
    );
    identitySystem.preferredLethal = normalizeLethal(preferencesSystem.preferences.getItem('breachLethal'));
    try {
      storedLoadoutClasses =
        JSON.parse(preferencesSystem.preferences.getItem('breachLoadoutClasses') || '[]') || [];
    } catch {}
    identitySystem.preferredActiveClassId = normalizeLoadoutClassId(
      preferencesSystem.preferences.getItem('breachActiveClass'),
    );
    identitySystem.preferredLoadoutClasses = normalizeLoadoutClasses(storedLoadoutClasses, {
      primaryWeapon: identitySystem.preferredPrimary,
      secondaryWeapon: identitySystem.preferredSecondary,
      primaryAttachments: identitySystem.preferredPrimaryAttachments,
      secondaryAttachments: identitySystem.preferredSecondaryAttachments,
      tactical: identitySystem.preferredTactical,
      lethal: identitySystem.preferredLethal,
    });
    try {
      storedKillstreakSelection =
        JSON.parse(preferencesSystem.preferences.getItem('breachKillstreaks') || '[]') || [];
    } catch {}
    identitySystem.preferredKillstreakSelection = normalizeKillstreakSelection(
      storedKillstreakSelection.length ? storedKillstreakSelection : DEFAULT_KILLSTREAK_SELECTION,
    );
    {
      const c = loadoutClassById(identitySystem.preferredLoadoutClasses, identitySystem.preferredActiveClassId);
      identitySystem.preferredPrimary = c.primaryWeapon;
      identitySystem.preferredSecondary = c.secondaryWeapon;
      identitySystem.preferredPrimaryAttachments = {
        ...c.primaryAttachments,
      };
      identitySystem.preferredSecondaryAttachments = {
        ...c.secondaryAttachments,
      };
      identitySystem.preferredTactical = c.tactical;
      identitySystem.preferredLethal = c.lethal;
    }
  }
  function readRoomLink() {
    identitySystem.requestedRoom = new URL(location.href).searchParams.get('room');
    if (identitySystem.requestedRoom)
      widgetsSystem.codeInput.value = roomsSystem.normalizeCode(identitySystem.requestedRoom);
  }
  Object.assign(identitySystem, { safeName, acceptPlayerName, commitPlayerName, loadProfile, readRoomLink });
}
