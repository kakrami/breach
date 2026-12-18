import { fitButtons, placeButton, touchLabels } from './touch-layout.js?v=4.7.1';
import { durations, targets } from './benchmark.js?v=4.7.1';
/* Canvas-native production menu. Only presentation state lives here.
 * Authoritative players, classes, settings and host rights come from the adapter.
 * Compact menus use safe viewport pixels. The same layout scales up for larger screens.
 */
import {
  APP_VERSION,
  WEAPON_SPECS,
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  MAX_MATCH_BOTS,
  MAX_BOTS_PER_TEAM,
  attachmentOptionsForWeapon,
  EQUIPMENT_SPECS,
  TACTICAL_EQUIPMENT,
  LETHAL_EQUIPMENT,
  KILLSTREAK_ORDER,
  KILLSTREAK_SPECS,
  GAME_MODES,
  gameModeSpec,
} from './game-config.js?v=4.7.1';
import { INFECTION } from './infection-rules.js?v=4.7.1';
import { drawMatchScoreboard } from './match-menu-ui.js?v=4.7.1';
import { retainedMatchPresentation } from './match-results.js?v=4.7.1';
import { relationshipFor, relationshipColor, teamLabel } from './team-model.js?v=4.7.1';
const paths = new Map();
const icons = {
  aimMark: 'M12 2v6m0 8v6M2 12h6m8 0h6',
  back: 'M20 12H4m7-7-7 7 7 7',
  arrow: 'M3 12h18M13 4l8 8-8 8',
  next: 'M8 4l8 8-8 8',
  prev: 'M16 4l-8 8 8 8',
  down: 'M5 9l7 7 7-7',
  close: 'M5 5l14 14M19 5L5 19',
  settings: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',
  room: 'M3 4h18v16H3zM8 9h8M8 14h4',
  builder: 'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  kit: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18M9 10v5h6v-5',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  players: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0M16 4q7 4 0 8m1 2q5 1 5 7',
  bot: 'M3 7h18v13H3zM12 7V3M8 12v3m8-3v3',
  copy: 'M8 8h13v13H8zM4 16H3V3h13v2',
  check: 'M3 12l6 6L21 5',
  exit: 'M10 3H3v18h7M8 12h13m-6-6 6 6-6 6',
  swap: 'M3 7h17l-5-5m6 15H4l5 5',
  play: 'M6 3l14 9-14 9z',
  invite: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0M19 5v8m-4-4h8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  gear: 'M12 2l9 5v10l-9 5-9-5V7zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  wordmark:
    'M1 1H49L57 9V32L50 38L58 45V68L49 77H1ZM19 16V31H39V16ZM19 46V62H40V46ZM64 1H113L121 9V40L111 49L124 77H104L92 50H82V77H64ZM82 16V35H103V16ZM129 1H181V17H147V31H176L170 46H147V61H181V77H129ZM185 77L204 1H233L252 77H233L230 62H207L204 77ZM210 47H227L219 12ZM257 10L266 1H306L314 9V28H296V17H275V61H296V50H314V69L306 77H266L257 68ZM321 1H339V30H357V1H375V77H357V46H339V77H321Z',
};
function artPath(key) {
  if (typeof Path2D === 'undefined' || !icons[key]) return null;
  if (!paths.has(key)) paths.set(key, new Path2D(icons[key]));
  return paths.get(key);
}
const T = {
  bg: '#0a1015',
  panel: '#19252e',
  line: '#31424e',
  accent: '#d0ff43',
  text: '#edf0e8',
  muted: '#a1b4c0',
  blue: '#98c9db',
  red: '#eb927e',
};
const cap = (s) => String(s || '').replace(/^./, (x) => x.toUpperCase()),
  clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const r = (x, y, w, h) => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h });
