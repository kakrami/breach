// Floating on touch-down, fixed for the lifetime of that contact. Once the
// thumb goes beyond its travel, only the knob saturates: the base never follows.
// A touch that starts near a screen edge can still produce full movement before
// reaching that edge, without changing the direction of the drag.
export function dragStick(base, x, y, radius = 44, viewport = null) {
  const dx = x - base.x, dy = y - base.y;
  const distance = Math.hypot(dx, dy);
  if (!distance || radius <= 0) return { dx: 0, dy: 0 };
  let reach = radius;
  if (viewport) {
    const { w, h } = viewport;
    const edgeX = dx > 0 ? (w - base.x) * distance / dx : dx < 0 ? base.x * distance / -dx : Infinity;
    const edgeY = dy > 0 ? (h - base.y) * distance / dy : dy < 0 ? base.y * distance / -dy : Infinity;
    // Avoid a hair-trigger stick when the touch begins directly on an edge.
    reach = Math.min(radius, Math.max(Math.min(8, radius), Math.min(edgeX, edgeY)));
  }
  const fraction = radius / Math.max(reach, distance);
  return { dx: dx * fraction, dy: dy * fraction };
}
