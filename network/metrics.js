import { createSafeStorage } from '../browser-storage.js?v=4.14.110';
import { APP_VERSION } from '../game-config.js?v=4.14.110';

export function installMetricsSystem({
  tuningSystem,
  connectionSystem,
  sessionSystem,
  metricsSystem,
  diagnosticsSystem,
}) {
  let renderedFrames=0,frameWindowAt=null;
  // A bounded incident journal survives a refresh without enabling the full
  // recorder. No additional messages, requests, or per-frame storage writes.
  const storage = createSafeStorage('sessionStorage');
  const storageKey = 'breachNetworkIncidentsV1';
  const retainedTypes = new Set(['frame','room_gap','ping_spike','prediction_hold','prediction_resumed','heartbeat_timeout','rejoin_started','reconnect','close','socket_error']);
  let retained = [], roundKey = storage.getItem(storageKey + ':round') || '';
  try {
    const saved=JSON.parse(storage.getItem(storageKey)||'[]');
    if(Array.isArray(saved)) retained=saved.slice(-48);
  } catch {}
  const pingHistory=[];
  let prevSend,prevBot,prevServer,reportedGap;
  function windowStats(){
    return {sendGapMs:0,bufferPeakBytes:0,ackCount:0,ackPeakMs:null,botGapMs:0,botServerGapMs:0};
  }
  let traffic=windowStats();
  function recordMovementAck(ms){
    if(!Number.isFinite(ms))return;
    traffic.ackCount++;
    traffic.ackPeakMs=Math.max(traffic.ackPeakMs||0,Math.round(ms));
  }
  function recordRoomSend(at,bytes){
    if(prevSend!=null)traffic.sendGapMs=Math.max(traffic.sendGapMs,at-prevSend);
    traffic.bufferPeakBytes=Math.max(traffic.bufferPeakBytes,bytes||0);
    prevSend=at;
  }
  function recordBotArrival(stamp){
    const t=performance.now();
    if(prevBot!=null&&Number.isFinite(stamp)&&Number.isFinite(prevServer)&&stamp>=prevServer){
      traffic.botGapMs=Math.max(traffic.botGapMs,Math.round(t-prevBot));
      traffic.botServerGapMs=Math.max(traffic.botServerGapMs,stamp-prevServer);
    }
    prevServer=stamp;prevBot=t;
  }
  function resetTraffic(){
    traffic=windowStats();prevSend=prevBot=prevServer=reportedGap=undefined;
    metricsSystem.netDiag.lastTraffic=null;
  }
  // Persist isolated hitches immediately. Coalesce bursts so slow frames
  // do not trigger a growing synchronous JSON write on every callback.
  let frameSave=null,lastFrameSave=-Infinity;
  function flushFrames(){
    if(frameSave!==null)clearTimeout(frameSave);
    frameSave=null;
    storage.setItem(storageKey,JSON.stringify(retained));
    lastFrameSave=performance.now();
  }
  globalThis.addEventListener?.('pagehide',()=>{if(frameSave!==null)flushFrames();});
  function retainNetworkIncident(type, data) {
    const net=metricsSystem.netDiag;
    retained.push({
      epochMs:Date.now(),version:APP_VERSION,type,room:sessionSystem.currentRoom||'',
      rttMs:net.rttMs,frameMs:Math.round(net.lastFrameMs),bufferedBytes:connectionSystem.socket?.bufferedAmount??null,
      recentPings:pingHistory.slice(-6),...data,
    });
    if(retained.length>48)retained.splice(0,retained.length-48);
    if(type!=='frame'||performance.now()-lastFrameSave>=3000)flushFrames();
    else if(frameSave===null)frameSave=setTimeout(flushFrames,3000);
  }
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
    if(retainedTypes.has(type)) retainNetworkIncident(type,data);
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
  function recordNetPong(echoed, received, serverNet, clientBufferBytes = null) {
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
    const sample = {
      epochMs: received, rttMs: rtt, clientBufferBytes,
      roomTiming:serverNet?.roomTiming,
      arrivals:serverNet?.arrivals,traffic,
      serverHandlerMs: Number.isFinite(serverNet?.handlerMs) ? serverNet.handlerMs : null,
      serverStateAgeMs: serverNet?.stateAgeMs ?? null,
      serverMaxStateGapMs: serverNet?.maxStateGapMs ?? null,
    };
    const timing=sample.roomTiming;
    metricsSystem.netDiag.lastTraffic={epochMs:received,...traffic,
      stretchMs:sample.arrivals?.intervalStretchMs,serverGapAt:timing?.lastGapAt,
      serverGapMs:timing?.lastGapMs,serverBatches:timing?.batches};
    traffic=windowStats();
    pingHistory.push(sample);
    if(pingHistory.length>60)pingHistory.shift();
    const gap=sample.arrivals&&timing?.lastGapAt;
    const changed=gap&&gap!==reportedGap;
    if(gap)reportedGap=gap;
    if(rtt>=500)netDiagEvent('ping_spike',sample);
    else if(sample.arrivals&&((changed&&timing.lastGapMs>=500)||sample.traffic.ackPeakMs>=500))
      netDiagEvent('room_gap',sample);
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
    if(frameSave!==null)clearTimeout(frameSave);
    frameSave=null;lastFrameSave=-Infinity;
    resetTraffic();retained=[];pingHistory.length=0;storage.removeItem(storageKey);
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
  function beginNetworkRound(key) {
    if (!key || key === roundKey) return false;
    roundKey=key;
    resetNetworkDiagnostics();
    storage.setItem(storageKey+':round',roundKey);
    return true;
  }
  function networkDiagnosticsSnapshot() {
    return JSON.parse(
      JSON.stringify({
        ...metricsSystem.netDiag,
        roundKey,
        pingHistory,
        retainedIncidents:retained,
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
    recordNetPong,recordMovementAck,recordRoomSend,recordBotArrival,resetTraffic,
    recordNetCorrection,
    recordNetReject,
    resetNetworkDiagnostics,
    beginNetworkRound,
    networkDiagnosticsSnapshot,
    enableNetworkDiagnostics,
  });
}
