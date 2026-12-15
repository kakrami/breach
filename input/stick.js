// Carry excess travel into the base. After a long drag it still only
// takes one radius to return to neutral, even near the screen edge.
export function dragStick(base, x, y, radius = 44) {
  const dx = x - base.x,
    dy = y - base.y;
  const fraction = radius / Math.max(radius, Math.hypot(dx, dy));
  if (fraction < 1) {
    base.x = x - dx * fraction;
    base.y = y - dy * fraction;
  }
  return { dx: dx * fraction, dy: dy * fraction };
}
