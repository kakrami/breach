// Camera-space presentation only. Inputs are elapsed seconds and radians.
// Equipment and switch progress come from the client's existing action clocks.
const clamp = (v, min = -1, max = 1) => Math.min(max, Math.max(min, v));
function ease(x) {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
}
export function createMotion() {
  return { yaw: NaN, pitch: NaN, turn: 0, tilt: 0, lean: 0, travel: 0, gait: 0, drift: 0, surge: 0 };
}
export function stepMotion(s, dt, { yaw, pitch, side, forward, phase, gait, sprint, crouch, aim, reduced }) {
  const dy = yaw - s.yaw,
    dx = pitch - s.pitch;
  const wrapped = Math.atan2(Math.sin(dy), Math.cos(dy));
  const cut = !(dt > 0 && dt <= 0.1 && Math.abs(wrapped) < 0.7 && Math.abs(dx) < 0.7);
  s.yaw = yaw;
  s.pitch = pitch;
  const a = cut ? 1 : -Math.expm1(-18 * dt),
    b = cut ? 1 : -Math.expm1(-12 * dt);
  s.turn += ((cut ? 0 : clamp(wrapped / (dt * 3.6))) - s.turn) * a;
  s.tilt += ((cut ? 0 : clamp(dx / (dt * 3.2))) - s.tilt) * a;
  s.lean += (clamp(side) - s.lean) * b;
  s.travel += (clamp(forward) - s.travel) * b;
  // The fast and slow followers agree at cruise but diverge during acceleration.
  // This gives push-off and braking opposite impulses without differentiating noisy input.
  if (cut) {
    s.drift = s.lean;
    s.surge = s.travel;
  }
  const inertia = -Math.expm1(-6.5 * Math.max(0, dt));
  s.drift += (s.lean - s.drift) * inertia;
  s.surge += (s.travel - s.surge) * inertia;
  const brake = s.travel - s.surge,
    shift = s.lean - s.drift;
  s.gait += (clamp(gait, 0, 1) - s.gait) * a;
  const weight = (1 - aim) * (reduced ? 0.15 : 1);
  const stride = s.gait * (1 + 0.48 * sprint) * (1 - 0.46 * crouch);
  const lateral = Math.sin(phase - 0.32) * stride,
    step = (Math.cos(2 * phase) + 0.22 * Math.cos(4 * phase - 0.4)) * stride;
  const pump = sprint * stride * Math.sin(phase + 0.54);

  return {
    x: weight * (0.015 * lateral + 0.027 * s.turn - 0.016 * s.lean - 0.052 * shift),
    y: weight * (-0.012 * step - 0.015 * s.tilt - 0.008 * Math.abs(s.lean) - 0.024 * brake),
    z: weight * (0.013 * s.travel + 0.005 * step + 0.05 * brake + 0.014 * pump),
    rx: weight * (-0.032 * s.tilt - 0.012 * step - 0.067 * brake),
    ry: weight * (-0.045 * s.turn + 0.014 * s.lean - 0.021 * pump),
    rz: weight * (0.022 * lateral + 0.035 * s.turn - 0.057 * s.lean - 0.09 * shift),
  };
}
export function exchangePose(progress) {
  const outgoing = progress < 0.44;
  return { outgoing, drop: outgoing ? ease(progress / 0.44) : 1 - ease((progress - 0.44) / 0.56) };
}
export function equipmentPose(action, now, duration) {
  const { phase, startedAt, commitAt, recoverStartedAt, recoverUntil } = action;
  const returning = phase === 'weaponRecover';
  if (!returning && phase !== 'equipmentAim' && phase !== 'equipmentThrow') return null;
  // A quick tap can enter the release while the hand is still rising.
  const weight = returning
    ? 1 - ease((now - recoverStartedAt) / Math.max(1, recoverUntil - recoverStartedAt))
    : ease((now - startedAt) / 105);
  const reach = returning ? 1 : phase === 'equipmentThrow' ? ease(1 - (commitAt - now) / duration) : 0;
  const arc = 4 * reach * (1 - reach);
  return {
    weight,
    x: -0.22 + 0.116 * reach - 0.034 * arc,
    y: -0.165 + 0.078 * reach + 0.053 * arc,
    z: -0.6 - 0.205 * reach + 0.05 * arc,
    rx: -0.39 - 0.62 * reach,
    ry: 0.27 - 0.22 * reach,
    rz: -0.22 + 0.29 * reach,
  };
}
