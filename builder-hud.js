// One canvas owns builder painting, hit testing, focus, text keys and scrolling.
// Document edits still go through EditorSession's command/preview pipeline.
import { GAMEPAD_BUTTON as B } from './gamepad-input.js?v=4.14.132';
import { hudLayout, paintHUD } from './builder-view.js?v=4.14.132';
export { hudLayout, paintHUD };
// Keep fixed actions above and below the scroll area in navigation order, even
// when the virtual rows lie outside the viewport. Horizontal input stays in-row.
export function builderNeighbor(current, list, dx, dy, scroll) {
  const cx = current.x + current.w / 2;
  const row = (b) =>
    b.clip && scroll
      ? b.clip.y + ((b.y + scroll.offset - b.clip.y) * b.clip.h) / Math.max(b.clip.h, scroll.contentHeight)
      : b.y;
  const cy = row(current);
  let next = null,
    nearest = Infinity,
    side = Infinity;
  for (const b of list) {
    if (b === current || b.disabled) continue;
    const delta = b.x + b.w / 2 - cx,
      d = row(b) - cy;
    if (dx && Math.abs(d) > 0.01) continue;
    const dist = dx ? delta * dx : d * dy;
    if (dist <= 0.01) continue;
    if (dist < nearest || (dist === nearest && Math.abs(delta) < side)) {
      next = b;
      nearest = dist;
      side = Math.abs(delta);
    }
  }
  return next;
}

