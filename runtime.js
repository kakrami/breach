import { installReplaysSystem } from './play/replays.js?v=4.14.119';
import { installWidgetsSystem } from './ui/widgets.js?v=4.14.119';
import { installBuilderSystem } from './editor/builder.js?v=4.14.119';
import { installPreferencesSystem } from './platform/preferences.js?v=4.14.119';
import { installMapsSystem } from './world/maps.js?v=4.14.119';
import { installGraphicsSystem } from './engine/graphics.js?v=4.14.119';
import { installConfigSystem } from './platform/config.js?v=4.14.119';
import { installLibrarySystem } from './editor/library.js?v=4.14.119';
import { installTuningSystem } from './play/tuning.js?v=4.14.119';
import { installRulesSystem } from './play/rules.js?v=4.14.119';
import { installInfectionSystem } from './modes/infection.js?v=4.14.119';
import { installMoonSystem } from './modes/moon.js?v=4.14.119';
import { installControlsSystem } from './ui/controls.js?v=4.14.119';
import { installLoadoutSystem } from './ui/loadout.js?v=4.14.119';
import { installAdminSystem } from './ui/admin.js?v=4.14.119';
import { installIdentitySystem } from './profile/identity.js?v=4.14.119';
import { installSettingsSystem } from './profile/settings.js?v=4.14.119';
import { installHudSystem } from './ui/hud.js?v=4.14.119';
import { installConnectionSystem } from './network/connection.js?v=4.14.119';
import { installSessionSystem } from './network/session.js?v=4.14.119';
import { installGearSystem } from './play/gear.js?v=4.14.119';
import { installMatchSystem } from './play/match.js?v=4.14.119';
import { installPlayerSystem } from './play/player.js?v=4.14.119';
import { installOpticsSystem } from './play/optics.js?v=4.14.119';
import { installMovementSystem } from './play/movement.js?v=4.14.119';
import { installPredictionSystem } from './network/prediction.js?v=4.14.119';
import { installScoresSystem } from './ui/scores.js?v=4.14.119';
import { installFeedbackSystem } from './ui/feedback.js?v=4.14.119';
import { installTraversalSystem } from './play/traversal.js?v=4.14.119';
import { installCombatSystem } from './play/combat.js?v=4.14.119';
import { installMetricsSystem } from './network/metrics.js?v=4.14.119';
import { installSoundSystem } from './audio/sound.js?v=4.14.119';
import { installDiagnosticsSystem } from './platform/diagnostics.js?v=4.14.119';
import { installActorsSystem } from './play/actors.js?v=4.14.119';
import { installLobbySystem } from './ui/lobby.js?v=4.14.119';
import { installSnapshotSystem } from './network/snapshot.js?v=4.14.119';
import { installUpdatesSystem } from './platform/updates.js?v=4.14.119';
import { installEffectsSystem } from './engine/effects.js?v=4.14.119';
import { installRewardsSystem } from './play/rewards.js?v=4.14.119';
import { installTrajectorySystem } from './play/trajectory.js?v=4.14.119';
import { installDevicesSystem } from './input/devices.js?v=4.14.119';
import { installControllerNavigationSystem } from './input/controllerNavigation.js?v=4.14.119';
import { installChatSystem } from './ui/chat.js?v=4.14.119';
import { installMinimapSystem } from './ui/minimap.js?v=4.14.119';
import { installBenchmarkSystem } from './platform/benchmark.js?v=4.14.119';
import { installLifecycleSystem } from './platform/lifecycle.js?v=4.14.119';
import { installOverlaysSystem } from './ui/overlays.js?v=4.14.119';
import { installMenuSystem } from './ui/menu.js?v=4.14.119';
import { installFrameSystem } from './ui/frame.js?v=4.14.119';
import { installRoomsSystem } from './network/rooms.js?v=4.14.119';
import { installControllerSystem } from './input/controller.js?v=4.14.119';
import { installModelsSystem } from './engine/models.js?v=4.14.119';
import { installPreviewSystem } from './engine/preview.js?v=4.14.119';
import { installHandsSystem } from './engine/hands.js?v=4.14.119';
import { installGeometrySystem } from './engine/geometry.js?v=4.14.119';
import { installScenerySystem } from './world/scenery.js?v=4.14.119';
import { installTerrainSystem } from './world/terrain.js?v=4.14.119';
import { installBindingsSystem } from './ui/bindings.js?v=4.14.119';
import { installTouchSystem } from './input/touch.js?v=4.14.119';
import { installNavigationSystem } from './ui/navigation.js?v=4.14.119';
import { installAvatarsSystem } from './engine/avatars.js?v=4.14.119';
import { installEquipmentSystem } from './play/equipment.js?v=4.14.119';
import { installRewardEffectsSystem } from './engine/rewardEffects.js?v=4.14.119';
import { installLoopSystem } from './engine/loop.js?v=4.14.119';
import { installViewSystem } from './engine/view.js?v=4.14.119';
import { installReticleSystem } from './ui/reticle.js?v=4.14.119';
import { installActionsSystem } from './ui/actions.js?v=4.14.119';
// Allocate the per-session state before wiring callbacks. Keep the installation
// order and the state each module owns in one place.
const modules = {
  replaysSystem: installReplaysSystem,
  widgetsSystem: installWidgetsSystem,
  builderSystem: installBuilderSystem,
  preferencesSystem: installPreferencesSystem,
  mapsSystem: installMapsSystem,
  graphicsSystem: installGraphicsSystem,
  configSystem: installConfigSystem,
  librarySystem: installLibrarySystem,
  tuningSystem: installTuningSystem,
  rulesSystem: installRulesSystem,
  infectionSystem: installInfectionSystem,
  moonSystem: installMoonSystem,
  controlsSystem: installControlsSystem,
  loadoutSystem: installLoadoutSystem,
  adminSystem: installAdminSystem,
  identitySystem: installIdentitySystem,
  settingsSystem: installSettingsSystem,
  hudSystem: installHudSystem,
  connectionSystem: installConnectionSystem,
  sessionSystem: installSessionSystem,
  gearSystem: installGearSystem,
  matchSystem: installMatchSystem,
  playerSystem: installPlayerSystem,
  opticsSystem: installOpticsSystem,
  movementSystem: installMovementSystem,
  predictionSystem: installPredictionSystem,
  scoresSystem: installScoresSystem,
  feedbackSystem: installFeedbackSystem,
  traversalSystem: installTraversalSystem,
  combatSystem: installCombatSystem,
  metricsSystem: installMetricsSystem,
  soundSystem: installSoundSystem,
  diagnosticsSystem: installDiagnosticsSystem,
  actorsSystem: installActorsSystem,
  lobbySystem: installLobbySystem,
  snapshotSystem: installSnapshotSystem,
  updatesSystem: installUpdatesSystem,
  effectsSystem: installEffectsSystem,
  rewardsSystem: installRewardsSystem,
  trajectorySystem: installTrajectorySystem,
  devicesSystem: installDevicesSystem,
  controllerNavigationSystem: installControllerNavigationSystem,
  chatSystem: installChatSystem,
  minimapSystem: installMinimapSystem,
  benchmarkSystem: installBenchmarkSystem,
  lifecycleSystem: installLifecycleSystem,
  overlaysSystem: installOverlaysSystem,
  menuSystem: installMenuSystem,
  frameSystem: installFrameSystem,
  roomsSystem: installRoomsSystem,
  controllerSystem: installControllerSystem,
  modelsSystem: installModelsSystem,
  previewSystem: installPreviewSystem,
  handsSystem: installHandsSystem,
  geometrySystem: installGeometrySystem,
  scenerySystem: installScenerySystem,
  terrainSystem: installTerrainSystem,
  bindingsSystem: installBindingsSystem,
  touchSystem: installTouchSystem,
  navigationSystem: installNavigationSystem,
  avatarsSystem: installAvatarsSystem,
  equipmentSystem: installEquipmentSystem,
  rewardEffectsSystem: installRewardEffectsSystem,
  loopSystem: installLoopSystem,
  viewSystem: installViewSystem,
  reticleSystem: installReticleSystem,
  actionsSystem: installActionsSystem,
};

