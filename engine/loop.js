import { advanceDrive } from '../locomotion.js?v=3.1.0';
import { CROUCH_HEIGHT } from '../game-config.js?v=3.1.0';
import { MATCH_STATUS, matchAllowsMovement } from '../gameplay-phase.js?v=3.1.0';
import { MAX_PLAYER_PHYSICS_STEP_SEC, traversalPose } from '../movement-model.js?v=3.1.0';
export function installLoopSystem({
  frameSystem,
  replaysSystem,
  widgetsSystem,
  builderSystem,
  mapsSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  moonSystem,
  hudSystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  scoresSystem,
  traversalSystem,
  combatSystem,
  metricsSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  snapshotSystem,
  effectsSystem,
  rewardsSystem,
  trajectorySystem,
  devicesSystem,
  chatSystem,
  benchmarkSystem,
  lifecycleSystem,
  overlaysSystem,
  modelsSystem,
  previewSystem,
  scenerySystem,
  avatarsSystem,
  equipmentSystem,
  rewardEffectsSystem,
  loopSystem,
  viewSystem,
  reticleSystem,
}) {
  function renderReplayFrame(now = performance.now()) {
    scenerySystem.updateShadows();
    overlaysSystem.drawHud(now);
    graphicsSystem.renderer.autoClear = true;
    graphicsSystem.renderer.render(graphicsSystem.scene, graphicsSystem.camera);
    graphicsSystem.renderer.autoClear = false;
    graphicsSystem.renderer.clearDepth();
    graphicsSystem.renderer.render(hudSystem.hudScene, hudSystem.hudCamera);
    graphicsSystem.renderer.autoClear = true;
  }
  // A single clock drives menus, input, the editor, live play and replay.
  // Queue the next tick first so an exception cannot stop the clock.
  let previous = null,
    started = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = previous === null ? 0 : Math.max(0, (now - previous) / 1000);
    previous = now;
    try {
      frameSystem.nativeRenderer.tick();
    } finally {
      if (graphicsSystem.engineReady) runGameFrame(elapsed);
      else devicesSystem.updateGamepadInput(Math.min(0.1, elapsed));
    }
  }
  function start() {
    if (started) return;
    started = true;
    requestAnimationFrame(frame);
  }
  function resetClock() {
    previous = null;
  }
  function runGameFrame(rawFrameDt) {
    const sampleAt = benchmarkSystem.benchmark.active ? performance.now() : null;
    if (sampleAt !== null) {
      if (
        benchmarkSystem.benchmark.active.meta &&
        (matchSystem.matchState.status === MATCH_STATUS.ENDED || !lifecycleSystem.shell.inMatch)
      )
        benchmarkSystem.benchmark.finish('match ended');
      else if (!lifecycleSystem.shell.canPlay || replaysSystem.replayPlayback || widgetsSystem.tree.hidden)
        benchmarkSystem.benchmark.suspend();
    }
    const frameDt = Math.min(rawFrameDt, tuningSystem.CLIENT_MAX_FRAME_SEC);
    metricsSystem.recordNetFrame(rawFrameDt);
    devicesSystem.updateGamepadInput(frameDt);
    previewSystem.updateLoadoutPreviewFrame(performance.now(), Math.min(rawFrameDt, 0.1));
    if (lifecycleSystem.shell.inBuilder && builderSystem.builderSession) {
      if (!widgetsSystem.tree.hidden) builderSystem.frameBuilderRuntime(frameDt);
      return;
    }
    if (!lifecycleSystem.shell.inMatch || widgetsSystem.tree.hidden || connectionSystem.rejoin) return;
    // Hold before the next physics pass. Only poll for an authoritative
    // pose during recovery on servers that advertise movement sync.
    if (connectionSystem.movementWatch.held) {
      connectionSystem.maintainNetwork();
      return;
    }
    if (lifecycleSystem.shell.canPlay && playerSystem.hp > 0 && matchAllowsMovement(matchSystem.matchState)) {
      const ageMs = connectionSystem.movementWatch.check(performance.now(), rawFrameDt * 1000);
      if (ageMs) {
        connectionSystem.holdPing = null;
        const info = {
          ageMs,
          offlineHint: navigator.onLine === false,
        };
        metricsSystem.netDiagEvent('prediction_hold', info);
        benchmarkSystem.benchmark.connection({
          type: 'prediction_hold',
          ...info,
        });
        lifecycleSystem.shell.beginConnection('Checking connection…');
        connectionSystem.maintainNetwork();
        return;
      }
    }
    if (replaysSystem.replayPlayback) {
      connectionSystem.updatePausedNetwork();
      replaysSystem.updateReplayPlayback(Math.min(frameDt, 0.1), performance.now());
      if (replaysSystem.replayPlayback) renderReplayFrame(performance.now());
      return;
    }
    if (lifecycleSystem.shell.canPlay) {
      // Keep prediction caught up without a fixed-step backlog. A render hitch used
      // to trigger as many as 18 collision/physics passes in the very next frame,
      // which turned one missed frame into a repeating hitch. Normal elapsed time
      // is now divided into at most four bounded substeps; only extreme suspended
      // frames are clipped and the server correction path handles that recovery.
      const steps = Math.max(
        1,
        Math.min(
          tuningSystem.CLIENT_MAX_SIM_STEPS,
          Math.ceil(frameDt / (tuningSystem.CLIENT_FIXED_STEP_SEC * 1.35)),
        ),
      );
      const stepDt = Math.min(MAX_PLAYER_PHYSICS_STEP_SEC, frameDt / steps);
      for (let i = 0; i < steps; i++) updateGameSimulation(stepDt);
      updateGameFrame(Math.min(frameDt, MAX_PLAYER_PHYSICS_STEP_SEC), Math.min(frameDt, 0.1));
    } else connectionSystem.updatePausedNetwork();
    const visualDt = Math.min(frameDt, 0.1);
    avatarsSystem.updateAim(visualDt);
    avatarsSystem.updateRemoteVisuals(visualDt);
    replaysSystem.captureReplayFrame();
    replaysSystem.maybeStartPendingReplay(performance.now());
    if (replaysSystem.replayPlayback) {
      benchmarkSystem.benchmark.suspend();
      replaysSystem.updateReplayPlayback(0, performance.now());
      if (replaysSystem.replayPlayback) renderReplayFrame(performance.now());
      return;
    }
    opticsSystem.updateThermalOpticWorld();
    reticleSystem.syncThermalOpticSignatures();
    viewSystem.updateWeaponView(visualDt);
    modelsSystem.updateGameplayLaserBeams(performance.now());
    // Cosmetic systems are fault-contained from the gameplay/simulation path.
    // A malformed transient effect must be discarded rather than poisoning every
    // following render frame and making the match appear frozen.
    try {
      effectsSystem.updateBullets(visualDt);
    } catch (error) {
      console.error('Tracer update failed; clearing transient tracers.', error);
      effectsSystem.clearBullets();
    }
    try {
      effectsSystem.updateRocketTrailPuffs(visualDt);
    } catch (error) {
      console.error('Rocket trail update failed; clearing transient rocket smoke.', error);
      effectsSystem.clearRocketTrailPuffs();
    }
    try {
      effectsSystem.updateThrowables(visualDt);
    } catch (error) {
      console.error('Throwable visual update failed; clearing transient throwables.', error);
      effectsSystem.clearThrowables();
    }
    try {
      effectsSystem.updateSceneWeather(visualDt);
    } catch (error) {
      console.error('Environment effect update failed.', error);
      effectsSystem.clearSceneEffects();
    }
    try {
      effectsSystem.updateSmokeClouds(visualDt);
    } catch (error) {
      console.error('Smoke visual update failed; clearing transient smoke FX.', error);
      effectsSystem.clearSmokeClouds();
    }
    try {
      rewardEffectsSystem.updateKillstreakFx(visualDt);
    } catch (error) {
      console.error('Killstreak visual update failed; clearing transient killstreak FX.', error);
      rewardEffectsSystem.clearKillstreakFx();
    }
    trajectorySystem.updateEquipmentTrajectory();
    diagnosticsSystem.captureGameplayDiagnostics(rawFrameDt, performance.now());
    // Draw the 2D HUD texture before the compositing pass so visual state and the
    // world frame are presented together.
    const renderNow = performance.now(),
      showMatchCanvas =
        lifecycleSystem.shell.canPlay ||
        (lifecycleSystem.shell.inMatch &&
          !lifecycleSystem.shell.paused &&
          !lifecycleSystem.shell.panel &&
          (scoresSystem.scoreboardOpen ||
            infectionSystem.infectionBuying() ||
            playerSystem.hp <= 0 ||
            !matchAllowsMovement(matchSystem.matchState) ||
            !!rewardsSystem.killstreakTargeting));
    if (showMatchCanvas) overlaysSystem.drawHud(renderNow);
    const endTimer =
      sampleAt === null ? null : benchmarkSystem.benchmark.beginRender(graphicsSystem.renderer, sampleAt);
    try {
      graphicsSystem.renderer.autoClear = true;
      graphicsSystem.renderer.render(graphicsSystem.scene, graphicsSystem.camera);
      if (showMatchCanvas) {
        graphicsSystem.renderer.autoClear = false;
        graphicsSystem.renderer.clearDepth();
        graphicsSystem.renderer.render(hudSystem.hudScene, hudSystem.hudCamera);
        graphicsSystem.renderer.autoClear = true;
      }
    } finally {
      endTimer?.();
    }
    if (sampleAt !== null && benchmarkSystem.benchmark.active) {
      if (
        !lifecycleSystem.shell.canPlay ||
        !matchAllowsMovement(matchSystem.matchState) ||
        playerSystem.hp <= 0 ||
        chatSystem.chatOpen ||
        scoresSystem.scoreboardOpen ||
        infectionSystem.infectionBuying() ||
        rewardsSystem.killstreakTargeting ||
        replaysSystem.replayPending ||
        !graphicsSystem.graphicsContextAvailable ||
        connectionSystem.socket?.readyState !== WebSocket.OPEN
      ) {
        benchmarkSystem.benchmark.suspend();
      } else {
        const meta = benchmarkSystem.benchmark.active.meta;
        if (
          meta &&
          (meta.width !== graphicsSystem.renderer.domElement.width ||
            meta.height !== graphicsSystem.renderer.domElement.height)
        )
          benchmarkSystem.benchmark.finish('resolution changed');
        else
          benchmarkSystem.benchmark.frame(
            sampleAt,
            benchmarkSystem.benchmarkMetadata,
            renderNow,
            performance.now(),
          );
      }
    }
  }
  function updateGameSimulation(dt) {
    const now = performance.now();
    equipmentSystem.updateCombatAction(now);
    if (playerSystem.hp > 0) {
      if (rewardsSystem.killstreakTargeting || matchSystem.serverNow() < rewardsSystem.killstreakControlUntil) {
        playerSystem.moveVelocityX = playerSystem.moveVelocityZ = 0;
        combatSystem.clearFireInput();
        movementSystem.cancelSprint();
        return;
      }
      rewardEffectsSystem.applyEarthquakeAimPull(dt);
      movementSystem.updateCrouchState(dt);
      movementSystem.updateMovement(dt);
      combatSystem.updateFireControl(now);
    }
  }
  function updateGameFrame(dt, viewDt = dt) {
    snapshotSystem.localDrive =
      playerSystem.hp > 0 && !traversalSystem.traversal && !traversalSystem.ladderState
        ? advanceDrive(
            snapshotSystem.localDrive,
            movementSystem.position,
            playerSystem.yaw,
            viewDt,
            !playerSystem.onGround,
            movementSystem.crouchBlend,
            movementSystem.slideViewBlend,
          )
        : null;
    movementSystem.slideViewBlend = playerSystem.expFollow(
      movementSystem.slideViewBlend,
      movementSystem.sliding ? 1 : 0,
      16,
      viewDt,
    );
    const now = performance.now();
    infectionSystem.updateInfectionPresentation();
    infectionSystem.infectionVisuals.update({
      G: graphicsSystem.THREE,
      world: graphicsSystem.scene,
      view: graphicsSystem.camera,
      active: rulesSystem.currentGameMode() === 'infection' && lifecycleSystem.shell.inMatch,
      alive: playerSystem.hp > 0 && !traversalSystem.traversal,
      state: {
        ...infectionSystem.localInfection,
        infected: infectionSystem.localInfected,
      },
      remotes: actorsSystem.remotes,
      actorStates: infectionSystem.infectionActorStates,
      now: matchSystem.serverNow(),
      shotAt: infectionSystem.clawStrikeAt,
    });
    infectionSystem.infectionVisuals.effects(infectionSystem.infectionEffectData);
    moonSystem.updateMoonSupply();
    predictionSystem.updateCorrectionView(dt);
    combatSystem.updateAimRecoil(dt);
    opticsSystem.updateSniperBreathing(dt, now);
    const deathP =
        playerSystem.hp <= 0
          ? graphicsSystem.THREE.MathUtils.clamp((now - (soundSystem.deathAnimStartedAt || now)) / 700, 0, 1)
          : 0,
      deathEase = deathP * deathP * (3 - 2 * deathP),
      viewY = movementSystem.updateViewVertical(dt),
      stanceEase = playerSystem.smoothstep01(movementSystem.crouchBlend),
      traversePose = traversalSystem.traversal ? traversalPose(traversalSystem.traversal, now) : null,
      traverseWave = traversePose ? Math.sin(Math.PI * traversePose.progress) : 0;
    const stanceHeight = graphicsSystem.THREE.MathUtils.lerp(
      mapsSystem.PLAYER_HEIGHT,
      CROUCH_HEIGHT,
      stanceEase,
    );
    let cameraY =
      viewY +
      stanceHeight -
      0.42 * deathEase -
      movementSystem.slideViewBlend * 0.13 +
      rewardsSystem.ufoLocalLift;
    if (traversePose) {
      // Traversal is a deterministic forced path. Prediction-correction offsets
      // from the previous free-movement frame must not shift the camera sideways
      // into a wall/window frame. Duck the first-person eye through the opening
      // and also respect the exact portal ceiling supplied by collision geometry.
      const duck =
        traversalSystem.traversal?.role === 'window'
          ? 0.24
          : traversalSystem.traversal?.mode === 'mantle'
            ? 0.15
            : 0.11;
      cameraY -= duck * traverseWave;
      if (
        traversalSystem.traversal?.viewMaxY != null &&
        Number.isFinite(Number(traversalSystem.traversal.viewMaxY))
      )
        cameraY = Math.min(cameraY, Number(traversalSystem.traversal.viewMaxY));
    }
    const cameraCorrectionX =
        traversalSystem.traversal || traversalSystem.ladderState ? 0 : predictionSystem.correctionViewX,
      cameraCorrectionZ =
        traversalSystem.traversal || traversalSystem.ladderState ? 0 : predictionSystem.correctionViewZ,
      quake = playerSystem.hp > 0 ? rewardEffectsSystem.activeEarthquakeVisual() : null,
      quakeP = quake
        ? graphicsSystem.THREE.MathUtils.clamp(
            (matchSystem.serverNow() - quake.start) / Math.max(1, quake.end - quake.start),
            0,
            1,
          )
        : 0,
      quakeFade = quake
        ? (avatarsSystem.reduceMotion?.matches ? 0.15 : 1) *
          Math.min(1, quakeP / 0.06, Math.max(0, (1 - quakeP) / 0.12))
        : 0,
      quakeSeed = Number(quake?.seed) || 0,
      quakeX = quakeFade * (Math.sin(now * 0.047 + quakeSeed * 0.01) * 0.115 + Math.sin(now * 0.096) * 0.05),
      quakeY = quakeFade * (Math.sin(now * 0.064 + 1.4) * 0.082),
      quakeZ = quakeFade * (Math.cos(now * 0.043 + quakeSeed * 0.013) * 0.115);
    graphicsSystem.camera.position.set(
      movementSystem.position.x + cameraCorrectionX + quakeX,
      cameraY + quakeY,
      movementSystem.position.z + cameraCorrectionZ + quakeZ,
    );
    const liveYaw = movementSystem.effectiveAimYaw(),
      deathYaw = Number.isFinite(opticsSystem.deathViewTargetYaw)
        ? opticsSystem.deathViewStartYaw +
          viewSystem.normalizeAngle(opticsSystem.deathViewTargetYaw - opticsSystem.deathViewStartYaw) *
            deathEase
        : opticsSystem.deathViewStartYaw;
    graphicsSystem.camera.rotation.y = playerSystem.hp <= 0 ? deathYaw : liveYaw;
    const livePitch = predictionSystem.effectiveAimPitch(),
      deathPitch = graphicsSystem.THREE.MathUtils.clamp(
        opticsSystem.deathViewStartPitch + 0.1 * deathEase,
        -1.4,
        1.4,
      );
    graphicsSystem.camera.rotation.x = graphicsSystem.THREE.MathUtils.clamp(
      (playerSystem.hp <= 0 ? deathPitch : livePitch) -
        0.045 * traverseWave +
        quakeFade * Math.sin(now * 0.057) * 0.028,
      -1.4,
      1.4,
    );
    graphicsSystem.camera.rotation.z =
      0.72 * deathEase +
      (playerSystem.hp > 0
        ? effectsSystem.explosionVisualRoll(now) * (avatarsSystem.reduceMotion?.matches ? 0.15 : 1)
        : 0) +
      quakeFade * Math.sin(now * 0.039 + quakeSeed * 0.005) * 0.052;
    connectionSystem.maintainNetwork();
  }
  Object.assign(loopSystem, { start, resetClock, updateGameFrame });
}
