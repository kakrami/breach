import {
  MAX_BOTS_PER_TEAM,
  MAX_MATCH_BOTS,
  WEAPON_ORDER,
  WEAPON_SPECS,
  normalizeWorldSettings,
} from '../game-config.js?v=4.14.128';
import { normalizeTeam, teamLabel, teamKey } from '../team-model.js?v=4.14.128';
import { MATCH_STATUS } from '../gameplay-phase.js?v=4.14.128';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.128';
export function installAdminSystem({
  widgetsSystem,
  rulesSystem,
  controlsSystem,
  adminSystem,
  identitySystem,
  connectionSystem,
  sessionSystem,
  matchSystem,
  feedbackSystem,
  actorsSystem,
  lobbySystem,
  lifecycleSystem,
}) {
  let adminWeaponSelection;
  adminWeaponSelection = 'assault';
  adminSystem.activeAdminTab = 'gameplay';
  adminSystem.adminRosterOnly = false;
  function currentAdminWeaponSelection() {
    return WEAPON_ORDER.includes(adminWeaponSelection) ? adminWeaponSelection : WEAPON_ORDER[0] || 'assault';
  }
  function hydrateWeaponTuneSelector() {
    const state = controlsSystem.$('adminWeaponSelect'),
      grid = controlsSystem.$('adminWeaponGrid');
    if (!state || !grid) return;
    adminWeaponSelection = WEAPON_ORDER.includes(state.dataset.value)
      ? state.dataset.value
      : WEAPON_ORDER[0] || 'assault';
    grid.replaceChildren();
    for (const id of WEAPON_ORDER) {
      const button = widgetsSystem.tree.createElement('button');
      button.type = 'button';
      button.className = 'admin-weapon-choice';
      button.dataset.adminWeaponChoice = id;
      button.dataset.controllerKey = `admin-weapon:${id}`;
      button.setAttribute('role', 'tab');
      button.textContent = WEAPON_SPECS[id]?.name || id;
      button.addEventListener('click', () => syncAdminWeaponEditor(id));
      grid.append(button);
    }
  }
  function setAdminStatus(text, tone = '') {
    const el = controlsSystem.$('adminStatus');
    el.textContent = text;
    el.className = `admin-status ${tone}`;
  }
  function availableAdminTabs() {
    return [...widgetsSystem.tree.querySelectorAll('[data-admin-tab]')].filter(
      (tab) => !tab.classList.contains('hide'),
    );
  }
  function syncAdminContext() {
    controlsSystem.$('adminTitle').textContent = adminSystem.adminRosterOnly ? 'Players' : 'Host Options';
    controlsSystem.$('adminPanel').dataset.rosterOnly = String(adminSystem.adminRosterOnly);
    for (const tab of widgetsSystem.tree.querySelectorAll('[data-admin-tab]'))
      tab.classList.toggle('hide', adminSystem.adminRosterOnly && tab.dataset.adminTab !== 'players');
    controlsSystem
      .$('nativeRosterTeamBtn')
      ?.classList.toggle(
        'hide',
        !rulesSystem.currentModeSpec().teamBased ||
          rulesSystem.currentModeSpec().cooperative ||
          rulesSystem.currentGameMode() === 'infection',
      );
    const liveBots = controlsSystem.$('adminBotsCard');
    liveBots?.classList.toggle(
      'hide',
      adminSystem.adminRosterOnly ||
        !sessionSystem.isMatchAdmin ||
        !lifecycleSystem.shell.inMatch ||
        !!rulesSystem.currentModeSpec().cooperative,
    );
  }
  function switchAdminTab(tab) {
    const tabs = availableAdminTabs(),
      requested = tabs.find((btn) => btn.dataset.adminTab === tab);
    adminSystem.activeAdminTab = requested?.dataset.adminTab || tabs[0]?.dataset.adminTab || 'match';
    for (const page of widgetsSystem.tree.querySelectorAll('[data-admin-page]'))
      page.classList.toggle('hide', page.dataset.adminPage !== adminSystem.activeAdminTab);
    for (const b of widgetsSystem.tree.querySelectorAll('[data-admin-tab]')) {
      const active = b.dataset.adminTab === adminSystem.activeAdminTab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
    }
    const players = adminSystem.activeAdminTab === 'players',
      closeBtn = controlsSystem.$('adminCancelBtn');
    if (closeBtn) closeBtn.textContent = 'BACK';
    widgetsSystem.tree.querySelector('.admin-shell').dataset.page = adminSystem.activeAdminTab;
    if (players) {
      setAdminStatus('');
      populateAdminBots(matchSystem.botConfig);
      renderAdminPlayers(true);
    }
  }
  function syncAdminBotDraftSummary() {
    const cfg = matchSystem.normalizeBotConfig(matchSystem.botConfig),
      total = Math.min(MAX_MATCH_BOTS, cfg.blueBots + cfg.redBots);
    if (controlsSystem.$('adminBotSummary'))
      controlsSystem.$('adminBotSummary').textContent = `${total}/${MAX_MATCH_BOTS} BOTS`;
  }
  function populateAdminBots(value = matchSystem.botConfig) {
    const cfg = matchSystem.normalizeBotConfig(value);
    if (controlsSystem.$('adminBotDifficulty')) controlsSystem.$('adminBotDifficulty').value = cfg.difficulty;
    syncAdminBotDraftSummary();
  }
  function adjustAdminBotCount(team, delta) {
    if (
      !lifecycleSystem.shell.inMatch ||
      !sessionSystem.isMatchAdmin ||
      connectionSystem.socket?.readyState !== WebSocket.OPEN ||
      !delta ||
      rulesSystem.currentModeSpec().cooperative
    )
      return;
    const cfg = matchSystem.normalizeBotConfig(matchSystem.botConfig),
      diff = String(controlsSystem.$('adminBotDifficulty')?.value || cfg.difficulty || 'normal'),
      ffa = !rulesSystem.currentModeSpec().teamBased;
    let blue = cfg.blueBots,
      red = cfg.redBots;
    if (ffa) {
      const total = Math.max(0, Math.min(MAX_MATCH_BOTS, blue + red + Math.sign(delta)));
      blue = Math.ceil(total / 2);
      red = Math.floor(total / 2);
    } else {
      const normalized = normalizeTeam(team);
      if (normalized === 'red') red = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, red + Math.sign(delta)));
      else blue = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, blue + Math.sign(delta)));
    }
    connectionSystem.send({
      t: 'adminBots',
      blueBots: blue,
      redBots: red,
      difficulty: diff,
    });
    setAdminStatus('UPDATING BOTS…');
  }
  function populateAdminGameplay(value) {
    const x = normalizeWorldSettings(value);
    controlsSystem.$('setRunSpeed').value = x.movement.runSpeed;
    controlsSystem.$('setWalkSpeed').value = x.movement.walkSpeed;
    controlsSystem.$('setJumpHeight').value = x.movement.jumpHeight;
    controlsSystem.$('setGravity').value = x.movement.gravity;
    controlsSystem.$('setRegenDelay').value = (x.combat.regenDelayMs / 1000).toFixed(1);
    controlsSystem.$('setRegenRate').value = x.combat.regenPerSecond;
    controlsSystem.$('setRespawnDelay').value = (x.combat.respawnMs / 1000).toFixed(1);
  }
  function populateAdminWeapons(value) {
    const x = normalizeWorldSettings(value);
    for (const name of WEAPON_ORDER) {
      const cap = name[0].toUpperCase() + name.slice(1),
        w = x.weapons[name];
      controlsSystem.$(`set${cap}Damage`).value = w.damage;
      controlsSystem.$(`set${cap}Speed`).value = w.speed;
      controlsSystem.$(`set${cap}Reload`).value = (w.reloadMs / 1000).toFixed(2);
      controlsSystem.$(`set${cap}Cooldown`).value = Math.round(60000 / w.cooldownMs);
      controlsSystem.$(`set${cap}Recoil`).value = Math.round(w.recoilScale);
    }
  }
  function populateAdminSettings(value) {
    populateAdminGameplay(value);
    populateAdminWeapons(value);
    populateAdminBots(matchSystem.botConfig);
  }
  function collectAdminGameplayPatch() {
    return {
      movement: {
        runSpeed: controlsSystem.$('setRunSpeed').value,
        walkSpeed: controlsSystem.$('setWalkSpeed').value,
        jumpHeight: controlsSystem.$('setJumpHeight').value,
        gravity: controlsSystem.$('setGravity').value,
      },
      combat: {
        regenDelayMs: Number(controlsSystem.$('setRegenDelay').value) * 1000,
        regenPerSecond: controlsSystem.$('setRegenRate').value,
        respawnMs: Number(controlsSystem.$('setRespawnDelay').value) * 1000,
      },
    };
  }
  function collectAdminWeaponsPatch() {
    return {
      weapons: Object.fromEntries(
        WEAPON_ORDER.map((name) => {
          const cap = name[0].toUpperCase() + name.slice(1);
          return [
            name,
            {
              damage: controlsSystem.$(`set${cap}Damage`).value,
              speed: controlsSystem.$(`set${cap}Speed`).value,
              reloadMs: Number(controlsSystem.$(`set${cap}Reload`).value) * 1000,
              cooldownMs: 60000 / Math.max(24, Number(controlsSystem.$(`set${cap}Cooldown`).value) || 60),
              recoilScale: controlsSystem.$(`set${cap}Recoil`).value,
            },
          ];
        }),
      ),
    };
  }
  function adminPlayerSnapshot() {
    if (lifecycleSystem.shell.inLobby)
      return lobbySystem.lobbyRosterSnapshot(lobbySystem.lobbyDisplayMode()).map((r) => ({
        id: r.id,
        name: r.name,
        team: r.team,
        bot: !!r.bot,
        zombie: !!r.zombie,
        godMode: !!r.godMode,
        admin: !!r.admin,
        self: !!r.self,
      }));
    return [
      {
        id: identitySystem.clientId,
        name: sessionSystem.myName || 'You',
        team: sessionSystem.myTeam,
        bot: false,
        zombie: false,
        godMode: sessionSystem.godMode,
        admin: sessionSystem.isMatchAdmin,
        self: true,
      },
      ...Array.from(actorsSystem.remotes.values()).map((r) => ({
        id: r.id,
        name: r.name,
        team: r.team,
        bot: !!r.bot,
        zombie: !!r.zombie,
        godMode: !!r.godMode,
        admin: !!r.admin,
        self: false,
      })),
    ].sort(
      (a, b) =>
        Number(b.self) - Number(a.self) ||
        Number(a.bot) - Number(b.bot) ||
        a.team.localeCompare(b.team) ||
        (a.id === identitySystem.clientId ? -1 : b.id === identitySystem.clientId ? 1 : 0) ||
        a.name.localeCompare(b.name),
    );
  }
  function renderAdminPlayers(force = false) {
    const root = controlsSystem.$('adminPlayerList');
    if (!root) return;
    if (
      !force &&
      (lifecycleSystem.shell.panel !== SHELL_PANEL.ADMIN || adminSystem.activeAdminTab !== 'players')
    )
      return;
    const rows = adminPlayerSnapshot(),
      spec = rulesSystem.currentModeSpec(),
      editable = !!sessionSystem.isMatchAdmin && lifecycleSystem.shell.inMatch;
    const playerRow = (pl) => {
      const role = pl.zombie
        ? 'ZOMBIE'
        : pl.bot
          ? 'BOT'
          : pl.id === sessionSystem.matchOwnerId
            ? 'HOST'
            : pl.admin
              ? 'ADMIN'
              : 'PLAYER';
      const row = widgetsSystem.uiNode('div', '', 'admin-player-row' + (pl.bot ? ' bot' : ''), {}, [
        widgetsSystem.uiNode(
          'div',
          '',
          'admin-player-identity',
          {},
          widgetsSystem.uiCopy(
            `${pl.name}${pl.self ? ' · YOU' : ''}`,
            `${role} · ${spec.teamBased ? teamLabel(pl.team) : 'FFA'}`,
          ),
        ),
      ]);
      const actions = widgetsSystem.uiNode('div', '', 'admin-player-actions');
      if (editable && !pl.bot) {
        const god = widgetsSystem.uiNode(
          'button',
          `GOD MODE ${pl.godMode ? 'ON' : 'OFF'}`,
          'switch-toggle admin-god-toggle' + (pl.godMode ? ' active' : ''),
          {
            'aria-checked': pl.godMode,
            'aria-label': `God mode for ${pl.name}`,
            'data-admin-god': pl.id,
            'data-controller-key': `admin-player:${pl.id}:god`,
            role: 'switch',
          },
        );
        god.addEventListener('click', () =>
          connectionSystem.send({
            t: 'adminPlayer',
            targetId: pl.id,
            action: 'god',
            enabled: !pl.godMode,
          }),
        );
        actions.append(god);
      }
      if (editable && !pl.bot && pl.id !== sessionSystem.matchOwnerId && !pl.self) {
        const admin = widgetsSystem.uiNode(
          'button',
          pl.admin ? 'REMOVE ADMIN' : 'MAKE ADMIN',
          'admin-mini' + (pl.admin ? ' danger' : ''),
          {
            'data-admin-role': pl.id,
            'data-controller-key': `admin-player:${pl.id}:role`,
          },
        );
        admin.addEventListener('click', () =>
          connectionSystem.send({
            t: 'adminPlayer',
            targetId: pl.id,
            action: 'admin',
            enabled: !pl.admin,
          }),
        );
        actions.append(admin);
      }
      row.append(actions);
      return row;
    };
    const section = (label, list, team = 'ffa', count = 0) => {
      const controls = widgetsSystem.uiNode('div', '', 'admin-team-bot-control');
      if (editable && !spec.cooperative) {
        controls.append(widgetsSystem.uiNode('span', 'BOTS'));
        for (const delta of [-1, 1]) {
          const button = widgetsSystem.uiNode('button', delta < 0 ? '−' : '+', '', {
            'data-admin-bot-step': team,
            'data-bot-delta': delta,
            'data-controller-key': `admin-bots:${team}:${delta < 0 ? 'down' : 'up'}`,
          });
          button.disabled =
            delta < 0 ? count <= 0 : count >= (team === 'ffa' ? MAX_MATCH_BOTS : MAX_BOTS_PER_TEAM);
          button.addEventListener('click', () => adjustAdminBotCount(team, delta));
          if (delta > 0) controls.append(widgetsSystem.uiNode('b', count));
          controls.append(button);
        }
      }
      return widgetsSystem.uiNode(
        'section',
        '',
        'admin-team-section ' + (team === 'ffa' ? 'ffa' : teamKey(team)),
        {},
        [
          widgetsSystem.uiNode('header', '', '', {}, [
            widgetsSystem.uiNode(
              'div',
              '',
              '',
              {},
              widgetsSystem.uiCopy(
                label,
                `${list.filter((x) => !x.bot && !x.zombie).length} PLAYERS · ${list.filter((x) => x.bot).length} BOTS`,
              ),
            ),
            controls,
          ]),
          widgetsSystem.uiNode(
            'div',
            '',
            'admin-team-rows',
            {},
            list.length ? list.map(playerRow) : [widgetsSystem.uiNode('div', 'No players', 'admin-team-empty')],
          ),
        ],
      );
    };
    const cfg = matchSystem.normalizeBotConfig(matchSystem.botConfig);
    if (spec.cooperative) root.replaceChildren(section('SURVIVORS', rows));
    else if (!spec.teamBased)
      root.replaceChildren(
        section('FREE FOR ALL', rows, 'ffa', Math.min(MAX_MATCH_BOTS, cfg.blueBots + cfg.redBots)),
      );
    else
      root.replaceChildren(
        section(
          'ALPHA',
          rows.filter((x) => x.team === 'blue'),
          'blue',
          cfg.blueBots,
        ),
        section(
          'BRAVO',
          rows.filter((x) => x.team === 'red'),
          'red',
          cfg.redBots,
        ),
      );
  }
  function requestTeamChange(team) {
    if (!lifecycleSystem.shell.inMatch || connectionSystem.socket?.readyState !== WebSocket.OPEN) return;
    connectionSystem.send({
      t: 'team',
      team: normalizeTeam(team),
    });
  }
  function syncAdminWeaponEditor(name = 'assault') {
    const state = controlsSystem.$('adminWeaponSelect'),
      next = WEAPON_ORDER.includes(name) ? name : WEAPON_ORDER[0] || 'assault';
    adminWeaponSelection = next;
    if (state) state.dataset.value = next;
    for (const button of widgetsSystem.tree.querySelectorAll('[data-admin-weapon-choice]')) {
      const active = button.dataset.adminWeaponChoice === next;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    }
    for (const card of widgetsSystem.tree.querySelectorAll('[data-admin-weapon-editor]')) {
      const active = card.dataset.adminWeaponEditor === next;
      card.hidden = !active;
      card.inert = !active;
    }
  }
  function openAdminPanel(initialTab = 'gameplay') {
    adminSystem.adminRosterOnly = false;
    if (lifecycleSystem.shell.inMatch && matchSystem.matchState.status === MATCH_STATUS.ENDED) return;
    if (!sessionSystem.isMatchAdmin) {
      feedbackSystem.showToast('HOST ACCESS REQUIRED');
      return;
    }
    if (lifecycleSystem.shell.inLobby) {
      lobbySystem.syncLobbyHostControlPlacement();
      if (initialTab === 'players') {
        lobbySystem.switchLobbySide('players');
        return;
      }
      lobbySystem.switchLobbySide('cheats');
      lobbySystem.switchSubTabs(
        '[data-lobby-cheat-tab]',
        '[data-lobby-cheat-page]',
        'data-lobby-cheat-tab',
        'data-lobby-cheat-page',
        initialTab === 'advanced' ? 'weapons' : 'gameplay',
      );
      return;
    }
    lobbySystem.syncLobbyHostControlPlacement();
    syncAdminContext();
    populateAdminSettings(rulesSystem.worldSettings);
    switchAdminTab(initialTab);
    syncAdminWeaponEditor(currentAdminWeaponSelection());
    setAdminStatus('');
    lifecycleSystem.shell.openPanel(SHELL_PANEL.ADMIN);
    renderAdminPlayers(true);
  }
  function openPlayerRoster() {
    if (!lifecycleSystem.shell.inMatch) return;
    adminSystem.adminRosterOnly = true;
    lobbySystem.syncLobbyHostControlPlacement();
    syncAdminContext();
    switchAdminTab('players');
    setAdminStatus(
      sessionSystem.isMatchAdmin
        ? 'Player and team actions apply immediately.'
        : 'Team changes take effect on respawn.',
    );
    lifecycleSystem.shell.openPanel(SHELL_PANEL.ADMIN);
    renderAdminPlayers(true);
  }
  function closeAdminPanel() {
    adminSystem.adminRosterOnly = false;
    populateAdminSettings(rulesSystem.worldSettings);
    lifecycleSystem.shell.closePanel(SHELL_PANEL.ADMIN);
  }
  function populateTuningOptions() {
    hydrateWeaponTuneSelector();
  }
  Object.assign(adminSystem, {
    currentAdminWeaponSelection,
    setAdminStatus,
    availableAdminTabs,
    switchAdminTab,
    syncAdminBotDraftSummary,
    populateAdminBots,
    adjustAdminBotCount,
    populateAdminGameplay,
    populateAdminWeapons,
    collectAdminGameplayPatch,
    collectAdminWeaponsPatch,
    adminPlayerSnapshot,
    renderAdminPlayers,
    requestTeamChange,
    syncAdminWeaponEditor,
    openAdminPanel,
    openPlayerRoster,
    closeAdminPanel,
    populateTuningOptions,
  });
}
