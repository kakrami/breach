import { RELATIONSHIP, normalizeTeam, teamLabel, relationshipColor } from '../team-model.js?v=3.0.1';
export function installSessionSystem({
  rulesSystem,
  loadoutSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  diagnosticsSystem,
  actorsSystem,
  lobbySystem,
  lifecycleSystem,
  avatarsSystem,
  reticleSystem,
}) {
  sessionSystem.currentRoom = '';
  sessionSystem.myName = '';
  sessionSystem.godMode = false;
  sessionSystem.isMatchAdmin = false;
  sessionSystem.matchOwnerId = '';
  sessionSystem.pendingTeam = '';
  function setLocalTeam(team, { remember = true, source = 'authoritative', refresh = true } = {}) {
    const next = normalizeTeam(team),
      previous = sessionSystem.myTeam;
    sessionSystem.myTeam = next;
    if (remember) loadoutSystem.rememberTeam(next);
    sessionSystem.selfColor = rulesSystem.localDisplayColor();
    if (previous !== next)
      diagnosticsSystem.diagnosticsVisualEvent('local_team_changed', {
        from: previous,
        to: next,
        fromLabel: teamLabel(previous),
        toLabel: teamLabel(next),
        source: String(source || 'authoritative'),
        godMode: !!sessionSystem.godMode,
        pendingTeam: String(sessionSystem.pendingTeam || ''),
      });
    if (refresh && previous !== next) syncRelationshipPresentation(`team:${source}`);
    return previous !== next;
  }
  function syncRelationshipPresentation(source = 'mode') {
    sessionSystem.selfColor = rulesSystem.localDisplayColor();
    for (const r of actorsSystem.remotes.values())
      avatarsSystem.syncRemoteRelationshipVisual(r, {
        source,
      });
    reticleSystem.syncThermalOpticSignatures();
    hudSystem.hudLastDraw = 0;
    diagnosticsSystem.diagnosticsVisualEvent('relationship_visual_refresh', {
      source: String(source || 'mode'),
      team: String(sessionSystem.myTeam || ''),
      teamLabel: teamLabel(sessionSystem.myTeam),
      remoteCount: actorsSystem.remotes.size,
    });
    lobbySystem.syncPauseContext();
    lobbySystem.syncLobby();
  }
  function roomSessionActive() {
    return (
      !!sessionSystem.currentRoom &&
      (lifecycleSystem.shell.inLobby ||
        lifecycleSystem.shell.inMatch ||
        connectionSystem.socket?.readyState === WebSocket.OPEN)
    );
  }
  function restoreTeam() {
    sessionSystem.myTeam = identitySystem.preferredTeam;
    sessionSystem.selfColor = relationshipColor(RELATIONSHIP.SELF);
  }
  Object.assign(sessionSystem, { setLocalTeam, syncRelationshipPresentation, roomSessionActive, restoreTeam });
}
