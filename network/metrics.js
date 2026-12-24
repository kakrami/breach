export function installMetricsSystem({
  tuningSystem,
  connectionSystem,
  sessionSystem,
  metricsSystem,
  diagnosticsSystem,
}) {
  let renderedFrames=0,frameWindowAt=null;
  function recordRenderedFrame(now=performance.now()){
    if(frameWindowAt===null||now-frameWindowAt>2500){frameWindowAt=now;renderedFrames=0;metricsSystem.netDiag.fps=null;return;}
    renderedFrames++;
    const elapsed=now-frameWindowAt;
    if(elapsed>=750){metricsSystem.netDiag.fps=Math.round(renderedFrames*1000/elapsed);renderedFrames=0;frameWindowAt=now;}
  }
  function netDiagCount(map, key) {
    const name = String(key || 'unknown');
    map[name] = (map[name] || 0) + 1;
  }
  function netDiagEvent(type, data = {}) {
    metricsSystem.netDiag.events.push({
      at: Math.round(performance.now() - metricsSystem.netDiag.startedAt),
      type,
      ...data,
    });
    if (metricsSystem.netDiag.events.length > 24) metricsSystem.netDiag.events.shift();
    diagnosticsSystem.diagnosticsRecordEvent(`net:${type}`, data);
  }
  function recordNetFrame(rawDt) {
    const ms = Math.max(0, Number(rawDt) || 0) * 1000;
    metricsSystem.netDiag.lastFrameMs = ms;
    metricsSystem.netDiag.maxFrameMs = Math.max(metricsSystem.netDiag.maxFrameMs, ms);
    if (ms >= tuningSystem.NET_DIAG_FRAME_STALL_MS) {
      metricsSystem.netDiag.frameStalls++;
      if (ms >= 180)
        netDiagEvent('frame', {
          ms: Math.round(ms),
        });
    }
  }
  function recordNetStateSend(now) {
    if (metricsSystem.netDiag.lastStateSendAt) {
      const gap = Math.max(0, now - metricsSystem.netDiag.lastStateSendAt);
      metricsSystem.netDiag.lastStateGapMs = gap;
      metricsSystem.netDiag.maxStateGapMs = Math.max(metricsSystem.netDiag.maxStateGapMs, gap);
      if (gap > 120) metricsSystem.netDiag.stateGapOver120++;
    }
    metricsSystem.netDiag.lastStateSendAt = now;
  }
  function recordNetPong(echoed, received, serverNet) {
    const rtt = Math.max(0, received - echoed);
    metricsSystem.netDiag.rttMs = rtt;
    metricsSystem.netDiag.lastPongAt=performance.now();
    if (metricsSystem.netDiag.pingSamples === 0) {
      metricsSystem.netDiag.rttMeanMs = rtt;
      metricsSystem.netDiag.rttJitterMs = 0;
    } else {
      const prior = metricsSystem.netDiag.rttMeanMs;
      metricsSystem.netDiag.rttMeanMs = prior + (rtt - prior) * 0.18;
      metricsSystem.netDiag.rttJitterMs =
        metricsSystem.netDiag.rttJitterMs + (Math.abs(rtt - prior) - metricsSystem.netDiag.rttJitterMs) * 0.22;
    }
    metricsSystem.netDiag.pingSamples++;
    if (serverNet && typeof serverNet === 'object') {
      metricsSystem.netDiag.serverLastStateGapMs = Math.max(0, Number(serverNet.lastStateGapMs) || 0);
      metricsSystem.netDiag.serverMaxStateGapMs = Math.max(
        metricsSystem.netDiag.serverMaxStateGapMs,
        Number(serverNet.maxStateGapMs) || 0,
      );
      metricsSystem.netDiag.serverStateAgeMs = Math.max(0, Number(serverNet.stateAgeMs) || 0);
    }
  }
  function recordNetCorrection(m, magnitude) {
    const reason = String(m?.reason || 'unspecified');
    metricsSystem.netDiag.corrections++;
    metricsSystem.netDiag.lastCorrectionM = magnitude;
    metricsSystem.netDiag.maxCorrectionM = Math.max(metricsSystem.netDiag.maxCorrectionM, magnitude);
    metricsSystem.netDiag.lastCorrectionReason = reason;
    netDiagCount(metricsSystem.netDiag.correctionReasons, reason);
    if (magnitude >= 0.35)
      netDiagEvent('correction', {
        m: Number(magnitude.toFixed(3)),
        reason,
        seq: Math.max(0, Math.floor(Number(m?.seq) || 0)),
      });
  }
  function recordNetReject(kind, reason) {
    const label = `${String(kind || 'action')}:${String(reason || 'rejected')}`;
    metricsSystem.netDiag.rejects++;
    metricsSystem.netDiag.lastReject = label;
    netDiagCount(metricsSystem.netDiag.rejectReasons, label);
    netDiagEvent('reject', {
      label,
    });
  }
  function resetNetworkDiagnostics() {
    const keep = performance.now();
    renderedFrames=0;frameWindowAt=null;
    Object.assign(metricsSystem.netDiag, {
      startedAt: keep,
      rttMs: 0,
      rttMeanMs: 0,
      rttJitterMs: 0,
      pingSamples: 0,
      lastPongAt: null,
      fps: null,
      lastConnectionReason: '',
      lastStateSendAt: 0,
      lastStateGapMs: 0,
      maxStateGapMs: 0,
      stateGapOver120: 0,
      serverLastStateGapMs: 0,
      serverMaxStateGapMs: 0,
      serverStateAgeMs: 0,
      corrections: 0,
      maxCorrectionM: 0,
      lastCorrectionM: 0,
      lastCorrectionReason: '',
      rejects: 0,
      lastReject: '',
      socketCloses: 0,
      reconnects: 0,
      socketErrors: 0,
      messageErrors: 0,
      frameStalls: 0,
      maxFrameMs: 0,
      lastFrameMs: 0,
      events: [],
    });
    metricsSystem.netDiag.correctionReasons = Object.create(null);
    metricsSystem.netDiag.rejectReasons = Object.create(null);
  }
  function networkDiagnosticsSnapshot() {
    return JSON.parse(
      JSON.stringify({
        ...metricsSystem.netDiag,
        uptimeMs: performance.now() - metricsSystem.netDiag.startedAt,
        connected: connectionSystem.socket?.readyState === WebSocket.OPEN,
        room: sessionSystem.currentRoom || '',
      }),
    );
  }
  function enableNetworkDiagnostics() {
    metricsSystem.netDiag = {
      startedAt: performance.now(),
      rttMs: 0,
      rttMeanMs: 0,
      rttJitterMs: 0,
      pingSamples: 0,
      lastPongAt: null,
      fps: null,
      lastConnectionReason: '',
      lastStateSendAt: 0,
      lastStateGapMs: 0,
      maxStateGapMs: 0,
      stateGapOver120: 0,
      serverLastStateGapMs: 0,
      serverMaxStateGapMs: 0,
      serverStateAgeMs: 0,
      corrections: 0,
      maxCorrectionM: 0,
      lastCorrectionM: 0,
      lastCorrectionReason: '',
      correctionReasons: Object.create(null),
      rejects: 0,
      lastReject: '',
      rejectReasons: Object.create(null),
      socketCloses: 0,
      reconnects: 0,
      socketErrors: 0,
      messageErrors: 0,
      frameStalls: 0,
      maxFrameMs: 0,
      lastFrameMs: 0,
      events: [],
    };
    window.breachNetworkDiagnostics = networkDiagnosticsSnapshot;
    window.resetBreachNetworkDiagnostics = resetNetworkDiagnostics;
  }
  Object.assign(metricsSystem, {
    netDiagEvent,
    recordNetFrame,
    recordRenderedFrame,
    recordNetStateSend,
    recordNetPong,
    recordNetCorrection,
    recordNetReject,
    resetNetworkDiagnostics,
    networkDiagnosticsSnapshot,
    enableNetworkDiagnostics,
  });
}
