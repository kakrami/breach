import { installReplaysSystem } from './play/replays.js?v=3.0.3';
import { installWidgetsSystem } from './ui/widgets.js?v=3.0.3';
import { installBuilderSystem } from './editor/builder.js?v=3.0.3';
import { installPreferencesSystem } from './platform/preferences.js?v=3.0.3';
import { installMapsSystem } from './world/maps.js?v=3.0.3';
import { installGraphicsSystem } from './engine/graphics.js?v=3.0.3';
import { installConfigSystem } from './platform/config.js?v=3.0.3';
import { installLibrarySystem } from './editor/library.js?v=3.0.3';
import { installTuningSystem } from './play/tuning.js?v=3.0.3';
import { installRulesSystem } from './play/rules.js?v=3.0.3';
import { installInfectionSystem } from './modes/infection.js?v=3.0.3';
import { installMoonSystem } from './modes/moon.js?v=3.0.3';
import { installControlsSystem } from './ui/controls.js?v=3.0.3';
import { installLoadoutSystem } from './ui/loadout.js?v=3.0.3';
import { installAdminSystem } from './ui/admin.js?v=3.0.3';
import { installIdentitySystem } from './profile/identity.js?v=3.0.3';
import { installSettingsSystem } from './profile/settings.js?v=3.0.3';
import { installHudSystem } from './ui/hud.js?v=3.0.3';
import { installConnectionSystem } from './network/connection.js?v=3.0.3';
import { installSessionSystem } from './network/session.js?v=3.0.3';
import { installGearSystem } from './play/gear.js?v=3.0.3';
import { installMatchSystem } from './play/match.js?v=3.0.3';
import { installPlayerSystem } from './play/player.js?v=3.0.3';
import { installOpticsSystem } from './play/optics.js?v=3.0.3';
import { installMovementSystem } from './play/movement.js?v=3.0.3';
import { installPredictionSystem } from './network/prediction.js?v=3.0.3';
import { installScoresSystem } from './ui/scores.js?v=3.0.3';
import { installFeedbackSystem } from './ui/feedback.js?v=3.0.3';
import { installTraversalSystem } from './play/traversal.js?v=3.0.3';
import { installCombatSystem } from './play/combat.js?v=3.0.3';
import { installMetricsSystem } from './network/metrics.js?v=3.0.3';
import { installSoundSystem } from './audio/sound.js?v=3.0.3';
import { installDiagnosticsSystem } from './platform/diagnostics.js?v=3.0.3';
import { installActorsSystem } from './play/actors.js?v=3.0.3';
import { installLobbySystem } from './ui/lobby.js?v=3.0.3';
import { installSnapshotSystem } from './network/snapshot.js?v=3.0.3';
import { installUpdatesSystem } from './platform/updates.js?v=3.0.3';
import { installEffectsSystem } from './engine/effects.js?v=3.0.3';
import { installRewardsSystem } from './play/rewards.js?v=3.0.3';
import { installTrajectorySystem } from './play/trajectory.js?v=3.0.3';
import { installDevicesSystem } from './input/devices.js?v=3.0.3';
import { installControllerNavigationSystem } from './input/controllerNavigation.js?v=3.0.3';
import { installChatSystem } from './ui/chat.js?v=3.0.3';
import { installMinimapSystem } from './ui/minimap.js?v=3.0.3';
import { installBenchmarkSystem } from './platform/benchmark.js?v=3.0.3';
import { installLifecycleSystem } from './platform/lifecycle.js?v=3.0.3';
import { installOverlaysSystem } from './ui/overlays.js?v=3.0.3';
import { installMenuSystem } from './ui/menu.js?v=3.0.3';
import { installFrameSystem } from './ui/frame.js?v=3.0.3';
import { installRoomsSystem } from './network/rooms.js?v=3.0.3';
import { installControllerSystem } from './input/controller.js?v=3.0.3';
import { installModelsSystem } from './engine/models.js?v=3.0.3';
import { installPreviewSystem } from './engine/preview.js?v=3.0.3';
import { installHandsSystem } from './engine/hands.js?v=3.0.3';
import { installGeometrySystem } from './engine/geometry.js?v=3.0.3';
import { installScenerySystem } from './world/scenery.js?v=3.0.3';
import { installTerrainSystem } from './world/terrain.js?v=3.0.3';
import { installBindingsSystem } from './ui/bindings.js?v=3.0.3';
import { installTouchSystem } from './input/touch.js?v=3.0.3';
import { installMessagesSystem } from './network/messages.js?v=3.0.3';
import { installNavigationSystem } from './ui/navigation.js?v=3.0.3';
import { installAvatarsSystem } from './engine/avatars.js?v=3.0.3';
import { installEquipmentSystem } from './play/equipment.js?v=3.0.3';
import { installRewardEffectsSystem } from './engine/rewardEffects.js?v=3.0.3';
import { installLoopSystem } from './engine/loop.js?v=3.0.3';
import { installViewSystem } from './engine/view.js?v=3.0.3';
import { installReticleSystem } from './ui/reticle.js?v=3.0.3';
import { installActionsSystem } from './ui/actions.js?v=3.0.3';
import { installStatePacketsSystem } from './network/statePackets.js?v=3.0.3';
import { installInfectionPacketsSystem } from './network/infectionPackets.js?v=3.0.3';
import { installLobbyPacketsSystem } from './network/lobbyPackets.js?v=3.0.3';
import { installEventsPacketsSystem } from './network/eventsPackets.js?v=3.0.3';
export function createRuntime(SOUND_CUES, options = {}) {
  const game = {
    SOUND_CUES,
    replaysSystem: {},
    widgetsSystem: {},
    builderSystem: {},
    preferencesSystem: {},
    mapsSystem: {},
    graphicsSystem: {},
    configSystem: {},
    librarySystem: {},
    tuningSystem: {},
    rulesSystem: {},
    infectionSystem: {},
    moonSystem: {},
    controlsSystem: {},
    loadoutSystem: {},
    adminSystem: {},
    identitySystem: {},
    settingsSystem: {},
    hudSystem: {},
    connectionSystem: {},
    sessionSystem: {},
    gearSystem: {},
    matchSystem: {},
    playerSystem: {},
    opticsSystem: {},
    movementSystem: {},
    predictionSystem: {},
    scoresSystem: {},
    feedbackSystem: {},
    traversalSystem: {},
    combatSystem: {},
    metricsSystem: {},
    soundSystem: {},
    diagnosticsSystem: {},
    actorsSystem: {},
    lobbySystem: {},
    snapshotSystem: {},
    updatesSystem: {},
    effectsSystem: {},
    rewardsSystem: {},
    trajectorySystem: {},
    devicesSystem: {},
    controllerNavigationSystem: {},
    chatSystem: {},
    minimapSystem: {},
    benchmarkSystem: {},
    lifecycleSystem: {},
    overlaysSystem: {},
    menuSystem: {},
    frameSystem: {},
    roomsSystem: {},
    controllerSystem: {},
    modelsSystem: {},
    previewSystem: {},
    handsSystem: {},
    geometrySystem: {},
    scenerySystem: {},
    terrainSystem: {},
    bindingsSystem: {},
    touchSystem: {},
    messagesSystem: {},
    navigationSystem: {},
    avatarsSystem: {},
    equipmentSystem: {},
    rewardEffectsSystem: {},
    loopSystem: {},
    viewSystem: {},
    reticleSystem: {},
    actionsSystem: {},
    statePacketsSystem: {},
    infectionPacketsSystem: {},
    lobbyPacketsSystem: {},
    eventsPacketsSystem: {},
  };
  installReplaysSystem(game);
  installWidgetsSystem(game);
  installBuilderSystem(game);
  installPreferencesSystem(game);
  installMapsSystem(game);
  installGraphicsSystem(game);
  installConfigSystem(game, options);
  installLibrarySystem(game);
  installTuningSystem(game);
  installRulesSystem(game);
  installInfectionSystem(game);
  installMoonSystem(game);
  installControlsSystem(game);
  installLoadoutSystem(game);
  installAdminSystem(game);
  installIdentitySystem(game);
  installSettingsSystem(game);
  installHudSystem(game);
  installConnectionSystem(game);
  installSessionSystem(game);
  installGearSystem(game);
  installMatchSystem(game);
  installPlayerSystem(game);
  installOpticsSystem(game);
  installMovementSystem(game);
  installPredictionSystem(game);
  installScoresSystem(game);
  installFeedbackSystem(game);
  installTraversalSystem(game);
  installCombatSystem(game);
  installMetricsSystem(game);
  installSoundSystem(game);
  installDiagnosticsSystem(game);
  installActorsSystem(game);
  installLobbySystem(game);
  installSnapshotSystem(game);
  installUpdatesSystem(game);
  installEffectsSystem(game);
  installRewardsSystem(game);
  installTrajectorySystem(game);
  installDevicesSystem(game);
  installControllerNavigationSystem(game);
  installChatSystem(game);
  installMinimapSystem(game);
  installBenchmarkSystem(game);
  installLifecycleSystem(game);
  installOverlaysSystem(game);
  installMenuSystem(game);
  installFrameSystem(game);
  installRoomsSystem(game);
  installControllerSystem(game);
  installModelsSystem(game);
  installPreviewSystem(game);
  installHandsSystem(game);
  installGeometrySystem(game);
  installScenerySystem(game);
  installTerrainSystem(game);
  installBindingsSystem(game);
  installTouchSystem(game);
  installMessagesSystem(game);
  installNavigationSystem(game);
  installAvatarsSystem(game);
  installEquipmentSystem(game);
  installRewardEffectsSystem(game);
  installLoopSystem(game);
  installViewSystem(game);
  installReticleSystem(game);
  installActionsSystem(game);
  installStatePacketsSystem(game);
  installInfectionPacketsSystem(game);
  installLobbyPacketsSystem(game);
  installEventsPacketsSystem(game);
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
  return game;
}
