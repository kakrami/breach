import { fitButtons, findMeleePosition } from '../touch-layout.js?v=4.14.131';
import { KILLSTREAK_SELECTION_COUNT } from '../game-config.js?v=4.14.131';
import { MATCH_STATUS, matchAllowsMovement } from '../gameplay-phase.js?v=4.14.131';
export function installHudSystem({
  replaysSystem,
  widgetsSystem,
  graphicsSystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  identitySystem,
  settingsSystem,
  hudSystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  opticsSystem,
  scoresSystem,
  metricsSystem,
  diagnosticsSystem,
  rewardsSystem,
  devicesSystem,
  chatSystem,
  minimapSystem,
  lifecycleSystem,
  touchSystem,
}) {
  let hudMaterial;
  hudSystem.hudScene = undefined;
  hudSystem.hudCamera = undefined;
  hudSystem.hudTexture = undefined;
  hudSystem.hudCanvas = undefined;
  hudSystem.hudCtx = undefined;
  hudSystem.hudScale = 1;
  let lastDraw = -Infinity,
    lastScoped = false;
  function invalidate() {
    lastDraw = -Infinity;
  }
  function beginDraw(now, scoped, animating) {
    const interval = devicesSystem.touchGameplayControlsVisible() || identitySystem.performanceConsole ? 33 : 16;
    if (!animating && scoped === lastScoped && now - lastDraw < interval) return false;
    lastDraw = now;
    lastScoped = scoped;
    return true;
  }
  hudSystem.aimedRemoteId = '';
  hudSystem.labelPicker = null;
  hudSystem.nextAimTagCheckAt = 0;
  hudSystem.hudLayout = null;
  hudSystem.viewW = 1;
  hudSystem.viewH = 1;
  hudSystem.viewDpr = 1;
  function applyViewportSize(metrics = lifecycleSystem.shell.viewport) {
    const nextW = Math.max(1, Math.round(metrics?.w || 1)),
      nextH = Math.max(1, Math.round(metrics?.h || 1)),
      nextDpr = Math.max(0.5, Math.min(4, Number(metrics?.dpr) || Number(devicePixelRatio) || 1));
    const sizeChanged = nextW !== hudSystem.viewW || nextH !== hudSystem.viewH,
      dprChanged = Math.abs(nextDpr - hudSystem.viewDpr) > 0.001;
    hudSystem.viewW = nextW;
    hudSystem.viewH = nextH;
    hudSystem.viewDpr = nextDpr;
    if (!graphicsSystem.camera || !graphicsSystem.renderer) return;
    const aspect = hudSystem.viewW / hudSystem.viewH;
    graphicsSystem.camera.aspect = aspect;
    const maxHorizontalFov = (104 * Math.PI) / 180;
    const landscapeVFov =
      (2 * Math.atan(Math.tan(maxHorizontalFov / 2) / Math.max(1, aspect)) * 180) / Math.PI;
    opticsSystem.baseFov = graphicsSystem.THREE.MathUtils.clamp(landscapeVFov, 58, 72);
    if (opticsSystem.adsBlend < 0.01) graphicsSystem.camera.fov = opticsSystem.baseFov;
    graphicsSystem.camera.updateProjectionMatrix();
    if (sizeChanged || dprChanged) {
      const ratio = graphicsSystem.targetPixelRatio();
      if (Math.abs(graphicsSystem.renderer.getPixelRatio() - ratio) > 0.001)
        graphicsSystem.renderer.setPixelRatio(ratio);
      graphicsSystem.renderer.setSize(hudSystem.viewW, hudSystem.viewH, false);
      resizeHudOverlay();
      minimapSystem.minimapStaticCache = null;
      scoresSystem.scoreboardPanel = null;
      invalidate();
      if (identitySystem.isTouch) touchSystem.resetTouchInput();
    }
    hudSystem.hudLayout = computeHudLayout();
  }
  function onResize(metrics = lifecycleSystem.shell.viewport) {
    applyViewportSize(metrics);
  }
  function initHudOverlay() {
    // Auto composites this same 2D HUD as a pointer-transparent canvas above
    // the reduced-resolution world. Explicit presets and the editor continue
    // using the original GPU texture overlay from this canvas.
    hudSystem.hudCanvas = widgetsSystem.browserDocument.createElement('canvas');
    hudSystem.hudCanvas.id = 'gameHud';
    hudSystem.hudCanvas.hidden = true;
    hudSystem.hudCanvas.setAttribute('aria-hidden', 'true');
    widgetsSystem.browserDocument.body.appendChild(hudSystem.hudCanvas);
    hudSystem.hudScene = new graphicsSystem.THREE.Scene();
    hudSystem.hudCamera = new graphicsSystem.THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    hudMaterial = new graphicsSystem.THREE.MeshBasicMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quad = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.PlaneGeometry(2, 2), hudMaterial);
    quad.position.z = -1;
    hudSystem.hudScene.add(quad);
    resizeHudOverlay();
  }
  function resizeHudOverlay() {
    if (!hudSystem.hudCanvas) return;
    const quality = graphicsSystem.gameplayQuality(),
      hudMax = quality === 'low' ? 1 : quality === 'medium' ? 1.25 : identitySystem.isTouch ? 1.4 : 1.75;
    hudSystem.hudScale = Math.min(devicePixelRatio || 1, hudMax, identitySystem.performanceConsole ? Math.sqrt(1920 * 1080 / (hudSystem.viewW * hudSystem.viewH)) : Infinity);
    const width = Math.max(2, Math.round(hudSystem.viewW * hudSystem.hudScale)),
      height = Math.max(2, Math.round(hudSystem.viewH * hudSystem.hudScale));
    // Uploaded texture dimensions are immutable. Replace the GPU resource when
    // viewport/DPR/quality changes, then bind it to the existing overlay material.
    if (
      !hudSystem.hudTexture ||
      hudSystem.hudCanvas.width !== width ||
      hudSystem.hudCanvas.height !== height
    ) {
      hudSystem.hudTexture?.dispose();
      hudSystem.hudCanvas.width = width;
      hudSystem.hudCanvas.height = height;
      hudSystem.hudTexture = new graphicsSystem.THREE.CanvasTexture(hudSystem.hudCanvas);
      hudSystem.hudTexture.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
      hudSystem.hudTexture.minFilter = graphicsSystem.THREE.LinearFilter;
      hudSystem.hudTexture.magFilter = graphicsSystem.THREE.LinearFilter;
      hudSystem.hudTexture.generateMipmaps = false;
      hudMaterial.map = hudSystem.hudTexture;
      hudMaterial.needsUpdate = true;
    }
    // Rasterize the dynamic HUD on the CPU before its per-frame texture upload.
    // This avoids stale clears when Canvas2D and WebGL share an accelerated backing.
    hudSystem.hudCtx = hudSystem.hudCanvas.getContext('2d', {
      willReadFrequently: true,
    });
    hudSystem.hudTexture.needsUpdate = true;
    invalidate();
  }
  function setDedicatedHudVisible(visible) {
    if (!hudSystem.hudCanvas) return;
    const hide = !visible;
    if (hudSystem.hudCanvas.hidden !== hide) hudSystem.hudCanvas.hidden = hide;
  }
  function safeInsets() {
    const cs = globalThis.getComputedStyle(widgetsSystem.browserDocument.documentElement);
    const n = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
    return {
      top: n('--safe-top'),
      right: n('--safe-right'),
      bottom: n('--safe-bottom'),
      left: n('--safe-left'),
    };
  }
  function computeHudLayout(preview = null) {
    const viewW = preview?.width ?? hudSystem.viewW,
      viewH = preview?.height ?? hudSystem.viewH;
    const safe = preview?.safe ?? safeInsets(),
      landscape = viewW > viewH,
      compact = identitySystem.isTouch && landscape && viewH <= 520,
      margin = compact ? 8 : 12;
    const contentLeft = safe.left + margin,
      contentRight = viewW - safe.right - margin,
      contentW = Math.max(180, contentRight - contentLeft);
    const desiredMap = compact
        ? Math.min(96, viewH - safe.top - safe.bottom - 213)
        : identitySystem.isTouch
          ? 112
          : 140,
      mapSize = Math.max(72, Math.min(desiredMap, contentW * 0.23));
    const menuW = identitySystem.isTouch ? 44 : 40,
      menuH = identitySystem.isTouch ? 44 : 34,
      chatW = menuW;
    const maxTeamSpace = Math.max(130, contentW - mapSize - 20),
      desiredTeamW = compact ? 208 : identitySystem.isTouch ? 248 : 292,
      teamW = Math.min(desiredTeamW, maxTeamSpace),
      teamH = compact ? 32 : 36;
    const joyR = compact ? 54 : identitySystem.isTouch ? 62 : 0,
      fireR = compact ? 37 : 43,
      leftFireR = compact ? 32 : 37,
      aimR = compact ? 27 : 31,
      jumpR = compact ? 29 : 33,
      reloadR = compact ? 24 : 27,
      swapR = compact ? 23 : 26,
      modeR = swapR,
      equipR = compact ? 23 : 27,
      crouchR = compact ? 22 : 26;
    const bottom = safe.bottom + margin,
      ammoW = 64,
      ammoH = 16,
      baseKillW = compact ? 220 : identitySystem.isTouch ? 252 : 300,
      killH = compact ? 58 : identitySystem.isTouch ? 88 : 112;
    const mapX = contentRight - mapSize,
      mapY = safe.top + margin,
      teamY = mapY;
    const desiredTeamX = (viewW - teamW) / 2,
      maxTeamX = mapX - teamW - 8,
      minTeamX = contentLeft;
    const teamX = Math.max(minTeamX, Math.min(desiredTeamX, maxTeamX));
    const topKillSpace = teamX - contentLeft - 8,
      killBelow = topKillSpace < 118;
    const killX = contentLeft,
      killY = (killBelow ? teamY + teamH + 7 : mapY) + (matchSystem.matchCustom ? 18 : 0) + 15,
      killW = Math.max(96, Math.min(baseKillW, killBelow ? mapX - contentLeft - 8 : topKillSpace));
    const controlsY = mapY + mapSize + 4,
      menuX = Math.min(mapX, contentRight - chatW - menuW),
      chatX = mapX + mapSize - chatW;
    const moveBoundary = viewW * tuningSystem.MOBILE_MOVE_ZONE_RATIO,
      defaultJoyX = Math.min(
        moveBoundary - joyR * 0.5,
        safe.left + margin + 4 * equipR + (compact ? 8 : 10) + joyR + 8,
      ),
      defaultJoyY = viewH - bottom - joyR - 10;
    // Restore the compact lower-left combat cluster: Fire on the upper row,
    // Tactical/Lethal directly beneath it at the bottom edge. The movement stick
    // remains dynamic and cannot spawn over these controls.
    const equipGap = compact ? 8 : 10,
      flashX = safe.left + margin + equipR,
      stickyX = flashX + equipR * 2 + equipGap;
    const equipRowY = viewH - bottom - equipR - (compact ? 4 : 6),
      flashY = equipRowY,
      stickyY = equipRowY;
    const leftFireX = (flashX + stickyX) / 2,
      leftFireY = Math.max(safe.top + leftFireR + 52, equipRowY - equipR - leftFireR - (compact ? 8 : 10));
    const reachX = identitySystem.isTouch ? Math.min(36, Math.max(0, (contentW - 540) * 0.12)) : 0,
      reachY = identitySystem.isTouch
        ? Math.min(22, Math.max(0, (viewH - safe.top - safe.bottom - 320) * 0.25))
        : 0;
    const fireX = contentRight - fireR - reachX,
      fireY = viewH - bottom - fireR - reachY,
      reloadX = fireX - fireR - reloadR - 9,
      reloadY = fireY,
      crouchX = reloadX - reloadR - crouchR - 9,
      crouchY = fireY;
    const topRowY = fireY - fireR - Math.max(jumpR, swapR, aimR) - 11,
      jumpX = crouchX,
      jumpY = topRowY,
      swapX = reloadX,
      swapY = topRowY,
      aimX = fireX,
      aimY = topRowY;
    const modeX = contentLeft + modeR,
      modeY = leftFireY - leftFireR - modeR - 8;
    const touchControls = identitySystem.isTouch,
      ammoX = touchControls ? fireX - fireR - 8 - ammoW : contentRight - ammoW,
      ammoY = viewH - bottom - ammoH;
    // The status strip shares the three full-size reward touch slots.
    // On narrow screens the row stays inside the corridor between combat controls.
    const streakW = KILLSTREAK_SELECTION_COUNT * 44,
      streakH = 44;
    const streakLeft = touchControls ? stickyX + equipR + 8 : contentLeft,
      streakRight = touchControls ? crouchX - crouchR - 8 : contentRight;
    const streakX = Math.max(
        streakLeft,
        Math.min((contentLeft + contentRight - streakW) / 2, streakRight - streakW),
      ),
      streakY = viewH - bottom - streakH;
    const streakSlots = Array.from(
      {
        length: KILLSTREAK_SELECTION_COUNT,
      },
      (_, index) => ({
        x: streakX + index * 44,
        y: streakY,
        w: 44,
        h: streakH,
      }),
    );
    const teamIndicatorY = teamY + teamH + 8,
      announcerY = teamIndicatorY + (compact ? 24 : 28),
      noticeW = Math.max(118, Math.min(compact ? 190 : 240, contentW * 0.34)),
      noticeH = 28;
    const noticeX = Math.max(contentLeft, Math.min((viewW - noticeW) / 2, contentRight - noticeW)),
      noticeY = announcerY + (compact ? 30 : 36);
    const gapLeft = teamX + teamW + 8,
      gapRight = mapX - 8,
      gapW = gapRight - gapLeft,
      chatFallbackX = Math.max(contentLeft, Math.min(mapX - 150, contentRight - 150));
    const chatFeedX = gapW >= 92 ? gapLeft : chatFallbackX,
      chatFeedRight = gapW >= 92 ? gapRight : mapX - 8,
      chatFeedW = Math.max(72, chatFeedRight - chatFeedX),
      chatFeedY = mapY + 2,
      composerTop =
        chatSystem.chatOpen && !widgetsSystem.chatComposer.classList.contains('hide')
          ? widgetsSystem.chatComposer.getBoundingClientRect().top
          : Infinity;
    const chatOverlapsAmmo = chatFeedRight > ammoX && chatFeedX < ammoX + ammoW,
      chatClosedBottom = mapY + mapSize,
      chatOpenBottom = Math.min(viewH - bottom - 8, composerTop - 6, chatOverlapsAmmo ? ammoY - 8 : Infinity),
      chatFeedBottom = chatSystem.chatOpen ? chatOpenBottom : chatClosedBottom,
      chatFeedH = Math.max(0, chatFeedBottom - chatFeedY);
    const layout = {
      bounds: {
        left: safe.left,
        top: safe.top,
        w: viewW - safe.left - safe.right,
        h: viewH - safe.top - safe.bottom,
      },
      compact,
      safe,
      moveBoundary,
      map: {
        x: mapX,
        y: mapY,
        w: mapSize,
        h: mapSize,
      },
      kill: {
        x: killX,
        y: killY,
        w: killW,
        h: killH,
      },
      phaseScores: {x:contentRight-98,y:mapY,w:50,h:44},
      phaseMenu: {x:contentRight-44,y:mapY,w:44,h:44},
      team: {
        x: teamX,
        y: teamY,
        w: teamW,
        h: teamH,
      },
      teamIndicator: {
        x: teamX + teamW / 2,
        y: teamIndicatorY,
      },
      notice: {
        x: noticeX,
        y: noticeY,
        w: noticeW,
        h: noticeH,
      },
      chatFeed: {
        x: chatFeedX,
        y: chatFeedY,
        w: chatFeedW,
        h: chatFeedH,
      },
      announcer: {
        x: viewW / 2,
        y: announcerY,
      },
      chat: {
        x: chatX,
        y: controlsY,
        w: chatW,
        h: menuH,
      },
      menu: {
        x: menuX,
        y: controlsY,
        w: menuW,
        h: menuH,
      },
      streak: {
        x: streakX,
        y: streakY,
        w: streakW,
        h: streakH,
        slots: streakSlots,
      },
      ammo: {
        x: ammoX,
        y: ammoY,
        w: ammoW,
        h: ammoH,
      },
      joy: {
        x: defaultJoyX,
        y: defaultJoyY,
        r: joyR,
      },
      leftFire: {
        x: leftFireX,
        y: leftFireY,
        r: leftFireR,
      },
      crouch: {
        x: crouchX,
        y: crouchY,
        r: crouchR,
      },
      flash: {
        x: flashX,
        y: flashY,
        r: equipR,
      },
      sticky: {
        x: stickyX,
        y: stickyY,
        r: equipR,
      },
      fire: {
        x: fireX,
        y: fireY,
        r: fireR,
      },
      aim: {
        x: aimX,
        y: aimY,
        r: aimR,
      },
      jump: {
        x: jumpX,
        y: jumpY,
        r: jumpR,
      },
      reload: {
        x: reloadX,
        y: reloadY,
        r: reloadR,
      },
      swap: {
        x: swapX,
        y: swapY,
        r: swapR,
      },
      mode: {
        x: modeX,
        y: modeY,
        r: modeR,
      },
      melee: { x: swapX, y: swapY-swapR-22-8, r:22 },
      steady: {
        x: modeX,
        y: modeY,
        r: modeR,
      },
    };
    if(identitySystem.isTouch)layout.melee=findMeleePosition(layout,layout.melee)||layout.melee;
    if (preview || !identitySystem.isTouch) return layout;
    return fitButtons(layout, settingsSystem.playerSettings?.hudButtons || {}) || layout;
  }
  function drawConnectionReadout(c,L=hudSystem.hudLayout,now=performance.now(),{worm=false}={}){
    const d=metricsSystem.netDiag||{},safe=L?.safe||{};
    const closed=connectionSystem.socket?.readyState!==1,held=!!connectionSystem.movementWatch?.held;
    const fresh=d.pingSamples>0&&d.lastPongAt!=null&&now-d.lastPongAt<6500;
    const ping=closed?'OFF':held?'WAIT':fresh?Math.round(d.rttMs)+' ms':'-- ms';
    const fps=Number.isFinite(d.fps)?d.fps+' FPS':'-- FPS';
    c.save();c.font='600 10px system-ui';c.textAlign='left';c.textBaseline='top';
    const x=(safe.left||0)+(L?.compact?8:12),y=worm?(safe.top||0)+72:(L?.kill?.y??((safe.top||0)+27))-15-(matchSystem.matchCustom?18:0);
    // The two values are deliberately tiny, legible and independently colored.
    c.fillStyle='rgba(0,0,0,.62)';c.fillRect(x-3,y-2,c.measureText(ping+'   '+fps).width+7,14);
    c.fillStyle=closed||held?'#ff9979':fresh&&d.rttMs>150?'#ffd27b':'#c4d2db';c.fillText(ping,x,y);
    c.fillStyle=Number.isFinite(d.fps)&&d.fps<30?'#ffd27b':'#c4d2db';c.fillText(fps,x+c.measureText(ping+'   ').width,y);
    const voice=connectionSystem.voice;
    if(voice?.joined){
      const left=x+c.measureText(ping+'   '+fps).width+8, state=voice.state;
      const label=(state==='Speaking'?'TALK':state==='Live'?'MIC':state.toUpperCase())+(voice.speaker?' · '+voice.speaker:'');
      const width=Math.max(0,Math.min(c.canvas.width/2-122-left,L?.compact?78:142,c.measureText(label).width));
      c.fillStyle='#061119ce';c.fillRect(left,y-2,width+8,14);
      c.fillStyle=state==='Speaking'?'#caff45':state==='Live'?'#92dcf8':'#ffa589';
      c.fillText(label,left+4,y,width);
    }
    c.restore();
  }
  function drawNetworkDiagnostics(c, w, h) {
    if (!tuningSystem.NET_DIAG_URL_ENABLED) return;
    const lines = [
      `DIAG REC  ${Math.round((performance.now() - diagnosticsSystem.diagnosticsRecorder.startedAt) / 1000)}s  INCIDENTS ${diagnosticsSystem.diagnosticsRecorder.incidents.length}`,
      `NET ${connectionSystem.socket?.readyState === WebSocket.OPEN ? 'OPEN' : 'OFF'}  RTT ${Math.round(metricsSystem.netDiag.rttMs)}  JIT ${Math.round(metricsSystem.netDiag.rttJitterMs)}`,
      `STATE ${Math.round(metricsSystem.netDiag.lastStateGapMs)}/${Math.round(metricsSystem.netDiag.maxStateGapMs)}ms  SRV ${Math.round(metricsSystem.netDiag.serverLastStateGapMs)}/${Math.round(metricsSystem.netDiag.serverMaxStateGapMs)}ms`,
      `CORR ${metricsSystem.netDiag.corrections}  MAX ${metricsSystem.netDiag.maxCorrectionM.toFixed(2)}m  ${metricsSystem.netDiag.lastCorrectionReason || '-'}`,
      `REJ ${metricsSystem.netDiag.rejects}  ${metricsSystem.netDiag.lastReject || '-'}`,
      `STALL ${metricsSystem.netDiag.frameStalls}  MAX ${Math.round(metricsSystem.netDiag.maxFrameMs)}ms  REC ${metricsSystem.netDiag.reconnects}`,
    ];
    c.save();
    c.font = '700 9px ui-monospace,monospace';
    const pad = 6,
      lineH = 12,
      panelW = Math.min(360, Math.max(...lines.map((line) => c.measureText(line).width)) + pad * 2),
      panelH = lines.length * lineH + pad * 2;
    c.fillStyle = 'rgba(0,0,0,.72)';
    c.fillRect(7, 7, panelW, panelH);
    c.strokeStyle = 'rgba(215,255,88,.45)';
    c.strokeRect(7.5, 7.5, panelW - 1, panelH - 1);
    c.fillStyle = '#e8f0f4';
    c.textAlign = 'left';
    c.textBaseline = 'top';
    lines.forEach((line, i) => c.fillText(line, 7 + pad, 7 + pad + i * lineH));
    c.restore();
  }
  function combatOverviewVisible(scopeAmount = opticsSystem.activeScopeMaskAmount()) {
    return scopeAmount < 0.82;
  }
  function matchCanvasCurrentKey() {
    const owner = lifecycleSystem.shell.owner;
    if (owner && owner !== 'match' && owner !== 'replay' && owner !== 'results') return '';
    const replay = replaysSystem.replayPresentation?.();
    if (lifecycleSystem.shell.inMatch && replay)
      return `replay:${replay.replay.kind}:${replay.replay.killAt}:${replay.phase === 'respawning' ? 'exit' : 'view'}`;
    if (
      !lifecycleSystem.shell.inMatch ||
      lifecycleSystem.shell.paused ||
      lifecycleSystem.shell.panel ||
      chatSystem.chatOpen ||
      replaysSystem.replayPlayback ||
      replaysSystem.replayPending?.kind === 'final' ||
      rewardsSystem.killstreakTargeting
    )
      return '';
    if (scoresSystem.scoreboardOpen) return 'scoreboard';
    if (
      matchSystem.matchState.status === MATCH_STATUS.ENDED &&
      (rulesSystem.currentGameMode() === 'infection' ||
        matchSystem.serverNow() - (Number(matchSystem.matchState.endedAt) || matchSystem.serverNow()) >= 1900)
    )
      return `results:${matchSystem.matchState.endedAt}`;
    if (rulesSystem.currentGameMode() === 'infection' && matchSystem.matchState.infectionPhase === 'roundEnd')
      return `results:round:${matchSystem.matchState.infectionRound}`;
    if (infectionSystem.infectionBuying())
      return `shop:${matchSystem.matchState.infectionRound}:${infectionSystem.localInfected ? 'infected' : 'survivor'}:${infectionSystem.infectionShopTab}`;
    if (playerSystem.hp <= 0 && matchAllowsMovement(matchSystem.matchState)) return 'death';
    return '';
  }
  Object.assign(hudSystem, {
    invalidate,
    beginDraw,
    applyViewportSize,
    onResize,
    initHudOverlay,
    resizeHudOverlay,
    setDedicatedHudVisible,
    safeInsets,
    computeHudLayout,
    drawNetworkDiagnostics,
    drawConnectionReadout,
    combatOverviewVisible,
    matchCanvasCurrentKey,
  });
}
