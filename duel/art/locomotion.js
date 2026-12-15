// Render-only gait in model space (+X right, -Z forward). Positions supplied by
// interpolation remain authoritative. A step spans one half cycle.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (x) => x * x * (3 - 2 * x);
const tau = 2 * Math.PI;
const foot = () => ({ x: 0, z: 0, h: 0, toe: 0, locked: false, wx: 0, wz: 0 });
function fresh(p, yaw) {
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    yaw,
    cycle: 0,
    side: 0,
    forward: 0,
    pace: 0,
    weight: 0,
    turn: 0,
    air: 0,
    rise: 0,
    fall: 0,
    wasAir: false,
    impact: 0,
    elapsed: 1,
    land: 0,
    left: foot(),
    right: foot(),
    contact: 0,
  };
}
function step(f, s, d, c, sin, cos, scale, stepLength, stance, squat) {
  const q = (d.cycle + (s > 0 ? 0.5 : 0)) % 1;
  const moving = d.weight * (1 - d.air);
  const swing = clamp((q - stance) / (1 - stance), 0, 1);
  const arc = Math.sin(Math.PI * swing);
  const span = stepLength * stance;
  // Linear ground pass, then a smooth recovery with a small trailing heel.
  const travel =
    q < stance ? span - 2 * q * stepLength : span * (2 * smooth(swing) - 1 - 0.22 * Math.sin(tau * swing));
  const baseX = s * (0.15 + squat * 0.04 + (0.141 + 0.023 * d.pace) * Math.abs(d.side) * moving),
    baseZ = s * 0.067 * (1 - d.weight);
  let x = baseX + travel * d.side * moving;
  let z = baseZ - travel * (d.forward + s * d.turn * 0.58) * moving;
  const plant = q < stance && moving > 0.33 && d.weight > 0.55 && d.air < 0.05;
  if (plant) {
    if (!f.locked) {
      f.wx = d.x + scale * (cos * x + sin * z);
      f.wz = d.z + scale * (cos * z - sin * x);
      d.contact = s;
    }
    const dx = (f.wx - d.x) / scale,
      dz = (f.wz - d.z) / scale;
    // Release the lock near the limits of reach, including abrupt reversals.
    x += clamp(dx * cos - dz * sin - x, -0.093, 0.093);
    z += clamp(dx * sin + dz * cos - z, -0.105, 0.105);
  }
  f.locked = plant;
  // Keep separate lanes on lateral strides so the boots never pass through each other.
  f.x = s * clamp(s * x, 0.09, 0.515);
  f.z = clamp(z, -0.404, 0.4);
  f.h = arc * arc * moving * (0.075 + 0.19 * d.pace) * (1 - 0.45 * squat);
  f.toe = arc * arc * moving * (-0.28 - 0.35 * d.pace + 0.48 * swing) * (d.forward < 0 ? -0.46 : 1);
  f.h = Math.max(f.h, -0.21 * Math.sin(f.toe), 0.109 * Math.sin(f.toe));
  if (c) {
    const wx = d.x + (cos * f.x + sin * f.z) * scale,
      wz = d.z + (cos * f.z - sin * f.x) * scale;
    f.h += clamp((c(wx, wz) - d.y) / scale, -0.085, 0.085) * (1 - d.air);
  }
  const leading = s < 0;
  f.x += (s * 0.18 - f.x) * d.air;
  f.z += ((leading ? -0.22 : 0.19) + d.rise * 0.057 - f.z) * d.air;
  f.h += ((leading ? 0.19 : 0.13) + d.rise * (leading ? 0.046 : 0.07) - f.h) * d.air;
  f.toe += ((leading ? -0.1 : -0.43) - f.toe) * d.air;
}
export function advanceDrive(d, p, yaw, dt, airborne, crouch, slide, scale = 1, height = null) {
  if (!d || !(dt > 0 && dt <= 0.15)) d = fresh(p, yaw);
  dt = clamp(dt || 0, 0.001, 0.15);
  const dx = p.x - d.x,
    dz = p.z - d.z,
    dy = p.y - d.y;
  const dist = Math.hypot(dx, dz) / scale;
  const angle = Math.atan2(Math.sin(yaw - d.yaw), Math.cos(yaw - d.yaw));
  if (dist > Math.max(0.6, dt * 22) || Math.abs(dy) > Math.max(1.3, dt * 23) || Math.abs(angle) > 1.35)
    return advanceDrive(null, p, yaw, dt, airborne, crouch, slide, scale, height);
  d.x = p.x;
  d.z = p.z;
  d.yaw = yaw;
  d.y = p.y;
  d.contact = 0;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const fast = -Math.expm1(-21 * dt),
    soft = -Math.expm1(-13 * dt);
  const moving = dist > 0.14 * dt && !airborne && slide < 0.36;
  const turn = clamp(angle / (dt * 3.4), -1, 1);
  const travel = moving ? dist : 0;
  const pivot = !airborne && slide < 0.36 && !moving && Math.abs(turn) > 0.08;
  const velocity = travel / dt;
  const gain = moving ? 1 / (scale * dist) : 0;
  d.side += ((dx * cos - dz * sin) * gain - d.side) * fast;
  d.forward += (-(dx * sin + dz * cos) * gain - d.forward) * fast;
  d.turn += (turn - d.turn) * soft;
  d.pace += (clamp((velocity - 1.7) / 5.4, 0, 1) - d.pace) * soft;
  d.weight += (clamp(velocity / 1.4 + (pivot ? Math.abs(turn) * 1.6 : 0), 0, 1) - d.weight) * soft;
  if (airborne) d.fall = Math.max(d.fall, -dy / dt);
  if (d.wasAir && !airborne) {
    d.impact = clamp((Math.max(d.fall, -dy / dt) - 0.9) / 6, 0, 1);
    d.elapsed = 0;
    d.fall = 0;
  }
  d.wasAir = airborne;
  d.elapsed += dt;
  const t = clamp(d.elapsed / 0.285, 0, 1);
  d.land = (d.impact * 16 * t * (1 - t) ** 3) / 1.6875;
  d.air = airborne ? d.air + (1 - d.air) * fast : d.air * Math.exp(-48 * dt);
  d.rise += (clamp(dy / dt / 5, -1, 1) - d.rise) * soft;
  // A faster gait spends less of the cycle in contact with the ground.
  const length = clamp(0.48 + 0.145 * velocity, 0.5, 2.35) * (1 - 0.14 * crouch);
  const stance = Math.min(
    0.52,
    ((0.29 + 0.067 * d.pace - (0.12 + 0.04 * d.pace) * Math.abs(d.side)) * (1 - 0.27 * crouch)) / length,
  );
  const steps = pivot ? Math.abs(angle) / 0.82 : travel / length;
  d.cycle = (d.cycle + Math.min(steps, dt * 5.15) * 0.5) % 1;
  step(d.left, -1, d, height, sin, cos, scale, length, stance, crouch);
  step(d.right, 1, d, height, sin, cos, scale, length, stance, crouch);
  return d;
}

// Keep the reticle and camera stable. The hands carry stride, strafe and landing feedback.
// A brief impulse with a longer return, evaluated in display time.
export function pulseMotion(ageMs) {
  if (ageMs < 0 || ageMs >= 180) return 0;
  const t = ageMs / 180;
  return (1 - t) ** 2 * (0.72 + 0.42 * Math.sin(2 * Math.PI * t));
}
export function handOffset(d) {
  const phase = d.cycle * tau;
  const stride = d.weight * (1 - d.air);
  const sprint = stride * d.pace;
  return {
    x: stride * (Math.sin(phase) * 0.009 - 0.012 * d.side),
    y: stride * Math.cos(phase * 2) * 0.006 - 0.014 * sprint - 0.018 * d.land - 0.008 * d.rise * d.air,
    pitch: -0.07 * sprint - 0.06 * d.land - 0.038 * d.rise * d.air,
    roll: -0.048 * d.side * stride + 0.017 * d.turn + 0.016 * stride * Math.sin(phase),
  };
}
