/* Match menus own only canvas presentation and navigation. Gameplay state, timers,
 * network messages and relationship colors are supplied by the client. */
import { DEVOURER_DURATION_MS } from './game-config.js?v=4.14.118';
import { THEME, drawPanel, drawButton, drawLabel } from './native-ui.js?v=4.14.118';
import { matchResultStat } from './match-results.js?v=4.14.118';

const finite = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (value, min, max) => Math.max(min, Math.min(max, finite(value)));
const color = (key, fallback) => (typeof THEME?.[key] === 'string' ? THEME[key] : fallback);
export const MATCH_MENU_METRICS = Object.freeze({
  space: 8,
  padding: 16,
  row: 48,
  control: 44,
  bodyType: 14,
  labelType: 16,
});
const C = {
  background: color('bg', '#090d10'),
  panel: color('panel', '#11181d'),
  raised: color('panelRaised', '#1b252c'),
  line: color('border', '#344149'),
  text: color('text', '#f3f6f5'),
  muted: color('muted', '#a6b3bc'),
  accent: color('accent', '#d7ff58'),
};
export function matchMenuContains(r, x, y) {
  return !!r && x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;
}
const intersect = (a, b) => {
  const x = Math.max(a.x, b.x),
    y = Math.max(a.y, b.y),
    right = Math.min(a.x + a.w, b.x + b.w),
    bottom = Math.min(a.y + a.h, b.y + b.h);
  return right > x && bottom > y ? { x, y, w: right - x, h: bottom - y } : null;
};
export function matchMenuViewport({ w = 960, h = 640, safe = {} } = {}) {
  w = Math.max(1, finite(w, 960));
  h = Math.max(1, finite(h, 640));
  const left = clamp(safe.left, 0, w),
    top = clamp(safe.top, 0, h),
    right = clamp(safe.right, 0, w - left),
    bottom = clamp(safe.bottom, 0, h - top),
    margin = Math.min(16, Math.max(4, Math.min(w - left - right, h - top - bottom) / 24));
  return {
    x: left + margin,
    y: top + margin,
    w: Math.max(1, w - left - right - margin * 2),
    h: Math.max(1, h - top - bottom - margin * 2),
    screen: { x: 0, y: 0, w, h },
  };
}
function centered(view, w, h) {
  w = Math.min(view.w, w);
  h = Math.min(view.h, h);
  return { x: view.x + (view.w - w) / 2, y: view.y + (view.h - h) / 2, w, h };
}
function rr(c, r, fill, stroke, radius = THEME.radius) {
  drawPanel(c, r, { fill, stroke, radius: Math.min(radius, THEME.radius) });
}
function clipText(c, text, width) {
  text = String(text ?? '');
  if (width <= 0) return '';
  if (c.measureText(text).width <= width) return text;
  const characters = Array.from(text);
  let low = 0,
    high = characters.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (c.measureText(characters.slice(0, mid).join('') + '…').width <= width) low = mid;
    else high = mid - 1;
  }
  return low ? characters.slice(0, low).join('') + '…' : '';
}
function label(
  c,
  text,
  x,
  y,
  {
    size = 14,
    minSize = size,
    weight = 600,
    fill = C.text,
    align = 'left',
    width = Infinity,
    font = THEME.font,
  } = {},
) {
  c.save();
  c.font = `${weight} ${size}px ${font}`;
  while (
    size > minSize &&
    Number.isFinite(width) &&
    width > 0 &&
    c.measureText(String(text ?? '')).width > width
  ) {
    size = Math.max(minSize, size - 1);
    c.font = `${weight} ${size}px ${font}`;
  }
  const available = Number.isFinite(width)
      ? Math.max(0, width)
      : Math.max(1, c.measureText(String(text ?? '')).width + 1),
    value = clipText(c, text, available),
    left = align === 'center' ? x - available / 2 : align === 'right' ? x - available : x;
  drawLabel(
    c,
    value,
    { x: left, y: y - size, w: available, h: size * 2 },
    { color: fill, fontSize: size, weight, align, font },
  );
  c.restore();
}
function title(c, value, x, y, width, color = C.text, size = 24) {
  label(c, value, x, y, {
    width,
    size,
    minSize: 15,
    weight: 700,
    fill: color,
    font: '"Breach Display", "Arial Narrow", sans-serif',
  });
}
function button(c, r, text, { active = false, primary = false, disabled = false } = {}) {
  drawButton(c, r, { text, focused: active, primary: primary && !disabled, disabled, fontSize: 14 });
}
function backdrop(c, view, opacity = 0.78) {
  c.fillStyle = `rgba(3,6,8,${opacity})`;
  c.fillRect(0, 0, view.screen.w, view.screen.h);
}
function scrollbar(c, layout) {
  if (!layout.maxScroll || !layout.body) return;
  const b = layout.body,
    track = { x: b.x + b.w - 3, y: b.y, w: 3, h: b.h },
    thumbH = Math.max(24, (b.h * b.h) / layout.contentH),
    thumb = { x: track.x, y: b.y + ((b.h - thumbH) * layout.scroll) / layout.maxScroll, w: 3, h: thumbH };
  rr(c, track, C.line, null, 2);
  rr(c, thumb, C.accent, null, 2);
}
function decorateScroll(layout) {
  const { body } = layout;
  layout.maxScroll = Math.max(0, layout.contentH - body.h);
  layout.scroll = clamp(layout.scroll, 0, layout.maxScroll);
  return layout;
}
function hit(id, r, action, extra = {}) {
  return { id, ...r, action, ...extra };
}

