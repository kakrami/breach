import { createTimings } from './timings.js?v=4.14.103';
// Measure intervals between live game frames, independent of the physics clock.
// The reference rate is a comparison point. It never caps the renderer.
const KEY = 'breach.benchmark.v1',
  LIMIT = 6,
  WARMUP = 3000;
export const durations = [30, 120, 300, 600],
  targets = [30, 60, 90, 120];
const round = (value) => Math.round(value * 10) / 10;
function readHistory(storage) {
  try {
    const rows = JSON.parse(storage.getItem(KEY));
    return rows
      .filter(
        (r) =>
          r &&
          ['auto', 'low', 'medium', 'high'].includes(r.graphics) &&
          targets.includes(r.target) &&
          Number.isFinite(r.fps) &&
          Number.isFinite(r.seconds) &&
          Array.isArray(r.series) &&
          r.series.length > 0 &&
          r.series.length <= 600 &&
          r.series.every(Number.isFinite),
      )
      .slice(0, LIMIT);
  } catch {
    return [];
  }
}

// Give each second its share of a frame that crosses the boundary. A long
// hitch can span several seconds. Fast seconds don't mask earlier deficits.
function summarize(run, reason) {
  const { times, ms, target, meta } = run;
  const series = [],
    seconds = ms / 1000;
  const window = Math.min(30, Math.floor((ms + 1e-7) / 3000)),
    span = window * 1000;
  let first = 0,
    last = 0,
    t = 0,
    count = 0,
    elapsed = 0,
    missed = 0,
    hitches = 0;
  // Keep the fractional tail with the final complete second. This avoids a
  // single late frame producing a spurious last point on the graph.
  const bins = Math.max(1, Math.min(run.duration, Math.floor(seconds + 1e-6)));
  function flush() {
    series.push(round((count * 1000) / elapsed));
    missed += Math.max(0, (elapsed * target) / 1000 - count);
    elapsed = count = 0;
  }
  for (const dt of times) {
    if (dt > 50) hitches++;
    if (t < span) first += Math.min(1, (span - t) / dt);
    t += dt;
    if (t > ms - span) last += Math.min(1, (t - ms + span) / dt);
    let left = dt;
    while (left > 0) {
      const part = series.length === bins - 1 ? left : Math.min(left, 1000 - elapsed);
      elapsed += part;
      count += part / dt;
      left -= part;
      if (elapsed >= 1000 - 1e-7 && series.length < bins - 1) flush();
    }
  }
  if (elapsed > 1e-7) flush();
  const sorted = Float64Array.from(times).sort();
  return {
    ...meta,
    endedAt: new Date().toISOString(),
    reason,
    target,
    plannedSeconds: run.duration,
    seconds: round(seconds),
    frames: times.length,
    fps: round(times.length / seconds),
    p95Ms: round(sorted[Math.ceil(times.length * 0.95) - 1]),
    worstMs: round(sorted[sorted.length - 1]),
    hitches,
    estimatedMissed: Math.round(missed),
    windowSeconds: window,
    startFps: window ? round(first / window) : null,
    endFps: window ? round(last / window) : null,
    interruptions: run.breaks,
    connectionEvents: run.connectionEvents,
    deaths: run.deaths,
    timings: run.timings.summary(),
    series,
  };
}
export function createBenchmark(storage, onFinish = () => {}) {
  const history = readHistory(storage);
  let run = null;
  function start(duration, target) {
    if (run || !durations.includes(duration) || !targets.includes(target)) return false;
    run = {
      duration,
      target,
      meta: null,
      warm: 0,
      ms: 0,
      last: null,
      times: [],
      timings: createTimings(),
      breaks: 0,
      liveFps: null,
      mark: 0,
      markFrames: 0,
      connectionEvents: [],
      deaths: [],
    };
    return true;
  }
  function suspend() {
    if (run && run.last !== null) {
      if (run.ms > 0) run.breaks++;
      run.timings.reset();
      run.last = null;
      run.liveFps = null;
      run.mark = run.ms;
      run.markFrames = run.times.length;
    }
  }
  function finish(reason) {
    if (!run) return;
    const previous = run;
    run = null;
    previous.timings.reset();
    if (reason === 'cancelled' || previous.ms < 1000) {
      onFinish(null, reason);
      return;
    }
    const result = summarize(previous, reason);
    history.unshift(result);
    history.length = Math.min(history.length, LIMIT);
    storage.setItem(KEY, JSON.stringify(history));
    onFinish(result, reason);
    return result;
  }
  function beginRender(renderer, now) {
    if (!run || run.warm < WARMUP || run.last === null) return;
    const ms = run.ms + now - run.last;
    if (ms < run.duration * 1000 - 0.001) return run.timings.begin(renderer, ms);
  }
  function frame(now, metadata, render, end) {
    if (!run || !Number.isFinite(now)) return;
    if (!run.meta) run.meta = metadata();
    if (run.last === null) {
      if (run.warm >= WARMUP) run.timings.capture(run.ms, 0, now, render, end);
      run.last = now;
      return;
    }
    const dt = now - run.last;
    if (dt <= 0) return;
    run.last = now;
    if (run.warm < WARMUP) {
      run.warm += dt;
      if (run.warm >= WARMUP) run.timings.capture(run.ms, 0, now, render, end);
      return;
    }
    run.timings.capture(run.ms, dt, now, render, end);
    run.times.push(dt);
    run.ms += dt;
    if (run.ms - run.mark >= 500) {
      run.liveFps = Math.round(((run.times.length - run.markFrames) * 1000) / (run.ms - run.mark));
      run.mark = run.ms;
      run.markFrames = run.times.length;
    }
    if (run.ms >= run.duration * 1000 - 0.001) return finish('complete');
  }
  function preview() {
    if (!run || run.ms < 1000) return null;
    if (run.preview?.frames !== run.times.length) run.preview = summarize(run, 'paused');
    return run.preview;
  }
  function death(m) {
    if (!run?.meta || run.warm < WARMUP) return;
    // Same active clock as the benchmark HUD. No player identifiers or positions.
    run.deaths.push({
      activeMs: Math.round(run.ms),
      bot: !!m.attacker.bot,
      weapon: String(m.weapon || '').slice(0, 32),
      distance: round(Number(m.distance) || 0),
      headshot: !!m.headshot,
    });
    if (run.deaths.length > 64) run.deaths.shift();
    run.preview = null;
  }
  function connection(event) {
    if (!run?.meta) return;
    // Only numeric timing, status codes, bounded labels and correction distance.
    const log = run.connectionEvents;
    log.push({ activeMs: Math.round(run.ms), ...event });
    if (log.length > 32) log.shift();
    run.preview = null;
  }
  function report() {
    return {
      format: 'breach-benchmark-v1',
      exportedAt: new Date().toISOString(),
      method:
        'Live game frame intervals after 3s warm-up. Excludes suspended time. Series shows FPS per second with any fractional tail included in the final bin. Hitches exceed 50ms. Estimated missed frames sum positive per-second shortfalls vs target. Display presentation is not measured. Timing windows group intervals by start time. Main callback wall time includes updates and HUD/WebGL submission. Gap is time until the next callback. GPU samples cover WebGL draws only and can overlap main work. Null means no valid samples.',
      runs: history,
    };
  }
  return {
    start,
    suspend,
    finish,
    frame,
    beginRender,
    report,
    connection,
    death,
    preview,
    history,
    get active() {
      return run;
    },
    clear() {
      history.length = 0;
      storage.removeItem(KEY);
    },
  };
}

export function drawBenchmarkHud(c, run, x, y) {
  const warm = run.warm < WARMUP,
    remaining = Math.ceil(run.duration - run.ms / 1000);
  const label = warm
    ? 'WARM UP  ' + Math.ceil((WARMUP - run.warm) / 1000) + 's'
    : (run.liveFps ?? '–') +
      ' FPS   ' +
      Math.floor(remaining / 60) +
      ':' +
      String(remaining % 60).padStart(2, '0');
  c.save();
  c.fillStyle = 'rgba(8,15,19,.87)';
  c.fillRect(x, y, 104, 20);
  c.fillStyle = '#d0ff43';
  c.fillRect(x, y, 3, 20);
  c.fillRect(x, y + 18, (104 * run.ms) / (run.duration * 1000), 2);
  c.font = '750 11px system-ui';
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(label, x + 8, y + 10, 93);
  c.restore();
}
