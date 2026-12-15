import { mixPose } from '../duel/timeline.js?v=4.0.0';

// Stretch the lead-in over 1.2 seconds, then hold the actual scoring view
// until respawn. Playback reads immutable poses and never steps the match.
export function playback(clip, now, ended) {
  const elapsed = Math.max(0, now - clip.start);
  if (ended && elapsed >= 1800) return null;
  const { samples } = clip,
    first = samples[0],
    last = samples.at(-1);
  const progress = Math.min(1, elapsed / 1200);
  if (clip.impactOnly || progress === 1 || samples.length === 1)
    return { ...last, progress: 1, impact: true };
  const frame = first.frame + (last.frame - first.frame) * progress;
  const right = samples.findIndex((p) => p.frame >= frame);
  if (right <= 0) return { ...first, progress, impact: false };
  const a = samples[right - 1],
    b = samples[right],
    t = (frame - a.frame) / (b.frame - a.frame);
  return { from: mixPose(a.from, b.from, t), to: mixPose(a.to, b.to, t), progress, impact: false };
}