/** Whole rows, with teams stacked on narrow screens and paging for long rosters. */
export function layoutMatchScoreboard(options = {}) {
  const view = matchMenuViewport(options),
    rows = Array.isArray(options.rows) ? options.rows : [],
    results = options.kind === 'results';
  const touchScroll = !!options.touchScroll;
  const teamBased = options.teamBased ?? rows.some((p) => p.teamLabel),
    pad = 14,
    gap = 16,
    compactDetails = options.statColumns?.length > 3 && view.w < 420,
    closeBottom = results && !!options.allowClose && view.w < 380,
    rowH = compactDetails ? 46 : touchScroll ? 36 : view.h < 350 ? 25 : 28,
    groupHeaderH = compactDetails ? 48 : 30;
  const summary = !results && options.mode === 'tdm' ? '' : options.summary;
  const infoLines = [summary !== options.title ? summary : '', options.detail, options.contextLine].filter(
      Boolean,
    ),
    headingH = 58 + infoLines.length * 17,
    footerLines = (options.footerLines || [options.footer]).filter(Boolean),
    footerH = 54 + Math.max(0, footerLines.length - (closeBottom ? 0 : 1)) * 17;
  // In a narrow infection report four stat columns would consume almost the entire player name.
  const minTwoColumns = options.statColumns?.length > 3 ? 660 : 460;
  const columnCount = view.w >= minTwoColumns ? 2 : 1,
    stacked = teamBased && columnCount === 1;
  const largestTeam = Math.max(
      rows.filter((p) => p.team === 'blue').length,
      rows.filter((p) => p.team === 'red').length,
    ),
    visibleRows = teamBased ? largestTeam : Math.ceil(rows.length / columnCount);
  const panel = centered(view, 1000, Math.min(view.h, 600));
  const body = {
      x: panel.x + pad,
      y: panel.y + headingH,
      w: panel.w - pad * 2,
      h: Math.max(1, panel.h - headingH - footerH),
    },
    sectionH = stacked ? (body.h - gap) / 2 : body.h;
  const capacity = touchScroll
      ? Math.max(1, visibleRows)
      : Math.max(1, Math.floor((sectionH - groupHeaderH) / rowH)),
    cw = (body.w - (columnCount - 1) * gap) / columnCount;
  const groups = teamBased
    ? ['blue', 'red'].map((team) => ({
        name:
          options.groupLabels?.[team] ||
          (options.infection
            ? team === 'blue'
              ? 'SURVIVORS'
              : 'INFECTED'
            : team === 'blue'
              ? 'ALPHA'
              : 'BRAVO'),
        team,
        players: rows.filter((p) => p.team === team),
      }))
    : Array.from({ length: columnCount }, (_, col) => ({
        name: col ? '' : options.rosterTitle || 'PLAYERS',
        players: rows,
      }));
  const statColumns =
    options.statColumns ||
    (options.infection
      ? [
          { key: 'conversions', label: 'CONV', width: 43 },
          { key: 'assists', label: 'AST', width: 34 },
          { key: 'damage', label: 'DMG', width: 46 },
        ]
      : [
          { key: 'kills', label: 'K', width: 36 },
          { key: 'deaths', label: 'D', width: 34 },
          { key: 'ratio', label: 'K/D', width: 48 },
        ]);
  const pageCount = Math.max(
      1,
      teamBased ? Math.ceil(largestTeam / capacity) : Math.ceil(rows.length / (capacity * columnCount)),
    ),
    page = clamp(Math.floor(options.page || 0), 0, pageCount - 1);
  const layout = {
    kind: results ? 'results' : 'scoreboard',
    view,
    panel,
    body,
    rows: [],
    groups,
    capacity,
    rowH,
    page,
    pageCount,
    columnCount,
    stacked,
    compactDetails,
    closeBottom,
    infoLines,
    footerLines,
    scroll: 0,
    maxScroll: 0,
    contentH: body.h,
    hits: [],
    focusTargets: [],
  };
  if (touchScroll) {
    layout.contentH = (stacked ? 2 : 1) * (groupHeaderH + capacity * rowH) + (stacked ? gap : 0);
    layout.scroll = finite(options.scroll);
    decorateScroll(layout);
  }
  groups.forEach((group, index) => {
    group.x = body.x + (stacked ? 0 : index) * (cw + gap);
    group.y =
      body.y -
      layout.scroll +
      (stacked ? index * ((touchScroll ? groupHeaderH + capacity * rowH : sectionH) + gap) : 0);
    group.w = cw;
    let right = group.x + cw - 7;
    group.statColumns = statColumns
      .slice()
      .reverse()
      .map((stat) => {
        const column = { ...stat, x: right };
        right -= stat.width;
        return column;
      })
      .reverse();
    group.columns = {
      name: group.x + 9,
      nameWidth: compactDetails ? cw - 18 : Math.max(0, right - group.x - 15),
    };
    const start = teamBased ? page * capacity : page * capacity * columnCount + index * capacity;
    group.players.slice(start, start + capacity).forEach((player, rowIndex) => {
      const r = {
        id: 'player:' + player.id,
        x: group.x,
        y: group.y + groupHeaderH + rowIndex * rowH,
        w: cw,
        h: rowH,
        player,
        index: rowIndex,
        columns: group.columns,
        statColumns: group.statColumns,
        compactDetails,
      };
      layout.rows.push(r);
    });
  });
  if (!results || options.allowClose) {
    layout.close = closeBottom
      ? { x: panel.x + 14, y: panel.y + panel.h - 51, w: 90, h: 48 }
      : { x: panel.x + 6, y: panel.y + 6, w: 62, h: 48 };
    layout.hits.push(hit('close', layout.close, 'back'));
  }
  if (pageCount > 1) {
    for (const [id, direction, x] of [
      ['previous', -1, panel.x + panel.w - 113],
      ['next', 1, panel.x + panel.w - 59],
    ])
      layout.hits.push(
        hit(id, { x, y: panel.y + panel.h - 51, w: 48, h: 48 }, 'page', {
          direction,
          disabled: direction < 0 ? page === 0 : page === pageCount - 1,
        }),
      );
  }
  layout.focusTargets = [...layout.hits];
  return layout;
}
export function drawMatchScoreboard(c, options = {}) {
  const l = layoutMatchScoreboard(options),
    p = l.panel,
    focusId = options.focusId || '';
  c.save();
  backdrop(c, l.view, 0.68);
  rr(c, p, '#08121bf5', C.line, 0);
  const accent = l.kind === 'results' ? options.accent || C.accent : C.accent,
    tx = p.x + (l.close && !l.closeBottom ? 80 : 14),
    tw = p.w - (tx - p.x) - 14;
  c.fillStyle = accent;
  c.fillRect(p.x, p.y, p.w, 3);
  if (l.close)
    button(c, l.close, options.controller ? 'B' : 'BACK', {
      active: !!(options.controller || options.keyboard) && focusId === 'close',
    });
  title(
    c,
    options.title || (l.kind === 'results' ? 'MATCH RESULTS' : 'SCOREBOARD'),
    tx,
    p.y + 22,
    tw,
    l.kind === 'results' ? accent : C.text,
    25,
  );
  label(c, options.subtitle || '', tx, p.y + 44, { size: 11, fill: C.muted, width: tw });
  l.infoLines.forEach((line, index) =>
    label(c, line, p.x + 14, p.y + 63 + index * 17, {
      size: 12,
      minSize: 10,
      weight: 600,
      fill: line === options.contextLine ? C.muted : C.text,
      width: p.w - 28,
    }),
  );
  c.save();
  c.beginPath();
  c.rect(l.body.x, l.body.y, l.body.w, l.body.h);
  c.clip();
  for (const group of l.groups) {
    const score = group.team ? options.teamScores?.[group.team] : undefined;
    const tone = group.team === 'blue' ? '#82d6ff' : group.team === 'red' ? '#ff9979' : C.accent;
    c.fillStyle = tone + '19';
    c.fillRect(group.x, group.y, group.w, l.compactDetails ? 45 : 26);
    label(c, group.name + (score == null ? '' : '   ' + score), group.x + 8, group.y + 13, {
      size: 13,
      minSize: 10,
      weight: 800,
      fill: tone,
      width: Math.max(0, group.columns.nameWidth),
    });
    for (const stat of group.statColumns)
      label(c, stat.label, stat.x, group.y + (l.compactDetails ? 34 : 13), {
        size: 10,
        fill: C.muted,
        align: 'right',
        width: stat.width - 4,
      });
    c.fillStyle = C.line;
    c.fillRect(group.x, group.y + (l.compactDetails ? 44 : 24), group.w, 1);
  }
  for (const row of l.rows) {
    const player = row.player,
      col = row.columns,
      self = String(player.id) === String(options.selfId),
      tone = player.color || (self ? '#d7ff58' : C.muted);
    rr(
      c,
      { x: row.x, y: row.y, w: row.w, h: row.h - 2 },
      self ? '#293523' : row.index % 2 ? C.raised : '#142028',
      null,
      0,
    );
    c.fillStyle = tone;
    c.fillRect(row.x, row.y + 5, 2, row.h - 12);
    const prefix = self ? 'YOU  ' : '';
    label(
      c,
      prefix +
        (player.bot
          ? String(player.name || 'Bot').replace(/^(ALPHA|BRAVO) /, '')
          : String(player.name || 'Player')),
      col.name,
      row.y + (row.h === 36 ? 17 : 13),
      { size: row.h === 36 ? 14 : 12, weight: self ? 700 : 500, fill: tone, width: col.nameWidth },
    );
    for (const stat of row.statColumns)
      label(
        c,
        matchResultStat(player, stat.key),
        stat.x,
        row.y + (row.compactDetails ? 34 : row.h === 36 ? 17 : 13),
        { size: row.h === 36 ? 14 : 12, align: 'right', fill: '#edf0e8', width: stat.width - 4 },
      );
  }
  c.restore();
  scrollbar(c, l);
  const footerY = p.y + p.h - 26,
    footerWidth = p.w - (l.pageCount > 1 ? 176 : 28);
  if (l.footerLines.length)
    l.footerLines.forEach((line, index) => {
      const offset =
        (l.footerLines.length - 1 - index) * 17 + (l.closeBottom ? 34 : l.footerLines.length > 1 ? -5 : 0);
      const timed = /^(LOBBY IN|RETURNING|NEXT ROUND)/.test(line);
      label(c, line, p.x + 14, footerY - offset, {
        size: timed ? 14 : 12,
        minSize: 10,
        weight: 700,
        fill: timed ? C.accent : C.muted,
        width: l.closeBottom ? p.w - 28 : footerWidth,
      });
    });
  else {
    const player = options.rows?.find((r) => String(r.id) === String(options.selfId));
    const stats =
      player &&
      l.groups[0].statColumns
        .map((stat) => stat.label + '  ' + matchResultStat(player, stat.key))
        .join('     ');
    label(c, stats ? 'YOU     ' + stats : options.subtitle || '', p.x + 14, footerY, {
      size: 12,
      minSize: 10,
      fill: stats ? C.accent : C.muted,
      width: footerWidth,
    });
  }
  if (l.pageCount > 1) {
    label(c, l.page + 1 + ' / ' + l.pageCount, p.x + p.w - 120, footerY, {
      size: 11,
      fill: C.muted,
      align: 'right',
      width: 48,
    });
    for (const id of ['previous', 'next']) {
      const target = l.hits.find((h) => h.id === id);
      button(c, target, id === 'previous' ? '‹' : '›', { disabled: target.disabled, active: focusId === id });
    }
  }
  c.restore();
  return l;
}

