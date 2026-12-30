import { isPerformanceConsole } from '../engine/adaptive-quality.js?v=4.14.134';
import { readButtons } from '../touch-layout.js?v=4.14.134';
import { MATCH_STATUS } from '../gameplay-phase.js?v=4.14.134';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.134';
export function installSettingsSystem({
  preferencesSystem,
  graphicsSystem,
  controlsSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  matchSystem,
  soundSystem,
  diagnosticsSystem,
  lobbySystem,
  lifecycleSystem,
}) {
  let DEFAULT_PLAYER_SETTINGS, developerVersionTapCount, developerVersionTapTimer;
  developerVersionTapCount = 0;
  developerVersionTapTimer = 0;
  function loadPlayerSettings() {
    let saved = {};
    try {
      saved = JSON.parse(preferencesSystem.preferences.getItem('breachPlayerSettings') || '{}') || {};
    } catch {}
    const numeric = (key, min, max) => {
      const raw = saved[key];
      if (raw === null || raw === undefined || raw === '') return DEFAULT_PLAYER_SETTINGS[key];
      const value = Number(raw);
      return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : DEFAULT_PLAYER_SETTINGS[key];
    };
    // Legacy mouse/controller shared look and all-device ADS. Carry customized
    // values forward once; an unmodified legacy default adopts the new baseline.
    for (const [key, legacy] of [
      ['controllerLookSensitivity', 'lookSensitivity'],
      ['controllerAdsSensitivity', 'adsSensitivity'],
      ['touchAdsSensitivity', 'adsSensitivity'],
    ]) {
      if (saved[key] == null && saved[legacy] != null && Number(saved[legacy]) !== 1)
        saved[key] = saved[legacy];
    }
    return {
      lookSensitivity: numeric('lookSensitivity', 0.5, 2),
      adsSensitivity: numeric('adsSensitivity', 0.35, 1.25),
      controllerLookSensitivity: numeric('controllerLookSensitivity', 0.5, 2),
      controllerAdsSensitivity: numeric('controllerAdsSensitivity', 0.35, 1.25),
      touchAdsSensitivity: numeric('touchAdsSensitivity', 0.35, 1.25),
      hudButtons: readButtons(saved.hudButtons),
      touchOpacity: numeric('touchOpacity', 0.4, 1),
      dragFire: saved.dragFire !== false,
      touchSensitivity: numeric('touchSensitivity', 0.5, 2),
      controllerVerticalSensitivity: numeric('controllerVerticalSensitivity', 0.5, 1.5),
      controllerResponseCurve: ['dynamic', 'standard', 'linear'].includes(saved.controllerResponseCurve)
        ? saved.controllerResponseCurve
        : DEFAULT_PLAYER_SETTINGS.controllerResponseCurve,
      controllerAimAssist: saved.controllerAimAssist === 'off' ? 'off' : 'on',
      controllerMoveDeadzone: numeric('controllerMoveDeadzone', 0.02, 0.25),
      controllerLookDeadzone: numeric('controllerLookDeadzone', 0.02, 0.25),
      masterVolume: numeric('masterVolume', 0, 1),
      sfxVolume: numeric('sfxVolume', 0, 1),
      musicVolume: numeric('musicVolume', 0, 1),
      graphics: ['auto', 'low', 'medium', 'high'].includes(saved.graphics)
        ? (identitySystem.performanceConsole && saved.graphics === 'high' && !saved.graphicsExplicit ? 'auto' : saved.graphics)
        : DEFAULT_PLAYER_SETTINGS.graphics,
      diagnostics: 'on',
    };
  }
  let graphicsExplicit = false;
  function savePlayerSettings() {
    preferencesSystem.preferences.setItem(
      'breachPlayerSettings',
      JSON.stringify({...settingsSystem.playerSettings, graphicsExplicit}),
    );
  }
  function normalizePlayerSettingsValue(value = {}) {
    const clamp = (raw, min, max, fallback) => {
      const n = Number(raw);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    };
    return {
      lookSensitivity: clamp(value.lookSensitivity, 0.5, 2, DEFAULT_PLAYER_SETTINGS.lookSensitivity),
      adsSensitivity: clamp(value.adsSensitivity, 0.35, 1.25, DEFAULT_PLAYER_SETTINGS.adsSensitivity),
      controllerLookSensitivity: clamp(value.controllerLookSensitivity, 0.5, 2, DEFAULT_PLAYER_SETTINGS.controllerLookSensitivity),
      controllerAdsSensitivity: clamp(value.controllerAdsSensitivity, 0.35, 1.25, DEFAULT_PLAYER_SETTINGS.controllerAdsSensitivity),
      touchAdsSensitivity: clamp(value.touchAdsSensitivity, 0.35, 1.25, DEFAULT_PLAYER_SETTINGS.touchAdsSensitivity),
      hudButtons: readButtons(value.hudButtons),
      touchOpacity: clamp(value.touchOpacity, 0.4, 1, 1),
      dragFire: value.dragFire !== false,
      touchSensitivity: clamp(value.touchSensitivity, 0.5, 2, DEFAULT_PLAYER_SETTINGS.touchSensitivity),
      controllerVerticalSensitivity: clamp(
        value.controllerVerticalSensitivity,
        0.5,
        1.5,
        DEFAULT_PLAYER_SETTINGS.controllerVerticalSensitivity,
      ),
      controllerResponseCurve: ['dynamic', 'standard', 'linear'].includes(value.controllerResponseCurve)
        ? value.controllerResponseCurve
        : DEFAULT_PLAYER_SETTINGS.controllerResponseCurve,
      controllerAimAssist: value.controllerAimAssist === 'off' ? 'off' : 'on',
      controllerMoveDeadzone: clamp(
        value.controllerMoveDeadzone,
        0.02,
        0.25,
        DEFAULT_PLAYER_SETTINGS.controllerMoveDeadzone,
      ),
      controllerLookDeadzone: clamp(
        value.controllerLookDeadzone,
        0.02,
        0.25,
        DEFAULT_PLAYER_SETTINGS.controllerLookDeadzone,
      ),
      masterVolume: clamp(value.masterVolume, 0, 1, DEFAULT_PLAYER_SETTINGS.masterVolume),
      sfxVolume: clamp(value.sfxVolume, 0, 1, DEFAULT_PLAYER_SETTINGS.sfxVolume),
      musicVolume: clamp(value.musicVolume, 0, 1, DEFAULT_PLAYER_SETTINGS.musicVolume),
      graphics: ['auto', 'low', 'medium', 'high'].includes(value.graphics)
        ? value.graphics
        : DEFAULT_PLAYER_SETTINGS.graphics,
      diagnostics: 'on',
    };
  }
  function setSettingsStatus(text, tone = '') {
    const el = controlsSystem.$('settingsStatus');
    if (!el) return;
    el.textContent = text;
    el.className = `admin-status ${tone}`.trim();
  }
  function playerSettingsEqual(a, b) {
    const x = normalizePlayerSettingsValue(a),
      y = normalizePlayerSettingsValue(b);
    return JSON.stringify(x) === JSON.stringify(y);
  }
  function syncPlayerSettingsUI(value = settingsSystem.playerSettings) {
    const source = normalizePlayerSettingsValue(value),
      values = [
        ['playerLookSensitivity', 'lookSensitivity'],
        ['playerAdsSensitivity', 'adsSensitivity'],
        ['playerControllerLookSensitivity', 'controllerLookSensitivity'],
        ['playerControllerAdsSensitivity', 'controllerAdsSensitivity'],
        ['playerTouchAdsSensitivity', 'touchAdsSensitivity'],
        ['playerTouchSensitivity', 'touchSensitivity'],
        ['playerControllerVerticalSensitivity', 'controllerVerticalSensitivity'],
        ['playerControllerMoveDeadzone', 'controllerMoveDeadzone'],
        ['playerControllerLookDeadzone', 'controllerLookDeadzone'],
        ['playerMasterVolume', 'masterVolume'],
        ['playerSfxVolume', 'sfxVolume'],
        ['playerMusicVolume', 'musicVolume'],
      ];
    for (const [id, key] of values) {
      const el = controlsSystem.$(id),
        out = controlsSystem.$(`${id}Value`);
      if (el) el.value = source[key];
      if (out)
        out.textContent = key.includes('Volume')
          ? `${Math.round(source[key] * 100)}%`
          : key.includes('Deadzone')
            ? `${Math.round(source[key] * 100)}%`
            : `${Number(source[key]).toFixed(2)}×`;
    }
    if (controlsSystem.$('playerGraphics')) controlsSystem.$('playerGraphics').value = source.graphics;
    if (controlsSystem.$('playerControllerResponseCurve'))
      controlsSystem.$('playerControllerResponseCurve').value = source.controllerResponseCurve;
    const aimAssist = controlsSystem.$('playerControllerAimAssist');
    if (aimAssist) {
      const on = source.controllerAimAssist !== 'off';
      aimAssist.classList.toggle('active', on);
      aimAssist.setAttribute('aria-checked', String(on));
    }
    soundSystem.syncMusicUI();
    diagnosticsSystem.syncDiagnosticsSettingsUI();
  }
  function applyPlayerSettings(next, { status = '' } = {}) {
    const previous = settingsSystem.playerSettings;
    settingsSystem.playerSettings = normalizePlayerSettingsValue(next);
    soundSystem.gameAudio?.syncVolumes?.();
    savePlayerSettings();
    graphicsSystem.applyGraphicsQuality();
    hudSystem.hudLayout = null;
    hudSystem.invalidate();
    syncPlayerSettingsUI(settingsSystem.playerSettings);
    setSettingsStatus(status, status ? 'ok' : '');
    return previous;
  }
  function stagePlayerSettingFromUI(id, key) {
    const el = controlsSystem.$(id);
    if (!el) return;
    savePlayerChoice(key, Number(el.value));
  }
  function savePlayerChoice(key, value) {
    if (key === 'graphics') graphicsExplicit = true;
    const next = normalizePlayerSettingsValue({
      ...settingsSystem.playerSettings,
      [key]: value,
    });
    if (playerSettingsEqual(next, settingsSystem.playerSettings)) { if(key === 'graphics') savePlayerSettings(); return; }
    const graphics = next.graphics !== settingsSystem.playerSettings.graphics;
    settingsSystem.playerSettings = next;
    soundSystem.gameAudio?.syncVolumes?.();
    savePlayerSettings();
    if (graphics) graphicsSystem.applyGraphicsQuality();
    hudSystem.hudLayout = null;
    hudSystem.invalidate();
    syncPlayerSettingsUI(settingsSystem.playerSettings);
    setSettingsStatus('');
  }
  function openPlayerSettings() {
    if (lifecycleSystem.shell.inMatch && matchSystem.matchState.status === MATCH_STATUS.ENDED) return;
    syncPlayerSettingsUI(settingsSystem.playerSettings);
    setSettingsStatus('');
    lobbySystem.switchSubTabs(
      '[data-settings-tab]',
      '[data-settings-page]',
      'data-settings-tab',
      'data-settings-page',
      'controls',
    );
    lifecycleSystem.shell.openPanel(SHELL_PANEL.SETTINGS);
  }
  function openDeveloperSettings() {
    const tab = controlsSystem.$('settingsDeveloperTab');
    if (!tab) return;
    tab.classList.remove('hide');
    openPlayerSettings();
    lobbySystem.switchSubTabs(
      '[data-settings-tab]',
      '[data-settings-page]',
      'data-settings-tab',
      'data-settings-page',
      'developer',
    );
  }
  function registerDeveloperVersionTap() {
    developerVersionTapCount++;
    clearTimeout(developerVersionTapTimer);
    developerVersionTapTimer = setTimeout(() => {
      developerVersionTapCount = 0;
    }, 1800);
    if (developerVersionTapCount >= 5) {
      developerVersionTapCount = 0;
      clearTimeout(developerVersionTapTimer);
      openDeveloperSettings();
    }
  }
  function closePlayerSettings() {
    syncPlayerSettingsUI(settingsSystem.playerSettings);
    setSettingsStatus('');
    lifecycleSystem.shell.closePanel(SHELL_PANEL.SETTINGS);
  }
  function resetPlayerSettings(keys) {
    if (Array.isArray(keys)) {
      const next = { ...settingsSystem.playerSettings };
      for (const key of keys)
        if (Object.hasOwn(DEFAULT_PLAYER_SETTINGS, key)) next[key] = DEFAULT_PLAYER_SETTINGS[key];
      applyPlayerSettings(next);
      return;
    }
    soundSystem.setMasterMuted(false);
    applyPlayerSettings({
      ...DEFAULT_PLAYER_SETTINGS,
      diagnostics: settingsSystem.playerSettings.diagnostics,
    });
  }
  function restoreMute() {
    settingsSystem.masterMuted = preferencesSystem.preferences.getItem('breachMuted') === '1';
  }
  function loadSettings() {
    identitySystem.performanceConsole = isPerformanceConsole() || !!identitySystem.performanceConsole;
    try { graphicsExplicit = !!JSON.parse(preferencesSystem.preferences.getItem('breachPlayerSettings') || '{}')?.graphicsExplicit; } catch {}
    DEFAULT_PLAYER_SETTINGS = Object.freeze({
      lookSensitivity: 1,
      adsSensitivity: 1,
      controllerLookSensitivity: 1,
      controllerAdsSensitivity: 0.85,
      touchAdsSensitivity: 0.85,
      hudButtons: {},
      touchOpacity: 1,
      dragFire: true,
      touchSensitivity: 1,
      controllerVerticalSensitivity: 1,
      controllerResponseCurve: 'standard',
      controllerAimAssist: 'on',
      controllerMoveDeadzone: 0.1,
      controllerLookDeadzone: 0.1,
      masterVolume: 0.85,
      sfxVolume: 0.9,
      musicVolume: 0.55,
      graphics: 'auto',
      diagnostics: 'off',
    });
    settingsSystem.playerDefaults = DEFAULT_PLAYER_SETTINGS;
    settingsSystem.playerSettings = loadPlayerSettings();
  }
  function activateConsoleGraphics() {
    if (identitySystem.performanceConsole) return;
    identitySystem.performanceConsole = true;
    if (!graphicsExplicit && settingsSystem.playerSettings.graphics === 'high') {
      settingsSystem.playerSettings.graphics = 'auto';
      savePlayerSettings();
    }
    if (graphicsSystem.renderer) graphicsSystem.applyGraphicsQuality();
  }
  Object.assign(settingsSystem, {
    activateConsoleGraphics,
    savePlayerSettings,
    normalizePlayerSettingsValue,
    setSettingsStatus,
    syncPlayerSettingsUI,
    stagePlayerSettingFromUI,
    savePlayerChoice,
    openPlayerSettings,
    registerDeveloperVersionTap,
    closePlayerSettings,
    resetPlayerSettings,
    restoreMute,
    loadSettings,
  });
}
