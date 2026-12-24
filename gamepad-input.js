export const GAMEPAD_BUTTON = Object.freeze({
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  VIEW: 8,
  MENU: 9,
  LS: 10,
  RS: 11,
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15,
  HOME: 16,
});
// Gameplay-only shortcuts; menu and targeting navigation retain their own input.
export function gameplayDpadAction(pressed, infection=false, atSupply=false) {
  const b=GAMEPAD_BUTTON, left=!!pressed[b.DPAD_LEFT], right=!!pressed[b.DPAD_RIGHT];
  if (pressed[b.DPAD_UP]) return 'chat';
  if (infection) {
    if (left && !right) return 'infectionAction';
    if (right && !left && atSupply) return 'supply';
    if (pressed[b.DPAD_DOWN]) return 'ping';
    return '';
  }
  if (left !== right) return left ? 'previousStreak' : 'nextStreak';
  if (!left && !right && pressed[b.DPAD_DOWN]) return 'useStreak';
  return '';
}
export function createReloadButtonAction({holdMs=450}={}) {
  let started=null, heldAction=false;
  return {
    reset(){started=null;heldAction=false;},
    update(frame, time, assault) {
      const b=GAMEPAD_BUTTON.X;
      if (!assault) {
        this.reset();
        return frame.pressed[b] ? 'reload' : '';
      }
      if (frame.pressed[b]) {started=time;heldAction=false;}
      if (started!==null && frame.held[b] && !heldAction && time-started>=holdMs) {
        heldAction=true;return 'fireMode';
      }
      if (frame.released[b]) {
        const action=started!==null&&!heldAction?(time-started>=holdMs?'fireMode':'reload'):'';
        this.reset();return action;
      }
      return '';
    },
  };
}
// View opens the scoreboard; right stick belongs to the melee action.
export function scoreboardButton(buttons) {
  return !!buttons[GAMEPAD_BUTTON.VIEW];
}
// Console browsers may reserve View or Menu. Both stick clicks are a
// game-level fallback; the console's own system buttons remain untouched.
export function controllerPausePressed(frame) {
  const p=frame?.pressed || [], h=frame?.physicalHeld || [];
  return !!(p[GAMEPAD_BUTTON.MENU] ||
    (h[GAMEPAD_BUTTON.LS] && h[GAMEPAD_BUTTON.RS] && (p[GAMEPAD_BUTTON.LS] || p[GAMEPAD_BUTTON.RS])));
}

// Start is a short-tap game action. Long holds belong to the browser.
// Track physical release independently of menu/lifecycle context.
export function createMenuTapInput({holdMs=500}={}) {
  let began=null, origin=null;
  return {
    reset(){began=null;origin=null;},
    read(frame,now=performance.now(),context=null){
      if(!frame?.connected){began=null;origin=null;return false;}
      if(began!==null && origin!==context){began=null;origin=null;}
      const held=!!frame.physicalHeld?.[GAMEPAD_BUTTON.MENU];
      if(frame.pressed?.[GAMEPAD_BUTTON.MENU]){began=now;origin=context;}
      if(held)return false;
      const tap=began!==null && now-began<holdMs;
      began=null;origin=null;
      return tap;
    }
  };
}

// Tesla's Nintendo bridge advertises a standard layout but sends face
// buttons by printed label. Microsoft 045e:02d1 is a different device.
const teslaLabelLayout = /\bvendor[ :]+045a\b.*\bproduct[ :]+02d1\b/i;
const zero = () => Array(18).fill(0),
  off = () => Array(18).fill(false);