export function layoutMatchShop(options = {}) {
  const view = matchMenuViewport(options),
    items = options.items || [],
    cols = view.w < 470 ? 2 : view.w < 740 ? 3 : 4,
    gap = 6,
    headerH = options.tabs?.length ? 106 : 56,
    footerH = 28,
    rows = Math.max(1, Math.ceil(items.length / cols)),
    rowH = Math.max(56, Math.min(112, (Math.min(view.h, 510) - headerH - footerH - gap) / 2)),
    panel = centered(view, 900, Math.min(view.h, 510)),
    body = { x: panel.x + 14, y: panel.y + headerH, w: panel.w - 28, h: panel.h - headerH - footerH },
    itemW = (body.w - gap * (cols - 1)) / cols;
  const l = {
    kind: 'shop',
    view,
    panel,
    body,
    cols,
    rowH,
    scroll: 0,
    maxScroll: 0,
    items: [],
    hits: [],
    focusTargets: [],
  };
  l.contentH = rows * rowH + (rows - 1) * gap;
  l.scroll = finite(options.scroll);
  decorateScroll(l);
  items.forEach((item, index) => {
    const contentY = Math.floor(index / cols) * (rowH + gap);
    const r = {
      x: body.x + (index % cols) * (itemW + gap),
      y: body.y + contentY - l.scroll,
      w: itemW,
      h: rowH,
    };
    const target = hit('shop:' + item.id, r, 'buy', { index, item, scrollItem: true, contentY }),
      visible = intersect(r, body);
    l.items.push({ ...target, visible });
    l.focusTargets.push(target);
    if (visible && visible.h >= 48) l.hits.push({ ...target, ...visible });
  });
  l.tabs = (options.tabs || []).map((tab, i) =>
    hit(
      'shop-tab:' + tab.id,
      {
        x: panel.x + 14 + i * ((panel.w - 28) / options.tabs.length),
        y: panel.y + 54,
        w: (panel.w - 28) / options.tabs.length - 4,
        h: 48,
      },
      'shopTab',
      { tab: tab.id, label: tab.label },
    ),
  );
  l.hits.push(...l.tabs);
  l.focusTargets.push(...l.tabs);
  l.close = { x: panel.x + panel.w - 100, y: panel.y + 4, w: 86, h: 48 };
  const close = hit('close', l.close, 'back');
  l.hits.push(close);
  l.focusTargets.push(close);
  return l;
}
export function drawMatchShop(c, options = {}) {
  const l = layoutMatchShop(options),
    p = l.panel;
  c.save();
  backdrop(c, l.view, 0.65);
  rr(c, p, C.panel, C.line);
  label(c, options.title || 'SURVIVOR SUPPLY', p.x + 14, p.y + 17, {
    size: 19,
    minSize: 12,
    weight: 800,
    fill: C.accent,
    width: (p.w - 130) * 0.48,
  });
  button(c, l.close, options.closeLabel || 'MENU', { active: options.focusId === 'close' });
  label(
    c,
    options.balanceLabel || `${Math.max(0, finite(options.cash))} ${options.currency || 'CREDITS'}`,
    p.x + 14,
    p.y + 40,
    { size: 11, fill: C.muted, width: p.w - 130 },
  );
  label(c, options.phaseLabel || 'PREPARATION', p.x + p.w - 112, p.y + 17, {
    size: 11,
    minSize: 9,
    fill: C.muted,
    align: 'right',
    width: (p.w - 130) * 0.52,
  });
  for (const tab of l.tabs || [])
    button(c, tab, tab.label, { active: options.activeTab === tab.tab || options.focusId === tab.id });
  c.save();
  c.beginPath();
  c.rect(l.body.x, l.body.y, l.body.w, l.body.h);
  c.clip();
  for (const r of l.items) {
    if (!r.visible) continue;
    const item = r.item,
      active = options.focusId ? options.focusId === r.id : options.selectedIndex === r.index;
    rr(c, r, active ? '#293820' : C.raised, active ? C.accent : C.line, 2);
    if (active) {
      c.fillStyle = C.accent;
      c.fillRect(r.x, r.y, 3, r.h);
    }
    const art = options.art?.(item);
    if (art && r.h >= 66) c.drawImage(art, r.x + r.w * 0.28, r.y + 4, r.w * 0.7, Math.max(20, r.h - 48));
    if (r.h >= 80)
      label(c, String(r.index + 1).padStart(2, '0'), r.x + 10, r.y + 20, { size: 11, fill: C.muted });
    label(c, item.label || item.id, r.x + 10, r.y + r.h - 29, {
      size: 13,
      minSize: 10,
      weight: 800,
      width: r.w - 20,
    });
    label(c, item.status || `$${item.price}`, r.x + 10, r.y + r.h - 10, {
      size: 12,
      minSize: 10,
      fill: item.unavailable ? C.muted : C.accent,
      width: r.w - 20,
    });
  }
  c.restore();
  scrollbar(c, l);
  const selected = l.items.find((t) => t.id === options.focusId) || l.items[options.selectedIndex || 0];
  label(
    c,
    options.feedback ||
      selected?.item.detail ||
      'Choose directly · close to move · reservations charged only if human',
    p.x + 14,
    p.y + p.h - 13,
    { size: 12, fill: C.muted, width: p.w - 28 },
  );
  c.restore();
  return l;
}

