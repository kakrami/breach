import { createRoomBrowser } from '../room-discovery.js?v=4.14.139';
import {
  PROTOCOL_VERSION,
  ROOM_CODE_LENGTH,
  normalizeLoadoutClassId,
  normalizeLoadoutClasses,
  loadoutClassById,
  normalizeMelee,
  normalizeGameMode,
  gameModeSpec,
} from '../game-config.js?v=4.14.139';
import { createBotDecoder } from './botDecoder.js?v=4.14.139';
import { createMessageHandler } from './messages.js?v=4.14.139';
export function installRoomsSystem(game) {
  const handleMessage = createMessageHandler(game);
  const {
    widgetsSystem,
    preferencesSystem,
    mapsSystem,
    configSystem,
    controlsSystem,
    identitySystem,
    connectionSystem,
    sessionSystem,
    gearSystem,
    matchSystem,
    metricsSystem,
    updatesSystem,
    benchmarkSystem,
    lifecycleSystem,
    roomsSystem,
    navigationSystem,
  } = game;
  function normalizeCode(v) {
    return String(v || '')
      .toUpperCase()
      .replace(/[^A-HJ-NP-Z2-9]/g, '')
      .slice(0, ROOM_CODE_LENGTH);
  }
  function setStatus(text, tone = '') {
    widgetsSystem.menuStatus.textContent = text;
    widgetsSystem.menuStatus.className = `menu-status ${tone}`;
  }
  function apiToWs(base) {
    return base.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
  }
  function refreshMatches(options) {
    return roomsSystem.roomBrowser.refresh(options);
  }
  function renderMatches(rooms) {
    const visible = rooms;
    widgetsSystem.matchCount.textContent = rooms.length ? String(rooms.length) : '';
    if (!rooms.length) {
      widgetsSystem.matchList.replaceChildren(widgetsSystem.uiNode('div', 'No live matches.', 'empty'));
      return;
    }
    widgetsSystem.matchList.replaceChildren();
    for (const room of visible) {
      const row = widgetsSystem.tree.createElement('div');
      row.className = 'match';
      const left = widgetsSystem.tree.createElement('div');
      const blue = Number(room.blue) || 0,
        red = Number(room.red) || 0,
        blueBots = Number(room.blueBots) || 0,
        redBots = Number(room.redBots) || 0;
      const codeEl = widgetsSystem.tree.createElement('div');
      codeEl.className = 'match-code';
      codeEl.textContent = String(room.code || '');
      const botMeta = widgetsSystem.tree.createElement('div');
      botMeta.className = 'match-meta';
      const roomMode = normalizeGameMode(room.mode),
        roomSpec = gameModeSpec(roomMode),
        scoreText =
          roomSpec.scoreType === 'team'
            ? `${Number(room.blueScore) || 0}-${Number(room.redScore) || 0} / ${Number(room.scoreLimit) || roomSpec.scoreLimit}`
            : roomSpec.scoreType === 'player'
              ? `First ${Number(room.scoreLimit) || roomSpec.scoreLimit}`
              : 'Open play';
      botMeta.textContent = `${room.discoveryStale ? 'LAST SEEN · ' : ''}${room.custom ? 'CUSTOM · ' : ''}${room.mapId === 'custom-map' && room.mapName ? String(room.mapName).slice(0, 24) : mapsSystem.displayMapSpec(room.mapId).short} · ${roomSpec.short} · ${String(room.matchStatus || 'waiting').toUpperCase()} · ${scoreText} · Bots ${blueBots + redBots}`;
      if (room.custom) codeEl.classList.add('custom-match');
      const teamCounts = widgetsSystem.tree.createElement('div');
      teamCounts.className = 'team-counts';
      if (roomSpec.teamBased) {
        const blueChip = widgetsSystem.tree.createElement('span');
        blueChip.className = 'team-chip alpha';
        blueChip.textContent = `ALPHA ${blue}`;
        const redChip = widgetsSystem.tree.createElement('span');
        redChip.className = 'team-chip bravo';
        redChip.textContent = `BRAVO ${red}`;
        teamCounts.append(blueChip, redChip);
      } else {
        const ffaChip = widgetsSystem.tree.createElement('span');
        ffaChip.className = 'team-chip ffa';
        ffaChip.textContent = `COMBATANTS ${blue + red}`;
        teamCounts.append(ffaChip);
      }
      left.append(codeEl, botMeta, teamCounts);
      const meta = widgetsSystem.tree.createElement('div');
      meta.className = 'match-meta';
      meta.textContent = `${Number(room.players) || 0}/${Number(room.maxPlayers) || 0}`;
      const btn = widgetsSystem.tree.createElement('button');
      btn.className = 'btn icon-btn';
      btn.dataset.controllerKey = `room:${String(room.code || '')}`;
      btn.setAttribute('aria-label', `Join ${room.code}`);
      btn.textContent = 'JOIN';
      btn.addEventListener('click', () => joinMatch(room.code));
      row.append(left, meta, btn);
      widgetsSystem.matchList.append(row);
    }
  }
  async function createMatch() {
    void lifecycleSystem.shell.preferFullscreenFromGesture?.();
    const attempt = connectionSystem.beginInitialConnectionAttempt('Creating lobby…');
    sessionSystem.myName = identitySystem.safeName();
    sessionSystem.setLocalTeam(identitySystem.preferredTeam, {
      remember: false,
      source: 'create_prepare',
      refresh: false,
    });
    sessionSystem.godMode = false;
    gearSystem.primaryWeapon = identitySystem.preferredPrimary;
    gearSystem.secondaryWeapon = identitySystem.preferredSecondary;
    gearSystem.primaryAttachments = {
      ...identitySystem.preferredPrimaryAttachments,
    };
    gearSystem.secondaryAttachments = {
      ...identitySystem.preferredSecondaryAttachments,
    };
    gearSystem.tacticalEquipment = identitySystem.preferredTactical;
    gearSystem.lethalEquipment = identitySystem.preferredLethal;
    gearSystem.activeMelee=normalizeMelee(identitySystem.preferredLoadoutClasses?.find(c=>c.id===identitySystem.preferredActiveClassId)?.melee);
    gearSystem.pendingLoadout = null;
    sessionSystem.pendingTeam = '';
    preferencesSystem.preferences.setItem('breachName', sessionSystem.myName);
    disableMenu(true);
    setStatus('Creating lobby…');
    try {
      const response = await fetch(`${configSystem.ONLINE_API}/rooms`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          protocol: PROTOCOL_VERSION,
          client: identitySystem.clientId,
          auth: identitySystem.clientAuth,
        }),
        cache: 'no-store',
        signal: connectionSystem.initialConnectionSignal(attempt),
      });
      const data = await response.json();
      if (!connectionSystem.initialConnectionCurrent(attempt)) return;
      if (!response.ok) {
        if (response.status === 409) void updatesSystem.checkForClientUpdate('create-protocol');
        throw new Error(data.error || 'Could not create lobby.');
      }
      void connectMatch(data.code, false, attempt);
    } catch (err) {
      if (err?.name === 'AbortError' || !connectionSystem.initialConnectionCurrent(attempt)) return;
      connectionSystem.finishInitialConnectionAttempt();
      lifecycleSystem.shell.cancelConnection();
      setStatus(err.message || 'Could not create lobby.', 'error');
      disableMenu(false);
    }
  }
  async function joinMatch(code) {
    if (code.length !== ROOM_CODE_LENGTH) {
      setStatus('Enter a 4-character room code.', 'error');
      return;
    }
    void lifecycleSystem.shell.preferFullscreenFromGesture?.();
    const attempt = connectionSystem.beginInitialConnectionAttempt(`Joining ${code}…`);
    sessionSystem.myName = identitySystem.safeName();
    sessionSystem.setLocalTeam(identitySystem.preferredTeam, {
      remember: false,
      source: 'join_prepare',
      refresh: false,
    });
    sessionSystem.godMode = false;
    gearSystem.loadoutClasses = normalizeLoadoutClasses(identitySystem.preferredLoadoutClasses);
    gearSystem.activeClassId = normalizeLoadoutClassId(identitySystem.preferredActiveClassId);
    gearSystem.pendingClassId = '';
    {
      const c = loadoutClassById(gearSystem.loadoutClasses, gearSystem.activeClassId);
      gearSystem.primaryWeapon = c.primaryWeapon;
      gearSystem.secondaryWeapon = c.secondaryWeapon;
      gearSystem.primaryAttachments = {
        ...c.primaryAttachments,
      };
      gearSystem.secondaryAttachments = {
        ...c.secondaryAttachments,
      };
      gearSystem.tacticalEquipment = c.tactical;
      gearSystem.lethalEquipment = c.lethal;
      gearSystem.activeMelee=c.melee;
    }
    gearSystem.pendingLoadout = null;
    sessionSystem.pendingTeam = '';
    preferencesSystem.preferences.setItem('breachName', sessionSystem.myName);
    disableMenu(true);
    setStatus(`Joining ${code}…`);
    void connectMatch(code, false, attempt);
  }
  function disableMenu(disabled) {
    controlsSystem.$('createBtn').disabled = disabled;
    controlsSystem.$('joinBtn').disabled = disabled;
    controlsSystem.$('refreshBtn').disabled = disabled;
    widgetsSystem.nameInput.disabled = disabled;
    for (const btn of widgetsSystem.deployTabs) btn.disabled = disabled;
  }
  async function connectMatch(code, reconnecting = false, initialAttempt = null) {
    if (!reconnecting && !connectionSystem.initialConnectionCurrent(initialAttempt)) return;
    connectionSystem.invalidateConnection();
    const generation = connectionSystem.connectGeneration,
      room = normalizeCode(code);
    sessionSystem.currentRoom = room;
    if (!room) return;
    const current = () =>
      generation === connectionSystem.connectGeneration &&
      room === sessionSystem.currentRoom &&
      (reconnecting || connectionSystem.initialConnectionCurrent(initialAttempt));
    if (reconnecting) {
      connectionSystem.reconnectController = new AbortController();
      connectionSystem.rejoinDeadline = setTimeout(() => {
        if (!current() || !connectionSystem.rejoin) return;
        benchmarkSystem.benchmark.connection({
          type: 'timeout',
        });
        const stale = connectionSystem.socket;
        connectionSystem.socket = null;
        connectionSystem.sessionNetwork.stop();
        connectionSystem.invalidateConnection();
        try {
          stale?.close(1000, 'Retrying');
        } catch {}
        connectionSystem.scheduleReconnect();
      }, connectionSystem.INITIAL_CONNECTION_TIMEOUT_MS);
    }
    if (!reconnecting) lifecycleSystem.shell.updateConnection(`Connecting to ${sessionSystem.currentRoom}…`);
    connectionSystem.sessionNetwork.stop();
    const previousSocket = connectionSystem.socket;
    if(previousSocket)connectionSystem.voice?.suspend();
    connectionSystem.socket = null;
    try {
      previousSocket?.close(1000, 'Replacing connection');
    } catch {}
    let ticket = '';
    try {
      const signal = reconnecting
        ? connectionSystem.reconnectController.signal
        : connectionSystem.initialConnectionSignal(initialAttempt);
      if (!reconnecting && !signal) return;
      const ticketResponse = await fetch(
        `${configSystem.ONLINE_API}/rooms/${sessionSystem.currentRoom}/ticket`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            protocol: PROTOCOL_VERSION,
            client: identitySystem.clientId,
            auth: identitySystem.clientAuth,
            name: sessionSystem.myName || identitySystem.safeName(),
            team: sessionSystem.myTeam,
            primaryWeapon: gearSystem.primaryWeapon,
            secondaryWeapon: gearSystem.secondaryWeapon,
            primaryAttachments: gearSystem.primaryAttachments,
            secondaryAttachments: gearSystem.secondaryAttachments,
            tactical: gearSystem.tacticalEquipment,
            lethal: gearSystem.lethalEquipment,
            melee: gearSystem.activeMelee,
            loadoutClasses: gearSystem.loadoutClasses,
            activeClassId: gearSystem.activeClassId,
            killstreakSelection: gearSystem.killstreakSelection,
          }),
          cache: 'no-store',
          signal,
        },
      );
      if([429,503].includes(ticketResponse.status)&&reconnecting){
        if(current())connectionSystem.scheduleReconnect(true);
        return;
      }
      const ticketData = await ticketResponse.json();
      if (!current()) return;
      if (!ticketResponse.ok) {
        if (ticketResponse.status === 409) void updatesSystem.checkForClientUpdate('join-protocol');
        const message =
            ticketResponse.status === 409
              ? Number(ticketData.protocol) < PROTOCOL_VERSION
                ? 'SERVER UPDATE DEPLOYING · TRY AGAIN SHORTLY'
                : Number(ticketData.protocol) > PROTOCOL_VERSION
                  ? 'CLIENT UPDATE REQUIRED · REOPEN BREACH'
                  : 'MATCH UPDATED · CREATE OR JOIN A NEW MATCH'
              : ticketData.error || 'Could not authorize match connection.',
          error = new Error(reconnecting && [404,410].includes(ticketResponse.status)
            ? 'Room is no longer available. Join or create another match.' : message);
        error.terminal = [403, 404, 409, 410].includes(ticketResponse.status);
        throw error;
      }
      ticket = String(ticketData.ticket || '');
      if (!ticket) throw new Error('Server did not issue a join ticket.');
    } catch (err) {
      if (!current() || err?.name === 'AbortError') return;
      if (err?.terminal && reconnecting) {
        navigationSystem.leaveMatch();
        setStatus(err.message, 'error');
        return;
      }
      if (!lifecycleSystem.shell.inMatch && !reconnecting) {
        connectionSystem.finishInitialConnectionAttempt();
        lifecycleSystem.shell.cancelConnection();
        disableMenu(false);
        setStatus(err.message || 'Could not join match.', 'error');
      } else connectionSystem.scheduleReconnect();
      return;
    }
    if (!current()) return;
    const url = `${apiToWs(configSystem.ONLINE_API)}/rooms/${sessionSystem.currentRoom}/socket?botDelta=1&protocol=${PROTOCOL_VERSION}&ticket=${encodeURIComponent(ticket)}`;
    let ws;
    try {
      ws = new WebSocket(url);
      connectionSystem.socket = ws;
    } catch {
      if (!lifecycleSystem.shell.inMatch && !reconnecting) {
        connectionSystem.finishInitialConnectionAttempt();
        lifecycleSystem.shell.cancelConnection();
        disableMenu(false);
        setStatus('Could not open multiplayer connection.', 'error');
      } else connectionSystem.scheduleReconnect();
      return;
    }
    ws.addEventListener('open', () => {
      if (ws !== connectionSystem.socket) return;
      if (!reconnecting) connectionSystem.sessionNetwork.start(ws);
      else if(connectionSystem.rejoin)lifecycleSystem.shell.updateConnection?.('Restoring '+room+'…');
    });
    metricsSystem.resetTraffic?.();
    const decode = createBotDecoder();
    ws.addEventListener('message', (e) => {
      if (ws !== connectionSystem.socket) return;
      let m;
      try {
        m = decode(JSON.parse(e.data));
        if (!m) return;
        if(m.t==='voice'){connectionSystem.voice?.receive(m);return;}
        if(m.t==='pong'&&m.voice!==undefined)connectionSystem.voice?.sync(m.voice);
        if (m.t === 'moveAck') {
          const held = connectionSystem.movementWatch.held;
          if (held && connectionSystem.movementSync) {
            const p = m.pose;
            if (
              !p ||
              m.session !== matchSystem.matchState.sessionId ||
              ![p.x, p.y, p.z, p.verticalVelocity].every(Number.isFinite)
            )
              return;
          }
          if (!connectionSystem.rejoin && connectionSystem.movementWatch.confirm(m.probe, performance.now())) {
            metricsSystem.recordMovementAck?.(connectionSystem.movementWatch.lastAckMs);
            connectionSystem.sessionNetwork.confirmed(ws);
            if (held) connectionSystem.resumePrediction(m.pose);
          }
          return;
        }
        if (m.t === 'pong') {
          if (!connectionSystem.sessionNetwork.acknowledge(ws, m.clientAt)) return;
          // Fallback if a rolling server update stops issuing receipts.
          if (
            connectionSystem.movementWatch.held &&
            m.clientAt === connectionSystem.holdPing &&
            (!connectionSystem.movementSync || !m.movementSync)
          ) {
            connectionSystem.movementSync = false;
            connectionSystem.movementWatch.reset();
            connectionSystem.resumePrediction();
          }
        }
        if (connectionSystem.rejoin) {
          if (
            m.t !== 'welcome' ||
            m.self?.id !== identitySystem.clientId ||
            m.code !== sessionSystem.currentRoom
          )
            return;
          handleMessage(m);
          if (ws === connectionSystem.socket && connectionSystem.rejoin) {
            connectionSystem.completeRejoin(m);
            connectionSystem.sessionNetwork.start(ws);
          }
        } else handleMessage(m);
        if(m.t==='welcome'&&ws===connectionSystem.socket){
          setStatus('');
          connectionSystem.voice?.welcome(ws,m.code);
        }
      } catch (error) {
        metricsSystem.netDiag.messageErrors++;
        console.error('WebSocket message handling failed', error);
        // A received welcome is not a completed join. Unwind only this socket's attempt.
        if (m?.t === 'welcome' && !reconnecting && current() && ws === connectionSystem.socket) {
          const reason = 'Could not open the lobby. Please try again.';
          connectionSystem.cancelInitialConnection(reason);
          try {
            navigationSystem.leaveMatch();
          } finally {
            setStatus(reason, 'error');
          }
        }
      }
    });
    ws.addEventListener('close', (e) => {
      connectionSystem.sessionNetwork.stop(ws);
      if (ws !== connectionSystem.socket) return;
      connectionSystem.voice?.suspend();
      connectionSystem.socket = null;
      clearTimeout(connectionSystem.rejoinDeadline);
      metricsSystem.netDiag.socketCloses++;
      metricsSystem.netDiagEvent('close', {
        code: e.code || 0,
      });
      if (e.code === 4001) {
        navigationSystem.leaveMatch();
        setStatus('This player joined in another tab.', 'error');
        return;
      }
      if(e.code===4003){navigationSystem.leaveMatch();setStatus('Removed by host.','error');return;}
      if (e.code === 4009) {
        navigationSystem.leaveMatch();
        setStatus(e.reason || 'MATCH UPDATED · CREATE A NEW MATCH', 'error');
        void updatesSystem.checkForClientUpdate('closed-protocol');
        return;
      }
      if (!reconnecting && connectionSystem.initialConnectionAttempt) {
        connectionSystem.finishInitialConnectionAttempt();
        lifecycleSystem.shell.cancelConnection();
        disableMenu(false);
        setStatus(e.reason || 'Could not join match.', 'error');
        return;
      }
      if (!sessionSystem.roomSessionActive() && !reconnecting) {
        lifecycleSystem.shell.cancelConnection();
        disableMenu(false);
        setStatus(e.reason || 'Could not join match.', 'error');
        return;
      }
      // Intentional leaves detach the socket first. A peer can also close
      // normally while this browser is still inside a live match.
      if (sessionSystem.roomSessionActive()) connectionSystem.beginRejoin(e.code || 0);
    });
    ws.addEventListener('error', () => {
      if (ws !== connectionSystem.socket) return;
      metricsSystem.netDiag.socketErrors++;
      metricsSystem.netDiagEvent('socket_error');
      if (!lifecycleSystem.shell.inMatch) setStatus('Multiplayer server unreachable.', 'error');
    });
  }
  function createBrowser() {
    roomsSystem.roomBrowser = createRoomBrowser({
      url: `${configSystem.ONLINE_API}/rooms`,
      onChange: (state) => renderMatches(state.rows),
    });
  }
  Object.assign(roomsSystem, {
    normalizeCode,
    setStatus,
    refreshMatches,
    createMatch,
    joinMatch,
    disableMenu,
    connectMatch,
    createBrowser,
  });
}
