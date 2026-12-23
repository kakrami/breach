// Virtual camera controls. A touch swipe across the viewport's short dimension
// turns 90 degrees at 1x. Both axes use the same pixel-to-angle conversion.
export function touchLookRadiansPerPixel(viewHeight) {
  return (Math.PI / 2) / Math.max(1, Number(viewHeight) || 360);
}

// Keep perceived screen movement proportional to the current rendered zoom,
// transitioning with the camera instead of stepping when ADS is pressed.
export function cameraZoomLookScale(baseFov, currentFov, adsBlend, multiplier = 1) {
  const blend = Math.max(0, Math.min(1, Number(adsBlend) || 0));
  const base = Math.tan(baseFov * Math.PI / 360);
  const current = Math.tan((currentFov || baseFov) * Math.PI / 360);
  const ratio = Math.max(0.05, Math.min(1, current / base));
  const eased = blend * blend * (3 - 2 * blend);
  return ratio * (1 + (multiplier - 1) * eased);
}
