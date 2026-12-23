import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.39';
import { GAMEPAD_BUTTON } from '../gamepad-input.js?v=4.14.39';
export function installControllerNavigationSystem({
  loopSystem,
  replaysSystem,
  widgetsSystem,
  builderSystem,
  librarySystem,
  tuningSystem,
  rulesSystem,
  infectionSystem,
  controlsSystem,
  loadoutSystem,
  adminSystem,
  settingsSystem,
  connectionSystem,
  matchSystem,
  playerSystem,
  scoresSystem,
  rewardsSystem,
  devicesSystem,
  controllerNavigationSystem,
  chatSystem,
  lifecycleSystem,
  frameSystem,
  previewSystem,
  navigationSystem,
}) {
  let controllerUiEditing,
    controllerUiFocusKey,
    controllerFocusScope,
    controllerUiFocusMemory,
    controllerUiAxisDirection,
    controllerUiAxisNextAt,
    controllerUiAxisStartedAt,
    controllerUiAxisSamples,
    controllerUiAdjusting,
    CONTROLLER_NAV_GROUP_SELECTOR,
    GUNSMITH_CONTROLLER_POINTS;
  controllerNavigationSystem.controllerUiFocus = null;
  controllerUiEditing = null;
  controllerUiFocusKey = '';
  controllerFocusScope = '';
  controllerNavigationSystem.controllerScoreboardHeld = false;
  controllerUiFocusMemory = new Map();
  controllerUiAxisDirection = '';
  controllerUiAxisNextAt = 0;
  controllerUiAxisStartedAt = 0;
  controllerUiAdjusting = null;
  CONTROLLER_NAV_GROUP_SELECTOR =
    '.settings-grid,.weapon-fields,.loadout-choice-grid,.attachment-editor,.gunsmith-attachment-options,.loadout-class-list,.class-detail-grid,.gunsmith-callout-overlay,.gunsmith-inspector,.loadout-view-nav,.lobby-mode-picker,.lobby-setup-row,.lobby-team-picker,.lobby-side-tabs,.lobby-header-actions,.lobby-footer-actions,.lobby-player-actions,.admin-bot-controls,.pause-actions,.pause-actions-player,.pause-actions-system,.join-controls,.lobby-map-choice-grid,.killstreak-choice-grid,.lobby-cheat-tabs,.chat-key-row,.game-text-key-row';
  function finishControllerUiAdjustment() {
    const state = controllerUiAdjusting;
    if (!state) return;
    controllerUiAdjusting = null;
    state.el?.classList?.remove('controller-adjusting');
    if (state.el && String(state.el.value) !== state.startValue)
      state.el.dispatchEvent(
        new Event('change', {
          bubbles: true,
        }),
      );
  }
  function clearControllerUiEditing() {
    finishControllerUiAdjustment();
    if (controllerUiEditing?.classList) controllerUiEditing.classList.remove('controller-editing');
    controllerUiEditing = null;
  }
  function controllerFocusKey(el) {
    if (!el) return '';
    if (el.dataset?.controllerKey) return `controller:${el.dataset.controllerKey}`;
    if (el.id) return `id:${el.id}`;
    const stableData = [
      'deployTab',
      'lobbySideTab',
      'lobbyCheatTab',
      'lobbyAdminGod',
      'lobbyAdminRole',
      'adminGod',
      'adminRole',
      'lobbyMapChoice',
      'lobbyMode',
      'killstreakChoice',
      'loadoutChoice',
      'loadoutClass',
      'loadoutEditItem',
      'loadoutBackClass',
      'loadoutBackClasses',
      'loadoutWeaponPickerToggle',
      'loadoutAdsPreview',
      'calloutSlot',
      'matchPrimaryChoice',
      'matchTacticalChoice',
      'matchLethalChoice',
      'settingsTab',
      'adminTab',
      'chatChar',
      'chatAction',
      'editorChar',
      'editorAction',
      'gameControl',
    ];
    for (const key of stableData) {
      const value = el.dataset?.[key];
      if (value != null && value !== '') return `data:${key}:${value}`;
    }
    const text = String(el.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48);
    return `${el.tagName || ''}:${text}`;
  }
  function clearControllerUiFocus() {
    clearControllerUiEditing();
    if (controllerNavigationSystem.controllerUiFocus?.classList) {
      controllerNavigationSystem.controllerUiFocus
        .closest?.('.loadout-class-card')
        ?.classList.remove('controller-card-focus');
      controllerNavigationSystem.controllerUiFocus.classList.remove('controller-focus');
    }
    controllerNavigationSystem.controllerUiFocus = null;
    controllerUiFocusKey = '';
  }
  function resetControllerUiAxis() {
    controllerUiAxisDirection = '';
    controllerUiAxisNextAt = 0;
    controllerUiAxisStartedAt = 0;
  }
  function controllerEditableField(el) {
    return !!el?.matches?.(
      '[data-menu-adjust="true"],[data-game-control="cycle"],[data-game-control="stepper"],[data-game-control="slider"],select:not([disabled]),input[type="range"]:not([disabled]),input[type="number"]:not([disabled])',
    );
  }
  function setControllerUiEditing(el) {
    if (!controllerEditableField(el)) return false;
    clearControllerUiEditing();
    controllerUiEditing = el;
    el.classList.add('controller-editing');
    return true;
  }
  function controllerUiSurface() {
    if (!widgetsSystem.rotateGate.classList.contains('hide')) return widgetsSystem.rotateGate;
    if (!widgetsSystem.entryScreen.classList.contains('hide')) return widgetsSystem.entryScreen;
    if (librarySystem.mapDeletePromptOpen()) return widgetsSystem.mapDeleteConfirm;
    if (navigationSystem.lobbyQuitPromptOpen()) return widgetsSystem.lobbyQuitConfirm;
    if (lifecycleSystem.shell.connecting) return widgetsSystem.connectionOverlay;
    if (chatSystem.gameTextEditorTarget) return widgetsSystem.gameTextEditor;
    if (chatSystem.chatOpen) return widgetsSystem.chatComposer;
    if (lifecycleSystem.shell.panel === SHELL_PANEL.SETTINGS) return controlsSystem.$('settingsPanel');
    if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) return controlsSystem.$('adminPanel');
    if (lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT) return controlsSystem.$('loadoutPanel');
    if (lifecycleSystem.shell.paused) return widgetsSystem.pause;
    if (lifecycleSystem.shell.inLobby) return widgetsSystem.lobbyScreen;
    if (!widgetsSystem.menu.classList.contains('hide')) return widgetsSystem.menu;
    return null;
  }
  function controllerPrimaryTablist(surface) {
    return surface?.querySelector?.('[data-controller-primary-tabs="true"]') || null;
  }
  function controllerLoadoutScope(surface) {
    const slot = loadoutSystem.loadoutFocusSlot[surface] || 'primary',
      key = `${surface}-${slot}`,
      layer = loadoutSystem.loadoutWeaponPickerOpen.has(key)
        ? 'picker'
        : loadoutSystem.loadoutAttachmentTrayOpen.has(key)
          ? `attachment:${loadoutSystem.loadoutAttachmentSlot[key]}`
          : 'overview';
    return `${loadoutSystem.loadoutWorkspaceMode[surface]}:${slot}:${layer}`;
  }
  function controllerUiScopeId(surface = controllerUiSurface()) {
    if (!surface) return '';
    const view = frameSystem.integratedMenu?.controllerView?.(surface);
    if (view) return view.scope;
    if (surface === widgetsSystem.lobbyScreen) {
      const side =
        surface.dataset.page ||
        surface.querySelector('[data-lobby-side-tab].active')?.dataset?.lobbySideTab ||
        'players';
      return side === 'loadout' ? `lobby:${side}:${controllerLoadoutScope('lobby')}` : `lobby:${side}`;
    }
    if (surface === widgetsSystem.menu)
      return `menu:${surface.querySelector('[data-deploy-view]:not([hidden]):not(.hide)')?.dataset?.deployView || 'play'}`;
    if (surface === controlsSystem.$('settingsPanel'))
      return `settings:${surface.querySelector('[data-settings-tab].active')?.dataset?.settingsTab || 'controls'}`;
    if (surface === controlsSystem.$('adminPanel'))
      return `admin:${adminSystem.activeAdminTab || 'gameplay'}`;
    if (surface === controlsSystem.$('loadoutPanel')) return `loadout:${controllerLoadoutScope('match')}`;
    if (surface === widgetsSystem.mapDeleteConfirm) return 'map-delete';
    if (surface === widgetsSystem.lobbyQuitConfirm) return 'lobby-quit';
    if (surface === widgetsSystem.pause) return 'pause';
    if (surface === widgetsSystem.chatComposer) return 'chat';
    if (surface === widgetsSystem.gameTextEditor) return 'editor';
    if (surface === widgetsSystem.entryScreen) return 'entry';
    return surface.id ? `surface:${surface.id}` : 'surface';
  }
  function controllerRememberFocus(el, surface = controllerUiSurface()) {
    const scope = controllerUiScopeId(surface),
      key = controllerFocusKey(el);
    if (scope && key) controllerUiFocusMemory.set(scope, key);
  }
  function controllerElementVisible(el, surface) {
    if (!el || !surface || !surface.contains(el) || el.disabled) return false;
    if (el.closest('[hidden],.hide,[inert],[aria-hidden="true"],[aria-disabled="true"]')) return false;
    const style = widgetsSystem.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)
      return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2) return false;
    return true;
  }
  function controllerFocusableElements() {
    const surface = controllerUiSurface();
    if (!surface) return [];
    // Use the same clipped, enabled controls as pointer input. The backing
    // tree also contains legacy panels and cached controls from earlier pages.
    const hits = frameSystem.nativeRenderer?.hits;
    if (hits?.length && hits[0].screen === surface && hits[0].node.dataset?.integratedControl)
      return hits
        .filter(
          ({ node }) =>
            node.dataset?.integratedControl &&
            !node.hidden &&
            !node.disabled &&
            node.dataset.menuPreview !== 'true' &&
            node.dataset.sliderStepper !== 'true',
        )
        .map(({ node }) => node);
    const selector =
      'button:not([disabled]):not(.game-control-arrow):not(.gunsmith-ads-preview),[role="button"][tabindex="0"],[role="tab"]:not([disabled]),[data-game-control][tabindex="0"]:not(.disabled),[data-controller-focusable="true"],select:not([disabled]),input[type="range"]:not([disabled]),input[type="number"]:not([disabled]),input[type="checkbox"]:not([disabled]),input[type="radio"]:not([disabled])';
    return [...new Set(surface.querySelectorAll(selector))].filter((el) =>
      controllerElementVisible(el, surface),
    );
  }
  function controllerRevealFocusedElement(el, surface) {
    if (!el || !surface) return;
    let node = el.parentElement,
      er = el.getBoundingClientRect();
    while (node && node !== widgetsSystem.tree.body) {
      const style = widgetsSystem.getComputedStyle(node),
        canY = /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 2,
        canX = /(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 2;
      if (canY || canX) {
        const r = node.getBoundingClientRect();
        if (canY) {
          if (er.top < r.top) node.scrollTop -= r.top - er.top;
          else if (er.bottom > r.bottom) node.scrollTop += er.bottom - r.bottom;
        }
        if (canX) {
          if (er.left < r.left) node.scrollLeft -= r.left - er.left;
          else if (er.right > r.right) node.scrollLeft += er.right - r.right;
        }
        er = el.getBoundingClientRect();
      }
      if (node === surface) break;
      node = node.parentElement;
    }
  }
  function setControllerUiFocus(el) {
    const surface = controllerUiSurface();
    if (!controllerElementVisible(el, surface)) return false;
    if (controllerNavigationSystem.controllerUiFocus === el && widgetsSystem.tree.activeElement === el)
      return true;
    if (controllerUiEditing && controllerUiEditing !== el) clearControllerUiEditing();
    else finishControllerUiAdjustment();
    if (controllerNavigationSystem.controllerUiFocus?.classList) {
      controllerNavigationSystem.controllerUiFocus
        .closest?.('.loadout-class-card')
        ?.classList.remove('controller-card-focus');
      controllerNavigationSystem.controllerUiFocus.classList.remove('controller-focus');
    }
    controllerNavigationSystem.controllerUiFocus = el;
    frameSystem.nativeRenderer?.invalidate();
    controllerUiFocusKey = controllerFocusKey(el);
    controllerRememberFocus(el, surface);
    el.classList.add('controller-focus');
    el.closest?.('.loadout-class-card')?.classList.add('controller-card-focus');
    try {
      el.focus?.({
        preventScroll: true,
      });
    } catch {
      try {
        el.focus?.();
      } catch {}
    }
    controllerRevealFocusedElement(el, surface);
    return true;
  }
  function queueControllerUiFocus(key, { fallback = null } = {}) {
    if (!devicesSystem.controllerInputActive() || !key) return;
    const origin = controllerUiScopeId(),
      expected = String(key),
      attempt = () => {
        if (controllerUiScopeId() !== origin) return true;
        const surface = controllerUiSurface(),
          list = controllerFocusableElements();
        if (!surface || !list.length) return false;
        const target =
          list.find(
            (el) =>
              el.dataset?.controllerKey === expected ||
              controllerFocusKey(el) === expected ||
              controllerFocusKey(el) === `controller:${expected}`,
          ) || (typeof fallback === 'function' ? fallback(list, surface) : null);
        return target ? setControllerUiFocus(target) : false;
      };
    requestAnimationFrame(() => {
      if (!attempt()) requestAnimationFrame(attempt);
    });
  }
  function controllerPreferredRegion(surface) {
    if (!surface) return null;
    if (surface === widgetsSystem.mapDeleteConfirm)
      return surface.querySelector('.lobby-quit-card') || surface;
    if (surface === widgetsSystem.lobbyQuitConfirm)
      return surface.querySelector('.lobby-quit-card') || surface;
    if (surface === widgetsSystem.lobbyScreen)
      return surface.querySelector('[data-lobby-side-view].active:not([hidden])') || surface;
    if (surface === widgetsSystem.menu)
      return surface.querySelector('.deploy-view:not([hidden]):not(.hide)') || surface;
    if (surface === controlsSystem.$('settingsPanel'))
      return surface.querySelector('[data-settings-page].active:not([hidden])') || surface;
    if (surface === controlsSystem.$('adminPanel'))
      return surface.querySelector('[data-admin-page]:not([hidden]):not(.hide)') || surface;
    if (surface === controlsSystem.$('loadoutPanel'))
      return (
        surface.querySelector(
          '[data-loadout-classes-view="match"]:not([hidden]),[data-loadout-class-view="match"]:not([hidden]),[data-loadout-item-view="match"]:not([hidden])',
        ) || surface
      );
    return surface;
  }
  function preferredControllerFocus(list, surface) {
    if (!list.length) return null;
    const chatDefault =
      surface === widgetsSystem.chatComposer
        ? list.find((el) => el.dataset?.chatChar === 'q')
        : surface === widgetsSystem.gameTextEditor
          ? list.find((el) => el.dataset?.editorChar === 'q')
          : null;
    if (chatDefault) return chatDefault;
    const region = controllerPreferredRegion(surface),
      regionList = region && region !== surface ? list.filter((el) => region.contains(el)) : list;
    if (regionList.length) list = regionList;
    const activeNestedTab = list.find(
      (el) =>
        el.closest?.('[role="tablist"]') &&
        !el.closest?.('[data-controller-primary-tabs="true"]') &&
        el.getAttribute('aria-selected') === 'true',
    );
    if (activeNestedTab) return activeNestedTab;
    const primary =
      list.find((el) => el.dataset?.controllerDefault === 'true') ||
      list.find((el) => el.classList?.contains('active'));
    if (primary) return primary;
    const rr = (region || surface).getBoundingClientRect();
    return (
      list.reduce((best, el) => {
        const r = el.getBoundingClientRect(),
          top = Math.max(0, r.top - rr.top),
          left = Math.max(0, r.left - rr.left),
          score = top * 1.2 + left * 0.08;
        return !best || score < best.score
          ? {
              el,
              score,
            }
          : best;
      }, null)?.el || list[0]
    );
  }
  function ensureControllerUiFocus() {
    const surface = controllerUiSurface(),
      list = controllerFocusableElements();
    if (!surface || !list.length) {
      clearControllerUiFocus();
      return null;
    }
    const scope = controllerUiScopeId(surface);
    const view = frameSystem.integratedMenu?.controllerView?.(surface);
    if (view) {
      const current = controllerNavigationSystem.controllerUiFocus;
      const changed = scope !== controllerFocusScope;
      if (!changed && list.includes(current)) {
        if (widgetsSystem.tree.activeElement !== current) setControllerUiFocus(current);
        return current;
      }
      if (changed) {
        resetControllerUiAxis();
        clearControllerUiEditing();
      }
      const returning =
        controllerFocusScope.endsWith(':scope') ||
        controllerFocusScope.endsWith(':confirm') ||
        controllerFocusScope.endsWith(':picker') ||
        /:lobby-(choice|range):/.test(controllerFocusScope);
      controllerFocusScope = scope;
      const remembered = controllerUiFocusMemory.get(scope);
      const prior = view.modal ? null : list.find((el) => controllerFocusKey(el) === remembered);
      const preferred = list.find((el) => el.dataset.integratedControl === view.preferred);
      const fallback =
        list.find((el) => el.dataset.controllerDefault === 'true') ||
        list.find((el) => el.classList.contains('active')) ||
        list[0];
      const chrome = /^(done|back|reset.*|section-.*)$/.test(prior?.dataset.integratedControl);
      setControllerUiFocus((!returning && chrome && preferred) || prior || preferred || fallback);
      return controllerNavigationSystem.controllerUiFocus;
    }
    if (scope !== controllerFocusScope || !list.includes(controllerNavigationSystem.controllerUiFocus)) {
      controllerFocusScope = scope;
      const rememberedKey = controllerUiFocusMemory.get(controllerUiScopeId(surface)) || '',
        priorKey = controllerUiFocusKey || controllerFocusKey(controllerNavigationSystem.controllerUiFocus);
      const restored =
        (list.includes(widgetsSystem.tree.activeElement) ? widgetsSystem.tree.activeElement : null) ||
        (rememberedKey && list.find((el) => controllerFocusKey(el) === rememberedKey)) ||
        (priorKey && list.find((el) => controllerFocusKey(el) === priorKey)) ||
        null;
      setControllerUiFocus(restored || preferredControllerFocus(list, surface));
    }
    return controllerNavigationSystem.controllerUiFocus;
  }
  function intervalGap(a0, a1, b0, b1) {
    if (a1 < b0) return b0 - a1;
    if (b1 < a0) return a0 - b1;
    return 0;
  }
  function controllerNavGroup(el) {
    return el?.closest?.(CONTROLLER_NAV_GROUP_SELECTOR) || null;
  }
  function controllerDirectionScore(a, r, dx, dy) {
    const ax = a.left + a.width / 2,
      ay = a.top + a.height / 2,
      bx = r.left + r.width / 2,
      by = r.top + r.height / 2,
      vx = bx - ax,
      vy = by - ay;
    if ((dx < 0 && vx >= -3) || (dx > 0 && vx <= 3) || (dy < 0 && vy >= -3) || (dy > 0 && vy <= 3))
      return null;
    const horizontal = dx !== 0;
    const primary = horizontal
      ? Math.max(0, dx > 0 ? r.left - a.right : a.left - r.right)
      : Math.max(0, dy > 0 ? r.top - a.bottom : a.top - r.bottom);
    const crossGap = horizontal
      ? intervalGap(a.top, a.bottom, r.top, r.bottom)
      : intervalGap(a.left, a.right, r.left, r.right);
    const crossCenter = horizontal ? Math.abs(vy) : Math.abs(vx),
      centerPrimary = horizontal ? Math.abs(vx) : Math.abs(vy);
    const angleRatio = crossCenter / Math.max(1, centerPrimary);
    const aligned =
      crossGap <=
      Math.max(8, (horizontal ? Math.min(a.height, r.height) : Math.min(a.width, r.width)) * 0.18);
    if (!aligned && angleRatio > 1.0) return null;
    const direct = aligned || angleRatio <= 0.55;
    return {
      score: primary + crossGap * 5.5 + crossCenter * 0.28 + centerPrimary * 0.03,
      direct,
    };
  }
  function controllerGridColumnCount(group) {
    const raw = widgetsSystem.getComputedStyle(group).gridTemplateColumns || '';
    const cols = raw.split(/\s+/).filter(Boolean).length;
    return Math.max(1, cols || 1);
  }
  function controllerGridMove(current, list, group, dx, dy) {
    const items = list.filter((el) => controllerNavGroup(el) === group);
    if (items.length < 2) return null;
    if (group.classList.contains('gunsmith-callout-overlay')) {
      const slot = current.dataset?.calloutSlot,
        from = GUNSMITH_CONTROLLER_POINTS[slot];
      if (!from) return null;
      let best = null,
        bestScore = Infinity;
      for (const el of items) {
        if (el === current) continue;
        const to = GUNSMITH_CONTROLLER_POINTS[el.dataset?.calloutSlot];
        if (!to) continue;
        const vx = to[0] - from[0],
          vy = to[1] - from[1];
        if ((dx < 0 && vx >= 0) || (dx > 0 && vx <= 0) || (dy < 0 && vy >= 0) || (dy > 0 && vy <= 0))
          continue;
        const primary = dx ? Math.abs(vx) : Math.abs(vy),
          cross = dx ? Math.abs(vy) : Math.abs(vx),
          score = primary + cross * 1.35;
        if (score < bestScore) {
          best = el;
          bestScore = score;
        }
      }
      if (best) return best;
      const key = String(current.dataset?.controllerKey || '').match(/^gunsmith:(.+):slot:/)?.[1] || '';
      if (dy < 0 && key) {
        const change = list.find((el) => el.dataset?.controllerKey === `weapon-toggle:${key}`);
        if (change) return change;
      }
      return null;
    }
    if (
      group.matches(
        '.class-detail-grid,.gunsmith-attachment-options,.loadout-choice-grid,.equipment-choice-grid,.killstreak-choice-grid',
      )
    ) {
      const cols = controllerGridColumnCount(group),
        idx = items.indexOf(current);
      if (idx < 0) return current;
      if (dx) {
        const next = idx + (dx > 0 ? 1 : -1);
        if (next < 0 || next >= items.length || Math.floor(next / cols) !== Math.floor(idx / cols))
          return null;
        return items[next] || current;
      }
      if (dy) {
        const next = idx + (dy > 0 ? cols : -cols);
        if (next < 0 || next >= items.length) return null;
        return items[next] || null;
      }
      return current;
    }
    return null;
  }
  function moveControllerUiFocus(dx, dy) {
    if (frameSystem.integratedMenu.nudgeHud(dx, dy)) return true;
    const railTarget = frameSystem.integratedMenu.moveRailFocus(dx, dy);
    if (railTarget) {
      frameSystem.nativeRenderer.render();
      setControllerUiFocus(railTarget);
      return true;
    }
    const list = controllerFocusableElements();
    if (!list.length) return false;
    const current = ensureControllerUiFocus();
    if (!current) return false;
    // The weapon pins sit at different heights. Traverse in screen order
    // so that a raised optic or a low magazine can never be skipped.
    if (dx && controllerFocusScope.includes(':kit-')) {
      const row = list
        .filter((el) => /^(part-|prev-item|next-item)/.test(el.dataset.integratedControl))
        .sort((a, b) => a.visualRect.x - b.visualRect.x);
      const i = row.indexOf(current);
      if (i >= 0 && row[i + dx]) {
        setControllerUiFocus(row[i + dx]);
        return true;
      }
    }
    // The action list is offset from the profile strip by the cover art.
    if (controllerFocusScope === 'menu:home') {
      const key = current.dataset.integratedControl;
      const rows = [['profile', 'Settings'], ['create'], ['rooms'], ['code'], ['armory', 'builder']];
      const i = rows.findIndex((row) => row.includes(key));
      if (i >= 0) {
        const to = rows[i + dy];
        const id = dy ? to?.[0] : to[rows[i].indexOf(key) + dx];
        const next = list.find((el) => el.dataset.integratedControl === id);
        if (next) setControllerUiFocus(next);
        return true;
      }
    }
    // The weapon preview owns the entire column even though only its caption
    // is clickable. Enter the value list at its first row from the preview.
    const weaponPicker = list.find((el) => el.dataset.integratedControl === 'weapon-picker');
    const field = (el) => el.dataset?.fieldRow !== undefined;
    const target =
      dx > 0 && current === weaponPicker
        ? list.find(field)
        : dx < 0 && weaponPicker && field(current)
          ? weaponPicker
          : null;
    if (target) {
      setControllerUiFocus(target);
      return true;
    }
    const a = current.getBoundingClientRect(),
      group = controllerNavGroup(current),
      explicit = group ? controllerGridMove(current, list, group, dx, dy) : null;
    if (explicit) {
      setControllerUiFocus(explicit);
      return true;
    }
    let sameDirect = null,
      sameDirectScore = Infinity,
      direct = null,
      directScore = Infinity,
      sameFallback = null,
      sameFallbackScore = Infinity,
      fallback = null,
      fallbackScore = Infinity;
    for (const el of list) {
      if (el === current) continue;
      const rect = el.getBoundingClientRect();
      // Keep left/right within a tuning row. Otherwise a wide slider can
      // jump diagonally to a reset or the header when it has no neighbour.
      if (
        dx &&
        (el.dataset.menuAdjust === 'true' ||
          current.dataset.menuAdjust === 'true' ||
          current.dataset.integratedControl === 'weapon-picker' ||
          current.dataset.integratedControl?.startsWith('host-weapon-')) &&
        (rect.bottom <= a.top || rect.top >= a.bottom)
      )
        continue;
      const result = controllerDirectionScore(a, rect, dx, dy);
      if (!result) continue;
      const sameGroup = !!group && controllerNavGroup(el) === group;
      if (result.direct && sameGroup && result.score < sameDirectScore) {
        sameDirect = el;
        sameDirectScore = result.score;
      }
      if (result.direct && result.score < directScore) {
        direct = el;
        directScore = result.score;
      }
      if (sameGroup && result.score < sameFallbackScore) {
        sameFallback = el;
        sameFallbackScore = result.score;
      }
      if (result.score < fallbackScore) {
        fallback = el;
        fallbackScore = result.score;
      }
    }
    const best = sameDirect || direct || sameFallback || fallback;
    if (best) {
      setControllerUiFocus(best);
      return true;
    }
    return false;
  }
  function controllerUiDirection(pressed) {
    const held = devicesSystem.gamepadFrame.held || [],
      enterThreshold = 0.68,
      releaseThreshold = 0.4;
    let dx = 0,
      dy = 0,
      source = '';
    const dl = !!held[GAMEPAD_BUTTON.DPAD_LEFT],
      dr = !!held[GAMEPAD_BUTTON.DPAD_RIGHT],
      du = !!held[GAMEPAD_BUTTON.DPAD_UP],
      dd = !!held[GAMEPAD_BUTTON.DPAD_DOWN];
    const ddx = (dr ? 1 : 0) - (dl ? 1 : 0),
      ddy = (dd ? 1 : 0) - (du ? 1 : 0);
    if (ddx || ddy) {
      source = 'd';
      if (ddx && ddy) {
        const horizontalPressed = pressed[GAMEPAD_BUTTON.DPAD_LEFT] || pressed[GAMEPAD_BUTTON.DPAD_RIGHT],
          verticalPressed = pressed[GAMEPAD_BUTTON.DPAD_UP] || pressed[GAMEPAD_BUTTON.DPAD_DOWN];
        if (horizontalPressed && !verticalPressed) dx = ddx;
        else if (verticalPressed && !horizontalPressed) dy = ddy;
        else if (controllerUiAxisDirection.endsWith(`${ddx},0`)) dx = ddx;
        else dy = ddy;
      } else {
        dx = ddx;
        dy = ddy;
      }
    } else {
      const x = Number(devicesSystem.gamepadFrame.moveX) || 0,
        y = Number(devicesSystem.gamepadFrame.moveY) || 0,
        latched = controllerUiAxisDirection.startsWith('s:'),
        threshold = latched ? releaseThreshold : enterThreshold;
      if (Math.max(Math.abs(x), Math.abs(y)) >= threshold) {
        source = 's';
        if (Math.abs(x) >= Math.abs(y)) dx = x > 0 ? 1 : -1;
        else dy = y > 0 ? 1 : -1;
      }
    }
    if (!dx && !dy) {
      resetControllerUiAxis();
      return null;
    }
    const key = `${source}:${dx},${dy}`,
      now = performance.now(),
      justPressed =
        source === 'd' &&
        (pressed[GAMEPAD_BUTTON.DPAD_LEFT] ||
          pressed[GAMEPAD_BUTTON.DPAD_RIGHT] ||
          pressed[GAMEPAD_BUTTON.DPAD_UP] ||
          pressed[GAMEPAD_BUTTON.DPAD_DOWN]);
    if (key !== controllerUiAxisDirection || justPressed) {
      controllerUiAxisDirection = key;
      controllerUiAxisStartedAt = now;
      controllerUiAxisSamples = 1;
      controllerUiAxisNextAt = now + 360;
      return {
        dx,
        dy,
      };
    }
    // A slow frame during a screen change can outlast the repeat delay.
    // Require a third held sample before repeating a directional press.
    if (++controllerUiAxisSamples >= 3 && now >= controllerUiAxisNextAt) {
      const heldFor = now - controllerUiAxisStartedAt,
        delay = heldFor >= 2400 ? 55 : heldFor >= 1200 ? 80 : 115;
      controllerUiAxisNextAt = now + delay;
      return {
        dx,
        dy,
      };
    }
    return null;
  }
  function controllerFieldAdjustHeld() {
    const held = devicesSystem.gamepadFrame.held || [];
    if (held[GAMEPAD_BUTTON.DPAD_LEFT] || held[GAMEPAD_BUTTON.DPAD_RIGHT]) return true;
    return Math.abs(Number(devicesSystem.gamepadFrame.moveX) || 0) >= 0.4;
  }
  function stepControllerField(el, dir) {
    if (!controllerEditableField(el) || !dir) return false;
    if (controllerUiAdjusting?.el !== el) {
      finishControllerUiAdjustment();
      controllerUiAdjusting = {
        el,
        startValue: String(el.value),
      };
      el.classList.add('controller-adjusting');
    }
    if (el.dataset?.menuAdjust === 'true') {
      el._adjust?.(dir);
      return true;
    }
    if (el.matches?.('[data-game-control]'))
      return controlsSystem.adjustGameControl(el, dir, {
        commit: false,
      });
    if (el.tagName === 'SELECT') {
      const options = [...el.options].filter((option) => !option.disabled);
      if (!options.length) return false;
      let index = options.indexOf(el.selectedOptions?.[0]);
      if (index < 0) index = 0;
      const next = options[(index + dir + options.length) % options.length];
      el.value = next.value;
      el.dispatchEvent(
        new Event('change', {
          bubbles: true,
        }),
      );
      return true;
    }
    if (el.matches?.('input[type="range"],input[type="number"]')) {
      const cur = Number(el.value) || 0,
        min = Number.isFinite(Number(el.min)) ? Number(el.min) : -Infinity,
        max = Number.isFinite(Number(el.max)) ? Number(el.max) : Infinity,
        step = Math.abs(Number(el.step)) > 0 ? Math.abs(Number(el.step)) : 1;
      el.value = String(Math.max(min, Math.min(max, cur + step * dir)));
      el.dispatchEvent(
        new Event('input', {
          bubbles: true,
        }),
      );
      return true;
    }
    return false;
  }
  function cycleControllerTabs(direction) {
    if (frameSystem.integratedMenu.active()) return frameSystem.integratedMenu.cycle(direction);
    const surface = controllerUiSurface();
    if (!surface) return false;
    const tablist = controllerPrimaryTablist(surface);
    if (!tablist) return false;
    const tabs = [...tablist.querySelectorAll('[role="tab"],button')].filter(
      (el) => controllerElementVisible(el, surface) && !el.disabled,
    );
    if (tabs.length < 2) return false;
    let cur = tabs.findIndex(
      (el) => el.getAttribute('aria-selected') === 'true' || el.classList.contains('active'),
    );
    if (cur < 0) cur = 0;
    const next = (cur + direction + tabs.length) % tabs.length;
    finishControllerUiAdjustment();
    tabs[next].click();
    requestAnimationFrame(() => {
      if (controllerUiSurface() !== surface) return;
      clearControllerUiFocus();
      ensureControllerUiFocus();
    });
    return true;
  }
  function handleControllerUiNavigation(pressed) {
    const handled = navigateController(pressed);
    // A button may replace the entire set of visible controls between menu ticks.
    if (handled) frameSystem.nativeRenderer.invalidate();
    return handled;
  }
  function navigateController(pressed) {
    if (lifecycleSystem.shell.inBuilder)
      return !!builderSystem.integratedMapBuilder?.handleControllerFrame?.(devicesSystem.gamepadFrame, 0);
    const surface = controllerUiSurface();
    if (!surface) {
      clearControllerUiFocus();
      resetControllerUiAxis();
      return false;
    }
    const focus = ensureControllerUiFocus();
    // A dialog owns all buttons. Bumpers must never activate underlying tabs.
    if (
      frameSystem.integratedMenu?.controllerView?.(surface)?.modal &&
      (pressed[GAMEPAD_BUTTON.LB] || pressed[GAMEPAD_BUTTON.RB])
    )
      return true;
    if (controllerUiAdjusting && (controllerUiAdjusting.el !== focus || !controllerFieldAdjustHeld()))
      finishControllerUiAdjustment();
    if (chatSystem.gameTextEditorTarget) {
      if (pressed[GAMEPAD_BUTTON.X]) {
        chatSystem.backspaceGameText();
        return true;
      }
      if (pressed[GAMEPAD_BUTTON.Y]) {
        if (chatSystem.gameTextMode() !== 'code') chatSystem.appendGameTextChar(' ');
        return true;
      }
      if (pressed[GAMEPAD_BUTTON.RS]) {
        if (chatSystem.gameTextMode() !== 'code') {
          chatSystem.gameTextEditorShift = !chatSystem.gameTextEditorShift;
          chatSystem.renderGameTextEditor();
        }
        return true;
      }
      if (pressed[GAMEPAD_BUTTON.MENU]) {
        chatSystem.commitGameTextEditor();
        return true;
      }
    } else if (chatSystem.chatOpen) {
      if (pressed[GAMEPAD_BUTTON.X]) {
        chatSystem.backspaceChat();
        return true;
      }
      if (pressed[GAMEPAD_BUTTON.Y]) {
        chatSystem.appendChatCharacter(' ');
        return true;
      }
      if (pressed[GAMEPAD_BUTTON.RS]) {
        chatSystem.chatShift = !chatSystem.chatShift;
        chatSystem.renderChatDraft();
        return true;
      }
      if (pressed[GAMEPAD_BUTTON.MENU]) {
        chatSystem.submitChat();
        return true;
      }
    }
    if (pressed[GAMEPAD_BUTTON.B]) {
      if (librarySystem.mapDeletePromptOpen()) {
        librarySystem.closeMapDeleteConfirm();
        return true;
      }
      if (navigationSystem.lobbyQuitPromptOpen()) {
        navigationSystem.closeLobbyQuitConfirm();
        return true;
      }
      if (
        lifecycleSystem.shell.connecting &&
        (connectionSystem.initialConnectionAttempt || connectionSystem.rejoin)
      ) {
        connectionSystem.cancelConnectionScreen();
        return true;
      }
      if (controllerUiEditing) {
        clearControllerUiEditing();
        return true;
      }
      finishControllerUiAdjustment();
      if (chatSystem.chatOpen) {
        void chatSystem.dismissChat({
          restorePointer: false,
        });
        return true;
      }
      if (chatSystem.gameTextEditorTarget) {
        chatSystem.cancelGameTextEditor();
        return true;
      }
      if (frameSystem.integratedMenu.back()) return true;
      if (lifecycleSystem.shell.panel === SHELL_PANEL.SETTINGS) {
        settingsSystem.closePlayerSettings();
        return true;
      }
      if (lifecycleSystem.shell.panel === SHELL_PANEL.ADMIN) {
        adminSystem.closeAdminPanel();
        return true;
      }
      if (lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT) {
        if (loadoutSystem.loadoutWorkspaceMode.match === 'item') {
          const slot = loadoutSystem.loadoutFocusSlot.match,
            key = `match-${slot}`;
          if (
            (slot === 'primary' || slot === 'secondary') &&
            loadoutSystem.loadoutWeaponPickerOpen.has(key)
          ) {
            loadoutSystem.loadoutWeaponPickerOpen.delete(key);
            loadoutSystem.renderAttachmentEditor(
              'match',
              slot,
              loadoutSystem.loadoutDraftForSurface('match'),
            );
            queueControllerUiFocus(`weapon-toggle:${key}`);
            return true;
          }
          if (
            (slot === 'primary' || slot === 'secondary') &&
            loadoutSystem.loadoutAttachmentTrayOpen.has(key)
          ) {
            const activeSlot = loadoutSystem.loadoutAttachmentSlot[key];
            loadoutSystem.loadoutAttachmentTrayOpen.delete(key);
            loadoutSystem.loadoutAttachmentSlot[key] = '';
            loadoutSystem.renderAttachmentEditor(
              'match',
              slot,
              loadoutSystem.loadoutDraftForSurface('match'),
            );
            queueControllerUiFocus(`gunsmith:${key}:slot:${activeSlot}`);
            return true;
          }
          loadoutSystem.setLoadoutWorkspaceMode('match', 'class', {
            ensurePreview: false,
          });
          return true;
        }
        if (loadoutSystem.loadoutWorkspaceMode.match === 'class') {
          loadoutSystem.setLoadoutWorkspaceMode('match', 'classes', {
            ensurePreview: false,
          });
          return true;
        }
        loadoutSystem.closeMatchLoadout();
        return true;
      }
      if (
        lifecycleSystem.shell.inLobby &&
        loadoutSystem.loadoutWorkspaceMode.lobby !== 'classes' &&
        widgetsSystem.tree.querySelector('[data-lobby-side-tab="loadout"]')?.classList.contains('active')
      ) {
        if (loadoutSystem.loadoutWorkspaceMode.lobby === 'item') {
          const slot = loadoutSystem.loadoutFocusSlot.lobby,
            key = `lobby-${slot}`;
          if (
            (slot === 'primary' || slot === 'secondary') &&
            loadoutSystem.loadoutWeaponPickerOpen.has(key)
          ) {
            loadoutSystem.loadoutWeaponPickerOpen.delete(key);
            loadoutSystem.renderAttachmentEditor(
              'lobby',
              slot,
              loadoutSystem.loadoutDraftForSurface('lobby'),
            );
            queueControllerUiFocus(`weapon-toggle:${key}`);
            return true;
          }
          if (
            (slot === 'primary' || slot === 'secondary') &&
            loadoutSystem.loadoutAttachmentTrayOpen.has(key)
          ) {
            const activeSlot = loadoutSystem.loadoutAttachmentSlot[key];
            loadoutSystem.loadoutAttachmentTrayOpen.delete(key);
            loadoutSystem.loadoutAttachmentSlot[key] = '';
            loadoutSystem.renderAttachmentEditor(
              'lobby',
              slot,
              loadoutSystem.loadoutDraftForSurface('lobby'),
            );
            queueControllerUiFocus(`gunsmith:${key}:slot:${activeSlot}`);
            return true;
          }
        }
        loadoutSystem.setLoadoutWorkspaceMode(
          'lobby',
          loadoutSystem.loadoutWorkspaceMode.lobby === 'item' ? 'class' : 'classes',
          {
            ensurePreview: false,
          },
        );
        return true;
      }
      if (lifecycleSystem.shell.inLobby) {
        navigationSystem.openLobbyQuitConfirm();
        return true;
      }
      if (lifecycleSystem.shell.paused) {
        lifecycleSystem.shell.resumeFromAlternateInput();
        loopSystem.resetClock();
        return true;
      }
    }
    if (pressed[GAMEPAD_BUTTON.LB]) {
      clearControllerUiEditing();
      if (cycleControllerTabs(-1)) return true;
    }
    if (pressed[GAMEPAD_BUTTON.RB]) {
      clearControllerUiEditing();
      if (cycleControllerTabs(1)) return true;
    }
    if (pressed[GAMEPAD_BUTTON.A] && focus) {
      finishControllerUiAdjustment();
      if (controllerEditableField(focus)) {
        if (controllerUiEditing === focus) clearControllerUiEditing();
        else setControllerUiEditing(focus);
        return true;
      }
      if (
        focus.tagName === 'BUTTON' ||
        focus.getAttribute?.('role') === 'button' ||
        focus.dataset?.gameControl === 'text' ||
        focus.matches?.('input[type="checkbox"],input[type="radio"]')
      ) {
        focus.click();
        return true;
      }
      return true;
    }
    const nav = controllerUiDirection(pressed);
    if (nav) {
      if (controllerUiEditing === focus && controllerEditableField(focus)) {
        if (nav.dx) stepControllerField(focus, nav.dx);
        return true;
      }
      finishControllerUiAdjustment();
      return moveControllerUiFocus(nav.dx, nav.dy);
    }
    return false;
  }
  function activeControllerLoadoutPreviewKey() {
    let surface = '';
    if (
      lifecycleSystem.shell.panel === SHELL_PANEL.LOADOUT &&
      loadoutSystem.loadoutWorkspaceMode.match === 'item'
    )
      surface = 'match';
    else if (
      lifecycleSystem.shell.inLobby &&
      loadoutSystem.loadoutWorkspaceMode.lobby === 'item' &&
      widgetsSystem.tree.querySelector('[data-lobby-side-tab="loadout"]')?.classList.contains('active')
    )
      surface = 'lobby';
    if (!surface) return '';
    const slot = loadoutSystem.loadoutFocusSlot[surface];
    return slot === 'primary' || slot === 'secondary' ? `${surface}-${slot}` : '';
  }
  function rotateLoadoutPreviewFromController(dt) {
    if (frameSystem.integratedMenu.controllerPreview(devicesSystem.gamepadFrame, dt)) return true;
    const key = activeControllerLoadoutPreviewKey();
    if (!key) return false;
    const x = Number(devicesSystem.gamepadFrame.lookX) || 0;
    if (Math.abs(x) < 0.01) return false;
    const ctx = loadoutSystem.loadoutPreviewContexts.get(key);
    if (!ctx || ctx.adsPreview) return false;
    // Match touch-drag exactly: the stick produces horizontal drag distance and
    // the shared preview-angle path converts that distance into yaw rotation.
    return previewSystem.adjustLoadoutPreviewAngle(
      ctx,
      x * 240 * Math.max(0, Math.min(0.1, Number(dt) || 0)),
    );
  }
  function updateControllerLoadoutAdsPreview() {
    if (frameSystem.integratedMenu.active()) {
      for (const key of [...loadoutSystem.loadoutPreviewAdsKeys])
        loadoutSystem.setLoadoutAdsPreview(key, false);
      return;
    }
    const key = activeControllerLoadoutPreviewKey(),
      held =
        !!key &&
        (Number(devicesSystem.gamepadFrame.buttons?.[GAMEPAD_BUTTON.LT]) || 0) >=
          tuningSystem.CONTROLLER_TRIGGER_THRESHOLD;
    for (const activeKey of [...loadoutSystem.loadoutPreviewAdsKeys])
      if ((activeKey.startsWith('lobby-') || activeKey.startsWith('match-')) && (activeKey !== key || !held))
        loadoutSystem.setLoadoutAdsPreview(activeKey, false);
    if (key && held && !loadoutSystem.loadoutPreviewAdsKeys.has(key))
      loadoutSystem.setLoadoutAdsPreview(key, true);
  }
  function controllerInputContext() {
    const replay = replaysSystem?.replayPresentation?.();
    if (replay) return `replay:${replay.replay.kind}:${replay.replay.killAt}:${replay.phase === 'respawning' ? 'exit' : 'view'}`;
    const surface = controllerUiSurface();
    if (surface) return controllerUiScopeId(surface);
    return `${lifecycleSystem.shell.location}:${rewardsSystem.killstreakTargeting ? 'target' : scoresSystem.scoreboardOpen ? 'scoreboard' : infectionSystem.infectionBuying() ? 'shop' : 'play'}:${matchSystem.matchState.status}:${playerSystem.hp > 0 ? 'alive' : 'dead'}:${rulesSystem.currentGameMode()}:${matchSystem.matchState.sessionId || ''}:${matchSystem.matchState.infectionRound || 0}:${matchSystem.matchState.infectionPhase || ''}:${infectionSystem.localInfected ? 'infected' : 'human'}`;
  }
  GUNSMITH_CONTROLLER_POINTS = Object.freeze({
    optic: [1, 0],
    display: [2, 0],
    muzzle: [0, 1],
    barrel: [0, 2],
    magazine: [1, 3],
    underbarrel: [2, 3],
    stock: [2, 2],
  });
  Object.assign(controllerNavigationSystem, {
    clearControllerUiEditing,
    controllerFocusKey,
    clearControllerUiFocus,
    resetControllerUiAxis,
    controllerUiSurface,
    controllerUiScopeId,
    controllerElementVisible,
    controllerFocusableElements,
    setControllerUiFocus,
    queueControllerUiFocus,
    moveControllerUiFocus,
    controllerUiDirection,
    handleControllerUiNavigation,
    rotateLoadoutPreviewFromController,
    updateControllerLoadoutAdsPreview,
    controllerInputContext,
  });
}
