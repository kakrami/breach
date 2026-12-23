// Builder layout, input targets and controller focus use the same safe-area coordinates.
import { menuGlyph, drawBrand, T } from './menu-art.js?v=4.14.28';
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const blue = '#92dcf8';
const inside = (p, r) => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h;
const actions = {
  'Starting maps': 'room',
  'Generate map': 'terrain',
  'Restore autosave': 'undo',
  Controls: 'help',
  'Exit builder': 'exit',
  Publish: 'publish',
  'Map Check': 'verify',
  'Layer locks': 'builder',
  'Collision overlay': 'aimMark',
  'Save & exit': 'save',
  'Discard & exit': 'exit',
  'Show object': 'fit',
  'Show map': 'fit',
};
function lines(text, width) {
  const result = [];
  for (const para of (text || '').split('\n')) {
    let part = '';
    for (const word of para.split(/\s+/)) {
      if (part && (part + ' ' + word).length > Math.max(16, Math.floor(width / 7.35))) {
        result.push(part);
        part = '';
      }
      part += (part ? ' ' : '') + word;
    }
    if (part) result.push(part);
  }
  return result;
}
export function hudLayout(width, height, m, insets = {}) {
  const left = insets.left || 0,
    top = insets.top || 0,
    w = Math.max(1, width - left - (insets.right || 0)),
    h = Math.max(1, height - top - (insets.bottom || 0));
  const buttons = [],
    panels = [],
    labels = [];
  let scroll = null;
  const panel = (kind, x, y, w, h, opts = {}) => panels.push({ kind, x, y, w, h, ...opts });
  const add = (id, label, x, y, w, h, opts = {}) => buttons.push({ id, label, x, y, w, h, ...opts });
  const label = (text, x, y, maxWidth, kind = 'body', opts = {}) =>
    labels.push({ text, x, y, maxWidth, kind, ...opts });
  function row(items, x, y, width, opts = {}) {
    const bw = width / items.length;
    items.forEach(([id, title, config], i) => add(id, title, x + i * bw, y, bw, 48, { ...opts, ...config }));
  }
  function scroller(id, x, y, width, height, content) {
    const max = Math.max(0, content - height),
      offset = clamp(m.scroll || 0, 0, max);
    scroll = { id, offset, max, contentHeight: content, viewport: { x, y, w: width, h: height } };
    return scroll.viewport;
  }
  const p = m.panel,
    pad = w < 600 ? 6 : 12,
    header = h < 440 ? 48 : 56;
  if (!p) {
    const portrait = w < 540 && h > w,
      short = h < 420,
      brush = ['terrain', 'paint'].includes(m.mode),
      context = !m.pending && (m.selected || m.placing || brush),
      busy = m.pending || m.roadCount > 0 || m.footprintStarted,
      testWidth = portrait ? 64 : 96,
      saveWidth = w < 620 ? 48 : 88,
      right = w - pad - testWidth;
    panel('head', 0, 0, w, header);
    const menuW = m.building ? (w >= 735 ? 158 : 48) : 130;
    add('menu', m.building ? 'Map' : 'Collision', pad, 0, menuW, header, {
      icon: m.building ? 'menu' : 'aimMark',
      brand: m.building && menuW > 48,
      iconOnly: menuW === 48,
      disabled: !!busy,
    });
    const nameX = pad + menuW + 4,
      historyX = right - 96 - saveWidth;
    if (m.building) {
      const nameW = historyX - nameX;
      if (nameW > 30)
        add('settings', m.mapName || 'New map', nameX, 0, nameW, header, {
          name: nameW >= 72,
          icon: 'settings',
          iconOnly: nameW < 72,
          disabled: !!busy,
          detail: m.saving ? 'Saving…' : m.saveLabel,
        });
      add('undo', 'Undo', historyX, 0, 48, header, { icon: 'undo', iconOnly: true, disabled: !m.undo || busy });
      add('redo', 'Redo', historyX + 48, 0, 48, header, {
        icon: 'redo',
        iconOnly: true,
        disabled: !m.redo || busy,
      });
      add('save', m.saving ? 'Saving' : 'Save', right - saveWidth, 0, saveWidth, header, {
        icon: 'save',
        iconOnly: saveWidth === 48,
        disabled: busy || m.saving,
      });
    } else label('PLAYTEST', nameX + 6, header / 2, right - nameX - 12, 'title');
    add('playtest', m.building ? 'Test' : 'Edit', right, 0, testWidth, header, {
      icon: portrait ? '' : m.building ? 'play' : 'pen',
      accent: !m.building,
      test: m.building,
      disabled: !!busy,
    });
    if (m.building) {
      // Tool positions stay fixed while selecting, moving and changing an object.
      const stacked = w < 630,
        bottomH = stacked ? 54 : header,
        by = h - bottomH - (h < 350 ? 4 : pad);
      const tools = [
        ['pick', 'Objects', { icon: 'plus', accent: !busy && !brush, disabled: !!busy }],
        ...(brush
          ? [
              ['terrain', 'Shape', { icon: 'terrain', selected: m.mode === 'terrain' }],
              ['paint', 'Paint', { icon: 'paint', selected: m.mode === 'paint' }],
              ['weather', 'Weather', { icon: 'weather' }],
            ]
          : [
              ['ground', 'Ground', { icon: 'terrain', disabled: !!busy }],
              ['snap-toggle', 'Snap', { icon: 'snap', selected: m.snap }],
            ]),
        ['overview', m.overview ? 'Orbit' : 'Top', { icon: m.overview ? 'cube' : 'top', divide: true }],
        ['fit', 'Fit', { icon: 'fit' }],
      ];
      const slot = Math.min(108, (w - 2 * pad - 8) / tools.length),
        dockW = slot * tools.length + 8,
        dockX = (w - dockW) / 2;
      panel('foot', dockX, by, dockW, bottomH);
      tools.forEach(([id, title, opts], i) =>
        add(id, title, dockX + 4 + i * slot, by, slot, bottomH, { ...opts, stacked, nav: true }),
      );
      let hintW = w - 2 * pad,
        hintY = by - 15;
      let legendX = pad,
        legendY = header + pad + 13;
      if (context) {
        const side = portrait ? w - pad * 2 : Math.min(short ? 280 : 316, w * 0.45);
        const flip =
          m.selected &&
          m.target &&
          (portrait
            ? m.target.y - top > (by + header) / 2
            : m.target.x - left > Math.max(w * 0.5, w - pad - side - 36));
        const sx = portrait || flip ? pad : w - pad - side;
        const title = m.selected
          ? m.selectionLabel || 'Selection'
          : m.placing
            ? m.itemLabel || 'Object'
            : m.mode === 'paint'
              ? 'Paint · ' + m.materialLabel
              : 'Shape terrain';
        const rows = [],
          footer = [],
          line = (...items) => rows.push(items);
        if (m.selected) {
          if (m.details) {
            for (const it of m.details) {
              const split = it.label.indexOf(': ');
              line([
                it.id,
                it.label,
                {
                  ...it,
                  list: !it.slider,
                  field: split > 0 ? it.label.slice(0, split) : '',
                  detail: split > 0 ? it.label.slice(split + 2) : '',
                },
              ]);
            }
          } else {
            const modes = [
              ['move', 'Move', { icon: 'move', stacked: true, selected: m.tool === 'move' && !m.precision }],
            ];
            if (m.rotatable)
              modes.push([
                'rotate-tool',
                'Rotate',
                { icon: 'turn', stacked: true, selected: m.tool === 'rotate' },
              ]);
            if (m.resizable)
              modes.push(['scale-tool', 'Size', { icon: 'size', stacked: true, selected: m.tool === 'scale' }]);
            modes.push(['precision', 'Nudge', { icon: 'aimMark', stacked: true, selected: m.precision }]);
            rows.push(modes);
            if (m.tool === 'rotate')
              line(['turn-left', '−' + m.angle + '°'], ['turn-right', '+' + m.angle + '°']);
            else if (m.tool === 'scale') line(['scale-down', 'Smaller'], ['scale-up', 'Larger']);
            else if (m.precision) {
              const nudge = [
                ['nudge:x:-1', '←'],
                ['nudge:z:-1', '↑'],
                ['nudge:z:1', '↓'],
                ['nudge:x:1', '→'],
              ];
              rows.push(nudge);
              if (m.vertical) {
                const lift = [
                  ['lower-object', 'Lower'],
                  ['raise-object', 'Lift'],
                ];
                if (side - 12 >= 6 * 44) nudge.push(...lift);
                else rows.push(lift);
              }
            }
            if (m.roadSelected) line(['road-edit', 'Edit path']);
          }
          footer.push(
            ['edit', m.details ? 'Less' : 'Properties', { selected: !!m.details }],
            ['copy', 'Copy', { icon: 'copy' }],
            ['erase', 'Delete', { danger: true, icon: 'delete' }],
          );
        } else if (brush) {
          const b = m.brush;
          if (m.mode === 'terrain')
            rows.push(
              ['raise', 'lower', 'smooth', 'level'].map((t, i) => [
                'brush-tool:' + t,
                ['Raise', 'Lower', 'Smooth', 'Flatten'][i],
                { selected: b.tool === t },
              ]),
            );
          line([
            'brush-radius',
            'Radius',
            { slider: true, value: b.radius, min: m.brushMinRadius || 2, max: 30, step: 2, unit: ' m' },
          ]);
          if (m.mode === 'terrain') {
            line([
              'brush-rate',
              'Rate',
              { slider: true, value: b.rate, min: 0.25, max: 8, step: 0.25, unit: '×' },
            ]);
            if (b.tool === 'level') {
              line([
                'sample-height',
                b.sampleHeight ? 'Height from first touch' : 'Fixed height',
                { selected: b.sampleHeight },
              ]);
              if (!b.sampleHeight)
                line([
                  'brush-height',
                  'Height',
                  { slider: true, value: b.level, min: -6, max: 6, step: 0.25, unit: ' m' },
                ]);
            }
          }
        } else if (m.footprintMode) {
          line(
            ['floor-down', '−', { disabled: m.buildingLevels <= 1 }],
            [
              'floor-count',
              m.buildingLevels + (m.buildingLevels === 1 ? ' floor' : ' floors'),
              { disabled: true },
            ],
            ['floor-up', '+', { disabled: m.buildingLevels >= 5 }],
          );
          footer.push(['done', 'Cancel']);
        } else if (m.roadMode) {
          line(
            ['road-smooth', m.roadSmooth ? 'Curve' : 'Straight', { selected: m.roadSmooth }],
            ['road-reverse', 'Other end', { disabled: m.roadCount < 2 }],
          );
          line(['road-back', 'Remove point', { disabled: !m.roadCount }]);
          footer.push(
            ['done', 'Cancel'],
            ['road-finish', 'Finish', { accent: true, disabled: m.roadCount < 2 }],
          );
        } else {
          if (m.placementVertical)
            line(
              ['rotate', 'Rotate', { icon: 'turn' }],
              ['placement-lower', 'Lower'],
              ['placement-raise', 'Lift'],
            );
          else if (m.itemType === 'prefab') line(['rotate', 'Rotate']);
          footer.push(
            ['repeat', 'Repeat', { selected: m.repeat, icon: 'copy' }],
            ['done', m.repeat ? 'Done' : 'Cancel'],
          );
        }
        const titleH = short ? 40 : 44,
          footH = footer.length ? 56 : 8,
          maxH = by - header - 2 * pad - (portrait ? 28 : 0),
          sh = Math.min(
            titleH + 48 * rows.length + footH,
            portrait && m.selected
              ? Math.min(maxH, Math.max(titleH + footH + 48, (by - header) * 0.43 - pad))
              : maxH,
          ),
          sy = portrait && !flip ? by - pad - sh : header + pad;
        if (flip) legendX = w - pad - 100;
        if (portrait && flip) legendY = sy + sh + 18;
        panel('inspector', sx, sy, side, sh, { divider: !!footer.length });
        const close = m.selected && !m.pending;
        label(
          title,
          sx + 12,
          sy + titleH / 2,
          side - (close ? (m.multi ? 148 : 104) : brush ? 98 : 24),
          'section',
        );
        if (brush) add('done', 'Done', sx + side - 82, sy, 76, titleH, { accent: true });
        if (close && m.multi)
          add('multi', 'Multi', sx + side - 132, sy, 44, titleH, {
            icon: 'multi',
            iconOnly: true,
            selected: true,
          });
        if (close) add('focus', 'Focus', sx + side - 88, sy, 44, titleH, { icon: 'aimMark', iconOnly: true });
        if (close)
          add('deselect', 'Deselect', sx + side - 44, sy, 44, titleH, { icon: 'close', iconOnly: true });
        const clip = scroller(
          'work:' + m.mode + ':' + (m.details ? m.selectionLabel : 'tools'),
          sx + 6,
          sy + titleH,
          side - 12,
          sh - titleH - footH,
          rows.length * 48,
        );
        rows.forEach((items, i) =>
          row(items, clip.x, clip.y + i * 48 - scroll.offset, clip.w, { clip, segment: true }),
        );
        if (footer.length) row(footer, sx + 6, sy + sh - 52, side - 12, { segment: true });
        if (portrait && !flip) hintY = sy - 14;
        else if (!portrait && sy + sh > by - 34) hintW = w - side - 3 * pad;
      }
      if (m.multi && !m.selected && !busy)
        add('multi', 'Multi', w - pad - 90, header + pad, 90, 44, { icon: 'multi', selected: true });
      if (m.spacing && !brush && (!portrait || legendY + 28 < hintY))
        label('Grid  ' + m.spacing + ' m', legendX, legendY, 100, 'grid');
      const invalid = (m.pending || m.placing) && !m.valid;
      const hint =
        (invalid && m.tip) ||
        m.notice ||
        (m.controllerAiming
          ? brush
            ? 'Hold A to brush    B Done'
            : m.placing
              ? 'A Place    LB / RB Rotate    B Cancel'
              : m.selected
                ? 'D-pad Adjust    X Copy    LS Tools    B Back'
                : 'A Select    Y Objects    LS Tools    Menu Map'
          : m.placing
            ? m.footprintMode || m.roadMode
              ? m.tip
              : m.touch
                ? 'Tap to place · drag to position'
                : 'Click to place · drag to position'
            : m.multi
              ? 'Tap objects to toggle · empty ground clears'
              : m.intro && !m.selected && !brush
                ? m.touch
                  ? m.overview
                    ? 'Drag to pan · pinch to zoom'
                    : 'Drag to orbit · two fingers to pan or zoom'
                  : m.overview
                    ? 'Drag to pan · scroll to zoom'
                    : 'Drag to orbit · right-drag to pan · scroll to zoom'
                : '');
      if (hint)
        label(hint, legendX > pad && !portrait ? w - pad - hintW : pad, hintY, hintW, 'hint', {
          color: m.notice ? T.accent : invalid ? '#ffb49c' : T.text,
        });
    } else {
      add('place', 'Fire test', w - pad - 100, h - 104, 100, 48, { segment: true });
    }
    if (!m.building || m.controllerAiming)
      label('', (m.cursor?.x ?? width / 2) - left, (m.cursor?.y ?? height / 2) - top, 20, 'reticle');
    for (const pt of m.roadHandles || []) {
      const x = pt.x - left,
        y = pt.y - top;
      if (x > 18 && x < w - 18 && y > header + 16 && y < h - 70 && !panels.some((r) => inside({ x, y }, r)))
        label(pt.label, x, y, 28, 'node');
    }
  } else {
    const keyboard = p.kind === 'keyboard',
      library = p.kind === 'library',
      dialog = ['exit', 'confirm', 'error', 'working', 'restore'].includes(p.page);
    const pw = Math.min(
        w - pad * 2,
        keyboard ? 640 : library ? 984 : dialog ? 410 : p.page === 'map' ? 498 : 454,
      ),
      px = library || keyboard || dialog ? (w - pw) / 2 : p.page === 'edit' ? w - pw - pad : pad;
    const tw = pw - 24,
      tabs = p.tabs || [],
      tabRows = Math.ceil(tabs.length / Math.max(1, Math.floor(tw / (tw < 620 ? 72 : 80)))),
      tc = Math.ceil(tabs.length / Math.max(1, tabRows));
    const primary = p.primaryPair ? p.items.slice(0, 2) : [],
      items = (p.items || []).slice(primary.length),
      desc = lines(p.description, tw - 18),
      descH = desc.length ? desc.length * 19 + 14 : 0,
      capacity = Math.max(2, Math.floor(tw / 132)),
      cols = library
        ? Math.min(
            capacity,
            Math.max(3, Math.ceil(items.length / Math.max(1, Math.ceil(items.length / capacity)))),
          )
        : 1,
      rowH = library ? (h < 450 ? 98 : 124) : 50,
      rows = [],
      topH = 56 + tabRows * 48 + (primary.length ? 54 : 0),
      footer = m.notice || m.controllerAiming ? 34 : 12;
    // Keep sliders full width. Group peers so one short screen can hold an entire task.
    for (let i = 0; i < items.length;) {
      let count = 1;
      if (library) count = cols;
      else if (['confirm', 'restore'].includes(p.page)) count = 2;
      else if (p.page === 'map' && tw >= 346) count = 2;
      else if (items[i].swatch) {
        while (count < (tw >= 390 ? 3 : 2) && items[i + count]?.swatch) count++;
      } else if (p.page === 'weather' && items[i].preset && tw >= 346 && items[i + 1]?.preset) count = 2;
      rows.push(items.slice(i, i + count));
      i += count;
    }
    const bodyH = descH + rows.length * rowH,
      ph = Math.min(h - 2 * pad, keyboard ? 448 : topH + footer + Math.max(bodyH, 48)),
      py = library ? Math.max(pad, (h - Math.max(ph, topH + footer + rowH * 5)) / 2) : (h - ph) / 2;
    panel('backdrop', -left, -top, width, height);
    panel('sheet', px, py, pw, ph);
    if (!keyboard && !dialog)
      add('close', p.back ? 'Back' : 'Close', px + 4, py + 4, 48, 48, {
        icon: p.back ? 'back' : 'close',
        iconOnly: true,
        disabled: p.busy || p.title === 'Working…',
      });
    const inset = keyboard || dialog ? 16 : 57;
    label(p.title, px + inset, py + 29, pw - inset - (library ? 91 : 13), 'title');
    if (library)
      label(items.length + (items.length === 1 ? ' ITEM' : ' ITEMS'), px + pw - 14, py + 28, 78, 'count');
    if (keyboard) {
      const wide = pw >= 492,
        cols = p.numeric ? 3 : wide ? 10 : Math.min(8, Math.max(1, Math.floor((pw - 16) / 48)));
      const alphabet = p.caps ? 'QWERTYUIOPASDFGHJKLZXCVBNM' : 'qwertyuiopasdfghjklzxcvbnm';
      const chars = p.numeric ? '1234567890.-' : p.digits ? '1234567890.-_@!?,:;()[]{}"/+=*#%&' : alphabet;
      const groups =
        !p.numeric && !p.digits && wide
          ? [chars.slice(0, 10), chars.slice(10, 19), chars.slice(19)]
          : Array.from({ length: Math.ceil(chars.length / cols) }, (_, i) =>
              chars.slice(i * cols, (i + 1) * cols),
            );
      const keyRows = groups.map((group) => [...group].map((ch) => ['text:' + ch, ch]));
      const options = p.numeric
        ? [
            ['text:back', 'Back'],
            ['text:clear', 'Clear'],
          ]
        : [
            ['text:digits', p.digits ? 'ABC' : '123'],
            ['text:caps', 'Shift'],
            ['text:space', 'Space'],
            ['text:back', 'Back'],
            ['text:clear', 'Clear'],
          ];
      for (let i = 0; i < options.length; i += cols) keyRows.push(options.slice(i, i + cols));
      label((p.value || '') + '│', px + 12, py + 76, tw, 'field');
      const viewport = scroller(p.scope, px + 8, py + 98, pw - 16, ph - 156, keyRows.length * 48),
        kw = Math.min(p.numeric ? 100 : 70, (pw - 16) / cols);
      keyRows.forEach((keys, j) => {
        const x = px + (pw - keys.length * kw) / 2;
        keys.forEach(([id, text], i) =>
          add(id, text, x + i * kw, viewport.y + j * 48 - scroll.offset, kw, 48, {
            clip: viewport,
            segment: true,
          }),
        );
      });
      row(
        [
          ['text:cancel', 'Cancel'],
          ['text:done', 'Done', { accent: true }],
        ],
        px + 8,
        py + ph - 54,
        pw - 16,
        { segment: true },
      );
    } else {
      tabs.forEach((it, i) => {
        const count = Math.min(tc, tabs.length - Math.floor(i / tc) * tc);
        add(
          it.id,
          it.label,
          px + 12 + ((i % tc) * tw) / count,
          py + 52 + Math.floor(i / tc) * 48,
          tw / count,
          48,
          { ...it, tab: true },
        );
      });
      primary.forEach((it, i) =>
        add(it.id, it.label, px + 12 + (i * tw) / primary.length, py + 54, tw / primary.length, 48, {
          ...it,
          icon: actions[it.label],
          segment: true,
        }),
      );
      const clip = scroller(p.scope, px + 12, py + topH, tw, ph - topH - footer, bodyH),
        y0 = clip.y - scroll.offset;
      desc.forEach((line, i) => label(line, clip.x + 8, y0 + i * 19 + 15, tw - 16, 'body', { clip }));
      rows.forEach((itemsInRow, line) =>
        itemsInRow.forEach((it, i) => {
          const columns = library ? cols : itemsInRow.length,
            segment = ['confirm', 'restore'].includes(p.page);

          const danger = /^(Discard|Delete|Remove |Reset shaping|Flatten entire|Exit builder)/.test(it.label);
          const value = it.label.match(/^([^:]+): (.+)$/);
          add(it.id, it.label, clip.x + (i * tw) / columns, y0 + descH + line * rowH, tw / columns, rowH, {
            clip,
            list: !library && !segment,
            segment,
            danger,
            icon: actions[it.label],
            field: value?.[1],
            detail: value?.[2],
            ...it,
          });
        }),
      );
      if (footer > 12)
        label(
          m.notice || (tabs.length ? 'LB / RB  Tabs     A  Select     B  Back' : 'A  Select     B  Back'),
          px + 14,
          py + ph - 17,
          tw,
          'body',
          { color: m.notice ? T.accent : T.muted },
        );
    }
  }
  for (const el of [...buttons, ...panels, ...labels, ...(scroll ? [scroll.viewport] : [])]) {
    el.x += left;
    el.y += top;
  }
  return { width, height, buttons, panels, labels, scroll, scope: p?.scope || 'workspace' };
}