export function layoutMatchDeath(options = {}) {
  const view = matchMenuViewport(options);
  const wide = view.w >= 460,
    allow = options.allowLoadout !== false;
  const panel = centered(view, 700, wide ? 122 : allow ? 190 : 132);
  panel.y = view.y + view.h - panel.h;
  const loadout = !allow
    ? null
    : wide
      ? { x: panel.x + panel.w - 198, y: panel.y + panel.h - 64, w: 184, h: 48 }
      : { x: panel.x + 12, y: panel.y + panel.h - 62, w: panel.w - 24, h: 48 };
  const hits = loadout ? [hit('loadout', loadout, 'loadout')] : [];
  return { kind: 'death', view, panel, wide, loadout, hits, focusTargets: hits };
}
export function drawMatchDeath(c, options = {}) {
  const l = layoutMatchDeath(options),
    p = l.panel,
    x = p.x + 14,
    right = p.x + p.w - 14,
    accent = '#ff947d',
    width = (l.wide && l.loadout ? l.loadout.x - 10 : right) - x;
  c.save();
  if (options.backdrop !== false) backdrop(c, l.view, 0.35);
  rr(c, p, '#08111bf2', C.line, 0);
  const status = options.status || 'RESPAWNING';
  label(c, options.attacker ? 'ELIMINATED BY' : 'ELIMINATED', x, p.y + 19, {
    size: 11,
    fill: accent,
    weight: 800,
    width: 112,
  });
  title(c, status, l.wide ? right - 184 : x, p.y + (l.wide ? 25 : 108), l.wide ? 184 : width, C.accent, 19);
  title(c, options.attacker || 'Waiting to return', x, p.y + 44, width, C.text, 24);
  label(c, options.detail || '', x, p.y + 69, { size: 13, minSize: 10, fill: C.muted, width });
  if (options.nextLoadout)
    label(c, 'NEXT  ·  ' + options.nextLoadout, x, p.y + (l.wide ? 96 : 87), {
      size: 12,
      fill: C.text,
      width,
    });
  if (l.loadout) {
    const hint = options.controller ? 'A  ' : '';
    button(c, l.loadout, hint + (options.loadoutLabel ? 'NEXT CLASS' : 'CHANGE CLASS'), {
      active: options.controller && options.focusId === 'loadout',
      primary: true,
    });
  }
  const bar = { x: p.x, y: p.y + p.h - 4, w: p.w, h: 4 };
  rr(c, bar, C.line, null, 0);
  if (options.progress > 0) rr(c, { ...bar, w: bar.w * clamp(options.progress, 0, 1) }, C.accent, null, 0);
  c.restore();
  return l;
}

