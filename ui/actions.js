import { MAX_MATCH_BOTS, normalizeLoadoutClasses } from '../game-config.js?v=4.14.134';
import { otherTeam } from '../team-model.js?v=4.14.134';
import { matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.134';
export function installActionsSystem({
  widgetsSystem,
  builderSystem,
  graphicsSystem,
  librarySystem,
  infectionSystem,
  controlsSystem,
  loadoutSystem,
  adminSystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  lobbySystem,
  devicesSystem,
  chatSystem,
  lifecycleSystem,
  roomsSystem,
  actionsSystem,
}) {
  function openBuilder() {
    return void builderSystem.openIntegratedMapBuilder();
  }
  function refreshRooms() {
    roomsSystem.setStatus('');
    void roomsSystem.refreshMatches({
      reset: true,
    });
  }
  function switchTeam() {
    return adminSystem.requestTeamChange(
      sessionSystem.godMode
        ? otherTeam(sessionSystem.myTeam)
        : sessionSystem.pendingTeam
          ? sessionSystem.myTeam
          : otherTeam(sessionSystem.myTeam),
    );
  }
  function joinByCode() {
    return roomsSystem.joinMatch(roomsSystem.normalizeCode(widgetsSystem.codeInput.value));
  }
  function editName() {
    return chatSystem.openGameTextEditor(widgetsSystem.nameInput);
  }
  function enterCode() {
    return chatSystem.openGameTextEditor(widgetsSystem.codeInput);
  }
  function showHostOptions() {
    return adminSystem.openAdminPanel('gameplay');
  }
  function newMap() {
    return builderSystem.openIntegratedMapBuilder();
  }
  function editMap() {
    if (librarySystem.selectedLibraryMap?.id)
      builderSystem.openIntegratedMapBuilder(librarySystem.selectedLibraryMap.id);
  }
  let starting=false;
  async function startMatch(){
    if(starting)return;
    starting=true;
    try {await prepareStart();} finally {starting=false;}
  }
  async function prepareStart() {
    if (controlsSystem.$('lobbyStartBtn').disabled) return;
    if (
      !sessionSystem.isMatchAdmin ||
      connectionSystem.socket?.readyState !== WebSocket.OPEN ||
      !matchAllowsLobbyEdits(matchSystem.matchState)
    )
      return;
    infectionSystem.infectionStartProblem = '';
    let setup = lobbySystem.collectLobbyStartSetup();
    if (!setup) {
      controlsSystem.$('lobbyStatus').textContent = `Maximum ${MAX_MATCH_BOTS} bots per match.`;
      return;
    }
    const socket=connectionSystem.socket, session=matchSystem.matchState.sessionId;
    const sequence=lobbySystem.setupSequence();
    let key=lobbySystem.startSetupKey();
    const stillCurrent=()=>{
      if(socket!==connectionSystem.socket||socket.readyState!==WebSocket.OPEN||
         session!==matchSystem.matchState.sessionId||!lifecycleSystem.shell.inLobby||
         !matchAllowsLobbyEdits(matchSystem.matchState)||!sessionSystem.isMatchAdmin)return false;
      if(key===lobbySystem.startSetupKey())return true;
      lobbySystem.syncLobby();
      controlsSystem.$('lobbyStatus').textContent='Lobby changed. Start again when ready.';
      return false;
    };
    const button = controlsSystem.$('lobbyStartBtn');
    button.disabled = true;
    controlsSystem.$('lobbyStatus').textContent = 'Preparing match…';
    // Validate first. Fullscreen/input capture happens only for a setup that can actually start.
    const input=await lifecycleSystem.shell.prepareInputFromGesture();
    if(key===null){
      const deadline=Date.now()+4000;
      while(socket===connectionSystem.socket&&sequence===lobbySystem.setupSequence()&&
            lobbySystem.startSetupKey()===null&&Date.now()<deadline)
        await new Promise(resolve=>setTimeout(resolve,40));
      if(socket!==connectionSystem.socket||!lifecycleSystem.shell.inLobby)return;
      key=lobbySystem.startSetupKey();
      if(key===null||sequence!==lobbySystem.setupSequence()||lobbySystem.setupFailed()){
        lobbySystem.syncLobby();
        controlsSystem.$('lobbyStatus').textContent='Check room settings and try Start again.';
        return;
      }
    }
    if(!stillCurrent())return;
    setup=lobbySystem.collectLobbyStartSetup();
    if(!setup){lobbySystem.syncLobby();return;}
    if (!input) {
      button.disabled = false;
      controlsSystem.$('lobbyStatus').textContent = 'Game input was interrupted. Try Start again.';
      return;
    }
    const ready=await graphicsSystem.prepareGameRuntime();
    if(!stillCurrent())return;
    if (!ready) {
      lifecycleSystem.shell.releaseInput?.('runtime-failure');
      (
        widgetsSystem.browserDocument.exitPointerLock || widgetsSystem.browserDocument.webkitExitPointerLock
      )?.call(widgetsSystem.browserDocument);
      devicesSystem.suspendGameplayInput('runtime-failure', lifecycleSystem.shell.snapshot());
      lifecycleSystem.shell.enterLobby();
      button.disabled = false;
      controlsSystem.$('lobbyStatus').textContent =
        graphicsSystem.graphicsContextAvailable===false ? 'Graphics unavailable. Reload Breach to recover.' : 'Game runtime could not be prepared. Your lobby is still available.';
      return;
    }
    gearSystem.loadoutClasses = normalizeLoadoutClasses(setup.loadoutClasses, loadoutSystem.selectedLoadout());
    loadoutSystem.rememberLoadoutClasses(gearSystem.loadoutClasses, setup.classId);
    connectionSystem.send({
      t: 'startMatch',
      useRoomSetup:true,
      setup,
    });
    controlsSystem.$('lobbyStatus').textContent = 'Starting match…';
  }
  Object.assign(actionsSystem, {
    openBuilder,
    refreshRooms,
    switchTeam,
    joinByCode,
    editName,
    enterCode,
    showHostOptions,
    newMap,
    editMap,
    startMatch,
  });
}