export function createRuntime(SOUND_CUES, options = {}) {
  const game = { SOUND_CUES };
  for (const name of Object.keys(modules)) game[name] = {};
  for (const install of Object.values(modules)) install(game, options);

  // The canvas and storage must exist before profile and screen restoration.
  game.widgetsSystem.createWidgetTree();
  game.preferencesSystem.openStorage();
  game.mapsSystem.loadWorld();
  game.controlsSystem.bindControls();
  game.loadoutSystem.populateChoices();
  game.adminSystem.populateTuningOptions();
  game.widgetsSystem.bindScreenReferences();

  // Restore identity and simulation state before starting any input handlers.
  game.identitySystem.loadProfile();
  game.settingsSystem.restoreMute();
  game.identitySystem.readRoomLink();
  game.sessionSystem.restoreTeam();
  game.gearSystem.restoreClasses();
  game.playerSystem.applyStartingGear();
  game.playerSystem.resetReadiness();
  game.snapshotSystem.resetRemoteNetworkTiming();
  game.connectionSystem.createSession();
  game.metricsSystem.enableNetworkDiagnostics();
  game.settingsSystem.loadSettings();
  game.soundSystem.createMixer();
  game.lobbySystem.prepareLobby();
  game.devicesSystem.configureInput();
  game.mapsSystem.restoreCustomMap();

  // Connect lifecycle callbacks only after all game systems are available.
  game.benchmarkSystem.registerBenchmark();
  game.overlaysSystem.createMatchMenus();
  game.lifecycleSystem.startSession();
  game.bindingsSystem.bindEvents();
  game.frameSystem.startInterface();
  game.soundSystem.indexCues();
  game.roomsSystem.createBrowser();
  game.avatarsSystem.watchMotionPreference();
  game.soundSystem.bindAudioGestures();
  game.builderSystem.registerEditor();
  game.loopSystem.start();
  return game;
}