export function layoutMatchTarget(options = {}) {
  const view = matchMenuViewport(options);
  if(options.devourer){
    return {kind:'target',view,panel:{x:view.x,y:view.y,w:view.w,h:66},map:null,rail:null,wide:true,confirm:null,cancel:null,hits:[],focusTargets:[]};
  }
  const wide = view.w >= 480 && view.w / view.h > 1.45,
    gap = 16,
    sidebar = wide ? Math.min(240, Math.max(192, view.w * 0.32)) : 0,
    headerH = wide ? 0 : 76,
    footerH = wide ? 0 : 124,
    size = Math.max(1, Math.min(wide ? view.w - sidebar - gap : view.w, view.h - headerH - footerH, 640)),
    panel = wide
      ? centered(view, size + sidebar + gap, Math.max(size, 264))
      : centered(view, Math.min(view.w, Math.max(320, size + 32)), headerH + size + footerH),
    map = wide
      ? { x: panel.x, y: panel.y + (panel.h - size) / 2, w: size, h: size }
      : { x: panel.x + (panel.w - size) / 2, y: panel.y + headerH, w: size, h: size },
    rail = wide
      ? { x: map.x + map.w + gap, y: panel.y, w: sidebar, h: panel.h }
      : { x: panel.x, y: map.y + map.h, w: panel.w, h: footerH };
  const confirm = wide
      ? { x: rail.x + 16, y: rail.y + rail.h - 60, w: rail.w - 32, h: 48 }
      : { x: rail.x + rail.w / 2 + 4, y: rail.y + rail.h - 60, w: rail.w / 2 - 20, h: 48 },
    cancel = wide
      ? { x: rail.x + 16, y: confirm.y - 52, w: rail.w - 32, h: 48 }
      : { x: rail.x + 16, y: confirm.y, w: rail.w / 2 - 20, h: 48 };
  return {
    kind: 'target',
    view,
    panel,
    map,
    rail,
    wide,
    confirm,
    cancel,
    hits: [hit('target', map, 'target'), hit('cancel', cancel, 'back'), hit('confirm', confirm, 'confirm')],
    focusTargets: [hit('cancel', cancel, 'back'), hit('confirm', confirm, 'confirm')],
  };
}
// A radar-style bearing ring: solid chevrons, dark borders and three strength
// levels provide readable direction at a glance, including over bright terrain.
export function devourerSenseMarkers(levels,yaw=0){
 const bins=(levels||[]).map(v=>clamp(v,0,1)),out=[];
 for(let i=0;i<bins.length;i++){
  const v=bins[i],prev=bins[(i+bins.length-1)%bins.length],next=bins[(i+1)%bins.length];
  if(v<.065||v<prev||v<=next)continue;
  const offset=clamp((next-prev)/Math.max(v,.001)*.45,-.5,.5);
  out.push({angle:(i+offset)/bins.length*Math.PI*2-yaw,strength:v,bars:v>.52?3:v>.25?2:1});
 }
 return out;
}
export function drawDevourerSense(c,view,levels,yaw){
 const markers=devourerSenseMarkers(levels,yaw);
 if(!markers.length)return;
 const cx=view.x+view.w/2,cy=view.y+view.h*.47,r=Math.max(41,Math.min(100,view.h*.205,view.w*.20));
 c.save();
 c.strokeStyle='rgba(10,12,14,.72)';c.lineWidth=4;c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke();
 c.strokeStyle='rgba(220,225,230,.34)';c.lineWidth=1;c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke();
 for(const m of markers){
  const theta=-m.angle,cx1=cx+Math.sin(theta)*r,cy1=cy-Math.cos(theta)*r;
  c.save();c.translate(cx1,cy1);c.rotate(theta);
  // Arrow points outward toward the detected direction. Stacked chevrons
  // represent combined proximity and enemy concentration.
  const width=10+m.strength*4;
  for(let i=0;i<m.bars;i++){
   const y=6-i*8;
   c.beginPath();c.moveTo(-width,y+3);c.lineTo(0,y-5);c.lineTo(width,y+3);
   c.lineWidth=6;c.lineJoin='round';c.strokeStyle='#151015';c.stroke();
   c.lineWidth=3.5;c.strokeStyle=i===0?'#ff5454':'#ff9b83';c.stroke();
  }
  c.restore();
 }
 c.restore();
}
/** Draw chrome before the client paints the tactical map and gameplay-colored markers. */
export function drawMatchTarget(c, options = {}) {
  const l = layoutMatchTarget(options),
    p = l.panel,
    r = l.rail;
  if(options.devourer){
    const view=l.view,d=options.devourer, p=l.panel;
    c.save();
    drawDevourerSense(c,view,d.sense,d.viewYaw);
    label(c,'THE DEVOURER',p.x+4,p.y+17,{size:18,weight:800,fill:'#f1d098',width:p.w-8});
    label(c,d.pending?'BURROWING…':d.remaining+'s  ·  '+d.swallowed+' DEVOURED',p.x+4,p.y+38,{size:14,fill:C.text,width:p.w-8});
    if(!d.pending){
      rr(c,{x:p.x+4,y:p.y+47,w:Math.min(160,p.w-8),h:4},'rgba(0,0,0,.6)',null,2);
      rr(c,{x:p.x+4,y:p.y+47,w:Math.min(160,p.w-8)*clamp(d.remaining/(DEVOURER_DURATION_MS/1000),0,1),h:4},'#f1d098',null,2);
    }

    const action=options.controller?'RT':options.touch?'FIRE':'CLICK';
    label(c,d.pending?'BURROWING…':d.attack?'SURFACED  ·  '+action+' TO BURROW':'UNDERGROUND  ·  '+action+' TO SURFACE',view.x+view.w/2,view.y+view.h-12,{size:12,align:'center',fill:C.text,width:view.w*.65});
    c.restore();return l;
  }
  c.save();
  backdrop(c, l.view, 0.9);
  rr(c, p, C.panel, C.line);
  const tx = l.wide ? r.x + 16 : p.x + 16,
    ty = p.y + 28,
    tw = l.wide ? r.w - 32 : p.w - 32;
  label(c, options.title || 'SELECT TARGET', tx, ty, {
    size: l.wide && r.w < 224 ? 16 : 20,
    weight: 800,
    fill: C.accent,
    width: tw,
  });
  label(c, `${Math.max(0, finite(options.enemies))} ENEMIES IN ZONE`, tx, ty + 28, {
    size: 14,
    fill: options.enemies ? '#ff8068' : C.muted,
    width: tw,
  });
  const legendY = l.wide ? r.y + 88 : r.y + 22;
  label(c, '◆ ENEMY', r.x + 16, legendY, { fill: options.enemyColor || '#ff493f', size: 14 });
  label(
    c,
    !l.wide && r.w < 360 ? '▲ ALLY' : '▲ FRIENDLY',
    r.x + 16 + (l.wide ? 0 : (r.w - 32) / 3),
    legendY + (l.wide ? 24 : 0),
    { fill: options.friendColor || '#58b8ff', size: 14 },
  );
  label(c, '▲ YOU', r.x + 16 + (l.wide ? 0 : ((r.w - 32) * 2) / 3), legendY + (l.wide ? 48 : 0), {
    size: 14,
    width: l.wide ? r.w - 32 : Math.max(0, (r.w - 32) / 3),
  });
  const hint = options.quickDeploy
    ? options.controller ? 'LEFT STICK TO AIM' : options.touch ? 'TAP MAP TO DEPLOY' : 'CLICK MAP TO DEPLOY'
    : options.controller
    ? options.chosen
      ? 'TARGET LOCKED'
      : 'LEFT STICK TO AIM'
    : options.chosen
      ? 'TARGET LOCKED'
      : 'TAP MAP TO AIM';
  label(c, hint, r.x + 16, l.wide ? Math.min(r.y + 176, l.cancel.y - 20) : r.y + 47, {
    size: 14,
    fill: C.muted,
    width: r.w - 32,
  });
  button(c, l.cancel, options.controller ? (options.chosen && !options.quickDeploy ? 'B  EDIT' : 'B  CANCEL') : 'CANCEL', {
    active: options.focusId === 'cancel',
  });
  button(c, l.confirm, options.controller ? (options.chosen || options.quickDeploy ? 'A  DEPLOY' : 'A  SELECT') : 'DEPLOY', {
    primary: true,
    disabled: !options.chosen && !options.controller && !options.quickDeploy,
    active: options.focusId === 'confirm',
  });
  c.restore();
  return l;
}

