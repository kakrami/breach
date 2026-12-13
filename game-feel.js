// Pure response curves shared by the local prediction and presentation tests.
export const unit = (x) => Math.max(0, Math.min(1, x));

// Integrate the acceleration ramp, then cruise at the requested velocity
// for the rest of the step. Using the final velocity throughout the step
// makes stopping distance depend on the display refresh rate.
export function groundStep(vx, vz, tx, tz, acceleration, dt) {
  const ax = tx - vx,
    az = tz - vz;
  const duration = Math.hypot(ax, az) / acceleration;
  const ramp = Math.min(dt, duration);
  const fraction = duration > 0 ? ramp / duration : 1;
  const x = vx + ax * fraction,
    z = vz + az * fraction;
  return { x, z, dx: x * dt - (x - vx) * ramp * 0.5, dz: z * dt - (z - vz) * ramp * 0.5 };
}

// A small radial dead zone absorbs finger jitter without diagonal bias.
export function touchStick(dx, dy, radius) {
  const distance = Math.hypot(dx, dy);
  if (radius <= 0 || distance <= radius * 0.08) return { x: 0, y: 0 };
  const amount = unit((distance / radius - 0.08) / 0.92);
  const scale = (amount * (0.76 + 0.24 * amount)) / distance;
  return { x: dx * scale, y: dy * scale };
}

export function touchSprint(len, forward, active) {
  return active ? len >= 0.67 && forward >= 0.43 : len >= 0.78 && forward >= 0.52;
}

// A half-cycle spans one footfall. Traversal, slides and teleports cannot
// contribute distance to the walking cycle.
export function gaitStep(phase, distance, runSpeed, crouched) {
  const stride = Math.max(1.25, Math.min(2.75, runSpeed * 0.3)) * (crouched ? 0.76 : 1);
  return (phase + (Math.PI * distance) / stride) % (2 * Math.PI);
}
export function crossedStep(before, after) {
  return before < Math.PI !== after < Math.PI;
}

// Exact low-pass response to a linearly moving target over this frame.
export function followHeight(value, previous, target, rate, dt, maxLag) {
  const t = rate * Math.max(0, dt);
  const weight = -Math.expm1(-t);
  const drift = t > 1e-6 ? (target - previous) * (1 - weight / t) : 0;
  const result = value + (previous - value) * weight + drift;
  return Math.max(target - maxLag, Math.min(target + maxLag, result));
}

export function jumpOffset(verticalVelocity, jumpSpeed) {
  const ratio = Math.max(-1, Math.min(1, verticalVelocity / Math.max(0.1, jumpSpeed)));
  return -ratio * (ratio > 0 ? 0.035 : 0.025);
}
export function landingStrength(speed) {
  return unit((speed - 2.4) / 8);
}
export function landingPulse(remaining) {
  const t = 1 - unit(remaining);
  return 6.75 * t * (1 - t) ** 2;
}

// Hits are confirmed by the server. Fold simultaneous hit events into
// a single pulse and keep the strongest outcome in that short group.
const duration = { blocked: 125, hit: 145, critical: 205, elimination: 235 };
const priority = { blocked: 0, hit: 1, critical: 2, elimination: 3 };
export function confirmEvent(previous, kind, now) {
  if (previous && now >= previous.at && now - previous.at < 45 && priority[previous.kind] >= priority[kind])
    return previous;
  return { kind, at: now, until: now + duration[kind] };
}
export function markerShape(event, now) {
  if (!event || now >= event.until || now < event.at) return null;
  const t = (now - event.at) / (event.until - event.at);
  const finish = event.kind === 'elimination',
    critical = event.kind === 'critical';
  const blocked = event.kind === 'blocked';
  return {
    color: finish ? '#ceff46' : critical ? '#ffd36d' : blocked ? '#80ceff' : '#fff',
    size: finish ? 9 : critical ? 8 : blocked ? 4 : 6,
    width: finish ? 2.8 : critical ? 2.5 : 2,
    gap: 4 + (finish ? 6 : 3) * (1 - t) ** 4,
    opacity: 1 - unit((t - 0.42) / 0.58) ** 2,
  };
}