const EMPTY_FRAME = Object.freeze({
  connected: false,
  console: false,
  index: -1,
  id: '',
  mapping: '',
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  rawMoveX: 0,
  rawMoveY: 0,
  rawLookX: 0,
  rawLookY: 0,
  physicalHeld: Object.freeze(off()),
  buttons: Object.freeze(zero()),
  held: Object.freeze(off()),
  pressed: Object.freeze(off()),
  released: Object.freeze(off()),
  meaningful: false,
});
const clamp = (v, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(v)) ? Number(v) : 0));
function value(b) {
  if (typeof b === 'number') return clamp(b, 0, 1);
  const analog = Number.isFinite(Number(b?.value)) ? Number(b.value) : 0;
  return clamp(Math.max(analog, b?.pressed ? 1 : 0), 0, 1);
}
function standardLikeId(id) {
  return /xbox|xinput|dualshock|dualsense|wireless controller|playstation|8bitdo|pro controller|nintendo|gamepad|tesla virtual/i.test(
    String(id || ''),
  );
}
function normalizedMapping(p) {
  return p?.mapping === 'standard'
    ? 'standard'
    : !p?.mapping && standardLikeId(p?.id)
      ? 'standard-compat'
      : String(p?.mapping || '');
}
function supported(p) {
  return (
    !!p &&
    p.connected !== false &&
    p.axes?.length >= 4 &&
    p.buttons?.length >= 16 &&
    normalizedMapping(p).startsWith('standard')
  );
}
function pads(onPoll) {
  let result = [],
    error = null,
    apiAvailable = false;
  try {
    const nav = globalThis.navigator,
      getPads = nav?.getGamepads || nav?.webkitGetGamepads;
    apiAvailable = typeof getPads === 'function';
    result = apiAvailable ? Array.from(getPads.call(nav) || []).filter(Boolean) : [];
  } catch (cause) {
    error = String(cause?.name || 'Error');
  }
  onPoll?.({ pads: result, apiAvailable, error });
  return result;
}
function radial(x, y, dz, curve) {
  const length = Math.hypot(x, y);
  if (length <= dz) return { x: 0, y: 0 };
  const scale = Math.pow(Math.min(1, (length - dz) / (1 - dz)), curve) / length;
  return { x: x * scale, y: y * scale };
}
function teslaPlatform(p, navigator = globalThis.navigator) {
  return /\bTesla\b/i.test(String(navigator?.userAgent || '')) ||
    /tesla virtual gamepad/i.test(String(p?.id || '')) || teslaLabelLayout.test(String(p?.id || ''));
}
function consolePlatform(p, navigator = globalThis.navigator) {
  return /\bXbox\b/i.test(String(navigator?.userAgent || '')) || teslaPlatform(p,navigator);
}
const keyButton = Object.freeze({
  Enter:0, Space:0, ' ':0, Escape:1, BrowserBack:1, GoBack:1,
  ArrowUp:12, ArrowDown:13, ArrowLeft:14, ArrowRight:15,
  Tab:8, PageUp:4, PageDown:5,
});
// A console may emit a browser navigation key alongside the very same pad
// input. Only deduplicate matching controls when a positively identified
// console pad is physically active; ordinary desktop keyboard and mouse
// input still switch ownership normally.
export function matchesConsoleNativeInput(event,pad,previousFrame) {
  if(!supported(pad)||!consolePlatform(pad)||event.altKey||event.ctrlKey||event.metaKey)return false;
  const mapIndex=i=>teslaLabelLayout.test(pad.id)&&i<4?i^1:i;
  const held=i=>value(pad.buttons[mapIndex(i)])>.4 ||
    (previousFrame?.connected && previousFrame.index===pad.index && previousFrame.physicalHeld[i]);
  if (/^(?:pointer|mouse|click)/.test(event.type||'')) {
    return (!event.pointerType || event.pointerType==='mouse') &&
      (held(GAMEPAD_BUTTON.A)||held(GAMEPAD_BUTTON.RT));
  }
  const i=keyButton[event.code]??keyButton[event.key];
  if(i==null)return false;
  if(held(i))return true;
  const x=Number(pad.axes[0])||0,y=Number(pad.axes[1])||0;
  return (i===12&&y<-.52)||(i===13&&y>.52)||(i===14&&x<-.52)||(i===15&&x>.52);
}
// Console browsers can emit navigation/pointer events out of phase with
// Gamepad API samples (including after the button is released). Once the
// console pad owns input, use one stream, not frame-matched deduplication.
// Browser/system menu commands must remain available when the game owns
// controller input. Stop delivery to the game, never cancel their default.
export function browserReservedGameControl(event) {
  return event?.type==='contextmenu' ||
    /^key/.test(event?.type||'') && ([event.key,event.code].some(k=>['ContextMenu','Menu','GamepadMenu','GamepadStart','BrowserBack','BrowserForward','GoBack','GoForward','F11','F10'].includes(k)) ||
      (event.altKey && ['ArrowLeft','ArrowRight','F4'].includes(event.key)));
}
export function consoleOwnsNativeInput(event, { textEntry = false, allowTouch = true } = {}) {
  const type = String(event?.type || '');
  if (/^(pointer|mouse|click|dblclick|wheel|contextmenu)/.test(type))
    return !allowTouch || !event.pointerType || event.pointerType === 'mouse';
  if (!/^key/.test(type)) return false;
  const key = String(event.key || event.code || '');
  // Allow real text entry for a connected physical keyboard, without routing
  // Enter/Back/Space/arrow aliases through the browser navigation layer.
  if (textEntry && !event.ctrlKey && !event.metaKey && !event.altKey &&
    /^[^\s]$/u.test(key)) return false;
  if (textEntry && key === 'Backspace') return false;
  return true;
}
export function consoleControllerDevice(pad, navigator = globalThis.navigator) {
  return supported(pad) && consolePlatform(pad, navigator);
}
export function createMenuDirectionInput() {
  let direction=null, repeatAt=0, neutralFrames=0;
  return {
    reset(){direction=null;repeatAt=0;neutralFrames=0;},
    read(frame, now=performance.now()) {
      const h=frame?.held||[], p=frame?.pressed||[];
      const x=(h[15]?1:0)-(h[14]?1:0), y=(h[13]?1:0)-(h[12]?1:0);
      const dpad=h.slice(12,16).some(Boolean);
      const sx=Number(frame?.moveX)||0, sy=Number(frame?.moveY)||0;
      const neutral=!dpad && Math.max(Math.abs(sx),Math.abs(sy))<.35;
      if(neutral){
        if(++neutralFrames>=1) this.reset();
        return null;
      }
      neutralFrames=0;
      if(direction) {
        const held = direction.source==='dpad'
          ? (direction.dx ? x===direction.dx && !y : y===direction.dy && !x)
          : !dpad && (direction.dx ? sx*direction.dx>=.35 : sy*direction.dy>=.35);
        // D-pad is edge-only. Stick repeats only in its original direction
        // after a deliberate hold; changing axes requires neutral first.
        if(held && direction.source==='stick' && now>=repeatAt){
          repeatAt=now+190;return {dx:direction.dx,dy:direction.dy};
        }
        return null;
      }
      if(dpad){
        if(!x&&!y || x&&y) return null;
        const index=x<0?14:x>0?15:y<0?12:13;
        if(!p[index])return null;
        direction={source:'dpad',dx:x,dy:y};
      } else {
        if(Math.max(Math.abs(sx),Math.abs(sy))<.7 || Math.abs(Math.abs(sx)-Math.abs(sy))<.15) return null;
        direction={source:'stick',dx:Math.abs(sx)>Math.abs(sy)?Math.sign(sx):0,dy:Math.abs(sy)>Math.abs(sx)?Math.sign(sy):0};
      }
      repeatAt=now+500;
      return {dx:direction.dx,dy:direction.dy};
    }
  };
}
export function isXboxBrowser(navigator = globalThis.navigator) {
  return /\bXbox\b/i.test(String(navigator?.userAgent || ''));
}
export function controllerConnectionSummary(sample, activeIndex=-1) {
  const list=(sample?.pads||[]).filter(p=>p&&p.connected!==false);
  const pad=list.find(p=>supported(p)&&p.index===activeIndex)||list.find(supported);
  if(sample?.error)return {state:'blocked',label:'Controller access blocked',detail:'Open Breach directly in the focused browser tab.'};
  if(!sample?.apiAvailable)return {state:'unavailable',label:'No Gamepad API in this browser',detail:'This browser is not exposing gamepad input.'};
  if(pad)return {state:'connected',label:'Controller detected',detail:String(pad.id||'Standard controller').slice(0,110),
    mapping:normalizedMapping(pad),buttons:pad.buttons.length,axes:pad.axes.length};
  if(list.length)return {state:'unsupported',label:'Controller layout not supported',detail:String(list[0].id||'Unmapped controller').slice(0,110)};
  const ua=String(globalThis.navigator?.userAgent||'');
  return {state:'waiting',label:'No controller detected',detail:/\bXbox\b/i.test(ua)
    ?'In Edge, enable game controls if offered, then press a controller button.'
    : /\bTesla\b/i.test(ua)
      ?'While parked: pair the controller, focus this tab and press a button.'
      :'Connect a controller, focus this tab and press a button.'};
}
function active(p) {
  return p.buttons.some((b) => value(b) > 0.5) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.35);
}