export function drawMatchNotice(c, options = {}) {
  const view = matchMenuViewport(options),
    lines = (options.lines || []).filter(Boolean),
    p = centered(view, 384, Math.min(320, 72 + lines.length * 32));
  if (options.countdown) {
    const panel = centered(view,180,134), x=panel.x+panel.w/2, y=panel.y+panel.h/2;
    c.save();
    c.translate(x,y);
    const scale=Math.min(1,panel.w/180,panel.h/134);
    c.scale(scale,scale);
    const shade=c.createRadialGradient(0,0,12,0,0,104);
    shade.addColorStop(0,'rgba(3,10,15,.74)');
    shade.addColorStop(1,'rgba(3,10,15,0)');
    c.fillStyle=shade;c.fillRect(-104,-104,208,208);
    c.shadowColor='#000';c.shadowBlur=5;
    label(c,lines[0],0,-46,{align:'center',size:15,weight:900,width:120});
    label(c,options.title,0,9,{align:'center',size:78,weight:900,width:120});
    c.fillStyle=C.accent;
    for(const side of [-1,1]) {
      c.fillRect(side*65-11,-47,22,3);
      for(let i=0;i<3;i++) c.fillRect(side*(48+i*7)-2,6,3,14-i*4);
    }
    c.restore();
    return {kind:'notice',view,panel,hits:[],focusTargets:[]};
  }
  c.save();
  if (options.backdrop !== false) backdrop(c, view, 0.7);
  rr(c, p, C.panel, C.line);
  label(c, options.title || 'MATCH', p.x + 16, p.y + 36, {
    minSize: 15, size: options.large ? 36 : 24,
    weight: 800,
    fill: options.accent || C.accent,
    width: p.w - 32,
  });
  lines.forEach((text, i) =>
    label(c, text, p.x + 16, p.y + 72 + i * 32, {
      size: 16,
      fill: i === lines.length - 1 ? C.muted : C.text,
      width: p.w - 32,
    }),
  );
  c.restore();
  return { kind: 'notice', view, panel: p, hits: [], focusTargets: [] };
}
export function drawMatchReplay(c, options = {}) {
  const view = matchMenuViewport(options),
    wide = view.w >= 450,
    p = { x: view.x, y: view.y, w: view.w, h: wide ? 58 : 84 },
    skip = options.canSkip
      ? {
          x: view.x + view.w - Math.min(176, view.w),
          y: view.y + view.h - 60,
          w: Math.min(176, view.w),
          h: 48,
        }
      : null;
  c.save();
  rr(c, p, '#061019de', null, 0);
  c.fillStyle = '#ff886e';
  c.fillRect(p.x, p.y, 4, p.h);
  title(c, options.title || 'KILLCAM', p.x + 14, p.y + (wide ? 30 : 18), 111, '#ffad95', 22);
  const x = p.x + (wide ? 136 : 14),
    width = p.x + p.w - x - 10;
  label(c, options.players || '', x, p.y + p.h - 39, { size: 15, minSize: 12, width });
  label(c, options.detail || '', x, p.y + p.h - 16, { size: 12, minSize: 10, fill: C.muted, width });
  const bar = { x: view.x, y: view.y + view.h - 4, w: view.w, h: 4 };
  rr(c, bar, C.line);
  if (options.progress > 0) rr(c, { ...bar, w: bar.w * clamp(options.progress, 0, 1) }, C.accent);
  if (skip)
    button(c, skip, options.controller ? 'X   SKIP' : options.touch ? 'TAP TO SKIP' : 'SPACE   SKIP', {
      primary: true,
    });
  c.restore();
  const hits = skip ? [hit('skip', skip, 'skip')] : [];
  return { kind: 'replay', view, panel: p, skip, hits, focusTargets: hits };
}

