import { drawReticleDisplay } from './reticle-display.js?v=4.14.132';
import { fitButtons, placeButton, touchLabels } from './touch-layout.js?v=4.14.132';
import { durations, targets } from './benchmark.js?v=4.14.132';
/* Canvas-native production menu. Only presentation state lives here.
 * Authoritative players, classes, settings and host rights come from the adapter.
 * Compact menus use safe viewport pixels. The same layout scales up for larger screens.
 */
import {
  APP_VERSION,
  OFFICIAL_MAP_ORDER,
  mapSpec,
  WEAPON_SPECS,
  WEAPON_VARIANTS,
  weaponFamily,
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  MAX_MATCH_BOTS,
  MAX_PLAYERS,
  MAX_BOTS_PER_TEAM,
  attachmentOptionsForWeapon,
  ATTACHMENT_SLOTS,
  EQUIPMENT_SPECS,
  MELEE_SPECS, MELEE_ORDER, normalizeMelee,
  TACTICAL_EQUIPMENT,
  LETHAL_EQUIPMENT,
  KILLSTREAK_ORDER,
  KILLSTREAK_SPECS,
  GAME_MODES,
  gameModeSpec,
} from './game-config.js?v=4.14.132';
import { INFECTION } from './infection-rules.js?v=4.14.132';
import { drawMatchScoreboard } from './match-menu-ui.js?v=4.14.132';
import { retainedMatchPresentation } from './match-results.js?v=4.14.132';
import { relationshipFor, relationshipColor, teamLabel } from './team-model.js?v=4.14.132';
import { drawBrand, menuGlyph, T } from './menu-art.js?v=4.14.132';
import { menuDialogLayout } from './menu-dialog-layout.js?v=4.14.132';
const cap = (s) => String(s || '').replace(/^./, (x) => x.toUpperCase()),
  clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const r = (x, y, w, h) => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h });
