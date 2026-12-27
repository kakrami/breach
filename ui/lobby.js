import {
  MAX_PLAYERS,
  MAX_BOTS_PER_TEAM,
  MAX_MATCH_BOTS,
  WEAPON_ORDER,
  SECONDARY_WEAPONS,
  WEAPON_SPECS,
  normalizeTactical,
  normalizeLethal,
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  loadoutClassById,
  normalizeGameMode,
  gameModeSpec,
  normalizeWorldSettings,
  gameModSpec,
  DEFAULT_MAP_ID,
  normalizeMapId,
  KILLSTREAK_ORDER,
  KILLSTREAK_SPECS,
  KILLSTREAK_SELECTION_COUNT,
  normalizeKillstreak,
  normalizeKillstreakSelection,
} from '../game-config.js?v=4.14.109';
import {
  RELATIONSHIP,
  RELATIONSHIP_COLORS,
  normalizeTeam,
  teamLabel,
  teamKey,
  relationshipFor,
  relationshipColor,
} from '../team-model.js?v=4.14.109';
import { matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.109';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.109';
export function installLobbySystem({
  widgetsSystem,
  mapsSystem,
  librarySystem,
  rulesSystem,
  infectionSystem,
  controlsSystem,
  loadoutSystem,
  adminSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  scoresSystem,
  feedbackSystem,
  lobbySystem,
  minimapSystem,
  lifecycleSystem,
}) {
  let lobbyHostControlsDocked;
  let setupSeq=0, setupRevision=-1, setupPending=new Map();
  function resetLobbySetupSync(revision=-1){setupRevision=Number(revision);setupPending.clear();lobbySystem.lobbyMatchDirty=false;lobbySystem.lobbyMapDirty=false;lobbySystem.lobbyMatchDraft=null;lobbySystem.lobbyMapDraft='';}
  function publishLobbySetup(keys) {
    if(!sessionSystem.isMatchAdmin||connectionSystem.socket?.readyState!==WebSocket.OPEN)return;
    const setup=collectLobbyStartSetup();if(!setup)return;
    const source={mode:setup.mode,mapId:setup.mapId,customMapDefinition:setup.customMapDefinition,
      scoreLimit:setup.rules.scoreLimit,timeLimitMs:setup.rules.timeLimitMs,
      blueBots:setup.bots.blueBots,redBots:setup.bots.redBots,difficulty:setup.bots.difficulty,
      minimapRevealAll:setup.minimap.revealAll,minimapDirectional:setup.minimap.directional};
    const patch=Object.fromEntries(keys.filter(k=>source[k]!==undefined).map(k=>[k,source[k]]));
    const rev=++setupSeq;setupPending.set(rev,patch);
    connectionSystem.send({t:'lobbySetup',rev,patch});
    const start=controlsSystem.$('lobbyStartBtn');if(start)start.disabled=true;
    setLobbyActionState();
  }
  function acceptLobbySetup(m){
    if(!matchAllowsLobbyEdits(matchSystem.matchState)||!matchAllowsLobbyEdits(m.match))return false;
    const revision=Number(m.revision)||0;
    if(m.by===identitySystem.clientId)setupPending.delete(Number(m.rev));
    if(revision<setupRevision)return false;
    setupRevision=revision;return true;
  }
  function reconcileLobbySetup(){
    lobbySystem.lobbyMatchDirty=false;lobbySystem.lobbyMapDirty=false;
    lobbySystem.lobbyMatchDraft=committedLobbyMatchDraft();lobbySystem.lobbyMapDraft=mapsSystem.currentMapId;
    for(const patch of setupPending.values()){
      const d=lobbySystem.lobbyMatchDraft;
      for(const k of ['mode','blueBots','redBots','difficulty','scoreLimit'])if(k in patch)d[k]=patch[k];
      if('mode' in patch)d.mod=patch.mode==='moon'?'moon':'normal';
      if('blueBots' in patch||'redBots' in patch)d.ffaBots=d.blueBots+d.redBots;
      if('timeLimitMs' in patch)d.timeLimit=Math.max(2,Math.round(patch.timeLimitMs/60000));
      if('minimapRevealAll' in patch)d.minimap=patch.minimapDirectional?'directional':patch.minimapRevealAll?'all':'standard';
      if('mapId' in patch){lobbySystem.lobbyMapDraft=patch.mapId;lobbySystem.lobbyMapDirty=true;}
      lobbySystem.lobbyMatchDirty=true;
    }
  }
  lobbySystem.lobbyParticipants = new Map();
  lobbySystem.lobbyMatchDraft = null;
  lobbySystem.lobbyMatchDirty = false;
  lobbySystem.lobbyMapDraft = '';
  lobbySystem.lobbyMapDirty = false;
  lobbySystem.lobbyLoadoutDraft = null;
  lobbySystem.lobbyClassDrafts = null;
  lobbySystem.lobbyLoadoutDirty = false;
  lobbySystem.lobbyLoadoutRevision = 0;
  lobbySystem.lobbyLoadoutAckRevision = 0;
  lobbySystem.matchLoadoutRevision = 0;
  lobbySystem.matchLoadoutAckRevision = 0;
  lobbySystem.lobbyKillstreakDraft = null;
  lobbySystem.lobbyKillstreakRevision = 0;
  lobbySystem.lobbyKillstreakAckRevision = 0;
  lobbySystem.lobbyKillstreakSyncPending = false;
  lobbyHostControlsDocked = false;
  function normalizeLobbyParticipant(player) {
    if (!player?.id) return null;
    const bot = !!player.bot,
      botWeapon = bot && WEAPON_ORDER.includes(player.weapon) ? player.weapon : '',
      primaryWeapon =
        botWeapon ||
        (infectionSystem.activePrimaryWeaponAllowed(player.primaryWeapon)
          ? player.primaryWeapon
          : infectionSystem.activePrimaryWeaponAllowed(player.weapon)
            ? player.weapon
            : 'assault');
    return {
      id: String(player.id),
      name: String(player.name || 'Player'),
      team: normalizeTeam(player.team),
      bot,
      godMode: !!player.godMode,
      admin: !!player.admin,
      primaryWeapon,
      secondaryWeapon: SECONDARY_WEAPONS.includes(player.secondaryWeapon) ? player.secondaryWeapon : 'pistol',
      tactical: normalizeTactical(player.tactical),
      lethal: normalizeLethal(player.lethal),
      kills: Number(player.kills) || 0,
      deaths: Number(player.deaths) || 0,
    };
  }
  function replaceLobbyParticipants(players = [], bots = []) {
    lobbySystem.lobbyParticipants.clear();
    for (const player of [...players, ...bots]) {
      const row = normalizeLobbyParticipant(player);
      if (row && row.id !== identitySystem.clientId) lobbySystem.lobbyParticipants.set(row.id, row);
    }
  }
  function reconcileLobbyHumans(players){
    const ids=new Set(players.map(p=>String(p.id)));
    let changed=false;
    for(const [id,p] of lobbySystem.lobbyParticipants)if(!p.bot&&!ids.has(id)){lobbySystem.lobbyParticipants.delete(id);changed=true;}
    for(const p of players){
      const next=normalizeLobbyParticipant(p);
      if(!next||next.id===identitySystem.clientId)continue;
      const prev=lobbySystem.lobbyParticipants.get(next.id);
      if(!prev||JSON.stringify(prev)!==JSON.stringify(next)){lobbySystem.lobbyParticipants.set(next.id,next);changed=true;}
    }
    if(changed)renderLobbyRoster(lobbyDisplayMode());
  }
  function upsertLobbyParticipant(player) {
    const row = normalizeLobbyParticipant(player);
    if (row && row.id !== identitySystem.clientId) lobbySystem.lobbyParticipants.set(row.id, row);
  }
  function removeLobbyParticipant(id) {
    lobbySystem.lobbyParticipants.delete(String(id || ''));
  }
  function syncLobbyBots(list = []) {
    for (const [id, row] of lobbySystem.lobbyParticipants) {
      if (row.bot) lobbySystem.lobbyParticipants.delete(id);
    }
    for (const bot of list) {
      const row = normalizeLobbyParticipant(bot);
      if (row) lobbySystem.lobbyParticipants.set(row.id, row);
    }
  }
  function lobbySnapshot() {
    const selfLoadout = lifecycleSystem.shell.inLobby
        ? loadoutSystem.classLoadout(
            lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
            loadoutSystem.currentLobbyStartingClassId(),
          )
        : loadoutSystem.selectedLoadout(),
      rows = [
        {
          id: identitySystem.clientId,
          name: sessionSystem.myName || identitySystem.safeName(),
          team: sessionSystem.myTeam,
          bot: false,
          godMode: sessionSystem.godMode,
          admin: sessionSystem.isMatchAdmin,
          ...selfLoadout,
          kills: scoresSystem.myStats.kills || 0,
          deaths: scoresSystem.myStats.deaths || 0,
          self: true,
        },
      ];
    for (const row of lobbySystem.lobbyParticipants.values())
      rows.push({
        ...row,
        self: false,
      });
    return rows;
  }
  function configuredLobbyBots(mode = rulesSystem.currentGameMode()) {
    if (
      !lifecycleSystem.shell.inLobby ||
      !matchAllowsLobbyEdits(matchSystem.matchState)
    )
      return null;
    const draft = lobbySystem.lobbyMatchDraft || committedLobbyMatchDraft(),
      spec = gameModeSpec(mode);
    if (spec.cooperative) return [];
    let blue = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(draft.blueBots) || 0))),
      red = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(draft.redBots) || 0)));
    if (!spec.teamBased || draft.mode === 'infection') {
      const total = Math.max(0, Math.min(MAX_MATCH_BOTS, Math.floor(Number(draft.ffaBots) || 0)));
      blue = Math.ceil(total / 2);
      red = Math.floor(total / 2);
    }
    const rows = [];
    for (let i = 0; i < blue; i++)
      rows.push({
        id: `draft-bot-blue-${i + 1}`,
        name: spec.teamBased && mode !== 'infection' ? `${teamLabel('blue')} Bot ${i + 1}` : `Bot ${i + 1}`,
        team: 'blue',
        bot: true,
        godMode: false,
        admin: false,
        primaryWeapon: 'assault',
        secondaryWeapon: 'pistol',
        tactical: 'flash',
        lethal: 'frag',
        kills: 0,
        deaths: 0,
        self: false,
      });
    for (let i = 0; i < red; i++)
      rows.push({
        id: `draft-bot-red-${i + 1}`,
        name:
          spec.teamBased && mode !== 'infection' ? `${teamLabel('red')} Bot ${i + 1}` : `Bot ${blue + i + 1}`,
        team: 'red',
        bot: true,
        godMode: false,
        admin: false,
        primaryWeapon: 'assault',
        secondaryWeapon: 'pistol',
        tactical: 'flash',
        lethal: 'frag',
        kills: 0,
        deaths: 0,
        self: false,
      });
    return rows;
  }
  function lobbyRosterSnapshot(mode = rulesSystem.currentGameMode()) {
    const rows = lobbySnapshot(),
      preview = configuredLobbyBots(mode),
      result = preview === null ? rows : [...rows.filter((row) => !row.bot), ...preview];
    if (mode === 'infection') {
      let index = 0;
      return result.map((row) =>
        row.bot
          ? {
              ...row,
              name: 'Bot ' + ++index,
            }
          : row,
      );
    }
    return result;
  }
  function setLobbyBotDraft(team, value, relative=false) {
    if (
      !lifecycleSystem.shell.inLobby ||
      !sessionSystem.isMatchAdmin ||
      !matchAllowsLobbyEdits(matchSystem.matchState) ||
      !Number.isFinite(Number(value))
    )
      return;
    refreshLobbyDraftOwnership();
    const draft = {
        ...(lobbySystem.lobbyMatchDraft || committedLobbyMatchDraft()),
      },
      spec = gameModeSpec(draft.mode);
    if (spec.cooperative) return;
    if (spec.teamBased && draft.mode !== 'infection') {
      const normalized = normalizeTeam(team),
        key = normalized === 'red' ? 'redBots' : 'blueBots';
      draft[key] = Math.max(
        0,
        Math.min(MAX_BOTS_PER_TEAM, relative ? Math.floor(Number(draft[key]) || 0) + Math.sign(value) : Math.round(Number(value))),
      );
    } else
      draft.ffaBots = Math.max(
        0,
        Math.min(MAX_MATCH_BOTS, relative ? Math.floor(Number(draft.ffaBots) || 0) + Math.sign(value) : Math.round(Number(value))),
      );
    if (spec.teamBased && draft.mode!=='infection') draft.ffaBots=draft.blueBots+draft.redBots;
    else {draft.blueBots=Math.ceil(draft.ffaBots/2);draft.redBots=Math.floor(draft.ffaBots/2);}
    lobbySystem.lobbyMatchDraft = draft;
    lobbySystem.lobbyMatchDirty = !sameLobbyMatchDraft(
      lobbySystem.lobbyMatchDraft,
      committedLobbyMatchDraft(),
    );
    renderLobbyRoster(draft.mode);
    renderLobbySetupControls();
    setLobbyActionState();
    publishLobbySetup(spec.teamBased && draft.mode!=='infection'?[normalizeTeam(team)==='red'?'redBots':'blueBots']:['blueBots','redBots']);
  }
  function adjustLobbyBotDraft(team,delta) { if(delta) setLobbyBotDraft(team,delta,true); }
  function renderLobbyRoster(modeOverride = rulesSystem.currentGameMode()) {
    if (!widgetsSystem.lobbyRoster) return;
    const mode = normalizeGameMode(modeOverride),
      spec = gameModeSpec(mode),
      rows = lobbyRosterSnapshot(mode),
      teamBased = spec.teamBased,
      editable = !!sessionSystem.isMatchAdmin && matchAllowsLobbyEdits(matchSystem.matchState),
      draft = lobbySystem.lobbyMatchDraft || committedLobbyMatchDraft();
    const humanCount = rows.filter((x) => !x.bot).length,
      botCount = rows.filter((x) => x.bot).length;
    controlsSystem.$('lobbyPlayerCount').textContent = spec.cooperative
      ? `${humanCount}/${MAX_PLAYERS} PLAYERS`
      : `${humanCount}/${MAX_PLAYERS} PLAYERS · ${botCount}/${MAX_MATCH_BOTS} BOTS`;
    const playerRow = (p) => {
      const role = p.bot
        ? 'BOT'
        : p.id === sessionSystem.matchOwnerId
          ? 'HOST'
          : p.admin
            ? 'ADMIN'
            : 'PLAYER';
      const color = p.self
        ? RELATIONSHIP_COLORS[RELATIONSHIP.SELF]
        : relationshipColor(
            relationshipFor({
              self: false,
              bot: p.bot,
              actorTeam: p.team,
              viewerTeam: sessionSystem.myTeam,
              teamBased,
            }),
          );
      const row = widgetsSystem.uiNode(
        'div',
        '',
        'lobby-player' + (p.self ? ' self' : '') + (p.bot ? ' bot' : ''),
        {
          'data-player-id': p.id,
          'data-player-role': role,
          'data-controller-key': `lobby-player:${p.id}`,
        },
      );
      row.style.color = color;
      row.dataset.primaryWeapon = p.primaryWeapon || 'assault';
      row.append(
        widgetsSystem.uiNode(
          'div',
          '',
          'lobby-player-copy',
          {},
          widgetsSystem.uiCopy(
            `${p.name}${p.self ? ' · YOU' : ''}`,
            `${role} · ${WEAPON_SPECS[p.primaryWeapon]?.name || 'ASSAULT RIFLE'}`,
          ),
        ),
      );
      if (sessionSystem.isMatchAdmin && !p.bot && p.id !== sessionSystem.matchOwnerId && !p.self) {
        const btn = widgetsSystem.uiNode(
          'button',
          p.admin ? 'REMOVE ADMIN' : 'MAKE ADMIN',
          'lobby-admin-action' + (p.admin ? ' danger' : ''),
          {
            'data-lobby-admin-role': p.id,
            'data-controller-key': `lobby-admin:${p.id}`,
          },
        );
        btn.addEventListener('click', () =>
          connectionSystem.send({
            t: 'adminPlayer',
            targetId: p.id,
            action: 'admin',
            enabled: !p.admin,
          }),
        );
        row.append(widgetsSystem.uiNode('div', '', 'lobby-player-actions', {}, [btn]));
      }
      return row;
    };
    const botControl = (team, count) => {
      if (!editable || spec.cooperative) return null;
      const n = widgetsSystem.uiNode(
        'div',
        '',
        'lobby-team-bot-control',
        {
          'aria-label': `${team === 'ffa' ? 'Match' : teamLabel(team)} bot count`,
        },
        [widgetsSystem.uiNode('span', 'BOTS')],
      );
      for (const delta of [-1, 1]) {
        const btn = widgetsSystem.uiNode('button', delta < 0 ? '−' : '+', '', {
          'data-lobby-bot-step': team,
          'data-bot-delta': delta,
          'data-controller-key': `lobby-bots:${team}:${delta < 0 ? 'down' : 'up'}`,
        });
        btn.disabled =
          delta < 0 ? count <= 0 : count >= (team === 'ffa' ? MAX_MATCH_BOTS : MAX_BOTS_PER_TEAM);
        btn.addEventListener('click', () => adjustLobbyBotDraft(team, delta));
        if (delta > 0) n.append(widgetsSystem.uiNode('b', count));
        n.append(btn);
      }
      return n;
    };
    const joinControl = (team) => {
      if (!teamBased || spec.cooperative || mode === 'infection') return null;
      const mine = sessionSystem.myTeam === team,
        btn = widgetsSystem.uiNode(
          'button',
          mine ? 'YOUR TEAM' : 'JOIN',
          'lobby-team-join' + (mine ? ' active' : ''),
          {
            'data-lobby-team-choice': team,
            'data-controller-key': `lobby-team:${team}`,
          },
        );
      btn.disabled = mine || connectionSystem.socket?.readyState !== WebSocket.OPEN;
      btn.addEventListener('click', () => {
        if (connectionSystem.socket?.readyState === WebSocket.OPEN)
          connectionSystem.send({
            t: 'team',
            team,
          });
      });
      return btn;
    };
    const sorted = (list) =>
      [...list].sort(
        (a, b) =>
          Number(b.self) - Number(a.self) ||
          Number(a.bot) - Number(b.bot) ||
          (a.id === identitySystem.clientId ? -1 : b.id === identitySystem.clientId ? 1 : 0) ||
          a.name.localeCompare(b.name),
      );
    const column = (label, list, team, count, allowJoin = false) =>
      widgetsSystem.uiNode('div', '', 'lobby-team-column ' + (team === 'ffa' ? 'ffa' : teamKey(team)), {}, [
        widgetsSystem.uiNode('div', '', 'lobby-team-title', {}, [
          widgetsSystem.uiNode(
            'div',
            '',
            'lobby-team-label',
            {},
            widgetsSystem.uiCopy(
              label,
              `${list.filter((p) => !p.bot).length} PLAYERS · ${list.filter((p) => p.bot).length} BOTS`,
            ),
          ),
          widgetsSystem.uiNode('div', '', 'lobby-team-title-actions', {}, [
            allowJoin ? joinControl(team) : null,
            botControl(team, count),
          ]),
        ]),
        widgetsSystem.uiNode(
          'div',
          '',
          'lobby-team-players',
          {},
          list.some(p=>!p.bot)
            ? sorted(list.filter(p=>!p.bot)).map(playerRow)
            : [widgetsSystem.uiNode('div', 'Open slot', 'lobby-empty-team')],
        ),
      ]);
    widgetsSystem.lobbyRoster.className =
      'lobby-roster' + (!teamBased || spec.cooperative || mode === 'infection' ? ' ffa' : '');
    if (spec.cooperative)
      widgetsSystem.lobbyRoster.replaceChildren(
        column(
          'SURVIVORS',
          rows.filter((p) => !p.bot),
          'ffa',
          0,
        ),
      );
    else if (!teamBased || mode === 'infection')
      widgetsSystem.lobbyRoster.replaceChildren(
        column(
          mode === 'infection' ? 'SURVIVORS' : spec.name.toUpperCase(),
          rows,
          'ffa',
          Math.max(0, Math.min(MAX_MATCH_BOTS, Math.floor(Number(draft.ffaBots) || 0))),
        ),
      );
    else
      widgetsSystem.lobbyRoster.replaceChildren(
        ...['blue', 'red'].map((team) =>
          column(
            teamLabel(team),
            rows.filter((p) => p.team === team),
            team,
            Math.max(
              0,
              Math.min(
                MAX_BOTS_PER_TEAM,
                Math.floor(Number(team === 'red' ? draft.redBots : draft.blueBots) || 0),
              ),
            ),
            true,
          ),
        ),
      );
  }
  function lobbyBotTotal(value = matchSystem.botConfig) {
    return Math.max(0, Math.min(MAX_MATCH_BOTS, (value.blueBots || 0) + (value.redBots || 0)));
  }
  function lobbyMinimapModeFromState(state = matchSystem.matchState) {
    return state.minimapDirectional ? 'directional' : state.minimapRevealAll ? 'all' : 'standard';
  }
  function committedLobbyMatchDraft() {
    const mode = rulesSystem.currentGameMode(),
      spec = gameModeSpec(mode),
      total = lobbyBotTotal();
    return {
      mode,
      mod: rulesSystem.worldSettings.mod,
      blueBots: Math.max(0, Number(matchSystem.botConfig.blueBots) || 0),
      redBots: Math.max(0, Number(matchSystem.botConfig.redBots) || 0),
      ffaBots: total,
      difficulty: matchSystem.botConfig.difficulty || 'normal',
      scoreLimit: Number(matchSystem.matchState.scoreLimit || spec.scoreLimit) || spec.scoreLimit,
      timeLimit: Math.max(2, Math.round((matchSystem.matchState.timeLimitMs || spec.timeLimitMs) / 60000)),
      minimap: lobbyMinimapModeFromState(matchSystem.matchState),
    };
  }
  function sameLobbyMatchDraft(a, b) {
    if (!a || !b) return false;
    return (
      a.mode === b.mode &&
      a.mod === b.mod &&
      Number(a.blueBots) === Number(b.blueBots) &&
      Number(a.redBots) === Number(b.redBots) &&
      Number(a.ffaBots) === Number(b.ffaBots) &&
      a.difficulty === b.difficulty &&
      Number(a.scoreLimit) === Number(b.scoreLimit) &&
      Number(a.timeLimit) === Number(b.timeLimit) &&
      a.minimap === b.minimap
    );
  }
  function refreshLobbyDraftOwnership() {
    // Session-state ownership stays independent from Create-a-Class rendering.
    const committedMatch = committedLobbyMatchDraft();
    if (!lobbySystem.lobbyMatchDraft || !sessionSystem.isMatchAdmin) {
      if(!sessionSystem.isMatchAdmin)setupPending.clear();
      lobbySystem.beforeMoon = '';
      lobbySystem.lobbyMatchDirty = false;
      lobbySystem.lobbyMapDirty = false;
    }
    if (!lobbySystem.lobbyMatchDraft || !lobbySystem.lobbyMatchDirty)
      lobbySystem.lobbyMatchDraft = {
        ...committedMatch,
      };
    const committedMap = normalizeMapId(mapsSystem.currentMapId);
    if (!lobbySystem.lobbyMapDraft || !lobbySystem.lobbyMapDirty) lobbySystem.lobbyMapDraft = committedMap;
    const committedLoadout = loadoutSystem.normalizeLoadoutChoice(loadoutSystem.selectedLoadout());
    if (!lobbySystem.lobbyClassDrafts) {
      lobbySystem.lobbyClassDrafts = normalizeLoadoutClasses(gearSystem.loadoutClasses, committedLoadout);
      lobbySystem.lobbyStartingClassId = normalizeLoadoutClassId(gearSystem.activeClassId);
      loadoutSystem.loadoutEditClass.lobby = normalizeLoadoutClassId(gearSystem.activeClassId);
      lobbySystem.lobbyLoadoutDraft = loadoutSystem.classLoadout(
        lobbySystem.lobbyClassDrafts,
        loadoutSystem.loadoutEditClass.lobby,
      );
    } else if (!lobbySystem.lobbyLoadoutDirty) {
      lobbySystem.lobbyClassDrafts = normalizeLoadoutClasses(gearSystem.loadoutClasses, committedLoadout);
      lobbySystem.lobbyStartingClassId = normalizeLoadoutClassId(gearSystem.activeClassId);
      loadoutSystem.loadoutEditClass.lobby = normalizeLoadoutClassId(
        loadoutSystem.loadoutEditClass.lobby || gearSystem.activeClassId,
      );
      lobbySystem.lobbyLoadoutDraft = loadoutSystem.classLoadout(
        lobbySystem.lobbyClassDrafts,
        loadoutSystem.loadoutEditClass.lobby,
      );
    }
    if (!lobbySystem.lobbyKillstreakDraft)
      lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
  }
  function stableKillstreakDraft(value = lobbySystem.lobbyKillstreakDraft ?? gearSystem.killstreakSelection) {
    const out = Array(KILLSTREAK_SELECTION_COUNT).fill(''),
      seen = new Set(),
      source = Array.isArray(value) ? value : [];
    for (let i = 0; i < KILLSTREAK_SELECTION_COUNT; i++) {
      const id = normalizeKillstreak(source[i]);
      if (!id || seen.has(id)) continue;
      out[i] = id;
      seen.add(id);
    }
    return out;
  }
  function renderLobbyKillstreakSetup() {
    const choices = controlsSystem.$('lobbyKillstreakChoices'),
      equipped = controlsSystem.$('lobbyKillstreakEquipped'),
      count = controlsSystem.$('lobbyKillstreakCount');
    if (!choices || !equipped || !count) return;
    const draft = stableKillstreakDraft(),
      selected = new Set(draft.filter(Boolean)),
      equippedCount = selected.size;
    count.textContent = `${equippedCount} / ${KILLSTREAK_SELECTION_COUNT} EQUIPPED`;
    count.classList.toggle('incomplete', equippedCount !== KILLSTREAK_SELECTION_COUNT);
    equipped.replaceChildren();
    for (let i = 0; i < KILLSTREAK_SELECTION_COUNT; i++) {
      const kind = draft[i],
        slot = widgetsSystem.tree.createElement('div');
      slot.className = `killstreak-equipped-slot${kind ? '' : ' empty'}`;
      slot.dataset.slot = String(i + 1);
      if (kind) {
        const spec = KILLSTREAK_SPECS[kind];
        slot.append(
          widgetsSystem.uiNode('span', spec.kills, 'kill-count'),
          widgetsSystem.uiNode(
            'div',
            '',
            '',
            {},
            widgetsSystem.uiCopy(spec.name, `SLOT ${i + 1} · KILL STREAK`),
          ),
        );
      } else
        slot.append(
          widgetsSystem.uiNode('span', '—', 'kill-count'),
          widgetsSystem.uiNode('div', '', '', {}, widgetsSystem.uiCopy('OPEN SLOT', `SLOT ${i + 1}`)),
        );
      equipped.append(slot);
    }
    choices.replaceChildren();
    for (const kind of KILLSTREAK_ORDER) {
      const spec = KILLSTREAK_SPECS[kind],
        active = selected.has(kind),
        button = widgetsSystem.tree.createElement('button');
      button.type = 'button';
      button.className = `killstreak-choice${active ? ' selected' : ''}`;
      button.dataset.killstreakChoice = kind;
      button.dataset.controllerKey = `killstreak-choice:${kind}`;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('syncing', lobbySystem.lobbyKillstreakSyncPending);
      button.setAttribute('aria-disabled', String(lobbySystem.lobbyKillstreakSyncPending));
      button.append(
        widgetsSystem.uiNode(
          'span',
          `${spec.kills} KILLS · ${active ? 'EQUIPPED' : 'SELECT'}`,
          'killstreak-choice-top',
        ),
        ...widgetsSystem.uiCopy(spec.name, spec.description || ''),
      );
      button.addEventListener('click', () => toggleLobbyKillstreakChoice(kind));
      choices.append(button);
    }
  }
  function toggleLobbyKillstreakChoice(kind) {
    if (!lifecycleSystem.shell.inLobby || !matchAllowsLobbyEdits(matchSystem.matchState)) {
      feedbackSystem.showToast('KILLSTREAKS LOCKED DURING MATCH');
      return false;
    }
    if (lobbySystem.lobbyKillstreakSyncPending) {
      feedbackSystem.showToast('SAVING KILLSTREAKS', {
        key: 'killstreak-saving',
      });
      return false;
    }
    const id = normalizeKillstreak(kind);
    if (!id) return false;
    const draft = stableKillstreakDraft(),
      selectedIndex = draft.indexOf(id);
    if (selectedIndex >= 0) {
      draft[selectedIndex] = '';
      lobbySystem.lobbyKillstreakDraft = draft;
      renderLobbyKillstreakSetup();
      return true;
    }
    const openIndex = draft.findIndex((item) => !item);
    if (openIndex < 0) {
      feedbackSystem.showToast(`${KILLSTREAK_SELECTION_COUNT} KILLSTREAKS EQUIPPED · REMOVE ONE FIRST`, {
        key: 'killstreak-limit',
      });
      return false;
    }
    draft[openIndex] = id;
    lobbySystem.lobbyKillstreakDraft = draft;
    renderLobbyKillstreakSetup();
    if (draft.every(Boolean)) commitLobbyKillstreakSelection();
    return true;
  }
  function commitLobbyKillstreakSelection() {
    const next = normalizeKillstreakSelection(lobbySystem.lobbyKillstreakDraft, {
      fill: false,
    });
    if (next.length !== KILLSTREAK_SELECTION_COUNT || !matchAllowsLobbyEdits(matchSystem.matchState))
      return false;
    gearSystem.killstreakSelection = normalizeKillstreakSelection(next);
    loadoutSystem.rememberKillstreakSelection(gearSystem.killstreakSelection);
    lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
    lobbySystem.lobbyKillstreakSyncPending = true;
    const rev = ++lobbySystem.lobbyKillstreakRevision;
    connectionSystem.send({
      t: 'killstreakLoadout',
      rev,
      selection: gearSystem.killstreakSelection,
    });
    renderLobbyKillstreakSetup();
    setLobbyActionState();
    hudSystem.invalidate();
    return true;
  }
  function applyKillstreakLoadoutAck(message = {}) {
    const rev = Math.max(0, Math.floor(Number(message.rev) || 0));
    if (rev && rev < lobbySystem.lobbyKillstreakRevision) return;
    if (rev && rev < lobbySystem.lobbyKillstreakAckRevision) return;
    lobbySystem.lobbyKillstreakAckRevision = Math.max(lobbySystem.lobbyKillstreakAckRevision, rev);
    lobbySystem.lobbyKillstreakSyncPending = false;
    if (Array.isArray(message.selection)) {
      gearSystem.killstreakSelection = normalizeKillstreakSelection(message.selection);
      loadoutSystem.rememberKillstreakSelection(gearSystem.killstreakSelection);
    }
    lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
    renderLobbyKillstreakSetup();
    setLobbyActionState();
    hudSystem.invalidate();
    if (message.accepted === false)
      feedbackSystem.showToast(
        message.reason === 'locked' ? 'KILLSTREAKS LOCKED DURING MATCH' : 'KILLSTREAK SELECTION REJECTED',
      );
  }
  function restoreAdminTuningNode(nodeId, anchorId) {
    const node = controlsSystem.$(nodeId),
      anchor = controlsSystem.$(anchorId);
    if (node && anchor && node.previousElementSibling !== anchor) anchor.after(node);
  }
  function syncLobbyHostControlPlacement() {
    const dock = !!lifecycleSystem.shell.inLobby && !!sessionSystem.isMatchAdmin,
      gameplay = controlsSystem.$('adminGameplay'),
      weapons = controlsSystem.$('adminAdvanced');
    controlsSystem.$('lobbyCheatsTab')?.classList.toggle('hide', !dock);
    if (dock) {
      if (!lobbyHostControlsDocked) {
        controlsSystem.$('lobbyGameplayHostMount')?.append(gameplay);
        controlsSystem.$('lobbyWeaponsHostMount')?.append(weapons);
        gameplay?.classList.remove('hide');
        weapons?.classList.remove('hide');
        adminSystem.populateAdminGameplay(rulesSystem.worldSettings);
        adminSystem.populateAdminWeapons(rulesSystem.worldSettings);
        adminSystem.syncAdminWeaponEditor(adminSystem.currentAdminWeaponSelection());
        lobbyHostControlsDocked = true;
      }
      controlsSystem.$('adminBotsCard')?.classList.add('hide');
    } else if (lobbyHostControlsDocked) {
      restoreAdminTuningNode('adminGameplay', 'adminGameplayHome');
      restoreAdminTuningNode('adminAdvanced', 'adminAdvancedHome');
      lobbyHostControlsDocked = false;
      const liveBots = controlsSystem.$('adminBotsCard');
      liveBots?.classList.toggle(
        'hide',
        adminSystem.adminRosterOnly ||
          !sessionSystem.isMatchAdmin ||
          !lifecycleSystem.shell.inMatch ||
          !!rulesSystem.currentModeSpec().cooperative,
      );
      if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN)
        adminSystem.switchAdminTab(adminSystem.activeAdminTab);
    }
    if (
      !dock &&
      widgetsSystem.tree.querySelector('[data-lobby-side-tab="cheats"]')?.classList.contains('active')
    )
      switchLobbySide('players');
  }
  function lobbyDisplayMode() {
    return sessionSystem.isMatchAdmin
      ? lobbySystem.lobbyMatchDraft?.mode || rulesSystem.currentGameMode()
      : rulesSystem.currentGameMode();
  }
  function setLobbyActionState() {
    if (!lifecycleSystem.shell.inLobby) return;
    const status = controlsSystem.$('lobbyStatus');
    if (status)
      status.textContent =
        lobbySystem.lobbyLoadoutDirty || lobbySystem.lobbyKillstreakSyncPending || setupPending.size ? 'SYNCING' : '';
  }
  function collectLobbyStartSetup() {
    refreshLobbyDraftOwnership();
    const draft = {
        ...(lobbySystem.lobbyMatchDraft || committedLobbyMatchDraft()),
      },
      spec = gameModeSpec(draft.mode);
    let blue = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(draft.blueBots) || 0))),
      red = Math.max(0, Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(draft.redBots) || 0)));
    if (!spec.teamBased || draft.mode === 'infection') {
      const total = Math.max(0, Math.min(MAX_MATCH_BOTS, Math.floor(Number(draft.ffaBots) || 0)));
      blue = Math.ceil(total / 2);
      red = Math.floor(total / 2);
    }
    if (spec.cooperative) {
      blue = 0;
      red = 0;
    }
    if (blue + red > MAX_MATCH_BOTS) return null;
    const tuning = rulesSystem.worldSettings,
      gameplay = {
        movement: tuning.movement,
        combat: tuning.combat,
      },
      weapons = {
        weapons: tuning.weapons,
      },
      scoreLimit = Math.max(5, Math.min(100, Math.round(Number(draft.scoreLimit) || spec.scoreLimit))),
      timeLimit = Math.max(
        2,
        Math.min(30, Math.round(Number(draft.timeLimit) || Math.max(2, spec.timeLimitMs / 60000))),
      );
    return {
      mode: normalizeGameMode(draft.mode),
      mapId: normalizeMapId(lobbySystem.lobbyMapDraft || mapsSystem.currentMapId),
      customMapDefinition:
        normalizeMapId(lobbySystem.lobbyMapDraft || mapsSystem.currentMapId) === 'custom-map'
          ? mapsSystem.customMapDefinition
          : undefined,
      rules: {
        scoreLimit,
        timeLimitMs: spec.scoreType === 'none' || spec.cooperative ? 0 : timeLimit * 60000,
      },
      bots: {
        blueBots: blue,
        redBots: red,
        difficulty: String(draft.difficulty || 'normal'),
      },
      minimap: {
        revealAll: draft.minimap !== 'standard',
        directional: draft.minimap === 'directional',
      },
      settings: normalizeWorldSettings({
        ...rulesSystem.worldSettings,
        mod: draft.mode === 'moon' ? 'moon' : 'normal',
        movement: gameplay.movement,
        combat: gameplay.combat,
        weapons: weapons.weapons,
      }),
      loadout: loadoutSystem.classLoadout(
        lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
        loadoutSystem.currentLobbyStartingClassId(),
      ),
      loadoutClasses: normalizeLoadoutClasses(
        lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
        loadoutSystem.selectedLoadout(),
      ),
      classId: loadoutSystem.currentLobbyStartingClassId(),
      killstreakSelection: normalizeKillstreakSelection(gearSystem.killstreakSelection),
    };
  }
  function renderLobbySetupControls() {
    if (!lifecycleSystem.shell.inLobby) return;
    refreshLobbyDraftOwnership();
    const host = !!sessionSystem.isMatchAdmin,
      draft = lobbySystem.lobbyMatchDraft || committedLobbyMatchDraft(),
      draftSpec = gameModeSpec(draft.mode),
      draftLoadout =
        lobbySystem.lobbyLoadoutDraft ||
        loadoutSystem.normalizeLoadoutChoice(loadoutSystem.selectedLoadout());
    loadoutSystem.renderLoadoutClassStrip('lobby');
    loadoutSystem.renderAttachmentEditors('lobby', draftLoadout);
    renderLobbyKillstreakSetup();
    for (const btn of widgetsSystem.lobbyPrimaryButtons)
      btn.classList.toggle('active', btn.dataset.lobbyPrimaryChoice === draftLoadout.primaryWeapon);
    for (const btn of widgetsSystem.lobbySecondaryButtons)
      btn.classList.toggle('active', btn.dataset.lobbySecondaryChoice === draftLoadout.secondaryWeapon);
    for (const btn of widgetsSystem.lobbyTacticalButtons)
      btn.classList.toggle('active', btn.dataset.lobbyTacticalChoice === draftLoadout.tactical);
    for (const btn of widgetsSystem.lobbyLethalButtons)
      btn.classList.toggle('active', btn.dataset.lobbyLethalChoice === draftLoadout.lethal);
    for (const btn of widgetsSystem.lobbyModeButtons)
      btn.classList.toggle('active', btn.dataset.lobbyModeChoice === draft.mode);
    const mapChoice = host ? lobbySystem.lobbyMapDraft || mapsSystem.currentMapId : mapsSystem.currentMapId;
    for (const btn of widgetsSystem.lobbyMapButtons) {
      btn.classList.toggle('active', btn.dataset.lobbyMapChoice === mapChoice);
      btn.disabled = !host || !matchAllowsLobbyEdits(matchSystem.matchState);
    }
    const customLoad = controlsSystem.$('lobbyLoadCustomMapBtn');
    if (customLoad) customLoad.disabled = !host || !matchAllowsLobbyEdits(matchSystem.matchState);
    librarySystem.renderMapGallery();
    updateCustomMapLobbyUi();
    minimapSystem.renderLobbyMapPreview(mapChoice);
    const coop = !!draftSpec.cooperative;
    const modeInfo = controlsSystem.$('lobbyZombieInfo');
    if (modeInfo)
      modeInfo.textContent =
        draft.mode === 'infection'
          ? 'INFECTION · 5 rounds · 20s safe prep, then survive 3 minutes. One bite breaks your free shield; the next converts you. Everyone resets human next round.'
          : draft.mode === 'moon'
            ? 'MOON DEATHMATCH · Lunar outpost, low gravity and high jumps.'
            : 'ZOMBIE WAVES · Survive together · Bosses evolve every few waves';
    controlsSystem.$('lobbyBotDifficultyWrap')?.classList.toggle('hide', !host || coop);
    controlsSystem
      .$('lobbyZombieInfo')
      ?.classList.toggle('hide', !coop && !['moon', 'infection'].includes(draft.mode));
    if (host) {
      widgetsSystem.lobbyBotDifficulty.value = draft.difficulty;
      widgetsSystem.lobbyBotDifficulty.disabled = !matchAllowsLobbyEdits(matchSystem.matchState);
      widgetsSystem.lobbyMinimapMode.value = draft.minimap;
      widgetsSystem.lobbyMod.value = draft.mod;
      widgetsSystem.lobbyMod.disabled = !matchAllowsLobbyEdits(matchSystem.matchState);
      const sandbox = draftSpec.scoreType === 'none' || coop || draft.mode === 'infection';
      widgetsSystem.lobbyScoreLimit.value = sandbox ? '' : String(draft.scoreLimit);
      widgetsSystem.lobbyTimeLimit.value = sandbox ? '' : String(draft.timeLimit);
      widgetsSystem.lobbyScoreLimit.disabled = sandbox;
      widgetsSystem.lobbyTimeLimit.disabled = sandbox;
      controlsSystem.$('lobbyScoreWrap')?.classList.toggle('disabled-setting', sandbox);
      controlsSystem.$('lobbyTimeWrap')?.classList.toggle('disabled-setting', sandbox);
      controlsSystem.$('lobbyScoreWrap')?.classList.toggle('hide', coop || draft.mode === 'infection');
      controlsSystem.$('lobbyTimeWrap')?.classList.toggle('hide', coop || draft.mode === 'infection');
    }
  }
  function renderLobbyShell() {
    if (!lifecycleSystem.shell.inLobby) return;
    refreshLobbyDraftOwnership();
    syncLobbyHostControlPlacement();
    const host = !!sessionSystem.isMatchAdmin,
      displayMode = lobbyDisplayMode(),
      displaySpec = gameModeSpec(displayMode),
      committedMode = rulesSystem.currentGameMode(),
      committedSpec = gameModeSpec(committedMode),
      total = lobbyBotTotal();
    for (const tab of widgetsSystem.lobbySideTabs)
      if (['loadout', 'killstreaks'].includes(tab.dataset.lobbySideTab))
        tab.classList.toggle('hide', displayMode === 'infection');
    controlsSystem.$('lobbyRoomCode').textContent = sessionSystem.currentRoom || '----';
    controlsSystem.$('lobbyModeBadge').textContent = displaySpec.name;
    controlsSystem.$('lobbyHostSetup').classList.toggle('hide', !host);
    controlsSystem.$('lobbyGuestSetup').classList.toggle('hide', host);
    controlsSystem.$('lobbyCheatsTab')?.classList.toggle('hide', !host);
    const godToggle = controlsSystem.$('lobbyGodModeToggle');
    if (godToggle) {
      godToggle.classList.toggle('active', !!sessionSystem.godMode);
      godToggle.setAttribute('aria-checked', String(!!sessionSystem.godMode));
      godToggle.disabled = !host || connectionSystem.socket?.readyState !== WebSocket.OPEN;
    }
    const startBtn = controlsSystem.$('lobbyStartBtn');
    startBtn.classList.toggle('hide', !host);
    startBtn.disabled = !matchAllowsLobbyEdits(matchSystem.matchState) || setupPending.size > 0;
    const committedRule =
        committedMode === 'infection'
          ? `1 round · ${Math.round(matchSystem.matchState.timeLimitMs / 60000)} min · Infected respawn`
          : committedSpec.cooperative
            ? 'Survive escalating waves'
            : committedSpec.scoreType === 'none'
              ? 'No score / time limit'
              : `First ${matchSystem.matchState.scoreLimit || committedSpec.scoreLimit} · ${Math.max(2, Math.round((matchSystem.matchState.timeLimitMs || committedSpec.timeLimitMs) / 60000))} min`,
      committedMinimap = `Minimap: ${lobbyMinimapModeFromState() === 'directional' ? 'Directional' : lobbyMinimapModeFromState() === 'all' ? 'Always On' : 'Standard'}`,
      committedMap = mapsSystem.displayMapSpec(mapsSystem.currentMapId).name;
    controlsSystem.$('lobbyGuestMode').textContent = `${committedSpec.name} · ${committedMap}`;
    controlsSystem.$('lobbyGuestBots').textContent = committedSpec.cooperative
      ? 'Melee zombies · Return next wave'
      : `${total} bot${total === 1 ? '' : 's'} · ${(matchSystem.botConfig.difficulty || 'normal').replace(/^./, (c) => c.toUpperCase())}`;
    controlsSystem.$('lobbyGuestRules').textContent =
      `${committedRule} · ${committedMinimap}${matchSystem.matchCustom ? ' · Custom rules' : ''}`;
  }
  function syncLobby({ setup = true, roster = true } = {}) {
    if (!lifecycleSystem.shell.inLobby) return;
    renderLobbyShell();
    if (setup) {
      try {
        renderLobbySetupControls();
      } catch (error) {
        console.error('Loadout/setup UI render failed without interrupting lobby session state.', error);
      }
    }
    setLobbyActionState();
    if (roster) renderLobbyRoster(lobbyDisplayMode());
  }
  function showLobby() {
    connectionSystem.movementWatch.reset();
    const leave = controlsSystem.$('leaveBtn');
    if (leave) {
      leave.disabled = false;
      const label = leave.querySelector('span');
      if (label) label.textContent = 'Leave Match';
    }
    lifecycleSystem.shell.enterLobby();
    refreshLobbyDraftOwnership();
    syncLobby();
    connectionSystem.finishInitialConnectionAttempt();
    const url = new URL(location.href);
    url.searchParams.set('room', sessionSystem.currentRoom);
    history.replaceState(null, '', url);
  }
  function updateLobbyMatchDraftFromControls() {
    if (!sessionSystem.isMatchAdmin || !matchAllowsLobbyEdits(matchSystem.matchState)) return;
    if (!lobbySystem.lobbyMatchDraft) lobbySystem.lobbyMatchDraft = committedLobbyMatchDraft();
    const spec = gameModeSpec(lobbySystem.lobbyMatchDraft.mode),
      blue = Math.max(
        0,
        Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(lobbySystem.lobbyMatchDraft.blueBots) || 0)),
      ),
      red = Math.max(
        0,
        Math.min(MAX_BOTS_PER_TEAM, Math.floor(Number(lobbySystem.lobbyMatchDraft.redBots) || 0)),
      ),
      ffaBots = Math.max(
        0,
        Math.min(MAX_MATCH_BOTS, Math.floor(Number(lobbySystem.lobbyMatchDraft.ffaBots) || 0)),
      );
    lobbySystem.lobbyMatchDraft = {
      ...lobbySystem.lobbyMatchDraft,
      mod: lobbySystem.lobbyMatchDraft.mode === 'moon' ? 'moon' : 'normal',
      blueBots: blue,
      redBots: red,
      ffaBots,
      difficulty: widgetsSystem.lobbyBotDifficulty.value,
      scoreLimit:
        spec.scoreType === 'none'
          ? lobbySystem.lobbyMatchDraft.scoreLimit
          : Math.max(
              5,
              Math.min(100, Math.round(Number(widgetsSystem.lobbyScoreLimit.value) || spec.scoreLimit)),
            ),
      timeLimit:
        spec.scoreType === 'none'
          ? lobbySystem.lobbyMatchDraft.timeLimit
          : Math.max(
              2,
              Math.min(
                30,
                Math.round(Number(widgetsSystem.lobbyTimeLimit.value) || spec.timeLimitMs / 60000),
              ),
            ),
      minimap: ['standard', 'all', 'directional'].includes(widgetsSystem.lobbyMinimapMode.value)
        ? widgetsSystem.lobbyMinimapMode.value
        : 'standard',
    };
    lobbySystem.lobbyMatchDirty = !sameLobbyMatchDraft(
      lobbySystem.lobbyMatchDraft,
      committedLobbyMatchDraft(),
    );
    renderLobbyShell();
    renderLobbySetupControls();
    renderLobbyRoster(lobbyDisplayMode());
    setLobbyActionState();
    publishLobbySetup(['blueBots','redBots','difficulty','scoreLimit','timeLimitMs','minimapRevealAll','minimapDirectional']);
  }
  function setLobbyRuleDraft(key,value) {
    if (!sessionSystem.isMatchAdmin || !matchAllowsLobbyEdits(matchSystem.matchState)) return;
    refreshLobbyDraftOwnership();
    const draft=lobbySystem.lobbyMatchDraft, spec=gameModeSpec(draft.mode),
      limited=spec.scoreType==='team'||spec.scoreType==='player';
    if(key==='difficulty' && ['easy','normal','hard','elite'].includes(value)) {}
    else if(key==='minimap' && draft.mode!=='infection' && ['standard','all','directional'].includes(value)) {}
    else if(key==='scoreLimit' && limited) value=Math.max(5,Math.min(100,Math.round(Number(value)||spec.scoreLimit)));
    else if(key==='timeLimit' && limited) value=Math.max(2,Math.min(30,Math.round(Number(value)||spec.timeLimitMs/60000)));
    else return;
    lobbySystem.lobbyMatchDraft={...draft,[key]:value};
    lobbySystem.lobbyMatchDirty=!sameLobbyMatchDraft(lobbySystem.lobbyMatchDraft,committedLobbyMatchDraft());
    syncLobby();
    publishLobbySetup(key==='minimap'?['minimapRevealAll','minimapDirectional']:key==='timeLimit'?['timeLimitMs']:[key]);
  }
  function setLobbyModeDraft(mode, preset = null) {
    if (!sessionSystem.isMatchAdmin || !matchAllowsLobbyEdits(matchSystem.matchState)) return;
    refreshLobbyDraftOwnership();
    const prior = lobbySystem.lobbyMatchDraft;
    const next = normalizeGameMode(mode);
    if (next === 'moon' && prior.mode !== 'moon') {
      lobbySystem.beforeMoon = lobbySystem.lobbyMapDraft;
      lobbySystem.lobbyMapDraft = 'moon';
    } else if (next !== 'moon' && lobbySystem.lobbyMapDraft === 'moon') {
      const saved = lobbySystem.beforeMoon;
      lobbySystem.lobbyMapDraft =
        saved && saved !== 'moon' && (saved !== 'custom-map' || mapsSystem.customMapLoaded)
          ? saved
          : DEFAULT_MAP_ID;
      lobbySystem.beforeMoon = '';
    }
    lobbySystem.lobbyMapDirty =
      lobbySystem.lobbyMapDraft !== normalizeMapId(mapsSystem.currentMapId) ||
      (lobbySystem.lobbyMapDraft === 'custom-map' &&
        mapsSystem.customMapFingerprintValue !== mapsSystem.activeCustomMapFingerprint);
    const previous=gameModeSpec(prior.mode), upcoming=gameModeSpec(next),
      wasGrouped=previous.teamBased&&!previous.cooperative&&prior.mode!=='infection',
      willGroup=upcoming.teamBased&&!upcoming.cooperative&&next!=='infection',
      total=wasGrouped?prior.blueBots+prior.redBots:prior.ffaBots,
      counts=wasGrouped&&!willGroup?{ffaBots:total}:!wasGrouped&&willGroup
        ?{blueBots:Math.ceil(total/2),redBots:Math.floor(total/2)}:{};
    lobbySystem.lobbyMatchDraft = {
      ...prior,
      ...counts,
      ...preset,
      mode: next,
      mod: next === 'moon' ? 'moon' : 'normal',
    };
    lobbySystem.lobbyMatchDirty = !sameLobbyMatchDraft(
      lobbySystem.lobbyMatchDraft,
      committedLobbyMatchDraft(),
    );
    infectionSystem.infectionStartProblem = '';
    syncLobby();
    publishLobbySetup(['mode','mapId','customMapDefinition','blueBots','redBots','scoreLimit','timeLimitMs','minimapRevealAll','minimapDirectional']);
  }
  function updateCustomMapLobbyUi() {
    const status = controlsSystem.$('lobbyCustomMapStatus');
    if (status)
      status.textContent = librarySystem.selectedLibraryMap
        ? `${librarySystem.selectedLibraryMap.name} · revision ${librarySystem.selectedLibraryMap.revision || 'draft'}`
        : 'Create, save and publish maps in your Breach library.';
  }
  function setLobbyMapDraft(mapId) {
    if (lobbyDisplayMode() === 'moon' && mapId !== 'moon') {
      feedbackSystem.showToast('MOON DEATHMATCH USES THE LUNAR OUTPOST');
      return;
    }
    if (!sessionSystem.isMatchAdmin || !matchAllowsLobbyEdits(matchSystem.matchState)) return;
    const next = normalizeMapId(mapId);
    if (next === 'custom-map' && !mapsSystem.customMapLoaded) {
      feedbackSystem.showToast('CHOOSE A SAVED MAP FROM MY MAPS');
      return;
    }
    lobbySystem.lobbyMapDraft = next;
    lobbySystem.lobbyMapDirty =
      lobbySystem.lobbyMapDraft !== normalizeMapId(mapsSystem.currentMapId) ||
      (next === 'custom-map' &&
        mapsSystem.customMapFingerprintValue !== mapsSystem.activeCustomMapFingerprint);
    renderLobbySetupControls();
    setLobbyActionState();
    publishLobbySetup(['mapId','customMapDefinition']);
  }
  function setLobbyLoadoutDraft(next = {}) {
    if (!lobbySystem.lobbyClassDrafts)
      lobbySystem.lobbyClassDrafts = normalizeLoadoutClasses(
        gearSystem.loadoutClasses,
        loadoutSystem.selectedLoadout(),
      );
    if (!lobbySystem.lobbyLoadoutDraft)
      lobbySystem.lobbyLoadoutDraft = loadoutSystem.classLoadout(
        lobbySystem.lobbyClassDrafts,
        loadoutSystem.loadoutEditClass.lobby || gearSystem.activeClassId,
      );
    lobbySystem.lobbyLoadoutDraft = loadoutSystem.normalizeLoadoutChoice({
      ...lobbySystem.lobbyLoadoutDraft,
      ...next,
    });
    lobbySystem.lobbyClassDrafts = loadoutSystem.writeClassLoadout(
      lobbySystem.lobbyClassDrafts,
      loadoutSystem.loadoutEditClass.lobby,
      lobbySystem.lobbyLoadoutDraft,
    );
    loadoutSystem.markLobbyLoadoutDirty();
    renderLobbySetupControls();
    setLobbyActionState();
    loadoutSystem.syncLobbyClassesToServer();
  }
  function syncPauseContext() {
    controlsSystem
      .$('pauseLoadoutBtn')
      ?.classList.toggle('hide', rulesSystem.currentGameMode() === 'infection');
    if (lifecycleSystem.shell.inMatch) syncLobbyHostControlPlacement();
    const spec = rulesSystem.currentModeSpec(),
      badge = controlsSystem.$('pauseTeamBadge');
    if (badge) {
      badge.textContent =
        rulesSystem.currentGameMode() === 'infection'
          ? infectionSystem.localInfected
            ? 'INFECTED'
            : 'SURVIVOR'
          : spec.cooperative
            ? 'SURVIVOR'
            : spec.teamBased
              ? teamLabel(sessionSystem.myTeam)
              : spec.short;
      const color = relationshipColor(RELATIONSHIP.SELF);
      badge.style.color = color;
      badge.style.borderColor = `${color}88`;
      badge.style.background = `${color}22`;
    }
    if (controlsSystem.$('pauseRoom'))
      controlsSystem.$('pauseRoom').textContent =
        `${mapsSystem.displayMapSpec(mapsSystem.currentMapId).short} · ${spec.short}${rulesSystem.worldSettings.mod === 'normal' ? '' : ' · ' + gameModSpec(rulesSystem.worldSettings.mod).name.toUpperCase()}`;
    if (controlsSystem.$('pauseLoadout'))
      controlsSystem.$('pauseLoadout').textContent = loadoutClassById(
        gearSystem.loadoutClasses,
        gearSystem.pendingClassId || gearSystem.activeClassId,
      ).name;
    const adminBtn = controlsSystem.$('adminBtn');
    if (adminBtn) adminBtn.classList.toggle('hide', !sessionSystem.isMatchAdmin);
    const leave = controlsSystem.$('leaveBtn');
    if (leave) {
      leave.disabled = false;
      const label = leave.querySelector('span');
      if (label) label.textContent = 'Leave Match';
    }
    const teamBtn = controlsSystem.$('teamSwitchBtn');
    if (teamBtn)
      teamBtn.classList.toggle(
        'hide',
        !spec.teamBased || !!spec.cooperative || rulesSystem.currentGameMode() === 'infection',
      );
    const teamText = controlsSystem.$('teamSwitchText');
    if (teamText)
      teamText.textContent = sessionSystem.pendingTeam
        ? `SWITCHING TO ${teamLabel(sessionSystem.pendingTeam)} ON RESPAWN`
        : 'SWITCH TEAM';
  }
  function switchLobbySide(name = 'players') {
    let next = ['players', 'match', 'map', 'loadout', 'killstreaks', 'cheats'].includes(name)
        ? name
        : 'players',
      current = widgetsSystem.tree.querySelector('[data-lobby-side-tab].active')?.dataset.lobbySideTab || '';
    if (
      current === 'killstreaks' &&
      next !== 'killstreaks' &&
      normalizeKillstreakSelection(lobbySystem.lobbyKillstreakDraft, {
        fill: false,
      }).length !== KILLSTREAK_SELECTION_COUNT
    ) {
      lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
      renderLobbyKillstreakSetup();
    }
    if (lobbyDisplayMode() === 'infection' && next === 'killstreaks') next = 'players';
    if (next !== 'loadout') controlsSystem.$('lobbyScreen')?.classList.remove('loadout-focused');
    if (next === 'cheats' && !sessionSystem.isMatchAdmin) next = 'players';
    widgetsSystem.lobbyScreen.dataset.page = next;
    for (const tab of widgetsSystem.lobbySideTabs) {
      const active = tab.dataset.lobbySideTab === next;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    }
    for (const view of widgetsSystem.lobbySideViews) {
      const active = view.dataset.lobbySideView === next;
      view.classList.toggle('active', active);
      view.hidden = !active;
      view.inert = !active;
    }
    if (next === 'map') {
      requestAnimationFrame(() => minimapSystem.renderLobbyMapPreview());
    }
    if (next === 'loadout') {
      loadoutSystem.setLoadoutWorkspaceMode('lobby', 'classes', {
        ensurePreview: false,
      });
      loadoutSystem.renderAttachmentEditors(
        'lobby',
        lobbySystem.lobbyLoadoutDraft ||
          loadoutSystem.normalizeLoadoutChoice(loadoutSystem.selectedLoadout()),
      );
    }
    if (next === 'killstreaks') {
      lobbySystem.lobbyKillstreakDraft = [...gearSystem.killstreakSelection];
      renderLobbyKillstreakSetup();
    }
  }
  function switchSubTabs(tabSelector, pageSelector, tabAttr, pageAttr, name) {
    const tabs = [...widgetsSystem.tree.querySelectorAll(tabSelector)],
      pages = [...widgetsSystem.tree.querySelectorAll(pageSelector)];
    if (!tabs.length || !pages.length) return;
    const next = tabs.some((t) => t.getAttribute(tabAttr) === name) ? name : tabs[0].getAttribute(tabAttr);
    for (const tab of tabs) {
      const active = tab.getAttribute(tabAttr) === next;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    for (const page of pages) {
      const active = page.getAttribute(pageAttr) === next;
      page.classList.toggle('active', active);
      page.hidden = !active;
      page.inert = !active;
    }
  }
  function bindSubTabs(tabSelector, pageSelector, tabAttr, pageAttr, initial) {
    const tabs = [...widgetsSystem.tree.querySelectorAll(tabSelector)];
    for (const tab of tabs) {
      tab.addEventListener('click', () =>
        switchSubTabs(tabSelector, pageSelector, tabAttr, pageAttr, tab.getAttribute(tabAttr)),
      );
      tab.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const available = tabs.filter((item) => !item.hidden && !item.classList.contains('hide'));
        if (!available.length) return;
        e.preventDefault();
        const cur = Math.max(0, available.indexOf(tab)),
          next =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? available.length - 1
                : (cur + (e.key === 'ArrowRight' ? 1 : -1) + available.length) % available.length;
        available[next].focus();
        switchSubTabs(tabSelector, pageSelector, tabAttr, pageAttr, available[next].getAttribute(tabAttr));
      });
    }
    switchSubTabs(tabSelector, pageSelector, tabAttr, pageAttr, initial);
  }
  function prepareLobby() {
    lobbySystem.lobbyStartingClassId = gearSystem.activeClassId;
  }
  lobbySystem.FFA_UNIFORM = Object.freeze({
    base: '#707674',
    dark: '#353c3d',
    light: '#aeb4b0',
    pattern: 'urban',
  });
  Object.assign(lobbySystem, {
    replaceLobbyParticipants,
    reconcileLobbyHumans,
    upsertLobbyParticipant,
    removeLobbyParticipant,
    syncLobbyBots,
    lobbyRosterSnapshot,
    adjustLobbyBotDraft,
    setLobbyBotDraft,
    renderLobbyRoster,
    committedLobbyMatchDraft,
    stableKillstreakDraft,
    renderLobbyKillstreakSetup,
    commitLobbyKillstreakSelection,
    applyKillstreakLoadoutAck,
    syncLobbyHostControlPlacement,
    lobbyDisplayMode,
    setLobbyActionState,
    collectLobbyStartSetup,
    startSetupKey:()=>setupPending.size ? null : [setupSeq,setupRevision,mapsSystem.currentMapId,mapsSystem.activeCustomMapFingerprint].join(':'),
    resetLobbySetupSync,acceptLobbySetup,reconcileLobbySetup,publishLobbySetup,
    renderLobbySetupControls,
    syncLobby,
    showLobby,
    updateLobbyMatchDraftFromControls,
    setLobbyModeDraft,
    setLobbyRuleDraft,
    updateCustomMapLobbyUi,
    setLobbyMapDraft,
    setLobbyLoadoutDraft,
    syncPauseContext,
    switchLobbySide,
    switchSubTabs,
    bindSubTabs,
    prepareLobby,
  });
}
