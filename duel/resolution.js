// Only scale the 3D buffer. Leave the HUD and input coordinates in CSS pixels.
export function resolution(ceiling, shortEdge = 320) {
  const native = Math.min(1, ceiling);
  const minimum = Math.min(native, Math.max(0.8, 256 / shortEdge));
  let current = ceiling,
    seconds = 0,
    frames = 0,
    slow = 0,
    fast = 0;
  return (dt) => {
    if (dt <= 0 || dt > 0.15) return current;
    frames++;
    seconds += dt;
    if (seconds < 1 - 1e-9) return current;
    const fps = frames / seconds;
    frames = seconds = 0;

    // Exhaust supersampling first. A 30 Hz display or a single slow window
    // must never push the image below one pixel per CSS pixel.
    slow = current === native && fps < 28 ? slow + 1 : 0;
    fast = fps >= (current < native ? 46 : 55) ? fast + 1 : 0;
    if (current > native && fps < 36) {
      current = Math.max(native, current - (fps < 22 ? 0.5 : 0.25));
    } else if (slow >= 2) {
      current = minimum;
      slow = 0;
    } else if (fast >= 5) {
      current = current < native ? native : Math.min(ceiling, current + 0.125);
      fast = 0;
    }
    return current;
  };
}