const SETTINGS = {
  Controls: [
    ['Look speed', 'controllerLookSensitivity', 0.5, 2, 0.05],
    ['ADS multiplier', 'controllerAdsSensitivity', 0.35, 1.25, 0.05],
    ['Vertical speed', 'controllerVerticalSensitivity', 0.5, 1.5, 0.05],
    ['Aim response curve', 'controllerResponseCurve', ['dynamic', 'linear', 'standard']],
    ['Aim assist', 'controllerAimAssist', ['off', 'on']],
    ['Left stick deadzone', 'controllerMoveDeadzone', 0.02, 0.25, 0.01],
    ['Right stick deadzone', 'controllerLookDeadzone', 0.02, 0.25, 0.01],
  ],
  Audio: [
    ['Mute all audio', 'mute', [false, true]],
    ['Master volume', 'masterVolume', 0, 1, 0.01],
    ['Sound effects', 'sfxVolume', 0, 1, 0.01],
    ['Music', 'musicVolume', 0, 1, 0.01],
  ],
};
export function createGameMenu({ ui, adapter, preview }) {
  const state = {
    resultsOpen: false,
    resultsPage: 0,
    resultsPages: 1,
    resultsSessionId: '',
    resultsNeedsFocus: false,
    resultsReturnFocus: false,
    page: 'players',
    edit: 'classes',
    lastEdit: 'primary',
    drawer: '',
    inspect: false,
    browse: false,
    settings: 'Controls',
    device: 'aim',
    hostSection: 'Movement',
    weapon: 'assault',
    homePage: 0,
    maps: 'official',
    rosterPages: {},
    matchPages: {},
    streakDraft: null,
    railOffsets: {},
    railSelections: {},
    mapOffsets: {},
    hostPage: 0,
    pending: null,
  };
  const roots = new Map(),
    controls = new Map(),
    images = new Map();
  let ctx,
    mark,
    hit,
    screen,
    S,
    scale = 1,
    ox = 0,
    oy = 0,
    currentScreen = '',
    localClip = null,
    railInfo = null,
    mapGallery = null,
    revision = 0;
  function node(id, label, action, disabled = false) {
    const key = screen.id + ':' + id;
    let n = controls.get(key);
    if (!n) {
      n = ui.createElement('button');
      n.id = 'integrated-' + key.replace(/[^a-zA-Z0-9_-]/g, '-');
      n.dataset.controllerKey = key;
      n.dataset.integratedControl = id;
      n.addEventListener('pointerenter', () => {
        n.dataset.hover = 'true';
      });
      n.addEventListener('pointerleave', () => {
        n.dataset.hover = 'false';
      });
      n.addEventListener('click', () => {
        if (!n.disabled) {
          n._action?.();
        }
        revision++;
      });
      roots.get(screen.id).append(n);
      controls.set(key, n);
    }
    delete n.dataset.dialogFooter;
    delete n.dataset.sliderStepper;
    n._action = action;
    n.dataset.actionContext = [
      screen.id,
      state.page,
      state.hostSection,
      state.weapon,
      state.pending?.title,
      state.edit,
      state.drawer,
      state.resultsOpen ? state.resultsSessionId : '',
      S.classId,
      id,
      label,
    ].join(':');
    if (n.textContent !== label) n.textContent = label;
    if (n.disabled !== disabled) n.disabled = disabled;
    n.hidden = false;
    n.setAttribute('aria-label', label || id.replace(/-/g, ' '));
    return n;
  }
  function physical(b) {
    return r(ox + b.x * scale, oy + b.y * scale, b.width * scale, b.height * scale);
  }
  function box(x, y, w, h, fill = T.panel, border = '') {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
  }
  function line(x, y, xx, yy, color = T.line, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(xx, yy);
    ctx.stroke();
  }
  function text(value, x, y, size = 12, color = T.text, w = 800, font = 'sans', weight = 600) {
    size = Math.max(size, 10 / scale);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `${weight} ${size}px ${font === 'display' ? '"Breach Display", "Arial Narrow"' : 'Inter, Arial'}, sans-serif`;
    let str = String(value ?? '');
    while (str.length && ctx.measureText(str).width > w) str = str.slice(0, -1);
    if (str !== String(value ?? '')) {
      while (str.length && ctx.measureText(str + '…').width > w) str = str.slice(0, -1);
      str = str ? str + '…' : '';
    }
    ctx.fillText(str, x, y);
  }
  function wrap(value, x, y, w, size = 12, color = T.muted, lines = 3) {
    const words = String(value || '').split(' ');
    let row = '',
      n = 0;
    ctx.font = `400 ${Math.max(size, 10 / scale)}px Inter, Arial, sans-serif`;
    for (const word of words) {
      if (ctx.measureText(row + ' ' + word).width > w && row) {
        text(row, x, y + n * (size + 4), size, color, w, 'sans', 400);
        row = word;
        if (++n >= lines) return;
      } else row += (row ? ' ' : '') + word;
    }
    text(row, x, y + n * (size + 4), size, color, w, 'sans', 400);
  }
  // Dense field rows keep their requested paint height. Hit/semantic rectangles
  // still grow to 48 layout pixels in the whitespace around that visual.
  function fillFade(x, y, w, h, a, b) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    box(x, y, w, h, g);
  }
  function dot(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function focusRing(x, y, w, h, editing = false) {
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#030910bf';
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = editing ? T.accent : '#fbfdff';
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.restore();
  }
  function button(
    id,
    label,
    x,
    y,
    w,
    h,
    action,
    {
      active,
      primary = false,
      disabled = false,
      quiet = false,
      size = 12,
      left = false,
      tab = false,
      ariaLabel = label,
      compactVisual = false,
      danger = false,
    } = {},
  ) {
    const originalHeight = h;
    w = Math.max(w, 48);
    h = Math.max(h, 48);
    const n = node(id, ariaLabel, action, disabled),
      b = r(x, y, w, h),
      paintH = compactVisual ? Math.min(originalHeight, h) : h,
      paintY = y + (h - paintH) / 2;
    n.visualRect = physical(r(x, paintY, w, paintH));
    if (tab) {
      n.setAttribute('role', 'tab');
      n.setAttribute('aria-selected', String(!!active));
    } else if (active !== undefined) n.setAttribute('aria-pressed', String(!!active));
    else n.removeAttribute('aria-pressed');
    n.classList.toggle('active', !!active);
    n.dataset.controllerDefault = String(!!primary);
    const clipped = localClip
      ? r(
          Math.max(x, localClip.x),
          Math.max(y, localClip.y),
          Math.max(0, Math.min(x + w, localClip.right) - Math.max(x, localClip.x)),
          Math.max(0, Math.min(y + h, localClip.bottom) - Math.max(y, localClip.y)),
        )
      : b;
    mark(n, physical(clipped));
    if (clipped.width >= 47.9 && clipped.height >= 47.9) hit(n, physical(clipped));
    else n.hidden = true;
    ctx.save();
    if (disabled) ctx.globalAlpha = active ? 0.9 : 0.35;
    if (!quiet && !tab) {
      if (primary) box(x, paintY, w, paintH, T.accent);
      else {
        fillFade(
          x,
          paintY,
          w,
          paintH,
          active ? '#2e5567c9' : '#24384496',
          active ? '#193744ad' : '#16293564',
        );
        line(
          x,
          paintY + paintH - 1,
          x + w,
          paintY + paintH - 1,
          active ? '#91daf4' : '#90b6c533',
          active ? 2 : 1,
        );
      }
    }
    const c = danger ? T.red : primary ? T.bg : active ? '#bef0ff' : tab ? T.muted : T.text;
    if (size > 0) size = Math.max(size, 10 / scale);
    ctx.font = `600 ${size}px Inter, Arial, sans-serif`;
    const tx = left ? x + 10 : x + Math.max(2, (w - ctx.measureText(label).width) / 2);
    if (['✎', '⚙', '↺'].includes(label)) controlIcon(label, x + w / 2, y + h / 2, c);
    else if (size > 0) text(label, tx, y + (h - size) / 2, size, c, w - (tx - x) - 2);
    if (n.dataset.hover === 'true' && !disabled && S.inputMode === 'keyboardMouse')
      box(x, paintY, w, paintH, primary ? '#ffffff39' : '#d9edff16');
    if (ui.activeElement === n && S.inputMode !== 'touch') {
      focusRing(x, paintY, w, paintH);
    }
    ctx.restore();
    return n;
  }
  function controlIcon(kind, x, y, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    if (kind === '✎') {
      ctx.beginPath();
      ctx.moveTo(x - 7, y + 7);
      ctx.lineTo(x - 5, y);
      ctx.lineTo(x + 5, y - 10);
      ctx.lineTo(x + 10, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.closePath();
      ctx.stroke();
      line(x + 2, y - 7, x + 7, y - 2, color, 1.8);
    } else if (kind === '⚙') {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        line(
          x + Math.cos(a) * 9,
          y + Math.sin(a) * 9,
          x + Math.cos(a) * 12,
          y + Math.sin(a) * 12,
          color,
          1.8,
        );
      }
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 8, -Math.PI * 0.8, Math.PI * 0.85);
      ctx.stroke();
      line(x - 7, y - 6, x - 7, y - 12, color, 1.8);
      line(x - 7, y - 6, x - 1, y - 6, color, 1.8);
    }
    ctx.restore();
  }
  function kitTabs() {
    return [
      'primary',
      'secondary',
      'tactical',
      'lethal',
      'melee',

    ];
  }
  function editSection(id) {
    if (id === 'classes') state.fromClasses = false;
    state.inspect = false;
    state.drawer = '';
    state.streakDraft = null;
    state.edit = id;
    if (['primary', 'secondary', 'tactical', 'lethal', 'melee'].includes(id)) state.lastEdit = id;
    preview.reset(id === 'primary' || id === 'secondary' ? 'weapon' : id==='melee'?'melee':'equipment');
  }
  function link(id, label, x, y, w, h, action, opts = {}) {
    return button(id, label, x, y, w, h, action, { quiet: true, ...opts });
  }

  function img(key, x, y, w, h, cover = true, alpha = 1) {
    let im = images.get(key);
    if (!im) {
      im = new Image();
      const variant = key.startsWith('weapon-') && (WEAPON_VARIANTS[key.slice(7, -4)] || key==='weapon-soccerBall.png');
      const asset = variant ? key.replace(/\.png$/, '.svg') : key;
      im.src = new URL('./menu-assets/' + asset + '?v=' + APP_VERSION, import.meta.url).href;
      images.set(key, im);
    }
    if (!im.complete || !im.naturalWidth) return;
    const z = cover ? Math.max(w / im.width, h / im.height) : Math.min(w / im.width, h / im.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(im, x + (w - im.width * z) / 2, y + (h - im.height * z) / 2, im.width * z, im.height * z);
    ctx.restore();
  }
  function thumb(kind, id, atts, x, y, w, h, slot = '') {
    const canvas = preview.thumb(kind, id, atts, slot);
    if (canvas) {
      const z = Math.min(w / canvas.width, h / canvas.height),
        dw = canvas.width * z,
        dh = canvas.height * z;
      ctx.drawImage(canvas, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    } else if (kind === 'weapon') img('weapon-' + id + '.png', x, y, w, h, false);
  }
  // Controller focus belongs to the visible page, including nested overlays.
  // The lobby and pause share the same controls but retain separate histories.
  function controllerView(surface) {
    if (!screen || surface !== screen || !S) return null;
    if (screen.id === 'connectionOverlay') return S.loadingClassChoice
      ? {scope:'connection:starting-class',preferred:'loading-class-' + (state.classPreview || S.loadingActiveClass)} : null;
    if (screen.id === 'loadoutPanel' && S.inMatch && state.edit === 'classes')
      return {scope:'match:choose-class',preferred:'class-' + (state.classPreview || S.playClass)};
    let page;
    if (state.pending)
      page =
        state.pending.kind==='voice'?'voice':state.pending.kind === 'weapons' ? 'picker' : state.pending.kind==='lobby-choice' ? state.pending.kind : state.pending.kind === 'scope' ? 'scope' : 'confirm';
    else if (state.resultsOpen) page = 'results';
    else if (screen.id === 'settingsPanel') page = state.hud ? 'hud' : 'settings-' + state.settings;
    else if (screen.id === 'adminPanel') page = S.rosterOnly ? 'roster' : state.page==='cheats'?state.hostSection:state.page;
    else if (screen.id === 'lobbyScreen') page = state.page === 'cheats' ? state.hostSection : state.page;
    else if (screen.id === 'menu') page = state.browse ? 'rooms' : 'home';
    else page = screen.id;
    if (page === 'loadout' || page === 'loadoutPanel') {
      const slot = state.edit,
        gear = slot === 'lethal' || slot === 'tactical' || slot === 'melee';
      const weapon = S.loadout[slot + 'Weapon'];
      const preferred = state.inspect
        ? 'finish-inspect'
        : state.drawer
          ? 'option-' + slot + '-' + (S.loadout[slot + 'Attachments']?.[state.drawer] || 'default')
          : slot === 'classes'
            ? 'class-' + (S.classId || S.currentClass)
            : slot === 'streaks'
              ? 'streak-' + S.streaks[0]
              : 'item-' + (slot==='melee'?normalizeMelee(S.loadout.melee):gear ? S.loadout[slot] : weapon);
      return {
        scope: screen.id + ':kit-' + slot + '-' + (state.inspect ? 'inspect' : state.drawer || 'main'),
        preferred,
      };
    }
    const preferred = {
      home: 'create',
      pause: 'pause-resume',
      players: S.host ? (S.inMatch?'tab-match':'start') : S.mode === 'infection' ? 'invite' : 'tab-loadout',
      hud: 'hud-' + state.hud?.id,
      rooms: page === 'rooms' ? state.firstRoom || 'refresh' : null,
      scope: 'reset-current',
      'settings-Controls':
        state.device === 'touch'
          ? 'slider-touchSensitivity'
          : state.device === 'mouse'
              ? 'slider-lookSensitivity'
              : 'slider-controllerLookSensitivity',
      'settings-Audio': 'setting-mute',
      'settings-Display': 'quality-' + S.settings.graphics,
      'settings-Support':'section-Benchmark',
      'settings-Benchmark': 'bench-quality-' + S.settings.graphics,
      'settings-Diagnostics': 'export',
      voice:'voice-mic',confirm: 'confirm-stay',
      picker: 'host-weapon-' + state.weapon,
      'lobby-choice': 'choice-' + (state.pending?.selected??state.pending?.items?.[0]?.[0]),
      match: 'mode-' + S.mode,
      map: state.maps === 'mine' ? 'maps-mine' : 'map-' + S.map,

      Movement: 'slider-host-setRunSpeed',
      Health: 'slider-host-setRegenDelay',
      Weapons: 'weapon-picker',

    };
    return {
      scope: screen.id + ':' + page + (page === 'settings-Controls' ? '-' + state.device : '') + (page.startsWith('lobby-')?':'+state.pending.title:''),
      preferred: preferred[page],
      modal: ['voice','confirm','picker','scope','lobby-choice'].includes(page),
    };
  }
  function hostTabs() {
    return ['Movement','Health','Weapons'].map(id=>[id,id]);
  }
  function openHost(tab) {
    if (!S.host) return;
    if (tab === 'map') return go('map');

    if (S.inLobby && state.page !== 'cheats') return go('cheats', tab);
    state.hostSection = tab;
  }
  function go(page, section = 'Movement') {
    state.pending = null;
    state.page = page === 'match' ? 'players' : page;
    state.fromClasses = false;
    editSection(page === 'loadout' ? 'classes' : state.lastEdit);
    adapter.page(state.page);
    if (page === 'cheats') {
      state.hostSection = section;
      adapter.hostBegin();
    }
    if (page === 'map') {
      state.maps = S.map === 'custom-map' ? 'mine' : 'official';
      state.mapOffsets = {};
    }
  }
  function closeResults() {
    if (!state.resultsOpen) return false;
    state.resultsOpen = false;
    state.resultsNeedsFocus = false;
    state.resultsPage = 0;
    state.resultsReturnFocus = true;
    revision++;
  }
  function openResults() {
    const current = adapter.snapshot();
    if (!current.inLobby || !current.lastResult) return false;
    state.resultsOpen = true;
    state.resultsOffset = 0;
    state.resultsPage = 0;
    state.resultsSessionId = current.lastResult.sessionId;
    state.resultsNeedsFocus = true;
    state.pending = null;
    revision++;
    return true;
  }
  function back() {
    if (screen?.id === 'connectionOverlay' && S.loadingClassChoice) {
      adapter.chooseLoadingClass();
      return true;
    }
    if (state.hud) {
      if (state.hud.moving) {
        state.hud.buttons = state.hud.moving;
        state.hud.moving = null;
        state.hud.blocked = false;
        revision++;
        return;
      }
      state.hud = null;
      return;
    }
    if (state.resultsOpen) {
      closeResults();
      return;
    }
    if (screen.id === 'menu' && state.browse) {
      state.browse = false;
      return;
    }
    if (['lobbyScreen','adminPanel'].includes(screen.id) && !['players', 'loadout'].includes(state.page) && !state.pending) {
      if(state.returnKit&&state.page==='cheats'&&S.inLobby){state.returnKit=false;go('loadout');}
      else go('players');
      return;
    }
    if (screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout')) {
      if (state.drawer) {
        state.drawer = '';
        return;
      }
      if (state.inspect) {
        state.inspect = false;
        preview.reset(['primary', 'secondary'].includes(state.edit) ? 'weapon' : state.edit==='melee'?'melee':'equipment');
        return;
      }
    }
    if (state.pending) {
      if(state.pending.kind==='voice')adapter.voice?.close();
      state.pending = state.pending.parent || null;
      return;
    }
    if (screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout')) {
      if (state.edit !== 'classes') {
        editSection('classes');
        return;
      }
      if (screen.id === 'lobbyScreen') {
        go('players');
        return;
      }
    }
    if(screen.id==='settingsPanel'&&['Benchmark','Diagnostics'].includes(state.settings))state.settings='Support';
    else if (screen.id === 'settingsPanel') adapter.closeSettings();
    else if (screen.id === 'adminPanel') adapter.closeAdmin();
    else if (screen.id === 'loadoutPanel') {
      if (S.warmup) adapter.finishClassSelection();
      else adapter.closeLoadout();
    }
    else if (screen.id === 'pause') adapter.actions.resumeFromGesture();
    else adapter.actions.openLobbyQuitConfirm();
  }
  function colorRow(p, x, y, w, pitch = 25) {
    const waiting = S.inLobby && S.mode === 'infection',
      rowH = pitch - 1,
      color = relationshipColor(
        relationshipFor({
          self: p.self,
          bot: p.bot,
          viewerTeam: S.team,
          actorTeam: waiting ? S.team : p.team,
          teamBased: waiting || gameModeSpec(S.mode).teamBased,
        }),
      );
    box(x, y, w, rowH, p.self ? '#24392f' : '#142029');
    box(x, y, 2, rowH, color);
    text(
      p.bot ? String(p.name).replace(/^(ALPHA|BRAVO) /, '') : p.name,
      x + 8,
      y + (rowH - 14) / 2,
      13,
      color,
      w - 85,
    );
    text(
      p.owner ? 'HOST' : p.admin ? 'ADMIN' : p.self ? 'YOU' : p.bot ? 'BOT' : 'PLAYER',
      x + w - 78,
      y + (rowH - 8) / 2,
      8,
      T.muted,
      72,
    );
  }
  function editClass(id) {
    adapter.class(id);
    state.classPreview=id;
    state.fromClasses = true;
    state.railOffsets = {};
    state.railSelections = {};
    editSection(state.lastEdit);
  }
  function previewTools(kind, x, y, w) {
    const size = 48,
      gap = 4;
    [
      ['reset-view', '↺', 'Reset preview', () => preview.reset(kind)],
      ['zoom-out', '−', 'Zoom out', () => preview.zoom(-0.1)],
      ['zoom-in', '+', 'Zoom in', () => preview.zoom(0.1)],
    ].forEach(([key, label, ariaLabel, action], i) =>
      link(key, label, x + w - 3 * size - 2 * gap + i * (size + gap), y, size, size, action, {
        size: 18,
        ariaLabel,
      }),
    );
  }
  function hero(kind, id, atts, x, y, w, h, { controls = true } = {}) {
    const controlH = 48,
      previewH = controls ? Math.max(1, h - controlH - 6) : h;
    const n = node(
      'hero',
      'Rotate ' + (WEAPON_SPECS[id]?.name || EQUIPMENT_SPECS[id]?.name || MELEE_SPECS[id]?.name || id) + ' preview',
      () => {},
    );
    n.dataset.menuPreview = 'true';
    if (!n._previewBound) {
      const points = new Map();
      let pinch = 0,
        origin = null;
      const span = () => {
        const [a, b] = [...points.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
      };
      n.addEventListener('pointerdown', (e) => {
        points.set(e.pointerId, { x: e.clientX, y: e.clientY });
        pinch = span();
        origin = points.size === 1 ? { x: e.clientX, y: e.clientY, slide: n._slide } : null;
        e.preventDefault();
      });
      n.addEventListener('pointermove', (e) => {
        const previous = points.get(e.pointerId);
        if (!previous) return;
        points.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (points.size > 1) {
          const next = span();
          if (!n._slide && pinch > 0) preview.zoom((next - pinch) / Math.max(80, n.visualRect.width));
          pinch = next;
        } else if (!n._slide)
          preview.rotate((e.clientX - previous.x) / scale, (e.clientY - previous.y) / scale);
        e.preventDefault();
      });
      const end = (e, valid) => {
        const start = origin;
        origin = null;
        points.delete(e.pointerId);
        pinch = span();
        e.preventDefault();
        if (!valid || !start || n.hidden || !n._toggle) return;
        const dx = e.clientX - start.x,
          dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) < 8) n._toggle();
        else if (start.slide && Math.abs(dx) > Math.max(30, Math.abs(dy) * 1.3)) start.slide(dx < 0 ? 1 : -1);
      };
      n.addEventListener('pointerup', (e) => end(e, true));
      n.addEventListener('pointercancel', (e) => end(e, false));
      n.addEventListener('wheel', (e) => {
        if (!n._slide) preview.zoom(-e.deltaY * 0.002);
        e.preventDefault();
      });
      n._previewBound = true;
    }
    n.visualRect = physical(r(x, y, w, previewH));
    n._slide = null;
    n._toggle = null;
    mark(n, physical(r(x, y, w, previewH)));
    hit(n, physical(r(x, y, w, previewH)));
    const drawH = Math.max(1, previewH),
      output = preview.hero(kind, id, atts, Math.round(w * 1.7), Math.round(drawH * 1.7));
    const glow = ctx.createRadialGradient(x + w / 2, y + drawH / 2, 10, x + w / 2, y + drawH / 2, w * 0.55);
    glow.addColorStop(0, 'rgba(119,138,94,.14)');
    glow.addColorStop(1, 'rgba(119,138,94,0)');
    box(x, y, w, previewH, glow);
    if (output.canvas) ctx.drawImage(output.canvas, x, y, w, drawH);
    else
      text(
        output.pending ? 'PREPARING 3D PREVIEW…' : '3D PREVIEW UNAVAILABLE',
        x + 40,
        y + previewH / 2,
        11,
        T.muted,
        w - 80,
      );
    if (controls) previewTools(kind, x, y + h - controlH, w);
    return Object.fromEntries(
      Object.entries(output.anchors || {}).map(([s, p]) => [s, { x: x + p.x / 1.7, y: y + p.y / 1.7 }]),
    );
  }
  function stockLabel(w, slot) {
    return slot === 'display' ? 'STANDARD' : slot === 'optic' ? 'IRON SIGHTS' : ['muzzle', 'underbarrel'].includes(slot) ? 'NONE' : 'FACTORY';
  }
  function selectionRail(key, items, selected, x, y, w, h, drawItem, limitCols = 0, { gap = limitCols ? 6 : 7, showProgress = !limitCols } = {}) {
    const columns = limitCols || Math.min(w < 445 ? 2 : 3, Math.max(1, items.length)),
      cardW = (w - gap * (columns - 1)) / columns,
      pitch = cardW + gap,
      max = Math.max(0, items.length * pitch - gap - w);
    if (state.railOffsets[key] === undefined) {
      const i = Math.max(
        0,
        items.findIndex((item) => item.id === selected),
      );
      state.railOffsets[key] = clamp((i - 1) * pitch, 0, max);
    }
    // A new selection must be visible, but browsing the rail must not snap back
    // to the selected item on every redraw.
    const i = Math.max(0, items.findIndex(item => item.id === selected));
    if (state.railSelections[key] !== selected) {
      let current = state.railOffsets[key];
      if (i * pitch < current) current = i * pitch;
      if (i * pitch + cardW > current + w) current = i * pitch + cardW - w;
      state.railOffsets[key] = current;
      state.railSelections[key] = selected;
    }
    const offset = (state.railOffsets[key] = clamp(state.railOffsets[key], 0, max));
    railInfo = { key, items, pitch, cardW, max, x, y, w, h, nodes: [] };
    const clipBefore = localClip;
    localClip = r(x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    items.forEach((item, i) => {
      const left = x + i * pitch - offset,
        n = drawItem(item, left, y, cardW, h);
      n.dataset.menuRail = 'true';
      n._rail = { key, i, pitch, max, x, w };
      railInfo.nodes.push(n);
      if (!n._railBound) {
        let drag = null;
        n.addEventListener('pointerdown', (e) => {
          drag = { x: e.clientX, y: e.clientY, offset: state.railOffsets[n._rail.key] || 0, moved: false, axis: null };
        });
        n.addEventListener('pointermove', (e) => {
          if (!drag) return;
          const d = (e.clientX - drag.x) / scale;
          const dy = e.clientY - drag.y;
          if (!drag.axis && Math.hypot(e.clientX - drag.x, dy) > 7)
            drag.axis = Math.abs(e.clientX - drag.x) >= Math.abs(dy) ? 'x' : 'y';
          if (drag.axis === 'x') {
            drag.moved = true;
            state.railOffsets[n._rail.key] = clamp(drag.offset - d, 0, n._rail.max);
            revision++;
            e.preventDefault();
          }
        });
        n.addEventListener('pointerup', (e) => {
          if (drag?.moved) {
            e.preventDefault();
            {
              const a = n._rail;
              let next = Math.round(state.railOffsets[a.key] / a.pitch) * a.pitch;
              if (Math.abs(next - drag.offset) < 1)
                next = drag.offset + (e.clientX < drag.x ? a.pitch : -a.pitch);
              state.railOffsets[a.key] = clamp(next, 0, a.max);
              revision++;
            }
          }
          drag = null;
        });
        n.addEventListener('pointercancel', () => {
          drag = null;
        });
        n.addEventListener('wheel', (e) => {
          state.railOffsets[n._rail.key] = clamp(
            (state.railOffsets[n._rail.key] || 0) + (Math.sign(e.deltaX || e.deltaY) * n._rail.pitch),
            0,
            n._rail.max,
          );
          revision++;
          e.preventDefault();
        });
        n._railBound = true;
      }
    });
    ctx.restore();
    localClip = clipBefore;
    if (max > 0 && showProgress) {
      const width = (w * w) / (w + max);
      box(x, y + h + 3, w, 2, T.line);
      box(x + (offset / (w + max)) * w, y + h + 3, width, 2, T.accent);
    }
  }
  function moveMapFocus(dx, dy) {
    const a = ui.activeElement, info = mapGallery;
    if ((!dx && !dy) || !info || !visible()) return false;
    const i = info.nodes.indexOf(a), edit = info.actions.indexOf(a);
    if (i < 0 && edit < 0) return false;
    const index = i >= 0 ? i : info.selected;
    const row = Math.floor(index / info.columns);
    let target;
    if (edit >= 0 && dx) target = info.actions[edit + Math.sign(dx)];
    else if (edit >= 0 && dy < 0) target = info.nodes[index];
    else if (i === info.selected && dy > 0 && info.actions.length) target = info.actions[0];
    else {
      const nextRow = row + Math.sign(dy);
      const next = dy ? Math.min(nextRow * info.columns + index % info.columns, info.nodes.length - 1)
        : index + Math.sign(dx);
      if (dy && (nextRow < 0 || nextRow >= Math.ceil(info.nodes.length / info.columns))) return false;
      if (!dy && Math.floor(next / info.columns) !== row) return false;
      target = info.nodes[next];
    }
    if (!target || target.disabled) return false;
    const targetIndex = info.nodes.indexOf(target);
    const targetRow = Math.floor((targetIndex >= 0 ? targetIndex : index) / info.columns);
    const start = targetRow * info.pitch, end = start + info.cardH;
    let offset = state.mapOffsets[info.key] || 0;
    if (start < offset) offset = start;
    if (end > offset + info.h) offset = end - info.h;
    state.mapOffsets[info.key] = clamp(offset, 0, info.max);
    revision++;
    return target;
  }
  let controllerList=null,rosterFocus=[];
  function moveRailFocus(dx, dy) {
    if(dy&&!dx&&rosterFocus.length){
      const id=ui.activeElement?.dataset?.integratedControl;
      for(const {items,key,first,visible,maxScroll,botTeam} of rosterFocus){
        const i=items.findIndex(row=>row.target===id);
        const header=id==='bots-'+botTeam+'-plus'||id==='bots-'+botTeam+'-minus';
        if(i<0&&!header)continue;
        const next=items[i+Math.sign(dy)];
        if(next&&(next.i<first||next.i>=first+visible)){
          state.rosterPages[key]=clamp(next.i-(dy>0?visible-1:0),0,maxScroll);
          const n=node(next.target,next.target,()=>{});
          revision++;return n;
        }
        if(header&&dy<0&&first>0){state.rosterPages[key]=0;revision++;return ui.activeElement;}
        if(header&&dy>0&&!items.length&&first<maxScroll){state.rosterPages[key]=first+1;revision++;return ui.activeElement;}
      }
    }
    if(controllerList&&dy&&!dx){
      const {nodes,pitch,height}=controllerList;
      const i=nodes.indexOf(ui.activeElement),j=i+Math.sign(dy);
      if(i>=0&&nodes[j]){
        const y=j*pitch,offset=state.controlOffset;
        state.controlOffset=Math.min(y,Math.max(offset,y+pitch-height));
        revision++;
        return nodes[j];
      }
    }
    const mapTarget = moveMapFocus(dx, dy);
    if (mapTarget) return mapTarget;
    const active = ui.activeElement,
      a = active?._rail,
      info = railInfo;
    if (!dx || dy || !info || a?.key !== info.key || !visible()) return false;
    const i = clamp(a.i + Math.sign(dx), 0, info.nodes.length - 1),
      left = i * info.pitch,
      right = left + info.cardW;
    let offset = state.railOffsets[info.key] || 0;
    if (left < offset) offset = left;
    if (right > offset + info.w) offset = right - info.w;
    state.railOffsets[info.key] = clamp(offset, 0, info.max);
    const target = info.nodes[i];
    target.hidden = false;
    revision++;
    return target;
  }
  function slider(
    key,
    x,
    y,
    w,
    h,
    value,
    min,
    max,
    step,
    change = (v) => adapter.settingPreview(key, v),
    commit = (v) => adapter.setting(key, v),
    trackY = 0,
    baseline,
  ) {
    const originalHeight = h;
    h = Math.max(h, 44 / scale);
    y -= Math.max(0, h - originalHeight) / 2;
    const n = node('slider-' + key, key + ' slider', () => {});
    n.dataset.menuAdjust = 'true';
    n.dataset.gameControl = 'slider';
    n.dataset.min = String(min);
    n.dataset.max = String(max);
    n.dataset.step = String(step);
    n._adjust = (dir) => commit(clamp(Number(n._value) + dir * step, min, max));
    if (!n._sliding) n._value = value;
    n.value = String(n._value);
    n.setAttribute('role', 'slider');
    n.setAttribute('aria-valuemin', String(min));
    n.setAttribute('aria-valuemax', String(max));
    n.setAttribute('aria-valuenow', String(n._value));
    n._slide = { rect: physical(r(x, y, w, h)), min, max, step, change, commit };
    if (!n._slideBound) {
      n.addEventListener('keydown', (e) => {
        if (n.disabled) return;
        const s = n._slide,
          dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
        if (!dir && !['Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        s.commit(
          e.key === 'Home'
            ? s.min
            : e.key === 'End'
              ? s.max
              : clamp(Number(n._value) + dir * s.step, s.min, s.max),
        );
        revision++;
      });
      const update = (e) => {
        const s = n._slide,
          v = s.min + clamp((e.clientX - s.rect.x) / s.rect.width, 0, 1) * (s.max - s.min);
        n._value = clamp(Math.round((v - s.min) / s.step) * s.step + s.min, s.min, s.max);
        s.change(n._value);
        revision++;
        e.preventDefault();
      };
      n.addEventListener('pointerdown', (e) => {
        n._startValue = Number(n._value);
        n._sliding = true;
        n._defer = e.pointerType === 'touch';
        if (!n._defer) update(e);
        else e.preventDefault();
      });
      n.addEventListener('pointermove', (e) => {
        if (n._sliding) {
          n._defer = false;
          update(e);
        }
      });
      n.addEventListener('pointerup', (e) => {
        if (n._sliding) {
          if (n._defer) update(e);
          n._slide.commit(n._value);
        }
        n._sliding = false;
        e.preventDefault();
      });
      n.addEventListener('pointercancel', (e) => {
        if (n._sliding && n._value !== n._startValue) {
          n._value = n._startValue;
          n._slide.change(n._startValue);
        }
        n._sliding = false;
        e.preventDefault();
        revision++;
      });
      n._slideBound = true;
    }
    if(localClip&&(y<localClip.y-.01||y+h>localClip.bottom+.01))n.hidden=true;
    else{mark(n,physical(r(x,y,w,h)));hit(n,physical(r(x,y,w,h)));}
    y += trackY;
    const place = (v) => x + w * clamp((v - min) / (max - min), 0, 1);
    const at = place(n._value),
      mid = y + h / 2,
      editing = n.classList.contains('controller-editing');
    box(x, mid - 1.5, w, 3, '#38515d');
    box(x, mid - 1.5, at - x, 3, editing ? T.accent : '#82d3f1');
    if (Number.isFinite(baseline)) {
      const tick = place(baseline);
      line(tick, mid - 6, tick, mid + 6, '#ebf5fa', 1.5);
    }
    dot(at, mid, 7, '#07151e');
    dot(at, mid, 5.5, editing ? T.accent : '#f6fbff');
    y -= trackY;
    if (ui.activeElement === n && S.inputMode === 'controller')
      focusRing(x - 8, y + (h - originalHeight) / 2, w + 16, originalHeight, editing);
    return n;
  }
  function drawLastResults(viewport, register) {
    const result = S.lastResult,
      model = retainedMatchPresentation(result, { selfId: S.selfId, rounds: INFECTION.rounds }),
      self = result.players.find((p) => p.id === S.selfId),
      teamBased = gameModeSpec(result.match.mode).teamBased;
    model.rows = model.rows.map((p) => ({
      ...p,
      color: relationshipColor(
        relationshipFor({
          self: p.id === S.selfId,
          bot: p.bot,
          viewerTeam: self?.team,
          actorTeam: p.team,
          teamBased,
        }),
      ),
    }));
    const focusId = String(ui.activeElement?.dataset?.integratedControl || '').replace('last-result-', ''),
      layout = drawMatchScoreboard(ctx, {
        ...model,
        scroll: state.resultsOffset,
        w: viewport.width,
        h: viewport.height,
        safe: viewport.safe,
        page: state.resultsPage,
        controller: S.inputMode === 'controller',
        keyboard: S.inputMode !== 'touch',
        focusId,
      });
    if (layout.maxScroll) {
      const { x, y, w, h } = layout.body;
      state.resultsOffset = layout.scroll;
      register({
        node: roots.get(screen.id),
        rect: r(x, y, w, h),
        max: layout.maxScroll,
        maxX: 0,
        get offset() {
          return state.resultsOffset;
        },
        set offset(v) {
          state.resultsOffset = clamp(v, 0, layout.maxScroll);
          revision++;
        },
      });
    }
    state.resultsPage = layout.page;
    state.resultsPages = layout.pageCount;
    mark(roots.get(screen.id), r(0, 0, viewport.width, viewport.height));
    for (const target of layout.hits) {
      const label =
          target.action === 'back'
            ? 'Back to lobby'
            : target.direction < 0
              ? 'Previous results page'
              : 'Next results page',
        action =
          target.action === 'back'
            ? closeResults
            : () => {
                state.resultsPage = clamp(state.resultsPage + target.direction, 0, state.resultsPages - 1);
                revision++;
              },
        n = node('last-result-' + target.id, label, action, !!target.disabled),
        rect = r(target.x, target.y, target.w, target.h);
      n.visualRect = rect;
      n.dataset.controllerDefault = String(target.action === 'back');
      mark(n, rect);
      hit(n, rect);
      if (state.resultsNeedsFocus && target.action === 'back' && S.inputMode !== 'touch') n.focus();
    }
    state.resultsNeedsFocus = false;
  }
  // A fixed frame for navigation surrounds one fitted workspace. Overflow is
  // paged by complete records, so the primary action never obscures a row.

  const offsets = new Map();
  const test = { duration: 30, target: 60, index: 0 };
  const timeLabel = (s) => (s >= 60 && s % 60 === 0 ? s / 60 + 'm' : s + 's');
  function plotFps(row, x, y, w, h) {
    const samples = row.series,
      top = Math.max(row.target, ...samples, 1),
      base = y + h;
    const level = (v) => base - (h * v) / top;
    box(x, y, w, h, '#0a141a');
    ctx.save();
    ctx.setLineDash([4, 4]);
    line(x, level(row.target), x + w, level(row.target), T.blue);
    ctx.restore();
    const dx = w / Math.max(1, samples.length - 1);
    ctx.beginPath();
    ctx.moveTo(x, base);
    samples.forEach((v, i) => ctx.lineTo(x + i * dx, level(v)));
    ctx.lineTo(x + w, level(samples.at(-1)));
    ctx.lineTo(x + w, base);
    const fill = ctx.createLinearGradient(x, y, x, base);
    fill.addColorStop(0, 'rgba(208,255,67,.36)');
    fill.addColorStop(1, 'rgba(208,255,67,.02)');
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, level(samples[0]));
    samples.forEach((v, i) => ctx.lineTo(x + i * dx, level(v)));
    ctx.lineTo(x + w, level(samples.at(-1)));
    ctx.strokeStyle = T.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  function drawMenu(vp, registerScroll, registerDialog) {
    const aw = vp.width - vp.safe.left - vp.safe.right,
      ah = vp.height - vp.safe.top - vp.safe.bottom;
    scale = Math.min(Math.max(1, Math.min(aw / 940, ah / 434)), aw / 520, ah / 284);
    const W = aw / scale,
      H = ah / scale,
      pad = W < 650 ? 8 : 14,
      full = W - 2 * pad,
      small = W < 690;
    ox = vp.safe.left;
    oy = vp.safe.top;
    const lobby = screen.id === 'lobbyScreen',
      homeScreen = screen.id === 'menu',
      pauseScreen = screen.id === 'pause',
      settingsScreen = screen.id === 'settingsPanel',
      liveRoster = screen.id === 'adminPanel' && S.rosterOnly,
      page = lobby
        ? state.page
        : screen.id === 'loadoutPanel'
          ? 'loadout'
          : liveRoster
            ? 'players'
            : screen.id === 'adminPanel'
              ? state.page
              : screen.id,
      hostOptions = page === 'cheats',
      arm = page === 'loadout',
      muted = T.muted,
      accent = T.accent;
    const top = 54,
      fy = H - 50,
      end = fy - 6,
      space = end - top;
    const b = (id, label, x, y, w, action, opts = {}, h = 48) =>
      button(id, label, x, y, w, h, action, { size: small ? 12 : 13, ...opts });
    const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
    if (screen.id === 'connectionOverlay' || (screen.id === 'loadoutPanel' && S.inMatch && state.edit === 'classes')) {
      const loading = screen.id === 'connectionOverlay',
        starting = loading || S.warmup,
        classes = loading ? S.loadingClasses : S.classes,
        equipped = loading ? S.loadingActiveClass : S.currentClass,
        active = loading ? equipped : S.playClass,
        pref = loading ? 'loading-class-' : 'class-',
        choose = loading ? adapter.chooseLoadingClass : adapter.chooseClass;
      // Selection is a separate read-only screen. Previewing never edits a class.
      const focused = S.inputMode === 'controller' ? String(ui.activeElement?.dataset?.integratedControl || '') : '';
      const focusedClass = focused.startsWith(pref) ? classes.find(c => c.id === focused.slice(pref.length)) : null;
      const selected = focusedClass || classes.find(c => c.id === state.classPreview) ||
        classes.find(c => c.id === active) || classes[0];
      if (!selected) return false;
      state.classPreview = selected.id;
      ctx.save();
      ctx.translate(ox, oy); ctx.scale(scale, scale);
      box(0,0,W,H,'#0b141d');
      const bg = ctx.createLinearGradient(0,0,W,H);
      bg.addColorStop(0,'#263c4c');bg.addColorStop(0.52,'#101c27');bg.addColorStop(1,'#080e15');
      box(0,0,W,H,bg);
      box(0,0,W,48,'#07111beb');line(0,48,W,48);
      command('back','','back',pad,0,48,back);
      text(starting?'CHOOSE STARTING CLASS':'CHANGE CLASS',pad+56,15,small?16:21,T.text,full-150,'display',700);
      if(starting) text(loading?(S.loadingCountdown||'Loading…'):(S.clock||'Warmup'),W-pad-90,17,12,accent,90);
      const top=56, bottom=H-54, bodyH=bottom-top,
        compact=bodyH<246, gap=8,
        left=Math.floor(full*(compact?.43:.35)), right=pad+left+gap, rw=full-left-gap,
        cols=compact?2:1, capacity=Math.max(1,Math.floor(bodyH/49))*cols,
        paged=classes.length>capacity,rows=Math.ceil(Math.min(capacity,classes.length)/cols),
        ch=Math.min(58,bodyH/rows), cw=(left+4)/cols;
      box(pad,top,left,bodyH,'#07111b9c');
      if(!offsets.has('pick'))offsets.set('pick',Math.floor(classes.indexOf(selected)/capacity));
      const first=pages('pick',classes.length,capacity,pad+(loading?0:114),H-50);
      classes.slice(first,first+capacity).forEach((item,i)=>{
        const x=pad+(i%cols)*cw,y=top+Math.floor(i/cols)*ch,w=cw-(cols>1?4:0),h=Math.max(48,ch-1),
          on=item.id===selected.id;
        const n=b(pref+item.id,'',x,y,w,()=>{
          if(S.inputMode==='controller') choose(item.id);
          else state.classPreview=item.id;
        },{active:on,quiet:true,ariaLabel:'Preview '+item.name},h);
        if(on){box(x,y,w,h,'#29464f','#8edcf5');box(x,y,3,h,accent);}
        if(ui.activeElement===n && S.inputMode!=='touch')focusRing(x,y,w,h);
        const tag=item.id===active?(starting?'CURRENT':S.pendingClass?'NEXT SPAWN':'ACTIVE'):'';
        text(item.name,x+9,y+8,small?13:17,on?accent:T.text,w-18,'display',700);
        const short=WEAPON_SPECS[item.primaryWeapon]?.short || item.primaryWeapon;
        if(tag) text(tag,x+9,y+28,10,accent,w-18);
        else text(short,x+9,y+28,10,muted,w-18);
        line(x+6,y+h-1,x+w-6,y+h-1,'#ffffff20');
      });
      const rowH=(bodyH-44)/2, visualW=Math.max(38,rw*.44);
      for(const [i,slot] of ['primary','secondary'].entries()){
        const y=top+i*rowH, id=selected[slot+'Weapon'], spec=WEAPON_SPECS[id],
          atts=selected[slot+'Attachments']||{};
        box(right,y,rw,rowH-4,'#091721ac');box(right,y,3,rowH-4,i?'#668296':'#8edcf5');
        text(slot.toUpperCase(),right+9,y+5,10,muted,rw-18);
        text(spec?.name||id,right+9,y+20,small?13:17,T.text,rw-visualW-18,'display',700);
        if(rowH>=55) text(Object.values(atts).filter(Boolean).length+' ATTACHMENTS',right+9,y+rowH-19,10,muted,rw-visualW-18);
        thumb('weapon',id,atts,right+rw-visualW-4,y+4,visualW,Math.max(1,rowH-12));
      }
      const gy=top+2*rowH, gw=(rw-8)/3;
      for(const [i,slot] of ['tactical','lethal','melee'].entries()){
        const x=right+i*(gw+4), id=slot==='melee'?normalizeMelee(selected.melee):selected[slot], spec=slot==='melee'?MELEE_SPECS[id]:EQUIPMENT_SPECS[id];
        box(x,gy,gw,40,'#0a1824bc');
        text(slot.toUpperCase(),x+7,gy+4,10,muted,gw-14);
        text(spec?.short||id,x+7,gy+19,small?11:14,T.text,gw-14,'display',700);
      }
      box(0,H-52,W,52,'#071019e8');line(0,H-52,W,H-52);
      const btnW=Math.min(194,rw), btnX=W-pad-btnW;
      if(!loading){
        const editW=paged?110:Math.min(144,Math.max(110,left));
        command('edit-selected-class','Edit class','',pad,H-50,editW,()=>editClass(selected.id),{typeSize:small?12:14});
        if(!paged)text(starting?'Equip now':'Next spawn',pad+editW+8,H-34,small?11:13,muted,Math.max(0,btnX-pad-editW-16));
      }else if(!paged)text('Select your starting class',pad,H-34,small?11:13,muted,btnX-pad-8);
      command(loading?'loading-equip-class':'equip-class',starting?'Equip class':'Equip next spawn','arrow',
        btnX,H-50,btnW,()=>choose(selected.id),{primary:true,typeSize:small?14:17});
      ctx.restore();
      return true;
    }

    function tabs(items, active, x, y, w, select, prefix) {
      const d = w / items.length;
      items.forEach(([id, label], i) => {
        const on = active === id;
        b(prefix + id, label, x + i * d, y, d, () => select(id), {
          quiet: true,
          active: on,
          tab: true,
          size: d < 90 ? 11 : 13,
        });
        if (on) box(x + i * d + 8, y + 45, d - 16, 3, '#8edcf5');
        if (prefix === 'section-' && i && (id === 'Movement' || id === 'Players' || id === 'Benchmark'))
          line(x + i * d, y + 12, x + i * d, y + 36, '#839aa975');
      });
    }
    // Physical targets stay at least 48 units tall even for compact visuals.
    const blue = '#92dcf8',
      gap = small ? 14 : 28,
      side = Math.min(360, Math.round(full * 0.365)),
      fieldX = pad + side + gap,
      fieldW = full - side - gap,
      pitch = clamp(space / 5, 48, 60),
      choiceWidth = Math.max(212, Math.min(345, Math.round(full * 0.4))),
      choicePitch = Math.min(78, space / 3),
      choiceY = top;
    function backdrop() {
      const map = S.map && S.map !== 'custom-map' ? S.map : 'highlands';
      img('world-' + map + '.jpg', 0, 0, W, H, true, 0.45);
      fillFade(0, 0, W, H, '#0715209c', '#040d15fa');
      const glow = ctx.createRadialGradient(W * 0.18, H * 0.47, 0, W * 0.18, H * 0.47, W * 0.43);
      glow.addColorStop(0, '#659aac29');
      glow.addColorStop(1, '#10233000');
      box(0, 0, W, H, glow);
    }
    function toggle(id, label, x, y, w, on, act, aria = label, disabled = false) {
      const n = b(id, '', x, y, w, act, { quiet: true, active: on, ariaLabel: aria, disabled });
      n.setAttribute('role', 'switch');
      n.setAttribute('aria-checked', String(on));
      n.removeAttribute('aria-pressed');
      const cx = label ? x + w - 44 : x + w / 2 + 8;
      if (label) text(label, x + 12, y + 17, 13, T.text, w - 116);
      text(on ? 'On' : 'Off', cx - 44, y + 17, 12, on ? blue : muted, 31);
      ctx.save();
      ctx.lineCap = 'round';
      line(cx - 8, y + 24, cx + 8, y + 24, on ? '#5088a1' : '#334550', 18);
      ctx.restore();
      dot(cx + (on ? 8 : -8), y + 24, 7, on ? '#c2efff' : '#a5b9c4');
    }
    function choice(row, id, title, values, selected, set, format = String, disabled = false) {
      const y = choiceY + row * choicePitch,
        d = (choiceWidth + 4) / values.length;
      text(title, pad + 3, y + Math.max(0, choicePitch - 62), 11, T.blue, choiceWidth);
      values.forEach((v, i) =>
        b(
          id + v,
          format(v),
          pad + i * d,
          y + choicePitch - 48,
          d - 4,
          () => set(v),
          {
            active: v === selected,
            disabled,
            ariaLabel: title + ' ' + format(v),
            size: small ? 11 : 13,
            compactVisual: true,
          },
          35,
        ),
      );
    }
    function graphicsChoices(prefix, disabled = false) {
      choice(
        0,
        prefix,
        'GRAPHICS',
        ['auto', 'low', 'medium', 'high'],
        S.settings.graphics,
        (v) => adapter.setting('graphics', v),
        cap,
        disabled,
      );
    }
    function sectionTitle(tag, name, x, y, w) {
      box(x, y + 1, 18, 2, blue);
      text(tag, x + 25, y - 3, 11, blue, w - 25);
      text(name, x, y + 14, small ? 22 : 28, T.text, w, 'display', 700);
    }
    function hints(paged = false) {
      const inset = settingsScreen && state.settings === 'Controls' && S.touchDevice ? 296 : 154;
      const room = full - inset - (paged ? 151 : 0);
      if (room < 105) return;
      const editing = ui.activeElement?.classList?.contains('controller-editing'),
        slider = ui.activeElement?.dataset?.menuAdjust === 'true',
        padMode = S.inputMode === 'controller',
        right = W - pad - (paged ? 151 : 0);
      const label = padMode
        ? editing
          ? '← → Adjust    ↑ ↓ Move    A Finish'
          : 'LB / RB   Tabs      A   ' + (slider ? 'Adjust' : 'Select') + '      B   Back'
        : hostOptions
          ? 'Live for everyone'
          : 'Changes saved automatically';
      ctx.save();
      ctx.font = '600 12px Inter, Arial, sans-serif';
      const width = Math.ceil(ctx.measureText(label).width) + 3;
      text(
        room < width
          ? padMode
            ? editing
              ? '← → Adjust   ↑ ↓ Move'
              : room < 180
                ? 'A Select   B Back'
                : 'LB / RB Tabs    A Select    B Back'
            : 'Auto-save'
          : label,
        Math.max(pad + inset, right - width),
        fy + 18,
        12,
        editing ? accent : muted,
        Math.min(width, room),
      );
      ctx.restore();
    }
    function pages(key, total, count, x, y) {
      const last = Math.max(0, Math.ceil(total / count) - 1),
        index = clamp(offsets.get(key) || 0, 0, last);
      offsets.set(key, index);
      if (last) {
        b('prev-' + key, '‹', x, y, 48, () => offsets.set(key, index - 1), {
          disabled: !index,
          size: 23,
          ariaLabel: 'Previous page',
        });
        text(index + 1 + ' / ' + (last + 1), x + 56, y + 17, 12, T.text, 44);
        b('next-' + key, '›', x + 96, y, 48, () => offsets.set(key, index + 1), {
          disabled: index === last,
          size: 23,
          ariaLabel: 'Next page',
        });
      }
      return index * count;
    }
    function cell(id, title, sub, x, y, w, h, act, opts = {}) {
      b(id, '', x, y, w, act, { size: 0, ariaLabel: title + ' ' + sub, ...opts }, h);
      text(
        title,
        x + 11,
        y + h / 2 - 19,
        small ? 14 : 16,
        opts.active ? accent : T.text,
        w - 20,
        'sans',
        700,
      );
      text(sub, x + 11, y + h / 2 + 3, small ? 11 : 12, muted, w - 20);
    }
    const inset = small ? 16 : Math.min(40, W * 0.035);
    const voice=adapter.voice;
    const quickMic=voice?.joined&&!voice.deaf&&!voice.testing&&['Live','Speaking','Muted'].includes(voice.state);
    function micButton(x,y){
      b('voice-toggle','',x,y,48,voice.toggle,{quiet:true,ariaLabel:voice.state==='Muted'?'Unmute mic':'Mute mic'});
      micIcon(x+24,y+24,voice.state);
    }
    function openVoice(){state.pending={kind:'voice',title:'Room voice'};}
    function micIcon(x,y,status){
      const off=['Deafened','Muted','Failed','Blocked'].includes(status);
      const color=off?'#ffa589':status==='Speaking'?accent:status==='Live'?blue:muted;
      ctx.save();ctx.translate(x,y);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.7;
      ctx.beginPath();ctx.roundRect(-2.5,-8,5,10,2.5);ctx.fill();
      ctx.beginPath();ctx.arc(0,-1,5.6,0,Math.PI);ctx.moveTo(0,5);ctx.lineTo(0,8);
      if(off){ctx.moveTo(-8,7);ctx.lineTo(8,-8);}
      if(status==='Speaking'){ctx.moveTo(-9,-5);ctx.lineTo(-9,1);ctx.moveTo(9,-5);ctx.lineTo(9,1);}
      ctx.stroke();ctx.restore();
    }
    function glyph(...args) {
      menuGlyph(ctx, ...args);
    }
    function command(
      id,
      label,
      key,
      x,
      y,
      w,
      act,
      {
        primary = false,
        disabled = false,
        height = 48,
        glass = false,
        danger = false,
        aria = '',
        typeSize,
      } = {},
    ) {
      ctx.save();
      if (disabled) ctx.globalAlpha = 0.5;
      if (primary) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + height - 10);
        ctx.lineTo(x + w - 10, y + height);
        ctx.lineTo(x, y + height);
        ctx.fill();
      } else if (glass) {
        fillFade(x, y, w, height, danger ? '#471f26c9' : '#102331ed', danger ? '#2f182356' : '#0a1b2596');
        line(x, y + height - 1, x + w, y + height - 1, danger ? '#d7837580' : '#a5c5d347');
      }
      const mid = y + height / 2,
        size = typeSize || (small ? 16 : primary ? 20 : 18),
        col = primary ? T.bg : danger ? '#ffa396' : T.text;
      if(key==='mic')micIcon(x+21,mid,voice.state);
      else if (key) glyph(key, primary ? x + w - 24 : x + (label ? 21 : w / 2), mid, small ? 18 : 21, col);
      const dx = primary ? 13 : key ? 42 : 12;
      if (label)
        text(
          label.toUpperCase(),
          x + dx,
          mid - size / 2 + 1,
          size,
          col,
          w - dx - (primary && key ? 40 : 6),
          'display',
          700,
        );
      ctx.restore();
      return b(
        id,
        '',
        x,
        y,
        w,
        act,
        {
          quiet: true,
          disabled,
          size: 0,
          ariaLabel: aria || label || (id === 'back' ? 'Back' : id),
          primary,
        },
        height,
      );
    }
    function artBackground(key, shade) {
      const x = -ox / scale,
        y = -oy / scale,
        w = vp.width / scale,
        h = vp.height / scale;
      if (key) {
        box(x, y, w, h, T.bg);
        img(key, x, y, w, h);
      }
      const fade = ctx.createLinearGradient(0, 0, W, 0);
      for (const [stop, c] of shade) fade.addColorStop(stop, c);
      box(x, y, w, h, fade);
      const edge = ctx.createLinearGradient(0, 0, 0, H);
      edge.addColorStop(0, '#030711af');
      edge.addColorStop(0.32, '#03071100');
      edge.addColorStop(0.67, '#03071100');
      edge.addColorStop(1, '#030711bc');
      box(x, y, w, h, edge);
    }
    const displaySlot = !!(S.fullscreenSupported && !S.standalone),
      canExpand = displaySlot && !S.fullscreen;
    function expandButton(id, x, y=0) {
      if (canExpand) command(id, '', 'fullscreen', x, y, 48, () => adapter.fullscreen(), {
        aria: 'Enter fullscreen', disabled: !!S.fullscreenPending,
      });
    }
    function identity(x, width, id = 'profile') {
      b(id, '', x, 0, width, () => adapter.actions.editName(), {
        quiet: true,
        size: 0,
        ariaLabel: 'Change name: ' + S.name,
      });
      glyph('user', x + 17, 24, 18, muted);
      text(S.name, x + 34, 17, 13, T.text, width - 59);
      ctx.font='600 13px Inter, Arial, sans-serif';
      glyph('pen', x+Math.min(width-10,41+ctx.measureText(S.name||'').width),24,13,muted);
    }
    function heading(title, width, action = back) {
      command('back', '', 'back', pad, 0, 48, action);
      text(title, pad + 55, 14, 21, T.text, width - 56, 'display', 700);
    }
    function joinCode(x, y, w, h) {
      command(
        'code',
        S.code ? 'Join by code  ·  ' + S.code : 'Join by code',
        'room',
        x,
        y,
        w,
        () => adapter.actions.enterCode(),
        { height: h, glass: true, aria: 'Enter or edit room code' },
      );
    }
    function landing() {
      artBackground('cover.png', [
        [0, '#03080df5'],
        [0.44, '#040a1066'],
        [0.68, '#040a1000'],
      ]);
      const x = inset,
        w = Math.min(415, Math.max(308, W * 0.445)),
        pitch = clamp((H - 145) / 3, 51, 56),
        start = Math.min(H * 0.41, fy - pitch * 3 - 5),
        half = (w - 6) / 2,
        logoW = Math.min(w, ((start - 16) * 375) / 78);
      drawBrand(ctx, x, start - (logoW * 78) / 375 - (H < 335 ? 12 : 18), logoW);
      const reserved = displaySlot ? 96 : 48,
        profileW = Math.min(186, Math.max(98, W - w - x - reserved - 8));
      box(W - profileW - reserved, 0, profileW + reserved, 48, '#07111bd9');
      identity(W - profileW - reserved, profileW);
      expandButton('home-fullscreen', W - 96);
      command('Settings', '', 'settings', W - 48, 0, 48, () => adapter.openSettings());
      command('create', 'Host match', 'arrow', x, start, w, () => adapter.actions.createMatch(), {
        primary: true,
        height: pitch - 3,
        typeSize: 20,
      });
      command(
        'rooms',
        'Find match',
        'search',
        x,
        start + pitch,
        w,
        () => {
          state.browse = true;
          adapter.actions.refreshRooms();
        },
        { glass: true, height: pitch - 3 },
      );
      joinCode(x, start + pitch * 2, w, pitch - 3);
      box(0, fy, W, 50, '#071019d9');
      command('armory', 'Loadout', 'kit', x, fy, half, () => adapter.openLoadout());
      line(x + half, fy + 11, x + half, fy + 37);
      command('builder', 'Map builder', 'builder', x + half + 6, fy, half, () =>
        adapter.actions.openBuilder(),
      );
      if (S.status) wrap(S.status, x + w + 15, fy + 8, W - x - w - 24, 12, T.text, 2);
      else text('v' + APP_VERSION, W - 68, fy + 18, 11, muted, 64);
    }
    function roomList() {
      backdrop();
      const rooms = adapter.liveRooms(),
        discovery = adapter.roomBrowser?.() || {};
      const count = Math.max(1, Math.floor(space / 52));
      if (state.roomPageKey !== discovery.pageKey) {
        state.roomPageKey = discovery.pageKey;
        offsets.set('rooms', discovery.pageAtEnd ? Math.max(0, Math.ceil(rooms.length / count) - 1) : 0);
      }
      const x = pad,
        w = full,
        pitch = Math.min(60, space / count);
      box(0, 0, W, 48, '#101b24');
      box(0, fy - 2, W, 52, '#101b24');
      {
        command(
          'create',
          'Host match',
          'arrow',
          W - pad - 175,
          fy,
          175,
          () => adapter.actions.createMatch(),
          { primary: true },
        );
      }
      if (S.status) text(S.status, x + 8, fy + 16, 12, T.red, w - 195);
      else text(rooms.length ? 'Select a room to join' : '', x + 8, fy + 16, 12, muted, w - 195);
      command('back', '', 'back', x, 0, 48, back);
      text('OPEN MATCHES', x + 56, 14, 21, T.text, w - 263, 'display');
      expandButton('rooms-fullscreen', x + w - 198);
      b('refresh', '↺', x + w - 48, 0, 48, () => adapter.actions.refreshRooms(), {
        quiet: true,
        ariaLabel: 'Refresh matches',
      });
      const last = Math.max(0, Math.ceil(rooms.length / count) - 1),
        index = clamp(offsets.get('rooms') || 0, 0, last);
      if (last || discovery.hasPrevious || discovery.nextCursor)
        for (const dir of [-1, 1])
          b(
            'rooms' + dir,
            dir === 1 ? '›' : '‹',
            x + w - (dir === 1 ? 99 : 150),
            0,
            48,
            () => {
              if (index + dir < 0) adapter.previousRooms();
              else if (index + dir > last) adapter.nextRooms();
              else offsets.set('rooms', index + dir);
            },
            {
              disabled:
                !!discovery.loading ||
                (dir === 1 ? index === last && !discovery.nextCursor : !index && !discovery.hasPrevious),
              size: 20,
            },
          );
      if (!rooms.length) {
        glyph('search', x + 28, top + space * 0.45, 34, muted);
        text(
          discovery.loading ? 'SEARCHING…' : discovery.incomplete ? 'LIST UNAVAILABLE' : 'NO OPEN MATCHES',
          x + 62,
          top + space * 0.45 - 23,
          22,
          T.text,
          w - 66,
          'display',
        );
        wrap(
          discovery.status || S.status || 'Host a match or go back to join by code.',
          x + 62,
          top + space * 0.45 + 6,
          w - 70,
          13,
          muted,
          2,
        );
      }
      const visibleRooms = rooms.slice(index * count, (index + 1) * count);
      const first = visibleRooms.find((room) => !room.full);
      state.firstRoom = first ? 'room-' + first.code : 'refresh';
      visibleRooms.forEach((room, i) => {
        const y = top + i * pitch,
          mid = y + pitch / 2,
          right = x + w,
          actionX = right - 78;
        b(
          'room-' + room.code,
          '',
          x,
          y,
          w,
          room.action,
          {
            size: 0,
            disabled: room.full,
            ariaLabel: (room.full ? 'Full ' : 'Join ') + room.code + ' · ' + room.mode + ' · ' + room.map,
          },
          pitch - 2,
        );
        const artW = small ? 0 : 105,
          left = x + artW + 12;
        if (artW) img(room.image, x, y, artW, pitch - 2);
        text(room.code, left, mid - 18, 18, T.text, 98, 'display');
        text(room.status, left, mid + 4, 10, room.status === 'ACTIVE' ? accent : muted, 98);
        text(room.mode, left + 103, mid - 18, 16, T.text, actionX - left - 206, 'display');
        text(room.map, left + 103, mid + 2, 12, muted, actionX - left - 206);
        text(room.capacity + ' players', actionX - 96, mid - 15, 12, T.text, 94);
        text(room.bots + (room.bots === 1 ? ' bot' : ' bots'), actionX - 96, mid + 3, 11, muted, 94);
        text(
          room.full ? 'FULL' : 'JOIN',
          actionX + 8,
          mid - 8,
          15,
          room.full ? muted : accent,
          54,
          'display',
        );
        if (!room.full) glyph('next', right - 18, mid, 18, accent);
      });
    }
    function editHud() {
      const editor = state.hud;
      // Layout and pointer coordinates are CSS pixels, including the safe insets.
      scale = 1;
      ox = oy = 0;
      const base = adapter.hudPreview(vp),
        bounds = base.bounds;
      const { left, top: y, w, h } = bounds;
      const fitted = fitButtons(base, editor.buttons);
      const L = fitted || base;
      const current = L[editor.id];
      const right = left + w;
      const set = (id, x, y, r) => {
        const next = placeButton(base, fitted ? editor.buttons : {}, id, x, y, r);
        if (next) editor.buttons = next;
        editor.blocked = !next;
        revision++;
      };
      box(0, 0, vp.width, vp.height, '#0b141c');
      mark(roots.get(screen.id), r(left, y, w, h));
      for (let i = left + ((w / 2) % 24); i < right; i += 24) line(i, y + 48, i, y + h, '#ffffff09');
      for (let i = y + 48; i < y + h; i += 24) line(left, i, right, i, '#ffffff09');
      box(left, y + 48, L.moveBoundary - left, h - 48, '#328aab18');
      line(L.moveBoundary, y + 48, L.moveBoundary, y + h, '#76b3d259');

      text('LOOK', L.moveBoundary + 12, y + 62, 11, muted, 76);
      function reserve(rect, label) {
        const a = Math.max(rect.y, y + 49);
        box(rect.x, a, rect.w, rect.y + rect.h - a, '#ffffff0c', '#ffffff30');
        text(label, rect.x + 7, (a + rect.y + rect.h) / 2 - 5, 10, muted, rect.w - 10);
      }
      reserve(L.map, 'MAP');
      reserve(L.menu, 'MENU');
      reserve(L.chat, 'CHAT');
      reserve(L.streak, 'HP  /  REWARDS');
      ctx.beginPath();
      ctx.arc(L.joy.x, L.joy.y, L.joy.r * 0.65, 0, Math.PI * 2);
      ctx.strokeStyle = '#76b3d279';
      ctx.stroke();
      text('MOVE', L.joy.x - 17, L.joy.y - 5, 11, '#93bed3', 50);
      const mid = left + w / 2;
      editor.nudge = (dx, dy) => set(editor.id, current.x + dx * 4, current.y + dy * 4, current.r);
      const onPad = S.inputMode === 'controller';
      const hint = editor.blocked
        ? 'Move to an open spot'
        : !fitted
          ? 'Layout needs more room'
          : onPad
            ? editor.moving
              ? 'D-pad move   A place   B undo'
              : 'A to move a button'
            : w < 620
              ? 'Drag to move'
              : 'Drag a button to move it';
      const hintW = onPad ? 182 : editor.blocked || !fitted ? 180 : w < 620 ? 85 : 160;
      text(
        hint,
        mid - hintW / 2,
        y + Math.min(h * 0.34, 115),
        12,
        editor.blocked || !fitted ? T.red : T.muted,
        hintW,
      );
      glyph('aimMark', mid, y + h / 2, 24, '#ffffff70');
      for (const [id, label] of Object.entries(touchLabels)) {
        const q = L[id],
          active = id === editor.id;
        const n = node('hud-' + id, label, () => {
          if (S.inputMode === 'controller') editor.moving = editor.moving ? null : editor.buttons;
          editor.id = id;
          editor.blocked = false;
        });
        const rect = r(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
        mark(n, rect);
        hit(n, rect);
        n._place = set;
        n._point = q;
        if (!n._dragBound) {
          n._dragBound = true;
          n.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            state.hud.moving = null;
            state.hud.id = id;
            state.hud.blocked = false;
            n._grab = { x: e.clientX - n._point.x, y: e.clientY - n._point.y, buttons: state.hud.buttons };
            revision++;
          });
          n.addEventListener('pointermove', (e) => {
            if (n._grab && state.hud) n._place(id, e.clientX - n._grab.x, e.clientY - n._grab.y, n._point.r);
          });
          n.addEventListener('pointercancel', () => {
            if (n._grab && state.hud) state.hud.buttons = n._grab.buttons;
            n._grab = null;
            revision++;
          });
          n.addEventListener('pointerup', (e) => {
            e.preventDefault();
            n._grab = null;
            revision++;
          });
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r - 1, 0, 2 * Math.PI);
        ctx.fillStyle = active ? '#344328' : '#1b2a37';
        ctx.fill();
        ctx.lineWidth = active ? 2 : 1;
        ctx.strokeStyle = active ? (editor.blocked ? T.red : accent) : '#70808c';
        ctx.stroke();
        const color = active ? accent : T.text;
        if (id === 'reload') text('30', q.x - 10, q.y - 8, 16, color, 30);
        else adapter.controlIcon(ctx, q.x, q.y, q.r, id === 'leftFire' ? 'fire' : id, false, color);
        ctx.restore();
      }
      box(left, y, w, 48, '#111e29');
      b('hud-cancel', 'Cancel', left, y, 74, back, { quiet: true });
      text(touchLabels[editor.id], left + 80, y + 16, 14, accent, w - 395);
      const adj = right - 296;
      for (const d of [-1, 1]) {
        const radius = current.r + d * 2;
        b(
          d < 0 ? 'hud-smaller' : 'hud-larger',
          d < 0 ? '−' : '+',
          adj + (d < 0 ? 0 : 98),
          y,
          48,
          () => set(editor.id, current.x, current.y, radius),
          { size: 20, disabled: radius < 22 || radius > 54, ariaLabel: d < 0 ? 'Smaller' : 'Larger' },
        );
      }
      text(current.r * 2 + ' px', adj + 53, y + 17, 12, T.text, 47);
      b(
        'hud-reset',
        'Reset',
        right - 146,
        y,
        68,
        () => {
          editor.buttons = {};
          editor.blocked = false;
        },
        { quiet: true },
      );
      b(
        'hud-save',
        'Save',
        right - 78,
        y,
        78,
        () => {
          adapter.setting('hudButtons', editor.buttons);
          state.hud = null;
        },
        { primary: true, disabled: !fitted },
      );
      return true;
    }
    function matchPause() {
      artBackground('', [
        [0, '#030a11eb'],
        [0.55, '#050e17ba'],
        [1, '#050d17c9'],
      ]);
      const width = Math.min(760, W - 2 * inset),
        x = (W - width) / 2,
        gap = small ? 8 : 16,
        half = (width - gap) / 2,
        right = x + half + gap,
        spec = gameModeSpec(S.mode);
      box(0, 0, W, 49, '#071019c9');
      box(x, 17, 5, 15, accent);
      text(
        S.mapName.toUpperCase() + '   /   ' + (small ? spec.short : spec.name),
        x + 13,
        16,
        17,
        T.text,
        width - 242,
        'display',
      );
      if (S.score) {
        text('ALPHA  ' + S.score.blue, x + width - 224, 18, 12, '#8dd6ff', 80);
        text('BRAVO  ' + S.score.red, x + width - 140, 18, 12, '#ff9c80', 83);
      }
      text(S.clock || '', x + width - 55, 15, 18, T.text, 55, 'display');
      const personal = [
        ...(S.mode === 'infection' ? [] : [['pause-loadout', 'Change class', 'kit', () => adapter.openLoadout()]]),
        ['pause-settings', 'Settings', 'settings', () => adapter.openSettings()],
      ];
      if(voice)personal.push(['voice','Voice'+(voice.joined?'  ·  '+voice.state:''),'mic',openVoice]);
      const room = [
        S.host?['pause-cheats','Match & players','gear',()=>adapter.actions.showHostOptions()]:[
          'pause-players',
          S.canSwitchTeam ? 'Players & teams' : 'Players',
          'players',
          () => adapter.actions.openPlayerRoster(),
        ],
        ['pause-invite', 'Invite  ·  ' + S.room, 'invite', () => adapter.actions.copyInvite()],
      ];

      const rows = 3,
        pitch = clamp((space - 23) / rows, 50, 55),
        y = top + Math.max(0, (space - pitch * rows - 23) * 0.5);
      function section(label, items, left) {
        text(label, left + 2, y, 11, muted, half);
        items.forEach(([id,title,key,act],i)=>{
          const yy=y+18+i*pitch, separate=id==='voice'&&quickMic;
          command(id,title,separate?'':key,left,yy,half-(separate?50:0),act,{glass:true,height:pitch-2});
          if(separate)micButton(left+half-48,yy);
        });
      }
      section('PLAYER', personal, x);
      section('MATCH', room, right);
      const recovery = S.resumeAvailable===false ? 'Graphics interrupted · reload if it does not recover'
        : S.inputMode==='controller' && S.controllerConnected===false ? 'Controller disconnected · reconnect and press a button'
        : S.pauseReason==='controller-disconnect' ? 'Controller connected · resume when ready'
        : '';
      if(recovery) text(recovery,x,65,12,muted,width);
      command(
        'pause-leave',
        S.host ? 'End match' : 'Leave match',
        'exit',
        x,
        fy,
        Math.min(188, half),
        () => adapter.actions.openLobbyQuitConfirm(),
        { glass: true, danger: true },
      );
      expandButton('pause-fullscreen', x + (width - 48) / 2, fy);
      command(
        'pause-resume',
        'Resume',
        'play',
        x + width - Math.min(178, half),
        fy,
        Math.min(178, half),
        () => adapter.actions.resumeFromGesture(),
        { primary: true, disabled: S.resumeAvailable===false },
      );
    }
    function restart(label,patch,entry){
      const session=S.session;
      state.pending={id:'restart-round',title:'Start a new round?',label:'Restart',
        detail:'Switch to '+label+' and reset scores for everyone. Players stay in this room.',
        run:()=>entry?adapter.savedMap(entry,session):adapter.liveEdit(patch,'restart',session)};
    }
    function staging() {
      const spec = gameModeSpec(S.mode),
        grouped = spec.teamBased && !spec.cooperative && S.mode !== 'infection',
        teams = grouped ? ['blue', 'red'] : ['ffa'],
        rows = teams.map((t) => S.roster.filter((p) => !p.bot && !p.zombie && (!grouped || p.team === t)));
      artBackground(S.map === 'custom-map' ? 'cover.png' : 'world-' + S.map + '.jpg', [
        [0, '#030912cc'],
        [0.44, '#040c1444'],
        [1, '#04101991'],
      ]);
      box(0, 0, W, 49, '#08121bef');
      box(0, fy - 3, W, 53, '#08121bef');
      heading(lobby?'LOBBY':'MATCH',138);
      const inviteW = small ? 104 : 178,
        inviteX = W - pad - (displaySlot ? 96 : 48) - inviteW,
        nameW = Math.min(178, inviteX - pad - 142-(quickMic?48:0));
      if(quickMic)micButton(inviteX-48,0);
      if(lobby&&nameW>=48)identity(inviteX - nameW - 4-(quickMic?48:0), nameW, 'lobby-name');
      command(
        'invite',
        (small ? '' : 'Invite  ·  ') + S.room,
        'invite',
        inviteX,
        0,
        inviteW,
        () => adapter.actions.copyInvite(),
        { glass: true, aria: 'Copy invite for ' + S.room },
      );
      if(lobby)expandButton('lobby-fullscreen', W - pad - 96);
      if(lobby)command('Settings', '', 'settings', W - pad - 48, 0, 48, () => adapter.openSettings());
      const margin = small ? pad : inset,
        gap = small ? 8 : 14,
        totalW = W - margin*2,
        left = Math.floor(totalW * (grouped ? .42 : .46)),
        rightW = totalW-left-gap,
        panelX=margin+left+gap,
        cardW=grouped?(rightW-6)/2:rightW;
      const note=lobby&&(S.spawnProblem||S.lobbyStatus),
        avail=Math.min(300,Math.max(144,space-12)),
        baseY=top+Math.max(0,(space-avail)/2),
        cardH=Math.min(72,avail/3),
        cw=(left-4)/2,
        limited=['team','player'].includes(spec.scoreType);
      if(note) text(note,margin,fy-15,10,S.spawnProblem?T.red:accent,totalW);
      const options=(title,selected,items,apply)=>()=>{state.pending={
        kind:'lobby-choice',title,selected,items,apply};};
      function stepper(key,title,i,step,min,max,unit){
        const value=S.rules[key], x=margin+i%2*(cw+4), yy=baseY+Math.floor(i/2)*cardH;
        if(!S.host)return setup(key,title,value+unit,i,null);
        box(x,yy,cw,cardH-2,'#091824ee','#ffffff15');
        const side=48, center=x+cw/2;
        for(const d of [-1,1]){
          const v=value+step*d;
          b(key+(d<0?'-minus':'-plus'),d<0?'−':'+',d<0?x:x+cw-side,yy,side,()=>adapter.rule(key,v),
            {quiet:true,size:20,disabled:v<min||v>max,ariaLabel:(d<0?'Decrease ':'Increase ')+title+' · '+value+unit},cardH-2);
        }
        ctx.save();ctx.textAlign='center';
        ctx.fillStyle=muted;ctx.font='bold 10px sans-serif';ctx.textBaseline='top';ctx.fillText(title,center,yy+7,cw-28);
        ctx.fillStyle=T.text;ctx.font='bold 16px sans-serif';ctx.fillText(value+unit,center,yy+24,cw-60);
        ctx.restore();
      }
      const modeOptions=['tdm','ffa','infection','zombies','moon','sandbox'].map(id=>{const m=GAME_MODES[id];return [id,m.name,m.short];});
      const difficulty=['easy','normal','hard','elite'];
      const mapsEnabled=S.mode!=='moon';
      function setup(id,title,value,i,action){
        const x=margin+(i%2)*(cw+4),y=baseY+Math.floor(i/2)*cardH,w=cw;
        box(x,y,w,cardH-2,'#091824ee','#ffffff15');
        if(action)b(id,'',x,y,w,action,{quiet:true,size:0,ariaLabel:title+': '+value},cardH);
        text(title,x+8,y+6,10,muted,w-16);
        text(String(value).toUpperCase(),x+8,y+24,w<135?12:16,T.text,w-(action?23:16),'display',700);
        if(action)glyph('next',x+w-10,y+cardH-16,11,T.blue);
      }
      setup('tab-match','MODE',cw<170?spec.short:spec.name,0,S.host?options('Game mode',S.mode,modeOptions,v=>{if(v!==S.mode)lobby?adapter.mode(v):restart(GAME_MODES[v].name,{mode:v});}):null);
      setup('tab-map',mapsEnabled?'MAP':'FIXED MAP',S.mapName,1,S.host&&mapsEnabled?()=>go('map'):null);
      if(limited){
        stepper('scoreLimit','SCORE LIMIT',2,5,5,100,'');
        stepper('timeLimit','TIME LIMIT',3,1,2,30,'m');
      }else{
        setup('mode-rules','RULES',S.mode==='infection'?INFECTION.rounds+' rounds':spec.cooperative?'Co-op survival':'No limits',2,null);
        setup('mode-duration','FORMAT',S.mode==='infection'?'Survive / infect':spec.cooperative?'Waves':'Open play',3,null);
      }
      setup('difficulty','DIFFICULTY',cap(S.rules.difficulty),4,S.host&&!spec.cooperative?options('Bot difficulty',S.rules.difficulty,difficulty.map(v=>[v,cap(v)]),v=>adapter.rule('difficulty',v)):null);
      setup('minimap','MINIMAP',S.mode==='infection'?'Mode fixed':({standard:'Standard',all:'Always on',directional:'Directional'}[S.rules.minimap]||'Standard'),5,
        S.host&&S.mode!=='infection'?options('Minimap',S.rules.minimap||'standard',[['standard','Standard'],['all','Always on'],['directional','Directional']],v=>adapter.rule('minimap',v)):null);
      const quickBots=S.host&&!spec.cooperative&&(lobby||S.mode!=='infection'),
        showCount=!spec.cooperative,rosterHead=48,
        visible=Math.max(1,Math.floor((avail-rosterHead)/48)),height=avail,y=baseY,
        pitch=Math.min(56,(height-rosterHead)/visible),
        startW=small?114:162,startX=W-margin-startW;
      const actions=[];
      actions.push(['tab-cheats','Cheats '+(S.cheats?'ON':'OFF'),'gear',()=>adapter.toggleCheats(!S.cheats)]);

      if(lobby&&S.mode!=='infection')actions.push(['tab-loadout','Loadout','kit',()=>go('loadout')]);
      if(lobby&&S.lastResult)actions.push(['last-results','Results','players',openResults]);
      if(voice)actions.push(['voice',voice.state,'mic',openVoice]);
      if(S.host&&S.cheats)actions.push(['room-rules','Modifiers','gear',()=>go('cheats')]);
      const actionWidth=Math.min(182,(startX-margin-6)/5);
      actions.forEach(([id, label, key, act], i) => {
        const x = margin + actionWidth * i;
        if(id==='tab-cheats'){
          box(x,fy+5,actionWidth-3,38,S.cheats?'#512674':'#251b35','#9454c5');
          if(S.host)b(id,'',x,fy,actionWidth-2,act,{quiet:true,ariaLabel:label});
          text('CHEATS',x+6,fy+9,11,'#e2baff',actionWidth-12);
          text(S.cheats?'ON':'OFF',x+6,fy+26,11,'#fff',actionWidth-12);
          return;
        }
        if(id==='room-rules'){
          box(x,fy+5,actionWidth-3,38,'#342144','#8057a5');
          b(id,'',x,fy,actionWidth-2,act,{quiet:true,ariaLabel:'Room modifiers'});
          text('Modifiers',x+7,fy+17,12,'#e7caff',actionWidth-15);
          return;
        }
        if(id==='voice'){
          b(id,'',x,fy,actionWidth-2,act,{quiet:true,ariaLabel:'Room voice · '+voice.state});
          if(quickMic){
            text('Voice',x+7,fy+17,12,T.text,actionWidth-18);
            glyph('next',x+actionWidth-9,fy+24,10,blue);
            if(i)line(x,fy+13,x,fy+35);
            return;
          }
          micIcon(x+(actionWidth<72?actionWidth/2:17),fy+24,voice.state);
          if(actionWidth>=72)text(actionWidth<90?'Voice':voice.joined&&actionWidth>=111?'Voice · '+label:label,x+31,fy+17,12,voice.joined?accent:T.text,actionWidth-33);
        }else if (actionWidth < 176)
          b(id, label, x, fy, actionWidth - 2, act, { quiet: true, size: actionWidth < 86 ? 11 : 13 });
        else command(id, label, key, x, fy, actionWidth, act, { typeSize: 17 });
        if (i) line(x, fy + 13, x, fy + 35);
      });
      if (state.resultsReturnFocus) {
        state.resultsReturnFocus = false;
        if (S.inputMode !== 'touch') controls.get(screen.id + ':last-results')?.focus();
      }
      if(!lobby)command('done','Done','arrow',startX,fy,startW,back,{primary:true});
      else if (S.host)
        command('start', 'Start', 'arrow', startX, fy, startW, () => adapter.actions.startMatch(), {
          primary: true,
          disabled: !S.canStart,
        });
      else {
        text('Waiting for host', startX, fy + 10, 12, accent, startW);
        text('Setup may change', startX, fy + 27, 10, muted, startW);
      }
      teams.forEach((t, k) => {
        const x = panelX + k * (cardW + 6),
          w = cardW,
          tone = grouped ? (k ? '#ff9979' : '#82d6ff') : accent,
          name = grouped ? (k ? 'BRAVO' : 'ALPHA') : spec.cooperative ? 'OPERATORS' : 'PLAYERS';
        box(x, y, w, height, '#071019e8');
        box(x, y, w, 3, tone);
        const botTeam=grouped?t:'ffa',
          qty=Number(grouped?S.rules[t+'Bots']:S.rules.ffaBots)||0,
          max=grouped?MAX_BOTS_PER_TEAM:MAX_MATCH_BOTS,
          aiW=showCount?(quickBots?Math.min(122,Math.max(104,w*.72)):52):0;
        text(w-aiW<41?name[0]:name,x+6,y+16,w<170?12:small?15:19,tone,w-aiW-6,'display');
        if(quickBots){
          const side=48;
          for(const d of [-1,1])b('bots-'+botTeam+(d<0?'-minus':'-plus'),d<0?'−':'+',
            x+w-(d<0?aiW:side),y,side,()=>adapter.botCount(botTeam,qty+d),
            {quiet:true,size:18,disabled:qty+d<0||qty+d>max,ariaLabel:(d<0?'Remove ':'Add ')+name+' bot · '+qty});
          text(qty+' AI',x+w-aiW/2-12,y+18,11,tone,28);
        }else if(showCount)text(qty+' AI',x+w-aiW+5,y+17,13,tone,aiW-9);
        line(x+6,y+48,x+w-6,y+48,T.line);
        const col=w,people=rows[k], bots=S.roster.filter(p=>p.bot&&!p.zombie&&(!grouped||p.team===t));
        const list=people.concat(Array.from({length:showCount?qty:0},(_,i)=>bots[i]||{bot:true,name:'Bot '+(i+1)}));
        const key=S.mode+'-'+botTeam,maxScroll=Math.max(0,list.length-visible);
        const first=clamp(Math.round(state.rosterPages[key]||0),0,maxScroll);
        state.rosterPages[key]=first;
        if(maxScroll){
          const lane=visible*pitch;
          if(!state.pending)registerScroll({node:roots.get(screen.id),rect:physical(r(x,y+rosterHead,w,lane)),max:maxScroll*pitch*scale,maxX:0,
            get offset(){return (state.rosterPages[key]||0)*pitch*scale;},
            set offset(value){state.rosterPages[key]=clamp(value/(pitch*scale),0,maxScroll);revision++;}});
          box(x+w-3,y+rosterHead+first*lane/list.length,3,lane*visible/list.length,tone);
        }
        if(maxScroll&&S.inputMode==='controller'&&!state.pending){
          const items=[];
          list.forEach((p,i)=>{
            const target=p.self&&grouped?'team-'+(t==='blue'?'red':'blue'):p.self&&S.host&&S.cheats?'self-god':S.host&&!p.bot&&!p.self&&(!p.owner||S.cheats)?'player-'+p.id:'';
            if(target)items.push({i,target});
          });
          rosterFocus.push({items,key,first,visible,maxScroll,botTeam});
        }
        list.slice(first,first+visible).forEach((p,i)=>{
          const px=x,py=y+rosterHead+i*pitch;
          if(p.bot){
            line(x+6,py,x+w-6,py,T.line);
            box(x+8,py+pitch/2-10,26,20,'#263745');
            text('AI',x+14,py+pitch/2-5,11,tone,18);
            text(p.name,x+41,py+pitch/2-7,13,muted,w-48);
            return;
          }
          const role = p.owner ? 'HOST' : p.admin ? 'ADMIN' : p.self ? 'YOU' : '', switchable=grouped&&p.self&&(lobby||S.canSwitchTeam), kickable=S.host;
          if (p.self) box(px, py, col, pitch, '#caff4514');
          line(px + 8, py, px + col - 8, py, '#ffffff20');
          const vs=voice?.participant(p.id,p.self);
          if(p.self&&S.host&&col<185){}
          else if(vs)micIcon(px+16,py+pitch/2-(p.self&&S.host?7:0),vs);
          else glyph('user', px + 16, py + pitch / 2-(p.self&&S.host?7:0), 14, tone);
          text(
            p.name,
            px + (p.self&&S.host&&col<185?4:30),
            py + pitch / 2 - (p.self&&S.host?15:7),
            13,
            p.self ? accent : T.text,
            p.self&&S.host?col-(switchable?48:0)-Math.min(74,Math.max(48,(col-(switchable?48:0))*.39))-(col<185?8:32):Math.max(12,col - (switchable?(col>=190?122:78):kickable?(col>=190?108:72):role?79:36)),
          );
          if(switchable){
            const dest=t==='blue'?'red':'blue';
            b('team-'+dest,'',px+col-48,py,48,()=>lobby?adapter.team(dest):adapter.actions.switchTeam(),
              {quiet:true,ariaLabel:'Switch to '+(dest==='blue'?'Alpha':'Bravo')},pitch);
            glyph('swap',px+col-24,py+pitch/2,17,tone);
            if(col>=190&&!S.host)text(role,px+col-103,py+pitch/2-5,10,muted,37);
          }
          if(S.host&&p.self&&S.cheats){
            const width=col-(switchable?48:0),tw=Math.min(74,Math.max(48,width*.39)),tx=px+width-tw;
            const god=b('self-god','',tx,py,tw,()=>adapter.playerFlag(p,'godMode',!p.godMode),
              {quiet:true,ariaLabel:'God mode for you · '+(p.godMode?'On':'Off')},pitch);
            god.setAttribute('role','switch');god.setAttribute('aria-checked',String(!!p.godMode));
            const mid=tx+tw/2;
            box(tx+1,py+2,tw-2,pitch-4,'#10233399',T.line);
            text('GOD',mid-11,py+pitch/2-17,10,p.godMode?'#efcbff':'#cd95ff',30);
            box(mid-15,py+pitch/2+1,30,14,p.godMode?'#578438':'#445466');
            dot(mid+(p.godMode?8:-8),py+pitch/2+8,5,p.godMode?accent:T.text);
            text(role,px+5,py+pitch/2+5,10,muted,width-tw-6);
           }else if(S.host&&!p.self&&(!p.owner||S.cheats)){
            b('player-'+p.id,'',px,py,col-(switchable?48:0),()=>{
              const f=adapter.playerDraft(p);
              const items=S.cheats?[['godMode', 'God mode · '+(f.godMode?'On':'Off'),()=>adapter.playerFlag(p,'godMode',!f.godMode)]]:[];
              if(!p.self&&!p.owner){
                items.push(['admin',f.admin?'Revoke admin':'Grant admin',()=>adapter.playerFlag(p,'admin',!f.admin)]);
                if(S.owner)items.push(['kick','Kick',()=>adapter.kickPlayer(p)]);
              }
              state.pending={kind:'lobby-choice',title:p.name,items,apply:id=>items.find(v=>v[0]===id)?.[2]()};
            },{quiet:true,ariaLabel:'Manage '+p.name},pitch);
            if(!switchable)text(role||'•••',px+col-43,py+pitch/2-5,10,muted,40);
            else glyph('next',px+col-57,py+pitch/2,10,T.blue);
          }else if(!switchable)text(role,px+col-44,py+pitch/2-5,10,muted,43);

        });
      });
    }
    function armScreen() {
      const slot = state.edit,
        classes = slot === 'classes',
        gear = slot === 'tactical' || slot === 'lethal' || slot === 'melee';
      const sections = kitTabs().map((id) => [id, id === 'secondary' && small ? 'Sidearm' : cap(id)]);
      const bg = ctx.createRadialGradient(W * 0.34, H * 0.52, 1, W * 0.34, H * 0.52, W * 0.52);
      bg.addColorStop(0, '#53626a');
      bg.addColorStop(0.5, '#24313a');
      bg.addColorStop(1, '#0b1219');
      box(0, 0, W, H, bg);
      for (let i = 0; i < W * 0.74; i += 35) line(i, 48, i, H, '#ffffff08');
      for (let i = 48; i < H; i += 35) line(0, i, W * 0.74, i, '#ffffff08');
      box(0, 0, W, 48, '#0b1319ce');
      line(0, 48, W, 48);
      command('back', '', 'back', 0, 0, 48, back);
      if (classes) {
        text('LOADOUT',60,17,17,T.text,W-330,'display');
        if(S.host&&S.cheats&&S.inLobby){
          const x=W-pad-298;
          box(x,5,140,38,'#392453','#ad75db');
          b('room-items','',x,0,140,()=>{go('cheats','Weapons');state.returnKit=true;},{quiet:true,ariaLabel:'Room item overrides'});
          text('ROOM OVERRIDES',x+10,17,12,'#e7caff',120);
        }
        if (!S.inMatch && (!S.inLobby || S.mode!=='infection'))
          command('edit-streaks','Killstreaks','arrow',W-pad-154,0,154,()=>editSection('streaks'),{glass:true,typeSize:15});
      } else if(slot==='streaks'){
        text('KILLSTREAKS',60,17,17,T.text,W-80,'display');
      } else {
        // Back is the parent; bumper navigation only traverses sibling sections.
        const labelW=Math.min(116,W*.17);
        text(String(S.className||'CLASS'),53,18,small?12:14,T.text,labelW-7,'display',700);
        tabs(sections,slot,48+labelW,0,W-48-labelW,editSection,'edit-');
      }
      const end=H-6, space=end-top;
      if (classes) {
        const cards=S.classes.length<10?[...S.classes,{id:'add'}]:S.classes;
        const cols=3,rows=2,cw=(full+6)/cols,gridY=top+26,rh=Math.min(135,(end-gridY+6)/rows);
        const offset=pages('kits',cards.length,6,W-pad-144,0+48);
        const delta=cards.length>6?24:0;
        text('EDIT CLASSES',pad+5,top+4,13,muted,full-156,'display');
        cards.slice(offset,offset+6).forEach((item,i)=>{
          const x=pad+(i%cols)*cw,y=gridY+delta+Math.floor(i/cols)*(rh-delta/2),w=cw-6,h=rh-6-delta/2,
            mainW=w-48, nameSize=small?13:15;
          if(item.id==='add'){
            b('add-class','+   Add class',x,y,w,()=>{adapter.manageClass('add');offsets.set('kits',Math.floor((S.classes.length+1)/6));},{size:14},h);
            return;
          }
          const current=item.id===(S.startingClass||S.currentClass);
          box(x,y,w,h,current?'#293b3388':'#16293564',current?accent:'#ffffff20');
          if(current)box(x,y,3,h,accent);
          const card=b('class-'+item.id,'',x,y,w,()=>editClass(item.id),{quiet:true,ariaLabel:'Edit '+item.name},h);
          // Management and editing have separate controller anchors.
          // Give controller navigation an independent main-card focus anchor.
          mark(card,physical(r(x,y+Math.min(48,h/2),w,Math.max(1,h-Math.min(48,h/2)))));
          text(item.name,x+8,y+12,nameSize,T.text,mainW-16,'display',700);
          ctx.font=`700 ${Math.max(nameSize,10/scale)}px "Breach Display", "Arial Narrow", sans-serif`;
          const penX=x+w-48;
          const primary=WEAPON_SPECS[item.primaryWeapon]?.short||item.primaryWeapon,
            secondary=WEAPON_SPECS[item.secondaryWeapon]?.short||item.secondaryWeapon;
          text(primary+' / '+secondary,x+8,y+32,11,muted,w-16);
          text(MELEE_SPECS[normalizeMelee(item.melee)].short,x+8,y+46,10,muted,w-16);
          if(h>=73){
            const artH=h-59;
            for(const [j,part] of ['primary','secondary'].entries())
              img('weapon-'+item[part+'Weapon']+'.png',x+6+j*w*.53,y+56,w*(j?.47:.53)-12,artH,false);
          }
          b('rename-'+item.id,'',penX,y,48,()=>{
            const items=[['rename','Rename']];
            if(!current)items.push(['select','Start with this class']);
            if(S.classes.length<10)items.push(['duplicate','Duplicate']);
            if(S.classes.length>1)items.push(['delete','Delete']);
            state.pending={personal:true,kind:'lobby-choice',title:item.name,items,apply:action=>{
              if(action==='rename')return adapter.rename(item.id);
              if(action==='delete'){state.pending={title:'Delete '+item.name+'?',detail:'This class will be removed from your loadouts.',label:'Delete',run:()=>adapter.manageClass(action,item.id)};return;}
              adapter.manageClass(action,item.id);
              if(action==='duplicate')offsets.set('kits',Math.floor(S.classes.length/6));
            }};
          },{quiet:true,ariaLabel:'Manage '+item.name},48);
          text('•••',penX+12,y+12,13,blue,30);
        });
      } else if (slot === 'streaks') {
        const key=S.streaks.join(',');
        if(S.streakLocked||state.streakDraft?.key!==key)state.streakDraft=null;
        const equipped=state.streakDraft?.items??S.streaks,selected=KILLSTREAK_SPECS[equipped[0]||S.streaks[0]];
        const focusId=S.inputMode==='controller'?String(ui.activeElement?.dataset?.integratedControl||''):'';
        const focused=focusId.startsWith('streak-')?focusId.slice(7):S.inputMode==='keyboard-mouse'?KILLSTREAK_ORDER.find(id=>controls.get(screen.id+':streak-'+id)?.dataset.hover==='true'):null;
        const detail=KILLSTREAK_SPECS[focused]||selected;
        const compact=space<285,header=24;
        const catalogY=top+header,detailH=compact?39:62,detailY=end-detailH-2;
        const cols=Math.ceil(KILLSTREAK_ORDER.length/2),cardGap=5,cardW=(full-(cols-1)*cardGap)/cols;
        const cardH=Math.min(132,(detailY-catalogY-cardGap-4)/2);
        text(S.streakLocked?'KILLSTREAKS LOCKED':equipped.length+' / 3   ·   '+(state.streakDraft?'SELECT THREE TO SAVE':'DESELECT TO CHANGE'),pad+4,top+3,12,state.streakDraft?blue:muted,full);
        KILLSTREAK_ORDER.forEach((id,i)=>{
          const spec=KILLSTREAK_SPECS[id],owned=equipped.includes(id),active=focused===id,x=pad+(i%cols)*(cardW+cardGap),y=catalogY+Math.floor(i/cols)*(cardH+cardGap);
          box(x,y,cardW,cardH,owned?'#193522d0':'#101e27bc',active?blue:owned?'#92bd5577':'#32434c');
          b('streak-'+id,'',x,y,cardW,()=>{
            if(S.streakLocked||(!owned&&equipped.length===3))return;
            const items=owned?equipped.filter(v=>v!==id):[...equipped,id];
            if(items.length<3)state.streakDraft={key,items};
            else if(adapter.saveStreaks(items))state.streakDraft=null;
          },{quiet:true,active:owned,disabled:S.streakLocked,ariaLabel:spec.name+', '+spec.kills+' kills'+(owned?', selected':', unselected')},cardH);
          if(cardH>=76){
            thumb('streak',id,{},x+6,y+4,cardW-12,cardH-37);
            text(spec.short,x+7,y+cardH-31,small?13:15,owned?accent:T.text,cardW-14,'display',700);
            text(spec.kills+' KILLS',x+7,y+cardH-16,10,muted,cardW-14);
            if(owned)glyph('check',x+cardW-12,y+12,15,accent);
          }else{
            thumb('streak',id,{},x+3,y+5,Math.min(45,cardW*.36),cardH-10);
            const tx=x+Math.min(48,cardW*.39);
            text(spec.short,tx,y+8,12,owned?accent:T.text,x+cardW-tx-5,'display',700);
            text(spec.kills+' KILLS',tx,y+25,10,muted,x+cardW-tx-5);
            if(owned)glyph('check',x+cardW-10,y+cardH-10,13,accent);
          }
        });
        box(pad,detailY,full,detailH,'#0b151ddc','#32434c');
        const infoW=compact?Math.min(145,full*.30):Math.min(220,full*.29);
        text(detail.name,pad+10,detailY+7,small?13:15,T.text,infoW-12,'display',700);
        text(detail.kills+' KILLS'+(equipped.includes(detail.id)?'  ·  EQUIPPED':''),pad+10,detailY+23,10,equipped.includes(detail.id)?accent:blue,infoW-12);
        wrap(detail.description,pad+infoW+8,detailY+7,full-infoW-18,compact?10:12,muted,compact?2:3);
      } else {
        const kind = slot==='melee'?'melee':gear?'equipment':'weapon',
          id = slot==='melee'?normalizeMelee(S.loadout.melee):S.loadout[gear ? slot : slot + 'Weapon'],
          a = gear ? {} : S.loadout[slot + 'Attachments'] || {};
        const ids = slot==='melee'?MELEE_ORDER:gear
          ? slot === 'tactical'
            ? TACTICAL_EQUIPMENT
            : LETHAL_EQUIPMENT
          : slot === 'primary'
            ? PRIMARY_WEAPONS
            : SECONDARY_WEAPONS;
        const parts = gear
          ? []
          : ATTACHMENT_SLOTS.filter(
              (k) => attachmentOptionsForWeapon(id, k).length,
            );
        const part = parts.includes(state.drawer) ? state.drawer : '',
          idx = ids.indexOf(id),
          name = (slot==='melee'?MELEE_SPECS:gear ? EQUIPMENT_SPECS : WEAPON_SPECS)[id].name;
        const statsW = gear ? 0 : Math.max(151, full * 0.255),
          sw = full - statsW - (gear ? 0 : 14),
          sx = pad + full - statsW;
        const select = (dir) => {
          const k = ids[(idx + dir + ids.length) % ids.length];
          adapter.equip(
            gear
              ? { [slot]: k }
              : { [slot + 'Weapon']: k, [slot + 'Attachments']: adapter.weaponAttachments(k, slot) },
          );
          state.drawer = '';
          state.inspect = false;
          preview.reset(kind);
          revision++;
        };
        const inspect = () => {
          state.inspect = !state.inspect;
          state.drawer = '';
          preview.reset(kind);
        };
        if (!gear) {
          const stats = adapter.statRows(id, a, part);
          state.statRows = stats;
          const pitch = (space - 12) / 8;
          stats.forEach((s, i) => {
            const yy = top + 4 + i * pitch,
              ty = yy + pitch * 0.43,
              by = yy + pitch - 5,
              c = s.changed ? (s.better ? accent : T.red) : T.text;
            const fs = small ? 12 : 15;
            ctx.font = '700 ' + fs + 'px Inter, Arial, sans-serif';
            const valueW = Math.ceil(ctx.measureText(s.display).width) + 3;
            text(s.label, sx, ty - (small ? 5 : 6), small ? 10 : 12, muted, statsW - valueW - 4);
            text(s.display, sx + statsW - valueW, ty - fs / 2, fs, c, valueW, 'sans', 700);
            box(sx, by, statsW, 3, '#ffffff22');
            if (!s.unavailable) {
              box(sx, by, statsW * s.solid, 3, '#ccdadc');
              if (s.changed) box(sx + statsW * s.changeStart, by, statsW * s.changeWidth, 3, c);
            }
          });
        }
        if (part) {
          const choices = [...(part==='foot'?[]:[{ id: '', name: stockLabel(id, part) }]), ...attachmentOptionsForWeapon(id, part)];
          const count = Math.max(2, Math.floor(sw / 135)) * Math.max(1, Math.floor((space - 55) / 66));
          const start = pages('part-' + id + part, choices.length, count, pad + sw - 144, top);
          command('close-part', cap(part), 'back', pad, top, sw - 148, () => (state.drawer = ''));
          const visible = choices.slice(start, start + count),
            maxCols = Math.max(2, Math.floor(sw / 135)),
            cols = Math.min(maxCols, choices.length),
            cw = sw / cols,
            rh = (space - 53) / Math.min(Math.ceil(choices.length / cols), Math.ceil(count / cols));
          visible.forEach((item, i) => {
            const x = pad + (i % cols) * cw,
              y = top + 52 + Math.floor(i / cols) * rh,
              k = item.id,
              atts = { ...a, [part]: k },
              on = (a[part] || '') === k;
            b(
              'option-' + slot + '-' + (k || 'default'),
              '',
              x,
              y,
              cw - 4,
              () => {
                adapter.equip({ [slot + 'Attachments']: part==='foot'&&on?{...atts,foot:''}:atts });
                state.drawer = '';
              },
              { active: on, ariaLabel: item.description ? item.name + ', ' + item.description : item.name },
              rh - 4,
            );
            if (part === 'display') {
              const showNote = !!item.description && rh >= 100;
              drawReticleDisplay(ctx, x + (cw - 4) / 2,
                y + Math.max(16, (rh - (showNote ? 49 : 29)) / 2),
                Math.min(13, Math.max(5, (rh-29)/4)), item.display);
              if (showNote) wrap(item.description, x + 7, y + rh - 47, cw - 17, 10, muted, 1);
            } else if (item.description) {
              if(rh>=90) {
                thumb('part',id,atts,x+6,y+4,cw-16,rh-65,part);
                wrap(item.description,x+7,y+rh-52,cw-17,small?10:11,muted,2);
              } else {
                // A compact attachment tile is a readable gameplay choice,
                // not an image so tiny that it crowds the tradeoffs.
                wrap(item.description,x+7,y+6,cw-17,small?10:11,muted,Math.max(1,Math.min(2,Math.floor((rh-29)/14))));
              }
            } else if (k || !['muzzle', 'underbarrel'].includes(part))
              thumb('part', id, atts, x + 6, y + 4, cw - 16, rh - 33, part);
            else line(x + cw * 0.4, y + rh * 0.36, x + cw * 0.6, y + rh * 0.36, muted, 2);
            text(item.name, x + 7, y + rh - 24, small ? 11 : 13, on ? accent : T.text, cw - 17);
          });
          return;
        }
        const titleSize = small ? 24 : 33;
        const displayAvailable = parts.includes('display') && !state.inspect;
        const titleRight = state.inspect ? 165 : displayAvailable ? 154 : 68;
        text(name, pad + 9, top + (48-titleSize)/2, titleSize, T.text, sw - titleRight, 'display', 700);
        if (state.inspect) previewTools(kind, pad + sw - 152, top, 152);
        else command('inspect', '', 'search', pad + sw - 48, top, 48, inspect);
        if (displayAvailable)
          b('part-display', 'HUD', pad + sw - 104, top, 52, () => (state.drawer = 'display'), { active: !!a.display, ariaLabel: 'HUD display' });
        const px = pad + 48,
          py = top + 48,
          pw = sw - 96,
          ph = space - 96;
        const anchors = hero(kind, id, a, px, py, pw, ph, { controls: false });
        const model = controls.get(screen.id + ':hero');
        model._slide = state.inspect ? null : select;
        model._toggle = inspect;
        model._action = inspect;
        if (state.inspect) {
          b('finish-inspect', 'Finish inspection', pad + sw / 2 - 86, end - 48, 172, inspect, {
            active: true,
          });
          return;
        }
        if (gear && (slot==='melee'?MELEE_SPECS[id]:EQUIPMENT_SPECS[id])?.description)
          wrap((slot==='melee'?MELEE_SPECS[id]:EQUIPMENT_SPECS[id]).description, pad + 10, end - 89, sw - 20, small ? 11 : 13, muted, 2);
        const mid = py + (ph - 48) / 2;
        for (const d of [-1, 1])
          command(
            d === 1 ? 'next-item' : 'prev-item',
            '',
            d === 1 ? 'next' : 'prev',
            d === 1 ? pad + sw - 48 : pad,
            mid,
            48,
            () => select(d),
          );
        const overflow=ids.length>Math.max(2,Math.floor(sw/78)),sideGap=overflow?48:0;
        const maxTabs=Math.min(ids.length,Math.max(1,Math.floor((sw-sideGap*2)/78)));
        if(overflow)for(const dir of [-1,1])
          b(dir<0?'rail-prev':'rail-next',dir<0?'‹':'›',dir<0?pad:pad+sw-48,end-48,48,()=>select(dir),{size:22});
        const specs = slot==='melee'?MELEE_SPECS:gear ? EQUIPMENT_SPECS : WEAPON_SPECS;
        selectionRail('arm-tabs-' + slot + '-' + maxTabs, ids.map(id => ({id})), id,
          pad+sideGap, end - 48, sw-sideGap*2, 48, ({id:k}, x, y, w, h) => {
            const selected = k === id;
            const n = b('item-' + k, specs[k].short || specs[k].name, x, y, w,
              () => { if (!selected) select(ids.indexOf(k) - idx); },
              { size: small ? 11 : 13, active: selected, quiet: !selected, tab: true, ariaLabel: specs[k].name }, h);
            if (selected) box(x + 3, y + h - 3, w - 6, 3, accent);
            return n;
          }, maxTabs, { gap: 0, showProgress: true });
        // Snap projected anchors apart only where touch targets would collide.
        const fallback = {
          foot: [0.50,0.48],
          stock: [0.12, 0.57],
          optic: [0.43, 0.23],
          magazine: [0.46, 0.77],
          underbarrel: [0.62, 0.6],
          barrel: [0.7, 0.34],
          muzzle: [0.91, 0.35],
        };
        const cols = Math.floor(pw / 49),
          rows = Math.floor(ph / 49);
        const grid = Array.from({ length: cols * rows }, (_, i) => ({
          x: px + pw / 2 + ((i % cols) - (cols - 1) / 2) * 49,
          y: py + ph / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * 49,
        }));
        function project(snap) {
          const pins = [];
          for (const part of parts.filter((slot) => slot !== 'display')) {
            const [u, v] = fallback[part],
              point = anchors[part] || { x: px + pw * u, y: py + ph * v };
            const candidates = snap
              ? grid
              : [
                  { x: clamp(point.x, px + 24, px + pw - 24), y: clamp(point.y, py + 24, py + ph - 24) },
                  ...grid,
                ];
            let closest;
            for (const { x, y } of candidates) {
              if (pins.some((p) => Math.abs(x - p.x) < 48 && Math.abs(y - p.y) < 48)) continue;
              const d = Math.hypot(x - point.x, y - point.y);
              if (!closest || closest.d > d) closest = { part, x, y, d, point };
              if (!d) break;
            }
            if (!closest) return null;
            pins.push(closest);
          }
          return pins;
        }
        // At the minimum viewport the fallback grid still provides eight slots.
        for (const pin of project(false) || project(true)) {
          const { part, point } = pin;
          if (pin.d > 13) line(point.x, point.y, pin.x, pin.y, '#ffffff94');
          const n = b('part-' + part, '', pin.x - 24, pin.y - 24, 48, () => (state.drawer = part), {
            size: 0,
            quiet: true,
            ariaLabel: cap(part),
          });
          n._slide = select;
          if (!n._swipeBound) {
            let origin;
            n.addEventListener('pointerdown', (e) => (origin = [e.clientX, e.clientY]));
            n.addEventListener('pointercancel', () => (origin = null));
            n.addEventListener('pointerup', (e) => {
              if (!origin) return;
              const dx = e.clientX - origin[0],
                dy = e.clientY - origin[1];
              origin = null;
              if (Math.abs(dx) > Math.max(30, Math.abs(dy) * 1.3)) {
                e.preventDefault();
                n._slide(dx < 0 ? 1 : -1);
              }
            });
            n._swipeBound = true;
          }
          const color = a[part] ? accent : T.text;
          ctx.beginPath();
          ctx.arc(pin.x, pin.y, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#0a121bea';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          if (a[part]) glyph('check', pin.x, pin.y, 16, accent);
          else {
            line(pin.x - 5, pin.y, pin.x + 5, pin.y, color, 1.6);
            line(pin.x, pin.y - 5, pin.x, pin.y + 5, color, 1.6);
          }
        }
      }
    }

    if (settingsScreen && state.hud) return editHud();
    if (!pauseScreen) box(0, 0, vp.width, vp.height, T.bg);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    mark(roots.get(screen.id), physical(r(0, 0, W, H)));
    // A short fade on view changes. Hit regions and focus are ready immediately.
    const viewKey =
      screen.id +
      ':' +
      page +
      ':' +
      state.hostSection +
      ':' +
      state.settings +
      ':' +
      state.edit +
      ':' +
      state.device +
      ':' +
      (state.pending?.kind || state.pending?.title || state.browse);
    const now = performance.now();
    if (state.visibleView !== viewKey) {
      state.visibleView = viewKey;
      state.revealAt = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : now;
    }
    const reveal = clamp((now - state.revealAt) / 145, 0, 1);
    if (reveal < 1 && !pauseScreen) ctx.globalAlpha = 1 - 0.28 * (1 - reveal) ** 2;
    if (state.pending) {
      const pending = state.pending;
      // Preserve the actual lobby behind a small modal; suppress all of its
      // hit targets while the overlay is active. No separate menu page.
      if (!liveRoster && page==='players' && ['voice','lobby-choice'].includes(pending.kind)) {
        const realHit=hit, realMark=mark;
        hit=()=>{};mark=()=>{};
        try { staging(); } finally { hit=realHit;mark=realMark; }
        for(const [key,n] of controls)if(key.startsWith(screen.id+':'))n.hidden=true;
        box(0,0,W,H,'#03080da6');
      } else backdrop();
      function dialogSurface(x,y,w,h){
        box(x+3,y+5,w,h,'#00000055');
        box(x,y,w,h,'#101d28','#536c7c');
        box(x,y,4,42,accent);
        line(x+12,y+43,x+w-12,y+43,'#ffffff26');
      }
      function dialog(kind,count=0,detailLines=2) {
        const d=menuDialogLayout(W,H,{kind,count,detailLines}),{x,y,w,h}=d;
        dialogSurface(x,y,w,h);
        text((pending.title||'Restore defaults').toUpperCase(),x+12,y+15,18,T.text,w-24,'display');
        return d;
      }
      // Shared footer: Cancel always on the left, the explicit action on the
      // right. Inline choices commit directly.
      function dialogFooter(d, cancelId, actionId, label, action, opts={}) {
        const {x,y,w,h,pad}=d, bw=(w-pad*2-8)/2, fy=y+h-52;
        const cancel=b(cancelId,'Cancel',x+pad,fy,bw,back,{quiet:true});
        cancel.dataset.dialogFooter='left';
        registerDialog(physical(r(x,y,w,h)),cancel,back);
        if(action){
          const confirm=b(actionId,label,x+pad+bw+8,fy,bw,action,{primary:!opts.danger,...opts});
          confirm.dataset.dialogFooter='right';
        }
      }
      if(pending.kind==='voice'){
        const list=voice.members,joined=voice.joined,n=list.length;
        const w=Math.min(joined?534:438,W-24),h=joined?Math.min(H-8,122+48*Math.max(1,Math.ceil(n/2))):voice.error?186:157;
        const x=(W-w)/2,y=(H-h)/2,left=x+12,width=w-24;
        dialogSurface(x,y,w,h);
        micIcon(left+10,y+25,voice.state);
        text('ROOM VOICE',left+30,y+14,21,T.text,150,'display');
        const close=b('voice-close','Back',x+w-84,y,80,back,{quiet:true},42);
        registerDialog(physical(r(x,y,w,h)),close,back);
        text(joined?voice.state.toUpperCase()+'   /   '+(1+n)+' IN VOICE':'OPEN MIC   /   ALL TEAMS',left+166,y+18,11,joined?accent:muted,width-240);
        const count=joined?3:lobby?2:1,cw=(width+6)/count;
        const label=voice.pending?'Cancel':!joined?'Join voice':voice.deaf?'Mic off':voice.state==='Muted'?'Unmute mic':'Mute mic';
        b('voice-mic',label,left,y+50,cw-6,voice.toggle,{primary:!joined,disabled:voice.deaf||voice.testing||voice.state==='Reconnecting'});
        if(!joined){
          if(lobby)b('voice-test',voice.testing?'Stop test':'Test mic',left+cw,y+50,cw-6,voice.test,{disabled:voice.pending});
          const lines=voice.error?voice.error.split('\n'):voice.pending?['Allow microphone access to continue.']:
            ['Joining opens your mic to the room and may expose your IP.',lobby?'Mic test   /   Private 3s playback · no network test':'Press U during play to toggle your mic.'];
          lines.forEach((v,i)=>text(v,left+4,y+111+i*21,13,i===0&&voice.error?accent:muted,width-8));
        }else{
          b('voice-deaf',voice.blocked&&!voice.deaf?'Enable sound':voice.deaf?'Restore audio':'Deafen',left+cw,y+50,cw-6,voice.blocked&&!voice.deaf?voice.retryPlayback:voice.deafen);
          b('voice-leave','Leave voice',left+2*cw,y+50,cw-6,()=>voice.leave(),{danger:true});
          const rows=Math.max(1,Math.floor((h-108)/48)),cols=Math.max(1,Math.ceil(n/rows)),step=(width+5)/cols;
          if(!n)text(voice.session?'Waiting for others to join voice':'Reconnecting · mic paused',left,y+125,14,muted,width);
          list.forEach((p,i)=>{
            const px=left+i%cols*step,py=y+106+Math.floor(i/cols)*48,vs=voice.participant(p.id);
            b('voice-peer-'+p.id,'',px,py,step-5,()=>voice.silence(p.id),{quiet:true,ariaLabel:(vs==='Muted'?'Unmute ':'Mute ')+p.name});
            line(px,py,px+step-6,py,'#ffffff23');micIcon(px+15,py+24,vs);
            text(p.name,px+31,py+8,13,T.text,step-39);
            text(vs==='Muted'?'UNMUTE':vs==='Failed'?'LINK FAILED · REJOIN':vs.toUpperCase()+'  /  MUTE',px+31,py+26,10,vs==='Speaking'?accent:muted,step-39);
          });
        }
      }else if (pending.kind === 'scope') {
        const d=dialog('scope',pending.items.length),{x,y,w,pad,header,row,gap}=d;
        pending.items.forEach(([scope,label,detail,run], i) => {
          const yy=y+header+i*(row+gap);
          b(i?'reset-'+scope:'reset-current','',x+pad,yy,w-pad*2,()=>{
            state.pending=null;run();
          },{ariaLabel:'Reset '+label},row);
          text(cap(label),x+pad+10,yy+9,15,i?T.red:T.text,w-64);
          text(i===0?'Only this selection':scope==='All'?'All applicable settings':'Every weapon in this room',
            x+pad+10,yy+28,11,muted,w-64);
          glyph('next',x+w-32,yy+27,15,T.blue);
        });
        dialogFooter(d,'cancel-reset');
      } else if (pending.kind === 'lobby-choice') {
        const d=dialog('choice',pending.items.length),{x,y,w,pad,header,row,gap,cols}=d;
        const cw=(w-pad*2-(cols-1)*gap)/cols;
        pending.items.forEach(([v,label],i)=>{
          const xx=x+pad+(i%cols)*(cw+gap),yy=y+header+Math.floor(i/cols)*(row+gap);
          b('choice-'+v,label,xx,yy,cw,()=>{
            state.pending=null;pending.apply(v);
          },{active:v===pending.selected,size:13,ariaLabel:label},row);
        });
        dialogFooter(d,'choice-close');
      } else if (pending.kind === 'weapons') {
        command('back', '', 'back', pad, 0, 48, back);
        const group = pending.group || (SECONDARY_WEAPONS.includes(state.weapon) ? 'secondary' : 'primary');
        tabs([['primary','Primary'],['secondary','Secondary']],group,pad+56,0,full-56,
          (id)=>{pending.group=id;offsets.set('host-weapons-'+id,0);},'host-weapons-');
        const ids=group==='primary'?PRIMARY_WEAPONS:SECONDARY_WEAPONS;
        const cols=Math.max(2,Math.floor(full/110)), gap=6,
          rows=Math.max(1,Math.floor(space/60)), count=cols*rows,
          w=(full-gap*(cols-1))/cols,h=Math.min(92,space/rows-gap),
          start=pages('host-weapons-'+group,ids.length,count,W-pad-144,fy);
        ids.slice(start,start+count).forEach((id,i)=>{
          const x=pad+(i%cols)*(w+gap),yy=top+Math.floor(i/cols)*(h+gap),
            spec=WEAPON_SPECS[id],on=id===state.weapon;
          b('host-weapon-'+id,'',x,yy,w,()=>{state.weapon=id;state.pending=null;},
            {active:on,ariaLabel:spec.name},h);
          img('weapon-'+id+'.png',x+6,yy+3,w-12,h-26,false);
          text(spec.short,x+6,yy+h-21,w<95?10:12,on?accent:T.text,w-12);
        });
      } else {
        const d=dialog('confirm',0,3),{x,y,w,pad}=d;
        wrap(pending.detail,x+pad,y+48,w-2*pad,14,muted,3);
        dialogFooter(d,'confirm-stay',pending.id || 'confirm-reset',pending.label || 'Reset',()=>{
          state.pending=null;pending.run();
        },{danger:pending.label!=='Grant'});
      }
      ctx.restore();
      return true;
    }
    if (homeScreen || pauseScreen || arm || (!liveRoster && page === 'players')) {
      if (homeScreen) {
        if (state.browse) roomList();
        else landing();
      } else if (pauseScreen) matchPause();
      else if (arm) armScreen();
      else staging();
      ctx.restore();
      return true;
    }
    backdrop();
    box(0, 0, W, 49, '#07121ac9');
    line(0, 49, W, 49);
    box(0, fy - 2, W, 52, '#060f17ba');
    line(0, fy - 2, W, fy - 2);
    const actionW = small ? 104 : 146,
      free = settingsScreen && state.settings === 'Benchmark' ? full - actionW - 6 : full;
    if (S.host && page==='map'){
      heading('SELECT MAP',200);
    } else if(S.host && hostOptions){
      const titleW=small?112:176;
      command('back','','back',pad,0,48,back);
      text('CHEATS',pad+51,small?15:7,small?14:17,'#d49bff',titleW-53,'display');
      if(!small)text('Live for everyone',pad+51,28,11,T.blue,121);
      tabs(hostTabs(),state.hostSection,pad+titleW,0,full-titleW,openHost,'section-');
    } else if (settingsScreen) {
      const titleW = small ? 48 : 156;
      if (small) command('back', '', 'back', pad, 0, 48, back);
      else heading('SETTINGS', titleW);
      tabs(
        ['Controls','Audio','Display','Support'].map(v=>[v,v]),
        ['Benchmark','Diagnostics'].includes(state.settings)?'Support':state.settings,
        pad + titleW,
        0,
        full - titleW,
        (v) => (state.settings = v),
        'section-',
      );
    } else if (liveRoster) {
      heading('PLAYERS', 200);
      text(S.mapName + '   /   ' + S.room, pad + 204, 18, 12, muted, full - 204);
    }
    if (page === 'players') {
      const spec = gameModeSpec(S.mode),
        infection = S.mode === 'infection',
        grouped = spec.teamBased && !spec.cooperative;
      const teams = grouped ? ['blue', 'red'] : ['all'];
      const lists = teams.map((t) => S.roster.filter((p) => !grouped || p.team === t));
      const cw = (full - 6) / 2,
        capacity = Math.max(1, Math.floor((space - 52) / 24)),
        pitch = (space - 52) / capacity;
      const total = grouped ? Math.max(...lists.map((v) => v.length)) : lists[0].length,
        count = capacity * (grouped ? 1 : 2);
      const pager = total > count ? 148 : 0;
      const start = pages('live-roster', total, count, pad + free - 144, fy);
      teams.forEach((t, k) => {
        const rows = lists[k],
          x = pad + k * (cw + 6),
          wide = grouped ? cw : full,
          name = grouped
            ? infection
              ? t === 'blue'
                ? 'Survivors'
                : 'Infected'
              : t === 'blue'
                ? 'Alpha'
                : 'Bravo'
            : spec.cooperative
              ? 'Operators'
              : 'Players';
        const tw = wide - 44;
        const tone = grouped ? (k ? '#ff9979' : '#82d6ff') : accent;
        box(x, top, wide, space, '#101b24');
        box(x, top, wide, 2, tone);
        text(name.toUpperCase(), x + 8, top + 15, 18, tone, tw - 10, 'display');
        text(rows.length, x + wide - 39, top + 15, 18, tone, 34, 'display');
        rows
          .slice(start, start + count)
          .forEach((p, i) =>
            colorRow(
              p,
              x + Math.floor(i / capacity) * (cw + 6),
              top + 52 + (i % capacity) * pitch,
              cw,
              pitch,
            ),
          );
        if (!rows.length) text('Open team', x + 8, top + 62, 13, muted, wide - 12);
      });
      if (S.canSwitchTeam) {
        const w = Math.min(218, free - pager);
        b('roster-team', S.teamSwitchLabel, pad, fy, w, () => adapter.actions.switchTeam());
        text(
          S.godMode ? 'Switches immediately' : 'Takes effect at respawn',
          pad + w + 10,
          fy + 17,
          12,
          muted,
          free - pager - w - 12,
        );
      }
    } else if (page === 'map') {
      const mine = state.maps === 'mine';
      tabs(
        [
          ['official', 'Official'],
          ['mine', 'My maps'],
        ],
        state.maps,
        W-pad-Math.min(330,full-200),
        0,
        Math.min(330, full-200),
        (id) => {
          state.maps = id;
          state.mapOffsets[id] = undefined;
          if (id === 'mine') adapter.refreshMaps();
        },
        'maps-',
      );
      const items = mine ? S.maps : OFFICIAL_MAP_ORDER;
      const gap = 6, key = state.maps;
      const outerColumns = mine&&!small?4:3;
      const createW = mine && lobby ? (full - gap * (outerColumns - 1)) / outerColumns : 0;
      const gx = pad + (mine && lobby ? createW + gap : 0), gw = full - (gx - pad);
      const columns = outerColumns - (mine && lobby ? 1 : 0);
      const rows = Math.ceil(items.length / columns);
      // Keep the creation action outside the saved-map scroller. Only the
      // cards move; tabs, footer and other host controls retain their positions.
      const fitHeight=(space-gap*(rows-1))/Math.max(1,rows);
      const cardH = !mine&&fitHeight>=92?Math.min(180,fitHeight):
        Math.min(space, Math.max(112, Math.min(166, gw / columns * 0.72)));
      const pitch = cardH + gap, contentH = Math.max(0, rows * pitch - gap);
      const max = Math.max(0, contentH - space), scrollGutter = 6;
      const cardW = (gw - scrollGutter - gap * (columns - 1)) / columns;
      const selected = items.findIndex((item) => mine
        ? S.map === 'custom-map' && S.selectedMap === item.id
        : S.map === item);
      if (state.mapOffsets[key] === undefined) {
        const selectedEnd = Math.floor(Math.max(0, selected) / columns) * pitch + cardH;
        state.mapOffsets[key] = Math.max(0, selectedEnd - space);
      }
      const offset = state.mapOffsets[key] = clamp(state.mapOffsets[key], 0, max);
      if (mine && lobby) {
        b('new-map', '', pad, top, createW, () => adapter.actions.newMap(), {
          ariaLabel: 'Create map',
        }, space);
        glyph('builder', pad + createW / 2, top + space / 2 - 24, 32, blue);
        text('Create map', pad + 11, top + space / 2 + 4, small ? 14 : 16, T.text, createW - 22, 'sans', 700);
        text('Open builder', pad + 11, top + space / 2 + 27, 11, muted, createW - 22);
      }
      mapGallery = { key, columns, cardH, pitch, max, h: space, selected, nodes: [], actions: [] };
      const galleryClip = r(gx, top, gw - scrollGutter, space), previousClip = localClip;
      localClip = galleryClip;
      ctx.save();
      ctx.beginPath();
      ctx.rect(galleryClip.x, galleryClip.y, galleryClip.width, galleryClip.height);
      ctx.clip();
      items.forEach((item, i) => {
        const x = gx + (i % columns) * (cardW + gap),
          y = top + Math.floor(i / columns) * pitch - offset,
          bottom = y + cardH, w = cardW, on = selected === i;
        const inView = bottom > top && y < end;
        // Even off-screen cards retain semantic nodes for directional
        // navigation; don't load art or paint text outside the viewport.
        if (mine) {
          const label = item.name + ' Revision ' + (item.revision || 'Draft');
          const actionH = S.host && lobby ? 53 : 0;
          const n = b('saved-map-' + item.id, '', x, y, w, () => {
            const rowStart = Math.floor(i / columns) * pitch;
            const offset = state.mapOffsets[key] || 0;
            // Selecting a partially visible card reveals its management buttons too.
            state.mapOffsets[key] = clamp(
              rowStart < offset ? rowStart : Math.max(offset, rowStart + cardH - space), 0, max);
            if(lobby)adapter.savedMap(item);else restart(item.name,null,item);
          },
            { active: on, disabled: !S.host, size: 0, ariaLabel: label }, cardH - actionH);
          mapGallery.nodes.push(n);
          if (inView) {
            text(item.name, x + 11, y + (cardH - actionH) / 2 - 19,
              small ? 14 : 16, on ? accent : T.text, w - 20, 'sans', 700);
            text('Revision ' + (item.revision || 'Draft'), x + 11, y + (cardH - actionH) / 2 + 3,
              small ? 11 : 12, muted, w - 20);
          }
          if (on && S.host && lobby) ['Edit', 'Delete'].forEach((a, j) => {
            const n = b('map-' + a, a, x + j * (w + 2) / 2, bottom - 48, (w - 2) / 2, () =>
              a === 'Edit' ? adapter.actions.editMap() : adapter.actions.openMapDeleteConfirm());
            mapGallery.actions.push(n);
          });
        } else {
          if (inView) {
            img('world-' + item + '.jpg', x, y, w, cardH);
            const fade = ctx.createLinearGradient(x, y, x, bottom);
            fade.addColorStop(0, '#080c1100');
            fade.addColorStop(0.52, '#080c1110');
            fade.addColorStop(1, '#060b10ff');
            box(x, y, w, cardH, fade, on ? accent : T.line);
            if (on) {
              box(x + 7, y + 7, 28, 28, accent);
              glyph('check', x + 21, y + 21, 18, T.bg);
            }
            text(mapSpec(item).name, x + 8, bottom - 34, small ? 15 : 19,
              on ? accent : T.text, w - 14, 'display', 700);
            if (on) box(x, bottom - 3, w, 3, accent);
          }
          const n = b('map-' + item, '', x, y, w, () => {if(lobby)adapter.map(item);else if(!on)restart(item,{mapId:item});},
            { quiet: true, disabled: !S.host, ariaLabel: 'Select ' + mapSpec(item).name }, cardH);
          mapGallery.nodes.push(n);
        }
      });
      ctx.restore();
      localClip = previousClip;
      if (max > 0) {
        const thumbH = Math.max(16, space * space / contentH);
        box(gx + gw - 2, top, 2, space, T.line);
        box(gx + gw - 2, top + (space - thumbH) * offset / max, 2, thumbH, accent);
        registerScroll({
          node: roots.get(screen.id), rect: physical(r(gx, top, gw, space)), max: max * scale, maxX: 0,
          get offset() { return (state.mapOffsets[key] || 0) * scale; },
          set offset(value) {
            state.mapOffsets[key] = clamp(value / scale, 0, max);
            revision++;
          },
        });
      }
      if (mine && !items.length)
        text(S.mapsLoading ? 'Loading…' : 'No saved maps', gx + 8, top + 14, 18, muted, gw - 16);
    } else if (settingsScreen || hostOptions) {
      const tab = settingsScreen ? state.settings : state.hostSection;
      if (hostOptions && !S.host) text('Host access required', pad, top + 14, 16, muted, full);
      else if(settingsScreen&&tab==='Support'){
        ['Benchmark','Diagnostics'].forEach((v,i)=>b('section-'+v,v,pad,top+8+i*56,Math.min(420,free),()=>state.settings=v,{left:true}));
      }else if (settingsScreen && tab === 'Display') {
        graphicsChoices('quality-');
        const x = pad + choiceWidth + gap,
          w = full - choiceWidth - gap,
          quality = S.settings.graphics,
          ratio = S.renderRatio,
          high = S.renderShadows ?? (quality === 'high' && !S.touchDevice),
          terrain = S.map && S.map !== 'custom-map' ? S.map : 'highlands';
        text(
          'SCREEN MODE',
          pad + 3,
          choiceY + choicePitch + Math.max(0, choicePitch - 62),
          11,
          T.blue,
          choiceWidth,
        );
        const displayLabel = S.standalone ? 'App fullscreen'
          : S.fullscreenPending ? 'Switching…'
          : S.fullscreen ? 'Exit fullscreen'
          : S.fullscreenSupported ? 'Enter fullscreen' : 'Browser mode';
        command('fullscreen', displayLabel, 'fullscreen',
          pad, choiceY + 2 * choicePitch - 48, choiceWidth,
          () => adapter.fullscreen(), {
            glass: true, typeSize: 14,
            disabled: !!(S.standalone || S.fullscreenPending || !S.fullscreenSupported),
          });
        // Sample the same map artwork at the chosen render density.
        const ph = space - 50,
          pw = Math.max(1, Math.round(w * scale * ratio)),
          sampleHeight = Math.max(1, Math.round(ph * scale * ratio));
        const sample = state.sample || (state.sample = document.createElement('canvas'));
        const key = terrain + '-' + pw + '-' + sampleHeight;
        if (state.sampleKey !== key) {
          img('world-' + terrain + '.jpg', x, top, w, ph);
          const world = images.get('world-' + terrain + '.jpg');
          if (world?.naturalWidth) {
            sample.width = pw;
            sample.height = sampleHeight;
            const z = Math.max(pw / world.width, sampleHeight / world.height);
            sample
              .getContext('2d')
              .drawImage(
                world,
                (pw - world.width * z) / 2,
                (sampleHeight - world.height * z) / 2,
                world.width * z,
                world.height * z,
              );
            state.sampleKey = key;
          }
        }
        if (state.sampleKey === key) ctx.drawImage(sample, x, top, w, ph);
        const shade = ctx.createLinearGradient(x, top, x, top + ph);
        shade.addColorStop(0, '#0a111700');
        shade.addColorStop(1, '#040c16d9');
        box(x, top, w, ph, shade);
        sectionTitle(
          'RESOLUTION SAMPLE',
          quality === 'auto' ? 'AUTO · ' + (S.renderQuality || 'Balanced').toUpperCase() : quality === 'low' ? 'PERFORMANCE' : quality === 'high' ? 'DETAIL' : 'BALANCED',
          x + 14,
          top + ph - 53,
          w - 25,
        );
        text('Render scale   ' + Number(ratio.toFixed(2)) + '×', x, end - 41, 13, T.text, w);
        text('Dynamic shadows   ' + (high ? 'On' : 'Off'), x, end - 20, 12, T.blue, w);
      } else if (settingsScreen && tab === 'Benchmark') {
        const meter = adapter.benchmark,
          active = meter.active,
          history = meter.history;
        const x = pad + choiceWidth + gap,
          w = full - choiceWidth - gap;
        graphicsChoices('bench-quality-', !!active);
        choice(
          1,
          'bench-length-',
          'PLAY TIME',
          durations,
          test.duration,
          (v) => (test.duration = v),
          timeLabel,
          !!active,
        );
        choice(
          2,
          'bench-target-',
          'REFERENCE FPS',
          targets,
          test.target,
          (v) => (test.target = v),
          String,
          !!active,
        );
        test.index = clamp(test.index, 0, Math.max(0, history.length - 1));
        const row = active ? meter.preview() : history[test.index];
        if (!row) {
          const inset = small ? 10 : 16,
            water = w - inset * 2;
          box(x, top + 3, w, space - 2, '#101b21');
          box(x, top + 3, 3, space - 2, accent);
          text(
            active ? (active.meta ? 'WARM UP' : 'RUN QUEUED') : 'LIVE MATCH TEST',
            x + inset,
            top + 14,
            small ? 17 : 21,
            T.text,
            water,
            'display',
            800,
          );
          const hints = [
            S.inMatch ? 'Resume the match. Play normally.' : 'Start or join a match. Play normally.',
            'Timing starts after a 3s warm-up.',
            'Pauses and replays are skipped.',
            'Return here to compare runs.',
          ];
          hints.forEach((hint, i) => {
            const cy = top + 44 + (i * (space - 52)) / 4;
            text('0' + (i + 1), x + inset, cy, 11, accent, 22);
            text(hint, x + inset + 26, cy - 1, small ? 11 : 13, T.text, water - 26, 'sans', 500);
          });
        } else {
          const label = active ? ' · PAUSED' : row.reason === 'complete' ? '' : ' · PARTIAL';
          const title = cap(row.graphics) + (row.graphics === 'auto' && row.effectiveQuality ? ' · ' + row.effectiveQuality : '') + '  /  ' + timeLabel(row.seconds) + label;
          text(title, x, top + 3, small ? 13 : 16, T.text, w - (active ? 0 : 104));
          text(
            row.width +
              '×' +
              row.height +
              '  ·  ' +
              row.target +
              ' FPS ref' +
              (active ? '' : '  ·  ' + (test.index + 1) + '/' + history.length),
            x,
            top + 26,
            small ? 10 : 11,
            T.blue,
            w - 100,
          );
          if (!active)
            for (const delta of [-1, 1])
              b(
                'bench-nav-' + delta,
                delta < 0 ? '‹' : '›',
                x + w - (delta < 0 ? 100 : 48),
                top,
                48,
                () => (test.index += delta),
                {
                  size: 23,
                  disabled: !history[test.index + delta],
                  ariaLabel: delta < 0 ? 'Newer run' : 'Older run',
                },
              );
          const stats = [
            ['AVG FPS', row.fps],
            ['P95 ms', row.p95Ms],
            ['>50 ms', row.hitches],
            ['EST. MISSED', row.estimatedMissed],
          ];
          const widths = [0, 0.25, 0.49, 0.71, 1];
          stats.forEach(([key, value], i) => {
            const xx = x + w * widths[i],
              limit = w * (widths[i + 1] - widths[i]);
            text(key, xx, top + 56, small ? 10 : 11, muted, limit);
            text(value, xx, top + 71, small ? 19 : 23, i === 0 ? accent : T.text, limit, 'display', 750);
          });
          plotFps(row, x, top + 104, w, space - 126);
          const drift = row.windowSeconds
            ? 'First / last ' + row.windowSeconds + 's    ' + row.startFps + ' → ' + row.endFps + ' FPS'
            : 'Short sample';
          text(drift, x, end - 16, small ? 11 : 12, T.text, w);
        }
        if (active) {
          const partial = active.ms >= 1000;
          b('bench-stop', partial ? 'Save partial' : 'Cancel run', pad, fy, 122, () => {
            meter.finish(partial ? 'stopped' : 'cancelled');
            test.index = 0;
          });
          text(
            active.meta
              ? 'Paused  ·  ' + Math.floor(active.ms / 1000) + ' / ' + active.duration + 's'
              : 'Waiting for gameplay',
            pad + 134,
            fy + 17,
            12,
            accent,
            free - 134,
          );
        } else {
          if (row) {
            b('bench-export', 'Export JSON', pad, fy, 122, adapter.exportBenchmark);
            command(
              'bench-clear',
              'Clear runs',
              '',
              pad + 126,
              fy,
              116,
              () => {
                state.pending = {
                  title: 'Clear all runs?',
                  detail: 'Delete all saved benchmark results on this device.',
                  label: 'Clear',
                  run: () => {
                    meter.clear();
                    test.index = 0;
                  },
                };
              },
              { danger: true, typeSize: 16 },
            );
            const previous = history
              .slice(test.index + 1)
              .find(
                (p) =>
                  p.reason === 'complete' &&
                  p.plannedSeconds === row.plannedSeconds &&
                  p.mode === row.mode &&
                  p.map === row.map &&
                  p.playersAtStart === row.playersAtStart &&
                  p.target === row.target,
              );
            const delta = previous ? Number((row.fps - previous.fps).toFixed(1)) : 0;
            const comparison =
              previous && free > 450
                ? (delta > 0 ? '+' : '') + delta + ' FPS vs prior ' + cap(previous.graphics)
                : cap(row.map) + '  /  ' + String(row.mode).toUpperCase();
            text(
              row.reason === 'complete' ? comparison : cap(row.reason),
              pad + 254,
              fy + 17,
              12,
              muted,
              free - 254,
            );
          } else
            text(
              'Reference FPS estimates misses. It never limits play.',
              pad,
              fy + 17,
              small ? 11 : 12,
              muted,
              free,
            );
          command(
            'bench-start',
            'Start run',
            '',
            W - pad - actionW,
            fy,
            actionW,
            () => {
              test.index = 0;
              if (meter.start(test.duration, test.target)) back();
            },
            { primary: true },
          );
        }
      } else if (settingsScreen && tab === 'Diagnostics') {
        // Live detection is part of the existing diagnostics page, not a new
        // setup workflow. Keep all controls visible even on phone landscape.
        const y = top + Math.max(0,(space - 166)/2),
          status=S.controllerStatus;
        if(status){
          text(status.label,pad+8,y+2,15,status.state==='connected'?accent:T.text,full-16);
          text(status.detail,pad+8,y+22,12,muted,full-16);
        }
        sectionTitle('SUPPORT', 'SESSION DIAGNOSTICS', pad + 8, y+44, full - 16);
        wrap('Recording automatically. The previous round stays available until the next starts.',
          pad + 8, y+81, full-16, 12, muted, 2);
        command('export', 'Export JSON', '', pad, y+110, 148,
          () => adapter.diagnostics('export'), {primary:true,typeSize:16});
        if (!S.controllerInputLocked && typeof S.controllerInputPreferred === 'boolean') {
          b('input-device', S.controllerInputPreferred?'Input: Controller':'Input: Mouse / touch',
            pad,fy,172,()=>adapter.useControllerInput(!S.controllerInputPreferred), {quiet:true,size:12});
        }
      } else {
        const controlsTab = tab === 'Controls',
          weapon = tab === 'Weapons',
          audio = tab === 'Audio';
        const groups = {
          touch: [
            ['Look speed', 'touchSensitivity', 0.5, 2, 0.05],
            ['ADS multiplier', 'touchAdsSensitivity', 0.35, 1.25, 0.05],
            ['Button opacity', 'touchOpacity', 0.4, 1, 0.05],
            ['Aim while firing', 'dragFire', [true, false]],
          ],
          aim: SETTINGS.Controls,
          mouse: [
            ['Look speed', 'lookSensitivity', 0.5, 2, 0.05],
            ['ADS multiplier', 'adsSensitivity', 0.35, 1.25, 0.05],
          ],
        };
        const fields = controlsTab
          ? groups[state.device]
          : audio
            ? SETTINGS.Audio
            : adapter.hostFields(tab, state.weapon);
        const count = Math.floor(space / pitch + 0.0001),
          shown = Math.min(count, fields.length);
        const scrolling=controlsTab&&state.device==='aim';
        const start=scrolling?0:pages(controlsTab?state.device:tab,fields.length,count,W-pad-144,fy);
        const base = top,
          lx = pad + 8,
          sw = side - 10,
          sy = top + Math.max(5, (space - 226) / 2);
        if(!audio)line(fieldX - gap / 2, top + 10, fieldX - gap / 2, end - 10, '#bbd6ee31');
        if (controlsTab) {
          const groups = [
            ['aim', 'Controller'],
            ...(S.touchDevice ? [['touch','Touch']] : []),
            ...(!S.touchDevice||S.inputMode==='keyboardMouse'?[['mouse','Mouse']]:[]),
          ];
          const first = top;
          groups.forEach(([id, name], i) => {
            b(
              'device-' + id,
              name,
              pad,
              first + i * 48,
              side,
              () => {
                state.device = id;state.controlOffset=0;
                offsets.set(id, 0);
              },
              { active: id === state.device, left: true, quiet: true },
            );
            if (id === state.device) box(pad, first + i * 48 + 9, 3, 30, blue);
          });
          if (state.device==='touch')
            b(
              'hud-edit',
              'Customize HUD',
              pad,
              fy,
              146,
              () => {
                state.hud = { buttons: S.settings.hudButtons || {}, id: 'fire' };
              },
              { quiet: true },
            );
        } else if (weapon) {
          const gun = WEAPON_SPECS[state.weapon];
          sectionTitle('WEAPON TUNING', sw < 205 ? gun.short : gun.name, lx, sy + 6, sw);
          const artY = sy + 56,
            artH = Math.min(118, end - 50 - artY);
          for (let i = 0; i < sw; i += 24) line(lx + i, artY, lx + i, artY + artH, '#b1d6e318');
          for (let i = 0; i < artH; i += 24) line(lx, artY + i, lx + sw, artY + i, '#b1d6e318');
          img('weapon-' + state.weapon + '.png', lx, artY + 2, sw - 6, artH - 4, false);
          const py = artY + artH;
          b(
            'weapon-picker',
            'Change weapon',
            pad,
            py,
            side,
            () => (state.pending = { kind: 'weapons' }),
            { left: true, ariaLabel: 'Change weapon, ' + gun.name, compactVisual: true },
            38,
          );
          glyph('next', pad + side - 19, py + 24, 16, blue);
        } else if(!audio) {
          const move = tab === 'Movement',
            val = fields.map((f) => +ui.getElementById(f.id).value);
          const [speed, , height, gravity] = val;
          const [delay, rate] = val;
          const duration = move ? 2 * Math.sqrt((2 * height) / gravity) : rate ? delay + 50 / rate : 0;
          const summary = move
            ? (speed * duration).toFixed(1) + ' m'
            : rate
              ? duration.toFixed(1) + ' s'
              : 'Off';
          sectionTitle(move ? 'RUNNING JUMP' : 'RECOVER 50 HP', summary, lx, sy + 6, sw);
          const gy = sy + 60,
            gh = Math.min(96, end - 42 - gy),
            gw = sw - 12;
          for (let j = 0; j <= 4; j++) line(lx, gy + (j * gh) / 4, lx + gw, gy + (j * gh) / 4, '#d5f3ff32');
          const curve = (t) =>
            move
              ? 4 * t * (1 - t) * Math.min(1, height / 3)
              : duration
                ? Math.max(0, ((t * duration - delay) * rate) / 50)
                : 0;
          const point = (t) => [lx + gw * t, gy + gh * (1 - curve(t))];
          ctx.beginPath();
          ctx.moveTo(...point(0));
          for (let j = 1; j <= 60; j++) ctx.lineTo(...point(j / 60));
          ctx.lineWidth = 2;
          ctx.strokeStyle = blue;
          ctx.stroke();
          dot(...point(move ? 0.5 : 1), 4, T.text);
          wrap(
            move
              ? 'Estimated distance at full speed on level ground.'
              : 'Includes the delay after taking damage.',
            lx,
            gy + gh + 10,
            sw,
            11,
            T.muted,
            2,
          );
        }
        const maxOffset=Math.max(0,fields.length*pitch-space);
        if(scrolling){
          state.controlOffset=clamp(state.controlOffset||0,0,maxOffset);
          controllerList={nodes:[],pitch,height:space};
          ctx.save();ctx.beginPath();ctx.rect(fieldX-3,top,fieldW+6,space);ctx.clip();
          localClip=r(fieldX,top,fieldW,space);
          if(maxOffset)registerScroll({
            node:roots.get(screen.id),rect:physical(localClip),max:maxOffset*scale,maxX:0,
            get offset(){return state.controlOffset*scale;},
            set offset(v){state.controlOffset=clamp(v/scale,0,maxOffset);revision++;}
          });
        }
        fields.slice(start,scrolling?fields.length:start+count).forEach((f, i) => {
          const w = audio?Math.min(full,650):fieldW,
            x = audio?(W-w)/2:fieldX,
            yy = base - (scrolling?state.controlOffset:0) + (audio?(space-shown*pitch)/2:0) + i * pitch + (pitch - 48) / 2;
          line(x, yy + 48, x + w, yy + 48, '#b7d7e529');
          let label, key, min, max, step, v, display, commit, change, baseline;
          if (settingsScreen) {
            [label, key, min, max, step] = f;
            v = S.settings[key];
            baseline = S.defaults?.[key];
            if (Array.isArray(min)) {
              const act = () => adapter.setting(key, next(min, v));
              if (min.length === 2) toggle('setting-' + key, label, x, yy, w, v === true || v === 'on', act);
              else {
                b('setting-' + key, '', x, yy, w, act, { quiet: true, ariaLabel: label + ' ' + v });
                text(label, x + 12, yy + 17, 13, T.text, w - 130);
                text(cap(v), x + w - 110, yy + 17, 13, blue, 79);
                glyph('swap', x + w - 22, yy + 24, 17, blue);
              }
              return;
            }
            display = /Volume|Deadzone|Opacity/.test(key)
              ? Math.round(v * 100) + '%'
              : Number(v).toFixed(2) + '×';
            change = (n) => adapter.settingPreview(key, n);
            commit = (n) => adapter.setting(key, n);
          } else {
            const el = ui.getElementById(f.id);
            key = 'host-' + f.id;
            v = +el.value;
            label = f.label;
            min = +el.dataset.min;
            max = +el.dataset.max;
            step = +el.dataset.step || 1;
            baseline = f.baseline;
            display = v.toFixed(f.decimals || 0) + (f.unit || '');
            change = (n) => adapter.hostValue(f.id, n, false);
            commit = (n) => adapter.hostValue(f.id, n, true);
          }
          const left = x + 54,
            width = w - 108,
            font = small ? 11 : 13;
          const changed = Math.abs(v - baseline) > step * 0.01;
          ctx.font = '600 ' + font + 'px Inter, Arial, sans-serif';
          if (changed && !small && !settingsScreen) {
            const standard=baseline.toFixed(f.decimals||0)+(f.unit||'');
            const compare = 'Default ' + standard + '    /    ' + display;
            if (ctx.measureText(label + '    ' + compare).width < width) display = compare;
          }
          const dw = Math.ceil(ctx.measureText(display).width) + 1;
          text(label, left, yy + 6, font, T.text, width - dw - 6);
          text(display, left + width - dw, yy + 6, font, changed ? '#ffca8e' : blue, dw);
          for (const d of [-1, 1])
            b(
              key + (d < 0 ? '-' : '+'),
              d < 0 ? '−' : '+',
              x + (d < 0 ? 0 : w - 48),
              yy,
              48,
              () => commit(clamp(v + step * d, min, max)),
              {
                quiet: true,
                size: 20,
                disabled: d < 0 ? v <= min : v >= max,
                ariaLabel: (d < 0 ? 'Decrease ' : 'Increase ') + label,
              },
            );
          const n = slider(key, left, yy, width, 48, v, min, max, step, change, commit, 10, baseline);
          n.setAttribute('aria-label', label);
          n.setAttribute('aria-valuetext', display);
          if (controlsTab && Number.isFinite(baseline)) {
            if (label === 'ADS multiplier')
              n.setAttribute('aria-description', state.device === 'mouse' ? 'Adjusts look speed while aiming.' : 'Adjusts look speed while aiming; zoom is scaled automatically.');
            else n.removeAttribute('aria-description');
            n.setAttribute('aria-valuetext', display + '; default ' +
              (/Opacity|Deadzone/.test(key) ? Math.round(baseline * 100) + '%' : baseline.toFixed(2) + '×'));
          }
          n.dataset.fieldRow = String(i);
        });
        if(scrolling){
          controllerList.nodes=fields.map(([,key])=>controls.get(screen.id+':'+(key==='controllerResponseCurve'||key==='controllerAimAssist'?'setting-':'slider-')+key));
          localClip=null;ctx.restore();
          if(maxOffset){
            const h=space*space/(space+maxOffset);
            box(W-pad+3,top,2,space,T.line);box(W-pad+3,top+state.controlOffset*(space-h)/maxOffset,2,h,blue);
          }
        }
        if (controlsTab && !scrolling && end - (base + shown * pitch) >= 20)
          text(state.device === 'mouse' ? 'Slider tick = default' : 'ADS follows zoom · slider tick = default', fieldX + 8, base + shown * pitch + 5, 11, T.muted, fieldW - 16);
        
        hints(!scrolling&&fields.length>count);
        if (hostOptions) {
          const gun = state.weapon;
          const scopes = weapon
            ? [
                ['Weapon', WEAPON_SPECS[gun].name],
                ['Weapons', 'all weapons'],
              ]
            : [[tab, tab.toLowerCase()]];
          scopes.push(['All', 'all tuning']);
          b(
            'reset',
            'Restore defaults…',
            pad,
            fy,
            150,
            () =>
              (state.pending = {
                kind: 'scope',
                items: scopes.map(([scope, label]) => [
                  scope,
                  label,
                  scope === 'All'
                    ? 'Restore movement, health and every weapon for everyone. Rules, maps, bots and access stay unchanged.'
                    : 'Restore the defaults for ' + label + ' only. This affects everyone.',
                  () => adapter.hostReset(scope, gun),
                ]),
              }),
            { quiet: true, size: 12 },
          );
        }
      }
      if (settingsScreen && !['Benchmark', 'Diagnostics','Support'].includes(tab)) {
        const controls = tab === 'Controls', hud = controls && state.device==='touch';
        const device = state.device === 'touch' ? 'Touch' : state.device === 'mouse' ? 'Mouse' : 'Controller';
        const resetKeys = device === 'Touch'
          ? ['touchSensitivity', 'touchAdsSensitivity', 'touchOpacity', 'dragFire', 'hudButtons']
          : device === 'Mouse' ? ['lookSensitivity', 'adsSensitivity'] : SETTINGS.Controls.map((field) => field[1]);
        b(
          'reset',
          controls ? 'Restore defaults…' : 'Reset all settings…',
          pad + (hud ? 148 : 0),
          fy,
          142,
          () => {
            state.pending = controls ? {
              kind: 'scope',
              items: [
                [device, device + ' controls', 'Restore only ' + device.toLowerCase() + ' controls to defaults.', () => adapter.settingsReset(resetKeys)],
                ['All', 'all settings', 'Restore all controls, touch layout, display and audio defaults.', () => adapter.settingsReset()],
              ],
            } : {
              title: 'Reset all settings?',
              detail: 'Restore controls, touch layout, display and audio defaults on this device.',
              run: () => adapter.settingsReset(),
            };
          },
          { quiet: true, size: 12 },
        );
        if (tab === 'Display') hints();
      }
    }
    ctx.restore();
    return true;
  }

  function draw({
    context,
    viewport,
    screen: root,
    mark: markNode,
    hit: hitNode,
    registerScroll = () => {},
    registerDialog = () => {},
  }) {
    if (!['menu', 'lobbyScreen', 'loadoutPanel', 'settingsPanel', 'adminPanel', 'pause', 'connectionOverlay'].includes(root.id))
      return false;
    let loadingState;
    if (root.id === 'connectionOverlay') {
      loadingState = adapter.snapshot();
      if (!loadingState.loadingClassChoice) {
        if (currentScreen === root.id) { S=loadingState; currentScreen=''; }
        return false;
      }
    }
    ctx = context;
    mark = markNode;
    hit = hitNode;
    screen = root;
    controllerList=null;rosterFocus=[];
    S = loadingState || adapter.snapshot();
    railInfo = null;
    mapGallery = null;
    if (!roots.has(screen.id)) {
      const container = ui.createElement('div');
      container.dataset.integratedMenu = 'true';
      screen.append(container);
      roots.set(screen.id, container);
    }
    for (const [key, n] of controls) if (key.startsWith(screen.id + ':')) n.hidden = true;
    if (currentScreen !== screen.id) {
      state.returnKit=false;
      state.rosterPages={};
      offsets.delete('pick');
      if(state.pending?.kind==='voice')adapter.voice?.close();
      state.classPreview = null;
      state.hud = null;
      state.device = S.inputMode === 'controller' ? 'aim' : S.touchDevice&&S.inputMode!=='keyboardMouse' ? 'touch' : 'mouse';
      if (screen.id === 'lobbyScreen') state.browse = false;
      state.pending = null;

      if (screen.id === 'settingsPanel'){state.settings='Controls';state.controlOffset=0;offsets.set(state.device,0);}
      if (screen.id === 'adminPanel' && currentScreen !== 'settingsPanel') {
        state.page='players';state.hostSection='Movement';
        adapter.hostBegin();
      }
      if (screen.id === 'lobbyScreen' && !['settingsPanel', 'loadoutPanel'].includes(currentScreen)) {
        state.page = 'players';
        state.streakDraft=null; state.edit = 'classes';
      }
      if (screen.id === 'loadoutPanel' && currentScreen !== 'settingsPanel') {
        state.fromClasses = false;
        editSection('classes');
      }
      currentScreen = screen.id;
    }
    if (
      state.resultsOpen &&
      (screen.id !== 'lobbyScreen' ||
        !S.inLobby ||
        !S.lastResult ||
        state.resultsSessionId !== S.lastResult.sessionId)
    )
      closeResults();
    if(state.page==='cheats'&&(!S.cheats||!S.host)){state.returnKit=false;go('players');}
    if(root.id==='adminPanel'){
      const m=adapter.takeEnd?.();
      if(!S.host||S.rosterOnly)state.pending=null;
      else if(m){
        const limit=m.confirmEnd.timeLimitMs?m.confirmEnd.timeLimitMs/60000+' minutes':m.confirmEnd.scoreLimit+' kills';
        state.pending={id:'end-limit',title:'End this round?',label:'End round',
          detail:'The match has already reached '+limit+'. Applying this limit ends the round now.',
          run:()=>adapter.liveEdit(m.confirmEnd,'end',m.session)};
      }
    }else adapter.takeEnd?.();

    if (root.id === 'lobbyScreen') {
      if(state.pending?.kind==='lobby-choice'&&!S.host&&!state.pending.personal)state.pending=null;
      if (
        (!S.host && ['cheats', 'match', 'map'].includes(state.page)) ||
        (state.page === 'loadout' && S.mode === 'infection')
      )
        go('players');
      else if (
        state.page === 'map' && S.mode === 'moon'
      )
        go('players');
    }
    if (state.resultsOpen) {
      drawLastResults(viewport, registerScroll);
      return true;
    }
    return drawMenu(viewport, registerScroll, registerDialog);
  }
  function visible() {
    return (
      !!screen &&
      (screen.id !== 'connectionOverlay' || S.loadingClassChoice) &&
      !screen.hidden &&
      !screen.classList.contains('hide') &&
      ![
        'gameTextEditor',
        'chatComposer',
        'lobbyQuitConfirm',
        'mapDeleteConfirm',
        ...(screen.id === 'connectionOverlay' ? [] : ['connectionOverlay']),
        'rotateGate',
      ].some((id) => {
        const n = ui.getElementById(id);
        return n && !n.hidden && !n.classList.contains('hide');
      })
    );
  }
  function cycle(direction) {
    if (!visible() || state.hud || state.pending) return false;
    if (state.resultsOpen) {
      state.resultsPage = clamp(state.resultsPage + direction, 0, state.resultsPages - 1);
      revision++;
      return true;
    }
    if(['lobbyScreen','adminPanel'].includes(screen.id)&&state.page==='map'){
      state.maps=state.maps==='mine'?'official':'mine';
      if(state.maps==='mine')adapter.refreshMaps();
      return true;
    }
    if (
      S.host &&
      ((screen.id === 'adminPanel' && !S.rosterOnly && state.page==='cheats') ||
        (screen.id === 'lobbyScreen' && state.page==='cheats'))
    ) {
      const tabs = hostTabs().map(([id]) => id),
        active = screen.id === 'adminPanel' || state.page === 'cheats' ? state.hostSection : state.page;
      openHost(tabs[(tabs.indexOf(active) + direction + tabs.length) % tabs.length]);
      return true;
    }
    if (screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout')) {
      if (['classes','streaks'].includes(state.edit)) return true;
      const tabs = kitTabs();
      editSection(tabs[(tabs.indexOf(state.edit) + direction + tabs.length) % tabs.length]);
      return true;
    }
    if (screen.id === 'lobbyScreen') return false;
    if (screen.id === 'settingsPanel') {
      const tabs = ['Controls','Audio','Display','Support'];if(!tabs.includes(state.settings))state.settings='Support';
      state.settings = tabs[(tabs.indexOf(state.settings) + direction + tabs.length) % tabs.length];
      return true;
    }
    return false;
  }
  function controllerPreview(frame, dt) {
    if (state.resultsOpen || !state.inspect) return false;
    if (
      !visible() ||
      !['primary', 'secondary', 'tactical', 'lethal', 'melee'].includes(state.edit) ||
      !(screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout'))
    )
      return false;
    const seconds = clamp(Number(dt) || 0, 0, 0.1);
    preview.rotate((Number(frame.lookX) || 0) * 200 * seconds, (Number(frame.lookY) || 0) * 140 * seconds);
    preview.zoom(((Number(frame.buttons?.[7]) || 0) - (Number(frame.buttons?.[6]) || 0)) * 0.65 * seconds);
    return true;
  }
  return {
    draw,
    drawBrand,
    releaseMatchScreen() {
      if (!['loadoutPanel','pause','adminPanel','settingsPanel','connectionOverlay'].includes(currentScreen)) return;
      currentScreen = '';
      screen = null;
      state.pending = state.classPreview = state.hud = null;
      state.inspect = false;
      state.drawer = '';
      revision++;
    },
    state,
    cycle,
    openResults,
    closeResults,
    controllerPreview,
    moveRailFocus,
    nudgeHud(dx, dy) {
      if (screen?.id !== 'settingsPanel' || !state.hud?.moving) return false;
      state.hud.nudge(dx, dy);
      return true;
    },
    controllerView,
    get revision() {
      return revision;
    },
    active: visible,
    back() {
      if (!visible()) return false;
      if (screen?.id === 'menu' && !state.browse) return false;
      back();
      return true;
    },
  };
}
