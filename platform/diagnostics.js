import { APP_VERSION, PROTOCOL_VERSION } from '../game-config.js?v=4.14.78';
import {
  RELATIONSHIP,
  RELATIONSHIP_COLORS,
  teamLabel,
  factionColor,
  relationshipFor,
  relationshipColor,
} from '../team-model.js?v=4.14.78';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.78';
export function installDiagnosticsSystem({
  replaysSystem,
  widgetsSystem,
  mapsSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  controlsSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  movementSystem,
  predictionSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  metricsSystem,
  soundSystem,
  diagnosticsSystem,
  actorsSystem,
  effectsSystem,
  devicesSystem,
  controllerNavigationSystem,
  lifecycleSystem,
}) {
  let DIAGNOSTICS_SAMPLE_INTERVAL_MS,
    DIAGNOSTICS_MAX_SAMPLES,
    DIAGNOSTICS_MAX_EVENTS,
    DIAGNOSTICS_MAX_INCIDENTS,
    DIAGNOSTICS_INCIDENT_HISTORY,
    DIAGNOSTICS_VISUAL_HISTORY_MAX,
    diagnosticsVisualHistory;
  DIAGNOSTICS_SAMPLE_INTERVAL_MS = 33;
  DIAGNOSTICS_MAX_SAMPLES = 9000;
  DIAGNOSTICS_MAX_EVENTS = 2400;
  DIAGNOSTICS_MAX_INCIDENTS = 12;
  DIAGNOSTICS_INCIDENT_HISTORY = 150;
  DIAGNOSTICS_VISUAL_HISTORY_MAX = 180;
  diagnosticsVisualHistory = [];
  function diagnosticsRecordingEnabled(value = settingsSystem.playerSettings) {
    return tuningSystem.NET_DIAG_URL_ENABLED || value?.diagnostics === 'on';
  }
  function diagnosticsRound(value, digits = 4) {
    const n = Number(value);
    return Number.isFinite(n) ? Number(n.toFixed(digits)) : null;
  }
  function diagnosticsVisualEvent(type, data = {}) {
    diagnosticsVisualHistory.push({
      at: new Date().toISOString(),
      t: diagnosticsRelativeTime(),
      type: String(type || 'visual'),
      ...data,
    });
    if (diagnosticsVisualHistory.length > DIAGNOSTICS_VISUAL_HISTORY_MAX)
      diagnosticsVisualHistory.splice(0, diagnosticsVisualHistory.length - DIAGNOSTICS_VISUAL_HISTORY_MAX);
  }
  function diagnosticsColorHex(value) {
    try {
      return value?.isColor ? `#${value.getHexString()}` : null;
    } catch {
      return null;
    }
  }
  function diagnosticsVisualSnapshot() {
    const now = performance.now(),
      remotePlayers = [];
    for (const r of actorsSystem.remotes.values()) {
      const baseMaterial = r.rig?.material,
        renderMaterial = r.rig?.mesh?.material,
        role = rulesSystem.gameplayRelation(r.team, r.bot),
        expectedFactionBodyColor = rulesSystem.remoteFactionColor(r.team, r.zombie),
        expectedRelationshipColor = relationshipColor(role),
        expectedMinimapColor = expectedRelationshipColor,
        expectedNameTagColor = expectedRelationshipColor,
        hitFlashActive = now < Number(r.hitFlashUntil || 0),
        expectedBodyEmissive = hitFlashActive ? '#d8d1c0' : '#000000',
        baseBodyColor = diagnosticsColorHex(baseMaterial?.color),
        baseBodyEmissive = diagnosticsColorHex(baseMaterial?.emissive),
        renderBodyColor = diagnosticsColorHex(renderMaterial?.color),
        renderBodyEmissive = diagnosticsColorHex(renderMaterial?.emissive),
        actualMinimapColor = scoresSystem.minimapDotColor(r),
        uniformPattern = baseMaterial?.userData?.factionUniform || null,
        expectedUniformPattern = r.zombie ? 'zombie' : rulesSystem.remoteUniformMeta(r.team, false).pattern,
        nameTagVisible = !!r.tag?.visible,
        expectedNameTagVisible =
          r.hp > 0 &&
          (role !== RELATIONSHIP.ENEMY || identitySystem.samePlayerId(r.id, hudSystem.aimedRemoteId)),
        nameTagOpacity = diagnosticsRound(r.tag?.material?.opacity, 3),
        actorDeathMarkers = actorsSystem.teammateDeathMarkers
          .filter((marker) => identitySystem.samePlayerId(marker.actorId, r.id))
          .map((marker) => ({
            id: marker.id,
            ageMs: Math.max(0, Math.round(now - marker.createdAt)),
            remainingMs: Math.max(0, Math.round(marker.expiresAt - now)),
            x: diagnosticsRound(marker.x, 3),
            y: diagnosticsRound(marker.y, 3),
            z: diagnosticsRound(marker.z, 3),
          })),
        visualErrors = [];
      if (baseBodyColor !== expectedFactionBodyColor) visualErrors.push('body-faction-color');
      if (baseBodyEmissive !== expectedBodyEmissive) visualErrors.push('body-emissive');
      if (uniformPattern !== expectedUniformPattern) visualErrors.push('body-uniform-pattern');
      if (r.relationship !== role) visualErrors.push('relationship-role');
      if (r.minimapColor !== expectedMinimapColor || actualMinimapColor !== expectedMinimapColor)
        visualErrors.push('minimap-color');
      if (r.tagColor !== expectedNameTagColor) visualErrors.push('name-tag-color');
      if (nameTagVisible !== expectedNameTagVisible) visualErrors.push('name-tag-visibility');
      const bodyMismatch = visualErrors.some((x) => x.startsWith('body-')),
        relationshipMismatch = visualErrors.some((x) => !x.startsWith('body-'));
      remotePlayers.push({
        id: String(r.id || ''),
        name: String(r.name || ''),
        team: String(r.team || ''),
        teamLabel: teamLabel(r.team),
        factionColor: factionColor(r.team),
        role,
        bot: !!r.bot,
        zombie: !!r.zombie,
        hp: Number(r.hp) || 0,
        godMode: !!r.godMode,
        friendly: rulesSystem.modeFriendly(r.team),
        expectedFactionBodyColor,
        expectedRelationshipColor,
        expectedMinimapColor,
        storedMinimapColor: r.minimapColor || null,
        actualMinimapColor,
        expectedNameTagColor,
        actualNameTagColor: r.tagColor || null,
        nameTagVisible,
        expectedNameTagVisible,
        nameTagOpacity,
        uniformPattern,
        expectedUniformPattern,
        actorDeathMarkers,
        expectedBodyEmissive,
        baseBodyColor,
        baseBodyEmissive,
        renderBodyColor,
        renderBodyEmissive,
        baseEmissiveIntensity: diagnosticsRound(baseMaterial?.emissiveIntensity, 3),
        thermalActive: !!r.thermalActive,
        hitFlashActive,
        hitFlashRemainingMs: Math.max(0, Math.round(Number(r.hitFlashUntil || 0) - now)),
        bodyMismatch,
        relationshipMismatch,
        visualErrors,
        visualMismatch: visualErrors.length > 0,
      });
    }
    return {
      presentationPolicy: {
        self: RELATIONSHIP_COLORS[RELATIONSHIP.SELF],
        friendlyHuman: RELATIONSHIP_COLORS[RELATIONSHIP.FRIENDLY_HUMAN],
        friendlyBot: RELATIONSHIP_COLORS[RELATIONSHIP.FRIENDLY_BOT],
        enemy: RELATIONSHIP_COLORS[RELATIONSHIP.ENEMY],
      },
      factions: {
        alpha: {
          team: 'blue',
          color: factionColor('blue'),
        },
        bravo: {
          team: 'red',
          color: factionColor('red'),
        },
      },
      visualMismatchCount: remotePlayers.filter((r) => r.visualMismatch).length,
      local: {
        id: String(identitySystem.clientId || ''),
        name: String(sessionSystem.myName || ''),
        team: String(sessionSystem.myTeam || ''),
        teamLabel: teamLabel(sessionSystem.myTeam),
        factionColor: factionColor(sessionSystem.myTeam),
        role: RELATIONSHIP.SELF,
        pendingTeam: String(sessionSystem.pendingTeam || ''),
        pendingTeamLabel: sessionSystem.pendingTeam ? teamLabel(sessionSystem.pendingTeam) : '',
        godMode: !!sessionSystem.godMode,
        hp: Number(playerSystem.hp) || 0,
        selfColor: String(sessionSystem.selfColor || ''),
        expectedMinimapColor: rulesSystem.localDisplayColor(),
      },
      match: {
        room: String(sessionSystem.currentRoom || ''),
        mode: String(matchSystem.matchState?.mode || ''),
        status: String(matchSystem.matchState?.status || ''),
        map: String(mapsSystem.currentMapId || ''),
        inMatch: !!lifecycleSystem.shell?.inMatch,
      },
      replay: {
        pending: replaysSystem.replayPending
          ? {
              kind: replaysSystem.replayPending.kind,
              killerId: String(replaysSystem.replayPending.attacker?.id || ''),
              victimId: String(replaysSystem.replayPending.victim?.id || ''),
              killAt: Number(replaysSystem.replayPending.killAt) || 0,
            }
          : null,
        active: replaysSystem.replayPlayback
          ? {
              kind: replaysSystem.replayPlayback.kind,
              killerId: String(replaysSystem.replayPlayback.killerId || ''),
              victimId: String(replaysSystem.replayPlayback.victim?.id || ''),
              progress: diagnosticsRound(replaysSystem.replayProgress(), 3),
              rate: diagnosticsRound(Number(replaysSystem.replayPlayback.currentRate) || 1, 2),
              killAt: Number(replaysSystem.replayPlayback.killAt) || 0,
              clipStartAt: Number(replaysSystem.replayPlayback.clipStartAt) || 0,
              clipEndAt: Number(replaysSystem.replayPlayback.clipEndAt) || 0,
              slowStartAt: Number(replaysSystem.replayPlayback.slowStartAt) || 0,
              slowEndAt: Number(replaysSystem.replayPlayback.slowEndAt) || 0,
              frames: replaysSystem.replayPlayback.frames?.length || 0,
              events: replaysSystem.replayPlayback.events?.length || 0,
            }
          : null,
        historyFrames: replaysSystem.replayHistory.length,
        historyEvents: replaysSystem.replayEvents.length,
      },
      remotes: remotePlayers,
      deathMarkers: actorsSystem.teammateDeathMarkers.map((marker) => ({
        id: marker.id,
        actorId: marker.actorId,
        name: marker.name,
        team: marker.team,
        teamLabel: teamLabel(marker.team),
        bot: marker.bot,
        role: relationshipFor({
          viewerTeam: sessionSystem.myTeam,
          actorTeam: marker.team,
          teamBased: rulesSystem.currentModeSpec().teamBased,
          self: false,
          bot: marker.bot,
        }),
        x: diagnosticsRound(marker.x, 3),
        y: diagnosticsRound(marker.y, 3),
        z: diagnosticsRound(marker.z, 3),
        ageMs: Math.max(0, Math.round(now - marker.createdAt)),
        remainingMs: Math.max(0, Math.round(marker.expiresAt - now)),
      })),
      recentVisualEvents: diagnosticsVisualHistory.slice(),
    };
  }
  function diagnosticsRelativeTime(now = performance.now()) {
    return Math.max(0, Math.round(now - diagnosticsSystem.diagnosticsRecorder.startedAt));
  }
  function diagnosticsRecordEvent(type, data = {}) {
    if (!diagnosticsRecordingEnabled()) return;
    const event = {
      t: diagnosticsRelativeTime(),
      type: String(type || 'event'),
      ...data,
    };
    diagnosticsSystem.diagnosticsRecorder.events.push(event);
    if (diagnosticsSystem.diagnosticsRecorder.events.length > DIAGNOSTICS_MAX_EVENTS)
      diagnosticsSystem.diagnosticsRecorder.events.splice(
        0,
        Math.min(300, diagnosticsSystem.diagnosticsRecorder.events.length),
      );
  }
  function diagnosticsDataCount() {
    return (
      diagnosticsSystem.diagnosticsRecorder.samples.length +
      diagnosticsSystem.diagnosticsRecorder.events.length +
      diagnosticsSystem.diagnosticsRecorder.incidents.length +
      (devicesSystem.controllerRecording?.count || 0)
    );
  }
  function resetDiagnosticsRecording({ markStart = true } = {}) {
    devicesSystem.controllerRecording?.clear();
    diagnosticsSystem.diagnosticsRecorder.startedAt = performance.now();
    diagnosticsSystem.diagnosticsRecorder.startedEpoch = Date.now();
    diagnosticsSystem.diagnosticsRecorder.lastSampleAt = 0;
    diagnosticsSystem.diagnosticsRecorder.lastFrameAt = 0;
    diagnosticsSystem.diagnosticsRecorder.lastEffectivePitch = NaN;
    diagnosticsSystem.diagnosticsRecorder.lastBasePitch = NaN;
    diagnosticsSystem.diagnosticsRecorder.lastCameraY = NaN;
    diagnosticsSystem.diagnosticsRecorder.lastRecoilDebtPitch = NaN;
    diagnosticsSystem.diagnosticsRecorder.lastFireHeld = false;
    diagnosticsSystem.diagnosticsRecorder.lastIncidentAt = 0;
    diagnosticsSystem.diagnosticsRecorder.samples.length = 0;
    diagnosticsSystem.diagnosticsRecorder.events.length = 0;
    diagnosticsSystem.diagnosticsRecorder.incidents.length = 0;
    metricsSystem.resetNetworkDiagnostics();
    if (markStart && diagnosticsRecordingEnabled())
      diagnosticsRecordEvent('recording_start', {
        version: APP_VERSION,
        protocol: PROTOCOL_VERSION,
        inputMode: devicesSystem.activeInputMode,
      });
    syncDiagnosticsSettingsUI();
    hudSystem.invalidate();
  }
  function diagnosticsControllerSnapshot() {
    return {
      connected: devicesSystem.gamepadFrame.connected,
      mapping: devicesSystem.gamepadFrame.mapping,
      device: devicesSystem.gamepadFrame.id,
      scope: controllerNavigationSystem.controllerInputContext(),
      focused: lifecycleSystem.shell.snapshot().focused,
      pointerContacts: devicesSystem.gameplayPointers.size,
      rawX: diagnosticsRound(devicesSystem.gamepadFrame?.rawLookX ?? devicesSystem.gamepadFrame?.lookX),
      rawY: diagnosticsRound(devicesSystem.gamepadFrame?.rawLookY ?? devicesSystem.gamepadFrame?.lookY),
      x: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.inputX),
      y: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.inputY),
      len: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.inputLength),
      rt: diagnosticsRound(devicesSystem.gamepadFrame?.buttons?.[GAMEPAD_BUTTON.RT] || 0, 3),
      lt: diagnosticsRound(devicesSystem.gamepadFrame?.buttons?.[GAMEPAD_BUTTON.LT] || 0, 3),
      assist: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.assistStrength, 3),
      assistTarget: diagnosticsSystem.controllerDiagnostics.assistTarget || '',
      targetPitch: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.targetPitch),
      velocityPitch: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.velocityPitch),
      pitchDelta: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.deltaPitch),
      dt: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.dt, 5),
    };
  }
  function diagnosticsFrameState(now, rawFrameDt) {
    const effectivePitch = predictionSystem.effectiveAimPitch(),
      effectiveYaw = movementSystem.effectiveAimYaw(),
      cameraY = Number(graphicsSystem.camera?.position?.y),
      fire = devicesSystem.fireInputHeld();
    const renderInfo = graphicsSystem.renderer?.info?.render || {},
      memoryInfo = graphicsSystem.renderer?.info?.memory || {},
      visibleSmokeClouds = [...effectsSystem.smokeClouds.values()].reduce(
        (n, c) => n + (c.root?.visible !== false ? 1 : 0),
        0,
      );
    return {
      t: diagnosticsRelativeTime(now),
      dtMs: diagnosticsRound((Number(rawFrameDt) || 0) * 1000, 2),
      mode: devicesSystem.activeInputMode,
      fire,
      mouseFire: !!devicesSystem.mouseFireDown,
      touchFire: devicesSystem.touchRoleActive('fire'),
      gamepadFire: !!devicesSystem.gamepadFireDown,
      weapon: playerSystem.currentWeapon,
      ads: diagnosticsRound(opticsSystem.adsBlend, 3),
      yaw: diagnosticsRound(playerSystem.yaw),
      pitch: diagnosticsRound(playerSystem.pitch),
      effectiveYaw: diagnosticsRound(effectiveYaw),
      effectivePitch: diagnosticsRound(effectivePitch),
      recoilPitch: diagnosticsRound(playerSystem.recoilDebtPitch),
      recoilPitchTarget: diagnosticsRound(playerSystem.recoilPatternPitch),
      recoilYaw: diagnosticsRound(playerSystem.recoilDebtYaw),
      recoilYawTarget: diagnosticsRound(playerSystem.recoilPatternYaw),
      recoilDebtPitch: diagnosticsRound(playerSystem.recoilDebtPitch),
      recoilDebtYaw: diagnosticsRound(playerSystem.recoilDebtYaw),
      recoilPatternPitch: diagnosticsRound(playerSystem.recoilPatternPitch),
      recoilPatternYaw: diagnosticsRound(playerSystem.recoilPatternYaw),
      recoilBurst: !!playerSystem.recoilBurstActive,
      recoilStep: Number(combatSystem.localRecoilStep[playerSystem.currentWeapon] ?? -1),
      cameraX: diagnosticsRound(graphicsSystem.camera?.position?.x, 3),
      cameraY: diagnosticsRound(cameraY, 3),
      cameraZ: diagnosticsRound(graphicsSystem.camera?.position?.z, 3),
      positionY: diagnosticsRound(movementSystem.position?.y, 3),
      viewFeetY: diagnosticsRound(movementSystem.viewFeetY, 3),
      correctionY: diagnosticsRound(predictionSystem.correctionViewY, 3),
      verticalVelocity: diagnosticsRound(playerSystem.verticalVelocity, 3),
      grounded: !!playerSystem.onGround,
      stateSeq: predictionSystem.stateSeq,
      correctionSeq: predictionSystem.lastCorrectionSeq,
      rttMs: diagnosticsRound(metricsSystem.netDiag.rttMs, 1),
      lastCorrectionM: diagnosticsRound(metricsSystem.netDiag.lastCorrectionM, 3),
      touchLook: devicesSystem.touchRoleActive('look'),
      renderCalls: Number(renderInfo.calls) || 0,
      renderTriangles: Number(renderInfo.triangles) || 0,
      gpuGeometries: Number(memoryInfo.geometries) || 0,
      gpuTextures: Number(memoryInfo.textures) || 0,
      activeBullets: effectsSystem.bullets.size,
      activeThrowables: effectsSystem.throwables.size,
      activeImpacts: effectsSystem.liveEffects?.impacts.length || 0,
      activeExplosions: effectsSystem.liveEffects?.bursts.length || 0,
      activeSmokeClouds: effectsSystem.smokeClouds.size,
      visibleSmokeClouds,
      activeRocketPuffs: effectsSystem.rocketTrailPuffs.length,
      activeRemotes: actorsSystem.remotes.size,
      activeAudioVoices: Number(soundSystem.gameAudio?.status?.().activeVoices) || 0,
      controller: diagnosticsControllerSnapshot(),
    };
  }
  function diagnosticsCaptureIncident(kind, sample, data = {}) {
    const now = performance.now();
    if (now - diagnosticsSystem.diagnosticsRecorder.lastIncidentAt < 250) return;
    diagnosticsSystem.diagnosticsRecorder.lastIncidentAt = now;
    const incident = {
      t: sample.t,
      kind,
      details: data,
      before: diagnosticsSystem.diagnosticsRecorder.samples.slice(-DIAGNOSTICS_INCIDENT_HISTORY),
      at: sample,
    };
    diagnosticsSystem.diagnosticsRecorder.incidents.push(incident);
    if (diagnosticsSystem.diagnosticsRecorder.incidents.length > DIAGNOSTICS_MAX_INCIDENTS)
      diagnosticsSystem.diagnosticsRecorder.incidents.shift();
    diagnosticsRecordEvent('incident', {
      kind,
      ...data,
    });
  }
  function captureGameplayDiagnostics(rawFrameDt, now = performance.now()) {
    if (
      !diagnosticsRecordingEnabled() ||
      !lifecycleSystem.shell.inMatch ||
      !lifecycleSystem.shell.canPlay ||
      !graphicsSystem.camera ||
      !movementSystem.position
    ) {
      diagnosticsSystem.diagnosticsRecorder.lastFrameAt = 0;
      diagnosticsSystem.diagnosticsRecorder.lastEffectivePitch = NaN;
      diagnosticsSystem.diagnosticsRecorder.lastBasePitch = NaN;
      diagnosticsSystem.diagnosticsRecorder.lastCameraY = NaN;
      diagnosticsSystem.diagnosticsRecorder.lastRecoilDebtPitch = NaN;
      diagnosticsSystem.diagnosticsRecorder.lastFireHeld = false;
      return;
    }
    // Keep the per-render diagnostic path allocation-free. Full nested samples are
    // built only at the recorder's 30 Hz sample cadence or when an incident is
    // actually detected, so diagnostics cannot manufacture the hitch it is meant
    // to measure on mobile.
    const effective = Number(predictionSystem.effectiveAimPitch()),
      base = Number(playerSystem.pitch),
      cameraY = Number(graphicsSystem.camera.position.y),
      recoilPitch = Number(playerSystem.recoilDebtPitch) || 0,
      fire = devicesSystem.fireInputHeld();
    if (fire !== diagnosticsSystem.diagnosticsRecorder.lastFireHeld)
      diagnosticsRecordEvent(fire ? 'fire_hold_start' : 'fire_hold_end', {
        weapon: playerSystem.currentWeapon,
        pitch: diagnosticsRound(base),
        effectivePitch: diagnosticsRound(effective),
        rawLookY: diagnosticsRound(devicesSystem.gamepadFrame?.rawLookY ?? devicesSystem.gamepadFrame?.lookY),
        rt: diagnosticsRound(devicesSystem.gamepadFrame?.buttons?.[GAMEPAD_BUTTON.RT] || 0, 3),
      });
    let incidentKind = '',
      incidentData = null;
    if (
      fire &&
      diagnosticsSystem.diagnosticsRecorder.lastFireHeld &&
      Number.isFinite(diagnosticsSystem.diagnosticsRecorder.lastEffectivePitch) &&
      Number.isFinite(effective)
    ) {
      const effectiveDelta = effective - diagnosticsSystem.diagnosticsRecorder.lastEffectivePitch,
        baseDelta = base - diagnosticsSystem.diagnosticsRecorder.lastBasePitch,
        cameraYDelta = cameraY - diagnosticsSystem.diagnosticsRecorder.lastCameraY;
      if (effectiveDelta < -0.055) {
        incidentKind = 'aim_pitch_down';
        incidentData = {
          effectiveDelta: diagnosticsRound(effectiveDelta),
          baseDelta: diagnosticsRound(baseDelta),
          cameraYDelta: diagnosticsRound(cameraYDelta, 3),
          rawLookY: diagnosticsRound(devicesSystem.gamepadFrame?.rawLookY ?? devicesSystem.gamepadFrame?.lookY),
          processedLookY: diagnosticsRound(diagnosticsSystem.controllerDiagnostics.inputY),
          recoilDelta: diagnosticsRound(
            recoilPitch -
              (Number.isFinite(diagnosticsSystem.diagnosticsRecorder.lastRecoilDebtPitch)
                ? diagnosticsSystem.diagnosticsRecorder.lastRecoilDebtPitch
                : recoilPitch),
          ),
        };
      } else if (cameraYDelta < -0.22) {
        incidentKind = 'camera_drop';
        incidentData = {
          effectiveDelta: diagnosticsRound(effectiveDelta),
          baseDelta: diagnosticsRound(baseDelta),
          cameraYDelta: diagnosticsRound(cameraYDelta, 3),
          correctionY: diagnosticsRound(predictionSystem.correctionViewY, 3),
          lastCorrectionM: diagnosticsRound(metricsSystem.netDiag.lastCorrectionM, 3),
        };
      }
    }
    const shouldSample =
        now - diagnosticsSystem.diagnosticsRecorder.lastSampleAt >= DIAGNOSTICS_SAMPLE_INTERVAL_MS,
      sample = shouldSample || incidentKind ? diagnosticsFrameState(now, rawFrameDt) : null;
    if (incidentKind && sample) diagnosticsCaptureIncident(incidentKind, sample, incidentData || {});
    diagnosticsSystem.diagnosticsRecorder.lastFrameAt = now;
    diagnosticsSystem.diagnosticsRecorder.lastEffectivePitch = effective;
    diagnosticsSystem.diagnosticsRecorder.lastBasePitch = base;
    diagnosticsSystem.diagnosticsRecorder.lastCameraY = cameraY;
    diagnosticsSystem.diagnosticsRecorder.lastRecoilDebtPitch = recoilPitch;
    diagnosticsSystem.diagnosticsRecorder.lastFireHeld = fire;
    if (shouldSample && sample) {
      diagnosticsSystem.diagnosticsRecorder.lastSampleAt = now;
      diagnosticsSystem.diagnosticsRecorder.samples.push(sample);
      if (diagnosticsSystem.diagnosticsRecorder.samples.length > DIAGNOSTICS_MAX_SAMPLES)
        diagnosticsSystem.diagnosticsRecorder.samples.splice(
          0,
          Math.min(600, diagnosticsSystem.diagnosticsRecorder.samples.length),
        );
    }
  }
  function diagnosticsExportPayload() {
    const settings = settingsSystem.normalizePlayerSettingsValue(settingsSystem.playerSettings);
    delete settings.masterVolume;
    delete settings.sfxVolume;
    delete settings.musicVolume;
    let runtime = null, runtimeError = null;
    try { runtime = diagnosticsVisualSnapshot(); }
    catch (error) { runtimeError = String(error?.message || error); }
    return {
      format: 'breach-diagnostics-v4',
      recoilModel: 'authoritative-aim-debt-v1',
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      protocolVersion: PROTOCOL_VERSION,
      recording: diagnosticsRecordingEnabled(),
      recordingStartedAt: diagnosticsRecordingEnabled()
        ? new Date(diagnosticsSystem.diagnosticsRecorder.startedEpoch).toISOString()
        : null,
      diagnosticsWindowStartedAt: new Date(diagnosticsSystem.diagnosticsRecorder.startedEpoch).toISOString(),
      durationMs: Math.max(0, performance.now() - diagnosticsSystem.diagnosticsRecorder.startedAt),
      environment: {
        userAgent: navigator.userAgent || '',
        platform: navigator.platform || '',
        touch: !!identitySystem.isTouch,
        inputMode: devicesSystem.activeInputMode,
        unsupportedGamepads: devicesSystem.gamepadInput.unsupported(),
        viewport: {
          w: hudSystem.viewW || 0,
          h: hudSystem.viewH || 0,
        },
        map: mapsSystem.currentMapId || '',
        matchMode: matchSystem.matchState?.mode || '',
      },
      runtime,
      ...(runtimeError ? { runtimeError } : {}),
      playerSettings: settings,
      controllerInput: devicesSystem.controllerRecording?.exportData() ?? null,
      network: metricsSystem.networkDiagnosticsSnapshot(),
      sampleIntervalMs: DIAGNOSTICS_SAMPLE_INTERVAL_MS,
      samples: diagnosticsSystem.diagnosticsRecorder.samples,
      events: diagnosticsSystem.diagnosticsRecorder.events,
      incidents: diagnosticsSystem.diagnosticsRecorder.incidents,
    };
  }
  function exportDiagnosticsRecording() {
    try {
      diagnosticsVisualEvent('diagnostics_export', {
        team: String(sessionSystem.myTeam || ''),
        godMode: !!sessionSystem.godMode,
        pendingTeam: String(sessionSystem.pendingTeam || ''),
        remoteCount: actorsSystem.remotes.size,
      });
      const json = JSON.stringify(diagnosticsExportPayload());
      const blob = new Blob([json], {
          type: 'application/json',
        }),
        url = URL.createObjectURL(blob),
        stamp = new Date().toISOString().replace(/[:.]/g, '-'),
        a = widgetsSystem.browserDocument.createElement('a');
      a.href = url;
      a.download = `breach-diagnostics-${APP_VERSION}-${stamp}.json`;
      a.style.display = 'none';
      try {
        widgetsSystem.browserDocument.body.appendChild(a);
        a.click();
      } finally {
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      feedbackSystem.showToast('DIAGNOSTICS DOWNLOADED', {
        duration: 900,
        key: 'diagnostics-download',
      });
    } catch (error) {
      console.error('Diagnostics export failed', error);
      feedbackSystem.showToast('DIAGNOSTICS EXPORT FAILED');
    }
  }
  function syncDiagnosticsSettingsUI() {
    const active = diagnosticsRecordingEnabled(),
      el = controlsSystem.$('diagnosticsStatus'),
      hasData = diagnosticsDataCount() > 0,
      button = controlsSystem.$('playerDiagnosticsBtn');
    if (button) {
      button.textContent = active ? 'STOP RECORDING' : 'START RECORDING';
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      button.classList.toggle('active', active);
    }
    if (el) {
      const seconds = Math.round(
        Math.max(0, performance.now() - diagnosticsSystem.diagnosticsRecorder.startedAt) / 1000,
      );
      el.textContent = active
        ? `RECORDING · ${seconds}s · ${diagnosticsSystem.diagnosticsRecorder.incidents.length} INCIDENT${diagnosticsSystem.diagnosticsRecorder.incidents.length === 1 ? '' : 'S'}`
        : hasData
          ? devicesSystem.controllerRecording?.count
            ? 'RECORDING SAVED'
            : `STOPPED · ${diagnosticsSystem.diagnosticsRecorder.incidents.length} INCIDENT${diagnosticsSystem.diagnosticsRecorder.incidents.length === 1 ? '' : 'S'}`
          : 'OFF';
    }
    if (controlsSystem.$('diagnosticsExportBtn')) controlsSystem.$('diagnosticsExportBtn').disabled = false;
    if (controlsSystem.$('diagnosticsClearBtn')) controlsSystem.$('diagnosticsClearBtn').disabled = !hasData;
  }
  function setDiagnosticsRecording(enabled) {
    const next = !!enabled,
      before = diagnosticsRecordingEnabled();
    if (before === next) {
      syncDiagnosticsSettingsUI();
      return;
    }
    if (before && !next)
      diagnosticsRecordEvent('recording_stop', {
        samples: diagnosticsSystem.diagnosticsRecorder.samples.length,
        events: diagnosticsSystem.diagnosticsRecorder.events.length,
        incidents: diagnosticsSystem.diagnosticsRecorder.incidents.length,
      });
    settingsSystem.playerSettings = settingsSystem.normalizePlayerSettingsValue({
      ...settingsSystem.playerSettings,
      diagnostics: next ? 'on' : 'off',
    });
    settingsSystem.savePlayerSettings();
    devicesSystem.controllerRecording?.setEnabled(diagnosticsRecordingEnabled());
    if (next) resetDiagnosticsRecording();
    else {
      syncDiagnosticsSettingsUI();
      hudSystem.invalidate();
    }
    settingsSystem.syncPlayerSettingsUI(settingsSystem.playerSettings);
    settingsSystem.setSettingsStatus('');
  }
  function toggleDiagnosticsRecording() {
    setDiagnosticsRecording(!diagnosticsRecordingEnabled());
  }
  diagnosticsSystem.diagnosticsRecorder = {
    startedAt: performance.now(),
    startedEpoch: Date.now(),
    lastSampleAt: 0,
    lastFrameAt: 0,
    lastEffectivePitch: NaN,
    lastBasePitch: NaN,
    lastCameraY: NaN,
    lastRecoilDebtPitch: NaN,
    lastFireHeld: false,
    lastIncidentAt: 0,
    samples: [],
    events: [],
    incidents: [],
  };
  diagnosticsSystem.controllerDiagnostics = {
    rawX: 0,
    rawY: 0,
    inputX: 0,
    inputY: 0,
    inputLength: 0,
    assistStrength: 0,
    assistTarget: '',
    targetYaw: 0,
    targetPitch: 0,
    velocityYaw: 0,
    velocityPitch: 0,
    deltaYaw: 0,
    deltaPitch: 0,
    dt: 0,
  };
  Object.assign(diagnosticsSystem, {
    diagnosticsRecordingEnabled,
    diagnosticsRound,
    diagnosticsVisualEvent,
    diagnosticsRecordEvent,
    resetDiagnosticsRecording,
    captureGameplayDiagnostics,
    exportDiagnosticsRecording,
    syncDiagnosticsSettingsUI,
    toggleDiagnosticsRecording,
  });
}
