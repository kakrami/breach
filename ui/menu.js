import { normalizeMatchRules } from '../match-model.js?v=4.14.139';
import { normalizeWorldSettings, weaponFamily } from '../game-config.js?v=4.14.139';
import { armoryStatRows, weaponPerformance } from '../armory-stats.js?v=4.14.139';
import {
  WEAPON_ORDER,
  ATTACHMENTS,
  normalizeWeaponAttachments,
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  loadoutClassById,
  DEFAULT_WORLD_SETTINGS,
  normalizeGameMode,
  gameModeSpec,
  KILLSTREAK_SELECTION_COUNT,
  normalizeKillstreak,
  normalizeKillstreakSelection,
} from '../game-config.js?v=4.14.139';
import { otherTeam, teamLabel } from '../team-model.js?v=4.14.139';
import { matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.139';
export function installMenuSystem({
  hudSystem,
  reticleSystem,
  widgetsSystem,
  preferencesSystem,
  mapsSystem,
  graphicsSystem,
  librarySystem,
  rulesSystem,
  infectionSystem,
  controlsSystem,
  loadoutSystem,
  adminSystem,
  identitySystem,
  settingsSystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  scoresSystem,
  feedbackSystem,
  soundSystem,
  diagnosticsSystem,
  lobbySystem,
  devicesSystem,
  chatSystem,
  benchmarkSystem,
  lifecycleSystem,
  menuSystem,
  roomsSystem,
  modelsSystem,
  previewSystem,
  touchSystem,
  navigationSystem,
  actionsSystem,
}) {
  function createIntegratedMenuAdapter() {
    function finishSelection() {
      const shell = lifecycleSystem.shell;
      if (!shell.inMatch || shell.owner !== 'loadout') return;
      shell.showMatchPresentation();
      void shell.resumeFromGesture();
    }
    let hostRevision = 0,
      hostAcceptedRevision = 0;
    const hostPending = new Map(),
      hostPreview = new Map(),
      settingPreview = new Map();
    // A convenience cache, never authoritative match state. Each class remembers
    // its last valid setup per weapon; compatibility still comes from game rules.
    let weaponSetups = {};
    try {
      weaponSetups = JSON.parse(localStorage.getItem('breach.weaponSetups.v1') || '{}') || {};
    } catch {}
    if (typeof weaponSetups !== 'object' || Array.isArray(weaponSetups)) weaponSetups = {};
    const editContext = () => {
      const surface = lifecycleSystem.shell.inLobby ? 'lobby' : 'match';
      return {
        surface,
        id: loadoutSystem.loadoutEditClass[surface] || gearSystem.activeClassId,
        loadout: loadoutSystem.loadoutDraftForSurface(surface),
      };
    };
    const setupKey = (id, slot, weapon) => [id, slot, weapon].join(':');
    const weaponAttachments = (weapon, slot) => {
      const { id, loadout } = editContext();
      return normalizeWeaponAttachments(
        weapon,
        weapon === loadout[slot + 'Weapon']
          ? loadout[slot + 'Attachments']
          : weaponSetups[setupKey(id, slot, weapon)] || loadout[slot + 'Attachments'],
      );
    };
    const saveSetup = (id, slot, weapon, attachments) => {
      weaponSetups[setupKey(id, slot, weapon)] = normalizeWeaponAttachments(weapon, attachments);
    };
    const canEditRoom=()=>sessionSystem.isMatchAdmin &&
      connectionSystem.socket?.readyState===WebSocket.OPEN;
    const hostBegin = () => {
      adminSystem.populateAdminGameplay(rulesSystem.worldSettings);
      adminSystem.populateAdminWeapons(rulesSystem.worldSettings);
      for (const [id, p] of hostPending) controlsSystem.setGameControlValue(controlsSystem.$(id), p.value);
      for (const [id, value] of hostPreview) controlsSystem.setGameControlValue(controlsSystem.$(id), value);
    };
    const groups = {
      Movement: [
        ['setRunSpeed', 'Run speed', ' m/s', 1, 'runSpeed'],
        ['setWalkSpeed', 'Walk speed', ' m/s', 1, 'walkSpeed'],
        ['setJumpHeight', 'Jump height', ' m', 1, 'jumpHeight'],
        ['setGravity', 'Gravity', ' m/s²', 1, 'gravity'],
      ],
      Health: [
        ['setRegenDelay', 'Healing delay', ' s', 1, 'regenDelayMs'],
        ['setRegenRate', 'Healing rate', ' HP/s', 0, 'regenPerSecond'],
        ['setRespawnDelay', 'Respawn delay', ' s', 1, 'respawnMs'],
      ],
      Weapons: [
        ['Damage', 'Damage', '', 0, 'damage'],
        ['Speed', 'Velocity', ' m/s', 0, 'speed'],
        ['Cooldown', 'Fire rate', ' RPM', 0, 'cooldownMs'],
        ['Reload', 'Reload time', ' s', 2, 'reloadMs'],
        ['Recoil', 'Recoil', '%', 0, 'recoilScale'],
      ],
    };
    const fieldsById = new Map(),
      fieldSets = new Map();
    function define(tab, group, weapon = '') {
      const prefix = weapon ? 'set' + weapon[0].toUpperCase() + weapon.slice(1) : '';
      const list = groups[tab].map(([suffix, label, unit, decimals, key]) => {
        const id = prefix + suffix,
          field = { id, label, unit, decimals, key, group, weapon };
        const raw = (weapon ? DEFAULT_WORLD_SETTINGS.weapons[weapon] : DEFAULT_WORLD_SETTINGS[group])[key];
        field.baseline =
          key === 'cooldownMs' ? Math.round(60000 / raw) : key.endsWith('Ms') ? raw / 1000 : raw;
        fieldsById.set(id, field);
        return field;
      });
      fieldSets.set(weapon || tab, list);
    }
    define('Movement', 'movement');
    define('Health', 'combat');
    for (const weapon of WEAPON_ORDER) define('Weapons', 'weapons', weapon);
    const hostFields = (tab, weapon) => fieldSets.get(tab === 'Weapons' ? weapon : tab) || [];
    const hostFieldPatch = (id) => {
      const field = fieldsById.get(id);
      if (!field) return null;
      const { group, weapon, key } = field;
      return weapon
        ? {
            section: 'advanced',
            patch: {
              weapons: { [weapon]: { [key]: adminSystem.collectAdminWeaponsPatch().weapons[weapon][key] } },
            },
          }
        : {
            section: 'gameplay',
            patch: { [group]: { [key]: adminSystem.collectAdminGameplayPatch()[group][key] } },
          };
    };
    const hostChange = (id, value, commit = true) => {
      if (!canEditRoom() || !fieldsById.has(id)) return;
      controlsSystem.setGameControlValue(controlsSystem.$(id), value);
      hostPreview.set(id, Number(controlsSystem.$(id).value));
      if (!commit) return;
      const edit = hostFieldPatch(id);
      hostPreview.delete(id);
      if (!edit) return;
      const rev = ++hostRevision;
      hostPending.set(id, {
        value: Number(controlsSystem.$(id).value),
        rev,
      });
      connectionSystem.send({
        t: 'adminSettings',
        rev,
        ...edit,
      });
    };
    // A room preset is a positive list of shared fields. Never serialize a
    // start request: it contains class, identity and personal selection data.
    const storageKey='breach.roomPresets.v1';
    const presetConfig = value => {
      const rules=normalizeMatchRules(value);
      return {...rules,mapId:value.mapId,
        customMapDefinition:value.mapId==='custom-map'?value.customMapDefinition:undefined,
        blueBots:value.blueBots,redBots:value.redBots,difficulty:value.difficulty,
        settings:normalizeWorldSettings(value.settings)};
    };
    let presets=[], storageError=false;
    try{
      const rows=JSON.parse(localStorage.getItem(storageKey)||'[]');
      presets=rows.filter(v=>v?.id && typeof v.name==='string' && v.config?.mapId && v.config?.settings)
        .map(v=>({id:v.id,name:v.name,config:presetConfig(v.config)}));
    }catch{storageError=true;}
    function savePresets(next){
      try{
        if(storageError)throw Error();
        localStorage.setItem(storageKey,JSON.stringify(next));
        presets=next;
        return true;
      }catch{feedbackSystem.showToast('Unable to save on this device');return false;}
    }
    function captureRoom(){
      const rules=(lifecycleSystem.shell.inLobby && lobbySystem.lobbyMatchDraft)||lobbySystem.committedLobbyMatchDraft();
      const map=(lifecycleSystem.shell.inLobby && lobbySystem.lobbyMapDraft)||mapsSystem.currentMapId;
      return presetConfig({...rules,timeLimitMs:rules.timeLimit*60000,
        minimapRevealAll:rules.minimap!=='standard',minimapDirectional:rules.minimap==='directional',
        mapId:map,customMapDefinition:mapsSystem.customMapDefinition,settings:rulesSystem.worldSettings});
    }
    let selection=null;
    const selectPreset=row=>{selection={id:row.id,room:sessionSystem.currentRoom};};
    const presetActions={
      list:()=>canEditRoom()?presets:[],
      selected:row=>selection?.room===sessionSystem.currentRoom&&row.id===selection.id,
      current(){
        const row=presets.find(this.selected);
        return row?row.name+(JSON.stringify(row.config)!==JSON.stringify(captureRoom())?' · Modified':''):'';
      },
      clear(){selection=null;},
      label:row=>mapsSystem.displayMapSpec(row.config.mapId).name+' · '+gameModeSpec(row.config.mode).short,
      name(row){
        if(!canEditRoom())return;
        const target=document.createElement('input'), room=sessionSystem.currentRoom;
        Object.assign(target.dataset,{textMode:'preset',maxlength:'24',placeholder:'Preset name'});
        target.value=row?.name||'';
        target.addEventListener('change',()=>{
          if(!canEditRoom()||room!==sessionSystem.currentRoom)return;
          const name=target.value.trim();
          if(!name||presets.some(v=>v!==row&&v.name.toLowerCase()===name.toLowerCase()))
            return feedbackSystem.showToast(name?'Name already used':'Enter a preset name');
          const next=row?presets.map(v=>v===row?{...row,name}:v):
            [{id:crypto.randomUUID(),name,config:captureRoom()},...presets];
          if(savePresets(next)){if(!row)selectPreset(next[0]);feedbackSystem.showToast(row?'Preset renamed':'Preset saved',{key:'preset'});}
        },{once:true});
        chatSystem.openGameTextEditor(target);
      },
      update(row){
        if(canEditRoom()&&savePresets(presets.map(v=>v===row?{...v,config:captureRoom()}:v)))
          feedbackSystem.showToast('Preset updated',{key:'preset'});
      },
      remove(row){if(canEditRoom()&&savePresets(presets.filter(v=>v!==row)))feedbackSystem.showToast('Preset deleted',{key:'preset'});},
      apply(row,session){
        if(!canEditRoom()||!presets.includes(row)||session!==matchSystem.matchState.sessionId)return;
        const patch=presetConfig(row.config);
        selectPreset(row);
        if(lifecycleSystem.shell.inLobby)lobbySystem.publishLobbySetup([],patch);
        else liveEdit(patch,'restart',session);
      }
    };
    let endProposal=null;
    function liveEdit(patch,confirm='',session=matchSystem.matchState.sessionId){
      if(!sessionSystem.isMatchAdmin||!lifecycleSystem.shell.inMatch||!session||
          session!==matchSystem.matchState.sessionId||connectionSystem.socket?.readyState!==WebSocket.OPEN)return;
      connectionSystem.send({t:'lobbySetup',session,patch,confirm});
    }
    return {
      liveEdit,
      proposeEnd(m){endProposal=m;},
      takeEnd(){const p=endProposal;endProposal=null;return p?.session===matchSystem.matchState.sessionId?p:null;},
      get voice(){return connectionSystem.voice;},
      snapshot() {
        const display = lifecycleSystem.shell.snapshot(),
          loadingChoice = loadoutSystem.loadingClassChoice,
          loadingClassChoice = !!(lifecycleSystem.shell.connecting && loadingChoice?.current() && !loadingChoice.picked
            && matchSystem.matchState.status === 'warmup' && matchSystem.serverNow() < matchSystem.matchState.warmupEndsAt),
          surface = lifecycleSystem.shell.inLobby ? 'lobby' : 'match',
          classes = loadoutSystem.loadoutClassesForSurface(surface),
          id = loadoutSystem.loadoutEditClass[surface] || gearSystem.activeClassId,
          item = loadoutClassById(classes, id, loadoutSystem.selectedLoadout()),
          rules = (lifecycleSystem.shell.inLobby && lobbySystem.lobbyMatchDraft) || lobbySystem.committedLobbyMatchDraft(),
          map = (lifecycleSystem.shell.inLobby && lobbySystem.lobbyMapDraft) || mapsSystem.currentMapId;
        return {
          loadingClassChoice,
          loadingClasses: loadingClassChoice ? normalizeLoadoutClasses(gearSystem.loadoutClasses, loadoutSystem.selectedLoadout()) : [],
          loadingActiveClass: gearSystem.activeClassId,
          loadingCountdown: loadingClassChoice ? matchSystem.matchClockText() : '',
          fullscreenSupported: display.fullscreenSupported,
          fullscreenPending: display.fullscreenPending,
          preferFullscreen: display.preferFullscreen,
          standalone: display.standalone,
          screenNotice: display.screenNotice,
          pauseReason: display.pauseReason,
          resumeAvailable: graphicsSystem.graphicsContextAvailable && !display.resumeOrientationBlocked,
          controllerConnected: !!devicesSystem.gamepadFrame.connected,
          clock:
            lifecycleSystem.shell.inMatch && lifecycleSystem.shell.paused ? matchSystem.matchClockText() : '',
          score:
            lifecycleSystem.shell.inMatch &&
            lifecycleSystem.shell.paused &&
            rulesSystem.currentModeSpec().scoreType === 'team'
              ? scoresSystem.teamScores()
              : null,
          touchDevice: identitySystem.isTouch,
          renderRatio: graphicsSystem.targetPixelRatio(),
          renderQuality: graphicsSystem.graphicsPresentation().name,
          renderShadows: graphicsSystem.graphicsPresentation().shadows,
          defaults: settingsSystem.playerDefaults,
          lastResult: scoresSystem.roomLastResult,
          session:matchSystem.matchState.sessionId,
          selfId: identitySystem.clientId,
          inputMode: devicesSystem.activeInputMode,
          name: sessionSystem.myName || widgetsSystem.nameInput.value || 'Operator',
          code: widgetsSystem.codeInput.value,
          status: widgetsSystem.menuStatus.textContent,
          lobbyStatus: controlsSystem.$('lobbyStatus')?.textContent || '',
          room: sessionSystem.currentRoom,
          host: sessionSystem.isMatchAdmin,
          owner: sessionSystem.matchOwnerId===identitySystem.clientId,
          inLobby: lifecycleSystem.shell.inLobby,
          inMatch: lifecycleSystem.shell.inMatch,
          warmup: lifecycleSystem.shell.inMatch && matchSystem.matchState.status === 'warmup',
          ready: lobbySystem.readyIds?.includes(identitySystem.clientId),
          godMode: sessionSystem.godMode,
          mode: lifecycleSystem.shell.inMatch
            ? rulesSystem.currentGameMode()
            : lobbySystem.lobbyDisplayMode(),
          rules,
          map,
          mapName: mapsSystem.displayMapSpec(map).name,
          team: sessionSystem.myTeam,
          roster: adminSystem.adminPlayerSnapshot().map((p) => ({
            ...p,
            owner: p.id === sessionSystem.matchOwnerId,
            ready: lobbySystem.readyIds?.includes(p.id),
          })),
          rolesAssigned: !lifecycleSystem.shell.inLobby,
          spawnProblem: infectionSystem.infectionStartProblem,
          canStart: sessionSystem.isMatchAdmin && !controlsSystem.$('lobbyStartBtn').disabled,
          classes,
          classId: id,
          className: item.name,
          currentClass: gearSystem.activeClassId,
          currentClassName: loadoutClassById(
            gearSystem.loadoutClasses,
            gearSystem.activeClassId,
            loadoutSystem.selectedLoadout(),
          ).name,
          queuedClassName:
            gearSystem.pendingClassId || gearSystem.pendingLoadout
              ? loadoutClassById(
                  gearSystem.loadoutClasses,
                  gearSystem.pendingClassId || gearSystem.activeClassId,
                  loadoutSystem.selectedLoadout(),
                ).name
              : '',
          startingClass: lifecycleSystem.shell.inLobby?loadoutSystem.currentLobbyStartingClassId():gearSystem.activeClassId,
          playClass: gearSystem.pendingClassId || gearSystem.activeClassId,
          pendingClass: !!gearSystem.pendingClassId,
          loadout: loadoutSystem.loadoutDraftForSurface(surface),
          streaks: lifecycleSystem.shell.inLobby
            ? lobbySystem.stableKillstreakDraft()
            : [...gearSystem.killstreakSelection],
          streakLocked: lifecycleSystem.shell.inMatch || lobbySystem.lobbyKillstreakSyncPending,
          fullscreen: lifecycleSystem.shell.fullscreen,
          settings: {
            ...settingsSystem.playerSettings,
            ...Object.fromEntries(settingPreview),
            mute: settingsSystem.masterMuted,
          },
          controllerStatus: devicesSystem.gamepadInput.status(),
          controllerInputPreferred: devicesSystem.controllerInputPreferred(),
          controllerInputLocked: devicesSystem.controllerInputLocked(),
          rosterOnly: adminSystem.adminRosterOnly,
          canSwitchTeam:
            rulesSystem.currentModeSpec().teamBased &&
            !rulesSystem.currentModeSpec().cooperative &&
            rulesSystem.currentGameMode() !== 'infection',
          teamSwitchLabel: sessionSystem.pendingTeam
            ? 'Cancel switch to ' + teamLabel(sessionSystem.pendingTeam)
            : teamLabel(sessionSystem.myTeam) + ' → ' + teamLabel(otherTeam(sessionSystem.myTeam)),

          maps: librarySystem.mapLibraryMine,
          mapsLoading: librarySystem.mapLibraryLoading,
          selectedMap: librarySystem.selectedLibraryMap?.id,
          custom: matchSystem.matchCustom,
        };
      },
      actions: {
        showHostOptions: actionsSystem.showHostOptions,
        enterCode: actionsSystem.enterCode,
        copyInvite: navigationSystem.copyInvite,
        createMatch: roomsSystem.createMatch,
        joinByCode: actionsSystem.joinByCode,
        openLobbyQuitConfirm: navigationSystem.openLobbyQuitConfirm,
        newMap: actionsSystem.newMap,
        editMap: actionsSystem.editMap,
        openMapDeleteConfirm: librarySystem.openMapDeleteConfirm,
        startMatch: actionsSystem.startMatch,
        editName: actionsSystem.editName,
        openBuilder: actionsSystem.openBuilder,
        openPlayerRoster: adminSystem.openPlayerRoster,
        switchTeam: actionsSystem.switchTeam,
        refreshRooms: actionsSystem.refreshRooms,
        resumeFromGesture: touchSystem.resumeFromGesture,
      },
      page(name) {
        if (lifecycleSystem.shell.inLobby) lobbySystem.switchLobbySide(name);
      },
      botCount(team,value){
        if(lifecycleSystem.shell.inLobby)return lobbySystem.setLobbyBotDraft(team,value);
        liveEdit(team==='ffa'?{blueBots:Math.ceil(value/2),redBots:Math.floor(value/2)}:{[team+'Bots']:value});
      },
      team(team) {
        if (connectionSystem.socket?.readyState === WebSocket.OPEN)
          connectionSystem.send({
            t: 'team',
            team,
          });
      },
      mode: lobbySystem.setLobbyModeDraft,
      map: lobbySystem.setLobbyMapDraft,
      rule(key,value){
        if(lifecycleSystem.shell.inLobby)return lobbySystem.setLobbyRuleDraft(key,value);
        liveEdit(key==='minimap'?{minimapDirectional:value==='directional',minimapRevealAll:value!=='standard'}:
          key==='timeLimit'?{timeLimitMs:value*60000}:{[key]:value});
      },
      refreshMaps() {
        librarySystem.mapGalleryTab = 'mine';
        void librarySystem.refreshMapLibrary({
          quiet: true,
        });
      },
      savedMap(entry,session){
        return librarySystem.selectLibraryMap(entry,session?definition=>liveEdit({mapId:'custom-map',customMapDefinition:definition},'restart',session):null);
      },
      liveRooms() {
        return roomsSystem.roomBrowser.snapshot().rows.map((room) => {
          const mode = gameModeSpec(normalizeGameMode(room.mode));
          return {
            code: room.code,
            image: ['highlands', 'yard', 'depot', 'rig', 'switchback', 'foundry', 'moon'].includes(room.mapId)
              ? 'world-' + room.mapId + '.jpg'
              : 'cover.png',
            mode: mode.name,
            map:
              room.mapId === 'custom-map'
                ? room.mapName || 'Custom map'
                : mapsSystem.displayMapSpec(room.mapId).name,
            status: room.discoveryStale ? 'LAST SEEN' : String(room.matchStatus || 'waiting').toUpperCase(),
            bots: (Number(room.blueBots) || 0) + (Number(room.redBots) || 0),
            capacity: room.players + '/' + room.maxPlayers,
            full: Number(room.players) >= Number(room.maxPlayers),
            action: () => roomsSystem.joinMatch(room.code),
          };
        });
      },
      roomBrowser: () => roomsSystem.roomBrowser.snapshot(),
      nextRooms: () => roomsSystem.roomBrowser.next(),
      previousRooms: () => roomsSystem.roomBrowser.previous(),
      openSettings: settingsSystem.openPlayerSettings,
      openLoadout: loadoutSystem.openMatchLoadout,
      closeLoadout: loadoutSystem.closeMatchLoadout,
      chooseLoadingClass(id) {
        const choice = loadoutSystem.loadingClassChoice;
        if (!choice?.current() || choice.picked || !lifecycleSystem.shell.connecting ||
            matchSystem.matchState.status !== 'warmup' ||
            matchSystem.serverNow() >= matchSystem.matchState.warmupEndsAt) return;
        if (id && normalizeLoadoutClassId(id) !== gearSystem.activeClassId) {
          if (connectionSystem.socket?.readyState !== WebSocket.OPEN) return;
          const classId = normalizeLoadoutClassId(id),
            classes = normalizeLoadoutClasses(gearSystem.loadoutClasses, loadoutSystem.selectedLoadout()),
            selected = loadoutClassById(classes, classId, loadoutSystem.selectedLoadout()),
            rev = Math.max(lobbySystem.matchLoadoutRevision, lobbySystem.lobbyLoadoutRevision) + 1;
          lobbySystem.matchLoadoutRevision = lobbySystem.lobbyLoadoutRevision = rev;
          connectionSystem.send({ t:'loadout', rev, classId, loadoutClasses:classes, ...selected });
        }
        choice.picked = true;
      },
      finishClassSelection: finishSelection,
      closeAdmin: adminSystem.closeAdminPanel,
      class(id) {
        preferencesSystem.preferences.setItem('breachEditorClass', normalizeLoadoutClassId(id));
        loadoutSystem.switchLoadoutClass(lifecycleSystem.shell.inLobby ? 'lobby' : 'match', id);
      },
      chooseClass(id) {
        if (!lifecycleSystem.shell.inMatch || lifecycleSystem.shell.owner !== 'loadout') return;
        loadoutSystem.selectLoadoutClass('match', id);
        finishSelection();
      },
      weaponAttachments,
      equip(next) {
        const { id, loadout } = editContext(),
          patch = {
            ...next,
          };
        for (const slot of ['primary', 'secondary']) {
          saveSetup(id, slot, loadout[slot + 'Weapon'], loadout[slot + 'Attachments']);
          if (patch[slot + 'Weapon'] && !Object.prototype.hasOwnProperty.call(patch, slot + 'Attachments'))
            patch[slot + 'Attachments'] = weaponAttachments(patch[slot + 'Weapon'], slot);
          const weapon = patch[slot + 'Weapon'] || loadout[slot + 'Weapon'];
          saveSetup(id, slot, weapon, patch[slot + 'Attachments'] || loadout[slot + 'Attachments']);
        }
        try {
          localStorage.setItem('breach.weaponSetups.v1', JSON.stringify(weaponSetups));
        } catch {}
        if (lifecycleSystem.shell.inLobby) lobbySystem.setLobbyLoadoutDraft(patch);
        else loadoutSystem.setMatchLoadoutDraft(patch);
      },
      manageClass(action,id){
        if(action==='delete'){
          for(const key of Object.keys(weaponSetups))if(key.startsWith(id+':'))delete weaponSetups[key];
          try{localStorage.setItem('breach.weaponSetups.v1',JSON.stringify(weaponSetups));}catch{}
        }
        return loadoutSystem.manageClass(action,id);
      },
      presets:presetActions,
      ready(value){
        if(!sessionSystem.isMatchAdmin && lifecycleSystem.shell.inLobby)
          connectionSystem.send({t:'lobbySetup',session:matchSystem.matchState.sessionId||'',ready:value});
      },
      rename(classId) {
        const surface = lifecycleSystem.shell.inLobby ? 'lobby' : 'match',
          target = widgetsSystem.tree.querySelector(`[data-loadout-class-name-edit="${surface}"]`);
        if (!target) return;
        const id = normalizeLoadoutClassId(classId || loadoutSystem.loadoutEditClass[surface]),
          item = loadoutClassById(
            loadoutSystem.loadoutClassesForSurface(surface),
            id,
            loadoutSystem.selectedLoadout(),
          );
        target.dataset.renameClassId = id;
        target.value = item.name;
        chatSystem.openGameTextEditor(target);
      },
      stats(weapon, attachments) {
        return weaponPerformance(weapon, attachments, rulesSystem.worldSettings);
      },
      statRows(weapon, attachments, slot) {
        const settings=rulesSystem.worldSettings;
        if(!canEditRoom()||(!hostPreview.size&&!hostPending.size))return armoryStatRows(weapon,attachments,settings,slot);
        // Preview the adjusted values in the actual stat rows, without
        // mutating the authoritative room or the player's attachments.
        const values={...settings.weapons[weapon]};
        for(const f of hostFields('Weapons',weapon)){
          const v=hostPreview.get(f.id)??hostPending.get(f.id)?.value;
          if(v!=null)values[f.key]=f.key==='cooldownMs'?60000/Math.max(24,v):f.key.endsWith('Ms')?v*1000:v;
        }
        return armoryStatRows(weapon,attachments,{weapons:{[weapon]:values}},slot);
      },
      effect(id, weapon) {
        return loadoutSystem.attachmentEffectTags(ATTACHMENTS[id], weapon);
      },
      saveStreaks(items) {
        if (lifecycleSystem.shell.inMatch || lobbySystem.lobbyKillstreakSyncPending) return false;
        const next=items.map(normalizeKillstreak);
        if(next.length!==KILLSTREAK_SELECTION_COUNT||next.some(id=>!id)||new Set(next).size!==next.length)return false;
        if (lifecycleSystem.shell.inLobby) {
          if (!matchAllowsLobbyEdits(matchSystem.matchState)) return false;
          lobbySystem.lobbyKillstreakDraft = next;
          lobbySystem.renderLobbyKillstreakSetup();
          return lobbySystem.commitLobbyKillstreakSelection();
        }
        gearSystem.killstreakSelection = normalizeKillstreakSelection(next);
        loadoutSystem.rememberKillstreakSelection(gearSystem.killstreakSelection);
        return true;
      },
      hudPreview: (vp) => hudSystem.computeHudLayout(vp),
      controlIcon: (...args) => reticleSystem.drawControlIcon(...args),
      useControllerInput: enabled=>devicesSystem.useControllerInputPreference(enabled),
      settingPreview(key, value) {
        settingPreview.set(key, value);
      },
      setting(key, value) {
        settingPreview.delete(key);
        if (key === 'mute') soundSystem.setMasterMuted(value);
        else settingsSystem.savePlayerChoice(key, value);
      },
      closeSettings() {
        for (const [key, value] of settingPreview) settingsSystem.savePlayerChoice(key, value);
        settingPreview.clear();
        settingsSystem.closePlayerSettings();
      },
      settingsReset(keys) {
        if (Array.isArray(keys)) for (const key of keys) settingPreview.delete(key);
        else settingPreview.clear();
        settingsSystem.resetPlayerSettings(keys);
      },
      benchmark: benchmarkSystem.benchmark,
      exportBenchmark: benchmarkSystem.exportBenchmark,
      async fullscreen() {
        const shell = lifecycleSystem.shell;
        const result = shell.fullscreen ? await shell.exitFullscreenFromGesture() : await shell.enterFullscreenFromGesture();
        const notice = shell.snapshot().screenNotice;
        if (!result && notice) feedbackSystem.showToast(notice);
      },
      diagnostics(action) {
        if (action === 'export') diagnosticsSystem.exportDiagnosticsRecording();
      },
      hostBegin,
      hostFields,
      hostClear() {
        hostPending.clear();
        hostPreview.clear();
        hostAcceptedRevision = 0;
      },
      hostAccept(message) {
        const rev = Number(message.rev) || 0;
        if (message.by !== identitySystem.clientId || !rev) return true;
        if (rev < hostAcceptedRevision) return false;
        hostAcceptedRevision = rev;
        return true;
      },
      hostAck(message) {
        if (message.by === identitySystem.clientId)
          for (const [id, p] of hostPending) if (p.rev <= Number(message.rev || 0)) hostPending.delete(id);
        if (message.accepted === false || !sessionSystem.isMatchAdmin) {
          hostPending.clear();
          hostPreview.clear();
        }
        hostBegin();
      },
      cancelHostPreview(id){
        if(hostPreview.delete(id))hostBegin();
      },
      hostReset(scope, weapon) {
        if (!canEditRoom()) {
          feedbackSystem.showToast('Unable to reset. Check connection and host access.');
          return;
        }
        const { movement, combat, weapons } = DEFAULT_WORLD_SETTINGS;
        const reset = (section, patch) => {
          // Retain pending edits to other groups until their own replies arrive.
          for (const [id, f] of fieldsById) {
            if (f.weapon ? patch.weapons?.[f.weapon] : patch[f.group]) {
              hostPreview.delete(id);
              hostPending.delete(id);
            }
          }
          connectionSystem.send({ t: 'adminSettings', rev: ++hostRevision, section, patch });
        };
        if (scope === 'Rules') reset('gameplay', { movement, combat });
        if (scope === 'Weapon' && WEAPON_ORDER.includes(weapon))
          reset('advanced', { weapons: { [weapon]: weapons[weapon] } });
      },
      hostValue: hostChange,
      kickPlayer(p){
        if(sessionSystem.matchOwnerId===identitySystem.clientId&&!p.self&&!p.bot&&!p.owner)connectionSystem.send({t:'adminPlayer',targetId:p.id,action:'kick'});
      },
      playerFlag(p, key, value) {
        if(p.bot||p.zombie||(key==='godMode'&&!canEditRoom()))return;
        if (sessionSystem.isMatchAdmin && connectionSystem.socket?.readyState === WebSocket.OPEN)
          connectionSystem.send({
            t: 'adminPlayer',
            targetId: p.id,
            action: key === 'godMode' ? 'god' : 'admin',
            enabled: !!value,
          });
      },
    };
  }
  function buildMenuPartModel(weapon, attachments, slot) {
    const source = graphicsSystem.armoryModelSources(weapon)[0],
      root = new graphicsSystem.THREE.Group();
    modelsSystem.syncWeaponAttachmentVisuals(source, weapon, attachments);
    const d = source.userData,
      v = d.componentView,
      id = attachments[slot],
      selected = id ? d.attachmentVisuals?.[id] : null;
    let parts = selected ? [selected] : [];
    if (slot === 'optic' && weaponFamily(weapon) === 'sniper') parts = id ? [selected] : d.ironSightParts || [];
    else if (slot === 'optic' && !id) parts = d.ironSightParts || [];
    else if (slot === 'barrel') parts = [d.attachmentBarrel?.mesh];
    else if (slot === 'magazine') parts = [d.attachmentMagazine || selected];
    else if (slot === 'stock') parts = [v.stockSet?.[id] || v.stock];
    else if (slot === 'underbarrel' && id === 'bipod') parts = [v.bipod || selected];
    source.updateMatrixWorld(true);
    const inverseRoot = source.matrixWorld.clone().invert();
    for (const part of [...new Set(parts.filter(Boolean))]) {
      const copy = previewSystem.cloneLoadoutPreviewNode(part);
      if (copy) {
        new graphicsSystem.THREE.Matrix4()
          .multiplyMatrices(inverseRoot, part.matrixWorld)
          .decompose(copy.position, copy.quaternion, copy.scale);
        root.add(copy);
      }
    }
    return root;
  }
  Object.assign(menuSystem, { createIntegratedMenuAdapter, buildMenuPartModel });
}