const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const intersect = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const hit = (p, b) => inside(p, b) && (!b.clip || inside(p, b.clip));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function createBuilderHUD({ stage, active, model, action, lift, pause, images = new Map() }) {
  const canvas = stage.tagName?.toLowerCase() === 'canvas' ? stage : document.createElement('canvas');
  canvas.id = 'builderHUD';
  canvas.setAttribute('role', 'application');
  canvas.setAttribute(
    'aria-label',
    'Map builder. Canvas controls. Tab focuses tools; arrows move; Enter selects; Escape goes back.',
  );
  canvas.tabIndex = 0;
  if (canvas !== stage) stage.appendChild(canvas);
  const ctx = canvas.getContext('2d'),
    scrolls = new Map(),
    focusMemory = new Map();
  let layout = { buttons: [], panels: [], labels: [] },
    paintSignature = '',
    imageVersion = 0,
    focus = '',
    hover = '',
    navigating = false,
    pressed = null,
    toolbarFocus = false,
    scope = '',
    w = 0,
    h = 0,
    lastSize = '',
    inspectorKey = '', inspectorFlip;
  // A preview requires a GPU readback. Keep the picker responsive by preparing
  // one visible tile per frame, even when the library contains hundreds of items.
  let previewFrame = 0;
  const nextPreview = () =>
    layout.buttons.find((b) => b.preview && !images.has(b.thumbnail) && (!b.clip || intersect(b, b.clip)));
  function renderPreview() {
    previewFrame = 0;
    if (!active()) return;
    const b = nextPreview();
    if (!b) return;
    try {
      images.set(b.thumbnail, b.preview());
    } catch (error) {
      images.set(b.thumbnail, null);
      console.warn('Map preview unavailable', b.label, error);
    }
    imageVersion++;
    render();
  }
  function render() {
    const visible = active();
    canvas.hidden = !visible;
    if (!visible) {
      pressed = null;
      return;
    }
    const rect = stage.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    if (w < 1 || h < 1) return;
    const size = w + ':' + h;
    if (lastSize && size !== lastSize) cancelPress();
    lastSize = size;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    const m = model(),
      style = getComputedStyle(stage),
      insets = Object.fromEntries(
        ['left', 'right', 'top', 'bottom'].map((k) => [
          k,
          parseFloat(style.getPropertyValue('--builder-safe-' + k)) || 0,
        ]),
      );
    // Return the sticks and action buttons to the scene after choosing a tool.
    if (m.panel || !m.building) toolbarFocus = false;
    const nextScope = m.panel?.scope || m.panel?.title || 'workspace';
    if (nextScope !== scope) {
      hover = '';
      if (scope) focusMemory.set(scope, focus);
      if (nextScope === 'workspace') {
        focusMemory.clear();
        for (const id of scrolls.keys()) if (!id.startsWith('workspace:')) scrolls.delete(id);
      }
      cancelPress();
      scope = nextScope;
      focus = focusMemory.get(scope) || '';
    }
    // Anchor the inspector for the current selection. Orbiting or dragging
    // past the center no longer sends controls across the screen.
    const selectionKey = (m.selectionKey || '') + ':' + size;
    if (!m.selected || m.panel || selectionKey !== inspectorKey) {
      inspectorFlip = undefined;
      inspectorKey = selectionKey;
    }
    if (m.selected && !m.panel) {
      if (inspectorFlip === undefined && m.target) {
        const width = Math.max(1,w-insets.left-insets.right), height = Math.max(1,h-insets.top-insets.bottom);
        const portrait = width < 540 && height > width, pad = width < 600 ? 6 : 12;
        const side = portrait ? width - 2*pad : Math.min(height < 420 ? 280 : 316,width*.45);
        const header = height < 440 ? 48 : 56;
        const by = height - (width<630 ? 54 : header) - (height<350?4:pad);
        inspectorFlip = portrait ? m.target.y-insets.top > (by+header)/2
          : m.target.x-insets.left > Math.max(width*.5,width-pad-side-36);
      }
      m.inspectorFlip = inspectorFlip;
    }
    const first = hudLayout(w, h, m, insets);
    m.scroll = scrolls.get(first.scroll?.id) || 0;
    layout = hudLayout(w, h, m, insets);
    if (pressed?.slider) {
      const b = layout.buttons.find((b) => b.id === pressed.id);
      if (b) b.value = pressed.value;
    }
    const list = layout.buttons.filter((b) => !b.disabled);
    if (!list.some((b) => b.id === focus))
      focus =
        m.panel || toolbarFocus
          ? (
              list.find((b) => b.tab && b.selected) ||
              list.find((b) => b.id !== 'close' && (!b.clip || intersect(b, b.clip))) ||
              list[0]
            )?.id || ''
          : '';
    if (!previewFrame && nextPreview()) previewFrame = requestAnimationFrame(renderPreview);
    const ring = navigating && (m.panel || toolbarFocus) ? focus : '';
    const key = JSON.stringify([w, h, scale, layout, ring, hover, pressed?.id, imageVersion]);
    if (key === paintSignature) return;
    paintSignature = key;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paintHUD(ctx, layout, { focus: ring, hover, pressed: pressed?.id, images });
  }
  function point(ev) {
    const r = stage.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }
  function stop(ev) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }
  function cancelPress() {
    const p = pressed;
    pressed = null;

    lift?.(0);
    if (p && stage.hasPointerCapture?.(p.pointer)) stage.releasePointerCapture(p.pointer);
  }
  function setScroll(n) {
    if (!layout.scroll) return;
    scrolls.set(layout.scroll.id, clamp(n, 0, layout.scroll.max));
    render();
  }
  function reveal(id) {
    const b = layout.buttons.find((b) => b.id === id),
      s = layout.scroll;
    if (!b?.clip || !s) return;
    if (b.h > s.viewport.h) {
      setScroll(s.offset + b.y - s.viewport.y);
      return;
    }
    if (b.y < s.viewport.y) setScroll(s.offset + b.y - s.viewport.y);
    else if (b.y + b.h > s.viewport.y + s.viewport.h)
      setScroll(s.offset + b.y + b.h - s.viewport.y - s.viewport.h);
  }
  function down(ev) {
    if (!active() || ev.button > 0) return;
    if (document.pointerLockElement) return;
    navigating = false;
    if (ev.pointerType !== 'mouse') hover = '';
    render();
    const p = point(ev),
      b = [...layout.buttons].reverse().find((b) => hit(p, b));
    toolbarFocus = false;
    if (!b && !model().panel && !layout.panels.some((r) => inside(p, r))) {
      focus = '';
      return;
    }
    stop(ev);
    if (pressed) return;
    const outside = !b && model().panel && !layout.panels.some((r) => r.kind === 'sheet' && inside(p, r));
    if (b?.disabled && !b.clip) return;
    canvas.focus?.({ preventScroll: true });
    pressed = {
      id: b?.id || '',
      outside,
      pointer: ev.pointerId,
      scope,
      start: p,
      hold: b?.hold || 0,
      slider: b?.slider && !b.disabled ? { ...b } : null,
      value: b?.value,
      scroll: layout.scroll && inside(p, layout.scroll.viewport) ? { ...layout.scroll } : null,
      dragged: false,
    };
    stage.setPointerCapture?.(ev.pointerId);
    if (b?.hold) lift?.(b.hold);
    else if (model().building || model().panel || b?.id !== 'place') pause?.();
    if (b?.slider) pressed.value = sliderValue(b, p);
    if (b) focus = b.id;
    render();
  }
  function sliderValue(b, p) {
    return clamp(
      Math.round((b.min + clamp((p.x - b.x - 14) / (b.w - 28), 0, 1) * (b.max - b.min)) / b.step) * b.step,
      b.min,
      b.max,
    );
  }
  function commitSlider(b, value) {
    action((b.id.startsWith('ui:') ? 'value:' : '') + b.id + ':' + value);
  }
  function release(ev, cancel = false) {
    if (pressed?.pointer !== ev.pointerId) return;
    stop(ev);
    const p = pressed;
    pressed = null;
    lift?.(0);
    if (stage.hasPointerCapture?.(ev.pointerId)) stage.releasePointerCapture(ev.pointerId);
    if (!cancel && p.scope === scope && !p.dragged) {
      if (p.outside) {
        if (!layout.panels.some((r) => r.kind === 'sheet' && inside(point(ev), r))) action('close');
      } else if (p.slider) commitSlider(p.slider, p.value);
      else if (!p.hold) {
        const b = layout.buttons.find((b) => b.id === p.id);
        if (b && !b.disabled && hit(point(ev), b)) action(b.command || b.id);
      }
    }
    render();
  }
  function move(ev) {
    if (!active()) return;
    if (!pressed && ev.pointerType === 'mouse') {
      const p = point(ev),
        b = layout.buttons.find((b) => !b.disabled && hit(p, b));
      if ((b?.id || '') !== hover) {
        hover = b?.id || '';
        canvas.style.cursor = b?.slider ? 'ew-resize' : hover ? 'pointer' : '';
        navigating = false;
        render();
      }
    }
    if (pressed?.pointer !== ev.pointerId) return;
    stop(ev);
    const p = point(ev);
    if (pressed.scope !== scope) {
      cancelPress();
      return;
    }
    const dx = p.x - pressed.start.x,
      dy = p.y - pressed.start.y;
    if (pressed.scroll && Math.abs(dy) > 8 && (!pressed.slider || Math.abs(dy) > Math.abs(dx))) {
      pressed.slider = null;
      pressed.dragged = true;
      setScroll(pressed.scroll.offset - dy);
      return;
    }
    if (pressed.slider && !pressed.dragged) {
      pressed.value = sliderValue(pressed.slider, p);
      render();
    }
  }
  function wheel(ev) {
    if (!active()) return;
    render();
    if (layout.scroll && inside(point(ev), layout.scroll.viewport)) {
      stop(ev);
      setScroll(layout.scroll.offset + ev.deltaY);
    }
  }
  const up = (ev) => release(ev),
    cancel = (ev) => release(ev, true),
    reset = () => {
      cancelPress();
      toolbarFocus = false;
      focus = hover = '';
      navigating = false;
      paintSignature = '';
      render();
    };
  const listeners = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', cancel],
    ['lostpointercapture', cancel],
    ['wheel', wheel],
  ];
  for (const [n, f] of listeners) stage.addEventListener(n, f, { capture: true, passive: false });
  window.addEventListener('blur', reset);
  window.addEventListener('pagehide', reset);
  const visibility = () => {
    if (document.hidden) reset();
  };
  document.addEventListener('visibilitychange', visibility);
  const observer = new ResizeObserver(render);
  observer.observe(stage);
  function controller(frame) {
    if (frame.connected === false) {
      reset();
      return false;
    }
    if (!active()) return false;
    const p = frame.pressed || [];
    if (p.some(Boolean)) navigating = true;
    const m = model();
    if (!m.panel && m.building && p[B.LS]) {
      toolbarFocus = !toolbarFocus;
      // Menu already has a dedicated pad button. Land near the current edit.
      focus = !toolbarFocus
        ? ''
        : m.selected
          ? 'move'
          : m.placing
            ? m.roadMode
              ? 'road-smooth'
              : m.footprintMode
                ? 'floor-up'
                : 'repeat'
            : m.mode === 'terrain'
              ? 'brush-tool:' + m.brush.tool
              : m.mode === 'paint'
                ? 'brush-radius'
                : 'menu';
      pause?.();
      render();
      return true;
    }
    if (!m.panel && !toolbarFocus) return false;
    if (!m.panel && (p[B.B] || !m.building)) {
      toolbarFocus = false;
      focus = '';
      render();
      return true;
    }
    render();
    const list = layout.buttons.filter((b) => !b.disabled);
    let current = list.find((b) => b.id === focus) || list.find((b) => b.id !== 'close') || list[0];
    if (p[B.B] || p[B.MENU]) {
      if (m.panel) action('close');
      else {
        toolbarFocus = false;
        action('menu');
      }
    } else if (p[B.LB] || p[B.RB]) {
      const tabs = list.filter((b) => b.tab);
      if (tabs.length) {
        const selected = tabs.findIndex((b) => b.selected),
          i = tabs.findIndex((b) => b.id === focus),
          next = tabs[((i < 0 ? Math.max(0, selected) : i) + (p[B.LB] ? -1 : 1) + tabs.length) % tabs.length];
        focus = next.id;
        action(next.command || next.id);
        if (!m.panel && next.id === 'terrain') toolbarFocus = false;
      }
    } else if (current?.slider && (p[B.DPAD_LEFT] || p[B.DPAD_RIGHT]))
      commitSlider(
        current,
        clamp(current.value + (p[B.DPAD_LEFT] ? -1 : 1) * current.step, current.min, current.max),
      );
    else if (p[B.A] && current) {
      if (!current.slider) {
        action(current.command || current.id);
        if (!m.panel && current.id === 'edit' && !m.details) {
          render();
          focus = layout.buttons.find((b) => b.id.startsWith('ui:'))?.id || 'edit';
        }
        if (
          !m.panel &&
          [
            'done',
            'ground',
            'terrain',
            'cancel',
            'copy',
            'move',
            'rotate-tool',
            'scale-tool',
            'playtest',
            'deselect',
          ].includes(current.id)
        ) {
          toolbarFocus = false;
          focus = '';
        }
      }
    } else {
      const dx = p[B.DPAD_RIGHT] ? 1 : p[B.DPAD_LEFT] ? -1 : 0,
        dy = p[B.DPAD_DOWN] ? 1 : p[B.DPAD_UP] ? -1 : 0;
      if ((dx || dy) && current) {
        const next = builderNeighbor(current, list, dx, dy, layout.scroll);
        if (dy < 0 && current.clip && !next?.clip) setScroll(0);
        if (!next && dy && layout.scroll?.max) setScroll(layout.scroll.offset + dy * 48);
        if (next) focus = next.id;
      } else focus = current?.id || '';
    }
    render();
    reveal(focus);
    return true;
  }
  function key(ev) {
    if (!active()) return false;
    if (ev.key === 'Tab') {
      navigating = true;
      const previous = focus;
      pause?.();
      toolbarFocus = true;
      render();
      const list = layout.buttons.filter((b) => !b.disabled);
      const i = list.findIndex((b) => b.id === previous),
        next =
          list[
            i < 0
              ? ev.shiftKey
                ? list.length - 1
                : 0
              : (i + (ev.shiftKey ? -1 : 1) + list.length) % list.length
          ];
      focus = next?.id || '';
      render();
      reveal(focus);
      return true;
    }
    if (ev.key === 'PageDown' || ev.key === 'PageUp') {
      if (!model().panel && !toolbarFocus) return false;
      setScroll(
        (layout.scroll?.offset || 0) + (ev.key === 'PageDown' ? 1 : -1) * (layout.scroll?.viewport.h || 0),
      );
      return true;
    }
    const map = {
      ArrowLeft: B.DPAD_LEFT,
      ArrowRight: B.DPAD_RIGHT,
      ArrowUp: B.DPAD_UP,
      ArrowDown: B.DPAD_DOWN,
      Enter: B.A,
      ' ': B.A,
      Escape: B.B,
      '[': B.LB,
      ']': B.RB,
    };
    if (!(ev.key in map)) return false;
    const pressed = [];
    pressed[map[ev.key]] = true;
    return controller({ pressed });
  }
  return {
    render,
    controller,
    key,
    reset,
    get focusedId() {
      return focus;
    },
    get focusActive() {
      return toolbarFocus;
    },
    get layout() {
      return layout;
    },
    destroy() {
      cancelAnimationFrame(previewFrame);
      observer.disconnect();
      window.removeEventListener('blur', reset);
      window.removeEventListener('pagehide', reset);
      document.removeEventListener('visibilitychange', visibility);
      for (const [n, f] of listeners) stage.removeEventListener(n, f, true);
      canvas.remove();
    },
  };
}