export function paintHUD(c, layout, { focus = '', pressed = '', hover = '', images = new Map() } = {}) {
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const fade = (x, y, w, h, a, b, vertical = false) => {
    const g = c.createLinearGradient(x, y, x + (vertical ? 0 : w), y + (vertical ? h : 0));
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    rect(x, y, w, h, g);
  };
  const circle = (x, y, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  };
  const font = (n, display = false) => {
    c.font = '700 ' + n + 'px ' + (display ? '"Breach Display",' : '') + 'Inter,Arial,sans-serif';
  };
  function text(value, x, y, max, size = 14, color = T.text, align = 'left', display = false, tail = false) {
    if (max < 5) return;
    font(size, display);
    let s = String(value ?? '');
    if (c.measureText(s).width > max) {
      while (s.length && c.measureText(s + '…').width > max) s = tail ? s.slice(1) : s.slice(0, -1);
      s = tail ? '…' + s : s + '…';
    }
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(s, x, y + (display ? 1 : 0));
  }
  const clipped = (item, run) => {
    const r = item.clip;
    if (!r) return run();
    if (item.y + (item.h || 14) < r.y || item.y - (item.h ? 0 : 14) > r.y + r.h) return;
    c.save();
    c.beginPath();
    c.rect(r.x, r.y, r.w, r.h);
    c.clip();
    run();
    c.restore();
  };
  for (const { kind, x, y, w, h, divider } of layout.panels) {
    if (kind === 'backdrop') {
      fade(x, y, w, h, '#020a12b8', '#030c1659');
      continue;
    }
    const bar = kind === 'head' || kind === 'foot';
    c.save();
    c.shadowColor = '#02080c73';
    c.shadowBlur = bar ? 14 : 22;
    c.shadowOffsetY = 4;
    if (kind === 'head') fade(x, y, w, h, '#0d202cfc', '#081420ef');
    else {
      const g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#132836fa');
      g.addColorStop(1, '#06111bf5');
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w, y);
      c.lineTo(x + w, y + h - 10);
      c.lineTo(x + w - 10, y + h);
      c.lineTo(x, y + h);
      c.closePath();
      c.fillStyle = g;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = '#b8e4ff55';
      c.lineWidth = 1;
      c.stroke();
    }
    c.restore();
    rect(x, y + (kind === 'head' ? h - 1 : 0), w, 1, '#9bd5ec47');
    if (divider) rect(x + 9, y + h - 55, w - 18, 1, '#9fc7dc42');
    if (!bar) {
      rect(x, y, Math.min(58, w), 3, blue);
      if (kind === 'sheet') rect(x + 12, y + 52, w - 24, 1, '#aacbdf3d');
    }
  }
  for (const b of layout.buttons)
    clipped(b, () => {
      const { x, y, w, h, id, icon } = b,
        mx = x + w / 2,
        my = y + h / 2,
        hot = hover === id || pressed === id,
        color = b.accent
          ? T.bg
          : b.test
            ? T.accent
            : b.danger
              ? '#ff9b8a'
              : b.selected || b.highlight
                ? '#b6ebff'
                : b.tab
                  ? T.muted
                  : T.text;
      c.save();
      if (b.disabled) c.globalAlpha = 0.39;
      if (b.divide) rect(x, y + 10, 1, h - 20, '#b3cddd55');
      if (b.test) {
        rect(x + 4, y + 6, w - 8, h - 12, '#d0ff4317');
        c.strokeStyle = '#d0ff435c';
        c.strokeRect(x + 4.5, y + 6.5, w - 9, h - 13);
      }
      if (b.accent) {
        const t = y + 4,
          bt = y + h - 4;
        c.beginPath();
        c.moveTo(x + 2, t);
        c.lineTo(x + w - 2, t);
        c.lineTo(x + w - 2, bt - 9);
        c.lineTo(x + w - 11, bt);
        c.lineTo(x + 2, bt);
        c.closePath();
        c.fillStyle = pressed === id ? '#a0cf32' : hot ? '#e4ff90' : T.accent;
        c.fill();
      } else if (b.tile) {
        fade(x + 3, y + 3, w - 6, h - 6, '#293e4a', '#10202c', true);
        rect(x + 3, y + h - 4, w - 6, 1, '#90b6c563');
      } else if (b.nav || (b.segment && !b.slider && !b.list)) {
        if (b.selected) fade(x + 2, y + 4, w - 4, h - 8, '#54c9f430', '#54c9f445', true);
      } else if (b.segment || b.highlight || b.selected || b.list) {
        const on = b.highlight || b.selected;
        fade(
          x + 2,
          y + 3,
          w - 4,
          h - 6,
          on ? '#326880ae' : b.list ? '#2a41516e' : '#293f4dc4',
          on ? '#23445880' : '#1c344255',
        );
        rect(x + 2, y + h - 4, w - 4, 1, '#96bbc732');
      }
      if (b.selected && !b.list) rect(x + 5, y + h - 3, w - 10, 3, blue);
      if (hot && !b.accent && !b.disabled)
        rect(x + 2, y + 2, w - 4, h - 4, pressed === id ? '#b6ecff44' : '#d5eeff1c');
      if (b.brand) {
        menuGlyph(c, icon, x + 17, my, 20, T.text);
        drawBrand(c, x + 37, my - 17, 101);
        text('MAP BUILDER', x + 38, my + 11, w - 40, 11, blue);
        rect(x + w - 5, y + 10, 1, h - 20, '#9fc7dc52');
      } else if (b.name) {
        const title = String(b.label).toUpperCase(),
          space = w - 26;
        text(title, x + 6, my - 7, space, Math.min(17, w < 110 ? 12 : 16), color, 'left', true);
        const tx = x + 6 + c.measureText(title).width;
        menuGlyph(c, 'settings', Math.min(x + w - 11, tx + 15), my - 7, 15, blue);
        if (b.detail) text(b.detail, x + 6, my + 11, w - 10, 11, T.muted);
      } else if (b.slider) {
        const n = Number(b.value) || 0,
          t = clamp((n - b.min) / Math.max(0.00001, b.max - b.min), 0, 1);
        text(b.label, x + 13, my - 8, w - 94, 13, color);
        text(Number(n.toFixed(2)) + (b.unit || ''), x + w - 13, my - 8, 78, 13, blue, 'right');
        rect(x + 14, my + 10, w - 28, 3, '#47606e');
        rect(x + 14, my + 10, (w - 28) * t, 3, blue);
        circle(x + 14 + (w - 28) * t, my + 11.5, 6, T.text);
      } else if (b.tile) {
        const img = images.get(b.thumbnail);
        if (img?.width) {
          const s = Math.min((w - 12) / img.width, (h - 30) / img.height);
          c.drawImage(img, mx - (img.width * s) / 2, y + 4, img.width * s, img.height * s);
        } else menuGlyph(c, b.icon || 'cube', mx, my - 11, b.icon ? 34 : 25, b.tint || T.blue);
        text(b.label, mx, y + h - 16, w - 12, 13, T.text, 'center');
      } else if (b.list) {
        if (b.swatch) circle(x + 17, my, 8, b.swatch);
        if (icon || b.subtitle)
          menuGlyph(c, icon || 'warning', x + 22, my, 18, b.tone === 'bad' ? T.red : icon ? color : blue);
        const dx = b.swatch ? 31 : icon || b.subtitle ? 40 : 14,
          end = x + w - 16;
        if (b.swatch) {
          text(b.label, x + dx, my, w - dx - 5, 12, color);
          if (b.selected) rect(x + 3, y + h - 4, w - 6, 2, blue);
        } else if (b.subtitle) {
          text(b.label, x + dx, my - 8, w - dx - 16, 13, b.tone === 'bad' ? T.red : color);
          text(b.subtitle, x + dx, my + 10, w - dx - 16, 12, T.muted);
        } else if (b.field) {
          const toggle = ['On', 'Off', 'Locked', 'Unlocked'].includes(b.detail),
            on = ['Locked', 'On'].includes(b.detail);
          text(b.field, x + dx, my, w * 0.58 - dx, 14, color);
          if (toggle) {
            c.lineCap = 'round';
            c.strokeStyle = on ? '#5088a1' : '#334550';
            c.lineWidth = 18;
            c.beginPath();
            c.moveTo(end - 26, my);
            c.lineTo(end - 10, my);
            c.stroke();
            circle(end - (on ? 10 : 26), my, 7, on ? '#c2efff' : T.muted);
            text(b.detail, end - 46, my, w * 0.4 - 46, 12, on ? blue : T.muted, 'right');
          } else {
            text(b.detail, end - 21, my, w * 0.42 - 33, 13, blue, 'right');
            menuGlyph(c, 'next', end - 4, my, 14, T.muted);
          }
        } else {
          text(b.label, x + dx, my, w - dx - (b.link || b.selected ? 30 : 8), w < 205 ? 12 : 14, color);
          if (b.selected || b.link)
            menuGlyph(c, b.selected ? 'check' : 'next', end - 5, my, 16, b.selected ? blue : T.muted);
        }
      } else if (b.iconOnly) menuGlyph(c, icon, mx, my, 20, color);
      else if (b.stacked) {
        menuGlyph(c, icon, mx, my - 8, 18, color);
        text(b.label, mx, my + 12, w - 2, w < 60 ? 11 : 12, color, 'center');
      } else {
        const display = !!(b.accent || b.nav || b.test),
          size = b.accent ? 16 : b.nav ? 14 : b.tab && w < 86 ? 12 : w < 48 ? 11 : w < 68 ? 12 : 13,
          str = display ? b.label.toUpperCase() : b.label;
        font(size, display);
        const dx = icon && (w > 82 || c.measureText(str).width + 30 <= w) ? 24 : 0;
        if (dx)
          menuGlyph(c, icon, mx - (Math.min(c.measureText(str).width, w - dx - 6) + dx) / 2 + 9, my, 18, color);
        text(str, mx + dx / 2, my, w - dx - 5, size, color, 'center', display);
      }
      if (focus === id && !b.disabled) {
        c.strokeStyle = '#020812';
        c.lineWidth = 4;
        c.strokeRect(x + 3, y + 3, w - 6, h - 6);
        c.strokeStyle = '#fcfdff';
        c.lineWidth = 2;
        c.strokeRect(x + 3, y + 3, w - 6, h - 6);
      }
      c.restore();
    });
  for (const l of layout.labels)
    clipped(l, () => {
      const { x, y, maxWidth: w, kind, text: s } = l;
      if (kind === 'grid') {
        rect(x, y - 13, w, 26, '#06111bc9');
        menuGlyph(c, 'top', x + 15, y, 15, blue);
        text(s, x + 29, y, w - 31, 12, T.text);
      } else if (kind === 'hint') {
        font(12);
        const width = Math.min(w, c.measureText(s).width + 22);
        rect(x, y - 12, width, 24, '#06111bd9');
        text(s, x + 10, y, width - 15, 12, l.color);
      } else if (kind === 'node') {
        circle(x, y, 14, T.accent);
        text(s, x, y, 26, 13, T.bg, 'center');
      } else if (kind === 'reticle') {
        for (const [size, col] of [
          [4, T.bg],
          [2, T.text],
        ]) {
          rect(x - 7, y - size / 2, 14, size, col);
          rect(x - size / 2, y - 7, size, 14, col);
        }
      } else if (kind === 'count') text(s, x, y, w, 11, blue, 'right');
      else if (kind === 'field') {
        rect(x, y + 16, w, 2, blue);
        text(s, x + 4, y, w - 8, 16, T.text, 'left', false, true);
      } else if (kind === 'title' || kind === 'section')
        text(s.toUpperCase(), x, y, w, kind === 'title' ? 21 : 16, T.text, 'left', true);
      else text(s, x, y, w, 13, l.color || '#c0d2dc');
    });
  const sc = layout.scroll;
  if (sc?.max) {
    const { x, y, w, h } = sc.viewport,
      thumb = Math.min(h, Math.max(20, (h * h) / sc.contentHeight));
    rect(x + w - 2, y, 2, h, T.line);
    rect(x + w - 2, y + ((h - thumb) * sc.offset) / sc.max, 2, thumb, blue);
  }
}
