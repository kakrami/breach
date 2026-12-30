import {
  resolveWeaponRules,
  DEFAULT_WORLD_SETTINGS,
  DEFAULT_GAME_MODE,
  normalizeGameMode,
  gameModeSpec,
  normalizeWorldSettings,
  modMovement,
} from '../game-config.js?v=4.14.134';
import { RELATIONSHIP, factionUniform, relationshipFor, relationshipColor } from '../team-model.js?v=4.14.134';
export function installRulesSystem({
  tuningSystem,
  rulesSystem,
  loadoutSystem,
  sessionSystem,
  matchSystem,
  lobbySystem,
  scenerySystem,
}) {
  function applyWorldSettings(value) {
    const previousMod = rulesSystem.worldSettings.mod;
    rulesSystem.worldSettings = normalizeWorldSettings(value);
    rulesSystem.movementSettings = modMovement(rulesSystem.worldSettings);
    if (previousMod !== rulesSystem.worldSettings.mod) scenerySystem.applyWorldEnvironment();
    lobbySystem.syncPauseContext();
  }
  function weaponRules(name) {
    const rules = resolveWeaponRules(rulesSystem.worldSettings, name, loadoutSystem.attachmentsForWeapon(name));
    return {
      ...rules,
      resolvedSpec: rules.spec,
    };
  }
  function currentGameMode() {
    return normalizeGameMode(matchSystem.matchState?.mode || DEFAULT_GAME_MODE);
  }
  function currentModeSpec() {
    return gameModeSpec(currentGameMode());
  }
  function modeFriendly(team) {
    return (
      relationshipFor({
        viewerTeam: sessionSystem.myTeam,
        actorTeam: team,
        teamBased: currentModeSpec().teamBased,
      }) !== RELATIONSHIP.ENEMY
    );
  }
  function gameplayRelation(team, bot = false) {
    return relationshipFor({
      viewerTeam: sessionSystem.myTeam,
      actorTeam: team,
      teamBased: currentModeSpec().teamBased,
      self: false,
      bot: !!bot,
    });
  }
  function localDisplayColor() {
    return relationshipColor(RELATIONSHIP.SELF);
  }
  function remoteUniformMeta(team, zombie = false) {
    if (zombie) return null;
    return currentModeSpec().teamBased ? factionUniform(team) : lobbySystem.FFA_UNIFORM;
  }
  function remoteFactionColor(team, zombie = false) {
    return zombie ? tuningSystem.ZOMBIE_BODY_COLOR : remoteUniformMeta(team, false).base;
  }
  rulesSystem.worldSettings = normalizeWorldSettings(DEFAULT_WORLD_SETTINGS);
  rulesSystem.movementSettings = modMovement(rulesSystem.worldSettings);
  Object.assign(rulesSystem, {
    applyWorldSettings,
    weaponRules,
    currentGameMode,
    currentModeSpec,
    modeFriendly,
    gameplayRelation,
    localDisplayColor,
    remoteUniformMeta,
    remoteFactionColor,
  });
}