export function createGamepadInput({
  stickDeadzone = 0.16,
  lookDeadzone = 0.14,
  lookCurve = 1.45,
  buttonThreshold = 0.5,
  onPoll = null,
} = {}) {
  stickDeadzone = clamp(stickDeadzone, 0.02, 0.45);
  lookDeadzone = clamp(lookDeadzone, 0.02, 0.45);
  lookCurve = clamp(lookCurve, 1, 2.5);
  buttonThreshold = clamp(buttonThreshold, 0.2, 0.9);
  let selected = -1,
    key = '',
    swapFaceButtons = false,
    scope = null,
    previous = off(),
    blocked = off(),
    axisBlocked = [false, false],
    needsBaseline = true,
    resumeAxesOnBaseline = false,
    destroyed = false;
  // Some Tesla browser bridges expose the virtual controller only during
  // active input. Retain its identity between neutral samples; never retain
  // held buttons or stick values. Explicit disconnect still clears it.
  let teslaIdlePad = null;
  let activity = new Map(),
    lastButtons = zero(),
    lastAxes = [0, 0, 0, 0];
  const connected = (event) => {
    const index = event.gamepad?.index;
    if (Number.isInteger(index)) {
      activity.set(index, false);
      if (selected < 0) {
        selected = index;
        key = '';
        reset();
      }
    }
  };
  const disconnected = (event) => {
    if (event.gamepad?.index === teslaIdlePad?.index) teslaIdlePad = null;
    if (event.gamepad?.index === selected) {
      selected = -1;
      key = '';
      reset();
    }
    activity.delete(event.gamepad?.index);
  };
  globalThis.addEventListener?.('gamepadconnected', connected);
  globalThis.addEventListener?.('gamepaddisconnected', disconnected);
  let lastSample={pads:[],apiAvailable:false,error:null};
  function pollHardware() {
    return pads(sample=>{lastSample=sample;onPoll?.(sample);});
  }
  function select() {
    const available = pollHardware().filter(supported),
      current = available.find((p) => p.index === selected);
    // Connecting an idle pad does not steal an in-use controller. A deliberate
    // input on another pad transfers ownership, with a fresh release barrier.
    const next = available.find((p) => p.index !== selected && active(p) && !activity.get(p.index));
    activity = new Map(available.map((p) => [p.index, active(p)]));
    const pad = next || current || available[0];
    if (pad) {
      selected = pad.index;
      teslaIdlePad = teslaPlatform(pad) ? {index:pad.index,id:pad.id,mapping:pad.mapping,connected:true,buttons:Array(pad.buttons.length).fill(0),axes:Array(pad.axes.length).fill(0),virtualIdle:true} : null;
      return pad;
    }
    // A blocked API, or an explicitly present disconnected/unsupported pad,
    // is not an idle sample. Only an empty successful sample is compatible.
    if (teslaIdlePad && lastSample.apiAvailable && !lastSample.error && !lastSample.pads.length) return teslaIdlePad;
    teslaIdlePad = null;
    selected = -1;
    return undefined;
  }
  function reset({resumeAxes=false}={}) {
    needsBaseline = true;
    resumeAxesOnBaseline=resumeAxes;
    previous = off();
    blocked = off();
    axisBlocked = [false, false];
    scope = null;
  }
  function poll({ context = 'default', enabled = true } = {}) {
    if (destroyed) return EMPTY_FRAME;
    const pad = select();
    if (!pad) {
      key = '';
      reset();
      return EMPTY_FRAME;
    }
    const nextKey = `${pad.index}:${pad.id}`;
    if (key !== nextKey) swapFaceButtons = teslaLabelLayout.test(pad.id);
    const rawButtons = Array.from({ length: 18 }, (_, i) =>
      value(pad.buttons[swapFaceButtons && i < 4 ? i ^ 1 : i]),
    );
    const axes = Array.from({ length: 4 }, (_, i) => clamp(pad.axes[i], -1, 1));
    const newDevice = key !== nextKey;
    const changed = needsBaseline || newDevice || scope !== context;
    if (changed) {
      blocked = rawButtons.map((v) => v > 0.12);
      previous = off();
      const allowContinuous=resumeAxesOnBaseline && !newDevice && enabled;
      axisBlocked = allowContinuous?[false,false]:[Math.hypot(axes[0], axes[1]) > stickDeadzone, Math.hypot(axes[2], axes[3]) > lookDeadzone];
      resumeAxesOnBaseline=false;
      key = nextKey;
      scope = context;
      needsBaseline = false;
    }
    const meaningful =
      (newDevice && active(pad)) || (!newDevice &&
      (rawButtons.some((v, i) => v >= buttonThreshold && lastButtons[i] < buttonThreshold) ||
        axes.some((v, i) => Math.abs(v) > 0.3 && Math.abs(v - lastAxes[i]) > 0.08)));
    lastButtons = rawButtons.slice();
    lastAxes = axes.slice();
    const buttons = rawButtons.map((v, i) => {
      if (blocked[i] && v <= 0.12) blocked[i] = false;
      return blocked[i] ? 0 : v;
    });
    for (let s = 0; s < 2; s++) {
      if (Math.hypot(axes[s * 2], axes[s * 2 + 1]) <= (s ? lookDeadzone : stickDeadzone))
        axisBlocked[s] = false;
      if (axisBlocked[s]) axes[s * 2] = axes[s * 2 + 1] = 0;
    }
    if (!enabled) {
      reset();
      return Object.freeze({
        ...EMPTY_FRAME,
        connected: true,
        console: consoleControllerDevice(pad),
        index: pad.index,
        id: String(pad.id),
        mapping: normalizedMapping(pad),
        virtualIdle: !!pad.virtualIdle,
        meaningful,
      });
    }
    const held = buttons.map((v, i) => v >= (previous[i] ? buttonThreshold * 0.75 : buttonThreshold));
    const pressed = held.map((v, i) => v && !previous[i]),
      released = held.map((v, i) => !v && previous[i]);
    previous = held;
    const move = radial(axes[0], axes[1], stickDeadzone, 1),
      look = radial(axes[2], axes[3], lookDeadzone, lookCurve);
    return Object.freeze({
      connected: true,
      console: consoleControllerDevice(pad),
      index: pad.index,
      id: String(pad.id),
      mapping: normalizedMapping(pad),
      virtualIdle: !!pad.virtualIdle,
      moveX: move.x,
      moveY: move.y,
      lookX: look.x,
      lookY: look.y,
      rawMoveX: axes[0],
      rawMoveY: axes[1],
      rawLookX: axes[2],
      rawLookY: axes[3],
      physicalHeld: Object.freeze(rawButtons.map((v) => v >= buttonThreshold)),
      buttons: Object.freeze(buttons),
      held: Object.freeze(held),
      pressed: Object.freeze(pressed),
      released: Object.freeze(released),
      meaningful,
    });
  }
  function status() {
    if(teslaIdlePad && lastSample.apiAvailable && !lastSample.error && !lastSample.pads.length)
      return {state:'connected',label:'Controller ready',detail:'Tesla controller waiting for input.',mapping:normalizedMapping(teslaIdlePad),buttons:teslaIdlePad.buttons.length,axes:teslaIdlePad.axes.length};
    return controllerConnectionSummary(lastSample,selected);
  }
  function nativeDuplicate(event,frame) {
    if(destroyed) return false;
    // Read current input without advancing edges: key/pointer events can
    // arrive immediately before the next RAF poll.
    return pads().some(p=>matchesConsoleNativeInput(event,p,frame));
  }
  function hasConsoleController() {
    return !destroyed && pads().some(p=>consoleControllerDevice(p));
  }
  function hasActiveController() {
    return !destroyed && pads().some(p=>supported(p)&&active(p));
  }
  function hasConnected() {
    return !destroyed && pads().some(supported);
  }
  function unsupported() {
    return pads()
      .filter((p) => p.connected && !supported(p))
      .map((p) => String(p.id || 'Controller'));
  }
  function destroy() {
    destroyed = true;
    reset();
    activity.clear();
    teslaIdlePad = null;
    globalThis.removeEventListener?.('gamepadconnected', connected);
    globalThis.removeEventListener?.('gamepaddisconnected', disconnected);
  }
  return Object.freeze({ poll, hasConnected, unsupported, status,nativeDuplicate, hasConsoleController, hasActiveController, reset, destroy });
}
