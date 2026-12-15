import { dragStick } from '../input/stick.js?v=4.0.0';
import { neutral, WALK_SPEED, SPRINT_SPEED } from '../duel/motion.js?v=4.0.0';

// A short dead zone absorbs thumb drift. Express both speed ranges in the
// shared movement protocol without a sudden speed change at the boundary.
export function stickInput(x, z) {
  const radius = Math.hypot(x, z);
  if (radius <= 3) return { x: 0, z: 0, sprint: false };
  const sprint = radius > 32;
  const speed = sprint
    ? WALK_SPEED + (SPRINT_SPEED - WALK_SPEED) * Math.min(1, (radius - 32) / 12)
    : (WALK_SPEED * (radius - 3)) / 29;
  const gain = speed / ((sprint ? SPRINT_SPEED : WALK_SPEED) * radius);
  return { x: x * gain, z: z * gain, sprint };
}
export function controls(ui, onRelease) {
  const keys = new Set(),
    touches = new Map();
  let yaw = 0,
    pitch = 0,
    jump = false,
    pulse = false,
    mouse = false,
    stick = stickInput(0, 0);
  const touch = navigator.maxTouchPoints > 0;
  document.body.classList.toggle('touch', touch);
  function positionStick(t) {
    ui.stick.style.left = t.x - 52.5 + 'px';
    ui.stick.style.top = t.y - 52.5 + 'px';
  }
  const aim = (x, y, scale) => {
    yaw -= x * scale;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    pitch = Math.max(-1.4, Math.min(1.4, pitch - y * scale));
  };
  function held(role) {
    for (const finger of touches.values()) if (finger.role === role) return true;
    return false;
  }
  function center() {
    stick = stickInput(0, 0);
    ui.stick.style.left = ui.stick.style.top = '';
    ui.stick.firstElementChild.style.transform = '';
  }
  function release() {
    onRelease();
    keys.clear();
    touches.clear();
    jump = pulse = mouse = false;
    ui.fire.classList.remove('pressed');
    ui.jump.classList.remove('pressed');
    center();
  }
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  window.addEventListener('keydown', (e) => {
    if (ui.match.hidden || !ui.panel.hidden || !ui.replay.hidden) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) jump = true;
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  ui.match.addEventListener('pointerdown', (e) => {
    if (!ui.panel.hidden || !ui.replay.hidden || e.target.closest('#exit,#audio')) return;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      mouse = pulse = true;
      ui.match.requestPointerLock?.()?.catch(() => {});
      return;
    }
    e.preventDefault();
    const role = e.target.closest('#fire')
      ? 'pulse'
      : e.target.closest('#jump')
        ? 'jump'
        : e.clientX < innerWidth * 0.44 && !held('move')
          ? 'move'
          : 'look';
    if (role === 'jump') jump = true;
    if (role === 'pulse') pulse = true;
    const finger = { role, x: e.clientX, y: e.clientY };
    if (role === 'move') positionStick(finger);
    if (role === 'pulse') ui.fire.classList.add('pressed');
    if (role === 'jump') ui.jump.classList.add('pressed');
    touches.set(e.pointerId, finger);
    ui.match.setPointerCapture(e.pointerId);
  });
  window.addEventListener('pointermove', (e) => {
    if (ui.match.hidden || !ui.panel.hidden || !ui.replay.hidden) return;
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement || mouse) aim(e.movementX, e.movementY, 0.0024);
      return;
    }
    const t = touches.get(e.pointerId);
    if (!t) return;
    const x = e.clientX - t.x,
      y = e.clientY - t.y;
    if (t.role === 'move') {
      const { dx, dy } = dragStick(t, e.clientX, e.clientY);
      positionStick(t);
      stick = stickInput(dx, -dy);
      ui.stick.firstElementChild.style.transform =
        'translate(' + (dx / 44) * 35 + 'px,' + (dy / 44) * 35 + 'px)';
    } else if (t.role === 'look' || t.role === 'pulse') {
      aim(x, y, 2.75 / Math.max(380, innerWidth));
      t.x = e.clientX;
      t.y = e.clientY;
    }
  });
  function end(e) {
    if (e.pointerType === 'mouse') mouse = false;
    const role = touches.get(e.pointerId)?.role;
    touches.delete(e.pointerId);
    if (role === 'move') center();
    if (role === 'pulse' && !held(role)) ui.fire.classList.remove('pressed');
    if (role === 'jump' && !held(role)) ui.jump.classList.remove('pressed');
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    window.addEventListener(event, end);
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) release();
  });
  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    reset(p) {
      release();
      yaw = p.yaw;
      pitch = p.pitch;
    },
    sample() {
      const input = {
        ...neutral,
        x: stick.x + keys.has('KeyD') - keys.has('KeyA'),
        z: stick.z + keys.has('KeyW') - keys.has('KeyS'),
        yaw,
        pitch,
        jump: jump || held('jump') || keys.has('Space'),
        pulse: pulse || mouse || held('pulse'),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.sprint,
      };
      input.x = Math.max(-1, Math.min(1, input.x));
      input.z = Math.max(-1, Math.min(1, input.z));
      jump = pulse = false;
      return input;
    },
    release,
  };
}
