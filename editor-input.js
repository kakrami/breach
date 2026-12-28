import { GAMEPAD_BUTTON as B } from './gamepad-input.js?v=4.14.124';
import { clamp } from './builder-model.js?v=4.14.124';
// Screen navigation is independent of document tools. Editing actions share one dispatcher.
export function createEditorInput(e, active, panels) {
  const pointers = new Map();
  let gesture = null,
    pinch = null;
  let longPress;
  function stopHold() {
    clearTimeout(longPress);
  }
  function beginMove(g) {
    const hit = g.hit;
    if (!hit?.object || e.layerLocked(e.layerFor(hit.object))) return false;
    g.previous = {
      selected: e.selected,
      tool: e.state.tool,
      precision: e.precision,
      showDetails: e.showDetails,
    };
    if (!e.selected.has(hit.object.id)) {
      e.selected = new Set(e.expandGroupSelection(hit.object.id));
      e.showDetails = e.precision = false;
    }
    e.state.tool = 'move';
    if (!e.beginTransform()) {
      restoreSelection(g);
      return false;
    }
    e.dragging = true;
    g.direct = true;
    return true;
  }
  function drag(g, p) {
    const target = planeAt(p, g.hit.y);
    if (target) e.dragSelection(target.x - g.hit.x, target.z - g.hit.z);
  }
  const point = (ev) => {
    const r = e.stage.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };
  const stop = (ev) => {
    ev.preventDefault();
    ev.stopImmediatePropagation();
  };
  const overChrome = (p) =>
    (e.hud?.layout?.panels || []).some(
      (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
    ) ||
    (e.hud?.layout?.buttons || []).some(
      (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
    );
  function pan(v, dx, dy) {
    const u = v.span / e.stage.getBoundingClientRect().height,
      a = e.state.camera === 'top' ? 0 : (v.yaw ?? 0.65);
    e.camera.x = v.x - (dx * Math.cos(a) + dy * Math.sin(a)) * u;
    e.camera.z = v.z + (dx * Math.sin(a) - dy * Math.cos(a)) * u;
  }
  function planeAt(p, y) {
    const r = e.gameRuntime.ray(p);
    if (!r || Math.abs(r.dir.y) < 1e-5) return null;
    const t = (y - r.origin.y) / r.dir.y;
    return t > 0 ? { x: r.origin.x + r.dir.x * t, z: r.origin.z + r.dir.z * t } : null;
  }
  function restoreSelection(g) {
    if (!g?.previous) return;
    const { selected, tool, showDetails, precision } = g.previous;
    Object.assign(e, { selected, showDetails, precision });
    e.state.tool = tool;
    e.previewKey = '';
  }
  // A pinch, pointer cancellation or blur must also restore the previous selection.
  function abortGesture() {
    stopHold();
    restoreSelection(gesture);
    if (gesture?.footprintStarted) e.footprintStart = null;
    if (gesture?.placing) e.placementHit = null;
    if (gesture?.roadBefore) e.roadPoints = gesture.roadBefore;
    e.roadNodeDragging = false;
    e.endBrush?.(false);
    if (e.dragging) {
      e.gameRuntime.cancelTransform?.();
      e.cancel();
    }
  }
  function cancel() {
    abortGesture();
    const captured = [...pointers.keys()];
    pointers.clear();
    gesture = null;
    pinch = null;
    for (const id of captured) if (e.stage.hasPointerCapture?.(id)) e.stage.releasePointerCapture(id);
    e.state.lift = e.state.controllerLift = 0;
    e.gameRuntime.pauseInput();
  }
  function down(ev) {
    if (!active() || e.panel || e.state.phase !== 'edit') return;
    e.controllerAiming = false;
    stop(ev);
    const p = point(ev);
    if (overChrome(p)) return;
    pointers.set(ev.pointerId, p);
    e.stage.setPointerCapture(ev.pointerId);
    if (pointers.size >= 2) {
      abortGesture();
      const [a, b] = [...pointers.values()],
        mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      gesture = null;
      pinch = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        ...mid,
        camera: { ...e.camera },
        anchor: e.pick(e.gameRuntime.ray(mid)),
      };
      return;
    }
    e.pointer = p;
    gesture = {
      id: ev.pointerId,
      start: p,
      last: p,
      moved: false,
      pan: ev.button === 2 || ev.button === 1,
      multi: ev.shiftKey,
      camera: { ...e.camera },
    };
    // Shift-click toggles a selection. Shift-drag pans without painting or placing.
    if (gesture.pan || gesture.multi) return;
    if (ev.button === 0) {
      const h = e.roadHandles?.().find((h) => Math.hypot(h.x - p.x, h.y - p.y) < 22);
      if (h) {
        gesture.roadBefore = e.roadPoints.map((p) => ({ ...p }));
        if (!Number.isInteger(h.index)) {
          e.roadPoints.splice(Math.ceil(h.index), 0, h.point);
          h.index = Math.ceil(h.index);
        }
        gesture.roadIndex = h.index;
        e.roadNodeDragging = true;
        return;
      }
    }
    if (['move', 'select', 'rotate', 'scale'].includes(e.state.tool)) {
      const hit = e.pick(e.gameRuntime.ray(p));
      if (hit?.object && !e.layerLocked(e.layerFor(hit.object))) {
        gesture.hit = hit;
        if (ev.pointerType === 'touch') {
          const g = gesture;
          longPress = setTimeout(() => {
            if (gesture !== g || g.moved || pinch || e.panel) return;
            if (g.handle) {
              e.gameRuntime.cancelTransform?.();
              if (e.transaction) e.cancel();
              g.handle = false;
            }
            g.blocked = true;
            e.multiSelect = true;
            for (const id of e.expandGroupSelection(hit.object.id)) e.selected.add(id);
            e.state.tool = 'move';
            e.previewKey = '';
            e.notice = null;
            e.update();
          }, 460);
        }
      }
    }
    // A surface drag stays on the ground plane, even over the central move handle.
    const bodyMove = gesture.hit && (e.state.tool === 'move' || e.multiSelect);
    if (!bodyMove && ev.button === 0 && e.gameRuntime.transformPointer?.('down', ev)) {
      gesture.handle = true;
      return;
    }
    if (ev.button === 0 && ['terrain', 'paint'].includes(e.state.tool)) {
      const hit = e.pick(e.gameRuntime.ray(p));
      if (hit && !hit.object) {
        e.beginBrush(hit);
        gesture.brush = true;
      } else gesture.blocked = true;
    } else if (ev.button === 0 && e.state.tool === 'place') {
      gesture.placing = true;
      e.placementHit = e.pick(e.gameRuntime.ray(p));
      e.update();
      if (e.item?.type === 'buildingFootprint' && !e.footprintStart && e.valid) {
        e.primary();
        gesture.footprintStarted = true;
      }
    }
  }
  function move(ev) {
    if (!active() || e.panel || e.state.phase !== 'edit') return;
    const p = point(ev);
    if (gesture?.id === ev.pointerId && Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > 6) {
      stopHold();
      gesture.moved = true;
    }
    if (overChrome(p) && !pinch) {
      if (gesture?.brush) {
        e.endBrush(true);
        gesture.brush = false;
        gesture.blocked = true;
      }
      return;
    }
    e.controllerAiming = false;
    e.pointer = p;
    if (pointers.has(ev.pointerId)) {
      stop(ev);
      pointers.set(ev.pointerId, p);
    }
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()],
        mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      e.camera.span = clamp(
        (pinch.camera.span * pinch.distance) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        8,
        700,
      );
      pan(pinch.camera, mid.x - pinch.x, mid.y - pinch.y);
      if (pinch.anchor) {
        const q = planeAt(mid, pinch.anchor.y);
        if (q) {
          e.camera.x += pinch.anchor.x - q.x;
          e.camera.z += pinch.anchor.z - q.z;
        }
      }
      return;
    }
    if (pinch) return;
    if (gesture?.id === ev.pointerId) {
      if (gesture.roadIndex != null) {
        const hit = e.pick(e.gameRuntime.ray(p));
        if (hit) {
          const q = e.snapPoint(hit.x, hit.z);
          e.roadPoints[gesture.roadIndex] = { x: q.x, z: q.z };
          e.previewKey = '';
          e.update();
        }
        return;
      }
      if (gesture.handle) {
        e.gameRuntime.transformPointer?.('move', ev);
        return;
      }
      if (gesture.brush) {
        const hit = e.pick(e.gameRuntime.ray(p));
        if (hit && !hit.object) e.extendBrush(hit);
        return;
      }
      if (gesture.blocked) return;
      if (gesture.placing) {
        e.placementHit = e.pick(e.gameRuntime.ray(p));
        e.update();
        return;
      }
      if (gesture.moved && gesture.hit) {
        if (gesture.direct || beginMove(gesture)) drag(gesture, p);
        else gesture.blocked = true;
        return;
      }
      if (gesture.moved) {
        if (gesture.pan || gesture.multi || e.state.camera === 'top')
          pan(gesture.camera, p.x - gesture.start.x, p.y - gesture.start.y);
        else {
          e.camera.yaw = (gesture.camera.yaw ?? 0.65) - (p.x - gesture.start.x) * 0.008;
          e.camera.pitch = clamp((gesture.camera.pitch ?? 0.85) + (p.y - gesture.start.y) * 0.008, 0.12, 1.48);
        }
      }
    }
    // Hover is already sampled by the frame loop via e.pointer. Only a deliberate
    // press or drag moves a pinned placement while reaching for the toolbar.
  }
  function up(ev) {
    if (!pointers.has(ev.pointerId)) return;
    stopHold();
    stop(ev);
    const g = gesture,
      p = point(ev);
    const outside =
      overChrome(p) || p.x < 0 || p.y < 0 || p.x > e.stage.clientWidth || p.y > e.stage.clientHeight;
    pointers.delete(ev.pointerId);
    gesture = null;
    if (g?.id === ev.pointerId) {
      if (g.roadIndex != null) {
        if (outside) e.roadPoints = g.roadBefore;
        e.roadNodeDragging = false;
        e.previewKey = '';
        e.update();
      } else if (g.handle || g.direct) {
        if (g.handle) e.gameRuntime.transformPointer?.('up', ev);
        if (g.direct && !outside) drag(g, p);
        e.dragging = false;
        if (outside || !g.moved) {
          restoreSelection(g);
          if (e.transaction) e.cancel();
        } else e.finishTransform();
      } else if (g.brush) e.endBrush(true);
      else if (
        !pinch &&
        !g.pan &&
        !outside &&
        !g.blocked &&
        (!g.multi || ['select', 'move', 'rotate', 'scale'].includes(e.state.tool)) &&
        !(g.footprintStarted && !g.moved) &&
        (!g.moved || (g.placing && !['road', 'roadcurve'].includes(e.item?.type)))
      ) {
        e.pointer = p;
        if (g.placing) e.placementHit = e.pick(e.gameRuntime.ray(p));
        const multi = e.multiSelect;
        if (g.multi) e.multiSelect = true;
        try {
          e.primary();
        } finally {
          if (g.multi) e.multiSelect = multi;
        }
      } else if (g.placing && outside) {
        if (g.footprintStarted) e.footprintStart = null;
        e.placementHit = null;
        e.previewKey = '';
      }
    }
    if (!pointers.size) pinch = null;
    if (e.stage.hasPointerCapture?.(ev.pointerId)) e.stage.releasePointerCapture(ev.pointerId);
  }
  function cancelled(ev) {
    if (!pointers.has(ev.pointerId)) return;
    stop(ev);
    cancel();
  }
  function wheel(ev) {
    if (!active() || e.panel || e.state.phase !== 'edit') return;
    stop(ev);
    const p = point(ev);
    if (overChrome(p)) return;
    const anchor = e.pick(e.gameRuntime.ray(p));
    e.camera.span = clamp(e.camera.span * Math.exp(ev.deltaY * 0.001), 8, 700);
    if (anchor) {
      const q = planeAt(p, anchor.y);
      if (q) {
        e.camera.x += anchor.x - q.x;
        e.camera.z += anchor.z - q.z;
      }
    }
  }
  function key(ev) {
    if (!active()) return;
    if (gesture || pinch) {
      if (ev.key === 'Escape') {
        stop(ev);
        cancel();
      }
      return;
    }
    if (panels.key(ev) || e.hud.key(ev)) {
      stop(ev);
      return;
    }
    if (e.panel) return;
    if (e.state.phase === 'test' && ev.key !== 'Escape') return;
    const k = ev.key.toLowerCase(),
      cmd = ev.ctrlKey || ev.metaKey;
    let action = null;
    if (cmd && k === 'z') action = ev.shiftKey ? 'redo' : 'undo';
    else if (cmd && k === 's') action = 'save';
    else if (cmd && k === 'd') action = 'copy';
    else if (k === 'escape')
      action =
        e.state.phase === 'test'
          ? 'playtest'
          : e.transaction || e.selected.size || e.state.tool !== 'select'
            ? 'cancel'
            : 'menu';
    else if (k === 'tab') action = 'menu';
    else if (k === 'e') action = 'place';
    else if (k === 'q') action = 'pick';
    else if (k === 'v') action = 'select';
    else if (k === 'r') action = 'rotate';
    else if (k === 'delete' || k === 'backspace') action = 'erase';
    else if (k === 'pageup') action = 'raise-object';
    else if (k === 'pagedown') action = 'lower-object';
    else if (k === 'f') action = 'focus';
    else if (k === 'enter' && e.roadPoints.length > 1) action = 'road-finish';
    if (action) {
      stop(ev);
      if (!ev.repeat) e.action(action);
    }
  }
  function controller(frame, dt) {
    if (!active()) return false;
    if (pointers.size) return true;
    if (!frame?.connected) {
      if (e.controllerAiming) {
        cancel();
        e.hud.reset();
      }
      e.controllerAiming = false;
      e.state.controllerLift = 0;
      return false;
    }
    if (
      !frame.meaningful &&
      !frame.pressed?.some(Boolean) &&
      !frame.released?.some(Boolean) &&
      !frame.held?.some(Boolean) &&
      !frame.moveX &&
      !frame.moveY &&
      !frame.lookX &&
      !frame.lookY
    )
      return true;
    e.controllerAiming = true;
    if (!e.panel && e.state.phase === 'edit') {
      const rect = e.stage.getBoundingClientRect();
      e.padCursor ||= { x: rect.width / 2, y: rect.height / 2 };
      e.pointer = e.padCursor;
      e.placementHit = null;
    }
    if (e.hud.controller(frame)) {
      if (e.brushStroke) e.endBrush(false);
      e.state.controllerLift = 0;
      return true;
    }
    const p = frame.pressed || [],
      s = e.state;
    if (p[B.MENU] || p[B.VIEW]) {
      e.action(p[B.MENU] ? 'menu' : 'playtest');
      return true;
    }
    if (s.phase === 'test') {
      if (p[B.B]) e.action('playtest');
      else if (p[B.RT]) e.primary();
      return true;
    }
    const zoom = (frame.held?.[B.LT] ? 1 : 0) - (frame.held?.[B.RT] ? 1 : 0);
    if (zoom) e.camera.span = clamp(e.camera.span * Math.exp(zoom * dt * 1.6), 8, 700);
    const { width, height } = e.stage.getBoundingClientRect();
    const cursor = e.padCursor;
    const speed = Math.min(width, height) * dt * 0.82;
    const vx = frame.moveX || 0,
      vy = frame.moveY || 0;
    const panels = e.hud.layout.panels,
      side = panels.find((p) => p.kind === 'inspector');
    const head = panels.find((p) => p.kind === 'head'),
      foot = panels.find((p) => p.kind === 'foot');
    let left = (head?.x || 0) + 14,
      right = (head ? head.x + head.w : width) - 14,
      top = (head ? head.y + head.h : 56) + 12,
      bottom = (foot?.y ?? height - 55) - 12;
    if (side) {
      if (side.w > (head?.w ?? width) / 2) {
        if (side.y + side.h / 2 < (top + bottom) / 2) top = side.y + side.h + 12;
        else bottom = side.y - 12;
      } else if (side.x + side.w / 2 < width / 2) left = side.x + side.w + 14;
      else right = side.x - 14;
    }
    const nextX = cursor.x + vx * speed,
      nextY = cursor.y + vy * speed;
    cursor.x = clamp(nextX, left, right);
    cursor.y = clamp(nextY, top, bottom);
    if ((vx && nextX !== cursor.x) || (vy && nextY !== cursor.y))
      pan(e.camera, vx && nextX !== cursor.x ? -vx * speed : 0, vy && nextY !== cursor.y ? -vy * speed : 0);
    if (s.camera === 'top') {
      pan(e.camera, -(frame.lookX || 0) * speed, -(frame.lookY || 0) * speed);
    } else {
      e.camera.yaw = (e.camera.yaw || 0) - (frame.lookX || 0) * dt * 2;
      e.camera.pitch = clamp((e.camera.pitch || 0.85) + (frame.lookY || 0) * dt * 2, 0.12, 1.48);
    }
    if (p[B.B]) {
      e.endBrush(false);
      e.action('cancel');
      return true;
    }
    if (['terrain', 'paint'].includes(s.tool)) {
      // A held over a menu choice must never paint behind the closing menu.
      if (frame.held?.[B.A] && (e.brushStroke || p[B.A])) {
        const hit = e.pick(e.gameRuntime.ray(cursor));
        if (hit && !hit.object) {
          if (!e.brushStroke) e.beginBrush(hit);
          else e.extendBrush(hit);
        }
      } else if (e.brushStroke) e.endBrush(true);
      else if (p[B.A]) e.action('place');
    } else if (p[B.A]) e.action('place');
    if (p[B.Y]) {
      e.action('pick');
      return true;
    }
    if (p[B.X] && e.selected.size) e.action('copy');
    if (p[B.RS] && ['move', 'select', 'rotate', 'scale'].includes(s.tool)) e.action('multi');
    if (p[B.LB] || p[B.RB]) e.action(p[B.LB] ? 'turn-left' : 'turn-right');
    if (p[B.DPAD_LEFT] || p[B.DPAD_RIGHT]) {
      const right = p[B.DPAD_RIGHT];
      if (!e.selected.size) return true;
      else if (s.tool === 'rotate') e.action(right ? 'turn-right' : 'turn-left');
      else if (s.tool === 'scale') e.action(right ? 'scale-up' : 'scale-down');
      else e.action('nudge:x:' + (right ? 1 : -1));
    }
    if (p[B.DPAD_UP] || p[B.DPAD_DOWN]) {
      const up = p[B.DPAD_UP];
      if (s.tool === 'place' && ['building', 'prop', 'elevation'].includes(e.item?.type))
        e.action(up ? 'placement-raise' : 'placement-lower');
      else if (e.selected.size && ['select', 'move'].includes(s.tool)) e.action('nudge:z:' + (up ? -1 : 1));
    }
    return true;
  }
  const listeners = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', cancelled],
    ['lostpointercapture', cancelled],
    ['wheel', wheel],
  ];
  for (const [n, f] of listeners) e.stage.addEventListener(n, f, { capture: true, passive: false });
  const paste = (ev) => {
    if (active() && panels.paste?.(ev)) stop(ev);
  };
  const copy = (ev) => {
    if (active() && panels.copy?.(ev)) stop(ev);
  };
  window.addEventListener('paste', paste, true);
  window.addEventListener('copy', copy, true);
  window.addEventListener('cut', copy, true);
  window.addEventListener('keydown', key, true);
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', cancel);
  const visibility = () => {
    if (globalThis.document?.hidden) cancel();
  };
  globalThis.document?.addEventListener?.('visibilitychange', visibility);
  return {
    cancel,
    controller,
    destroy() {
      cancel();
      for (const [n, f] of listeners) e.stage.removeEventListener(n, f, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('paste', paste, true);
      window.removeEventListener('copy', copy, true);
      window.removeEventListener('cut', copy, true);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pagehide', cancel);
      globalThis.document?.removeEventListener?.('visibilitychange', visibility);
    },
  };
}
