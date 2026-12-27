// Pair each interval with the work in the callback that started it.
// Keep raw samples only until export to the compact benchmark history.
const WINDOW = 5000,
  PERIOD = 500;
const round = (n) => Math.round(n * 100) / 100;
function stats(values) {
  if (!values.length) return null;
  const sorted = Float64Array.from(values).sort();
  return {
    count: values.length,
    mean: round(values.reduce((a, b) => a + b, 0) / values.length),
    p95: round(sorted[Math.ceil(values.length * 0.95) - 1]),
  };
}

export function createTimings(onGpu=null) {
  const windows = new Map();
  function bucket(ms) {
    const start = Math.floor((ms + 1e-6) / WINDOW) * WINDOW;
    if (!windows.has(start))
      windows.set(start, { start, elapsed: 0, main: [], update: [], draw: [], gap: [], gpu: [] });
    return windows.get(start);
  }
  let main = null,
    update = 0;
  function capture(ms, dt, start, render, end) {
    if (dt > 0 && main !== null) {
      const w = bucket(ms);
      w.elapsed += dt;
      w.main.push(main);
      w.update.push(update);
      w.draw.push(main - update);
      w.gap.push(Math.max(0, dt - main));
    }
    main = render >= start && end >= render && Number.isFinite(end) ? end - start : null;
    update = render - start;
  }

  // At most one timer in flight. Never request a query result until it is ready.
  let gl,
    ext,
    pending = null,
    pendingAt = 0,
    next = 0,
    // A timer query can lose the WebGL context on Xbox consoles. Keep
    // sampling frame times and CPU work without requesting this extension.
    status = /\bXbox\b/i.test(globalThis.navigator?.userAgent || '') ? 'unsupported' : 'unavailable',
    discarded = 0;
  function drop() {
    const q = pending;
    pending = null;
    if (q) {
      try {
        gl.deleteQuery(q);
      } catch {
        status = 'error';
      }
    }
  }
  function poll() {
    if (!pending) return;
    const ready = gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE);
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      discarded++;
      drop();
    } else if (ready) {
      const ns = gl.getQueryParameter(pending, gl.QUERY_RESULT);
      if (Number.isFinite(ns) && ns > 0) { if(onGpu)onGpu(pendingAt,ns/1e6);else bucket(pendingAt).gpu.push(ns / 1e6); }
      else discarded++;
      drop();
    }
  }
  function end() {
    try {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
    } catch {
      status = 'error';
      drop();
    }
  }
  function begin(renderer, ms) {
    if (ms < next || status === 'unsupported' || status === 'error') return;
    next = ms + PERIOD;
    try {
      if (!gl) {
        gl = renderer.getContext();
        ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        status = ext ? 'available' : 'unsupported';
        if (!ext) return;
      }
      if (gl.isContextLost()) {
        drop();
        status = 'unavailable';
        gl = null;
        return;
      }
      poll();
      if (pending || status === 'error' || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return;
      pending = gl.createQuery();
      if (!pending) return;
      pendingAt = ms;
      gl.beginQuery(ext.TIME_ELAPSED_EXT, pending);
      return end;
    } catch {
      status = 'error';
      drop();
    }
  }
  function reset() {
    main = null;
    drop();
  }
  function summary() {
    return {
      windowSeconds: WINDOW / 1000,
      gpuTimer: status,
      discardedGpuSamples: discarded,
      windows: [...windows.values()]
        .filter((w) => w.main.length)
        .map((w) => ({
          startSeconds: w.start / 1000,
          fps: round((w.main.length * 1000) / w.elapsed),
          mainMs: stats(w.main),
          updateMs: stats(w.update),
          drawMs: stats(w.draw),
          gapMs: stats(w.gap),
          gpuMs: stats(w.gpu),
        })),
    };
  }
  return { capture, begin, reset, summary, get gpuStatus(){return status;} };
}
