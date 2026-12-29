import {terrainApron} from '../world/terrain-apron.js?v=4.14.130';
import {devourerCameraPose} from '../devourer-visual.js?v=4.14.130';
import { advanceSoccerLaunch } from '../soccer-launch.js?v=4.14.130';
import { traversalPresentation } from '../traversal-presentation.js?v=4.14.130';
import { movementClock } from '../character-motion.js?v=4.14.130';
import { advanceDrive } from '../locomotion.js?v=4.14.130';
import { CROUCH_HEIGHT, NULLIFIER as N } from '../game-config.js?v=4.14.130';
import { MATCH_STATUS, matchAllowsMovement } from '../gameplay-phase.js?v=4.14.130';
import { MAX_PLAYER_PHYSICS_STEP_SEC, traversalPose } from '../movement-model.js?v=4.14.130';
export function installLoopSystem({
  terrainSystem,frameSystem,
  settingsSystem,
  identitySystem,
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
  let dedicatedHudThisFrame = false, adaptiveEligibleThisFrame = false, wormCamera, wormCameraLift=0, wormCameraAt=0, wormCameraId;
  // Prepare once before the HUD so the scene and all projected labels agree.
  function prepareAerialView(t){
    const g=graphicsSystem,cam=wormCamera||=new g.THREE.PerspectiveCamera(58,g.camera.aspect,.25,360);
    const fx=effectsSystem.killstreakFx.find(v=>v.type===t.kind&&v.id===t.devourerId);
    const pos=fx?.root.position,remaining=Math.max(0,t.readyAt-matchSystem.serverNow());
    const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const u=Math.min(1,remaining/2100),intro=t.breakUntil?1:reduced?Number(remaining>0):u*u*(3-2*u);
    const yaw=t.breakUntil?t.viewYaw+.75:t.viewYaw+intro*(reduced?.85:.32+1.26*remaining/N.arrival);
    const x=pos?.x??t.wx,z=pos?.z??t.wz,y=pos?.y??t.wy;
    // Arrival and breakup use exterior framing. Once aboard,
    // looking changes the orientation without moving the viewpoint.
    cam.aspect=g.camera.aspect;cam.updateProjectionMatrix();
    cam.position.set(x+Math.sin(yaw)*15.5*intro,y-1.2+8*intro,z+Math.cos(yaw)*15.5*intro);
    cam.rotation.set(t.viewPitch*(1-intro)-Math.atan2(6.8,15.5)*intro,yaw,0,'YXZ');
    cam.updateMatrixWorld();
    t.cam=cam;t.aerialRoot=fx?.root;t.showArrival=reduced?remaining>0:intro>=.34;
  }
  function renderMatchWorld(){
    const t=rewardsSystem.killstreakTargeting;
    if(t?.devourerId){
      const g=graphicsSystem,base=g.camera,cam=wormCamera||=(new g.THREE.PerspectiveCamera(58,base.aspect,.25,360));
      if(t.kind==='nullifier'){
        const craft=t.aerialRoot,showCraft=craft?.visible;
        if(craft&&!t.showArrival)craft.visible=false;
        g.audioListenerCamera=cam;
        const visible=base.visible;base.visible=false;
        const wall=terrainSystem.arenaWall,wasVisible=wall?.visible;
        const ground=scenerySystem.terrain;
        const apron=ground && (ground.aerialSkirt ??= terrainApron(g.THREE,ground));
        if(ground?.aerialIR)ground.aerialIR.value=1;
        if(apron)apron.visible=true;
        if(wall)wall.visible=false;
        try{g.renderer.render(g.scene,cam);}finally{if(ground?.aerialIR)ground.aerialIR.value=0;if(craft)craft.visible=showCraft;if(apron)apron.visible=false;base.visible=visible;if(wall)wall.visible=wasVisible;}
        return;
      }
      const f=effectsSystem.killstreakFx.find(v=>v.type===t.kind&&v.id===t.devourerId);
      const x=f?.root.position.x??t.wx,z=f?.root.position.z??t.wz,y=f?.root.position.y??mapsSystem.terrainHeight(x,z);
      const pose=devourerCameraPose(x,y,z,t.viewYaw,Math.max(.48,t.viewPitch));
      t.senseYaw=Math.atan2(pose.position[0]-pose.look[0],pose.position[2]-pose.look[2]);
      // Overhead chase camera: clear the obstacle vertically instead of snapping inward.
      const from=[x,y+12,z],hit=trajectorySystem.trajectoryCollision?.firstHitT(...from,...pose.position,.12);
      const now=performance.now();
      if(wormCameraId!==t.devourerId){wormCameraId=t.devourerId;wormCameraLift=0;wormCameraAt=now;}
      const elapsed=Math.min(.1,Math.max(0,(now-wormCameraAt)/1000));wormCameraAt=now;
      wormCameraLift+=((hit!=null?8:0)-wormCameraLift)*(1-Math.exp(-elapsed*5));
      pose.position[1]+=wormCameraLift;
      pose.position[1]=Math.max(pose.position[1],mapsSystem.terrainHeight(pose.position[0],pose.position[2])+1.4);
      cam.aspect=base.aspect;cam.updateProjectionMatrix();
      cam.position.set(...pose.position);cam.lookAt(...pose.look);
      g.audioListenerCamera=cam;
      const visible=base.visible;base.visible=false;
      try{g.renderer.render(g.scene,cam);}finally{base.visible=visible;}
    }else {graphicsSystem.audioListenerCamera=null;graphicsSystem.renderer.render(graphicsSystem.scene,graphicsSystem.camera);}
  }
  function compositeHud() {
    dedicatedHudThisFrame = !!hudSystem.hudCanvas;
    if (dedicatedHudThisFrame) return;
    graphicsSystem.renderer.autoClear = false;
    graphicsSystem.renderer.clearDepth();
    graphicsSystem.renderer.render(hudSystem.hudScene, hudSystem.hudCamera);
    graphicsSystem.renderer.autoClear = true;
  }
  function drawReplayWorld(){graphicsSystem.renderer.render(graphicsSystem.scene,graphicsSystem.camera);}
  function renderReplayFrame(now = performance.now()) {
    if (lifecycleSystem.shell.owner !== 'replay') return;
    scenerySystem.updateShadows();
    overlaysSystem.drawHud(now);
    graphicsSystem.renderer.autoClear = true;
    rewardEffectsSystem.withAtmosphere(drawReplayWorld);
    compositeHud();
  }
  // A single clock drives menus, input, the editor, live play and replay.
  // Queue the next tick first so an exception cannot stop the clock.
  const clock = movementClock();
  let previous = null,
    started = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const callbackStart=performance.now();
    const elapsed = previous === null ? 0 : Math.max(0, (now - previous) / 1000);
    previous = now;
    const ownerAtTick = lifecycleSystem.shell.owner;
    try {
      frameSystem.nativeRenderer.tick();
    } finally {
      if (graphicsSystem.engineReady) {
        dedicatedHudThisFrame = adaptiveEligibleThisFrame = false;
        measured=false;
        try { runGameFrame(elapsed,now,callbackStart); }
        finally {
          if(!measured)diagnosticsSystem.gameplay?.pause(lifecycleSystem.shell.inMatch);
          // A controller action can change the surface after the native pass.
          if (ownerAtTick !== lifecycleSystem.shell.owner) frameSystem.nativeRenderer.render();
          hudSystem.setDedicatedHudVisible(dedicatedHudThisFrame && !widgetsSystem.tree.hidden);
          graphicsSystem.sampleAdaptiveFrame(elapsed, adaptiveEligibleThisFrame);
        }
      }
      else devicesSystem.updateGamepadInput(Math.min(0.1, elapsed));
    }
  }
  function start() {
    if (started) return;
    started = true;
    requestAnimationFrame(frame);
  }
  function resetClock() {
    clock.reset();
    previous = null;
  }
  let measured=false;
  function runGameFrame(rawFrameDt,raf,callbackStart) {
    if(!rewardsSystem.killstreakTargeting?.devourerId||replaysSystem.replayPlayback)graphicsSystem.audioListenerCamera=null;
    soundSystem.updateAmbience(performance.now());
    if(matchSystem.matchState.status==='warmup' && lifecycleSystem.shell.inMatch && !lifecycleSystem.shell.connecting){
      const sec=Math.ceil((matchSystem.matchState.warmupEndsAt-matchSystem.serverNow())/1000);
      if(sec>0&&sec<=3&&sec!==soundSystem.lastCountdown&&!widgetsSystem.tree.hidden){
        const session=matchSystem.matchState.sessionId;
        soundSystem.playSoundCue?.('ui_countdown',.67,{valid:()=>lifecycleSystem.shell.inMatch&&!lifecycleSystem.shell.connecting&&
          matchSystem.matchState.sessionId===session&&matchSystem.matchState.status==='warmup'&&
          Math.ceil((matchSystem.matchState.warmupEndsAt-matchSystem.serverNow())/1000)===sec});
      }
      soundSystem.lastCountdown=sec;
    }else soundSystem.lastCountdown=null;
    if (!lifecycleSystem.shell.inMatch || widgetsSystem.tree.hidden || connectionSystem.rejoin ||
        connectionSystem.movementWatch.held || replaysSystem.replayPlayback)
      rewardEffectsSystem.pauseDevourerAudio?.();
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
    replaysSystem.retryReplayRelease?.();
    if(lifecycleSystem.shell.canPlay&&rewardsSystem.killstreakTargeting?.devourerId)rewardsSystem.updateDevourerInput?.(frameDt);
    if(rewardsSystem.killstreakTargeting?.pendingWorm&&performance.now()-rewardsSystem.killstreakTargeting.requestedAt>4500)rewardsSystem.finishDevourerControl?.();
    const supplyHeld = lifecycleSystem.shell.canPlay && !widgetsSystem.tree.hidden && !chatSystem.chatOpen &&
      !scoresSystem.scoreboardOpen && !replaysSystem.replayPlayback && !rewardsSystem.killstreakTargeting &&
      (movementSystem.keys.has('KeyE') || devicesSystem.touchRoleActive('supply-claim') ||
        (devicesSystem.controllerInputActive() && devicesSystem.supplyClaimHeld));
    rewardEffectsSystem.updateSupplyHold?.(supplyHeld, connectionSystem.send);

    const previews=frameSystem.nativeRenderer.visiblePreviews;
    if(previews?.size && !widgetsSystem.tree.hidden && !replaysSystem.replayPresentation?.())
      previewSystem.updateLoadoutPreviewFrame(performance.now(), Math.min(rawFrameDt, 0.1),previews);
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
        metricsSystem.netDiag.lastConnectionReason='movement receipt delayed';
        lifecycleSystem.shell.beginConnection('Connection delayed…');
        connectionSystem.maintainNetwork();
        return;
      }
    }
    if (replaysSystem.replayPlayback) {
      connectionSystem.updatePausedNetwork();
      if (lifecycleSystem.shell.owner !== 'replay') return;
      replaysSystem.updateReplayPlayback(Math.min(frameDt, 0.1), performance.now());
      if (replaysSystem.replayPlayback) renderReplayFrame(performance.now());
      return;
    }
    if(playerSystem.hp<=0 && rewardsSystem.killstreakTargeting?.devourerId)rewardsSystem.finishDevourerControl?.();
    if (lifecycleSystem.shell.canPlay) {
      clock.advance(frameDt, updateGameSimulation);
      updateGameFrame(Math.min(frameDt, MAX_PLAYER_PHYSICS_STEP_SEC), Math.min(frameDt, 0.1));
    } else {
      clock.reset();
      // The post-roll owns input, but its camera still follows the local animation.
      if (playerSystem.hp<=0 && replaysSystem.replayPending && lifecycleSystem.shell.owner==='replay')
        updateCamera(Math.min(frameDt,.1),performance.now());
      connectionSystem.updatePausedNetwork();
    }
    const visualDt = Math.min(frameDt, 0.1);
    avatarsSystem.updateAim(visualDt);
    avatarsSystem.updateRemoteVisuals(visualDt);
    replaysSystem.captureReplayFrame();
    if (lifecycleSystem.shell.owner === 'replay') replaysSystem.maybeStartPendingReplay(performance.now());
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
      owner = lifecycleSystem.shell.owner,
      showMatchCanvas = owner === 'replay' || owner === 'results' || (owner === 'match' && (
        lifecycleSystem.shell.canPlay ||
        (lifecycleSystem.shell.inMatch &&
          !lifecycleSystem.shell.paused &&
          !lifecycleSystem.shell.panel &&
          (scoresSystem.scoreboardOpen ||
            infectionSystem.infectionBuying() ||
            playerSystem.hp <= 0 ||
            !matchAllowsMovement(matchSystem.matchState) ||
            !!rewardsSystem.killstreakTargeting))));
    const aerial=rewardsSystem.killstreakTargeting;
    if(aerial?.kind==='nullifier'&&aerial.devourerId)prepareAerialView(aerial);
    if (showMatchCanvas) overlaysSystem.drawHud(renderNow);
    const hudEnd=performance.now(), trace=diagnosticsSystem.gameplay;
    measured=!!trace && lifecycleSystem.shell.canPlay && matchSystem.matchState.status==='active' &&
      playerSystem.hp>0 && !lifecycleSystem.shell.panel && !chatSystem.chatOpen && !scoresSystem.scoreboardOpen;
    const endTimer = sampleAt!==null ? benchmarkSystem.benchmark.beginRender(graphicsSystem.renderer,sampleAt)
      : measured ? trace.beginGpu(graphicsSystem.renderer,hudEnd,!!identitySystem.performanceConsole) : null;
    try {
      graphicsSystem.renderer.autoClear = true;
      rewardEffectsSystem.withAtmosphere(renderMatchWorld);
      // The next HUD pass resets renderer.info on fixed presets.
      const world=graphicsSystem.renderer.info?.render;
      if(world){
        const sample=graphicsSystem.worldStats??={};
        sample.calls=world.calls;
        sample.triangles=world.triangles;
        sample.width=graphicsSystem.renderer.domElement.width;
        sample.height=graphicsSystem.renderer.domElement.height;
      }
      metricsSystem.recordRenderedFrame();
      if (showMatchCanvas) compositeHud();
    } finally {
      endTimer?.();
    }
    if(measured)trace.frame(rawFrameDt,raf,callbackStart,renderNow,hudEnd,performance.now(),
      graphicsSystem,actorsSystem,mapsSystem.currentMapId,matchSystem.matchState.mode,
      settingsSystem.playerSettings.graphics,devicesSystem.activeInputMode,metricsSystem.netDiag);
    adaptiveEligibleThisFrame =
      lifecycleSystem.shell.canPlay &&
      matchAllowsMovement(matchSystem.matchState) &&
      playerSystem.hp > 0 &&
      !chatSystem.chatOpen &&
      !scoresSystem.scoreboardOpen &&
      !infectionSystem.infectionBuying() &&
      !rewardsSystem.killstreakTargeting &&
      !replaysSystem.replayPending &&
      !widgetsSystem.tree.hidden &&
      graphicsSystem.graphicsContextAvailable &&
      connectionSystem.socket?.readyState === WebSocket.OPEN &&
      sampleAt === null;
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
      if (
        rewardsSystem.killstreakTargeting ||
        matchSystem.serverNow() < rewardsSystem.killstreakControlUntil
      ) {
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
    updateCamera(dt,now);
    connectionSystem.maintainNetwork();
  }
  function updateCamera(dt,now) {
    const style=playerSystem.fall;
    const quiet=avatarsSystem.reduceMotion?.matches;
    const deathP =
        playerSystem.hp <= 0 && !rewardsSystem.ufoLocalDeath
          ? graphicsSystem.THREE.MathUtils.clamp((now - (soundSystem.deathAnimStartedAt || now)) / (style?.ms || 700), 0, 1)
          : 0,
      deathEase = deathP * deathP * (3 - 2 * deathP),
      viewY = movementSystem.updateViewVertical(dt),
      stanceEase = playerSystem.smoothstep01(movementSystem.crouchBlend),
      traversePose = traversalSystem.traversal ? traversalPose(traversalSystem.traversal, now) : null,
      traverseView = traversePose ? traversalPresentation(traversalSystem.traversal,traversePose.progress) : null;
    const stanceHeight = graphicsSystem.THREE.MathUtils.lerp(
      mapsSystem.PLAYER_HEIGHT,
      CROUCH_HEIGHT,
      stanceEase,
    );
    let cameraY =
      viewY +
      stanceHeight -
      Math.max(0,stanceHeight-(quiet ? 1.09 : .57)) * deathEase -
      movementSystem.slideViewBlend * 0.13 +
      rewardsSystem.ufoLocalLift;
    if (traversePose) {
      // Traversal is a deterministic forced path. Prediction-correction offsets
      // from the previous free-movement frame must not shift the camera sideways
      // into a wall/window frame. Duck the first-person eye through the opening
      // and also respect the exact portal ceiling supplied by collision geometry.
      const duck = traverseView.cameraDip * (avatarsSystem.reduceMotion?.matches ? .6 : 1);
      cameraY -= duck;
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
    const launched=playerSystem.hp<=0 && playerSystem.soccerLaunch
      ? advanceSoccerLaunch(playerSystem.soccerLaunch,dt,mapsSystem.activeWorldCollision) : null;
    const followLaunch = launched && !quiet;
    graphicsSystem.camera.position.set(
      followLaunch ? launched.x : movementSystem.position.x + cameraCorrectionX + quakeX,
      followLaunch ? launched.y+stanceHeight+(.65-stanceHeight)*deathEase : cameraY + quakeY,
      followLaunch ? launched.z : movementSystem.position.z + cameraCorrectionZ + quakeZ,
    );
    const liveYaw = movementSystem.effectiveAimYaw(),
      deathYaw = Number.isFinite(opticsSystem.deathViewTargetYaw)
        ? opticsSystem.deathViewStartYaw +
          (quiet ? 0 : Math.max(-.48,Math.min(.48,viewSystem.normalizeAngle(opticsSystem.deathViewTargetYaw - opticsSystem.deathViewStartYaw)))) *
            deathEase
        : opticsSystem.deathViewStartYaw;
    graphicsSystem.camera.rotation.y = playerSystem.hp <= 0 ? deathYaw : liveYaw;
    const livePitch = predictionSystem.effectiveAimPitch(),
      deathPitch = graphicsSystem.THREE.MathUtils.clamp(
        opticsSystem.deathViewStartPitch + (quiet ? 0 : .08-opticsSystem.deathViewStartPitch*.72) * deathEase,
        -1.4,
        1.4,
      );
    graphicsSystem.camera.rotation.x = graphicsSystem.THREE.MathUtils.clamp(
      (playerSystem.hp <= 0 ? deathPitch : livePitch) +
        (traverseView?.cameraPitch || 0) * (avatarsSystem.reduceMotion?.matches ? .25 : 1) +
        quakeFade * Math.sin(now * 0.057) * 0.028,
      -1.4,
      1.4,
    );
    const rollWeight =
      playerSystem.hp > 0 &&
      !avatarsSystem.reduceMotion?.matches &&
      !traversePose &&
      !traversalSystem.ladderState
        ? (1 - opticsSystem.adsBlend) ** 2
        : 0;
    const stride = playerSystem.onGround
      ? soundSystem.localMoveAmount * Math.sin(soundSystem.moveBobPhase)
      : 0;
    graphicsSystem.camera.rotation.z =
      rollWeight *
        (-0.013 * (viewSystem.viewMotion?.lean || 0) +
          0.006 * stride +
          0.026 * movementSystem.slideViewBlend) +
      (quiet ? 0 : (style?.roll??.28)*(style?.side||1)) * deathEase +
      (playerSystem.hp > 0
        ? effectsSystem.explosionVisualRoll(now) * (avatarsSystem.reduceMotion?.matches ? 0.15 : 1)
        : 0) +
      quakeFade * Math.sin(now * 0.039 + quakeSeed * 0.005) * 0.052;
  }
  Object.assign(loopSystem, { start, resetClock, updateGameFrame });
}