const SETTINGS = {
  Controls: [
    ['Look sensitivity', 'lookSensitivity', 0.5, 2, 0.05],
    ['ADS sensitivity', 'adsSensitivity', 0.35, 1.25, 0.05],
    ['Touch sensitivity', 'touchSensitivity', 0.5, 2, 0.05],
    ['Vertical sensitivity', 'controllerVerticalSensitivity', 0.5, 1.5, 0.05],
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
    edit: 'primary',
    lastEdit: 'primary',
    drawer: '',
    inspect: false,
    browse: false,
    settings: 'Controls',
    hostSection: 'Movement',
    weapon: 'assault',
    homePage: 0,
    maps: 'official',
    rosterPages: {},
    matchPages: {},
    streakSlot: 0,
    railOffsets: {},
    mapPage: 0,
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
    if (!quiet || active)
      box(
        x,
        paintY,
        w,
        paintH,
        primary ? T.accent : active ? '#22342d' : T.panel,
        active && !tab ? T.accent : '',
      );
    const c = primary ? T.bg : active ? T.accent : T.text;
    if (size > 0) size = Math.max(size, 10 / scale);
    ctx.font = `600 ${size}px Inter, Arial, sans-serif`;
    const tx = left ? x + 10 : x + Math.max(2, (w - ctx.measureText(label).width) / 2);
    if (['✎', '⚙', '↺'].includes(label)) controlIcon(label, x + w / 2, y + h / 2, c);
    else if (size > 0) text(label, tx, y + (h - size) / 2, size, c, w - (tx - x) - 2);
    if (n.dataset.hover === 'true' && !disabled && S.inputMode !== 'touch')
      box(x, paintY, w, paintH, primary ? '#ffffff39' : '#d9edff16');
    if (ui.activeElement === n && S.inputMode !== 'touch') {
      const padFocus = S.inputMode === 'controller';
      if (padFocus) {
        ctx.strokeStyle = '#030b10';
        ctx.lineWidth = 5;
        ctx.strokeRect(x + 3, paintY + 3, w - 6, paintH - 6);
      }
      ctx.strokeStyle = T.text;
      ctx.lineWidth = padFocus ? 2.5 : 1;
      ctx.strokeRect(x + 3, paintY + 3, w - 6, paintH - 6);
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
  function editSection(id) {
    state.inspect = false;
    state.drawer = '';
    state.edit = id;
    if (['primary', 'secondary', 'tactical', 'lethal'].includes(id)) state.lastEdit = id;
    preview.reset(id === 'primary' || id === 'secondary' ? 'weapon' : 'equipment');
  }
  function link(id, label, x, y, w, h, action, opts = {}) {
    return button(id, label, x, y, w, h, action, { quiet: true, ...opts });
  }

  function img(key, x, y, w, h, cover = true, alpha = 1) {
    let im = images.get(key);
    if (!im) {
      im = new Image();
      im.src = new URL('./menu-assets/' + key + '?v=' + APP_VERSION, import.meta.url).href;
      images.set(key, im);
    }
    if (!im.complete || !im.naturalWidth) return;
    const z = cover ? Math.max(w / im.width, h / im.height) : Math.min(w / im.width, h / im.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = alpha;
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
    if (surface !== screen || !S) return null;
    let page;
    if (state.pending) page = state.pending.kind === 'weapons' ? 'picker' : 'confirm';
    else if (state.resultsOpen) page = 'results';
    else if (screen.id === 'settingsPanel') page = state.hud ? 'hud' : 'settings-' + state.settings;
    else if (screen.id === 'adminPanel') page = S.rosterOnly ? 'roster' : state.hostSection;
    else if (screen.id === 'lobbyScreen') page = state.page === 'cheats' ? state.hostSection : state.page;
    else if (screen.id === 'menu') page = state.browse ? 'rooms' : 'home';
    else page = screen.id;
    if (page === 'loadout' || page === 'loadoutPanel')
      page += '-' + state.edit + '-' + (state.drawer || 'main');
    const preferred = {
      confirm: 'confirm-stay',
      picker: 'host-weapon-' + state.weapon,
      match: 'mode-' + S.mode,
      map: state.maps === 'mine' ? 'maps-mine' : 'map-' + S.map,
      Bots: 'skill-' + S.botConfig?.difficulty,
      Movement: 'slider-host-setRunSpeed',
      Health: 'slider-host-setRegenDelay',
      Weapons: 'weapon-picker',
      Players: 'godMode-' + S.selfId,
    };
    return {
      scope: screen.id + ':' + page,
      preferred: preferred[page],
      modal: page === 'confirm' || page === 'picker',
    };
  }
  function hostTabs() {
    const tabs = S.inLobby
      ? [
          ['match', 'Rules'],
          ['map', 'Map'],
        ]
      : [];
    if (!gameModeSpec(S.mode).cooperative && (S.inLobby || S.mode !== 'infection'))
      tabs.push(['Bots', 'Bots']);
    return tabs.concat(['Movement', 'Health', 'Weapons', 'Players'].map((name) => [name, name]));
  }
  function openHost(tab) {
    if (!S.host) return;
    if (tab === 'match' || tab === 'map') return go(tab);
    if (S.inLobby && state.page !== 'cheats') go('cheats');
    state.hostSection = tab;
  }
  function go(page) {
    state.pending = null;
    state.page = page;
    editSection(state.lastEdit);
    adapter.page(page);
    if (page === 'cheats') {
      state.hostSection = 'Movement';
      adapter.hostBegin();
    }
    if (page === 'map') state.maps = S.map === 'custom-map' ? 'mine' : 'official';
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
    if (state.hud) {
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
    if (screen.id === 'lobbyScreen' && !['players', 'loadout'].includes(state.page) && !state.pending) {
      go('players');
      return;
    }
    if (screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout')) {
      if (state.drawer) {
        state.drawer = '';
        return;
      }
      if (state.inspect) {
        state.inspect = false;
        preview.reset(['primary', 'secondary'].includes(state.edit) ? 'weapon' : 'equipment');
        return;
      }
    }
    if (state.pending) {
      state.pending = null;
      return;
    }
    if (screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout')) {
      if (state.edit === 'streaks') {
        editSection(state.lastEdit);
        return;
      }
      if (state.edit === 'classes' && !S.inMatch) {
        editSection(state.lastEdit);
        return;
      }

      if (screen.id === 'loadoutPanel' && S.inMatch && state.edit !== 'classes') {
        editSection('classes');
        return;
      }
      if (screen.id === 'lobbyScreen') {
        go('players');
        return;
      }
    }
    if (screen.id === 'settingsPanel') adapter.closeSettings();
    else if (screen.id === 'adminPanel') adapter.closeAdmin();
    else if (screen.id === 'loadoutPanel') adapter.closeLoadout();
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
    state.railOffsets = {};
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
      'Rotate ' + (WEAPON_SPECS[id]?.name || EQUIPMENT_SPECS[id]?.name || id) + ' preview',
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
    return slot === 'optic' ? 'IRON SIGHTS' : ['muzzle', 'underbarrel'].includes(slot) ? 'NONE' : 'FACTORY';
  }
  function selectionRail(key, items, selected, x, y, w, h, drawItem, limitCols = 0) {
    const gap = limitCols ? 6 : 7,
      columns = limitCols || Math.min(w < 445 ? 2 : 3, Math.max(1, items.length)),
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
    const offset = (state.railOffsets[key] = clamp(state.railOffsets[key], 0, max));
    railInfo = { key, items, pitch, max, x, y, w, h, nodes: [] };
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
          drag = { x: e.clientX, offset: state.railOffsets[n._rail.key] || 0, moved: false };
        });
        n.addEventListener('pointermove', (e) => {
          if (!drag) return;
          const d = (e.clientX - drag.x) / scale;
          if (Math.abs(e.clientX - drag.x) > 7) {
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
              state.railOffsets[a.key] = clamp(
                Math.round(state.railOffsets[a.key] / a.pitch) * a.pitch,
                0,
                a.max,
              );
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
            (state.railOffsets[n._rail.key] || 0) + (Math.sign(e.deltaX || e.deltaY) * n._rail.pitch) / scale,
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
    if (max > 0 && !limitCols) {
      const width = (w * w) / (w + max);
      box(x, y + h + 3, w, 2, T.line);
      box(x + (offset / (w + max)) * w, y + h + 3, width, 2, T.accent);
    }
  }
  function moveRailFocus(dx, dy) {
    const active = ui.activeElement,
      a = active?._rail,
      info = railInfo;
    if (!dx || dy || !info || a?.key !== info.key || !visible()) return false;
    const i = clamp(a.i + Math.sign(dx), 0, info.nodes.length - 1),
      left = i * info.pitch,
      right = left + info.pitch - 7;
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
    mark(n, physical(r(x, y, w, h)));
    hit(n, physical(r(x, y, w, h)));
    y += trackY;
    const at = x + (w * (n._value - min)) / (max - min);
    box(x, y + h / 2 - 1, w, 3, T.line);
    box(x, y + h / 2 - 1, at - x, 3, T.accent);
    ctx.beginPath();
    ctx.arc(at, y + h / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = T.accent;
    ctx.fill();
    y -= trackY;
    if (ui.activeElement === n && S.inputMode === 'controller') {
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = n.classList.contains('controller-editing') ? T.accent : T.text;
      ctx.strokeRect(x - 3, y + (h - originalHeight) / 2 + 2, w + 6, originalHeight - 4);
      ctx.restore();
    }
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
  const test = { duration: 30, target: 60, index: 0, clearUntil: 0 };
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
  function drawMenu(vp) {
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
              ? 'cheats'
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
        if (on) box(x + i * d + 5, y + 45, d - 10, 3, accent);
      });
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
    function strip(key, items, selected, x, y, w, h, paint) {
      const maxCols = Math.max(2, Math.floor(w / 118)),
        arrows = items.length > maxCols;
      const room = w - (arrows ? 104 : 0),
        cols = Math.min(items.length, Math.max(2, Math.floor(room / 112)));
      const gap = 6,
        pitch = (room + gap) / cols,
        limit = Math.max(0, (items.length - cols) * pitch);
      const railKey = key + '@' + Math.round(w);
      if (state.railOffsets[railKey] === undefined) {
        const i = items.findIndex((item) => item.id === selected);
        state.railOffsets[railKey] = clamp(Math.floor(Math.max(i, 0) / cols) * cols * pitch, 0, limit);
      }
      if (arrows)
        for (const dir of [-1, 1]) {
          const offset = state.railOffsets[railKey];
          b(
            'step-' + key + dir,
            dir === 1 ? '›' : '‹',
            dir === 1 ? x + w - 48 : x,
            y,
            48,
            () => {
              state.railOffsets[railKey] = clamp(offset + dir * cols * pitch, 0, limit);
            },
            {
              size: 23,
              disabled: dir === 1 ? offset >= limit - 0.1 : offset < 0.1,
              ariaLabel: dir === 1 ? 'More choices' : 'Previous choices',
            },
            h,
          );
        }
      selectionRail(railKey, items, selected, x + (arrows ? 52 : 0), y, room, h, paint, cols);
    }
    function glyph(key, x, y, size = 20, color = T.text) {
      const path = artPath(key);
      if (!path) return;
      ctx.save();
      ctx.translate(x - size / 2, y - size / 2);
      ctx.scale(size / 24, size / 24);
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = color;
      ctx.stroke(path);
      ctx.restore();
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
      } else if (glass)
        box(x, y, w, height, danger ? '#301c21ed' : '#0e1a23ed', danger ? '#8b4642' : '#8099a850');
      const mid = y + height / 2,
        size = typeSize || (small ? 16 : primary ? 22 : 19),
        col = primary ? T.bg : danger ? '#ffa396' : T.text;
      if (key) glyph(key, primary ? x + w - 24 : x + (label ? 21 : w / 2), mid, small ? 18 : 21, col);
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
    function identity(x, width, id = 'profile') {
      b(id, '', x, 0, width, () => adapter.actions.editName(), {
        quiet: true,
        size: 0,
        ariaLabel: 'Change name: ' + S.name,
      });
      glyph('user', x + 17, 24, 18, muted);
      text(S.name, x + 34, 17, 13, T.text, width - 59);
      controlIcon('✎', x + width - 15, 24, muted);
    }
    function heading(title, width, action = back) {
      command('back', '', 'back', pad, 0, 48, action);
      text(title, pad + 55, 14, 21, T.text, width - 56, 'display', 700);
    }
    function joinCode(x, y, w, height) {
      if (S.code) {
        b(
          'code',
          S.code,
          x,
          y,
          w - 62,
          () => adapter.actions.enterCode(),
          { ariaLabel: 'Edit code ' + S.code },
          height,
        );
        b('connect', 'JOIN', x + w - 60, y, 60, () => adapter.actions.joinByCode(), {}, height);
      } else
        command('code', 'Join by code', 'room', x, y, w, () => adapter.actions.enterCode(), {
          height,
          glass: true,
          typeSize: w < 164 ? 15 : 18,
        });
    }
    function landing() {
      artBackground('cover.png', [
        [0, '#03080df5'],
        [0.44, '#040a1066'],
        [0.68, '#040a1000'],
      ]);
      const x = inset,
        w = Math.min(415, Math.max(308, W * 0.445)),
        pitch = clamp((H - 145) / 3, 51, 68),
        start = Math.min(H * 0.4, fy - pitch * 3 - 4),
        half = (w - 6) / 2,
        logoW = Math.min(w, ((start - 16) * 375) / 78);
      drawBrand(ctx, x, start - (logoW * 78) / 375 - (H < 335 ? 12 : 18), logoW);
      const profileW = Math.min(186, W - w - x - 56);
      box(W - profileW - 48, 0, profileW + 48, 48, '#07111bd9');
      identity(W - profileW - 48, profileW);
      command('Settings', '', 'settings', W - 48, 0, 48, () => adapter.openSettings());
      command('create', 'Host match', 'arrow', x, start, w, () => adapter.actions.createMatch(), {
        primary: true,
        height: pitch - 3,
        typeSize: 22,
      });
      command(
        'rooms',
        'Find match',
        'search',
        x,
        start + pitch,
        half,
        () => {
          state.browse = true;
          adapter.actions.refreshRooms();
        },
        { glass: true, height: pitch - 3, typeSize: half < 164 ? 15 : 18 },
      );
      joinCode(x + half + 6, start + pitch, half, pitch - 3);
      command(
        'practice',
        'Bot match',
        'bot',
        x,
        start + pitch * 2,
        w,
        () => adapter.actions.createMatch('practice'),
        { glass: true, height: pitch - 3 },
      );
      text('1 vs AI', x + w - 64, start + pitch * 2.5 - 8, 12, muted, 60);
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
      const rooms = adapter.liveRooms(),
        discovery = adapter.roomBrowser?.() || {};
      const count = Math.max(1, Math.floor(space / 52));
      if (state.roomPageKey !== discovery.pageKey) {
        state.roomPageKey = discovery.pageKey;
        offsets.set('rooms', discovery.pageAtEnd ? Math.max(0, Math.ceil(rooms.length / count) - 1) : 0);
      }
      const x = pad,
        w = full,
        pitch = space / count;
      box(0, 0, W, 48, '#101b24');
      box(0, fy - 2, W, 52, '#101b24');
      joinCode(pad, fy, 176, 48);
      command('create', 'Host match', 'arrow', W - pad - 175, fy, 175, () => adapter.actions.createMatch(), {
        primary: true,
      });
      command('back', '', 'back', x, 0, 48, back);
      text('OPEN MATCHES', x + 56, 14, 21, T.text, w - 215, 'display');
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
          discovery.status || S.status || 'Enter a room code or host a match below.',
          x + 62,
          top + space * 0.45 + 6,
          w - 70,
          13,
          muted,
          2,
        );
      }
      rooms.slice(index * count, (index + 1) * count).forEach((room, i) => {
        const y = top + i * pitch,
          mid = y + pitch / 2,
          right = x + w,
          actionX = right - 78;
        b(
          'room-' + i,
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
      const hint = editor.blocked
        ? 'Move to an open spot'
        : !fitted
          ? 'Layout needs more room'
          : w < 620
            ? 'Drag to move'
            : 'Drag a button to move it';
      const hintW = editor.blocked || !fitted ? 180 : w < 620 ? 85 : 160;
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
      const x = inset,
        width = W - 2 * x,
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
        ...(S.mode === 'infection' ? [] : [['pause-loadout', 'Loadout', 'kit', () => adapter.openLoadout()]]),
        ['pause-settings', 'Settings', 'settings', () => adapter.openSettings()],
      ];
      if (S.canSwitchTeam)
        personal.push([
          'pause-team',
          S.teamSwitchLabel || 'Switch team',
          'swap',
          () => adapter.actions.switchTeam(),
        ]);
      const room = [
        ['pause-players', 'Players', 'players', () => adapter.actions.openPlayerRoster()],
        ['pause-invite', 'Invite  ·  ' + S.room, 'invite', () => adapter.actions.copyInvite()],
      ];
      if (S.host)
        room.push(['pause-cheats', 'Host options', 'gear', () => adapter.actions.showHostOptions()]);
      const rows = Math.max(personal.length, room.length),
        pitch = clamp((space - 23) / rows, 50, 62),
        y = top + Math.max(0, (space - pitch * rows - 23) * 0.5);
      function section(label, items, left) {
        text(label, left + 2, y, 11, muted, half);
        items.forEach(([id, title, key, act], i) =>
          command(id, title, key, left, y + 18 + i * pitch, half, act, { glass: true, height: pitch - 2 }),
        );
      }
      section('PLAYER', personal, x);
      section('MATCH', room, right);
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
      command(
        'pause-resume',
        'Resume',
        'play',
        x + width - Math.min(242, half),
        fy,
        Math.min(242, half),
        () => adapter.actions.resumeFromGesture(),
        { primary: true },
      );
    }
    function staging() {
      const spec = gameModeSpec(S.mode),
        grouped = spec.teamBased && !spec.cooperative && S.mode !== 'infection',
        teams = grouped ? ['blue', 'red'] : ['ffa'],
        rows = teams.map((t) => S.roster.filter((p) => !grouped || p.team === t)),
        edit = S.host && !spec.cooperative;
      artBackground(S.map === 'custom-map' ? 'cover.png' : 'world-' + S.map + '.jpg', [
        [0, '#030912cc'],
        [0.44, '#040c1444'],
        [1, '#04101991'],
      ]);
      box(0, 0, W, 49, '#08121bef');
      box(0, fy - 3, W, 53, '#08121bef');
      heading('LOBBY', 138);
      const inviteW = small ? 122 : 178,
        inviteX = W - pad - 48 - inviteW,
        nameW = Math.min(178, inviteX - pad - 142);
      identity(inviteX - nameW - 4, nameW, 'lobby-name');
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
      command('Settings', '', 'settings', W - pad - 48, 0, 48, () => adapter.openSettings());
      const margin = small ? pad : inset,
        gap = small ? 8 : 18,
        totalW = W - margin * 2,
        left = Math.floor(totalW * (grouped ? 0.31 : 0.38)),
        rightW = totalW - left - gap,
        panelX = margin + left + gap,
        cardW = grouped ? (rightW - 6) / 2 : rightW;
      const note = S.spawnProblem || S.lobbyStatus;
      const avail = Math.max(152, space - (note ? 28 : 0)),
        cardH = Math.min(78, (avail - (edit ? 54 : 4)) / 2),
        baseY = end - avail,
        cardY = baseY + (avail - (2 * cardH + (edit ? 54 : 4))) / 2;
      if (note) wrap(note, margin, top, totalW, 11, S.spawnProblem ? T.red : accent, 2);
      function setup(id, title, value, y, action) {
        b(id, '', margin, y, left, action, { size: 0, ariaLabel: title + ': ' + value }, cardH);
        box(margin, y, 3, cardH, accent);
        text(title, margin + 12, y + cardH / 2 - 18, 10, muted, left - 23);
        text(
          value.toUpperCase(),
          margin + 12,
          y + cardH / 2 - 2,
          small ? 16 : 19,
          T.text,
          left - 40,
          'display',
        );
        glyph('next', margin + left - 16, y + cardH / 2, 16, accent);
      }
      setup('tab-match', 'MODE & RULES', left < 213 ? spec.short : spec.name, cardY, () => go('match'));
      setup('tab-map', 'MAP', S.mapName, cardY + cardH + 4, () => go('map'));
      if (edit)
        b(
          'difficulty',
          'Bots  ·  ' + cap(S.rules.difficulty) + '  ›',
          margin,
          cardY + 2 * cardH + 8,
          left,
          () => openHost('Bots'),
          { ariaLabel: 'Configure bots, difficulty ' + S.rules.difficulty },
        );
      const total = Math.max(...rows.map((list) => list.length)),
        capacity = Math.max(1, Math.floor((avail - 48 - (edit ? 48 : 0)) / 24)),
        split = !grouped && total > capacity && cardW >= 338,
        count = capacity * (split ? 2 : 1),
        paged = total > count,
        visible = Math.max(1, Math.min(capacity, Math.ceil(total / (split ? 2 : 1)))),
        height = Math.min(avail, Math.max(2 * cardH + (edit ? 54 : 4), 48 + (edit ? 48 : 0) + visible * 32)),
        y = baseY + (avail - height) / 2,
        pitch = Math.min(36, (height - 48 - (edit ? 48 : 0)) / visible),
        startW = small ? 114 : 162,
        startX = W - margin - startW,
        start = pages('roster', total, count, startX - 150, fy);
      const actions = [['tab-loadout', 'Loadout', 'kit', () => go('loadout')]];
      if (S.host) actions.push(['tab-cheats', 'Host options', 'gear', () => go('cheats')]);
      if (S.lastResult) actions.push(['last-results', 'Results', 'players', openResults]);
      const actionWidth = Math.min(160, (startX - margin - (paged ? 154 : 4)) / actions.length);
      actions.forEach(([id, label, key, act], i) => {
        const x = margin + actionWidth * i;
        if (actionWidth < 140)
          b(id, label, x, fy, actionWidth - 2, act, { quiet: true, size: actionWidth < 86 ? 11 : 13 });
        else command(id, label, key, x, fy, actionWidth, act, { typeSize: 17 });
        if (i) line(x, fy + 13, x, fy + 35);
      });
      if (state.resultsReturnFocus) {
        state.resultsReturnFocus = false;
        if (S.inputMode !== 'touch') controls.get(screen.id + ':last-results')?.focus();
      }
      if (S.host)
        command('start', 'Start', 'arrow', startX, fy, startW, () => adapter.actions.startMatch(), {
          primary: true,
          disabled: !S.canStart,
        });
      else text('Waiting for host', startX, fy + 17, 12, accent, startW);
      teams.forEach((t, k) => {
        const x = panelX + k * (cardW + 6),
          w = cardW,
          tone = grouped ? (k ? '#ff9979' : '#82d6ff') : accent,
          name = grouped ? (k ? 'BRAVO' : 'ALPHA') : spec.cooperative ? 'OPERATORS' : 'PLAYERS';
        box(x, y, w, height, '#071019e8');
        box(x, y, w, 3, tone);
        text(name, x + 10, y + 15, small ? 17 : 20, tone, w - 84, 'display');
        if (grouped) {
          if (S.team === t)
            text(w < 192 ? 'YOU' : 'YOUR TEAM', x + w - (w < 192 ? 38 : 81), y + 18, 11, accent, 80);
          else
            b('team-' + t, 'JOIN  ›', x + w - 75, y, 75, () => adapter.team(t), {
              quiet: true,
              ariaLabel: 'Join ' + name,
            });
        } else text(total, x + w - 36, y + 15, 18, tone, 32, 'display');
        const col = split ? w / 2 : w;
        rows[k].slice(start, start + count).forEach((p, i) => {
          const px = x + Math.floor(i / visible) * col,
            py = y + 48 + (i % visible) * pitch;
          const role = p.bot ? 'AI' : p.owner ? 'HOST' : p.admin ? 'ADMIN' : p.self ? 'YOU' : '';
          if (p.self) box(px, py, col, pitch, '#caff4514');
          line(px + 8, py, px + col - 8, py, '#ffffff20');
          glyph(p.bot ? 'bot' : 'user', px + 16, py + pitch / 2, 14, tone);
          text(
            p.bot ? p.name.replace(/^(ALPHA|BRAVO) /, '') : p.name,
            px + 30,
            py + pitch / 2 - 7,
            13,
            p.self ? accent : T.text,
            col - (role ? 79 : 36),
          );
          text(role, px + col - 44, py + pitch / 2 - 5, 10, muted, 43);
        });
        if (edit) {
          const qty = S.rules[t + 'Bots'] || 0,
            by = y + height - 48;
          line(x, by, x + w, by, '#ffffff33');
          text('BOTS', x + 9, by + 18, 11, muted, w - 124);
          for (const d of [-1, 1])
            b(
              (d < 0 ? 'bots-minus-' : 'bots-plus-') + t,
              d < 0 ? '−' : '+',
              x + w - (d < 0 ? 120 : 48),
              by,
              48,
              () => adapter.bots(t, d),
              {
                quiet: true,
                size: 21,
                disabled: d < 0 ? qty <= 0 : qty >= (grouped ? MAX_BOTS_PER_TEAM : MAX_MATCH_BOTS),
                ariaLabel: (d < 0 ? 'Remove ' : 'Add ') + name + ' bot',
              },
            );
          text(qty, x + w - 66, by + 16, 16, T.text, 22);
        }
      });
    }
    function armScreen() {
      const slot = state.edit,
        classes = slot === 'classes',
        gear = slot === 'tactical' || slot === 'lethal';
      const sections = [
        ['primary', 'Primary'],
        ['secondary', small ? 'Sidearm' : 'Secondary'],
        ['tactical', 'Tactical'],
        ['lethal', 'Lethal'],
      ];
      if (!S.inMatch && S.mode !== 'infection') sections.push(['streaks', 'Streaks']);
      const classW = small ? 83 : 142,
        doneW = small ? 75 : 109;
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
      b(
        'choose-class',
        classes ? 'Edit kit' : 'Classes  ›',
        48,
        0,
        classW,
        () => editSection(classes ? state.lastEdit : 'classes'),
        { active: classes, ariaLabel: classes ? 'Edit current class' : 'Change class' },
      );
      tabs(sections, slot, 48 + classW, 0, W - 48 - classW - doneW, editSection, 'edit-');
      command(
        'done',
        'Done',
        small ? '' : 'check',
        W - doneW,
        0,
        doneW,
        () => (lobby ? go('players') : adapter.closeLoadout()),
        { primary: true },
      );
      const end = H - 6,
        space = end - top;
      if (classes) {
        const cw = (full + 5) / S.classes.length;
        S.classes.forEach((item, i) => {
          const x = pad + i * cw,
            w = cw - 5,
            on = item.id === (S.inMatch ? S.playClass : lobby ? S.startingClass : S.currentClass);
          const desc = on
            ? S.pendingClass && S.inMatch
              ? 'Queued'
              : 'Equipped'
            : S.inMatch && !S.godMode
              ? 'Next spawn'
              : 'Equip';
          b(
            'class-' + item.id,
            '',
            x,
            top,
            w,
            () => {
              adapter.chooseClass(item.id);
              if (!S.inMatch) editSection(state.lastEdit);
            },
            { active: on, ariaLabel: desc + ' ' + item.name },
            space - 52,
          );
          text(item.name, x + 7, top + 8, small ? 12 : 15, on ? accent : T.text, w - 12, 'display', 700);
          thumb(
            'weapon',
            item.primaryWeapon,
            item.primaryAttachments,
            x + 4,
            top + 30,
            w - 8,
            Math.min(96, space - 132),
          );
          text(WEAPON_SPECS[item.primaryWeapon]?.short, x + 7, end - 96, 12, T.text, w - 12);
          text(desc.toUpperCase(), x + 7, end - 75, 10, on ? accent : muted, w - 12);
          b('customize-' + item.id, 'Edit', x, end - 48, w - 48, () => editClass(item.id), {
            ariaLabel: 'Edit ' + item.name,
          });
          b('rename-' + item.id, '✎', x + w - 48, end - 48, 48, () => adapter.rename(item.id), {
            quiet: true,
            ariaLabel: 'Rename ' + item.name,
          });
        });
      } else if (slot === 'streaks') {
        tabs(
          [0, 1, 2].map((i) => [i, KILLSTREAK_SPECS[S.streaks[i]]?.short || 'Slot ' + (i + 1)]),
          state.streakSlot,
          pad,
          top,
          full,
          (i) => (state.streakSlot = i),
          'streak-slot-',
        );
        const cw = (full + 4) / KILLSTREAK_ORDER.length;
        KILLSTREAK_ORDER.forEach((id, j) => {
          const spec = KILLSTREAK_SPECS[id],
            i = S.streaks.indexOf(id);
          cell(
            'streak-' + id,
            spec.short,
            spec.kills + ' kills' + (i >= 0 ? ' · ' + (i + 1) : ''),
            pad + j * cw,
            top + 54,
            cw - 4,
            space - 104,
            () => {
              if (i >= 0) state.streakSlot = i;
              else if (adapter.streakReplace(state.streakSlot, id))
                state.streakSlot = adapter.snapshot().streaks.indexOf(id);
            },
            { active: i >= 0, disabled: S.streakLocked },
          );
        });
        wrap(
          KILLSTREAK_SPECS[S.streaks[state.streakSlot]]?.description || 'Choose a slot, then a reward.',
          pad,
          end - 42,
          full,
          13,
          muted,
          2,
        );
      } else {
        const kind = gear ? 'equipment' : 'weapon',
          id = S.loadout[gear ? slot : slot + 'Weapon'],
          a = gear ? {} : S.loadout[slot + 'Attachments'] || {};
        const ids = gear
          ? slot === 'tactical'
            ? TACTICAL_EQUIPMENT
            : LETHAL_EQUIPMENT
          : slot === 'primary'
            ? PRIMARY_WEAPONS
            : SECONDARY_WEAPONS;
        const parts = gear
          ? []
          : ['stock', 'optic', 'magazine', 'underbarrel', 'barrel', 'muzzle'].filter(
              (k) => attachmentOptionsForWeapon(id, k).length,
            );
        const part = parts.includes(state.drawer) ? state.drawer : '',
          idx = ids.indexOf(id),
          name = (gear ? EQUIPMENT_SPECS : WEAPON_SPECS)[id].name;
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
          const choices = [{ id: '', name: stockLabel(id, part) }, ...attachmentOptionsForWeapon(id, part)];
          const count = Math.max(2, Math.floor(sw / 135)) * Math.max(1, Math.floor((space - 55) / 66));
          const start = pages('part-' + id + part, choices.length, count, pad + sw - 144, top);
          command('close-part', cap(part), 'back', pad, top, sw - 148, () => (state.drawer = ''));
          const visible = choices.slice(start, start + count),
            maxCols = Math.max(2, Math.floor(sw / 135)),
            cols = Math.ceil(visible.length / Math.ceil(visible.length / maxCols)),
            cw = sw / cols,
            rh = (space - 53) / Math.ceil(visible.length / cols);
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
                adapter.equip({ [slot + 'Attachments']: atts });
                state.drawer = '';
              },
              { active: on, ariaLabel: item.name },
              rh - 4,
            );
            if (k || !['muzzle', 'underbarrel'].includes(part))
              thumb('part', id, atts, x + 6, y + 4, cw - 16, rh - 33, part);
            else line(x + cw * 0.4, y + rh * 0.36, x + cw * 0.6, y + rh * 0.36, muted, 2);
            text(item.name, x + 7, y + rh - 24, small ? 11 : 13, on ? accent : T.text, cw - 17);
          });
          return;
        }
        const titleSize = small ? 24 : 33;
        text(S.className.toUpperCase(), pad + 10, top + 2, 10, accent, sw - (state.inspect ? 165 : 68));
        text(name, pad + 9, top + 15, titleSize, T.text, sw - (state.inspect ? 165 : 68), 'display', 700);
        if (state.inspect) previewTools(kind, pad + sw - 152, top, 152);
        else command('inspect', '', 'search', pad + sw - 48, top, 48, inspect);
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
        const gap = sw / ids.length;
        const specs = gear ? EQUIPMENT_SPECS : WEAPON_SPECS;
        ids.forEach((k, i) => {
          const x = pad + i * gap;
          const selected = k === id;
          b(
            'item-' + k,
            specs[k].short || specs[k].name,
            x,
            end - 48,
            gap,
            () => {
              if (!selected) select(i - idx);
            },
            {
              size: small ? 11 : 13,
              active: selected,
              quiet: !selected,
              tab: true,
              ariaLabel: specs[k].name,
            },
          );
          if (selected) box(x + 3, end - 3, gap - 6, 3, accent);
        });
        // Snap projected anchors apart only where touch targets would collide.
        const fallback = {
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
          for (const part of parts) {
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
    if (state.pending) {
      const pending = state.pending;
      if (pending.kind === 'weapons') {
        heading('SELECT WEAPON', full);
        const row = (H - top - 6) / 2;
        [PRIMARY_WEAPONS, SECONDARY_WEAPONS].forEach((ids, index) => {
          const y = top + index * row,
            w = (full + 6) / ids.length - 6,
            h = row - 29;
          text(index ? 'SECONDARY' : 'PRIMARY', pad, y + 3, 12, muted, full);
          ids.forEach((id, i) => {
            const x = pad + i * (w + 6),
              yy = y + 21,
              spec = WEAPON_SPECS[id],
              on = id === state.weapon;
            b(
              'host-weapon-' + id,
              '',
              x,
              yy,
              w,
              () => {
                state.weapon = id;
                state.pending = null;
              },
              { active: on, ariaLabel: spec.name },
              h,
            );
            img('weapon-' + id + '.png', x + 6, yy + 5, w - 12, h - 31, false);
            text(spec.short, x + 6, yy + h - 21, w < 95 ? 10 : 12, on ? accent : T.text, w - 12);
          });
        });
      } else {
        const w = Math.min(460, full),
          x = (W - w) / 2,
          y = (H - 180) / 2;
        box(x, y, w, 180, T.panel, T.line);
        text(pending.title, x + 16, y + 16, 21, T.text, w - 32);
        wrap(pending.detail, x + 16, y + 52, w - 32, 14, muted, 3);
        b('confirm-stay', 'Cancel', x + 12, y + 119, (w - 32) / 2, () => (state.pending = null), {
          primary: true,
        });
        b(
          pending.id || 'confirm-reset',
          pending.label || 'Reset',
          x + w / 2 + 4,
          y + 119,
          (w - 32) / 2,
          () => {
            state.pending = null;
            pending.run();
          },
        );
      }
      ctx.restore();
      return true;
    }
    if (homeScreen || pauseScreen || arm || (lobby && page === 'players')) {
      if (homeScreen) {
        if (state.browse) roomList();
        else landing();
      } else if (pauseScreen) matchPause();
      else if (arm) armScreen();
      else staging();
      ctx.restore();
      return true;
    }
    box(0, 0, W, 49, '#10181d');
    line(0, 49, W, 49);
    box(0, fy - 2, W, 52, '#10181d');
    line(0, fy - 2, W, fy - 2);
    const actionW = small ? 104 : 146,
      free = full - actionW - 6;
    if (S.host && (hostOptions || (lobby && ['match', 'map'].includes(page)))) {
      const titleW = small ? 48 : 118;
      if (small) command('back', '', 'back', pad, 0, 48, back);
      else if (S.inputMode === 'controller') {
        command('back', '', 'back', pad, 0, 48, back);
        text('LB / RB', pad + 50, 10, 12, T.text, 64);
        text('TABS', pad + 50, 26, 10, muted, 64);
      } else heading('HOST', titleW);
      tabs(
        hostTabs(),
        hostOptions ? state.hostSection : page,
        pad + titleW,
        0,
        full - titleW,
        openHost,
        'section-',
      );
    } else if (settingsScreen) {
      const titleW = small ? 48 : 156;
      if (small) command('back', '', 'back', pad, 0, 48, back);
      else heading('SETTINGS', titleW);
      tabs(
        ['Controls', 'Audio', 'Display', 'Benchmark', 'Diagnostics'].map((v) => [v, v]),
        state.settings,
        pad + titleW,
        0,
        full - titleW,
        (v) => (state.settings = v),
        'section-',
      );
    } else if (liveRoster) {
      heading('PLAYERS', 200);
      text(S.mapName + '   /   ' + S.room, pad + 204, 18, 12, muted, full - 204);
    } else {
      heading('MATCH SETUP', 184);
      tabs(
        [
          ['match', 'Mode & rules'],
          ['map', 'Map'],
        ],
        page,
        pad + 185,
        0,
        full - 185,
        go,
        'tab-',
      );
    }
    if (!(settingsScreen && state.settings === 'Benchmark'))
      command('done', liveRoster ? 'Back' : 'Done', 'check', W - pad - actionW, fy, actionW, back, {
        primary: true,
      });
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
        const edit = S.host && !spec.cooperative && !infection;
        const num = rows.filter((p) => p.bot).length;
        const tw = wide - (edit ? 141 : 0);
        const tone = grouped ? (k ? '#ff9979' : '#82d6ff') : accent;
        box(x, top, wide, space, '#101b24');
        box(x, top, wide, 2, tone);
        text(name.toUpperCase(), x + 8, top + 15, 18, tone, tw - 10, 'display');
        if (edit) {
          const adjust = (d) => adapter.liveBots(t, d);
          b('bots-minus-' + t, '−', x + wide - 138, top, 48, () => adjust(-1), {
            size: 20,
            disabled: num <= 0,
            ariaLabel: 'Remove ' + name + ' bot',
          });
          text(num + ' AI', x + wide - 85, top + 17, 12, T.text, 36);
          b('bots-plus-' + t, '+', x + wide - 48, top, 48, () => adjust(1), {
            size: 20,
            disabled: num >= (grouped ? MAX_BOTS_PER_TEAM : MAX_MATCH_BOTS),
            ariaLabel: 'Add ' + name + ' bot',
          });
        }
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
      if (S.canSwitchTeam)
        b('roster-team', S.teamSwitchLabel || 'Switch team', pad, fy, Math.min(245, free - pager), () =>
          adapter.actions.switchTeam(),
        );
    } else if (page === 'match') {
      const modes = ['tdm', 'ffa', 'infection', 'zombies', 'moon', 'sandbox'].map((id) => GAME_MODES[id]),
        spec = gameModeSpec(S.mode),
        left = Math.floor(full * 0.57);
      const cols = 2,
        cw = left / cols,
        rh = space / Math.ceil(modes.length / cols);
      modes.forEach((m, i) => {
        const x = pad + (i % cols) * cw,
          y = top + Math.floor(i / cols) * rh;
        const on = m.id === S.mode;
        b(
          'mode-' + m.id,
          '',
          x,
          y,
          cw - 5,
          () => adapter.mode(m.id),
          { active: on, disabled: !S.host, ariaLabel: m.name },
          rh - 4,
        );
        const descriptions = {
          tdm: 'Two teams',
          ffa: 'Solo competition',
          infection: 'Survive or infect',
          zombies: 'Co-op survival',
          moon: 'Free for all on the Moon',
          sandbox: 'Practice without limits',
        };
        const label = cw < 169 && m.name.length > 13 ? m.short : m.name;
        const detail = rh > 65;
        if (on) box(x, y + 6, 4, rh - 16, accent);
        text(
          label,
          x + 11,
          y + rh / 2 - (detail ? 19 : 10),
          cw < 169 ? 16 : 18,
          on ? accent : T.text,
          cw - 22,
          'display',
        );
        if (detail)
          text(label === m.name ? descriptions[m.id] : m.name, x + 11, y + rh / 2 + 5, 11, muted, cw - 23);
      });
      const x = pad + left + 6,
        w = full - left - 6;
      if (S.mode === 'infection') {
        text('INFECTION', x, top + 8, 19, accent, w);
        wrap(
          INFECTION.rounds +
            ' rounds · ' +
            Math.round(INFECTION.roundMs / 60000) +
            ' min each. Prepare for ' +
            Math.round(INFECTION.buyMs / 1000) +
            's. Survive the timer or infect every survivor.',
          x,
          top + 46,
          w,
          14,
          T.text,
          6,
        );
      } else {
        if (['team', 'player'].includes(spec.scoreType)) {
          [
            ['scoreLimit', 'Score', 5, 100, 5],
            ['timeLimit', 'Minutes', 2, 30, 1],
          ].forEach(([key, label, min, max, inc], i) => {
            const v = S.rules[key],
              y = top + (i * (space - 48)) / 2;
            box(x, y, w, 48, '#101b24');
            text(label + '   ' + v, x + 8, y + 16, 13, T.text, w - 110);
            for (const d of [-1, 1])
              b(
                key + d,
                d < 0 ? '−' : '+',
                x + w - (d < 0 ? 100 : 48),
                y,
                48,
                () => adapter.rule(key, clamp(v + d * inc, min, max)),
                {
                  size: 20,
                  disabled: !S.host || (d < 0 ? v <= min : v >= max),
                  ariaLabel: (d < 0 ? 'Decrease ' : 'Increase ') + label,
                },
              );
          });
        } else
          wrap(
            spec.cooperative
              ? 'Survive waves together. Players return at the next wave.'
              : 'Open play without score or time limits.',
            x,
            top + 18,
            w,
            14,
            T.text,
            4,
          );
        b(
          'minimap',
          'Minimap   ·   ' + cap(S.rules.minimap) + '   ›',
          x,
          end - 48,
          w,
          () => adapter.rule('minimap', next(['standard', 'all', 'directional'], S.rules.minimap)),
          { disabled: !S.host },
        );
      }
      text(
        S.host
          ? 'At match start   ·   ' + spec.short + '   /   ' + S.mapName
          : 'Only the host can change match rules.',
        pad + 5,
        fy + 17,
        12,
        muted,
        free - 10,
      );
    } else if (page === 'map') {
      const lunar = S.mode === 'moon',
        library = S.host && !lunar,
        mine = library && state.maps === 'mine';
      if (!library)
        text(
          lunar ? 'Moon Deathmatch uses the Lunar Outpost.' : 'Only the host can change maps.',
          pad,
          fy + 17,
          12,
          muted,
          free,
        );
      else
        tabs(
          [
            ['official', 'Official'],
            ['mine', 'My maps'],
          ],
          state.maps,
          pad,
          fy,
          Math.min(230, free - 202),
          (id) => {
            state.maps = id;
            offsets.set('maps', 0);
            if (id === 'mine') adapter.refreshMaps();
          },
          'maps-',
        );
      const items = mine ? S.maps : S.mode === 'moon' ? ['moon'] : ['highlands', 'depot', 'yard', 'rig'];
      const count = mine && small ? 3 : 4,
        start = pages('maps', items.length, count, pad + free - 144, fy);
      const cw = (full + 6) / Math.min(count, Math.max(1, items.length));
      items.slice(start, start + count).forEach((item, i) => {
        const x = pad + i * cw,
          w = cw - 6,
          on = mine ? S.selectedMap === item.id : S.map === item;
        if (mine) {
          cell(
            'saved-map-' + item.id,
            item.name,
            'Revision ' + (item.revision || 'Draft'),
            x,
            top,
            w,
            space - (on && S.host ? 53 : 0),
            () => adapter.savedMap(item),
            { active: on, disabled: !S.host },
          );
          if (on && S.host)
            ['Edit', 'Delete'].forEach((a, j) =>
              b('map-' + a, a, x + (j * w) / 2, end - 48, w / 2 - 2, () =>
                a === 'Edit' ? adapter.actions.editMap() : adapter.actions.openMapDeleteConfirm(),
              ),
            );
        } else {
          img('world-' + item + '.jpg', x, top, w, space);
          const fade = ctx.createLinearGradient(x, top, x, end);
          fade.addColorStop(0, '#080c1100');
          fade.addColorStop(0.52, '#080c1110');
          fade.addColorStop(1, '#060b10ff');
          box(x, top, w, space, fade, on ? accent : T.line);
          if (on) {
            box(x + 7, top + 7, 28, 28, accent);
            glyph('check', x + 21, top + 21, 18, T.bg);
          }
          text(
            item === 'moon' ? 'LUNAR OUTPOST' : item.toUpperCase(),
            x + 8,
            end - 34,
            small ? 15 : 19,
            on ? accent : T.text,
            w - 14,
            'display',
            700,
          );
          if (on) box(x, end - 3, w, 3, accent);
          b(
            'map-' + item,
            '',
            x,
            top,
            w,
            () => adapter.map(item),
            { quiet: true, disabled: !S.host, ariaLabel: 'Select ' + cap(item) },
            space,
          );
        }
      });
      if (mine && !items.length)
        text(S.mapsLoading ? 'Loading…' : 'No saved maps', pad, top + 14, 18, muted, full);
      if (library && (!mine || items.length <= count))
        b('new-map', 'Create map   ↗', pad + free - 142, fy, 142, () => adapter.actions.newMap());
      else if (library)
        b('new-map', '+', pad + free - 198, fy, 48, () => adapter.actions.newMap(), {
          ariaLabel: 'Create map',
        });
    } else if (settingsScreen || hostOptions) {
      const tab = settingsScreen ? state.settings : state.hostSection;
      let y = top;
      if (hostOptions && !S.host) text('Host access required', pad, top + 14, 16, muted, full);
      else if (settingsScreen && tab === 'Display') {
        ['low', 'medium', 'high'].forEach((q, i) => {
          const x = pad + (i * (full + 6)) / 3,
            w = (full + 6) / 3 - 6,
            h = space - 54,
            on = S.settings.graphics === q;
          b(
            'quality-' + q,
            '',
            x,
            top,
            w,
            () => adapter.setting('graphics', q),
            { active: on, ariaLabel: cap(q) + ' graphics' },
            h,
          );
          for (let j = 0; j < 3; j++)
            box(
              x + 15 + 11 * j,
              top + h / 2 - 21 - 7 * j,
              7,
              12 + 7 * j,
              j <= i ? (on ? accent : T.text) : T.line,
            );
          if (on) glyph('check', x + w - 23, top + 24, 22, accent);
          text(q.toUpperCase(), x + 14, top + h / 2, 20, on ? accent : T.text, w - 26, 'display');
          text(['Performance', 'Balanced', 'Visual detail'][i], x + 14, top + h / 2 + 26, 12, muted, w - 26);
        });
        b(
          'fullscreen',
          S.fullscreen
            ? 'Exit fullscreen'
            : S.fullscreenSupported
              ? 'Enter fullscreen'
              : 'Fullscreen unavailable',
          pad,
          end - 48,
          full,
          () => adapter.fullscreen(),
          { disabled: !S.fullscreen && !S.fullscreenSupported },
        );
      } else if (settingsScreen && tab === 'Benchmark') {
        const meter = adapter.benchmark,
          active = meter.active,
          history = meter.history;
        const left = Math.max(210, Math.round(full * 0.39)),
          gap = small ? 10 : 20,
          x = pad + left + gap,
          w = full - left - gap;
        const step = (fy - top) / 3;
        function choices(row, id, title, values, selected, set, format = String) {
          const y = top + row * step,
            d = (left + 4) / values.length;
          text(title, pad, y + Math.max(0, (step - 66) * 0.68), small ? 10 : 11, muted, left);
          values.forEach((value, i) =>
            b(
              'bench-' + id + '-' + value,
              format(value),
              pad + i * d,
              y + step - 48,
              d - 4,
              () => set(value),
              {
                active: selected === value,
                disabled: !!active,
                ariaLabel: title + ' ' + format(value),
                size: small ? 11 : 13,
                compactVisual: true,
              },
              41,
            ),
          );
        }
        choices(
          0,
          'quality',
          'GRAPHICS',
          ['low', 'medium', 'high'],
          S.settings.graphics,
          (v) => adapter.setting('graphics', v),
          cap,
        );
        choices(1, 'length', 'PLAY TIME', durations, test.duration, (v) => (test.duration = v), timeLabel);
        choices(2, 'target', 'REFERENCE FPS', targets, test.target, (v) => (test.target = v));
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
          const title = cap(row.graphics) + '  /  ' + timeLabel(row.seconds) + label;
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
          b('bench-done', 'Done', W - pad - actionW, fy, actionW, back, { primary: true });
        } else {
          if (row) {
            b('bench-export', 'Export JSON', pad, fy, 122, adapter.exportBenchmark);
            const armed = performance.now() < test.clearUntil;
            b(
              'bench-clear',
              armed ? 'Confirm clear' : 'Clear runs',
              pad + 126,
              fy,
              116,
              () => {
                if (performance.now() < test.clearUntil) {
                  meter.clear();
                  test.index = 0;
                  test.clearUntil = 0;
                } else test.clearUntil = performance.now() + 3000;
              },
              { quiet: !armed },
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
          b(
            'bench-start',
            'Start run',
            W - pad - actionW,
            fy,
            actionW,
            () => {
              test.index = 0;
              test.clearUntil = 0;
              if (meter.start(test.duration, test.target)) back();
            },
            { primary: true },
          );
        }
      } else if (settingsScreen && tab === 'Diagnostics') {
        text('SESSION DIAGNOSTICS', pad, top + 12, 19, T.text, full, 'display');
        wrap(
          S.diagnosticsStatus || 'Record your session to help reproduce a problem.',
          pad,
          top + 48,
          full,
          14,
          muted,
          4,
        );
        [
          ['record', S.recording ? 'Stop recording' : 'Record'],
          ['export', 'Download'],
          ['clear', 'Clear'],
        ].forEach(([id, label], i) =>
          b(id, label, pad + (i * full) / 3, end - 48, full / 3 - 4, () => adapter.diagnostics(id), {
            primary: i === 0,
          }),
        );
      } else if (tab === 'Bots') {
        const cfg = S.botConfig,
          grouped = gameModeSpec(S.mode).teamBased && S.mode !== 'infection',
          teams = grouped ? ['blue', 'red'] : ['ffa'],
          limit = grouped ? MAX_BOTS_PER_TEAM : MAX_MATCH_BOTS,
          width = (full + 8) / teams.length - 8,
          pitch = Math.min(space / 2, 125),
          base = top + (space - 2 * pitch) / 2;
        text('BOT COUNT', pad, base + 4, 12, muted, full);
        teams.forEach((team, i) => {
          const x = pad + i * (width + 8),
            y = base + 24,
            h = pitch - 31,
            count = grouped ? cfg[team + 'Bots'] : lobby ? cfg.ffaBots : cfg.blueBots + cfg.redBots,
            name = grouped ? teamLabel(team) : 'Total bots';
          box(x, y, width, h, T.panel);
          box(x, y, 3, h, grouped ? (i ? '#ff9079' : '#77bfff') : accent);
          text(name, x + 12, y + h / 2 - 8, small ? 13 : 16, T.text, width - 160);
          text(count, x + width - 89, y + h / 2 - 10, 18, T.text, 36);
          for (const d of [-1, 1])
            b(
              'bot-count-' + team + (d < 0 ? '-' : '+'),
              d < 0 ? '−' : '+',
              x + width - (d < 0 ? 146 : 48),
              y,
              48,
              () => (lobby ? adapter.bots(team, d) : adapter.liveBots(team, d)),
              {
                size: 22,
                quiet: true,
                disabled: d < 0 ? count <= 0 : count >= limit,
                ariaLabel: (d < 0 ? 'Remove bot from ' : 'Add bot to ') + name,
              },
              h,
            );
        });
        text('DIFFICULTY', pad, base + pitch + 4, 12, muted, full);
        const w = (full + 6) / 4 - 6;
        ['easy', 'normal', 'hard', 'elite'].forEach((level, i) =>
          b(
            'skill-' + level,
            cap(level),
            pad + i * (w + 6),
            base + pitch + 24,
            w,
            () => (lobby ? adapter.rule('difficulty', level) : adapter.liveDifficulty(level)),
            { active: cfg.difficulty === level },
            pitch - 31,
          ),
        );
        text(
          lobby ? 'Bot settings apply when the match starts.' : 'Bot settings apply immediately.',
          pad,
          fy + 17,
          12,
          muted,
          free,
        );
      } else if (tab === 'Players') {
        const people = S.roster.filter((p) => !p.bot && !p.zombie),
          rows = Math.floor((space - 24) / 50),
          start = pages('roles', people.length, rows, pad + free - 144, fy),
          width = Math.min(165, full * 0.24),
          adminX = pad + full - width,
          godX = adminX - width - 6;
        text('PLAYER', pad + 12, top + 5, 11, muted, full / 2);
        text('GOD MODE', godX + width / 2 - 30, top + 5, 11, muted, width - 6);
        text('ADMIN ACCESS', adminX + width / 2 - 41, top + 5, 11, muted, width - 6);
        text(
          'Player changes apply immediately.',
          pad,
          fy + 17,
          12,
          muted,
          free - (people.length > rows ? 150 : 0),
        );
        people.slice(start, start + rows).forEach((p, i) => {
          const yy = top + 24 + i * 50,
            f = adapter.playerDraft(p);
          box(pad, yy, full, 48, '#111f29');
          text(
            p.name + (p.self ? '  (you)' : ''),
            pad + 12,
            yy + 16,
            14,
            p.self ? accent : T.text,
            godX - pad - 22,
          );
          b(
            'godMode-' + p.id,
            f.godMode ? 'On' : 'Off',
            godX,
            yy,
            width,
            () => adapter.playerFlag(p, 'godMode', !f.godMode),
            { active: f.godMode, ariaLabel: 'God mode for ' + p.name },
          );
          if (p.self || p.owner)
            text(p.owner ? 'HOST' : 'ADMIN', adminX + width / 2 - 18, yy + 17, 12, accent, width / 2 + 16);
          else
            b(
              'admin-' + p.id,
              f.admin ? 'Revoke…' : 'Grant…',
              adminX,
              yy,
              width,
              () => {
                state.pending = {
                  id: 'confirm-role',
                  title: f.admin ? 'Revoke admin access?' : 'Grant admin access?',
                  detail:
                    p.name +
                    (f.admin
                      ? ' will lose host controls' + (f.godMode ? ' and God mode.' : '.')
                      : ' will be able to change match settings and other players’ access.'),
                  label: f.admin ? 'Revoke' : 'Grant',
                  run: () => adapter.playerFlag(p, 'admin', !f.admin),
                };
              },
              {
                active: f.admin,
                ariaLabel: (f.admin ? 'Revoke admin access for ' : 'Grant admin access to ') + p.name,
              },
            );
        });
      } else {
        const mobile = settingsScreen && S.touchDevice && tab === 'Controls';
        const touchFields = [
          ['Touch look', 'touchSensitivity', 0.5, 2, 0.05],
          ['Aim down sights', 'adsSensitivity', 0.35, 1.25, 0.05],
          ['Button opacity', 'touchOpacity', 0.4, 1, 0.05],
          ['Aim while firing', 'dragFire', [true, false]],
        ];
        if (mobile) {
          const editorW = small ? 136 : 174;
          tabs(
            [
              ['touch', 'Touch'],
              ['other', 'Controller & mouse'],
            ],
            state.controllerOptions ? 'other' : 'touch',
            pad,
            y,
            full - editorW - 6,
            (id) => {
              state.controllerOptions = id === 'other';
              offsets.set('Controls', 0);
            },
            'device-',
          );
          b(
            'hud-edit',
            'Customize HUD',
            W - pad - editorW,
            y,
            editorW,
            () => {
              state.hud = { buttons: S.settings.hudButtons || {}, id: 'fire' };
            },
            { size: 13 },
          );
          y += 52;
        }
        const fields = mobile
          ? state.controllerOptions
            ? SETTINGS.Controls.filter((f) => f[1] !== 'touchSensitivity')
            : touchFields
          : settingsScreen
            ? SETTINGS[tab]
            : tab === 'Weapons'
              ? [null, ...adapter.hostFields(tab, state.weapon)]
              : adapter.hostFields(tab, state.weapon);
        if (hostOptions) {
          const noteH = Math.min(36, space - 151);
          const hintY = y + (noteH - 12) / 2;
          if (S.inputMode === 'controller') {
            const editing = ui.activeElement?.classList?.contains('controller-editing'),
              onSlider = ui.activeElement?.dataset?.menuAdjust === 'true';
            const hint = editing
              ? '← / →  Adjust      A or B  Finish'
              : (small ? 'LB / RB  Tabs      A  ' : 'A  ') +
                (onSlider ? 'Adjust' : 'Select') +
                '      B  Back';
            text(hint, pad + 4, hintY, 12, editing ? accent : T.text, full - 159);
            text('Applies immediately', W - pad - 132, hintY, 12, muted, 132);
          } else text('Changes apply immediately to everyone.', pad + 4, hintY, 12, muted, full - 8);
          y += noteH;
        }
        const cols = tab === 'Health' ? 1 : 2,
          rows = Math.max(1, Math.floor((end - y) / 50)),
          count = rows * cols;
        const start = pages(tab, fields.length, count, pad + free - 144, fy),
          cw = (full + 12) / cols - 12;
        const rh = Math.min(
          hostOptions ? 138 : mobile ? 118 : 85,
          (end - y) / Math.ceil(Math.min(count, fields.length) / cols),
        );
        fields.slice(start, start + count).forEach((f, i) => {
          const x = pad + (i % cols) * (cw + 12),
            yy = y + Math.floor(i / cols) * rh;
          if (!f) {
            const gun = WEAPON_SPECS[state.weapon];
            b(
              'weapon-picker',
              '',
              x,
              yy,
              cw,
              () => (state.pending = { kind: 'weapons' }),
              { active: true, ariaLabel: 'Change weapon, ' + gun.name },
              rh - 2,
            );
            const art = Math.min(116, cw * 0.32);
            img('weapon-' + state.weapon + '.png', x + 6, yy + 7, art, rh - 16, false);
            text('CHANGE WEAPON', x + art + 16, yy + rh / 2 - 17, 10, muted, cw - art - 48);
            text(
              cw < 275 ? gun.short : gun.name,
              x + art + 16,
              yy + rh / 2 - 2,
              small ? 13 : 15,
              accent,
              cw - art - 48,
            );
            glyph('next', x + cw - 16, yy + rh / 2, 16, accent);
            return;
          }
          let label, key, min, max, step, v, display, commit, change;
          if (settingsScreen) {
            [label, key, min, max, step] = f;
            v = S.settings[key];
            if (Array.isArray(min)) {
              b(
                'setting-' + key,
                '',
                x,
                yy,
                cw,
                () => adapter.setting(key, next(min, v)),
                { active: v === true || v === 'on', ariaLabel: label + ' ' + v },
                rh - 2,
              );
              text(label, x + 12, yy + rh / 2 - 8, 13, T.text, cw - 112);
              text(
                (typeof v === 'boolean' ? (v ? 'On' : 'Off') : cap(v)) + '   ›',
                x + cw - 90,
                yy + rh / 2 - 8,
                13,
                accent,
                88,
              );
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
            display = v.toFixed(f.decimals || 0) + (f.unit || '');
            change = (n) => adapter.hostValue(f.id, n, false);
            commit = (n) => adapter.hostValue(f.id, n, true);
          }
          const cy = yy + (rh - 48) / 2;
          box(x, yy, cw, rh - 2, '#121d24');
          text(label, x + 54, cy + 4, small ? 10 : 12, T.text, cw - 102 - (small ? 51 : 71));
          text(display, x + cw - (small ? 99 : 116), cy + 4, small ? 10 : 12, accent, small ? 50 : 67);
          // Keep the touch steppers, with one controller stop per editable value.
          for (const d of [-1, 1])
            b(
              key + (d < 0 ? '-' : '+'),
              d < 0 ? '−' : '+',
              x + (d < 0 ? 0 : cw - 48),
              cy,
              48,
              () => commit(clamp(v + step * d, min, max)),
              {
                quiet: true,
                size: 20,
                disabled: d < 0 ? v <= min : v >= max,
                ariaLabel: (d < 0 ? 'Decrease ' : 'Increase ') + label,
              },
            ).dataset.sliderStepper = 'true';
          slider(key, x + 58, cy, cw - 116, 48, v, min, max, step, change, commit, 10).setAttribute(
            'aria-label',
            label,
          );
        });
      }
      if (settingsScreen && !['Benchmark', 'Diagnostics'].includes(tab))
        b(
          'reset',
          'Reset settings',
          pad,
          fy,
          160,
          () =>
            (state.pending = {
              title: 'Reset all settings?',
              detail: 'All your personal settings will return to their defaults.',
              run: () => adapter.settingsReset(),
            }),
          { quiet: true },
        );
      if (hostOptions && S.host && ['Movement', 'Health', 'Weapons'].includes(tab)) {
        const weapon = state.weapon,
          gun = WEAPON_SPECS[weapon].name;
        const resets =
          tab === 'Weapons'
            ? [
                ['Weapon', 'This weapon', gun],
                ['Weapons', 'All weapons', 'all weapons'],
              ]
            : [[tab, tab, tab.toLowerCase()]];
        resets.push(['All', 'All tuning', 'all tuning']);
        const w = Math.min(156, (free - 5) / resets.length);
        resets.forEach(([scope, label, subject], i) => {
          const detail =
            scope === 'All'
              ? 'Restore movement, health and every weapon for everyone. Rules, maps, bots and player access stay unchanged.'
              : scope === 'Weapons'
                ? 'Restore every weapon for everyone. Movement and health stay unchanged.'
                : 'Restore the default settings for ' + subject + ' only. This affects everyone.';
          b(
            i ? 'reset-' + scope : 'reset',
            'Reset ' + label.toLowerCase(),
            pad + i * w,
            fy,
            w - 3,
            () =>
              (state.pending = {
                title: 'Reset ' + subject + '?',
                detail,
                run: () => adapter.hostReset(scope, weapon),
              }),
            { quiet: true, size: small ? 11 : 12 },
          );
        });
      }
    }
    ctx.restore();
    return true;
  }

  function drawBrand(c, x, y, width) {
    const path = artPath('wordmark');
    c.save();
    c.translate(x, y);
    c.scale(width / 375, width / 375);
    c.fillStyle = T.text;
    if (path) c.fill(path, 'evenodd');
    else {
      c.font = '700 72px "Breach Display", sans-serif';
      c.textBaseline = 'top';
      c.fillText('BREACH', 0, 0, 375);
    }
    c.restore();
  }
  function draw({
    context,
    viewport,
    screen: root,
    mark: markNode,
    hit: hitNode,
    registerScroll = () => {},
  }) {
    if (!['menu', 'lobbyScreen', 'loadoutPanel', 'settingsPanel', 'adminPanel', 'pause'].includes(root.id))
      return false;
    ctx = context;
    mark = markNode;
    hit = hitNode;
    screen = root;
    S = adapter.snapshot();
    railInfo = null;
    if (!roots.has(screen.id)) {
      const container = ui.createElement('div');
      container.dataset.integratedMenu = 'true';
      screen.append(container);
      roots.set(screen.id, container);
    }
    for (const [key, n] of controls) if (key.startsWith(screen.id + ':')) n.hidden = true;
    if (currentScreen !== screen.id) {
      state.hud = null;
      state.controllerOptions = S.inputMode === 'controller';
      if (screen.id === 'lobbyScreen') state.browse = false;
      state.pending = null;

      if (screen.id === 'settingsPanel') state.settings = 'Controls';
      if (screen.id === 'adminPanel' && currentScreen !== 'settingsPanel') {
        state.hostSection =
          S.adminTab === 'players' ? 'Players' : S.adminTab === 'advanced' ? 'Weapons' : 'Movement';
        adapter.hostBegin();
      }
      if (screen.id === 'lobbyScreen' && !['settingsPanel', 'loadoutPanel'].includes(currentScreen)) {
        state.page = 'players';
        state.edit = state.lastEdit;
      }
      if (screen.id === 'loadoutPanel' && currentScreen !== 'settingsPanel') {
        editSection(S.inMatch ? 'classes' : state.lastEdit);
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
    if (root.id === 'adminPanel' && !S.host) state.pending = null;
    if (root.id === 'lobbyScreen' && state.page === 'cheats' && !S.host) {
      state.pending = null;
      state.page = 'players';
    }
    if (state.resultsOpen) {
      drawLastResults(viewport, registerScroll);
      return true;
    }
    return drawMenu(viewport);
  }
  function visible() {
    return (
      !!screen &&
      !screen.hidden &&
      !screen.classList.contains('hide') &&
      ![
        'gameTextEditor',
        'chatComposer',
        'lobbyQuitConfirm',
        'mapDeleteConfirm',
        'connectionOverlay',
        'entryScreen',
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
    if (
      S.host &&
      ((screen.id === 'adminPanel' && !S.rosterOnly) ||
        (screen.id === 'lobbyScreen' && ['match', 'map', 'cheats'].includes(state.page)))
    ) {
      const tabs = hostTabs().map(([id]) => id),
        active = screen.id === 'adminPanel' || state.page === 'cheats' ? state.hostSection : state.page;
      openHost(tabs[(tabs.indexOf(active) + direction + tabs.length) % tabs.length]);
      return true;
    }
    if (screen.id === 'loadoutPanel' || (screen.id === 'lobbyScreen' && state.page === 'loadout')) {
      if (state.edit === 'classes') return false;
      const tabs = [
        'primary',
        'secondary',
        'tactical',
        'lethal',
        ...(!S.inMatch && S.mode !== 'infection' ? ['streaks'] : []),
      ];
      editSection(tabs[(tabs.indexOf(state.edit) + direction + tabs.length) % tabs.length]);
      return true;
    }
    if (screen.id === 'lobbyScreen') {
      const tabs = ['players', 'match', 'map'];
      go(tabs[(tabs.indexOf(state.page) + direction + tabs.length) % tabs.length]);
      return true;
    }
    if (screen.id === 'settingsPanel') {
      const tabs = ['Controls', 'Audio', 'Display', 'Benchmark', 'Diagnostics'];
      state.settings = tabs[(tabs.indexOf(state.settings) + direction + tabs.length) % tabs.length];
      return true;
    }
    return false;
  }
  function controllerPreview(frame, dt) {
    if (state.resultsOpen || !state.inspect) return false;
    if (
      !visible() ||
      !['primary', 'secondary', 'tactical', 'lethal'].includes(state.edit) ||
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
    state,
    cycle,
    openResults,
    closeResults,
    controllerPreview,
    moveRailFocus,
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