/** Normalized input ownership. All actions commit on release/accept and never mutate game state. */
export function createMatchMenuController(callbacks = {}) {
  let key = '',
    layout = null,
    focusId = '',
    press = null,
    epoch = 0;
  const notifyFocus = () => callbacks.onFocus?.(focusId, layout);
  const scrollTo = (value) => {
    if (!layout?.body || !layout.maxScroll) return false;
    const next = clamp(value, 0, layout.maxScroll);
    if (next === layout.scroll) return false;
    layout.scroll = next;
    callbacks.onScroll?.(next, layout);
    return true;
  };
  const ensureVisible = (target) => {
    if (!target?.scrollItem || !layout?.body) return;
    const top = target.contentY,
      bottom = top + target.h;
    if (top < layout.scroll) scrollTo(top);
    else if (bottom > layout.scroll + layout.body.h) scrollTo(bottom - layout.body.h);
  };
  const focus = (target) => {
    if (!target) return false;
    focusId = target.id;
    ensureVisible(target);
    notifyFocus();
    return true;
  };
  const targets = () => layout?.focusTargets?.filter((t) => !t.disabled) || [];
  const pageTo = (direction) => {
    if (!layout?.pageCount) return false;
    const next = clamp(layout.page + direction, 0, layout.pageCount - 1);
    if (next === layout.page) return false;
    layout.page = next;
    callbacks.onPage?.(next, layout);
    return true;
  };
  const activate = (target) => {
    if (!target || target.disabled) return false;
    if (target.action === 'page' && layout.pageCount) return pageTo(target.direction);
    if (target.action === 'page')
      return scrollTo(
        layout.scroll + target.direction * Math.max(layout.rowH || 48, layout.body.h - (layout.rowH || 48)),
      );
    if (target.action === 'back') {
      callbacks.onBack?.(layout);
      return true;
    }
    callbacks.onAction?.(target.action, target, layout);
    return true;
  };
  const move = (direction) => {
    const all = targets();
    if (!all.length) return false;
    const current = all.find((t) => t.id === focusId);
    if (!current) return focus(all[0]);
    const dx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0,
      dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0,
      cx = current.x + current.w / 2,
      cy = current.y + current.h / 2;
    let best = null,
      bestScore = Infinity;
    for (const t of all) {
      if (t === current) continue;
      const x = t.x + t.w / 2 - cx,
        y = t.y + t.h / 2 - cy,
        along = x * dx + y * dy,
        cross = Math.abs(x * dy - y * dx);
      if (along <= 1) continue;
      const score = along + cross * 3;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return focus(best);
  };
  const command = (value) => {
    if (!layout) return false;
    if (value === 'back') {
      callbacks.onBack?.(layout);
      return true;
    }
    if (value === 'accept') {
      const all = targets();
      return activate(all.find((t) => t.id === focusId) || all[0]);
    }
    if (value === 'previousTab' || value === 'nextTab') {
      const direction = value === 'previousTab' ? -1 : 1;
      if (layout.pageCount) return pageTo(direction);
      if (callbacks.onTab) {
        callbacks.onTab(direction, layout);
        return true;
      }
      return scrollTo(layout.scroll + direction * (layout.body?.h || 48));
    }
    if (value === 'home') return focus(targets().find((t) => t.scrollItem) || targets()[0]);
    if (value === 'end') {
      const list = targets().filter((t) => t.scrollItem);
      return focus(list[list.length - 1]);
    }
    if (['up', 'down', 'left', 'right'].includes(value)) return move(value);
    return false;
  };
  return {
    setLayout(nextKey, next) {
      if (nextKey !== key) {
        key = nextKey;
        epoch++;
        press = null;
        focusId = '';
      }
      layout = next;
      if (layout && !layout.focusTargets?.some((t) => t.id === focusId && !t.disabled)) {
        focusId = targets()[0]?.id || '';
        notifyFocus();
      }
      return layout;
    },
    getLayout: () => layout,
    getHits: () => layout?.hits || [],
    getFocus: () => focusId,
    clear() {
      key = '';
      layout = null;
      focusId = '';
      press = null;
      epoch++;
    },
    focus(id) {
      return focus(targets().find((t) => t.id === id));
    },
    command,
    key(code) {
      const map = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        Enter: 'accept',
        Space: 'accept',
        Escape: 'back',
        PageUp: 'previousTab',
        PageDown: 'nextTab',
        Home: 'home',
        End: 'end',
      };
      return command(map[code] || code);
    },
    gamepad(input = {}) {
      let handled = false;
      for (const [button, value] of [
        ['B', 'back'],
        ['A', 'accept'],
        ['LB', 'previousTab'],
        ['RB', 'nextTab'],
        ['UP', 'up'],
        ['DOWN', 'down'],
        ['LEFT', 'left'],
        ['RIGHT', 'right'],
      ])
        if (input[button]) {
          handled = command(value) || handled;
          break;
        }
      if (Math.abs(finite(input.scrollY)) > 0.12)
        handled =
          scrollTo((layout?.scroll || 0) + input.scrollY * 620 * clamp(input.dt, 0.001, 0.1)) || handled;
      return handled;
    },
    pointerDown({ id = 0, x, y, button = 0 } = {}) {
      if (!layout || press || button !== 0) return false;
      const target = [...(layout.hits || [])].reverse().find((t) => matchMenuContains(t, x, y)),
        inside = matchMenuContains(layout.panel, x, y);
      if (!target && !inside) return false;
      press = {
        id,
        x,
        y,
        epoch,
        targetId: target?.id || '',
        scroll: layout.scroll || 0,
        drag: false,
        scrollable: !!layout.maxScroll && matchMenuContains(layout.body, x, y),
      };
      if (target && !target.disabled && !press.scrollable) focus(target);
      return true;
    },
    pointerMove({ id = 0, x, y } = {}) {
      if (!press || id !== press.id) return false;
      if (press.scrollable && Math.hypot(x - press.x, y - press.y) > 8) press.drag = true;
      if (press.drag) scrollTo(press.scroll + press.y - y);
      return true;
    },
    pointerUp({ id = 0, x, y } = {}) {
      if (!press || id !== press.id) return false;
      const saved = press;
      press = null;
      if (saved.epoch !== epoch || saved.drag) return true;
      const target = layout?.hits?.find((t) => t.id === saved.targetId);
      if (target && matchMenuContains(target, x, y)) {
        if (!target.disabled) focus(target);
        activate(target);
      }
      return true;
    },
    pointerCancel(id) {
      if (press && (id == null || press.id === id)) {
        press = null;
        return true;
      }
      return false;
    },
    wheel({ x, y, deltaY } = {}) {
      if (!layout || !matchMenuContains(layout.panel, x, y)) return false;
      scrollTo((layout.scroll || 0) + finite(deltaY));
      return true;
    },
  };
}
