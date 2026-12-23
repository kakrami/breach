// One discrete step at a time; no benchmarking or per-frame resolution churn.
// Ratios are device pixel ratio caps, not a change to camera FOV or input.
export const AUTO_TIERS = Object.freeze([
  { name: 'Minimum', touch: 0.65, desktop: 0.65, shadows: false, decoration: false },
  { name: 'Performance', touch: 0.85, desktop: 1, shadows: false, decoration: false },
  { name: 'Balanced', touch: 1.25, desktop: 1.5, shadows: false, decoration: true },
  { name: 'Detail', touch: 1.5, desktop: 2, shadows: true, decoration: true },
].map(Object.freeze));
export function createAdaptiveQuality(touch) {
  const initial = touch ? 2 : 3, max = initial;
  let tier = initial, elapsed = 0, frames = 0, slow = 0, fast = 0, cooldown = 0, primed = false;
  function clearWindow() { elapsed = frames = 0; }
  function pause() { clearWindow(); slow = fast = 0; primed = false; }
  function reset() { tier = initial; cooldown = 0; pause(); }
  function sample(dt, eligible) {
    if (!eligible || !Number.isFinite(dt) || dt <= 0 || dt > 0.75) {
      pause();
      return false;
    }
    if (!primed) { primed = true; return false; }
    // Cooldown is active play time, so a menu cannot count towards recovery.
    cooldown = Math.max(0, cooldown - dt);
    if (cooldown > 0) return false;
    elapsed += dt; frames++;
    if (elapsed < 2) return false;
    const fps = frames / elapsed;
    clearWindow();
    slow = fps < 42 ? slow + 1 : 0;
    fast = fps > 55 ? fast + 1 : 0;
    const next = slow >= 2 ? Math.max(0, tier - 1) : fast >= 6 ? Math.min(max, tier + 1) : tier;
    if (next === tier) return false;
    tier = next;
    cooldown = 4;
    slow = fast = 0;
    primed = false;
    return true;
  }
  return { sample, pause, reset, get tier() { return tier; }, get profile() { return AUTO_TIERS[tier]; } };
}

// Baseline is fixed across adaptive tiers: combat FX and actor visibility do not
// follow dynamic resolution. Explicit presets keep exactly their old behavior.
export function baseGameplayQuality(quality, touch) {
  return quality === 'auto' ? (touch ? 'medium' : 'high') : quality;
}
