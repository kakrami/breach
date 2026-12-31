import { ROOM_CODE_LENGTH } from '../game-config.js?v=4.14.136';
import { relationshipFor, relationshipColor } from '../team-model.js?v=4.14.136';
import { matchAllowsMovement } from '../gameplay-phase.js?v=4.14.136';
export function installChatSystem({
  widgetsSystem,
  tuningSystem,
  rulesSystem,
  controlsSystem,
  identitySystem,
  hudSystem,
  connectionSystem,
  sessionSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  combatSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  lifecycleSystem,
  roomsSystem,
  touchSystem,
  equipmentSystem,
  reticleSystem,
}) {
  let chatDraft, gameTextEditorDraft;
  chatSystem.chatMessages = [];
  chatSystem.chatOpen = false;
  chatDraft = '';
  chatSystem.chatShift = false;
  chatSystem.chatChannel = 'team';
  chatSystem.chatScroll = 0;
  chatSystem.chatDrag = null;
  chatSystem.chatPanel = null;
  chatSystem.gameTextEditorTarget = null;
  gameTextEditorDraft = '';
  chatSystem.gameTextEditorShift = true;
  function gameTextMode() {
    return chatSystem.gameTextEditorTarget?.dataset?.textMode || 'callsign';
  }
  function normalizeGameTextDraft(value) {
    let text = String(value ?? '').replace(/[<>\u0000-\u001f\u007f]/g, '');
    if (gameTextMode() === 'code')
      text = text
        .toUpperCase()
        .replace(/[^A-HJ-NP-Z2-9]/g, '')
        .slice(0, ROOM_CODE_LENGTH);
    else {
      const max = Math.max(1, Number(chatSystem.gameTextEditorTarget?.dataset?.maxlength) || 18);
      text = text.replace(/\s+/g, ' ');
      text =
        chatSystem.gameTextEditorTarget === widgetsSystem.nameInput
          ? Array.from(text).slice(0, max).join('')
          : text.slice(0, max);
    }
    return text;
  }
  function renderKeyboardLetterCase(root, dataKey, caps) {
    for (const key of root?.querySelectorAll?.(`[data-${dataKey}-char]`) || []) {
      const raw = String(key.dataset?.[`${dataKey}Char`] || '');
      if (/^[a-z]$/i.test(raw)) key.textContent = caps ? raw.toUpperCase() : raw.toLowerCase();
    }
  }
  function renderGameTextEditor() {
    if (!chatSystem.gameTextEditorTarget) return;
    const codeMode = gameTextMode() === 'code',
      caps = codeMode || chatSystem.gameTextEditorShift;
    widgetsSystem.gameTextEditorValue.textContent = gameTextEditorDraft;
    widgetsSystem.gameTextEditorPlaceholder.textContent = gameTextEditorDraft
      ? ''
      : chatSystem.gameTextEditorTarget.dataset.placeholder || '';
    widgetsSystem.gameTextShiftBtn?.classList.toggle('active', caps);
    if (widgetsSystem.gameTextShiftBtn) {
      widgetsSystem.gameTextShiftBtn.textContent = caps ? 'CAPS ON' : 'CAPS';
      widgetsSystem.gameTextShiftBtn.disabled = codeMode;
    }
    widgetsSystem.gameTextEditor.dataset.submitLabel = codeMode ? 'JOIN' : 'DONE';
    const done = widgetsSystem.gameTextKeyboard?.querySelector('[data-editor-action="done"]');
    if (done) done.disabled = codeMode && gameTextEditorDraft.length !== ROOM_CODE_LENGTH;
    widgetsSystem.gameTextKeyboard?.classList.toggle('code-mode', codeMode);
    renderKeyboardLetterCase(widgetsSystem.gameTextKeyboard, 'editor', caps);
  }
  function openGameTextEditor(target) {
    if (!target || target.disabled) return false;
    chatSystem.gameTextEditorTarget = target;
    gameTextEditorDraft = String(target.value || '');
    chatSystem.gameTextEditorShift = gameTextMode() === 'code';
    const mode = gameTextMode();
    widgetsSystem.gameTextEditorTitle.textContent =
      mode === 'code' ? 'ROOM CODE' : mode === 'preset' ? 'PRESET NAME' : mode === 'class' ? 'CLASS NAME' : 'CALLSIGN';
    widgetsSystem.gameTextEditor.classList.remove('hide');
    renderGameTextEditor();
    controllerNavigationSystem.clearControllerUiFocus();
    return true;
  }
  function closeGameTextEditor(commit) {
    if (!chatSystem.gameTextEditorTarget) return;
    const target = chatSystem.gameTextEditorTarget;
    if (commit) {
      target.value = normalizeGameTextDraft(gameTextEditorDraft);
      target.dispatchEvent(
        new Event('change', {
          bubbles: true,
        }),
      );
    }
    chatSystem.gameTextEditorTarget = null;
    gameTextEditorDraft = '';
    widgetsSystem.gameTextEditor.classList.add('hide');
    controllerNavigationSystem.clearControllerUiFocus();
    if (devicesSystem.controllerInputActive())
      requestAnimationFrame(() => {
        if (!chatSystem.gameTextEditorTarget && target.visible && controllerNavigationSystem.controllerUiSurface()?.contains(target))
          controllerNavigationSystem.setControllerUiFocus(target);
      });
  }
  function cancelGameTextEditor() {
    closeGameTextEditor(false);
  }
  function commitGameTextEditor() {
    const join = gameTextMode() === 'code';
    if (join && normalizeGameTextDraft(gameTextEditorDraft).length !== ROOM_CODE_LENGTH) return;
    closeGameTextEditor(true);
    if (join) void roomsSystem.joinMatch(roomsSystem.normalizeCode(widgetsSystem.codeInput.value));
  }
  function appendGameTextChar(char) {
    if (!chatSystem.gameTextEditorTarget) return;
    let out = String(char || '');
    if (gameTextMode() === 'code') {
      out = out.toUpperCase();
      if (!/^[A-HJ-NP-Z2-9]$/.test(out)) return;
    } else if (/^[a-z]$/i.test(out)) {
      out = chatSystem.gameTextEditorShift ? out.toUpperCase() : out.toLowerCase();
    }
    const max =
      gameTextMode() === 'code'
        ? ROOM_CODE_LENGTH
        : Math.max(1, Number(chatSystem.gameTextEditorTarget.dataset.maxlength) || 18);
    if (
      (chatSystem.gameTextEditorTarget === widgetsSystem.nameInput
        ? Array.from(gameTextEditorDraft).length
        : gameTextEditorDraft.length) >= max
    )
      return;
    gameTextEditorDraft = normalizeGameTextDraft(gameTextEditorDraft + out);
    renderGameTextEditor();
  }
  function backspaceGameText() {
    if (!chatSystem.gameTextEditorTarget || !gameTextEditorDraft) return;
    gameTextEditorDraft = Array.from(gameTextEditorDraft).slice(0, -1).join('');
    renderGameTextEditor();
  }
  function handleGameTextEditorButton(btn) {
    if (!chatSystem.gameTextEditorTarget) return;
    const char = btn.dataset.editorChar,
      action = btn.dataset.editorAction;
    if (char != null) {
      appendGameTextChar(char);
      return;
    }
    if (action === 'shift') {
      chatSystem.gameTextEditorShift = !chatSystem.gameTextEditorShift;
      renderGameTextEditor();
      return;
    }
    if (action === 'backspace') {
      backspaceGameText();
      return;
    }
    if (action === 'space') {
      if (gameTextMode() !== 'code') appendGameTextChar(' ');
      return;
    }
    if (action === 'cancel') {
      cancelGameTextEditor();
      return;
    }
    if (action === 'done') commitGameTextEditor();
  }
  function handlePhysicalGameTextKey(e) {
    if (!chatSystem.gameTextEditorTarget) return false;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      cancelGameTextEditor();
      return true;
    }
    if (e.key === 'Enter') {
      commitGameTextEditor();
      return true;
    }
    if (e.key === 'Backspace') {
      backspaceGameText();
      return true;
    }
    if (e.key === ' ') {
      if (gameTextMode() !== 'code') appendGameTextChar(' ');
      return true;
    }
    if (
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      (chatSystem.gameTextEditorTarget === widgetsSystem.nameInput
        ? Array.from(e.key || '').length === 1
        : e.key?.length === 1)
    ) {
      if (gameTextMode() === 'code') appendGameTextChar(e.key);
      else {
        const max = Math.max(1, Number(chatSystem.gameTextEditorTarget.dataset.maxlength) || 18);
        if (
          (chatSystem.gameTextEditorTarget === widgetsSystem.nameInput
            ? Array.from(gameTextEditorDraft).length
            : gameTextEditorDraft.length) < max
        ) {
          gameTextEditorDraft = normalizeGameTextDraft(gameTextEditorDraft + e.key);
          renderGameTextEditor();
        }
      }
    }
    return true;
  }
  function cleanChatText(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, tuningSystem.CHAT_MAX_LENGTH);
  }
  function syncNativeChatHistory({ follow = false } = {}) {
    const history = controlsSystem.$('nativeChatHistory');
    if (!history) return;
    const atBottom = follow || history.scrollHeight - history.clientHeight - history.scrollTop < 48,
      previousScroll = history.scrollTop;
    const rows = chatSystem.chatMessages.map((item) => {
      const mine = identitySystem.samePlayerId(item.id, identitySystem.clientId),
        tone = relationshipColor(
          relationshipFor({
            self: mine,
            bot: false,
            viewerTeam: sessionSystem.myTeam,
            actorTeam: item.team,
            teamBased: rulesSystem.currentModeSpec().teamBased,
          }),
        ),
        name = widgetsSystem.uiNode(
          'strong',
          `${item.name}${mine ? ' · YOU' : ''} · ${item.channel === 'team' ? 'TEAM' : 'ALL'}`,
          'native-chat-name',
        ),
        text = widgetsSystem.uiNode('span', item.text, 'native-chat-text'),
        row = widgetsSystem.uiNode('div', '', 'native-chat-message', {}, [name, text]);
      row.dataset.color = tone;
      name.style.color = tone;
      return row;
    });
    history.replaceChildren(...rows);
    history.scrollTop = previousScroll;
    if (follow) history.dataset.follow = 'true';
    if (atBottom)
      requestAnimationFrame(() => {
        if (chatSystem.chatOpen && history.isConnected) history.scrollTop = history.scrollHeight;
      });
  }
  function scrollNativeChatHistory(delta) {
    const history = controlsSystem.$('nativeChatHistory');
    if (!history || !chatSystem.chatOpen) return false;
    const pager = history.querySelectorAll('.native-pager-control');
    pager[delta < 0 ? 0 : 1]?.click();
    return true;
  }
  function receiveChatMessage(m) {
    const text = cleanChatText(m?.text),
      name =
        String(m?.name || 'Player')
          .replace(/[<>\u0000-\u001f]/g, '')
          .trim()
          .slice(0, 18) || 'Player';
    if (!text) return;
    chatSystem.chatMessages.push({
      id: String(m?.id || ''),
      name,
      team: String(m?.team || 'blue') === 'red' ? 'red' : 'blue',
      channel: m?.channel === 'team' ? 'team' : 'all',
      text,
      until: performance.now() + tuningSystem.CHAT_VISIBLE_MS,
    });
    if (chatSystem.chatOpen && chatSystem.chatScroll > 0) chatSystem.chatScroll++;
    while (chatSystem.chatMessages.length > tuningSystem.CHAT_MAX_MESSAGES) chatSystem.chatMessages.shift();
    if (chatSystem.chatOpen)
      syncNativeChatHistory({
        follow: true,
      });
    hudSystem.invalidate();
  }
  function renderChatDraft() {
    if (!rulesSystem.currentModeSpec().teamBased) chatSystem.chatChannel = 'all';
    for (const channel of ['team', 'all']) {
      const btn = controlsSystem.$('chatChannel-' + channel);
      if (btn) {
        btn.disabled = channel === 'team' && !rulesSystem.currentModeSpec().teamBased;
        btn.classList.toggle('active', chatSystem.chatChannel === channel);
        btn.setAttribute('aria-pressed', String(chatSystem.chatChannel === channel));
      }
    }
    widgetsSystem.chatComposer.dataset.channel = chatSystem.chatChannel;
    widgetsSystem.chatSendBtn.disabled = !cleanChatText(chatDraft);
    const text = chatDraft.slice(0, tuningSystem.CHAT_MAX_LENGTH);
    widgetsSystem.chatInputText.textContent = text;
    widgetsSystem.chatInput.classList.toggle('has-text', !!text);
    widgetsSystem.chatShiftBtn?.classList.toggle('active', chatSystem.chatShift);
    if (widgetsSystem.chatShiftBtn)
      widgetsSystem.chatShiftBtn.textContent = chatSystem.chatShift ? 'CAPS ON' : 'CAPS';
    renderKeyboardLetterCase(widgetsSystem.chatKeyboard, 'chat', chatSystem.chatShift);
  }
  function setChatDraft(value) {
    chatDraft = String(value ?? '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .slice(0, tuningSystem.CHAT_MAX_LENGTH);
    renderChatDraft();
  }
  function appendChatCharacter(char) {
    if (!chatSystem.chatOpen || chatDraft.length >= tuningSystem.CHAT_MAX_LENGTH) return;
    let out = String(char || '');
    if (!out) return;
    if (/^[a-z]$/i.test(out)) {
      out = chatSystem.chatShift ? out.toUpperCase() : out.toLowerCase();
    }
    setChatDraft(chatDraft + out);
  }
  function backspaceChat() {
    if (!chatDraft) return;
    const chars = Array.from(chatDraft);
    chars.pop();
    setChatDraft(chars.join(''));
  }
  function handleChatKeyboardButton(btn) {
    const char = btn.dataset.chatChar,
      action = btn.dataset.chatAction;
    if (char != null) {
      appendChatCharacter(char);
      return;
    }
    if (action === 'shift') {
      chatSystem.chatShift = !chatSystem.chatShift;
      renderChatDraft();
      return;
    }
    if (action === 'backspace') {
      backspaceChat();
      return;
    }
    if (action === 'space') {
      appendChatCharacter(' ');
      return;
    }
    if (action === 'send') {
      submitChat();
      return;
    }
    if (action === 'cancel') void dismissChat();
  }
  function handlePhysicalChatKey(e) {
    if (!chatSystem.chatOpen) return false;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      void dismissChat();
      return true;
    }
    if (e.code === 'PageUp' || e.code === 'PageDown') {
      const history = controlsSystem.$('nativeChatHistory');
      scrollNativeChatHistory((e.code === 'PageUp' ? -1 : 1) * Math.max(48, history?.clientHeight || 240));
      return true;
    }
    if (e.key === 'Enter') {
      submitChat();
      return true;
    }
    if (e.key === 'Backspace') {
      backspaceChat();
      return true;
    }
    if (e.key === ' ') {
      if (chatDraft.length < tuningSystem.CHAT_MAX_LENGTH) setChatDraft(chatDraft + ' ');
      return true;
    }
    if (
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      e.key?.length === 1 &&
      chatDraft.length < tuningSystem.CHAT_MAX_LENGTH
    )
      setChatDraft(chatDraft + e.key);
    return true;
  }
  function openChat() {
    if (
      chatSystem.chatOpen ||
      !lifecycleSystem.shell.inMatch ||
      lifecycleSystem.shell.paused ||
      lifecycleSystem.shell.panel ||
      lifecycleSystem.shell.connecting ||
      playerSystem.hp <= 0 ||
      !matchAllowsMovement(matchSystem.matchState)
    )
      return false;
    chatSystem.chatOpen = true;
    chatSystem.chatScroll = 0;
    chatSystem.chatDrag = null;
    chatSystem.chatPanel = null;
    scoresSystem.scoreboardOpen = false;
    chatSystem.chatShift = false;
    setChatDraft('');
    devicesSystem.suspendGameplayInput();
    widgetsSystem.chatComposer.classList.remove('hide');
    syncNativeChatHistory({
      follow: true,
    });
    if (
      (widgetsSystem.tree.pointerLockElement || widgetsSystem.tree.webkitPointerLockElement) ===
      widgetsSystem.canvas
    )
      (widgetsSystem.tree.exitPointerLock || widgetsSystem.tree.webkitExitPointerLock)?.call(
        widgetsSystem.tree,
      );
    hudSystem.hudLayout = null;
    hudSystem.invalidate();
    return true;
  }
  async function dismissChat({ restorePointer = true } = {}) {
    if (!chatSystem.chatOpen) {
      widgetsSystem.chatComposer.classList.add('hide');
      return false;
    }
    widgetsSystem.chatComposer.classList.add('hide');
    chatSystem.chatShift = false;
    setChatDraft('');
    movementSystem.keys.clear();
    touchSystem.resetTouchInput();
    combatSystem.clearFireInput();
    equipmentSystem.cancelEquipmentAction();
    const recapture =
      restorePointer &&
      devicesSystem.mouseCaptureRequired() &&
      lifecycleSystem.shell.inMatch &&
      !lifecycleSystem.shell.paused &&
      !lifecycleSystem.shell.panel &&
      !devicesSystem.controllerInputActive();
    const session = matchSystem.matchState.sessionId;
    chatSystem.chatOpen = false;
    chatSystem.chatScroll = 0;
    chatSystem.chatDrag = null;
    chatSystem.chatPanel = null;
    hudSystem.hudLayout = null;
    hudSystem.invalidate();
    if (recapture && !(await lifecycleSystem.shell.capturePointerFromGesture()) &&
        session === matchSystem.matchState.sessionId && lifecycleSystem.shell.canPlay && !chatSystem.chatOpen)
      feedbackSystem.showToast('CLICK GAME TO CAPTURE MOUSE');
    return true;
  }
  function submitChat() {
    if (!chatSystem.chatOpen) return;
    const text = cleanChatText(chatDraft);
    setChatDraft('');
    if (text) {
      if (connectionSystem.socket?.readyState === WebSocket.OPEN)
        connectionSystem.send({
          t: 'chat',
          text,
          channel: chatSystem.chatChannel,
        });
      else feedbackSystem.showToast('CHAT OFFLINE');
    }
    void dismissChat();
  }
  function clipHudText(c, text, maxWidth) {
    let out = String(text || '');
    if (c.measureText(out).width <= maxWidth) return out;
    const ell = '…';
    while (out.length > 1 && c.measureText(out + ell).width > maxWidth) out = out.slice(0, -1);
    return out + ell;
  }
  function drawChatFeed(c, L, w, h, now) {
    if (chatSystem.chatOpen) {
      chatSystem.chatPanel = null;
      return;
    }
    const r = L.chatFeed,
      rowH = identitySystem.isTouch ? 17 : 19,
      maxRows = Math.max(0, Math.floor(r.h / rowH));
    if (maxRows < 1) {
      chatSystem.chatPanel = null;
      return;
    }
    const source = chatSystem.chatMessages.filter((item) => chatSystem.chatOpen || item.until > now),
      rowLimit = Math.min(maxRows, chatSystem.chatOpen ? 12 : identitySystem.isTouch ? 3 : 5);
    if (!source.length) {
      chatSystem.chatPanel = {
        ...r,
        maxScroll: 0,
        rowH,
      };
      return;
    }
    const maxScroll = chatSystem.chatOpen ? Math.max(0, source.length - rowLimit) : 0;
    chatSystem.chatScroll = Math.max(0, Math.min(maxScroll, Math.round(chatSystem.chatScroll)));
    const end = Math.max(0, source.length - chatSystem.chatScroll),
      start = Math.max(0, end - rowLimit),
      visible = source.slice(start, end);
    chatSystem.chatPanel = {
      ...r,
      maxScroll,
      rowH,
    };
    const x = r.x,
      y = r.y,
      boxW = r.w;
    c.save();
    c.beginPath();
    c.rect(x, y, r.w, r.h);
    c.clip();
    c.shadowColor = 'rgba(0,0,0,.88)';
    c.shadowBlur = 3;
    c.shadowOffsetY = 1;
    let cy = y + rowH / 2;
    for (const item of visible) {
      const mine = identitySystem.samePlayerId(item.id, identitySystem.clientId),
        teamColor = relationshipColor(
          relationshipFor({
            self: mine,
            viewerTeam: sessionSystem.myTeam,
            actorTeam: item.team,
            teamBased: rulesSystem.currentModeSpec().teamBased,
          }),
        );
      c.textAlign = 'left';
      c.font = `900 ${identitySystem.isTouch ? 10 : 11}px system-ui`;
      c.fillStyle = mine ? tuningSystem.HUD_ACCENT : teamColor;
      const label = `${item.channel === 'team' ? '[TEAM] ' : ''}${item.name}: `;
      c.fillText(label, x + 2, cy);
      const lw = c.measureText(label).width;
      c.font = `800 ${identitySystem.isTouch ? 10 : 11}px system-ui`;
      c.fillStyle = 'rgba(244,248,250,.90)';
      c.fillText(clipHudText(c, item.text, boxW - lw - 8), x + 2 + lw, cy);
      cy += rowH;
    }
    c.shadowColor = 'transparent';
    if (chatSystem.chatOpen && maxScroll > 0) {
      const trackH = Math.max(24, Math.min(r.h, visible.length * rowH)),
        thumbH = Math.max(16, trackH * (rowLimit / source.length)),
        thumbY = y + (trackH - thumbH) * (1 - chatSystem.chatScroll / maxScroll);
      c.fillStyle = 'rgba(255,255,255,.22)';
      c.fillRect(x + r.w - 2, thumbY, 2, thumbH);
    }
    c.restore();
  }
  function drawChatButton(c, r) {
    if (!r) return;
    const active = chatSystem.chatOpen;
    c.save();
    reticleSystem.roundRect(
      c,
      r.x + 4,
      r.y + 4,
      r.w - 8,
      r.h - 8,
      10,
      'rgba(7,14,20,.64)',
      tuningSystem.HUD_LINE,
    );
    c.translate(r.x + r.w / 2, r.y + r.h / 2);
    c.strokeStyle = c.fillStyle = active ? tuningSystem.HUD_ACCENT : '#fff';
    c.lineWidth = 1.7;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-5, 6);
    c.lineTo(-9, 6);
    c.lineTo(-9, -7);
    c.lineTo(9, -7);
    c.lineTo(9, 6);
    c.lineTo(0, 6);
    c.lineTo(-5, 10);
    c.closePath();
    c.stroke();
    for (const x of [-4, 0, 4]) c.fillRect(x - 1, -1.5, 2, 2);
    c.restore();
  }
  function isEditableTarget(target) {
    return !!target?.isContentEditable || !!target?.closest?.('input,textarea,select');
  }
  Object.assign(chatSystem, {
    gameTextMode,
    renderGameTextEditor,
    openGameTextEditor,
    cancelGameTextEditor,
    commitGameTextEditor,
    appendGameTextChar,
    backspaceGameText,
    handleGameTextEditorButton,
    handlePhysicalGameTextKey,
    scrollNativeChatHistory,
    receiveChatMessage,
    renderChatDraft,
    appendChatCharacter,
    backspaceChat,
    handleChatKeyboardButton,
    handlePhysicalChatKey,
    openChat,
    dismissChat,
    submitChat,
    clipHudText,
    drawChatFeed,
    drawChatButton,
    isEditableTarget,
  });
}
